/** Shared by the meta tests: an in-memory store, a settable clock and finished-game builders. */
import type { CompanionId, RunState, RunStats } from '../contract/types';
import type { Storage } from './save';

export function memoryStore() {
  const data = new Map<string, string>();
  const storage: Storage = {
    get: async (k) => data.get(k) ?? null,
    set: async (k, v) => { data.set(k, v); },
    remove: async (k) => { data.delete(k); },
  };
  return { data, storage };
}

/** Local time, so the tests hold in every time zone. */
export function testClock(y: number, m: number, d: number, h = 12) {
  let t = new Date(y, m - 1, d, h).getTime();
  return {
    now: () => t,
    set: (yy: number, mm: number, dd: number, hh = 12) => { t = new Date(yy, mm - 1, dd, hh).getTime(); },
    addDays: (n: number, h2?: number) => { const c = new Date(t); c.setDate(c.getDate() + n); if (h2 !== undefined) c.setHours(h2, 0, 0, 0); t = c.getTime(); },
    addMs: (n: number) => { t += n; },
  };
}

let serial = 0;
export interface GameOpts { mode?: RunState['mode']; seed?: string; stats?: Partial<RunStats>; companion?: CompanionId; grime?: number; won?: boolean; revived?: boolean }
export function finished(o: GameOpts = {}): RunState {
  const stats: RunStats = {
    score: 500, plays: 20, pops: 6, biggestGoo: 18, biggestPop: 120, bestPlay: 60, stagesCleared: 2, bossesBeaten: 0, crumbsEarned: 12, bonusDone: 1,
    pipsScored: 300, zingsScored: 5, tilesBlown: 0, feds: 0, ...o.stats,
  };
  return {
    v: 1, mode: o.mode ?? 'run', seed: o.seed ?? `t${++serial}`, rng: 1, nextUid: 1, grime: o.grime ?? 0, deck: [], mutations: [], crumbs: 0,
    stage: {
      mode: o.mode === 'daily' ? 'daily' : 'stage', index: stats.stagesCleared, world: 0, target: 100, score: 0, board: Array(25).fill(null), foam: Array(25).fill(0), hand: [], drawPile: [], discard: [],
      plays: 0, pops: 0, tosses: 0, playsUsed: 10, popsUsed: 3, cleaner: null, bonus: null, freePop: false, slick: 0, biggestGoo: 0, biggestPop: 0, bestPlay: 0, status: 'failed', revived: o.revived ?? false,
    },
    grimyNext: false, carry: { tosses: 0, plays: 0 }, ability: { companion: o.companion ?? 'blip', level: 1, charge: 0, need: 30, ready: false },
    phase: { t: 'over', won: o.won ?? false }, stats, x: {},
  };
}
