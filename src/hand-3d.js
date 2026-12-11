(function (global) {
  'use strict';

  const BONE_PAIR_MAP = [
    ['thumb-metacarpal', 0, 1],
    ['thumb-phalanx-proximal', 1, 2],
    ['thumb-phalanx-distal', 2, 3],
    ['thumb-tip', 3, 4],
    ['index-finger-metacarpal', 0, 5],
    ['index-finger-phalanx-proximal', 5, 6],
    ['index-finger-phalanx-intermediate', 6, 7],
    ['index-finger-phalanx-distal', 7, 8],
    ['index-finger-tip', 7, 8],
    ['middle-finger-metacarpal', 0, 9],
    ['middle-finger-phalanx-proximal', 9, 10],
    ['middle-finger-phalanx-intermediate', 10, 11],
    ['middle-finger-phalanx-distal', 11, 12],
    ['middle-finger-tip', 11, 12],
    ['ring-finger-metacarpal', 0, 13],
    ['ring-finger-phalanx-proximal', 13, 14],
    ['ring-finger-phalanx-intermediate', 14, 15],
    ['ring-finger-phalanx-distal', 15, 16],
    ['ring-finger-tip', 15, 16],
    ['pinky-finger-metacarpal', 0, 17],
    ['pinky-finger-phalanx-proximal', 17, 18],
    ['pinky-finger-phalanx-intermediate', 18, 19],
    ['pinky-finger-phalanx-distal', 19, 20],
    ['pinky-finger-tip', 19, 20],
  ];

  const FINGER_CHAINS = [
    ['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip'],
    ['index-finger-metacarpal', 'index-finger-phalanx-proximal', 'index-finger-phalanx-intermediate', 'index-finger-phalanx-distal', 'index-finger-tip'],
    ['middle-finger-metacarpal', 'middle-finger-phalanx-proximal', 'middle-finger-phalanx-intermediate', 'middle-finger-phalanx-distal', 'middle-finger-tip'],
    ['ring-finger-metacarpal', 'ring-finger-phalanx-proximal', 'ring-finger-phalanx-intermediate', 'ring-finger-phalanx-distal', 'ring-finger-tip'],
    ['pinky-finger-metacarpal', 'pinky-finger-phalanx-proximal', 'pinky-finger-phalanx-intermediate', 'pinky-finger-phalanx-distal', 'pinky-finger-tip'],
  ];

  const NEXT_ORDER = [
    'thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip',
    'index-finger-metacarpal', 'index-finger-phalanx-proximal', 'index-finger-phalanx-intermediate', 'index-finger-phalanx-distal', 'index-finger-tip',
    'middle-finger-metacarpal', 'middle-finger-phalanx-proximal', 'middle-finger-phalanx-intermediate', 'middle-finger-phalanx-distal', 'middle-finger-tip',
    'ring-finger-metacarpal', 'ring-finger-phalanx-proximal', 'ring-finger-phalanx-intermediate', 'ring-finger-phalanx-distal', 'ring-finger-tip',
    'pinky-finger-metacarpal', 'pinky-finger-phalanx-proximal', 'pinky-finger-phalanx-intermediate', 'pinky-finger-phalanx-distal', 'pinky-finger-tip',
  ];

  function findNextBoneName(name) {
    const idx = NEXT_ORDER.indexOf(name);
    return idx >= 0 && idx + 1 < NEXT_ORDER.length ? NEXT_ORDER[idx + 1] : name;
  }

  // Right-hand anatomical keyframe poses in first-person view:
  // Wrist at bottom (-Y), fingers up (+Y), thumb on left (-X), pinky on right (+X),
  // PALM faces -Z (into the 3D scene toward the paper plane), BACK OF HAND faces +Z (toward viewer).
  function makeProceduralPose(poseType) {
    const pts = [
      [0.0, -0.44, 0.0],     // 0 wrist
      [-0.17, -0.32, -0.05], // 1 thumb cmc
      [-0.29, -0.17, -0.09], // 2 thumb mcp
      [-0.37, -0.01, -0.11], // 3 thumb ip
      [-0.43, 0.13, -0.13],  // 4 thumb tip

      [-0.18, -0.02, -0.01], // 5 index mcp
      [-0.20, 0.19, -0.02],  // 6 index pip
      [-0.21, 0.35, -0.03],  // 7 index dip
      [-0.22, 0.48, -0.04],  // 8 index tip

      [-0.05, 0.02, 0.0],    // 9 middle mcp
      [-0.05, 0.24, -0.01],  // 10 middle pip
      [-0.05, 0.42, -0.02],  // 11 middle dip
      [-0.05, 0.55, -0.03],  // 12 middle tip

      [0.08, 0.00, 0.01],    // 13 ring mcp
      [0.09, 0.20, 0.0],     // 14 ring pip
      [0.10, 0.36, -0.01],   // 15 ring dip
      [0.11, 0.48, -0.02],   // 16 ring tip

      [0.20, -0.06, 0.02],   // 17 pinky mcp
      [0.23, 0.11, 0.01],    // 18 pinky pip
      [0.25, 0.23, 0.0],     // 19 pinky dip
      [0.27, 0.34, -0.01],   // 20 pinky tip
    ];

    if (poseType === 'pinch') {
      // Curl fingers naturally toward PALM side (-Z)
      pts[2] = [-0.23, -0.18, -0.14];
      pts[3] = [-0.20, -0.03, -0.24];
      pts[4] = [-0.14, 0.10, -0.30];

      pts[6] = [-0.18, 0.14, -0.15];
      pts[7] = [-0.16, 0.17, -0.26];
      pts[8] = [-0.13, 0.12, -0.30];

      pts[10] = [-0.04, 0.18, -0.12];
      pts[11] = [-0.04, 0.14, -0.22];
      pts[12] = [-0.04, 0.05, -0.23];

      pts[14] = [0.08, 0.14, -0.11];
      pts[15] = [0.08, 0.10, -0.20];
      pts[16] = [0.08, 0.02, -0.21];

      pts[18] = [0.20, 0.06, -0.09];
      pts[19] = [0.19, 0.02, -0.16];
      pts[20] = [0.18, -0.04, -0.17];
    } else if (poseType === 'fist') {
      // Tightly clenched fist toward palm side (-Z) for runway throttle-up demo
      pts[2] = [-0.22, -0.18, -0.14];
      pts[3] = [-0.14, -0.05, -0.24];
      pts[4] = [-0.02, 0.02, -0.26];

      pts[6] = [-0.18, 0.10, -0.16];
      pts[7] = [-0.16, 0.04, -0.25];
      pts[8] = [-0.15, -0.06, -0.20];

      pts[10] = [-0.05, 0.12, -0.17];
      pts[11] = [-0.05, 0.04, -0.26];
      pts[12] = [-0.05, -0.07, -0.20];

      pts[14] = [0.08, 0.10, -0.16];
      pts[15] = [0.08, 0.03, -0.24];
      pts[16] = [0.08, -0.07, -0.19];

      pts[18] = [0.19, 0.04, -0.13];
      pts[19] = [0.18, -0.02, -0.20];
      pts[20] = [0.17, -0.09, -0.15];
    } else if (poseType === 'ok') {
      // OK gesture: thumb + index meet in a clean circle, middle/ring/pinky stand upright & spread!
      pts[2] = [-0.23, -0.17, -0.13];
      pts[3] = [-0.20, -0.02, -0.22];
      pts[4] = [-0.14, 0.10, -0.26];

      pts[6] = [-0.19, 0.14, -0.14];
      pts[7] = [-0.17, 0.17, -0.23];
      pts[8] = [-0.14, 0.11, -0.26];

      // Middle, ring, pinky straight and slightly fanned
      pts[10] = [-0.04, 0.25, -0.01];
      pts[11] = [-0.03, 0.43, -0.02];
      pts[12] = [-0.02, 0.56, -0.03];

      pts[14] = [0.11, 0.21, 0.0];
      pts[15] = [0.14, 0.37, -0.01];
      pts[16] = [0.16, 0.49, -0.02];

      pts[18] = [0.26, 0.11, 0.01];
      pts[19] = [0.31, 0.23, 0.0];
      pts[20] = [0.35, 0.34, -0.01];
    } else if (poseType === 'spread') {
      // Wide open 5-finger spread
      pts[3] = [-0.44, -0.01, -0.10];
      pts[4] = [-0.54, 0.12, -0.12];
      pts[6] = [-0.26, 0.19, -0.02];
      pts[7] = [-0.31, 0.36, -0.03];
      pts[8] = [-0.35, 0.49, -0.04];
      pts[14] = [0.13, 0.20, 0.0];
      pts[15] = [0.16, 0.37, -0.01];
      pts[16] = [0.19, 0.49, -0.02];
      pts[18] = [0.28, 0.10, 0.01];
      pts[19] = [0.33, 0.22, 0.0];
      pts[20] = [0.38, 0.33, -0.01];
    }

    return pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  }

  const POSE_OPEN = makeProceduralPose('open');
  const POSE_PINCH = makeProceduralPose('pinch');
  const POSE_FIST = makeProceduralPose('fist');
  const POSE_OK = makeProceduralPose('ok');
  const POSE_SPREAD = makeProceduralPose('spread');

  class Hand3D {
    constructor(scene, options) {
      const opts = options || {};
      this.isGhost = Boolean(opts.ghost);
      this.glbUrl = opts.glbUrl || './assets/hand_right.data';
      this.group = new THREE.Group();
      this.group.visible = false;

      // Clean low-poly sculpted hand material
      this.skinMat = this.isGhost
        ? new THREE.MeshLambertMaterial({
            color: 0x38bdf8,
            emissive: 0x0284c7,
            emissiveIntensity: 0.32,
            transparent: true,
            opacity: 0.52,
            depthWrite: false,
          })
        : new THREE.MeshLambertMaterial({
            color: 0xf5d9c0,
            emissive: 0x120804,
          });

      this.armatureScale = 4.6;
      this.armatureRoot = null;
      this.skinnedMesh = null;
      this.bones = {};
      this.restData = {};
      this.flexSign = -1;
      this.glbReady = false;
      this.filteredLocal = Array.from({ length: 21 }, () => new THREE.Vector3());
      this.localReady = false;

      // Subtle pinch halo ring
      this.pinchHalo = new THREE.Mesh(
        new THREE.RingGeometry(0.08, 0.12, 24),
        new THREE.MeshBasicMaterial({
          color: 0x0ea5e9,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      this.group.add(this.pinchHalo);

      // Scratch math objects
      this._vA = new THREE.Vector3();
      this._vB = new THREE.Vector3();
      this._vN = new THREE.Vector3();
      this._vDir = new THREE.Vector3();
      this._vBoneN = new THREE.Vector3();
      this._vR = new THREE.Vector3();
      this._vJointPos = new THREE.Vector3();
      this._vRestN = new THREE.Vector3();
      this._vPalmSide = new THREE.Vector3();
      this._vPrevDir = new THREE.Vector3();
      this._vPerp = new THREE.Vector3();
      this._vLat = new THREE.Vector3();
      this._mBasis = new THREE.Matrix4();
      this._mRestBasis = new THREE.Matrix4();
      this._qPalm = new THREE.Quaternion();
      this._qDelta = new THREE.Quaternion();
      this._qChain = new THREE.Quaternion();
      this._qStep = new THREE.Quaternion();
      this._qBone = new THREE.Quaternion();

      scene.add(this.group);
      this.loadGlb();
    }

    loadGlb() {
      if (!THREE.GLTFLoader) return;
      const loader = new THREE.GLTFLoader();
      loader.load(
        this.glbUrl,
        (gltf) => {
          const root = gltf.scene.children[0];
          root.scale.setScalar(this.armatureScale);
          const skinned = root.getObjectByProperty('isSkinnedMesh', true);
          if (skinned) {
            this.skinnedMesh = skinned;
            skinned.material = this.skinMat;
            skinned.castShadow = !this.isGhost;
            skinned.receiveShadow = !this.isGhost;
            skinned.frustumCulled = false;
          }

          root.updateMatrixWorld(true);
          const names = ['wrist', ...BONE_PAIR_MAP.map((x) => x[0])];
          for (let i = 0; i < names.length; i += 1) {
            const b = root.getObjectByName(names[i]);
            if (b) this.bones[names[i]] = b;
          }

          if (
            this.bones.wrist &&
            this.bones['middle-finger-metacarpal'] &&
            this.bones['index-finger-metacarpal'] &&
            this.bones['pinky-finger-metacarpal']
          ) {
            const wP = this.bones.wrist.position;
            const mP = this.bones['middle-finger-metacarpal'].position;
            const iP = this.bones['index-finger-metacarpal'].position;
            const pP = this.bones['pinky-finger-metacarpal'].position;
            const yRest = new THREE.Vector3().subVectors(mP, wP).normalize();
            const xRest = new THREE.Vector3().subVectors(pP, iP).normalize();
            const zRest = new THREE.Vector3().crossVectors(xRest, yRest).normalize();
            xRest.crossVectors(yRest, zRest).normalize();
            this._vRestN.copy(zRest);
            this._mRestBasis.makeBasis(xRest, yRest, zRest);
            this.restData.wrist = {
              quat: this.bones.wrist.quaternion.clone(),
              basisInv: new THREE.Quaternion().setFromRotationMatrix(this._mRestBasis).invert(),
            };
          }

          const wristPos = this.bones.wrist ? this.bones.wrist.position : new THREE.Vector3();
          const restPalmN = this._vRestN.lengthSq() > 0.1 ? this._vRestN : new THREE.Vector3(0, 0, 1);

          for (let i = 0; i < BONE_PAIR_MAP.length; i += 1) {
            const [name, mpA, mpB] = BONE_PAIR_MAP[i];
            const b = this.bones[name];
            if (!b) continue;
            const nextName = name.endsWith('-tip') ? name : findNextBoneName(name);
            const nb = this.bones[nextName];
            const restDir = new THREE.Vector3(0, 1, 0);
            let restLen = 0.018;
            if (nb && nb !== b) {
              restDir.subVectors(nb.position, b.position);
              const len = restDir.length();
              if (len > 1e-5) {
                restLen = len;
                restDir.divideScalar(len);
              }
            } else if (name.endsWith('-tip')) {
              const prevName = name.replace('-tip', '-phalanx-distal');
              const pb = this.bones[prevName];
              if (pb) {
                restDir.subVectors(b.position, pb.position);
                if (restDir.lengthSq() > 1e-6) restDir.normalize();
              }
            }

            const rRight = new THREE.Vector3().crossVectors(restDir, restPalmN);
            if (rRight.lengthSq() < 1e-4) rRight.set(1, 0, 0).crossVectors(restDir, rRight);
            rRight.normalize();
            const rNorm = new THREE.Vector3().crossVectors(rRight, restDir).normalize();
            const rMat = new THREE.Matrix4().makeBasis(rRight, restDir, rNorm);

            this.restData[name] = {
              pos: b.position.clone(),
              offsetFromWrist: b.position.clone().sub(wristPos),
              quat: b.quaternion.clone(),
              dir: restDir,
              len: restLen,
              basisInv: new THREE.Quaternion().setFromRotationMatrix(rMat).invert(),
              mpA,
              mpB,
            };
          }

          const zR = this._vRestN.lengthSq() > 0.1 ? this._vRestN : new THREE.Vector3(0, 0, 1);
          const thumbTip = this.bones['thumb-tip'];
          const wBone = this.bones.wrist;
          const thumbDot =
            thumbTip && wBone
              ? new THREE.Vector3().subVectors(thumbTip.position, wBone.position).dot(zR)
              : -1;
          this.flexSign = Math.abs(thumbDot) > 1e-4 ? Math.sign(thumbDot) : -1;

          this.armatureRoot = root;
          this.group.add(root);
          this.glbReady = true;
        },
        undefined,
        () => {}
      );
    }

    setVisible(v) {
      const next = Boolean(v);
      if (!next && this.group.visible) {
        this.localReady = false;
      }
      this.group.visible = next;
    }

    applyPoints(currPts, pinching) {
      if (!this.glbReady || !this.armatureRoot) return;

      const invS = 1 / this.armatureScale;

      // Palm basis: Y = wrist->middle, X = index->pinky, Z = X cross Y
      this._vA.subVectors(currPts[9], currPts[0]);
      if (this._vA.lengthSq() > 1e-6) this._vA.normalize();
      else this._vA.set(0, 1, 0);

      this._vB.subVectors(currPts[17], currPts[5]);
      if (this._vB.lengthSq() > 1e-6) this._vB.normalize();
      else this._vB.set(1, 0, 0);

      this._vN.crossVectors(this._vB, this._vA);
      if (this._vN.lengthSq() > 1e-6) this._vN.normalize();
      else this._vN.set(0, 0, 1);

      this._vB.crossVectors(this._vA, this._vN).normalize();
      this._mBasis.makeBasis(this._vB, this._vA, this._vN);
      this._qPalm.setFromRotationMatrix(this._mBasis);

      if (this.bones.wrist && this.restData.wrist) {
        this.bones.wrist.position.copy(currPts[0]).multiplyScalar(invS);
        this._qDelta.copy(this._qPalm).multiply(this.restData.wrist.basisInv);
        this.bones.wrist.quaternion.copy(this._qDelta).multiply(this.restData.wrist.quat);
      }

      const palmSide = this._vPalmSide.copy(this._vN).multiplyScalar(this.flexSign);
      const prevDir = this._vPrevDir;
      const perp = this._vPerp;
      const lat = this._vLat;
      const wristPos = this.bones.wrist ? this.bones.wrist.position : this._vJointPos.set(0, 0, 0);
      const wristRotDelta = this._qDelta;

      for (let c = 0; c < FINGER_CHAINS.length; c += 1) {
        const chain = FINGER_CHAINS[c];
        const isThumb = c === 0;
        const rootRd = this.restData[chain[0]];
        if (!rootRd) continue;

        this._qChain.copy(wristRotDelta);
        this._vJointPos.copy(rootRd.offsetFromWrist).applyQuaternion(wristRotDelta).add(wristPos);

        for (let j = 0; j < chain.length; j += 1) {
          const name = chain[j];
          const b = this.bones[name];
          const rd = this.restData[name];
          if (!b || !rd) continue;

          b.position.copy(this._vJointPos);
          this._vDir.subVectors(currPts[rd.mpB], currPts[rd.mpA]);
          if (this._vDir.lengthSq() > 1e-6) {
            this._vDir.normalize();
          } else {
            this._vDir.copy(rd.dir).applyQuaternion(this._qChain).normalize();
          }

          if (!isThumb && name.endsWith('-tip')) {
            this._vDir.copy(prevDir);
          } else if (!isThumb && j >= 1) {
            perp.copy(palmSide).addScaledVector(prevDir, -palmSide.dot(prevDir));
            if (perp.lengthSq() > 1e-5) {
              perp.normalize();
              const x = this._vDir.dot(prevDir);
              const y = this._vDir.dot(perp);
              lat.copy(this._vDir).addScaledVector(prevDir, -x).addScaledVector(perp, -y);
              const minFlex = j === 1 ? -0.26 : -0.06;
              const maxFlex = j === 1 ? 1.62 : 1.9;
              const theta = Math.max(minFlex, Math.min(maxFlex, Math.atan2(y, Math.max(-1, x))));
              const maxLat = j === 1 ? 0.38 : 0.12;
              const latLen = lat.length();
              if (latLen > maxLat) lat.multiplyScalar(maxLat / latLen);
              this._vDir
                .copy(prevDir)
                .multiplyScalar(Math.cos(theta))
                .addScaledVector(perp, Math.sin(theta))
                .add(lat)
                .normalize();
            }
          }
          prevDir.copy(this._vDir);

          this._vBoneN.copy(rd.dir).applyQuaternion(this._qChain).normalize();
          const dot = Math.max(-1, Math.min(1, this._vBoneN.dot(this._vDir)));
          if (dot < -0.995) {
            this._vR.crossVectors(this._vBoneN, this._vB);
            if (this._vR.lengthSq() < 1e-5) this._vR.crossVectors(this._vBoneN, this._vN);
            if (this._vR.lengthSq() < 1e-5) this._vR.set(1, 0, 0);
            else this._vR.normalize();
            this._qStep.setFromAxisAngle(this._vR, Math.PI);
          } else {
            this._qStep.setFromUnitVectors(this._vBoneN, this._vDir);
          }
          this._qChain.premultiply(this._qStep);
          this._qBone.copy(this._qChain).multiply(rd.quat);
          b.quaternion.copy(this._qBone);

          this._vJointPos.addScaledVector(this._vDir, rd.len);
        }
      }

      this.pinchHalo.position.addVectors(currPts[4], currPts[8]).multiplyScalar(0.5);
      this.pinchHalo.material.opacity = pinching ? (this.isGhost ? 0.5 : 0.65) : 0;
    }

    // Drive from live MediaPipe 3D worldLandmarks (preserving det = +1 right-handed chirality!)
    updateFromLandmarks(landmarks, worldLandmarks, anchorPos, depthNorm, pinching) {
      if (!landmarks || landmarks.length < 21) return;

      const screenCx = 1 - landmarks[9].x;
      const screenCy = landmarks[9].y;
      const worldCenterX = anchorPos.x + (screenCx - 0.5) * 4.6;
      const worldCenterY = anchorPos.y + (0.52 - screenCy) * 3.0;
      const worldCenterZ = anchorPos.z + (depthNorm - 0.45) * 2.2;

      const pts = worldLandmarks && worldLandmarks.length >= 21 ? worldLandmarks : landmarks;
      const handScale = worldLandmarks && worldLandmarks.length >= 21 ? 4.6 : 3.2;
      const cx = (pts[0].x + pts[9].x) * 0.5;
      const cy = (pts[0].y + pts[9].y) * 0.5;
      const cz = ((pts[0].z || 0) + (pts[9].z || 0)) * 0.5;

      // Exact det = +1 parity (-X, -Y, +Z) so right-hand GLB geometry never turns inside-out!
      for (let i = 0; i < 21; i += 1) {
        const p = pts[i];
        const lx = -(p.x - cx) * handScale;
        const ly = -(p.y - cy) * handScale;
        const lz = ((p.z || 0) - cz) * handScale;
        if (!this.localReady) {
          this.filteredLocal[i].set(lx, ly, lz);
        } else {
          this.filteredLocal[i].lerp(this._vDir.set(lx, ly, lz), 0.42);
        }
      }
      this.localReady = true;

      this.group.position.set(worldCenterX, worldCenterY, worldCenterZ);
      this.group.rotation.set(0, 0, 0);
      this.group.scale.setScalar(1.0);
      this.applyPoints(this.filteredLocal, pinching);
    }

    setProceduralPose(poseName, blendT, pos, rot, scale) {
      const targetA = POSE_OPEN;
      const targetB =
        poseName === 'ok'
          ? POSE_OK
          : poseName === 'fist'
            ? POSE_FIST
            : poseName === 'pinch'
              ? POSE_PINCH
              : poseName === 'spread'
                ? POSE_SPREAD
                : POSE_OPEN;

      const blended = [];
      for (let i = 0; i < 21; i += 1) {
        blended.push(targetA[i].clone().lerp(targetB[i], blendT));
      }

      if (pos) this.group.position.copy(pos);
      if (rot) this.group.rotation.set(rot.x, rot.y, rot.z);
      this.group.scale.setScalar(scale || 1.15);
      this.applyPoints(blended, poseName === 'pinch' && blendT > 0.55);
    }
  }

  global.Hand3D = Hand3D;
})(window);
