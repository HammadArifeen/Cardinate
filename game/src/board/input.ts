/** One-finger input: drag, tap-to-turn, hold-to-pop, poke, inspect and ability targeting. */
import type { Cell, Dir, PipPos, PlacePreview, PopPreview, TargetMode } from '../contract/types';
import type { Board } from './board';
import type { Cover, Subject } from './bubble';
import { cellX, cellY } from './layout';
import type { Actor, Node } from './sim';
import { chase, clamp, lerp } from './util';

const TAP = 0.28, HOLD_INSPECT = 0.42, CHARGE_FROM = 0.12, CHARGE = 0.45, SLOP = 8;
type Mode = 'idle' | 'hand' | 'drag' | 'board' | 'target' | 'spent';
export interface Drag { actor: Actor; ox: number; oy: number; t: number; vx: number; seen: Map<number, PlacePreview>; stage: 'live' | 'sent' | 'back'; wait: number }
export interface Charge { x: number; y: number; t: number; group: Node[]; preview: PopPreview; at: PipPos }
/** `side` is chosen once per subject, so the bubble does not hop about while its number grows */
interface Bubble extends Subject { k: number; on: boolean; ttl: number; big: string; small: string; side: number }

export class Input {
  drag: Drag | null = null;
  hover: { actor: Actor; cell: number } | null = null;
  snap = 0;
  pressed: Actor | null = null;
  charge: Charge | null = null;
  bubble: Bubble = { x: 0, y: 0, r: 0, avoid: [], k: 0, on: false, ttl: 0, big: '', small: '', side: -1 };
  aim: PipPos | null = null;
  first: Cell | null = null;
  focus: { x: number; y: number } | null = null;
  private mode: Mode = 'idle';
  private pid: number | null = null;
  private x = 0; private y = 0; private x0 = 0; private y0 = 0; private t = 0;
  private swollen: Node[] = []; private relax = 0;
  private spot = { x: 0, y: 0 };
  private turnWait = 0;

  constructor(private b: Board) {
    const h = b.host;
    h.addEventListener('pointerdown', this.down); h.addEventListener('pointermove', this.move);
    h.addEventListener('pointerup', this.up); h.addEventListener('pointercancel', this.lost);
    h.addEventListener('lostpointercapture', this.lost); h.addEventListener('contextmenu', this.menu);
    window.addEventListener('blur', this.away);
  }
  destroy() {
    const h = this.b.host;
    h.removeEventListener('pointerdown', this.down); h.removeEventListener('pointermove', this.move);
    h.removeEventListener('pointerup', this.up); h.removeEventListener('pointercancel', this.lost);
    h.removeEventListener('lostpointercapture', this.lost); h.removeEventListener('contextmenu', this.menu);
    window.removeEventListener('blur', this.away);
  }
  /** the finger-up may never arrive once the page is out of sight */
  away = () => { if (this.pid !== null) this.cancel(); };
  get active() { return this.mode !== 'idle' || !!this.drag || this.bubble.k > 0 || this.bubble.on || this.relax > 0 || this.turnWait > 0; }
  private menu = (e: Event) => e.preventDefault();
  private locate(e: PointerEvent) { const r = this.b.host.getBoundingClientRect(); this.x = e.clientX - r.left; this.y = e.clientY - r.top; }

  /* ------------------------------------------------------------ pointer */
  private down = (e: PointerEvent) => {
    const b = this.b;
    if (this.pid !== null && e.isPrimary) this.cancel(); // a new first finger: the old one left without saying so
    if (this.pid !== null || !b.enabled || (e.pointerType === 'mouse' && e.button !== 0)) return;
    this.locate(e);
    this.x0 = this.x; this.y0 = this.y; this.t = 0;
    const mode = b.targeting ? this.targetDown() : this.y > b.l.trayY - 18 ? this.handDown() : this.boardDown();
    if (mode === 'idle') return;
    if (e.cancelable) e.preventDefault();
    this.mode = mode; this.pid = e.pointerId;
    try { b.host.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
    b.wake();
  };
  private move = (e: PointerEvent) => {
    if (e.pointerId !== this.pid) return;
    this.locate(e);
    const far = Math.hypot(this.x - this.x0, this.y - this.y0);
    if (this.mode === 'hand' && far > SLOP) this.lift();
    else if (this.mode === 'board' && far > 30) { this.stopCharge(true); this.mode = 'spent'; }
    else if (this.mode === 'target') this.targetMove();
  };
  private up = (e: PointerEvent) => {
    if (e.pointerId !== this.pid) return;
    this.locate(e);
    const mode = this.mode;
    this.pid = null; this.mode = 'idle';
    if (mode === 'hand') this.tapHand();
    else if (mode === 'drag') this.dropTile();
    else if (mode === 'board') this.releaseBoard();
    else if (mode === 'target') this.targetUp();
    this.pressed = null;
  };
  private lost = (e: PointerEvent) => { if (e.pointerId === this.pid) this.cancel(); };
  /** forget the gesture; nothing is played */
  cancel() {
    this.pid = null; this.mode = 'idle'; this.pressed = null; this.aim = null; this.bubble.on = false;
    if (this.charge) this.stopCharge(true);
    if (this.drag?.stage === 'live') this.sendBack();
  }
  /** before a hard sync: the actors are about to vanish */
  reset() { this.pid = null; this.mode = 'idle'; this.pressed = null; this.aim = null; this.first = null; this.drag = null; this.hover = null; this.snap = 0; this.charge = null; this.bubble.on = false; this.swollen = []; this.relax = 0; this.turnWait = 0; }

  /* ------------------------------------------------------------ hand */
  private handDown(): Mode {
    const b = this.b;
    if (this.y > b.l.trayY + b.l.trayH + 40) return 'idle';
    let best: Actor | null = null, d = b.l.cell * b.handScale() * 0.75;
    for (const a of b.hand) { const q = Math.abs(b.slotOf(a) - this.x); if (q < d) { d = q; best = a; } }
    if (!best) return 'idle';
    this.pressed = best;
    return 'hand';
  }
  private tapHand() {
    const b = this.b, a = this.pressed;
    if (!a || this.t > TAP + 0.1) return;
    const i = b.hand.indexOf(a);
    if (i < 0) return;
    a.turn(true); a.pending++; this.turnWait = 0.3;
    a.nodes.forEach((n) => { n.rv += 4; });
    b.regroup();
    b.cue({ c: 'rotate' });
    b.opts.onRotate(i);
  }
  private lift() {
    const b = this.b, a = this.pressed;
    if (!a || !b.hand.includes(a)) { this.mode = 'spent'; return; }
    if (this.drag) this.finishDrag();
    this.mode = 'drag';
    a.where = 'drag'; a.over = true;
    this.drag = { actor: a, ox: a.x - this.x, oy: a.y - this.y, t: 0, vx: 0, seen: new Map(), stage: 'live', wait: 0 };
    this.snap = 0;
    a.nodes.forEach((n) => { n.rv += 5; });
    b.cue({ c: 'pick' });
  }
  private preview(cell: number): PlacePreview | null {
    const b = this.b, d = this.drag!;
    if (b.grid[cell] || b.player.running) return null;
    let p = d.seen.get(cell);
    if (!p) { p = b.opts.previewPlace(b.hand.indexOf(d.actor), { cx: cell % 5, cy: (cell / 5) | 0 }); d.seen.set(cell, p); }
    return p.ok ? p : null;
  }
  private setHover(cell: number) {
    const b = this.b, d = this.drag!, old = this.hover?.cell ?? -1;
    if (cell === old) return;
    for (const a of b.sim.actors) for (const n of a.nodes) n.heatT = 0;
    this.hover = cell < 0 ? null : { actor: d.actor, cell };
    if (cell >= 0) {
      const p = this.preview(cell)!;
      for (const q of p.groupPips) {
        const c = ((q.gy / 3) | 0) * 5 + ((q.gx / 3) | 0), n = (c === cell ? d.actor : b.grid[c])?.nodes[(q.gy % 3) * 3 + (q.gx % 3)];
        if (n) n.heatT = 0.5;
      }
      this.bubble.big = `+${p.points}`; this.bubble.small = p.mult !== 1 && p.points === p.size * p.mult ? `${p.size} \u00d7 ${p.mult}` : '';
      this.bubble.on = p.size > 0; this.bubble.ttl = 1e9;
      this.about(cellX(b.l, cell % 5), cellY(b.l, (cell / 5) | 0), b.l.cell * 0.5, this.crowd(cell, p));
      b.cue({ c: 'hoverCell', links: p.links.length });
    } else this.bubble.on = false;
    b.regroup();
  }
  /** what the bubble should not cover while a tile hovers: above all the tiles it is about to join */
  private crowd(cell: number, p: PlacePreview): Cover[] {
    const b = this.b, c = b.l.cell, joined = new Set(p.links.map((k) => ((k.b.gy / 3) | 0) * 5 + ((k.b.gx / 3) | 0)));
    const out: Cover[] = [{ x: this.x - c * 0.5, y: this.y - c * 0.3, w: c, h: c * 1.4, cost: 1.5 }];
    b.grid.forEach((a, i) => { if (a && i !== cell) { const [x, y] = b.home(i); out.push({ x: x - c / 2, y: y - c / 2, w: c, h: c, cost: joined.has(i) ? 6 : 1.2 }); } });
    return out;
  }
  private about(x: number, y: number, r: number, avoid: Cover[]) { Object.assign(this.bubble, { x, y, r, avoid, side: -1 }); }
  private pickCell(x: number, y: number): number {
    const l = this.b.l, cur = this.hover?.cell ?? -1;
    if (x < l.bx - l.cell * 0.45 || x > l.bx + l.side + l.cell * 0.45 || y < l.by - l.cell * 0.6 || y > l.by + l.side + l.cell * 0.42) return -1;
    let best = -1, bd = l.cell * 0.86;
    for (let c = 0; c < 25; c++) {
      const d = Math.hypot(cellX(l, c % 5) - x, cellY(l, (c / 5) | 0) - y) - (c === cur ? l.cell * 0.13 : 0);
      if (d < bd && this.preview(c)) { bd = d; best = c; }
    }
    return best;
  }
  private dropTile() {
    const b = this.b, d = this.drag;
    if (!d || d.stage !== 'live') return;
    const h = this.hover, i = b.hand.indexOf(d.actor);
    if (!h || i < 0) { const why = this.refusal(d.actor); this.sendBack(); if (why) this.say(d.actor.x, d.actor.y, b.l.cell * 0.3, why, '', 1.5); return; }
    d.stage = 'sent'; d.wait = 0.7; this.bubble.on = false;
    b.opts.onPlace(i, { cx: h.cell % 5, cy: (h.cell / 5) | 0 });
  }
  /** why a tile cannot stay where it was let go; null when it was simply carried off the board */
  private refusal(a: Actor): string | null {
    const b = this.b, l = b.l, s = b.latest?.stage;
    if (!s || a.x < l.bx || a.x > l.bx + l.side || a.y < l.by || a.y > l.by + l.side) return null;
    if (b.player.running) return 'Wait for the goo to settle';
    if (s.plays <= 0) return 'No plays left';
    if (b.grid.every((t) => t)) return s.pops > 0 || s.freePop ? 'Board full, pop some goo' : 'Board full';
    return b.grid[clamp(Math.floor((a.y - l.by) / l.cell), 0, 4) * 5 + clamp(Math.floor((a.x - l.bx) / l.cell), 0, 4)] ? 'That spot is taken' : 'Not there';
  }
  private sendBack() {
    const d = this.drag!;
    this.setHover(-1);
    d.stage = 'back'; d.actor.where = 'hand'; d.actor.over = true; this.snap = 0;
    this.b.cue({ c: 'cancel' });
  }
  private finishDrag() {
    const d = this.drag;
    if (!d) return;
    d.actor.over = false;
    if (d.actor.where === 'drag') d.actor.where = 'hand';
    this.drag = null; this.snap = 0;
    if (this.hover) { this.hover = null; this.b.regroup(); }
    this.cool();
  }
  private cool() { for (const a of this.b.sim.actors) for (const n of a.nodes) n.heatT = 0; }
  /** playback takes the tile over */
  release(a: Actor) {
    if (this.drag?.actor !== a) return;
    this.drag = null; this.hover = null; this.snap = 0; this.bubble.on = false; a.over = false;
    if (this.mode === 'drag') this.mode = 'spent';
  }
  settleHover() { this.cool(); }

  /* ------------------------------------------------------------ goo on the board */
  private boardDown(): Mode {
    const b = this.b, l = b.l;
    if (this.x < l.bx - 6 || this.y < l.by - 6 || this.x > l.bx + l.side + 6 || this.y > l.by + l.side + 6) return 'idle';
    return 'board';
  }
  private nearGoo(): Node | null {
    let best: Node | null = null, d = this.b.l.pitch * 0.95;
    for (const a of this.b.grid) if (a) for (const n of a.nodes) { const q = n.rt ? Math.hypot(n.tx - this.x0, n.ty - this.y0) : 1e9; if (q < d) { d = q; best = n; } }
    return best;
  }
  private posOf(n: Node): PipPos { const a = n.act; return { gx: (a.cell % 5) * 3 + n.lx + 1, gy: ((a.cell / 5) | 0) * 3 + n.ly + 1 }; }
  private say(x: number, y: number, r: number, big: string, small: string, ttl: number) {
    const b = this.bubble;
    if (b.x !== x || b.y !== y || b.r !== r || !b.on) this.about(x, y, r, []);
    Object.assign(b, { big, small, ttl, on: true });
  }
  private startCharge() {
    const b = this.b, n = this.nearGoo();
    if (!n?.group || b.player.running) { this.mode = 'spent'; return; }
    const at = this.posOf(n), p = b.opts.previewPop(at);
    if (!p) { this.mode = 'spent'; return; }
    if (!p.ok) {
      this.mode = 'spent';
      n.group.nodes.forEach((m, i) => { m.vx += (i % 2 ? 1 : -1) * 90; });
      this.say(n.x, n.y, b.l.cell * 0.45, 'No pops left', '', 1.5); b.cue({ c: 'popCancel' });
      return;
    }
    this.charge = { x: this.x0, y: this.y0, t: 0, group: n.group.nodes, preview: p, at };
    this.swollen = n.group.nodes;
    b.prepareShot(p);
  }
  private stopCharge(tell: boolean) {
    if (!this.charge) return;
    if (tell) this.b.cue({ c: 'popCancel' });
    for (const n of this.charge.group) { n.swell = 0; n.heatT = 0; }
    this.charge = null; this.swollen = []; this.bubble.on = false;
  }
  private releaseBoard() {
    const b = this.b, c = this.charge;
    if (c && c.t >= 1) { // stay swollen until the pop plays
      this.charge = null; this.bubble.on = false; this.relax = 0.6;
      b.opts.onPop(c.at);
      return;
    }
    if (c && this.t > TAP) { this.stopCharge(true); return; }
    this.stopCharge(false);
    this.poke();
  }
  private poke() {
    const b = this.b, l = b.l, n = this.nearGoo(), cell = clamp(Math.floor((this.y0 - l.by) / l.cell), 0, 4) * 5 + clamp(Math.floor((this.x0 - l.bx) / l.cell), 0, 4), tile = b.grid[cell];
    if (n?.group && (!tile || tile === n.act || tile.tile.kind === 'plain')) {
      const g = n.group, p = b.opts.previewPop(this.posOf(n));
      b.sim.ripple([n], this.x0 - 0.5, this.y0 - 0.5, 420, 0.7);
      b.faces.react(b.faces.faceOf(g), 'wow', 0.55);
      b.cue({ c: 'poke', size: g.nodes.length });
      if (p) {
        const next = p.nextTierAt ? `next at ${p.nextTierAt}` : 'the biggest';
        let top = n; for (const m of g.nodes) if (Math.abs(m.x - n.x) < l.cell && m.y < top.y) top = m;
        this.say(n.x, Math.min(top.y, this.y0), l.pitch * 0.4, `${p.group.size} goo`, `${p.tierName} \u00d7${p.tierMult}, ${next}`, 1.9);
      }
    }
    if (tile && tile.tile.kind !== 'plain') b.opts.onInspect(tile.tile);
    else if (tile && !n) { tile.nodes.forEach((m) => { m.vy += 60; }); b.fx.puffs(this.x0, this.y0, 4, 3, 70, b.theme.tileBand, 0.25); }
  }

  /* ------------------------------------------------------------ ability targeting */
  arrowXY(c: Cell, d: number): [number, number] {
    const l = this.b.l, m = l.cell * 0.36;
    return [clamp(cellX(l, c.cx) + [0, 1, 0, -1][d] * l.cell * 0.8, m, l.w - m), clamp(cellY(l, c.cy) + [-1, 0, 1, 0][d] * l.cell * 0.8, m - 30, l.trayY)];
  }
  private cellUnder(): Cell | null {
    const l = this.b.l, cx = Math.floor((this.x - l.bx) / l.cell), cy = Math.floor((this.y - l.by) / l.cell);
    return this.b.targeting!.cells.find((c) => c.cx === cx && c.cy === cy) ?? null;
  }
  private aimPip() {
    let best: PipPos | null = null, d = this.b.l.pitch * 1.5;
    for (const p of this.b.targeting!.pips) { const [x, y] = this.b.pipXY(p), q = Math.hypot(x - this.x, y - this.y); if (q < d) { d = q; best = p; } }
    if (best && (best.gx !== this.aim?.gx || best.gy !== this.aim?.gy)) this.b.cue({ c: 'hoverCell', links: 0 });
    this.aim = best;
  }
  private targetDown(): Mode {
    const m: TargetMode = this.b.targeting!.mode;
    if (m === 'gooPip' || m === 'emptyPip') this.aimPip();
    return 'target';
  }
  private targetMove() {
    const T = this.b.targeting;
    if (T && (T.mode === 'gooPip' || T.mode === 'emptyPip')) this.aimPip();
  }
  private targetUp() {
    const b = this.b, T = b.targeting;
    if (!T) return;
    const send = (t: Parameters<typeof b.opts.onTarget>[0]) => { this.first = null; this.aim = null; b.opts.onTarget(t); };
    if (T.mode === 'gooPip' || T.mode === 'emptyPip') { if (this.aim) send({ pip: { ...this.aim } }); return; }
    if (T.mode === 'hand') {
      for (const i of T.hand) if (b.hand[i] && Math.abs(b.slotOf(b.hand[i]) - this.x) < b.l.cell * 0.6 && Math.abs(b.handY() - this.y) < b.l.cell) { b.cue({ c: 'pick' }); send({ handIndex: i }); return; }
      return;
    }
    const f = this.first;
    if (T.mode === 'cellDir') {
      const dx = this.x - this.x0, dy = this.y - this.y0;
      if (Math.hypot(dx, dy) > b.l.cell * 0.4) { // swipe
        const px = this.x, py = this.y; this.x = this.x0; this.y = this.y0;
        const from = this.cellUnder() ?? f; this.x = px; this.y = py;
        if (from) send({ cell: { ...from }, dir: (Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0) as Dir });
        return;
      }
      if (f) for (let d = 0; d < 4; d++) { const [ax, ay] = this.arrowXY(f, d); if (Math.hypot(ax - this.x, ay - this.y) < b.l.cell * 0.44) { send({ cell: { ...f }, dir: d as Dir }); return; } }
    }
    const c = this.cellUnder();
    if (!c) { this.first = null; return; }
    b.cue({ c: 'pick' });
    const a = b.grid[c.cy * 5 + c.cx];
    if (a) a.nodes.forEach((n) => { n.rv += 5; });
    if (T.mode === 'cell') send({ cell: { ...c } });
    else if (T.mode === 'cellDir') this.first = c;
    else if (T.mode === 'twoCells') {
      if (!f) this.first = c;
      else if (f.cx === c.cx && f.cy === c.cy) this.first = null;
      else send({ cell: { ...f }, cell2: { ...c } });
    }
  }

  /* ------------------------------------------------------------ per frame */
  update(dt: number) {
    const b = this.b, l = b.l, bub = this.bubble;
    this.t += dt;
    if (this.mode === 'hand' && this.t > HOLD_INSPECT && this.pressed) { const a = this.pressed; this.mode = 'spent'; this.pressed = null; b.cue({ c: 'pick' }); b.opts.onInspect(a.tile); }
    if (this.mode === 'board' && !this.charge && this.t > CHARGE_FROM) this.startCharge();
    const c = this.charge;
    if (c) {
      const was = c.t;
      c.t = Math.min(1, (this.t - CHARGE_FROM) / CHARGE);
      const e = c.t * c.t, full = c.t >= 1;
      for (const n of c.group) {
        n.swell = 0.2 * e + (full && !b.calm ? 0.035 * Math.sin(b.time * 34 + n.id) : 0); n.heatT = 0.75 * e;
        if (!b.calm) { n.vx += (Math.random() - 0.5) * 95 * e; n.vy += (Math.random() - 0.5) * 95 * e; }
      }
      if (full && was < 1) { b.fx.ring(c.x, c.y, l.cell * 1.2, 0.35, b.col.light); c.group.forEach((n) => { n.pulse = 1; }); }
      if (!full || was < 1) b.cue({ c: 'popCharge', t: c.t });
      if (this.t > 0.2) {
        const p = c.preview;
        this.say(c.x, c.y, Math.max(40, l.cell * 0.62) + 8, full ? `${p.tierName}!` : p.tierName, `+${Math.round(p.points * (0.2 + 0.8 * c.t))}${p.slick ? `, floor +${p.slick}` : ''}`, 1e9);
      }
    }
    if (this.relax > 0) { if (b.player.running) this.relax = 0; else if ((this.relax -= dt) <= 0) { for (const n of this.swollen) { n.swell = 0; n.heatT = 0; } this.swollen = []; } }
    if (this.turnWait > 0 && (this.turnWait -= dt) <= 0 && !b.player.running) for (const a of b.hand) if (a.pending) { while (a.pending > 0) { a.pending--; a.turn(false); } a.spin = 9; b.regroup(); } // the game said no
    this.updateDrag(dt);
    if (bub.on && bub.ttl < 1e8 && (bub.ttl -= dt) <= 0) bub.on = false;
    bub.k += ((bub.on ? 1 : 0) - bub.k) * chase(bub.on ? 17 : 26, dt);
    if (!bub.on && bub.k < 0.02) bub.k = 0;
    const d = this.drag;
    if (d && d.stage === 'live') { this.spot.x = d.actor.x; this.spot.y = d.actor.y; this.focus = this.spot; }
    else if (this.pid !== null) { this.spot.x = this.x; this.spot.y = this.y; this.focus = this.spot; }
    else this.focus = null;
  }
  private updateDrag(dt: number) {
    const b = this.b, l = b.l, d = this.drag;
    if (!d) return;
    const a = d.actor;
    if (d.stage === 'back') { if (Math.hypot(a.x - b.slotOf(a), a.y - b.handY()) < 5) this.finishDrag(); return; }
    if (d.stage === 'sent' && !b.player.running && (d.wait -= dt) <= 0) { this.sendBack(); return; }
    d.t += dt;
    const k = clamp(d.t / 0.13), e = k * (2 - k), rx = this.x + lerp(d.ox, 0, e), ry = this.y + lerp(d.oy, -Math.min(70, l.cell * 1.05), e);
    if (d.stage === 'live') { const c = this.pickCell(rx, ry); if (c !== (this.hover?.cell ?? -1)) this.setHover(c); }
    const h = this.hover;
    this.snap += ((h ? 1 : 0) - this.snap) * chase(h ? 24 : 30, dt);
    let x = rx, y = ry;
    if (h) { const hx = cellX(l, h.cell % 5), hy = cellY(l, (h.cell / 5) | 0), pull = d.stage === 'sent' ? 0 : 0.1; x = lerp(rx, hx + (rx - hx) * pull, this.snap); y = lerp(ry, hy + (ry - hy) * pull, this.snap); }
    else if (this.snap > 0.02) { x = lerp(rx, a.x, this.snap * 0.8); y = lerp(ry, a.y, this.snap * 0.8); }
    const vx = dt > 0 ? (x - a.x) / dt : 0;
    d.vx += (vx - d.vx) * chase(12, dt);
    a.x = x; a.y = y;
    a.s += ((h ? 1.03 : Math.max(1.08, 1.08 * Math.min(1, l.handScale))) - a.s) * chase(20, dt);
    a.rot += ((h ? 0 : clamp(d.vx * 0.00035, -0.16, 0.16)) - a.rot) * chase(16, dt);
    a.over = this.snap < 0.45;
  }
}
