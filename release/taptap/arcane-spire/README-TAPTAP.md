# 星穹魔塔 — Arcane Spire Idle Defense — TapTap Android Release Package

## 1. Initialize & Sync Android Native Project
```bash
cd release/taptap/arcane-spire
npm install
npm run cap:add
cp android-overlay/AndroidManifest.xml android/app/src/main/AndroidManifest.xml
mkdir -p android/app/src/main/java/com/flagship/taptap
cp android-overlay/TapSdkPlugin.java android/app/src/main/java/com/flagship/taptap/TapSdkPlugin.java
npm run cap:sync
```

## 2. Wire TapSDK v4 & Build APK / AAB
1. Append `android-overlay/taptap-deps.gradle` to `android/app/build.gradle` and set your TapTap `clientId` & `clientToken`.
2. Build signed APK / AAB:
```bash
npm run android:release
```
