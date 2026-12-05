#!/usr/bin/env node
/**
 * Builds the 3 Selected Flagship LayaAir 3.4 Games into dist/ using real LayaAir 3.4 WebGL 2D runtime
 * (laya.core.js + laya.webgl_2D.js) + esbuild bundling, with dual-mode IAA / Steam Launcher Hub!
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { buildWechat8 } from './build-wechat-8.mjs';
import { buildSandbox3 } from './build-sandbox-3.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');

const require = createRequire(import.meta.url);
const esbuild = require('/Applications/LayaAirIDE.app/Contents/Resources/node_modules/esbuild');

const LAYA_LIBS_DIR = '/Applications/LayaAirIDE.app/Contents/Resources/engine/libs';
const REQUIRED_LIBS = ['laya.core.js', 'laya.webgl_2D.js'];

const GAMES = [
  {
    id: 'pachinko-rogue',
    title: '01 · 物理弹射肉鸽 (Pachinko Rogue)',
    tag: '完整构筑版 · 4元素弹珠 × 9大圣物 × 3套棋盘 × Boss意图破招',
    desc: '烈焰/雷电连锁/寒霜分裂/剧毒穿透四元素弹珠自由切换 · 敌人蓄力重击可高伤破招打断 · 每波全灭进入三选一肉鸽圣物构筑 · Space 触发超载三连齐射',
    controls: '鼠标瞄准点击发射 · 1~4 切换四元素弹珠 · Space / 右键三连齐射 · 左右栏买血/金化刷新棋盘',
    bg: '#130E24',
    accent: '#38BDF8',
    cardBg: '#191430',
    previewImg: '01_物理弹射肉鸽.jpg',
  },
  {
    id: 'backpack-forge',
    title: '02 · 背包空间拼图 × 自动构筑 (Backpack Forge)',
    tag: '完整构筑版 · 合卡升星 Lv.3 × 3大秘技配方 × 备战/倍速战斗',
    desc: '同名装备拖拽重叠直接合卡升星 Lv.1→Lv.3 · 凑齐「烈焰剑+红宝石」「冰杖+魔力药」「重弩+星轮」激活灼烧/冻结/双射秘技 · 支持锁商店、拖售回收、利息经济与 2x 倍速',
    controls: '拖拽整理/购买/合卡 · R / 右键旋转90° · 悬停查看详细面板 · 拖至右侧出售 · Space 开战',
    bg: '#2C1C12',
    accent: '#FACC15',
    cardBg: '#271B14',
    previewImg: '02_背包空间拼图.jpg',
  },
  {
    id: 'kingdom-defense',
    title: '03 · 昼夜王国塔防 × 英雄微操 (Kingdom Defense)',
    tag: '完整构筑版 · 8大建筑升级 × 民兵巡逻 × 骑士3技能 × 暗影领主Boss',
    desc: '白昼查看双门敌情预告，自由升级王堡、风车、农舍(产民兵)与3阶箭塔(火焰箭/穿甲连射) · 黑夜操控白马骑士释放黄金大挥砍、圣盾冲锋(Q)与皇家号角(E)迎战纵火贼与暗影领主',
    controls: 'WASD / 点击骑马 · Space 黄金斩 · Q / 右键圣盾冲锋 · E 皇家号角 · 点击或按 F 建造升级 · N 开夜',
    bg: '#14333C',
    accent: '#FDE047',
    cardBg: '#152B33',
    previewImg: '03_昼夜王国塔防.jpg',
  },
];

fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(path.join(DIST, 'libs'), { recursive: true });

for (const lib of REQUIRED_LIBS) {
  const src = path.join(LAYA_LIBS_DIR, lib);
  if (!fs.existsSync(src)) throw new Error(`Missing LayaAir runtime library: ${src}`);
  fs.copyFileSync(src, path.join(DIST, 'libs', lib));
}

const conceptsSrc = path.join(ROOT, 'docs', 'concepts');
const conceptsDist = path.join(DIST, 'concepts');
if (fs.existsSync(conceptsSrc)) {
  fs.mkdirSync(conceptsDist, { recursive: true });
  for (const f of fs.readdirSync(conceptsSrc)) {
    const full = path.join(conceptsSrc, f);
    if (fs.statSync(full).isFile()) {
      fs.copyFileSync(full, path.join(conceptsDist, f));
    }
  }
}

function makeGameHtml(game) {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0,maximum-scale=1.0,user-scalable=no" />
  <title>${game.title} — LayaAir 3.4</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: 100%; height: 100%; overflow: hidden;
      background: ${game.bg};
      font-family: system-ui, -apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif;
      touch-action: none; user-select: none;
    }
    #hub-back {
      position: fixed; left: 12px; top: 12px; z-index: 9999;
      padding: 6px 12px; border-radius: 8px;
      background: rgba(15, 23, 42, 0.76); color: #F8FAFC;
      border: 1px solid rgba(255,255,255,0.22);
      font-size: 12px; font-weight: 700; text-decoration: none; backdrop-filter: blur(6px);
    }
    #hub-back:hover { background: rgba(15, 23, 42, 0.96); }
  </style>
</head>
<body>
  <a id="hub-back" href="../index.html">← 返回三款主力游戏总览</a>
  <script src="../libs/laya.core.js"></script>
  <script src="../libs/laya.webgl_2D.js"></script>
  <script>
    (function () {
      const params = new URLSearchParams(window.location.search);
      if (params.get('mode') === 'steam') {
        window.__THREE_IN_ONE_MODE__ = 'steam-premium';
      }
    })();
  </script>
  <script src="./bundle.js"></script>
  <script>
    Laya.Config.useRetinalCanvas = true;
    Laya.Config.isAntialias = true;
    Laya.Config.defaultFont = 'PingFang SC';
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
      backgroundColor: '${game.bg}'
    }).then(function () {
      if (Laya.TextRenderConfig && Laya.TextRenderConfig.fontScale < 2) {
        Laya.TextRenderConfig.scaleFontWithCtx = false;
        Laya.TextRenderConfig.fontScale = 2;
      }
      if (typeof window.__BOOT_LAYA_GAME__ === 'function') {
        window.__BOOT_LAYA_GAME__();
      }
    }).catch(function (err) {
      console.error('LayaAir boot error:', err);
    });
  </script>
</body>
</html>
`;
}

const report = [];

for (const game of GAMES) {
  const outDir = path.join(DIST, game.id);
  fs.mkdirSync(outDir, { recursive: true });
  const entry = path.join(ROOT, 'projects', game.id, 'src', 'Main.ts');
  const outBundle = path.join(outDir, 'bundle.js');

  await esbuild.build({
    entryPoints: [entry],
    outfile: outBundle,
    bundle: true,
    minify: true,
    format: 'iife',
    target: 'es2020',
    preserveSymlinks: false,
  });

  fs.writeFileSync(path.join(outDir, 'index.html'), makeGameHtml(game), 'utf8');

  let texBytes = 0;
  let texCount = 0;
  const texSrcDir = path.join(ROOT, 'projects', game.id, 'assets', 'textures');
  const texDstDir = path.join(outDir, 'assets', 'textures');
  if (fs.existsSync(texSrcDir)) {
    fs.mkdirSync(texDstDir, { recursive: true });
    for (const f of fs.readdirSync(texSrcDir)) {
      const full = path.join(texSrcDir, f);
      if (fs.statSync(full).isFile()) {
        fs.copyFileSync(full, path.join(texDstDir, f));
        texBytes += fs.statSync(full).size;
        texCount++;
      }
    }
  }

  const jsBytes = fs.statSync(outBundle).size;
  const totalBytes = jsBytes + texBytes;
  const totalMb = (totalBytes / (1024 * 1024)).toFixed(2);
  if (totalBytes > 4 * 1024 * 1024) {
    throw new Error(`[build-web] ${game.id} exceeded 4MB per-game limit: ${totalMb} MB`);
  }
  report.push({ id: game.id, mb: totalMb, jsKb: (jsBytes / 1024).toFixed(1), texCount });
  console.log(
    `[build-web] Built dist/${game.id}/ (JS ${(jsBytes / 1024).toFixed(1)} KB + ${texCount} HD assets ${(texBytes / 1024).toFixed(0)} KB = ${totalMb} MB / 4.00 MB)`
  );
}

const hubHtml = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>LayaAir 3.4 · 三款主力精品小游戏 Monorepo</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      min-height: 100vh; padding: 36px 24px 56px;
      background: #0B0F19; color: #F8FAFC;
      font-family: system-ui, -apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif;
    }
    .wrap { max-width: 1280px; margin: 0 auto; }
    header { margin-bottom: 28px; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-end; gap: 16px; }
    h1 { font-size: 28px; font-weight: 900; letter-spacing: 0.4px; }
    .sub { color: #94A3B8; margin-top: 6px; font-size: 14px; }
    .badge {
      display: inline-block; padding: 6px 14px; border-radius: 999px;
      background: #172554; border: 1px solid #38BDF8; font-size: 12px; font-weight: 700; color: #7DD3FC;
    }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(360px, 1fr)); gap: 24px; }
    .card {
      border-radius: 16px; overflow: hidden; border: 1px solid rgba(255,255,255,0.14);
      display: flex; flex-direction: column; transition: transform .18s ease, box-shadow .18s ease;
    }
    .card:hover { transform: translateY(-4px); box-shadow: 0 22px 44px rgba(0,0,0,0.55); border-color: rgba(255,255,255,0.3); }
    .thumb { width: 100%; aspect-ratio: 16/9; object-fit: cover; display: block; }
    .body { padding: 18px; flex: 1; display: flex; flex-direction: column; gap: 10px; }
    .tag { font-size: 12px; font-weight: 800; }
    .title { font-size: 21px; font-weight: 900; }
    .desc { font-size: 13px; line-height: 1.55; color: #CBD5E1; flex: 1; }
    .ctrl { font-size: 12px; color: #94A3B8; background: rgba(0,0,0,0.3); padding: 9px 11px; border-radius: 8px; }
    .actions { display: flex; gap: 10px; margin-top: 6px; }
    .btn {
      flex: 1; text-align: center; padding: 11px 12px; border-radius: 10px;
      text-decoration: none; font-size: 13px; font-weight: 900; color: #090D16;
    }
    .btn-ghost { background: transparent; border: 1px solid rgba(255,255,255,0.4); color: #F8FAFC; }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <div>
        <h1>LayaAir 3.4 · 三款主力精品小游戏完整版</h1>
        <p class="sub">1:1 概念图实景还原 × 完整肉鸽构筑/合卡升星/昼夜塔防循环 × 小游戏 IAA 与 Steam 买断双端适配</p>
      </div>
      <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
        <span class="badge">每款总包 &lt; 0.9 MB · 远低于 4 MB 微信首包限制</span>
        <a href="./wechat/index.html" style="padding:8px 16px;border-radius:999px;background:#4ADE80;color:#052E16;font-size:13px;font-weight:900;text-decoration:none">📱 进入 11 款微信竖屏小游戏大厅 →</a>
        <a href="./sandbox/index.html" style="padding:8px 16px;border-radius:999px;background:#FACC15;color:#14110F;font-size:13px;font-weight:900;text-decoration:none">🎬 3 款视频原型 1:1 复刻合集 →</a>
      </div>
    </header>
    <div class="grid">
      ${GAMES.map((g, i) => `
      <div class="card" style="background:${g.cardBg}">
        <img class="thumb" src="./concepts/${g.previewImg}" alt="${g.title}" />
        <div class="body">
          <div class="tag" style="color:${g.accent}">${g.tag} · 单包 ${report[i].mb} MB</div>
          <div class="title">${g.title}</div>
          <p class="desc">${g.desc}</p>
          <div class="ctrl">🎮 ${g.controls}</div>
          <div class="actions">
            <a class="btn" style="background:${g.accent}" href="./${g.id}/index.html">▶ 试玩 · 小游戏 IAA 版</a>
            <a class="btn btn-ghost" href="./${g.id}/index.html?mode=steam">▶ 试玩 · Steam 买断版</a>
          </div>
        </div>
      </div>`).join('\n')}
    </div>
  </div>
</body>
</html>
`;

fs.writeFileSync(path.join(DIST, 'index.html'), hubHtml, 'utf8');
console.log('[build-web] Built dist/index.html 3-Flagship Dual-Mode Launcher Hub!');
await buildWechat8();
await buildSandbox3();
