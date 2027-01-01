import { C, G, INK, SOFT, RUB, RUBD, A, T, Spark, Solid, BG, Ch, Wall, Floor, Skirting, Dado, Cornice, Shaft, Glove, Shelf, DaysSign, Window, Mirror, Bath, Post, Rope, Plate, Bulb, Towels, Bottles, Fern, Tap, Splat, Drips, Duck, Frame, fuse, Eye, Mouth, Shine, Tear, rr, uid, rnd, type Prim } from './set';

/** 1. Not a drop out of place */
export const f1 = () => <Frame>
  <Wall y0={34} y1={385} s={39} x0={0} />
  <Cornice />
  <Shelf x={20} y={142} w={350} />
  {[22, 23, 24, 25, 26, 27, 28, 29].map((n, i) => <Glove x={46 + i * 38} y={142} h={64} n={n} />)}
  <path d="M335 131H361L363 142H333Z" fill={INK} />
  <Plate x={348} y={119} w={36} h={22} s={14}>30?</Plate>
  <Window x={18} y={190} w={108} h={174} />
  <Fern x={100} y={360} k={0.52} />
  <DaysSign x={146} y={200} w={112} />
  <Towels x={202} y={298} />
  <Mirror x={326} y={272} rx={37} ry={54}><g transform="translate(0 58) scale(-.46 .46) translate(-100 -190)"><A.Cleaner id="squeegee" size={200} mood="smug" /></g></Mirror>
  <Wall y0={401} y1={551} s={25} brick seed={9} x0={0} c="#0A6666" />
  <Dado y={385} />
  <Skirting y={551} />
  <Floor y0={578} hy={440} rows={6} w={120} />
  <Shaft d="M28 199H116L330 640L150 720Z" o={0.1} />
  <Tap x={224} y={470} k={0.72} />
  <path d="M224 474c4 6 6 9 6 13a6 6 0 0 1-12 0c0-4 2-7 6-13Z" fill={G.goo} stroke={G.dark} stroke-width="2.500" />
  <Bath x={262} y={634} w={232} front={<Duck x={44} y={-10} s={0.42} />} />
  <T x={262} y={577} s={16}>DISPLAY ONLY</T>
  <Post x={138} y={668} h={80} /><Post x={258} y={684} h={80} /><Post x={380} y={668} h={80} />
  <Rope x1={138} x2={258} y={588} y2={604} sag={20} /><Rope x1={258} x2={380} y={604} y2={588} sag={20} />
  <Ch id="feather" x={62} y={690} s={152} mood="idle" />
  <Ch id="hoover" x={296} y={802} s={170} mood="idle" flip sw={0.86} />
  <Ch id="sponge" x={110} y={820} s={136} mood="idle" />
  {[[200, 752, 26], [24, 744, 18], [372, 700, 18], [200, 826, 16], [322, 506, 16]].map(([x, y, s]) => <Spark x={x} y={y} s={s} />)}
</Frame>;

/** 2. The drip */
export const f2 = () => {
  const d = fuse([['c', 150, 236, 74], ['l', 150, 176, 150, 6, 36, 19], ['l', 91, 214, 89, 8, 17, 10], ['l', 209, 214, 201, 8, 17, 10]], 12, [], 330, 3);
  return <Frame>
    <Wall y0={0} y1={690} s={78} x0={0} seed={4} />
    <Shaft d="M-10 40L250 -10H400V120L-10 620Z" o={0.07} />
    <DaysSign x={14} y={58} w={140} r={-3} />
    <g fill="none" stroke={C.hi2} stroke-width="6" stroke-linecap="round"><path d="M92 420Q82 450 92 480M318 420Q328 450 318 480M76 434Q70 450 76 466M334 434Q340 450 334 466" stroke="#8FD0C8" /></g>
    {/* audience */}
    <Ch id="hoover" x={338} y={732} s={170} shadow={false} flip />
    <Ch id="squeegee" x={58} y={722} s={150} shadow={false} />
    <Ch id="sponge" x={144} y={732} s={146} shadow={false} />
    <Ch id="feather" x={238} y={728} s={144} shadow={false} />
    <g transform="translate(55 268)"><BG d={d} rim={6} shift={10} />
      <Shine x={104} y={196} s={1.3} a={-58} />
      <Eye id="f2a" x={126} y={232} r={25} mood="wow" lid={G.goo} line={G.dark} look={[0.1, 1.1]} /><Eye id="f2b" x={180} y={232} r={25} mood="wow" lid={G.goo} line={G.dark} look={[-0.1, 1.1]} />
      <path d="M136 274Q142 266 149 273T162 273T175 272" fill="none" stroke={INK} stroke-width="7" stroke-linecap="round" />
    </g>
    <Tap x={205} y={272} k={2.5} />
    {/* fingers over the lip */}
    <g fill={G.goo} stroke={G.dark} stroke-width="5" paint-order="stroke">{[136, 147, 158].map(x => <rect x={x + 2} y={262} width="9" height="22" rx="4.500" />)}{[242, 253, 264].map(x => <rect x={x - 3} y={262} width="9" height="22" rx="4.500" />)}</g>
    {/* bath rim */}
    <rect x="-20" y="700" width="430" height="200" fill={C.band} /><path d="M-20 700H410V716H-20Z" fill={C.deep} opacity=".25" />
    <rect x="-30" y="694" width="450" height="56" rx="28" fill={C.band} /><rect x="-30" y="690" width="450" height="44" rx="22" fill="#FFFFFF" />
    <rect x="-20" y="750" width="430" height="94" fill={C.por} /><rect x="-20" y="750" width="430" height="10" fill={C.band} />
    <path d="M24 776H70M92 776H96" stroke="#fff" stroke-width="10" stroke-linecap="round" />
    <ellipse cx="205" cy="712" rx="46" ry="7" fill={G.light} /><Spark x={330} y={712} s={30} /><Spark x={60} y={706} s={18} />
    <T x={205} y={806} s={22}>DISPLAY ONLY</T>
  </Frame>;
};

/** 3. Plip */
export const f3 = () => <Frame>
  <Wall y0={0} y1={392} s={49} x0={-2} seed={6} />
  <Dado y={380} />
  <Skirting y={396} h={20} />
  <Floor y0={421} hy={330} rows={6} w={170} />
  <Window x={-56} y={150} w={108} h={174} /><Mirror x={366} y={236} rx={34} ry={50} />
  <DaysSign x={110} y={52} w={170} digits="0" r={-4} />
  <g stroke="#8FD0C8" stroke-width="6" stroke-linecap="round"><path d="M92 76L74 66M90 104H68M94 134L76 144M298 66L316 56M302 94H324M298 124L316 134" /></g>
  {/* light pool */}
  <ellipse cx="195" cy="742" rx="128" ry="44" fill="#FFFFFF" />
  <Ch id="tumbles" x={74} y={470} s={172} mood="hurt" clean />
  <Ch id="squeegee" x={312} y={474} s={172} mood="angry" />
  <Ch id="feather" x={194} y={512} s={178} mood="hurt" clean r={-5} />
  <Ch id="sponge" x={74} y={652} s={176} mood="angry" />
  <Ch id="spritz" x={322} y={654} s={176} mood="angry" />
  <ellipse cx="195" cy="762" rx="52" ry="12" fill={G.dark} /><ellipse cx="195" cy="759" rx="52" ry="12" fill={G.goo} /><ellipse cx="176" cy="756" rx="18" ry="3.500" fill={G.light} />
  <ellipse cx="195" cy="762" rx="78" ry="21" fill="none" stroke={G.light} stroke-width="3.500" />
  <Ch id="blip" x={193} y={762} s={112} mood="happy" shadow={false} />
  <T x={286} y={742} s={22} c={G.dark} r={-8}>plip</T>
</Frame>;

/** 4. One firm stroke */
export const f4 = () => <Frame>
  <Wall y0={0} y1={420} s={44} x0={-4} seed={12} />
  <Shaft d="M-10 -10H150L400 420H150Z" o={0.07} />
  <DaysSign x={22} y={44} w={112} digits="0" r={-4} />
  <Window x={266} y={22} w={104} h={150} />
  <Dado y={408} /><Skirting y={424} h={22} />
  <Floor y0={451} hy={330} rows={6} w={130} />
  {/* judges, in the display bath */}
  <ellipse cx="195" cy="588" rx="176" ry="12" fill="#032F31" opacity=".34" />
  <g fill={INK}><rect x="71" y="240" width="6" height="100" /><rect x="193" y="220" width="6" height="100" /><rect x="319" y="226" width="6" height="100" /></g>
  {[[74, 246, -6, '10'], [196, 218, 4, '10'], [322, 236, -5, '9.9']].map(([x, y, r, t]: any) => <g transform={`translate(${x} ${y}) rotate(${r})`}><rect x="-27" y="-21" width="54" height="46" rx="7" fill={C.band} /><rect x="-27" y="-23" width="54" height="44" rx="7" fill="#fff" /><T x={0} y={t === '10' ? 11 : 9} s={t === '10' ? 32 : 26}>{t}</T></g>)}
  <Ch id="sponge" x={76} y={414} s={150} mood="smug" shadow={false} sx={0.86} />
  <Ch id="feather" x={196} y={428} s={176} mood="smug" shadow={false} />
  <Ch id="spritz" x={320} y={400} s={150} mood="hurt" clean shadow={false} />
  <Bath x={195} y={588} w={366} front={<><T x={130} y={80} s={15}>DISPLAY ONLY</T></>} />
  {/* the stroke */}
  {(() => { const d = fuse([['l', 420, 92, 300, 86, 13, 16], ['l', 300, 86, 120, 98, 16, 20], ['l', 120, 98, 62, 130, 20, 22], ['l', 62, 130, 92, 172, 22, 24], ['l', 92, 172, 250, 186, 24, 24], ['l', 250, 186, 330, 184, 24, 20]], 14, [], 430, 3.5); return <g transform="translate(-10 590)"><path d={d} fill={G.dark} transform="translate(0 5)" /><path d={d} fill={G.goo} /><path d="M62 116Q84 92 130 90L290 78M96 190Q150 200 230 200" fill="none" stroke={G.light} stroke-width="6" stroke-linecap="round" /></g>; })()}
  <Ch id="blob" x={150} y={690} s={66} mood="idle" shadow={G.dark} />
  <Ch id="blob" x={372} y={680} s={56} mood="wow" shadow={G.dark} />
  <Ch id="blip" x={64} y={712} s={98} mood="happy" shadow={G.dark} />
  <Ch id="squeegee" x={272} y={796} s={238} mood="smug" r={-5} />
  <Ch id="blob" x={256} y={571} s={58} mood="happy" shadow={false} r={-9} />
  <Ch id="blob" x={124} y={782} s={104} mood="happy" shadow={G.dark} />
  <Ch id="blob" x={34} y={796} s={74} mood="idle" shadow={false} />
  <Spark x={350} y={604} s={26} /><Spark x={376} y={640} s={14} /><Spark x={170} y={830} s={20} />
</Frame>;

const PT = (x: number, y: number, s: number, r = 0, pale = true) => <g transform={`translate(${x} ${y}) rotate(${r} ${s / 2} ${s / 2})`}><rect y={s * 0.08} width={s} height={s} rx={s * 0.14} fill={C.band} /><rect width={s} height={s} rx={s * 0.14} fill={C.por} />{[0, 1, 2].map(i => [0, 1, 2].map(j => <circle cx={s * (i / 3 + 1 / 6)} cy={s * (j / 3 + 1 / 6)} r={s * 0.026} fill={C.band} />))}</g>;
const Cells = ({ x0, y0, s, cols, rows }: any) => <g><rect x={x0 - s * 0.09} y={y0 - s * 0.09} width={s * cols + s * 0.18} height={s * rows + s * 0.18} rx={s * 0.2} fill={C.deeper} />{Array.from({ length: cols * rows }, (_, i) => { const x = x0 + (i % cols) * s, y = y0 + ((i / cols) | 0) * s; return <g><rect x={x + s * 0.03} y={y + s * 0.03} width={s * 0.94} height={s * 0.94} rx={s * 0.13} fill="#0A4B4C" /><rect x={x + s * 0.03} y={y + s * 0.07} width={s * 0.94} height={s * 0.9} rx={s * 0.13} fill="#0F5C5C" /></g>; })}</g>;
export { PT, Cells };

/** 5. Goo that touches joins up */
export const f5 = () => {
  const x = [41, 77, 113, 159, 195, 231, 277, 313, 349], y = [143, 179, 215];
  const at = [...x.map(a => [a, y[1]]), [41, y[0]], [77, y[0]], [159, y[0]], [195, y[0]], [231, y[0]], [349, y[0]], [195, y[2]], [277, y[2]], [313, y[2]]];
  const has = (a: number, b: number) => at.some(p => p[0] === a && p[1] === b);
  const p: Prim[] = [];
  for (const [a, b] of at) { p.push(['c', a, b, 19]); const r = x[x.indexOf(a) + 1]; if (r && has(r, b)) p.push(['l', a, b, r, b, 18]); const d = y[y.indexOf(b) + 1]; if (d && has(a, d)) p.push(['l', a, b, a, d, 18]); }
  p.push(['c', 195, 161, 32], ['l', 195, 215, 195, 244, 15, 8]);
  const big = fuse(p, 4, [], 390, 3);
  const t: Prim[] = [['c', 54, 20, 17], ['l', 54, -4, 54, 54, 9, 17], ['l', 18, 54, 90, 54, 18], ['l', 54, 54, 54, 90, 17]];
  const small = fuse(t, 6, [], 110, 2);
  return <Frame bg={C.por}>
    <Wall y0={0} y1={206} s={44} x0={-4} seed={21} />
    <Window x={150} y={-60} w={110} h={150} /><DaysSign x={284} y={22} w={94} digits="0" r={-4} />
    <Dado y={190} /><Skirting y={208} h={24} />
    <rect x="-10" y="237" width="410" height="620" fill={C.band} />
    <Ch id="sponge" x={206} y={256} s={132} mood="hurt" clean />
    <Ch id="spritz" x={326} y={256} s={140} mood="hurt" clean flip />
    <Ch id="squeegee" x={70} y={256} s={146} mood="hurt" clean />
    <Cells x0={18} y0={284} s={118} cols={3} rows={5} />
    {/* tape measure */}
    <path d="M34 346H392V374H34Z" fill={RUBD} /><path d="M34 342H392V369H34Z" fill={RUB} />
    <g stroke={INK} stroke-width="2.500">{Array.from({ length: 27 }, (_, i) => <path d={`M${66 + i * 9} 342v${i % 4 ? 5 : 9}`} />)}</g>
    {[1, 2, 3, 4, 5, 6].map((n) => <T x={66 + n * 36} y={366} s={15}>{n}</T>)}
    <T x={345} y={364} s={19} c="#B0122F">OH NO</T>
    <circle cx="36" cy="346" r="30" fill={RUBD} /><circle cx="35" cy="343" r="29" fill={RUB} /><circle cx="35" cy="343" r="17" fill={INK} /><circle cx="35" cy="343" r="6" fill={C.por} />
    {PT(23, 403, 108)}{PT(141, 403, 108)}{PT(259, 403, 108)}
    <g transform="translate(0 278)"><BG d={big} rim={5.5} shift={6} />
      <Shine x={34} y={134} s={0.8} /><Shine x={344} y={134} s={0.6} /><Shine x={276} y={170} s={0.5} /><Shine x={163} y={132} s={0.6} />
      <Eye id="f5a" x={174} y={162} r={19} mood="wow" lid={G.goo} line={G.dark} look={[0.2, 0.9]} /><Eye id="f5b" x={216} y={162} r={19} mood="wow" lid={G.goo} line={G.dark} look={[-0.2, 0.9]} /><Mouth x={195} y={196} w={34} mood="happy" /></g>
    <Ch id="blob" x={196} y={818} s={156} mood="happy" sy={1.1} />
    <g transform="translate(141 560) rotate(-5 54 54)">{PT(0, 0, 108)}<BG d={small} rim={5} shift={6} /><Shine x={18} y={46} s={0.55} />
      <Eye id="f5c" x={38} y={54} r={13} mood="happy" lid={G.goo} line={G.dark} side={-1} /><Eye id="f5d" x={68} y={54} r={13} mood="happy" lid={G.goo} line={G.dark} side={1} /><Mouth x={53} y={74} w={18} mood="idle" /></g>
    <g stroke="#fff" stroke-width="5" stroke-linecap="round"><path d="M164 534L154 528M226 534L236 528" /></g><Spark x={194} y={535} s={26} />
    <g stroke="#3FA09A" stroke-width="5" stroke-linecap="round" fill="none"><path d="M112 690V726M98 704V726M280 690V726M294 704V726" /></g>
    <Duck x={318} y={586} s={0.62} /><ellipse cx="318" cy="618" rx="26" ry="5" fill={C.deeper} opacity=".6" />
  </Frame>;
};

/** 6. Hold it */
export const f6 = () => {
  const d = fuse([['e', 430, 520, 196, 250], ['e', 426, 330, 150, 150], ['c', 230, 600, 130], ['c', 630, 600, 130], ['c', 256, 490, 70], ['c', 608, 470, 66], ['b', 430, 720, 240, 74, 60]], 50, [], 860, 6);
  const sweat = (x: number, y: number, r = 0) => <path d="M0 0c6 9 9 13 9 19a9 9 0 0 1-18 0c0-6 3-10 9-19Z" fill={C.sky} transform={`translate(${x} ${y}) rotate(${r})`} />;
  return <Frame>
    <Wall y0={34} y1={560} s={39} x0={0} /><Cornice />
    <Skirting y={551} /><Floor y0={578} hy={440} rows={6} w={120} />
    <Window x={-46} y={110} w={108} h={174} />
    <Mirror x={352} y={190} rx={34} ry={48} />
    <g transform="translate(-35 0)"><g transform="translate(-200 0)"><BG d={d} rim={9} shift={16} /></g>
      <Shine x={118} y={262} s={2.3} a={-48} />
      <ellipse cx="104" cy="452" rx="40" ry="26" fill={G.light} /><ellipse cx="356" cy="452" rx="40" ry="26" fill={G.light} />
      <Eye id="f6a" x={174} y={378} r={46} mood="wow" lid={G.goo} line={G.dark} look={[0.9, 0.5]} /><Eye id="f6b" x={286} y={378} r={46} mood="wow" lid={G.goo} line={G.dark} look={[-0.9, 0.5]} />
      <ellipse cx="230" cy="452" rx="17" ry="13" fill={INK} /><path d="M196 440Q204 452 196 464M264 440Q256 452 264 464" fill="none" stroke={G.dark} stroke-width="8" stroke-linecap="round" />
    </g>
    {/* press here */}
    <ellipse cx="195" cy="598" rx="44" ry="44" fill={G.dark} opacity=".55" />
    <circle cx="195" cy="598" r="60" fill="none" stroke="#fff" stroke-width="12" opacity=".35" /><path d="M195 538A60 60 0 1 1 138 617" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round" />
    <T x={195} y={607} s={26} c="#fff">HOLD</T>
    {/* bath as hat */}
    <g transform="rotate(-7 190 190)"><Bath x={190} y={204} w={188} shadow={false} front={<><T x={130} y={84} s={17}>DISPLAY ONLY</T><Duck x={196} y={-12} s={0.5} /></>} /></g>
    <Ch id="plunger" x={322} y={296} s={120} mood="hurt" clean r={56} shadow={false} />
    <Ch id="sponge" x={196} y={806} s={210} mood="hurt" clean sx={1.1} sy={0.5} />
    <Ch id="hoover" x={58} y={818} s={128} mood="hurt" clean />
    <Ch id="spritz" x={338} y={812} s={130} mood="hurt" clean flip />
  </Frame>;
};

const Trophies = ({ y }: any) => <><Shelf x={20} y={y} w={350} />{[22, 23, 24, 25, 26, 27, 28, 29].map((n, i) => <Glove x={46 + i * 38} y={y} h={64} n={n} />)}<path d={`M335 ${y - 11}H361L363 ${y}H333Z`} fill={INK} /></>;

/** 7. Kersploosh, and the title */
export const f7 = () => {
  const star = (r1: number, r2: number, n: number) => 'M' + Array.from({ length: n * 2 }, (_, i) => { const a = i / n * Math.PI - Math.PI / 2, r = (i % 2 ? r2 : r1) * (0.94 + rnd(i * 3) * 0.14); return `${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r * 1.02).toFixed(1)}`; }).join('L') + 'Z';
  return <Frame>
    <Wall y0={0} y1={600} s={39} x0={0} />
    <Skirting y={591} /><Floor y0={618} hy={480} rows={5} w={130} />
    <clipPath id="f7w"><rect width="390" height="591" /></clipPath><g clip-path="url(#f7w)"><g transform="translate(195 318)">
      <g opacity=".55">{Array.from({ length: 16 }, (_, i) => <path d="M-9-150L0-620L9-150Z" transform={`rotate(${i * 22.5 + 8}) `} fill={C.hi2} />)}</g>
    </g></g>
    <Splat x={195} y={318} r={206} seed={5} arms={13} rim={9} shine={false} rot={-16} />
    <path d={star(168, 122, 14)} transform="translate(195 318)" fill={C.band} /><path d={star(164, 120, 14)} transform="translate(195 312)" fill="#fff" />
    <Splat x={38} y={96} r={34} seed={8} /><Splat x={352} y={520} r={30} seed={11} /><Splat x={34} y={514} r={24} seed={14} /><Splat x={356} y={72} r={22} seed={17} arms={7} />
    <g transform="translate(33 244)"><A.Logo width={324} /></g>
    <T x={195} y={402} s={21} c={INK} r={-2}>Make a mess.</T>
    {/* flying cast */}
    <Ch id="squeegee" x={92} y={196} s={128} mood="hurt" r={-34} shadow={false} />
    <Ch id="feather" x={302} y={192} s={134} mood="hurt" r={30} shadow={false} />
    <g transform="rotate(24 330 470)"><Bath x={322} y={520} w={130} shadow={false} front={<T x={130} y={84} s={18}>DISPLAY ONLY</T>} /></g>
    <Ch id="spritz" x={62} y={566} s={126} mood="hurt" r={-22} shadow={false} />
    {/* floor */}
    <ellipse cx="196" cy="770" rx="176" ry="42" fill={G.dark} /><ellipse cx="196" cy="765" rx="176" ry="42" fill={G.goo} /><path d="M52 756Q80 734 150 728" stroke={G.light} stroke-width="8" stroke-linecap="round" fill="none" />
    <ellipse cx="360" cy="826" rx="40" ry="10" fill={G.goo} /><ellipse cx="26" cy="680" rx="38" ry="9" fill={G.goo} />
    <Ch id="sponge" x={84} y={772} s={150} mood="beaten" shadow={G.dark} />
    <Ch id="hoover" x={312} y={776} s={150} mood="beaten" shadow={G.dark} />
    <ellipse cx="196" cy="806" rx="42" ry="8" fill={G.dark} /><Duck x={196} y={776} s={0.9} />
    <Ch id="blip" x={192} y={748} s={108} mood="ready" shadow={false} />
    <Drips list={[[16, 54, 9], [70, 34, 7], [120, 74, 11], [196, 40, 8], [250, 62, 9], [300, 36, 7], [374, 82, 11]]} top={14} />
  </Frame>;
};

/** 8. Ding dong: the handoff to the board */
export const f8 = () => {
  const tile = { uid: 1, pips: [1, 1, 0, 1, 1, 0, 0, 0, 0], lit: [], kind: 'plain', dirs: [] } as any;
  return <Frame bg={C.band}>
    <Wall y0={0} y1={318} s={39} x0={0} />
    <Dado y={200} h={12} /><Skirting y={318} h={26} />
    <rect x="-10" y="349" width="410" height="500" fill={C.band} />
    {/* doorway */}
    <rect x="112" y="44" width="166" height="305" rx="8" fill={C.deep} opacity=".55" /><rect x="108" y="40" width="166" height="309" rx="8" fill={C.por} /><rect x="122" y="54" width="138" height="295" fill={C.sky} />
    <path d="M122 260Q160 236 200 250T260 242V349H122Z" fill="#5FB59A" /><path d="M122 292H260V349H122Z" fill="#2E8C72" /><path d="M166 292H222L244 349H142Z" fill={C.por} />
    <g fill="#fff"><ellipse cx="150" cy="96" rx="20" ry="8" /><ellipse cx="164" cy="90" rx="13" ry="9" /></g>
    <path d="M260 54L306 34V372L260 349Z" fill={C.hi} /><path d="M268 70L298 58V176L268 180ZM268 196L298 194V326L268 318Z" fill={C.wall} /><circle cx="298" cy="210" r="7" fill={C.chrome} />
    <Plate x={191} y={28} w={148} h={28} s={15}>INSPECTION DAY</Plate>
    {/* light and his shadow over the board */}
    <Cells x0={15} y0={404} s={72} cols={5} rows={5} />
    <path d="M122 349H260L352 844H30Z" fill="#fff" opacity=".13" />
    <rect x="122" y="353" width="138" height="34" rx="6" fill={C.lilacD} /><rect x="122" y="349" width="138" height="34" rx="6" fill={C.lilac} /><T x={194} y={378} s={14.5}>WIPE YOUR FEET</T>
    <path d="M166 388H216L236 560Q254 566 254 580Q254 592 226 594Q224 640 191 640T156 594Q128 592 128 580Q128 566 146 560Z" fill={C.deeper} opacity=".55" />
    <Ch id="inspector" x={197} y={356} s={208} mood="idle" />
    {/* nothing to see here */}
    <Splat x={54} y={120} r={30} seed={31} /><Splat x={352} y={150} r={24} seed={33} /><Splat x={20} y={226} r={18} seed={35} arms={7} /><Splat x={340} y={34} r={16} seed={3} arms={7} />
    {(() => { const d = fuse([['e', 66, 58, 62, 26], ['c', 14, 74, 12], ['c', 122, 74, 12], ['c', 34, 78, 10], ['c', 96, 78, 10]], 10, [], 140, 2.4); return <g transform="translate(-20 308)"><BG d={d} rim={4.5} shift={5} /><Eye id="f8a" x={48} y={60} r={9} mood="wow" lid={G.goo} line={G.dark} look={[0.8, 0.3]} /><Eye id="f8b" x={70} y={60} r={9} mood="wow" lid={G.goo} line={G.dark} look={[0.8, 0.3]} /></g>; })()}
    <Ch id="sponge" x={48} y={350} s={116} mood="smug" shadow={false} />
    <Ch id="squeegee" x={346} y={378} s={138} mood="smug" />
    <Splat x={324} y={262} r={11} seed={41} arms={6} /><Splat x={366} y={352} r={9} seed={43} arms={6} /><Splat x={26} y={272} r={11} seed={44} arms={6} />
    {/* the first drag */}
    <rect x="162" y="551" width="66" height="66" rx="10" fill="#fff" opacity=".16" /><rect x="162" y="551" width="66" height="66" rx="10" fill="none" stroke="#fff" stroke-width="4" stroke-dasharray="9 7" />
    <path d="M296 640Q292 582 246 576" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-dasharray="1 13" /><path d="M252 564L240 576L253 587" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" />
    <Ch id="blip" x={158} y={824} s={212} mood="happy" />
    <g transform="translate(240 654) rotate(9 56 56)"><A.TileView tile={tile} size={112} world={0} />
      <g fill="none" stroke={INK} stroke-width="4" stroke-linecap="round"><path d="M22 36q6 6 12 0M44 36q6 6 12 0" /></g></g>
    <g fill={G.goo} stroke={G.dark} stroke-width="5" paint-order="stroke"><rect x="238" y="716" width="22" height="11" rx="5.500" transform="rotate(9 250 720)" /><rect x="236" y="730" width="22" height="11" rx="5.500" transform="rotate(9 248 734)" /><rect x="235" y="744" width="20" height="11" rx="5.500" transform="rotate(9 246 748)" /></g>
  </Frame>;
};

/** Finale: the display bath, in use */
const SK = '#E9B08A', SKD = '#C98560';
const Foam = ({ x, y, k = 1, seed = 1, n = 7 }: any) => { const p: Prim[] = Array.from({ length: n }, (_, i): Prim => ['c', 24 + i * 22, 50 - rnd(seed + i) * 16, 15 + rnd(seed * 2 + i) * 9]); p.push(['b', 24 + (n - 1) * 11, 62, (n - 1) * 11 + 12, 14, 10]); const d = fuse(p, 5, [], Math.max(100, n * 22 + 40), 2.4); return <g transform={`translate(${x} ${y}) scale(${k})`}><path d={d} fill={C.sky} transform="translate(0 6)" /><path d={d} fill="#fff" /></g>; };
export const f9 = () => <Frame>
  <Wall y0={34} y1={470} s={39} x0={0} /><Cornice />
  <g>{Array.from({ length: 11 }, (_, i) => { const x = -4 + i * 40, y = (v: number) => 44 + 26 * Math.sin(Math.max(0, Math.min(1, v / 390)) * Math.PI); return <path d={`M${x} ${y(x)}L${x + 34} ${y(x + 34)}L${x + 17} ${y(x + 17) + 30}Z`} fill={[C.lilac, '#fff', G.goo, C.sky][i % 4]} />; })}<path d="M-4 44Q195 96 394 44" fill="none" stroke={C.por} stroke-width="4" /></g>
  <Shelf x={20} y={178} w={350} />
  {[22, 24, 25, 26].map((n, i) => <Glove x={[44, 124, 161, 198][i]} y={178} h={60} n={n} />)}
  <path d="M335 167H361L363 178H333Z" fill={INK} />
  <Ch id="slick" x={348} y={168} s={76} mood="happy" shadow={false} /><Ch id="sparky" x={84} y={178} s={56} mood="happy" shadow={false} /><Ch id="dot" x={236} y={178} s={54} mood="happy" shadow={false} /><Ch id="peep" x={288} y={178} s={60} mood="happy" shadow={false} />
  <Splat x={52} y={140} r={11} seed={51} arms={6} /><Splat x={166} y={134} r={12} seed={52} arms={6} />
  <Window x={274} y={218} w={102} h={158} /><Ch id="nib" x={322} y={369} s={72} mood="happy" shadow={false} />
  <DaysSign x={18} y={232} w={116} digits="0" title={['DAYS SINCE', 'LAST BATH']} r={-2} />
  <g transform="translate(204 268) rotate(3)"><rect x="-48" y="-38" width="100" height="82" rx="6" fill={C.deep} opacity=".5" /><rect x="-50" y="-42" width="100" height="82" rx="6" fill={C.lilacD} /><rect x="-42" y="-34" width="84" height="66" rx="3" fill="#fff" /><T x={0} y={-16} s={14}>SPOTLESS?</T><path d="M-30-7H30" stroke={C.band} stroke-width="3" /><g transform="rotate(-9 0 12)"><rect x="-27" y="-3" width="54" height="29" rx="6" fill="none" stroke={G.dark} stroke-width="4" /><T x={0} y={20} s={24} c={G.dark}>NO</T></g></g>
  <Wall y0={401} y1={562} s={25} brick seed={9} x0={0} c="#0A6666" /><Dado y={389} />
  <Skirting y={562} /><Floor y0={589} hy={440} rows={6} w={120} />
  <Splat x={30} y={522} r={19} seed={61} /><Splat x={366} y={452} r={16} seed={62} arms={7} />
  <ellipse cx="196" cy="690" rx="196" ry="26" fill={G.dark} /><ellipse cx="196" cy="686" rx="196" ry="26" fill={G.goo} /><ellipse cx="60" cy="682" rx="40" ry="5" fill={G.light} />
  <Ch id="freckle" x={352} y={666} s={82} mood="happy" shadow={G.dark} /><Ch id="shuv" x={31} y={630} s={66} mood="happy" />
  <ellipse cx="196" cy="673" rx="146" ry="9" fill={G.dark} opacity=".7" />
  {/* Mrs Spotswood */}
  <g>
    <Ch id="gulp" x={244} y={540} s={118} mood="happy" shadow={false} />
    <g transform="translate(0 24)"><path d="M316 530L322 440" stroke={SK} stroke-width="30" fill="none" /><path d="M330 530L335 440" stroke={SKD} stroke-width="8" fill="none" />
    <g transform="rotate(6 322 430)"><Solid d="M302 440C292 420 300 408 297 394Q298 386 306 386H338Q347 387 347 397C345 412 342 424 341 440Q322 458 302 440Z" c={SK} dark={SKD} sx={4} sy={4} />
    {[[304, 383, 10], [318, 380, 7.5], [329, 381, 6.8], [339, 384, 6.2], [347, 389, 5.4]].map(([x, y, r]) => <><ellipse cx={x} cy={y} rx={r} ry={r * 1.12} fill={SK} /><path d={`M${x - r * 0.45} ${y - r * 0.5}Q${x} ${y - r} ${x + r * 0.45} ${y - r * 0.5}`} stroke={G.light} stroke-width="3.500" stroke-linecap="round" fill="none" /></>)}
    <g stroke={SKD} stroke-width="2.500" stroke-linecap="round"><path d="M312 388V393M324 386V391M334.500 387V392M343 390V395" /></g></g></g>
    <path d="M100 540Q96 478 148 474T200 540Z" fill={SK} /><path d="M176 486Q196 494 200 540H176Z" fill={SKD} /><rect x="136" y="446" width="28" height="36" fill={SKD} />
    <Solid d="M150 362C184 362 196 388 192 418C188 448 170 462 149 462S110 448 107 418C104 388 116 362 150 362Z" c={SK} dark={SKD} sx={5} sy={6} />
    <ellipse cx="121" cy="430" rx="11" ry="7" fill={G.light} /><ellipse cx="177" cy="430" rx="11" ry="7" fill={G.light} />
    <path d="M118 414q9-11 18 0M162 414q9-11 18 0" fill="none" stroke={INK} stroke-width="5.500" stroke-linecap="round" />
    <g fill="none" stroke="#fff" stroke-width="4"><circle cx="127" cy="412" r="17" /><circle cx="171" cy="412" r="17" /><path d="M144 410Q149 405 154 410" /></g>
    <path d="M149 418Q142 430 150 431" fill="none" stroke={SKD} stroke-width="5" stroke-linecap="round" /><Mouth x={149} y={443} w={30} mood="happy" />
    <Solid d="M100 398C94 350 122 330 150 330S206 350 199 398Q150 372 100 398Z" c={C.lilac} dark={C.lilacD} sx={5} sy={6}><g fill="#fff"><circle cx="122" cy="360" r="5" /><circle cx="150" cy="346" r="5" /><circle cx="178" cy="362" r="5" /><circle cx="148" cy="370" r="4" /></g></Solid>
    {Array.from({ length: 10 }, (_, i) => { const t = i / 9; return <circle cx={99 + t * 101} cy={399 - Math.sin(t * Math.PI) * 15} r="7.500" fill={i % 2 ? '#fff' : C.por} />; })}
    <Ch id="blip" x={150} y={338} s={84} mood="happy" shadow={false} />
    {/* tea */}
    <path d="M108 500Q66 510 58 466" stroke={SK} stroke-width="19" stroke-linecap="round" fill="none" /><circle cx="58" cy="462" r="12" fill={SK} />
    <path d="M28 430H62Q62 458 45 458T28 430Z" fill="#fff" /><path d="M52 430H62Q62 458 45 458Q54 450 52 430Z" fill={C.band} /><path d="M61 436Q73 436 70 446T58 450" fill="none" stroke="#fff" stroke-width="5" /><path d="M58 458L72 446" stroke={SK} stroke-width="7" stroke-linecap="round" /><path d="M38 420Q33 412 39 405M51 420Q46 412 52 405" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" />
  </g>
  <Foam x={84} y={452} k={0.8} seed={3} n={9} /><Foam x={232} y={456} k={0.75} seed={8} n={6} />
  <Bath x={196} y={672} w={318} front={<><g transform="rotate(8 130 82)"><Plate x={130} y={80} w={126} h={27} s={15}>DISPLAY ONLY</Plate><path d="M66 84Q100 76 130 81T194 77" fill="none" stroke={G.goo} stroke-width="4.500" stroke-linecap="round" /></g><path d="M196 8Q206 2 224 8Q218 14 216 26V46a7 7 0 0 1-14 0V26Q201 14 196 8Z" fill={G.goo} /><path d="M206 24V42" stroke={G.light} stroke-width="3.500" stroke-linecap="round" /></>} />
  {/* front row */}
  <Ch id="inspector" x={98} y={816} s={196} mood="smug" />
  <g transform="translate(94 640) rotate(-12)"><path d="M-19 0L0-46L19 0Q0 8-19 0Z" fill={G.light} /><path d="M6 3L0-46L19 0Q12 3 6 3Z" fill={G.goo} /><path d="M-13-13L10-22M-17-3L16-13" stroke="#fff" stroke-width="4" stroke-linecap="round" /><circle cy="-47" r="7" fill={C.lilacD} /></g>
  <Splat x={128} y={790} r={11} seed={71} arms={6} />
  <Ch id="hoover" x={306} y={818} s={156} mood="smug" flip sw={0.85} />
  <Ch id="boomer" x={286} y={730} s={62} mood="ready" shadow={false} />
  <Ch id="mimi" x={208} y={752} s={80} mood="happy" /><Ch id="twirl" x={204} y={832} s={72} mood="happy" />
</Frame>;
