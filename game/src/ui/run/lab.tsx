/** One job on one workbench: fuse two tiles, dab a pip, or add a Zing. */
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import type { Action, Pip, RunState, Tile } from '../../contract/types';
import { engine } from '../../engine';
import { audio } from '../../audio';
import { platform } from '../../platform';
import { tap } from '../store';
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
      <Tabs<Job> value={job} options={[{ id: 'fuse', label: 'Fuse' }, { id: 'dab', label: 'Dab' }, { id: 'zing', label: 'Zing' }]} onChange={(j) => !doing && reset(j)} />
      <div class={`rn-bench ${job}`}>
        {fuse ? (
          <>
            <Slot t={a} side="l" label="First tile" onClear={() => { setA(b); setB(null); }} />
            <div class={`rn-out ${out ? 'on' : ''}`} key={out ? `${a!.uid}.${b!.uid}` : 'x'}>{out ? <Tv tile={out} size={132} /> : <span class="d">{a ? 'Pick another' : 'Pick two'}</span>}</div>
            <Slot t={b} side="r" label="Second tile" onClear={() => setB(null)} />
          </>
        ) : out ? <div class="rn-out solo on" key={a!.uid}><Tv tile={out} size={196} onPip={(i) => { if (a && spot(a, i) && !doing) { audio.ui('tap'); setPip(i === pip ? -1 : i); } else audio.ui('deny'); }} /></div>
          : <div class="rn-out solo"><span class="d">Pick a tile</span></div>}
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
