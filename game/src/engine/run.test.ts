import { describe, expect, it } from 'vitest';
import { FIRST_DAILY } from '../contract/brand';
import type { Action, DoorKind, MutationId, RunEvent, RunPhase, RunState, TileKind } from '../contract/types';
import { BOSS_TARGET, CRUMBS, GRIME, GRIME_RULES, HAND_SIZE, MIN_DECK, RARITY_WEIGHTS, RUN_STAGES, TARGETS } from './balance';
import { dailyNumber } from './daily';
import { engine, TUTORIAL_CELLS } from './index';
import { chooseMishap, MISHAP_IDS, mishapView } from './mishaps';
import { hashSeed, pick } from './rng';
import { act, config, find, newRun, options, pip } from './testkit';
import { pipCount } from './tiles';

const clear = (s: RunState): RunState => {
  s.stage.target = 1;
  const cell = s.stage.board.findIndex((t) => !t);
  let n = act(s, { t: 'place', hand: 0, cell: { cx: cell % 5, cy: Math.floor(cell / 5) } }).state;
  if (n.stage.status === 'playing') n = act(n, { t: 'pop', at: engine.groups(n)[0].pips[0] }).state;
  return n;
};
/** Jump straight to a door of the given kind. */
function behind(kind: DoorKind, seed = 'doors', crumbs = 0): { state: RunState; phase: RunPhase } {
  const s = act(clear(newRun(seed)), { t: 'draftSkip' }).state;
  s.phase = { t: 'doors', doors: [kind] };
  s.crumbs = crumbs;
  const { state } = act(s, { t: 'door', index: 0 });
  return { state, phase: state.phase };
}

describe('determinism', () => {
  const trace = (seed: string, mode: 'run' | 'daily' | 'dare', save: boolean) => {
    const r = { rng: hashSeed('player') };
    let s = engine.newRun(config(seed, { mode })).state;
    const log: unknown[] = [];
    for (let i = 0; i < 250 && s.phase.t !== 'over'; i++) {
      s.stage.target = Math.min(s.stage.target, 150);
      const all = options(s, r);
      const step = act(s, all[0].t === 'finish' ? all[0] : pick(r, all));
      log.push(step.events);
      s = save ? JSON.parse(JSON.stringify(step.state)) : step.state;
    }
    return JSON.stringify([log, s]);
  };
  it('same seed and actions, same everything, even through JSON', () => {
    for (const mode of ['run', 'daily', 'dare'] as const) expect(trace('x', mode, true)).toBe(trace('x', mode, false));
    expect(trace('x', 'run', false)).not.toBe(trace('y', 'run', false));
  });
  it('daily, practice and dare give everybody the same board, whatever they own', () => {
    const strip = (s: RunState) => JSON.stringify({ ...s, mode: 0, x: { ...s.x, unlockedA: 0, unlockedB: 0 } });
    const a = engine.newRun(config('2027-03-04', { mode: 'daily', companion: 'boomer', companionLevel: 5, grime: 7, unlocked: { mutations: ['topdog'] } })).state;
    const b = engine.newRun(config('2027-03-04', { mode: 'practice' })).state;
    const c = engine.newRun(config('2027-03-04', { mode: 'dare', companion: 'mimi' })).state;
    expect(strip(a)).toBe(strip(b));
    expect(strip(b)).toBe(strip(c));
    expect(a.stage).toMatchObject({ mode: 'daily', plays: 14, pops: expect.any(Number), target: 0, cleaner: null, bonus: null });
    expect(a.mutations.length).toBe(2);
  });
  it('ends the daily with a score, not a failure', () => {
    const s = newRun('2027-01-01', { mode: 'daily' });
    const r = act(act(s, { t: 'place', hand: 0, cell: { cx: 2, cy: 2 } }).state, { t: 'giveUp' });
    expect(r.state.phase).toEqual({ t: 'over', won: true });
    expect(find(r.events, 'failed')).toHaveLength(0);
  });
  it('numbers days from the local date', () => {
    const d = new Date(2027, 0, 3, 23, 59);
    expect([engine.dailySeed(d), dailyNumber(d)]).toEqual(['2027-01-03', 4]);
    expect([new Date(2026, 11, 31), new Date(2026, 11, 31, 23, 59), new Date(2027, 0, 1), new Date(2027, 11, 31)].map(dailyNumber)).toEqual([1, 1, 2, 366]);
    expect(engine.dailySeed(new Date(2026, 11, 31))).toBe(FIRST_DAILY);
  });
  it('never deals a Daily a mutation its deck cannot use', () => {
    const kinds: Partial<Record<MutationId, TileKind[]>> = { roller: ['spinR', 'spinL'], oneeighty: ['spinR', 'spinL'], pusher: ['shove'], force: ['shove'], puller: ['slurp'], vacuum: ['slurp'] };
    const seen = new Set<string>();
    for (let i = 0; i < 366 * 3; i++) {
      const day = engine.dailySeed(new Date(2026, 11, 31 + i));
      const { deck, mutations } = newRun(day, { mode: 'daily' });
      expect(deck).toHaveLength(15);
      for (const { id } of mutations) {
        seen.add(id);
        if (kinds[id]) expect(deck.some((t) => kinds[id]!.includes(t.kind)), `${day} ${id}`).toBe(true);
        if (['detonator', 'regrowth', 'fusewarm', 'defuse'].includes(id)) expect(deck.filter((t) => t.pips.includes(3)).length, `${day} ${id}`).toBeGreaterThanOrEqual(2);
      }
    }
    expect(seen.size).toBeGreaterThan(25);
  });
});

describe('a run', () => {
  it('goes stage, draft, doors; bosses pay a mutation; the Inspector ends it; endless carries on', () => {
    const r = { rng: 3 };
    let s = newRun('whole');
    const seen: string[] = [];
    while (s.stage.index < RUN_STAGES + 5) {
      if (s.phase.t === 'stage') {
        const i = s.stage.index;
        expect(s.stage.mode).toBe(i % 4 === 3 ? 'boss' : 'stage');
        expect(s.stage.world).toBe(Math.floor(i / 4) % 5);
        if (i === RUN_STAGES - 1) expect(s.stage.cleaner!.id).toBe('inspector');
        if (i % 4 === 3) expect(s.stage.bonus).toBeNull();
        s = clear(s);
        seen.push(s.phase.t);
        if (i === RUN_STAGES - 1) expect(s.phase.t).toBe('won');
        else if (i % 4 === 3) expect(act(s, { t: 'draftSkip' }).state.phase).toMatchObject({ t: 'mutation', source: 'boss', options: { length: 3 } });
      } else s = act(s, pick(r, options(s, r))).state;
    }
    expect(seen.filter((t) => t === 'won')).toHaveLength(1);
    expect(act(s, { t: 'giveUp' }).state.phase).toEqual({ t: 'over', won: true });
  });
  it('drafts into the deck, or pays to skip', () => {
    const s = clear(newRun('draft'));
    expect(act(s, { t: 'draftPick', index: 1 }).state.deck).toHaveLength(13);
    expect(act(s, { t: 'draftSkip' }).state.crumbs).toBe(s.crumbs + CRUMBS.draftSkip);
    expect(engine.apply(s, { t: 'draftPick', index: 9 }).error).toBeTruthy();
  });
  it('has rising targets, and grime and Non-Stick move them', () => {
    for (let i = 1; i < 30; i++) expect(engine.stageTarget(i, 0, 0)).toBeGreaterThan(engine.stageTarget(i - 1, 0, 0));
    expect(engine.stageTarget(0, 0, 0)).toBe(TARGETS[0]);
    expect(engine.stageTarget(7, 10, 0)).toBeGreaterThan(engine.stageTarget(7, 0, 0) * 1.3);
    expect(engine.stageTarget(7, 0, 3)).toBeLessThan(engine.stageTarget(7, 0, 0) * 0.8);
  });
  it('sets a boss target that fits the boss', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 60; i++) {
      const s = newRun(`hp${i}`);
      s.stage.index = 6;
      s.phase = { t: 'lab' };
      const { stage } = act(s, { t: 'labSkip' }).state;
      seen.add(stage.cleaner!.id);
      expect(Math.abs(stage.target / (engine.stageTarget(7, 0, 0) * BOSS_TARGET[stage.cleaner!.id]) - 1)).toBeLessThan(0.02);
    }
    expect(seen.size).toBe(7);
  });
  it('respects unlocked mutations', () => {
    for (let i = 0; i < 20; i++) {
      const s = act(clear(newRun(`u${i}`, { unlocked: { mutations: ['topdog', 'lefty', 'megagoo'] } })), { t: 'draftSkip' }).state;
      s.phase = { t: 'doors', doors: ['nest'] };
      const p = act(s, { t: 'door', index: 0 }).state.phase;
      expect(p.t === 'mutation' && p.options.every((o) => ['topdog', 'lefty'].includes(o)) && p.options.length === 2).toBe(true);
    }
  });
  it('makes grime harder, rule by rule', () => {
    expect(GRIME_RULES).toHaveLength(10);
    const [clean, filthy] = [0, 10].map((grime) => newRun('g', { grime }));
    expect(filthy.stage.plays).toBe(clean.stage.plays - 1);
    expect(filthy.stage.tosses).toBe(clean.stage.tosses - 1);
    expect(filthy.deck).toHaveLength(12 + GRIME.duds5);
    let s = filthy;
    for (let i = 0; i < 2; i++) {
      s = act(clear(s), { t: 'draftSkip' }).state;
      s.phase = { t: 'lab' };
      s = act(s, { t: 'labSkip' }).state;
    }
    expect(s.stage.cleaner).toMatchObject({ mini: true });
    expect(clear(s).phase).toMatchObject({ t: 'draft', options: { length: 2 } });
  });
});

describe('doors', () => {
  it('grimy: a mini cleaner, a higher target, a mutation, then doors as usual', () => {
    const { state: s } = behind('grimy');
    expect(s.phase.t).toBe('stage');
    expect(s.stage.cleaner).toMatchObject({ mini: true });
    expect(s.stage.target / engine.stageTarget(1, 0, 0)).toBeCloseTo(1.25, 1);
    const m = act(clear(s), { t: 'draftSkip' }).state;
    expect(m.phase).toMatchObject({ t: 'mutation', source: 'grimy' });
    expect(act(m, { t: 'mutationPick', index: 0 }).state.phase.t).toBe('doors');
  });
  it('shop: sells tiles, mutations, a removal and rerolls', () => {
    const { state: s, phase } = behind('shop', 'shop', 99);
    if (phase.t !== 'shop') throw new Error('no shop');
    expect(phase.items.map((i) => i.type)).toEqual(['tile', 'tile', 'tile', 'mutation', 'mutation', 'remove', 'reroll']);
    const bought = act(s, { t: 'shopBuy', id: 'tile0' }).state;
    expect(bought.crumbs).toBe(99 - phase.items[0].price);
    expect(bought.deck).toHaveLength(13);
    expect(engine.apply(bought, { t: 'shopBuy', id: 'tile0' }).error).toBeTruthy();
    expect(act(s, { t: 'shopBuy', id: 'mutation0' }).state.mutations).toEqual([{ id: phase.items[3].mutation, n: 1 }]);
    expect(act(s, { t: 'shopBuy', id: 'remove', deckUid: s.deck[0].uid }).state.deck).toHaveLength(11);
    expect(engine.apply(s, { t: 'shopBuy', id: 'remove' }).error).toBeTruthy();
    const rolled = act(s, { t: 'shopBuy', id: 'reroll' }).state;
    expect(rolled.phase).toMatchObject({ rerollPrice: phase.rerollPrice + 2 });
    const free = act(s, { t: 'shopRerollFree' }).state;
    expect(free).toMatchObject({ crumbs: 99, phase: { rerollPrice: phase.rerollPrice } });
    expect(engine.apply(free, { t: 'shopRerollFree' }).error).toBeTruthy();
    expect(engine.apply({ ...s, crumbs: 0 }, { t: 'shopBuy', id: 'tile0' }).error).toBe('Not enough crumbs.');
    expect(act(s, { t: 'shopLeave' }).state.stage.index).toBe(1);
  });
  it('lab: fuses, dabs or zings one thing, then moves on', () => {
    const { state: s } = behind('lab');
    const [a, b] = s.deck;
    const fused = act(s, { t: 'labFuse', a: a.uid, b: b.uid }).state;
    expect(fused.deck).toHaveLength(11);
    expect(fused.deck.some((t) => JSON.stringify(t.pips) === JSON.stringify(engine.previewFuse(a, b).pips))).toBe(true);
    const gap = a.pips.indexOf(0), goo = a.pips.indexOf(1);
    expect(act(s, { t: 'labDab', uid: a.uid, pip: gap }).state.deck[0].pips[gap]).toBe(1);
    expect(act(s, { t: 'labZing', uid: a.uid, pip: goo }).state.deck[0].pips[goo]).toBe(2);
    expect(engine.apply(s, { t: 'labDab', uid: a.uid, pip: goo }).error).toBeTruthy();
    expect(engine.apply(s, { t: 'labFuse', a: a.uid, b: a.uid }).error).toBeTruthy();
    expect(fused.stage.index).toBe(1);
  });
  it('never lets the deck shrink below the minimum', () => {
    const { state: s } = behind('lab');
    s.deck = s.deck.slice(0, MIN_DECK);
    expect(engine.apply(s, { t: 'labFuse', a: s.deck[0].uid, b: s.deck[1].uid }).error).toBeTruthy();
  });
});

describe('mishaps', () => {
  const at = (id: string): { s: RunState; event: RunEvent } => {
    const { state: s } = behind('event', id, 20);
    const event = mishapView(s, id);
    s.phase = { t: 'event', event };
    return { s, event };
  };
  it('there are at least 10, each with a real choice and short texts', () => {
    expect(MISHAP_IDS.length).toBeGreaterThanOrEqual(10);
    for (const id of MISHAP_IDS) {
      const { s, event } = at(id);
      expect(event.options.length).toBeGreaterThanOrEqual(2);
      for (const o of event.options) {
        expect(o.detail.length).toBeLessThanOrEqual(90);
        if (o.disabled) continue;
        const r = act(s, { t: 'eventChoose', id: o.id }).state;
        expect(r.phase).toMatchObject({ t: 'event', event: { result: expect.any(String), options: [] } });
        expect(engine.apply(r, { t: 'eventChoose', id: o.id }).error).toBeTruthy();
        const next = act(r, { t: 'eventLeave' }).state;
        expect(['stage', 'mutation']).toContain(next.phase.t);
        expect(next.deck.every((t) => pipCount(t) <= 9)).toBe(true);
      }
    }
  });
  it('rolls the odds it shows', () => {
    for (const id of MISHAP_IDS) {
      for (const o of at(id).event.options) {
        if (o.chance === undefined) continue;
        const base = at(id).s;
        const texts = new Map<string, number>();
        for (let i = 0; i < 1500; i++) {
          const c = { s: structuredClone(base), ev: [], charge: 0 };
          c.s.rng = hashSeed(`${id}${o.id}${i}`);
          const text = chooseMishap(c, id, o.id, 0.3)!.text.slice(0, 7);
          texts.set(text, (texts.get(text) ?? 0) + 1);
        }
        const shares = [...texts.values()].map((n) => n / 1500);
        expect(shares.length, `${id}/${o.id}`).toBe(2);
        expect(Math.min(...shares.map((x) => Math.abs(x - o.chance!))), `${id}/${o.id}`).toBeLessThan(0.05);
      }
    }
  });
  it('keeps its word: the neighbour always swaps in a bigger tile', () => {
    const base = at('neighbour').s;
    for (let i = 0; i < 400; i++) {
      const c = { s: structuredClone(base), ev: [], charge: 0 };
      c.s.rng = i;
      const plain = c.s.deck.filter((t) => t.kind === 'plain').map(pipCount);
      chooseMishap(c, 'neighbour', 'swap', 0);
      expect(pipCount(c.s.deck.at(-1)!)).toBeGreaterThan(Math.min(...plain));
      expect(c.s.deck).toHaveLength(base.deck.length);
    }
  });
  it('does not repeat until all have been seen', () => {
    const s = newRun('pack');
    const seen = new Set<string>();
    for (let i = 0; i < MISHAP_IDS.length; i++) {
      s.phase = { t: 'doors', doors: ['event'] };
      const p = act(s, { t: 'door', index: 0 }).state;
      if (p.phase.t === 'event') seen.add(p.phase.event.id);
      s.x.mishaps = p.x.mishaps;
      s.rng = p.rng;
    }
    expect(seen.size).toBe(MISHAP_IDS.length);
  });
});

describe('bonus goals', () => {
  it('come in 5 kinds on stage 1, never touch the target, and pay out once', () => {
    const kinds = new Map<string, RunState>();
    for (let i = 0; i < 200; i++) {
      const s = newRun(`b${i}`);
      kinds.set(s.stage.bonus!.kind, s);
    }
    expect([...kinds.keys()].sort()).toEqual(['bigpop', 'ducks', 'playsleft', 'popchain', 'size']); // Zings and touching pips need a deck that grew first
    expect(new Set(Array.from({ length: 60 }, (_, i) => act(behind('shop', `t${i}`).state, { t: 'shopLeave' }).state.stage.bonus?.kind))).toContain('touch');
    for (const s of kinds.values()) expect(s.stage.bonus!.text).toBeTruthy();
    expect(kinds.get('ducks')!.stage.board.filter((t) => t?.duck)).toHaveLength(2);

    const s = kinds.get('popchain')!;
    s.stage.target = 1e9;
    s.stage.bonus!.reward = { crumbs: 5 };
    let n = act(act(s, { t: 'place', hand: 0, cell: { cx: 0, cy: 0 } }).state, { t: 'place', hand: 0, cell: { cx: 4, cy: 4 } }).state;
    const crumbs = n.crumbs;
    const pop = (): Action => ({ t: 'pop', at: engine.groups(n)[0].pips[0] });
    n = act(n, pop()).state;
    expect(n.stage.bonus).toMatchObject({ have: 1, done: false });
    if (engine.groups(n).length) n = act(n, pop()).state;
    expect(n.stage.bonus!.done).toBe(true);
    expect(n.crumbs).toBe(crumbs + 5);
  });
  it('only asks for what the player can do', () => {
    let zings = 0;
    for (let i = 0; i < 400; i++) {
      const s = newRun(`goal${i}`);
      expect(s.stage.bonus!.kind).not.toBe('zings'); // the starter deck holds a single Zing
      if (s.stage.bonus!.kind === 'touch') expect(s.stage.bonus!.need).toBe(3);
      s.deck.forEach((t) => { t.pips[0] = 2; });
      s.stage.index = i % 11;
      s.phase = { t: 'lab' };
      const b = act(s, { t: 'labSkip' }).state.stage.bonus;
      if (b?.kind === 'touch') expect(b.need).toBeLessThanOrEqual(4);
      if (b?.kind === 'zings') zings++;
    }
    expect(zings).toBeGreaterThan(5); // with the Zings to do it, the goal is back
  });
  it('carries plays and tosses into the next stage', () => {
    const s = newRun('carry');
    s.carry = { plays: 1, tosses: 1 };
    const n = act(clear(s), { t: 'draftSkip' }).state;
    n.phase = { t: 'lab' };
    const next = act(n, { t: 'labSkip' }).state;
    expect(next.stage.plays).toBe(newRun('carry').stage.plays + 1);
    expect(next.carry).toEqual({ plays: 0, tosses: 0 });
    expect(next.stage.hand).toHaveLength(HAND_SIZE);
  });
});

it('exports the tutorial drags and sane rarity tables', () => {
  expect(TUTORIAL_CELLS).toHaveLength(3);
  for (const w of Object.values(RARITY_WEIGHTS)) expect(w.common + w.uncommon + w.rare + w.legendary).toBe(100);
  expect(engine.previewPop(newRun(), pip(0, 0, 0))).toBeNull();
});
