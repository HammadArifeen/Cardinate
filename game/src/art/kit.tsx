/** Shared drawing kit for the Glaze style: goo body, eyes, mouths, colour helpers. */
import type { ComponentChildren } from 'preact';
import { useRef } from 'preact/hooks';
import { INK, WORLDS } from '../contract/theme';
import { ZING } from './glyphs';

export const PORCELAIN = '#F7F4EC';
export const PORCELAIN_BAND = '#CFC6D6';
export const PINK = '#FF3D8B';
export const PINK_DARK = '#C4125C';
export const PINK_LIGHT = '#FF9CC4';

let count = 0;
/** id prefix unique per component instance, for clipPaths */
export function useUid(): string {
  const ref = useRef('');
  if (!ref.current) ref.current = `oz${count++}-`;
  return ref.current;
}

export interface GooColors { goo: string; dark: string; light: string }

function mix(a: string, b: string, t: number): string {
  const p = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return '#' + [0, 1, 2].map((i) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * t).toString(16).padStart(2, '0')).join('');
}
/** goo triple from one hue; known world colours use their tuned partners */
export function gooFrom(color: string): GooColors {
  const w = WORLDS.find((o) => o.goo.toLowerCase() === color.toLowerCase());
  if (w) return { goo: w.goo, dark: w.gooDark, light: w.gooLight };
  if (!/^#[0-9a-f]{6}$/i.test(color)) return { goo: color, dark: `color-mix(in srgb, ${color} 62%, ${INK})`, light: `color-mix(in srgb, ${color} 45%, white)` };
  return { goo: color, dark: mix(color, INK, 0.38), light: mix(color, '#FFFFFF', 0.55) };
}

export const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ');

/** Glossy goo solid: flat fill, lighter top-left band, darker bottom-right band, dark rim, all clipped to the outline. */
export function Goo({ d, c, id, rim = 7, shift = 9, shade = true, children }: {
  d: string; c: GooColors; id: string; rim?: number; shift?: number; shade?: boolean; children?: ComponentChildren;
}) {
  const outside = `M-99-99H999V399H-99Z${d}`;
  return (
    <>
      <clipPath id={id}><path d={d} /></clipPath>
      <g clip-path={`url(#${id})`}>
        <path d={d} fill={c.goo} />
        {shade && <path d={outside} fill={c.dark} fill-rule="evenodd" opacity=".38" transform={`translate(${-shift * 0.7} ${-shift * 1.1})`} />}
        <path d={outside} fill={c.light} fill-rule="evenodd" transform={`translate(${shift} ${shift})`} />
        {children}
        <path d={d} fill="none" stroke={c.dark} stroke-width={rim * 2} stroke-linejoin="round" />
      </g>
    </>
  );
}

/** the two crisp highlight blobs */
export function Shine({ x, y, s = 1, a = -35 }: { x: number; y: number; s?: number; a?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${a}) scale(${s})`} class="oz-shine">
      <rect x="-13" y="-6" width="26" height="12" rx="6" fill="#FFFFFF" />
      <circle cx="23" cy="1.5" r="5" fill="#FFFFFF" />
    </g>
  );
}

export type Mood = 'idle' | 'happy' | 'sleepy' | 'ready' | 'sad' | 'wow';

/** White eye, ink pupil. `side` -1 left, 1 right: slants the sad lids. `lid` is the skin colour around it. */
export function Eye({ id, x, y, r, mood, lid, line, side = 0, look = [0, 0], delay = 0 }: {
  id: string; x: number; y: number; r: number; mood: Mood; lid: string; line: string; side?: -1 | 0 | 1; look?: [number, number]; delay?: number;
}) {
  const big = mood === 'ready' || mood === 'wow' ? 1.12 : 1;
  const R = r * big;
  const pr = R * (mood === 'wow' ? 0.42 : mood === 'ready' ? 0.68 : 0.6);
  const lx = mood === 'sad' ? 0 : look[0] * R * 0.3;
  const ly = mood === 'sad' ? R * 0.3 : mood === 'sleepy' ? R * 0.35 : look[1] * R * 0.3;
  return (
    <g transform={`translate(${x} ${y})`}>
      <clipPath id={id}><circle r={R} /></clipPath>
      <g class={mood === 'sleepy' ? undefined : 'oz-blink'} style={delay ? { animationDelay: `${delay}s` } : undefined}>
        <circle r={R} fill={mood === 'sleepy' ? lid : '#FFFFFF'} />
        <g clip-path={`url(#${id})`}>
          {mood === 'sleepy' && <rect x={-R} y={0} width={R * 2} height={R * 0.88} fill="#FFFFFF" />}
          <g transform={`translate(${lx} ${ly})`}>
            <circle r={pr} fill={INK} />
            {mood === 'ready'
              ? <path d={ZING} fill="#FFFFFF" transform={`translate(${-pr * 0.72} ${-pr * 0.72}) scale(${(pr * 1.44) / 100})`} />
              : <circle cx={-pr * 0.34} cy={-pr * 0.38} r={pr * 0.34} fill="#FFFFFF" />}
          </g>
          {mood === 'happy' && <ellipse cy={R * 1.42} rx={R * 1.5} ry={R} fill={lid} stroke={line} stroke-width={R * 0.16} />}
          {mood === 'sleepy' && <rect x={-R * 1.2} y={-R * 1.2} width={R * 2.4} height={R * 1.35} fill={lid} stroke={line} stroke-width={R * 0.22} />}
          {mood === 'sad' && <rect x={-R * 1.6} y={-R * 2} width={R * 3.2} height={R * 1.5} fill={lid} stroke={line} stroke-width={R * 0.2} transform={`rotate(${side * 24})`} />}
        </g>
      </g>
    </g>
  );
}

/** Mouth centred on x,y; w = overall width */
export function Mouth({ x, y, w, mood, tongue = '#FF7FA8', ink = INK }: { x: number; y: number; w: number; mood: Mood; tongue?: string; ink?: string }) {
  const h = w / 2;
  const line = { fill: 'none', stroke: ink, 'stroke-width': Math.max(5, w * 0.17), 'stroke-linecap': 'round' as const };
  let art;
  if (mood === 'happy' || mood === 'ready') {
    const deep = mood === 'ready' ? 0.62 : 0.72;
    const open = `M${-h} ${-h * 0.25}Q0 ${h * 0.12} ${h} ${-h * 0.25}C${h * 1.05} ${h * deep} ${h * 0.5} ${h * 1.05} 0 ${h * 1.05}C${-h * 0.5} ${h * 1.05} ${-h * 1.05} ${h * deep} ${-h} ${-h * 0.25}Z`;
    art = (
      <>
        <path d={open} fill={ink} stroke={ink} stroke-width={w * 0.1} stroke-linejoin="round" />
        {mood === 'ready'
          ? <path d={`M${-h * 0.82} ${-h * 0.12}Q0 ${h * 0.2} ${h * 0.82} ${-h * 0.12}L${h * 0.72} ${h * 0.3}Q0 ${h * 0.56} ${-h * 0.72} ${h * 0.3}Z`} fill="#FFFFFF" />
          : <ellipse cy={h * 0.74} rx={h * 0.46} ry={h * 0.28} fill={tongue} />}
      </>
    );
  } else if (mood === 'sleepy') art = <ellipse class="oz-snore" rx={h * 0.32} ry={h * 0.38} fill={ink} />;
  else if (mood === 'wow') art = <><ellipse rx={h * 0.55} ry={h * 0.7} fill={ink} /><ellipse cy={h * 0.38} rx={h * 0.32} ry={h * 0.24} fill={tongue} /></>;
  else if (mood === 'sad') art = <path d={`M${-h * 0.72} ${h * 0.34}Q0 ${-h * 0.5} ${h * 0.72} ${h * 0.34}`} {...line} />;
  else art = <path d={`M${-h * 0.8} ${-h * 0.15}Q0 ${h * 0.7} ${h * 0.8} ${-h * 0.15}`} {...line} />;
  return <g transform={`translate(${x} ${y})`}>{art}</g>;
}

export function Tear({ x, y }: { x: number; y: number }) {
  return <path class="oz-tear" d={`M${x} ${y}c5 8 8 12 8 17a8 8 0 0 1-16 0c0-5 3-9 8-17Z`} fill="#FFFFFF" />;
}

/** Porcelain mini tile, flat with a hard band */
export function MiniTile({ x, y, s, a = 0, pips = [], c = PINK, children }: { x: number; y: number; s: number; a?: number; pips?: number[]; c?: string; children?: ComponentChildren }) {
  const r = s * 0.16, p = (i: number) => (i - 1) * s * 0.29;
  return (
    <g transform={`translate(${x} ${y}) rotate(${a})`}>
      <rect x={-s / 2 - s * 0.06} y={-s / 2 - s * 0.06} width={s * 1.12} height={s * 1.21} rx={r * 1.3} fill={INK} />
      <rect x={-s / 2} y={-s / 2 + s * 0.09} width={s} height={s} rx={r} fill={PORCELAIN_BAND} />
      <rect x={-s / 2} y={-s / 2} width={s} height={s} rx={r} fill={PORCELAIN} />
      {pips.map((i) => <circle key={i} cx={p(i % 3)} cy={p((i / 3) | 0)} r={s * 0.13} fill={c} />)}
      {children}
    </g>
  );
}
