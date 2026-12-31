export type Props = Record<string, string | number | boolean>;
export interface TrackedEvent { name: string; at: number; props?: Props }
export type AnalyticsAdapter = (ev: TrackedEvent) => void;

const CAP = 400;
const ring: TrackedEvent[] = [];
let adapter: AnalyticsAdapter | null = null;

function deliver(ev: TrackedEvent) { try { adapter?.(ev); } catch (err) { console.error(err); } }

export function track(name: string, props?: Props) {
  const ev: TrackedEvent = props ? { name, at: Date.now(), props } : { name, at: Date.now() };
  ring.push(ev);
  if (ring.length > CAP) ring.shift();
  deliver(ev);
}
/** Plugs in a real analytics SDK; events recorded so far are replayed into it. */
export function setAnalyticsAdapter(fn: AnalyticsAdapter | null) {
  adapter = fn;
  if (fn) ring.forEach(deliver);
}
export const recentEvents = (): readonly TrackedEvent[] => ring;
