/** Room backdrops (one per world) and the tank interior. Large flat shapes in the room's own colours, no detail behind UI. */
import type { JSX } from 'preact';
import { WORLDS, type WorldTheme } from '../contract/theme';
import { fuse, lazy } from './sdf';
import { cx, useUid } from './kit';
import { Duck } from './tile';

/** straight-sided tile grid lines */
const Tiles = ({ c, y0, y1, s }: { c: string; y0: number; y1: number; s: number }) => {
  let d = '';
  for (let x = s / 2; x < 390; x += s) d += `M${x} ${y0}V${y1}`;
  for (let y = y0; y <= y1; y += s) d += `M0 ${y}H390`;
  return <path d={d} stroke={c} stroke-width="3" fill="none" />;
};

const suds = lazy(() => fuse([['c', 60, 70, 24], ['c', 92, 58, 28], ['c', 130, 66, 26], ['c', 166, 60, 24], ['c', 40, 84, 16], ['c', 190, 78, 18], ['b', 115, 90, 92, 16, 12]], 5, [], 240, 4));

const ROOMS: ((w: WorldTheme) => JSX.Element)[] = [
  // Bathroom: tub, shower, round mirror
  (w) => (
    <>
      <Tiles c={w.cell} y0={10} y1={200} s={38} />
      <circle cx="78" cy="78" r="42" fill={w.bgDeep} /><circle cx="78" cy="78" r="33" fill={w.cell} /><path d="M58 88L90 56M72 98L102 68" stroke={w.bg} stroke-width="8" stroke-linecap="round" />
      <path d="M338 0V60Q338 74 324 74H306" fill="none" stroke={w.bgDeep} stroke-width="13" /><path d="M276 92Q276 68 302 68T328 92Z" fill={w.bgDeep} />
      <g stroke={w.cell} stroke-width="6" stroke-linecap="round"><path d="M284 106V122M302 106V134M320 106V122" /></g>
      <rect y="206" width="390" height="54" fill={w.bgDeep} />
      <g transform="translate(166 92)"><path d={suds()} fill={w.tileBand} opacity=".5" /></g>
      <path d="M150 176H378V186C378 220 356 240 326 240H202C172 240 150 220 150 186Z" fill={w.cell} /><rect x="138" y="166" width="252" height="16" rx="8" fill={w.tileBand} opacity=".55" />
      <path d="M192 236L184 254M336 236L344 254" stroke={w.cell} stroke-width="13" stroke-linecap="round" />
      <path d="M40 250V178H112V250Z" fill={w.cell} /><rect x="32" y="168" width="88" height="14" rx="7" fill={w.tileBand} opacity=".55" />
    </>
  ),
  // Kitchen: shelf, hood, pans, counter
  (w) => (
    <>
      <Tiles c={w.cell} y0={96} y1={190} s={32} />
      <rect x="18" y="62" width="150" height="12" rx="6" fill={w.bgDeep} />
      <path d="M30 24H66V50Q66 62 54 62H42Q30 62 30 50Z" fill={w.bgDeep} /><path d="M66 32Q80 32 80 42T66 52" fill="none" stroke={w.bgDeep} stroke-width="6" />
      <path d="M96 14H122V28Q132 34 132 46V62H86V46Q86 34 96 28Z" fill={w.cell} /><rect x="140" y="34" width="20" height="28" rx="6" fill={w.bgDeep} />
      <path d="M246 0H330V34L368 86H208L246 34Z" fill={w.bgDeep} /><rect x="200" y="82" width="176" height="14" rx="7" fill={w.tileBand} opacity=".45" />
      <path d="M236 160H340V176Q340 196 320 196H256Q236 196 236 176Z" fill={w.bgDeep} /><path d="M228 160H348" stroke={w.bgDeep} stroke-width="10" stroke-linecap="round" /><path d="M288 156V146" stroke={w.bgDeep} stroke-width="10" stroke-linecap="round" />
      <path d="M340 172H378" stroke={w.bgDeep} stroke-width="10" stroke-linecap="round" />
      <path d="M96 196V150Q96 126 118 126T140 150V156" fill="none" stroke={w.bgDeep} stroke-width="12" stroke-linecap="round" />
      <rect y="196" width="390" height="64" fill={w.bgDeep} /><rect y="190" width="390" height="14" fill={w.tileBand} opacity=".55" />
      <g fill={w.cell}><rect x="14" y="216" width="108" height="60" rx="8" /><rect x="136" y="216" width="108" height="60" rx="8" /><rect x="258" y="216" width="118" height="60" rx="8" /></g>
      <g stroke={w.bg} stroke-width="7" stroke-linecap="round"><path d="M50 230H86M172 230H208M298 230H336" /></g>
    </>
  ),
  // Pool: window wall, diving board, ladder, lanes
  (w) => (
    <>
      <g fill={w.cell}><path d="M14 150V52Q14 14 52 14H90V150ZM106 150V14H190V150ZM206 150V14H290V150ZM306 150V14H344Q382 14 382 52V150Z" /></g>
      <path d="M20 128L84 64V92L30 146ZM220 132L284 68V84L226 142Z" fill={w.bg} />
      <rect y="150" width="390" height="24" fill={w.tileBand} opacity=".5" />
      <path d="M0 174H390V260H0Z" fill={w.bgDeep} />
      <path d="M0 196Q16 186 32 196T64 196T96 196T128 196T160 196T192 196T224 196T256 196T288 196T320 196T352 196T384 196T416 196V260H0Z" fill={w.cell} />
      <path d="M-10 232Q30 222 70 232T150 232T230 232T310 232T390 232" fill="none" stroke={w.bgDeep} stroke-width="11" stroke-linecap="round" stroke-dasharray="22 18" />
      <path d="M0 116H138Q146 116 146 122T138 128H0Z" fill={w.tileBand} /><path d="M24 128V156M58 128V156" stroke={w.bgDeep} stroke-width="10" />
      <path d="M300 214V138Q300 122 314 122M344 214V138Q344 122 358 122" fill="none" stroke={w.tileBand} stroke-width="8" stroke-linecap="round" /><path d="M300 162H344M300 186H344" stroke={w.tileBand} stroke-width="7" />
      <circle cx="216" cy="204" r="26" fill="none" stroke={w.tileBand} stroke-width="15" opacity=".6" />
    </>
  ),
  // Laundry: washing line, machines, basket
  (w) => (
    <>
      <path d="M0 26Q195 66 390 22" fill="none" stroke={w.bgDeep} stroke-width="6" />
      <path d="M38 34L74 38L92 58L78 70L72 64V112H30V60L22 68L10 54Z" fill={w.cell} /><path d="M130 44H168V84L190 98Q198 106 190 114Q180 122 170 114L130 92Z" fill={w.bgDeep} />
      <path d="M222 46H296L302 116H264L259 78L254 116H216Z" fill={w.cell} /><path d="M330 38H366V74L384 88Q392 94 386 102Q376 112 366 104L330 84Z" fill={w.bgDeep} />
      <rect y="244" width="390" height="16" fill={w.bgDeep} />
      {[20, 144, 268].map((x, i) => (
        <g key={x}>
          <rect x={x} y="134" width="112" height="116" rx="12" fill={w.bgDeep} /><rect x={x + 12} y="144" width="40" height="10" rx="5" fill={w.cell} /><circle cx={x + 92} cy="149" r="6" fill={w.cell} />
          <circle cx={x + 56} cy="202" r="37" fill={w.tileBand} opacity=".5" /><circle cx={x + 56} cy="202" r="28" fill={w.cell} />
          <path d={i === 1 ? `M${x + 30} 208Q${x + 44} 196 ${x + 56} 206T${x + 82} 202A28 28 0 0 1 ${x + 30} 208Z` : `M${x + 29} 198Q${x + 44} 208 ${x + 56} 198T${x + 83} 200A28 28 0 0 1 ${x + 29} 198Z`} fill={w.bg} />
        </g>
      ))}
    </>
  ),
  // Museum: columns, framed goo portrait, bust, rope
  (w) => (
    <>
      <g fill={w.cell}><path d="M10 40H62V228H10ZM328 40H380V228H328Z" /><rect x="2" y="26" width="68" height="16" rx="5" /><rect x="320" y="26" width="68" height="16" rx="5" /><rect x="2" y="222" width="68" height="16" rx="5" /><rect x="320" y="222" width="68" height="16" rx="5" /></g>
      <path d="M24 46V218M36 46V218M48 46V218M342 46V218M354 46V218M366 46V218" stroke={w.bg} stroke-width="5" />
      <rect x="96" y="32" width="104" height="122" rx="6" fill={w.tileBand} opacity=".55" /><rect x="108" y="44" width="80" height="98" rx="3" fill={w.bgDeep} />
      <path d="M118 142Q114 114 130 104Q126 76 150 70Q174 76 168 104Q184 114 178 142Z" fill={w.cell} /><circle cx="141" cy="92" r="5" fill={w.tileBand} /><circle cx="157" cy="92" r="5" fill={w.tileBand} /><path d="M141 106Q149 112 157 106" fill="none" stroke={w.bgDeep} stroke-width="4" stroke-linecap="round" />
      <path d="M236 238V166H300V238Z" fill={w.cell} /><rect x="226" y="154" width="84" height="16" rx="5" fill={w.tileBand} opacity=".55" />
      <path d="M252 154Q250 132 234 122Q222 96 244 84Q240 66 258 66H278Q296 66 292 84Q314 96 302 122Q286 132 284 154Z" fill={w.bgDeep} /><path d="M244 90Q230 102 242 118M292 90Q306 102 294 118" fill="none" stroke={w.cell} stroke-width="7" stroke-linecap="round" />
      <rect y="236" width="390" height="24" fill={w.bgDeep} />
      <path d="M84 196Q142 232 200 196" fill="none" stroke="#7A1220" stroke-width="9" stroke-linecap="round" /><path d="M84 190V240M200 190V240" stroke={w.tileBand} stroke-width="8" stroke-linecap="round" /><circle cx="84" cy="188" r="8" fill={w.tileBand} /><circle cx="200" cy="188" r="8" fill={w.tileBand} />
    </>
  ),
];

/** Fills its box edge to edge, anchored to the floor. Give it a height through CSS. */
export function WorldScene({ world, class: cls }: { world: number; class?: string }) {
  const w = WORLDS[world] ?? WORLDS[0];
  return (
    <svg class={cx('oz-scene', cls)} viewBox="0 0 390 260" preserveAspectRatio="xMidYMax slice" width="100%" height="100%" aria-hidden="true">
      <rect x="-400" y="-400" width="1200" height="700" fill={w.bg} />
      <rect x="-400" y="244" width="1200" height="60" fill={w.bgDeep} />
      {ROOMS[w.id](w)}
    </svg>
  );
}

const weed = lazy(() => fuse([['l', 60, 210, 48, 150, 13, 11], ['l', 48, 150, 62, 100, 11, 9], ['l', 62, 100, 48, 50, 9, 5], ['l', 56, 180, 88, 150, 10, 9], ['l', 88, 150, 92, 112, 9, 5], ['l', 52, 160, 22, 128, 9, 7], ['l', 22, 128, 24, 100, 7, 4]], 10, [], 220, 3.5));
const weed2 = lazy(() => fuse([['l', 60, 210, 70, 160, 13, 10], ['l', 70, 160, 54, 120, 10, 8], ['l', 54, 120, 66, 84, 8, 4], ['l', 64, 186, 34, 162, 9, 8], ['l', 34, 162, 28, 134, 8, 4]], 10, [], 220, 3.5));
const FLOOR = 'M-300 352Q-60 380 20 356T190 344T330 350T690 340V700H-300Z';

const TW = { wall: '#EAF6EF', wallBand: '#B9DCD2', water: '#149A97', deep: '#0E8181', deeper: '#0A6A6B', light: '#2BB3AC', coral: '#FF7D9C', coralDark: '#D94A72', plant: '#2FBF71', plantDark: '#178A4C' };

function TankBack({ id }: { id: string }) {
  return (
    <>
      <rect x="-300" y="-300" width="990" height="1000" fill={TW.wall} />
      <path d="M-300 30H690V420H-300Z" fill={TW.wallBand} />
      <clipPath id={id}><path d="M-300 62H690V700H-300Z" /></clipPath>
      <g clip-path={`url(#${id})`}>
        <rect x="-300" y="62" width="990" height="640" fill={TW.water} />
        <path d="M34 62H104L28 420H-90ZM170 62H206L176 420H92ZM280 62H352L372 420H254Z" fill={TW.light} opacity=".45" />
        <path d="M-300 262Q-20 214 90 268T300 262T690 250V700H-300Z" fill={TW.deep} />
      </g>
      {/* tap */}
      <path d="M306 0V20Q306 34 292 34H270Q258 34 258 46V54" fill="none" stroke="#8FB9B4" stroke-width="20" /><rect x="244" y="46" width="28" height="12" rx="5" fill="#6E9C98" /><path d="M300 0V18Q300 28 290 28H272" fill="none" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round" />
      <g class="oz-drip"><path d="M258 62c7 9 10 14 10 19a10 10 0 0 1-20 0c0-5 3-10 10-19Z" fill={TW.light} /></g>
      {/* teacup house */}
      <g transform="translate(268 246)">
        <path d="M84 30Q116 28 114 56T80 82" fill="none" stroke={TW.wallBand} stroke-width="14" /><path d="M-8 12H92V56Q92 110 42 110T-8 56Z" fill={TW.wall} /><path d="M92 12V56Q92 110 42 110Q34 110 27 108.500Q70 104 74 56V12Z" fill={TW.wallBand} />
        <rect x="-14" y="4" width="112" height="16" rx="8" fill="#FFFFFF" /><path d="M22 110V74Q22 54 40 54T58 74V110Z" fill={TW.deeper} />
        <circle cx="6" cy="42" r="7" fill={TW.coral} /><circle cx="78" cy="42" r="7" fill={TW.coralDark} /><circle cx="42" cy="36" r="7" fill={TW.coral} />
      </g>
      {/* toothbrush post */}
      <g transform="translate(52 160) rotate(-9)"><rect x="-8" y="0" width="16" height="210" rx="8" fill="#8E6BD6" /><rect x="-8" y="-58" width="16" height="64" rx="8" fill="#B79BEF" /><path d="M8 -54H30V-46H8ZM8 -42H30V-34H8ZM8 -30H30V-22H8ZM8 -18H30V-10H8Z" fill="#FFFFFF" /></g>
      <g transform="translate(108 178) scale(.9)"><path d={weed2()} fill={TW.plantDark} /></g>
      <path d={FLOOR} fill="#CDE7DD" /><path d={FLOOR} fill={TW.wall} transform="translate(0 9)" />
      <g fill={TW.wallBand}><ellipse cx="60" cy="378" rx="15" ry="6" /><ellipse cx="150" cy="368" rx="9" ry="4" /><ellipse cx="236" cy="386" rx="17" ry="6" /><ellipse cx="318" cy="380" rx="10" ry="4" /></g>
    </>
  );
}

function TankFront() {
  return (
    <>
      <g class="oz-bob"><Duck x={92} y={42} s={0.62} /></g>
      <path d="M-20 62Q0 50 20 62T60 62T100 62T140 62T180 62T220 62T260 62T300 62T340 62T380 62T420 62V74H-20Z" fill="#FFFFFF" />
      <g fill="none" stroke="#FFFFFF" stroke-width="4" opacity=".8">
        <circle class="oz-bob" cx="206" cy="150" r="9" /><circle class="oz-bob" style={{ animationDelay: '-1.2s' }} cx="226" cy="122" r="6" /><circle class="oz-bob" style={{ animationDelay: '-.6s' }} cx="30" cy="238" r="8" /><circle cx="348" cy="172" r="7" /><circle cx="336" cy="150" r="4" />
      </g>
      <g transform="translate(-34 238)"><g class="oz-sway"><path d={weed()} fill={TW.plant} /></g></g>
      <g transform="translate(424 262) scale(-.9 .9)"><g class="oz-sway"><path d={weed2()} fill={TW.plant} /></g></g>
      <path d="M-300 440V410Q-20 384 62 406T190 412T300 408T690 400V440Z" fill="#CDE7DD" />
      <g><ellipse cx="330" cy="410" rx="30" ry="16" fill={TW.coralDark} /><ellipse cx="328" cy="406" rx="28" ry="14" fill={TW.coral} /><ellipse cx="44" cy="414" rx="24" ry="13" fill="#8E6BD6" /><ellipse cx="42" cy="411" rx="22" ry="11" fill="#B79BEF" /></g>
    </>
  );
}

/** Home aquarium in an old bathtub, 390x420. Render 'back', then the Oozlings, then 'front'; or 'both' for a still. The floor to stand on is around y 330-395. */
export function TankScene({ layer = 'both', class: cls }: { layer?: 'back' | 'front' | 'both'; class?: string }) {
  const id = useUid();
  return (
    <svg class={cx('oz-scene', 'oz-art', cls)} viewBox="0 0 390 420" preserveAspectRatio="xMidYMax slice" width="100%" height="100%" aria-hidden="true" style={{ overflow: 'hidden', pointerEvents: 'none' }}>
      {layer !== 'front' && <TankBack id={id} />}
      {layer !== 'back' && <TankFront />}
    </svg>
  );
}
