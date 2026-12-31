import type { Cell, CleanerDef, CleanerId, CleanerIntent, Dir, PipPos, RunState } from '../contract/types';
import { clone } from './clone';
import { BOARD, CLEANER_PERIOD, FOAM_CELLS, FOAM_PLAYS, GENTLE, SPONGE_PIPS, STAGES_PER_WORLD } from './balance';
import { emit, freeCells, removeAt, type Ctx } from './ctx';
import { ALL_DIRS, biggest, cellAt, cellIndex, neighbours, pipCell, pipIndex, step } from './grid';
import { int, pick, shuffle } from './rng';
import { gridOf, moveTiles, zingUp } from './resolve';
import { blankTile, cloneTile, pipCount, rotateTile } from './tiles';

export const CLEANERS: Record<CleanerId, CleanerDef> = {
  squeegee: {
    id: 'squeegee', name: 'Sir Squeegee', title: 'Knight of the Streak-Free Order',
    text: 'Shoves the marked row or column one cell. Tiles pushed off the edge are wiped.',
    taunts: ['One firm stroke, dear boy.', 'I can see my face in this. Marvellous.', 'Left to right. Never in circles.'],
    defeat: 'Streaks. Streaks everywhere. I must lie down.',
  },
  sponge: {
    id: 'sponge', name: 'Big Soak', title: 'Absolutely Absorbing',
    text: 'Marks a few pips on your biggest goo, then soaks them up.',
    taunts: ['Ooh, that looks thirsty-making.', 'I hold forty times my weight in grudges.', 'Just a little squeeze.'],
    defeat: 'Full. Too full. Somebody wring me out.',
  },
  spritz: {
    id: 'spritz', name: 'Spritz', title: 'Kills 99.9% of Fun',
    text: `Foams the marked cells. Goo can't connect through foam for ${FOAM_PLAYS} plays.`,
    taunts: ['Pssht! Lemon fresh!', 'Leave for three plays, then rinse.', 'Do not get me in your eyes.'],
    defeat: "Nozzle's gone. Tell the 0.1% they won.",
  },
  tumbles: {
    id: 'tumbles', name: 'Tumbles', title: 'Sixty Degrees, Heavy Soil',
    text: 'Spins the marked tiles. Your hand arrives jumbled and tapping will not turn it.',
    taunts: ['Round we go. Round we stay.', 'I ate your other sock. Prove it.', 'This is the quick cycle. It is not quick.'],
    defeat: 'Error E4. Please check... everything.',
  },
  feather: {
    id: 'feather', name: 'Miss Feather', title: 'Dusts First, Asks Never',
    text: 'Drops a blank tile on the marked cell. Fill it first and she misses.',
    taunts: ['A place for everything, dear.', 'Is that a smudge? On MY shelf?', "I've alphabetised your mess."],
    defeat: 'Achoo! Oh, the indignity.',
  },
  hoover: {
    id: 'hoover', name: 'Hooverella', title: 'Belle of the Bagless Ball',
    text: 'Sucks away the marked tile in your hand. Play it before she gets it.',
    taunts: ['Darling, are you using that?', 'I simply inhale a good party.', 'Mind the cord, sweetie.'],
    defeat: 'Something is stuck. It is my pride.',
  },
  plunger: {
    id: 'plunger', name: 'Plunge', title: 'He Means Well, He Pulls Hard',
    text: 'Drags every tile one cell towards the marked edge, if there is room.',
    taunts: ['Stand back. This gets personal.', 'Pull now. Questions later.', 'I have seen things in that pipe.'],
    defeat: 'Lost my grip. Happens to the best of us.',
  },
  inspector: {
    id: 'inspector', name: 'The Inspector', title: 'White Glove, Black Notebook',
    text: 'Borrows the powers of two other cleaners and takes turns with them.',
    taunts: ['I shall be noting that down.', 'The glove does not lie.', 'Who signed off on this grouting?'],
    defeat: 'In thirty years... I have never... had such fun.',
  },
};
export const POWERS: readonly CleanerId[] = ['squeegee', 'sponge', 'spritz', 'tumbles', 'feather', 'hoover', 'plunger'];

const occupied = (s: RunState): number[] => s.stage.board.flatMap((t, i) => (t ? [i] : []));
const gooTiles = (s: RunState): number[] => occupied(s).filter((i) => pipCount(s.stage.board[i]!) > 0);
const unfoamed = (s: RunState): number[] => {
  const dry = Array.from({ length: BOARD * BOARD }, (_, i) => i).filter((i) => !s.stage.foam[i]);
  const tiles = dry.filter((i) => s.stage.board[i]);
  return tiles.length ? tiles : dry;
};
const besideTiles = (s: RunState): number[] => {
  const free = freeCells(s.stage);
  const near = free.filter((i) => neighbours(i).some((n) => s.stage.board[n]));
  return near.length ? near : free;
};
const inFirstWorld = (s: RunState): boolean => s.mode === 'run' && s.stage.index < STAGES_PER_WORLD;
const spongePips = (s: RunState): number => (inFirstWorld(s) ? GENTLE.spongePips : SPONGE_PIPS);
const foamCells = (s: RunState): number => (inFirstWorld(s) ? GENTLE.foamCells : FOAM_CELLS);
const lineCells = (it: CleanerIntent): number[] =>
  Array.from({ length: BOARD }, (_, k) => (it.row !== undefined ? it.row * BOARD + k : k * BOARD + it.col!));

/** Decide a move for the board as it is now. */
function plan(s: RunState, power: CleanerId, inPlays: number): CleanerIntent {
  const cells = (from: number[], n: number): Cell[] => shuffle(s, from.slice()).slice(0, n).sort((a, b) => a - b).map(cellAt);
  switch (power) {
    case 'squeegee': {
      const lines = ALL_DIRS.flatMap((d) => Array.from({ length: BOARD }, (_, k): CleanerIntent => ({ power, inPlays, dir: d, ...(d % 2 ? { row: k } : { col: k }) })));
      const count = (it: CleanerIntent) => lineCells(it).filter((i) => s.stage.board[i]).length;
      const most = Math.max(...lines.map(count));
      return pick(s, lines.filter((l) => count(l) >= Math.max(0, most - 1) && (most === 0 || count(l) > 0)));
    }
    case 'sponge': {
      const goo = biggest(gridOf(s).groups());
      if (!goo) return { power, inPlays, pips: [] };
      const around = gridOf(s).groupAt(pick(s, goo.pips))!;
      return { power, inPlays, pips: around.pips.slice(0, spongePips(s)).map(({ gx, gy }): PipPos => ({ gx, gy })) };
    }
    case 'spritz': return { power, inPlays, cells: cells(unfoamed(s), foamCells(s)) };
    case 'tumbles': return { power, inPlays, cells: cells(gooTiles(s), 2) };
    case 'feather': return { power, inPlays, cells: cells(besideTiles(s), 1) };
    case 'hoover': return { power, inPlays, ...(s.stage.hand.length ? { handUid: pick(s, s.stage.hand).uid } : {}) };
    default: return { power: 'plunger', inPlays, dir: int(s, 4) as Dir };
  }
}

/** Is everything the move marks still there (and as much marked as could be)? */
export function intentValid(s: RunState, it: CleanerIntent): boolean {
  const all = (pool: number[], want: number) => it.cells!.length === Math.min(want, pool.length) && it.cells!.every((c) => pool.includes(cellIndex(c)));
  switch (it.power) {
    case 'squeegee': return lineCells(it).some((i) => s.stage.board[i]) || !occupied(s).length;
    case 'sponge': {
      const most = biggest(gridOf(s).groups())?.size ?? 0;
      return (it.pips!.length === spongePips(s) || it.pips!.length === most) && it.pips!.every((p) => s.stage.board[pipCell(p)]?.pips[pipIndex(p)]);
    }
    case 'spritz': return all(unfoamed(s), foamCells(s));
    case 'tumbles': return all(gooTiles(s), 2);
    case 'feather': return all(freeCells(s.stage), 1);
    case 'hoover': return s.stage.hand.some((t) => t.uid === it.handUid);
    default: return true;
  }
}

const nextPower = (s: RunState): CleanerId => {
  const { id } = s.stage.cleaner!;
  if (id !== 'inspector') return id;
  s.x.inspectorTurn = 1 - s.x.inspectorTurn;
  return POWERS[s.x.inspectorTurn ? s.x.inspectorB : s.x.inspectorA];
};

export function announce(c: Ctx): void {
  const cl = c.s.stage.cleaner;
  if (!cl) return;
  cl.intent = plan(c.s, nextPower(c.s), CLEANER_PERIOD[cl.id] + (cl.mini ? 1 : 0));
  emitIntent(c);
}
const emitIntent = (c: Ctx): void => emit(c, { e: 'cleanerIntent', intent: clone(c.s.stage.cleaner!.intent) });

/** Re-mark if the target has gone. Called whenever the board or hand may have changed outside the cleaner's move. Filling Miss Feather's cell uses up her turn. */
export function refreshIntent(c: Ctx): void {
  const cl = c.s.stage.cleaner;
  if (!cl?.intent || intentValid(c.s, cl.intent)) return;
  if (cl.intent.power === 'feather') {
    announce(c);
    return;
  }
  cl.intent = plan(c.s, cl.intent.power, cl.intent.inPlays);
  emitIntent(c);
}

function strike(c: Ctx, it: CleanerIntent): void {
  const { s } = c;
  const { board } = s.stage;
  switch (it.power) {
    case 'squeegee': {
      const from = lineCells(it).filter((i) => board[i]);
      for (const uid of moveTiles(c, from.map((i) => ({ from: i, to: step(i, it.dir!) })), 'cleaner')) zingUp(c, uid, 'pusher');
      break;
    }
    case 'sponge': {
      const pips = it.pips!.filter((p) => board[pipCell(p)]?.pips[pipIndex(p)]);
      if (!pips.length) break;
      for (const p of pips) {
        const t = board[pipCell(p)]!, i = pipIndex(p);
        t.pips[i] = 0;
        t.lit = t.lit.filter((l) => l !== i);
      }
      emit(c, { e: 'pipsGone', pips, why: 'sponge' });
      const dry = [...new Set(pips.map(pipCell))].filter((i) => !pipCount(board[i]!) && board[i]!.kind === 'plain');
      if (dry.length) emit(c, { e: 'tileGone', cells: removeAt(s, dry), why: 'cleaner' });
      break;
    }
    case 'spritz':
      for (const cell of it.cells!) s.stage.foam[cellIndex(cell)] = FOAM_PLAYS;
      emit(c, { e: 'foam', cells: it.cells!, on: true });
      break;
    case 'tumbles':
      for (const cell of it.cells!) {
        const i = cellIndex(cell);
        if (!board[i]) continue;
        board[i] = rotateTile(board[i]!, true);
        emit(c, { e: 'spin', cell, cw: true, tile: cloneTile(board[i]!), why: 'cleaner' });
        zingUp(c, board[i]!.uid, 'roller');
      }
      break;
    case 'feather':
      for (const cell of it.cells!) {
        if (board[cellIndex(cell)]) continue;
        const blank = blankTile(s);
        board[cellIndex(cell)] = blank;
        emit(c, { e: 'tileAdd', cell, tile: cloneTile(blank), why: 'feather' });
      }
      break;
    case 'hoover': {
      const i = s.stage.hand.findIndex((t) => t.uid === it.handUid);
      if (i < 0) break;
      s.stage.hand.splice(i, 1);
      emit(c, { e: 'handGone', uids: [it.handUid!], why: 'hoover' });
      break;
    }
    default: {
      const d = it.dir!;
      const order = Array.from({ length: BOARD * BOARD }, (_, i) => i).filter((i) => board[i]).sort((a, b) => depth(a, d) - depth(b, d));
      const taken = new Set(order);
      const moves: { from: number; to: number }[] = [];
      for (const from of order) {
        const to = step(from, d);
        if (to < 0 || taken.has(to)) continue;
        taken.delete(from);
        taken.add(to);
        moves.push({ from, to });
      }
      moveTiles(c, moves, 'cleaner');
    }
  }
}
/** Cells between i and the edge in direction d. */
const depth = (i: number, d: Dir): number => {
  let n = 0;
  for (let j = step(i, d); j >= 0; j = step(j, d)) n++;
  return n;
};

/** One play has passed: count down, act, announce the next move. */
export function tickCleaner(c: Ctx): void {
  const cl = c.s.stage.cleaner;
  if (!cl?.intent) return;
  cl.intent.inPlays--;
  if (cl.intent.inPlays > 0) {
    if (intentValid(c.s, cl.intent)) emitIntent(c);
    else refreshIntent(c);
    return;
  }
  if (cl.frozen > 0) cl.frozen--;
  else {
    emit(c, { e: 'cleanerAct', id: cl.id, intent: clone(cl.intent) });
    strike(c, cl.intent);
  }
  announce(c);
}

/** Foam lasts a fixed number of plays. */
export function tickFoam(c: Ctx): void {
  const { foam } = c.s.stage;
  const gone: Cell[] = [];
  foam.forEach((n, i) => {
    if (!n) return;
    foam[i] = n - 1;
    if (n === 1) gone.push(cellAt(i));
  });
  if (gone.length) emit(c, { e: 'foam', cells: gone, on: false });
}
