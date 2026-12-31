export const INK = '#2A1533';
export const RUBBER = '#FFC21A';
export const RUBBER_DARK = '#D98F00';
export const CRUMB = '#B9743A';
export interface WorldTheme { id: number; name: string; bg: string; bgDeep: string; tile: string; tileBand: string; cell: string; goo: string; gooDark: string; gooLight: string; onBg: string }
/** Index = world id. `cell` is an empty board cell; `onBg` is text on bg (>=4.5:1). */
export const WORLDS: readonly WorldTheme[] = [
  { id: 0, name: 'Bathroom', bg: '#0B6E6E', bgDeep: '#075454', tile: '#EAF6EF', tileBand: '#B9DCD2', cell: '#0F5C5C', goo: '#FF3D8B', gooDark: '#C4125C', gooLight: '#FF9CC4', onBg: '#EAF6EF' },
  { id: 1, name: 'Kitchen', bg: '#B93A26', bgDeep: '#8F2819', tile: '#FFF1D0', tileBand: '#E9C98F', cell: '#9A2D1C', goo: '#3557FF', gooDark: '#1A30B8', gooLight: '#9DB0FF', onBg: '#FFF1D0' },
  { id: 2, name: 'Pool', bg: '#1C46C4', bgDeep: '#123092', tile: '#E1F2FF', tileBand: '#A9CDEE', cell: '#173AA6', goo: '#FF7A1A', gooDark: '#C24E00', gooLight: '#FFC08F', onBg: '#E1F2FF' },
  { id: 3, name: 'Laundry', bg: '#5B3596', bgDeep: '#432372', tile: '#F1E9FF', tileBand: '#CDB9EE', cell: '#4B2A80', goo: '#58CC2E', gooDark: '#2E8C10', gooLight: '#B6F09C', onBg: '#F1E9FF' },
  { id: 4, name: 'Museum', bg: '#1F1D28', bgDeep: '#12111A', tile: '#F5F1E8', tileBand: '#C9C1B0', cell: '#2D2A39', goo: '#F2263F', gooDark: '#A80A20', gooLight: '#FF97A2', onBg: '#F5F1E8' },
];
/** Goo skins override goo colours (and pick a shader pattern) in every world. 'classic' = world default. */
export type SkinPattern = 'plain' | 'galaxy' | 'lava' | 'rainbow' | 'gold' | 'candy' | 'ghost' | 'swamp';
export interface GooSkin { id: string; name: string; pattern: SkinPattern; goo?: string; gooDark?: string; gooLight?: string; accent?: string }
export const SKINS: readonly GooSkin[] = [
  { id: 'classic', name: 'Classic', pattern: 'plain' },
  { id: 'swamp', name: 'Bog Standard', pattern: 'swamp', goo: '#7FB22B', gooDark: '#48700E', gooLight: '#D3EE8D', accent: '#48700E' },
  { id: 'candy', name: 'Humbug', pattern: 'candy', goo: '#FF4F6D', gooDark: '#B5173A', gooLight: '#FFD0D8', accent: '#FFFFFF' },
  { id: 'ghost', name: 'Ectoplasm', pattern: 'ghost', goo: '#4FD9C0', gooDark: '#16917C', gooLight: '#D2FFF6', accent: '#FFFFFF' },
  { id: 'lava', name: 'Magma', pattern: 'lava', goo: '#E8330C', gooDark: '#6E1204', gooLight: '#FFB03A', accent: '#FFD84A' },
  { id: 'galaxy', name: 'Deep Space', pattern: 'galaxy', goo: '#5A35D6', gooDark: '#2A1280', gooLight: '#C09BFF', accent: '#FFFFFF' },
  { id: 'rainbow', name: 'Oil Slick', pattern: 'rainbow', goo: '#D13DFF', gooDark: '#6A1296', gooLight: '#FFE1FF', accent: '#2CE6FF' },
  { id: 'gold', name: 'Rose Gold', pattern: 'gold', goo: '#D9806F', gooDark: '#8C3B30', gooLight: '#FFE0D4', accent: '#FFFFFF' },
  // Splat Pass seasons 2 and 3
  { id: 'toothpaste', name: 'Toothpaste', pattern: 'candy', goo: '#2FA8E0', gooDark: '#0F6797', gooLight: '#C9EEFF', accent: '#FFFFFF' },
  { id: 'squid', name: 'Squid Ink', pattern: 'swamp', goo: '#5468A6', gooDark: '#2A3768', gooLight: '#C3D0F7', accent: '#2A3768' },
  { id: 'oyster', name: 'Mother of Pearl', pattern: 'gold', goo: '#C39CC8', gooDark: '#774C80', gooLight: '#FFF3FF', accent: '#FFFFFF' },
  { id: 'mustard', name: 'Wholegrain', pattern: 'galaxy', goo: '#A08F1C', gooDark: '#5E530A', gooLight: '#EFE59A', accent: '#FBF6D2' },
  { id: 'beetle', name: 'Beetle Back', pattern: 'gold', goo: '#17936B', gooDark: '#07503A', gooLight: '#9DF2CF', accent: '#FFFFFF' },
  { id: 'velvet', name: 'Crushed Velvet', pattern: 'ghost', goo: '#A81E60', gooDark: '#600A32', gooLight: '#F7A8CC', accent: '#FFFFFF' },
];
