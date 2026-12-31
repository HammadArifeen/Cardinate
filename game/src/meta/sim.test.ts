/** A normal player for 30 days: 2 runs, the Daily, 3 quests and 2 tank visits a day; plays better with time. */
import { expect, test } from 'vitest';
import type { CompanionId } from '../contract/types';
import { SKIN_PRICE } from './economy';
import { meta } from './index';
import { finished, memoryStore, testClock } from './testkit';

const ORDER: CompanionId[] = ['gulp', 'twirl', 'nib', 'shuv', 'peep', 'dot', 'mimi', 'freckle', 'sparky'];

test('30-day player', async () => {
  const clock = testClock(2026, 12, 28, 9);
  await meta.load(memoryStore().storage, clock.now);
  let r = 7;
  const rnd = () => ((r = (Math.imul(r, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff);

  const log: string[] = [];
  const hatched: Record<string, number> = { blip: 0 };
  const beats: number[] = []; // session numbers with something new
  const pearlDays: number[] = [];
  const runGlobs: number[] = [];
  let session = 0, runNo = 0, tier30 = 0, pearlsIn = 0;
  const income = { runs: 0, quests: 0, tank: 0, daily: 0 };

  for (let d = 1; d <= 30; d++) {
    const news: string[] = [];
    for (let s = 0; s < 2; s++) {
      session++;
      const count = news.length;
      const p0 = meta.profile.value;
      meta.refreshQuests(); meta.useFreezeIfNeeded();
      income.tank += meta.collectTank();
      if (s === 0 && meta.features.value.has('daily')) {
        const g = 14 + Math.floor(rnd() * 14 + d / 3);
        const day = meta.today(), before = meta.profile.value.globs;
        const st = finished({ mode: 'daily', seed: day, stats: { score: 700 + d * 60, plays: 14, pops: 3, biggestGoo: g, stagesCleared: 0, bonusDone: 0, crumbsEarned: 2, pipsScored: 220, zingsScored: 18 } });
        meta.finishDaily(st, [0, 1, 2]);
        income.daily += meta.profile.value.globs - before;
      }
      runNo++;
      const at = runNo;
      const cleared = Math.max(1, Math.min(12, Math.round(runNo === 1 ? 2 : 2.4 + runNo * 0.13 + (rnd() - 0.5) * 5)));
      const boss = Math.floor(cleared / 4);
      const sum = meta.finishRun(finished({ won: cleared === 12, companion: meta.profile.value.equipped, stats: {
        score: [90, 260, 520, 900, 1380, 2000, 2780, 3780, 4980, 6430, 8180, 10380][cleared - 1], plays: 8 * (cleared + 1), pops: Math.round(1.7 * (cleared + 1)), stagesCleared: cleared, bossesBeaten: boss,
        bonusDone: Math.floor(cleared * 0.5), biggestGoo: Math.round(16 + cleared * 1.6 + rnd() * 8), pipsScored: 125 * (cleared + 1), zingsScored: 3 * (cleared + 1), crumbsEarned: 9 * cleared } }));
      income.runs += sum.globs; runGlobs.push(sum.globs);
      sum.unlocked.forEach((f) => news.push(`unlock ${f} (run ${at})`));
      sum.mutations.forEach((m) => news.push(`mutation ${m}`));
      for (const q of meta.profile.value.quests.list) { const w = meta.claimQuest(q.id); if (w?.kind === 'globs') income.quests += w.n; }
      meta.claimWeekly();
      if (meta.features.value.has('pass')) for (let t = 1; t <= meta.passTier().tier; t++) { const w = meta.claimPass(t, false); if (w) news.push(`pass ${w.kind}`); }

      const next = ORDER.find((id) => !meta.profile.value.companions[id]);
      if (next && meta.hatch(next)) { hatched[next] = d; news.push(`hatch ${next}`); meta.equip(next); }
      if (meta.features.value.has('skins') && d > 6 && meta.buySkin('swamp')) news.push('skin swamp');
      if (meta.profile.value.pearls >= 100 && meta.buySkin('lava')) news.push('skin lava');
      // Spends small change on the Oozling in play.
      const eq = meta.profile.value.equipped, cost = meta.levelPrice(eq);
      if (cost && meta.profile.value.globs > cost * 4 && meta.levelUp(eq)) news.push(`${eq} level ${meta.profile.value.companions[eq]!.level}`);

      if (meta.profile.value.level > p0.level) news.push(`player level ${meta.profile.value.level}`);
      if (news.length > count) beats.push(session);
      if (!tier30 && meta.passTier().tier === 30) tier30 = d;
      if (s === 0) clock.addMs(9 * 3600_000);
      else clock.addDays(1, 9);
    }
    const p = meta.profile.value;
    const spent = (p.skins.includes('lava') ? SKIN_PRICE.lava.pearls! : 0);
    pearlDays.push(p.pearls + spent - pearlsIn); pearlsIn = p.pearls + spent;
    log.push(`day ${String(d).padStart(2)}  lvl ${String(p.level).padStart(2)}  ${String(p.globs).padStart(5)} globs ${String(p.pearls).padStart(4)} pearls  pass ${String(meta.passTier().tier).padStart(2)}  streak ${String(p.daily.streak).padStart(2)}  ${news.join(', ')}`);
  }
  const weeks = [0, 1, 2, 3].map((w) => pearlDays.slice(w * 7, w * 7 + 7).reduce((a, b) => a + b, 0));
  console.log([...log, `globs by source ${JSON.stringify(income)}`, `pearls per week ${weeks}`, `run globs: first ${runGlobs[0]}, mean ${Math.round(runGlobs.reduce((a, b) => a + b) / runGlobs.length)}, max ${Math.max(...runGlobs)}`, `tier 30 on day ${tier30 || '>30'}`].join('\n'));

  expect(beats[0]).toBe(1);
  // Two weeks in which something new is never more than two sessions away.
  const early = beats.filter((b) => b <= 28);
  for (let i = 1; i < early.length; i++) expect(early[i] - early[i - 1], `gap after session ${early[i - 1]}`).toBeLessThanOrEqual(2);
  expect(early.at(-1)).toBeGreaterThanOrEqual(27);
  expect(hatched.nib).toBeLessThanOrEqual(8);
  expect(hatched.mimi).toBeGreaterThanOrEqual(15);
  expect(hatched.mimi).toBeLessThanOrEqual(24);
  for (const w of weeks) { expect(w).toBeGreaterThanOrEqual(24); expect(w).toBeLessThanOrEqual(50); }
  expect(tier30).toBeGreaterThanOrEqual(19);
  expect(tier30).toBeLessThanOrEqual(25);
  expect(runGlobs[0]).toBeGreaterThanOrEqual(60);
});
