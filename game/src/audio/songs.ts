/** The tunes, as data. Lengths are 16ths; every melody opens on the "ooze motif": three sliding semitones, then a leap. */

export type Inst =
  | 'vibes' | 'marimba' | 'pan' | 'box' | 'organ' | 'nylon' | 'harpsi' | 'twang' | 'theremin' | 'whistle' | 'bass'
  | 'kick' | 'brush' | 'swish' | 'hat' | 'shake' | 'rim' | 'snap' | 'bongoH' | 'bongoL' | 'cow' | 'drop' | 'guiro' | 'tri' | 'ride';

/** 0 always plays, 1 kit, 2 colour, 3 sparkle: layers 1..3 fade in with intensity. */
export type Layer = 0 | 1 | 2 | 3;

export interface Section { chords: string; mel: string }
export interface FormStep { s: string; lead: Inst; /** octave-up doubling in the colour layer */ dbl?: Inst; /** use the alternate groove */ alt?: boolean }
/** Step strings: X loud, x normal, o ghost, . rest. The list cycles bar by bar. */
export interface Drum { i: Inst; l: Layer; p: string[]; alt?: string[]; v?: number }
/** Hits like drums, but plays the chord; X rings until the next hit, x is short. */
export interface Comp { i: Inst; l: Layer; p: string[]; low: number; v?: number }
/** Digits pick chord tones low to high, 4+ wraps an octave up. */
export interface Arp { i: Inst; l: Layer; p: string[]; low: number; v?: number }

export interface Song {
  id: string;
  bpm: number;
  bar: number; // steps per bar
  swing: number; // 0.5 straight .. 0.67 triplet, on 8ths
  key: string; // as written
  minor: boolean;
  tr: number; // transposition applied to everything
  floor: number; // least intensity, so menus are not bare
  gain: number;
  sections: Record<string, Section>;
  form: FormStep[];
  /** 'step:degree:len' with degree 1,3,5,6(=last chord tone),8 or a = semitone under the next root */
  bass: string[];
  bassAlt?: string[];
  comp: Comp[];
  arp: Arp[];
  drums: Drum[];
  /** replaces the kit in the last bar of each section */
  fill: Drum[];
}

const HOME: Song = {
  id: 'home', bpm: 92, bar: 16, swing: 0.62, key: 'F', minor: false, tr: 0, floor: 0.55, gain: 0.38,
  sections: {
    A: {
      chords: 'Fmaj7 | D7 | Gm7 | C7 | Fmaj7 | Bbmaj7 Bdim7 | Am7 D7 | Gm7 C7',
      mel: `C5:2 C#5:2 D5:4 A5:6 G5:2 | F#5:6 D5:2 -:8 | D5:2 D#5:2 E5:4 Bb5:6 A5:2 | G5:6 E5:2 -:4 C5:2 C#5:2 |
        D5:4 A5:4 C6:6 A5:2 | Bb5:4 D5:4 F5:4 G#5:2 G5:2 | A5:4 E5:4 F#5:2 G5:2 A5:2 F#5:2 | G5:3 F5:3 D5:2 C5:4 -:4`,
    },
    Z: {
      chords: 'Fmaj7 | D7 | Gm7 | C7 | Fmaj7 | Bbmaj7 Bdim7 | Gm7 C7 | F6',
      mel: `C5:2 C#5:2 D5:4 A5:6 G5:2 | F#5:6 D5:2 -:4 F#5:2 A5:2 | D5:2 D#5:2 E5:4 Bb5:6 A5:2 | G5:4 E5:2 G5:2 Bb5:2 A5:2 G5:2 E5:2 |
        F5:4 A5:4 C6:6 A5:2 | D6:4 Bb5:4 F5:4 G#5:4 | G5:4 A5:2 Bb5:2 E5:6 G5:2 | F5:10 -:6`,
    },
    B: {
      chords: 'Bbmaj7 | Bbm6 | Am7 | D7 | Gm7 | C7 | Fmaj7 | Gm7 C7',
      mel: `F5:8 D5:4 A5:4 | G5:6 F5:2 C#5:8 | E5:8 C5:4 G5:4 | F#5:6 E5:2 C5:8 |
        D5:4 F5:4 A5:4 Bb5:4 | C6:6 Bb5:2 G5:4 E5:4 | A5:12 G#5:2 G5:2 | F5:4 E5:4 -:8`,
    },
  },
  form: [{ s: 'A', lead: 'vibes' }, { s: 'Z', lead: 'vibes', dbl: 'box' }, { s: 'B', lead: 'theremin', alt: true }, { s: 'Z', lead: 'vibes', dbl: 'whistle' }],
  bass: ['0:1:7 8:5:7', '0:1:7 8:5:5 14:a:2'],
  bassAlt: ['0:1:4 4:3:4 8:5:4 12:a:4'],
  comp: [{ i: 'organ', l: 0, p: ['....X.........x.', '....X.....x.....'], low: 55, v: 0.8 }],
  arp: [{ i: 'box', l: 3, p: ['..2...4...3...5.', '........5.4.3.2.'], low: 72, v: 0.6 }],
  drums: [
    { i: 'swish', l: 0, p: ['x.......x.......'] },
    { i: 'brush', l: 0, p: ['....x.o.....x.o.', '....x.......x.oo'] },
    { i: 'kick', l: 1, p: ['x.......o.......', 'x.....o.x.......'] },
    { i: 'ride', l: 2, p: ['x...x.x.x...x.x.'], v: 0.7 },
    { i: 'drop', l: 2, p: ['..............x.', '......x.........'] },
  ],
  fill: [
    { i: 'swish', l: 0, p: ['x.......x...x...'] },
    { i: 'brush', l: 0, p: ['....x...o.x.xoX.'] },
    { i: 'kick', l: 1, p: ['x.......x.......'] },
    { i: 'tri', l: 2, p: ['............x...'] },
  ],
};

const BATHROOM: Song = {
  id: 'bathroom', bpm: 112, bar: 16, swing: 0.62, key: 'G', minor: false, tr: 0, floor: 0, gain: 0.38,
  sections: {
    A: {
      chords: 'G6 | E7 | A7 | D7 | G6 | C6 C#dim7 | G6 E7 | A7 D7',
      mel: `D5:2 D#5:2 E5:2 -:2 B5:4 -:4 | G#5:2 -:2 E5:2 -:2 G#5:2 B5:2 -:4 | E5:2 F5:2 F#5:2 -:2 C#6:4 -:4 | A5:2 -:2 F#5:2 -:2 C5:4 -:4 |
        B4:2 D5:2 G5:2 -:2 B5:4 A5:2 G5:2 | E5:2 G5:2 A5:4 G5:2 -:2 A#5:4 | B5:4 D5:4 G#5:4 E5:4 | C#5:2 E5:2 G5:4 F#5:2 -:6`,
    },
    Z: {
      chords: 'G6 | E7 | A7 | D7 | G6 | C6 C#dim7 | A7 D7 | G6',
      mel: `D5:2 D#5:2 E5:2 -:2 B5:4 -:4 | G#5:2 -:2 E5:2 -:2 G#5:2 B5:2 D6:2 -:2 | E5:2 F5:2 F#5:2 -:2 C#6:4 -:4 | A5:2 C6:2 A5:2 F#5:2 C5:4 -:4 |
        B4:2 D5:2 G5:2 -:2 B5:4 D6:4 | C6:2 A5:2 G5:4 A#5:2 -:2 G5:4 | C#6:4 A5:2 G5:2 F#5:4 D5:4 | G5:4 -:4 G4:4 -:4`,
    },
    B: {
      chords: 'Em7 | Em7 | Bm7 | Bm7 | Cmaj7 | Cm6 | G6 E7 | Am7 D7',
      mel: `B5:3 G5:3 E5:2 -:8 | B5:3 G5:3 F#5:2 E5:4 -:4 | A5:3 F#5:3 D5:2 -:8 | A5:3 F#5:3 E5:2 D5:4 -:4 |
        E5:4 G5:4 B5:6 A5:2 | A5:4 G5:4 D#5:8 | D5:4 B5:4 G#5:2 F#5:2 E5:4 | C6:3 B5:3 A5:2 F#5:4 -:4`,
    },
  },
  form: [{ s: 'A', lead: 'marimba' }, { s: 'Z', lead: 'marimba', dbl: 'box' }, { s: 'B', lead: 'vibes', alt: true }, { s: 'Z', lead: 'marimba', dbl: 'whistle' }],
  bass: ['0:1:3 4:5:3 8:1:3 12:5:3', '0:1:3 4:5:3 8:3:3 12:a:3'],
  bassAlt: ['0:1:6 8:5:4 12:8:3', '0:1:6 8:3:4 12:a:3'],
  comp: [{ i: 'vibes', l: 0, p: ['....x.......x...', '....x.....x.....'], low: 55 }, { i: 'organ', l: 2, p: ['..x...x...x...x.'], low: 60, v: 0.6 }],
  arp: [{ i: 'box', l: 3, p: ['0.2.4.2.1.3.5.3.'], low: 72, v: 0.6 }],
  drums: [
    { i: 'shake', l: 0, p: ['x.o.x.o.x.o.x.o.'], v: 0.8 },
    { i: 'drop', l: 0, p: ['..............x.', '......x.......o.'] },
    { i: 'kick', l: 1, p: ['x.......x.......', 'x.......x.....o.'] },
    { i: 'brush', l: 1, p: ['....X.......X.o.', '....X..o....X...'] },
    { i: 'bongoH', l: 2, p: ['..x.....x.x.....', '..x...x...x.x...'] },
    { i: 'bongoL', l: 2, p: ['............x.x.', '........x.....x.'] },
    { i: 'ride', l: 3, p: ['x...x.x.x...x.x.'], v: 0.8 },
  ],
  fill: [
    { i: 'shake', l: 0, p: ['x.o.x.o.x.......'], v: 0.8 },
    { i: 'drop', l: 0, p: ['........x.x.xxx.'] },
    { i: 'kick', l: 1, p: ['x.......x.......'] },
    { i: 'brush', l: 1, p: ['....X...x.x.xxX.'] },
  ],
};

const KITCHEN: Song = {
  id: 'kitchen', bpm: 118, bar: 16, swing: 0.5, key: 'D', minor: true, tr: 0, floor: 0, gain: 0.38,
  sections: {
    A: {
      chords: 'Dm6 | Dm6 | Gm7 | A7 | Dm6 | Bb7 | A7 | Dm6',
      mel: `A4:2 A#4:2 B4:2 F5:4 E5:2 D5:2 -:2 | F5:2 E5:2 D5:2 B4:4 -:6 | D5:2 D#5:2 E5:2 A#5:4 A5:2 G5:2 -:2 | E5:2 C#5:2 -:2 G5:4 -:6 |
        F5:3 F5:3 A5:4 F5:2 D5:4 | G#5:3 G#5:3 F5:4 D5:2 A#4:4 | A5:2 G5:2 E5:2 C#5:4 D5:2 E5:4 | D5:4 -:2 A4:2 D5:4 -:4`,
    },
    Z: {
      chords: 'Dm6 | Dm6 | Gm7 | A7 | Bb7 | A7 | Dm6 A7 | Dm6',
      mel: `A4:2 A#4:2 B4:2 F5:4 E5:2 D5:2 -:2 | F5:2 E5:2 D5:2 B4:4 -:2 D5:2 F5:2 | D5:2 D#5:2 E5:2 A#5:4 A5:2 G5:2 -:2 | E5:2 C#5:2 -:2 G5:4 -:2 A5:2 G5:2 |
        F5:3 G#5:3 D6:4 G#5:2 F5:4 | E5:3 G5:3 C#6:4 G5:2 E5:4 | F5:2 D5:2 A5:4 G5:2 E5:2 C#5:4 | D5:2 -:2 D6:2 -:2 D5:4 -:4`,
    },
    B: {
      chords: 'Gm7 | C7 | Fmaj7 | Bbmaj7 | Em7b5 | A7 | Dm6 | A7',
      mel: `D5:4 F5:2 A#5:6 A5:4 | G5:4 E5:2 C5:6 -:4 | C5:4 E5:2 A5:6 G5:4 | F5:4 D5:2 A#4:6 -:4 |
        A#4:2 D5:2 E5:2 G5:6 F5:4 | E5:2 C#5:2 A4:2 G5:6 E5:4 | F5:2 D5:2 F5:2 A5:6 -:4 | A5:2 G#5:2 G5:2 E5:2 C#5:2 A4:2 -:4`,
    },
  },
  form: [{ s: 'A', lead: 'marimba' }, { s: 'Z', lead: 'marimba', dbl: 'nylon' }, { s: 'B', lead: 'whistle', alt: true }, { s: 'Z', lead: 'marimba', dbl: 'vibes' }],
  bass: ['0:1:5 6:5:2 10:8:4', '6:5:3 10:3:2 14:a:2'],
  bassAlt: ['0:1:6 6:5:4 12:8:3', '0:1:6 6:5:4 12:a:3'],
  comp: [{ i: 'nylon', l: 0, p: ['x..x..x...x.x...', '..x.x..x..x...x.'], low: 57 }, { i: 'organ', l: 2, p: ['......X.........', '..........X.....'], low: 60, v: 0.6 }],
  arp: [{ i: 'vibes', l: 3, p: ['0..1..2.3..2..1.', '3..2..1.0..1..2.'], low: 69, v: 0.6 }],
  drums: [
    { i: 'guiro', l: 0, p: ['X...x.x.X...x.x.'] },
    { i: 'cow', l: 1, p: ['x...x...x...x...'], v: 0.7 },
    { i: 'kick', l: 1, p: ['x.....x...x.....', 'x.....x.........'] },
    { i: 'bongoH', l: 0, p: ['x...x...x...x...'], v: 0.7 },
    { i: 'bongoL', l: 1, p: ['............x.x.', '......x.....x.x.'] },
    { i: 'rim', l: 2, p: ['x..x..x...x.x...'] },
    { i: 'shake', l: 2, p: ['ooxooox.ooxooox.'] },
    { i: 'hat', l: 3, p: ['..x...x...x...x.'] },
  ],
  fill: [
    { i: 'guiro', l: 0, p: ['X.......X.......'] },
    { i: 'bongoH', l: 0, p: ['x..x..x.x.x.....'] },
    { i: 'bongoL', l: 0, p: ['............xxX.'] },
    { i: 'kick', l: 1, p: ['x.....x...x.....'] },
    { i: 'cow', l: 1, p: ['x.....x...x.x...'], v: 0.7 },
  ],
};

const POOL: Song = {
  id: 'pool', bpm: 106, bar: 16, swing: 0.54, key: 'C', minor: false, tr: -2, floor: 0, gain: 0.38,
  sections: {
    A: {
      chords: 'C6 | Am7 | Dm7 | G7 | C6 | C7 | F6 Fm6 | C6 G7',
      mel: `G4:2 G#4:2 A4:2 E5:4 D5:2 C5:2 -:2 | A4:2 C5:2 E5:2 G5:6 -:4 | A4:2 A#4:2 B4:2 F5:4 E5:2 D5:2 -:2 | B4:2 D5:2 F5:2 A5:6 -:4 |
        G5:3 E5:3 C5:2 G5:3 E5:3 C5:2 | A#5:3 G5:3 E5:2 C5:4 -:4 | A5:3 F5:3 D5:2 G#5:3 F5:3 D5:2 | E5:4 D5:2 C5:2 B4:4 -:4`,
    },
    Z: {
      chords: 'C6 | Am7 | Dm7 | G7 | C6 | C7 | F6 Fm6 | C6',
      mel: `G4:2 G#4:2 A4:2 E5:4 D5:2 C5:2 -:2 | A4:2 C5:2 E5:2 G5:4 A5:2 G5:4 | A4:2 A#4:2 B4:2 F5:4 E5:2 D5:2 -:2 | B4:2 D5:2 F5:2 A5:4 B5:2 A5:4 |
        G5:3 E5:3 C5:2 G5:3 E5:3 C5:2 | A#5:3 G5:3 E5:2 A#5:4 G5:4 | A5:3 C6:3 A5:2 G#5:3 F5:3 D5:2 | C5:2 E5:2 G5:2 C6:6 -:4`,
    },
    B: {
      chords: 'F6 | F6 | C6 | C6 | D7 | D7 | Dm7 | G7',
      mel: `A5:6 F5:2 C5:4 D5:4 | F5:2 A5:2 C6:4 A5:8 | G5:6 E5:2 C5:4 D5:4 | E5:2 G5:2 A5:4 G5:8 |
        F#5:6 D5:2 A4:4 C5:4 | D5:2 F#5:2 A5:4 C6:8 | A5:4 G5:2 F5:6 E5:2 D5:2 | B4:2 D5:2 F5:2 G#5:2 G5:4 -:4`,
    },
  },
  form: [{ s: 'A', lead: 'pan' }, { s: 'Z', lead: 'pan', dbl: 'marimba' }, { s: 'B', lead: 'whistle', alt: true }, { s: 'Z', lead: 'pan', dbl: 'vibes' }],
  bass: ['0:1:5 6:5:4 12:8:3', '0:1:5 6:3:4 12:5:3'],
  bassAlt: ['0:1:3 4:1:2 6:5:4 12:6:3'],
  comp: [{ i: 'nylon', l: 0, p: ['..x...x...x...x.', '..x...x...x.x...'], low: 57 }, { i: 'vibes', l: 2, p: ['X...............'], low: 64, v: 0.7 }],
  arp: [{ i: 'pan', l: 3, p: ['0.12..3.0.12..4.'], low: 67, v: 0.45 }],
  drums: [
    { i: 'shake', l: 0, p: ['x.oox.oox.oox.oo'], v: 0.9 },
    { i: 'kick', l: 0, p: ['x.......x.......'], v: 0.8 },
    { i: 'rim', l: 1, p: ['x..x..x.....x...', '....x.....x.x...'] },
    { i: 'bongoH', l: 1, p: ['......x.x.......', '......x.x...x.x.'] },
    { i: 'bongoL', l: 1, p: ['..............x.', '....x...........'] },
    { i: 'drop', l: 2, p: ['....x........x..', '..........x..x..'] },
    { i: 'tri', l: 2, p: ['..x...x...x...x.'], v: 0.5 },
    { i: 'brush', l: 3, p: ['....X..o....X.oo'] },
  ],
  fill: [
    { i: 'shake', l: 0, p: ['x.oox.oox...x...'], v: 0.9 },
    { i: 'kick', l: 0, p: ['x.......x...x...'], v: 0.8 },
    { i: 'bongoH', l: 1, p: ['x.xx..x.x.......'] },
    { i: 'bongoL', l: 1, p: ['..........x.xxX.'] },
  ],
};

const LAUNDRY: Song = {
  id: 'laundry', bpm: 102, bar: 16, swing: 0.5, key: 'E', minor: true, tr: 0, floor: 0, gain: 0.38,
  sections: {
    A: {
      chords: 'Em7 | A7 | Em7 | A7 | Cmaj7 | B7 | Em7 A7 | Em7',
      mel: `B4:1 C5:1 C#5:2 -:2 G5:2 E5:2 D5:2 E5:4 | -:4 G5:2 E5:2 C#5:2 A4:2 -:4 | B4:1 C5:1 C#5:2 -:2 G5:2 A5:2 G5:2 E5:4 | -:4 B5:2 A5:2 G5:2 E5:2 C#5:4 |
        E5:3 G5:3 B5:4 A5:2 G5:4 | F#5:3 D#5:3 A5:4 F#5:2 D#5:4 | E5:2 G5:2 E5:2 D5:2 C#5:2 E5:2 G5:2 C#5:2 | E5:2 -:2 E5:2 -:2 E4:4 -:4`,
    },
    B: {
      chords: 'Am7 | D7 | Gmaj7 | Cmaj7 | F#m7b5 | B7 | Em7 | B7',
      mel: `C5:4 E5:2 G5:4 E5:2 C5:4 | F#5:6 A5:2 C6:4 A5:4 | B5:4 F#5:2 D5:6 -:4 | E5:4 B5:2 G5:6 -:4 |
        A5:3 C6:3 A5:2 E5:4 F#5:4 | D#5:3 F#5:3 A5:2 B5:8 | G5:2 F#5:2 E5:4 B4:8 | B4:2 D#5:2 F#5:2 A5:2 F#5:2 D#5:2 -:4`,
    },
  },
  form: [{ s: 'A', lead: 'organ' }, { s: 'A', lead: 'organ', dbl: 'vibes' }, { s: 'B', lead: 'theremin', alt: true }, { s: 'A', lead: 'organ', dbl: 'marimba' }],
  bass: ['0:1:2 3:1:1 6:8:2 10:5:2 14:6:2', '0:1:2 3:1:1 6:5:2 8:3:3 14:a:2'],
  bassAlt: ['0:1:5 6:5:3 10:8:4', '0:1:5 6:3:3 10:a:4'],
  comp: [{ i: 'harpsi', l: 0, p: ['....x..x....x...', '..x...x.....x..x'], low: 57 }, { i: 'vibes', l: 2, p: ['X...............'], low: 64, v: 0.7 }],
  arp: [{ i: 'marimba', l: 3, p: ['0121012101210121'], low: 69, v: 0.45 }],
  drums: [
    { i: 'hat', l: 0, p: ['x.o.x.o.x.o.x.oo'], v: 0.8 },
    { i: 'kick', l: 0, p: ['x..x......x.....', 'x..x..x...x.....'], v: 0.9 },
    { i: 'brush', l: 1, p: ['....X..o.o..X...', '....X..o.o..X..o'] },
    { i: 'drop', l: 2, p: ['.......x......x.', '..x.......x.....'] },
    { i: 'cow', l: 2, p: ['..x...x...x...x.'], v: 0.5 },
    { i: 'bongoH', l: 3, p: ['x.xx.x.xx.xx.x.x'], v: 0.6 },
  ],
  fill: [
    { i: 'hat', l: 0, p: ['x.o.x.o.x.......'], v: 0.8 },
    { i: 'kick', l: 0, p: ['x..x......x.....'], v: 0.9 },
    { i: 'brush', l: 1, p: ['....X..ox.xxxxX.'] },
    { i: 'drop', l: 0, p: ['............x.x.'] },
  ],
};

const MUSEUM: Song = {
  id: 'museum', bpm: 138, bar: 12, swing: 0.56, key: 'A', minor: true, tr: 3, floor: 0, gain: 0.38,
  sections: {
    A: {
      chords: 'Am6 | Am6 | E7 | E7 | Am6 | Am6 | B7 | E7 | Am | A7 | Dm7 | Dm7 | Am | F7 | E7 | Am6',
      mel: `E5:2 F5:2 F#5:2 C6:6 | B5:4 A5:4 E5:4 | D5:2 D#5:2 E5:2 B5:6 | G#5:4 E5:4 -:4 | E5:2 F5:2 F#5:2 C6:6 | D6:4 C6:4 A5:4 | B5:4 A5:4 F#5:4 | G#5:8 -:4 |
        C6:4 A5:4 E5:4 | C#6:4 A5:4 G5:4 | F5:8 A5:4 | D6:4 C6:4 A5:4 | E5:4 A5:4 C6:4 | D#6:4 C6:4 A5:4 | B5:4 G#5:4 D5:4 | A5:8 -:4`,
    },
    B: {
      chords: 'Dm7 | G7 | Cmaj7 | Fmaj7 | Bm7b5 | E7 | Am6 | Am6 | Dm7 | G7 | Cmaj7 | Fmaj7 | Bm7b5 | E7 | Am6 | E7',
      mel: `F5:8 A5:4 | B5:8 G5:4 | E5:8 G5:4 | A5:8 E5:4 | D5:8 F5:4 | G#5:8 B5:4 | C6:10 B5:2 | A5:8 -:4 |
        D6:4 C6:4 A5:4 | B5:4 A5:4 F5:4 | G5:4 E5:4 B4:4 | C5:8 E5:4 | D5:4 F5:4 A5:4 | G#5:4 B5:4 D6:4 | C6:6 A5:6 | G#5:4 F5:4 E5:4`,
    },
  },
  form: [{ s: 'A', lead: 'box' }, { s: 'B', lead: 'theremin', alt: true }, { s: 'A', lead: 'harpsi', dbl: 'box' }, { s: 'B', lead: 'vibes', dbl: 'theremin', alt: true }],
  bass: ['0:1:4', '0:5:4', '0:1:4', '0:3:4 8:a:3'],
  comp: [{ i: 'harpsi', l: 0, p: ['....x...x...'], low: 57 }, { i: 'organ', l: 2, p: ['X...........'], low: 57, v: 0.6 }],
  arp: [{ i: 'box', l: 3, p: ['0.1.2.3.2.1.', '3.2.1.0.1.2.'], low: 76, v: 0.5 }],
  drums: [
    { i: 'tri', l: 0, p: ['x...........', '............'], v: 0.8 },
    { i: 'kick', l: 1, p: ['x...........'] },
    { i: 'brush', l: 1, p: ['....x...x...', '....x...x.o.'] },
    { i: 'rim', l: 2, p: ['..x.....x.x.', '..x...x.....'], v: 0.7 },
    { i: 'drop', l: 2, p: ['............', '..........x.', '............', '......x.....'] },
    { i: 'ride', l: 3, p: ['x...x.x.x...'], v: 0.8 },
  ],
  fill: [
    { i: 'kick', l: 1, p: ['x...........'] },
    { i: 'brush', l: 1, p: ['x.x.x.x.xxX.'] },
    { i: 'tri', l: 0, p: ['x.......x...'], v: 0.8 },
  ],
};

const BOSS: Song = {
  id: 'boss', bpm: 136, bar: 16, swing: 0.64, key: 'E', minor: true, tr: 0, floor: 0.3, gain: 0.38,
  sections: {
    A: {
      chords: 'Em6 | Em6 | C7 | B7 | Em6 | Em6 | F7 | B7 Em6',
      mel: `E4:2 G4:2 A#4:4 A4:2 -:6 | E4:2 G4:2 B4:4 A#4:2 A4:2 G4:4 | C5:4 A#4:2 G4:2 E4:4 -:4 | D#4:2 F#4:2 A4:4 C5:2 B4:6 |
        E4:2 G4:2 A#4:4 A4:2 -:6 | B4:2 D5:2 C#5:4 A#4:2 B4:6 | D#5:4 C5:2 A4:2 F4:4 -:4 | F#4:2 A4:2 D#4:4 E4:4 -:4`,
    },
    Z: {
      chords: 'Em6 | Em6 | C7 | B7 | Em6 | Em6 | F7 | B7 Em6',
      mel: `E4:2 G4:2 A#4:4 A4:2 -:2 E5:2 -:2 | E4:2 G4:2 B4:4 A#4:2 A4:2 G4:4 | C5:4 A#4:2 G4:2 E4:2 G4:2 A#4:4 | D#4:2 F#4:2 A4:4 C5:2 B4:6 |
        E4:2 G4:2 A#4:2 C#5:2 E5:4 -:4 | D5:2 C#5:2 A#4:4 B4:2 G4:2 E4:4 | D#5:2 C5:2 A4:2 F4:2 A4:2 C5:2 D#5:4 | F#5:2 D#5:2 B4:4 E5:4 -:4`,
    },
    B: {
      chords: 'Am6 | Am6 | Em6 | Em6 | F#7 | F#7 | B7 | B7',
      mel: `E5:3 C5:3 F#5:4 E5:6 | C5:2 A4:2 F#4:4 -:8 | B4:3 G4:3 C#5:4 B4:6 | G4:2 E4:2 C#4:4 -:8 |
        A#4:4 C#5:4 E5:4 G5:4 | F#5:4 E5:2 C#5:2 A#4:8 | A5:6 F#5:2 D#5:4 B4:4 | C5:2 B4:2 A#4:2 B4:6 -:4`,
    },
  },
  form: [{ s: 'A', lead: 'twang' }, { s: 'Z', lead: 'twang', dbl: 'vibes' }, { s: 'B', lead: 'theremin', alt: true }, { s: 'Z', lead: 'twang', dbl: 'theremin' }],
  bass: ['0:1:4 4:3:4 8:5:4 12:6:4', '0:8:4 4:6:4 8:5:4 12:a:4'],
  comp: [{ i: 'vibes', l: 0, p: ['..............x.', '......X.........'], low: 57 }, { i: 'organ', l: 2, p: ['..x.......x.....', '......x.......x.'], low: 57, v: 0.7 }],
  arp: [{ i: 'marimba', l: 3, p: ['0.3.1.3.2.3.1.3.'], low: 64, v: 0.6 }],
  drums: [
    { i: 'snap', l: 0, p: ['....x.......x...'] },
    { i: 'ride', l: 0, p: ['x...x.o.x...x.o.'], v: 0.8 },
    { i: 'kick', l: 1, p: ['x.....o.x.......', 'x.......x.....x.'] },
    { i: 'brush', l: 1, p: ['....x..o....x...', '....x.....o.x.o.'] },
    { i: 'bongoH', l: 2, p: ['x.xx..x.x.xx..x.'], v: 0.8 },
    { i: 'bongoL', l: 2, p: ['....x.......x..x'], v: 0.9 },
    { i: 'hat', l: 3, p: ['..x...x...x...x.'] },
  ],
  fill: [
    { i: 'snap', l: 0, p: ['....x.......x...'] },
    { i: 'kick', l: 1, p: ['x.......x...x...'] },
    { i: 'brush', l: 1, p: ['x..x..x.x.x.xxX.'] },
    { i: 'bongoL', l: 2, p: ['x.xx..x.x.xxx.x.'] },
  ],
};

const SHOP: Song = {
  id: 'shop', bpm: 124, bar: 16, swing: 0.5, key: 'D', minor: false, tr: 0, floor: 0.6, gain: 0.38,
  sections: {
    A: {
      chords: 'Dmaj7 | Bm7 | Em7 | A7 | F#m7 | B7 | Em7 A7 | Dmaj7',
      mel: `A4:2 A#4:2 B4:4 F#5:6 E5:2 | D5:6 B4:2 -:4 A4:2 A#4:2 | B4:2 C5:2 C#5:4 G5:6 F#5:2 | E5:6 C#5:2 -:4 E5:2 F5:2 |
        F#5:4 E5:2 C#5:6 A4:4 | A5:4 F#5:2 D#5:6 -:4 | G5:3 F#5:3 E5:2 C#5:4 E5:4 | D5:6 -:10`,
    },
    B: {
      chords: 'Gmaj7 | Gm6 | F#m7 | B7 | Em7 | A7 | Dmaj7 | Em7 A7',
      mel: `B5:6 F#5:6 D5:4 | A#5:6 G5:6 E5:4 | A5:6 E5:6 C#5:4 | D#5:4 F#5:4 A5:8 |
        G5:3 B5:3 D6:2 -:2 B5:2 G5:4 | G5:3 E5:3 C#5:2 -:2 B4:2 C#5:4 | F#5:12 -:4 | E5:4 C#5:4 A4:4 -:4`,
    },
  },
  form: [{ s: 'A', lead: 'whistle' }, { s: 'A', lead: 'vibes', dbl: 'whistle' }, { s: 'B', lead: 'whistle', alt: true }, { s: 'A', lead: 'vibes', dbl: 'box' }],
  bass: ['0:1:6 6:5:2 8:5:6 14:1:2'],
  comp: [{ i: 'nylon', l: 0, p: ['x...x..x....x...', '..x...x...x..x..'], low: 57 }, { i: 'organ', l: 1, p: ['X...............'], low: 57, v: 0.5 }],
  arp: [{ i: 'vibes', l: 3, p: ['........0.1.2.4.', '................'], low: 69, v: 0.6 }],
  drums: [
    { i: 'shake', l: 0, p: ['xooxxooxxooxxoox'], v: 0.8 },
    { i: 'rim', l: 1, p: ['x..x..x...x..x..'], v: 0.8 },
    { i: 'kick', l: 1, p: ['x.....oxx.....ox'], v: 0.7 },
    { i: 'tri', l: 2, p: ['....x.......x...', '....x.....x.x...'], v: 0.4 },
  ],
  fill: [
    { i: 'shake', l: 0, p: ['xooxxooxx...x...'], v: 0.8 },
    { i: 'rim', l: 1, p: ['x..x..x.x.x.x...'], v: 0.8 },
    { i: 'kick', l: 1, p: ['x.....oxx.......'], v: 0.7 },
    { i: 'tri', l: 2, p: ['............x...'], v: 0.7 },
  ],
};

export const STAGES: readonly Song[] = [BATHROOM, KITCHEN, POOL, LAUNDRY, MUSEUM];
/** Bosses share one tune, shifted per world so it still feels local. */
const BOSS_SHIFT = [0, -2, 1, -4, 3];

export type Track = 'home' | 'stage' | 'boss' | 'shop';
export const ALL_SONGS: readonly Song[] = [HOME, ...STAGES, BOSS, SHOP];

export function songFor(track: Track, world = 0): Song {
  const w = ((Math.trunc(world) % 5) + 5) % 5;
  if (track === 'home') return HOME;
  if (track === 'shop') return SHOP;
  if (track === 'stage') return STAGES[w];
  return { ...BOSS, id: `boss${w}`, tr: BOSS_SHIFT[w], bpm: BOSS.bpm + w * 2 };
}
