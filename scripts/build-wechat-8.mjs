#!/usr/bin/env node
/**
 * Builds all 8 Vertical (9:16 / 720x1280) WeChat MiniGame Casual MVPs into dist/wechat/
 * using real LayaAir 3.4 WebGL 2D runtime + esbuild, with a sleek 9:16 showcase hub.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const WECHAT_DIST = path.join(DIST, 'wechat');

const require = createRequire(import.meta.url);
const esbuild = require('/Applications/LayaAirIDE.app/Contents/Resources/node_modules/esbuild');

const LAYA_LIBS_DIR = '/Applications/LayaAirIDE.app/Contents/Resources/engine/libs';
const REQUIRED_LIBS = ['laya.core.js', 'laya.webgl_2D.js'];

const WECHAT_GAMES = [
  {
    id: 'wc-gobble',
    tier: 'S1',
    title: '地底大嘴吞噬解谜 (Gobble)',
    tag: 'S级 · 竖屏单指滑动解谜 · 5大等距关卡 · TNT连锁爆破',
    desc: '操控地底大眼裂口在清新草地钻行吞噬木箱、仙人掌、金币与TNT炸药，但千万别吃掉惊慌逃跑的小村民！含撤回/提示/吸金磁铁道具。',
    controls: '点击/滑动/WASD 移动吞噬 · 底部撤回/提示/磁铁道具',
    bg: '#14261C',
    accent: '#4ADE80',
    cardBg: '#112218',
    previewImg: 'S1_地底大嘴吞噬解谜_Gobble.jpg',
  },
  {
    id: 'wc-hexa-sort',
    tier: 'S2',
    title: '六边形翻牌消除 (Hexa Sort)',
    tag: 'S级 · 3D立体六边形堆叠 · 空中多米诺连环翻转 · ≥10层爆消',
    desc: '拖拽底部三组彩色六边形叠块放入19格蜂巢托盘，相邻同色自动腾空抛物线翻牌合并，叠满10层触发清爽连环消除！含锤子/洗牌/清色道具。',
    controls: '拖拽底部六边形到蜂巢空位 · 底部锤子/刷新/清色道具',
    bg: '#1E1B2E',
    accent: '#F472B6',
    cardBg: '#20192D',
    previewImg: 'S2_六边形翻牌消除_HexaSort.jpg',
  },
  {
    id: 'wc-level-devil',
    tier: 'S3',
    title: '反套路整蛊跳台 (Level Devil)',
    tag: 'S级 · 5大坑爹整蛊关 · 塌陷地板/暴走尖刺/长腿逃跑终点门',
    desc: '看似极简的横版跳台步步是坑：脚下地板突然裂开、头顶天花板下砸、金门竟然长腿跑路！0.4秒光速复活 + 5秒透视陷阱道具。',
    controls: '底部大号左右/跳跃触屏键 或 A/D/Space · 顶部💡透视陷阱',
    bg: '#1C1412',
    accent: '#FB923C',
    cardBg: '#231614',
    previewImg: 'S3_反套路整蛊跳台_LevelDevil.jpg',
  },
  {
    id: 'wc-stacktris',
    tier: 'S4',
    title: '物理摇晃俄罗斯叠塔 (Stacktris)',
    tag: 'S级 · 重心摇晃物理叠高 · 好友高度榜标尺 · 冰冻/慢放/降落伞',
    desc: '头顶不断旋转的俄罗斯方块随时准备下落，点击屏幕精准投放叠加高度！重心偏移会引发全塔惊险摇晃，实时超越好友高度标尺。',
    controls: '左右移动对准，点击/Space 投放 · 底部冰冻/慢放/救命伞',
    bg: '#141B34',
    accent: '#38BDF8',
    cardBg: '#131C33',
    previewImg: 'S4_物理摇晃俄罗斯叠塔_Stacktris.jpg',
  },
  {
    id: 'wc-eggy-car',
    tier: 'A1',
    title: '魔性护蛋越野 (Eggy Car)',
    tag: 'A级 · 过山车起伏山丘 · 惊恐大眼巨蛋物理 · 冰冻锁蛋护盾',
    desc: '驾驶红色卡通皮卡在起伏山丘与木桥间飞驰，稳住油门刹车别让敞篷车斗里惊恐的大眼巨蛋滚落摔碎！拾取冰冻磁铁可安全锁蛋8秒。',
    controls: '底部红色刹车/绿色油门大踏板 或 A/D · Space 冰冻锁蛋',
    bg: '#0C2438',
    accent: '#FACC15',
    cardBg: '#102233',
    previewImg: 'A1_魔性护蛋越野_EggyCar.jpg',
  },
  {
    id: 'wc-sausage-flip',
    tier: 'A2',
    title: '弹射软体香肠 (Sausage Flip)',
    tag: 'A级 · 阳光厨房实景背景 · 拖拽抛物线弹射 · 果冻弹垫×金叉终点',
    desc: '向后拖拽蓄力把大眼烤香肠从吐司机弹射出去！借力粉色果冻弹垫、躲避旋转披萨刀与煎锅烈焰，精准叉中右上角荣耀金叉通关5大厨房。',
    controls: '任意处向后拖拽瞄准抛物线，松手弹射 · 底部重置/延长瞄准线',
    bg: '#23150D',
    accent: '#FB7185',
    cardBg: '#271710',
    previewImg: 'A2_弹射软体香肠_SausageFlip.jpg',
  },
  {
    id: 'wc-slice-master',
    tier: 'A3 · P0+P1',
    title: '飞刀切水果 Pro (Slice Master)',
    tag: '商业级深化版 · 45张2.5D高精手绘精灵(12道具+9名刀)×÷2/BONUS金猪奖励关',
    desc: '无限节奏翻刀 + 刀刃扎台/刀柄倒弹 + 切裂两半台面真实弹跳 + 微信短震动！12种水果/蛋糕/甜甜圈/肥皂/金猪存钱罐，通关+25%盲盒解锁平底锅与咸鱼剑，插中BONUS直入10秒金猪狂切！',
    controls: '点击/Space 无限节奏翻刀 · 右上角打开9把名刀库/开关音效 · B 键切刀库',
    bg: '#151030',
    accent: '#22D3EE',
    cardBg: '#161435',
    previewImg: 'A3_飞刀翻转解压切割_SliceMaster.jpg',
  },
  {
    id: 'wc-splashy-merge',
    tier: 'A4',
    title: '果冻弹射合成打怪 (Splashy Merge)',
    tag: 'A级 · 玻璃瓶合成大西瓜物理 · 合成激光轰击史莱姆Boss · 3大道具',
    desc: '上方苔藓庭院对战紫角史莱姆Boss，下方玻璃瓶投放可爱数字果冻！同级果冻碰撞合成2→4→8→64+皇冠，并发射星光激光直轰Boss血条！',
    controls: '左右滑动对准，点击投放果冻 · 底部摇晃瓶子/清小/升级道具',
    bg: '#0E2418',
    accent: '#C084FC',
    cardBg: '#12241A',
    previewImg: 'A4_果冻弹射合成打怪_SplashyMerge.jpg',
  },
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
    id: 'wc-man-runner',
    tier: '1:1 原版物理 · R2',
    title: '数字小人跑道 2048 (Man Runner 2048)',
    tag: '原版物理机制 · 伸缩地刺/天降炸弹/移动桥 × 粉钻帽子 × 巴祖卡手动狙击弱点 2.5×暴击',
    desc: '红绿算术门（÷2/×4/+64/×2）叠加伸缩地刺、天降红圈炸弹与左右移动窄桥；终点按战力进化单筒炮→双联巴祖卡→2048彩虹核弹，手动拖拽准星狙击巨型骷髅/外星 Boss 头部弱点 2.5× 爆头！',
    controls: '左右拖拽/A D 走位选门 · 终点拖拽准星瞄准 Boss 弱点，松手发射火箭弹',
    bg: '#0369A1',
    accent: '#FACC15',
    cardBg: '#0F223A',
    previewImg: 'R2_数字小人跑道2048_ManRunner2048.jpg',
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
  <a id="hub-back" href="../index.html">← 返回 8 款竖屏小游戏大厅</a>
  <script src="../../libs/laya.core.js"></script>
  <script src="../../libs/laya.webgl_2D.js"></script>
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

export async function buildWechat8() {
  fs.mkdirSync(path.join(DIST, 'libs'), { recursive: true });
  for (const lib of REQUIRED_LIBS) {
    const dst = path.join(DIST, 'libs', lib);
    if (!fs.existsSync(dst)) {
      const src = path.join(LAYA_LIBS_DIR, lib);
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
  <title>微信竖屏爆款小游戏 · 8 款 9:16 概念图实机 MVP 合集 (LayaAir 3.4)</title>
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
        <h1>微信竖屏爆款小游戏 · 11 款 9:16 实机可玩合集</h1>
        <p class="sub">含全新国风志怪混搭旗舰《镇邪 2048：道长开炮》+ 跑道 2048 双子星 + 8 款 S/A 级竖屏小游戏 · LayaAir 3.4 独立工程</p>
      </div>
      <div class="header-actions">
        <span class="badge">全部 11 款单包 &lt; 0.9 MB · 远低于 4 MB 微信主包限制</span>
        <a class="back-link" href="../index.html">← 返回 3 款 16:9 主力旗舰游戏</a>
      </div>
    </header>

    <div class="section-title">
      <span class="tier-pill" style="background:#FACC15;color:#090D16">NEW · 跑道 2048 家族 &amp; 国风志怪混搭旗舰</span>
      <span>《镇邪 2048：道长开炮》(2048×向僵尸开炮) + 果冻/小人跑道 2048 原版复刻</span>
    </div>
    <div class="grid">
      ${WECHAT_GAMES.slice(8).map((g, idx) => {
        const i = idx + 8;
        return `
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
      </div>`;
      }).join('\n')}
    </div>

    <div class="section-title" style="margin-top:34px">
      <span class="tier-pill" style="background:#4ADE80">S 级 · 首选必做爆款</span>
      <span>买量成本低 × 强留存 / 强裂变</span>
    </div>
    <div class="grid">
      ${WECHAT_GAMES.slice(0, 4).map((g, i) => `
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
          <a class="play-btn" style="background:${g.accent}" href="./${g.id}/index.html">▶ 立即竖屏试玩 MVP</a>
        </div>
      </div>`).join('\n')}
    </div>

    <div class="section-title" style="margin-top:34px">
      <span class="tier-pill" style="background:#FACC15">A 级 · 强吸量魔性爆款</span>
      <span>短视频自带喜剧传播 × 解压爽感 × 合成打怪变现</span>
    </div>
    <div class="grid">
      ${WECHAT_GAMES.slice(4, 8).map((g, idx) => {
        const i = idx + 4;
        return `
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
          <a class="play-btn" style="background:${g.accent}" href="./${g.id}/index.html">▶ 立即竖屏试玩 MVP</a>
        </div>
      </div>`;
      }).join('\n')}
    </div>
  </div>
</body>
</html>
`;

  fs.writeFileSync(path.join(WECHAT_DIST, 'index.html'), hubHtml, 'utf8');
  console.log('[build-wechat-8] Built dist/wechat/index.html 8-in-1 Vertical WeChat MiniGame Hub!');
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  await buildWechat8();
}
