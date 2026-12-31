import { describe, expect, it } from 'vitest';
import type { Dir, MutationId, Tile, TileKind } from '../contract/types';
import { OOZE_CAP, RUN_STAGES, SLIP_STEPS, STRETCHY_OOZES, TARGETS } from './balance';
import { DIRS } from './grid';
import { engine } from './index';
import { act, find, FULL, scene, tile } from './testkit';
import { randomSpecial, rotateTimes, starterDeck } from './tiles';

/** No chain of special tiles may clear a stage by itself: every way 2 or 3 of them can feed each other, on an empty board. */
const KINDS: TileKind[] = ['spinR', 'spinL', 'shove', 'slurp', 'spill', 'spark'];
type XY = readonly [number, number];
const PAIRS: XY[][] = [[[2, 2], [3, 2]], [[1, 2], [3, 2]]];
const TRIPLES: XY[][] = [[[1, 2], [2, 2], [3, 2]], [[2, 2], [3, 2], [2, 3]], [[0, 2], [2, 2], [3, 2]], [[1, 2], [3, 2], [3, 3]]];
/** Special tiles come with 0, 2 or 3 pips; before stage 3 none of them can hold a Zing. */
const PLAIN = ['... ... ...', '... XX. ...', '... XXX ...', '.X. .X. .X.', '... XX. .X.', '.X. XX. ...'];
const ZINGY = PLAIN.slice(2).map((a) => a.replace('X', '*'));

const key = ([x, y]: XY): string => `${x},${y}`;
/** Directions in which a tile has another one 1 or 2 cells away. */
const useful = (cells: readonly XY[], i: number): Dir[] => ([0, 1, 2, 3] as Dir[]).filter((d) =>
  [1, 2].some((n) => cells.some((c) => key(c) === key([cells[i][0] + DIRS[d].dx * n, cells[i][1] + DIRS[d].dy * n]))));

/** Best score of dropping any one of these tiles after the others. */
function bestPlay(cells: readonly XY[], tiles: Tile[], mutations: MutationId[] = []): number {
  return Math.max(...cells.map(([cx, cy], last) => {
    const board = Object.fromEntries(cells.flatMap((c, i) => (i === last ? [] : [[key(c), tiles[i]]])));
    return act(scene({ board, hand: [tiles[last]], mutations }), { t: 'place', hand: 0, cell: { cx, cy } }).state.stage.score;
  }));
}
function strongest(layouts: XY[][], arts: string[]): number {
  let top = 0;
  for (const cells of layouts) {
    const mixes = cells.reduce<TileKind[][]>((all) => all.flatMap((m) => KINDS.map((k) => [...m, k])), [[]]);
    for (const mix of mixes) for (const art of arts) top = Math.max(top, bestPlay(cells, mix.map((k, i) => tile(art, k, useful(cells, i)))));
  }
  return top;
}

describe('chains', () => {
  it('two specials never clear a stage by themselves', () => {
    expect(strongest(PAIRS, PLAIN)).toBeLessThan(TARGETS[1]); // the starter deck holds one, so stage 2 is the first with two
    expect(strongest(PAIRS, ZINGY)).toBeLessThan(TARGETS[2]);
  });
  it('nor do three', () => {
    expect(strongest(TRIPLES, PLAIN)).toBeLessThan(TARGETS[2]);
    expect(strongest(TRIPLES, ZINGY)).toBeLessThan(TARGETS[3]);
  }, 60_000);
  it('nor do any that a run really deals, stage by stage', () => {
    const r = { rng: 5, nextUid: 50_000 };
    for (let index = 1; index < RUN_STAGES; index++) {
      for (let i = 0; i < 400; i++) {
        const cells = [...PAIRS, ...TRIPLES][i % 6];
        const tiles = cells.map((_, k) => {
          const t = k || index > 3 ? randomSpecial(r, (index - 1) / (RUN_STAGES - 1)) : starterDeck(r).find((d) => d.kind !== 'plain')!;
          const aim = (n: number) => rotateTimes(t, n).dirs.filter((d) => useful(cells, k).includes(d)).length;
          return rotateTimes(t, [0, 1, 2, 3].reduce((m, n) => (aim(n) > aim(m) ? n : m), 0));
        });
        expect(bestPlay(cells, tiles)).toBeLessThan(TARGETS[index]);
      }
    }
  }, 60_000);

  const loop = (mutations: MutationId[]) =>
    act(scene({ board: { '3,2': tile('... ... ...', 'spark', [3, 2]), '3,3': tile(FULL) }, hand: [tile('... ... ...', 'spark', [1])], mutations }), { t: 'place', hand: 0, cell: { cx: 2, cy: 2 } });
  it('let each tile ooze a set number of times per play, and one more with Extra Stretchy', () => {
    for (const [mutations, cap] of [[[], OOZE_CAP], [['stretchy'], OOZE_CAP + STRETCHY_OOZES]] as [MutationId[], number][]) {
      const times = new Map<string, number>();
      for (const { cell } of find(loop(mutations).events, 'activate')) times.set(key([cell.cx, cell.cy]), (times.get(key([cell.cx, cell.cy])) ?? 0) + 1);
      expect([...times.values()]).toEqual([cap, cap, cap]);
    }
  });
  it('slip only when they were long, and keep every point', () => {
    const r = loop([]);
    expect(find(r.events, 'activate')).toHaveLength(SLIP_STEPS);
    expect(find(r.events, 'slipped')).toHaveLength(1);
    expect(r.state.stage.score).toBe(find(r.events, 'score').reduce((n, e) => n + e.points, 0));
    const short = act(scene({ board: { '3,2': tile('XX. ... ...', 'spark', [3]) }, hand: [tile('... ... ...', 'spark', [1])] }), { t: 'place', hand: 0, cell: { cx: 2, cy: 2 } });
    expect(find(short.events, 'activate')).toHaveLength(4);
    expect(find(short.events, 'slipped')).toHaveLength(0);
  });
  it('start afresh with every play', () => {
    const s = loop([]).state;
    s.stage.hand = [tile('... X.. ...')];
    expect(find(act(s, { t: 'place', hand: 0, cell: { cx: 4, cy: 3 } }).events, 'score').length).toBeGreaterThan(0);
  });
  it('says so in one line', () => {
    expect(engine.mutations.stretchy.text).toBe('Each tile can ooze 3 times in one play instead of 2.');
  });
});
