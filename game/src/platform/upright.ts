/** "Turn me upright" card for phones held sideways in a browser. CSS alone decides when it shows, so it can never get stuck. */
import { INK, WORLDS } from '../contract/theme';

const W = WORLDS[0];
/** Wider than any portrait phone, so an open keyboard never triggers it; touch only, so a small desktop window does not either. */
export const SIDEWAYS = '(orientation: landscape) and (min-width: 500px) and (max-height: 480px) and (hover: none) and (pointer: coarse)';
const CSS = `
.pf-up{display:none}
@media ${SIDEWAYS}{
.pf-up{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;gap:30px;padding:16px max(24px,env(safe-area-inset-left));background:${W.bg};color:${W.onBg};font:600 18px/1.35 'Gabarito Variable',system-ui,sans-serif;touch-action:none;user-select:none;-webkit-user-select:none}
}
.pf-up h2{font:400 34px/1.05 'Bagel Fat One','Gabarito Variable',system-ui,sans-serif;margin:0 0 8px}
.pf-up p{margin:0;max-width:250px}
.pf-up svg{width:150px;height:150px;flex:none}
.pf-up g{transform-origin:75px 75px;animation:pf-turn 2.6s cubic-bezier(.4,0,.2,1) infinite}
@keyframes pf-turn{0%,22%{transform:rotate(-90deg)}45%,88%{transform:rotate(0)}100%{transform:rotate(-90deg)}}
@media (prefers-reduced-motion:reduce){.pf-up g{animation:none}}
`;
const PHONE = `<svg viewBox="0 0 150 150" aria-hidden="true"><g><rect x="38" y="14" width="74" height="128" rx="15" fill="${W.bgDeep}"/><rect x="38" y="8" width="74" height="128" rx="15" fill="${W.tile}"/><rect x="45" y="17" width="60" height="110" rx="8" fill="${W.cell}"/>
<path d="M45 84c8-9 14 3 22-3s14-12 23-5 10 4 15 1v42a8 8 0 0 1-8 8H53a8 8 0 0 1-8-8Z" fill="${W.goo}"/><circle cx="66" cy="99" r="8" fill="#fff"/><circle cx="85" cy="99" r="8" fill="#fff"/><circle cx="67" cy="97" r="4.600" fill="${INK}"/><circle cx="84" cy="97" r="4.600" fill="${INK}"/><path d="M69 112q6.500 6 13 0" fill="none" stroke="${INK}" stroke-width="3.400" stroke-linecap="round"/></g></svg>`;

export function installUpright() {
  if (document.querySelector('.pf-up')) return;
  const style = document.createElement('style');
  style.textContent = CSS;
  const el = document.createElement('div');
  el.className = 'pf-up';
  el.setAttribute('role', 'alert');
  el.innerHTML = `${PHONE}<div><h2>Turn me upright</h2><p>Goo runs down. Sideways, it just gets on the carpet.</p></div>`;
  document.head.append(style);
  document.body.append(el);
}
