// audio.js — WebAudio synth: engine, wind, chimes, alarms. No files, no network.
export class SkyAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.windGain = null;
  }
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const ctx = this.ctx;
    // Engine: two detuned saws through a lowpass, pitch follows throttle.
    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    const sub = ctx.createOscillator();
    sub.type = 'square';
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 420;
    this.engineGain = ctx.createGain(); this.engineGain.gain.value = 0;
    this.engineOsc.connect(filter); sub.connect(filter);
    filter.connect(this.engineGain); this.engineGain.connect(ctx.destination);
    this.engineOsc.start(); sub.start();
    this.subOsc = sub;
    // Wind: looped filtered noise, gain follows airspeed.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.04 * w) / 1.04; data[i] = last * 3.2; }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer; noise.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 700; bp.Q.value = 0.6;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0;
    noise.connect(bp); bp.connect(this.windGain); this.windGain.connect(ctx.destination);
    noise.start();
  }
  update(throttle, speedKt, flying) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const rpm = 52 + throttle * 118;
    this.engineOsc.frequency.setTargetAtTime(rpm, t, 0.08);
    this.subOsc.frequency.setTargetAtTime(rpm * 0.5 + 1, t, 0.08);
    this.engineGain.gain.setTargetAtTime(flying ? 0.028 + throttle * 0.05 : 0, t, 0.12);
    this.windGain.gain.setTargetAtTime(flying ? Math.min(0.09, speedKt / 2400) : 0, t, 0.15);
  }
  blip(freq, dur, type, gain, slideTo) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type || 'sine'; osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(gain || 0.12, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }
  ring() { this.blip(880, 0.22, 'sine', 0.14, 1320); this.blip(1760, 0.3, 'triangle', 0.07); }
  coin() { this.blip(1320, 0.12, 'square', 0.05); setTimeout(() => this.blip(1760, 0.18, 'square', 0.05), 70); }
  thud() { this.blip(90, 0.32, 'sine', 0.3, 42); }
  alarm() { this.blip(620, 0.16, 'square', 0.06); }
  fanfare() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.blip(f, 0.42, 'triangle', 0.14), i * 130)); }
  sad() { [392, 330, 262].forEach((f, i) => setTimeout(() => this.blip(f, 0.5, 'triangle', 0.12), i * 210)); }
  toggleMute() {
    this.muted = !this.muted;
    if (this.ctx && this.engineGain) this.engineGain.gain.value = 0;
    if (this.ctx && this.windGain) this.windGain.gain.value = 0;
    return this.muted;
  }
}
