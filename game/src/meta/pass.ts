/** Splat Pass: 28-day seasons counted from a fixed Monday, the same for everyone. 30 tiers, no globs or Oozlings on the paid track. */
import type { PassTier, Reward } from '../contract/meta';
import { SKINS } from '../contract/theme';
import { DUPLICATE_SKIN_PEARLS } from './economy';
import { DAY, dayNumber, dayStart } from './time';

export const SEASON_DAYS = 28;
/** The Monday of launch week, so the first players get a whole season. */
const EPOCH = dayNumber('2026-12-28');
export const PASS_TIERS = 30;
/** Reference player earns ~330 a day, so tier 30 takes about 20 active days. */
export const PASS_TIER_XP = 230;
export const PASS_MAX_XP = PASS_TIERS * PASS_TIER_XP;
/** This close to the end the shop says out loud how little is left... */
export const PASS_WARN_MS = 7 * DAY;
/** ...and this close it stops selling the season at all. */
export const PASS_STOP_MS = 3 * DAY;

const seasonNumber = (day: string) => Math.floor((dayNumber(day) - EPOCH) / SEASON_DAYS) + 1;
export const seasonOf = (day: string) => `s${seasonNumber(day)}`;
/** `s3` -> 3 */
export const seasonNo = (season: string) => Number(season.slice(1)) || 1;
/** Timestamp of the local midnight at which the season is over. */
export const seasonEnd = (day: string) => dayStart(EPOCH + seasonNumber(day) * SEASON_DAYS);

const globs = (n: number): Reward => ({ kind: 'globs', n });
const pearls = (n: number): Reward => ({ kind: 'pearls', n });
const freeze: Reward = { kind: 'freeze', n: 1 };

/** Skins of each season: free tier 20, premium tier 1, premium tier 30. No skin is on two seasons in a row; after the last set the list starts over. */
const SEASON_SKINS: readonly (readonly [string, string, string])[] = [
  ['ghost', 'rainbow', 'gold'],
  ['toothpaste', 'squid', 'oyster'],
  ['mustard', 'beetle', 'velvet'],
];
/** A skin this build cannot draw pays `instead`, so no tier is ever empty. */
const skin = (id: string, instead: Reward): Reward => (SKINS.some((k) => k.id === id) ? { kind: 'skin', id } : instead);

const FREE: Record<number, Reward> = {
  1: globs(80), 3: globs(100), 5: pearls(5), 7: globs(120), 8: freeze, 10: pearls(5), 12: globs(140), 14: globs(160), 15: pearls(5),
  17: globs(180), 19: freeze, 22: globs(200), 24: globs(220), 25: pearls(5), 27: globs(260), 29: globs(300), 30: pearls(10),
};
const PREMIUM: Record<number, Reward> = { 6: freeze, 13: freeze, 21: freeze, 10: pearls(15), 15: pearls(15), 20: pearls(20), 25: pearls(20) };

const built = new Map<string, PassTier[]>();
export function passTiersOf(season: string): PassTier[] {
  let tiers = built.get(season);
  if (!tiers) {
    const n = SEASON_SKINS.length, [mid, first, last] = SEASON_SKINS[(((seasonNo(season) - 1) % n) + n) % n];
    const free: Record<number, Reward> = { ...FREE, 20: skin(mid, globs(300)) }, premium: Record<number, Reward> = { ...PREMIUM, 1: skin(first, pearls(DUPLICATE_SKIN_PEARLS)), 30: skin(last, pearls(DUPLICATE_SKIN_PEARLS)) };
    tiers = Array.from({ length: PASS_TIERS }, (_, i) => ({ tier: i + 1, free: free[i + 1] ?? null, premium: premium[i + 1] ?? pearls(i < 15 ? 5 : 8) }));
    built.set(season, tiers);
  }
  return tiers;
}

export function passProgress(xp: number): { tier: number; into: number; need: number } {
  const tier = Math.min(PASS_TIERS, Math.floor(xp / PASS_TIER_XP));
  return { tier, into: tier === PASS_TIERS ? PASS_TIER_XP : xp - tier * PASS_TIER_XP, need: PASS_TIER_XP };
}
