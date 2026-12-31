import { beforeEach, describe, expect, test, vi } from 'vitest';
import { BRAND } from '../contract/brand';
import { engine } from '../engine/index';
import { SKINS } from '../contract/theme';
import type { CompanionId } from '../contract/types';
import { HATCH, MAX_LEVEL, SKIN_PRICE, grimeBonus, levelForXp, mutationsAt, runPay, tankRate, xpForLevel } from './economy';
import { dareKind, findDare, lostDaily, meta, restoreOwned } from './index';
import { PASS_STOP_MS, PASS_TIER_XP, passTiersOf, seasonOf } from './pass';
import { TEMPLATES, rollQuests } from './quests';
import { decodeRun, decodeSave, freshProfile } from './save';
import { buildDareLink, buildGrid, cleanName, dailyNumberOf } from './share';
import { finished, memoryStore, testClock } from './testkit';
import { dayNumber, isDayKey, weekKey } from './time';

let mem = memoryStore();
let clock = testClock(2027, 3, 3);
const me = () => meta.profile.value;
const load = () => meta.load(mem.storage, clock.now);
/** Reach a level the honest way: xp from runs. */
const reachLevel = (n: number) => { while (me().level < n) meta.finishRun(finished({ stats: { stagesCleared: 6, bossesBeaten: 1, biggestGoo: 30 } })); };
const playDaily = (tiers = [1, 2], score = 1500) => meta.finishDaily(finished({ mode: 'daily', seed: meta.today(), stats: { score, stagesCleared: 0 } }), tiers);
const rich = async (extra: object = {}) => {
  mem.data.set('meta.profile', JSON.stringify({ v: 1, profile: { ...freshProfile(clock.now()), xp: 5000, globs: 99999, pearls: 9999, ...extra } }));
  await load();
};

beforeEach(async () => { mem = memoryStore(); clock = testClock(2027, 3, 3); await load(); });

describe('calendar', () => {
  test('ISO weeks across year ends', () => {
    expect(weekKey('2026-12-31')).toBe('2026-W53');
    expect(weekKey('2027-01-03')).toBe('2026-W53');
    expect(weekKey('2027-01-04')).toBe('2027-W01');
    expect(weekKey('2024-12-30')).toBe('2025-W01');
  });
  test('day keys', () => {
    expect(isDayKey('2027-02-30')).toBe(false);
    expect(dayNumber('2028-03-01') - dayNumber('2028-02-28')).toBe(2);
    clock.set(2027, 3, 3, 0); expect(meta.today()).toBe('2027-03-03');
    clock.set(2027, 3, 3, 23); expect(meta.today()).toBe('2027-03-03');
  });
});

describe('levels and features', () => {
  test('curve is monotonic and inverts', () => {
    for (let l = 1; l < MAX_LEVEL; l++) {
      expect(xpForLevel(l + 1)).toBeGreaterThan(xpForLevel(l));
      expect(levelForXp(xpForLevel(l))).toBe(l);
      if (l > 1) expect(levelForXp(xpForLevel(l) - 1)).toBe(l - 1);
    }
  });
  test('the first run always reaches level 2, however short', () => {
    const s = meta.finishRun(finished({ stats: { stagesCleared: 0, plays: 1, score: 0, bonusDone: 0 } }));
    expect(s).toMatchObject({ levelBefore: 1, levelAfter: 2, globs: 60 });
    expect(new Set(s.unlocked)).toEqual(new Set(['companions', 'tank']));
    expect(meta.features.value.has('quests')).toBe(false);
    expect(meta.tank().stored).toBeGreaterThan(0);
  });
  test('grime opens with the first win only', () => {
    expect(meta.finishRun(finished()).unlocked).not.toContain('grime');
    expect(meta.finishRun(finished({ won: true, stats: { stagesCleared: 12, bossesBeaten: 3 } })).unlocked).toContain('grime');
    expect(me()).toMatchObject({ wins: 1, grimeUnlocked: 1 });
    meta.finishRun(finished({ won: true, grime: 1, stats: { stagesCleared: 12, bossesBeaten: 3 } }));
    expect(me().grimeUnlocked).toBe(2);
  });
  test('the first win on each grime level pays pearls once, level 10 included', () => {
    const win = (grime: number) => meta.finishRun(finished({ won: true, grime, stats: { stagesCleared: 12, bossesBeaten: 3 } })).firstGrime;
    expect(win(0)).toBeUndefined();
    for (let g = 1; g <= 10; g++) { expect(win(g)).toEqual({ level: g, n: 10 }); expect(win(g)).toBeUndefined(); }
    expect(win(1)).toBeUndefined();
  });
  test('levels 6 to 17 each add one mutation to the draw, and the result says which', () => {
    for (let l = 6; l <= 17; l++) expect(mutationsAt(l).length - mutationsAt(l - 1).length, `level ${l}`).toBe(1);
    expect(mutationsAt(17)).toHaveLength(Object.keys(engine.mutations).length);
    expect(meta.openMutations()).not.toContain('fusewarm');
    const seen: string[] = [];
    while (me().level < 8) seen.push(...meta.finishRun(finished({ stats: { stagesCleared: 6, bossesBeaten: 1 } })).mutations);
    expect(seen).toEqual(expect.arrayContaining(['fusewarm', 'vacuum']));
    expect(meta.openMutations()).toContain('fusewarm');
  });
  test('every grime level pays more than the one before', () => {
    for (let g = 1; g <= 10; g++) expect(grimeBonus(g)).toBeGreaterThan(grimeBonus(g - 1));
  });
  test('pay matches the design targets', () => {
    expect(runPay(finished({ stats: { stagesCleared: 1, score: 200, bonusDone: 0 } })).globs).toBeCloseTo(47, -1);
    const mid = runPay(finished({ stats: { stagesCleared: 5, bossesBeaten: 1, score: 3000, bonusDone: 2 } })).globs;
    expect(mid).toBeGreaterThan(130); expect(mid).toBeLessThan(175);
    const win = runPay(finished({ won: true, stats: { stagesCleared: 12, bossesBeaten: 3, score: 12000, bonusDone: 5 } })).globs;
    expect(win).toBeGreaterThan(370); expect(win).toBeLessThan(440);
    expect(runPay(finished({ stats: { stagesCleared: 0, plays: 0, score: 0, bonusDone: 0 } }))).toEqual({ globs: 0, xp: 0, passXp: 0 });
  });
});

describe('finishing runs', () => {
  test('a run is paid once, even after a restart', async () => {
    const s = finished();
    const a = meta.finishRun(s), globs = me().globs;
    expect(meta.finishRun(s)).toBe(a);
    await meta.flush(); await load();
    expect(meta.finishRun(s).globs).toBe(0);
    expect(me()).toMatchObject({ globs, runs: 1 });
  });
  test('doubling works once', () => {
    const s = meta.finishRun(finished()), before = me().globs;
    const d = meta.doubleGlobs(s);
    expect(d).toMatchObject({ globs: s.globs * 2, doubled: true });
    meta.doubleGlobs(s); meta.doubleGlobs(d);
    expect(me().globs).toBe(before + s.globs);
  });
  test('records are named only when beaten', () => {
    expect(meta.finishRun(finished()).records).toEqual([]);
    expect(meta.finishRun(finished({ stats: { score: 900, biggestGoo: 30 } })).records.sort()).toEqual(['Best score', 'Biggest goo']);
  });
  test('beaten Cleaners and met mutations are picked up from the run save', () => {
    const s = finished({ seed: 'boss' });
    s.stage.cleaner = { id: 'squeegee', mini: false, intent: null, frozen: 0 }; s.stage.status = 'cleared';
    s.phase = { t: 'mutation', options: ['topdog', 'lucky', 'greed'], source: 'boss' };
    meta.saveRun(s); meta.saveRun(s);
    meta.finishRun(finished({ seed: 'boss' }));
    expect(me().beatenCleaners).toEqual({ squeegee: 1 });
    expect(me().seenMutations).toEqual(['topdog', 'lucky', 'greed']);
  });
  test('practice and dares pay a little and leave run records alone', () => {
    meta.finishRun(finished());
    const { runs, bestScore, globs } = me();
    meta.finishRun(finished({ mode: 'practice', stats: { score: 99999 } }));
    expect(me()).toMatchObject({ runs, bestScore, globs: globs + 10 });
  });
});

describe('saving', () => {
  test('round trip, debounced', async () => {
    await meta.flush();
    vi.useFakeTimers();
    try {
      meta.setSettings({ name: 'Ada' });
      expect(mem.data.get('meta.profile')).not.toContain('Ada');
      await vi.advanceTimersByTimeAsync(500);
      expect(mem.data.get('meta.profile')).toContain('Ada');
    } finally { vi.useRealTimers(); }
    const before = me();
    await meta.flush(); await load();
    expect(me()).toEqual(before);
  });
  test('a broken save falls back to the backup, then to a new profile', async () => {
    meta.finishRun(finished()); await meta.flush();
    meta.setSettings({ music: 0.2 }); await meta.flush();
    mem.data.set('meta.profile', mem.data.get('meta.profile')!.slice(0, 200));
    await load();
    expect(me().runs).toBe(1);
    mem.data.set('meta.profile', '%%%'); mem.data.set('meta.profile.bak', 'null');
    await load();
    expect(me()).toMatchObject({ runs: 0, globs: 0, equipped: 'blip' });
  });
  test('nonsense fields are repaired, the rest is kept', async () => {
    mem.data.set('meta.profile', JSON.stringify({ v: 1, profile: {
      globs: 250, pearls: -5, xp: 'lots', companions: { gulp: { level: 99 }, evil: { level: 1 } }, equipped: 'evil', skins: ['lava', 'nope'], skin: 'nope', settings: { music: 7, name: '<b>Al</b>' },
      daily: { last: 'yesterday', streak: 4, results: [1, { date: '2027-02-02', score: 9 }] }, quests: 5, tank: null, purchases: ['pass', 'x'] } }));
    await load();
    expect(me()).toMatchObject({ globs: 250, pearls: 0, xp: 0, level: 1, companions: { blip: { level: 1 }, gulp: { level: 5 } }, equipped: 'blip', skins: ['classic', 'lava'], skin: 'classic', purchases: ['pass'] });
    expect(me().settings).toMatchObject({ music: 1, name: 'Al' });
    expect(me().daily.results).toHaveLength(1);
  });
  test('migrations run in order', () => {
    const bump = (e: { v: number; profile: unknown; ledger: unknown }) => ({ ...e, profile: { ...(e.profile as { globs: number }), globs: (e.profile as { globs: number }).globs + 1 } });
    expect(decodeSave('{"v":1,"profile":{"globs":1}}', 0, { 1: bump, 2: bump }, 3)!.profile.globs).toBe(3);
  });
  test('a failing disk never throws and is retried', async () => {
    const set = mem.storage.set;
    mem.storage.set = () => Promise.reject(new Error('full'));
    meta.finishRun(finished()); await meta.flush();
    mem.storage.set = set;
    await meta.flush(); await load();
    expect(me().runs).toBe(1);
  });
  test('run save', async () => {
    const s = finished({ seed: 'keep' });
    meta.saveRun(s); await meta.flush(); await load();
    expect(await meta.loadRun()).toEqual(s);
    meta.finishRun(s); await meta.flush(); await load();
    expect(await meta.loadRun()).toBeNull();
    mem.data.set('meta.run', '{"v":1,"seed":"x"');
    expect(await meta.loadRun()).toBeNull();
  });
  test('a run save with names this build does not know is refused, not shown', () => {
    const s = finished({ seed: 'old' });
    expect(decodeRun(JSON.stringify(s))).toEqual(s);
    const bad = (change: (x: any) => void) => { const c = structuredClone(s); change(c); return decodeRun(JSON.stringify(c)); };
    expect(bad((c) => { c.mutations = [{ id: 'removedone', n: 1 }]; })).toBeNull();
    expect(bad((c) => { c.ability.companion = 'ghostly'; })).toBeNull();
    expect(bad((c) => { c.phase = { t: 'disco' }; })).toBeNull();
    expect(bad((c) => { c.phase = { t: 'mutation', options: ['gone'], source: 'boss' }; })).toBeNull();
    expect(bad((c) => { c.stage.cleaner = { id: 'ghost', mini: false, intent: null, frozen: 0 }; })).toBeNull();
    expect(bad((c) => { c.deck = [{ uid: 1, pips: Array(9).fill(0), lit: [], kind: 'wobble', dirs: [] }]; })).toBeNull();
    expect(bad((c) => { c.stage.board[3] = { uid: 1, pips: [9, 0, 0, 0, 0, 0, 0, 0, 0], lit: [], kind: 'plain', dirs: [] }; })).toBeNull();
    expect(bad((c) => { c.stage.world = 1; })).not.toBeNull();
  });
  test('the reward reaches the disk before the finished run leaves it', async () => {
    const s = finished({ seed: 'order' });
    meta.saveRun(s); await meta.flush();
    const { set, remove } = mem.storage, log: string[] = [];
    mem.storage.set = (k, v) => { log.push(`set ${k}`); return set(k, v); };
    mem.storage.remove = (k) => { log.push(`remove ${k}`); return remove(k); };
    meta.saveRun(null); meta.finishRun(s); await meta.flush();
    expect(log.indexOf('set meta.profile')).toBeGreaterThan(-1);
    expect(log.indexOf('remove meta.run')).toBeGreaterThan(log.indexOf('set meta.profile'));
  });
  test('a run stays on the disk while its reward cannot be written', async () => {
    const s = finished({ seed: 'stuck' });
    meta.saveRun(s); await meta.flush();
    const set = mem.storage.set;
    mem.storage.set = () => Promise.reject(new Error('full'));
    meta.finishRun(s); await meta.flush();
    expect(mem.data.has('meta.run')).toBe(true);
    mem.storage.set = set; await meta.flush();
    expect(mem.data.has('meta.run')).toBe(false);
  });
  test('two tabs: the newest one writes, the older one stops', async () => {
    meta.setSettings({ name: 'First' }); await meta.flush();
    vi.resetModules();
    const other = await import('./index');
    await other.meta.load(mem.storage, clock.now);
    other.meta.grant('pearls_m'); await other.meta.flush();
    meta.setSettings({ music: 0.1 }); meta.saveRun(finished()); await meta.flush();
    const { stale } = await import('./index');
    expect(stale.value).toBe(false);
    expect(mem.data.has('meta.run')).toBe(false);
    await load();
    expect(me()).toMatchObject({ pearls: 220, purchases: ['pearls_m'] });
    expect(me().settings).toMatchObject({ name: 'First', music: 0.7 });
  });
  test('reset clears everything', async () => {
    meta.finishRun(finished()); await meta.resetAll(); await load();
    expect(me().runs).toBe(0);
  });
});

describe('daily and streak', () => {
  beforeEach(() => reachLevel(3));
  test('counts days, once each', () => {
    playDaily(); playDaily([3], 9999);
    expect(me().daily).toMatchObject({ streak: 1, last: '2027-03-03' });
    expect(me().daily.results).toHaveLength(1);
    expect(meta.dailyPlayed()).toBe(true);
    clock.addDays(1);
    expect(meta.dailyPlayed()).toBe(false);
    playDaily();
    expect(me().daily).toMatchObject({ streak: 2, bestStreak: 2 });
  });
  test('finishRun after finishDaily returns the same payment, not a second one', () => {
    const before = me().globs;
    const s = finished({ mode: 'daily', seed: meta.today() });
    meta.finishDaily(s, [2]);
    const paid = me().globs;
    const sum = meta.finishRun(s);
    expect(me().globs).toBe(paid);
    expect(paid - before).toBeGreaterThanOrEqual(sum.globs);
    expect(sum.globs).toBe(60);
  });
  test('one missed day costs a freeze, the week gives a new one', () => {
    playDaily(); clock.addDays(2); // Wednesday, then Friday
    expect(meta.useFreezeIfNeeded()).toBe(true);
    expect(meta.useFreezeIfNeeded()).toBe(false);
    playDaily();
    expect(me().daily).toMatchObject({ streak: 2, freezes: 0 });
    clock.addDays(3); meta.refreshQuests(); // Monday
    expect(me().daily.freezes).toBe(1);
  });
  test('a gap wider than the freezes ends the streak but not the best', () => {
    playDaily(); clock.addDays(1); playDaily(); clock.addDays(5);
    expect(meta.useFreezeIfNeeded()).toBe(false);
    expect(me().daily).toMatchObject({ streak: 0, bestStreak: 2 });
    playDaily();
    expect(me().daily.streak).toBe(1);
  });
  test('moving the clock back keeps the streak', () => {
    playDaily(); clock.addDays(1); playDaily();
    clock.addDays(-1); expect(meta.useFreezeIfNeeded()).toBe(false);
    expect(me().daily.streak).toBe(2);
    clock.addDays(2); playDaily();
    expect(me().daily.streak).toBe(3);
  });
  test('a clock that was years ahead does not freeze the streak in place', () => {
    clock.addDays(700); playDaily(); clock.addDays(-700);
    playDaily(); expect(me().daily).toMatchObject({ last: '2027-03-03', streak: 2 });
    clock.addDays(1); playDaily(); expect(me().daily.streak).toBe(3);
  });
  test('a Daily finished after midnight counts for its own day', () => {
    const s = finished({ mode: 'daily', seed: meta.today() });
    clock.addDays(1, 0);
    expect(meta.finishDaily(s, []).date).toBe('2027-03-03');
    expect(meta.dailyPlayed()).toBe(false);
    playDaily(); expect(me().daily.streak).toBe(2);
  });
  test('a Daily left half-played overnight keeps the streak waiting for it', async () => {
    for (let i = 0; i < 5; i++) { playDaily(); clock.addDays(1); }
    const s = finished({ mode: 'daily', seed: meta.today() }), { freezes } = me().daily;
    meta.saveRun(s); await meta.flush();
    clock.addDays(1, 9); await load(); await meta.loadRun();
    expect(meta.useFreezeIfNeeded()).toBe(false);
    expect(me().daily).toMatchObject({ streak: 5, freezes });
    meta.finishDaily(s, []); expect(me().daily).toMatchObject({ streak: 6, freezes });
    expect(meta.finishRun(s).globs).toBe(50 + 10 * 6);
  });
  test('thrown away instead, that day counts as missed after all', async () => {
    playDaily(); clock.addDays(1);
    meta.saveRun(finished({ mode: 'daily', seed: meta.today() }));
    clock.addDays(1); expect(meta.useFreezeIfNeeded()).toBe(false);
    meta.saveRun(null); expect(meta.useFreezeIfNeeded()).toBe(true);
    expect(me().daily.freezes).toBe(0);
  });
  test('a Daily finished very late never takes the place of the one of that day', async () => {
    const s = finished({ mode: 'daily', seed: meta.today() });
    meta.saveRun(s); await meta.flush();
    clock.addDays(9);
    expect(meta.finishDaily(s, []).date).toBe('2027-03-03');
    expect(meta.dailyPlayed()).toBe(false);
  });
  test('a Daily older than a week is thrown away', async () => {
    meta.saveRun(finished({ mode: 'daily', seed: meta.today() })); await meta.flush();
    clock.addDays(7); await load(); expect(await meta.loadRun()).not.toBeNull(); expect(lostDaily.value).toBe(false);
    clock.addDays(1); await load(); expect(await meta.loadRun()).toBeNull(); expect(lostDaily.value).toBe(true);
    await meta.flush(); expect(mem.data.has('meta.run')).toBe(false);
  });
  test('practice is not recorded', () => {
    expect(meta.finishDaily(finished({ mode: 'practice', seed: meta.today() }), [1]).grid).toContain('🟦🟦⬜⬜⬜');
    expect(me().daily.results).toHaveLength(0);
  });
  test('history is capped', () => {
    for (let i = 0; i < 70; i++) { playDaily(); clock.addDays(1); }
    expect(me().daily.results).toHaveLength(60);
    expect(me().daily.streak).toBe(70);
  });
});

describe('tank', () => {
  beforeEach(async () => { meta.finishRun(finished()); meta.collectTank(); });
  test('fills to the cap and stops', () => {
    expect(meta.tank().stored).toBe(0);
    const { cap, perHour } = meta.tank();
    clock.addMs(2 * 3600_000); expect(meta.tank().stored).toBe(Math.floor(perHour * 2));
    clock.addDays(400); expect(meta.tank().stored).toBe(cap);
    expect(meta.collectTank()).toBe(cap);
    expect(meta.collectTank()).toBe(0);
  });
  test('clock moved back is never negative and recovers', () => {
    clock.addDays(-30);
    expect(meta.tank().stored).toBe(0);
    expect(meta.tank().fullAt).toBeGreaterThan(clock.now());
    meta.refreshQuests(); clock.addMs(3 * 3600_000);
    expect(meta.tank().stored).toBeGreaterThan(0);
  });
  test('rewarded fill pays a full tank', () => { expect(meta.collectTank(true)).toBe(meta.tank().cap); });
  test('Oozlings and their levels raise the rate', () => {
    expect(tankRate({ blip: { level: 1 }, gulp: { level: 3 } })).toBeGreaterThan(tankRate({ blip: { level: 1 }, gulp: { level: 1 } }));
  });
});

describe('quests', () => {
  test('pool is wide and well formed', () => {
    expect(TEMPLATES.length).toBeGreaterThanOrEqual(25);
    expect(new Set(TEMPLATES.map((t) => t.id)).size).toBe(TEMPLATES.length);
  });
  test('every day of two years gives three different, reachable quests at every stage of the game', () => {
    const base = freshProfile(0);
    const players = [
      { ...base, level: 3, bestStage: 1, bestGoo: 9 },
      { ...base, level: 7, bestStage: 6, bestGoo: 31, companions: { blip: { level: 1 }, gulp: { level: 1 } } },
      { ...base, level: 20, bestStage: 14, bestGoo: 70, wins: 4, grimeUnlocked: 3, companions: { blip: { level: 1 }, mimi: { level: 1 }, dot: { level: 1 } } },
    ];
    const used = new Set<string>();
    for (const p of players) for (let d = 20000; d < 20730; d++) for (const done of [false, true]) {
      const list = rollQuests(p, '2027-01-01', d, done);
      expect(new Set(list.map((q) => TEMPLATES.find((t) => t.id === q.id.split('/')[1])!.topic)).size).toBe(3);
      for (const q of list) {
        const t = TEMPLATES.find((x) => x.id === q.id.split('/')[1])!;
        used.add(t.id);
        if (done) expect(t.topic).not.toBe('daily');
        if (t.topic === 'goo') expect(q.need).toBeLessThanOrEqual(p.bestGoo / 0.9);
        if (t.topic === 'boss') expect(p.bestStage).toBeGreaterThanOrEqual(4);
        if (t.topic === 'win') expect(p.wins).toBeGreaterThan(0);
        if (t.topic === 'friend') expect(q.text).toMatch(/Blip|Gulp|Mimi|Dot/);
      }
    }
    expect(used.size).toBe(TEMPLATES.length);
  });
  test('locked until level 3, then stable for the day and moved by play only', () => {
    meta.finishRun(finished()); meta.refreshQuests();
    expect(me().quests.list).toHaveLength(0);
    reachLevel(3);
    const ids = me().quests.list.map((q) => q.id);
    expect(ids).toHaveLength(3);
    meta.refreshQuests(); expect(me().quests.list.map((q) => q.id)).toEqual(ids);
    const s = meta.finishRun(finished({ stats: { plays: 200, pops: 60, stagesCleared: 9, bossesBeaten: 2, biggestGoo: 60, pipsScored: 9000, zingsScored: 90, crumbsEarned: 200, bonusDone: 6 } }));
    expect(s.questsProgressed.length).toBeGreaterThan(0);
  });
  test('claiming, weekly chest and rollover', () => {
    reachLevel(3);
    const big = () => meta.finishRun(finished({ stats: { plays: 200, pops: 60, stagesCleared: 9, bossesBeaten: 2, biggestGoo: 60, pipsScored: 9000, zingsScored: 90, crumbsEarned: 200, bonusDone: 6 } }));
    clock.set(2027, 3, 8); meta.refreshQuests();
    expect(meta.claimQuest(me().quests.list[0].id)).toBeNull();
    let chest = false;
    for (let i = 0; i < 6; i++) {
      big(); big(); big(); playDaily();
      for (const q of me().quests.list) { const done = q.have >= q.need; expect(meta.claimQuest(q.id) !== null).toBe(done); expect(meta.claimQuest(q.id)).toBeNull(); }
      if (meta.claimWeekly()) { expect(chest).toBe(false); chest = true; }
      clock.addDays(1); meta.refreshQuests();
    }
    expect(chest).toBe(true);
    const done = me().quests.weekDone, globs = me().globs + me().pearls;
    big(); big(); big();
    const unpaid = me().quests.list.filter((q) => q.have >= q.need).length;
    expect(unpaid).toBeGreaterThan(0);
    clock.addDays(1); // Monday: unclaimed quests are paid, the week starts over
    meta.refreshQuests();
    expect(done).toBeGreaterThan(0);
    expect(me().quests.weekDone).toBe(0);
    expect(me().globs + me().pearls).toBeGreaterThan(globs);
  });
  test('stepping the clock back a day does not deal the quests again', () => {
    reachLevel(3); const list = me().quests.list;
    clock.addDays(-1); meta.refreshQuests();
    expect(me().quests.list).toEqual(list);
  });
});

describe('shop', () => {
  test('hatching, levels, equipping', async () => {
    expect(meta.hatch('gulp')).toBe(false);
    await rich();
    expect(meta.hatch('gulp')).toBe(true); expect(meta.hatch('gulp')).toBe(false);
    expect(me().globs).toBe(99999 - HATCH.gulp.globs!);
    meta.equip('dot'); expect(me().equipped).toBe('blip');
    meta.equip('gulp'); expect(me().equipped).toBe('gulp');
    expect(meta.hatch('boomer')).toBe(true); expect(me().pearls).toBe(9999 - HATCH.boomer.pearls!);
    for (let i = 0; i < 4; i++) expect(meta.levelUp('gulp')).toBe(true);
    expect(meta.levelPrice('gulp')).toBeNull(); expect(meta.levelUp('gulp')).toBe(false);
    expect(meta.levelUp('peep')).toBe(false);
    for (const id of Object.keys(HATCH) as CompanionId[]) expect(Object.keys(meta.hatchPrice(id))).toHaveLength(1);
  });
  test('skins', async () => {
    await rich();
    for (const s of SKINS) expect(SKIN_PRICE[s.id]).toBeDefined();
    expect(meta.buySkin('gold')).toBe(false);
    expect(meta.buySkin('lava')).toBe(true); expect(meta.buySkin('lava')).toBe(false);
    meta.setSkin('ghost'); expect(me().skin).toBe('classic');
    meta.setSkin('lava'); expect(me().skin).toBe('lava');
  });
  test('grants are idempotent except pearls', () => {
    meta.grant('starter'); const p = me(); meta.grant('starter'); meta.grant('noads');
    expect(me()).toMatchObject({ pearls: p.pearls, noAds: true, purchases: ['starter', 'noads'] });
    expect(me().skins).toContain('candy');
    meta.grant('pearls_s'); meta.grant('pearls_s');
    expect(me().pearls).toBe(p.pearls + 240);
    meta.grant('pass'); expect(me().pass.premium).toBe(true);
  });
});

describe('splat pass', () => {
  const earn = (tier: number) => { while (meta.passTier().tier < tier) meta.finishRun(finished({ stats: { stagesCleared: 11, bossesBeaten: 2 } })); };
  test('tracks: 30 tiers, premium everywhere, no power on the paid side', () => {
    for (const season of ['s1', 's2', 's3', 's4']) expect(passTiersOf(season)).toHaveLength(30);
    expect(meta.passTiers).toBe(passTiersOf(me().pass.season));
    for (const t of ['s1', 's2', 's3'].flatMap(passTiersOf)) { expect(t.premium).not.toBeNull(); expect(['pearls', 'skin', 'freeze']).toContain(t.premium!.kind); }
  });
  test('claims need the tier, the track and happen once', () => {
    clock.set(2026, 12, 8); meta.refreshQuests();
    earn(6);
    expect(meta.passTier()).toMatchObject({ need: PASS_TIER_XP });
    expect(meta.claimPass(1, false)).toEqual({ kind: 'globs', n: 80 }); expect(meta.claimPass(1, false)).toBeNull();
    expect(meta.claimPass(1, true)).toBeNull(); expect(meta.claimPass(30, false)).toBeNull(); expect(meta.claimPass(99, false)).toBeNull(); expect(meta.claimPass(2, false)).toBeNull();
    meta.grant('pass');
    expect(meta.claimPass(1, true)).toEqual({ kind: 'skin', id: 'rainbow' });
  });
  test('season change pays what was earned and starts clean', () => {
    clock.set(2026, 12, 8); meta.refreshQuests(); earn(5); meta.grant('pass');
    const end = meta.seasonEnds();
    expect(end).toBeGreaterThan(clock.now()); expect(end - clock.now()).toBeLessThanOrEqual(28.1 * 86400_000);
    clock.addMs(end - clock.now()); meta.refreshQuests();
    expect(me().pass).toMatchObject({ xp: 0, premium: false, claimedFree: [] });
    expect(me().skins).toContain('rainbow'); expect(me().pearls).toBeGreaterThan(0);
  });
  test('a paid season survives a wrong clock', async () => {
    meta.grant('pass'); const season = me().pass.season;
    clock.addDays(365); meta.refreshQuests(); expect(me().pass.premium).toBe(false);
    await meta.flush(); await load();
    clock.addDays(-365); meta.refreshQuests();
    expect(me().pass).toMatchObject({ season, premium: true });
  });
  test('two seasons in a row never sell the same skin', () => {
    const skins = (s: string) => passTiersOf(s).flatMap((t) => [t.free, t.premium]).flatMap((r) => (r?.kind === 'skin' ? [r.id] : []));
    expect(skins('s1')).toEqual(['rainbow', 'ghost', 'gold']);
    for (const s of ['s1', 's2', 's3', 's4']) for (const id of skins(s)) expect(skins(`s${Number(s[1]) + 1}`)).not.toContain(id);
    for (const s of ['s2', 's3']) for (const id of skins(s)) expect(SKIN_PRICE[id]).toEqual({ pass: true });
  });
  test('a pass that arrives when the season is nearly over opens the next one too', async () => {
    clock.addMs(meta.seasonEnds() - clock.now() - PASS_STOP_MS + 60_000);
    const season = me().pass.season;
    meta.grant('pass'); expect(me().pass.premium).toBe(true);
    await meta.flush(); await load();
    clock.addDays(4); meta.refreshQuests();
    expect(me().pass.season).not.toBe(season); expect(me().pass.premium).toBe(true);
    clock.addDays(28); meta.refreshQuests(); expect(me().pass.premium).toBe(false);
  });
  test('seasons are 28 days', () => { expect(seasonOf('2026-12-28')).toBe('s1'); expect(seasonOf('2027-01-24')).toBe('s1'); expect(seasonOf('2027-01-25')).toBe('s2'); });
});

describe('interstitials', () => {
  test('follow every rule', async () => {
    for (let i = 0; i < 5; i++) { meta.finishRun(finished()); expect(meta.shouldInterstitial()).toBe(false); }
    meta.finishRun(finished()); expect(meta.shouldInterstitial()).toBe(true);
    meta.markInterstitial(); expect(meta.shouldInterstitial()).toBe(false);
    meta.finishRun(finished()); clock.addMs(3 * 60_000); expect(meta.shouldInterstitial()).toBe(false);
    clock.addMs(61_000); expect(meta.shouldInterstitial()).toBe(true);
    meta.doubleGlobs(meta.finishRun(finished())); expect(meta.shouldInterstitial()).toBe(false);
    meta.finishRun(finished({ revived: true })); expect(meta.shouldInterstitial()).toBe(false);
    meta.finishRun(finished()); expect(meta.shouldInterstitial()).toBe(true);
    await meta.flush(); await load(); expect(meta.shouldInterstitial()).toBe(false);
    const again = finished(); again.x.revived = 1;
    meta.finishRun(again); expect(meta.shouldInterstitial()).toBe(false);
    meta.finishRun(finished()); meta.grant('pearls_s'); expect(meta.shouldInterstitial()).toBe(false);
  });
});

describe('restoring', () => {
  test('any old purchase brings back "no more ads", only lasting ones bring their contents', () => {
    expect(restoreOwned([])).toBe(false); expect(me().noAds).toBe(false);
    expect(restoreOwned(['pearls_l', 'pass'])).toBe(true);
    expect(me()).toMatchObject({ noAds: true, pearls: 0 }); expect(me().pass.premium).toBe(false);
    restoreOwned(['starter']); restoreOwned(['starter']);
    expect(me()).toMatchObject({ pearls: 120, purchases: ['starter'] });
  });
});

describe('sharing', () => {
  const params = (link: string) => new URL(link).searchParams;
  const page = 'https://play.test/oozle/';
  beforeEach(() => { vi.stubGlobal('location', new URL(page)); return () => vi.unstubAllGlobals(); });
  test('dare round trip', () => {
    meta.setSettings({ name: 'Zoë <i>O</i>' });
    const link = meta.dareLink('2027-03-03', 12480);
    expect(link.startsWith(BRAND.shareUrl || page)).toBe(true);
    expect(meta.parseDare(params(link))).toEqual({ seed: '2027-03-03', score: 12480, name: 'Zoë O' });
    meta.setSettings({ name: '' });
    expect(meta.parseDare(params(meta.dareLink('abc', -4)))).toEqual({ seed: 'abc', score: 0, name: 'A friend' });
  });
  test('anything altered or malformed is refused', () => {
    const token = params(meta.dareLink('2027-03-03', 500)).get('dare')!;
    for (let i = 0; i < token.length; i++) {
      const bad = token.slice(0, i) + (token[i] === 'A' ? 'B' : 'A') + token.slice(i + 1);
      expect(meta.parseDare(new URLSearchParams({ dare: bad }))).toBeNull();
    }
    for (const bad of ['', 'x', '<script>', 'a.1.b', '%00', token + 'A', token.slice(1), 'A'.repeat(5000)]) expect(meta.parseDare(new URLSearchParams({ dare: bad }))).toBeNull();
    expect(meta.parseDare(new URLSearchParams())).toBeNull();
  });
  test('nowhere to link to: no link, and the code alone is enough', () => {
    vi.stubGlobal('location', undefined);
    if (!BRAND.shareUrl) expect(meta.dareLink('abc', 5)).toBe('');
    meta.setSettings({ name: 'Ada' });
    const link = buildDareLink('abc', 5, 'Ada', page), code = params(link).get('dare')!;
    const dare = { seed: 'abc', score: 5, name: 'Ada' };
    expect(findDare(code)).toEqual(dare);
    expect(findDare(`Ada made a mess worth 5. Same tiles, same board.\nDare code: ${code}`)).toEqual(dare);
    expect(findDare(link)).toEqual(dare);
    expect(findDare('no code in this perfectly-ordinary message')).toBeNull();
  });
  test('a dare on the live Daily is never a rehearsal', () => {
    expect(dareKind('2027-03-03', '2027-03-03', false)).toBe('official');
    expect(dareKind('2027-03-03', '2027-03-03', true)).toBe('dare');
    expect(dareKind('2027-03-02', '2027-03-03', false)).toBe('dare');
    expect(dareKind('2027-03-04', '2027-03-03', false)).toBe('later'); // sent from a time zone ahead
    expect(dareKind('2027-05-04', '2027-03-03', false)).toBe('never');
    expect(dareKind('k3j4h5', '2027-03-03', false)).toBe('dare');
  });
  test('names keep joined emoji whole and always fit the link', () => {
    const family = '\u{1F468}\u200D\u{1F469}\u200D\u{1F467}';
    expect(cleanName(`${family} Al`)).toBe(`${family} Al`);
    expect(cleanName('a\u200Db')).toBe('ab');
    for (const name of [family.repeat(12), '漢'.repeat(30), 'W'.repeat(30)]) {
      const back = meta.parseDare(params(buildDareLink('2027-03-03', 1_000_000_000, name, page)));
      expect(back?.name).toBe(cleanName(name)); expect(back!.name.length).toBeGreaterThan(0);
    }
  });
  test('names', () => {
    expect(cleanName('<img src=x onerror=alert(1)>Bob')).toBe('Bob');
    expect(cleanName('a\u202Eb\n\tc&"')).toBe('abc');
    expect([...cleanName('ÀÉÎõü漢字漢字漢字漢字漢字')]).toHaveLength(12);
  });
  test('share text', () => {
    reachLevel(3); playDaily(); clock.addDays(1);
    const text = meta.shareText(playDaily([0, 2, 4], 9500));
    expect(text.split('\n')).toEqual([`${BRAND.name} Daily Splat #64`, '9,500 pts · goo of 18 · 2 day streak', '🟩⬜⬜⬜⬜', '🟪🟪🟪⬜⬜', '🟥🟥🟥🟥🟥', '🟨🟨🟨🟨⬜']);
    expect(buildGrid([], 0)).toBe('⬜⬜⬜⬜⬜');
  });
  test('day numbers agree with the engine', () => {
    expect(dailyNumberOf('2026-12-31')).toBe(1); expect(dailyNumberOf('2027-01-01')).toBe(2);
    for (const [y, m, d] of [[2026, 12, 31], [2027, 1, 1], [2027, 4, 1], [2028, 3, 1]]) {
      const date = new Date(y, m - 1, d, 12);
      expect(dailyNumberOf(engine.dailySeed(date))).toBe(engine.dailyNumber(date));
    }
  });
  test('markSeen', () => {
    meta.finishRun(finished()); expect(me().unread).toContain('feature:tank');
    expect(meta.markSeen('feature:tank')).toBe(true); expect(meta.markSeen('feature:tank')).toBe(false);
    expect(me().unread).not.toContain('feature:tank');
  });
});
