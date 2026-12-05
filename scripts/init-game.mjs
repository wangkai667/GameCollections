#!/usr/bin/env node
/**
 * Cross-platform (macOS / Linux / Windows) initializer for LayaAir 3.x Monorepo sub-games.
 * - Creates directory symlinks (junction on Windows) for src/framework and src/incremental.
 * - Ensures LayaAir.d.ts is linked/copied into each project's engine/types/ directory.
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  ROOT,
  ensureDirLink,
  listAllProjects,
  resolveLayaTypesDir,
} from './env.mjs';

const INCREMENTAL_GAMES = new Set(['ink-sword', 'core-mining', 'neon-arc']);

const targetGames = process.argv.slice(2).length > 0 ? process.argv.slice(2) : listAllProjects();
const layaTypesDir = resolveLayaTypesDir();

for (const game of targetGames) {
  const projectDir = path.join(ROOT, 'projects', game);
  const srcDir = path.join(projectDir, 'src');
  fs.mkdirSync(srcDir, { recursive: true });

  ensureDirLink(path.join(ROOT, 'packages', 'framework'), path.join(srcDir, 'framework'));
  if (INCREMENTAL_GAMES.has(game)) {
    ensureDirLink(path.join(ROOT, 'packages', 'incremental'), path.join(srcDir, 'incremental'));
  }

  if (layaTypesDir) {
    const destTypesDir = path.join(projectDir, 'engine', 'types');
    fs.mkdirSync(destTypesDir, { recursive: true });
    const srcDts = path.join(layaTypesDir, 'LayaAir.d.ts');
    const destDts = path.join(destTypesDir, 'LayaAir.d.ts');
    if (!fs.existsSync(destDts) && fs.existsSync(srcDts)) {
      fs.copyFileSync(srcDts, destDts);
    }
  }
  console.log(`[init-game] Ready: projects/${game}`);
}
console.log(`[init-game] Initialized ${targetGames.length} LayaAir projects.`);
