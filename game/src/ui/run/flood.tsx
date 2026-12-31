/** Stage cleared: the goo floods the whole screen, says so, then drains into the next room. */
import { signal } from '@preact/signals';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { GameEvent } from '../../contract/types';
import { Cleaner, Icon } from '../../art';
import { engine } from '../../engine';
import { busy, hud, hurry, phase, run } from '../game';
import { fmt, tap } from '../store';
import { plural, reduced } from './bits';
import { shareResult, takeBrag, type Shot } from './shareCard';
import { useGameEvent } from './events';

type Cleared = Extract<GameEvent, { e: 'cleared' }>;
/** True while the flood hides the screen; the next screen mounts when it starts to drain. */
export const flooding = signal(false);

const WAVE = 'M0 40C40 8 70 8 110 34C150 60 180 56 214 26C248 -2 290 4 322 32C354 58 380 58 400 40V120H0Z';
export function Flood() {
  const [ev, setEv] = useState<Cleared | null>(null);
  const [boss, setBoss] = useState<ReturnType<typeof bossOf>>(null);
  const [over, setOver] = useState(false); // had its moment
  const [brag, setBrag] = useState<Shot | null>(null), [sharing, setSharing] = useState(false);
  const timer = useRef(0), show = useRef(0);
  useEffect(() => () => { flooding.value = false; clearTimeout(timer.current); clearTimeout(show.current); }, []);
  useGameEvent((e) => {
    if (e.e !== 'cleared') return;
    // A Daily goes straight to its result, which has the share button.
    const b = run.peek()?.mode === 'run' ? takeBrag() : null;
    setBoss(bossOf()); setEv(e); setOver(false); setBrag(b);
    timer.current = window.setTimeout(() => { flooding.value = true; }, 420);
    show.current = window.setTimeout(() => setOver(true), (reduced() ? 1500 : 2500) + (b ? 1800 : 0));
  });
  const ready = over && !busy.value && !sharing;
  useEffect(() => {
    if (!ready || !ev) return;
    clearTimeout(timer.current);
    flooding.value = false;
    const id = setTimeout(() => { setEv(null); setOver(false); }, 520);
    return () => clearTimeout(id);
  }, [ready]);
  if (!ev || (phase.value.t === 'over' && ready)) return null;
  const send = async () => {
    if (!brag?.pop || sharing) return;
    clearTimeout(show.current); setSharing(true);
    try { await shareResult({ kind: 'run', score: brag.points, world: brag.world, board: brag.canvas, line: `One pop. ${brag.pop.size} pips.` }); } finally { setSharing(false); setOver(true); }
  };
  const n = ev.unusedPlays, daily = run.value?.stage.mode === 'daily';
  return (
    <div class={`rn-flood ${ready ? 'drain' : ''} ${ev.flooded ? 'full' : ''}`} onClick={() => { hurry(); setOver(true); }} role="status">
      <svg class="wave" viewBox="0 0 400 120" preserveAspectRatio="none" aria-hidden="true"><path d={WAVE} /></svg>
      <i class="shine" /><i class="shine two" />
      <div class="rn-flood-in">
        {boss
          ? <><div class="rn-flood-art"><Cleaner id={boss.id} size={210} mood="beaten" /></div><h1>{boss.name} is out</h1><p>{boss.defeat}</p></>
          : <><Face wow={ev.flooded} /><h1 class={ev.flooded ? 'giant' : ''}>{daily ? 'That’s your lot' : ev.flooded ? 'FLOODED!' : 'Cleared!'}</h1>{ev.flooded && <p>Twice the goo they asked for.</p>}</>}
        {ev.crumbs > 0 && (
          <div class="rn-flood-pay">
            {n > 0 && <span class="rn-flood-plays">{plural(n, 'play')} to spare</span>}
            <span class="num"><Icon name="crumb" size={34} />+{ev.crumbs}</span>
          </div>
        )}
        {brag && <button type="button" class="rn-brag tap" disabled={sharing} onClick={(e) => { e.stopPropagation(); tap(() => void send())(); }}><Thumb of={brag.canvas} /><span><b class="d">Show someone</b>{fmt(brag.points)} in one pop</span><Icon name="share" size={24} /></button>}
      </div>
    </div>
  );
}
function Thumb({ of }: { of: HTMLCanvasElement }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { ref.current?.getContext('2d')?.drawImage(of, 0, 0, 112, 112); }, [of]);
  return <canvas ref={ref} width={112} height={112} aria-hidden="true" />;
}
/** The screen is the goo, so the face goes straight on the screen. */
const Face = ({ wow }: { wow: boolean }) => (
  <svg class="rn-face" viewBox="0 0 260 190" aria-hidden="true">
    {[76, 184].map((x) => <g class="eye" key={x}><circle cx={x} cy="66" r={wow ? 62 : 54} fill="#fff" /><circle cx={x + (x < 100 ? 10 : -10)} cy="70" r={wow ? 24 : 30} fill="var(--ink)" /><circle cx={x + (x < 100 ? 0 : -20)} cy="58" r="9" fill="#fff" /></g>)}
    {wow ? <><ellipse cx="130" cy="158" rx="27" ry="30" fill="var(--ink)" /><ellipse cx="130" cy="176" rx="15" ry="9" fill="#FF7FA8" /></> : <><path d="M86 138H174C174 172 156 188 130 188S86 172 86 138Z" fill="var(--ink)" /><path d="M106 176C112 166 148 166 154 176C147 185 139 188 130 188S113 185 106 176Z" fill="#FF7FA8" /></>}
  </svg>
);
function bossOf() {
  const id = hud.peek()?.cleaner, mini = run.peek()?.stage.cleaner?.mini;
  return id && !mini ? engine.cleaners[id] : null;
}
