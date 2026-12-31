import { describe, expect, it } from 'vitest';
import type { Action, RunState } from '../contract/types';
import { COMPANION_IDS } from './companions';
import { intentValid } from './cleaners';
import { hasGoo } from './grid';
import { engine } from './index';
import { MUTATION_IDS } from './mutations';
import { chance, hashSeed, pick, type HasRng } from './rng';
import { config, mirrorOf, options, replay, visible } from './testkit';

/** Boosted runs reach deep stages and odd rule combinations quickly. */
function boost(s: RunState, r: HasRng): void {
  for (let i = 0; i < 6; i++) {
    const id = pick(r, MUTATION_IDS);
    if (!s.mutations.some((m) => m.id === id)) s.mutations.push({ id, n: engine.mutations[id].max });
  }
}
const choose = (s: RunState, r: HasRng): Action => {
  const all = options(s, r);
  const placing = all.find((a) => a.t === 'place');
  return placing && chance(r, 0.6) ? placing : pick(r, all);
};

/** toEqual is slow; only use it to explain a mismatch. */
const same = (a: unknown, b: unknown): void => { if (JSON.stringify(a) !== JSON.stringify(b)) expect(a).toEqual(b); };

describe('random play', () => {
  it('never softlocks, never lies to the view, and survives save and load', () => {
    let actions = 0, stages = 0, overs = 0;
    const seen = new Set<string>();
    for (let run = 0; run < 260; run++) {
      const r = { rng: hashSeed(`fuzz${run}`) };
      const mode = run % 13 === 0 ? 'daily' : 'run';
      const first = engine.newRun(config(`f${run}`, { mode, companion: COMPANION_IDS[run % 12], companionLevel: 1 + (run % 5), grime: run % 11 }));
      let s = first.state;
      if (run % 2 && mode === 'run') boost(s, r);
      for (let n = 0; n < 700 && s.phase.t !== 'over'; n++) {
        if (s.phase.t === 'stage' && s.stage.status === 'playing') {
          // Easy targets on some runs, so the fuzz reaches bosses and endless.
          if (run % 3) s.stage.target = Math.min(s.stage.target, 120);
          if (s.stage.cleaner) {
            if (!s.stage.cleaner.intent || !intentValid(s, s.stage.cleaner.intent)) throw new Error(`stale mark: ${JSON.stringify(s.stage.cleaner)}`);
            seen.add(s.stage.cleaner.intent!.power);
          }
          const all = options(s, r).filter((a) => a.t !== 'rotate');
          if (!all.length) throw new Error('a playing stage must offer a real action');
        }
        const a = choose(s, r);
        const frozen = JSON.stringify(s);
        const { state, events, error } = engine.apply(s, a);
        if (error && a.t !== 'revive') throw new Error(`run ${run} step ${n} ${JSON.stringify(a)}: ${error}`);
        if (JSON.stringify(s) !== frozen) throw new Error(`${a.t} changed its input`);
        if (error) continue;
        same(visible(replay(mirrorOf(s), events)), visible(mirrorOf(state)));
        if (n % 7 === 0) same(engine.apply(JSON.parse(frozen), a).state, state);
        if (state.stage.board.some((t) => t?.lit.some((i) => t.pips[i] !== 3))) throw new Error('lit pip that is not a Fizz');
        if (state.stage.index !== s.stage.index) stages++;
        s = state;
        actions++;
      }
      if (s.phase.t === 'over') overs++;
    }
    expect(actions).toBeGreaterThan(10_000);
    expect(stages).toBeGreaterThan(300);
    expect(overs).toBeGreaterThan(150);
    expect(seen.size).toBe(7);
  }, 120_000);

  it('only fails a stage when nothing could still score', () => {
    let fails = 0;
    for (let run = 0; run < 120; run++) {
      const r = { rng: run + 1 };
      let s = engine.newRun(config(`end${run}`, { companion: COMPANION_IDS[run % 12] })).state;
      s.stage.target = 1e9;
      while (s.stage.status === 'playing') s = engine.apply(s, choose(s, r)).state;
      fails++;
      const { plays, pops, freePop, board } = s.stage;
      expect(plays === 0 || board.every(Boolean)).toBe(true);
      expect((pops === 0 && !freePop) || !hasGoo(s.stage)).toBe(true);
    }
    expect(fails).toBe(120);
  });
});
