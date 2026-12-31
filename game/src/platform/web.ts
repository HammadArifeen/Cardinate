import type { PlatformApi, ProductId } from '../contract/api';
import { track } from './analytics';
import { canvasBlob, withUrl } from './canvas';
import { PRODUCTS, PRODUCT_IDS } from './config';
import { back, launchParams, onLaunchParams, openLink, paused, resumed, setActive } from './lifecycle';
import { testAd, testStore } from './overlays';
import { installPwa } from './pwa';

const memory = new Map<string, string>();
/** localStorage, or plain memory where it is blocked or full. */
export const webStorage: PlatformApi['storage'] = {
  async get(key) { if (memory.has(key)) return memory.get(key)!; try { return localStorage.getItem(key); } catch { return null; } },
  async set(key, val) { try { localStorage.setItem(key, val); memory.delete(key); } catch { memory.set(key, val); } },
  async remove(key) { memory.delete(key); try { localStorage.removeItem(key); } catch { /* blocked: memory was the only copy */ } },
};

let hapticsOn = true;
const PULSE: Record<Parameters<PlatformApi['haptic']>[0], number | number[]> = { tick: 5, light: 9, medium: 18, heavy: 34, success: [14, 50, 26], warning: [30, 60, 30] };

async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* no permission or insecure origin */ }
  const area = document.createElement('textarea');
  area.value = text; area.readOnly = true;
  area.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px';
  // An open modal makes everything outside it inert, so the field has to live inside.
  (document.querySelector('dialog[open]') ?? document.body).append(area);
  area.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  area.remove();
  return ok;
}
function download(blob: Blob, name: string): boolean {
  const a = document.createElement('a');
  const url = URL.createObjectURL(blob);
  a.href = url; a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return true;
}
const aborted = (err: unknown) => err instanceof DOMException && err.name === 'AbortError';

const share: PlatformApi['share'] = async ({ title, text, url, image }) => {
  const blob = image ? await canvasBlob(image) : null;
  const full = withUrl(text, url);
  // Text carries the link because several targets drop `url` when a file is attached.
  if (blob && typeof navigator.canShare === 'function') {
    const data: ShareData = { title, text: full, files: [new File([blob], 'oozle.png', { type: 'image/png' })] };
    try { if (navigator.canShare(data)) { await navigator.share(data); return 'shared'; } } catch (err) { if (aborted(err)) return 'cancelled'; }
  }
  if (typeof navigator.share === 'function') {
    try { await navigator.share({ title, text: full }); return 'shared'; } catch (err) { if (aborted(err)) return 'cancelled'; }
  }
  if (await copyText(full)) return 'copied';
  return blob && download(blob, 'oozle.png') ? 'shared' : 'failed';
};

const OWNED = 'platform.test_purchases';
async function owned(): Promise<ProductId[]> {
  try { return (JSON.parse((await webStorage.get(OWNED)) ?? '[]') as ProductId[]).filter((p) => PRODUCT_IDS.includes(p)); } catch { return []; }
}
let selling = false, showing = false;

export const web: PlatformApi = {
  native: false,
  async init() {
    openLink(location.href, false);
    document.addEventListener('visibilitychange', () => setActive(!document.hidden));
    window.addEventListener('pagehide', () => setActive(false));
    window.addEventListener('pageshow', () => setActive(!document.hidden));
    installPwa();
  },
  haptic(k) { if (hapticsOn) try { navigator.vibrate?.(PULSE[k]); } catch { /* unsupported */ } },
  setHaptics(on) { hapticsOn = on; },
  storage: webStorage,
  share,
  ads: {
    rewardedReady: () => true,
    async showRewarded(spot) {
      if (showing) return false;
      showing = true;
      try { const ok = await testAd(spot); track('ad_rewarded', { spot, earned: ok }); return ok; } finally { showing = false; }
    },
    async showInterstitial() {
      if (showing) return;
      showing = true;
      try { await testAd(null); track('ad_interstitial'); } finally { showing = false; }
    },
  },
  iap: {
    price: (id) => PRODUCTS[id].testPrice,
    async buy(id) {
      if (selling) return 'cancelled';
      selling = true;
      try {
        const ok = await testStore(id);
        track('iap', { id, result: ok ? 'ok' : 'cancelled' });
        if (!ok) return 'cancelled';
        const have = await owned();
        if (PRODUCTS[id].permanent && !have.includes(id)) await webStorage.set(OWNED, JSON.stringify([...have, id]));
        return 'ok';
      } finally { selling = false; }
    },
    restore: owned,
  },
  // Web pages cannot schedule a local notification for later, so the feature reports itself off.
  notifications: { request: async () => false, schedule: async () => {}, cancelAll: async () => {} },
  launchParams,
  onLaunchParams,
  onPause: (cb) => paused.add(cb),
  onResume: (cb) => resumed.add(cb),
  onBack: (cb) => back.add(cb),
  openUrl(url) { window.open(url, '_blank', 'noopener'); },
  track,
};
