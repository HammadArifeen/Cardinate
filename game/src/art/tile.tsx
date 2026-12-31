/** Porcelain tile with fused goo pips, for lists, shop and lab. */
import type { Dir, Tile } from '../contract/types';
import { CRUMB, INK, WORLDS, type GooSkin } from '../contract/theme';
import { fuse, type Prim } from './sdf';
import { cx, Goo, useUid } from './kit';
import { CRUMB_SHAPE, DUCK_BEAK, DUCK_BEAK_COLOR, DUCK_BODY, DUCK_DETAIL, DUCK_SCALE, GLYPHS, GLYPH_SCALE, tabFor, ZING } from './glyphs';

const C = [16.67, 50, 83.33];
const cache = new Map<number, string>();

/** Fused outline for a 9-bit pip mask on a 100x100 tile */
export function gooPath(mask: number): string {
  let d = cache.get(mask);
  if (d !== undefined) return d;
  const on = (x: number, y: number) => x < 3 && y < 3 && (mask >> (y * 3 + x)) & 1;
  const prims: Prim[] = [];
  for (let y = 0; y < 3; y++) {
    for (let x = 0; x < 3; x++) {
      if (!on(x, y)) continue;
      prims.push(['c', C[x], C[y], 13]);
      if (on(x + 1, y)) prims.push(['l', C[x], C[y], C[x + 1], C[y], 8.5]);
      if (on(x, y + 1)) prims.push(['l', C[x], C[y], C[x], C[y + 1], 8.5]);
      if (on(x + 1, y) && on(x, y + 1) && on(x + 1, y + 1)) prims.push(['c', C[x] + 16.67, C[y] + 16.67, 12]);
    }
  }
  d = prims.length ? fuse(prims, 7, [], 100, 1.6) : '';
  cache.set(mask, d);
  return d;
}

function SkinPattern({ skin }: { skin: GooSkin }) {
  const a = skin.accent ?? '#FFFFFF';
  switch (skin.pattern) {
    case 'galaxy':
      return <g fill={a}>{[[12, 20, 2], [24, 12, 1.4], [48, 46, 2.2], [57, 56, 1.4], [80, 22, 2], [88, 84, 2.2], [76, 78, 1.4], [18, 86, 2], [46, 14, 1.5], [52, 86, 1.8], [82, 52, 1.6], [14, 50, 1.5]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} />)}</g>;
    case 'lava':
      return <path d="M0 24L14 18L22 27L38 14L56 24L72 12L100 26M0 58L18 48L34 58L48 47L62 59L84 46L100 56M0 90L20 80L36 91L54 80L74 90L100 78" fill="none" stroke={a} stroke-width="3.500" stroke-linejoin="round" />;
    case 'rainbow':
      return <><path d="M0 34L100 6V22L0 50ZM0 84L100 56V72L0 100Z" fill={a} opacity=".75" /><path d="M0 50L100 22V32L0 60Z" fill="#FFE14D" opacity=".7" /></>;
    case 'gold':
      return <path d="M0 40L40 0H50L0 50ZM36 100L100 36V52L52 100Z" fill={a} opacity=".5" />;
    case 'candy':
      return <path d={[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `M${i * 25 - 80} 100L${i * 25 + 20} 0h11L${i * 25 - 69} 100Z`).join('')} fill={a} opacity=".85" />;
    case 'ghost':
      return <g fill={a} opacity=".55"><ellipse cx="17" cy="20" rx="8" ry="6" /><ellipse cx="50" cy="53" rx="8" ry="6" /><ellipse cx="83" cy="86" rx="8" ry="6" /><ellipse cx="83" cy="20" rx="6" ry="5" /><ellipse cx="17" cy="86" rx="6" ry="5" /></g>;
    case 'swamp':
      return <g fill={a} opacity=".6">{[[20, 22, 4], [11, 12, 2], [52, 54, 4], [45, 45, 2], [86, 22, 3], [80, 80, 4], [90, 90, 2], [15, 82, 3.5], [50, 18, 3], [54, 84, 3], [84, 54, 3]].map(([x, y, r]) => <circle key={`${x}${y}`} cx={x} cy={y} r={r} />)}</g>;
    default:
      return null;
  }
}

export interface TileViewProps { tile: Tile; size?: number; world?: number; skin?: GooSkin; selected?: boolean; onPip?: (i: number) => void; class?: string }

export function TileView({ tile, size = 72, world = 0, skin, selected, onPip, class: cls }: TileViewProps) {
  const id = useUid();
  const w = WORLDS[world] ?? WORLDS[0];
  const c = { goo: skin?.goo ?? w.goo, dark: skin?.gooDark ?? w.gooDark, light: skin?.gooLight ?? w.gooLight };
  const d = gooPath(tile.pips.reduce<number>((m, p, i) => (p ? m | (1 << i) : m), 0));
  // Same rules as the board: tabs in the room colour under the goo, porcelain where goo covers them; glyph moves to a badge when goo fills the middle.
  const special = tile.kind !== 'plain';
  const badge = special && (tile.pips[4] !== 0 || tile.pips.filter(Boolean).length > 4);
  const glyph = (s: number) => <path d={GLYPHS[tile.kind as keyof typeof GLYPHS]} fill={INK} transform={`translate(50 50) scale(${s}) translate(-50 -50)`} />;
  const tab = (dir: Dir, fill: string) => <path key={dir} d={tabFor(tile.kind)} fill={fill} transform={`rotate(${dir * 90} 50 50)`} />;
  return (
    <svg class={cx('oz-art', 'oz-tile', cls)} width={size} height={size} viewBox="-3.500 0 107 107" role={onPip ? undefined : 'img'} aria-hidden={onPip ? undefined : 'true'}>
      {selected && <rect x="-7" y="-7" width="114" height="121" rx="20" fill={c.goo} />}
      <rect y="7" width="100" height="100" rx="14" fill={w.tileBand} />
      <rect width="100" height="100" rx="14" fill={w.tile} />
      {tile.pips.map((p, i) => !p && !(special && i === 4) && <circle key={i} cx={C[i % 3]} cy={C[(i / 3) | 0]} r="2.600" fill={w.tileBand} />)}
      {special && tile.dirs.map((dir) => tab(dir, w.bg))}
      {special && !badge && glyph(GLYPH_SCALE)}
      {d && (
        <Goo d={d} c={c} id={id} rim={3.2} shift={4}>{skin && <SkinPattern skin={skin} />}</Goo>
      )}
      {tile.pips.map((p, i) => {
        if (!p) return null;
        const x = C[i % 3], y = C[(i / 3) | 0], lit = tile.lit.includes(i);
        if (p === 2) return <path key={i} d={ZING} fill="#FFFFFF" transform={`translate(${x - 11} ${y - 11}) scale(.22)`} />;
        if (p === 4) return <g key={i} transform={`translate(${x - 9} ${y - 9}) scale(.18)`}><path d={CRUMB_SHAPE} fill={CRUMB} stroke="#7A4519" stroke-width="10" paint-order="stroke" /><path d="M34 38h.1M64 32h.1M62 66h.1M36 70h.1" stroke="#7A4519" stroke-width="13" stroke-linecap="round" /></g>;
        if (p === 3) return (
          <g key={i} transform={`translate(${x} ${y})`}>
            <circle r="12.500" fill={INK} />
            <g class={lit ? 'oz-pulse' : undefined}>
              <circle r="7" fill="none" stroke="#FFFFFF" stroke-width={lit ? 4 : 2.6} />
              <circle r={lit ? 3 : 2} fill={lit ? c.light : '#FFFFFF'} />
            </g>
          </g>
        );
        return <ellipse key={i} cx={x - 4} cy={y - 4.5} rx="3.800" ry="2.400" transform={`rotate(-38 ${x - 4} ${y - 4.5})`} fill="#FFFFFF" />;
      })}
      {special && tile.dirs.filter((dir) => tile.pips[[1, 5, 7, 3][dir]]).map((dir) => tab(dir, w.tile))}
      {badge && <><circle cx="50" cy="50" r="22" fill={c.dark} /><circle cx="50" cy="50" r="19.500" fill={c.goo} /><circle cx="50" cy="50" r="16" fill={w.tile} />{glyph(0.25)}</>}
      {tile.duck && <Duck x={83} y={17} s={DUCK_SCALE} />}
      {onPip && tile.pips.map((_, i) => (
        <rect key={i} x={(i % 3) * 33.33} y={((i / 3) | 0) * 33.33} width="33.330" height="33.330" fill="transparent" role="button" tabIndex={0} aria-label={`Pip ${i + 1}`} style={{ cursor: 'pointer' }}
          onClick={() => onPip(i)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPip(i); } }} />
      ))}
    </svg>
  );
}

/** Bath duck centred on x,y */
export function Duck({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s}) translate(-50 -50)`}>
      <path d={DUCK_BODY + DUCK_BEAK} fill={INK} stroke={INK} stroke-width="14" stroke-linejoin="round" />
      <path d={DUCK_BODY} fill="#FFFFFF" /><path d={DUCK_BEAK} fill={DUCK_BEAK_COLOR} /><path d={DUCK_DETAIL} fill={INK} />
    </g>
  );
}
