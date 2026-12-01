// Emberfall Survival — tiny WebAudio bleeps. No audio files, no network;
// everything is synthesized, and silence is fine if audio is unavailable.
export class Sfx {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  _ensure() {
    if (this.ctx) return this.ctx;
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      return this.ctx;
    } catch {
      return null;
    }
  }

  /** A short tone: `freq` Hz, `dur` seconds, `type` waveform. */
  blip(freq, dur = 0.08, type = 'sine', gain = 0.06) {
    if (!this.enabled) return;
    const ctx = this._ensure();
    if (!ctx || ctx.state === 'suspended') return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  }

  chop() { this.blip(180, 0.07, 'triangle', 0.08); }
  build() { this.blip(320, 0.1, 'square', 0.05); this.blip(480, 0.12, 'square', 0.04); }
  hurt() { this.blip(110, 0.18, 'sawtooth', 0.07); }
  wolfDie() { this.blip(90, 0.25, 'sawtooth', 0.06); }
  eat() { this.blip(520, 0.08, 'sine', 0.05); }
}
