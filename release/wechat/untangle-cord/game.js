// WeChat Mini-Game Portrait Bootstrap for 《解开耳机线》 (AppID: touristappid)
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
      var ctx = globalThis.__UNTANGLE_SHARE_CONTEXT__ || {};
      var title = ctx.title || '🎧 超解压 2.5D 物理软绳《解开耳机线》！插头通电瞬间变多轨神曲！';
      var query = 'from=' + (forTimeline ? 'timeline' : 'card') + (ctx.query ? '&' + ctx.query : '');
      return {
        title: title,
        imageUrl: 'assets/share_card.jpg',
        query: query,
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

var info = { windowWidth: 375, windowHeight: 667, pixelRatio: 2 };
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

// Adaptive DPR cap (<= 2x) applied BEFORE Laya.init so 3x/3.5x phones never allocate an oversized initial GPU framebuffer!
var rawDpr = (info && info.pixelRatio) || (typeof window !== 'undefined' && window.devicePixelRatio) || 2;
var nativeDpr = Math.min(2, Math.max(1, rawDpr));
try {
  if (typeof window !== 'undefined') {
    window.devicePixelRatio = nativeDpr;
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
  designWidth: info.windowWidth || 375,
  designHeight: info.windowHeight || 667,
  scaleMode: Laya.Stage.SCALE_FULL,
  alignH: Laya.Stage.ALIGN_CENTER,
  alignV: Laya.Stage.ALIGN_MIDDLE,
  screenMode: Laya.Stage.SCREEN_VERTICAL,
  backgroundColor: '#0B1221',
}).then(function () {
  try {
    if (Laya.PAL && Laya.PAL.browser && Laya.PAL.browser._pixelRatio) {
      Laya.PAL.browser._pixelRatio = nativeDpr;
      if (Laya.stage && Laya.Browser) {
        Laya.stage.setScreenSize(Laya.Browser.width, Laya.Browser.height);
      }
    }
    var targetFontScale = Math.min(3, Math.max(2, Math.ceil(nativeDpr)));
    if (Laya.TextRenderConfig && Laya.TextRenderConfig.fontScale < targetFontScale) {
      Laya.TextRenderConfig.scaleFontWithCtx = false;
      Laya.TextRenderConfig.fontScale = targetFontScale;
    }
  } catch (_) {}
  if (typeof globalThis.__BOOT_LAYA_GAME__ === 'function') {
    globalThis.__BOOT_LAYA_GAME__();
  }
}).catch(function (err) {
  console.error('[UntangleCord] WeChat boot error:', err);
});
