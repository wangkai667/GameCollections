#!/usr/bin/env node
/**
 * Builds the 3 Video Prototype 1:1 Recreations into dist/sandbox/:
 * 1) sb-mosquito-slap  (00:13 @lifemademe — 深夜拍蚊子)
 * 2) sb-rainbow-orbit  (00:02 @RicardoDeZoete — 彩虹引力画线)
 * 3) sb-pixel-vet      (00:21 @rocksymiguel — 疯狂像素动物医院)
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const SANDBOX_DIST = path.join(DIST, 'sandbox');

const require = createRequire(import.meta.url);
const esbuild = require('/Applications/LayaAirIDE.app/Contents/Resources/node_modules/esbuild');

const LAYA_LIBS_DIR = '/Applications/LayaAirIDE.app/Contents/Resources/engine/libs';
const REQUIRED_LIBS = ['laya.core.js', 'laya.webgl_2D.js', 'laya.d3.js', 'laya.webgl_3D.js', 'laya.gltf.js'];

const SANDBOX_GAMES = [
  {
    id: 'sb-voxel-tps',
    is3D: true,
    badge: '00:00 · @RicardoDeZoete 3D 1:1 复刻',
    title: '体素牛仔 TPS (VOXEL OVERDRIVE)',
    tag: 'LayaAir 3.4 真 3D · 体素峡谷与浮空岛 · 喷气背包 + 掩体翻滚 · OVERDRIVE 123 狂暴',
    desc: '真 3D 复刻视频 00:00–00:01：明媚体素峡谷、悬浮草木空岛与翱翔像素鹰！操控戴宽檐牛仔帽的体素牛仔越肩射击、喷射悬停，积满 OVERDRIVE 触发双枪狂暴连射与满屏黄色跳字！',
    controls: 'WASD 移动 · 鼠标瞄准/左键射击 · 空格跳跃/长按喷气悬停 · Shift/右键翻滚 · E 激活 OVERDRIVE',
    bg: '#7BC8FF',
    accent: '#FACC15',
    cardBg: '#1B1F33',
  },
  {
    id: 'sb-zombie-rescue',
    is3D: true,
    badge: '00:12 · @TSB_Phil 单机肉鸽完全版',
    title: '暗夜街区双枪 (MIDNIGHT RESCUE)',
    tag: '5街区递进 · 12灵魂肉鸽词条 · 4把解锁双枪 + 永久安全屋 · 误伤保险结算 & 血月VIP撤离',
    desc: '单机可持续肉鸽版：Tripo 3D 骨骼主角/尸潮/越野车 + 自爆油桶尸/防爆盾重尸；每救2魂触发3选1词条构筑，救满开启撤离或挑战30s血月VIP翻倍奖金，魂币永久升级安全屋！',
    controls: 'WASD 走位 · 鼠标瞄准/左键双枪 · E/右键 灵魂冲击波 · F/Shift 相位冲刺 · X 血月加时 · 1/2/3 选词条',
    bg: '#1E1A3A',
    accent: '#38BDF8',
    cardBg: '#14192E',
  },
  {
    id: 'sb-arena-fps',
    is3D: true,
    badge: '00:15 · @VibeAtron 单机肉鸽+竞速版',
    title: '灰盒钩索 FPS (ARENA GRAPPLE 3D)',
    tag: '6关模块化肉鸽闯关 · Style D→SSS 进攻回盾 · 空中ADS子弹时间 · 极速试炼场 + 经典3v3',
    desc: '单机可持续三模式版：Tripo 3D 骨骼红蓝战士 + 突击步枪；含6间模块化立体灰盒肉鸽（12芯片3选1/激光狙/重盾卫士）、12靶极速钩索试炼场与经典3v3，支持军械库永久强化！',
    controls: 'WASD+空格跑跳 · RMB/E 钩索 · Shift 机瞄/空中子弹时间 · 1~3/G/V 切枪/手雷/蓝拳 · R 换弹',
    bg: '#3478C0',
    accent: '#60A5FA',
    cardBg: '#0F172A',
  },
  {
    id: 'sb-mosquito-slap',
    is3D: false,
    badge: '00:13 · @lifemademe 1:1 复刻',
    title: '深夜拍蚊子 (FIRST BLOOD!)',
    tag: '3D 骨骼动画蚊群 · 屏息慢动作 × 极限反杀 × 盘香聚蚊 × 血蚊母皇 · 商业图标触感 UI',
    desc: '1:1 还原凌晨 02:49 AM 书房与餐厅双场景，集成 Tripo 3K 骨骼绑定蚊群与血蚊母皇 Boss，支持右键/Shift 0.28× 屏息慢动作、俯冲反拍止痒、盘式蚊香聚蚊与趋光切灯。',
    controls: '左键/Space 拍击 · 右键/Shift 屏息慢动作 · 1~4 徒手/厚书/电拍/蚊香 · L/点灯泡切灯',
    bg: '#0B0D18',
    accent: '#FACC15',
    cardBg: '#171B30',
  },
  {
    id: 'sb-rainbow-orbit',
    is3D: false,
    badge: '00:02 · @RicardoDeZoete 1:1 复刻',
    title: '彩虹引力画线 (Rainbow Orbit Draw)',
    tag: 'Tripo 3D 蓝芽球 · 3 种功能画笔 × 双向虫洞 × 巡逻晶阵 × 10 关 · 商业图标触感 UI',
    desc: '1:1 还原治愈粉彩彩虹天空与万有引力弹弓，支持彩虹桥/粉红弹力垫/薄荷加速道 3 种功能画笔、双向虫洞传送、实时发射轨迹预测与上局幽灵残影辅助。',
    controls: '1/2/3 切换三色功能画笔 · E 擦除 · Z 撤销 · R 清空 · Space / 粉色 Play 键发射',
    bg: '#8FE8FF',
    accent: '#F472B6',
    cardBg: '#1D1833',
  },
  {
    id: 'sb-pixel-vet',
    is3D: false,
    badge: '00:21 · @rocksymiguel 1:1 复刻',
    title: '疯狂像素动物医院 (Pixel Vet · Gary)',
    tag: '科幻复古像素手术室 · 长颈鹿盖瑞 1:1 开场 · X光扫描/镊子钳出/激光灭菌/缝合 + 实时ECG心率',
    desc: '完全还原视频 00:21："This is Gary. Click him to continue." 躺在钢铁手术台上的长颈鹿盖瑞、青色呼吸管、左侧 DNA 屏与右侧生物罐！含长颈鹿/鳄鱼/企鹅/柴犬 4 台爆笑像素手术。',
    controls: '点击患者开刀 · 悬停扫描 → 拖拽异物至右侧托盘 → 按住激光灭菌 → 划过缝合 · Space 注射稳心剂',
    bg: '#0E1522',
    accent: '#22D3EE',
    cardBg: '#131E30',
  },
];

function makeSandboxGameHtml(game) {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0,maximum-scale=1.0,user-scalable=no" />
  <link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect width='32' height='32' rx='8' fill='%230F172A'/><circle cx='16' cy='16' r='9' fill='%2338BDF8'/></svg>" />
  <title>${game.title} — 视频原型 1:1 复刻 (LayaAir 3.4)</title>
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
  <a id="hub-back" href="../index.html" title="返回合集">←</a>
  <script src="../../libs/laya.core.js"></script>
  <script src="../../libs/laya.webgl_2D.js"></script>
  ${game.is3D ? '<script src="../../libs/laya.d3.js"></script>\n  <script src="../../libs/laya.webgl_3D.js"></script>\n  <script src="../../libs/laya.gltf.js"></script>' : ''}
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

export async function buildSandbox3() {
  fs.mkdirSync(path.join(DIST, 'libs'), { recursive: true });
  for (const lib of REQUIRED_LIBS) {
    const dst = path.join(DIST, 'libs', lib);
    if (!fs.existsSync(dst)) {
      fs.copyFileSync(path.join(LAYA_LIBS_DIR, lib), dst);
    }
  }

  fs.rmSync(SANDBOX_DIST, { recursive: true, force: true });
  fs.mkdirSync(SANDBOX_DIST, { recursive: true });

  const sizes = [];
  for (const game of SANDBOX_GAMES) {
    const outDir = path.join(SANDBOX_DIST, game.id);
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
    fs.writeFileSync(path.join(outDir, 'index.html'), makeSandboxGameHtml(game), 'utf8');

    let texBytes = 0;
    let texCount = 0;
    const assetSubs = game.is3D ? ['textures', 'models', 'audio'] : ['textures', 'audio'];
    for (const sub of assetSubs) {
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

    const totalBytes = fs.statSync(outBundle).size + texBytes;
    const kb = (totalBytes / 1024).toFixed(1);
    if (totalBytes > 4 * 1024 * 1024) {
      throw new Error(`[build-sandbox-3] ${game.id} exceeded 4MB limit: ${(totalBytes / 1048576).toFixed(2)} MB`);
    }
    sizes.push(kb);
    console.log(`[build-sandbox-3] Built dist/sandbox/${game.id}/ (JS ${(fs.statSync(outBundle).size / 1024).toFixed(1)} KB + ${texCount} assets ${(texBytes / 1024).toFixed(0)} KB = ${kb} KB / 4096 KB)`);
  }

  const hubHtml = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>视频原型 1:1 复刻合集 — 深夜拍蚊子 / 彩虹引力画线 / 疯狂像素动物医院</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      min-height: 100vh; padding: 36px 20px 60px;
      background: radial-gradient(circle at top, #1A223B 0%, #090D16 65%);
      color: #F8FAFC;
      font-family: system-ui, -apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif;
    }
    .wrap { max-width: 1220px; margin: 0 auto; }
    header { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 16px; margin-bottom: 30px; }
    h1 { font-size: 28px; font-weight: 900; }
    .sub { color: #94A3B8; margin-top: 6px; font-size: 14px; }
    .links { display: flex; gap: 10px; flex-wrap: wrap; }
    .link-btn {
      padding: 8px 14px; border-radius: 10px; text-decoration: none;
      background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.22);
      color: #E2E8F0; font-size: 13px; font-weight: 700;
    }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(340px, 1fr)); gap: 22px; }
    .card {
      border-radius: 18px; padding: 22px; display: flex; flex-direction: column; gap: 12px;
      border: 1px solid rgba(255,255,255,0.16); transition: transform .18s ease, box-shadow .18s ease;
    }
    .card:hover { transform: translateY(-4px); box-shadow: 0 22px 44px rgba(0,0,0,0.55); }
    .top-row { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .pill { padding: 4px 10px; border-radius: 999px; font-size: 11px; font-weight: 900; color: #090D16; }
    .size { font-size: 11px; color: #94A3B8; font-weight: 800; }
    .title { font-size: 21px; font-weight: 900; }
    .tag { font-size: 12px; font-weight: 800; }
    .desc { font-size: 13px; line-height: 1.6; color: #CBD5E1; flex: 1; }
    .ctrl { font-size: 12px; color: #94A3B8; background: rgba(0,0,0,0.34); padding: 9px 11px; border-radius: 10px; }
    .play {
      display: block; text-align: center; padding: 12px 16px; border-radius: 11px;
      text-decoration: none; font-size: 15px; font-weight: 900; color: #090D16;
    }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <div>
        <h1>视频六大爆款原型 · 1:1 玩法与画风复刻 (LayaAir 3.4 2D & 3D)</h1>
        <p class="sub">含 3 款真 3D 射击复刻（体素牛仔 TPS / 暗夜街区双枪 / 灰盒钩索 FPS）+ 3 款 2D/3D 烘焙复刻（深夜拍蚊子 / 彩虹引力画线 / 像素动物医院）</p>
      </div>
      <div class="links">
        <a class="link-btn" href="../index.html">← 3 款主力旗舰</a>
        <a class="link-btn" href="../wechat/index.html">📱 11 款微信竖屏小游戏</a>
      </div>
    </header>
    <div class="grid">
      ${SANDBOX_GAMES.map((g, i) => `
      <div class="card" style="background:${g.cardBg}">
        <div class="top-row">
          <span class="pill" style="background:${g.accent}">${g.badge}</span>
          <span class="size">${sizes[i]} KB</span>
        </div>
        <div class="title">${g.title}</div>
        <div class="tag" style="color:${g.accent}">${g.tag}</div>
        <p class="desc">${g.desc}</p>
        <div class="ctrl">🎮 ${g.controls}</div>
        <a class="play" style="background:${g.accent}" href="./${g.id}/index.html">▶ 立即 16:9 实机试玩</a>
      </div>`).join('\n')}
    </div>
  </div>
</body>
</html>
`;
  fs.writeFileSync(path.join(SANDBOX_DIST, 'index.html'), hubHtml, 'utf8');
  console.log('[build-sandbox-3] Built dist/sandbox/index.html 3-in-1 Video Prototype Showcase Hub!');
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  await buildSandbox3();
}
