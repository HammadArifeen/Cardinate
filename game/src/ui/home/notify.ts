/** Local reminders: at most one a day at 18:00, for a week, then silence. Rebuilt whenever something they mention changes. */
import { BRAND } from '../../contract/brand';
import { engine } from '../../engine';
import { meta } from '../../meta';
import { platform } from '../../platform';

const HOUR_OF_DAY = 18, DAYS = 7;
export async function syncReminders() {
  await platform.notifications.cancelAll();
  if (!meta.profile.value.settings.notifications || !meta.features.value.has('daily')) return;
  const played = meta.dailyPlayed(), { streak, freezes } = meta.profile.value.daily, now = Date.now();
  const list: { id: number; title: string; body: string; at: Date }[] = [];
  for (let i = 0; i < DAYS; i++) {
    if (i === 0 && played) continue;
    const at = new Date();
    at.setDate(at.getDate() + i);
    at.setHours(HOUR_OF_DAY, 0, 0, 0);
    if (at.getTime() <= now) continue;
    // The streak is in danger only on the first unplayed day; after that a freeze has gone or the streak has.
    const risk = streak >= 2 && i === (played ? 1 : 0);
    list.push({
      id: 100 + i, at,
      title: risk && !freezes ? `Your ${streak} day streak ends at midnight` : `Daily Splat #${engine.dailyNumber(at)} is waiting`,
      body: !risk ? `A clean board, just for today. ${BRAND.tagline}` : freezes ? `Miss it and a freeze keeps your ${streak} days.` : 'One splat keeps it alive. It takes about three minutes.',
    });
  }
  if (list.length) await platform.notifications.schedule(list);
}
