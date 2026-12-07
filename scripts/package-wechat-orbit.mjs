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
import { ROOT, isMainModule } from './env.mjs';
import { buildSandbox3 } from './build-sandbox-3.mjs';

const DIST_SANDBOX = path.join(ROOT, 'dist', 'sandbox', 'sb-rainbow-orbit');
const DIST_LIBS = path.join(ROOT, 'dist', 'libs');
const OUT_DIR = path.join(ROOT, 'release', 'wechat', 'rainbow-orbit');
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

export async function packageWeChatOrbit() {
  await buildSandbox3();
  fs.rmSync(OUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(path.join(OUT_DIR, 'libs'), { recursive: true });

  // 1. Copy official WeChat Mini-Game weapp-adapter.js + LayaAir 3.4 2D + WeChat adapter libs
  if (!fs.existsSync(LAYA_WX_TPL)) {
    throw new Error(`[package-wechat-orbit] Missing Laya weapp-adapter.js at ${LAYA_WX_TPL}`);
  }
  if (!fs.existsSync(LAYA_WX_ADAPTER)) {
    throw new Error(`[package-wechat-orbit] Missing Laya laya.adapter-weixin.js at ${LAYA_WX_ADAPTER}`);
  }
  fs.copyFileSync(LAYA_WX_TPL, path.join(OUT_DIR, 'weapp-adapter.js'));
  for (const lib of ['laya.core.js', 'laya.webgl_2D.js']) {
    fs.copyFileSync(path.join(DIST_LIBS, lib), path.join(OUT_DIR, 'libs', lib));
  }
  fs.copyFileSync(LAYA_WX_ADAPTER, path.join(OUT_DIR, 'libs', 'laya.adapter-weixin.js'));
  fs.copyFileSync(path.join(DIST_SANDBOX, 'bundle.js'), path.join(OUT_DIR, 'bundle.js'));
  copyDirRecursive(path.join(DIST_SANDBOX, 'assets'), path.join(OUT_DIR, 'assets'));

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
    description: '彩虹引力画线 (Rainbow Orbit Draw) — 微信小游戏发行工程',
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
  const gameJs = `// WeChat Mini-Game Bootstrap for 《彩虹引力画线 / Rainbow Orbit Draw》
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
    if (wx.onShareAppMessage) {
      wx.onShareAppMessage(function () {
        return {
          title: '一笔画条彩虹路，带呆萌小云团滚回家！单指秒上手，越玩越上头！',
        };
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

Laya.Config.useRetinalCanvas = true;
Laya.Config.isAntialias = true;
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
  if (Laya.TextRenderConfig && Laya.TextRenderConfig.fontScale < 2) {
    Laya.TextRenderConfig.scaleFontWithCtx = false;
    Laya.TextRenderConfig.fontScale = 2;
  }
  if (typeof globalThis.__BOOT_LAYA_GAME__ === 'function') {
    globalThis.__BOOT_LAYA_GAME__();
  }
}).catch(function (err) {
  console.error('[RainbowOrbit] WeChat boot error:', err);
});
`;
  fs.writeFileSync(path.join(OUT_DIR, 'game.js'), gameJs, 'utf8');

  const readme = `# 《彩虹引力画线 / Rainbow Orbit Draw》 — 微信小游戏上架包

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
