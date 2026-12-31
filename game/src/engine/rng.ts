/** mulberry32 with its state living in RunState.rng. */
export interface HasRng { rng: number }

export function hashSeed(seed: string): number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

export function rand(s: HasRng): number {
  s.rng = (s.rng + 0x6d2b79f5) >>> 0;
  let t = s.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const int = (s: HasRng, n: number): number => Math.floor(rand(s) * n);
export const chance = (s: HasRng, p: number): boolean => rand(s) < p;
export const pick = <T>(s: HasRng, a: readonly T[]): T => a[int(s, a.length)];

export function shuffle<T>(s: HasRng, a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = int(s, i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function weighted<T>(s: HasRng, items: readonly T[], weight: (t: T) => number): T {
  let r = rand(s) * items.reduce((sum, i) => sum + weight(i), 0);
  for (const i of items) {
    r -= weight(i);
    if (r < 0) return i;
  }
  return items[items.length - 1];
}
