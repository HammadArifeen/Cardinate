/** The eight Cleaners: matte marigold rubber, ink details, porcelain accents. Mood changes brows, lids, pupils, mouth and pose. */
import type { ComponentChildren, JSX } from 'preact';
import type { CleanerId } from '../contract/types';
import { INK, RUBBER, RUBBER_DARK } from '../contract/theme';
import { fuse, lazy, type Prim } from './sdf';
import { cx, PINK, PINK_DARK, PINK_LIGHT, PORCELAIN, PORCELAIN_BAND, useUid } from './kit';

export type CleanerMood = 'idle' | 'smug' | 'hurt' | 'angry' | 'beaten';
interface Ctx { id: string; m: CleanerMood }

const PALE = '#FFE9B0';
const INK_SOFT = '#6B4D7D';

const shape = (k: number, prims: Prim[], cut?: Prim[]) => lazy(() => fuse(prims, k, cut));

/** Matte solid: flat colour with one hard darker band on the lower right. */
function Rub({ d, id, c = RUBBER, dark = RUBBER_DARK, shift = 9, children }: { d: string; id: string; c?: string; dark?: string; shift?: number; children?: ComponentChildren }) {
  return (
    <>
      <clipPath id={id}><path d={d} /></clipPath>
      <g clip-path={`url(#${id})`}>
        <path d={d} fill={c} />
        <path d={`M-99-99H399V399H-99Z${d}`} fill={dark} fill-rule="evenodd" transform={`translate(${-shift * 0.6} ${-shift})`} />
        {children}
      </g>
    </>
  );
}

const rr = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;

interface EyeOpts { id: string; x: number; y: number; r: number; side: -1 | 1; m: CleanerMood; lid?: string; line?: string; lashes?: boolean }
/** One cleaner eye with its brow */
function CEye({ id, x, y, r, side, m, lid = RUBBER_DARK, line = INK, lashes }: EyeOpts) {
  const stroke = { fill: 'none', stroke: line, 'stroke-width': r * 0.42, 'stroke-linecap': 'round' as const, 'stroke-linejoin': 'round' as const };
  const brow = { idle: [4, 0], smug: side < 0 ? [-16, -r * 0.62] : [8, r * 0.12], angry: [26, r * 0.18], hurt: [-18, -r * 0.75], beaten: [-20, -r * 0.6] }[m];
  const lidH = m === 'smug' ? (side < 0 ? 0.72 : 1.02) : m === 'angry' ? 0.66 : 0.5;
  return (
    <g transform={`translate(${x} ${y})`}>
      {m === 'hurt' && <path d={`M${side * -r * 0.75} ${-r * 0.7}L${side * r * 0.35 * -1 + side * r * 0.95} 0L${side * -r * 0.75} ${r * 0.7}`} {...stroke} transform="scale(-1 1)" />}
      {m === 'beaten' && <path d={`M${-r * 0.62} ${-r * 0.62}L${r * 0.62} ${r * 0.62}M${r * 0.62} ${-r * 0.62}L${-r * 0.62} ${r * 0.62}`} {...stroke} />}
      {m !== 'hurt' && m !== 'beaten' && (
        <>
          <clipPath id={id}><circle r={r} /></clipPath>
          <g clip-path={`url(#${id})`}>
            <circle r={r} fill="#FFFFFF" />
            <circle cx={m === 'smug' ? r * 0.42 : side * -r * 0.18} cy={m === 'smug' ? r * 0.12 : r * 0.14} r={m === 'angry' ? r * 0.34 : r * 0.48} fill={INK} />
            <circle cx={(m === 'smug' ? r * 0.42 : side * -r * 0.18) - r * 0.16} cy={-r * 0.02} r={r * 0.13} fill="#FFFFFF" />
            <rect x={-r * 1.5} y={-r * 2} width={r * 3} height={r * (1 + lidH)} fill={lid} transform={`rotate(${m === 'angry' ? side * -24 : 0})`} />
          </g>
          {lashes && <path d={`M${side * r * 0.8} ${-r * 0.5}l${side * r * 0.62} ${-r * 0.34}M${side * r * 0.98} ${-r * 0.02}l${side * r * 0.62} ${-r * 0.02}`} {...stroke} stroke-width={r * 0.26} />}
        </>
      )}
      <rect x={-r * 1.02} y={-r * 0.24} width={r * 2.04} height={r * 0.5} rx={r * 0.25} fill={line} transform={`translate(0 ${-r * 1.12 + brow[1]}) rotate(${side * -brow[0]})`} />
    </g>
  );
}

function CMouth({ x, y, w, m, line = INK, tongue = PINK_LIGHT }: { x: number; y: number; w: number; m: CleanerMood; line?: string; tongue?: string }) {
  const h = w / 2, sw = Math.max(5, w * 0.15);
  const stroke = { fill: 'none', stroke: line, 'stroke-width': sw, 'stroke-linecap': 'round' as const, 'stroke-linejoin': 'round' as const };
  const art = {
    idle: <path d={`M${-h * 0.7} ${h * 0.08}Q0 ${-h * 0.22} ${h * 0.7} ${h * 0.08}`} {...stroke} />,
    smug: <><path d={`M${-h * 0.75} ${h * 0.22}Q${h * 0.3} ${h * 0.5} ${h * 0.92} ${-h * 0.28}`} {...stroke} /><path d={`M${h * 0.74} ${-h * 0.42}L${h * 1.08} ${-h * 0.18}`} {...stroke} stroke-width={sw * 0.8} /></>,
    angry: (
      <>
        <path d={`M${-h * 0.8} ${-h * 0.28}Q0 ${-h * 0.62} ${h * 0.8} ${-h * 0.28}L${h} ${h * 0.5}Q0 ${h * 0.24} ${-h} ${h * 0.5}Z`} fill="#FFFFFF" stroke={INK} stroke-width={sw} stroke-linejoin="round" />
        <path d={`M${-h * 0.42} ${-h * 0.4}L${-h * 0.5} ${h * 0.38}M0 ${-h * 0.46}V${h * 0.34}M${h * 0.42} ${-h * 0.4}L${h * 0.5} ${h * 0.38}M${-h * 0.86} ${h * 0.05}Q0 ${-h * 0.2} ${h * 0.86} ${h * 0.05}`} fill="none" stroke={INK} stroke-width={sw * 0.55} />
      </>
    ),
    hurt: (
      <>
        <path d={`M${-h * 0.62} ${h * 0.5}Q${-h * 0.7} ${-h * 0.4} 0 ${-h * 0.42}T${h * 0.62} ${h * 0.5}Q0 ${h * 0.2} ${-h * 0.62} ${h * 0.5}Z`} fill={INK} stroke={line} stroke-width={sw} stroke-linejoin="round" />
        <path d={`M${-h * 0.4} ${-h * 0.12}Q0 ${-h * 0.42} ${h * 0.4} ${-h * 0.12}L${h * 0.34} ${h * 0.06}Q0 ${-h * 0.14} ${-h * 0.34} ${h * 0.06}Z`} fill="#FFFFFF" />
      </>
    ),
    beaten: (
      <>
        <path d={`M${-h * 0.8} ${h * 0.1}Q${-h * 0.5} ${-h * 0.35} ${-h * 0.2} ${h * 0.05}T${h * 0.35} ${h * 0.05}T${h * 0.85} ${-h * 0.05}`} {...stroke} />
        <path d={`M${h * 0.02} ${h * 0.16}h${h * 0.5}v${h * 0.4}a${h * 0.25} ${h * 0.25} 0 0 1 ${-h * 0.5} 0Z`} fill={tongue} stroke={line} stroke-width={sw * 0.6} stroke-linejoin="round" />
      </>
    ),
  }[m];
  return <g transform={`translate(${x} ${y})`}>{art}</g>;
}

const splat = shape(10, [['c', 50, 48, 24], ['l', 50, 48, 88, 36, 12, 7], ['l', 50, 48, 20, 22, 12, 7], ['l', 50, 48, 72, 80, 10, 7], ['l', 40, 56, 34, 98, 9, 7], ['l', 50, 40, 58, 10, 8, 6]]);
function Splat({ x, y, s, a = 0 }: { x: number; y: number; s: number; a?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${a}) scale(${s / 100}) translate(-50 -50)`}>
      <path d={splat()} fill={PINK} stroke={PINK_DARK} stroke-width="8" paint-order="stroke" />
      <ellipse cx="42" cy="40" rx="11" ry="6" transform="rotate(-30 42 40)" fill="#FFFFFF" />
    </g>
  );
}

const S = {
  soak: shape(8, [['b', 100, 110, 82, 66, 28], ['c', 34, 70, 22], ['c', 160, 64, 24], ['c', 30, 150, 24], ['c', 172, 150, 22], ['e', 60, 178, 26, 13], ['e', 140, 178, 26, 13]], [['c', 14, 112, 10], ['c', 188, 104, 11], ['c', 176, 176, 8], ['c', 102, 40, 9]]),
  suds: shape(5, [['c', 64, 38, 17], ['c', 88, 26, 20], ['c', 116, 30, 18], ['c', 136, 42, 13], ['c', 48, 48, 10]]),
  bottle: shape(12, [['b', 106, 142, 54, 46, 20], ['b', 106, 92, 24, 20, 8]]),
  puff: shape(6, [['c', 14, 44, 13], ['c', 2, 32, 11], ['c', 4, 54, 9]]),
  plumeBack: shape(5, [['c', 100, 64, 56], ...ring(100, 64, 60, 12, 17, 15)]),
  plume: shape(4, [['c', 100, 62, 42], ...ring(100, 62, 44, 10, 17, 0)]),
  dome: shape(10, [['e', 116, 132, 68, 54], ['b', 116, 156, 70, 24, 14]]),
  cup: shape(10, [['e', 100, 140, 66, 52], ['b', 100, 164, 74, 20, 10], ['e', 100, 92, 34, 14]]),
  coat: shape(10, [['b', 100, 160, 52, 34, 20], ['l', 58, 146, 38, 168, 17, 14], ['l', 142, 146, 156, 158, 17, 14]]),
  hat: shape(9, [['e', 98, 50, 68, 13, -4], ['b', 98, 30, 38, 22, 14, -4]]),
  gloveL: shape(5, [['c', 34, 164, 14], ['l', 34, 160, 26, 142, 6, 6], ['l', 38, 160, 38, 140, 6, 6], ['l', 46, 162, 50, 146, 6, 6]]),
  gloveR: shape(5, [['c', 156, 158, 14], ['l', 148, 150, 142, 140, 6, 6]]),
};
function ring(x: number, y: number, r: number, n: number, pr: number, from: number): Prim[] {
  return Array.from({ length: n }, (_, i): Prim => {
    const a = ((from + (i * 360) / n) * Math.PI) / 180;
    return ['c', x + Math.cos(a) * r, y + Math.sin(a) * r * 0.86, pr];
  });
}

const DRAW: Record<CleanerId, (x: Ctx) => JSX.Element> = {
  squeegee: ({ id, m }) => (
    <>
      <Rub id={`${id}b`} d="M76 50H124L132 78Q148 84 148 104V166Q148 190 124 190H76Q52 190 52 166V104Q52 84 68 78Z" />
      <rect x="20" y="10" width="160" height="26" rx="6" fill={INK} /><rect x="28" y="15" width="104" height="6" rx="3" fill={INK_SOFT} />
      <Rub id={`${id}h`} d={rr(8, 28, 184, 36, 14)} />
      <CEye id={`${id}l`} x={78} y={112} r={15} side={-1} m={m} />
      <CEye id={`${id}r`} x={122} y={112} r={15} side={1} m={m} />
      <circle cx={m === 'beaten' ? 126 : 122} cy={m === 'hurt' ? 108 : m === 'beaten' ? 140 : 112} r="20" fill="none" stroke={PORCELAIN} stroke-width="6" />
      <path d={m === 'beaten' ? 'M142 154Q152 166 144 178' : 'M138 126Q152 146 144 166'} fill="none" stroke={PORCELAIN} stroke-width="4" stroke-linecap="round" />
      <CMouth x={100} y={156} w={m === 'angry' || m === 'hurt' ? 34 : 24} m={m} />
      <path transform={m === 'angry' ? 'translate(0 -4)' : m === 'beaten' ? 'translate(0 4)' : undefined}
        d={m === 'hurt' || m === 'beaten'
          ? 'M100 136C88 130 74 138 66 154C80 156 94 150 100 144C106 150 120 156 134 154C126 138 112 130 100 136Z'
          : 'M100 138C88 128 78 138 70 140C62 142 58 136 60 130C50 142 62 154 76 152C88 151 96 148 100 145C104 148 112 151 124 152C138 154 150 142 140 130C142 136 138 142 130 140C122 138 112 128 100 138Z'} fill={INK} />
      <path d="M100 178L80 168Q75 178 80 188ZM100 178L120 168Q125 178 120 188Z" fill={INK} /><circle cx="100" cy="178" r="6" fill={PORCELAIN} />
    </>
  ),
  sponge: ({ id, m }) => (
    <>
      <Rub id={`${id}b`} d={S.soak()}>
        <g fill={RUBBER_DARK}>
          <ellipse cx="42" cy="82" rx="10" ry="8" /><ellipse cx="158" cy="78" rx="12" ry="9" /><ellipse cx="44" cy="160" rx="11" ry="8" /><ellipse cx="164" cy="134" rx="8" ry="7" />
          <ellipse cx="100" cy="66" rx="8" ry="5" /><ellipse cx="34" cy="124" rx="6" ry="6" /><ellipse cx="128" cy="172" rx="9" ry="6" /><ellipse cx="72" cy="58" rx="5" ry="4" />
        </g>
      </Rub>
      <path d={S.suds()} fill={PORCELAIN_BAND} transform="translate(0 6)" /><path d={S.suds()} fill="#FFFFFF" />
      <CEye id={`${id}l`} x={70} y={104} r={17} side={-1} m={m} />
      <CEye id={`${id}r`} x={130} y={104} r={17} side={1} m={m} />
      {(m === 'idle' || m === 'smug') && <path d="M56 126Q68 134 82 128M118 128Q132 134 144 126" fill="none" stroke={RUBBER_DARK} stroke-width="6" stroke-linecap="round" />}
      <CMouth x={100} y={144} w={58} m={m} />
      <g fill="#BFE6F5"><path class="oz-drip" d="M22 176c5 7 8 11 8 15a8 8 0 0 1-16 0c0-4 3-8 8-15Z" /><path d="M182 186c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11Z" /></g>
    </>
  ),
  spritz: ({ id, m }) => (
    <>
      <path d="M78 50C76 74 60 78 56 96" fill="none" stroke={INK} stroke-width="17" stroke-linecap="round" />
      <Rub id={`${id}b`} d={S.bottle()} />
      <rect x="78" y="70" width="56" height="20" rx="6" fill={INK} /><rect x="84" y="75" width="24" height="5" rx="2.500" fill={INK_SOFT} />
      <Rub id={`${id}h`} d="M46 18H128Q164 18 166 50L167 62Q167 74 155 74H92Q82 74 80 64L78 54H46Q38 54 38 46V26Q38 18 46 18Z" shift={7} />
      <rect x="22" y="22" width="22" height="28" rx="5" fill={INK} />
      <g class={m === 'angry' ? 'oz-pulse' : 'oz-bob'}><path d={S.puff()} fill="#FFFFFF" /></g>
      {m === 'angry' && <g class="oz-pulse" fill="#FFFFFF"><circle cx="-2" cy="12" r="8" /><circle cx="14" cy="76" r="7" /></g>}
      <CEye id={`${id}l`} x={84} y={126} r={16} side={-1} m={m} />
      <CEye id={`${id}r`} x={130} y={126} r={16} side={1} m={m} />
      <CMouth x={107} y={158} w={44} m={m} />
      <path d="M58 176H154" stroke={PORCELAIN} stroke-width="7" stroke-linecap="round" />
    </>
  ),
  tumbles: ({ id, m }) => (
    <>
      <rect x="38" y="172" width="30" height="20" rx="6" fill={INK} /><rect x="132" y="172" width="30" height="20" rx="6" fill={INK} />
      <Rub id={`${id}b`} d={rr(20, 10, 160, 172, 24)}>
        <path d="M20 50H180" stroke={RUBBER_DARK} stroke-width="5" />
        <rect x="36" y="22" width="52" height="16" rx="5" fill={INK} /><path d="M43 30H60" stroke={m === 'hurt' || m === 'beaten' ? PINK : '#FFFFFF'} stroke-width="5" stroke-linecap="round" />
        <circle cx="128" cy="30" r="9" fill={PORCELAIN} /><circle cx="154" cy="30" r="9" fill={PORCELAIN} />
        <path d={m === 'angry' ? 'M128 30L134 24M154 30L160 24' : 'M128 30V22M154 30L147 26'} stroke={INK} stroke-width="4" stroke-linecap="round" />
      </Rub>
      <circle cx="100" cy="116" r="60" fill={PORCELAIN_BAND} /><circle cx="100" cy="113" r="60" fill={PORCELAIN} /><circle cx="100" cy="113" r="48" fill={INK} />
      <g class={m === 'beaten' ? undefined : 'oz-spin'} fill="none" stroke={INK_SOFT} stroke-width="7" stroke-linecap="round">
        <circle cx="100" cy="113" r="48" stroke="none" />
        <path d="M100 73A40 40 0 0 1 138 100M134 134A40 40 0 0 1 104 153M74 143A40 40 0 0 1 62 103" />
      </g>
      <CEye id={`${id}l`} x={82} y={106} r={14} side={-1} m={m} lid={INK_SOFT} line={RUBBER} />
      <CEye id={`${id}r`} x={118} y={106} r={14} side={1} m={m} lid={INK_SOFT} line={RUBBER} />
      <CMouth x={100} y={134} w={34} m={m} line={RUBBER} />
      {(m === 'beaten' || m === 'hurt') && <path d="M126 142L148 154Q156 160 150 170L142 186Q134 196 124 190Q116 184 122 176L130 168L112 156Z" fill="#FFFFFF" stroke={INK} stroke-width="4" stroke-linejoin="round" />}
      <path d="M62 86Q70 74 82 70" fill="none" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round" />
    </>
  ),
  feather: ({ id, m }) => (
    <>
      <rect x="91" y="140" width="18" height="50" rx="8" fill={INK} /><rect x="95" y="146" width="5" height="30" rx="2.500" fill={INK_SOFT} />
      <ellipse cx="100" cy="190" rx="22" ry="7" fill={PORCELAIN} />
      <path d={S.plumeBack()} fill={RUBBER_DARK} />
      <Rub id={`${id}p`} d={S.plume()} dark="#F0A800" shift={6}>
        <g fill="none" stroke={RUBBER_DARK} stroke-width="5" stroke-linecap="round"><path d="M100 60V22M84 58Q70 44 66 28M116 58Q130 44 134 28M72 66Q56 58 46 58M128 66Q144 58 154 58" /></g>
      </Rub>
      <path d="M100 76C126 76 138 92 137 112C136 136 118 152 100 152S64 136 63 112C62 92 74 76 100 76Z" fill={PORCELAIN} />
      <path d="M137 112C136 136 118 152 100 152C92 152 84 149 78 145C104 148 124 134 129 90C135 96 137 104 137 112Z" fill={PORCELAIN_BAND} />
      <path d="M63 104C62 82 78 70 100 70S138 82 137 104C126 90 116 100 100 88C86 100 74 90 63 104Z" fill={RUBBER} />
      <ellipse cx="74" cy="126" rx="8" ry="5" fill={PINK_LIGHT} /><ellipse cx="126" cy="126" rx="8" ry="5" fill={PINK_LIGHT} />
      <CEye id={`${id}l`} x={83} y={113} r={12} side={-1} m={m} lid={INK_SOFT} lashes />
      <CEye id={`${id}r`} x={117} y={113} r={12} side={1} m={m} lid={INK_SOFT} lashes />
      {m === 'idle' || m === 'smug'
        ? <path d={m === 'smug' ? 'M88 137Q95 129 101 133Q107 128 116 131Q108 146 98 145Q91 144 88 137Z' : 'M89 137Q95 130 100 133Q105 130 111 137Q105 146 100 146T89 137Z'} fill="#B0122F" />
        : <CMouth x={100} y={138} w={26} m={m} />}
      <circle cx="116" cy="140" r="2.600" fill={INK} />
      <g fill="#FFFFFF" stroke={INK} stroke-width="2.500"><circle cx="86" cy="156" r="6.500" /><circle cx="100" cy="159" r="7" /><circle cx="114" cy="156" r="6.500" /></g>
    </>
  ),
  hoover: ({ id, m }) => (
    <>
      <path d="M182 128C204 120 196 96 180 98C168 100 172 82 184 80" fill="none" stroke={INK} stroke-width="7" stroke-linecap="round" />
      <rect x="176" y="62" width="18" height="18" rx="4" fill={INK} /><path d="M181 62V54M189 62V54" stroke={PORCELAIN} stroke-width="4" stroke-linecap="round" />
      <path d="M110 84C104 20 24 24 28 146" fill="none" stroke={INK} stroke-width="22" stroke-linecap="round" />
      <path d="M110 84C104 20 24 24 28 146" fill="none" stroke={INK_SOFT} stroke-width="14" stroke-dasharray="5 8" />
      <Rub id={`${id}b`} d={S.dome()} />
      <rect x="44" y="160" width="146" height="18" rx="9" fill={INK} />
      <g><circle cx="72" cy="180" r="14" fill={INK} /><circle cx="72" cy="180" r="6" fill={PORCELAIN} /><circle cx="162" cy="180" r="14" fill={INK} /><circle cx="162" cy="180" r="6" fill={PORCELAIN} /></g>
      <path d="M84 88L78 60L98 72L112 50L128 70L146 58L144 86Q112 74 84 88Z" fill={PORCELAIN} /><path d="M84 88Q112 74 144 86L145 80Q112 68 82 80Z" fill={PORCELAIN_BAND} /><circle cx="112" cy="68" r="6" fill={PINK} />
      <Rub id={`${id}n`} d="M18 140H40L58 176Q62 188 50 188H8Q-4 188 0 176Z" shift={6} /><rect x="2" y="184" width="54" height="9" rx="4" fill={INK} />
      <CEye id={`${id}l`} x={92} y={118} r={16} side={-1} m={m} lashes />
      <CEye id={`${id}r`} x={138} y={118} r={16} side={1} m={m} lashes />
      <CMouth x={115} y={145} w={38} m={m} />
      {m === 'angry' && <g class="oz-pulse" fill="none" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round"><path d="M66 192l14 4M64 180l8-2" /></g>}
    </>
  ),
  plunger: ({ id, m }) => (
    <>
      <rect x="87" y="2" width="26" height="92" rx="11" fill={PORCELAIN} /><path d="M104 2.500Q113 4 113 13V94H104Z" fill={PORCELAIN_BAND} />
      <rect x="82" y="20" width="36" height="11" rx="5" fill={INK} />
      <Rub id={`${id}b`} d={S.cup()} />
      <rect x="66" y="82" width="68" height="13" rx="6.500" fill={INK} />
      <rect x="18" y="172" width="164" height="20" rx="10" fill={INK} /><rect x="30" y="177" width="70" height="5" rx="2.500" fill={INK_SOFT} />
      <path d="M76 98H124C146 98 153 118 154 140C155 160 145 168 128 166Q100 160 72 166C55 168 45 160 46 140C47 118 54 98 76 98Z" fill={INK} />
      <CEye id={`${id}l`} x={78} y={135} r={14} side={-1} m={m} lid={INK_SOFT} line={RUBBER} />
      <CEye id={`${id}r`} x={122} y={135} r={14} side={1} m={m} lid={INK_SOFT} line={RUBBER} />
      <CMouth x={100} y={152} w={34} m={m} line={RUBBER} />
    </>
  ),
  inspector: ({ id, m }) => (
    <>
      <Rub id={`${id}c`} d={S.coat()}>
        <path d="M100 150V200" stroke={RUBBER_DARK} stroke-width="5" /><circle cx="110" cy="166" r="4.500" fill={INK} /><circle cx="110" cy="184" r="4.500" fill={INK} />
      </Rub>
      <path d="M98 44C132 44 142 66 140 92C138 122 120 142 100 142S62 122 60 92C58 66 66 44 98 44Z" fill={PALE} />
      <path d="M140 92C138 122 120 142 100 142C94 142 88 140 83 137C110 134 128 112 130 60C139 68 141 80 140 92Z" fill="#F2CB72" />
      <path d="M100 146L62 118L52 142L84 166ZM100 146L138 118L148 142L116 166Z" fill={RUBBER} stroke={RUBBER_DARK} stroke-width="5" stroke-linejoin="round" />
      <path d="M88 146H112L106 164H94Z" fill={INK} />
      <CEye id={`${id}l`} x={80} y={88} r={12} side={-1} m={m} lid={RUBBER_DARK} />
      {m === 'hurt' || m === 'beaten'
        ? <CEye id={`${id}r`} x={122} y={88} r={12} side={1} m={m} />
        : (
          <g>
            <path d="M144 112L154 150" stroke={INK} stroke-width="11" stroke-linecap="round" />
            <circle cx="132" cy="90" r="29" fill={INK} /><circle cx="132" cy="90" r="22" fill="#D9F1FA" />
            <CEye id={`${id}r`} x={132} y={92} r={18} side={1} m={m} />
          </g>
        )}
      <path d="M100 90C98 100 88 108 94 114Q100 118 107 113" fill="none" stroke={INK} stroke-width="6" stroke-linecap="round" stroke-linejoin="round" />
      <CMouth x={100} y={128} w={m === 'idle' || m === 'smug' ? 24 : 28} m={m} />
      <g transform={m === 'beaten' ? 'translate(0 -22) rotate(-14 98 40)' : m === 'hurt' ? 'translate(2 -14) rotate(8 98 40)' : m === 'angry' ? 'translate(0 4)' : undefined}>
        <Rub id={`${id}t`} d={S.hat()} shift={7} /><path d="M59 40Q98 46 137 34L136 45Q98 56 60 51Z" fill={INK} />
      </g>
      <g transform="rotate(-10 34 150)">
        <rect x="6" y="116" width="50" height="62" rx="6" fill={INK} /><rect x="12" y="126" width="38" height="46" rx="3" fill={PORCELAIN} /><rect x="20" y="110" width="22" height="12" rx="4" fill={PORCELAIN_BAND} />
        <path d="M18 136l4 4 7-8M18 151l4 4 7-8M36 137h8M36 152h8" fill="none" stroke={PINK_DARK} stroke-width="4" stroke-linecap="round" stroke-linejoin="round" />
      </g>
      <path d={S.gloveL()} fill="#FFFFFF" stroke={INK} stroke-width="4" paint-order="stroke" transform="translate(6 18)" />
      {m === 'hurt' || m === 'beaten'
        ? <g transform="rotate(76 160 170) translate(30 40)"><path d="M144 112L154 150" stroke={INK} stroke-width="11" stroke-linecap="round" /><circle cx="140" cy="94" r="22" fill={INK} /><circle cx="140" cy="94" r="15" fill="#D9F1FA" /></g>
        : <path d={S.gloveR()} fill="#FFFFFF" stroke={INK} stroke-width="4" paint-order="stroke" />}
    </>
  ),
};

/** goo landed on them: [x, y, size, angle] for beaten; hurt uses the first */
const SPLATS: Record<CleanerId, [number, number, number, number][]> = {
  squeegee: [[52, 60, 62, 0], [150, 168, 46, 120]], sponge: [[172, 66, 60, 30], [40, 158, 54, 200]], spritz: [[148, 60, 62, 60], [62, 172, 48, 0]], tumbles: [[36, 50, 66, 0], [164, 160, 50, 90]],
  feather: [[140, 44, 62, 20], [60, 80, 40, 140]], hoover: [[172, 118, 58, 40], [40, 100, 44, 0]], plunger: [[54, 112, 60, 0], [160, 164, 50, 160]], inspector: [[64, 34, 54, 10], [128, 176, 52, 90]],
};
const POSE: Record<CleanerMood, string> = {
  idle: 'none', smug: 'rotate(-4deg) translateY(-2px)', angry: 'rotate(3deg) scale(1.05)', hurt: 'translate(4px, 2px) rotate(8deg) scale(1.05, 0.92)', beaten: 'translate(-4px, 4px) rotate(-10deg) scale(1.06, 0.8)',
};

export function Cleaner({ id, size = 96, mood = 'idle', class: cls }: { id: CleanerId; size?: number; mood?: CleanerMood; class?: string }) {
  const uid = useUid();
  const goo = mood === 'beaten' ? SPLATS[id] : mood === 'hurt' ? SPLATS[id].slice(0, 1) : [];
  return (
    <svg class={cx('oz-art', `oz-c-${mood}`, cls)} width={size} height={size} viewBox="0 0 200 200" aria-hidden="true">
      <g class="oz-pose" style={{ transform: POSE[mood], transformOrigin: '100px 188px' }}>
        <g class="oz-rubber">
          {DRAW[id]({ id: uid, m: mood })}
          {goo.map(([x, y, s, a]) => <Splat key={x} x={x} y={y} s={s} a={a} />)}
        </g>
      </g>
    </svg>
  );
}
