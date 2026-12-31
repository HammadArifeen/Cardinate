export const TAU = Math.PI * 2;
export const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const rnd = (a = 1, b?: number) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
/** frame-rate independent approach factor */
export const chase = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

export type Ease = (t: number) => number;
export const linear: Ease = (t) => t;
export const inQuad: Ease = (t) => t * t;
export const inCubic: Ease = (t) => t * t * t;
export const outCubic: Ease = (t) => 1 - (1 - t) ** 3;
export const inOut: Ease = (t) => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t));
export const back = (s: number): Ease => (t) => 1 + (s + 1) * (t - 1) ** 3 + s * (t - 1) ** 2;
export const outBack = back(1.7);
export const outBackBig = back(3);
export const inBack: Ease = (t) => 2.7 * t * t * t - 1.7 * t * t;
/** 0→1→0 */
export const hump: Ease = (t) => Math.sin(Math.PI * t);

export type RGB = [number, number, number];
export function rgb(hex: string): RGB {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
export function mix(a: string, b: string, t: number): string {
  const x = rgb(a), y = rgb(b);
  return '#' + x.map((v, i) => Math.round(lerp(v, y[i], t) * 255).toString(16).padStart(2, '0')).join('');
}

interface Tween { t: number; d: number; fn: ((k: number) => void) | null; ease: Ease; done: () => void }

/** Virtual clock for scripted animation. clear() drops everything unresolved, so aborted scripts never resume. */
export class Timeline {
  rate = 1;
  private list: Tween[] = [];
  get active() { return this.list.length > 0; }
  tween(ms: number, fn: ((k: number) => void) | null, ease: Ease = linear): Promise<void> {
    if (ms <= 0) { fn?.(1); return Promise.resolve(); }
    fn?.(ease(0));
    return new Promise((done) => this.list.push({ t: 0, d: ms, fn, ease, done }));
  }
  wait(ms: number) { return this.tween(ms, null); }
  update(dt: number) {
    const n = this.list.length;
    let ended = false;
    for (let i = 0; i < n; i++) {
      const w = this.list[i];
      w.t += dt * this.rate;
      const k = w.t >= w.d ? 1 : w.t / w.d;
      w.fn?.(w.ease(k));
      if (k === 1) ended = true;
    }
    if (!ended) return;
    let j = 0;
    const over: Tween[] = [];
    for (const w of this.list) (w.t >= w.d) ? over.push(w) : (this.list[j++] = w);
    this.list.length = j;
    for (const w of over) w.done();
  }
  clear() { this.list.length = 0; }
}
