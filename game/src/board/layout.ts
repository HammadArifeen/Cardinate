export interface Layout {
  w: number; h: number; dpr: number;
  /** the canvases reach this far above and below the host so droplets and big words are not cut off */
  bleed: number;
  bx: number; by: number; side: number; cell: number; pitch: number;
  /** hand tile side / board tile side at 3 tiles */
  handScale: number; trayY: number; trayH: number;
}
const PAD = 12, SHELF = 10;

export function computeLayout(w: number, h: number, dpr: number): Layout {
  const minGap = 16, foot = 8, top = 8;
  const fixed = top + minGap + SHELF * 2 + foot;
  const side = Math.floor(Math.max(120, Math.min(w - PAD * 2, 640, (h - fixed) / 1.2)) / 15) * 15;
  const cell = side / 5;
  let spare = h - fixed - side - cell;
  const grow = Math.min(cell * 0.16, Math.max(0, spare * 0.4));
  spare = Math.max(0, spare - grow);
  const gap = minGap + Math.min(32, spare * 0.4);
  spare = Math.max(0, spare - (gap - minGap));
  const by = Math.round(top + spare * 0.35);
  const trayH = cell + grow + SHELF * 2;
  return {
    w, h, dpr, bleed: 72, bx: Math.round((w - side) / 2), by, side, cell, pitch: cell / 3,
    handScale: (cell + grow) / cell, trayY: by + side + gap, trayH,
  };
}
export const cellX = (l: Layout, cx: number) => l.bx + (cx + 0.5) * l.cell;
export const cellY = (l: Layout, cy: number) => l.by + (cy + 0.5) * l.cell;

/** scale of hand tiles when n of them share the tray */
export function handTileScale(l: Layout, n: number): number {
  const room = Math.min(l.w - PAD * 2, l.side + 40) - SHELF * 2;
  return Math.min(l.handScale, (room - (n - 1) * 8) / n / l.cell);
}
export function handSlotX(l: Layout, i: number, n: number): number {
  const s = handTileScale(l, n) * l.cell;
  const room = Math.min(l.w - PAD * 2, l.side + 40) - SHELF * 2;
  const step = n > 1 ? Math.min((room - s) / (n - 1), s * 1.42) : 0;
  return l.w / 2 + (i - (n - 1) / 2) * step;
}
