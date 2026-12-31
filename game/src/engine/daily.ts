const pad = (n: number): string => String(n).padStart(2, '0');
const EPOCH = Date.UTC(2027, 0, 1);

/** The player's local calendar day; both helpers read the date they are given, never the clock. */
export const dailySeed = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** Splat #1 is 1 January 2027. */
export const dailyNumber = (d: Date): number => Math.max(1, Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - EPOCH) / 86_400_000) + 1);
