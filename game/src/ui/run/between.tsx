/** The rooms between stages. One composition each, all with the choice in thumb reach. */
import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { Action, DoorKind, EventOption, RunPhase, RunState, Tile } from '../../contract/types';
import { Cleaner, GooBlob, Icon, MutationIcon, Oozling } from '../../art';
import { DoorArt } from '../../art/doors';
import { WorldScene } from '../../art/scenes';
import { engine } from '../../engine';
import { meta } from '../../meta';
import { audio } from '../../audio';
import { platform } from '../../platform';
import { act, phase, run } from '../game';
import { closeSheet, fmt, openSheet, route, tap, toast } from '../store';
import { Btn, IconBtn } from '../kit';
import { Bubble, Me, Price, RarityTag, RunMap, STAGES, Tv, Wallet, ownedCount, plural, sameKey, stackTiles, watchAd } from './bits';
import { pauseSheet } from './sheets';
import { Lab } from './lab';

type P<T extends RunPhase['t']> = Extract<RunPhase, { t: T }>;
/** Every tap goes through here so a double tap can never act twice. */
let sending = false;
export async function send(a: Action): Promise<boolean> {
  if (sending) return false;
  sending = true;
  try { const e = await act(a); if (e) toast(e); return !e; } finally { sending = false; }
}

export function Between() {
  const p = phase.value, s = run.value!;
  const body = () => {
    switch (p.t) {
      case 'draft': return <Draft key={p.options.map((o) => o.uid).join()} p={p} s={s} />;
      case 'mutation': return <PickMutation p={p} s={s} />;
      case 'doors': return <Doors p={p} s={s} />;
      case 'shop': return <Shop p={p} s={s} />;
      case 'lab': return <Lab s={s} />;
      case 'event': return <Event p={p} />;
      case 'won': return <Won s={s} />;
      default: return null;
    }
  };
  return (
    <div class="rn-between">
      <div class="rn-scene" aria-hidden="true"><WorldScene world={s.stage.world} /></div>
      <header class="row g8 rn-between-top"><IconBtn name="settings" label="Pause" onClick={pauseSheet} dark /><div class="grow"><RunMap run={s} next={p.t !== 'won'} /></div><Wallet n={s.crumbs} /></header>
      {body()}
    </div>
  );
}
const Foot = ({ children }: { children: ComponentChildren }) => <footer class="rn-foot">{children}</footer>;

/** Fills the wall above the choice with what the choice is for. Tall phones only: see .rn-peek in run.css. */
function NextUp({ s }: { s: RunState }) {
  const at = s.stage.index + 1, boss = at % 4 === 3, last = at === STAGES - 1;
  const target = engine.stageTarget(at, s.grime, ownedCount(s, 'thickskin'));
  return (
    <div class={`rn-peek next ${boss ? 'boss' : ''}`}>
      {boss ? <span class="who"><Cleaner id={last ? 'inspector' : 'squeegee'} size={92} mood="smug" class={last ? '' : 'dark'} /></span> : <Me size={96} mood="happy" />}
      <div class="grow"><p>Next up</p><h2>{last ? 'The Inspector' : boss ? 'A cleaner' : `Stage ${at + 1}`}</h2><p>{boss ? 'About' : 'Make'} <b class="num">{fmt(target)}</b>{boss ? ' sends them home' : ' to clear it'}</p></div>
    </div>
  );
}
function DeckPeek({ s }: { s: RunState }) {
  return (
    <button type="button" class="rn-peek deck tap" aria-label={`Your deck, ${plural(s.deck.length, 'tile')}`} onClick={tap(() => openSheet({ body: () => <div class="col g12"><h2>Your deck, {plural(s.deck.length, 'tile')}</h2><div class="rn-tilegrid">{stackTiles(s.deck).map(({ tile, n }) => <span key={tile.uid}><Tv tile={tile} size={58} />{n > 1 && <b class="num">x{n}</b>}</span>)}</div></div> }))}>
      <p>Your deck <b class="num">{s.deck.length}</b></p>
      <span class="rn-deckrow">{stackTiles(s.deck).slice(0, 12).map(({ tile, n }) => <span key={tile.uid}><Tv tile={tile} size={46} />{n > 1 && <b class="num">x{n}</b>}</span>)}</span>
    </button>
  );
}

/* ---- draft ---- */
function Draft({ p, s }: { p: P<'draft'>; s: RunState }) {
  const [sel, setSel] = useState(-1);
  const t = p.options[sel], have = t ? s.deck.filter((d) => sameKey(d) === sameKey(t)).length : 0;
  const i = t && engine.tileInfo(t);
  return (
    <div class="rn-room rn-draft">
      <h1 class="rn-title">{p.picksLeft > 1 ? `Take ${p.picksLeft} tiles` : 'Take one tile'}</h1>
      <DeckPeek s={s} />
      <div class={`rn-shelf n${p.options.length} ${sel >= 0 ? 'picked' : ''}`}>
        {p.options.map((o, n) => <button type="button" key={o.uid} class={sel === n ? 'on' : ''} style={{ '--i': n }} aria-pressed={sel === n} aria-label={engine.tileInfo(o).name} onClick={tap(() => setSel(n))}><Tv tile={o} size={p.options.length > 3 ? 92 : 108} /></button>)}
      </div>
      <Foot>
        <div class="panel rn-detail" key={sel}>
          {t && i ? <><h2>{i.name}</h2><p>{i.text || 'Plain goo. Joins up with anything.'}</p><p class="rn-have">{have ? `You have ${have} like it` : 'New to your deck'}. {plural(s.deck.length, 'tile')} in all.</p></>
            : <p>It goes into your deck for the rest of the run. Tap one for a closer look.</p>}
        </div>
        <div class="row g8"><Btn kind="line" class="rn-skipbtn" onClick={() => void send({ t: 'draftSkip' })}>Skip<span class="rn-gain"><Icon name="crumb" size={20} />+{p.skipCrumbs}</span></Btn><Btn class="grow" size="big" disabled={!t} onClick={() => void send({ t: 'draftPick', index: sel })}>Take it</Btn></div>
      </Foot>
    </div>
  );
}

/* ---- mutation ---- */
const FROM: Record<P<'mutation'>['source'], string> = { boss: 'It left something behind', nest: 'The nest is warm', grimy: 'Worth the grime', event: 'You feel odd' };
function PickMutation({ p, s }: { p: P<'mutation'>; s: RunState }) {
  const [sel, setSel] = useState(-1);
  return (
    <div class="rn-room rn-mutate">
      <div><h1 class="rn-title">Pick a mutation</h1><p class="rn-under">{FROM[p.source]}</p></div>
      <div class="rn-mutlist">
        {p.options.map((id, n) => {
          const d = engine.mutations[id], own = ownedCount(s, id);
          return (
            <button type="button" key={id} class={`rn-mutcard ${sel === n ? 'on' : ''}`} style={{ '--i': n }} aria-pressed={sel === n} onClick={tap(() => setSel(n))}>
              <MutationIcon id={id} size={104} />
              <span><b class="d">{d.name}</b><span class="t">{d.text}</span><span class="row g8"><RarityTag r={d.rarity} />{own > 0 && <i>You have {own}</i>}</span></span>
            </button>
          );
        })}
      </div>
      <Foot><Btn wide size="big" disabled={sel < 0} onClick={() => void send({ t: 'mutationPick', index: sel })}>{sel < 0 ? 'Choose one' : `Grow ${engine.mutations[p.options[sel]].name}`}</Btn></Foot>
    </div>
  );
}

/* ---- doors ---- */
export const DOORS: Record<DoorKind, { name: string; text: string }> = {
  shop: { name: 'The shop', text: 'Spend crumbs on tiles and mutations, or bin a tile you hate.' },
  lab: { name: 'The lab', text: 'Rework your own tiles. Fuse two, dab on a pip, or add a Zing.' },
  nest: { name: 'The nest', text: 'A free common mutation. Pick one of two.' },
  event: { name: 'Odd noise', text: 'Could be good. Could be a cat.' },
  grimy: { name: 'The grimy way', text: 'Next stage is harder and a cleaner is about. Clear it for a mutation.' },
};
function Doors({ p, s }: { p: P<'doors'>; s: RunState }) {
  const [sel, setSel] = useState(-1), [going, setGoing] = useState(false);
  const d = p.doors[sel];
  const enter = async () => {
    setGoing(true); audio.ui('whoosh');
    await new Promise((r) => setTimeout(r, 420));
    if (route.value !== 'play') return; // left meanwhile: the saved run is still at the doors, on disk and on Home
    if (!(await send({ t: 'door', index: sel }))) setGoing(false);
  };
  return (
    <div class={`rn-room rn-doors ${going ? 'going' : ''}`}>
      <h1 class="rn-title">Which way?</h1>
      <NextUp s={s} />
      <div class={`rn-doorrow n${p.doors.length}`}>
        {p.doors.map((k, n) => (
          <button type="button" key={n} class={sel === n ? 'on' : ''} style={{ '--i': n }} aria-pressed={sel === n} aria-label={DOORS[k].name} onClick={tap(() => { if (!going) setSel(n); })}>
            <DoorArt kind={k} size={190} />{going && sel === n && <i class="rn-iris" />}<b class="d">{DOORS[k].name}</b>
          </button>
        ))}
      </div>
      <Foot>
        <p class="rn-doortext" key={sel}>{d ? DOORS[d].text : 'Have a peek first. Peeking is free.'}</p>
        <Btn wide size="big" disabled={!d || going} onClick={() => void enter()}>Go in</Btn>
      </Foot>
    </div>
  );
}

/* ---- shop ---- */
const CHAT = ['Fifty years a puddle. Now I sell things.', 'All slightly used. Like me.', 'No refunds. I have no hands.', 'You look runny. Healthy, I mean.', 'I was a flood once. Ask anyone.'];
function Shop({ p, s }: { p: P<'shop'>; s: RunState }) {
  const [sel, setSel] = useState<string | null>(null);
  const [say, setSay] = useState(() => (meta.markSeen('tip.shop') ? 'New face! Crumbs buy things. Tap one for a look.' : CHAT[s.stage.index % CHAT.length]));
  const [wait, setWait] = useState(false);
  const it = p.items.find((i) => i.id === sel && !i.sold);
  const tiles = p.items.filter((i) => i.type === 'tile'), rest = p.items.filter((i) => i.type !== 'tile');
  const short = it ? Math.max(0, it.price - s.crumbs) : 0;
  const freeRoll = !engine.apply(s, { t: 'shopRerollFree' }).error && platform.ads.rewardedReady('shopReroll');
  const buy = async (deckUid?: number) => {
    if (!it) return;
    const kind = it.type;
    if (!(await send({ t: 'shopBuy', id: it.id, deckUid }))) return;
    audio.ui('buy'); platform.haptic('success'); setSel(null);
    setSay({ tile: 'Good drip, that one.', mutation: 'It only itches for a week.', remove: 'Never liked it either.', reroll: 'Let me check the back.' }[kind]);
  };
  const free = async () => { setWait(true); const ok = await watchAd('shopReroll'); setWait(false); if (ok && (await send({ t: 'shopRerollFree' }))) { setSel(null); setSay('This lot is on the house.'); } };
  const info = !it ? null : it.type === 'tile' ? engine.tileInfo(it.tile!) : it.type === 'mutation' ? engine.mutations[it.mutation!]
    : it.type === 'remove' ? { name: 'Bin a tile', text: `Take one tile out of your deck for good. You have ${s.deck.length}.` } : { name: 'New stock', text: 'Swaps everything on the shelves.' };
  const Item = ({ i }: { i: (typeof p.items)[number] }) => (
    <button type="button" class={`rn-ware ${i.type} ${sel === i.id ? 'on' : ''} ${i.sold ? 'sold' : ''}`} disabled={i.sold} aria-pressed={sel === i.id} aria-label={i.sold ? 'Sold' : undefined} onClick={tap(() => setSel(sel === i.id ? null : i.id))}>
      <span class="ware-art">{i.type === 'tile' ? <Tv tile={i.tile!} size={82} /> : i.type === 'mutation' ? <MutationIcon id={i.mutation!} size={70} /> : <span class="rn-service"><Icon name={i.type === 'remove' ? 'toss' : 'rotate'} size={38} /></span>}</span>
      {i.sold ? <span class="rn-price gone">Sold</span> : <Price n={i.price} have={s.crumbs} />}
    </button>
  );
  return (
    <div class="rn-room rn-shop">
      <p class="rn-sign d" aria-hidden="true">Slime &amp; Sons</p>
      <div class="rn-keeper" onClick={() => setSel(null)}><GooBlob size={230} color="#7FA08F" mood={it ? 'happy' : 'idle'} /><Bubble tail="left" key={say}>{say}</Bubble></div>
      <div class="rn-counter">
        <div class="rn-rack">{tiles.map((i) => <Item key={i.id} i={i} />)}</div>
        <div class="rn-rack low">{rest.map((i) => <Item key={i.id} i={i} />)}</div>
        <Foot>
          {it && info
            ? <div class="rn-shopinfo row g8" key={it.id}><div class="grow"><h2>{info.name}{it.type === 'mutation' && ownedCount(s, it.mutation!) > 0 && <span class="rn-times"> you have {ownedCount(s, it.mutation!)}</span>}</h2><p>{info.text || 'Plain goo. Joins up with anything.'}</p></div>{it.type === 'reroll' && freeRoll && <Btn kind="tile" size="sm" icon="ad" disabled={wait} label="Watch an ad for free new stock" onClick={() => void free()}>{wait ? 'Loading' : 'Free'}</Btn>}</div>
            : <p class="rn-shopinfo">Tap something to see what it does.</p>}
          {/* Both buttons keep their place whatever is picked: a double tap on Buy must never land on Leave. */}
          <div class="row g8">
            <Btn kind="tile" class="rn-leave" label="Leave the shop" onClick={() => void send({ t: 'shopLeave' })}>Leave</Btn>
            <Btn class="grow" disabled={!it || short > 0} sound="buy" onClick={() => (it?.type === 'remove' ? pickTile(s.deck, 'Bin which tile?', 'Bin it', (t) => void buy(t.uid)) : void buy())}>{!it ? 'Buy' : short > 0 ? `${plural(short, 'crumb')} short` : it.type === 'remove' ? 'Choose the tile' : `Buy for ${it.price}`}</Btn>
          </div>
        </Foot>
      </div>
    </div>
  );
}
export function pickTile(deck: Tile[], title: string, verb: string, onPick: (t: Tile) => void) {
  const Body = () => {
    const [sel, setSel] = useState<Tile | null>(null);
    return (
      <div class="col g12">
        <h2>{title}</h2>
        <div class="rn-tilegrid pick">{stackTiles(deck).map(({ tile, n }) => <button type="button" key={tile.uid} aria-pressed={sel === tile} aria-label={engine.tileInfo(tile).name} class={sel === tile ? 'on' : ''} onClick={tap(() => setSel(tile))}><Tv tile={tile} size={64} />{n > 1 && <b class="num">x{n}</b>}</button>)}</div>
        <Btn wide disabled={!sel} onClick={() => { closeSheet(); if (sel) onPick(sel); }}>{verb}</Btn>
      </div>
    );
  };
  openSheet({ body: () => <Body /> });
}

/* ---- event ---- */
const odds = (o: EventOption) => (o.chance == null ? null : o.chance >= 1 ? 'Certain' : `${Math.round(o.chance * 100)}% chance`);
function Event({ p }: { p: P<'event'> }) {
  const e = p.event, done = !!e.result;
  return (
    <div class="rn-room rn-event">
      <div class="rn-event-art" key={done ? 'r' : 'q'}><Me size={230} mood={done ? 'happy' : 'wow'} /></div>
      <Foot>
        <div class="panel"><h1>{e.title}</h1><p key={done ? 'r' : 'q'} class={done ? 'rn-outcome pop-in' : ''}>{done ? e.result : e.text}</p></div>
        {done ? <Btn wide size="big" onClick={() => void send({ t: 'eventLeave' })}>Move along</Btn> : (
          <>
            {e.options.map((o) => (
              <button type="button" key={o.id} class="card rn-option" disabled={o.disabled} onClick={tap(() => void send({ t: 'eventChoose', id: o.id }))}>
                <span class="grow"><b class="d">{o.label}</b><span>{o.detail}</span></span>{odds(o) && <span class="rn-odds num">{odds(o)}</span>}
              </button>
            ))}
            {e.options.every((o) => o.disabled) && <Btn wide kind="line" onClick={() => void send({ t: 'eventLeave' })}>Walk away</Btn>}
          </>
        )}
      </Foot>
    </div>
  );
}

/* ---- the Inspector is beaten ---- */
function Won({ s }: { s: RunState }) {
  useEffect(() => { audio.ui('levelup'); }, []);
  return (
    <div class="rn-room rn-won">
      <div class="rn-won-art"><Me size={330} mood="wow" /><Cleaner id="inspector" size={150} mood="beaten" class="insp" /><Oozling id={s.ability.companion} size={118} mood="happy" class="mate" /></div>
      <Foot>
        <div class="panel center col g8"><h1>The house is yours</h1><p>The Inspector has failed the inspection. You made {fmt(s.stats.score)} points of mess in {s.stats.stagesCleared} rooms.</p></div>
        <Btn wide size="big" onClick={() => void send({ t: 'finish' })}>Finish on a high</Btn>
        <Btn wide kind="line" onClick={() => void send({ t: 'endless' })} sub="Targets climb until you drip">Keep oozing</Btn>
      </Foot>
    </div>
  );
}
