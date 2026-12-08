#!/usr/bin/env node
/**
 * Builds the 4 Horizontal 16:9 Showcase Games into dist/sandbox/:
 * 1) sb-zombie-rescue  (暗夜街区双枪)
 * 2) sb-arena-fps      (灰盒钩索 FPS)
 * 3) sb-mosquito-slap  (深夜拍蚊子)
 * 4) sb-rainbow-orbit  (彩虹引力画线)
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, isMainModule, loadEsbuild, resolveLayaLibsDir } from './env.mjs';

const DIST = path.join(ROOT, 'dist');
const SANDBOX_DIST = path.join(DIST, 'sandbox');

const esbuild = loadEsbuild();

const REQUIRED_LIBS = ['laya.core.js', 'laya.webgl_2D.js', 'laya.d3.js', 'laya.webgl_3D.js', 'laya.gltf.js'];

export const SANDBOX_GAMES = [
  {
    id: 'sb-mage-tower',
    is3D: true,
    badge: '3D 单塔放置塔防 · TapTap 专属版',
    title: '星穹魔塔 (ARCANE SPIRE)',
    tag: '360°单塔防 · 三列RPG技能树 · 10大符文祈愿 · 离线炼金实验室 · 每5波肉鸽三选一',
    desc: '针对 TapTap 重构的真 3D 卡通奇幻单塔放置塔防：4大棋盘格世界、18项局内三系实时升级（支持×1/×5/MAX与1/2/3快捷键）、可视化三列法术技能树、符文抽卡叠星、离线挂机复利研究、每5波肉鸽三选一与纯自愿 IAA 体验！',
    controls: '左键点击升级/施法 · 1/2/3 切换三系面板 · Q 天穹陨爆 · E 凛冬圣盾 · Space 切倍速',
    bg: '#152A40',
    accent: '#D4AF6A',
    cardBg: '#11182C',
    coverImg: 'cover-mage-tower.jpg',
  },
  {
    id: 'sb-zombie-rescue',
    is3D: true,
    badge: '3D 霓虹双枪肉鸽 · AI 原声',
    title: '暗夜街区双枪 (MIDNIGHT RESCUE)',
    tag: '完美相位闪避 · 10连杀霓虹过载 · 5大场景双枪构筑 · 赛博合成器无缝 BGM & 空间音效',
    desc: '真 3D 俯视角霓虹双枪肉鸽：左右双枪精准汇聚与相位闪避回能、10连杀触发霓虹过载狂潮、8把武器×3分支进化、多阶段街区 Boss 与血月撤离，配 ComfyUI 专属赛博合成器 BGM 与立体声枪械音效！',
    controls: 'WASD 走位 · 鼠标瞄准/左键双枪 · E/右键 冲击波 · F/Shift 相位闪避 · Q/R/G 战术装置',
    bg: '#1E1A3A',
    accent: '#38BDF8',
    cardBg: '#14192E',
    coverImg: 'cover-zombie.jpg',
  },
  {
    id: 'sb-arena-fps',
    is3D: true,
    badge: '3D 高机动钩索 FPS · AI 原声',
    title: '灰盒钩索 FPS (ARENA GRAPPLE 3D)',
    tag: '3D 实体钩爪 · 空杀钩索瞬充 · 零损连跳滑铲 · 碎拍电音无缝 BGM & 动态风噪',
    desc: '高机动立体竞技场 FPS：3D 钩爪抓荡与空杀钩索充能循环、保速连跳与蹬墙跳板、蓝拳弹反、6关肉鸽构筑/无尽爬塔/极速试炼/3v3，配 ComfyUI 高燃碎拍电音 BGM 与全套动作/武器音效！',
    controls: 'WASD+空格跑跳 · RMB/E 钩索 · Shift 滑铲/空中慢镜 · 1~6 切枪 · V 弹反 · Q/G 技能',
    bg: '#3478C0',
    accent: '#60A5FA',
    cardBg: '#0F172A',
    coverImg: 'cover-arena.jpg',
  },
  {
    id: 'sb-mosquito-slap',
    is3D: false,
    badge: '深夜解压动作 · AI 原声',
    title: '深夜拍蚊子 (FIRST BLOOD!)',
    tag: '分房明暗探照灯 · 多普勒俯冲反拍 · 雷暴/停电异变 · 深夜爵士拨弦 BGM & 实景拍击音',
    desc: '沉浸式 02:49 AM 书房×餐厅双场景猎蚊：真实停落静谧与俯冲多普勒嗡鸣、徒手/厚书/电蚊拍/盘香战术联动、分房开关灯与停电探照灯、血蚊母皇 Boss 与无尽肉鸽，配 ComfyUI 爵士拨弦 BGM 与清脆拍击音效！',
    controls: '左键/Space 拍击 · 右键/Shift 屏息慢动作 · 1~4 切换道具 · L 切灯 · F 吊扇',
    bg: '#0B0D18',
    accent: '#FACC15',
    cardBg: '#171B30',
    coverImg: 'cover-mosquito.jpg',
  },
  {
    id: 'sb-rainbow-orbit',
    is3D: false,
    badge: '治愈物理画线 · 商业发行版',
    title: '彩虹引力画线 (Rainbow Orbit Draw)',
    tag: '60关5章剧情 · 4套披风装扮 · 12项成就 · 中英双语 · 3档稳帧自降级',
    desc: '治愈粉彩天空物理画线解谜：星桥/粉红弹垫/薄荷加速 3 种魔法画笔（支持双端磁吸续接、1×/2× 疾速与流动速度珠预测）、表情星球、风场丝带、虫洞与 60 关 5 章主线 + ∞ 5 阶求解器无尽 + 每日挑战 + 4 套星云装扮 + 12 项成就！',
    controls: '左键画线 · 1/2/3 三色画笔 · Shift 直线尺 · 右键/E 擦除 · F 倍速 · H 提示 · Space 发射',
    activeTextures: ['ui_icons_core.png', 'ui_icons_craft.png'],
    bg: '#BFE3FF',
    accent: '#F472B6',
    cardBg: '#1D1833',
    coverImg: 'cover-orbit.jpg',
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
  <a id="hub-back" href="../../index.html" title="返回全部游戏合集">←</a>
  <script src="../../libs/laya.core.js"></script>
  <script src="../../libs/laya.webgl_2D.js"></script>
  ${game.is3D ? '<script src="../../libs/laya.d3.js"></script>\n  <script src="../../libs/laya.webgl_3D.js"></script>\n  <script src="../../libs/laya.gltf.js"></script>' : ''}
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
      // Cap Retina backing-store DPR (<= 2.0 High, dynamically lowered by OrbitQualityGuard) so 3x mobile displays run locked 60 FPS!
      if (typeof window.__ORBIT_DPR_CAP__ !== 'number') window.__ORBIT_DPR_CAP__ = 2.0;
      try {
        if (Laya.PAL && Laya.PAL.browser && typeof Laya.PAL.browser.getPixelRatio === 'function' && !Laya.PAL.browser.__orbitDprWrapped) {
          var origGetDpr = Laya.PAL.browser.getPixelRatio.bind(Laya.PAL.browser);
          var rawDpr = origGetDpr() || 1;
          Laya.PAL.browser.getPixelRatio = function () {
            var r = origGetDpr() || 1;
            var cap = typeof window.__ORBIT_DPR_CAP__ === 'number' ? window.__ORBIT_DPR_CAP__ : 2.0;
            return Math.max(1, Math.min(r, cap));
          };
          Laya.PAL.browser.__orbitDprWrapped = true;
          if (rawDpr > window.__ORBIT_DPR_CAP__ && Laya.stage && Laya.Browser) {
            Laya.stage.setScreenSize(Laya.Browser.width, Laya.Browser.height);
          }
        }
      } catch (_) {}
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

export async function buildSandbox3() {
  const layaLibsDir = resolveLayaLibsDir(REQUIRED_LIBS);
  fs.mkdirSync(path.join(DIST, 'libs'), { recursive: true });
  for (const lib of REQUIRED_LIBS) {
    const dst = path.join(DIST, 'libs', lib);
    if (!fs.existsSync(dst)) {
      fs.copyFileSync(path.join(layaLibsDir, lib), dst);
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
          if (sub === 'textures' && Array.isArray(game.activeTextures) && !game.activeTextures.includes(f)) {
            continue;
          }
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
  <title>横屏精品游戏合集 — 5 款 2D/3D 实机可玩 (LayaAir 3.4)</title>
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
        <h1>横屏精品游戏合集 · 5 款 2D &amp; 3D 实机可玩 (LayaAir 3.4)</h1>
        <p class="sub">含 3 款真 3D 精品（星穹魔塔 / 暗夜街区双枪 / 灰盒钩索 FPS）+ 2 款 2D 精品（深夜拍蚊子 / 彩虹引力画线）</p>
      </div>
      <div class="links">
        <a class="link-btn" href="../index.html">← 返回全部合集总览</a>
        <a class="link-btn" href="../wechat/index.html">📱 果冻分裂跑道 2048</a>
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
  console.log('[build-sandbox-3] Built dist/sandbox/index.html 4-in-1 Horizontal Showcase Hub!');
  return { games: SANDBOX_GAMES, sizes };
}

if (isMainModule(import.meta.url)) {
  await buildSandbox3();
}
