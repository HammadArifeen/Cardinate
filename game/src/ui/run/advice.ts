/** What the game says out loud during a stage: one-time tips and the "out of plays" prompt. Pure, so it can be tested. */
import type { BonusGoal, RunState } from '../../contract/types';
import { engine } from '../../engine';
import { abilityCouldHelp } from '../../engine/companions';
import { plural } from './words';

const ooz = (s: RunState) => engine.companions[s.ability.companion].name;
const biggest = (s: RunState) => engine.groups(s).reduce((n, g) => Math.max(n, g.size), 0);
const full = (s: RunState) => s.stage.board.every(Boolean);
const canPop = (s: RunState) => (s.stage.pops > 0 || s.stage.freePop) && engine.groups(s).length > 0;

/* ---- out of plays ---- */
export interface LastChance { title: string; text: string; /** points still missing, 0 when there is no target */ left: number; ability: boolean }
/** Set whenever no tile can go down but the stage is not decided yet. It names everything that is left to do. */
export function lastChance(s: RunState): LastChance | null {
  const st = s.stage;
  if (s.phase.t !== 'stage' || st.status !== 'playing') return null;
  const pop = canPop(s), ability = abilityCouldHelp(s);
  // a full board with a pop left is normal play: the player still wants to see the hand
  if (st.plays > 0 && (!full(s) || pop)) return null;
  const text = pop && ability ? `Hold a goo to pop it, or tap ${ooz(s)}.` : pop ? 'Hold a goo to pop it.' : ability ? `Last chance: tap ${ooz(s)}.` : 'Nothing left to try.';
  return { title: st.plays > 0 ? 'No room left' : 'Out of plays', text, left: Math.max(0, st.target - st.score), ability };
}

/* ---- bonus goal ---- */
export const rewardWords = (r: BonusGoal['reward']) =>
  [r.crumbs && plural(r.crumbs, 'crumb'), r.tosses && plural(r.tosses, 'extra toss', 'extra tosses'), r.plays && plural(r.plays, 'extra play')].filter(Boolean).join(' and ');
/** What the chip in the HUD says. "Plays left" goals count down, so they read as safe or missed instead of 0/3. */
export function bonusState(b: BonusGoal, plays: number): { text: string; state: 'done' | 'on' | 'missed' } {
  if (b.done) return { text: 'Done', state: 'done' };
  if (b.kind === 'playsleft') return plays >= b.need ? { text: 'On track', state: 'on' } : { text: 'Missed', state: 'missed' };
  return { text: b.need > 1 ? `${Math.min(b.have, b.need)}/${b.need}` : 'Bonus', state: 'on' };
}

/* ---- one-time tips ---- */
export interface Tip { key: string; text: string }
interface Rule { key: string; when: (s: RunState, fresh: boolean) => boolean; text: (s: RunState) => string; /** answers something that just happened, so it does not wait its turn */ now?: boolean }
/** Two short lines at most: 60 letters fit beside Blip on a 320 px phone. */
export const TIP_LETTERS = 64;
const hasPip = (s: RunState, p: number) => s.stage.hand.some((t) => t.pips.includes(p as 1));
const special = (s: RunState) => s.stage.hand.find((t) => t.kind !== 'plain');
/** Stage 1 of a run belongs to the tutorial. A Daily or a dare is a single stage 1, so it teaches as it goes. */
const learned = (s: RunState) => s.mode !== 'run' || s.stage.index >= 1;
export const RULES: Rule[] = [
  { key: 'full', now: true, when: (s) => full(s) && canPop(s), text: () => 'No room left. Hold a goo to pop it.' },
  { key: 'slick', now: true, when: (s) => s.stage.slick > 0 && learned(s), text: (s) => `Slippery floor! +${s.stage.slick} to every multiplier this stage.` },
  { key: 'place', now: true, when: (s, fresh) => fresh && s.mode !== 'run' && s.stage.playsUsed === 0, text: () => 'Drag a tile to the floor. Touching goo joins up.' },
  { key: 'prime', when: (s) => learned(s) && s.stage.popsUsed === 0 && s.stage.pops > 0 && s.stage.plays >= 6 && biggest(s) >= 10, text: () => 'Hold a goo of 10+ to pop it. It leaves the floor slippery.' },
  { key: 'turn', when: (s, fresh) => (s.mode === 'run' ? s.stage.index === 1 && s.stage.playsUsed === 0 : fresh) && s.stage.cleaner?.id !== 'tumbles', text: () => 'Tap a tile to turn it before you drop it.' },
  { key: 'boss', now: true, when: (s) => !!s.stage.cleaner?.intent, text: () => 'Yellow stripes show what the cleaner does next.' },
  { key: 'ability', when: (s) => { if (!s.ability.ready) return false; const t = engine.legalTargets(s); return engine.companions[s.ability.companion].target === 'none' || !!(t.cells.length || t.pips.length || t.hand.length); }, text: (s) => `${ooz(s)} is charged up. Tap it, bottom right.` },
  { key: 'fizz', when: (s) => hasPip(s, 3), text: () => 'Black pips fizz. Score one twice and its tile blows up.' },
  { key: 'zing', when: (s) => hasPip(s, 2), text: () => 'The white star is a Zing: +1 to its goo’s multiplier.' },
  { key: 'special', when: (s) => !!special(s), text: (s) => { const i = engine.tileInfo(special(s)!), t = `${i.name}: ${i.text}`; return t.length <= TIP_LETTERS ? t : `${i.name}. Hold it to see what it does.`; } },
  { key: 'toss', when: (s) => learned(s) && s.stage.tosses > 0 && s.stage.playsUsed >= 2, text: () => 'Bad hand? The bin swaps all of it.' },
];
/** Plays that must pass between two tips, so a stage is never one long lecture. */
export const TIP_GAP = 2;
/** The next thing worth saying, or null. `since` = plays since the last tip; `fresh` = never finished the tutorial. */
export function nextTip(s: RunState, seen: readonly string[], since: number, fresh: boolean): Tip | null {
  const r = RULES.find((x) => !seen.includes(`tip.${x.key}`) && (x.now || since >= TIP_GAP) && x.when(s, fresh));
  return r ? { key: r.key, text: r.text(s) } : null;
}
