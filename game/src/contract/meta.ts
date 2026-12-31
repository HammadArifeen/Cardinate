/** Meta-progression contract. src/meta/index.ts exports `meta: MetaApi`. Pure logic + persistence through an injected storage. */
import type { Signal, ReadonlySignal } from '@preact/signals';
import type { CompanionId, CleanerId, MutationId, RunState } from './types';
import type { ProductId } from './api';

export type Reward = { kind: 'globs' | 'pearls' | 'xp'; n: number } | { kind: 'skin'; id: string } | { kind: 'companion'; id: CompanionId } | { kind: 'freeze'; n: number };
export interface Quest { id: string; text: string; need: number; have: number; reward: Reward; claimed: boolean }
export interface PassTier { tier: number; free: Reward | null; premium: Reward | null }
export interface DailyResult { date: string; score: number; biggestGoo: number; pops: number[]; /** tiers of the pops in order */ grid: string }
export type Feature = 'daily' | 'companions' | 'quests' | 'tank' | 'skins' | 'grime' | 'pass' | 'dare' | 'lab';
export interface Settings { music: number; sfx: number; haptics: boolean; reducedMotion: boolean; fast: boolean; notifications: boolean; name: string }

export interface Profile {
  v: 1;
  createdAt: number;
  settings: Settings;
  globs: number; pearls: number; xp: number; level: number;
  companions: Partial<Record<CompanionId, { level: number }>>;
  equipped: CompanionId;
  skins: string[]; skin: string;
  runs: number; wins: number; /** highest level open; 11 = level 10 is won too */ grimeUnlocked: number; bestScore: number; bestGoo: number; bestPop: number; bestStage: number;
  tutorialDone: boolean; seenHints: string[];
  seenMutations: MutationId[]; beatenCleaners: Partial<Record<CleanerId, number>>;
  daily: { last: string | null; streak: number; bestStreak: number; freezes: number; results: DailyResult[] };
  quests: { day: string; list: Quest[]; weekDone: number; weekKey: string; weekClaimed: boolean };
  pass: { season: string; xp: number; premium: boolean; claimedFree: number[]; claimedPremium: number[] };
  tank: { lastCollect: number };
  noAds: boolean; purchases: ProductId[]; lastInterstitial: number;
  claimedLevels: number[];
  unread: string[];
}
export interface RunSummary { globs: number; xp: number; passXp: number; levelBefore: number; levelAfter: number; records: string[]; unlocked: Feature[]; /** new in the draw from the next run on */ mutations: MutationId[]; /** Grime level won for the first time, paid with `n` pearls */ firstGrime?: { level: number; n: number }; questsProgressed: Quest[]; doubled: boolean }

export interface MetaApi {
  profile: Signal<Profile>;
  load(storage: { get(k: string): Promise<string | null>; set(k: string, v: string): Promise<void>; remove(k: string): Promise<void> }, now?: () => number): Promise<void>;
  /** debounced; flush() on pause */
  flush(): Promise<void>;
  // run save
  saveRun(state: RunState | null): void;
  loadRun(): Promise<RunState | null>;
  // progression
  features: ReadonlySignal<Set<Feature>>;
  featureLevel(f: Feature): number;
  xpForLevel(level: number): number;
  /** mutations a run may offer at the player's level */
  openMutations(): MutationId[];
  finishRun(state: RunState): RunSummary; // call exactly once per run; updates quests, records, xp
  doubleGlobs(s: RunSummary): RunSummary;
  finishDaily(state: RunState, popTiers: number[]): DailyResult;
  // economy (each returns false when unaffordable / already owned)
  hatchPrice(id: CompanionId): { globs?: number; pearls?: number };
  hatch(id: CompanionId): boolean;
  levelPrice(id: CompanionId): number | null; // null = max
  levelUp(id: CompanionId): boolean;
  equip(id: CompanionId): void;
  skinPrice(id: string): { globs?: number; pearls?: number; pass?: boolean };
  buySkin(id: string): boolean;
  setSkin(id: string): void;
  // tank
  tank(): { stored: number; cap: number; perHour: number; fullAt: number };
  collectTank(fill?: boolean): number;
  // quests
  refreshQuests(): void; claimQuest(id: string): Reward | null; claimWeekly(): Reward | null;
  // pass
  passTiers: PassTier[]; passTier(): { tier: number; into: number; need: number }; claimPass(tier: number, premium: boolean): Reward | null; seasonEnds(): number;
  // daily
  today(): string; dailyPlayed(): boolean; useFreezeIfNeeded(): boolean;
  // store
  grant(p: ProductId): void;
  shouldInterstitial(): boolean; markInterstitial(): void;
  // sharing
  shareText(r: DailyResult): string;
  dareLink(seed: string, score: number): string; parseDare(p: URLSearchParams): { seed: string; score: number; name: string } | null;
  markSeen(key: string): boolean; // true the first time
  setSettings(p: Partial<Settings>): void;
  resetAll(): Promise<void>;
}
