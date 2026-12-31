/** Pieces every home screen shares: wallet, rewards, confirms, names, dares, starting a run. */
import { render, type ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Feature, Reward } from '../../contract/meta';
import type { CompanionId, RunConfig, RunState } from '../../contract/types';
import type { IconName } from '../../contract/api';
import { SKINS } from '../../contract/theme';
import { GooBlob, Icon, Oozling } from '../../art';
import { engine } from '../../engine';
import { findDare, meta } from '../../meta';
import { DUPLICATE_SKIN_PEARLS } from '../../meta/economy';
import { MAX_NAME, cleanName } from '../../meta/share';
import { audio } from '../../audio';
import { platform, sells } from '../../platform';
import { closeSheet, fmt, go, openSheet, tap, toast } from '../store';
import { Btn, Count } from '../kit';
import { reduced } from '../run/bits';
import { lastShot, shareResult } from '../run/shareCard';
import { receiveDare } from '../boot';
import { savedRun, startRun, summary, type Dare } from '../game';

export const me = () => meta.profile.value;
export const companion = (id: CompanionId) => engine.companions[id];
export const ORDER = Object.keys(engine.companions) as CompanionId[];
export const skinOf = (id: string) => SKINS.find((s) => s.id === id) ?? SKINS[0];
export const comp = (id: CompanionId) => ({ companion: id, companionLevel: me().companions[id]?.level ?? 1 });

/* ---------- features ---------- */
export const open = (f: Feature) => meta.features.value.has(f);
/** Locked features show one step ahead only: the ones the very next unlock level opens. */
export function nextUp(f: Feature) {
  if (open(f)) return false;
  const lv = me().level;
  const ahead = (['companions', 'tank', 'daily', 'quests', 'skins', 'pass'] as Feature[]).map(meta.featureLevel).filter((n) => n > lv);
  return meta.featureLevel(f) === Math.min(...ahead);
}
export const questsReady = () => me().quests.list.filter((q) => q.have >= q.need && !q.claimed).length;
export function passReady() {
  const p = me().pass, at = meta.passTier().tier;
  return meta.passTiers.filter((t) => t.tier <= at && ((t.free && !p.claimedFree.includes(t.tier)) || (p.premium && t.premium && !p.claimedPremium.includes(t.tier)))).length;
}

/* ---------- words ---------- */
export function price(p: { globs?: number; pearls?: number }) { return p.pearls ? { icon: 'pearl' as IconName, n: p.pearls, have: me().pearls, unit: 'pearls' } : { icon: 'glob' as IconName, n: p.globs ?? 0, have: me().globs, unit: 'globs' }; }
export function rewardText(r: Reward) {
  switch (r.kind) {
    case 'globs': return `${fmt(r.n)} globs`;
    case 'pearls': return `${r.n} pearls`;
    case 'xp': return `${r.n} xp`;
    case 'freeze': return r.n === 1 ? '1 streak freeze' : `${r.n} streak freezes`;
    case 'skin': return `${skinOf(r.id).name} goo`;
    case 'companion': return companion(r.id).name;
  }
}
/** What the player will really get: a skin they own already is paid in pearls. */
export const really = (r: Reward): Reward => (r.kind === 'skin' && me().skins.includes(r.id) ? { kind: 'pearls', n: DUPLICATE_SKIN_PEARLS } : r);
export const rewardIcon = (r: Reward): IconName => ({ globs: 'glob', pearls: 'pearl', xp: 'star', freeze: 'freeze', skin: 'brush', companion: 'heart' } as const)[r.kind];
export function RewardArt({ r, size = 40 }: { r: Reward; size?: number }) {
  if (r.kind === 'skin') return <GooBlob size={size} color={skinOf(r.id).goo} mood="happy" />;
  if (r.kind === 'companion') return <Oozling id={r.id} size={size} mood="happy" />;
  return <Icon name={rewardIcon(r)} size={size} />;
}
export const Dots = ({ n, of }: { n: number; of: number }) => <span class="h-dots" role="img" aria-label={`Level ${n} of ${of}`}>{Array.from({ length: of }, (_, i) => <i key={i} class={i < n ? 'on' : ''} />)}</span>;

/* ---------- wallet ---------- */
export function Wallet({ shop = true }: { shop?: boolean }) {
  const p = me();
  const pearl = <><Icon name="pearl" size={22} /><Count value={p.pearls} /></>;
  return (
    <div class="row g8 h-wallet">
      <span class="pill" data-wallet="globs" aria-label={`${p.globs} globs`}><Icon name="glob" size={22} /><Count value={p.globs} ms={700} /></span>
      {(p.pearls > 0 || open('skins')) && (shop && sells && open('skins')
        ? <button type="button" class="pill tap h-pearl" data-wallet="pearls" aria-label={`${p.pearls} pearls. Open the shop`} onClick={tap(() => go('skins', 'shop'))}>{pearl}<b><Icon name="plus" size={14} /></b></button>
        : <span class="pill" data-wallet="pearls" aria-label={`${p.pearls} pearls`}>{pearl}</span>)}
    </div>
  );
}

/* ---------- flying drops ---------- */
type Pt = { x: number; y: number };
const mid = (el: Element | Pt): Pt => { if ('x' in el) return el; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
/** Throws icons out of `from`, then pulls them into the wallet. Transforms only; cleans up after itself. */
export function fly(from: Element | Pt, icon: IconName, n: number, to: string | null) {
  const frame = document.querySelector('.frame');
  if (!frame || reduced()) return;
  const box = frame.getBoundingClientRect(), a = mid(from);
  const target = to ? frame.querySelector(`[data-wallet="${to}"]`) : null;
  const layer = document.createElement('div');
  layer.className = 'h-fly'; layer.setAttribute('aria-hidden', 'true');
  frame.append(layer);
  let left = n;
  for (let i = 0; i < n; i++) {
    const el = document.createElement('div');
    render(<Icon name={icon} size={30} />, el);
    layer.append(el);
    const x0 = a.x - box.left - 15, y0 = a.y - box.top - 15, ang = (i / n) * Math.PI * 2 + Math.random(), d = 40 + Math.random() * 50;
    const x1 = x0 + Math.cos(ang) * d, y1 = y0 + Math.sin(ang) * d * .8 - 26;
    const b = target ? mid(target) : { x: a.x + Math.cos(ang) * d * 1.6, y: a.y + 180 };
    const t = (x: number, y: number, s: number) => `translate(${x}px,${y}px) scale(${s})`;
    const an = el.animate([
      { transform: t(x0, y0, .2), easing: 'cubic-bezier(.1,.8,.3,1)' },
      { transform: t(x1, y1, 1.15), offset: .38, easing: 'cubic-bezier(.6,-.1,.9,.6)' },
      { transform: t(b.x - box.left - 15, b.y - box.top - 15, target ? .7 : .1) },
    ], { duration: 720 + i * 45, fill: 'both' });
    an.onfinish = () => {
      render(null, el); el.remove();
      if (i === 0) target?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.14,.9)' }, { transform: 'scale(1)' }], { duration: 260 });
      if (i % 2 === 0) platform.haptic('tick');
      if (--left === 0) layer.remove();
    };
  }
}
/** One place that celebrates any reward. `at` = the thing that was pressed. */
export function celebrate(r: Reward, at?: Element | null) {
  audio.ui('reward'); platform.haptic('success');
  if (r.kind === 'skin' || r.kind === 'companion') { openSheet({ modal: true, body: () => <RewardCard r={r} /> }); return; }
  if (at) fly(at, rewardIcon(r), Math.min(12, 4 + Math.ceil(r.n / 15)), r.kind === 'globs' || r.kind === 'pearls' ? r.kind : null);
  toast(`+${rewardText(r)}`, rewardIcon(r), 1800);
}
function RewardCard({ r }: { r: Reward }) {
  return (
    <div class="panel center col g12 h-reward">
      <div class="h-reward-art pop-in"><RewardArt r={r} size={170} /></div>
      <h2>{rewardText(r)}</h2>
      <p>{r.kind === 'skin' ? 'Yours for good. Works in every room.' : 'Moved into your tank.'}</p>
      {r.kind === 'skin' && <Btn wide onClick={() => { meta.setSkin(r.id); closeSheet(); }}>Wear it now</Btn>}
      <Btn wide kind="tile" onClick={closeSheet}>{r.kind === 'skin' ? 'Keep it for later' : 'Lovely'}</Btn>
    </div>
  );
}
/** Reward shown on quests and the pass: waiting, ready to take, taken, or behind something. */
export function RewardClaim({ r: listed, state, onClaim, size = 44 }: { r: Reward; state: 'wait' | 'ready' | 'done' | 'locked'; onClaim: () => Reward | null; size?: number }) {
  const ref = useRef<HTMLButtonElement>(null), r = state === 'done' ? listed : really(listed), swapped = r !== listed;
  const take = () => { const got = onClaim(); if (got) celebrate(got, ref.current); else audio.ui('deny'); };
  const n = 'n' in r && r.n > 1 ? r.n : null;
  return (
    <button ref={ref} type="button" class={`h-claim ${state}`} disabled={state !== 'ready'} onClick={tap(take)} aria-label={`${rewardText(r)}${swapped ? `, because you own ${rewardText(listed)}` : ''}. ${{ wait: 'Not earned yet', ready: 'Take it', done: 'Taken', locked: 'Needs the premium track' }[state]}`}>
      <RewardArt r={r} size={size} />
      {n && <span class="num">{n}</span>}
      {state === 'done' && <b class="h-claim-mark"><Icon name="check" size={16} /></b>}
      {state === 'locked' && <b class="h-claim-mark lock"><Icon name="lock" size={14} /></b>}
    </button>
  );
}

/* ---------- questions ---------- */
export function ask(q: { title: string; text: ComponentChildren; yes: string; no?: string; onYes: () => void; art?: ComponentChildren; /** make backing out the obvious choice */ calm?: boolean }) {
  openSheet({
    body: () => (
      <div class="col g12 h-ask">
        {q.art && <div class="h-ask-art">{q.art}</div>}
        <h2>{q.title}</h2>
        <p>{q.text}</p>
        {q.calm && <Btn wide onClick={closeSheet}>{q.no ?? 'Never mind'}</Btn>}
        <Btn wide kind={q.calm ? 'tile' : 'goo'} class={q.calm ? 'h-ghost' : ''} onClick={() => { closeSheet(); q.onYes(); }}>{q.yes}</Btn>
        {!q.calm && <Btn wide kind="tile" class="h-ghost" onClick={closeSheet}>{q.no ?? 'Never mind'}</Btn>}
      </div>
    ),
  });
}
function NameForm({ onDone, why }: { onDone: (n: string) => void; why: string }) {
  const [v, set] = useState(me().settings.name);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { ref.current?.focus(); }, []);
  const name = cleanName(v);
  const save = () => { if (!name) return; closeSheet(); meta.setSettings({ name }); onDone(name); };
  return (
    <form class="col g12 h-ask" onSubmit={(e) => { e.preventDefault(); save(); }}>
      <h2>What do they call you?</h2>
      <p>{why}</p>
      <input ref={ref} class="h-input" value={v} maxLength={MAX_NAME * 5} placeholder="Your name" aria-label="Your name" autocomplete="nickname" autocapitalize="words" enterkeyhint="done" onInput={(e) => set(e.currentTarget.value)} />
      <Btn wide disabled={!name} onClick={save}>{name ? `I am ${name}` : 'Type a name first'}</Btn>
    </form>
  );
}
export const askName = (why: string, onDone: (n: string) => void = () => {}) => openSheet({ body: () => <NameForm onDone={onDone} why={why} /> });
export function withName(cb: (name: string) => void) {
  const n = me().settings.name.trim();
  if (n) cb(n); else askName('It goes on the dare, so your friend knows who to blame.', cb);
}
/** Sends the board with its picture. Right after playing it, the picture shows the friend the real mess. */
export function dareFriend(seed: string, score: number) {
  withName(() => {
    const now = summary.value, shot = now?.run.seed === seed ? lastShot() : null;
    void shareResult({ kind: 'dare', score, seed, versus: now?.run.seed === seed ? now.dare : null, board: shot?.canvas, world: shot?.world });
  });
}
/** The other end of a dare without a link: paste the message, or just the code. */
function CodeForm() {
  const [v, set] = useState(''), [no, setNo] = useState(false), ref = useRef<HTMLInputElement>(null);
  useEffect(() => { ref.current?.focus(); }, []);
  const go = async () => {
    const d = findDare(v);
    if (d) { closeSheet(); if (await receiveDare(d)) return; toast('That dare is for another day', 'calendar'); return; }
    setNo(true); audio.ui('deny'); platform.haptic('warning');
  };
  return (
    <form class="col g12 h-ask" onSubmit={(e) => { e.preventDefault(); void go(); }}>
      <h2>Got a dare?</h2>
      <p>{no ? 'No dare in there. Copy the whole message and try again.' : 'Paste the message your friend sent.'}</p>
      <input ref={ref} class="h-input code" value={v} placeholder="Paste it here" aria-label="Dare message or code" autocomplete="off" autocapitalize="off" spellcheck={false} enterkeyhint="go" onInput={(e) => { set(e.currentTarget.value); setNo(false); }} />
      <Btn wide disabled={!v.trim()} onClick={() => void go()}>Take the dare</Btn>
    </form>
  );
}
export const enterDare = () => openSheet({ body: () => <CodeForm /> });

/* ---------- starting things ---------- */
export const newSeed = () => Array.from(crypto.getRandomValues(new Uint32Array(2)), (n) => n.toString(36)).join('');
export const savedLabel = (s: RunState) => (s.mode === 'run' ? `stage ${s.stage.index + (s.stage.status === 'cleared' && s.phase.t !== 'won' ? 2 : 1)}` : s.mode === 'daily' ? (s.seed === meta.today() ? "today's splat" : 'an older splat') : s.mode === 'dare' ? 'the dare' : 'practice');
const scoreOf = (s: RunState) => Math.max(s.stats.score, s.stage.score);
export const savedNote = (s: RunState) => (scoreOf(s) ? `${fmt(scoreOf(s))} points so far` : 'Barely a stain so far');
/** Starts a run, but never throws away a saved one without asking. */
export function begin(cfg: RunConfig, d: Dare | null = null, before?: () => void) {
  const s = savedRun.value;
  const start = () => { before?.(); audio.unlock(); void startRun(cfg, d); };
  if (!s) { start(); return; }
  if (s.mode === 'daily' && s.seed === meta.today() && cfg.mode !== 'daily') {
    ask({ title: "Today's splat is half done", text: 'You get one official try a day. Finish it before starting something else.', yes: 'Finish the splat', onYes: () => go('daily') });
    return;
  }
  ask({ title: 'Bin the old run?', text: `You left ${savedLabel(s)} unfinished${scoreOf(s) ? ` with ${fmt(scoreOf(s))} points` : ''}. Starting this wipes it.`, yes: 'Bin it and start', no: 'Keep the old run', onYes: start });
}
export function useNow(every = 1000) {
  const [t, set] = useState(Date.now());
  useEffect(() => { const id = setInterval(() => set(Date.now()), every); return () => clearInterval(id); }, [every]);
  return t;
}
export function span(ms: number, secs = false) {
  const s = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60;
  if (secs) return [h + d * 24, m, s % 60].map((n) => String(n).padStart(2, '0')).join(':');
  return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${Math.max(1, m)}m`;
}
export const midnight = () => { const d = new Date(); d.setHours(24, 0, 0, 0); return d.getTime(); };
/** Local date for a 'YYYY-MM-DD' key (noon, so no time zone can shift it). */
export const dateOf = (key: string) => new Date(`${key}T12:00:00`);
export const keyOf = (d: Date) => engine.dailySeed(d);
