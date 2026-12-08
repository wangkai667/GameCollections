// WeChat & Douyin 9:16 Portrait 3D Mini-Game Bootstrap for 《星穹魔塔 Arcane Spire》
if (typeof wx === 'undefined' && typeof tt !== 'undefined') { globalThis.wx = tt; }
globalThis.__WX_AD_UNITS__ = {"revive":"PLACEHOLDER_REVIVE","double_reward":"PLACEHOLDER_DOUBLE","boon_reroll":"PLACEHOLDER_REROLL","rune_pull":"PLACEHOLDER_RUNE","offline_double":"PLACEHOLDER_OFFLINE","lab_speedup":"PLACEHOLDER_LAB","free_souls":"PLACEHOLDER_SUPPLY","speed_boost":"PLACEHOLDER_SPEED","gold_rush":"PLACEHOLDER_GOLD"};
// Point subpackage paths before boot; subpackages will hot-load asynchronously right after boot!
globalThis.__MT_ASSET_BASE_MODELS__ = '';
globalThis.__MT_ASSET_BASE_AUDIO__ = '';

require('./weapp-adapter.js');
require('./libs/laya.core.js');
require('./libs/laya.webgl_2D.js');
require('./libs/laya.d3.js');
require('./libs/laya.webgl_3D.js');
require('./libs/laya.gltf.js');
require('./libs/laya.adapter-weixin.js');
require('./bundle.js');

var rt = typeof wx !== 'undefined' ? wx : (typeof tt !== 'undefined' ? tt : null);

if (rt) {
  try {
    if (rt.showShareMenu) {
      rt.showShareMenu({ withShareTicket: true, menus: ['shareAppMessage', 'shareTimeline'] });
    }
    var buildSharePayload = function (forTimeline) {
      var ctx = globalThis.__SPIRE_SHARE_CONTEXT__ || {};
      var world = ctx.worldName || '翡翠林地';
      var wave = Number(ctx.wave) || 1;
      var evo = Number(ctx.evolutions) || 0;
      var title = '《星穹魔塔》3D单手竖屏肉鸽塔防！超武觉醒+割草流星雨，零氪纯福利超解压！';
      if (ctx.mode === 'boss_rush' && ctx.victory) {
        title = '我在《星穹魔塔》首领车轮战连斩四王！你敢来挑战吗？';
      } else if (wave >= 15) {
        title = '我在《星穹魔塔》' + world + '硬抗到第' + wave + '波' + (evo > 0 ? '（觉醒' + evo + '把超武）' : '') + '，快来比比谁的BD更炸！';
      } else if (wave >= 5) {
        title = '刚在《星穹魔塔》斩杀第' + wave + '波世界首领！单手竖屏真3D塔防太上头了！';
      }
      return {
        title: title,
        imageUrl: 'assets/share_card.jpg',
        query: 'from=' + (forTimeline ? 'timeline' : 'card') + '&wave=' + wave + '&mode=' + (ctx.mode || 'campaign'),
      };
    };
    if (rt.onShareAppMessage) {
      rt.onShareAppMessage(function () { return buildSharePayload(false); });
    }
    if (rt.onShareTimeline) {
      rt.onShareTimeline(function () { return buildSharePayload(true); });
    }
    if (typeof rt.setPreferredFramesPerSecond === 'function') {
      rt.setPreferredFramesPerSecond(60);
    }
  } catch (_) {}
}

var info = { windowWidth: 390, windowHeight: 844, pixelRatio: 2 };
try {
  if (rt) {
    if (rt.getWindowInfo) info = rt.getWindowInfo();
    else if (rt.getSystemInfoSync) info = rt.getSystemInfoSync();
  }
} catch (_) {}

Laya.Config.useRetinalCanvas = true;
Laya.Config.isAntialias = true;
Laya.Config.useWebGL2 = true;
if (Laya.TextRenderConfig) {
  Laya.TextRenderConfig.maxFontScale = 4;
  Laya.TextRenderConfig.scaleFontWithCtx = true;
}

Laya.init({
  designWidth: info.windowWidth || 390,
  designHeight: info.windowHeight || 844,
  scaleMode: Laya.Stage.SCALE_FULL,
  alignH: Laya.Stage.ALIGN_CENTER,
  alignV: Laya.Stage.ALIGN_MIDDLE,
  screenMode: Laya.Stage.SCREEN_VERTICAL,
  backgroundColor: '#0E1525',
}).then(function () {
  try {
    var nativeDpr = (info && info.pixelRatio) || (Laya.Browser && Laya.Browser.pixelRatio) || 2;
    if (typeof window !== 'undefined' && (!window.devicePixelRatio || window.devicePixelRatio < nativeDpr)) {
      window.devicePixelRatio = nativeDpr;
    }
    if (Laya.PAL && Laya.PAL.browser && Laya.PAL.browser._pixelRatio && Laya.PAL.browser._pixelRatio < nativeDpr) {
      Laya.PAL.browser._pixelRatio = nativeDpr;
      if (Laya.stage && Laya.Browser) {
        Laya.stage.setScreenSize(Laya.Browser.width, Laya.Browser.height);
      }
    }
    var targetFontScale = Math.min(4, Math.max(2, Math.ceil(nativeDpr)));
    if (Laya.TextRenderConfig && Laya.TextRenderConfig.fontScale < targetFontScale) {
      Laya.TextRenderConfig.scaleFontWithCtx = false;
      Laya.TextRenderConfig.fontScale = targetFontScale;
    }
  } catch (_) {}

  // Boot game immediately with procedural fallback geometry (< 1.5s first frame!)
  if (typeof globalThis.__BOOT_LAYA_GAME__ === 'function') {
    globalThis.__BOOT_LAYA_GAME__();
  }

  // Load 3D GLB Models & Audio Subpackages asynchronously in background
  var loadSub = function (name) {
    if (rt && typeof rt.loadSubpackage === 'function') {
      rt.loadSubpackage({
        name: name,
        success: function () {
          if (name === 'models') globalThis.__MT_ASSET_BASE_MODELS__ = 'subpackages/models';
          if (name === 'audio') globalThis.__MT_ASSET_BASE_AUDIO__ = 'subpackages/audio';
          if (typeof globalThis.__MT_ON_SUBPACKAGE_READY__ === 'function') {
            globalThis.__MT_ON_SUBPACKAGE_READY__(name);
          }
        },
        fail: function (err) {
          console.warn('[ArcaneSpire] Subpackage load warning (' + name + '):', err);
        },
      });
    } else {
      // DevTools simulator fallback without subpackage isolation
      if (name === 'models') globalThis.__MT_ASSET_BASE_MODELS__ = 'subpackages/models';
      if (name === 'audio') globalThis.__MT_ASSET_BASE_AUDIO__ = 'subpackages/audio';
      if (typeof globalThis.__MT_ON_SUBPACKAGE_READY__ === 'function') {
        globalThis.__MT_ON_SUBPACKAGE_READY__(name);
      }
    }
  };
  loadSub('models');
  loadSub('audio');
}).catch(function (err) {
  console.error('[ArcaneSpire] MiniGame boot error:', err);
});
