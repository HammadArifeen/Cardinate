/** Deep copy of plain JSON data. Several times faster than structuredClone, which matters when previews and bots call it a lot. */
export function clone<T>(v: T): T {
  if (Array.isArray(v)) return v.map(clone) as T;
  if (typeof v !== 'object' || v === null) return v;
  const out: Record<string, unknown> = {};
  for (const k in v) out[k] = clone(v[k]);
  return out as T;
}
