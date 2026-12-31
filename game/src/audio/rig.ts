/** The mixer. Targets any BaseAudioContext, so the same graph renders offline in tests. */

import { OUT_GAIN } from './level';

/** Dry and reverb inputs that share their volume. */
export interface Bus { dry: GainNode; wet: GainNode }
export interface Rig {
  ctx: BaseAudioContext;
  /** app-level fade (suspend) */
  out: GainNode;
  music: Bus; // tracks connect here
  sfx: Bus; // sound effects connect here
  duck: GainNode[];
  musicVol: GainNode[];
  sfxVol: GainNode[];
  noise: AudioBuffer; // shared by every noisy sound
  wave: { organ: PeriodicWave; pluck: PeriodicWave; twang: PeriodicWave; reed: PeriodicWave };
}


const NOISE_SEC = 2;

/** Small deterministic generator, only used to fill the shared buffers. */
function lcg(seed: number) {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) | 0;
    return s / 2147483648;
  };
}

function wave(ctx: BaseAudioContext, partials: number[]): PeriodicWave {
  const imag = new Float32Array(partials.length + 1);
  imag.set(partials, 1);
  return ctx.createPeriodicWave(new Float32Array(imag.length), imag);
}

/** Linear to 0.6, then bends so that nothing can ever leave ±0.96. Input is pre-scaled by 1/4. */
function softClip(): Float32Array<ArrayBuffer> {
  const n = 2049;
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = ((i / (n - 1)) * 2 - 1) * 4;
    const a = Math.abs(x);
    c[i] = a < 0.6 ? x : Math.sign(x) * (0.6 + 0.36 * Math.tanh((a - 0.6) / 0.36));
  }
  return c;
}

/** Tiled-room impulse: a few early slaps, then a short tail that darkens. */
function tiledRoom(ctx: BaseAudioContext): AudioBuffer {
  const sr = ctx.sampleRate;
  const buf = ctx.createBuffer(2, Math.floor(sr * 0.5), sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    const r = lcg(77 + ch * 1000);
    let lp = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / sr;
      const k = 0.65 * Math.exp(-t * 4) + 0.05;
      lp += k * (r() - lp);
      d[i] = lp * Math.exp(-t * 10) * Math.min(1, t / 0.004) * Math.min(1, (0.5 - t) / 0.05);
    }
    for (const ms of ch ? [11, 23, 37] : [13, 19, 41]) d[Math.floor((ms / 1000) * sr)] += 0.5;
  }
  return buf;
}

/** Block-rate automation: filters otherwise recompute their maths for every single sample. */
export function lazy(p: AudioParam) {
  try { p.automationRate = 'k-rate'; } catch { /* older engines are always per-sample */ }
}

export function createRig(ctx: BaseAudioContext): Rig {
  const gain = (v: number, to: AudioNode) => {
    const g = ctx.createGain();
    g.gain.value = v;
    g.connect(to);
    return g;
  };

  const shape = ctx.createWaveShaper();
  shape.curve = softClip();
  shape.connect(ctx.destination);
  const out = gain(OUT_GAIN, shape);

  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.knee.value = 10;
  comp.ratio.value = 5;
  comp.attack.value = 0.004;
  comp.release.value = 0.16;
  // Browsers add make-up gain to compressors; this takes most of it back.
  comp.connect(gain(0.78, out));

  const room = ctx.createConvolver();
  room.buffer = tiledRoom(ctx);
  room.connect(gain(0.9, comp));
  const send = ctx.createBiquadFilter();
  send.type = 'highpass';
  send.channelCount = 1; // one input channel halves the reverb's work
  send.channelCountMode = 'explicit';
  send.frequency.value = 260;
  send.connect(room);

  const musicVol = [gain(1, comp), gain(1, send)];
  const duck = musicVol.map((v) => gain(1, v));
  const sfxVol = [gain(1, comp), gain(1, send)];

  const sr = ctx.sampleRate;
  const noise = ctx.createBuffer(1, sr * NOISE_SEC, sr);
  const data = noise.getChannelData(0);
  const r = lcg(1234567);
  for (let i = 0; i < data.length; i++) data[i] = r();

  return {
    ctx, out, duck, musicVol, sfxVol, noise,
    music: { dry: gain(1, duck[0]), wet: gain(1, duck[1]) },
    sfx: { dry: gain(1, sfxVol[0]), wet: gain(1, sfxVol[1]) },
    wave: {
      organ: wave(ctx, [1, 0.7, 0.45, 0.35, 0, 0.18, 0, 0.12]),
      pluck: wave(ctx, [1, 0.55, 0.3, 0.22, 0.12, 0.09, 0.05, 0.04]),
      twang: wave(ctx, [1, 0.8, 0.62, 0.5, 0.38, 0.3, 0.2, 0.16, 0.1, 0.07]),
      reed: wave(ctx, [0.6, 1, 0.8, 0.55, 0.5, 0.32, 0.24, 0.2, 0.12, 0.1, 0.06]),
    },
  };
}
