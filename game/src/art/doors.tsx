/** Five house doors for the route choice. Different outline, colour and prop each. */
import type { JSX } from 'preact';
import type { DoorKind } from '../contract/types';
import { INK, RUBBER, RUBBER_DARK } from '../contract/theme';
import { fuse, lazy } from './sdf';
import { cx, Eye, Goo, MiniTile, PINK, PINK_DARK, PINK_LIGHT, PORCELAIN, PORCELAIN_BAND, Shine, useUid } from './kit';
import { ZING } from './glyphs';

const step = <><rect x="22" y="182" width="156" height="16" rx="6" fill={PORCELAIN_BAND} /><rect x="22" y="180" width="156" height="11" rx="5.500" fill={PORCELAIN} /></>;
const spill = lazy(() => fuse([['l', 60, 184, 132, 184, 8], ['c', 84, 184, 13], ['l', 112, 184, 112, 197, 8, 5], ['l', 72, 184, 70, 194, 7, 4]], 10));
const twigs = lazy(() => fuse([['e', 100, 162, 84, 26], ['l', 20, 152, 8, 140, 7, 4], ['l', 180, 152, 192, 138, 7, 4], ['l', 34, 176, 16, 184, 7, 4], ['l', 166, 176, 186, 186, 7, 4]], 10));

const DOORS: Record<DoorKind, (id: string) => JSX.Element> = {
  shop: () => (
    <>
      <path d="M38 60H162V184H38Z" fill="#1E3BBF" /><path d="M50 70H150V184H50Z" fill="#3D6BFF" />
      <rect x="62" y="82" width="76" height="52" rx="8" fill={INK} />
      <MiniTile x={84} y={112} s={30} a={-8} pips={[0, 4, 8]} /><MiniTile x={117} y={113} s={28} a={9} pips={[1, 3, 4, 5]} c="#18A957" />
      <rect x="62" y="146" width="76" height="28" rx="6" fill="#2A50DB" /><circle cx="136" cy="140" r="7" fill={PORCELAIN} />
      {step}
      <path d="M36 20H164Q170 20 172 26L186 62H14L28 26Q30 20 36 20Z" fill={PORCELAIN} />
      <path d="M36 20H58L46 62H14L28 26Q30 20 36 20ZM80 20H100V62H77ZM121 20H142L154 62H123Z" fill={PINK} />
      <g fill={PORCELAIN}><path d="M45 60V66a16 16 0 0 0 32 0V60ZM100 60V66a12 14 0 0 0 23 0V60ZM154 60V66a16 16 0 0 0 32 0V60Z" /></g>
      <g fill={PINK_DARK}><path d="M14 62V66a16 16 0 0 0 32 0V62ZM77 62V66a11.500 14 0 0 0 23 0V62ZM123 62V66a15.500 16 0 0 0 31 0V62Z" /></g>
    </>
  ),
  lab: () => (
    <>
      <path d="M150 60H178V130H160" fill="none" stroke="#3E1D78" stroke-width="16" stroke-linejoin="round" /><rect x="166" y="84" width="24" height="12" rx="4" fill="#A98BE0" />
      <path d="M100 8C146 8 164 42 164 84V184H36V84C36 42 54 8 100 8Z" fill="#4B2490" /><path d="M100 22C138 22 150 52 150 86V184H50V86C50 52 62 22 100 22Z" fill="#7A4AD0" />
      <g fill="#C9B0F2"><circle cx="43" cy="110" r="4" /><circle cx="43" cy="140" r="4" /><circle cx="43" cy="170" r="4" /><circle cx="157" cy="110" r="4" /><circle cx="157" cy="140" r="4" /><circle cx="157" cy="170" r="4" /></g>
      <circle cx="100" cy="78" r="40" fill={PORCELAIN_BAND} /><circle cx="100" cy="75" r="40" fill={PORCELAIN} /><circle cx="100" cy="75" r="30" fill={INK} />
      <path d="M90 50H110M94 52V66L78 90Q74 98 84 98H116Q126 98 122 90L106 66V52" fill="none" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />
      <path d="M87 82H113L119 91Q121 95 116 95H84Q79 95 81 91Z" fill="#8FD320" />
      <g class="oz-bob" fill="#8FD320"><circle cx="102" cy="70" r="4" /><circle cx="112" cy="60" r="3" /></g>
      <rect x="72" y="134" width="56" height="12" rx="6" fill={PORCELAIN} /><rect x="78" y="120" width="10" height="26" rx="5" fill={PORCELAIN_BAND} /><rect x="112" y="120" width="10" height="26" rx="5" fill={PORCELAIN_BAND} />
      <path d="M62 162H138" stroke="#4B2490" stroke-width="8" stroke-linecap="round" />
      {step}
    </>
  ),
  nest: (id) => (
    <>
      <path d="M100 6C146 6 172 66 172 114C172 158 142 186 100 186S28 158 28 114C28 66 54 6 100 6Z" fill="#0A7F5C" />
      <path d="M100 20C136 20 158 70 158 112C158 150 134 174 100 174S42 150 42 112C42 70 64 20 100 20Z" fill="#18B884" />
      <path d="M100 44C122 44 134 74 134 96C134 118 120 130 100 130S66 118 66 96C66 74 78 44 100 44Z" fill={INK} />
      <Eye id={`${id}a`} x={88} y={96} r={13} mood="idle" lid={PINK} line={PINK_DARK} side={-1} look={[0.5, 0.2]} /><Eye id={`${id}b`} x={114} y={96} r={13} mood="idle" lid={PINK} line={PINK_DARK} side={1} look={[0.5, 0.2]} />
      <path d={twigs()} fill="#8A5226" /><path d="M24 154Q100 190 176 152M34 172Q100 150 168 172M12 142L44 164M188 140L158 164" fill="none" stroke="#C98B52" stroke-width="5" stroke-linecap="round" />
      <g><path d="M60 118C72 118 82 136 82 147A22 20 0 0 1 38 147C38 136 48 118 60 118Z" fill={PORCELAIN} /><circle cx="54" cy="142" r="5" fill={PINK} /><circle cx="68" cy="150" r="4" fill={PINK} /><circle cx="64" cy="132" r="3" fill={PINK} /></g>
      <path d="M140 122C151 122 160 138 160 149A20 18 0 0 1 120 149C120 138 129 122 140 122Z" fill={PORCELAIN_BAND} /><circle cx="136" cy="146" r="4" fill="#8A3FFC" /><circle cx="148" cy="150" r="4" fill="#8A3FFC" />
      <path d="M22 160Q100 196 178 158Q172 190 100 192T22 160Z" fill="#8A5226" /><path d="M40 176Q100 194 158 174" fill="none" stroke="#C98B52" stroke-width="5" stroke-linecap="round" />
    </>
  ),
  event: () => (
    <>
      <path d="M54 26L158 8Q166 7 167 15L176 184H38L46 36Q47 27 54 26Z" fill="#8E1BA3" /><path d="M64 38L148 24Q153 23 153 29L161 184H53L59 44Q59 39 64 38Z" fill="#D64BEA" />
      <path d="M53 184L59 44Q59 39 64 38L74 36.500L70 184Z" fill="#F08CFA" />
      <path d="M86 78C86 60 98 50 112 50C127 50 138 60 138 74C138 92 120 94 119 110" fill="none" stroke={PORCELAIN} stroke-width="16" stroke-linecap="round" /><circle cx="118" cy="134" r="10" fill={PORCELAIN} />
      <circle cx="146" cy="126" r="8" fill={INK} /><path d="M146 128l5 14h-10Z" fill={INK} />
      <path d="M53.500 172L160.500 172L161 184H53Z" fill="#8E1BA3" />
      <g fill={PORCELAIN}><path d={ZING} transform="translate(2 44) scale(.34)" /><path d={ZING} transform="translate(172 58) scale(.24)" /><path d={ZING} transform="translate(12 118) scale(.2)" /></g>
      {step}
    </>
  ),
  grimy: (id) => (
    <>
      <path d="M30 34Q30 14 50 14H150Q170 14 170 34V184H30Z" fill={INK} />
      <path d="M44 42Q44 28 58 28H142Q156 28 156 42V184H44Z" fill={RUBBER} /><path d="M142 28Q156 28 156 42V184H146V42Q146 32 138 28Z" fill={RUBBER_DARK} />
      <rect x="60" y="46" width="80" height="42" rx="21" fill={INK} />
      <g><path d="M68 62L94 68A13 13 0 0 1 68 66Z" fill="#FFFFFF" /><path d="M132 62L106 68A13 13 0 0 0 132 66Z" fill="#FFFFFF" /><circle cx="84" cy="69" r="4" fill={INK} /><circle cx="116" cy="69" r="4" fill={INK} /><path d="M66 58L95 66M134 58L105 66" stroke={RUBBER} stroke-width="5" stroke-linecap="round" /></g>
      <clipPath id={id}><path d="M16 104L186 92V120L16 132Z" /></clipPath>
      <g clip-path={`url(#${id})`}><path d="M0 80H200V140H0Z" fill={RUBBER} /><path d="M8 140L38 80H60L30 140ZM52 140L82 80H104L74 140ZM96 140L126 80H148L118 140ZM140 140L170 80H192L162 140Z" fill={INK} /></g>
      <circle cx="26" cy="118" r="5" fill={PORCELAIN} /><circle cx="176" cy="106" r="5" fill={PORCELAIN} />
      <circle cx="140" cy="146" r="8" fill={INK} />
      <path d="M58 150H112M58 164H100" stroke={RUBBER_DARK} stroke-width="7" stroke-linecap="round" />
      {step}
      <Goo d={spill()} c={{ goo: PINK, dark: PINK_DARK, light: PINK_LIGHT }} id={`${id}g`} rim={4} shift={4} /><Shine x={78} y={182} s={0.4} a={0} />
    </>
  ),
};

export function DoorArt({ kind, size = 120, class: cls }: { kind: DoorKind; size?: number; class?: string }) {
  const id = useUid();
  return <svg class={cx('oz-art', cls)} width={size} height={size} viewBox="0 0 200 200" aria-hidden="true">{DOORS[kind](id)}</svg>;
}
