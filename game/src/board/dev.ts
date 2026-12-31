/** Dev harness: real engine, hand-made boards, scripted scenarios on window.H. Not part of the app bundle. */
import '@fontsource/bagel-fat-one/400.css';
import type { Action, CleanerId, CleanerIntent, GameEvent, Pip, RunState, StageState, Tile, TileKind } from '../contract/types';
import { SKINS, WORLDS } from '../contract/theme';
import { engine } from '../engine';
import { Board } from './board';
import { wrapBoard } from './index';

const q = new URLSearchParams(location.search);
/** ?step: frames only advance through H.tick, so screenshots are deterministic */
let clock = 1000;
const waiting: FrameRequestCallback[] = [];
if (q.has('step')) window.requestAnimationFrame = (cb) => waiting.push(cb);
async function tick(ms: number) { for (const end = clock + ms; clock < end;) { clock += 16; waiting.splice(0).forEach((cb) => cb(clock)); await Promise.resolve(); await new Promise<void>((r) => setTimeout(r, 0)); } }
const hud = document.getElementById('hud')!;
let state: RunState = engine.newRun({ mode: 'run', seed: q.get('seed') ?? 'demo', companion: 'blip', companionLevel: 1, grime: 0 }).state;
const log: string[] = [];
const cues: string[] = [];
let auto = true;

const board = new Board(document.getElementById('host')!, {
  reducedMotion: q.has('calm'),
  onPlace: (hand, cell) => { log.push(`place ${hand} ${cell.cx},${cell.cy}`); if (auto) void act({ t: 'place', hand, cell }); },
  onRotate: (hand) => { log.push(`rotate ${hand}`); if (auto) void act({ t: 'rotate', hand }); },
  onPop: (at) => { log.push(`pop ${at.gx},${at.gy}`); if (auto) void act({ t: 'pop', at }); },
  onTarget: (t) => { log.push(`target ${JSON.stringify(t)}`); api.setTargeting(null); },
  onInspect: (t) => { log.push(`inspect ${t.kind}`); },
  previewPlace: (hand, cell) => engine.previewPlace(state, hand, cell),
  previewPop: (at) => engine.previewPop(state, at),
  onEvent: (e) => { log.push(e.e); },
  onCue: (c) => { cues.push(c.c); },
}, q.has('flat'));
const api = wrapBoard(board);

async function act(a: Action) {
  const r = engine.apply(state, a);
  if (r.error) { log.push(`error ${r.error}`); api.sync(state); return; }
  state = r.state;
  await api.play(r.events, r.state);
}
let uid = 90000;
/** nine chars: . empty, o goo, * zing, x fizz, X lit fizz, c crumb */
function tile(s: string, kind: TileKind = 'plain', dirs: number[] = [], duck = false): Tile {
  const c = [...s];
  return { uid: uid++, pips: c.map((k) => ({ '.': 0, o: 1, '*': 2, x: 3, X: 3, c: 4 })[k] as Pip), lit: c.flatMap((k, i) => (k === 'X' ? [i] : [])), kind, dirs: dirs as Tile['dirs'], ...(duck ? { duck } : {}) };
}
/** cells: "cx,cy" → tile */
function setup(cells: Record<string, Tile>, extra: Partial<StageState> = {}) {
  const s = structuredClone(state);
  s.phase = { t: 'stage' };
  s.stage.board = Array(25).fill(null); s.stage.foam = Array(25).fill(0);
  Object.assign(s.stage, { target: 1e9, plays: 50, pops: 9, status: 'playing', cleaner: null, bonus: null }, extra);
  for (const [k, t] of Object.entries(cells)) { const [x, y] = k.split(',').map(Number); s.stage.board[y * 5 + x] = t; }
  state = s; api.sync(s);
}
const cleaner = (id: CleanerId, intent: Partial<CleanerIntent>, inPlays = 1) => ({ id, mini: false, frozen: 0, intent: { power: id, inPlays, ...intent } });
const H = {
  tick, board, api, act, tile, setup, cleaner, engine, log, cues, WORLDS, SKINS,
  get state() { return state; }, set state(s: RunState) { state = s; },
  manual(on: boolean) { auto = !on; },
  theme(w: number, s = 0) { api.setTheme(WORLDS[w], SKINS[s]); document.body.style.background = WORLDS[w].bg; },
  play(events: GameEvent[], after = state) { return api.play(events, after); },
  fuzz(n: number, seed: number) { return fuzz(n, seed); },
  perf() { return { cost: board.cost, gl: board.goo.accelerated, ...board.sim.stats() }; },
};
declare global { interface Window { H: typeof H } }
window.H = H;

/** random legal play through whole runs; reports how often the mirror drifted from the engine */
async function fuzz(n: number, seed: number) {
  let r = seed;
  const rnd = (k: number) => { r = (r * 1103515245 + 12345) & 0x7fffffff; return (r >> 8) % k; };
  api.setSpeed(60);
  let done = 0, fails = 0;
  const kinds = new Set<string>();
  while (done < n) {
    const p = state.phase, st = state.stage;
    let a: Action | null = null;
    if (p.t === 'stage' && st.status === 'playing') {
      if (!st.cleaner && rnd(6) === 0) { // most of play is before the first boss: bring the cleaners, foam and special tiles in early
        const id = (['squeegee', 'sponge', 'spritz', 'tumbles', 'feather', 'hoover', 'plunger'] as const)[rnd(7)], c = () => ({ cx: rnd(5), cy: rnd(5) }), s = structuredClone(state);
        const line = rnd(2) ? { row: rnd(5), dir: (rnd(2) ? 1 : 3) as 1 | 3 } : { col: rnd(5), dir: (rnd(2) ? 0 : 2) as 0 | 2 };
        s.stage.cleaner = cleaner(id, id === 'squeegee' ? line : id === 'plunger' ? { dir: rnd(4) as 0 } : id === 'hoover' ? { handUid: s.stage.hand[rnd(s.stage.hand.length)]?.uid } : id === 'sponge' ? { pips: [0, 1, 2, 3].map(() => ({ gx: rnd(15), gy: rnd(15) })) } : { cells: [c(), c()] }, 1 + rnd(2));
        s.stage.target = 1e6; s.stage.plays += 12; s.stage.pops += 3;
        s.stage.hand = s.stage.hand.map((t) => (rnd(2) ? { ...t, kind: (['spinR', 'spinL', 'shove', 'slurp', 'spill', 'spark'] as TileKind[])[rnd(6)], dirs: [0, 1, 2, 3].filter(() => rnd(3) > 0) as Tile['dirs'] } : t));
        state = s; api.sync(s); continue;
      }
      const free = st.board.flatMap((t, i) => (t ? [] : [i])), goo = engine.groups(state), roll = rnd(10), T = engine.legalTargets(state);
      if (state.ability.ready) {
        const m = engine.companions[state.ability.companion].target, c = T.cells, k = (x: number) => rnd(Math.max(1, x));
        a = { t: 'ability', target: m === 'hand' ? { handIndex: T.hand[k(T.hand.length)] } : m === 'emptyPip' || m === 'gooPip' ? { pip: T.pips[k(T.pips.length)] } : m === 'twoCells' ? { cell: c[0], cell2: c[1] } : m === 'cellDir' ? { cell: c[k(c.length)], dir: rnd(4) as 0 } : { cell: c[k(c.length)] } };
      } else if (roll < 2 && st.hand.length) a = { t: 'rotate', hand: rnd(st.hand.length) };
      else if (roll === 3 && goo.length && (st.pops || st.freePop)) { const g = goo[rnd(goo.length)].pips[0]; a = { t: 'pop', at: { gx: g.gx, gy: g.gy } }; }
      else if (roll === 4 && st.tosses && st.plays) a = { t: 'toss' };
      else if (free.length && st.plays && st.hand.length) { const c = free[rnd(free.length)]; a = { t: 'place', hand: rnd(st.hand.length), cell: { cx: c % 5, cy: (c / 5) | 0 } }; }
      else if (goo.length && st.pops) { const g = goo[0].pips[0]; a = { t: 'pop', at: { gx: g.gx, gy: g.gy } }; }
      else a = { t: 'giveUp' };
    } else if (p.t === 'draft') a = { t: 'draftPick', index: 0 };
    else if (p.t === 'mutation') a = { t: 'mutationPick', index: rnd(p.options.length) };
    else if (p.t === 'doors') a = { t: 'door', index: rnd(p.doors.length) };
    else if (p.t === 'shop') a = { t: 'shopLeave' };
    else if (p.t === 'lab') a = { t: 'labSkip' };
    else if (p.t === 'event') a = { t: 'eventLeave' };
    else if (p.t === 'won') a = { t: 'endless' };
    if (!a || p.t === 'over') { const ids = Object.keys(engine.companions); state = engine.newRun({ mode: 'run', seed: `f${seed}-${done}`, companion: ids[rnd(ids.length)] as 'blip', companionLevel: 5, grime: 0 }).state; const M = Object.keys(engine.mutations) as (keyof typeof engine.mutations)[]; state.mutations = [0, 1, 2, 3].map(() => M[rnd(M.length)]).filter((m, i, l) => l.indexOf(m) === i).map((id) => ({ id, n: 1 })); api.sync(state); done++; continue; }
    const res = engine.apply(state, a);
    if (res.error) { fails++; if (p.t === 'event') { const o = p.event.options.find((x) => !x.disabled)!; const r2 = engine.apply(state, { t: 'eventChoose', id: o.id }); if (!r2.error) { state = r2.state; continue; } } if (fails > 200) break; continue; }
    // easy targets so that runs get far
    state = res.state;
    res.events.forEach((e) => kinds.add(e.e));
    if (state.phase.t === 'stage' || res.events.some((e) => e.e === 'cleared')) await api.play(res.events, state);
    done++;
  }
  api.setSpeed(1);
  return { done, fails, resyncs: board.player.resyncs, kinds: [...kinds], stage: state.stage.index };
}

const plain = () => tile(['.o.ooo.o.', 'oo.oo....', '...ooo...', 'ooo......', '.o..o..oo', 'o.o.o.o.o', '*..oo..o.', '.x.ooo...', 'ooooooooo'][Math.floor(Math.random() * 9)]);
const demos: Record<string, () => void> = {
  new: () => { state = engine.newRun({ mode: 'run', seed: String(Math.random()), companion: 'blip', companionLevel: 1, grime: 0 }).state; api.sync(state); },
  mix: () => { const c: Record<string, Tile> = {}; for (let i = 0; i < 25; i++) if (Math.random() < 0.62) c[`${i % 5},${(i / 5) | 0}`] = plain(); setup(c); },
  huge: () => { const c: Record<string, Tile> = {}; for (let i = 0; i < 9; i++) c[`${1 + (i % 3)},${1 + ((i / 3) | 0)}`] = tile(i === 4 ? 'oooo*oooo' : i % 2 ? '.ooooooo.' : 'ooo*ooooo'); setup(c); },
  world: () => { H.theme((WORLDS.indexOf(board.theme) + 1) % 5, SKINS.indexOf(board.skin)); },
  skin: () => { H.theme(WORLDS.indexOf(board.theme), (SKINS.indexOf(board.skin) + 1) % SKINS.length); },
};
for (const [name, fn] of Object.entries(demos)) { const b = document.createElement('button'); b.textContent = name; b.onclick = fn; document.getElementById('bar')!.append(b); }
if (q.has('w')) H.theme(Number(q.get('w')), Number(q.get('s') ?? 0));
api.sync(state);
setInterval(() => { const s = state.stage; hud.textContent = `score ${s.score}  plays ${s.plays}  pops ${s.pops}\n${JSON.stringify(H.perf())}`; }, 400);
await document.fonts.load('24px "Bagel Fat One"');
document.documentElement.dataset.ready = '1';
