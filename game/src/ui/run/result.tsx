import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Feature, RunSummary } from '../../contract/meta';
import type { IconName } from '../../contract/api';
import { GooBlob, Icon, MutationIcon, Oozling } from '../../art';
import { engine } from '../../engine';
import { levelReward, meta } from '../../meta';
import { audio } from '../../audio';
import { platform } from '../../platform';
import { abandonRun, sawAd, startRun, summary } from '../game';
import { fmt, go, skin, theme } from '../store';
import { Bar, Btn, Count } from '../kit';
import { comp, fly, midnight, newSeed, rewardIcon, rewardText, span, useNow, withName } from '../home/shared';
import { lastShot, shareResult } from './shareCard';
import { Me, reduced, watchAd } from './bits';

const UNLOCK: Record<Feature, { name: string; text: string; icon: IconName }> = {
  daily: { name: 'Daily Splat', text: 'One board a day, same for everyone. On Home.', icon: 'calendar' },
  companions: { name: 'Hatching', text: 'Get more Oozlings with globs. In your tank.', icon: 'heart' },
  quests: { name: 'Quests', text: 'Three small jobs a day for globs. On Home.', icon: 'quest' },
  tank: { name: 'The tank', text: 'Your Oozlings dribble globs while you are away. On Home.', icon: 'tank' },
  skins: { name: 'Goo skins', text: 'Change your colour. In the shop.', icon: 'brush' },
  grime: { name: 'Grime levels', text: 'Harder runs, bigger pay. Pick one before a run.', icon: 'grimy' },
  pass: { name: 'Splat Pass', text: 'Rewards for just playing. On Home.', icon: 'pass' },
  dare: { name: 'Dares', text: 'Send a friend your exact board. After any Daily Splat.', icon: 'dare' },
  lab: { name: 'The lab', text: 'A new door between stages. Rework your own tiles there.', icon: 'lab' },
};

export function ResultScreen() {
  const r = summary.value;
  const [sum, setSum] = useState<RunSummary | null>(r?.sum ?? null);
  const [adUsed, setAdUsed] = useState(false), [wait, setWait] = useState(false), [leaving, setLeaving] = useState(false), [sharing, setSharing] = useState(false);
  const pay = useRef<HTMLDivElement>(null), scroll = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  const look = () => { const el = scroll.current; if (el) setMore(el.scrollHeight - el.clientHeight - el.scrollTop > 26); };
  // gifts and unlocks arrive late and change the height
  useEffect(() => { const box = scroll.current?.lastElementChild; if (!box) return; const o = new ResizeObserver(look); o.observe(box); o.observe(scroll.current!); return () => o.disconnect(); }, []);
  useEffect(() => { if (!r) { go('home'); return; } audio.music(null); audio.ui(good(r) ? 'levelup' : 'reward'); }, []);
  if (!r || !sum) return <div class="screen" />;
  const s = r.run, d = r.dare, daily = r.daily, solo = s.mode !== 'run';
  const score = solo ? Math.max(s.stage.score, daily?.score ?? 0) : s.stats.score;
  const won = s.phase.t === 'over' && s.phase.won, beat = !!d && score > d.score, tie = !!d && score === d.score;
  const reached = s.stage.index + 1;
  const title = d ? (beat ? `You beat ${d.name}` : tie ? `Dead heat with ${d.name}` : `${d.name} wins this one`) : s.mode === 'daily' ? `Daily Splat #${engine.dailyNumber(new Date(`${daily?.date ?? s.seed}T12:00:00`))}` : solo ? 'Practice splat' : won ? 'The house is yours' : `Mopped up on stage ${reached}`;
  const under = d ? (beat ? `By ${fmt(score - d.score)} points. Rub it in.` : tie ? 'One of you has to go again.' : s.mode === 'daily' ? `${fmt(d.score - score)} short. Practise, then have another word.` : `${fmt(d.score - score)} short. The board has not changed.`)
    : s.mode === 'daily' ? null : solo ? 'Practice does not count. Good, wasn’t it?' : won ? (s.grime ? `Grime ${s.grime} cleared.` : 'Not a dry corner left.') : reached >= 9 ? 'The Inspector was sweating.' : reached >= 5 ? 'They will find drips for weeks.' : 'You left a stain. It is a start.';

  const share = async () => {
    if (sharing) return;
    setSharing(true);
    const shot = lastShot();
    try { await shareResult({ kind: d ? 'dare' : s.mode === 'run' ? 'run' : 'daily', score, seed: solo ? s.seed : undefined, world: shot?.world ?? s.stage.world, board: shot?.canvas, biggestGoo: Math.max(s.stats.biggestGoo, s.stage.biggestGoo), daily: s.mode === 'daily' && !d ? daily : null, versus: d }); } finally { setSharing(false); }
  };
  /** A dare says who it is from. */
  const dareThem = () => withName(() => void share());
  const double = async () => {
    setWait(true);
    const ok = await watchAd('doubleGlobs');
    setWait(false);
    if (!ok) return;
    setAdUsed(true); setSum(meta.doubleGlobs(sum)); audio.ui('reward'); platform.haptic('success');
    if (pay.current) fly(pay.current, 'glob', 10, null);
  };
  const leave = async (then: () => void) => {
    if (leaving) return;
    setLeaving(true);
    if (!adUsed && !sawAd() && meta.shouldInterstitial()) {
      audio.suspend(true);
      try { await platform.ads.showInterstitial(); meta.markInterstitial(); } catch { /* no fill is fine */ } finally { audio.suspend(false); }
    }
    then();
  };
  const home = () => void leave(() => { abandonRun(); audio.music('home'); go(s.mode === 'daily' ? 'daily' : 'home'); });
  const again = () => void leave(() => void startRun(s.mode === 'run' ? { mode: 'run', seed: newSeed(), grime: s.grime, ...comp(meta.profile.value.equipped) } : { mode: d ? 'dare' : 'practice', seed: s.seed, grime: 0, companion: s.ability.companion, companionLevel: s.ability.level }, d));
  // Doubling small change is not worth thirty seconds of anyone's day.
  const canDouble = (s.mode === 'run' || s.mode === 'daily') && sum.globs >= 50 && !sum.doubled && platform.ads.rewardedReady('doubleGlobs');
  const facts: [string, string, boolean][] = [
    ['Biggest goo', `${Math.max(s.stats.biggestGoo, s.stage.biggestGoo)}`, sum.records.includes('Biggest goo')],
    ['Best pop', fmt(Math.max(s.stats.biggestPop, s.stage.biggestPop)), sum.records.includes('Biggest pop')],
    solo ? ['Pops', `${s.stats.pops || s.stage.popsUsed}`, false] : ['Stage', `${reached}`, sum.records.includes('Furthest stage')],
  ];
  const best = sum.records.find((x) => x === 'Best score' || x === 'Best Daily Splat');
  const news = sum.unlocked.length + sum.mutations.length + (sum.firstGrime ? 1 : 0);
  const unlocks = news > 0 && <div class="rn-unlocks">{sum.unlocked.map((f, i) => <div class="rn-unlock" key={f} style={{ '--i': i }}><span class="ic"><Icon name={UNLOCK[f].icon} size={34} /></span><div class="grow"><h3>New: {UNLOCK[f].name}</h3><p>{UNLOCK[f].text}</p></div></div>)}
    {sum.mutations.map((id) => <div class="rn-unlock" key={id}><MutationIcon id={id} size={56} /><div class="grow"><h3>New mutation: {engine.mutations[id].name}</h3><p>{engine.mutations[id].text}</p></div></div>)}
    {sum.firstGrime && <div class="rn-unlock"><span class="ic"><Icon name="pearl" size={34} /></span><div class="grow"><h3>First win on Grime {sum.firstGrime.level}</h3><p>{sum.firstGrime.n} pearls for the trouble.</p></div></div>}</div>;
  return (
    <div class={`rn-result ${news ? 'news' : ''} ${good(r) ? 'win' : 'lose'}`}>
      <div class="rn-result-scroll" ref={scroll} onScroll={look}>
        <div class="rn-hero">
          <h1>{title}</h1>
          <Roll to={score} />
          {best ? <p class="rn-best"><Icon name="trophy" size={22} />{best === 'Best score' ? 'Your best run yet' : 'Your best daily yet'}</p> : under && <p>{under}</p>}
          <div class="rn-hero-art">{good(r) ? <GooBlob size={300} color={skin.value.gooLight ?? theme.value.gooLight} mood="happy" /> : <Me size={300} mood="sad" />}<span class="mate"><Oozling id={s.ability.companion} size={104} mood={good(r) ? 'happy' : 'sad'} /></span></div>
        </div>
        <div class="panel rn-sum">
          {unlocks}
          {s.mode === 'daily' && daily && <DailyBit grid={daily.grid} />}
          <div class="rn-facts">{facts.map(([k, v, n]) => <div key={k} class={n ? 'rec' : ''}><b class="num">{v}</b><span>{k}</span>{n && <i>New record</i>}</div>)}</div>
          {sum.globs > 0 && (
            <div class="rn-pay" ref={pay}>
              <Icon name="glob" size={46} /><div class="grow"><b class="num"><Count value={sum.globs} /></b><span>{sum.doubled && adUsed ? 'globs, doubled' : 'globs'}</span></div>
              {canDouble && <Btn size="sm" kind="tile" icon="ad" disabled={wait} onClick={() => void double()} label={`Watch an ad to double ${sum.globs} globs`}>{wait ? 'Loading' : 'Double it'}</Btn>}
            </div>
          )}
          {sum.xp > 0 && <Xp sum={sum} />}
          {sum.questsProgressed.length > 0 && <div class="rn-quests">{sum.questsProgressed.map((q) => <div key={q.id}><div class="row g8 between"><span>{q.text}</span>{q.have >= q.need ? <b class="done"><Icon name="check" size={18} />Done</b> : <b>{fmt(q.have)}/{fmt(q.need)}</b>}</div><Bar value={q.have} max={q.need} class="rn-onpanel thin" /></div>)}{sum.questsProgressed.some((q) => q.have >= q.need) && <p class="rn-note">Pick up quest rewards on Home.</p>}</div>}
        </div>
      </div>
      <div class="rn-more-row">{more && <button type="button" class="rn-more" onClick={() => scroll.current?.scrollTo({ top: 1e5, behavior: reduced() ? 'auto' : 'smooth' })}>More <Icon name="arrow" size={18} /></button>}</div>
      <footer class="rn-result-foot">
        {s.mode === 'daily' && !d ? <><Btn wide size="big" icon="share" disabled={sharing} onClick={() => void share()}>Share my splat</Btn><Pair><Btn kind="line" onClick={home}>Home</Btn><Btn kind="line" class="grow" onClick={again}>Practise this board</Btn></Pair></>
          : d ? <><Btn wide size="big" icon="dare" disabled={sharing} onClick={dareThem}>{beat ? 'Dare them back' : 'Send them your score'}</Btn><Pair><Btn kind="line" onClick={home}>Home</Btn><Btn kind="line" class="grow" onClick={again}>{s.mode === 'daily' ? 'Practise this board' : beat ? 'Beat it by more' : 'Try again'}</Btn></Pair></>
          : <><Btn wide size="big" disabled={leaving} onClick={again}>{won ? 'Make another mess' : 'Go again'}</Btn><Pair><Btn kind="line" onClick={home}>Home</Btn><Btn kind="line" class="grow" icon="share" disabled={sharing} onClick={() => void share()}>Show someone</Btn></Pair></>}
      </footer>
    </div>
  );
}
const Pair = ({ children }: { children: ComponentChildren }) => <div class="row g8 rn-pair">{children}</div>;
const good = (r: NonNullable<typeof summary.value>) => (r.dare ? Math.max(r.run.stage.score, r.daily?.score ?? 0) > r.dare.score : r.run.mode !== 'run' || (r.run.phase.t === 'over' && r.run.phase.won) || r.sum.records.includes('Best score'));

/** The score rolls up from nothing. Tap to finish. */
function Roll({ to }: { to: number }) {
  const [v, set] = useState(reduced() ? to : 0);
  useEffect(() => { const id = setTimeout(() => set(to), 260); return () => clearTimeout(id); }, [to]);
  const len = fmt(to).length;
  return <div class="rn-giant" style={{ '--len': len }}><Count value={v} ms={1100} /></div>;
}
// The shared grid is emoji so it pastes anywhere; on our own screen it is drawn, so it looks the same on every phone.
const DROP: Record<string, string> = { '🟩': '#2FBF71', '🟦': '#3355FF', '🟪': '#9B4DFF', '🟧': '#FF7A1A', '🟥': '#E8274B', '🟨': '#FFC21A' };
function DailyBit({ grid }: { grid: string }) {
  const now = useNow(1000), st = meta.profile.value.daily.streak;
  return (
    <div class="rn-daily">
      <div class="rn-grid" aria-hidden="true">{grid.split('\n').map((r, y) => <div key={y}>{[...r].map((q, x) => <i key={x} style={{ background: DROP[q] }} />)}</div>)}</div>
      <div class="col g8"><span class="rn-streak"><Icon name="streak" size={34} /><b class="num">{st}</b></span><span>{st === 1 ? 'day down' : 'days in a row'}</span><span class="rn-next">Next splat in <b class="num">{span(midnight() - now, true)}</b></span></div>
    </div>
  );
}
function Xp({ sum }: { sum: RunSummary }) {
  const p = meta.profile.value, up = sum.levelAfter > sum.levelBefore;
  const frac = (xp: number, l: number) => { const a = meta.xpForLevel(l), b = meta.xpForLevel(l + 1); return Math.max(0, Math.min(1, (xp - a) / Math.max(1, b - a))); };
  const [step, setStep] = useState(reduced() ? 2 : 0);
  useEffect(() => {
    if (reduced()) return;
    const t = [setTimeout(() => setStep(1), 900), setTimeout(() => { setStep(2); if (up) { audio.ui('levelup'); platform.haptic('success'); } }, 1700)];
    return () => t.forEach(clearTimeout);
  }, []);
  const start = frac(p.xp - sum.xp, sum.levelBefore), end = frac(p.xp, sum.levelAfter);
  const v = step === 0 ? start : step === 1 ? (up ? 1 : end) : end;
  const lv = step === 2 ? sum.levelAfter : sum.levelBefore;
  const gifts = step === 2 && up ? Array.from({ length: sum.levelAfter - sum.levelBefore }, (_, i) => levelReward(sum.levelBefore + i + 1)).flat() : [];
  return (
    <div class={`rn-xp ${step === 2 && up ? 'up' : ''}`}>
      <span class="lv num" key={lv}>{lv}</span>
      <div class="grow"><div class="row between"><b>{step === 2 && up ? `Level ${lv}!` : `Level ${lv}`}</b><span>+{sum.xp} XP</span></div><Bar key={step === 2 && up ? 'n' : 'o'} value={v * 100} max={100} class="rn-onpanel" />
        {gifts.length > 0 && <div class="row g8 wrap rn-gifts">{gifts.map((g, i) => <span key={i}><Icon name={rewardIcon(g)} size={22} />{rewardText(g)}</span>)}</div>}</div>
    </div>
  );
}
