/** Blip teaches: five beats for the first stage, then one-time hints when something new turns up. */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import type { Cell, PipPos, RunState } from '../../contract/types';
import type { BoardApi } from '../../contract/api';
import { Oozling } from '../../art';
import { TUTORIAL_CELLS, engine } from '../../engine';
import { meta } from '../../meta';
import { platform } from '../../platform';
import { busy, getBoard, phase, run, targeting } from '../game';
import { sheet, tap } from '../store';
import { Bubble, turned } from './bits';
import { useGameEvent } from './events';

export const isTutorial = (s: RunState | null) => !!s && s.mode === 'run' && s.stage.index === 0 && !meta.profile.value.tutorialDone;
export function endTutorial(skipped: boolean) {
  if (meta.profile.value.tutorialDone) return;
  meta.profile.value = { ...meta.profile.value, tutorialDone: true };
  meta.setSettings({}); // persists the profile
  platform.track('tutorial_end', { skipped });
  getBoard()?.hint(null);
}

export function Coach({ children, onTap, mood = 'idle', extra }: { children: ComponentChildren; onTap?: () => void; mood?: 'idle' | 'happy' | 'ready'; extra?: ComponentChildren }) {
  return (
    <div class="rn-coach">
      <Bubble art={<Oozling id="blip" size={62} mood={mood} />} onClick={onTap && tap(onTap)}>{children}</Bubble>
      {extra}
    </div>
  );
}

type Beat = 'drag' | 'join' | 'turn' | 'grow' | 'pop' | 'done';
type Hint = Parameters<BoardApi['hint']>[0];
interface Spot { hand: number; cell: Cell; size: number; links: number }

function bestSpot(s: RunState): Spot | null {
  let best: Spot | null = null;
  for (let hand = 0; hand < s.stage.hand.length; hand++) for (let cy = 0; cy < 5; cy++) for (let cx = 0; cx < 5; cx++) {
    if (s.stage.board[cy * 5 + cx]) continue;
    const p = engine.previewPlace(s, hand, { cx, cy });
    if (!p.ok) continue;
    const near = -Math.abs(cx - 2) - Math.abs(cy - 2), score = p.size * 10 + p.links.length + near * .1;
    const b = best && best.size * 10 + best.links - (Math.abs(best.cell.cx - 2) + Math.abs(best.cell.cy - 2)) * .1;
    if (b == null || score > b) best = { hand, cell: { cx, cy }, size: p.size, links: p.links.length };
  }
  return best;
}
function bigGoo(s: RunState): { at: PipPos; size: number } | null {
  const g = engine.groups(s).sort((a, b) => b.size - a.size)[0];
  if (!g) return null;
  const mx = g.pips.reduce((n, p) => n + p.gx, 0) / g.size, my = g.pips.reduce((n, p) => n + p.gy, 0) / g.size;
  const at = [...g.pips].sort((a, b) => Math.hypot(a.gx - mx, a.gy - my) - Math.hypot(b.gx - mx, b.gy - my))[0];
  return { at: { gx: at.gx, gy: at.gy }, size: g.size };
}

const SAY: Record<Beat, string> = {
  drag: 'Drag this onto the floor.',
  join: 'Goo that touches joins up. Put this next to it.',
  grow: 'See? One goo now. Make it bigger.',
  turn: 'Tap this tile to turn it. Free, any time.',
  pop: 'That is a big one. Hold your finger on it to pop it!',
  done: 'Lovely mess. Fill the tube up top to clear the room.',
};
export function Tutorial() {
  const [beat, setBeat] = useState<Beat>(() => { const s = run.peek(); return !s || !s.stage.playsUsed ? 'drag' : s.stage.popsUsed ? 'done' : 'grow'; });
  const s = run.value, idle = !busy.value && !!s && phase.value.t === 'stage' && !sheet.value && !targeting.value;
  const turnedOnce = useRef(false);

  useGameEvent((ev) => {
    if (ev.e === 'rotateHand') { turnedOnce.current = true; meta.markSeen('tip.turn'); }
    if (ev.e === 'pop') { setBeat('done'); }
    if (ev.e === 'cleared') endTutorial(false);
  });
  useEffect(() => {
    if (!s || !idle || beat === 'done') return;
    const used = s.stage.playsUsed, goo = bigGoo(s);
    let next: Beat = beat;
    const lop = s.stage.hand.findIndex((t) => { const r = turned(t, 1); return r.pips.join() !== t.pips.join() || (r.dirs[0] !== t.dirs[0]); });
    if (used === 0) next = 'drag';
    else if (used === 1) next = 'join';
    else if (used >= 3 && !turnedOnce.current && lop >= 0 && !s.stage.popsUsed) next = 'turn';
    else if (goo && s.stage.pops > 0 && goo.size >= (used >= 5 ? 5 : 12)) next = 'pop';
    else next = 'grow';
    setBeat(next);
    // the first drags are rigged to line up; after that any good spot will do
    const rig = used < TUTORIAL_CELLS.length ? TUTORIAL_CELLS[used] : null;
    const spot = next === 'turn' ? { hand: lop } : next === 'pop' ? null : rig && !s.stage.board[rig.cy * 5 + rig.cx] && engine.previewPlace(s, 1, rig).ok ? { hand: 1, cell: rig } : bestSpot(s);
    const h: Hint = next === 'pop' && goo ? { kind: 'hold', at: goo.at } : spot ? (next === 'turn' ? { kind: 'tap', hand: spot.hand } : { kind: 'drag', hand: spot.hand, cell: (spot as Spot).cell }) : null;
    getBoard()?.hint(h);
    return () => getBoard()?.hint(null);
  }, [s, idle]);
  useEffect(() => { if (beat !== 'done') return; const id = setTimeout(() => endTutorial(false), 5200); return () => clearTimeout(id); }, [beat]);

  return <Coach key={beat} mood={beat === 'done' ? 'happy' : 'idle'} onTap={beat === 'done' ? () => endTutorial(false) : undefined} extra={beat !== 'done' && <button type="button" class="rn-skip" onClick={tap(() => endTutorial(true))}>Skip</button>}>{SAY[beat]}</Coach>;
}

/* ---- one-time hints ---- */
interface Tip { key: string; when: (s: RunState) => boolean; text: (s: RunState) => string }
const hasPip = (s: RunState, p: number) => s.stage.hand.some((t) => t.pips.includes(p as 1));
const special = (s: RunState) => s.stage.hand.find((t) => t.kind !== 'plain');
const full = (s: RunState) => s.stage.board.every(Boolean);
const TIPS: Tip[] = [
  { key: 'full', when: (s) => full(s) && s.stage.pops > 0, text: () => 'No room left. Hold a goo to pop it and make space.' },
  { key: 'dry', when: (s) => s.stage.plays === 0 && s.stage.pops > 0, text: () => 'Out of plays, but you can still pop what is there.' },
  { key: 'slick', when: (s) => s.stage.slick > 0 && s.stage.index > 0, text: (s) => `Slippery floor! Everything scores x${s.stage.slick + 1} until the stage ends. Now grow a big one.` },
  { key: 'prime', when: (s) => s.stage.index >= 1 && s.stage.popsUsed === 0 && s.stage.biggestGoo >= 10 && s.stage.plays >= 6, text: () => 'Pop a goo of 10 early and the floor gets slippery: more points for the rest of the stage.' },
  { key: 'turn', when: (s) => s.stage.index === 1 && !s.stage.cleaner && s.stage.playsUsed === 0, text: () => 'Tap a tile to turn it before you drop it.' },
  { key: 'boss', when: (s) => !!s.stage.cleaner?.intent, text: () => 'Yellow stripes show what the cleaner does next. Work around them.' },
  { key: 'ability', when: (s) => s.ability.ready, text: (s) => `${engine.companions[s.ability.companion].name} is charged up. Tap it, bottom right.` },
  { key: 'fizz', when: (s) => hasPip(s, 3), text: () => 'Black pips fizz. Score one twice and it blows its tile up for points.' },
  { key: 'zing', when: (s) => hasPip(s, 2), text: () => 'The white star is a Zing. Its goo scores one more times over.' },
  { key: 'special', when: (s) => !!special(s), text: (s) => { const i = engine.tileInfo(special(s)!); return `${i.name}: ${i.text}`; } },
  { key: 'toss', when: (s) => s.stage.index >= 1 && s.stage.tosses > 0 && s.stage.playsUsed >= 2, text: () => 'Bad hand? The bin swaps all of it.' },
];
export function Hints() {
  const [tip, setTip] = useState<{ key: string; text: string } | null>(null);
  const s = run.value, idle = !busy.value && phase.value.t === 'stage' && !sheet.value && !targeting.value && s?.stage.status === 'playing';
  useEffect(() => {
    if (!s || !idle || tip) return;
    const seen = meta.profile.peek().seenHints;
    const t = TIPS.find((x) => !seen.includes(`tip.${x.key}`) && x.when(s));
    if (!t) return;
    const id = setTimeout(() => { if (meta.markSeen(`tip.${t.key}`)) setTip({ key: t.key, text: t.text(s) }); }, t.key === 'boss' && s.stage.playsUsed === 0 ? 5600 : 700);
    return () => clearTimeout(id);
  }, [s, idle, tip]);
  useEffect(() => { if (targeting.value || s?.stage.status !== 'playing') setTip(null); }, [targeting.value, s?.stage.status]);
  useGameEvent((ev) => { if (ev.e === 'place' || ev.e === 'rotateHand' || ev.e === 'pop' || ev.e === 'cleared') setTip(null); });
  if (!tip) return null;
  return <Coach key={tip.key} mood="happy" onTap={() => setTip(null)}>{tip.text}</Coach>;
}
