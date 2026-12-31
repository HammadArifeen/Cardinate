// `npm run sim -- [section] [runs]`: runs scripts/sim.ts through tsx.
import { spawnSync } from 'node:child_process';
const { status } = spawnSync('npx', ['tsx', 'scripts/sim.ts', ...process.argv.slice(2)], { stdio: 'inherit' });
process.exit(status ?? 1);
