import { useEffect, useRef, useState } from 'preact/hooks';
import { createBoard } from '../../board';
import { Cleaner } from '../../art';
import type { BoardCue } from '../../contract/api';
import { engine } from '../../engine';
import { audio } from '../../audio';
import { platform } from '../../platform';
import { act, attachBoard, busy, dare, getBoard, hud, hurry, onBoardEvent, phase, revive, run, useAbility } from '../game';
import { fmt, go, toast } from '../store';
import { Btn } from '../kit';
import { ActionBar, TopHud } from './hud';
import { infoSheet, leaveForGood } from './sheets';
import { Flood, flooding } from './flood';
import { Hints, Tutorial, isTutorial } from './tutorial';
import { Between } from './between';
import { clearShot, takeShot } from './shareCard';
import { Me, plural, reduced, worldName } from './bits';
import { useGameEvent } from './events';

let charged = 0;
function cue(c: BoardCue) {
  audio.cue(c);
  switch (c.c) {
    case 'pick': case 'rotate': platform.haptic('light'); break;
    case 'hoverCell': if (c.links) platform.haptic('tick'); break;
    case 'popCharge': { const step = Math.floor(c.t * 6); if (step > charged) platform.haptic('tick'); charged = step; break; }
    case 'burst': charged = 0; platform.haptic(c.tier >= 2 ? 'heavy' : 'medium'); break;
    case 'popCancel': charged = 0; break;
  }
}

export function PlayScreen() {
  const host = useRef<HTMLDivElement>(null);
  const has = !!run.value;
  const [ready, setReady] = useState(false); // coaching needs the board to point at
  useEffect(() => {
    if (!has) { go('home'); return; }
    const b = createBoard(host.current!, {
      reducedMotion: reduced(),
      onPlace: (hand, cell) => void act({ t: 'place', hand, cell }),
      onRotate: (hand) => void act({ t: 'rotate', hand }),
      onPop: (at) => void act({ t: 'pop', at }),
      onTarget: (t) => void useAbility(t),
      onInspect: infoSheet,
      previewPlace: (hand, cell) => engine.previewPlace(run.value!, hand, cell),
      previewPop: (at) => engine.previewPop(run.value!, at),
      onEvent: onBoardEvent,
      onCue: cue,
    });
    clearShot();
    attachBoard(b);
    setReady(true);
    return () => { attachBoard(null); b.destroy(); };
  }, [has]);
  // the biggest pop makes the best share picture, so catch it before it is gone
  useGameEvent((ev) => { const b = getBoard(), s = run.peek(); if (ev.e === 'pop' && b && s) takeShot((n) => b.snapshot(n), ev.points, s.stage.world); });
  const p = phase.value, s = run.value;
  if (!s) return <div class="screen" />;
  const between = p.t !== 'stage' && p.t !== 'over' && !flooding.value;
  const tutor = isTutorial(s) && p.t === 'stage';
  return (
    <div class="rn-play">
      <TopHud />
      <div class="rn-host" ref={host} onPointerDown={hurry} />
      <ActionBar />
      {p.t === 'stage' && ready && (tutor ? <Tutorial /> : <Hints />)}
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
  useEffect(() => { if (!on) return; const id = setTimeout(() => set(false), boss ? 3400 : 1700); return () => clearTimeout(id); }, [on]);
  if (!on) return null;
  if (boss) {
    const d = engine.cleaners[c.id];
    return (
      <button type="button" class="rn-intro boss" onClick={() => set(false)} aria-label="Start the fight">
        <div class="rn-intro-card"><div class="rn-intro-art"><Cleaner id={c.id} size={230} mood="smug" /></div><h1>{d.name}</h1><p class="d">{d.title}</p><p>{d.text}</p></div>
      </button>
    );
  }
  const d = dare.value;
  return (
    <div class="rn-intro">
      <div class="rn-intro-line"><h1>{s.stage.target ? `Make ${fmt(s.stage.target)}` : d ? `Beat ${d.name || 'them'}` : 'Go big'}</h1><p>{s.mode === 'run' ? `${worldName(s.stage.world)}, stage ${s.stage.index + 1}${c ? `. ${engine.cleaners[c.id].name} is about` : ''}` : `${plural(s.stage.plays, 'play')}, ${plural(s.stage.pops, 'pop')}, one board`}</p></div>
    </div>
  );
}

function Failed() {
  const s = run.value!, [wait, setWait] = useState(false);
  const show = !busy.value && phase.value.t === 'stage' && s.stage.status === 'failed';
  useEffect(() => { if (show) { const b = getBoard(); if (b) takeShot((n) => b.snapshot(n), 1, s.stage.world); } }, [show]);
  if (!show || !hud.value) return null;
  const short = Math.max(0, s.stage.target - s.stage.score);
  const back = engine.apply(s, { t: 'revive' });
  const can = !back.error, gain = back.state.stage.plays - s.stage.plays;
  const ad = can && platform.ads.rewardedReady('revive');
  const end = async () => { if (wait) return; if (await act({ t: 'finish' })) leaveForGood(); };
  const again = async () => { setWait(true); audio.suspend(true); try { if (!(await revive())) toast('No reward this time', 'ad'); } finally { audio.suspend(false); setWait(false); } };
  return (
    <>
      <div class="scrim" />
      <div class="sheet rn-fail" role="dialog" aria-modal="true">
        <div class="rn-fail-art"><Me size={150} mood="sad" /></div>
        <h1>{fmt(short)} short</h1>
        <p>{short <= s.stage.target * .15 ? 'So close it hurts.' : 'Out of moves, and the floor is far too clean.'}</p>
        {ad && <Btn wide size="big" icon="ad" disabled={wait} onClick={() => void again()}>{wait ? 'Loading the ad' : <>Watch an ad: +{plural(gain, 'play')}</>}</Btn>}
        {can && !ad && <p class="rn-note">No ad to show right now, so no second chance this time.</p>}
        {s.stage.revived && <p class="rn-note">You already used your second chance.</p>}
        <Btn wide class={ad ? 'rn-soft' : ''} kind={ad ? 'tile' : 'goo'} size={ad ? undefined : 'big'} disabled={wait} onClick={() => void end()}>End run</Btn>
      </div>
    </>
  );
}
