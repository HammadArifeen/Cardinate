/** Goo simulation: every pip is a sprung node hanging off its tile; links between nodes carry the jelly wave. */
import type { Pip, Tile } from '../contract/types';
import { chase } from './util';

export const R_PIP = 0.43, R_MID = 0.414, K_SMIN = 0.085;
export const STEP_CW = [6, 3, 0, 7, 4, 1, 8, 5, 2]; // new[i] = old[STEP_CW[i]]
const STEP_CCW = [2, 5, 8, 1, 4, 7, 0, 3, 6];
const WAVE = 0.026; // seconds per BFS step

let nextId = 1;
export class Node {
  id = nextId++;
  pip: Pip = 0; lit = false; lx = 0; ly = 0;
  x = 0; y = 0; vx = 0; vy = 0; tx = 0; ty = 0;
  r = 0; rv = 0; rt = 0; swell = 0;
  heat = 0; heatT = 0; pulse = 0;
  impT = 0; impX = 0; impY = 0;
  nl = 0; vi = 0; mark = 0; order = 0;
  adj: Node[] = [];
  /** 0 none, 1 dot, 2 full highlight: only pips open to the top left */
  shine = 0;
  group: Group | null = null;
  constructor(public act: Actor) {}
}
export type Where = 'board' | 'hand' | 'drag' | 'free';
export class Actor {
  nodes: Node[] = [];
  where: Where = 'free'; cell = -1;
  x = 0; y = 0; rot = 0; s = 1; sx = 1; sy = 1;
  px = 0; py = 0; pr = 0; // last frame, for velocities
  shown = true; over = false; glyph = 0;
  /** hand spring for tap-to-turn */
  spin = 0;
  /** a script owns the pose right now */
  held = 0;
  /** leaves the simulation once its goo has shrunk away */
  gone = false;
  /** taps shown before the engine confirmed them */
  pending = 0;
  constructor(public tile: Tile) {
    for (let i = 0; i < 9; i++) this.nodes.push(new Node(this));
    this.index();
    this.setTile(tile, true);
  }
  private index() { for (let i = 0; i < 9; i++) { const n = this.nodes[i]; n.lx = (i % 3) - 1; n.ly = ((i / 3) | 0) - 1; } }
  setTile(t: Tile, instant = false) {
    this.tile = { ...t, pips: [...t.pips], lit: [...t.lit], dirs: [...t.dirs] };
    for (let i = 0; i < 9; i++) {
      const n = this.nodes[i];
      if (t.pips[i]) n.pip = t.pips[i];
      n.lit = t.lit.includes(i);
      n.rt = t.pips[i] ? 1 : 0;
      if (instant) { n.r = n.rt; n.rv = 0; if (!n.rt) n.pip = 0; }
    }
  }
  setPip(i: number, pip: Pip) {
    this.tile.pips[i] = pip;
    const n = this.nodes[i];
    if (pip) n.pip = pip;
    n.rt = pip ? 1 : 0;
    if (pip !== 3) { n.lit = false; this.tile.lit = this.tile.lit.filter((k) => k !== i); }
  }
  /** Re-index as if turned 90 degrees and turn the pose back by the same amount, so nothing visibly changes yet. */
  turn(cw: boolean) {
    const map = cw ? STEP_CW : STEP_CCW, t = this.tile;
    this.nodes = map.map((i) => this.nodes[i]);
    this.tile = { ...t, pips: map.map((i) => t.pips[i]), lit: t.lit.map((i) => map.indexOf(i)), dirs: t.dirs.map((d) => ((d + (cw ? 1 : 3)) % 4) as typeof d) };
    this.index();
    this.rot -= cw ? Math.PI / 2 : -Math.PI / 2;
    this.pr = this.rot;
  }
  place(x: number, y: number) { this.x = this.px = x; this.y = this.py = y; }
  /** put nodes exactly on target, no wobble */
  settle(pitch: number) {
    this.px = this.x; this.py = this.y; this.pr = this.rot;
    this.aim(pitch);
    for (const n of this.nodes) { n.x = n.tx; n.y = n.ty; n.vx = n.vy = 0; n.r = n.rt; n.rv = 0; }
  }
  aim(pitch: number) {
    const c = Math.cos(this.rot), s = Math.sin(this.rot), kx = pitch * this.s * this.sx, ky = pitch * this.s * this.sy;
    for (let i = 0; i < 9; i++) {
      const n = this.nodes[i], X = n.lx * kx, Y = n.ly * ky;
      n.tx = this.x + X * c - Y * s;
      n.ty = this.y + X * s + Y * c;
    }
  }
}
export interface Group { nodes: Node[]; hand: Actor | null }
interface Link { a: Node; b: Node; s: number; v: number; on: boolean; diag: boolean }
interface Quad { a: Node; b: Node; c: Node; d: Node; s: number; on: boolean }

export const MAX_PRIMS = 1600;
export class Sim {
  pitch = 24;
  idle = true;
  actors: Actor[] = [];
  groups: Group[] = [];
  private links = new Map<number, Link>();
  private quads = new Map<number, Quad>();
  private live: Node[] = [];
  private stamp = 0;
  private queue: Node[] = [];
  private parent = new Int32Array(2048);
  /** ax ay bx by ra rb mid heat, unsorted */
  prim = new Float32Array(MAX_PRIMS * 8);
  primGroup = new Int32Array(MAX_PRIMS);
  order = new Int32Array(MAX_PRIMS);
  private bucket = new Int32Array(4098);
  count = 0;
  /** first position in `order` that belongs to goo above the lifted tile */
  overFrom = 0;
  motion = 0;

  add(a: Actor) { if (!this.actors.includes(a)) this.actors.push(a); }
  remove(a: Actor) { const i = this.actors.indexOf(a); if (i >= 0) this.actors.splice(i, 1); }
  reset() { this.actors.length = 0; this.links.clear(); this.quads.clear(); this.groups = []; }

  /** Recompute who touches whom. Call after any change to pips, cells or foam. */
  regroup(board: (Actor | null)[], foam: number[], hand: Actor[], hover: { actor: Actor; cell: number } | null, mega: boolean) {
    for (const l of this.links.values()) l.on = false;
    for (const q of this.quads.values()) q.on = false;
    const at = (gx: number, gy: number): Node | null => {
      if (gx < 0 || gy < 0 || gx > 14 || gy > 14) return null;
      const c = ((gy / 3) | 0) * 5 + ((gx / 3) | 0);
      const a = hover && hover.cell === c ? hover.actor : board[c];
      const n = a?.nodes[(gy % 3) * 3 + (gx % 3)];
      return n && n.rt ? n : null;
    };
    const cellOf = (gx: number, gy: number) => ((gy / 3) | 0) * 5 + ((gx / 3) | 0);
    const joined = (x: number, y: number, x2: number, y2: number) => {
      const a = at(x, y), b = at(x2, y2);
      if (!a || !b) return null;
      const c = cellOf(x, y), d = cellOf(x2, y2);
      return c !== d && (foam[c] || foam[d]) ? null : b;
    };
    for (const a of this.actors) for (const n of a.nodes) { n.adj.length = 0; n.group = null; n.shine = 0; }
    for (let y = 0; y < 15; y++) for (let x = 0; x < 15; x++) {
      const n = at(x, y);
      if (!n) continue;
      const r = joined(x, y, x + 1, y), d = joined(x, y, x, y + 1);
      if (r) this.link(n, r, false);
      if (d) this.link(n, d, false);
      const e = at(x + 1, y + 1);
      if (r && d && e && joined(x + 1, y, x + 1, y + 1) && joined(x, y + 1, x + 1, y + 1)) this.quad(n, r, d, e);
      if (mega) {
        if (!r && !d && joined(x, y, x + 1, y + 1)) this.link(n, e!, true);
        const w = joined(x, y, x - 1, y + 1);
        if (w && !d && !joined(x, y, x - 1, y)) this.link(n, w, true);
      }
    }
    for (const a of hand) if (!hover || hover.actor !== a) this.inner(a);
    for (const a of this.actors) if (a.where === 'free') this.inner(a);
    // creature groups ignore the tile being hovered: faces only merge once it is dropped
    for (const a of this.actors) for (const n of a.nodes) {
      if (!n.rt) continue;
      const gx = this.gx(n), gy = this.gy(n);
      n.shine = n.pip !== 1 || n.adj.some((m) => this.gx(m) < gx || this.gy(m) < gy) ? 0 : 1;
    }
    this.groups = [];
    const seen = ++this.stamp;
    for (const a of this.actors) for (const n of a.nodes) {
      if (!n.rt || n.mark === seen || a.where === 'free') continue;
      const own = a.where === 'board' ? null : a;
      const g: Group = { nodes: [n], hand: own };
      n.mark = seen;
      for (let i = 0; i < g.nodes.length; i++) {
        g.nodes[i].group = g;
        for (const m of g.nodes[i].adj) {
          if (m.mark === seen || (hover && (m.act === hover.actor) !== (n.act === hover.actor))) continue;
          m.mark = seen; g.nodes.push(m);
        }
      }
      let lead: Node | null = null;
      for (const m of g.nodes) if (m.shine && (!lead || this.gx(m) + this.gy(m) < this.gx(lead) + this.gy(lead))) lead = m;
      if (lead) lead.shine = 2;
      this.groups.push(g);
    }
  }
  private gx(n: Node) { return (n.act.where === 'board' ? (n.act.cell % 5) * 3 : 0) + n.lx; }
  private gy(n: Node) { return (n.act.where === 'board' ? ((n.act.cell / 5) | 0) * 3 : 0) + n.ly; }
  private inner(a: Actor) {
    const N = a.nodes;
    for (let i = 0; i < 9; i++) {
      if (!N[i].rt) continue;
      const r = i % 3 < 2 && N[i + 1].rt, d = i < 6 && N[i + 3].rt;
      if (r) this.link(N[i], N[i + 1], false);
      if (d) this.link(N[i], N[i + 3], false);
      if (r && d && N[i + 4].rt) this.quad(N[i], N[i + 1], N[i + 3], N[i + 4]);
    }
  }
  private link(a: Node, b: Node, diag: boolean) {
    const key = a.id < b.id ? a.id * 0x200000 + b.id : b.id * 0x200000 + a.id;
    const l = this.links.get(key);
    if (l) { l.on = true; l.diag = diag; } else this.links.set(key, { a, b, s: 0, v: 0, on: true, diag });
    a.adj.push(b); b.adj.push(a);
  }
  private quad(a: Node, b: Node, c: Node, d: Node) {
    // a diagonal pair names the square whatever way the tile is turned
    const [u, v] = Math.min(a.id, d.id) < Math.min(b.id, c.id) ? [a.id, d.id] : [b.id, c.id];
    const key = Math.min(u, v) * 0x200000 + Math.max(u, v);
    const q = this.quads.get(key);
    if (q) { q.on = true; q.a = a; q.b = b; q.c = c; q.d = d; } else this.quads.set(key, { a, b, c, d, s: 0, on: true });
  }
  /** skip growth animations (hard sync, snapshot) */
  settle() {
    for (const a of this.actors) a.settle(this.pitch);
    for (const [k, l] of this.links) if (l.on) { l.s = 1; l.v = 0; } else this.links.delete(k);
    for (const [k, q] of this.quads) if (q.on) q.s = 1; else this.quads.delete(k);
  }

  /** Send a wave through the goo connected to `from`. */
  ripple(from: Node[], x: number, y: number, power: number, lit = 0) {
    const s = ++this.stamp, q = this.queue;
    q.length = 0;
    for (const n of from) if (n.rt) { n.mark = s; n.order = 0; q.push(n); }
    for (let i = 0; i < q.length; i++) {
      const n = q[i], dx = n.x - x, dy = n.y - y, d = Math.hypot(dx, dy) || 1, f = (power * 0.86 ** n.order) / d;
      n.impT = 0.001 + n.order * WAVE; n.impX = dx * f; n.impY = dy * f;
      if (lit) n.pulse = Math.max(n.pulse, lit * 0.8 ** n.order);
      for (const m of n.adj) if (m.mark !== s) { m.mark = s; m.order = n.order + 1; q.push(m); }
    }
  }

  step(dt: number, time: number) {
    const P = this.pitch, sub = Math.max(1, Math.ceil(dt / 0.0085)), h = dt / sub;
    let motion = 0;
    for (const a of this.actors) {
      a.aim(P);
      const vx = dt ? (a.x - a.px) / dt : 0, vy = dt ? (a.y - a.py) / dt : 0, w = dt ? (a.rot - a.pr) / dt : 0;
      a.px = a.x; a.py = a.y; a.pr = a.rot;
      motion += Math.abs(vx) + Math.abs(vy) + Math.abs(w) * 10;
      const lim = P * (a.where === 'board' ? 0.5 : a.where === 'hand' ? 0.24 : 0.36) * a.s;
      for (const n of a.nodes) {
        if (!n.rt && n.r < 0.02) { n.r = 0; n.rv = 0; n.x = n.tx; n.y = n.ty; n.vx = n.vy = 0; n.heat = n.pulse = 0; continue; }
        const tvx = (vx - (n.ty - a.y) * w) * 0.86, tvy = (vy + (n.tx - a.x) * w) * 0.86;
        for (let i = 0; i < sub; i++) {
          if (n.impT > 0 && (n.impT -= h) <= 0) { n.vx += n.impX; n.vy += n.impY; n.impT = 0; }
          n.vx += ((n.tx - n.x) * 380 - (n.vx - tvx) * 13.5) * h;
          n.vy += ((n.ty - n.y) * 380 - (n.vy - tvy) * 13.5) * h;
          n.x += n.vx * h; n.y += n.vy * h;
          n.rv += ((n.rt * (1 + n.swell) - n.r) * 950 - n.rv * 27) * h;
          n.r += n.rv * h;
        }
        const ox = n.x - n.tx, oy = n.y - n.ty, o = Math.hypot(ox, oy);
        if (o > lim) { n.x = n.tx + (ox / o) * lim; n.y = n.ty + (oy / o) * lim; }
        if (n.r < 0) n.r = 0;
        n.heat += (n.heatT - n.heat) * chase(16, dt);
        n.pulse *= Math.exp(-4.2 * dt);
        if (n.pulse < 0.01) n.pulse = 0;
        motion += Math.abs(n.vx - vx) + Math.abs(n.vy - vy) + Math.abs(n.rv) * 20 + Math.abs(n.heatT - n.heat) * 40 + n.pulse * 40 + n.impT;
      }
    }
    for (const [k, l] of this.links) {
      const f = 150 * l.s * dt, ex = (l.b.x - l.b.tx - l.a.x + l.a.tx) * f, ey = (l.b.y - l.b.ty - l.a.y + l.a.ty) * f;
      l.a.vx += ex; l.a.vy += ey; l.b.vx -= ex; l.b.vy -= ey;
      if (l.on) {
        l.v += ((1 - l.s) * 260 - l.v * 21) * dt;
        l.s = Math.max(0, l.s + l.v * dt);
        motion += Math.abs(l.v) * 10;
      } else {
        l.v = 0;
        l.s -= dt * (6 + Math.hypot(l.b.x - l.a.x, l.b.y - l.a.y) / P);
        motion += 5;
        if (l.s <= 0) this.links.delete(k);
      }
    }
    for (const [k, q] of this.quads) {
      if (q.on) q.s = Math.min(1, q.s + dt * 6); else if ((q.s -= dt * 9) <= 0) this.quads.delete(k);
    }
    this.motion = motion;
    this.build(time);
  }

  private find(i: number): number { const p = this.parent; while (p[i] !== i) i = p[i] = p[p[i]]; return i; }
  private emit(g: number, ax: number, ay: number, bx: number, by: number, ra: number, rb: number, mid: number, heat: number) {
    if (this.count >= MAX_PRIMS) return;
    const o = this.count * 8, p = this.prim;
    p[o] = ax; p[o + 1] = ay; p[o + 2] = bx; p[o + 3] = by; p[o + 4] = ra; p[o + 5] = rb; p[o + 6] = mid; p[o + 7] = heat > 1 ? 1 : heat;
    this.primGroup[this.count++] = g;
  }
  /** Turn nodes and links into shader primitives, sorted by visual group. */
  build(time: number) {
    const live = this.live, P = this.pitch, idle = this.idle;
    live.length = 0;
    this.count = 0;
    for (const a of this.actors) for (const n of a.nodes) if (n.r > 0.03) { n.vi = live.length; n.nl = 0; this.parent[n.vi] = n.vi; live.push(n); }
    for (const l of this.links.values()) {
      if (l.a.r <= 0.03 || l.b.r <= 0.03 || l.s < 0.02) continue;
      this.parent[this.find(l.a.vi)] = this.find(l.b.vi);
      const w = l.s > 1 ? 1 : l.s;
      l.a.nl += w; l.b.nl += w;
    }
    const rad = (n: Node) => {
      const b = idle ? 1 + 0.022 * Math.sin(time * 2.1 + n.tx * 0.035 + n.ty * 0.028) : 1;
      return n.r * R_PIP * P * n.act.s * b;
    };
    const slim = (n: Node) => (n.nl > 1 ? Math.log(n.nl) * K_SMIN * P : 0);
    const key = (n: Node) => this.find(n.vi);
    const heat = (n: Node) => Math.max(n.heat, n.pulse);
    for (const l of this.links.values()) {
      const a = l.a, b = l.b;
      if (a.r <= 0.03 || b.r <= 0.03 || l.s < 0.02) continue;
      const ra = rad(a) - slim(a), rb = rad(b) - slim(b), g = key(a), dx = b.x - a.x, dy = b.y - a.y;
      if (l.s < 0.42) { // two feelers reaching for each other
        const k = (l.s / 0.42) * 0.52, tip = 0.1 * P;
        this.emit(g, a.x, a.y, a.x + dx * k, a.y + dy * k, ra, tip, (ra + tip) * 0.42, heat(a));
        this.emit(g, b.x, b.y, b.x - dx * k, b.y - dy * k, rb, tip, (rb + tip) * 0.42, heat(b));
      } else {
        const rest = P * (l.diag ? 1.414 : 1) * a.act.s, st = Math.hypot(dx, dy) / rest;
        const thick = Math.min(1.12, 0.24 + (l.s - 0.42) * 1.31) * Math.max(0.16, Math.min(1.08, 1.7 - 0.7 * st)) * (l.diag ? 0.7 : 1);
        const mid = Math.min(a.r, b.r) * R_MID * P * a.act.s * thick;
        this.emit(g, a.x, a.y, b.x, b.y, ra, rb, mid, (heat(a) + heat(b)) / 2);
      }
    }
    for (const n of live) if (n.nl < 0.42) { const r = rad(n); this.emit(key(n), n.x, n.y, n.x, n.y, r, r, r, heat(n)); }
    for (const q of this.quads.values()) {
      const m = Math.min(q.a.r, q.b.r, q.c.r, q.d.r);
      if (m <= 0.1) continue;
      const r = 0.5 * P * q.a.act.s * m * q.s;
      const x = (q.a.x + q.b.x + q.c.x + q.d.x) / 4, y = (q.a.y + q.b.y + q.c.y + q.d.y) / 4;
      if (r > 1) this.emit(key(q.a), x, y, x, y, r, r, r, (heat(q.a) + heat(q.b) + heat(q.c) + heat(q.d)) / 4);
    }
    // counting sort by group; goo of a lifted tile goes last
    const N = live.length, B = this.bucket, G = this.primGroup;
    B.fill(0, 0, 2 * N + 2);
    for (const n of live) if (n.act.over) B[this.find(n.vi)] = -1;
    let under = 0;
    for (let i = 0; i < this.count; i++) { if (B[G[i]] === -1) G[i] += N; else under++; }
    for (let i = 0; i < N; i++) B[i] = 0;
    for (let i = 0; i < this.count; i++) B[G[i] + 1]++;
    for (let i = 0; i < 2 * N; i++) B[i + 1] += B[i];
    for (let i = 0; i < this.count; i++) this.order[B[G[i]]++] = i;
    this.overFrom = under;
  }
  stats() { return { nodes: this.live.length, links: this.links.size, prims: this.count }; }
}
