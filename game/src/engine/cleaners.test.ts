import { describe, expect, it } from 'vitest';
import type { CleanerId, CleanerIntent, RunState, Tile } from '../contract/types';
import { CLEANER_PERIOD, FIRST_BOSSES, FOAM_CELLS, FOAM_PLAYS, GENTLE, SPONGE_PIPS, STAGES_PER_WORLD } from './balance';
import { intentValid, POWERS } from './cleaners';
import { cellIndex } from './grid';
import { engine } from './index';
import { act, at, find, FULL, newRun, pip, scene, tile } from './testkit';

const GOO = tile('... XXX ...');
/** Board with a cleaner about to move; one play at 4,4 makes it happen. */
function facing(id: CleanerId, intent: Partial<CleanerIntent>, board: Record<string, Tile> = { '2,2': GOO, '3,2': GOO }, inPlays = 1): RunState {
  const s = scene({ board, hand: [tile('... .X. ...'), GOO, GOO] });
  s.stage.index = STAGES_PER_WORLD; // world 2: full strength
  s.stage.cleaner = { id, mini: false, frozen: 0, intent: { power: id, inPlays, ...intent } };
  return s;
}
const strike = (s: RunState) => {
  const r = act(s, { t: 'place', hand: 0, cell: { cx: 4, cy: 4 } });
  expect(find(r.events, 'cleanerAct')).toHaveLength(1);
  const next = r.state.stage.cleaner!.intent!;
  expect(next.inPlays).toBe(CLEANER_PERIOD[r.state.stage.cleaner!.id]);
  expect(intentValid(r.state, next)).toBeTruthy();
  return r;
};

const cases: Record<CleanerId, () => void> = {
  squeegee: () => {
    const s = facing('squeegee', { row: 2, dir: 1 }, { '2,2': GOO, '4,2': GOO });
    const mine = s.deck[0];
    s.stage.board[14] = structuredClone(mine);
    const r = strike(s);
    expect([2, 3, 4].map((x) => !!at(r.state, x, 2))).toEqual([false, true, false]);
    expect(find(r.events, 'move')[0].moves).toContainEqual({ from: { cx: 4, cy: 2 }, to: null });
    expect(r.state.stage.discard).toContainEqual(mine);
  },
  sponge: () => {
    const r = strike(facing('sponge', { pips: [3, 4, 5].map((i) => pip(2, 2, i)).concat(pip(3, 2, 3)) }));
    expect(find(r.events, 'pipsGone')[0].pips).toHaveLength(SPONGE_PIPS);
    expect(at(r.state, 2, 2)).toBeNull();
    expect(at(r.state, 3, 2)!.pips).toEqual([0, 0, 0, 0, 1, 1, 0, 0, 0]);
  },
  spritz: () => {
    const r = strike(facing('spritz', { cells: [{ cx: 2, cy: 2 }, { cx: 3, cy: 2 }] }));
    expect(r.state.stage.foam[12]).toBe(FOAM_PLAYS);
    expect(engine.groups(r.state)).toHaveLength(3);
  },
  tumbles: () => {
    const s = facing('tumbles', { cells: [{ cx: 2, cy: 2 }, { cx: 3, cy: 2 }] });
    expect(engine.apply(s, { t: 'rotate', hand: 0 }).error).toBeTruthy();
    expect(at(strike(s).state, 2, 2)!.pips).toEqual([0, 1, 0, 0, 1, 0, 0, 1, 0]);
  },
  feather: () => {
    const s = facing('feather', { cells: [{ cx: 1, cy: 2 }] });
    const r = strike(s);
    expect(at(r.state, 1, 2)!.pips.some(Boolean)).toBe(false);
    const blocked = act(s, { t: 'place', hand: 0, cell: { cx: 1, cy: 2 } });
    expect(find(blocked.events, 'tileAdd')).toHaveLength(0);
  },
  hoover: () => {
    const s = facing('hoover', {});
    s.stage.cleaner!.intent!.handUid = s.stage.hand[1].uid;
    const r = strike(s);
    expect(find(r.events, 'handGone')).toEqual([{ e: 'handGone', uids: [s.stage.hand[1].uid], why: 'hoover' }]);
    expect(r.state.stage.hand).toHaveLength(2);
    expect(act(r.state, { t: 'place', hand: 0, cell: { cx: 0, cy: 0 } }).state.stage.hand).toHaveLength(3);
    const dodged = act(s, { t: 'place', hand: 1, cell: { cx: 4, cy: 4 } });
    expect(find(dodged.events, 'handGone')).toHaveLength(0);
  },
  plunger: () => {
    const r = strike(facing('plunger', { dir: 3 }, { '0,2': GOO, '1,2': GOO, '3,2': GOO }));
    expect([0, 1, 2, 3].map((x) => !!at(r.state, x, 2))).toEqual([true, true, true, false]);
    expect(at(r.state, 3, 4)).not.toBeNull();
  },
  inspector: () => {
    const s = facing('inspector', { power: 'plunger', dir: 0 });
    Object.assign(s.x, { inspectorA: POWERS.indexOf('plunger'), inspectorB: POWERS.indexOf('sponge'), inspectorTurn: 0 });
    const a = strike(s).state;
    expect(a.stage.cleaner!.intent!.power).toBe('sponge');
    const b = act(act(a, { t: 'place', hand: 0, cell: { cx: 0, cy: 0 } }).state, { t: 'place', hand: 0, cell: { cx: 0, cy: 4 } }).state;
    expect(b.stage.cleaner!.intent!.power).toBe('plunger');
  },
};

describe('cleaners', () => {
  it('are fully voiced', () => {
    for (const d of Object.values(engine.cleaners)) {
      expect(d.text.length, d.id).toBeLessThanOrEqual(90);
      expect(d.taunts.length).toBeGreaterThanOrEqual(3);
      expect(d.defeat && d.title).toBeTruthy();
    }
  });
  it.each(Object.keys(engine.cleaners) as CleanerId[])('%s telegraphs, acts, telegraphs again', (id) => cases[id]());
  it('marks something else at once when the target is popped, keeping its countdown', () => {
    const s = facing('sponge', { pips: [3, 4, 5].map((i) => pip(2, 2, i)).concat(pip(3, 2, 3)) }, { '2,2': GOO, '3,2': GOO, '0,0': tile(FULL) }, 2);
    const r = act(s, { t: 'pop', at: pip(2, 2, 4) });
    const intent = r.state.stage.cleaner!.intent!;
    expect(intent.inPlays).toBe(2);
    expect(intent.pips!.every((p) => p.gx < 3 && p.gy < 3)).toBe(true);
    expect(find(r.events, 'cleanerIntent')).toHaveLength(1);
  });
  it('Big Soak and Spritz take smaller bites in world 1, for bosses, minis and re-marks alike', () => {
    for (const index of [0, STAGES_PER_WORLD]) {
      const soak = facing('sponge', { pips: [] }), foam = facing('spritz', { cells: [] });
      for (const s of [soak, foam]) s.stage.index = index;
      const next = (s: RunState) => act(s, { t: 'place', hand: 0, cell: { cx: 4, cy: 4 } }).state;
      const [a, b] = [next(soak), next(foam)];
      expect(a.stage.cleaner!.intent!.pips).toHaveLength(index ? SPONGE_PIPS : GENTLE.spongePips);
      expect(b.stage.cleaner!.intent!.cells).toHaveLength(index ? FOAM_CELLS : GENTLE.foamCells);
    }
  });
  it('only gentle ones guard world 1, and every one of them turns up', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 80; i++) {
      const s = newRun(`boss${i}`);
      s.stage.index = STAGES_PER_WORLD - 2;
      s.phase = { t: 'lab' };
      seen.add(act(s, { t: 'labSkip' }).state.stage.cleaner!.id);
    }
    expect([...seen].sort()).toEqual([...FIRST_BOSSES].sort());
  });
  it('Miss Feather misses when her cell is filled in time, whether boss, mini or on loan to the Inspector', () => {
    for (const [id, mini, inPlays] of [['feather', false, 1], ['feather', true, 2], ['inspector', false, 2]] as const) {
      const s = facing(id, { power: 'feather', cells: [{ cx: 1, cy: 2 }] }, undefined, inPlays);
      s.stage.cleaner!.mini = mini;
      Object.assign(s.x, { inspectorA: POWERS.indexOf('feather'), inspectorB: POWERS.indexOf('plunger'), inspectorTurn: 0 });
      const r = act(s, { t: 'place', hand: 0, cell: { cx: 1, cy: 2 } });
      expect(find(r.events, 'tileAdd'), id).toHaveLength(0);
      const next = r.state.stage.cleaner!.intent!;
      expect(next.inPlays).toBe(CLEANER_PERIOD[id] + (mini ? 1 : 0)); // a full wait, not the rest of the old one
      if (id === 'inspector') expect(next.power).toBe('plunger');
    }
  });
  it('jumbles the hand under Tumbles', () => {
    const s = facing('tumbles', { cells: [{ cx: 2, cy: 2 }, { cx: 3, cy: 2 }] });
    const lines = new Set<string>();
    for (let i = 0; i < 20; i++) {
      s.rng = i;
      lines.add(JSON.stringify(act(s, { t: 'place', hand: 0, cell: { cx: 4, cy: 4 } }).state.stage.hand[2].pips));
    }
    expect(lines.size).toBeGreaterThan(1);
    expect(cellIndex({ cx: 4, cy: 4 })).toBe(24);
  });
});
