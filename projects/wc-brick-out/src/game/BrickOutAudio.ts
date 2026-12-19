/**
 * 《积木滑出局：Brick Out》 — Zero-Asset Dual-Layer Woodshop ASMR Foley & 5-Layer Adaptive Lo-Fi BGM Engine.
 * Features:
 * - Dual-layer wooden block slide-out Foley (low rosewood hollow resonance + 2-octave C-Major pentatonic xylophone + track whoosh)
 * - Tactile blocked wood/brass clack + 220ms BGM lowpass ducking (`560Hz`) for physical collision weight
 * - Chokepoint breakthrough arpeggio with brief BGM gain ducking
 * - Crystalline FM ice crack/shatter, brass key chime & latch snap, heavy hammer smash, and 5-stem escalating BGM
 */

const PENTATONIC_HZ: readonly number[] = [
    523.25,  // C5
    587.33,  // D5
    659.25,  // E5
    783.99,  // G5
    880.0,   // A5
    1046.5,  // C6
    1174.66, // D6
    1318.51, // E6
    1567.98, // G6
    1760.0,  // A6
    2093.0,  // C7 (harmonic ceiling — bright yet never shrill)
];

export const BGM_CONFIG = {
    idleStepSec: 0.44,
    playBaseStepSec: 0.35,
    playMinStepSec: 0.255,
    flowStepSec: 0.22,
    comboPercThreshold: 3,
    comboBassThreshold: 5,
    comboKickThreshold: 7,
    comboGlockThreshold: 10,
} as const;

export interface BgmLayerState {
    stepInterval: number;
    percGain: number;
    bassBounce: boolean;
    kickEnabled: boolean;
    glockGain: number;
    pitchLift: number;
}

/** Pure deterministic BGM 5-layer stem escalation curve (unit-testable in Node!) */
export function computeBrickBgmState(
    isPlaying: boolean,
    flowActive: boolean,
    lowMovesDanger: boolean,
    combo: number,
    clearProgress: number
): BgmLayerState {
    const c = Math.max(0, Math.floor(combo));
    const p = Math.max(0, Math.min(1, clearProgress));

    let stepInterval: number;
    if (!isPlaying) {
        stepInterval = BGM_CONFIG.idleStepSec;
    } else if (flowActive) {
        stepInterval = BGM_CONFIG.flowStepSec;
    } else {
        const comboAccel = Math.min(1, c / 14) * 0.05;
        const progAccel = p * 0.042;
        const raw = Math.max(BGM_CONFIG.playMinStepSec, BGM_CONFIG.playBaseStepSec - comboAccel - progAccel);
        stepInterval = lowMovesDanger ? Math.min(raw, 0.275) : raw;
    }

    const percGain = flowActive
        ? 0.95
        : !isPlaying
          ? 0.0001
          : c >= BGM_CONFIG.comboKickThreshold || p >= 0.78
            ? 0.85
            : c >= BGM_CONFIG.comboPercThreshold
              ? 0.58
              : 0.0001;

    const glockGain = flowActive
        ? 1.0
        : !isPlaying
          ? 0.0001
          : c >= BGM_CONFIG.comboGlockThreshold
            ? 0.8
            : p >= 0.82
              ? 0.52
              : 0.0001;

    return {
        stepInterval,
        percGain,
        bassBounce: isPlaying && (flowActive || c >= BGM_CONFIG.comboBassThreshold || p >= 0.75),
        kickEnabled: isPlaying && (flowActive || c >= BGM_CONFIG.comboKickThreshold || p >= 0.8),
        glockGain,
        pitchLift: flowActive ? 1.05946 : 1.0,
    };
}

// 8-Bar Warm Artisan Woodshop Progression (Cmaj9 -> Am9 -> Dm9 -> G13 | Em7 -> Am7 -> Fmaj7 -> G6)
const BGM_CHORDS: readonly (readonly number[])[] = [
    [130.81, 196.0, 246.94, 293.66],
    [110.0, 164.81, 220.0, 246.94],
    [146.83, 174.61, 220.0, 261.63],
    [196.0, 246.94, 293.66, 329.63],
    [164.81, 196.0, 246.94, 293.66],
    [110.0, 164.81, 196.0, 261.63],
    [174.61, 220.0, 261.63, 329.63],
    [196.0, 246.94, 293.66, 329.63],
];

const MELODY_MOTIF_A: readonly number[] = [0, -1, 2, 1, 3, -1, 2, 0];
const MELODY_MOTIF_B: readonly number[] = [2, 3, 1, -1, 3, 2, 1, 3];

interface MiniGameAudioRuntime {
    createWebAudioContext?: () => AudioContext;
    setInnerAudioOption?: (opt: { obeyMuteSwitch?: boolean; mixWithOther?: boolean; speakerOn?: boolean }) => void;
}

export class BrickOutAudio {
    private _ctx: AudioContext | null = null;
    private _master: GainNode | null = null;
    private _bgmBus: GainNode | null = null;
    private _bgmFilter: BiquadFilterNode | null = null;
    private _noiseBuffer: AudioBuffer | null = null;

    private _muted = false;
    private _bgmEnabled = true;
    private _adPaused = false;
    private _primed = false;
    private _wxAudioConfigured = false;
    private _bgmStepTimer = 0;
    private _bgmStepIdx = 0;
    private _heartbeatTimer = 0;

    public get muted(): boolean {
        return this._muted;
    }

    public get bgmEnabled(): boolean {
        return this._bgmEnabled;
    }

    public setMuted(muted: boolean): void {
        this._muted = muted;
        if (!muted) {
            this.unlock();
        }
        this._syncMaster();
    }

    public setBgmEnabled(enabled: boolean): void {
        this._bgmEnabled = enabled;
        if (enabled && !this._muted) {
            this.unlock();
        }
        if (this._bgmBus && this._ctx) {
            this._safeSetTarget(this._bgmBus.gain, enabled ? 0.24 : 0.0001, this._ctx.currentTime, 0.08);
        }
    }

    public setAdPaused(paused: boolean): void {
        this._adPaused = paused;
        if (paused) {
            if (this._ctx) this._safeSuspend(this._ctx);
        } else if (!this._muted && this._ctx) {
            this._safeResume(this._ctx);
        }
        this._syncMaster();
    }

    /** Cleanly suspend/resume native WebAudio across WeChat onHide/onShow & phone call interruptions */
    public pauseForLifecycle(): void {
        if (this._ctx) this._safeSuspend(this._ctx);
    }

    public resumeForLifecycle(): void {
        if (this._muted || this._adPaused) return;
        if (this._ctx) {
            this._safeResume(this._ctx, () => this._syncMaster());
        }
    }

    private _syncMaster(): void {
        if (!this._master || !this._ctx) return;
        const target = this._muted || this._adPaused ? 0.0001 : 0.88;
        this._safeSetTarget(this._master.gain, target, this._ctx.currentTime, 0.025);
    }

    private _safeSetValue(param: AudioParam | undefined, value: number, time: number): void {
        if (!param) return;
        try {
            if (typeof param.setValueAtTime === 'function') {
                param.setValueAtTime(value, time);
                return;
            }
        } catch {
            // fallback below
        }
        try {
            param.value = value;
        } catch {
            // ignore
        }
    }

    private _safeSetTarget(param: AudioParam | undefined, value: number, time: number, tc: number): void {
        if (!param) return;
        try {
            if (typeof param.setTargetAtTime === 'function') {
                param.setTargetAtTime(value, time, tc);
                return;
            }
        } catch {
            // fallback below
        }
        this._safeSetValue(param, value, time);
    }

    private _safeLinearRamp(param: AudioParam | undefined, value: number, endTime: number): void {
        if (!param) return;
        try {
            if (typeof param.linearRampToValueAtTime === 'function') {
                param.linearRampToValueAtTime(value, endTime);
                return;
            }
        } catch {
            // fallback below
        }
        this._safeSetValue(param, value, endTime);
    }

    private _safeExpRamp(param: AudioParam | undefined, value: number, endTime: number): void {
        if (!param) return;
        const safeVal = Math.max(0.0001, value);
        try {
            if (typeof param.exponentialRampToValueAtTime === 'function') {
                param.exponentialRampToValueAtTime(safeVal, endTime);
                return;
            }
        } catch {
            // fallback below
        }
        this._safeLinearRamp(param, safeVal, endTime);
    }

    private _safeCancel(param: AudioParam | undefined, time: number): void {
        if (!param) return;
        try {
            if (typeof param.cancelScheduledValues === 'function') {
                param.cancelScheduledValues(time);
            }
        } catch {
            // ignore
        }
    }

    private _safeResume(ctx: AudioContext, onRunning?: () => void): void {
        try {
            const st = ctx.state as string | undefined;
            if (!st || st === 'running') {
                onRunning?.();
                return;
            }
            if (typeof ctx.resume === 'function') {
                Promise.resolve(ctx.resume())
                    .then(() => {
                        const next = ctx.state as string | undefined;
                        if (!next || next === 'running') onRunning?.();
                    })
                    .catch(() => {});
            }
        } catch {
            // ignore
        }
    }

    private _safeSuspend(ctx: AudioContext): void {
        try {
            if (ctx.state === 'running' && typeof ctx.suspend === 'function') {
                Promise.resolve(ctx.suspend()).catch(() => {});
            }
        } catch {
            // ignore
        }
    }

    private _prime(ctx: AudioContext): void {
        if (this._primed || !this._master) return;
        this._primed = true;
        try {
            if (typeof ctx.createBuffer === 'function' && typeof ctx.createBufferSource === 'function') {
                const buf = ctx.createBuffer(1, 1, ctx.sampleRate || 44100);
                const src = ctx.createBufferSource();
                src.buffer = buf;
                src.connect(this._master);
                src.onended = () => {
                    try {
                        src.disconnect();
                    } catch {
                        // ignore
                    }
                };
                src.start(0);
            }
        } catch {
            // ignore minimal WeChat prime quirk
        }
    }

    public unlock(): void {
        const g = globalThis as {
            wx?: MiniGameAudioRuntime;
            tt?: MiniGameAudioRuntime;
            AudioContext?: typeof AudioContext;
            webkitAudioContext?: typeof AudioContext;
        };
        const miniRt = g.wx ?? g.tt;

        // Ensure iOS WeChat hardware mute switch does not silence active game audio
        if (!this._wxAudioConfigured && miniRt && typeof miniRt.setInnerAudioOption === 'function') {
            this._wxAudioConfigured = true;
            try {
                miniRt.setInnerAudioOption({ obeyMuteSwitch: false, mixWithOther: true });
            } catch {
                // ignore
            }
        }

        if (!this._ctx) {
            // 1. Prefer WeChat / Douyin native WebAudioContext (real devices do NOT expose window.AudioContext!)
            if (miniRt && typeof miniRt.createWebAudioContext === 'function') {
                try {
                    this._ctx = miniRt.createWebAudioContext();
                } catch {
                    this._ctx = null;
                }
            }
            // 2. Standard Browser / DevTools WebAudio fallback
            if (!this._ctx) {
                const win = typeof window !== 'undefined' ? window : undefined;
                const AC =
                    (win &&
                        (win.AudioContext ||
                            (win as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext)) ||
                    g.AudioContext ||
                    g.webkitAudioContext;
                if (AC) {
                    try {
                        this._ctx = new AC();
                    } catch {
                        this._ctx = null;
                    }
                }
            }
            if (!this._ctx) return;

            try {
                const now = this._ctx.currentTime || 0;
                this._master = this._ctx.createGain();
                this._safeSetValue(this._master.gain, this._muted || this._adPaused ? 0.0001 : 0.88, now);

                // Optional dynamics compressor (isolated try/catch because WeChat native WebAudio may omit it!)
                let masterRouted = false;
                if (typeof this._ctx.createDynamicsCompressor === 'function') {
                    try {
                        const comp = this._ctx.createDynamicsCompressor();
                        this._safeSetValue(comp.threshold, -14, now);
                        this._safeSetValue(comp.knee, 18, now);
                        this._safeSetValue(comp.ratio, 5, now);
                        this._safeSetValue(comp.attack, 0.004, now);
                        this._safeSetValue(comp.release, 0.14, now);
                        this._master.connect(comp);
                        comp.connect(this._ctx.destination);
                        masterRouted = true;
                    } catch {
                        masterRouted = false;
                    }
                }
                if (!masterRouted) {
                    this._master.connect(this._ctx.destination);
                }

                // BGM bus + optional lowpass filter
                this._bgmBus = this._ctx.createGain();
                this._safeSetValue(this._bgmBus.gain, this._bgmEnabled ? 0.24 : 0.0001, now);
                let bgmRouted = false;
                if (typeof this._ctx.createBiquadFilter === 'function') {
                    try {
                        this._bgmFilter = this._ctx.createBiquadFilter();
                        this._bgmFilter.type = 'lowpass';
                        this._safeSetValue(this._bgmFilter.frequency, 16500, now);
                        this._safeSetValue(this._bgmFilter.Q, 0.7, now);
                        this._bgmBus.connect(this._bgmFilter);
                        this._bgmFilter.connect(this._master);
                        bgmRouted = true;
                    } catch {
                        this._bgmFilter = null;
                        bgmRouted = false;
                    }
                }
                if (!bgmRouted) {
                    this._bgmBus.connect(this._master);
                }

                // Optional pre-baked 0.35s noise buffer (isolated so tones work even if createBuffer is limited)
                try {
                    if (typeof this._ctx.createBuffer === 'function') {
                        const sr = this._ctx.sampleRate || 44100;
                        const len = Math.max(512, Math.floor(sr * 0.35));
                        this._noiseBuffer = this._ctx.createBuffer(1, len, sr);
                        const ch = this._noiseBuffer.getChannelData(0);
                        for (let i = 0; i < len; i++) {
                            ch[i] = (Math.random() * 2 - 1) * 0.65;
                        }
                        if (typeof this._noiseBuffer.copyToChannel === 'function') {
                            this._noiseBuffer.copyToChannel(ch, 0);
                        }
                    }
                } catch {
                    this._noiseBuffer = null;
                }
            } catch {
                this._ctx = null;
                this._master = null;
                this._bgmBus = null;
                this._bgmFilter = null;
                return;
            }
        }

        const ctx = this._ctx;
        if (!ctx) return;
        this._safeResume(ctx, () => this._prime(ctx));
        const st = ctx.state as string | undefined;
        if (!st || st === 'running') {
            this._prime(ctx);
        }
    }

    /** Momentarily muffles BGM cutoff on blocked bump or heavy impact (`game-feel-polish` §5.1) */
    public duckBgmLowpass(cutoffHz = 560, holdSec = 0.22): void {
        if (!this._ctx || !this._bgmFilter) return;
        const now = this._ctx.currentTime;
        this._safeCancel(this._bgmFilter.frequency, now);
        this._safeSetTarget(this._bgmFilter.frequency, cutoffHz, now, 0.015);
        this._safeSetTarget(this._bgmFilter.frequency, 16500, now + holdSec, 0.14);
    }

    /** Momentarily dips BGM volume before heavy smash / chokepoint burst (`combat-and-controls` §1.3) */
    private _duckBgmGain(factor = 0.45, holdSec = 0.13): void {
        if (!this._ctx || !this._bgmBus || !this._bgmEnabled) return;
        const now = this._ctx.currentTime;
        this._safeCancel(this._bgmBus.gain, now);
        this._safeSetTarget(this._bgmBus.gain, 0.24 * factor, now, 0.012);
        this._safeSetTarget(this._bgmBus.gain, 0.24, now + holdSec, 0.12);
    }

    /** Rise one pentatonic step per match, capped at one octave. */
    public playTrayMatch(chain: number): void {
        if (!this._ready()) return;
        const now = this._ctx!.currentTime;
        const hz = PENTATONIC_HZ[Math.min(5, Math.max(0, chain - 1))];
        this._tone(hz, hz, 'sine', 0.2, 0.003, 0.19, now);
        this._tone(hz * 1.5, hz * 1.5, 'sine', 0.11, 0.003, 0.18, now + 0.052);
        if (chain >= 3) this._tone(hz * 2, hz * 2, 'sine', 0.06, 0.003, 0.15, now + 0.102);
    }

    public playTrayWarning(): void {
        if (!this._ready()) return;
        const now = this._ctx!.currentTime;
        this._tone(185, 112, 'sine', 0.16, 0.006, 0.12, now);
        this._tone(164, 98, 'sine', 0.12, 0.006, 0.16, now + 0.14);
    }

    public playBrickPress(): void {
        if (!this._ready()) return;
        const now = this._ctx!.currentTime;
        const jitter = 1 + (Math.random() - 0.5) * 0.04;
        // High-Q injection-molded ABS contact transient + hollow plastic stud cavity pop
        this._tone(2180 * jitter, 1180 * jitter, 'sine', 0.12, 0.001, 0.018, now);
        this._tone(470 * jitter, 255 * jitter, 'triangle', 0.14, 0.001, 0.028, now);
        this._filteredNoise(3300 * jitter, 2100 * jitter, 'bandpass', 0.075, 0.014, now, 2.8);
    }

    /**
     * Signature 1:1 Original Viral ASMR Shredder Gate Crunch + Cubelet Shower Clatter!
     * Fires per stud row feeding into the white-hot gate blade:
     * 1. 4 ultra-crisp staggered ABS plastic snap grains ("ka-ka-ka-krrrk!")
     * 2. Snappy mechanical gear-tooth ABS crunch body
     * 3. Tiny tumbling plastic-cube clatter ticks scattering outside the gate
     * 4. Upgraded crystalline ascending pop-ding on final tail stud exit!
     */
    public playShredStudCrunch(studIndex: number, totalStuds: number, combo: number): void {
        if (!this._ready()) return;
        const now = this._ctx!.currentTime;
        const jitter = 1 + (Math.random() - 0.5) * 0.05;
        const stepLift = 1 + (studIndex - 1) * 0.105 + Math.min(0.45, combo * 0.032);

        // 1. 4 rapid razor-crisp ABS plastic crunch grains ("ka-ka-ka-krrk!")
        const grainHz = [2250, 3050, 4050, 5150];
        for (let gIdx = 0; gIdx < grainHz.length; gIdx++) {
            const t = now + gIdx * 0.0095;
            const hz = grainHz[gIdx] * stepLift * jitter;
            this._filteredNoise(hz, hz * 1.24, 'bandpass', 0.155, 0.017, t, 3.2);
            this._tone(hz * 0.42, hz * 0.24, 'triangle', 0.075, 0.001, 0.015, t);
        }

        // 2. Tactile mechanical shredder tooth punch (crisp ABS plastic body + tight low weight)
        this._tone(450 * stepLift * jitter, 195 * jitter, 'triangle', 0.17, 0.001, 0.036, now);
        this._tone(152 * jitter, 68 * jitter, 'sine', 0.14, 0.001, 0.042, now);

        // 3. Delicate scattered plastic cubelet shower clatter (4 tiny high-pitched ABS bead ticks!)
        for (let cIdx = 0; cIdx < 4; cIdx++) {
            const ct = now + 0.032 + cIdx * (0.018 + Math.random() * 0.012);
            const chz = (3400 + Math.random() * 2400) * (1 + Math.min(0.25, combo * 0.02));
            this._tone(chz, chz * 0.72, 'sine', 0.042 * (1 - cIdx * 0.16), 0.001, 0.014, ct);
        }

        // 4. Final tail-stud clear: sparkling ascending pentatonic pop-ding!
        if (studIndex >= totalStuds) {
            const scaleIdx = Math.min(PENTATONIC_HZ.length - 1, Math.max(0, combo));
            const sparkleHz = PENTATONIC_HZ[scaleIdx] * 2;
            this._tone(sparkleHz * 0.94, sparkleHz * 1.03, 'sine', 0.13, 0.002, 0.14, now + 0.018);
            this._tone(sparkleHz * 1.5, sparkleHz * 1.52, 'triangle', 0.06, 0.002, 0.11, now + 0.028);
        }
    }

    /**
     * 1:1 Original ABS-Plastic Rail Slide-Out + Upgraded Escalating Combo Harmonics:
     * 1. Snappy hollow ABS suction-release "POP!" chirp
     * 2. Silky high-speed plastic-on-track glide zip ("zwooop!")
     * 3. Tight low kinetic launch weight (replaces phone buzz!)
     * 4. Rising 2-octave glossy toy-marimba pitch scale + combo harmonic bloom (x3 / x5 / x7+)
     * 5. Rapid-Chain (<0.95s) crisp rhythmic snap & sparkle overtone!
     */
    public playBrickSlideOut(combo: number, cellCount = 2, rapidChain = 1): void {
        if (!this._ready()) return;
        const ctx = this._ctx!;
        const now = ctx.currentTime;

        const jitter = 1 + (Math.random() - 0.5) * 0.03;
        const scaleIdx = Math.min(PENTATONIC_HZ.length - 1, Math.max(0, combo - 1));
        const noteHz = PENTATONIC_HZ[scaleIdx] * jitter;
        const comboBoost = Math.min(1, (combo - 1) / 8);
        const rapidLift = Math.min(0.3, Math.max(0, rapidChain - 1) * 0.06);

        // Layer 1: Authentic Original Hollow ABS Suction "POP!" Release
        const popStart = (290 + comboBoost * 110) * (1 + rapidLift) * jitter;
        const popEnd = popStart * 2.35;
        this._tone(popStart, popEnd, 'sine', 0.22, 0.0015, 0.038, now);
        this._tone(popStart * 1.6, popEnd * 1.35, 'triangle', 0.09, 0.0015, 0.024, now + 0.003);

        // Layer 2: Silky Plastic-on-Track High-Speed Glide Zip ("zwooop!")
        this._filteredNoise(
            1350 * (1 + rapidLift),
            (4300 + comboBoost * 1100) * (1 + rapidLift),
            'bandpass',
            0.12 + Math.min(0.05, rapidLift * 0.18),
            0.09,
            now + 0.005,
            2.1
        );

        // Layer 3: Tight Kinetic Body Weight (clean punch, zero muddy boom!)
        const kickStart = Math.max(122, 160 - cellCount * 7) * jitter;
        this._tone(kickStart, 56, 'sine', 0.21 + comboBoost * 0.05, 0.002, 0.075, now);

        // Layer 4: Escalating Glossy Toy-Pop Pitch Ladder + Progressive Harmonic Overtones
        this._tone(noteHz, noteHz * 1.004, 'sine', 0.24, 0.002, 0.17, now + 0.008);
        this._tone(noteHz * 2, noteHz * 2, 'triangle', 0.085, 0.002, 0.08, now + 0.008);

        if (combo >= 3) {
            this._tone(noteHz * 1.498, noteHz * 1.503, 'sine', 0.105, 0.003, 0.20, now + 0.018);
        }
        if (combo >= 5) {
            this._tone(noteHz * 2.0, noteHz * 2.012, 'sine', 0.095, 0.003, 0.23, now + 0.026);
        }
        if (combo >= 7) {
            this._tone(noteHz * 2.245, noteHz * 2.255, 'sine', 0.08, 0.003, 0.26, now + 0.036);
        }

        // Layer 5: Rapid-Chain (<0.95s) Crisp Snap & Fast Sparkle Bell!
        if (rapidChain >= 2) {
            this._filteredNoise(3600 * (1 + rapidLift), 5800 * (1 + rapidLift), 'highpass', 0.105, 0.026, now + 0.012, 1.8);
            this._tone(1320 * (1 + rapidLift), 880, 'triangle', 0.095, 0.001, 0.024, now + 0.012);
        }
        if (rapidChain >= 4) {
            const fastBell = Math.min(3520, noteHz * 1.5);
            this._tone(fastBell, fastBell * 1.24, 'sine', 0.095, 0.002, 0.13, now + 0.032);
        }
    }

    /** Dedicated Timed Combo / Rapid-Chain Milestone Fanfare (BGM ducks briefly for crisp punch!) */
    public playComboMilestone(combo: number, rapidChain = 1): void {
        if (!this._ready()) return;
        this._duckBgmGain(0.46, 0.13);
        const now = this._ctx!.currentTime;
        const tierBoost = combo >= 10 ? 1.25 : combo >= 7 ? 1.122 : combo >= 5 ? 1.0 : 0.89;

        // Warm euphoric sub-punch
        this._tone(125, 52, 'sine', 0.26, 0.003, 0.14, now);

        // Rising Major-9th sparkling harp/glockenspiel arpeggio
        const baseChord =
            combo >= 7 || rapidChain >= 5
                ? [523.25, 659.25, 783.99, 987.77, 1318.51]
                : combo >= 5 || rapidChain >= 4
                  ? [523.25, 659.25, 783.99, 1046.5]
                  : [523.25, 659.25, 783.99];

        for (let i = 0; i < baseChord.length; i++) {
            const hz = Math.min(2637, baseChord[i] * tierBoost);
            const t = now + i * 0.032;
            this._tone(hz, hz * 1.005, 'triangle', 0.13, 0.003, 0.24, t);
            this._tone(hz * 2, hz * 2, 'sine', 0.06, 0.002, 0.18, t + 0.006);
        }
        // Crisp celebratory air-sparkle
        this._filteredNoise(3800, 6200, 'highpass', 0.09, 0.12, now + 0.04);
    }

    /** Authentic 1:1 Hollow ABS Plastic Double-Knock Bounce ("tok-tok!") + Error Thud */
    public playBlockedBump(hitObstacle: boolean, hitClosedGate: boolean): void {
        if (!this._ready()) return;
        const now = this._ctx!.currentTime;
        const jitter = 1 + (Math.random() - 0.5) * 0.06;

        // Primary hard ABS plastic impact clack
        this._tone(520 * jitter, 255 * jitter, 'triangle', 0.20, 0.0015, 0.045, now);
        this._filteredNoise(2200 * jitter, 1500 * jitter, 'bandpass', 0.12, 0.028, now, 2.6);
        // Subtle elastic rebound double-knock ("tok-tok!") + low penalty cue
        this._tone(380 * jitter, 210 * jitter, 'triangle', 0.12, 0.0015, 0.038, now + 0.048);
        this._tone(185 * jitter, 102 * jitter, 'sine', 0.21, 0.002, 0.088, now + 0.012);

        if (hitObstacle || hitClosedGate) {
            const metalHz = hitClosedGate ? 1360 : 940;
            this._tone(metalHz * jitter, metalHz * 0.94, 'sine', 0.095, 0.001, 0.095, now + 0.006);
        }
        this.duckBgmLowpass(560, 0.21);
    }

    public playSlideStopDock(advanceSteps: number): void {
        if (!this._ready()) return;
        const now = this._ctx!.currentTime;
        const dur = Math.min(0.14, 0.055 + advanceSteps * 0.022);
        this._filteredNoise(750, 1650, 'bandpass', 0.08, dur, now);
        this._tone(340, 510, 'triangle', 0.13, 0.004, dur, now);
        this._tone(680, 520, 'sine', 0.15, 0.002, 0.06, now + dur * 0.85);
    }

    public playLockedRattle(reason: 'ice' | 'lock'): void {
        if (!this._ready()) return;
        const now = this._ctx!.currentTime;
        if (reason === 'ice') {
            this._tone(1950, 1720, 'sine', 0.09, 0.002, 0.06, now);
            this._tone(2420, 2180, 'sine', 0.07, 0.002, 0.06, now + 0.045);
        } else {
            this._tone(820, 660, 'triangle', 0.11, 0.002, 0.055, now);
            this._tone(1060, 880, 'triangle', 0.09, 0.002, 0.055, now + 0.048);
        }
    }

    public playChokepointBurst(unlockBurst: number): void {
        if (!this._ready()) return;
        this._duckBgmGain(0.48, 0.14);
        const now = this._ctx!.currentTime;
        const chord = unlockBurst >= 5 ? [523.25, 659.25, 783.99, 1046.5, 1318.51] : [523.25, 659.25, 783.99, 1046.5];
        for (let i = 0; i < chord.length; i++) {
            this._tone(chord[i], chord[i], 'triangle', 0.11, 0.004, 0.22, now + i * 0.028);
        }
    }

    public playIceShatter(): void {
        if (!this._ready()) return;
        const now = this._ctx!.currentTime;
        this._filteredNoise(3600, 5400, 'highpass', 0.11, 0.09, now);
        this._tone(2349.3, 2637.0, 'sine', 0.1, 0.002, 0.14, now);
        this._tone(3136.0, 3520.0, 'sine', 0.08, 0.002, 0.16, now + 0.024);
    }

    public playKeyUnlock(): void {
        if (!this._ready()) return;
        const now = this._ctx!.currentTime;
        this._tone(987.77, 1318.51, 'sine', 0.13, 0.003, 0.14, now);
        this._tone(1567.98, 1567.98, 'triangle', 0.12, 0.003, 0.2, now + 0.09);
    }

    public playHammerSmash(): void {
        if (!this._ready()) return;
        this._duckBgmGain(0.38, 0.16);
        const now = this._ctx!.currentTime;
        // Heavy low punch + crisp wood splinter burst
        this._tone(125, 52, 'sine', 0.32, 0.002, 0.15, now);
        this._tone(240, 95, 'triangle', 0.2, 0.002, 0.1, now);
        this._filteredNoise(1400, 3200, 'bandpass', 0.18, 0.11, now);
    }

    public playFlowActivated(): void {
        if (!this._ready()) return;
        const now = this._ctx!.currentTime;
        const notes = [587.33, 783.99, 987.77, 1174.66, 1567.98];
        for (let i = 0; i < notes.length; i++) {
            this._tone(notes[i], notes[i], 'sine', 0.11, 0.004, 0.24, now + i * 0.035);
        }
    }

    public playStarPop(starIndex: number): void {
        if (!this._ready()) return;
        const now = this._ctx!.currentTime;
        const notes = [659.25, 783.99, 1046.5];
        const hz = notes[Math.min(2, Math.max(0, starIndex))];
        this._tone(hz, hz * 1.01, 'sine', 0.17, 0.003, 0.22, now);
        this._tone(hz * 2, hz * 2, 'triangle', 0.06, 0.002, 0.11, now + 0.01);
    }

    public playVictoryFanfare(): void {
        if (!this._ready()) return;
        const now = this._ctx!.currentTime;
        const seq = [523.25, 659.25, 783.99, 1046.5];
        for (let i = 0; i < seq.length; i++) {
            this._tone(seq[i], seq[i], 'triangle', 0.14, 0.005, 0.26, now + i * 0.065);
        }
    }

    public playUiClick(bright = true): void {
        if (!this._ready()) return;
        const now = this._ctx!.currentTime;
        const hz = bright ? 740 : 520;
        this._tone(hz, hz * 1.08, 'sine', 0.09, 0.002, 0.055, now);
    }

    /** Steps the 5-Layer Adaptive Woodshop Lo-Fi BGM & low-move subtle pulse */
    public stepBgm(
        dt: number,
        isPlaying: boolean,
        flowActive: boolean,
        lowMovesDanger: boolean,
        combo: number,
        clearProgress: number
    ): void {
        if (!this._ready(true)) return;
        if (isPlaying && lowMovesDanger) {
            this._heartbeatTimer -= dt;
            if (this._heartbeatTimer <= 0) {
                this._heartbeatTimer = 1.25;
                const now = this._ctx!.currentTime;
                this._tone(68, 52, 'sine', 0.08, 0.008, 0.09, now);
                this._tone(62, 48, 'sine', 0.06, 0.008, 0.1, now + 0.17);
            }
        } else {
            this._heartbeatTimer = 0.25;
        }

        if (!this._bgmEnabled) return;

        const state = computeBrickBgmState(isPlaying, flowActive, lowMovesDanger, combo, clearProgress);
        this._bgmStepTimer -= dt;
        if (this._bgmStepTimer > 0) return;
        this._bgmStepTimer = state.stepInterval;

        const step = this._bgmStepIdx % 64;
        const bar = Math.floor(step / 8);
        const beatInBar = step % 8;
        const chord = BGM_CHORDS[bar % BGM_CHORDS.length];
        const now = this._ctx!.currentTime;
        const lift = state.pitchLift;

        // Stem 1: Warm Rhodes Chord on beat 0 & gentle comp on beat 4
        if (beatInBar === 0 || (beatInBar === 4 && isPlaying)) {
            const gain = beatInBar === 0 ? 0.048 : 0.032;
            for (let i = 1; i < chord.length; i++) {
                this._bgmNote(chord[i] * lift, 'sine', gain, 0.02, state.stepInterval * 2.6, now);
            }
        }

        // Stem 2: Plucked Acoustic Wood-Bass
        if (beatInBar === 0 || (state.bassBounce && beatInBar === 4)) {
            this._bgmNote(chord[0] * lift, 'triangle', 0.085, 0.008, state.stepInterval * 1.5, now);
        }

        // Stem 3: Cozy Kalimba / Marimba Motif
        const motif = bar % 2 === 0 ? MELODY_MOTIF_A : MELODY_MOTIF_B;
        const noteIdx = motif[beatInBar];
        if (noteIdx >= 0 && noteIdx < chord.length) {
            this._bgmNote(chord[noteIdx] * 2 * lift, 'sine', 0.045, 0.005, state.stepInterval * 1.25, now);
        }

        // Stem 4: Woodblock / Shaker Percussion & Soft Felt Kick
        if (state.percGain > 0.05 && beatInBar % 2 === 1) {
            this._bgmShaker(0.022 * state.percGain, now);
        }
        if (state.kickEnabled && (beatInBar === 0 || beatInBar === 4)) {
            this._bgmKick(0.075, now);
        }

        // Stem 5: Glockenspiel Sparkle Layer during High Combo / Golden Flow!
        if (state.glockGain > 0.05 && (beatInBar === 2 || beatInBar === 6)) {
            const gHz = chord[(beatInBar === 2 ? 3 : 2) % chord.length] * 4 * lift;
            this._bgmNote(gHz, 'sine', 0.03 * state.glockGain, 0.003, state.stepInterval * 1.1, now);
        }

        this._bgmStepIdx = (this._bgmStepIdx + 1) % 64;
    }

    private _ready(requireRunning = false): boolean {
        if (this._muted || this._adPaused) return false;
        if (!this._ctx || !this._master) {
            if (requireRunning) return false;
            this.unlock();
        }
        if (!this._ctx || !this._master) return false;
        const st = this._ctx.state as string | undefined;
        if (st === 'closed') return false;
        if (st && st !== 'running') {
            this._safeResume(this._ctx);
            if (requireRunning) return false;
        }
        return true;
    }

    private _tone(
        startHz: number,
        endHz: number,
        type: OscillatorType,
        peakGain: number,
        attackSec: number,
        decaySec: number,
        startTime: number
    ): void {
        if (!this._ctx || !this._master) return;
        try {
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = type;
            const safeStart = Math.max(30, startHz);
            const endT = startTime + attackSec + decaySec;
            this._safeSetValue(osc.frequency, safeStart, startTime);
            if (Math.abs(endHz - startHz) > 0.5) {
                this._safeExpRamp(osc.frequency, Math.max(30, endHz), endT);
            }
            this._safeSetValue(g.gain, 0.0001, startTime);
            this._safeLinearRamp(g.gain, Math.max(0.0002, peakGain), startTime + attackSec);
            this._safeExpRamp(g.gain, 0.0001, endT);
            osc.connect(g);
            g.connect(this._master);
            osc.onended = () => {
                try {
                    osc.disconnect();
                    g.disconnect();
                } catch {
                    // ignore
                }
            };
            osc.start(startTime);
            osc.stop(endT + 0.02);
        } catch {
            // ignore minimal runtime audio node quirks
        }
    }

    private _filteredNoise(
        startHz: number,
        endHz: number,
        filterType: BiquadFilterType,
        peakGain: number,
        durSec: number,
        startTime: number,
        qValue = 1.6
    ): void {
        if (!this._ctx || !this._master || !this._noiseBuffer) return;
        try {
            const src = this._ctx.createBufferSource();
            src.buffer = this._noiseBuffer;
            const g = this._ctx.createGain();
            this._safeSetValue(g.gain, Math.max(0.0002, peakGain), startTime);
            this._safeExpRamp(g.gain, 0.0001, startTime + durSec);

            let flt: BiquadFilterNode | null = null;
            if (typeof this._ctx.createBiquadFilter === 'function') {
                try {
                    flt = this._ctx.createBiquadFilter();
                    flt.type = filterType;
                    this._safeSetValue(flt.Q, qValue, startTime);
                    this._safeSetValue(flt.frequency, startHz, startTime);
                    if (Math.abs(endHz - startHz) > 10) {
                        this._safeExpRamp(flt.frequency, Math.max(80, endHz), startTime + durSec);
                    }
                    src.connect(flt);
                    flt.connect(g);
                } catch {
                    flt = null;
                    src.connect(g);
                }
            } else {
                src.connect(g);
            }
            g.connect(this._master);
            src.onended = () => {
                try {
                    src.disconnect();
                    flt?.disconnect();
                    g.disconnect();
                } catch {
                    // ignore
                }
            };
            src.start(startTime);
            src.stop(startTime + durSec + 0.01);
        } catch {
            // ignore minimal runtime noise quirks
        }
    }

    private _bgmNote(hz: number, type: OscillatorType, peak: number, attack: number, decay: number, t: number): void {
        if (!this._ctx || !this._bgmBus) return;
        try {
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = type;
            this._safeSetValue(osc.frequency, Math.max(30, hz), t);
            this._safeSetValue(g.gain, 0.0001, t);
            this._safeLinearRamp(g.gain, Math.max(0.0002, peak), t + attack);
            this._safeExpRamp(g.gain, 0.0001, t + attack + decay);
            osc.connect(g);
            g.connect(this._bgmBus);
            osc.onended = () => {
                try {
                    osc.disconnect();
                    g.disconnect();
                } catch {
                    // ignore
                }
            };
            osc.start(t);
            osc.stop(t + attack + decay + 0.02);
        } catch {
            // ignore
        }
    }

    private _bgmKick(peak: number, t: number): void {
        if (!this._ctx || !this._bgmBus) return;
        try {
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = 'sine';
            this._safeSetValue(osc.frequency, 112, t);
            this._safeExpRamp(osc.frequency, 46, t + 0.09);
            this._safeSetValue(g.gain, Math.max(0.0002, peak), t);
            this._safeExpRamp(g.gain, 0.0001, t + 0.11);
            osc.connect(g);
            g.connect(this._bgmBus);
            osc.onended = () => {
                try {
                    osc.disconnect();
                    g.disconnect();
                } catch {
                    // ignore
                }
            };
            osc.start(t);
            osc.stop(t + 0.13);
        } catch {
            // ignore
        }
    }

    private _bgmShaker(peak: number, t: number): void {
        if (!this._ctx || !this._bgmBus || !this._noiseBuffer) return;
        try {
            const src = this._ctx.createBufferSource();
            src.buffer = this._noiseBuffer;
            const g = this._ctx.createGain();
            this._safeSetValue(g.gain, Math.max(0.0002, peak), t);
            this._safeExpRamp(g.gain, 0.0001, t + 0.045);
            let flt: BiquadFilterNode | null = null;
            if (typeof this._ctx.createBiquadFilter === 'function') {
                try {
                    flt = this._ctx.createBiquadFilter();
                    flt.type = 'highpass';
                    this._safeSetValue(flt.frequency, 4800, t);
                    src.connect(flt);
                    flt.connect(g);
                } catch {
                    flt = null;
                    src.connect(g);
                }
            } else {
                src.connect(g);
            }
            g.connect(this._bgmBus);
            src.onended = () => {
                try {
                    src.disconnect();
                    flt?.disconnect();
                    g.disconnect();
                } catch {
                    // ignore
                }
            };
            src.start(t);
            src.stop(t + 0.055);
        } catch {
            // ignore
        }
    }
}
