import { describe, expect, it } from 'vitest';
import type { AbilityTarget, CompanionId, RunState } from '../contract/types';
import { ABILITY_STEP, BASE } from './balance';
import { COMPANION_IDS } from './companions';
import { engine } from './index';
import { act, at, find, FULL, newRun, pip, scene, tile } from './testkit';

const HOOK = tile('XX. .X. .X.');
const C = { cx: 2, cy: 2 }, D = { cx: 3, cy: 2 };

function use(companion: CompanionId, target: AbilityTarget, prep: (s: RunState) => void = () => {}) {
  const s = scene({ board: { '2,2': HOOK, '3,2': tile('... X.. ...') }, hand: [HOOK, tile(FULL), HOOK], run: { companion } });
  s.ability.ready = true;
  s.ability.charge = s.ability.need;
  prep(s);
  const r = act(s, { t: 'ability', target });
  expect(r.state.ability).toMatchObject({ ready: false, charge: 0, need: Math.round(s.ability.need * ABILITY_STEP) });
  expect(find(r.events, 'ability')).toHaveLength(1);
  return r;
}

const cases: Record<CompanionId, () => void> = {
  blip: () => { const r = use('blip', { pip: pip(2, 2, 5) }); expect(find(r.events, 'score')[0].group.size).toBe(6); },
  gulp: () => { const r = use('gulp', { cell: C }); expect(at(r.state, 2, 2)).toBeNull(); expect(r.state.stage.plays).toBe(BASE.plays + 1); },
  twirl: () => { const r = use('twirl', { cell: C }); expect(at(r.state, 2, 2)!.pips).toEqual([0, 0, 1, 1, 1, 1, 0, 0, 0]); expect(find(r.events, 'score')).toHaveLength(1); },
  mimi: () => { const r = use('mimi', { handIndex: 1 }); expect(r.state.stage.hand).toHaveLength(4); expect(r.state.stage.hand[3].pips.toSorted()).toEqual([1, 1, 1, 1, 1, 1, 1, 1, 2]); },
  sparky: () => { const r = use('sparky', { pip: pip(2, 2, 4) }); expect(at(r.state, 2, 2)!.pips[4]).toBe(2); expect(find(r.events, 'score')[0].mult).toBe(2); },
  shuv: () => {
    const r = use('shuv', { cell: C, dir: 1 }, (s) => { s.stage.board[14] = HOOK; });
    expect([0, 1, 2, 3, 4].map((x) => !!at(r.state, x, 2))).toEqual([true, false, false, true, true]);
    expect(find(r.events, 'activate')).toHaveLength(3);
  },
  peep: () => { const r = use('peep', { cell: C, cell2: D }); expect(at(r.state, 3, 2)!.pips).toEqual(HOOK.pips); },
  boomer: () => {
    const r = use('boomer', {});
    const before = engine.previewPop(r.state, pip(2, 2, 4))!;
    expect(before.tier).toBe(1);
    const after = act(r.state, { t: 'pop', at: pip(2, 2, 4) }).state;
    expect(after.stage).toMatchObject({ pops: BASE.pops, freePop: false });
  },
  freckle: () => { const r = use('freckle', { cell: C }); expect(at(r.state, 2, 2)!.pips.every(Boolean)).toBe(true); expect(find(r.events, 'score')[0].group.size).toBe(10); },
  slick: () => { expect(find(use('slick', { cell: C }).events, 'score')[0].mult).toBe(4); },
  nib: () => { const r = use('nib', {}); expect(r.state.stage.tosses).toBe(BASE.tosses + 1); expect(find(r.events, 'handGone')[0].why).toBe('reroll'); },
  dot: () => {
    expect(use('dot', {}).state.stage.plays).toBe(BASE.plays + 1);
    const frozen = use('dot', {}, (s) => { s.stage.cleaner = { id: 'sponge', mini: false, frozen: 0, intent: { power: 'sponge', inPlays: 1, pips: [2, 1, 4, 7].map((i) => pip(2, 2, [0, 1, 4, 7][[2, 1, 4, 7].indexOf(i)])) } }; });
    expect(frozen.state.stage.cleaner!.frozen).toBe(1);
    const r = act(frozen.state, { t: 'place', hand: 0, cell: { cx: 0, cy: 0 } });
    expect(find(r.events, 'cleanerAct')).toHaveLength(0);
    expect(r.state.stage.cleaner!.frozen).toBe(0);
  },
};

describe('companions', () => {
  it('are 12, one of them free, all described', () => {
    expect(COMPANION_IDS).toHaveLength(12);
    for (const id of COMPANION_IDS) {
      const d = engine.companions[id];
      expect(d.text.length, id).toBeLessThanOrEqual(90);
      expect(d.need).toHaveLength(5);
      expect(d.need.every((n, i) => !i || n < d.need[i - 1])).toBe(true);
    }
  });
  it.each(COMPANION_IDS)('%s', (id) => cases[id]());
  it('charges from scored pips and stops at full', () => {
    const s = scene({ hand: [tile(FULL), tile(FULL)] });
    const r = act(s, { t: 'place', hand: 0, cell: C });
    expect(find(r.events, 'charge')).toEqual([{ e: 'charge', charge: 9, need: s.ability.need, ready: false }]);
    r.state.ability.charge = r.state.ability.need - 1;
    expect(act(r.state, { t: 'place', hand: 0, cell: { cx: 0, cy: 0 } }).state.ability).toMatchObject({ ready: true, charge: s.ability.need });
  });
  it('their spins and shoves feed Lazy Susan and Elbow Grease too', () => {
    const zings = (companion: CompanionId, target: AbilityTarget, mutation: 'roller' | 'pusher') =>
      find(use(companion, target, (s) => { s.mutations.push({ id: mutation, n: 1 }); }).events, 'pipSet').filter((e) => e.pip === 2 && e.why === 'mutation').length;
    expect(zings('twirl', { cell: C }, 'roller')).toBe(1);
    expect(zings('twirl', { cell: C }, 'pusher')).toBe(0);
    expect(zings('shuv', { cell: C, dir: 1 }, 'pusher')).toBe(2);
  });
  it("Boomer's pop pays a tier more, but the floor follows the real size", () => {
    const s = scene({ board: { '2,2': tile(FULL) }, run: { companion: 'boomer' } });
    const at9 = engine.previewPop(s, pip(2, 2, 4))!;
    s.stage.freePop = true;
    expect(engine.previewPop(s, pip(2, 2, 4))).toMatchObject({ tier: at9.tier + 1, slick: 0 });
    expect(engine.companions.boomer.text).toContain('pays one size tier higher');
  });
  it('refuses to act uncharged or on a bad target', () => {
    const s = newRun();
    expect(engine.apply(s, { t: 'ability', target: { pip: pip(0, 0, 0) } }).error).toBeTruthy();
    s.ability.ready = true;
    expect(engine.apply(s, { t: 'ability', target: { pip: pip(0, 0, 0) } })).toMatchObject({ error: expect.any(String), events: [] });
    expect(engine.apply(s, { t: 'ability', target: {} }).state).toBe(s);
  });
});
