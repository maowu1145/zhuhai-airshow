(function (global) {
  'use strict';

  const HAND_CONNECTIONS = [
    [0, 1], [1, 2], [2, 3], [3, 4],
    [0, 5], [5, 6], [6, 7], [7, 8],
    [5, 9], [9, 10], [10, 11], [11, 12],
    [9, 13], [13, 14], [14, 15], [15, 16],
    [13, 17], [0, 17], [17, 18], [18, 19], [19, 20],
  ];

  function dist2(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  function dist3(a, b) {
    return Math.hypot(
      (a.x || 0) - (b.x || 0),
      (a.y || 0) - (b.y || 0),
      (a.z || 0) - (b.z || 0)
    );
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function applyDeadzone(v, dz) {
    if (Math.abs(v) <= dz) return 0;
    const sign = v > 0 ? 1 : -1;
    return sign * Math.min(1, (Math.abs(v) - dz) / (1 - dz));
  }

  function isFingerExtended(lm, mcpIdx, pipIdx, tipIdx) {
    const wrist = lm[0];
    const dTip = dist2(wrist, lm[tipIdx]);
    const dPip = dist2(wrist, lm[pipIdx]);
    const dMcp = dist2(wrist, lm[mcpIdx]);
    return dTip > dPip * 1.06 && dTip > dMcp * 1.25;
  }

  // Continuous analog fist tightness: 0.0 (open palm) -> 1.0 (tightly clenched fist)
  // Uses 3D worldLandmarks when available so perspective tilt/rotation of the fist never skews it.
  function computeFistTightness(lm, worldLm) {
    const pts = worldLm && worldLm.length >= 21 ? worldLm : lm;
    const use3D = pts === worldLm;
    const dFn = use3D ? dist3 : dist2;

    const wrist = pts[0];
    // Rigid palm reference length (average of wrist->index, wrist->middle, wrist->pinky)
    const palmLen = Math.max(
      0.03,
      (dFn(wrist, pts[5]) + dFn(wrist, pts[9]) + dFn(wrist, pts[17])) / 3
    );

    const fingerPairs = [
      [5, 8],   // index
      [9, 12],  // middle
      [13, 16], // ring
      [17, 20], // pinky
    ];

    let tipToWristSum = 0;
    let tipToMcpSum = 0;
    for (let i = 0; i < fingerPairs.length; i += 1) {
      const [mcpIdx, tipIdx] = fingerPairs[i];
      tipToWristSum += dFn(wrist, pts[tipIdx]) / palmLen;
      tipToMcpSum += dFn(pts[mcpIdx], pts[tipIdx]) / palmLen;
    }

    const avgWrist = tipToWristSum / 4;
    const avgMcp = tipToMcpSum / 4;

    // Open hand: avgWrist ~1.88, avgMcp ~1.02
    // Tight fist: avgWrist ~0.92, avgMcp ~0.46
    const openWrist = clamp((avgWrist - 0.94) / (1.84 - 0.94), 0, 1);
    const openMcp = clamp((avgMcp - 0.46) / (1.00 - 0.46), 0, 1);
    const openScore = openWrist * 0.55 + openMcp * 0.45;
    const rawGrip = 1 - openScore;

    // Gentle deadzone at open hand, smooth progressive ramp to 1.0 at full clench
    const normalized = clamp((rawGrip - 0.14) / 0.78, 0, 1);
    return Math.pow(normalized, 1.15);
  }

  class HandTracker {
    constructor(options) {
      this.video = options.video;
      this.previewCanvas = options.previewCanvas;
      this.previewCtx = this.previewCanvas ? this.previewCanvas.getContext('2d') : null;
      this.onStatus = options.onStatus || (() => {});
      this.onHand = options.onHand || (() => {});

      this.worker = null;
      this.stream = null;
      this.usedToyCamera = false;
      this.active = false;
      this.workerReady = false;
      this.inFlight = false;
      this.lastDetectTs = 0;
      this.rafId = 0;

      // Smoothed hand state
      this.hasHand = false;
      this.x = 0.5;
      this.y = 0.5;
      this.palmX = 0.5;
      this.palmY = 0.5;
      this.depth = 0.5;
      this.moveX = 0;     // -1 (left) .. +1 (right)
      this.moveY = 0;     // -1 (down) .. +1 (up)
      this.palmRoll = 0;  // continuous radians around wrist axis
      this.fistGrip = 0;  // 0.0 (open) .. 1.0 (tight fist max acceleration)
      this._rollSign = 1;
      this.pinching = false;
      this.openPalm = false;
      this.okSign = false;

      // Personal calibrated neutral baseline (defaults to center until calibrated)
      this.cal = {
        calibrated: false,
        neutralX: 0.5,
        neutralY: 0.52,
        neutralRoll: 0,
        neutralDepth: 0.45,
      };
    }

    setCalibration(neutralX, neutralY, neutralRoll, neutralDepth) {
      this.cal.calibrated = true;
      this.cal.neutralX = clamp(neutralX, 0.12, 0.88);
      this.cal.neutralY = clamp(neutralY, 0.15, 0.85);
      this.cal.neutralRoll = Number.isFinite(neutralRoll) ? neutralRoll : 0;
      this.cal.neutralDepth = clamp(neutralDepth, 0.1, 0.9);
    }

    async hasToyCameraApi() {
      if (typeof window === 'undefined' || !window.toy || typeof window.toy.requestCamera !== 'function') {
        return false;
      }
      const host = (window.location && window.location.hostname) || '';
      if (host === '127.0.0.1' || host === 'localhost') {
        return false;
      }
      if (typeof window.toy.isSupport === 'function') {
        try {
          const ok = await Promise.race([
            Promise.resolve(window.toy.isSupport('requestCamera')),
            new Promise((resolve) => setTimeout(() => resolve(true), 500)),
          ]);
          return Boolean(ok);
        } catch (_) {
          return true;
        }
      }
      return true;
    }

    releaseCameraStream() {
      const s = this.stream;
      this.stream = null;
      const wasToy = this.usedToyCamera;
      this.usedToyCamera = false;
      if (s) {
        if (wasToy && typeof window !== 'undefined' && window.toy && typeof window.toy.stopMedia === 'function') {
          try {
            Promise.resolve(window.toy.stopMedia(s)).catch(() => {});
          } catch (_) {}
        }
        try {
          s.getTracks().forEach((t) => t.stop());
        } catch (_) {}
      }
      if (this.video) {
        this.video.srcObject = null;
      }
    }

    async requestCameraStream(useToy) {
      if (useToy && typeof window !== 'undefined' && window.toy && typeof window.toy.requestCamera === 'function') {
        const stream = await window.toy.requestCamera({ facingMode: 'user' });
        this.usedToyCamera = true;
        return stream;
      }

      const getUM = (navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function')
        ? (c) => navigator.mediaDevices.getUserMedia(c)
        : (navigator.getUserMedia || navigator.webkitGetUserMedia || navigator.mozGetUserMedia)
          ? (c) => new Promise((resolve, reject) => {
              const legacy = navigator.getUserMedia || navigator.webkitGetUserMedia || navigator.mozGetUserMedia;
              legacy.call(navigator, c, resolve, reject);
            })
          : null;

      if (!getUM) {
        const err = new Error('getUserMedia unavailable');
        err.name = 'NotSupportedError';
        throw err;
      }

      const candidates = [
        { video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false },
        { video: { facingMode: 'user' }, audio: false },
        { video: true, audio: false },
      ];
      let lastErr = null;
      for (let i = 0; i < candidates.length; i += 1) {
        try {
          this.usedToyCamera = false;
          return await getUM(candidates[i]);
        } catch (err) {
          lastErr = err;
          if (err && (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError' || err.name === 'SecurityError')) {
            throw err;
          }
        }
      }
      throw lastErr || new Error('Camera unavailable');
    }

    async start() {
      if (this.active) return;

      // Prefer official Bilibili Toy SDK camera API (window.toy.requestCamera) when inside Bilibili Toy!
      const useToy = await this.hasToyCameraApi();

      if (!useToy) {
        if (typeof window !== 'undefined' && window.isSecureContext === false) {
          this.onStatus('error', '需 HTTPS 才能开摄像头', '请使用 HTTPS 链接打开页面以启用摄像头');
          return;
        }
        try {
          const policy = document.permissionsPolicy || document.featurePolicy;
          if (policy && typeof policy.allowsFeature === 'function' && policy.allowsFeature('camera') === false) {
            this.onStatus('error', '平台未开放相机', '当前内置容器未开放摄像头权限，请用系统浏览器打开或直接触控游玩');
            return;
          }
        } catch (_) {}

        const hasLegacyGUM = Boolean(navigator.getUserMedia || navigator.webkitGetUserMedia || navigator.mozGetUserMedia);
        if ((!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') && !hasLegacyGUM) {
          this.onStatus('error', '当前环境不支持摄像头', '当前内置浏览器不支持网页摄像头接口，已自动启用触控模式');
          return;
        }
      }

      if (typeof Worker === 'undefined' || typeof createImageBitmap !== 'function' || typeof OffscreenCanvas === 'undefined') {
        this.onStatus('error', '内核版本偏低，请用触控', '当前 WebView 内核偏低，可直接单指触控飞行');
        return;
      }

      this.onStatus('loading', '正在启动摄像头...');

      try {
        this.stream = await this.requestCameraStream(useToy);
        if (this.video) {
          this.video.muted = true;
          this.video.playsInline = true;
          this.video.setAttribute('playsinline', '');
          this.video.setAttribute('webkit-playsinline', 'true');
          this.video.setAttribute('muted', '');
          this.video.srcObject = this.stream;
          // Per official Bilibili Toy SDK docs: explicit play() is required for async remote MediaStream on iOS
          const playPromise = this.video.play();
          if (playPromise && typeof playPromise.then === 'function') {
            await playPromise.catch(() => {});
          }
        }
      } catch (err) {
        this.releaseCameraStream();
        const name = (err && (err.code || err.name)) || '';
        const msgStr = (err && err.message) ? String(err.message) : '';
        const inIframe = (typeof window !== 'undefined' && window.self !== window.top);
        let shortMsg = '无法访问摄像头';
        let detailMsg = '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError' || /deny|denied|reject|cancel|auth/i.test(String(name) + ' ' + msgStr)) {
          shortMsg = '未开启相机权限';
          detailMsg = useToy
            ? '未获得相机授权，请重新点击开启并允许权限（或检查手机系统对哔哩哔哩的相机权限）'
            : (inIframe
              ? '当前页面位于平台沙盒中，未获得相机权限；请在右上角用系统浏览器打开，或直接触控游玩'
              : '请在手机「设置 → 哔哩哔哩/浏览器 → 相机」中允许访问，或直接触控游玩');
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          shortMsg = '未检测到摄像头';
          detailMsg = '未找到可用摄像头设备，可直接触控飞行';
        } else if (name === 'NotReadableError' || name === 'TrackStartError') {
          shortMsg = '摄像头被占用';
          detailMsg = '摄像头正被其他应用占用，请关闭后重试';
        } else if (name) {
          shortMsg = `相机不可用 (${name})`;
          detailMsg = `摄像头启动失败 (${name})，可直接触控飞行`;
        }
        this.onStatus('error', shortMsg, detailMsg);
        throw err;
      }

      if (!this.worker) {
        this.onStatus('loading', '加载手势模型...');
        try {
          await this.initWorker();
        } catch (err) {
          this.releaseCameraStream();
          if (this.worker) {
            try { this.worker.terminate(); } catch (_) {}
            this.worker = null;
            this.workerReady = false;
          }
          throw err;
        }
      }

      this.active = true;
      this.onStatus('ready', '手势已就绪');
      this.loop();
    }

    initWorker() {
      return new Promise((resolve, reject) => {
        const worker = new Worker('./src/vision-worker.js');
        this.worker = worker;
        const baseUrl = new URL('./', window.location.href).href;

        worker.onmessage = (event) => {
          const msg = event.data;
          if (!msg) return;
          if (msg.type === 'ready') {
            this.workerReady = true;
            resolve();
          } else if (msg.type === 'error') {
            this.onStatus('error', '模型加载失败');
            reject(new Error(msg.message));
          } else if (msg.type === 'result') {
            this.inFlight = false;
            this.processLandmarks(msg.landmarks, msg.worldLandmarks);
          }
        };

        worker.onerror = (err) => {
          this.onStatus('error', '视觉引擎出错');
          reject(err);
        };

        worker.postMessage({ type: 'init', baseUrl });
      });
    }

    stop() {
      this.active = false;
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = 0;
      }
      this.releaseCameraStream();
      this.hasHand = false;
      this.pinching = false;
      this.openPalm = false;
      this.okSign = false;
      this.moveX = 0;
      this.moveY = 0;
      this.palmRoll = 0;
      this.fistGrip = 0;
      this.clearPreview();
      this.onHand({
        visible: false,
        landmarks: null,
        worldLandmarks: null,
        x: 0.5,
        y: 0.5,
        depth: 0.5,
        moveX: 0,
        moveY: 0,
        palmRoll: 0,
        fistGrip: 0,
        pinching: false,
        openPalm: false,
        okSign: false,
      });
      this.onStatus('idle', '开启摄像头');
    }

    loop() {
      if (!this.active) return;
      this.rafId = requestAnimationFrame(() => this.loop());

      if (
        !this.workerReady ||
        this.inFlight ||
        !this.video ||
        this.video.readyState < 2
      ) {
        return;
      }

      const now = performance.now();
      if (now - this.lastDetectTs < 24) return;
      this.lastDetectTs = now;
      this.inFlight = true;

      createImageBitmap(this.video)
        .then((bitmap) => {
          if (!this.active || !this.worker) {
            bitmap.close();
            this.inFlight = false;
            return;
          }
          this.worker.postMessage({ type: 'frame', bitmap, ts: now }, [bitmap]);
        })
        .catch(() => {
          this.inFlight = false;
        });
    }

    processLandmarks(lm, worldLm) {
      if (!lm || lm.length < 21) {
        this.hasHand = false;
        this.pinching = false;
        this.openPalm = false;
        this.okSign = false;
        this.moveX *= 0.85;
        this.moveY *= 0.85;
        this.palmRoll *= 0.85;
        this.fistGrip *= 0.8;
        this.drawPreview(null);
        this.onHand({
          visible: false,
          landmarks: null,
          worldLandmarks: null,
          x: this.x,
          y: this.y,
          depth: this.depth,
          moveX: 0,
          moveY: 0,
          palmRoll: 0,
          fistGrip: 0,
          pinching: false,
          openPalm: false,
          okSign: false,
        });
        return;
      }

      const thumb = lm[4];
      const index = lm[8];
      const wrist = lm[0];
      const midMcp = lm[9];

      const rawX = 1 - (thumb.x + index.x) * 0.5;
      const rawY = (thumb.y + index.y) * 0.5;
      // Use rigid palm center (average of wrist, index MCP, middle MCP, pinky MCP) so clenching
      // into a fist doesn't cause the tracked center to jump!
      const rawPalmX = 1 - (wrist.x + lm[5].x + midMcp.x + lm[17].x) * 0.25;
      const rawPalmY = (wrist.y + lm[5].y + midMcp.y + lm[17].y) * 0.25;

      const palmLen = Math.max(0.04, dist2(wrist, midMcp));
      const rawDepth = clamp((palmLen - 0.10) / 0.24, 0, 1);

      // Pinch detection with hysteresis
      const pinchRatio = dist2(thumb, index) / palmLen;
      if (!this.pinching && pinchRatio < 0.44) {
        this.pinching = true;
      } else if (this.pinching && pinchRatio > 0.58) {
        this.pinching = false;
      }

      // Continuous analog fist tightness (0 = open palm, 1 = tight fist)
      const rawFist = computeFistTightness(lm, worldLm);
      this.fistGrip = this.hasHand
        ? this.fistGrip + (rawFist - this.fistGrip) * 0.35
        : rawFist;

      // Open palm (all 4 fingers extended & spread, not clenching) -> tri-color smoke!
      const idxExt = isFingerExtended(lm, 5, 6, 8);
      const midExt = isFingerExtended(lm, 9, 10, 12);
      const ringExt = isFingerExtended(lm, 13, 14, 16);
      const pkyExt = isFingerExtended(lm, 17, 18, 20);
      const extCount = (idxExt ? 1 : 0) + (midExt ? 1 : 0) + (ringExt ? 1 : 0) + (pkyExt ? 1 : 0);
      const spreadRatio = dist2(lm[8], lm[20]) / palmLen;
      this.openPalm = !this.pinching && this.fistGrip < 0.18 && extCount >= 4 && spreadRatio > 0.72;

      // OK sign: thumb + index tips form a circle (pinchRatio < 0.50) while middle, ring & pinky are extended!
      const backThreeExt = (midExt ? 1 : 0) + (ringExt ? 1 : 0) + (pkyExt ? 1 : 0);
      this.okSign = pinchRatio < 0.52 && midExt && backThreeExt >= 2 && this.fistGrip < 0.42;

      const alpha = this.hasHand ? 0.48 : 1.0;
      const cursorAlpha = this.hasHand ? 0.62 : 1.0;
      // Boost UI cursor sensitivity around user's natural resting spot so corners & toolbars are effortless to reach
      const cx0 = this.cal.calibrated ? this.cal.neutralX : 0.5;
      const cy0 = this.cal.calibrated ? this.cal.neutralY : 0.5;
      const cursorGain = 1.55;
      const mappedX = clamp(0.5 + (rawX - cx0) * cursorGain, 0.01, 0.99);
      const mappedY = clamp(0.5 + (rawY - cy0) * cursorGain, 0.01, 0.99);
      this.x += (mappedX - this.x) * cursorAlpha;
      this.y += (mappedY - this.y) * cursorAlpha;
      this.palmX += (rawPalmX - this.palmX) * alpha;
      this.palmY += (rawPalmY - this.palmY) * alpha;
      this.depth += (rawDepth - this.depth) * 0.28;

      // Responsive hand position steering relative to user's calibrated comfortable neutral spot
      const normX = clamp((this.palmX - this.cal.neutralX) / 0.21, -1, 1);
      const normY = clamp((this.cal.neutralY - this.palmY) / 0.20, -1, 1);
      this.moveX = applyDeadzone(normX, 0.04);
      this.moveY = applyDeadzone(normY, 0.04);

      // Fist-robust axial roll around wrist:
      // Use rigid knuckle bar (index MCP #5 -> pinky MCP #17) in 3D worldLandmarks when available
      // so clenching into a fist never loses tracking, and guard against edge-on foreshortening flips.
      const rPts = worldLm && worldLm.length >= 21 ? worldLm : lm;
      const kdx = -(rPts[17].x - rPts[5].x); // mirrored X
      const kdy = rPts[17].y - rPts[5].y;
      const kSpan = Math.hypot(kdx, kdy);
      const refSpan = Math.max(0.02, dist2(rPts[0], rPts[9]));

      if (!this.hasHand && kSpan > refSpan * 0.25) {
        this._rollSign = kdx >= 0 ? 1 : -1;
      }

      // Only update roll angle when knuckle bar is clearly visible (prevents 180° flip when edge-on!)
      if (kSpan > refSpan * 0.24) {
        const rawAngle = Math.atan2(kdy * this._rollSign, kdx * this._rollSign);
        let diff = rawAngle - this.palmRoll;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        // Clamp per-frame angular jump for rock-solid fist rotation stability
        diff = clamp(diff, -0.45, 0.45);
        // Slightly higher smoothing when clenched into a tight fist to eliminate micro-jitter
        const rollAlpha = this.fistGrip > 0.4 ? 0.34 : 0.42;
        this.palmRoll = this.hasHand ? this.palmRoll + diff * rollAlpha : rawAngle;
      }

      // Relative roll from calibrated natural resting wrist angle
      let relRoll = this.palmRoll - this.cal.neutralRoll;
      while (relRoll > Math.PI) relRoll -= Math.PI * 2;
      while (relRoll < -Math.PI) relRoll += Math.PI * 2;
      const outRoll = Math.abs(relRoll) < 0.07 ? 0 : relRoll;
      this.hasHand = true;

      this.drawPreview(lm);

      this.onHand({
        visible: true,
        landmarks: lm,
        worldLandmarks: worldLm,
        x: this.x,
        y: this.y,
        palmX: this.palmX,
        palmY: this.palmY,
        rawRoll: this.palmRoll,
        depth: this.depth,
        moveX: this.moveX,
        moveY: this.moveY,
        palmRoll: outRoll,
        fistGrip: this.fistGrip,
        pinching: this.pinching,
        openPalm: this.openPalm,
        okSign: this.okSign,
      });
    }

    clearPreview() {
      if (!this.previewCtx || !this.previewCanvas) return;
      this.previewCtx.clearRect(0, 0, this.previewCanvas.width, this.previewCanvas.height);
    }

    drawPreview(lm) {
      if (!this.previewCtx || !this.previewCanvas) return;
      const ctx = this.previewCtx;
      const w = this.previewCanvas.width;
      const h = this.previewCanvas.height;
      ctx.clearRect(0, 0, w, h);

      if (!lm || lm.length < 21) return;

      ctx.strokeStyle =
        this.fistGrip > 0.35
          ? '#f59e0b'
          : this.openPalm
            ? '#fb7185'
            : this.pinching
              ? '#38bdf8'
              : 'rgba(255,255,255,0.78)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let i = 0; i < HAND_CONNECTIONS.length; i += 1) {
        const [a, b] = HAND_CONNECTIONS[i];
        const pa = lm[a];
        const pb = lm[b];
        ctx.moveTo((1 - pa.x) * w, pa.y * h);
        ctx.lineTo((1 - pb.x) * w, pb.y * h);
      }
      ctx.stroke();

      // Palm center dot + roll bar indicator
      const cx = (1 - (lm[0].x + lm[5].x + lm[9].x + lm[17].x) * 0.25) * w;
      const cy = (lm[0].y + lm[5].y + lm[9].y + lm[17].y) * 0.25 * h;
      ctx.fillStyle = this.fistGrip > 0.35 ? '#f59e0b' : this.openPalm ? '#fbbf24' : '#38bdf8';
      ctx.beginPath();
      ctx.arc(cx, cy, 4.5 + this.fistGrip * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  global.HandTracker = HandTracker;
})(window);
