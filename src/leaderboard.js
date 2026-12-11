(function (global) {
  'use strict';

  const PROFILE_KEY = 'zhuhai_bili_profile_v1';
  const LOCAL_BOARD_KEY = 'zhuhai_local_leaderboard_v1';

  const TOY_BOARD_MAP = { flypast: 1, wave: 2, slalom: 3, helix: 4 };
  const ALL_CLEAR_OFFSET = 1000000;

  function isLocalServerHost() {
    if (!global.location) return false;
    const h = global.location.hostname || '';
    return h === '127.0.0.1' || h === 'localhost';
  }

  async function hasToyApi(method) {
    if (!global.toy || typeof global.toy[method] !== 'function') return false;
    if (isLocalServerHost()) return false;
    if (typeof global.toy.isSupport === 'function') {
      try {
        const ok = await Promise.race([
          Promise.resolve(global.toy.isSupport(method)),
          new Promise((resolve) => setTimeout(() => resolve(false), 600)),
        ]);
        return Boolean(ok);
      } catch (_) {
        return false;
      }
    }
    return true;
  }

  function normalizeAvatarForCanvas(rawFace) {
    const face = String(rawFace || '').trim();
    if (!face) return '';
    if (face.startsWith('/api/bili-avatar')) return face;
    const httpsFace = face.startsWith('http://') ? `https://${face.slice(7)}` : face;
    // Proxy hdslb/bilibili avatars via local server ONLY on local dev host (static Toy CDN has no /api/bili-avatar)
    if (/^https:\/\/[^/]*(hdslb\.com|bilibili\.com)\//i.test(httpsFace) && isLocalServerHost()) {
      return `/api/bili-avatar?url=${encodeURIComponent(httpsFace)}`;
    }
    return httpsFace;
  }

  function extractProfileFromObj(u) {
    if (!u || typeof u !== 'object') return null;
    const name = String(u.nickname || u.name || u.uname || u.nickName || '').trim();
    const uid = String(u.toyOpenId || u.uid || u.mid || u.userId || '').trim();
    const face = normalizeAvatarForCanvas(u.avatar || u.avatarUrl || u.face || u.headImg || '');
    if (!name && !uid) return null;
    return { uid, name, avatarUrl: face };
  }

  // Async probe for official Bilibili Toy SDK (window.toy.getUserProfile) + legacy host bridges
  async function resolveToyHostProfile() {
    try {
      if (await hasToyApi('getUserProfile')) {
        const res = await global.toy.getUserProfile();
        const p = extractProfileFromObj(res);
        if (p && p.name) {
          saveProfile(p);
          return p;
        }
      }
      const candidates = [
        global.biliToy && global.biliToy.getUserInfo,
        global.BiliToy && global.BiliToy.getUserInfo,
        global.bilibili && global.bilibili.getUserInfo,
        global.bili && global.bili.getUserInfo,
      ];
      for (let i = 0; i < candidates.length; i += 1) {
        if (typeof candidates[i] === 'function') {
          const res = await Promise.resolve(candidates[i]());
          const p = extractProfileFromObj(res && (res.data || res.user || res));
          if (p && p.name) {
            saveProfile(p);
            return p;
          }
        }
      }
      if (global.biliBridge && typeof global.biliBridge.callHandler === 'function') {
        const res = await new Promise((resolve) => {
          let settled = false;
          const timer = setTimeout(() => { if (!settled) { settled = true; resolve(null); } }, 1200);
          try {
            global.biliBridge.callHandler('user.getUserInfo', {}, (r) => {
              if (!settled) { settled = true; clearTimeout(timer); resolve(r); }
            });
          } catch (_) {
            if (!settled) { settled = true; clearTimeout(timer); resolve(null); }
          }
        });
        const p = extractProfileFromObj(res && (res.data || res));
        if (p && p.name) {
          saveProfile(p);
          return p;
        }
      }
    } catch (_) {}
    return null;
  }

  function loadSavedProfile() {
    // 1. Auto-detect Bilibili Toy / Web host injected profile or URL query params
    try {
      const hostUser = global.__BILI_USER__
        || (global.__INITIAL_STATE__ && global.__INITIAL_STATE__.user)
        || (global.biliToy && global.biliToy.user)
        || (global.bilibili && global.bilibili.user);
      const parsedHost = extractProfileFromObj(hostUser);
      if (parsedHost && parsedHost.name) return parsedHost;

      const params = new URLSearchParams(global.location.search);
      if (params.get('bili_name') || params.get('bili_uid')) {
        return {
          uid: (params.get('bili_uid') || '').trim(),
          name: (params.get('bili_name') || '').trim(),
          avatarUrl: normalizeAvatarForCanvas(params.get('bili_avatar') || ''),
        };
      }
    } catch (_) {}

    // 2. Fall back to persisted local profile
    try {
      const saved = JSON.parse(localStorage.getItem(PROFILE_KEY) || 'null');
      if (saved && (saved.name || saved.uid)) return saved;
    } catch (_) {}

    return { uid: '', name: '', avatarUrl: '' };
  }

  function saveProfile(profile) {
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    } catch (_) {}
  }

  async function fetchBiliUserByUid(uid) {
    const clean = String(uid || '').trim();
    if (!/^\d{1,20}$/.test(clean)) {
      throw new Error('请输入正确的 B站 UID 数字');
    }
    const resp = await fetch(`/api/bili-user?uid=${encodeURIComponent(clean)}`);
    const data = await resp.json();
    if (!resp.ok || !data.name) {
      throw new Error(data.error || '未能读取该 B站 UID');
    }
    const profile = {
      uid: data.uid,
      name: data.name,
      avatarUrl: data.avatarUrl || '',
    };
    saveProfile(profile);
    return profile;
  }

  function sortEntries(list) {
    return list.slice().sort((a, b) => {
      const acA = a.allClear ? 1 : 0;
      const acB = b.allClear ? 1 : 0;
      if (acB !== acA) return acB - acA; // Full challenge completion ALWAYS ranks higher!
      if (b.score !== a.score) return b.score - a.score;
      if ((b.hoops || 0) !== (a.hoops || 0)) return (b.hoops || 0) - (a.hoops || 0);
      return (a.createdAt || 0) - (b.createdAt || 0);
    });
  }

  function loadLocalBoard(planeId, courseId) {
    try {
      const all = JSON.parse(localStorage.getItem(LOCAL_BOARD_KEY) || '{}') || {};
      const key = `${planeId}__${courseId}`;
      const sorted = sortEntries(all[key] || []).slice(0, 20);
      return sorted.map((e, i) => ({ ...e, rank: i + 1 }));
    } catch (_) {
      return [];
    }
  }

  function saveLocalEntry(entry) {
    try {
      const all = JSON.parse(localStorage.getItem(LOCAL_BOARD_KEY) || '{}') || {};
      const key = `${entry.planeId}__${entry.courseId}`;
      const list = all[key] || [];
      const item = { ...entry, id: Date.now(), createdAt: Date.now() };
      list.push(item);
      const sorted = sortEntries(list);
      all[key] = sorted.slice(0, 30);
      localStorage.setItem(LOCAL_BOARD_KEY, JSON.stringify(all));
      const idx = sorted.findIndex((x) => x.id === item.id);
      return {
        rank: idx >= 0 ? idx + 1 : 1,
        entries: sorted.slice(0, 20).map((e, i) => ({ ...e, rank: i + 1 })),
      };
    } catch (_) {
      return { rank: 1, entries: [] };
    }
  }

  function mapToyRankItems(list, planeId, courseId) {
    return (list || []).map((item, idx) => {
      const rawScore = Number(item.score || 0);
      const allClear = rawScore >= ALL_CLEAR_OFFSET;
      const displayScore = allClear ? rawScore - ALL_CLEAR_OFFSET : rawScore;
      return {
        id: `toy_${idx}_${item.rank || idx + 1}`,
        rank: item.rank || idx + 1,
        callsign: String(item.nickname || 'B站飞行员'),
        avatarUrl: normalizeAvatarForCanvas(item.avatar || ''),
        planeId,
        courseId,
        score: displayScore,
        hoops: allClear ? 6 : 0,
        totalHoops: 6,
        allClear,
      };
    });
  }

  async function fetchBoard(planeId, courseId) {
    // 1. Official Bilibili Toy Global Leaderboard SDK (boards 1..4 per challenge)
    if (await hasToyApi('getRankList')) {
      try {
        const board = TOY_BOARD_MAP[courseId] || 1;
        const list = await global.toy.getRankList({ board, period: 'all', limit: 20 });
        if (Array.isArray(list)) {
          return mapToyRankItems(list, planeId, courseId);
        }
      } catch (_) {}
    }
    // 2. Local SQLite server (when running locally via server.py)
    if (isLocalServerHost()) {
      try {
        const resp = await fetch(
          `/api/leaderboard?plane=${encodeURIComponent(planeId)}&course=${encodeURIComponent(courseId)}`
        );
        if (resp.ok) {
          const data = await resp.json();
          return Array.isArray(data.entries) ? data.entries : [];
        }
      } catch (_) {}
    }
    return loadLocalBoard(planeId, courseId);
  }

  async function submitScore(payload) {
    // 1. Official Bilibili Toy Global Leaderboard SDK
    if (await hasToyApi('submitScore')) {
      try {
        const board = TOY_BOARD_MAP[payload.courseId] || 1;
        const baseScore = Math.max(0, Math.min(999999, Math.round(Number(payload.score) || 0)));
        const encodedScore = (payload.allClear ? ALL_CLEAR_OFFSET : 0) + baseScore;
        await global.toy.submitScore({ board, score: encodedScore });
        let rank = 1;
        if (await hasToyApi('getMyRank')) {
          try {
            const my = await global.toy.getMyRank({ board, period: 'all' });
            if (my && my.ranked && my.rank) rank = my.rank;
          } catch (_) {}
        }
        const entries = await fetchBoard(payload.planeId, payload.courseId);
        return { rank, entries };
      } catch (_) {}
    }
    // 2. Local SQLite server
    if (isLocalServerHost()) {
      try {
        const resp = await fetch('/api/leaderboard', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (resp.ok) {
          return await resp.json();
        }
      } catch (_) {}
    }
    return saveLocalEntry(payload);
  }

  global.AirshowLeaderboard = {
    loadSavedProfile,
    resolveToyHostProfile,
    saveProfile,
    fetchBiliUserByUid,
    fetchBoard,
    submitScore,
  };
})(window);
