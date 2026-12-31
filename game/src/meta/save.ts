/** Profile shape, repair and migration, plus the debounced writer. Nothing here knows the rules of the game. */
import { SKINS } from '../contract/theme';
import type { DailyResult, PassTier, Profile, Quest, Settings } from '../contract/meta';
import type { CleanerId, CompanionId, MutationId, RunPhase, RunState, Tile, TileKind } from '../contract/types';
import type { ProductId } from '../contract/api';
import { engine } from '../engine';
import { COMPANION_IDS, MAX_COMPANION_LEVEL, MAX_FREEZES, PRODUCT_GRANTS, levelForXp } from './economy';
import { cleanName } from './share';
import { isDayKey } from './time';

export interface Storage { get(k: string): Promise<string | null>; set(k: string, v: string): Promise<void>; remove(k: string): Promise<void> }
export const KEYS = { profile: 'meta.profile', backup: 'meta.profile.bak', run: 'meta.run' } as const;
/** Names the one tab (or app start) that may write. The newest one takes it; see Writer. */
export const OWNER = 'meta.owner';
export const SAVE_VERSION = 1;
export const MAX_RESULTS = 60;

export type PassSave = Omit<Profile['pass'], 'season'>;
/** Bookkeeping that is saved but not part of the public profile. */
export interface Ledger {
  /** passes of other seasons, so a wrong clock can never cost a paid track */
  passes: Record<string, PassSave>;
  /** identity of the last paid run: a crash on the result screen cannot pay twice */
  lastRun: string;
  /** what the run in progress has met so far */
  met: { seed: string; bosses: string[]; mutations: MutationId[] };
}
export interface Save { profile: Profile; ledger: Ledger }

export function freshLedger(): Ledger {
  return { passes: {}, lastRun: '', met: { seed: '', bosses: [], mutations: [] } };
}

export function freshProfile(now: number): Profile {
  return {
    v: 1, createdAt: now,
    settings: { music: 0.7, sfx: 1, haptics: true, reducedMotion: false, fast: false, notifications: false, name: '' },
    globs: 0, pearls: 0, xp: 0, level: 1,
    companions: { blip: { level: 1 } }, equipped: 'blip', skins: ['classic'], skin: 'classic',
    runs: 0, wins: 0, grimeUnlocked: 0, bestScore: 0, bestGoo: 0, bestPop: 0, bestStage: 0,
    tutorialDone: false, seenHints: [], seenMutations: [], beatenCleaners: {},
    daily: { last: null, streak: 0, bestStreak: 0, freezes: 1, results: [] },
    quests: { day: '', list: [], weekDone: 0, weekKey: '', weekClaimed: false },
    pass: { season: '', xp: 0, premium: false, claimedFree: [], claimedPremium: [] },
    tank: { lastCollect: now },
    noAds: false, purchases: [], lastInterstitial: 0, claimedLevels: [], unread: [],
  };
}

type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Raw) : {});
const int = (v: unknown, d: number, max = Number.MAX_SAFE_INTEGER) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : d);
const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);
const str = (v: unknown, d: string) => (typeof v === 'string' ? v : d);
const texts = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string'))] : []);
const ints = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter((x): x is number => Number.isInteger(x) && x > 0))] : []);
const day = (v: unknown) => (isDayKey(v) ? v : null);

const volume = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : d);
export function cleanSettings(raw: unknown, d: Settings): Settings {
  const s = obj(raw);
  return {
    music: volume(s.music, d.music), sfx: volume(s.sfx, d.sfx), haptics: bool(s.haptics, d.haptics), reducedMotion: bool(s.reducedMotion, d.reducedMotion),
    fast: bool(s.fast, d.fast), notifications: bool(s.notifications, d.notifications), name: 'name' in s ? cleanName(s.name) : d.name,
  };
}

function reward(v: unknown): PassTier['free'] {
  const r = obj(v);
  if (r.kind === 'globs' || r.kind === 'pearls' || r.kind === 'xp' || r.kind === 'freeze') return { kind: r.kind, n: int(r.n, 0, 10_000) };
  return null;
}
function quests(v: unknown): Quest[] {
  if (!Array.isArray(v)) return [];
  return v.map(obj).flatMap((q) => {
    const rw = reward(q.reward);
    return rw && typeof q.id === 'string' && typeof q.text === 'string' && int(q.need, 0) > 0
      ? [{ id: q.id, text: q.text, need: int(q.need, 1), have: int(q.have, 0, int(q.need, 1)), reward: rw, claimed: bool(q.claimed, false) }] : [];
  }).slice(0, 3);
}
function results(v: unknown): DailyResult[] {
  if (!Array.isArray(v)) return [];
  return v.map(obj).flatMap((r) => (isDayKey(r.date)
    ? [{ date: r.date, score: int(r.score, 0), biggestGoo: int(r.biggestGoo, 0), pops: Array.isArray(r.pops) ? r.pops.map((t) => int(t, 0, 4)) : [], grid: str(r.grid, '') }] : [])).slice(-MAX_RESULTS);
}
function passSave(v: unknown): PassSave {
  const p = obj(v);
  return { xp: int(p.xp, 0), premium: bool(p.premium, false), claimedFree: ints(p.claimedFree), claimedPremium: ints(p.claimedPremium) };
}

/** Accepts anything and returns a legal profile, keeping every field that makes sense. */
export function repairProfile(raw: unknown, now: number): Profile {
  const r = obj(raw), d = freshProfile(now);
  const companions: Profile['companions'] = { blip: { level: 1 } };
  for (const id of COMPANION_IDS) {
    const c = obj(r.companions)[id];
    if (c) companions[id] = { level: Math.max(1, int(obj(c).level, 1, MAX_COMPANION_LEVEL)) };
  }
  const skins = [...new Set(['classic', ...texts(r.skins)])].filter((id) => SKINS.some((s) => s.id === id));
  const xp = int(r.xp, 0);
  const daily = obj(r.daily), q = obj(r.quests), pass = obj(r.pass);
  const streak = int(daily.streak, 0);
  const beaten: Profile['beatenCleaners'] = {};
  for (const [id, n] of Object.entries(obj(r.beatenCleaners))) if (int(n, 0) > 0) beaten[id as CleanerId] = int(n, 0);
  return {
    v: 1, createdAt: int(r.createdAt, now), settings: cleanSettings(r.settings, d.settings),
    globs: int(r.globs, 0), pearls: int(r.pearls, 0), xp, level: levelForXp(xp),
    companions, equipped: companions[r.equipped as CompanionId] ? (r.equipped as CompanionId) : 'blip',
    skins, skin: skins.includes(str(r.skin, '')) ? str(r.skin, '') : 'classic',
    runs: int(r.runs, 0), wins: int(r.wins, 0), grimeUnlocked: int(r.grimeUnlocked, 0, 11),
    bestScore: int(r.bestScore, 0), bestGoo: int(r.bestGoo, 0), bestPop: int(r.bestPop, 0), bestStage: int(r.bestStage, 0),
    tutorialDone: bool(r.tutorialDone, false), seenHints: texts(r.seenHints), seenMutations: texts(r.seenMutations) as MutationId[], beatenCleaners: beaten,
    daily: { last: day(daily.last), streak, bestStreak: Math.max(streak, int(daily.bestStreak, 0)), freezes: int(daily.freezes, 1, MAX_FREEZES), results: results(daily.results) },
    quests: { day: day(q.day) ?? '', list: quests(q.list), weekDone: int(q.weekDone, 0), weekKey: /^\d{4}-W\d\d$/.test(str(q.weekKey, '')) ? str(q.weekKey, '') : '', weekClaimed: bool(q.weekClaimed, false) },
    pass: { season: /^s-?\d+$/.test(str(pass.season, '')) ? str(pass.season, '') : '', ...passSave(pass) },
    tank: { lastCollect: int(obj(r.tank).lastCollect, now) },
    noAds: bool(r.noAds, false), purchases: texts(r.purchases).filter((p) => p in PRODUCT_GRANTS) as ProductId[], lastInterstitial: int(r.lastInterstitial, 0),
    claimedLevels: ints(r.claimedLevels), unread: texts(r.unread),
  };
}

function repairLedger(raw: unknown): Ledger {
  const r = obj(raw), met = obj(r.met);
  const passes: Ledger['passes'] = {};
  for (const [season, p] of Object.entries(obj(r.passes))) if (/^s-?\d+$/.test(season)) passes[season] = passSave(p);
  return { passes, lastRun: str(r.lastRun, ''), met: { seed: str(met.seed, ''), bosses: texts(met.bosses), mutations: texts(met.mutations) as MutationId[] } };
}

interface Envelope { v: number; profile: unknown; ledger: unknown }
/** MIGRATIONS[n] turns a version n save into version n + 1. Add an entry whenever SAVE_VERSION goes up. */
export const MIGRATIONS: Record<number, (e: Envelope) => Envelope> = {};

/** null = not a save at all (cut off, scrambled, empty): the caller tries the backup. */
export function decodeSave(text: string | null, now: number, migrations = MIGRATIONS, version = SAVE_VERSION): Save | null {
  if (!text) return null;
  try {
    let e = JSON.parse(text) as Envelope;
    if (!e || typeof e !== 'object' || typeof e.v !== 'number' || !e.profile || typeof e.profile !== 'object') return null;
    while (e.v < version && migrations[e.v]) e = { ...migrations[e.v](e), v: e.v + 1 };
    return { profile: repairProfile(e.profile, now), ledger: repairLedger(e.ledger) };
  } catch {
    return null;
  }
}
export const encodeSave = (s: Save) => JSON.stringify({ v: SAVE_VERSION, profile: s.profile, ledger: s.ledger });

const PHASES: Record<RunPhase['t'], 1> = { stage: 1, draft: 1, mutation: 1, doors: 1, shop: 1, lab: 1, event: 1, won: 1, over: 1 };
const KINDS: Record<TileKind, 1> = { plain: 1, spinR: 1, spinL: 1, shove: 1, slurp: 1, spill: 1, spark: 1 };
const MODES: Record<RunState['mode'], 1> = { run: 1, daily: 1, practice: 1, dare: 1 };
const goodTile = (t: Tile | null | undefined) => t == null || (t.kind in KINDS && Array.isArray(t.pips) && t.pips.length === 9 && t.pips.every((p) => p >= 0 && p <= 4) && Array.isArray(t.lit) && Array.isArray(t.dirs));
/** Every name in the save still means something in this build. An update may have dropped a mutation or renamed an Oozling. */
function known(s: RunState): boolean {
  const { stage: st, phase: p } = s, m = (id: MutationId) => id in engine.mutations;
  return s.mode in MODES && s.ability.companion in engine.companions && s.mutations.every((x) => m(x.id)) && p.t in PHASES
    && (!st.cleaner || (st.cleaner.id in engine.cleaners && (!st.cleaner.intent || st.cleaner.intent.power in engine.cleaners)))
    && [s.deck, st.board, st.hand, st.drawPile, st.discard].every((l) => Array.isArray(l) && l.every(goodTile))
    && (p.t !== 'mutation' || p.options.every(m)) && (p.t !== 'draft' || p.options.every(goodTile))
    && (p.t !== 'shop' || p.items.every((i) => goodTile(i.tile) && (!i.mutation || m(i.mutation))));
}

export function decodeRun(text: string | null): RunState | null {
  if (!text) return null;
  try {
    const s = JSON.parse(text) as RunState;
    const ok = s && s.v === 1 && typeof s.seed === 'string' && typeof s.rng === 'number' && Array.isArray(s.deck) && Array.isArray(s.mutations)
      && s.stage && Array.isArray(s.stage.board) && s.stage.board.length === 25 && Array.isArray(s.stage.hand) && s.phase && typeof s.phase.t === 'string' && s.stats && s.ability;
    return ok && known(s) ? s : null;
  } catch {
    return null;
  }
}

/**
 * Collects changes for a moment, then writes. Writes never overlap; a failed one stays dirty and is retried with the next.
 * The profile always goes first: a finished run leaves the disk only once its reward is on it.
 */
export class Writer {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private dirty = new Map<string, () => string | null>();
  private chain: Promise<void> = Promise.resolve();
  private last = new Map<string, string>();
  constructor(private store: Storage, private allowed: () => Promise<boolean> = async () => true, private delay = 400) {}

  /** `text` is read when the write happens; null deletes the key. */
  put(key: string, text: () => string | null): void {
    this.dirty.set(key, text);
    this.timer ??= setTimeout(() => void this.flush(), this.delay);
  }
  /** Tells the writer what a good copy on disk looks like. */
  known(key: string, text: string): void { this.last.set(key, text); }

  flush(): Promise<void> {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.chain = this.chain.then(async () => {
      if (!this.dirty.size) return;
      // Another tab has taken over: what this one still holds is out of date.
      if (!(await this.allowed())) { this.dirty.clear(); return; }
      const batch = [...this.dirty].sort(([a], [b]) => Number(b === KEYS.profile) - Number(a === KEYS.profile));
      this.dirty.clear();
      let unpaid = false;
      for (const [key, read] of batch) {
        try {
          const text = read();
          if (text === null && unpaid) throw new Error('reward not on disk yet');
          if (text === null) await this.store.remove(key);
          else if (text !== this.last.get(key)) {
            // The previous good profile moves to the backup first, so a write cut short always leaves one readable copy.
            const previous = this.last.get(key);
            if (key === KEYS.profile && previous) await this.store.set(KEYS.backup, previous);
            await this.store.set(key, text);
          }
          if (text === null) this.last.delete(key); else this.last.set(key, text);
        } catch {
          if (key === KEYS.profile) unpaid = true;
          if (!this.dirty.has(key)) this.dirty.set(key, read);
        }
      }
    });
    return this.chain;
  }
  async wipe(): Promise<void> {
    this.dirty.clear();
    await this.flush();
    this.last.clear();
    await Promise.all(Object.values(KEYS).map((k) => this.store.remove(k)));
  }
}
