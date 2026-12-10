/**
 * 《解开耳机线》 (Tangle Master 2.5D × Audio Patchbay v2.5) — Pure Procedural WebAudio ASMR & Multi-Track Synth Engine.
 * Zero external MP3/WAV assets:
 * - Tactile plug suction plops, magnetic socket ticks, mechanical jack thocks, DJ rotary dial ratchet clicks,
 *   metallic bolt clinks, and climbing pentatonic elastic rope twangs on cascading clears!
 * - Live 6-Stem Procedural Multi-Track Lo-Fi Groove: each cable maps to a musical stem (Kick/Rim, Warm Bass,
 *   Rhodes Chords, Hi-Hat Groove, Pluck Arp, Sparkle Lead) that electrifies live as jacks power on & ropes clear,
 *   driving real-time zero-GC EQ spectrum levels!
 */
import { ROPE_FEEL } from './UntangleConfig';

const PENTATONIC_HZ = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];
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
    private _muted = false;
    private _primed = false;
    private _beatAccum = 0;
    private _stepIdx = 0;

    /** Live 0..1 pre-allocated EQ visualizer envelopes for the 6 musical stems (zero GC!) */
    public readonly eqLevels: number[] = [0, 0, 0, 0, 0, 0];

    public get muted(): boolean {
        return this._muted;
    }

    public setMuted(muted: boolean): void {
        this._muted = muted;
    }

    public unlock(): void {
        if (this._muted) return;
        const ctx = this._ensureCtx();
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

    private _ensureCtx(): AudioContext | null {
        if (this._muted || typeof window === 'undefined') return null;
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

    /** Crisp upward suction *plop* when lifting a chunky plug out of its socket */
    public playPlugPick(): void {
        const ctx = this._ensureCtx();
        if (!ctx) return;
        const t = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(240, t);
        osc.frequency.exponentialRampToValueAtTime(580, t + 0.085);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.18, t + 0.014);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.12);
    }

    /** Delicate magnetic *tick* on neutral socket, or sparkling harmonic chime when hovering a clearing drop! */
    public playSocketHover(willClearCount = 0): void {
        const ctx = this._ensureCtx();
        if (!ctx) return;
        const t = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = willClearCount >= 1 ? 'sine' : 'triangle';
        const baseFreq = willClearCount >= 2 ? 1174.66 : willClearCount === 1 ? 987.77 : 860;
        osc.frequency.setValueAtTime(baseFreq, t);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.38, t + (willClearCount >= 1 ? 0.06 : 0.025));
        gain.gain.setValueAtTime(willClearCount >= 1 ? 0.11 : 0.06, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + (willClearCount >= 1 ? 0.12 : 0.035));
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + (willClearCount >= 1 ? 0.13 : 0.04));

        if (willClearCount >= 1) {
            const ov = ctx.createOscillator();
            const og = ctx.createGain();
            ov.type = 'sine';
            ov.frequency.setValueAtTime(baseFreq * 1.5, t + 0.02);
            og.gain.setValueAtTime(0.07, t + 0.02);
            og.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
            ov.connect(og);
            og.connect(ctx.destination);
            ov.start(t + 0.02);
            ov.stop(t + 0.15);
        }
    }

    /** Ultra-crisp live silicone uncross *pop* as red crossing sparks disappear while dragging! */
    public playCrossingPop(): void {
        const ctx = this._ensureCtx();
        if (!ctx) return;
        const t = ctx.currentTime;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(640, t);
        osc.frequency.exponentialRampToValueAtTime(980, t + 0.038);
        g.gain.setValueAtTime(0.065, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.055);
    }

    /** Smooth reverse-suction tone when tapping Undo */
    public playUndoWhoosh(): void {
        const ctx = this._ensureCtx();
        if (!ctx) return;
        const t = ctx.currentTime;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(480, t);
        osc.frequency.exponentialRampToValueAtTime(220, t + 0.085);
        g.gain.setValueAtTime(0.12, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.11);
    }

    /** Deep tactile mechanical *THOCK* when plugging a head solidly into a socket */
    public playPlugSnap(reducedCrossings: boolean): void {
        const ctx = this._ensureCtx();
        if (!ctx) return;
        const t = ctx.currentTime;

        // Low woody thock body
        const body = ctx.createOscillator();
        const bg = ctx.createGain();
        body.type = 'triangle';
        body.frequency.setValueAtTime(260, t);
        body.frequency.exponentialRampToValueAtTime(92, t + 0.09);
        bg.gain.setValueAtTime(0.24, t);
        bg.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
        body.connect(bg);
        bg.connect(ctx.destination);
        body.start(t);
        body.stop(t + 0.12);

        // Crisp metallic jack click
        const click = ctx.createOscillator();
        const cg = ctx.createGain();
        click.type = 'sine';
        click.frequency.setValueAtTime(reducedCrossings ? 980 : 620, t + 0.01);
        click.frequency.exponentialRampToValueAtTime(reducedCrossings ? 1320 : 480, t + 0.065);
        cg.gain.setValueAtTime(0.11, t + 0.01);
        cg.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
        click.connect(cg);
        cg.connect(ctx.destination);
        click.start(t + 0.01);
        click.stop(t + 0.09);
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

    /** Signature elastic rope *TWANG + Zip-Pop* climbing pentatonic scale on cascading auto-clears! */
    public playRopeTwangClear(combo: number): void {
        const ctx = this._ensureCtx();
        if (!ctx) return;
        const t = ctx.currentTime;
        const noteHz = PENTATONIC_HZ[Math.min(PENTATONIC_HZ.length - 1, Math.max(0, combo - 1))];

        // Elastic string twang sweep
        const twang = ctx.createOscillator();
        const tg = ctx.createGain();
        twang.type = 'triangle';
        twang.frequency.setValueAtTime(noteHz * 0.5, t);
        twang.frequency.exponentialRampToValueAtTime(noteHz, t + 0.07);
        twang.frequency.exponentialRampToValueAtTime(noteHz * 1.48, t + 0.24);
        tg.gain.setValueAtTime(0.001, t);
        tg.gain.linearRampToValueAtTime(0.22, t + 0.015);
        tg.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
        twang.connect(tg);
        tg.connect(ctx.destination);
        twang.start(t);
        twang.stop(t + 0.3);

        // Sparkling overtone marimba bell
        const bell = ctx.createOscillator();
        const bg = ctx.createGain();
        bell.type = 'sine';
        bell.frequency.setValueAtTime(noteHz * 2, t + 0.04);
        bg.gain.setValueAtTime(0.001, t + 0.04);
        bg.gain.linearRampToValueAtTime(0.14, t + 0.055);
        bg.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
        bell.connect(bg);
        bg.connect(ctx.destination);
        bell.start(t + 0.04);
        bell.stop(t + 0.36);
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

    /** Chunky mechanical DJ turntable jog-wheel ratchet click + rising spin whoosh (🔄)! */
    public playDialClick(): void {
        const ctx = this._ensureCtx();
        if (!ctx) return;
        const t = ctx.currentTime;

        // 3 rapid tactile mechanical detent ticks as the platter glides clockwise
        for (let i = 0; i < 3; i++) {
            const st = t + i * 0.048;
            const tk = ctx.createOscillator();
            const tg = ctx.createGain();
            tk.type = 'triangle';
            tk.frequency.setValueAtTime(980 + i * 160, st);
            tk.frequency.exponentialRampToValueAtTime(420, st + 0.028);
            tg.gain.setValueAtTime(0.08, st);
            tg.gain.exponentialRampToValueAtTime(0.001, st + 0.034);
            tk.connect(tg);
            tg.connect(ctx.destination);
            tk.start(st);
            tk.stop(st + 0.038);
        }

        // Smooth warm vinyl turntable sweep
        const sw = ctx.createOscillator();
        const sg = ctx.createGain();
        sw.type = 'sine';
        sw.frequency.setValueAtTime(170, t);
        sw.frequency.exponentialRampToValueAtTime(410, t + 0.14);
        sw.frequency.exponentialRampToValueAtTime(240, t + 0.22);
        sg.gain.setValueAtTime(0.001, t);
        sg.gain.linearRampToValueAtTime(0.13, t + 0.03);
        sg.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        sw.connect(sg);
        sg.connect(ctx.destination);
        sw.start(t);
        sw.stop(t + 0.25);

        // Crisp final magnetic lock-in detent click
        const lk = ctx.createOscillator();
        const lg = ctx.createGain();
        lk.type = 'triangle';
        lk.frequency.setValueAtTime(520, t + 0.17);
        lk.frequency.exponentialRampToValueAtTime(195, t + 0.23);
        lg.gain.setValueAtTime(0.13, t + 0.17);
        lg.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        lk.connect(lg);
        lg.connect(ctx.destination);
        lk.start(t + 0.17);
        lk.stop(t + 0.25);
    }

    /**
     * Frame-driven 112 BPM 16-step live multi-track synthesizer (zero setInterval drift, zero external assets!).
     * Active stems electrify live as colored jacks power on or cables clear, updating zero-GC `eqLevels`.
     */
    public stepMusicLoop(dt: number, activeStemMask: readonly boolean[], isPlaying: boolean): void {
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
        if (activeStemMask[3] && (step === 2 || step === 6 || step === 10 || step === 14 || step === 15)) {
            this.eqLevels[3] = 0.74;
        }
        if (activeStemMask[4] && ARP_STEP_HZ[step] !== undefined) {
            this.eqLevels[4] = 0.9;
        }
        if (activeStemMask[5] && LEAD_STEP_HZ[step] !== undefined) {
            this.eqLevels[5] = 0.96;
        }

        // Only emit actual WebAudio notes when unmuted & cleanly unlocked on user gesture
        if (this._muted || !this._primed || !this._ctx || this._ctx.state !== 'running') return;
        const ctx = this._ctx;
        const t = ctx.currentTime;

        if (activeCount === 0) {
            // Subtle warm lo-fi turntable heartbeat while all cords are still tangled
            if (step === 0 || step === 8) {
                this._playSoftTone(ctx, t, 'sine', 96, 52, 0.028, 0.14);
            }
            return;
        }

        // Stem 0: Cozy Lo-Fi Kick + Wooden Rim
        if (activeStemMask[0]) {
            if (step === 0 || step === 6 || step === 8 || step === 14) {
                this._playSoftTone(ctx, t, 'sine', 120, 44, 0.09, 0.13);
            }
            if (step === 4 || step === 12) {
                this._playSoftTone(ctx, t, 'triangle', 760, 390, 0.042, 0.045);
            }
        }
        // Stem 1: Warm Sub Bass
        if (activeStemMask[1]) {
            const hz = BASS_STEP_HZ[step];
            if (hz !== undefined) {
                this._playSoftTone(ctx, t, 'triangle', hz, hz * 0.995, 0.06, 0.24);
            }
        }
        // Stem 2: Rhodes Electric Piano Chords
        if (activeStemMask[2]) {
            const chord = CHORD_STEP_HZ[step];
            if (chord) {
                for (let c = 0; c < chord.length; c++) {
                    this._playSoftTone(ctx, t, 'sine', chord[c], chord[c], 0.026, 0.42);
                }
            }
        }
        // Stem 3: Crisp Silky Hi-Hat Groove
        if (activeStemMask[3] && (step === 2 || step === 6 || step === 10 || step === 14 || step === 15)) {
            this._playSoftTone(ctx, t, 'square', 4600, 3100, 0.015, 0.022);
        }
        // Stem 4: Plucky Synth Marimba Arp
        if (activeStemMask[4]) {
            const hz = ARP_STEP_HZ[step];
            if (hz !== undefined) {
                this._playSoftTone(ctx, t, 'sine', hz, hz * 1.004, 0.042, 0.16);
            }
        }
        // Stem 5: Sparkling Bell Lead
        if (activeStemMask[5]) {
            const hz = LEAD_STEP_HZ[step];
            if (hz !== undefined) {
                this._playSoftTone(ctx, t, 'sine', hz, hz, 0.036, 0.34);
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

    public playVictory(): void {
        for (let i = 0; i < this.eqLevels.length; i++) this.eqLevels[i] = 1.0;
        const ctx = this._ensureCtx();
        if (!ctx) return;
        const t = ctx.currentTime;
        // Full-band celebratory Cmaj9 arpeggio + warm bass foundation!
        this._playSoftTone(ctx, t, 'triangle', 130.81, 130.81, 0.14, 0.72);
        const notes = [523.25, 659.25, 783.99, 987.77, 1046.5];
        for (let i = 0; i < notes.length; i++) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            const st = t + i * 0.075;
            osc.type = i === notes.length - 1 ? 'sine' : 'triangle';
            osc.frequency.setValueAtTime(notes[i], st);
            g.gain.setValueAtTime(0.001, st);
            g.gain.linearRampToValueAtTime(0.16, st + 0.015);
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
