#!/usr/bin/env node
/**
 * Builds all kept playable LayaAir 3.4 web games into dist/:
 * - 5 Horizontal 16:9 Showcase Games in dist/sandbox/
 * - 2 Vertical 9:16 Runway 2048 MiniGames in dist/wechat/
 * And generates a clean unified launcher hub at dist/index.html.
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, resolveLayaLibsDir } from './env.mjs';
import { buildWechat8 } from './build-wechat-8.mjs';
import { buildSandbox3 } from './build-sandbox-3.mjs';

const DIST = path.join(ROOT, 'dist');
const REQUIRED_LIBS = ['laya.core.js', 'laya.webgl_2D.js'];
const LAYA_LIBS_DIR = resolveLayaLibsDir(REQUIRED_LIBS);

fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(path.join(DIST, 'libs'), { recursive: true });

for (const lib of REQUIRED_LIBS) {
  const src = path.join(LAYA_LIBS_DIR, lib);
  if (!fs.existsSync(src)) throw new Error(`Missing LayaAir runtime library: ${src}`);
  fs.copyFileSync(src, path.join(DIST, 'libs', lib));
}

const wechatRes = await buildWechat8();
const sandboxRes = await buildSandbox3();

const hubHtml = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>LayaAir 3.4 · 精选小游戏合集</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      min-height: 100vh; padding: 36px 24px 60px;
      background: radial-gradient(circle at top, #18213D 0%, #090D16 65%);
      color: #F8FAFC;
      font-family: system-ui, -apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif;
    }
    .wrap { max-width: 1280px; margin: 0 auto; }
    header { margin-bottom: 30px; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-end; gap: 16px; }
    h1 { font-size: 28px; font-weight: 900; letter-spacing: 0.4px; }
    .sub { color: #94A3B8; margin-top: 6px; font-size: 14px; }
    .nav { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
    .nav-btn {
      padding: 8px 16px; border-radius: 999px; font-size: 13px; font-weight: 900; text-decoration: none;
    }
    .sec-head {
      margin: 26px 0 14px; display: flex; align-items: center; gap: 10px;
      font-size: 18px; font-weight: 900;
    }
    .sec-pill { padding: 4px 12px; border-radius: 999px; font-size: 12px; font-weight: 900; color: #090D16; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(340px, 1fr)); gap: 22px; }
    .card {
      border-radius: 18px; overflow: hidden; border: 1px solid rgba(255,255,255,0.14);
      display: flex; flex-direction: column; transition: transform .18s ease, box-shadow .18s ease;
    }
    .card:hover { transform: translateY(-4px); box-shadow: 0 22px 44px rgba(0,0,0,0.55); border-color: rgba(255,255,255,0.32); }
    .thumb { width: 100%; aspect-ratio: 16/10; object-fit: cover; display: block; background: #0B0F19; }
    .body { padding: 20px; flex: 1; display: flex; flex-direction: column; gap: 10px; }
    .top-row { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .pill { padding: 4px 10px; border-radius: 999px; font-size: 11px; font-weight: 900; color: #090D16; }
    .size { font-size: 11px; color: #94A3B8; font-weight: 800; }
    .title { font-size: 20px; font-weight: 900; }
    .tag { font-size: 12px; font-weight: 800; }
    .desc { font-size: 13px; line-height: 1.55; color: #CBD5E1; flex: 1; }
    .ctrl { font-size: 12px; color: #94A3B8; background: rgba(0,0,0,0.32); padding: 9px 11px; border-radius: 9px; }
    .play {
      display: block; text-align: center; padding: 11px 14px; border-radius: 10px;
      text-decoration: none; font-size: 14px; font-weight: 900; color: #090D16; margin-top: 4px;
    }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <div>
        <h1>LayaAir 3.4 · 精选游戏合集</h1>
        <p class="sub">5 款 16:9 横屏 2D/3D 精品游戏 + 2 款 9:16 竖屏跑道 2048 精选 · 全端单包 &lt; 4 MB</p>
      </div>
      <div class="nav">
        <a class="nav-btn" href="./sandbox/index.html" style="background:#FACC15;color:#14110F">🎮 横屏 5 款专场 →</a>
        <a class="nav-btn" href="./wechat/index.html" style="background:#4ADE80;color:#052E16">📱 竖屏 2048 双作 →</a>
      </div>
    </header>

    <div class="sec-head">
      <span class="sec-pill" style="background:#FACC15">16:9 横屏精选 · 5 款</span>
      <span>真 3D 射击（体素牛仔 / 暗夜街区双枪 / 灰盒钩索 FPS）+ 2D 精品（深夜拍蚊子 / 彩虹引力画线）</span>
    </div>
    <div class="grid">
      ${sandboxRes.games.map((g, i) => `
      <div class="card" style="background:${g.cardBg}">
        <div class="body">
          <div class="top-row">
            <span class="pill" style="background:${g.accent}">${g.badge}</span>
            <span class="size">${sandboxRes.sizes[i]} KB</span>
          </div>
          <div class="title">${g.title}</div>
          <div class="tag" style="color:${g.accent}">${g.tag}</div>
          <p class="desc">${g.desc}</p>
          <div class="ctrl">🎮 ${g.controls}</div>
          <a class="play" style="background:${g.accent}" href="./sandbox/${g.id}/index.html">▶ 立即 16:9 试玩</a>
        </div>
      </div>`).join('\n')}
    </div>

    <div class="sec-head" style="margin-top:36px">
      <span class="sec-pill" style="background:#4ADE80">9:16 竖屏跑道 2048 · 2 款</span>
      <span>《果冻分裂跑道 2048》原版物理复刻 + 《镇邪 2048：道长开炮》国风志怪旗舰</span>
    </div>
    <div class="grid">
      ${wechatRes.games.map((g, i) => `
      <div class="card" style="background:${g.cardBg}">
        <img class="thumb" src="./wechat/concepts/${g.previewImg}" alt="${g.title}" />
        <div class="body">
          <div class="top-row">
            <span class="pill" style="background:${g.accent}">${g.tier}</span>
            <span class="size">${wechatRes.report[i].kb} KB</span>
          </div>
          <div class="title">${g.title}</div>
          <div class="tag" style="color:${g.accent}">${g.tag}</div>
          <p class="desc">${g.desc}</p>
          <div class="ctrl">🎮 ${g.controls}</div>
          <a class="play" style="background:${g.accent}" href="./wechat/${g.id}/index.html">▶ 立即 9:16 竖屏试玩</a>
        </div>
      </div>`).join('\n')}
    </div>
  </div>
</body>
</html>
`;

fs.writeFileSync(path.join(DIST, 'index.html'), hubHtml, 'utf8');
console.log('[build-web] Built dist/index.html Unified 7-Game Launcher Hub!');
