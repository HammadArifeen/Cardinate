import { describe, expect, it } from 'vitest';
import type { BonusGoal, RunConfig, RunState, Tile } from '../../contract/types';
import { engine } from '../../engine';
import { RULES, TIP_GAP, TIP_LETTERS, bonusState, lastChance, nextTip, rewardWords } from './advice';

const fresh = (o: Partial<RunConfig> = {}): RunState => structuredClone(engine.newRun({ mode: 'run', seed: 'advice', companion: 'blip', companionLevel: 1, grime: 0, ...o }).state);
const tile = (uid: number): Tile => ({ uid, pips: [1, 1, 1, 1, 1, 1, 1, 1, 1], lit: [], kind: 'plain', dirs: [] });
const put = (s: RunState, n: number) => { for (let i = 0; i < n; i++) s.stage.board[i] = tile(9000 + i); return s; };
const charge = (s: RunState) => { s.ability.ready = true; s.ability.charge = s.ability.need; return s; };
const seenBut = (...keys: string[]) => RULES.filter((r) => !keys.includes(r.key)).map((r) => `tip.${r.key}`);

describe('out of plays', () => {
  it('says nothing while a tile can still go down', () => {
    expect(lastChance(put(fresh(), 3))).toBeNull();
  });
  it('names exactly what is left', () => {
    const s = put(fresh(), 3);
    s.stage.plays = 0; s.stage.target = 500; s.stage.score = 120;
    expect(lastChance(s)).toMatchObject({ title: 'Out of plays', text: 'Hold a goo to pop it.', left: 380, ability: false });
    charge(s);
    expect(lastChance(s)!.text).toBe('Hold a goo to pop it, or tap Blip.');
    s.stage.pops = 0;
    expect(lastChance(s)).toMatchObject({ text: 'Last chance: tap Blip.', ability: true });
  });
  it('counts a free pop as a pop', () => {
    const s = put(fresh(), 3);
    s.stage.plays = 0; s.stage.pops = 0; s.stage.freePop = true;
    expect(lastChance(s)!.text).toContain('Hold a goo');
  });
  it('covers a full board that cannot be popped, but not one that can', () => {
    const s = charge(put(fresh(), 25));
    expect(lastChance(s)).toBeNull();
    s.stage.pops = 0;
    expect(lastChance(s)!.title).toBe('No room left');
  });
  it('is quiet once the stage is decided', () => {
    const s = fresh(); s.stage.plays = 0; s.stage.status = 'failed';
    expect(lastChance(s)).toBeNull();
  });
});

describe('tips', () => {
  it('every tip fits two short lines, for every tile and Oozling', () => {
    for (const companion of Object.keys(engine.companions) as (keyof typeof engine.companions)[]) {
      const s = fresh({ companion }); s.stage.slick = 12;
      for (const kind of ['spinR', 'spinL', 'shove', 'slurp', 'spill', 'spark'] as const) {
        s.stage.hand[0] = { ...tile(1), kind, dirs: [1] };
        for (const r of RULES) expect(r.text(s).length, r.text(s)).toBeLessThanOrEqual(TIP_LETTERS);
      }
    }
  });
  it('waits between two tips unless something just happened', () => {
    const s = fresh(); s.stage.index = 1; s.stage.playsUsed = 3;
    const seen = seenBut('toss', 'slick');
    expect(nextTip(s, seen, TIP_GAP - 1, false)).toBeNull();
    expect(nextTip(s, seen, TIP_GAP, false)!.key).toBe('toss');
    s.stage.slick = 3;
    expect(nextTip(s, seen, 0, false)).toEqual({ key: 'slick', text: 'Slippery floor! +3 to every multiplier this stage.' });
  });
  it('does not send the player to an ability that has nothing to work on', () => {
    const s = charge(fresh()), seen = seenBut('ability');
    expect(engine.companions.blip.target).not.toBe('none');
    s.stage.board.fill(null);
    expect(nextTip(s, seen, TIP_GAP, false)).toBeNull();
    expect(nextTip(put(s, 2).stage.board[0] ? (s.stage.board[0]!.pips = [1, 0, 0, 0, 0, 0, 0, 0, 0], s) : s, seen, TIP_GAP, false)!.key).toBe('ability');
  });
  it('teaches a newcomer who starts with a Daily or a dare, and leaves others alone', () => {
    for (const mode of ['daily', 'dare'] as const) {
      const s = fresh({ mode, seed: 'x2026-12-31' });
      expect(nextTip(s, [], TIP_GAP, true)!.key).toBe('place');
      expect(nextTip(s, seenBut('place'), TIP_GAP, false)).toBeNull();
    }
    expect(nextTip(fresh(), seenBut('place'), TIP_GAP, true)).toBeNull(); // the first run has the tutorial
  });
});

describe('bonus goals', () => {
  const goal = (o: Partial<BonusGoal>): BonusGoal => ({ kind: 'ducks', text: '', need: 1, have: 0, done: false, reward: { crumbs: 5 }, ...o });
  it('says when a plays-left goal is out of reach', () => {
    const b = goal({ kind: 'playsleft', need: 3 });
    expect(bonusState(b, 5)).toEqual({ text: 'On track', state: 'on' });
    expect(bonusState(b, 2)).toEqual({ text: 'Missed', state: 'missed' });
    expect(bonusState({ ...b, done: true }, 0).state).toBe('done');
  });
  it('counts the others', () => {
    expect(bonusState(goal({ need: 3, have: 1 }), 4).text).toBe('1/3');
    expect(rewardWords({ crumbs: 1, tosses: 2 })).toBe('1 crumb and 2 extra tosses');
  });
});
