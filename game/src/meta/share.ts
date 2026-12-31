/** Everything that leaves the phone: result grids, share text and dare links. */
import { BRAND, shareBase } from '../contract/brand';
import type { DailyResult } from '../contract/meta';
import { dailyNumber } from '../engine/daily';
import { daysBetween, isDayKey } from './time';

/** The engine owns the count; this takes a 'YYYY-MM-DD' key (noon, so no time zone can shift it). */
export const dailyNumberOf = (day: string) => dailyNumber(new Date(`${day}T12:00:00`));

const isApp = () => !!(globalThis as { Capacitor?: { isNativePlatform?(): boolean } }).Capacitor?.isNativePlatform?.();
/** '' = nowhere to link to (an app without a landing page): share without a link. */
export const linkBase = () => shareBase(isApp());

const TIER_SQUARE = ['🟩', '🟦', '🟪', '🟧', '🟥'];
const EMPTY = '⬜';
const WIDTH = 5;
/** From simulated Dailies: beginner ~2,000, casual ~7,800, good ~8,300, one good Daily in ten passes 15,000. */
const SCORE_STEPS = [1000, 2500, 5000, 9000, 15000];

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
  return [`${BRAND.name} Daily Splat #${dailyNumberOf(r.date)}`, facts.join(' · '), r.grid].join('\n');
}

// ---------- dares: ?dare=<code>, code = <base64url(seed \n score \n name)><4 char checksum> ----------
export const MAX_NAME = 12;
export const MAX_SCORE = 1_000_000_000;
const SEED = /^[A-Za-z0-9:._-]{1,40}$/;

/** What a reader calls one character: a family emoji counts once. */
const letters = (s: string): string[] => (typeof Intl !== 'undefined' && 'Segmenter' in Intl ? Array.from(new Intl.Segmenter().segment(s), (g) => g.segment) : [...s]);
/** A joiner may only sit between two of these. */
const PICTURE = /[\p{Extended_Pictographic}\p{Emoji_Modifier}\uFE0F]/u;
const MAX_NAME_BYTES = 72; // keeps a dare link well inside its length limit
/** Letters, digits, marks, spaces, emoji and mild punctuation of any script; no markup, control or direction characters. */
export function cleanName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const text = raw.slice(0, 200).replace(/<[^>]*>/g, '').replace(/[^\p{L}\p{M}\p{N}\p{Extended_Pictographic}\p{Emoji_Modifier}\u200D ._'!?-]/gu, '')
    .replace(/\s+/g, ' ').trim();
  let out = '', bytes = 0;
  const joined = [...text].filter((c, i, all) => c !== '\u200D' || (PICTURE.test(all[i - 1] ?? '') && PICTURE.test(all[i + 1] ?? ''))).join('');
  for (const g of letters(joined).slice(0, MAX_NAME)) { bytes += new TextEncoder().encode(g).length; if (bytes > MAX_NAME_BYTES) break; out += g; }
  return out.trim();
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

/** The part of a dare that carries everything. Works without any link: it can be typed or pasted into the game. */
export function buildDareCode(seed: string, score: number, name: string): string {
  const safeSeed = seed.replace(/[^A-Za-z0-9:._-]/g, '').slice(0, 40);
  const safeScore = Number.isFinite(score) ? Math.max(0, Math.min(MAX_SCORE, Math.floor(score))) : 0;
  const body = toBase64Url([safeSeed, safeScore, cleanName(name)].join('\n'));
  return body + checksum(body);
}
/** '' when there is nowhere to link to. */
export function buildDareLink(seed: string, score: number, name: string, base = linkBase()): string {
  if (!base) return '';
  const url = new URL(base);
  url.searchParams.set('dare', buildDareCode(seed, score, name));
  return url.toString();
}
/**
 * What opening a dare means today. A dare on the Daily that is still open here is the player's one official try;
 * tomorrow's board (a friend whose day starts earlier) waits, so nobody rehearses a Daily.
 */
export function dareKind(seed: string, today: string, played: boolean): 'official' | 'dare' | 'later' | 'never' {
  if (!isDayKey(seed)) return 'dare';
  const ahead = daysBetween(today, seed);
  return ahead > 1 ? 'never' : ahead === 1 ? 'later' : ahead === 0 && !played ? 'official' : 'dare';
}
/** Finds a dare in whatever was pasted: the bare code, a link, or the whole chat message. */
export function findDare(text: string): { seed: string; score: number; name: string } | null {
  for (const [token] of text.slice(0, 4000).matchAll(/[A-Za-z0-9_-]{10,200}/g)) { const d = readDare(new URLSearchParams({ dare: token })); if (d) return d; }
  return null;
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
