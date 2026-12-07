/**
 * TapTap Android Mobile + Bluetooth Controller JS Bridge (`window.__TAPTAP_SDK__`).
 * Matches ITapTapNativeApi in packages/framework/mvp/Stage6Commercial.ts 1:1.
 * Routes calls to Capacitor 6 native TapSdkPlugin -> Android @JavascriptInterface -> Web fallback.
 */
(function () {
  'use strict';
  var cfg = window.__TAPTAP_CONFIG__ || {
    clientId: 'TAPTAP_DEMO_CLIENT_ID',
    slug: 'shooter-3d',
    defaultName: 'TAPTAP_OP',
  };

  function getCapPlugin() {
    return window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.TapSdk
      ? window.Capacitor.Plugins.TapSdk
      : null;
  }

  function getAndroidBridge() {
    return window.AndroidTapBridge || null;
  }

  function cloudKey(k) {
    return 'taptap_cloud_' + cfg.slug + '_' + k;
  }

  function lockLandscapeSafe() {
    try {
      var cap = getCapPlugin();
      if (cap && typeof cap.lockLandscape === 'function') cap.lockLandscape();
      if (window.screen && window.screen.orientation && typeof window.screen.orientation.lock === 'function') {
        window.screen.orientation.lock('landscape').catch(function () {});
      }
    } catch (_) {}
  }

  var api = {
    getClientId: function () {
      return String(cfg.clientId || '');
    },
    getPlayerName: function () {
      try {
        var ab = getAndroidBridge();
        if (ab && typeof ab.getPlayerName === 'function') return ab.getPlayerName() || cfg.defaultName;
      } catch (_) {}
      return cfg.defaultName || 'TAPTAP_OP';
    },
    isLoggedIn: function () {
      try {
        var ab = getAndroidBridge();
        if (ab && typeof ab.isLoggedIn === 'function') return Boolean(ab.isLoggedIn());
      } catch (_) {}
      return true;
    },
    isAntiAddictionVerified: function () {
      try {
        var ab = getAndroidBridge();
        if (ab && typeof ab.isAntiAddictionVerified === 'function') return Boolean(ab.isAntiAddictionVerified());
      } catch (_) {}
      return true;
    },
    isGamepadConnected: function () {
      try {
        var pads = navigator.getGamepads ? navigator.getGamepads() : [];
        for (var i = 0; i < pads.length; i++) {
          if (pads[i] && pads[i].connected) return true;
        }
      } catch (_) {}
      return false;
    },
    cloudSave: function (key, payloadJson) {
      var str = String(payloadJson || '');
      try {
        localStorage.setItem(cloudKey(key), str);
      } catch (_) {}
      try {
        var cap = getCapPlugin();
        if (cap && typeof cap.cloudSave === 'function') cap.cloudSave({ key: key, payload: str });
        var ab = getAndroidBridge();
        if (ab && typeof ab.cloudSave === 'function') return Boolean(ab.cloudSave(key, str));
      } catch (_) {}
      return true;
    },
    cloudLoad: function (key) {
      try {
        var ab = getAndroidBridge();
        if (ab && typeof ab.cloudLoad === 'function') {
          var v = ab.cloudLoad(key);
          if (v) return String(v);
        }
      } catch (_) {}
      try {
        return localStorage.getItem(cloudKey(key));
      } catch (_) {
        return null;
      }
    },
    unlockAchievement: function (achId) {
      try {
        var cap = getCapPlugin();
        if (cap && typeof cap.unlockAchievement === 'function') cap.unlockAchievement({ id: String(achId) });
        var ab = getAndroidBridge();
        if (ab && typeof ab.unlockAchievement === 'function') return Boolean(ab.unlockAchievement(String(achId)));
      } catch (_) {}
      return true;
    },
    submitLeaderboard: function (boardId, score) {
      try {
        var cap = getCapPlugin();
        if (cap && typeof cap.submitLeaderboard === 'function') {
          cap.submitLeaderboard({ boardId: String(boardId), score: Number(score) });
        }
        var ab = getAndroidBridge();
        if (ab && typeof ab.submitLeaderboard === 'function') {
          return Boolean(ab.submitLeaderboard(String(boardId), Number(score)));
        }
      } catch (_) {}
      return true;
    },
    vibrate: function (durationMs, intensity) {
      var ms = Math.max(10, Math.min(300, Number(durationMs) || 35));
      try {
        var cap = getCapPlugin();
        if (cap && typeof cap.vibrate === 'function') {
          cap.vibrate({ durationMs: ms, intensity: Number(intensity || 0.7) });
          return;
        }
        if (navigator.vibrate) navigator.vibrate(ms);
      } catch (_) {}
    },
    lockLandscape: lockLandscapeSafe,
    showPrivacyCompliance: function () {
      try {
        var cap = getCapPlugin();
        if (cap && typeof cap.showPrivacyCompliance === 'function') cap.showPrivacyCompliance();
      } catch (_) {}
    },
  };

  window.__TAPTAP_SDK__ = api;
  window.addEventListener('load', lockLandscapeSafe);
  document.addEventListener('gesturestart', function (e) {
    e.preventDefault();
  });
})();
