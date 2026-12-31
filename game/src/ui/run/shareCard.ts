/** 1080x1350 share card. It has to read as a thumbnail in a group chat: one colour, one number, one messy board. */
import { h, render, type ComponentType } from 'preact';
import { INK, WORLDS } from '../../contract/theme';
import { BRAND, shareBase } from '../../contract/brand';
import type { DailyResult } from '../../contract/meta';
import { GooBlob, Logo } from '../../art';
import { engine } from '../../engine';
import { meta } from '../../meta';
import { buildDareCode } from '../../meta/share';
import { platform } from '../../platform';
import { fmt, skin, toast } from '../store';

export interface ShareInfo {
  kind: 'run' | 'daily' | 'dare';
  score: number;
  world?: number;
  /** board snapshot; lastShot() has the latest one */
  board?: HTMLCanvasElement | null;
  biggestGoo?: number;
  /** needed for a dare link */
  seed?: string;
  daily?: DailyResult | null;
  /** the friend's score, when this answers a dare */
  versus?: { name: string; score: number } | null;
  /** override the boast */
  line?: string;
}

/* ---- best moment of the current run ---- */
export interface Shot { canvas: HTMLCanvasElement; points: number; world: number; /** set when the picture is of a pop */ pop?: { tier: number; size: number } }
let shot: Shot | null = null;
let offered = 0;
export const clearShot = () => { shot = null; offered = 0; };
export const lastShot = () => shot;
export function takeShot(snapshot: (size: number) => HTMLCanvasElement, points: number, world: number, pop?: Shot['pop']) {
  if (shot && shot.points >= points) return;
  try { shot = { canvas: snapshot(720), points, world, pop }; } catch (e) { console.warn('snapshot failed', e); }
}

/** From KABLOOEY up. */
const BRAG_TIER = 3;
/** The pop worth showing off right now: big, and a size bigger than anything already offered this run. */
export function takeBrag(): Shot | null {
  if (!shot?.pop || shot.pop.tier < BRAG_TIER || shot.pop.tier <= offered) return null;
  offered = shot.pop.tier;
  return shot;
}

const W = 1080, H = 1350;

/** Rasterise an art component. CSS variables do not exist inside an image, so they are baked in first. */
async function raster<P extends object>(c: ComponentType<P>, props: P, vars: Record<string, string>): Promise<HTMLImageElement | null> {
  const host = document.createElement('div');
  render(h(c as ComponentType<object>, props), host);
  const svg = host.querySelector('svg');
  if (!svg) return null;
  svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const css = getComputedStyle(document.documentElement);
  const text = new XMLSerializer().serializeToString(svg).replace(/var\((--[\w-]+)(?:,\s*([^()]+))?\)/g, (_, k: string, d?: string) => vars[k] ?? (css.getPropertyValue(k).trim() || d || INK));
  render(null, host);
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(text)}`;
  try { await img.decode(); return img; } catch { return null; }
}

function boast(i: ShareInfo): string {
  if (i.line) return i.line;
  if (i.versus) return i.score > i.versus.score ? `I beat ${i.versus.name}` : `${i.versus.name} got me`;
  if (i.kind === 'daily') return `Daily Splat #${engine.dailyNumber(i.daily ? new Date(`${i.daily.date}T12:00:00`) : new Date())}`;
  if ((i.biggestGoo ?? 0) >= 20) return `I made a goo this big: ${i.biggestGoo}`;
  return 'I made a mess';
}

export async function makeShareCard(i: ShareInfo): Promise<HTMLCanvasElement> {
  const w = WORLDS[(i.world ?? 0) % WORLDS.length], s = skin.value;
  const goo = s.goo ?? w.goo, dark = s.gooDark ?? w.gooDark, light = s.gooLight ?? w.gooLight;
  const vars = { '--goo': goo, '--goo-dark': dark, '--goo-light': light, '--bg': w.bg, '--bg-deep': w.bgDeep, '--tile': w.tile, '--band': w.tileBand, '--on-bg': w.onBg, '--ink': INK };
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d')!;
  await Promise.all([document.fonts.load("400 100px 'Bagel Fat One'"), document.fonts.load("700 40px 'Gabarito Variable'")]).catch(() => null);
  const lum = [1, 3, 5].map((n) => parseInt(goo.slice(n, n + 2), 16) / 255).map((v) => (v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)).reduce((a, v, n) => a + v * [.2126, .7152, .0722][n], 0);
  const onGoo = 1.05 / (lum + .05) >= 3 ? '#fff' : INK;

  g.fillStyle = w.bg; g.fillRect(0, 0, W, H);
  // bathroom-tile grid, flat
  g.fillStyle = w.bgDeep;
  for (let x = 180; x < W; x += 180) g.fillRect(x - 4, 0, 8, H);
  for (let y = 135; y < H; y += 180) g.fillRect(0, y - 4, W, 8);

  // board, tilted, on a hard band
  const B = 800, bx = W / 2 + 26, by = 868;
  g.save(); g.translate(bx, by); g.rotate(-0.075);
  g.fillStyle = INK; round(g, -B / 2 - 26, -B / 2 - 4, B + 52, B + 58, 74);
  g.fillStyle = w.bgDeep; round(g, -B / 2 - 26, -B / 2 - 26, B + 52, B + 52, 74);
  if (i.board) { g.save(); path(g, -B / 2, -B / 2, B, B, 52); g.clip(); g.drawImage(i.board, -B / 2, -B / 2, B, B); g.restore(); }
  else {
    g.fillStyle = w.cell;
    for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) round(g, -B / 2 + c * 160 + 8, -B / 2 + r * 160 + 8, 144, 144, 24);
    const blob = await raster(GooBlob, { size: 620, mood: i.versus && i.score <= i.versus.score ? 'sad' as const : 'wow' as const }, vars);
    if (blob) g.drawImage(blob, -330, -300, 660, 660 * ratio(blob));
  }
  g.restore();

  // the goo pouring in from the top
  const drip = (dy: number) => {
    const xs: [number, number, number][] = [[0, 150, 560], [150, 300, 452], [300, 470, 500], [470, 640, 436], [640, 800, 470], [800, 930, 610], [930, 1080, 492]];
    g.beginPath(); g.moveTo(0, -10); g.lineTo(0, xs[0][2] + dy);
    xs.forEach(([a, b, y], n) => {
      const nx = xs[n + 1], r = (b - a) / 2;
      if (n === 0) { g.lineTo(a, y + dy - r); g.bezierCurveTo(a, y + dy + r * .3, b, y + dy + r * .3, b, y + dy - r); }
      else { const dip = Math.min(xs[n - 1][2], y) - 62; g.lineTo(a, dip + dy); g.lineTo(a, y + dy - r); g.bezierCurveTo(a, y + dy + r * .3, b, y + dy + r * .3, b, y + dy - r); }
      if (nx) g.lineTo(b, Math.min(y, nx[2]) - 62 + dy);
    });
    g.lineTo(W, -10); g.closePath();
  };
  g.lineJoin = 'round';
  g.fillStyle = dark; g.strokeStyle = dark; g.lineWidth = 34; drip(16); g.fill(); g.stroke();
  g.fillStyle = goo; g.strokeStyle = goo; drip(-6); g.fill(); g.stroke();
  g.fillStyle = light; pillShape(g, 74, 52, 250, 26, -0.03); pillShape(g, 352, 44, 40, 26, -0.03);
  g.fillStyle = '#fff'; pillShape(g, 44, 420, 22, 96, 0.03); pillShape(g, 838, 470, 20, 90, 0.03);

  // words
  g.fillStyle = onGoo; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  fit(g, boast(i), 900, 62); g.fillText(boast(i), W / 2, 158);
  const n = fmt(i.score); fit(g, n, 960, 300); g.fillText(n, W / 2, 158 + (parseInt(g.font.match(/(\d+)px/)![1], 10) * 0.86));

  // footer: logo + challenge on a porcelain plate
  g.fillStyle = w.tileBand; round(g, 40, H - 176, W - 80, 144, 52);
  g.fillStyle = w.tile; round(g, 40, H - 176, W - 80, 128, 52);
  const logo = await raster(Logo, { width: 340 }, vars);
  if (logo) { const lh = Math.min(104, 330 * ratio(logo)), lw = lh / ratio(logo); g.drawImage(logo, 78, H - 112 - lh / 2, lw, lh); }
  else { g.fillStyle = INK; g.textAlign = 'left'; fit(g, BRAND.name, 330, 84); g.fillText(BRAND.name, 84, H - 84); }
  g.fillStyle = INK; g.textAlign = 'right';
  const ask = i.versus && i.score <= i.versus.score ? 'Avenge me?' : i.seed ? 'Same board. Your go.' : 'Can you beat it?';
  fit(g, ask, 540, 58); g.fillText(ask, W - 84, H - 92);
  return cv;
}

const ratio = (i: HTMLImageElement) => (i.naturalHeight || i.height) / (i.naturalWidth || i.width) || 1;
function fit(g: CanvasRenderingContext2D, t: string, max: number, px: number) {
  g.font = `400 ${px}px 'Bagel Fat One', sans-serif`;
  const m = g.measureText(t).width;
  if (m > max) g.font = `400 ${Math.floor((px * max) / m)}px 'Bagel Fat One', sans-serif`;
}
function path(g: CanvasRenderingContext2D, x: number, y: number, w: number, hh: number, r: number) { g.beginPath(); g.roundRect(x, y, w, hh, r); }
function round(g: CanvasRenderingContext2D, x: number, y: number, w: number, hh: number, r: number) { path(g, x, y, w, hh, r); g.fill(); }
function pillShape(g: CanvasRenderingContext2D, x: number, y: number, w: number, hh: number, a: number) { g.save(); g.translate(x, y); g.rotate(a); round(g, 0, 0, w, hh, Math.min(w, hh) / 2); g.restore(); }

/** Builds the card, opens the share sheet, tells the player what happened. */
export async function shareResult(i: ShareInfo): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> {
  const image = await makeShareCard(i).catch((e) => { console.warn('share card failed', e); return undefined; });
  const seed = i.seed ?? i.daily?.date;
  const url = seed ? meta.dareLink(seed, i.score) : shareBase(platform.native);
  let text = i.daily ? meta.shareText(i.daily)
    : i.versus && i.score > i.versus.score ? `I beat your ${fmt(i.versus.score)} with ${fmt(i.score)}. Your go.`
    : seed ? `${fmt(i.score)} points of pure mess. Same board, your go.` : i.line ? `${i.line} ${fmt(i.score)} points in one go.` : `I made ${fmt(i.score)} points of pure mess. Make a bigger one.`;
  // Nowhere to link to (an app without a landing page): the code alone still carries the dare.
  if (seed && !url) text += `\nDare code: ${buildDareCode(seed, i.score, meta.profile.value.settings.name)}`;
  const r = await platform.share({ title: BRAND.name, text, url: url || undefined, image });
  if (r === 'copied') toast('Copied. Paste it anywhere', 'check');
  if (r === 'failed') toast('Could not open sharing', 'share');
  platform.track('share', { kind: i.kind, result: r });
  return r;
}
