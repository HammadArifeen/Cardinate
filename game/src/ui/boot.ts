import { effect, signal } from '@preact/signals';
import { checkOwner, dareKind, lostDaily, meta, stale } from '../meta';
import { OWNER } from '../meta/save';
import { audio } from '../audio';
import { onLatePurchase, platform } from '../platform';
import { closeSheet, go, route, sheet, toast } from './store';
import { abandonRun, parkRun, run, savedRun, summary, type Dare } from './game';
import { syncReminders } from './home/notify';

/** A dare that arrived by link and waits for the player to accept on Home. It survives a reload until it is taken or refused. */
export const pendingDare = signal<Dare | null>(null);
const WAITING = 'oozle.waitingdare';
/** Taken, or not wanted. */
export function dropDare() { pendingDare.value = null; void platform.storage.remove(WAITING); }
/** Keep it for tomorrow: the card comes back when that day starts here. */
export function parkDare() { pendingDare.value = null; }

const read = async (key: string): Promise<Dare | null> => { try { return JSON.parse((await platform.storage.get(key)) ?? 'null') as Dare | null; } catch { return null; } };
const kindOf = (d: Dare) => dareKind(d.seed, meta.today(), meta.dailyPlayed());

/** Returns false when the dare is no use here. */
export async function receiveDare(d: Dare | null): Promise<boolean> {
  if (!d || kindOf(d) === 'never') return false;
  // Same dare as the run in progress: "Continue" is the right button for that.
  const s = run.value ?? savedRun.value, now = s ? await read('oozle.dare') : null;
  if (s && now && s.seed === d.seed && now.seed === d.seed && now.score === d.score && now.name === d.name) return true;
  await platform.storage.set(WAITING, JSON.stringify(d));
  pendingDare.value = d;
  if (route.value !== 'play' && route.value !== 'result') go('home');
  return true;
}
/** A dare left from last time, unless its board is still a day away. */
async function recallDare() {
  if (pendingDare.value) return;
  const d = await read(WAITING);
  if (!d || typeof d.seed !== 'string' || typeof d.score !== 'number') return;
  const kind = kindOf(d);
  if (kind === 'never') void platform.storage.remove(WAITING);
  else if (kind !== 'later') pendingDare.value = d;
}
/** The link has been read; a reload must not deal it out again. */
function tidyAddress() {
  if (platform.native) return;
  try {
    const u = new URL(location.href);
    u.searchParams.delete('dare');
    if (/[#&]dare=/.test(u.hash)) u.hash = '';
    if (u.href !== location.href) history.replaceState(history.state, '', u.href.replace(/#$/, ''));
  } catch { /* sandboxed frame */ }
}

/** Things that depend on what day it is: at launch, and whenever the player comes back. */
function newDay() {
  meta.refreshQuests();
  if (meta.useFreezeIfNeeded()) toast('Streak saved by a freeze', 'freeze', 3200);
}

export async function boot() {
  await platform.init();
  await meta.load(platform.storage);
  // Purchases approved outside buy() (parental approval, app killed mid-purchase). The store counts them as delivered once this has settled.
  onLatePurchase(async (id) => { meta.grant(id); await meta.flush(); toast('Your purchase arrived', 'gift', 3200); });
  savedRun.value = await meta.loadRun();
  if (lostDaily.value) toast('That old splat dried up', 'calendar', 3200);
  newDay();
  effect(() => {
    const s = meta.profile.value.settings;
    audio.setVolumes({ music: s.music, sfx: s.sfx });
    platform.setHaptics(s.haptics);
  });
  effect(() => { if (stale.value) audio.suspend(true); });
  // Tonight's reminder is about a Daily that has just been played.
  effect(() => { if (summary.value?.daily) void syncReminders(); });
  const linked = await receiveDare(meta.parseDare(platform.launchParams()));
  tidyAddress();
  if (!linked) await recallDare();
  platform.onLaunchParams((p) => { void receiveDare(meta.parseDare(p)); tidyAddress(); });
  platform.onPause(() => { audio.suspend(true); void meta.flush(); });
  platform.onResume(() => {
    void checkOwner().then((mine) => {
      if (!mine) return;
      audio.suspend(false); newDay(); void recallDare();
    });
  });
  if (!platform.native) window.addEventListener('storage', (e) => { if (e.key === OWNER) void checkOwner(); });
  platform.onBack(() => {
    if (stale.value) return false;
    if (sheet.value) { if (!sheet.value.sticky) closeSheet(); return true; }
    if (route.value === 'home') return false;
    if (route.value === 'play' && run.value) parkRun(); else { if (route.value === 'result') abandonRun(); go('home'); }
    return true;
  });
  window.addEventListener('pointerdown', () => { audio.unlock(); if (route.value !== 'play' && route.value !== 'result') audio.music('home'); }, { once: true });
  document.addEventListener('contextmenu', (e) => e.preventDefault());
}
