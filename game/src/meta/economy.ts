/**
 * OOZLE ECONOMY. Every number a designer may want to touch is in this file.
 * Checked by sim.test.ts, which plays 30 days and prints the timeline.
 *
 * REFERENCE PLAYER: 2 runs + the Daily Splat + 3 quests + 2 tank visits a day.
 *
 * GLOBS (soft, earned only; no product and no premium reward ever contains them)
 *   in : first loss ~60, typical mid run ~150, win ~400, Daily 60-120, quests 2 x 50-90, tank 60-400/day
 *   out: Oozlings, Oozling levels, two skins
 * PEARLS (scarce, sold)
 *   in : 33-44 a week free in the simulation = hard quest 2/day + weekly chest 10 + 5 per 7 streak days, plus levels and the free pass track
 *   out: three skins, two epic Oozlings (a different toy, not a better one, and reachable for free)
 * XP opens features (level 2 after run 1 ... level 5 after about 9), then pays a present per level.
 *
 * FAIRNESS: nothing is random, nothing is sold that shortens a stage, and unclaimed earned rewards are paid out at rollover.
 */
import type { CompanionId, MutationId, RunState } from '../contract/types';
import type { Feature, Reward } from '../contract/meta';
import type { ProductId } from '../contract/api';
import { MUTATION_IDS } from '../engine/mutations';

// ---------- features and levels ----------
/** Level that opens a feature. `grime` is opened by the first win and `lab` is part of every run: both are 0 here. */
export const FEATURE_LEVEL: Record<Feature, number> = {
  companions: 2, tank: 2, quests: 3, daily: 3, dare: 3, skins: 4, pass: 5, grime: 0, lab: 0,
};

const FIRST_LEVELS = [0, 60, 240, 560, 1050]; // total xp for levels 1..5
export const MAX_LEVEL = 200;

/** TOTAL xp needed to reach `level` (level 1 = 0). Each step past 5 costs 100 more than the last, up to 2500. */
export function xpForLevel(level: number): number {
  const l = Math.max(1, Math.min(MAX_LEVEL, Math.floor(level)));
  if (l <= FIRST_LEVELS.length) return FIRST_LEVELS[l - 1];
  let xp = FIRST_LEVELS[FIRST_LEVELS.length - 1];
  for (let i = FIRST_LEVELS.length; i < l; i++) xp += Math.min(2500, 700 + 100 * (i - FIRST_LEVELS.length));
  return xp;
}

export function levelForXp(xp: number): number {
  let l = 1;
  while (l < MAX_LEVEL && xp >= xpForLevel(l + 1)) l++;
  return l;
}

/** Present paid the moment a level is reached. Level 2 is sized so that the first hatch follows run 2. */
export function levelReward(level: number): Reward[] {
  if (level < 2) return [];
  const globs = Math.min(400, 60 + 20 * level);
  return level % 5 === 0 ? [{ kind: 'globs', n: globs }, { kind: 'pearls', n: 10 }] : [{ kind: 'globs', n: globs }];
}

/** One new mutation for the runs at each of these levels; all others are there from the start. Together they leave the win rate as it is. */
export const MUTATION_LEVEL: Partial<Record<MutationId, number>> = {
  fusewarm: 6, vacuum: 7, oneeighty: 8, force: 9, regrowth: 10, starchild: 11, snowball: 12, twins: 13, extrapop: 14, perpetual: 15, goldengoo: 16, megagoo: 17,
};
export const mutationsAt = (level: number): MutationId[] => MUTATION_IDS.filter((id) => (MUTATION_LEVEL[id] ?? 0) <= level);

// ---------- pay per run ----------
/** Globs multiplier of a Grime level. The first step is the biggest, since it also costs the most wins. */
export const grimeBonus = (grime: number): number => (grime > 0 ? 1.1 + 0.1 * Math.min(10, grime) : 1);
/** Once per Grime level, for its first win. */
export const GRIME_WIN_PEARLS = 10;
export const FIRST_RUN_MIN_GLOBS = 60;
/** Runs shorter than this many plays are treated as abandoned: they pay by progress only and do not count for quests. */
export const REAL_RUN_PLAYS = 5;

export function wonRun(s: RunState): boolean {
  return (s.phase.t === 'over' && s.phase.won) || s.phase.t === 'won' || s.stats.stagesCleared >= 12;
}

export interface Pay { globs: number; xp: number; passXp: number }

export function runPay(s: RunState): Pay {
  const { stagesCleared: st, bossesBeaten: boss, bonusDone, plays, score } = s.stats;
  const real = plays >= REAL_RUN_PLAYS ? 1 : 0;
  const won = wonRun(s) ? 1 : 0;
  const inRun = Math.min(st, 12), endless = Math.min(Math.max(0, st - 12), 40);
  const grime = grimeBonus(s.grime);
  const scorePart = Math.min(30, 4 * Math.log10(1 + Math.max(0, score)));
  return {
    globs: Math.round((20 * real + 18 * inRun + 10 * endless + 25 * boss + 5 * bonusDone + 60 * won + scorePart * real) * grime),
    xp: Math.round((40 * real + 20 * inRun + 8 * endless + 30 * boss + 5 * bonusDone + 60 * won) * grime),
    passXp: 20 * real + 8 * inRun + 3 * endless + 15 * boss + 30 * won,
  };
}

/** Practice and dares are for fun: a thank-you, not a farm. */
export function friendlyPay(s: RunState): Pay {
  return s.stats.plays >= REAL_RUN_PLAYS ? { globs: 10, xp: 15, passXp: 5 } : { globs: 0, xp: 0, passXp: 0 };
}

export const DAILY_XP = 80;
export const DAILY_PASS_XP = 70;
/** Paid with the official Daily; `streak` already includes today. */
export function dailyReward(streak: number): Reward[] {
  const globs: Reward = { kind: 'globs', n: 50 + 10 * Math.min(7, Math.max(1, streak)) };
  return streak > 0 && streak % 7 === 0 ? [globs, { kind: 'pearls', n: 5 }] : [globs];
}

// ---------- Oozlings ----------
/** One currency per Oozling, so a tap can never spend the wrong one. */
export const HATCH: Record<CompanionId, { globs?: number; pearls?: number }> = {
  blip: { globs: 0 },
  gulp: { globs: 220 }, twirl: { globs: 900 }, nib: { globs: 1300 },
  shuv: { globs: 1800 }, peep: { globs: 2100 }, dot: { globs: 2400 }, mimi: { globs: 2700 },
  freckle: { globs: 5000 }, sparky: { globs: 6500 },
  slick: { pearls: 150 }, boomer: { pearls: 200 },
};
export const COMPANION_IDS = Object.keys(HATCH) as CompanionId[];
const STARTER: CompanionId[] = ['blip'], COMMON: CompanionId[] = ['gulp', 'twirl', 'nib'], RARE: CompanionId[] = ['shuv', 'peep', 'dot', 'mimi'];
const rarityOf = (id: CompanionId) => (STARTER.includes(id) ? 0 : COMMON.includes(id) ? 1 : RARE.includes(id) ? 2 : 3);

export const MAX_COMPANION_LEVEL = 5;
const LEVEL_COST = [150, 400, 900, 2000]; // to levels 2..5
const LEVEL_COST_MULT = [1, 1.2, 1.5, 2];
export function levelCost(id: CompanionId, level: number): number | null {
  if (level >= MAX_COMPANION_LEVEL) return null;
  return Math.round((LEVEL_COST[level - 1] * LEVEL_COST_MULT[rarityOf(id)]) / 10) * 10;
}

// ---------- tank ----------
export const TANK_HOURS = 8;
/** The tank opens half full, so the first visit has something to collect. */
export const TANK_OPENING_HOURS = 4;
export function tankRate(companions: Partial<Record<CompanionId, { level: number }>>): number {
  let rate = 3;
  for (const id of COMPANION_IDS) {
    const c = companions[id];
    if (c) rate += [1, 1.5, 2, 2.5][rarityOf(id)] * (1 + 0.25 * (c.level - 1));
  }
  return Math.round(rate * 10) / 10;
}

// ---------- skins ----------
/** `pass` skins come only from the Splat Pass; pass.ts says which season has which. */
export const SKIN_PRICE: Record<string, { globs?: number; pearls?: number; pass?: boolean }> = {
  classic: { globs: 0 },
  swamp: { globs: 700 },
  candy: { globs: 2500 },
  lava: { pearls: 100 },
  galaxy: { pearls: 180 },
  ghost: { pass: true }, rainbow: { pass: true }, gold: { pass: true },
  toothpaste: { pass: true }, squid: { pass: true }, oyster: { pass: true },
  mustard: { pass: true }, beetle: { pass: true }, velvet: { pass: true },
};
/** Paid instead of a skin reward that is already owned (later seasons, restored bundles). */
export const DUPLICATE_SKIN_PEARLS = 40;

// ---------- quests, streaks ----------
export const QUEST_PASS_XP = 40;
export const WEEKLY_NEED = 10;
export const WEEKLY_REWARD: Reward = { kind: 'pearls', n: 10 };
export const MAX_FREEZES = 5;

// ---------- store ----------
/** Exact contents of each product, for the shop screen. `noAds` comes with every purchase. */
export const PRODUCT_GRANTS: Record<ProductId, Reward[]> = {
  noads: [],
  starter: [{ kind: 'pearls', n: 120 }, { kind: 'skin', id: 'candy' }, { kind: 'freeze', n: 3 }],
  pass: [],
  pearls_s: [{ kind: 'pearls', n: 120 }],
  pearls_m: [{ kind: 'pearls', n: 220 }],
  pearls_l: [{ kind: 'pearls', n: 600 }],
};

/** Bought once, kept for good: a restore gives their contents back. The others only bring back "no more ads". */
export const PERMANENT: ProductId[] = ['noads', 'starter'];

// ---------- interstitials ----------
export const AD_FREE_RUNS = 5;
export const AD_GAP_MS = 4 * 60_000;
