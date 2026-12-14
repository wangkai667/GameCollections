/**
 * 《一抽带一串：连锁收杂物》 (Chain Tidy) — Commercial ASMR Foley + Cozy Lo-Fi Kalimba BGM Engine.
 * Implements all GDD §5.2 waveforms + dynamic ambient lo-fi groove that energizes during Fever Mode,
 * plus bespoke ASMR foley for Tape Rip, Wooden Tray Avalanche, Flick Whoosh & Combo Tiers!
 */

// C Major Pentatonic Scale C5..G6 (GDD §5.2)
const PENTATONIC_HZ: readonly number[] = [
    523.25, // C5
    587.33, // D5
    659.25, // E5
    783.99, // G5
    880.0,  // A5
    1046.5, // C6
    1174.66,// D6
    1318.51,// E6
    1567.98,// G6
];

// Cozy Lo-Fi Kalimba arpeggio progression (Fmaj7 -> Em7 -> Dm7 -> Cmaj9)
const BGM_CHORDS: readonly (readonly number[])[] = [
    [174.61, 220.0, 261.63, 329.63], // Fmaj7
    [164.81, 196.0, 246.94, 293.66], // Em7
    [146.83, 174.61, 220.0, 261.63], // Dm7
    [130.81, 196.0, 246.94, 293.66], // Cmaj9
];

const BGM_MELODY_STEPS: readonly number[] = [0, 2, 3, 2, 1, 3, 2, 0];

export class ChainTidyAudio {
    private _ctx: AudioContext | null = null;
    private _master: GainNode | null = null;
    private _bgmBus: GainNode | null = null;
    private _noiseBuffer: AudioBuffer | null = null;
    private _vacuumSrc: AudioBufferSourceNode | null = null;
    private _vacuumGain: GainNode | null = null;
    private _vacuumActive = false;
    private _muted = false;
    private _bgmEnabled = true;
    private _adPaused = false;

    private _bgmStepTimer = 0;
    private _bgmStepIdx = 0;

    public get muted(): boolean {
        return this._muted;
    }

    public get bgmEnabled(): boolean {
        return this._bgmEnabled;
    }

    public setMuted(muted: boolean): void {
        this._muted = muted;
        this._syncMasterGain();
        if (muted && this._vacuumActive) {
            this.setVacuumLoop(false);
        }
    }

    public setBgmEnabled(enabled: boolean): void {
        this._bgmEnabled = enabled;
        if (this._bgmBus && this._ctx) {
            this._bgmBus.gain.setTargetAtTime(enabled ? 0.34 : 0.0001, this._ctx.currentTime, 0.08);
        }
    }

    public setAdPaused(paused: boolean): void {
        this._adPaused = paused;
        this._syncMasterGain();
    }

    private _syncMasterGain(): void {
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
                comp.threshold.value = -15;
                comp.knee.value = 18;
                comp.ratio.value = 6;
                comp.attack.value = 0.004;
                comp.release.value = 0.14;

                const air = this._ctx.createBiquadFilter();
                air.type = 'highshelf';
                air.frequency.value = 5400;
                air.gain.value = 1.8;

                const master = this._ctx.createGain();
                master.gain.value = this._muted || this._adPaused ? 0.0001 : 0.88;
                master.connect(air);
                air.connect(comp);
                comp.connect(this._ctx.destination);
                this._master = master;

                const bgmBus = this._ctx.createGain();
                bgmBus.gain.value = this._bgmEnabled ? 0.34 : 0.0001;
                bgmBus.connect(master);
                this._bgmBus = bgmBus;

                const len = Math.floor(this._ctx.sampleRate * 1.5);
                const buf = this._ctx.createBuffer(1, len, this._ctx.sampleRate);
                const ch = buf.getChannelData(0);
                for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
                this._noiseBuffer = buf;
            } catch {
                this._ctx = null;
            }
        }
        if (this._ctx && this._ctx.state === 'suspended') {
            this._ctx.resume().catch(() => {});
        }
    }

    private _ready(): { ctx: AudioContext; out: GainNode } | null {
        if (this._muted || this._adPaused) return null;
        if (!this._ctx || !this._master) this.unlock();
        if (!this._ctx || !this._master || this._ctx.state === 'suspended') return null;
        return { ctx: this._ctx, out: this._master };
    }

    /** Per-frame Cozy Lo-Fi Kalimba & Soft Rhodes BGM Sequencer (energizes in Fever & tightens slightly in Danger!). */
    public stepBgm(dt: number, isPlaying: boolean, feverActive: boolean, dangerMode = false): void {
        if (!this._bgmEnabled || this._muted || this._adPaused || !this._ctx || !this._bgmBus) return;
        if (this._ctx.state === 'suspended') return;

        const stepInterval = feverActive ? 0.21 : isPlaying && dangerMode ? 0.26 : isPlaying ? 0.34 : 0.44;
        this._bgmStepTimer -= dt;
        if (this._bgmStepTimer > 0) return;
        this._bgmStepTimer = stepInterval;

        const ctx = this._ctx;
        const out = this._bgmBus;
        const now = ctx.currentTime;
        const chordIdx = Math.floor(this._bgmStepIdx / 8) % BGM_CHORDS.length;
        const stepInBar = this._bgmStepIdx % 8;
        const chord = BGM_CHORDS[chordIdx];

        // Warm soft Rhodes pad at bar downbeat
        if (stepInBar === 0) {
            for (let i = 0; i < 3; i++) {
                const osc = ctx.createOscillator();
                const g = ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(chord[i] * (feverActive ? 1.122 : 1.0), now);
                g.gain.setValueAtTime(0.0005, now);
                g.gain.linearRampToValueAtTime(0.055, now + 0.08);
                g.gain.exponentialRampToValueAtTime(0.0008, now + stepInterval * 7.2);
                osc.connect(g);
                g.connect(out);
                osc.start(now);
                osc.stop(now + stepInterval * 7.5);
            }
        }

        // Cozy plucked Kalimba melody note
        if (stepInBar % 2 === 0 || feverActive) {
            const noteIdx = BGM_MELODY_STEPS[stepInBar % BGM_MELODY_STEPS.length];
            const baseHz = chord[noteIdx % chord.length] * 2 * (feverActive ? 1.122 : 1.0);
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(baseHz, now);
            g.gain.setValueAtTime(0.001, now);
            g.gain.linearRampToValueAtTime(feverActive ? 0.11 : 0.075, now + 0.008);
            g.gain.exponentialRampToValueAtTime(0.0008, now + 0.32);
            osc.connect(g);
            g.connect(out);
            osc.start(now);
            osc.stop(now + 0.35);
        }

        // Crisp lo-fi shaker tick during Fever Mode!
        if (feverActive && this._noiseBuffer && stepInBar % 2 === 1) {
            const ns = ctx.createBufferSource();
            ns.buffer = this._noiseBuffer;
            const hp = ctx.createBiquadFilter();
            hp.type = 'highpass';
            hp.frequency.setValueAtTime(5200, now);
            const ng = ctx.createGain();
            ng.gain.setValueAtTime(0.045, now);
            ng.gain.exponentialRampToValueAtTime(0.0008, now + 0.045);
            ns.connect(hp);
            hp.connect(ng);
            ng.connect(out);
            ns.start(now);
            ns.stop(now + 0.055);
        }

        this._bgmStepIdx = (this._bgmStepIdx + 1) % 32;
    }

    /** Pickup: crisp short triangle sweep 340Hz -> 620Hz (GDD §5.2). */
    public playPickup(isAnchor = false): void {
        const r = this._ready();
        if (!r) return;
        const { ctx, out } = r;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(isAnchor ? 310 : 340, now);
        osc.frequency.exponentialRampToValueAtTime(isAnchor ? 740 : 620, now + 0.068);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(isAnchor ? 0.25 : 0.18, now + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.088);
        osc.connect(gain);
        gain.connect(out);
        osc.start(now);
        osc.stop(now + 0.095);
    }

    public playUnbind(): void {
        const r = this._ready();
        if (!r) return;
        const { ctx, out } = r;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(540, now);
        osc.frequency.exponentialRampToValueAtTime(280, now + 0.055);
        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
        osc.connect(gain);
        gain.connect(out);
        osc.start(now);
        osc.stop(now + 0.075);
    }

    /** ASMR Crinkly Tape Rip Sound (GDD §7.2 v1.1 Tape Seal!). */
    public playTapeRip(): void {
        const r = this._ready();
        if (!r || !this._noiseBuffer) return;
        const { ctx, out } = r;
        const now = ctx.currentTime;
        const ns = ctx.createBufferSource();
        ns.buffer = this._noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1600, now);
        bp.frequency.exponentialRampToValueAtTime(4400, now + 0.15);
        bp.Q.setValueAtTime(2.6, now);

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.28, now + 0.018);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);

        ns.connect(bp);
        bp.connect(g);
        g.connect(out);
        ns.start(now);
        ns.stop(now + 0.18);
    }

    /** ASMR Wooden Tray Slide & Clutter Cascade Clatter (GDD §7.2 v1.1 Pull-Out Tray!). */
    public playTrayAvalanche(): void {
        const r = this._ready();
        if (!r) return;
        const { ctx, out } = r;
        const now = ctx.currentTime;
        // 4 rapid ascending woody knock taps
        const taps = [240, 310, 390, 480];
        for (let i = 0; i < taps.length; i++) {
            const t0 = now + i * 0.036;
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(taps[i], t0);
            osc.frequency.exponentialRampToValueAtTime(taps[i] * 0.55, t0 + 0.055);
            g.gain.setValueAtTime(0.001, t0);
            g.gain.linearRampToValueAtTime(0.22, t0 + 0.005);
            g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.068);
            osc.connect(g);
            g.connect(out);
            osc.start(t0);
            osc.stop(t0 + 0.075);
        }
    }

    /** Soft upward flick-to-bin whoosh cue. */
    public playFlickWhoosh(): void {
        const r = this._ready();
        if (!r || !this._noiseBuffer) return;
        const { ctx, out } = r;
        const now = ctx.currentTime;
        const ns = ctx.createBufferSource();
        ns.buffer = this._noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(750, now);
        bp.frequency.exponentialRampToValueAtTime(2200, now + 0.10);
        bp.Q.setValueAtTime(1.8, now);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.14, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        ns.connect(bp);
        bp.connect(g);
        g.connect(out);
        ns.start(now);
        ns.stop(now + 0.12);
    }

    /** Collect Pop: ascending C-Major Pentatonic C5..G6 sine + soft marimba overtone (GDD §5.2). */
    public playPop(combo: number): void {
        const r = this._ready();
        if (!r) return;
        const { ctx, out } = r;
        const now = ctx.currentTime;
        const idx = Math.max(0, Math.min(PENTATONIC_HZ.length - 1, (combo - 1) % PENTATONIC_HZ.length));
        const octaveShift = combo > PENTATONIC_HZ.length ? 1.122 : 1.0;
        const freq = PENTATONIC_HZ[idx] * octaveShift;

        const osc = ctx.createOscillator();
        const over = ctx.createOscillator();
        const gain = ctx.createGain();
        const overGain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq * 0.94, now);
        osc.frequency.exponentialRampToValueAtTime(freq, now + 0.025);

        over.type = 'triangle';
        over.frequency.setValueAtTime(freq * 2, now);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.24, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);

        overGain.gain.setValueAtTime(0.06, now);
        overGain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);

        osc.connect(gain);
        over.connect(overGain);
        overGain.connect(gain);
        gain.connect(out);

        osc.start(now);
        over.start(now);
        osc.stop(now + 0.21);
        over.stop(now + 0.08);
    }

    /** Magnet Clink: shimmering metallic dual-sine 1680Hz + 2540Hz (GDD §5.2). */
    public playMagnetClink(): void {
        const r = this._ready();
        if (!r) return;
        const { ctx, out } = r;
        const now = ctx.currentTime;
        const freqs = [1680, 2540];
        for (let i = 0; i < freqs.length; i++) {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freqs[i], now);
            gain.gain.setValueAtTime(0.001, now);
            gain.gain.linearRampToValueAtTime(i === 0 ? 0.16 : 0.11, now + 0.004);
            gain.gain.exponentialRampToValueAtTime(0.001, now + (i === 0 ? 0.12 : 0.085));
            osc.connect(gain);
            gain.connect(out);
            osc.start(now);
            osc.stop(now + 0.13);
        }
    }

    /** Wrong Bin: descending sawtooth 210Hz -> 115Hz (GDD §5.2). */
    public playWrong(): void {
        const r = this._ready();
        if (!r) return;
        const { ctx, out } = r;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(210, now);
        osc.frequency.exponentialRampToValueAtTime(115, now + 0.18);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(740, now);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.20, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.20);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(out);
        osc.start(now);
        osc.stop(now + 0.22);
    }

    /** Urgent Countdown Tick: short square-wave tick during last 10s (GDD §5.2). */
    public playUrgentTick(): void {
        const r = this._ready();
        if (!r) return;
        const { ctx, out } = r;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(880, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.09, now + 0.004);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
        osc.connect(gain);
        gain.connect(out);
        osc.start(now);
        osc.stop(now + 0.055);
    }

    /** Continuous bandpass-filtered (620Hz) looping white noise for Fever Vacuum Mode (GDD §5.2). */
    public setVacuumLoop(active: boolean): void {
        if (active === this._vacuumActive) return;
        if (!active) {
            this._vacuumActive = false;
            if (this._vacuumGain && this._ctx) {
                const now = this._ctx.currentTime;
                this._vacuumGain.gain.cancelScheduledValues(now);
                this._vacuumGain.gain.setTargetAtTime(0.0001, now, 0.06);
            }
            const src = this._vacuumSrc;
            this._vacuumSrc = null;
            this._vacuumGain = null;
            if (src) {
                setTimeout(() => {
                    try {
                        src.stop();
                        src.disconnect();
                    } catch {
                        // ignore
                    }
                }, 180);
            }
            return;
        }

        const r = this._ready();
        if (!r || !this._noiseBuffer) return;
        const { ctx, out } = r;
        const now = ctx.currentTime;
        const src = ctx.createBufferSource();
        src.buffer = this._noiseBuffer;
        src.loop = true;

        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(620, now);
        bp.Q.setValueAtTime(1.5, now);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.14, now + 0.16);

        src.connect(bp);
        bp.connect(gain);
        gain.connect(out);
        src.start(now);

        this._vacuumSrc = src;
        this._vacuumGain = gain;
        this._vacuumActive = true;
    }

    public playFeverFanfare(): void {
        const r = this._ready();
        if (!r) return;
        const { ctx, out } = r;
        const now = ctx.currentTime;
        const notes = [523.25, 659.25, 783.99, 1046.5];
        for (let i = 0; i < notes.length; i++) {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            const t0 = now + i * 0.055;
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(notes[i], t0);
            gain.gain.setValueAtTime(0.001, t0);
            gain.gain.linearRampToValueAtTime(0.18, t0 + 0.012);
            gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
            osc.connect(gain);
            gain.connect(out);
            osc.start(t0);
            osc.stop(t0 + 0.24);
        }
    }

    /** Sparkling crystalline ice shatter chime for Frost Chill event! */
    public playIceShatter(): void {
        const r = this._ready();
        if (!r) return;
        const { ctx, out } = r;
        const now = ctx.currentTime;
        const freqs = [2093, 2637, 3136, 3520];
        for (let i = 0; i < freqs.length; i++) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            const t0 = now + i * 0.022;
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freqs[i], t0);
            osc.frequency.exponentialRampToValueAtTime(freqs[i] * 0.85, t0 + 0.14);
            g.gain.setValueAtTime(0.001, t0);
            g.gain.linearRampToValueAtTime(0.14, t0 + 0.004);
            g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.16);
            osc.connect(g);
            g.connect(out);
            osc.start(t0);
            osc.stop(t0 + 0.18);
        }
    }

    /** Ethereal downward crystal freeze sweep for Time Freeze booster! */
    public playTimeFreeze(): void {
        const r = this._ready();
        if (!r) return;
        const { ctx, out } = r;
        const now = ctx.currentTime;
        const notes = [1567.98, 1318.51, 1046.5, 783.99];
        for (let i = 0; i < notes.length; i++) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            const t0 = now + i * 0.055;
            osc.type = 'sine';
            osc.frequency.setValueAtTime(notes[i], t0);
            g.gain.setValueAtTime(0.001, t0);
            g.gain.linearRampToValueAtTime(0.16, t0 + 0.015);
            g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.36);
            osc.connect(g);
            g.connect(out);
            osc.start(t0);
            osc.stop(t0 + 0.38);
        }
    }

    /** Joyful golden coin cascade for Golden Piggy Bank catch! */
    public playPiggyCoinBurst(): void {
        const r = this._ready();
        if (!r) return;
        const { ctx, out } = r;
        const now = ctx.currentTime;
        const notes = [987.77, 1318.51, 1567.98, 1975.53, 2637.02];
        for (let i = 0; i < notes.length; i++) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            const t0 = now + i * 0.042;
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(notes[i], t0);
            g.gain.setValueAtTime(0.001, t0);
            g.gain.linearRampToValueAtTime(0.18, t0 + 0.008);
            g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.24);
            osc.connect(g);
            g.connect(out);
            osc.start(t0);
            osc.stop(t0 + 0.26);
        }
    }

    /** Bright retro twin-bell ding for +8s Alarm Clock bonus! */
    public playAlarmBonus(): void {
        const r = this._ready();
        if (!r) return;
        const { ctx, out } = r;
        const now = ctx.currentTime;
        for (let i = 0; i < 4; i++) {
            const t0 = now + i * 0.048;
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(i % 2 === 0 ? 1760 : 2093, t0);
            g.gain.setValueAtTime(0.001, t0);
            g.gain.linearRampToValueAtTime(0.17, t0 + 0.006);
            g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.14);
            osc.connect(g);
            g.connect(out);
            osc.start(t0);
            osc.stop(t0 + 0.16);
        }
    }

    /** Shimmering rainbow arpeggio for Sort Storm / Magnet Surge! */
    public playRainbowStorm(): void {
        const r = this._ready();
        if (!r) return;
        const { ctx, out } = r;
        const now = ctx.currentTime;
        const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
        for (let i = 0; i < notes.length; i++) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            const t0 = now + i * 0.038;
            osc.type = 'sine';
            osc.frequency.setValueAtTime(notes[i], t0);
            g.gain.setValueAtTime(0.001, t0);
            g.gain.linearRampToValueAtTime(0.16, t0 + 0.01);
            g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.25);
            osc.connect(g);
            g.connect(out);
            osc.start(t0);
            osc.stop(t0 + 0.28);
        }
    }

    /** Sparkling major-9th bell chime when an entire Category Bin hits 100% cleared! */
    public playBinClearedChord(): void {
        const r = this._ready();
        if (!r) return;
        const { ctx, out } = r;
        const now = ctx.currentTime;
        const notes = [587.33, 739.99, 880.0, 1174.66]; // D5-F#5-A5-D6 uplifting chime
        for (let i = 0; i < notes.length; i++) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            const t0 = now + i * 0.048;
            osc.type = i === notes.length - 1 ? 'sine' : 'triangle';
            osc.frequency.setValueAtTime(notes[i], t0);
            g.gain.setValueAtTime(0.001, t0);
            g.gain.linearRampToValueAtTime(0.19, t0 + 0.01);
            g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.34);
            osc.connect(g);
            g.connect(out);
            osc.start(t0);
            osc.stop(t0 + 0.38);
        }
    }

    public playUnlockChime(): void {
        const r = this._ready();
        if (!r) return;
        const { ctx, out } = r;
        const now = ctx.currentTime;
        const notes = [659.25, 880, 1174.66];
        for (let i = 0; i < notes.length; i++) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            const t0 = now + i * 0.065;
            osc.type = 'sine';
            osc.frequency.setValueAtTime(notes[i], t0);
            g.gain.setValueAtTime(0.001, t0);
            g.gain.linearRampToValueAtTime(0.17, t0 + 0.01);
            g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.30);
            osc.connect(g);
            g.connect(out);
            osc.start(t0);
            osc.stop(t0 + 0.34);
        }
    }

    public playXrayPing(): void {
        const r = this._ready();
        if (!r) return;
        const { ctx, out } = r;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(660, now);
        osc.frequency.exponentialRampToValueAtTime(1320, now + 0.22);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.18, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc.connect(gain);
        gain.connect(out);
        osc.start(now);
        osc.stop(now + 0.30);
    }

    public playScatterBoom(): void {
        const r = this._ready();
        if (!r) return;
        const { ctx, out } = r;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(185, now);
        osc.frequency.exponentialRampToValueAtTime(52, now + 0.22);
        gain.gain.setValueAtTime(0.28, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
        osc.connect(gain);
        gain.connect(out);
        osc.start(now);
        osc.stop(now + 0.28);

        if (this._noiseBuffer) {
            const ns = ctx.createBufferSource();
            ns.buffer = this._noiseBuffer;
            const lp = ctx.createBiquadFilter();
            lp.type = 'lowpass';
            lp.frequency.setValueAtTime(1100, now);
            const ng = ctx.createGain();
            ng.gain.setValueAtTime(0.16, now);
            ng.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
            ns.connect(lp);
            lp.connect(ng);
            ng.connect(out);
            ns.start(now);
            ns.stop(now + 0.18);
        }
    }

    public playVictoryFanfare(): void {
        const r = this._ready();
        if (!r) return;
        const { ctx, out } = r;
        const now = ctx.currentTime;
        const chord = [523.25, 659.25, 783.99, 1046.5, 1318.51];
        for (let i = 0; i < chord.length; i++) {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            const t0 = now + i * 0.075;
            osc.type = i === chord.length - 1 ? 'sine' : 'triangle';
            osc.frequency.setValueAtTime(chord[i], t0);
            gain.gain.setValueAtTime(0.001, t0);
            gain.gain.linearRampToValueAtTime(0.20, t0 + 0.015);
            gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.44);
            osc.connect(gain);
            gain.connect(out);
            osc.start(t0);
            osc.stop(t0 + 0.48);
        }
    }

    public playFail(): void {
        const r = this._ready();
        if (!r) return;
        const { ctx, out } = r;
        const now = ctx.currentTime;
        const notes = [392, 349.23, 293.66];
        for (let i = 0; i < notes.length; i++) {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            const t0 = now + i * 0.13;
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(notes[i], t0);
            gain.gain.setValueAtTime(0.16, t0);
            gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.24);
            osc.connect(gain);
            gain.connect(out);
            osc.start(t0);
            osc.stop(t0 + 0.26);
        }
    }

    public dispose(): void {
        this.setVacuumLoop(false);
        if (this._ctx) {
            this._ctx.close().catch(() => {});
            this._ctx = null;
        }
        this._master = null;
        this._bgmBus = null;
        this._noiseBuffer = null;
    }
}
