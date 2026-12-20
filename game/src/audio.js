// Small WebAudio engine hum, gate chime and warning beeps. No audio files.
export class FlightAudio {
  constructor() { this.ctx = null; this.muted = false; }
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.16;
      this.master.connect(this.ctx.destination);
      this.engine = this.ctx.createOscillator();
      this.engine.type = 'sawtooth';
      this.filter = this.ctx.createBiquadFilter();
      this.filter.type = 'lowpass'; this.filter.frequency.value = 420;
      this.engineGain = this.ctx.createGain(); this.engineGain.gain.value = 0.0;
      this.engine.connect(this.filter).connect(this.engineGain).connect(this.master);
      this.engine.start();
    } catch { this.ctx = null; }
  }
  setEngine(throttle, speed, flying) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.engine.frequency.setTargetAtTime(52 + throttle * 95 + speed * 0.12, t, 0.08);
    this.filter.frequency.setTargetAtTime(300 + throttle * 900, t, 0.1);
    this.engineGain.gain.setTargetAtTime(this.muted || !flying ? 0 : 0.05 + throttle * 0.1, t, 0.1);
  }
  tone(freq, dur = 0.16, type = 'sine', gain = 0.5, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(this.master);
    osc.start(t); osc.stop(t + dur + 0.02);
  }
  gate() { this.tone(880, 0.14); this.tone(1318, 0.22, 'sine', 0.45, 0.09); }
  warn() { this.tone(220, 0.12, 'square', 0.18); }
  thud() { this.tone(64, 0.4, 'triangle', 0.9); }
  fanfare() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.5, i * 0.13)); }
}
