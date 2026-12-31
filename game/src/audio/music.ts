/** Plays Scores on a Rig: layers by intensity, beat-aligned crossfades. */
import { clamp } from './notes';
import type { Key } from './notes';
import { BAND, UNPITCHED } from './instruments';
import type { Rig } from './rig';
import { compile, Sequencer } from './sequencer';
import type { Score, Timed } from './sequencer';
import { songFor } from './songs';
import type { Inst, Layer, Track } from './songs';

const LOOKAHEAD = 0.25;
/** intensity at which each layer starts and finishes fading in */
const FADE: readonly (readonly [number, number])[] = [[-1, 0], [0.1, 0.35], [0.35, 0.65], [0.65, 0.95]];

export function layerGain(layer: number, x: number): number {
  const [a, b] = FADE[layer];
  const k = clamp((x - a) / (b - a), 0, 1);
  return k * k * (3 - 2 * k);
}

const scores = new Map<string, Score>();
function scoreFor(track: Track, world: number): Score {
  const song = songFor(track, world);
  let s = scores.get(song.id);
  if (!s) scores.set(song.id, (s = compile(song)));
  return s;
}

interface Channel { input: AudioNode; layer: Layer; fade: GainNode }

/** One playing tune. */
class Deck {
  readonly seq: Sequencer;
  /** when a fading deck may be thrown away */
  dead = Infinity;
  private bus: GainNode[];
  private want: number[] = [];
  private chans = new Map<string, Channel>();
  private lfos: OscillatorNode[] = [];
  private queue: Timed[] = [];

  constructor(private rig: Rig, readonly score: Score, start: number, x: number) {
    this.seq = new Sequencer(score, start);
    this.bus = [rig.music.dry, rig.music.wet].map((to) => {
      const g = rig.ctx.createGain();
      g.gain.value = score.gain;
      g.connect(to);
      return g;
    });
    this.want = this.levels(x);
  }

  private levels(x: number) {
    return FADE.map((_, i) => layerGain(i, Math.max(x, this.score.floor)));
  }

  setIntensity(x: number, t: number) {
    const next = this.levels(x);
    for (const c of this.chans.values()) if (next[c.layer] !== this.want[c.layer]) c.fade.gain.setTargetAtTime(next[c.layer], t, 0.5);
    this.want = next;
  }

  /** instrument -> tremolo -> layer fade -> pan -> dry + reverb send */
  private channel(inst: Inst, layer: Layer): AudioNode {
    const id = inst + layer;
    const known = this.chans.get(id);
    if (known) return known.input;
    const { ctx } = this.rig;
    const v = BAND[inst];
    const fade = ctx.createGain();
    fade.gain.value = this.want[layer];
    const pan = ctx.createStereoPanner();
    pan.pan.value = v.pan;
    fade.connect(pan).connect(this.bus[0]);
    const send = ctx.createGain();
    send.gain.value = v.room;
    pan.connect(send).connect(this.bus[1]);
    let input = fade;
    if (v.trem) {
      input = ctx.createGain();
      input.gain.value = 1 - v.trem / 2;
      input.connect(fade);
      const depth = ctx.createGain();
      depth.gain.value = v.trem / 2;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = inst === 'organ' ? 6.3 : 4.6;
      lfo.connect(depth).connect(input.gain);
      lfo.start();
      this.lfos.push(lfo);
    }
    this.chans.set(id, { input, layer, fade });
    return input;
  }

  schedule(now: number, until: number, audible: boolean) {
    this.queue.length = 0;
    this.seq.pull(now, Math.min(until, this.dead), this.queue);
    if (!audible) return;
    for (const { t, dur, ev } of this.queue) {
      if (this.want[ev.layer] < 0.02) continue;
      BAND[ev.inst].play(this.rig, this.channel(ev.inst, ev.layer), {
        t: Math.max(t, now), dur, midi: ev.midi || UNPITCHED[ev.inst] || 0, from: ev.from, vel: ev.vel,
      });
    }
  }

  fadeOut(t: number, sec: number) {
    for (const b of this.bus) b.gain.setTargetAtTime(0, t, sec / 4);
    this.dead = t + sec * 1.6;
  }

  dispose() {
    for (const l of this.lfos) l.stop();
    for (const b of this.bus) b.disconnect();
  }
}

export class Music {
  key: Key = { root: 0, minor: false };
  private cur: Deck | null = null;
  private dying: Deck[] = [];
  private left = new Map<string, number>();
  private x = 0;
  /** when the current deck enters */
  private from = 0;

  constructor(private rig: Rig) {}

  /** Starts on the next beat of whatever is playing. A tune heard before resumes at its next section. */
  play(track: Track | null, world: number, now: number) {
    const score = track && scoreFor(track, world);
    const old = this.cur;
    if (old && score && old.score.id === score.id) return;
    let at = now + 0.08;
    if (old) {
      at = old.seq.nextBeat(at);
      this.left.set(old.score.id, old.seq.stepAt(at));
      old.fadeOut(at, score ? 0.9 : 0.7);
      this.dying.push(old);
      this.cur = null;
    }
    while (this.dying.length > 2) this.dying.shift()!.dispose();
    if (!score) return;
    const was = this.left.get(score.id);
    const mark = was === undefined ? 0 : score.marks.find((m) => m >= was) ?? 0;
    this.key = score.key;
    this.cur = new Deck(this.rig, score, at - mark * score.stepSec, this.x);
    this.from = at;
  }

  intensity(x: number, now: number) {
    this.x = clamp(x, 0, 1);
    this.cur?.setIntensity(this.x, now);
  }

  /** Books every note up to `until`. Call often; late calls skip instead of bunching up. */
  tick(now: number, audible: boolean, until = now + LOOKAHEAD) {
    if (this.cur && until > this.from) this.cur.schedule(Math.max(now, this.from), until, audible);
    this.dying = this.dying.filter((d) => {
      if (now > d.dead) { d.dispose(); return false; }
      d.schedule(now, until, audible);
      return true;
    });
  }
}
