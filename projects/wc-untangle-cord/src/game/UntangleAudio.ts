/**
 * 《解开耳机线》 (Tangle Master 2.5D × Audio Patchbay v2.5) — Pure Procedural WebAudio ASMR & Multi-Track Synth Engine.
 * Zero external MP3/WAV assets:
 * - Tactile plug suction plops, magnetic socket ticks, mechanical jack thocks, DJ rotary dial ratchet clicks,
 *   metallic bolt clinks, and climbing pentatonic elastic rope twangs on cascading clears!
 * - Live 6-Stem Procedural Multi-Track Lo-Fi Groove: each cable maps to a musical stem (Kick/Rim, Warm Bass,
 *   Rhodes Chords, Hi-Hat Groove, Pluck Arp, Sparkle Lead) that electrifies live as jacks power on & ropes clear,
 *   driving real-time zero-GC EQ spectrum levels!
 */
import { ROPE_FEEL, SkinThemeId } from './UntangleConfig';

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

export class UntangleAudio {
    private _ctx: AudioContext | null = null;
    private _noiseBuf: AudioBuffer | null = null;
    private _sfxMuted = false;
    private _musicMuted = false;
    private _adSuspended = false;
    private _primed = false;
    private _beatAccum = 0;
    private _stepIdx = 0;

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

    /** Mandatory WeChat IAA & Lifecycle safety: cleanly suspend AudioContext during ads or app backgrounding! */
    public pauseForAdOrBackground(): void {
        this._adSuspended = true;
        try {
            if (this._ctx && this._ctx.state === 'running') {
                this._ctx.suspend().catch(() => {});
            }
        } catch {
            // ignore
        }
    }

    public resumeAfterAdOrForeground(): void {
        this._adSuspended = false;
        if (this.muted) return;
        try {
            if (this._ctx && this._ctx.state === 'suspended') {
                this._ctx.resume().catch(() => {});
            }
        } catch {
            // ignore
        }
    }

    public unlock(): void {
        if (this.muted || this._adSuspended) return;
        const ctx = this._ensureCtx(true);
        if (!ctx) return;
        if (ctx.state === 'suspended') {
            ctx.resume().catch(() => {});
        }
        if (!this._primed) {
            this._primed = true;
            try {
                const buf = ctx.createBuffer(1, 1, ctx.sampleRate || 44100);
                const src = ctx.createBufferSource();
                src.buffer = buf;
                src.connect(ctx.destination);
                src.start(0);
            } catch {
                // Ignore audio prime fallback
            }
        }
    }

    private _ensureCtx(allowWhenSfxMuted = false): AudioContext | null {
        if (this._adSuspended || typeof window === 'undefined') return null;
        if (!allowWhenSfxMuted && this._sfxMuted) return null;
        if (allowWhenSfxMuted && this.muted) return null;
        if (!this._ctx) {
            const Ctor =
                window.AudioContext ||
                (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
            if (!Ctor) return null;
            try {
                this._ctx = new Ctor();
            } catch {
                return null;
            }
        }
        return this._ctx;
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
        filterType: BiquadFilterType = 'bandpass'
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
            g.connect(ctx.destination);
            src.start(start);
            src.stop(start + Math.min(0.084, dur + 0.01));
        } catch {
            // Gracefully skip filtered noise on minimal runtimes
        }
    }

    /** Crisp upward suction *plop* + 3.5mm gold-pin slide transient, gently pitch-mapped by cord color! */
    public playPlugPick(colorIndex = 0): void {
        const ctx = this._ensureCtx();
        if (!ctx) return;
        const t = ctx.currentTime;
        const ratio = COLOR_PICK_RATIOS[((colorIndex % COLOR_PICK_RATIOS.length) + COLOR_PICK_RATIOS.length) % COLOR_PICK_RATIOS.length];
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(225 * ratio, t);
        osc.frequency.exponentialRampToValueAtTime(560 * ratio, t + 0.082);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.17, t + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.105);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.115);

        // Crisp 14ms metallic 3.5mm TRS plug slide foley
        this._playFilteredNoise(ctx, t, 0.018, 2200 * ratio, 4200, 2.8, 0.055, 'bandpass');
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
        gain.connect(ctx.destination);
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
            og.connect(ctx.destination);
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
        g.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.06);

        this._playFilteredNoise(ctx, t, 0.016, 2600 * mult, 4800, 3.2, 0.042, 'highpass');
    }

    /** Soft silicone-on-silicone rubbery *thwip* when sweeping a dragged cord across another cable! */
    public playCordBrush(): void {
        const ctx = this._ensureCtx();
        if (!ctx) return;
        const t = ctx.currentTime;
        this._playFilteredNoise(ctx, t, 0.022, 1100, 1750, 2.6, 0.032, 'bandpass');
        this._playSoftTone(ctx, t, 'sine', 310, 240, 0.036, 0.032);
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
        g.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.12);
        this._playFilteredNoise(ctx, t, 0.045, 2200, 720, 2.2, 0.036, 'bandpass');
    }

    /** Deep tactile mechanical *THOCK* + crisp 3.5mm jack latch click when plugging into a socket */
    public playPlugSnap(reducedCrossings: boolean, colorIndex = 0): void {
        const ctx = this._ensureCtx();
        if (!ctx) return;
        const t = ctx.currentTime;
        const ratio = COLOR_PICK_RATIOS[((colorIndex % COLOR_PICK_RATIOS.length) + COLOR_PICK_RATIOS.length) % COLOR_PICK_RATIOS.length];

        // Low woody thock body
        const body = ctx.createOscillator();
        const bg = ctx.createGain();
        body.type = 'triangle';
        body.frequency.setValueAtTime(255, t);
        body.frequency.exponentialRampToValueAtTime(86, t + 0.09);
        bg.gain.setValueAtTime(0.24, t);
        bg.gain.exponentialRampToValueAtTime(0.001, t + 0.115);
        body.connect(bg);
        bg.connect(ctx.destination);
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
        cg.connect(ctx.destination);
        click.start(t + 0.008);
        click.stop(t + 0.092);

        // Tactile micro-snap latch noise
        this._playFilteredNoise(ctx, t, 0.016, 1900, 3400, 2.4, 0.06, 'bandpass');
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
        gain.connect(ctx.destination);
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
            g.connect(ctx.destination);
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
        g.connect(ctx.destination);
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
            g.connect(ctx.destination);
            osc.start(st);
            osc.stop(st + 0.36);
        }
    }

    /** Signature elastic rope *TWANG + Silicone Whip + Zip-Pop* climbing pentatonic scale on cascading clears! */
    public playRopeTwangClear(combo: number, isYEarphone = false): void {
        const ctx = this._ensureCtx();
        if (!ctx) return;
        const t = ctx.currentTime;
        const noteHz = PENTATONIC_HZ[Math.min(PENTATONIC_HZ.length - 1, Math.max(0, combo - 1))];

        // 1. Warm tactile sub-punch + crisp silicone whip transient
        this._playSoftTone(ctx, t, 'sine', 142, 54, 0.13, 0.11);
        this._playFilteredNoise(ctx, t, 0.026, 1800, 4400, 2.2, 0.07, 'bandpass');

        // 2. Elastic string twang sweep
        const twang = ctx.createOscillator();
        const tg = ctx.createGain();
        twang.type = 'triangle';
        twang.frequency.setValueAtTime(noteHz * 0.5, t);
        twang.frequency.exponentialRampToValueAtTime(noteHz, t + 0.065);
        twang.frequency.exponentialRampToValueAtTime(noteHz * 1.48, t + 0.24);
        tg.gain.setValueAtTime(0.001, t);
        tg.gain.linearRampToValueAtTime(0.21, t + 0.014);
        tg.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
        twang.connect(tg);
        tg.connect(ctx.destination);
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
        bg.connect(ctx.destination);
        bell.start(t + 0.036);
        bell.stop(t + 0.36);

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
        g.connect(ctx.destination);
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
        g.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.065);
    }

    /** Chunky mechanical DJ turntable jog-wheel ratchet click + vinyl scratch chirp + lock-in thock (🔄)! */
    public playDialClick(): void {
        const ctx = this._ensureCtx();
        if (!ctx) return;
        const t = ctx.currentTime;

        // 0. Authentic DJ vinyl jog-wheel brush/scratch chirp!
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
            tg.connect(ctx.destination);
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
        sg.connect(ctx.destination);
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
        lg.connect(ctx.destination);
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

    /**
     * Frame-driven 112 BPM 16-step live multi-track synthesizer (zero setInterval drift, zero external assets!).
     * Active stems electrify live as colored jacks power on or cables clear, updating zero-GC `eqLevels`.
     * Adapts subtle groove warmth/punch cleanly to the active Real-Life Scene Theme!
     */
    public stepMusicLoop(
        dt: number,
        activeStemMask: readonly boolean[],
        isPlaying: boolean,
        highEnergy = false,
        sceneTheme: SkinThemeId = 'toy'
    ): void {
        const decay = dt * 3.5;
        for (let i = 0; i < this.eqLevels.length; i++) {
            this.eqLevels[i] = Math.max(0, this.eqLevels[i] - decay);
        }
        if (!isPlaying) {
            this._beatAccum = 0;
            return;
        }

        const stepSec = 60 / ROPE_FEEL.SYNTH_BPM / 4;
        this._beatAccum += dt;
        if (this._beatAccum < stepSec) return;
        this._beatAccum -= stepSec;
        if (this._beatAccum > stepSec) this._beatAccum = 0;

        const step = this._stepIdx;
        this._stepIdx = (this._stepIdx + 1) & 15;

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
            (step === 2 || step === 6 || step === 10 || step === 14 || step === 15 || (highEnergy && step % 2 === 0))
        ) {
            this.eqLevels[3] = 0.76;
        }
        if (activeStemMask[4] && ARP_STEP_HZ[step] !== undefined) {
            this.eqLevels[4] = 0.9;
        }
        if (activeStemMask[5] && LEAD_STEP_HZ[step] !== undefined) {
            this.eqLevels[5] = 0.96;
        }

        // Only emit actual WebAudio notes when Music is unmuted, not in an ad, & cleanly unlocked
        if (this._musicMuted || this._adSuspended || !this._primed || !this._ctx || this._ctx.state !== 'running') return;
        const ctx = this._ctx;
        const t = ctx.currentTime;
        const isClub = sceneTheme === 'djdeck';
        const isWarm = sceneTheme === 'wood' || sceneTheme === 'denim';

        if (activeCount === 0) {
            if (step === 0 || step === 8) {
                this._playSoftTone(ctx, t, 'sine', isClub ? 105 : 96, 50, 0.028, 0.14);
            }
            return;
        }

        // Stem 0: Cozy Lo-Fi Kick + Wooden Rim (punchier on DJ Deck!)
        if (activeStemMask[0]) {
            if (step === 0 || step === 6 || step === 8 || step === 14) {
                this._playSoftTone(ctx, t, 'sine', isClub ? 132 : 120, 42, isClub ? 0.105 : 0.09, 0.13);
            }
            if (step === 4 || step === 12) {
                this._playSoftTone(ctx, t, 'triangle', 760, 390, 0.042, 0.045);
            }
        }
        // Stem 1: Warm Sub Bass
        if (activeStemMask[1]) {
            const hz = BASS_STEP_HZ[step];
            if (hz !== undefined) {
                this._playSoftTone(ctx, t, isClub ? 'sawtooth' : 'triangle', hz, hz * 0.995, isClub ? 0.036 : 0.06, 0.24);
            }
        }
        // Stem 2: Rhodes Electric Piano Chords (extra warm on Wood/Denim)
        if (activeStemMask[2]) {
            const chord = CHORD_STEP_HZ[step];
            if (chord) {
                for (let c = 0; c < chord.length; c++) {
                    this._playSoftTone(ctx, t, 'sine', chord[c], chord[c], isWarm ? 0.031 : 0.026, 0.42);
                }
            }
        }
        // Stem 3: Crisp Silky Filtered-Noise Hi-Hat Groove
        if (
            activeStemMask[3] &&
            (step === 2 || step === 6 || step === 10 || step === 14 || step === 15 || (highEnergy && step % 4 === 0))
        ) {
            this._playFilteredNoise(ctx, t, 0.024, isClub ? 7200 : 6500, 8400, 2.0, isClub ? 0.034 : 0.028, 'highpass');
        }
        // Stem 4: Plucky Synth Marimba Arp + gentle 130ms studio echo tap!
        if (activeStemMask[4]) {
            const hz = ARP_STEP_HZ[step];
            if (hz !== undefined) {
                this._playSoftTone(ctx, t, 'sine', hz, hz * 1.004, 0.042, 0.16);
                this._playSoftTone(ctx, t + 0.13, 'sine', hz, hz, 0.013, 0.14);
            }
        }
        // Stem 5: Sparkling Bell Lead + airy studio echo tap!
        if (activeStemMask[5]) {
            const hz = LEAD_STEP_HZ[step];
            if (hz !== undefined) {
                this._playSoftTone(ctx, t, 'sine', hz, hz, 0.036, 0.34);
                this._playSoftTone(ctx, t + 0.135, 'sine', hz, hz, 0.012, 0.26);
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
        dur: number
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
        g.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + dur + 0.015);
    }

    public playVictory(stars = 3): void {
        for (let i = 0; i < this.eqLevels.length; i++) this.eqLevels[i] = 1.0;
        const ctx = this._ensureCtx();
        if (!ctx) return;
        const t = ctx.currentTime;
        // Full-band celebratory Cmaj9 chord swell + ascending brass-bell turnaround!
        this._playSoftTone(ctx, t, 'triangle', 130.81, 130.81, 0.14, 0.78);
        this._playSoftTone(ctx, t, 'sine', 261.63, 261.63, 0.055, 0.7);
        this._playSoftTone(ctx, t, 'sine', 329.63, 329.63, 0.05, 0.7);
        const notes = stars >= 3 ? [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51] : [523.25, 659.25, 783.99, 1046.5];
        for (let i = 0; i < notes.length; i++) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            const st = t + i * 0.068;
            osc.type = i >= notes.length - 2 ? 'sine' : 'triangle';
            osc.frequency.setValueAtTime(notes[i], st);
            g.gain.setValueAtTime(0.001, st);
            g.gain.linearRampToValueAtTime(0.16, st + 0.014);
            g.gain.exponentialRampToValueAtTime(0.001, st + 0.48);
            osc.connect(g);
            g.connect(ctx.destination);
            osc.start(st);
            osc.stop(st + 0.5);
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
            g.connect(ctx.destination);
            osc.start(st);
            osc.stop(st + 0.26);
        }
    }
}
