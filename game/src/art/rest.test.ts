import { expect, it, vi } from 'vitest';
import { REST_AFTER, watchRest } from './rest';

it('holds the drawings still after a while and wakes them with a touch', () => {
  vi.useFakeTimers();
  const on: Record<string, () => void> = {}, cls = new Set<string>();
  watchRest({ addEventListener: (t: string, f: unknown) => { on[t] = f as () => void; } }, { add: (c: string) => { cls.add(c); }, remove: (c: string) => { cls.delete(c); } });
  vi.advanceTimersByTime(REST_AFTER - 10); expect(cls.size).toBe(0);
  on.pointerdown(); vi.advanceTimersByTime(REST_AFTER - 10); expect(cls.size).toBe(0);
  vi.advanceTimersByTime(20); expect(cls.has('oz-rest')).toBe(true);
  on.pointerdown(); expect(cls.size).toBe(0);
  vi.useRealTimers();
});
