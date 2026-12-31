/** Raw path data, fill with the nonzero rule. Shared by the SVG tiles and the canvas board (new Path2D(d)). */
import type { TileKind } from '../contract/types';

/**
 * Special tile glyphs, each on its own 100x100 box. Centred on the tile in INK at GLYPH_SCALE of its side.
 * When goo covers the middle (centre pip, or more than 4 pips) they move onto a porcelain badge on top of the goo.
 */
export const GLYPHS: Record<Exclude<TileKind, 'plain'>, string> = {
  spinR: 'M88.5 66A41 41 0 1 1 64 13.5L58.2 29.4A24 24 0 1 0 72.6 60.2A8.5 8.5 0 0 1 88.5 66ZM63.4 6.3Q65.8 -0.2 70 5.4L85.2 26.1Q89.3 31.7 82.5 33.2L57.9 38.7Q51.1 40.2 53.5 33.6Z',
  spinL: 'M11.5 66A41 41 0 1 0 36 13.5L41.8 29.4A24 24 0 1 1 27.4 60.2A8.5 8.5 0 0 0 11.5 66ZM36.6 6.3Q34.2 -0.2 30 5.4L14.8 26.1Q10.7 31.7 17.5 33.2L42.1 38.7Q48.9 40.2 46.5 33.6Z',
  shove: 'M25 57Q25 48 34 48L70 48Q79 48 79 57L79 64.5Q79 76 72.5 85.5L72.5 85.5Q66 95 54.5 95L54 95Q42 95 34 86.1L33 84.9Q25 76 25 64ZM25.1 51L25.1 25A6.9 6.9 0 0 1 38.9 25L38.9 51A6.9 6.9 0 0 1 25.1 51ZM40.1 51L40.1 13A6.9 6.9 0 0 1 53.9 13L53.9 51A6.9 6.9 0 0 1 40.1 51ZM55.1 51L55.1 17A6.9 6.9 0 0 1 68.9 17L68.9 51A6.9 6.9 0 0 1 55.1 51ZM68.6 53.6L70.1 30.6A6.4 6.4 0 0 1 82.9 31.4L81.4 54.4A6.4 6.4 0 0 1 68.6 53.6ZM25.3 84.7L6.3 61.7A7.4 7.4 0 0 1 17.7 52.3L36.7 75.3A7.4 7.4 0 0 1 25.3 84.7Z',
  slurp: 'M20.4 44Q20 40 24 40L76 40Q80 40 79.6 44L74.2 90Q73.500 97 66.500 97L33.500 97Q26.500 97 25.800 90ZM43.3 32.4L52 4.7L80.3 -2.6A7 7 0 0 1 83.7 11L63 16.3L56.7 36.6Z',
  spill: 'M13 7Q12 2 18 4C44 12 71 24 71 50C71 67 58 80 41 80C24 80 11 67 11 50C11 35 16 24 13 7ZM68 77A12 12 0 1 1 92 77A12 12 0 1 1 68 77ZM49.5 93A6.5 6.5 0 1 1 62.5 93A6.5 6.5 0 1 1 49.5 93Z',
  spark: 'M59.3 9Q60 4 56.9 7.9L22.7 51.3Q19 56 25 56L43 56Q45 56 44.6 58L37.1 92.1Q36 97 39.1 93.1L78.2 44.7Q82 40 76 40L57 40Q55 40 55.3 38Z',
};
export const GLYPH_SCALE = 0.5;

/** Arrows in TILE space (100x100 = whole tile) for Dir 0 (up). Rotate by dir*90deg about (50,50). INK, always above the goo. */
export const TAB_OUT = 'M47.2 3.6Q50 1.2 52.8 3.6L63.6 12.6Q67 16 62.4 16L37.6 16Q33 16 36.4 12.6Z';
/** slurp pulls things in, so its tabs point inward */
export const TAB_IN = 'M47.2 15.4Q50 17.8 52.8 15.4L63.6 6.4Q67 3 62.4 3L37.6 3Q33 3 36.4 6.4Z';
/** stroke width of the porcelain edge that keeps an arrow readable where goo lies under it */
export const TAB_EDGE = 6;
export const tabFor = (kind: TileKind): string => (kind === 'slurp' ? TAB_IN : TAB_OUT);

/** Zing sparkle: 100x100 box, white, drawn at ZING_SCALE of the tile side centred on the pip. */
export const ZING = 'M46.6 9Q50 1 53.4 9Q59.2 40.8 91 46.6L91 46.6Q99 50 91 53.4Q59.2 59.2 53.4 91L53.4 91Q50 99 46.6 91Q40.8 59.2 9 53.4L9 53.4Q1 50 9 46.6Q40.8 40.8 46.6 9Z';
export const ZING_SCALE = 0.22;
/** Biscuit crumb: 100x100 box, CRUMB colour, drawn at CRUMB_SCALE of the tile side centred on the pip. */
export const CRUMB_SHAPE = 'M14.5 34.8Q12 20 26.8 17.8L42.1 15.5Q52 14 61.9 12.8L72.1 11.6Q86 10 87.4 23.9L89 40Q90 50 90.3 60L90.5 65Q91 80 76.2 82.6L38.8 89.4Q24 92 21.5 77.2Z';
export const CRUMB_SCALE = 0.17;

/** Bath duck marker (tile.duck): 100x100 box. Fill DUCK_BODY white with an INK stroke of 7 behind it, DUCK_BEAK in DUCK_BEAK_COLOR, DUCK_DETAIL (eye + wing) in INK. */
export const DUCK_BODY = 'M56 12C72 12 82 24 80 38C79 45 75 49 74 53C80 55 88 52 95 47C97 66 86 88 56 88H40C18 88 5 74 6 57C7 52 11 51 14 54C22 60 32 58 36 51C31 46 28 40 29 32C31 20 42 12 56 12Z';
export const DUCK_BEAK = 'M32 28C24 25 12 26 6 33C5 36 7 38 10 39C18 42 28 42 33 40Z';
export const DUCK_DETAIL = 'M50 24A5.500 5.500 0 1 1 50 35A5.500 5.500 0 1 1 50 24ZM44 62C44 60 47 60 48 62C52 71 64 73 72 67C74 66 76 68 75 70C68 82 48 80 44 62Z';
export const DUCK_BEAK_COLOR = '#FF6F2C';
export const DUCK_SCALE = 0.34;

/** Pip geometry as fractions of the tile side. */
export const PIP_CENTRES = [1 / 6, 1 / 2, 5 / 6] as const;
export const PIP_RADIUS = 0.135;
export const TILE_RADIUS = 0.14;
/** height of the hard darker band under a tile */
export const TILE_BAND = 0.07;
