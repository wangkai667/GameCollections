/**
 * Stage 3 Commercial PC (Steam) & Mobile (TapTap) Shared Systems:
 * 1. Compact 10Hz Ghost Speedrun Recorder & Smooth Interpolated Playback Engine
 * 2. Persistent Player Settings Store (Mouse/Stick Sensitivity, FOV Offset, Screen Shake, Rumble, Quality, Ghost, FPS Overlay)
 */

import { IStorageLike, ProfileStore } from './ProfileStore';

export interface GhostSample {
    t: number;
    x: number;
    y: number;
    z: number;
    yaw: number;
}

export interface GhostRunData {
    totalSec: number;
    label: string;
    samples: GhostSample[];
}

export interface GameSettingsData {
    mouseSens: number; // 0.6 .. 1.8 (step 0.2)
    fovOffset: number; // -6 .. +12 (step 2)
    shakeScale: number; // 0 | 0.5 | 1.0
    rumbleEnabled: boolean;
    gfxQuality: 'high' | 'medium';
    ghostEnabled: boolean;
    showFps: boolean;
}

export const SHOOTER_SETTINGS_KEY = 'sb_shooters_settings';
export const SHOOTER_SETTINGS_VERSION = 1;

export function createDefaultGameSettings(): GameSettingsData {
    return {
        mouseSens: 1.0,
        fovOffset: 0,
        shakeScale: 1.0,
        rumbleEnabled: true,
        gfxQuality: 'high',
        ghostEnabled: true,
        showFps: false,
    };
}

export const SettingsStore = {
    load(platform: IStorageLike | null | undefined): GameSettingsData {
        return ProfileStore.load(platform, SHOOTER_SETTINGS_KEY, SHOOTER_SETTINGS_VERSION, createDefaultGameSettings);
    },
    save(platform: IStorageLike | null | undefined, settings: GameSettingsData): void {
        ProfileStore.save(platform, SHOOTER_SETTINGS_KEY, SHOOTER_SETTINGS_VERSION, settings);
    },
};

/** Zero-bloat 10Hz speedrun pose recorder (capped at 600 samples = 60s max). */
export class GhostRecorder {
    private _samples: GhostSample[] = [];
    private _lastSampleT = -1;
    private readonly _intervalSec: number;

    constructor(intervalSec = 0.1) {
        this._intervalSec = intervalSec;
    }

    public reset(): void {
        this._samples = [];
        this._lastSampleT = -1;
    }

    public record(t: number, x: number, y: number, z: number, yaw: number): void {
        if (this._samples.length >= 600) return;
        if (this._lastSampleT >= 0 && t - this._lastSampleT < this._intervalSec) return;
        this._lastSampleT = t;
        this._samples.push({
            t: Number(t.toFixed(2)),
            x: Number(x.toFixed(2)),
            y: Number(y.toFixed(2)),
            z: Number(z.toFixed(2)),
            yaw: Number(yaw.toFixed(2)),
        });
    }

    public finalize(totalSec: number, label = 'PB GHOST'): GhostRunData {
        return {
            totalSec: Number(totalSec.toFixed(2)),
            label,
            samples: this._samples.slice(),
        };
    }
}

/** Smooth linear-interpolated 3D ghost sampler + progress-aligned Split Delta calculator. */
export class GhostPlayer {
    public run: GhostRunData | null = null;

    public load(run: GhostRunData | null): void {
        this.run = run && run.samples.length >= 2 ? run : null;
    }

    public sample(t: number): { active: boolean; x: number; y: number; z: number; yaw: number; finished: boolean } {
        const run = this.run;
        if (!run || run.samples.length < 2) {
            return { active: false, x: 0, y: 0, z: 0, yaw: 0, finished: false };
        }
        const s = run.samples;
        if (t <= s[0].t) {
            return { active: true, x: s[0].x, y: s[0].y, z: s[0].z, yaw: s[0].yaw, finished: false };
        }
        const last = s[s.length - 1];
        if (t >= last.t) {
            return { active: true, x: last.x, y: last.y, z: last.z, yaw: last.yaw, finished: true };
        }
        // Binary search segment [lo, lo + 1]
        let lo = 0;
        let hi = s.length - 1;
        while (lo + 1 < hi) {
            const mid = (lo + hi) >> 1;
            if (s[mid].t <= t) lo = mid;
            else hi = mid;
        }
        const a = s[lo];
        const b = s[lo + 1];
        const span = Math.max(0.0001, b.t - a.t);
        const u = Math.max(0, Math.min(1, (t - a.t) / span));
        // Shortest angular interpolation for yaw
        let dyaw = b.yaw - a.yaw;
        while (dyaw > Math.PI) dyaw -= Math.PI * 2;
        while (dyaw < -Math.PI) dyaw += Math.PI * 2;
        return {
            active: true,
            x: a.x + (b.x - a.x) * u,
            y: a.y + (b.y - a.y) * u,
            z: a.z + (b.z - a.z) * u,
            yaw: a.yaw + dyaw * u,
            finished: false,
        };
    }

    /** Compute live delta vs ghost based on Z-track advancement (negative = player AHEAD of ghost!). */
    public computeDeltaSec(playerElapsed: number, playerZ: number, startZ = 18.8, finishZ = -19.0): number | null {
        const run = this.run;
        if (!run || run.totalSec <= 0) return null;
        const progress = Math.max(0.02, Math.min(1, (startZ - playerZ) / Math.max(1, startZ - finishZ)));
        const ghostExpectedT = run.totalSec * progress;
        return Number((playerElapsed - ghostExpectedT).toFixed(2));
    }
}

/** Synthesize a realistic Day-1 Developer Gold Benchmark Ghost along any 3D Gauntlet track! */
export function buildBenchmarkGhost(
    waypoints: readonly { x: number; y: number; z: number }[],
    totalSec = 22.0,
    label = 'GOLD PAR'
): GhostRunData {
    const pts = waypoints.length >= 2 ? waypoints : [{ x: 0, y: 0, z: 18.8 }, { x: 0, y: 3.2, z: -19.0 }];
    const samples: GhostSample[] = [];
    const steps = Math.max(16, Math.round(totalSec * 5));
    for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const segFloat = u * (pts.length - 1);
        const segIdx = Math.min(pts.length - 2, Math.floor(segFloat));
        const localU = segFloat - segIdx;
        const a = pts[segIdx];
        const b = pts[segIdx + 1];
        const arcY = Math.sin(localU * Math.PI) * 2.2;
        const x = a.x + (b.x - a.x) * localU;
        const y = a.y + (b.y - a.y) * localU + arcY;
        const z = a.z + (b.z - a.z) * localU;
        const yaw = Math.atan2(b.x - a.x, b.z - a.z);
        samples.push({
            t: Number((u * totalSec).toFixed(2)),
            x: Number(x.toFixed(2)),
            y: Number(y.toFixed(2)),
            z: Number(z.toFixed(2)),
            yaw: Number(yaw.toFixed(2)),
        });
    }
    return { totalSec, label, samples };
}
