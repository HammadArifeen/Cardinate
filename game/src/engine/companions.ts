import type { AbilityTarget, CompanionDef, CompanionId, Cell, PipPos, RunState } from '../contract/types';
import { clone } from './clone';
import { ABILITY_STEP } from './balance';
import { cellByUid, drawHand, emit, freeCells, illegal, removeAt, toDiscard, type Ctx } from './ctx';
import { cellAt, cellIndex, hasGoo, pipCell, pipPos, SIDE } from './grid';
import { activation, moveTiles, setPip, zingUp, type QueueItem } from './resolve';
import { cloneTile, copyTile, pipCount, rotateTile, upgradePip } from './tiles';

const def = (id: CompanionId, name: string, rarity: CompanionDef['rarity'], target: CompanionDef['target'], ability: string, text: string, need: number[], bio: string): CompanionDef =>
  ({ id, name, ability, text, target, rarity, need, bio });

const LIST: CompanionDef[] = [
  def('blip', 'Blip', 'starter', 'emptyPip', 'Dribble', 'Add 1 goo pip to any tile, then that tile oozes.', [55, 50, 45, 40, 35],
    'Fell out of a tap on a Tuesday and has been trying to be useful ever since.'),
  def('gulp', 'Gulp', 'common', 'cell', 'Gulp', 'Eat a placed tile and get +1 play.', [100, 92, 85, 78, 72],
    "Has eaten eleven bath mats. Says they were 'a bit dry'."),
  def('twirl', 'Twirl', 'common', 'cell', 'Twirl', 'Turn a placed tile clockwise, then it oozes.', [55, 50, 45, 40, 35],
    'Trained in ballet. Specifically, near a ballet.'),
  def('nib', 'Nib', 'common', 'none', 'Reroll', 'Swap your whole hand for new tiles and get +1 toss.', [60, 55, 50, 45, 40],
    'Never finishes a biscuit. Always starts another.'),
  def('mimi', 'Mimi', 'rare', 'hand', 'Copycat', 'Copy a tile in your hand. One goo pip on the copy becomes a Zing.', [50, 46, 42, 38, 34],
    'Has 40 friends. They are all Mimi.'),
  def('shuv', 'Shuv', 'rare', 'cellDir', 'Shove', 'Push a row or column 1 cell. The end tile wraps round and all of them ooze.', [90, 83, 76, 70, 64],
    'Pushes doors marked pull. The doors give in.'),
  def('peep', 'Peep', 'rare', 'twoCells', 'Swap', 'Swap two placed tiles, then both ooze.', [80, 74, 68, 62, 56],
    'All eyes, no eyelids. Finds it hard to sleep, easy to plan.'),
  def('dot', 'Dot', 'rare', 'none', 'Freeze', 'The cleaner skips its next move. No cleaner about? +1 play instead.', [115, 107, 99, 92, 85],
    'Lives behind the peas. Has not blinked since 2009.'),
  def('sparky', 'Sparky', 'epic', 'gooPip', 'Zap', 'Turn any goo pip into a Zing, then its tile oozes.', [80, 74, 68, 62, 56],
    'Licked a plug socket once. It apologised.'),
  def('slick', 'Slick', 'epic', 'cell', 'Encore', 'One placed tile oozes again at +3 mult.', [90, 83, 76, 70, 64],
    'Owns a comb. Has no hair. Asks that you not bring it up.'),
  def('freckle', 'Freckle', 'epic', 'cell', 'Flood', 'Fill every pip of a placed tile with goo, then it oozes.', [175, 163, 151, 139, 127],
    'Leaves the bath running on purpose.'),
  def('boomer', 'Boomer', 'epic', 'none', 'Free Pop', 'Your next pop is free and pays one size tier higher.', [130, 121, 112, 103, 95],
    'Cannot be trusted with balloons, or silence.'),
];
export const COMPANIONS = Object.fromEntries(LIST.map((d) => [d.id, d])) as Record<CompanionId, CompanionDef>;
export const COMPANION_IDS = LIST.map((d) => d.id);

export const baseNeed = (s: RunState): number => COMPANIONS[s.ability.companion].need[s.ability.level - 1];

export function emitCharge(c: Ctx): void {
  const { charge, need, ready } = c.s.ability;
  emit(c, { e: 'charge', charge, need, ready });
}
/** Move the scored pips of this action into the ability. */
export function chargeUp(c: Ctx): void {
  const a = c.s.ability;
  if (!c.charge || a.ready) { c.charge = 0; return; }
  a.charge = Math.min(a.need, a.charge + c.charge);
  a.ready = a.charge >= a.need;
  c.charge = 0;
  emitCharge(c);
}

export function legalTargets(s: RunState): { cells: Cell[]; pips: PipPos[]; hand: number[] } {
  const out: { cells: Cell[]; pips: PipPos[]; hand: number[] } = { cells: [], pips: [], hand: [] };
  if (s.stage.status !== 'playing' || s.phase.t !== 'stage') return out;
  const { id, target } = COMPANIONS[s.ability.companion];
  const { board, hand } = s.stage;
  const tiles = board.flatMap((t, i) => (t ? [{ t, i }] : []));
  if (target === 'hand') out.hand = hand.map((_, i) => i);
  if (target === 'emptyPip') out.pips = tiles.flatMap(({ t, i }) => t.pips.flatMap((p, k) => (p ? [] : [pipPos(i, k)])));
  if (target === 'gooPip') out.pips = tiles.flatMap(({ t, i }) => t.pips.flatMap((p, k) => (p && p !== 2 ? [pipPos(i, k)] : [])));
  if (target === 'cell' || target === 'cellDir' || (target === 'twoCells' && tiles.length > 1)) {
    const fits = id === 'freckle' ? tiles.filter(({ t }) => pipCount(t) < 9) : id === 'slick' ? tiles.filter(({ t }) => pipCount(t) > 0 || t.kind !== 'plain') : tiles;
    out.cells = fits.map(({ i }) => cellAt(i));
  }
  return out;
}

/** Could using the ready ability right now still score or buy a play? Decides whether a stage may fail. */
export function abilityCouldHelp(s: RunState): boolean {
  if (!s.ability.ready) return false;
  const { board, cleaner, freePop } = s.stage;
  const targets = legalTargets(s);
  switch (s.ability.companion) {
    case 'boomer': return !freePop && hasGoo(s.stage);
    case 'dot': return !cleaner && freeCells(s.stage).length > 0;
    case 'gulp': return targets.cells.length > 0;
    case 'mimi': case 'nib': return false;
    case 'blip': case 'sparky': return targets.pips.length > 0;
    case 'freckle': return targets.cells.length > 0;
    default: return targets.cells.length > 0 && board.some((t) => t && pipCount(t) > 0);
  }
}

const reqCell = (s: RunState, c: Cell | undefined): number => {
  if (!c || !legalTargets(s).cells.some((l) => l.cx === c.cx && l.cy === c.cy)) illegal('Pick one of the marked tiles.');
  return cellIndex(c);
};
const reqPip = (s: RunState, p: PipPos | undefined): PipPos => {
  if (!p || !(p.gx >= 0 && p.gx < SIDE) || !legalTargets(s).pips.some((l) => l.gx === p.gx && l.gy === p.gy)) illegal('Pick one of the marked pips.');
  return { gx: p.gx, gy: p.gy };
};

/** Spend the charge and do the trick. Returns the activations to resolve. */
export function runAbility(c: Ctx, target: AbilityTarget): QueueItem[] {
  const { s } = c;
  const st = s.stage, a = s.ability, { board } = st;
  if (!a.ready) illegal('Not charged yet.');
  const queue: QueueItem[] = [];
  const wake = (cell: number, mult = 1) => queue.push(activation(board[cell]!, mult));
  const spend = () => {
    a.charge = 0;
    a.ready = false;
    a.need = Math.round(a.need * ABILITY_STEP);
    s.stats.feds++;
    emit(c, { e: 'ability', companion: a.companion, target: clone(target) });
    emitCharge(c);
  };
  switch (a.companion) {
    case 'blip': {
      const at = reqPip(s, target.pip);
      spend();
      setPip(c, at, 1, 'ability');
      wake(pipCell(at));
      break;
    }
    case 'sparky': {
      const at = reqPip(s, target.pip);
      spend();
      setPip(c, at, 2, 'ability');
      wake(pipCell(at));
      break;
    }
    case 'gulp': {
      const i = reqCell(s, target.cell);
      spend();
      emit(c, { e: 'tileGone', cells: removeAt(s, [i]), why: 'gulp' });
      st.plays++;
      emit(c, { e: 'refund', plays: 1, why: 'gulp' });
      break;
    }
    case 'twirl': {
      const i = reqCell(s, target.cell);
      spend();
      board[i] = rotateTile(board[i]!, true);
      emit(c, { e: 'spin', cell: cellAt(i), cw: true, tile: cloneTile(board[i]!), why: 'ability' });
      zingUp(c, board[i]!.uid, 'roller');
      wake(i);
      break;
    }
    case 'freckle': {
      const i = reqCell(s, target.cell);
      spend();
      board[i]!.pips.forEach((p, k) => { if (!p) setPip(c, pipPos(i, k), 1, 'ability'); });
      wake(i);
      break;
    }
    case 'slick': {
      const i = reqCell(s, target.cell);
      spend();
      wake(i, 4);
      break;
    }
    case 'peep': {
      const i = reqCell(s, target.cell), j = reqCell(s, target.cell2);
      if (i === j) illegal('Pick two different tiles.');
      spend();
      [board[i], board[j]] = [board[j], board[i]];
      emit(c, { e: 'swap', a: cellAt(i), b: cellAt(j) });
      wake(i);
      wake(j);
      break;
    }
    case 'shuv': {
      const i = reqCell(s, target.cell);
      const d = target.dir;
      if (d === undefined || ![0, 1, 2, 3].includes(d)) illegal('Pick a direction.');
      spend();
      const { cx, cy } = cellAt(i);
      const shift = d === 1 || d === 2 ? 1 : 4;
      const wrap = (k: number) => cellIndex(d % 2 ? { cx: (k + shift) % 5, cy } : { cx, cy: (k + shift) % 5 });
      const line = [0, 1, 2, 3, 4].map((k) => ({ from: cellIndex(d % 2 ? { cx: k, cy } : { cx, cy: k }), to: wrap(k) })).filter((m) => board[m.from]);
      for (const uid of moveTiles(c, line, 'ability')) {
        zingUp(c, uid, 'pusher');
        wake(cellByUid(st, uid));
      }
      break;
    }
    case 'mimi': {
      const h = target.handIndex;
      if (h === undefined || !st.hand[h]) illegal('Pick a tile in your hand.');
      spend();
      const copy = copyTile(s, st.hand[h]);
      upgradePip(s, copy, 2);
      st.hand.push(copy);
      emit(c, { e: 'draw', tiles: [cloneTile(copy)], hand: st.hand.map(cloneTile) });
      break;
    }
    case 'nib': {
      spend();
      const gone = st.hand.splice(0);
      emit(c, { e: 'handGone', uids: gone.map((t) => t.uid), why: 'reroll' });
      drawHand(c);
      for (const t of gone) toDiscard(s, t);
      st.tosses++;
      emit(c, { e: 'refund', tosses: 1, why: 'nib' });
      break;
    }
    case 'dot': {
      spend();
      if (st.cleaner) st.cleaner.frozen++;
      else {
        st.plays++;
        emit(c, { e: 'refund', plays: 1, why: 'dot' });
      }
      break;
    }
    case 'boomer':
      if (st.freePop) illegal('You already have a free pop waiting.');
      spend();
      st.freePop = true;
      break;
  }
  return queue;
}
