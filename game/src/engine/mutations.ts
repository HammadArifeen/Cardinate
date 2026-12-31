import type { MutationDef, MutationId, Rarity, RunState } from '../contract/types';
import { M, OOZE_CAP, RARITY_WEIGHTS, STRETCHY_OOZES, type RarityTable } from './balance';
import { weighted } from './rng';

const def = (id: MutationId, rarity: Rarity, max: number, name: string, text: string): MutationDef => ({ id, name, text, rarity, max });

const LIST: MutationDef[] = [
  def('topdog', 'common', 5, 'Top Shelf', 'Tiles that ooze in the top row get +1 mult.'),
  def('bottomfeeder', 'common', 5, 'Skirting Board', 'Tiles that ooze in the bottom row get +1 mult.'),
  def('lefty', 'common', 5, 'Hot Tap', 'Tiles that ooze in the left column get +1 mult.'),
  def('righty', 'common', 5, 'Cold Tap', 'Tiles that ooze in the right column get +1 mult.'),
  def('bullseye', 'common', 3, 'Plughole', `The tile in the very middle oozes with +${M.bullseye} mult.`),
  def('extratoss', 'common', 3, 'Butterfingers', '+1 toss in every stage. Oops-a-daisy.'),
  def('snackdrawer', 'common', 3, 'Snack Drawer', `Find ${M.snackdrawer} extra crumbs after every stage.`),
  def('choosy', 'common', 2, 'Fussy Eater', 'Drafts offer 1 more tile to turn your nose up at.'),
  def('thickskin', 'common', 3, 'Non-Stick', `Targets are ${Math.round((1 - M.thickskin) * 100)}% lower from the next stage on.`),
  def('stretchy', 'common', 1, 'Extra Stretchy', `Each tile can ooze ${OOZE_CAP + STRETCHY_OOZES} times in one play instead of ${OOZE_CAP}.`),
  def('starter', 'common', 1, 'Wet Floor', `Your first play of each stage gets +${M.starter} mult.`),
  def('cornered', 'common', 2, 'Corner Shop', `Tiles that ooze in a corner get +${M.cornered} mult.`),

  def('bighand', 'uncommon', 2, 'Big Mitts', 'Hold 1 more tile in your hand.'),
  def('onemore', 'uncommon', 3, 'Five More Minutes', '+1 play in every stage. You promised.'),
  def('roller', 'uncommon', 1, 'Lazy Susan', 'Every tile that gets spun turns one goo pip into a Zing.'),
  def('pusher', 'uncommon', 1, 'Elbow Grease', 'Every tile that gets shoved turns one goo pip into a Zing.'),
  def('puller', 'uncommon', 1, 'Curly Straw', 'Every tile that gets slurped turns one goo pip into a Zing.'),
  def('oneeighty', 'uncommon', 1, 'Spin Cycle', 'Twisters go twice: two turns and two extra oozes.'),
  def('force', 'uncommon', 1, "Slip 'n' Slide", 'Shovers hit the whole line and send it sliding to the wall.'),
  def('vacuum', 'uncommon', 1, 'Industrial Straw', 'Slurpers reach the whole line and pull it all in.'),
  def('detonator', 'uncommon', 1, 'Shaken Can', 'A tile that blows up makes its 4 neighbours ooze.'),
  def('regrowth', 'uncommon', 1, 'Mystery Mould', 'A tile that blows up is replaced by a random one.'),
  def('lucky', 'uncommon', 3, 'Lucky Sock', 'Drafts and shops offer juicier tiles.'),
  def('lefthandpath', 'uncommon', 1, 'Every Other Day', `Odd plays score nothing. Even plays score x${M.lefthand}.`),
  def('loner', 'uncommon', 1, 'Quiet Corner', 'Once a stage, a tile placed next to nothing gives +1 play. The first tile is exempt.'),
  def('fusewarm', 'uncommon', 1, 'Warm Fizz', `Each lit Fizz gives its goo +${M.fusewarm} mult.`),
  def('crumbtrail', 'uncommon', 1, 'Crumb Trail', `Every ${M.crumbtrailEvery}th pip you score drops a crumb.`),

  def('extrapop', 'rare', 2, 'Bubble Wrap', '+1 pop in every stage. Impossible to resist.'),
  def('starchild', 'rare', 1, 'Glitter Spill', `Every ${M.starchildEvery}th pip you score becomes a Zing. You'll never get it out.`),
  def('fizzician', 'rare', 1, 'Sherbet Dip', `Every ${M.fizzicianEvery}th scored pip turns to Fizz, at most one per play. Blasts pay double.`),
  def('defuse', 'rare', 1, 'Flat Cola', 'Fizz turns into Zing instead of blowing up.'),
  def('danger', 'rare', 1, 'Do Not Shake', `Zings become Fizz after scoring, and Fizz blasts pay x${M.dangerBlast}.`),
  def('aftershock', 'rare', 1, 'Splash Zone', 'After a pop, every tile next to the splash oozes.'),
  def('splitter', 'rare', 1, 'Leftovers', `Pops leave ${M.splitterPips} random goo pips behind.`),
  def('snowball', 'rare', 1, 'Pop Till You Drop', 'Each pop gives later pops this stage +1 mult.'),
  def('twins', 'rare', 1, 'Double Dip', 'Your first tile each stage goes down and a copy hops back into your hand.'),
  def('bigbang', 'rare', 1, 'Low Ceiling', `Pops reach every size tier with ${Math.round((1 - M.bigbang) * 100)}% fewer pips.`),
  def('greed', 'rare', 1, 'Second Helping', 'Take 2 tiles from every draft.'),

  def('megagoo', 'legendary', 1, 'Superglue', 'Diagonal pips connect too.'),
  def('perpetual', 'legendary', 1, 'Bottomless Bucket', `Popping ${M.perpetualSize} pips or more gives the pop back, up to ${M.perpetualTimes} times a stage.`),
  def('goldengoo', 'legendary', 1, 'Golden Syrup', `Pops of ${M.goldengooSize}+ pay 1 crumb per ${M.goldengooPer} pips on top of the points.`),
];
export const MUTATIONS = Object.fromEntries(LIST.map((d) => [d.id, d])) as Record<MutationId, MutationDef>;
export const MUTATION_IDS = LIST.map((d) => d.id);

export const mut = (s: RunState, id: MutationId): number => s.mutations.find((m) => m.id === id)?.n ?? 0;

export function gainMutation(s: RunState, id: MutationId): void {
  const have = s.mutations.find((m) => m.id === id);
  if (have) have.n++;
  else s.mutations.push({ id, n: 1 });
}

/** The unlock list has no field in RunState, so it is kept as two bit masks in the scratch space. */
export function storeUnlocked(s: RunState, ids: readonly MutationId[] | undefined): void {
  const mask = [0, 0];
  MUTATION_IDS.forEach((id, i) => { if (!ids || ids.includes(id)) mask[i >> 5] += 2 ** (i & 31); });
  [s.x.unlockedA, s.x.unlockedB] = mask;
}
const isUnlocked = (s: RunState, id: MutationId): boolean => {
  const i = MUTATION_IDS.indexOf(id);
  return Math.floor((i < 32 ? s.x.unlockedA : s.x.unlockedB) / 2 ** (i & 31)) % 2 === 1;
};

/** Up to n different mutations the player can still take, by rarity; falls back to other rarities if a pool is empty. */
export function offerMutations(s: RunState, n: number, table: RarityTable, exclude: readonly MutationId[] = []): MutationId[] {
  const out: MutationId[] = [];
  const weights = RARITY_WEIGHTS[table];
  while (out.length < n) {
    const pool = LIST.filter((d) => isUnlocked(s, d.id) && mut(s, d.id) < d.max && !out.includes(d.id) && !exclude.includes(d.id));
    if (!pool.length) break;
    const rarities = [...new Set(pool.map((d) => d.rarity))];
    const wanted = rarities.filter((r) => weights[r] > 0);
    const rarity = wanted.length ? weighted(s, wanted, (r) => weights[r]) : rarities[0];
    const ids = pool.filter((d) => d.rarity === rarity);
    out.push(weighted(s, ids, () => 1).id);
  }
  return out;
}
