(function () {
  'use strict';

  const {
    PLANE_TYPES,
    SHOW_COURSES,
    buildPlaneMesh,
    createSmokeRibbon,
    stepAerobaticFlight,
    simulatePreviewPoints,
  } = window.PaperPlanes;

  const LIFTOFF_SPEED = 20.5; // Runway speed (m/s) where nose rotates & lifts off
  const CLIMB_DURATION = 1.1; // Smooth autonomous liftoff climb before full flight takeover
  const SHOW_DURATION = 15.0;

  const isTouchDevice = ('ontouchstart' in window)
    || (navigator.maxTouchPoints > 0 && /Android|iPhone|iPad|iPod|Mobile|HarmonyOS/i.test(navigator.userAgent || ''));

  const TUTORIAL_STEPS = [
    {
      id: 'steer4',
      eyebrow: '起飞前教学 · 1 / 3',
      heading: '上下左右移动手掌',
      gesture: '🖐',
      modeCls: 'mode-steer',
      handDesc: '上下左右移动手掌，点亮四周方向箭头',
      mouseDesc: isTouchDevice ? '单指在屏幕上下左右滑动，点亮四个方向箭头' : '上下左右移动鼠标，点亮四周方向箭头',
      doneMsg: '✓ 四向控向已全部掌握！',
      check: () => tutDirs.up && tutDirs.down && tutDirs.left && tutDirs.right,
    },
    {
      id: 'fist',
      eyebrow: '起飞前教学 · 2 / 3',
      heading: '握紧拳头 · 加力加速',
      gesture: '✊',
      modeCls: 'mode-fist',
      handDesc: '握紧拳头点亮加力尾焰（握得越紧加速越猛）',
      mouseDesc: isTouchDevice ? '长按屏幕点亮加力尾焰加速' : '按住 Shift 键或鼠标左键，点亮加力尾焰加速',
      doneMsg: '✓ 握拳加速已掌握！',
      check: () => Math.max(steer.fistGrip, steer.pointerDown || steer.keyBoost ? 1 : 0) > 0.45,
    },
    {
      id: 'ok',
      eyebrow: '起飞前教学 · 3 / 3',
      heading: '学会了吗？比个 OK！',
      gesture: '👌',
      modeCls: 'mode-ok',
      handDesc: '比出 👌 OK 手势，马上进入跑道起飞！',
      mouseDesc: isTouchDevice ? '点击下方「👌 学会了」马上进入跑道起飞！' : '按空格键或点下方「👌 学会了」马上起飞！',
      doneMsg: '✓ 收到 👌！祝你飞行表演顺利！',
      check: () => Boolean(latestHand && latestHand.okSign),
    },
  ];

  // Sound engine
  const sound = window.AirshowSound ? new window.AirshowSound() : null;
  function unlockAudio() {
    if (sound) sound.unlock();
  }
  window.addEventListener('pointerdown', unlockAudio, { passive: true });
  window.addEventListener('keydown', unlockAudio, { passive: true });

  // Safe storage helpers for sandboxed / private / low-version WebViews
  function safeGetStorage(key, fallback) {
    try {
      const v = localStorage.getItem(key);
      return v === null ? fallback : v;
    } catch (_) {
      return fallback;
    }
  }
  function safeSetStorage(key, val) {
    try {
      localStorage.setItem(key, String(val));
    } catch (_) {}
  }

  // Per-course best hoops records
  let courseRecords = {};
  try {
    courseRecords = JSON.parse(safeGetStorage('zhuhai_best_hoops_v1', '{}')) || {};
  } catch (_) {
    courseRecords = {};
  }
  function saveCourseRecord(courseId, count) {
    if ((courseRecords[courseId] || 0) < count) {
      courseRecords[courseId] = count;
      safeSetStorage('zhuhai_best_hoops_v1', JSON.stringify(courseRecords));
    }
  }

  // DOM elements
  const canvas = document.getElementById('scene-canvas');
  const btnCamera = document.getElementById('btn-camera');
  const camLabel = document.getElementById('cam-label');
  const btnCalibrate = document.getElementById('btn-calibrate');
  const welcomeModal = document.getElementById('welcome-modal');
  const btnWelcomeCam = document.getElementById('btn-welcome-cam');
  const btnWelcomeMouse = document.getElementById('btn-welcome-mouse');
  const calModal = document.getElementById('cal-modal');
  const calRingArc = document.getElementById('cal-ring-arc');
  const calIcon = document.getElementById('cal-icon');
  const calStatus = document.getElementById('cal-status');
  const btnCalSkip = document.getElementById('btn-cal-skip');
  const btnQuality = document.getElementById('btn-quality');
  const qualityLabel = document.getElementById('quality-label');
  const btnSensitivity = document.getElementById('btn-sensitivity');
  const sensitivityLabel = document.getElementById('sensitivity-label');
  const btnSound = document.getElementById('btn-sound');
  const soundIcoOn = document.getElementById('sound-ico-on');
  const soundIcoOff = document.getElementById('sound-ico-off');
  const btnLeaderboard = document.getElementById('btn-leaderboard');
  const leaderboardModal = document.getElementById('leaderboard-modal');
  const btnLbClose = document.getElementById('btn-lb-close');
  const lbPlaneTabs = document.getElementById('lb-plane-tabs');
  const lbCourseTabs = document.getElementById('lb-course-tabs');
  const lbList = document.getElementById('lb-list');
  const lbUidInput = document.getElementById('lb-uid-input');
  const btnLbBind = document.getElementById('btn-lb-bind');
  const lbBindStatus = document.getElementById('lb-bind-status');
  const finaleBiliBar = document.getElementById('finale-bili-bar');
  const finaleBiliAvatar = document.getElementById('finale-bili-avatar');
  const finaleBiliInitial = document.getElementById('finale-bili-initial');
  const finaleBiliInput = document.getElementById('finale-bili-input');
  const btnBiliSubmit = document.getElementById('btn-bili-submit');
  const finaleBiliStatus = document.getElementById('finale-bili-status');
  const btnGuide = document.getElementById('btn-guide');
  const guideBtnLabel = document.getElementById('guide-btn-label');
  const hudReady = document.getElementById('hud-ready');
  const readyEyebrow = document.getElementById('ready-eyebrow');
  const readyHeading = document.getElementById('ready-heading');
  const hudLaunching = document.getElementById('hud-launching');
  const launchLabel = document.getElementById('launch-label');
  const launchProgress = document.getElementById('launch-progress');
  const hudReplay = document.getElementById('hud-replay');
  const replayLabel = document.getElementById('replay-label');
  const hudFlight = document.getElementById('hud-flight');
  const flightCourseName = document.getElementById('flight-course-name');
  const timerVal = document.getElementById('timer-val');
  const distanceVal = document.getElementById('distance-val');
  const speedVal = document.getElementById('speed-val');
  const hoopVal = document.getElementById('hoop-val');
  const hoopTotal = document.getElementById('hoop-total');
  const scoreVal = document.getElementById('score-val');
  const comboPill = document.getElementById('combo-pill');
  const boostPill = document.getElementById('boost-pill');
  const smokePill = document.getElementById('smoke-pill');
  const sonicFlash = document.getElementById('sonic-flash');
  const finaleCard = document.getElementById('finale-card');
  const finaleCrest = document.getElementById('finale-crest');
  const finaleEyebrow = document.getElementById('finale-eyebrow');
  const finaleRank = document.getElementById('finale-rank');
  const finalePraise = document.getElementById('finale-praise');
  const finaleBadges = document.getElementById('finale-badges');
  const confettiCanvas = document.getElementById('confetti-canvas');
  const confettiCtx = confettiCanvas ? confettiCanvas.getContext('2d') : null;
  let confettiParticles = [];
  let confettiTimers = [];

  function clearCelebrationParticles() {
    confettiParticles = [];
    confettiTimers.forEach((id) => clearTimeout(id));
    confettiTimers = [];
    if (confettiCtx && confettiCanvas) {
      confettiCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
    }
  }

  function resizeConfettiCanvas() {
    if (!confettiCanvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    confettiCanvas.width = Math.floor(window.innerWidth * dpr);
    confettiCanvas.height = Math.floor(window.innerHeight * dpr);
    if (confettiCtx) confettiCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resizeConfettiCanvas();
  window.addEventListener('resize', resizeConfettiCanvas);

  function spawnConfettiCannon(originX, originY, dirX, count) {
    const colors = ['#fb7185', '#fbbf24', '#38bdf8', '#34d399', '#fb923c', '#ffffff', '#a78bfa'];
    for (let i = 0; i < count; i += 1) {
      const spread = (Math.random() - 0.5) * 0.95;
      const baseAngle = dirX > 0 ? -Math.PI * 0.34 : -Math.PI * 0.66;
      const ang = baseAngle + spread;
      const speed = 360 + Math.random() * 520;
      confettiParticles.push({
        kind: 'confetti',
        x: originX,
        y: originY,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed - 120,
        w: 6 + Math.random() * 6,
        h: 4 + Math.random() * 4,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 12,
        color: colors[i % colors.length],
        life: 0,
        maxLife: 2.6 + Math.random() * 1.4,
      });
    }
  }

  function spawnSkyFirework(cx, cy, count) {
    const palettes = [
      ['#fde047', '#f59e0b', '#ffffff'],
      ['#38bdf8', '#7dd3fc', '#ffffff'],
      ['#fb7185', '#fda4af', '#fef08a'],
    ];
    const pal = palettes[Math.floor(Math.random() * palettes.length)];
    for (let i = 0; i < count; i += 1) {
      const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.14;
      const speed = 90 + Math.random() * 210;
      confettiParticles.push({
        kind: 'spark',
        x: cx,
        y: cy,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed,
        r: 2.2 + Math.random() * 2.4,
        color: pal[i % pal.length],
        life: 0,
        maxLife: 0.95 + Math.random() * 0.55,
      });
    }
  }

  function launchCelebrationParticles(isAllClear) {
    clearCelebrationParticles();
    const w = window.innerWidth;
    const h = window.innerHeight;
    // Twin celebratory airshow confetti cannons from lower corners
    spawnConfettiCannon(w * 0.08, h * 0.88, 1, isAllClear ? 58 : 34);
    spawnConfettiCannon(w * 0.92, h * 0.88, -1, isAllClear ? 58 : 34);
    // Staggered sky firework bursts around upper sky
    confettiTimers.push(setTimeout(() => spawnSkyFirework(w * 0.24, h * 0.24, 34), 200));
    confettiTimers.push(setTimeout(() => spawnSkyFirework(w * 0.76, h * 0.22, 34), 480));
    if (isAllClear) {
      confettiTimers.push(setTimeout(() => spawnSkyFirework(w * 0.50, h * 0.16, 44), 820));
    }
  }

  function stepCelebrationParticles(dt) {
    if (!confettiCtx || !confettiCanvas || confettiParticles.length === 0) return;
    confettiCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    for (let i = confettiParticles.length - 1; i >= 0; i -= 1) {
      const p = confettiParticles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        confettiParticles.splice(i, 1);
        continue;
      }
      const alpha = Math.max(0, 1 - Math.pow(p.life / p.maxLife, 1.8));
      if (p.kind === 'confetti') {
        p.vx *= Math.pow(0.45, dt);
        p.vy += 460 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;
        confettiCtx.save();
        confettiCtx.globalAlpha = alpha;
        confettiCtx.translate(p.x, p.y);
        confettiCtx.rotate(p.rot);
        confettiCtx.fillStyle = p.color;
        const flip = Math.cos(p.life * 9 + i);
        confettiCtx.fillRect(-p.w * 0.5, -p.h * 0.5 * flip, p.w, Math.max(1.5, Math.abs(p.h * flip)));
        confettiCtx.restore();
      } else {
        p.vx *= Math.pow(0.18, dt);
        p.vy = p.vy * Math.pow(0.18, dt) + 120 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        confettiCtx.save();
        confettiCtx.globalAlpha = alpha;
        confettiCtx.fillStyle = p.color;
        confettiCtx.beginPath();
        confettiCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        confettiCtx.fill();
        confettiCtx.restore();
      }
    }
  }
  const stuntToast = document.getElementById('stunt-toast');
  const edgeGateGuide = document.getElementById('edge-gate-guide');
  const edgeGateArrow = document.getElementById('edge-gate-arrow');
  const edgeGateDist = document.getElementById('edge-gate-dist');
  const tmpHoopProj = new THREE.Vector3();
  const specCard = document.getElementById('spec-card');
  const specName = document.getElementById('spec-name');
  const specTag = document.getElementById('spec-tag');
  const specRole = document.getElementById('spec-role');
  const specBarSpeed = document.getElementById('spec-bar-speed');
  const specBarAgility = document.getElementById('spec-bar-agility');
  const specBarSize = document.getElementById('spec-bar-size');
  const specFact = document.getElementById('spec-fact');
  const attractPill = document.getElementById('attract-pill');
  const statScore = document.getElementById('stat-score');
  const statDist = document.getElementById('stat-dist');
  const statHoops = document.getElementById('stat-hoops');
  const statSmoke = document.getElementById('stat-smoke');
  const btnToggleCard = document.getElementById('btn-toggle-card');
  const btnToggleCardLabel = btnToggleCard ? btnToggleCard.querySelector('span') : null;
  const replayDock = document.getElementById('replay-dock');
  const replayPresetBar = document.getElementById('replay-preset-bar');
  const btnSnapshot = document.getElementById('btn-snapshot');
  const btnSnapshotCard = document.getElementById('btn-snapshot-card');
  const posterModal = document.getElementById('poster-modal');
  const posterPreviewImg = document.getElementById('poster-preview-img');
  const btnPosterDownload = document.getElementById('btn-poster-download');
  const btnPosterClose = document.getElementById('btn-poster-close');
  const btnShowCard = document.getElementById('btn-show-card');
  const btnReplay = document.getElementById('btn-replay');
  const btnFormation = document.getElementById('btn-formation');
  const tutorialDock = document.getElementById('tutorial-dock');
  const tutHeroOverlay = document.getElementById('tut-hero-overlay');
  const tutHeroStep = document.getElementById('tut-hero-step');
  const tutHeroStage = document.getElementById('tut-hero-stage');
  const tutHeroGesture = document.getElementById('tut-hero-gesture');
  const tutHeroTitle = document.getElementById('tut-hero-title');
  const tutDesc = document.getElementById('tut-desc');
  const dirChips = [
    document.getElementById('tut-arrow-up'),
    document.getElementById('tut-arrow-down'),
    document.getElementById('tut-arrow-left'),
    document.getElementById('tut-arrow-right'),
  ];
  const tutHoldTrack = document.getElementById('tut-hold-track');
  const tutHoldFill = document.getElementById('tut-hold-fill');
  const tutStepBtns = Array.from(document.querySelectorAll('.tut-step-btn'));
  const btnTutStart = document.getElementById('btn-tut-start');
  const bottomDock = document.getElementById('bottom-dock');
  const takeoffCue = document.getElementById('takeoff-cue');
  const takeoffCueIcon = document.getElementById('takeoff-cue-icon');
  const takeoffCueText = document.getElementById('takeoff-cue-text');
  const takeoffFistGuide = document.getElementById('takeoff-fist-guide');
  const tfgIcon = document.getElementById('tfg-icon');
  const tfgTitle = document.getElementById('tfg-title');
  const tfgBarFill = document.getElementById('tfg-bar-fill');
  const coursePicker = document.getElementById('course-picker');
  const planePicker = document.getElementById('plane-picker');
  const hintText = document.getElementById('hint-text');
  const handLostPill = document.getElementById('hand-lost-pill');
  const attitudeHud = document.getElementById('attitude-hud');
  const attitudeRing = document.getElementById('attitude-ring');
  const boostRingArc = document.getElementById('boost-ring-arc');
  const hoopDirWrap = document.getElementById('hoop-dir-wrap');
  const attitudeDot = document.getElementById('attitude-dot');
  const attitudeCaption = document.getElementById('attitude-caption');
  const camPip = document.getElementById('cam-pip');
  const camPipResize = document.getElementById('cam-pip-resize');
  const camVideo = document.getElementById('cam-video');
  const camOverlay = document.getElementById('cam-overlay');
  const handCursor = document.getElementById('hand-cursor');
  const hudSpotter = document.getElementById('hud-spotter');
  const spotterRecDot = document.getElementById('spotter-rec-dot');
  const spotterRoutineLabel = document.getElementById('spotter-routine-label');
  const spotterRecTime = document.getElementById('spotter-rec-time');
  const btnSpotterMode = document.getElementById('btn-spotter-mode');
  const spotterModeLabel = document.getElementById('spotter-mode-label');
  const spotterViewfinder = document.getElementById('spotter-viewfinder');
  const vfAfBox = document.getElementById('vf-af-box');
  const vfAfTag = document.getElementById('vf-af-tag');
  const vfExif = document.getElementById('vf-exif');
  const vfGestureHint = document.getElementById('vf-gesture-hint');
  const spotterDock = document.getElementById('spotter-dock');
  const spotterFilmstrip = document.getElementById('spotter-filmstrip');
  const btnCapPhoto = document.getElementById('btn-cap-photo');
  const btnCapVideo = document.getElementById('btn-cap-video');
  const spotterZoomBar = document.getElementById('spotter-zoom-bar');
  const btnSpotterShutter = document.getElementById('btn-spotter-shutter');
  const btnSpotterRoutine = document.getElementById('btn-spotter-routine');
  const btnSpotterExit = document.getElementById('btn-spotter-exit');
  const shutterFlash = document.getElementById('shutter-flash');
  const videoModal = document.getElementById('video-modal');
  const videoPreviewEl = document.getElementById('video-preview-el');
  const btnVideoDownload = document.getElementById('btn-video-download');
  const btnVideoClose = document.getElementById('btn-video-close');
  const unlockModal = document.getElementById('unlock-modal');
  const btnUnlockClose = document.getElementById('btn-unlock-close');
  const unlockVideoCard = document.getElementById('unlock-video-card');
  const unlockVideoCover = document.getElementById('unlock-video-cover');
  const unlockVideoTitle = document.getElementById('unlock-video-title');
  const ulFollow = document.getElementById('ul-follow');
  const ulLike = document.getElementById('ul-like');
  const ulCoin = document.getElementById('ul-coin');
  const ulFav = document.getElementById('ul-fav');
  const unlockStatusMsg = document.getElementById('unlock-status-msg');
  const btnUnlockGo = document.getElementById('btn-unlock-go');
  const btnUnlockVerify = document.getElementById('btn-unlock-verify');
  const countdownOverlay = document.getElementById('countdown-overlay');
  const countdownRingArc = document.getElementById('countdown-ring-arc');
  const countdownNum = document.getElementById('countdown-num');
  const countdownSub = document.getElementById('countdown-sub');
  const modelLoadingOverlay = document.getElementById('model-loading-overlay');
  const mlRingArc = document.getElementById('ml-ring-arc');
  const mlPct = document.getElementById('ml-pct');
  const mlTitle = document.getElementById('ml-title');
  const mlSub = document.getElementById('ml-sub');
  const mlBarFill = document.getElementById('ml-bar-fill');
  const btnMlCancel = document.getElementById('btn-ml-cancel');
  let mlActive = false;
  let mlProgress = 0;
  let mlTarget = 0;

  function renderModelLoading(pct) {
    const p = Math.max(0, Math.min(100, Math.round(pct)));
    if (mlPct) mlPct.textContent = `${p}%`;
    if (mlBarFill) mlBarFill.style.width = `${p}%`;
    if (mlRingArc) mlRingArc.style.strokeDashoffset = String(232.5 * (1 - p / 100));
  }

  function showModelLoading(title, sub, startPct, targetPct) {
    if (!modelLoadingOverlay) return;
    mlActive = true;
    modelLoadingOverlay.hidden = false;
    if (mlTitle && title) mlTitle.textContent = title;
    if (mlSub && sub) mlSub.textContent = sub;
    mlProgress = Math.max(mlProgress, startPct);
    mlTarget = Math.max(mlTarget, targetPct);
    renderModelLoading(mlProgress);
  }

  function hideModelLoading(completed) {
    if (!modelLoadingOverlay) return;
    mlActive = false;
    if (completed) {
      mlProgress = 100;
      renderModelLoading(100);
      setTimeout(() => {
        if (!mlActive && modelLoadingOverlay) {
          modelLoadingOverlay.hidden = true;
          mlProgress = 0;
          mlTarget = 0;
        }
      }, 220);
    } else {
      modelLoadingOverlay.hidden = true;
      mlProgress = 0;
      mlTarget = 0;
    }
  }

  if (btnMlCancel) {
    btnMlCancel.addEventListener('click', () => {
      hideModelLoading(false);
      tracker.stop();
    });
  }

  // Game state
  let selectedPlaneId = PLANE_TYPES[0].id;
  let selectedCourseId = SHOW_COURSES[0].id;
  let phase = 'ready'; // 'tutorial' | 'ready' | 'countdown' | 'takeoff' | 'climbing' | 'flying' | 'finale' | 'spotter'
  let countdownSec = 0;
  let countdownLastBeat = 0;
  let countdownGoTimer = 0;
  let tutStep = 0;
  let tutTime = 0;
  let tutHold = 0;
  let tutAdvancing = false;
  let tutCompleted = [false, false, false];
  let tutDirs = { up: false, down: false, left: false, right: false };
  let handLostSec = 0;
  let takeoffSpeed = 0;
  let climbElapsed = 0;
  let controlBlend = 0;
  let timeLeft = SHOW_DURATION;
  let courseEndTimer = -1;
  let hoopsPassed = 0;
  let smokeSeconds = 0;
  let smokeActive = false;
  let finaleAngle = 0;

  // Ground spectator replay telemetry recorder
  let flightLog = [];
  let recordClock = 0;
  let lastRecordT = -1;
  let replayTime = 0;
  let replayDuration = 0;
  let autoFsCountdown = 0; // 5s auto-enter full-screen ground spectator replay
  const spectatorCamPos = new THREE.Vector3(17, 2.2, -110);

  // 5 Player-Selectable Replay Camera Presets (Default: Pure Ground Spectator View!)
  const REPLAY_PRESETS = [
    { id: 'ground', name: '地面观众' },
    { id: 'director', name: '航展导播' },
    { id: 'flyby', name: '低空掠过' },
    { id: 'wingpod', name: '机翼挂载' },
    { id: 'orbit', name: '环绕跟拍' },
  ];
  let selectedReplayPreset = 'ground';

  // 5-Shot Ace Combat / Top Gun Cinematic Replay Director (used in 'director' preset)
  const REPLAY_CAMS = [
    { id: 'runway_flyby', name: '跑道掠过甩镜', duration: 3.4 },
    { id: 'wingpod', name: '机翼挂载视角', duration: 2.8 },
    { id: 'air_flyby', name: '空中掠过甩镜', duration: 3.0 },
    { id: 'spring_orbit', name: '电影环绕追拍', duration: 3.4 },
    { id: 'ground_closing', name: '海湾全景收尾', duration: 3.6 },
  ];
  let replayCamIdx = 0;
  let replayCamElapsed = 0;
  let replayCamHardCut = false;
  let flybySideSign = 1;
  const flybyAnchor = new THREE.Vector3(10, 2.4, -40);
  const tmpLocalCam = new THREE.Vector3();
  const tmpLocalLook = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();
  const tmpEuler = new THREE.Euler(0, 0, 0, 'YXZ');

  function anchorFlybyCamera(leadSec, offX, offY, minY) {
    const targetT = Math.min(replayDuration, replayTime + leadSec);
    const future = sampleReplayFrame(targetT) || flight;
    flybyAnchor.set(future.x + offX, Math.max(minY, future.y + offY), future.z);
  }

  function updateReplayBannerLabel() {
    if (!replayLabel) return;
    if (selectedReplayPreset === 'director') {
      replayLabel.textContent = `${REPLAY_CAMS[replayCamIdx].name} · 航展导播`;
    } else {
      const p = REPLAY_PRESETS.find((x) => x.id === selectedReplayPreset) || REPLAY_PRESETS[0];
      replayLabel.textContent = `${p.name}视角 · 表演回放`;
    }
  }

  function switchReplayCam(nextIdx) {
    replayCamIdx = ((nextIdx % REPLAY_CAMS.length) + REPLAY_CAMS.length) % REPLAY_CAMS.length;
    replayCamElapsed = 0;
    replayCamHardCut = true;
    updateReplayBannerLabel();
    const camDef = REPLAY_CAMS[replayCamIdx];
    if (camDef.id === 'runway_flyby') {
      anchorFlybyCamera(1.55, 8.5, -1.2, 2.1);
    } else if (camDef.id === 'air_flyby') {
      anchorFlybyCamera(1.35, -6.2, 1.4, 2.5);
    } else if (camDef.id === 'ground_closing') {
      anchorFlybyCamera(1.4, 21.0, -4.0, 2.6);
    }
  }

  function renderReplayPresetBar() {
    if (!replayPresetBar) return;
    replayPresetBar.innerHTML = '';
    REPLAY_PRESETS.forEach((preset) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `replay-preset-chip${preset.id === selectedReplayPreset ? ' active' : ''}`;
      btn.dataset.presetId = preset.id;
      btn.textContent = preset.name;
      btn.addEventListener('click', () => setReplayPreset(preset.id));
      replayPresetBar.appendChild(btn);
    });
  }

  function setReplayPreset(presetId) {
    selectedReplayPreset = presetId;
    replayCamElapsed = 0;
    replayCamHardCut = true;
    renderReplayPresetBar();
    if (presetId === 'director') {
      switchReplayCam(0);
    } else if (presetId === 'flyby') {
      flybySideSign = 1;
      anchorFlybyCamera(1.45, 7.8, -0.8, 2.1);
      updateReplayBannerLabel();
    } else {
      updateReplayBannerLabel();
    }
  }

  function cycleReplayPreset() {
    const idx = REPLAY_PRESETS.findIndex((p) => p.id === selectedReplayPreset);
    const next = REPLAY_PRESETS[(idx + 1) % REPLAY_PRESETS.length];
    setReplayPreset(next.id);
  }

  renderReplayPresetBar();

  // Parked cleanly on the Zhuhai runway
  const LAUNCH_POS = new THREE.Vector3(0, 0.62, 0);

  const flight = {
    x: LAUNCH_POS.x,
    y: LAUNCH_POS.y,
    z: LAUNCH_POS.z,
    vx: 0,
    vy: 0,
    vz: 0,
    speed: 16,
    boost: 0,
    pitch: 0.06,
    yaw: 0,
    roll: 0,
  };

  // Aiming state (pull-to-launch)
  const aim = {
    source: null,
    startX: 0.5,
    startY: 0.5,
    startDepth: 0.5,
    curX: 0.5,
    curY: 0.5,
    curDepth: 0.5,
    power: 0,
    launchVel: new THREE.Vector3(0, 4, -18),
    launchPitch: 0.16,
    launchYaw: 0,
  };

  const steer = {
    bank: 0,
    pitch: 0,
    axialRoll: 0,
    fistGrip: 0,
    keyBoost: false,
    pointerDown: false,
    spaceDown: false,
    handSmoke: false,
  };

  let latestHand = null;
  let handPrevPinch = false;

  // Calibration session state
  const calState = {
    active: false,
    done: false,
    holdTime: 0,
    samples: [],
    prevX: 0.5,
    prevY: 0.5,
  };

  function openCalibration() {
    calState.active = true;
    calState.done = false;
    calState.holdTime = 0;
    calState.samples = [];
    calRingArc.classList.remove('done');
    calRingArc.style.strokeDashoffset = '239';
    calIcon.textContent = '✋';
    calStatus.textContent = '请在镜头前自然张开惯用手';
    if (camPip && tracker.active) {
      camPip.hidden = false;
      camPip.classList.add('cal-elevated');
    }
    calModal.hidden = false;
  }

  function closeCalibration() {
    calState.active = false;
    if (camPip) camPip.classList.remove('cal-elevated');
    calModal.hidden = true;
  }

  const LB = window.AirshowLeaderboard || null;
  let biliProfile = LB ? LB.loadSavedProfile() : { uid: '', name: '', avatarUrl: '' };
  let lbSelectedPlane = selectedPlaneId;
  let lbSelectedCourse = selectedCourseId;
  let scoreSubmittedThisRun = false;
  let runGestureFrames = 0;
  let runUsedNonGesture = false;
  let runEligibleForLeaderboard = false;

  function syncBiliProfileUI() {
    if (finaleBiliInput && biliProfile.name) {
      finaleBiliInput.value = biliProfile.name;
    }
    if (finaleBiliAvatar && finaleBiliInitial) {
      if (biliProfile.avatarUrl) {
        finaleBiliAvatar.src = biliProfile.avatarUrl;
        finaleBiliAvatar.hidden = false;
        finaleBiliInitial.hidden = true;
      } else {
        finaleBiliAvatar.hidden = true;
        finaleBiliInitial.hidden = false;
        finaleBiliInitial.textContent = biliProfile.name ? biliProfile.name.slice(0, 1).toUpperCase() : 'B';
      }
    }
    if (lbUidInput && biliProfile.uid) {
      lbUidInput.value = biliProfile.uid;
    }
  }
  syncBiliProfileUI();
  // Auto-resolve Bilibili Toy official host SDK user info if available
  if (LB && LB.resolveToyHostProfile) {
    LB.resolveToyHostProfile().then((hostProf) => {
      if (hostProf && hostProf.name) {
        biliProfile = hostProf;
        syncBiliProfileUI();
      }
    }).catch(() => {});
  }

  function renderLeaderboardTabs() {
    if (lbPlaneTabs) {
      lbPlaneTabs.innerHTML = '';
      PLANE_TYPES.forEach((p) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `lb-tab${p.id === lbSelectedPlane ? ' active' : ''}`;
        b.textContent = p.name;
        b.addEventListener('click', () => {
          lbSelectedPlane = p.id;
          renderLeaderboardTabs();
          refreshLeaderboardList();
        });
        lbPlaneTabs.appendChild(b);
      });
    }
    if (lbCourseTabs) {
      lbCourseTabs.innerHTML = '';
      SHOW_COURSES.forEach((c) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `lb-tab${c.id === lbSelectedCourse ? ' active' : ''}`;
        b.textContent = `${c.name} ${c.starText}`;
        b.addEventListener('click', () => {
          lbSelectedCourse = c.id;
          renderLeaderboardTabs();
          refreshLeaderboardList();
        });
        lbCourseTabs.appendChild(b);
      });
    }
  }

  function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[ch]));
  }

  async function refreshLeaderboardList() {
    if (!lbList || !LB) return;
    lbList.innerHTML = '<div class="lb-empty">正在加载榜单...</div>';
    const entries = await LB.fetchBoard(lbSelectedPlane, lbSelectedCourse);
    if (!entries.length) {
      lbList.innerHTML = '<div class="lb-empty">该机型此科目暂无记录，快去起飞抢占榜首！</div>';
      return;
    }
    lbList.innerHTML = entries.map((e) => {
      const topCls = e.rank <= 3 ? ` top-${e.rank}` : '';
      const medal = e.rank === 1 ? '🥇' : e.rank === 2 ? '🥈' : e.rank === 3 ? '🥉' : `#${e.rank}`;
      const avatarHtml = e.avatarUrl
        ? `<img class="bili-avatar-img" src="${escapeHtml(e.avatarUrl)}" alt="" />`
        : `<span class="bili-avatar-initial">${escapeHtml((e.callsign || 'B').slice(0, 1).toUpperCase())}</span>`;
      const clearTag = e.allClear ? '<span class="lb-clear-tag">✓ 全环通关</span>' : '<span class="lb-sub-tag">未全通</span>';
      const hoopTag = `<span class="lb-sub-tag">穿环 ${e.hoops}/${e.totalHoops}</span>`;
      return `
        <div class="lb-row${topCls}">
          <div class="lb-rank">${medal}</div>
          <div class="bili-avatar-wrap">${avatarHtml}</div>
          <div class="lb-user-meta">
            <div class="lb-user-name">${escapeHtml(e.callsign)}</div>
            <div class="lb-user-tags">${clearTag}${hoopTag}</div>
          </div>
          <div class="lb-score-col">
            <div class="lb-score-val">${e.score}</div>
          </div>
        </div>`;
    }).join('');
  }

  function openLeaderboard(planeId, courseId) {
    if (!leaderboardModal) return;
    autoFsCountdown = 0;
    lbSelectedPlane = planeId || selectedPlaneId;
    lbSelectedCourse = courseId || selectedCourseId;
    renderLeaderboardTabs();
    refreshLeaderboardList();
    leaderboardModal.hidden = false;
  }

  if (btnLeaderboard) {
    btnLeaderboard.addEventListener('click', () => openLeaderboard(selectedPlaneId, selectedCourseId));
  }
  if (btnLbClose && leaderboardModal) {
    btnLbClose.addEventListener('click', () => { leaderboardModal.hidden = true; });
    leaderboardModal.addEventListener('click', (e) => {
      if (e.target === leaderboardModal) leaderboardModal.hidden = true;
    });
  }
  if (btnLbBind && lbUidInput && LB) {
    btnLbBind.addEventListener('click', async () => {
      const uid = lbUidInput.value.trim();
      if (!uid) return;
      btnLbBind.textContent = '读取中...';
      if (lbBindStatus) lbBindStatus.hidden = true;
      try {
        biliProfile = await LB.fetchBiliUserByUid(uid);
        syncBiliProfileUI();
        if (lbBindStatus) {
          lbBindStatus.className = 'bili-status';
          lbBindStatus.textContent = `✓ 已读取 B站用户：${biliProfile.name}`;
          lbBindStatus.hidden = false;
        }
      } catch (err) {
        if (lbBindStatus) {
          lbBindStatus.className = 'bili-status error';
          lbBindStatus.textContent = err.message || '读取失败';
          lbBindStatus.hidden = false;
        }
      } finally {
        btnLbBind.textContent = '读取B站';
      }
    });
  }

  if (btnBiliSubmit && finaleBiliInput && LB) {
    btnBiliSubmit.addEventListener('click', async () => {
      if (scoreSubmittedThisRun) {
        openLeaderboard(selectedPlaneId, selectedCourseId);
        return;
      }
      autoFsCountdown = 0;
      const rawVal = finaleBiliInput.value.trim();
      btnBiliSubmit.textContent = '提交中...';
      if (finaleBiliStatus) finaleBiliStatus.hidden = true;
      try {
        // If player typed a pure numeric Bilibili UID, automatically fetch their real Bilibili nickname & avatar!
        if (/^\d{4,20}$/.test(rawVal) && rawVal !== biliProfile.uid) {
          biliProfile = await LB.fetchBiliUserByUid(rawVal);
          syncBiliProfileUI();
        } else if (rawVal && rawVal !== biliProfile.name) {
          biliProfile = { uid: biliProfile.uid || '', name: rawVal, avatarUrl: biliProfile.avatarUrl || '' };
          LB.saveProfile(biliProfile);
          syncBiliProfileUI();
        }
        const callsign = biliProfile.name || rawVal || '金湾飞行员';
        const totalH = hoops.length || 1;
        const allClear = hoopsPassed >= totalH && !(finaleRank && finaleRank.textContent.includes('失败') || finaleRank && finaleRank.textContent.includes('坠毁'));
        const res = await LB.submitScore({
          callsign,
          biliUid: biliProfile.uid || '',
          avatarUrl: biliProfile.avatarUrl || '',
          planeId: selectedPlaneId,
          courseId: selectedCourseId,
          score: showScore,
          hoops: hoopsPassed,
          totalHoops: totalH,
          allClear,
          gestureVerified: runEligibleForLeaderboard,
          formation: formationEnabled,
          stunts: earnedStunts,
        });
        scoreSubmittedThisRun = true;
        btnBiliSubmit.textContent = '查看榜单';
        if (finaleBiliStatus) {
          finaleBiliStatus.className = 'bili-status';
          finaleBiliStatus.textContent = `✓ 已上榜（${getPlaneSpec().name} · ${getCourseSpec().name}）第 ${res.rank} 名`;
          finaleBiliStatus.hidden = false;
        }
      } catch (err) {
        btnBiliSubmit.textContent = '上榜';
        if (finaleBiliStatus) {
          finaleBiliStatus.className = 'bili-status error';
          finaleBiliStatus.textContent = err.message || '上榜失败';
          finaleBiliStatus.hidden = false;
        }
      }
    });
  }

  btnCalibrate.addEventListener('click', openCalibration);
  btnCalSkip.addEventListener('click', () => {
    closeCalibration();
    if (!safeGetStorage('zhuhai_plane_preflight_v3', '')) {
      enterTutorial(0);
    }
  });
  if (btnWelcomeCam && btnWelcomeMouse) {
    if (isTouchDevice) {
      btnWelcomeMouse.textContent = '暂不开摄像头 · 触屏体验';
    }
    btnWelcomeCam.addEventListener('click', () => {
      unlockAudio();
      welcomeModal.hidden = true;
      tracker.start().catch(() => {
        if (!safeGetStorage('zhuhai_plane_preflight_v3', '')) {
          enterTutorial(0);
        }
      });
    });
    btnWelcomeMouse.addEventListener('click', () => {
      unlockAudio();
      welcomeModal.hidden = true;
      if (!safeGetStorage('zhuhai_plane_preflight_v3', '')) {
        enterTutorial(0);
      }
    });
  }
  if (btnSound) {
    btnSound.addEventListener('click', () => {
      unlockAudio();
      if (!sound) return;
      const nextMuted = !sound.muted;
      sound.setMuted(nextMuted);
      btnSound.setAttribute('aria-pressed', String(!nextMuted));
      soundIcoOn.hidden = nextMuted;
      soundIcoOff.hidden = !nextMuted;
    });
  }

  // --- Three.js Cinematic PBR Scene with Adaptive Performance & Resolution Scaling ---
  const QUALITY_TIERS = {
    low: { id: 'low', name: '流畅', dprCap: 0.78, shadows: false, smokeScale: 0.45, cloudSkip: 2 },
    medium: { id: 'medium', name: '均衡', dprCap: 1.25, shadows: true, smokeScale: 0.75, cloudSkip: 1 },
    high: { id: 'high', name: '极致', dprCap: 2.0, shadows: true, smokeScale: 1.0, cloudSkip: 1 },
  };
  const QUALITY_ORDER = ['auto', 'high', 'medium', 'low'];
  let qualityMode = safeGetStorage('zhuhai_quality_mode_v1', 'auto') || 'auto';
  if (!QUALITY_ORDER.includes(qualityMode)) qualityMode = 'auto';

  function detectHardwareTier(glCtx) {
    const ua = navigator.userAgent || '';
    const isMobile = /Android|iPhone|iPad|iPod|Mobile|HarmonyOS/i.test(ua);
    const cores = navigator.hardwareConcurrency || 4;
    const mem = navigator.deviceMemory || (isMobile ? 4 : 8);
    let gpuStr = '';
    try {
      if (glCtx) {
        const dbg = glCtx.getExtension('WEBGL_debug_renderer_info');
        if (dbg) gpuStr = String(glCtx.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
      }
    } catch (_) {}

    const lowGpu = /SwiftShader|Software|Mali-4|Mali-T|Mali-G5|Adreno \(TM\) 5|Adreno \(TM\) 61|PowerVR|Intel\(R\) HD/i.test(gpuStr);
    if (lowGpu || (isMobile && (cores <= 4 || mem <= 3))) return 'low';
    if (isMobile || cores <= 4 || mem <= 4) return 'medium';
    return 'high';
  }

  function createSafeRenderer() {
    const isMobileUa = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent || '');
    const attempts = [
      { canvas, antialias: !isMobileUa, logarithmicDepthBuffer: true, powerPreference: 'high-performance' },
      { canvas, antialias: false, logarithmicDepthBuffer: false, powerPreference: 'default' },
      { canvas },
    ];
    for (let i = 0; i < attempts.length; i += 1) {
      try {
        return new THREE.WebGLRenderer(attempts[i]);
      } catch (_) {}
    }
    // Graceful fallback banner if WebGL is completely disabled in an ancient WebView
    const notice = document.createElement('div');
    notice.style.cssText = 'position:fixed;top:0;right:0;bottom:0;left:0;display:flex;align-items:center;justify-content:center;background:#0f172a;color:#fff;font-size:15px;padding:24px;text-align:center;z-index:9999;';
    notice.textContent = '当前浏览器 WebGL 渲染不可用，请升级系统 WebView 或使用自带浏览器打开。';
    document.body.appendChild(notice);
    return null;
  }

  const renderer = createSafeRenderer();
  if (!renderer) return;

  // Recover gracefully when mobile WebView suspends/restores WebGL context on app switch
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
  }, false);
  canvas.addEventListener('webglcontextrestored', () => {
    applyQualityTier(activeQualityTier, false);
  }, false);
  let activeQualityTier = qualityMode === 'auto'
    ? detectHardwareTier(renderer.getContext())
    : qualityMode;

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, QUALITY_TIERS[activeQualityTier].dprCap));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = QUALITY_TIERS[activeQualityTier].shadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  if (THREE.SRGBColorSpace) {
    renderer.outputColorSpace = THREE.SRGBColorSpace;
  }

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xcde2f7);
  scene.fog = new THREE.Fog(0xd8e8f8, 135, 580);

  const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.4, 620);
  const READY_CAM_POS = new THREE.Vector3(0, 2.35, 6.2);
  const READY_CAM_LOOK = new THREE.Vector3(0, -0.55, -8);
  camera.position.copy(READY_CAM_POS);
  camera.lookAt(READY_CAM_LOOK);
  const camLookTarget = READY_CAM_LOOK.clone();

  // Procedural Atmospheric Gradient Sky Dome + Sun Halo (canvas equirectangular -> zero logdepthbuf issues!)
  function buildSkyAndEnv() {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 512;
    const ctx = c.getContext('2d');

    // Deep coastal azure zenith -> airy sky -> warm sunlit golden horizon -> soft sea bounce
    const skyGrad = ctx.createLinearGradient(0, 0, 0, 512);
    skyGrad.addColorStop(0.00, '#2a6bb8');
    skyGrad.addColorStop(0.24, '#5fa0e0');
    skyGrad.addColorStop(0.44, '#b8daf6');
    skyGrad.addColorStop(0.50, '#f7ece0');
    skyGrad.addColorStop(0.54, '#d9e7f4');
    skyGrad.addColorStop(0.72, '#88aac9');
    skyGrad.addColorStop(1.00, '#5a7896');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, 1024, 512);

    // Radiant low-angle coastal sun disc & warm Mie scattering glow in the forward-right sky
    const sunX = 670;
    const sunY = 204;
    const halo = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, 210);
    halo.addColorStop(0.00, 'rgba(255, 253, 242, 1.0)');
    halo.addColorStop(0.08, 'rgba(255, 244, 214, 0.95)');
    halo.addColorStop(0.24, 'rgba(255, 224, 172, 0.52)');
    halo.addColorStop(0.55, 'rgba(255, 212, 165, 0.16)');
    halo.addColorStop(1.00, 'rgba(255, 212, 165, 0.0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, 1024, 512);

    const skyTex = new THREE.CanvasTexture(c);
    skyTex.mapping = THREE.EquirectangularReflectionMapping;
    if (THREE.SRGBColorSpace) skyTex.colorSpace = THREE.SRGBColorSpace;

    // Generate real-time IBL reflection map (PMREM) with safe WebGL1 fallback
    scene.background = skyTex;
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();
      const envRT = pmrem.fromEquirectangular(skyTex);
      scene.environment = envRT.texture;
      pmrem.dispose();
    } catch (_) {
      // Older WebGL1 WebViews without OES_texture_half_float gracefully skip IBL
    }
  }
  buildSkyAndEnv();

  // High-Contrast Cinematic Golden-Hour Lighting (sculpted warm sunlit highlights + crisp cool shadows)
  const hemiLight = new THREE.HemisphereLight(0xb8dbff, 0x5c6e58, 0.46);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xffe9c4, 3.15);
  sunLight.position.set(36, 26, -24);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 180;
  const sd = 34;
  sunLight.shadow.camera.left = -sd;
  sunLight.shadow.camera.right = sd;
  sunLight.shadow.camera.top = sd;
  sunLight.shadow.camera.bottom = -sd;
  sunLight.shadow.bias = -0.0004;
  sunLight.shadow.normalBias = 0.02;
  scene.add(sunLight);
  scene.add(sunLight.target);

  // Subtle cool sky rim light from opposite side for sculpted metallic silhouette separation
  const rimLight = new THREE.DirectionalLight(0x7cb8ff, 0.38);
  rimLight.position.set(-28, 14, 22);
  scene.add(rimLight);

  // Dynamic real-time afterburner point light (casts warm orange-gold glow onto tail & runway!)
  const afterburnerLight = new THREE.PointLight(0xff8c38, 0, 11, 1.8);
  scene.add(afterburnerLight);

  // Procedural Textured Asphalt Runway + Reflective Shimmering Coastal Ocean
  // Authentic dark charcoal-slate aviation asphalt runway with crisp threshold piano keys, rubber touchdown marks & centerline
  function createRunwayTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 1024;
    const ctx = c.getContext('2d');

    // Deep sunlit aviation asphalt base (high contrast against white markings & green turf!)
    ctx.fillStyle = '#4e5966';
    ctx.fillRect(0, 0, 512, 1024);

    // Subtle paved asphalt shoulder edges
    ctx.fillStyle = '#5c6876';
    ctx.fillRect(0, 0, 32, 1024);
    ctx.fillRect(480, 0, 32, 1024);

    // Fine aggregate asphalt grain
    for (let i = 0; i < 12000; i += 1) {
      const gx = Math.random() * 512;
      const gy = Math.random() * 1024;
      const v = 64 + Math.floor(Math.random() * 34);
      ctx.fillStyle = `rgba(${v},${v + 5},${v + 12},0.22)`;
      ctx.fillRect(gx, gy, 2, 2);
    }

    // Subtle darker center rubber tire-skid wear tracks
    const wear = ctx.createLinearGradient(145, 0, 367, 0);
    wear.addColorStop(0.0, 'rgba(24,30,38,0.0)');
    wear.addColorStop(0.32, 'rgba(24,30,38,0.28)');
    wear.addColorStop(0.5, 'rgba(24,30,38,0.14)');
    wear.addColorStop(0.68, 'rgba(24,30,38,0.28)');
    wear.addColorStop(1.0, 'rgba(24,30,38,0.0)');
    ctx.fillStyle = wear;
    ctx.fillRect(145, 0, 222, 1024);

    // Crisp white side edge markings
    ctx.fillStyle = 'rgba(248,250,252,0.9)';
    ctx.fillRect(32, 0, 9, 1024);
    ctx.fillRect(471, 0, 9, 1024);

    // Subtle touchdown-zone twin aiming bars
    ctx.fillStyle = 'rgba(248,250,252,0.78)';
    ctx.fillRect(124, 420, 36, 128);
    ctx.fillRect(352, 420, 36, 128);

    // Centerline dashed aviation stripe
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    for (let y = 36; y < 1024; y += 170) {
      ctx.fillRect(249, y, 14, 94);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 22);
    tex.anisotropy = 8;
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;

    // Companion PBR roughness map: polished rubber center catches warm sun sheen, gritty shoulders stay matte!
    const rc = document.createElement('canvas');
    rc.width = 256;
    rc.height = 512;
    const rctx = rc.getContext('2d');
    rctx.fillStyle = '#c8c8c8'; // rough gritty asphalt
    rctx.fillRect(0, 0, 256, 512);
    const rg = rctx.createLinearGradient(70, 0, 186, 0);
    rg.addColorStop(0.0, 'rgba(90,90,90,0)');
    rg.addColorStop(0.35, 'rgba(65,65,65,0.85)');
    rg.addColorStop(0.5, 'rgba(110,110,110,0.4)');
    rg.addColorStop(0.65, 'rgba(65,65,65,0.85)');
    rg.addColorStop(1.0, 'rgba(90,90,90,0)');
    rctx.fillStyle = rg;
    rctx.fillRect(70, 0, 116, 512);
    for (let i = 0; i < 4000; i += 1) {
      const v = 140 + Math.floor(Math.random() * 80);
      rctx.fillStyle = `rgba(${v},${v},${v},0.25)`;
      rctx.fillRect(Math.random() * 256, Math.random() * 512, 2, 2);
    }
    const roughTex = new THREE.CanvasTexture(rc);
    roughTex.wrapS = THREE.ClampToEdgeWrapping;
    roughTex.wrapT = THREE.RepeatWrapping;
    roughTex.repeat.set(1, 22);
    return { map: tex, rough: roughTex };
  }

  function createOceanBumpTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 2) {
      for (let x = 0; x < 256; x += 4) {
        const w =
          Math.sin(x * 0.08 + y * 0.04) * 28 +
          Math.cos(x * 0.14 - y * 0.09) * 20 +
          Math.sin(y * 0.22) * 14;
        const v = Math.max(0, Math.min(255, 128 + Math.round(w)));
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(x, y, 4, 2);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(28, 70);
    return tex;
  }

  // Procedural lush sunlit airfield grass texture + companion bump map (organic meadow variation + soft mowed turf)
  function createGrassTextures() {
    const size = 512;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');

    const bc = document.createElement('canvas');
    bc.width = 256;
    bc.height = 256;
    const bctx = bc.getContext('2d');
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, 256, 256);

    // Warm sunlit meadow base
    ctx.fillStyle = '#67b36e';
    ctx.fillRect(0, 0, size, size);

    // Soft feathered mowed airfield lawn stripes (natural gradient edges instead of hard bars)
    for (let x = 0; x < size; x += 128) {
      const sg = ctx.createLinearGradient(x, 0, x + 128, 0);
      sg.addColorStop(0.0, 'rgba(134, 214, 122, 0.14)');
      sg.addColorStop(0.45, 'rgba(134, 214, 122, 0.16)');
      sg.addColorStop(0.55, 'rgba(46, 124, 72, 0.14)');
      sg.addColorStop(1.0, 'rgba(46, 124, 72, 0.12)');
      ctx.fillStyle = sg;
      ctx.fillRect(x, 0, 128, size);
    }

    // Organic sunlit & shaded meadow patches + warm golden clover highlights
    for (let i = 0; i < 85; i += 1) {
      const px = Math.random() * size;
      const py = Math.random() * size;
      const pr = 22 + Math.random() * 72;
      const mode = i % 3;
      const g = ctx.createRadialGradient(px, py, 2, px, py, pr);
      if (mode === 0) {
        g.addColorStop(0, 'rgba(162, 224, 130, 0.28)');
      } else if (mode === 1) {
        g.addColorStop(0, 'rgba(44, 118, 68, 0.24)');
      } else {
        g.addColorStop(0, 'rgba(186, 212, 118, 0.18)');
      }
      g.addColorStop(1, 'rgba(103, 185, 120, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Thousands of crisp micro grass-blade strokes + companion bump grain
    const bladeColors = ['#78cb72', '#52a866', '#3d9156', '#96dc86', '#4a9b5d'];
    for (let i = 0; i < 9500; i += 1) {
      const bx = Math.random() * size;
      const by = Math.random() * size;
      const len = 3 + Math.random() * 6.5;
      const tilt = (Math.random() - 0.5) * 3.2;
      ctx.strokeStyle = bladeColors[i % bladeColors.length];
      ctx.lineWidth = 1.15;
      ctx.globalAlpha = 0.46;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + tilt, by - len);
      ctx.stroke();

      if (i % 2 === 0) {
        const bv = 105 + Math.floor(Math.random() * 50);
        bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
        bctx.fillRect((bx * 0.5) | 0, (by * 0.5) | 0, 2, 2);
      }
    }
    ctx.globalAlpha = 1.0;

    const mapTex = new THREE.CanvasTexture(c);
    mapTex.wrapS = THREE.RepeatWrapping;
    mapTex.wrapT = THREE.RepeatWrapping;
    mapTex.repeat.set(16, 54);
    mapTex.anisotropy = 8;
    if (THREE.SRGBColorSpace) mapTex.colorSpace = THREE.SRGBColorSpace;

    const bumpTex = new THREE.CanvasTexture(bc);
    bumpTex.wrapS = THREE.RepeatWrapping;
    bumpTex.wrapT = THREE.RepeatWrapping;
    bumpTex.repeat.set(24, 72);
    return { map: mapTex, bump: bumpTex };
  }

  // Ground (sunlit textured airport grass: x = -342..+18.2) & right shimmering Zhuhai Bay ocean (x = +18.2..+378.2)
  const grassTex = createGrassTextures();
  const groundMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(360, 1200),
    new THREE.MeshStandardMaterial({
      map: grassTex.map,
      bumpMap: grassTex.bump,
      bumpScale: 0.06,
      roughness: 0.93,
      metalness: 0.02,
      envMapIntensity: 0.45,
    })
  );
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.position.set(-161.8, 0, -350);
  groundMesh.receiveShadow = true;
  scene.add(groundMesh);

  // Procedural Zhuhai Bay Coastal Sea Color Texture (shallow turquoise near seawall -> deep sapphire + sunlit shimmer + white surf foam)
  function createSeaColorTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    // Left edge (x=0) touches seawall at world x=+26; right edge (x=512) is deep Zhuhai Bay
    const g = ctx.createLinearGradient(0, 0, 512, 0);
    g.addColorStop(0.0, '#d8f3f7');   // Delicate white-aqua coastal surf foam right at seawall
    g.addColorStop(0.025, '#67c8d6'); // Shallow sunlit turquoise
    g.addColorStop(0.11, '#3b99c4');  // Coastal azure
    g.addColorStop(0.32, '#2b78b3');  // Zhuhai Bay sapphire
    g.addColorStop(0.62, '#3d86bf');  // Sun-kissed mid-bay reflection band
    g.addColorStop(1.0, '#2a6aa0');   // Deep horizon blue
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle animated-looking horizontal seafoam surf streaks near the seawall
    for (let i = 0; i < 65; i += 1) {
      const y = Math.random() * 512;
      const len = 18 + Math.random() * 44;
      ctx.fillStyle = `rgba(255, 255, 255, ${0.18 + Math.random() * 0.25})`;
      ctx.fillRect(1 + Math.random() * 14, y, 2 + Math.random() * 3, len);
    }

    // Golden sun-glint sparkle band across mid-bay
    const glint = ctx.createLinearGradient(180, 0, 390, 0);
    glint.addColorStop(0, 'rgba(255, 245, 214, 0)');
    glint.addColorStop(0.5, 'rgba(255, 244, 212, 0.22)');
    glint.addColorStop(1, 'rgba(255, 245, 214, 0)');
    ctx.fillStyle = glint;
    ctx.fillRect(180, 0, 210, 512);

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 14);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const oceanBump = createOceanBumpTexture();
  const seaColorMap = createSeaColorTexture();
  const seaMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(360, 1200),
    new THREE.MeshStandardMaterial({
      map: seaColorMap,
      roughness: 0.13,
      metalness: 0.34,
      bumpMap: oceanBump,
      bumpScale: 0.085,
      envMapIntensity: 1.85,
    })
  );
  seaMesh.rotation.x = -Math.PI / 2;
  seaMesh.position.set(198.2, 0, -350);
  scene.add(seaMesh);

  // Subtle white coastal seawall dividing runway apron and Zhuhai Bay
  const seawall = new THREE.Mesh(
    new THREE.BoxGeometry(0.65, 0.26, 1100),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.65 })
  );
  seawall.position.set(18.2, 0.13, -320);
  seawall.receiveShadow = true;
  scene.add(seawall);

  // Textured Asphalt Runway with PBR roughness & specular sheen (true 1:7.5 aviation width = 6.8 units ~ 51m!)
  const runwayTex = createRunwayTexture();
  const runwayMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(6.8, 680),
    new THREE.MeshStandardMaterial({
      map: runwayTex.map,
      roughnessMap: runwayTex.rough,
      bumpMap: runwayTex.rough,
      bumpScale: 0.035,
      roughness: 0.72,
      metalness: 0.14,
      envMapIntensity: 1.25,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  runwayMesh.rotation.x = -Math.PI / 2;
  runwayMesh.position.set(0, 0.03, -280);
  runwayMesh.receiveShadow = true;
  scene.add(runwayMesh);

  // Build iconic Zhuhai Airshow landmarks + Static Apron Exhibition Park (0 KB extra bundle size!)
  const zhuhaiWorld = window.ZhuhaiWorld ? window.ZhuhaiWorld.build(scene) : null;
  const staticParkSpecs = [
    { id: 'j35', x: -16.2, z: -24, yaw: -0.95 },
    { id: 'j10', x: -16.4, z: -46, yaw: -0.92 },
    { id: 'j16', x: -16.2, z: -72, yaw: -0.98 },
    { id: 'y20', x: -19.5, z: -104, yaw: -1.05 },
  ];
  staticParkSpecs.forEach((sp) => {
    const m = buildPlaneMesh(sp.id);
    const pSpec = PLANE_TYPES.find((p) => p.id === sp.id);
    m.position.set(sp.x, (pSpec && pSpec.parkY) || 0.6, sp.z);
    m.rotation.y = sp.yaw;
    if (m.userData.setBoostIntensity) m.userData.setBoostIntensity(0, 0);
    scene.add(m);
  });

  // 30-second Idle Showroom Attract Mode state
  let idleSec = 0;
  let attractActive = false;
  function touchActivity() {
    idleSec = 0;
    if (attractActive) {
      attractActive = false;
      if (attractPill) attractPill.hidden = true;
    }
  }
  window.addEventListener('pointerdown', touchActivity, { passive: true });
  window.addEventListener('pointermove', touchActivity, { passive: true });
  window.addEventListener('keydown', touchActivity, { passive: true });

  // Soft Volumetric Sunlit Cloud Clusters (replaces faceted low-poly icosahedrons with painterly sunlit puffs!)
  function createCloudPuffTexture(warmTop) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 256);
    const lobes = [
      { x: 128, y: 126, r: 92, a: 0.48 },
      { x: 92, y: 138, r: 68, a: 0.42 },
      { x: 166, y: 136, r: 66, a: 0.40 },
      { x: 112, y: 102, r: 62, a: 0.38 },
      { x: 148, y: 108, r: 58, a: 0.36 },
    ];
    lobes.forEach((l) => {
      const g = ctx.createRadialGradient(l.x, l.y - 6, 4, l.x, l.y, l.r);
      if (warmTop) {
        g.addColorStop(0.0, `rgba(255, 253, 248, ${l.a})`);
        g.addColorStop(0.5, `rgba(246, 249, 255, ${l.a * 0.55})`);
        g.addColorStop(1.0, 'rgba(235, 244, 255, 0)');
      } else {
        g.addColorStop(0.0, `rgba(205, 222, 242, ${l.a * 0.72})`);
        g.addColorStop(0.55, `rgba(195, 214, 238, ${l.a * 0.35})`);
        g.addColorStop(1.0, 'rgba(195, 214, 238, 0)');
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2);
      ctx.fill();
    });
    const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const cloudTopTex = createCloudPuffTexture(true);
  const cloudShadeTex = createCloudPuffTexture(false);
  const cloudTopMat = new THREE.SpriteMaterial({ map: cloudTopTex, transparent: true, opacity: 0.88, depthWrite: false });
  const cloudShadeMat = new THREE.SpriteMaterial({ map: cloudShadeTex, transparent: true, opacity: 0.65, depthWrite: false });
  const clouds = [];
  for (let i = 0; i < 20; i += 1) {
    const cloud = new THREE.Group();
    const parts = 3 + (i % 3);
    for (let p = 0; p < parts; p += 1) {
      const ox = (p - (parts - 1) * 0.5) * 4.4;
      const oy = (p % 2) * 1.1;
      const oz = ((p * 3) % 2 - 0.5) * 1.6;
      const w = 11.5 + (p % 2) * 3.8;
      const h = 5.4 + (p % 2) * 1.6;
      // Soft cool underside shadow puff
      const shade = new THREE.Sprite(cloudShadeMat);
      shade.position.set(ox, oy - 0.85, oz + 0.2);
      shade.scale.set(w * 0.96, h * 0.8, 1);
      cloud.add(shade);
      // Warm sunlit top puff
      const puff = new THREE.Sprite(cloudTopMat);
      puff.position.set(ox, oy, oz);
      puff.scale.set(w, h, 1);
      cloud.add(puff);
    }
    cloud.position.set(
      (i % 2 === 0 ? -1 : 1) * (24 + (i * 11) % 52),
      19 + (i * 4.1) % 16,
      -42 - i * 20
    );
    scene.add(cloud);
    clouds.push(cloud);
  }

  // Soft Atmospheric Sun Glow (feathered Mie glow, zero hard circle edges!)
  function createSunHaloTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(128, 128, 2, 128, 128, 126);
    g.addColorStop(0.0, 'rgba(255, 252, 236, 0.95)');
    g.addColorStop(0.10, 'rgba(255, 240, 198, 0.55)');
    g.addColorStop(0.32, 'rgba(255, 220, 160, 0.16)');
    g.addColorStop(0.68, 'rgba(255, 208, 145, 0.04)');
    g.addColorStop(1.0, 'rgba(255, 208, 145, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const sunHaloSprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: createSunHaloTexture(),
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  }));
  sunHaloSprite.position.set(220, 125, -420);
  sunHaloSprite.scale.set(160, 160, 1);
  scene.add(sunHaloSprite);

  // Dynamic Aerobatic Sky Hoops & Luminous Holographic Flight Gates
  const hoopsGroup = new THREE.Group();
  scene.add(hoopsGroup);
  let hoops = [];
  let guideLineMesh = null;
  let gateHaloTex = null;
  let gateApertureTex = null;

  function getGateHaloTexture() {
    if (gateHaloTex) return gateHaloTex;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(128, 128, 72, 128, 128, 126);
    g.addColorStop(0.0, 'rgba(255,255,255,0)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.42)');
    g.addColorStop(0.62, 'rgba(255,255,255,0.88)');
    g.addColorStop(0.76, 'rgba(255,255,255,0.30)');
    g.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    gateHaloTex = new THREE.CanvasTexture(c);
    return gateHaloTex;
  }

  function getGateApertureTexture() {
    if (gateApertureTex) return gateApertureTex;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(128, 128, 64, 128, 128, 124);
    g.addColorStop(0.0, 'rgba(255,255,255,0)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.06)');
    g.addColorStop(0.84, 'rgba(255,255,255,0.34)');
    g.addColorStop(0.94, 'rgba(255,255,255,0.72)');
    g.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    // Subtle aviation HUD degree ticks around the inner rim
    ctx.save();
    ctx.translate(128, 128);
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    for (let i = 0; i < 36; i += 1) {
      const a = (i / 36) * Math.PI * 2;
      const major = i % 3 === 0;
      ctx.lineWidth = major ? 2.2 : 1.1;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (major ? 104 : 110), Math.sin(a) * (major ? 104 : 110));
      ctx.lineTo(Math.cos(a) * 119, Math.sin(a) * 119);
      ctx.stroke();
    }
    ctx.restore();
    gateApertureTex = new THREE.CanvasTexture(c);
    return gateApertureTex;
  }

  function createGateBadgeTexture(index, gType, hexCss) {
    const c = document.createElement('canvas');
    c.width = 220;
    c.height = 60;
    const ctx = c.getContext('2d');
    const numStr = String(index + 1).padStart(2, '0');
    const tagMap = {
      normal: `${numStr}`,
      mach: `${numStr} · 音爆`,
      smoke: `${numStr} · 彩烟`,
      knife: `${numStr} · 刀锋`,
    };
    const label = tagMap[gType] || numStr;
    const isShort = gType === 'normal';
    const w = isShort ? 86 : 168;
    const x = (220 - w) * 0.5;
    const y = 10;
    const h = 40;
    const rad = 20;
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.58)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = hexCss;
    ctx.stroke();

    ctx.fillStyle = '#f8fbff';
    ctx.font = '700 21px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 110, 31);
    const tex = new THREE.CanvasTexture(c);
    tex.minFilter = THREE.LinearFilter;
    return tex;
  }

  function getCourseSpec() {
    return SHOW_COURSES.find((c) => c.id === selectedCourseId) || SHOW_COURSES[0];
  }

  function disposeHoopGroup(group) {
    if (!group) return;
    group.traverse((obj) => {
      if (obj.geometry && typeof obj.geometry.dispose === 'function') {
        obj.geometry.dispose();
      }
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          if (!m) return;
          if (m.map && m.map !== gateHaloTex && m.map !== gateApertureTex && typeof m.map.dispose === 'function') {
            m.map.dispose();
          }
          if (typeof m.dispose === 'function') m.dispose();
        });
      }
    });
  }

  function rebuildCourseHoops() {
    while (hoopsGroup.children.length > 0) {
      const child = hoopsGroup.children[0];
      hoopsGroup.remove(child);
      disposeHoopGroup(child);
    }
    hoops = [];

    const course = getCourseSpec();
    const r = course.hoopRadius || 3.6;

    // 4 Refined, Restrained Aviation Stunt Gates (sleek satin ring + hairline inner rim + subtle rotating brackets)
    const GATE_COLORS = {
      normal: { col: 0x38bdf8, em: 0x0284c7, css: 'rgba(56, 189, 248, 0.85)' },
      mach: { col: 0xf59e0b, em: 0xd97706, css: 'rgba(245, 158, 11, 0.88)' },
      smoke: { col: 0xfb7185, em: 0xe11d48, css: 'rgba(251, 113, 133, 0.88)' },
      knife: { col: 0xa78bfa, em: 0x7c3aed, css: 'rgba(167, 139, 250, 0.88)' },
    };

    hoops = course.hoops.map((cfg, idx) => {
      const gType = cfg.type || 'normal';
      const pal = GATE_COLORS[gType] || GATE_COLORS.normal;
      const mat = new THREE.MeshStandardMaterial({
        color: pal.col,
        emissive: pal.em,
        emissiveIntensity: idx === 0 ? 0.52 : 0.24,
        roughness: 0.24,
        metalness: 0.36,
        envMapIntensity: 1.25,
        transparent: true,
        opacity: idx === 0 ? 0.90 : 0.62,
      });

      const gateGroup = new THREE.Group();
      gateGroup.position.set(cfg.x, cfg.y, cfg.z);

      // Inner frame group (receives knife-edge scale & roll so floating badge stays upright)
      const frameGroup = new THREE.Group();
      gateGroup.add(frameGroup);

      // 1. Sleek sculpted main ring
      const mainRing = new THREE.Mesh(
        new THREE.TorusGeometry(r, gType === 'mach' ? 0.095 : 0.082, 16, 64),
        mat
      );
      frameGroup.add(mainRing);

      // 2. Refined hairline inner rim (crisp white, or subtle gold for mach/smoke)
      const coreColor = (gType === 'mach' || gType === 'smoke') ? 0xfde68a : 0xffffff;
      const coreMat = new THREE.MeshBasicMaterial({
        color: coreColor,
        transparent: true,
        opacity: idx === 0 ? 0.68 : 0.30,
      });
      const coreRing = new THREE.Mesh(new THREE.TorusGeometry(r * 0.92, 0.026, 10, 64), coreMat);
      frameGroup.add(coreRing);

      // 3. Four ultra-slim, calmly rotating outer precision arc brackets
      const spinGroup = new THREE.Group();
      const arcSpan = Math.PI * 0.14;
      const arcGeo = new THREE.TorusGeometry(r * 1.075, 0.026, 8, 18, arcSpan);
      for (let k = 0; k < 4; k += 1) {
        const arc = new THREE.Mesh(arcGeo, mat);
        arc.rotation.z = k * (Math.PI * 0.5) - arcSpan * 0.5;
        spinGroup.add(arc);
      }
      frameGroup.add(spinGroup);

      // Knife-edge tilted slot geometry
      if (gType === 'knife') {
        frameGroup.scale.set(0.58, 1.16, 1);
        frameGroup.rotation.z = cfg.rollAngle || 1.05;
      }

      // 4. Minimalist upright floating badge above top rim
      const badgeMat = new THREE.SpriteMaterial({
        map: createGateBadgeTexture(idx, gType, pal.css),
        transparent: true,
        opacity: idx === 0 ? 0.88 : 0.48,
        depthWrite: false,
      });
      const badgeSprite = new THREE.Sprite(badgeMat);
      badgeSprite.scale.set(2.4, 0.66, 1);
      badgeSprite.position.set(0, r * 1.24 + 0.35, 0);
      gateGroup.add(badgeSprite);

      hoopsGroup.add(gateGroup);
      return {
        mesh: gateGroup,
        frameGroup,
        spinGroup,
        mat,
        coreMat,
        badgeMat,
        cfg,
        type: gType,
        baseColor: pal.col,
        baseEmissive: pal.em,
        radius: r,
        passed: false,
        pulse: 0,
      };
    });

    // Whisper-thin translucent flight-path thread connecting the gates cleanly
    const ctrlPts = [new THREE.Vector3(0, 2.2, -32)];
    course.hoops.forEach((h) => ctrlPts.push(new THREE.Vector3(h.x, h.y, h.z)));
    const curve = new THREE.CatmullRomCurve3(ctrlPts);
    const tubeGeo = new THREE.TubeGeometry(curve, 84, 0.032, 6, false);
    const tubeMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });
    guideLineMesh = new THREE.Mesh(tubeGeo, tubeMat);
    hoopsGroup.add(guideLineMesh);

    hoopsPassed = 0;
    hoopVal.textContent = '0';
    hoopTotal.textContent = String(hoops.length);
    flightCourseName.textContent = course.name;
    timeLeft = course.duration;
  }

  function resetHoops() {
    rebuildCourseHoops();
  }

  function setCourseId(id) {
    if (phase === 'takeoff' || phase === 'climbing' || phase === 'flying') return;
    selectedCourseId = id;
    rebuildCourseHoops();
    renderCoursePicker();
    const c = getCourseSpec();
    if (phase === 'ready') {
      hintText.textContent = `${c.name}（${c.starText}）· ${c.desc}`;
    }
  }

  // --- 3D Articulated Hands ---
  // 1. Live Player 3D Hand (ceramic white, driven by MediaPipe 21 landmarks OR procedural during mouse drag)
  const playerHand3D = new window.Hand3D(scene, { ghost: false });
  // 2. Translucent 3D Ghost Teaching Hand (acts out the 3 gestures right in 3D space!)
  const ghostHand3D = new window.Hand3D(scene, { ghost: true });

  // Paper plane mesh & optional 3-jet Zhuhai Airshow V-formation wingmen
  let planeMesh = null;
  let formationEnabled = false;
  let wingmanLeft = null;
  let wingmanRight = null;
  let wingSmokeLeft = null;
  let wingSmokeRight = null;
  const wingPosL = new THREE.Vector3();
  const wingPosR = new THREE.Vector3();
  const wingOffL = new THREE.Vector3(-3.3, -0.22, 2.7);
  const wingOffR = new THREE.Vector3(3.3, -0.22, 2.7);
  const wingTailTmp = new THREE.Vector3();

  // Aerobatic stunt, combo score & oncoming airshow crossing jet state
  let showScore = 0;
  let comboCount = 0;
  let earnedStunts = [];
  let stuntRollAccum = 0;
  let stuntPrevRoll = 0;
  let stuntSeaSkimSec = 0;
  let stuntToastTimer = 0;
  let replayPrevCamDist = 30;
  let replayHoopsLit = 0;

  // Oncoming friendly Zhuhai Airshow Crossing Jet ("双机迎面对冲交叉"!)
  let crossJet = null;
  let crossSmoke = null;
  let crossActive = false;
  let crossPassed = false;
  let crossTriggerIdx = 0;
  const CROSS_TRIGGER_ZS = [-92, -208];
  const crossPos = new THREE.Vector3();
  const crossTailTmp = new THREE.Vector3();

  function addScore(points, bumpCombo) {
    if (bumpCombo) comboCount += 1;
    const mult = Math.min(5, Math.max(1, comboCount));
    showScore += Math.round(points * mult);
    if (scoreVal) scoreVal.textContent = String(showScore);
    if (comboPill) {
      comboPill.hidden = comboCount < 2;
      if (comboCount >= 2) comboPill.textContent = `×${mult} 连击`;
    }
  }

  function triggerSonicBoomEffect() {
    camShake = Math.max(camShake, 0.22);
    flight.boost = Math.min(10, flight.boost + 6.0);
    spawnHoopShockwave(flight.x, flight.y, flight.z - 0.6, 2.2);
    if (sound) sound.playSonicBoom();
    if (sonicFlash) {
      sonicFlash.hidden = false;
      sonicFlash.style.animation = 'none';
      void sonicFlash.offsetWidth;
      sonicFlash.style.animation = '';
      setTimeout(() => { sonicFlash.hidden = true; }, 440);
    }
  }

  function spawnCrossingJet() {
    if (!crossJet) {
      crossJet = buildPlaneMesh('j10');
      scene.add(crossJet);
    }
    if (!crossSmoke) {
      crossSmoke = createSmokeRibbon(scene, 0xfb7185, 220, 0.30);
    }
    crossSmoke.clear();
    const side = (crossTriggerIdx % 2 === 0 ? 1 : -1);
    crossPos.set(
      Math.max(-14, Math.min(14, flight.x + side * 5.2)),
      Math.max(3.2, flight.y + 0.5),
      flight.z - 120
    );
    crossJet.position.copy(crossPos);
    crossJet.rotation.set(0, Math.PI, side * 0.42); // Flying straight toward player with stylish slight bank!
    crossJet.visible = true;
    crossActive = true;
    crossPassed = false;
  }

  function showStuntToast(text) {
    if (!stuntToast) return;
    stuntToast.textContent = `✦ ${text}`;
    stuntToast.hidden = false;
    stuntToastTimer = 2.4;
  }

  function awardStunt(label) {
    if (earnedStunts.includes(label)) return;
    earnedStunts.push(label);
    showStuntToast(label);
    if (sound) sound.playStuntFanfare();
  }

  function getPlaneSpec() {
    return PLANE_TYPES.find((p) => p.id === selectedPlaneId) || PLANE_TYPES[0];
  }

  function getParkY() {
    return getPlaneSpec().parkY || 0.62;
  }

  function disposePlaneOverlays(root) {
    if (!root || !root.children) return;
    // Skip children[0] (modelSlot holding cached GLB clone) to preserve shared GLB geometries/textures
    for (let i = 1; i < root.children.length; i += 1) {
      root.children[i].traverse((obj) => {
        if (obj.geometry && typeof obj.geometry.dispose === 'function') {
          obj.geometry.dispose();
        }
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => {
            if (m && typeof m.dispose === 'function') m.dispose();
          });
        }
      });
    }
  }

  function rebuildWingmen() {
    if (wingmanLeft) { scene.remove(wingmanLeft); disposePlaneOverlays(wingmanLeft); wingmanLeft = null; }
    if (wingmanRight) { scene.remove(wingmanRight); disposePlaneOverlays(wingmanRight); wingmanRight = null; }
    if (!formationEnabled) return;
    wingmanLeft = buildPlaneMesh(selectedPlaneId);
    wingmanRight = buildPlaneMesh(selectedPlaneId);
    const py = getParkY();
    wingmanLeft.position.set(flight.x - 3.3, Math.max(py, flight.y), flight.z + 2.7);
    wingmanRight.position.set(flight.x + 3.3, Math.max(py, flight.y), flight.z + 2.7);
    scene.add(wingmanLeft);
    scene.add(wingmanRight);
  }

  function updateSpecCard(spec) {
    if (!specCard || !spec) return;
    if (specName) specName.textContent = spec.name;
    if (specTag) specTag.textContent = spec.tag;
    if (specRole) specRole.textContent = spec.role || '';
    if (specFact) specFact.textContent = spec.fact || '';
    if (spec.stats) {
      if (specBarSpeed) specBarSpeed.style.width = `${spec.stats.speed}%`;
      if (specBarAgility) specBarAgility.style.width = `${spec.stats.agility}%`;
      if (specBarSize) specBarSize.style.width = `${spec.stats.size}%`;
    }
  }

  // --- Exclusive Aircraft Unlock (Follow 猫巫 + Triple-Like Latest Video via Official Bilibili Toy SDK) ---
  const VIP_LOCKED_PLANES = { j35: true, su57: true };
  const DEFAULT_LATEST_BVID = 'BV1r6CozWEpb';
  let vipPlanesUnlocked = safeGetStorage('zhuhai_vip_planes_unlocked_v1', '') === '1';
  let pendingUnlockPlaneId = '';
  let latestAuthorVideo = { bvid: DEFAULT_LATEST_BVID, title: '猫巫最新航展视频 (BV1r6CozWEpb)', cover: '' };
  let authorVideoFetched = false;
  let unlockCheckInFlight = false;

  function isPlaneLocked(id) {
    return Boolean(VIP_LOCKED_PLANES[id]) && !vipPlanesUnlocked;
  }

  function isToySdkHost() {
    const h = (window.location && window.location.hostname) || '';
    if (h === '127.0.0.1' || h === 'localhost') return false;
    return Boolean(window.toy);
  }

  function setUnlockItemState(el, ok, pendingText) {
    if (!el) return;
    el.classList.toggle('done', Boolean(ok));
    const st = el.querySelector('.ul-state');
    if (st) st.textContent = ok ? '✓ 已完成' : (pendingText || '未完成');
  }

  function showUnlockStatus(msg) {
    if (!unlockStatusMsg) return;
    if (!msg) {
      unlockStatusMsg.hidden = true;
      return;
    }
    unlockStatusMsg.textContent = msg;
    unlockStatusMsg.hidden = false;
  }

  function renderUnlockVideoCard() {
    if (!unlockVideoCard || !latestAuthorVideo) return;
    unlockVideoCard.hidden = false;
    if (unlockVideoTitle) {
      unlockVideoTitle.textContent = latestAuthorVideo.title || latestAuthorVideo.bvid;
    }
    if (unlockVideoCover) {
      if (latestAuthorVideo.cover) {
        const coverHttps = latestAuthorVideo.cover.startsWith('http://')
          ? `https://${latestAuthorVideo.cover.slice(7)}`
          : latestAuthorVideo.cover;
        unlockVideoCover.src = coverHttps;
        unlockVideoCover.hidden = false;
      } else {
        unlockVideoCover.hidden = true;
      }
    }
  }

  async function resolveAuthorLatestVideo() {
    if (authorVideoFetched || !isToySdkHost() || !window.toy) return latestAuthorVideo;
    authorVideoFetched = true;
    try {
      if (typeof window.toy.getAuthorVideoRange === 'function') {
        const end = Math.floor(Date.now() / 1000);
        let start;
        let newest = null;
        for (let page = 0; page < 4; page += 1) {
          const res = await Promise.race([
            window.toy.getAuthorVideoRange(start ? { start, end } : { end }),
            new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 3500)),
          ]);
          const items = (res && Array.isArray(res.items)) ? res.items : [];
          if (items.length > 0) {
            const last = items[items.length - 1];
            if (!newest || (last.publishTime || 0) >= (newest.publishTime || 0)) {
              newest = last;
            }
          }
          if (!res || !res.hasMore || items.length === 0) break;
          start = items[items.length - 1].publishTime;
        }
        if (newest && newest.bvid) {
          latestAuthorVideo = {
            bvid: newest.bvid,
            aid: newest.aid,
            title: newest.title || newest.bvid,
            cover: newest.cover || '',
          };
          renderUnlockVideoCard();
          return latestAuthorVideo;
        }
      }
      // Fallback: fetch metadata for DEFAULT_LATEST_BVID via getAuthorVideos
      if (typeof window.toy.getAuthorVideos === 'function') {
        const res = await window.toy.getAuthorVideos({ videos: [{ bvid: DEFAULT_LATEST_BVID }] });
        const list = (res && Array.isArray(res.items)) ? res.items : ((res && res.data && Array.isArray(res.data.items)) ? res.data.items : []);
        if (list[0] && list[0].bvid) {
          latestAuthorVideo = {
            bvid: list[0].bvid,
            aid: list[0].aid,
            title: list[0].title || list[0].bvid,
            cover: list[0].cover || '',
          };
        }
      }
    } catch (_) {}
    renderUnlockVideoCard();
    return latestAuthorVideo;
  }

  async function verifyVipUnlock(userTriggered) {
    if (vipPlanesUnlocked || unlockCheckInFlight) return vipPlanesUnlocked;
    unlockCheckInFlight = true;
    if (userTriggered) showUnlockStatus('正在通过 B站 Toy 接口验证关注与三连状态…');
    try {
      if (!isToySdkHost() || !window.toy) {
        setUnlockItemState(ulFollow, false, '需在B站Toy内');
        setUnlockItemState(ulLike, false, '需在B站Toy内');
        setUnlockItemState(ulCoin, false, '需在B站Toy内');
        setUnlockItemState(ulFav, false, '需在B站Toy内');
        if (userTriggered) {
          showUnlockStatus('请在哔哩哔哩 Toy 中打开以自动校验关注猫巫与最新视频三连状态');
        }
        return false;
      }

      const vid = await resolveAuthorLatestVideo();
      const targetBvid = (vid && vid.bvid) || DEFAULT_LATEST_BVID;

      // 1. Check follow status via official toy.getAuthorRelation()
      let isFollowing = false;
      if (typeof window.toy.getAuthorRelation === 'function') {
        try {
          const rel = await window.toy.getAuthorRelation();
          if (rel && rel.status === 'ok' && rel.data) {
            isFollowing = Boolean(rel.data.isFollowing);
          }
        } catch (_) {}
      }

      // 2. Check like + coin + favorite on latest video via official toy.getVideoUserActions()
      let liked = false;
      let coined = false;
      let favorited = false;
      if (typeof window.toy.getVideoUserActions === 'function') {
        try {
          const act = await window.toy.getVideoUserActions({ videos: [{ bvid: targetBvid }] });
          const items = (act && Array.isArray(act.items)) ? act.items : [];
          const hit = items.find((it) => it && it.status === 'ok');
          if (hit) {
            liked = Boolean(hit.liked);
            coined = Number(hit.coinCount || 0) > 0;
            favorited = Boolean(hit.favorited);
          }
        } catch (_) {}
      }

      setUnlockItemState(ulFollow, isFollowing, '未关注');
      setUnlockItemState(ulLike, liked, '未点赞');
      setUnlockItemState(ulCoin, coined, '未投币');
      setUnlockItemState(ulFav, favorited, '未收藏');

      if (isFollowing && liked && coined && favorited) {
        vipPlanesUnlocked = true;
        safeSetStorage('zhuhai_vip_planes_unlocked_v1', '1');
        renderPlanePicker();
        if (unlockModal) unlockModal.hidden = true;
        showUnlockStatus('');
        if (sound && sound.playVictoryCelebration) sound.playVictoryCelebration(true);
        launchCelebrationParticles(true);
        showStuntToast('🎉 感谢关注猫巫并一键三连！「歼-35A」与「苏-57」已永久解锁！');
        if (pendingUnlockPlaneId) {
          const targetId = pendingUnlockPlaneId;
          pendingUnlockPlaneId = '';
          setPlaneType(targetId);
        }
        return true;
      }

      if (userTriggered) {
        const missing = [];
        if (!isFollowing) missing.push('关注猫巫');
        if (!liked) missing.push('点赞');
        if (!coined) missing.push('投币');
        if (!favorited) missing.push('收藏');
        showUnlockStatus(`还差：${missing.join('、')}，完成后点刷新即可解锁！`);
      }
      return false;
    } finally {
      unlockCheckInFlight = false;
    }
  }

  function openUnlockModal(planeId) {
    pendingUnlockPlaneId = planeId || 'j35';
    renderUnlockVideoCard();
    showUnlockStatus('');
    if (unlockModal) unlockModal.hidden = false;
    verifyVipUnlock(false);
  }

  if (btnUnlockClose && unlockModal) {
    btnUnlockClose.addEventListener('click', () => { unlockModal.hidden = true; });
    unlockModal.addEventListener('click', (e) => {
      if (e.target === unlockModal) unlockModal.hidden = true;
    });
  }
  if (btnUnlockGo) {
    btnUnlockGo.addEventListener('click', async () => {
      const targetBvid = (latestAuthorVideo && latestAuthorVideo.bvid) || DEFAULT_LATEST_BVID;
      if (isToySdkHost() && window.toy && typeof window.toy.navigate === 'function') {
        try {
          await window.toy.navigate({ type: 'video', id: targetBvid, extra: { from: 'toy' } });
          return;
        } catch (_) {}
      }
      window.open(`https://www.bilibili.com/video/${targetBvid}/`, '_blank', 'noopener');
    });
  }
  if (btnUnlockVerify) {
    btnUnlockVerify.addEventListener('click', () => {
      verifyVipUnlock(true);
    });
  }
  // Auto-recheck unlock status when player returns from Bilibili video page!
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !vipPlanesUnlocked && unlockModal && !unlockModal.hidden) {
      verifyVipUnlock(false);
    }
  });
  // Silent background check on launch inside Bilibili Toy so already-followed + triple-liked fans unlock immediately!
  if (!vipPlanesUnlocked && isToySdkHost()) {
    setTimeout(() => { verifyVipUnlock(false); }, 1200);
  }

  function setPlaneType(id) {
    if (phase === 'countdown' || phase === 'takeoff' || phase === 'climbing' || phase === 'flying') return;
    if (isPlaneLocked(id)) {
      openUnlockModal(id);
      return;
    }
    selectedPlaneId = id;
    if (planeMesh) {
      scene.remove(planeMesh);
      disposePlaneOverlays(planeMesh);
    }
    planeMesh = buildPlaneMesh(id);
    LAUNCH_POS.y = getParkY();
    if (phase === 'ready') flight.y = LAUNCH_POS.y;
    planeMesh.position.set(flight.x, flight.y, flight.z);
    scene.add(planeMesh);
    rebuildWingmen();
    renderPlanePicker();
    updateSpecCard(getPlaneSpec());
  }

  if (btnFormation) {
    btnFormation.addEventListener('click', () => {
      if (phase === 'takeoff' || phase === 'climbing' || phase === 'flying') return;
      formationEnabled = !formationEnabled;
      btnFormation.setAttribute('aria-pressed', String(formationEnabled));
      rebuildWingmen();
    });
  }

  // Trajectory preview dots & pull tension line
  const PREVIEW_COUNT = 12;
  const previewDots = [];
  const previewGroup = new THREE.Group();
  const dotGeo = new THREE.SphereGeometry(0.075, 10, 10);
  for (let i = 0; i < PREVIEW_COUNT; i += 1) {
    const t = 1 - i / PREVIEW_COUNT;
    const m = new THREE.Mesh(
      dotGeo,
      new THREE.MeshBasicMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.16 + t * 0.55 })
    );
    m.scale.setScalar(0.55 + t * 0.55);
    previewGroup.add(m);
    previewDots.push(m);
  }
  previewGroup.visible = false;
  scene.add(previewGroup);

  const pullLineGeo = new THREE.BufferGeometry().setFromPoints([LAUNCH_POS.clone(), LAUNCH_POS.clone()]);
  const pullLine = new THREE.Line(
    pullLineGeo,
    new THREE.LineBasicMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.45 })
  );
  pullLine.visible = false;
  scene.add(pullLine);

  // Volumetric Billowing Airshow Smoke Emitters (Red, Gold, Blue) + Delicate Wingtip Condensation Vapour
  const ribbonRed = createSmokeRibbon(scene, 0xfb7185, 720, 0.36);
  const ribbonGold = createSmokeRibbon(scene, 0xfbbf24, 720, 0.34);
  const ribbonBlue = createSmokeRibbon(scene, 0x38bdf8, 720, 0.36);
  const vapourLeft = createSmokeRibbon(scene, 0xffffff, 260, 0.16);
  const vapourRight = createSmokeRibbon(scene, 0xffffff, 260, 0.16);
  wingSmokeLeft = createSmokeRibbon(scene, 0xfb7185, 520, 0.32);
  wingSmokeRight = createSmokeRibbon(scene, 0x38bdf8, 520, 0.32);

  const crashFire = createSmokeRibbon(scene, 0xff6b1a, 36, 0.45);
  const crashSmoke = createSmokeRibbon(scene, 0x334155, 42, 0.55);
  let camShake = 0;

  // Apply graphics quality tier (live resolution scaling, shadows, cloud overdraw & smoke density)
  let fpsAccumFrames = 0;
  let fpsAccumSec = 0;
  let lowFpsStrikes = 0;

  function applyQualityTier(tierId, announce) {
    const cfg = QUALITY_TIERS[tierId] || QUALITY_TIERS.medium;
    activeQualityTier = cfg.id;
    const dpr = window.devicePixelRatio || 1;
    // Allow sub-1x resolution scaling on 'low' tier for low-end mobile phones!
    const targetDpr = cfg.dprCap < 1 ? Math.min(dpr, cfg.dprCap) : Math.min(dpr, cfg.dprCap);
    renderer.setPixelRatio(targetDpr);
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.shadowMap.enabled = cfg.shadows;
    sunLight.castShadow = cfg.shadows;
    document.body.classList.toggle('quality-low', cfg.id === 'low');

    for (let i = 0; i < clouds.length; i += 1) {
      clouds[i].visible = (i % cfg.cloudSkip === 0);
    }
    [ribbonRed, ribbonGold, ribbonBlue, vapourLeft, vapourRight, wingSmokeLeft, wingSmokeRight].forEach((rb) => {
      if (rb && rb.setQualityScale) rb.setQualityScale(cfg.smokeScale);
    });

    if (qualityLabel) {
      qualityLabel.textContent = qualityMode === 'auto'
        ? `自动·${cfg.name}`
        : cfg.name;
    }
    if (announce) {
      showStuntToast(`已切换为「${cfg.name}」画质`);
    }
  }

  applyQualityTier(activeQualityTier, false);

  // Flight control sensitivity setting (default: calm 0.46x for super steady, easy control)
  const SENSITIVITY_TIERS = {
    calm: { id: 'calm', short: '手感·稳', name: '柔和 · 稳', scale: 0.46 },
    normal: { id: 'normal', short: '手感·中', name: '标准 · 中', scale: 0.72 },
    agile: { id: 'agile', short: '手感·敏', name: '敏捷 · 敏', scale: 1.22 },
  };
  const SENSITIVITY_ORDER = ['calm', 'normal', 'agile'];
  let sensitivityMode = safeGetStorage('zhuhai_flight_sens_v1', 'calm');
  if (!SENSITIVITY_TIERS[sensitivityMode]) sensitivityMode = 'calm';

  function getFlightSensScale() {
    return (SENSITIVITY_TIERS[sensitivityMode] || SENSITIVITY_TIERS.calm).scale;
  }

  function applySensitivityMode(modeId, announce) {
    const cfg = SENSITIVITY_TIERS[modeId] || SENSITIVITY_TIERS.calm;
    sensitivityMode = cfg.id;
    safeSetStorage('zhuhai_flight_sens_v1', sensitivityMode);
    if (sensitivityLabel) sensitivityLabel.textContent = cfg.short;
    if (announce) {
      showStuntToast(`操控灵敏度：${cfg.name} (${Math.round(cfg.scale * 100)}%)`);
    }
  }
  applySensitivityMode(sensitivityMode, false);

  if (btnSensitivity) {
    btnSensitivity.addEventListener('click', () => {
      const idx = SENSITIVITY_ORDER.indexOf(sensitivityMode);
      applySensitivityMode(SENSITIVITY_ORDER[(idx + 1) % SENSITIVITY_ORDER.length], true);
    });
  }

  if (btnQuality) {
    btnQuality.addEventListener('click', () => {
      const idx = QUALITY_ORDER.indexOf(qualityMode);
      qualityMode = QUALITY_ORDER[(idx + 1) % QUALITY_ORDER.length];
      safeSetStorage('zhuhai_quality_mode_v1', qualityMode);
      lowFpsStrikes = 0;
      const targetTier = qualityMode === 'auto'
        ? detectHardwareTier(renderer.getContext())
        : qualityMode;
      applyQualityTier(targetTier, true);
    });
  }

  function clearRibbons() {
    ribbonRed.clear();
    ribbonGold.clear();
    ribbonBlue.clear();
    vapourLeft.clear();
    vapourRight.clear();
    if (wingSmokeLeft) wingSmokeLeft.clear();
    if (wingSmokeRight) wingSmokeRight.clear();
    crashFire.clear();
    crashSmoke.clear();
  }

  function triggerCrashBurst(x, y, z) {
    const origin = new THREE.Vector3(x, Math.max(0.4, y), z);
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < 12; i += 1) {
      const p = origin.clone().add(
        new THREE.Vector3((Math.random() - 0.5) * 1.4, Math.random() * 0.9, (Math.random() - 0.5) * 1.4)
      );
      crashFire.push(p, up, true, 0.016);
      crashSmoke.push(p.clone().add(new THREE.Vector3(0, 0.35, 0)), up, true, 0.016);
    }
  }

  // Expanding supersonic shockwave rings when passing through hoops
  const shockwaves = [];
  const shockGeo = new THREE.RingGeometry(0.85, 1.0, 40);
  function spawnHoopShockwave(x, y, z, radius) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(shockGeo, mat);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(radius);
    scene.add(mesh);
    shockwaves.push({ mesh, mat, age: 0, baseR: radius });
  }

  // --- Course & Plane Picker UI ---
  function renderCoursePicker() {
    coursePicker.innerHTML = '';
    SHOW_COURSES.forEach((c) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `course-chip${c.id === selectedCourseId ? ' active' : ''}`;
      btn.dataset.courseId = c.id;
      const best = courseRecords[c.id] || 0;
      const total = c.hoops.length;
      const bestHtml = best > 0
        ? `<span class="course-best">${best >= total ? '✓' : `${best}/${total}`}</span>`
        : '';
      btn.innerHTML = `<span>${c.name}</span><span class="course-stars">${c.starText}</span>${bestHtml}`;
      btn.addEventListener('click', () => setCourseId(c.id));
      coursePicker.appendChild(btn);
    });
  }

  function renderPlanePicker() {
    planePicker.innerHTML = '';
    PLANE_TYPES.forEach((p) => {
      const locked = isPlaneLocked(p.id);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `plane-chip${p.id === selectedPlaneId ? ' active' : ''}${locked ? ' locked' : ''}`;
      btn.dataset.planeId = p.id;
      const lockHtml = locked ? '<span class="chip-lock" aria-label="需解锁">🔒</span>' : '';
      btn.innerHTML = `<span class="chip-dot" style="background:${p.accentHex}"></span><span>${p.name}</span>${lockHtml}<span class="chip-tag">${p.tag}</span>`;
      btn.addEventListener('click', () => setPlaneType(p.id));
      planePicker.appendChild(btn);
    });
  }

  renderCoursePicker();
  rebuildCourseHoops();
  setPlaneType(selectedPlaneId);

  // --- Interactive 3-Step Centered Big-Gesture Pre-Flight Tutorial ---
  function setTutorialStep(idx) {
    tutStep = idx;
    tutTime = 0;
    tutHold = 0;
    tutAdvancing = false;
    if (tutHoldFill) tutHoldFill.style.width = '0%';
    if (idx === 0) {
      tutDirs = { up: false, down: false, left: false, right: false };
      dirChips.forEach((c) => { if (c) c.classList.remove('lit'); });
    }
    clearRibbons();

    const info = TUTORIAL_STEPS[idx];
    const isSteer4 = info.id === 'steer4';
    dirChips.forEach((c) => { if (c) c.hidden = !isSteer4; });
    if (tutHeroStage) tutHeroStage.classList.toggle('compact', !isSteer4);
    if (tutHoldTrack) tutHoldTrack.hidden = isSteer4;

    if (tutHeroStep) tutHeroStep.textContent = info.eyebrow;
    if (tutHeroTitle) tutHeroTitle.textContent = info.heading;
    if (tutHeroGesture) {
      tutHeroGesture.textContent = info.gesture || '🖐';
      tutHeroGesture.className = `tut-hero-gesture ${info.modeCls || 'mode-steer'}`;
    }
    if (tutDesc) tutDesc.textContent = tracker.active ? info.handDesc : info.mouseDesc;
    btnTutStart.textContent = info.id === 'ok' ? '👌 学会了' : '跳过教学';
    tutStepBtns.forEach((b, i) => {
      b.classList.toggle('active', i === idx);
      b.classList.toggle('done', tutCompleted[i]);
    });
  }

  function enterTutorial(stepIndex) {
    resetToLaunch();
    phase = 'tutorial';
    tutCompleted = [false, false, false];
    hudReady.hidden = true;
    bottomDock.hidden = true;
    if (specCard) specCard.hidden = true;
    if (takeoffCue) takeoffCue.hidden = true;
    if (tutHeroOverlay) tutHeroOverlay.hidden = false;
    tutorialDock.hidden = false;
    guideBtnLabel.textContent = '退出教学';
    playerHand3D.setVisible(false);
    ghostHand3D.setVisible(true);
    setTutorialStep(typeof stepIndex === 'number' ? stepIndex : 0);
  }

  function exitTutorial() {
    safeSetStorage('zhuhai_plane_preflight_v3', '1');
    ghostHand3D.setVisible(false);
    if (tutHeroOverlay) tutHeroOverlay.hidden = true;
    tutorialDock.hidden = true;
    guideBtnLabel.textContent = '教学';
    readyEyebrow.textContent = 'AIRSHOW CHINA 2026 · ZHUHAI';
    readyHeading.textContent = '珠海航展 · 空中表演';
    resetToLaunch();
  }

  btnGuide.addEventListener('click', () => {
    if (phase === 'tutorial') {
      exitTutorial();
    } else {
      enterTutorial(0);
    }
  });

  btnTutStart.addEventListener('click', exitTutorial);
  tutStepBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      setTutorialStep(Number(btn.dataset.step));
    });
  });

  // --- Game Flow ---
  function resetToLaunch() {
    phase = 'ready';
    takeoffSpeed = 0;
    climbElapsed = 0;
    controlBlend = 0;
    timeLeft = SHOW_DURATION;
    courseEndTimer = -1;
    smokeSeconds = 0;
    smokeActive = false;
    steer.bank = 0;
    steer.pitch = 0;
    steer.axialRoll = 0;
    steer.fistGrip = 0;
    steer.keyBoost = false;
    steer.pointerDown = false;
    steer.handSmoke = false;

    canvas.classList.remove('grabbing', 'flying');
    hudReady.hidden = false;
    if (specCard) specCard.hidden = false;
    if (takeoffCue) {
      takeoffCue.hidden = false;
      takeoffCue.classList.remove('clenching');
    }
    readyEyebrow.textContent = 'AIRSHOW CHINA 2026 · ZHUHAI';
    readyHeading.textContent = '珠海航展 · 空中表演';
    hudLaunching.hidden = true;
    hudReplay.hidden = true;
    hudFlight.hidden = true;
    if (hudSpotter) hudSpotter.hidden = true;
    if (spotterViewfinder) spotterViewfinder.hidden = true;
    if (spotterDock) spotterDock.hidden = true;
    if (takeoffFistGuide) {
      takeoffFistGuide.hidden = true;
      takeoffFistGuide.classList.remove('throttling');
    }
    if (countdownOverlay) {
      countdownOverlay.hidden = true;
      countdownOverlay.classList.remove('is-go', 'go-fade');
    }
    countdownSec = 0;
    countdownLastBeat = 0;
    countdownGoTimer = 0;
    if (btnSpotterMode) btnSpotterMode.classList.remove('spotter-active');
    if (spotterModeLabel) spotterModeLabel.textContent = '抓拍';
    if (typeof stopSpotterRecording === 'function' && spotterRecording) {
      stopSpotterRecording(true);
    }
    finaleCard.hidden = true;
    finaleCard.classList.remove('celebrating', 'is-crash');
    clearCelebrationParticles();
    if (replayDock) replayDock.hidden = true;
    autoFsCountdown = 0;
    if (btnToggleCardLabel) btnToggleCardLabel.textContent = '全屏欣赏表演';
    if (tutHeroOverlay) tutHeroOverlay.hidden = true;
    tutorialDock.hidden = true;
    attitudeHud.hidden = true;
    hoopDirWrap.hidden = true;
    if (edgeGateGuide) edgeGateGuide.hidden = true;
    boostPill.hidden = true;
    smokePill.hidden = true;
    attitudeRing.classList.remove('boosting', 'max-boost', 'smoking');
    boostRingArc.style.strokeDashoffset = '176';
    guideBtnLabel.textContent = '教学';
    bottomDock.hidden = false;
    bottomDock.classList.remove('hidden-flight');
    previewGroup.visible = false;
    pullLine.visible = false;
    ghostHand3D.setVisible(false);
    playerHand3D.setVisible(false);
    // Ready on runway: engines idling with a crisp, steady warm afterburner flame
    if (planeMesh && planeMesh.userData.setBoostIntensity) {
      planeMesh.userData.setBoostIntensity(0.32, performance.now() * 0.001);
    }

    clearRibbons();
    hoopsGroup.visible = true;
    resetHoops();
    showScore = 0;
    comboCount = 0;
    if (scoreVal) scoreVal.textContent = '0';
    if (comboPill) comboPill.hidden = true;
    crossActive = false;
    crossTriggerIdx = 0;
    if (crossJet) crossJet.visible = false;
    if (crossSmoke) crossSmoke.clear();
    earnedStunts = [];
    stuntRollAccum = 0;
    stuntPrevRoll = 0;
    stuntSeaSkimSec = 0;
    stuntToastTimer = 0;
    if (stuntToast) stuntToast.hidden = true;

    LAUNCH_POS.y = getParkY();
    flight.x = LAUNCH_POS.x;
    flight.y = LAUNCH_POS.y;
    flight.z = LAUNCH_POS.z;
    flight.vx = 0;
    flight.vy = 0;
    flight.vz = 0;
    flight.speed = 0;
    flight.boost = 0;
    flight.pitch = 0;
    flight.yaw = 0;
    flight.roll = 0;
  }

  function triggerCountdownBeat(beat) {
    if (!countdownOverlay || !countdownNum) return;
    const isGo = beat === 0;
    countdownOverlay.hidden = false;
    countdownOverlay.classList.toggle('is-go', isGo);
    countdownOverlay.classList.remove('go-fade');
    countdownNum.textContent = isGo ? '起飞!' : String(beat);
    countdownNum.classList.remove('pop');
    void countdownNum.offsetWidth;
    countdownNum.classList.add('pop');
    if (countdownSub) {
      countdownSub.textContent = isGo
        ? '全加力滑跑 · 冲向蓝天！'
        : (tracker.active ? '塔台指令 · 保持握拳准备起飞' : '塔台指令 · 跑道加力预备');
    }
    if (sound && sound.playTone) {
      if (beat === 3) sound.playTone(523.25, 0.16, 0.12, 'sine', 0);
      else if (beat === 2) sound.playTone(587.33, 0.16, 0.12, 'sine', 0);
      else if (beat === 1) sound.playTone(659.25, 0.18, 0.14, 'sine', 0);
      else if (isGo) {
        sound.playTone(880.0, 0.28, 0.16, 'triangle', 0);
        sound.playTone(1174.66, 0.34, 0.14, 'sine', 0.05);
      }
    }
  }

  function startTakeoffRoll() {
    if (phase !== 'ready') return;
    phase = 'countdown';
    countdownSec = 2.25; // Crisp 0.75s per beat (3 -> 2 -> 1 -> 起飞!)
    countdownLastBeat = 3;
    countdownGoTimer = 0;
    hudReady.hidden = true;
    if (specCard) specCard.hidden = true;
    if (takeoffCue) takeoffCue.hidden = true;
    bottomDock.classList.add('hidden-flight');
    playerHand3D.setVisible(false);
    clearRibbons();
    triggerCountdownBeat(3);
  }

  function beginTakeoffRoll() {
    phase = 'takeoff';
    const course = getCourseSpec();
    takeoffSpeed = 3.2;
    climbElapsed = 0;
    controlBlend = 0;
    timeLeft = course.duration;
    courseEndTimer = -1;
    hoopsPassed = 0;
    smokeSeconds = 0;
    runGestureFrames = 0;
    runUsedNonGesture = !tracker.active;
    runEligibleForLeaderboard = false;
    flightLog = [];
    recordClock = 0;
    lastRecordT = -1;

    hudLaunching.hidden = false;
    launchLabel.textContent = '跑道滑跑加速 · 握紧拳头推满油门';
    launchProgress.style.width = '0%';
    if (takeoffFistGuide) {
      takeoffFistGuide.hidden = false;
      takeoffFistGuide.classList.remove('throttling');
      if (tfgIcon) tfgIcon.textContent = tracker.active ? '✊' : '🚀';
      if (tfgTitle) tfgTitle.textContent = tracker.active ? '保持握拳 · 推满加力起飞！' : (isTouchDevice ? '长按屏幕 · 推满加力起飞！' : '按住 Shift / 空格 · 推满加力起飞！');
      if (tfgBarFill) tfgBarFill.style.width = '12%';
    }
    hudFlight.hidden = true;
    attitudeHud.hidden = false;
    attitudeRing.classList.add('locked');
    attitudeRing.classList.remove('smoking');
    attitudeCaption.textContent = tracker.active
      ? '握拳越紧加速越猛 · 达到离地速度自动拉起'
      : '按住左键 / Shift 加速滑跑起飞';
    triggerCountdownBeat(0);
    countdownGoTimer = 0.55;
  }

  function enterControlledFlight() {
    phase = 'flying';
    controlBlend = 0;
    canvas.classList.add('flying');
    hudLaunching.hidden = true;
    hudFlight.hidden = false;
    attitudeRing.classList.remove('locked');
    attitudeCaption.textContent = tracker.active
      ? '移动控向 · 旋腕翻滚 · 握拳越紧加速越猛 · 五指彩烟'
      : (isTouchDevice ? '单指滑动控向 · 长按屏幕拉彩烟' : '移动鼠标控向 · Shift 加速 · 按住左键拉彩烟');
  }

  function catmullRom(p0, p1, p2, p3, t) {
    const t2 = t * t;
    const t3 = t2 * t;
    return 0.5 * (
      (2 * p1)
      + (-p0 + p2) * t
      + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2
      + (-p0 + 3 * p1 - 3 * p2 + p3) * t3
    );
  }

  // Zero-phase multi-pass Gaussian trajectory & attitude stabilizer for silky Airshow Replay!
  function stabilizeReplayLog(rawLog) {
    const n = rawLog.length;
    if (n < 5) return rawLog;
    const py = getParkY();
    const out = rawLog.map((f) => ({ ...f }));

    // Unwrap yaw & roll so 360° barrel rolls smooth seamlessly without ±π jumps
    for (let i = 1; i < n; i += 1) {
      while (out[i].roll - out[i - 1].roll > Math.PI) out[i].roll -= Math.PI * 2;
      while (out[i].roll - out[i - 1].roll < -Math.PI) out[i].roll += Math.PI * 2;
      while (out[i].yaw - out[i - 1].yaw > Math.PI) out[i].yaw -= Math.PI * 2;
      while (out[i].yaw - out[i - 1].yaw < -Math.PI) out[i].yaw += Math.PI * 2;
    }

    const smoothField = (key, passes) => {
      let buf = out.map((f) => f[key]);
      let next = new Array(n);
      for (let p = 0; p < passes; p += 1) {
        next[0] = buf[0];
        next[n - 1] = buf[n - 1];
        for (let i = 1; i < n - 1; i += 1) {
          next[i] = buf[i - 1] * 0.25 + buf[i] * 0.5 + buf[i + 1] * 0.25;
        }
        const tmp = buf;
        buf = next;
        next = tmp;
      }
      for (let i = 0; i < n; i += 1) {
        out[i][key] = buf[i];
      }
    };

    // 6-pass zero-phase Gaussian smoothing on 3D position -> erases hand micro-jitter while preserving all maneuvers!
    smoothField('x', 6);
    smoothField('y', 6);
    smoothField('z', 4);
    smoothField('pitch', 7);
    smoothField('yaw', 7);
    smoothField('roll', 7);
    smoothField('speed', 4);

    // Align airborne nose attitude gently with the smoothed trajectory tangent for graceful aerodynamics
    for (let i = 1; i < n - 1; i += 1) {
      out[i].y = Math.max(py, out[i].y);
      if (out[i].y > py + 0.55) {
        const dx = out[i + 1].x - out[i - 1].x;
        const dy = out[i + 1].y - out[i - 1].y;
        const dz = out[i + 1].z - out[i - 1].z;
        const horiz = Math.hypot(dx, dz);
        if (horiz > 0.08) {
          const pathYaw = Math.atan2(-dx, -dz);
          const pathPitch = Math.atan2(dy, horiz);
          out[i].yaw = out[i].yaw * 0.35 + pathYaw * 0.65;
          out[i].pitch = out[i].pitch * 0.35 + pathPitch * 0.65;
        }
      }
    }
    // One final gentle pass on tangent-aligned pitch/yaw
    smoothField('pitch', 3);
    smoothField('yaw', 3);
    return out;
  }

  function sampleReplayFrame(t) {
    if (!flightLog.length) return null;
    if (t <= flightLog[0].t) return flightLog[0];
    const last = flightLog[flightLog.length - 1];
    if (t >= last.t) return last;

    let lo = 0;
    let hi = flightLog.length - 1;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (flightLog[mid].t <= t) lo = mid;
      else hi = mid;
    }
    const p0 = flightLog[Math.max(0, lo - 1)];
    const p1 = flightLog[lo];
    const p2 = flightLog[hi];
    const p3 = flightLog[Math.min(flightLog.length - 1, hi + 1)];
    const span = Math.max(0.0001, p2.t - p1.t);
    const k = (t - p1.t) / span;
    return {
      x: catmullRom(p0.x, p1.x, p2.x, p3.x, k),
      y: catmullRom(p0.y, p1.y, p2.y, p3.y, k),
      z: catmullRom(p0.z, p1.z, p2.z, p3.z, k),
      pitch: catmullRom(p0.pitch, p1.pitch, p2.pitch, p3.pitch, k),
      yaw: catmullRom(p0.yaw, p1.yaw, p2.yaw, p3.yaw, k),
      roll: catmullRom(p0.roll, p1.roll, p2.roll, p3.roll, k),
      grip: p1.grip + (p2.grip - p1.grip) * k,
      smoke: k < 0.5 ? p1.smoke : p2.smoke,
      speed: p1.speed + (p2.speed - p1.speed) * k,
    };
  }

  function finishShow(crashed) {
    phase = 'finale';
    finaleAngle = 0;
    smokeActive = false;
    canvas.classList.remove('flying');
    hudFlight.hidden = true;
    hudReplay.hidden = false;
    bottomDock.hidden = true;
    attitudeHud.hidden = true;
    hoopDirWrap.hidden = true;
    if (edgeGateGuide) edgeGateGuide.hidden = true;
    boostPill.hidden = true;
    smokePill.hidden = true;

    const course = getCourseSpec();
    const plane = getPlaneSpec();
    const dist = Math.max(0, -flight.z);
    const totalH = hoops.length || 1;
    const ratio = hoopsPassed / totalH;
    const isAllClear = !crashed && hoopsPassed >= totalH && totalH > 0;
    if (!crashed) {
      saveCourseRecord(course.id, hoopsPassed);
      renderCoursePicker();
      if (sound && sound.playVictoryCelebration) {
        sound.playVictoryCelebration(isAllClear);
      } else if (sound) {
        sound.playFinale();
      }
      launchCelebrationParticles(isAllClear);
    } else {
      camShake = 0.5;
      triggerCrashBurst(flight.x, flight.y, flight.z);
      if (sound) sound.playCrash();
    }
    if (isAllClear) {
      if (!earnedStunts.includes('满环王牌')) earnedStunts.push('满环王牌');
      if (sound) sound.playCrowdCheer();
    }
    if (formationEnabled && !crashed) {
      if (!earnedStunts.includes('三机编队')) earnedStunts.push('三机编队');
    }

    let rank = '云端见习飞行员';
    let praise = '顺利完赛！稳稳驾驭战机，越飞越有范儿！';
    if (crashed) {
      rank = flight.x > 26 ? '海面迫降失败' : '触地坠毁';
      praise = '差一点点！再握拳起飞一次，蓝天等你征服！';
    } else if (isAllClear) {
      rank = '金湾王牌飞行员';
      praise = '太棒了！全环完美通关，全场观众都在为你欢呼！';
    } else if (ratio >= 0.65) {
      rank = '蓝天领航员';
      praise = '太厉害了！动作行云流水，离全环王牌只差一步！';
    } else if (hoopsPassed >= 1) {
      rank = '航展特技飞行员';
      praise = '干得漂亮！已经掌握空战节奏，再冲一局更高分！';
    }

    finaleCard.classList.toggle('celebrating', !crashed);
    finaleCard.classList.toggle('is-crash', Boolean(crashed));
    if (finaleCrest) {
      finaleCrest.hidden = Boolean(crashed);
      finaleCrest.textContent = isAllClear ? '🏆' : '🎉';
    }
    if (finalePraise) {
      finalePraise.hidden = false;
      finalePraise.textContent = praise;
    }

    finaleEyebrow.textContent = crashed
      ? `${course.name} · ${plane.name} · 飞行中止`
      : (isAllClear ? `✦ 挑战完美通关 · ${course.name} · ${plane.name}` : `🎉 挑战完成 · ${course.name} · ${plane.name}`);
    finaleRank.textContent = rank;
    if (finaleBadges) {
      if (earnedStunts.length > 0) {
        finaleBadges.innerHTML = earnedStunts.map((s) => `<span class="stunt-badge">✦ ${s}</span>`).join('');
        finaleBadges.hidden = false;
      } else {
        finaleBadges.innerHTML = '';
        finaleBadges.hidden = true;
      }
    }
    if (statScore) statScore.textContent = String(showScore);
    statDist.textContent = `${dist.toFixed(1)} m`;
    statHoops.textContent = `${hoopsPassed} / ${totalH}`;
    statSmoke.textContent = `${smokeSeconds.toFixed(1)} s`;
    if (crossJet) crossJet.visible = false;
    if (crossSmoke) crossSmoke.clear();
    crossActive = false;
    finaleCard.hidden = false;
    scoreSubmittedThisRun = false;
    runEligibleForLeaderboard = !crashed && runGestureFrames >= 12 && !runUsedNonGesture;
    if (finaleBiliBar) finaleBiliBar.hidden = !runEligibleForLeaderboard;
    if (btnBiliSubmit) btnBiliSubmit.textContent = '上榜';
    if (finaleBiliStatus) {
      if (runEligibleForLeaderboard) {
        finaleBiliStatus.hidden = true;
      } else {
        finaleBiliStatus.className = 'bili-status error';
        finaleBiliStatus.textContent = crashed
          ? '飞行中止无法上榜，返回跑道再试一次'
          : '🔒 仅限开启摄像头「手势操控」完赛方可上榜';
        finaleBiliStatus.hidden = false;
      }
    }
    syncBiliProfileUI();
    if (replayDock) replayDock.hidden = true;
    autoFsCountdown = 5.0;
    if (btnToggleCardLabel) btnToggleCardLabel.textContent = '全屏欣赏表演 (5s)';

    // Hide sky hoops & guide spline during spectator replay for pure authentic Airshow visuals!
    hoopsGroup.visible = false;

    // Stabilize recorded flight path & attitude with zero-phase Gaussian smoothing before replay!
    if (flightLog.length > 2) {
      flightLog = stabilizeReplayLog(flightLog);
      replayDuration = flightLog[flightLog.length - 1].t;
      replayTime = 0;
      replayHoopsLit = 0;
      const midFrame = sampleReplayFrame(replayDuration * 0.45) || flight;
      spectatorCamPos.set(17.5, 2.15, Math.min(-28, midFrame.z + 24));
      setReplayPreset(selectedReplayPreset);
      clearRibbons();
    }
  }

  // Premium 1080x1520 Zhuhai Airshow 2026 Commemorative Poster Generator (Big Logo + Photo + Flight Trajectory + Score!)
  let latestPosterDataUrl = '';
  let latestPosterFilename = 'zhuhai-airshow-2026.png';

  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function drawAirshowEmblem(ctx, cx, cy, rad) {
    ctx.save();
    ctx.translate(cx, cy);

    // Outer gleaming golden anniversary ring
    const ringGrad = ctx.createLinearGradient(-rad, -rad, rad, rad);
    ringGrad.addColorStop(0, '#fde68a');
    ringGrad.addColorStop(0.5, '#f59e0b');
    ringGrad.addColorStop(1, '#38bdf8');
    ctx.strokeStyle = ringGrad;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, rad, 0, Math.PI * 2);
    ctx.stroke();

    // Inner deep aerospace disc
    const discGrad = ctx.createRadialGradient(0, -rad * 0.25, 4, 0, 0, rad - 4);
    discGrad.addColorStop(0, '#1e3a6e');
    discGrad.addColorStop(1, '#091529');
    ctx.fillStyle = discGrad;
    ctx.beginPath();
    ctx.arc(0, 0, rad - 4, 0, Math.PI * 2);
    ctx.fill();

    // 3 sweeping aerobatic smoke ribbons inside emblem (red, gold, cyan)
    const ribbonSpecs = [
      { col: '#fb7185', dy: 12, w: 6 },
      { col: '#fbbf24', dy: 4, w: 5.5 },
      { col: '#38bdf8', dy: -4, w: 6 },
    ];
    ribbonSpecs.forEach((rb) => {
      ctx.strokeStyle = rb.col;
      ctx.lineWidth = rb.w;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-rad * 0.68, rad * 0.42 + rb.dy);
      ctx.quadraticCurveTo(-rad * 0.05, rad * 0.14 + rb.dy, rad * 0.46, -rad * 0.42 + rb.dy);
      ctx.stroke();
    });

    // Crisp white stealth delta-wing fighter silhouette slicing upward-right
    ctx.save();
    ctx.translate(rad * 0.26, -rad * 0.24);
    ctx.rotate(-0.78);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -34);     // nose
    ctx.lineTo(8, -10);     // canard right
    ctx.lineTo(30, 14);     // right delta wingtip
    ctx.lineTo(10, 18);     // right tail root
    ctx.lineTo(14, 28);     // right tail tip
    ctx.lineTo(0, 22);      // center exhaust
    ctx.lineTo(-14, 28);    // left tail tip
    ctx.lineTo(-10, 18);    // left tail root
    ctx.lineTo(-30, 14);    // left delta wingtip
    ctx.lineTo(-8, -10);    // canard left
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  function loadPosterImage(url) {
    return new Promise((resolve) => {
      if (!url) { resolve(null); return; }
      const img = new Image();
      img.crossOrigin = 'anonymous';
      let done = false;
      const finish = (res) => { if (!done) { done = true; resolve(res); } };
      const timer = setTimeout(() => finish(null), 2200);
      img.onload = () => { clearTimeout(timer); finish(img); };
      img.onerror = () => { clearTimeout(timer); finish(null); };
      img.src = url;
    });
  }

  async function exportAirshowPoster(triggerBtn) {
    autoFsCountdown = 0;
    const origBtnText = triggerBtn ? triggerBtn.textContent : '';
    if (triggerBtn) triggerBtn.textContent = '生成海报中...';

    // Ensure latest Toy host profile & preload Bilibili avatar BEFORE rendering/copying WebGL frame!
    if ((!biliProfile || !biliProfile.name) && LB && LB.resolveToyHostProfile) {
      const hostProf = await LB.resolveToyHostProfile().catch(() => null);
      if (hostProf && hostProf.name) {
        biliProfile = hostProf;
        syncBiliProfileUI();
      }
    }
    const [avatarImg, officialLogoImg] = await Promise.all([
      loadPosterImage(biliProfile && biliProfile.avatarUrl),
      loadPosterImage('./assets/airshow-logo.png'),
    ]);

    // Render live 3D frame synchronously right before drawImage so WebGL buffer is never cleared!
    renderer.render(scene, camera);

    const W = 1080;
    const H = 1520;
    const out = document.createElement('canvas');
    out.width = W;
    out.height = H;
    const ctx = out.getContext('2d');

    // 1. Deep Aerospace Navy Poster Backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0.0, '#071122');
    bg.addColorStop(0.45, '#0e1f3a');
    bg.addColorStop(1.0, '#081224');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle sunlit radial accent behind top emblem
    const glow = ctx.createRadialGradient(180, 125, 10, 180, 125, 360);
    glow.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
    glow.addColorStop(0.5, 'rgba(245, 158, 11, 0.08)');
    glow.addColorStop(1, 'rgba(7, 17, 34, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, 420);

    // 2. Official Zhuhai Airshow (中国航展) Logo Header
    if (officialLogoImg) {
      const lx = 134; const ly = 128; const lr = 74;
      ctx.save();
      const ringGrad = ctx.createLinearGradient(lx - lr, ly - lr, lx + lr, ly + lr);
      ringGrad.addColorStop(0, '#fde68a');
      ringGrad.addColorStop(0.5, '#f59e0b');
      ringGrad.addColorStop(1, '#38bdf8');
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(lx, ly, lr, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = ringGrad;
      ctx.lineWidth = 4.5;
      ctx.stroke();
      const padLogo = 8;
      ctx.drawImage(officialLogoImg, lx - lr + padLogo, ly - lr + padLogo, (lr - padLogo) * 2, (lr - padLogo) * 2);
      ctx.restore();
    } else {
      drawAirshowEmblem(ctx, 134, 128, 72);
    }

    ctx.fillStyle = '#38bdf8';
    ctx.font = '700 22px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.fillText('AIRSHOW CHINA 2026 · 30TH', 236, 94);

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 58px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.fillText('2026 珠海航展', 234, 160);

    ctx.fillStyle = '#fbbf24';
    ctx.font = '600 22px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.fillText('第十六届中国国际航空航天博览会 · 官方纪念战报', 236, 198);

    // Top-Right Bilibili Pilot Identity Badge (Circular B站 Avatar + B站 Nickname!)
    if (biliProfile && (biliProfile.name || biliProfile.avatarUrl)) {
      const pilotName = biliProfile.name || 'B站飞行员';
      ctx.font = '700 24px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      const nameW = Math.min(200, ctx.measureText(pilotName).width);
      const pillW = Math.max(190, nameW + 104);
      const pillH = 76;
      const pillX = W - 54 - pillW;
      const pillY = 86;

      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      roundRectPath(ctx, pillX, pillY, pillW, pillH, 38);
      ctx.fill();
      ctx.strokeStyle = 'rgba(251, 114, 153, 0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();

      const avCx = pillX + 40;
      const avCy = pillY + pillH * 0.5;
      const avR = 28;
      ctx.save();
      ctx.beginPath();
      ctx.arc(avCx, avCy, avR, 0, Math.PI * 2);
      ctx.clip();
      if (avatarImg) {
        ctx.drawImage(avatarImg, avCx - avR, avCy - avR, avR * 2, avR * 2);
      } else {
        const avGrad = ctx.createLinearGradient(avCx - avR, avCy - avR, avCx + avR, avCy + avR);
        avGrad.addColorStop(0, '#fb7299');
        avGrad.addColorStop(1, '#ff9ab5');
        ctx.fillStyle = avGrad;
        ctx.fillRect(avCx - avR, avCy - avR, avR * 2, avR * 2);
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 26px -apple-system, BlinkMacSystemFont, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(pilotName.slice(0, 1).toUpperCase(), avCx, avCy + 1);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
      }
      ctx.restore();

      ctx.strokeStyle = '#fb7299';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(avCx, avCy, avR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#ff9ab5';
      ctx.font = '600 14px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      ctx.fillText('BILIBILI PILOT', pillX + 80, pillY + 30);

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 22px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      const displayName = pilotName.length > 9 ? `${pilotName.slice(0, 8)}…` : pilotName;
      ctx.fillText(displayName, pillX + 80, pillY + 57);
    }

    // Crisp hairline divider
    const lineGrad = ctx.createLinearGradient(54, 0, W - 54, 0);
    lineGrad.addColorStop(0, 'rgba(56, 189, 248, 0.7)');
    lineGrad.addColorStop(0.5, 'rgba(251, 191, 36, 0.6)');
    lineGrad.addColorStop(1, 'rgba(251, 113, 133, 0.2)');
    ctx.fillStyle = lineGrad;
    ctx.fillRect(54, 224, W - 108, 2);

    // 3. Hero Live 3D Airshow Snapshot Frame (aspect-preserved cover crop)
    const fx = 54; const fy = 248; const fw = W - 108; const fh = 588;
    ctx.save();
    roundRectPath(ctx, fx, fy, fw, fh, 28);
    ctx.clip();
    const srcW = canvas.width || window.innerWidth;
    const srcH = canvas.height || window.innerHeight;
    const srcRatio = srcW / srcH;
    const dstRatio = fw / fh;
    let sx = 0; let sy = 0; let sw = srcW; let sh = srcH;
    if (srcRatio > dstRatio) {
      sw = srcH * dstRatio;
      sx = (srcW - sw) * 0.5;
    } else {
      sh = srcW / dstRatio;
      sy = (srcH - sh) * 0.5;
    }
    ctx.drawImage(canvas, sx, sy, sw, sh, fx, fy, fw, fh);

    // Bottom subtle vignette inside hero photo for crisp aircraft tag legibility
    const photoVig = ctx.createLinearGradient(0, fy + fh - 130, 0, fy + fh);
    photoVig.addColorStop(0, 'rgba(7, 17, 34, 0)');
    photoVig.addColorStop(1, 'rgba(7, 17, 34, 0.78)');
    ctx.fillStyle = photoVig;
    ctx.fillRect(fx, fy + fh - 130, fw, 130);

    const course = getCourseSpec();
    const plane = getPlaneSpec();
    const formStr = formationEnabled ? ' · 三机编队' : '';
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 32px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.fillText(`✈ 执飞机型：${plane.name}（${plane.tag}）${formStr}`, fx + 28, fy + fh - 34);

    ctx.fillStyle = '#fde68a';
    ctx.font = '600 24px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`${course.name}  ${course.starText}`, fx + fw - 28, fy + fh - 36);
    ctx.textAlign = 'left';
    ctx.restore();

    // Subtle glass stroke around hero frame
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 2;
    roundRectPath(ctx, fx, fy, fw, fh, 28);
    ctx.stroke();

    // 4. Aerobatic Flight Trajectory Telemetry Card (Top-Down Path + Altitude Profile!)
    const tx = 54; const ty = 860; const tw = W - 108; const th = 320;
    ctx.fillStyle = 'rgba(13, 27, 50, 0.92)';
    roundRectPath(ctx, tx, ty, tw, th, 24);
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Compute recorded flight path bounds
    let maxAlt = 0;
    let maxDist = 1;
    let minX = -10; let maxX = 10;
    if (flightLog.length > 1) {
      flightLog.forEach((pt) => {
        if (pt.y > maxAlt) maxAlt = pt.y;
        const d = Math.max(0, -pt.z);
        if (d > maxDist) maxDist = d;
        if (pt.x < minX) minX = pt.x;
        if (pt.x > maxX) maxX = pt.x;
      });
    }
    const maxAbsX = Math.max(12, Math.abs(minX), Math.abs(maxX)) * 1.15;
    const altCeiling = Math.max(14, maxAlt * 1.2);

    ctx.fillStyle = '#38bdf8';
    ctx.font = '700 20px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.fillText('FLIGHT TRAJECTORY · 表演航迹记录', tx + 28, ty + 40);
    ctx.fillStyle = 'rgba(226, 232, 240, 0.78)';
    ctx.font = '500 18px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`最高高度 ${(maxAlt * 7.5).toFixed(0)} m  ·  总航程 ${maxDist.toFixed(1)} m`, tx + tw - 28, ty + 40);
    ctx.textAlign = 'left';

    // Left Sub-Plot: Top-Down X-Z Aerobatic Ribbon Path
    const p1x = tx + 28; const p1y = ty + 62; const p1w = 540; const p1h = 226;
    ctx.fillStyle = 'rgba(7, 17, 34, 0.65)';
    roundRectPath(ctx, p1x, p1y, p1w, p1h, 16);
    ctx.fill();

    // Blueprint grid & dashed runway centerline
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    for (let g = 1; g < 4; g += 1) {
      const gy = p1y + (p1h / 4) * g;
      ctx.beginPath(); ctx.moveTo(p1x + 12, gy); ctx.lineTo(p1x + p1w - 12, gy); ctx.stroke();
    }
    ctx.save();
    ctx.setLineDash([8, 8]);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.beginPath();
    ctx.moveTo(p1x + 24, p1y + p1h * 0.5);
    ctx.lineTo(p1x + p1w - 24, p1y + p1h * 0.5);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = 'rgba(148, 163, 184, 0.75)';
    ctx.font = '500 14px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.fillText('俯视航迹 (TOP-DOWN)', p1x + 16, p1y + 24);

    if (flightLog.length > 2) {
      const mapTopX = (pt) => p1x + 28 + (Math.max(0, -pt.z) / maxDist) * (p1w - 56);
      const mapTopY = (pt) => p1y + p1h * 0.5 + (pt.x / maxAbsX) * (p1h * 0.4);

      // Draw tri-color parallel smoke ribbon along the actual recorded path!
      const triColors = [
        { col: 'rgba(251, 113, 133, 0.92)', off: -5 },
        { col: 'rgba(251, 191, 36, 0.95)', off: 0 },
        { col: 'rgba(56, 189, 248, 0.92)', off: 5 },
      ];
      triColors.forEach((tc) => {
        ctx.strokeStyle = tc.col;
        ctx.lineWidth = 4.2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        for (let i = 0; i < flightLog.length; i += 2) {
          const px = mapTopX(flightLog[i]);
          const py = mapTopY(flightLog[i]) + tc.off;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      });

      // Start & End markers
      const st = flightLog[0];
      const ed = flightLog[flightLog.length - 1];
      ctx.fillStyle = '#10b981';
      ctx.beginPath(); ctx.arc(mapTopX(st), mapTopY(st), 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(mapTopX(ed), mapTopY(ed), 7, 0, Math.PI * 2); ctx.fill();
    }

    // Right Sub-Plot: Altitude Profile (Y vs Distance)
    const p2x = p1x + p1w + 18; const p2y = p1y; const p2w = tw - 56 - p1w - 18; const p2h = p1h;
    ctx.fillStyle = 'rgba(7, 17, 34, 0.65)';
    roundRectPath(ctx, p2x, p2y, p2w, p2h, 16);
    ctx.fill();

    ctx.fillStyle = 'rgba(148, 163, 184, 0.75)';
    ctx.font = '500 14px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.fillText('高度剖面 (ALTITUDE)', p2x + 16, p2y + 24);

    if (flightLog.length > 2) {
      const mapAltX = (pt) => p2x + 20 + (Math.max(0, -pt.z) / maxDist) * (p2w - 40);
      const mapAltY = (pt) => p2y + p2h - 22 - (Math.max(0, pt.y) / altCeiling) * (p2h - 58);

      // Area fill under altitude curve
      const areaGrad = ctx.createLinearGradient(0, p2y + 30, 0, p2y + p2h - 20);
      areaGrad.addColorStop(0, 'rgba(56, 189, 248, 0.36)');
      areaGrad.addColorStop(1, 'rgba(56, 189, 248, 0.02)');
      ctx.fillStyle = areaGrad;
      ctx.beginPath();
      ctx.moveTo(mapAltX(flightLog[0]), p2y + p2h - 22);
      for (let i = 0; i < flightLog.length; i += 2) {
        ctx.lineTo(mapAltX(flightLog[i]), mapAltY(flightLog[i]));
      }
      ctx.lineTo(mapAltX(flightLog[flightLog.length - 1]), p2y + p2h - 22);
      ctx.closePath();
      ctx.fill();

      // Crisp altitude line
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      for (let i = 0; i < flightLog.length; i += 2) {
        const ax = mapAltX(flightLog[i]);
        const ay = mapAltY(flightLog[i]);
        if (i === 0) ctx.moveTo(ax, ay);
        else ctx.lineTo(ax, ay);
      }
      ctx.stroke();
    }

    // 5. Official Pilot Rank, Score & Stunt Badges Footer Card
    const sxCard = 54; const syCard = 1204; const swCard = W - 108; const shCard = 232;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    roundRectPath(ctx, sxCard, syCard, swCard, shCard, 24);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const rankText = finaleRank ? finaleRank.textContent : '珠海航展飞行员';
    ctx.fillStyle = '#38bdf8';
    ctx.font = '600 18px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.fillText('PILOT RATING · 飞行员评定', sxCard + 30, syCard + 44);

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 46px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.fillText(rankText, sxCard + 30, syCard + 104);

    // Draw earned stunt badges as sleek pills
    let bx = sxCard + 30;
    const by = syCard + 148;
    const badgesToDraw = earnedStunts.length ? earnedStunts.slice(0, 4) : ['珠海航展纪念'];
    ctx.font = '600 19px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    badgesToDraw.forEach((b) => {
      const label = `✦ ${b}`;
      const bw = ctx.measureText(label).width + 28;
      if (bx + bw < sxCard + 540) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
        roundRectPath(ctx, bx, by, bw, 38, 19);
        ctx.fill();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = '#e0f2fe';
        ctx.fillText(label, bx + 14, by + 26);
        bx += bw + 10;
      }
    });

    // Right KPI Metrics (Score, Hoops, Smoke)
    const kpiX = sxCard + 570;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.beginPath();
    ctx.moveTo(kpiX - 24, syCard + 32);
    ctx.lineTo(kpiX - 24, syCard + shCard - 32);
    ctx.stroke();

    ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
    ctx.font = '600 18px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.fillText('表演总分', kpiX, syCard + 48);
    ctx.fillStyle = '#fbbf24';
    ctx.font = '800 58px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(String(showScore), kpiX, syCard + 112);

    ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
    ctx.font = '600 17px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.fillText('空中穿环', kpiX, syCard + 158);
    ctx.fillText('彩烟时长', kpiX + 185, syCard + 158);

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 32px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(`${hoopsPassed} / ${hoops.length}`, kpiX, syCard + 198);
    ctx.fillText(`${smokeSeconds.toFixed(1)} s`, kpiX + 148, syCard + 198);

    // Stylized Airshow 2026 Viral Challenge QR Block (bottom-right of score card)
    const qrSize = 96;
    const qrX = sxCard + swCard - qrSize - 26;
    const qrY = syCard + 48;
    ctx.fillStyle = '#ffffff';
    roundRectPath(ctx, qrX - 8, qrY - 8, qrSize + 16, qrSize + 16, 12);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    const cell = qrSize / 12;
    const drawFinder = (fx0, fy0) => {
      ctx.fillRect(qrX + fx0 * cell, qrY + fy0 * cell, cell * 3, cell * 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(qrX + (fx0 + 0.6) * cell, qrY + (fy0 + 0.6) * cell, cell * 1.8, cell * 1.8);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(qrX + (fx0 + 1.05) * cell, qrY + (fy0 + 1.05) * cell, cell * 0.9, cell * 0.9);
    };
    drawFinder(0, 0);
    drawFinder(9, 0);
    drawFinder(0, 9);
    for (let r = 0; r < 12; r += 1) {
      for (let c0 = 0; c0 < 12; c0 += 1) {
        if ((r < 4 && c0 < 4) || (r < 4 && c0 > 7) || (r > 7 && c0 < 4)) continue;
        if (((r * 7 + c0 * 13 + showScore) % 3) === 0) {
          ctx.fillRect(qrX + c0 * cell, qrY + r * cell, cell * 0.88, cell * 0.88);
        }
      }
    }
    ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
    ctx.font = '600 14px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('扫码挑战我的纪录', qrX + qrSize * 0.5, qrY + qrSize + 30);
    ctx.textAlign = 'left';

    // Bottom Micro-Footer
    ctx.fillStyle = 'rgba(148, 163, 184, 0.65)';
    ctx.font = '500 16px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('AIRSHOW CHINA 2026 · ZHUHAI JINWAN AIRPORT (ZGSD) · GESTURE AEROBATIC EXPERIENCE', W * 0.5, H - 30);
    ctx.textAlign = 'left';

    latestPosterDataUrl = out.toDataURL('image/png');
    latestPosterFilename = `zhuhai-airshow-2026-${plane.id}-${showScore}.png`;

    // Show interactive poster preview modal so user can admire & save immediately!
    if (posterModal && posterPreviewImg) {
      posterPreviewImg.src = latestPosterDataUrl;
      posterModal.hidden = false;
    } else {
      const link = document.createElement('a');
      link.download = latestPosterFilename;
      link.href = latestPosterDataUrl;
      link.click();
    }

    if (triggerBtn) {
      triggerBtn.textContent = '✓ 海报已生成';
      setTimeout(() => { triggerBtn.textContent = origBtnText || '抓拍纪念海报'; }, 1600);
    }
  }

  if (btnSnapshot) btnSnapshot.addEventListener('click', () => exportAirshowPoster(btnSnapshot));
  if (btnSnapshotCard) btnSnapshotCard.addEventListener('click', () => exportAirshowPoster(btnSnapshotCard));
  if (btnPosterDownload) {
    btnPosterDownload.addEventListener('click', async () => {
      if (!latestPosterDataUrl) return;
      if (window.toy && typeof window.toy.saveImageToAlbum === 'function') {
        try {
          const ok = typeof window.toy.isSupport === 'function'
            ? await window.toy.isSupport('saveImageToAlbum').catch(() => false)
            : false;
          if (ok) {
            await window.toy.saveImageToAlbum({
              base64Data: latestPosterDataUrl,
              hintMsg: '保存 2026 珠海航展纪念海报到手机相册',
            });
            showStuntToast('✓ 海报已保存到手机相册');
            return;
          }
        } catch (_) {}
      }
      const link = document.createElement('a');
      link.download = latestPosterFilename;
      link.href = latestPosterDataUrl;
      link.click();
    });
  }
  if (btnPosterClose && posterModal) {
    btnPosterClose.addEventListener('click', () => { posterModal.hidden = true; });
    posterModal.addEventListener('click', (e) => {
      if (e.target === posterModal) posterModal.hidden = true;
    });
  }

  // --- Airshow Spotter / Photography & Video Simulator ---
  let spotterCapMode = 'photo'; // 'photo' | 'video'
  let spotterRoutineIdx = 0;
  let spotterElapsed = 0;
  let spotterFov = 28;
  let spotterFocalMm = 135;
  let spotterYaw = 0.24;
  let spotterPitch = 0.14;
  let spotterTargetYaw = 0.24;
  let spotterTargetPitch = 0.14;
  let spotterAfLocked = false;
  let spotterRecording = false;
  let spotterRecorder = null;
  let spotterRecChunks = [];
  let spotterRecStart = 0;
  let spotterVideoUrl = '';
  let spotterVideoExt = 'webm';
  let spotterShotCount = 0;
  let spotterClenchOpenTime = 0;
  let spotterClenchCooldown = 0;
  let spotterLogoImg = null;
  const spotterCamPos = new THREE.Vector3(15.5, 2.35, -92);
  const spotterTmpProj = new THREE.Vector3();

  loadPosterImage('./assets/airshow-logo.png').then((img) => { spotterLogoImg = img; }).catch(() => {});

  function updateSpotterUiLabels() {
    const routines = window.AirshowSpotter ? window.AirshowSpotter.ROUTINES : [];
    const cur = routines[spotterRoutineIdx] || { name: '低空高速通场跃升' };
    if (spotterRoutineLabel) {
      spotterRoutineLabel.textContent = `表演科目 · ${cur.name}`;
    }
    if (vfExif) {
      const shutterStr = spotterCapMode === 'video' ? '1/60s · 30FPS' : '1/2000s · F2.8';
      vfExif.textContent = `${spotterFocalMm}mm · ${shutterStr} · ISO 100 · ${getPlaneSpec().name}`;
    }
    if (vfGestureHint) {
      if (tracker.active) {
        vfGestureHint.textContent = spotterCapMode === 'photo'
          ? '移动手掌追踪战机 · 快速合拢握拳拍照'
          : (spotterRecording ? '录像中 · 再次快速合拢握拳停止录像' : '移动手掌追踪战机 · 快速合拢握拳开始录像');
      } else {
        vfGestureHint.textContent = spotterCapMode === 'photo'
          ? '移动鼠标追踪战机 · 按空格或点快门拍照（滚轮变焦）'
          : (spotterRecording ? '录像中 · 按空格或点停止键保存录像' : '移动鼠标追踪战机 · 按空格或点红键开始录像');
      }
    }
    if (btnCapPhoto) btnCapPhoto.classList.toggle('active', spotterCapMode === 'photo');
    if (btnCapVideo) btnCapVideo.classList.toggle('active', spotterCapMode === 'video');
    if (btnSpotterShutter) {
      btnSpotterShutter.classList.toggle('video-mode', spotterCapMode === 'video');
      btnSpotterShutter.classList.toggle('recording', spotterRecording);
    }
    if (spotterRecDot) spotterRecDot.hidden = !spotterRecording;
    if (spotterRecTime) spotterRecTime.hidden = !spotterRecording;
  }

  function enterSpotterMode() {
    if (!window.AirshowSpotter) return;
    if (phase === 'tutorial') exitTutorial();
    phase = 'spotter';
    spotterElapsed = 0.8;
    spotterYaw = 0.52;
    spotterPitch = 0.22;
    spotterTargetYaw = 0.52;
    spotterTargetPitch = 0.22;
    spotterClenchOpenTime = 0;
    spotterClenchCooldown = 0;

    hudReady.hidden = true;
    if (specCard) specCard.hidden = true;
    if (takeoffCue) takeoffCue.hidden = true;
    hudLaunching.hidden = true;
    hudReplay.hidden = true;
    hudFlight.hidden = true;
    finaleCard.hidden = true;
    finaleCard.classList.remove('celebrating', 'is-crash');
    clearCelebrationParticles();
    if (replayDock) replayDock.hidden = true;
    tutorialDock.hidden = true;
    attitudeHud.hidden = true;
    hoopDirWrap.hidden = true;
    if (edgeGateGuide) edgeGateGuide.hidden = true;
    bottomDock.hidden = true;
    hoopsGroup.visible = false;
    previewGroup.visible = false;
    pullLine.visible = false;
    ghostHand3D.setVisible(false);
    playerHand3D.setVisible(false);
    clearRibbons();

    if (hudSpotter) hudSpotter.hidden = false;
    if (spotterViewfinder) spotterViewfinder.hidden = false;
    if (spotterDock) spotterDock.hidden = false;
    if (btnSpotterMode) btnSpotterMode.classList.add('spotter-active');
    if (spotterModeLabel) spotterModeLabel.textContent = '退出抓拍';

    // Snap camera immediately to grandstand tripod position
    camera.position.copy(spotterCamPos);
    camera.fov = spotterFov;
    camera.updateProjectionMatrix();
    replayCamHardCut = true;
    updateSpotterUiLabels();
  }

  function exitSpotterMode() {
    if (spotterRecording) stopSpotterRecording(true);
    resetToLaunch();
  }

  function captureSpotterPhoto() {
    if (phase !== 'spotter') return;
    if (sound && sound.playCameraShutter) sound.playCameraShutter();

    // Crisp DSLR shutter flash
    if (shutterFlash) {
      shutterFlash.classList.remove('flash');
      void shutterFlash.offsetWidth;
      shutterFlash.classList.add('flash');
    }

    // Synchronous render + 1280x720 photo print with subtle EXIF & official Airshow emblem
    renderer.render(scene, camera);
    const out = document.createElement('canvas');
    const W = 1280;
    const H = 720;
    out.width = W;
    out.height = H;
    const ctx = out.getContext('2d');
    const srcW = canvas.width || 1280;
    const srcH = canvas.height || 720;
    const srcAspect = srcW / Math.max(1, srcH);
    const dstAspect = W / H;
    let sx = 0, sy = 0, sw = srcW, sh = srcH;
    if (srcAspect > dstAspect) {
      sw = srcH * dstAspect;
      sx = (srcW - sw) * 0.5;
    } else {
      sh = srcW / dstAspect;
      sy = (srcH - sh) * 0.5;
    }
    ctx.drawImage(canvas, sx, sy, sw, sh, 0, 0, W, H);

    // Subtle dark gradient footer for EXIF & official Zhuhai Airshow branding
    const grad = ctx.createLinearGradient(0, H - 96, 0, H);
    grad.addColorStop(0, 'rgba(5, 11, 22, 0)');
    grad.addColorStop(1, 'rgba(5, 11, 22, 0.78)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, H - 96, W, 96);

    // Official Zhuhai Airshow emblem disc on bottom-left
    if (spotterLogoImg) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(46, H - 40, 22, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(255, 214, 102, 0.9)';
      ctx.stroke();
      ctx.clip();
      ctx.drawImage(spotterLogoImg, 25, H - 61, 42, 42);
      ctx.restore();
    }

    const plane = getPlaneSpec();
    const routine = (window.AirshowSpotter && window.AirshowSpotter.ROUTINES[spotterRoutineIdx]) || { name: '航展特技表演' };
    const grade = spotterAfLocked ? 'S · 焦点锁定' : 'A · 航展抓拍';
    ctx.fillStyle = '#f8fbff';
    ctx.font = '700 20px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.fillText(`2026 珠海航展 · ${plane.name} · ${routine.name}`, 82, H - 44);
    ctx.fillStyle = 'rgba(200, 222, 248, 0.85)';
    ctx.font = '500 14px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(`${spotterFocalMm}mm  1/2000s  F2.8  ISO 100  ·  AIRSHOW CHINA 2026`, 82, H - 20);

    ctx.textAlign = 'right';
    ctx.fillStyle = spotterAfLocked ? '#34d399' : '#fbbf24';
    ctx.font = '700 18px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.fillText(grade, W - 28, H - 34);
    ctx.textAlign = 'left';

    const dataUrl = out.toDataURL('image/png');
    spotterShotCount += 1;
    const filename = `zhuhai-spotter-${plane.id}-${spotterFocalMm}mm-${spotterShotCount}.png`;

    // Add thumbnail to filmstrip (keep latest 6 shots)
    if (spotterFilmstrip) {
      spotterFilmstrip.hidden = false;
      const thumb = document.createElement('button');
      thumb.type = 'button';
      thumb.className = 'spotter-thumb';
      thumb.title = '点击查看大图并保存';
      thumb.innerHTML = `<img src="${dataUrl}" alt="抓拍"><span class="spotter-thumb-grade">${spotterAfLocked ? 'S' : 'A'}</span>`;
      thumb.addEventListener('click', () => {
        latestPosterDataUrl = dataUrl;
        latestPosterFilename = filename;
        if (posterModal && posterPreviewImg) {
          posterPreviewImg.src = dataUrl;
          posterModal.hidden = false;
        }
      });
      spotterFilmstrip.appendChild(thumb);
      while (spotterFilmstrip.children.length > 6) {
        spotterFilmstrip.removeChild(spotterFilmstrip.firstChild);
      }
    }

    showStuntToast(spotterAfLocked ? `📸 焦点锁定！${plane.name} 抓拍成功 (S)` : `📸 抓拍成功 · ${spotterFocalMm}mm`);
  }

  function startSpotterRecording() {
    if (spotterRecording) return;
    if (!canvas.captureStream || typeof window.MediaRecorder === 'undefined') {
      showStuntToast('当前浏览器不支持录像，已自动切换拍照');
      spotterCapMode = 'photo';
      updateSpotterUiLabels();
      return;
    }
    try {
      const stream = canvas.captureStream(30);
      const mimeCandidates = [
        'video/webm;codecs=vp9',
        'video/webm;codecs=vp8',
        'video/webm',
        'video/mp4',
      ];
      let chosenMime = '';
      for (let i = 0; i < mimeCandidates.length; i += 1) {
        if (window.MediaRecorder.isTypeSupported && window.MediaRecorder.isTypeSupported(mimeCandidates[i])) {
          chosenMime = mimeCandidates[i];
          break;
        }
      }
      spotterRecChunks = [];
      spotterRecorder = chosenMime
        ? new window.MediaRecorder(stream, { mimeType: chosenMime, videoBitsPerSecond: 4500000 })
        : new window.MediaRecorder(stream);
      spotterRecorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) spotterRecChunks.push(ev.data);
      };
      spotterRecorder.onstop = () => {
        const silentCancel = Boolean(spotterRecorder && spotterRecorder._silentCancel);
        const blobType = chosenMime || (spotterRecorder && spotterRecorder.mimeType) || 'video/webm';
        spotterVideoExt = blobType.indexOf('mp4') !== -1 ? 'mp4' : 'webm';
        if (!silentCancel && spotterRecChunks.length > 0) {
          const blob = new Blob(spotterRecChunks, { type: blobType });
          if (spotterVideoUrl) URL.revokeObjectURL(spotterVideoUrl);
          spotterVideoUrl = URL.createObjectURL(blob);
          if (videoModal && videoPreviewEl) {
            videoPreviewEl.src = spotterVideoUrl;
            videoModal.hidden = false;
            videoPreviewEl.play().catch(() => {});
          }
        }
        spotterRecChunks = [];
        spotterRecorder = null;
      };
      spotterRecorder.start(200);
      spotterRecording = true;
      spotterRecStart = performance.now();
      if (sound && sound.playCameraShutter) sound.playCameraShutter();
      updateSpotterUiLabels();
      showStuntToast('🎥 开始录像 · 再次快速合拢手掌结束');
    } catch (_) {
      showStuntToast('录像启动失败，请重试或切换拍照');
    }
  }

  function stopSpotterRecording(silentCancel) {
    if (!spotterRecording) return;
    spotterRecording = false;
    if (spotterRecorder && spotterRecorder.state !== 'inactive') {
      spotterRecorder._silentCancel = Boolean(silentCancel);
      try { spotterRecorder.stop(); } catch (_) {}
    }
    updateSpotterUiLabels();
    if (!silentCancel) showStuntToast('🎥 录像已完成 · 正在生成预览');
  }

  function triggerSpotterShutter() {
    if (phase !== 'spotter') return;
    if (spotterCapMode === 'photo') {
      captureSpotterPhoto();
    } else if (spotterRecording) {
      stopSpotterRecording(false);
    } else {
      startSpotterRecording();
    }
  }

  if (btnSpotterMode) {
    btnSpotterMode.addEventListener('click', () => {
      if (phase === 'spotter') exitSpotterMode();
      else enterSpotterMode();
    });
  }
  if (btnSpotterExit) btnSpotterExit.addEventListener('click', exitSpotterMode);
  if (btnCapPhoto) {
    btnCapPhoto.addEventListener('click', () => {
      if (spotterRecording) stopSpotterRecording(false);
      spotterCapMode = 'photo';
      updateSpotterUiLabels();
    });
  }
  if (btnCapVideo) {
    btnCapVideo.addEventListener('click', () => {
      spotterCapMode = 'video';
      updateSpotterUiLabels();
    });
  }
  if (spotterZoomBar) {
    spotterZoomBar.addEventListener('click', (e) => {
      const btn = e.target.closest('.spotter-seg-btn');
      if (!btn) return;
      const fov = Number(btn.dataset.fov);
      const mm = parseInt(btn.dataset.mm, 10);
      if (fov > 5 && fov < 90) {
        spotterFov = fov;
        spotterFocalMm = Number.isFinite(mm) ? mm : Math.round(3800 / fov);
        spotterZoomBar.querySelectorAll('.spotter-seg-btn').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
        updateSpotterUiLabels();
      }
    });
  }
  if (btnSpotterShutter) btnSpotterShutter.addEventListener('click', triggerSpotterShutter);
  if (btnSpotterRoutine) {
    btnSpotterRoutine.addEventListener('click', () => {
      if (!window.AirshowSpotter) return;
      spotterRoutineIdx = (spotterRoutineIdx + 1) % window.AirshowSpotter.ROUTINES.length;
      spotterElapsed = 0.5;
      clearRibbons();
      updateSpotterUiLabels();
    });
  }
  if (btnVideoClose && videoModal) {
    btnVideoClose.addEventListener('click', () => {
      videoModal.hidden = true;
      if (videoPreviewEl) videoPreviewEl.pause();
    });
    videoModal.addEventListener('click', (e) => {
      if (e.target === videoModal) {
        videoModal.hidden = true;
        if (videoPreviewEl) videoPreviewEl.pause();
      }
    });
  }
  if (btnVideoDownload) {
    btnVideoDownload.addEventListener('click', () => {
      if (!spotterVideoUrl) return;
      const a = document.createElement('a');
      a.href = spotterVideoUrl;
      a.download = `zhuhai-airshow-2026-${getPlaneSpec().id}-video.${spotterVideoExt}`;
      a.click();
    });
  }
  window.addEventListener('wheel', (e) => {
    if (phase !== 'spotter') return;
    if ((videoModal && !videoModal.hidden) || (posterModal && !posterModal.hidden)) return;
    spotterFov = Math.max(12, Math.min(54, spotterFov + Math.sign(e.deltaY) * 2.5));
    spotterFocalMm = Math.round(3800 / spotterFov);
    updateSpotterUiLabels();
  }, { passive: true });

  // --- Pointer / Keyboard Controls ---
  canvas.addEventListener('pointerdown', (e) => {
    if (e.target !== canvas) return;
    steer.pointerDown = true;
    if (phase === 'ready') {
      startTakeoffRoll();
    }
  });

  window.addEventListener('pointermove', (e) => {
    const nx = e.clientX / window.innerWidth;
    const ny = e.clientY / window.innerHeight;
    if (phase === 'spotter' && !tracker.active) {
      const sens = getFlightSensScale();
      spotterTargetYaw = 0.52 + (0.5 - nx) * 2.45 * sens;
      spotterTargetPitch = Math.max(-0.08, Math.min(0.95, 0.24 + (0.52 - ny) * 1.15 * sens));
    } else if ((phase === 'tutorial' || phase === 'takeoff' || phase === 'climbing' || phase === 'flying') && !tracker.active) {
      const sens = getFlightSensScale();
      steer.bank = Math.max(-1, Math.min(1, (nx - 0.5) * 2.4 * sens));
      steer.pitch = Math.max(-1, Math.min(1, (0.52 - ny) * 2.3 * sens));
    }
  });

  window.addEventListener('pointerup', () => {
    steer.pointerDown = false;
  });

  window.addEventListener('pointercancel', () => {
    steer.pointerDown = false;
  });

  // Touch Events fallback for legacy iOS 12 / older Android WebViews without PointerEvent
  if (!window.PointerEvent) {
    canvas.addEventListener('touchstart', (e) => {
      if (e.target !== canvas) return;
      steer.pointerDown = true;
      if (phase === 'ready') startTakeoffRoll();
    }, { passive: true });
    window.addEventListener('touchmove', (e) => {
      if (!e.touches || !e.touches.length) return;
      const t = e.touches[0];
      const nx = t.clientX / window.innerWidth;
      const ny = t.clientY / window.innerHeight;
      if ((phase === 'tutorial' || phase === 'takeoff' || phase === 'climbing' || phase === 'flying') && !tracker.active) {
        const sens = getFlightSensScale();
        steer.bank = Math.max(-1, Math.min(1, (nx - 0.5) * 2.4 * sens));
        steer.pitch = Math.max(-1, Math.min(1, (0.52 - ny) * 2.3 * sens));
      }
    }, { passive: true });
    window.addEventListener('touchend', () => { steer.pointerDown = false; }, { passive: true });
    window.addEventListener('touchcancel', () => { steer.pointerDown = false; }, { passive: true });
  }

  if (hudReplay) {
    hudReplay.style.cursor = 'pointer';
    hudReplay.style.pointerEvents = 'auto';
    hudReplay.title = '点击切换镜头预设 (C / 1-5)';
    hudReplay.addEventListener('click', () => {
      if (phase === 'finale') cycleReplayPreset();
    });
  }
  btnReplay.addEventListener('click', resetToLaunch);
  if (takeoffCue) {
    takeoffCue.addEventListener('click', () => {
      if (phase === 'ready') startTakeoffRoll();
    });
  }
  if (btnToggleCard && btnShowCard && replayDock) {
    btnToggleCard.addEventListener('click', () => {
      autoFsCountdown = 0;
      if (btnToggleCardLabel) btnToggleCardLabel.textContent = '全屏欣赏表演';
      finaleCard.hidden = true;
    finaleCard.classList.remove('celebrating', 'is-crash');
    clearCelebrationParticles();
      replayDock.hidden = false;
    });
    btnShowCard.addEventListener('click', () => {
      autoFsCountdown = 0;
      if (btnToggleCardLabel) btnToggleCardLabel.textContent = '全屏欣赏表演';
      finaleCard.hidden = false;
      replayDock.hidden = true;
    });
  }

  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyW' || e.code === 'ArrowUp') {
      steer.keyBoost = true;
      if (phase === 'ready') startTakeoffRoll();
    } else if (e.code === 'Space') {
      e.preventDefault();
      if (phase === 'tutorial') {
        exitTutorial();
      } else if (phase === 'ready') {
        steer.keyBoost = true;
        startTakeoffRoll();
      } else if (phase === 'flying') {
        steer.spaceDown = true;
      } else if (phase === 'spotter') {
        triggerSpotterShutter();
      } else if (phase === 'finale') {
        resetToLaunch();
      }
    } else if (e.code === 'KeyR' && phase === 'spotter' && btnSpotterRoutine) {
      btnSpotterRoutine.click();
    } else if (e.code === 'KeyC' && phase === 'finale') {
      cycleReplayPreset();
    } else if (phase === 'finale' && e.code >= 'Digit1' && e.code <= 'Digit5') {
      const idx = Number(e.code.slice(5)) - 1;
      if (REPLAY_PRESETS[idx]) setReplayPreset(REPLAY_PRESETS[idx].id);
    } else if (e.code === 'Escape' && phase === 'spotter') {
      exitSpotterMode();
    } else if (e.code === 'Escape' && phase === 'tutorial') {
      exitTutorial();
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyW' || e.code === 'ArrowUp') {
      steer.keyBoost = false;
    } else if (e.code === 'Space') {
      steer.spaceDown = false;
      if (phase === 'takeoff') steer.keyBoost = false;
    }
  });

  // --- Hand Tracker ---
  function hitTestButton(btn, px, py) {
    if (!btn || btn.hidden) return false;
    const r = btn.getBoundingClientRect();
    return px >= r.left - 10 && px <= r.right + 10 && py >= r.top - 10 && py <= r.bottom + 10;
  }

  // Universal Index-Thumb Pinch-to-Click across ALL visible UI buttons & open modals!
  let lastHandHoveredBtn = null;
  function checkHandUi(px, py, justPinched) {
    // Prioritize topmost open modal if any modal is visible
    const modals = [unlockModal, videoModal, posterModal, leaderboardModal, welcomeModal, calModal];
    let scope = null;
    for (let i = 0; i < modals.length; i += 1) {
      if (modals[i] && !modals[i].hidden) {
        scope = modals[i];
        break;
      }
    }
    const candidates = Array.from((scope || document).querySelectorAll('button, .replay-banner'));
    let bestBtn = null;
    let bestDist = Infinity;

    for (let i = 0; i < candidates.length; i += 1) {
      const btn = candidates[i];
      if (!btn || btn.hidden || btn.disabled) continue;
      if (btn.offsetParent === null) continue; // hidden via ancestor [hidden] or display:none
      const r = btn.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) continue;
      const pad = 12;
      if (px >= r.left - pad && px <= r.right + pad && py >= r.top - pad && py <= r.bottom + pad) {
        const cx = (r.left + r.right) * 0.5;
        const cy = (r.top + r.bottom) * 0.5;
        const d = Math.hypot(px - cx, py - cy);
        if (d < bestDist) {
          bestDist = d;
          bestBtn = btn;
        }
      }
    }

    if (lastHandHoveredBtn && lastHandHoveredBtn !== bestBtn) {
      lastHandHoveredBtn.classList.remove('hand-hover');
    }
    lastHandHoveredBtn = bestBtn;

    if (bestBtn) {
      bestBtn.classList.add('hand-hover');
      if (justPinched) {
        bestBtn.click();
      }
      return true;
    }
    return false;
  }

  const tracker = new window.HandTracker({
    video: camVideo,
    previewCanvas: camOverlay,
    onStatus(state, label, detail) {
      btnCamera.dataset.state = state;
      camLabel.textContent = label;
      if (state === 'loading') {
        if (String(label).indexOf('模型') !== -1) {
          showModelLoading('正在加载 AI 手势识别模型…', '首次下载并初始化约需 3–8 秒，请稍候', 28, 94);
        } else {
          showModelLoading('正在启动摄像头…', '请在弹窗中允许访问前置摄像头', 8, 26);
        }
      } else if (state === 'ready') {
        hideModelLoading(true);
      } else {
        hideModelLoading(false);
      }
      if (state === 'error' && detail) {
        showStuntToast(detail);
      }
      camPip.hidden = state !== 'ready';
      btnCalibrate.hidden = state !== 'ready';
      if (state === 'ready') {
        if (takeoffCue) takeoffCue.classList.add('hand-mode');
        if (takeoffCueIcon) takeoffCueIcon.textContent = '✊';
        if (takeoffCueText) takeoffCueText.textContent = '握紧拳头 · 启动 3-2-1 倒计时起飞';
        hintText.textContent = '自由搭配表演科目与 2026 航展真机';
        if (!tracker.cal.calibrated) {
          openCalibration();
        }
      } else {
        closeCalibration();
        if (takeoffCue) takeoffCue.classList.remove('hand-mode', 'clenching');
        if (takeoffCueIcon) takeoffCueIcon.textContent = '🚀';
        if (takeoffCueText) {
          takeoffCueText.textContent = isTouchDevice
            ? '长按屏幕或点此 · 倒计时起飞'
            : '按住 Shift / 空格（或点此）· 倒计时起飞';
        }
        hintText.textContent = '自由搭配表演科目与 2026 航展真机';
        handCursor.hidden = true;
        handLostPill.hidden = true;
        latestHand = null;
        playerHand3D.setVisible(false);
      }
    },
    onHand(hand) {
      latestHand = hand.visible ? hand : null;

      if (!hand.visible) {
        handCursor.hidden = true;
        if (lastHandHoveredBtn) {
          lastHandHoveredBtn.classList.remove('hand-hover');
          lastHandHoveredBtn = null;
        }
        steer.handSmoke = false;
        steer.fistGrip = 0;
        handPrevPinch = false;
        return;
      }

      touchActivity();
      const px = hand.x * window.innerWidth;
      const py = hand.y * window.innerHeight;
      const inFlight = phase === 'takeoff' || phase === 'climbing' || phase === 'flying';
      const anyModalOpen = Boolean(
        (welcomeModal && !welcomeModal.hidden)
        || (leaderboardModal && !leaderboardModal.hidden)
        || (posterModal && !posterModal.hidden)
        || (videoModal && !videoModal.hidden)
        || (unlockModal && !unlockModal.hidden)
      );

      const justPinched = hand.pinching && !handPrevPinch;
      handPrevPinch = hand.pinching;

      if (calState.active) {
        handCursor.hidden = true;
        return;
      }

      if (phase === 'spotter' && !anyModalOpen) {
        const onSpotterUi = checkHandUi(px, py, justPinched);
        handCursor.hidden = !onSpotterUi;
        if (onSpotterUi) {
          handCursor.style.transform = `translate3d(${px}px, ${py}px, 0)`;
          handCursor.classList.toggle('pinching', hand.pinching);
          return;
        }
        // Smooth hand aiming for telephoto camera pan & tilt
        const sens = getFlightSensScale();
        spotterTargetYaw = 0.52 - hand.moveX * 1.35 * sens;
        spotterTargetPitch = Math.max(-0.08, Math.min(0.95, 0.22 + hand.moveY * 0.65 * sens));

        // Fast hand clench (快速合拢) triggers photo shutter or toggles video recording!
        const nowMs = performance.now();
        const grip = hand.fistGrip || 0;
        if (grip < 0.28) {
          spotterClenchOpenTime = nowMs;
        } else if (grip > 0.65 && (nowMs - spotterClenchOpenTime) < 480 && (nowMs - spotterClenchCooldown) > 750) {
          spotterClenchCooldown = nowMs;
          spotterClenchOpenTime = 0;
          triggerSpotterShutter();
        }
        return;
      }

      if ((inFlight || phase === 'tutorial') && !anyModalOpen) {
        const sens = getFlightSensScale();
        steer.bank = Math.max(-1, Math.min(1, hand.moveX * sens));
        steer.pitch = Math.max(-1, Math.min(1, hand.moveY * sens));
        steer.axialRoll = (hand.palmRoll || 0) * sens;
        steer.fistGrip = hand.fistGrip || 0;
        steer.handSmoke = hand.openPalm;
        if (inFlight) {
          handCursor.hidden = true;
          return;
        }
      }

      // Universal Index-Thumb Pinch UI cursor across Ready / Tutorial / Finale / Modals
      const onUi = checkHandUi(px, py, justPinched);
      handCursor.hidden = false;
      handCursor.style.transform = `translate3d(${px}px, ${py}px, 0)`;
      handCursor.classList.toggle('pinching', hand.pinching);

      if (onUi || anyModalOpen || phase === 'tutorial' || hand.pinching) return;

      // Clench fist on the runway to spool up engines and begin takeoff countdown!
      steer.fistGrip = hand.fistGrip || 0;
      if (phase === 'ready' && takeoffCue) {
        takeoffCue.classList.toggle('clenching', hand.fistGrip > 0.18);
      }
      if (phase === 'ready' && hand.fistGrip > 0.34) {
        startTakeoffRoll();
      }
    },
  });

  btnCamera.addEventListener('click', () => {
    if (tracker.active) {
      tracker.stop();
    } else {
      tracker.start().catch(() => {});
    }
  });

  // Draggable & 4:3 Resizable Webcam PiP Window (persisted cleanly in localStorage)
  if (camPip) {
    const PIP_MIN_W = 112;
    const PIP_MAX_W = 360;
    const PIP_ASPECT = 0.75; // 4:3
    let pipState = null;
    try {
      pipState = JSON.parse(safeGetStorage('zhuhai_cam_pip_v1', 'null'));
    } catch (_) {
      pipState = null;
    }

    function applyPipRect(left, top, width) {
      const w = Math.max(PIP_MIN_W, Math.min(PIP_MAX_W, Math.min(window.innerWidth - 20, width)));
      const h = Math.round(w * PIP_ASPECT);
      const maxL = Math.max(8, window.innerWidth - w - 8);
      const maxT = Math.max(8, window.innerHeight - h - 8);
      const l = Math.max(8, Math.min(maxL, left));
      const t = Math.max(8, Math.min(maxT, top));
      camPip.style.left = `${l}px`;
      camPip.style.top = `${t}px`;
      camPip.style.right = 'auto';
      camPip.style.bottom = 'auto';
      camPip.style.width = `${w}px`;
      camPip.style.height = `${h}px`;
      pipState = { left: l, top: t, width: w };
    }

    if (pipState && typeof pipState.left === 'number' && typeof pipState.top === 'number' && typeof pipState.width === 'number') {
      applyPipRect(pipState.left, pipState.top, pipState.width);
    }

    let pipMode = null; // 'drag' | 'resize'
    let pipStartX = 0;
    let pipStartY = 0;
    let pipOrigL = 0;
    let pipOrigT = 0;
    let pipOrigW = 168;

    camPip.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      const r = camPip.getBoundingClientRect();
      pipMode = (e.target === camPipResize) ? 'resize' : 'drag';
      pipStartX = e.clientX;
      pipStartY = e.clientY;
      pipOrigL = r.left;
      pipOrigT = r.top;
      pipOrigW = r.width;
      camPip.classList.add('dragging');
      if (camPip.setPointerCapture) {
        try { camPip.setPointerCapture(e.pointerId); } catch (_) {}
      }
    });

    camPip.addEventListener('pointermove', (e) => {
      if (!pipMode) return;
      e.stopPropagation();
      const dx = e.clientX - pipStartX;
      const dy = e.clientY - pipStartY;
      if (pipMode === 'drag') {
        applyPipRect(pipOrigL + dx, pipOrigT + dy, pipOrigW);
      } else {
        applyPipRect(pipOrigL, pipOrigT, pipOrigW + Math.max(dx, dy / PIP_ASPECT));
      }
    });

    const endPipInteract = () => {
      if (!pipMode) return;
      pipMode = null;
      camPip.classList.remove('dragging');
      if (pipState) safeSetStorage('zhuhai_cam_pip_v1', JSON.stringify(pipState));
    };
    camPip.addEventListener('pointerup', endPipInteract);
    camPip.addEventListener('pointercancel', endPipInteract);
    window.addEventListener('resize', () => {
      if (pipState) applyPipRect(pipState.left, pipState.top, pipState.width);
    });
  }

  // Show centered camera-launch prompt on every fresh visit (required for user-gesture camera authorization in Toy)
  if (welcomeModal) {
    welcomeModal.hidden = false;
  }

  // --- Interactive Pre-Flight Tutorial Choreography ---
  const tmpGhostPos = new THREE.Vector3();
  const tmpGhostRot = new THREE.Vector3();
  const tmpRight = new THREE.Vector3();
  const tmpTail = new THREE.Vector3();
  const tmpLeftWing = new THREE.Vector3();
  const tmpRightWing = new THREE.Vector3();

  function updateTutorialAnimation(dt) {
    tutTime += dt;
    ghostHand3D.setVisible(true);

    const stepInfo = TUTORIAL_STEPS[tutStep];
    const wave = 0.5 - 0.5 * Math.cos(tutTime * 2.4); // smooth 0 -> 1 -> 0 cycle

    // 3D Ghost Teaching Hand demonstrates the target gesture on the right side
    if (stepInfo.id === 'steer4') {
      const mx = Math.sin(tutTime * 1.7);
      const my = Math.cos(tutTime * 1.7) * 0.75;
      tmpGhostPos.set(0.92 + mx * 0.36, 1.42 + my * 0.36, 0.55);
      tmpGhostRot.set(my * 0.15, -0.2, -mx * 0.22);
      ghostHand3D.setProceduralPose('open', 0, tmpGhostPos, tmpGhostRot, 0.95);

      // Light up each of the 4 direction chips as player moves freely in any order!
      if (!tutDirs.up && steer.pitch > 0.30) {
        tutDirs.up = true;
        dirChips[0].classList.add('lit');
        if (sound) sound.playTone(587.33, 0.18, 0.08, 'sine', 0);
      }
      if (!tutDirs.down && steer.pitch < -0.30) {
        tutDirs.down = true;
        dirChips[1].classList.add('lit');
        if (sound) sound.playTone(659.25, 0.18, 0.08, 'sine', 0);
      }
      if (!tutDirs.left && steer.bank < -0.30) {
        tutDirs.left = true;
        dirChips[2].classList.add('lit');
        if (sound) sound.playTone(783.99, 0.18, 0.08, 'sine', 0);
      }
      if (!tutDirs.right && steer.bank > 0.30) {
        tutDirs.right = true;
        dirChips[3].classList.add('lit');
        if (sound) sound.playTone(880.0, 0.18, 0.08, 'sine', 0);
      }
    } else if (stepInfo.id === 'fist') {
      tmpGhostPos.set(0.92, 1.45, 0.55);
      tmpGhostRot.set(0.1, -0.2, 0);
      ghostHand3D.setProceduralPose('fist', wave, tmpGhostPos, tmpGhostRot, 0.95);
    } else {
      tmpGhostPos.set(0.92, 1.45 + Math.sin(tutTime * 2.2) * 0.08, 0.55);
      tmpGhostRot.set(0.05, -0.2, 0);
      ghostHand3D.setProceduralPose('ok', Math.min(1, 0.35 + wave * 0.65), tmpGhostPos, tmpGhostRot, 0.98);
    }

    // Live 3D fighter jet mirrors YOUR real hand / mouse immediately so you feel every control!
    const liveGrip = Math.max(steer.fistGrip, steer.pointerDown || steer.keyBoost ? 1 : 0);
    const lerp = 1 - Math.exp(-8.5 * dt);
    flight.x += (steer.bank * 0.85 - flight.x) * lerp;
    flight.y += (1.55 + steer.pitch * 0.55 - flight.y) * lerp;
    flight.z += (0 - flight.z) * lerp;
    flight.pitch += (steer.pitch * 0.48 - flight.pitch) * lerp;
    flight.yaw += (-steer.bank * 0.34 - flight.yaw) * lerp;
    flight.roll += (-steer.bank * 0.65 - (steer.axialRoll || 0) * 1.1 - flight.roll) * lerp;

    if (planeMesh && planeMesh.userData.setBoostIntensity) {
      planeMesh.userData.setBoostIntensity(Math.max(0.35, stepInfo.id === 'fist' ? Math.max(liveGrip, wave * 0.5) : liveGrip), performance.now() * 0.001);
    }

    // Interactive completion check: instant pass for 4-way steer, 0.45s hold for gesture steps
    const HOLD_REQ = stepInfo.id === 'steer4' ? 0.05 : 0.45;
    if (!tutAdvancing) {
      if (stepInfo.check()) {
        tutHold = Math.min(HOLD_REQ, tutHold + dt);
      } else {
        tutHold = Math.max(0, tutHold - dt * 1.2);
      }
      tutHoldFill.style.width = `${Math.min(100, (tutHold / HOLD_REQ) * 100).toFixed(1)}%`;

      if (tutHold >= HOLD_REQ) {
        tutAdvancing = true;
        tutCompleted[tutStep] = true;
        tutStepBtns[tutStep].classList.add('done');
        tutDesc.textContent = stepInfo.doneMsg;
        if (sound) sound.playStepDone();
        setTimeout(() => {
          if (phase !== 'tutorial') return;
          if (tutStep + 1 < TUTORIAL_STEPS.length) {
            setTutorialStep(tutStep + 1);
          } else {
            exitTutorial();
          }
        }, 650);
      }
    }
  }

  // --- Main Loop ---
  let lastTime = performance.now();

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    if (calState.active && !calState.done) {
      const CAL_HOLD_SEC = 1.2;
      if (!latestHand) {
        calState.holdTime = Math.max(0, calState.holdTime - dt * 1.8);
        calState.samples = [];
        calStatus.textContent = '请在镜头前自然张开惯用手';
      } else if (latestHand.fistGrip > 0.35 || latestHand.pinching) {
        calState.holdTime = Math.max(0, calState.holdTime - dt * 1.5);
        calState.samples = [];
        calStatus.textContent = '请自然张开五指';
      } else {
        const speed = Math.hypot(latestHand.palmX - calState.prevX, latestHand.palmY - calState.prevY);
        calState.prevX = latestHand.palmX;
        calState.prevY = latestHand.palmY;
        if (speed > 0.045) {
          calState.holdTime = Math.max(0, calState.holdTime - dt * 0.8);
          calStatus.textContent = '请保持手掌稳定...';
        } else {
          calState.holdTime = Math.min(CAL_HOLD_SEC, calState.holdTime + dt);
          calState.samples.push({
            x: latestHand.palmX,
            y: latestHand.palmY,
            roll: latestHand.rawRoll || 0,
            depth: latestHand.depth,
          });
          calStatus.textContent = '保持不动，正在记录舒适原点...';
        }
      }

      const pct = Math.min(1, calState.holdTime / CAL_HOLD_SEC);
      calRingArc.style.strokeDashoffset = String((1 - pct) * 239);

      if (pct >= 1 && calState.samples.length > 0) {
        calState.done = true;
        const n = calState.samples.length;
        let sx = 0; let sy = 0; let sr = 0; let sd = 0;
        for (let i = 0; i < n; i += 1) {
          sx += calState.samples[i].x;
          sy += calState.samples[i].y;
          sr += calState.samples[i].roll;
          sd += calState.samples[i].depth;
        }
        tracker.setCalibration(sx / n, sy / n, sr / n, sd / n);
        calRingArc.classList.add('done');
        calIcon.textContent = '✓';
        calStatus.textContent = '校准完成！已记住你的舒适位置';
        setTimeout(() => {
          closeCalibration();
          if (!safeGetStorage('zhuhai_plane_preflight_v3', '')) {
            enterTutorial(0);
          }
        }, 650);
      }
    }

    if (phase === 'tutorial') {
      updateTutorialAnimation(dt);
    } else if (phase === 'ready') {
      // Parked sleekly on the Zhuhai runway with live idling afterburner flames
      flight.x += (LAUNCH_POS.x - flight.x) * Math.min(1, dt * 10);
      flight.y += (LAUNCH_POS.y - flight.y) * Math.min(1, dt * 10);
      flight.z += (LAUNCH_POS.z - flight.z) * Math.min(1, dt * 10);
      flight.pitch += (0 - flight.pitch) * Math.min(1, dt * 10);
      flight.yaw += (0 - flight.yaw) * Math.min(1, dt * 10);
      flight.roll += (0 - flight.roll) * Math.min(1, dt * 10);
      playerHand3D.setVisible(false);
      if (planeMesh && planeMesh.userData.setBoostIntensity) {
        planeMesh.userData.setBoostIntensity(0.32, now * 0.001);
      }
    } else if (phase === 'countdown') {
      countdownSec = Math.max(0, countdownSec - dt);
      const beat = Math.ceil(countdownSec / 0.75);
      if (beat >= 1 && beat < countdownLastBeat) {
        countdownLastBeat = beat;
        triggerCountdownBeat(beat);
      }
      if (countdownRingArc) {
        const beatFrac = (countdownSec % 0.75) / 0.75;
        countdownRingArc.style.strokeDashoffset = String(326.7 * (1 - beatFrac));
      }
      // Spool up twin afterburners smoothly during 3-2-1 tower countdown
      const spool = 0.35 + (1 - countdownSec / 2.25) * 0.65;
      if (planeMesh && planeMesh.userData.setBoostIntensity) {
        planeMesh.userData.setBoostIntensity(spool, now * 0.001);
      }
      if (sound) {
        sound.updateEngine(0.25 + spool * 0.35, spool * 0.65, true, Boolean(getPlaneSpec().heavyTurbofan));
      }
      if (countdownSec <= 0) {
        beginTakeoffRoll();
      }
    } else if (phase === 'takeoff') {
      if (countdownGoTimer > 0) {
        countdownGoTimer = Math.max(0, countdownGoTimer - dt);
        if (countdownOverlay) {
          if (countdownGoTimer < 0.25) countdownOverlay.classList.add('go-fade');
          if (countdownGoTimer <= 0) {
            countdownOverlay.hidden = true;
            countdownOverlay.classList.remove('is-go', 'go-fade');
          }
        }
      }
      // Runway throttle-up roll: clenching fist (or holding mouse/Shift) accelerates down the runway!
      const throttle = Math.max(steer.fistGrip, steer.pointerDown || steer.keyBoost ? 1 : 0);
      if (takeoffFistGuide) {
        const pct = Math.min(100, Math.round((takeoffSpeed / LIFTOFF_SPEED) * 100));
        takeoffFistGuide.classList.toggle('throttling', throttle > 0.25);
        if (tfgBarFill) tfgBarFill.style.width = `${pct}%`;
        if (tfgTitle) {
          if (tracker.active) {
            tfgTitle.textContent = throttle > 0.25 ? `全加力滑跑中 · ${pct}%` : '✊ 请握紧拳头 · 加速起飞！';
          } else {
            tfgTitle.textContent = throttle > 0.25 ? `全加力滑跑中 · ${pct}%` : (isTouchDevice ? '长按屏幕 · 加速起飞！' : '按住 Shift / 空格 · 加速起飞！');
          }
        }
      }
      if (throttle > 0.12) {
        // Stronger fist grip -> faster acceleration down the runway
        takeoffSpeed += (6.5 + throttle * 14.5) * dt;
      } else {
        // Gently decelerate if player lets go before liftoff
        takeoffSpeed = Math.max(0, takeoffSpeed - 7.0 * dt);
      }

      flight.speed = takeoffSpeed;
      flight.z -= takeoffSpeed * dt;
      flight.x = 0;

      const pct = Math.min(1, takeoffSpeed / LIFTOFF_SPEED);
      // Nose rotation starts smoothly above 72% of liftoff speed
      const rotT = Math.max(0, (pct - 0.72) / 0.28);
      flight.pitch = rotT * 0.26;
      flight.y = LAUNCH_POS.y + rotT * rotT * 0.65;
      flight.yaw = 0;
      flight.roll = 0;

      const kmh = Math.round(pct * 290);
      launchLabel.textContent = pct >= 0.75
        ? `抬头离地 · ${kmh} km/h`
        : `跑道滑跑加速 · ${kmh} km/h`;
      launchProgress.style.width = `${(pct * 100).toFixed(1)}%`;
      boostRingArc.style.strokeDashoffset = String((1 - throttle) * 176);
      attitudeRing.classList.toggle('boosting', throttle > 0.15);
      attitudeRing.classList.toggle('max-boost', throttle > 0.78);

      if (planeMesh && planeMesh.userData.setBoostIntensity) {
        planeMesh.userData.setBoostIntensity(Math.max(throttle, pct * 0.6));
      }

      if (takeoffSpeed >= LIFTOFF_SPEED) {
        phase = 'climbing';
        climbElapsed = 0;
        flight.speed = Math.max(getPlaneSpec().cruiseSpeed + 2.5, takeoffSpeed);
        launchLabel.textContent = '离地升空 · 准备接管控向';
      } else if (takeoffSpeed <= 0.05 && throttle <= 0.05) {
        resetToLaunch();
      }
    } else if (phase === 'climbing') {
      if (takeoffFistGuide) takeoffFistGuide.hidden = true;
      // Smooth autonomous 1.1s climb after liftoff before handing control to player's hand
      climbElapsed += dt;
      const pct = Math.min(1, climbElapsed / CLIMB_DURATION);
      launchProgress.style.width = '100%';

      const spec = getPlaneSpec();
      const climbPitch = 0.28 * (1 - pct * 0.55);
      stepAerobaticFlight(flight, spec, { bank: 0, pitch: climbPitch * 1.4, axialRoll: 0, fistGrip: 0.25 }, dt);
      attitudeDot.style.transform = `translate3d(${steer.bank * 19}px, ${-steer.pitch * 19}px, 0)`;

      if (planeMesh && planeMesh.userData.setBoostIntensity) {
        planeMesh.userData.setBoostIntensity(0.45 * (1 - pct));
      }

      if (climbElapsed >= CLIMB_DURATION) {
        enterControlledFlight();
      }
    } else if (phase === 'flying') {
      playerHand3D.setVisible(false);
      const spec = getPlaneSpec();
      controlBlend = Math.min(1, controlBlend + dt / 0.45);
      const activeGrip = Math.max(steer.fistGrip, steer.keyBoost ? 1 : 0);
      const blendedControl = {
        bank: steer.bank * controlBlend,
        pitch: steer.pitch * controlBlend,
        axialRoll: steer.axialRoll * controlBlend,
        fistGrip: activeGrip * controlBlend,
      };
      const crashed = stepAerobaticFlight(flight, spec, blendedControl, dt);
      if (tracker.active && latestHand) {
        runGestureFrames += 1;
      } else if (!tracker.active) {
        runUsedNonGesture = true;
      }
      timeLeft = Math.max(0, timeLeft - dt);
      timerVal.textContent = timeLeft.toFixed(1);
      distanceVal.textContent = Math.max(0, -flight.z).toFixed(1);
      speedVal.textContent = String(Math.round(flight.speed));

      if (crashed && courseEndTimer < 0) {
        finishShow(true);
      }
      // After challenge completion (final ~1.6s), flying to the ground is a smooth landing — never a crash!
      if (courseEndTimer >= 0) {
        const landY = getParkY();
        if (flight.y <= landY + 0.08) {
          flight.y = landY;
          flight.vy = 0;
          flight.pitch *= Math.pow(0.06, dt);
          flight.roll *= Math.pow(0.06, dt);
        }
      }

      // Update fist-boost ring & badge
      boostRingArc.style.strokeDashoffset = String((1 - activeGrip) * 176);
      attitudeRing.classList.toggle('boosting', activeGrip > 0.15);
      attitudeRing.classList.toggle('max-boost', activeGrip > 0.78);
      boostPill.hidden = activeGrip < 0.22;
      if (activeGrip >= 0.22) {
        boostPill.textContent = activeGrip > 0.8 ? '全速冲刺' : '握拳加速';
      }

      if (planeMesh && planeMesh.userData.setBoostIntensity) {
        planeMesh.userData.setBoostIntensity(Math.max(0.45, activeGrip), now * 0.001);
      }

      smokeActive = steer.handSmoke || steer.pointerDown || steer.spaceDown;
      smokePill.hidden = !smokeActive;
      attitudeRing.classList.toggle('smoking', smokeActive);
      attitudeDot.style.transform = `translate3d(${steer.bank * 19}px, ${-steer.pitch * 19}px, 0)`;

      if (smokeActive) {
        smokeSeconds += dt;
      }

      // Live Aerobatic Stunt Detection: 360° Barrel Roll & Low-Altitude Sea Skim!
      let dRoll = flight.roll - stuntPrevRoll;
      if (dRoll > Math.PI) dRoll -= Math.PI * 2;
      if (dRoll < -Math.PI) dRoll += Math.PI * 2;
      stuntPrevRoll = flight.roll;
      if (Math.abs(steer.axialRoll || 0) > 0.35 || Math.abs(dRoll) > 0.04) {
        stuntRollAccum += Math.abs(dRoll);
        if (stuntRollAccum >= Math.PI * 1.85) {
          stuntRollAccum = 0;
          awardStunt('完美桶滚');
        }
      } else {
        stuntRollAccum = Math.max(0, stuntRollAccum - dt * 1.2);
      }

      if (flight.x > 16 && flight.y > 0.6 && flight.y < 3.4) {
        stuntSeaSkimSec += dt;
        if (stuntSeaSkimSec >= 0.85) {
          awardStunt('超低空掠海');
        }
      } else {
        stuntSeaSkimSec = Math.max(0, stuntSeaSkimSec - dt * 0.6);
      }

      // Trigger thrilling Oncoming Airshow Crossing Jet ("双机迎面对冲交叉") mid-show!
      if (!crossActive && crossTriggerIdx < CROSS_TRIGGER_ZS.length && flight.z < CROSS_TRIGGER_ZS[crossTriggerIdx]) {
        spawnCrossingJet();
        crossTriggerIdx += 1;
      }
      if (crossActive && crossJet) {
        crossPos.z += 38 * dt; // Screams toward player (+Z) while player flies (-Z) -> ~58 m/s closing speed!
        crossJet.position.copy(crossPos);
        if (crossJet.userData.setBoostIntensity) crossJet.userData.setBoostIntensity(0.85, now * 0.001);
        if (crossSmoke) {
          crossTailTmp.set(crossPos.x, crossPos.y, crossPos.z - 1.1);
          crossSmoke.push(crossTailTmp, tmpRight, true, dt);
        }
        if (!crossPassed && crossPos.z >= flight.z - 1.5) {
          crossPassed = true;
          camShake = Math.max(camShake, 0.16);
          if (sound) sound.playCrossWhoosh();
          addScore(300, false);
          awardStunt('双机对冲交叉');
        }
        if (crossPos.z > flight.z + 36) {
          crossActive = false;
          crossJet.visible = false;
        }
      }

      let nextHoop = null;
      for (let i = 0; i < hoops.length; i += 1) {
        const h = hoops[i];
        if (!h.passed) {
          const isNext = !nextHoop && h.cfg.z < flight.z + 2;
          if (isNext) nextHoop = h;
          h.mat.color.setHex(h.baseColor);
          h.mat.emissive.setHex(h.baseEmissive || h.baseColor);
          h.mat.emissiveIntensity = isNext ? 0.56 : 0.22;
          h.mat.opacity = isNext ? 0.92 : 0.54;
          if (h.spinGroup) {
            h.spinGroup.rotation.z += dt * (isNext ? 0.65 : 0.22) * (i % 2 === 0 ? 1 : -1);
          }
          if (h.coreMat) h.coreMat.opacity = isNext ? 0.72 : 0.26;
          if (h.badgeMat) h.badgeMat.opacity = isNext ? 0.90 : 0.44;
          if (isNext) {
            h.mesh.scale.setScalar(1 + Math.sin(now * 0.006) * 0.025);
          }

          if (Math.abs(flight.z - h.cfg.z) < 2.8) {
            const dxy = Math.hypot(flight.x - h.cfg.x, flight.y - h.cfg.y);
            if (dxy < h.radius + 0.65) {
              h.passed = true;
              h.pulse = 1;
              hoopsPassed += 1;
              hoopVal.textContent = String(hoopsPassed);
              h.mat.color.setHex(0x10b981);
              h.mat.emissive.setHex(0x34d399);
              if (h.haloMat) h.haloMat.color.setHex(0x34d399);
              if (h.apertureMat) h.apertureMat.color.setHex(0x34d399);
              flight.boost = Math.min(8, flight.boost + 3.5);
              spawnHoopShockwave(h.cfg.x, h.cfg.y, h.cfg.z, h.radius);

              // Evaluate special stunt gate execution & combo score!
              if (h.type === 'mach' && (activeGrip > 0.35 || flight.speed > 22.5)) {
                addScore(250, true);
                triggerSonicBoomEffect();
                if (sound) sound.playCrowdCheer();
                awardStunt('音爆通场');
              } else if (h.type === 'knife' && Math.abs(flight.roll) > 0.42) {
                addScore(250, true);
                if (sound) sound.playHoopPass(hoopsPassed - 1);
                awardStunt('刀锋侧飞');
              } else if (h.type === 'smoke' && smokeActive) {
                addScore(200, true);
                if (sound) sound.playHoopPass(hoopsPassed - 1);
                awardStunt('彩烟献礼');
              } else if (dxy < h.radius * 0.45) {
                addScore(150, true);
                if (sound) sound.playHoopPass(hoopsPassed - 1);
                showStuntToast('正中靶心 · PERFECT');
              } else {
                addScore(100, true);
                if (sound) sound.playHoopPass(hoopsPassed - 1);
              }
            }
          }
        }
        if (h.pulse > 0) {
          h.pulse = Math.max(0, h.pulse - dt * 2.2);
          h.mesh.scale.setScalar(1 + (1 - h.pulse) * 0.30);
          h.mat.opacity = 0.14 + h.pulse * 0.80;
          if (h.haloMat) h.haloMat.opacity = h.pulse * 0.85;
          if (h.apertureMat) h.apertureMat.opacity = h.pulse * 0.45;
          if (h.coreMat) h.coreMat.opacity = h.pulse * 0.8;
          if (h.chevMat) h.chevMat.opacity = h.pulse * 0.7;
          if (h.badgeMat) h.badgeMat.opacity = h.pulse * 0.7;
        }
      }

      // Live upcoming stunt-gate cue in the attitude caption!
      if (nextHoop) {
        if (nextHoop.type === 'mach') {
          attitudeCaption.textContent = tracker.active ? '前方 · 🟠 握紧拳头冲过音爆门！' : '前方 · 🟠 按住 Shift 冲过音爆门！';
        } else if (nextHoop.type === 'knife') {
          attitudeCaption.textContent = tracker.active ? '前方 · 🟣 旋腕侧身钻过刀锋门！' : '前方 · 🟣 大幅左右摆动侧身过刀锋门！';
        } else if (nextHoop.type === 'smoke') {
          attitudeCaption.textContent = tracker.active ? '前方 · 🌈 五指张开拉彩烟过门！' : '前方 · 🌈 按住左键/空格拉彩烟过门！';
        } else {
          attitudeCaption.textContent = '前方 · 🔵 瞄准圆环正中心拿 Perfect！';
        }
      }

      // Subtle directional pointer around attitude reticle + Screen-Edge Off-Screen Gate Indicator!
      if (nextHoop) {
        const dxH = nextHoop.cfg.x - flight.x;
        const dyH = nextHoop.cfg.y - flight.y;
        const offDist = Math.hypot(dxH, dyH);
        if (offDist > 2.2) {
          hoopDirWrap.hidden = false;
          const deg = (Math.atan2(dxH, dyH) * 180) / Math.PI;
          hoopDirWrap.style.transform = `rotate(${deg.toFixed(1)}deg)`;
        } else {
          hoopDirWrap.hidden = true;
        }

        // Project nextHoop into camera NDC: if it leaves the viewport, pin a glowing color-coded arrow to the screen edge!
        if (edgeGateGuide && edgeGateArrow && edgeGateDist) {
          tmpHoopProj.set(nextHoop.cfg.x, nextHoop.cfg.y, nextHoop.cfg.z).project(camera);
          let nx = tmpHoopProj.x;
          let ny = tmpHoopProj.y;
          const behind = tmpHoopProj.z > 1;
          if (behind) {
            nx = -nx;
            ny = -ny;
          }
          const isOffscreen = behind || Math.abs(nx) > 0.88 || Math.abs(ny) > 0.84;
          if (isOffscreen) {
            const vw = window.innerWidth;
            const vh = window.innerHeight;
            const padX = 48;
            const padY = 58;
            const halfW = vw * 0.5 - padX;
            const halfH = vh * 0.5 - padY;
            // Convert NDC direction (+Y up) to screen offset (+Y down)
            let sx = nx * (vw * 0.5);
            let sy = -ny * (vh * 0.5);
            const scale = Math.max(Math.abs(sx) / Math.max(1, halfW), Math.abs(sy) / Math.max(1, halfH), 0.001);
            sx /= scale;
            sy /= scale;
            const px = vw * 0.5 + sx;
            const py = vh * 0.5 + sy;
            const arrowDeg = (Math.atan2(sy, sx) * 180) / Math.PI + 90;

            const edgePal = {
              normal: ['#38bdf8', 'rgba(56, 189, 248, 0.45)'],
              mach: ['#f59e0b', 'rgba(245, 158, 11, 0.5)'],
              smoke: ['#fb7185', 'rgba(251, 113, 133, 0.5)'],
              knife: ['#a855f7', 'rgba(168, 85, 247, 0.5)'],
            };
            const [col, glow] = edgePal[nextHoop.type] || edgePal.normal;
            edgeGateGuide.style.setProperty('--edge-color', col);
            edgeGateGuide.style.setProperty('--edge-glow', glow);
            edgeGateGuide.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`;
            edgeGateArrow.style.transform = `rotate(${arrowDeg.toFixed(1)}deg)`;
            const dist3d = Math.hypot(dxH, dyH, nextHoop.cfg.z - flight.z);
            edgeGateDist.textContent = `${Math.round(dist3d)}m`;
            edgeGateGuide.hidden = false;
          } else {
            edgeGateGuide.hidden = true;
          }
        }
      } else {
        hoopDirWrap.hidden = true;
        if (edgeGateGuide) edgeGateGuide.hidden = true;
      }

      // Auto-finish within ~1.6s once player clears all gates or flies past the final gate!
      if (phase === 'flying' && courseEndTimer < 0 && hoops.length > 0) {
        const lastHoop = hoops[hoops.length - 1];
        if (hoopsPassed >= hoops.length || flight.z < lastHoop.cfg.z - 8) {
          courseEndTimer = 1.6;
          timeLeft = Math.min(timeLeft, 1.6);
          attitudeCaption.textContent = hoopsPassed >= hoops.length
            ? '✦ 全环通关！即将进入地面观众回放…'
            : '✓ 已飞越终点门！即将结算成绩…';
          showStuntToast(hoopsPassed >= hoops.length ? '✦ 全环通关！拉烟致意中…' : '✓ 冲过终点！即将进入回放');
        }
      }
      if (phase === 'flying' && courseEndTimer >= 0) {
        courseEndTimer -= dt;
        if (courseEndTimer <= 0) {
          finishShow(false);
        }
      }

      if (phase === 'flying' && timeLeft <= 0) {
        finishShow(false);
      }
    } else if (phase === 'finale') {
      playerHand3D.setVisible(false);
      // Auto-enter Full-Screen Ground Spectator Replay after 5s if user doesn't click
      if (autoFsCountdown > 0 && !finaleCard.hidden) {
        autoFsCountdown = Math.max(0, autoFsCountdown - dt);
        const secs = Math.ceil(autoFsCountdown);
        if (btnToggleCardLabel) {
          btnToggleCardLabel.textContent = secs > 0 ? `全屏欣赏表演 (${secs}s)` : '全屏欣赏表演';
        }
        if (autoFsCountdown <= 0) {
          finaleCard.hidden = true;
    finaleCard.classList.remove('celebrating', 'is-crash');
    clearCelebrationParticles();
          if (replayDock) replayDock.hidden = false;
        }
      }
      // Replay the player's exact recorded performance using the chosen camera preset!
      if (flightLog.length > 2 && replayDuration > 0.2) {
        replayTime += dt * 1.15;
        replayCamElapsed += dt;
        if (replayTime > replayDuration + 1.1) {
          replayTime = 0;
          replayHoopsLit = 0;
          clearRibbons();
          hoops.forEach((h) => {
            h.replayPassed = false;
            h.pulse = 0;
            h.mat.color.setHex(0xffffff);
            h.mat.opacity = 0.52;
            h.mesh.scale.setScalar(1);
          });
          if (selectedReplayPreset === 'director') {
            switchReplayCam(0);
          } else if (selectedReplayPreset === 'flyby') {
            replayCamElapsed = 0;
            replayCamHardCut = true;
            flybySideSign = 1;
            anchorFlybyCamera(1.45, 7.8, -0.8, 2.1);
          } else {
            replayCamElapsed = 0;
          }
        } else if (selectedReplayPreset === 'director' && replayCamElapsed >= REPLAY_CAMS[replayCamIdx].duration) {
          switchReplayCam(replayCamIdx + 1);
        } else if (selectedReplayPreset === 'flyby' && replayCamElapsed >= 3.2) {
          replayCamElapsed = 0;
          replayCamHardCut = true;
          flybySideSign *= -1;
          anchorFlybyCamera(1.45, flybySideSign * 7.5, -0.5, 2.1);
        }
        const f = sampleReplayFrame(Math.min(replayTime, replayDuration));
        if (f) {
          flight.x = f.x;
          flight.y = f.y;
          flight.z = f.z;
          flight.pitch = f.pitch;
          flight.yaw = f.yaw;
          flight.roll = f.roll;
          flight.speed = f.speed;
          // Always showcase the signature Zhuhai Airshow tri-color smoke once airborne during ground replay!
          smokeActive = f.y > 1.25 || f.smoke;
          if (planeMesh && planeMesh.userData.setBoostIntensity) {
            planeMesh.userData.setBoostIntensity(Math.max(0.4, f.grip), now * 0.001);
          }
        }
      } else {
        finaleAngle += dt * 0.35;
        flight.roll *= Math.pow(0.2, dt);
        flight.pitch *= Math.pow(0.2, dt);
        if (planeMesh && planeMesh.userData.setBoostIntensity) {
          planeMesh.userData.setBoostIntensity(0.42, now * 0.001);
        }
      }
    } else if (phase === 'spotter' && window.AirshowSpotter) {
      playerHand3D.setVisible(false);
      const prevTNorm = (spotterElapsed % window.AirshowSpotter.ROUTINES[spotterRoutineIdx].duration) / window.AirshowSpotter.ROUTINES[spotterRoutineIdx].duration;
      spotterElapsed += dt;
      const st = window.AirshowSpotter.evaluateRoutine(spotterRoutineIdx, spotterElapsed);
      if (st.tNorm < prevTNorm) clearRibbons();
      flight.x = st.x;
      flight.y = st.y;
      flight.z = st.z;
      flight.yaw = st.yaw;
      flight.pitch = st.pitch;
      flight.roll = st.roll;
      flight.speed = st.speed;
      smokeActive = st.smoke;
      if (planeMesh && planeMesh.userData.setBoostIntensity) {
        planeMesh.userData.setBoostIntensity(Math.max(0.45, st.grip), now * 0.001);
      }
      if (spotterRecording && spotterRecTime) {
        const sec = Math.floor((performance.now() - spotterRecStart) / 1000);
        const mm = String(Math.floor(sec / 60)).padStart(2, '0');
        const ss = String(sec % 60).padStart(2, '0');
        spotterRecTime.textContent = `REC ${mm}:${ss}`;
      }
    }

    // Record flight telemetry (~25Hz) during takeoff, climb, and controlled flight for Ground Spectator Replay
    if (phase === 'takeoff' || phase === 'climbing' || phase === 'flying') {
      recordClock += dt;
      if (recordClock - lastRecordT >= 0.04) {
        lastRecordT = recordClock;
        const curGrip = phase === 'takeoff'
          ? Math.max(0.5, takeoffSpeed / LIFTOFF_SPEED)
          : phase === 'flying'
            ? Math.max(steer.fistGrip, steer.keyBoost ? 1 : 0)
            : 0.45;
        flightLog.push({
          t: recordClock,
          x: flight.x,
          y: flight.y,
          z: flight.z,
          pitch: flight.pitch,
          yaw: flight.yaw,
          roll: flight.roll,
          grip: curGrip,
          smoke: phase === 'flying' && smokeActive,
          speed: flight.speed,
        });
      }
    }

    // Apply transform to plane mesh + live aerodynamic control surfaces
    if (planeMesh) {
      planeMesh.position.set(flight.x, flight.y, flight.z);
      planeMesh.rotation.order = 'YXZ';
      planeMesh.rotation.y = flight.yaw;
      planeMesh.rotation.x = flight.pitch;
      planeMesh.rotation.z = flight.roll;

      if (planeMesh.userData.updateControlSurfaces) {
        if (phase === 'flying' || phase === 'tutorial') {
          planeMesh.userData.updateControlSurfaces(steer.pitch, steer.bank, steer.axialRoll || 0);
        } else if (phase === 'takeoff' || phase === 'climbing') {
          planeMesh.userData.updateControlSurfaces(flight.pitch * 2.2, 0, 0);
        } else {
          planeMesh.userData.updateControlSurfaces(0, 0, 0);
        }
      }

      if (planeMesh.userData.setWingVapor) {
        if (phase === 'flying') {
          const gLoad = Math.abs(steer.pitch) * 0.65 + Math.abs(steer.bank) * 0.5 + Math.max(steer.fistGrip, steer.keyBoost ? 1 : 0) * 0.55;
          planeMesh.userData.setWingVapor(Math.max(0, (gLoad - 0.55) * 1.4));
        } else if (phase === 'finale' || phase === 'spotter') {
          const gLoad = Math.abs(flight.pitch) * 1.1 + Math.abs(flight.roll) * 0.55 + Math.max(0, (flight.speed - 20) / 14);
          planeMesh.userData.setWingVapor(Math.max(0, (gLoad - 0.5) * 1.2));
        } else {
          planeMesh.userData.setWingVapor(0);
        }
      }

      if (phase === 'climbing' || phase === 'flying' || phase === 'finale' || phase === 'spotter') {
        const spec = getPlaneSpec();
        const span = spec.wingSpan;
        const tailZ = spec.tailZ || 0.85;
        planeMesh.updateMatrixWorld();
        tmpRight.set(1, 0, 0).applyQuaternion(planeMesh.quaternion).normalize();
        tmpTail.set(0, -0.02, tailZ).applyMatrix4(planeMesh.matrixWorld);
        tmpLeftWing.set(-span, -0.02, tailZ * 0.55).applyMatrix4(planeMesh.matrixWorld);
        tmpRightWing.set(span, -0.02, tailZ * 0.55).applyMatrix4(planeMesh.matrixWorld);

        const activeSmoke = (phase === 'flying' || phase === 'finale' || phase === 'spotter') && smokeActive;
        const activeVapour = (phase === 'climbing' || phase === 'flying' || phase === 'finale' || phase === 'spotter') && !activeSmoke;
        ribbonRed.push(tmpLeftWing, tmpRight, activeSmoke, dt);
        ribbonGold.push(tmpTail, tmpRight, activeSmoke, dt);
        ribbonBlue.push(tmpRightWing, tmpRight, activeSmoke, dt);
        vapourLeft.push(tmpLeftWing, tmpRight, activeVapour, dt);
        vapourRight.push(tmpRightWing, tmpRight, activeVapour, dt);
      }

      // Sync optional 3-jet V-formation wingmen with subtle aerodynamic follow lag!
      if (formationEnabled && wingmanLeft && wingmanRight) {
        const py = getParkY();
        const vSc = getPlaneSpec().visualScale || 1;
        wingPosL.set(-3.4 * vSc, -0.18, 2.5 * vSc).applyQuaternion(planeMesh.quaternion).add(planeMesh.position);
        wingPosR.set(3.4 * vSc, -0.18, 2.5 * vSc).applyQuaternion(planeMesh.quaternion).add(planeMesh.position);
        wingPosL.y = Math.max(py, wingPosL.y);
        wingPosR.y = Math.max(py, wingPosR.y);
        const wAlpha = 1 - Math.exp(-9.5 * dt);
        wingmanLeft.position.lerp(wingPosL, wAlpha);
        wingmanRight.position.lerp(wingPosR, wAlpha);
        wingmanLeft.quaternion.slerp(planeMesh.quaternion, wAlpha);
        wingmanRight.quaternion.slerp(planeMesh.quaternion, wAlpha);

        const abLevel = phase === 'ready' ? 0.32 : Math.max(0.42, Math.max(steer.fistGrip, steer.keyBoost ? 1 : 0));
        if (wingmanLeft.userData.setBoostIntensity) wingmanLeft.userData.setBoostIntensity(abLevel, now * 0.001);
        if (wingmanRight.userData.setBoostIntensity) wingmanRight.userData.setBoostIntensity(abLevel, now * 0.001);

        const wSmoking = (phase === 'flying' || phase === 'finale' || phase === 'spotter') && smokeActive;
        const tailZ = getPlaneSpec().tailZ || 0.85;
        if (wingSmokeLeft && wingSmokeRight) {
          wingmanLeft.updateMatrixWorld();
          wingTailTmp.set(0, -0.02, tailZ).applyMatrix4(wingmanLeft.matrixWorld);
          wingSmokeLeft.push(wingTailTmp, tmpRight, wSmoking, dt);
          wingmanRight.updateMatrixWorld();
          wingTailTmp.set(0, -0.02, tailZ).applyMatrix4(wingmanRight.matrixWorld);
          wingSmokeRight.push(wingTailTmp, tmpRight, wSmoking, dt);
        }
      }
    }

    // Stunt toast & celebration particles animation
    stepCelebrationParticles(dt);
    if (mlActive && mlProgress < mlTarget) {
      const gap = mlTarget - mlProgress;
      mlProgress = Math.min(mlTarget, mlProgress + Math.max(2.2, gap * 0.42) * dt);
      renderModelLoading(mlProgress);
    }
    if (stuntToastTimer > 0) {
      stuntToastTimer = Math.max(0, stuntToastTimer - dt);
      if (stuntToastTimer <= 0 && stuntToast) stuntToast.hidden = true;
    }

    // Shadow light follows plane (golden coastal sun angle)
    sunLight.position.set(flight.x + 26, 24, flight.z - 18);
    sunLight.target.position.set(flight.x, 0, flight.z);

    // Dynamic real-time afterburner point light illuminating tail fins & runway tarmac!
    const specForLight = getPlaneSpec();
    let abPower = 0;
    if (specForLight.afterburner) {
      if (phase === 'takeoff') {
        abPower = Math.max(0.5, Math.min(1, takeoffSpeed / LIFTOFF_SPEED));
      } else if (phase === 'flying') {
        abPower = Math.max(0.45, Math.max(steer.fistGrip, steer.keyBoost ? 1 : 0));
      } else if (phase === 'climbing') {
      if (takeoffFistGuide) takeoffFistGuide.hidden = true;
        abPower = 0.55;
      } else {
        abPower = 0.32;
      }
    }
    afterburnerLight.intensity = abPower > 0.05 ? (1.8 + abPower * 5.2) * (0.9 + Math.sin(now * 0.055) * 0.1) : 0;
    afterburnerLight.position.set(flight.x, Math.max(0.35, flight.y - 0.05), flight.z + 1.35);

    // Update expanding hoop shockwave bursts
    for (let i = shockwaves.length - 1; i >= 0; i -= 1) {
      const sw = shockwaves[i];
      sw.age += dt;
      const t = sw.age / 0.55;
      if (t >= 1) {
        scene.remove(sw.mesh);
        sw.mat.dispose();
        shockwaves.splice(i, 1);
      } else {
        sw.mesh.scale.setScalar(sw.baseR * (1 + t * 1.15));
        sw.mat.opacity = 0.75 * Math.pow(1 - t, 1.5);
      }
    }

    // Update continuous synthesized jet engine sound (per-aircraft timbre + Doppler fly-by during replay!)
    if (sound) {
      const isHeavy = Boolean(getPlaneSpec().heavyTurbofan);
      const speedRatio = Math.max(0, flight.speed / 22);
      if (phase === 'countdown') {
        const spool = 0.35 + (1 - countdownSec / 2.25) * 0.65;
        sound.updateEngine(0.25 + spool * 0.35, spool * 0.65, true, isHeavy);
      } else if (phase === 'takeoff' || phase === 'climbing' || phase === 'flying') {
        const grip = Math.max(steer.fistGrip, steer.keyBoost ? 1 : 0);
        sound.updateEngine(speedRatio, phase === 'takeoff' ? Math.max(grip, 0.5) : grip, true, isHeavy);
      } else if ((phase === 'finale' && flightLog.length > 2) || phase === 'spotter') {
        const camDist = camera.position.distanceTo(new THREE.Vector3(flight.x, flight.y, flight.z));
        const closingSpeed = dt > 0.001 ? (replayPrevCamDist - camDist) / dt : 0;
        replayPrevCamDist = camDist;
        sound.updateReplayFlyby(camDist, closingSpeed, speedRatio, true, isHeavy);
      } else {
        sound.updateEngine(0, 0, false, isHeavy);
      }
    }

    // Keep crash fire/smoke puffs animating smoothly
    crashFire.push(LAUNCH_POS, tmpRight, false, dt);
    crashSmoke.push(LAUNCH_POS, tmpRight, false, dt);

    // Subtle camera shake decay on crash impact
    if (camShake > 0) {
      camShake = Math.max(0, camShake - dt * 1.4);
      camera.position.x += (Math.random() - 0.5) * camShake * 1.2;
      camera.position.y += (Math.random() - 0.5) * camShake * 1.2;
    }

    // Gentle Hand-Lost Safety Whisper (shown if camera is active and no hand seen for >0.65s)
    if (tracker.active && !calState.active && welcomeModal.hidden && phase !== 'finale') {
      if (!latestHand) {
        handLostSec += dt;
        handLostPill.hidden = handLostSec < 0.65;
      } else {
        handLostSec = 0;
        handLostPill.hidden = true;
      }
    } else {
      handLostSec = 0;
      handLostPill.hidden = true;
    }

    // Subtle ocean wave drift & ATC beacon strobe
    oceanBump.offset.y = -(now * 0.000045);
    oceanBump.offset.x = Math.sin(now * 0.00018) * 0.04;
    if (zhuhaiWorld) zhuhaiWorld.update(now);

    // Camera choreography
    const desiredCamPos = new THREE.Vector3();
    const desiredLook = new THREE.Vector3();

    if (phase === 'takeoff') {
      desiredCamPos.set(flight.x, Math.max(1.65, flight.y + 1.35), flight.z + 5.1);
      desiredLook.set(flight.x, flight.y + 0.35, flight.z - 12.0);
    } else if (phase === 'climbing' || phase === 'flying') {
      const speedPull = Math.min(1.1, Math.max(0, flight.speed - 16) * 0.055);
      desiredCamPos.set(
        flight.x,
        Math.max(1.8, flight.y + 1.55),
        flight.z + 5.6 + speedPull
      );
      desiredLook.set(flight.x, flight.y + 0.2, flight.z - 10.0);
    } else if (phase === 'finale') {
      if (flightLog.length > 2) {
        const activeMode = selectedReplayPreset === 'director' ? REPLAY_CAMS[replayCamIdx].id : selectedReplayPreset;
        const tCam = replayCamElapsed;
        if (activeMode === 'ground') {
          // Pure 100% Ground-Level Zhuhai Spectator Grandstand Camera looking UP at the entire show!
          desiredCamPos.copy(spectatorCamPos);
          desiredLook.set(flight.x, Math.max(1.2, flight.y), flight.z);
        } else if (activeMode === 'runway_flyby' || activeMode === 'air_flyby' || activeMode === 'ground_closing' || activeMode === 'flyby') {
          // Stationary Fly-By / Ground Panning Camera: jet screams past while lens whips to follow!
          desiredCamPos.copy(flybyAnchor);
          desiredLook.set(flight.x, Math.max(1.0, flight.y), flight.z);
        } else if (activeMode === 'wingpod') {
          // True Aircraft-Local Wing-Pod Camera: rolls & pitches WITH the jet so the entire horizon tilts!
          tmpEuler.set(flight.pitch, flight.yaw, flight.roll, 'YXZ');
          tmpQuat.setFromEuler(tmpEuler);
          tmpLocalCam.set(2.9, 0.55, 1.35).applyQuaternion(tmpQuat);
          tmpLocalLook.set(-0.2, 0.0, -1.8).applyQuaternion(tmpQuat);
          desiredCamPos.set(flight.x + tmpLocalCam.x, Math.max(0.8, flight.y + tmpLocalCam.y), flight.z + tmpLocalCam.z);
          desiredLook.set(flight.x + tmpLocalLook.x, flight.y + tmpLocalLook.y, flight.z + tmpLocalLook.z);
        } else {
          // Elastic Spring-Lag Cinematic Orbit Chase: sweeps smoothly around tail with natural G-force inertia!
          const orbitAng = activeMode === 'orbit'
            ? tCam * 0.42 - 0.5
            : -0.58 + (tCam / REPLAY_CAMS[replayCamIdx].duration) * 1.16;
          const dist = 7.6;
          desiredCamPos.set(
            flight.x + Math.sin(orbitAng) * dist,
            Math.max(1.6, flight.y + 1.85),
            flight.z + Math.cos(orbitAng) * dist
          );
          desiredLook.set(flight.x, flight.y + 0.1, flight.z - 2.5);
        }
      } else {
        const r = 7.5;
        desiredCamPos.set(
          flight.x + Math.sin(finaleAngle) * r,
          flight.y + 2.4,
          flight.z + Math.cos(finaleAngle) * r
        );
        desiredLook.set(flight.x, flight.y - 0.3, flight.z + 2.5);
      }
    } else if (phase === 'spotter') {
      // Smooth damped telephoto tripod pan & tilt controlled by player's hand or mouse
      const panAlpha = 1 - Math.exp(-10 * dt);
      spotterYaw += (spotterTargetYaw - spotterYaw) * panAlpha;
      spotterPitch += (spotterTargetPitch - spotterPitch) * panAlpha;
      desiredCamPos.copy(spotterCamPos);
      const cp = Math.cos(spotterPitch);
      desiredLook.set(
        spotterCamPos.x - Math.sin(spotterYaw) * cp * 80,
        spotterCamPos.y + Math.sin(spotterPitch) * 80,
        spotterCamPos.z - Math.cos(spotterYaw) * cp * 80
      );
    } else {
      if (phase === 'ready') {
        idleSec += dt;
        if (idleSec >= 30 && !attractActive && welcomeModal.hidden && (!leaderboardModal || leaderboardModal.hidden)) {
          attractActive = true;
          if (attractPill) attractPill.hidden = false;
        }
      }
      // When 3-jet V-formation is toggled on, frame all 3 jets cleanly ABOVE the slim bottom dock!
      const vSc = getPlaneSpec().visualScale || 1;
      if (phase === 'ready' && attractActive) {
        const ang = (idleSec - 30) * 0.22;
        const rOrbit = 7.2 + vSc * 1.8;
        desiredCamPos.set(Math.sin(ang) * rOrbit, 2.6 + Math.sin(ang * 0.6) * 0.4, Math.cos(ang) * rOrbit);
        desiredLook.set(0, 0.75, -1.5);
      } else if (phase === 'ready' && formationEnabled) {
        desiredCamPos.set(0, 2.85 + vSc * 0.55, 8.8 + vSc * 2.1);
        desiredLook.set(0, -0.65, -7);
      } else {
        desiredCamPos.set(READY_CAM_POS.x, READY_CAM_POS.y + (vSc - 1) * 0.65, READY_CAM_POS.z + (vSc - 1) * 2.4);
        desiredLook.copy(READY_CAM_LOOK);
      }
    }

    // Dynamic FOV: authentic airshow telephoto zoom on ground/fly-by shots, crisp wide lens on wing-pod!
    const speedExcess = Math.max(0, flight.speed - 14);
    let targetFov = 48;
    if (phase === 'flying' || phase === 'takeoff' || phase === 'climbing') {
      targetFov = Math.min(62, 48 + speedExcess * 0.65);
    } else if (phase === 'spotter') {
      targetFov = spotterFov;
    } else if (phase === 'finale' && flightLog.length > 2) {
      const activeMode = selectedReplayPreset === 'director' ? REPLAY_CAMS[replayCamIdx].id : selectedReplayPreset;
      if (activeMode === 'ground') {
        const d = spectatorCamPos.distanceTo(new THREE.Vector3(flight.x, flight.y, flight.z));
        targetFov = Math.max(26, Math.min(54, 56 - d * 0.28));
      } else if (activeMode === 'runway_flyby' || activeMode === 'air_flyby' || activeMode === 'flyby') {
        const d = camera.position.distanceTo(new THREE.Vector3(flight.x, flight.y, flight.z));
        targetFov = Math.max(26, Math.min(52, 54 - d * 0.42));
      } else if (activeMode === 'wingpod') {
        targetFov = 54; // Dramatic Top-Gun wide wing-mounted GoPro lens
      } else if (activeMode === 'spring_orbit' || activeMode === 'orbit') {
        targetFov = 46;
      } else {
        // Grand closing shot: gently zooms out to reveal the whole painted sky & bridge!
        const zOut = Math.min(1, replayCamElapsed / REPLAY_CAMS[replayCamIdx].duration);
        targetFov = 36 + zOut * 16;
      }
    }
    if (replayCamHardCut) {
      camera.fov = targetFov;
      camera.updateProjectionMatrix();
    } else if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-6 * dt));
      camera.updateProjectionMatrix();
    }

    const camAlpha = 1 - Math.exp(-9.5 * dt);
    if (replayCamHardCut) {
      camera.position.copy(desiredCamPos);
      camLookTarget.copy(desiredLook);
      replayCamHardCut = false;
    } else {
      if (phase === 'finale' && flightLog.length > 2) {
        const activeMode = selectedReplayPreset === 'director' ? REPLAY_CAMS[replayCamIdx].id : selectedReplayPreset;
        if (activeMode === 'wingpod') {
          // Wing-pod rides with the aircraft with subtle aerodynamic damping
          camera.position.lerp(desiredCamPos, 1 - Math.exp(-16 * dt));
          camLookTarget.lerp(desiredLook, 1 - Math.exp(-16 * dt));
        } else if (activeMode === 'spring_orbit' || activeMode === 'orbit') {
          // Elastic handheld-cameraman spring lag so banking/acceleration feels alive!
          camera.position.lerp(desiredCamPos, 1 - Math.exp(-4.2 * dt));
          camLookTarget.lerp(desiredLook, 1 - Math.exp(-7.5 * dt));
        } else {
          // Stationary ground spectator & fly-by cameras stay rock-solid while panning smoothly!
          camera.position.copy(desiredCamPos);
          camLookTarget.lerp(desiredLook, 1 - Math.exp(-10 * dt));
        }
      } else if (phase === 'spotter') {
        camera.position.copy(desiredCamPos);
        camLookTarget.copy(desiredLook);
      } else {
        camera.position.lerp(desiredCamPos, camAlpha);
        if (phase === 'takeoff' || phase === 'climbing' || phase === 'flying') {
          camera.position.z = desiredCamPos.z;
        }
        camLookTarget.lerp(desiredLook, camAlpha);
      }
    }
    camera.lookAt(camLookTarget);

    // Live AF-C Autofocus Lock indicator in Spotter Mode
    if (phase === 'spotter' && vfAfBox) {
      spotterTmpProj.set(flight.x, flight.y, flight.z).project(camera);
      const inFront = spotterTmpProj.z >= -1 && spotterTmpProj.z <= 1;
      const centered = inFront && Math.abs(spotterTmpProj.x) < 0.24 && Math.abs(spotterTmpProj.y) < 0.28;
      if (centered !== spotterAfLocked) {
        spotterAfLocked = centered;
        vfAfBox.classList.toggle('locked', spotterAfLocked);
        if (vfAfTag) vfAfTag.textContent = spotterAfLocked ? 'AF-C LOCK' : 'AF-C';
      }
    }

    if (hoopsGroup.visible && phase !== 'flying') {
      for (let i = 0; i < hoops.length; i += 1) {
        if (hoops[i].spinGroup) {
          hoops[i].spinGroup.rotation.z += dt * 0.42 * (i % 2 === 0 ? 1 : -1);
        }
      }
    }

    for (let i = 0; i < clouds.length; i += 1) {
      clouds[i].position.x += Math.sin(now * 0.0002 + i) * 0.003;
    }

    // Live Adaptive FPS Monitor (auto-downgrades resolution & effects on low-FPS mobile devices!)
    if (qualityMode === 'auto' && !document.hidden && activeQualityTier !== 'low') {
      fpsAccumFrames += 1;
      fpsAccumSec += dt;
      if (fpsAccumSec >= 2.5) {
        const avgFps = fpsAccumFrames / fpsAccumSec;
        fpsAccumFrames = 0;
        fpsAccumSec = 0;
        if (avgFps < 28) {
          lowFpsStrikes += 1;
          if (lowFpsStrikes >= 2) {
            lowFpsStrikes = 0;
            const nextTier = activeQualityTier === 'high' ? 'medium' : 'low';
            applyQualityTier(nextTier, false);
            showStuntToast(`检测到帧率偏低 · 已自动切至「${QUALITY_TIERS[nextTier].name}」画质`);
          }
        } else {
          lowFpsStrikes = 0;
        }
      }
    }

    renderer.render(scene, camera);
  }

  requestAnimationFrame(animate);

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    applyQualityTier(activeQualityTier, false);
  });
})();
