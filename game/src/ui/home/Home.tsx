/** Home is the tank. First launch is not: it is one splash and one button. */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { IconName } from '../../contract/api';
import type { Feature } from '../../contract/meta';
import type { CompanionId } from '../../contract/types';
import { BRAND } from '../../contract/brand';
import { GooBlob, Icon, Logo, Oozling } from '../../art';
import { TankScene } from '../../art/scenes';
import { engine } from '../../engine';
import { WEEKLY_NEED, dareKind, meta } from '../../meta';
import { audio } from '../../audio';
import { platform } from '../../platform';
import { closeSheet, fmt, go, openSheet, sheet, tap, toast, type Route } from '../store';
import { Bar, Btn } from '../kit';
import { watchAd } from '../run/bits';
import { resumeRun, savedRun } from '../game';
import { dropDare, parkDare, pendingDare } from '../boot';
import { Wallet, begin, comp, dateOf, fly, me, newSeed, nextUp, open, passReady, questsReady, savedLabel, savedNote, span, useNow } from './shared';
import { Toys } from './tank';
import { syncReminders } from './notify';

/** The coach runs while `tutorialDone` is false, so a replay has to clear it, but only once the run really starts. */
export const startTutorial = () => begin({ mode: 'run', seed: 'tutorial', companion: 'blip', companionLevel: 1, grime: 0, tutorial: true }, null, () => { meta.profile.value = { ...me(), tutorialDone: false }; });

/* ---------- a dare walks in ---------- */
function DareCard({ first }: { first: boolean }) {
  const d = pendingDare.value;
  if (!d) return null;
  const kind = dareKind(d.seed, meta.today(), meta.dailyPlayed()), half = savedRun.value, daily = kind === 'official';
  const accept = () => {
    closeSheet();
    // Today's splat is already half done: the dare joins it, the board does not start over.
    if (daily && half?.mode === 'daily' && half.seed === d.seed) { void platform.storage.set('oozle.dare', JSON.stringify(d)).then(() => { dropDare(); return resumeRun(); }); return; }
    begin({ mode: daily ? 'daily' : 'dare', seed: d.seed, companion: 'blip', companionLevel: 1, grime: 0 }, d, dropDare);
  };
  return (
    <div class="h-dare">
      <div class="h-dare-art"><GooBlob size={176} mood="wow" /></div>
      <div class="panel col g12 center">
        <p>{d.name} made a mess worth</p>
        <strong class="num">{fmt(d.score)}</strong>
        <p>{kind === 'later' ? 'Their day started before yours. This board opens here tomorrow.' : daily ? "It is today's splat. One try, and it counts." : 'Same tiles, same board. Beat it?'}</p>
        {kind === 'later' ? <Btn wide size="big" onClick={() => { parkDare(); closeSheet(); }}>See you tomorrow</Btn> : <Btn wide size="big" onClick={accept}>Beat {d.name}</Btn>}
        {first ? <Btn wide kind="tile" class="h-ghost" onClick={() => { closeSheet(); startTutorial(); }}>Show me how to play first</Btn>
          : <button type="button" class="h-textbtn ink" onClick={tap(() => { dropDare(); closeSheet(); }, 'close')}>Not today</button>}
      </div>
    </div>
  );
}
function useDare(first: boolean) {
  const d = pendingDare.value, was = useRef(d);
  useEffect(() => {
    // Someone halfway through learning the game is not asked again: the card waits until the first room is done.
    if (!d || (!me().tutorialDone && savedRun.value)) return;
    // On a first launch the tutorial must not eat the dare, so the card comes back afterwards.
    const t = setTimeout(() => { if (!sheet.value) openSheet({ modal: true, sticky: true, body: () => <DareCard first={first} /> }); }, 500);
    was.current = d;
    return () => clearTimeout(t);
  }, [d]);
}

/* ---------- first launch ---------- */
/** [centre, half width, length] of each drip, left to right */
const DRIPS = [[22, 20, 246], [84, 15, 128], [136, 25, 172], [196, 14, 112], [246, 21, 158], [306, 26, 138], [368, 18, 288]];
const VALLEY = 74;
const CURTAIN = (() => {
  let d = `M-20 -40V${VALLEY}`;
  DRIPS.forEach(([x, r, y], i) => {
    const next = DRIPS[i + 1], mid = next ? (x + r + next[0] - next[1]) / 2 : 420, f = 22;
    d += `Q${x - r} ${VALLEY} ${x - r} ${VALLEY + f}V${y}A${r} ${r} 0 0 0 ${x + r} ${y}V${VALLEY + f}Q${x + r} ${VALLEY} ${mid} ${VALLEY}`;
  });
  return `${d}V-40Z`;
})();
const Curtain = () => (
  <svg class="h-ooze" viewBox="0 0 390 320" preserveAspectRatio="xMidYMin meet" aria-hidden="true">
    <path d={CURTAIN} fill="var(--goo-dark)" transform="translate(0 11)" />
    <path d={CURTAIN} fill="var(--goo)" />
    <g fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" opacity=".9">{DRIPS.filter((_, i) => i % 2 === 0).map(([x, r, y]) => <path key={x} d={`M${x - r + 11} ${y - 58}V${y - 26}M${x - r + 11} ${y - 8}v.1`} />)}</g>
  </svg>
);
function Splash() {
  const [gone, leave] = useState(false);
  useDare(true);
  const start = () => { audio.unlock(); audio.ui('whoosh'); platform.haptic('medium'); leave(true); setTimeout(startTutorial, 380); };
  return (
    <main class={`h-splash ${gone ? 'gone' : ''}`}>
      <Curtain />
      <div class="h-splash-logo"><Logo width={310} /></div>
      <p class="h-tagline">{BRAND.tagline}</p>
      <div class="h-splash-toy"><Oozling id="blip" size={210} mood="happy" /></div>
      <div class="h-splash-foot"><Btn wide size="big" onClick={start}>Show me how</Btn></div>
    </main>
  );
}

/* ---------- glob pool ---------- */
function Pool() {
  useNow(20000);
  const ref = useRef<HTMLButtonElement>(null), took = useRef(0), t = meta.tank(), full = t.stored >= t.cap, k = Math.sqrt(t.stored / t.cap);
  const take = () => {
    // The second half of an excited double tap is not a question about ads.
    if (!t.stored) { if (Date.now() - took.current > 1200) info(); return; }
    took.current = Date.now();
    const got = meta.collectTank();
    audio.ui('reward'); platform.haptic('success');
    fly(ref.current!, 'glob', Math.min(14, 5 + Math.floor(got / 8)), 'globs');
    void syncReminders();
  };
  const fill = async () => {
    closeSheet();
    if (!(await watchAd('tankFill'))) return;
    const got = meta.collectTank(true);
    audio.ui('reward'); if (ref.current) fly(ref.current, 'glob', 14, 'globs'); toast(`+${got} globs`, 'glob');
  };
  const info = () => openSheet({
    body: () => <div class="col g12 h-ask"><div class="h-ask-art"><Icon name="glob" size={84} /></div><h2>Mopped dry</h2>
      <p>Your Oozlings dribble {Math.round(t.perHour)} globs an hour while you are out. The pool holds {t.cap}, and it is full again in {span(meta.tank().fullAt - Date.now())}.</p>
      {platform.ads.rewardedReady('tankFill') && <Btn wide icon="ad" onClick={() => void fill()} sub="Watch one short ad">Fill it now for {t.cap}</Btn>}
      <Btn wide kind="tile" class="h-ghost" onClick={closeSheet}>I can wait</Btn></div>,
  });
  return (
    <button ref={ref} type="button" class={`h-pool ${full ? 'full' : ''} ${t.stored ? '' : 'dry'}`} aria-label={t.stored ? `Collect ${t.stored} globs` : 'The pool is empty'} onClick={tap(take)}>
      <svg viewBox="0 0 220 62" style={{ transform: `scale(${.42 + k * .58})` }} aria-hidden="true">
        <path d="M14 42C6 28 32 24 46 22 58 8 84 12 98 14 120 2 150 6 160 16 184 14 214 24 206 40 200 56 160 54 140 56 112 64 86 58 66 56 44 60 20 56 14 42Z" fill="var(--glob-d)" />
        <path d="M14 36C6 22 32 18 46 16 58 2 84 6 98 8 120 -4 150 0 160 10 184 8 214 18 206 34 200 50 160 48 140 50 112 58 86 52 66 50 44 54 20 50 14 36Z" fill="var(--glob)" />
        <path d="M44 24Q56 15 74 16" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" /><circle cx="88" cy="16" r="3.500" fill="#fff" />
      </svg>
      <span class="num">{t.stored ? <>{t.stored}{full && <small>Full</small>}</> : <small>Dribbling</small>}</span>
    </button>
  );
}

/* ---------- navigation ---------- */
const NAV: { f: Feature | null; to: Route; icon: IconName; label: string }[] = [
  { f: 'companions', to: 'collection', icon: 'book', label: 'Book' },
  { f: 'quests', to: 'quests', icon: 'quest', label: 'Quests' },
  { f: 'skins', to: 'skins', icon: 'brush', label: 'Goo' },
  { f: 'pass', to: 'pass', icon: 'pass', label: 'Pass' },
  { f: null, to: 'settings', icon: 'settings', label: 'Settings' },
];
function Nav() {
  const wait: Partial<Record<Route, boolean>> = { quests: questsReady() > 0 || (me().quests.weekDone >= WEEKLY_NEED && !me().quests.weekClaimed), pass: passReady() > 0 };
  return (
    <nav class="h-nav">
      {NAV.map(({ f, to, icon, label }) => {
        const locked = !!f && !open(f);
        if (locked && !nextUp(f!)) return null;
        return (
          <button type="button" key={to} class={`tap ${locked ? 'locked' : ''}`} onClick={tap(() => { if (locked) toast(`${label} opens at level ${meta.featureLevel(f!)}`, 'lock'); else go(to); })}>
            <span class="h-nav-i"><Icon name={icon} size={32} />{locked && <b><Icon name="lock" size={15} /></b>}</span>
            <span>{locked ? `Level ${meta.featureLevel(f!)}` : label}</span>
            {!locked && open(f ?? 'lab') && wait[to] && <i class="dot" aria-label="Something to collect" />}
          </button>
        );
      })}
    </nav>
  );
}
function DailyBtn() {
  if (!open('daily') && !nextUp('daily')) return null;
  const no = engine.dailyNumber(dateOf(meta.today()));
  if (!open('daily')) return <button type="button" class="h-dailybtn locked" onClick={tap(() => toast(`Daily Splat opens at level ${meta.featureLevel('daily')}`, 'lock'))}><Icon name="lock" size={26} /><span>Level {meta.featureLevel('daily')}</span></button>;
  const mine = me().daily.results.find((r) => r.date === meta.today());
  return (
    <button type="button" class={`h-dailybtn ${mine ? 'done' : ''}`} aria-label={mine ? `Daily Splat done, ${fmt(mine.score)}` : `Daily Splat ${no}, ready`} onClick={tap(() => go('daily'))}>
      <b class="num">{mine ? fmt(mine.score) : `#${no}`}</b><span>{mine ? <><Icon name="check" size={15} />Done</> : 'Daily Splat'}</span>
    </button>
  );
}
function Level() {
  const p = me(), a = meta.xpForLevel(p.level), b = meta.xpForLevel(p.level + 1);
  return (
    <button type="button" class="h-level" aria-label={`Level ${p.level}, ${p.xp - a} of ${b - a} xp. Open your record`} onClick={tap(() => go('stats'))}>
      <span class="h-level-n num">{p.level}</span><Bar value={p.xp - a} max={b - a} label={`${fmt(b - p.xp)} xp to level ${p.level + 1}`} />
    </button>
  );
}

export function Home() {
  const p = me(), s = savedRun.value;
  if (!p.tutorialDone && !s && p.runs === 0) return <Splash />;
  return <Tank />;
}
function Tank() {
  const p = me(), s = savedRun.value, ids = Object.keys(p.companions) as CompanionId[];
  useDare(false);
  useEffect(() => { meta.refreshQuests(); void syncReminders(); audio.music('home'); }, []);
  const quick = () => (open('companions') ? go('setup') : begin({ mode: 'run', seed: newSeed(), ...comp(p.equipped), grime: 0 }));
  return (
    <main class="h-home enter">
      <div class="h-tank">
        <TankScene layer="back" class="h-scene" />
        <Toys ids={ids} lead={p.equipped} drips={open('tank') && meta.tank().stored < meta.tank().cap} />
        <TankScene layer="front" class="h-scene front" />
        {open('tank') && <Pool />}
      </div>
      <header class="h-top"><Logo width={104} /><Wallet /></header>
      <div class="h-deck">
        <Level />
        <div class="h-play">
          {s ? <Btn size="big" class="grow" onClick={() => void resumeRun()} sub={savedNote(s)}>Continue, {savedLabel(s)}</Btn>
            : <Btn size="big" class="grow" onClick={quick}>Make a mess</Btn>}
          <DailyBtn />
        </div>
        {s && <button type="button" class="h-textbtn h-new" onClick={tap(() => go('setup'))}>Start a new run</button>}
        <Nav />
      </div>
    </main>
  );
}
