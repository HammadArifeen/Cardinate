/** Run controller: the only bridge between engine state, board playback, HUD, audio, saves. */
import { batch, signal } from '@preact/signals';
import type { Action, AbilityTarget, BonusGoal, CleanerIntent, CleanerId, GameEvent, RunConfig, RunPhase, RunState } from '../contract/types';
import type { BoardApi } from '../contract/api';
import type { DailyResult, RunSummary } from '../contract/meta';
import { engine } from '../engine';
import { meta } from '../meta';
import { audio } from '../audio';
import { platform } from '../platform';
import { WORLDS } from '../contract/theme';
import { go, route, skin, toast, toasts, world } from './store';

export interface Hud {
  slick: number; score: number; target: number; plays: number; pops: number; tosses: number; crumbs: number;
  charge: number; need: number; ready: boolean; bonus: BonusGoal | null;
  cleaner: CleanerId | null; intent: CleanerIntent | null; hurt: number;
}
const hudOf = (s: RunState): Hud => ({
  slick: s.stage.slick, score: s.stage.score, target: s.stage.target, plays: s.stage.plays, pops: s.stage.pops, tosses: s.stage.tosses, crumbs: s.crumbs,
  charge: s.ability.charge, need: s.ability.need, ready: s.ability.ready, bonus: s.stage.bonus,
  cleaner: s.stage.cleaner?.id ?? null, intent: s.stage.cleaner?.intent ?? null, hurt: 0,
});

export const run = signal<RunState | null>(null);
export const hud = signal<Hud | null>(null);
/** Phase as shown on screen; lags `run.phase` until playback ends. */
export const phase = signal<RunPhase>({ t: 'stage' });
export const busy = signal(false);
export const targeting = signal(false);
export interface Outcome { run: RunState; sum: RunSummary; daily: DailyResult | null; dare: Dare | null }
export const summary = signal<Outcome | null>(null);
export interface Dare { seed: string; score: number; name: string }
export const dare = signal<Dare | null>(null);
export const savedRun = signal<RunState | null>(null);
/** Every event as it plays, for tutorial / reactive HUD bits. */
export const lastEvent = signal<GameEvent | null>(null);

const TIERS = 'oozle.poptiers', DARE = 'oozle.dare', ADS = 'oozle.runads';
let tiers: number[] = [];
/** A run that showed a rewarded ad gets no interstitial after it. */
let adSeen = false;
export const sawAd = () => adSeen;
export function noteAd() { adSeen = true; void platform.storage.set(ADS, '1'); }
/** Paid and saved, but the last splash is still playing: `showResult` opens it. */
let settled: Outcome | null = null;
let board: BoardApi | null = null;
let queue = Promise.resolve();

export function attachBoard(b: BoardApi | null) {
  // Leaving mid-animation: settle the board's playback, or `queue` would wait forever on a board that is gone.
  if (!b && board && run.value) board.sync(run.value);
  board = b;
  if (b && run.value) { b.setTheme(themeOf(run.value), skinOf()); b.sync(run.value); b.setInputEnabled(run.value.phase.t === 'stage' && run.value.stage.status === 'playing'); }
}
export const getBoard = () => board;
const themeOf = (s: RunState) => WORLDS[s.stage.world % WORLDS.length];
const skinOf = () => skin.value;

function music(s: RunState) {
  const p = s.phase.t;
  if (p === 'stage') audio.music(s.stage.cleaner && !s.stage.cleaner.mini ? 'boss' : 'stage', s.stage.world);
  else if (p !== 'over') audio.music('shop', s.stage.world);
}
export async function startRun(cfg: RunConfig, d: Dare | null = null) {
  const { state, events } = engine.newRun(cfg.mode === 'run' ? { ...cfg, unlocked: { mutations: meta.openMutations() } } : cfg);
  tiers = []; dare.value = d; adSeen = false; settled = null;
  void platform.storage.remove(TIERS); void platform.storage.remove(ADS);
  void (d ? platform.storage.set(DARE, JSON.stringify(d)) : platform.storage.remove(DARE));
  platform.track('run_start', { mode: cfg.mode, grime: cfg.grime, companion: cfg.companion });
  enter(state);
  meta.saveRun(state);
  if (events.length) await playback(events, state);
}
export async function resumeRun() {
  const s = savedRun.value;
  if (!s) return;
  settled = null;
  try {
    // The app may have died between the two writes, so never trust more pops than the run knows about.
    tiers = (JSON.parse((await platform.storage.get(TIERS)) ?? '[]') as number[]).slice(0, s.stage.popsUsed);
    dare.value = JSON.parse((await platform.storage.get(DARE)) ?? 'null');
    adSeen = (await platform.storage.get(ADS)) === '1';
  } catch { tiers = []; }
  if (s.phase.t === 'over') { settle(s); showResult(); return; }
  enter(s);
}
function enter(s: RunState) {
  batch(() => { run.value = s; hud.value = hudOf(s); phase.value = s.phase; world.value = s.stage.world; summary.value = null; targeting.value = false; busy.value = false; });
  music(s);
  go('play');
  if (board) attachBoard(board);
}
export function abandonRun() { settled = null; meta.saveRun(null); savedRun.value = null; run.value = null; world.value = 0; }
/** Leave to home; the run stays saved. A run that has just ended has nothing left to save, so it shows its result instead. */
export function parkRun() { if (settled) { showResult(); return; } savedRun.value = run.value; world.value = 0; audio.music('home'); go('home'); }

export function onBoardEvent(ev: GameEvent) {
  audio.event(ev);
  const h = hud.value;
  lastEvent.value = ev;
  if (!h) return;
  const up = (p: Partial<Hud>) => { hud.value = { ...h, ...p }; };
  switch (ev.e) {
    case 'place': up({ plays: ev.plays }); platform.haptic('medium'); break;
    case 'score': up({ score: ev.total, hurt: h.hurt + 1 }); break;
    case 'blow': up({ score: ev.total, hurt: h.hurt + 1 }); platform.haptic('heavy'); break;
    case 'pop': up({ score: ev.total, hurt: h.hurt + 1 }); platform.haptic(ev.tier >= 3 ? 'heavy' : 'medium'); break;
    case 'crumbs': up({ crumbs: ev.total }); break;
    case 'charge': up({ charge: ev.charge, need: ev.need, ready: ev.ready }); if (ev.ready && !h.ready) platform.haptic('success'); break;
    case 'counts': up({ plays: ev.plays, pops: ev.pops, tosses: ev.tosses }); break;
    case 'bonus': up({ bonus: ev.goal }); if (ev.goal.done && !h.bonus?.done) toast('Bonus goal done!', 'gift'); break;
    case 'cleanerIntent': up({ intent: ev.intent }); break;
    case 'slick': up({ slick: ev.slick }); platform.haptic('success'); break;
    case 'cleared': platform.haptic('success'); break;
    case 'failed': platform.haptic('warning'); break;
  }
  const s = hud.value!;
  audio.intensity(s.target ? Math.min(1, s.score / s.target) : Math.min(1, s.score / 4000));
}

function playback(events: GameEvent[], after: RunState) {
  queue = queue.then(async () => {
    busy.value = true;
    board?.setInputEnabled(false);
    board?.setSpeed(meta.profile.value.settings.fast ? 2 : 1);
    if (board) await board.play(events, after); else events.forEach(onBoardEvent);
    if (run.value !== after) return; // a newer action superseded this one
    batch(() => { hud.value = { ...hudOf(after), hurt: hud.value?.hurt ?? 0 }; busy.value = false; phase.value = after.phase; });
    if (after.phase.t === 'stage' && after.stage.status === 'playing') {
      if (world.value !== after.stage.world) { world.value = after.stage.world; board?.setTheme(themeOf(after), skinOf()); }
      board?.setInputEnabled(true);
    }
    if (route.value === 'play') music(after);
    if (after.phase.t === 'over') showResult();
  }).catch((err) => { console.error(err); busy.value = false; board?.sync(after); board?.setInputEnabled(true); phase.value = after.phase; if (after.phase.t === 'over') showResult(); });
  return queue;
}

/** Fast-forward the current animation (tap during playback). */
export function hurry() { if (busy.value) board?.setSpeed(4); }

export async function act(a: Action): Promise<string | null> {
  const s = run.value;
  if (!s) return 'no run';
  const r = engine.apply(s, a);
  if (r.error) { audio.ui('deny'); board?.sync(s); return r.error; }
  // busy at once: coaches and prompts must not judge the new state before the player has seen it happen
  batch(() => { run.value = r.state; busy.value = true; targeting.value = false; });
  const popped = r.events.flatMap((ev) => (ev.e === 'pop' ? [ev.tier] : []));
  if (popped.length) { tiers.push(...popped); void platform.storage.set(TIERS, JSON.stringify(tiers)); }
  if (r.state.phase.t === 'over') settle(r.state);
  else { meta.saveRun(r.state); if (route.value !== 'play') savedRun.value = r.state; }
  board?.setTargeting(null);
  const stageChanged = s.phase.t !== 'stage' && r.state.phase.t === 'stage';
  if (stageChanged) {
    batch(() => { world.value = r.state.stage.world; hud.value = hudOf(r.state); phase.value = r.state.phase; });
    board?.setTheme(themeOf(r.state), skinOf());
    board?.sync(r.state);
  }
  await playback(r.events, r.state);
  return null;
}

/** Why a ready ability has nothing to work on, or null when it can go ahead. */
export function noTarget(s: RunState): string | null {
  const mode = engine.companions[s.ability.companion].target;
  if (mode === 'none') return null;
  const t = engine.legalTargets(s);
  if (t.cells.length || t.pips.length || t.hand.length) return null;
  const down = s.stage.board.filter(Boolean).length;
  return !down ? 'Put a tile down first' : mode === 'twoCells' && down < 2 ? 'Put two tiles down first' : 'Nothing here to use that on';
}
export function startAbility() {
  const s = run.value;
  if (!s?.ability.ready || busy.value) return;
  if (targeting.value) { targeting.value = false; board?.setTargeting(null); return; }
  const why = noTarget(s);
  if (why) { refuse(why); return; }
  const def = engine.companions[s.ability.companion];
  if (def.target === 'none') { void act({ t: 'ability', target: {} }).then((e) => e && refuse(e)); return; }
  targeting.value = true;
  board?.setTargeting({ mode: def.target, ...engine.legalTargets(s) });
}
/** Says no out loud, once at a time. */
export function refuse(why: string) {
  audio.ui('deny'); platform.haptic('warning');
  if (!toasts.value.some((t) => t.text === why)) toast(why);
}
export const useAbility = (target: AbilityTarget) => act({ t: 'ability', target });

/** Pays the finished game and puts it on disk before any animation, so closing the app during the last splash loses nothing. */
function settle(s: RunState) {
  const daily = s.mode === 'daily' ? meta.finishDaily(s, tiers) : null;
  const sum = meta.finishRun(s);
  meta.saveRun(null);
  void meta.flush();
  savedRun.value = null;
  settled = { run: s, sum, daily, dare: dare.value };
  platform.track('run_end', { mode: s.mode, won: s.phase.t === 'over' && s.phase.won, stage: s.stage.index, score: s.stats.score });
}
function showResult() {
  if (!settled) return;
  summary.value = settled; settled = null;
  go('result');
}
export async function revive() {
  if (!(await platform.ads.showRewarded('revive'))) return false;
  noteAd();
  await act({ t: 'revive' });
  void meta.flush();
  return true;
}
