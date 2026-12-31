import { FIRST_DAILY } from '../contract/brand';

const pad = (n: number): string => String(n).padStart(2, '0');
const EPOCH = Date.parse(`${FIRST_DAILY}T00:00:00Z`);

/** The player's local calendar day; both helpers read the date they are given, never the clock. */
export const dailySeed = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** Splat #1 is FIRST_DAILY. Earlier days only happen on a wrong clock and also read 1, never 0 or less. */
export const dailyNumber = (d: Date): number => Math.max(1, Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - EPOCH) / 86_400_000) + 1);
