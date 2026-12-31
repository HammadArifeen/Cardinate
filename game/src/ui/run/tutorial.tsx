/** Blip teaches: five beats for the first stage, then one-time hints when something new turns up. */
import { signal } from '@preact/signals';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import type { Cell, PipPos, RunState } from '../../contract/types';
import type { BoardApi } from '../../contract/api';
import { Oozling } from '../../art';
import { TUTORIAL_CELLS, engine } from '../../engine';
import { meta } from '../../meta';
import { platform } from '../../platform';
import { busy, getBoard, phase, run, targeting } from '../game';
import { fmt, sheet, tap } from '../store';
import { Btn } from '../kit';
import { TIP_GAP, lastChance, nextTip, type Tip } from './advice';
import { Bubble, trayBox, turned } from './bits';
import { giveUpSheet } from './sheets';
import { useGameEvent } from './events';

export const isTutorial = (s: RunState | null) => !!s && s.mode === 'run' && s.stage.index === 0 && !meta.profile.value.tutorialDone;
export function endTutorial(skipped: boolean) {
  if (meta.profile.value.tutorialDone) return;
  meta.profile.value = { ...meta.profile.value, tutorialDone: true };
  meta.setSettings({}); // persists the profile
  platform.track('tutorial_end', { skipped });
  getBoard()?.hint(null);
}

/** True while a finger is on the board: whatever Blip is saying gets out of the way. */
export const handling = signal(false);

export function Coach({ children, onTap, mood = 'idle', extra, class: c = '' }: { children: ComponentChildren; onTap?: () => void; mood?: 'idle' | 'happy' | 'ready'; extra?: ComponentChildren; class?: string }) {
  return (
    <div class={`rn-coach ${c} ${handling.value ? 'away' : ''}`}>
      <Bubble art={<Oozling id="blip" size={62} mood={mood} />} onClick={onTap && tap(onTap)}>{children}</Bubble>
      {extra}
    </div>
  );
}

type Beat = 'goal' | 'drag' | 'join' | 'turn' | 'grow' | 'pop' | 'done';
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

const SAY: Record<Beat, (s: RunState) => string> = {
  goal: (s) => `Fill this to ${s.stage.target} to clear the room.`,
  drag: () => 'Drag this onto the floor.',
  join: () => 'Put this next to it. Goo that touches joins up.',
  grow: () => 'See? One goo now. Make it bigger.',
  turn: () => 'Tap this tile to turn it. Free, any time.',
  pop: () => 'That is a big one. Hold it to pop it!',
  done: (s) => (s.stage.score >= s.stage.target ? 'KER-SPLAT! Popping pays the most.' : 'Lovely mess. Now fill the tube up top.'),
};
const GOAL_MS = 2800;
export function Tutorial() {
  const [beat, setBeat] = useState<Beat>(() => { const s = run.peek(); return !s || !s.stage.playsUsed ? 'goal' : s.stage.popsUsed ? 'done' : 'grow'; });
  const [told, setTold] = useState(beat !== 'goal');
  const s = run.value, idle = !busy.value && !!s && phase.value.t === 'stage' && !sheet.value && !targeting.value;
  const turnedOnce = useRef(false);

  useGameEvent((ev) => {
    if (ev.e === 'rotateHand') { turnedOnce.current = true; meta.markSeen('tip.turn'); }
    if (ev.e === 'place') setTold(true);
    if (ev.e === 'pop') setBeat('done');
    if (ev.e === 'cleared') endTutorial(false);
  });
  useEffect(() => {
    if (!s || !idle || !told || beat === 'done' || s.stage.popsUsed > 0) return;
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
  }, [s, idle, told]);
  useEffect(() => { if (told) return; const id = setTimeout(() => setTold(true), GOAL_MS); return () => clearTimeout(id); }, [told]);
  useEffect(() => { if (beat !== 'done') return; const id = setTimeout(() => endTutorial(false), 5200); return () => clearTimeout(id); }, [beat]);

  if (!s) return null;
  const skip = <button type="button" class="rn-skip" onClick={tap(() => endTutorial(true))}>Skip</button>;
  return <Coach key={beat} class={beat === 'goal' ? 'goal' : ''} mood={beat === 'done' ? 'happy' : 'idle'} onTap={beat === 'done' ? () => endTutorial(false) : beat === 'goal' ? () => setTold(true) : undefined} extra={beat !== 'done' && skip}>{SAY[beat](s)}</Coach>;
}

/* ---- one-time hints ---- */
const SHORT = 700, READ_MS = 4500;
let last = { seed: '', plays: 0 };
export function Hints() {
  const [tip, setTip] = useState<Tip | null>(null);
  const s = run.value, idle = !busy.value && phase.value.t === 'stage' && !sheet.value && !targeting.value && s?.stage.status === 'playing';
  useEffect(() => {
    if (!s || !idle || tip || lastChance(s)) return;
    const p = meta.profile.peek(), since = last.seed === s.seed ? s.stats.plays - last.plays : TIP_GAP;
    const t = nextTip(s, p.seenHints, since, !p.tutorialDone);
    if (!t) return;
    // let the banner or the boss finish their entrance first
    const wait = s.stage.playsUsed > 0 ? 700 : s.stage.mode === 'boss' ? 5600 : s.stage.bonus ? 3400 : 2100;
    const id = setTimeout(() => { if (!handling.peek() && meta.markSeen(`tip.${t.key}`)) { last = { seed: s.seed, plays: s.stats.plays }; setTip(t); } }, wait);
    return () => clearTimeout(id);
  }, [s, idle, tip]);
  useEffect(() => { if (targeting.value || s?.stage.status !== 'playing') setTip(null); }, [targeting.value, s?.stage.status]);
  useEffect(() => setTip(null), [s?.seed, s?.stage.index]);
  useGameEvent((ev) => { if (ev.e === 'place' || ev.e === 'rotateHand' || ev.e === 'pop' || ev.e === 'cleared') setTip(null); });
  // on short screens there is no room beside a cleaner, so the tip covers it only for as long as it takes to read
  useEffect(() => {
    if (!tip || !run.peek()?.stage.cleaner || innerHeight > SHORT) return;
    const id = setTimeout(() => setTip(null), READ_MS);
    return () => clearTimeout(id);
  }, [tip]);
  if (!tip) return null;
  return <Coach key={tip.key} class={s?.mode !== 'run' ? 'solo' : ''} mood="happy" onTap={() => setTip(null)}>{tip.text}</Coach>;
}

/* ---- out of plays ---- */
/** Lies over the hand, which is no use to anyone by then. Stays until something changes. */
export function LastChance() {
  const s = run.value, idle = !busy.value && phase.value.t === 'stage' && !targeting.value;
  const c = s && idle ? lastChance(s) : null;
  if (!s || !c) return null;
  const tray = trayBox();
  return (
    <div class="rn-last" role="status" style={tray ? { top: `${tray.top}px`, minHeight: `${tray.height}px` } : undefined}>
      <div class="grow"><b class="d">{c.title}{c.left > 0 && <span>{fmt(c.left)} to go</span>}</b><p>{c.text}</p></div>
      <Btn kind="tile" size="sm" class="rn-soft" onClick={giveUpSheet}>{s.mode === 'run' ? 'Give up' : 'Finish'}</Btn>
    </div>
  );
}
