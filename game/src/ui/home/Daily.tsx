/** Daily Splat: one board, one try, everybody the same. */
import type { ComponentChildren } from 'preact';
import type { DailyResult } from '../../contract/meta';
import { Icon, Oozling } from '../../art';
import { Goo, Shine } from '../../art/kit';
import { fuse, lazy, type Prim } from '../../art/sdf';
import { engine } from '../../engine';
import { meta } from '../../meta';
import { fmt, go, tap } from '../store';
import { Btn, TopBar } from '../kit';
import { plural } from '../run/bits';
import { lastShot, shareResult } from '../run/shareCard';
import { resumeRun, savedRun, summary } from '../game';
import { begin, dareFriend, dateOf, enterDare, keyOf, me, midnight, span, useNow } from './shared';

/** One column per pop, as tall as the pop was good. */
export function MiniGrid({ r, size = 7 }: { r: DailyResult; size?: number }) {
  const cols = r.pops.slice(0, 8);
  return (
    <svg class="h-minigrid" width={(size + 2) * 8} height={(size + 2) * 5} role="img" aria-label={plural(r.pops.length, 'pop')}>
      {Array.from({ length: 8 }, (_, x) => Array.from({ length: 5 }, (_, y) => <rect key={`${x}${y}`} x={x * (size + 2) + 1} y={(4 - y) * (size + 2) + 1} width={size} height={size} rx={size * .32} class={x < cols.length && y <= cols[x] ? 'on' : ''} />))}
    </svg>
  );
}
/** [angle, reach, tip radius, neck]: a body that hit the floor hard, no two arms alike */
const ARMS = [[6, 150, 15, 7], [33, 118, 22, 20], [59, 136, 9, 7], [88, 120, 19, 16], [118, 146, 12, 6], [150, 118, 20, 18], [176, 154, 13, 7], [204, 116, 17, 16], [230, 140, 17, 8], [262, 124, 11, 9], [289, 122, 20, 17], [321, 156, 12, 6], [345, 114, 14, 14]];
const SPLAT = lazy(() => fuse([['e', 180, 160, 104, 80, -5], ...ARMS.flatMap(([a, d, r, n]): Prim[] => {
  const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180) * .82, x = 180 + c * d, y = 160 + s * d;
  return [['l', 180 + c * 74, 160 + s * 74, x, y, 21, n], ['c', x, y, r]];
}), ['c', 344, 226, 9], ['c', 24, 92, 11], ['c', 292, 26, 8], ['c', 82, 290, 9]], 18, [], 360, 4));
const GOO = { goo: 'var(--goo)', dark: 'var(--goo-dark)', light: 'var(--goo-light)' };
/** Goo splat with something written in it. */
export function Splat({ children, class: c = '' }: { children: ComponentChildren; class?: string }) {
  return (
    <div class={`h-splatbox ${c}`}>
      <svg viewBox="0 14 360 296" aria-hidden="true"><Goo d={SPLAT()} c={GOO} id="h-splat" rim={5} shift={8} /><Shine x={108} y={108} s={1.15} a={-42} /></svg>
      <div class="h-splat-in">{children}</div>
    </div>
  );
}

function week() {
  const d = me().daily, played = new Set(d.results.map((r) => r.date)), today = meta.today();
  const back = (key: string, n: number) => { const x = dateOf(key); x.setDate(x.getDate() - n); return keyOf(x); };
  // Walk back from the last streak day: unplayed days met before the streak is used up were frozen.
  const frozen = new Set<string>();
  if (d.last && d.streak > 0) for (let i = 0, left = d.streak; left > 0 && i < 40; i++) { const k = back(d.last, i); if (played.has(k)) left--; else frozen.add(k); }
  return Array.from({ length: 7 }, (_, i) => { const key = back(today, 6 - i); return { key, today: key === today, state: played.has(key) ? 'played' : frozen.has(key) ? 'frozen' : 'empty', day: dateOf(key).toLocaleDateString('en-GB', { weekday: 'narrow' }) }; });
}

const share = (r: DailyResult) => {
  // Straight after playing, the real board goes on the picture.
  const shot = summary.value?.run.mode === 'daily' && summary.value.run.seed === r.date ? lastShot() : null;
  void shareResult({ kind: 'daily', score: r.score, biggestGoo: r.biggestGoo, daily: r, seed: r.date, board: shot?.canvas, world: shot?.world });
};

export function Daily() {
  const p = me(), day = meta.today(), no = engine.dailyNumber(dateOf(day));
  const now = useNow(1000);
  const mine = p.daily.results.find((r) => r.date === day), best = p.daily.results.reduce((m, r) => Math.max(m, r.score), 0);
  const half = savedRun.value?.mode === 'daily' ? savedRun.value : null, late = !!half && half.seed !== day;
  const past = p.daily.results.filter((r) => r.date !== day).slice().reverse();
  // Everyone plays with the same helper at the same level, so scores mean the same thing.
  const play = (mode: 'daily' | 'practice') => begin({ mode, seed: day, companion: 'blip', companionLevel: 1, grime: 0 });
  const left = midnight() - now;
  return (
    <main class="screen scroll enter h-daily">
      <TopBar title="Daily Splat" onBack={() => go('home')} right={<span class="pill" aria-label={`Streak, ${plural(p.daily.streak, 'day')}`}><Icon name="streak" size={22} />{p.daily.streak}</span>} />
      <Splat class={mine ? 'done' : ''}>
        {mine ? <><strong class="num">{fmt(mine.score)}</strong><span>Splat #{no}, biggest goo {mine.biggestGoo}</span></> : <><strong class="num">#{no}</strong><span>{dateOf(day).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</span></>}
      </Splat>
      <section class="h-week" aria-label={`${plural(p.daily.streak, 'day')} streak`}>
        {week().map((d) => <div key={d.key} class={`${d.state} ${d.today ? 'today' : ''}`}><i>{d.state === 'played' ? <Icon name="check" size={20} /> : d.state === 'frozen' ? <Icon name="freeze" size={22} /> : null}</i><span>{d.today ? 'Today' : d.day}</span></div>)}
      </section>
      <p class="h-daily-note">
        {p.daily.streak > 0 ? <><b>{plural(p.daily.streak, 'day')}</b> in a row.</> : 'Play today to start a streak.'}<br />
        {p.daily.freezes > 0 ? <>{plural(p.daily.freezes, 'freeze')} will cover {p.daily.freezes === 1 ? 'a day' : 'days'} you miss.</> : 'No freezes left. You get one free each week.'}
      </p>
      {mine && best > 0 && <p class="h-daily-note">{mine.score >= best ? 'That is your best daily yet.' : <>Your best is <b>{fmt(best)}</b>.</>}</p>}
      {past.length > 0 && (
        <section class="panel h-history">
          <h2>Old messes</h2>
          {past.slice(0, 14).map((r) => <div key={r.date} class="row g12"><MiniGrid r={r} /><div class="grow"><b class={`num ${r.score === best ? 'best' : ''}`}>{fmt(r.score)}</b><span>{dateOf(r.date).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}</span></div><button type="button" class="h-mini" aria-label={`Share the splat from ${r.date}`} onClick={tap(() => share(r))}><Icon name="share" size={22} /></button></div>)}
        </section>
      )}
      {!past.length && !mine && <div class="h-daily-tip"><p>Everybody gets these exact tiles today. One proper try, then practice as much as you like.</p><Oozling id="blip" size={150} mood="happy" /></div>}
      <button type="button" class="h-textbtn h-code" onClick={tap(enterDare)}>I have a dare</button>
      <footer class="h-foot sticky">
        {half ? <Btn wide size="big" onClick={() => void resumeRun()} sub={late ? `From ${dateOf(half.seed).toLocaleDateString('en-GB', { weekday: 'long' })}. It still counts for that day` : plural(half.stage.plays, 'play') + ' left'}>Finish your splat</Btn>
          : mine ? <>
            <Btn wide size="big" icon="dare" onClick={() => dareFriend(day, mine.score)}>Dare a friend</Btn>
            <div class="row g8"><Btn kind="tile" class="grow" icon="share" onClick={() => share(mine)}>Share</Btn><Btn kind="tile" class="grow" onClick={() => play('practice')}>Practice</Btn></div>
            <p class="h-next">Next splat in <b class="num">{span(left, true)}</b></p>
          </> : <Btn wide size="big" onClick={() => play('daily')} sub="14 plays, 3 pops, one try">Play today's splat</Btn>}
      </footer>
    </main>
  );
}
