/** Pure note maths and the tiny text notation the tunes are written in. */

const PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const CHORDS: Record<string, readonly number[]> = {
  '': [0, 4, 7], m: [0, 3, 7], '6': [0, 4, 7, 9], '7': [0, 4, 7, 10], maj7: [0, 4, 7, 11],
  m6: [0, 3, 7, 9], m7: [0, 3, 7, 10], m7b5: [0, 3, 6, 10], dim7: [0, 3, 6, 9],
};
const PENTA = [0, 2, 4, 7, 9];

export interface Key { root: number; minor: boolean } // root = pitch class 0..11
export interface Chord { root: number; tones: readonly number[] } // tones = intervals above root
export interface Note { step: number; len: number; midi: number }
export interface ChordAt { step: number; len: number; chord: Chord }

export const mod = (a: number, n: number) => ((a % n) + n) % n;
export const clamp = (x: number, lo: number, hi: number) => (x < lo ? lo : x > hi ? hi : x);
export const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

export function parsePitch(s: string): { pc: number; rest: string } {
  const m = /^([A-G])([#b]?)(.*)$/.exec(s);
  if (!m) throw new Error(`bad pitch ${s}`);
  return { pc: mod(PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0), 12), rest: m[3] };
}

/** 'C4' = 60 */
export function parseNote(s: string): number {
  const { pc, rest } = parsePitch(s);
  if (!/^\d$/.test(rest)) throw new Error(`bad note ${s}`);
  return pc + 12 * (Number(rest) + 1);
}

export function parseChord(s: string): Chord {
  const { pc, rest } = parsePitch(s);
  const tones = CHORDS[rest];
  if (!tones) throw new Error(`bad chord ${s}`);
  return { root: pc, tones };
}

/** 'C5:2 -:2 E5:12 | …' : note or rest, colon, length in 16ths; every bar must be full. */
export function parseMelody(src: string, bar: number): Note[] {
  const out: Note[] = [];
  src.split('|').forEach((text, b) => {
    let at = 0;
    for (const tok of text.trim().split(/\s+/)) {
      const [name, l] = tok.split(':');
      const len = Number(l);
      if (!(len > 0)) throw new Error(`bad token ${tok}`);
      if (name !== '-') out.push({ step: b * bar + at, len, midi: parseNote(name) });
      at += len;
    }
    if (at !== bar) throw new Error(`bar ${b + 1} has ${at} of ${bar} steps: ${text.trim()}`);
  });
  return out;
}

/** 'Fmaj7 | Gm7 C7' : chords in a bar share it equally. */
export function parseChart(src: string, bar: number): ChordAt[] {
  return src.split('|').flatMap((text, b) => {
    const names = text.trim().split(/\s+/);
    const len = bar / names.length;
    return names.map((n, i) => ({ step: b * bar + i * len, len, chord: parseChord(n) }));
  });
}

/** Rootless close voicing whose notes all sit in the octave starting at `low`, so voices move little. */
export function voicing(c: Chord, low: number): number[] {
  const tones = c.tones.length > 3 ? c.tones.slice(1) : c.tones;
  return tones.map((t) => low + mod(c.root + t - low, 12)).sort((a, b) => a - b);
}

/** Lowest note >= low with that pitch class. */
export const above = (pc: number, low: number) => low + mod(pc - low, 12);

/** Root of the bright (major) side of a key: the relative major for minor keys. */
export const brightRoot = (k: Key) => mod(k.root + (k.minor ? 3 : 0), 12);

/** Major pentatonic of the key's bright side (equals the minor pentatonic of a minor key); degree 0 is in A3..G#4. */
export function penta(k: Key, degree: number): number {
  return above(brightRoot(k), 57) + 12 * Math.floor(degree / 5) + PENTA[mod(degree, 5)];
}

/**
 * Scale degree for the i-th of n pips. Small goos climb one note per pip; large ones are
 * spread over `span` degrees, repeated degrees trill to the note above so it never drones.
 */
export function climb(i: number, n: number, span = 14): number {
  if (n - 1 <= span) return i;
  const k = span / (n - 1);
  const d = Math.floor(i * k);
  let run = 0;
  while (i - run > 0 && Math.floor((i - run - 1) * k) === d) run++;
  return d + (run % 2);
}

/** Gives rapid repeats their own evenly spaced slots; null when the queue is too long to stay in sync. */
export class Slots {
  private next = 0;
  constructor(private gap: number, private maxLag: number) {}
  take(now: number): number | null {
    const t = Math.max(now, this.next);
    if (t - now > this.maxLag) return null;
    this.next = t + this.gap;
    return t;
  }
}
