#!/usr/bin/env node
/**
 * Builds ALL 5 LayaAir 3.4 games in the monorepo into dist/ and generates
 * ONE unified launcher portal at dist/index.html:
 * - 4 Horizontal 2D/3D Action & Creative Games (dist/sandbox/)
 * - 1 Vertical 9:16 Runway 2048 MiniGame (dist/wechat/)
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

// Copy crisp ASCII real-gameplay portal cover thumbnails into dist/covers/
const COVERS_SRC = path.join(ROOT, 'assets', 'portal');
const COVERS_DST = path.join(DIST, 'covers');
if (fs.existsSync(COVERS_SRC)) {
  fs.mkdirSync(COVERS_DST, { recursive: true });
  for (const f of fs.readdirSync(COVERS_SRC)) {
    const full = path.join(COVERS_SRC, f);
    if (fs.statSync(full).isFile()) fs.copyFileSync(full, path.join(COVERS_DST, f));
  }
}

const ALL_CARDS = [
  ...sandboxRes.games.map((g, i) => ({
    id: g.id,
    category: 'action',
    badge: g.badge,
    title: g.title,
    tag: g.tag,
    desc: g.desc,
    controls: g.controls,
    accent: g.accent,
    cardBg: g.cardBg,
    sizeKb: sandboxRes.sizes[i],
    href: `./sandbox/${g.id}/index.html`,
    btnText: '▶ 立即 16:9 试玩',
    previewImg: g.coverImg && fs.existsSync(path.join(COVERS_DST, g.coverImg)) ? `./covers/${g.coverImg}` : null,
  })),
  ...wechatRes.games.map((g, i) => ({
    id: g.id,
    category: 'runway2048',
    badge: g.tier,
    title: g.title,
    tag: g.tag,
    desc: g.desc,
    controls: g.controls,
    accent: g.accent,
    cardBg: g.cardBg,
    sizeKb: wechatRes.report[i].kb,
    href: `./wechat/${g.id}/index.html`,
    btnText: '▶ 立即 9:16 竖屏试玩',
    previewImg:
      g.coverImg && fs.existsSync(path.join(COVERS_DST, g.coverImg))
        ? `./covers/${g.coverImg}`
        : `./wechat/concepts/${g.previewImg}`,
  })),
];

const SECTIONS = [
  {
    key: 'action',
    pill: `横屏动作 & 策略 · ${sandboxRes.games.length} 款`,
    pillBg: '#FACC15',
    sub: '真 3D 单塔放置塔防（星穹魔塔 TapTap 专属版）+ 3D 射击（暗夜街区双枪 / 灰盒钩索 FPS）+ 2D 精品（深夜拍蚊子 / 画条路）',
  },
  {
    key: 'runway2048',
    pill: `竖屏微信小游戏 · ${wechatRes.games.length} 款`,
    pillBg: '#4ADE80',
    sub: '《块块滑出去：Brick Out》暖木四向色门解压解谜 +《果冻分裂跑道 2048》+《解开耳机线》2.5D 软绳解结 +《一抽带一串》连锁收纳',
  },
];

const hubHtml = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect width='32' height='32' rx='8' fill='%230F172A'/><circle cx='16' cy='16' r='9' fill='%2338BDF8'/></svg>" />
  <title>GameCollections · LayaAir 3.4 全部 ${ALL_CARDS.length} 款游戏统一入口</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      min-height: 100vh; padding: 34px 22px 64px;
      background: radial-gradient(circle at top, #18213D 0%, #090D16 65%);
      color: #F8FAFC;
      font-family: system-ui, -apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif;
    }
    .wrap { max-width: 1320px; margin: 0 auto; }
    header {
      margin-bottom: 24px; display: flex; flex-wrap: wrap;
      justify-content: space-between; align-items: flex-end; gap: 16px;
    }
    h1 { font-size: 28px; font-weight: 900; letter-spacing: 0.4px; }
    .sub { color: #94A3B8; margin-top: 6px; font-size: 14px; }
    .count-badge {
      padding: 7px 14px; border-radius: 999px;
      background: rgba(56, 189, 248, 0.14); border: 1px solid rgba(56, 189, 248, 0.45);
      color: #7DD3FC; font-size: 12px; font-weight: 800;
    }
    .tabs {
      display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 24px;
      padding: 10px 12px; border-radius: 14px;
      background: rgba(15, 23, 42, 0.65); border: 1px solid rgba(255,255,255,0.1);
    }
    .tab-btn {
      cursor: pointer; border: 1px solid rgba(255,255,255,0.16);
      background: rgba(255,255,255,0.05); color: #CBD5E1;
      padding: 7px 14px; border-radius: 999px; font-size: 13px; font-weight: 800;
      transition: all .15s ease;
    }
    .tab-btn:hover { background: rgba(255,255,255,0.14); color: #FFF; }
    .tab-btn.active {
      background: #FACC15; border-color: #FACC15; color: #090D16;
    }
    .sec { margin-bottom: 34px; }
    .sec.hidden { display: none; }
    .sec-head {
      margin-bottom: 14px; display: flex; flex-wrap: wrap; align-items: center; gap: 10px;
      font-size: 16px; font-weight: 800; color: #E2E8F0;
    }
    .sec-pill { padding: 4px 12px; border-radius: 999px; font-size: 12px; font-weight: 900; color: #090D16; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(340px, 1fr)); gap: 20px; }
    .card {
      border-radius: 18px; overflow: hidden; border: 1px solid rgba(255,255,255,0.14);
      display: flex; flex-direction: column; transition: transform .18s ease, box-shadow .18s ease, border-color .18s ease;
    }
    .card:hover { transform: translateY(-4px); box-shadow: 0 22px 44px rgba(0,0,0,0.55); border-color: rgba(255,255,255,0.34); }
    .thumb { width: 100%; aspect-ratio: 16/9; object-fit: cover; display: block; background: #0B0F19; }
    .body { padding: 18px; flex: 1; display: flex; flex-direction: column; gap: 9px; }
    .top-row { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .pill { padding: 4px 10px; border-radius: 999px; font-size: 11px; font-weight: 900; color: #090D16; }
    .size { font-size: 11px; color: #94A3B8; font-weight: 800; }
    .title { font-size: 19px; font-weight: 900; }
    .tag { font-size: 12px; font-weight: 800; }
    .desc { font-size: 12.5px; line-height: 1.55; color: #CBD5E1; flex: 1; }
    .ctrl { font-size: 11.5px; color: #94A3B8; background: rgba(0,0,0,0.32); padding: 8px 10px; border-radius: 8px; }
    .play {
      display: block; text-align: center; padding: 11px 14px; border-radius: 10px;
      text-decoration: none; font-size: 14px; font-weight: 900; color: #090D16; margin-top: 4px;
    }
    .play:hover { filter: brightness(1.08); }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <div>
        <h1>LayaAir 3.4 · 全部 ${ALL_CARDS.length} 款游戏统一入口</h1>
        <p class="sub">横屏动作与策略 (${sandboxRes.games.length}) · 竖屏跑道 2048 (${wechatRes.games.length}) — 点击即玩，每款单包 &lt; 4 MB</p>
      </div>
      <span class="count-badge">共 ${ALL_CARDS.length} 款实机可玩 · 全端统一入口</span>
    </header>

    <div class="tabs" role="tablist">
      <button class="tab-btn active" data-filter="all">全部 (${ALL_CARDS.length})</button>
      <button class="tab-btn" data-filter="action">横屏动作 &amp; 策略 (${sandboxRes.games.length})</button>
      <button class="tab-btn" data-filter="runway2048">竖屏跑道 2048 (${wechatRes.games.length})</button>
    </div>

    ${SECTIONS.map((sec) => {
      const items = ALL_CARDS.filter((c) => c.category === sec.key);
      return `
    <section class="sec" data-section="${sec.key}">
      <div class="sec-head">
        <span class="sec-pill" style="background:${sec.pillBg}">${sec.pill}</span>
        <span>${sec.sub}</span>
      </div>
      <div class="grid">
        ${items.map((g) => `
        <div class="card" style="background:${g.cardBg}">
          ${g.previewImg ? `<img class="thumb" src="${g.previewImg}" alt="${g.title}" />` : ''}
          <div class="body">
            <div class="top-row">
              <span class="pill" style="background:${g.accent}">${g.badge}</span>
              <span class="size">${g.sizeKb} KB</span>
            </div>
            <div class="title">${g.title}</div>
            <div class="tag" style="color:${g.accent}">${g.tag}</div>
            <p class="desc">${g.desc}</p>
            <div class="ctrl">🎮 ${g.controls}</div>
            <a class="play" style="background:${g.accent}" href="${g.href}">${g.btnText}</a>
          </div>
        </div>`).join('\n')}
      </div>
    </section>`;
    }).join('\n')}
  </div>
  <script>
    (function () {
      const buttons = Array.from(document.querySelectorAll('.tab-btn'));
      const sections = Array.from(document.querySelectorAll('.sec'));
      buttons.forEach((btn) => {
        btn.addEventListener('click', () => {
          const f = btn.dataset.filter;
          buttons.forEach((b) => b.classList.toggle('active', b === btn));
          sections.forEach((s) => s.classList.toggle('hidden', f !== 'all' && s.dataset.section !== f));
        });
      });
    })();
  </script>
</body>
</html>
`;

fs.writeFileSync(path.join(DIST, 'index.html'), hubHtml, 'utf8');
console.log(`[build-web] Built dist/index.html Unified ${ALL_CARDS.length}-Game Launcher Portal!`);
