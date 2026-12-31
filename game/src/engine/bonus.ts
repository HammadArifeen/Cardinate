import type { BonusGoal, BonusKind, Tile } from '../contract/types';
import { clone } from './clone';
import { CRUMBS } from './balance';
import { addCrumbs, emit, type Ctx } from './ctx';
import { cellIndex, groupCells, inBoard } from './grid';
import { pick, weighted } from './rng';
import { gridOf } from './resolve';
import { cloneTile, plusTile } from './tiles';

const TEXT: Record<BonusKind, (n: number) => string> = {
  touch: (n) => `Touch ${n} pips with one tile`,
  size: (n) => `Make a goo of ${n}`,
  popchain: (n) => (n === 2 ? 'Pop two goos in a row' : `Pop ${n} goos in a row`),
  ducks: () => 'Connect the two ducks',
  playsleft: (n) => `Clear with ${n} plays left`,
  bigpop: (n) => `Pop a goo of ${n} or more`,
  zings: (n) => `Score a goo holding ${n} Zings`,
};
const WEIGHT: Record<BonusKind, number> = { touch: 18, size: 18, popchain: 12, ducks: 18, playsleft: 12, bigpop: 14, zings: 8 };
const KINDS = Object.keys(WEIGHT) as BonusKind[];

/** Pick the optional goal for a non-boss stage; `tier` 0..2 is the world. Ducks land on the board as tiles. */
export function rollBonus(c: Ctx, tier: number): void {
  const { s } = c;
  const zings = 2 + tier;
  const canZing = s.deck.reduce((n, t) => n + t.pips.filter((p) => p === 2).length, 0) >= zings;
  const canTouch = s.mode !== 'run' || s.stage.index > 0; // on the first floor hardly any tile can reach three pips at once
  const kind = weighted(s, KINDS, (k) => ((k === 'zings' && !canZing) || (k === 'touch' && !canTouch) ? 0 : WEIGHT[k]));
  const need = {
    touch: tier === 1 ? pick(s, [3, 4]) : tier ? 4 : 3,
    size: 20 + tier * 5,
    popchain: 2,
    ducks: 1,
    playsleft: pick(s, [2, 3]),
    bigpop: 20 + tier * 5,
    zings,
  }[kind];
  const reward = weighted<BonusGoal['reward']>(s, [{ crumbs: CRUMBS.bonus }, { tosses: 1 }, { plays: 1 }], (r) => (r.crumbs ? 60 : 20));
  s.stage.bonus = { kind, need, have: 0, done: false, text: TEXT[kind](need), reward };
  emit(c, { e: 'bonus', goal: clone(s.stage.bonus) });
  if (kind === 'ducks') placeDucks(c);
}

function placeDucks(c: Ctx): void {
  const [dx, dy] = pick(c.s, [[1, 0], [0, 1], [1, 1], [1, -1]] as const);
  for (const side of [-1, 1]) {
    const cx = 2 + dx * side, cy = 2 + dy * side;
    if (!inBoard(cx, cy)) continue;
    const duck: Tile = { ...plusTile(c.s), duck: true };
    c.s.stage.board[cellIndex({ cx, cy })] = duck;
    emit(c, { e: 'tileAdd', cell: { cx, cy }, tile: cloneTile(duck), why: 'setup' });
  }
}

function pay(c: Ctx, goal: BonusGoal): void {
  const { crumbs = 0, tosses = 0, plays = 0 } = goal.reward;
  c.s.carry.tosses += tosses;
  c.s.carry.plays += plays;
  c.s.stats.bonusDone++;
  if (crumbs) addCrumbs(c, crumbs, 'bonus');
}

export interface BonusFacts { touched?: number; popped?: number }

/** Re-read progress after an action; `cleared` is true once the stage is won. */
export function checkBonus(c: Ctx, facts: BonusFacts, cleared = false): void {
  const { s } = c;
  const goal = s.stage.bonus;
  if (!goal || goal.done) return;
  let have = goal.have;
  switch (goal.kind) {
    case 'touch': have = Math.max(have, facts.touched ?? 0); break;
    case 'size': have = Math.max(have, s.stage.biggestGoo); break;
    case 'popchain': have = s.x.popStreak; break;
    case 'bigpop': have = Math.max(have, facts.popped ?? 0); break;
    case 'zings': have = Math.max(have, s.x.stageZings); break;
    case 'playsleft': have = cleared ? s.stage.plays : 0; break;
    case 'ducks': {
      const ducks = s.stage.board.flatMap((t, i) => (t?.duck ? [i] : []));
      have = ducks.length === 2 && gridOf(s).groups().some((g) => ducks.every((d) => groupCells(g).includes(d))) ? 1 : 0;
    }
  }
  have = Math.min(have, goal.need);
  if (have === goal.have) return;
  goal.have = have;
  goal.done = have >= goal.need;
  emit(c, { e: 'bonus', goal: clone(goal) });
  if (goal.done) pay(c, goal);
}
