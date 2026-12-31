import { meta } from '../meta';
import { audio } from '../audio';
import { onLatePurchase, platform } from '../platform';
import { effect } from '@preact/signals';
import { closeSheet, route, sheet, go, toast } from './store';
import { parkRun, run, savedRun, type Dare } from './game';
import { signal } from '@preact/signals';

/** A dare that arrived by link and waits for the player to accept on Home. */
export const pendingDare = signal<Dare | null>(null);

export async function boot() {
  await platform.init();
  await meta.load(platform.storage);
  // purchases approved outside buy() (parental approval, app killed mid-purchase)
  onLatePurchase((id) => { meta.grant(id); toast('Your purchase arrived', 'gift', 3200); });
  savedRun.value = await meta.loadRun();
  meta.refreshQuests();
  if (meta.useFreezeIfNeeded()) toast('Streak saved by a freeze', 'freeze', 3200);
  effect(() => {
    const s = meta.profile.value.settings;
    audio.setVolumes({ music: s.music, sfx: s.sfx });
    platform.setHaptics(s.haptics);
  });
  const take = (p: URLSearchParams) => { const d = meta.parseDare(p); if (d) { pendingDare.value = d; if (route.value !== 'play') go('home'); } };
  take(platform.launchParams());
  platform.onLaunchParams(take);
  platform.onPause(() => { audio.suspend(true); void meta.flush(); });
  platform.onResume(() => { audio.suspend(false); meta.refreshQuests(); });
  platform.onBack(() => {
    if (sheet.value) { if (!sheet.value.sticky) closeSheet(); return true; }
    if (route.value === 'home') return false;
    if (route.value === 'play' && run.value) parkRun(); else go('home');
    return true;
  });
  window.addEventListener('pointerdown', () => { audio.unlock(); if (route.value !== 'play' && route.value !== 'result') audio.music('home'); }, { once: true });
  document.addEventListener('contextmenu', (e) => e.preventDefault());
}
