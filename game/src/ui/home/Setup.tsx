/** Before a run: who comes along and how dirty it gets. */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { CompanionId } from '../../contract/types';
import { Icon, Oozling } from '../../art';
import { OOZLING_COLORS } from '../../art/oozlings';
import { GRIME_RULES } from '../../engine/balance';
import { meta } from '../../meta';
import { GRIME_WIN_PEARLS, grimeBonus } from '../../meta/economy';
import { audio } from '../../audio';
import { platform } from '../../platform';
import { closeSheet, go, openSheet, tap } from '../store';
import { Btn, TopBar } from '../kit';
import { reduced } from '../run/bits';
import { resumeRun, savedRun } from '../game';
import { Dots, ORDER, begin, comp, companion, me, newSeed, open, savedLabel, savedNote } from './shared';

function Carousel({ ids, id, pick }: { ids: CompanionId[]; id: CompanionId; pick: (id: CompanionId) => void }) {
  const ref = useRef<HTMLDivElement>(null), at = useRef(id);
  const centre = (k: CompanionId, smooth: boolean) => { const el = ref.current, c = el?.querySelector<HTMLElement>(`[data-id="${k}"]`); if (el && c) el.scrollTo({ left: c.offsetLeft + c.offsetWidth / 2 - el.clientWidth / 2, behavior: smooth && !reduced() ? 'smooth' : 'instant' }); };
  useEffect(() => {
    const el = ref.current!;
    centre(id, false);
    let raf = 0;
    // Scale follows the distance from the centre, written straight to the DOM.
    const paint = () => {
      raf = 0;
      const mid = el.scrollLeft + el.clientWidth / 2;
      let best = Infinity, near = at.current;
      el.querySelectorAll<HTMLElement>('[data-id]').forEach((c) => {
        const d = c.offsetLeft + c.offsetWidth / 2 - mid, k = Math.min(1, Math.abs(d) / c.offsetWidth);
        (c.firstElementChild as HTMLElement).style.transform = `translateX(${Math.sign(d) * k * -30}%) scale(${1 - k * .5})`;
        if (Math.abs(d) < best) { best = Math.abs(d); near = c.dataset.id as CompanionId; }
      });
      if (near !== at.current) { at.current = near; audio.ui('tick'); platform.haptic('tick'); pick(near); }
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(paint); };
    el.addEventListener('scroll', on, { passive: true });
    paint();
    return () => { el.removeEventListener('scroll', on); cancelAnimationFrame(raf); };
  }, []);
  return (
    <div class="h-carousel" ref={ref} role="listbox" aria-label="Who comes along">
      {ids.map((k) => <button type="button" key={k} data-id={k} role="option" aria-selected={k === id} aria-label={companion(k).name} onClick={() => centre(k, true)}><span><Oozling id={k} size={230} mood={k === id ? 'happy' : 'idle'} /></span></button>)}
    </div>
  );
}

const Rules = ({ n }: { n: number }) => (
  <div class="col g12"><h2 class="h-rules-title">Grime {n}</h2><ol class="h-rules">{GRIME_RULES.slice(0, n).map((r) => <li key={r}>{r}</li>)}</ol><Btn wide kind="tile" class="h-ghost" onClick={closeSheet}>Right then</Btn></div>
);
function Grime({ value, set, max }: { value: number; set: (n: number) => void; max: number }) {
  return (
    <section class="h-grime">
      <div class="row between g8">
        <button type="button" class="ib" aria-label="Cleaner" disabled={value <= 0} onClick={tap(() => set(value - 1))}><i class="h-minus" /></button>
        <div class="center grow"><h2>{value ? `Grime ${value}` : 'No grime'}</h2><p>{value ? `Pays ${Math.round((grimeBonus(value) - 1) * 100)}% more globs` : 'The standard mess'}</p></div>
        <button type="button" class="ib" aria-label="Grimier" disabled={value >= max} onClick={tap(() => set(value + 1))}><Icon name="plus" size={24} /></button>
      </div>
      {value > 0 ? <p class="h-grime-new"><b>New rule:</b> {GRIME_RULES[value - 1]}</p> : <p class="h-grime-tip">Each level adds one harder rule.</p>}
      {value > 1 && <button type="button" class="h-textbtn" onClick={tap(() => openSheet({ body: () => <Rules n={value} /> }))}>See all {value} rules</button>}
      {value > 0 && value >= me().grimeUnlocked && <p class="h-grime-tip">First win here: {GRIME_WIN_PEARLS} pearls{value < GRIME_RULES.length && ` and Grime ${value + 1}`}.</p>}
    </section>
  );
}

export function Setup() {
  const p = me(), ids = ORDER.filter((k) => p.companions[k]), s = savedRun.value;
  const [id, setId] = useState(p.equipped);
  const [grime, setGrime] = useState(0);
  const d = companion(id), lv = p.companions[id]?.level ?? 1;
  const start = () => begin({ mode: 'run', seed: newSeed(), ...comp(id), grime }, null, () => meta.equip(id));
  return (
    <main class="screen enter h-setup">
      <TopBar title="Who is coming?" onBack={() => go('home')} />
      <div class="h-setup-stage"><div class="h-hero-floor" style={{ '--c': OOZLING_COLORS[id].goo }} /><Carousel ids={ids} id={id} pick={setId} /></div>
      <section class="center col h-who" key={id}>
        <h1>{d.name}</h1>
        <Dots n={lv} of={5} />
        <p class="h-ability"><b>{d.ability}</b> {d.text}</p>
        <p class="h-charge">Ready every {d.need[lv - 1]} pips you score</p>
      </section>
      {open('grime') ? <Grime value={grime} set={setGrime} max={Math.min(10, p.grimeUnlocked)} />
        : ids.length === 1 && <button type="button" class="h-more tap" disabled={!open('companions')} onClick={tap(() => go('collection'))}>{open('companions') ? <>Lonely? Hatch a second Oozling<Icon name="arrow" size={18} /></> : `More Oozlings from level ${meta.featureLevel('companions')}`}</button>}
      <footer class="h-foot">
        {s ? <>
          <Btn wide size="big" onClick={() => void resumeRun()} sub={savedNote(s)}>Continue, {savedLabel(s)}</Btn>
          <button type="button" class="h-textbtn" onClick={tap(start)}>Start over with {d.name}</button>
        </> : <Btn wide size="big" onClick={start}>Make a mess</Btn>}
      </footer>
    </main>
  );
}
