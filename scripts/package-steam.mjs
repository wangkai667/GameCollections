#!/usr/bin/env node
/**
 * Steam PC & Steam Deck Standalone Packaging Pipeline (`npm run package:steam`).
 *
 * Exports ready-to-build Electron + Steamworks desktop projects for both 3D flagship shooters:
 *   - release/steam/arena-grapple-3d/  (《灰盒钩索 FPS / Arena Grapple 3D》)
 *   - release/steam/midnight-rescue/   (《暗夜街区双枪 / Midnight Rescue》)
 *
 * Each output includes:
 *   - Self-contained standalone LayaAir 3.4 WebGL bundle (`app/index.html`, `app/bundle.js`, `app/libs/`, `app/assets/`)
 *   - Electron Main + Secure Steamworks IPC Preload (`electron/main.cjs`, `electron/preload.cjs`)
 *   - `electron-builder` multi-OS config (Windows NSIS/Portable, macOS DMG, Linux/SteamOS AppImage)
 *   - `steam_appid.txt`, `steam_achievements.json`, and SteamPipe `steamcmd/*.vdf` upload scripts
 */

import fs from 'node:fs';
import path from 'node:path';
import { ROOT, isMainModule } from './env.mjs';
import { buildSandbox3 } from './build-sandbox-3.mjs';

const DIST_SANDBOX = path.join(ROOT, 'dist', 'sandbox');
const DIST_LIBS = path.join(ROOT, 'dist', 'libs');
const STEAM_TPL = path.join(ROOT, 'packaging', 'steam');
const RELEASE_STEAM = path.join(ROOT, 'release', 'steam');

const STEAM_TARGETS = [
  {
    srcId: 'sb-arena-fps',
    slug: 'arena-grapple-3d',
    appId: 'com.flagship.arenagrapple3d',
    steamAppId: Number(process.env.STEAM_APP_ID_AFPS || 480),
    depotWin: Number(process.env.STEAM_DEPOT_WIN_AFPS || 481),
    depotLinux: Number(process.env.STEAM_DEPOT_LINUX_AFPS || 482),
    title: 'Arena Grapple 3D — 灰盒钩索 FPS',
    shortName: 'ArenaGrapple3D',
    bg: '#09142B',
    accent: '#38BDF8',
    achievements: [
      { apiName: 'first_blood', displayName: 'First Blood / 首杀入场', desc: 'Eliminate 10 enemies total.' },
      { apiName: 'aerial_ace', displayName: 'Aerial Ace / 空战王牌', desc: 'Reach Style Rank S or higher.' },
      { apiName: 'parry_master', displayName: 'Parry Master / 蓝拳弹反', desc: 'Parry an enemy energy orb with [V].' },
      { apiName: 'synergy_awakened', displayName: 'Synergy Awakened / 双模组超进化', desc: 'Activate any Dual-Mod Synergy.' },
      { apiName: 'tower_climber', displayName: 'Tower Climber / 赛博登塔者', desc: 'Defeat Cyber Tower Floor 5 Boss.' },
      { apiName: 'tower_legend', displayName: 'Tower Legend / 虚空宗师', desc: 'Clear Cyber Tower Floor 10.' },
      { apiName: 'daily_runner', displayName: 'Daily Runner / 每日极速', desc: 'Finish a Daily Global-Seed Gauntlet.' },
      { apiName: 'titan_slayer', displayName: 'Titan Slayer / 泰坦终结者', desc: 'Destroy OMEGA-09 Titan Mech.' },
    ],
  },
  {
    srcId: 'sb-zombie-rescue',
    slug: 'midnight-rescue',
    appId: 'com.flagship.midnightrescue',
    steamAppId: Number(process.env.STEAM_APP_ID_ZR || 480),
    depotWin: Number(process.env.STEAM_DEPOT_WIN_ZR || 483),
    depotLinux: Number(process.env.STEAM_DEPOT_LINUX_ZR || 484),
    title: 'Midnight Rescue — 暗夜街区双枪',
    shortName: 'MidnightRescue',
    bg: '#140F2D',
    accent: '#C084FC',
    achievements: [
      { apiName: 'first_extract', displayName: 'First Extract / 首次撤离', desc: 'Successfully extract from any district.' },
      { apiName: 'zero_collateral', displayName: 'Clean Ops / 零误伤精英', desc: 'Extract with under 5% vehicle collateral.' },
      { apiName: 'vip_hunter', displayName: 'VIP Hunter / 血月救援官', desc: 'Rescue the Golden VIP during Blood-Moon Overtime.' },
      { apiName: 'juggernaut_down', displayName: 'Juggernaut Down / 暴君终结者', desc: 'Defeat the District 5 Street Boss.' },
      { apiName: 'evo_master', displayName: 'Evo Master / 超武觉醒', desc: 'Awaken any Super-Weapon Evolution.' },
      { apiName: 'contract_daredevil', displayName: 'Daredevil / 三契约死士', desc: 'Clear a run with 3 active Hazard Contracts.' },
      { apiName: 'hive_breaker', displayName: 'Hive Breaker / 血巢清道夫', desc: 'Complete a Blood Hive Purge district.' },
      { apiName: 'endless_survivor', displayName: 'Endless Survivor / 无尽暗夜王', desc: 'Survive through Endless District 8.' },
    ],
  },
  {
    srcId: 'sb-rainbow-orbit',
    slug: 'rainbow-orbit',
    is2D: true,
    appId: 'com.flagship.rainboworbit',
    steamAppId: Number(process.env.STEAM_APP_ID_ORBIT || 480),
    depotWin: Number(process.env.STEAM_DEPOT_WIN_ORBIT || 485),
    depotLinux: Number(process.env.STEAM_DEPOT_LINUX_ORBIT || 486),
    title: 'Rainbow Orbit Draw — 彩虹引力画线',
    shortName: 'RainbowOrbitDraw',
    bg: '#BFE3FF',
    accent: '#F472B6',
    achievements: [
      { apiName: 'first_flight', displayName: 'First Orbit / 初次归星', desc: 'Complete your first orbit landing.' },
      { apiName: 'perfect_three', displayName: 'Triple Star / 满星画师', desc: 'Clear a stage with all 3 stars.' },
      { apiName: 'par_artist', displayName: 'PAR Economist / 精省大师', desc: 'Earn a PAR Ink Mastery Crown.' },
      { apiName: 'graze_master', displayName: 'Crystal Grazer / 擦晶惊鸿', desc: 'Clear a stage after a daring crystal graze.' },
      { apiName: 'portal_hopper', displayName: 'Wormhole Hopper / 星门旅者', desc: 'Teleport through a wormhole and land.' },
      { apiName: 'cloud_acrobat', displayName: 'Cloud Acrobat / 粉云杂技师', desc: 'Land after 2+ strong bounces in one flight.' },
      { apiName: 'zero_ink_zen', displayName: 'Zero-Ink Zen / 零墨禅心', desc: 'Clear a stage without drawing any strokes.' },
      { apiName: 'speed_comet', displayName: 'Comet Sprint / 极速彗星', desc: 'Land with 3 stars in under 2.6 seconds.' },
      { apiName: 'chapter_one', displayName: 'Dawn Lantern / 晨露圣灯', desc: 'Clear Story Chapter 1 (Stage 12).' },
      { apiName: 'endless_10', displayName: 'Endless Explorer / 无尽新锐', desc: 'Clear Endless Journey Stage ∞10.' },
      { apiName: 'endless_25', displayName: 'Orbit Grandmaster / 星渊宗师', desc: 'Conquer Endless Master Trial ∞25.' },
      { apiName: 'daily_hero', displayName: 'Daily Stargazer / 每日摘星手', desc: 'Complete a Daily Global-Seed Challenge.' },
    ],
  },
];

function copyDirRecursive(src, dst) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) copyDirRecursive(s, d);
    else fs.copyFileSync(s, d);
  }
}

function makeStandaloneSteamHtml(target) {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0,maximum-scale=1.0,user-scalable=no" />
  <title>${target.title}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: 100%; height: 100%; overflow: hidden;
      background: ${target.bg};
      font-family: system-ui, -apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif;
      touch-action: none; user-select: none;
    }
  </style>
</head>
<body>
  <script src="./libs/laya.core.js"></script>
  <script src="./libs/laya.webgl_2D.js"></script>
  ${target.is2D ? '' : '<script src="./libs/laya.d3.js"></script>\n  <script src="./libs/laya.webgl_3D.js"></script>\n  <script src="./libs/laya.gltf.js"></script>'}
  <script src="./bundle.js"></script>
  <script>
    Laya.Config.useRetinalCanvas = true;
    Laya.Config.isAntialias = true;
    Laya.Config.defaultFont = /Windows/i.test(navigator.userAgent) ? 'Microsoft YaHei' : /(Macintosh|Mac OS|iPhone|iPad|iPod)/i.test(navigator.userAgent) ? 'PingFang SC' : 'sans-serif';
    if (Laya.TextRenderConfig) {
      Laya.TextRenderConfig.maxFontScale = 4;
      Laya.TextRenderConfig.scaleFontWithCtx = true;
    }
    Laya.init({
      designWidth: window.innerWidth,
      designHeight: window.innerHeight,
      scaleMode: Laya.Stage.SCALE_FULL,
      alignH: Laya.Stage.ALIGN_CENTER,
      alignV: Laya.Stage.ALIGN_MIDDLE,
      screenMode: Laya.Stage.SCREEN_NONE,
      backgroundColor: '${target.bg}'
    }).then(function () {
      if (Laya.Browser && Laya.Browser.canvas && Laya.Browser.canvas.source) {
        Laya.Browser.canvas.source.lang = document.documentElement.lang || 'zh-CN';
      }
      if (Laya.TextRenderConfig && Laya.TextRenderConfig.fontScale < 2) {
        Laya.TextRenderConfig.scaleFontWithCtx = false;
        Laya.TextRenderConfig.fontScale = 2;
      }
      if (typeof window.__BOOT_LAYA_GAME__ === 'function') {
        window.__BOOT_LAYA_GAME__();
      }
    }).catch(function (err) {
      console.error('LayaAir Steam boot error:', err);
    });
  </script>
</body>
</html>
`;
}

function makeAppSvgIcon(target) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${target.bg}"/>
      <stop offset="100%" stop-color="#040712"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" rx="96" fill="url(#bg)"/>
  <polygon points="92,48 464,48 464,420 420,464 48,464 48,92" fill="none" stroke="${target.accent}" stroke-width="18"/>
  <circle cx="256" cy="256" r="118" fill="none" stroke="${target.accent}" stroke-width="16"/>
  <line x1="256" y1="92" x2="256" y2="178" stroke="#FFFFFF" stroke-width="16" stroke-linecap="round"/>
  <line x1="256" y1="334" x2="256" y2="420" stroke="#FFFFFF" stroke-width="16" stroke-linecap="round"/>
  <line x1="92" y1="256" x2="178" y2="256" stroke="#FFFFFF" stroke-width="16" stroke-linecap="round"/>
  <line x1="334" y1="256" x2="420" y2="256" stroke="#FFFFFF" stroke-width="16" stroke-linecap="round"/>
  <circle cx="256" cy="256" r="24" fill="#FACC15"/>
</svg>
`;
}

function makeSteamPipeVdf(target) {
  const appBuild = `"appbuild"
{
  "appid" "${target.steamAppId}"
  "desc" "${target.shortName} Commercial Release Build"
  "buildoutput" "../steam_output"
  "contentroot" "../dist_electron"
  "setlive" "beta"
  "depots"
  {
    "${target.depotWin}" "depot_build_win.vdf"
    "${target.depotLinux}" "depot_build_linux.vdf"
  }
}
`;
  const depotWin = `"DepotBuildConfig"
{
  "DepotID" "${target.depotWin}"
  "FileMapping"
  {
    "LocalPath" "win-unpacked/*"
    "DepotPath" "."
    "recursive" "1"
  }
  "FileExclusion" "*.pdb"
}
`;
  const depotLinux = `"DepotBuildConfig"
{
  "DepotID" "${target.depotLinux}"
  "FileMapping"
  {
    "LocalPath" "linux-unpacked/*"
    "DepotPath" "."
    "recursive" "1"
  }
}
`;
  return { appBuild, depotWin, depotLinux };
}

export async function packageSteam() {
  await buildSandbox3();
  fs.rmSync(RELEASE_STEAM, { recursive: true, force: true });
  fs.mkdirSync(RELEASE_STEAM, { recursive: true });

  const outputs = [];
  for (const t of STEAM_TARGETS) {
    const outRoot = path.join(RELEASE_STEAM, t.slug);
    const appDir = path.join(outRoot, 'app');
    const elecDir = path.join(outRoot, 'electron');
    const vdfDir = path.join(outRoot, 'steamcmd');
    const buildResDir = path.join(outRoot, 'build-resources');
    fs.mkdirSync(appDir, { recursive: true });
    fs.mkdirSync(elecDir, { recursive: true });
    fs.mkdirSync(vdfDir, { recursive: true });
    fs.mkdirSync(buildResDir, { recursive: true });

    // 1. Copy standalone LayaAir engine libs (2D-only for 2D titles!), bundle & assets
    const srcGameDir = path.join(DIST_SANDBOX, t.srcId);
    fs.copyFileSync(path.join(srcGameDir, 'bundle.js'), path.join(appDir, 'bundle.js'));
    if (t.is2D) {
      const libsDst = path.join(appDir, 'libs');
      fs.mkdirSync(libsDst, { recursive: true });
      for (const lib of ['laya.core.js', 'laya.webgl_2D.js']) {
        fs.copyFileSync(path.join(DIST_LIBS, lib), path.join(libsDst, lib));
      }
    } else {
      copyDirRecursive(DIST_LIBS, path.join(appDir, 'libs'));
    }
    copyDirRecursive(path.join(srcGameDir, 'assets'), path.join(appDir, 'assets'));
    fs.writeFileSync(path.join(appDir, 'index.html'), makeStandaloneSteamHtml(t), 'utf8');

    // 2. Copy Electron + Steamworks IPC wrapper
    fs.copyFileSync(path.join(STEAM_TPL, 'main.cjs'), path.join(elecDir, 'main.cjs'));
    fs.copyFileSync(path.join(STEAM_TPL, 'preload.cjs'), path.join(elecDir, 'preload.cjs'));

    // 3. Emit metadata, icon, steam_appid.txt, achievement manifest & SteamPipe VDFs
    fs.writeFileSync(
      path.join(outRoot, 'release-meta.json'),
      JSON.stringify({ slug: t.slug, title: t.title, steamAppId: t.steamAppId, bg: t.bg }, null, 2),
      'utf8'
    );
    fs.writeFileSync(path.join(outRoot, 'steam_appid.txt'), `${t.steamAppId}\n`, 'utf8');
    fs.writeFileSync(
      path.join(outRoot, 'steam_achievements.json'),
      JSON.stringify({ appId: t.steamAppId, achievements: t.achievements }, null, 2),
      'utf8'
    );
    fs.writeFileSync(path.join(buildResDir, 'icon.svg'), makeAppSvgIcon(t), 'utf8');

    const vdfs = makeSteamPipeVdf(t);
    fs.writeFileSync(path.join(vdfDir, 'app_build.vdf'), vdfs.appBuild, 'utf8');
    fs.writeFileSync(path.join(vdfDir, 'depot_build_win.vdf'), vdfs.depotWin, 'utf8');
    fs.writeFileSync(path.join(vdfDir, 'depot_build_linux.vdf'), vdfs.depotLinux, 'utf8');

    // 4. Emit Electron + electron-builder package.json
    const pkg = {
      name: t.slug,
      version: '1.0.0',
      private: true,
      description: t.title,
      main: 'electron/main.cjs',
      scripts: {
        start: 'electron .',
        'dist:win': 'electron-builder --win dir nsis',
        'dist:mac': 'electron-builder --mac dmg',
        'dist:linux': 'electron-builder --linux dir AppImage',
        'dist:all': 'electron-builder --win --mac --linux',
      },
      dependencies: {
        'steamworks.js': '^0.3.1',
      },
      devDependencies: {
        electron: '^33.2.0',
        'electron-builder': '^25.1.8',
      },
      build: {
        appId: t.appId,
        productName: t.shortName,
        directories: { output: 'dist_electron', buildResources: 'build-resources' },
        files: ['app/**/*', 'electron/**/*', 'release-meta.json', 'steam_appid.txt'],
        win: { target: ['nsis', 'dir'] },
        mac: { category: 'public.app-category.action-games', target: ['dmg'] },
        linux: { category: 'Game', target: ['AppImage', 'dir'] },
      },
    };
    fs.writeFileSync(path.join(outRoot, 'package.json'), JSON.stringify(pkg, null, 2), 'utf8');

    const readme = `# ${t.title} — Steam PC & Steam Deck Release Package

## 1. Local Launch (Electron + Steamworks IPC)
\`\`\`bash
cd release/steam/${t.slug}
npm install
npm start
\`\`\`

## 2. Build Distributable Binaries (Windows / macOS / SteamOS Linux)
\`\`\`bash
npm run dist:win     # Windows x64 (.exe + win-unpacked)
npm run dist:linux   # Steam Deck / SteamOS (AppImage + linux-unpacked)
npm run dist:mac     # macOS (.dmg)
\`\`\`

## 3. Upload to Steamworks via SteamPipe
1. Replace \`steam_appid.txt\` and \`steamcmd/*.vdf\` IDs with your Steamworks Partner AppID/DepotIDs.
2. Import \`steam_achievements.json\` in Steamworks Partner -> Stats & Achievements.
3. Run: \`steamcmd +login <user> +run_app_build ${path.join('steamcmd', 'app_build.vdf')} +quit\`.
`;
    fs.writeFileSync(path.join(outRoot, 'README-STEAM.md'), readme, 'utf8');
    outputs.push(outRoot);
    console.log(`[package-steam] Exported ${path.relative(ROOT, outRoot)} (Steam AppID ${t.steamAppId}, ${t.achievements.length} achievements)`);
  }
  return outputs;
}

if (isMainModule(import.meta.url)) {
  packageSteam().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
