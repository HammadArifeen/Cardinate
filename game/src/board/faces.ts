/** One face per creature: picks the roomiest spot, travels there smoothly, and merges when creatures join. */
import { EDGE_PIP, drawFace, type FaceLook, type G, type Mood } from './art';
import type { Actor, Group, Node } from './sim';
import { chase, clamp, lerp, rnd } from './util';

export class Face {
  x = 0; y = 0; r = 0; gap = 0; mouth = 0;
  /** pips the face sits on: 1, 2 (side by side), 4 or 6 */
  at: Node[] = [];
  members: Node[] = [];
  size = 0; want = 0; wantGap = 0;
  hand: Actor | null = null;
  into: Face | null = null; merge = 0; dying = false;
  mood: Mood = 'idle'; hold = 0;
  lx = 0; ly = 0; glx = 0; gly = 0; glance = rnd(1, 4);
  /** the tile it rides on and where that was last frame */
  ride: Actor | null = null; ax = 0; ay = 0; ar = 0;
  blink = 0; nextBlink = rnd(0.5, 4); bump = 0; fresh = true;
}
/** a face there would hide the arrow */
const underArrow = (n: Node) => { const t = n.act.tile; return t.kind !== 'plain' && t.dirs.some((d) => EDGE_PIP[d] === (n.ly + 1) * 3 + n.lx + 1); };
const wants = (size: number) => 0.165 + 0.066 * Math.sqrt(size);

export class Faces {
  list: Face[] = [];
  private look: FaceLook = { x: 0, y: 0, r: 0, gap: 0, lx: 0, ly: 0, blink: 0, mood: 'idle', mouth: 0, dark: '', goo: '', line: '', time: 0, tilt: 0 };

  regroup(groups: Group[], instant = false) {
    const owner = new Map<Group, Face>(), biggest = new Map<Actor, Group>();
    for (const g of groups) if (g.hand && (biggest.get(g.hand)?.nodes.length ?? 1) < g.nodes.length) biggest.set(g.hand, g);
    const allowed = (g: Group) => g.nodes.length > 1 && (!g.hand || biggest.get(g.hand) === g);
    this.list.sort((a, b) => b.size - a.size);
    for (const f of this.list) {
      if (f.into || f.dying) continue;
      const n = f.at.find((q) => q.rt && q.group) ?? f.members.find((q) => q.rt && q.group);
      const g = n?.group;
      if (!g || !allowed(g)) { f.dying = true; continue; }
      const lead = owner.get(g);
      if (lead) { f.into = lead; f.merge = 0; } else { owner.set(g, f); this.seat(f, g); }
    }
    for (const g of groups) if (allowed(g) && !owner.has(g)) { const f = new Face(); this.seat(f, g); owner.set(g, f); this.list.push(f); }
    if (instant) {
      this.list = this.list.filter((f) => !f.into && !f.dying);
      for (const f of this.list) { this.aim(f); f.r = f.want; f.gap = f.wantGap; f.mouth = f.size >= 6 ? 1 : 0; f.fresh = false; }
    }
  }
  faceOf(g: Group | null) { return g ? this.list.find((f) => !f.into && !f.dying && f.members === g.nodes) : undefined; }

  private seat(f: Face, g: Group) {
    const grid = new Map<number, Node>(), key = (x: number, y: number) => x * 32 + y;
    let mx = 0, my = 0;
    const pos = g.nodes.map((n) => {
      const c = n.act.where === 'board' ? n.act.cell : 0, x = (c % 5) * 3 + n.lx + 2, y = ((c / 5) | 0) * 3 + n.ly + 2;
      grid.set(key(x, y), n); mx += x; my += y;
      return [x, y] as const;
    });
    mx /= pos.length; my /= pos.length;
    const des = wants(g.nodes.length);
    let best = -1e9, at: Node[] = [], room = 0;
    const special = (n: Node) => (n.pip > 1 ? 1 : 0) + (underArrow(n) ? 2.5 : 0);
    const consider = (nodes: (Node | undefined)[], x: number, y: number, avail: number, cover: number) => {
      const list = nodes as Node[];
      const score = (Math.min(avail, des) / des) * 10 - Math.hypot(x - mx, y - my) * 0.3 - cover * 1.7 + (f.at.length === list.length && f.at[0] === list[0] ? 0.9 : 0);
      if (score > best) { best = score; at = list; room = avail; }
    };
    pos.forEach(([x, y], i) => {
      const n = g.nodes[i], q = (dx: number, dy: number) => grid.get(key(x + dx, y + dy));
      consider([n], x, y, 0.26, special(n) * 2.4);
      const r = q(1, 0), d = q(0, 1), e = q(1, 1);
      if (r) consider([n, r], x + 0.5, y, 0.37, (special(n) + special(r)) * 1.7);
      if (r && d && e) consider([n, r, d, e], x + 0.5, y + 0.5, 0.47, (special(n) + special(r) + special(d) + special(e)) * 0.8);
      const r2 = q(2, 0), e2 = q(2, 1);
      if (r && d && e && r2 && e2 && des > 0.47) consider([r, n, r2, d, e, e2], x + 1, y + 0.5, 0.62, [n, r, r2, d, e, e2].reduce((c, m) => c + special(m), 0) * 0.6);
      if (r && d && e && q(-1, 0) && q(0, -1) && q(-1, -1) && q(1, -1) && q(-1, 1)) {
        let c = 0; for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) c += special(q(u, v)!) * (v === 1 ? 0.3 : 0.6);
        consider([n], x, y, 0.76, c + special(n) * 0.6);
      }
    });
    f.at = at; f.members = g.nodes; f.size = g.nodes.length; f.hand = g.hand;
    f.want = Math.min(room, des) * (g.hand ? 0.94 : 1);
    f.wantGap = at.length === 2 ? Math.max(f.want * 1.07, 0.4) : at.length === 6 ? Math.max(f.want * 1.07, 0.6) : f.want * 1.08;
  }
  private aim(f: Face) {
    let x = 0, y = 0;
    for (const n of f.at) { x += n.x; y += n.y; }
    f.x = x / f.at.length; f.y = y / f.at.length;
  }
  react(f: Face | undefined, mood: Mood, secs: number) { if (f) { f.mood = mood; f.hold = secs; f.bump = 1; } }

  update(dt: number, idle: boolean, focus: { x: number; y: number } | null, moodOf: (f: Face) => Mood) {
    let j = 0;
    for (const f of this.list) {
      let x = 0, y = 0, s = 0;
      for (const n of f.at) { x += n.x; y += n.y; s += n.act.s; }
      x /= f.at.length; y /= f.at.length; s /= f.at.length;
      if (f.fresh) { f.x = x; f.y = y; f.fresh = false; }
      const a = f.at[0].act;
      if (f.ride === a) {
        const c = Math.cos(a.rot - f.ar), q = Math.sin(a.rot - f.ar), ox = f.x - f.ax, oy = f.y - f.ay;
        f.x = a.x + ox * c - oy * q; f.y = a.y + ox * q + oy * c;
      }
      f.ride = a; f.ax = a.x; f.ay = a.y; f.ar = a.rot;
      f.bump = Math.max(0, f.bump - dt * 4.5);
      if (f.into) {
        f.merge = Math.min(1, f.merge + dt / 0.3);
        const e = f.merge * f.merge;
        f.x = lerp(f.x, f.into.x, e); f.y = lerp(f.y, f.into.y, e); f.r = lerp(f.r, f.into.r * 0.5, e);
        if (f.merge >= 1) { f.into.bump = 1; continue; }
      } else if (f.dying) { f.r -= dt * 2.4; if (f.r <= 0.02) continue; }
      else {
        // stay glued to moving goo, glide when the seat itself changed
        const far = Math.hypot(x - f.x, y - f.y), k = chase(far > 60 ? 9 : 15, dt);
        f.x += (x - f.x) * k; f.y += (y - f.y) * k;
        f.r += (f.want * s - f.r) * chase(12, dt); f.gap += (f.wantGap * s - f.gap) * chase(12, dt);
        f.mouth += ((f.size >= 6 ? 1 : 0) - f.mouth) * chase(10, dt);
      }
      if (f.hold > 0) f.hold -= dt; else f.mood = moodOf(f);
      if (idle) {
        f.nextBlink -= dt;
        if (f.nextBlink < 0) f.nextBlink = Math.random() < 0.2 ? 0.24 : rnd(1.8, 5.5);
        f.blink = f.nextBlink < 0.13 && f.nextBlink >= 0 ? 1 - Math.abs(f.nextBlink / 0.065 - 1) : 0;
        if ((f.glance -= dt) < 0) { f.glance = rnd(1.2, 4); f.glx = rnd(-0.8, 0.8); f.gly = rnd(-0.5, 0.6); }
      } else f.blink = 0;
      let tx = f.glx, ty = f.gly;
      if (focus) { const dx = focus.x - f.x, dy = focus.y - f.y, d = Math.hypot(dx, dy) || 1, m = clamp(d / 40); tx = (dx / d) * m; ty = (dy / d) * m; }
      f.lx += (tx - f.lx) * chase(14, dt); f.ly += (ty - f.ly) * chase(14, dt);
      this.list[j++] = f;
    }
    this.list.length = j;
  }
  draw(g: G, pitch: number, time: number, dark: string, goo: string, line: string, over: boolean) {
    const L = this.look;
    for (const f of this.list) {
      if ((f.at[0].act.over) !== over) continue;
      const b = 1 + Math.sin(f.bump * Math.PI) * 0.22;
      const heft = clamp(f.at[0].r, 0, 1.4);
      L.x = f.x; L.y = f.y; L.r = f.r * pitch * b * heft; L.gap = Math.max(f.gap, f.r * 1.06) * pitch * b * heft;
      L.lx = f.lx; L.ly = f.ly; L.blink = f.blink; L.mood = f.mood; L.mouth = f.into ? 0 : f.mouth; L.dark = dark; L.goo = goo; L.line = line; L.time = time;
      if (f.mood === 'scared') { L.x += Math.sin(time * 41) * 0.9; }
      L.tilt = f.mood === 'curious' ? f.lx * 0.1 : f.mood === 'sleepy' ? Math.sin(time * 1.3 + f.want * 9) * 0.05 : 0;
      drawFace(g, L);
    }
  }
}
