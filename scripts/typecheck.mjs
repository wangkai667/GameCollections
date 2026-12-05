#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const GAMES = [
  'pachinko-rogue',
  'backpack-forge',
  'kingdom-defense',
  'wc-gobble',
  'wc-hexa-sort',
  'wc-level-devil',
  'wc-stacktris',
  'wc-eggy-car',
  'wc-sausage-flip',
  'wc-slice-master',
  'wc-splashy-merge',
  'wc-jelly-run',
  'wc-man-runner',
  'wc-zhenxie-2048',
  'sb-mosquito-slap',
  'sb-rainbow-orbit',
  'sb-pixel-vet',
  'sb-voxel-tps',
  'sb-zombie-rescue',
  'sb-arena-fps',
];

function findTsc() {
  const candidates = [
    '/Applications/LayaAirIDE.app/Contents/Resources/node_modules/.bin/tsc',
    '/usr/local/bin/tsc',
    'tsc',
  ];
  for (const c of candidates) {
    if (c === 'tsc' || fs.existsSync(c)) return c;
  }
  return 'tsc';
}

const tsc = findTsc();
for (const game of GAMES) {
  const tsconfig = path.join(ROOT, 'projects', game, 'tsconfig.json');
  console.log(`[typecheck] Checking projects/${game} ...`);
  execFileSync(tsc, ['-p', tsconfig, '--noEmit'], { stdio: 'inherit' });
  console.log(`[typecheck] PASS: projects/${game}`);
}
console.log(`[typecheck] All ${GAMES.length} LayaAir 3.4 projects passed strict TypeScript checks!`);
