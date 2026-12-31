/** Replays the engine's event log as animation and keeps the on-screen mirror in step with it. */
import type { Cell, CleanerIntent, GameEvent, PipPos, RunState } from '../contract/types';
import * as art from './art';
import { cellIndex, type Board, type Prop } from './board';
import type { Actor, Node } from './sim';
import { TAU, back, clamp, hump, inBack, inCubic, inQuad, inOut, lerp, linear, outBack, outBackBig, outCubic, rnd } from './util';

export const TIER_NAMES = ['PLOP', 'SPLAT', 'KERSPLOOSH', 'KABLOOEY', 'OOZEMAGEDDON'];
const PUSH = 250; // cleaner tools and the tiles they push share this
interface Job { events: GameEvent[]; after: RunState; done: () => void }

export class Player {
  running = false;
  speed = 1;
  private queue: Job[] = [];
  private abort: (() => void) | null = null;
  private pace = 1;
  private side: Promise<unknown>[] = [];
  private source: Actor | null = null;
  private lastPop: [number, number] | null = null;
  /** direction of the cleaner's current stroke */
  private strike = 0;
  resyncs = 0;
  constructor(private b: Board) {}

  setSpeed(m: number) { this.speed = m; this.b.tl.rate = m; }
  play(events: GameEvent[], after: RunState): Promise<void> {
    const b = this.b;
    b.latest = after; b.mega = after.mutations.some((m) => m.id === 'megagoo');
    if (document.hidden) { events.forEach((e) => b.emit(e)); this.cancel(); b.hardSync(after.stage); return Promise.resolve(); }
    return new Promise((done) => { this.queue.push({ events, after, done }); if (!this.running) void this.pump(); });
  }
  /** drop everything that is still playing */
  cancel() {
    this.b.tl.clear(); this.b.freeze = 0;
    this.side.length = 0;
    const q = this.queue.splice(0);
    q.forEach((j) => j.done());
    this.abort?.();
  }
  private async pump() {
    const b = this.b;
    this.running = true;
    b.wake();
    while (this.queue.length) {
      const job = this.queue[0];
      let cut = false;
      const stop = new Promise<void>((r) => { this.abort = () => { cut = true; r(); }; });
      await Promise.race([this.run(job.events, () => cut).catch((e) => { console.error(e); if (!cut) b.hardSync(job.after.stage); }), stop]);
      if (cut) break;
      this.queue.shift();
      if (!this.queue.length && b.latest && !b.matches(b.latest.stage)) { this.resyncs++; b.hardSync(b.latest.stage); }
      b.fillSlots(true);
      if (!this.queue.length) b.rest();
      if (b.latest) b.frozen = b.latest.stage.cleaner?.frozen ?? 0;
      job.done();
    }
    this.abort = null;
    this.running = false;
    this.pace = 1;
    b.wake();
    if (this.queue.length) void this.pump();
  }
  private async run(events: GameEvent[], cut: () => boolean) {
    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      this.b.emit(ev);
      await this.one(ev, events[i + 1]);
      if (cut()) return;
    }
    while (this.side.length) await this.side.shift();
  }
  /** let an animation finish on its own while the next event starts */
  private aside(p: Promise<unknown>) { this.side.push(p); }
  private ms(t: number) { return t * this.pace * (this.b.calm ? 0.6 : 1); }
  private tw(t: number, fn: (k: number) => void, ease = linear) { return this.b.tl.tween(this.ms(t), fn, ease); }
  private wait(t: number) { return this.b.tl.wait(this.ms(t)); }
  private at(c: Cell) { return this.b.grid[cellIndex(c)]; }
  private prop(p: Prop) { this.b.props.push(p); return () => { const i = this.b.props.indexOf(p); if (i >= 0) this.b.props.splice(i, 1); }; }
  private bounce(a: Actor, amount = 0.14) { return this.tw(230, (k) => { const e = Math.sin(k * Math.PI * 2.2) * (1 - k) * amount; a.sx = 1 + e; a.sy = 1 - e; }); }

  private async one(ev: GameEvent, next?: GameEvent): Promise<void> {
    const b = this.b, l = b.l, P = l.pitch;
    if ('step' in ev) this.pace = Math.max(0.45, 0.94 ** ev.step);
    else if (ev.e === 'place' || ev.e === 'pop' || ev.e === 'cleanerAct' || ev.e === 'draw' || ev.e === 'cleared') this.pace = 1;
    switch (ev.e) {
      case 'rotateHand': {
        const a = b.hand[ev.hand];
        if (!a) return;
        if (a.pending > 0) { a.pending--; return; }
        a.turn(true); a.setTile(ev.tile); b.regroup(); return;
      }
      case 'place': return this.place(ev);
      case 'activate': {
        const a = this.at(ev.cell);
        if (!a) return;
        this.source = a;
        const special = a.tile.kind !== 'plain';
        if (ev.step || special) { this.aside(this.tw(special ? 300 : 170, (k) => { a.glyph = hump(k); a.s = 1 + 0.09 * hump(k); })); a.nodes.forEach((n) => { if (n.rt) n.pulse = 0.7; }); }
        if (ev.step) b.fx.ring(a.x, a.y, l.cell * 0.75, 0.3, b.col.light);
        return this.wait(special ? 150 : ev.step ? 80 : 20);
      }
      case 'score': return this.score(ev);
      case 'lit': { const n = b.nodeAt(ev.at); if (n) { n.lit = true; const i = n.act.nodes.indexOf(n); if (!n.act.tile.lit.includes(i)) n.act.tile.lit.push(i); b.fx.sparks(n.x, n.y, 5, P * 0.2, 120); b.fx.ring(n.x, n.y, P * 1.1, 0.4); } return this.wait(next?.e === 'lit' ? 40 : 120); }
      case 'blow': return this.blow(ev);
      case 'pipSet': return this.pipSet(ev, next);
      case 'pipsGone': return this.pipsGone(ev.pips, ev.why === 'sponge');
      case 'spin': {
        const a = this.at(ev.cell);
        if (!a) return;
        a.turn(ev.cw); a.setTile(ev.tile);
        const from = a.rot;
        a.held++;
        const job = this.tw(ev.why === 'cleaner' ? PUSH + 60 : 290, (k) => { a.rot = from * (1 - back(1.9)(k)); a.s = 1 + 0.1 * hump(Math.min(1, k * 1.15)); }).then(() => { a.held--; a.rot = 0; a.s = 1; });
        this.aside(job);
        await this.wait(130); b.regroup();
        if (next?.e !== 'spin') { await this.wait(150); }
        return;
      }
      case 'move': return this.move(ev);
      case 'swap': {
        const x = this.at(ev.a), y = this.at(ev.b), i = cellIndex(ev.a), j = cellIndex(ev.b);
        b.grid[i] = y; b.grid[j] = x; b.regroup();
        const go = (a: Actor | null, to: number, bend: number) => {
          if (!a) return Promise.resolve();
          const [x0, y0] = [a.x, a.y], [x1, y1] = b.home(to), dx = x1 - x0, dy = y1 - y0;
          a.cell = to; a.held++;
          return this.tw(380, (k) => { const h = hump(k) * bend; a.x = lerp(x0, x1, k) - dy * h; a.y = lerp(y0, y1, k) + dx * h; a.s = 1 + 0.16 * hump(k); }, inOut).then(() => { a.held--; });
        };
        await Promise.all([go(x, j, 0.28), go(y, i, 0.28)]);
        b.regroup(); [x, y].forEach((a) => a && this.land(a, 150)); return this.wait(60);
      }
      case 'tileAdd': {
        const a = b.spawn(ev.tile), i = cellIndex(ev.cell), [x, y] = b.home(i);
        a.where = 'board'; a.cell = i; b.grid[i] = a; a.place(x, y - 46); a.s = 0.01; a.settle(P); a.held++;
        await this.tw(210, (k) => { a.s = k < 0.5 ? 1.35 * outBack(k * 2) : lerp(1.35, 1, inQuad(k * 2 - 1)); a.y = y - 46 * (1 - inCubic(k)); });
        a.held--; a.s = 1; a.y = y;
        b.regroup(); this.land(a, 130); b.fx.puffs(x, y + l.cell * 0.3, 5, 4, 130, b.theme.tileBand, 0.3);
        return this.wait(60);
      }
      case 'tileGone': return this.tilesGone(ev.cells, ev.why);
      case 'pop': return this.pop(ev);
      case 'slick': {
        const [x, y] = this.lastPop ?? [l.w / 2, l.by + l.side / 2];
        this.float(`Floor +${ev.slick}`, clamp(x, 90, l.w - 90), y + 14, 27, '#FFFFFF', undefined, y - 56, 0.7, 0.6);
        return this.wait(220);
      }
      case 'refund': {
        const [x, y] = this.lastPop ?? [l.w / 2, l.by + l.side / 2], word = (n: number | undefined, one: string, many: string) => (n ? [`+${n} ${n > 1 ? many : one}`] : []), bits = [...word(ev.plays, 'PLAY', 'PLAYS'), ...word(ev.pops, 'POP', 'POPS'), ...word(ev.tosses, 'TOSS', 'TOSSES')];
        if (bits.length) this.float(bits.join(' '), clamp(x, 80, l.w - 80), y + 8, 27, '#FFFFFF', undefined, y - 70, 0.6, 0.55);
        return this.wait(160);
      }
      case 'crumbs': {
        if (ev.amount <= 0) return;
        const [x, y] = ev.at ? b.pipXY(ev.at) : [l.w / 2, l.by + l.side * 0.5];
        b.fx.crumbs(x, y, Math.min(9, 2 + ev.amount), P * 0.24);
        if (ev.amount > 1 && ev.why !== 'cleared') this.float(`+${ev.amount}`, x, y - 10, 21, '#FFE3BF');
        return this.wait(30);
      }
      case 'ability': return this.ability(ev);
      case 'mutation': {
        const a = ev.cell && this.at(ev.cell), [x, y] = ev.cell ? b.home(cellIndex(ev.cell)) : (this.lastPop ?? [l.w / 2, l.by + l.side / 2]);
        b.fx.ring(x, y, l.cell * 0.9, 0.4, b.col.light); b.fx.sparks(x, y, 7, P * 0.24, 200);
        if (a) this.aside(this.bounce(a));
        return this.wait(90);
      }
      case 'slipped': {
        const w = b.fx.word('SLIPPED!', l.w / 2, l.by + l.side * 0.42, 62, b.col.light, l.w - 24, 'You keep every point', 0.7);
        b.fx.shake(0.7); b.faces.list.forEach((f) => b.faces.react(f, 'wow', 0.9));
        await b.tl.wait(b.calm ? 700 : 950); w.out = 0.22; return;
      }
      case 'draw': {
        const have = new Map(b.hand.map((a) => [a.tile.uid, a]));
        let fresh = 0;
        b.hand = ev.hand.map((t) => {
          const old = have.get(t.uid);
          if (old) { have.delete(t.uid); if (!old.pending) old.setTile(t); return old; }
          const a = b.spawn(t);
          a.place(l.w + l.cell * (0.8 + fresh++ * 0.7), b.handY() + 26); a.rot = 0.5; a.s = l.handScale * 0.9; a.where = 'hand'; a.settle(P);
          return a;
        });
        have.forEach((a) => b.drop(a));
        b.fillSlots(true);
        b.regroup(); b.setIntent(b.intent);
        return this.wait(fresh ? 170 : 20);
      }
      case 'handGone': return this.handGone(ev.uids, ev.why);
      case 'cleanerAct': return this.cleaner(ev.intent);
      case 'cleanerIntent': {
        const fresh = !b.intent || !ev.intent || ev.intent.inPlays >= b.intent.inPlays;
        b.setIntent(ev.intent);
        if (fresh) { b.intentK = 0; return this.wait(ev.intent ? 180 : 0); }
        return;
      }
      case 'foam': {
        ev.cells.forEach((c) => { b.foam[cellIndex(c)] = ev.on ? 3 : 0; const [x, y] = b.home(cellIndex(c)); b.fx.bubbles(x, y, ev.on ? 14 : 9, l.cell * 0.12, ev.on ? 120 : 200); });
        b.regroup(); return this.wait(ev.on ? 260 : 120);
      }
      case 'bonus': if (ev.goal.done) b.fx.sparks(l.w / 2, l.by + 14, 14, P * 0.35, 320); return;
      case 'cleared': {
        b.mood = 'thrilled'; b.setIntent(null);
        this.cheer();
        if (!ev.flooded) return b.tl.wait(b.calm ? 350 : 700);
        const w = b.fx.word('FLOODED!', l.w / 2, l.by + l.side * 0.16, 70, '#FFFFFF', l.w - 24, '', 0.6);
        await b.tl.tween(b.calm ? 300 : 900, (k) => { b.fx.flood = b.calm ? 0 : 0.72 * k; }, inOut); b.cue({ c: 'burst', tier: 2 }); await b.tl.wait(420); w.out = 0.22;
        return b.tl.tween(360, (k) => { b.fx.flood = b.calm ? 0 : 0.72 * (1 - k); }, inQuad);
      }
      case 'failed': b.mood = 'sad'; b.sim.groups.forEach((g) => g.nodes.forEach((n) => { n.impT = 0.01; n.impX = 0; n.impY = P * 7; })); return b.tl.wait(650);
      case 'revived': b.mood = null; this.cheer(); return b.tl.wait(350);
      case 'phase': if (ev.phase.t === 'stage') this.wipe(); return;
      case 'charge': case 'counts': case 'cleanerHurt': return;
    }
  }

  private float(...a: Parameters<Board['fx']['float']>) { const f = this.b.fx.float(...a); this.b.fx.dodge(f, f.text, this.b.l.by); return f; }
  private cheer() {
    const b = this.b, P = b.l.pitch;
    for (const g of b.sim.groups) if (!g.hand) { g.nodes.forEach((n, i) => { n.impT = 0.02 + (i % 7) * 0.03; n.impX = 0; n.impY = -P * 9; n.pulse = 0.8; }); const f = b.faces.faceOf(g); if (f) b.fx.sparks(f.x, f.y, 6, P * 0.3, 260); }
  }
  /** new stage: everything left over dissolves */
  private wipe() {
    const b = this.b;
    [...b.grid, ...b.hand].forEach((a) => a && b.drop(a));
    b.grid.fill(null); b.hand = []; b.slots = []; b.foam.fill(0); b.mood = null; b.props.length = 0; b.setIntent(null); b.regroup();
  }
  private land(a: Actor, power: number) {
    this.aside(this.bounce(a, 0.13));
    this.b.sim.ripple(a.nodes, a.x, a.y, power);
  }

  private async place(ev: Extract<GameEvent, { e: 'place' }>) {
    const b = this.b, i = cellIndex(ev.cell), [x, y] = b.home(i);
    let a = b.hand.find((q) => q.tile.uid === ev.tile.uid) ?? b.hand[ev.hand];
    if (a) { b.hand.splice(b.hand.indexOf(a), 1); b.fillSlots(false); }
    else { a = b.spawn(ev.tile); a.place(b.l.w / 2, b.handY()); a.settle(b.l.pitch); }
    b.input.release(a);
    a.where = 'board'; a.cell = i; a.over = false; a.pending = 0; b.grid[i] = a;
    a.setTile(ev.tile);
    const x0 = a.x, y0 = a.y, s0 = a.s, r0 = a.rot, far = Math.hypot(x - x0, y - y0);
    a.held++;
    b.regroup();
    await this.tw(far > 30 ? 170 : 75, (k) => { a.x = lerp(x0, x, k); a.y = lerp(y0, y, k); a.s = lerp(s0, 1, k); a.rot = lerp(r0, 0, k); }, inQuad);
    a.held--; a.s = 1; a.rot = 0;
    b.cue({ c: 'drop' });
    this.land(a, 300);
    b.fx.puffs(x, y + b.l.cell * 0.42, 4, 3.5, 110, b.theme.tileBand, 0.28);
    for (const n of a.nodes) if (n.rt) for (const m of n.adj) if (m.act !== a) { // squish where two goos meet
      b.fx.spray((n.tx + m.tx) / 2, (n.ty + m.ty) / 2, 2, b.l.pitch * 0.13, 130, false); m.pulse = 0.6;
    }
    b.input.settleHover();
    await this.wait(130);
  }

  private async score(ev: Extract<GameEvent, { e: 'score' }>) {
    const b = this.b, P = b.l.pitch, pips = [...ev.group.pips].sort((p, q) => p.order - q.order), n = pips.length;
    if (!n) return;
    const nodes = pips.map((p) => b.nodeAt(p));
    let cx = 0, cy = 0;
    for (const p of pips) { const [x, y] = b.pipXY(p); cx += x / n; cy += y / n; }
    b.fx.hurry(b.l.w / 2, -40);
    const size = Math.min(54, 26 + Math.sqrt(n) * 3.4), f = b.fx.float('', clamp(cx, 50, b.l.w - 50), clamp(cy, b.l.by + 26, b.l.by + b.l.side - 26), size);
    f.held = true;
    const face = b.faces.faceOf(nodes.find((q) => q)?.group ?? null);
    b.faces.react(face, 'thrilled', 0.9);
    if (face && Math.hypot(face.x - f.x, face.y - f.y) < P * 2.2) { f.y = f.toY = face.y - P * 2.1 - face.r * P * 0.6; if (f.y < b.l.by - 6) f.y = face.y + P * 2.3; }
    b.fx.dodge(f, `+${ev.points}`, b.l.by);
    let shown = 0, zings = 0;
    const light = (upTo: number) => {
      for (; shown < upTo; shown++) {
        const q = nodes[shown], zing = pips[shown].pip === 2;
        if (q) {
          q.pulse = 1; q.rv += 5; const d = Math.hypot(q.x - cx, q.y - cy) || 1; q.vx += ((q.x - cx) / d) * P * 1.6; q.vy += ((q.y - cy) / d) * P * 1.6;
          if (zing) { zings++; b.fx.sparks(q.x, q.y, 6, P * 0.26, 190); }
        }
        b.cue({ c: 'pip', i: shown, of: n, zing });
      }
      if (f.text !== String(shown)) { f.text = String(shown); f.pop = 1; }
    };
    await this.tw(clamp(n * (ev.step ? 20 : 30), 110, ev.step ? 420 : 620), (k) => light(Math.max(1, Math.round(k * n))));
    light(n);
    if (ev.mult !== 1 && n > 1) {
      await this.wait(50);
      f.text = `${n} \u00d7 ${ev.mult}`; f.pop = 1.6; f.fill = b.col.light;
      await this.wait(ev.step ? 120 : 230);
    }
    f.text = `+${ev.points}`; f.pop = 2; f.fill = '#FFFFFF'; f.size = Math.min(66, size * 1.12);
    f.held = false; f.t = 0; f.hold = 0.26 * this.pace / this.speed; f.life = 0.42; f.toX = b.l.w / 2; f.toY = -40;
    if (zings || ev.mult >= 5) b.fx.shake(Math.min(0.5, 0.12 + ev.mult * 0.03));
    await this.wait(150);
  }

  private async blow(ev: Extract<GameEvent, { e: 'blow' }>) {
    const b = this.b, l = b.l, a = this.at(ev.cell), [x, y] = b.home(cellIndex(ev.cell));
    if (!a) return;
    a.held++;
    await this.tw(190, (k) => { a.x = x + Math.sin(k * 60) * 3.2 * k; a.rot = Math.sin(k * 47) * 0.07 * k; a.s = 1 + 0.16 * k * k; a.nodes.forEach((n) => { n.pulse = k; }); });
    a.held--;
    b.grid[a.cell] = null; b.drop(a); a.nodes.forEach((n) => { n.r = 0; });
    b.regroup();
    b.freeze = b.calm ? 0 : 45;
    b.fx.puffs(x, y, 13, l.cell * 0.2, 330, '#2A1533', 0.5); b.fx.puffs(x, y, 8, l.cell * 0.17, 180, '#FFFFFF', 0.32);
    b.fx.shards(x, y, 12, l.cell * 0.24, b.theme.tile, b.theme.tileBand, 330);
    b.fx.spray(x, y, 10, l.pitch * 0.3, 300); b.fx.ring(x, y, l.cell * 1.5, 0.4);
    b.fx.shake(0.75);
    for (const o of b.grid) if (o) { const dx = o.x - x, dy = o.y - y, d = Math.hypot(dx, dy); if (d < l.cell * 2.3) o.nodes.forEach((n) => { n.impT = 0.01 + d * 0.0003; n.impX = (dx / d) * 330 * (1 - d / (l.cell * 2.6)); n.impY = (dy / d) * 330 * (1 - d / (l.cell * 2.6)); }); }
    b.faces.list.forEach((f) => { if (!f.hand) b.faces.react(f, 'wow', 0.6); });
    if (ev.points) this.float(`+${ev.points}`, x, y, 40, '#FFFFFF', l.w / 2, -40, 0.45, 0.4).pop = 2;
    await this.wait(300);
  }

  private async pipSet(ev: Extract<GameEvent, { e: 'pipSet' }>, next?: GameEvent) {
    const b = this.b, P = b.l.pitch, [x, y] = b.pipXY(ev.at), a = b.grid[((ev.at.gy / 3) | 0) * 5 + ((ev.at.gx / 3) | 0)];
    if (!a) return;
    const i = (ev.at.gy % 3) * 3 + (ev.at.gx % 3), run = next?.e === 'pipSet';
    if (ev.why === 'spill' && this.source && this.source !== a) { // a dollop flies over from the spiller
      const { x: x0, y: y0 } = this.source, off = this.prop({ draw: (g) => { g.translate(lerp(x0, x, k), lerp(y0, y, k) - hump(k) * 34); g.fillStyle = b.col.dark; g.beginPath(); g.arc(0, 0, P * 0.42, 0, TAU); g.fill(); g.fillStyle = b.col.goo; g.beginPath(); g.arc(0, 0, P * 0.34, 0, TAU); g.fill(); g.fillStyle = '#FFFFFF'; g.beginPath(); g.arc(-P * 0.1, -P * 0.12, P * 0.09, 0, TAU); g.fill(); } });
      let k = 0;
      await this.tw(170, (q) => { k = q; }); off();
    }
    const n = a.nodes[i], born = !n.rt;
    a.setPip(i, ev.pip);
    if (born) { n.r = 0.05; n.rv = 14; } else { n.rv += 9; }
    if (born || !ev.pip) b.regroup();
    if (ev.why === 'crumbEaten') b.fx.crumbs(x, y, 3, P * 0.17);
    else { n.pulse = 1; b.fx.ring(x, y, P * 1.1, 0.32); if (ev.pip === 2) b.fx.sparks(x, y, 7, P * 0.28, 170); if (born) b.fx.spray(x, y, 3, P * 0.16, 120, false); if (born) b.sim.ripple([n], x, y, 160); }
    await this.wait(ev.why === 'crumbEaten' ? 15 : run ? 45 : 110);
  }

  private async pipsGone(pips: PipPos[], up: boolean) {
    const b = this.b;
    for (const p of pips) {
      const a = b.grid[((p.gy / 3) | 0) * 5 + ((p.gx / 3) | 0)], n = b.nodeAt(p);
      if (!a || !n) continue;
      a.setPip(a.nodes.indexOf(n), 0);
      for (let i = 0; i < 3; i++) b.fx.drop(n.x, n.y, b.l.pitch * rnd(0.12, 0.22), rnd(TAU), 60, up ? 330 : 180, false);
    }
    b.regroup();
    await this.wait(230);
  }

  private async tilesGone(cells: Cell[], why: 'pop' | 'gulp' | 'cleaner') {
    const b = this.b;
    const list = cells.map((c) => this.at(c)).filter((a): a is Actor => !!a);
    for (const a of list) { b.grid[a.cell] = null; a.where = 'free'; }
    b.regroup();
    list.forEach((a, i) => {
      const x = a.x, y = a.y, spin = i % 2 ? 0.5 : -0.5;
      a.held++;
      this.aside(b.tl.wait(this.ms(i * 38)).then(() => this.tw(why === 'gulp' ? 330 : 240, (k) => { const e = inBack(k); a.s = Math.max(0.01, 1 - e); a.rot = spin * e; a.x = x; a.y = y; }))
        .then(() => { b.drop(a); b.fx.puffs(x, y, 5, b.l.cell * 0.07, 110, b.theme.tile, 0.3); if (why === 'gulp') { b.fx.ring(x, y, b.l.cell * 0.8, 0.35, b.col.light); b.fx.spray(x, y, 5, b.l.pitch * 0.18, 150, false); } }));
    });
    await this.wait(120 + list.length * 38);
  }

  private async move(ev: Extract<GameEvent, { e: 'move' }>) {
    const b = this.b, l = b.l, c = l.cell, tool = ev.why === 'cleaner';
    const moves = ev.moves.map((m) => ({ a: this.at(m.from), from: cellIndex(m.from), to: m.to })).filter((m): m is { a: Actor; from: number; to: Cell | null } => !!m.a);
    for (const m of moves) b.grid[m.from] = null;
    for (const m of moves) if (m.to) { b.grid[cellIndex(m.to)] = m.a; m.a.cell = cellIndex(m.to); }
    // direction of travel, also for tiles that leave the board
    let dx = 0, dy = 0;
    const guide = ev.moves.find((m) => m.to && Math.abs(m.to.cx - m.from.cx) + Math.abs(m.to.cy - m.from.cy) === 1) ?? ev.moves.find((m) => m.to);
    if (guide?.to) { dx = Math.sign(guide.to.cx - guide.from.cx); dy = Math.sign(guide.to.cy - guide.from.cy); }
    else if (tool) { dx = [0, 1, 0, -1][this.strike]; dy = [-1, 0, 1, 0][this.strike]; }
    else if (moves[0]) { const f = moves[0].from; dx = f % 5 === 4 ? 1 : f % 5 === 0 ? -1 : 0; dy = dx ? 0 : f >= 20 ? 1 : -1; }
    b.regroup();
    const ease = tool ? outCubic : ev.why === 'slurp' ? (k: number) => inBack(k) : back(2.1);
    await Promise.all(moves.map(({ a, from, to }) => {
      const [x0, y0] = b.home(from);
      a.held++;
      if (!to) {
        a.where = 'free';
        return this.tw(PUSH + 170, (k) => { a.x = x0 + dx * c * 1.25 * outCubic(k); a.y = y0 + dy * c * 1.25 * outCubic(k); const e = clamp((k - 0.35) / 0.65); a.s = Math.max(0.01, 1 - inQuad(e)); a.rot = (dx || dy) * 1.3 * e; })
          .then(() => { b.fx.spray(a.x, a.y, 7, l.pitch * 0.2, 170); b.drop(a); });
      }
      const [x1, y1] = b.home(cellIndex(to)), wrap = ev.why === 'ability' && Math.abs(to.cx - from % 5) + Math.abs(to.cy - ((from / 5) | 0)) > 1;
      if (wrap) { // goes out one side, comes back in on the other
        const wx = -Math.sign(x1 - x0), wy = -Math.sign(y1 - y0);
        return this.tw(300, (k) => { const u = k < 0.5; const e = u ? k * 2 : 2 - k * 2; a.x = (u ? x0 : x1) + (u ? 1 : -1) * wx * c * 0.7 * e; a.y = (u ? y0 : y1) + (u ? 1 : -1) * wy * c * 0.7 * e; a.s = Math.max(0.01, 1 - e); }).then(() => { a.held--; a.s = 1; });
      }
      const cells = Math.round(Math.hypot(x1 - x0, y1 - y0) / c), ax = Math.sign(x1 - x0), ay = Math.sign(y1 - y0);
      return this.tw(tool ? PUSH : 200 + cells * 45, (k) => {
        const e = ease(k); a.x = lerp(x0, x1, e); a.y = lerp(y0, y1, e);
        const st = hump(k) * 0.12; a.sx = 1 + Math.abs(ax) * st - Math.abs(ay) * st * 0.7; a.sy = 1 + Math.abs(ay) * st - Math.abs(ax) * st * 0.7;
      }).then(() => { a.held--; a.x = x1; a.y = y1; a.sx = a.sy = 1; });
    }));
    b.regroup();
    for (const { a, to } of moves) if (to) { this.land(a, 170); b.fx.puffs(a.x - dx * c * 0.4, a.y - dy * c * 0.4 + 4, 3, 3.5, 80, b.theme.tileBand, 0.28); }
    await this.wait(70);
  }

  private async pop(ev: Extract<GameEvent, { e: 'pop' }>) {
    const b = this.b, l = b.l, P = l.pitch, tier = clamp(ev.tier, 0, 4), calm = b.calm;
    const nodes = ev.group.pips.map((p) => b.nodeAt(p)).filter((n): n is Node => !!n && n.rt > 0), n = nodes.length;
    let cx = 0, cy = 0;
    for (const p of ev.group.pips) { const [x, y] = b.pipXY(p); cx += x / ev.group.pips.length; cy += y / ev.group.pips.length; }
    this.lastPop = [cx, cy];
    const face = b.faces.faceOf(nodes[0]?.group ?? null), start = nodes[0]?.swell ?? 0;
    b.faces.react(face, 'wow', 2);
    // breathe in, clench, stop time, burst
    await this.tw([70, 90, 120, 150, 260][tier], (k) => { for (const q of nodes) { q.swell = lerp(start, 0.3, k); q.heat = q.heatT = 0.4 + 0.6 * k; q.vx += rnd(-1, 1) * P * 3 * k; q.vy += rnd(-1, 1) * P * 3 * k; } }, outCubic);
    await this.tw(60, (k) => { for (const q of nodes) { q.swell = lerp(0.3, -0.3, k); q.x = lerp(q.x, lerp(q.tx, cx, 0.13), k * 0.6); q.y = lerp(q.y, lerp(q.ty, cy, 0.13), k * 0.6); } });
    b.freeze = calm ? 0 : [34, 50, 70, 95, 130][tier];
    b.cue({ c: 'burst', tier });
    const per = clamp(Math.round([90, 130, 190, 260, 330][tier] / Math.max(1, n)), 1, 7), speed = [170, 230, 300, 380, 480][tier];
    for (const q of nodes) {
      const ang = Math.atan2(q.y - cy, q.x - cx);
      for (let i = 0; i < (calm ? 1 : per); i++) b.fx.drop(q.x, q.y, P * (Math.random() < 0.18 ? rnd(0.45, 0.7) : rnd(0.13, 0.4)), n > 1 ? ang + rnd(-0.9, 0.9) : rnd(TAU), speed * rnd(0.15, 1), rnd(160, 380 + tier * 70), i < 2);
      if (Math.random() < 0.45) b.fx.stain(q.x + rnd(-4, 4), q.y + rnd(-4, 4), P * rnd(0.6, 1.2), rnd(1.2, 2.2 + tier * 0.3));
      q.act.setPip(q.act.nodes.indexOf(q), 0);
      q.r = 0; q.rv = 0; q.swell = 0; q.heat = q.heatT = q.pulse = 0;
    }
    b.regroup();
    b.fx.shake([0.35, 0.55, 0.85, 1.15, 1.6][tier]);
    for (let i = 0; i <= Math.min(2, tier); i++) b.fx.ring(cx, cy, l.cell * (1.1 + tier * 0.55 + i * 0.5), 0.4 + i * 0.08, i % 2 ? b.col.light : '#FFFFFF', i * 0.07);
    if (tier >= 2) b.fx.sparks(cx, cy, 8 + tier * 5, P * 0.5, 260 + tier * 90);
    for (const g of b.sim.groups) if (!g.hand) for (const q of g.nodes) { const dx = q.x - cx, dy = q.y - cy, d = Math.hypot(dx, dy) || 1, f = (180 + tier * 110) * Math.max(0, 1 - d / (l.side * 0.8)); q.impT = 0.01 + d * 0.0005; q.impX = (dx / d) * f; q.impY = (dy / d) * f; }
    b.faces.list.forEach((f) => { if (!f.hand && !f.dying) b.faces.react(f, 'wow', 0.8 + tier * 0.2); });
    const text = TIER_NAMES[tier] + '!', room = l.w - 16, half = Math.min(room / 2, text.length * 16);
    const w = b.fx.word(text, tier >= 2 ? l.w / 2 : clamp(cx, half, l.w - half), tier === 4 ? l.by + l.side * 0.2 : clamp(cy - 14, l.by + 40, l.by + l.side - 70), [44, 52, 62, 74, 90][tier], tier >= 3 ? '#FFFFFF' : b.col.light, room, `+${ev.points}`, tier >= 3 ? tier - 2.4 : 0);
    if (tier === 4 && !calm) {
      this.aside(b.tl.tween(620, (k) => { b.fx.flood = 0.55 * k; }, outBackBig).then(() => b.tl.wait(620)).then(() => b.tl.tween(480, (k) => { b.fx.flood = 0.55 * (1 - k); }, inQuad)));
      for (let i = 0; i < 5; i++) {
        await b.tl.wait(150);
        const x = rnd(l.w * 0.1, l.w * 0.9), y = l.by + rnd(l.side);
        b.fx.spray(x, y, 16, P * 0.5, 330); b.fx.stain(x, y, l.cell * rnd(0.5, 0.9), 2.6); b.fx.ring(x, y, l.cell * 1.6, 0.4, i % 2 ? '#FFFFFF' : b.col.light); b.fx.shake(1.1);
        b.cue({ c: 'burst', tier: 1 });
      }
    }
    await b.tl.wait((calm ? 0.6 : 1) * [330, 420, 640, 900, 900][tier]);
    w.out = 0.2;
  }

  private async handGone(uids: number[], why: 'toss' | 'hoover' | 'reroll') {
    const b = this.b, l = b.l, gone = b.hand.filter((a) => uids.includes(a.tile.uid));
    gone.forEach((a) => { b.input.release(a); a.where = 'free'; a.held++; a.over = false; });
    b.hand = b.hand.filter((a) => !uids.includes(a.tile.uid)); b.fillSlots(false);
    b.regroup();
    await Promise.all(gone.map(async (a, i) => {
      const x = a.x, y = a.y, s = a.s;
      await b.tl.wait(this.ms(i * 55));
      if (why === 'hoover') { // into the nozzle, long side first
        const ny = y + l.cell * 0.9;
        await this.tw(330, (k) => { const e = inBack(k); a.y = lerp(y, ny, e); a.sx = Math.max(0.05, 1 - Math.max(0, e)); a.sy = 1 + 0.5 * hump(k); a.s = s * Math.max(0.05, 1 - Math.max(0, e) * 0.7); });
        b.fx.puffs(x, ny, 5, 5, 100, b.theme.tileBand, 0.3);
      } else await this.tw(260, (k) => { const e = inBack(k); a.y = y + l.cell * 1.9 * e; a.x = x + (x - l.w / 2) * 0.4 * e; a.rot = (i % 2 ? 1 : -1) * 1.6 * k; a.s = s * (1 - 0.55 * k); });
      b.drop(a);
    }));
  }

  private async ability(ev: Extract<GameEvent, { e: 'ability' }>) {
    const b = this.b, l = b.l, P = l.pitch, t = ev.target;
    const spots: [number, number][] = [];
    if (t.pip) spots.push(b.pipXY(t.pip));
    if (t.cell) spots.push([...b.home(cellIndex(t.cell))]);
    if (t.cell2) spots.push([...b.home(cellIndex(t.cell2))]);
    if (t.handIndex !== undefined && b.hand[t.handIndex]) spots.push([b.hand[t.handIndex].x, b.hand[t.handIndex].y]);
    for (const [x, y] of spots) { b.fx.ring(x, y, t.pip ? P * 2 : l.cell, 0.45); b.fx.ring(x, y, t.pip ? P * 1.3 : l.cell * 0.7, 0.4, b.col.light, 0.06); b.fx.sparks(x, y, 9, P * 0.3, 230); }
    if (ev.companion === 'dot') { b.frozen = 1; b.fx.sparks(l.w / 2, l.by + l.side / 2, 26, P * 0.45, 420, '#BFEFFF'); b.fx.ring(l.w / 2, l.by + l.side / 2, l.side * 0.7, 0.5, '#BFEFFF'); }
    if (ev.companion === 'boomer') { b.sim.groups.forEach((g) => { if (!g.hand) g.nodes.forEach((n) => { n.pulse = 1; n.rv += 8; }); }); b.fx.float('FREE POP', l.w / 2, l.by + l.side / 2, 34, '#FFFFFF', undefined, undefined, 0.5, 0.5); }
    await this.wait(200);
  }

  /** The tool arrives, telegraphs, and starts its stroke; the event that follows moves the tiles in step with it. */
  private async cleaner(it: CleanerIntent) {
    const b = this.b, l = b.l, c = l.cell, dir = it.dir ?? 0, dx = [0, 1, 0, -1][dir], dy = [-1, 0, 1, 0][dir];
    b.intentK = 1; this.strike = dir;
    const jolt = (k: number) => Math.floor(k * 8) % 2 ? 1 : -1; // rubber moves in squeaky steps
    let u = 0, v = 0; // u: 0 away → 1 ready, v: stroke 0..1
    const out = (off: () => void) => { b.setIntent(null); this.aside(this.b.tl.wait(this.ms(PUSH + 40)).then(() => this.tw(220, (k) => { u = 1 - k; }, inBack)).then(off)); };
    const enter = () => this.tw(260, (k) => { u = k; }, outBack);
    const stroke = () => this.aside(this.tw(PUSH, (k) => { v = k; }, outCubic));
    b.faces.list.forEach((f) => { if (b.moodAt(f) === 'scared') b.faces.react(f, 'scared', 0.6); });
    switch (it.power) {
      case 'squeegee': {
        const row = it.row !== undefined, k0 = row ? it.row! : it.col ?? 0;
        const X = row ? l.bx + (dx > 0 ? 0 : l.side) : l.bx + (k0 + 0.5) * c, Y = row ? l.by + (k0 + 0.5) * c : l.by + (dy > 0 ? 0 : l.side);
        let wob = 0;
        const off = this.prop({ draw: (g) => { const d = -c * 0.9 * (1 - u) + c * 0.96 * v; g.translate(X + dx * d + (dx ? 0 : wob), Y + dy * d + (dx ? wob : 0)); g.rotate(dir * TAU / 4); g.scale(u, u); art.drawSqueegee(g, c * 0.98, c * 0.62); } });
        await enter(); await this.tw(170, (k) => { wob = jolt(k) * 3; }); wob = 0; stroke(); out(off); return;
      }
      case 'plunger': {
        const X = l.bx + l.side / 2 + dx * l.side * 0.42, Y = l.by + l.side / 2 + dy * l.side * 0.42;
        let sq = 0;
        const off = this.prop({ draw: (g) => { const d = c * (1.3 * (1 - u) + 0.42 * v); g.translate(X + dx * d, Y + dy * d); g.rotate(dir * TAU / 4 + Math.PI); g.scale(u, u); art.drawPlunger(g, c * 1.25, sq); } });
        await enter(); await this.tw(150, (k) => { sq = hump(k); }); stroke(); b.fx.shake(0.4); out(off); return;
      }
      case 'sponge': {
        const ps = (it.pips ?? []).map((p) => b.pipXY(p)), n = ps.length || 1, X = ps.reduce((s, p) => s + p[0], 0) / n, Y = ps.reduce((s, p) => s + p[1], 0) / n;
        const wide = clamp(Math.max(...ps.map((p) => Math.abs(p[0] - X)), 0) * 2 + l.pitch * 1.7, c * 1.15, c * 2.2);
        const off = this.prop({ draw: (g) => { g.translate(X, Y - (1 - u) * c * 1.2 - (1 - v) * c * 0.55); g.scale(u, u); g.rotate(Math.sin(v * 9) * 0.05); art.drawSponge(g, wide, hump(clamp(v))); } });
        await enter(); await this.wait(110); await this.tw(150, (k) => { v = k * 0.5; }, inQuad); b.fx.shake(0.3);
        this.aside(this.tw(260, (k) => { v = 0.5 + k * 0.5; })); out(off); return;
      }
      case 'spritz': {
        const cells = it.cells ?? [], X = l.bx + l.side * 0.5, Y = l.by + l.side * 0.86;
        let sq = 0, aim = 0;
        const off = this.prop({ draw: (g) => { g.translate(X, Y + (1 - u) * c * 1.6); g.rotate(aim); g.scale(u, u); art.drawSpritz(g, c * 1.15, sq); } });
        await enter();
        for (const q of cells) {
          const [x, y] = b.home(cellIndex(q)), to = Math.atan2(y - Y, x - X), a0 = aim, a1 = clamp(to + Math.PI / 2, -1.1, 1.1);
          await this.tw(90, (k) => { aim = lerp(a0, a1, k); });
          for (let i = 0; i < 15; i++) { const d = b.fx; d.bubbles(lerp(X, x, rnd(0.1, 0.95)), lerp(Y, y, rnd(0.1, 0.95)), 1, c * 0.1, 90, to); }
          await this.tw(130, (k) => { sq = hump(k); });
        }
        out(off); return;
      }
      case 'tumbles': {
        const cells = (it.cells ?? []).map((q) => b.home(cellIndex(q)));
        const off = this.prop({ draw: (g) => { for (const [x, y] of cells) { g.save(); g.translate(x, y); g.scale(u, u); art.drawDrum(g, c, v * TAU / 4); g.restore(); } } });
        await enter(); await this.tw(130, (k) => { v = -0.18 * hump(k); }); stroke(); out(off); return;
      }
      case 'feather': {
        const [x, y] = it.cells?.length ? b.home(cellIndex(it.cells[0])) : [l.w / 2, l.by + l.side / 2];
        let s = 0;
        const off = this.prop({ draw: (g) => { g.translate(x - c * 0.2 + s * c * 0.4, y + (1 - u) * c); g.scale(u, u); art.drawDuster(g, c * 0.95, s); } });
        await enter(); await this.tw(320, (k) => { s = Math.sin(k * TAU * 1.5); if (Math.random() < 0.4) b.fx.puffs(x + rnd(-c, c) * 0.4, y + rnd(-c, c) * 0.3, 1, 4, 50, b.theme.tile, 0.35); }); out(off); return;
      }
      case 'hoover': {
        const a = b.hand.find((q) => q.tile.uid === it.handUid), x = a?.x ?? l.w / 2, y = (a?.y ?? b.handY()) + c * 0.92;
        const off = this.prop({ draw: (g) => { g.translate(x + (u >= 1 ? Math.sin(b.time * 60) * 1.6 : 0), y + (1 - u) * c * 1.4); art.drawHoover(g, c * 0.85, b.time); } });
        await enter();
        if (a) { a.held++; await this.tw(260, (k) => { a.rot = Math.sin(k * 40) * 0.08; a.y = b.handY() + k * 8; a.sy = 1 + k * 0.06; }); a.held--; }
        out(off); return;
      }
      default: return;
    }
  }
}
