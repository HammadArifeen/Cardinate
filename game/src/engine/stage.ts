import type { AbilityTarget, Cell, CleanerId, PipPos, RunState, StageState } from '../contract/types';
import { BASE, BOARD, BOSS_TARGET, CRUMBS, DAILY, ENDLESS_GROWTH, FIRST_BOSSES, GRIME, GRIMY_TARGET, M, REVIVE, RUN_STAGES, STAGES_PER_WORLD, TARGETS } from './balance';
import { checkBonus, rollBonus } from './bonus';
import { announce, POWERS, refreshIntent, tickCleaner, tickFoam } from './cleaners';
import { abilityCouldHelp, baseNeed, chargeUp, emitCharge, runAbility } from './companions';
import { addCrumbs, addScore, drawHand, emit, emitCounts, freeCells, hurtCleaner, illegal, removeAt, toDiscard, type Ctx } from './ctx';
import { cellAt, cellIndex, groupCells, hasGoo, inBoard, neighbours, pipCell, pipIndex, SIDE, touchedPips } from './grid';
import { mut } from './mutations';
import { popFacts } from './preview';
import { activation, adjacentTiles, countPips, gridOf, playBase, playFactor, resolve, setPip } from './resolve';
import { pick, shuffle } from './rng';
import { cloneTile, copyTile, pipCount, plusTile, rotateTile } from './tiles';

const round = (n: number): number => {
  const unit = n < 200 ? 5 : n < 1000 ? 10 : n < 10000 ? 50 : 500;
  return Math.max(unit, Math.round(n / unit) * unit);
};
export const isBossIndex = (index: number): boolean => index % STAGES_PER_WORLD === STAGES_PER_WORLD - 1;
export const worldOf = (index: number): number => Math.floor(index / STAGES_PER_WORLD) % 5;

export function stageTarget(index: number, grime: number, thickskin: number): number {
  const base = index < RUN_STAGES ? TARGETS[index] : TARGETS[RUN_STAGES - 1] * ENDLESS_GROWTH ** (index - RUN_STAGES + 1);
  const dirt = (grime >= 1 ? GRIME.target1 : 1) * (grime >= 7 ? GRIME.target7 : 1) * (grime >= 4 && isBossIndex(index) ? GRIME.boss4 : 1);
  return round(base * dirt * M.thickskin ** thickskin);
}

export const emptyStage = (index: number, world: number): StageState => ({
  mode: 'stage', index, world, target: 0, score: 0,
  board: Array(BOARD * BOARD).fill(null), foam: Array(BOARD * BOARD).fill(0),
  hand: [], drawPile: [], discard: [], plays: 0, pops: 0, tosses: 0, playsUsed: 0, popsUsed: 0,
  cleaner: null, bonus: null, freePop: false, slick: 0, biggestGoo: 0, biggestPop: 0, bestPlay: 0, status: 'playing', revived: false,
});

/** A gentle boss ends world 1 and the Inspector world 3; the others are dealt without repeats. */
function bossFor(s: RunState, index: number): CleanerId {
  if (index === RUN_STAGES - 1) return 'inspector';
  if (index > RUN_STAGES) return pick(s, [...POWERS, 'inspector' as const]);
  const boss = pick(s, (index < STAGES_PER_WORLD ? FIRST_BOSSES : POWERS).filter((id) => POWERS.indexOf(id) !== s.x.lastBoss));
  s.x.lastBoss = POWERS.indexOf(boss);
  return boss;
}
function installCleaner(s: RunState, id: CleanerId, mini: boolean): void {
  s.stage.cleaner = { id, mini, intent: null, frozen: 0 };
  if (id !== 'inspector') return;
  const [a, b] = shuffle(s, POWERS.map((_, i) => i));
  Object.assign(s.x, { inspectorA: a, inspectorB: b, inspectorTurn: 1 });
}

export function startStage(c: Ctx, index: number, opts: { tutorial?: boolean } = {}): void {
  const { s } = c;
  const daily = s.mode !== 'run';
  const boss = !daily && isBossIndex(index);
  const st = (s.stage = emptyStage(index, daily ? s.x.dailyWorld : worldOf(index)));
  const base = daily ? DAILY : BASE;
  st.mode = daily ? 'daily' : boss ? 'boss' : 'stage';
  st.plays = base.plays + mut(s, 'onemore') + s.carry.plays - (s.grime >= 10 ? 1 : 0);
  st.pops = base.pops + mut(s, 'extrapop');
  st.tosses = Math.max(0, base.tosses + mut(s, 'extratoss') + s.carry.tosses - (s.grime >= 3 ? 1 : 0));
  s.carry = { tosses: 0, plays: 0 };
  Object.assign(s.x, { stageZings: 0, popStreak: 0, lonerUsed: 0, twinsUsed: 0, perpetual: 0, fizzPlay: 0, grimy: s.grimyNext ? 1 : 0 });
  if (!daily) {
    const mod = (s.grimyNext ? GRIMY_TARGET : 1) * (s.x.targetPct ? s.x.targetPct / 100 : 1);
    s.x.targetPct = 0;
    if (boss) installCleaner(s, bossFor(s, index), false);
    else if (s.grimyNext || (s.grime >= 8 && index % STAGES_PER_WORLD === STAGES_PER_WORLD - 2)) installCleaner(s, pick(s, POWERS), true);
    const full = mod * (boss ? BOSS_TARGET[st.cleaner!.id] : 1);
    st.target = stageTarget(index, s.grime, mut(s, 'thickskin'));
    if (full !== 1) st.target = round(st.target * full);
  }
  s.grimyNext = false;
  s.ability.need = baseNeed(s);
  s.ability.charge = s.ability.ready ? s.ability.need : Math.min(s.ability.charge, s.ability.need - 1);
  st.drawPile = shuffle(s, s.deck.map(cloneTile));
  if (opts.tutorial) {
    st.target = TUTORIAL_TARGET;
    st.drawPile.unshift(...Array.from({ length: 5 }, () => plusTile(s)));
  }
  s.phase = { t: 'stage' };
  emit(c, { e: 'phase', phase: { t: 'stage' } });
  if (!daily && !boss && !opts.tutorial) rollBonus(c, Math.min(2, Math.floor(index / STAGES_PER_WORLD)));
  emitCharge(c);
  drawHand(c);
  announce(c);
  emitCounts(c);
}
/** 5 + 10 + 15 for three joined plus tiles leaves this out of reach until the goo of 15 is popped (45). */
export const TUTORIAL_TARGET = 60;
/** The three drags the rigged first stage is built around. */
export const TUTORIAL_CELLS: readonly Cell[] = [{ cx: 2, cy: 2 }, { cx: 3, cy: 2 }, { cx: 2, cy: 3 }];

const canPlay = (st: StageState): boolean => st.plays > 0 && freeCells(st).length > 0;
const canPop = (st: StageState): boolean => (st.pops > 0 || st.freePop) && hasGoo(st);

const requirePlaying = (s: RunState): StageState => {
  if (s.phase.t !== 'stage' || s.stage.status !== 'playing') illegal('No stage in progress.');
  return s.stage;
};

export function place(c: Ctx, hand: number, cell: Cell): void {
  const { s } = c;
  const st = requirePlaying(s);
  const tile = st.hand[hand];
  if (!tile) illegal('No such tile in hand.');
  if (st.plays <= 0) illegal('Out of plays.');
  if (!inBoard(cell.cx, cell.cy) || !Number.isInteger(cell.cx) || !Number.isInteger(cell.cy)) illegal('Off the board.');
  const at = cellIndex(cell);
  if (st.board[at]) illegal('That spot is taken.');

  const before = st.score;
  st.hand.splice(hand, 1);
  st.board[at] = tile;
  st.plays--;
  st.playsUsed++;
  s.stats.plays++;
  s.x.popStreak = 0;
  emit(c, { e: 'place', hand, cell: cellAt(at), tile: cloneTile(tile), plays: st.plays });
  const touched = touchedPips(gridOf(s).links(at));

  if (mut(s, 'twins') && !s.x.twinsUsed) {
    s.x.twinsUsed = 1;
    const copy = copyTile(s, tile);
    st.hand.push(copy);
    emit(c, { e: 'mutation', id: 'twins', cell: cellAt(at) });
    emit(c, { e: 'draw', tiles: [cloneTile(copy)], hand: st.hand.map(cloneTile) });
  }
  if (mut(s, 'loner') && !s.x.lonerUsed && st.playsUsed > 1 && !neighbours(at).some((n) => st.board[n])) {
    s.x.lonerUsed = 1;
    st.plays++;
    emit(c, { e: 'mutation', id: 'loner', cell: cellAt(at) });
    emit(c, { e: 'refund', plays: 1, why: 'loner' });
  }

  resolve(c, [activation(tile, playBase(s, st.playsUsed))], playFactor(s, st.playsUsed));
  st.bestPlay = Math.max(st.bestPlay, st.score - before);
  chargeUp(c);
  checkBonus(c, { touched });
  if (won(c)) return;
  tickFoam(c);
  drawHand(c);
  tickCleaner(c);
  settleTurn(c);
}

export function rotate(c: Ctx, hand: number): void {
  const st = requirePlaying(c.s);
  if (!st.hand[hand]) illegal('No such tile in hand.');
  if (st.cleaner?.id === 'tumbles') illegal('Tumbles has jammed the dial. No turning today.');
  st.hand[hand] = rotateTile(st.hand[hand], true);
  emit(c, { e: 'rotateHand', hand, tile: cloneTile(st.hand[hand]) });
}

export function pop(c: Ctx, at: PipPos): void {
  const { s } = c;
  const st = requirePlaying(s);
  if (!Number.isInteger(at.gx) || !Number.isInteger(at.gy) || at.gx < 0 || at.gy < 0 || at.gx >= SIDE || at.gy >= SIDE) illegal('Nothing to pop there.');
  if (st.pops <= 0 && !st.freePop) illegal('Out of pops.');
  const f = popFacts(s, at);
  if (!f) illegal('Nothing to pop there.');
  const { group, mult, tier, tierMult, points } = f;

  if (st.freePop) st.freePop = false;
  else st.pops--;
  st.popsUsed++;
  s.stats.pops++;
  s.x.popStreak++;
  s.x.stageZings = Math.max(s.x.stageZings, group.zings);
  addScore(c, points);
  st.biggestPop = Math.max(st.biggestPop, points);
  st.biggestGoo = Math.max(st.biggestGoo, group.size);
  const cells = groupCells(group);
  for (const p of group.pips) {
    const t = st.board[pipCell(p)]!, i = pipIndex(p);
    t.pips[i] = 0;
    t.lit = t.lit.filter((l) => l !== i);
  }
  emit(c, { e: 'pop', group, mult, tier, tierMult, points, total: st.score });
  hurtCleaner(c);
  countPips(c, group, false);
  const golden = group.pips.filter((p) => p.pip === 4).length;
  if (golden) addCrumbs(c, golden, 'crumb', at);

  if (mut(s, 'splitter')) {
    emit(c, { e: 'mutation', id: 'splitter' });
    for (const p of shuffle(s, group.pips.slice()).slice(0, M.splitterPips)) setPip(c, { gx: p.gx, gy: p.gy }, 1, 'splitter');
  }
  const clean = adjacentTiles(s, cells).filter((t) => !pipCount(t)).map((t) => st.board.indexOf(t));
  if (clean.length) emit(c, { e: 'tileGone', cells: removeAt(s, clean), why: 'pop' });

  if (f.slick) {
    st.slick += f.slick;
    emit(c, { e: 'slick', slick: st.slick });
  }
  if (mut(s, 'perpetual') && group.size >= M.perpetualSize && s.x.perpetual < M.perpetualTimes) {
    s.x.perpetual++;
    st.pops++;
    emit(c, { e: 'mutation', id: 'perpetual' });
    emit(c, { e: 'refund', pops: 1, why: 'perpetual' });
  }
  if (mut(s, 'goldengoo') && group.size >= M.goldengooSize) {
    emit(c, { e: 'mutation', id: 'goldengoo' });
    addCrumbs(c, Math.floor(group.size / M.goldengooPer), 'goldengoo', at);
  }
  if (mut(s, 'aftershock')) {
    const near = adjacentTiles(s, cells);
    if (near.length) emit(c, { e: 'mutation', id: 'aftershock' });
    resolve(c, near.map((t) => activation(t, 1)));
  }
  chargeUp(c);
  checkBonus(c, { popped: group.size });
  if (won(c)) return;
  settleTurn(c);
}

export function toss(c: Ctx): void {
  const { s } = c;
  const st = requirePlaying(s);
  if (st.tosses <= 0) illegal('No tosses left.');
  if (st.plays <= 0) illegal('No plays left to use new tiles.');
  st.tosses--;
  const gone = st.hand.splice(0);
  emit(c, { e: 'handGone', uids: gone.map((t) => t.uid), why: 'toss' });
  drawHand(c); // before the old tiles hit the discard, so they cannot bounce straight back
  for (const t of gone) toDiscard(s, t);
  settleTurn(c);
}

export function ability(c: Ctx, target: AbilityTarget): void {
  requirePlaying(c.s);
  const queue = runAbility(c, target);
  resolve(c, queue);
  c.charge = 0;
  checkBonus(c, {});
  if (won(c)) return;
  settleTurn(c);
}

export function giveUp(c: Ctx): void {
  const st = requirePlaying(c.s);
  if (st.mode === 'daily') { endDaily(c); return; }
  failStage(c, !canPlay(st)); // out of plays it is an ordinary failure, second chance included; earlier it ends the run
}
function failStage(c: Ctx, mayRevive: boolean): void {
  const canRevive = mayRevive && !c.s.x.revived;
  c.s.stage.status = 'failed';
  emit(c, { e: 'failed', canRevive });
  if (!canRevive) endRun(c);
}

export function revive(c: Ctx): void {
  const { s } = c;
  const st = s.stage;
  if (s.phase.t !== 'stage' || st.status !== 'failed' || s.x.revived) illegal('Nothing to revive.');
  s.x.revived = 1;
  st.revived = true;
  st.status = 'playing';
  st.plays += REVIVE.plays;
  st.pops += REVIVE.pops;
  emit(c, { e: 'revived' });
  if (!freeCells(st).length && !hasGoo(st)) emit(c, { e: 'tileGone', cells: removeAt(s, st.board.map((_, i) => i)), why: 'pop' });
  settleTurn(c);
}

/** End of every action that leaves the stage running: keep marks valid, publish counts, maybe end the stage. */
function settleTurn(c: Ctx): void {
  const { s } = c;
  const st = s.stage;
  refreshIntent(c);
  emitCounts(c);
  if (canPlay(st) || canPop(st) || abilityCouldHelp(s)) return;
  if (st.mode === 'daily') { endDaily(c); return; }
  failStage(c, true);
}

function endDaily(c: Ctx): void {
  const st = c.s.stage;
  st.status = 'cleared';
  recordStage(c.s);
  emit(c, { e: 'cleared', flooded: false, unusedPlays: st.plays, crumbs: 0 });
  c.s.phase = { t: 'over', won: true };
  emit(c, { e: 'phase', phase: { t: 'over', won: true } });
}

function recordStage(s: RunState): void {
  const st = s.stage;
  s.stats.biggestGoo = Math.max(s.stats.biggestGoo, st.biggestGoo);
  s.stats.biggestPop = Math.max(s.stats.biggestPop, st.biggestPop);
  s.stats.bestPlay = Math.max(s.stats.bestPlay, st.bestPlay);
}

/** Close the run. Dying in endless still counts as a won run. */
export function endRun(c: Ctx): void {
  const { s } = c;
  recordStage(s);
  s.phase = { t: 'over', won: s.x.beaten === 1 };
  emit(c, { e: 'phase', phase: { ...s.phase } });
}

/** Target reached? Then pay out; the run flow takes over from status 'cleared'. */
function won(c: Ctx): boolean {
  const { s } = c;
  const st = s.stage;
  if (st.mode === 'daily' || st.score < st.target) return false;
  st.status = 'cleared';
  checkBonus(c, {}, true);
  recordStage(s);
  s.stats.stagesCleared++;
  if (st.mode === 'boss') s.stats.bossesBeaten++;
  const flooded = st.score >= st.target * 2;
  const crumbs = CRUMBS.clear + (st.mode === 'boss' ? CRUMBS.boss : 0) + (flooded ? CRUMBS.flooded : 0)
    + (s.grime >= 2 ? 0 : Math.min(CRUMBS.unusedCap, st.plays * CRUMBS.perUnusedPlay)) + mut(s, 'snackdrawer') * M.snackdrawer;
  emitCounts(c);
  emit(c, { e: 'cleared', flooded, unusedPlays: st.plays, crumbs });
  addCrumbs(c, crumbs, 'cleared');
  return true;
}
