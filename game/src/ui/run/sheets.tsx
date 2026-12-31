/** Everything that slides up during a stage. */
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import type { BonusGoal, RunState, Tile } from '../../contract/types';
import { Icon, MutationIcon, Oozling, TileView } from '../../art';
import type { IconName } from '../../contract/api';
import { engine, oozeRule } from '../../engine';
import { M, SLICK_POP, SLICK_TIER, TIERS } from '../../engine/balance';
import { meta } from '../../meta';
import { act, abandonRun, busy, parkRun, phase, run } from '../game';
import { closeSheet, go, openSheet, skin, world } from '../store';
import { Bar, Btn, Switch } from '../kit';
import { bonusState, rewardWords } from './advice';
import { MutationRow, RarityTag, RunMap, Tv, plural, stackTiles, worldName } from './bits';

export const infoSheet = (tile: Tile) => openSheet({
  body: () => {
    const i = engine.tileInfo(tile), n = tile.pips.filter(Boolean).length;
    return <div class="row g16"><Tv tile={tile} size={112} /><div class="grow"><h2>{i.name}</h2><p style={{ marginTop: 6 }}>{i.text || (n ? `${plural(n, 'pip')} of goo.` : 'No goo on it.')}</p>{tile.kind !== 'plain' && run.value && <p class="rn-rule">{oozeRule(run.value)}</p>}</div></div>;
  },
});

const Gauge = ({ have, need }: { have: number; need: number }) => <div class="row g12"><Bar value={have} max={need} class="rn-onpanel grow" /><b class="num rn-gauge">{have}/{need}</b></div>;

export const popSheet = () => openSheet({
  body: () => (
    <div class="col g12">
      <h2>Hold a goo to pop it</h2>
      <p>Popping washes the goo away for a big score. Bigger goo, bigger bang.</p>
      <p>A pop of {tierAt(TIERS[SLICK_TIER].at)} or more also leaves the floor slippery: +{SLICK_POP} to every multiplier this stage, plus 1 for each Zing in it. Pop one early, then grow a monster.</p>
      {!!run.value?.stage.slick && <p class="rn-floornow"><b class="d">Floor +{run.value.stage.slick}</b> right now</p>}
      <div class="rn-tiers">{TIERS.map((t, i) => <div key={t.name} style={{ '--i': i }}><i /><b class="num">x{t.mult}</b><span>{i ? `${tierAt(t.at)}+` : 'any'}</span></div>)}</div>
      <Btn wide onClick={closeSheet}>Got it</Btn>
    </div>
  ),
});
const tierAt = (at: number) => (run.value?.mutations.some((m) => m.id === 'bigbang') ? Math.ceil(at * M.bigbang) : at);

export const bonusSheet = (b: BonusGoal) => openSheet({
  body: () => {
    const r = rewardWords(b.reward), plays = run.value!.stage.plays, { state } = bonusState(b, plays);
    const countdown = b.kind === 'playsleft' && !b.done;
    return (
      <div class="col g12">
        <div class="row g12"><Icon name="gift" size={52} /><div class="grow"><h2>{b.text}</h2><p style={{ marginTop: 5 }}>{b.done ? `Done. You get ${r}.` : state === 'missed' ? 'Missed this time. It costs you nothing.' : `Bonus goal. Pays ${r}. Skipping it costs nothing.`}</p></div></div>
        {countdown ? state === 'on' && <p>You have {plural(plays, 'play')} now.</p> : b.need > 1 && <Gauge have={Math.min(b.have, b.need)} need={b.need} />}
      </div>
    );
  },
});

export const mutationSheet = () => openSheet({
  body: () => <div class="col g16"><h2>Your mutations</h2>{run.value?.mutations.length ? run.value.mutations.map((m) => <MutationRow key={m.id} id={m.id} n={m.n} />) : <p>None yet. Beat a cleaner to grow one.</p>}</div>,
});
export const mutationInfo = (id: Parameters<typeof MutationRow>[0]['id']) => openSheet({
  body: () => { const d = engine.mutations[id]; return <div class="row g16"><MutationIcon id={id} size={104} /><div class="grow"><h2>{d.name}</h2><p style={{ margin: '6px 0 8px' }}>{d.text}</p><RarityTag r={d.rarity} /></div></div>; },
});

export const abilitySheet = () => openSheet({
  body: () => {
    const s = run.value!, d = engine.companions[s.ability.companion], left = Math.max(0, s.ability.need - s.ability.charge);
    return (
      <div class="col g12">
        <div class="row g12"><Oozling id={d.id} size={96} mood={s.ability.ready ? 'ready' : 'idle'} /><div class="grow"><h2>{d.ability}</h2><p style={{ marginTop: 5 }}>{d.text}</p></div></div>
        <Gauge have={s.ability.charge} need={s.ability.need} />
        <p>{s.ability.ready ? 'Tap your Oozling to use it.' : `Score ${plural(left, 'more pip')} to charge it.`}</p>
      </div>
    );
  },
});

export const deckSheet = () => openSheet({
  body: () => {
    const s = run.value!, pile = stackTiles(s.stage.drawPile), used = stackTiles(s.stage.discard);
    const Grid = ({ list, dim }: { list: typeof pile; dim?: boolean }) => <div class={`rn-tilegrid ${dim ? 'dim' : ''}`}>{list.map(({ tile, n }) => <span key={tile.uid}><Tv tile={tile} size={58} />{n > 1 && <b class="num">x{n}</b>}</span>)}</div>;
    return (
      <div class="col g12">
        <h2>{s.stage.drawPile.length ? `${plural(s.stage.drawPile.length, 'tile')} to come` : 'The pile is empty'}</h2>
        {pile.length ? <Grid list={pile} /> : <p>Used tiles get shuffled back in on your next draw.</p>}
        {used.length > 0 && <><h3 style={{ marginTop: 6 }}>Already used</h3><Grid list={used} dim /></>}
      </div>
    );
  },
});

/** Out of plays, giving up only fails the stage: the panel that follows is the second tap and may offer another go. */
const softEnd = (s: RunState) => s.mode === 'run' && !s.x.revived && (s.stage.plays <= 0 || s.stage.board.every(Boolean));
/** Ending a run always takes two taps. */
export function giveUpSheet() {
  if (softEnd(run.value!)) { if (!busy.value) void act({ t: 'giveUp' }); return; }
  openSheet({ body: () => <GiveUp back={closeSheet} /> });
}
function GiveUp({ back }: { back: () => void }) {
  const s = run.value!, solo = s.mode !== 'run', daily = s.mode === 'daily';
  return (
    <div class="col g12">
      <h2>{daily ? 'End today’s try?' : solo ? 'Stop here?' : 'Give up this run?'}</h2>
      <p>{solo ? 'Your score so far is the one that counts.' : 'It ends here. You keep the globs and XP you earned.'}</p>
      <Btn wide onClick={() => { closeSheet(); if (!busy.value) void act({ t: 'giveUp' }); }}>{solo ? 'End it' : 'Give up'}</Btn>
      <Btn wide kind="tile" class="rn-soft" onClick={back}>Keep playing</Btn>
    </div>
  );
}
export const pauseSheet = () => openSheet({ body: () => <Pause /> });
function Pause() {
  const [ask, setAsk] = useState(false);
  const s = run.value!, set = meta.profile.value.settings, daily = s.mode === 'daily', inStage = phase.value.t === 'stage';
  const Row = ({ icon, name, on, change }: { icon: IconName; name: string; on: boolean; change: (v: boolean) => void }) => <div class="row g12 rn-setrow"><Icon name={icon} size={26} /><b class="grow">{name}</b><Switch on={on} label={name} onChange={change} /></div>;
  if (ask) return <GiveUp back={() => setAsk(false)} />;
  return (
    <div class="col g12 rn-pause-sheet">
      <div class="row between"><h2>{s.mode === 'run' && inStage ? `Stage ${s.stage.index + 1}, ${worldName(s.stage.world)}` : 'Paused'}</h2></div>
      <RunMap run={s} next={!inStage && phase.value.t !== 'won'} />
      <div class="rn-settings">
        <Row icon="music" name="Music" on={set.music > 0} change={(v) => meta.setSettings({ music: v ? .7 : 0 })} />
        <Row icon="sound" name="Sounds" on={set.sfx > 0} change={(v) => meta.setSettings({ sfx: v ? .9 : 0 })} />
        <Row icon="haptics" name="Vibration" on={set.haptics} change={(v) => meta.setSettings({ haptics: v })} />
        <Row icon="speed" name="Fast animations" on={set.fast} change={(v) => meta.setSettings({ fast: v })} />
      </div>
      <Btn wide size="big" onClick={closeSheet}>Keep oozing</Btn>
      <div class={`rn-trio ${inStage ? '' : 'two'}`}>
        <button type="button" onClick={howTo}><Icon name="info" size={26} />How to play</button>
        <button type="button" onClick={() => { closeSheet(); parkRun(); }}><Icon name="home" size={26} />Save and leave</button>
        {inStage && <button type="button" onClick={() => { if (softEnd(s)) { closeSheet(); giveUpSheet(); } else setAsk(true); }}><Icon name="close" size={26} />{daily ? 'End try' : 'Give up'}</button>}
      </div>
    </div>
  );
}
export const leaveForGood = () => { abandonRun(); go('home'); };

const demo = (pips: number[]): Tile => ({ uid: -1, pips: pips as Tile['pips'], lit: [], kind: 'plain', dirs: [] });
const pic = (tile: Tile) => <TileView tile={tile} size={56} world={world.value} skin={skin.value} />;
const sign = (name: IconName) => <span class="rn-how-ic"><Icon name={name} size={32} /></span>;
const HOW: [() => ComponentChildren, string][] = [
  [() => <span class="rn-how-tube"><i /></span>, 'Fill the tube to the number on its right and the room is yours.'],
  [() => pic(demo([0, 0, 0, 1, 1, 1, 0, 0, 0])), 'Drag a tile to the board. Goo that touches side by side joins up, and the whole goo scores.'],
  [() => pic(demo([0, 1, 0, 0, 1, 1, 0, 0, 0])), 'Tap a tile in your hand to turn it. That is free. Hold it to read what it does.'],
  [() => pic(demo([1, 1, 1, 1, 1, 1, 1, 1, 0])), 'Hold a goo to pop it. The bigger it is, the more each pip is worth.'],
  [() => <span class="rn-how-floor">+2</span>, 'Pop a goo of 10 or more early and the floor turns slippery: it adds to every multiplier until the stage ends.'],
  [() => <span class="rn-how-ic num">12</span>, 'Tiles use up plays, pops use up pops. When neither can help you, the stage is over.'],
  [() => pic(demo([0, 0, 0, 0, 2, 0, 0, 0, 0])), 'A Zing adds +1 to the multiplier of its goo.'],
  [() => pic(demo([0, 0, 0, 0, 3, 0, 0, 0, 0])), 'A Fizz lights the first time it scores and blows up the second time.'],
  [() => <Oozling id={run.value?.ability.companion ?? 'blip'} size={56} mood="ready" />, 'Scoring charges your Oozling. When it hops, tap it.'],
  [() => sign('toss'), 'Bad hand? The bin swaps all of it.'],
  [() => sign('gift'), 'Bonus goals pay a little extra. Skipping them costs nothing.'],
  [() => sign('brush'), 'Cleaners show their next move in yellow stripes. Work around it.'],
];
export const howTo = () => openSheet({
  body: () => (
    <div class="col g16 rn-how">
      <h2>How to make a mess</h2>
      {HOW.map(([art, text], i) => <div class="row g12" key={i}>{art()}<p class="grow">{text}</p></div>)}
      <Btn wide onClick={closeSheet}>Got it</Btn>
    </div>
  ),
});
