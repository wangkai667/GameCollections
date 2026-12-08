#!/usr/bin/env node
/**
 * WeChat & Douyin Mini-Game Portrait 3D Standalone Launch Kit (`npm run package:wechat:spire`).
 *
 * Exports a ready-to-preview & upload 9:16 Portrait 3D Mini-Game project at:
 *   - release/wechat/arcane-spire/
 *
 * Key Commercial Architecture:
 *   - Strict <= 4 MB Main Package (`weapp-adapter.js` + minified Laya 3.4 3D libs + `bundle.js` + `game.js` + share card)
 *   - Asynchronous Subpackages (`subpackages/models/` ~2.7MB GLBs + `subpackages/audio/` ~232KB M4As)
 *     so First Frame boots immediately in Portrait 9:16 while 3D rigs & audio hot-swap seamlessly on ready!
 *   - Unified WeChat (`wx`) + Douyin (`tt`) runtime compatibility (`project.config.json` + `project.tt.json`)
 *   - Pure IAA voluntary Rewarded Video Ad unit mapping (`globalThis.__WX_AD_UNITS__`)
 */

import fs from 'node:fs';
import path from 'node:path';
import { ROOT, isMainModule, loadEsbuild } from './env.mjs';
import { buildSandbox3 } from './build-sandbox-3.mjs';

const DIST_SANDBOX = path.join(ROOT, 'dist', 'sandbox', 'sb-mage-tower');
const DIST_LIBS = path.join(ROOT, 'dist', 'libs');
const OUT_DIR = path.join(ROOT, 'release', 'wechat', 'arcane-spire');
const SHARE_CARD_SRC = path.join(ROOT, 'release', 'store-assets', 'arcane-spire', 'wechat_share_500x400.jpg');
const LAYA_WX_TPL = '/Applications/LayaAirIDE.app/Contents/Resources/template/release/wxgame/weapp-adapter.js';
const LAYA_WX_ADAPTER = '/Applications/LayaAirIDE.app/Contents/Resources/engine/libs/laya.adapter-weixin.js';

const LAYA_3D_LIBS = ['laya.core.js', 'laya.webgl_2D.js', 'laya.d3.js', 'laya.webgl_3D.js', 'laya.gltf.js'];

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

function dirSizeBytes(dir, excludeTopDir = null) {
  if (!fs.existsSync(dir)) return 0;
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (excludeTopDir && entry.name === excludeTopDir) continue;
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) total += dirSizeBytes(p);
    else total += fs.statSync(p).size;
  }
  return total;
}

function emptyDirPreserveInode(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
    return;
  }
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    fs.rmSync(path.join(dir, entry.name), { recursive: true, force: true });
  }
}

export async function packageWeChatSpire() {
  await buildSandbox3();
  emptyDirPreserveInode(OUT_DIR);
  fs.mkdirSync(path.join(OUT_DIR, 'libs'), { recursive: true });
  fs.mkdirSync(path.join(OUT_DIR, 'subpackages', 'models'), { recursive: true });
  fs.mkdirSync(path.join(OUT_DIR, 'subpackages', 'audio'), { recursive: true });

  if (!fs.existsSync(LAYA_WX_TPL)) {
    throw new Error(`[package-wechat-spire] Missing Laya weapp-adapter.js at ${LAYA_WX_TPL}`);
  }
  if (!fs.existsSync(LAYA_WX_ADAPTER)) {
    throw new Error(`[package-wechat-spire] Missing Laya laya.adapter-weixin.js at ${LAYA_WX_ADAPTER}`);
  }

  // 1. Patch & minify official weapp-adapter.js (touch normalization + pixelRatio fix + Douyin `tt` bridge)
  let adapterSrc = fs.readFileSync(LAYA_WX_TPL, 'utf8');
  const rawTouchBlock = `    touchEvent.touches = event.touches;\n    touchEvent.targetTouches = Array.prototype.slice.call(event.touches);\n    touchEvent.changedTouches = event.changedTouches;`;
  const normTouchBlock = `    var _normTouches = function (list) {\n      if (!list || !list.length) return [];\n      var out = new Array(list.length);\n      for (var ti = 0; ti < list.length; ti++) {\n        var t = list[ti];\n        if (t && typeof t.pageX === 'number' && typeof t.pageY === 'number') {\n          out[ti] = t;\n        } else if (t) {\n          var px = typeof t.pageX === 'number' ? t.pageX : (typeof t.clientX === 'number' ? t.clientX : (t.screenX || 0));\n          var py = typeof t.pageY === 'number' ? t.pageY : (typeof t.clientY === 'number' ? t.clientY : (t.screenY || 0));\n          out[ti] = { identifier: t.identifier, clientX: px, clientY: py, pageX: px, pageY: py, screenX: t.screenX || px, screenY: t.screenY || py };\n        }\n      }\n      return out;\n    };\n    touchEvent.touches = _normTouches(event.touches);\n    touchEvent.targetTouches = touchEvent.touches.slice();\n    touchEvent.changedTouches = _normTouches(event.changedTouches);`;
  const rawTouchBlockCrLf = rawTouchBlock.replace(/\n/g, '\r\n');
  if (adapterSrc.includes(rawTouchBlock)) {
    adapterSrc = adapterSrc.replace(rawTouchBlock, normTouchBlock);
  } else if (adapterSrc.includes(rawTouchBlockCrLf)) {
    adapterSrc = adapterSrc.replace(rawTouchBlockCrLf, normTouchBlock);
  } else {
    const tabRaw = rawTouchBlock.replace(/^    /gm, '\t    ');
    const tabRawCrLf = tabRaw.replace(/\n/g, '\r\n');
    if (adapterSrc.includes(tabRaw)) adapterSrc = adapterSrc.replace(tabRaw, normTouchBlock);
    else if (adapterSrc.includes(tabRawCrLf)) adapterSrc = adapterSrc.replace(tabRawCrLf, normTouchBlock);
  }
  adapterSrc = adapterSrc.replace(
    'devicePixelRatio = _wx$getSystemInfoSync.devicePixelRatio;',
    'devicePixelRatio = _wx$getSystemInfoSync.devicePixelRatio || _wx$getSystemInfoSync.pixelRatio || 2;'
  );
  // Douyin MiniGame shim: alias global `tt` to `wx` if running inside ByteDance Douyin runtime
  const ttShim = `if (typeof wx === 'undefined' && typeof tt !== 'undefined') { globalThis.wx = tt; }\n`;
  adapterSrc = ttShim + adapterSrc;

  const esbuild = loadEsbuild();
  const writeMinifiedJs = async (srcText, outPath) => {
    const res = await esbuild.transform(srcText, {
      loader: 'js',
      minify: true,
      target: 'es2019',
      legalComments: 'none',
    });
    fs.writeFileSync(outPath, res.code, 'utf8');
  };

  await writeMinifiedJs(adapterSrc, path.join(OUT_DIR, 'weapp-adapter.js'));
  for (const lib of LAYA_3D_LIBS) {
    const libSrc = fs.readFileSync(path.join(DIST_LIBS, lib), 'utf8');
    await writeMinifiedJs(libSrc, path.join(OUT_DIR, 'libs', lib));
  }
  await writeMinifiedJs(fs.readFileSync(LAYA_WX_ADAPTER, 'utf8'), path.join(OUT_DIR, 'libs', 'laya.adapter-weixin.js'));
  await writeMinifiedJs(fs.readFileSync(path.join(DIST_SANDBOX, 'bundle.js'), 'utf8'), path.join(OUT_DIR, 'bundle.js'));

  // 2. Place heavy 3D GLB models & M4A audio into WeChat/Douyin Subpackages (keeps Main Package ~2.0 MB << 4 MB cap!)
  copyDirRecursive(path.join(DIST_SANDBOX, 'assets', 'models'), path.join(OUT_DIR, 'subpackages', 'models'));
  copyDirRecursive(path.join(DIST_SANDBOX, 'assets', 'audio'), path.join(OUT_DIR, 'subpackages', 'audio'));
  fs.writeFileSync(
    path.join(OUT_DIR, 'subpackages', 'models', 'game.js'),
    `globalThis.__MT_ASSET_BASE_MODELS__ = 'subpackages/models';\nif (typeof globalThis.__MT_ON_SUBPACKAGE_READY__ === 'function') globalThis.__MT_ON_SUBPACKAGE_READY__('models');\n`,
    'utf8'
  );
  fs.writeFileSync(
    path.join(OUT_DIR, 'subpackages', 'audio', 'game.js'),
    `globalThis.__MT_ASSET_BASE_AUDIO__ = 'subpackages/audio';\nif (typeof globalThis.__MT_ON_SUBPACKAGE_READY__ === 'function') globalThis.__MT_ON_SUBPACKAGE_READY__('audio');\n`,
    'utf8'
  );

  // Copy tiny 2D textures & share card into main package assets/
  copyDirRecursive(path.join(DIST_SANDBOX, 'assets', 'textures'), path.join(OUT_DIR, 'assets', 'textures'));
  if (fs.existsSync(SHARE_CARD_SRC)) {
    fs.mkdirSync(path.join(OUT_DIR, 'assets'), { recursive: true });
    fs.copyFileSync(SHARE_CARD_SRC, path.join(OUT_DIR, 'assets', 'share_card.jpg'));
  }

  // 3. WeChat / Douyin game.json (Portrait 9:16 + Subpackages)
  const gameJson = {
    deviceOrientation: 'portrait',
    showStatusBar: false,
    networkTimeout: {
      request: 10000,
      connectSocket: 10000,
      uploadFile: 10000,
      downloadFile: 10000,
    },
    subpackages: [
      { name: 'models', root: 'subpackages/models/' },
      { name: 'audio', root: 'subpackages/audio/' },
    ],
  };
  fs.writeFileSync(path.join(OUT_DIR, 'game.json'), JSON.stringify(gameJson, null, 2), 'utf8');

  // 4. WeChat DevTools project.config.json & Douyin DevTools project.tt.json
  const wxAppId = process.env.WECHAT_APPID_SPIRE || 'touristappid';
  const ttAppId = process.env.DOUYIN_APPID_SPIRE || 'tt_arcane_spire_placeholder';
  const projectConfig = {
    description: '星穹魔塔 — 9:16 竖屏真 3D 单塔肉鸽放置塔防微信小游戏 (纯 IAA)',
    setting: {
      urlCheck: false,
      es6: true,
      enhance: true,
      postcss: false,
      minified: true,
      compileHotReLoad: false,
      ignoreUploadUnusedFiles: true,
    },
    compileType: 'game',
    libVersion: 'latest',
    appid: wxAppId,
    projectname: 'arcane-spire-3d',
  };
  fs.writeFileSync(path.join(OUT_DIR, 'project.config.json'), JSON.stringify(projectConfig, null, 2), 'utf8');

  const projectTtConfig = {
    miniprogramRoot: './',
    projectname: 'arcane-spire-3d-tt',
    appid: ttAppId,
    setting: {
      urlCheck: false,
      es6: true,
      minified: true,
    },
  };
  fs.writeFileSync(path.join(OUT_DIR, 'project.tt.json'), JSON.stringify(projectTtConfig, null, 2), 'utf8');

  // 5. Portrait Mini-Game Entry Bootstrapper (`game.js`)
  const adUnits = {
    revive: process.env.WX_AD_REVIVE || 'PLACEHOLDER_REVIVE',
    double_reward: process.env.WX_AD_DOUBLE || 'PLACEHOLDER_DOUBLE',
    boon_reroll: process.env.WX_AD_REROLL || 'PLACEHOLDER_REROLL',
    rune_pull: process.env.WX_AD_RUNE || 'PLACEHOLDER_RUNE',
    offline_double: process.env.WX_AD_OFFLINE || 'PLACEHOLDER_OFFLINE',
    lab_speedup: process.env.WX_AD_LAB || 'PLACEHOLDER_LAB',
    free_souls: process.env.WX_AD_SUPPLY || 'PLACEHOLDER_SUPPLY',
    speed_boost: process.env.WX_AD_SPEED || 'PLACEHOLDER_SPEED',
    gold_rush: process.env.WX_AD_GOLD || 'PLACEHOLDER_GOLD',
  };

  const gameJs = `// WeChat & Douyin 9:16 Portrait 3D Mini-Game Bootstrap for 《星穹魔塔 Arcane Spire》
if (typeof wx === 'undefined' && typeof tt !== 'undefined') { globalThis.wx = tt; }
globalThis.__WX_AD_UNITS__ = ${JSON.stringify(adUnits)};
// Point subpackage paths before boot; subpackages will hot-load asynchronously right after boot!
globalThis.__MT_ASSET_BASE_MODELS__ = '';
globalThis.__MT_ASSET_BASE_AUDIO__ = '';

require('./weapp-adapter.js');
require('./libs/laya.core.js');
require('./libs/laya.webgl_2D.js');
require('./libs/laya.d3.js');
require('./libs/laya.webgl_3D.js');
require('./libs/laya.gltf.js');
require('./libs/laya.adapter-weixin.js');
require('./bundle.js');

var rt = typeof wx !== 'undefined' ? wx : (typeof tt !== 'undefined' ? tt : null);

if (rt) {
  try {
    if (rt.showShareMenu) {
      rt.showShareMenu({ withShareTicket: true, menus: ['shareAppMessage', 'shareTimeline'] });
    }
    var buildSharePayload = function (forTimeline) {
      var ctx = globalThis.__SPIRE_SHARE_CONTEXT__ || {};
      var world = ctx.worldName || '翡翠林地';
      var wave = Number(ctx.wave) || 1;
      var evo = Number(ctx.evolutions) || 0;
      var title = '《星穹魔塔》3D单手竖屏肉鸽塔防！超武觉醒+割草流星雨，零氪纯福利超解压！';
      if (ctx.mode === 'boss_rush' && ctx.victory) {
        title = '我在《星穹魔塔》首领车轮战连斩四王！你敢来挑战吗？';
      } else if (wave >= 15) {
        title = '我在《星穹魔塔》' + world + '硬抗到第' + wave + '波' + (evo > 0 ? '（觉醒' + evo + '把超武）' : '') + '，快来比比谁的BD更炸！';
      } else if (wave >= 5) {
        title = '刚在《星穹魔塔》斩杀第' + wave + '波世界首领！单手竖屏真3D塔防太上头了！';
      }
      return {
        title: title,
        imageUrl: 'assets/share_card.jpg',
        query: 'from=' + (forTimeline ? 'timeline' : 'card') + '&wave=' + wave + '&mode=' + (ctx.mode || 'campaign'),
      };
    };
    if (rt.onShareAppMessage) {
      rt.onShareAppMessage(function () { return buildSharePayload(false); });
    }
    if (rt.onShareTimeline) {
      rt.onShareTimeline(function () { return buildSharePayload(true); });
    }
    if (typeof rt.setPreferredFramesPerSecond === 'function') {
      rt.setPreferredFramesPerSecond(60);
    }
  } catch (_) {}
}

var info = { windowWidth: 390, windowHeight: 844, pixelRatio: 2 };
try {
  if (rt) {
    if (rt.getWindowInfo) info = rt.getWindowInfo();
    else if (rt.getSystemInfoSync) info = rt.getSystemInfoSync();
  }
} catch (_) {}

Laya.Config.useRetinalCanvas = true;
Laya.Config.isAntialias = true;
Laya.Config.useWebGL2 = true;
if (Laya.TextRenderConfig) {
  Laya.TextRenderConfig.maxFontScale = 4;
  Laya.TextRenderConfig.scaleFontWithCtx = true;
}

Laya.init({
  designWidth: info.windowWidth || 390,
  designHeight: info.windowHeight || 844,
  scaleMode: Laya.Stage.SCALE_FULL,
  alignH: Laya.Stage.ALIGN_CENTER,
  alignV: Laya.Stage.ALIGN_MIDDLE,
  screenMode: Laya.Stage.SCREEN_VERTICAL,
  backgroundColor: '#0E1525',
}).then(function () {
  try {
    var nativeDpr = (info && info.pixelRatio) || (Laya.Browser && Laya.Browser.pixelRatio) || 2;
    if (typeof window !== 'undefined' && (!window.devicePixelRatio || window.devicePixelRatio < nativeDpr)) {
      window.devicePixelRatio = nativeDpr;
    }
    if (Laya.PAL && Laya.PAL.browser && Laya.PAL.browser._pixelRatio && Laya.PAL.browser._pixelRatio < nativeDpr) {
      Laya.PAL.browser._pixelRatio = nativeDpr;
      if (Laya.stage && Laya.Browser) {
        Laya.stage.setScreenSize(Laya.Browser.width, Laya.Browser.height);
      }
    }
    var targetFontScale = Math.min(4, Math.max(2, Math.ceil(nativeDpr)));
    if (Laya.TextRenderConfig && Laya.TextRenderConfig.fontScale < targetFontScale) {
      Laya.TextRenderConfig.scaleFontWithCtx = false;
      Laya.TextRenderConfig.fontScale = targetFontScale;
    }
  } catch (_) {}

  // Boot game immediately with procedural fallback geometry (< 1.5s first frame!)
  if (typeof globalThis.__BOOT_LAYA_GAME__ === 'function') {
    globalThis.__BOOT_LAYA_GAME__();
  }

  // Load 3D GLB Models & Audio Subpackages asynchronously in background
  var loadSub = function (name) {
    if (rt && typeof rt.loadSubpackage === 'function') {
      rt.loadSubpackage({
        name: name,
        success: function () {
          if (name === 'models') globalThis.__MT_ASSET_BASE_MODELS__ = 'subpackages/models';
          if (name === 'audio') globalThis.__MT_ASSET_BASE_AUDIO__ = 'subpackages/audio';
          if (typeof globalThis.__MT_ON_SUBPACKAGE_READY__ === 'function') {
            globalThis.__MT_ON_SUBPACKAGE_READY__(name);
          }
        },
        fail: function (err) {
          console.warn('[ArcaneSpire] Subpackage load warning (' + name + '):', err);
        },
      });
    } else {
      // DevTools simulator fallback without subpackage isolation
      if (name === 'models') globalThis.__MT_ASSET_BASE_MODELS__ = 'subpackages/models';
      if (name === 'audio') globalThis.__MT_ASSET_BASE_AUDIO__ = 'subpackages/audio';
      if (typeof globalThis.__MT_ON_SUBPACKAGE_READY__ === 'function') {
        globalThis.__MT_ON_SUBPACKAGE_READY__(name);
      }
    }
  };
  loadSub('models');
  loadSub('audio');
}).catch(function (err) {
  console.error('[ArcaneSpire] MiniGame boot error:', err);
});
`;
  fs.writeFileSync(path.join(OUT_DIR, 'game.js'), gameJs, 'utf8');

  const mainBytes = dirSizeBytes(OUT_DIR, 'subpackages');
  const modelsSubBytes = dirSizeBytes(path.join(OUT_DIR, 'subpackages', 'models'));
  const audioSubBytes = dirSizeBytes(path.join(OUT_DIR, 'subpackages', 'audio'));
  const totalBytes = mainBytes + modelsSubBytes + audioSubBytes;

  if (mainBytes > 4 * 1024 * 1024) {
    throw new Error(`[package-wechat-spire] Main package exceeded WeChat 4MB cap: ${(mainBytes / 1048576).toFixed(2)} MB`);
  }
  if (totalBytes > 20 * 1024 * 1024) {
    throw new Error(`[package-wechat-spire] Total package exceeded WeChat 20MB cap: ${(totalBytes / 1048576).toFixed(2)} MB`);
  }

  const readme = `# 《星穹魔塔 Arcane Spire》 — 微信 / 抖音小游戏 9:16 竖屏上架包

- **竖屏形态**：9:16 单手竖屏 (\`deviceOrientation: "portrait"\`)，已适配微信/抖音右上角胶囊安全区与刘海屏。
- **包体结构（严格达标）**：
  - **主包大小**：\`${(mainBytes / 1024).toFixed(1)} KB\` / \`4096 KB\`（远低于 4MB 红线，秒开首帧！）
  - **3D 模型分包** (\`subpackages/models/\`)：\`${(modelsSubBytes / 1024).toFixed(1)} KB\`（异步后台加载并热替换真 3D 骨骼模型）
  - **音效分包** (\`subpackages/audio/\`)：\`${(audioSubBytes / 1024).toFixed(1)} KB\`（异步加载 BGM + 战斗音效）
  - **总包体大小**：\`${(totalBytes / 1024).toFixed(1)} KB\` / \`20480 KB\`
- **商业化与合规**：纯 IAA 激励视频变现（0 强制插屏、0 内购墙、每日广告频控上限、符文概率与保底公示、隐私政策前置同意）。

## 接入步骤
1. **微信开发者工具**：导入 \`release/wechat/arcane-spire/\`，替换 \`project.config.json\` 中的 \`appid\`，并在构建前配置环境变量 \`WX_AD_REVIVE\` / \`WX_AD_DOUBLE\` / \`WX_AD_REROLL\` / \`WX_AD_LAB\` / \`WX_AD_OFFLINE\` / \`WX_AD_SUPPLY\`（或直接编辑 \`game.js\` 顶部 \`__WX_AD_UNITS__\`）。
2. **抖音开发者工具**：导入同一目录（已内置 \`project.tt.json\` 与 \`tt\` 自动桥接），填入抖音 \`appid\` 与广告位 ID 即可真机预览上传。
`;
  fs.writeFileSync(path.join(OUT_DIR, 'README-WECHAT-DOUYIN.md'), readme, 'utf8');

  console.log(
    `[package-wechat-spire] Exported release/wechat/arcane-spire/ — Main: ${(mainBytes / 1024).toFixed(1)} KB / 4096 KB | Models sub: ${(modelsSubBytes / 1024).toFixed(1)} KB | Audio sub: ${(audioSubBytes / 1024).toFixed(1)} KB | Total: ${(totalBytes / 1024).toFixed(1)} KB`
  );
  return OUT_DIR;
}

if (isMainModule(import.meta.url)) {
  packageWeChatSpire().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
