/**
 * The toys in the tank. Every Oozling is a floating soft ball: springs for squash, circles for bumping,
 * and one transform per frame written straight to the DOM. Breathing is part of that transform and a blink is
 * two repaints, so an idle toy never redraws its drawing. Calm water runs at 30 fps and falls asleep after a
 * while; any touch wakes it. The loop also stops when the page is hidden, when a sheet covers the tank, and
 * (with reduced motion) whenever nobody is touching anything.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { CompanionId } from '../../contract/types';
import { Oozling } from '../../art';
import { audio } from '../../audio';
import { platform } from '../../platform';
import { sheet } from '../store';
import { reduced } from '../run/bits';
import { companion } from './shared';

interface Body {
  id: CompanionId; r: number; x: number; y: number; vx: number; vy: number;
  /** squash along the body's own height; 0 = round */ s: number; sv: number;
  a: number; av: number; ph: number; hx: number; hy: number;
}
type Mood = 'idle' | 'happy' | 'sleepy' | 'ready' | 'sad';
const K = 355, C = 13; // 3 Hz, damping .35
/** seconds without a touch */
const NOD_OFF = 14, SLEEP = 20;
const QUIPS = ['Again.', 'Careful, I stain.', 'That tickles.', 'I felt that.', 'Boop yourself.', 'Do the other side.', 'Rude. Again.', 'I am mostly water.', 'Weee.', 'Mind the eyes.'];

export function Toys({ ids, lead, drips, class: c = '' }: { ids: CompanionId[]; lead: CompanionId; /** let globs fall */ drips: boolean; class?: string }) {
  const box = useRef<HTMLDivElement>(null), bodies = useRef<Body[]>([]), wake = useRef<() => void>(() => {});
  const [size, setSize] = useState<[number, number]>([0, 0]);
  const [moods, setMoods] = useState<Partial<Record<CompanionId, Mood>>>({});
  const [quip, setQuip] = useState<{ id: CompanionId; text: string } | null>(null);
  const quipEl = useRef<HTMLDivElement>(null), dripOn = useRef(drips);
  dripOn.current = drips;
  const [w, h] = size;
  // The one you take along is the biggest. Everybody else shares what room is left.
  const base = Math.min(w * .6, h * .62, 230), rest = ids.length < 3 ? base * .78 : Math.min(base * .74, Math.sqrt((w * h * .82) / ids.length));
  const dia = (id: CompanionId) => (id === lead ? Math.max(rest * 1.12, Math.min(base, rest * 1.5)) : rest);

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setSize([Math.round(e.contentRect.width), Math.round(e.contentRect.height)]));
    ro.observe(box.current!);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!w || !h) return;
    const el = box.current!, still = reduced();
    const old = new Map(bodies.current.map((b) => [b.id, b]));
    const order = [lead, ...ids.filter((i) => i !== lead)];
    const list = bodies.current = order.map((id, i) => {
      // Golden-angle spiral spreads any number of homes evenly round the lead.
      const r = dia(id) * .42, t = i * 2.4, d = i ? Math.sqrt(i / order.length) : 0;
      const hx = w / 2 + Math.cos(t) * d * w * .46, hy = h * .56 + Math.sin(t) * d * h * .44;
      const o = old.get(id);
      return o ? { ...o, r, hx, hy } : { id, r, hx, hy, x: hx, y: still ? hy : hy - 40 - i * 24, vx: 0, vy: 0, s: 0, sv: 0, a: 0, av: 0, ph: i * 1.7 };
    });
    const nodes = new Map(list.map((b) => [b.id, el.querySelector<HTMLElement>(`[data-toy="${b.id}"]`)!]));
    const finger = { on: false, x: 0, y: 0, until: 0 };
    let grab: { b: Body; id: number; dx: number; dy: number; t0: number; moved: number; path: { x: number; y: number; t: number }[] } | null = null;
    const tank = el.parentElement!, blinks = list.map((_, i) => 1.6 + i * 1.3);
    let raf = 0, nap: ReturnType<typeof setTimeout> | undefined, last = 0, time = 0, calm = 0, nextDrip = 2.5, quipT = 0, sleeper: CompanionId | null = null;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const later = (fn: () => void, ms: number) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };
    const feel = (id: CompanionId, m: Mood | null, ms = 0) => { setMoods((p) => ({ ...p, [id]: m ?? undefined })); if (ms) later(() => setMoods((p) => (p[id] === m ? { ...p, [id]: undefined } : p)), ms); };
    const hit = (b: Body, force: number) => { b.sv += Math.min(7, force * .012); };

    const step = (dt: number) => {
      time += dt; calm += dt;
      for (const b of list) {
        const held = grab?.b === b;
        if (held) {
          const tx = finger.x + grab!.dx, ty = finger.y + grab!.dy;
          b.vx += ((tx - b.x) * 420 - b.vx * 30) * dt; b.vy += ((ty - b.y) * 420 - b.vy * 30) * dt;
        } else {
          b.vx += ((b.hx - b.x) * 1.1 + Math.sin(time * .7 + b.ph) * 16) * dt;
          b.vy += ((b.hy - b.y) * 1.6 + Math.cos(time * .9 + b.ph * 1.3) * 20) * dt;
          if (finger.on || time < finger.until) { const dx = finger.x - b.x, dy = finger.y - b.y, d = Math.hypot(dx, dy) || 1; if (d > b.r * 1.5) { b.vx += (dx / d) * 40 * dt; b.vy += (dy / d) * 40 * dt; } }
          const f = Math.exp(-.95 * dt); b.vx *= f; b.vy *= f;
        }
        b.x += b.vx * dt; b.y += b.vy * dt;
        const m = b.r * .95, mx = b.r * 1.1;
        if (b.x < mx) { hit(b, Math.abs(b.vx)); b.x = mx; b.vx = Math.abs(b.vx) * .72; b.av += b.vy * .4; } else if (b.x > w - mx) { hit(b, Math.abs(b.vx)); b.x = w - mx; b.vx = -Math.abs(b.vx) * .72; b.av -= b.vy * .4; }
        if (b.y < m) { hit(b, Math.abs(b.vy)); b.y = m; b.vy = Math.abs(b.vy) * .72; } else if (b.y > h - m) { hit(b, Math.abs(b.vy)); b.y = h - m; b.vy = -Math.abs(b.vy) * .72; }
        b.sv += (-K * b.s - C * b.sv) * dt; b.s += b.sv * dt;
        if (Math.abs(b.s) > .24) { b.s = Math.sign(b.s) * .24; b.sv = 0; }
        // Lean into the movement, and towards a finger in the glass.
        const look = finger.on && !held ? Math.max(-1, Math.min(1, (finger.x - b.x) / w)) * 9 : 0;
        const lean = Math.max(-26, Math.min(26, b.vx * .045)) + look + Math.sin(time * 1.1 + b.ph) * 2.5;
        b.av += ((lean - b.a) * 90 - b.av * 11) * dt; b.a += b.av * dt;
      }
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || .01, gap = a.r + b.r - d;
        if (gap <= 0) continue;
        const nx = dx / d, ny = dy / d, ha = grab?.b === a, hb = grab?.b === b;
        // Soft contact: overlap turns into a push, so a crowd squeezes instead of jittering.
        const p = gap * 46 * dt * 10;
        if (!ha) { a.vx -= nx * p; a.vy -= ny * p; } if (!hb) { b.vx += nx * p; b.vy += ny * p; }
        const v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (v < -90) { hit(a, -v); hit(b, -v); if (v < -420) { audio.cue({ c: 'poke', size: 6 }); platform.haptic('tick'); } }
      }
      if (dripOn.current && time > nextDrip) { nextDrip = time + 3 + ((time * 7.3) % 3.4); drip(list[Math.floor(time * 3.1) % list.length]); }
      blinks.forEach((at, i) => {
        if (still || time < at) return;
        const n = nodes.get(list[i].id);
        blinks[i] = time + 3 + ((time * 5.7 + i) % 3.5);
        n?.classList.add('blink'); later(() => n?.classList.remove('blink'), 120);
      });
      if (calm > NOD_OFF && !sleeper) { sleeper = list[Math.floor(time) % list.length].id; feel(sleeper, 'sleepy'); }
    };
    const paint = () => {
      for (const b of list) {
        const n = nodes.get(b.id); if (!n) continue;
        const sp = Math.min(.12, Math.hypot(b.vx, b.vy) / 6000), q = b.s - sp + (still ? 0 : Math.sin(time * 2.3 + b.ph) * .016);
        n.style.transform = `translate3d(${b.x.toFixed(1)}px,${b.y.toFixed(1)}px,0) rotate(${b.a.toFixed(2)}deg) scale(${(1 + q * .8).toFixed(4)},${(1 - q).toFixed(4)})`;
      }
      const q = quipEl.current; if (q) { const b = list.find((o) => o.id === q.dataset.of); if (b) { const half = q.offsetWidth / 2 + 4; q.style.transform = `translate3d(${Math.max(half, Math.min(w - half, b.x)).toFixed(1)}px,${Math.max(44, b.y - b.r * 1.02).toFixed(1)}px,0)`; } }
    };
    const frame = (t: number) => {
      raf = 0;
      const dt = Math.min(.05, last ? (t - last) / 1000 : 1 / 60); last = t;
      const n = Math.max(1, Math.ceil(dt / (1 / 90)));
      for (let i = 0; i < n; i++) step(dt / n);
      paint();
      if (document.hidden || sheet.peek() || (still && !grab && time >= finger.until)) return;
      const quiet = !finger.on && time > 2.5 && time >= finger.until && list.every((b) => Math.hypot(b.vx, b.vy) < 90 && Math.abs(b.s) < .04);
      if (!quiet) raf = requestAnimationFrame(frame);
      else if (calm > SLEEP) tank.classList.add('still');
      else nap = setTimeout(() => { nap = undefined; raf = requestAnimationFrame(frame); }, 20);
    };
    const run = () => {
      if (raf || document.hidden || sheet.peek()) return;
      tank.classList.remove('still');
      if (nap) { clearTimeout(nap); nap = undefined; } else last = 0;
      raf = requestAnimationFrame(frame);
    };
    /** Any touch on Home, not only on a toy. */
    const stir = () => { calm = 0; if (sleeper) { feel(sleeper, null); sleeper = null; } run(); };
    wake.current = run;

    /** A glob lets go of the body and drops into the pool below. Cosmetic: the pool counts by the clock. */
    const drip = (b: Body) => {
      if (still) return;
      const d = document.createElement('i');
      d.className = 'h-drip'; el.append(d);
      const y0 = b.y + b.r * .8, t = (y: number, x: number, s: string) => `translate(${x}px,${y}px) scale(${s})`;
      d.animate([{ transform: t(y0 - 8, b.x, '.2') }, { transform: t(y0, b.x, '1,1.15'), offset: .32, easing: 'cubic-bezier(.6,0,1,.7)' }, { transform: t(h + 30, w / 2 + (b.x - w / 2) * .75, '.9,1.25') }], { duration: 1300 }).onfinish = () => d.remove();
      b.sv -= .6;
    };
    const at = (e: PointerEvent) => { const r = el.getBoundingClientRect(); finger.x = e.clientX - r.left; finger.y = e.clientY - r.top; };
    const poke = (b: Body) => {
      const dx = b.x - finger.x, dy = b.y - finger.y;
      b.vx += dx * 3.2; b.vy += dy * 3.2 - 120; b.sv += 6.5; b.av += dx * 2;
      audio.unlock(); audio.cue({ c: 'poke', size: Math.round(b.r / 3) }); platform.haptic('light');
      feel(b.id, 'happy', 1300);
      const n = ++quipT;
      setQuip({ id: b.id, text: QUIPS[Math.floor(Math.random() * QUIPS.length)] });
      later(() => { if (n === quipT) setQuip(null); }, 1500);
    };
    const down = (e: PointerEvent) => {
      if (grab) return;
      at(e); finger.on = true;
      const b = [...list].sort((p, q) => Math.hypot(p.x - finger.x, p.y - finger.y) / p.r - Math.hypot(q.x - finger.x, q.y - finger.y) / q.r)[0];
      if (b && Math.hypot(b.x - finger.x, b.y - finger.y) < Math.max(26, b.r * 1.12)) {
        grab = { b, id: e.pointerId, dx: b.x - finger.x, dy: b.y - finger.y, t0: e.timeStamp, moved: 0, path: [] };
        el.setPointerCapture(e.pointerId); b.sv += 2.2;
      }
      run();
    };
    const move = (e: PointerEvent) => {
      if (!finger.on || (grab && e.pointerId !== grab.id)) return;
      const px = finger.x, py = finger.y; at(e); calm = 0;
      if (grab) {
        const before = grab.moved; grab.moved += Math.hypot(finger.x - px, finger.y - py);
        if (before < 10 && grab.moved >= 10) { feel(grab.b.id, 'ready'); audio.cue({ c: 'pick' }); }
        grab.path.push({ x: finger.x, y: finger.y, t: e.timeStamp }); if (grab.path.length > 6) grab.path.shift();
      }
      run();
    };
    const up = (e: PointerEvent) => {
      if (grab && e.pointerId !== grab.id) return;
      finger.on = false; finger.until = time + 1.6;
      const g = grab; grab = null;
      if (g) {
        if (g.moved < 10) { if (e.type === 'pointerup') poke(g.b); }
        else {
          const a = g.path[0], z = g.path[g.path.length - 1], dt = Math.max(.016, (z.t - a.t) / 1000);
          const lim = (v: number) => Math.max(-2200, Math.min(2200, v));
          if (e.timeStamp - z.t < 90 && g.path.length > 1) { g.b.vx = lim((z.x - a.x) / dt); g.b.vy = lim((z.y - a.y) / dt); }
          const v = Math.hypot(g.b.vx, g.b.vy);
          feel(g.b.id, 'happy', 1200);
          if (v > 500) { audio.cue({ c: 'poke', size: Math.round(g.b.r / 4) }); platform.haptic('medium'); }
        }
      }
      run();
    };
    const vis = () => run();
    window.addEventListener('pointerdown', stir, true);
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    document.addEventListener('visibilitychange', vis);
    paint(); run();
    return () => {
      cancelAnimationFrame(raf); clearTimeout(nap); window.removeEventListener('pointerdown', stir, true); timers.forEach(clearTimeout); wake.current = () => {};
      el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
      document.removeEventListener('visibilitychange', vis);
    };
  }, [w, h, ids.join(), lead]);

  // Closing a sheet has to restart the loop it paused.
  useEffect(() => sheet.subscribe((s) => { if (!s) wake.current(); }), []);

  return (
    <div class={`h-toys ${c}`} ref={box}>
      {w > 0 && ids.map((id) => { const d = dia(id); return <div key={id} data-toy={id} class={`h-toy ${moods[id] && moods[id] !== 'sleepy' ? 'live' : ''}`} role="button" aria-label={`Poke ${companion(id).name}`}><span style={{ width: `${d}px`, height: `${d}px`, margin: `${-d / 2}px` }}><Oozling id={id} size={d} mood={moods[id] ?? 'idle'} /></span></div>; })}
      {quip && <div class="h-quip" ref={quipEl} data-of={quip.id} key={quip.id + quip.text}><span>{quip.text}</span></div>}
    </div>
  );
}
