/** Pure: turns a Song into a flat event list, and an event list into absolutely timed notes. */
import { above, mod, parseChart, parseMelody, parsePitch, voicing } from './notes';
import type { ChordAt, Key } from './notes';
import type { Drum, Inst, Layer, Song } from './songs';

export interface Ev {
  step: number;
  dur: number; // steps
  midi: number; // 0 for drums
  from: number; // midi to glide from, 0 = none
  vel: number;
  inst: Inst;
  layer: Layer;
}
export interface Score { id: string; key: Key; steps: number; /** section starts */ marks: number[]; beat: number; stepSec: number; swing: number; floor: number; gain: number; evs: Ev[] }
export interface Timed { t: number; dur: number; ev: Ev }

const VEL: Record<string, number> = { X: 1, x: 0.72, o: 0.38 };

/** Swung position (in steps) of a straight step. */
export function swung(step: number, swing: number): number {
  const beat = Math.floor(step / 4) * 4;
  const p = step - beat;
  return beat + (p < 2 ? p * swing * 2 : swing * 4 + (p - 2) * (1 - swing) * 2);
}

function chordAt(chart: ChordAt[], step: number): ChordAt {
  let hit = chart[0];
  for (const c of chart) if (c.step <= step) hit = c;
  return hit;
}

function hits(p: string, each: (step: number, vel: number, ch: string) => void) {
  for (let i = 0; i < p.length; i++) if (VEL[p[i]]) each(i, VEL[p[i]], p[i]);
}

export function compile(song: Song): Score {
  const evs: Ev[] = [];
  const { bar, tr } = song;
  const marks: number[] = [];
  let base = 0;
  const add = (step: number, dur: number, midi: number, vel: number, inst: Inst, layer: Layer, from = 0) =>
    evs.push({ step, dur, midi: midi && midi + tr, from: from && from + tr, vel, inst, layer });

  for (const f of song.form) {
    marks.push(base);
    const sec = song.sections[f.s];
    const chart = parseChart(sec.chords, bar);
    const mel = parseMelody(sec.mel, bar);
    const n = sec.chords.split('|').length;

    mel.forEach((m, i) => {
      const prev = mel[i - 1];
      const from = prev && prev.step + prev.len === m.step ? prev.midi : 0;
      const vel = m.step % 4 === 0 ? 0.9 : 0.78;
      add(base + m.step, m.len, m.midi, vel, f.lead, 0, from);
      if (f.dbl) add(base + m.step, m.len, m.midi + 12, vel * 0.5, f.dbl, 2, from && from + 12);
    });

    for (let b = 0; b < n; b++) {
      const at = b * bar;
      const pick = <T>(list: T[]) => list[b % list.length];

      for (const tok of pick((f.alt && song.bassAlt) || song.bass).split(' ')) {
        const [s, deg, len] = tok.split(':');
        const step = at + Number(s);
        const { chord } = chordAt(chart, step);
        const root = above(chord.root, 28); // E1..Eb2, bass guitar range
        const t = chord.tones;
        let midi = root;
        if (deg === '3') midi = root + t[1];
        else if (deg === '5') midi = root + t[2];
        else if (deg === '6') midi = root + (t[3] ?? 9);
        else if (deg === '8') midi = root + 12;
        else if (deg === 'a') {
          const next = above(chordAt(chart, (at + bar) % (n * bar)).chord.root, 28);
          midi = next > 28 ? next - 1 : next + 1;
        }
        add(base + step, Number(len), midi, step % 8 === 0 ? 0.95 : 0.8, 'bass', 0);
      }

      for (const c of song.comp) {
        const p = pick(c.p);
        hits(p, (s, vel, ch) => {
          let end = s + 1;
          while (end < bar && p[end] === '.') end++;
          const cur = chordAt(chart, at + s);
          const dur = ch === 'X' ? Math.min(end - s, cur.step + cur.len - at - s) : 1.4;
          for (const m of voicing(cur.chord, c.low)) add(base + at + s, dur, m, vel * (c.v ?? 1), c.i, c.l);
        });
      }

      for (const a of song.arp) {
        const p = pick(a.p);
        for (let s = 0; s < p.length; s++) {
          if (p[s] === '.') continue;
          const v = voicing(chordAt(chart, at + s).chord, a.low);
          const d = Number(p[s]);
          add(base + at + s, 2, v[mod(d, v.length)] + 12 * Math.floor(d / v.length), (s % 4 ? 0.6 : 0.8) * (a.v ?? 1), a.i, a.l);
        }
      }

      const kit: Drum[] = b === n - 1 ? song.fill : song.drums;
      for (const d of kit) hits(pick((f.alt && d.alt) || d.p), (s, vel) => add(base + at + s, 1, 0, vel * (d.v ?? 1), d.i, d.l));
    }
    base += n * bar;
  }
  evs.sort((a, b) => a.step - b.step);
  return {
    id: song.id, key: { root: mod(parsePitch(song.key).pc + tr, 12), minor: song.minor },
    steps: base, marks, beat: 4, stepSec: 15 / song.bpm, swing: song.swing, floor: song.floor, gain: song.gain, evs,
  };
}

/** Walks a looping score. Late pulls drop what was missed instead of playing it in a burst. */
export class Sequencer {
  private i = 0;
  private loop = 0;
  constructor(readonly score: Score, readonly start: number) {}

  private time(ev: Ev): number {
    const { stepSec, steps, swing } = this.score;
    return this.start + (this.loop * steps + swung(ev.step, swing)) * stepSec;
  }

  /** All events with now - grace <= t < until, in order. */
  pull(now: number, until: number, out: Timed[] = []): Timed[] {
    const { evs, stepSec, steps } = this.score;
    const loopSec = steps * stepSec;
    const behind = Math.floor((now - this.start) / loopSec);
    if (behind > this.loop) { this.loop = behind; this.i = 0; }
    for (;;) {
      const ev = evs[this.i];
      const t = this.time(ev);
      if (t >= until) return out;
      if (t >= now - 0.03) out.push({ t, dur: ev.dur * stepSec, ev });
      if (++this.i === evs.length) { this.i = 0; this.loop++; }
    }
  }

  /** Position within the loop, in steps. */
  stepAt(t: number): number {
    return mod((t - this.start) / this.score.stepSec, this.score.steps);
  }

  /** First beat at or after t. */
  nextBeat(t: number): number {
    const b = this.score.beat * this.score.stepSec;
    return this.start + Math.max(0, Math.ceil((t - this.start) / b - 1e-6)) * b;
  }
}
