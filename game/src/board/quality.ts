/** Goo resolution on slow GPUs. A step down has to earn its keep: when it does not make frames shorter, the frame rate is
    capped from outside (iPhone Low Power Mode, battery savers) and the sharp picture comes back. */
const WINDOW = 40, SLOW = 27, FLOOR = 0.7, STEP = 0.15, WARMUP = 5;

export class Quality {
  scale = 1;
  private n = 0; private sum = 0; private sq = 0; private skip = WARMUP;
  /** average before the last step down, while that step is on trial */
  private before = 0;
  private capped = false;

  private restart() { this.n = 0; this.sum = 0; this.sq = 0; this.skip = WARMUP; }
  /** One busy frame took `ms`. */
  feed(ms: number) {
    if (this.capped || ms > 250) return;
    if (this.skip > 0) { this.skip--; return; }
    this.n++; this.sum += ms; this.sq += ms * ms;
    if (this.n < WINDOW) return;
    const avg = this.sum / this.n, spread = Math.sqrt(Math.max(0, this.sq / this.n - avg * avg)), trial = this.before;
    this.restart(); this.before = 0;
    if (trial && avg > trial * 0.92) { this.scale = Math.min(1, this.scale + STEP); this.capped = true; return; }
    if (avg <= SLOW || this.scale <= FLOOR + 0.01) return;
    if (Math.abs(avg - 33.3) < 1.2 && spread < 2) { this.capped = true; return; } // ticking like a clock: a 30 Hz cap
    this.before = avg;
    this.scale = Math.max(FLOOR, this.scale - STEP);
  }
  /** A new stage gets another chance at a sharper picture. */
  retry() { if (this.scale < 1) this.scale = Math.min(1, this.scale + STEP); this.capped = false; this.before = 0; this.restart(); }
}
