(function (global) {
  'use strict';

  const HOOP_SCALE_HZ = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98];

  class AirshowSound {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.unlocked = false;

      // Continuous jet engine nodes
      this.masterGain = null;
      this.engineGain = null;
      this.engineFilter = null;
      this.turbineOsc = null;
      this.turbineGain = null;
    }

    unlock() {
      if (this.unlocked && this.ctx) {
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return;
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      try {
        const ctx = new AudioCtx();
        this.ctx = ctx;

        this.masterGain = ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.85;
        this.masterGain.connect(ctx.destination);

        // Create looping soft brown-ish jet rumble buffer (2 seconds)
        const bufLen = ctx.sampleRate * 2;
        const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
        const data = buf.getChannelData(0);
        let last = 0;
        for (let i = 0; i < bufLen; i += 1) {
          const white = Math.random() * 2 - 1;
          last = (last + 0.045 * white) / 1.045;
          data[i] = last * 3.2;
        }

        const noise = ctx.createBufferSource();
        noise.buffer = buf;
        noise.loop = true;

        this.engineFilter = ctx.createBiquadFilter();
        this.engineFilter.type = 'bandpass';
        this.engineFilter.frequency.value = 180;
        this.engineFilter.Q.value = 0.8;

        this.engineGain = ctx.createGain();
        this.engineGain.gain.value = 0.0;

        noise.connect(this.engineFilter);
        this.engineFilter.connect(this.engineGain);
        this.engineGain.connect(this.masterGain);
        noise.start();

        // Subtle high-tech turbofan whine
        this.turbineOsc = ctx.createOscillator();
        this.turbineOsc.type = 'sine';
        this.turbineOsc.frequency.value = 110;

        this.turbineGain = ctx.createGain();
        this.turbineGain.gain.value = 0.0;

        this.turbineOsc.connect(this.turbineGain);
        this.turbineGain.connect(this.masterGain);
        this.turbineOsc.start();

        this.unlocked = true;
      } catch (_) {
        this.ctx = null;
      }
    }

    setMuted(flag) {
      this.muted = Boolean(flag);
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.85, this.ctx.currentTime, 0.04);
      }
    }

    // Update continuous jet rumble & turbine pitch smoothly every frame
    updateEngine(speedRatio, boostGrip, active, isHeavyTurbofan) {
      if (!this.unlocked || !this.ctx || !this.engineGain) return;
      const now = this.ctx.currentTime;
      if (!active || this.muted) {
        this.engineGain.gain.setTargetAtTime(0, now, 0.12);
        this.turbineGain.gain.setTargetAtTime(0, now, 0.12);
        return;
      }
      const s = Math.max(0, Math.min(1.5, speedRatio || 0));
      const b = Math.max(0, Math.min(1, boostGrip || 0));
      const pitchScale = isHeavyTurbofan ? 0.62 : 1.0;

      const targetVol = 0.05 + s * 0.10 + b * 0.14;
      const targetFreq = (160 + s * 280 + b * 420) * pitchScale;
      const targetTurbineHz = (105 + s * 135 + b * 110) * pitchScale;
      const targetTurbineVol = (0.006 + s * 0.012 + b * 0.014) * (isHeavyTurbofan ? 0.7 : 1.0);

      this.engineGain.gain.setTargetAtTime(targetVol, now, 0.08);
      this.engineFilter.frequency.setTargetAtTime(targetFreq, now, 0.08);
      this.turbineOsc.frequency.setTargetAtTime(targetTurbineHz, now, 0.08);
      this.turbineGain.gain.setTargetAtTime(targetTurbineVol, now, 0.08);
    }

    // Authentic Doppler-shifted Airshow Fly-By roar for Ground & Multi-Cam Replay!
    updateReplayFlyby(distance, closingSpeed, speedRatio, active, isHeavyTurbofan) {
      if (!this.unlocked || !this.ctx || !this.engineGain) return;
      const now = this.ctx.currentTime;
      if (!active || this.muted) {
        this.engineGain.gain.setTargetAtTime(0, now, 0.12);
        this.turbineGain.gain.setTargetAtTime(0, now, 0.12);
        return;
      }
      const d = Math.max(1.5, distance || 30);
      const prox = 1 / (1 + Math.pow(d / 18, 1.55));
      const doppler = Math.max(0.68, Math.min(1.42, 1 + (closingSpeed || 0) / 72));
      const s = Math.max(0.2, Math.min(1.5, speedRatio || 0.8));
      const pitchScale = isHeavyTurbofan ? 0.62 : 1.0;

      const targetVol = Math.min(0.26, 0.018 + prox * 0.23 * s);
      const targetFreq = (190 + prox * 380 + s * 180) * doppler * pitchScale;
      const targetTurbineHz = (125 + s * 115) * doppler * pitchScale;
      const targetTurbineVol = Math.min(0.022, 0.002 + prox * 0.018);

      this.engineGain.gain.setTargetAtTime(targetVol, now, 0.06);
      this.engineFilter.frequency.setTargetAtTime(targetFreq, now, 0.06);
      this.turbineOsc.frequency.setTargetAtTime(targetTurbineHz, now, 0.06);
      this.turbineGain.gain.setTargetAtTime(targetTurbineVol, now, 0.06);
    }

    playTone(freq, duration, vol, type, delaySec) {
      if (!this.unlocked || !this.ctx || this.muted) return;
      const start = this.ctx.currentTime + (delaySec || 0);
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(vol || 0.12, start + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + duration + 0.03);
    }

    playHoopPass(comboIndex) {
      const idx = Math.min(HOOP_SCALE_HZ.length - 1, Math.max(0, comboIndex));
      const root = HOOP_SCALE_HZ[idx];
      this.playTone(root, 0.48, 0.14, 'triangle', 0);
      this.playTone(root * 1.5, 0.36, 0.06, 'sine', 0.04);
    }

    playStepDone() {
      this.playTone(659.25, 0.22, 0.10, 'sine', 0);
      this.playTone(880.0, 0.34, 0.11, 'triangle', 0.08);
    }

    playStuntFanfare() {
      this.playTone(587.33, 0.28, 0.11, 'triangle', 0);
      this.playTone(880.0, 0.34, 0.12, 'triangle', 0.07);
      this.playTone(1174.66, 0.55, 0.11, 'sine', 0.15);
    }

    // Crisp mechanical DSLR camera shutter click (mirror slap + curtain snap)
    playCameraShutter() {
      if (!this.unlocked || !this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      const makeClick = (delay, freq, dur, vol) => {
        const start = now + delay;
        const len = Math.floor(this.ctx.sampleRate * dur);
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < len; i += 1) {
          d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
        }
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        const flt = this.ctx.createBiquadFilter();
        flt.type = 'bandpass';
        flt.frequency.setValueAtTime(freq, start);
        flt.Q.value = 1.4;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(vol, start);
        g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
        src.connect(flt);
        flt.connect(g);
        g.connect(this.masterGain);
        src.start(start);
      };
      makeClick(0, 2200, 0.045, 0.28);
      makeClick(0.055, 3400, 0.055, 0.22);
    }

    // Warm synthesized Zhuhai Airshow grandstand crowd cheer & applause swell
    playCrowdCheer() {
      if (!this.unlocked || !this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      const dur = 1.65;
      const bufLen = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufLen; i += 1) {
        const t = i / bufLen;
        const env = Math.sin(Math.pow(t, 0.7) * Math.PI);
        // Subtle applause amplitude modulation
        const clap = 0.72 + 0.28 * Math.sin(i * 0.012) * Math.cos(i * 0.0073);
        data[i] = (Math.random() * 2 - 1) * env * clap;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(1150, now);
      flt.Q.value = 0.85;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.11, now + 0.35);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      src.connect(flt);
      flt.connect(g);
      g.connect(this.masterGain);
      src.start(now);
    }

    playSonicBoom() {
      if (!this.unlocked || !this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      // Supersonic double-crack pressure wave + deep bass punch
      const osc = this.ctx.createOscillator();
      const oGain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.38);
      oGain.gain.setValueAtTime(0.32, now);
      oGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
      osc.connect(oGain);
      oGain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.45);

      const bufLen = Math.floor(this.ctx.sampleRate * 0.45);
      const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufLen; i += 1) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufLen, 1.8);
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(950, now);
      flt.frequency.exponentialRampToValueAtTime(140, now + 0.4);
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.28, now);
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
      src.connect(flt);
      flt.connect(nGain);
      nGain.connect(this.masterGain);
      src.start(now);
    }

    playCrossWhoosh() {
      if (!this.unlocked || !this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      const bufLen = Math.floor(this.ctx.sampleRate * 0.7);
      const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufLen; i += 1) {
        const env = Math.sin((i / bufLen) * Math.PI);
        data[i] = (Math.random() * 2 - 1) * env;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.Q.value = 1.6;
      flt.frequency.setValueAtTime(1200, now);
      flt.frequency.exponentialRampToValueAtTime(190, now + 0.65);
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.24, now);
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.7);
      src.connect(flt);
      flt.connect(nGain);
      nGain.connect(this.masterGain);
      src.start(now);
    }

    playFinale() {
      this.playTone(523.25, 0.7, 0.10, 'triangle', 0);
      this.playTone(659.25, 0.7, 0.09, 'triangle', 0.08);
      this.playTone(783.99, 0.8, 0.09, 'triangle', 0.16);
      this.playTone(1046.5, 0.95, 0.10, 'sine', 0.24);
    }

    playCrash() {
      if (!this.unlocked || !this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      // Low sub-bass impact thump
      const osc = this.ctx.createOscillator();
      const oGain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(115, now);
      osc.frequency.exponentialRampToValueAtTime(28, now + 0.55);
      oGain.gain.setValueAtTime(0.28, now);
      oGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);
      osc.connect(oGain);
      oGain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.65);

      // Explosion noise burst
      const bufLen = Math.floor(this.ctx.sampleRate * 0.75);
      const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufLen; i += 1) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufLen, 1.4);
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(620, now);
      flt.frequency.exponentialRampToValueAtTime(95, now + 0.7);
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.32, now);
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.75);
      src.connect(flt);
      flt.connect(nGain);
      nGain.connect(this.masterGain);
      src.start(now);
    }

    // Celebratory fireworks pop + glittering sparkle crackles + triumphant ascending fanfare!
    playVictoryCelebration(isAllClear) {
      if (!this.enabled) return;
      this.ensure();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;

      const triggerPop = (delay, pitchScale) => {
        const t0 = now + delay;
        // Crisp confetti cannon / firework launch thump
        const osc = this.ctx.createOscillator();
        const oGain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(190 * pitchScale, t0);
        osc.frequency.exponentialRampToValueAtTime(52, t0 + 0.16);
        oGain.gain.setValueAtTime(0.22, t0);
        oGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.19);
        osc.connect(oGain);
        oGain.connect(this.masterGain);
        osc.start(t0);
        osc.stop(t0 + 0.21);

        // High-frequency glittering firework crackle burst
        const dur = 0.55;
        const bufLen = Math.floor(this.ctx.sampleRate * dur);
        const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < bufLen; i += 1) {
          const env = Math.pow(1 - i / bufLen, 1.8);
          const crackle = Math.random() > 0.86 ? 1.0 : 0.22;
          data[i] = (Math.random() * 2 - 1) * env * crackle;
        }
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        const flt = this.ctx.createBiquadFilter();
        flt.type = 'bandpass';
        flt.frequency.setValueAtTime(3200 * pitchScale, t0);
        flt.Q.setValueAtTime(1.1, t0);
        const nGain = this.ctx.createGain();
        nGain.gain.setValueAtTime(0.18, t0);
        nGain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        src.connect(flt);
        flt.connect(nGain);
        nGain.connect(this.masterGain);
        src.start(t0);
      };

      // Staggered confetti cannon + sky firework pops
      triggerPop(0.02, 1.0);
      triggerPop(0.24, 1.18);
      if (isAllClear) {
        triggerPop(0.54, 0.92);
        triggerPop(0.86, 1.28);
      }

      // Uplifting triumphant major-9th celebration fanfare
      const notes = isAllClear
        ? [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51]
        : [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => {
        this.playTone(freq, 0.42, 0.095, 'triangle', 0.06 + i * 0.075);
        this.playTone(freq * 2, 0.28, 0.032, 'sine', 0.08 + i * 0.075);
      });
    }
  }

  global.AirshowSound = AirshowSound;
})(window);
