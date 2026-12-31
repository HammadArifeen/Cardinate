/** Building blocks for one-shot sounds, plus the voice pool that caps them. */
import { lazy } from './rig';
import type { Rig } from './rig';
import { strike, sustain } from './instruments';

/** [seconds from start, Hz] points joined by exponential glides */
export type Path = number | readonly (readonly [number, number])[];
type Wave = OscillatorType | PeriodicWave;

function follow(p: AudioParam, t: number, path: Path) {
  if (typeof path === 'number') { p.setValueAtTime(path, t); return; }
  path.forEach(([dt, f], i) => (i ? p.exponentialRampToValueAtTime(f, t + dt) : p.setValueAtTime(f, t + dt)));
}

export class Voice {
  readonly out: GainNode;
  end: number;
  private last: AudioScheduledSourceNode | null = null;
  private srcs: AudioScheduledSourceNode[] = [];
  private send: GainNode;

  constructor(readonly rig: Rig, readonly t: number, readonly prio: number, room: number) {
    this.end = t;
    this.out = rig.ctx.createGain();
    this.out.connect(rig.sfx.dry);
    this.send = rig.ctx.createGain();
    this.send.gain.value = room;
    this.out.connect(this.send).connect(rig.sfx.wet);
  }

  private run(s: AudioScheduledSourceNode, end: number) {
    s.stop(end);
    this.srcs.push(s);
    if (end >= this.end) { this.end = end; this.last = s; }
  }

  amp(to: AudioNode = this.out): GainNode {
    const g = this.rig.ctx.createGain();
    g.gain.value = 0;
    g.connect(to);
    return g;
  }

  filter(type: BiquadFilterType, path: Path, q: number, t: number, to: AudioNode): BiquadFilterNode {
    const b = this.rig.ctx.createBiquadFilter();
    b.type = type;
    lazy(b.frequency);
    b.Q.value = q;
    follow(b.frequency, t, path);
    b.connect(to);
    return b;
  }

  osc(wave: Wave, path: Path, t: number, end: number, to: AudioNode | AudioParam): OscillatorNode {
    const o = this.rig.ctx.createOscillator();
    if (wave instanceof PeriodicWave) o.setPeriodicWave(wave);
    else o.type = wave;
    follow(o.frequency, t, path);
    o.connect(to as AudioNode);
    o.start(t);
    this.run(o, end);
    return o;
  }

  hiss(t: number, end: number, to: AudioNode) {
    const s = this.rig.ctx.createBufferSource();
    s.buffer = this.rig.noise;
    s.loop = true;
    s.connect(to);
    s.start(t, (t * 7.31) % 1.9);
    this.run(s, end);
  }

  /** Struck or plucked tone: fast attack, 60 dB fall over d. */
  tone(wave: Wave, at: number, d: number, level: number, path: Path, a = 0.003, to?: AudioNode) {
    const t = this.t + at;
    const g = this.amp(to);
    strike(g.gain, t, level, a, d);
    this.osc(wave, path, t, t + a + d, g);
    return g;
  }

  /** Steady tone with soft ends; `wob` = [Hz, depth 0..1] amplitude flutter. */
  hold(wave: Wave, at: number, d: number, level: number, path: Path, o: { a?: number; r?: number; wob?: [Path, number]; vib?: [number, number]; to?: AudioNode } = {}) {
    const t = this.t + at;
    let to = o.to;
    if (o.wob) {
      const m = this.rig.ctx.createGain();
      m.gain.value = 1 - o.wob[1] / 2;
      m.connect(to ?? this.out);
      const depth = this.rig.ctx.createGain();
      depth.gain.value = o.wob[1] / 2;
      depth.connect(m.gain);
      this.osc('sine', o.wob[0], t, t + d + 0.2, depth);
      to = m;
    }
    const g = this.amp(to);
    const end = sustain(g.gain, t, level, o.a ?? 0.015, d, o.r ?? 0.06);
    const osc = this.osc(wave, path, t, end, g);
    if (o.vib) {
      const depth = this.rig.ctx.createGain();
      depth.gain.value = o.vib[1];
      depth.connect(osc.detune);
      this.osc('sine', o.vib[0], t, end, depth);
    }
  }

  noise(type: BiquadFilterType, at: number, d: number, level: number, path: Path, q = 1, a = 0.003, to?: AudioNode) {
    const t = this.t + at;
    const g = this.amp(to);
    strike(g.gain, t, level, a, d);
    this.hiss(t, t + a + d, this.filter(type, path, q, t, g));
  }

  /** n wet or gritty specks from a single noise source: droplets, crumbs, rattles. */
  specks(at: number, d: number, n: number, level: number, lo: number, hi: number, q: number, len: number, rand: () => number) {
    const t = this.t + at;
    const g = this.amp();
    const f = this.filter('bandpass', lo, q, t, g);
    for (let i = 0; i < n; i++) {
      const s = t + d * ((i + rand() * 0.4) / n);
      const gap = Math.min(len, (d / n) * 0.6 - 0.002);
      f.frequency.setValueAtTime(lo * (hi / lo) ** rand(), s);
      strike(g.gain, s, level * (1 - (i / n) * 0.7) * (0.5 + rand() * 0.5), 0.0015, gap);
    }
    this.hiss(t, t + d + len + 0.02, f);
  }

  /** Call when built: frees the graph once the longest source ends. */
  seal() {
    if (this.last) this.last.onended = () => { this.out.disconnect(); this.send.disconnect(); };
  }

  /** Quick click-free cut. */
  steal(t: number) {
    this.out.gain.setTargetAtTime(0, t, 0.008);
    for (const s of this.srcs) s.stop(Math.max(t + 0.06, this.t));
    this.end = t + 0.06;
  }
}

export class Pool {
  private live: Voice[] = [];
  constructor(private cap: number) {}

  count(t: number): number {
    this.live = this.live.filter((v) => v.end > t);
    return this.live.length;
  }

  /** Makes room for a voice of this priority; false = drop the sound. */
  room(t: number, prio: number): boolean {
    if (this.count(t) < this.cap) return true;
    let worst = this.live[0];
    for (const v of this.live) if (v.prio < worst.prio || (v.prio === worst.prio && v.t < worst.t)) worst = v;
    if (worst.prio > prio) return false;
    worst.steal(t);
    this.live.splice(this.live.indexOf(worst), 1);
    return true;
  }

  add(v: Voice) { this.live.push(v); }
}
