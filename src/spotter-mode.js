(function (global) {
  'use strict';

  // 5 Authentic Real-World Zhuhai Airshow Aerobatic Display Routines
  // Camera stands on the Jinwan Grandstand / Coastal Promenade at (16, 2.2, -95) looking toward the runway & sky!
  const SPOTTER_ROUTINES = [
    {
      id: 'lowpass_climb',
      name: '低空高速通场跃升',
      en: 'HIGH-SPEED LOW PASS & VERTICAL CLIMB',
      duration: 13.5,
      sample(tNorm, out) {
        // Screams low along runway from z=+18 to z=-115, then pulls dramatic steep vertical climb!
        const z = 18 - tNorm * 225;
        let y = 4.6;
        let x = 0;
        let roll = 0;
        if (tNorm > 0.52) {
          const u = (tNorm - 0.52) / 0.48;
          y = 4.6 + Math.pow(u, 1.65) * 44;
          x = -Math.sin(u * Math.PI * 0.8) * 14;
          roll = Math.sin(u * Math.PI * 2.0) * 1.15; // victory aileron roll during climb!
        } else {
          // Subtle dramatic wing-waggle salute as it screams past the grandstand
          roll = Math.sin(tNorm * Math.PI * 4) * 0.22;
        }
        out.x = x; out.y = y; out.z = z; out.roll = roll; out.smoke = tNorm > 0.12 && tNorm < 0.94; out.grip = tNorm > 0.45 ? 1.0 : 0.78;
      },
    },
    {
      id: 'cuban_eight',
      name: '古巴八字彩烟盘旋',
      en: 'CUBAN EIGHT AEROBATIC RIBBON',
      duration: 16.0,
      sample(tNorm, out) {
        // Classic horizontal figure-8 aerobatic loop in front of the grandstand!
        const a = tNorm * Math.PI * 2;
        out.x = -12 + Math.sin(a) * 42;
        out.y = 14.5 + Math.sin(a * 2) * 8.5;
        out.z = -105 + Math.cos(a) * 48;
        out.roll = Math.cos(a) * 0.85;
        out.smoke = true;
        out.grip = 0.72 + Math.abs(Math.sin(a * 2)) * 0.28;
      },
    },
    {
      id: 'barrel_sweep',
      name: '海湾桶滚大弧度通场',
      en: 'COASTAL BARREL ROLL SWEEP',
      duration: 14.0,
      sample(tNorm, out) {
        const a = (tNorm - 0.5) * Math.PI * 1.1;
        out.x = -26 + Math.cos(a) * 34 + Math.sin(tNorm * Math.PI * 6) * 2.4;
        out.y = 11.0 + Math.sin(tNorm * Math.PI) * 9.5 + Math.cos(tNorm * Math.PI * 6) * 2.2;
        out.z = -18 - tNorm * 165;
        out.roll = tNorm * Math.PI * 6; // continuous 3 crisp 360° barrel rolls!
        out.smoke = true;
        out.grip = 0.85;
      },
    },
    {
      id: 'cobra_immelmann',
      name: '高攻角跃升半筋斗翻转',
      en: 'HIGH-ALPHA IMMELMANN TURN',
      duration: 13.0,
      sample(tNorm, out) {
        const z = 5 - tNorm * 195;
        const climb = Math.sin(Math.min(1, tNorm * 1.25) * Math.PI * 0.5);
        out.x = Math.sin(tNorm * Math.PI * 1.6) * 18;
        out.y = 4.2 + Math.pow(climb, 1.4) * 26 - Math.max(0, tNorm - 0.72) * 32;
        out.z = z;
        out.roll = tNorm > 0.45 && tNorm < 0.75 ? ((tNorm - 0.45) / 0.3) * Math.PI * 2 : -Math.cos(tNorm * Math.PI * 1.6) * 0.55;
        out.smoke = tNorm > 0.08;
        out.grip = 0.92;
      },
    },
    {
      id: 'knife_pass',
      name: '超低空刀锋侧飞掠海',
      en: 'ULTRA-LOW KNIFE-EDGE BAY PASS',
      duration: 12.0,
      sample(tNorm, out) {
        out.x = 6 - Math.sin(tNorm * Math.PI) * 18;
        out.y = 5.2 + Math.pow(Math.abs(tNorm - 0.5) * 2, 2.2) * 12;
        out.z = 12 - tNorm * 210;
        // Dramatic 78° knife-edge bank right in front of the photographer's lens!
        const bankEnv = Math.sin(Math.min(1, Math.max(0, (tNorm - 0.15) / 0.7)) * Math.PI);
        out.roll = bankEnv * 1.36;
        out.smoke = true;
        out.grip = 0.95;
      },
    },
  ];

  // Sample exact position + velocity-aligned yaw & pitch for any routine at normalized time tNorm
  const pCur = { x: 0, y: 5, z: 0, roll: 0, smoke: true, grip: 0.8 };
  const pNext = { x: 0, y: 5, z: 0, roll: 0, smoke: true, grip: 0.8 };

  function evaluateRoutine(routineIdx, elapsedSec) {
    const routine = SPOTTER_ROUTINES[((routineIdx % SPOTTER_ROUTINES.length) + SPOTTER_ROUTINES.length) % SPOTTER_ROUTINES.length];
    const tNorm = (elapsedSec % routine.duration) / routine.duration;
    const dtNorm = 0.008;
    routine.sample(tNorm, pCur);
    routine.sample(Math.min(0.999, tNorm + dtNorm), pNext);

    const dx = pNext.x - pCur.x;
    const dy = pNext.y - pCur.y;
    const dz = pNext.z - pCur.z;
    const horiz = Math.max(0.001, Math.hypot(dx, dz));
    const speed = Math.hypot(dx, dy, dz) / (dtNorm * routine.duration);

    return {
      routine,
      tNorm,
      x: pCur.x,
      y: Math.max(2.0, pCur.y),
      z: pCur.z,
      yaw: Math.atan2(-dx, -dz),
      pitch: Math.max(-0.85, Math.min(0.95, Math.atan2(dy, horiz))),
      roll: pCur.roll,
      smoke: pCur.smoke,
      grip: pCur.grip,
      speed: Math.max(14, Math.min(48, speed)),
    };
  }

  global.AirshowSpotter = {
    ROUTINES: SPOTTER_ROUTINES,
    evaluateRoutine,
  };
})(window);
