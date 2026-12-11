(function (global) {
  'use strict';

  const PROFILE_KEY = 'zhuhai_bili_profile_v1';
  const LOCAL_BOARD_KEY = 'zhuhai_local_leaderboard_v1';

  function normalizeAvatarForCanvas(rawFace) {
    const face = String(rawFace || '').trim();
    if (!face) return '';
    if (face.startsWith('/api/bili-avatar')) return face;
    const httpsFace = face.startsWith('http://') ? `https://${face.slice(7)}` : face;
    // Proxy hdslb/bilibili avatars via local server when available so canvas toDataURL is never CORS-tainted
    if (/^https:\/\/[^/]*(hdslb\.com|bilibili\.com)\//i.test(httpsFace) && global.location && global.location.protocol.startsWith('http')) {
      return `/api/bili-avatar?url=${encodeURIComponent(httpsFace)}`;
    }
    return httpsFace;
  }

  function extractProfileFromObj(u) {
    if (!u || typeof u !== 'object') return null;
    const name = String(u.name || u.uname || u.nickname || u.nickName || '').trim();
    const uid = String(u.uid || u.mid || u.userId || '').trim();
    const face = normalizeAvatarForCanvas(u.avatarUrl || u.avatar || u.face || u.headImg || '');
    if (!name && !uid) return null;
    return { uid, name, avatarUrl: face };
  }

  // Async probe for Bilibili Toy / Bilibili Host SDK official user profile APIs
  async function resolveToyHostProfile() {
    try {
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

  async function fetchBoard(planeId, courseId) {
    try {
      const resp = await fetch(
        `/api/leaderboard?plane=${encodeURIComponent(planeId)}&course=${encodeURIComponent(courseId)}`
      );
      if (resp.ok) {
        const data = await resp.json();
        return Array.isArray(data.entries) ? data.entries : [];
      }
    } catch (_) {}
    return loadLocalBoard(planeId, courseId);
  }

  async function submitScore(payload) {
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
