// WeChat Mini-Game Bootstrap for 《画条路》 (AppID: wxcdfba40d60505d2a)
require('./weapp-adapter.js');
require('./libs/laya.core.js');
require('./libs/laya.webgl_2D.js');
require('./libs/laya.adapter-weixin.js');
require('./bundle.js');

if (typeof wx !== 'undefined') {
  try {
    if (wx.showShareMenu) {
      wx.showShareMenu({ withShareTicket: true, menus: ['shareAppMessage', 'shareTimeline'] });
    }
    var buildSharePayload = function (forTimeline) {
      var ctx = globalThis.__ORBIT_SHARE_CONTEXT__ || {};
      var mode = ctx.mode || 'endless';
      var stage = Number(ctx.stage) || 1;
      var title = '《画条路》一笔画线解谜！单指画线物理闯关，子弹时间随时救场超解压！';
      if (ctx.won && mode === 'endless' && stage >= 10) {
        title = '我在《画条路》一笔画线冲过第' + stage + '关！第10关后真烧脑，来试试你能画到哪关？';
      } else if (mode === 'endless' && stage >= 10) {
        title = '卡在《画条路》第' + stage + '关物理画线了！求大佬帮我一笔画条路过去！';
      } else if (ctx.isPlayground) {
        title = '弹球+反重力+星际大炮！《画条路》游乐场第' + stage + '关太解压了，快来玩！';
      } else if (mode === 'daily') {
        title = '今天的《画条路》每日神图太有意思了，一笔画线闯关来比比谁用墨更省！';
      } else if (ctx.won && Number(ctx.stars) >= 3) {
        title = '三星通关《画条路》！一笔画条彩虹路带小云团回家，这物理益智小游戏真上头！';
      }
      return {
        title: title,
        imageUrl: 'assets/share_card.jpg',
        query: 'from=' + (forTimeline ? 'timeline' : 'card') + '&mode=' + mode + '&stage=' + stage,
      };
    };
    if (wx.onShareAppMessage) {
      wx.onShareAppMessage(function () {
        return buildSharePayload(false);
      });
    }
    if (wx.onShareTimeline) {
      wx.onShareTimeline(function () {
        return buildSharePayload(true);
      });
    }
  } catch (_) {}
}

var info = { windowWidth: 1280, windowHeight: 720 };
try {
  if (typeof wx !== 'undefined') {
    if (wx.getWindowInfo) info = wx.getWindowInfo();
    else if (wx.getSystemInfoSync) info = wx.getSystemInfoSync();
  }
} catch (_) {}

try {
  if (typeof wx !== 'undefined' && typeof wx.setPreferredFramesPerSecond === 'function') {
    wx.setPreferredFramesPerSecond(60);
  }
} catch (_) {}

// Always render at 100% NATIVE physical Retina DPR (3x/4x) + WebGL2 MSAA so mobile screens never suffer lossy upscaling!
Laya.Config.useRetinalCanvas = true;
Laya.Config.isAntialias = true;
Laya.Config.useWebGL2 = true;
if (Laya.TextRenderConfig) {
  Laya.TextRenderConfig.maxFontScale = 4;
  Laya.TextRenderConfig.scaleFontWithCtx = true;
}

Laya.init({
  designWidth: info.windowWidth || 1280,
  designHeight: info.windowHeight || 720,
  scaleMode: Laya.Stage.SCALE_FULL,
  alignH: Laya.Stage.ALIGN_CENTER,
  alignV: Laya.Stage.ALIGN_MIDDLE,
  screenMode: Laya.Stage.SCREEN_HORIZONTAL,
  backgroundColor: '#BFE3FF',
}).then(function () {
  // Ensure crisp native Retina canvas + text atlas density on 2x/3x/4x mobile screens (fix weapp-adapter missing devicePixelRatio)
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
  if (typeof globalThis.__BOOT_LAYA_GAME__ === 'function') {
    globalThis.__BOOT_LAYA_GAME__();
  }
}).catch(function (err) {
  console.error('[RainbowOrbit] WeChat boot error:', err);
});
