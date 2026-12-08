/**
 * TapTap Android Mobile JS Bridge (`window.__TAPTAP_SDK__`).
 * Matches ITapTapNativeApi in packages/framework/mvp/Stage6Commercial.ts 1:1.
 * Routes calls to Capacitor 6 native TapSdkPlugin -> Android @JavascriptInterface -> Web fallback.
 *
 * Commercial Privacy Compliance (中国《个人信息保护法》 / TapTap 审核规范):
 * - Third-party TapSDK / TapADN initialization is strictly deferred until the user clicks
 *   "同意并继续" inside the in-game privacy consent dialog (`initAfterPrivacyConsent()`).
 */
(function () {
  'use strict';
  var cfg = window.__TAPTAP_CONFIG__ || {
    clientId: 'TAPTAP_DEMO_CLIENT_ID',
    slug: 'shooter-3d',
    defaultName: 'TAPTAP_OP',
    orientation: 'landscape',
  };

  var _consentGranted = false;
  var _cloudCache = {};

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

  function preferredOrientation() {
    return cfg.orientation === 'portrait' ? 'portrait' : 'landscape';
  }

  function lockOrientationSafe(mode) {
    var target = mode === 'portrait' ? 'portrait' : 'landscape';
    try {
      var cap = getCapPlugin();
      if (cap && typeof cap.lockOrientation === 'function') {
        cap.lockOrientation({ orientation: target });
      } else if (target === 'landscape' && cap && typeof cap.lockLandscape === 'function') {
        cap.lockLandscape();
      }
      if (window.screen && window.screen.orientation && typeof window.screen.orientation.lock === 'function') {
        window.screen.orientation.lock(target).catch(function () {});
      }
    } catch (_) {}
  }

  function hydrateCloudKey(key) {
    try {
      var cap = getCapPlugin();
      if (cap && typeof cap.cloudLoad === 'function') {
        Promise.resolve(cap.cloudLoad({ key: key }))
          .then(function (res) {
            if (res && typeof res.payload === 'string' && res.payload.length > 0) {
              _cloudCache[key] = res.payload;
              try {
                localStorage.setItem(cloudKey(key), res.payload);
              } catch (_) {}
            }
          })
          .catch(function () {});
      }
    } catch (_) {}
  }

  var api = {
    getClientId: function () {
      return String(cfg.clientId || '');
    },
    getPreferredOrientation: preferredOrientation,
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
    initAfterPrivacyConsent: function () {
      if (_consentGranted) return;
      _consentGranted = true;
      try {
        var cap = getCapPlugin();
        if (cap && typeof cap.initAfterPrivacyConsent === 'function') {
          cap.initAfterPrivacyConsent({ clientId: String(cfg.clientId || '') });
        }
        var ab = getAndroidBridge();
        if (ab && typeof ab.initAfterPrivacyConsent === 'function') {
          ab.initAfterPrivacyConsent(String(cfg.clientId || ''));
        }
      } catch (_) {}
      hydrateCloudKey('profile');
    },
    showRewardAd: function (placement) {
      var p = String(placement || 'reward');
      try {
        var cap = getCapPlugin();
        if (cap && typeof cap.showRewardAd === 'function') {
          return Promise.resolve(cap.showRewardAd({ placement: p }))
            .then(function (res) {
              return Boolean(res && res.rewarded);
            })
            .catch(function () {
              return false;
            });
        }
        var ab = getAndroidBridge();
        if (ab && typeof ab.showRewardAd === 'function') {
          return Promise.resolve(Boolean(ab.showRewardAd(p)));
        }
      } catch (_) {
        return Promise.resolve(false);
      }
      // Browser/staging preview fallback when native ad SDK is not attached
      return Promise.resolve(true);
    },
    trackEvent: function (name, payloadJson) {
      if (!_consentGranted) return;
      try {
        var cap = getCapPlugin();
        if (cap && typeof cap.trackEvent === 'function') {
          cap.trackEvent({ name: String(name || ''), payload: String(payloadJson || '{}') });
        }
        var ab = getAndroidBridge();
        if (ab && typeof ab.trackEvent === 'function') {
          ab.trackEvent(String(name || ''), String(payloadJson || '{}'));
        }
      } catch (_) {}
    },
    cloudSave: function (key, payloadJson) {
      var str = String(payloadJson || '');
      _cloudCache[key] = str;
      try {
        localStorage.setItem(cloudKey(key), str);
      } catch (_) {}
      if (!_consentGranted) return true;
      try {
        var cap = getCapPlugin();
        if (cap && typeof cap.cloudSave === 'function') cap.cloudSave({ key: key, payload: str });
        var ab = getAndroidBridge();
        if (ab && typeof ab.cloudSave === 'function') return Boolean(ab.cloudSave(key, str));
      } catch (_) {}
      return true;
    },
    cloudLoad: function (key) {
      if (_cloudCache[key]) return _cloudCache[key];
      try {
        var ab = getAndroidBridge();
        if (ab && typeof ab.cloudLoad === 'function') {
          var v = ab.cloudLoad(key);
          if (v) {
            _cloudCache[key] = String(v);
            return _cloudCache[key];
          }
        }
      } catch (_) {}
      hydrateCloudKey(key);
      try {
        return localStorage.getItem(cloudKey(key));
      } catch (_) {
        return null;
      }
    },
    unlockAchievement: function (achId) {
      if (!_consentGranted) return false;
      try {
        var cap = getCapPlugin();
        if (cap && typeof cap.unlockAchievement === 'function') cap.unlockAchievement({ id: String(achId) });
        var ab = getAndroidBridge();
        if (ab && typeof ab.unlockAchievement === 'function') return Boolean(ab.unlockAchievement(String(achId)));
      } catch (_) {}
      return true;
    },
    submitLeaderboard: function (boardId, score) {
      if (!_consentGranted) return false;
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
    lockOrientation: lockOrientationSafe,
    lockLandscape: function () {
      if (preferredOrientation() === 'portrait') return;
      lockOrientationSafe('landscape');
    },
    showPrivacyCompliance: function () {
      try {
        var cap = getCapPlugin();
        if (cap && typeof cap.showPrivacyCompliance === 'function') cap.showPrivacyCompliance();
      } catch (_) {}
    },
  };

  window.__TAPTAP_SDK__ = api;
  window.addEventListener('load', function () {
    lockOrientationSafe(preferredOrientation());
  });
  document.addEventListener('gesturestart', function (e) {
    e.preventDefault();
  });
})();
