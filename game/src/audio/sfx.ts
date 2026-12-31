/** Every sound effect. Pitches come from the current music key, so the game always plays along. */
import type { BoardCue } from '../contract/api';
import type { CleanerId, CompanionId, GameEvent } from '../contract/types';
import { above, brightRoot, clamp, climb, hz, penta, Slots } from './notes';
import type { Key } from './notes';
import type { Rig } from './rig';
import { Pool, Voice } from './voice';
import type { Path } from './voice';

export type UiSound = 'tap' | 'open' | 'close' | 'buy' | 'deny' | 'reward' | 'unlock' | 'tick' | 'levelup' | 'whoosh';
interface Opt { prio?: number; room?: number; /** ignore repeats within this many seconds */ once?: number }

export const VOICE_CAP = 24;
const MAJOR = [0, 4, 7];

export class Sfx {
  private pool = new Pool(VOICE_CAP);
  private lastAt = new Map<string, number>();
  private slots = new Slots(0.034, 0.14);
  private flip = 0;
  private step = 0;
  private wasReady = false;
  private dip = { to: 1, until: -1 };
  private stretch: { v: Voice; oscs: OscillatorNode[]; g: GainNode; wob: OscillatorNode; until: number } | null = null;

  constructor(private rig: Rig, private key: () => Key, private rand: () => number = Math.random) {}

  /** live voices, for tests */
  voices(t: number) { return this.pool.count(t); }

  private play(name: string, t: number, o: Opt, build: (v: Voice) => void) {
    if (o.once) {
      if (t - (this.lastAt.get(name) ?? -9) < o.once) return;
      this.lastAt.set(name, t);
    }
    const prio = o.prio ?? 1;
    if (!this.pool.room(t, prio)) return;
    const v = new Voice(this.rig, t, prio, o.room ?? 0.2);
    build(v);
    v.seal();
    this.pool.add(v);
  }

  /** Dips the music. A small sound never lifts a deeper dip that is still held. */
  private duck(t: number, to: number, hold: number, back: number) {
    if (t < this.dip.until && to > this.dip.to) return;
    this.dip = { to, until: t + hold };
    for (const d of this.rig.duck) {
      d.gain.cancelScheduledValues(t);
      d.gain.setTargetAtTime(to, t, 0.02);
      d.gain.setTargetAtTime(1, t + hold, back / 3);
    }
  }

  private jit(x: number, by = 0.06) { return x * (1 + (this.rand() * 2 - 1) * by); }
  private deg(d: number) { return hz(penta(this.key(), d)); }
  /** nth note of the key's bright triad, wrapping by octaves, from about G3 */
  private triad(n: number) { return hz(above(brightRoot(this.key()), 55) + MAJOR[((n % 3) + 3) % 3] + 12 * Math.floor(n / 3)); }

  // ---- materials ----

  /** Porcelain. */
  private clink(v: Voice, at: number, f: number, level: number, ring = 0.16) {
    v.tone('sine', at, ring, level, f, 0.001);
    v.tone('sine', at, ring * 0.6, level * 0.5, f * 2.32, 0.001);
    v.tone('sine', at, ring * 0.3, level * 0.3, Math.min(f * 4.25, 13000), 0.001);
    v.noise('highpass', at, 0.012, level * 0.7, 5200, 0.7, 0.001);
  }

  /** Goo being pressed. size 0..1 */
  private squelch(v: Voice, at: number, size: number, level: number) {
    const d = 0.13 + size * 0.2;
    const f = this.jit(260 - size * 110);
    v.noise('bandpass', at, d, level * 1.5, [[0, f * 2], [d * 0.35, f * 6.5], [d, f * 1.6]], 5, 0.012);
    v.tone('triangle', at, d, level * 0.8, [[0, f * 0.8], [d * 0.3, f * 1.5], [d, f * 0.55]], 0.01);
  }

  private bubble(v: Voice, at: number, f: number, level: number, d = 0.07) {
    v.tone('sine', at, d * 1.5, level, [[0, f], [d, f * 1.9]], 0.004);
  }

  /** The pitch-dropping gulp at the heart of every pop. */
  private blorp(v: Voice, at: number, f0: number, f1: number, d: number, level: number, wob = 0) {
    const path: Path = [[0, f0 * 0.7], [d * 0.08, f0], [d * 0.8, f1], [d, f1 * 1.5]];
    const bend: Path = path.map(([x, f]) => [x, f * 3.2] as const);
    const lp = v.filter('lowpass', bend, 6, v.t + at, v.out);
    v.hold('sawtooth', at, d * 0.8, level * 0.32, path, { a: 0.01, r: d * 0.3, to: lp, wob: wob ? [[[0, wob * 0.4], [d, wob]], 0.8] : undefined });
    v.hold('sine', at, d * 0.8, level * 0.7, path, { a: 0.01, r: d * 0.3, vib: wob ? [8, 140] : undefined });
  }

  private thump(v: Voice, at: number, level: number, d: number, f = 52) {
    v.tone('sine', at, d, level, [[0, f * 3.4], [0.05, f * 1.4], [d, f * 0.8]], 0.002);
    // small speakers hear this part
    v.tone('triangle', at, 0.09, level * 0.45, [[0, 420], [0.05, 150]], 0.001);
  }

  private splatter(v: Voice, at: number, d: number, n: number, level: number) {
    v.specks(at, d, n, level * 2.6, 500, 3600, 3, 0.06, this.rand);
  }

  /** Marigold rubber: a stick-slip squeak through two resonances. */
  private squeak(v: Voice, at: number, d: number, level: number, path: Path, grip = 70) {
    const mix = v.rig.ctx.createGain();
    mix.connect(v.filter('peaking', 1900, 2, v.t + at, v.out));
    v.hold('triangle', at, d, level * 0.6, path, { a: 0.012, r: 0.04, wob: [grip, 0.7], vib: [23, 45], to: mix });
    v.hold(v.rig.wave.reed, at, d, level * 0.35, path, { a: 0.012, r: 0.04, wob: [grip, 0.7], to: mix });
  }

  private raspberry(v: Voice, at: number, d: number, level: number, f = 130) {
    const lp = v.filter('lowpass', [[0, 1500], [d, 320]], 3, v.t + at, v.out);
    v.hold('sawtooth', at, d, level * 0.8, [[0, f], [d * 0.3, f * 1.15], [d, f * 0.5]], { a: 0.01, r: 0.05, to: lp, wob: [[[0, 34], [d, 13]], 1] });
    v.noise('bandpass', at, d, level * 0.4, [[0, 900], [d, 260]], 1.5, 0.02);
  }

  /** Toy-band chord hit. */
  private stab(v: Voice, at: number, notes: number[], d: number, level: number) {
    const lp = v.filter('lowpass', [[0, 700], [0.05, 3600], [d, 900]], 1, v.t + at, v.out);
    for (const f of notes) {
      v.hold(v.rig.wave.reed, at, d * 0.7, level / notes.length, [[0, f * 0.97], [0.05, f]], { a: 0.015, r: d * 0.4, to: lp, vib: [5.5, 14] });
      v.tone('sine', at, d * 1.5, (level * 0.7) / notes.length, f * 2);
    }
  }

  private bell(v: Voice, at: number, f: number, level: number, d = 0.5) {
    v.tone('sine', at, d, level, f, 0.002);
    v.tone('sine', at, d * 0.35, level * 0.3, Math.min(f * 2.99, 13000), 0.002);
  }

  private run(v: Voice, at: number, from: number, n: number, gap: number, level: number) {
    for (let i = 0; i < n; i++) this.bell(v, at + i * gap, this.deg(from + i), level, 0.4);
  }

  /** Air. up = rising */
  private woosh(v: Voice, at: number, d: number, level: number, lo: number, hi: number) {
    v.noise('bandpass', at, d, level, [[0, lo], [d, hi]], 1.4, d * 0.45);
  }

  private slide(v: Voice, at: number, d: number, level: number, path: Path) {
    v.hold('triangle', at, d, level, path, { a: 0.03, r: 0.08, vib: [6, 22] });
  }

  // ---- public: every contract sound ----

  cue(c: BoardCue, t: number) {
    switch (c.c) {
      case 'pick':
        this.play('pick', t, { once: 0.05 }, (v) => { this.clink(v, 0, this.jit(1500, 0.03), 0.09, 0.06); this.bubble(v, 0.005, 300, 0.16, 0.05); });
        return;
      case 'hoverCell':
        this.play('hover', t, { prio: 0, once: 0.045, room: 0.05 }, (v) => {
          if (c.links) this.bubble(v, 0, this.deg(clamp(c.links, 1, 9)), 0.09 + Math.min(0.06, c.links * 0.012), 0.045);
          else v.tone('sine', 0, 0.03, 0.05, 900, 0.002);
        });
        return;
      case 'drop':
        this.play('drop', t, { room: 0.1 }, (v) => this.woosh(v, 0, 0.1, 0.34, 1800, 500));
        return;
      case 'cancel':
        this.play('cancel', t, {}, (v) => { this.woosh(v, 0, 0.12, 0.14, 500, 1500); v.tone('sine', 0.05, 0.12, 0.16, [[0, 420], [0.1, 250]], 0.006); });
        return;
      case 'rotate':
        this.rotate(t);
        return;
      case 'pip':
        this.pip(c.i, c.of, c.zing, t);
        return;
      case 'popCharge':
        this.charge(clamp(c.t, 0, 1), t);
        return;
      case 'popCancel':
        this.release(t);
        this.play('popCancel', t, { prio: 2 }, (v) => this.raspberry(v, 0, 0.42, 0.42));
        return;
      case 'burst':
        this.burst(c.tier, t);
        return;
      case 'poke': {
        const s = clamp(c.size / 30, 0, 1);
        this.play('poke', t, { once: 0.06 }, (v) => {
          const f = this.deg(6 - Math.round(s * 6));
          v.hold('sine', 0, 0.12 + s * 0.12, 0.18, [[0, f * 0.8], [0.05, f * 1.25], [0.16 + s * 0.1, f]], { r: 0.12, wob: [11, 0.7] });
          this.squelch(v, 0, s, 0.12);
        });
        return;
      }
      default: { const never: never = c; return never; }
    }
  }

  event(ev: GameEvent, t: number) {
    switch (ev.e) {
      case 'rotateHand': this.rotate(t); return;
      case 'place':
        this.step = 0;
        this.play('place', t, { prio: 2 }, (v) => { this.clink(v, 0, this.deg(10) * 1.5, 0.2); this.squelch(v, 0.018, 0.25, 0.34); v.tone('triangle', 0, 0.06, 0.28, [[0, 330], [0.05, 140]], 0.001); });
        return;
      case 'activate':
        this.play('activate', t, { prio: 0, once: 0.03 }, (v) => this.clink(v, 0, this.deg(clamp(8 + ev.step, 8, 16)), 0.12, 0.09));
        return;
      case 'score': {
        this.step = clamp(ev.step, 0, 4);
        const s = clamp(ev.group.size / 30, 0, 1);
        this.play('score', t, { prio: 1, once: 0.04 }, (v) => {
          const f = this.triad(ev.step % 3) / 2;
          v.tone('triangle', 0, 0.18 + s * 0.2, 0.2 + s * 0.12, [[0, f * 1.5], [0.05, f]], 0.004);
          this.squelch(v, 0, s, 0.13 + s * 0.12);
        });
        return;
      }
      case 'lit':
        this.play('lit', t, { prio: 1, once: 0.05 }, (v) => {
          v.noise('highpass', 0, 0.5, 0.13, [[0, 3000], [0.4, 7000]], 1.5, 0.06);
          v.specks(0.04, 0.4, 9, 0.2, 3000, 8000, 3, 0.012, this.rand);
          v.tone('triangle', 0, 0.08, 0.2, [[0, 700], [0.07, 1400]], 0.003);
        });
        return;
      case 'blow':
        this.duck(t, 0.5, 0.15, 0.5);
        this.play('blow', t, { prio: 3, room: 0.4, once: 0.04 }, (v) => {
          this.thump(v, 0, 0.55, 0.4, 58);
          v.noise('lowpass', 0, 0.4, 0.5, [[0, 5000], [0.3, 300]], 0.8, 0.002);
          this.shatter(v, 0.03, 6, 0.1);
        });
        return;
      case 'pipSet': this.pipSet(ev.why, t); return;
      case 'pipsGone':
        if (ev.why === 'sponge') this.play('soak', t, { prio: 2 }, (v) => this.soak(v, 0.4));
        else this.play('gone', t, { once: 0.05 }, (v) => v.tone('sine', 0, 0.12, 0.24, [[0, 520], [0.1, 190]], 0.004));
        return;
      case 'spin':
        this.play('spin', t, { once: 0.04 }, (v) => {
          for (let i = 0; i < 4; i++) this.clink(v, i * 0.034, this.deg(ev.cw ? 9 + i : 12 - i) * 1.5, 0.08, 0.05);
          v.noise('bandpass', 0, 0.16, 0.14, ev.cw ? [[0, 900], [0.14, 2400]] : [[0, 2400], [0.14, 900]], 3, 0.03);
        });
        return;
      case 'move':
        this.play('move', t, { once: 0.04, prio: 2 }, (v) => {
          if (ev.why === 'slurp') {
            v.hold('sine', 0, 0.16, 0.18, [[0, 180], [0.17, 720]], { r: 0.03 });
            v.noise('bandpass', 0, 0.2, 0.3, [[0, 400], [0.18, 2600]], 4, 0.1);
            this.clink(v, 0.18, this.deg(9) * 1.5, 0.13, 0.08);
          } else {
            v.noise('bandpass', 0, 0.2, 0.32, [[0, 1500], [0.18, 800]], 2.2, 0.03);
            this.clink(v, 0.15, this.deg(7) * 1.5, 0.15, 0.1);
            v.tone('triangle', 0.15, 0.07, 0.3, [[0, 260], [0.06, 110]], 0.002);
            if (ev.moves.some((m) => !m.to)) v.tone('sine', 0.18, 0.4, 0.16, [[0, 1100], [0.38, 260]], 0.02);
          }
        });
        return;
      case 'swap':
        this.play('swap', t, { prio: 2 }, (v) => {
          this.woosh(v, 0, 0.16, 0.16, 600, 2200);
          this.woosh(v, 0.07, 0.16, 0.16, 2200, 600);
          this.clink(v, 0.18, this.deg(8) * 1.5, 0.14, 0.1);
          this.clink(v, 0.23, this.deg(11) * 1.5, 0.14, 0.1);
        });
        return;
      case 'tileAdd':
        this.play('tileAdd', t, { once: 0.035, prio: ev.why === 'setup' ? 0 : 1 }, (v) => {
          if (ev.why === 'setup') { this.clink(v, 0, this.deg(7 + (this.flip++ % 6)) * 1.5, 0.11, 0.08); return; }
          if (ev.why === 'regrowth') this.bubble(v, 0, 240, 0.24, 0.09);
          else this.flutter(v, 0, 0.18, 0.12);
          this.clink(v, 0.09, this.deg(9) * 1.5, 0.14, 0.11);
        });
        return;
      case 'tileGone':
        this.play('tileGone', t, { prio: 1, once: 0.05 }, (v) => {
          if (ev.why === 'pop') this.shatter(v, 0.04, Math.min(7, 2 + ev.cells.length), 0.07);
          else if (ev.why === 'gulp') { v.hold('sine', 0, 0.09, 0.26, [[0, 420], [0.1, 130]], { r: 0.03 }); this.blorp(v, 0.13, 160, 90, 0.16, 0.28); }
          else { this.woosh(v, 0, 0.2, 0.22, 2600, 700); v.tone('sine', 0.05, 0.35, 0.14, [[0, 1000], [0.33, 250]], 0.02); }
        });
        return;
      case 'pop':
        // the inhale; the burst cue lands on the splash frame
        if (ev.tier > 0) this.play('inhale', t, { prio: 2, room: 0.1 }, (v) => {
          const d = 0.1 + clamp(ev.tier, 1, 4) * 0.05;
          v.noise('bandpass', 0, 0.04, 0.4, [[0, 300], [d, 2200]], 2, d);
        });
        return;
      case 'refund':
        this.play('refund', t, { prio: 2, once: 0.05 }, (v) => { this.bell(v, 0.02, this.triad(3), 0.18); this.bell(v, 0.11, this.triad(5), 0.2, 0.6); this.bubble(v, 0, 330, 0.18); });
        return;
      case 'slick':
        this.play('slick', t, { prio: 2, once: 0.05 }, (v) => { [1, 3, 5].forEach((n, i) => this.bell(v, 0.02 + i * 0.06, this.triad(n), 0.17, 0.5)); this.bubble(v, 0, 240, 0.2); });
        return;
      case 'crumbs':
        this.play('crumbs', t, { prio: 1, once: 0.05, room: 0.1 }, (v) => {
          const n = clamp(ev.amount, 1, 6);
          v.specks(0, 0.05 + n * 0.02, 3 + n * 2, 0.6, 1200, 4500, 2, 0.016, this.rand);
          for (let i = 0; i < Math.min(n, 4); i++) this.clink(v, 0.03 + i * 0.05, this.deg(10 + i), 0.1, 0.12);
        });
        return;
      case 'charge':
        if (ev.ready && !this.wasReady) this.play('ready', t, { prio: 2, room: 0.3 }, (v) => { this.coo(v, 0, [[0, 520], [0.08, 760], [0.2, 1040]], 0.22, 0.26); this.run(v, 0.1, 10, 3, 0.06, 0.08); });
        else if (!ev.ready) this.play('charge', t, { prio: 0, once: 0.12, room: 0.05 }, (v) => this.bubble(v, 0, 420 + 500 * clamp(ev.charge / (ev.need || 1), 0, 1), 0.05, 0.04));
        this.wasReady = ev.ready;
        return;
      case 'ability': this.ability(ev.companion, t); return;
      case 'mutation':
        this.play('mutation', t, { prio: 1, once: 0.09 }, (v) => {
          for (let i = 0; i < 3; i++) { v.tone('sine', i * 0.045, 0.16, 0.14, this.triad(4 + i), 0.002); v.tone('triangle', i * 0.045, 0.05, 0.06, this.triad(4 + i) * 4, 0.001); }
        });
        return;
      case 'slipped':
        this.duck(t, 0.4, 0.5, 0.6);
        this.play('slipped', t, { prio: 3, room: 0.3 }, (v) => {
          this.slide(v, 0, 0.55, 0.26, [[0, 700], [0.1, 1250], [0.55, 240]]);
          this.squelch(v, 0.6, 0.9, 0.5);
          this.thump(v, 0.6, 0.4, 0.25);
          this.squeak(v, 0.72, 0.1, 0.16, [[0, 800], [0.1, 1150]]);
        });
        return;
      case 'draw':
        this.play('draw', t, { prio: 1, once: 0.05 }, (v) => {
          for (let i = 0; i < Math.min(ev.tiles.length, 5); i++) this.clink(v, i * 0.07, this.deg(6 + i * 2) * 1.5, 0.13, 0.08);
          v.noise('bandpass', 0, 0.12, 0.09, [[0, 1400], [0.1, 2600]], 2, 0.03);
        });
        return;
      case 'handGone':
        if (ev.why === 'hoover') { this.act('hoover', t); return; }
        this.play('toss', t, { prio: 1 }, (v) => {
          this.woosh(v, 0, 0.24, 0.26, 700, 3000);
          for (let i = 0; i < clamp(ev.uids.length, 1, 5); i++) this.clink(v, 0.05 + i * 0.045, this.deg(ev.why === 'toss' ? 11 - i * 2 : 6 + i * 2) * 1.5, 0.09, 0.06);
        });
        return;
      case 'cleanerAct':
        this.duck(t, 0.6, 0.35, 0.6);
        if (ev.id === 'inspector') this.act('inspector', t);
        if (ev.intent.power !== 'inspector') this.act(ev.intent.power, t + (ev.id === 'inspector' ? 0.42 : 0));
        return;
      case 'cleanerIntent':
        if (ev.intent) this.play('intent', t, { prio: 1, once: 0.2 }, (v) => { this.squeak(v, 0, 0.07, 0.15, [[0, 520], [0.07, 610]], 55); this.squeak(v, 0.13, 0.1, 0.17, [[0, 610], [0.1, 430]], 55); });
        return;
      case 'cleanerHurt':
        this.play('hurt', t, { prio: 1, once: 0.16 }, (v) => {
          const f = 620 + 700 * clamp(ev.score / (ev.target || 1), 0, 1);
          this.squeak(v, 0, 0.1, 0.2, [[0, f], [0.03, f * 1.5], [0.11, f * 0.9]], 90);
        });
        return;
      case 'foam':
        this.play('foam', t, { prio: 1, once: 0.05 }, (v) => {
          if (ev.on) { v.noise('highpass', 0, 0.35, 0.2, [[0, 2500], [0.3, 6000]], 0.8, 0.03); v.specks(0.08, 0.4, 14, 0.14, 2000, 6000, 6, 0.014, this.rand); }
          else v.specks(0, 0.35, 10, 1.1, 900, 3800, 6, 0.03, this.rand);
        });
        return;
      case 'bonus':
        if (ev.goal.done) this.play('bonus', t, { prio: 3, room: 0.35 }, (v) => { this.run(v, 0, 5, 4, 0.07, 0.15); this.bell(v, 0.3, this.triad(7), 0.18, 0.7); });
        else if (ev.goal.have > 0) this.play('bonusTick', t, { prio: 0, once: 0.1 }, (v) => this.bell(v, 0, this.deg(clamp(6 + ev.goal.have, 6, 14)), 0.09, 0.2));
        return;
      case 'cleared':
        this.release(t);
        this.duck(t, 0.18, 1.3, 1.6);
        this.play('cleared', t, { prio: 4, room: 0.4 }, (v) => {
          const r = this.triad(0);
          [0, 1, 2].forEach((n, i) => this.stab(v, i * 0.13, [this.triad(n), this.triad(n + 1)], 0.12, 0.36));
          this.stab(v, 0.42, [r, this.triad(1), this.triad(2), this.triad(3)], 0.7, 0.62);
          this.thump(v, 0.42, 0.42, 0.4);
          this.run(v, 0.5, 8, 7, 0.06, 0.09);
          if (ev.flooded) {
            this.blorp(v, 0.42, 500, 70, 0.8, 0.4, 16);
            this.splatter(v, 0.5, 0.9, 16, 0.35);
            this.slide(v, 1.0, 0.45, 0.16, [[0, r * 2], [0.42, r * 8]]);
          }
        });
        return;
      case 'failed':
        this.release(t);
        this.duck(t, 0.2, 1.6, 1.5);
        this.play('failed', t, { prio: 4, room: 0.4 }, (v) => {
          [2, 1.89, 1.78].forEach((k, i) => this.stab(v, i * 0.27, [this.triad(0) * k * 0.75], 0.24, 0.34));
          const f = this.triad(0) * 1.26;
          this.slide(v, 0.81, 0.6, 0.24, [[0, f], [0.25, f * 0.98], [0.6, f * 0.5]]);
          // down the plughole
          for (let i = 0; i < 6; i++) this.blorp(v, 1.3 + i * 0.11, 210 + i * 22, 100 + i * 14, 0.09, 0.26 - i * 0.03);
        });
        return;
      case 'revived':
        this.duck(t, 0.4, 0.6, 0.8);
        this.play('revived', t, { prio: 3, room: 0.35 }, (v) => {
          for (let i = 0; i < 7; i++) this.bubble(v, i * 0.06, 200 + i * 60, 0.2);
          this.run(v, 0.2, 5, 6, 0.06, 0.12);
          this.stab(v, 0.58, [this.triad(3), this.triad(4), this.triad(5)], 0.4, 0.36);
        });
        return;
      case 'phase':
        if (ev.phase.t === 'won' || (ev.phase.t === 'over' && ev.phase.won)) this.victory(t);
        else if (ev.phase.t !== 'over' && ev.phase.t !== 'stage') this.ui('whoosh', t);
        return;
      case 'counts': return; // bookkeeping, deliberately silent
      default: { const never: never = ev; return never; }
    }
  }

  ui(s: UiSound, t: number) {
    switch (s) {
      case 'tap':
        this.play('tap', t, { once: 0.04, room: 0.08 }, (v) => { this.bubble(v, 0, 380, 0.24, 0.045); this.clink(v, 0, 1900, 0.05, 0.04); });
        return;
      case 'tick':
        this.play('tick', t, { prio: 0, once: 0.025, room: 0.05 }, (v) => v.tone('triangle', 0, 0.04, 0.2, this.jit(1700, 0.02), 0.001));
        return;
      case 'open':
        this.play('open', t, { once: 0.08 }, (v) => { this.woosh(v, 0, 0.18, 0.14, 500, 2200); v.hold('sine', 0, 0.12, 0.2, [[0, 240], [0.14, 560]], { r: 0.06 }); });
        return;
      case 'close':
        this.play('close', t, { once: 0.08 }, (v) => { this.woosh(v, 0, 0.16, 0.13, 2000, 450); v.hold('sine', 0, 0.1, 0.2, [[0, 520], [0.12, 220]], { r: 0.05 }); });
        return;
      case 'whoosh':
        this.play('whoosh', t, { once: 0.1 }, (v) => this.woosh(v, 0, 0.34, 0.6, 300, 2600));
        return;
      case 'buy':
        this.play('buy', t, { prio: 2, room: 0.3 }, (v) => {
          this.squelch(v, 0, 0.4, 0.34);
          this.clink(v, 0.06, this.triad(6), 0.16, 0.2);
          this.clink(v, 0.14, this.triad(8), 0.2, 0.4);
          v.specks(0.05, 0.12, 6, 0.18, 2500, 6000, 3, 0.014, this.rand);
        });
        return;
      case 'deny':
        this.play('deny', t, { prio: 2, once: 0.12 }, (v) => { this.squeak(v, 0, 0.08, 0.26, [[0, 300], [0.08, 270]], 48); this.squeak(v, 0.13, 0.13, 0.28, [[0, 250], [0.13, 190]], 48); });
        return;
      case 'reward':
        this.duck(t, 0.5, 0.5, 0.8);
        this.play('reward', t, { prio: 3, room: 0.4 }, (v) => { this.bubble(v, 0, 260, 0.26, 0.1); this.run(v, 0.05, 5, 6, 0.055, 0.14); this.stab(v, 0.4, [this.triad(3), this.triad(4), this.triad(5)], 0.35, 0.3); });
        return;
      case 'unlock':
        this.duck(t, 0.3, 0.9, 1);
        this.play('unlock', t, { prio: 3, room: 0.45 }, (v) => {
          this.woosh(v, 0, 0.45, 0.2, 300, 5000);
          v.hold('triangle', 0, 0.42, 0.16, [[0, this.triad(0)], [0.44, this.triad(3)]], { a: 0.2, r: 0.04, wob: [[[0, 7], [0.44, 24]], 0.7] });
          this.blorp(v, 0.46, 420, 130, 0.22, 0.4);
          this.stab(v, 0.48, [this.triad(1), this.triad(2), this.triad(3), this.triad(4)], 0.5, 0.46);
          this.run(v, 0.56, 10, 5, 0.06, 0.1);
        });
        return;
      case 'levelup':
        this.duck(t, 0.25, 1.1, 1.2);
        this.play('levelup', t, { prio: 3, room: 0.45 }, (v) => {
          [0, 1, 2, 3].forEach((n, i) => this.stab(v, i * 0.11, [this.triad(n + 1)], 0.1, 0.3));
          this.stab(v, 0.5, [this.triad(2), this.triad(3), this.triad(4), this.triad(5)], 0.6, 0.55);
          this.thump(v, 0.5, 0.35, 0.3);
          this.splatter(v, 0.5, 0.3, 7, 0.2);
          this.run(v, 0.56, 9, 6, 0.055, 0.09);
        });
        return;
      default: { const never: never = s; return never; }
    }
  }

  // ---- details ----

  private rotate(t: number) {
    this.play('rotate', t, { once: 0.07, room: 0.12 }, (v) => {
      this.clink(v, 0, this.deg((this.flip++ & 1) ? 12 : 10), 0.2, 0.08);
      v.noise('bandpass', 0, 0.04, 0.12, 2600, 2, 0.004);
    });
  }

  private pip(i: number, of: number, zing: boolean, t: number) {
    const at = this.slots.take(t);
    if (at === null && !zing) return;
    const when = at ?? t;
    const d = climb(i, of) + this.step;
    this.play('pip', when, { prio: zing ? 2 : 0, room: 0.15 }, (v) => {
      const f = this.deg(d);
      v.tone('sine', 0, 0.2, 0.2, [[0, f * 0.8], [0.018, f]], 0.003);
      v.tone('sine', 0, 0.05, 0.07, Math.min(f * 3.93, 12000), 0.001);
      if (zing) {
        this.bell(v, 0.035, this.deg(d + 3), 0.16, 0.5);
        this.bell(v, 0.08, this.deg(d + 5), 0.16, 0.7);
        v.noise('highpass', 0.03, 0.18, 0.05, 8500, 0.7, 0.03);
      }
    });
    if (i === of - 1 && of >= 8) this.play('cap', when + 0.05, { prio: 1, room: 0.3 }, (v) => { this.bell(v, 0, this.triad(6), 0.12); this.bell(v, 0, this.triad(7), 0.1); });
  }

  /** Rubber stretching towards a pop. Lapses by itself if the updates stop. */
  private charge(x: number, t: number) {
    let s = this.stretch;
    if (s && t > s.until) this.stretch = s = null;
    const f = (k: number) => this.triad(0) * 0.75 * 2 ** (k * 2);
    if (!s) {
      if (!this.pool.room(t, 3)) return;
      const v = new Voice(this.rig, t, 3, 0.15);
      const g = v.amp();
      const trem = this.rig.ctx.createGain();
      trem.gain.value = 0.65;
      trem.connect(g);
      const depth = this.rig.ctx.createGain();
      depth.gain.value = 0.35;
      depth.connect(trem.gain);
      const far = t + 0.6;
      const wob = v.osc('sine', 12, t, far, depth);
      const oscs = [v.osc('triangle', f(x), t, far, trem), v.osc(this.rig.wave.reed, f(x) * 1.006, t, far, v.filter('bandpass', 1400, 1.6, t, trem))];
      v.seal();
      this.pool.add(v);
      this.stretch = s = { v, oscs, g, wob, until: far };
    }
    s.oscs.forEach((o, i) => o.frequency.setTargetAtTime(f(x) * (i ? 1.006 : 1), t, 0.03));
    s.wob.frequency.setTargetAtTime(12 + 40 * x * x, t, 0.03);
    s.g.gain.cancelScheduledValues(t);
    s.g.gain.setTargetAtTime(0.1 + 0.2 * x, t, 0.03);
    s.g.gain.setTargetAtTime(0, t + 0.3, 0.05);
    s.until = s.v.end = t + 0.6;
    for (const o of [...s.oscs, s.wob]) o.stop(s.until);
  }

  private release(t: number) {
    const s = this.stretch;
    if (!s) return;
    this.stretch = null;
    if (t < s.until) s.v.steal(t);
  }

  /** tier 0 PLOP .. 4 OOZEMAGEDDON, as in the engine */
  private burst(tierIn: number, t: number) {
    const tier = clamp(Math.round(tierIn), 0, 4);
    this.release(t);
    this.step = 0;
    if (tier) this.duck(t, [1, 0.7, 0.45, 0.28, 0.12][tier], [0, 0.1, 0.3, 0.7, 1.7][tier], 0.65 + tier * 0.25);
    const T = (n: number) => this.triad(n);
    this.play('burst', t, { prio: 4, room: 0.19 + tier * 0.09 }, (v) => {
      if (tier === 0) {
        this.blorp(v, 0, 520, 210, 0.13, 0.26);
        this.splatter(v, 0.03, 0.09, 3, 0.4);
        return;
      }
      if (tier === 1) {
        this.blorp(v, 0, 560, 130, 0.22, 0.38);
        v.noise('lowpass', 0, 0.16, 0.5, [[0, 4200], [0.14, 400]], 1, 0.002);
        this.splatter(v, 0.05, 0.2, 6, 0.45);
        this.bubble(v, 0.25, 420, 0.2);
        return;
      }
      if (tier === 2) {
        this.thump(v, 0, 0.6, 0.35);
        this.blorp(v, 0, 640, 95, 0.36, 0.5);
        v.noise('lowpass', 0, 0.28, 0.5, [[0, 5200], [0.25, 350]], 1, 0.002);
        this.splatter(v, 0.07, 0.38, 10, 0.5);
        this.stab(v, 0.16, [T(1), T(2), T(3)], 0.22, 0.34);
        return;
      }
      if (tier === 3) {
        this.thump(v, 0, 0.75, 0.55, 46);
        this.blorp(v, 0, 760, 62, 0.6, 0.72, 22);
        v.noise('lowpass', 0, 0.45, 0.55, [[0, 6500], [0.4, 280]], 1, 0.002);
        this.splatter(v, 0.08, 0.7, 16, 0.5);
        this.shatter(v, 0.12, 6, 0.06);
        this.stab(v, 0.18, [T(1), T(2)], 0.1, 0.34);
        this.stab(v, 0.32, [T(2), T(3), T(4)], 0.45, 0.5);
        return;
      }
      this.thump(v, 0, 0.85, 0.8, 42);
      this.thump(v, 0.3, 0.6, 0.6, 48);
      this.blorp(v, 0, 980, 44, 1.25, 0.95, 30);
      v.noise('lowpass', 0, 0.8, 0.6, [[0, 8000], [0.7, 240]], 1, 0.002);
      this.splatter(v, 0.1, 1.5, 28, 0.5);
      this.shatter(v, 0.15, 9, 0.06);
      this.stab(v, 0.3, [T(0), T(1), T(2)], 0.12, 0.4);
      this.stab(v, 0.46, [T(1), T(2), T(3)], 0.12, 0.42);
      this.stab(v, 0.62, [T(2), T(3), T(4), T(5)], 0.95, 0.66);
      this.slide(v, 0.75, 0.6, 0.14, [[0, T(3)], [0.55, T(9)]]);
      this.run(v, 0.8, 8, 10, 0.06, 0.09);
      this.raspberry(v, 1.75, 0.3, 0.3, 110);
      this.bubble(v, 2.2, 360, 0.22);
    });
  }

  private shatter(v: Voice, at: number, n: number, level: number) {
    for (let i = 0; i < n; i++) {
      const f = 1800 * 2 ** (this.rand() * 1.5);
      v.tone('sine', at + i * 0.028 + this.rand() * 0.02, 0.12, level, f, 0.001);
    }
    v.specks(at, 0.1 + n * 0.03, n + 3, level * 2.2, 3500, 9000, 3, 0.02, this.rand);
  }

  private flutter(v: Voice, at: number, d: number, level: number) {
    v.specks(at, d, Math.round(d * 34), level * 4, 1400, 2400, 1.6, 0.03, this.rand);
  }

  private soak(v: Voice, level: number) {
    v.noise('bandpass', 0, 0.45, level * 1.4, [[0, 1800], [0.15, 500], [0.42, 1500]], 5, 0.12);
    v.hold('sine', 0, 0.36, level * 0.5, [[0, 240], [0.2, 130], [0.38, 300]], { a: 0.06, wob: [17, 0.8] });
    v.specks(0.3, 0.2, 5, level * 0.8, 500, 1500, 6, 0.03, this.rand);
  }

  private pipSet(why: Extract<GameEvent, { e: 'pipSet' }>['why'], t: number) {
    if (why === 'crumbEaten') {
      this.play('crunch', t, { once: 0.05, room: 0.05 }, (v) => v.specks(0, 0.11, 7, 1, 900, 3800, 1.6, 0.024, this.rand));
      return;
    }
    this.play(`set-${why}`, t, { once: 0.04 }, (v) => {
      if (why === 'spill') { this.bubble(v, 0, this.jit(300, 0.15), 0.26, 0.08); this.bubble(v, 0.07, this.jit(480, 0.1), 0.14, 0.05); }
      else if (why === 'splitter') { this.squelch(v, 0, 0, 0.3); v.tone('sine', 0.01, 0.09, 0.2, [[0, 620], [0.08, 280]]); }
      else { this.squelch(v, 0, 0.1, 0.2); this.bell(v, 0.03, this.triad(5), 0.13, 0.35); this.bell(v, 0.08, this.triad(7), 0.11, 0.45); }
    });
  }

  /** An Oozling's little voice: two formants over a buzzy hum. */
  private coo(v: Voice, at: number, path: readonly (readonly [number, number])[], d: number, level: number) {
    const t = v.t + at;
    const mouth = v.rig.ctx.createGain();
    mouth.connect(v.filter('bandpass', [[0, 700], [d * 0.5, 1300], [d, 800]], 1.2, t, v.out));
    v.hold(v.rig.wave.reed, at, d, level * 1.5, path, { a: 0.02, r: 0.06, vib: [9, 30], to: mouth });
    v.hold('sine', at, d, level * 0.6, path, { a: 0.02, r: 0.06, vib: [9, 30] });
  }

  private ability(id: CompanionId, t: number) {
    this.duck(t, 0.6, 0.3, 0.5);
    this.play('ability', t, { prio: 3, room: 0.3 }, (v) => {
      const w = 0.2; // the voice answers first, then the power
      switch (id) {
        case 'blip': this.coo(v, 0, [[0, 620], [0.14, 880]], 0.14, 0.24); this.bubble(v, w, 300, 0.3, 0.1); return;
        case 'gulp': this.coo(v, 0, [[0, 240], [0.16, 190]], 0.16, 0.34); v.hold('sine', w, 0.09, 0.26, [[0, 460], [0.1, 120]], { r: 0.03 }); this.raspberry(v, w + 0.2, 0.16, 0.24, 90); return;
        case 'twirl': this.coo(v, 0, [[0, 500], [0.06, 760], [0.12, 500], [0.18, 760]], 0.18, 0.22); this.slide(v, w, 0.26, 0.16, [[0, 500], [0.13, 1100], [0.28, 700]]); return;
        case 'mimi': this.coo(v, 0, [[0, 700], [0.09, 930]], 0.09, 0.24); this.coo(v, 0.16, [[0, 700], [0.09, 930]], 0.09, 0.17); this.clink(v, 0.32, this.deg(10) * 1.5, 0.14); return;
        case 'sparky':
          this.coo(v, 0, [[0, 900], [0.1, 1300]], 0.1, 0.2);
          v.hold('sawtooth', w - 0.05, 0.14, 0.13, [[0, 2400], [0.14, 300]], { wob: [61, 1] });
          this.run(v, w + 0.05, 10, 4, 0.04, 0.13);
          return;
        case 'shuv': this.coo(v, 0, [[0, 300], [0.15, 420]], 0.15, 0.32); this.thump(v, w, 0.45, 0.2, 70); return;
        case 'peep': this.coo(v, 0, [[0, 1000], [0.05, 1250]], 0.05, 0.22); this.coo(v, 0.12, [[0, 800], [0.05, 1000]], 0.05, 0.22); this.woosh(v, w, 0.18, 0.16, 700, 2200); return;
        case 'boomer': this.coo(v, 0, [[0, 210], [0.12, 330], [0.2, 260]], 0.2, 0.36); this.blorp(v, w + 0.04, 200, 420, 0.3, 0.36, 20); return;
        case 'freckle': this.coo(v, 0, [[0, 450], [0.18, 700]], 0.18, 0.26); for (let i = 0; i < 9; i++) this.bubble(v, w + i * 0.035, 230 + i * 45, 0.2, 0.06); return;
        case 'slick': this.coo(v, 0, [[0, 540], [0.1, 480], [0.22, 860]], 0.22, 0.24); this.stab(v, w + 0.05, [this.triad(2), this.triad(3), this.triad(4)], 0.22, 0.32); return;
        case 'nib': this.coo(v, 0, [[0, 760], [0.05, 620], [0.1, 800]], 0.1, 0.24); v.specks(0.12, 0.2, 9, 0.45, 1200, 3600, 2.5, 0.02, this.rand); return;
        case 'dot': this.coo(v, 0, [[0, 660], [0.2, 560]], 0.2, 0.24); for (let i = 0; i < 5; i++) this.bell(v, w + i * 0.04, this.deg(16 - i), 0.09, 0.6); v.noise('highpass', w, 0.5, 0.07, 7000, 1, 0.1); return;
        default: { const never: never = id; return never; }
      }
    });
  }

  /** Each cleaner's signature. */
  private act(id: CleanerId, t: number) {
    this.play(`act-${id}`, t, { prio: 3, room: 0.3, once: 0.2 }, (v) => {
      switch (id) {
        case 'squeegee':
          this.squeak(v, 0, 0.24, 0.34, [[0, 900], [0.1, 1500], [0.24, 1250]], 85);
          this.squeak(v, 0.28, 0.16, 0.3, [[0, 1300], [0.16, 1950]], 110);
          v.noise('bandpass', 0, 0.45, 0.16, [[0, 1400], [0.4, 3000]], 1.5, 0.1);
          return;
        case 'sponge': this.soak(v, 0.5); return;
        case 'spritz':
          for (const at of [0, 0.17]) { v.noise('highpass', at, 0.15, 0.42, [[0, 2600], [0.12, 5200]], 0.9, 0.012); v.tone('triangle', at, 0.03, 0.16, 900, 0.001); }
          return;
        case 'tumbles':
          v.hold(v.rig.wave.reed, 0, 0.62, 0.3, [[0, 60], [0.3, 92], [0.62, 70]], { a: 0.06, r: 0.1, wob: [9, 0.8] });
          for (let i = 0; i < 5; i++) { this.thump(v, i * 0.125, 0.24, 0.1, 80); this.clink(v, i * 0.125 + 0.04, this.jit(1300, 0.2), 0.05, 0.05); }
          return;
        case 'feather': this.flutter(v, 0, 0.42, 0.14); this.slide(v, 0.05, 0.3, 0.08, [[0, 1500], [0.15, 1900], [0.32, 1300]]); return;
        case 'hoover':
          v.hold('sawtooth', 0, 0.5, 0.13, [[0, 90], [0.2, 330], [0.42, 420], [0.52, 160]], { a: 0.08, r: 0.12, wob: [47, 0.5] });
          v.noise('bandpass', 0, 0.55, 0.5, [[0, 500], [0.3, 1900], [0.5, 900]], 1.6, 0.25);
          v.tone('sine', 0.44, 0.1, 0.34, [[0, 300], [0.07, 900]], 0.003);
          return;
        case 'plunger':
          this.blorp(v, 0, 130, 230, 0.16, 0.34);
          this.blorp(v, 0.2, 300, 85, 0.3, 0.4, 14);
          v.tone('sine', 0.5, 0.1, 0.36, [[0, 260], [0.06, 820]], 0.002);
          return;
        case 'inspector': {
          const r = hz(above(this.key().root, 48));
          this.stab(v, 0, [r, r * 1.189, r * 1.414], 0.1, 0.42);
          this.stab(v, 0.17, [r * 1.06, r * 1.26, r * 1.498], 0.34, 0.5);
          this.thump(v, 0.17, 0.35, 0.3);
          return;
        }
        default: { const never: never = id; return never; }
      }
    });
  }

  private victory(t: number) {
    this.duck(t, 0.1, 2.6, 2);
    this.play('victory', t, { prio: 4, room: 0.5, once: 3 }, (v) => {
      const T = (n: number) => this.triad(n);
      [[2, 0], [2, 0.14], [2, 0.28], [3, 0.42], [1, 0.7], [2, 0.98]].forEach(([n, at]) => this.stab(v, at, [T(n), T(n + 1)], 0.13, 0.4));
      this.stab(v, 1.26, [T(2), T(3), T(4), T(5)], 1.1, 0.68);
      for (const at of [0, 0.42, 0.7, 0.98, 1.26]) this.thump(v, at, 0.36, 0.25);
      this.blorp(v, 1.26, 600, 60, 0.9, 0.36, 18);
      this.splatter(v, 1.3, 1, 18, 0.35);
      this.run(v, 1.4, 7, 12, 0.07, 0.09);
    });
  }
}
