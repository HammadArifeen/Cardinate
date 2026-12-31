/** Particles, stains, rings, flying numbers and big words. Pools are reused; nothing is allocated per frame. */
import { CRUMB, INK } from '../contract/theme';
import { ZING, CRUMB_SHAPE } from '../art/glyphs';
import { FONT, drawFace, drawText, type G } from './art';
import { TAU, clamp, outBack, outCubic, rnd } from './util';

export const enum Bit { Drop, Shard, Spark, Puff, Crumb, Bubble, Ring }
interface P { on: boolean; kind: Bit; x: number; y: number; vx: number; vy: number; z: number; vz: number; r: number; t: number; life: number; rot: number; vr: number; col: string; dark: string; wait: number; stain: boolean }
interface Stain { x: number; y: number; r: number; t: number; life: number; rot: number; v: number }
export interface Float { on: boolean; text: string; x: number; y: number; toX: number; toY: number; size: number; t: number; hold: number; life: number; fill: string; pop: number; held: boolean; /** hurried out of the way of a newer number */ rush: boolean }
export interface Word { text: string; x: number; y: number; size: number; fill: string; t: number; out: number; sub: string; wild: number; room: number }

const SPLATS: Path2D[] = [];
function splats() {
  if (SPLATS.length) return SPLATS;
  for (let v = 0; v < 6; v++) {
    const p = new Path2D(), n = 5 + (v % 3);
    p.arc(0, 0, 0.62, 0, TAU);
    for (let i = 0; i < n; i++) { // fat arms ending in a bead, all wound the same way so they union
      const a = (i / n) * TAU + Math.sin(i * 7.3 + v) * 0.3, len = 0.62 + 0.36 * Math.abs(Math.sin(i * 3.1 + v * 1.7)), w = 0.15 + 0.12 * Math.abs(Math.cos(i * 2.3 + v));
      const c = Math.cos(a), s = Math.sin(a), at = (r: number, q: number): [number, number] => [c * r - s * q, s * r + c * q];
      p.moveTo(...at(0.35, -w * 2.2));
      p.quadraticCurveTo(...at(0.66, -w * 0.75), ...at(len, -w * 0.8));
      p.lineTo(...at(len, w * 0.8));
      p.quadraticCurveTo(...at(0.66, w * 0.75), ...at(0.35, w * 2.2));
      p.closePath();
      p.moveTo(c * len + w, s * len); p.arc(c * len, s * len, w, 0, TAU);
      if (i % 3 === v % 3) { const f = len + 0.3; p.moveTo(c * f + w * 0.55, s * f); p.arc(c * f, s * f, w * 0.55, 0, TAU); }
    }
    SPLATS.push(p);
  }
  return SPLATS;
}

export class Fx {
  private bits: P[] = [];
  private cursor = 0;
  private stains: Stain[] = [];
  floats: Float[] = [];
  words: Word[] = [];
  trauma = 0;
  goo = '#FF3D8B'; dark = '#C4125C'; light = '#FF9CC4';
  /** goo flood level 0..1 over the whole view */
  flood = 0;
  calm = false;
  private spark = new Path2D(ZING);
  private crumb = new Path2D(CRUMB_SHAPE);

  get active() { return this.busy || this.floats.some((f) => f.on) || this.words.length > 0 || this.trauma > 0 || this.flood > 0; }
  get staining() { return this.stains.length > 0; }
  private busy = false;

  clear() { for (const b of this.bits) b.on = false; this.stains.length = 0; for (const f of this.floats) f.on = false; this.words.length = 0; this.trauma = 0; this.flood = 0; this.busy = false; }
  private take(kind: Bit, x: number, y: number, r: number, life: number): P {
    let b: P | undefined;
    for (let i = 0; i < this.bits.length && !b; i++) { this.cursor = (this.cursor + 1) % this.bits.length; if (!this.bits[this.cursor].on) b = this.bits[this.cursor]; }
    if (!b) {
      b = { on: true, kind, x, y, vx: 0, vy: 0, z: 0, vz: 0, r, t: 0, life, rot: 0, vr: 0, col: '', dark: '', wait: 0, stain: false };
      if (this.bits.length < 700) this.bits.push(b); else this.bits[this.cursor = (this.cursor + 1) % 700] = b;
    }
    b.on = true; b.kind = kind; b.x = x; b.y = y; b.vx = b.vy = b.z = b.vz = 0; b.r = r; b.t = 0; b.life = life; b.rot = rnd(TAU); b.vr = 0; b.wait = 0; b.stain = false;
    this.busy = true;
    return b;
  }
  drop(x: number, y: number, r: number, ang: number, speed: number, lift: number, stain = true) {
    const b = this.take(Bit.Drop, x, y, r, 3);
    b.vx = Math.cos(ang) * speed; b.vy = Math.sin(ang) * speed; b.vz = lift; b.col = this.goo; b.dark = this.dark; b.stain = stain;
    return b;
  }
  /** goo spray in all directions */
  spray(x: number, y: number, n: number, r: number, speed: number, stain = true) {
    if (this.calm) n = Math.ceil(n / 2);
    for (let i = 0; i < n; i++) this.drop(x, y, r * rnd(0.45, 1.15), rnd(TAU), speed * rnd(0.25, 1), rnd(180, 420), stain && i % 2 === 0);
  }
  shards(x: number, y: number, n: number, size: number, col: string, dark: string, speed = 260) {
    for (let i = 0; i < n; i++) {
      const b = this.take(Bit.Shard, x + rnd(-size, size), y + rnd(-size, size), size * rnd(0.3, 0.7), rnd(0.45, 0.8)), a = Math.atan2(b.y - y, b.x - x);
      b.vx = Math.cos(a) * speed * rnd(0.5, 1.2); b.vy = Math.sin(a) * speed * rnd(0.5, 1.2) - 80; b.vz = 0; b.vr = rnd(-9, 9); b.col = col; b.dark = dark;
    }
  }
  sparks(x: number, y: number, n: number, r: number, speed: number, col = '#FFFFFF') {
    for (let i = 0; i < n; i++) { const b = this.take(Bit.Spark, x, y, r * rnd(0.6, 1.2), rnd(0.3, 0.6)), a = (i / n) * TAU + rnd(0.6); b.vx = Math.cos(a) * speed * rnd(0.6, 1.1); b.vy = Math.sin(a) * speed * rnd(0.6, 1.1); b.col = col; b.vr = rnd(-5, 5); b.rot = 0; }
  }
  puffs(x: number, y: number, n: number, r: number, speed: number, col = INK, life = 0.5) {
    for (let i = 0; i < n; i++) { const b = this.take(Bit.Puff, x, y, r * rnd(0.6, 1.3), life * rnd(0.7, 1.2)), a = (i / n) * TAU + rnd(0.5); b.vx = Math.cos(a) * speed * rnd(0.6, 1.2); b.vy = Math.sin(a) * speed * rnd(0.6, 1.2); b.col = col; }
  }
  crumbs(x: number, y: number, n: number, r: number) {
    for (let i = 0; i < n; i++) { const b = this.take(Bit.Crumb, x, y, r * rnd(0.7, 1.1), rnd(0.55, 0.8)); b.vx = rnd(-70, 70); b.vy = -rnd(120, 240); b.vz = 0; b.vr = rnd(-7, 7); }
  }
  bubbles(x: number, y: number, n: number, r: number, speed: number, ang?: number) {
    for (let i = 0; i < n; i++) { const b = this.take(Bit.Bubble, x, y, r * rnd(0.4, 1.2), rnd(0.4, 0.9)), a = ang === undefined ? rnd(TAU) : ang + rnd(-0.35, 0.35), v = speed * rnd(0.4, 1.1); b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v; b.wait = ang === undefined ? 0 : rnd(0.2); }
  }
  ring(x: number, y: number, r: number, life = 0.35, col = '#FFFFFF', wait = 0) { const b = this.take(Bit.Ring, x, y, r, life); b.col = col; b.wait = wait; }
  stain(x: number, y: number, r: number, life = rnd(1.4, 2.6)) {
    if (this.stains.length > 70) this.stains.shift();
    this.stains.push({ x, y, r, t: 0, life, rot: rnd(TAU), v: (Math.random() * 6) | 0 });
  }
  float(text: string, x: number, y: number, size: number, fill = '#FFFFFF', toX = x, toY = y - 54, life = 0.62, hold = 0.32): Float {
    let f = this.floats.find((q) => !q.on);
    if (!f) this.floats.push((f = {} as Float));
    return Object.assign(f, { on: true, text, x, y, toX, toY, size, t: 0, hold, life, fill, pop: 0, held: false, rush: false });
  }
  /** A new count is starting: numbers still hanging in the air shoot off to the score tube, so two never read as one. */
  hurry(toX: number, toY: number) {
    for (const f of this.floats) if (f.on && !f.held && !f.rush) { const [x, y] = Fx.pose(f); Object.assign(f, { x, y, toX, toY, t: 0, hold: 0, life: 0.2, rush: true }); }
  }
  /** Moves a new number up or down until it clears the ones already showing. */
  dodge(f: Float, text: string, top: number) {
    const wide = (q: Float, s: string) => (Math.max(2, s.length) * q.size * 0.6) / 2;
    for (let i = 0; i < 4; i++) {
      const hit = this.floats.find((q) => { if (q === f || !q.on || q.rush) return false; const [x, y] = Fx.pose(q); return Math.abs(x - f.x) < wide(f, text) + wide(q, q.text) && Math.abs(y - f.y) < (f.size + q.size) * 0.5; });
      if (!hit) return;
      const y = Fx.pose(hit)[1], step = (f.size + hit.size) * 0.54, up = y - step, dy = (up > top && f.y <= y ? up : y + step) - f.y;
      f.y += dy; f.toY += dy;
    }
  }
  private static pose(f: Float): [number, number] {
    const k = f.t <= f.hold ? 0 : clamp((f.t - f.hold) / f.life), e = f.rush ? k * (2 - k) : k * k;
    return [f.x + (f.toX - f.x) * e, f.y + (f.toY - f.y) * e];
  }
  word(text: string, x: number, y: number, size: number, fill: string, room: number, sub = '', wild = 0): Word {
    const w = { text, x, y, size, fill, room, t: 0, out: -1, sub, wild };
    this.words.push(w);
    return w;
  }
  shake(a: number) { if (!this.calm) this.trauma = Math.min(1.6, Math.max(this.trauma, a)); }

  update(dt: number) {
    let any = false;
    for (const b of this.bits) {
      if (!b.on) continue;
      if (b.wait > 0) { b.wait -= dt; any = true; continue; }
      b.t += dt;
      if (b.t >= b.life) { b.on = false; continue; }
      any = true;
      b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.vr * dt;
      if (b.kind === Bit.Drop) {
        b.vz -= 1150 * dt; b.z += b.vz * dt;
        if (b.z <= 0 && b.vz < 0) { b.on = false; if (b.stain) this.stain(b.x, b.y, b.r * rnd(1.5, 2.2)); }
      } else if (b.kind === Bit.Shard || b.kind === Bit.Crumb) b.vy += 900 * dt;
      else if (b.kind === Bit.Puff || b.kind === Bit.Spark || b.kind === Bit.Bubble) { const d = Math.exp(-4.5 * dt); b.vx *= d; b.vy *= d; }
    }
    this.busy = any;
    for (const f of this.floats) if (f.on) { f.pop = Math.max(0, f.pop - dt * 7); if (!f.held) { f.t += dt; if (f.t > f.hold + f.life) f.on = false; } }
    let j = 0;
    for (const w of this.words) { w.t += dt; if (w.out < 0 || (w.out -= dt) > 0) this.words[j++] = w; }
    this.words.length = j;
    this.trauma = Math.max(0, this.trauma - dt * 1.9);
    j = 0;
    for (const s of this.stains) { s.t += dt; if (s.t < s.life) this.stains[j++] = s; }
    this.stains.length = j;
  }

  drawStains(g: G) {
    const sp = splats();
    for (const s of this.stains) {
      const k = Math.min(1, s.t / 0.12), out = clamp((s.life - s.t) / (s.life * 0.45)), z = s.r * outBack(k) * (0.35 + 0.65 * out);
      if (z <= 0.2) continue;
      if (s.r < 9) { // small ones are just wet dots
        g.fillStyle = this.dark; g.beginPath(); g.arc(s.x, s.y + 1.2, z * 0.7, 0, TAU); g.fill();
        g.fillStyle = this.goo; g.beginPath(); g.arc(s.x, s.y, z * 0.7, 0, TAU); g.fill();
        continue;
      }
      for (const [c, o] of [[this.dark, Math.min(2.2, s.r * 0.12)], [this.goo, 0]] as const) {
        g.save(); g.translate(s.x, s.y + o); g.rotate(s.rot); g.scale(z, z); g.fillStyle = c; g.fill(sp[s.v]); g.restore();
      }
      if (z > 6) { g.fillStyle = this.light; g.beginPath(); g.ellipse(s.x - z * 0.22, s.y - z * 0.24, z * 0.17, z * 0.09, -0.62, 0, TAU); g.fill(); }
    }
  }
  drawBits(g: G) {
    for (const b of this.bits) {
      if (!b.on || b.wait > 0) continue;
      const k = b.t / b.life;
      switch (b.kind) {
        case Bit.Drop: {
          const y = b.y - b.z, vy = b.vy - b.vz, v = Math.hypot(b.vx, vy), st = 1 + Math.min(0.55, v / 900);
          g.save(); g.translate(b.x, y); g.rotate(Math.atan2(vy, b.vx)); g.scale(st, 1 / Math.sqrt(st));
          g.fillStyle = b.dark; g.beginPath(); g.arc(0, 0, b.r, 0, TAU); g.fill();
          g.fillStyle = b.col; g.beginPath(); g.arc(0, 0, b.r * 0.8, 0, TAU); g.fill(); g.restore();
          g.fillStyle = '#FFFFFF'; g.beginPath(); g.arc(b.x - b.r * 0.28, y - b.r * 0.32, b.r * 0.2, 0, TAU); g.fill(); break;
        }
        case Bit.Shard: {
          const s = b.r * (1 - k * k);
          g.save(); g.translate(b.x, b.y); g.rotate(b.rot);
          g.fillStyle = b.dark; g.beginPath(); g.moveTo(-s, -s * 0.5 + 2); g.lineTo(s * 0.8, -s * 0.8 + 2); g.lineTo(s * 0.4, s + 2); g.fill();
          g.fillStyle = b.col; g.beginPath(); g.moveTo(-s, -s * 0.5); g.lineTo(s * 0.8, -s * 0.8); g.lineTo(s * 0.4, s); g.fill(); g.restore(); break;
        }
        case Bit.Spark: {
          const s = (b.r * 2 * (1 - k * k)) / 100;
          g.save(); g.translate(b.x, b.y); g.rotate(b.rot); g.scale(s, s); g.translate(-50, -50); g.fillStyle = b.col; g.fill(this.spark); g.restore(); break;
        }
        case Bit.Puff: g.fillStyle = b.col; g.beginPath(); g.arc(b.x, b.y, b.r * (0.5 + k) * (1 - k ** 3), 0, TAU); g.fill(); break;
        case Bit.Crumb: {
          const s = (b.r * 2 * (1 - k ** 4)) / 100;
          g.save(); g.translate(b.x, b.y); g.rotate(b.rot); g.scale(s, s); g.translate(-50, -50); g.fillStyle = CRUMB; g.fill(this.crumb); g.restore(); break;
        }
        case Bit.Bubble: {
          const r = b.r * outBack(Math.min(1, k * 4)) * (k > 0.85 ? (1 - k) / 0.15 : 1);
          g.fillStyle = '#A9C6E8'; g.beginPath(); g.arc(b.x, b.y + r * 0.18, Math.max(0, r), 0, TAU); g.fill();
          g.fillStyle = '#FFFFFF'; g.beginPath(); g.arc(b.x, b.y, Math.max(0, r), 0, TAU); g.fill(); break;
        }
        case Bit.Ring: {
          const e = outCubic(k);
          g.strokeStyle = b.col; g.lineWidth = Math.max(0.1, Math.min(9, b.r * 0.07) * (1 - k)); g.beginPath(); g.arc(b.x, b.y, b.r * (0.35 + 0.65 * e), 0, TAU); g.stroke();
        }
      }
    }
  }
  drawFloats(g: G) {
    for (const f of this.floats) {
      if (!f.on) continue;
      const k = f.t <= f.hold ? 0 : (f.t - f.hold) / f.life, e = k * k, [x, y] = Fx.pose(f), s = f.size * (1 + f.pop * 0.3) * (k > 0 ? 1 - e * 0.45 : outBack(Math.min(1, f.held || f.rush ? 1 : f.t / 0.12)));
      if (s < 1) continue;
      g.globalAlpha = k > 0.75 ? (1 - k) * 4 : 1;
      drawText(g, f.text, x, y, s, f.fill);
      g.globalAlpha = 1;
    }
  }
  /** Letters slam in one after another on a slight arc. */
  drawWords(g: G) {
    for (const w of this.words) {
      g.font = `${w.size}px ${FONT}`;
      w.size *= Math.min(1, w.room / (g.measureText(w.text).width + w.size * 0.3)); // never wider than the screen
      g.font = `${w.size}px ${FONT}`;
      const total = g.measureText(w.text).width, n = w.text.length, gone = w.out >= 0 ? clamp(w.out / 0.22) : 1;
      let x = -total / 2;
      const spots: [string, number, number][] = [];
      for (const ch of w.text) { const cw = g.measureText(ch).width; spots.push([ch, x + cw / 2, cw]); x += cw; }
      g.save(); g.translate(w.x, w.y); g.scale(gone, gone * (2 - gone));
      for (const pass of [0, 1]) spots.forEach(([ch, cx], i) => {
        const t = clamp((w.t - i * 0.022) / 0.18);
        if (t <= 0) return;
        const e = outBack(t), u = cx / total, jig = w.wild ? Math.sin(w.t * 17 + i * 1.9) * w.wild : 0;
        g.save(); g.translate(cx, u * u * w.size * 0.9 - (1 - e) * w.size * 0.8 + jig * w.size * 0.06); g.rotate(u * 0.22 + jig * 0.08); g.scale(e, e);
        g.font = `${w.size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
        if (!pass) { g.strokeStyle = INK; g.lineWidth = w.size * 0.24; g.strokeText(ch, 0, w.size * 0.09); g.strokeText(ch, 0, 0); }
        else { g.fillStyle = w.fill; g.fillText(ch, 0, 0); }
        g.restore();
      });
      const st = clamp((w.t - n * 0.022 - 0.04) / 0.18);
      if (w.sub && st > 0) {
        let z = Math.max(26, w.size * 0.72);
        g.font = `${z}px ${FONT}`; z *= Math.min(1, w.room / (g.measureText(w.sub).width + z * 0.3));
        g.scale(outBack(st), outBack(st)); drawText(g, w.sub, 0, w.size * 1.02, z, '#FFFFFF');
      }
      g.restore();
    }
  }
  /** the goo rises over everything, and it has a face */
  drawFlood(g: G, w: number, h: number, bleed: number, time: number, line: string) {
    if (this.flood <= 0) return;
    const top = h + bleed - this.flood * (h + bleed * 2.2), x0 = -24, x1 = w + 36;
    for (const [c, o] of [[this.dark, -9], [this.goo, 0], [this.light, 16]] as const) {
      const y = (x: number) => top + o + Math.sin(x * 0.021 + time * 5) * 11 + Math.sin(x * 0.047 - time * 3.4) * 7;
      g.beginPath(); g.moveTo(x0, y(x0)); for (let x = x0 + 12; x <= x1; x += 12) g.lineTo(x, y(x));
      if (o > 0) { g.strokeStyle = c; g.lineWidth = 6; g.lineCap = 'round'; g.setLineDash([46, 70, 14, 60]); g.stroke(); g.setLineDash([]); } else { g.lineTo(x1, h + bleed + 40); g.lineTo(x0, h + bleed + 40); g.fillStyle = c; g.fill(); }
    }
    const r = Math.min(60, w * 0.135), look = Math.sin(time * 4);
    drawFace(g, { x: w / 2 + look * 6, y: top + r * 2.1 + Math.sin(time * 7) * 6, r, gap: r * 1.08, lx: look * 0.6, ly: -0.7, blink: 0, mood: 'thrilled', mouth: 1, dark: this.dark, goo: this.goo, line, time, tilt: Math.sin(time * 5) * 0.06 });
  }
}
