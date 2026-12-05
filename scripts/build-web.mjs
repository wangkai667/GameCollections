#!/usr/bin/env node
/**
 * Builds ALL 13 LayaAir 3.4 games in the monorepo into dist/ and generates
 * ONE unified launcher portal at dist/index.html:
 * - 5 Horizontal 2D/3D Action & Creative Games (dist/sandbox/)
 * - 2 Vertical 9:16 Runway 2048 MiniGames (dist/wechat/)
 * - 3 Horizontal Strategy & Roguelite Games (dist/grid-tactics, dice-multiplier, arena-survivor)
 * - 3 Active Incremental Trilogy Games (dist/ink-sword, core-mining, neon-arc)
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, loadEsbuild, resolveLayaLibsDir } from './env.mjs';
import { buildWechat8 } from './build-wechat-8.mjs';
import { buildSandbox3 } from './build-sandbox-3.mjs';

const DIST = path.join(ROOT, 'dist');
const esbuild = loadEsbuild();

const REQUIRED_LIBS = ['laya.core.js', 'laya.webgl_2D.js'];
const LAYA_LIBS_DIR = resolveLayaLibsDir(REQUIRED_LIBS);

const EXTRA_GAMES = [
  // 3 Strategy & Roguelite Games
  {
    id: 'grid-tactics',
    category: 'roguelite',
    badge: '策略战棋 · 等距 6×6',
    title: '小棋盘推拉战棋 (Grid Tactics)',
    tag: '回合制机甲小队 × 地形推拉撞击 × 岩浆/油桶连锁爆破 × 敌方意图预告',
    desc: '操控蓝/金/青三台机甲在 6×6 等距战棋格中移动与释放推拉技能：将虫群撞入岩浆或引爆场景油桶打断敌方攻击意图，步步为营克敌制胜。',
    controls: '点击选择机甲 · 切换移动/技能 · 点击高亮格子位移或推拉打击 · 右下角结束回合',
    bg: '#12151F',
    accent: '#38BDF8',
    cardBg: '#151B2B',
    previewImg: './concepts/04_小棋盘推拉战棋.jpg',
  },
  {
    id: 'dice-multiplier',
    category: 'roguelite',
    badge: '倍率构筑 · 卡牌骰子',
    title: '骰子倍率肉鸽 (Dice Multiplier)',
    tag: '火/冰/金元素骰 × 3张行动卡牌槽位 × 5大遗物连携 × ×128 闪电连爆',
    desc: '将火、冰、金三系骰子填入对应属性行动卡牌槽位，触发顶部 5 大遗物护符共鸣，拉爆倍率并释放金色连锁雷霆轰击 Boss！',
    controls: '点击底部骰子填入卡牌槽位 · 重掷按钮刷新点数 · 满槽触发倍率连锁爆发',
    bg: '#08241C',
    accent: '#FACC15',
    cardBg: '#0E2921',
    previewImg: './concepts/05_骰子倍率肉鸽.jpg',
  },
  {
    id: 'arena-survivor',
    category: 'roguelite',
    badge: '弹幕割草 · 六武器同屏',
    title: '走位生存六武器 (Arena Survivor)',
    tag: '武士刀/冲锋枪/冰杖/霰弹/锯片/电弧 6武器齐发 × 极限走位收割金币',
    desc: '在竞技场中灵巧走位躲避牛头人冲锋与狙击激光，同时操控 6 把武器自动倾泻刀光、弹幕与连锁电弧，收割经验与金币爽快割草！',
    controls: 'WASD / 方向键 / 鼠标按住引导走位 · 6把武器自动攻击并拾取掉落',
    bg: '#151218',
    accent: '#FB7185',
    cardBg: '#1F1622',
    previewImg: './concepts/06_走位生存六武器.jpg',
  },
  // 3 Active Incremental Trilogy Games
  {
    id: 'ink-sword',
    category: 'incremental',
    badge: '主动增量 · 国风极简水墨',
    title: '飞剑破阵 (Ink Sword)',
    tag: '52节点星盘天赋树 × 8大秘境 × 8件古宝遗物 × 御剑收割与飞升轮回',
    desc: '国风水墨画卷上的高频主动增量：挥动朱砂/墨影/凤鸣飞剑扫荡五行阵石，积攒灵气解锁 52 节点星盘天赋树与强力主动技，一路破阵飞升。',
    controls: '鼠标移动引剑收割 · 左键/Space 聚气爆发 · Q/E 释放主动剑诀 · 局间点亮星盘天赋',
    bg: '#F6F2E7',
    accent: '#E03C28',
    cardBg: '#241B19',
    previewImg: './ink-sword/assets/textures/bg_arena.jpg',
  },
  {
    id: 'core-mining',
    category: 'incremental',
    badge: '主动增量 · 扁平工业几何',
    title: '破核采矿 (Core Mining)',
    tag: '激光/爆破/锯刃无人机矩阵 × 52节点科技树 × 8层地心矿区 × 核心Boss',
    desc: '高对比几何工业风地心开采：指挥激光无人机、轰炸机与钻头炮台轰碎晶簇矿脉，升级 52 节点科技树解锁链式爆破与深度核心 Boss 攻坚。',
    controls: '鼠标引导采矿焦点 · 左键/Space 过载采掘 · Q/E 释放轰炸/钻探技能 · 局间升级科技树',
    bg: '#1E2229',
    accent: '#F5A623',
    cardBg: '#1C222D',
    previewImg: './core-mining/assets/textures/bg_arena.jpg',
  },
  {
    id: 'neon-arc',
    category: 'incremental',
    badge: '主动增量 · 冷冽矢量霓虹',
    title: '连锁电弧 (Neon Arc)',
    tag: '高压特斯拉链式传导 × EMP脉冲 × 52节点电路星盘 × 霓虹节点Boss',
    desc: '冷冽赛博矢量电路战场：触发高压特斯拉电弧在红/绿/金能量节点间疯狂跃迁，配合 EMP 过载与 52 节点电路星盘构筑指数级清屏爽感。',
    controls: '鼠标引导电弧焦点 · 左键/Space 高压过载 · Q/E 释放EMP/超频技能 · 局间点亮电路星盘',
    bg: '#111722',
    accent: '#38F8FF',
    cardBg: '#121D2E',
    previewImg: './neon-arc/assets/textures/bg_arena.jpg',
  },
];

function makeExtraGameHtml(game) {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0,maximum-scale=1.0,user-scalable=no" />
  <link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect width='32' height='32' rx='8' fill='%230F172A'/><circle cx='16' cy='16' r='9' fill='%2338BDF8'/></svg>" />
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
      position: fixed; left: 12px; bottom: 12px; z-index: 9999;
      width: 38px; height: 38px; border-radius: 50%;
      display: flex; align-items: center; justify-content: center;
      background: rgba(15, 23, 42, 0.72); color: #F8FAFC;
      border: 2px solid rgba(255,255,255,0.28);
      font-size: 16px; font-weight: 900; text-decoration: none;
      backdrop-filter: blur(8px);
      transition: transform .15s cubic-bezier(.34,1.56,.64,1), background .15s ease;
    }
    #hub-back:hover { background: rgba(15, 23, 42, 0.96); transform: scale(1.1); }
    #hub-back:active { transform: scale(0.92); }
  </style>
</head>
<body>
  <a id="hub-back" href="../index.html" title="返回游戏合集">←</a>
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

fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(path.join(DIST, 'libs'), { recursive: true });

for (const lib of REQUIRED_LIBS) {
  const src = path.join(LAYA_LIBS_DIR, lib);
  if (!fs.existsSync(src)) throw new Error(`Missing LayaAir runtime library: ${src}`);
  fs.copyFileSync(src, path.join(DIST, 'libs', lib));
}

// Copy kept concept thumbnails for strategy roguelite cards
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

const extraSizes = [];
for (const game of EXTRA_GAMES) {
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

  fs.writeFileSync(path.join(outDir, 'index.html'), makeExtraGameHtml(game), 'utf8');

  let assetBytes = 0;
  let assetCount = 0;
  for (const sub of ['textures', 'audio']) {
    const srcDir = path.join(ROOT, 'projects', game.id, 'assets', sub);
    const dstDir = path.join(outDir, 'assets', sub);
    if (fs.existsSync(srcDir)) {
      fs.mkdirSync(dstDir, { recursive: true });
      for (const f of fs.readdirSync(srcDir)) {
        const full = path.join(srcDir, f);
        if (fs.statSync(full).isFile()) {
          fs.copyFileSync(full, path.join(dstDir, f));
          assetBytes += fs.statSync(full).size;
          assetCount++;
        }
      }
    }
  }

  const jsBytes = fs.statSync(outBundle).size;
  const totalBytes = jsBytes + assetBytes;
  const kb = (totalBytes / 1024).toFixed(1);
  if (totalBytes > 4 * 1024 * 1024) {
    throw new Error(`[build-web] ${game.id} exceeded 4MB per-game limit: ${(totalBytes / 1048576).toFixed(2)} MB`);
  }
  extraSizes.push(kb);
  console.log(
    `[build-web] Built dist/${game.id}/ (JS ${(jsBytes / 1024).toFixed(1)} KB + ${assetCount} assets ${(assetBytes / 1024).toFixed(0)} KB = ${kb} KB / 4096 KB)`
  );
}

const wechatRes = await buildWechat8();
const sandboxRes = await buildSandbox3();

const ALL_CARDS = [
  ...sandboxRes.games.map((g, i) => ({
    id: g.id,
    category: 'action',
    catLabel: '横屏动作 & 创意',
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
    previewImg: null,
  })),
  ...wechatRes.games.map((g, i) => ({
    id: g.id,
    category: 'runway2048',
    catLabel: '竖屏跑道 2048',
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
    previewImg: `./wechat/concepts/${g.previewImg}`,
  })),
  ...EXTRA_GAMES.map((g, i) => ({
    id: g.id,
    category: g.category,
    catLabel: g.category === 'roguelite' ? '策略肉鸽' : '主动增量',
    badge: g.badge,
    title: g.title,
    tag: g.tag,
    desc: g.desc,
    controls: g.controls,
    accent: g.accent,
    cardBg: g.cardBg,
    sizeKb: extraSizes[i],
    href: `./${g.id}/index.html`,
    btnText: '▶ 立即 16:9 试玩',
    previewImg: g.previewImg,
  })),
];

const SECTIONS = [
  {
    key: 'action',
    pill: '横屏动作 & 创意 · 5 款',
    pillBg: '#FACC15',
    sub: '真 3D 射击（体素牛仔 / 暗夜街区双枪 / 灰盒钩索 FPS）+ 2D 精品（深夜拍蚊子 / 彩虹引力画线）',
  },
  {
    key: 'runway2048',
    pill: '竖屏跑道 2048 · 2 款',
    pillBg: '#4ADE80',
    sub: '《果冻分裂跑道 2048》原版物理复刻 + 《镇邪 2048：道长开炮》国风志怪旗舰',
  },
  {
    key: 'roguelite',
    pill: '横屏策略肉鸽 · 3 款',
    pillBg: '#38BDF8',
    sub: '《小棋盘推拉战棋》《骰子倍率肉鸽》《走位生存六武器》三款独立玩法原型',
  },
  {
    key: 'incremental',
    pill: '主动增量三部曲 · 3 款',
    pillBg: '#F472B6',
    sub: '《飞剑破阵》《破核采矿》《连锁电弧》· 52 节点星盘天赋树 + 8 大秘境 Boss',
  },
];

const hubHtml = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect width='32' height='32' rx='8' fill='%230F172A'/><circle cx='16' cy='16' r='9' fill='%2338BDF8'/></svg>" />
  <title>GameCollections · LayaAir 3.4 全部 13 款游戏统一入口</title>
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
        <h1>LayaAir 3.4 · 全部 13 款游戏统一入口</h1>
        <p class="sub">横屏动作与创意 (5) · 竖屏跑道 2048 (2) · 策略肉鸽 (3) · 主动增量三部曲 (3) — 点击即玩，每款单包 &lt; 4 MB</p>
      </div>
      <span class="count-badge">共 ${ALL_CARDS.length} 款实机可玩 · 全端统一入口</span>
    </header>

    <div class="tabs" role="tablist">
      <button class="tab-btn active" data-filter="all">全部 (${ALL_CARDS.length})</button>
      <button class="tab-btn" data-filter="action">横屏动作 &amp; 创意 (5)</button>
      <button class="tab-btn" data-filter="runway2048">竖屏跑道 2048 (2)</button>
      <button class="tab-btn" data-filter="roguelite">策略肉鸽 (3)</button>
      <button class="tab-btn" data-filter="incremental">主动增量 (3)</button>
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
