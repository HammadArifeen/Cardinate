/** Build variable VITE_SHARE_URL; the guard is for the Capacitor CLI, which loads this file without Vite. */
const given = String(import.meta.env?.VITE_SHARE_URL ?? '').trim();

/** The only place the product name appears. Rename here (and capacitor.config.ts reads it). */
export const BRAND = {
  name: 'OOZLE',
  tagline: 'Make a mess.',
  appId: 'com.oozle.game',
  /** Public address of the game, ending in '/' (or a .html page), or '' when the build was not given one. Use `shareBase` for links. */
  shareUrl: /^https?:\/\/./.test(given) ? (/(\/|\.html?)$/i.test(given) ? given : `${given}/`) : '',
};

/** Where shared links lead: the configured address, else the page a web build runs on. '' (native, local files, a preview frame) means share without a link. */
export const shareBase = (native: boolean): string => {
  if (BRAND.shareUrl || native || typeof location === 'undefined') return BRAND.shareUrl;
  // Inside another site's frame the address is the frame's own, which nobody can open.
  const framed = typeof window !== 'undefined' && window.parent !== window;
  return !framed && /^https?:$/.test(location.protocol) ? location.origin + location.pathname : '';
};

/** The day of Daily Splat #1, as a local 'YYYY-MM-DD'. Engine and meta both count from here. */
export const FIRST_DAILY = '2026-12-31';
