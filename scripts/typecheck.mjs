#!/usr/bin/env node
import path from 'node:path';
import { ROOT, listAllProjects, runTsc } from './env.mjs';

const DEFAULT_GAMES = [
  'wc-jelly-run',
  'wc-zhenxie-2048',
  'sb-mosquito-slap',
  'sb-rainbow-orbit',
  'sb-voxel-tps',
  'sb-zombie-rescue',
  'sb-arena-fps',
];

const args = process.argv.slice(2);
const games = args.includes('--all')
  ? listAllProjects()
  : args.length > 0
    ? args
    : DEFAULT_GAMES;

for (const game of games) {
  const tsconfig = path.join(ROOT, 'projects', game, 'tsconfig.json');
  console.log(`[typecheck] Checking projects/${game} ...`);
  runTsc(['-p', tsconfig, '--noEmit']);
  console.log(`[typecheck] PASS: projects/${game}`);
}
console.log(`[typecheck] All ${games.length} LayaAir 3.4 projects passed strict TypeScript checks!`);
