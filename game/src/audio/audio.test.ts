import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAudio } from './index';
import { layerGain } from './music';
import { above, brightRoot, climb, hz, parseChart, parseChord, parseMelody, parseNote, penta, Slots, voicing } from './notes';
import { compile, Sequencer, swung } from './sequencer';
import type { Timed } from './sequencer';
import { ALL_SONGS, songFor } from './songs';

describe('notes', () => {
  it('knows its pitches', () => {
    expect(parseNote('A4')).toBe(69);
    expect(parseNote('C4')).toBe(60);
    expect(parseNote('Bb3')).toBe(parseNote('A#3'));
    expect(hz(69)).toBe(440);
    expect(hz(57)).toBeCloseTo(220);
    expect(() => parseNote('H4')).toThrow();
  });

  it('reads chords and charts', () => {
    expect(parseChord('F#m7b5')).toEqual({ root: 6, tones: [0, 3, 6, 10] });
    expect(parseChart('C6 | Dm7 G7', 16).map((c) => [c.step, c.len, c.chord.root])).toEqual([[0, 16, 0], [16, 8, 2], [24, 8, 7]]);
    expect(() => parseChord('Csus9')).toThrow();
  });

  it('rejects bars that do not add up', () => {
    expect(parseMelody('C4:4 -:4 E4:8', 16)).toEqual([{ step: 0, len: 4, midi: 60 }, { step: 8, len: 8, midi: 64 }]);
    expect(() => parseMelody('C4:4 E4:8', 16)).toThrow(/12 of 16/);
  });

  it('voices chords inside one octave', () => {
    for (const c of ['Fmaj7', 'Bdim7', 'E7', 'Am']) {
      const v = voicing(parseChord(c), 55);
      expect(v[0]).toBeGreaterThanOrEqual(55);
      expect(v[v.length - 1]).toBeLessThan(67);
    }
    expect(above(4, 28)).toBe(28);
  });

  it('climbs the pentatonic of the current key', () => {
    const key = { root: 2, minor: true }; // D minor = F major
    expect(brightRoot(key)).toBe(5);
    const pcs = new Set(Array.from({ length: 15 }, (_, i) => penta(key, i) % 12));
    expect([...pcs].sort((a, b) => a - b)).toEqual([0, 2, 5, 7, 9]);
    for (let i = 1; i < 20; i++) expect(penta(key, i)).toBeGreaterThan(penta(key, i - 1));
  });

  it('spreads any goo size over a bounded climb that ends on top', () => {
    expect([0, 1, 2, 3].map((i) => climb(i, 4))).toEqual([0, 1, 2, 3]);
    for (const n of [15, 16, 40, 225]) {
      const d = Array.from({ length: n }, (_, i) => climb(i, n));
      expect(Math.max(...d)).toBeLessThanOrEqual(15);
      expect(d[0]).toBe(0);
      expect(d[n - 1]).toBeGreaterThanOrEqual(14);
    }
  });

  it('spaces fast repeats and drops the overflow', () => {
    const s = new Slots(0.03, 0.1);
    const got = Array.from({ length: 10 }, () => s.take(1));
    expect(got.filter((x) => x !== null).length).toBe(4);
    expect(got[1]! - got[0]!).toBeCloseTo(0.03);
    expect(s.take(5)).toBe(5);
  });
});

describe('songs', () => {
  it.each(ALL_SONGS.map((s) => [s.id, s] as const))('%s is well formed', (_, song) => {
    for (const sec of Object.values(song.sections)) {
      expect(parseMelody(sec.mel, song.bar).length).toBeGreaterThan(8);
      expect(sec.mel.split('|').length).toBe(sec.chords.split('|').length);
      expect(sec.chords.split('|').length % 8).toBe(0);
    }
    for (const part of [...song.drums, ...song.fill, ...song.comp, ...song.arp]) for (const p of part.p) expect(p).toHaveLength(song.bar);
    const score = compile(song);
    expect(score.steps / song.bar).toBeGreaterThanOrEqual(32);
    for (const e of score.evs) {
      expect(e.step).toBeGreaterThanOrEqual(0);
      expect(e.step).toBeLessThan(score.steps);
      if (e.midi) { expect(e.midi).toBeGreaterThan(23); expect(e.midi).toBeLessThan(109); }
    }
  });

  it('gives every world its own tune and tolerates odd worlds', () => {
    expect(new Set([0, 1, 2, 3, 4].map((w) => songFor('stage', w).id)).size).toBe(5);
    expect(new Set([0, 1, 2, 3, 4].map((w) => compile(songFor('boss', w)).key.root)).size).toBe(5);
    expect(songFor('stage', 7).id).toBe(songFor('stage', 2).id);
    expect(songFor('stage', -1).id).toBe(songFor('stage', 4).id);
  });
});

describe('sequencer', () => {
  const score = compile(songFor('stage', 0));
  const loop = score.steps * score.stepSec;

  it('swings offbeats and keeps beats', () => {
    expect(swung(4, 0.66)).toBe(4);
    expect(swung(6, 0.5)).toBe(6);
    expect(swung(2, 0.66)).toBeCloseTo(2.64);
    expect(swung(3, 0.66)).toBeLessThan(4);
  });

  it('plays each event exactly once however it is pulled', () => {
    const seq = new Sequencer(score, 1);
    const out: Timed[] = [];
    for (let t = 0; t < loop + 1; t += 0.07) seq.pull(t, Math.min(t + 0.25, loop + 1), out);
    expect(out.map((o) => o.ev)).toEqual(score.evs);
    for (let i = 1; i < out.length; i++) expect(out[i].t).toBeGreaterThanOrEqual(out[i - 1].t);
  });

  it('loops seamlessly', () => {
    const seq = new Sequencer(score, 0);
    const again = seq.pull(loop, loop + 2);
    const first = new Sequencer(score, 0).pull(0, 2);
    expect(again.map((o) => o.ev)).toEqual(first.map((o) => o.ev));
    expect(again[0].t).toBeCloseTo(loop + first[0].t);
  });

  it('skips after a stall instead of bursting', () => {
    const seq = new Sequencer(score, 0);
    seq.pull(0, 0.2);
    for (const stall of [9, loop * 3 + 5]) for (const o of seq.pull(stall, stall + 0.2)) expect(o.t).toBeGreaterThanOrEqual(stall - 0.031);
  });

  it('finds the next beat', () => {
    const seq = new Sequencer(score, 10);
    const beat = 4 * score.stepSec;
    expect(seq.nextBeat(3)).toBe(10);
    expect(seq.nextBeat(10 + beat * 2.5)).toBeCloseTo(10 + beat * 3);
    expect(seq.nextBeat(10 + beat * 3)).toBeCloseTo(10 + beat * 3);
  });
});

describe('layers', () => {
  it('fade in one after another', () => {
    expect([0, 1, 2, 3].map((l) => layerGain(l, 0))).toEqual([1, 0, 0, 0]);
    expect([0, 1, 2, 3].map((l) => layerGain(l, 1))).toEqual([1, 1, 1, 1]);
    expect(layerGain(1, 0.5)).toBeGreaterThan(layerGain(2, 0.5));
  });
});

describe('without WebAudio', () => {
  it('is a silent no-op', () => {
    const a = createAudio();
    expect(() => {
      a.unlock();
      a.music('stage', 1);
      a.intensity(0.5);
      a.cue({ c: 'burst', tier: 5 });
      a.event({ e: 'slipped' });
      a.ui('tap');
      a.setVolumes({ music: 0, sfx: 1 });
      a.suspend(true);
      a.suspend(false);
      a.music(null);
    }).not.toThrow();
  });
});

describe('sleeping', () => {
  class FakeContext {
    state = 'running'; currentTime = 0; sampleRate = 8000; destination = {};
    constructor() { made.push(this); }
    addEventListener() {}
    async suspend() { this.state = 'suspended'; }
    async resume() { this.state = 'running'; }
  }
  const made: FakeContext[] = [];
  const param = () => ({ value: 0, automationRate: '', setTargetAtTime() {}, cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} });
  const node = () => new Proxy({ connect() {}, start() {}, stop() {}, disconnect() {} } as Record<string, unknown>, { get: (t, k) => t[k as string] ?? (t[k as string] = param()), set: (t, k, v) => { t[k as string] = v; return true; } });
  for (const m of ['Gain', 'WaveShaper', 'DynamicsCompressor', 'Convolver', 'BiquadFilter', 'BufferSource', 'Oscillator', 'PeriodicWave', 'StereoPanner', 'ConstantSource', 'Delay']) Object.assign(FakeContext.prototype, { [`create${m}`]: node });
  Object.assign(FakeContext.prototype, { createBuffer: (ch: number, n: number) => ({ getChannelData: () => new Float32Array(n), duration: n, numberOfChannels: ch }) });
  const start = async () => {
    vi.useFakeTimers(); vi.stubGlobal('AudioContext', FakeContext); vi.stubGlobal('addEventListener', () => {});
    const a = createAudio();
    a.unlock();
    await vi.dynamicImportSettled(); await vi.advanceTimersByTimeAsync(100);
    return { a, ctx: () => made[made.length - 1] };
  };
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('stays asleep while any reason to be quiet is left', async () => {
    const { a, ctx } = await start();
    a.suspend(true); await vi.advanceTimersByTimeAsync(100); // the ad opens
    expect(ctx().state).toBe('suspended');
    a.suspend(true); a.suspend(false); await vi.advanceTimersByTimeAsync(100); // out to the store page and back
    expect(ctx().state).toBe('suspended');
    a.suspend(false); await vi.advanceTimersByTimeAsync(100);
    expect(ctx().state).toBe('running');
  });
  it('lets go of the audio output when both volumes are at zero', async () => {
    const { a, ctx } = await start();
    a.setVolumes({ music: 0, sfx: 0 }); await vi.advanceTimersByTimeAsync(100);
    expect(ctx().state).toBe('suspended');
    expect(vi.getTimerCount()).toBe(0);
    a.setVolumes({ music: 0, sfx: 0.5 }); await vi.advanceTimersByTimeAsync(100);
    expect(ctx().state).toBe('running');
    expect(vi.getTimerCount()).toBe(1);
  });
  it('never opens the audio output for a player who has muted everything', () => {
    vi.stubGlobal('AudioContext', FakeContext);
    const n = made.length, a = createAudio();
    a.setVolumes({ music: 0, sfx: 0 }); a.unlock();
    expect(made.length).toBe(n);
  });
});
