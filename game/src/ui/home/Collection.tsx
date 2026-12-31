/** The book: Oozlings you keep, mutations you have met, Cleaners you have beaten. */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { CleanerId, CompanionId, MutationId, Rarity } from '../../contract/types';
import { Cleaner, Icon, MutationIcon, Oozling } from '../../art';
import { OOZLING_COLORS } from '../../art/oozlings';
import { engine } from '../../engine';
import { meta } from '../../meta';
import { MUTATION_LEVEL } from '../../meta/economy';
import { audio } from '../../audio';
import { platform } from '../../platform';
import { closeSheet, fmt, go, routeArg, sheet, tap } from '../store';
import { Btn, Tabs, TopBar } from '../kit';
import { plural, reduced } from '../run/bits';
import { Dots, ORDER, Wallet, companion, me, open, price } from './shared';

const RARITY = { starter: 'Starter', common: 'Common', rare: 'Rare', epic: 'Epic' } as const;
const TAG = { starter: 'r-common', common: 'r-common', rare: 'r-rare', epic: 'r-legendary' } as const;

/* ---------- hatching ---------- */
/** A wobbling lump of goo that you help along. Three taps (or a short wait) and somebody climbs out. */
function Hatch({ id }: { id: CompanionId }) {
  const [step, set] = useState(reduced() ? 4 : 0);
  const d = companion(id), c = OOZLING_COLORS[id], out = step >= 4, box = useRef<HTMLDivElement>(null);
  const poke = () => {
    if (out) return;
    const n = step + 1;
    set(n);
    audio.cue(n < 4 ? { c: 'popCharge', t: n / 4 } : { c: 'burst', tier: 3 });
    platform.haptic(n < 4 ? 'medium' : 'heavy');
    if (n >= 4) audio.ui('unlock');
  };
  useEffect(() => { if (out) return; const t = setTimeout(poke, step ? 520 : 900); return () => clearTimeout(t); }, [step]);
  return (
    <div class={`h-hatch s${Math.min(step, 4)}`} style={{ '--c': c.goo, '--cd': c.dark, '--cl': c.light }} onClick={poke} ref={box}>
      <div class="h-hatch-stage">
        {out && <div class="h-splat" aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <i key={i} style={{ '--a': `${152 + i * 21 + (i % 3) * 7}deg`, '--d': `${118 + (i % 4) * 26}px`, '--s': .6 + (i % 5) * .22 }} />)}</div>}
        {!out ? <div class="h-lump"><i /><b /><b /></div> : <div class="h-hatched"><Oozling id={id} size={220} mood="happy" /></div>}
      </div>
      {out ? (
        <div class="col g12 center pop-in h-hatch-text">
          <h1>{d.name}</h1>
          <p>{d.bio}</p>
          <p class="h-ability"><b>{d.ability}</b> {d.text}</p>
          <Btn wide size="big" onClick={() => { meta.equip(id); closeSheet(); }}>Bring {d.name} along</Btn>
          <button type="button" class="h-textbtn" onClick={tap(closeSheet, 'close')}>Leave in the tank</button>
        </div>
      ) : <p class="h-hatch-hint">Something is in there</p>}
    </div>
  );
}
const showHatch = (id: CompanionId) => { sheet.value = { sticky: true, modal: true, body: () => <Hatch id={id} /> }; };

/* ---------- oozlings ---------- */
function Oozlings() {
  const p = me(), [id, pick] = useState<CompanionId>((routeArg.value as CompanionId) in engine.companions ? (routeArg.value as CompanionId) : p.equipped);
  const [cheer, setCheer] = useState(0);
  const d = companion(id), own = p.companions[id], lv = own?.level ?? 0;
  useEffect(() => { if (!cheer) return; const t = setTimeout(() => setCheer(0), 1400); return () => clearTimeout(t); }, [cheer]);
  const c = price(meta.hatchPrice(id)), up = own ? meta.levelPrice(id) : null;
  const hatch = () => { if (meta.hatch(id)) { audio.ui('buy'); platform.track('hatch', { id }); showHatch(id); } else { audio.ui('deny'); platform.haptic('warning'); } };
  const paid = useRef(0);
  // An excited double tap buys one level, not two.
  const level = () => { if (Date.now() - paid.current < 800) return; if (meta.levelUp(id)) { paid.current = Date.now(); audio.ui('levelup'); platform.haptic('success'); setCheer(cheer + 1); } else audio.ui('deny'); };
  return (
    <>
      <section class="h-hero" style={{ '--c': OOZLING_COLORS[id].goo }}>
        <div class="h-hero-floor" />
        <div class="h-hero-art" key={`${id}${cheer}`}><Oozling id={id} size={196} locked={!own} mood={cheer ? 'ready' : own ? 'idle' : 'idle'} /></div>
        <div class="h-hero-side">{own ? <Dots n={lv} of={5} /> : <Icon name="lock" size={26} />}<span class={`tag ${TAG[d.rarity]}`}>{RARITY[d.rarity]}</span></div>
      </section>
      <section class="panel h-bio">
        <div class="row between g8"><h2>{d.name}</h2>{p.equipped === id && <span class="h-with"><Icon name="check" size={16} />With you</span>}</div>
        <p class="h-ability"><b>{d.ability}</b> {d.text}</p>
        <p class="h-charge">{own && up !== null ? <>Ready every {d.need[lv - 1]} pips. Next level, {d.need[lv]}.</> : own ? <>Ready every {d.need[lv - 1]} pips. As quick as it gets.</> : d.bio}</p>
      </section>
      <div class="h-shelf" role="radiogroup" aria-label="Oozlings">
        {ORDER.map((k) => (
          <button type="button" key={k} role="radio" aria-checked={k === id} aria-label={`${companion(k).name}${p.companions[k] ? '' : ', not hatched'}`} class={`tap ${k === id ? 'sel' : ''}`} onClick={tap(() => pick(k))}>
            <Oozling id={k} size={50} locked={!p.companions[k]} />
          </button>
        ))}
      </div>
      <footer class="h-foot h-two">
        {!own ? (c.n > c.have
          ? <Btn wide size="big" icon={c.icon} disabled sub={`${fmt(c.n - c.have)} more to go`}>{fmt(c.n)}</Btn>
          : <Btn wide size="big" icon={c.icon} sound="buy" onClick={hatch}>Hatch for {fmt(c.n)}</Btn>)
          : <>
            {p.equipped !== id && <Btn size="big" kind={up !== null && up <= p.globs ? 'tile' : 'goo'} onClick={() => { meta.equip(id); audio.ui('unlock'); }}>Pick me</Btn>}
            {up !== null ? <Btn size="big" class="grow" icon="glob" sound="buy" disabled={up > p.globs} onClick={level} sub={up > p.globs ? `${fmt(up - p.globs)} more to go` : `for ${fmt(up)}`}>Level up</Btn> : p.equipped === id && <p class="h-foot-note"><Icon name="star" size={22} />Fully grown</p>}
          </>}
      </footer>
    </>
  );
}

/* ---------- mutations ---------- */
const RANKS: { r: Rarity; name: string }[] = [{ r: 'common', name: 'Common' }, { r: 'uncommon', name: 'Uncommon' }, { r: 'rare', name: 'Rare' }, { r: 'legendary', name: 'Legendary' }];
function Mutations() {
  const all = Object.values(engine.mutations), seen = new Set(me().seenMutations);
  const [id, pick] = useState<MutationId>(all.find((m) => seen.has(m.id))?.id ?? all[0].id);
  const d = engine.mutations[id], known = seen.has(id), from = known ? 0 : MUTATION_LEVEL[id] ?? 0, shut = from > me().level;
  return (
    <>
      <div class="h-scroll h-muts">
        <p class="h-count"><b class="num">{seen.size}</b> met, {all.length - seen.size} still out there</p>
        {RANKS.map(({ r, name }) => {
          const list = all.filter((m) => m.rarity === r);
          return (
            <section key={r}>
              <h2>{name} <span>{list.filter((m) => seen.has(m.id)).length} of {list.length}</span></h2>
              <div class={`h-mutgrid ${r}`}>{list.map((m) => (
                <button type="button" key={m.id} class={`tap ${m.id === id ? 'sel' : ''} ${seen.has(m.id) ? '' : 'unseen'}`} aria-label={seen.has(m.id) ? m.name : 'Not met yet'} aria-pressed={m.id === id} onClick={tap(() => pick(m.id))}><MutationIcon id={m.id} size={r === 'legendary' ? 84 : r === 'rare' ? 62 : 54} /></button>
              ))}</div>
            </section>
          );
        })}
      </div>
      <aside class="panel h-inspect" key={id}>
        <span class={known ? '' : 'h-shade'}><MutationIcon id={id} size={72} /></span>
        <div class="grow"><h2>{known ? d.name : 'Not met yet'}</h2><p>{known ? d.text : shut ? `A ${d.rarity} one. It turns up from level ${from}.` : `A ${d.rarity} one. ${d.rarity === 'common' ? 'Nests and shops have them.' : 'Bosses tend to drop them.'}`}</p></div>
      </aside>
    </>
  );
}

/* ---------- cleaners ---------- */
function Cleaners() {
  const beaten = me().beatenCleaners, ids = Object.keys(engine.cleaners) as CleanerId[];
  return (
    <div class="h-scroll h-rogues">
      {ids.map((id, i) => {
        const d = engine.cleaners[id], n = beaten[id] ?? 0;
        return (
          <article key={id} class={`h-rogue ${i % 2 ? 'flip' : ''} ${n ? '' : 'unmet'}`}>
            <div class="h-rogue-art"><Cleaner id={id} size={150} mood={n ? 'beaten' : 'smug'} /></div>
            <div class="h-rogue-text">
              <h2>{d.name}</h2>
              <p>{n ? `“${d.defeat}”` : d.text}</p>
              <strong>{n ? `Beaten ${plural(n, 'time')}` : 'Never beaten'}</strong>
            </div>
          </article>
        );
      })}
    </div>
  );
}

export function Collection() {
  const [tab, set] = useState<'oozlings' | 'mutations' | 'cleaners'>(routeArg.value === 'mutations' || routeArg.value === 'cleaners' ? routeArg.value : open('companions') ? 'oozlings' : 'mutations');
  return (
    <main class={`screen enter h-book ${tab}`}>
      <TopBar title="Book" onBack={() => go('home')} right={<Wallet />} />
      <Tabs value={tab} options={[{ id: 'oozlings', label: 'Oozlings' }, { id: 'mutations', label: 'Mutations' }, { id: 'cleaners', label: 'Cleaners' }]} onChange={set} />
      {tab === 'oozlings' ? <Oozlings /> : tab === 'mutations' ? <Mutations /> : <Cleaners />}
    </main>
  );
}
