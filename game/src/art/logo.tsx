/** OOZLE lettering (fused goo, the O's are eyes, the E is slipping off) and the goo mascot. */
import { INK } from '../contract/theme';
import { fuse, lazy, type Prim } from './sdf';
import { cx, Eye, Goo, gooFrom, Mouth, Shine, Tear, useUid, type GooColors } from './kit';

const PINK_GOO: GooColors = { goo: '#FF3D8B', dark: '#C4125C', light: '#FF9CC4' };

/** letter E strokes, tilted and dropped */
const E: Prim[] = ([[-28, -58, -28, 58], [-28, -58, 32, -58], [-28, 0, 20, 0], [-28, 58, 34, 58]] as const).map(([a, b, c, d]): Prim => {
  const t = 0.2, x = 622, y = 136, s = Math.sin(t), k = Math.cos(t);
  return ['l', x + a * k - b * s, y + a * s + b * k, x + c * k - d * s, y + c * s + d * k, 19];
});
const WORD = lazy(() => fuse([
  ['c', 92, 106, 76], ['c', 232, 112, 70],
  ['l', 336, 60, 414, 56, 23], ['l', 414, 56, 338, 158, 22], ['l', 338, 158, 418, 162, 23],
  ['l', 482, 46, 480, 158, 24], ['l', 480, 158, 532, 163, 23],
  ...E,
  // sticky strands, drips
  ['l', 284, 152, 338, 166, 12], ['l', 416, 166, 480, 166, 11], ['l', 530, 168, 584, 188, 9, 12],
  ['l', 62, 160, 60, 212, 17, 10], ['l', 98, 170, 98, 192, 14, 9], ['l', 228, 170, 230, 204, 15, 10], ['l', 376, 170, 376, 206, 13, 9], ['l', 490, 172, 490, 224, 15, 10], ['l', 612, 200, 610, 226, 14, 9],
], 13, [], 720, 4));
const DROPS: Prim[] = [['c', 60, 240, 8], ['c', 490, 250, 7], ['c', 556, 58, 8], ['c', 572, 36, 5]];

export function Logo({ width = 300, class: cls }: { width?: number; class?: string }) {
  const id = useUid();
  const c = PINK_GOO;
  return (
    <svg class={cx('oz-art', cls)} width={width} height={(width * 268) / 688} viewBox="4 14 688 268" role="img" aria-label="OOZLE">
      <path d={WORD()} fill="#7D0A3C" transform="translate(0 13)" stroke="#7D0A3C" stroke-width="2" />
      {DROPS.map((p, i) => <g key={i} class={i < 2 ? 'oz-drip' : undefined}><circle cx={p[1]} cy={p[2]} r={p[3]} fill={c.goo} stroke={c.dark} stroke-width="6" paint-order="stroke" /></g>)}
      <Goo d={WORD()} c={c} id={id} rim={9} shift={10} />
      <Shine x={348} y={54} s={0.8} a={-3} /><Shine x={476} y={58} s={0.75} a={-88} /><Shine x={614} y={78} s={0.65} a={11} />
      {[[92, 106, 51], [232, 112, 46]].map(([x, y, r], i) => (
        <g key={x}>
          <circle cx={x} cy={y} r={r + 7} fill={c.dark} />
          <g class="oz-blink" style={i ? { animationDelay: '.07s' } : undefined}>
            <circle cx={x} cy={y} r={r} fill="#FFFFFF" />
            <circle cx={x + r * 0.24} cy={y + r * 0.12} r={r * 0.6} fill={INK} />
            <circle cx={x + r * 0.02} cy={y - r * 0.14} r={r * 0.2} fill="#FFFFFF" /><circle cx={x + r * 0.42} cy={y + r * 0.36} r={r * 0.1} fill="#FFFFFF" />
          </g>
        </g>
      ))}
      <Shine x={48} y={48} s={0.95} a={-44} /><Shine x={196} y={58} s={0.8} a={-38} />
    </svg>
  );
}

const BLOB = {
  idle: lazy(() => fuse([['e', 100, 124, 66, 58], ['e', 88, 92, 40, 36], ['c', 34, 168, 16], ['c', 168, 166, 17], ['c', 74, 180, 15], ['c', 126, 178, 16], ['l', 100, 70, 116, 34, 20, 7]], 18)),
  happy: lazy(() => fuse([['e', 100, 118, 68, 62], ['e', 94, 84, 42, 38], ['l', 46, 108, 18, 74, 14, 15], ['l', 154, 108, 184, 74, 14, 15], ['e', 68, 180, 20, 13], ['e', 132, 180, 20, 13], ['l', 100, 62, 112, 28, 20, 7]], 9)),
  sad: lazy(() => fuse([['e', 100, 146, 74, 40], ['e', 92, 118, 44, 36], ['c', 26, 176, 14], ['c', 176, 174, 15], ['c', 80, 182, 13], ['c', 130, 182, 13], ['l', 88, 90, 66, 84, 14, 7]], 18)),
  wow: lazy(() => fuse([['e', 100, 120, 58, 62], ['e', 96, 82, 38, 38], ['l', 50, 128, 22, 134, 13, 14], ['l', 150, 128, 178, 134, 13, 14], ['c', 74, 180, 15], ['c', 126, 180, 15], ['l', 100, 56, 98, 18, 18, 7], ['l', 76, 62, 58, 32, 12, 6], ['l', 124, 62, 142, 32, 12, 6]], 10)),
};

export function GooBlob({ size = 96, mood = 'idle', color = PINK_GOO.goo, class: cls }: { size?: number; mood?: 'idle' | 'happy' | 'sad' | 'wow'; color?: string; class?: string }) {
  const id = useUid();
  const c = gooFrom(color);
  const y = mood === 'sad' ? 126 : mood === 'wow' ? 100 : 106;
  return (
    <svg class={cx('oz-art', `oz-m-${mood}`, cls)} width={size} height={size} viewBox="0 0 200 200" aria-hidden="true">
      <g class="oz-breathe">
        <Goo d={BLOB[mood]()} c={c} id={id} />
        <Shine x={mood === 'sad' ? 62 : 68} y={y - 28} s={0.9} a={-48} />
        <Eye id={`${id}a`} x={78} y={y} r={19} mood={mood} lid={c.goo} line={c.dark} side={-1} look={[0.3, -0.2]} />
        <Eye id={`${id}b`} x={122} y={y} r={19} mood={mood} lid={c.goo} line={c.dark} side={1} look={[0.3, -0.2]} />
        <Mouth x={100} y={y + 34} w={36} mood={mood} />
        {mood === 'sad' && <Tear x={64} y={y + 14} />}
      </g>
    </svg>
  );
}
