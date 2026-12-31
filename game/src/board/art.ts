/** Stateless Canvas2D drawing in the Glaze style. Everything is centred on the origin unless it takes x,y. */
import type { Dir, Tile } from '../contract/types';
import { CRUMB, INK, RUBBER, RUBBER_DARK, type WorldTheme } from '../contract/theme';
import { CRUMB_SHAPE, GLYPHS, GLYPH_SCALE, TAB_EDGE, TILE_BAND, TILE_RADIUS, ZING, tabFor } from '../art/glyphs';
import type { Spot } from './bubble';
import { TAU, clamp, mix } from './util';

export type G = CanvasRenderingContext2D;
export const FONT = '"Bagel Fat One", "Gabarito Variable", sans-serif';
const cache = new Map<string, Path2D>();
const path = (d: string) => { let p = cache.get(d); if (!p) cache.set(d, (p = new Path2D(d))); return p; };
/** draw path data given on a 100x100 box, scaled to `size` and centred */
function stamp(g: G, d: string, size: number, fill: string) {
  g.save(); g.scale(size / 100, size / 100); g.translate(-50, -50); g.fillStyle = fill; g.fill(path(d)); g.restore();
}
export function rrect(g: G, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath(); g.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
}
const disc = (g: G, x: number, y: number, r: number) => { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU); g.fill(); };

/* ---------------------------------------------------------------- porcelain */
export const tileInset = (side: number) => Math.max(1.5, side * 0.028);
/** goo in the middle hides the glyph, so it moves to a medallion on a free corner */
export const badged = (t: Tile) => t.kind !== 'plain' && t.pips[4] !== 0;
const badgeSpot = (t: Tile) => [0, 2, 6, 8, 1, 3, 5, 7].find((i) => !t.pips[i] && !(i % 2 && t.dirs.includes(([, 0, , 3, , 1, , 2] as Dir[])[i]))) ?? 0;

export function drawTile(g: G, side: number, t: WorldTheme, tile: Tile) {
  const inset = tileInset(side), h = side / 2 - inset, w = h * 2, band = side * TILE_BAND, r = side * TILE_RADIUS;
  g.fillStyle = t.tileBand; rrect(g, -h, -h + band, w, w - band, r); g.fill();
  g.fillStyle = t.tile; rrect(g, -h, -h, w, w - band, r); g.fill();
  g.fillStyle = mix(t.tile, t.tileBand, 0.62);
  for (let i = 0; i < 9; i++) if (!(tile.kind !== 'plain' && i === 4)) disc(g, ((i % 3) - 1) * side / 3, (((i / 3) | 0) - 1) * side / 3, side * 0.026);
  if (tile.kind === 'plain') return;
  if (!badged(tile)) stamp(g, GLYPHS[tile.kind], side * GLYPH_SCALE, INK);
}
/** pip in the middle of each side: the one an arrow of Dir 0..3 points across */
export const EDGE_PIP = [1, 5, 7, 3] as const;

/** Arrows, and the glyph badge of fused special tiles, always lie on top of the goo: one ink arrow with a porcelain edge, everywhere. */
export function drawOverlay(g: G, side: number, t: WorldTheme, tile: Tile, pulse: number) {
  if (tile.kind === 'plain') return;
  const arrow = path(tabFor(tile.kind));
  g.lineJoin = 'round'; g.lineWidth = TAB_EDGE; g.strokeStyle = t.tile; g.fillStyle = INK;
  for (const d of tile.dirs) { g.save(); g.rotate(d * TAU / 4); g.scale(side / 100, side / 100); g.translate(-50, -50); if (tile.pips[EDGE_PIP[d]]) g.stroke(arrow); g.fill(arrow); g.restore(); }
  if (badged(tile)) {
    const i = badgeSpot(tile), k = 1 + pulse * 0.4;
    g.save(); g.translate(((i % 3) - 1) * side / 3, (((i / 3) | 0) - 1) * side / 3 - side * 0.01); g.scale(k, k);
    g.fillStyle = INK; disc(g, 0, 0, side * 0.165);
    stamp(g, GLYPHS[tile.kind], side * 0.235, t.tile); g.restore();
  } else if (pulse > 0.01) {
    g.save(); g.scale(1 + pulse * 0.5, 1 + pulse * 0.5); g.rotate(tile.kind === 'spinR' ? pulse : tile.kind === 'spinL' ? -pulse : 0);
    stamp(g, GLYPHS[tile.kind], side * GLYPH_SCALE, INK); g.restore();
  }
}
export function drawDuck(g: G, s: number, t: WorldTheme) {
  g.fillStyle = t.bg; disc(g, 0, 0, s * 0.62);
  g.fillStyle = '#FFFFFF';
  g.beginPath(); g.ellipse(-s * 0.02, s * 0.16, s * 0.36, s * 0.22, 0, 0, TAU); g.fill();
  disc(g, s * 0.12, -s * 0.14, s * 0.2);
  g.beginPath(); g.moveTo(-s * 0.3, s * 0.14); g.lineTo(-s * 0.46, -s * 0.08); g.lineTo(-s * 0.12, s * 0.02); g.fill();
  g.fillStyle = '#FF6F5E'; g.beginPath(); g.ellipse(s * 0.36, -s * 0.1, s * 0.12, s * 0.07, 0, 0, TAU); g.fill();
  g.fillStyle = INK; disc(g, s * 0.17, -s * 0.18, s * 0.045);
}

export function drawBase(g: G, bx: number, by: number, side: number, t: WorldTheme) {
  const cell = side / 5, m = 7;
  g.fillStyle = t.bgDeep; rrect(g, bx - m, by - m, side + m * 2, side + m * 2, cell * TILE_RADIUS + m); g.fill();
  const i = tileInset(cell), w = cell - i * 2, r = cell * TILE_RADIUS, deep = mix(t.cell, '#000000', 0.2);
  for (let c = 0; c < 25; c++) {
    const x = bx + (c % 5) * cell + i, y = by + ((c / 5) | 0) * cell + i;
    g.fillStyle = deep; rrect(g, x, y, w, w, r); g.fill();
    g.fillStyle = t.cell; rrect(g, x, y + cell * 0.05, w, w - cell * 0.05, r); g.fill();
  }
}

/* ---------------------------------------------------------------- special pips; p = pip pitch on screen */
export function drawZing(g: G, p: number, spin: number, pop: number, dark: string) {
  g.save(); g.rotate(spin); stamp(g, ZING, p * 0.94 * (1 + pop * 0.5), dark); stamp(g, ZING, p * 0.72 * (1 + pop * 0.5), '#FFFFFF'); g.restore();
}
export function drawFizz(g: G, p: number, lit: boolean, time: number) {
  const k = lit ? 0.5 + 0.5 * Math.sin(time * 14) : 0;
  g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = p * 0.13;
  g.beginPath(); g.moveTo(p * 0.2, -p * 0.24); g.quadraticCurveTo(p * 0.28, -p * 0.44, p * 0.42, -p * 0.36); g.stroke();
  g.fillStyle = INK; disc(g, 0, 0, p * 0.35);
  g.strokeStyle = g.fillStyle = '#FFFFFF';
  if (lit) {
    g.lineWidth = p * (0.09 + 0.05 * k); g.beginPath(); g.arc(0, 0, p * (0.37 + 0.08 * k), 0, TAU); g.stroke();
    disc(g, 0, 0, p * (0.09 + 0.07 * k)); disc(g, p * 0.42, -p * 0.38, p * (0.08 + 0.08 * k));
  } else { g.lineWidth = p * 0.075; g.beginPath(); g.arc(0, 0, p * 0.22, 0, TAU); g.stroke(); }
}
export function drawCrumb(g: G, p: number) {
  stamp(g, CRUMB_SHAPE, p * 0.76, '#FFE9CC'); stamp(g, CRUMB_SHAPE, p * 0.6, CRUMB);
  g.fillStyle = mix(CRUMB, INK, 0.55);
  disc(g, -p * 0.1, -p * 0.08, p * 0.045); disc(g, p * 0.1, -p * 0.01, p * 0.045); disc(g, -p * 0.03, p * 0.11, p * 0.04);
}
/** the two crisp highlight blobs of glossy goo */
export function drawShine(g: G, p: number, big: boolean) {
  g.save(); g.fillStyle = '#FFFFFF';
  if (big) { g.translate(-p * 0.13, -p * 0.19); g.rotate(-0.62); g.beginPath(); g.roundRect(-p * 0.17, -p * 0.075, p * 0.3, p * 0.15, p * 0.075); g.fill(); disc(g, p * 0.23, p * 0.01, p * 0.062); }
  else disc(g, -p * 0.17, -p * 0.19, p * 0.065);
  g.restore();
}

/* ---------------------------------------------------------------- faces */
export type Mood = 'idle' | 'curious' | 'thrilled' | 'scared' | 'strain' | 'sleepy' | 'sad' | 'wow';
export interface FaceLook { x: number; y: number; r: number; gap: number; lx: number; ly: number; blink: number; mood: Mood; mouth: number; dark: string; goo: string; line: string; time: number; tilt: number }

function eye(g: G, r: number, f: FaceLook, side: -1 | 1) {
  const { mood } = f;
  g.lineCap = 'round'; g.lineJoin = 'round';
  if (mood === 'strain') {
    g.strokeStyle = f.line; g.lineWidth = r * 0.42; g.beginPath();
    g.moveTo(-side * r * -0.55, -r * 0.6); g.lineTo(-side * r * 0.5, 0); g.lineTo(-side * r * -0.55, r * 0.6); g.stroke();
    return;
  }
  if (mood === 'sleepy' || f.blink > 0.75) {
    g.strokeStyle = f.line; g.lineWidth = r * 0.34; g.beginPath(); g.arc(0, -r * 0.25, r * 0.72, 0.35, Math.PI - 0.35); g.stroke();
    return;
  }
  const wide = mood === 'wow' || mood === 'scared' ? 1.16 : mood === 'thrilled' ? 1.1 : 1;
  const ry = r * wide * (1 - f.blink * 0.9), rx = r * (mood === 'scared' ? 1.04 : wide);
  g.fillStyle = f.dark; g.beginPath(); g.ellipse(0, r * 0.1, rx * 1.1, ry * 1.1, 0, 0, TAU); g.fill();
  g.fillStyle = '#FFFFFF'; g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, TAU); g.fill();
  const pr = r * (mood === 'scared' ? 0.34 : mood === 'wow' ? 0.42 : mood === 'thrilled' ? 0.72 : mood === 'curious' ? 0.64 : 0.58);
  const room = Math.max(0, r - pr) * 0.86, px = f.lx * room, py = f.ly * room * (1 - f.blink);
  g.fillStyle = INK; g.beginPath(); g.ellipse(px, py, pr, pr * (1 - f.blink * 0.9), 0, 0, TAU); g.fill();
  g.fillStyle = '#FFFFFF';
  if (mood === 'thrilled') { g.save(); g.translate(px, py); stamp(g, ZING, pr * 1.5, '#FFFFFF'); g.restore(); }
  else { disc(g, px - pr * 0.34, py - pr * 0.38, pr * 0.36); if (r > 7) disc(g, px + pr * 0.36, py + pr * 0.34, pr * 0.16); }
  if (mood === 'sad' || mood === 'scared') { // slanted lid
    g.save(); g.beginPath(); g.ellipse(0, 0, rx * 1.14, ry * 1.14, 0, 0, TAU); g.clip();
    g.rotate(side * 0.42); g.fillStyle = f.goo; g.fillRect(-r * 2, -r * 2.2, r * 4, r * (mood === 'sad' ? 1.75 : 1.4));
    g.fillStyle = f.dark; g.fillRect(-r * 2, -r * (mood === 'sad' ? 0.45 : 0.8), r * 4, r * 0.14); g.restore();
  }
}
function mouth(g: G, w: number, f: FaceLook) {
  g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = f.line; g.fillStyle = INK; g.lineWidth = w * 0.2;
  const h = w / 2;
  switch (f.mood) {
    case 'thrilled': case 'wow': {
      const o = f.mood === 'wow' ? 0.78 : 1;
      g.beginPath();
      if (f.mood === 'wow') g.ellipse(0, h * 0.5, h * 0.55, h * 0.75, 0, 0, TAU);
      else { g.moveTo(-h, -h * 0.1); g.quadraticCurveTo(0, h * 0.2, h, -h * 0.1); g.bezierCurveTo(h, h * 1.5, -h, h * 1.5, -h, -h * 0.1); }
      g.fill();
      g.fillStyle = '#FF7FA8'; g.beginPath(); g.ellipse(0, h * 0.82, h * 0.42 * o, h * 0.22, 0, 0, TAU); g.fill(); break;
    }
    case 'scared': g.beginPath(); g.moveTo(-h * 0.8, h * 0.3);
      for (let i = 1; i <= 4; i++) g.lineTo(-h * 0.8 + i * h * 0.4, h * 0.3 + (i % 2 ? -1 : 1) * h * 0.2); g.stroke(); break;
    case 'strain': g.beginPath(); g.roundRect(-h * 0.75, 0, h * 1.5, h * 0.62, h * 0.25); g.fill();
      g.fillStyle = '#FFFFFF'; g.fillRect(-h * 0.56, h * 0.16, h * 0.5, h * 0.3); g.fillRect(h * 0.06, h * 0.16, h * 0.5, h * 0.3); break;
    case 'sad': g.beginPath(); g.arc(0, h * 0.95, h * 0.62, Math.PI + 0.5, -0.5); g.stroke(); break;
    case 'curious': g.beginPath(); g.ellipse(0, h * 0.3, h * 0.26, h * 0.32, 0, 0, TAU); g.fill(); break;
    case 'sleepy': g.beginPath(); g.ellipse(0, h * 0.3, h * 0.2, h * (0.2 + 0.08 * Math.sin(f.time * 2)), 0, 0, TAU); g.fill(); break;
    default: g.beginPath(); g.arc(0, -h * 0.2, h * 0.66, 0.35, Math.PI - 0.35); g.stroke();
  }
}
export function drawFace(g: G, f: FaceLook) {
  if (f.r < 1.2) return;
  g.save(); g.translate(f.x, f.y); g.rotate(f.tilt);
  const up = f.mouth > 0.05 ? f.r * 0.28 * f.mouth : 0;
  for (const s of [-1, 1] as const) { g.save(); g.translate(s * f.gap, -up); eye(g, f.r, f, s); g.restore(); }
  if (f.mouth > 0.05) { g.translate(0, f.r * 1.18 - up); g.scale(f.mouth, f.mouth); mouth(g, f.r * 1.35, f); }
  g.restore();
}

/* ---------------------------------------------------------------- hazards, foam */
let hatchCache: { g: G; p: CanvasPattern } | null = null;
function hatch(g: G): CanvasPattern {
  if (hatchCache?.g === g) return hatchCache.p;
  const c = document.createElement('canvas'), n = 32; c.width = c.height = n;
  const k = c.getContext('2d')!;
  k.fillStyle = RUBBER; k.fillRect(0, 0, n, n); k.fillStyle = INK;
  for (const o of [-n, 0, n]) { k.beginPath(); k.moveTo(o, n); k.lineTo(o + n, 0); k.lineTo(o + n * 1.5, 0); k.lineTo(o + n / 2, n); k.fill(); }
  hatchCache = { g, p: g.createPattern(c, 'repeat')! };
  return hatchCache.p;
}
/** Hazard tape frame around a rectangle; the middle stays clear so the goo stays readable. */
export function drawTape(g: G, x: number, y: number, w: number, h: number, r: number, thick: number, time: number, k: number) {
  if (k <= 0) return;
  const p = hatch(g), s = 0.5;
  g.save();
  g.beginPath(); g.roundRect(x, y, w, h, r);
  if (Math.min(w, h) > thick * 2) g.roundRect(x + thick, y + thick, w - thick * 2, h - thick * 2, Math.max(2, r - thick));
  g.clip('evenodd');
  p.setTransform(new DOMMatrix([s, 0, 0, s, (time * 9) % 16, 0]));
  g.fillStyle = p; g.globalAlpha = k; g.fillRect(x, y, w, h); g.restore();
}
/** chunky rubber arrow pointing up */
export function drawRubberArrow(g: G, s: number) {
  for (const [c, o] of [[INK, s * 0.13], [RUBBER, 0]] as const) {
    g.fillStyle = g.strokeStyle = c; g.lineWidth = s * 0.16; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(0, -s * 0.42 + o); g.lineTo(s * 0.4, s * 0.02 + o); g.lineTo(s * 0.16, s * 0.02 + o); g.lineTo(s * 0.16, s * 0.4 + o);
    g.lineTo(-s * 0.16, s * 0.4 + o); g.lineTo(-s * 0.16, s * 0.02 + o); g.lineTo(-s * 0.4, s * 0.02 + o); g.closePath(); g.stroke(); g.fill();
  }
}
export function drawTurnArrow(g: G, s: number, cw: boolean) {
  g.save(); g.translate(0, s * 0.05); stamp(g, GLYPHS[cw ? 'spinR' : 'spinL'], s, INK); g.translate(0, -s * 0.07); stamp(g, GLYPHS[cw ? 'spinR' : 'spinL'], s * 0.98, RUBBER); g.restore();
}
export function drawCount(g: G, n: number, r: number, frozen: boolean) {
  g.fillStyle = INK; disc(g, 0, r * 0.16, r); g.fillStyle = frozen ? '#BFEFFF' : RUBBER; disc(g, 0, 0, r);
  g.fillStyle = INK; g.font = `${r * 1.35}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), 0, r * 0.06);
}
export function drawCrosshair(g: G, r: number, time: number) {
  g.lineCap = 'butt';
  for (const [c, w] of [[INK, 0.42], [RUBBER, 0.24]] as const) {
    g.strokeStyle = c; g.lineWidth = r * w;
    for (let i = 0; i < 4; i++) { const a = time * 0.9 + i * TAU / 4; g.beginPath(); g.arc(0, 0, r, a - (c === INK ? 0.56 : 0.46), a + (c === INK ? 0.56 : 0.46)); g.stroke(); }
  }
}
const SUDS = [[-0.4, -0.4, 0.17], [-0.17, -0.45, 0.13], [0.08, -0.44, 0.16], [0.34, -0.41, 0.15], [0.45, -0.2, 0.12], [0.43, 0.05, 0.16], [0.44, 0.3, 0.13], [0.3, 0.43, 0.17], [0.04, 0.45, 0.13], [-0.2, 0.43, 0.16], [-0.42, 0.36, 0.16], [-0.45, 0.1, 0.13], [-0.44, -0.14, 0.15]];
export function drawFoam(g: G, side: number, k: number, time: number) {
  for (const [shade, o] of [['#A9C6E8', 0.035], ['#FFFFFF', 0]] as const) {
    g.fillStyle = shade;
    SUDS.forEach(([x, y, r], i) => disc(g, x * side, (y + o) * side, r * side * clamp(k * 1.9 - i * 0.07) * (1 + 0.06 * Math.sin(time * 1.7 + i * 2.1))));
  }
  g.fillStyle = '#DCEBFA';
  SUDS.forEach(([x, y, r], i) => { if (i % 2) disc(g, (x + r * 0.3) * side, (y + r * 0.3) * side, r * 0.32 * side * clamp(k * 1.9 - i * 0.07)); });
}

/* ---------------------------------------------------------------- text */
export function drawText(g: G, s: string, x: number, y: number, size: number, fill: string, opt: { align?: CanvasTextAlign; edge?: number; drop?: number } = {}) {
  g.font = `${size}px ${FONT}`; g.textAlign = opt.align ?? 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const e = size * (opt.edge ?? 0.2), d = size * (opt.drop ?? 0.07);
  g.strokeStyle = g.fillStyle = INK; g.lineWidth = e;
  if (e) { if (d) { g.strokeText(s, x, y + d); } g.strokeText(s, x, y); }
  g.fillStyle = fill; g.fillText(s, x, y);
}
export function bubbleSize(g: G, big: string, small: string, fs: number): [number, number] {
  g.font = `${fs}px ${FONT}`; const wb = g.measureText(big).width;
  g.font = `15px ${FONT}`; const ws = small ? g.measureText(small).width : 0;
  return [Math.max(wb, ws) + 26, (small ? 18 : 0) + fs + 14];
}
/** Speech bubble centred on `at`, with its tail reaching for the tip. */
export function drawBubble(g: G, at: Spot, w: number, h: number, k: number, big: string, small: string, colours: { fill: string; text: string; sub: string }, fs = 24) {
  if (k <= 0.02) return;
  const tx = at.tipX - at.x, ty = at.tipY - at.y, bx = clamp(tx, -w / 2 + 18, w / 2 - 18), by = clamp(ty, -h / 2 + 14, h / 2 - 14), len = Math.hypot(tx - bx, ty - by) || 1;
  const nx = (-(ty - by) / len) * 9, ny = ((tx - bx) / len) * 9, outside = Math.abs(tx) > w / 2 || Math.abs(ty) > h / 2;
  g.save(); g.translate(at.tipX, at.tipY); g.scale(k, k); g.translate(at.x - at.tipX, at.y - at.tipY);
  for (const [c, o] of [[mix(colours.fill, '#000000', 0.35), 4], [colours.fill, 0]] as const) {
    g.fillStyle = c; rrect(g, -w / 2, -h / 2 + o, w, h, 15); g.fill();
    if (outside && !o) { g.beginPath(); g.moveTo(bx + nx, by + ny); g.lineTo(tx, ty); g.lineTo(bx - nx, by - ny); g.fill(); }
  }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = colours.text; g.font = `${fs}px ${FONT}`; g.fillText(big, 0, -h / 2 + 8 + fs / 2);
  if (small) { g.fillStyle = colours.sub; g.font = `15px ${FONT}`; g.fillText(small, 0, -h / 2 + fs + 17); }
  g.restore();
}

/** Tutorial glove: the index fingertip is at the origin. */
export function drawGlove(g: G, s: number, press: number) {
  g.save(); g.scale(s / 100 * (1 - press * 0.1), s / 100 * (1 - press * 0.1)); g.rotate(-0.32);
  const hand = () => {
    g.beginPath();
    g.roundRect(-11, -4, 24, 66, 12); g.roundRect(9, 34, 21, 40, 10); g.roundRect(27, 38, 20, 38, 10); g.roundRect(43, 44, 18, 32, 9);
    g.roundRect(-11, 46, 72, 48, 20);
  };
  const thumb = (fill: boolean) => { g.save(); g.translate(-8, 82); g.rotate(-0.75); g.beginPath(); g.roundRect(-11, -42, 22, 50, 11); if (fill) g.fill(); else g.stroke(); g.restore(); };
  g.lineJoin = 'round';
  g.save(); g.translate(0, 8); g.fillStyle = INK; g.strokeStyle = INK; g.lineWidth = 9; hand(); g.fill(); g.stroke(); g.restore();
  g.strokeStyle = INK; g.lineWidth = 9; hand(); g.stroke(); thumb(false);
  g.fillStyle = '#FFFFFF'; hand(); g.fill(); thumb(true);
  g.strokeStyle = '#CFC6D6'; g.lineWidth = 4; g.lineCap = 'round';
  for (const [x, y] of [[13, 48], [29, 50], [45, 54]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 16); g.stroke(); }
  g.fillStyle = INK; g.beginPath(); g.roundRect(-14, 98, 78, 22, 8); g.fill();
  g.fillStyle = '#FF5C7A'; g.beginPath(); g.roundRect(-10, 100, 70, 15, 6); g.fill();
  g.restore();
}

/* ---------------------------------------------------------------- cleaner tools: marigold rubber with ink */
function two(g: G, draw: (c: string) => void, drop: number) { g.save(); g.translate(0, drop); draw(RUBBER_DARK); g.restore(); draw(RUBBER); }
/** blade along x, centred, pushing towards -y */
export function drawSqueegee(g: G, w: number, s: number) {
  g.fillStyle = INK; rrect(g, -s * 0.09, s * 0.1, s * 0.18, s * 1.25, s * 0.09); g.fill();
  two(g, (c) => { g.fillStyle = c; rrect(g, -w / 2, -s * 0.06, w, s * 0.3, s * 0.12); g.fill(); }, s * 0.06);
  g.fillStyle = INK; rrect(g, -w / 2, -s * 0.18, w, s * 0.14, s * 0.05); g.fill();
}
export function drawSponge(g: G, s: number, squash: number) {
  g.save(); g.scale(1 + squash * 0.18, 1 - squash * 0.3);
  two(g, (c) => { g.fillStyle = c; rrect(g, -s * 0.5, -s * 0.36, s, s * 0.72, s * 0.17); g.fill(); }, s * 0.1);
  g.fillStyle = RUBBER_DARK;
  for (const [x, y, r] of [[-0.3, -0.14, 0.07], [-0.08, 0.08, 0.055], [0.16, -0.18, 0.05], [0.32, 0.1, 0.075], [-0.32, 0.18, 0.045], [0.06, 0.24, 0.04], [-0.02, -0.24, 0.04]]) { g.beginPath(); g.ellipse(x * s, y * s, r * s, r * s * 0.8, 0, 0, TAU); g.fill(); }
  g.restore();
}
/** nozzle at the origin, spraying up */
export function drawSpritz(g: G, s: number, squeeze: number) {
  two(g, (c) => { g.fillStyle = c; rrect(g, -s * 0.3, s * 0.36, s * 0.6, s * 0.75, s * 0.17); g.fill(); }, s * 0.06);
  g.fillStyle = INK; rrect(g, -s * 0.13, s * 0.18, s * 0.26, s * 0.22, s * 0.04); g.fill();
  rrect(g, -s * 0.16, 0, s * 0.42, s * 0.2, s * 0.07); g.fill();
  g.save(); g.translate(s * 0.2, s * 0.2); g.rotate(0.5 - squeeze * 0.5); rrect(g, -s * 0.05, 0, s * 0.11, s * 0.24, s * 0.05); g.fill(); g.restore();
  g.fillStyle = '#FFFFFF'; rrect(g, -s * 0.18, s * 0.58, s * 0.36, s * 0.3, s * 0.08); g.fill();
}
/** cup mouth at the origin, handle down */
export function drawPlunger(g: G, s: number, squash: number) {
  g.fillStyle = INK; rrect(g, -s * 0.07, s * 0.3, s * 0.14, s * 1.0, s * 0.07); g.fill();
  const h = s * (0.5 - squash * 0.2), w = s * (0.44 + squash * 0.1);
  two(g, (c) => { g.fillStyle = c; g.beginPath(); g.moveTo(-w, 0); g.bezierCurveTo(-w, h * 0.8, -s * 0.16, h * 0.7, -s * 0.14, h); g.lineTo(s * 0.14, h); g.bezierCurveTo(s * 0.16, h * 0.7, w, h * 0.8, w, 0); g.closePath(); g.fill(); }, s * 0.05);
  g.fillStyle = INK; rrect(g, -w * 1.06, -s * 0.07, w * 2.12, s * 0.14, s * 0.07); g.fill();
}
/** feather duster, tip at the origin, handle towards +x,+y */
export function drawDuster(g: G, s: number, sway: number) {
  g.save(); g.rotate(-0.7 + sway * 0.25);
  g.fillStyle = INK; rrect(g, -s * 0.07, s * 0.7, s * 0.14, s * 0.85, s * 0.07); g.fill();
  for (const [c, o] of [[RUBBER_DARK, s * 0.06], [RUBBER, 0]] as const) {
    g.fillStyle = c;
    for (const a of [-0.75, 0.75, -0.4, 0.4, 0]) { g.save(); g.translate(0, s * 0.8 + o); g.rotate(a + sway * a * 0.4); g.beginPath(); g.ellipse(0, -s * 0.42, s * 0.17, s * 0.42, 0, 0, TAU); g.fill(); g.restore(); }
  }
  g.strokeStyle = RUBBER_DARK; g.lineWidth = s * 0.035; g.lineCap = 'round';
  for (const a of [-0.4, 0, 0.4]) { g.save(); g.translate(0, s * 0.8); g.rotate(a + sway * a * 0.4); g.beginPath(); g.moveTo(0, -s * 0.12); g.lineTo(0, -s * 0.62); g.stroke(); g.restore(); }
  g.restore();
}
/** nozzle mouth at the origin facing up */
export function drawHoover(g: G, s: number, pull: number) {
  g.strokeStyle = INK; g.lineWidth = s * 0.26; g.lineCap = 'round';
  g.beginPath(); g.moveTo(0, s * 0.5); g.quadraticCurveTo(s * 0.1 * Math.sin(pull * 20), s * 1.0, 0, s * 2); g.stroke();
  two(g, (c) => { g.fillStyle = c; g.beginPath(); g.moveTo(-s * 0.58, 0); g.lineTo(s * 0.58, 0); g.lineTo(s * 0.2, s * 0.55); g.lineTo(-s * 0.2, s * 0.55); g.closePath(); g.fill(); }, s * 0.06);
  g.fillStyle = INK; rrect(g, -s * 0.64, -s * 0.1, s * 1.28, s * 0.2, s * 0.1); g.fill();
}
/** porthole ring that turns with the tile */
export function drawDrum(g: G, s: number, rot: number) {
  g.save(); g.rotate(rot); g.lineCap = 'butt';
  g.strokeStyle = INK; g.lineWidth = s * 0.17; g.beginPath(); g.arc(0, s * 0.03, s * 0.64, 0, TAU); g.stroke();
  g.strokeStyle = RUBBER; g.lineWidth = s * 0.12; g.beginPath(); g.arc(0, 0, s * 0.64, 0, TAU); g.stroke();
  g.fillStyle = INK; for (let i = 0; i < 6; i++) disc(g, Math.cos(i * TAU / 6) * s * 0.64, Math.sin(i * TAU / 6) * s * 0.64, s * 0.035);
  g.restore();
}
