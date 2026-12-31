/** Shared by the engine tests: a view-like mirror fed only by events, a random player, and board builders. */
import type { Action, Cell, Dir, GameEvent, MutationId, Pip, PipPos, RunConfig, RunState, Tile, TileKind } from '../contract/types';
import { cellIndex, pipCell, pipIndex, pipPos } from './grid';
import { engine } from './index';
import { chance, int, pick, type HasRng } from './rng';
import { cloneTile } from './tiles';

export interface Mirror { board: (Tile | null)[]; foam: boolean[]; hand: Tile[]; plays: number; pops: number; tosses: number; score: number; crumbs: number; charge: number; ready: boolean; intent: unknown; bonus: unknown; phase: string }

export function mirrorOf(s: RunState): Mirror {
  const st = s.stage;
  return structuredClone({
    board: st.board, foam: st.foam.map((f) => f > 0), hand: st.hand, plays: st.plays, pops: st.pops, tosses: st.tosses, score: st.score, crumbs: s.crumbs,
    charge: s.ability.charge, ready: s.ability.ready, intent: st.cleaner?.intent ?? null, bonus: st.bonus, phase: s.phase.t,
  });
}

/** Replay a log the way a view would. Throws when an event does not fit what the view is showing. */
export function replay(m: Mirror, events: GameEvent[]): Mirror {
  const at = (c: Cell): Tile => {
    const t = m.board[cellIndex(c)];
    if (!t) throw new Error(`no tile at ${c.cx},${c.cy}`);
    return t;
  };
  const wipe = (p: PipPos, pip: Pip) => {
    const t = m.board[pipCell(p)];
    if (!t) throw new Error(`no tile under pip ${p.gx},${p.gy}`);
    t.pips[pipIndex(p)] = pip;
    t.lit = t.lit.filter((l) => l !== pipIndex(p));
  };
  for (const e of structuredClone(events)) {
    switch (e.e) {
      case 'rotateHand': m.hand[e.hand] = e.tile; break;
      case 'place':
        if (m.board[cellIndex(e.cell)]) throw new Error('placed on a tile');
        m.hand.splice(e.hand, 1);
        m.board[cellIndex(e.cell)] = e.tile;
        m.plays = e.plays;
        break;
      case 'activate': at(e.cell); break;
      case 'score': case 'pop':
        m.score += e.points;
        if (m.score !== e.total) throw new Error('score drifted');
        for (const p of e.group.pips) if (at({ cx: Math.floor(p.gx / 3), cy: Math.floor(p.gy / 3) }).pips[pipIndex(p)] !== p.pip) throw new Error('group shows a pip the view does not have');
        if (e.e === 'pop') e.group.pips.forEach((p) => wipe(p, 0));
        break;
      case 'lit': m.board[pipCell(e.at)]!.lit.push(pipIndex(e.at)); break;
      case 'blow':
        at(e.cell);
        m.board[cellIndex(e.cell)] = null;
        m.score = e.total;
        break;
      case 'pipSet': wipe(e.at, e.pip); break;
      case 'pipsGone': e.pips.forEach((p) => wipe(p, 0)); break;
      case 'spin': at(e.cell); m.board[cellIndex(e.cell)] = e.tile; break;
      case 'move': {
        const tiles = e.moves.map((v) => at(v.from));
        for (const v of e.moves) m.board[cellIndex(v.from)] = null;
        e.moves.forEach((v, i) => {
          if (!v.to) return;
          if (m.board[cellIndex(v.to)]) throw new Error('moved onto a tile');
          m.board[cellIndex(v.to)] = tiles[i];
        });
        break;
      }
      case 'swap': [m.board[cellIndex(e.a)], m.board[cellIndex(e.b)]] = [at(e.b), at(e.a)]; break;
      case 'tileAdd':
        if (m.board[cellIndex(e.cell)]) throw new Error('added onto a tile');
        m.board[cellIndex(e.cell)] = e.tile;
        break;
      case 'tileGone': for (const c of e.cells) m.board[cellIndex(c)] = null; break;
      case 'refund': m.plays += e.plays ?? 0; m.pops += e.pops ?? 0; m.tosses += e.tosses ?? 0; break;
      case 'crumbs': m.crumbs = e.total; break;
      case 'charge': m.charge = e.charge; m.ready = e.ready; break;
      case 'draw': m.hand = e.hand; break;
      case 'handGone': m.hand = m.hand.filter((t) => !e.uids.includes(t.uid)); break;
      case 'counts': m.plays = e.plays; m.pops = e.pops; m.tosses = e.tosses; break;
      case 'cleanerIntent': m.intent = e.intent; break;
      case 'foam': for (const c of e.cells) m.foam[cellIndex(c)] = e.on; break;
      case 'bonus': m.bonus = e.goal; break;
      case 'phase':
        m.phase = e.phase.t;
        if (e.phase.t === 'stage') Object.assign(m, { board: Array(25).fill(null), foam: Array(25).fill(false), hand: [], score: 0, intent: null, bonus: null });
        break;
    }
  }
  const sorted = (t: Tile | null) => t && t.lit.sort((a, b) => a - b);
  m.board.forEach(sorted);
  return m;
}
/** The parts of a mirror that must match; lit order is not visible. */
export function visible(m: Mirror): Mirror {
  const c = structuredClone(m);
  c.board.forEach((t) => t?.lit.sort((a, b) => a - b));
  return c;
}

export const config = (seed: string, over: Partial<RunConfig> = {}): RunConfig => ({ mode: 'run', seed, companion: 'blip', companionLevel: 1, grime: 0, ...over });
export const newRun = (seed = 'test', over: Partial<RunConfig> = {}): RunState => engine.newRun(config(seed, over)).state;

/** Apply or throw. */
export function act(s: RunState, a: Action): { state: RunState; events: GameEvent[] } {
  const r = engine.apply(s, a);
  if (r.error) throw new Error(`${a.t}: ${r.error}`);
  return r;
}

/** Every kind of thing a player could do now, one random sample per kind; never includes giveUp. */
export function options(s: RunState, r: HasRng): Action[] {
  const st = s.stage, p = s.phase;
  switch (p.t) {
    case 'stage': {
      if (st.status === 'failed') return [{ t: 'finish' }, { t: 'revive' }];
      const out: Action[] = [];
      const free = st.board.flatMap((t, i) => (t ? [] : [i]));
      if (st.plays > 0 && free.length && st.hand.length) {
        const near = free.filter((i) => [i - 5, i + 5, i % 5 ? i - 1 : -1, i % 5 < 4 ? i + 1 : -1].some((n) => st.board[n]));
        const i = pick(r, near.length && chance(r, 0.85) ? near : free);
        out.push({ t: 'place', hand: int(r, st.hand.length), cell: { cx: i % 5, cy: Math.floor(i / 5) } });
      }
      if (st.hand.length && st.cleaner?.id !== 'tumbles') out.push({ t: 'rotate', hand: int(r, st.hand.length) });
      const groups = engine.groups(s);
      if (groups.length && (st.pops > 0 || st.freePop)) out.push({ t: 'pop', at: pick(r, groups).pips[0] });
      if (st.tosses > 0 && st.plays > 0) out.push({ t: 'toss' });
      if (s.ability.ready) {
        const l = engine.legalTargets(s), mode = engine.companions[s.ability.companion].target;
        if (mode === 'none' && !(s.ability.companion === 'boomer' && st.freePop)) out.push({ t: 'ability', target: {} });
        if (l.hand.length) out.push({ t: 'ability', target: { handIndex: pick(r, l.hand) } });
        if (l.pips.length) out.push({ t: 'ability', target: { pip: pick(r, l.pips) } });
        if (l.cells.length && mode === 'twoCells') {
          const a = int(r, l.cells.length);
          out.push({ t: 'ability', target: { cell: l.cells[a], cell2: l.cells[(a + 1 + int(r, l.cells.length - 1)) % l.cells.length] } });
        } else if (l.cells.length) out.push({ t: 'ability', target: { cell: pick(r, l.cells), dir: int(r, 4) as Dir } });
      }
      return out;
    }
    case 'draft': return [{ t: 'draftPick', index: int(r, p.options.length) }, { t: 'draftSkip' }];
    case 'mutation': return [{ t: 'mutationPick', index: int(r, p.options.length) }];
    case 'doors': return [{ t: 'door', index: int(r, p.doors.length) }];
    case 'shop': {
      const can = p.items.filter((i) => !i.sold && i.price <= s.crumbs && (i.type !== 'remove' || s.deck.length > 6));
      return [{ t: 'shopLeave' }, ...can.map((i): Action => ({ t: 'shopBuy', id: i.id, deckUid: pick(r, s.deck).uid }))];
    }
    case 'lab': {
      const [a, b] = [pick(r, s.deck), pick(r, s.deck)];
      const gap = a.pips.indexOf(0), goo = a.pips.indexOf(1);
      const out: Action[] = [{ t: 'labSkip' }];
      if (a !== b && s.deck.length > 6) out.push({ t: 'labFuse', a: a.uid, b: b.uid });
      if (gap >= 0) out.push({ t: 'labDab', uid: a.uid, pip: gap });
      if (goo >= 0) out.push({ t: 'labZing', uid: a.uid, pip: goo });
      return out;
    }
    case 'event': return p.event.result ? [{ t: 'eventLeave' }] : p.event.options.filter((o) => !o.disabled).map((o): Action => ({ t: 'eventChoose', id: o.id }));
    case 'won': return [{ t: 'endless' }];
    case 'over': return [];
  }
}

// ---- hand-made situations ----------------------------------------------------------------------------------

let uid = 9000;
/** "XX. .*. ..." style: '.' none, 'X' goo, '*' Zing, 'o' Fizz, 'c' Crumb. */
export function tile(art: string, kind: TileKind = 'plain', dirs: Dir[] = []): Tile {
  const pips = [...art.replace(/\s/g, '')].map((ch) => '.X*oc'.indexOf(ch) as Pip);
  if (pips.length !== 9 || pips.some((p) => p < 0)) throw new Error(`bad tile art: ${art}`);
  return { uid: uid++, pips, lit: [], kind, dirs };
}
export const FULL = 'XXX XXX XXX';

/** A quiet stage with an unreachable target, the given tiles at "cx,cy", and the given hand. */
export function scene(o: { board?: Record<string, Tile>; hand?: Tile[]; mutations?: (MutationId | [MutationId, number])[]; run?: Partial<RunConfig> } = {}): RunState {
  const s = newRun('scene', o.run);
  s.stage.target = 1e9;
  s.stage.bonus = null;
  s.stage.board = Array(25).fill(null);
  s.mutations = (o.mutations ?? []).map((m) => (Array.isArray(m) ? { id: m[0], n: m[1] } : { id: m, n: 1 }));
  for (const [key, t] of Object.entries(o.board ?? {})) {
    const [cx, cy] = key.split(',').map(Number);
    s.stage.board[cellIndex({ cx, cy })] = { ...cloneTile(t), uid: uid++ };
  }
  if (o.hand) s.stage.hand = o.hand.map((t) => ({ ...cloneTile(t), uid: uid++ }));
  return s;
}
export const at = (s: RunState, cx: number, cy: number): Tile | null => s.stage.board[cellIndex({ cx, cy })];
export const pip = (cx: number, cy: number, i: number): PipPos => pipPos(cellIndex({ cx, cy }), i);
export const find = <K extends GameEvent['e']>(events: GameEvent[], e: K): Extract<GameEvent, { e: K }>[] => events.filter((x): x is Extract<GameEvent, { e: K }> => x.e === e);
