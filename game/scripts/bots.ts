/** Three players of different skill, used to tune src/engine/balance.ts. */
import type { AbilityTarget, Action, Cell, Dir, MutationId, PipPos, RunState, Tile } from '../src/contract/types';
import { engine } from '../src/engine/index';
import { cellAt, neighbours } from '../src/engine/grid';
import { previewTile } from '../src/engine/preview';
import { int, pick, rand, type HasRng } from '../src/engine/rng';
import { fuseTiles, isSpecial, pipCount, rotateTimes } from '../src/engine/tiles';

export type Skill = 'beginner' | 'casual' | 'good';
/** 'smart' primes the floor early, then grows one giant; 'mid' primes the floor at 10+ whatever the clock says; 'end' saves every pop for the last play. */
export type PopStyle = 'smart' | 'mid' | 'end';
export interface Bot { skill: Skill; pops: PopStyle; rng: HasRng }

interface Option { hand: number; turns: number; cell: Cell; points: number; size: number }

function placements(s: RunState, turning: boolean): Option[] {
  const st = s.stage;
  const free = st.board.flatMap((t, i) => (t ? [] : [i]));
  const near = free.filter((i) => neighbours(i).some((n) => st.board[n]));
  const cells = near.length ? near : free.includes(12) ? [12] : free;
  const out: Option[] = [];
  st.hand.forEach((tile, hand) => {
    for (let turns = 0; turns < (turning && st.cleaner?.id !== 'tumbles' ? 4 : 1); turns++) {
      const turned = rotateTimes(tile, turns);
      for (const i of cells) out.push({ hand, turns, cell: cellAt(i), points: -1, size: -1, tile: turned } as Option & { tile: Tile });
    }
  });
  return out;
}
const rate = (s: RunState, o: Option): Option => {
  const p = previewTile(s, (o as Option & { tile: Tile }).tile, o.cell);
  o.points = p.points;
  o.size = p.size;
  return o;
};
const sample = <T>(r: HasRng, a: T[], n: number): T[] => {
  if (a.length <= n) return a;
  for (let i = 0; i < n; i++) {
    const j = i + int(r, a.length - i);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, n);
};
const best = <T>(a: T[], f: (t: T) => number): T => a.reduce((m, t) => (f(t) > f(m) ? t : m));

/** What the goo on the board would be worth if popped, best first, limited by pops left. */
function banked(s: RunState): number {
  const pops = s.stage.pops + (s.stage.freePop ? 1 : 0);
  return engine.groups(s).map((g) => engine.previewPop(s, g.pips[0])!.points).sort((a, b) => b - a).slice(0, pops).reduce((a, b) => a + b, 0);
}
const worth = (s: RunState): number => (s.stage.status === 'cleared' ? 1e9 : s.stage.score + banked(s) * 0.75 + s.stage.plays * s.stage.target * 0.05);

function bestPop(s: RunState): { at: PipPos; points: number; size: number } | null {
  if (!s.stage.pops && !s.stage.freePop) return null;
  const all = engine.groups(s).map((g) => ({ at: g.pips[0], points: engine.previewPop(s, g.pips[0])!.points, size: g.size }));
  return all.length ? best(all, (p) => p.points) : null;
}

function abilityTargets(s: RunState, r: HasRng, n: number): AbilityTarget[] {
  const l = engine.legalTargets(s);
  switch (engine.companions[s.ability.companion].target) {
    case 'none': return [{}];
    case 'hand': return l.hand.map((handIndex) => ({ handIndex }));
    case 'cell': return sample(r, l.cells.map((cell) => ({ cell })), n);
    case 'cellDir': return sample(r, l.cells.flatMap((cell) => ([0, 1, 2, 3] as Dir[]).map((dir) => ({ cell, dir }))), n);
    case 'twoCells': return sample(r, l.cells.flatMap((cell, i) => l.cells.slice(i + 1).map((cell2) => ({ cell, cell2 }))), n);
    default: return sample(r, l.pips.map((pip) => ({ pip })), n);
  }
}
function useAbility(s: RunState, b: Bot): Action | null {
  if (!s.ability.ready || (s.ability.companion === 'boomer' && s.stage.freePop)) return null;
  const late = s.stage.plays <= 2;
  if ((s.ability.companion === 'gulp' || s.ability.companion === 'nib' || s.ability.companion === 'boomer') && !late && s.stage.plays > 3) return null;
  const targets = abilityTargets(s, b.rng, b.skill === 'good' ? 24 : 4);
  if (!targets.length) return null;
  const score = (t: AbilityTarget) => {
    const r = engine.apply(s, { t: 'ability', target: t });
    return r.error ? -1e9 : worth(r.state);
  };
  const t = best(targets, score);
  return { t: 'ability', target: t };
}

/** The good bot primes the floor once, while there is still time to grow. */
const PRIME_BY = 7;
export function stageMove(s: RunState, b: Bot): Action[] {
  const st = s.stage, { skill, rng } = b;
  const canPlace = st.plays > 0 && st.board.some((t) => !t);
  const p = bestPop(s);
  if (p && skill !== 'beginner' && st.mode !== 'daily' && st.score + p.points >= st.target) return [{ t: 'pop', at: p.at }];
  if (skill !== 'beginner' || rand(rng) < 0.3) {
    const a = useAbility(s, b);
    if (a) return [a];
  }
  if (!canPlace) {
    if (p) return [{ t: 'pop', at: p.at }];
    if (s.ability.ready) {
      const t = abilityTargets(s, rng, 1)[0];
      if (t) return [{ t: 'ability', target: t }];
    }
    return [{ t: 'giveUp' }];
  }
  if (skill === 'beginner') {
    if (p && rand(rng) < 0.12) return [{ t: 'pop', at: p.at }];
    const o = best(sample(rng, placements(s, false), 3).map((x) => rate(s, x)), (x) => x.points);
    return [{ t: 'place', hand: o.hand, cell: o.cell }];
  }
  const room = st.board.filter((t) => !t).length;
  if (skill === 'casual') {
    const o = best(sample(rng, placements(s, true), 40).map((x) => rate(s, x)), (x) => x.points);
    return go(o);
  }
  if (p && b.pops !== 'end') {
    const spare = st.pops > 1 || st.freePop;
    if (b.pops === 'mid' ? spare && p.size >= 10 : spare && p.size >= 10 && !st.popsUsed && st.plays >= PRIME_BY) return [{ t: 'pop', at: p.at }];
  }
  if (p && room <= 1) return [{ t: 'pop', at: p.at }];
  const ranked = placements(s, true).map((x) => rate(s, x)).sort((x, y) => y.points - x.points);
  const picks = [...ranked.slice(0, 7), ...sample(rng, ranked.filter((o) => isSpecial(st.hand[o.hand])), 6)];
  const o = best(picks, (x) => worth(go(x).reduce((n, a) => engine.apply(n, a).state, s)));
  return go(o);
}
const go = (o: Option): Action[] => [...Array.from({ length: o.turns }, (): Action => ({ t: 'rotate', hand: o.hand })), { t: 'place', hand: o.hand, cell: o.cell }];

const tileValue = (t: Tile): number =>
  pipCount(t) + t.pips.filter((p) => p === 2).length * 3 + (t.pips.includes(4) ? 0.5 : 0) + (isSpecial(t) ? 2.5 + t.dirs.length * 1.6 + (t.kind === 'spark' || t.kind === 'spill' ? 1 : 0) : 0);
const RANK = { common: 1, uncommon: 2, rare: 3, legendary: 4 };
const AVOID: MutationId[] = ['lefthandpath', 'danger', 'fizzician', 'stretchy', 'choosy'];
const mutationValue = (id: MutationId): number => RANK[engine.mutations[id].rarity] - (AVOID.includes(id) ? 2 : 0) + (id === 'thickskin' || id === 'extrapop' || id === 'onemore' ? 0.6 : 0);

export function menuMove(s: RunState, b: Bot): Action {
  const p = s.phase, good = b.skill === 'good', r = b.rng;
  switch (p.t) {
    case 'draft': return { t: 'draftPick', index: good ? p.options.indexOf(best(p.options, tileValue)) : b.skill === 'casual' ? p.options.indexOf(best(p.options, (t) => pipCount(t) + rand(r) * 6)) : int(r, p.options.length) };
    case 'mutation': return { t: 'mutationPick', index: good ? p.options.indexOf(best(p.options, mutationValue)) : int(r, p.options.length) };
    case 'doors': {
      const rank = { shop: s.crumbs >= 8 ? 5 : 1, nest: 4, lab: 3, event: 3, grimy: s.stage.score > s.stage.target * 1.3 ? 4.5 : 0 };
      return { t: 'door', index: good ? p.doors.indexOf(best(p.doors, (d) => rank[d])) : int(r, p.doors.length) };
    }
    case 'shop': {
      const can = p.items.filter((i) => !i.sold && i.type !== 'reroll' && i.price <= s.crumbs && (i.type !== 'remove' || s.deck.length > 9));
      if (!can.length || (!good && rand(r) < 0.3)) return { t: 'shopLeave' };
      const value = (i: (typeof can)[number]) => (i.mutation ? 10 * mutationValue(i.mutation) : i.tile ? tileValue(i.tile) : 9);
      const item = good ? best(can, value) : pick(r, can);
      return { t: 'shopBuy', id: item.id, deckUid: best(s.deck, (t) => -tileValue(t)).uid };
    }
    case 'lab': {
      const sorted = s.deck.slice().sort((x, y) => tileValue(x) - tileValue(y));
      const plain = sorted.filter((t) => !isSpecial(t) && t.pips.includes(1));
      if (good && s.deck.length > 8) {
        const pairs = sorted.slice(0, 6).flatMap((x, i) => sorted.slice(i + 1, 7).map((y) => ({ x, y, v: tileValue(fuseTiles(x, y)) - Math.max(tileValue(x), tileValue(y)) })));
        const top = best(pairs, (q) => q.v);
        return { t: 'labFuse', a: top.x.uid, b: top.y.uid };
      }
      if (!plain.length) return { t: 'labSkip' };
      const t = pick(r, plain);
      return { t: 'labZing', uid: t.uid, pip: t.pips.indexOf(1) };
    }
    case 'event': {
      const open = p.event.options.filter((o) => !o.disabled);
      return p.event.result || !open.length ? { t: 'eventLeave' } : { t: 'eventChoose', id: pick(r, open).id };
    }
    default: return { t: 'finish' };
  }
}

export interface RunResult { state: RunState; stages: number; won: boolean; plays: number; popPoints: number }

/** `onStage` sees every stage as it ends. */
export function playRun(start: RunState, bot: Bot, stopAfterStage = false, onStage?: (s: RunState) => void): RunResult {
  let s = start, popPoints = 0;
  for (let guard = 0; guard < 5000 && s.phase.t !== 'over' && s.phase.t !== 'won'; guard++) {
    const moves = s.phase.t === 'stage' ? (s.stage.status === 'failed' ? [{ t: 'finish' } as Action] : stageMove(s, bot)) : [menuMove(s, bot)];
    for (const a of moves) {
      const r = engine.apply(s, a);
      if (r.error) throw new Error(`${bot.skill} ${JSON.stringify(a)}: ${r.error}`);
      for (const e of r.events) if (e.e === 'pop') popPoints += e.points;
      if (onStage && s.phase.t === 'stage' && s.stage.status === 'playing' && r.state.stage.status !== 'playing') onStage(r.state);
      s = r.state;
    }
    if (stopAfterStage && s.stage.status !== 'playing') break;
  }
  return { state: s, stages: s.stats.stagesCleared, won: s.phase.t === 'won', plays: s.stats.plays, popPoints };
}
