import type { Cell, GameEvent, RunState, StageState, Tile } from '../contract/types';
import { BOARD, HAND_SIZE } from './balance';
import { cellAt } from './grid';
import { mut } from './mutations';
import { int, shuffle } from './rng';
import { cloneTile, copyTile, isSpecial, pipCount, rotateTimes } from './tiles';

/** Working copy of the run plus the log being written. Every rule function mutates this, never the caller's state. */
export interface Ctx {
  s: RunState;
  ev: GameEvent[];
  /** pips scored by the current play or pop, for the ability charge */
  charge: number;
}

export class IllegalAction extends Error {}
export function illegal(why: string): never {
  throw new IllegalAction(why);
}

export const emit = (c: Ctx, e: GameEvent): void => { c.ev.push(e); };
export const emitCounts = (c: Ctx): void => {
  const { plays, pops, tosses } = c.s.stage;
  emit(c, { e: 'counts', plays, pops, tosses });
};

export function addCrumbs(c: Ctx, amount: number, why: string, at?: { gx: number; gy: number }): void {
  const real = Math.max(amount, -c.s.crumbs);
  if (!real) return;
  c.s.crumbs += real;
  if (real > 0) c.s.stats.crumbsEarned += real;
  emit(c, { e: 'crumbs', amount: real, total: c.s.crumbs, why, ...(at ? { at } : {}) });
}

export function addScore(c: Ctx, points: number): void {
  c.s.stage.score += points;
  c.s.stats.score += points;
}
/** Bosses lose HP as the score rises. */
export function hurtCleaner(c: Ctx): void {
  const { cleaner, score, target } = c.s.stage;
  if (cleaner) emit(c, { e: 'cleanerHurt', score, target });
}

export const cellByUid = (st: StageState, uid: number): number => st.board.findIndex((t) => t?.uid === uid);

/** Send a tile that left the board or hand to the discard, if it belongs to the deck. */
export function toDiscard(s: RunState, t: Tile): void {
  const original = s.deck.find((d) => d.uid === t.uid);
  if (original) s.stage.discard.push(cloneTile(original));
}
/** Take tiles off the board. The caller emits the matching event. */
export function removeAt(s: RunState, cells: readonly number[]): Cell[] {
  for (const i of cells) {
    const t = s.stage.board[i];
    if (t) toDiscard(s, t);
    s.stage.board[i] = null;
  }
  return cells.map(cellAt);
}

export const handSize = (s: RunState): number => HAND_SIZE + mut(s, 'bighand');

function drawOne(s: RunState): Tile {
  const st = s.stage;
  if (!st.drawPile.length) st.drawPile = shuffle(s, st.discard.splice(0));
  return st.drawPile.shift() ?? copyTile(s, s.deck[int(s, s.deck.length)]);
}

const isPlayable = (t: Tile): boolean => !isSpecial(t) && pipCount(t) >= 2;

/** Refill the hand. A hand never ends up holding only specials while the pile has a normal tile to offer. */
export function drawHand(c: Ctx): void {
  const { s } = c;
  const st = s.stage;
  const drawn: Tile[] = [];
  while (st.hand.length + drawn.length < handSize(s)) drawn.push(drawOne(s));
  if (!drawn.length) return;
  if (![...st.hand, ...drawn].some(isPlayable)) {
    const i = st.drawPile.findIndex(isPlayable);
    if (i >= 0) [drawn[drawn.length - 1], st.drawPile[i]] = [st.drawPile[i], drawn[drawn.length - 1]];
  }
  const dealt = st.cleaner?.id === 'tumbles' ? drawn.map((t) => rotateTimes(t, int(s, 4))) : drawn;
  st.hand.push(...dealt);
  emit(c, { e: 'draw', tiles: dealt.map(cloneTile), hand: st.hand.map(cloneTile) });
}

export const freeCells = (st: StageState): number[] => Array.from({ length: BOARD * BOARD }, (_, i) => i).filter((i) => !st.board[i]);
