import { describe, expect, it, vi } from 'vitest';
import { Board } from './board';
import { pickSide, spotOn, type Cover, type Subject } from './bubble';
import { Fx } from './fx';
import { Input } from './input';
import { computeLayout } from './layout';
import { Quality } from './quality';

const room = { x: 6, y: 2, w: 378, h: 600 };
const box = (side: number, w: number, h: number, s: Subject) => { const p = spotOn(side, w, h, s, room); return { x: p.x - w / 2, y: p.y - h / 2, w, h }; };
const meets = (a: { x: number; y: number; w: number; h: number }, b: typeof a) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe('speech bubble', () => {
  const at = (cx: number, cy: number, avoid: Cover[] = []): Subject => ({ x: 40 + cx * 70, y: 50 + cy * 70, r: 35, avoid });
  const tile = (cx: number, cy: number, cost: number): Cover => ({ x: 5 + cx * 70, y: 15 + cy * 70, w: 70, h: 70, cost });

  it('sits above when there is room', () => expect(pickSide(90, 45, at(2, 2), room)).toBe(0));
  it('stays inside the board area and off the target cell, in every cell', () => {
    for (let c = 0; c < 25; c++) for (const [w, h] of [[70, 40], [150, 56], [210, 60]]) {
      const s = at(c % 5, (c / 5) | 0), b = box(pickSide(w, h, s, room), w, h, s);
      expect(b.x).toBeGreaterThanOrEqual(room.x); expect(b.x + w).toBeLessThanOrEqual(room.x + room.w + 1e-6);
      expect(b.y).toBeGreaterThanOrEqual(room.y);
      expect(meets(b, { x: s.x - s.r, y: s.y - s.r, w: 70, h: 70 })).toBe(false);
    }
  });
  it('leaves the tile that is about to join in view', () => {
    const joined = tile(2, 1, 6), s = at(2, 2, [joined, { ...tile(2, 3, 1.5) }]);
    expect(meets(box(pickSide(100, 56, s, room), 100, 56, s), joined)).toBe(false);
  });
});

describe('goo resolution', () => {
  const run = (q: Quality, ms: (i: number) => number, n = 45) => { for (let i = 0; i < n; i++) q.feed(ms(i)); };
  it('stays sharp at full speed', () => { const q = new Quality(); run(q, () => 16.7, 400); expect(q.scale).toBe(1); });
  it('does not blur for a 30 Hz cap', () => { const q = new Quality(); run(q, () => 33.3, 400); expect(q.scale).toBe(1); });
  it('takes a step back when it did not help', () => {
    const q = new Quality(), jitter = (i: number) => (i % 2 ? 26 : 42);
    run(q, jitter); expect(q.scale).toBeCloseTo(0.85);
    run(q, jitter); expect(q.scale).toBe(1);
    run(q, jitter, 400); expect(q.scale).toBe(1);
  });
  it('keeps a step that did help, and never goes under 0.7', () => {
    const q = new Quality();
    for (let i = 0; i < 600; i++) q.feed(30 * q.scale ** 2 * 1.9 + (i % 3) * 3);
    expect(q.scale).toBeCloseTo(0.7);
    q.retry(); expect(q.scale).toBeCloseTo(0.85);
  });
  it('ignores the gap after a pause', () => { const q = new Quality(); run(q, () => 900, 400); expect(q.scale).toBe(1); });
});

describe('numbers in the air', () => {
  it('a new count sends the old number to the tube, and later ones do not land on each other', () => {
    vi.stubGlobal('Path2D', class {});
    const fx = new Fx();
    const old = fx.float('+40', 200, 200, 40, '#fff');
    fx.update(0.016);
    fx.hurry(200, -40);
    for (let i = 0; i < 20; i++) fx.update(0.016);
    expect(old.on).toBe(false);
    const a = fx.float('+12', 200, 200, 40, '#fff'), b = fx.float('+30', 205, 204, 40, '#fff');
    fx.dodge(b, b.text, 20);
    expect(Math.abs(b.y - a.y)).toBeGreaterThanOrEqual(40);
    vi.unstubAllGlobals();
  });
});

describe('touch', () => {
  const setup = (stage: object, running = false) => {
    const on: Record<string, (e: unknown) => void> = {}, win: Record<string, () => void> = {}, placed: number[] = [];
    vi.stubGlobal('window', { addEventListener: (t: string, f: () => void) => { win[t] = f; } });
    const l = computeLayout(390, 663, 1);
    const actor = { x: 0, y: 0, nodes: [], where: 'hand', over: false };
    const b = {
      host: { addEventListener: (t: string, f: (e: unknown) => void) => { on[t] = f; }, getBoundingClientRect: () => ({ left: 0, top: 0 }), setPointerCapture() {} },
      l, enabled: true, targeting: null, hand: [actor], grid: Array(25).fill(null) as unknown[], sim: { actors: [] }, player: { running }, latest: { stage: { plays: 5, pops: 1, ...stage } },
      slotOf: () => 200, handScale: () => 1, cue() {}, wake() {}, regroup() {}, home: () => [0, 0],
      opts: { onPlace: (i: number) => placed.push(i), previewPlace: () => ({ ok: true, links: [], groupPips: [], size: 0, mult: 1, points: 0 }) },
    };
    const input = new Input(b as never);
    const e = (x: number, y: number, more = {}) => ({ clientX: x, clientY: y, pointerId: 1, pointerType: 'touch', isPrimary: true, button: 0, ...more });
    const lift = () => { on.pointerdown(e(200, l.trayY + 30)); on.pointermove(e(200, l.trayY)); };
    const dropOn = (cell: number) => { lift(); const x = l.bx + l.cell * ((cell % 5) + 0.5), y = l.by + l.cell * (((cell / 5) | 0) + 0.5); Object.assign(actor, { x, y }); on.pointerup(e(x, y)); return input.bubble.on ? input.bubble.big : null; };
    return { b, on, win, input, e, lift, dropOn, l, placed };
  };
  it('says why a drop was refused', () => {
    expect(setup({ plays: 0 }).dropOn(12)).toBe('No plays left');
    const taken = setup({}); taken.b.grid[12] = {}; expect(taken.dropOn(12)).toBe('That spot is taken');
    const full = setup({}); full.b.grid.fill({}); expect(full.dropOn(12)).toBe('Board full, pop some goo');
    expect(setup({}, true).dropOn(12)).toBe('Wait for the goo to settle');
  });
  it('says nothing when the tile is just put back', () => { const t = setup({}); expect(t.dropOn(27)).toBe(null); expect(t.placed).toEqual([]); });
  it('drops the drag when the finger-up never arrives', () => {
    for (const lose of ['blur', 'capture', 'second'] as const) {
      const t = setup({});
      t.lift();
      expect(t.input.drag?.stage).toBe('live');
      if (lose === 'blur') t.win.blur(); else if (lose === 'capture') t.on.lostpointercapture(t.e(0, 0)); else t.on.pointerdown(t.e(5, 5, { pointerId: 2 }));
      expect(t.input.drag?.stage, lose).toBe('back');
      expect(t.placed).toEqual([]);
    }
  });
  it('a second finger does not disturb the first', () => { const t = setup({}); t.lift(); t.on.pointerdown(t.e(5, 5, { pointerId: 2, isPrimary: false })); expect(t.input.drag?.stage).toBe('live'); });
});

it('tiles end up on their cells when the board changed size while they were moving', () => {
  const a = { cell: 7, x: 3, y: 4, s: 1.2, sx: 0.8, sy: 1, rot: 0.3, held: false }, grid: unknown[] = Array(25).fill(null);
  grid[7] = a;
  Board.prototype.rest.call({ grid, home: (i: number) => [i * 10, i * 20], wake() {} } as never);
  expect(a).toMatchObject({ x: 70, y: 140, s: 1, sx: 1, sy: 1, rot: 0 });
});
