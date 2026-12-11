#!/usr/bin/env python3
"""
Lightweight static + SQLite leaderboard server for the 2026 Zhuhai Airshow demo.
Zero third-party dependencies (Python 3 stdlib http.server + sqlite3).

Ranking rule:
  1. Per-aircraft (plane_id) AND per-challenge (course_id) dedicated boards.
  2. Full challenge completion (all_clear = 1) ALWAYS ranks above incomplete runs.
  3. Highest score ranks #1 within the same completion tier.
"""

import json
import os
import sqlite3
import threading
import time
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, quote, unquote, urlparse

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(BASE_DIR, "leaderboard.db")
VALID_PLANES = {"j20", "j35", "j10", "j16", "su57", "y20"}
VALID_COURSES = {"flypast", "wave", "slalom", "helix"}
DB_LOCK = threading.Lock()
MAX_AVATAR_BYTES = 2 * 1024 * 1024  # 2 MB cap for proxied avatars


def open_db():
    conn = sqlite3.connect(DB_PATH, timeout=10.0)
    conn.execute("PRAGMA busy_timeout = 5000")
    return conn


def safe_int(val, default=0, lo=0, hi=99999):
    try:
        n = int(val)
    except (TypeError, ValueError):
        n = default
    return max(lo, min(hi, n))


def init_db():
    with DB_LOCK:
        conn = open_db()
        try:
            conn.execute("PRAGMA journal_mode = WAL")
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS scores (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    callsign TEXT NOT NULL,
                    bili_uid TEXT NOT NULL DEFAULT '',
                    avatar_url TEXT NOT NULL DEFAULT '',
                    plane_id TEXT NOT NULL,
                    course_id TEXT NOT NULL,
                    score INTEGER NOT NULL,
                    hoops INTEGER NOT NULL,
                    total_hoops INTEGER NOT NULL,
                    all_clear INTEGER NOT NULL,
                    formation INTEGER NOT NULL DEFAULT 0,
                    stunts TEXT NOT NULL DEFAULT '[]',
                    created_at INTEGER NOT NULL
                )
                """
            )
            conn.execute(
                """
                CREATE INDEX IF NOT EXISTS idx_scores_board
                ON scores (plane_id, course_id, all_clear DESC, score DESC, hoops DESC, created_at ASC)
                """
            )
            conn.commit()
        finally:
            conn.close()


def query_board(plane_id, course_id, limit=20):
    conn = open_db()
    try:
        conn.row_factory = sqlite3.Row
        rows = conn.execute(
            """
            SELECT id, callsign, bili_uid, avatar_url, plane_id, course_id, score, hoops, total_hoops,
                   all_clear, formation, stunts, created_at
            FROM scores
            WHERE plane_id = ? AND course_id = ?
            ORDER BY all_clear DESC, score DESC, hoops DESC, created_at ASC
            LIMIT ?
            """,
            (plane_id, course_id, limit),
        ).fetchall()
    finally:
        conn.close()
    result = []
    for idx, r in enumerate(rows, start=1):
        try:
            stunts = json.loads(r["stunts"] or "[]")
        except Exception:
            stunts = []
        result.append(
            {
                "id": r["id"],
                "rank": idx,
                "callsign": r["callsign"],
                "biliUid": r["bili_uid"] or "",
                "avatarUrl": r["avatar_url"] or "",
                "planeId": r["plane_id"],
                "courseId": r["course_id"],
                "score": r["score"],
                "hoops": r["hoops"],
                "totalHoops": r["total_hoops"],
                "allClear": bool(r["all_clear"]),
                "formation": bool(r["formation"]),
                "stunts": stunts,
                "createdAt": r["created_at"],
            }
        )
    return result


class AirshowHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=BASE_DIR, **kwargs)

    def end_headers(self):
        path = urlparse(self.path).path
        if path == "/" or path.endswith((".html", ".js", ".css")):
            self.send_header("Cache-Control", "no-cache, no-store, must-revalidate")
            self.send_header("Pragma", "no-cache")
            self.send_header("Expires", "0")
        super().end_headers()

    def send_json(self, status, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        parsed = urlparse(self.path)
        if parsed.path == "/api/bili-user":
            qs = parse_qs(parsed.query)
            uid = (qs.get("uid", [""])[0] or "").strip()
            if not uid.isdigit() or len(uid) > 20:
                self.send_json(400, {"error": "请输入正确的 B站 UID 数字"})
                return
            try:
                api_url = f"https://api.bilibili.com/x/web-interface/card?mid={uid}"
                req = urllib.request.Request(
                    api_url,
                    headers={
                        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36",
                        "Referer": "https://www.bilibili.com/",
                    },
                )
                with urllib.request.urlopen(req, timeout=6) as resp:
                    payload = json.loads(resp.read().decode("utf-8"))
                card = (payload.get("data") or {}).get("card") or {}
                name = str(card.get("name") or "").strip()
                face = str(card.get("face") or "").strip()
                if not name:
                    self.send_json(404, {"error": "未找到该 B站 UID 用户"})
                    return
                if face.startswith("http://"):
                    face = "https://" + face[7:]
                proxied_avatar = f"/api/bili-avatar?url={quote(face, safe='')}" if face else ""
                self.send_json(200, {"uid": uid, "name": name, "avatarUrl": proxied_avatar})
            except Exception as exc:
                self.send_json(502, {"error": f"读取 B站资料失败: {exc}"})
            return

        if parsed.path == "/api/bili-avatar":
            qs = parse_qs(parsed.query)
            raw_url = unquote((qs.get("url", [""])[0] or "").strip())
            parsed_img = urlparse(raw_url)
            host = (parsed_img.hostname or "").lower()
            valid_host = (
                host == "hdslb.com"
                or host.endswith(".hdslb.com")
                or host == "bilibili.com"
                or host.endswith(".bilibili.com")
            )
            if parsed_img.scheme not in ("http", "https") or not valid_host:
                self.send_json(400, {"error": "Invalid avatar host"})
                return
            try:
                req = urllib.request.Request(
                    raw_url,
                    headers={
                        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36",
                        "Referer": "https://www.bilibili.com/",
                    },
                )
                with urllib.request.urlopen(req, timeout=6) as resp:
                    img_bytes = resp.read(MAX_AVATAR_BYTES + 1)
                    if len(img_bytes) > MAX_AVATAR_BYTES:
                        self.send_json(413, {"error": "Avatar too large"})
                        return
                    ctype = resp.headers.get("Content-Type", "image/jpeg")
                self.send_response(200)
                self.send_header("Content-Type", ctype)
                self.send_header("Content-Length", str(len(img_bytes)))
                self.send_header("Cache-Control", "public, max-age=86400")
                self.end_headers()
                self.wfile.write(img_bytes)
            except Exception:
                self.send_json(502, {"error": "Failed to fetch avatar"})
            return

        if parsed.path == "/api/leaderboard":
            qs = parse_qs(parsed.query)
            plane_id = (qs.get("plane", ["j20"])[0] or "j20").strip()
            course_id = (qs.get("course", ["flypast"])[0] or "flypast").strip()
            if plane_id not in VALID_PLANES:
                plane_id = "j20"
            if course_id not in VALID_COURSES:
                course_id = "flypast"
            entries = query_board(plane_id, course_id, limit=20)
            self.send_json(200, {"planeId": plane_id, "courseId": course_id, "entries": entries})
            return
        super().do_GET()

    def do_POST(self):
        parsed = urlparse(self.path)
        if parsed.path != "/api/leaderboard":
            self.send_json(404, {"error": "Not found"})
            return

        try:
            length = int(self.headers.get("Content-Length", "0"))
            raw = self.rfile.read(min(length, 16384))
            data = json.loads(raw.decode("utf-8"))
        except Exception:
            self.send_json(400, {"error": "Invalid JSON"})
            return

        plane_id = str(data.get("planeId", "j20")).strip()
        course_id = str(data.get("courseId", "flypast")).strip()
        if plane_id not in VALID_PLANES or course_id not in VALID_COURSES:
            self.send_json(400, {"error": "Invalid planeId or courseId"})
            return

        if not bool(data.get("gestureVerified")):
            self.send_json(403, {"error": "仅限开启摄像头「手势操控」完赛方可上榜"})
            return

        callsign = str(data.get("callsign", "")).strip()[:20] or "金湾飞行员"
        bili_uid = str(data.get("biliUid", "")).strip()[:20]
        raw_avatar = str(data.get("avatarUrl", "")).strip()[:512]
        avatar_url = raw_avatar if raw_avatar.startswith("/api/bili-avatar?") else ""
        score = safe_int(data.get("score", 0), 0, 0, 99999)
        hoops = safe_int(data.get("hoops", 0), 0, 0, 20)
        total_hoops = safe_int(data.get("totalHoops", 6), 6, 1, 20)
        all_clear = 1 if (bool(data.get("allClear")) and hoops >= total_hoops) else 0
        formation = 1 if bool(data.get("formation")) else 0
        stunts_raw = data.get("stunts", [])
        if not isinstance(stunts_raw, list):
            stunts_raw = []
        stunts = [str(s)[:12] for s in stunts_raw[:5]]
        now_ms = int(time.time() * 1000)

        with DB_LOCK:
            conn = open_db()
            try:
                cur = conn.execute(
                    """
                    INSERT INTO scores (
                        callsign, bili_uid, avatar_url, plane_id, course_id, score, hoops, total_hoops,
                        all_clear, formation, stunts, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        callsign,
                        bili_uid,
                        avatar_url,
                        plane_id,
                        course_id,
                        score,
                        hoops,
                        total_hoops,
                        all_clear,
                        formation,
                        json.dumps(stunts, ensure_ascii=False),
                        now_ms,
                    ),
                )
                row_id = cur.lastrowid
                # Compute exact rank on this (plane_id, course_id) board
                rank_row = conn.execute(
                    """
                    SELECT COUNT(*) FROM scores
                    WHERE plane_id = ? AND course_id = ? AND (
                        all_clear > ?
                        OR (all_clear = ? AND score > ?)
                        OR (all_clear = ? AND score = ? AND hoops > ?)
                        OR (all_clear = ? AND score = ? AND hoops = ? AND created_at < ?)
                    )
                    """,
                    (
                        plane_id,
                        course_id,
                        all_clear,
                        all_clear,
                        score,
                        all_clear,
                        score,
                        hoops,
                        all_clear,
                        score,
                        hoops,
                        now_ms,
                    ),
                ).fetchone()
                conn.commit()
            finally:
                conn.close()

        rank = (rank_row[0] if rank_row else 0) + 1
        entries = query_board(plane_id, course_id, limit=20)
        self.send_json(200, {"id": row_id, "rank": rank, "entries": entries})


if __name__ == "__main__":
    init_db()
    port = int(os.environ.get("PORT", "19020"))
    server = ThreadingHTTPServer(("127.0.0.1", port), AirshowHandler)
    print(f"Zhuhai Airshow server running on http://127.0.0.1:{port} (SQLite: {DB_PATH})", flush=True)
    server.serve_forever()
