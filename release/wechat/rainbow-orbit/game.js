// WeChat Mini-Game Bootstrap for 《彩虹引力画线 / Rainbow Orbit Draw》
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
    if (wx.onShareAppMessage) {
      wx.onShareAppMessage(function () {
        return {
          title: '一笔画条彩虹路，带呆萌小云团滚回家！单指秒上手，越玩越上头！',
        };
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
