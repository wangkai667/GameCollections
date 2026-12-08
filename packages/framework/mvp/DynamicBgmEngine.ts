/**
 * Shared 4-Layer Adaptive WebAudio BGM Sequencer (Stage 7 Audio-Visual Upgrade).
 *
 * Delivers seamless, zero-KB interactive video-game music across 4 dynamic intensity layers:
 *   - 'explore' : Atmospheric minor-9th synth pad + subtle sub pulse
 *   - 'combat'  : + Driving 16-step synth bassline + crisp electronic drums (kick/snare/hat)
 *   - 'boss_p1' : + Aggressive sawtooth power-riff + double-kick accents
 *   - 'boss_p2' : + High-octave frenzy arpeggio lead + accelerated BPM + brass alarm stabs
 *
 * Supports two curated thematic scores ('cyber_arena' for Arena Grapple 3D,
 * 'midnight_noir' for Midnight Rescue), Air Bullet-Time lowpass/tempo dilation,
 * smooth exponential crossfades, and deterministic state snapshots for unit tests & HUD EQ bars.
 */

export type BgmThemeId = 'cyber_arena' | 'midnight_noir';
export type BgmIntensityState = 'explore' | 'combat' | 'boss_p1' | 'boss_p2';

export interface BgmLayerGains {
    pad: number;
    rhythm: number;
    riff: number;
    frenzy: number;
}

export interface BgmContextInput {
    playing: boolean;
    bossAlive: boolean;
    bossPhase: number;
    frenzyTrigger: boolean; // Blood-Moon Overtime, Overclock Surge, or Style Rank >= S
    inCombat: boolean; // Active enemies engaged / combo >= 2 / mid-action
    combo?: number; // Optional live combo count: >=5 forces percussion, >=15 triggers frenzy lead
}

export interface BgmSnapshot {
    theme: BgmThemeId;
    state: BgmIntensityState;
    bpm: number;
    beatPhase: number; // 0..1 within current quarter beat
    stepIndex: number;
    layers: BgmLayerGains;
    color: string;
    labelZh: string;
    labelEn: string;
}

interface BgmThemeSpec {
    bpmByState: Record<BgmIntensityState, number>;
    padRoots: readonly number[]; // 4-bar chord root frequencies (Hz)
    bassPattern: readonly number[]; // 16-step bass frequencies (Hz, 0 = rest)
    riffPattern: readonly number[]; // 16-step boss power riff (Hz, 0 = rest)
    arpPattern: readonly number[]; // 16-step Phase-2 frenzy arpeggio lead (Hz)
}

const TARGET_LAYERS: Record<BgmIntensityState, BgmLayerGains> = {
    explore: { pad: 1.0, rhythm: 0.0, riff: 0.0, frenzy: 0.0 },
    combat: { pad: 0.72, rhythm: 0.92, riff: 0.0, frenzy: 0.0 },
    boss_p1: { pad: 0.62, rhythm: 1.0, riff: 0.9, frenzy: 0.0 },
    boss_p2: { pad: 0.54, rhythm: 1.0, riff: 1.0, frenzy: 1.0 },
};

const STATE_META: Record<BgmIntensityState, { color: string; labelZh: string; labelEn: string }> = {
    explore: { color: '#38BDF8', labelZh: '潜行', labelEn: 'CALM' },
    combat: { color: '#4ADE80', labelZh: '激战', labelEn: 'COMBAT' },
    boss_p1: { color: '#F59E0B', labelZh: '首领', labelEn: 'BOSS' },
    boss_p2: { color: '#F43F5E', labelZh: '狂暴', labelEn: 'FRENZY' },
};

const BGM_THEMES: Record<BgmThemeId, BgmThemeSpec> = {
    // D-Minor Kinetic Synth-Metal (ULTRAKILL / Ghostrunner energy)
    cyber_arena: {
        bpmByState: { explore: 126, combat: 136, boss_p1: 144, boss_p2: 152 },
        padRoots: [146.83, 116.54, 130.81, 110.0], // D3 -> Bb2 -> C3 -> A2
        bassPattern: [
            73.42, 0, 73.42, 73.42, 87.31, 0, 73.42, 0,
            65.41, 0, 65.41, 73.42, 82.41, 0, 58.27, 65.41,
        ],
        riffPattern: [
            146.83, 0, 174.61, 146.83, 0, 196.0, 174.61, 0,
            233.08, 0, 220.0, 174.61, 196.0, 0, 164.81, 146.83,
        ],
        arpPattern: [
            587.33, 698.46, 880.0, 698.46, 587.33, 880.0, 1046.5, 880.0,
            466.16, 587.33, 698.46, 880.0, 659.25, 783.99, 880.0, 1174.66,
        ],
    },
    // C-Minor Midnight Synthwave (Hotline Miami / Cyberpunk Noir)
    midnight_noir: {
        bpmByState: { explore: 112, combat: 122, boss_p1: 130, boss_p2: 138 },
        padRoots: [130.81, 103.83, 116.54, 98.0], // C3 -> Ab2 -> Bb2 -> G2
        bassPattern: [
            65.41, 65.41, 0, 65.41, 77.78, 0, 65.41, 0,
            51.91, 51.91, 0, 58.27, 65.41, 0, 49.0, 58.27,
        ],
        riffPattern: [
            130.81, 0, 155.56, 0, 174.61, 155.56, 130.81, 0,
            207.65, 0, 196.0, 155.56, 174.61, 196.0, 155.56, 146.83,
        ],
        arpPattern: [
            523.25, 622.25, 783.99, 622.25, 523.25, 783.99, 932.33, 783.99,
            415.3, 523.25, 622.25, 783.99, 587.33, 698.46, 783.99, 1046.5,
        ],
    },
};

/** Pure deterministic combat state -> adaptive music intensity resolver. */
export function resolveBgmIntensity(input: BgmContextInput): BgmIntensityState {
    if (!input.playing) return 'explore';
    const combo = input.combo ?? 0;
    if (input.bossAlive) {
        return input.bossPhase >= 2 || input.frenzyTrigger || combo >= 15 ? 'boss_p2' : 'boss_p1';
    }
    if (input.frenzyTrigger || combo >= 15) return 'boss_p2';
    return input.inCombat || combo >= 5 ? 'combat' : 'explore';
}

export class DynamicBgmEngine {
    public readonly theme: BgmThemeId;
    public enabled = true;
    public state: BgmIntensityState = 'explore';
    public bpm: number;
    public stepIndex = 0;
    public beatPhase = 0;
    public readonly layers: BgmLayerGains = { pad: 1.0, rhythm: 0.0, riff: 0.0, frenzy: 0.0 };

    private _stepAccum = 0;
    private _noiseBuf: AudioBuffer | null = null;
    private _bgmBus: GainNode | null = null;
    private _duckBus: GainNode | null = null;
    private _bgmFilter: BiquadFilterNode | null = null;
    private _boundCtx: AudioContext | null = null;
    private _boundDest: AudioNode | null = null;
    private _lastFilterFreq = -1;
    private _lastMasterGain = -1;
    private _hurtMuffleTimer = 0;
    private _hurtMuffleCutoff = 540;
    private _hbAccum = 0;

    constructor(theme: BgmThemeId) {
        this.theme = theme;
        this.bpm = BGM_THEMES[theme].bpmByState.explore;
    }

    /** Attach lazily to the game's unlocked AudioContext (safe to call repeatedly or headless). */
    public attachContext(ctx: AudioContext | null, destNode: AudioNode | null = null): void {
        if (!ctx) return;
        const targetDest = destNode ?? ctx.destination;
        if (this._boundCtx === ctx) {
            if (this._bgmBus && this._boundDest !== targetDest) {
                try {
                    this._bgmBus.disconnect();
                } catch {}
                this._bgmBus.connect(targetDest);
                this._boundDest = targetDest;
            }
            return;
        }
        this._boundCtx = ctx;
        this._boundDest = targetDest;
        this._bgmFilter = ctx.createBiquadFilter();
        this._bgmFilter.type = 'lowpass';
        this._bgmFilter.frequency.value = 14000;
        this._duckBus = ctx.createGain();
        this._duckBus.gain.value = 1.0;
        this._bgmBus = ctx.createGain();
        this._bgmBus.gain.value = 0.24;
        this._bgmFilter.connect(this._duckBus);
        this._duckBus.connect(this._bgmBus);
        this._bgmBus.connect(targetDest);
        this._lastFilterFreq = 14000;
        this._lastMasterGain = 0.24;

        const sr = ctx.sampleRate;
        const buf = ctx.createBuffer(1, Math.floor(sr * 0.14), sr);
        const data = buf.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        this._noiseBuf = buf;
    }

    /** Sidechain duck BGM briefly on heavy hits/finishers so impact transients punch cleanly. */
    public triggerDuck(depth = 0.38, holdSec = 0.08, releaseSec = 0.22): void {
        if (!this._duckBus || !this._boundCtx || this._boundCtx.state !== 'running') return;
        const now = this._boundCtx.currentTime;
        const clampedDepth = Math.max(0.15, Math.min(0.85, depth));
        try {
            this._duckBus.gain.cancelScheduledValues(now);
            this._duckBus.gain.setValueAtTime(this._duckBus.gain.value, now);
            this._duckBus.gain.linearRampToValueAtTime(clampedDepth, now + 0.02);
            this._duckBus.gain.setValueAtTime(clampedDepth, now + 0.02 + Math.max(0.02, holdSec));
            this._duckBus.gain.linearRampToValueAtTime(1.0, now + 0.02 + Math.max(0.02, holdSec) + Math.max(0.06, releaseSec));
        } catch {}
    }

    /** Muffle BGM through a tight lowpass momentarily when the player takes damage. */
    public triggerHurtMuffle(cutoffHz = 540, durationSec = 0.26): void {
        this._hurtMuffleCutoff = Math.max(280, Math.min(1200, cutoffHz));
        this._hurtMuffleTimer = Math.max(this._hurtMuffleTimer, Math.max(0.1, durationSec));
        if (this._bgmFilter && this._boundCtx && this._boundCtx.state === 'running') {
            this._lastFilterFreq = this._hurtMuffleCutoff;
            this._bgmFilter.frequency.setTargetAtTime(this._hurtMuffleCutoff, this._boundCtx.currentTime, 0.02);
        }
    }

    /** Procedural sub-bass lub-dub heartbeat when player HP drops below 28%. */
    public tickHeartbeat(dt: number, hpRatio: number, muted: boolean): void {
        if (muted || !this.enabled || hpRatio <= 0 || hpRatio >= 0.28 || !this._boundCtx || !this._boundDest) {
            this._hbAccum = 0;
            return;
        }
        if (this._boundCtx.state !== 'running') return;
        const urgency = Math.max(0, Math.min(1, (0.28 - hpRatio) / 0.24));
        const interval = 0.88 - urgency * 0.34;
        this._hbAccum += dt;
        if (this._hbAccum < interval) return;
        this._hbAccum = 0;
        const ctx = this._boundCtx;
        const dest = this._boundDest;
        const now = ctx.currentTime;
        const gainAmt = 0.14 + urgency * 0.12;
        const beats = [0, 0.16];
        for (let i = 0; i < beats.length; i++) {
            const t = now + beats[i];
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(i === 0 ? 68 : 58, t);
            osc.frequency.exponentialRampToValueAtTime(36, t + 0.11);
            g.gain.setValueAtTime(0.001, t);
            g.gain.linearRampToValueAtTime(i === 0 ? gainAmt : gainAmt * 0.72, t + 0.018);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
            osc.connect(g);
            g.connect(dest);
            osc.start(t);
            osc.stop(t + 0.14);
        }
    }

    public getSnapshot(): BgmSnapshot {
        const meta = STATE_META[this.state];
        return {
            theme: this.theme,
            state: this.state,
            bpm: Math.round(this.bpm),
            beatPhase: this.beatPhase,
            stepIndex: this.stepIndex,
            layers: { ...this.layers },
            color: meta.color,
            labelZh: meta.labelZh,
            labelEn: meta.labelEn,
        };
    }

    /** Advance adaptive layer crossfades and trigger scheduled 16th-note musical layers. */
    public tick(
        dt: number,
        ctxInput: BgmContextInput,
        muted: boolean,
        slowMo = false,
        audioCtx: AudioContext | null = null,
        destNode: AudioNode | null = null
    ): BgmIntensityState {
        if (audioCtx) this.attachContext(audioCtx, destNode);
        const target = resolveBgmIntensity(ctxInput);
        this.state = target;

        const spec = BGM_THEMES[this.theme];
        const targetBpm = spec.bpmByState[target] * (slowMo ? 0.8 : 1.0);
        const k = Math.min(1, dt * 3.2);
        this.bpm += (targetBpm - this.bpm) * k;

        const tgt = TARGET_LAYERS[target];
        this.layers.pad += (tgt.pad - this.layers.pad) * k;
        this.layers.rhythm += (tgt.rhythm - this.layers.rhythm) * k;
        this.layers.riff += (tgt.riff - this.layers.riff) * k;
        this.layers.frenzy += (tgt.frenzy - this.layers.frenzy) * k;

        const stepSec = 60 / (this.bpm * 4); // 16th-note grid
        this._stepAccum += dt;
        const quarterSec = stepSec * 4;
        this.beatPhase = (this._stepAccum % quarterSec) / quarterSec;

        if (this._hurtMuffleTimer > 0) {
            this._hurtMuffleTimer = Math.max(0, this._hurtMuffleTimer - dt);
        }
        if (this._bgmFilter && this._boundCtx) {
            const desiredFreq =
                this._hurtMuffleTimer > 0
                    ? this._hurtMuffleCutoff
                    : slowMo
                      ? 950
                      : target === 'explore'
                        ? 4200
                        : 14500;
            if (Math.abs(desiredFreq - this._lastFilterFreq) > 1) {
                this._lastFilterFreq = desiredFreq;
                this._bgmFilter.frequency.setTargetAtTime(
                    desiredFreq,
                    this._boundCtx.currentTime,
                    this._hurtMuffleTimer > 0 ? 0.025 : 0.08
                );
            }
        }
        if (this._bgmBus && this._boundCtx) {
            const masterGain = !this.enabled || muted ? 0.0 : ctxInput.playing ? 0.24 : 0.12;
            if (Math.abs(masterGain - this._lastMasterGain) > 0.002) {
                this._lastMasterGain = masterGain;
                this._bgmBus.gain.setTargetAtTime(masterGain, this._boundCtx.currentTime, 0.06);
            }
        }

        while (this._stepAccum >= stepSec) {
            this._stepAccum -= stepSec;
            const step = this.stepIndex % 16;
            const bar = Math.floor(this.stepIndex / 16) % 4;
            this.stepIndex++;
            if (this.enabled && !muted && this._boundCtx && this._bgmFilter && this._boundCtx.state === 'running') {
                this._triggerStep(this._boundCtx, this._bgmFilter, spec, step, bar, stepSec);
            }
        }
        return this.state;
    }

    private _triggerStep(
        ctx: AudioContext,
        dest: AudioNode,
        spec: BgmThemeSpec,
        step: number,
        bar: number,
        stepSec: number
    ): void {
        const t = ctx.currentTime;

        // Layer 0: Atmospheric Minor Synth Pad chord swell on beat 0 of every bar
        if (step === 0 && this.layers.pad > 0.04) {
            const root = spec.padRoots[bar % spec.padRoots.length];
            const chord = [root, root * 1.1892, root * 1.4983]; // minor triad
            for (let i = 0; i < chord.length; i++) {
                const osc = ctx.createOscillator();
                const g = ctx.createGain();
                osc.type = i === 0 ? 'triangle' : 'sine';
                osc.frequency.setValueAtTime(chord[i], t);
                const peak = (i === 0 ? 0.14 : 0.075) * this.layers.pad;
                g.gain.setValueAtTime(0.001, t);
                g.gain.linearRampToValueAtTime(peak, t + 0.18);
                g.gain.exponentialRampToValueAtTime(0.001, t + stepSec * 15.5);
                osc.connect(g);
                g.connect(dest);
                osc.start(t);
                osc.stop(t + stepSec * 16);
            }
        }

        // Layer 1: Driving 16-Step Synth Bass + Electronic Kick / Snare / Hi-Hat
        if (this.layers.rhythm > 0.05) {
            const rGain = this.layers.rhythm;
            const bFreq = spec.bassPattern[step];
            if (bFreq > 0) {
                const osc = ctx.createOscillator();
                const g = ctx.createGain();
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(bFreq, t);
                g.gain.setValueAtTime(0.16 * rGain, t);
                g.gain.exponentialRampToValueAtTime(0.001, t + stepSec * 0.92);
                osc.connect(g);
                g.connect(dest);
                osc.start(t);
                osc.stop(t + stepSec);
            }
            // Four-on-the-floor Kick + Boss Double-Kick on step 14
            const kickHit = step % 4 === 0 || (this.layers.riff > 0.4 && step === 14);
            if (kickHit) {
                const kOsc = ctx.createOscillator();
                const kg = ctx.createGain();
                kOsc.type = 'sine';
                kOsc.frequency.setValueAtTime(128, t);
                kOsc.frequency.exponentialRampToValueAtTime(38, t + 0.11);
                kg.gain.setValueAtTime(0.32 * rGain, t);
                kg.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
                kOsc.connect(kg);
                kg.connect(dest);
                kOsc.start(t);
                kOsc.stop(t + 0.14);
            }
            // Crisp Snare on beats 4 & 12
            if ((step === 4 || step === 12) && this._noiseBuf) {
                const sn = ctx.createBufferSource();
                sn.buffer = this._noiseBuf;
                const bp = ctx.createBiquadFilter();
                bp.type = 'bandpass';
                bp.frequency.setValueAtTime(1900, t);
                const sg = ctx.createGain();
                sg.gain.setValueAtTime(0.18 * rGain, t);
                sg.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
                sn.connect(bp);
                bp.connect(sg);
                sg.connect(dest);
                sn.start(t);
                sn.stop(t + 0.1);
            }
            // Crisp Off-beat Hi-Hat (16th-note frenzy hats in Boss P2!)
            if (this._noiseBuf && (step % 2 === 1 || this.layers.frenzy > 0.5)) {
                const hh = ctx.createBufferSource();
                hh.buffer = this._noiseBuf;
                const hp = ctx.createBiquadFilter();
                hp.type = 'highpass';
                hp.frequency.setValueAtTime(6800, t);
                const hg = ctx.createGain();
                hg.gain.setValueAtTime((step % 2 === 1 ? 0.075 : 0.042) * rGain, t);
                hg.gain.exponentialRampToValueAtTime(0.001, t + 0.032);
                hh.connect(hp);
                hp.connect(hg);
                hg.connect(dest);
                hh.start(t);
                hh.stop(t + 0.036);
            }
        }

        // Layer 2: Aggressive Boss Power-Riff Saw/Square Lead
        if (this.layers.riff > 0.05) {
            const rf = spec.riffPattern[step];
            if (rf > 0) {
                const osc = ctx.createOscillator();
                const g = ctx.createGain();
                osc.type = 'square';
                osc.frequency.setValueAtTime(rf, t);
                g.gain.setValueAtTime(0.12 * this.layers.riff, t);
                g.gain.exponentialRampToValueAtTime(0.001, t + stepSec * 1.45);
                osc.connect(g);
                g.connect(dest);
                osc.start(t);
                osc.stop(t + stepSec * 1.5);
            }
        }

        // Layer 3: Phase-2 / Blood-Moon / Overclock High-Octave Arpeggio Frenzy Lead!
        if (this.layers.frenzy > 0.05) {
            const af = spec.arpPattern[step];
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(af, t);
            g.gain.setValueAtTime(0.085 * this.layers.frenzy, t);
            g.gain.exponentialRampToValueAtTime(0.001, t + stepSec * 0.82);
            osc.connect(g);
            g.connect(dest);
            osc.start(t);
            osc.stop(t + stepSec * 0.88);
        }
    }
}
