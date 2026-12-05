#!/usr/bin/env node
/**
 * Builds the 2 Vertical (9:16 / 720x1280) WeChat 2048 Runway MiniGames into dist/wechat/
 * (wc-jelly-run & wc-zhenxie-2048) using real LayaAir 3.4 WebGL 2D runtime + esbuild.
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, isMainModule, loadEsbuild, resolveLayaLibsDir } from './env.mjs';

const DIST = path.join(ROOT, 'dist');
const WECHAT_DIST = path.join(DIST, 'wechat');

const esbuild = loadEsbuild();

const REQUIRED_LIBS = ['laya.core.js', 'laya.webgl_2D.js'];

export const WECHAT_GAMES = [
  {
    id: 'wc-jelly-run',
    tier: '1:1 原版物理 · R1',
    title: '果冻分裂跑道 2048 (Jelly Run 2048)',
    tag: '原版物理机制 · 弹性弹簧果冻 × 推块连锁合成 × 物理切刀/双轨悬崖 × 射程坡道飞跃',
    desc: '严格复刻原版 2048 碰撞：同数翻倍、撞小块推前触发连锁合成、撞大块弹回！含物理楔形切刀、窄桥与双轨悬崖坠落、分裂不等值磁吸并行自动合体、西瓜掉瓜片与 ∞ 无尽模式！',
    controls: '左右拖拽/A D 走位 · 点击屏幕/底部按钮/Space 分裂与合体',
    bg: '#0284C7',
    accent: '#FB7185',
    cardBg: '#0E2238',
    previewImg: 'R1_果冻分裂跑道2048_JellyRun2048.jpg',
  },
  {
    id: 'wc-zhenxie-2048',
    tier: '国风志怪旗舰 · NEW',
    title: '镇邪 2048：道长开炮',
    tag: '跑道 2048 × 向僵尸开炮 · 5格多米诺连合 × 射击控分核 × 红门翻吉 × 千年尸王城墙决战',
    desc: '国风志怪月夜古镇：单手操控5格茅山道长活队列一边发符清尸潮、一边射击控分核精准卡点触发4→8→16→32→64多米诺连爆！打碎红门翻吉、开启道法三选一（五雷正法/八卦烈火/玄冰符阵），终局镇守古刹城墙破印合体绝杀千年尸王，局外含5合1核心道符宝石与2048道行图鉴。',
    controls: '左右拖拽/A D 走位 · 点击/Space 分裂铺弹幕 · E 一键合体 · 1/2/3 选道法',
    bg: '#0C1A2B',
    accent: '#FACC15',
    cardBg: '#131E30',
    previewImg: 'NEW_镇邪2048_道长开炮.jpg',
  },
];

function makeVerticalGameHtml(game) {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0,maximum-scale=1.0,user-scalable=no" />
  <link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect width='32' height='32' rx='8' fill='%230F172A'/><circle cx='16' cy='16' r='9' fill='%234ADE80'/></svg>" />
  <title>${game.tier} · ${game.title} — 微信竖屏小游戏 MVP</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: 100%; height: 100%; overflow: hidden;
      background: ${game.bg};
      font-family: system-ui, -apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif;
      touch-action: none; user-select: none;
    }
    #hub-back {
      position: fixed; left: 10px; top: 10px; z-index: 9999;
      padding: 6px 12px; border-radius: 999px;
      background: rgba(15, 23, 42, 0.82); color: #F8FAFC;
      border: 1px solid rgba(255,255,255,0.28);
      font-size: 12px; font-weight: 800; text-decoration: none; backdrop-filter: blur(6px);
    }
    #hub-back:hover { background: rgba(15, 23, 42, 0.98); }
  </style>
</head>
<body>
  <a id="hub-back" href="../../index.html">← 返回全部游戏合集</a>
  <script src="../../libs/laya.core.js"></script>
  <script src="../../libs/laya.webgl_2D.js"></script>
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
      backgroundColor: '${game.bg}'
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
      console.error('LayaAir boot error:', err);
    });
  </script>
</body>
</html>
`;
}

export async function buildWechat8() {
  const layaLibsDir = resolveLayaLibsDir(REQUIRED_LIBS);
  fs.mkdirSync(path.join(DIST, 'libs'), { recursive: true });
  for (const lib of REQUIRED_LIBS) {
    const dst = path.join(DIST, 'libs', lib);
    if (!fs.existsSync(dst)) {
      const src = path.join(layaLibsDir, lib);
      if (!fs.existsSync(src)) throw new Error(`Missing LayaAir runtime library: ${src}`);
      fs.copyFileSync(src, dst);
    }
  }

  fs.rmSync(WECHAT_DIST, { recursive: true, force: true });
  fs.mkdirSync(WECHAT_DIST, { recursive: true });

  // Copy all 8 vertical concept thumbnails
  const conceptsSrc = path.join(ROOT, 'docs', 'concepts', 'wechat');
  const conceptsDst = path.join(WECHAT_DIST, 'concepts');
  fs.mkdirSync(conceptsDst, { recursive: true });
  if (fs.existsSync(conceptsSrc)) {
    for (const f of fs.readdirSync(conceptsSrc)) {
      const full = path.join(conceptsSrc, f);
      if (fs.statSync(full).isFile()) {
        fs.copyFileSync(full, path.join(conceptsDst, f));
      }
    }
  }
  const zhenxieThumb = path.join(ROOT, 'docs', 'concepts', 'zombie-2048', '06_国风志怪_古镇跑道镇邪实战.jpg');
  if (fs.existsSync(zhenxieThumb)) {
    fs.copyFileSync(zhenxieThumb, path.join(conceptsDst, 'NEW_镇邪2048_道长开炮.jpg'));
  }

  const report = [];

  for (const game of WECHAT_GAMES) {
    const outDir = path.join(WECHAT_DIST, game.id);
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

    fs.writeFileSync(path.join(outDir, 'index.html'), makeVerticalGameHtml(game), 'utf8');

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
    const totalKb = (totalBytes / 1024).toFixed(1);
    const totalMb = (totalBytes / (1024 * 1024)).toFixed(2);
    if (totalBytes > 4 * 1024 * 1024) {
      throw new Error(`[build-wechat-8] ${game.id} exceeded 4MB WeChat MiniGame limit: ${totalMb} MB`);
    }
    report.push({ id: game.id, kb: totalKb, mb: totalMb, texCount });
    console.log(
      `[build-wechat-8] Built dist/wechat/${game.id}/ (JS ${(jsBytes / 1024).toFixed(1)} KB + ${texCount} assets ${(texBytes / 1024).toFixed(0)} KB = ${totalKb} KB / 4096 KB)`
    );
  }

  const hubHtml = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>微信竖屏跑道 2048 精选 · 2 款 9:16 实机可玩合集 (LayaAir 3.4)</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      min-height: 100vh; padding: 32px 20px 60px;
      background: radial-gradient(circle at top, #17203B 0%, #090D16 65%);
      color: #F8FAFC;
      font-family: system-ui, -apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif;
    }
    .wrap { max-width: 1360px; margin: 0 auto; }
    header {
      margin-bottom: 28px; display: flex; flex-wrap: wrap;
      justify-content: space-between; align-items: center; gap: 16px;
    }
    h1 { font-size: 28px; font-weight: 900; letter-spacing: 0.3px; }
    .sub { color: #94A3B8; margin-top: 6px; font-size: 14px; }
    .header-actions { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
    .badge {
      padding: 7px 14px; border-radius: 999px;
      background: #052E16; border: 1px solid #4ADE80;
      font-size: 12px; font-weight: 800; color: #86EFAC;
    }
    .back-link {
      padding: 8px 14px; border-radius: 10px;
      background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.22);
      color: #E2E8F0; font-size: 13px; font-weight: 700; text-decoration: none;
    }
    .back-link:hover { background: rgba(255,255,255,0.16); }
    .section-title {
      font-size: 18px; font-weight: 900; margin: 22px 0 14px;
      display: flex; align-items: center; gap: 10px;
    }
    .tier-pill {
      padding: 3px 10px; border-radius: 999px; font-size: 12px; font-weight: 900; color: #090D16;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
      gap: 22px;
    }
    .card {
      border-radius: 18px; overflow: hidden;
      border: 1px solid rgba(255,255,255,0.15);
      display: flex; flex-direction: column;
      transition: transform .18s ease, box-shadow .18s ease, border-color .18s ease;
    }
    .card:hover {
      transform: translateY(-5px);
      box-shadow: 0 24px 48px rgba(0,0,0,0.6);
      border-color: rgba(255,255,255,0.36);
    }
    .thumb-wrap { position: relative; width: 100%; aspect-ratio: 9/13; overflow: hidden; background: #0B0F19; }
    .thumb { width: 100%; height: 100%; object-fit: cover; display: block; }
    .tier-badge {
      position: absolute; left: 12px; top: 12px;
      padding: 4px 10px; border-radius: 999px;
      font-size: 12px; font-weight: 900; color: #090D16;
      box-shadow: 0 4px 12px rgba(0,0,0,0.45);
    }
    .size-badge {
      position: absolute; right: 12px; top: 12px;
      padding: 4px 10px; border-radius: 999px;
      background: rgba(9,13,22,0.78); color: #E2E8F0;
      border: 1px solid rgba(255,255,255,0.2);
      font-size: 11px; font-weight: 800;
    }
    .body { padding: 16px; flex: 1; display: flex; flex-direction: column; gap: 8px; }
    .tag { font-size: 11px; font-weight: 800; }
    .title { font-size: 18px; font-weight: 900; }
    .desc { font-size: 12.5px; line-height: 1.55; color: #CBD5E1; flex: 1; }
    .ctrl { font-size: 11.5px; color: #94A3B8; background: rgba(0,0,0,0.32); padding: 8px 10px; border-radius: 8px; }
    .play-btn {
      display: block; text-align: center; margin-top: 6px; padding: 11px 14px;
      border-radius: 10px; text-decoration: none;
      font-size: 14px; font-weight: 900; color: #090D16;
    }
    .play-btn:hover { filter: brightness(1.08); }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <div>
        <h1>微信竖屏跑道 2048 精选 · 2 款 9:16 实机可玩合集</h1>
        <p class="sub">《果冻分裂跑道 2048》原版物理复刻 + 国风志怪旗舰《镇邪 2048：道长开炮》 · LayaAir 3.4 独立工程</p>
      </div>
      <div class="header-actions">
        <span class="badge">单包 &lt; 0.2 MB · 远低于 4 MB 微信主包限制</span>
        <a class="back-link" href="../index.html">← 返回全部合集总览</a>
        <a class="back-link" href="../sandbox/index.html">🎮 5 款横屏精品游戏</a>
      </div>
    </header>

    <div class="section-title">
      <span class="tier-pill" style="background:#FACC15;color:#090D16">跑道 2048 精选双作</span>
      <span>《果冻分裂跑道 2048》原版弹性物理 + 《镇邪 2048：道长开炮》国风志怪混搭旗舰</span>
    </div>
    <div class="grid">
      ${WECHAT_GAMES.map((g, i) => `
      <div class="card" style="background:${g.cardBg}">
        <div class="thumb-wrap">
          <img class="thumb" src="./concepts/${g.previewImg}" alt="${g.title}" />
          <span class="tier-badge" style="background:${g.accent}">${g.tier}</span>
          <span class="size-badge">${report[i].kb} KB</span>
        </div>
        <div class="body">
          <div class="tag" style="color:${g.accent}">${g.tag}</div>
          <div class="title">${g.title}</div>
          <p class="desc">${g.desc}</p>
          <div class="ctrl">🎮 ${g.controls}</div>
          <a class="play-btn" style="background:${g.accent}" href="./${g.id}/index.html">▶ 立即竖屏试玩</a>
        </div>
      </div>`).join('\n')}
    </div>
  </div>
</body>
</html>
`;

  fs.writeFileSync(path.join(WECHAT_DIST, 'index.html'), hubHtml, 'utf8');
  console.log('[build-wechat-8] Built dist/wechat/index.html 2-in-1 Vertical 2048 Hub!');
  return { games: WECHAT_GAMES, report };
}

if (isMainModule(import.meta.url)) {
  await buildWechat8();
}
