#!/usr/bin/env node
/**
 * TapTap Android Mobile + Bluetooth Controller Packaging Pipeline (`npm run package:taptap`).
 *
 * Exports ready-to-compile Capacitor 6 Android + TapSDK v4 release projects for both 3D shooters:
 *   - release/taptap/arena-grapple-3d/  (《灰盒钩索 FPS / Arena Grapple 3D》)
 *   - release/taptap/midnight-rescue/   (《暗夜街区双枪 / Midnight Rescue》)
 *
 * Each output includes:
 *   - Self-contained standalone mobile WebGL bundle (`www/index.html`, `www/taptap-bridge.js`, `www/bundle.js`, `www/libs/`, `www/assets/`)
 *   - `capacitor.config.json` & `package.json` (`@capacitor/android` + APK/AAB release scripts)
 *   - `android-overlay/AndroidManifest.xml` (sensorLandscape + Gamepad + Touchscreen + Immersive flags)
 *   - `android-overlay/TapSdkPlugin.java` & `android-overlay/taptap-deps.gradle` (TapSDK v4 Maven hooks)
 *   - `taptap_store_meta.json` (TapTap 开发者后台成就表、双操作适配声明与防沉迷配置)
 */

import fs from 'node:fs';
import path from 'node:path';
import { ROOT, isMainModule } from './env.mjs';
import { buildSandbox3 } from './build-sandbox-3.mjs';

const DIST_SANDBOX = path.join(ROOT, 'dist', 'sandbox');
const DIST_LIBS = path.join(ROOT, 'dist', 'libs');
const TAPTAP_TPL = path.join(ROOT, 'packaging', 'taptap');
const RELEASE_TAPTAP = path.join(ROOT, 'release', 'taptap');

const TAPTAP_TARGETS = [
  {
    srcId: 'sb-mage-tower',
    slug: 'arcane-spire',
    orientation: 'portrait',
    appId: 'com.flagship.arcanespire.taptap',
    clientId: process.env.TAPTAP_CLIENT_ID_MAGE || 'TAPTAP_CLIENT_ARCANESPIRE_PLACEHOLDER',
    appName: '星穹魔塔',
    title: '星穹魔塔 — Arcane Spire Idle Defense',
    bg: '#0E1525',
    accent: '#D4AF6A',
    defaultPlayer: 'TAPTAP_MAGE',
    pureIaa: true,
    cadpaAgeRating: '8+',
    controls: ['single_hand_portrait_touch', 'landscape_tablet_touch'],
    achievements: [
      'first_wave_5',
      'boss_slayer_1',
      'boss_slayer_10',
      'boss_slayer_50',
      'world_2_unlock',
      'world_3_unlock',
      'world_4_unlock',
      'skill_tree_5',
      'skill_tree_20',
      'workshop_20',
      'rune_collector_5',
      'rune_collector_12',
      'evolution_first',
      'daily_challenger',
      'boss_rush_clear',
      'wave_25_survivor',
    ],
  },
  {
    srcId: 'sb-arena-fps',
    slug: 'arena-grapple-3d',
    appId: 'com.flagship.arenagrapple3d.taptap',
    clientId: process.env.TAPTAP_CLIENT_ID_AFPS || 'TAPTAP_CLIENT_AFPS_PLACEHOLDER',
    appName: '灰盒钩索FPS',
    title: '灰盒钩索 FPS — Arena Grapple 3D',
    bg: '#09142B',
    accent: '#38BDF8',
    defaultPlayer: 'TAPTAP_ACE',
    achievements: ['first_blood', 'aerial_ace', 'parry_master', 'synergy_awakened', 'tower_climber', 'tower_legend', 'daily_runner', 'titan_slayer'],
  },
  {
    srcId: 'sb-zombie-rescue',
    slug: 'midnight-rescue',
    appId: 'com.flagship.midnightrescue.taptap',
    clientId: process.env.TAPTAP_CLIENT_ID_ZR || 'TAPTAP_CLIENT_ZR_PLACEHOLDER',
    appName: '暗夜街区双枪',
    title: '暗夜街区双枪 — Midnight Rescue',
    bg: '#140F2D',
    accent: '#C084FC',
    defaultPlayer: 'TAPTAP_OPS',
    achievements: ['first_extract', 'zero_collateral', 'vip_hunter', 'juggernaut_down', 'evo_master', 'contract_daredevil', 'hive_breaker', 'endless_survivor'],
  },
  {
    srcId: 'sb-rainbow-orbit',
    slug: 'rainbow-orbit',
    is2D: true,
    appId: 'com.flagship.rainboworbit.taptap',
    clientId: process.env.TAPTAP_CLIENT_ID_ORBIT || 'TAPTAP_CLIENT_ORBIT_PLACEHOLDER',
    appName: '彩虹引力画线',
    title: '彩虹引力画线 — Rainbow Orbit Draw',
    bg: '#BFE3FF',
    accent: '#F472B6',
    defaultPlayer: 'STAR_CLOUD',
    controls: ['single_finger_draw_touch', 'stylus_pen', 'bluetooth_xbox_ps_controller'],
    achievements: [
      'first_flight',
      'perfect_three',
      'par_artist',
      'graze_master',
      'portal_hopper',
      'cloud_acrobat',
      'zero_ink_zen',
      'speed_comet',
      'chapter_one',
      'endless_10',
      'endless_25',
      'daily_hero',
    ],
  },
];

function copyDirRecursive(src, dst) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) copyDirRecursive(s, d);
    else fs.copyFileSync(s, d);
  }
}

function makeStandaloneTapTapHtml(target) {
  const isPortrait = target.orientation === 'portrait';
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0,maximum-scale=1.0,user-scalable=no,viewport-fit=cover" />
  <meta name="mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <title>${target.title}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; -webkit-tap-highlight-color: transparent; }
    html, body {
      width: 100%; height: 100%; overflow: hidden;
      background: ${target.bg};
      font-family: system-ui, -apple-system, 'PingFang SC', 'Noto Sans SC', sans-serif;
      touch-action: none; user-select: none; overscroll-behavior: none;
      padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);
    }
  </style>
  <script>
    window.__TAPTAP_CONFIG__ = ${JSON.stringify({
      clientId: target.clientId,
      slug: target.slug,
      defaultName: target.defaultPlayer,
      orientation: isPortrait ? 'portrait' : 'landscape',
      pureIaa: Boolean(target.pureIaa),
    })};
  </script>
  <script src="./taptap-bridge.js"></script>
</head>
<body>
  <script src="./libs/laya.core.js"></script>
  <script src="./libs/laya.webgl_2D.js"></script>
  ${target.is2D ? '' : '<script src="./libs/laya.d3.js"></script>\n  <script src="./libs/laya.webgl_3D.js"></script>\n  <script src="./libs/laya.gltf.js"></script>'}
  <script src="./bundle.js"></script>
  <script>
    Laya.Config.useRetinalCanvas = true;
    Laya.Config.isAntialias = true;
    Laya.Config.useWebGL2 = true;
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
      screenMode: ${isPortrait ? 'Laya.Stage.SCREEN_VERTICAL' : 'Laya.Stage.SCREEN_HORIZONTAL'},
      backgroundColor: '${target.bg}'
    }).then(function () {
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
      console.error('LayaAir TapTap boot error:', err);
    });
  </script>
</body>
</html>
`;
}

function makeAndroidManifest(target) {
  const isPortrait = target.orientation === 'portrait';
  return `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="${target.appId}">
    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
    <uses-permission android:name="android.permission.VIBRATE" />

    <!-- ${isPortrait ? 'Single-Hand Portrait Touchscreen + Tablet Support for TapTap Pure IAA Release' : 'Dual Touchscreen + Bluetooth/USB Gamepad Controller Support for TapTap Mobile & Handhelds'} -->
    <uses-feature android:name="android.hardware.touchscreen" android:required="false" />
    <uses-feature android:name="android.hardware.gamepad" android:required="false" />
    <uses-feature android:glEsVersion="0x00030000" android:required="true" />

    <application
        android:allowBackup="true"
        android:hardwareAccelerated="true"
        android:label="${target.appName}"
        android:supportsRtl="true"
        android:theme="@style/AppTheme.NoActionBarLaunch">
        <activity
            android:name=".MainActivity"
            android:configChanges="orientation|keyboardHidden|keyboard|screenSize|locale|smallestScreenSize|screenLayout|uiMode"
            android:exported="true"
            android:launchMode="singleTask"
            android:resizeableActivity="${isPortrait ? 'false' : 'true'}"
            android:screenOrientation="${isPortrait ? 'portrait' : 'sensorLandscape'}">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>
`;
}

function makeTapSdkGradleSnippet() {
  return `// Add inside android/app/build.gradle dependencies {} for TapSDK v4 + TapADN Pure IAA release signing:
// IMPORTANT: Keep all SDK initialization deferred until TapSdkPlugin.initAfterPrivacyConsent() is called!
dependencies {
    implementation 'com.taptap.sdk:tap-core:4.5.0'
    implementation 'com.taptap.sdk:tap-login:4.5.0'
    implementation 'com.taptap.sdk:tap-achievement:4.5.0'
    implementation 'com.taptap.sdk:tap-compliance:4.5.0'
    // Pure IAA Rewarded Video Ad SDK (TapADN / TopOn — uncomment & configure MediaID/AdUnitIDs):
    // implementation 'com.taptap.sdk:tap-adn:3.16.0'
}
`;
}

export async function packageTapTap() {
  await buildSandbox3();
  fs.rmSync(RELEASE_TAPTAP, { recursive: true, force: true });
  fs.mkdirSync(RELEASE_TAPTAP, { recursive: true });

  const outputs = [];
  for (const t of TAPTAP_TARGETS) {
    const outRoot = path.join(RELEASE_TAPTAP, t.slug);
    const wwwDir = path.join(outRoot, 'www');
    const overlayDir = path.join(outRoot, 'android-overlay');
    fs.mkdirSync(wwwDir, { recursive: true });
    fs.mkdirSync(overlayDir, { recursive: true });

    // 1. Copy standalone mobile bundle, LayaAir engine libs (2D-only for 2D titles!), assets & TapTap JS Bridge
    const srcGameDir = path.join(DIST_SANDBOX, t.srcId);
    fs.copyFileSync(path.join(srcGameDir, 'bundle.js'), path.join(wwwDir, 'bundle.js'));
    fs.copyFileSync(path.join(TAPTAP_TPL, 'taptap-bridge.js'), path.join(wwwDir, 'taptap-bridge.js'));
    if (t.is2D) {
      const libsDst = path.join(wwwDir, 'libs');
      fs.mkdirSync(libsDst, { recursive: true });
      for (const lib of ['laya.core.js', 'laya.webgl_2D.js']) {
        fs.copyFileSync(path.join(DIST_LIBS, lib), path.join(libsDst, lib));
      }
    } else {
      copyDirRecursive(DIST_LIBS, path.join(wwwDir, 'libs'));
    }
    copyDirRecursive(path.join(srcGameDir, 'assets'), path.join(wwwDir, 'assets'));
    fs.writeFileSync(path.join(wwwDir, 'index.html'), makeStandaloneTapTapHtml(t), 'utf8');

    // 2. Capacitor 6 Config & Android Native Overlay (Manifest + TapSdkPlugin.java + TapSDK v4 Gradle)
    const capConfig = {
      appId: t.appId,
      appName: t.appName,
      webDir: 'www',
      bundledWebRuntime: false,
      android: {
        allowMixedContent: false,
        backgroundColor: t.bg,
        captureInput: true,
        webContentsDebuggingEnabled: false,
      },
      plugins: {
        TapSdk: {
          clientId: t.clientId,
          orientation: t.orientation || 'landscape',
          landscapeLocked: t.orientation !== 'portrait',
          delayInitUntilPrivacyConsent: true,
          complianceEnabled: true,
        },
      },
    };
    fs.writeFileSync(path.join(outRoot, 'capacitor.config.json'), JSON.stringify(capConfig, null, 2), 'utf8');
    fs.writeFileSync(path.join(overlayDir, 'AndroidManifest.xml'), makeAndroidManifest(t), 'utf8');
    fs.copyFileSync(path.join(TAPTAP_TPL, 'TapSdkPlugin.java'), path.join(overlayDir, 'TapSdkPlugin.java'));
    fs.writeFileSync(path.join(overlayDir, 'taptap-deps.gradle'), makeTapSdkGradleSnippet(), 'utf8');

    // 3. TapTap Store Console Metadata Manifest
    const storeMeta = {
      platform: 'TapTap Android',
      packageName: t.appId,
      appName: t.appName,
      orientation: t.orientation === 'portrait' ? 'portrait' : 'sensorLandscape',
      controls: t.controls || ['dual_virtual_stick_touch', 'bluetooth_xbox_ps_controller'],
      monetizationModel: t.pureIaa ? 'Pure IAA (Voluntary Rewarded Video Only, Zero IAP)' : 'Standard',
      noLicenseFastLaunchEligible: Boolean(t.pureIaa),
      cadpaAgeRating: t.cadpaAgeRating || '12+',
      privacyConsentGate: Boolean(t.pureIaa),
      gachaDropRateDisclosure: Boolean(t.pureIaa),
      minSdkVersion: 24,
      targetSdkVersion: 34,
      openglEsVersion: '3.0',
      tapSdkModules: t.pureIaa
        ? ['TapLogin', 'TapAchievement', 'TapCompliance', 'TapCloudSave', 'TapADN_RewardedVideo']
        : ['TapLogin', 'TapAchievement', 'TapCompliance', 'TapCloudSave'],
      achievements: t.achievements,
      antiAddictionCompliance: true,
      bilingualSupport: ['zh-CN', 'en-US'],
    };
    fs.writeFileSync(path.join(outRoot, 'taptap_store_meta.json'), JSON.stringify(storeMeta, null, 2), 'utf8');

    // 4. Capacitor Android package.json & README
    const pkg = {
      name: `${t.slug}-taptap`,
      version: '1.0.0',
      private: true,
      description: `${t.title} — TapTap Android Capacitor Release`,
      scripts: {
        'cap:add': 'cap add android',
        'cap:sync': 'cap sync android',
        'android:debug': 'cd android && ./gradlew assembleDebug',
        'android:release': 'cd android && ./gradlew bundleRelease assembleRelease',
      },
      dependencies: {
        '@capacitor/android': '^6.2.0',
        '@capacitor/core': '^6.2.0',
      },
      devDependencies: {
        '@capacitor/cli': '^6.2.0',
      },
    };
    fs.writeFileSync(path.join(outRoot, 'package.json'), JSON.stringify(pkg, null, 2), 'utf8');

    const readme = `# ${t.title} — TapTap Android Release Package

## 1. Initialize & Sync Android Native Project
\`\`\`bash
cd release/taptap/${t.slug}
npm install
npm run cap:add
cp android-overlay/AndroidManifest.xml android/app/src/main/AndroidManifest.xml
mkdir -p android/app/src/main/java/com/flagship/taptap
cp android-overlay/TapSdkPlugin.java android/app/src/main/java/com/flagship/taptap/TapSdkPlugin.java
npm run cap:sync
\`\`\`

## 2. Wire TapSDK v4 & Build APK / AAB
1. Append \`android-overlay/taptap-deps.gradle\` to \`android/app/build.gradle\` and set your TapTap \`clientId\` & \`clientToken\`.
2. Build signed APK / AAB:
\`\`\`bash
npm run android:release
\`\`\`
`;
    fs.writeFileSync(path.join(outRoot, 'README-TAPTAP.md'), readme, 'utf8');
    outputs.push(outRoot);
    console.log(`[package-taptap] Exported ${path.relative(ROOT, outRoot)} (${t.appId}, ${t.achievements.length} achievements)`);
  }
  return outputs;
}

if (isMainModule(import.meta.url)) {
  packageTapTap().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
