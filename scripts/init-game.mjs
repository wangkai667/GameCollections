#!/usr/bin/env node
/**
 * Cross-platform (macOS / Linux / Windows) initializer for LayaAir 3.x Monorepo sub-games.
 * - Creates directory symlinks (junction on Windows) for src/framework and src/incremental.
 * - Ensures LayaAir.d.ts is linked/copied into each project's engine/types/ directory.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const GAMES = ['ink-sword', 'core-mining', 'neon-arc'];
const LAYA_ENGINE_TYPES_CANDIDATES = [
  '/Applications/LayaAirIDE.app/Contents/Resources/engine/types',
  path.resolve(ROOT, '../2d入门示例/engine/types'),
];

function ensureSymlink(target, linkPath) {
  fs.mkdirSync(path.dirname(linkPath), { recursive: true });
  try {
    const stat = fs.lstatSync(linkPath);
    if (stat.isSymbolicLink() || stat.isDirectory() || stat.isFile()) {
      fs.rmSync(linkPath, { recursive: true, force: true });
    }
  } catch {
    // Does not exist yet
  }
  const type = process.platform === 'win32' ? 'junction' : 'dir';
  const relTarget = process.platform === 'win32'
    ? path.resolve(target)
    : path.relative(path.dirname(linkPath), target);
  fs.symlinkSync(relTarget, linkPath, type);
}

function findLayaTypesDir() {
  for (const dir of LAYA_ENGINE_TYPES_CANDIDATES) {
    if (fs.existsSync(path.join(dir, 'LayaAir.d.ts'))) {
      return dir;
    }
  }
  return null;
}

const targetGames = process.argv.slice(2).length > 0 ? process.argv.slice(2) : GAMES;
const layaTypesDir = findLayaTypesDir();

for (const game of targetGames) {
  const projectDir = path.join(ROOT, 'projects', game);
  const srcDir = path.join(projectDir, 'src');
  fs.mkdirSync(srcDir, { recursive: true });

  ensureSymlink(path.join(ROOT, 'packages', 'framework'), path.join(srcDir, 'framework'));
  ensureSymlink(path.join(ROOT, 'packages', 'incremental'), path.join(srcDir, 'incremental'));

  if (layaTypesDir) {
    const destTypesDir = path.join(projectDir, 'engine', 'types');
    fs.mkdirSync(destTypesDir, { recursive: true });
    const srcDts = path.join(layaTypesDir, 'LayaAir.d.ts');
    const destDts = path.join(destTypesDir, 'LayaAir.d.ts');
    if (!fs.existsSync(destDts)) {
      fs.copyFileSync(srcDts, destDts);
    }
  }
  console.log(`[init-game] Ready: projects/${game}`);
}
