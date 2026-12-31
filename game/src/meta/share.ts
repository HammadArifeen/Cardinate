/** Everything that leaves the phone: result grids, share text and dare links. */
import { BRAND } from '../contract/brand';
import type { DailyResult } from '../contract/meta';
import { dayNumber } from './time';

const FIRST_DAILY = dayNumber('2027-01-01');
/** Same count as engine.dailyNumber (checked by a test): Splat #1 is 1 January 2027. */
export const dailyNumberOf = (day: string) => Math.max(1, dayNumber(day) - FIRST_DAILY + 1);

const TIER_SQUARE = ['🟩', '🟦', '🟪', '🟧', '🟥'];
const EMPTY = '⬜';
const WIDTH = 5;
/** From simulated Dailies: careless ~680, sound ~1,350, patient ~2,400, best of the bots ~3,100. */
const SCORE_STEPS = [300, 800, 1600, 3000, 5000];

/** One row per pop, longer and hotter for bigger ones, then a yellow score row. */
export function buildGrid(popTiers: number[], score: number): string {
  const row = (square: string, n: number) => square.repeat(n) + EMPTY.repeat(WIDTH - n);
  const rows = popTiers.slice(0, 6).map((t) => {
    const tier = Math.max(0, Math.min(WIDTH - 1, Math.floor(t)));
    return row(TIER_SQUARE[tier], tier + 1);
  });
  rows.push(row('🟨', SCORE_STEPS.filter((s) => score >= s).length));
  return rows.join('\n');
}

export function buildShareText(r: DailyResult, streak: number): string {
  const facts = [`${r.score.toLocaleString('en-US')} pts`, `goo of ${r.biggestGoo}`];
  if (streak > 1) facts.push(`${streak} day streak`);
  return [`${BRAND.name} Daily Splat #${dailyNumberOf(r.date)}`, facts.join(' · '), r.grid, BRAND.shareUrl].join('\n');
}

// ---------- dares: ?dare=<base64url(seed \n score \n name)><4 char checksum> ----------
export const MAX_NAME = 12;
export const MAX_SCORE = 1_000_000_000;
const SEED = /^[A-Za-z0-9:._-]{1,40}$/;

/** Letters, digits, marks, spaces and mild punctuation of any script; no markup, control or direction characters. */
export function cleanName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const text = raw.slice(0, 200).replace(/<[^>]*>/g, '').replace(/[^\p{L}\p{M}\p{N}\p{Extended_Pictographic} ._'!?-]/gu, '').replace(/\s+/g, ' ').trim();
  return [...text].slice(0, MAX_NAME).join('').trim();
}

function checksum(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return ((h ^ (h >>> 15)) >>> 0).toString(36).padStart(7, '0').slice(-4);
}

function toBase64Url(s: string): string {
  const bytes = new TextEncoder().encode(s);
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function fromBase64Url(s: string): string {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

export function buildDareLink(seed: string, score: number, name: string): string {
  const safeSeed = seed.replace(/[^A-Za-z0-9:._-]/g, '').slice(0, 40);
  const safeScore = Number.isFinite(score) ? Math.max(0, Math.min(MAX_SCORE, Math.floor(score))) : 0;
  const body = toBase64Url([safeSeed, safeScore, cleanName(name)].join('\n'));
  const url = new URL(BRAND.shareUrl);
  url.searchParams.set('dare', body + checksum(body));
  return url.toString();
}

export function readDare(p: URLSearchParams): { seed: string; score: number; name: string } | null {
  const token = p.get('dare');
  if (!token || token.length > 200 || !/^[A-Za-z0-9_-]{6,}$/.test(token)) return null;
  const body = token.slice(0, -4);
  if (checksum(body) !== token.slice(-4)) return null;
  try {
    const parts = fromBase64Url(body).split('\n');
    if (parts.length !== 3) return null;
    const [seed, score, name] = parts;
    if (!SEED.test(seed) || !/^\d{1,10}$/.test(score) || Number(score) > MAX_SCORE) return null;
    return { seed, score: Number(score), name: cleanName(name) || 'A friend' };
  } catch {
    return null;
  }
}
