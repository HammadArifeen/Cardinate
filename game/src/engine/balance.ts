/**
 * Every tunable number, plus the rulings that DESIGN.md leaves open.
 *
 * RESOLUTION. One FIFO queue per action. An activation does, in order:
 *   1. score each distinct goo touching the tile (size x mult), then settle that goo's pips in BFS order
 *      (Crumbs are eaten, counters tick, Fizz lights or is due to blow, Zings curdle under `danger`);
 *   2. run the tile's special effect on the board as it is now;
 *   3. queue the affected tiles at mult +1 (spark: +2), up to CASCADE_MULT_CAP.
 *   Tiles are queued by uid, so they stay queued while they move and are skipped once they are gone.
 * FIZZ. The first scoring lights it, any later scoring blows its whole tile (once, however many Fizz it holds),
 *   as its own queue step. A lit pip stays lit when its tile is spun, shoved or swapped.
 * LEAVING. A deck tile that leaves the hand or board joins the discard as its pristine deck copy. Tiles that never
 *   were in the deck (blanks, ducks, copies, regrowth) just vanish. Hoovered tiles are gone until the stage ends.
 *   If draw pile and discard are both empty, copies of deck tiles are drawn, so the hand always refills.
 * FOAM. A foamed cell is sealed at its edges: goo inside only connects within that tile. Tiles may be placed in it.
 * POP. Washes the goo off. Tiles in it with no pips left go, and so does any pipless tile (blank or special) next to it.
 * MULT. Position bonuses add to the scoring of the activated tile only; they are not inherited down the cascade.
 *   `lefthandpath` multiplies plays, never pops or abilities.
 * ABILITY. Every tile an Oozling changes on the board activates. Abilities do not charge themselves, and each use
 *   raises the price until the stage ends, so no combination can play forever.
 * CLEANERS. Tick after the hand refills. If the marked target is gone when the move lands, it misses; if it
 *   disappears earlier the cleaner marks something else and keeps its countdown.
 * FAILING. Only when no play fits, no pop is possible, and no ready ability could still score or earn a play.
 */
export const BOARD = 5;
export const HAND_SIZE = 3;
export const BASE = { plays: 12, pops: 3, tosses: 2 };
export const DAILY = { plays: 14, pops: 3, tosses: 2 };
export const REVIVE = { plays: 3, pops: 1 };

export const CASCADE_LIMIT = 40;
export const STRETCHY_LIMIT = 40;
export const CASCADE_MULT_CAP = 10;

export const TIERS = [
  { name: 'PLOP', at: 0, mult: 2 },
  { name: 'SPLAT', at: 10, mult: 3 },
  { name: 'KERSPLOOSH', at: 20, mult: 5 },
  { name: 'KABLOOEY', at: 35, mult: 8 },
  { name: 'OOZEMAGEDDON', at: 55, mult: 12 },
] as const;
/**
 * SLICK. A pop of this tier or better leaves the floor slippery: +2, and +1 per Zing
 * that was in the goo, to every multiplier for the rest of the stage. Popping costs size, never multiplier.
 * That is the heart of the game: small early pops are the investment, one enormous last pop is the payday.
 */
export const SLICK_TIER = 1;
export const SLICK_POP = 2;
export const FIZZ_POINTS = 60;

/** Stage targets for the 12-stage run at grime 0; every 4th is a boss. */
export const TARGETS = [150, 250, 450, 740, 1050, 1450, 1900, 2350, 3100, 3900, 4800, 6100];
/** Endless: each stage past the run multiplies the target. */
export const ENDLESS_GROWTH = 1.22;
export const GRIMY_TARGET = 1.25;
export const STAGES_PER_WORLD = 4;
export const RUN_STAGES = 12;

export const FOAM_PLAYS = 3;
/** Plays between cleaner moves; mini cleaners take one more. */
export const CLEANER_PERIOD = { squeegee: 2, sponge: 2, spritz: 2, tumbles: 2, feather: 1, hoover: 2, plunger: 3, inspector: 2 } as const;
export const SPONGE_PIPS = 4;

/** Ability price multiplier per use within one stage. */
export const ABILITY_STEP = 1.6;

export const M = {
  bullseye: 4, thickskin: 0.92, starter: 3, cornered: 2, snackdrawer: 4, fusewarm: 2,
  crumbtrailEvery: 40, starchildEvery: 60, fizzicianEvery: 40, fizzicianBlast: 2, dangerBlast: 5, splitterPips: 4,
  bigbang: 0.8, perpetualSize: 30, perpetualTimes: 3, goldengooSize: 20, goldengooPer: 5, lefthand: 2,
};

export const CRUMBS = { clear: 3, boss: 8, flooded: 3, perUnusedPlay: 1, unusedCap: 5, draftSkip: 3, bonus: 5 };
export const PRICES = {
  tile: 5, mutation: { common: 8, uncommon: 12, rare: 17, legendary: 24 },
  remove: 5, reroll: 2, rerollStep: 2,
};
export const MIN_DECK = 6;

export const RARITY_WEIGHTS = {
  boss: { common: 0, uncommon: 45, rare: 45, legendary: 10 },
  grimy: { common: 30, uncommon: 45, rare: 21, legendary: 4 },
  shop: { common: 45, uncommon: 38, rare: 15, legendary: 2 },
  nest: { common: 100, uncommon: 0, rare: 0, legendary: 0 },
  event: { common: 45, uncommon: 40, rare: 13, legendary: 2 },
  eventRare: { common: 0, uncommon: 0, rare: 88, legendary: 12 },
} as const;
export type RarityTable = keyof typeof RARITY_WEIGHTS;

/** Grime levels are cumulative: level N applies rules 1..N. */
export const GRIME_RULES = [
  'Targets are 30% higher.',
  'Unused plays pay no crumbs.',
  'You start each stage with one toss fewer.',
  'Boss targets are 50% higher.',
  'Three limescale tiles with a single pip clog your deck.',
  'Everything in the shop costs 25% more.',
  'Targets are another 25% higher.',
  'The stage before each boss brings a small cleaner.',
  'Drafts offer one tile fewer.',
  'You have one play fewer in every stage.',
] as const;
export const GRIME = { target1: 1.3, boss4: 1.5, duds5: 3, price6: 1.25, target7: 1.25 };
