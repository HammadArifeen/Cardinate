import type { Cell, Dir, Group, GroupPip, Pip, PipPos, StageState, Tile } from '../contract/types';
import { BOARD } from './balance';

export const SIDE = BOARD * 3;
export const DIRS: readonly { dx: number; dy: number }[] = [{ dx: 0, dy: -1 }, { dx: 1, dy: 0 }, { dx: 0, dy: 1 }, { dx: -1, dy: 0 }];
export const ALL_DIRS: readonly Dir[] = [0, 1, 2, 3];

export const cellIndex = (c: Cell): number => c.cy * BOARD + c.cx;
export const cellAt = (i: number): Cell => ({ cx: i % BOARD, cy: Math.floor(i / BOARD) });
export const inBoard = (cx: number, cy: number): boolean => cx >= 0 && cy >= 0 && cx < BOARD && cy < BOARD;
export const step = (i: number, d: Dir, n = 1): number => {
  const cx = (i % BOARD) + DIRS[d].dx * n, cy = Math.floor(i / BOARD) + DIRS[d].dy * n;
  return inBoard(cx, cy) ? cy * BOARD + cx : -1;
};
export const neighbours = (i: number): number[] => ALL_DIRS.map((d) => step(i, d)).filter((j) => j >= 0);

export const pipPos = (cell: number, pip: number): PipPos => ({ gx: (cell % BOARD) * 3 + (pip % 3), gy: Math.floor(cell / BOARD) * 3 + Math.floor(pip / 3) });
export const pipCell = (p: PipPos): number => Math.floor(p.gy / 3) * BOARD + Math.floor(p.gx / 3);
export const pipIndex = (p: PipPos): number => (p.gy % 3) * 3 + (p.gx % 3);
const pipId = (cell: number, pip: number): number => {
  const p = pipPos(cell, pip);
  return p.gy * SIDE + p.gx;
};

const NEAR4: number[][] = [], NEAR8: number[][] = [], CELL_OF: number[] = [];
for (let g = 0; g < SIDE * SIDE; g++) {
  const x = g % SIDE, y = Math.floor(g / SIDE);
  const near = (list: number[][]) => list.map(([dx, dy]) => [x + dx, y + dy]).filter(([a, b]) => a >= 0 && b >= 0 && a < SIDE && b < SIDE).map(([a, b]) => b * SIDE + a);
  const orth = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  NEAR4.push(near(orth));
  NEAR8.push(near([...orth, [1, -1], [1, 1], [-1, 1], [-1, -1]]));
  CELL_OF.push(Math.floor(y / 3) * BOARD + Math.floor(x / 3));
}

/** Flat 15x15 snapshot of the board used for every connectivity question. */
export class Grid {
  readonly pips = new Uint8Array(SIDE * SIDE);
  private readonly near: number[][];
  constructor(board: readonly (Tile | null)[], private readonly foam: readonly number[], diagonal: boolean) {
    this.near = diagonal ? NEAR8 : NEAR4;
    board.forEach((t, c) => { if (t) t.pips.forEach((p, i) => { if (p) this.pips[pipId(c, i)] = p; }); });
  }
  private joined(a: number, b: number): boolean {
    const ca = CELL_OF[a], cb = CELL_OF[b];
    return ca === cb || !(this.foam[ca] || this.foam[cb]);
  }
  group(origin: number): Group {
    const order = new Map<number, number>([[origin, 0]]);
    const pips: GroupPip[] = [];
    let zings = 0;
    for (const [g, o] of order) {
      const pip = this.pips[g] as Pip;
      if (pip === 2) zings++;
      pips.push({ gx: g % SIDE, gy: Math.floor(g / SIDE), pip, order: o });
      for (const n of this.near[g]) if (this.pips[n] && !order.has(n) && this.joined(g, n)) order.set(n, o + 1);
    }
    return { pips, size: pips.length, zings };
  }
  groupAt(p: PipPos): Group | null {
    const g = p.gy * SIDE + p.gx;
    return this.pips[g] ? this.group(g) : null;
  }
  /** Distinct goos touching one cell, each measured from its pip nearest the tile's centre. */
  groupsAtCell(cell: number): Group[] {
    const seen = new Set<number>(), out: Group[] = [];
    for (const i of [4, 1, 5, 7, 3, 0, 2, 8, 6]) {
      const g = pipId(cell, i);
      if (!this.pips[g] || seen.has(g)) continue;
      const group = this.group(g);
      for (const p of group.pips) seen.add(p.gy * SIDE + p.gx);
      out.push(group);
    }
    return out;
  }
  groups(): Group[] {
    const seen = new Set<number>(), out: Group[] = [];
    for (let g = 0; g < this.pips.length; g++) {
      if (!this.pips[g] || seen.has(g)) continue;
      const group = this.group(g);
      for (const p of group.pips) seen.add(p.gy * SIDE + p.gx);
      out.push(group);
    }
    return out;
  }
  /** Pip pairs joining `cell` to its surroundings. */
  links(cell: number): { a: PipPos; b: PipPos }[] {
    const out: { a: PipPos; b: PipPos }[] = [];
    for (let i = 0; i < 9; i++) {
      const g = pipId(cell, i);
      if (!this.pips[g]) continue;
      for (const n of this.near[g]) {
        if (this.pips[n] && CELL_OF[n] !== cell && this.joined(g, n)) out.push({ a: { gx: g % SIDE, gy: Math.floor(g / SIDE) }, b: { gx: n % SIDE, gy: Math.floor(n / SIDE) } });
      }
    }
    return out;
  }
}

export const hasGoo = (st: StageState): boolean => st.board.some((t) => t !== null && t.pips.some((p) => p > 0));
export const groupCells = (g: Group): number[] => [...new Set(g.pips.map(pipCell))];
export const touchedPips = (links: { b: PipPos }[]): number => new Set(links.map((l) => l.b.gy * SIDE + l.b.gx)).size;
export const biggest = (groups: Group[]): Group | null => groups.reduce<Group | null>((m, g) => (!m || g.size > m.size ? g : m), null);
