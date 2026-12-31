/** Small shared pieces of the run screens. */
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { MutationId, Pip, Rarity, RunState, Tile } from '../../contract/types';
import type { RewardSpot } from '../../contract/api';
import { GooBlob, Icon, MutationIcon, TileView } from '../../art';
import { WORLDS } from '../../contract/theme';
import { computeLayout } from '../../board/layout';
import { engine } from '../../engine';
import { audio } from '../../audio';
import { platform } from '../../platform';
import { fmt, skin, tap, theme, toast, world } from '../store';
import { Count } from '../kit';
import { noteAd } from '../game';
import { plural } from './words';

export const STAGES = 12;
export { plural } from './words';
export const reduced = () => !!document.querySelector('.reduce-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Rewarded video with the game muted around it. */
export async function watchAd(spot: RewardSpot): Promise<boolean> {
  audio.suspend(true);
  try {
    const ok = await platform.ads.showRewarded(spot);
    if (!ok) toast('No reward this time', 'ad');
    else if (spot === 'shopReroll' || spot === 'revive') noteAd();
    return ok;
  } catch { toast('The ad did not load', 'ad'); return false; }
  finally { audio.suspend(false); }
}

const TURN = [6, 3, 0, 7, 4, 1, 8, 5, 2];
export function turned(t: Tile, times: number): Tile {
  let r = t;
  for (let i = 0; i < ((times % 4) + 4) % 4; i++) r = { ...r, pips: TURN.map((f) => r.pips[f]) as Pip[], lit: r.lit.map((p) => TURN.indexOf(p)), dirs: r.dirs.map((d) => ((d + 1) % 4) as typeof d) };
  return r;
}
/** Same tile whichever way it is turned. */
export const sameKey = (t: Tile) => [0, 1, 2, 3].map((n) => { const r = turned(t, n); return `${t.kind}|${r.pips.join('')}|${[...r.dirs].sort().join('')}|${t.duck ? 1 : 0}`; }).sort()[0];
export function stackTiles(list: Tile[]) {
  const m = new Map<string, { tile: Tile; n: number }>();
  for (const t of list) { const k = sameKey(t), e = m.get(k); if (e) e.n++; else m.set(k, { tile: t, n: 1 }); }
  const weight = (t: Tile) => (t.kind === 'plain' ? 0 : 100) + t.pips.filter(Boolean).length;
  return [...m.values()].sort((a, b) => weight(b.tile) - weight(a.tile) || b.n - a.n);
}
export const Tv = (p: { tile: Tile; size: number; selected?: boolean; onPip?: (i: number) => void; class?: string }) => <TileView {...p} world={world.value} skin={skin.value} />;

/** A blob in the colour the player is right now. */
export const Me = (p: { size: number; mood: 'idle' | 'happy' | 'sad' | 'wow' }) => <GooBlob {...p} color={skin.value.goo ?? theme.value.goo} />;

/** Where the board put the hand, inside the play screen. `gap` = free pixels between the hand tiles and the bar. */
export function trayBox() {
  const host = document.querySelector<HTMLElement>('.rn-host');
  if (!host) return null;
  const l = computeLayout(host.clientWidth, host.clientHeight, 1);
  return { top: host.offsetTop + l.trayY, height: l.trayH, gap: l.h - l.trayY - l.trayH + SHELF };
}
const SHELF = 10;

/** Score as goo rising along a glass tube. The digits are drawn twice so they stay legible on both sides of the goo line. */
export function Tube({ value, max, hurt }: { value: number; max: number; hurt: number }) {
  const p = Math.max(0, Math.min(1, value / Math.max(1, max)));
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (hurt && !reduced()) ref.current?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.02,1.12)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' }); }, [hurt]);
  const label = <><Count value={value} class="rn-tube-now" /><span class="rn-tube-max num">{fmt(max)}</span></>;
  return (
    <div class={`rn-tube ${p >= .8 && p < 1 ? 'near' : ''}`} ref={ref} style={{ '--p': p }} role="progressbar" aria-label="Score" aria-valuenow={value} aria-valuemax={max}>
      <div class="rn-tube-text">{label}</div>
      <div class="rn-tube-goo"><i /><div class="rn-tube-text on">{label}</div></div>
    </div>
  );
}

/** Where you are in the run: 12 beads on a pipe, bosses in rubber. */
export function RunMap({ run: s, next }: { run: RunState; next?: boolean }) {
  if (s.mode !== 'run') return null;
  const at = s.stage.index + (next ? 1 : 0);
  const lap = Math.floor(at / STAGES), here = at % STAGES;
  const boss = (i: number) => i % 4 === 3;
  return (
    <div class="rn-map" role="img" aria-label={`Stage ${at + 1}${lap ? '' : ` of ${STAGES}`}`}>
      <div class="rn-map-pipe" style={{ '--p': here / (STAGES - 1) }}><i /></div>
      {Array.from({ length: STAGES }, (_, i) => <b key={i} class={`${boss(i) ? 'boss' : ''} ${i < here ? 'done' : ''} ${i === here ? 'here' : ''}`}>{i === here ? at + 1 : ''}</b>)}
    </div>
  );
}

/** Speech bubble with a face next to it. Used by the coach, the bosses and the shopkeeper. */
export function Bubble({ children, art, tail = 'left', class: c = '', onClick }: { children: ComponentChildren; art?: ComponentChildren; tail?: 'left' | 'right' | 'down' | 'up'; class?: string; onClick?: () => void }) {
  return <div class={`rn-bubble-row ${c}`} onClick={onClick}>{art && <div class="rn-bubble-art">{art}</div>}<div class={`rn-bubble ${tail}`}>{children}</div></div>;
}

export const RARITY: Record<Rarity, string> = { common: 'Common', uncommon: 'Uncommon', rare: 'Rare', legendary: 'Legendary' };
export const RarityTag = ({ r }: { r: Rarity }) => <span class={`tag r-${r}`}>{RARITY[r]}</span>;
export const ownedCount = (s: RunState, id: MutationId) => s.mutations.find((m) => m.id === id)?.n ?? 0;

export function MutationRow({ id, n }: { id: MutationId; n: number }) {
  const d = engine.mutations[id];
  return <div class="rn-mutrow"><MutationIcon id={id} size={60} /><div class="grow"><h3>{d.name}{n > 1 && <span class="rn-times"> x{n}</span>}</h3><p>{d.text}</p></div></div>;
}

/** Crumb wallet for the between-stage screens. */
export const Wallet = ({ n }: { n: number }) => <span class="pill rn-wallet" aria-label={plural(n, 'crumb')}><Icon name="crumb" size={24} /><Count value={n} /></span>;
export const Price = ({ n, have }: { n: number; have: number }) => <span class={`rn-price ${have < n ? 'short' : ''}`}><Icon name="crumb" size={18} />{n === 0 ? 'Free' : n}</span>;

/** True for `ms`, then false. Restarts when `key` changes. */
export function useFlash(key: unknown, ms: number) {
  const [on, set] = useState(false), first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    set(true);
    const id = setTimeout(() => set(false), ms);
    return () => clearTimeout(id);
  }, [key]);
  return on;
}
export const TapDiv = ({ onClick, children, class: c, label }: { onClick: () => void; children: ComponentChildren; class?: string; label: string }) => <button type="button" class={c} aria-label={label} onClick={tap(onClick)}>{children}</button>;
export const worldName = (w: number) => WORLDS[w % WORLDS.length].name;
