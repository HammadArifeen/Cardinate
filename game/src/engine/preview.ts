import type { Cell, Group, PipPos, PlacePreview, PopPreview, RunState, Tile } from '../contract/types';
import { M, SLICK_POP, SLICK_TIER, TIERS } from './balance';
import { biggest, cellIndex, inBoard } from './grid';
import { mut } from './mutations';
import { cellBonus, gooMult, gridOf, playBase, playFactor } from './resolve';

const threshold = (s: RunState, tier: number): number => Math.ceil(TIERS[tier].at * (mut(s, 'bigbang') ? M.bigbang : 1));

export interface PopFacts { group: Group; mult: number; tier: number; tierMult: number; points: number; slick: number; nextTierAt: number | null }

/** Everything a pop would do in points, or null if there is no goo there. */
export function popFacts(s: RunState, at: PipPos): PopFacts | null {
  const group = gridOf(s).groupAt(at);
  if (!group) return null;
  let sized = 0;
  while (sized + 1 < TIERS.length && group.size >= threshold(s, sized + 1)) sized++;
  const tier = Math.min(TIERS.length - 1, sized + (s.stage.freePop ? 1 : 0));
  const mult = 1 + gooMult(s, s.stage.board, group) + (mut(s, 'snowball') ? s.stage.popsUsed : 0);
  return {
    group, mult, tier, tierMult: TIERS[tier].mult,
    points: group.size * mult * TIERS[tier].mult,
    slick: sized >= SLICK_TIER ? SLICK_POP + group.zings : 0,
    nextTierAt: sized + 1 < TIERS.length ? threshold(s, sized + 1) : null,
  };
}

export function previewPop(s: RunState, at: PipPos): PopPreview | null {
  if (!(at.gx >= 0 && at.gx < 15 && at.gy >= 0 && at.gy < 15)) return null;
  const f = popFacts(s, at);
  const st = s.stage;
  return f && { ...f, ok: s.phase.t === 'stage' && st.status === 'playing' && (st.pops > 0 || st.freePop), tierName: TIERS[f.tier].name };
}

const NOTHING: PlacePreview = { ok: false, links: [], groupPips: [], size: 0, mult: 0, points: 0 };

/** First activation of `tile` dropped on `cell`: exactly what the play's first scores will add up to. */
export function previewTile(s: RunState, tile: Tile, cell: Cell): PlacePreview {
  const st = s.stage;
  const at = inBoard(cell.cx, cell.cy) ? cellIndex(cell) : -1;
  if (at < 0 || st.board[at] || st.plays <= 0 || st.status !== 'playing' || s.phase.t !== 'stage') return NOTHING;
  const board = st.board.slice();
  board[at] = tile;
  const grid = gridOf(s, board);
  const groups = grid.groupsAtCell(at);
  const base = playBase(s, st.playsUsed + 1) + cellBonus(s, at), factor = playFactor(s, st.playsUsed + 1);
  const mults = groups.map((g) => (base + gooMult(s, board, g)) * factor);
  return {
    ok: true,
    links: grid.links(at),
    groupPips: groups.flatMap((g) => g.pips.map(({ gx, gy }) => ({ gx, gy }))),
    size: biggest(groups)?.size ?? 0,
    mult: Math.max(0, ...mults),
    points: groups.reduce((sum, g, i) => sum + g.size * mults[i], 0),
  };
}

export function previewPlace(s: RunState, hand: number, cell: Cell): PlacePreview {
  const tile = s.stage.hand[hand];
  return tile ? previewTile(s, tile, cell) : NOTHING;
}
