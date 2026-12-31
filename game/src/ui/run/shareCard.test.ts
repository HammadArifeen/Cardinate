import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.hoisted(() => {
  const noop = () => {};
  Object.assign(globalThis, { document: { hidden: false, documentElement: { style: { setProperty: noop }, classList: { add: noop, remove: noop } }, querySelector: () => null, addEventListener: noop, removeEventListener: noop } });
});
import { clearShot, lastShot, takeBrag, takeShot } from './shareCard';

const shoot = (points: number, tier?: number) => takeShot(() => ({}) as HTMLCanvasElement, points, 0, tier === undefined ? undefined : { tier, size: tier * 10 });
describe('offering to share a big pop', () => {
  beforeEach(clearShot);
  it('waits for a really big one', () => {
    shoot(50, 2);
    expect(takeBrag()).toBeNull();
    shoot(400, 3);
    expect(takeBrag()?.points).toBe(400);
  });
  it('asks once, and again only for a bigger kind of pop', () => {
    shoot(400, 3); takeBrag();
    expect(takeBrag()).toBeNull();
    shoot(600, 3);
    expect(takeBrag()).toBeNull();
    shoot(2000, 4);
    expect(takeBrag()?.pop?.tier).toBe(4);
  });
  it('keeps the best picture, and starts over with a new run', () => {
    shoot(400, 3); shoot(100, 4);
    expect(lastShot()!.points).toBe(400);
    clearShot();
    expect(lastShot()).toBeNull();
    shoot(10, 3);
    expect(takeBrag()).not.toBeNull();
  });
});
