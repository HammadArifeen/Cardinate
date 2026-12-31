import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.hoisted(() => {
  const noop = () => {};
  Object.assign(globalThis, { document: { hidden: false, documentElement: { style: { setProperty: noop } }, querySelector: () => null, addEventListener: noop, removeEventListener: noop } });
});
import type { BoardApi } from '../contract/api';
import type { RunState, Tile } from '../contract/types';
import { engine } from '../engine';
import { meta } from '../meta';
import { memoryStore, testClock } from '../meta/testkit';
import { platform } from '../platform';
import { act, attachBoard, busy, noTarget, parkRun, resumeRun, run, savedRun, sawAd, noteAd, startAbility, startRun, summary, targeting } from './game';
import { route, toasts } from './store';

const RUN = 'meta.run', PROFILE = 'meta.profile';
let disk: Map<string, string>, finish: () => void;
/** A board whose animation lasts until the test says so. */
const slowBoard = () => new Proxy({}, { get: (_, k) => (k === 'play' ? () => new Promise<void>((r) => { finish = r; }) : () => {}) }) as BoardApi;
const settleDisk = async () => { await meta.flush(); await new Promise((r) => setTimeout(r, 0)); };
const tile = (uid: number): Tile => ({ uid, pips: [1, 0, 0, 0, 0, 0, 0, 0, 0], lit: [], kind: 'plain', dirs: [] });

beforeEach(async () => {
  const { data, storage } = memoryStore();
  disk = data;
  vi.spyOn(platform.storage, 'get').mockImplementation(storage.get);
  vi.spyOn(platform.storage, 'set').mockImplementation(storage.set);
  vi.spyOn(platform.storage, 'remove').mockImplementation(storage.remove);
  await meta.load(storage, testClock(2026, 12, 31).now);
  attachBoard(null);
  run.value = null; savedRun.value = null; summary.value = null; toasts.value = []; route.value = 'home';
});
const daily = () => startRun({ mode: 'daily', seed: engine.dailySeed(new Date(2026, 11, 31, 12)), companion: 'blip', companionLevel: 1, grime: 0 });
/** One play from the end: nothing can help after it. */
const lastPlay = (s: RunState) => { const c = structuredClone(s); c.stage.plays = 1; c.stage.pops = 0; c.ability.ready = false; c.ability.charge = 0; c.ability.need = 9999; return c; };
const drop = () => act({ t: 'place', hand: 0, cell: { cx: 2, cy: 2 } });

describe('the end of a game', () => {
  it('pays and saves a Daily before its last animation is over', async () => {
    await daily();
    run.value = lastPlay(run.value!);
    attachBoard(slowBoard());
    const done = drop();
    await settleDisk();
    expect(run.value!.phase.t).toBe('over');
    expect(busy.value).toBe(true);
    expect(route.value).toBe('play'); // still splashing
    expect(disk.has(RUN)).toBe(false);
    expect(JSON.parse(disk.get(PROFILE)!).profile.daily.results).toHaveLength(1);
    // the app is closed here and opened again
    await meta.load({ get: async (k) => disk.get(k) ?? null, set: async (k, v) => { disk.set(k, v); }, remove: async (k) => { disk.delete(k); } }, testClock(2026, 12, 31).now);
    expect(await meta.loadRun()).toBeNull();
    expect(meta.dailyPlayed()).toBeTruthy();
    finish(); await done;
  });
  it('shows the result after the animation, once', async () => {
    await daily();
    run.value = lastPlay(run.value!);
    attachBoard(slowBoard());
    const pay = vi.spyOn(meta, 'finishRun');
    const done = drop();
    await Promise.resolve(); await Promise.resolve();
    finish(); await done;
    expect(route.value).toBe('result');
    expect(summary.value!.daily).not.toBeNull();
    expect(pay).toHaveBeenCalledTimes(1);
    pay.mockRestore();
  });
  it('leaving during the last animation opens the result, not Home with a dead run', async () => {
    await daily();
    run.value = lastPlay(run.value!);
    attachBoard(slowBoard());
    const done = drop();
    await Promise.resolve(); await Promise.resolve();
    parkRun();
    expect(route.value).toBe('result');
    expect(savedRun.value).toBeNull();
    finish(); await done;
    expect(route.value).toBe('result');
  });
  it('settles a finished run that an older version left on disk', async () => {
    await daily();
    const over = engine.apply(lastPlay(run.value!), { t: 'place', hand: 0, cell: { cx: 2, cy: 2 } }).state;
    expect(over.phase.t).toBe('over');
    savedRun.value = over;
    await resumeRun();
    expect(route.value).toBe('result');
    expect(savedRun.value).toBeNull();
  });
});

describe('leaving and coming back', () => {
  it('keeps the newest state for Continue when a move lands after leaving', async () => {
    await startRun({ mode: 'run', seed: 'late', companion: 'blip', companionLevel: 1, grime: 0 });
    parkRun();
    await drop();
    expect(savedRun.value).toBe(run.value);
    expect(savedRun.value!.stage.playsUsed).toBe(1);
  });
  it('never brings back more pops than the run knows about', async () => {
    await daily();
    const s = structuredClone(run.value!); s.stage.popsUsed = 1;
    disk.set('oozle.poptiers', '[2,4,1]');
    savedRun.value = s;
    await resumeRun();
    run.value = lastPlay(run.value!);
    await drop();
    expect(summary.value!.daily!.pops).toEqual([2]);
  });
  it('remembers across a restart that the run showed an ad, and forgets it for the next run', async () => {
    await startRun({ mode: 'run', seed: 'ads', companion: 'blip', companionLevel: 1, grime: 0 });
    noteAd();
    savedRun.value = run.value;
    await resumeRun();
    expect(sawAd()).toBe(true);
    await startRun({ mode: 'run', seed: 'ads2', companion: 'blip', companionLevel: 1, grime: 0 });
    expect(sawAd()).toBe(false);
  });
});

describe('an ability with nothing to work on', () => {
  it('says why instead of opening an empty pick', async () => {
    await startRun({ mode: 'run', seed: 'none', companion: 'blip', companionLevel: 1, grime: 0 });
    const s = structuredClone(run.value!); s.stage.board.fill(null); s.ability.ready = true; s.ability.charge = s.ability.need;
    run.value = s;
    startAbility(); startAbility();
    expect(targeting.value).toBe(false);
    expect(toasts.value.map((t) => t.text)).toEqual(['Put a tile down first']);
    const two = structuredClone(s); two.stage.board[0] = tile(1); two.stage.board[1] = tile(2);
    expect(noTarget(two)).toBeNull();
  });
  it('asks for a second tile when the ability needs two', () => {
    const id = (Object.keys(engine.companions) as (keyof typeof engine.companions)[]).find((c) => engine.companions[c].target === 'twoCells')!;
    const s = structuredClone(engine.newRun({ mode: 'run', seed: 'two', companion: id, companionLevel: 1, grime: 0 }).state);
    s.stage.board.fill(null); s.stage.board[0] = tile(1);
    expect(noTarget(s)).toBe('Put two tiles down first');
    s.stage.board[1] = tile(2);
    expect(noTarget(s)).toBeNull();
  });
});
