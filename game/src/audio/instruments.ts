/** The band. Each player builds a handful of nodes per note into `out` and lets them die. */
import { hz } from './notes';
import { lazy } from './rig';
import type { Rig } from './rig';
import type { Inst } from './songs';

export interface Hit { t: number; dur: number; midi: number; from: number; vel: number }
type Play = (r: Rig, out: AudioNode, h: Hit) => void;

/** Percussive envelope: click-free attack, exponential fall of 60 dB in `d` seconds. */
export function strike(p: AudioParam, t: number, peak: number, a: number, d: number) {
  p.setValueAtTime(0, t);
  p.linearRampToValueAtTime(peak, t + a);
  p.exponentialRampToValueAtTime(peak * 0.001, t + a + d);
}

/** Like strike, but damped at `off`. Returns the time it is silent. */
function damped(p: AudioParam, t: number, peak: number, a: number, d: number, off: number): number {
  const end = t + a + d;
  if (off >= end - 0.02) { strike(p, t, peak, a, d); return end; }
  p.setValueAtTime(0, t);
  p.linearRampToValueAtTime(peak, t + a);
  p.exponentialRampToValueAtTime(peak * 0.001 ** ((off - t - a) / d), off);
  p.setTargetAtTime(0, off, 0.03);
  return off + 0.21;
}

/** Sustained envelope; returns the time it is silent. */
export function sustain(p: AudioParam, t: number, peak: number, a: number, dur: number, rel: number): number {
  const end = t + Math.max(a, dur);
  p.setValueAtTime(0, t);
  p.linearRampToValueAtTime(peak, t + a);
  p.setValueAtTime(peak, end);
  p.setTargetAtTime(0, end, rel / 5);
  return end + rel * 1.5;
}

function osc(r: Rig, type: OscillatorType | PeriodicWave, f: number, t: number, end: number, to: AudioNode): OscillatorNode {
  const o = r.ctx.createOscillator();
  if (type instanceof PeriodicWave) o.setPeriodicWave(type);
  else o.type = type;
  o.frequency.setValueAtTime(f, t);
  o.connect(to);
  o.start(t);
  o.stop(end);
  return o;
}

function amp(r: Rig, to: AudioNode): GainNode {
  const g = r.ctx.createGain();
  g.gain.value = 0;
  g.connect(to);
  return g;
}

function filt(r: Rig, type: BiquadFilterType, f: number, q: number, to: AudioNode): BiquadFilterNode {
  const b = r.ctx.createBiquadFilter();
  b.type = type;
  lazy(b.frequency);
  b.frequency.value = f;
  b.Q.value = q;
  b.connect(to);
  return b;
}

/** Struck bar: fundamental plus one or two quickly dying overtones. */
function bar(partials: readonly (readonly [ratio: number, level: number, decay: number])[], decay: number, level: number, bend = 1): Play {
  return (r, out, h) => {
    const f = hz(h.midi);
    const d = decay * Math.min(1.4, Math.sqrt(440 / f));
    for (const [ratio, lv, dk] of partials) {
      if (f * ratio > 12000) continue;
      const g = amp(r, out);
      strike(g.gain, h.t, h.vel * level * lv, 0.002, d * dk);
      const o = osc(r, 'sine', f * ratio * bend, h.t, h.t + d * dk + 0.01, g);
      if (bend !== 1) o.frequency.exponentialRampToValueAtTime(f * ratio, h.t + 0.035);
    }
  };
}

function pluck(wave: 'pluck' | 'twang' | 'reed', level: number, decay: number, bright: number, vib = 0): Play {
  return (r, out, h) => {
    const f = hz(h.midi);
    const g = amp(r, out);
    const lp = filt(r, 'lowpass', 800, 1, g);
    lp.frequency.setValueAtTime(Math.min(9000, f * bright * (0.6 + h.vel * 0.6)), h.t);
    lp.frequency.exponentialRampToValueAtTime(Math.max(300, f * 1.4), h.t + decay * 0.6);
    const stop = damped(g.gain, h.t, h.vel * level, 0.002, decay, h.t + Math.max(0.09, h.dur * 1.05));
    const o = osc(r, r.wave[wave], h.from ? hz(h.from) : f * 0.985, h.t, stop, lp);
    o.frequency.exponentialRampToValueAtTime(f, h.t + 0.03);
    if (vib) {
      const depth = r.ctx.createGain();
      depth.gain.value = f * vib;
      depth.connect(o.frequency);
      osc(r, 'sine', 5.2, h.t, stop, depth);
    }
  };
}

/** Gliding, vibrato'd voices. */
function singer(type: OscillatorType, level: number, glide: number, vibHz: number, vib: number, breath: number): Play {
  return (r, out, h) => {
    const f = hz(h.midi);
    const g = amp(r, out);
    const end = sustain(g.gain, h.t, h.vel * level, 0.045, h.dur * 0.94, 0.16);
    const o = osc(r, type, h.from ? hz(h.from) : f * 0.9, h.t, end, g);
    o.frequency.exponentialRampToValueAtTime(f, h.t + Math.min(glide, h.dur * 0.6));
    const depth = r.ctx.createGain();
    depth.gain.setValueAtTime(0, h.t);
    depth.gain.linearRampToValueAtTime(f * vib, h.t + Math.min(0.4, h.dur));
    depth.connect(o.frequency);
    osc(r, 'sine', vibHz, h.t, end, depth);
    if (breath) {
      const bg = amp(r, out);
      const e2 = sustain(bg.gain, h.t, h.vel * breath, 0.03, h.dur * 0.8, 0.1);
      noise(r, h.t, e2, filt(r, 'bandpass', f * 1.5, 1.5, bg));
    }
  };
}

function noise(r: Rig, t: number, end: number, to: AudioNode) {
  const s = r.ctx.createBufferSource();
  s.buffer = r.noise;
  s.loop = true;
  s.connect(to);
  s.start(t, (t * 7.31) % 1.9);
  s.stop(end);
}

function shaker(type: BiquadFilterType, f: number, q: number, level: number, a: number, d: number): Play {
  return (r, out, h) => {
    const g = amp(r, out);
    strike(g.gain, h.t, h.vel * level, a, d);
    noise(r, h.t, h.t + a + d, filt(r, type, f, q, g));
  };
}

function drum(f0: number, f1: number, fall: number, level: number, d: number, type: OscillatorType = 'sine'): Play {
  return (r, out, h) => {
    const g = amp(r, out);
    strike(g.gain, h.t, h.vel * level, 0.002, d);
    const o = osc(r, type, f0, h.t, h.t + d + 0.01, g);
    o.frequency.exponentialRampToValueAtTime(f1, h.t + fall);
  };
}

const both = (...ps: Play[]): Play => (r, out, h) => { for (const p of ps) p(r, out, h); };

export interface Voicing { play: Play; pan: number; room: number; /** bus tremolo depth */ trem?: number }

export const BAND: Record<Inst, Voicing> = {
  vibes: { play: bar([[1, 1, 1], [4, 0.22, 0.22], [10, 0.05, 0.06]], 1.9, 0.2), pan: -0.2, room: 0.3, trem: 0.28 },
  marimba: { play: bar([[1, 1, 1], [3.93, 0.3, 0.3], [9.2, 0.1, 0.08]], 0.7, 0.3), pan: 0.12, room: 0.25 },
  pan: { play: bar([[1, 1, 1], [2, 0.45, 0.6], [3.01, 0.16, 0.35], [4.1, 0.08, 0.2]], 1.0, 0.22, 1.03), pan: 0.1, room: 0.3 },
  box: { play: bar([[1, 1, 1], [2.99, 0.2, 0.35], [6.2, 0.1, 0.08]], 1.5, 0.15), pan: 0.3, room: 0.4 },
  organ: {
    play: (r, out, h) => {
      const g = amp(r, out);
      const end = sustain(g.gain, h.t, h.vel * 0.1, 0.012, h.dur * 0.85, 0.07);
      osc(r, r.wave.organ, hz(h.midi), h.t, end, g);
    },
    pan: -0.3, room: 0.2, trem: 0.35,
  },
  nylon: { play: pluck('pluck', 0.15, 1.1, 7), pan: 0.32, room: 0.18 },
  harpsi: { play: pluck('reed', 0.14, 1.1, 11), pan: 0.3, room: 0.22 },
  twang: { play: pluck('twang', 0.27, 2.2, 7, 0.006), pan: 0.05, room: 0.35 },
  theremin: { play: singer('sine', 0.17, 0.13, 5.6, 0.014, 0), pan: 0.18, room: 0.4 },
  whistle: { play: singer('triangle', 0.15, 0.06, 5, 0.008, 0.05), pan: -0.12, room: 0.35 },
  bass: {
    play: (r, out, h) => {
      const f = hz(h.midi);
      const g = amp(r, out);
      const stop = damped(g.gain, h.t, h.vel * 0.3, 0.006, 1.7, h.t + h.dur * 0.95);
      const lp = filt(r, 'lowpass', 900, 0.7, g);
      lp.frequency.setValueAtTime(1300, h.t);
      lp.frequency.exponentialRampToValueAtTime(320, h.t + 0.22);
      const o = osc(r, 'triangle', f * 1.03, h.t, stop, lp);
      o.frequency.exponentialRampToValueAtTime(f, h.t + 0.04);
      // the octave carries the line on phone speakers
      const o2 = osc(r, r.wave.pluck, f * 2, h.t, stop, lp);
      o2.detune.value = 3;
    },
    pan: 0, room: 0.04,
  },
  kick: { play: both(drum(130, 52, 0.07, 0.46, 0.3), drum(420, 120, 0.03, 0.26, 0.06, 'triangle')), pan: 0, room: 0.05 },
  brush: { play: both(shaker('bandpass', 2600, 0.6, 0.42, 0.002, 0.22), drum(240, 180, 0.03, 0.12, 0.09)), pan: 0.08, room: 0.2 },
  swish: { play: shaker('bandpass', 4200, 0.7, 0.2, 0.12, 0.4), pan: -0.1, room: 0.2 },
  hat: { play: shaker('highpass', 8200, 0.7, 0.5, 0.001, 0.09), pan: 0.28, room: 0.05 },
  shake: { play: shaker('bandpass', 6400, 1.1, 0.46, 0.018, 0.09), pan: -0.34, room: 0.08 },
  rim: { play: both(drum(1720, 1640, 0.02, 0.22, 0.07, 'triangle'), drum(620, 560, 0.02, 0.18, 0.07)), pan: 0.24, room: 0.22 },
  snap: { play: both(shaker('bandpass', 1900, 3.2, 1, 0.001, 0.14), shaker('bandpass', 3300, 4, 0.5, 0.001, 0.08)), pan: -0.18, room: 0.5 },
  bongoH: { play: drum(470, 390, 0.03, 0.2, 0.18), pan: -0.26, room: 0.15 },
  bongoL: { play: drum(320, 250, 0.04, 0.23, 0.26), pan: -0.16, room: 0.15 },
  cow: { play: both(drum(562, 560, 0.05, 0.13, 0.12, 'triangle'), drum(845, 842, 0.05, 0.15, 0.16, 'triangle')), pan: 0.36, room: 0.12 },
  drop: {
    play: (r, out, h) => {
      const f = [523, 659, 784, 587][Math.floor(h.t * 9) % 4];
      drum(f, f * 2.3, 0.07, 0.3, 0.12)(r, out, h);
    },
    pan: 0.42, room: 0.6,
  },
  guiro: {
    play: (r, out, h) => {
      const g = amp(r, out);
      const n = h.vel > 0.8 ? 11 : 4;
      for (let i = 0; i < n; i++) strike(g.gain, h.t + i * 0.013, h.vel * 0.6 * (0.5 + (i / n) * 0.5), 0.002, 0.009);
      noise(r, h.t, h.t + n * 0.013 + 0.01, filt(r, 'bandpass', 3400, 2.5, g));
    },
    pan: -0.38, room: 0.12,
  },
  tri: { play: bar([[1, 1, 1], [2.76, 0.6, 0.8]], 1.2, 0.09), pan: 0.4, room: 0.3 },
  ride: { play: both(shaker('highpass', 7000, 0.7, 0.26, 0.001, 0.32), drum(3150, 3140, 0.05, 0.03, 0.22, 'triangle')), pan: 0.34, room: 0.12 },
};
/** The triangle has no written pitch. */
export const UNPITCHED: Partial<Record<Inst, number>> = { tri: 88 };
