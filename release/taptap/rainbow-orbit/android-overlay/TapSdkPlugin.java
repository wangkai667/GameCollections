package com.flagship.taptap;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.ActivityInfo;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Capacitor 6 Native Android Plugin bridging LayaAir 3.4 HTML5 runtime to TapSDK v4:
 *   - TapLogin / TapCompliance (防沉迷实名合规)
 *   - TapAchievement (成就解锁上报)
 *   - Cloud Save persistence & Android Hardware Haptic Vibrator
 *   - Sensor-Landscape Immersive Lock (Touchscreen + Bluetooth Controller Dual Play)
 *
 * Wire real TapSDK calls inside the marked SDK hooks once your TapTap ClientID/Token
 * are added to android/app/build.gradle via android-overlay/taptap-deps.gradle.
 */
@CapacitorPlugin(name = "TapSdk")
public class TapSdkPlugin extends Plugin {
    private static final String PREFS_NAME = "taptap_cloud_cache";

    @PluginMethod
    public void lockLandscape(PluginCall call) {
        if (getActivity() != null) {
            getActivity().runOnUiThread(() ->
                getActivity().setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE)
            );
        }
        call.resolve();
    }

    @PluginMethod
    public void cloudSave(PluginCall call) {
        String key = call.getString("key", "profile");
        String payload = call.getString("payload", "{}");
        SharedPreferences prefs = getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit().putString(key, payload).apply();
        // TapSDK Hook: TapTapCloudSave.upload(key, payload)
        JSObject ret = new JSObject();
        ret.put("ok", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void cloudLoad(PluginCall call) {
        String key = call.getString("key", "profile");
        SharedPreferences prefs = getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String payload = prefs.getString(key, null);
        JSObject ret = new JSObject();
        ret.put("payload", payload);
        call.resolve(ret);
    }

    @PluginMethod
    public void unlockAchievement(PluginCall call) {
        String achId = call.getString("id", "");
        // TapSDK Hook: TapTapAchievement.unlock(achId)
        JSObject ret = new JSObject();
        ret.put("ok", !achId.isEmpty());
        call.resolve(ret);
    }

    @PluginMethod
    public void submitLeaderboard(PluginCall call) {
        String boardId = call.getString("boardId", "");
        Double score = call.getDouble("score", 0.0);
        // TapSDK Hook: TapTapLeaderboard.submit(boardId, score)
        JSObject ret = new JSObject();
        ret.put("ok", !boardId.isEmpty() && score != null);
        call.resolve(ret);
    }

    @PluginMethod
    public void vibrate(PluginCall call) {
        int durationMs = Math.max(10, Math.min(300, call.getInt("durationMs", 35)));
        double intensity = call.getDouble("intensity", 0.7);
        Vibrator vibrator = (Vibrator) getContext().getSystemService(Context.VIBRATOR_SERVICE);
        if (vibrator != null && vibrator.hasVibrator()) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                int amp = Math.max(1, Math.min(255, (int) Math.round(intensity * 255)));
                vibrator.vibrate(VibrationEffect.createOneShot(durationMs, amp));
            } else {
                vibrator.vibrate(durationMs);
            }
        }
        call.resolve();
    }

    @PluginMethod
    public void showPrivacyCompliance(PluginCall call) {
        // TapSDK Hook: TapTapCompliance.startup(getActivity(), userId)
        call.resolve();
    }
}
