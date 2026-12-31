/** Module boundaries. Each folder's index.ts must export exactly these (plus anything internal it likes). */
import type { ComponentType } from 'preact';
import type * as T from './types';
import type { WorldTheme, GooSkin } from './theme';

/** src/engine/index.ts exports a const `engine: EngineApi` and all pure helpers. */
export interface EngineApi {
  newRun(cfg: T.RunConfig): { state: T.RunState; events: T.GameEvent[] };
  /** Never mutates input. On illegal action returns the same state, [] and error. */
  apply(state: T.RunState, action: T.Action): T.StepResult;
  previewPlace(state: T.RunState, hand: number, cell: T.Cell): T.PlacePreview;
  previewPop(state: T.RunState, at: T.PipPos): T.PopPreview | null;
  groups(state: T.RunState): T.Group[];
  /** What fuse would yield (union, stronger pip wins, fancier kind wins) */
  previewFuse(a: T.Tile, b: T.Tile): T.Tile;
  legalTargets(state: T.RunState): { cells: T.Cell[]; pips: T.PipPos[]; hand: number[] };
  stageTarget(index: number, grime: number, thickskin: number): number;
  dailySeed(date: Date): string; // local date → 'YYYY-MM-DD'
  dailyNumber(date: Date): number;
  mutations: Record<T.MutationId, T.MutationDef>;
  companions: Record<T.CompanionId, T.CompanionDef>;
  cleaners: Record<T.CleanerId, T.CleanerDef>;
  tierNames: string[];
  tileInfo(tile: T.Tile): { name: string; text: string };
}

/** src/board/index.ts exports `createBoard(host, opts): BoardApi`. The board draws the 5×5 field AND the hand tray, handles all drag/tap/hold input on them. */
export interface BoardOpts {
  reducedMotion: boolean;
  onPlace(hand: number, cell: T.Cell): void;
  onRotate(hand: number): void;
  onPop(at: T.PipPos): void;
  /** while targeting an ability */
  onTarget(target: T.AbilityTarget): void;
  onInspect(tile: T.Tile): void; // long-press on a hand tile, or tap on a special board tile
  previewPlace(hand: number, cell: T.Cell): T.PlacePreview;
  previewPop(at: T.PipPos): T.PopPreview | null;
  /** fired at the moment an event starts playing, so HUD/audio stay in sync. `t` = 0..1 intensity hint */
  onEvent(ev: T.GameEvent): void;
  /** fine-grained juice hooks for audio/haptics */
  onCue(cue: BoardCue): void;
}
export type BoardCue =
  | { c: 'pick' } | { c: 'hoverCell'; links: number } | { c: 'drop' } | { c: 'cancel' } | { c: 'rotate' }
  | { c: 'pip'; i: number; of: number; zing: boolean } // per pip lit during a score count-up
  | { c: 'popCharge'; t: number } | { c: 'popCancel' } | { c: 'burst'; tier: number } | { c: 'poke'; size: number };
export interface BoardApi {
  setTheme(world: WorldTheme, skin: GooSkin): void;
  /** hard sync with no animation */
  sync(state: T.RunState): void;
  /** animate; resolves when finished. Calls made while playing are queued. */
  play(events: T.GameEvent[], after: T.RunState): Promise<void>;
  busy(): boolean;
  setSpeed(mult: number): void; // 1 or 2
  setTargeting(mode: { mode: T.TargetMode; cells: T.Cell[]; pips: T.PipPos[]; hand: number[] } | null): void;
  setInputEnabled(on: boolean): void;
  /** tutorial hand pointer: drag hint from hand i to cell, tap hint on hand i, hold hint on pip */
  hint(h: { kind: 'drag'; hand: number; cell: T.Cell } | { kind: 'tap'; hand: number } | { kind: 'hold'; at: T.PipPos } | null): void;
  /** PNG data-URL/canvas of just the board (for share cards) */
  snapshot(size: number): HTMLCanvasElement;
  setReducedMotion(on: boolean): void;
  destroy(): void;
}

/** src/art/index.ts — every illustration is an inline-SVG Preact component in the Glaze style. */
export interface ArtApi {
  Oozling: ComponentType<{ id: T.CompanionId; size?: number; mood?: 'idle' | 'happy' | 'sleepy' | 'ready' | 'sad'; locked?: boolean; class?: string }>;
  Cleaner: ComponentType<{ id: T.CleanerId; size?: number; mood?: 'idle' | 'smug' | 'hurt' | 'angry' | 'beaten'; class?: string }>;
  MutationIcon: ComponentType<{ id: T.MutationId; size?: number; class?: string }>;
  /** porcelain tile with goo pips fused, for lists/shop/lab. `onPip` makes pips tappable. */
  TileView: ComponentType<{ tile: T.Tile; size?: number; world?: number; skin?: GooSkin; selected?: boolean; onPip?: (i: number) => void; class?: string }>;
  Icon: ComponentType<{ name: IconName; size?: number; class?: string }>;
  Logo: ComponentType<{ width?: number; class?: string }>;
  GooBlob: ComponentType<{ size?: number; mood?: 'idle' | 'happy' | 'sad' | 'wow'; color?: string; class?: string }>;
}
export type IconName =
  | 'glob' | 'pearl' | 'crumb' | 'play' | 'pop' | 'toss' | 'rotate' | 'deck' | 'settings' | 'close' | 'back' | 'share' | 'lock' | 'check' | 'star' | 'gift' | 'streak' | 'calendar'
  | 'book' | 'tank' | 'shop' | 'pass' | 'quest' | 'trophy' | 'stats' | 'sound' | 'music' | 'haptics' | 'speed' | 'info' | 'ad' | 'plus' | 'arrow' | 'heart' | 'brush' | 'lab' | 'nest' | 'event' | 'grimy' | 'home' | 'dare' | 'freeze' | 'duck';

/** src/audio/index.ts — fully synthesised WebAudio, no files. */
export interface AudioApi {
  unlock(): void; // call from first gesture
  event(ev: T.GameEvent): void;
  cue(cue: BoardCue): void;
  ui(s: 'tap' | 'open' | 'close' | 'buy' | 'deny' | 'reward' | 'unlock' | 'tick' | 'levelup' | 'whoosh'): void;
  music(track: 'home' | 'stage' | 'boss' | 'shop' | null, world?: number): void;
  /** 0..1 – adds layers as the goo grows / target nears */
  intensity(x: number): void;
  setVolumes(v: { music: number; sfx: number }): void;
  suspend(on: boolean): void; // app hidden / ad showing
}

/** src/platform/index.ts */
export type ProductId = 'noads' | 'starter' | 'pass' | 'pearls_s' | 'pearls_m' | 'pearls_l';
export type RewardSpot = 'revive' | 'doubleGlobs' | 'shopReroll' | 'tankFill';
export interface PlatformApi {
  readonly native: boolean;
  init(): Promise<void>;
  haptic(k: 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'tick'): void;
  setHaptics(on: boolean): void;
  storage: { get(key: string): Promise<string | null>; set(key: string, val: string): Promise<void>; remove(key: string): Promise<void> };
  /** resolves 'shared' | 'copied' | 'cancelled' | 'failed' */
  share(p: { title: string; text: string; url?: string; image?: HTMLCanvasElement }): Promise<'shared' | 'copied' | 'cancelled' | 'failed'>;
  ads: {
    rewardedReady(spot: RewardSpot): boolean;
    /** true only if the reward was earned */
    showRewarded(spot: RewardSpot): Promise<boolean>;
    showInterstitial(): Promise<void>;
  };
  iap: {
    /** store-localised price; null = store unavailable */
    price(id: ProductId): string | null;
    buy(id: ProductId): Promise<'ok' | 'cancelled' | 'failed'>;
    restore(): Promise<ProductId[]>;
  };
  notifications: { request(): Promise<boolean>; schedule(n: { id: number; title: string; body: string; at: Date }[]): Promise<void>; cancelAll(): Promise<void> };
  /** ?dare= payload the app was opened with (web URL or deep link) */
  launchParams(): URLSearchParams;
  onLaunchParams(cb: (p: URLSearchParams) => void): void;
  onPause(cb: () => void): void;
  onResume(cb: () => void): void;
  onBack(cb: () => boolean): void; // Android back; return true if handled
  openUrl(url: string): void;
  track(name: string, props?: Record<string, string | number | boolean>): void; // local ring buffer by default
}
