(function (global) {
  'use strict';

  function createConcreteTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#cdd6e0';
    ctx.fillRect(0, 0, 512, 512);

    // Concrete slab variation & fine mineral speckles
    for (let y = 0; y < 512; y += 128) {
      for (let x = 0; x < 512; x += 128) {
        const shade = ((x + y) / 128) % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.04)';
        ctx.fillStyle = shade;
        ctx.fillRect(x, y, 128, 128);
      }
    }
    for (let i = 0; i < 4500; i += 1) {
      const v = 175 + Math.floor(Math.random() * 45);
      ctx.fillStyle = `rgba(${v},${v + 4},${v + 8},0.2)`;
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
    }
    // Crisp expansion-joint seams between concrete slabs
    ctx.strokeStyle = 'rgba(71, 85, 105, 0.28)';
    ctx.lineWidth = 2;
    for (let k = 0; k <= 512; k += 128) {
      ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k, 512); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, k); ctx.lineTo(512, k); ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(8, 42);
    tex.anisotropy = 8;
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createGlassFacadeTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0.0, '#6aa9d6');
    g.addColorStop(0.42, '#3a7cb0');
    g.addColorStop(0.62, '#24527a');
    g.addColorStop(1.0, '#1e3a5f');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 256);

    // Subtle warm sunlit reflection band across upper glass
    const ref = ctx.createLinearGradient(0, 0, 512, 180);
    ref.addColorStop(0.0, 'rgba(255,255,255,0.22)');
    ref.addColorStop(0.45, 'rgba(255,255,255,0.03)');
    ref.addColorStop(0.7, 'rgba(255,244,214,0.18)');
    ref.addColorStop(1.0, 'rgba(255,255,255,0.04)');
    ctx.fillStyle = ref;
    ctx.fillRect(0, 0, 512, 256);

    // Metallic vertical curtain-wall mullions & horizontal floor slab bands
    ctx.fillStyle = 'rgba(226, 232, 240, 0.55)';
    for (let x = 0; x < 512; x += 32) {
      ctx.fillRect(x, 0, 3, 256);
    }
    ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
    ctx.fillRect(0, 122, 512, 12);
    ctx.fillStyle = 'rgba(248, 250, 252, 0.65)';
    ctx.fillRect(0, 120, 512, 3);

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.repeat.set(2, 1);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createAirshowSignTexture(hallNum) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = hallNum % 2 === 0 ? '#0f172a' : '#0369a1';
    ctx.fillRect(0, 0, 512, 64);
    ctx.fillStyle = hallNum % 2 === 0 ? '#e11d48' : '#38bdf8';
    ctx.fillRect(0, 56, 512, 8);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 24px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`AIRSHOW CHINA 2026 · 展馆 H${hallNum + 1}`, 256, 29);

    const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // Ceremonial Zhuhai Airshow 2026 Fabric Banner Texture (aviation swoosh + clean typography + woven sheen)
  function createAirshowBannerTexture(isRed) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 384;
    const ctx = c.getContext('2d');

    const g = ctx.createLinearGradient(0, 0, 256, 384);
    if (isRed) {
      g.addColorStop(0.0, '#be123c');
      g.addColorStop(0.55, '#e11d48');
      g.addColorStop(1.0, '#9f1239');
    } else {
      g.addColorStop(0.0, '#0369a1');
      g.addColorStop(0.55, '#0284c7');
      g.addColorStop(1.0, '#0c4a6e');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 384);

    // Crisp gold & white dynamic aviation jet-trail swooshes
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(-20, 310);
    ctx.quadraticCurveTo(110, 210, 276, 85);
    ctx.stroke();

    ctx.strokeStyle = isRed ? 'rgba(251, 191, 36, 0.92)' : 'rgba(56, 189, 248, 0.92)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-20, 330);
    ctx.quadraticCurveTo(120, 232, 276, 108);
    ctx.stroke();

    // Clean top & bottom accent trim
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.fillRect(0, 0, 256, 12);
    ctx.fillRect(0, 372, 256, 12);

    // Subtle Airshow 2026 emblem text
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = '700 32px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.fillText('珠海航展', 128, 72);
    ctx.font = '700 22px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.fillText('2026 · 30TH', 128, 108);

    const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createServiceRoadTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, 0, 128, 512);
    ctx.fillStyle = 'rgba(248,250,252,0.72)';
    ctx.fillRect(8, 0, 4, 512);
    ctx.fillRect(116, 0, 4, 512);
    ctx.fillStyle = 'rgba(250, 204, 21, 0.85)';
    for (let y = 24; y < 512; y += 96) {
      ctx.fillRect(62, y, 4, 48);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 46);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createMetalRoofTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#e8eef5';
    ctx.fillRect(0, 0, 256, 256);
    // Standing-seam brushed aluminum roof panels
    for (let x = 0; x < 256; x += 16) {
      ctx.fillStyle = 'rgba(100, 116, 139, 0.16)';
      ctx.fillRect(x, 0, 2, 256);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.fillRect(x + 2, 0, 2, 256);
    }
    for (let y = 0; y < 256; y += 64) {
      ctx.fillStyle = 'rgba(71, 85, 105, 0.12)';
      ctx.fillRect(0, y, 256, 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 4);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createContactShadowTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 14, 64, 64, 62);
    g.addColorStop(0.0, 'rgba(15, 23, 42, 0.42)');
    g.addColorStop(0.55, 'rgba(15, 23, 42, 0.20)');
    g.addColorStop(1.0, 'rgba(15, 23, 42, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }

  // High-detail alpha-cutout Palm Frond texture (curved rachis + 28 feathery leaflets for iconic Zhuhai coastal palms!)
  function createPalmFrondTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 128);

    // Central stem (rachis)
    ctx.strokeStyle = '#4f7a38';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(8, 64);
    ctx.quadraticCurveTo(130, 56, 248, 64);
    ctx.stroke();

    // Feathery individual palm leaflets along both sides
    for (let i = 0; i < 24; i += 1) {
      const t = i / 23;
      const sx = 18 + t * 222;
      const sy = 64 - Math.sin(t * Math.PI) * 5;
      const len = (1 - Math.abs(t - 0.42) * 1.15) * 52 + 8;
      const tone = i % 3 === 0 ? '#4e943e' : (i % 3 === 1 ? '#367030' : '#69ac4c');
      ctx.strokeStyle = tone;
      ctx.lineWidth = 5.4 - t * 1.6;
      ctx.lineCap = 'round';

      // Upper leaflet
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(sx + 10, sy - len * 0.55, sx + 22, sy - len);
      ctx.stroke();
      // Lower leaflet
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(sx + 10, sy + len * 0.55, sx + 22, sy + len);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // High-detail alpha-cutout Subtropical Leaf-Cluster texture (hundreds of layered sunlit/shaded leaves, zero smooth blobs!)
  function createLeafClusterTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 256);

    const greens = ['#265c3b', '#2f6f46', '#3c8550', '#4d9b58', '#65b363', '#7ec46c'];
    for (let i = 0; i < 260; i += 1) {
      const ang = Math.random() * Math.PI * 2;
      const rad = Math.pow(Math.random(), 0.65) * 96;
      const lx = 128 + Math.cos(ang) * rad;
      const ly = 128 + Math.sin(ang) * rad * 0.88;
      // Top leaves catch warm golden sunlight, bottom leaves sit in deeper emerald shadow
      const heightRatio = 1 - (ly / 256);
      const colorIdx = Math.min(greens.length - 1, Math.max(0, Math.floor(heightRatio * greens.length + (Math.random() - 0.5) * 2)));
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(Math.random() * Math.PI * 2);
      ctx.fillStyle = greens[colorIdx];
      ctx.beginPath();
      ctx.ellipse(0, 0, 11 + Math.random() * 8, 5 + Math.random() * 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function buildZhuhaiWorld(scene) {
    const worldGroup = new THREE.Group();
    scene.add(worldGroup);

    // Shared clean architectural PBR materials
    const whiteArchMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.38,
      metalness: 0.16,
      envMapIntensity: 1.25,
    });
    const metalRoofMat = new THREE.MeshStandardMaterial({
      map: createMetalRoofTexture(),
      roughness: 0.30,
      metalness: 0.42,
      envMapIntensity: 1.45,
    });
    const aoShadowMat = new THREE.MeshBasicMaterial({
      map: createContactShadowTexture(),
      transparent: true,
      depthWrite: false,
    });
    function addGroundAO(x, z, w, d) {
      const ao = new THREE.Mesh(new THREE.PlaneGeometry(w, d), aoShadowMat);
      ao.rotation.x = -Math.PI / 2;
      ao.position.set(x, 0.042, z);
      worldGroup.add(ao);
    }
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.28,
      metalness: 0.55,
      envMapIntensity: 1.45,
    });
    const darkSteelMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.42,
      metalness: 0.45,
    });
    const glassFacadeTex = createGlassFacadeTexture();
    const glassMat = new THREE.MeshStandardMaterial({
      map: glassFacadeTex,
      roughness: 0.12,
      metalness: 0.62,
      envMapIntensity: 1.85,
    });
    const concreteMat = new THREE.MeshStandardMaterial({
      map: createConcreteTexture(),
      roughness: 0.84,
      metalness: 0.04,
    });
    const accentRedMat = new THREE.MeshStandardMaterial({
      color: 0xe11d48,
      roughness: 0.42,
      metalness: 0.12,
    });
    const accentBlueMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.40,
      metalness: 0.14,
    });
    const yellowLineMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });

    // 1. Textured Concrete Apron, Taxiways & Parallel Taxi Lane (calibrated to true 1:7.5 aviation scale!)
    const apron = new THREE.Mesh(new THREE.PlaneGeometry(38, 340), concreteMat);
    apron.rotation.x = -Math.PI / 2;
    apron.position.set(-26, 0.02, -162);
    apron.receiveShadow = true;
    worldGroup.add(apron);

    // Main yellow apron taxi centerline running parallel to runway
    const parallelTaxiLine = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 320), yellowLineMat);
    parallelTaxiLine.rotation.x = -Math.PI / 2;
    parallelTaxiLine.position.set(-9.6, 0.036, -155);
    worldGroup.add(parallelTaxiLine);

    // Taxiway connector strips from apron to runway + hold-short markings
    for (let z = -30; z >= -270; z -= 80) {
      const conn = new THREE.Mesh(new THREE.PlaneGeometry(11, 4.4), concreteMat);
      conn.rotation.x = -Math.PI / 2;
      conn.position.set(-6.8, 0.024, z);
      conn.receiveShadow = true;
      worldGroup.add(conn);

      const yLine = new THREE.Mesh(new THREE.PlaneGeometry(10, 0.16), yellowLineMat);
      yLine.rotation.x = -Math.PI / 2;
      yLine.position.set(-7.2, 0.038, z);
      worldGroup.add(yLine);

      // Aviation runway hold-short yellow bar
      const holdBar = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 4.2), yellowLineMat);
      holdBar.rotation.x = -Math.PI / 2;
      holdBar.position.set(-4.6, 0.04, z);
      worldGroup.add(holdBar);
    }

    // Coastal Service Road running cleanly along the Zhuhai Bay seawall + sleek streetlights
    const coastalRoad = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 700),
      new THREE.MeshStandardMaterial({
        map: createServiceRoadTexture(),
        roughness: 0.68,
        metalness: 0.06,
      })
    );
    coastalRoad.rotation.x = -Math.PI / 2;
    coastalRoad.position.set(15.6, 0.026, -290);
    coastalRoad.receiveShadow = true;
    worldGroup.add(coastalRoad);

    const lampBulbMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
    for (let zS = 0; zS >= -340; zS -= 26) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.042, 1.8, 6), steelMat);
      pole.position.set(17.1, 0.9, zS);
      worldGroup.add(pole);

      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.04, 0.04), steelMat);
      arm.position.set(16.82, 1.78, zS);
      worldGroup.add(arm);

      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.1), lampBulbMat);
      lamp.position.set(16.6, 1.74, zS);
      worldGroup.add(lamp);
    }

    // 2. Zhuhai Airshow Center — Architectural Arched Pavilions (scaled to true ~32m grand hall proportions!)
    for (let i = 0; i < 4; i += 1) {
      const zPos = -36 - i * 28;
      const hallGroup = new THREE.Group();
      hallGroup.position.set(-28, 0, zPos);
      hallGroup.scale.setScalar(0.5);

      // Curved metallic-white standing-seam roof shell + grounded contact AO
      addGroundAO(-28, zPos, 16, 21);
      const roof = new THREE.Mesh(
        new THREE.CylinderGeometry(11.6, 11.6, 32, 24, 1, false, 0, Math.PI),
        metalRoofMat
      );
      roof.rotation.z = Math.PI / 2;
      roof.rotation.y = Math.PI / 2;
      roof.scale.set(1, 0.46, 1);
      roof.position.y = 4.5;
      roof.castShadow = true;
      roof.receiveShadow = true;
      hallGroup.add(roof);

      // Signature external structural steel arch ribs along the pavilion roof
      for (let r = -12; r <= 12; r += 6) {
        const rib = new THREE.Mesh(
          new THREE.TorusGeometry(11.72, 0.22, 8, 28, Math.PI),
          steelMat
        );
        rib.scale.set(1, 0.46, 1);
        rib.position.set(0, 4.5, r);
        hallGroup.add(rib);
      }

      // Mullioned glass curtain-wall base
      const glassWall = new THREE.Mesh(new THREE.BoxGeometry(22.4, 4.6, 31.2), glassMat);
      glassWall.position.y = 2.3;
      hallGroup.add(glassWall);

      // Crisp entrance awning & runway-facing "AIRSHOW CHINA 2026" signage fascia
      const signMat = new THREE.MeshStandardMaterial({
        map: createAirshowSignTexture(i),
        roughness: 0.35,
        metalness: 0.15,
      });
      const signBoard = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.45, 18.0), signMat);
      signBoard.position.set(11.55, 4.7, 0);
      hallGroup.add(signBoard);

      // Front architectural canopy overhang
      const overhang = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.22, 26), steelMat);
      overhang.position.set(12.2, 3.65, 0);
      hallGroup.add(overhang);

      worldGroup.add(hallGroup);
    }

    // 3. Jinwan Airport ATC Control Tower (true ~80m tower height relative to fighter jets!)
    const tower = new THREE.Group();
    tower.position.set(-18, 0, -88);
    tower.scale.setScalar(0.46);
    addGroundAO(-18, -88, 6.5, 6.5);

    const basePlinth = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.8, 1.4, 14), concreteMat);
    basePlinth.position.y = 0.7;
    tower.add(basePlinth);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 2.75, 16.5, 16), whiteArchMat);
    shaft.position.y = 9.2;
    shaft.castShadow = true;
    tower.add(shaft);

    const deck = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 2.4, 1.4, 16), whiteArchMat);
    deck.position.y = 18.0;
    deck.castShadow = true;
    tower.add(deck);

    // Observation gallery railing ring
    const rail = new THREE.Mesh(new THREE.TorusGeometry(4.15, 0.08, 8, 24), steelMat);
    rail.rotation.x = Math.PI / 2;
    rail.position.y = 19.1;
    tower.add(rail);

    const cab = new THREE.Mesh(new THREE.CylinderGeometry(4.35, 3.85, 2.8, 16), glassMat);
    cab.position.y = 19.9;
    tower.add(cab);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 4.75, 1.15, 16), whiteArchMat);
    cap.position.y = 21.85;
    cap.castShadow = true;
    tower.add(cap);

    // Rotating Airport Surveillance Radar (ASR) on tower roof!
    const radarPivot = new THREE.Group();
    radarPivot.position.y = 22.9;
    const radarPed = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.9, 8), darkSteelMat);
    radarPivot.add(radarPed);
    const radarDish = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.72, 0.24), whiteArchMat);
    radarDish.position.y = 0.65;
    radarPivot.add(radarDish);
    tower.add(radarPivot);

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.13, 3.8, 8), steelMat);
    mast.position.set(-1.3, 24.2, 0);
    tower.add(mast);

    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff2d55 });
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 12), beaconMat);
    beacon.position.set(-1.3, 26.2, 0);
    tower.add(beacon);

    worldGroup.add(tower);

    // 4. Spectator Grandstand (true ~15m canopy height relative to aircraft!)
    const grandstand = new THREE.Group();
    grandstand.position.set(-12.2, 0, -54);
    grandstand.scale.setScalar(0.46);
    addGroundAO(-13.2, -54, 6.5, 21);
    const tierMats = [accentBlueMat, whiteArchMat, accentRedMat, accentBlueMat];
    for (let step = 0; step < 4; step += 1) {
      const h = 0.55 + step * 0.48;
      const tier = new THREE.Mesh(new THREE.BoxGeometry(1.35, h, 36), whiteArchMat);
      tier.position.set(-step * 1.25, h * 0.5, 0);
      tier.castShadow = true;
      tier.receiveShadow = true;
      grandstand.add(tier);

      const seatStrip = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.16, 35.6), tierMats[step]);
      seatStrip.position.set(-step * 1.25 + 0.18, h + 0.08, 0);
      grandstand.add(seatStrip);
    }
    // Structural steel support columns for grandstand canopy
    for (let cz = -15; cz <= 15; cz += 7.5) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 5.2, 8), steelMat);
      col.position.set(-4.3, 2.6, cz);
      grandstand.add(col);
    }
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.24, 37.5), whiteArchMat);
    canopy.position.set(-2.1, 5.2, 0);
    canopy.rotation.z = -0.14;
    canopy.castShadow = true;
    grandstand.add(canopy);
    worldGroup.add(grandstand);

    // Festive Zhuhai Airshow Fabric Banners (tapered steel pole + finial + top crossbar + real rippling cloth mesh!)
    const bannerRedMat = new THREE.MeshStandardMaterial({
      map: createAirshowBannerTexture(true),
      roughness: 0.65,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });
    const bannerBlueMat = new THREE.MeshStandardMaterial({
      map: createAirshowBannerTexture(false),
      roughness: 0.65,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });
    const goldFinialMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.25,
      metalness: 0.85,
    });

    const flags = [];
    for (let i = 0; i < 10; i += 1) {
      const zF = -12 - i * 18;
      const poleGroup = new THREE.Group();
      poleGroup.position.set(-7.6, 0, zF);
      poleGroup.scale.setScalar(0.42);

      // Concrete/steel base collar
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.28, 10), darkSteelMat);
      collar.position.y = 0.14;
      poleGroup.add(collar);

      // Sleek tapered stainless-steel pole
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.072, 5.1, 10), steelMat);
      pole.position.y = 2.55;
      pole.castShadow = true;
      poleGroup.add(pole);

      // Gold decorative ball finial on top
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 10), goldFinialMat);
      finial.position.y = 5.16;
      poleGroup.add(finial);

      // Horizontal top crossbar arm holding the banner cleanly
      const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.05, 8), steelMat);
      crossbar.rotation.x = Math.PI / 2;
      crossbar.position.set(0, 4.92, 0.54);
      poleGroup.add(crossbar);

      // Subdivided cloth banner mesh for realistic real-time wind rippling
      const clothGeo = new THREE.PlaneGeometry(0.96, 1.62, 8, 12);
      // Orient cloth along +Z from pole (x = 0) and shift so left edge attaches directly to pole
      clothGeo.rotateY(Math.PI / 2);
      const posAttr = clothGeo.attributes.position;
      const basePos = new Float32Array(posAttr.array.length);
      for (let v = 0; v < posAttr.count; v += 1) {
        const zLocal = posAttr.getZ(v) + 0.52; // 0.04 (pole) -> 1.00 (free edge)
        const yLocal = posAttr.getY(v);
        posAttr.setZ(v, zLocal);
        basePos[v * 3] = 0;
        basePos[v * 3 + 1] = yLocal;
        basePos[v * 3 + 2] = zLocal;
      }
      const banner = new THREE.Mesh(clothGeo, i % 2 === 0 ? bannerRedMat : bannerBlueMat);
      banner.position.set(0, 4.08, 0);
      banner.castShadow = true;
      poleGroup.add(banner);

      worldGroup.add(poleGroup);
      flags.push({ geo: clothGeo, basePos, phase: i * 0.85 });
    }

    // 5. Iconic Hong Kong–Zhuhai–Macao Bridge (港珠澳大桥) stretching across the shimmering right bay!
    const bridge = new THREE.Group();
    const bridgeX = 44;
    const bridgeY = 3.2;

    const deckMesh = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.56, 520), whiteArchMat);
    deckMesh.position.set(bridgeX, bridgeY, -210);
    bridge.add(deckMesh);

    for (let zP = 10; zP >= -440; zP -= 24) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(1.1, bridgeY + 0.8, 0.9), whiteArchMat);
      pier.position.set(bridgeX, bridgeY * 0.5 - 0.4, zP);
      bridge.add(pier);
    }

    const cableMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.68 });
    const pylonZs = [-80, -170, -260];
    pylonZs.forEach((pz) => {
      const pylon = new THREE.Group();
      pylon.position.set(bridgeX, 0, pz);
      pylon.scale.setScalar(0.68);

      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.9, 25, 1.2), whiteArchMat);
      legL.position.set(-1.9, 12.5, 0);
      legL.rotation.z = -0.05;
      pylon.add(legL);

      const legR = new THREE.Mesh(new THREE.BoxGeometry(0.9, 25, 1.2), whiteArchMat);
      legR.position.set(1.9, 12.5, 0);
      legR.rotation.z = 0.05;
      pylon.add(legR);

      [11, 18, 23.5].forEach((cy) => {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.9, 1.1), whiteArchMat);
        beam.position.set(0, cy, 0);
        pylon.add(beam);
      });

      const cablePts = [];
      for (let c = 1; c <= 5; c += 1) {
        const topY = 14 + c * 2.0;
        const deckOff = c * 7.2;
        cablePts.push(new THREE.Vector3(-1.5, topY, 0), new THREE.Vector3(-1.8, bridgeY + 0.3, deckOff));
        cablePts.push(new THREE.Vector3(-1.5, topY, 0), new THREE.Vector3(-1.8, bridgeY + 0.3, -deckOff));
        cablePts.push(new THREE.Vector3(1.5, topY, 0), new THREE.Vector3(1.8, bridgeY + 0.3, deckOff));
        cablePts.push(new THREE.Vector3(1.5, topY, 0), new THREE.Vector3(1.8, bridgeY + 0.3, -deckOff));
      }
      const cableGeo = new THREE.BufferGeometry().setFromPoints(cablePts);
      pylon.add(new THREE.LineSegments(cableGeo, cableMat));

      bridge.add(pylon);
    });
    worldGroup.add(bridge);

    // 6. Natural Rolling Zhuhai Coastal Islands & Hills (smooth multi-lobe ridges strictly off to LEFT & RIGHT!)
    const islandMat = new THREE.MeshStandardMaterial({
      color: 0x5c8b78,
      roughness: 0.94,
      metalness: 0.02,
    });
    const islandSpecs = [
      { x: 148, z: -140, rx: 34, ry: 12, rz: 48 },
      { x: 188, z: -270, rx: 52, ry: 19, rz: 66 },
      { x: 146, z: -410, rx: 44, ry: 15, rz: 58 },
      { x: -148, z: -170, rx: 56, ry: 21, rz: 74 },
      { x: -175, z: -340, rx: 66, ry: 25, rz: 88 },
    ];
    const hillGeo = new THREE.SphereGeometry(1, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55);
    islandSpecs.forEach((is) => {
      const mainHill = new THREE.Mesh(hillGeo, islandMat);
      mainHill.scale.set(is.rx, is.ry, is.rz);
      mainHill.position.set(is.x, -0.5, is.z);
      worldGroup.add(mainHill);

      const shoulder = new THREE.Mesh(hillGeo, islandMat);
      shoulder.scale.set(is.rx * 0.65, is.ry * 0.68, is.rz * 0.62);
      shoulder.position.set(is.x + is.rx * 0.35, -0.5, is.z - is.rz * 0.25);
      worldGroup.add(shoulder);
    });

    // 7. Authentic Runway End Blast Pad (黄色防吹坪/停止道) + Over-Water Approach Light Pier (进近灯光带)
    const blastPad = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 18), concreteMat);
    blastPad.rotation.x = -Math.PI / 2;
    blastPad.position.set(0, 0.035, -350);
    worldGroup.add(blastPad);

    for (let k = 0; k < 3; k += 1) {
      const cz = -344 - k * 5.0;
      const chevL = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 3.4), yellowLineMat);
      chevL.rotation.x = -Math.PI / 2;
      chevL.rotation.z = -0.68;
      chevL.position.set(-1.35, 0.045, cz);
      worldGroup.add(chevL);

      const chevR = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 3.4), yellowLineMat);
      chevR.rotation.x = -Math.PI / 2;
      chevR.rotation.z = 0.68;
      chevR.position.set(1.35, 0.045, cz);
      worldGroup.add(chevR);
    }

    const approachLightGeo = new THREE.SphereGeometry(0.14, 8, 8);
    const approachWhiteMat = new THREE.MeshBasicMaterial({ color: 0xfffbeb });
    const approachRedMat = new THREE.MeshBasicMaterial({ color: 0xfb7185 });
    for (let row = 0; row < 5; row += 1) {
      const az = -364 - row * 15;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(row === 0 ? 6.2 : 3.6, 0.1, 0.16), whiteArchMat);
      bar.position.set(0, 0.35, az);
      worldGroup.add(bar);

      const offsets = row === 0 ? [-2.7, -1.35, 0, 1.35, 2.7] : [-1.4, 0, 1.4];
      offsets.forEach((ox) => {
        const bulb = new THREE.Mesh(approachLightGeo, row === 0 ? approachRedMat : approachWhiteMat);
        bulb.position.set(ox, 0.48, az);
        worldGroup.add(bulb);
      });
    }

    // 8. Glowing Runway Edge & Approach Lights (aligned cleanly with 6.8-wide runway!)
    const edgeLightGeo = new THREE.SphereGeometry(0.10, 8, 8);
    const edgeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xfffbeb });
    const edgeAmberMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    for (let zL = 4; zL >= -340; zL -= 16) {
      const mat = zL < -250 ? edgeAmberMat : edgeWhiteMat;
      const lDot = new THREE.Mesh(edgeLightGeo, mat);
      lDot.position.set(-3.8, 0.16, zL);
      worldGroup.add(lDot);

      const rDot = new THREE.Mesh(edgeLightGeo, mat);
      rDot.position.set(3.8, 0.16, zL);
      worldGroup.add(rDot);
    }

    // 9. Authentic Zhuhai Subtropical Coastal Palms & Layered Foliage Trees (alpha-cutout leaves, zero lollipop blobs!)
    const palmTrunkMat = new THREE.MeshStandardMaterial({ color: 0x7c6a58, roughness: 0.92 });
    const barkMat = new THREE.MeshStandardMaterial({ color: 0x594537, roughness: 0.94 });
    const palmFrondTex = createPalmFrondTexture();
    const palmFrondMat = new THREE.MeshStandardMaterial({
      map: palmFrondTex,
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      roughness: 0.78,
      metalness: 0.02,
    });
    const leafClusterTex = createLeafClusterTexture();
    const leafCardMat = new THREE.MeshStandardMaterial({
      map: leafClusterTex,
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      roughness: 0.82,
      metalness: 0.02,
    });

    // Build a curved arched horizontal palm frond geometry (rotateX first so width stays in Z while Y arches!)
    const frondGeo = new THREE.PlaneGeometry(2.9, 1.55, 8, 2);
    frondGeo.rotateX(-Math.PI / 2);
    const fPos = frondGeo.attributes.position;
    for (let i = 0; i < fPos.count; i += 1) {
      const fx = fPos.getX(i) + 1.45; // 0 -> 2.9 outward from crown
      const fz = fPos.getZ(i);        // -0.775 -> +0.775 leaflet spread width
      const t = fx / 2.9;
      fPos.setX(i, fx);
      // Graceful upward arch, natural coastal droop at tip, plus slight V-fold across leaflets
      fPos.setY(i, Math.sin(t * Math.PI * 0.85) * 0.58 - t * t * 0.68 - Math.abs(fz) * 0.22);
    }
    frondGeo.computeVertexNormals();

    const palmCrowns = [];
    function addCoastalPalm(x, z, s, seed) {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      const lean = ((seed % 5) - 2) * 0.045;
      // 3-segment gently curved palm trunk
      let curX = 0;
      let curY = 0;
      for (let seg = 0; seg < 3; seg += 1) {
        const segH = 1.55 * s;
        const rBot = (0.16 - seg * 0.03) * s;
        const rTop = (0.13 - seg * 0.025) * s;
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, segH, 7), palmTrunkMat);
        trunk.position.set(curX + lean * seg * 0.45, curY + segH * 0.5, 0);
        trunk.rotation.z = -lean * (seg + 0.5);
        trunk.castShadow = true;
        g.add(trunk);
        curX += Math.sin(lean * (seg + 0.5)) * segH * 0.65;
        curY += segH * 0.98;
      }

      // Lush crown of 9 arched feathery fronds
      const crown = new THREE.Group();
      crown.position.set(curX, curY, 0);
      for (let f = 0; f < 9; f += 1) {
        const frond = new THREE.Mesh(frondGeo, palmFrondMat);
        frond.rotation.y = (f / 9) * Math.PI * 2 + seed * 0.4;
        frond.rotation.z = (f % 2 === 0 ? 0.14 : -0.06);
        frond.scale.setScalar(s * (0.88 + (f % 3) * 0.08));
        frond.castShadow = true;
        crown.add(frond);
      }
      g.add(crown);
      palmCrowns.push({ mesh: crown, phase: seed * 0.9 });

      addGroundAO(x, z, 3.2 * s, 3.2 * s);
      worldGroup.add(g);
    }

    // Layered alpha-cutout subtropical banyan/camphor tree with forked branches & multi-angle foliage cards
    const leafCardGeo = new THREE.PlaneGeometry(2.3, 2.3);
    function addFoliageTree(x, z, s, seed) {
      const g = new THREE.Group();
      g.position.set(x, 0, z);

      // Main trunk + 3 natural forked boughs
      const mainTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * s, 0.24 * s, 1.8 * s, 7), barkMat);
      mainTrunk.position.y = 0.9 * s;
      mainTrunk.castShadow = true;
      g.add(mainTrunk);

      for (let b = 0; b < 3; b += 1) {
        const ang = (b / 3) * Math.PI * 2 + seed;
        const bough = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * s, 0.12 * s, 1.3 * s, 6), barkMat);
        bough.position.set(Math.cos(ang) * 0.35 * s, 1.95 * s, Math.sin(ang) * 0.35 * s);
        bough.rotation.z = -Math.cos(ang) * 0.55;
        bough.rotation.x = Math.sin(ang) * 0.55;
        g.add(bough);
      }

      // 8 criss-crossing layered leaf-cluster cards forming a rich, natural, airy foliage crown
      const offsets = [
        [0, 2.75, 0, 1.15],
        [-0.65, 2.45, 0.35, 0.95],
        [0.68, 2.50, -0.25, 0.95],
        [0.18, 2.35, 0.65, 0.90],
        [-0.25, 2.40, -0.62, 0.92],
        [0.45, 3.05, 0.22, 0.82],
        [-0.42, 2.98, -0.18, 0.84],
        [0.0, 3.22, 0.0, 0.78],
      ];
      offsets.forEach(([ox, oy, oz, sc], idx) => {
        const card = new THREE.Mesh(leafCardGeo, leafCardMat);
        card.position.set(ox * s, oy * s, oz * s);
        card.rotation.y = (idx * 0.85) + seed;
        card.rotation.x = (idx % 2 === 0 ? 0.18 : -0.15);
        card.scale.setScalar(s * sc);
        card.castShadow = true;
        g.add(card);
      });

      addGroundAO(x, z, 4.2 * s, 4.2 * s);
      worldGroup.add(g);
    }

    // Iconic Zhuhai coastal palms lining the right seaside service road (true ~14m height!)
    for (let zT = -12; zT >= -310; zT -= 15) {
      addCoastalPalm(12.6 + (Math.abs(zT) % 3) * 0.22, zT, 0.46 + (Math.abs(zT) % 4) * 0.04, Math.abs(zT));
    }
    // Lush subtropical foliage trees framing the left Airshow pavilions & grandstand (true ~13-16m height!)
    [-18, -36, -68, -98, -132, -168, -205].forEach((zT, idx) => {
      addFoliageTree(-10.8 - (idx % 2) * 1.6, zT, 0.56 + (idx % 3) * 0.07, idx + 1);
      addFoliageTree(-40 - (idx % 3) * 2.5, zT - 8, 0.68 + (idx % 2) * 0.1, idx + 7);
    });

    // 10. Animated Orange-and-White Aviation Windsock near runway threshold (true ~10m pole!)
    const windsockGroup = new THREE.Group();
    windsockGroup.position.set(5.8, 0, -15);
    windsockGroup.scale.setScalar(0.36);
    const wsPole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 4.2, 8), whiteArchMat);
    wsPole.position.y = 2.1;
    windsockGroup.add(wsPole);
    const wsPivot = new THREE.Group();
    wsPivot.position.set(0, 4.1, 0);
    const wsOrange = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.65 });
    for (let s = 0; s < 4; s += 1) {
      const seg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28 - s * 0.04, 0.24 - s * 0.04, 0.45, 10),
        s % 2 === 0 ? wsOrange : whiteArchMat
      );
      seg.rotation.z = Math.PI / 2;
      seg.position.set(0.32 + s * 0.42, -s * 0.04, 0);
      wsPivot.add(seg);
    }
    windsockGroup.add(wsPivot);
    worldGroup.add(windsockGroup);

    return {
      update(nowMs) {
        // Gentle aviation strobe pulse on ATC Tower beacon
        const pulse = 0.5 + 0.5 * Math.sin(nowMs * 0.006);
        beaconMat.color.setRGB(1.0, 0.15 + pulse * 0.25, 0.25 + pulse * 0.2);
        beacon.scale.setScalar(0.85 + pulse * 0.35);

        // Live rotating airport radar dish on Jinwan ATC Tower
        radarPivot.rotation.y = nowMs * 0.0014;

        // Realistic vertex-wave sea-breeze rippling on Airshow fabric banners!
        const t = nowMs * 0.004;
        for (let i = 0; i < flags.length; i += 1) {
          const fl = flags[i];
          const pos = fl.geo.attributes.position;
          const bp = fl.basePos;
          for (let v = 0; v < pos.count; v += 1) {
            const z0 = bp[v * 3 + 2];
            const y0 = bp[v * 3 + 1];
            // Pinned at pole (z0 ~ 0.04) and top bar (y0 ~ +0.81), ripples smoothly toward lower free corner!
            const u = Math.max(0, (z0 - 0.04) / 0.96);
            const drop = Math.max(0, (0.81 - y0) / 1.62);
            const amp = (0.04 + drop * 0.14) * u;
            const wave = Math.sin(t * 1.85 + fl.phase - u * 4.2 - drop * 2.4) * amp;
            pos.setX(v, wave);
          }
          pos.needsUpdate = true;
        }
        wsPivot.rotation.y = -0.35 + Math.sin(t * 1.4) * 0.22;
        for (let i = 0; i < palmCrowns.length; i += 1) {
          palmCrowns[i].mesh.rotation.z = Math.sin(t * 0.7 + palmCrowns[i].phase) * 0.045;
        }
      },
    };
  }

  global.ZhuhaiWorld = { build: buildZhuhaiWorld };
})(window);
