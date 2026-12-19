#!/usr/bin/env node
/**
 * Builds the Vertical (9:16 / 720x1280) WeChat 2048 Runway MiniGame into dist/wechat/
 * (wc-jelly-run) using real LayaAir 3.4 WebGL 2D runtime + esbuild.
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
    tier: '竖屏 2048 跑道 · AI 原声',
    title: '果冻分裂跑道 2048 (Jelly Run 2048)',
    tag: '半透明果冻物理 × 选择倍增门 × 旋转电锯切分 × 终点阶梯倍增飞跃 · 热带马林巴 BGM',
    desc: '体积守恒高弹果冻 2048 跑道：×2/÷2 糖果玻璃选择门、12齿旋转电锯战术切分、糖果狂热磁吸连消、终点多级倍增阶梯冲刺与 ∞ 无尽模式，配 ComfyUI 阳光热带 BGM 与 Q 弹果冻音效！',
    controls: '左右滑动/A D 走位 · 点击屏幕/底部按钮/Space 分裂与合体',
    bg: '#0284C7',
    accent: '#FB7185',
    cardBg: '#0E2238',
    previewImg: 'R1_果冻分裂跑道2048_JellyRun2048.jpg',
    coverImg: 'cover-jelly.jpg',
  },
  {
    id: 'wc-untangle-cord',
    tier: '竖屏 2.5D 软绳解压 · 无限阶梯',
    title: '解开耳机线 (Untangle Earphones)',
    tag: '2.5D Verlet 软绳 × DJ 旋转内盘 × 通电多轨编曲 EQ × 五大实景盘面 × 离线每日一结',
    desc: '物理软绳调音台烧脑解结：拖动插头归位同色音频孔、轻点中央 DJ 旋钮一键旋开乱麻，融合真三叉耳机、弹簧短卷线与双金属束线环；每通电一根线点亮一路 WebAudio 乐器轨，含 5 大实景盘面、每 5 关升大阶无限关卡与离线每日一结！',
    controls: '拖动插头至空孔/同色底座 · 点击中央/右下旋钮转内盘 · 快捷键 Z撤销 / H提示 / T旋盘 / R重开',
    bg: '#EEF4F9',
    accent: '#10B981',
    cardBg: '#16241F',
    previewImg: 'cover-untangle.jpg',
    coverImg: 'cover-untangle.jpg',
  },
  {
    id: 'wc-chain-tidy',
    tier: '竖屏物理连锁收纳 · 狂热割草',
    title: '一抽带一串：连锁收杂物 (Chain Tidy)',
    tag: '排插连线 × 晾衣绳摇摆 × 蹄形磁铁滚雪球 × 狂热吸尘割草 × 透视/震散道具',
    desc: '打破找三同机械点击！在暖木书桌杂物堆中精准抓取排插、晾衣绳与蹄形磁铁三大连锁关键件，一拉整串 60ms 错峰飞入分类筐并触发雪崩推挤；蓄满 100% 自动开启 5 秒狂热吸尘模式，单手横扫自动分类割草清屏！',
    controls: '单指拖拽杂物/关键件入顶部分类筐 · 狂热时按住横扫吸尘 · 快捷键 1透视 / 2吸尘 / 3震散 / P暂停',
    bg: '#24150C',
    accent: '#F59E0B',
    cardBg: '#2A1A10',
    previewImg: 'cover-chain-tidy.jpg',
    coverImg: 'cover-chain-tidy.jpg',
  },
  {
    id: 'wc-brick-out',
    tier: '竖屏四向色门滑出 · 拓扑连消',
    title: '块块滑出去 (Brick Out)',
    tag: '发条机器人 × 奶油玩具棋盘 × 每日七槽三消 × 寒晶/锁钥/导轨/分段门 × 无限解算关卡 × 木琴ASMR',
    desc: '《块块滑出去》是一款温润治愈的单指解压益智游戏。轻点彩色积木滑向同色出口，瞬间咔嚓粉碎，畅享连消与清脆木琴音效！前四关轻松上手，第5关起烧脑反转，融合寒晶、锁钥、导轨与无限解算关卡，每日还有七格粉碎机挑战，凑齐三块同色就能消除！',
    controls: '单指点击或轻滑积木冲入同色粉碎门 · 快捷键 H提示 / B破障木槌 / S旋风连消 / Z撤回 / R重开 / P暂停',
    bg: '#ADD6EB',
    accent: '#22C944',
    cardBg: '#2554B8',
    previewImg: 'cover-brick-out.jpg',
    coverImg: 'cover-brick-out.jpg',
  },
];

function makeVerticalGameHtml(game, hasCustomFonts) {
  const fontFaceCss = hasCustomFonts
    ? `
    @font-face {
      font-family: 'BrickOutSerif';
      src: url('./assets/fonts/BrickOutSerif.ttf') format('truetype');
      font-weight: 400 900;
      font-style: normal;
      font-display: block;
    }
    @font-face {
      font-family: 'BrickOutCinzel';
      src: url('./assets/fonts/BrickOutCinzel.ttf') format('truetype');
      font-weight: 400 900;
      font-style: normal;
      font-display: block;
    }`
    : '';
  const defaultFontExpr = hasCustomFonts
    ? `'BrickOutSerif'`
    : `/Windows/i.test(navigator.userAgent) ? 'Microsoft YaHei' : /(Macintosh|Mac OS|iPhone|iPad|iPod)/i.test(navigator.userAgent) ? 'PingFang SC' : 'sans-serif'`;
  const fontWaitExpr = hasCustomFonts
    ? `
      var fontBoot = (document.fonts && document.fonts.load)
        ? Promise.race([
            Promise.all([
              document.fonts.load('900 28px BrickOutSerif'),
              document.fonts.load('700 28px BrickOutCinzel')
            ]).catch(function () {}),
            new Promise(function (resolve) { setTimeout(resolve, 1500); })
          ])
        : Promise.resolve();
      return fontBoot.then(function () {
        if (typeof window.__BOOT_LAYA_GAME__ === 'function') {
          window.__BOOT_LAYA_GAME__();
        }
      });`
    : `
      if (typeof window.__BOOT_LAYA_GAME__ === 'function') {
        window.__BOOT_LAYA_GAME__();
      }`;
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0,maximum-scale=1.0,user-scalable=no" />
  <link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect width='32' height='32' rx='8' fill='%230F172A'/><circle cx='16' cy='16' r='9' fill='%234ADE80'/></svg>" />
  <title>${game.tier} · ${game.title} — 微信竖屏小游戏 MVP</title>
  <style>${fontFaceCss}
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: 100%; height: 100%; overflow: hidden;
      background: ${game.bg};
      font-family: ${hasCustomFonts ? "'BrickOutSerif', " : ''}system-ui, -apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif;
      touch-action: none; user-select: none;
    }
    #hub-back {
      position: fixed; left: 12px; bottom: 12px; z-index: 9999;
      width: 38px; height: 38px; border-radius: 50%;
      display: flex; align-items: center; justify-content: center;
      background: rgba(45, 20, 77, 0.72); color: #FFFDF7;
      border: 2px solid rgba(255,255,255,0.45);
      font-size: 16px; font-weight: 900; text-decoration: none;
      backdrop-filter: blur(8px);
      transition: transform .15s cubic-bezier(.34,1.56,.64,1), background .15s ease;
    }
    #hub-back:hover { background: rgba(45, 20, 77, 0.94); transform: scale(1.1); }
    #hub-back:active { transform: scale(0.92); }
    ${game.id === 'wc-brick-out' ? `
    #hub-back { width: 32px; height: 32px; background: #fff3dc; border: 1px solid white;
      color: #104857; box-shadow: 0 4px 8px #10485740; }
    #hub-back:hover { background: #fff9ea; }` : ''}
  </style>
</head>
<body>
  <a id="hub-back" href="../../index.html" title="返回全部游戏合集">←</a>
  <script src="../../libs/laya.core.js"></script>
  <script src="../../libs/laya.webgl_2D.js"></script>
  <script src="./bundle.js"></script>
  <script>
    Laya.Config.useRetinalCanvas = true;
    Laya.Config.isAntialias = true;
    Laya.Config.defaultFont = ${defaultFontExpr};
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
      }${fontWaitExpr}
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

  // Copy all vertical concept thumbnails & portal covers used by hub cards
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
  for (const cov of ['cover-untangle.jpg', 'cover-chain-tidy.jpg', 'cover-brick-out.jpg']) {
    const covSrc = path.join(ROOT, 'assets', 'portal', cov);
    if (fs.existsSync(covSrc)) {
      fs.copyFileSync(covSrc, path.join(conceptsDst, cov));
    }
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

    const hasCustomFonts = fs.existsSync(
      path.join(ROOT, 'projects', game.id, 'assets', 'fonts', 'BrickOutSerif.ttf')
    );
    fs.writeFileSync(path.join(outDir, 'index.html'), makeVerticalGameHtml(game, hasCustomFonts), 'utf8');

    let texBytes = 0;
    let texCount = 0;
    for (const sub of ['textures', 'audio', 'fonts']) {
      const assetSrcDir = path.join(ROOT, 'projects', game.id, 'assets', sub);
      const assetDstDir = path.join(outDir, 'assets', sub);
      if (fs.existsSync(assetSrcDir)) {
        fs.mkdirSync(assetDstDir, { recursive: true });
        for (const f of fs.readdirSync(assetSrcDir)) {
          const full = path.join(assetSrcDir, f);
          if (fs.statSync(full).isFile()) {
            fs.copyFileSync(full, path.join(assetDstDir, f));
            texBytes += fs.statSync(full).size;
            texCount++;
          }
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
  <title>果冻分裂跑道 2048 · 9:16 竖屏小游戏 (LayaAir 3.4)</title>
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
        <h1>微信竖屏跑道 2048 · 9:16 实机可玩</h1>
        <p class="sub">《果冻分裂跑道 2048》原版弹性物理复刻 · LayaAir 3.4 独立工程</p>
      </div>
      <div class="header-actions">
        <span class="badge">单包 &lt; 0.1 MB · 远低于 4 MB 微信主包限制</span>
        <a class="back-link" href="../index.html">← 返回全部合集总览</a>
        <a class="back-link" href="../sandbox/index.html">🎮 4 款横屏精品游戏</a>
      </div>
    </header>

    <div class="section-title">
      <span class="tier-pill" style="background:#FACC15;color:#090D16">竖屏跑道 2048</span>
      <span>《果冻分裂跑道 2048》原版弹性物理与推块连锁合成</span>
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
  console.log('[build-wechat-8] Built dist/wechat/index.html Vertical 2048 Hub!');
  return { games: WECHAT_GAMES, report };
}

if (isMainModule(import.meta.url)) {
  await buildWechat8();
}
