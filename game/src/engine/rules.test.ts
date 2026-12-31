import { describe, expect, it } from 'vitest';
import type { Tile } from '../contract/types';
import { FIZZ_POINTS, FOAM_PLAYS, SLICK_POP, TIERS } from './balance';
import { cellIndex } from './grid';
import { engine } from './index';
import { act, at, config, find, FULL, newRun, pip, scene, tile } from './testkit';
import { fuseTiles, isSpecial, pipCount, rotateTile, starterDeck, tileInfo } from './tiles';

const RIGHT = tile('... .XX ...'), LEFT = tile('... XX. ...');

describe('connecting and scoring', () => {
  it('joins orthogonal neighbours across tiles and never diagonals', () => {
    const s = scene({ board: { '1,2': RIGHT }, hand: [LEFT] });
    const r = act(s, { t: 'place', hand: 0, cell: { cx: 2, cy: 2 } });
    expect(find(r.events, 'score')).toHaveLength(1);
    expect(find(r.events, 'score')[0]).toMatchObject({ mult: 1, points: 4, total: 4, group: { size: 4 } });
    const diagonal = scene({ board: { '1,1': tile('... ... ..X') }, hand: [tile('X.. ... ...')] });
    expect(engine.previewPlace(diagonal, 0, { cx: 2, cy: 2 })).toMatchObject({ size: 1, points: 1, links: [] });
  });
  it('scores every distinct goo that touches the tile, each once', () => {
    const s = scene({ board: { '1,2': RIGHT, '3,2': LEFT }, hand: [tile('... X.X ...')] });
    const r = act(s, { t: 'place', hand: 0, cell: { cx: 2, cy: 2 } });
    expect(find(r.events, 'score').map((e) => e.points)).toEqual([3, 3]);
    expect(r.state.stage.bestPlay).toBe(6);
  });
  it('adds 1 mult per Zing in the goo', () => {
    const s = scene({ board: { '1,2': tile('... .** ...') }, hand: [LEFT] });
    expect(find(act(s, { t: 'place', hand: 0, cell: { cx: 2, cy: 2 } }).events, 'score')[0]).toMatchObject({ mult: 3, points: 12 });
  });
  it('orders group pips by distance from the played tile', () => {
    const s = scene({ board: { '1,2': tile('... XXX ...') }, hand: [tile('... XXX ...')] });
    const { group } = find(act(s, { t: 'place', hand: 0, cell: { cx: 2, cy: 2 } }).events, 'score')[0];
    expect(group.pips[0]).toMatchObject({ gx: 7, gy: 7, order: 0 });
    expect(Math.max(...group.pips.map((p) => p.order))).toBe(4);
  });
  it('previews exactly what the first activation scores', () => {
    const s = scene({ board: { '1,2': tile('... .*X .o.'), '2,1': tile('XXX XX. X..') }, hand: [tile('X.X XXX ...')], mutations: ['bullseye', 'starter', 'fusewarm'] });
    const p = engine.previewPlace(s, 0, { cx: 2, cy: 2 });
    const r = act(s, { t: 'place', hand: 0, cell: { cx: 2, cy: 2 } });
    expect(p.points).toBe(find(r.events, 'score').reduce((n, e) => n + e.points, 0));
    expect(p.links.length).toBeGreaterThan(1);
  });
  it('eats Crumbs once', () => {
    const s = scene({ hand: [tile('... .cX ...'), LEFT] });
    const a = act(s, { t: 'place', hand: 0, cell: { cx: 2, cy: 2 } });
    expect(a.state.crumbs).toBe(1);
    expect(at(a.state, 2, 2)!.pips[4]).toBe(1);
    expect(act(a.state, { t: 'place', hand: 0, cell: { cx: 3, cy: 2 } }).state.crumbs).toBe(1);
  });
});

describe('Fizz', () => {
  const lit = () => act(scene({ hand: [tile('... .oX ...'), LEFT, LEFT] }), { t: 'place', hand: 0, cell: { cx: 2, cy: 2 } }).state;
  it('lights first and blows its tile on the second scoring', () => {
    const s = lit();
    expect(at(s, 2, 2)!.lit).toEqual([4]);
    const r = act(s, { t: 'place', hand: 0, cell: { cx: 3, cy: 2 } });
    expect(find(r.events, 'blow')).toMatchObject([{ cell: { cx: 2, cy: 2 }, points: FIZZ_POINTS }]);
    expect(at(r.state, 2, 2)).toBeNull();
    expect(at(r.state, 3, 2)).not.toBeNull();
  });
  it('stays lit when its tile is spun', () => {
    const s = lit();
    s.stage.board[cellIndex({ cx: 1, cy: 2 })] = null;
    s.stage.hand[0] = tile('... ... ...', 'spinR', [1]);
    const spun = act(s, { t: 'place', hand: 0, cell: { cx: 1, cy: 2 } });
    expect(find(spun.events, 'spin')[0].tile.lit).toEqual([4]);
    expect(find(spun.events, 'blow')).toHaveLength(1); // the spin re-activated it
  });
  it('goes to the discard as its pristine deck copy', () => {
    const s = scene();
    const mine = s.deck[0];
    s.stage.board[12] = { ...mine, pips: [3, 0, 0, 0, 1, 1, 0, 0, 0], lit: [0] };
    s.stage.board[12]!.pips[1] = 1;
    s.stage.hand = [LEFT];
    const r = act(s, { t: 'place', hand: 0, cell: { cx: 3, cy: 2 } });
    expect(find(r.events, 'blow')).toHaveLength(1);
    expect(r.state.stage.discard.find((t) => t.uid === mine.uid)).toEqual(mine);
  });
});

describe('special tiles', () => {
  const play = (special: Tile, board: Record<string, Tile>) => act(scene({ board, hand: [special] }), { t: 'place', hand: 0, cell: { cx: 2, cy: 2 } });
  it('spins and re-activates at +1', () => {
    const r = play(tile('... ... ...', 'spinR', [1]), { '3,2': tile('X.. XX. ...') });
    expect(at(r.state, 3, 2)!.pips).toEqual([0, 1, 1, 0, 1, 0, 0, 0, 0]);
    expect(find(r.events, 'score')).toMatchObject([{ mult: 2, points: 6 }]);
    expect(at(play(tile('... ... ...', 'spinL', [1]), { '3,2': tile('X.. ... ...') }).state, 3, 2)!.pips[6]).toBe(1);
  });
  it('shoves one cell, unless blocked, and always re-activates', () => {
    const r = play(tile('... ... ...', 'shove', [0, 1]), { '3,2': LEFT, '4,2': LEFT, '2,1': LEFT });
    expect(at(r.state, 2, 0)).not.toBeNull();
    expect(at(r.state, 3, 2)).not.toBeNull();
    expect(find(r.events, 'move')).toHaveLength(1);
    expect(find(r.events, 'activate')).toHaveLength(3);
  });
  it('slurps from up to 2 cells away', () => {
    const r = play(tile('... ... ...', 'slurp', [0, 1, 3]), { '4,2': LEFT, '2,1': LEFT });
    expect(at(r.state, 3, 2)).not.toBeNull();
    expect(at(r.state, 2, 1)).not.toBeNull();
  });
  it('spills at the nearest pip', () => {
    const r = play(tile('... ... ...', 'spill', [1]), { '3,2': tile('... .X. ...') });
    expect(find(r.events, 'pipSet')).toMatchObject([{ at: pip(3, 2, 3), pip: 1, why: 'spill' }]);
  });
  it('sparks at +2', () => {
    expect(find(play(tile('... ... ...', 'spark', [1]), { '3,2': LEFT }).events, 'score')).toMatchObject([{ mult: 3 }]);
  });
});

describe('pop', () => {
  const sizes = [5, 9, 18, 27, 36, 63];
  it.each(sizes)('pays size x mult x tier for %i pips', (n) => {
    const board: Record<string, Tile> = {};
    for (let i = 0; i < Math.floor(n / 9); i++) board[`${i % 5},${Math.floor(i / 5)}`] = tile(FULL);
    if (n % 9) board['0,4'] = tile('XXX XX. ...');
    const s = scene({ board });
    const g = pip(0, n % 9 ? 4 : 0, 0);
    const tier = TIERS.reduce((m, t, i) => (n >= t.at ? i : m), 0);
    const p = engine.previewPop(s, g)!;
    expect(p).toMatchObject({ ok: true, tier, points: n * TIERS[tier].mult, slick: n >= 10 ? SLICK_POP : 0, nextTierAt: TIERS[tier + 1]?.at ?? null });
    const r = act(s, { t: 'pop', at: g });
    expect(r.state.stage).toMatchObject({ score: p.points, pops: s.stage.pops - 1, plays: s.stage.plays, slick: n >= 10 ? SLICK_POP : 0, playsUsed: 0 });
    expect(r.state.stage.board.every((t) => !t)).toBe(true);
  });
  it('keeps tiles with goo left and clears pipless neighbours', () => {
    const s = scene({ board: { '2,2': tile('X.. ... ..X'), '3,2': tile('... ... ...'), '2,3': tile('... ... ...', 'spark', [1]), '0,0': tile('... ... ...') } });
    const r = act(s, { t: 'pop', at: pip(2, 2, 0) });
    expect(at(r.state, 2, 2)!.pips.filter(Boolean)).toHaveLength(1);
    expect(at(r.state, 3, 2)).toBeNull();
    expect(at(r.state, 2, 3)).toBeNull();
    expect(at(r.state, 0, 0)).not.toBeNull();
  });
  it('is refused on empty pips or without pops', () => {
    const s = scene({ board: { '2,2': LEFT } });
    expect(engine.apply(s, { t: 'pop', at: pip(0, 0, 0) }).error).toBeTruthy();
    s.stage.pops = 0;
    const r = engine.apply(s, { t: 'pop', at: pip(2, 2, 4) });
    expect(r).toMatchObject({ error: 'Out of pops.', events: [] });
    expect(r.state).toBe(s);
  });
});

describe('foam', () => {
  it('seals a cell at its edges until it wears off', () => {
    const s = scene({ board: { '1,2': RIGHT, '2,2': LEFT }, hand: [LEFT, LEFT, LEFT] });
    expect(engine.groups(s)).toHaveLength(1);
    s.stage.foam[cellIndex({ cx: 2, cy: 2 })] = FOAM_PLAYS;
    expect(engine.groups(s)).toHaveLength(2);
    let n = s, off = 0;
    for (let i = 0; i < FOAM_PLAYS; i++) {
      const r = act(n, { t: 'place', hand: 0, cell: { cx: i, cy: 0 } });
      off += find(r.events, 'foam').length;
      n = r.state;
    }
    expect(off).toBe(1);
    expect(engine.groups(n).some((g) => g.size === 4)).toBe(true);
  });
});

describe('hand, tosses and the end of a stage', () => {
  it('rotates freely and refuses taken cells', () => {
    const s = scene({ hand: [tile('XX. ... ...', 'spill', [1])], board: { '2,2': LEFT } });
    const r = act(s, { t: 'rotate', hand: 0 });
    expect(r.state.stage.hand[0]).toMatchObject({ pips: [0, 0, 1, 0, 0, 1, 0, 0, 0], dirs: [2] });
    expect(engine.apply(s, { t: 'place', hand: 0, cell: { cx: 2, cy: 2 } }).error).toBeTruthy();
    expect(engine.previewPlace(s, 0, { cx: 2, cy: 2 }).ok).toBe(false);
  });
  it('tosses the whole hand', () => {
    const s = newRun();
    const r = act(s, { t: 'toss' });
    expect(r.state.stage.tosses).toBe(s.stage.tosses - 1);
    expect(r.state.stage.hand.map((t) => t.uid)).not.toEqual(expect.arrayContaining(s.stage.hand.map((t) => t.uid)));
    expect(r.state.stage.discard).toHaveLength(3);
  });
  it('never deals a hand of only specials while a normal tile is left', () => {
    for (let i = 0; i < 60; i++) {
      const s = newRun(`hand${i}`);
      s.deck.forEach((t, k) => { if (k > 1) { t.kind = 'spark'; t.dirs = [0]; } });
      s.stage.target = 1;
      let n = act(s, { t: 'place', hand: 0, cell: { cx: 2, cy: 2 } }).state;
      while (n.phase.t !== 'stage') n = act(n, n.phase.t === 'draft' ? { t: 'draftSkip' } : n.phase.t === 'doors' ? { t: 'door', index: 0 } : n.phase.t === 'shop' ? { t: 'shopLeave' } : n.phase.t === 'lab' ? { t: 'labSkip' } : n.phase.t === 'event' ? { t: 'eventLeave' } : { t: 'mutationPick', index: 0 }).state;
      expect(n.stage.hand.some((t) => !isSpecial(t))).toBe(true);
    }
  });
  it('keeps the stage alive while a pop is possible, then offers one revive', () => {
    const s = scene({ hand: [LEFT, LEFT, LEFT] });
    s.stage.plays = 1;
    s.stage.pops = 1;
    const a = act(s, { t: 'place', hand: 0, cell: { cx: 2, cy: 2 } }).state;
    expect(a.stage.status).toBe('playing');
    const b = act(a, { t: 'pop', at: pip(2, 2, 4) });
    expect(b.state.stage.status).toBe('failed');
    expect(find(b.events, 'failed')).toEqual([{ e: 'failed', canRevive: true }]);
    const c = act(b.state, { t: 'revive' }).state;
    expect(c.stage).toMatchObject({ status: 'playing', plays: 3, pops: 1, revived: true });
    const d = act(c, { t: 'giveUp' }).state;
    expect(d.phase).toEqual({ t: 'over', won: false });
  });
  it('giving up when out of plays still offers the revive; giving up earlier does not', () => {
    const s = scene({ board: { '2,2': LEFT }, hand: [LEFT] });
    expect(act(s, { t: 'giveUp' }).state.phase).toEqual({ t: 'over', won: false });
    s.stage.plays = 0;
    const r = act(s, { t: 'giveUp' });
    expect(find(r.events, 'failed')).toEqual([{ e: 'failed', canRevive: true }]);
    expect(r.state).toMatchObject({ phase: { t: 'stage' }, stage: { status: 'failed' } });
    expect(act(r.state, { t: 'finish' }).state.phase).toEqual({ t: 'over', won: false });
    const again = act(r.state, { t: 'revive' }).state;
    again.stage.plays = 0;
    expect(act(again, { t: 'giveUp' }).state.phase).toEqual({ t: 'over', won: false });
  });
  it('waits for a ready ability that could still score', () => {
    const s = scene({ hand: [LEFT], run: { companion: 'gulp' } });
    s.stage.plays = 1;
    s.stage.pops = 0;
    s.ability.ready = true;
    const a = act(s, { t: 'place', hand: 0, cell: { cx: 2, cy: 2 } }).state;
    expect(a.stage.status).toBe('playing');
    expect(act(a, { t: 'ability', target: { cell: { cx: 2, cy: 2 } } }).state.stage).toMatchObject({ status: 'playing', plays: 1 });
  });
  it('clears at once, pays for unused plays, and floods at twice the target', () => {
    const s = scene({ board: { '1,2': tile(FULL) }, hand: [tile(FULL)] });
    s.stage.target = 9;
    const r = act(s, { t: 'place', hand: 0, cell: { cx: 2, cy: 2 } });
    expect(find(r.events, 'cleared')).toMatchObject([{ flooded: true, unusedPlays: s.stage.plays - 1 }]);
    expect(r.state.phase.t).toBe('draft');
    expect(r.state.crumbs).toBe(find(r.events, 'cleared')[0].crumbs);
  });
  it('still draws when every deck tile is on the board', () => {
    const s = scene({ hand: [LEFT, LEFT, LEFT] });
    s.stage.drawPile = [];
    const n = act(s, { t: 'place', hand: 0, cell: { cx: 0, cy: 0 } }).state;
    expect(n.stage.hand).toHaveLength(3);
    expect(s.deck.map((t) => t.uid)).not.toContain(n.stage.hand[2].uid);
  });
});

describe('tiles', () => {
  it('rotating four times is a no-op', () => {
    const t = { ...tile('Xo. .*. ..c', 'shove', [0, 3]), lit: [1] };
    let r = t;
    for (let i = 0; i < 4; i++) r = rotateTile(r, true);
    expect(r).toEqual(t);
    expect(rotateTile(rotateTile(t, true), false)).toEqual(t);
  });
  it('starts with 12 connected tiles: one Zing, one special', () => {
    const deck = starterDeck({ rng: 1, nextUid: 1 });
    expect(deck).toHaveLength(12);
    expect(deck.filter(isSpecial)).toHaveLength(1);
    expect(deck.filter((t) => t.pips.includes(2))).toHaveLength(1);
    expect(deck.filter((t) => !isSpecial(t)).every((t) => pipCount(t) === 4)).toBe(true);
  });
  it('fuses to the union, keeping the stronger pip and the fancier kind', () => {
    const f = fuseTiles(tile('XX. .o. ...', 'spill', [1]), tile('*.. .*. ..X', 'spark', [2]));
    expect(f).toMatchObject({ pips: [2, 1, 0, 0, 2, 0, 0, 0, 1], kind: 'spark', dirs: [2] });
    expect(fuseTiles(tile('...  ... ...', 'spark', [1]), tile('... ... ...', 'spark', [2])).dirs).toEqual([1, 2]);
  });
  it('describes every kind', () => {
    for (const k of ['plain', 'spinR', 'spinL', 'shove', 'slurp', 'spill', 'spark'] as const) {
      const { name, text } = tileInfo(tile('XX. ... ...', k, [1]));
      expect(name && text.length <= 90).toBeTruthy();
    }
  });
});

describe('tutorial', () => {
  it('three obvious drags make a goo of 15 and a pop clears the stage', () => {
    let { state: s } = engine.newRun(config('any', { tutorial: true }));
    for (const cell of [{ cx: 2, cy: 2 }, { cx: 3, cy: 2 }, { cx: 2, cy: 3 }]) {
      s = act(s, { t: 'place', hand: 0, cell }).state;
      expect(s.stage.status).toBe('playing');
    }
    expect(engine.groups(s)[0].size).toBe(15);
    expect(act(s, { t: 'pop', at: pip(2, 2, 4) }).state.stage.status).toBe('cleared');
  });
});
