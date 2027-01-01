import type { ComponentChildren } from 'preact';
import * as A from '/home/user/Cardinate/game/src/art/index.ts';
import { fuse, type Prim } from '/home/user/Cardinate/game/src/art/sdf.ts';
import { Eye, Mouth, Shine, Tear, type Mood } from '/home/user/Cardinate/game/src/art/kit.tsx';
import { ZING } from '/home/user/Cardinate/game/src/art/glyphs.ts';
export { Eye, Mouth, Shine, Tear, fuse, ZING, A };
export type { Prim, Mood };
export const INK = '#2A1533', SOFT = '#6B4D7D', RUB = '#FFC21A', RUBD = '#D98F00';
export const C = { wall: '#0B6E6E', hi: '#0F7B79', hi2: '#138583', grout: '#085F5F', deep: '#075454', deeper: '#053F41', por: '#EAF6EF', band: '#B9DCD2', band2: '#86BDB1', sky: '#BFE6F5', sky2: '#9AD0E6', chrome: '#D3E6EA', chromeD: '#8DB4BE', chromeK: '#3F7480', lilac: '#CDB9EE', lilacD: '#A48CD0', plum: '#7A3E78', plumD: '#542656' };
export const G = { goo: '#FF3D8B', dark: '#C4125C', light: '#FF9CC4' };
let n = 0; export const uid = () => `st${n++}-`;
const rnd = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
export { rnd };
export const rr = (x: number, y: number, w: number, h: number, r: number) => `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;

export const T = ({ x, y, s = 16, c = INK, a = 'middle', f = 'Bagel Fat One', children, r = 0, ls = 0 }: any) => <text x={x} y={y} font-family={f} font-size={s} fill={c} text-anchor={a} letter-spacing={ls} transform={r ? `rotate(${r} ${x} ${y})` : undefined}>{children}</text>;
export const Spark = ({ x, y, s = 20, c = '#FFFFFF', r = 0 }: any) => <path d={ZING} fill={c} transform={`translate(${x} ${y}) rotate(${r}) scale(${s / 100}) translate(-50 -50)`} />;

/** solid with a hard darker band lower right */
export function Solid({ d, c, dark, sx = 5, sy = 8, children }: { d: string; c: string; dark: string; sx?: number; sy?: number; children?: ComponentChildren }) {
  const id = uid();
  return <><clipPath id={id}><path d={d} /></clipPath><g clip-path={`url(#${id})`}><path d={d} fill={c} /><path d={`M-999-999H1999V1999H-999Z${d}`} fill={dark} fill-rule="evenodd" transform={`translate(${-sx} ${-sy})`} />{children}</g></>;
}
/** goo of any size */
export function BG({ d, c = G, rim = 7, shift = 10, children }: { d: string; c?: typeof G; rim?: number; shift?: number; children?: ComponentChildren }) {
  const id = uid(), o = `M-999-999H1999V1999H-999Z${d}`;
  return <><clipPath id={id}><path d={d} /></clipPath><g clip-path={`url(#${id})`}><path d={d} fill={c.goo} /><path d={o} fill={c.dark} opacity=".38" fill-rule="evenodd" transform={`translate(${-shift * 0.7} ${-shift * 1.1})`} /><path d={o} fill={c.light} fill-rule="evenodd" transform={`translate(${shift} ${shift})`} />{children}<path d={d} fill="none" stroke={c.dark} stroke-width={rim * 2} stroke-linejoin="round" /></g></>;
}
const FOOT: Record<string, number> = { squeegee: 190, sponge: 190, spritz: 188, tumbles: 192, feather: 197, hoover: 194, plunger: 192, inspector: 194, blip: 192, gulp: 196, twirl: 192, mimi: 197, sparky: 192, shuv: 194, peep: 194, boomer: 196, freckle: 190, slick: 198, nib: 193, dot: 196, blob: 192 };
const WIDE: Record<string, number> = { squeegee: 52, sponge: 74, spritz: 52, tumbles: 72, feather: 24, hoover: 96, plunger: 84, inspector: 58, blip: 52, freckle: 88, blob: 66 };
interface ChP { id: string; x: number; y: number; s: number; mood?: any; sx?: number; sy?: number; r?: number; flip?: boolean; shadow?: string | false; sw?: number; clean?: boolean }
export function Ch({ id, x, y, s, mood = 'idle', sx = 1, sy = 1, r = 0, flip, shadow = '#032F31', sw = 1, clean }: ChP) {
  const k = s / 200, f = FOOT[id] ?? 192;
  const cl = ['squeegee', 'sponge', 'spritz', 'tumbles', 'feather', 'hoover', 'plunger', 'inspector'].includes(id);
  return <g class={clean ? 'clean' : undefined}>
    {shadow && <ellipse cx={x} cy={y} rx={(WIDE[id] ?? 60) * k * sx * 1.22 * sw} ry={Math.max(2.5, 11 * k)} fill={shadow} opacity=".34" />}
    <g transform={`translate(${x} ${y}) rotate(${r}) scale(${(flip ? -1 : 1) * k * sx} ${k * sy}) translate(-100 ${-f})`}>
      {cl ? <A.Cleaner id={id as any} size={200} mood={mood} /> : id === 'blob' ? <A.GooBlob size={200} mood={mood} /> : <A.Oozling id={id as any} size={200} mood={mood} />}
    </g></g>;
}

/* ---------- walls and floors ---------- */
export function Wall({ y0 = 0, y1 = 600, s = 48, x0 = -10, seed = 1, brick = false, c = C.wall }: any) {
  const out: any[] = [], g = Math.max(2, s * 0.06);
  let row = 0;
  for (let y = y0; y < y1; y += s, row++) for (let x = x0 - (brick && row % 2 ? s : 0); x < 400; x += brick ? s * 2 : s) {
    const w = brick ? s * 2 : s, v = rnd(seed + row * 31 + Math.round(x));
    const h = Math.min(s, y1 - y);
    out.push(<rect x={x + g / 2} y={y + g / 2} width={w - g} height={Math.max(0, h - g)} rx={s * 0.08} fill={v > 0.86 ? C.hi2 : v > 0.55 ? C.hi : v < 0.12 ? '#0A6767' : c} />);
    if (v > 0.8 && h === s) out.push(<path d={`M${x + s * 0.18} ${y + s * 0.46}V${y + s * 0.26}Q${x + s * 0.18} ${y + s * 0.18} ${x + s * 0.26} ${y + s * 0.18}H${x + s * 0.5}`} stroke="#2E9A95" stroke-width={s * 0.055} stroke-linecap="round" fill="none" />);
  }
  return <g><rect x="-10" y={y0} width="410" height={y1 - y0} fill={C.grout} />{out}</g>;
}
/** checker floor in perspective; horizon is above y0 */
export function Floor({ y0, y1 = 850, vx = 195, hy, rows = 5, w = 96, a = C.por, b = C.band, line = C.band2, skip = [] }: any) {
  // depth rows: y = hy + H / z
  const H = (y1 - hy), z0 = 1, zN = H / (y0 - hy), out: any[] = [];
  const Y = (k: number) => hy + H / (z0 + (zN - z0) * (k / rows)), X = (i: number, k: number) => vx + (i * w * H / (z0 + (zN - z0) * (k / rows))) / H;
  const m = Math.ceil(230 / w * zN) + 1;
  for (let k = 0; k < rows; k++) for (let i = -m; i < m; i++) {
    const pts = [[X(i, k), Y(k)], [X(i + 1, k), Y(k)], [X(i + 1, k + 1), Y(k + 1)], [X(i, k + 1), Y(k + 1)]];
    if (Math.max(...pts.map(p => p[0])) < -20 || Math.min(...pts.map(p => p[0])) > 410) continue;
    const gone = skip.some(([a, b]: number[]) => a === i && b === k);
    const d = 'M' + pts.map(p => p.map(v => v.toFixed(1)).join(' ')).join('L') + 'Z';
    out.push(<path d={d} fill={gone ? C.deep : (i + k) & 1 ? a : b} stroke={line} stroke-width="1.6" stroke-linejoin="round" />);
    if (gone) out.push(<path d={`M${pts[3][0]} ${pts[3][1]}L${pts[2][0]} ${pts[2][1]}L${pts[2][0] - 2} ${pts[2][1] + 9}L${pts[3][0] + 2} ${pts[3][1] + 9}Z`} fill={C.deeper} />);
  }
  return <g>{out}</g>;
}
export const Skirting = ({ y, h = 22 }: any) => <g><rect x="-10" y={y} width="410" height={h} fill={C.por} /><rect x="-10" y={y + h * 0.62} width="410" height={h * 0.38} fill={C.band} /><rect x="-10" y={y + h} width="410" height="5" fill={C.band2} /></g>;
export const Dado = ({ y, h = 16 }: any) => <g><rect x="-10" y={y} width="410" height={h} fill={C.band} /><rect x="-10" y={y} width="410" height={h * 0.55} fill={C.por} /><rect x="-10" y={y + h} width="410" height="4" fill={C.deep} /></g>;
export const Cornice = ({ y = 0, h = 34 }: any) => <g><rect x="-10" y={y} width="410" height={h} fill={C.band} /><rect x="-10" y={y} width="410" height={h * 0.6} fill={C.por} />{Array.from({ length: 21 }, (_, i) => <rect x={i * 20 - 6} y={y + h * 0.66} width="10" height={h * 0.34} rx="2" fill={C.por} />)}<rect x="-10" y={y + h} width="410" height="6" fill={C.deep} /></g>;
export const Shaft = ({ d, o = 0.1 }: any) => <path d={d} fill="#FFFFFF" opacity={o} />;

/* ---------- set pieces ---------- */
const GLOVE = fuse([['b', 60, 104, 30, 26, 14], ['l', 38, 92, 32, 44, 9], ['l', 53, 84, 51, 28, 9.5], ['l', 69, 84, 72, 30, 9.5], ['l', 84, 92, 91, 48, 8.5], ['l', 86, 116, 112, 92, 11, 9], ['b', 60, 140, 26, 20, 6]], 5, [], 160, 2);
/** the Golden Glove: a rubber glove on a plinth. x,y = bottom centre, h = height */
export function Glove({ x, y, h = 70, n: no, tilt = 0, splat }: any) {
  const k = h / 190;
  return <g transform={`translate(${x} ${y}) rotate(${tilt}) scale(${k}) translate(-60 -190)`}>
    <Solid d={GLOVE} c={RUB} dark={RUBD} sx={6} sy={5}><path d="M32 128H90" stroke={RUBD} stroke-width="6" stroke-linecap="round" /></Solid>
    <path d="M44 60L46 40" stroke="#FFE38A" stroke-width="6" stroke-linecap="round" transform="translate(-6 0)" />
    <rect x="28" y="150" width="64" height="12" rx="5" fill={SOFT} /><path d="M24 160H96L102 190H18Z" fill={INK} />
    {no && <text x="60" y="183" font-family="Bagel Fat One" font-size="22" fill="#fff" text-anchor="middle">{no}</text>}
  </g>;
}
export const Shelf = ({ x, y, w }: any) => <g><path d={`M${x + 14} ${y + 10}v16q0 6 6 2l12-18ZM${x + w - 14} ${y + 10}v16q0 6-6 2l-12-18Z`} fill={C.band2} /><rect x={x} y={y + 14} width={w} height="6" fill={C.deep} opacity=".55" /><rect x={x} y={y} width={w} height="14" rx="4" fill={C.band} /><rect x={x} y={y} width={w} height="8" rx="4" fill={C.por} /></g>;
export function DaysSign({ x, y, w = 150, digits = '10,957', title = ['DAYS SINCE', 'LAST DRIP'], c = INK, r = 0, flip = false }: any) {
  const h = w * 0.62;
  return <g transform={`translate(${x} ${y}) rotate(${r}) scale(${w / 150})`}>
    <path d="M30 0L75-20L120 0" fill="none" stroke={C.chromeD} stroke-width="3" /><circle cx="75" cy="-20" r="4" fill={C.chrome} />
    <path d={rr(4, 5, 150, 94, 10)} fill={C.deeper} opacity=".5" />
    <rect width="150" height="94" rx="10" fill={C.band} /><rect width="150" height="89" rx="10" fill={C.por} />
    <path d="M10 0H140Q150 0 150 10V38H0V10Q0 0 10 0Z" fill={INK} />
    <T x="75" y="17" s={14} c="#fff">{title[0]}</T><T x="75" y="32" s={14} c="#fff">{title[1]}</T>
    {[...digits].length > 2 ? <T x="75" y="76" s={36} c={c}>{digits}</T> : <g><rect x="48" y="43" width="54" height="42" rx="6" fill={G.goo} /><T x="75" y="78" s={40} c="#fff">{digits}</T></g>}
  </g>;
}
export function Window({ x, y, w = 120, h = 170 }: any) {
  const id = uid();
  return <g transform={`translate(${x} ${y})`}>
    <rect x="5" y="7" width={w} height={h} rx="8" fill={C.deep} opacity=".6" /><rect width={w} height={h} rx="8" fill={C.por} /><rect x="9" y="9" width={w - 18} height={h - 20} rx="4" fill={C.sky} />
    <clipPath id={id}><rect x="9" y="9" width={w - 18} height={h - 20} rx="4" /></clipPath>
    <g clip-path={`url(#${id})`}>
      <g fill="#fff"><ellipse cx={w * 0.3} cy={h * 0.24} rx="18" ry="8" /><ellipse cx={w * 0.42} cy={h * 0.2} rx="13" ry="9" /><ellipse cx={w * 0.8} cy={h * 0.38} rx="17" ry="7" /></g>
      <path d={`M0 ${h * 0.74}Q${w * 0.3} ${h * 0.62} ${w * 0.6} ${h * 0.72}T${w} ${h * 0.68}V${h}H0Z`} fill="#5FB59A" /><rect y={h * 0.8} width={w} height="60" fill="#2E8C72" />
      {/* duck topiary */}
      <g transform={`translate(${w * 0.66} ${h * 0.8}) scale(.55)`} fill="#1F7460"><rect x="-5" y="-14" width="10" height="22" /><path d="M-38-38Q-36-8 0-10Q34-10 32-40Q20-34 8-40Q16-50 12-62Q6-74-8-72Q-22-70-22-54L-34-50L-22-46Q-24-36-38-38Z" transform="scale(-1 1)" /></g>
    </g>
    <rect x={w / 2 - 4} y="6" width="8" height={h - 16} fill={C.por} /><rect x="6" y={h * 0.42} width={w - 12} height="8" fill={C.por} /><rect x="6" y={h * 0.42 + 8} width={w - 12} height="3" fill={C.band} />
    <rect x="-8" y={h - 8} width={w + 16} height="14" rx="5" fill={C.band} /><rect x="-8" y={h - 8} width={w + 16} height="8" rx="4" fill={C.por} />
  </g>;
}
export function Mirror({ x, y, rx = 46, ry = 60, children }: any) {
  const id = uid();
  return <g transform={`translate(${x} ${y})`}>
    <ellipse cx="4" cy="7" rx={rx + 11} ry={ry + 11} fill={C.deep} opacity=".6" /><ellipse rx={rx + 11} ry={ry + 11} fill={C.band} /><ellipse cx="-1.500" cy="-3" rx={rx + 9} ry={ry + 8} fill={C.por} />
    {Array.from({ length: 16 }, (_, i) => { const a = i / 16 * Math.PI * 2; return <circle cx={Math.cos(a) * (rx + 10)} cy={Math.sin(a) * (ry + 10)} r="4.500" fill={C.por} />; })}
    <ellipse rx={rx} ry={ry} fill={C.sky} /><clipPath id={id}><ellipse rx={rx} ry={ry} /></clipPath>
    <g clip-path={`url(#${id})`}>{children}<path d={`M${-rx} ${ry * 0.2}L${rx * 0.2} ${-ry}H${rx * 0.55}L${-rx} ${ry * 0.75}ZM${-rx * 0.5} ${ry}L${rx} ${-ry * 0.6}V${-ry * 0.38}L${-rx * 0.28} ${ry}Z`} fill="#FFFFFF" opacity=".4" /></g>
  </g>;
}
/** roll-top bath. x,y = floor centre, w = width */
export function Bath({ x, y, w = 260, children, front, shadow = true }: any) {
  const k = w / 260;
  return <g transform={`translate(${x} ${y}) scale(${k}) translate(-130 -140)`}>
    {shadow && <ellipse cx="130" cy="140" rx="120" ry="9" fill="#032F31" opacity=".34" />}
    {children}
    <path d="M52 108Q38 122 46 132Q40 140 30 138Q48 148 60 138Q68 126 74 112ZM208 108Q222 122 214 132Q220 140 230 138Q212 148 200 138Q192 126 186 112Z" fill={C.chromeD} />
    <Solid d="M14 22H246C246 78 226 124 186 124H74C34 124 14 78 14 22Z" c={C.por} dark={C.band} sx={9} sy={13}><path d="M30 34Q34 74 56 98" stroke="#FFFFFF" stroke-width="8" stroke-linecap="round" fill="none" /></Solid>
    <rect x="0" y="6" width="260" height="22" rx="11" fill={C.band} /><rect x="0" y="6" width="260" height="14" rx="7" fill="#FFFFFF" />
    {front}
  </g>;
}
export const Post = ({ x, y, h = 92 }: any) => <g><ellipse cx={x} cy={y} rx="17" ry="5" fill="#032F31" opacity=".34" /><ellipse cx={x} cy={y - 2} rx="14" ry="5" fill={C.chromeD} /><rect x={x - 4} y={y - h} width="8" height={h - 3} fill={C.chrome} /><rect x={x + 1} y={y - h} width="3" height={h - 3} fill={C.chromeD} /><circle cx={x} cy={y - h} r="8" fill={C.chrome} /><circle cx={x - 2.5} cy={y - h - 2.5} r="2.500" fill="#fff" /></g>;
export const Rope = ({ x1, x2, y, y2 = y, sag = 26 }: any) => <g fill="none" stroke-linecap="round"><path d={`M${x1} ${y}Q${(x1 + x2) / 2} ${(y + y2) / 2 + sag * 2} ${x2} ${y2}`} stroke={C.plumD} stroke-width="9" /><path d={`M${x1} ${y - 1.5}Q${(x1 + x2) / 2} ${(y + y2) / 2 + sag * 2 - 1.5} ${x2} ${y2 - 1.5}`} stroke={C.plum} stroke-width="5.500" /></g>;
export const Plate = ({ x, y, w, h = 24, children, r = 0, s = 14, c = INK, bg = C.por }: any) => <g transform={`translate(${x} ${y}) rotate(${r})`}><rect x={-w / 2} y={-h / 2 + 3} width={w} height={h} rx="5" fill={C.band} /><rect x={-w / 2} y={-h / 2} width={w} height={h} rx="5" fill={bg} /><T x={0} y={s * 0.36} s={s} c={c}>{children}</T></g>;
export const Bulb = ({ x, y0 = 0, y }: any) => <g><path d={`M${x} ${y0}V${y - 30}`} stroke={C.deeper} stroke-width="3" />
  <path d={`M${x - 44} ${y}Q${x - 40} ${y - 32} ${x} ${y - 32}T${x + 44} ${y}Z`} fill={C.por} /><path d={`M${x + 12} ${y - 31}Q${x + 41} ${y - 27} ${x + 44} ${y}H${x + 20}Q${x + 24} ${y - 20} ${x + 12} ${y - 31}Z`} fill={C.band} /><ellipse cx={x} cy={y} rx="44" ry="6" fill="#FFF8DE" /></g>;
export const Towels = ({ x, y, a = 'LOOK', b = "DON'T" }: any) => <g><path d={`M${x - 60} ${y}H${x + 60}`} stroke={C.deep} stroke-width="8" transform="translate(2 6)" /><path d={`M${x - 62} ${y}H${x + 62}`} stroke={C.chrome} stroke-width="7" stroke-linecap="round" />
  {[[x - 54, a, C.lilac, C.lilacD], [x + 4, b, C.sky, C.sky2]].map(([tx, t, c, d]: any) => <g><path d={rr(tx, y - 6, 50, 84, 5)} fill={c} /><path d={`M${tx} ${y + 58}H${tx + 50}V${y + 66}H${tx}Z`} fill={d} /><path d={`M${tx + 40} ${y - 6}H${tx + 45}Q${tx + 50} ${y - 6} ${tx + 50} ${y}V${y + 73}Q${tx + 50} ${y + 78} ${tx + 45} ${y + 78}H${tx + 40}Z`} fill={d} opacity=".6" /><T x={tx + 23} y={y + 32} s={13.5}>{t}</T></g>)}</g>;
export const Bottles = ({ x, y, k = 1 }: any) => <g transform={`translate(${x} ${y}) scale(${k})`}>
  <rect x="0" y="-44" width="20" height="44" rx="5" fill={C.lilac} /><rect x="13" y="-44" width="7" height="44" rx="3" fill={C.lilacD} /><rect x="5" y="-54" width="10" height="11" rx="2" fill={C.por} /><rect x="3" y="-30" width="14" height="14" rx="2" fill={C.por} />
  <path d="M28 0V-26Q28-34 36-34H42Q50-34 50-26V0Z" fill={C.sky} /><rect x="34" y="-44" width="10" height="11" fill={C.por} /><path d="M39-44V-50H28" stroke={C.por} stroke-width="5" fill="none" stroke-linecap="round" /><path d="M44 0V-34Q50-33 50-26V0Z" fill={C.sky2} />
  <rect x="58" y="-16" width="30" height="16" rx="7" fill={C.por} /><rect x="58" y="-7" width="30" height="7" rx="3.500" fill={C.band} /></g>;
export const Fern = ({ x, y, k = 1 }: any) => <g transform={`translate(${x} ${y}) scale(${k})`}><g fill="none" stroke="#2FA37E" stroke-width="9" stroke-linecap="round"><path d="M0-26Q-6-60-32-62M0-26Q2-70-10-84M0-26Q10-66 30-70M0-26Q16-46 38-42M0-26Q-18-42-36-36" /></g><g fill="none" stroke="#1F7C60" stroke-width="3" stroke-linecap="round"><path d="M0-26Q-6-58-28-61M0-26Q2-68-9-80M0-26Q10-62 27-68M0-26Q16-44 35-41" /></g><path d="M-20-30H20L15 0H-15Z" fill={C.por} /><path d="M8-30H20L15 0H5Z" fill={C.band} /><rect x="-23" y="-34" width="46" height="9" rx="4" fill={C.por} /></g>;
/** wall-mounted bath tap, spout to the left. x,y = spout mouth */
export const Tap = ({ x, y, k = 1, flip }: any) => <g transform={`translate(${x} ${y}) scale(${flip ? -k : k} ${k})`}>
  <path d="M0 0V-16Q0-38 24-38H76" fill="none" stroke={C.chromeK} stroke-width="25" stroke-linecap="butt" /><path d="M0 0V-16Q0-38 24-38H76" fill="none" stroke={C.chromeD} stroke-width="20" /><path d="M-4 0V-17Q-4-43 24-43H76" fill="none" stroke={C.chrome} stroke-width="10" /><path d="M-6-4V-18Q-5-45 24-45H60" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" />
  <rect x="-15" y="-7" width="30" height="9" rx="3" fill={C.chromeD} /><rect x="-15" y="-7" width="18" height="9" rx="3" fill={C.chrome} />
  <rect x="72" y="-60" width="12" height="44" rx="4" fill={C.chrome} /><rect x="79" y="-60" width="5" height="44" rx="2" fill={C.chromeD} />
  <rect x="35" y="-66" width="10" height="20" fill={C.chromeD} /><g fill={C.por}><rect x="16" y="-80" width="48" height="13" rx="6.500" /><circle cx="40" cy="-74" r="11" /></g><path d="M20-71H60" stroke={C.band} stroke-width="4" stroke-linecap="round" /><circle cx="40" cy="-75" r="5" fill={G.goo} /></g>;
export function splat(seed: number, r: number, arms = 9, drip = 0) { // centred at r*1.8
  const c = r * 1.9, p: Prim[] = [['c', c, c, r * 0.62]];
  for (let i = 0; i < arms; i++) { const a = (i + rnd(seed + i) * 0.6) / arms * Math.PI * 2, l = r * (0.75 + rnd(seed * 3 + i) * 0.75), e = r * (0.1 + rnd(seed * 7 + i) * 0.1); p.push(['l', c, c, c + Math.cos(a) * l, c + Math.sin(a) * l, r * 0.26, e]); if (rnd(seed + i * 5) > 0.4) p.push(['c', c + Math.cos(a) * l, c + Math.sin(a) * l, e * 1.5]); }
  return fuse(p, r * 0.25, [], c * 2, Math.max(1.6, r / 28));
}
export const Splat = ({ x, y, r, seed = 1, arms = 9, rot = 0, rim, shine = true }: any) => <g transform={`translate(${x} ${y}) rotate(${rot}) translate(${-r * 1.9} ${-r * 1.9})`}><BG d={splat(seed, r, arms)} rim={rim ?? Math.max(2.5, r * 0.07)} shift={r * 0.1} />{shine && <g transform={`translate(${r * 1.6} ${r * 1.6}) rotate(-35) scale(${r / 60})`}><Shine x={0} y={0} /></g>}</g>;
/** goo running down from an edge: list of [x, length, r] */
export function Drips({ y = 0, list, w = 420, top = 30, h }: any) {
  const p: Prim[] = [['b', w / 2 + 20, 20, w / 2 + 30, top, 4]];
  for (const [x, l, r] of list) { p.push(['l', x + 20, 20, x + 20, l, r * 1.15, r * 0.8], ['c', x + 20, l, r]); }
  return <g transform={`translate(-20 ${y - 20})`}><BG d={fuse(p, 14, [], Math.max(w + 40, h ?? 300), 3)} rim={4.5} shift={7} />{list.map(([x, l, r]: number[]) => <ellipse cx={x + 20 - r * 0.35} cy={l - r * 0.2} rx={r * 0.22} ry={r * 0.42} fill="#fff" />)}</g>;
}
export const Duck = A.Duck;
export const Frame = ({ children, bg = C.wall }: any) => <svg viewBox="0 0 390 844" width="390" height="844" style="display:block;overflow:hidden"><rect width="390" height="844" fill={bg} />{children}</svg>;

export const CSS = '.clean g:has(> path[fill="#FF3D8B"][stroke="#C4125C"]){display:none}';
