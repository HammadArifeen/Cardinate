/** The twelve companions. Each is one goo body, its own hue and a single prop that explains the ability. */
import type { JSX } from 'preact';
import type { CompanionId } from '../contract/types';
import { INK, CRUMB } from '../contract/theme';
import { fuse, lazy, type Prim } from './sdf';
import { Eye, Goo, Mouth, MiniTile, PORCELAIN, PORCELAIN_BAND, Shine, Tear, cx, useUid, type GooColors, type Mood } from './kit';
import { GLYPHS, ZING } from './glyphs';

export type OozlingMood = 'idle' | 'happy' | 'sleepy' | 'ready' | 'sad';
interface Ctx { id: string; m: Mood; c: GooColors }

export const OOZLING_COLORS: Record<CompanionId, GooColors> = {
  blip: { goo: '#FF3D8B', dark: '#C4125C', light: '#FF9CC4' },
  gulp: { goo: '#8B3DF5', dark: '#5414AE', light: '#C99BFF' },
  twirl: { goo: '#FF6F2C', dark: '#B53600', light: '#FFC3A0' },
  mimi: { goo: '#D64BEA', dark: '#8E1BA3', light: '#F6B3FF' },
  sparky: { goo: '#12BDF0', dark: '#0474A8', light: '#A6EDFF' },
  shuv: { goo: '#18A957', dark: '#086A32', light: '#86E8AE' },
  peep: { goo: '#8FD320', dark: '#4C8106', light: '#DBF79A' },
  boomer: { goo: '#F0303C', dark: '#A00C1E', light: '#FF9A9A' },
  freckle: { goo: '#FFA0BA', dark: '#D4527A', light: '#FFDCE6' },
  slick: { goo: '#A81E5E', dark: '#650A38', light: '#EE86B4' },
  nib: { goo: '#2F55E6', dark: '#1A2FA0', light: '#98B2FF' },
  dot: { goo: '#A3E2FB', dark: '#3E9CC6', light: '#E6F9FF' },
};

const shape = (k: number, prims: Prim[], cut?: Prim[]) => lazy(() => fuse(prims, k, cut));

const B = {
  blip: shape(13, [['c', 94, 128, 54], ['l', 95, 106, 104, 58, 40, 12], ['l', 104, 58, 126, 38, 12, 8], ['l', 138, 126, 170, 104, 13, 14], ['e', 72, 182, 16, 11], ['e', 114, 182, 16, 11]]),
  drop: shape(6, [['c', 174, 138, 9], ['l', 174, 136, 174, 118, 7, 1.5]]),
  gulp: shape(14, [['e', 100, 116, 86, 60], ['e', 100, 142, 70, 42], ['c', 60, 58, 27], ['c', 140, 58, 27], ['c', 62, 182, 14], ['c', 138, 182, 14]]),
  twirl: shape(7, [['e', 98, 58, 70, 25, -4], ['e', 104, 88, 55, 21, -4], ['e', 96, 115, 41, 18, -4], ['e', 104, 139, 29, 16, -4], ['e', 98, 160, 19, 13, -4], ['l', 100, 166, 112, 186, 11, 5], ['l', 118, 40, 142, 18, 15, 6], ['l', 142, 18, 156, 22, 6, 4]]),
  mimi: shape(12, [['c', 54, 74, 44], ['c', 146, 74, 44], ['e', 100, 152, 60, 36], ['l', 68, 96, 88, 140, 26, 34], ['l', 132, 96, 112, 140, 26, 34], ['l', 46, 34, 40, 16, 9, 7], ['c', 34, 14, 9], ['l', 154, 34, 160, 16, 9, 7], ['c', 166, 14, 9], ['c', 66, 182, 15], ['c', 134, 182, 15]]),
  sparky: shape(9, [['c', 100, 116, 50], ['l', 100, 90, 104, 16, 24, 2], ['l', 124, 96, 164, 44, 19, 2], ['l', 134, 114, 192, 98, 17, 2], ['l', 130, 134, 180, 158, 16, 2], ['l', 76, 96, 40, 40, 19, 2], ['l', 66, 114, 10, 92, 17, 2], ['l', 70, 134, 20, 156, 16, 2], ['l', 82, 150, 72, 188, 14, 6], ['l', 118, 150, 128, 188, 14, 6]]),
  shuv: shape(7, [['e', 100, 106, 54, 48], ['b', 100, 138, 44, 36, 26], ['l', 58, 122, 34, 116, 21, 20], ['l', 142, 122, 166, 116, 21, 20], ['e', 30, 98, 26, 25], ['e', 170, 98, 26, 25], ['l', 13, 88, 7, 60, 10.5, 10.5], ['l', 31, 80, 31, 46, 10.5, 10.5], ['l', 48, 88, 56, 62, 10.5, 10.5], ['l', 187, 88, 193, 60, 10.5, 10.5], ['l', 169, 80, 169, 46, 10.5, 10.5], ['l', 152, 88, 144, 62, 10.5, 10.5], ['e', 70, 180, 22, 14], ['e', 130, 180, 22, 14]]),
  peepBack: shape(8, [['l', 72, 146, 134, 62, 15, 12], ['c', 140, 50, 29]]),
  peep: shape(14, [['e', 100, 152, 56, 34], ['l', 128, 146, 66, 62, 15, 12], ['c', 60, 50, 29], ['c', 66, 182, 12], ['c', 134, 182, 12]]),
  boomer: shape(7, [['c', 98, 116, 68], ['e', 66, 184, 21, 12], ['e', 130, 184, 21, 12], ['c', 26, 128, 14], ['c', 170, 128, 14]]),
  freckle: shape(14, [['e', 100, 158, 84, 27], ['e', 94, 126, 56, 42], ['c', 26, 168, 17], ['c', 176, 164, 19], ['c', 62, 180, 13], ['c', 128, 180, 14]]),
  freckleBit: shape(6, [['e', 176, 118, 12, 10]]),
  slick: shape(12, [['l', 84, 158, 88, 112, 40, 35], ['l', 88, 112, 114, 82, 35, 40], ['l', 60, 122, 26, 104, 14, 13], ['l', 26, 104, 18, 74, 12, 13], ['c', 58, 183, 15], ['c', 108, 183, 15]]),
  slickArm: shape(8, [['l', 70, 154, 102, 164, 14, 13], ['l', 102, 164, 128, 150, 13, 13]]),
  quiff: shape(9, [['l', 76, 66, 104, 40, 12, 20], ['l', 104, 40, 142, 22, 20, 21], ['c', 164, 34, 20], ['l', 168, 48, 154, 58, 12, 7], ['l', 74, 64, 74, 92, 11, 8]]),
  nib: shape(11, [['e', 84, 136, 52, 46], ['b', 84, 102, 32, 22, 12], ['l', 50, 164, 34, 180, 15, 11], ['l', 84, 170, 82, 184, 15, 11], ['l', 118, 164, 134, 180, 15, 11]]),
  nibHand: shape(6, [['l', 126, 152, 156, 156, 14, 15], ['l', 154, 152, 162, 138, 11, 9]]),
  nibHand2: shape(6, [['l', 46, 140, 20, 116, 14, 14]]),
  dot: shape(8, [['b', 100, 112, 64, 62, 17, -4], ['l', 54, 166, 52, 188, 12, 5], ['l', 80, 166, 80, 182, 11, 5], ['l', 126, 164, 128, 191, 13, 5], ['l', 150, 160, 152, 178, 11, 5], ['l', 38, 124, 18, 136, 14, 13], ['l', 162, 118, 184, 130, 14, 13]]),
  frost: shape(9, [['b', 96, 56, 66, 13, 12, -4], ['l', 46, 62, 47, 82, 10, 8], ['l', 74, 60, 75, 72, 10, 8], ['l', 104, 56, 106, 84, 11, 8], ['l', 144, 52, 146, 72, 11, 8]]),
};

const bolt = (x: number, y: number, s: number, a: number, cls: string, line: string) => (
  <g class={cls}>
    <path d={GLYPHS.spark} transform={`translate(${x} ${y}) rotate(${a}) scale(${s / 100}) translate(-50 -50)`} fill="#FFFFFF" stroke={line} stroke-width="14" stroke-linejoin="round" paint-order="stroke" />
  </g>
);

const DRAW: Record<CompanionId, (x: Ctx) => JSX.Element> = {
  blip: ({ id, m, c }) => (
    <>
      <g class="oz-breathe">
        <Goo d={B.blip()} c={c} id={id} />
        <Shine x={74} y={112} s={0.85} a={-52} />
        <Eye id={`${id}a`} x={84} y={126} r={15} mood={m} lid={c.goo} line={c.dark} side={-1} look={[0.6, 0]} />
        <Eye id={`${id}b`} x={118} y={123} r={13} mood={m} lid={c.goo} line={c.dark} side={1} look={[0.6, 0]} />
        <Mouth x={102} y={150} w={26} mood={m} />
        {m === 'sad' && <Tear x={78} y={138} />}
      </g>
      <g class="oz-drip"><path d={B.drop()} fill={c.goo} stroke={c.dark} stroke-width="5" paint-order="stroke" /></g>
    </>
  ),
  gulp: ({ id, m, c }) => {
    const h = m === 'sleepy' ? 16 : m === 'sad' ? 24 : m === 'idle' ? 36 : 44;
    return (
      <g class="oz-breathe">
        <Goo d={B.gulp()} c={c} id={id} />
        <Shine x={34} y={92} s={0.9} a={-58} />
        <Eye id={`${id}a`} x={60} y={56} r={18} mood={m} lid={c.goo} line={c.dark} side={-1} look={[0.4, 0.7]} />
        <Eye id={`${id}b`} x={140} y={56} r={18} mood={m} lid={c.goo} line={c.dark} side={1} look={[-0.4, 0.7]} />
        <clipPath id={`${id}m`}><path d={`M32 108Q100 ${m === 'sad' ? 84 : 118} 168 108C178 ${108 + h} 140 ${118 + h * 1.25} 100 ${118 + h * 1.25}S22 ${108 + h} 32 108Z`} /></clipPath>
        <g clip-path={`url(#${id}m)`}>
          <rect x="10" y="70" width="180" height="120" fill={INK} />
          <ellipse cx="100" cy={122 + h * 1.25} rx="48" ry="24" fill="#FF7FA8" />
          {h > 30 && <MiniTile x={104} y={96 + h * 1.05} s={34} a={-12} pips={[0, 4, 8]} c={c.goo} />}
          <path d="M44 100h20l-3 20q-7 7-13 0ZM136 100h20l-4 20q-6 7-13 0Z" fill="#FFFFFF" />
        </g>
        {m === 'sad' && <Tear x={44} y={72} />}
      </g>
    );
  },
  twirl: ({ id, m, c }) => (
    <g class="oz-breathe">
      <g class="oz-sway-body">
        <Goo d={B.twirl()} c={c} id={id} shade={false}>
          <g fill="none" stroke={c.dark} stroke-width="7" stroke-linecap="round">
            <path d="M34 82C66 98 128 94 158 74M50 112C76 120 124 116 152 100M62 136C82 142 118 138 134 128M78 156C92 162 112 160 128 150" />
          </g>
          <path d="M46 44C74 32 104 34 120 40" fill="none" stroke={c.light} stroke-width="8" stroke-linecap="round" />
        </Goo>
        <Shine x={44} y={58} s={0.7} a={-42} />
        <Eye id={`${id}a`} x={82} y={60} r={16} mood={m} lid={c.goo} line={c.dark} side={-1} look={[0.8, -0.3]} />
        <Eye id={`${id}b`} x={120} y={58} r={16} mood={m} lid={c.goo} line={c.dark} side={1} look={[0.8, -0.3]} />
        <Mouth x={102} y={83} w={24} mood={m} />
        {m === 'sad' && <Tear x={70} y={74} />}
      </g>
      <g fill="none" stroke={c.goo} stroke-width="7" stroke-linecap="round" class="oz-flick">
        <path d="M58 172Q46 178 58 186M146 160Q160 168 146 178" />
      </g>
    </g>
  ),
  mimi: ({ id, m, c }) => (
    <g class="oz-breathe">
      <Goo d={B.mimi()} c={c} id={id}>
        <clipPath id={`${id}h`}><rect x="100" y="0" width="100" height="200" /></clipPath>
        <g clip-path={`url(#${id}h)`}>
          <path d={B.mimi()} fill="#FF7DB9" />
          <path d={`M-99-99H399V399H-99Z${B.mimi()}`} fill="#FFD0E4" fill-rule="evenodd" transform="translate(-9 9)" />
          <path d={B.mimi()} fill="none" stroke="#C22A75" stroke-width="14" />
        </g>
        <path d="M100 100V196" stroke="#FFFFFF" stroke-width="5" stroke-dasharray="9 9" stroke-linecap="round" fill="none" />
      </Goo>
      <Shine x={30} y={60} s={0.75} a={-55} />
      <Shine x={170} y={60} s={0.75} a={235} />
      <Eye id={`${id}a`} x={42} y={78} r={13} mood={m} lid={c.goo} line={c.dark} side={-1} look={[0.9, 0]} />
      <Eye id={`${id}b`} x={72} y={78} r={13} mood={m} lid={c.goo} line={c.dark} side={1} look={[0.9, 0]} />
      <Eye id={`${id}c`} x={128} y={78} r={13} mood={m} lid="#FF7DB9" line="#C22A75" side={-1} look={[-0.9, 0]} />
      <Eye id={`${id}d`} x={158} y={78} r={13} mood={m} lid="#FF7DB9" line="#C22A75" side={1} look={[-0.9, 0]} />
      <Mouth x={58} y={98} w={22} mood={m} />
      <Mouth x={142} y={98} w={22} mood={m} />
      {m === 'sad' && <Tear x={34} y={88} />}
    </g>
  ),
  sparky: ({ id, m, c }) => (
    <>
      <g class="oz-breathe">
        <Goo d={B.sparky()} c={c} id={id} rim={6} shift={7} />
        <Shine x={72} y={96} s={0.75} a={-48} />
        <Eye id={`${id}a`} x={82} y={114} r={16} mood={m} lid={c.goo} line={c.dark} side={-1} />
        <Eye id={`${id}b`} x={120} y={114} r={16} mood={m} lid={c.goo} line={c.dark} side={1} />
        <Mouth x={101} y={140} w={28} mood={m} />
        {m === 'sad' && <Tear x={76} y={128} />}
      </g>
      {m !== 'sleepy' && (
        <>
          {bolt(140, 24, 36, 18, 'oz-flick', c.dark)}
          {bolt(20, 124, 32, -30, 'oz-flick2', c.dark)}
          {bolt(182, 128, 34, 24, m === 'ready' ? 'oz-pulse' : 'oz-flick', c.dark)}
          {m === 'ready' && bolt(64, 26, 36, -18, 'oz-flick2', c.dark)}
        </>
      )}
    </>
  ),
  shuv: ({ id, m, c }) => (
    <g class="oz-breathe">
      <Goo d={B.shuv()} c={c} id={id}>
        <path d="M46 76Q100 56 154 76V93Q100 73 46 93Z" fill={PORCELAIN} />
        <path d="M46 89Q100 69 154 89V94Q100 74 46 94Z" fill={PORCELAIN_BAND} />
        <g stroke={c.dark} stroke-width="5" stroke-linecap="round"><path d="M29 88a14 15 0 1 0 .1 0ZM171 88a14 15 0 1 0 .1 0Z" fill={c.light} stroke="none" /></g>
      </Goo>
      <Shine x={82} y={64} s={0.45} a={-18} />
      <Eye id={`${id}a`} x={82} y={108} r={13} mood={m} lid={c.goo} line={c.dark} side={-1} />
      <Eye id={`${id}b`} x={118} y={108} r={13} mood={m} lid={c.goo} line={c.dark} side={1} />
      {(m === 'idle' || m === 'ready') && <path d="M66 94L92 101M134 94L108 101" stroke={INK} stroke-width="8" stroke-linecap="round" fill="none" />}
      <Mouth x={100} y={130} w={32} mood={m} />
      {m === 'sad' && <Tear x={74} y={120} />}
    </g>
  ),
  peep: ({ id, m, c }) => (
    <g class="oz-breathe">
      <Goo d={B.peepBack()} c={{ ...c, goo: '#74B512' }} id={`${id}k`} />
      <Goo d={B.peep()} c={c} id={id} />
      <Shine x={62} y={142} s={0.6} a={-35} />
      <Eye id={`${id}a`} x={60} y={50} r={21} mood={m} lid={c.goo} line={c.dark} side={-1} look={[1, 0.2]} />
      <Eye id={`${id}b`} x={140} y={50} r={21} mood={m} lid="#74B512" line={c.dark} side={1} look={[-1, 0.2]} delay={0.4} />
      <Mouth x={100} y={160} w={32} mood={m} />
      {m === 'sad' && <Tear x={38} y={64} />}
      <g fill="none" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" class="oz-bob">
        <path d="M71 11Q100 -7 129 11M70 -2L71 11L84 13M130 -2L129 11L116 13" />
      </g>
    </g>
  ),
  boomer: ({ id, m, c }) => (
    <g class="oz-breathe">
      <path d="M138 52C142 26 166 40 170 22" fill="none" stroke={CRUMB} stroke-width="9" stroke-linecap="round" />
      <path d="M140 46l8 5M147 33l6 8M161 29l4 8" fill="none" stroke={PORCELAIN} stroke-width="4" stroke-linecap="round" />
      <g transform="rotate(28 134 60)"><rect x="112" y="46" width="44" height="24" rx="7" fill={INK} /><rect x="117" y="51" width="22" height="6" rx="3" fill="#6B4D7D" /></g>
      <Goo d={B.boomer()} c={c} id={id} />
      <Shine x={62} y={88} s={1.1} />
      <ellipse cx="52" cy="138" rx="12" ry="8" fill={c.light} /><ellipse cx="146" cy="138" rx="12" ry="8" fill={c.light} />
      <Eye id={`${id}a`} x={78} y={114} r={17} mood={m} lid={c.goo} line={c.dark} side={-1} look={[0.5, -0.6]} />
      <Eye id={`${id}b`} x={120} y={114} r={17} mood={m} lid={c.goo} line={c.dark} side={1} look={[0.5, -0.6]} />
      <Mouth x={99} y={144} w={34} mood={m} />
      {m === 'sad' ? <Tear x={68} y={130} /> : (
        <g class="oz-pulse">
          <path d={ZING} transform="translate(146 -6) scale(.5)" fill="#FFFFFF" stroke={c.dark} stroke-width="12" paint-order="stroke" stroke-linejoin="round" />
        </g>
      )}
    </g>
  ),
  freckle: ({ id, m, c }) => (
    <g class="oz-breathe">
      <Goo d={B.freckleBit()} c={c} id={`${id}k`} rim={5} shift={4} />
      <Goo d={B.freckle()} c={c} id={id}>
        <g fill="#B8285A">
          <ellipse cx="56" cy="118" rx="8" ry="7" /><ellipse cx="132" cy="112" rx="9" ry="8" /><ellipse cx="94" cy="96" rx="7" ry="6" />
          <ellipse cx="34" cy="160" rx="9" ry="6" /><ellipse cx="66" cy="164" rx="8" ry="6" /><ellipse cx="146" cy="146" rx="8" ry="6" />
          <ellipse cx="112" cy="174" rx="10" ry="6" /><ellipse cx="170" cy="164" rx="8" ry="6" /><ellipse cx="48" cy="140" rx="6" ry="5" />
        </g>
      </Goo>
      <Shine x={70} y={102} s={0.65} />
      <Eye id={`${id}a`} x={78} y={124} r={15} mood={m} lid={c.goo} line={c.dark} side={-1} />
      <Eye id={`${id}b`} x={114} y={124} r={15} mood={m} lid={c.goo} line={c.dark} side={1} />
      <Mouth x={96} y={146} w={38} mood={m} />
      {m === 'sad' && <Tear x={70} y={136} />}
    </g>
  ),
  slick: ({ id, m, c }) => (
    <g class="oz-breathe">
      <Goo d={B.slick()} c={c} id={id} />
      <Goo d={B.quiff()} c={{ goo: '#4E2F86', dark: '#2A1350', light: '#A98BE0' }} id={`${id}q`}>
        <path d="M88 66C108 54 120 34 146 30C168 28 172 46 156 46M84 84C84 74 92 66 104 60" fill="none" stroke="#9A77D8" stroke-width="5" stroke-linecap="round" />
      </Goo>
      <Shine x={122} y={24} s={0.6} a={-26} />
      <g transform={m === 'sad' ? 'translate(-10 6) rotate(12 130 90)' : 'translate(-10 -2) rotate(12 130 90)'}>
        {m === 'sad' && <><Eye id={`${id}a`} x={112} y={78} r={10} mood="sad" lid={c.goo} line={c.dark} side={-1} /><Eye id={`${id}b`} x={146} y={78} r={10} mood="sad" lid={c.goo} line={c.dark} side={1} /></>}
        <path d="M88 76H166L163 92Q158 104 146 103Q134 102 131 88H124Q121 102 109 103Q96 104 91 92Z" fill={INK} stroke={PORCELAIN} stroke-width="4" stroke-linejoin="round" />
        <path d="M99 82l8 0-7 12ZM138 82l8 0-7 12Z" fill="#FFFFFF" />
      </g>
      <g transform="rotate(12 118 114)"><Mouth x={116} y={m === 'sad' ? 116 : 108} w={28} mood={m === 'idle' ? 'ready' : m} /></g>
      <g transform="translate(98 130) rotate(14)"><path d="M0 0L-19-11Q-23 0-19 11ZM0 0L19-11Q23 0 19 11Z" fill={PORCELAIN} stroke={c.dark} stroke-width="3" /><circle r="6" fill="#FF4F9A" /></g>
      <Goo d={B.slickArm()} c={c} id={`${id}r`} rim={5} shift={4} />
      {m === 'ready' && <g class="oz-pulse"><path d={ZING} transform="translate(2 28) scale(.34)" fill="#FFFFFF" /></g>}
    </g>
  ),
  nib: ({ id, m, c }) => (
    <g class="oz-breathe">
      <Goo d={B.nibHand2()} c={c} id={`${id}l`} rim={6} shift={5} />
      <Goo d={B.nib()} c={c} id={id} />
      <g transform="translate(-8 0)"><path d="M92 6C104 38 130 64 126 92Q92 106 58 92C54 64 80 38 92 6Z" fill={PORCELAIN} />
      <path d="M92 6C104 38 130 64 126 92Q112 98 100 99C112 70 102 34 92 6Z" fill={PORCELAIN_BAND} />
      <path d="M92 10V60" stroke={INK} stroke-width="5" stroke-linecap="round" fill="none" /><circle cx="92" cy="66" r="8" fill={INK} />
      <path d="M57 84Q92 98 127 84L126 96Q92 110 58 96Z" fill={INK} /></g>
      <Shine x={46} y={126} s={0.6} a={-60} />
      <Eye id={`${id}a`} x={68} y={126} r={14} mood={m} lid={c.goo} line={c.dark} side={-1} look={[0.7, 0.2]} />
      <Eye id={`${id}b`} x={100} y={126} r={14} mood={m} lid={c.goo} line={c.dark} side={1} look={[0.7, 0.2]} />
      <Mouth x={84} y={150} w={26} mood={m} />
      {m === 'sad' && <Tear x={60} y={138} />}
      <g class="oz-sway">
        <MiniTile x={140} y={100} s={40} a={-26} pips={[4]} c="#FF3D8B" />
        <MiniTile x={160} y={92} s={40} a={2} pips={[0, 8]} c="#18A957" />
        <MiniTile x={178} y={104} s={40} a={30} pips={[2, 4, 6]} c="#8B3DF5" />
      </g>
      <Goo d={B.nibHand()} c={c} id={`${id}r`} rim={6} shift={5} />
    </g>
  ),
  dot: ({ id, m, c }) => (
    <g class="oz-breathe">
      <Goo d={B.dot()} c={c} id={id} shade={false}>
        <path d="M150 40L180 40V200H142Z" fill="#74C6EA" />
        <path d="M54 190L118 60H136L72 190ZM84 190L146 64H152L92 190Z" fill={c.light} />
      </Goo>
      <path d={B.frost()} fill="#FFFFFF" />
      <path d="M36 72Q48 62 58 70M96 72Q106 66 116 72" fill="none" stroke="#C5E9F7" stroke-width="5" stroke-linecap="round" />
      <Eye id={`${id}a`} x={78} y={116} r={16} mood={m} lid={c.goo} line={c.dark} side={-1} />
      <Eye id={`${id}b`} x={120} y={113} r={16} mood={m} lid={c.goo} line={c.dark} side={1} />
      <Mouth x={100} y={142} w={26} mood={m} />
      <ellipse cx="60" cy="138" rx="9" ry="6" fill="#FF9CC4" /><ellipse cx="140" cy="134" rx="9" ry="6" fill="#FF9CC4" />
      {m === 'sad' && <Tear x={70} y={130} />}
      <g class="oz-bob" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round" fill="none">
        <path d="M176 60V84M165.600 66L186.400 78M165.600 78L186.400 66" />
      </g>
    </g>
  ),
};

export function Oozling({ id, size = 96, mood = 'idle', locked, class: cls }: { id: CompanionId; size?: number; mood?: OozlingMood; locked?: boolean; class?: string }) {
  const uid = useUid();
  const m = locked ? 'idle' : mood;
  return (
    <svg class={cx('oz-art', `oz-m-${m}`, locked && 'oz-ink', cls)} width={size} height={size} viewBox="0 0 200 200" aria-hidden="true">
      {DRAW[id]({ id: uid, m, c: OOZLING_COLORS[id] })}
    </svg>
  );
}
