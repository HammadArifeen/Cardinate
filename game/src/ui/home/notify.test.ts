import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../../platform', () => ({ platform: { notifications: { cancelAll: vi.fn(async () => {}), schedule: vi.fn(async () => {}) } } }));
import { meta } from '../../meta';
import { memoryStore } from '../../meta/testkit';
import { platform } from '../../platform';
import { syncReminders } from './notify';

type Note = { title: string; body: string; at: Date };
const plan = async (freezes: number, last: string) => {
  await meta.load(memoryStore().storage, () => Date.now());
  const p = meta.profile.value;
  meta.profile.value = { ...p, level: 30, xp: meta.xpForLevel(30), settings: { ...p.settings, notifications: true }, daily: { ...p.daily, streak: 5, freezes, last } };
  await syncReminders();
  return (vi.mocked(platform.notifications.schedule).mock.calls.at(-1)?.[0] ?? []) as Note[];
};

describe('reminders', () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date(2027, 0, 5, 10)); });
  afterEach(() => { vi.useRealTimers(); });

  it('only say the streak ends when nothing would save it', async () => {
    expect((await plan(0, '2027-01-04'))[0].title).toBe('Your 5 day streak ends at midnight');
    const safe = await plan(1, '2027-01-04');
    expect(safe[0].title).toBe('Daily Splat #6 is waiting');
    expect(safe[0].body).toBe('Miss it and a freeze keeps your 5 days.');
    expect(safe.slice(1).some((n) => /streak|freeze/.test(n.title + n.body))).toBe(false);
  });
});
