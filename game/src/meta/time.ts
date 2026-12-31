/** Local-calendar helpers. A "day" is always the player's local day written YYYY-MM-DD. */
export const HOUR = 3_600_000;
export const DAY = 24 * HOUR;

const pad = (n: number) => String(n).padStart(2, '0');

export function dayKey(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Days since 1970-01-01 of a calendar day; free of time zones and DST. */
export function dayNumber(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / DAY);
}

export function dayFromNumber(n: number): string {
  return new Date(n * DAY).toISOString().slice(0, 10);
}

export const daysBetween = (from: string, to: string) => dayNumber(to) - dayNumber(from);

/** Local midnight at the start of the given day, as a timestamp. */
export function dayStart(n: number): number {
  const [y, m, d] = dayFromNumber(n).split('-').map(Number);
  return new Date(y, m - 1, d).getTime();
}

export function isDayKey(s: unknown): s is string {
  return typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && dayFromNumberSafe(s) === s;
}
function dayFromNumberSafe(s: string): string {
  const n = dayNumber(s);
  return Number.isFinite(n) ? dayFromNumber(n) : '';
}

/** ISO 8601 week, e.g. 2026-W53. Sorts correctly as text. */
export function weekKey(day: string): string {
  const n = dayNumber(day);
  const weekday = (((n + 3) % 7) + 7) % 7; // 0 = Monday
  const thursday = n - weekday + 3;
  const year = Number(dayFromNumber(thursday).slice(0, 4));
  const week = Math.floor((thursday - dayNumber(`${year}-01-01`)) / 7) + 1;
  return `${year}-W${pad(week)}`;
}
