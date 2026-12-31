/** Shared contract. Owned by lead. Engine implements it, board/ui/meta consume it. Everything here is JSON-serialisable. */

export type Pip = 0 | 1 | 2 | 3 | 4; // none, goo, zing(star), fizz(bomb), crumb
export const PIP = { NONE: 0, GOO: 1, ZING: 2, FIZZ: 3, CRUMB: 4 } as const;
export type TileKind = 'plain' | 'spinR' | 'spinL' | 'shove' | 'slurp' | 'spill' | 'spark';
/** 0 up, 1 right, 2 down, 3 left */
export type Dir = 0 | 1 | 2 | 3;
export type Rarity = 'common' | 'uncommon' | 'rare' | 'legendary';

export interface Tile {
  /** unique per run; copies get new uids */
  uid: number;
  /** length 9, row-major, index = py*3+px, y down */
  pips: Pip[];
  /** pip indexes of Fizz pips that are lit */
  lit: number[];
  kind: TileKind;
  dirs: Dir[];
  /** decorative/bonus marker */
  duck?: boolean;
}
export interface Cell { cx: number; cy: number } // 0..4, cy down
export interface PipPos { gx: number; gy: number } // 0..14
export interface GroupPip extends PipPos { pip: Pip; order: number } // order = BFS distance from the origin
export interface Group { pips: GroupPip[]; size: number; zings: number }

export type CleanerId = 'squeegee' | 'sponge' | 'spritz' | 'tumbles' | 'feather' | 'hoover' | 'plunger' | 'inspector';
/** The next, already decided move. The board draws hazard hatching from it. */
export interface CleanerIntent {
  power: CleanerId; // for the inspector: the borrowed power
  inPlays: number; // plays until it happens (1 = after your next play)
  cells?: Cell[];
  pips?: PipPos[];
  dir?: Dir;
  row?: number;
  col?: number;
  handUid?: number;
}
export interface CleanerState { id: CleanerId; mini: boolean; intent: CleanerIntent | null; frozen: number }

export type BonusKind = 'touch' | 'size' | 'popchain' | 'ducks' | 'playsleft' | 'bigpop' | 'zings';
export interface BonusGoal { kind: BonusKind; need: number; have: number; done: boolean; text: string; reward: { crumbs?: number; tosses?: number; plays?: number } }

export interface AbilityState { companion: CompanionId; level: number; charge: number; need: number; ready: boolean }

export type StageMode = 'stage' | 'boss' | 'daily';
export interface StageState {
  mode: StageMode;
  index: number; // 0-based stage within run (endless keeps counting)
  world: number; // 0..4 → WORLDS
  target: number; // 0 for daily
  score: number;
  /** row-major [cy*5+cx] */
  board: (Tile | null)[];
  /** plays of foam left per cell, 0 = none */
  foam: number[];
  hand: Tile[];
  drawPile: Tile[]; // index 0 = next. UI shows it sorted unless allowed
  discard: Tile[];
  plays: number;
  pops: number;
  tosses: number;
  playsUsed: number;
  popsUsed: number;
  cleaner: CleanerState | null;
  bonus: BonusGoal | null;
  freePop: boolean; // boomer
  /** how slippery the floor is: pops of 10+ add 2 plus their Zings, and it is added to every multiplier until the stage ends */
  slick: number;
  biggestGoo: number;
  biggestPop: number; // points
  bestPlay: number; // points of a single play
  status: 'playing' | 'cleared' | 'failed';
  revived: boolean;
}

export type DoorKind = 'shop' | 'lab' | 'nest' | 'event' | 'grimy';
export interface ShopItem { id: string; type: 'tile' | 'mutation' | 'remove' | 'reroll'; price: number; sold: boolean; tile?: Tile; mutation?: MutationId }
export interface EventOption { id: string; label: string; detail: string; /** 0..1 shown to player when random */ chance?: number; disabled?: boolean }
export interface RunEvent { id: string; title: string; text: string; options: EventOption[]; result?: string }

export type RunPhase =
  | { t: 'stage' }
  | { t: 'draft'; options: Tile[]; picksLeft: number; skipCrumbs: number }
  | { t: 'mutation'; options: MutationId[]; source: 'boss' | 'nest' | 'grimy' | 'event' }
  | { t: 'doors'; doors: DoorKind[] }
  | { t: 'shop'; items: ShopItem[]; rerollPrice: number }
  | { t: 'lab' } // UI sends one labFuse/labDab/labZing or labSkip
  | { t: 'event'; event: RunEvent }
  | { t: 'won' } // beat the Inspector; may continue endless or finish
  | { t: 'over'; won: boolean };

export interface RunStats { score: number; plays: number; pops: number; biggestGoo: number; biggestPop: number; bestPlay: number; stagesCleared: number; bossesBeaten: number; crumbsEarned: number; bonusDone: number; pipsScored: number; zingsScored: number; tilesBlown: number; feds: number }

export interface RunState {
  v: 1;
  mode: 'run' | 'daily' | 'practice' | 'dare';
  seed: string;
  /** engine-owned RNG state */
  rng: number;
  nextUid: number;
  grime: number;
  deck: Tile[];
  mutations: { id: MutationId; n: number }[];
  crumbs: number;
  stage: StageState;
  /** resolved when stage starts from a grimy door */
  grimyNext: boolean;
  carry: { tosses: number; plays: number };
  ability: AbilityState;
  phase: RunPhase;
  stats: RunStats;
  /** engine-private scratch, view must ignore */
  x: Record<string, number>;
}

export interface RunConfig { mode: RunState['mode']; seed: string; companion: CompanionId; companionLevel: number; grime: number; /** first ever run: rigged gentle hand for the tutorial */ tutorial?: boolean; /** mutations/tiles the player has unlocked; omitted = all */ unlocked?: { mutations?: MutationId[] } }

export type AbilityTarget = { cell?: Cell; pip?: PipPos; cell2?: Cell; dir?: Dir; handIndex?: number };

export type Action =
  | { t: 'place'; hand: number; cell: Cell } // uses the hand tile exactly as currently rotated
  | { t: 'rotate'; hand: number } // cw
  | { t: 'pop'; at: PipPos }
  | { t: 'toss' } // discards the whole hand & redraws
  | { t: 'ability'; target: AbilityTarget }
  | { t: 'giveUp' }
  | { t: 'revive' } // after 'failed', once per run
  | { t: 'draftPick'; index: number } | { t: 'draftSkip' }
  | { t: 'mutationPick'; index: number }
  | { t: 'door'; index: number }
  | { t: 'shopBuy'; id: string; deckUid?: number } | { t: 'shopLeave' } | { t: 'shopRerollFree' }
  | { t: 'labFuse'; a: number; b: number } // deck uids; b is rotated bRot times cw first
  | { t: 'labDab'; uid: number; pip: number } | { t: 'labZing'; uid: number; pip: number } | { t: 'labSkip' }
  | { t: 'eventChoose'; id: string } | { t: 'eventLeave' }
  | { t: 'endless' } | { t: 'finish' };

/** Ordered playback log. The view animates each in turn and keeps its own mirror of the board from them. */
export type GameEvent =
  | { e: 'rotateHand'; hand: number; tile: Tile }
  | { e: 'place'; hand: number; cell: Cell; tile: Tile; plays: number }
  | { e: 'activate'; cell: Cell; mult: number; step: number }
  | { e: 'score'; cell: Cell; group: Group; mult: number; points: number; total: number; step: number }
  | { e: 'lit'; at: PipPos }
  | { e: 'blow'; cell: Cell; tile: Tile; points: number; total: number }
  | { e: 'pipSet'; at: PipPos; pip: Pip; why: 'spill' | 'mutation' | 'ability' | 'splitter' | 'crumbEaten' }
  | { e: 'pipsGone'; pips: PipPos[]; why: 'sponge' | 'other' }
  | { e: 'spin'; cell: Cell; cw: boolean; tile: Tile; why: 'tile' | 'cleaner' | 'ability' }
  /** tiles that move simultaneously; to = null means pushed off the board */
  | { e: 'move'; moves: { from: Cell; to: Cell | null }[]; why: 'shove' | 'slurp' | 'cleaner' | 'ability' }
  | { e: 'swap'; a: Cell; b: Cell }
  | { e: 'tileAdd'; cell: Cell; tile: Tile; why: 'feather' | 'regrowth' | 'setup' }
  | { e: 'tileGone'; cells: Cell[]; why: 'pop' | 'gulp' | 'cleaner' }
  | { e: 'pop'; group: Group; mult: number; tier: number; tierMult: number; points: number; total: number }
  | { e: 'slick'; slick: number }
  | { e: 'refund'; plays?: number; pops?: number; tosses?: number; why: string }
  | { e: 'crumbs'; amount: number; total: number; at?: PipPos; why: string }
  | { e: 'charge'; charge: number; need: number; ready: boolean }
  | { e: 'ability'; companion: CompanionId; target: AbilityTarget }
  | { e: 'mutation'; id: MutationId; cell?: Cell } // a mutation visibly fired
  | { e: 'slipped' } // a long chain ended because its tiles had oozed their fill
  | { e: 'draw'; tiles: Tile[]; hand: Tile[] } // hand = full hand after drawing
  | { e: 'handGone'; uids: number[]; why: 'toss' | 'hoover' | 'reroll' }
  | { e: 'counts'; plays: number; pops: number; tosses: number }
  | { e: 'cleanerAct'; id: CleanerId; intent: CleanerIntent }
  | { e: 'cleanerIntent'; intent: CleanerIntent | null }
  | { e: 'cleanerHurt'; score: number; target: number }
  | { e: 'foam'; cells: Cell[]; on: boolean }
  | { e: 'bonus'; goal: BonusGoal }
  | { e: 'cleared'; flooded: boolean; unusedPlays: number; crumbs: number }
  | { e: 'failed'; canRevive: boolean }
  | { e: 'revived' }
  | { e: 'phase'; phase: RunPhase };

export interface StepResult { state: RunState; events: GameEvent[]; error?: string }

export interface PlacePreview {
  ok: boolean;
  /** pairs that will connect: a = pip on the held tile, b = pip on the board */
  links: { a: PipPos; b: PipPos }[];
  /** all board+held pips of the groups it would touch */
  groupPips: PipPos[];
  size: number; // biggest resulting group
  mult: number;
  points: number; // first activation only, no cascade
}
export interface PopPreview { ok: boolean; group: Group; mult: number; tier: number; tierName: string; tierMult: number; points: number; nextTierAt: number | null; /** how much it will add to `slick` */ slick: number }

export type MutationId =
  | 'topdog' | 'bottomfeeder' | 'lefty' | 'righty' | 'bullseye' | 'extratoss' | 'snackdrawer' | 'choosy' | 'thickskin' | 'stretchy' | 'starter' | 'cornered'
  | 'bighand' | 'onemore' | 'roller' | 'pusher' | 'puller' | 'oneeighty' | 'force' | 'vacuum' | 'detonator' | 'regrowth' | 'lucky' | 'lefthandpath' | 'loner' | 'fusewarm' | 'crumbtrail'
  | 'extrapop' | 'starchild' | 'fizzician' | 'defuse' | 'danger' | 'aftershock' | 'splitter' | 'snowball' | 'twins' | 'bigbang' | 'greed'
  | 'megagoo' | 'perpetual' | 'goldengoo';
export interface MutationDef { id: MutationId; name: string; text: string; rarity: Rarity; max: number }

export type CompanionId = 'blip' | 'gulp' | 'twirl' | 'mimi' | 'sparky' | 'shuv' | 'peep' | 'boomer' | 'freckle' | 'slick' | 'nib' | 'dot';
export type TargetMode = 'none' | 'cell' | 'emptyPip' | 'gooPip' | 'twoCells' | 'cellDir' | 'hand';
export interface CompanionDef { id: CompanionId; name: string; ability: string; text: string; target: TargetMode; rarity: 'starter' | 'common' | 'rare' | 'epic'; /** pips to charge at levels 1..5 */ need: number[]; bio: string }
export interface CleanerDef { id: CleanerId; name: string; title: string; text: string; taunts: string[]; defeat: string }
