#!/usr/bin/env node
/**
 * WeChat Mini-Game Standalone Portrait Launch Kit (`npm run package:wechat:untangle`).
 *
 * Exports a ready-to-preview & upload Portrait WeChat Mini-Game project at:
 *   - release/wechat/untangle-cord/
 *
 * Includes official LayaAir 3.4 WeChat Mini-Game runtime chain:
 *   - `weapp-adapter.js` (DOM/Canvas/Storage/Event adapter + touch & pixelRatio fixes)
 *   - `libs/laya.core.js` + `libs/laya.webgl_2D.js` + `libs/laya.adapter-weixin.js`
 *   - `bundle.js` (100% procedural 2.5D graphics & WebAudio ASMR — ultra-compact < 4 MB!)
 *   - `game.json` (portrait), `project.config.json`, `game.js`, `README-WECHAT.md`
 *
 * AppID defaults to `process.env.WECHAT_APPID_UNTANGLE || 'touristappid'` until your
 * dedicated 《解开耳机线》 WeChat Mini-Game AppID is ready.
 */

import fs from 'node:fs';
import path from 'node:path';
import { ROOT, isMainModule, loadEsbuild } from './env.mjs';
import { buildWechat8 } from './build-wechat-8.mjs';

const DIST_GAME = path.join(ROOT, 'dist', 'wechat', 'wc-untangle-cord');
const DIST_LIBS = path.join(ROOT, 'dist', 'libs');
const OUT_DIR = path.join(ROOT, 'release', 'wechat', 'untangle-cord');
const SHARE_CARD_SRC = path.join(ROOT, 'assets', 'portal', 'cover-untangle.jpg');
const LAYA_WX_TPL = '/Applications/LayaAirIDE.app/Contents/Resources/template/release/wxgame/weapp-adapter.js';
const LAYA_WX_ADAPTER = '/Applications/LayaAirIDE.app/Contents/Resources/engine/libs/laya.adapter-weixin.js';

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

export async function packageWeChatUntangle() {
  await buildWechat8();
  emptyDirPreserveInode(OUT_DIR);
  fs.mkdirSync(path.join(OUT_DIR, 'libs'), { recursive: true });

  // 1. Copy & patch official WeChat Mini-Game weapp-adapter.js + LayaAir 3.4 2D + WeChat adapter libs
  if (!fs.existsSync(LAYA_WX_TPL)) {
    throw new Error(`[package-wechat-untangle] Missing Laya weapp-adapter.js at ${LAYA_WX_TPL}`);
  }
  if (!fs.existsSync(LAYA_WX_ADAPTER)) {
    throw new Error(`[package-wechat-untangle] Missing Laya laya.adapter-weixin.js at ${LAYA_WX_ADAPTER}`);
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
    const tabRaw = rawTouchBlock.replace(/^    /gm, '\t    ');
    const tabRawCrLf = tabRaw.replace(/\n/g, '\r\n');
    if (adapterSrc.includes(tabRaw)) adapterSrc = adapterSrc.replace(tabRaw, normTouchBlock);
    else if (adapterSrc.includes(tabRawCrLf)) adapterSrc = adapterSrc.replace(tabRawCrLf, normTouchBlock);
  }
  // Fix weapp-adapter.js bug where wx.getSystemInfoSync().devicePixelRatio is undefined (WeChat returns .pixelRatio!)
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
  await writeMinifiedJs(fs.readFileSync(path.join(DIST_GAME, 'bundle.js'), 'utf8'), path.join(OUT_DIR, 'bundle.js'));

  const hasShareCard = fs.existsSync(SHARE_CARD_SRC);
  if (hasShareCard) {
    fs.mkdirSync(path.join(OUT_DIR, 'assets'), { recursive: true });
    fs.copyFileSync(SHARE_CARD_SRC, path.join(OUT_DIR, 'assets', 'share_card.jpg'));
  }

  // 2. WeChat Mini-Game game.json (Portrait 9:16 + full-screen status bar hidden)
  const gameJson = {
    deviceOrientation: 'portrait',
    showStatusBar: false,
    networkTimeout: {
      request: 10000,
      connectSocket: 10000,
      uploadFile: 10000,
      downloadFile: 10000,
    },
  };
  fs.writeFileSync(path.join(OUT_DIR, 'game.json'), JSON.stringify(gameJson, null, 2), 'utf8');

  // 3. WeChat DevTools project.config.json (reads WECHAT_APPID_UNTANGLE or defaults to touristappid)
  const appid = process.env.WECHAT_APPID_UNTANGLE || 'touristappid';
  const projectConfig = {
    description: '解开耳机线 — 2.5D 物理软绳 × DJ 旋盘 × 通电多轨编曲微信小游戏',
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
    projectname: 'untangle-earphones-cord',
  };
  fs.writeFileSync(path.join(OUT_DIR, 'project.config.json'), JSON.stringify(projectConfig, null, 2), 'utf8');

  // 4. Portrait WeChat Mini-Game Entry Bootstrapper (game.js)
  const shareImageLine = hasShareCard ? `        imageUrl: 'assets/share_card.jpg',\n` : '';
  const gameJs = `// WeChat Mini-Game Portrait Bootstrap for 《解开耳机线》 (AppID: ${appid})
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
      var ctx = globalThis.__UNTANGLE_SHARE_CONTEXT__ || {};
      var title = ctx.title || '🎧 超解压 2.5D 物理软绳《解开耳机线》！插头通电瞬间变多轨神曲！';
      var query = 'from=' + (forTimeline ? 'timeline' : 'card') + (ctx.query ? '&' + ctx.query : '');
      return {
        title: title,
${shareImageLine}        query: query,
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

var info = { windowWidth: 375, windowHeight: 667, pixelRatio: 2 };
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

Laya.Config.useRetinalCanvas = true;
Laya.Config.isAntialias = true;
Laya.Config.useWebGL2 = true;
if (Laya.TextRenderConfig) {
  Laya.TextRenderConfig.maxFontScale = 4;
  Laya.TextRenderConfig.scaleFontWithCtx = true;
}

Laya.init({
  designWidth: info.windowWidth || 375,
  designHeight: info.windowHeight || 667,
  scaleMode: Laya.Stage.SCALE_FULL,
  alignH: Laya.Stage.ALIGN_CENTER,
  alignV: Laya.Stage.ALIGN_MIDDLE,
  screenMode: Laya.Stage.SCREEN_VERTICAL,
  backgroundColor: '#EEF4F9',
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
  if (typeof globalThis.__BOOT_LAYA_GAME__ === 'function') {
    globalThis.__BOOT_LAYA_GAME__();
  }
}).catch(function (err) {
  console.error('[UntangleCord] WeChat boot error:', err);
});
`;
  fs.writeFileSync(path.join(OUT_DIR, 'game.js'), gameJs, 'utf8');

  const readme = `# 《解开耳机线》 — 微信竖屏小游戏上架包

- **当前配置 AppID**：\`${appid}\`（正式创建 AppID 后执行 \`WECHAT_APPID_UNTANGLE=wx你的AppID npm run package:wechat:untangle\` 即可绑定）
- **导入路径**：\`release/wechat/untangle-cord/\`
- **内置适配链**：\`weapp-adapter.js\` + \`laya.core.js\` + \`laya.webgl_2D.js\` + \`laya.adapter-weixin.js\` + \`bundle.js\`（100% 程序化 2.5D 图形与 WebAudio ASMR，零外部音视频膨胀）
- **流量主 IAA 开关**：默认 \`UNTANGLE_AD_CONFIG.enabled = false\`（100% 离线单机送审安全）。开通流量主后只需在 \`projects/wc-untangle-cord/src/game/UntangleConfig.ts\` 中将 \`enabled\` 改为 \`true\` 并填入 \`adunit-xxxx\`，重新打包即可上线全部激励视频 / 插屏 / Banner 位！
`;
  fs.writeFileSync(path.join(OUT_DIR, 'README-WECHAT.md'), readme, 'utf8');

  const bytes = dirSizeBytes(OUT_DIR);
  const kb = (bytes / 1024).toFixed(1);
  if (bytes > 4 * 1024 * 1024) {
    throw new Error(`[package-wechat-untangle] Package exceeded WeChat 4MB main-package cap: ${(bytes / 1048576).toFixed(2)} MB`);
  }
  console.log(`[package-wechat-untangle] Exported release/wechat/untangle-cord/ (AppID ${appid}, ${kb} KB / 4096 KB WeChat cap)`);
  return OUT_DIR;
}

if (isMainModule(import.meta.url)) {
  packageWeChatUntangle().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
