/** Quests and the Splat Pass: the two places that hand things out. */
import { useEffect, useRef } from 'preact/hooks';
import type { PassTier, Quest, Reward } from '../../contract/meta';
import { Icon, Oozling } from '../../art';
import { PASS_WARN_MS, meta, seasonNo } from '../../meta';
import { WEEKLY_NEED, WEEKLY_REWARD } from '../../meta/economy';
import { Bar, Btn, TopBar } from '../kit';
import { demoStore, sells } from '../../platform';
import { fmt, go, tap } from '../store';
import { RewardArt, RewardClaim, Wallet, celebrate, me, midnight, questsReady, really, rewardText, span, useNow } from './shared';
import { buyProduct, passClosed, priceOf } from './Shop';

const home = () => go('home');

/* ---------- quests ---------- */
function QuestRow({ q, i }: { q: Quest; i: number }) {
  const done = q.have >= q.need;
  return (
    <article class={`h-quest ${q.claimed ? 'done' : done ? 'ready' : ''}`} style={{ animationDelay: `${i * 60}ms` }}>
      <div class="grow">
        <h2>{q.text}</h2>
        {q.claimed ? <p>Done. {rewardText(q.reward)} taken.</p> : <Bar value={q.have} max={q.need} label={done ? 'Done, take it' : `${fmt(q.have)} of ${fmt(q.need)}`} />}
      </div>
      <RewardClaim r={q.reward} state={q.claimed ? 'done' : done ? 'ready' : 'wait'} onClaim={() => meta.claimQuest(q.id)} />
    </article>
  );
}
const NAGS = ['', 'One to go. So close I can taste it.', 'Two left. I can wait.', 'Three jobs. Wake me when one is done.'];
export function Quests() {
  const p = me(), now = useNow(30000), ref = useRef<HTMLDivElement>(null);
  useEffect(() => { meta.refreshQuests(); }, []);
  const w = p.quests, have = Math.min(WEEKLY_NEED, w.weekDone), ready = have >= WEEKLY_NEED && !w.weekClaimed;
  const left = w.list.filter((q) => !q.claimed).length;
  const claim = () => { const r = meta.claimWeekly(); if (r) celebrate(r, ref.current); };
  return (
    <main class="screen scroll enter h-quests">
      <TopBar title="Quests" onBack={home} right={<Wallet />} />
      <section class={`h-chest ${ready ? 'ready' : ''}`}>
        <div class="h-chest-art" ref={ref}><Icon name="gift" size={132} /></div>
        <div class="h-chest-text">
          <h2>{w.weekClaimed ? 'Chest emptied' : ready ? 'Crack it open' : 'Weekly chest'}</h2>
          <p>{w.weekClaimed ? 'A new one lands on Monday.' : ready ? `${rewardText(WEEKLY_REWARD)} inside.` : `${WEEKLY_NEED - have} more ${WEEKLY_NEED - have === 1 ? 'quest' : 'quests'} for ${rewardText(WEEKLY_REWARD)}.`}</p>
          {ready ? <Btn onClick={claim}>Take pearls</Btn> : <div class="h-beads" role="img" aria-label={`${have} of ${WEEKLY_NEED}`}>{Array.from({ length: WEEKLY_NEED }, (_, i) => <i key={i} class={i < have ? 'on' : ''} />)}</div>}
        </div>
      </section>
      <div class="row between h-line"><h2>Today</h2><span>New ones in {span(midnight() - now)}</span></div>
      <div class="col g12">{w.list.map((q, i) => <QuestRow key={q.id} q={q} i={i} />)}</div>
      <div class="h-nag"><p>{questsReady() ? 'That one is done. Grab it.' : left ? NAGS[left] : 'All done. Now make a mess for fun.'}</p><Oozling id={p.equipped} size={170} mood={questsReady() ? 'ready' : left ? (left === 3 ? 'sleepy' : 'idle') : 'happy'} /></div>
    </main>
  );
}

/* ---------- pass ---------- */
const canTake = (t: PassTier, prem: boolean) => { const p = me().pass; return t.tier <= meta.passTier().tier && (prem ? p.premium && !!t.premium && !p.claimedPremium.includes(t.tier) : !!t.free && !p.claimedFree.includes(t.tier)); };
function Cell({ t, prem }: { t: PassTier; prem: boolean }) {
  const p = me().pass, r = prem ? t.premium : t.free;
  if (!r) return <div class="h-tier-cell" />;
  const taken = (prem ? p.claimedPremium : p.claimedFree).includes(t.tier);
  const state = taken ? 'done' : prem && !p.premium ? 'locked' : t.tier <= meta.passTier().tier ? 'ready' : 'wait';
  return <div class={`h-tier-cell ${prem ? 'prem' : ''}`}><RewardClaim r={r} state={state} size={r.kind === 'skin' ? 56 : 40} onClaim={() => meta.claimPass(t.tier, prem)} /></div>;
}
export function Pass() {
  const p = me(), at = meta.passTier(), now = useNow(60000), track = useRef<HTMLDivElement>(null), foot = useRef<HTMLDivElement>(null);
  const ready = meta.passTiers.flatMap((t) => [canTake(t, false) && [t.tier, false], canTake(t, true) && [t.tier, true]]).filter(Boolean) as [number, boolean][];
  // A build that sells nothing does not dangle a premium side either, unless it was bought elsewhere.
  const pr = priceOf('pass'), two = sells || p.pass.premium, left = meta.seasonEnds() - now, soon = left <= PASS_WARN_MS, closed = passClosed();
  const last = meta.passTiers[meta.passTiers.length - 1], prize = (two ? last.premium : null) ?? meta.passTiers.find((t) => t.free?.kind === 'skin')?.free ?? last.free!;
  const inReach = meta.passTiers.filter((t) => t.tier <= at.tier && t.premium).length;
  const deal = soon ? (inReach ? `You get ${inReach} ${inReach === 1 ? 'reward' : 'rewards'} now, plus the tiers you still reach.` : 'You get only the tiers you still reach.') : `Looks and pearls, no extra power. ${span(left)} left.`;
  useEffect(() => { const el = track.current?.querySelector<HTMLElement>(`[data-tier="${Math.max(1, at.tier)}"]`); if (el && track.current) track.current.scrollTop = el.offsetTop - 96; }, []);
  const takeAll = () => {
    const sum: Record<string, number> = {}; let special: Reward | null = null;
    for (const [tier, prem] of ready) { const r = meta.claimPass(tier, prem); if (!r) continue; if ('n' in r) sum[r.kind] = (sum[r.kind] ?? 0) + r.n; else special = r; }
    const got = Object.entries(sum).map(([kind, n]) => ({ kind, n }) as Reward);
    if (special) { celebrate(special, foot.current); return; }
    got.forEach((r) => celebrate(r, foot.current));
  };
  const fill = (tier: number) => (tier <= at.tier ? 1 : tier === at.tier + 1 ? at.into / at.need : 0);
  return (
    <main class="screen enter h-pass">
      <TopBar title="Splat Pass" onBack={home} right={<span class={`pill ${soon ? 'light' : ''}`}><Icon name="calendar" size={20} />{soon ? `Ends in ${span(left)}` : `${Math.ceil(left / 86_400_000)} days left`}</span>} />
      <section class="h-pass-head">
        <div class="h-pass-art"><RewardArt r={really(prize)} size={102} /></div>
        <div class="grow">
          <h2>{at.tier >= meta.passTiers.length ? 'All 30 tiers done' : <>Tier {at.tier}<small>Season {seasonNo(p.pass.season)}</small></>}</h2>
          <p>{at.tier >= meta.passTiers.length ? 'Nothing left to prove.' : `${at.need - at.into} to tier ${at.tier + 1}. Quests fill it fastest.`}</p>
          <Bar value={at.into} max={at.need} />
        </div>
      </section>
      {two && <div class="h-track-head"><span>Free</span><i /><span>Premium{!p.pass.premium && <Icon name="lock" size={15} />}</span></div>}
      <div class={`h-track ${two ? '' : 'one'}`} ref={track}>
        {meta.passTiers.map((t) => (
          <div key={t.tier} data-tier={t.tier} class={`h-tier ${t.tier <= at.tier ? 'on' : ''}`}>
            <Cell t={t} prem={false} />
            <div class="h-pipe" style={{ '--f': fill(t.tier) }}><i /><b class="num">{t.tier}</b></div>
            {two && <Cell t={t} prem />}
          </div>
        ))}
        <p class="h-track-end">Season ends {new Date(meta.seasonEnds() - 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}. Rewards you earned but forgot are paid out then.{meta.passTiers.some((t) => [t.free, two ? t.premium : null].some((r) => r && really(r) !== r)) && ' A goo you already own pays pearls instead.'}</p>
      </div>
      <footer class="h-foot" ref={foot}>
        {two && !p.pass.premium && soon && pr && <p class="h-notice h-soon"><Icon name="calendar" size={24} /><span>{closed
          ? <><b>This season is nearly over.</b> Premium is not on sale any more. The next one opens in {span(left)}.</>
          : <><b>Only {span(left)} left in this season.</b> {deal}</>}</span></p>}
        {ready.length > 0 ? <Btn wide size="big" onClick={takeAll}>{ready.length === 1 ? 'Take your reward' : `Take all ${ready.length} rewards`}</Btn>
          : p.pass.premium ? <p class="h-foot-note"><Icon name="check" size={22} />Premium is on for this season</p>
          : !two || (pr && closed) ? null
          : pr ? <Btn wide size="big" onClick={() => void buyProduct('pass')} sub={demoStore ? 'Preview: nothing is charged' : soon ? undefined : deal}>Open premium, {pr}</Btn>
          : <p class="h-foot-note">Store unavailable right now</p>}
        {ready.length > 0 && !p.pass.premium && pr && !closed && <button type="button" class="h-textbtn" onClick={tap(() => void buyProduct('pass'), 'buy')}>Open the premium side, {pr}</button>}
      </footer>
    </main>
  );
}
