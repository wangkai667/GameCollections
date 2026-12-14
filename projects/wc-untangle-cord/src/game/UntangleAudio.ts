/**
 * 《解开耳机线》 (Tangle Master 2.5D × Audio Patchbay v2.5) — Pure Procedural WebAudio ASMR & Multi-Track Synth Engine.
 * Zero external MP3/WAV assets:
 * - Tactile plug suction plops, magnetic socket ticks, mechanical jack thocks, DJ rotary dial ratchet clicks,
 *   metallic bolt clinks, and climbing pentatonic elastic rope twangs on cascading clears!
 * - Live 6-Stem Procedural Multi-Track Lo-Fi Groove: each cable maps to a musical stem (Kick/Rim, Warm Bass,
 *   Rhodes Chords, Hi-Hat Groove, Pluck Arp, Sparkle Lead) that electrifies live as jacks power on & ropes clear,
 *   driving real-time zero-GC EQ spectrum levels!
 */
import { CordSkinId, getStreakBpm, getStreakFlameTier, SkinThemeId } from './UntangleConfig';

const PENTATONIC_HZ = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];
const COLOR_PICK_RATIOS = [1.0, 1.06, 1.125, 1.189, 1.26, 1.335, 1.414, 1.5];
const BASS_STEP_HZ: Record<number, number> = {
    0: 130.81, // C3
    3: 130.81, // C3
    8: 174.61, // F3
    10: 164.81, // E3
    14: 196.0, // G3
};
const CHORD_STEP_HZ: Record<number, readonly number[]> = {
    0: [261.63, 329.63, 493.88], // Cmaj7
    4: [220.0, 329.63, 392.0], // Am7
    8: [174.61, 261.63, 440.0], // Fmaj7
    12: [196.0, 293.66, 493.88], // G6
};
const ARP_STEP_HZ: Record<number, number> = {
    1: 523.25, // C5
    5: 659.25, // E5
    7: 783.99, // G5
    9: 880.0, // A5
    13: 659.25, // E5
};
const LEAD_STEP_HZ: Record<number, number> = {
    0: 1046.5, // C6
    6: 1174.66, // D6
    12: 1318.51, // E6
};
/** Per-tabletop harmonic key signature so each room has a distinct consonant studio identity! */
const THEME_KEY_MULT: Record<SkinThemeId, number> = {
    toy: 1.0, // C major (bright ceramic studio)
    denim: 0.94387, // B major (warm indie Walkman cassette)
    wood: 0.8909, // Bb major (mellow oak recording booth)
    powerstrip: 1.05946, // Db major (crisp desktop synth)
    djdeck: 1.12246, // D major (punchy night-club turntable)
};

interface MiniGameWebAudioRuntime {
    createWebAudioContext?: () => AudioContext;
}

export class UntangleAudio {
    private _ctx: AudioContext | null = null;
    private _masterOut: AudioNode | null = null;
    private _masterOutCtx: AudioContext | null = null;
    private _musicBus: GainNode | null = null;
    private _musicFilter: BiquadFilterNode | null = null;
    private _musicBusCtx: AudioContext | null = null;
    private _noiseBuf: AudioBuffer | null = null;
    private _sfxMuted = false;
    private _musicMuted = false;
    private _adSuspended = false;
    private _primed = false;
    private _beatAccum = 0;
    private _nextStepTime = 0;
    private _lastAudioClock = -1;
    private _stepIdx = 0;
    /** 0 = crystal clear (0 crossings), 1 = heavily tangled (muffled bad-contact cable!) */
    private _tangleRatio = 0;
    /** Real-time pitch bend in semitones (0..2.2) driven by physical cord pull tension! */
    private _dragBendSemitones = 0;
    /** Read-only telemetry for headless verification & live waveform visualizer */
    public currentFilterHz = 18000;
    public currentBendSemitones = 0;

    /** Live 0..1 pre-allocated EQ visualizer envelopes for the 6 musical stems (zero GC!) */
    public readonly eqLevels: number[] = [0, 0, 0, 0, 0, 0];

    public get muted(): boolean {
        return this._sfxMuted && this._musicMuted;
    }

    public get sfxMuted(): boolean {
        return this._sfxMuted;
    }

    public get musicMuted(): boolean {
        return this._musicMuted;
    }

    public setMuted(muted: boolean): void {
        this._sfxMuted = muted;
        this._musicMuted = muted;
    }

    public setSfxMuted(muted: boolean): void {
        this._sfxMuted = muted;
    }

    public setMusicMuted(muted: boolean): void {
        this._musicMuted = muted;
    }

    private _safeResume(ctx: AudioContext, onRunning?: () => void): void {
        try {
            const st = ctx.state as string;
            if (st === 'running') {
                onRunning?.();
                return;
            }
            if (typeof ctx.resume === 'function') {
                Promise.resolve(ctx.resume())
                    .then(() => {
                        if ((ctx.state as string) === 'running') onRunning?.();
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

    /** Mandatory WeChat IAA & Lifecycle safety: cleanly suspend AudioContext during ads or app backgrounding! */
    public pauseForAdOrBackground(): void {
        this._adSuspended = true;
        this._nextStepTime = 0;
        this._lastAudioClock = -1;
        if (this._ctx) this._safeSuspend(this._ctx);
    }

    public resumeAfterAdOrForeground(): void {
        this._adSuspended = false;
        this._nextStepTime = 0;
        this._lastAudioClock = -1;
        if (this.muted) return;
        if (this._ctx) this._safeResume(this._ctx);
    }

    public unlock(): void {
        if (this.muted || this._adSuspended) return;
        const ctx = this._ensureCtx(true);
        if (!ctx) return;
        const primeNow = () => {
            if (this._primed) return;
            this._primed = true;
            try {
                const buf = ctx.createBuffer(1, 1, ctx.sampleRate || 44100);
                const src = ctx.createBufferSource();
                src.buffer = buf;
                src.connect(this._getMasterOut(ctx));
                src.onended = () => {
                    try {
                        src.disconnect();
                    } catch {
                        // ignore
                    }
                };
                src.start(0);
            } catch {
                // Ignore audio prime fallback on minimal WeChat runtimes
            }
        };
        this._safeResume(ctx, primeNow);
        if ((ctx.state as string) === 'running') {
            primeNow();
        }
    }

    public dispose(): void {
        this._adSuspended = true;
        this._primed = false;
        this._nextStepTime = 0;
        this._lastAudioClock = -1;
        try {
            this._musicBus?.disconnect();
            this._musicFilter?.disconnect();
            this._masterOut?.disconnect();
        } catch {
            // ignore
        }
        try {
            if (this._ctx && typeof this._ctx.close === 'function') {
                Promise.resolve(this._ctx.close()).catch(() => {});
            }
        } catch {
            // ignore
        }
        this._musicBus = null;
        this._musicBusCtx = null;
        this._musicFilter = null;
        this._masterOut = null;
        this._masterOutCtx = null;
        this._noiseBuf = null;
        this._ctx = null;
    }

    private _ensureCtx(allowWhenSfxMuted = false): AudioContext | null {
        if (this._adSuspended) return null;
        if (!allowWhenSfxMuted && this._sfxMuted) return null;
        if (allowWhenSfxMuted && this.muted) return null;
        if (!this._ctx) {
            // 1. Prefer WeChat / Douyin native WebAudioContext (weapp-adapter does NOT polyfill window.AudioContext!)
            const g = globalThis as { wx?: MiniGameWebAudioRuntime; tt?: MiniGameWebAudioRuntime };
            const miniRt = g.wx ?? g.tt;
            if (miniRt && typeof miniRt.createWebAudioContext === 'function') {
                try {
                    this._ctx = miniRt.createWebAudioContext();
                } catch {
                    this._ctx = null;
                }
            }
            // 2. Standard Web fallback
            if (!this._ctx && typeof window !== 'undefined') {
                const Ctor =
                    window.AudioContext ||
                    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
                if (Ctor) {
                    try {
                        this._ctx = new Ctor();
                    } catch {
                        return null;
                    }
                }
            }
            if (!this._ctx) return null;
        }
        if (this._primed && (this._ctx.state as string) !== 'running') {
            this._safeResume(this._ctx);
        }
        return this._ctx;
    }

    /** Routes all SFX & BGM through a master gain + soft limiter to prevent digital clipping on cascade peaks */
    private _getMasterOut(ctx: AudioContext): AudioNode {
        if (this._masterOut && this._masterOutCtx === ctx) {
            return this._masterOut;
        }
        this._masterOutCtx = ctx;
        try {
            const masterGain = ctx.createGain();
            masterGain.gain.setValueAtTime(0.88, ctx.currentTime);
            if (typeof ctx.createDynamicsCompressor === 'function') {
                const comp = ctx.createDynamicsCompressor();
                comp.threshold.setValueAtTime(-10, ctx.currentTime);
                comp.knee.setValueAtTime(14, ctx.currentTime);
                comp.ratio.setValueAtTime(6, ctx.currentTime);
                comp.attack.setValueAtTime(0.003, ctx.currentTime);
                comp.release.setValueAtTime(0.12, ctx.currentTime);
                masterGain.connect(comp);
                comp.connect(ctx.destination);
            } else {
                masterGain.connect(ctx.destination);
            }
            this._masterOut = masterGain;
            return masterGain;
        } catch {
            this._masterOut = ctx.destination;
            return ctx.destination;
        }
    }

    /** Routes all music stems through a dynamic Lowpass DSP Filter (tangle -> muffled bad-contact, clear -> studio Hi-Fi!) */
    private _getMusicBus(ctx: AudioContext): AudioNode {
        if (this._musicBus && this._musicBusCtx === ctx) {
            return this._musicBus;
        }
        this._musicBusCtx = ctx;
        try {
            const bus = ctx.createGain();
            bus.gain.setValueAtTime(1.0, ctx.currentTime);
            const filter = ctx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(this.currentFilterHz, ctx.currentTime);
            filter.Q.setValueAtTime(0.8, ctx.currentTime);
            bus.connect(filter);
            filter.connect(this._getMasterOut(ctx));
            this._musicBus = bus;
            this._musicFilter = filter;
            return bus;
        } catch {
            this._musicBus = null;
            this._musicFilter = null;
            return this._getMasterOut(ctx);
        }
    }

    /**
     * Real-time Audio-Topology Coupling:
     * Maps live crossing density (0..1) to Lowpass cutoff (18kHz studio clarity -> 650Hz muffled bad-contact cable)!
     * Dirty-checked & smoothed via `setTargetAtTime` to avoid 120/s AudioParam flooding & zipper/click pops!
     */
    public setTangleRatio(ratio01: number, instant = false): void {
        const r = Math.max(0, Math.min(1, ratio01));
        const targetHz = 18000 * Math.pow(650 / 18000, r);
        const roundedHz = Math.round(targetHz);
        if (!instant && Math.abs(r - this._tangleRatio) < 0.004) {
            return;
        }
        this._tangleRatio = r;
        this.currentFilterHz = roundedHz;
        if (this._ctx && this._musicFilter) {
            try {
                const t = this._ctx.currentTime;
                const qVal = 0.75 + r * 2.6;
                if (!instant && typeof this._musicFilter.frequency.setTargetAtTime === 'function') {
                    this._musicFilter.frequency.setTargetAtTime(targetHz, t, 0.045);
                    this._musicFilter.Q.setTargetAtTime(qVal, t, 0.045);
                } else {
                    this._musicFilter.frequency.setValueAtTime(targetHz, t);
                    this._musicFilter.Q.setValueAtTime(qVal, t);
                }
            } catch {
                // ignore minimal runtime param quirks
            }
        }
    }

    /**
     * Tactile Toy Feel — Physical Cord Pitch Bend:
     * Pulling/stretching a cord bends live synth pitch upward (0..+2.2 semitones) and springs back on release!
     */
    public setDragBend(tension01: number): void {
        const t = Math.max(0, Math.min(1, tension01));
        this._dragBendSemitones = t * 2.2;
        this.currentBendSemitones = this._dragBendSemitones;
    }

    /** Celebratory Clear-Board Beat Drop: snaps filter wide open to 18kHz + 808 sub drop + lush Cmaj9 shimmer! */
    public playDropClimax(): void {
        this.setTangleRatio(0, true);
        this.setDragBend(0);
        for (let i = 0; i < this.eqLevels.length; i++) this.eqLevels[i] = 1.0;
        const ctx = this._ensureCtx();
        if (!ctx) return;
        const t = ctx.currentTime;
        const out = this._getMasterOut(ctx);
        // 1. Punchy 808 sub-bass beat drop
        this._playSoftTone(ctx, t, 'sine', 148, 44, 0.22, 0.42, out);
        // 2. Crisp air burst hi-hat splash
        this._playFilteredNoise(ctx, t, 0.08, 6200, 11000, 1.4, 0.075, 'highpass');
        // 3. Lush wide-open Cmaj9 harmonic bloom (pure clarity contrast after muffled tangles!)
        const chord = [261.63, 329.63, 392.0, 493.88, 587.33, 1046.5];
        for (let i = 0; i < chord.length; i++) {
            this._playSoftTone(ctx, t + i * 0.018, i >= 4 ? 'sine' : 'triangle', chord[i], chord[i], 0.065, 0.62, out);
        }
    }

    /** Allocates a tiny 85ms white-noise buffer ONCE per session for crisp zero-GC foley transients */
    private _ensureNoiseBuffer(ctx: AudioContext): AudioBuffer | null {
        if (this._noiseBuf && this._noiseBuf.sampleRate === ctx.sampleRate) {
            return this._noiseBuf;
        }
        try {
            const len = Math.max(512, Math.floor((ctx.sampleRate || 44100) * 0.085));
            const buf = ctx.createBuffer(1, len, ctx.sampleRate || 44100);
            const data = buf.getChannelData(0);
            let s = 0x12345678;
            for (let i = 0; i < len; i++) {
                s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
                data[i] = (s / 2147483648 - 1) * 0.9;
            }
            this._noiseBuf = buf;
            return buf;
        } catch {
            return null;
        }
    }

    /** Plays a crisp filtered noise micro-transient (3.5mm pin slide, silicone whip, vinyl scratch, hi-hat) */
    private _playFilteredNoise(
        ctx: AudioContext,
        start: number,
        dur: number,
        freqStart: number,
        freqEnd: number,
        q: number,
        peakGain: number,
        filterType: BiquadFilterType = 'bandpass',
        dest?: AudioNode
    ): void {
        const buf = this._ensureNoiseBuffer(ctx);
        if (!buf) return;
        try {
            const src = ctx.createBufferSource();
            src.buffer = buf;
            const filter = ctx.createBiquadFilter();
            filter.type = filterType;
            filter.Q.setValueAtTime(q, start);
            filter.frequency.setValueAtTime(Math.max(80, freqStart), start);
            if (freqEnd !== freqStart) {
                filter.frequency.exponentialRampToValueAtTime(Math.max(80, freqEnd), start + dur);
            }
            const g = ctx.createGain();
            g.gain.setValueAtTime(0.0008, start);
            g.gain.linearRampToValueAtTime(peakGain, start + Math.min(0.006, dur * 0.25));
            g.gain.exponentialRampToValueAtTime(0.0008, start + dur);
            src.connect(filter);
            filter.connect(g);
            g.connect(dest ?? this._getMasterOut(ctx));
            src.onended = () => {
                try {
                    src.disconnect();
                    filter.disconnect();
                    g.disconnect();
                } catch {
                    // ignore
                }
            };
            src.start(start);
            src.stop(start + Math.min(0.084, dur + 0.01));
        } catch {
            // Gracefully skip filtered noise on minimal runtimes
        }
    }

    /** Detaches completed Oscillator/Gain pairs cleanly to prevent iOS/WeChat CoreAudio node accumulation */
    private _autoDisconnect(src: AudioScheduledSourceNode, gain: GainNode): void {
        src.onended = () => {
            try {
                src.disconnect();
                gain.disconnect();
            } catch {
                // ignore
            }
        };
    }

    /** Crisp upward suction *plop* + material-tuned tactile transient, pitch-mapped by cord color & equipped cord skin! */
    public playPlugPick(colorIndex = 0, cordSkin: CordSkinId = 'silicone'): void {
        const ctx = this._ensureCtx();
        if (!ctx) return;
        const t = ctx.currentTime;
        const ratio = COLOR_PICK_RATIOS[((colorIndex % COLOR_PICK_RATIOS.length) + COLOR_PICK_RATIOS.length) % COLOR_PICK_RATIOS.length];
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = cordSkin === 'metallic' ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(225 * ratio, t);
        osc.frequency.exponentialRampToValueAtTime(560 * ratio, t + 0.082);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.17, t + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.105);
        osc.connect(gain);
        gain.connect(this._getMasterOut(ctx));
        this._autoDisconnect(osc, gain);
        osc.start(t);
        osc.stop(t + 0.115);

        // Material-specific ASMR pick signature
        if (cordSkin === 'braided') {
            this._playFilteredNoise(ctx, t, 0.028, 2800 * ratio, 4900, 3.4, 0.068, 'bandpass');
        } else if (cordSkin === 'pearl') {
            this._playSoftTone(ctx, t + 0.008, 'sine', 1760 * ratio, 1790 * ratio, 0.068, 0.055);
            this._playSoftTone(ctx, t + 0.032, 'sine', 2349 * ratio, 2349 * ratio, 0.048, 0.055);
        } else if (cordSkin === 'metallic') {
            this._playSoftTone(ctx, t, 'triangle', 1120 * ratio, 1080 * ratio, 0.062, 0.075);
            this._playSoftTone(ctx, t + 0.006, 'sine', 1584 * ratio, 1540 * ratio, 0.045, 0.07);
            this._playFilteredNoise(ctx, t, 0.02, 3400, 5600, 3.6, 0.052, 'bandpass');
        } else if (cordSkin === 'neon') {
            this._playSoftTone(ctx, t + 0.006, 'sine', 960 * ratio, 1860 * ratio, 0.068, 0.075);
            this._playFilteredNoise(ctx, t, 0.018, 3200, 6000, 3.0, 0.044, 'highpass');
        } else if (cordSkin === 'rainbow') {
            this._playSoftTone(ctx, t + 0.006, 'sine', 1318.5 * ratio, 1318.5 * ratio, 0.058, 0.085);
            this._playSoftTone(ctx, t + 0.026, 'sine', 1975.5 * ratio, 1975.5 * ratio, 0.045, 0.095);
        } else {
            this._playFilteredNoise(ctx, t, 0.018, 2200 * ratio, 4200, 2.8, 0.055, 'bandpass');
        }
    }

    /** Delicate magnetic *tick* on neutral socket, or lush harmonic chord bloom when hovering a clearing drop! */
    public playSocketHover(willClearCount = 0, willRingBreak = false): void {
        const ctx = this._ensureCtx();
        if (!ctx) return;
        const t = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = willClearCount >= 1 ? 'sine' : 'triangle';
        const baseFreq = willRingBreak ? 1318.51 : willClearCount >= 2 ? 1174.66 : willClearCount === 1 ? 987.77 : 860;
        osc.frequency.setValueAtTime(baseFreq, t);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * (willClearCount >= 1 ? 1.25 : 1.38), t + (willClearCount >= 1 ? 0.065 : 0.025));
        gain.gain.setValueAtTime(willClearCount >= 1 ? 0.105 : 0.06, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + (willClearCount >= 1 ? 0.14 : 0.036));
        osc.connect(gain);
        gain.connect(this._getMasterOut(ctx));
        this._autoDisconnect(osc, gain);
        osc.start(t);
        osc.stop(t + (willClearCount >= 1 ? 0.15 : 0.042));

        if (willClearCount >= 1) {
            const ov = ctx.createOscillator();
            const og = ctx.createGain();
            ov.type = 'sine';
            ov.frequency.setValueAtTime(baseFreq * 1.5, t + 0.018);
            og.gain.setValueAtTime(0.068, t + 0.018);
            og.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
            ov.connect(og);
            og.connect(this._getMasterOut(ctx));
            this._autoDisconnect(ov, og);
            ov.start(t + 0.018);
            ov.stop(t + 0.17);
        }
        if (willClearCount >= 2 || willRingBreak) {
            // Anticipatory shimmering top octave bloom for multi-rope domino / brass ring burst!
            this._playSoftTone(ctx, t + 0.036, 'sine', baseFreq * 2.0, baseFreq * 2.0, 0.052, 0.19);
        }
    }

    /** Ultra-crisp live silicone uncross *pop-snap* ascending smoothly as crossing knots dissolve while dragging! */
    public playCrossingPop(pitchStep = 0): void {
        const ctx = this._ensureCtx();
        if (!ctx) return;
        const t = ctx.currentTime;
        const mult = Math.pow(1.075, Math.min(6, Math.max(0, pitchStep)));
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(640 * mult, t);
        osc.frequency.exponentialRampToValueAtTime(1020 * mult, t + 0.04);
        g.gain.setValueAtTime(0.075, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
        osc.connect(g);
        g.connect(this._getMasterOut(ctx));
        this._autoDisconnect(osc, g);
        osc.start(t);
        osc.stop(t + 0.06);

        this._playFilteredNoise(ctx, t, 0.016, 2600 * mult, 4800, 3.2, 0.042, 'highpass');
    }

    /** Material-authentic ASMR cord brush when sweeping a dragged cable across another cord! */
    public playCordBrush(cordSkin: CordSkinId = 'silicone'): void {
        const ctx = this._ensureCtx();
        if (!ctx) return;
        const t = ctx.currentTime;
        if (cordSkin === 'braided') {
            this._playFilteredNoise(ctx, t, 0.03, 2100, 3600, 3.2, 0.045, 'bandpass');
        } else if (cordSkin === 'pearl') {
            this._playSoftTone(ctx, t, 'sine', 2093, 2093, 0.048, 0.036);
            this._playSoftTone(ctx, t + 0.022, 'sine', 2637, 2637, 0.038, 0.036);
        } else if (cordSkin === 'metallic') {
            this._playFilteredNoise(ctx, t, 0.024, 3200, 4800, 4.4, 0.042, 'bandpass');
            this._playSoftTone(ctx, t, 'triangle', 1240, 1480, 0.032, 0.034);
        } else if (cordSkin === 'neon') {
            this._playSoftTone(ctx, t, 'sine', 1480, 1920, 0.036, 0.042);
        } else if (cordSkin === 'rainbow') {
            this._playSoftTone(ctx, t, 'sine', 1760, 2349, 0.04, 0.055);
        } else {
            this._playFilteredNoise(ctx, t, 0.022, 1100, 1750, 2.6, 0.032, 'bandpass');
            this._playSoftTone(ctx, t, 'sine', 310, 240, 0.036, 0.032);
        }
    }

    /** Sparkling crystalline trophy fanfare when unlocking a new Master Sticker Achievement (🏅)! */
    public playBadgeUnlock(): void {
        const ctx = this._ensureCtx();
        if (!ctx) return;
        const t = ctx.currentTime;
        const notes = [659.25, 880.0, 1046.5, 1318.51];
        for (let i = 0; i < notes.length; i++) {
            const st = t + i * 0.055;
            this._playSoftTone(ctx, st, 'sine', notes[i], notes[i] * 1.004, 0.11, 0.28);
            if (i === notes.length - 1) {
                this._playSoftTone(ctx, st + 0.02, 'triangle', notes[i] * 1.5, notes[i] * 1.5, 0.055, 0.34);
            }
        }
    }

    /** Subtle elastic rubber-coil creak tick as a Coiled Short Cable pulls past 70% physical stretch! */
    public playDragTensionTick(stretchRatio: number): void {
        const ctx = this._ensureCtx();
        if (!ctx) return;
        const t = ctx.currentTime;
        const clamped = Math.max(0.5, Math.min(1.1, stretchRatio));
        const freq = 240 + clamped * 340;
        this._playSoftTone(ctx, t, 'triangle', freq, freq * 1.18, 0.052, 0.028);
        this._playFilteredNoise(ctx, t, 0.014, 1600 + clamped * 900, 2600, 4.0, 0.025, 'bandpass');
    }

    /** Smooth reverse-suction tone when tapping Undo */
    public playUndoWhoosh(): void {
        const ctx = this._ensureCtx();
        if (!ctx) return;
        const t = ctx.currentTime;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(490, t);
        osc.frequency.exponentialRampToValueAtTime(215, t + 0.09);
        g.gain.setValueAtTime(0.12, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
        osc.connect(g);
        g.connect(this._getMasterOut(ctx));
        this._autoDisconnect(osc, g);
        osc.start(t);
        osc.stop(t + 0.12);
        this._playFilteredNoise(ctx, t, 0.045, 2200, 720, 2.2, 0.036, 'bandpass');
    }

    /** Deep tactile mechanical *THOCK* + crisp 3.5mm jack latch + material-tuned overtone when plugging into a socket */
    public playPlugSnap(reducedCrossings: boolean, colorIndex = 0, cordSkin: CordSkinId = 'silicone'): void {
        const ctx = this._ensureCtx();
        if (!ctx) return;
        const t = ctx.currentTime;
        const ratio = COLOR_PICK_RATIOS[((colorIndex % COLOR_PICK_RATIOS.length) + COLOR_PICK_RATIOS.length) % COLOR_PICK_RATIOS.length];

        // Low woody thock body
        const body = ctx.createOscillator();
        const bg = ctx.createGain();
        body.type = 'triangle';
        body.frequency.setValueAtTime(cordSkin === 'metallic' ? 290 : 255, t);
        body.frequency.exponentialRampToValueAtTime(86, t + 0.09);
        bg.gain.setValueAtTime(0.24, t);
        bg.gain.exponentialRampToValueAtTime(0.001, t + 0.115);
        body.connect(bg);
        bg.connect(this._getMasterOut(ctx));
        this._autoDisconnect(body, bg);
        body.start(t);
        body.stop(t + 0.125);

        // Crisp metallic jack click (brighter & harmonically tuned when crossings dropped!)
        const click = ctx.createOscillator();
        const cg = ctx.createGain();
        click.type = 'sine';
        const f0 = reducedCrossings ? 880 * ratio : 600;
        const f1 = reducedCrossings ? 1240 * ratio : 460;
        click.frequency.setValueAtTime(f0, t + 0.008);
        click.frequency.exponentialRampToValueAtTime(f1, t + 0.068);
        cg.gain.setValueAtTime(0.115, t + 0.008);
        cg.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
        click.connect(cg);
        cg.connect(this._getMasterOut(ctx));
        this._autoDisconnect(click, cg);
        click.start(t + 0.008);
        click.stop(t + 0.092);

        // Tactile micro-snap latch noise + material acoustic tail
        this._playFilteredNoise(ctx, t, 0.016, 1900, 3400, 2.4, 0.06, 'bandpass');
        if (cordSkin === 'pearl') {
            this._playSoftTone(ctx, t + 0.015, 'sine', 1975 * ratio, 1975 * ratio, 0.055, 0.065);
        } else if (cordSkin === 'metallic') {
            this._playSoftTone(ctx, t + 0.01, 'triangle', 1420 * ratio, 980, 0.065, 0.07);
        } else if (cordSkin === 'neon') {
            this._playSoftTone(ctx, t + 0.01, 'sine', 1320 * ratio, 1760 * ratio, 0.055, 0.085);
        } else if (cordSkin === 'rainbow') {
            this._playSoftTone(ctx, t + 0.012, 'sine', 1568 * ratio, 1568 * ratio, 0.055, 0.11);
            this._playSoftTone(ctx, t + 0.032, 'sine', 2093 * ratio, 2093 * ratio, 0.042, 0.11);
        }
    }

    /** Solid metallic *clink* when touching a bolted metal anchor (🔩) */
    public playPinnedClink(): void {
        const ctx = this._ensureCtx();
        if (!ctx) return;
        const t = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(420, t);
        osc.frequency.exponentialRampToValueAtTime(280, t + 0.06);
        gain.gain.setValueAtTime(0.07, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
        osc.connect(gain);
        gain.connect(this._getMasterOut(ctx));
        this._autoDisconnect(osc, gain);
        osc.start(t);
        osc.stop(t + 0.08);
    }

    /** Crisp electric Hi-Fi power-on chime when a colored plug seats into its matching Audio Jack (⚡)! */
    public playJackPowered(): void {
        const ctx = this._ensureCtx();
        if (!ctx) return;
        const t = ctx.currentTime;
        const freqs = [659.25, 987.77];
        for (let i = 0; i < freqs.length; i++) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            const st = t + i * 0.045;
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freqs[i], st);
            g.gain.setValueAtTime(0.001, st);
            g.gain.linearRampToValueAtTime(0.15, st + 0.012);
            g.gain.exponentialRampToValueAtTime(0.001, st + 0.22);
            osc.connect(g);
            g.connect(this._getMasterOut(ctx));
            this._autoDisconnect(osc, g);
            osc.start(st);
            osc.stop(st + 0.24);
        }
    }

    /** Taut elastic coil buzz when pulling a Short Coiled Cable past its physical max-reach limit (🔌) */
    public playStretchLimit(): void {
        const ctx = this._ensureCtx();
        if (!ctx) return;
        const t = ctx.currentTime;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(195, t);
        osc.frequency.linearRampToValueAtTime(145, t + 0.08);
        g.gain.setValueAtTime(0.08, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
        osc.connect(g);
        g.connect(this._getMasterOut(ctx));
        this._autoDisconnect(osc, g);
        osc.start(t);
        osc.stop(t + 0.1);
    }

    /** Metallic brass snap + dual harmonic shimmer when a Coupled Brass Ring bursts open (💍)! */
    public playRingBreak(): void {
        const ctx = this._ensureCtx();
        if (!ctx) return;
        const t = ctx.currentTime;
        const notes = [880, 1318.5, 1760];
        for (let i = 0; i < notes.length; i++) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            const st = t + i * 0.03;
            osc.type = i === 0 ? 'triangle' : 'sine';
            osc.frequency.setValueAtTime(notes[i], st);
            g.gain.setValueAtTime(0.001, st);
            g.gain.linearRampToValueAtTime(0.16, st + 0.01);
            g.gain.exponentialRampToValueAtTime(0.001, st + 0.34);
            osc.connect(g);
            g.connect(this._getMasterOut(ctx));
            this._autoDisconnect(osc, g);
            osc.start(st);
            osc.stop(st + 0.36);
        }
    }

    /** Signature elastic rope *TWANG + Material Whip + Zip-Pop* climbing pentatonic scale with streak shimmer! */
    public playRopeTwangClear(
        combo: number,
        isYEarphone = false,
        cordSkin: CordSkinId = 'silicone',
        winStreak = 0
    ): void {
        const ctx = this._ensureCtx();
        if (!ctx) return;
        const t = ctx.currentTime;
        const noteHz = PENTATONIC_HZ[Math.min(PENTATONIC_HZ.length - 1, Math.max(0, combo - 1))];

        // 1. Warm tactile sub-punch + crisp whip transient
        this._playSoftTone(ctx, t, 'sine', 142, 54, 0.13, 0.11);
        this._playFilteredNoise(ctx, t, 0.026, 1800, 4400, 2.2, 0.07, 'bandpass');

        // 2. Elastic string twang sweep
        const twang = ctx.createOscillator();
        const tg = ctx.createGain();
        twang.type = cordSkin === 'neon' ? 'sawtooth' : 'triangle';
        twang.frequency.setValueAtTime(noteHz * 0.5, t);
        twang.frequency.exponentialRampToValueAtTime(noteHz, t + 0.065);
        twang.frequency.exponentialRampToValueAtTime(noteHz * 1.48, t + 0.24);
        tg.gain.setValueAtTime(0.001, t);
        tg.gain.linearRampToValueAtTime(cordSkin === 'neon' ? 0.13 : 0.21, t + 0.014);
        tg.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
        twang.connect(tg);
        tg.connect(this._getMasterOut(ctx));
        this._autoDisconnect(twang, tg);
        twang.start(t);
        twang.stop(t + 0.3);

        // 3. Sparkling overtone marimba bell
        const bell = ctx.createOscillator();
        const bg = ctx.createGain();
        bell.type = 'sine';
        bell.frequency.setValueAtTime(noteHz * 2, t + 0.036);
        bg.gain.setValueAtTime(0.001, t + 0.036);
        bg.gain.linearRampToValueAtTime(0.14, t + 0.05);
        bg.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
        bell.connect(bg);
        bg.connect(this._getMasterOut(ctx));
        this._autoDisconnect(bell, bg);
        bell.start(t + 0.036);
        bell.stop(t + 0.36);

        // 3b. Signature material acoustic flourish on clear!
        if (cordSkin === 'pearl') {
            this._playSoftTone(ctx, t + 0.02, 'sine', noteHz * 2.5, noteHz * 2.5, 0.065, 0.11);
            this._playSoftTone(ctx, t + 0.055, 'sine', noteHz * 3.0, noteHz * 3.0, 0.058, 0.12);
            this._playSoftTone(ctx, t + 0.09, 'sine', noteHz * 3.75, noteHz * 3.75, 0.048, 0.13);
        } else if (cordSkin === 'metallic') {
            this._playSoftTone(ctx, t + 0.012, 'triangle', noteHz * 1.414, noteHz * 1.4, 0.072, 0.18);
            this._playSoftTone(ctx, t + 0.025, 'sine', noteHz * 2.76, noteHz * 2.74, 0.045, 0.2);
        } else if (cordSkin === 'neon') {
            this._playSoftTone(ctx, t + 0.015, 'sine', noteHz * 1.5, noteHz * 3.0, 0.075, 0.16);
        } else if (cordSkin === 'rainbow') {
            this._playSoftTone(ctx, t + 0.025, 'sine', noteHz * 1.25, noteHz * 1.25, 0.062, 0.26);
            this._playSoftTone(ctx, t + 0.055, 'sine', noteHz * 1.875, noteHz * 1.875, 0.055, 0.28);
            this._playSoftTone(ctx, t + 0.09, 'sine', noteHz * 2.25, noteHz * 2.25, 0.05, 0.32);
        } else if (cordSkin === 'braided') {
            this._playFilteredNoise(ctx, t + 0.01, 0.055, 2200, 5200, 2.8, 0.065, 'bandpass');
        }

        // 4. L/R twin-earbud shimmer for 3-end Y-Earphones!
        if (isYEarphone) {
            this._playSoftTone(ctx, t + 0.028, 'sine', noteHz * 1.5, noteHz * 1.5, 0.11, 0.26);
            this._playSoftTone(ctx, t + 0.06, 'sine', noteHz * 2.5, noteHz * 2.5, 0.085, 0.28);
        }

        // 5. Escalating harmonic sparkle bloom for multi-rope domino cascades (×2 / ×3 / ×4+!)
        if (combo >= 2) {
            this._playSoftTone(ctx, t + 0.05, 'sine', noteHz * 1.25, noteHz * 1.25, 0.095, 0.3);
        }
        if (combo >= 3) {
            this._playSoftTone(ctx, t + 0.085, 'sine', noteHz * 3.0, noteHz * 3.0, 0.075, 0.36);
            this._playSoftTone(ctx, t + 0.01, 'sine', 98, 44, 0.14, 0.24);
        }

        // 6. Hot Win-Streak Flame crown overtone!
        const streakTier = getStreakFlameTier(winStreak);
        if (streakTier >= 2) {
            this._playSoftTone(
                ctx,
                t + 0.075,
                'sine',
                noteHz * (streakTier >= 3 ? 4.0 : 2.5),
                noteHz * (streakTier >= 3 ? 4.0 : 2.5),
                0.048,
                0.24
            );
        }
    }

    public playSnip(): void {
        const ctx = this._ensureCtx();
        if (!ctx) return;
        const t = ctx.currentTime;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(1600, t);
        osc.frequency.exponentialRampToValueAtTime(340, t + 0.09);
        g.gain.setValueAtTime(0.16, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
        osc.connect(g);
        g.connect(this._getMasterOut(ctx));
        this._autoDisconnect(osc, g);
        osc.start(t);
        osc.stop(t + 0.12);
    }

    public playUiClick(pitch = 1.0): void {
        const ctx = this._ensureCtx();
        if (!ctx) return;
        const t = ctx.currentTime;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(540 * pitch, t);
        osc.frequency.exponentialRampToValueAtTime(760 * pitch, t + 0.045);
        g.gain.setValueAtTime(0.11, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
        osc.connect(g);
        g.connect(this._getMasterOut(ctx));
        this._autoDisconnect(osc, g);
        osc.start(t);
        osc.stop(t + 0.065);
    }

    /** Chunky mechanical DJ turntable jog-wheel ratchet click + vinyl scratch chirp + lock-in thock (🔄)! */
    public playDialClick(): void {
        const ctx = this._ensureCtx();
        if (!ctx) return;
        const t = ctx.currentTime;

        // 0. Authentic DJ vinyl jog-wheel brush/scratch chirp + brief music bus beat-ducking!
        if (this._musicBus) {
            try {
                this._musicBus.gain.cancelScheduledValues?.(t);
                this._musicBus.gain.setValueAtTime(1.0, t);
                this._musicBus.gain.linearRampToValueAtTime(0.28, t + 0.025);
                this._musicBus.gain.linearRampToValueAtTime(1.0, t + 0.18);
            } catch {
                // ignore
            }
        }
        this._playFilteredNoise(ctx, t, 0.082, 920, 2650, 3.6, 0.08, 'bandpass');

        // 1. 3 rapid tactile mechanical detent ticks as the platter glides clockwise
        for (let i = 0; i < 3; i++) {
            const st = t + i * 0.048;
            const tk = ctx.createOscillator();
            const tg = ctx.createGain();
            tk.type = 'triangle';
            tk.frequency.setValueAtTime(980 + i * 165, st);
            tk.frequency.exponentialRampToValueAtTime(420, st + 0.028);
            tg.gain.setValueAtTime(0.082, st);
            tg.gain.exponentialRampToValueAtTime(0.001, st + 0.034);
            tk.connect(tg);
            tg.connect(this._getMasterOut(ctx));
            this._autoDisconnect(tk, tg);
            tk.start(st);
            tk.stop(st + 0.038);
        }

        // 2. Smooth warm vinyl turntable pitch sweep
        const sw = ctx.createOscillator();
        const sg = ctx.createGain();
        sw.type = 'sine';
        sw.frequency.setValueAtTime(170, t);
        sw.frequency.exponentialRampToValueAtTime(425, t + 0.14);
        sw.frequency.exponentialRampToValueAtTime(245, t + 0.22);
        sg.gain.setValueAtTime(0.001, t);
        sg.gain.linearRampToValueAtTime(0.13, t + 0.028);
        sg.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        sw.connect(sg);
        sg.connect(this._getMasterOut(ctx));
        this._autoDisconnect(sw, sg);
        sw.start(t);
        sw.stop(t + 0.25);

        // 3. Crisp final magnetic lock-in detent click + subtle bass seat
        const lk = ctx.createOscillator();
        const lg = ctx.createGain();
        lk.type = 'triangle';
        lk.frequency.setValueAtTime(540, t + 0.17);
        lk.frequency.exponentialRampToValueAtTime(190, t + 0.23);
        lg.gain.setValueAtTime(0.135, t + 0.17);
        lg.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        lk.connect(lg);
        lg.connect(this._getMasterOut(ctx));
        this._autoDisconnect(lk, lg);
        lk.start(t + 0.17);
        lk.stop(t + 0.25);
    }

    /** Crisp ascending crystal chime when each Victory star pops in sequentially (0 -> 1 -> 2)! */
    public playStarPop(starIndex: number): void {
        const ctx = this._ensureCtx();
        if (!ctx) return;
        const t = ctx.currentTime;
        const freqs = [1046.5, 1318.51, 1567.98];
        const hz = freqs[Math.min(2, Math.max(0, starIndex))];
        this._playSoftTone(ctx, t, 'sine', hz, hz * 1.005, 0.14, 0.28);
        this._playSoftTone(ctx, t + 0.02, 'triangle', hz * 1.5, hz * 1.5, 0.06, 0.22);
        if (starIndex >= 2) {
            // Extra sparkling top C7 diamond shimmer for earning 3 stars!
            this._playSoftTone(ctx, t + 0.045, 'sine', 2093.0, 2093.0, 0.08, 0.36);
        }
    }

    /** Crisp ascending metallic coin clink for rolling victory coin tally & check-in rewards! */
    public playCoinClink(step = 0): void {
        const ctx = this._ensureCtx();
        if (!ctx) return;
        const t = ctx.currentTime;
        const hz = 1318.51 * Math.pow(1.06, Math.min(8, Math.max(0, step)));
        this._playSoftTone(ctx, t, 'sine', hz, hz * 1.02, 0.11, 0.16);
        this._playSoftTone(ctx, t + 0.02, 'triangle', hz * 1.5, hz * 1.5, 0.055, 0.14);
    }

    /** Crisp translucent latch flip-open pop + crystalline unlock chime when a Dust-Cap Socket opens (🔐 -> 🔓)! */
    public playDustCapPop(): void {
        const ctx = this._ensureCtx();
        if (!ctx) return;
        const t = ctx.currentTime;
        // 1. Snappy spring-latch release click
        this._playFilteredNoise(ctx, t, 0.032, 2400, 5200, 3.0, 0.095, 'bandpass');
        this._playSoftTone(ctx, t, 'triangle', 420, 960, 0.12, 0.085);
        // 2. Bright celebratory harmonic double-sparkle
        this._playSoftTone(ctx, t + 0.045, 'sine', 880, 880, 0.11, 0.22);
        this._playSoftTone(ctx, t + 0.095, 'sine', 1318.51, 1318.51, 0.1, 0.26);
    }

    /** Crisp wardrobe equip / workshop unlock chime */
    public playShopEquip(): void {
        const ctx = this._ensureCtx();
        if (!ctx) return;
        const t = ctx.currentTime;
        this._playSoftTone(ctx, t, 'triangle', 587.33, 880, 0.13, 0.14);
        this._playSoftTone(ctx, t + 0.05, 'sine', 1174.66, 1174.66, 0.11, 0.24);
    }

    /** Joyful Daily Check-In claim chime */
    public playCheckInClaim(): void {
        const ctx = this._ensureCtx();
        if (!ctx) return;
        const t = ctx.currentTime;
        const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
        for (let i = 0; i < notes.length; i++) {
            this._playSoftTone(ctx, t + i * 0.048, i >= 3 ? 'sine' : 'triangle', notes[i], notes[i], 0.12, 0.26);
        }
    }

    /** Subtle warm double-tap sub-bass tension heartbeat on the very last move (zero harsh alarm beeps!) */
    public playTensionHeartbeat(): void {
        const ctx = this._ensureCtx();
        if (!ctx) return;
        const t = ctx.currentTime;
        this._playSoftTone(ctx, t, 'sine', 68, 46, 0.095, 0.11);
        this._playSoftTone(ctx, t + 0.16, 'sine', 60, 42, 0.068, 0.12);
    }

    /** Warm flame-ignition swoosh + ascending chord when Win Streak steps into a higher Flame Tier! */
    public playStreakIgnite(tier: 1 | 2 | 3): void {
        const ctx = this._ensureCtx();
        if (!ctx) return;
        const t = ctx.currentTime;
        this._playFilteredNoise(ctx, t, 0.082, 420, 2600 + tier * 700, 2.2, 0.075, 'bandpass');
        const notes =
            tier >= 3
                ? [587.33, 880.0, 1174.66, 1760.0]
                : tier === 2
                  ? [523.25, 783.99, 1046.5]
                  : [440.0, 659.25, 880.0];
        for (let i = 0; i < notes.length; i++) {
            this._playSoftTone(
                ctx,
                t + i * 0.042,
                i === notes.length - 1 ? 'sine' : 'triangle',
                notes[i],
                notes[i] * 1.01,
                0.11,
                0.26
            );
        }
    }

    /** Crisp tactile arcade pointer tick as the Victory 2×/3×/5× Multiplier Gauge crosses into a new zone! */
    public playMultiplierTick(mult: 2 | 3 | 5): void {
        const ctx = this._ensureCtx();
        if (!ctx) return;
        const t = ctx.currentTime;
        const hz = mult === 5 ? 1480 : mult === 3 ? 1120 : 840;
        this._playSoftTone(ctx, t, mult === 5 ? 'sine' : 'triangle', hz, hz * 1.12, mult === 5 ? 0.072 : 0.046, 0.042);
    }

    /**
     * Precision 112~120 BPM 16-step live multi-track synthesizer (zero external assets!).
     * Uses hardware `AudioContext.currentTime` 35ms lookahead scheduling on live browsers/WeChat for
     * sub-millisecond jitter-free groove timing (even at 30fps!), with deterministic `dt` fallback when
     * muted/visual-only or under static headless test clocks. Escalates subtly with active Win Streak!
     */
    public stepMusicLoop(
        dt: number,
        activeStemMask: readonly boolean[],
        isPlaying: boolean,
        highEnergy = false,
        sceneTheme: SkinThemeId = 'toy',
        winStreak = 0
    ): void {
        const decay = dt * 3.5;
        for (let i = 0; i < this.eqLevels.length; i++) {
            this.eqLevels[i] = Math.max(0, this.eqLevels[i] - decay);
        }
        if (!isPlaying) {
            this._beatAccum = 0;
            this._nextStepTime = 0;
            this._lastAudioClock = -1;
            return;
        }

        const stepSec = 60 / getStreakBpm(winStreak) / 4;
        const canEmitAudio =
            !this._musicMuted && !this._adSuspended && this._primed && this._ctx !== null && this._ctx.state === 'running';
        const ctx = canEmitAudio ? this._ctx! : null;
        const clockAdvancing = ctx !== null && this._lastAudioClock >= 0 && ctx.currentTime > this._lastAudioClock + 0.0001;
        if (ctx !== null) {
            this._lastAudioClock = ctx.currentTime;
        }

        if (ctx !== null && clockAdvancing) {
            const now = ctx.currentTime;
            if (this._nextStepTime <= 0 || this._nextStepTime < now - stepSec * 1.5 || this._nextStepTime > now + stepSec * 2) {
                this._nextStepTime = now + 0.008;
            }
            const lookahead = now + 0.035;
            let emitted = 0;
            while (this._nextStepTime <= lookahead && emitted < 2) {
                const schedT = Math.max(now, this._nextStepTime);
                this._nextStepTime += stepSec;
                emitted++;
                this._triggerMusicStep(ctx, schedT, activeStemMask, highEnergy, sceneTheme, winStreak);
            }
            return;
        }

        // Visual-only / muted / first-frame / static-clock deterministic fallback
        this._beatAccum += dt;
        if (this._beatAccum < stepSec) return;
        this._beatAccum -= stepSec;
        if (this._beatAccum > stepSec) this._beatAccum = 0;
        this._triggerMusicStep(ctx, ctx ? ctx.currentTime : 0, activeStemMask, highEnergy, sceneTheme, winStreak);
    }

    private _triggerMusicStep(
        ctx: AudioContext | null,
        t: number,
        activeStemMask: readonly boolean[],
        highEnergy: boolean,
        sceneTheme: SkinThemeId,
        winStreak = 0
    ): void {
        const step = this._stepIdx;
        this._stepIdx = (this._stepIdx + 1) & 15;
        const streakTier = getStreakFlameTier(winStreak);

        let activeCount = 0;
        for (let i = 0; i < activeStemMask.length; i++) {
            if (activeStemMask[i]) activeCount++;
        }

        // Punch visual EQ levels deterministically on rhythmic hits for every electrified stem
        if (activeStemMask[0] && (step === 0 || step === 4 || step === 6 || step === 8 || step === 12 || step === 14)) {
            this.eqLevels[0] = step === 0 || step === 8 ? 1.0 : 0.78;
        }
        if (activeStemMask[1] && BASS_STEP_HZ[step] !== undefined) {
            this.eqLevels[1] = 0.92;
        }
        if (activeStemMask[2] && CHORD_STEP_HZ[step] !== undefined) {
            this.eqLevels[2] = 0.88;
        }
        if (
            activeStemMask[3] &&
            (step === 2 || step === 6 || step === 10 || step === 14 || step === 15 || ((highEnergy || streakTier >= 1) && step % 4 === 0))
        ) {
            this.eqLevels[3] = 0.76;
        }
        if (activeStemMask[4] && ARP_STEP_HZ[step] !== undefined) {
            this.eqLevels[4] = 0.9;
        }
        if (activeStemMask[5] && LEAD_STEP_HZ[step] !== undefined) {
            this.eqLevels[5] = 0.96;
        }

        if (!ctx) return;
        const musicOut = this._getMusicBus(ctx);
        const isClub = sceneTheme === 'djdeck';
        const isWarm = sceneTheme === 'wood' || sceneTheme === 'denim';
        const keyMult = THEME_KEY_MULT[sceneTheme] ?? 1.0;
        const bend = (this._dragBendSemitones > 0.01 ? Math.pow(2, this._dragBendSemitones / 12) : 1) * keyMult;

        // Subtle bad-contact earphone cable static crackle when heavily tangled (disappears completely at 0 crossings!)
        if (this._tangleRatio > 0.25 && (step === 1 || step === 5 || step === 11 || step === 15)) {
            const crackleGain = 0.012 + this._tangleRatio * 0.022;
            this._playFilteredNoise(ctx, t, 0.016, 2600 + step * 180, 5400, 3.2, crackleGain, 'bandpass');
        }

        if (activeCount === 0) {
            // Muffled poor-contact baseline groove waiting for player to untangle & electrify the device!
            if (step === 0 || step === 8) {
                this._playSoftTone(ctx, t, 'sine', isClub ? 105 : 96, 50, 0.045, 0.14, musicOut);
            }
            if (streakTier >= 1 && (step === 4 || step === 12)) {
                this._playFilteredNoise(ctx, t, 0.018, 5200, 7400, 2.2, 0.016, 'highpass', musicOut);
            }
            const chord0 = CHORD_STEP_HZ[step];
            if (chord0) {
                this._playSoftTone(ctx, t, 'triangle', chord0[0] * bend, chord0[0] * bend, 0.024, 0.34, musicOut);
                this._playSoftTone(ctx, t, 'sine', chord0[1] * bend, chord0[1] * bend, 0.018, 0.34, musicOut);
            }
            return;
        }

        // Stem 0: Cozy Lo-Fi Kick + Wooden Rim (punchier on DJ Deck & Fever Streak!)
        if (activeStemMask[0]) {
            if (step === 0 || step === 6 || step === 8 || step === 14) {
                this._playSoftTone(ctx, t, 'sine', isClub || streakTier >= 2 ? 134 : 120, 42, isClub ? 0.105 : 0.09, 0.13, musicOut);
            }
            if (step === 4 || step === 12) {
                this._playSoftTone(ctx, t, 'triangle', 760, 390, 0.042, 0.045, musicOut);
                if (streakTier >= 3 && step === 12) {
                    this._playFilteredNoise(ctx, t + 0.008, 0.04, 1500, 3400, 1.8, 0.04, 'bandpass', musicOut);
                }
            }
        }
        // Stem 1: Warm Sub Bass (bends subtly with live cord tension!)
        if (activeStemMask[1]) {
            const hz = BASS_STEP_HZ[step];
            if (hz !== undefined) {
                this._playSoftTone(ctx, t, isClub ? 'sawtooth' : 'triangle', hz * bend, hz * bend * 0.995, isClub ? 0.036 : 0.06, 0.24, musicOut);
            }
        }
        // Stem 2: Rhodes Electric Piano Chords (extra warm on Wood/Denim + airy upper sparkle on Streak 4+)
        if (activeStemMask[2]) {
            const chord = CHORD_STEP_HZ[step];
            if (chord) {
                for (let c = 0; c < chord.length; c++) {
                    const chz = chord[c] * bend;
                    this._playSoftTone(ctx, t, 'sine', chz, chz, isWarm ? 0.031 : 0.026, 0.42, musicOut);
                }
                if (streakTier >= 2) {
                    const topHz = chord[chord.length - 1] * bend * 2;
                    this._playSoftTone(ctx, t + 0.04, 'sine', topHz, topHz, 0.014, 0.32, musicOut);
                }
            }
        }
        // Stem 3: Crisp Silky Filtered-Noise Hi-Hat Groove (routed through _musicBus so tangle lowpass & DJ ducking apply!)
        if (
            activeStemMask[3] &&
            (step === 2 || step === 6 || step === 10 || step === 14 || step === 15 || ((highEnergy || streakTier >= 1) && step % 4 === 0))
        ) {
            this._playFilteredNoise(ctx, t, 0.024, isClub ? 7200 : 6500, 8400, 2.0, isClub || streakTier >= 2 ? 0.034 : 0.028, 'highpass', musicOut);
        }
        // Stem 4: Plucky Synth Marimba Arp + gentle 130ms studio echo tap (harmonic fifth lift on Streak 4+!)
        if (activeStemMask[4]) {
            const hz = ARP_STEP_HZ[step];
            if (hz !== undefined) {
                const ahz = hz * bend;
                const echoHz = streakTier >= 2 ? ahz * 1.5 : ahz;
                this._playSoftTone(ctx, t, 'sine', ahz, ahz * 1.004, 0.042, 0.16, musicOut);
                this._playSoftTone(ctx, t + 0.13, 'sine', echoHz, echoHz, 0.014, 0.15, musicOut);
            }
        }
        // Stem 5: Sparkling Bell Lead + airy studio echo tap!
        if (activeStemMask[5]) {
            const hz = LEAD_STEP_HZ[step];
            if (hz !== undefined) {
                const lhz = hz * bend;
                this._playSoftTone(ctx, t, 'sine', lhz, lhz, 0.036, 0.34, musicOut);
                this._playSoftTone(ctx, t + 0.135, 'sine', lhz, lhz, 0.012, 0.26, musicOut);
            }
        }
    }

    private _playSoftTone(
        ctx: AudioContext,
        start: number,
        type: OscillatorType,
        freqStart: number,
        freqEnd: number,
        peakGain: number,
        dur: number,
        dest?: AudioNode
    ): void {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freqStart, start);
        if (freqEnd !== freqStart) {
            osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), start + dur);
        }
        g.gain.setValueAtTime(0.0008, start);
        g.gain.linearRampToValueAtTime(peakGain, start + Math.min(0.012, dur * 0.2));
        g.gain.exponentialRampToValueAtTime(0.0008, start + dur);
        osc.connect(g);
        g.connect(dest ?? this._getMasterOut(ctx));
        this._autoDisconnect(osc, g);
        osc.start(start);
        osc.stop(start + dur + 0.015);
    }

    public playVictory(stars = 3): void {
        for (let i = 0; i < this.eqLevels.length; i++) this.eqLevels[i] = 1.0;
        const ctx = this._ensureCtx();
        if (!ctx) return;
        // Stagger fanfare +130ms after playDropClimax() so Beat Drop lands cleanly without stacking 17+ voices at t=0!
        const t = ctx.currentTime + 0.13;
        const notes = stars >= 3 ? [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51] : [523.25, 659.25, 783.99, 1046.5];
        for (let i = 0; i < notes.length; i++) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            const st = t + i * 0.068;
            osc.type = i >= notes.length - 2 ? 'sine' : 'triangle';
            osc.frequency.setValueAtTime(notes[i], st);
            g.gain.setValueAtTime(0.001, st);
            g.gain.linearRampToValueAtTime(0.145, st + 0.014);
            g.gain.exponentialRampToValueAtTime(0.001, st + 0.44);
            osc.connect(g);
            g.connect(this._getMasterOut(ctx));
            this._autoDisconnect(osc, g);
            osc.start(st);
            osc.stop(st + 0.46);
        }
    }

    public playFail(): void {
        const ctx = this._ensureCtx();
        if (!ctx) return;
        const t = ctx.currentTime;
        const notes = [360, 290, 220];
        for (let i = 0; i < notes.length; i++) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            const st = t + i * 0.11;
            osc.type = 'sine';
            osc.frequency.setValueAtTime(notes[i], st);
            g.gain.setValueAtTime(0.14, st);
            g.gain.exponentialRampToValueAtTime(0.001, st + 0.24);
            osc.connect(g);
            g.connect(this._getMasterOut(ctx));
            this._autoDisconnect(osc, g);
            osc.start(st);
            osc.stop(st + 0.26);
        }
    }
}
