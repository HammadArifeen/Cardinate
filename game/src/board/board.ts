/** View state, frame loop and drawing of the board. Input lives in input.ts, event playback in playback.ts. */
import type { BoardApi, BoardOpts } from '../contract/api';
import type { Cell, CleanerIntent, GameEvent, PipPos, PopPreview, RunState, StageState, TargetMode, Tile } from '../contract/types';
import { INK, WORLDS, SKINS, type GooSkin, type WorldTheme } from '../contract/theme';
import * as art from './art';
import type { G, Mood } from './art';
import { Faces, type Face } from './faces';
import { Fx } from './fx';
import { Goo, type GooColours, type Slab } from './goo';
import { pickSide, spotOn } from './bubble';
import { Input } from './input';
import { cellX, cellY, computeLayout, handSlotX, handTileScale, type Layout } from './layout';
import { Player } from './playback';
import { Quality } from './quality';
import { Actor, Sim, type Node } from './sim';
import { TAU, Timeline, chase, clamp, lerp, mix, outBack, rgb } from './util';

export type Targeting = { mode: TargetMode; cells: Cell[]; pips: PipPos[]; hand: number[] };
export type Hint = Parameters<BoardApi['hint']>[0];
export interface Prop { draw(g: G): void }
/** An untouched board breathes at 30 frames a second, dozes at 12 after a while, and then stops until something happens. */
const DOZE_AFTER = 4000, STOP_AFTER = 20_000, BREATHE = 33, DOZE = 83;
/** size the share card asks for */
const SHOT = 720;
export const cellIndex = (c: Cell) => c.cy * 5 + c.cx;

export class Board {
  wrap = document.createElement('div');
  private porcelain = document.createElement('canvas');
  private living = document.createElement('canvas');
  private pg = this.porcelain.getContext('2d')!;
  private lg = this.living.getContext('2d')!;
  private gooBox = document.createElement('div');
  private base = document.createElement('canvas');
  goo: Goo;
  l: Layout;
  theme: WorldTheme = WORLDS[0]; skin: GooSkin = SKINS[0]; col!: GooColours;
  sim = new Sim(); faces = new Faces(); fx = new Fx(); tl = new Timeline();
  input: Input; player: Player;

  grid: (Actor | null)[] = Array(25).fill(null);
  /** engine order; `slots` is where they sit, so a drawn tile lands in the gap the played one left */
  hand: Actor[] = [];
  slots: (Actor | null)[] = [];
  foam: number[] = Array(25).fill(0);
  private foamK: number[] = Array(25).fill(0);
  intent: CleanerIntent | null = null; intentK = 0; frozen = 0;
  /** last state this board was given; hand indexes and legality come from it */
  latest: RunState | null = null;
  mega = false;
  /** closed eyes and mouths: ink, or white where the goo itself is nearly as dark */
  private line = INK;
  targeting: Targeting | null = null;
  private hintAt: Hint = null; private hintT = 0;
  props: Prop[] = [];
  /** whole-board feeling after the stage ended */
  mood: Mood | null = null;
  private scaredNodes = new Set<Node>();
  time = 0; freeze = 0; calm = false; enabled = true;
  private raf = 0; private nap: ReturnType<typeof setTimeout> | undefined; private last = 0; private quiet = 0; private paused = false; private dirty = true; private sig = 0; private dead = false;
  private sprites = new Map<string, HTMLCanvasElement>();
  private ro: ResizeObserver;
  /** rolling cost of one frame in ms, for the harness */
  cost = 0;
  private slabObj: Slab = { sprite: this.base, x: 0, y: 0, size: 0, rot: 0, under: false };
  private shift: [number, number] = [0, 0];
  private quality = new Quality(); private stage = -1;
  /** share picture taken ahead of the pop, so the burst itself does not stall */
  private shot: HTMLCanvasElement | null = null; private shotAsked = 0; private popping = 0; private shotBest = 0;

  constructor(readonly host: HTMLElement, readonly opts: BoardOpts, force2d = false) {
    host.style.touchAction = 'none'; host.style.userSelect = 'none'; host.style.setProperty('-webkit-user-select', 'none'); host.style.setProperty('-webkit-touch-callout', 'none');
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    this.wrap.style.cssText = 'position:absolute;inset:0;pointer-events:none;will-change:transform';
    this.l = this.measure();
    this.gooBox.style.cssText = 'position:absolute;inset:0';
    this.wrap.append(this.porcelain, this.gooBox, this.living);
    host.append(this.wrap);
    this.goo = new Goo((c) => { this.gooBox.replaceChildren(c); this.fit(c); }, () => this.wake(), force2d);
    this.calm = opts.reducedMotion; this.fx.calm = this.calm; this.sim.idle = !this.calm;
    this.input = new Input(this); this.player = new Player(this);
    this.setTheme(WORLDS[0], SKINS[0]);
    this.resize();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    document.addEventListener('visibilitychange', this.onVisible);
    document.addEventListener('pointerdown', this.stir, true);
    void document.fonts.load(`24px ${art.FONT.split(',')[0]}`).then(() => this.wake());
    this.wake();
  }
  private onVisible = () => { if (document.hidden) this.input.away(); else { this.last = 0; this.wake(); } };
  /** any touch on the screen, on the board or not, brings the goo back to life */
  private stir = () => { this.quiet = 0; this.wake(); };
  /** something opaque lies on top: finish what is playing, then stop drawing */
  setPaused(on: boolean) { this.paused = on; this.stir(); }
  destroy() {
    this.dead = true;
    cancelAnimationFrame(this.raf); clearTimeout(this.nap); clearTimeout(this.shotAsked);
    this.ro.disconnect(); this.input.destroy(); this.goo.destroy();
    document.removeEventListener('visibilitychange', this.onVisible);
    document.removeEventListener('pointerdown', this.stir, true);
    this.wrap.remove();
  }

  /* ------------------------------------------------------------ setup */
  private measure() { return computeLayout(this.host.clientWidth || 390, this.host.clientHeight || 620, Math.min(2.5, window.devicePixelRatio || 1)); }
  private fit(c: HTMLCanvasElement) { c.style.cssText = `position:absolute;left:0;top:${-this.l.bleed}px;width:${this.l.w}px;height:${this.l.h + this.l.bleed * 2}px`; }
  resize() {
    const old = this.l, l = (this.l = this.measure());
    for (const c of [this.porcelain, this.living]) { c.width = Math.round(l.w * l.dpr); c.height = Math.round((l.h + l.bleed * 2) * l.dpr); this.fit(c); }
    this.fit(this.goo.active.canvas);
    this.sim.pitch = l.pitch;
    this.sprites.clear(); this.paintBase();
    if (old.w !== l.w || old.h !== l.h) this.input.cancel();
    for (const a of this.sim.actors) if (a.where === 'board' && !a.held) a.place(cellX(l, a.cell % 5), cellY(l, (a.cell / 5) | 0));
    this.slots.forEach((a, i) => { if (a?.where === 'hand') this.seatHand(a, i); });
    this.sim.settle(); this.faces.regroup(this.sim.groups, true);
    this.wake(true);
  }
  setTheme(world: WorldTheme, skin: GooSkin) {
    this.theme = world; this.skin = skin;
    this.col = { goo: skin.goo ?? world.goo, dark: skin.gooDark ?? world.gooDark, light: skin.gooLight ?? world.gooLight, accent: skin.accent ?? '#FFFFFF', pattern: skin.pattern };
    const [r, gr, bl] = rgb(this.col.goo).map((v) => v ** 2.2);
    this.line = 0.2126 * r + 0.7152 * gr + 0.0722 * bl < 0.12 ? '#FFFFFF' : INK;
    this.goo.setColours(this.col);
    this.fx.goo = this.col.goo; this.fx.dark = this.col.dark; this.fx.light = this.col.light;
    this.sprites.clear(); this.paintBase();
    this.wake(true);
  }
  private paintBase() {
    const l = this.l, c = this.base;
    c.width = this.porcelain.width; c.height = this.porcelain.height;
    const g = c.getContext('2d')!;
    g.setTransform(l.dpr, 0, 0, l.dpr, 0, l.bleed * l.dpr);
    art.drawBase(g, l.bx, l.by, l.side, this.theme);
    const w = Math.min(l.w - 24, l.side + 40);
    g.fillStyle = this.theme.bgDeep; art.rrect(g, (l.w - w) / 2, l.trayY, w, l.trayH, 22); g.fill();
  }
  wake(dirty = false) {
    if (dirty) this.dirty = true;
    if (this.raf || this.dead) return;
    clearTimeout(this.nap); this.nap = undefined;
    this.last = 0; this.raf = requestAnimationFrame(this.frame);
  }
  /** Draws again in about `ms`; 0 = with the next screen refresh. */
  private again(ms: number) {
    if (this.raf || this.nap !== undefined) return;
    const go = () => { this.nap = undefined; this.raf = requestAnimationFrame(this.frame); };
    if (ms > 0) this.nap = setTimeout(go, ms - 12); else go();
  }

  /* ------------------------------------------------------------ mirror */
  spawn(tile: Tile): Actor { const a = new Actor(tile); this.sim.add(a); return a; }
  drop(a: Actor) { a.where = 'free'; a.gone = true; a.shown = false; a.over = false; for (const n of a.nodes) n.rt = 0; }
  private seatHand(a: Actor, i: number) { a.where = 'hand'; a.s = this.handScale(); a.rot = 0; a.spin = 0; a.place(this.slotX(i), this.handY()); }
  handScale() { return handTileScale(this.l, this.slots.length); }
  slotX(i: number) { return handSlotX(this.l, i, this.slots.length); }
  slotOf(a: Actor) { return this.slotX(this.slots.indexOf(a)); }
  /** match slots to the hand: new tiles take the gaps, then any gap still open closes */
  fillSlots(close: boolean) {
    const s = this.slots.map((a) => (a && this.hand.includes(a) ? a : null));
    for (const a of this.hand) if (!s.includes(a)) { const gap = s.indexOf(null); if (gap >= 0) s[gap] = a; else s.push(a); }
    this.slots = close ? s.filter((a) => a) : s;
  }
  handY() { return this.l.trayY + this.l.trayH / 2; }
  home(cell: number) { return [cellX(this.l, cell % 5), cellY(this.l, (cell / 5) | 0)] as const; }
  nodeAt(p: PipPos): Node | null { return this.grid[((p.gy / 3) | 0) * 5 + ((p.gx / 3) | 0)]?.nodes[(p.gy % 3) * 3 + (p.gx % 3)] ?? null; }
  pipXY(p: PipPos): [number, number] { return [this.l.bx + (p.gx + 0.5) * this.l.pitch, this.l.by + (p.gy + 0.5) * this.l.pitch]; }

  /** Playback is over: every tile sits exactly where touches expect it, even if the board changed size on the way. */
  rest() {
    this.grid.forEach((a, i) => {
      if (!a || a.held) return;
      const [x, y] = this.home(i);
      a.cell = i; a.x = x; a.y = y; a.s = a.sx = a.sy = 1; a.rot = 0;
    });
    this.wake(true);
  }
  hardSync(s: StageState) {
    if (s.index !== this.stage) { if (s.index < this.stage) this.shotBest = 0; this.stage = s.index; this.quality.retry(); }
    this.sim.reset(); this.faces.list.length = 0; this.props.length = 0;
    this.grid = s.board.map((t, i) => {
      if (!t) return null;
      const a = this.spawn(t); a.where = 'board'; a.cell = i; a.place(...this.home(i)); return a;
    });
    this.hand = s.hand.map((t) => this.spawn(t));
    this.slots = [...this.hand]; this.slots.forEach((a, i) => this.seatHand(a!, i));
    this.foam = [...s.foam]; this.foamK = s.foam.map((f) => (f ? 1 : 0));
    this.setIntent(s.cleaner?.intent ?? null); this.intentK = 1; this.frozen = s.cleaner?.frozen ?? 0;
    this.mood = null;
    this.regroup();
    this.sim.settle(); this.faces.regroup(this.sim.groups, true);
    this.wake(true);
  }
  /** true when what is on screen equals the state */
  matches(s: StageState): boolean {
    const same = (a: Actor | null | undefined, t: Tile | null) => {
      if (!a || !t) return !a && !t;
      const m = a.tile;
      return m.uid === t.uid && m.kind === t.kind && !!m.duck === !!t.duck && m.pips.every((p, i) => p === t.pips[i]) && m.dirs.length === t.dirs.length && m.dirs.every((d) => t.dirs.includes(d)) && m.lit.length === t.lit.length && m.lit.every((d) => t.lit.includes(d));
    };
    return s.board.every((t, i) => same(this.grid[i], t)) && s.hand.length === this.hand.length && s.hand.every((t, i) => same(this.hand[i], t)) && s.foam.every((f, i) => !!f === !!this.foam[i]);
  }
  setIntent(i: CleanerIntent | null) { this.intent = i; this.findScared(); this.wake(); }
  private findScared() {
    const set = this.scaredNodes, i = this.intent;
    set.clear();
    if (!i) return;
    const cell = (c: number) => this.grid[c]?.nodes.forEach((n) => { if (n.rt) set.add(n); });
    i.cells?.forEach((c) => cell(cellIndex(c)));
    i.pips?.forEach((p) => { const n = this.nodeAt(p); if (n?.rt) set.add(n); });
    for (let k = 0; k < 5; k++) { if (i.row !== undefined) cell(i.row * 5 + k); if (i.col !== undefined) cell(k * 5 + i.col); }
    if (i.handUid !== undefined) this.hand.find((a) => a.tile.uid === i.handUid)?.nodes.forEach((n) => { if (n.rt) set.add(n); });
  }
  setHint(h: Hint) { this.hintAt = h; this.hintT = 0; this.wake(); }
  moodAt(f: Face) { return this.moodOf(f); }
  regroup() {
    this.sim.regroup(this.grid, this.foam, this.hand, this.input.hover, this.mega);
    this.faces.regroup(this.sim.groups);
    this.findScared();
    this.wake();
  }
  cue: BoardOpts['onCue'] = (c) => { try { this.opts.onCue(c); } catch (e) { console.error(e); } };
  emit(ev: GameEvent) {
    this.popping = ev.e === 'pop' ? ev.points : 0;
    try { this.opts.onEvent(ev); } catch (e) { console.error(e); }
    if (this.popping) { this.popping = 0; this.shot = null; }
  }

  /* ------------------------------------------------------------ frame */
  private moodOf = (f: Face): Mood => {
    if (this.mood) return this.mood;
    const n = f.at[0], drag = this.input.drag, charge = this.input.charge;
    if (f.hand) return f.hand === drag?.actor ? 'curious' : f.members.some((m) => this.scaredNodes.has(m)) ? 'scared' : 'sleepy';
    if (charge && charge.group === f.members) return charge.t > 0.45 ? 'strain' : 'wow';
    if (drag && n.heatT > 0) return 'thrilled';
    if (this.scaredNodes.size && f.members.some((m) => this.scaredNodes.has(m))) return 'scared';
    return drag ? 'curious' : 'idle';
  };
  private frame = (now: number) => {
    this.raf = 0;
    if (this.dead) return;
    const lively = this.tl.active || this.fx.active || this.input.active || this.player.running || this.sim.motion > 60;
    const raw = this.last ? now - this.last : 16, real = Math.min(50, raw);
    this.last = now;
    this.quiet = lively ? 0 : this.quiet + raw;
    if (lively && this.last && this.goo.accelerated) this.quality.feed(raw);
    const t0 = performance.now();
    let dt = real / 1000;
    if (this.freeze > 0) { this.freeze -= real; dt = 0; }
    this.time += dt;
    this.tl.update(dt * 1000);
    this.input.update(dt);
    this.poseHand(dt);
    this.fx.update(dt);
    this.sim.step(dt, this.time);
    this.faces.update(dt, !this.calm, this.input.focus, this.moodOf);
    let fades = false;
    for (let i = this.sim.actors.length - 1; i >= 0; i--) { const a = this.sim.actors[i]; if (a.gone) { fades = true; if (a.nodes.every((n) => n.r < 0.03)) this.sim.remove(a); } }
    for (let i = 0; i < 25; i++) { const w = this.foam[i] ? 1 : 0, d = w - this.foamK[i]; if (d) { this.foamK[i] = Math.abs(d) < 0.01 ? w : this.foamK[i] + d * chase(7, dt); fades = true; } }
    if (this.intent && this.intentK < 1) { this.intentK = Math.min(1, this.intentK + dt * 2.6); fades = true; }
    if (this.hintAt) this.hintT += dt;
    this.draw(false);
    this.cost = lerp(this.cost, performance.now() - t0, 0.05);
    const busy = fades || this.sim.motion > 1 || this.fx.staining || this.faces.list.some((f) => f.into || f.dying || f.bump > 0 || f.blink > 0);
    const covered = this.paused || (!this.player.running && !!this.latest && this.latest.phase.t !== 'stage');
    if (lively) this.again(0);
    else if (busy || (!covered && (this.hintAt || this.targeting))) this.again(BREATHE);
    else if (covered || this.calm || this.quiet > STOP_AFTER) this.last = 0;
    else this.again(this.quiet > DOZE_AFTER ? DOZE : BREATHE);
  };
  private poseHand(dt: number) {
    for (let i = 0; i < this.slots.length; i++) {
      const a = this.slots[i];
      if (!a || a.where !== 'hand' || a.held) continue;
      const k = chase(17, dt), s = this.handScale() * (this.input.pressed === a ? 1.07 : 1);
      a.x += (this.slotX(i) - a.x) * k; a.y += (this.handY() - a.y) * k; a.s += (s - a.s) * chase(26, dt);
      if (Math.abs(a.rot) > 0.0005 || Math.abs(a.spin) > 0.01) {
        for (let j = 0; j < 3; j++) { a.spin += (-a.rot * 640 - a.spin * 24) * (dt / 3); a.rot += a.spin * (dt / 3); }
      } else a.rot = a.spin = 0;
    }
  }

  /* ------------------------------------------------------------ drawing */
  sprite(tile: Tile): HTMLCanvasElement {
    const key = tile.kind === 'plain' ? 'plain' : `${tile.kind}${[...tile.dirs].sort().join('')}${art.badged(tile)}`;
    let c = this.sprites.get(key);
    if (!c) {
      const px = Math.ceil(this.l.cell * 1.2 * this.l.dpr);
      c = document.createElement('canvas'); c.width = c.height = px;
      const g = c.getContext('2d')!; g.translate(px / 2, px / 2);
      art.drawTile(g, px, this.theme, tile);
      this.sprites.set(key, c);
    }
    return c;
  }
  private poseSig() {
    let s = 0, k = 1;
    for (const a of this.sim.actors) { k++; if (a.shown) s += (a.x * 1.13 + a.y * 2.31 + a.rot * 97 + a.s * 1009 + a.sx * 317 + a.sy * 719 + (a.over ? 7 : 0)) * k; }
    return s;
  }
  private drawPorcelain() {
    const g = this.pg, l = this.l;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'copy'; g.drawImage(this.base, 0, 0); g.globalCompositeOperation = 'source-over';
    g.setTransform(l.dpr, 0, 0, l.dpr, 0, l.bleed * l.dpr);
    for (const pass of [0, 1]) for (const a of this.sim.actors) {
      const moving = a.held > 0 || a.where === 'free' ? 1 : 0;
      if (!a.shown || moving !== pass || a === this.input.drag?.actor) continue;
      const w = l.cell * a.s * a.sx, h = l.cell * a.s * a.sy;
      if (w < 1 || h < 1) continue;
      if (a.rot) { g.save(); g.translate(a.x, a.y); g.rotate(a.rot); g.drawImage(this.sprite(a.tile), -w / 2, -h / 2, w, h); g.restore(); }
      else g.drawImage(this.sprite(a.tile), a.x - w / 2, a.y - h / 2, w, h);
    }
    this.fx.drawStains(g);
  }
  private draw(force: boolean) {
    const l = this.l, sig = this.poseSig();
    if (this.dirty || force || sig !== this.sig || this.fx.staining) { this.drawPorcelain(); this.dirty = this.fx.staining; this.sig = sig; }
    const d = this.input.drag;
    let slab: Slab | null = null;
    if (d) {
      slab = this.slabObj; const a = d.actor;
      slab.sprite = this.sprite(a.tile); slab.x = a.x; slab.y = a.y; slab.rot = a.rot; slab.size = l.cell * a.s; slab.under = !a.over;
      this.shift[0] = a.x; this.shift[1] = a.y;
    }
    this.goo.draw({ sim: this.sim, layout: l, scale: l.dpr * this.quality.scale, time: this.calm ? 3 : this.time, slab, shift: this.shift });
    this.drawLiving(slab);
    const t = this.fx.trauma, q = Math.min(17, t * t * 11) * Math.max(0, 1 - this.fx.flood * 2.5);
    this.wrap.style.transform = t > 0.01 ? `translate(${(Math.sin(this.time * 71) * q).toFixed(1)}px,${(Math.cos(this.time * 83) * q).toFixed(1)}px) rotate(${(Math.sin(this.time * 59) * q * 0.06).toFixed(2)}deg)` : '';
  }
  private drawMarks(g: G, over: boolean) {
    const P = this.l.pitch, cell = this.l.cell, t = this.time;
    for (const a of this.sim.actors) {
      if (a.over !== over) continue;
      if (a.shown && (a.tile.kind !== 'plain' || a.tile.duck)) {
        g.save(); g.translate(a.x, a.y); g.rotate(a.rot); g.scale(a.s * a.sx, a.s * a.sy);
        art.drawOverlay(g, cell, this.theme, a.tile, a.glyph);
        if (a.tile.duck) { g.translate(cell * 0.33, -cell * 0.33); g.rotate(-a.rot); art.drawDuck(g, cell * 0.24, this.theme); }
        g.restore();
      }
      g.fillStyle = '#FFFFFF'; g.globalAlpha = 0.15; // a soft dimple per pip keeps big goo countable
      for (const n of a.nodes) if (n.nl > 0.5 && n.pip === 1) { g.beginPath(); g.arc(n.x - P * 0.03, n.y - P * 0.04, P * 0.19 * a.s * n.r, 0, TAU); g.fill(); }
      g.globalAlpha = 1;
      for (const n of a.nodes) if (n.shine && n.r > 0.3) { g.save(); g.translate(n.x, n.y); art.drawShine(g, P * a.s * n.r, n.shine > 1); g.restore(); }
      for (const n of a.nodes) {
        if (n.pip < 2 || n.r < 0.08) continue;
        const jig = n.lit && !this.calm ? 1.1 : 0;
        g.save(); g.translate(n.x + Math.sin(t * 57 + n.id) * jig, n.y + Math.cos(t * 49 + n.id) * jig);
        const k = P * a.s * Math.min(1.4, n.r);
        if (n.pip === 2) art.drawZing(g, k, this.calm ? 0 : Math.sin(t * 1.4 + n.id) * 0.14, n.pulse, this.col.dark);
        else if (n.pip === 3) art.drawFizz(g, k, n.lit, this.calm ? 0.11 : t);
        else art.drawCrumb(g, k);
        g.restore();
      }
    }
  }
  private drawHazard(g: G) {
    const i = this.intent, l = this.l, c = l.cell, t = this.calm ? 0 : this.time;
    if (!i || this.intentK <= 0) return;
    const steps = Math.ceil(this.intentK * 4) / 4, soon = i.inPlays <= 1, beat = soon && !this.calm ? 0.5 + 0.5 * Math.sin(t * 7) : 0;
    const thick = c * (0.1 + 0.025 * beat) * steps, r = c * 0.15;
    const badge = (x: number, y: number) => { g.save(); g.translate(x, y); g.scale(steps * (1 + beat * 0.12), steps * (1 + beat * 0.12)); art.drawCount(g, i.inPlays, Math.max(11, c * 0.17), this.frozen > 0); g.restore(); };
    const arrow = (x: number, y: number, dir: number, s: number) => { g.save(); g.translate(x, y); g.rotate(dir * TAU / 4); g.translate(0, -Math.abs(Math.sin(t * 3.4)) * s * 0.18); g.scale(steps, steps); art.drawRubberArrow(g, s); g.restore(); };
    g.save();
    if (this.frozen > 0) g.globalAlpha = 0.55;
    const line = i.row !== undefined || i.col !== undefined;
    if (line) {
      const row = i.row !== undefined, x = l.bx + (row ? 0 : i.col! * c), y = l.by + (row ? i.row! * c : 0), w = row ? l.side : c, h = row ? c : l.side;
      art.drawTape(g, x, y, w, h, r, thick, t, 1);
      if (i.dir !== undefined) for (let k = 1; k < 5; k += 1.5) arrow(row ? x + k * c : x + c / 2, row ? y + c / 2 : y + k * c, i.dir, c * 0.42);
      badge(x + (i.dir === 1 ? 2 : i.dir === 3 ? w - 2 : c * 0.5), y + (i.dir === 2 ? 2 : i.dir === 0 ? h - 2 : row ? h * 0.5 : 2));
    } else if (i.dir !== undefined) {
      const d = i.dir, v = d % 2 === 0, th = c * 0.2;
      art.drawTape(g, d === 1 ? l.bx + l.side - th : l.bx, d === 2 ? l.by + l.side - th : l.by, v ? l.side : th, v ? th : l.side, 6, th, t, 1);
      for (let k = 0; k < 5; k += 2) arrow(v ? l.bx + (k + 0.5) * c : l.bx + (d === 1 ? l.side - c * 0.5 : c * 0.5), v ? l.by + (d === 2 ? l.side - c * 0.5 : c * 0.5) : l.by + (k + 0.5) * c, d, c * 0.46);
      badge(v ? l.bx + 1.5 * c : l.bx + (d === 1 ? l.side - 2 : 2), v ? l.by + (d === 2 ? l.side - 2 : 2) : l.by + 1.5 * c);
    }
    if (!line) i.cells?.forEach((q) => {
      const x = l.bx + q.cx * c, y = l.by + q.cy * c;
      art.drawTape(g, x + 1, y + 1, c - 2, c - 2, r, thick, t, 1);
      if (i.power === 'tumbles') { g.save(); g.translate(x + c / 2, y + c / 2); g.rotate(Math.sin(t * 3) * 0.3); art.drawTurnArrow(g, c * 0.4 * steps, true); g.restore(); }
      badge(x + c - c * 0.13, y + c * 0.13);
    });
    if (i.pips?.length) {
      for (const p of i.pips) { const [x, y] = this.pipXY(p), n = this.nodeAt(p); g.save(); g.translate(n?.rt ? n.x : x, n?.rt ? n.y : y); art.drawCrosshair(g, l.pitch * (0.52 + 0.05 * beat) * steps, t); g.restore(); }
      const [x, y] = this.pipXY(i.pips[0]); badge(x + l.pitch * 0.62, y - l.pitch * 0.62);
    }
    const a = i.handUid === undefined ? undefined : this.hand.find((q) => q.tile.uid === i.handUid);
    if (a && a.where === 'hand') { const s = c * a.s; art.drawTape(g, a.x - s / 2, a.y - s / 2, s, s, r, thick, t, 1); badge(a.x + s * 0.42, a.y - s * 0.42); }
    g.restore();
  }
  private drawTargeting(g: G) {
    const T = this.targeting, l = this.l, c = l.cell;
    if (!T) return;
    const inp = this.input, beat = this.calm ? 0.5 : 0.5 + 0.5 * Math.sin(this.time * 5), inset = art.tileInset(c), r = c * 0.14;
    const boxes: [number, number, number][] = [];
    const pipMode = T.mode === 'gooPip' || T.mode === 'emptyPip';
    if (T.mode === 'hand') T.hand.forEach((i) => { const a = this.hand[i]; if (a) boxes.push([a.x, a.y, c * a.s]); });
    else if (!pipMode) for (const q of T.cells) boxes.push([cellX(l, q.cx), cellY(l, q.cy), c]);
    g.fillStyle = '#1A0B22'; g.globalAlpha = 0.5;
    g.beginPath(); g.rect(-20, -l.bleed, l.w + 40, l.h + l.bleed * 2);
    for (const [x, y, s] of boxes) g.roundRect(x - s / 2 + inset, y - s / 2 + inset, s - inset * 2, s - inset * 2, r);
    if (pipMode) for (const p of T.pips) { const [x, y] = this.pipXY(p); g.moveTo(x + l.pitch * 0.44, y); g.arc(x, y, l.pitch * 0.44, 0, TAU); }
    g.fill('evenodd'); g.globalAlpha = 1;
    g.strokeStyle = '#FFFFFF'; g.lineWidth = 2.5 + beat * 1.5;
    if (pipMode) for (const p of T.pips) {
      const [x, y] = this.pipXY(p), on = inp.aim && inp.aim.gx === p.gx && inp.aim.gy === p.gy;
      if (T.mode === 'emptyPip') { g.fillStyle = on ? this.col.goo : '#FFFFFF'; g.beginPath(); g.arc(x, y, l.pitch * (on ? 0.42 : 0.16 + beat * 0.05), 0, TAU); g.fill(); }
      if (on) { g.lineWidth = 4; g.beginPath(); g.arc(x, y, l.pitch * 0.9, 0, TAU); g.stroke(); }
    }
    for (const [x, y, s] of boxes) { const o = inset - 1 - beat; art.rrect(g, x - s / 2 + o, y - s / 2 + o, s - o * 2, s - o * 2, r); g.stroke(); }
    const f = inp.first;
    if (f) {
      const [x, y] = this.home(cellIndex(f));
      g.lineWidth = 6; g.strokeStyle = this.col.light; art.rrect(g, x - c / 2, y - c / 2, c, c, r); g.stroke();
      if (T.mode === 'cellDir') for (let d = 0; d < 4; d++) {
        const [ax, ay] = inp.arrowXY(f, d); g.save(); g.translate(ax, ay);
        g.fillStyle = this.theme.tileBand; g.beginPath(); g.arc(0, 3, c * 0.34, 0, TAU); g.fill();
        g.fillStyle = this.theme.tile; g.beginPath(); g.arc(0, 0, c * (0.34 + beat * 0.02), 0, TAU); g.fill();
        g.rotate(d * TAU / 4); g.fillStyle = g.strokeStyle = this.theme.bg; g.lineJoin = 'round'; g.lineWidth = c * 0.07;
        g.beginPath(); g.moveTo(0, -c * 0.16); g.lineTo(c * 0.15, c * 0.1); g.lineTo(-c * 0.15, c * 0.1); g.closePath(); g.fill(); g.stroke(); g.restore();
      }
    }
  }
  private ghost(g: G, tile: Tile, x: number, y: number, s: number) {
    const c = this.l.cell * s, p = c / 3;
    g.save(); g.translate(x, y); g.globalAlpha *= 0.85; g.drawImage(this.sprite(tile), -c / 2, -c / 2, c, c);
    g.strokeStyle = g.fillStyle = this.col.goo; g.lineWidth = p * 0.78; g.lineCap = 'round';
    tile.pips.forEach((q, i) => {
      if (!q) return;
      const px = ((i % 3) - 1) * p, py = (((i / 3) | 0) - 1) * p;
      g.beginPath(); g.arc(px, py, p * 0.42, 0, TAU); g.fill();
      if (i % 3 < 2 && tile.pips[i + 1]) { g.beginPath(); g.moveTo(px, py); g.lineTo(px + p, py); g.stroke(); }
      if (i < 6 && tile.pips[i + 3]) { g.beginPath(); g.moveTo(px, py); g.lineTo(px, py + p); g.stroke(); }
    });
    g.restore();
  }
  private drawHint(g: G) {
    const h = this.hintAt, l = this.l;
    if (!h || this.input.active || this.player.running) return;
    const size = Math.max(62, l.cell * 0.95), T = this.hintT;
    if (h.kind === 'drag') {
      const a = this.hand[h.hand];
      if (!a) return;
      const [tx, ty] = this.home(cellIndex(h.cell)), u = (T % 2.1) / 2.1, k = clamp((u - 0.2) / 0.42), e = k * k * (3 - 2 * k), away = u > 0.84 ? 1 - (u - 0.84) / 0.16 : clamp(u / 0.08);
      const x = lerp(a.x, tx, e), y = lerp(a.y, ty, e) - Math.sin(e * Math.PI) * 18;
      g.save(); g.globalAlpha = away;
      g.setLineDash([7, 9]); g.lineDashOffset = -T * 40; g.lineWidth = 4; g.strokeStyle = '#FFFFFF'; art.rrect(g, tx - l.cell / 2 + 3, ty - l.cell / 2 + 3, l.cell - 6, l.cell - 6, l.cell * 0.14); g.stroke(); g.setLineDash([]);
      if (u > 0.16) this.ghost(g, a.tile, x, y, lerp(a.s, 1, e));
      g.translate(x + l.cell * 0.12, y + l.cell * 0.18); art.drawGlove(g, size, u > 0.14 && u < 0.7 ? 1 : 0); g.restore();
      return;
    }
    let x: number, y: number;
    if (h.kind === 'tap') { const a = this.hand[h.hand]; if (!a) return; x = a.x; y = a.y; } else [x, y] = this.pipXY(h.at);
    const u = (T % (h.kind === 'tap' ? 1.1 : 1.9)) / (h.kind === 'tap' ? 1.1 : 1.9), down = h.kind === 'tap' ? clamp(1 - Math.abs(u - 0.45) * 8) : clamp(Math.min((u - 0.15) * 9, (0.86 - u) * 9));
    g.save(); g.strokeStyle = '#FFFFFF'; g.lineCap = 'round';
    if (h.kind === 'tap') { const k = clamp((u - 0.45) / 0.4); if (k > 0 && k < 1) { g.lineWidth = 6 * (1 - k); g.beginPath(); g.arc(x, y, 14 + 30 * k, 0, TAU); g.stroke(); } }
    else if (down > 0) { g.lineWidth = 7; g.globalAlpha = 0.35; g.beginPath(); g.arc(x, y, 36, 0, TAU); g.stroke(); g.globalAlpha = 1; g.beginPath(); g.arc(x, y, 36, -TAU / 4, -TAU / 4 + TAU * clamp((u - 0.2) / 0.58)); g.stroke(); }
    g.translate(x + 4, y + 4 + (1 - down) * 16); art.drawGlove(g, size, down); g.restore();
  }
  private drawLiving(slab: Slab | null) {
    const g = this.lg, l = this.l, inp = this.input;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.living.width, this.living.height);
    g.setTransform(l.dpr, 0, 0, l.dpr, 0, l.bleed * l.dpr);
    const lift = slab && !slab.under;
    if (lift) { // nothing of the board may show through the lifted tile
      const s = slab!.size - 4;
      g.save(); g.beginPath(); g.rect(0, -l.bleed, l.w, l.h + l.bleed * 2); g.save(); g.translate(slab!.x, slab!.y); g.rotate(slab!.rot); g.roundRect(-s / 2, -s / 2, s, s, s * 0.14); g.restore(); g.clip('evenodd');
    }
    for (let i = 0; i < 25; i++) if (this.foamK[i] > 0.01) { const [x, y] = this.home(i); g.save(); g.translate(x, y); art.drawFoam(g, l.cell, this.foamK[i], this.calm ? 0 : this.time); g.restore(); }
    this.drawMarks(g, false);
    this.faces.draw(g, l.pitch, this.time, this.col.dark, this.col.goo, this.line, false);
    this.drawHazard(g);
    if (inp.drag && inp.hover && inp.snap > 0.05) { // where it will land
      const [x, y] = this.home(inp.hover.cell), c = l.cell; g.globalAlpha = inp.snap; g.strokeStyle = '#FFFFFF'; g.lineWidth = 3; art.rrect(g, x - c / 2, y - c / 2, c, c, c * 0.15); g.stroke(); g.globalAlpha = 1;
    }
    if (lift) { g.restore(); this.drawMarks(g, true); this.faces.draw(g, l.pitch, this.time, this.col.dark, this.col.goo, this.line, true); }
    this.drawTargeting(g);
    for (const p of this.props) { g.save(); p.draw(g); g.restore(); }
    this.fx.drawBits(g);
    this.fx.drawFlood(g, l.w, l.h, l.bleed, this.time, this.line);
    this.fx.drawFloats(g);
    this.fx.drawWords(g);
    this.drawInputUi(g);
    this.drawHint(g);
  }
  private drawInputUi(g: G) {
    const inp = this.input, l = this.l, c = inp.charge, b = inp.bubble;
    if (c && c.t > 0.04) {
      const R = Math.max(40, l.cell * 0.62), k = clamp(c.t);
      g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = 13; g.beginPath(); g.arc(c.x, c.y, R, 0, TAU); g.stroke();
      g.strokeStyle = mix(this.col.goo, '#FFFFFF', 0.55); g.lineWidth = 7; g.beginPath(); g.arc(c.x, c.y, R, -TAU / 4, -TAU / 4 + TAU * k); g.stroke();
      if (k >= 1) { const q = 0.5 + 0.5 * Math.sin(this.time * 18); g.strokeStyle = '#FFFFFF'; g.lineWidth = 4 + 3 * q; g.beginPath(); g.arc(c.x, c.y, R + 7 + 3 * q, 0, TAU); g.stroke(); }
    }
    if (b.k > 0) {
      const full = c && c.t >= 1, fs = full ? 28 : 24, [w, h] = art.bubbleSize(g, b.big, b.small, fs), room = { x: 6, y: 2, w: l.w - 12, h: l.trayY + l.trayH - 2 };
      if (b.side < 0) b.side = pickSide(w, h, b, room);
      art.drawBubble(g, spotOn(b.side, w, h, b, room), w, h, outBack(clamp(b.k)), b.big, b.small, full ? { fill: this.col.goo, text: '#FFFFFF', sub: '#FFFFFF' } : { fill: INK, text: '#FFFFFF', sub: this.col.light }, fs);
    }
  }

  /** A big pop is charging: take its picture in a spare moment of the hold. */
  prepareShot(p: PopPreview) {
    this.shot = null; clearTimeout(this.shotAsked);
    if (p.group.size < 10 || p.points <= this.shotBest) return;
    const held = this.input.charge;
    this.shotAsked = window.setTimeout(() => { if (!this.dead && this.input.charge === held) this.shot = this.capture(SHOT); }, 50);
  }
  snapshot(size: number): HTMLCanvasElement {
    const ready = this.shot;
    if (this.popping) this.shotBest = this.popping;
    if (!this.popping || !ready || size !== SHOT) return this.capture(size);
    this.shot = null;
    return ready;
  }
  private capture(size: number): HTMLCanvasElement {
    const l = this.l, m = 7, side = l.side + m * 2, x = l.bx - m, y = l.by - m, k = size / side, out = document.createElement('canvas');
    out.width = out.height = Math.round(size);
    const g = out.getContext('2d')!;
    g.setTransform(k, 0, 0, k, -x * k, -y * k);
    const lay = (c: HTMLCanvasElement, s: number) => g.drawImage(c, x * s, (y + l.bleed) * s, side * s, side * s, x, y, side, side);
    if (l.dpr >= k * 0.7) { // what is on screen is sharp enough
      if (this.dirty) this.drawPorcelain();
      lay(this.porcelain, l.dpr);
    } else {
      art.drawBase(g, l.bx, l.by, l.side, this.theme);
      for (const a of this.grid) if (a?.shown) { g.save(); g.translate(...this.home(a.cell)); art.drawTile(g, l.cell, this.theme, a.tile); g.restore(); }
    }
    const gk = l.dpr >= k * 0.7 ? l.dpr * this.quality.scale : Math.min(3, k);
    this.goo.draw({ sim: this.sim, layout: l, scale: gk, time: this.time, slab: null, shift: this.shift });
    lay(this.goo.active.canvas, gk);
    g.save(); g.beginPath(); g.rect(x, y, side, side); g.clip();
    this.drawMarks(g, false); this.faces.draw(g, l.pitch, this.time, this.col.dark, this.col.goo, this.line, false); g.restore();
    this.wake(true);
    return out;
  }
}
