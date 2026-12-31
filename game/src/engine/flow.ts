import type { DoorKind, MutationId, RunConfig, RunPhase, RunState, ShopItem, Tile, TileKind } from '../contract/types';
import { clone } from './clone';
import { CRUMBS, GRIME, MIN_DECK, PRICES, RUN_STAGES, type RarityTable } from './balance';
import { baseNeed, COMPANION_IDS } from './companions';
import { addCrumbs, emit, illegal, type Ctx } from './ctx';
import { chooseMishap, dealMishap } from './mishaps';
import { gainMutation, mut, MUTATIONS, offerMutations, storeUnlocked } from './mutations';
import { hashSeed, int, pick, shuffle, weighted } from './rng';
import { emptyStage, endRun, isBossIndex, startStage } from './stage';
import { cloneTile, dudTile, fuseTiles, isSpecial, pipCount, randomPlain, randomSpecial, randomTile, starterDeck, upgradePip } from './tiles';

/** Mutations that do something in a single, target-less stage. */
const DAILY_MUTATIONS: readonly MutationId[] = [
  'topdog', 'bottomfeeder', 'lefty', 'righty', 'bullseye', 'cornered', 'starter', 'bighand', 'roller', 'pusher', 'puller', 'oneeighty', 'force', 'vacuum', 'detonator',
  'regrowth', 'fusewarm', 'extrapop', 'starchild', 'fizzician', 'defuse', 'danger', 'aftershock', 'splitter', 'snowball', 'twins', 'bigbang', 'megagoo', 'perpetual',
];

export function createRun(cfg: RunConfig): Ctx {
  const daily = cfg.mode !== 'run';
  const s: RunState = {
    v: 1, mode: cfg.mode, seed: cfg.seed, rng: hashSeed(cfg.seed), nextUid: 1, grime: daily ? 0 : Math.max(0, Math.min(10, Math.floor(cfg.grime))),
    deck: [], mutations: [], crumbs: 0, stage: emptyStage(0, 0), grimyNext: false, carry: { tosses: 0, plays: 0 },
    ability: { companion: cfg.companion, level: Math.max(1, Math.min(5, Math.floor(cfg.companionLevel))), charge: 0, need: 0, ready: false },
    phase: { t: 'stage' },
    stats: { score: 0, plays: 0, pops: 0, biggestGoo: 0, biggestPop: 0, bestPlay: 0, stagesCleared: 0, bossesBeaten: 0, crumbsEarned: 0, bonusDone: 0, pipsScored: 0, zingsScored: 0, tilesBlown: 0, feds: 0 },
    x: { star: 0, fizz: 0, trail: 0, stageZings: 0, popStreak: 0, lonerUsed: 0, twinsUsed: 0, perpetual: 0, fizzPlay: 0, grimy: 0, targetPct: 0, revived: 0, beaten: 0, lastBoss: -1, inspectorA: 0, inspectorB: 1, inspectorTurn: 0, mishaps: 0, rerolls: 0, freeReroll: 0, dailyWorld: 0, unlockedA: 0, unlockedB: 0 },
  };
  storeUnlocked(s, cfg.unlocked?.mutations);
  s.deck = starterDeck(s);
  if (daily) dressDaily(s);
  else if (s.grime >= 5) for (let i = 0; i < GRIME.duds5; i++) s.deck.push(dudTile(s));
  s.ability.need = baseNeed(s);
  const c: Ctx = { s, ev: [], charge: 0 };
  startStage(c, 0, { tutorial: cfg.tutorial && !daily });
  return c;
}

/** Everyone with the same seed gets the same world, Oozling, deck and mutations, whatever they own. */
function dressDaily(s: RunState): void {
  s.x.dailyWorld = int(s, 5);
  s.ability.companion = pick(s, COMPANION_IDS.filter((id) => id !== 'dot'));
  s.ability.level = 3;
  shuffle(s, s.deck.filter((t) => !isSpecial(t) && !t.pips.includes(2))).slice(0, 5).forEach((t) => { s.deck = s.deck.filter((d) => d !== t); });
  s.deck.push(randomSpecial(s, 0.5), randomSpecial(s, 0.5), ...Array.from({ length: 6 }, () => randomPlain(s, 0.45)));
  shuffle(s, DAILY_MUTATIONS.slice()).slice(0, 2).forEach((id) => gainMutation(s, id));
  makeThemWork(s);
}

/** Tiles a mutation is pointless without. */
const PARTNER: Partial<Record<MutationId, readonly TileKind[] | 'fizz'>> = {
  roller: ['spinR', 'spinL'], oneeighty: ['spinR', 'spinL'], pusher: ['shove'], force: ['shove'], puller: ['slurp'], vacuum: ['slurp'],
  detonator: 'fizz', regrowth: 'fizz', fusewarm: 'fizz', defuse: 'fizz',
};
/** The Daily deals no tiles, so its deck must already hold a partner for each of its mutations. */
function makeThemWork(s: RunState): void {
  const wanted = s.mutations.map((m) => PARTNER[m.id]);
  for (const want of wanted) {
    if (want === 'fizz') {
      const plain = shuffle(s, s.deck.filter((t) => !isSpecial(t) && t.pips.includes(1)));
      while (s.deck.filter((t) => t.pips.includes(3)).length < 2) upgradePip(s, plain.pop()!, 3);
    } else if (want && !s.deck.some((t) => want.includes(t.kind))) {
      const spare = s.deck.filter((t) => isSpecial(t) && !wanted.some((w) => Array.isArray(w) && w.includes(t.kind)));
      pick(s, spare).kind = pick(s, want);
    }
  }
}

const setPhase = (c: Ctx, phase: RunPhase): void => {
  c.s.phase = phase;
  emit(c, { e: 'phase', phase: clone(phase) });
};
const inPhase = <K extends RunPhase['t']>(s: RunState, t: K): Extract<RunPhase, { t: K }> => {
  if (s.phase.t !== t) illegal(`Not possible right now (${s.phase.t}).`);
  return s.phase as Extract<RunPhase, { t: K }>;
};

/** How good tiles found at this point are: 0..1 over the run, and Lucky Sock always goes on top. */
const quality = (s: RunState): number => Math.min(1, s.stage.index / (RUN_STAGES - 1)) + mut(s, 'lucky') * 0.2;

// ---- draft -------------------------------------------------------------------------------------------------

export function afterClear(c: Ctx): void {
  if (c.s.stage.index === RUN_STAGES - 1 && !c.s.x.beaten) {
    c.s.x.beaten = 1;
    setPhase(c, { t: 'won' });
  } else openDraft(c);
}

function openDraft(c: Ctx): void {
  const { s } = c;
  const n = Math.max(2, 3 + mut(s, 'choosy') - (s.grime >= 9 ? 1 : 0));
  const options: Tile[] = [randomPlain(s, quality(s))];
  let specials = 0;
  while (options.length < n) {
    const t = specials < 2 ? randomTile(s, quality(s)) : randomPlain(s, quality(s));
    if (isSpecial(t)) specials++;
    options.push(t);
  }
  setPhase(c, { t: 'draft', options: shuffle(s, options), picksLeft: 1 + mut(s, 'greed'), skipCrumbs: CRUMBS.draftSkip });
}

export function draftPick(c: Ctx, index: number): void {
  const p = inPhase(c.s, 'draft');
  const tile = p.options[index];
  if (!tile) illegal('No such tile.');
  c.s.deck.push(cloneTile(tile));
  const options = p.options.filter((_, i) => i !== index);
  if (p.picksLeft > 1 && options.length) setPhase(c, { ...p, options, picksLeft: p.picksLeft - 1 });
  else afterDraft(c);
}
export function draftSkip(c: Ctx): void {
  const p = inPhase(c.s, 'draft');
  addCrumbs(c, p.skipCrumbs, 'skip');
  afterDraft(c);
}
function afterDraft(c: Ctx): void {
  if (c.s.stage.mode === 'boss') offer(c, 3, 'boss', 'boss');
  else if (c.s.x.grimy) offer(c, 3, 'grimy', 'grimy');
  else openDoors(c);
}

// ---- mutations ---------------------------------------------------------------------------------------------

type Source = Extract<RunPhase, { t: 'mutation' }>['source'];
function offer(c: Ctx, n: number, table: RarityTable, source: Source): void {
  const options = offerMutations(c.s, n, table);
  if (options.length) setPhase(c, { t: 'mutation', options, source });
  else {
    addCrumbs(c, PRICES.mutation.uncommon, 'nothingLeft');
    afterMutation(c, source);
  }
}
export function mutationPick(c: Ctx, index: number): void {
  const p = inPhase(c.s, 'mutation');
  if (!p.options[index]) illegal('No such mutation.');
  gainMutation(c.s, p.options[index]);
  afterMutation(c, p.source);
}
const afterMutation = (c: Ctx, source: Source): void => (source === 'grimy' ? openDoors(c) : nextStage(c));

// ---- doors -------------------------------------------------------------------------------------------------

const DOOR_WEIGHT: Record<DoorKind, number> = { shop: 30, lab: 22, nest: 14, event: 24, grimy: 16 };

function openDoors(c: Ctx): void {
  const { s } = c;
  const pool = (Object.keys(DOOR_WEIGHT) as DoorKind[]).filter((d) => d !== 'grimy' || !isBossIndex(s.stage.index + 1));
  const doors: DoorKind[] = [];
  const n = int(s, 3) ? 3 : 2;
  while (doors.length < n) doors.push(weighted(s, pool.filter((d) => !doors.includes(d)), (d) => DOOR_WEIGHT[d]));
  setPhase(c, { t: 'doors', doors });
}
export function door(c: Ctx, index: number): void {
  const { s } = c;
  const kind = inPhase(s, 'doors').doors[index];
  if (!kind) illegal('No such door.');
  if (kind === 'shop') openShop(c);
  else if (kind === 'lab') setPhase(c, { t: 'lab' });
  else if (kind === 'nest') offer(c, 2, 'nest', 'nest');
  else if (kind === 'event') setPhase(c, { t: 'event', event: dealMishap(s) });
  else {
    s.grimyNext = true;
    nextStage(c);
  }
}
function nextStage(c: Ctx): void {
  startStage(c, c.s.stage.index + 1);
}

// ---- shop --------------------------------------------------------------------------------------------------

const priced = (s: RunState, n: number): number => Math.round(n * (s.grime >= 6 ? GRIME.price6 : 1));
const tilePrice = (t: Tile): number => PRICES.tile + Math.max(0, pipCount(t) - 5) + t.pips.filter((p) => p === 2).length * 2 + (isSpecial(t) ? t.dirs.length : 0);

function stock(s: RunState): ShopItem[] {
  const tiles = [randomPlain(s, quality(s)), randomSpecial(s, quality(s)), randomTile(s, quality(s))];
  return [
    ...tiles.map((tile, i): ShopItem => ({ id: `tile${i}`, type: 'tile', price: priced(s, tilePrice(tile)), sold: false, tile })),
    ...offerMutations(s, 2, 'shop').map((mutation, i): ShopItem => ({ id: `mutation${i}`, type: 'mutation', price: priced(s, PRICES.mutation[MUTATIONS[mutation].rarity]), sold: false, mutation })),
  ];
}
function openShop(c: Ctx): void {
  const { s } = c;
  s.x.rerolls = 0;
  s.x.freeReroll = 0;
  setPhase(c, { t: 'shop', items: [...stock(s), { id: 'remove', type: 'remove', price: priced(s, PRICES.remove), sold: false }, rerollItem(s)], rerollPrice: rerollItem(s).price });
}
const rerollItem = (s: RunState): ShopItem => ({ id: 'reroll', type: 'reroll', price: priced(s, PRICES.reroll + s.x.rerolls * PRICES.rerollStep), sold: false });

function restock(c: Ctx): void {
  const p = inPhase(c.s, 'shop');
  setPhase(c, { t: 'shop', items: [...stock(c.s), p.items.find((i) => i.type === 'remove')!, rerollItem(c.s)], rerollPrice: rerollItem(c.s).price });
}
export function shopBuy(c: Ctx, id: string, deckUid?: number): void {
  const { s } = c;
  const p = inPhase(s, 'shop');
  const item = p.items.find((i) => i.id === id);
  if (!item || item.sold) illegal('Not for sale.');
  if (item.price > s.crumbs) illegal('Not enough crumbs.');
  if (item.type === 'remove') {
    if (!s.deck.some((t) => t.uid === deckUid)) illegal('Pick a tile to remove.');
    if (s.deck.length <= MIN_DECK) illegal(`Your deck can't go below ${MIN_DECK} tiles.`);
    s.deck = s.deck.filter((t) => t.uid !== deckUid);
  }
  addCrumbs(c, -item.price, 'shop');
  if (item.type === 'reroll') {
    s.x.rerolls++;
    restock(c);
    return;
  }
  if (item.tile) s.deck.push(cloneTile(item.tile));
  if (item.mutation) gainMutation(s, item.mutation);
  item.sold = true;
  setPhase(c, { ...p });
}
/** The rewarded-ad reroll: once per shop, and it does not raise the price. */
export function shopRerollFree(c: Ctx): void {
  inPhase(c.s, 'shop');
  if (c.s.x.freeReroll) illegal('One free reroll per shop.');
  c.s.x.freeReroll = 1;
  restock(c);
}
export function shopLeave(c: Ctx): void {
  inPhase(c.s, 'shop');
  nextStage(c);
}

// ---- lab ---------------------------------------------------------------------------------------------------

const deckTile = (s: RunState, uid: number): Tile => s.deck.find((t) => t.uid === uid) ?? illegal('That tile is not in your deck.');

export function labFuse(c: Ctx, a: number, b: number): void {
  const { s } = c;
  inPhase(s, 'lab');
  if (a === b) illegal('Pick two different tiles.');
  if (s.deck.length <= MIN_DECK) illegal(`Your deck can't go below ${MIN_DECK} tiles.`);
  const fused = { ...fuseTiles(deckTile(s, a), deckTile(s, b)), uid: s.nextUid++ };
  s.deck = s.deck.filter((t) => t.uid !== b).map((t) => (t.uid === a ? fused : t));
  nextStage(c);
}
export function labPaint(c: Ctx, uid: number, pip: number, zing: boolean): void {
  inPhase(c.s, 'lab');
  const t = deckTile(c.s, uid);
  const now = t.pips[pip];
  if (now === undefined) illegal('Pick a pip.');
  if (zing ? now === 0 || now === 2 : now !== 0) illegal(zing ? 'Pick a goo pip.' : 'Pick an empty spot.');
  t.pips[pip] = zing ? 2 : 1;
  nextStage(c);
}
export function labSkip(c: Ctx): void {
  inPhase(c.s, 'lab');
  nextStage(c);
}

// ---- mishaps ------------------------------------------------------------------------------------------------

export function eventChoose(c: Ctx, id: string): void {
  const { event } = inPhase(c.s, 'event');
  if (event.result) illegal('Already decided.');
  const out = chooseMishap(c, event.id, id, quality(c.s)) ?? illegal('Not an option.');
  if (out.mutations) c.s.x.eventOffer = out.mutations.n * 10 + EVENT_TABLES.indexOf(out.mutations.table);
  setPhase(c, { t: 'event', event: { ...event, options: [], result: out.text } });
}
const EVENT_TABLES: RarityTable[] = ['event', 'eventRare', 'nest'];

export function eventLeave(c: Ctx): void {
  inPhase(c.s, 'event');
  const { eventOffer } = c.s.x;
  delete c.s.x.eventOffer;
  if (eventOffer) offer(c, Math.floor(eventOffer / 10), EVENT_TABLES[eventOffer % 10], 'event');
  else nextStage(c);
}

// ---- end of run --------------------------------------------------------------------------------------------

export function endless(c: Ctx): void {
  inPhase(c.s, 'won');
  openDraft(c);
}
export function finish(c: Ctx): void {
  const { s } = c;
  if (s.phase.t !== 'won' && !(s.phase.t === 'stage' && s.stage.status === 'failed')) illegal('The run is still going.');
  endRun(c);
}
