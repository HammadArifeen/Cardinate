import { signal, computed, effect } from '@preact/signals';
import type { ComponentChildren } from 'preact';
import { SKINS, WORLDS, INK, type WorldTheme } from '../contract/theme';
import type { IconName } from '../contract/api';
import { meta } from '../meta';
import { audio } from '../audio';
import { platform } from '../platform';

export type Route = 'home' | 'setup' | 'play' | 'result' | 'daily' | 'collection' | 'skins' | 'pass' | 'quests' | 'settings' | 'stats';
export const route = signal<Route>('home');
export const routeArg = signal<string | null>(null);
export function go(r: Route, arg: string | null = null) {
  sheet.value = null;
  routeArg.value = arg;
  if (route.value !== r) { audio.ui('whoosh'); route.value = r; }
}

/** One bottom sheet or centred modal at a time. */
export interface SheetSpec { body: () => ComponentChildren; modal?: boolean; sticky?: boolean; onClose?: () => void }
export const sheet = signal<SheetSpec | null>(null);
export const openSheet = (s: SheetSpec) => { audio.ui('open'); sheet.value = s; };
export function closeSheet() { const s = sheet.value; if (!s) return; audio.ui('close'); sheet.value = null; s.onClose?.(); }

let toastId = 0;
export const toasts = signal<{ id: number; text: string; icon?: IconName }[]>([]);
export function toast(text: string, icon?: IconName, ms = 2400) {
  const id = ++toastId;
  toasts.value = [...toasts.value.slice(-1), { id, text, icon }];
  setTimeout(() => { toasts.value = toasts.value.filter((t) => t.id !== id); }, ms);
}

/** Which room paints the UI. Home is always the bathroom; a run follows its stage. */
export const world = signal(0);
export const skin = computed(() => SKINS.find((s) => s.id === meta.profile.value?.skin) ?? SKINS[0]);

function lum(hex: string) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
export const theme = computed<WorldTheme>(() => WORLDS[world.value % WORLDS.length]);

effect(() => {
  const t = theme.value, s = skin.value;
  const goo = s.goo ?? t.goo, dark = s.gooDark ?? t.gooDark, light = s.gooLight ?? t.gooLight;
  const vars: Record<string, string> = { bg: t.bg, 'bg-deep': t.bgDeep, tile: t.tile, band: t.tileBand, cell: t.cell, goo, 'goo-dark': dark, 'goo-light': light, 'on-bg': t.onBg, 'on-goo': contrast('#FFFFFF', goo) >= 3 ? '#FFFFFF' : INK };
  for (const k in vars) document.documentElement.style.setProperty(`--${k}`, vars[k]);
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', t.bg);
});

export const tap = (fn?: () => void, s: 'tap' | 'buy' | 'close' = 'tap') => () => { audio.unlock(); audio.ui(s); platform.haptic('light'); fn?.(); };
const short = (n: number, unit: number, letter: string) => { const d = n >= unit * 10 ? 10 : 100; return `${(Math.floor((n / unit) * d) / d).toFixed(d === 10 ? 1 : 2)}${letter}`; };
export const fmt = (n: number) => (n >= 1e9 ? short(n, 1e9, 'bn') : n >= 1e6 ? short(n, 1e6, 'M') : n >= 1e5 ? `${Math.floor(n / 1000)}k` : Math.round(n).toLocaleString('en-US'));
