/** Splat Pass: 28-day seasons counted from a fixed Monday, the same for everyone. 30 tiers, no globs or Oozlings on the paid track. */
import type { PassTier, Reward } from '../contract/meta';
import { dayNumber, dayStart } from './time';

export const SEASON_DAYS = 28;
const EPOCH = dayNumber('2026-12-07');
export const PASS_TIERS = 30;
/** Reference player earns ~330 a day, so tier 30 takes about 20 active days. */
export const PASS_TIER_XP = 230;
export const PASS_MAX_XP = PASS_TIERS * PASS_TIER_XP;

const seasonNumber = (day: string) => Math.floor((dayNumber(day) - EPOCH) / SEASON_DAYS) + 1;
export const seasonOf = (day: string) => `s${seasonNumber(day)}`;
/** Timestamp of the local midnight at which the season is over. */
export const seasonEnd = (day: string) => dayStart(EPOCH + seasonNumber(day) * SEASON_DAYS);

const globs = (n: number): Reward => ({ kind: 'globs', n });
const pearls = (n: number): Reward => ({ kind: 'pearls', n });
const freeze: Reward = { kind: 'freeze', n: 1 };

const FREE: Record<number, Reward> = {
  1: globs(80), 3: globs(100), 5: pearls(5), 7: globs(120), 8: freeze, 10: pearls(5), 12: globs(140), 14: globs(160), 15: pearls(5),
  17: globs(180), 19: freeze, 20: { kind: 'skin', id: 'ghost' }, 22: globs(200), 24: globs(220), 25: pearls(5), 27: globs(260), 29: globs(300), 30: pearls(10),
};
const PREMIUM: Record<number, Reward> = {
  1: { kind: 'skin', id: 'rainbow' }, 6: freeze, 13: freeze, 21: freeze, 30: { kind: 'skin', id: 'gold' },
  10: pearls(15), 15: pearls(15), 20: pearls(20), 25: pearls(20),
};

export const passTiers: PassTier[] = Array.from({ length: PASS_TIERS }, (_, i) => {
  const tier = i + 1;
  return { tier, free: FREE[tier] ?? null, premium: PREMIUM[tier] ?? pearls(tier <= 15 ? 5 : 8) };
});

export function passProgress(xp: number): { tier: number; into: number; need: number } {
  const tier = Math.min(PASS_TIERS, Math.floor(xp / PASS_TIER_XP));
  return { tier, into: tier === PASS_TIERS ? PASS_TIER_XP : xp - tier * PASS_TIER_XP, need: PASS_TIER_XP };
}
