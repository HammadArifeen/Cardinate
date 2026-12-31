/**
 * Balance report. `npx tsx scripts/sim.ts [section] [runs] [mutation ids...]`, sections: skills, bosses, grime, pops, mutations, companions, all.
 * Work is split over 3 child processes.
 */
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import type { CompanionId, MutationId, RunState } from '../src/contract/types';
import { TARGETS } from '../src/engine/balance';
import { COMPANION_IDS } from '../src/engine/companions';
import { engine } from '../src/engine/index';
import { MUTATION_IDS } from '../src/engine/mutations';
import { hashSeed } from '../src/engine/rng';
import { playRun, type PopStyle, type Skill } from './bots';

interface Job { label: string; skill: Skill; runs: number; grime?: number; companion?: CompanionId; level?: number; mutation?: MutationId; pops?: PopStyle; /** play one endless-target stage at this index instead of a run */ solo?: number }
interface Tally { label: string; runs: number; wins: number; plays: number; winPlays: number; stages: number[]; points: number; popShare: number; crumbs: number; bonus: number; muts: number; /** 'stage 4 sponge' or 'goal ...' to [met, beaten] */ met: Record<string, [number, number]> }

const WORKERS = 3;

/** Decks and mutations a run typically has at a stage, taken from good runs that got there. */
function soloState(index: number, i: number): RunState | null {
  const start = engine.newRun({ mode: 'run', seed: `solo${i}`, companion: 'blip', companionLevel: 2, grime: 0 }).state;
  start.x.unlockedA = 0; // no mutations: this compares popping habits, not builds
  start.x.unlockedB = 0;
  let s = start;
  while (s.stage.index < index) {
    s.stage.target = 1;
    s = playRun(s, { skill: 'good', pops: 'smart', rng: { rng: i } }, true).state;
    while (s.phase.t !== 'stage') {
      const p = s.phase;
      const a = p.t === 'draft' ? { t: 'draftPick' as const, index: 0 } : p.t === 'doors' ? { t: 'door' as const, index: 0 } : p.t === 'shop' ? { t: 'shopLeave' as const } : p.t === 'lab' ? { t: 'labSkip' as const } : p.t === 'mutation' ? { t: 'mutationPick' as const, index: 0 } : { t: 'eventLeave' as const };
      s = engine.apply(s, a).state;
      if (s.phase.t === 'over') return null;
    }
  }
  s.stage.target = 1e9;
  return s;
}

function work(job: Job, from: number, to: number): Tally {
  const t: Tally = { label: job.label, runs: 0, wins: 0, plays: 0, winPlays: 0, stages: Array(13).fill(0), points: 0, popShare: 0, crumbs: 0, bonus: 0, muts: 0, met: {} };
  const count = (key: string, ok: boolean) => { const m = (t.met[key] ??= [0, 0]); m[0]++; m[1] += ok ? 1 : 0; };
  for (let i = from; i < to; i++) {
    const bot = { skill: job.skill, pops: job.pops ?? 'smart', rng: { rng: hashSeed(`bot${i}`) } };
    let start: RunState | null;
    if (job.solo !== undefined) start = soloState(job.solo, i);
    else {
      start = engine.newRun({ mode: 'run', seed: `sim${i}`, companion: job.companion ?? COMPANION_IDS[i % COMPANION_IDS.length], companionLevel: job.level ?? 2, grime: job.grime ?? 0 }).state;
      if (job.mutation) start.mutations.push({ id: job.mutation, n: 1 });
    }
    if (!start) continue;
    const before = start.stats.score;
    const r = playRun(start, bot, job.solo !== undefined, ({ stage: st }) => {
      if (st.mode === 'boss') count(`stage ${String(st.index + 1).padStart(2)} ${st.cleaner!.id}`, st.status === 'cleared');
      if (st.bonus) count(`goal, world ${Math.floor(st.index / 4) + 1}, ${st.bonus.kind} ${st.bonus.need}`, st.bonus.done);
    });
    t.runs++;
    t.wins += r.won ? 1 : 0;
    t.plays += r.plays;
    t.winPlays += r.won ? r.plays : 0;
    t.stages[Math.min(12, r.stages)]++;
    t.points += r.state.stats.score - before;
    t.popShare += r.popPoints / Math.max(1, r.state.stats.score - before);
    t.crumbs += r.state.stats.crumbsEarned;
    t.bonus += r.state.stats.bonusDone;
    t.muts += r.state.mutations.reduce((n, m) => n + m.n, 0);
  }
  return t;
}

async function runJobs(jobs: Job[]): Promise<Map<string, Tally>> {
  const tasks = jobs.flatMap((job) => {
    const size = Math.max(4, Math.ceil(job.runs / WORKERS / 2));
    return Array.from({ length: Math.ceil(job.runs / size) }, (_, k) => ({ job, from: k * size, to: Math.min(job.runs, (k + 1) * size) }));
  });
  const out = new Map<string, Tally>();
  await Promise.all(Array.from({ length: Math.min(WORKERS, tasks.length) }, () => new Promise<void>((done, fail) => {
    const child = fork(fileURLToPath(import.meta.url), ['--worker'], { execArgv: process.execArgv });
    const next = () => {
      const task = tasks.shift();
      if (task) child.send(task);
      else { child.disconnect(); done(); }
    };
    child.on('message', (t: Tally) => {
      const have = out.get(t.label);
      if (!have) out.set(t.label, t);
      else {
        for (const k of ['runs', 'wins', 'plays', 'winPlays', 'points', 'popShare', 'crumbs', 'bonus', 'muts'] as const) have[k] += t[k];
        t.stages.forEach((n, i) => { have.stages[i] += n; });
        for (const [k, [n, ok]] of Object.entries(t.met)) have.met[k] = [(have.met[k]?.[0] ?? 0) + n, (have.met[k]?.[1] ?? 0) + ok];
      }
      next();
    });
    child.on('exit', (code) => { if (code) fail(new Error(`worker exited with ${code}`)); });
    next();
  })));
  return out;
}

const pct = (n: number, d: number): string => `${Math.round((100 * n) / Math.max(1, d))}%`.padStart(5);
const reach = (t: Tally, n: number): number => t.stages.slice(n).reduce((a, b) => a + b, 0);
const meanStages = (t: Tally): number => t.stages.reduce((a, n, i) => a + n * i, 0) / t.runs;

function table(tallies: Tally[]): void {
  console.log(`${'who'.padEnd(22)} runs   win  cleared: 1    2    3    4    6    8   10   11 | avg  min  min(won) bonus crumbs muts popPts`);
  for (const t of tallies) {
    console.log(`${t.label.padEnd(22)}${String(t.runs).padStart(5)} ${pct(t.wins, t.runs)}      ${[1, 2, 3, 4, 6, 8, 10, 11].map((n) => pct(reach(t, n), t.runs)).join('')} |${meanStages(t).toFixed(1).padStart(5)}${((t.plays / t.runs) * 0.1).toFixed(1).padStart(5)}${(t.winPlays / Math.max(1, t.wins) * 0.1).toFixed(1).padStart(8)}${(t.bonus / t.runs).toFixed(1).padStart(6)}${(t.crumbs / t.runs).toFixed(0).padStart(7)}${(t.muts / t.runs).toFixed(1).padStart(5)}${pct(t.popShare, t.runs)}`);
  }
}
async function report(title: string, jobs: Job[], sort = false): Promise<void> {
  const started = performance.now();
  const got = await runJobs(jobs);
  const rows = jobs.map((j) => got.get(j.label)!);
  if (sort) rows.sort((a, b) => b.wins / b.runs - a.wins / a.runs || meanStages(b) - meanStages(a));
  console.log(`\n== ${title} (${((performance.now() - started) / 1000).toFixed(0)}s) ==`);
  table(rows);
}

async function main(): Promise<void> {
  const section = process.argv[2] ?? 'all', n = Number(process.argv[3] ?? 0);
  const only = process.argv.slice(4) as MutationId[];
  const on = (name: string) => section === name || section === 'all';
  console.log('targets', TARGETS.join(' '));
  if (on('skills')) await report('Skill, grime 0', (['beginner', 'casual', 'good'] as Skill[]).map((skill) => ({ label: skill, skill, runs: n || 300 })));
  if (on('bosses')) {
    const skills: Skill[] = ['beginner', 'casual', 'good'];
    const got = await runJobs(skills.map((skill) => ({ label: skill, skill, runs: n || 600 })));
    const met = skills.map((k) => got.get(k)!.met);
    console.log(`\n== Bosses beaten and goals met, of those reached ==\n${''.padEnd(34)}${skills.map((k) => k.padStart(16)).join('')}`);
    for (const key of [...new Set(met.flatMap((m) => Object.keys(m)))].sort()) console.log(`${key.padEnd(34)}${met.map((m) => (m[key] ? `${pct(m[key][1], m[key][0])} of ${String(m[key][0]).padStart(4)}` : '-').padStart(16)).join('')}`);
  }
  if (on('grime')) await report('Good bot by grime', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((grime) => ({ label: `grime ${grime}`, skill: 'good', grime, runs: n || 240 })));
  if (on('pops')) {
    await report('Pop habit over whole runs, good bot', (['mid', 'end', 'smart'] as PopStyle[]).map((pops) => ({ label: `pop ${pops}`, skill: 'good', pops, runs: n || 150 })));
    for (const solo of [0, 5, 10]) {
      const got = await runJobs((['mid', 'end', 'smart'] as PopStyle[]).map((pops) => ({ label: pops, skill: 'good', pops, solo, runs: n || 120 })));
      console.log(`\n== Pop habit, one unlimited stage ${solo + 1} == ${[...got.values()].map((t) => `${t.label}: ${Math.round(t.points / t.runs)}`).join('   ')}`);
    }
  }
  if (on('companions')) await report('Companions, casual bot', COMPANION_IDS.map((companion) => ({ label: companion, skill: 'casual', companion, runs: n || 150 })), true);
  if (on('mutations')) await report('Starting with one mutation, good bot', [{ label: '(none)', skill: 'good', runs: n || 90 }, ...(only.length ? only : MUTATION_IDS).map((mutation): Job => ({ label: mutation, skill: 'good', mutation, runs: n || 90 }))], true);
}

if (process.argv.includes('--worker')) process.on('message', (m: { job: Job; from: number; to: number }) => process.send!(work(m.job, m.from, m.to)));
else await main();
