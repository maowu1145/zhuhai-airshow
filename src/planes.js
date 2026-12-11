(function (global) {
  'use strict';

  const PLANE_TYPES = [
    {
      id: 'j20',
      name: '歼-20A',
      tag: '隐身王牌',
      role: '重型第五代隐身制空战机',
      fact: '鸭式布局与升力体气动设计，珠海航展压轴明星',
      stats: { speed: 96, agility: 88, size: 74 },
      accent: 0x38bdf8,
      accentHex: '#38bdf8',
      glbUrl: './assets/models/j20.glb',
      targetSize: 2.35,
      visualScale: 1.22,
      parkY: 0.62,
      yawFix: Math.PI,
      cruiseSpeed: 18.5,
      turnAgility: 1.18,
      pitchAgility: 1.15,
      wingSpan: 0.72,
      tailZ: 1.07,
      afterburner: true,
      nozzles: [
        { x: -0.082, y: -0.055, z: 1.07, r: 0.068 },
        { x: 0.082, y: -0.055, z: 1.07, r: 0.068 },
      ],
      controlColor: 0x3b4048,
      surfaces: {
        ailerons: [
          { side: -1, x: -0.46, y: -0.045, z: 0.56, w: 0.34, chord: 0.085, sweep: 0.14 },
          { side: 1, x: 0.46, y: -0.045, z: 0.56, w: 0.34, chord: 0.085, sweep: -0.14 },
        ],
        rudders: [
          { x: -0.24, y: 0.065, z: 0.98, h: 0.20, chord: 0.08, cant: 0.48 },
          { x: 0.24, y: 0.065, z: 0.98, h: 0.20, chord: 0.08, cant: -0.48 },
        ],
      },
    },
    {
      id: 'j35',
      name: '歼-35A',
      tag: '中型隐身',
      role: '新一代中型隐身多用途战机',
      fact: '优雅流线机身，与歼-20 组成中国空军双隐身阵容',
      stats: { speed: 92, agility: 92, size: 64 },
      accent: 0x6366f1,
      accentHex: '#6366f1',
      glbUrl: './assets/models/j35.glb',
      targetSize: 2.25,
      visualScale: 1.05,
      parkY: 0.56,
      yawFix: Math.PI,
      cruiseSpeed: 17.8,
      turnAgility: 1.28,
      pitchAgility: 1.22,
      wingSpan: 0.70,
      tailZ: 1.06,
      afterburner: true,
      nozzles: [
        { x: -0.088, y: -0.024, z: 1.06, r: 0.068 },
        { x: 0.088, y: -0.024, z: 1.06, r: 0.068 },
      ],
      controlColor: 0x4c5460,
      surfaces: {
        ailerons: [
          { side: -1, x: -0.52, y: -0.02, z: 0.42, w: 0.44, chord: 0.12, sweep: 0.14 },
          { side: 1, x: 0.52, y: -0.02, z: 0.42, w: 0.44, chord: 0.12, sweep: -0.14 },
        ],
        elevators: [
          { side: -1, x: -0.34, y: -0.02, z: 0.96, w: 0.28, chord: 0.12, sweep: 0.18 },
          { side: 1, x: 0.34, y: -0.02, z: 0.96, w: 0.28, chord: 0.12, sweep: -0.18 },
        ],
        rudders: [
          { x: -0.22, y: 0.14, z: 1.00, h: 0.26, chord: 0.11, cant: 0.42 },
          { x: 0.22, y: 0.14, z: 1.00, h: 0.26, chord: 0.11, cant: -0.42 },
        ],
      },
    },
    {
      id: 'j10',
      name: '歼-10',
      tag: '八一特技',
      role: '轻型单发高机动三代半战机',
      fact: '空军八一飞行表演队主力座驾，拉烟特技常客',
      stats: { speed: 86, agility: 95, size: 55 },
      accent: 0xfb7185,
      accentHex: '#fb7185',
      glbUrl: './assets/models/j10.glb',
      targetSize: 2.25,
      visualScale: 1.0,
      parkY: 0.56,
      yawFix: 0,
      cruiseSpeed: 17.2,
      turnAgility: 1.32,
      pitchAgility: 1.25,
      wingSpan: 0.68,
      tailZ: 1.05,
      afterburner: true,
      nozzles: [
        { x: 0, y: -0.092, z: 1.05, r: 0.084 },
      ],
      controlColor: 0x7c8692,
      surfaces: {
        ailerons: [
          { side: -1, x: -0.44, y: -0.145, z: 0.58, w: 0.36, chord: 0.085, sweep: 0.03 },
          { side: 1, x: 0.44, y: -0.145, z: 0.58, w: 0.36, chord: 0.085, sweep: -0.03 },
        ],
        rudders: [
          { x: 0, y: 0.15, z: 0.92, h: 0.28, chord: 0.09, cant: 0 },
        ],
      },
    },
    {
      id: 'j16',
      name: '歼-16',
      tag: '潜龙双发',
      role: '重型双发多用途战术战机',
      fact: '经典双垂尾大边条气动外形，大仰角爬升极具力量感',
      stats: { speed: 91, agility: 90, size: 78 },
      accent: 0x0ea5e9,
      accentHex: '#0ea5e9',
      glbUrl: './assets/models/j16.glb',
      targetSize: 2.35,
      visualScale: 1.24,
      parkY: 0.64,
      yawFix: Math.PI / 2,
      cruiseSpeed: 18.2,
      turnAgility: 1.24,
      pitchAgility: 1.22,
      wingSpan: 0.78,
      tailZ: 1.06,
      afterburner: true,
      nozzles: [
        { x: -0.127, y: -0.155, z: 1.02, r: 0.068 },
        { x: 0.127, y: -0.155, z: 1.02, r: 0.068 },
      ],
      controlColor: 0x5d6a78,
      surfaces: {
        ailerons: [
          { side: -1, x: -0.56, y: -0.06, z: 0.36, w: 0.36, chord: 0.09, sweep: 0.12 },
          { side: 1, x: 0.56, y: -0.06, z: 0.36, w: 0.36, chord: 0.09, sweep: -0.12 },
        ],
      },
    },
    {
      id: 'su57',
      name: '苏-57',
      tag: '矢量特邀',
      role: '俄制双发推力矢量隐身战机',
      fact: '珠海航展人气特邀明星，标志性宽间距发动机与数码迷彩',
      stats: { speed: 98, agility: 98, size: 72 },
      accent: 0x10b981,
      accentHex: '#10b981',
      glbUrl: './assets/models/su57.glb',
      targetSize: 2.35,
      visualScale: 1.18,
      parkY: 0.58,
      yawFix: -Math.PI / 2,
      cruiseSpeed: 19.0,
      turnAgility: 1.38,
      pitchAgility: 1.34,
      wingSpan: 0.81,
      tailZ: 1.06,
      afterburner: true,
      nozzles: [
        { x: -0.163, y: -0.065, z: 1.04, r: 0.072 },
        { x: 0.163, y: -0.065, z: 1.04, r: 0.072 },
      ],
      controlColor: 0x4b5563,
      surfaces: {
        ailerons: [
          { side: -1, x: -0.58, y: -0.04, z: 0.42, w: 0.38, chord: 0.09, sweep: 0.14 },
          { side: 1, x: 0.58, y: -0.04, z: 0.42, w: 0.38, chord: 0.09, sweep: -0.14 },
        ],
      },
    },
    {
      id: 'y20',
      name: '运-20B',
      tag: '空中巨鲲',
      role: '国产大型多用途军用运输机',
      fact: '换装国产大涵道比涡扇引擎，近 50 米翼展震撼通场',
      stats: { speed: 74, agility: 64, size: 100 },
      accent: 0x64748b,
      accentHex: '#64748b',
      glbUrl: './assets/models/y20.glb',
      targetSize: 2.75,
      visualScale: 1.68,
      parkY: 1.32,
      heavyTurbofan: true,
      yawFix: 0,
      doubleSide: true,
      cruiseSpeed: 15.8,
      turnAgility: 0.90,
      pitchAgility: 0.88,
      wingSpan: 1.22,
      tailZ: 1.15,
      afterburner: false,
      twinEngine: false,
      controlColor: 0x4b535e,
      surfaces: {
        ailerons: [
          { side: -1, x: -0.92, y: 0.06, z: 0.32, w: 0.58, chord: 0.12, sweep: 0.24 },
          { side: 1, x: 0.92, y: 0.06, z: 0.32, w: 0.58, chord: 0.12, sweep: -0.24 },
        ],
        elevators: [
          { side: -1, x: -0.28, y: 0.43, z: 1.22, w: 0.36, chord: 0.10, sweep: 0.18 },
          { side: 1, x: 0.28, y: 0.43, z: 1.22, w: 0.36, chord: 0.10, sweep: -0.18 },
        ],
        rudders: [
          { x: 0, y: 0.20, z: 1.24, h: 0.38, chord: 0.13, cant: 0 },
        ],
      },
    },
  ];

  const glbCache = {};
  const glbCallbacks = {};

  function loadAircraftGlb(spec, onReady) {
    if (glbCache[spec.id]) {
      onReady(glbCache[spec.id].clone(true));
      return;
    }
    if (!glbCallbacks[spec.id]) {
      glbCallbacks[spec.id] = [onReady];
      if (!THREE.GLTFLoader) return;
      const loader = new THREE.GLTFLoader();
      loader.load(
        spec.glbUrl,
        (gltf) => {
          const raw = gltf.scene;
          raw.traverse((obj) => {
            if (obj.isMesh) {
              obj.castShadow = true;
              obj.receiveShadow = true;
              if (obj.material) {
                const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
                mats.forEach((m) => {
                  if (spec.doubleSide) {
                    m.side = THREE.DoubleSide;
                  } else if (!m.transparent) {
                    m.side = THREE.FrontSide;
                  }
                  // Enhance PBR response to HDR environment reflections for realistic metallic/canopy sheen
                  if (m.isMeshStandardMaterial || m.isMeshPhysicalMaterial) {
                    m.envMapIntensity = 1.45;
                    if (typeof m.roughness === 'number') {
                      m.roughness = Math.min(m.roughness, 0.52);
                    }
                    if (typeof m.metalness === 'number') {
                      m.metalness = Math.max(m.metalness, 0.24);
                    }
                  }
                });
              }
            }
          });

          // Mathematically center and normalize size in Three.js regardless of GLB parent hierarchy pivots
          raw.updateMatrixWorld(true);
          const box = new THREE.Box3().setFromObject(raw);
          const center = box.getCenter(new THREE.Vector3());
          const size = box.getSize(new THREE.Vector3());
          const maxDim = Math.max(size.x, size.y, size.z, 0.001);
          const scale = (spec.targetSize || 2.25) / maxDim;

          const wrapper = new THREE.Group();
          raw.position.sub(center);
          const inner = new THREE.Group();
          inner.add(raw);
          inner.scale.setScalar(scale);
          inner.rotation.y = spec.yawFix || 0;
          wrapper.add(inner);

          glbCache[spec.id] = wrapper;
          const cbs = glbCallbacks[spec.id] || [];
          glbCallbacks[spec.id] = null;
          cbs.forEach((cb) => cb(wrapper.clone(true)));
        },
        undefined,
        () => {}
      );
    } else {
      glbCallbacks[spec.id].push(onReady);
    }
  }

  // Authentic Zhuhai Airshow Fighter Jet Afterburner Texture (256 x 512):
  // Physically grounded palette: translucent hot ionized sapphire-blue nozzle sheath ->
  // semi-transparent fiery amber-orange supersonic plume -> crisp incandescent white-gold Mach diamonds (马赫环).
  let cachedFlameTex = null;
  function getAfterburnerFlameTexture() {
    if (cachedFlameTex) return cachedFlameTex;
    const w = 256;
    const h = 512;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, w, h);

    const cx = w * 0.5;

    // 1. Semi-transparent supersonic exhaust plume (sky/background subtly shows through!)
    const steps = 130;
    for (let i = 0; i < steps; i += 1) {
      const t = i / (steps - 1); // 0 = nozzle exit (bottom), 1 = flame tip (top)
      const py = h * (1 - t);
      const scallop = 1 + 0.06 * Math.sin(t * Math.PI * 8) * (1 - t);
      const halfW = w * 0.40 * Math.pow(1 - t, 0.78) * scallop;
      if (halfW < 1.2) continue;

      const env = Math.min(1, t / 0.04) * Math.pow(1 - t, 1.15);
      const grad = ctx.createRadialGradient(cx, py, 0, cx, py, halfW);

      if (t < 0.22) {
        // Near nozzle throat: incandescent white-peach core + delicate ionized sapphire-blue outer rim
        grad.addColorStop(0.0, `rgba(255, 250, 236, ${0.88 * env})`);
        grad.addColorStop(0.36, `rgba(255, 192, 98, ${0.62 * env})`);
        grad.addColorStop(0.70, `rgba(255, 118, 32, ${0.34 * env})`);
        grad.addColorStop(0.88, `rgba(118, 172, 255, ${0.22 * env})`);
        grad.addColorStop(1.0, 'rgba(118, 172, 255, 0.0)');
      } else {
        // Mid-to-tip plume: authentic translucent fiery amber-orange dissolving into warm heat haze
        grad.addColorStop(0.0, `rgba(255, 224, 152, ${0.58 * env})`);
        grad.addColorStop(0.42, `rgba(255, 134, 38, ${0.38 * env})`);
        grad.addColorStop(0.78, `rgba(235, 86, 22, ${0.16 * env})`);
        grad.addColorStop(1.0, 'rgba(220, 70, 18, 0.0)');
      }

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(cx, py, halfW, h * 0.024, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Crisp incandescent white-amber Mach Shock Diamonds (4 supersonic shock nodes)
    const diamondTs = [0.13, 0.29, 0.46, 0.64];
    diamondTs.forEach((dt, idx) => {
      const py = h * (1 - dt);
      const dw = w * (0.16 - idx * 0.026);
      const dh = h * (0.058 - idx * 0.008);
      const opacity = 0.92 - idx * 0.16;

      const dGrad = ctx.createRadialGradient(cx, py, 0.5, cx, py, Math.max(dw, dh));
      dGrad.addColorStop(0.0, `rgba(255, 253, 245, ${opacity})`);
      dGrad.addColorStop(0.32, `rgba(255, 224, 138, ${opacity * 0.82})`);
      dGrad.addColorStop(0.68, `rgba(255, 138, 38, ${opacity * 0.36})`);
      dGrad.addColorStop(1.0, 'rgba(255, 110, 20, 0.0)');

      ctx.save();
      ctx.fillStyle = dGrad;
      ctx.beginPath();
      ctx.moveTo(cx, py - dh);
      ctx.lineTo(cx + dw, py);
      ctx.lineTo(cx, py + dh * 0.82);
      ctx.lineTo(cx - dw, py);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });

    cachedFlameTex = new THREE.CanvasTexture(c);
    cachedFlameTex.needsUpdate = true;
    return cachedFlameTex;
  }

  let cachedGlowTex = null;
  function getNozzleGlowTexture() {
    if (cachedGlowTex) return cachedGlowTex;
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    g.addColorStop(0.0, 'rgba(255, 250, 238, 0.92)');
    g.addColorStop(0.28, 'rgba(255, 190, 92, 0.68)');
    g.addColorStop(0.58, 'rgba(255, 116, 32, 0.28)');
    g.addColorStop(0.84, 'rgba(118, 172, 255, 0.10)');
    g.addColorStop(1.0, 'rgba(118, 172, 255, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    cachedGlowTex = new THREE.CanvasTexture(c);
    return cachedGlowTex;
  }

  function buildAfterburner(spec) {
    const group = new THREE.Group();

    const cardMat = new THREE.MeshBasicMaterial({
      map: getAfterburnerFlameTexture(),
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const glowMat = new THREE.SpriteMaterial({
      map: getNozzleGlowTexture(),
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    });

    const nozzles = spec.nozzles || [{ x: 0, y: -0.08, z: spec.tailZ || 1.05, r: 0.095 }];
    const plumeAnchors = [];

    nozzles.forEach((nz) => {
      const anchor = new THREE.Group();
      anchor.position.set(nz.x, nz.y, nz.z);

      // 3 crossed longitudinal flame cards (0°, 60°, 120° around Z axis)
      // Plane extends from z = 0 (nozzle exit, uv.y = 0) to z = +flameL (tip, uv.y = 1)
      const flameW = nz.r * 2.5;
      const flameL = 1.25;
      const cardGeo = new THREE.PlaneGeometry(flameW, flameL, 1, 1);
      cardGeo.rotateX(Math.PI * 0.5);
      cardGeo.translate(0, 0, flameL * 0.5);

      const angles = [0, Math.PI / 3, (2 * Math.PI) / 3];
      angles.forEach((ang) => {
        const card = new THREE.Mesh(cardGeo, cardMat);
        card.rotation.z = ang;
        anchor.add(card);
      });

      // Soft fiery radial bloom sprite right at the exhaust lip
      const glowSprite = new THREE.Sprite(glowMat);
      glowSprite.position.set(0, 0, 0.05);
      glowSprite.scale.set(nz.r * 2.8, nz.r * 2.8, 1);
      anchor.add(glowSprite);

      group.add(anchor);
      plumeAnchors.push(anchor);
    });

    group.visible = false;
    return { group, cardMat, glowMat, plumeAnchors };
  }

  // Live Articulated Aerodynamic Control Surfaces (ailerons, elevators, rudders, canards)
  function buildControlSurfaces(spec) {
    const cfg = spec.surfaces;
    if (!cfg) return null;
    const root = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
      color: spec.controlColor || 0x4b5563,
      roughness: 0.42,
      metalness: 0.28,
      envMapIntensity: 1.4,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });

    const ailerons = [];
    const elevators = [];
    const rudders = [];
    const canards = [];

    // Trailing-edge ailerons/flaperons (hinged at leading edge z=0, extending +z)
    (cfg.ailerons || []).forEach((a) => {
      const mount = new THREE.Group();
      mount.position.set(a.x, a.y, a.z);
      mount.rotation.y = a.sweep || 0;
      const hinge = new THREE.Group();
      const geo = new THREE.BoxGeometry(a.w, 0.024, a.chord);
      geo.translate(0, 0, a.chord * 0.5);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      hinge.add(mesh);
      mount.add(hinge);
      root.add(mount);
      ailerons.push({ hinge, side: a.side });
    });

    // Rear horizontal elevators / stabilators
    (cfg.elevators || []).forEach((e) => {
      const mount = new THREE.Group();
      mount.position.set(e.x, e.y, e.z);
      mount.rotation.y = e.sweep || 0;
      const hinge = new THREE.Group();
      const geo = new THREE.BoxGeometry(e.w, 0.022, e.chord);
      geo.translate(0, 0, e.chord * 0.5);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      hinge.add(mesh);
      mount.add(hinge);
      root.add(mount);
      elevators.push({ hinge, side: e.side });
    });

    // Vertical tail rudders (hinged at leading edge z=0, extending +z, rotating around local Y)
    (cfg.rudders || []).forEach((r) => {
      const mount = new THREE.Group();
      mount.position.set(r.x, r.y, r.z);
      mount.rotation.z = r.cant || 0;
      const hinge = new THREE.Group();
      const geo = new THREE.BoxGeometry(0.022, r.h, r.chord);
      geo.translate(0, 0, r.chord * 0.5);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      hinge.add(mesh);
      mount.add(hinge);
      root.add(mount);
      rudders.push({ hinge });
    });

    // Front canards (J-20A & J-10, hinged near center)
    (cfg.canards || []).forEach((c) => {
      const mount = new THREE.Group();
      mount.position.set(c.x, c.y, c.z);
      const hinge = new THREE.Group();
      const geo = new THREE.BoxGeometry(c.w, 0.020, c.chord);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      hinge.add(mesh);
      mount.add(hinge);
      root.add(mount);
      canards.push({ hinge, side: c.side });
    });

    return {
      root,
      update(pitchCmd, bankCmd, rollCmd) {
        // Clamp aerodynamic deflection commands
        const p = Math.max(-1, Math.min(1, pitchCmd || 0));
        const b = Math.max(-1, Math.min(1, bankCmd || 0));
        const r = Math.max(-1, Math.min(1, (rollCmd || 0) * 0.7 + b * 0.85));

        // Ailerons: differential roll (roll right -> left down [-], right up [+]) + pitch assist
        for (let i = 0; i < ailerons.length; i += 1) {
          const item = ailerons[i];
          const target = Math.max(-0.62, Math.min(0.62, p * 0.36 + item.side * r * 0.52));
          item.hinge.rotation.x += (target - item.hinge.rotation.x) * 0.28;
        }
        // Elevators: pitch up -> trailing edge up (+X rotation)
        for (let i = 0; i < elevators.length; i += 1) {
          const item = elevators[i];
          const target = Math.max(-0.58, Math.min(0.58, p * 0.52 + item.side * r * 0.16));
          item.hinge.rotation.x += (target - item.hinge.rotation.x) * 0.28;
        }
        // Rudders: turn right (b > 0) -> trailing edge deflects right (-Y rotation)
        for (let i = 0; i < rudders.length; i += 1) {
          const item = rudders[i];
          const target = Math.max(-0.52, Math.min(0.52, -b * 0.50));
          item.hinge.rotation.y += (target - item.hinge.rotation.y) * 0.28;
        }
        // Canards: pitch up -> leading edge up (+X rotation)
        for (let i = 0; i < canards.length; i += 1) {
          const item = canards[i];
          const target = Math.max(-0.48, Math.min(0.48, p * 0.45 - item.side * r * 0.14));
          item.hinge.rotation.x += (target - item.hinge.rotation.x) * 0.28;
        }
      },
    };
  }

  function buildPlaneMesh(typeId) {
    const spec = PLANE_TYPES.find((p) => p.id === typeId) || PLANE_TYPES[0];
    const group = new THREE.Group();
    const modelSlot = new THREE.Group();
    group.add(modelSlot);

    // Articulated aerodynamic control surfaces
    const ctrlSurfaces = buildControlSurfaces(spec);
    if (ctrlSurfaces) {
      group.add(ctrlSurfaces.root);
    }
    group.userData.updateControlSurfaces = (pitchCmd, bankCmd, rollCmd) => {
      if (ctrlSurfaces) ctrlSurfaces.update(pitchCmd, bankCmd, rollCmd);
    };

    // Ace Combat-style crossed-card Mach-diamond afterburner VFX
    let ab = null;
    if (spec.afterburner) {
      ab = buildAfterburner(spec);
      group.add(ab.group);
    }

    // High-G Over-Wing Condensation Vapor Sheet (iconic Zhuhai Airshow white mist over delta/swept wings!)
    const wingVaporMat = new THREE.MeshBasicMaterial({
      map: getSmokePuffTexture(),
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const wingVaporGroup = new THREE.Group();
    const wSpan = spec.wingSpan || 0.72;
    [-1, 1].forEach((side) => {
      const sheet = new THREE.Mesh(new THREE.PlaneGeometry(wSpan * 0.92, 0.85), wingVaporMat);
      sheet.rotation.x = -Math.PI / 2;
      sheet.rotation.z = side * 0.22;
      sheet.position.set(side * wSpan * 0.48, 0.16, 0.28);
      wingVaporGroup.add(sheet);
    });
    wingVaporGroup.visible = false;
    group.add(wingVaporGroup);

    let smoothVapor = 0;
    group.userData.setWingVapor = (intensity) => {
      const target = Math.max(0, Math.min(1, intensity || 0));
      smoothVapor += (target - smoothVapor) * 0.14;
      if (smoothVapor > 0.015) {
        wingVaporGroup.visible = true;
        wingVaporMat.opacity = smoothVapor * 0.48;
        wingVaporGroup.scale.set(0.92 + smoothVapor * 0.18, 1, 0.85 + smoothVapor * 0.35);
      } else {
        wingVaporGroup.visible = false;
        wingVaporMat.opacity = 0;
      }
    };
    group.userData.setBoostIntensity = (grip, timeSec) => {
      if (!ab) return;
      const t = typeof timeSec === 'number' ? timeSec : performance.now() * 0.001;
      ab.cardMat.opacity = 0.62 + grip * 0.36;
      ab.glowMat.opacity = 0.45 + grip * 0.42;

      if (grip > 0.08) {
        ab.group.visible = true;
        const flicker = Math.sin(t * 58) * 0.055 + Math.cos(t * 91) * 0.03;
        const lenScale = 0.36 + grip * 1.18 + flicker * (0.4 + grip);
        const radScale = 0.82 + grip * 0.24 + Math.sin(t * 47) * 0.025;
        ab.plumeAnchors.forEach((a) => {
          a.scale.set(radScale, radScale, lenScale);
          // Subtle supersonic rotation shimmer around exhaust axis
          a.rotation.z = Math.sin(t * 24) * 0.12;
        });
      } else {
        ab.group.visible = false;
      }
    };

    loadAircraftGlb(spec, (model) => {
      modelSlot.clear();
      modelSlot.add(model);
    });

    if (spec.visualScale && spec.visualScale !== 1) {
      group.scale.setScalar(spec.visualScale);
    }

    return group;
  }

  // Soft billowing cloud-puff CanvasTexture for realistic Zhuhai Airshow smoke plumes
  let cachedSmokePuffTex = null;
  function getSmokePuffTexture() {
    if (cachedSmokePuffTex) return cachedSmokePuffTex;
    const size = 128;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, size, size);

    // Multi-lobe soft organic cloud puff (zero hard edges!)
    const lobes = [
      { x: 64, y: 64, r: 52, a: 0.55 },
      { x: 50, y: 56, r: 36, a: 0.42 },
      { x: 78, y: 58, r: 34, a: 0.40 },
      { x: 58, y: 76, r: 34, a: 0.38 },
      { x: 72, y: 72, r: 30, a: 0.34 },
    ];
    lobes.forEach((l) => {
      const g = ctx.createRadialGradient(l.x, l.y, 2, l.x, l.y, l.r);
      g.addColorStop(0.0, `rgba(255, 255, 255, ${l.a})`);
      g.addColorStop(0.45, `rgba(255, 255, 255, ${l.a * 0.55})`);
      g.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2);
      ctx.fill();
    });

    cachedSmokePuffTex = new THREE.CanvasTexture(c);
    cachedSmokePuffTex.needsUpdate = true;
    return cachedSmokePuffTex;
  }

  // Volumetric Billowing Smoke Emitter (pooled soft cloud sprites that expand, drift, and dissolve naturally!)
  // Drop-in compatible API with createSmokeRibbon(scene, colorHex, maxPuffs, baseSize)
  function createSmokeRibbon(scene, colorHex, maxPuffs, baseSize) {
    const count = maxPuffs || 95;
    const startScale = (baseSize || 0.28) * 1.95;
    const tex = getSmokePuffTexture();
    const isLightVapour = colorHex === 0xffffff;
    const isCrashSmoke = colorHex === 0xff6b1a || colorHex === 0x334155;
    const lifeSec = isCrashSmoke ? 3.2 : (isLightVapour ? 6.5 : 18.0);
    const baseOpacity = isLightVapour ? 0.36 : 0.82;
    const expandRate = isLightVapour ? 2.4 : 5.4;

    const pool = [];
    for (let i = 0; i < count; i += 1) {
      const mat = new THREE.SpriteMaterial({
        map: tex,
        color: colorHex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      sprite.frustumCulled = false;
      scene.add(sprite);
      pool.push({
        sprite,
        mat,
        age: 999,
        life: lifeSec,
        vx: 0,
        vy: 0,
        vz: 0,
        s0: startScale,
        rotSpeed: (Math.random() - 0.5) * 0.9,
      });
    }

    let cursor = 0;
    let lastEmitPos = null;
    const baseSpacing = isCrashSmoke ? 0.30 : (isLightVapour ? 0.42 : 0.36);
    let spacingMult = 1.0;

    return {
      setQualityScale(scale) {
        // Lower quality -> slightly wider puff spacing so mobile GPU fill-rate stays buttery 60fps
        spacingMult = scale >= 0.9 ? 1.0 : (scale >= 0.65 ? 1.35 : 1.9);
      },
      clear() {
        lastEmitPos = null;
        for (let i = 0; i < count; i += 1) {
          pool[i].age = 999;
          pool[i].sprite.visible = false;
          pool[i].mat.opacity = 0;
        }
      },
      push(pos, rightVec, active, dt) {
        const step = Math.min(0.05, dt || 0.016);

        // Update existing smoke puffs (billow outward, gentle turbulence drift, smooth alpha dissolve)
        for (let i = 0; i < count; i += 1) {
          const p = pool[i];
          if (p.age >= p.life) continue;
          p.age += step;
          if (p.age >= p.life) {
            p.sprite.visible = false;
            p.mat.opacity = 0;
            continue;
          }
          const t = p.age / p.life; // 0 -> 1
          p.sprite.position.x += p.vx * step;
          p.sprite.position.y += p.vy * step;
          p.sprite.position.z += p.vz * step;

          const curScale = p.s0 * (1 + Math.pow(t, 0.72) * expandRate);
          p.sprite.scale.set(curScale, curScale, 1);
          p.mat.rotation += p.rotSpeed * step;

          // Smooth puff-in, long vivid hang-time in the sky, then airy atmospheric dissolve
          const fadeIn = Math.min(1, t / 0.03);
          const fadeOut = isCrashSmoke
            ? Math.pow(1 - t, 1.35)
            : (t < 0.55 ? 1 - t * 0.22 : Math.pow(Math.max(0, (1 - t) / 0.45), 1.45) * 0.88);
          p.mat.opacity = baseOpacity * fadeIn * fadeOut;
        }

        if (!active) {
          lastEmitPos = null;
          return;
        }

        // Emit interpolated puffs along path so even at 37 m/s the smoke plume stays seamless & fluffy!
        if (!lastEmitPos) {
          lastEmitPos = pos.clone();
        }
        const dist = pos.distanceTo(lastEmitPos);
        const effSpacing = baseSpacing * spacingMult;
        const spawns = Math.min(12, Math.floor(dist / effSpacing));
        if (spawns <= 0) return;

        for (let s = 1; s <= spawns; s += 1) {
          const frac = s / spawns;
          const p = pool[cursor];
          cursor = (cursor + 1) % count;

          p.age = 0;
          p.life = lifeSec * (0.9 + Math.random() * 0.22);
          p.s0 = startScale * (0.9 + Math.random() * 0.3);
          p.sprite.position.lerpVectors(lastEmitPos, pos, frac);
          // Tiny organic jitter around nozzle/wingtip
          p.sprite.position.x += (Math.random() - 0.5) * 0.08;
          p.sprite.position.y += (Math.random() - 0.5) * 0.08;
          // Gentle high-altitude breeze drift so the painted curve stays readable across the sky
          p.vx = (Math.random() - 0.5) * (isCrashSmoke ? 0.65 : 0.22);
          p.vy = (Math.random() - 0.35) * (isCrashSmoke ? 0.55 : 0.14);
          p.vz = (Math.random() - 0.5) * (isCrashSmoke ? 0.45 : 0.14);
          p.mat.rotation = Math.random() * Math.PI * 2;
          p.sprite.scale.set(p.s0, p.s0, 1);
          p.mat.opacity = baseOpacity * 0.65;
          p.sprite.visible = true;
        }
        lastEmitPos.copy(pos);
      },
    };
  }

  // Aerobatic palm-steered flight step
  function stepAerobaticFlight(state, spec, control, dt) {
    const step = Math.min(dt, 0.033);

    const fistGrip = Math.max(0, Math.min(1, control.fistGrip || 0));
    const fistBonusSpeed = fistGrip * 19.0;
    // Gravity energy exchange: diving naturally builds airspeed, steep climbs trade speed for altitude
    const gravityAccel = -Math.sin(state.pitch) * 6.8;
    const targetSpeed = Math.max(10.5, spec.cruiseSpeed + fistBonusSpeed + state.boost + gravityAccel * 0.55);
    const accelRate = targetSpeed > state.speed ? 3.2 + fistGrip * 9.5 : 3.6;
    state.speed += (targetSpeed - state.speed) * (1 - Math.exp(-accelRate * step));
    state.boost = Math.max(0, state.boost - 6.5 * step);

    const axialRoll = control.axialRoll || 0;
    const desiredRoll = -axialRoll * 1.45 - control.bank * 0.72 * spec.turnAgility;
    const desiredPitch = Math.max(-0.52, Math.min(0.56, control.pitch * 0.68 * spec.pitchAgility));

    const rotLerp = 1 - Math.exp(-9.5 * step);
    state.roll += (desiredRoll - state.roll) * rotLerp;
    state.pitch += (desiredPitch - state.pitch) * rotLerp;

    const targetYaw = Math.max(-0.54, Math.min(0.54, -control.bank * 0.56 * spec.turnAgility));
    state.yaw += (targetYaw - state.yaw) * rotLerp;

    const horiz = Math.cos(state.pitch) * state.speed;
    state.vx = -Math.sin(state.yaw) * horiz;
    state.vy = Math.sin(state.pitch) * state.speed;
    state.vz = -Math.cos(state.yaw) * horiz;

    state.x += state.vx * step;
    state.y += state.vy * step;
    state.z += state.vz * step;

    if (state.x < -24) {
      state.x = -24;
      state.roll *= 0.85;
    } else if (state.x > 24) {
      state.x = 24;
      state.roll *= 0.85;
    }

    if (state.y > 22.0) {
      state.y = 22.0;
      if (state.pitch > 0) state.pitch *= 0.7;
    }

    // No anti-crash floor clamp: diving into the runway or ocean crashes!
    if (state.y <= 0.42) {
      state.y = 0.42;
      return true; // crashed
    }
    return false;
  }

  function simulatePreviewPoints(startPos, launchVel, count) {
    const pts = [];
    const dt = 0.06;
    for (let i = 1; i <= count; i += 1) {
      const t = i * dt;
      pts.push(
        new THREE.Vector3(
          startPos.x + launchVel.x * t,
          Math.max(0.5, startPos.y + launchVel.y * t - 2.4 * t * t),
          startPos.z + launchVel.z * t
        )
      );
    }
    return pts;
  }

  const SHOW_COURSES = [
    {
      id: 'flypast',
      name: '低空高速通场',
      stars: 1,
      starText: '★',
      duration: 14.0,
      hoopRadius: 4.0,
      desc: '珠海航展经典开场科目：低空高速通场，拉烟与音爆冲刺',
      hoops: [
        { x: 0, y: 4.4, z: -76, type: 'normal' },
        { x: 0, y: 4.6, z: -116, type: 'smoke' },
        { x: -2.2, y: 5.2, z: -156, type: 'mach' },
        { x: 0, y: 4.8, z: -196, type: 'normal' },
        { x: 2.2, y: 5.2, z: -236, type: 'smoke' },
        { x: 0, y: 4.6, z: -276, type: 'mach' },
      ],
    },
    {
      id: 'wave',
      name: '大仰角跃升',
      stars: 2,
      starText: '★★',
      duration: 16.0,
      hoopRadius: 3.7,
      desc: '经典大仰角跃升俯冲，配合刀锋侧飞与全加力拉起',
      hoops: [
        { x: 0, y: 5.0, z: -76, type: 'normal' },
        { x: 0, y: 10.5, z: -116, type: 'smoke' },
        { x: 0, y: 4.2, z: -158, type: 'mach' },
        { x: 0, y: 11.8, z: -200, type: 'knife', rollAngle: 1.05 },
        { x: 0, y: 4.5, z: -242, type: 'smoke' },
        { x: 0, y: 11.2, z: -284, type: 'knife', rollAngle: -1.05 },
        { x: 0, y: 6.0, z: -326, type: 'mach' },
      ],
    },
    {
      id: 'slalom',
      name: '双机对冲交叉',
      stars: 3,
      starText: '★★★',
      duration: 17.5,
      hoopRadius: 3.5,
      desc: '红牛竞速 / 航展高难度 S 形大坡度急转，穿插双机迎面刀锋交叉',
      hoops: [
        { x: 0, y: 5.8, z: -76, type: 'normal' },
        { x: -7.5, y: 7.0, z: -114, type: 'knife', rollAngle: -1.0 },
        { x: 7.5, y: 8.2, z: -154, type: 'knife', rollAngle: 1.0 },
        { x: -8.5, y: 6.4, z: -194, type: 'smoke' },
        { x: 8.5, y: 8.8, z: -234, type: 'mach' },
        { x: -7.0, y: 6.0, z: -274, type: 'knife', rollAngle: -1.1 },
        { x: 6.5, y: 7.8, z: -314, type: 'smoke' },
        { x: 0, y: 6.5, z: -354, type: 'mach' },
      ],
    },
    {
      id: 'helix',
      name: '上升桶滚横滚',
      stars: 4,
      starText: '★★★★',
      duration: 19.0,
      hoopRadius: 3.3,
      desc: '珠海航展招牌立体特技：连续三维桶滚横滚 + 音爆冲刺 + 彩烟拉烟',
      hoops: [
        { x: 0, y: 5.2, z: -78, type: 'normal' },
        { x: 6.8, y: 8.8, z: -116, type: 'knife', rollAngle: 1.15 },
        { x: 0, y: 13.0, z: -156, type: 'smoke' },
        { x: -7.8, y: 9.2, z: -198, type: 'mach' },
        { x: 0, y: 4.4, z: -240, type: 'knife', rollAngle: -1.2 },
        { x: 8.4, y: 8.6, z: -284, type: 'smoke' },
        { x: 0, y: 13.4, z: -328, type: 'knife', rollAngle: 1.2 },
        { x: -7.5, y: 8.0, z: -372, type: 'mach' },
        { x: 0, y: 6.8, z: -416, type: 'mach' },
      ],
    },
  ];

  global.PaperPlanes = {
    PLANE_TYPES,
    SHOW_COURSES,
    buildPlaneMesh,
    createSmokeRibbon,
    stepAerobaticFlight,
    simulatePreviewPoints,
  };
})(window);
