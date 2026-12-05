import { IDisposable } from '../interfaces/IDisposable';

export type SynthProfile = 'guofeng' | 'mining' | 'neon';

interface WindowWithAudio extends Window {
    webkitAudioContext?: typeof AudioContext;
}

/**
 * Launch-grade procedural WebAudio synthesizer with Master DynamicsCompressor/Limiter,
 * filtered noise bursts, harmonic layers, UI tactile foley, and combo-escalating scales.
 * Zero external audio files required — keeps MiniGame bundle ultra-lightweight.
 */
export class AudioManager implements IDisposable {
    private _ctx: AudioContext | null = null;
    private _master: GainNode | null = null;
    private _bgmGain: GainNode | null = null;
    private _noiseBuffer: AudioBuffer | null = null;
    private _muted = false;
    private _bgmMuted = false;
    private _bgmIntensity: 0 | 1 | 2 = 0;
    private _bgmTimer: ReturnType<typeof setInterval> | null = null;
    private _bgmStep = 0;
    private _bgmSuspendedByBg = false;
    private _profile: SynthProfile = 'guofeng';
    private _lastHitTime = 0;
    private _lastShatterTime = 0;
    private _lastPickupTime = 0;

    private static readonly SCALES: Record<SynthProfile, number[]> = {
        // D Major Pentatonic (Guofeng Guzheng / Jade chime)
        guofeng: [293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66],
        // C Lydian (Bright crystalline mineral chime)
        mining: [261.63, 293.66, 329.63, 369.99, 392.0, 440.0, 493.88, 523.25, 587.33, 659.25, 739.99],
        // A Minor Synthwave / Electro
        neon: [220.0, 261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0],
    };

    public get muted(): boolean {
        return this._muted;
    }

    public get bgmMuted(): boolean {
        return this._bgmMuted;
    }

    public setMuted(muted: boolean): void {
        this._muted = muted;
        this._syncBgmGain();
    }

    public setBgmMuted(muted: boolean): void {
        this._bgmMuted = muted;
        this._syncBgmGain();
    }

    public toggleMute(): boolean {
        this._muted = !this._muted;
        this._syncBgmGain();
        return this._muted;
    }

    public setBgmIntensity(intensity: 0 | 1 | 2): void {
        this._bgmIntensity = intensity;
    }

    public setBackgroundPaused(paused: boolean): void {
        this._bgmSuspendedByBg = paused;
        this._syncBgmGain();
    }

    public setProfile(profile: SynthProfile): void {
        this._profile = profile;
    }

    public unlock(): void {
        const ctx = this._ensureContext();
        if (ctx && ctx.state === 'suspended') {
            ctx.resume().catch(() => {
                // Retry on next gesture
            });
        }
        this.startBgm();
    }

    public startBgm(): void {
        if (this._bgmTimer !== null || typeof setInterval === 'undefined') return;
        this._bgmTimer = setInterval(() => this._tickBgm(), 165);
    }

    public stopBgm(): void {
        if (this._bgmTimer !== null) {
            clearInterval(this._bgmTimer);
            this._bgmTimer = null;
        }
    }

    private _syncBgmGain(): void {
        if (!this._bgmGain || !this._ctx) return;
        const target = this._muted || this._bgmMuted || this._bgmSuspendedByBg ? 0.0001 : 0.2;
        this._bgmGain.gain.setTargetAtTime(target, this._ctx.currentTime, 0.08);
    }

    private _tickBgm(): void {
        if (this._muted || this._bgmMuted || this._bgmSuspendedByBg) return;
        const ctx = this._ctx;
        if (!ctx || ctx.state !== 'running' || !this._bgmGain) return;

        const step = this._bgmStep++;
        const scale = AudioManager.SCALES[this._profile];
        const intensity = this._bgmIntensity;
        const now = ctx.currentTime;

        // Pattern varies by game profile (Guofeng pentatonic harp, Mining subterranean pulse, Neon cyber arp)
        const playBgmVoice = (freq: number, dur: number, type: OscillatorType, vol: number) => {
            if (!this._ctx || !this._bgmGain) return;
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(freq, now);
            g.gain.setValueAtTime(0.0008, now);
            g.gain.linearRampToValueAtTime(vol, now + 0.018);
            g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
            osc.connect(g);
            g.connect(this._bgmGain);
            osc.start(now);
            osc.stop(now + dur + 0.02);
        };

        if (this._profile === 'guofeng') {
            const melody = [0, -1, 2, -1, 4, 3, 2, -1, 5, -1, 4, 2, 1, -1, 0, -1];
            const idx = melody[step % melody.length];
            if (idx >= 0 && (intensity >= 1 || step % 2 === 0)) {
                playBgmVoice(scale[idx] * (intensity === 2 ? 1.5 : 1), 0.36, 'triangle', intensity === 0 ? 0.22 : 0.3);
            }
            if (intensity >= 1 && step % 4 === 0) {
                playBgmVoice(scale[0] * 0.5, 0.42, 'sine', 0.28);
            }
            if (intensity === 2 && step % 2 === 1) {
                this._playNoise(0.03, 2600, 'bandpass', 0.035);
            }
        } else if (this._profile === 'mining') {
            const bass = [0, -1, 0, -1, 2, -1, 3, -1, 4, -1, 3, -1, 2, -1, 1, -1];
            const bIdx = bass[step % bass.length];
            if (bIdx >= 0 && (intensity >= 1 || step % 4 === 0)) {
                playBgmVoice(scale[bIdx] * 0.5, 0.28, 'sine', 0.34);
            }
            if (intensity >= 1 && step % 4 === 2) {
                const hi = scale[(step / 2) % 6] * 1.5;
                playBgmVoice(hi, 0.2, 'triangle', 0.18);
            }
            if (intensity === 2 && step % 2 === 0) {
                this._playNoise(0.025, 4800, 'highpass', 0.03);
            }
        } else {
            // Neon synthwave arpeggio
            const arp = [0, 2, 4, 7, 4, 2, 5, 7];
            if (intensity >= 1 || step % 2 === 0) {
                const note = scale[arp[step % arp.length]] * (intensity === 2 ? 1.0 : 0.5);
                playBgmVoice(note, 0.19, intensity === 2 ? 'sawtooth' : 'triangle', intensity === 2 ? 0.16 : 0.22);
            }
            if (intensity >= 1 && step % 4 === 0) {
                playBgmVoice(scale[0] * 0.25, 0.3, 'sine', 0.36);
            }
            if (intensity === 2 && step % 2 === 1) {
                this._playNoise(0.022, 6000, 'highpass', 0.032);
            }
        }
    }

    private _ensureContext(): AudioContext | null {
        if (this._muted || typeof window === 'undefined') return null;
        if (!this._ctx) {
            const Ctor = window.AudioContext || (window as WindowWithAudio).webkitAudioContext;
            if (!Ctor) return null;
            try {
                this._ctx = new Ctor();
                const comp = this._ctx.createDynamicsCompressor();
                comp.threshold.value = -16;
                comp.knee.value = 18;
                comp.ratio.value = 6;
                comp.attack.value = 0.003;
                comp.release.value = 0.14;

                const master = this._ctx.createGain();
                master.gain.value = 0.72;
                master.connect(comp);
                comp.connect(this._ctx.destination);
                this._master = master;

                const bgmGain = this._ctx.createGain();
                bgmGain.gain.value = this._muted || this._bgmMuted ? 0.0001 : 0.2;
                bgmGain.connect(master);
                this._bgmGain = bgmGain;

                // Pre-generate 0.35s white noise buffer for crisp stone crack / electric crackle / sword whoosh
                const len = Math.floor(this._ctx.sampleRate * 0.35);
                const buf = this._ctx.createBuffer(1, len, this._ctx.sampleRate);
                const data = buf.getChannelData(0);
                for (let i = 0; i < len; i++) {
                    data[i] = Math.random() * 2 - 1;
                }
                this._noiseBuffer = buf;
            } catch {
                return null;
            }
        }
        return this._ctx;
    }

    private _playNoise(
        duration: number,
        filterFreq: number,
        filterType: BiquadFilterType,
        volume: number,
        delay = 0
    ): void {
        const ctx = this._ctx;
        if (!ctx || !this._master || !this._noiseBuffer) return;
        const t0 = ctx.currentTime + delay;
        const src = ctx.createBufferSource();
        src.buffer = this._noiseBuffer;

        const filter = ctx.createBiquadFilter();
        filter.type = filterType;
        filter.frequency.setValueAtTime(filterFreq, t0);
        filter.Q.value = 1.4;

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(volume, t0);
        gain.gain.exponentialRampToValueAtTime(0.0008, t0 + duration);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(this._master);
        src.start(t0);
        src.stop(t0 + duration + 0.01);
    }

    private _playTone(
        freqStart: number,
        freqEnd: number,
        duration: number,
        type: OscillatorType,
        volume: number,
        delay = 0
    ): void {
        const ctx = this._ctx;
        if (!ctx || !this._master) return;
        const t0 = ctx.currentTime + delay;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = type;
        osc.frequency.setValueAtTime(Math.max(30, freqStart), t0);
        if (Math.abs(freqEnd - freqStart) > 0.5) {
            osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), t0 + duration);
        }

        gain.gain.setValueAtTime(0.0008, t0);
        gain.gain.linearRampToValueAtTime(volume, t0 + Math.min(0.008, duration * 0.2));
        gain.gain.exponentialRampToValueAtTime(0.0008, t0 + duration);

        osc.connect(gain);
        gain.connect(this._master);
        osc.start(t0);
        osc.stop(t0 + duration + 0.015);
    }

    /** Layered hit sound with combo-climbing pitch + theme-distinct attack transient */
    public playHit(combo = 0, isCrit = false): void {
        const ctx = this._ensureContext();
        if (!ctx) return;
        const now = ctx.currentTime;
        if (now - this._lastHitTime < 0.024) return;
        this._lastHitTime = now;

        const scale = AudioManager.SCALES[this._profile];
        const idx = Math.min(scale.length - 1, Math.floor(combo / 3) % scale.length);
        const octaveBoost = combo >= 45 ? 1.5 : combo >= 20 ? 1.25 : 1;
        const baseFreq = scale[idx] * octaveBoost * (isCrit ? 1.25 : 1);

        if (this._profile === 'guofeng') {
            // Crisp bamboo/sword pluck + subtle metallic harmonic
            this._playTone(baseFreq, baseFreq * 0.84, isCrit ? 0.11 : 0.06, 'triangle', isCrit ? 0.14 : 0.08);
            this._playTone(baseFreq * 2.02, baseFreq * 1.98, 0.055, 'sine', isCrit ? 0.075 : 0.035);
            if (isCrit) {
                this._playNoise(0.045, 3200, 'bandpass', 0.08);
            }
        } else if (this._profile === 'mining') {
            // Crisp crystalline pick/laser tap + bright metallic overtone
            this._playTone(baseFreq * 1.15, baseFreq * 0.78, isCrit ? 0.1 : 0.055, 'sine', isCrit ? 0.14 : 0.08);
            this._playTone(baseFreq * 2.5, baseFreq * 2.2, 0.04, 'triangle', isCrit ? 0.065 : 0.03);
            this._playNoise(0.03, 4400, 'highpass', isCrit ? 0.06 : 0.028);
        } else {
            // Electric arc snap + detuned cyber zap
            this._playTone(baseFreq * 1.1, baseFreq * 1.65, isCrit ? 0.095 : 0.055, 'sawtooth', isCrit ? 0.095 : 0.055);
            this._playTone(baseFreq * 0.5, baseFreq * 0.85, 0.05, 'triangle', 0.05);
            this._playNoise(0.038, 5200, 'bandpass', isCrit ? 0.085 : 0.042);
        }
    }

    /** Multi-layered kill/shatter burst with punchy low thump + crisp crack + melodic reward note */
    public playShatter(combo = 0, highValue = false): void {
        const ctx = this._ensureContext();
        if (!ctx) return;
        const now = ctx.currentTime;
        if (!highValue && now - this._lastShatterTime < 0.03) return;
        this._lastShatterTime = now;

        const scale = AudioManager.SCALES[this._profile];
        const freq = scale[(combo + 2) % scale.length] * (highValue ? 1.5 : 1.0);

        // Sub punch for visceral physical impact
        this._playTone(highValue ? 150 : 120, 44, highValue ? 0.16 : 0.09, 'sine', highValue ? 0.2 : 0.12);

        if (this._profile === 'guofeng') {
            // Crisp ink stone crack + resonant jade fifth
            this._playNoise(highValue ? 0.12 : 0.07, 1900, 'bandpass', highValue ? 0.14 : 0.08);
            this._playTone(freq, freq * 1.02, highValue ? 0.22 : 0.12, 'triangle', highValue ? 0.14 : 0.09);
            if (highValue) {
                this._playTone(freq * 1.5, freq * 1.52, 0.26, 'sine', 0.11, 0.03);
            }
        } else if (this._profile === 'mining') {
            // Crunchy hex fracture + sparkling crystal chord
            this._playNoise(highValue ? 0.13 : 0.075, 2800, 'bandpass', highValue ? 0.14 : 0.085);
            this._playTone(freq, freq * 1.35, highValue ? 0.19 : 0.11, 'triangle', highValue ? 0.13 : 0.085);
            if (highValue) {
                this._playTone(freq * 1.5, freq * 2.0, 0.22, 'sine', 0.1, 0.025);
            }
        } else {
            // Neon overload pop + harmonic spark
            this._playNoise(highValue ? 0.11 : 0.065, 4200, 'highpass', highValue ? 0.12 : 0.075);
            this._playTone(freq * 0.9, freq * 1.8, highValue ? 0.16 : 0.1, 'square', highValue ? 0.085 : 0.055);
            if (highValue) {
                this._playTone(freq * 2, freq * 2.5, 0.2, 'sine', 0.1, 0.02);
            }
        }
    }

    /** Crisp magnetic orb/cube pickup twinkle */
    public playPickup(streak = 0): void {
        const ctx = this._ensureContext();
        if (!ctx) return;
        const now = ctx.currentTime;
        if (now - this._lastPickupTime < 0.035) return;
        this._lastPickupTime = now;

        const scale = AudioManager.SCALES[this._profile];
        const freq = scale[streak % scale.length] * 2;
        this._playTone(freq, freq * 1.18, 0.065, 'sine', 0.055);
    }

    /** Combo milestone fanfare (x10, x25, x50, x100) */
    public playComboMilestone(combo: number): void {
        const ctx = this._ensureContext();
        if (!ctx) return;
        const scale = AudioManager.SCALES[this._profile];
        const baseIdx = Math.min(4, Math.floor(combo / 25));
        const notes = [scale[baseIdx], scale[baseIdx + 2], scale[baseIdx + 4]];
        notes.forEach((n, i) => {
            this._playTone(n * 1.5, n * 1.52, 0.22, 'triangle', 0.1, i * 0.045);
        });
    }

    /** Tactile UI click */
    public playUiClick(): void {
        const ctx = this._ensureContext();
        if (!ctx) return;
        this._playTone(620, 880, 0.045, 'triangle', 0.075);
        this._playNoise(0.02, 3600, 'highpass', 0.03);
    }

    /** Soft muted thud when tapping unaffordable/locked node */
    public playUiError(): void {
        const ctx = this._ensureContext();
        if (!ctx) return;
        this._playTone(170, 115, 0.09, 'triangle', 0.09);
    }

    /** Focus burst / slash release / pulse trigger */
    public playBurst(): void {
        const ctx = this._ensureContext();
        if (!ctx) return;
        this._playTone(220, 680, 0.18, 'triangle', 0.12);
        this._playNoise(0.14, 2400, 'bandpass', 0.11);
    }

    /** Urgent final-seconds countdown tick */
    public playTimerTick(secsLeft: number): void {
        const ctx = this._ensureContext();
        if (!ctx) return;
        const freq = secsLeft <= 2 ? 980 : 760;
        this._playTone(freq, freq * 0.92, 0.06, 'sine', 0.08);
    }

    /** Star-map upgrade purchase chime (climbs pitch on rapid hold-buy) */
    public playUpgrade(level = 1): void {
        const ctx = this._ensureContext();
        if (!ctx) return;
        const scale = AudioManager.SCALES[this._profile];
        const f1 = scale[level % scale.length];
        const f2 = f1 * 1.5;
        const f3 = f1 * 2.0;

        this._playTone(f1, f1 * 1.01, 0.15, 'triangle', 0.12, 0);
        this._playTone(f2, f2 * 1.01, 0.18, 'triangle', 0.11, 0.04);
        this._playTone(f3, f3 * 1.02, 0.22, 'sine', 0.08, 0.08);
    }

    /** Overdrive activation swell */
    public playOverdrive(): void {
        const ctx = this._ensureContext();
        if (!ctx) return;
        this._playTone(160, 640, 0.36, 'sawtooth', 0.11);
        this._playTone(320, 960, 0.4, 'triangle', 0.12, 0.04);
        this._playNoise(0.28, 3000, 'bandpass', 0.12);
    }

    /** Wave clear shimmer */
    public playWaveClear(): void {
        const ctx = this._ensureContext();
        if (!ctx) return;
        const scale = AudioManager.SCALES[this._profile];
        [0, 2, 4, 6].forEach((idx, i) => {
            this._playTone(scale[idx], scale[idx] * 1.01, 0.22, 'sine', 0.09, i * 0.05);
        });
    }

    /** Heavy boss core break / victory chord */
    public playBossBreak(): void {
        const ctx = this._ensureContext();
        if (!ctx) return;
        this._playTone(110, 42, 0.42, 'sine', 0.24);
        this._playNoise(0.32, 1600, 'lowpass', 0.18);
        const chord = [196, 293.66, 392, 587.33, 783.99];
        chord.forEach((f, i) => {
            this._playTone(f, f * 1.03, 0.58, i === 0 ? 'sawtooth' : 'triangle', 0.095, i * 0.035);
        });
    }

    /** Prestige singularity collapse sweep */
    public playPrestige(): void {
        const ctx = this._ensureContext();
        if (!ctx) return;
        this._playTone(130, 1240, 0.72, 'sine', 0.16);
        this._playTone(260, 1860, 0.68, 'triangle', 0.1, 0.08);
        this._playNoise(0.35, 2200, 'bandpass', 0.11, 0.2);
    }

    /** Achievement unlocked fanfare */
    public playAchievement(): void {
        const ctx = this._ensureContext();
        if (!ctx) return;
        const scale = AudioManager.SCALES[this._profile];
        [0, 2, 4, 7].forEach((idx, i) => {
            this._playTone(scale[idx] * 1.5, scale[idx] * 1.52, 0.26, 'triangle', 0.12, i * 0.055);
        });
    }

    /** Ultimate R-Skill Domain activation (deep resonant bell / orbital bass / singularity sweep) */
    public playDomainSkill(): void {
        const ctx = this._ensureContext();
        if (!ctx) return;
        if (this._profile === 'guofeng') {
            this._playTone(146.83, 145.0, 0.9, 'sine', 0.22);
            this._playTone(293.66, 294.2, 0.65, 'triangle', 0.14, 0.02);
            this._playTone(440, 587.33, 0.42, 'sine', 0.11, 0.08);
            this._playNoise(0.24, 1800, 'bandpass', 0.12);
        } else if (this._profile === 'mining') {
            this._playTone(110, 48, 0.65, 'sawtooth', 0.16);
            this._playTone(220, 880, 0.48, 'triangle', 0.13, 0.05);
            this._playNoise(0.32, 2600, 'bandpass', 0.14);
        } else {
            this._playTone(180, 1440, 0.55, 'sawtooth', 0.12);
            this._playTone(360, 720, 0.52, 'sine', 0.14, 0.04);
            this._playNoise(0.28, 4200, 'highpass', 0.12);
        }
    }

    /** Interactive Battlefield Mechanism activation (Spirit Bell / Auto Turret / Tesla Pylon) */
    public playMechanismTrigger(): void {
        const ctx = this._ensureContext();
        if (!ctx) return;
        const scale = AudioManager.SCALES[this._profile];
        this._playTone(scale[0] * 0.5, scale[0] * 0.5, 0.55, 'sine', 0.18);
        this._playTone(scale[2], scale[4] * 1.5, 0.34, 'triangle', 0.12, 0.03);
        this._playTone(scale[4] * 2, scale[4] * 2.02, 0.42, 'sine', 0.09, 0.08);
    }

    /** Mythic Roguelite draft pickup chime */
    public playMythicDraft(): void {
        const ctx = this._ensureContext();
        if (!ctx) return;
        const scale = AudioManager.SCALES[this._profile];
        [0, 2, 4, 6, 7].forEach((idx, i) => {
            this._playTone(scale[idx] * 1.5, scale[idx] * 2.0, 0.3, 'triangle', 0.11, i * 0.045);
        });
    }

    /** Crisp anime metallic parry / perfect vent / phase-absorb deflect ring! */
    public playParryDeflect(): void {
        const ctx = this._ensureContext();
        if (!ctx) return;
        this._playTone(1320, 1980, 0.14, 'triangle', 0.18);
        this._playTone(2640, 2480, 0.24, 'sine', 0.13, 0.015);
        this._playTone(180, 65, 0.12, 'sine', 0.18);
        this._playNoise(0.06, 4800, 'highpass', 0.11);
    }

    /** Weak-point / perfect timing execution burst */
    public playWeakPointBreak(): void {
        const ctx = this._ensureContext();
        if (!ctx) return;
        this._playTone(140, 52, 0.24, 'sine', 0.24);
        this._playTone(587.33, 1174.66, 0.2, 'sawtooth', 0.1, 0.01);
        this._playTone(880, 1760, 0.28, 'triangle', 0.12, 0.04);
        this._playNoise(0.16, 2600, 'bandpass', 0.14);
    }

    /** Warning thud when hit by an enemy projectile or overheating */
    public playDamageTaken(): void {
        const ctx = this._ensureContext();
        if (!ctx) return;
        this._playTone(155, 58, 0.22, 'sawtooth', 0.16);
        this._playNoise(0.12, 900, 'lowpass', 0.14);
    }

    public dispose(): void {
        this.stopBgm();
        if (this._ctx) {
            this._ctx.close().catch(() => {});
            this._ctx = null;
            this._master = null;
            this._bgmGain = null;
            this._noiseBuffer = null;
        }
    }
}
