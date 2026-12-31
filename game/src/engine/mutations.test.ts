import { describe, expect, it } from 'vitest';
import type { MutationId, RunState, Tile } from '../contract/types';
import { BASE, CRUMBS, FIZZ_POINTS, HAND_SIZE, M, TARGETS } from './balance';
import { engine } from './index';
import { MUTATION_IDS } from './mutations';
import { act, at, find, FULL, newRun, pip, scene, tile } from './testkit';

const GOO = tile('... XX. ...'), CROSS = tile('.X. XXX .X.');
const spinner = (...d: (0 | 1 | 2 | 3)[]) => tile('... ... ...', 'spinR', d);

/** Points of the first scoring when GOO lands on a cell. */
const landing = (cx: number, cy: number, ...mutations: (MutationId | [MutationId, number])[]) =>
  find(act(scene({ hand: [GOO], mutations }), { t: 'place', hand: 0, cell: { cx, cy } }).events, 'score')[0].mult;
/** Play tile 0 at the centre. */
const centre = (o: Parameters<typeof scene>[0]) => act(scene(o), { t: 'place', hand: 0, cell: { cx: 2, cy: 2 } });
/** Clear the current stage with one play, then walk back to the next stage taking nothing. */
function nextStage(s: RunState): RunState {
  s.stage.target = 1;
  let n = act(s, { t: 'place', hand: 0, cell: { cx: 2, cy: 2 } }).state;
  while (n.phase.t !== 'stage') {
    const p = n.phase;
    n = act(n, p.t === 'draft' ? { t: 'draftSkip' } : p.t === 'doors' ? { t: 'door', index: 0 } : p.t === 'shop' ? { t: 'shopLeave' } : p.t === 'lab' ? { t: 'labSkip' } : p.t === 'event' ? { t: 'eventLeave' } : { t: 'mutationPick', index: 0 }).state;
  }
  return n;
}
const withMut = (id: MutationId, n = 1): RunState => {
  const s = scene();
  s.mutations = [{ id, n }];
  s.stage.bonus = null;
  return s;
};
const ring = (n: number): Record<string, Tile> => Object.fromEntries(Array.from({ length: n }, (_, i) => [`${i % 5},${Math.floor(i / 5)}`, tile(FULL)]));

const cases: Record<MutationId, () => void> = {
  topdog: () => { expect(landing(2, 0, ['topdog', 2])).toBe(3); expect(landing(2, 1, 'topdog')).toBe(1); },
  bottomfeeder: () => { expect(landing(2, 4, 'bottomfeeder')).toBe(2); expect(landing(2, 0, 'bottomfeeder')).toBe(1); },
  lefty: () => { expect(landing(0, 2, 'lefty')).toBe(2); expect(landing(4, 2, 'lefty')).toBe(1); },
  righty: () => { expect(landing(4, 2, 'righty')).toBe(2); expect(landing(0, 2, 'righty')).toBe(1); },
  bullseye: () => { expect(landing(2, 2, 'bullseye')).toBe(1 + M.bullseye); expect(landing(2, 1, 'bullseye')).toBe(1); },
  cornered: () => { expect(landing(4, 0, 'cornered')).toBe(1 + M.cornered); expect(landing(3, 0, 'cornered')).toBe(1); },
  extratoss: () => expect(nextStage(withMut('extratoss')).stage.tosses).toBeGreaterThanOrEqual(BASE.tosses + 1),
  onemore: () => expect(nextStage(withMut('onemore', 2)).stage.plays).toBeGreaterThanOrEqual(BASE.plays + 2),
  extrapop: () => expect(nextStage(withMut('extrapop')).stage.pops).toBe(BASE.pops + 1),
  bighand: () => expect(nextStage(withMut('bighand', 2)).stage.hand).toHaveLength(HAND_SIZE + 2),
  snackdrawer: () => {
    const s = withMut('snackdrawer');
    s.stage.target = 1;
    s.stage.plays = 1;
    const e = find(act(s, { t: 'place', hand: 0, cell: { cx: 2, cy: 2 } }).events, 'cleared')[0];
    expect(e.crumbs).toBe(CRUMBS.clear + CRUMBS.flooded + M.snackdrawer);
  },
  choosy: () => {
    const s = withMut('choosy');
    s.stage.target = 1;
    expect(act(s, { t: 'place', hand: 0, cell: { cx: 2, cy: 2 } }).state.phase).toMatchObject({ t: 'draft', options: { length: 4 } });
  },
  greed: () => {
    const s = withMut('greed');
    s.stage.target = 1;
    const a = act(s, { t: 'place', hand: 0, cell: { cx: 2, cy: 2 } }).state;
    const b = act(a, { t: 'draftPick', index: 0 }).state;
    expect(b.phase).toMatchObject({ t: 'draft', picksLeft: 1, options: { length: 2 } });
    expect(act(b, { t: 'draftPick', index: 1 }).state.deck).toHaveLength(s.deck.length + 2);
  },
  thickskin: () => { expect(engine.stageTarget(5, 0, 2)).toBeLessThan(TARGETS[5] * 0.87); expect(engine.stageTarget(5, 0, 2)).toBeGreaterThan(TARGETS[5] * 0.82); },
  lucky: () => {
    const pips = (id: MutationId | null, index = 0) => {
      let n = 0;
      for (let i = 0; i < 900; i++) {
        const s = newRun(`lucky${i}`);
        if (id) s.mutations = [{ id, n: 3 }];
        s.stage.target = 1;
        s.stage.index = index;
        const p = act(s, { t: 'place', hand: 0, cell: { cx: 2, cy: 2 } }).state.phase;
        if (p.t === 'draft') n += p.options.flatMap((t) => t.pips).filter(Boolean).length;
      }
      return n;
    };
    expect(pips('lucky')).toBeGreaterThan(pips(null) * 1.1);
    expect(pips('lucky', 14)).toBeGreaterThan(pips(null, 14) * 1.1); // still worth having in endless
  },
  stretchy: () => {
    const loop = (mutations: MutationId[]) => find(centre({ board: { '3,2': tile('... ... ...', 'spark', [3]) }, hand: [tile('... ... ...', 'spark', [1])], mutations }).events, 'activate').length;
    expect(loop(['stretchy'])).toBe(loop([]) + 2); // one more for each of the two
  },
  starter: () => {
    const s = scene({ hand: [GOO, GOO], mutations: ['starter'] });
    const a = act(s, { t: 'place', hand: 0, cell: { cx: 2, cy: 2 } });
    expect(find(a.events, 'score')[0].mult).toBe(1 + M.starter);
    expect(find(act(a.state, { t: 'place', hand: 0, cell: { cx: 0, cy: 0 } }).events, 'score')[0].mult).toBe(1);
  },
  roller: () => {
    const r = centre({ board: { '3,2': CROSS }, hand: [spinner(1)], mutations: ['roller'] });
    expect(at(r.state, 3, 2)!.pips.filter((p) => p === 2)).toHaveLength(1);
    expect(find(r.events, 'score')[0].mult).toBe(3);
  },
  pusher: () => {
    const r = centre({ board: { '3,2': CROSS }, hand: [tile('... ... ...', 'shove', [1])], mutations: ['pusher'] });
    expect(at(r.state, 4, 2)!.pips.filter((p) => p === 2)).toHaveLength(1);
  },
  puller: () => {
    const r = centre({ board: { '4,2': CROSS }, hand: [tile('... ... ...', 'slurp', [1])], mutations: ['puller'] });
    expect(at(r.state, 3, 2)!.pips.filter((p) => p === 2)).toHaveLength(1);
  },
  oneeighty: () => {
    const r = centre({ board: { '3,2': tile('X.. ... ...') }, hand: [spinner(1)], mutations: ['oneeighty'] });
    expect(at(r.state, 3, 2)!.pips[8]).toBe(1);
    expect(find(r.events, 'score')).toHaveLength(2);
  },
  force: () => {
    const s = scene({ board: { '1,2': GOO, '3,2': CROSS }, hand: [tile('... ... ...', 'shove', [1])], mutations: ['force'] });
    const r = act(s, { t: 'place', hand: 0, cell: { cx: 0, cy: 2 } });
    expect(at(r.state, 3, 2)!.pips).toEqual(GOO.pips);
    expect(at(r.state, 4, 2)!.pips).toEqual(CROSS.pips);
  },
  vacuum: () => {
    const s = scene({ board: { '2,2': GOO, '4,2': CROSS }, hand: [tile('... ... ...', 'slurp', [1])], mutations: ['vacuum'] });
    const r = act(s, { t: 'place', hand: 0, cell: { cx: 0, cy: 2 } });
    expect(at(r.state, 1, 2)!.pips).toEqual(GOO.pips);
    expect(at(r.state, 2, 2)!.pips).toEqual(CROSS.pips);
  },
  detonator: () => {
    const fizz = { ...tile('... .o. ...'), lit: [4] };
    const r = act(scene({ board: { '2,2': fizz, '2,1': GOO }, hand: [tile('... .X. .X.')], mutations: ['detonator'] }), { t: 'place', hand: 0, cell: { cx: 2, cy: 3 } });
    expect(find(r.events, 'blow')).toHaveLength(0); // not touching
    const joined = act(scene({ board: { '2,2': { ...tile('... .o. .X.'), lit: [4] }, '1,2': GOO }, hand: [tile('.X. .X. ...')], mutations: ['detonator'] }), { t: 'place', hand: 0, cell: { cx: 2, cy: 3 } });
    expect(find(joined.events, 'activate').map((e) => e.cell)).toContainEqual({ cx: 1, cy: 2 });
  },
  regrowth: () => {
    const r = act(scene({ board: { '2,2': { ...tile('... .o. .X.'), lit: [4] } }, hand: [tile('.X. .X. ...')], mutations: ['regrowth'] }), { t: 'place', hand: 0, cell: { cx: 2, cy: 3 } });
    expect(find(r.events, 'tileAdd')).toMatchObject([{ why: 'regrowth', cell: { cx: 2, cy: 2 } }]);
  },
  lefthandpath: () => {
    const s = scene({ hand: [GOO, GOO], mutations: ['lefthandpath'] });
    expect(engine.previewPlace(s, 0, { cx: 0, cy: 0 }).points).toBe(0);
    const a = act(s, { t: 'place', hand: 0, cell: { cx: 0, cy: 0 } }).state;
    expect(a.stage.score).toBe(0);
    expect(act(a, { t: 'place', hand: 0, cell: { cx: 4, cy: 4 } }).state.stage.score).toBe(2 * M.lefthand);
  },
  loner: () => {
    const s = scene({ hand: [GOO, GOO, GOO], mutations: ['loner'] });
    const a = act(s, { t: 'place', hand: 0, cell: { cx: 0, cy: 0 } }).state;
    const b = act(a, { t: 'place', hand: 0, cell: { cx: 4, cy: 4 } }).state;
    const c = act(b, { t: 'place', hand: 0, cell: { cx: 4, cy: 0 } }).state;
    expect([a, b, c].map((x) => x.stage.plays)).toEqual([BASE.plays - 1, BASE.plays - 1, BASE.plays - 2]);
  },
  fusewarm: () => {
    const board = { '1,2': { ...tile('... .Xo ...'), lit: [5] } };
    expect(find(centre({ board, hand: [GOO], mutations: ['fusewarm', 'defuse'] }).events, 'score')[0].mult).toBe(1 + M.fusewarm);
  },
  crumbtrail: () => {
    const r = centre({ board: ring(3), hand: [tile(FULL)], mutations: ['crumbtrail'] });
    expect(r.state.crumbs).toBe(0);
    const s = scene({ board: ring(3), hand: [tile(FULL)], mutations: ['crumbtrail'] });
    expect(act(s, { t: 'place', hand: 0, cell: { cx: 3, cy: 0 } }).state.crumbs).toBe(Math.floor(36 / M.crumbtrailEvery));
  },
  starchild: () => {
    const s = scene({ board: ring(3), hand: [tile(FULL)], mutations: ['starchild'] });
    s.x.star = M.starchildEvery - 10;
    const r = act(s, { t: 'place', hand: 0, cell: { cx: 3, cy: 0 } });
    expect(r.state.stage.board.flatMap((t) => t?.pips ?? []).filter((p) => p === 2)).toHaveLength(1);
  },
  fizzician: () => {
    const s = scene({ board: ring(3), hand: [tile(FULL)], mutations: ['fizzician'] });
    s.x.fizz = M.fizzicianEvery - 10;
    const r = act(s, { t: 'place', hand: 0, cell: { cx: 3, cy: 0 } });
    expect(r.state.stage.board.flatMap((t) => t?.pips ?? []).filter((p) => p === 3)).toHaveLength(1);
  },
  defuse: () => {
    const r = centre({ board: { '1,2': { ...tile('... .Xo ...'), lit: [5] } }, hand: [GOO], mutations: ['defuse'] });
    expect(find(r.events, 'blow')).toHaveLength(0);
    expect(at(r.state, 1, 2)).toMatchObject({ pips: { 5: 2 }, lit: [] });
  },
  danger: () => {
    const a = centre({ hand: [tile('... .*. ...')], mutations: ['danger'] });
    expect(at(a.state, 2, 2)!.pips[4]).toBe(3);
    const r = centre({ board: { '1,2': { ...tile('... .Xo ...'), lit: [5] } }, hand: [GOO], mutations: ['danger'] });
    expect(find(r.events, 'blow')[0].points).toBe(FIZZ_POINTS * M.dangerBlast);
  },
  aftershock: () => {
    const r = act(scene({ board: { '2,2': GOO, '3,2': CROSS, '0,0': CROSS }, mutations: ['aftershock'] }), { t: 'pop', at: pip(2, 2, 4) });
    expect(find(r.events, 'activate').map((e) => e.cell)).toEqual([{ cx: 3, cy: 2 }]);
  },
  splitter: () => {
    const r = act(scene({ board: ring(2), mutations: ['splitter'] }), { t: 'pop', at: pip(0, 0, 0) });
    expect(r.state.stage.board.flatMap((t) => t?.pips ?? []).filter(Boolean)).toHaveLength(M.splitterPips);
  },
  snowball: () => {
    const s = scene({ board: { '0,0': GOO, '4,4': GOO }, mutations: ['snowball'] });
    const a = act(s, { t: 'pop', at: pip(0, 0, 4) });
    expect(find(a.events, 'pop')[0].mult).toBe(1);
    expect(find(act(a.state, { t: 'pop', at: pip(4, 4, 4) }).events, 'pop')[0].mult).toBe(2);
  },
  twins: () => {
    const s = scene({ hand: [CROSS, GOO, GOO], mutations: ['twins'] });
    const a = act(s, { t: 'place', hand: 0, cell: { cx: 2, cy: 2 } }).state;
    expect(a.stage.hand.map((t) => t.pips)).toContainEqual(CROSS.pips);
    expect(a.stage.hand).toHaveLength(3);
    expect(new Set([...a.stage.hand, a.stage.board[12]!].map((t) => t.uid)).size).toBe(4);
  },
  bigbang: () => { expect(engine.previewPop(scene({ board: { '0,0': tile('XXX XXX XX.') }, mutations: ['bigbang'] }), pip(0, 0, 0))).toMatchObject({ tier: 1, nextTierAt: 16 }); },
  megagoo: () => { expect(engine.groups(scene({ board: { '1,1': tile('... ... ..X'), '2,2': tile('X.. ... ...') }, mutations: ['megagoo'] }))).toHaveLength(1); },
  perpetual: () => {
    const s = scene({ board: ring(4), mutations: ['perpetual'] });
    expect(act(s, { t: 'pop', at: pip(0, 0, 0) }).state.stage).toMatchObject({ pops: BASE.pops, plays: BASE.plays });
  },
  goldengoo: () => { expect(act(scene({ board: ring(3), mutations: ['goldengoo'] }), { t: 'pop', at: pip(0, 0, 0) }).state.crumbs).toBe(Math.floor(27 / M.goldengooPer)); },
};

describe('mutations', () => {
  it('has 41 of them, clearly described', () => {
    expect(MUTATION_IDS).toHaveLength(41);
    for (const id of MUTATION_IDS) {
      const d = engine.mutations[id];
      expect(d.text.length, id).toBeLessThanOrEqual(90);
      expect(d.name.toLowerCase()).not.toBe(id);
    }
    expect(new Set(MUTATION_IDS.map((id) => engine.mutations[id].name)).size).toBe(41);
  });
  it.each(MUTATION_IDS)('%s does what it says', (id) => cases[id]());
});
