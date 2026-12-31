import { Capacitor } from '@capacitor/core';
import type { PlatformApi } from '../contract/api';
import { track } from './analytics';
import { canvasBlob, withUrl } from './canvas';
import { DEEP_LINK_SCHEME } from './config';
import { guard } from './guard';
import { back, launchParams, onLaunchParams, openLink, paused, resumed, setActive } from './lifecycle';
import * as ads from './native-ads';
import * as store from './native-iap';
import { webStorage } from './web';

const FAILED = Symbol('failed');

/** Preferences is the truth; localStorage mirrors it so a bridge hiccup can never look like an empty save. */
export const nativeStorage: PlatformApi['storage'] = {
  async get(key) {
    for (let i = 0; i < 2; i++) {
      const r = await guard(async () => (await import('@capacitor/preferences')).Preferences.get({ key }), FAILED, 3000);
      if (typeof r !== 'symbol') return r.value;
    }
    return webStorage.get(key);
  },
  async set(key, val) {
    await webStorage.set(key, val);
    await guard(async () => (await import('@capacitor/preferences')).Preferences.set({ key, value: val }), undefined);
  },
  async remove(key) {
    await webStorage.remove(key);
    await guard(async () => (await import('@capacitor/preferences')).Preferences.remove({ key }), undefined);
  },
};

let hapticsOn = true;
let lastSoft = 0;
let haptics: typeof import('@capacitor/haptics') | null = null;
function haptic(k: Parameters<PlatformApi['haptic']>[0]) {
  if (!hapticsOn || !haptics) return;
  const { Haptics, ImpactStyle, NotificationType } = haptics;
  if (k === 'tick' || k === 'light') {
    // Score count-ups fire many per frame; the motor cannot, and a queue feels like buzzing.
    const now = performance.now();
    if (now - lastSoft < 28) return;
    lastSoft = now;
  }
  const run = () => {
    switch (k) {
      case 'tick': return Haptics.selectionChanged();
      case 'light': return Haptics.impact({ style: ImpactStyle.Light });
      case 'medium': return Haptics.impact({ style: ImpactStyle.Medium });
      case 'heavy': return Haptics.impact({ style: ImpactStyle.Heavy });
      case 'success': return Haptics.notification({ type: NotificationType.Success });
      case 'warning': return Haptics.notification({ type: NotificationType.Warning });
    }
  };
  void guard(run, undefined, 1000);
}

const base64 = (blob: Blob) => new Promise<string>((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
  r.onerror = () => reject(r.error);
  r.readAsDataURL(blob);
});
async function cacheImage(image: HTMLCanvasElement): Promise<string | null> {
  const blob = await canvasBlob(image);
  if (!blob) return null;
  const { Filesystem, Directory } = await import('@capacitor/filesystem');
  return (await Filesystem.writeFile({ path: 'oozle-share.png', data: await base64(blob), directory: Directory.Cache })).uri;
}
const share: PlatformApi['share'] = async ({ title, text, url, image }) => {
  const file = image ? await guard(() => cacheImage(image), null, 6000) : null;
  const full = withUrl(text, url);
  try {
    const { Share } = await import('@capacitor/share');
    await Share.share({ title, text: full, dialogTitle: title, ...(file ? { files: [file] } : {}) });
    return 'shared';
  } catch (err) {
    return /cancel/i.test(String((err as Error)?.message ?? err)) ? 'cancelled' : 'failed';
  }
};

const CHANNEL = 'reminders';
const notifications: PlatformApi['notifications'] = {
  // The permission dialog waits for the player, so the limit is generous.
  request: () => guard(async () => {
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    const now = await LocalNotifications.checkPermissions();
    return (now.display === 'granted' ? now : await LocalNotifications.requestPermissions()).display === 'granted';
  }, false, 120_000),
  schedule: (list) => guard(async () => {
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    if ((await LocalNotifications.checkPermissions()).display !== 'granted') return;
    const due = list.filter((n) => n.at.getTime() > Date.now());
    if (!due.length) return;
    if (Capacitor.getPlatform() === 'android') await LocalNotifications.createChannel({ id: CHANNEL, name: 'Reminders', importance: 3 });
    await LocalNotifications.schedule({ notifications: due.map(({ id, title, body, at }) => ({ id, title, body, channelId: CHANNEL, isExactNotification: false, schedule: { at, allowWhileIdle: true } })) });
  }, undefined, 8000),
  cancelAll: () => guard(async () => {
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    const { notifications: pending } = await LocalNotifications.getPending();
    if (pending.length) await LocalNotifications.cancel({ notifications: pending.map(({ id }) => ({ id })) });
    await LocalNotifications.removeAllDeliveredNotifications();
  }, undefined, 8000),
};

async function wireApp() {
  const { App } = await import('@capacitor/app');
  const launch = await guard(() => App.getLaunchUrl(), undefined, 2000);
  if (launch?.url) openLink(launch.url, false);
  await Promise.all([
    App.addListener('pause', () => setActive(false)),
    App.addListener('resume', () => setActive(true)),
    App.addListener('appUrlOpen', ({ url }) => { if (url.startsWith(`${DEEP_LINK_SCHEME}:`) || url.startsWith('http')) openLink(url, true); }),
    App.addListener('backButton', () => { if (!back.claim()) void guard(() => App.minimizeApp(), undefined); }),
  ]);
}
/** The splash stays until the first screen has been painted. The timer in capacitor.config.ts is the safety net. */
function dropSplash() {
  const app = document.getElementById('app');
  const hide = () => requestAnimationFrame(() => requestAnimationFrame(() => void guard(async () => {
    const { SplashScreen } = await import('@capacitor/splash-screen');
    await SplashScreen.hide({ fadeOutDuration: 200 });
  }, undefined)));
  if (!app || app.firstElementChild) { hide(); return; }
  const seen = new MutationObserver(() => { if (app.firstElementChild) { seen.disconnect(); hide(); } });
  seen.observe(app, { childList: true });
}
const buy: PlatformApi['iap']['buy'] = async (id) => {
  const r = await store.buy(id);
  if (r === 'ok') ads.noBreaks();
  return r;
};
const restore: PlatformApi['iap']['restore'] = async () => {
  const got = await store.restore();
  if (got.length) ads.noBreaks();
  return got;
};

export const native: PlatformApi = {
  native: true,
  async init() {
    await Promise.all([
      guard(wireApp, undefined),
      guard(async () => { haptics = await import('@capacitor/haptics'); await haptics.Haptics.selectionStart(); }, undefined),
    ]);
    dropSplash();
    // Consent dialogs, ad loading and store prices must never hold up the first screen.
    const services = () => { void store.start(nativeStorage); void ads.wake(nativeStorage); };
    services();
    resumed.add(services);
  },
  haptic,
  setHaptics(on) { hapticsOn = on; },
  storage: nativeStorage,
  share,
  ads: { rewardedReady: ads.rewardedReady, showRewarded: ads.showRewarded, showInterstitial: ads.showInterstitial },
  iap: { price: store.price, buy, restore },
  notifications,
  launchParams,
  onLaunchParams,
  onPause: (cb) => paused.add(cb),
  onResume: (cb) => resumed.add(cb),
  onBack: (cb) => back.add(cb),
  openUrl(url) { window.open(url, '_blank', 'noopener'); },
  track(name, props) {
    if (name === 'run_end') ads.want(); // the first run is over: get the next offer ready while the result shows
    track(name, props);
  },
};
