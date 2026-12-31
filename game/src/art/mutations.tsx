/** 41 mutation tokens. Grammar: porcelain token, rim colour + outline shape = rarity, goo pink = you, ink = the action. */
import type { ComponentChildren, JSX } from 'preact';
import type { MutationId, Rarity } from '../contract/types';
import { CRUMB, INK } from '../contract/theme';
import { fuse, type Prim } from './sdf';
import { cx, Goo, MiniTile, PINK, PINK_DARK, PINK_LIGHT, PORCELAIN, useUid } from './kit';
import { CRUMB_SHAPE, GLYPHS, ZING } from './glyphs';

export const RARITY_COLORS: Record<Rarity, { rim: string; band: string }> = {
  common: { rim: '#14A396', band: '#0A6F66' },
  uncommon: { rim: '#3D6BFF', band: '#2342B8' },
  rare: { rim: '#E8219A', band: '#9C0F63' },
  legendary: { rim: '#8A3FFC', band: '#5417B0' },
};
const RARITY: Record<Rarity, MutationId[]> = {
  common: ['topdog', 'bottomfeeder', 'lefty', 'righty', 'bullseye', 'extratoss', 'snackdrawer', 'choosy', 'thickskin', 'stretchy', 'starter', 'cornered'],
  uncommon: ['bighand', 'onemore', 'roller', 'pusher', 'puller', 'oneeighty', 'force', 'vacuum', 'detonator', 'regrowth', 'lucky', 'lefthandpath', 'loner', 'fusewarm', 'crumbtrail'],
  rare: ['extrapop', 'starchild', 'fizzician', 'defuse', 'danger', 'aftershock', 'splitter', 'snowball', 'twins', 'bigbang', 'greed'],
  legendary: ['megagoo', 'perpetual', 'goldengoo'],
};
const rarityOf = Object.fromEntries((Object.keys(RARITY) as Rarity[]).flatMap((r) => RARITY[r].map((id) => [id, r]))) as Record<MutationId, Rarity>;

/** token outline per rarity, so rarity never relies on colour alone */
const TOKEN: Record<Rarity, string> = {
  common: 'M50 2A46 46 0 1 1 50 94A46 46 0 1 1 50 2Z',
  uncommon: 'M26 2H74Q96 2 96 24V72Q96 94 74 94H26Q4 94 4 72V24Q4 2 26 2Z',
  rare: 'M42 4Q50 0 58 4L87 20Q95 25 95 34V62Q95 71 87 76L58 92Q50 96 42 92L13 76Q5 71 5 62V34Q5 25 13 20Z',
  legendary: 'M50 1C58 1 62 8 68 10C75 12 83 9 88 14C93 20 89 28 91 34C93 40 100 43 100 49C100 56 92 60 90 66C88 72 91 81 86 86C80 91 73 86 67 88C61 90 57 97 50 97C43 97 39 90 33 88C27 86 20 91 14 86C9 81 12 72 10 66C8 60 0 56 0 49C0 43 7 40 9 34C11 28 7 20 12 14C17 9 25 12 32 10C38 8 42 1 50 1Z',
};

const PINKS = { goo: PINK, dark: PINK_DARK, light: PINK_LIGHT };
const EMPTY = '#C9BFD2';
const paths = new Map<string, string>();
/** goo piece, outline cached by its primitives */
function Gp({ id, p, k = 7, c = PINKS, rim = 3.6, children }: { id: string; p: Prim[]; k?: number; c?: typeof PINKS; rim?: number; children?: ComponentChildren }) {
  const key = k + JSON.stringify(p);
  let d = paths.get(key);
  if (!d) paths.set(key, (d = fuse(p, k, [], 100, 1.6)));
  return <Goo d={d} c={c} id={id} rim={rim} shift={4}>{children}</Goo>;
}
/** pair of eyes */
const Eyes = ({ x, y, g = 6, r = 5, dx = 0, dy = 0 }: { x: number; y: number; g?: number; r?: number; dx?: number; dy?: number }) => (
  <g transform={`translate(${x} ${y})`}>
    {[-g, g].map((e) => <g key={e}><circle cx={e} r={r} fill="#FFFFFF" /><circle cx={e + dx * r * 0.35} cy={dy * r * 0.35} r={r * 0.62} fill={INK} /></g>)}
  </g>
);
const Smile = ({ x, y, w = 9 }: { x: number; y: number; w?: number }) => <path d={`M${x - w / 2} ${y}Q${x} ${y + w * 0.7} ${x + w / 2} ${y}`} fill="none" stroke={INK} stroke-width="3" stroke-linecap="round" />;
const Star = ({ x, y, s, f = '#FFFFFF' }: { x: number; y: number; s: number; f?: string }) => <path d={ZING} fill={f} transform={`translate(${x - s / 2} ${y - s / 2}) scale(${s / 100})`} />;
const Glyph = ({ g, x, y, s, a = 0, f = INK }: { g: keyof typeof GLYPHS; x: number; y: number; s: number; a?: number; f?: string }) => <path d={GLYPHS[g]} fill={f} transform={`translate(${x} ${y}) rotate(${a}) scale(${s / 100}) translate(-50 -50)`} />;
const Bomb = ({ x, y, r }: { x: number; y: number; r: number }) => <><circle cx={x} cy={y} r={r} fill={INK} /><circle cx={x} cy={y} r={r * 0.56} fill="none" stroke="#FFFFFF" stroke-width={r * 0.24} /><circle cx={x} cy={y} r={r * 0.18} fill="#FFFFFF" /></>;
const Crumb = ({ x, y, s, a = 0 }: { x: number; y: number; s: number; a?: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${a}) scale(${s / 100}) translate(-50 -50)`}><path d={CRUMB_SHAPE} fill={CRUMB} stroke="#7A4519" stroke-width="9" paint-order="stroke" /><path d="M36 38h.1M64 34h.1M60 66h.1" stroke="#7A4519" stroke-width="14" stroke-linecap="round" /></g>
);
const Plus = ({ x = 74, y = 72, r = 13 }: { x?: number; y?: number; r?: number }) => (
  <><circle cx={x} cy={y} r={r + 3} fill={PORCELAIN} /><circle cx={x} cy={y} r={r} fill={INK} /><path d={`M${x - r * 0.52} ${y}H${x + r * 0.52}M${x} ${y - r * 0.52}V${y + r * 0.52}`} stroke="#FFFFFF" stroke-width={r * 0.36} stroke-linecap="round" /></>
);
const Grid = ({ skip = () => false }: { skip?: (x: number, y: number) => boolean }) => (
  <g fill={EMPTY}>{[0, 1, 2].flatMap((y) => [0, 1, 2].map((x) => !skip(x, y) && <rect key={`${x}${y}`} x={21 + x * 20} y={19 + y * 20} width="18" height="18" rx="4" />))}</g>
);
/** thick rounded ink lines */
const Ink = ({ d, w = 5.5, c = INK }: { d: string; w?: number; c?: string }) => <path d={d} fill="none" stroke={c} stroke-width={w} stroke-linecap="round" stroke-linejoin="round" />;
const Burst = ({ x, y, r, n = 10, f = PINK, q = 0.62 }: { x: number; y: number; r: number; n?: number; f?: string; q?: number }) => (
  <path d={Array.from({ length: n * 2 }, (_, i) => { const a = (i * Math.PI) / n - Math.PI / 2, l = i % 2 ? r * q : r; return `${i ? 'L' : 'M'}${(x + Math.cos(a) * l).toFixed(1)} ${(y + Math.sin(a) * l).toFixed(1)}`; }).join('') + 'Z'} fill={f} stroke={f} stroke-width="4" stroke-linejoin="round" />
);

const ART: Record<MutationId, (id: string) => JSX.Element> = {
  topdog: (id) => <><Grid skip={(_, y) => y === 0} /><Gp id={id} k={5} p={[['l', 30, 29, 70, 29, 11], ['l', 24, 24, 21, 40, 6, 5], ['l', 76, 24, 79, 40, 6, 5]]} /><Eyes x={50} y={27} g={8} r={5.5} dy={0.6} /><ellipse cx="50" cy="36" rx="5" ry="3.500" fill={INK} /></>,
  bottomfeeder: (id) => <><Grid skip={(_, y) => y === 2} /><Gp id={id} k={5} p={[['l', 31, 66, 69, 66, 12.5]]} /><Eyes x={50} y={61} g={9} r={5.5} dy={-0.8} /><path d="M39 69H61Q59 77 50 77T39 69Z" fill={INK} /></>,
  lefty: (id) => <><Grid skip={(x) => x === 0} /><Gp id={id} p={[['l', 30, 29, 30, 67, 12]]} /><Eyes x={31} y={34} g={5.5} r={5} dx={-0.8} /><Ink d="M75 48H52M59 40L51 48L59 56" w={6} /></>,
  righty: (id) => <><Grid skip={(x) => x === 2} /><Gp id={id} p={[['l', 70, 29, 70, 67, 12]]} /><Eyes x={69} y={34} g={5.5} r={5} dx={0.8} /><Ink d="M25 48H48M41 40L49 48L41 56" w={6} /></>,
  bullseye: (id) => <><circle cx="50" cy="48" r="33" fill={INK} /><circle cx="50" cy="48" r="26" fill={PORCELAIN} /><circle cx="50" cy="48" r="19" fill={INK} /><Gp id={id} p={[['c', 50, 48, 15]]} /><Eyes x={50} y={47} g={5.5} r={4.6} /></>,
  extratoss: () => <><Ink d="M20 70C22 44 34 30 48 27" w={5} c={EMPTY} /><Ink d="M34 78C36 62 42 52 50 47" w={5} c={EMPTY} /><MiniTile x={60} y={38} s={34} a={24} pips={[0, 4, 5]} /><Plus x={72} y={70} /></>,
  snackdrawer: () => <><rect x="17" y="24" width="66" height="50" rx="7" fill={INK} /><Crumb x={36} y={36} s={20} a={-14} /><Crumb x={63} y={35} s={21} a={18} /><Crumb x={50} y={29} s={19} a={5} /><rect x="13" y="43" width="74" height="33" rx="7" fill={PINK_DARK} /><rect x="13" y="43" width="74" height="28" rx="7" fill={PINK} /><rect x="39" y="52" width="22" height="9" rx="4.500" fill="#FFFFFF" /></>,
  choosy: (id) => <><MiniTile x={29} y={58} s={28} a={-14} pips={[4]} c={EMPTY} /><MiniTile x={71} y={58} s={28} a={14} pips={[4]} c={EMPTY} /><Gp id={id} k={3} p={[['b', 50, 40, 20, 21, 7]]} /><Eyes x={50} y={36} g={7} r={5.5} /><Smile x={50} y={46} w={11} /><Plus x={72} y={70} r={12} /></>,
  thickskin: (id) => <><path d="M50 12L82 23V46C82 66 68 78 50 85C32 78 18 66 18 46V23Z" fill={INK} stroke={INK} stroke-width="4" stroke-linejoin="round" /><Gp id={id} k={8} p={[['c', 50, 47, 23], ['b', 50, 38, 23, 14, 8]]} rim={6} /><Eyes x={50} y={44} g={8} r={6} /><Ink d="M43 57H57" w={4} /></>,
  stretchy: (id) => <><Gp id={id} k={14} p={[['c', 26, 44, 15], ['c', 75, 44, 15], ['l', 26, 44, 75, 44, 5]]} /><Eyes x={26} y={42} g={5.5} r={5} dx={-0.5} /><Ink d="M20 74H80M28 66L19 74L28 82M72 66L81 74L72 82" w={5} /></>,
  starter: (id) => <><Gp id={id} k={5} p={[['l', 54, 26, 54, 66, 11], ['l', 53, 25, 39, 35, 9, 7], ['l', 38, 71, 69, 71, 9]]} /><Eyes x={54} y={33} g={5} r={4.6} /><Star x={77} y={30} s={24} f={INK} /><Star x={24} y={56} s={18} f={INK} /></>,
  cornered: (id) => <><Grid skip={(x, y) => x !== 1 && y !== 1} />{[[30, 28], [70, 28], [30, 68], [70, 68]].map(([x, y], i) => <Gp key={i} id={`${id}${i}`} p={[['c', x, y, 12]]} />)}<Eyes x={30} y={28} g={4.5} r={4} dx={0.8} dy={0.8} /><Eyes x={70} y={28} g={4.5} r={4} dx={-0.8} dy={0.8} /><Eyes x={30} y={68} g={4.5} r={4} dx={0.8} dy={-0.8} /><Eyes x={70} y={68} g={4.5} r={4} dx={-0.8} dy={-0.8} /></>,

  bighand: () => <><Glyph g="shove" x={48} y={50} s={74} f={PINK_DARK} /><Glyph g="shove" x={47} y={47} s={74} f={PINK} /><MiniTile x={50} y={62} s={22} a={-6} pips={[4]} /><Plus x={77} y={73} r={11} /></>,
  onemore: () => <><MiniTile x={44} y={44} s={46} a={-8} pips={[1, 3, 4, 5]} /><Plus x={70} y={68} r={16} /></>,
  roller: (id) => <><Glyph g="spinR" x={50} y={47} s={76} /><Gp id={id} p={[['c', 50, 49, 15.5]]} /><Star x={50} y={49} s={24} /></>,
  pusher: (id) => <><Glyph g="shove" x={34} y={49} s={50} /><Gp id={id} p={[['c', 70, 48, 17]]} /><Star x={70} y={48} s={27} /></>,
  puller: (id) => <><Glyph g="slurp" x={35} y={49} s={52} /><Ink d="M58 26L74 34M60 38L68 42" w={4.5} c={EMPTY} /><Gp id={id} p={[['c', 71, 60, 15]]} /><Star x={71} y={60} s={24} /></>,
  oneeighty: () => <><Glyph g="spinR" x={50} y={47} s={78} f={INK} /><Glyph g="spinR" x={50} y={48.5} s={41} f={PINK} /></>,
  force: () => <><Glyph g="shove" x={29} y={49} s={42} /><Ink d="M50 34L61 48L50 62M65 34L76 48L65 62" w={7.5} c={PINK} /><rect x="82" y="22" width="7" height="52" rx="3.500" fill={INK} /></>,
  vacuum: (id) => <><Gp id={id} p={[['c', 34, 48, 21]]} /><path d="M36 48L62 30V66Z" fill={PORCELAIN} stroke={PORCELAIN} stroke-width="3" stroke-linejoin="round" /><Ink d="M37 47L54 33M37 49L54 63" w={4} c={PINK_DARK} /><circle cx="32" cy="37" r="5.500" fill="#FFFFFF" /><circle cx="34" cy="37" r="3.400" fill={INK} /><g fill={INK}><rect x="47" y="42" width="11" height="11" rx="3" /><rect x="62" y="42" width="11" height="11" rx="3" /><rect x="77" y="42" width="11" height="11" rx="3" /></g></>,
  detonator: () => <><Burst x={50} y={48} r={26} n={8} q={0.7} /><Bomb x={50} y={48} r={15} /><g fill={INK}>{[0, 90, 180, 270].map((a) => <path key={a} d="M50 12L57 20H43Z" transform={`rotate(${a} 50 48)`} stroke={INK} stroke-width="3" stroke-linejoin="round" />)}</g></>,
  regrowth: (id) => <><MiniTile x={50} y={68} s={30} /><path d="M36 60L46 66L50 60L56 70L65 62" fill="none" stroke={INK} stroke-width="4" stroke-linejoin="round" /><Gp id={id} k={5} p={[['l', 50, 66, 50, 38, 5], ['e', 35, 34, 16, 10, 28], ['e', 66, 28, 17, 11, -32]]} /><Eyes x={66} y={28} g={5} r={4.2} /></>,
  lucky: (id) => <><Ink d="M52 56Q56 74 68 82" w={7} c={PINK_DARK} />{[0, 90, 180, 270].map((a) => <g key={a} transform={`rotate(${a} 50 45)`}><Gp id={`${id}${a}`} rim={3} p={LEAF} k={3} /></g>)}<circle cx="50" cy="45" r="13" fill={PINK} /><Eyes x={50} y={44} g={6} r={5} /><Smile x={50} y={52} w={8} /></>,
  lefthandpath: (id) => <><MiniTile x={31} y={34} s={30} a={-8} /><Ink d="M25 28L37 40M37 28L25 40" w={4.5} /><MiniTile x={62} y={58} s={42} a={6} /><g transform="rotate(6 62 58)">{[[50, 46], [62, 58], [74, 70]].map(([x, y], i) => <Gp key={i} id={`${id}${i}`} rim={2.4} p={[['c', x, y, 7]]} />)}</g></>,
  loner: (id) => <><circle cx="50" cy="48" r="32" fill="none" stroke={EMPTY} stroke-width="5" stroke-dasharray="7 9.700" stroke-linecap="round" /><Gp id={id} k={8} p={[['c', 50, 50, 17], ['l', 50, 42, 53, 28, 9, 3]]} /><Eyes x={50} y={48} g={6.5} r={5.5} dx={0.7} /><Ink d="M46 59H54" w={3} /></>,
  fusewarm: (id) => <><Gp id={id} k={6} p={[['c', 50, 52, 25], ['l', 40, 40, 34, 16, 13, 2], ['l', 54, 36, 56, 9, 14, 2], ['l', 64, 42, 74, 24, 11, 2]]} /><Bomb x={50} y={57} r={17} /></>,
  crumbtrail: (id) => <><Crumb x={22} y={72} s={16} a={-10} /><Crumb x={40} y={77} s={16} a={20} /><Crumb x={30} y={54} s={15} a={8} /><Gp id={id} k={9} p={[['c', 60, 39, 21], ['l', 60, 46, 47, 60, 12, 5]]} /><Eyes x={63} y={36} g={7} r={5.5} dx={0.6} dy={-0.4} /><Smile x={65} y={46} /></>,

  extrapop: (id) => <><Gp id={id} k={9} p={[['c', 46, 45, 18], ['l', 46, 45, 46, 14, 9, 5], ['l', 46, 45, 17, 32, 9, 5], ['l', 46, 45, 22, 68, 9, 6], ['l', 46, 45, 50, 78, 9, 5], ['l', 46, 45, 78, 28, 9, 6], ['c', 80, 47, 4], ['c', 29, 17, 3.5]]} /><Eyes x={46} y={43} g={7} r={6} /><Plus x={72} y={68} r={14} /></>,
  starchild: (id) => <><g transform="translate(14 11) scale(.72)"><Goo d={ZING} c={PINKS} id={id} rim={5} shift={5} /></g><Eyes x={50} y={46} g={5.5} r={5} /><Smile x={50} y={53} w={7} /><Star x={77} y={24} s={18} f={INK} /><Star x={24} y={73} s={15} f={INK} /></>,
  fizzician: (id) => <><path d="M41 14H59M44 16V34L24 68Q19 80 32 80H68Q81 80 76 68L56 34V16" fill="#FFFFFF" stroke={INK} stroke-width="6" stroke-linejoin="round" stroke-linecap="round" /><Gp id={id} k={6} p={[['l', 34, 68, 66, 68, 8.5], ['e', 50, 60, 16, 9]]} /><Bomb x={50} y={63} r={10} /><circle cx="50" cy="42" r="3.500" fill={PINK} /><circle cx="68" cy="26" r="5" fill={PINK} /><circle cx="76" cy="14" r="3" fill={PINK} /></>,
  defuse: (id) => <><Bomb x={33} y={60} r={18} /><Ink d="M45 45L51 38" w={5} /><Ink d="M50 24L42 32M64 46L56 52" w={4.5} c={EMPTY} /><Gp id={id} p={[['c', 68, 32, 17]]} /><Star x={68} y={32} s={27} /></>,
  danger: () => <><Burst x={50} y={48} r={36} n={11} q={0.72} /><Star x={50} y={48} s={62} f={INK} /><circle cx="50" cy="48" r="8" fill="none" stroke="#FFFFFF" stroke-width="3.600" /></>,
  aftershock: (id) => <><MiniTile x={19} y={44} s={21} a={-24} pips={[4]} c={EMPTY} /><MiniTile x={81} y={44} s={21} a={24} pips={[4]} c={EMPTY} /><Ink d="M35 31Q27 48 35 65M65 31Q73 48 65 65" w={5.5} /><Gp id={id} k={8} p={[['e', 50, 50, 11, 13], ['l', 50, 42, 50, 28, 6, 3], ['l', 44, 60, 40, 70, 5, 3], ['l', 56, 60, 60, 70, 5, 3]]} rim={3} /><Eyes x={50} y={47} g={5} r={4.4} /></>,
  splitter: (id) => <><Ink d="M50 50V40M42 55L34 60M58 55L66 60" w={5} />{[[50, 25], [27, 66], [73, 66]].map(([x, y], i) => <g key={i}><Gp id={`${id}${i}`} p={[['c', x, y, 14]]} /><Eyes x={x} y={y - 1} g={5} r={4.4} dx={(x - 50) / 23} dy={i ? 0.6 : -0.6} /></g>)}</>,
  snowball: (id) => <><Gp id={`${id}0`} rim={2.6} p={[['c', 21, 27, 7]]} /><Gp id={`${id}1`} rim={3} p={[['c', 37, 37, 11.5]]} /><Gp id={`${id}2`} p={[['c', 63, 57, 21]]} /><Eyes x={65} y={55} g={7.5} r={6} dx={0.5} dy={0.5} /><Smile x={67} y={66} /><Ink d="M22 50L34 60M44 21L58 27" w={4.5} c={EMPTY} /></>,
  twins: (id) => <>{[[35, 40], [64, 57]].map(([x, y], i) => <g key={i}><rect x={x - 21} y={y - 21} width="42" height="42" rx="10" fill={PORCELAIN} /><Gp id={`${id}${i}`} k={3} p={[['b', x, y, 18, 18, 7]]} /><Eyes x={x} y={y - 2} g={6.5} r={5.2} /><Smile x={x} y={y + 7} /></g>)}</>,
  bigbang: () => <><circle cx="50" cy="48" r="34" fill={INK} /><Burst x={50} y={48} r={27} n={12} q={0.55} /><circle cx="50" cy="48" r="10" fill="#FFFFFF" /><g fill="#FFFFFF"><circle cx="26" cy="36" r="2.200" /><circle cx="72" cy="28" r="2.600" /><circle cx="75" cy="61" r="2" /><circle cx="32" cy="71" r="2.400" /></g></>,
  greed: (id) => <><MiniTile x={36} y={27} s={26} a={-14} pips={[4]} /><MiniTile x={64} y={27} s={26} a={14} pips={[0, 8]} /><Gp id={id} k={9} p={[['e', 50, 61, 27, 20], ['l', 28, 56, 22, 36, 8, 6], ['l', 72, 56, 78, 36, 8, 6]]} /><Eyes x={50} y={53} g={8} r={5.5} dy={-0.9} /><path d="M37 63H63Q61 76 50 76T37 63Z" fill={INK} /><path d="M46 70H56V77Q51 82 46 77Z" fill={PINK_LIGHT} /></>,

  megagoo: (id) => <><Grid skip={(x, y) => x === y || (x === 2 && y === 0)} /><Gp id={id} k={10} p={[['c', 30, 28, 12], ['c', 50, 48, 13], ['c', 70, 68, 12], ['l', 30, 28, 70, 68, 7], ['c', 70, 28, 11], ['l', 50, 48, 70, 28, 6]]} /><Eyes x={50} y={47} g={6} r={5} /></>,
  perpetual: (id) => <><g><Gp id={id} k={4} p={[...loop(31, 1), ...loop(69, -1)]} /></g><Eyes x={50} y={46} g={6} r={5} /><Star x={31} y={48} s={13} f={INK} /><Star x={69} y={48} s={13} f={INK} /></>,
  goldengoo: (id) => <><Crumb x={26} y={72} s={17} a={-8} /><Crumb x={74} y={72} s={17} a={10} /><Crumb x={50} y={79} s={16} /><Gp id={id} k={9} p={[['e', 50, 52, 23, 19], ['l', 32, 58, 28, 66, 6, 4], ['l', 68, 58, 72, 66, 6, 4]]} /><path d="M31 38L27 17L40 26L50 12L60 26L73 17L69 38Q50 31 31 38Z" fill={CRUMB} stroke="#7A4519" stroke-width="4" stroke-linejoin="round" /><circle cx="50" cy="26" r="3" fill="#FFE0B8" /><Eyes x={50} y={50} g={8} r={6} /><Smile x={50} y={61} w={11} /></>,
};
const LEAF: Prim[] = [['l', 53, 42, 61, 19, 2, 10.5], ['l', 53, 42, 76, 34, 2, 10.5]];
function loop(x: number, s: number): Prim[] {
  const pts = Array.from({ length: 17 }, (_, i) => { const a = (i * Math.PI) / 8; return [x + Math.cos(a) * 16 * s, 48 + Math.sin(a) * 15] as const; });
  return pts.slice(1).map((p, i): Prim => ['l', pts[i][0], pts[i][1], p[0], p[1], 7]);
}

export function MutationIcon({ id, size = 48, class: cls }: { id: MutationId; size?: number; class?: string }) {
  const uid = useUid();
  const rarity = rarityOf[id];
  const c = RARITY_COLORS[rarity];
  return (
    <svg class={cx('oz-art', cls)} width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      <path d={TOKEN[rarity]} fill={c.band} transform="translate(0 5)" />
      <path d={TOKEN[rarity]} fill={c.rim} />
      <path d={TOKEN[rarity]} fill={PORCELAIN} transform="translate(50 48) scale(.86) translate(-50 -48)" />
      <g transform={rarity === 'uncommon' ? undefined : 'translate(50 48) scale(.92) translate(-50 -48)'}>{ART[id](uid)}</g>
    </svg>
  );
}
