import { useEffect, useRef, useState } from 'preact/hooks';
import { createBoard, type BoardView } from '../../board';
import { Cleaner, Icon } from '../../art';
import type { BoardCue } from '../../contract/api';
import { engine } from '../../engine';
import { audio } from '../../audio';
import { platform } from '../../platform';
import { act, attachBoard, busy, dare, getBoard, hud, hurry, onBoardEvent, phase, refuse, revive, run, targeting, useAbility } from '../game';
import { fmt, go, sheet, toast } from '../store';
import { Btn } from '../kit';
import { rewardWords } from './advice';
import { ActionBar, TopHud, bonusBump } from './hud';
import { infoSheet, leaveForGood } from './sheets';
import { Flood, flooding } from './flood';
import { Hints, LastChance, Tutorial, handling, isTutorial } from './tutorial';
import { Between } from './between';
import { clearShot, takeShot } from './shareCard';
import { Me, plural, reduced, worldName } from './bits';
import { useGameEvent } from './events';

let charged = 0;
/** Did the board react to the finger that is down? A tap in targeting mode that it ignored gets a "no". */
let answered = false;
/** The tile just went back to the hand. The board says why, so Blip stays quiet long enough to read it. */
let sentBack = false;
let quiet: ReturnType<typeof setTimeout> | undefined;
/** Every refusal says why, whichever way the player tried. */
const say = (r: Promise<string | null>) => void r.then((e) => { if (e) refuse(e); });
function cue(c: BoardCue) {
  audio.cue(c);
  if (c.c === 'pick' || c.c === 'hoverCell') answered = true;
  if (c.c === 'popCharge' || (c.c === 'pick' && !targeting.peek())) { clearTimeout(quiet); handling.value = true; }
  if (c.c === 'cancel') sentBack = true;
  switch (c.c) {
    case 'pick': case 'rotate': platform.haptic('light'); break;
    case 'hoverCell': if (c.links) platform.haptic('tick'); break;
    case 'popCharge': { const step = Math.floor(c.t * 6); if (step > charged) platform.haptic('tick'); charged = step; break; }
    case 'burst': charged = 0; platform.haptic(c.tier >= 2 ? 'heavy' : 'medium'); break;
    case 'popCancel': charged = 0; break;
  }
}

export function PlayScreen() {
  const host = useRef<HTMLDivElement>(null), view = useRef<BoardView | null>(null);
  const has = !!run.value;
  const [ready, setReady] = useState(false); // coaching needs the board to point at
  useEffect(() => {
    if (!has) { go('home'); return; }
    const b = createBoard(host.current!, {
      reducedMotion: reduced(),
      onPlace: (hand, cell) => say(act({ t: 'place', hand, cell })),
      onRotate: (hand) => say(act({ t: 'rotate', hand })),
      onPop: (at) => say(act({ t: 'pop', at })),
      onTarget: (t) => { answered = true; say(useAbility(t)); },
      onInspect: infoSheet,
      previewPlace: (hand, cell) => engine.previewPlace(run.value!, hand, cell),
      previewPop: (at) => engine.previewPop(run.value!, at),
      onEvent: onBoardEvent,
      onCue: cue,
    });
    clearShot();
    view.current = b;
    attachBoard(b);
    setReady(true);
    return () => { clearTimeout(quiet); handling.value = false; attachBoard(null); view.current = null; b.destroy(); };
  }, [has]);
  // under the flood nobody can see the board, and under a sheet it has nothing to say
  const hidden = flooding.value || !!sheet.value;
  useEffect(() => { view.current?.setPaused(hidden); }, [hidden, ready]);
  // the biggest pop makes the best share picture, so catch it before it is gone
  useGameEvent((ev) => { const b = getBoard(), s = run.peek(); if (ev.e === 'pop' && b && s) takeShot((n) => b.snapshot(n), ev.points, s.stage.world, { tier: ev.tier, size: ev.group.size }); });
  const p = phase.value, s = run.value;
  if (!s) return <div class="screen" />;
  // The board hears the same pointerup, so ask whether it reacted once it has had its turn.
  const lifted = () => {
    setTimeout(() => {
      clearTimeout(quiet);
      if (sentBack) quiet = setTimeout(() => { handling.value = false; }, 1500); else handling.value = false;
      sentBack = false;
      if (answered || !targeting.peek()) return;
      refuse('Not there. Pick a marked spot');
      if (!reduced()) host.current?.animate([0, -7, 6, -4, 2, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 260 });
    }, 0);
  };
  const between = p.t !== 'stage' && p.t !== 'over' && !flooding.value;
  const tutor = isTutorial(s) && p.t === 'stage';
  return (
    <div class="rn-play">
      <TopHud />
      <div class="rn-host" ref={host} onPointerDownCapture={() => { answered = false; hurry(); }} onPointerUp={lifted} onPointerCancel={() => { handling.value = false; }} />
      <ActionBar ready={ready} />
      {p.t === 'stage' && ready && (tutor ? <Tutorial /> : <Hints />)}
      {p.t === 'stage' && ready && <LastChance />}
      {p.t === 'stage' && <Intro key={`${s.seed}${s.stage.index}`} quiet={tutor} />}
      {between && <Between />}
      <Flood />
      <Failed />
    </div>
  );
}

/** Says where you are and what is wanted. A boss walks in and gets a proper entrance. */
function Intro({ quiet }: { quiet: boolean }) {
  const s = run.value!, c = s.stage.cleaner, boss = !!c && !c.mini;
  const [on, set] = useState(!quiet && s.stage.playsUsed === 0 && s.stage.status === 'playing');
  useEffect(() => { if (!on) return; const id = setTimeout(() => set(false), boss ? 3400 : s.stage.bonus ? LONG : 1700); return () => clearTimeout(id); }, [on]);
  if (!on) return null;
  if (boss) {
    const d = engine.cleaners[c.id];
    return (
      <button type="button" class="rn-intro boss" onClick={() => set(false)} aria-label="Start the fight">
        <div class="rn-intro-card"><div class="rn-intro-art"><Cleaner id={c.id} size={230} mood="smug" /></div><h1>{d.name}</h1><p class="d">{d.title}</p><p>{d.text}</p></div>
      </button>
    );
  }
  const d = dare.value, b = s.stage.bonus;
  return (
    <>
      <div class={`rn-intro ${b ? 'long' : ''}`}>
        <div class="rn-intro-line"><h1>{s.stage.target ? `Make ${fmt(s.stage.target)}` : d ? `Beat ${d.name || 'them'}` : 'Go big'}</h1><p>{s.mode === 'run' ? `${worldName(s.stage.world)}, stage ${s.stage.index + 1}${c ? `. ${engine.cleaners[c.id].name} is about` : ''}` : `${plural(s.stage.plays, 'play')}, ${plural(s.stage.pops, 'pop')}, one board`}</p></div>
      </div>
      {b && <BonusCard text={b.text} pays={rewardWords(b.reward)} />}
    </>
  );
}
const LONG = 2900;
/** Says the bonus goal once, then flies into its chip so the player knows where it lives. */
function BonusCard({ text, pays }: { text: string; pays: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const id = setTimeout(() => {
      const chip = document.querySelector('.rn-chip'), el = ref.current;
      if (!chip || !el || reduced()) { bonusBump.value++; return; }
      const a = el.getBoundingClientRect(), z = chip.getBoundingClientRect();
      const fly = el.animate([{ transform: 'none', opacity: 1 }, { transform: 'scale(1.06)', offset: .2, opacity: 1 }, { transform: `translate(${z.left + z.width / 2 - a.left - a.width / 2}px, ${z.top + z.height / 2 - a.top - a.height / 2}px) scale(.16)`, opacity: 1 }], { duration: 480, easing: 'cubic-bezier(.5,0,.6,1)', fill: 'forwards' });
      fly.onfinish = () => { bonusBump.value++; };
    }, LONG - 520);
    return () => clearTimeout(id);
  }, []);
  return <div class="rn-intro-bonus" ref={ref}><Icon name="gift" size={38} /><p><b class="d">Bonus: {text[0].toLowerCase() + text.slice(1)}</b><span>Pays {pays}</span></p></div>;
}

function Failed() {
  const s = run.value!, [wait, setWait] = useState(false);
  const show = !busy.value && phase.value.t === 'stage' && s.stage.status === 'failed';
  useEffect(() => { if (show) { const b = getBoard(); if (b) takeShot((n) => b.snapshot(n), 1, s.stage.world); } }, [show]);
  if (!show || !hud.value) return null;
  const short = Math.max(0, s.stage.target - s.stage.score);
  const back = engine.apply(s, { t: 'revive' });
  const can = !back.error, plays = back.state.stage.plays - s.stage.plays, pops = back.state.stage.pops - s.stage.pops;
  // From more than half the target away a second chance seldom saves the run, so ending is the honest first choice.
  const far = short > s.stage.target * .5;
  const ad = can && platform.ads.rewardedReady('revive');
  const end = async () => { if (wait) return; if (await act({ t: 'finish' })) leaveForGood(); };
  const again = async () => { setWait(true); audio.suspend(true); try { if (!(await revive())) toast('No reward this time', 'ad'); } finally { audio.suspend(false); setWait(false); } };
  const main = !ad || far;
  const stop = <Btn wide class={main ? '' : 'rn-soft'} kind={main ? 'goo' : 'tile'} size={main ? 'big' : undefined} disabled={wait} onClick={() => void end()}>End run</Btn>;
  const more = ad && <Btn wide class={far ? 'rn-soft' : ''} kind={far ? 'tile' : 'goo'} size={far ? undefined : 'big'} icon="ad" disabled={wait} label={`Watch an ad for ${plural(plays, 'play')} and ${plural(pops, 'pop')}`} sub={wait ? undefined : 'Watch an ad'} onClick={() => void again()}>{wait ? 'Loading the ad' : `+${plural(plays, 'play')} and ${plural(pops, 'pop')}`}</Btn>;
  return (
    <>
      <div class="scrim" />
      <div class="sheet rn-fail" role="dialog" aria-modal="true">
        <div class="rn-fail-art"><Me size={150} mood="sad" /></div>
        <h1>{fmt(short)} short</h1>
        <p>{short <= s.stage.target * .15 ? 'So close it hurts.' : far ? 'That is a long way back.' : 'Out of moves, and the floor is far too clean.'}</p>
        {far ? <>{stop}{more}</> : <>{more}{stop}</>}
        {can && !ad && platform.native && <p class="rn-note">No ad to show right now, so no second chance this time.</p>}
        {s.stage.revived && <p class="rn-note">You already used your second chance.</p>}
      </div>
    </>
  );
}
