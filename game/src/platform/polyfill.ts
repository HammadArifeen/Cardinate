/** Small gaps in browsers a shared link may still open in (Safari 15, Chrome 98). Loaded before anything draws. */
type Radii = number | { x?: number; y?: number } | readonly (number | { x?: number; y?: number })[];
interface Pen { moveTo(x: number, y: number): void; lineTo(x: number, y: number): void; arcTo(a: number, b: number, c: number, d: number, r: number): void; closePath(): void }

export function roundRect(this: Pen, x: number, y: number, w: number, h: number, radii: Radii = 0) {
  const list = (Array.isArray(radii) ? radii : [radii]).map((r) => Math.max(0, typeof r === 'number' ? r : r.x ?? 0));
  const [a = 0, b = a, c = a, d = b] = list;
  const left = Math.min(x, x + w), top = Math.min(y, y + h), W = Math.abs(w), H = Math.abs(h);
  const fit = Math.min(1, ...[[W, a + b], [H, b + c], [W, c + d], [H, d + a]].map(([side, sum]) => (sum > 0 ? side / sum : 1)));
  const right = left + W, foot = top + H;
  this.moveTo(left + a * fit, top);
  this.arcTo(right, top, right, foot, b * fit);
  this.arcTo(right, foot, left, foot, c * fit);
  this.arcTo(left, foot, left, top, d * fit);
  this.arcTo(left, top, right, top, a * fit);
  this.closePath();
}

export function polyfill(g: Record<string, unknown> = globalThis as never) {
  for (const name of ['CanvasRenderingContext2D', 'Path2D']) {
    const proto = (g[name] as { prototype?: Record<string, unknown> } | undefined)?.prototype;
    if (proto && !proto.roundRect) proto.roundRect = roundRect;
  }
  // The game only ever copies plain JSON data.
  g.structuredClone ??= (v: unknown) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
}
polyfill();
