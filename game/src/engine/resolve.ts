import type { Dir, Group, Pip, PipPos, RunState, Tile } from '../contract/types';
import { BOARD, CASCADE_LIMIT, CASCADE_MULT_CAP, FIZZ_POINTS, M, OOZE_CAP, SLIP_STEPS, STRETCHY_OOZES } from './balance';
import { addCrumbs, addScore, cellByUid, emit, hurtCleaner, toDiscard, type Ctx } from './ctx';
import { ALL_DIRS, cellAt, Grid, neighbours, pipCell, pipIndex, pipPos, step } from './grid';
import { mut } from './mutations';
import { cloneTile, randomTile, rotateTile, upgradePip } from './tiles';
import { shuffle } from './rng';

export type QueueItem = { t: 'act'; uid: number; mult: number } | { t: 'blow'; uid: number; mult: number };

export const gridOf = (s: RunState, board: readonly (Tile | null)[] = s.stage.board): Grid => new Grid(board, s.stage.foam, mut(s, 'megagoo') > 0);

const litIn = (board: readonly (Tile | null)[], g: Group): number =>
  g.pips.reduce((n, p) => n + (board[pipCell(p)]?.lit.includes(pipIndex(p)) ? 1 : 0), 0);

/** Slick floor, Zings and warm Fizz: everything a goo is worth before the tile that woke it. */
export const gooMult = (s: RunState, board: readonly (Tile | null)[], g: Group): number =>
  s.stage.slick + g.zings + (mut(s, 'fusewarm') ? litIn(board, g) * M.fusewarm : 0);

/** Bonuses from where the activated tile sits. */
export function cellBonus(s: RunState, cell: number): number {
  const { cx, cy } = cellAt(cell);
  const last = BOARD - 1, mid = last / 2;
  return (cy === 0 ? mut(s, 'topdog') : 0) + (cy === last ? mut(s, 'bottomfeeder') : 0)
    + (cx === 0 ? mut(s, 'lefty') : 0) + (cx === last ? mut(s, 'righty') : 0)
    + (cx === mid && cy === mid ? mut(s, 'bullseye') * M.bullseye : 0)
    + (cx % last === 0 && cy % last === 0 ? mut(s, 'cornered') * M.cornered : 0);
}

/** What the nth play of a stage (1-based) starts with, and what its scores are multiplied by. */
export const playBase = (s: RunState, nth: number): number => 1 + (nth === 1 && mut(s, 'starter') ? M.starter : 0);
export const playFactor = (s: RunState, nth: number): number => (mut(s, 'lefthandpath') ? (nth % 2 ? 0 : M.lefthand) : 1);

export function setPip(c: Ctx, at: PipPos, pip: Pip, why: 'spill' | 'mutation' | 'ability' | 'splitter' | 'crumbEaten'): void {
  const t = c.s.stage.board[pipCell(at)];
  if (!t) return;
  const i = pipIndex(at);
  t.pips[i] = pip;
  t.lit = t.lit.filter((l) => l !== i);
  emit(c, { e: 'pipSet', at, pip, why });
}

/** Tick everything that counts scored pips. Pops only count towards charge and crumbs, since their pips are gone. */
export function countPips(c: Ctx, group: Group, onBoard: boolean): void {
  const { s } = c;
  c.charge += group.size;
  s.stats.pipsScored += group.size;
  s.stats.zingsScored += group.zings;
  const trail = mut(s, 'crumbtrail'), star = mut(s, 'starchild'), fizz = mut(s, 'fizzician');
  if (!trail && !star && !fizz) return;
  for (const { gx, gy } of group.pips) {
    const at = { gx, gy };
    if (trail && ++s.x.trail >= M.crumbtrailEvery) {
      s.x.trail = 0;
      addCrumbs(c, 1, 'crumbtrail', at);
    }
    if (!onBoard) continue;
    if (star) s.x.star++;
    if (fizz) s.x.fizz++;
    if (s.stage.board[pipCell(at)]?.pips[pipIndex(at)] !== 1) continue;
    if (star && s.x.star >= M.starchildEvery) {
      s.x.star = 0;
      setPip(c, at, 2, 'mutation');
    } else if (fizz && s.x.fizz >= M.fizzicianEvery && s.x.fizzPlay !== s.stage.playsUsed) {
      s.x.fizz = 0;
      s.x.fizzPlay = s.stage.playsUsed;
      setPip(c, at, 3, 'mutation');
    }
  }
}

/** Crumbs, Fizz and curdling Zings. Returns the uids of tiles that must blow. */
function settle(c: Ctx, group: Group): Set<number> {
  const { s } = c;
  const blow = new Set<number>();
  for (const p of group.pips) {
    const at = { gx: p.gx, gy: p.gy };
    const tile = s.stage.board[pipCell(at)]!;
    const i = pipIndex(at);
    if (p.pip === 4) {
      setPip(c, at, 1, 'crumbEaten');
      addCrumbs(c, 1, 'crumb', at);
    } else if (p.pip === 2 && mut(s, 'danger')) {
      setPip(c, at, 3, 'mutation');
    } else if (p.pip === 3) {
      if (!tile.lit.includes(i)) {
        tile.lit.push(i);
        emit(c, { e: 'lit', at });
      } else if (mut(s, 'defuse')) setPip(c, at, 2, 'mutation');
      else blow.add(tile.uid);
    }
  }
  return blow;
}

function blowTile(c: Ctx, uid: number, mult: number, queue: QueueItem[]): void {
  const { s } = c;
  const cell = cellByUid(s.stage, uid);
  if (cell < 0) return;
  const tile = s.stage.board[cell]!;
  const points = FIZZ_POINTS * mult * (mut(s, 'danger') ? M.dangerBlast : 1) * (mut(s, 'fizzician') ? M.fizzicianBlast : 1);
  addScore(c, points);
  s.stats.tilesBlown++;
  s.stage.board[cell] = null;
  toDiscard(s, tile);
  emit(c, { e: 'blow', cell: cellAt(cell), tile: cloneTile(tile), points, total: s.stage.score });
  hurtCleaner(c);
  if (mut(s, 'detonator')) {
    emit(c, { e: 'mutation', id: 'detonator', cell: cellAt(cell) });
    for (const n of neighbours(cell)) {
      const t = s.stage.board[n];
      if (t) queue.push({ t: 'act', uid: t.uid, mult: 1 });
    }
  }
  if (mut(s, 'regrowth')) {
    const fresh = randomTile(s, 0.3);
    s.stage.board[cell] = fresh;
    emit(c, { e: 'tileAdd', cell: cellAt(cell), tile: cloneTile(fresh), why: 'regrowth' });
    queue.push({ t: 'act', uid: fresh.uid, mult: 1 });
  }
}

/** A tile that was spun, shoved or slurped, by anyone, may gain a Zing. Tiles pushed off the board are past caring. */
export function zingUp(c: Ctx, uid: number, id: 'roller' | 'pusher' | 'puller'): void {
  if (!mut(c.s, id)) return;
  const cell = cellByUid(c.s.stage, uid);
  if (cell < 0) return;
  const i = upgradePip(c.s, c.s.stage.board[cell]!, 2);
  if (i >= 0) emit(c, { e: 'pipSet', at: pipPos(cell, i), pip: 2, why: 'mutation' });
}

const lineFrom = (cell: number, d: Dir): number[] => {
  const out: number[] = [];
  for (let i = step(cell, d); i >= 0; i = step(i, d)) out.push(i);
  return out;
};

/** Run a special tile's effect and queue whatever it touched. */
function runSpecial(c: Ctx, cell: number, tile: Tile, mult: number, queue: QueueItem[]): void {
  const { s } = c;
  const { board } = s.stage;
  const again = Math.min(CASCADE_MULT_CAP, mult + (tile.kind === 'spark' ? 2 : 1));
  const wake = (uids: number[]) => uids.forEach((uid) => queue.push({ t: 'act', uid, mult: again }));
  const adjacent = tile.dirs.map((d) => ({ d, at: step(cell, d) })).filter(({ at }) => at >= 0 && board[at]);

  if (tile.kind === 'spark') wake(adjacent.map(({ at }) => board[at]!.uid));

  if (tile.kind === 'spill') {
    for (const { d, at } of adjacent) {
      const t = board[at]!;
      const facing = [[7, 6, 8], [3, 0, 6], [1, 0, 2], [5, 2, 8]][d]; // the row of pips looking back at the spiller
      const spot = facing.find((i) => !t.pips[i]) ?? shuffle(s, [0, 1, 2, 3, 4, 5, 6, 7, 8]).find((i) => !t.pips[i]);
      if (spot !== undefined) setPip(c, pipPos(at, spot), 1, 'spill');
      wake([t.uid]);
    }
  }

  if (tile.kind === 'spinR' || tile.kind === 'spinL') {
    const cw = tile.kind === 'spinR';
    for (let turn = 0; turn < (mut(s, 'oneeighty') ? 2 : 1); turn++) {
      for (const { at } of adjacent) {
        board[at] = rotateTile(board[at]!, cw);
        emit(c, { e: 'spin', cell: cellAt(at), cw, tile: cloneTile(board[at]!), why: 'tile' });
        zingUp(c, board[at]!.uid, 'roller');
      }
      wake(adjacent.map(({ at }) => board[at]!.uid));
    }
  }

  if (tile.kind === 'shove' || tile.kind === 'slurp') {
    const shove = tile.kind === 'shove';
    const whole = mut(s, shove ? 'force' : 'vacuum') > 0;
    const moves: { from: number; to: number }[] = [];
    const hit: number[] = [];
    for (const d of tile.dirs) {
      const line = lineFrom(cell, d);
      const inLine = line.filter((i) => board[i]);
      const targets = whole ? inLine : inLine.filter((i) => line.indexOf(i) < (shove ? 1 : 2)).slice(0, 1);
      hit.push(...targets.map((i) => board[i]!.uid));
      const taken = new Set(inLine);
      for (const from of shove ? targets.slice().reverse() : targets) {
        const path = shove ? line.slice(line.indexOf(from) + 1) : line.slice(0, line.indexOf(from)).reverse();
        let to = from;
        for (const next of whole ? path : path.slice(0, 1)) {
          if (taken.has(next)) break;
          to = next;
        }
        if (to === from) continue;
        taken.delete(from);
        taken.add(to);
        moves.push({ from, to });
      }
    }
    const moved = moveTiles(c, moves, shove ? 'shove' : 'slurp');
    for (const uid of moved) zingUp(c, uid, shove ? 'pusher' : 'puller');
    wake(hit);
  }
}

/** Move tiles at the same time; to = -1 is off the board. Returns the uids that moved. */
export function moveTiles(c: Ctx, moves: { from: number; to: number }[], why: 'shove' | 'slurp' | 'cleaner' | 'ability'): number[] {
  if (!moves.length) return [];
  const { board } = c.s.stage;
  const tiles = moves.map((m) => board[m.from]!);
  for (const m of moves) board[m.from] = null;
  moves.forEach((m, i) => {
    if (m.to >= 0) board[m.to] = tiles[i];
    else toDiscard(c.s, tiles[i]);
  });
  emit(c, { e: 'move', moves: moves.map((m) => ({ from: cellAt(m.from), to: m.to >= 0 ? cellAt(m.to) : null })), why });
  return tiles.map((t) => t.uid);
}

export const oozeCap = (s: RunState): number => OOZE_CAP + (mut(s, 'stretchy') ? STRETCHY_OOZES : 0);

/** Drain the queue. `factor` multiplies every score (lefthandpath). A tile that has oozed its fill sits the rest out. */
export function resolve(c: Ctx, queue: QueueItem[], factor = 1): void {
  const { s } = c;
  const st = s.stage;
  const cap = oozeCap(s);
  const oozed = new Map<number, number>();
  let steps = 0, spent = false;
  for (let item = queue.shift(); item; item = queue.shift()) {
    if (item.t === 'blow') {
      blowTile(c, item.uid, item.mult, queue);
      continue;
    }
    const cell = cellByUid(st, item.uid);
    if (cell < 0) continue;
    const times = oozed.get(item.uid) ?? 0;
    if (times >= cap || steps >= CASCADE_LIMIT) {
      spent = true;
      continue;
    }
    oozed.set(item.uid, times + 1);
    const tile = st.board[cell]!;
    const base = item.mult + cellBonus(s, cell);
    emit(c, { e: 'activate', cell: cellAt(cell), mult: base * factor, step: steps });
    for (const group of gridOf(s).groupsAtCell(cell)) {
      const mult = (base + gooMult(s, st.board, group)) * factor;
      const points = group.size * mult;
      addScore(c, points);
      st.biggestGoo = Math.max(st.biggestGoo, group.size);
      s.x.stageZings = Math.max(s.x.stageZings, group.zings);
      emit(c, { e: 'score', cell: cellAt(cell), group, mult, points, total: st.score, step: steps });
      hurtCleaner(c);
      const blow = settle(c, group);
      countPips(c, group, true);
      for (const uid of blow) if (!queue.some((q) => q.t === 'blow' && q.uid === uid)) queue.push({ t: 'blow', uid, mult });
    }
    if (tile.kind !== 'plain') runSpecial(c, cell, tile, item.mult, queue);
    steps++;
  }
  if (spent && steps >= SLIP_STEPS) emit(c, { e: 'slipped' });
}

export const activation = (t: Tile, mult: number): QueueItem => ({ t: 'act', uid: t.uid, mult });
export const adjacentTiles = (s: RunState, cells: readonly number[]): Tile[] => {
  const seen = new Set<number>();
  for (const c of cells) for (const i of [c, ...ALL_DIRS.map((d) => step(c, d))]) if (i >= 0 && s.stage.board[i]) seen.add(i);
  return [...seen].sort((a, b) => a - b).map((i) => s.stage.board[i]!);
};
