/** Meta-progression: owns the profile, the clock rules and every payout. */
import { computed, signal } from '@preact/signals';
import type { ProductId } from '../contract/api';
import type { DailyResult, Feature, MetaApi, Profile, Reward, RunSummary } from '../contract/meta';
import type { MutationId, RunState } from '../contract/types';
import {
  AD_FREE_RUNS, AD_GAP_MS, DAILY_PASS_XP, DAILY_XP, DUPLICATE_SKIN_PEARLS, FEATURE_LEVEL, FIRST_RUN_MIN_GLOBS, HATCH, MAX_FREEZES, PERMANENT, PRODUCT_GRANTS, QUEST_PASS_XP, GRIME_WIN_PEARLS,
  SKIN_PRICE, TANK_HOURS, TANK_OPENING_HOURS, WEEKLY_NEED, WEEKLY_REWARD, dailyReward, friendlyPay, levelCost, levelForXp, levelReward, mutationsAt, runPay, tankRate, wonRun, xpForLevel,
} from './economy';
import type { Pay } from './economy';
import { PASS_MAX_XP, PASS_STOP_MS, passProgress, passTiersOf, seasonEnd, seasonNo, seasonOf } from './pass';
import { featOf, progressQuest, rollQuests } from './quests';
import { KEYS, MAX_RESULTS, OWNER, Writer, cleanSettings, decodeRun, decodeSave, encodeSave, freshLedger, freshProfile } from './save';
import type { Ledger, Storage } from './save';
import { buildDareLink, buildGrid, buildShareText, readDare } from './share';
import { HOUR, dayFromNumber, dayKey, dayNumber, daysBetween, isDayKey, weekKey } from './time';

export { PRODUCT_GRANTS, WEEKLY_NEED, WEEKLY_REWARD, dailyReward, levelReward } from './economy';
export { PASS_STOP_MS, PASS_WARN_MS, seasonNo } from './pass';
export { dailyNumberOf, dareKind, findDare } from './share';

/** A clock that is this many days behind our records was wrong before, not now. Less is just travel. */
const CLOCK_SLACK_DAYS = 2;
/** A half-played Daily can be finished for this long; after that it is thrown away. */
export const DAILY_KEEPS_DAYS = 7;
const FEATURES = Object.keys(FEATURE_LEVEL) as Feature[];

let now: () => number = Date.now;
let store: Storage | null = null;
let writer: Writer | null = null;
let ledger: Ledger = freshLedger();
let pendingRun: RunState | null = null;
/** Open only between a finished run and the next rewarded ad or interstitial; never survives a restart. */
let adSlot = false;
let lastSummary: RunSummary | null = null;
let lastDaily: { date: string; summary: RunSummary } | null = null;
let doubled = new WeakSet<RunSummary>();

const profile = signal<Profile>(freshProfile(Date.now()));

/** True once a newer tab has taken over this save. From then on nothing here is written. */
export const stale = signal(false);
/** Set when loadRun() threw away a Daily that was too old to finish. */
export const lostDaily = signal(false);
const me = Math.random().toString(36).slice(2) + Date.now().toString(36);
/** Looks who owns the save; call it whenever the tab comes back or the storage changed. */
export async function checkOwner(): Promise<boolean> {
  const owner = await store?.get(OWNER).catch(() => null);
  if (owner && owner !== me) stale.value = true;
  return !stale.value;
}

const persist = () => writer?.put(KEYS.profile, () => encodeSave({ profile: profile.value, ledger }));

/** All profile changes go through here. `fn` may return false for "nothing changed". */
function update(fn: (p: Profile) => boolean | void): boolean {
  const draft = structuredClone(profile.value);
  if (fn(draft) === false) return false;
  profile.value = draft;
  persist();
  return true;
}

const today = () => dayKey(now());
const hasFeature = (p: Profile, f: Feature) => (f === 'grime' ? p.wins > 0 : p.level >= FEATURE_LEVEL[f]);
const openFeatures = (p: Profile) => FEATURES.filter((f) => hasFeature(p, f));

const levelNow = computed(() => profile.value.level);
const hasWon = computed(() => profile.value.wins > 0);
const features = computed(() => new Set(FEATURES.filter((f) => (f === 'grime' ? hasWon.value : levelNow.value >= FEATURE_LEVEL[f]))));

// ---------- payouts ----------
function flag(p: Profile, key: string): void {
  if (!p.unread.includes(key)) p.unread = [...p.unread, key].slice(-40);
}

/** Returns what was really given: a skin already owned turns into pearls. */
function pay(p: Profile, r: Reward): Reward {
  switch (r.kind) {
    case 'globs': p.globs += r.n; return r;
    case 'pearls': p.pearls += r.n; return r;
    case 'xp': addXp(p, r.n); return r;
    case 'freeze': p.daily.freezes = Math.min(MAX_FREEZES, p.daily.freezes + r.n); return r;
    case 'companion':
      if (!p.companions[r.id]) { p.companions[r.id] = { level: 1 }; flag(p, `companion:${r.id}`); }
      return r;
    case 'skin':
      if (p.skins.includes(r.id)) return pay(p, { kind: 'pearls', n: DUPLICATE_SKIN_PEARLS });
      p.skins.push(r.id); flag(p, `skin:${r.id}`);
      return r;
  }
}

function addXp(p: Profile, n: number): void {
  const before = openFeatures(p);
  p.xp += n;
  const reached = levelForXp(p.xp);
  for (let l = p.level + 1; l <= reached; l++) {
    p.level = l;
    if (p.claimedLevels.includes(l)) continue;
    p.claimedLevels.push(l);
    levelReward(l).forEach((r) => pay(p, r));
  }
  for (const f of openFeatures(p)) if (!before.includes(f)) flag(p, `feature:${f}`);
  if (!before.includes('tank') && hasFeature(p, 'tank')) p.tank.lastCollect = now() - TANK_OPENING_HOURS * HOUR;
}

const addPassXp = (p: Profile, n: number) => { p.pass.xp = Math.min(PASS_MAX_XP, p.pass.xp + n); };

function claimTier(p: Profile, tier: number, premium: boolean): Reward | null {
  const t = passTiersOf(p.pass.season)[tier - 1];
  const reward = premium ? t?.premium : t?.free;
  const done = premium ? p.pass.claimedPremium : p.pass.claimedFree;
  if (!reward || tier > passProgress(p.pass.xp).tier || done.includes(tier) || (premium && !p.pass.premium)) return null;
  done.push(tier);
  return pay(p, reward);
}

// ---------- the calendar: new day, new week, new season ----------
function rollSeason(p: Profile, day: string): boolean {
  const season = seasonOf(day);
  if (p.pass.season === season) return false;
  const { season: old, ...rest } = p.pass;
  if (old) {
    // Nothing that was earned is lost when a season ends.
    for (const t of passTiersOf(old)) { claimTier(p, t.tier, false); claimTier(p, t.tier, true); }
    ledger.passes[old] = { ...rest, claimedFree: p.pass.claimedFree, claimedPremium: p.pass.claimedPremium };
    const free = Object.keys(ledger.passes).filter((s) => !ledger.passes[s].premium);
    for (const s of free.slice(0, -4)) delete ledger.passes[s];
  }
  p.pass = { season, ...(ledger.passes[season] ?? { xp: 0, premium: false, claimedFree: [], claimedPremium: [] }) };
  delete ledger.passes[season];
  return true;
}

function collectQuest(p: Profile, id: string): Reward | null {
  const q = p.quests.list.find((x) => x.id === id);
  if (!q || q.claimed || q.have < q.need) return null;
  q.claimed = true;
  p.quests.weekDone++;
  addPassXp(p, QUEST_PASS_XP);
  return pay(p, q.reward);
}

function collectWeekly(p: Profile): Reward | null {
  if (p.quests.weekClaimed || p.quests.weekDone < WEEKLY_NEED) return null;
  p.quests.weekClaimed = true;
  return pay(p, WEEKLY_REWARD);
}

function rollCalendar(p: Profile): boolean {
  const day = today();
  let changed = false;
  if (p.tank.lastCollect > now()) { p.tank.lastCollect = now(); changed = true; }
  const behind = p.quests.day ? daysBetween(day, p.quests.day) : 0;
  if (behind > 0 && behind <= CLOCK_SLACK_DAYS) return changed;

  if (p.quests.day !== day) {
    for (const q of p.quests.list) collectQuest(p, q.id);
    const week = weekKey(day);
    if (p.quests.weekKey !== week) {
      collectWeekly(p);
      p.quests.weekKey = week; p.quests.weekDone = 0; p.quests.weekClaimed = false;
      // The free weekly freeze tops up to one; bought or won freezes are never cut.
      if (behind <= 0) p.daily.freezes = Math.max(1, p.daily.freezes);
    }
    p.quests.day = day; p.quests.list = [];
    changed = true;
  }
  if (rollSeason(p, day)) changed = true;
  if (!p.quests.list.length && hasFeature(p, 'quests')) {
    p.quests.list = rollQuests(p, day, dayNumber(day), p.daily.last === day);
    changed = true;
  }
  return changed;
}

/** Closes the gap between the last streak day and the day before `day` with freezes; a gap too wide ends the streak. */
function bridgeStreak(p: Profile, day: string): 'none' | 'frozen' | 'lost' {
  const { last, streak, freezes } = p.daily;
  if (!last || streak === 0) return 'none';
  const missed = daysBetween(last, day) - 1;
  if (missed <= 0) return 'none';
  if (missed > freezes) { p.daily.streak = 0; return 'lost'; }
  p.daily.freezes -= missed;
  p.daily.last = dayFromNumber(dayNumber(day) - 1);
  return 'frozen';
}

/** The day a Daily was dealt for: its seed starts with it. */
const dayOf = (seed: string) => { const d = /\d{4}-\d\d-\d\d/.exec(seed)?.[0]; return isDayKey(d) ? d : null; };
/** The day of a saved Daily that can still be finished. Its own day is not missed yet, so the streak waits for it. */
function heldDaily(p: Profile): string | null {
  const d = pendingRun?.mode === 'daily' ? dayOf(pendingRun.seed) : null;
  return d && daysBetween(d, today()) >= 0 && !p.daily.results.some((r) => r.date === d) ? d : null;
}

// ---------- finishing games ----------
const NO_PAY: Pay = { globs: 0, xp: 0, passXp: 0 };

function noteMet(state: RunState): void {
  if (state.mode !== 'run') return;
  if (ledger.met.seed !== state.seed) ledger.met = { seed: state.seed, bosses: [], mutations: [] };
  const { stage } = state, met = ledger.met;
  if (stage.cleaner && stage.status === 'cleared') {
    const key = `${stage.index}:${stage.cleaner.id}`;
    if (!met.bosses.includes(key)) met.bosses.push(key);
  }
  const offered = state.phase.t === 'mutation' ? state.phase.options : state.phase.t === 'shop' ? state.phase.items.flatMap((i) => (i.mutation ? [i.mutation] : [])) : [];
  for (const id of [...state.mutations.map((m) => m.id), ...offered]) if (!met.mutations.includes(id)) met.mutations.push(id);
}

/** Pays a finished game and moves quests and records. */
function settle(p: Profile, state: RunState, amount: Pay, records: string[]): RunSummary {
  const levelBefore = p.level, open = openFeatures(p);
  const { stats, stage } = state;
  const goo = Math.max(stats.biggestGoo, stage.biggestGoo), pop = Math.max(stats.biggestPop, stage.biggestPop);
  if (goo > p.bestGoo) { if (p.bestGoo) records.push('Biggest goo'); p.bestGoo = goo; }
  if (pop > p.bestPop) { if (p.bestPop) records.push('Biggest pop'); p.bestPop = pop; }
  if (state.mode === 'run') {
    if (stats.score > p.bestScore) { if (p.bestScore) records.push('Best score'); p.bestScore = stats.score; }
    const reached = Math.max(stage.index + 1, stats.stagesCleared);
    if (reached > p.bestStage) { if (p.bestStage) records.push('Furthest stage'); p.bestStage = reached; }
  }
  const feat = featOf(state);
  feat.s = { ...stats, biggestGoo: goo, biggestPop: pop };
  const moved = p.quests.list.filter((q) => progressQuest(q, feat));
  p.globs += amount.globs;
  addPassXp(p, amount.passXp);
  addXp(p, amount.xp);
  return {
    ...amount, levelBefore, levelAfter: p.level, records, doubled: false,
    unlocked: openFeatures(p).filter((f) => !open.includes(f)), mutations: mutationsAt(p.level).filter((id) => !mutationsAt(levelBefore).includes(id)), questsProgressed: structuredClone(moved),
  };
}

function finishRun(state: RunState): RunSummary {
  if (state.mode === 'daily') {
    finishDaily(state, []);
    return lastDaily!.summary;
  }
  const runId = [state.seed, state.stats.score, state.stats.plays, state.stats.pipsScored].join('|');
  const level = profile.value.level;
  if (ledger.lastRun === runId) {
    return lastSummary ?? { ...NO_PAY, levelBefore: level, levelAfter: level, records: [], unlocked: [], mutations: [], questsProgressed: [], doubled: true };
  }
  noteMet(state);
  let summary!: RunSummary;
  update((p) => {
    rollCalendar(p);
    if (state.mode !== 'run') { summary = settle(p, state, friendlyPay(state), []); return; }
    const amount = runPay(state);
    const hadGrime = p.wins > 0;
    if (p.runs === 0 && state.stats.plays > 0) {
      amount.globs = Math.max(amount.globs, FIRST_RUN_MIN_GLOBS);
      amount.xp = Math.max(amount.xp, xpForLevel(2) - p.xp);
    }
    p.runs++;
    const won = wonRun(state), firstWin = won && state.grime > 0 && p.grimeUnlocked <= state.grime;
    if (won) {
      p.wins++;
      p.grimeUnlocked = Math.max(p.grimeUnlocked, Math.min(11, state.grime + 1));
    }
    summary = settle(p, state, amount, []);
    if (firstWin) { p.pearls += GRIME_WIN_PEARLS; summary.firstGrime = { level: state.grime, n: GRIME_WIN_PEARLS }; }
    if (!hadGrime && p.wins > 0) { summary.unlocked.push('grime'); flag(p, 'feature:grime'); }
    for (const key of ledger.met.bosses) {
      const id = key.split(':')[1] as keyof Profile['beatenCleaners'];
      p.beatenCleaners[id] = (p.beatenCleaners[id] ?? 0) + 1;
    }
    p.seenMutations = [...new Set<MutationId>([...p.seenMutations, ...ledger.met.mutations])];
    // Quests open during a run: deal the first three now.
    rollCalendar(p);
  });
  if (state.mode === 'run') adSlot = !state.stage.revived && !state.x.revived;
  ledger = { ...ledger, lastRun: runId, ...(state.mode === 'run' ? { met: freshLedger().met } : {}) };
  persist();
  saveRun(null);
  lastSummary = summary;
  return summary;
}

function finishDaily(state: RunState, popTiers: number[]): DailyResult {
  const day = today();
  // A Daily always belongs to the day it was dealt for, however late it is finished.
  const date = dayOf(state.seed) ?? day;
  const score = Math.max(state.stats.score, state.stage.score);
  const pops = popTiers.map((t) => Math.max(0, Math.min(4, Math.floor(t))));
  const result: DailyResult = { date, score, biggestGoo: Math.max(state.stats.biggestGoo, state.stage.biggestGoo), pops, grid: buildGrid(pops, score) };
  if (state.mode !== 'daily') return result;

  const earlier = profile.value.daily.results.find((r) => r.date === date);
  if (earlier) {
    if (lastDaily?.date !== date) {
      const level = profile.value.level;
      lastDaily = { date, summary: { ...NO_PAY, levelBefore: level, levelAfter: level, records: [], unlocked: [], mutations: [], questsProgressed: [], doubled: true } };
    }
    if (earlier.pops.length || !pops.length || earlier.score !== score) return earlier;
    update((p) => { p.daily.results = p.daily.results.map((r) => (r.date === date ? result : r)); });
    return result;
  }

  update((p) => {
    rollCalendar(p);
    const d = p.daily, { last } = d;
    const best = d.results.reduce((m, r) => Math.max(m, r.score), 0);
    const ahead = last ? daysBetween(date, last) : -1;
    if (ahead > CLOCK_SLACK_DAYS) d.last = null; // the clock used to be wrong: keep the streak, forget that date
    bridgeStreak(p, date);
    if (ahead < 0 || ahead > CLOCK_SLACK_DAYS) { d.streak++; d.last = date; }
    d.bestStreak = Math.max(d.bestStreak, d.streak);
    d.results = [...d.results, result].slice(-MAX_RESULTS);
    const [globs, ...extra] = dailyReward(d.streak);
    extra.forEach((r) => pay(p, r));
    const amount: Pay = { globs: globs.kind === 'globs' ? globs.n : 0, xp: DAILY_XP, passXp: DAILY_PASS_XP };
    lastDaily = { date, summary: settle(p, state, amount, best && score > best ? ['Best Daily Splat'] : []) };
    rollCalendar(p);
  });
  return result;
}

function saveRun(state: RunState | null): void {
  pendingRun = state;
  if (state) {
    const { bosses, mutations, seed } = ledger.met;
    const before = seed + bosses.length + mutations.length;
    noteMet(state);
    if (before !== ledger.met.seed + ledger.met.bosses.length + ledger.met.mutations.length) persist();
  }
  writer?.put(KEYS.run, () => (pendingRun ? JSON.stringify(pendingRun) : null));
}

// ---------- shop ----------
/** Opens the paid track. Bought twice, or arriving when the season is all but over (a parent said yes days later), it opens the next one too. */
function openPass(p: Profile): void {
  if (p.pass.premium || seasonEnd(today()) - now() <= PASS_STOP_MS) {
    let n = seasonNo(p.pass.season) + 1;
    while (ledger.passes[`s${n}`]?.premium) n++;
    ledger.passes[`s${n}`] = { ...(ledger.passes[`s${n}`] ?? { xp: 0, claimedFree: [], claimedPremium: [] }), premium: true };
  }
  p.pass.premium = true;
}
/** What the store says was ever bought. Lasting things come back whole; the rest only brings back "no more ads", never the pearls again. */
export function restoreOwned(ids: ProductId[]): boolean {
  const known = ids.filter((id) => id in PRODUCT_GRANTS);
  known.filter((id) => PERMANENT.includes(id) && !profile.value.purchases.includes(id)).forEach((id) => meta.grant(id));
  if (known.length && !profile.value.noAds) update((p) => { p.noAds = true; });
  return known.length > 0;
}

function spend(p: Profile, price: { globs?: number; pearls?: number }): boolean {
  const globs = price.globs ?? 0, pearls = price.pearls ?? 0;
  if (p.globs < globs || p.pearls < pearls) return false;
  p.globs -= globs; p.pearls -= pearls;
  return true;
}

function tankState(p: Profile): { stored: number; cap: number; perHour: number; fullAt: number } {
  const perHour = tankRate(p.companions), cap = Math.floor(perHour * TANK_HOURS);
  const since = Math.min(p.tank.lastCollect, now());
  const stored = hasFeature(p, 'tank') ? Math.min(cap, Math.floor(((now() - since) / HOUR) * perHour)) : 0;
  return { stored, cap, perHour, fullAt: since + TANK_HOURS * HOUR };
}

export const meta: MetaApi = {
  profile, features,
  get passTiers() { return passTiersOf(profile.value.pass.season); },

  async load(storage, clock = Date.now) {
    now = clock;
    store = storage;
    const read = (key: string) => store!.get(key).catch(() => null);
    // Take the save over before reading it, so an older tab cannot write in between.
    stale.value = false; lostDaily.value = false;
    await storage.set(OWNER, me).catch(() => {});
    const [main, backup] = [await read(KEYS.profile), await read(KEYS.backup)];
    const good = decodeSave(main, now()) ?? decodeSave(backup, now());
    writer = new Writer(storage, checkOwner);
    if (good) writer.known(KEYS.profile, encodeSave(good));
    ledger = good?.ledger ?? freshLedger();
    pendingRun = null; adSlot = false; lastSummary = null; lastDaily = null; doubled = new WeakSet();
    profile.value = good?.profile ?? freshProfile(now());
    update(rollCalendar);
  },
  flush: async () => { await writer?.flush(); },

  saveRun,
  async loadRun() {
    if (pendingRun) return pendingRun;
    const s = decodeRun((await store?.get(KEYS.run).catch(() => null)) ?? null);
    const dealt = s?.mode === 'daily' ? dayOf(s.seed) : null;
    if (dealt && daysBetween(dealt, today()) > DAILY_KEEPS_DAYS) { lostDaily.value = true; saveRun(null); return null; }
    return (pendingRun = s);
  },

  featureLevel: (f) => FEATURE_LEVEL[f],
  xpForLevel,
  // whatever a player has met already stays in the draw
  openMutations: () => [...new Set([...mutationsAt(profile.value.level), ...profile.value.seenMutations])],
  finishRun,
  doubleGlobs(s) {
    if (s.doubled || doubled.has(s)) return s;
    doubled.add(s);
    adSlot = false;
    update((p) => { p.globs += s.globs; });
    const out = { ...s, globs: s.globs * 2, doubled: true };
    if (lastSummary === s) lastSummary = out;
    if (lastDaily?.summary === s) lastDaily.summary = out;
    return out;
  },
  finishDaily,

  hatchPrice: (id) => ({ ...HATCH[id] }),
  hatch: (id) => update((p) => {
    if (!HATCH[id] || p.companions[id] || !spend(p, HATCH[id])) return false;
    pay(p, { kind: 'companion', id });
  }),
  levelPrice: (id) => levelCost(id, profile.value.companions[id]?.level ?? 1),
  levelUp: (id) => update((p) => {
    const c = p.companions[id];
    const globs = c ? levelCost(id, c.level) : null;
    if (!c || globs === null || !spend(p, { globs })) return false;
    c.level++;
  }),
  equip: (id) => { update((p) => { if (!p.companions[id] || p.equipped === id) return false; p.equipped = id; }); },
  skinPrice: (id) => ({ ...SKIN_PRICE[id] }),
  buySkin: (id) => update((p) => {
    const price = SKIN_PRICE[id];
    if (!price || price.pass || p.skins.includes(id) || !spend(p, price)) return false;
    pay(p, { kind: 'skin', id });
  }),
  setSkin: (id) => { update((p) => { if (!p.skins.includes(id) || p.skin === id) return false; p.skin = id; }); },

  tank: () => tankState(profile.value),
  collectTank(fill = false) {
    let got = 0;
    update((p) => {
      const t = tankState(p);
      got = !hasFeature(p, 'tank') ? 0 : fill ? t.cap : t.stored;
      if (!got) return false;
      if (fill) adSlot = false;
      p.globs += got;
      p.tank.lastCollect = now();
    });
    return got;
  },

  refreshQuests: () => { update(rollCalendar); },
  claimQuest(id) {
    let got: Reward | null = null;
    update((p) => { got = collectQuest(p, id); return got !== null; });
    return got;
  },
  claimWeekly() {
    let got: Reward | null = null;
    update((p) => { got = collectWeekly(p); return got !== null; });
    return got;
  },

  passTier: () => passProgress(profile.value.pass.xp),
  claimPass(tier, premium) {
    let got: Reward | null = null;
    update((p) => { got = claimTier(p, tier, premium); return got !== null; });
    return got;
  },
  seasonEnds: () => seasonEnd(today()),

  today,
  dailyPlayed: () => { const d = today(); return profile.value.daily.results.some((r) => r.date === d); },
  useFreezeIfNeeded() {
    let saved = false;
    update((p) => {
      const rolled = rollCalendar(p);
      const outcome = bridgeStreak(p, heldDaily(p) ?? today());
      saved = outcome === 'frozen';
      return rolled || outcome !== 'none';
    });
    return saved;
  },

  grant(id) {
    update((p) => {
      if (!(id in PRODUCT_GRANTS)) return false;
      const consumable = id.startsWith('pearls');
      const first = !p.purchases.includes(id);
      p.noAds = true;
      if (first) p.purchases.push(id);
      if (id === 'pass') { rollCalendar(p); openPass(p); }
      if (consumable || first) PRODUCT_GRANTS[id].forEach((r) => pay(p, r));
    });
  },
  shouldInterstitial() {
    const p = profile.value;
    return !p.noAds && adSlot && p.runs > AD_FREE_RUNS && Math.abs(now() - p.lastInterstitial) >= AD_GAP_MS;
  },
  markInterstitial() {
    adSlot = false;
    update((p) => { p.lastInterstitial = now(); });
  },

  shareText: (r) => buildShareText(r, profile.value.daily.last === r.date ? profile.value.daily.streak : 0),
  dareLink: (seed, score) => buildDareLink(seed, score, profile.value.settings.name),
  parseDare: readDare,
  markSeen(key) {
    let first = false;
    update((p) => {
      first = !p.seenHints.includes(key);
      const unread = p.unread.includes(key);
      if (first) p.seenHints.push(key);
      p.unread = p.unread.filter((k) => k !== key);
      return first || unread;
    });
    return first;
  },
  setSettings: (s) => { update((p) => { p.settings = cleanSettings({ ...p.settings, ...s }, p.settings); }); },
  async resetAll() {
    await writer?.wipe();
    ledger = freshLedger();
    pendingRun = null; adSlot = false; lastSummary = null; lastDaily = null; lostDaily.value = false;
    profile.value = freshProfile(now());
    update(rollCalendar);
    await writer?.flush();
  },
};

