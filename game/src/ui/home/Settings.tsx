/** Settings and stats. */
import type { ComponentChildren } from 'preact';
import type { IconName } from '../../contract/api';
import { BRAND } from '../../contract/brand';
import { GooBlob, Icon, Logo } from '../../art';
import { meta } from '../../meta';
import { audio } from '../../audio';
import { platform, privacyOptionsRequired, sells, showPrivacyOptions } from '../../platform';
import { version } from '../../../package.json';
import { fmt, go, tap, toast } from '../store';
import { Btn, Switch, TopBar } from '../kit';
import { savedRun } from '../game';
import { plural } from '../run/bits';
import { ask, askName, dateOf, enterDare, me, open } from './shared';
import { startTutorial } from './Home';
import { syncReminders } from './notify';
import { restorePurchases } from './Shop';

function Slider({ icon, label, value, onChange, preview }: { icon: IconName; label: string; value: number; onChange: (v: number) => void; preview?: boolean }) {
  return (
    <label class="h-set">
      <Icon name={icon} size={28} /><span class="h-set-name">{label}</span>
      <input class="h-range" type="range" min="0" max="100" step="5" value={Math.round(value * 100)} aria-label={`${label} volume`} style={{ '--v': `${value * 100}%` }}
        onInput={(e) => { audio.unlock(); onChange(Number(e.currentTarget.value) / 100); }} onChange={() => { if (preview) audio.cue({ c: 'poke', size: 12 }); }} />
    </label>
  );
}
const Toggle = ({ icon, label, note, on, set }: { icon: IconName; label: string; note?: string; on: boolean; set: (v: boolean) => void }) => (
  <div class="h-set"><Icon name={icon} size={28} /><span class="grow">{label}{note && <small>{note}</small>}</span><Switch on={on} label={label} onChange={set} /></div>
);
const Row = ({ children, value, onClick }: { children: ComponentChildren; value?: string; onClick: () => void }) => (
  <button type="button" class="h-setrow" onClick={tap(onClick)}><span class="grow">{children}</span>{value && <b>{value}</b>}<Icon name="arrow" size={18} /></button>
);
export function SettingsScreen() {
  const s = me().settings;
  const reminders = async (on: boolean) => {
    if (on && !(await platform.notifications.request())) { toast('Allow notifications in your phone settings first', 'info', 3200); return; }
    meta.setSettings({ notifications: on });
    await syncReminders();
    if (on) toast('One nudge a day at 18:00, at most', 'check');
  };
  const wipe = () => ask({
    calm: true, title: 'Delete everything?', text: 'Oozlings, globs, pearls, streak, all of it. Purchases can be restored, pearls cannot.', yes: 'I want it gone', no: 'Keep my mess',
    art: <GooBlob size={120} mood="sad" />,
    onYes: () => ask({
      calm: true, title: 'Really, though?', text: 'There is no undo and no copy anywhere else.', yes: 'Delete all of it', no: 'Keep my mess', art: <GooBlob size={96} mood="wow" />,
      onYes: () => { void meta.resetAll().then(async () => { savedRun.value = null; await platform.notifications.cancelAll(); go('home'); }); },
    }),
  });
  return (
    <main class="screen scroll enter h-settings">
      <TopBar title="Settings" onBack={() => go('home')} />
      <section class="panel">
        <Slider icon="music" label="Music" value={s.music} onChange={(music) => meta.setSettings({ music })} />
        <Slider icon="sound" label="Sounds" value={s.sfx} preview onChange={(sfx) => meta.setSettings({ sfx })} />
        <Toggle icon="haptics" label="Vibration" on={s.haptics} set={(haptics) => meta.setSettings({ haptics })} />
        <Toggle icon="speed" label="Fast animations" note="Splats at double speed" on={s.fast} set={(fast) => meta.setSettings({ fast })} />
        <Toggle icon="freeze" label="Less motion" note="No bouncing, no shaking" on={s.reducedMotion} set={(reducedMotion) => meta.setSettings({ reducedMotion })} />
        {open('daily') && <Toggle icon="calendar" label="Reminders" note="One a day at 18:00, if you have not splatted" on={s.notifications} set={(v) => void reminders(v)} />}
      </section>
      <section class="h-setlist">
        <Row value={s.name || 'Not set'} onClick={() => askName('It goes on dares and nowhere else.')}>Your name</Row>
        <Row onClick={() => go('stats')}>Your record</Row>
        <Row onClick={startTutorial}>Play the tutorial again</Row>
        <Row onClick={enterDare}>I have a dare</Row>
        {sells && <Row onClick={() => void restorePurchases()}>Restore purchases</Row>}
      </section>
      {(BRAND.shareUrl || privacyOptionsRequired()) && <section class="h-setlist">
        {BRAND.shareUrl && <>
          <Row onClick={() => platform.openUrl(`${BRAND.shareUrl}support`)}>Get help</Row>
          <Row onClick={() => platform.openUrl(`${BRAND.shareUrl}privacy`)}>Privacy policy</Row>
          <Row onClick={() => platform.openUrl(`${BRAND.shareUrl}terms`)}>Terms</Row>
        </>}
        {privacyOptionsRequired() && <Row onClick={() => void showPrivacyOptions()}>Ad privacy choices</Row>}
      </section>}
      <button type="button" class="h-textbtn h-wipe" onClick={tap(wipe)}>Delete all my data</button>
      <footer class="h-about"><Logo width={110} /><span>Version {version}</span></footer>
    </main>
  );
}

/* ---------- stats ---------- */
function Spark({ data }: { data: { date: string; score: number }[] }) {
  const W = 320, H = 112, max = Math.max(...data.map((d) => d.score), 1), n = data.length;
  const x = (i: number) => (n === 1 ? W / 2 : 12 + (i / (n - 1)) * (W - 24)), y = (v: number) => H - 12 - (v / max) * (H - 34);
  const pts = data.map((d, i) => [x(i), y(d.score)] as const);
  const top = data.findIndex((d) => d.score === max);
  const line = pts.map(([a, b], i) => { if (!i) return `M${a} ${b}`; const [pa, pb] = pts[i - 1], m = (pa + a) / 2; return `C${m} ${pb} ${m} ${b} ${a} ${b}`; }).join('');
  return (
    <svg class="h-spark" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Last ${n} daily scores, best ${fmt(max)}`}>
      <path d={`${line}L${pts[n - 1][0]} ${H}L${pts[0][0]} ${H}Z`} class="area" />
      <path d={line} class="line" />
      {pts.map(([a, b], i) => <circle key={i} cx={a} cy={b} r={i === top ? 8 : 4} class={i === top ? 'top' : ''} />)}
    </svg>
  );
}
export function Stats() {
  const p = me(), days = p.daily.results.slice(-14);
  const blob = 84 + Math.min(1, p.bestGoo / 80) * 96;
  if (!p.runs && !days.length) return (
    <main class="screen enter h-stats"><TopBar title="Your record" onBack={() => go('home')} />
      <div class="grow col center g16"><GooBlob size={170} mood="sad" /><h2>Spotless so far</h2><p>Finish a run and the evidence goes here.</p></div>
      <footer class="h-foot"><Btn wide size="big" onClick={() => go('setup')}>Make a mess</Btn></footer></main>
  );
  return (
    <main class="screen scroll enter h-stats">
      <TopBar title="Your record" onBack={() => go('home')} />
      <section class="h-best"><strong class="num">{fmt(p.bestScore)}</strong><span>Best run, {p.bestStage > 12 ? `${plural(p.bestStage, 'stage')} deep` : `reached stage ${Math.max(1, p.bestStage)}`}</span></section>
      <section class="h-biggest"><GooBlob size={blob} mood="wow" /><div><strong class="num">{p.bestGoo}</strong><span>pips in your biggest goo</span><strong class="num">{fmt(p.bestPop)}</strong><span>points from one pop</span></div></section>
      <section class="panel h-facts">
        <div><b class="num">{p.runs}</b><span>{p.runs === 1 ? 'run' : 'runs'} finished</span></div>
        <div><b class="num">{p.wins}</b><span>{p.wins === 1 ? 'house' : 'houses'} ruined</span></div>
        <div><b class="num">{Object.values(p.beatenCleaners).reduce((a, b) => a + (b ?? 0), 0)}</b><span>Cleaners beaten</span></div>
        <div><b class="num">{p.daily.bestStreak}</b><span>day best streak</span></div>
      </section>
      <section class="panel h-daychart">
        <h2>Daily scores</h2>
        {days.length ? <><Spark data={days} /><div class="row between"><span>{dateOf(days[0].date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span><b>Best {fmt(Math.max(...days.map((d) => d.score)))}</b></div></>
          : <p>{open('daily') ? 'Play a Daily Splat to start the line.' : `Daily Splats start at level ${meta.featureLevel('daily')}.`}</p>}
      </section>
    </main>
  );
}
