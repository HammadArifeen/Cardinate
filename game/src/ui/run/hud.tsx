/** Top HUD and bottom action bar of the play screen. */
import { signal } from '@preact/signals';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { CleanerIntent, CompanionId, Dir, MutationId } from '../../contract/types';
import { Cleaner, Icon, MutationIcon, Oozling } from '../../art';
import { engine } from '../../engine';
import { audio } from '../../audio';
import { act, busy, dare, hud, hurry, phase, run, startAbility, targeting } from '../game';
import { fmt, tap, toast } from '../store';
import { Btn, Count, IconBtn } from '../kit';
import { Bubble, Tube, plural, trayBox, useFlash } from './bits';
import { bonusState } from './advice';
import { useGameEvent } from './events';
import { abilitySheet, bonusSheet, deckSheet, mutationSheet, pauseSheet, popSheet } from './sheets';

const SIDE: Record<Dir, string> = { 0: 'up', 1: 'right', 2: 'down', 3: 'left' };
export function intentWords(i: CleanerIntent): string {
  const line = i.row != null ? `row ${i.row + 1}` : i.col != null ? `column ${i.col + 1}` : 'a line';
  const way = i.dir != null ? ` ${SIDE[i.dir]}` : '';
  switch (i.power) {
    case 'squeegee': return `Shoves ${line}${way}`;
    case 'sponge': return i.pips?.length ? `Soaks the ${plural(i.pips.length, 'marked pip')}` : 'Soaks up some goo';
    case 'spritz': return `Foams ${plural(i.cells?.length || 2, 'cell')}`;
    case 'tumbles': return i.cells?.length ? `Spins ${plural(i.cells.length, 'tile')}` : 'Spins your tiles';
    case 'feather': return 'Blank tile on the marked cell';
    case 'hoover': return 'Sucks up the marked hand tile';
    case 'plunger': return `Drags every tile${way}`;
    default: return 'Is planning something';
  }
}
export const whenWords = (n: number) => (n <= 1 ? 'After your next play' : `In ${n} plays`);

export function TopHud() {
  const s = run.value, h = hud.value;
  if (!s || !h) return null;
  const mini = !!s.stage.cleaner?.mini;
  return (
    <header class={`rn-hud ${h.cleaner ? 'boss' : ''}`}>
      <div class="row g8">
        <IconBtn name="settings" label="Pause" class="rn-pause" onClick={pauseSheet} />
        <div class="grow"><Progress mini={mini} /></div>
      </div>
      {h.cleaner ? <BossStrip /> : <div class="row g8 rn-strip"><BonusChip /><Mutations /><span class="grow" />{s.mode === 'run' ? <Crumbs /> : <DareTag />}</div>}
    </header>
  );
}

function Progress({ mini }: { mini: boolean }) {
  const h = hud.value!, d = dare.value, s = run.value!;
  if (h.cleaner && !mini) return <BossBar />;
  if (h.target > 0) return <Tube value={h.score} max={h.target} hurt={h.hurt} />;
  if (d) return <Tube value={h.score} max={d.score} hurt={h.hurt} />;
  return <div class="rn-bigscore"><Count value={h.score} /><span class="small">{s.mode === 'daily' ? `Daily #${engine.dailyNumber(new Date(`${s.seed.slice(0, 10)}T12:00:00`)) || ''}` : 'Practice'}</span></div>;
}

function DareTag() {
  const d = dare.value, h = hud.value!;
  if (!d) return null;
  const ahead = h.score - d.score;
  return <span class="rn-dare-tag"><Icon name={ahead > 0 ? 'trophy' : 'dare'} size={22} />{ahead > 0 ? `${fmt(ahead)} ahead of ${d.name || 'them'}` : `${d.name || 'They'} got ${fmt(d.score)}`}</span>;
}
const Crumbs = () => <span class="rn-crumbs" aria-label={plural(hud.value!.crumbs, 'crumb')}><Icon name="crumb" size={22} /><Count value={hud.value!.crumbs} /></span>;

/** Bumped when the stage banner hands the goal over to the chip. */
export const bonusBump = signal(0);
function BonusChip() {
  const b = hud.value!.bonus;
  const flash = useFlash(`${b?.done}${bonusBump.value}`, 900);
  if (!b) return null;
  const { text, state } = bonusState(b, hud.value!.plays);
  return (
    <button type="button" class={`rn-chip tap ${state} ${flash ? 'flash' : ''}`} aria-label={`Bonus goal: ${b.text}. ${text}`} onClick={tap(() => bonusSheet(b))}>
      <Icon name={state === 'done' ? 'check' : 'gift'} size={22} /><span class="num">{text}</span>
    </button>
  );
}

function Mutations({ max = 4 }: { max?: number }) {
  const s = run.value!;
  const [hot, setHot] = useState<MutationId | null>(null);
  const timer = useRef(0);
  useGameEvent((ev) => {
    if (ev.e !== 'mutation') return;
    setHot(ev.id); clearTimeout(timer.current); timer.current = window.setTimeout(() => setHot(null), 650);
  });
  useEffect(() => () => clearTimeout(timer.current), []);
  const list = s.mutations;
  if (!list.length) return null;
  // the one that just fired is always visible
  const shown = list.slice(-max);
  if (hot && !shown.some((m) => m.id === hot)) shown[0] = list.find((m) => m.id === hot) ?? shown[0];
  return (
    <button type="button" class="rn-muts tap" aria-label={`Your mutations: ${list.length}`} onClick={tap(mutationSheet)}>
      {shown.map((m) => <span key={m.id} class={hot === m.id ? 'hot' : ''}><MutationIcon id={m.id} size={34} /></span>)}
      {list.length > shown.length && <b class="num">+{list.length - shown.length}</b>}
    </button>
  );
}

/* ---- boss ---- */
function BossBar() {
  const h = hud.value!, left = Math.max(0, h.target - h.score);
  return (
    <div class="rn-hp" role="progressbar" aria-label="Cleaner health" aria-valuenow={left} aria-valuemax={h.target} style={{ '--p': left / Math.max(1, h.target) }}>
      <i /><b><Count value={left} /><span>to go</span></b>
    </div>
  );
}
function BossStrip() {
  const h = hud.value!, s = run.value!, id = h.cleaner!, def = engine.cleaners[id];
  const hurt = useFlash(h.hurt, 520);
  const [say, setSay] = useState<string | null>(null);
  const [acting, setActing] = useState(false);
  const n = useRef(s.stage.index);
  const timers = useRef<number[]>([]);
  const speak = () => { if (!def.taunts.length) return; setSay(def.taunts[n.current++ % def.taunts.length]); timers.current.push(window.setTimeout(() => setSay(null), 2600)); };
  useEffect(() => { const t = window.setTimeout(speak, s.stage.cleaner?.mini ? 500 : 2500); return () => { clearTimeout(t); timers.current.forEach(clearTimeout); }; }, [s.stage.index]);
  useGameEvent((ev) => {
    if (ev.e !== 'cleanerAct') return;
    setActing(true); timers.current.push(window.setTimeout(() => setActing(false), 1500));
    if (!say) speak();
  });
  const left = 1 - h.score / Math.max(1, h.target);
  const mood = left <= 0 ? 'beaten' : hurt ? 'hurt' : acting ? 'smug' : left < .34 ? 'angry' : 'idle';
  const frozen = !busy.value && (s.stage.cleaner?.frozen ?? 0) > 0;
  return (
    <div class="rn-boss">
      <div class="grow">
        <div class="rn-intent" key={h.intent ? `${h.intent.power}${h.intent.inPlays}` : 'none'}>
          <Icon name={frozen ? 'freeze' : 'brush'} size={22} />
          <p>{frozen ? 'Frozen. Skips its next move' : h.intent ? <><b>{intentWords(h.intent)}</b><span>{whenWords(h.intent.inPlays)}</span></> : `${def.name} is catching its breath`}</p>
        </div>
        <div class={`row g8 rn-strip rn-boss-strip ${h.bonus ? 'goal' : ''}`}><BonusChip /><Mutations max={h.bonus ? 2 : 4} /><span class="grow" /><Crumbs /></div>
      </div>
      <button type="button" class={`rn-boss-art ${hurt ? 'hurt' : ''} ${acting ? 'act' : ''}`} aria-label={`About ${def.name}`} onClick={tap(speak)}><Cleaner id={id} size={96} mood={mood} /></button>
      {say && <Bubble tail="up" class="rn-taunt">{say}</Bubble>}
    </div>
  );
}

/* ---- bottom bar ---- */
const PICK: Record<CompanionId, string> = {
  blip: 'Pick an empty spot to dribble on', gulp: 'Pick a tile to eat', twirl: 'Pick a tile to spin', mimi: 'Pick a hand tile to copy', sparky: 'Pick a pip to zap',
  shuv: 'Drag a row or column to push it', peep: 'Pick two tiles to swap', boomer: '', freckle: 'Pick a tile to flood', slick: 'Pick a tile to set off again', nib: '', dot: '',
};
/** `ready`: the board is laid out, so there is a hand to measure the floor tab against. */
export function ActionBar({ ready }: { ready: boolean }) {
  const s = run.value, h = hud.value;
  const few = !!h && h.plays <= 2;
  if (!s || !h) return null;
  const id = s.ability.companion, k = Math.min(1, h.charge / Math.max(1, h.need)), def = engine.companions[id];
  if (targeting.value) return (
    <footer class="rn-bar targeting">
      <Oozling id={id} size={64} mood="ready" />
      <p class="grow d">{PICK[id] || def.ability}</p>
      <Btn kind="tile" size="sm" class="rn-soft" onClick={startAbility}>Cancel</Btn>
    </footer>
  );
  const drops = h.pops <= 4;
  // The floor tab needs 36 px under the hand. Where a phone has less, it would steal taps from a tile, so the pops button carries it.
  const tab = ready && h.slick > 0 && (trayBox()?.gap ?? 0) >= 36, pill = ready && h.slick > 0 && !tab;
  return (
    <footer class="rn-bar">
      {tab && <button type="button" key={h.slick} class="rn-slick tap" aria-label={`Slippery floor: +${h.slick} to every multiplier`} onClick={tap(popSheet)}>Floor <b class="num">+{h.slick}</b></button>}
      <div class={`rn-plays ${few ? 'few' : ''}`} aria-label={`${plural(h.plays, 'play')} left`}><b key={h.plays} class="num">{h.plays}</b><span>{h.plays === 1 ? 'play' : 'plays'}</span></div>
      <button type="button" class={`rn-pops tap ${h.pops ? '' : 'empty'} ${pill ? 'floored' : ''}`} aria-label={`${plural(h.pops, 'pop')} left${pill ? `. Slippery floor: +${h.slick} to every multiplier` : ''}`} onClick={tap(popSheet)}>
        <span class="rn-drops">{drops ? Array.from({ length: Math.max(3, h.pops) }, (_, i) => <i key={i} class={i < h.pops ? 'on' : ''} />) : <><i class="on" /><b class="num">{h.pops}</b></>}</span>
        <span class="lb">{h.pops === 1 ? 'pop' : 'pops'}</span>
        {pill && <em key={h.slick} class="rn-floor" aria-hidden="true">Floor +{h.slick}</em>}
      </button>
      <span class="grow" />
      <button type="button" class="rn-tool tap" aria-label={`Draw pile: ${s.stage.drawPile.length} tiles`} onClick={tap(deckSheet)}><Icon name="deck" size={30} /><span>{s.stage.drawPile.length}</span></button>
      <button type="button" class={`rn-tool tap ${h.tosses ? '' : 'off'}`} aria-label={`Toss hand, ${h.tosses} left`} onClick={tap(() => {
        if (busy.value) return hurry();
        if (!h.tosses) { audio.ui('deny'); toast('No tosses left this stage', 'toss'); return; }
        if (phase.value.t === 'stage') void act({ t: 'toss' }).then((e) => e && toast(e, 'toss'));
      })}><Icon name="toss" size={30} /><span>{h.tosses}</span></button>
      <button type="button" class={`rn-ooz ${h.ready ? 'ready' : ''}`} aria-label={h.ready ? `${def.ability}: ready` : `${def.ability}: ${h.charge} of ${h.need}`} onClick={tap(() => (h.ready && !busy.value ? startAbility() : h.ready ? hurry() : abilitySheet()))}>
        <svg viewBox="0 0 92 92" aria-hidden="true"><circle cx="46" cy="46" r="40" class="bed" />{(k > 0 || h.ready) && <circle cx="46" cy="46" r="40" class="ring" pathLength={100} stroke-dasharray={`${h.ready ? 100 : k * 100} 200`} />}</svg>
        <span class="rn-ooz-art"><Oozling id={id} size={64} mood={h.ready ? 'ready' : 'idle'} /></span>
      </button>
    </footer>
  );
}
