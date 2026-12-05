export class TimeManager {
    private _timeScale = 1;
    private _paused = false;
    private _elapsed = 0;
    private _hitStopRemaining = 0;
    private _hitStopScale = 0.08;
    private _delta = 0;
    private _unscaledDelta = 0;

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

    /** Brief slow-motion impact pulse (hit-stop / bullet-time) */
    public triggerHitStop(durationSec: number, scale = 0.12): void {
        if (durationSec > this._hitStopRemaining) {
            this._hitStopRemaining = durationSec;
            this._hitStopScale = Math.max(0.01, Math.min(1, scale));
        }
    }

    public step(rawDeltaSec: number): { dt: number; unscaledDt: number } {
        const clamped = Math.min(0.05, Math.max(0, rawDeltaSec));
        this._unscaledDelta = clamped;

        if (this._paused) {
            this._delta = 0;
            return { dt: 0, unscaledDt: clamped };
        }

        let effectiveScale = this._timeScale;
        if (this._hitStopRemaining > 0) {
            this._hitStopRemaining = Math.max(0, this._hitStopRemaining - clamped);
            effectiveScale *= this._hitStopScale;
        }

        this._delta = clamped * effectiveScale;
        this._elapsed += this._delta;
        return { dt: this._delta, unscaledDt: clamped };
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
