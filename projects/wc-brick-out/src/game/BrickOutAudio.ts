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

export class BrickOutAudio {
    private _ctx: AudioContext | null = null;
    private _master: GainNode | null = null;
    private _bgmBus: GainNode | null = null;
    private _bgmFilter: BiquadFilterNode | null = null;
    private _noiseBuffer: AudioBuffer | null = null;

    private _muted = false;
    private _bgmEnabled = true;
    private _adPaused = false;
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
        this._syncMaster();
    }

    public setBgmEnabled(enabled: boolean): void {
        this._bgmEnabled = enabled;
        if (this._bgmBus && this._ctx) {
            this._bgmBus.gain.setTargetAtTime(enabled ? 0.34 : 0.0001, this._ctx.currentTime, 0.08);
        }
    }

    public setAdPaused(paused: boolean): void {
        this._adPaused = paused;
        this._syncMaster();
    }

    private _syncMaster(): void {
        if (!this._master || !this._ctx) return;
        const target = this._muted || this._adPaused ? 0.0001 : 0.88;
        this._master.gain.setTargetAtTime(target, this._ctx.currentTime, 0.025);
    }

    public unlock(): void {
        if (typeof window === 'undefined') return;
        const AC =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AC) return;

        if (!this._ctx) {
            try {
                this._ctx = new AC();
                const comp = this._ctx.createDynamicsCompressor();
                comp.threshold.value = -14;
                comp.knee.value = 18;
                comp.ratio.value = 5;
                comp.attack.value = 0.004;
                comp.release.value = 0.14;

                this._master = this._ctx.createGain();
                this._master.gain.value = this._muted ? 0.0001 : 0.88;

                this._bgmFilter = this._ctx.createBiquadFilter();
                this._bgmFilter.type = 'lowpass';
                this._bgmFilter.frequency.value = 16500;
                this._bgmFilter.Q.value = 0.7;

                this._bgmBus = this._ctx.createGain();
                this._bgmBus.gain.value = this._bgmEnabled ? 0.34 : 0.0001;

                this._bgmBus.connect(this._bgmFilter);
                this._bgmFilter.connect(this._master);
                this._master.connect(comp);
                comp.connect(this._ctx.destination);

                // Pre-bake 0.35s soft noise buffer during title gesture (zero runtime audio allocation spikes!)
                const sr = this._ctx.sampleRate;
                const len = Math.floor(sr * 0.35);
                this._noiseBuffer = this._ctx.createBuffer(1, len, sr);
                const ch = this._noiseBuffer.getChannelData(0);
                for (let i = 0; i < len; i++) {
                    ch[i] = (Math.random() * 2 - 1) * 0.65;
                }
            } catch {
                this._ctx = null;
            }
        }
        if (this._ctx && this._ctx.state === 'suspended') {
            this._ctx.resume().catch(() => {});
        }
    }

    /** Momentarily muffles BGM cutoff on blocked bump or heavy impact (`game-feel-polish` §5.1) */
    public duckBgmLowpass(cutoffHz = 560, holdSec = 0.22): void {
        if (!this._ctx || !this._bgmFilter) return;
        const now = this._ctx.currentTime;
        this._bgmFilter.frequency.cancelScheduledValues(now);
        this._bgmFilter.frequency.setTargetAtTime(cutoffHz, now, 0.015);
        this._bgmFilter.frequency.setTargetAtTime(16500, now + holdSec, 0.14);
    }

    /** Momentarily dips BGM volume before heavy smash / chokepoint burst (`combat-and-controls` §1.3) */
    private _duckBgmGain(factor = 0.45, holdSec = 0.13): void {
        if (!this._ctx || !this._bgmBus || !this._bgmEnabled) return;
        const now = this._ctx.currentTime;
        this._bgmBus.gain.cancelScheduledValues(now);
        this._bgmBus.gain.setTargetAtTime(0.34 * factor, now, 0.012);
        this._bgmBus.gain.setTargetAtTime(0.34, now + holdSec, 0.12);
    }

    /** Instant 0ms tactile ABS plastic finger-down press click (crisp mechanical keycap switch feel!) */
    public playBrickPress(): void {
        if (!this._ready()) return;
        const now = this._ctx!.currentTime;
        const jitter = 1 + (Math.random() - 0.5) * 0.04;
        this._tone(1580 * jitter, 920 * jitter, 'sine', 0.11, 0.001, 0.022, now);
        this._tone(340 * jitter, 205 * jitter, 'triangle', 0.13, 0.001, 0.036, now);
        this._filteredNoise(2600 * jitter, 1800 * jitter, 'bandpass', 0.06, 0.018, now);
    }

    /**
     * Signature Shredder Gate Gear-Ratchet ASMR Crunch!
     * Fires per stud row/column as the LEGO block feeds into the glowing shredder blade.
     */
    public playShredStudCrunch(studIndex: number, totalStuds: number, combo: number): void {
        if (!this._ready()) return;
        const now = this._ctx!.currentTime;
        const jitter = 1 + (Math.random() - 0.5) * 0.05;
        const stepLift = 1 + (studIndex - 1) * 0.095 + Math.min(0.42, combo * 0.03);

        // 3 rapid crisp ABS/ceramic crunch grains ("ka-la-pa!")
        for (let gIdx = 0; gIdx < 3; gIdx++) {
            const t = now + gIdx * 0.012;
            const centerHz = (2250 + gIdx * 680) * stepLift * jitter;
            this._filteredNoise(centerHz, centerHz * 1.3, 'bandpass', 0.14, 0.028, t);
        }
        // Meaty tactile shredder gear tooth thump (replaces phone vibration with crisp audio punch!)
        this._tone(380 * stepLift * jitter, 165 * jitter, 'triangle', 0.19, 0.001, 0.048, now);
        this._tone(128 * jitter, 58 * jitter, 'sine', 0.16, 0.001, 0.052, now);

        // Final tail-stud exit pop + crystal glass chime sparkle
        if (studIndex >= totalStuds) {
            const scaleIdx = Math.min(PENTATONIC_HZ.length - 1, Math.max(0, combo));
            const sparkleHz = PENTATONIC_HZ[scaleIdx] * 2;
            this._tone(sparkleHz, sparkleHz * 1.04, 'sine', 0.11, 0.002, 0.13, now + 0.016);
            this._tone(sparkleHz * 1.5, sparkleHz * 1.5, 'triangle', 0.055, 0.002, 0.11, now + 0.028);
        }
    }

    /**
     * 5-Layer Juicy Slide-Out Satisfaction Engine (ZERO vibration needed!):
     * 1. Punchy sub-bass kinetic thump
     * 2. Addictive candy-suction "BLOOP-POP!" release chirp
     * 3. Silky high-speed slipstream track whoosh
     * 4. Escalating 2-octave pentatonic marimba + harmonic shimmer
     * 5. Timed Rapid-Chain (<0.95s) rhythmic snap & sparkle overtone!
     */
    public playBrickSlideOut(combo: number, cellCount = 2, rapidChain = 1): void {
        if (!this._ready()) return;
        const ctx = this._ctx!;
        const now = ctx.currentTime;

        const jitter = 1 + (Math.random() - 0.5) * 0.03;
        const scaleIdx = Math.min(PENTATONIC_HZ.length - 1, Math.max(0, combo - 1));
        const noteHz = PENTATONIC_HZ[scaleIdx] * jitter;
        const comboBoost = Math.min(1, (combo - 1) / 8);
        const rapidLift = Math.min(0.28, Math.max(0, rapidChain - 1) * 0.055);

        // Layer 1: Visceral Sub-Bass Launch Kick (physical punch without buzzing phone!)
        const kickStart = Math.max(118, 152 - cellCount * 8) * jitter;
        this._tone(kickStart, 48, 'sine', 0.27 + comboBoost * 0.07, 0.002, 0.092, now);
        this._tone(kickStart * 1.45, kickStart * 0.72, 'triangle', 0.16, 0.002, 0.072, now);

        // Layer 2: Signature Juicy Suction "BLOOP-POP!" Chirp
        const popStart = (240 + comboBoost * 95) * (1 + rapidLift) * jitter;
        const popEnd = popStart * 2.45;
        this._tone(popStart, popEnd, 'sine', 0.19, 0.002, 0.044, now + 0.005);

        // Layer 3: Crisp Silky Track Glide Whoosh (brighter on rapid chain!)
        this._filteredNoise(
            820 * (1 + rapidLift),
            (2800 + comboBoost * 900) * (1 + rapidLift),
            'bandpass',
            0.105 + Math.min(0.05, rapidLift * 0.2),
            0.105,
            now + 0.008
        );

        // Layer 4: Ascending 2-Octave Pentatonic Marimba + Progressive Harmonic Layers
        this._tone(noteHz, noteHz * 1.003, 'sine', 0.25, 0.002, 0.19, now + 0.01);
        this._tone(noteHz * 2, noteHz * 2, 'triangle', 0.08, 0.002, 0.09, now + 0.01);

        if (combo >= 3) {
            // Warm harmonic 5th shimmer
            this._tone(noteHz * 1.498, noteHz * 1.502, 'sine', 0.10, 0.004, 0.22, now + 0.02);
        }
        if (combo >= 5) {
            // Sparkling crystal glass-bell octave chime
            this._tone(noteHz * 2.0, noteHz * 2.01, 'sine', 0.09, 0.003, 0.25, now + 0.028);
        }
        if (combo >= 7) {
            // Euphoric 9th overdrive shimmer
            this._tone(noteHz * 2.245, noteHz * 2.25, 'sine', 0.075, 0.004, 0.28, now + 0.04);
        }

        // Layer 5: Timed Rapid-Chain Rhythmic Finger-Snap & Fast Sparkle!
        if (rapidChain >= 2) {
            this._filteredNoise(3200 * (1 + rapidLift), 5200 * (1 + rapidLift), 'highpass', 0.11, 0.032, now + 0.015);
            this._tone(1180 * (1 + rapidLift), 760, 'triangle', 0.10, 0.001, 0.028, now + 0.015);
        }
        if (rapidChain >= 4) {
            const fastBell = Math.min(3520, noteHz * 1.5);
            this._tone(fastBell, fastBell * 1.25, 'sine', 0.095, 0.002, 0.14, now + 0.035);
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

    /** Crisp woody clack + metallic ping if hitting stone pillar or brass gate wall */
    public playBlockedBump(hitObstacle: boolean, hitClosedGate: boolean): void {
        if (!this._ready()) return;
        const now = this._ctx!.currentTime;
        const jitter = 1 + (Math.random() - 0.5) * 0.06;

        // Low wood knock
        this._tone(220 * jitter, 102 * jitter, 'triangle', 0.22, 0.002, 0.08, now);
        // High transient wood clack
        this._filteredNoise(1800, 1400, 'bandpass', 0.1, 0.04, now);

        if (hitObstacle || hitClosedGate) {
            const metalHz = hitClosedGate ? 1320 : 880;
            this._tone(metalHz * jitter, metalHz * 0.96, 'sine', 0.09, 0.001, 0.11, now + 0.008);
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
        if (!this._ready()) return;

        // Subtle warm low-move lub-dub heartbeat when <= 2 moves left (non-intrusive tension!)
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

    private _ready(): boolean {
        return Boolean(this._ctx && this._master && !this._muted && !this._adPaused && this._ctx.state === 'running');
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
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(Math.max(30, startHz), startTime);
        if (Math.abs(endHz - startHz) > 0.5) {
            osc.frequency.exponentialRampToValueAtTime(Math.max(30, endHz), startTime + attackSec + decaySec);
        }
        g.gain.setValueAtTime(0.0001, startTime);
        g.gain.linearRampToValueAtTime(peakGain, startTime + attackSec);
        g.gain.exponentialRampToValueAtTime(0.0001, startTime + attackSec + decaySec);
        osc.connect(g);
        g.connect(this._master);
        osc.start(startTime);
        osc.stop(startTime + attackSec + decaySec + 0.02);
    }

    private _filteredNoise(
        startHz: number,
        endHz: number,
        filterType: BiquadFilterType,
        peakGain: number,
        durSec: number,
        startTime: number
    ): void {
        if (!this._ctx || !this._master || !this._noiseBuffer) return;
        const src = this._ctx.createBufferSource();
        src.buffer = this._noiseBuffer;
        const flt = this._ctx.createBiquadFilter();
        flt.type = filterType;
        flt.Q.value = 1.6;
        flt.frequency.setValueAtTime(startHz, startTime);
        if (Math.abs(endHz - startHz) > 10) {
            flt.frequency.exponentialRampToValueAtTime(Math.max(80, endHz), startTime + durSec);
        }
        const g = this._ctx.createGain();
        g.gain.setValueAtTime(peakGain, startTime);
        g.gain.exponentialRampToValueAtTime(0.0001, startTime + durSec);
        src.connect(flt);
        flt.connect(g);
        g.connect(this._master);
        src.start(startTime);
        src.stop(startTime + durSec + 0.01);
    }

    private _bgmNote(hz: number, type: OscillatorType, peak: number, attack: number, decay: number, t: number): void {
        if (!this._ctx || !this._bgmBus) return;
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(hz, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(peak, t + attack);
        g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
        osc.connect(g);
        g.connect(this._bgmBus);
        osc.start(t);
        osc.stop(t + attack + decay + 0.02);
    }

    private _bgmKick(peak: number, t: number): void {
        if (!this._ctx || !this._bgmBus) return;
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(112, t);
        osc.frequency.exponentialRampToValueAtTime(46, t + 0.09);
        g.gain.setValueAtTime(peak, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
        osc.connect(g);
        g.connect(this._bgmBus);
        osc.start(t);
        osc.stop(t + 0.13);
    }

    private _bgmShaker(peak: number, t: number): void {
        if (!this._ctx || !this._bgmBus || !this._noiseBuffer) return;
        const src = this._ctx.createBufferSource();
        src.buffer = this._noiseBuffer;
        const flt = this._ctx.createBiquadFilter();
        flt.type = 'highpass';
        flt.frequency.value = 4800;
        const g = this._ctx.createGain();
        g.gain.setValueAtTime(peak, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
        src.connect(flt);
        flt.connect(g);
        g.connect(this._bgmBus);
        src.start(t);
        src.stop(t + 0.055);
    }
}
