/** One job on one workbench: fuse two tiles, dab a pip, or add a Zing. */
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import type { Action, Pip, RunState, Tile } from '../../contract/types';
import { engine } from '../../engine';
import { audio } from '../../audio';
import { platform } from '../../platform';
import { route, tap } from '../store';
import { Btn, Tabs } from '../kit';
import { Tv, reduced, sameKey, stackTiles } from './bits';
import { send } from './between';

type Job = 'fuse' | 'dab' | 'zing';
const LEAD: Record<Job, string> = { fuse: 'Two tiles go in, one comes out.', dab: 'Paint one more pip onto a tile.', zing: 'Turn one pip into a Zing: +1 to its goo’s multiplier.' };

export function Lab({ s }: { s: RunState }) {
  const [job, setJob] = useState<Job>('fuse');
  const [a, setA] = useState<Tile | null>(null), [b, setB] = useState<Tile | null>(null);
  const [pip, setPip] = useState(-1), [doing, setDoing] = useState(false);
  const reset = (j: Job) => { setJob(j); setA(null); setB(null); setPip(-1); };
  const fuse = job === 'fuse';
  const spot = (t: Tile, i: number) => (job === 'dab' ? t.pips[i] === 0 : t.pips[i] === 1 || t.pips[i] === 4);
  const after = (): Tile | null => {
    if (fuse) return a && b ? engine.previewFuse(a, b) : null;
    if (!a) return null;
    return pip < 0 ? a : { ...a, pips: a.pips.map((p, i) => (i === pip ? (job === 'dab' ? 1 : 2) : p)) as Pip[] };
  };
  const out = after();
  const pick = (t: Tile) => {
    if (!fuse) { setA(t); setPip(-1); return; }
    if (a?.uid === t.uid) { setA(b); setB(null); } else if (b?.uid === t.uid) setB(null); else if (!a) setA(t); else setB(t);
  };
  const ready = fuse ? !!(a && b) : !!a && pip >= 0;
  const go = async () => {
    if (!ready || !a || doing) return;
    setDoing(true); audio.ui('whoosh');
    await new Promise((r) => setTimeout(r, reduced() ? 60 : 720));
    audio.ui('unlock'); platform.haptic('success');
    await new Promise((r) => setTimeout(r, reduced() ? 500 : 820));
    if (route.value !== 'play') return; // left meanwhile: nothing was fused, on disk or on Home
    const act: Action = fuse ? { t: 'labFuse', a: a.uid, b: b!.uid } : job === 'dab' ? { t: 'labDab', uid: a.uid, pip } : { t: 'labZing', uid: a.uid, pip };
    if (!(await send(act))) setDoing(false);
  };
  // two copies of one tile are two entries when fusing, so you can fuse twins
  const deck = stackTiles(s.deck).flatMap(({ tile, n }) => {
    const twins = fuse ? s.deck.filter((t) => sameKey(t) === sameKey(tile)).slice(0, 2) : [tile];
    return twins.map((t, i, l) => ({ t, n: i === l.length - 1 ? n - i : 1 }));
  });
  const usable = (t: Tile) => fuse || t.pips.some((_, i) => spot(t, i));
  return (
    <div class={`rn-room rn-lab ${doing ? 'doing' : ''}`}>
      <h1 class="rn-title">The lab</h1>
      <Tabs<Job> value={job} options={[{ id: 'fuse', label: 'Fuse' }, { id: 'dab', label: 'Dab' }, { id: 'zing', label: 'Zing' }]} onChange={(j) => !doing && reset(j)} />
      <div class={`rn-bench ${job} ${out ? 'full' : ''}`}>
        <div class="rn-rig">
          <Machine job={job} />
          {fuse ? (
            <>
              <Slot t={a} side="l" label="First tile" onClear={() => { setA(b); setB(null); }} />
              <div class={`rn-out ${out ? 'on' : ''}`} key={out ? `${a!.uid}.${b!.uid}` : 'x'}>{out ? <Tv tile={out} size={132} /> : <span class="d">{a ? 'One more' : 'Pick two'}</span>}</div>
              <Slot t={b} side="r" label="Second tile" onClear={() => setB(null)} />
            </>
          ) : out ? <div class="rn-out solo on" key={a!.uid}><Tv tile={out} size={168} onPip={(i) => { if (a && spot(a, i) && !doing) { audio.ui('tap'); setPip(i === pip ? -1 : i); } else audio.ui('deny'); }} /></div>
            : <div class="rn-out solo"><span class="d">Pick a tile</span></div>}
        </div>
      </div>
      <Foot>
        <div class="rn-labtray"><p>{!fuse && a && pip < 0 ? (job === 'dab' ? 'Tap an empty spot.' : 'Tap a goo pip.') : LEAD[job]}</p>
        <div class="rn-labdeck">{deck.map(({ t, n }) => <button type="button" key={t.uid} disabled={!usable(t) || doing} class={a?.uid === t.uid || b?.uid === t.uid ? 'on' : ''} aria-label={engine.tileInfo(t).name} onClick={tap(() => pick(t))}><Tv tile={t} size={60} />{n > 1 && <b class="num">x{n}</b>}</button>)}</div></div>
        <div class="row g8"><Btn kind="line" disabled={doing} onClick={() => void send({ t: 'labSkip' })}>Leave it</Btn><Btn class="grow" size="big" disabled={!ready || doing} onClick={() => void go()}>{{ fuse: 'Fuse them', dab: 'Dab it on', zing: 'Zing it' }[job]}</Btn></div>
      </Foot>
    </div>
  );
}
const Foot = ({ children }: { children: ComponentChildren }) => <footer class="rn-foot">{children}</footer>;
const Slot = ({ t, side, label, onClear }: { t: Tile | null; side: 'l' | 'r'; label: string; onClear: () => void }) => (
  <button type="button" class={`rn-slot ${side} ${t ? 'on' : ''}`} aria-label={t ? `${label}. Tap to take it out` : `${label}: empty`} disabled={!t} onClick={tap(onClear)}>{t && <Tv tile={t} size={84} />}</button>
);

/** Two porcelain trays feed a tank of goo; the other two jobs use a nozzle over the same tank. Drawn 360 x 250, see .rn-rig. */
const Machine = ({ job }: { job: Job }) => (
  <svg class="rn-machine" viewBox="0 0 360 250" aria-hidden="true">
    {job === 'fuse' ? (
      <>
        <path d="M52 168V214Q52 226 64 226H120M308 168V214Q308 226 296 226H240" fill="none" stroke="var(--band)" stroke-width="22" stroke-linejoin="round" />
        <path d="M52 168V214Q52 226 64 226H120M308 168V214Q308 226 296 226H240" fill="none" stroke="var(--tile)" stroke-width="22" stroke-linejoin="round" transform="translate(0 -5)" />
        {[4, 260].map((x) => <g key={x}><rect x={x} y="70" width="96" height="108" rx="20" fill="var(--band)" /><rect x={x} y="64" width="96" height="106" rx="20" fill="var(--tile)" /><rect x={x + 7} y="71" width="82" height="82" rx="14" fill="var(--bg-deep)" /></g>)}
      </>
    ) : null}
    <rect x="98" y="232" width="164" height="18" rx="9" fill="var(--band)" /><rect x="98" y="228" width="164" height="16" rx="8" fill="var(--tile)" />
    <rect x={job === 'fuse' ? 104 : 88} y={job === 'fuse' ? 52 : 48} width={job === 'fuse' ? 152 : 184} height="184" rx="34" fill="var(--bg-deep)" />
    <path d={job === 'fuse' ? 'M104 196Q124 182 142 194T180 192T218 194T256 188V202Q256 236 222 236H138Q104 236 104 202Z' : 'M88 204Q110 190 134 202T180 200T226 202T272 196V202Q272 236 238 236H122Q88 236 88 202Z'} fill="var(--goo)" />
    <circle class="bub" cx="136" cy="214" r="7" fill="var(--goo-light)" /><circle class="bub two" cx="214" cy="218" r="5" fill="var(--goo-light)" />
    <rect x={job === 'fuse' ? 116 : 100} y="66" width="10" height="44" rx="5" fill="#fff" opacity=".5" />
    {job === 'fuse' ? <><rect x="96" y="44" width="168" height="18" rx="9" fill="var(--band)" /><rect x="96" y="40" width="168" height="16" rx="8" fill="var(--tile)" /></> : (
      <>
        {[80, 222].map((x) => <g key={x}><rect x={x} y="44" width="58" height="18" rx="9" fill="var(--band)" /><rect x={x} y="40" width="58" height="16" rx="8" fill="var(--tile)" /></g>)}
        <path d="M180 -26V6" stroke="var(--band)" stroke-width="30" /><path d="M176 -26V6" stroke="var(--tile)" stroke-width="22" /><path d="M136 2H224L204 34H156Z" fill="var(--tile)" /><path d="M160 27H200L196 40H164Z" fill="var(--band)" />
        {job === 'dab' ? <path d="M180 34C194 47 192 61 180 61S166 47 180 34Z" fill="var(--goo)" /> : <path d="M180 32L185 44L197 49L185 54L180 66L175 54L163 49L175 44Z" fill="#fff" />}
      </>
    )}
  </svg>
);
