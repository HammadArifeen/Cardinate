/** Stand-ins for ads and the store in preview builds (VITE_DEMO_STORE=1). Never part of the public web build. Plain DOM on <dialog>, so they work on top of any screen. */
import type { ProductId, RewardSpot } from '../contract/api';
import { INK, WORLDS } from '../contract/theme';
import { PRODUCTS } from './config';

const W = WORLDS[0];
const CSS = `
.pf-dlg{border:0;padding:0;background:none;color:${INK};font-family:'Gabarito Variable',system-ui,sans-serif;font-size:16px;line-height:1.35;max-width:none;max-height:none;overflow:visible;user-select:none;-webkit-user-select:none}
.pf-dlg:focus{outline:none}
.pf-dlg *{box-sizing:border-box}
.pf-dlg h2{font:400 28px/1.05 'Bagel Fat One','Gabarito Variable',system-ui,sans-serif;margin:0}
.pf-dlg p{margin:0}
.pf-tag{display:inline-block;background:${INK};color:${W.tile};border-radius:99px;padding:5px 14px;font-weight:700;font-size:13px;letter-spacing:.06em}
.pf-ad{inset:0;width:100%;height:100%;background:${W.bgDeep}}
.pf-ad::backdrop{background:${W.bgDeep}}
.pf-ad>div{height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px;padding:24px}
.pf-card{width:min(320px,100%);background:${W.tile};box-shadow:0 10px 0 ${W.tileBand};border-radius:30px;padding:26px 24px 24px;display:flex;flex-direction:column;align-items:center;gap:14px;text-align:center}
.pf-goo{width:148px;height:104px;animation:pf-wob 1s ease-in-out infinite alternate;transform-origin:50% 100%}
.pf-bar{width:100%;height:16px;border-radius:99px;background:${W.tileBand};overflow:hidden}
.pf-bar i{display:block;height:100%;border-radius:99px;background:${W.goo};animation:pf-fill var(--ms) linear both}
.pf-x{position:absolute;top:max(18px,env(safe-area-inset-top));right:18px;width:48px;height:48px;border:0;border-radius:50%;background:${W.cell};padding:14px;cursor:pointer}
.pf-x path{stroke:${W.tile};stroke-width:4;stroke-linecap:round}
.pf-sheet{margin:auto auto 0;width:min(440px,100%)}
.pf-sheet::backdrop{background:rgba(7,84,84,.78)}
.pf-sheet>div{background:${W.tile};border-radius:30px 30px 0 0;padding:26px 24px max(26px,env(safe-area-inset-bottom));display:flex;flex-direction:column;align-items:center;gap:12px;text-align:center;animation:pf-up .34s cubic-bezier(.2,1.35,.5,1) both}
.pf-price{font:400 40px/1 'Bagel Fat One','Gabarito Variable',system-ui,sans-serif;margin:2px 0 6px!important}
.pf-btn{width:100%;min-height:56px;border:0;border-radius:20px;font:400 20px/1 'Bagel Fat One','Gabarito Variable',system-ui,sans-serif;color:${INK};background:${W.tileBand};cursor:pointer}
.pf-btn.go{background:${W.gooDark};color:#fff}
.pf-btn:active{transform:scale(.97)}
.pf-dlg :focus-visible{outline:3px solid ${INK};outline-offset:3px}
@keyframes pf-fill{from{transform:translateX(-100%)}}
@keyframes pf-up{from{transform:translateY(60%)}}
@keyframes pf-wob{from{transform:scale(1.04,.95)}to{transform:scale(.96,1.05)}}
@media (prefers-reduced-motion:reduce){.pf-goo,.pf-sheet>div{animation:none}}
`;
const GOO = `<svg class="pf-goo" viewBox="14 25 156 124" aria-hidden="true"><path d="M83.3 28.3C81.2 28.6 79 29.2 76.9 29.9C74.7 30.6 72.5 31.3 70.4 32.4C68.4 33.3 66.4 34.6 64.6 35.8C62.6 37.1 60.8 38.5 59.2 40.1C57.6 41.6 56.2 43.4 54.7 45.2C53.3 47 52 48.8 50.9 50.8C49.9 52.7 48.8 54.7 47.7 56.9C46.8 58.9 45.7 60.8 44.8 63C43.7 65 42.8 67 41.6 68.9C40.5 70.9 39.2 72.9 37.8 74.7C36.5 76.5 34.9 78.1 33.5 79.7C31.9 81.5 30.2 83.2 28.8 84.8C27.4 86.6 25.7 88.2 24.5 90C23 92 21.8 93.8 20.7 95.8C19.6 97.7 18.7 99.9 18.2 102.1C17.5 104.2 17.3 106.6 17.3 108.7C17.3 111.1 17.6 113.4 18.2 115.6C18.9 117.7 19.8 119.9 20.7 121.9C21.8 123.8 23 125.8 24.3 127.6C25.6 129.4 27.2 131.2 28.6 132.8C30.2 134.5 32 136.1 33.8 137.3C35.6 138.8 37.4 140 39.6 140.9C41.6 142 43.7 142.9 45.9 143.5C48.1 144 50.4 144.4 52.6 144.5C54.9 144.7 57.1 144.5 59.4 144.4C61.7 144.4 63.9 144 66.2 143.8C68.4 143.6 70.7 143.5 73.1 143.6C75.2 143.6 77.6 143.8 79.7 144C82.1 144.2 84.2 144.5 86.6 144.7C88.9 144.7 91.1 144.9 93.4 144.7C95.6 144.7 97.9 144.5 100.3 144.5C102.4 144.4 104.8 144.4 107.1 144.4C109.3 144.4 111.6 144.5 113.8 144.7C116.1 144.9 118.4 145.1 120.6 145.3C122.9 145.4 125.1 145.6 127.4 145.4C129.8 145.4 131.9 145.3 134.3 144.7C136.4 144.4 138.6 143.8 140.8 142.9C142.9 142.2 144.9 141.1 146.9 140C148.9 138.8 150.7 137.5 152.5 136.1C154.1 134.5 155.7 132.8 157.1 131.2C158.8 129.4 160 127.6 161.3 125.6C162.4 123.7 163.4 121.7 164.3 119.5C165.2 117.5 166 115.4 166.3 113C166.7 110.9 166.9 108.5 166.7 106.4C166.5 104 165.8 101.9 165.1 99.7C164.2 97.6 163.1 95.6 161.8 93.8C160.6 91.8 158.9 90.2 157.5 88.4C156.1 86.8 154.4 85.1 152.8 83.5C151.2 81.9 149.4 80.5 147.8 78.8C146.2 77.2 144.5 75.6 143.1 74C141.7 72.2 140.4 70.2 139.1 68.4C138.1 66.4 137.2 64.3 136.1 62.3C135 60.3 134.1 58.1 133 56.2C131.9 54.2 131 52.2 129.8 50.2C128.7 48.2 127.4 46.3 126 44.6C124.6 42.8 122.9 41.2 121.3 39.6C119.7 38.2 117.9 36.7 115.9 35.5C114.1 34.2 112.1 32.9 110 32C108 31.1 105.8 30.2 103.7 29.7C101.5 29 99.2 28.4 97 28.3C94.7 27.9 92.5 27.7 90.2 27.7C88 27.7 85.7 27.9 83.3 28.3Z" fill="${W.goo}" stroke="${W.gooDark}" stroke-width="5"/><path d="M57 62c4-14 13-22 26-25" fill="none" stroke="${W.gooLight}" stroke-width="7" stroke-linecap="round"/><circle cx="78" cy="78" r="15" fill="#fff"/><circle cx="110" cy="76" r="11" fill="#fff"/><circle cx="81" cy="80" r="8" fill="${INK}"/><circle cx="109" cy="78" r="6" fill="${INK}"/><path d="M80 101c7 8 20 8 27-1" fill="none" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/></svg>`;
const CROSS = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2 2l16 16M18 2L2 18"/></svg>';

function open(cls: string, label: string, html: string): HTMLDialogElement {
  if (!document.getElementById('pf-css')) {
    const s = document.createElement('style');
    s.id = 'pf-css'; s.textContent = CSS;
    document.head.append(s);
  }
  const d = document.createElement('dialog');
  d.className = `pf-dlg ${cls}`;
  d.setAttribute('aria-label', label);
  d.innerHTML = `<div>${html}</div>`;
  // Focus rests on the dialog itself, so no button looks pre-selected.
  d.tabIndex = -1;
  document.body.append(d);
  d.showModal();
  d.focus();
  return d;
}
function shut(d: HTMLDialogElement) { d.close(); d.remove(); }

const SPOT: Record<RewardSpot, string> = { revive: 'your revive', doubleGlobs: 'double globs', shopReroll: 'a shop reroll', tankFill: 'a full tank' };

/** Resolves true when it played to the end, false when closed early. */
export function testAd(spot: RewardSpot | null, ms = 3000): Promise<boolean> {
  return new Promise((resolve) => {
    const d = open('pf-ad', 'Preview ad', `<span class="pf-tag">PREVIEW</span>
      <div class="pf-card">${GOO}<h2>An ad plays here</h2><p>${spot ? `Watch to the end to earn ${SPOT[spot]}.` : 'A short break between runs.'}</p>
      <div class="pf-bar" style="--ms:${ms}ms"><i></i></div></div>
      <button class="pf-x" aria-label="${spot ? 'Close without the reward' : 'Close'}">${CROSS}</button>`);
    const end = (done: boolean) => { clearTimeout(timer); shut(d); resolve(done); };
    const timer = setTimeout(() => end(true), ms);
    d.querySelector('button')!.onclick = () => end(false);
    d.oncancel = (e) => { e.preventDefault(); end(false); };
  });
}

export function testStore(id: ProductId): Promise<boolean> {
  return new Promise((resolve) => {
    const p = PRODUCTS[id];
    const d = open('pf-sheet', `Preview store: ${p.label}`, `<span class="pf-tag">PREVIEW</span><h2>${p.label}</h2><p class="pf-price">${p.testPrice}</p>
      <p>Preview: nothing is charged.</p><button class="pf-btn go">Buy for pretend</button><button class="pf-btn">Not now</button>`);
    const end = (ok: boolean) => { shut(d); resolve(ok); };
    const [buy, no] = d.querySelectorAll('button');
    buy.onclick = () => end(true);
    no.onclick = () => end(false);
    d.onclick = (e) => { if (e.target === d) end(false); };
    d.oncancel = (e) => { e.preventDefault(); end(false); };
  });
}
