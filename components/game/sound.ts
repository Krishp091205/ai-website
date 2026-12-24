"use client";

class SoundManager {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientRunning = false;
  enabled = false;

  ensure(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0;
      this.master.connect(this.ctx.destination);
      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = 0;
      this.ambientGain.connect(this.master);
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    return this.ctx;
  }

  setEnabled(v: boolean) {
    this.enabled = v;
    if (v) {
      this.ensure();
      this.startAmbient();
    }
    if (this.ctx && this.master) {
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.linearRampToValueAtTime(v ? 1 : 0, t + 0.4);
    }
  }

  private tone(
    freq: number,
    dur: number,
    type: OscillatorType,
    gain = 0.15,
    when = 0
  ) {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  click() {
    if (!this.enabled) return;
    this.ensure();
    this.tone(320, 0.09, "sine", 0.12);
    this.tone(160, 0.11, "sine", 0.08, 0.012);
  }

  hover() {
    if (!this.enabled) return;
    this.ensure();
    this.tone(240, 0.05, "sine", 0.05);
  }

  whoosh() {
    if (!this.enabled) return;
    this.ensure();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.6, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      const p = i / data.length;
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - p, 2);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const g = this.ctx.createGain();
    g.gain.value = 0.16;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(900, t);
    filter.frequency.exponentialRampToValueAtTime(200, t + 0.6);
    src.connect(filter);
    filter.connect(g);
    if (this.master) g.connect(this.master);
    src.start(t);
  }

  private noise(dur: number, gain: number, freq: number, type: BiquadFilterType = "highpass") {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    const buffer = this.ctx.createBuffer(1, Math.ceil(this.ctx.sampleRate * dur), this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 3);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    src.connect(f).connect(g).connect(this.master);
    src.start(t);
  }

  /** Kick drum on every beat; a bass note joins once a combo is running. */
  kick(combo: number, beat: number) {
    if (!this.enabled || !this.ensure() || !this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.16);
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + 0.32);
    if (combo >= 3) this.tone([55, 55, 65.4, 49][beat % 4], 0.42, "sawtooth", 0.07);
  }

  hat() {
    if (this.enabled) this.noise(0.05, 0.1, 7000);
  }

  /** Metal plates. Pitch climbs with the combo. */
  clank(combo: number, perfect: boolean) {
    if (!this.enabled || !this.ensure()) return;
    const f = 420 * Math.pow(1.0595, Math.min(12, combo));
    this.tone(f, 0.34, "triangle", perfect ? 0.16 : 0.09);
    this.tone(f * 2.76, 0.18, "sine", perfect ? 0.08 : 0.03);
    if (perfect) this.tone(f * 1.5, 0.4, "sine", 0.07, 0.05);
    this.noise(0.09, 0.14, 1800, "bandpass");
  }

  miss() {
    if (!this.enabled || !this.ensure()) return;
    this.tone(110, 0.2, "square", 0.05);
  }

  private boom(from: number, to: number, dur: number, gain: number) {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  /** Breakers going off, one bank of lights after another. */
  blackout() {
    if (!this.enabled || !this.ensure()) return;
    this.boom(95, 34, 0.5, 0.5);
    this.noise(0.12, 0.2, 500, "lowpass");
  }

  spotlight() {
    if (!this.enabled || !this.ensure()) return;
    this.boom(150, 48, 0.35, 0.5);
    this.tone(1900, 0.12, "square", 0.025);
  }

  heart(power: number) {
    if (!this.enabled || !this.ensure()) return;
    this.boom(78 + power * 40, 40, 0.2, 0.42);
  }

  strain(power: number) {
    if (!this.enabled || !this.ensure()) return;
    this.tone(90 + power * 320, 0.09, "sawtooth", 0.035 + power * 0.03);
  }

  /** Lockout: sub drop, plates, brass chord, then the room going off. */
  lockout() {
    if (!this.enabled || !this.ensure()) return;
    this.boom(130, 26, 1.6, 0.75);
    this.noise(0.35, 0.3, 900, "bandpass");
    [196, 293.7, 392, 493.9, 784].forEach((n, i) => this.tone(n, 1.8, i < 3 ? "sawtooth" : "triangle", 0.055, i * 0.02));
    this.noise(3.4, 0.22, 1300, "bandpass");
  }

  step(sprint: boolean) {
    if (this.enabled) this.noise(0.06, sprint ? 0.13 : 0.08, 320, "lowpass");
  }

  finish(big: boolean) {
    if (!this.enabled || !this.ensure()) return;
    const notes = big ? [392, 523.3, 659.3, 784, 1046.5] : [392, 523.3, 659.3];
    notes.forEach((n, i) => this.tone(n, 0.5, "triangle", 0.13, i * 0.09));
  }

  private startAmbient() {
    if (!this.ctx || !this.ambientGain || this.ambientRunning) return;
    this.ambientRunning = true;
    const ctx = this.ctx;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 2.2;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 220;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 60;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    src.connect(filter);
    filter.connect(this.ambientGain);
    src.start();
    lfo.start();
    const t = ctx.currentTime;
    this.ambientGain.gain.cancelScheduledValues(t);
    this.ambientGain.gain.linearRampToValueAtTime(0.5, t + 2);
  }
}

export const sound = new SoundManager();