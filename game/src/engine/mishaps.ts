import type { EventOption, RunEvent, RunState, Tile } from '../contract/types';
import { MIN_DECK } from './balance';
import { emitCharge } from './companions';
import { addCrumbs, type Ctx } from './ctx';
import { mut } from './mutations';
import { chance, pick, shuffle } from './rng';
import { addPip, dudTile, fuseTiles, isSpecial, pipCount, randomPlain, randomSpecial, tileInfo, upgradePip } from './tiles';

/** What an option leads to: a line of text, and possibly a mutation pick. */
export interface Outcome { text: string; mutations?: { n: number; table: 'event' | 'eventRare' | 'nest' } }
interface Choice { id: string; label: string; detail: string; chance?: number; price?: number; blocked?: (s: RunState) => boolean; run: (c: Ctx, quality: number) => Outcome }
interface Mishap { id: string; title: string; text: string; choices: Choice[] }

/** A gamble whose shown odds are the odds rolled. */
const gamble = (id: string, label: string, detail: string, p: number, win: Choice['run'], lose: Choice['run'], blocked?: Choice['blocked']): Choice =>
  ({ id, label, detail, chance: p, blocked, run: (c, q) => (chance(c.s, p) ? win(c, q) : lose(c, q)) });
const crumbs = (n: number, text: string) => (c: Ctx): Outcome => { addCrumbs(c, n, 'event'); return { text }; };

const zingable = (s: RunState): Tile[] => s.deck.filter((t) => t.pips.includes(1));
const noGoo = (s: RunState): boolean => !zingable(s).length;
const weakest = (s: RunState): Tile => s.deck.reduce((m, t) => (pipCount(t) + (isSpecial(t) ? 9 : 0) < pipCount(m) + (isSpecial(m) ? 9 : 0) ? t : m));
const drop = (s: RunState, t: Tile): void => { s.deck = s.deck.filter((d) => d.uid !== t.uid); };
const name = (t: Tile): string => tileInfo(t).name;
const thin = (s: RunState): boolean => s.deck.length <= MIN_DECK;

const MISHAPS: Mishap[] = [
  {
    id: 'sock', title: 'The Lone Sock', text: 'One sock, damp, unaccompanied. It has seen the inside of the machine and will not discuss it.',
    choices: [
      gamble('rummage', 'Rummage in the toe', 'Win 9 crumbs, or nothing but fluff', 0.6, crumbs(9, 'Nine crumbs and a hair clip. You leave the hair clip.'), () => ({ text: 'Fluff. Premium fluff, but fluff.' })),
      { id: 'wear', label: 'Wear it', detail: '+1 toss next stage', run: (c) => { c.s.carry.tosses++; return { text: 'It fits. You have no feet, yet it fits.' }; } },
    ],
  },
  {
    id: 'toaster', title: "The Toaster's Still On", text: 'Orange glow. Smell of regret. Somebody left it running and it is looking at you.',
    choices: [
      gamble('toast', 'Toast a tile', 'A random tile gains a Zing, or else a Fizz', 0.7,
        (c) => { const t = pick(c.s, zingable(c.s)); upgradePip(c.s, t, 2); return { text: `Golden brown. One ${name(t)} comes out sparkling.` }; },
        (c) => { const t = pick(c.s, zingable(c.s)); upgradePip(c.s, t, 3); return { text: 'Burnt on one side. It has started to tick.' }; }, noGoo),
      { id: 'tray', label: 'Empty the crumb tray', detail: '+5 crumbs', run: crumbs(5, 'Five crumbs, some from this decade.') },
    ],
  },
  {
    id: 'plughole', title: 'The Plughole Whispers', text: "It knows your name. Well, it says 'glorp'. Close enough.",
    choices: [
      { id: 'offer', label: 'Offer it a tile', detail: 'Lose the weakest tile in your deck', blocked: thin, run: (c) => { const t = weakest(c.s); drop(c.s, t); return { text: `It swallows the ${name(t)} whole and burps politely.` }; } },
      gamble('shout', 'Whisper back', '+10 crumbs, or drop 4 down the drain', 0.55, crumbs(10, 'You get on famously. It coughs up ten crumbs.'), crumbs(-4, 'You said something about its mother. Four crumbs, gone.')),
    ],
  },
  {
    id: 'cat', title: 'The Cat Has Seen You', text: 'It has not blinked for a minute. Its tail is doing the thing.',
    choices: [
      { id: 'bribe', label: 'Bribe it', detail: 'Pay 4 crumbs, choose 1 of 2 mutations', price: 4, run: () => ({ text: 'It accepts. You have never met. This never happened.', mutations: { n: 2, table: 'event' } }) },
      gamble('stare', 'Stare it out', 'Choose a rare mutation, or next target +15%', 0.4,
        () => ({ text: 'It looks away first. You are now the cat.', mutations: { n: 2, table: 'eventRare' } }),
        (c) => { c.s.x.targetPct = 115; return { text: 'You have no eyelids and still lost. It tells everyone.' }; }),
      { id: 'hide', label: 'Be a puddle', detail: 'Nothing happens', run: () => ({ text: 'You are a very convincing puddle. It drinks a bit of you.' }) },
    ],
  },
  {
    id: 'fridge', title: 'Something in the Fridge', text: "A tub marked 'DO NOT'. The rest of the label has been eaten from the inside.",
    choices: [
      gamble('taste', 'Do', 'Choose 1 of 2 mutations, or lose 1 play next stage', 0.65,
        () => ({ text: 'Tangy. Alive. You feel different.', mutations: { n: 2, table: 'event' } }),
        (c) => { c.s.carry.plays--; return { text: 'You need a little lie down. One play fewer next stage.' }; }),
      { id: 'close', label: 'Do not', detail: '+4 crumbs from the door shelf', run: crumbs(4, 'Sensible. The tub sighs as the light goes out.') },
    ],
  },
  {
    id: 'kettle', title: 'The Kettle Boils Over', text: 'Steam everywhere. Visibility nil. Excellent conditions for goo.',
    choices: [
      { id: 'ride', label: 'Ride the steam', detail: '+2 plays next stage, but its target is 10% higher', run: (c) => { c.s.carry.plays += 2; c.s.x.targetPct = 110; return { text: 'Wheee. You are briefly a cloud.' }; } },
      { id: 'mop', label: 'Hide behind the teabags', detail: '+4 crumbs', run: crumbs(4, 'Four crumbs back here. And a teabag that wants to talk.') },
    ],
  },
  {
    id: 'sofa', title: 'The Sofa Crevice', text: 'Between the cushions: darkness, warmth, and the possibility of biscuit.',
    choices: [
      gamble('shallow', 'Reach in', '+7 crumbs, or a one-pip dud joins your deck', 0.8, crumbs(7, 'Biscuit confirmed.'),
        (c) => { c.s.deck.push(dudTile(c.s)); return { text: 'You pull out something with limescale on it. It follows you.' }; }),
      gamble('deep', 'Reach in further', '+16 crumbs, or a one-pip dud joins your deck', 0.45, crumbs(16, 'An entire, fossilised custard cream.'),
        (c) => { c.s.deck.push(dudTile(c.s)); return { text: 'Something in there shook your hand. A dud came back with you.' }; }),
    ],
  },
  {
    id: 'craft', title: 'The Craft Drawer', text: 'Glitter, googly eyes, a glue gun still warm. Nobody here is supervised.',
    choices: [
      {
        id: 'glue', label: 'Glue two tiles together', detail: 'Two random tiles fuse into one', blocked: thin,
        run: (c) => {
          const [a, b] = shuffle(c.s, c.s.deck.slice());
          const fused = { ...fuseTiles(a, b), uid: c.s.nextUid++ };
          drop(c.s, b);
          c.s.deck = c.s.deck.map((t) => (t.uid === a.uid ? fused : t));
          return { text: `Stuck fast. Your new ${name(fused)} has ${pipCount(fused)} pips and one googly eye.` };
        },
      },
      { id: 'glitter', label: 'Open the glitter', detail: 'A random goo pip in your deck becomes a Zing', blocked: noGoo, run: (c) => { const t = pick(c.s, zingable(c.s)); upgradePip(c.s, t, 2); return { text: 'It is in everything now. Forever. Lovely.' }; } },
    ],
  },
  {
    id: 'viewing', title: 'Surprise Viewing', text: "An estate agent is showing people round. 'And here we have an original wet patch.'",
    choices: [
      { id: 'pose', label: 'Pose as a feature', detail: 'Gain a random special tile', run: (c, q) => { const t = randomSpecial(c.s, q); c.s.deck.push(t); return { text: `They love it. Someone leaves a ${name(t)} as a deposit.` }; } },
      { id: 'curtain', label: 'Hide behind the curtain', detail: '+1 play next stage', run: (c) => { c.s.carry.plays++; return { text: 'Nobody checks curtains. You leave rested.' }; } },
    ],
  },
  {
    id: 'bath', title: 'The Bath Is Overflowing', text: "Somebody said 'I'll just be a minute' an hour ago.",
    choices: [
      { id: 'paddle', label: 'Paddle', detail: '2 random tiles gain a goo pip', run: (c) => { soak(c.s, 2); return { text: 'Refreshing. Two tiles come out plumper.' }; } },
      gamble('dive', 'Cannonball', '5 random tiles gain a goo pip, or 1 loses one', 0.6,
        (c) => { soak(c.s, 5); return { text: 'Magnificent. The ceiling below will never recover.' }; },
        (c) => {
          const t = pick(c.s, c.s.deck.filter((d) => pipCount(d) > 1));
          const i = pick(c.s, t.pips.flatMap((p, k) => (p ? [k] : [])));
          t.pips[i] = 0;
          return { text: 'Belly flop. One tile has lost a pip and all its confidence.' };
        }, (s) => !s.deck.some((t) => pipCount(t) > 1)),
    ],
  },
  {
    id: 'robot', title: 'The Robot Hoover Is Stuck', text: "It has been bumping the same table leg since Sunday. 'Help,' it beeps, 'or do not.'",
    choices: [
      gamble('free', 'Free it', '+12 crumbs, or it eats a random tile', 0.65, crumbs(12, 'It opens its little drawer in thanks. Twelve crumbs.'),
        (c) => {
          if (thin(c.s)) return { text: 'It tries to eat a tile, chokes, and trundles off embarrassed.' };
          const t = pick(c.s, c.s.deck);
          drop(c.s, t);
          return { text: `It thanks you by eating your ${name(t)}.` };
        }),
      { id: 'battery', label: 'Borrow its battery', detail: "Your Oozling's ability is fully charged", blocked: (s) => s.ability.ready, run: (c) => { const a = c.s.ability; a.ready = true; a.charge = a.need; emitCharge(c); return { text: 'The beeping stops. Your Oozling hums at a new pitch.' }; } },
    ],
  },
  {
    id: 'neighbour', title: 'The Neighbour Knocks', text: "'Is that YOUR goo coming through MY ceiling?' It is a fair question.",
    choices: [
      {
        id: 'swap', label: 'Swap a tile to make peace', detail: 'Your weakest tile becomes a bigger one',
        run: (c, q) => { const t = weakest(c.s); drop(c.s, t); const n = randomPlain(c.s, q + 0.45); while (pipCount(n) <= pipCount(t) && addPip(c.s, n) >= 0); c.s.deck.push(n); return { text: `Out goes the ${name(t)}, in comes a ${name(n)}. Good fences, good goo.` }; },
      },
      { id: 'out', label: 'Pretend to be out', detail: '+3 crumbs', run: crumbs(3, 'You hold your breath. You do not have breath. Three crumbs anyway.') },
    ],
  },
  {
    id: 'party', title: 'Leftover Party Balloons', text: 'Eleven of them, slightly soft, drifting about at eye level like tired jellyfish.',
    choices: [
      { id: 'fizz', label: 'Pop one, loudly', detail: 'A random goo pip in your deck becomes a Fizz and you find 6 crumbs', blocked: noGoo, run: (c) => { upgradePip(c.s, pick(c.s, zingable(c.s)), 3); addCrumbs(c, 6, 'event'); return { text: 'Bang. Confetti, six crumbs, and one very nervous tile.' }; } },
      gamble('helium', 'Inhale the helium', 'Choose 1 of 2 common mutations, or a squeaky voice', 0.75,
        () => ({ text: 'You float for a bit. Something in you has changed.', mutations: { n: 2, table: 'nest' } }),
        () => ({ text: 'Hee hee hee. That is all that happens. Hee.' })),
    ],
  },
];
export const MISHAP_IDS = MISHAPS.map((m) => m.id);

function soak(s: RunState, n: number): void {
  shuffle(s, s.deck.filter((t) => pipCount(t) < 9)).slice(0, n).forEach((t) => addPip(s, t));
}

const toOption = (s: RunState, o: Choice): EventOption => ({
  id: o.id, label: o.label, detail: o.detail,
  ...(o.chance !== undefined ? { chance: o.chance } : {}),
  ...((o.price ?? 0) > s.crumbs || o.blocked?.(s) ? { disabled: true } : {}),
});

/** Deal a mishap this run has not had yet; the pack is reshuffled once it runs out. */
export function dealMishap(s: RunState): RunEvent {
  let left = MISHAPS.filter((_, i) => !(Math.floor(s.x.mishaps / 2 ** i) % 2));
  if (!left.length) {
    s.x.mishaps = 0;
    left = MISHAPS;
  }
  const m = pick(s, left);
  s.x.mishaps += 2 ** MISHAPS.indexOf(m);
  return mishapView(s, m.id);
}
export function mishapView(s: RunState, id: string): RunEvent {
  const m = MISHAPS.find((x) => x.id === id)!;
  return { id: m.id, title: m.title, text: m.text, options: m.choices.map((o) => toOption(s, o)) };
}

export function chooseMishap(c: Ctx, eventId: string, optionId: string, quality: number): Outcome | null {
  const o = MISHAPS.find((m) => m.id === eventId)?.choices.find((x) => x.id === optionId);
  if (!o || toOption(c.s, o).disabled) return null;
  if (o.price) addCrumbs(c, -o.price, 'event');
  return o.run(c, quality + mut(c.s, 'lucky') * 0.1);
}
