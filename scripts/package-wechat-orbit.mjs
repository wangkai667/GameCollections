#!/usr/bin/env node
/**
 * WeChat Mini-Game Standalone Launch Kit (`npm run package:wechat:orbit`).
 *
 * Exports a ready-to-preview & upload WeChat Mini-Game project at:
 *   - release/wechat/rainbow-orbit/
 *
 * Includes official LayaAir 3.4 WeChat Mini-Game runtime chain:
 *   - `weapp-adapter.js` (DOM/Canvas/Storage/Event adapter)
 *   - `libs/laya.core.js` + `libs/laya.webgl_2D.js` + `libs/laya.adapter-weixin.js`
 *   - `bundle.js` + trimmed active `assets/` (< 4 MB WeChat main-package cap!)
 *   - `game.json`, `project.config.json` (bound to AppID wxcdfba40d60505d2a), `game.js`
 */

import fs from 'node:fs';
import path from 'node:path';
import { ROOT, isMainModule, loadEsbuild } from './env.mjs';
import { buildSandbox3 } from './build-sandbox-3.mjs';

const DIST_SANDBOX = path.join(ROOT, 'dist', 'sandbox', 'sb-rainbow-orbit');
const DIST_LIBS = path.join(ROOT, 'dist', 'libs');
const OUT_DIR = path.join(ROOT, 'release', 'wechat', 'rainbow-orbit');
const SHARE_CARD_SRC = path.join(ROOT, 'release', 'store-assets', 'rainbow-orbit', 'wechat_share_500x400.jpg');
const LAYA_WX_TPL = '/Applications/LayaAirIDE.app/Contents/Resources/template/release/wxgame/weapp-adapter.js';
const LAYA_WX_ADAPTER = '/Applications/LayaAirIDE.app/Contents/Resources/engine/libs/laya.adapter-weixin.js';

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

function dirSizeBytes(dir) {
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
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

export async function packageWeChatOrbit() {
  await buildSandbox3();
  emptyDirPreserveInode(OUT_DIR);
  fs.mkdirSync(path.join(OUT_DIR, 'libs'), { recursive: true });

  // 1. Copy official WeChat Mini-Game weapp-adapter.js + LayaAir 3.4 2D + WeChat adapter libs
  if (!fs.existsSync(LAYA_WX_TPL)) {
    throw new Error(`[package-wechat-orbit] Missing Laya weapp-adapter.js at ${LAYA_WX_TPL}`);
  }
  if (!fs.existsSync(LAYA_WX_ADAPTER)) {
    throw new Error(`[package-wechat-orbit] Missing Laya laya.adapter-weixin.js at ${LAYA_WX_ADAPTER}`);
  }
  let adapterSrc = fs.readFileSync(LAYA_WX_TPL, 'utf8');
  const rawTouchBlock = `    touchEvent.touches = event.touches;\n    touchEvent.targetTouches = Array.prototype.slice.call(event.touches);\n    touchEvent.changedTouches = event.changedTouches;`;
  const normTouchBlock = `    var _normTouches = function (list) {\n      if (!list || !list.length) return [];\n      var out = new Array(list.length);\n      for (var ti = 0; ti < list.length; ti++) {\n        var t = list[ti];\n        if (t && typeof t.pageX === 'number' && typeof t.pageY === 'number') {\n          out[ti] = t;\n        } else if (t) {\n          var px = typeof t.pageX === 'number' ? t.pageX : (typeof t.clientX === 'number' ? t.clientX : (t.screenX || 0));\n          var py = typeof t.pageY === 'number' ? t.pageY : (typeof t.clientY === 'number' ? t.clientY : (t.screenY || 0));\n          out[ti] = { identifier: t.identifier, clientX: px, clientY: py, pageX: px, pageY: py, screenX: t.screenX || px, screenY: t.screenY || py };\n        }\n      }\n      return out;\n    };\n    touchEvent.touches = _normTouches(event.touches);\n    touchEvent.targetTouches = touchEvent.touches.slice();\n    touchEvent.changedTouches = _normTouches(event.changedTouches);`;
  const rawTouchBlockCrLf = rawTouchBlock.replace(/\n/g, '\r\n');
  if (adapterSrc.includes(rawTouchBlock)) {
    adapterSrc = adapterSrc.replace(rawTouchBlock, normTouchBlock);
  } else if (adapterSrc.includes(rawTouchBlockCrLf)) {
    adapterSrc = adapterSrc.replace(rawTouchBlockCrLf, normTouchBlock);
  } else {
    // Also handle tab-indented weapp-adapter.js
    const tabRaw = rawTouchBlock.replace(/^    /gm, '\t    ');
    const tabRawCrLf = tabRaw.replace(/\n/g, '\r\n');
    if (adapterSrc.includes(tabRaw)) adapterSrc = adapterSrc.replace(tabRaw, normTouchBlock);
    else if (adapterSrc.includes(tabRawCrLf)) adapterSrc = adapterSrc.replace(tabRawCrLf, normTouchBlock);
  }
  // Also fix weapp-adapter.js bug where wx.getSystemInfoSync().devicePixelRatio is undefined (WeChat returns .pixelRatio!)
  adapterSrc = adapterSrc.replace(
    'devicePixelRatio = _wx$getSystemInfoSync.devicePixelRatio;',
    'devicePixelRatio = _wx$getSystemInfoSync.devicePixelRatio || _wx$getSystemInfoSync.pixelRatio || 2;'
  );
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
  for (const lib of ['laya.core.js', 'laya.webgl_2D.js']) {
    const libSrc = fs.readFileSync(path.join(DIST_LIBS, lib), 'utf8');
    await writeMinifiedJs(libSrc, path.join(OUT_DIR, 'libs', lib));
  }
  await writeMinifiedJs(fs.readFileSync(LAYA_WX_ADAPTER, 'utf8'), path.join(OUT_DIR, 'libs', 'laya.adapter-weixin.js'));
  await writeMinifiedJs(fs.readFileSync(path.join(DIST_SANDBOX, 'bundle.js'), 'utf8'), path.join(OUT_DIR, 'bundle.js'));
  copyDirRecursive(path.join(DIST_SANDBOX, 'assets'), path.join(OUT_DIR, 'assets'));
  if (fs.existsSync(SHARE_CARD_SRC)) {
    fs.mkdirSync(path.join(OUT_DIR, 'assets'), { recursive: true });
    fs.copyFileSync(SHARE_CARD_SRC, path.join(OUT_DIR, 'assets', 'share_card.jpg'));
  }

  // 2. WeChat Mini-Game game.json (Landscape + 60fps + safe timeout)
  const gameJson = {
    deviceOrientation: 'landscape',
    showStatusBar: false,
    networkTimeout: {
      request: 10000,
      connectSocket: 10000,
      uploadFile: 10000,
      downloadFile: 10000,
    },
  };
  fs.writeFileSync(path.join(OUT_DIR, 'game.json'), JSON.stringify(gameJson, null, 2), 'utf8');

  // 3. WeChat DevTools project.config.json (bound to registered AppID)
  const appid = process.env.WECHAT_APPID_ORBIT || 'wxcdfba40d60505d2a';
  const projectConfig = {
    description: '画个路 — 物理画线一笔画益智闯关微信小游戏',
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
    appid,
    projectname: 'rainbow-orbit-draw',
  };
  fs.writeFileSync(path.join(OUT_DIR, 'project.config.json'), JSON.stringify(projectConfig, null, 2), 'utf8');

  // 4. WeChat Mini-Game Entry Bootstrapper (game.js)
  const gameJs = `// WeChat Mini-Game Bootstrap for 《画个路》 (AppID: ${appid})
require('./weapp-adapter.js');
require('./libs/laya.core.js');
require('./libs/laya.webgl_2D.js');
require('./libs/laya.adapter-weixin.js');
require('./bundle.js');

if (typeof wx !== 'undefined') {
  try {
    if (wx.showShareMenu) {
      wx.showShareMenu({ withShareTicket: true, menus: ['shareAppMessage', 'shareTimeline'] });
    }
    var buildSharePayload = function (forTimeline) {
      var ctx = globalThis.__ORBIT_SHARE_CONTEXT__ || {};
      var mode = ctx.mode || 'endless';
      var stage = Number(ctx.stage) || 1;
      var title = '《画个路》一笔画线解谜！单指画线物理闯关，子弹时间随时救场超解压！';
      if (ctx.won && mode === 'endless' && stage >= 10) {
        title = '我在《画个路》一笔画线冲过第' + stage + '关！第10关后真烧脑，来试试你能画到哪关？';
      } else if (mode === 'endless' && stage >= 10) {
        title = '卡在《画个路》第' + stage + '关物理画线了！求大佬帮我一笔画条路过去！';
      } else if (ctx.isPlayground) {
        title = '弹球+反重力+星际大炮！《画个路》游乐场第' + stage + '关太解压了，快来玩！';
      } else if (mode === 'daily') {
        title = '今天的《画个路》每日神图太有意思了，一笔画线闯关来比比谁用墨更省！';
      } else if (ctx.won && Number(ctx.stars) >= 3) {
        title = '三星通关《画个路》！一笔画条彩虹路带小云团回家，这物理益智小游戏真上头！';
      }
      return {
        title: title,
        imageUrl: 'assets/share_card.jpg',
        query: 'from=' + (forTimeline ? 'timeline' : 'card') + '&mode=' + mode + '&stage=' + stage,
      };
    };
    if (wx.onShareAppMessage) {
      wx.onShareAppMessage(function () {
        return buildSharePayload(false);
      });
    }
    if (wx.onShareTimeline) {
      wx.onShareTimeline(function () {
        return buildSharePayload(true);
      });
    }
  } catch (_) {}
}

var info = { windowWidth: 1280, windowHeight: 720 };
try {
  if (typeof wx !== 'undefined') {
    if (wx.getWindowInfo) info = wx.getWindowInfo();
    else if (wx.getSystemInfoSync) info = wx.getSystemInfoSync();
  }
} catch (_) {}

try {
  if (typeof wx !== 'undefined' && typeof wx.setPreferredFramesPerSecond === 'function') {
    wx.setPreferredFramesPerSecond(60);
  }
} catch (_) {}

// Always render at 100% NATIVE physical Retina DPR (3x/4x) + WebGL2 MSAA so mobile screens never suffer lossy upscaling!
Laya.Config.useRetinalCanvas = true;
Laya.Config.isAntialias = true;
Laya.Config.useWebGL2 = true;
if (Laya.TextRenderConfig) {
  Laya.TextRenderConfig.maxFontScale = 4;
  Laya.TextRenderConfig.scaleFontWithCtx = true;
}

Laya.init({
  designWidth: info.windowWidth || 1280,
  designHeight: info.windowHeight || 720,
  scaleMode: Laya.Stage.SCALE_FULL,
  alignH: Laya.Stage.ALIGN_CENTER,
  alignV: Laya.Stage.ALIGN_MIDDLE,
  screenMode: Laya.Stage.SCREEN_HORIZONTAL,
  backgroundColor: '#BFE3FF',
}).then(function () {
  // Ensure crisp native Retina canvas + text atlas density on 2x/3x/4x mobile screens (fix weapp-adapter missing devicePixelRatio)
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
  if (typeof globalThis.__BOOT_LAYA_GAME__ === 'function') {
    globalThis.__BOOT_LAYA_GAME__();
  }
}).catch(function (err) {
  console.error('[RainbowOrbit] WeChat boot error:', err);
});
`;
  fs.writeFileSync(path.join(OUT_DIR, 'game.js'), gameJs, 'utf8');

  const readme = `# 《画个路》 — 微信小游戏上架包

- **已绑定 AppID**：\`${appid}\`
- **导入路径**：\`release/wechat/rainbow-orbit/\`
- **内置适配链**：\`weapp-adapter.js\` + \`laya.core.js\` + \`laya.webgl_2D.js\` + \`laya.adapter-weixin.js\` + \`bundle.js\` + 本地音频/图标资源。
`;
  fs.writeFileSync(path.join(OUT_DIR, 'README-WECHAT.md'), readme, 'utf8');

  const bytes = dirSizeBytes(OUT_DIR);
  const kb = (bytes / 1024).toFixed(1);
  if (bytes > 4 * 1024 * 1024) {
    throw new Error(`[package-wechat-orbit] Package exceeded WeChat 4MB main-package cap: ${(bytes / 1048576).toFixed(2)} MB`);
  }
  console.log(`[package-wechat-orbit] Exported release/wechat/rainbow-orbit/ (AppID ${appid}, ${kb} KB / 4096 KB WeChat cap)`);
  return OUT_DIR;
}

if (isMainModule(import.meta.url)) {
  packageWeChatOrbit().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
