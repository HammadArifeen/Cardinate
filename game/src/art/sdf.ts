/** Tiny 2D signed-distance toolkit: builds smoothly fused goo outlines as SVG path data. Results are cached by callers. */

export type Prim =
  | ['c', number, number, number] // circle x y r
  | ['e', number, number, number, number, number?] // ellipse x y rx ry deg
  | ['l', number, number, number, number, number, number?] // tapered capsule x1 y1 x2 y2 r1 r2
  | ['b', number, number, number, number, number, number?]; // rounded box x y halfW halfH r deg

const RAD = Math.PI / 180;
const n1 = (v: number) => String(Math.round(v * 10) / 10);

function dist(p: Prim, x: number, y: number): number {
  switch (p[0]) {
    case 'c':
      return Math.hypot(x - p[1], y - p[2]) - p[3];
    case 'e': {
      const a = -(p[5] ?? 0) * RAD, dx = x - p[1], dy = y - p[2];
      const u = dx * Math.cos(a) - dy * Math.sin(a), v = dx * Math.sin(a) + dy * Math.cos(a);
      const k0 = Math.hypot(u / p[3], v / p[4]);
      const k1 = Math.hypot(u / (p[3] * p[3]), v / (p[4] * p[4]));
      return k1 < 1e-6 ? -Math.min(p[3], p[4]) : (k0 * (k0 - 1)) / k1;
    }
    case 'l': {
      const [, x1, y1, x2, y2, r1, r2 = r1] = p;
      const bx = x2 - x1, by = y2 - y1;
      const t = Math.max(0, Math.min(1, ((x - x1) * bx + (y - y1) * by) / (bx * bx + by * by || 1)));
      return Math.hypot(x - x1 - bx * t, y - y1 - by * t) - (r1 + (r2 - r1) * t);
    }
    case 'b': {
      const a = -(p[6] ?? 0) * RAD, dx = x - p[1], dy = y - p[2];
      const u = Math.abs(dx * Math.cos(a) - dy * Math.sin(a)) - p[3] + p[5];
      const v = Math.abs(dx * Math.sin(a) + dy * Math.cos(a)) - p[4] + p[5];
      return Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0) - p[5];
    }
  }
}

/** Contour of the smooth union of `prims` (fillet size `k`), minus the optional `cut` shapes, in a 0..size box. */
export function fuse(prims: Prim[], k = 12, cut: Prim[] = [], size = 200, step = 2.4): string {
  const pad = step * 4, n = Math.ceil((size + pad * 2) / step) + 1;
  const val = new Float32Array(n * n);
  const smin = (a: number, b: number, s: number) => {
    const h = Math.max(s - Math.abs(a - b), 0) / s;
    return Math.min(a, b) - (h * h * s) / 4;
  };
  const at = (x: number, y: number) => {
    let d = 1e3;
    for (const p of prims) d = smin(d, dist(p, x, y), k);
    for (const p of cut) d = -smin(-d, dist(p, x, y), 4);
    return d || 1e-4;
  };
  // Blocks whose centre is far from the outline are filled in one go; only the rest is sampled per point.
  const B = 6, far = B * step * 1.6;
  for (let bj = 0; bj < n; bj += B) {
    for (let bi = 0; bi < n; bi += B) {
      const mid = at((bi + (B - 1) / 2) * step - pad, (bj + (B - 1) / 2) * step - pad);
      const skip = Math.abs(mid) > far;
      for (let j = bj; j < Math.min(n, bj + B); j++) {
        for (let i = bi; i < Math.min(n, bi + B); i++) val[j * n + i] = skip ? mid : at(i * step - pad, j * step - pad);
      }
    }
  }
  return trace(val, n, step, pad);
}

/** Marching squares, chained into closed loops and smoothed with midpoint quadratics. */
function trace(val: Float32Array, n: number, step: number, pad: number): string {
  // An edge is keyed by its lower grid index *2 (+1 when vertical).
  const next = new Map<number, number>();
  const H = (i: number, j: number) => (j * n + i) * 2;
  const V = (i: number, j: number) => (j * n + i) * 2 + 1;
  for (let j = 0; j < n - 1; j++) {
    for (let i = 0; i < n - 1; i++) {
      const a = val[j * n + i] < 0, b = val[j * n + i + 1] < 0, c = val[(j + 1) * n + i + 1] < 0, d = val[(j + 1) * n + i] < 0;
      const code = (a ? 1 : 0) | (b ? 2 : 0) | (c ? 4 : 0) | (d ? 8 : 0);
      if (code === 0 || code === 15) continue;
      const T = H(i, j), R = V(i + 1, j), B = H(i, j + 1), L = V(i, j);
      const link = (from: number, to: number) => next.set(from, to);
      switch (code) {
        case 1: link(L, T); break;
        case 2: link(T, R); break;
        case 3: link(L, R); break;
        case 4: link(R, B); break;
        case 5: link(L, T); link(R, B); break;
        case 6: link(T, B); break;
        case 7: link(L, B); break;
        case 8: link(B, L); break;
        case 9: link(B, T); break;
        case 10: link(T, R); link(B, L); break;
        case 11: link(B, R); break;
        case 12: link(R, L); break;
        case 13: link(R, T); break;
        case 14: link(T, L); break;
      }
    }
  }
  const at = (key: number): [number, number] => {
    const g = key >> 1, i = g % n, j = (g / n) | 0, g2 = key & 1 ? g + n : g + 1;
    const t = val[g] / (val[g] - val[g2]);
    return key & 1 ? [i * step - pad, (j + t) * step - pad] : [(i + t) * step - pad, j * step - pad];
  };
  let out = '';
  while (next.size) {
    const start = next.keys().next().value as number;
    const pts: [number, number][] = [];
    let cur = start;
    for (;;) {
      const p = at(cur), last = pts[pts.length - 1];
      if (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) > 1e-3) pts.push(p);
      const to = next.get(cur);
      next.delete(cur);
      if (to === undefined || to === start) break;
      cur = to;
    }
    if (pts.length < 4) continue;
    const loop = resample(pts, step * 2);
    const mid = (a: [number, number], b: [number, number]) => `${n1((a[0] + b[0]) / 2)} ${n1((a[1] + b[1]) / 2)}`;
    out += `M${mid(loop[loop.length - 1], loop[0])}`;
    loop.forEach((p, i) => { out += `Q${n1(p[0])} ${n1(p[1])} ${mid(p, loop[(i + 1) % loop.length])}`; });
    out += 'Z';
  }
  return out;
}

/** Even spacing along the loop, otherwise the uneven grid crossings show up as ripples. */
function resample(pts: [number, number][], gap: number): [number, number][] {
  const len: number[] = [0];
  pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; len.push(len[i] + Math.hypot(q[0] - p[0], q[1] - p[1])); });
  const total = len[pts.length], count = Math.max(8, Math.round(total / gap));
  const out: [number, number][] = [];
  for (let i = 0, s = 0; i < count; i++) {
    const want = (total * i) / count;
    while (len[s + 1] < want) s++;
    const a = pts[s], b = pts[(s + 1) % pts.length], t = (want - len[s]) / (len[s + 1] - len[s] || 1);
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return out;
}

/** Lazily evaluated, computed at most once. */
export function lazy<T>(make: () => T): () => T {
  let v: T | undefined;
  return () => (v ??= make());
}
