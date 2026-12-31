export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Runs a native call; any rejection, throw or timeout becomes `fallback`. */
export async function guard<T, F>(call: () => Promise<T>, fallback: F, ms = 4000): Promise<T | F> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([call(), new Promise<F>((r) => { timer = setTimeout(() => r(fallback), ms); })]);
  } catch {
    return fallback;
  } finally {
    clearTimeout(timer);
  }
}

/** Listener list whose members can never break each other. */
export class Hub<A extends unknown[]> {
  private subs: ((...a: A) => unknown)[] = [];
  add(cb: (...a: A) => unknown) { this.subs.push(cb); }
  emit(...a: A) { for (const cb of [...this.subs]) this.call(cb, a); }
  /** newest first; stops at the first listener that returns true */
  claim(...a: A): boolean { return [...this.subs].reverse().some((cb) => this.call(cb, a) === true); }
  private call(cb: (...a: A) => unknown, a: A) { try { return cb(...a); } catch (err) { console.error(err); return undefined; } }
}
