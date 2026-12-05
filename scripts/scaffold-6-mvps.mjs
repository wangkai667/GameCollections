#!/usr/bin/env node
/**
 * Scaffolds all 6 new LayaAir 3.4 MVP standalone projects under projects/<id>/
 * sharing packages/framework via symlink and reusing local LayaAir.d.ts.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const MVP_GAMES = [
  { id: 'pachinko-rogue', className: 'PachinkoRogueGameEntry', bg: '#130E24' },
  { id: 'backpack-forge', className: 'BackpackForgeGameEntry', bg: '#2C1C12' },
  { id: 'kingdom-defense', className: 'KingdomDefenseGameEntry', bg: '#14333C' },
  { id: 'grid-tactics', className: 'GridTacticsGameEntry', bg: '#12151F' },
  { id: 'dice-multiplier', className: 'DiceMultiplierGameEntry', bg: '#08241C' },
  { id: 'arena-survivor', className: 'ArenaSurvivorGameEntry', bg: '#151218' },
];

const LAYA_DTS = '/Applications/LayaAirIDE.app/Contents/Resources/engine/types/LayaAir.d.ts';

function ensureSymlink(target, linkPath) {
  fs.mkdirSync(path.dirname(linkPath), { recursive: true });
  try {
    fs.rmSync(linkPath, { recursive: true, force: true });
  } catch {
    // ignore
  }
  const type = process.platform === 'win32' ? 'junction' : 'dir';
  const relTarget = process.platform === 'win32' ? path.resolve(target) : path.relative(path.dirname(linkPath), target);
  fs.symlinkSync(relTarget, linkPath, type);
}

for (const g of MVP_GAMES) {
  const dir = path.join(ROOT, 'projects', g.id);
  fs.mkdirSync(path.join(dir, 'src', 'game'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'settings'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'engine', 'types'), { recursive: true });

  // .laya descriptor
  fs.writeFileSync(path.join(dir, `${g.id}.laya`), JSON.stringify({ version: '3.4.0-beta.1' }, null, 2) + '\n', 'utf8');

  // tsconfig.json (strict TypeScript)
  fs.writeFileSync(
    path.join(dir, 'tsconfig.json'),
    JSON.stringify(
      {
        compilerOptions: {
          module: 'es6',
          target: 'es2020',
          strict: true,
          strictNullChecks: true,
          noEmitHelpers: true,
          sourceMap: false,
          experimentalDecorators: true,
          skipLibCheck: true,
          moduleResolution: 'node',
          allowSyntheticDefaultImports: true,
        },
        include: ['./src', './engine'],
      },
      null,
      2
    ) + '\n',
    'utf8'
  );

  // settings/PlayerSettings.json (strictly 2D, heavy 3D modules disabled)
  fs.writeFileSync(
    path.join(dir, 'settings', 'PlayerSettings.json'),
    JSON.stringify(
      {
        resolution: {
          designWidth: 1280,
          designHeight: 720,
          scaleMode: 'full',
          alignV: 'middle',
          alignH: 'center',
          screenMode: 'none',
          backgroundColor: g.bg,
        },
        '2D': { useRetinalCanvas: true },
        modules: {
          'laya.d3': false,
          'laya.ui': false,
          'laya.ani': false,
          'laya.device': false,
          'laya.html': false,
          'laya.tiledmap': false,
          'laya.particle': false,
          'laya.spine': false,
          'laya.gltf': false,
          'laya.physics': false,
          'laya.physics2D': false,
          'laya.physics3D': false,
          'laya.physics3D.wasm': false,
        },
      },
      null,
      2
    ) + '\n',
    'utf8'
  );

  // Symlink packages/framework -> src/framework
  ensureSymlink(path.join(ROOT, 'packages', 'framework'), path.join(dir, 'src', 'framework'));

  // Copy LayaAir.d.ts
  const dstDts = path.join(dir, 'engine', 'types', 'LayaAir.d.ts');
  if (fs.existsSync(LAYA_DTS) && !fs.existsSync(dstDts)) {
    fs.copyFileSync(LAYA_DTS, dstDts);
  }

  // src/Main.ts
  const mainTs = `import { GameRootComponent } from './framework/components/GameRootComponent';
import { BaseGameEntry } from './framework/core/BaseGameEntry';
import { IPlatformAdapter } from './framework/interfaces/IPlatformAdapter';
import { SteamAdapter } from './framework/platform/adapters/SteamAdapter';
import { WeChatAdapter } from './framework/platform/adapters/WeChatAdapter';
import { WebMockAdapter } from './framework/platform/adapters/WebMockAdapter';
import { ${g.className} } from './game/${g.className}';

const { regClass } = Laya;

function resolvePlatformAdapter(): IPlatformAdapter {
    const g = globalThis as { wx?: unknown; __THREE_IN_ONE_MODE__?: string };
    if (typeof g.wx !== 'undefined') return new WeChatAdapter();
    if (g.__THREE_IN_ONE_MODE__ === 'steam-premium') return new SteamAdapter();
    return new WebMockAdapter('minigame-iaa');
}

@regClass()
export class Main extends GameRootComponent {
    protected override createEntry(root: Laya.Sprite): BaseGameEntry {
        return new ${g.className}(root, resolvePlatformAdapter());
    }
}

export function bootStandaloneWeb(): void {
    const host = new Laya.Sprite();
    host.name = '${g.className}Host';
    Laya.stage.addChild(host);
    const entry = new ${g.className}(host, resolvePlatformAdapter());
    entry.start();
}

(globalThis as { __BOOT_LAYA_GAME__?: () => void }).__BOOT_LAYA_GAME__ = bootStandaloneWeb;
`;
  fs.writeFileSync(path.join(dir, 'src', 'Main.ts'), mainTs, 'utf8');
  console.log(`[scaffold-6-mvps] Ready: projects/${g.id}`);
}
