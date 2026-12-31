/** Fully synthesised sound. Without WebAudio every call is a harmless no-op. */
import type { AudioApi } from '../contract/api';
import { clamp } from './notes';
import type { Music } from './music';
import { OUT_GAIN } from './level';
import type { Rig } from './rig';
import type { Sfx } from './sfx';
import type { Track } from './songs';

const TICK_MS = 60;
/** iOS resumes asynchronously: sounds asked for right after unlock may still be booked on the frozen clock. */
const RESUME_GRACE_MS = 700;

interface Engine { ctx: AudioContext; rig: Rig; music: Music; sfx: Sfx }
type Core = typeof import('./core');
let core: Core | null = null;
let loading: Promise<Core> | null = null;
/** Nothing can sound before the first touch, so the songs and effects stay out of the way of the first paint. */
const load = () => (loading ??= import('./core').then((m) => (core = m)).catch((err) => { loading = null; throw err; }));

export function createAudio(): AudioApi {
  /** Opened by the first touch; `eng` follows as soon as the core has loaded. */
  let ctx0: AudioContext | null = null;
  let eng: Engine | null = null;
  let failed = false;
  /** App in the background, ad on screen: calls nest, and sound returns when the last one lets go. */
  let holds = 0;
  let resumedAt = -Infinity;
  let sleep: ReturnType<typeof setTimeout> | undefined;
  let timer: ReturnType<typeof setInterval> | undefined;
  let want: { track: Track | null; world: number } = { track: null, world: 0 };
  let vol = { music: 1, sfx: 1 };
  let level = 0;
  const muted = () => vol.music <= 0 && vol.sfx <= 0;
  const quiet = () => holds > 0 || muted();

  const applyVolumes = () => {
    if (!eng) return;
    const { rig, ctx } = eng;
    for (const g of rig.musicVol) g.gain.setTargetAtTime(vol.music ** 1.6, ctx.currentTime, 0.03);
    for (const g of rig.sfxVol) g.gain.setTargetAtTime(vol.sfx ** 1.6, ctx.currentTime, 0.03);
  };

  const tick = () => {
    if (eng && eng.ctx.state === 'running') eng.music.tick(eng.ctx.currentTime, vol.music > 0);
  };

  const resume = () => {
    if (!ctx0 || quiet() || ctx0.state === 'running') return;
    resumedAt = performance.now();
    ctx0.resume().catch(() => undefined);
  };
  /** Runs or freezes the whole engine. A muted or covered game must not keep the audio hardware awake. */
  let running = true;
  const settle = () => {
    const on = !quiet();
    if (on === running) return;
    running = on;
    clearTimeout(sleep);
    clearInterval(timer);
    if (!ctx0) return;
    if (!on) {
      if (eng) {
        eng.rig.out.gain.cancelScheduledValues(ctx0.currentTime);
        eng.rig.out.gain.setTargetAtTime(0, ctx0.currentTime, 0.015);
      }
      sleep = setTimeout(() => { ctx0!.suspend().catch(() => undefined); }, 80);
      return;
    }
    resume();
    if (!eng) return;
    eng.rig.out.gain.cancelScheduledValues(ctx0.currentTime);
    eng.rig.out.gain.setTargetAtTime(OUT_GAIN, ctx0.currentTime, 0.04);
    timer = setInterval(tick, TICK_MS);
  };

  const open = () => {
    const AC = globalThis.AudioContext ?? (globalThis as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC || failed || ctx0) return;
    try {
      // Play nicely with the player's own music and the mute switch where the browser lets us say so.
      const session = (navigator as { audioSession?: { type: string } }).audioSession;
      if (session) session.type = 'ambient';
      ctx0 = new AC({ latencyHint: 'interactive' });
    } catch {
      failed = true;
      return;
    }
    running = !quiet();
    if (!running) ctx0.suspend().catch(() => undefined);
    // Calls, alarms and Siri leave iOS contexts 'interrupted': try at once, then again on the next touch.
    ctx0.addEventListener('statechange', () => { if ((ctx0!.state as string) !== 'closed') resume(); });
    for (const type of ['pointerup', 'touchend', 'keydown']) addEventListener(type, resume, { capture: true, passive: true });
  };
  const build = () => {
    if (eng || !ctx0 || !core || failed) return;
    try {
      const rig = core.createRig(ctx0);
      const music = new core.Music(rig);
      eng = { ctx: ctx0, rig, music, sfx: new core.Sfx(rig, () => music.key) };
    } catch {
      failed = true;
      return;
    }
    applyVolumes();
    eng.music.intensity(level, 0);
    if (want.track) eng.music.play(want.track, want.world, eng.ctx.currentTime);
    if (running) timer = setInterval(tick, TICK_MS); else eng.rig.out.gain.value = 0;
  };

  /** Clock time for a sound right now, or null when it could not be heard. */
  const now = (): number | null => {
    if (!eng || holds > 0 || vol.sfx <= 0) return null;
    if (eng.ctx.state !== 'running' && performance.now() - resumedAt > RESUME_GRACE_MS) return null;
    return eng.ctx.currentTime + 0.002;
  };

  return {
    unlock() {
      if (muted()) return;
      open();
      if (!ctx0) return;
      if (core) build(); else void load().then(build, () => undefined);
      if (ctx0.state !== 'running') {
        // Older iOS only opens up once a source has started inside the gesture.
        const s = ctx0.createBufferSource();
        s.buffer = ctx0.createBuffer(1, 1, ctx0.sampleRate);
        s.connect(ctx0.destination);
        s.start();
      }
      resume();
    },
    event(ev) {
      const t = now();
      if (t !== null) eng!.sfx.event(ev, t);
    },
    cue(cue) {
      const t = now();
      if (t !== null) eng!.sfx.cue(cue, t);
    },
    ui(s) {
      const t = now();
      if (t !== null) eng!.sfx.ui(s, t);
    },
    music(track, world = 0) {
      want = { track, world };
      if (!eng) return;
      eng.music.play(track, world, eng.ctx.currentTime);
      tick();
    },
    intensity(x) {
      level = clamp(Number.isFinite(x) ? x : 0, 0, 1);
      eng?.music.intensity(level, eng.ctx.currentTime);
    },
    setVolumes(v) {
      vol = { music: clamp(v.music, 0, 1), sfx: clamp(v.sfx, 0, 1) };
      applyVolumes();
      settle();
    },
    suspend(on) {
      holds = Math.max(0, holds + (on ? 1 : -1));
      settle();
    },
  };
}

export const audio: AudioApi = createAudio();
if (typeof window !== 'undefined') {
  const idle = (window as { requestIdleCallback?: (f: () => void, o: { timeout: number }) => void }).requestIdleCallback ?? ((f: () => void) => setTimeout(f, 300));
  idle(() => void load().catch(() => undefined), { timeout: 4000 });
}
