/** Daily quests: 3 a day (easy, medium, hard) from a pool, seeded by the day and scaled to what this player can already do. */
import type { Profile, Quest, Reward } from '../contract/meta';
import type { CompanionId, RunState } from '../contract/types';
import { COMPANION_IDS, REAL_RUN_PLAYS, wonRun } from './economy';

/** What one finished game was worth. Built only by finishRun / finishDaily. */
export interface Feat {
  mode: RunState['mode']; companion: CompanionId; won: boolean; real: boolean;
  s: RunState['stats']; mutations: number; grime: number;
}

export function featOf(state: RunState): Feat {
  return {
    mode: state.mode, companion: state.ability.companion, won: state.mode === 'run' && wonRun(state), real: state.stats.plays >= REAL_RUN_PLAYS,
    s: state.stats, mutations: state.mutations.reduce((n, m) => n + m.n, 0), grime: state.grime,
  };
}

type Slot = 'easy' | 'medium' | 'hard';
interface Template {
  id: string; slot: Slot;
  /** quests about the same thing never share a day */
  topic: string;
  /** need by skill band: new, regular, veteran */
  need: [number, number, number];
  /** total = adds up over games, best = one game must reach it */
  how: 'total' | 'best';
  /** `who` = the Oozling picked for today's `friend` quest */
  text(n: number, who: CompanionId): string;
  of(f: Feat, who: CompanionId): number;
  /** absent = always possible */
  when?(p: Profile, need: number): boolean;
}

const n0 = (n: number) => n.toLocaleString('en-US');
const isRun = (f: Feat) => f.mode === 'run' && f.real;
const owned = (p: Profile) => COMPANION_IDS.filter((id) => p.companions[id]);
const title = (id: string) => id[0].toUpperCase() + id.slice(1);
const inDaily = (v: (f: Feat) => number) => (f: Feat) => (f.mode === 'daily' || f.mode === 'practice' ? v(f) : 0); // practice counts, so one bad try never locks a quest
const inRun = (v: (f: Feat) => number) => (f: Feat) => (f.mode === 'run' ? v(f) : 0);

export const TEMPLATES: readonly Template[] = [
  // easy: any normal game gets there
  { id: 'run', slot: 'easy', topic: 'runs', need: [1, 1, 1], how: 'total', text: () => 'Finish a Big Mess run', of: (f) => +isRun(f) },
  { id: 'pops', slot: 'easy', topic: 'pops', need: [4, 7, 10], how: 'total', text: (n) => `Pop ${n} goos`, of: (f) => f.s.pops },
  { id: 'plays', slot: 'easy', topic: 'plays', need: [20, 35, 50], how: 'total', text: (n) => `Place ${n} tiles`, of: (f) => f.s.plays },
  { id: 'pips', slot: 'easy', topic: 'pips', need: [200, 500, 1000], how: 'total', text: (n) => `Score ${n0(n)} pips of goo`, of: (f) => f.s.pipsScored },
  { id: 'crumbs', slot: 'easy', topic: 'crumbs', need: [8, 15, 30], how: 'total', text: (n) => `Pick up ${n} crumbs`, of: (f) => f.s.crumbsEarned },
  { id: 'stages', slot: 'easy', topic: 'stages', need: [2, 4, 6], how: 'total', text: (n) => `Clear ${n} stages`, of: inRun((f) => f.s.stagesCleared) },
  { id: 'daily', slot: 'easy', topic: 'daily', need: [1, 1, 1], how: 'total', text: () => "Play today's Daily Splat", of: (f) => +(f.mode === 'daily') },
  { id: 'goo15', slot: 'easy', topic: 'goo', need: [15, 20, 25], how: 'best', text: (n) => `Grow a goo of ${n} pips`, of: (f) => f.s.biggestGoo, when: (p, n) => p.bestGoo >= n },
  { id: 'friend', slot: 'easy', topic: 'friend', need: [1, 1, 1], how: 'total', text: (_, who) => `Finish a run with ${title(who)}`, of: (f, who) => +(isRun(f) && f.companion === who), when: (p) => owned(p).length > 1 },
  // medium: a day of normal play
  { id: 'runs', slot: 'medium', topic: 'runs', need: [2, 2, 3], how: 'total', text: (n) => `Finish ${n} Big Mess runs`, of: (f) => +isRun(f) },
  { id: 'pops2', slot: 'medium', topic: 'pops', need: [8, 14, 22], how: 'total', text: (n) => `Pop ${n} goos`, of: (f) => f.s.pops },
  { id: 'zings', slot: 'medium', topic: 'zings', need: [5, 12, 25], how: 'total', text: (n) => `Score ${n} Zings`, of: (f) => f.s.zingsScored },
  { id: 'stages2', slot: 'medium', topic: 'stages', need: [4, 8, 14], how: 'total', text: (n) => `Clear ${n} stages`, of: inRun((f) => f.s.stagesCleared) },
  { id: 'bonus', slot: 'medium', topic: 'bonus', need: [2, 3, 5], how: 'total', text: (n) => `Finish ${n} bonus goals`, of: (f) => f.s.bonusDone },
  { id: 'crumbs2', slot: 'medium', topic: 'crumbs', need: [25, 45, 80], how: 'total', text: (n) => `Pick up ${n} crumbs`, of: (f) => f.s.crumbsEarned },
  { id: 'goo25', slot: 'medium', topic: 'goo', need: [20, 30, 40], how: 'best', text: (n) => `Grow a goo of ${n} pips`, of: (f) => f.s.biggestGoo, when: (p, n) => p.bestGoo >= n },
  { id: 'pips2', slot: 'medium', topic: 'pips', need: [500, 1200, 2500], how: 'total', text: (n) => `Score ${n0(n)} pips of goo`, of: (f) => f.s.pipsScored },
  { id: 'mutations', slot: 'medium', topic: 'mutations', need: [2, 3, 5], how: 'best', text: (n) => `Collect ${n} mutations in one run`, of: inRun((f) => f.mutations), when: (p, n) => p.bestStage >= n * 2 + 1 },
  { id: 'reach', slot: 'medium', topic: 'reach', need: [3, 5, 8], how: 'best', text: (n) => `Clear ${n} stages in one run`, of: inRun((f) => f.s.stagesCleared), when: (p, n) => p.bestStage > n },
  { id: 'dailypop', slot: 'medium', topic: 'daily', need: [2, 3, 3], how: 'best', text: (n) => `Pop ${n} goos in today's Daily Splat`, of: inDaily((f) => f.s.pops) },
  { id: 'dailygoo', slot: 'medium', topic: 'daily', need: [15, 20, 25], how: 'best', text: (n) => `Grow a goo of ${n} in today's Daily Splat`, of: inDaily((f) => f.s.biggestGoo), when: (p, n) => p.bestGoo >= n },
  { id: 'friend2', slot: 'medium', topic: 'friend', need: [3, 4, 6], how: 'total', text: (n, who) => `Clear ${n} stages with ${title(who)}`, of: (f, who) => (f.mode === 'run' && f.companion === who ? f.s.stagesCleared : 0), when: (p) => owned(p).length > 1 },
  // hard: play well, near your own best. Pays pearls.
  { id: 'boss', slot: 'hard', topic: 'boss', need: [1, 1, 2], how: 'total', text: (n) => (n === 1 ? 'Beat a boss Cleaner' : `Beat ${n} boss Cleaners`), of: inRun((f) => f.s.bossesBeaten), when: (p) => p.bestStage >= 4 },
  { id: 'goo40', slot: 'hard', topic: 'goo', need: [25, 36, 55], how: 'best', text: (n) => `Grow a goo of ${n} pips`, of: (f) => f.s.biggestGoo, when: (p, n) => p.bestGoo >= n * 0.9 },
  { id: 'reach2', slot: 'hard', topic: 'reach', need: [4, 7, 10], how: 'best', text: (n) => `Clear ${n} stages in one run`, of: inRun((f) => f.s.stagesCleared), when: (p, n) => p.bestStage >= n },
  { id: 'pops3', slot: 'hard', topic: 'pops', need: [7, 11, 16], how: 'best', text: (n) => `Pop ${n} goos in one run`, of: inRun((f) => f.s.pops), when: (p, n) => p.bestStage * 3 >= n * 1.5 },
  { id: 'zings2', slot: 'hard', topic: 'zings', need: [6, 12, 20], how: 'best', text: (n) => `Score ${n} Zings in one run`, of: inRun((f) => f.s.zingsScored), when: (p, n) => p.bestStage * 4 >= n },
  { id: 'bonus2', slot: 'hard', topic: 'bonus', need: [2, 3, 4], how: 'best', text: (n) => `Finish ${n} bonus goals in one run`, of: inRun((f) => f.s.bonusDone), when: (p, n) => p.bestStage >= n * 2 },
  { id: 'stages3', slot: 'hard', topic: 'stages', need: [6, 12, 18], how: 'total', text: (n) => `Clear ${n} stages`, of: inRun((f) => f.s.stagesCleared), when: (p, n) => p.bestStage >= n / 3 },
  { id: 'dailygoo2', slot: 'hard', topic: 'daily', need: [22, 30, 42], how: 'best', text: (n) => `Grow a goo of ${n} in today's Daily Splat`, of: inDaily((f) => f.s.biggestGoo), when: (p, n) => p.bestGoo >= n },
  { id: 'plays3', slot: 'hard', topic: 'plays', need: [50, 80, 120], how: 'total', text: (n) => `Place ${n} tiles`, of: (f) => f.s.plays },
  { id: 'pips3', slot: 'hard', topic: 'pips', need: [800, 1600, 3000], how: 'total', text: (n) => `Score ${n0(n)} pips of goo`, of: (f) => f.s.pipsScored },
  { id: 'crumbs3', slot: 'hard', topic: 'crumbs', need: [40, 80, 130], how: 'total', text: (n) => `Pick up ${n} crumbs`, of: (f) => f.s.crumbsEarned },
  { id: 'win', slot: 'hard', topic: 'win', need: [1, 1, 1], how: 'total', text: () => 'Win a Big Mess run', of: (f) => +f.won, when: (p) => p.wins >= 2 },
  { id: 'grimewin', slot: 'hard', topic: 'win', need: [4, 4, 8], how: 'best', text: (n) => `Clear ${n} stages on Grime 1 or higher`, of: inRun((f) => (f.grime > 0 ? f.s.stagesCleared : 0)), when: (p) => p.wins >= 1 && p.grimeUnlocked >= 1 },
];

const byId = new Map(TEMPLATES.map((t) => [t.id, t]));
const band = (p: Profile) => (p.level < 6 ? 0 : p.level < 13 ? 1 : 2);

function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rewardFor(slot: Slot, p: Profile): Reward {
  if (slot === 'hard') return { kind: 'pearls', n: 2 };
  return { kind: 'globs', n: (slot === 'easy' ? 40 : 60) + 10 * Math.min(5, Math.floor(p.level / 3)) };
}

/** `dailyDone`: today's Daily is already spent, so quests about it would be impossible. */
export function rollQuests(p: Profile, day: string, dayNo: number, dailyDone: boolean): Quest[] {
  const rnd = mulberry(Math.imul(dayNo, 2654435761));
  const pals = owned(p);
  const who = pals[dayNo % pals.length];
  const topics = new Set<string>();
  const out: Quest[] = [];
  for (const slot of ['easy', 'medium', 'hard'] as const) {
    const pool = TEMPLATES.filter((t) => t.slot === slot && !topics.has(t.topic) && !(dailyDone && t.topic === 'daily'));
    // Too hard for this player: try the smaller number first, then leave the template out. Each slot has 3+ unconditional topics, so it never runs dry.
    const options = pool.flatMap((t) => {
      for (let b = band(p); b >= 0; b--) if (!t.when || t.when(p, t.need[b])) return [{ t, need: t.need[b] }];
      return [];
    });
    const { t, need } = options[Math.floor(rnd() * options.length)];
    topics.add(t.topic);
    out.push({ id: `${day}/${t.id}/${who}`, text: t.text(need, who), need, have: 0, reward: rewardFor(slot, p), claimed: false });
  }
  return out;
}

/** Applies a finished game to a quest in place; true if it moved. */
export function progressQuest(q: Quest, f: Feat): boolean {
  const [, id, who] = q.id.split('/');
  const t = byId.get(id);
  if (!t || q.claimed || q.have >= q.need) return false;
  const got = t.of(f, who as CompanionId);
  const have = Math.min(q.need, t.how === 'total' ? q.have + got : Math.max(q.have, got));
  if (have === q.have) return false;
  q.have = have;
  return true;
}
