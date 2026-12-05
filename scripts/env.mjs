import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const ROOT = path.resolve(__dirname, '..');

const require = createRequire(import.meta.url);

/**
 * Cross-platform ESM entrypoint check (handles Windows case-insensitive drive letters).
 */
export function isMainModule(metaUrl) {
  if (!process.argv[1]) return false;
  const entry = path.resolve(process.argv[1]);
  const self = path.resolve(fileURLToPath(metaUrl));
  return process.platform === 'win32'
    ? entry.toLowerCase() === self.toLowerCase()
    : entry === self;
}

/**
 * Resolves esbuild from local node_modules first, then optional LayaAirIDE locations.
 */
export function loadEsbuild() {
  const candidates = [
    'esbuild',
    process.env.LAYA_IDE_DIR ? path.join(process.env.LAYA_IDE_DIR, 'node_modules', 'esbuild') : null,
    '/Applications/LayaAirIDE.app/Contents/Resources/node_modules/esbuild',
  ].filter(Boolean);

  for (const id of candidates) {
    try {
      return require(id);
    } catch {
      // Try next candidate
    }
  }
  throw new Error(
    '[env] Cannot locate "esbuild". Please run `npm install` in the repository root (or set LAYA_IDE_DIR).'
  );
}

/**
 * Resolves the directory containing LayaAir 3.4 WebGL runtime libraries (laya.core.js, etc.).
 * Supports explicit env vars, local LayaAirIDE installations, and the repo's vendored release libs.
 */
export function resolveLayaLibsDir(requiredLibs = ['laya.core.js', 'laya.webgl_2D.js']) {
  const localAppData = process.env.LOCALAPPDATA || '';
  const programFiles = process.env.ProgramFiles || 'C:\\Program Files';
  const programFilesX86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';

  const candidates = [
    process.env.LAYA_LIBS_DIR,
    process.env.LAYA_IDE_DIR ? path.join(process.env.LAYA_IDE_DIR, 'engine', 'libs') : null,
    process.env.LAYA_IDE_DIR ? path.join(process.env.LAYA_IDE_DIR, 'resources', 'engine', 'libs') : null,
    '/Applications/LayaAirIDE.app/Contents/Resources/engine/libs',
    localAppData ? path.join(localAppData, 'Programs', 'LayaAirIDE', 'resources', 'engine', 'libs') : null,
    path.join(programFiles, 'LayaAirIDE', 'resources', 'engine', 'libs'),
    path.join(programFilesX86, 'LayaAirIDE', 'resources', 'engine', 'libs'),
    path.join(ROOT, 'dist', 'libs'),
    path.join(ROOT, 'release', 'steam', 'arena-grapple-3d', 'app', 'libs'),
    path.join(ROOT, 'release', 'steam', 'midnight-rescue', 'app', 'libs'),
    path.join(ROOT, 'release', 'taptap', 'arena-grapple-3d', 'www', 'libs'),
    path.join(ROOT, 'release', 'taptap', 'midnight-rescue', 'www', 'libs'),
  ].filter(Boolean);

  for (const dir of candidates) {
    if (requiredLibs.every((lib) => fs.existsSync(path.join(dir, lib)))) {
      return dir;
    }
  }

  throw new Error(
    `[env] Missing LayaAir runtime libraries (${requiredLibs.join(', ')}). ` +
      'Set LAYA_LIBS_DIR to your LayaAirIDE engine/libs directory or restore release/*/libs.'
  );
}

/**
 * Resolves a directory containing LayaAir.d.ts (for project init / scaffolding).
 */
export function resolveLayaTypesDir() {
  const localAppData = process.env.LOCALAPPDATA || '';
  const candidates = [
    process.env.LAYA_TYPES_DIR,
    process.env.LAYA_IDE_DIR ? path.join(process.env.LAYA_IDE_DIR, 'engine', 'types') : null,
    process.env.LAYA_IDE_DIR ? path.join(process.env.LAYA_IDE_DIR, 'resources', 'engine', 'types') : null,
    '/Applications/LayaAirIDE.app/Contents/Resources/engine/types',
    localAppData ? path.join(localAppData, 'Programs', 'LayaAirIDE', 'resources', 'engine', 'types') : null,
    path.resolve(ROOT, '../2d入门示例/engine/types'),
  ].filter(Boolean);

  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'LayaAir.d.ts'))) {
      return dir;
    }
  }

  // Fallback to any existing sub-project that already carries engine/types/LayaAir.d.ts
  const projectsDir = path.join(ROOT, 'projects');
  if (fs.existsSync(projectsDir)) {
    for (const entry of fs.readdirSync(projectsDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const d = path.join(projectsDir, entry.name, 'engine', 'types');
      if (fs.existsSync(path.join(d, 'LayaAir.d.ts'))) {
        return d;
      }
    }
  }
  return null;
}

/**
 * Invokes TypeScript compiler (`tsc`) cross-platform without shell-escaping or .cmd issues on Windows.
 */
export function runTsc(args, options = {}) {
  const localTscJs = path.join(ROOT, 'node_modules', 'typescript', 'bin', 'tsc');
  if (fs.existsSync(localTscJs)) {
    return execFileSync(process.execPath, [localTscJs, ...args], { stdio: 'inherit', ...options });
  }

  const ideTscCandidates = [
    process.env.LAYA_IDE_DIR ? path.join(process.env.LAYA_IDE_DIR, 'node_modules', 'typescript', 'bin', 'tsc') : null,
    '/Applications/LayaAirIDE.app/Contents/Resources/node_modules/typescript/bin/tsc',
    '/Applications/LayaAirIDE.app/Contents/Resources/node_modules/.bin/tsc',
  ].filter(Boolean);

  for (const c of ideTscCandidates) {
    if (fs.existsSync(c)) {
      if (c.endsWith(path.join('typescript', 'bin', 'tsc'))) {
        return execFileSync(process.execPath, [c, ...args], { stdio: 'inherit', ...options });
      }
      return execFileSync(c, args, { stdio: 'inherit', ...options });
    }
  }

  // Fallback to PATH (use shell on Windows so tsc.cmd resolves cleanly)
  const cmd = process.platform === 'win32' ? 'tsc.cmd' : 'tsc';
  return execFileSync(cmd, args, {
    stdio: 'inherit',
    shell: process.platform === 'win32',
    ...options,
  });
}

/**
 * Generates a collision-free temporary .mjs file path inside os.tmpdir().
 */
export function makeTempMjsPath(prefix) {
  const safe = String(prefix || 'mod').replace(/[^a-zA-Z0-9_-]/g, '_');
  const rand = Math.random().toString(36).slice(2, 8);
  return path.join(os.tmpdir(), `gc_${safe}_${process.pid}_${Date.now()}_${rand}.mjs`);
}

/**
 * Safely creates/replaces a directory symlink (junction on Windows, relative dir symlink on POSIX)
 * without ever deleting files inside an existing symlink/junction target.
 */
export function ensureDirLink(target, linkPath) {
  fs.mkdirSync(path.dirname(linkPath), { recursive: true });
  try {
    const stat = fs.lstatSync(linkPath);
    if (stat.isSymbolicLink()) {
      fs.unlinkSync(linkPath);
    } else if (stat.isDirectory()) {
      fs.rmSync(linkPath, { recursive: true, force: true });
    } else {
      fs.unlinkSync(linkPath);
    }
  } catch {
    // Does not exist yet
  }

  const type = process.platform === 'win32' ? 'junction' : 'dir';
  const linkTarget =
    process.platform === 'win32'
      ? path.resolve(target)
      : path.relative(path.dirname(linkPath), target);
  fs.symlinkSync(linkTarget, linkPath, type);
}

/**
 * Lists all LayaAir sub-project directory names under projects/.
 */
export function listAllProjects() {
  const projectsDir = path.join(ROOT, 'projects');
  if (!fs.existsSync(projectsDir)) return [];
  return fs
    .readdirSync(projectsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(projectsDir, d.name, 'src')))
    .map((d) => d.name)
    .sort();
}
