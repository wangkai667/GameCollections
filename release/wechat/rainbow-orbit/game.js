// WeChat Mini-Game Bootstrap for 《画个路》 (AppID: wxcdfba40d60505d2a)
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
      var title = '《画个路》一笔画线解谜！单指画线物理闯关，子弹时间随时救场超解压！';
      if (ctx.won && mode === 'endless' && stage >= 10) {
        title = '我在《画个路》一笔画线冲过第' + stage + '关！第10关后真烧脑，来试试你能画到哪关？';
      } else if (mode === 'endless' && stage >= 10) {
        title = '卡在《画个路》第' + stage + '关物理画线了！求大佬帮我一笔画条路过去！';
      } else if (ctx.isPlayground) {
        title = '弹球+反重力+星际大炮！《画个路》游乐场第' + stage + '关太解压了，快来玩！';
      } else if (mode === 'daily') {
        title = '今天的《画个路》每日神图太有意思了，一笔画线闯关来比比谁用墨更省！';
      } else if (ctx.won && Number(ctx.stars) >= 3) {
        title = '三星通关《画个路》！一笔画条彩虹路带小云团回家，这物理益智小游戏真上头！';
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

Laya.Config.useRetinalCanvas = true;
Laya.Config.isAntialias = true;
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
  // Cap Retina backing-store DPR (<= 2.0 High, dynamically lowered on Medium/Low) so 3x phones run locked 60 FPS!
  try {
    var g = typeof globalThis !== 'undefined' ? globalThis : window;
    if (typeof g.__ORBIT_DPR_CAP__ !== 'number') g.__ORBIT_DPR_CAP__ = 2.0;
    if (Laya.PAL && Laya.PAL.browser && typeof Laya.PAL.browser.getPixelRatio === 'function' && !Laya.PAL.browser.__orbitDprWrapped) {
      var origGetDpr = Laya.PAL.browser.getPixelRatio.bind(Laya.PAL.browser);
      var rawDpr = origGetDpr() || 1;
      Laya.PAL.browser.getPixelRatio = function () {
        var r = origGetDpr() || 1;
        var cap = typeof g.__ORBIT_DPR_CAP__ === 'number' ? g.__ORBIT_DPR_CAP__ : 2.0;
        return Math.max(1, Math.min(r, cap));
      };
      Laya.PAL.browser.__orbitDprWrapped = true;
      if (rawDpr > g.__ORBIT_DPR_CAP__ && Laya.stage && Laya.Browser) {
        Laya.stage.setScreenSize(Laya.Browser.width, Laya.Browser.height);
      }
    }
  } catch (_) {}
  if (Laya.TextRenderConfig && Laya.TextRenderConfig.fontScale < 2) {
    Laya.TextRenderConfig.scaleFontWithCtx = false;
    Laya.TextRenderConfig.fontScale = 2;
  }
  if (typeof globalThis.__BOOT_LAYA_GAME__ === 'function') {
    globalThis.__BOOT_LAYA_GAME__();
  }
}).catch(function (err) {
  console.error('[RainbowOrbit] WeChat boot error:', err);
});
