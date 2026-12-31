/** Browser Back (button or edge swipe) behaves like the Android back button: it closes, goes Home, and only leaves from Home. */
import { back, openLink } from './lifecycle';

const BASE = { oozle: 'base' }, TOP = { oozle: 'top' };

export function wireHistory(win: Pick<Window, 'history' | 'addEventListener' | 'location'> = window) {
  const { history } = win;
  let armed = history.state?.oozle === 'top'; // still there after a reload
  // Browsers skip entries that a page adds without a touch, so the spare entry waits for one.
  const arm = () => {
    if (armed) return;
    try { history.replaceState(BASE, ''); history.pushState(TOP, ''); armed = true; } catch { /* sandboxed frame: Back stays the browser's */ }
  };
  win.addEventListener('pointerup', arm);
  win.addEventListener('keydown', arm);
  win.addEventListener('popstate', (e) => {
    const at = (e as PopStateEvent).state?.oozle;
    if (at === 'top') { armed = true; return; } // Forward
    armed = false;
    if (at !== 'base') return; // a new #link typed into this tab; hashchange deals with it
    if (back.claim()) arm(); else history.back();
  });
  win.addEventListener('hashchange', () => openLink(win.location.href, true));
}
