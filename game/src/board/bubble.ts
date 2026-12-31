/** Finds the best free spot for a speech bubble around the thing it talks about. */
import { clamp } from './util';

export interface Box { x: number; y: number; w: number; h: number }
/** `cost` = how bad it is to cover this box completely */
export interface Cover extends Box { cost: number }
export interface Subject { x: number; y: number; /** half the size of what has to stay visible */ r: number; avoid: Cover[] }
export interface Spot { x: number; y: number; tipX: number; tipY: number; side: number }

/** Above first, then the upper corners and the sides; below is where the finger is. */
const SIDES: readonly [number, number, number][] = [[0, -1, 0], [-1, -1, 0.12], [1, -1, 0.12], [-1, 0, 0.3], [1, 0, 0.3], [-1, 1, 0.9], [1, 1, 0.9], [0, 1, 1.1]];
const GAP = 9;

const shared = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

/** Centre of the bubble when it sits on `side`, pushed inside the room. */
export function spotOn(side: number, w: number, h: number, s: Subject, room: Box): Spot {
  const [dx, dy] = SIDES[side];
  return {
    x: clamp(s.x + dx * (s.r + GAP + w / 2), room.x + w / 2, room.x + room.w - w / 2),
    y: clamp(s.y + dy * (s.r + GAP + h / 2), room.y + h / 2, room.y + room.h - h / 2),
    tipX: s.x + dx * (s.r + 1), tipY: s.y + dy * (s.r + 1), side,
  };
}
export function pickSide(w: number, h: number, s: Subject, room: Box): number {
  let best = 0, low = Infinity;
  for (let i = 0; i < SIDES.length; i++) {
    const p = spotOn(i, w, h, s, room), box = { x: p.x - w / 2, y: p.y - h / 2, w, h };
    const own = shared(box, { x: s.x - s.r, y: s.y - s.r, w: s.r * 2, h: s.r * 2 }) / (w * h);
    let cost = SIDES[i][2] + (own > 0 ? 20 + own * 40 : 0);
    for (const a of s.avoid) cost += (shared(box, a) / (a.w * a.h)) * a.cost;
    if (cost < low - 1e-6) { low = cost; best = i; }
  }
  return best;
}
