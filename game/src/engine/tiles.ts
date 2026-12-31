import type { Dir, Pip, Tile, TileKind } from '../contract/types';
import { chance, int, pick, rand, shuffle, weighted, type HasRng } from './rng';

type UidSource = HasRng & { nextUid: number };

const CW = [2, 5, 8, 1, 4, 7, 0, 3, 6]; // where pip i lands after a clockwise turn
const CCW = [6, 3, 0, 7, 4, 1, 8, 5, 2];
const EDGE_SIDES: readonly (readonly number[])[] = [[0, 1, 2], [2, 5, 8], [6, 7, 8], [0, 3, 6]];

export const cloneTile = (t: Tile): Tile => ({ ...t, pips: t.pips.slice(), lit: t.lit.slice(), dirs: t.dirs.slice() });
export const pipCount = (t: Tile): number => t.pips.reduce<number>((n, p) => n + (p ? 1 : 0), 0);
export const isSpecial = (t: Tile): boolean => t.kind !== 'plain';

export function rotateTile(t: Tile, cw: boolean): Tile {
  const map = cw ? CW : CCW;
  const pips = Array<Pip>(9).fill(0);
  t.pips.forEach((p, i) => { pips[map[i]] = p; });
  return {
    ...t,
    pips,
    lit: t.lit.map((i) => map[i]).sort((a, b) => a - b),
    dirs: t.dirs.map((d) => ((d + (cw ? 1 : 3)) % 4) as Dir).sort((a, b) => a - b),
  };
}
export function rotateTimes(t: Tile, n: number): Tile {
  let r = t;
  for (let i = 0; i < n; i++) r = rotateTile(r, true);
  return r;
}

export function makeTile(s: { nextUid: number }, on: readonly number[], kind: TileKind = 'plain', dirs: Dir[] = []): Tile {
  const pips = Array<Pip>(9).fill(0);
  for (const i of on) pips[i] = 1;
  return { uid: s.nextUid++, pips, lit: [], kind, dirs };
}
export const copyTile = (s: { nextUid: number }, t: Tile): Tile => ({ ...cloneTile(t), uid: s.nextUid++, lit: [] });

const SHAPES = {
  tee: [0, 1, 2, 4], hookL: [0, 1, 4, 7], hookR: [2, 1, 4, 7], block: [0, 1, 3, 4], zed: [0, 1, 4, 5], ess: [1, 2, 3, 4], stool: [3, 4, 5, 7],
} as const;

export function starterDeck(s: UidSource): Tile[] {
  const { tee, hookL, hookR, block, zed, ess, stool } = SHAPES;
  const deck = [tee, tee, hookL, hookL, hookR, hookR, block, zed, ess, stool].map((p) => makeTile(s, p));
  const zingy = makeTile(s, stool);
  zingy.pips[4] = 2;
  deck.push(zingy, makeTile(s, [4, 5], 'spill', [1]));
  return deck;
}
/** A plus: joins up in every direction and rotation. */
export const plusTile = (s: { nextUid: number }): Tile => makeTile(s, [1, 3, 4, 5, 7]);
export const blankTile = (s: { nextUid: number }): Tile => makeTile(s, []);
export const dudTile = (s: { nextUid: number }): Tile => makeTile(s, [4]);

const NEAR: readonly number[][] = Array.from({ length: 9 }, (_, i) =>
  [i % 3 ? i - 1 : -1, i % 3 < 2 ? i + 1 : -1, i - 3, i + 3].filter((j) => j >= 0 && j < 9));

/** Grow a connected splat that reaches at least two sides of the tile. */
function growShape(s: HasRng, n: number): number[] {
  for (;;) {
    const on = [chance(s, 0.6) ? 4 : int(s, 9)];
    while (on.length < n) {
      const next = pick(s, NEAR[pick(s, on)]);
      if (!on.includes(next)) on.push(next);
    }
    if (EDGE_SIDES.filter((side) => side.some((i) => on.includes(i))).length >= 2) return on;
  }
}

const SPECIAL_WEIGHTS: Record<Exclude<TileKind, 'plain'>, number> = { spinR: 15, spinL: 15, shove: 14, slurp: 14, spill: 22, spark: 20 };
const SPECIALS = Object.keys(SPECIAL_WEIGHTS) as Exclude<TileKind, 'plain'>[];

/** quality 0..1 = how deep in the run; adds pips, arrows and better pips. */
export function randomSpecial(s: UidSource, quality: number): Tile {
  const kind = weighted(s, SPECIALS, (k) => SPECIAL_WEIGHTS[k]);
  const arrows = 1 + (chance(s, 0.35 + quality * 0.45) ? 1 : 0) + (chance(s, quality * 0.35) ? 1 : 0);
  const dirs = shuffle<Dir>(s, [0, 1, 2, 3]).slice(0, arrows).sort((a, b) => a - b);
  const n = int(s, 2) + (chance(s, 0.4 + quality * 0.5) ? 1 : 0);
  const t = makeTile(s, n ? growShape(s, Math.max(2, n + 1)) : [], kind, dirs);
  if (n && chance(s, quality * 0.35)) upgradePip(s, t, 2);
  return t;
}
export function randomPlain(s: UidSource, quality: number): Tile {
  const n = Math.min(8, 4 + (rand(s) < 0.35 + quality * 0.4 ? 1 : 0) + Math.floor(rand(s) * (1 + quality * 2.4)));
  const t = makeTile(s, growShape(s, n));
  if (chance(s, 0.4 + quality * 0.3)) upgradePip(s, t, 2);
  if (chance(s, quality * 0.35)) upgradePip(s, t, 2);
  if (chance(s, 0.14)) upgradePip(s, t, 3);
  if (chance(s, 0.2)) upgradePip(s, t, 4);
  return t;
}
export const randomTile = (s: UidSource, quality: number): Tile => (chance(s, 0.35) ? randomSpecial(s, quality) : randomPlain(s, quality));

/** Turn one random plain goo pip into `to`; returns its index or -1. */
export function upgradePip(s: HasRng, t: Tile, to: Pip): number {
  const goo = t.pips.flatMap((p, i) => (p === 1 ? [i] : []));
  if (!goo.length) return -1;
  const i = pick(s, goo);
  t.pips[i] = to;
  return i;
}
/** Add one goo pip in a random gap; returns its index or -1. */
export function addPip(s: HasRng, t: Tile): number {
  const gaps = t.pips.flatMap((p, i) => (p ? [] : [i]));
  if (!gaps.length) return -1;
  const i = pick(s, gaps);
  t.pips[i] = 1;
  return i;
}

const PIP_RANK = [0, 1, 4, 3, 2]; // Zing beats Fizz beats Crumb beats goo
const KIND_RANK: Record<TileKind, number> = { plain: 0, spill: 1, spinL: 2, spinR: 2, shove: 3, slurp: 3, spark: 4 };

export function fuseTiles(a: Tile, b: Tile): Tile {
  const top = KIND_RANK[b.kind] > KIND_RANK[a.kind] ? b : a;
  const dirs = new Set(top.dirs);
  if (a.kind === b.kind) for (const d of b.dirs) dirs.add(d);
  return {
    uid: a.uid,
    pips: a.pips.map((p, i) => (PIP_RANK[b.pips[i]] > PIP_RANK[p] ? b.pips[i] : p)),
    lit: [],
    kind: top.kind,
    dirs: [...dirs].sort((x, y) => x - y),
  };
}

const KIND_INFO: Record<Exclude<TileKind, 'plain'>, { name: string; text: string }> = {
  spinR: { name: 'Clockwise Twister', text: 'Turns the tiles it points at clockwise, then they ooze again at +1 mult.' },
  spinL: { name: 'Anticlockwise Twister', text: 'Turns the tiles it points at anticlockwise, then they ooze again at +1 mult.' },
  shove: { name: 'Shover', text: 'Pushes the tiles it points at one cell away, then they ooze again at +1 mult.' },
  slurp: { name: 'Slurper', text: 'Pulls tiles from up to 2 cells away, then they ooze again at +1 mult.' },
  spill: { name: 'Spiller', text: 'Drips 1 goo pip on each tile it points at, then they ooze again at +1 mult.' },
  spark: { name: 'Sparker', text: 'Makes the tiles it points at ooze again at +2 mult.' },
};

export function tileInfo(t: Tile): { name: string; text: string } {
  if (t.duck) return { name: 'Rubber Duck', text: 'Get both ducks into the same goo for a bonus.' };
  if (t.kind !== 'plain') return KIND_INFO[t.kind];
  const n = pipCount(t);
  const zings = t.pips.filter((p) => p === 2).length;
  const fizz = t.pips.includes(3);
  if (!n) return { name: 'Clean Tile', text: 'Spotless and in the way. Pop some goo next to it to shift it.' };
  if (zings && fizz) return { name: 'Fizzing Zinger', text: 'Zing gives +1 mult. Fizz blows the tile up the second time it scores.' };
  if (zings) return { name: zings > 1 ? 'Double Zinger' : 'Zinger', text: `Adds +${zings} mult to any goo it joins.` };
  if (fizz) return { name: 'Fizzer', text: 'Lights the first time it scores and blows the tile up the second time.' };
  if (t.pips.includes(4)) return { name: 'Crumby Splat', text: 'Pays 1 crumb the first time its biscuit pip scores.' };
  if (n === 1) return { name: 'Limescale', text: 'One sad pip. The lab or a shop can sort it out.' };
  return { name: n >= 7 ? 'Big Splat' : n >= 5 ? 'Splodge' : 'Splat', text: `${n} pips of honest goo.` };
}
