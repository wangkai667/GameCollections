/** Named commercial game-feel hitstop presets (60fps-normalized seconds). */
export const HITSTOP_TIERS = {
    LIGHT: 0.033, // ~2 frames (light impact / rapid hit)
    CRIT: 0.065, // ~4 frames (crit / shatter / parry)
    HEAVY: 0.10, // ~6 frames (heavy slam / armor break)
    FINISHER: 0.145, // ~9 frames (boss kill / climax finisher)
} as const;

export const GAME_FEEL_CONSTANTS = {
    FIXED_DT: 1 / 60,
    MAX_FRAME_DT: 0.05,
    COYOTE_TIME_SEC: 0.11,
    INPUT_BUFFER_SEC: 0.14,
} as const;

/** Action input buffer preventing dropped taps during hitstop, landing, or cooldown recovery. */
export class InputBuffer {
    private readonly _timers = new Map<string, number>();

    public push(action: string, windowSec = GAME_FEEL_CONSTANTS.INPUT_BUFFER_SEC): void {
        const cur = this._timers.get(action) ?? 0;
        if (windowSec > cur) this._timers.set(action, windowSec);
    }

    public tick(dt: number): void {
        if (dt <= 0) return;
        for (const [k, v] of this._timers) {
            const next = v - dt;
            if (next <= 0) this._timers.delete(k);
            else this._timers.set(k, next);
        }
    }

    public has(action: string): boolean {
        return (this._timers.get(action) ?? 0) > 0;
    }

    public consume(action: string): boolean {
        if ((this._timers.get(action) ?? 0) <= 0) return false;
        this._timers.delete(action);
        return true;
    }

    public clear(action?: string): void {
        if (action) this._timers.delete(action);
        else this._timers.clear();
    }
}

/** Grounded / ledge coyote grace window helper. */
export class CoyoteTimer {
    private _remaining = 0;

    public refresh(windowSec = GAME_FEEL_CONSTANTS.COYOTE_TIME_SEC): void {
        this._remaining = Math.max(this._remaining, windowSec);
    }

    public tick(dt: number, grounded: boolean, windowSec = GAME_FEEL_CONSTANTS.COYOTE_TIME_SEC): void {
        if (grounded) this._remaining = windowSec;
        else if (this._remaining > 0) this._remaining = Math.max(0, this._remaining - dt);
    }

    public get active(): boolean {
        return this._remaining > 0;
    }

    public consume(): boolean {
        if (this._remaining <= 0) return false;
        this._remaining = 0;
        return true;
    }
}

export type AdaptiveQualityTier = 'high' | 'medium' | 'low';

/** 3-tier FPS adaptive quality guard with hysteresis (preserves core combat feel at all tiers). */
export class AdaptiveQualityGuard {
    public tier: AdaptiveQualityTier = 'high';
    public locked = false;
    private _sampleTime = 0;
    private _sampleFrames = 0;
    private _lowStreak = 0;
    private _highStreak = 0;
    private _cooldown = 0;

    public get particleScale(): number {
        return this.tier === 'high' ? 1.0 : this.tier === 'medium' ? 0.6 : 0.32;
    }

    public get dprCap(): number {
        return this.tier === 'high' ? 2.0 : this.tier === 'medium' ? 1.5 : 1.0;
    }

    public tick(rawDtSec: number): AdaptiveQualityTier {
        if (this.locked || rawDtSec <= 0) return this.tier;
        if (this._cooldown > 0) this._cooldown = Math.max(0, this._cooldown - rawDtSec);
        this._sampleTime += Math.min(0.2, rawDtSec);
        this._sampleFrames++;
        if (this._sampleTime < 2.0) return this.tier;

        const avgFps = this._sampleFrames / this._sampleTime;
        this._sampleTime = 0;
        this._sampleFrames = 0;

        if (this._cooldown > 0) return this.tier;

        if (this.tier === 'high') {
            if (avgFps < 45) {
                this._lowStreak++;
                if (this._lowStreak >= 2) {
                    this.tier = 'medium';
                    this._lowStreak = 0;
                    this._highStreak = 0;
                    this._cooldown = 12;
                }
            } else {
                this._lowStreak = 0;
            }
        } else if (this.tier === 'medium') {
            if (avgFps < 36) {
                this._lowStreak++;
                this._highStreak = 0;
                if (this._lowStreak >= 2) {
                    this.tier = 'low';
                    this._lowStreak = 0;
                    this._cooldown = 14;
                }
            } else if (avgFps >= 54) {
                this._highStreak++;
                this._lowStreak = 0;
                if (this._highStreak >= 3) {
                    this.tier = 'high';
                    this._highStreak = 0;
                    this._cooldown = 12;
                }
            } else {
                this._lowStreak = 0;
                this._highStreak = 0;
            }
        } else {
            if (avgFps >= 48) {
                this._highStreak++;
                if (this._highStreak >= 3) {
                    this.tier = 'medium';
                    this._highStreak = 0;
                    this._cooldown = 12;
                }
            } else {
                this._highStreak = 0;
            }
        }
        return this.tier;
    }

    public reset(): void {
        this.tier = 'high';
        this._sampleTime = 0;
        this._sampleFrames = 0;
        this._lowStreak = 0;
        this._highStreak = 0;
        this._cooldown = 0;
    }
}

export class TimeManager {
    private _timeScale = 1;
    private _paused = false;
    private _elapsed = 0;
    private _hitStopRemaining = 0;
    private _hitStopScale = 0.08;
    private _delta = 0;
    private _unscaledDelta = 0;
    private readonly _stepOut = { dt: 0, unscaledDt: 0 };

    public get timeScale(): number {
        return this._timeScale;
    }

    public set timeScale(value: number) {
        this._timeScale = Math.max(0, value);
    }

    public get paused(): boolean {
        return this._paused;
    }

    public set paused(value: boolean) {
        this._paused = value;
    }

    public get elapsed(): number {
        return this._elapsed;
    }

    public get delta(): number {
        return this._delta;
    }

    public get unscaledDelta(): number {
        return this._unscaledDelta;
    }

    public get isHitStopping(): boolean {
        return this._hitStopRemaining > 0;
    }

    /** Brief slow-motion or true-freeze impact pulse (hit-stop / bullet-time) */
    public triggerHitStop(durationSec: number, scale = 0.08): void {
        if (durationSec > this._hitStopRemaining) {
            this._hitStopRemaining = durationSec;
            this._hitStopScale = Math.max(0, Math.min(1, scale));
        }
    }

    public step(rawDeltaSec: number): { dt: number; unscaledDt: number } {
        const clamped = Math.min(GAME_FEEL_CONSTANTS.MAX_FRAME_DT, Math.max(0, rawDeltaSec));
        this._unscaledDelta = clamped;

        if (this._paused) {
            this._delta = 0;
            this._stepOut.dt = 0;
            this._stepOut.unscaledDt = clamped;
            return this._stepOut;
        }

        let effectiveScale = this._timeScale;
        if (this._hitStopRemaining > 0) {
            this._hitStopRemaining = Math.max(0, this._hitStopRemaining - clamped);
            effectiveScale *= this._hitStopScale;
        }

        this._delta = clamped * effectiveScale;
        this._elapsed += this._delta;
        this._stepOut.dt = this._delta;
        this._stepOut.unscaledDt = clamped;
        return this._stepOut;
    }

    public reset(): void {
        this._timeScale = 1;
        this._paused = false;
        this._elapsed = 0;
        this._hitStopRemaining = 0;
        this._delta = 0;
        this._unscaledDelta = 0;
    }
}
