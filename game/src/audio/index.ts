/** Fully synthesised sound. Without WebAudio every call is a harmless no-op. */
import type { AudioApi } from '../contract/api';
import { clamp } from './notes';
import { Music } from './music';
import { createRig, OUT_GAIN } from './rig';
import type { Rig } from './rig';
import { Sfx } from './sfx';
import type { Track } from './songs';

const TICK_MS = 60;
/** iOS resumes asynchronously: sounds asked for right after unlock may still be booked on the frozen clock. */
const RESUME_GRACE_MS = 700;

interface Engine { ctx: AudioContext; rig: Rig; music: Music; sfx: Sfx }

export function createAudio(): AudioApi {
  let eng: Engine | null = null;
  let failed = false;
  let hidden = false;
  let resumedAt = -Infinity;
  let sleep: ReturnType<typeof setTimeout> | undefined;
  let timer: ReturnType<typeof setInterval> | undefined;
  let want: { track: Track | null; world: number } = { track: null, world: 0 };
  let vol = { music: 1, sfx: 1 };
  let level = 0;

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
    if (!eng || hidden || eng.ctx.state === 'running') return;
    resumedAt = performance.now();
    eng.ctx.resume().catch(() => undefined);
  };

  const boot = () => {
    const AC = globalThis.AudioContext ?? (globalThis as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC || failed) return;
    try {
      // Play nicely with the player's own music and the mute switch where the browser lets us say so.
      const session = (navigator as { audioSession?: { type: string } }).audioSession;
      if (session) session.type = 'ambient';
      const ctx = new AC({ latencyHint: 'interactive' });
      const rig = createRig(ctx);
      const music = new Music(rig);
      eng = { ctx, rig, music, sfx: new Sfx(rig, () => music.key) };
    } catch {
      failed = true;
      return;
    }
    // Calls, alarms and Siri leave iOS contexts 'interrupted': try at once, then again on the next touch.
    eng.ctx.addEventListener('statechange', () => { if ((eng!.ctx.state as string) !== 'closed') resume(); });
    for (const type of ['pointerup', 'touchend', 'keydown']) addEventListener(type, resume, { capture: true, passive: true });
    applyVolumes();
    eng.music.intensity(level, 0);
    if (want.track) eng.music.play(want.track, want.world, eng.ctx.currentTime);
    timer = setInterval(tick, TICK_MS);
  };

  /** Clock time for a sound right now, or null when it could not be heard. */
  const now = (): number | null => {
    if (!eng || hidden || vol.sfx <= 0) return null;
    if (eng.ctx.state !== 'running' && performance.now() - resumedAt > RESUME_GRACE_MS) return null;
    return eng.ctx.currentTime + 0.002;
  };

  return {
    unlock() {
      if (!eng) boot();
      if (!eng) return;
      if (eng.ctx.state !== 'running') {
        // Older iOS only opens up once a source has started inside the gesture.
        const s = eng.ctx.createBufferSource();
        s.buffer = eng.ctx.createBuffer(1, 1, eng.ctx.sampleRate);
        s.connect(eng.ctx.destination);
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
    },
    suspend(on) {
      if (on === hidden) return;
      hidden = on;
      clearTimeout(sleep);
      if (!eng) return;
      const { ctx, rig } = eng;
      clearInterval(timer);
      rig.out.gain.cancelScheduledValues(ctx.currentTime);
      if (on) {
        rig.out.gain.setTargetAtTime(0, ctx.currentTime, 0.015);
        sleep = setTimeout(() => { ctx.suspend().catch(() => undefined); }, 80);
      } else {
        resume();
        rig.out.gain.setTargetAtTime(OUT_GAIN, ctx.currentTime, 0.04);
        timer = setInterval(tick, TICK_MS);
      }
    },
  };
}

export const audio: AudioApi = createAudio();
