'use strict';
/* Audio sintetizzato con WebAudio: effetti e musica a sequencer (nessun file esterno) */

let beat = 0; // impulso a tempo di musica, usato dalla grafica

const Sound = {
  ac: null, master: null, sfxBus: null, musicBus: null, noiseBuf: null,
  muted: store.get('ipn.muted', false),
  step: 0, nextT: 0, timer: null, intensity: 0, key: 0, last: {},

  init() {
    if (this.ac) { if (this.ac.state === 'suspended') this.ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ac = this.ac = new AC();
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; comp.connect(ac.destination);
    this.master = ac.createGain(); this.master.gain.value = this.muted ? 0 : 0.55; this.master.connect(comp);
    // riverbero leggero: due delay incrociati
    const dl = ac.createDelay(1), fb = ac.createGain(), wet = ac.createGain(), lp = ac.createBiquadFilter();
    dl.delayTime.value = 0.18; fb.gain.value = 0.32; wet.gain.value = 0.22; lp.type = 'lowpass'; lp.frequency.value = 2400;
    dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(wet); wet.connect(this.master);
    this.sfxBus = ac.createGain(); this.sfxBus.gain.value = 0.8; this.sfxBus.connect(this.master);
    this.musicBus = ac.createGain(); this.musicBus.gain.value = 0.4; this.musicBus.connect(this.master); this.musicBus.connect(dl);
    const len = ac.sampleRate; this.noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
    const d = this.noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.nextT = ac.currentTime + 0.1;
    this.timer = setInterval(() => this.schedule(), 25);
  },
  toggle() {
    this.muted = !this.muted; store.set('ipn.muted', this.muted);
    if (this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.55, this.ac.currentTime, 0.05);
  },
  tone(f, dur, type, vol, f2, when, bus) {
    const ac = this.ac; if (!ac) return; const t = when || ac.currentTime;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus || this.sfxBus); o.start(t); o.stop(t + dur + 0.02);
  },
  noise(dur, vol, freq, ftype, f2, when, bus) {
    const ac = this.ac; if (!ac) return; const t = when || ac.currentTime;
    const s = ac.createBufferSource(); s.buffer = this.noiseBuf;
    const f = ac.createBiquadFilter(); f.type = ftype || 'lowpass'; f.frequency.setValueAtTime(freq, t); if (f2) f.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const g = ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(bus || this.sfxBus); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  },
  /* Limita la frequenza di ciascun suono per non saturare il mix */
  gate(name, gap) { const now = this.ac.currentTime; if (now - (this.last[name] || 0) < gap) return false; this.last[name] = now; return true; },
  sfx(name, p = 0) {
    if (!this.ac || this.muted) return;
    const now = this.ac.currentTime;
    switch (name) {
      case 'shoot': if (this.gate(name, 0.05)) this.tone(rand(820, 900), 0.07, 'square', 0.024, 380); break;
      case 'hit': if (this.gate(name, 0.03)) this.noise(0.05, 0.07, 3200, 'highpass'); break;
      case 'kill': if (this.gate(name, 0.03)) { this.noise(0.22, 0.2, 1800, 'lowpass', 120); this.tone(180, 0.18, 'triangle', 0.1, 50); } break;
      case 'big': this.noise(1.0, 0.5, 2200, 'lowpass', 50); this.tone(110, 0.9, 'sawtooth', 0.2, 28); break;
      case 'boom': if (this.gate(name, 0.06)) { this.noise(0.45, 0.32, 1400, 'lowpass', 60); this.tone(90, 0.35, 'sine', 0.3, 30); } break;
      case 'pickup': if (this.gate(name, 0.025)) this.tone(660 * Math.pow(2, Math.min(p, 24) / 12), 0.06, 'sine', 0.05); break;
      case 'hurt': this.tone(300, 0.25, 'sawtooth', 0.14, 60); this.noise(0.2, 0.15, 900); break;
      case 'dash': this.noise(0.25, 0.12, 400, 'bandpass', 3000); break;
      case 'level': [0, 4, 7, 12, 16].forEach((s, i) => this.tone(440 * Math.pow(2, s / 12), 0.22, 'square', 0.05, 0, now + i * 0.06)); break;
      case 'pick': this.tone(880, 0.12, 'triangle', 0.08, 1760); break;
      case 'zap': if (this.gate(name, 0.06)) { this.noise(0.1, 0.12, 5000, 'bandpass'); this.tone(1800, 0.06, 'sawtooth', 0.03, 400); } break;
      case 'laser': if (this.gate(name, 0.15)) { this.tone(160, 0.45, 'sawtooth', 0.09, 1300); this.noise(0.4, 0.06, 6000, 'highpass'); } break;
      case 'missile': if (this.gate(name, 0.08)) this.noise(0.3, 0.1, 600, 'bandpass', 2600); break;
      case 'pulse': this.tone(95, 0.5, 'sine', 0.35, 35); this.noise(0.4, 0.12, 800, 'lowpass', 100); break;
      case 'disc': if (this.gate(name, 0.06)) this.tone(1300, 0.08, 'triangle', 0.05, 2200); break;
      case 'shotgun': if (this.gate(name, 0.1)) { this.noise(0.14, 0.2, 2600, 'lowpass', 300); this.tone(220, 0.1, 'square', 0.05, 90); } break;
      case 'tink': if (this.gate(name, 0.05)) this.tone(2600, 0.05, 'sine', 0.05, 1900); break;
      case 'fuse': if (this.gate(name, 0.12)) this.tone(1500, 0.05, 'square', 0.04); break;
      case 'charge': if (this.gate(name, 0.4)) this.tone(300, 0.9, 'sine', 0.05, 1400); break;
      case 'snipe': this.tone(2000, 0.12, 'sawtooth', 0.06, 200); break;
      case 'warn': [0, 0.25, 0.5].forEach(d => this.tone(220, 0.18, 'square', 0.07, 110, now + d)); break;
      case 'spawn': if (this.gate(name, 0.04)) this.tone(1400, 0.05, 'sine', 0.012, 700); break;
      case 'blink': if (this.gate(name, 0.1)) this.tone(500, 0.15, 'sine', 0.05, 2000); break;
      case 'sector': [0, 7, 12, 19, 24].forEach((s, i) => this.tone(220 * Math.pow(2, s / 12), 0.5, 'triangle', 0.07, 0, now + i * 0.09)); break;
    }
  },
  /* Progressione La- Fa Do Sol a 124 BPM, trasposta in base al settore */
  schedule() {
    const ac = this.ac; if (!ac) return;
    const STEP = 60 / 124 / 4;
    while (this.nextT < ac.currentTime + 0.12) { this.playStep(this.step, this.nextT, STEP); this.nextT += STEP; this.step = (this.step + 1) % 64; }
  },
  playStep(s, t, STEP) {
    const I = this.intensity, bar = (s / 16) | 0, k = s % 16;
    const roots = [0, -4, 3, -2], root = roots[bar] + this.key;
    const base = 55 * Math.pow(2, root / 12), bus = this.musicBus;
    if (k % 4 === 0 && I >= 1) {
      this.tone(150, 0.16, 'sine', 0.5, 40, t, bus);
      setTimeout(() => { beat = 1; }, Math.max(0, (t - this.ac.currentTime) * 1000));
    }
    if (k % 4 === 2 && I >= 1) this.noise(0.04, 0.06, 7000, 'highpass', 0, t, bus);
    if (k % 8 === 4 && I >= 2) this.noise(0.14, 0.12, 1800, 'bandpass', 0, t, bus);
    const bassPat = [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1];
    if (bassPat[k] && I >= 0.5) this.bass(base * (k % 8 === 6 ? 2 : 1), t, STEP * 0.9);
    if (I >= 2.5 || (I >= 1.5 && k % 2 === 0)) {
      const tri = [0, 3, 7, 12, 15, 12, 7, 3];
      this.tone(base * 8 * Math.pow(2, tri[k % 8] / 12), 0.09, 'square', 0.016, 0, t, bus);
    }
    if (k === 0) [0, 3, 7].forEach(sv => this.tone(base * 4 * Math.pow(2, sv / 12), 1.9, 'triangle', I < 1 ? 0.03 : 0.014, 0, t, bus));
  },
  bass(f, t, d) {
    const ac = this.ac, o = ac.createOscillator(), fl = ac.createBiquadFilter(), g = ac.createGain();
    o.type = 'sawtooth'; o.frequency.value = f;
    fl.type = 'lowpass'; fl.Q.value = 8; fl.frequency.setValueAtTime(1400, t); fl.frequency.exponentialRampToValueAtTime(140, t + d);
    g.gain.setValueAtTime(0.15, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(fl); fl.connect(g); g.connect(this.musicBus); o.start(t); o.stop(t + d + 0.02);
  }
};
