/**
 * 《一抽带一串：连锁收杂物》 (Chain Tidy) — Commercial Studio ASMR Foley + 4-Layer Adaptive Cozy BGM Engine.
 * Features:
 * - 8-bar (A/B section) Cozy Lo-Fi Rhodes + Plucked Kalimba + Warm Wood-Bass + Dynamic Combo Percussion + Fever Glockenspiel
 * - Smooth BGM Lowpass Ducking (`duckBgmLowpass`) on blocked/danger hits for tactile immersion
 * - Dual-layer (low woody body + crisp high sparkle) ASMR Foley for every tap, chain launch, pop, box seal, hold park/flush, tape rip, tray avalanche & UI interaction!
 */

// 2-Octave C-Major Pentatonic Scale (C5..C7) with gentle harmonic ceiling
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

// Quantized Adaptive 5-Layer BGM Escalation Constants (zero magic numbers!)
export const BGM_ESCALATION = {
    idleStepSec: 0.43,
    playBaseStepSec: 0.345,
    playMinStepSec: 0.252,
    dangerStepSec: 0.265,
    feverStepSec: 0.212,
    comboPercMin: 3,
    comboBassBounceMin: 6,
    comboKickMin: 8,
    comboSparkleMin: 10,
    sprintProgressMin: 0.82,
    maxComboTempoBoost: 0.048,
    maxProgressTempoBoost: 0.045,
} as const;

export interface BgmEscalationState {
    stepInterval: number;
    percGain: number;
    kickEnabled: boolean;
    bassBounce: boolean;
    sparkleGain: number;
    sprintActive: boolean;
    keyLift: number;
}

/** Pure deterministic BGM tempo & 5-layer stem intensity curve (100% unit-testable in Node!). */
export function computeBgmEscalation(
    isPlaying: boolean,
    feverActive: boolean,
    dangerMode: boolean,
    combo: number,
    clearProgress: number
): BgmEscalationState {
    const p = Math.max(0, Math.min(1, clearProgress));
    const c = Math.max(0, Math.floor(combo));
    const sprintActive = isPlaying && p >= BGM_ESCALATION.sprintProgressMin;

    let stepInterval: number;
    if (!isPlaying) {
        stepInterval = BGM_ESCALATION.idleStepSec;
    } else if (feverActive) {
        stepInterval = BGM_ESCALATION.feverStepSec;
    } else {
        const comboFrac = Math.min(1, c / 15);
        const comboBoost = comboFrac * BGM_ESCALATION.maxComboTempoBoost;
        const progressBoost = p * BGM_ESCALATION.maxProgressTempoBoost + (sprintActive ? 0.018 : 0);
        const raw = Math.max(
            BGM_ESCALATION.playMinStepSec,
            BGM_ESCALATION.playBaseStepSec - comboBoost - progressBoost
        );
        stepInterval = dangerMode ? Math.min(raw, BGM_ESCALATION.dangerStepSec) : raw;
    }

    const percGain = feverActive
        ? 1.0
        : !isPlaying
          ? 0.0001
          : c >= BGM_ESCALATION.comboKickMin || sprintActive
            ? 0.92
            : c >= BGM_ESCALATION.comboPercMin
              ? 0.65
              : 0.0001;

    const sparkleGain = feverActive
        ? 1.0
        : !isPlaying
          ? 0.0001
          : c >= 15
            ? 0.95
            : c >= BGM_ESCALATION.comboSparkleMin
              ? 0.72
              : sprintActive
                ? 0.56
                : 0.0001;

    const kickEnabled = isPlaying && (feverActive || sprintActive || c >= BGM_ESCALATION.comboKickMin);
    const bassBounce = isPlaying && (feverActive || sprintActive || c >= BGM_ESCALATION.comboBassBounceMin);
    const keyLift = feverActive ? 1.12246 : sprintActive && c >= 10 ? 1.05946 : 1.0;

    return {
        stepInterval,
        percGain,
        kickEnabled,
        bassBounce,
        sparkleGain,
        sprintActive,
        keyLift,
    };
}

// 8-Bar Cozy Studio Progression (Section A: Fmaj7 -> Em7 -> Dm7 -> Cmaj9; Section B: Fmaj7 -> G6 -> Em7 -> Am9)
const BGM_CHORDS: readonly (readonly number[])[] = [
    [174.61, 220.0, 261.63, 329.63], // Bar 0: Fmaj7
    [164.81, 196.0, 246.94, 293.66], // Bar 1: Em7
    [146.83, 174.61, 220.0, 261.63], // Bar 2: Dm7
    [130.81, 196.0, 246.94, 293.66], // Bar 3: Cmaj9
    [174.61, 220.0, 261.63, 329.63], // Bar 4: Fmaj7
    [196.0, 246.94, 293.66, 329.63], // Bar 5: G6
    [164.81, 196.0, 246.94, 329.63], // Bar 6: Em7(add11)
    [220.0, 261.63, 329.63, 392.0],  // Bar 7: Am7
];

// Three charming Japanese-cozy melodic motifs (Section A gentle, Section B uplifting, Section C sprint/high-combo sparkle)
const BGM_MELODY_A: readonly number[] = [0, -1, 2, 3, 2, -1, 1, 3];
const BGM_MELODY_B: readonly number[] = [2, 3, 1, -1, 3, 2, 0, 2];
const BGM_MELODY_C: readonly number[] = [3, 2, 3, 1, 2, 3, 0, 3];

export class ChainTidyAudio {
    private _ctx: AudioContext | null = null;
    private _master: GainNode | null = null;
    private _bgmBus: GainNode | null = null;
    private _bgmFilter: BiquadFilterNode | null = null;
    private _percBus: GainNode | null = null;
    private _sparkleBus: GainNode | null = null;
    private _noiseBuffer: AudioBuffer | null = null;
    private _muted = false;
    private _bgmEnabled = true;
    private _adPaused = false;

    private _bgmStepTimer = 0;
    private _bgmStepIdx = 0;
    private _percTarget = 0;
    private _sparkleTarget = 0;

    public get muted(): boolean {
        return this._muted;
    }

    public get bgmEnabled(): boolean {
        return this._bgmEnabled;
    }

    public setMuted(muted: boolean): void {
        this._muted = muted;
        this._syncMasterGain();
    }

    public setBgmEnabled(enabled: boolean): void {
        this._bgmEnabled = enabled;
        if (this._bgmBus && this._ctx) {
            this._bgmBus.gain.setTargetAtTime(enabled ? 0.36 : 0.0001, this._ctx.currentTime, 0.08);
        }
    }

    public setAdPaused(paused: boolean): void {
        this._adPaused = paused;
        this._syncMasterGain();
    }

    private _syncMasterGain(): void {
        if (!this._master || !this._ctx) return;
        const target = this._muted || this._adPaused ? 0.0001 : 0.9;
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
                comp.ratio.value = 5.5;
                comp.attack.value = 0.004;
                comp.release.value = 0.14;

                const air = this._ctx.createBiquadFilter();
                air.type = 'highshelf';
                air.frequency.value = 5200;
                air.gain.value = 2.0;

                const master = this._ctx.createGain();
                master.gain.value = this._muted || this._adPaused ? 0.0001 : 0.9;
                master.connect(air);
                air.connect(comp);
                comp.connect(this._ctx.destination);
                this._master = master;

                // BGM warmth lowpass filter (supports brief tactile lowpass ducking!)
                const bgmFilter = this._ctx.createBiquadFilter();
                bgmFilter.type = 'lowpass';
                bgmFilter.frequency.value = 16000;
                bgmFilter.Q.value = 0.7;

                const bgmBus = this._ctx.createGain();
                bgmBus.gain.value = this._bgmEnabled ? 0.36 : 0.0001;
                bgmBus.connect(bgmFilter);
                bgmFilter.connect(master);
                this._bgmBus = bgmBus;
                this._bgmFilter = bgmFilter;

                // Dedicated Combo Percussion Sub-Bus (smoothly fades in at combo >= 3, full kick at combo >= 8 or Fever!)
                const percBus = this._ctx.createGain();
                percBus.gain.value = 0.0001;
                percBus.connect(bgmBus);
                this._percBus = percBus;

                // Dedicated High-Combo & Final-Sprint Glockenspiel Sparkle Sub-Bus (combo >= 10, Sprint, or Fever!)
                const sparkleBus = this._ctx.createGain();
                sparkleBus.gain.value = 0.0001;
                sparkleBus.connect(bgmBus);
                this._sparkleBus = sparkleBus;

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

    /** Tactile BGM lowpass dip (`680Hz` for `260ms`) on danger/blocked hits — subtle AAA feel! */
    public duckBgmLowpass(durationSec = 0.26, cutoffHz = 680): void {
        if (!this._ctx || !this._bgmFilter) return;
        const now = this._ctx.currentTime;
        this._bgmFilter.frequency.cancelScheduledValues(now);
        this._bgmFilter.frequency.setTargetAtTime(cutoffHz, now, 0.025);
        this._bgmFilter.frequency.setTargetAtTime(16000, now + durationSec, 0.14);
    }

    /**
     * 5-Layer Rhythmic Escalating Cozy Studio BGM Sequencer:
     * - Smooth tempo ramp driven by BOTH board clear progress (0..1) and active combo!
     * - Layer 1: Warm strummed Rhodes chords + groovy wood-bass (adds upbeat syncopation at combo >= 6)
     * - Layer 2: Playful A/B/C Plucked Kalimba melody (shifts to radiant Section C motif during sprint or combo >= 10)
     * - Layer 3: Dynamic Percussion Bus — shaker & wood-rim at combo >= 3, warm lo-fi kick at combo >= 8 / sprint / Fever
     * - Layer 4: Celesta/Glockenspiel Sparkle Bus — smoothly opens up at combo >= 10, final sprint (>=82%), or Fever
     * - Layer 5: Realistic dual-pulse "lub-dub" low heartbeat in Danger mode (never harsh!)
     */
    public stepBgm(
        dt: number,
        isPlaying: boolean,
        feverActive: boolean,
        dangerMode = false,
        combo = 0,
        clearProgress = 0
    ): void {
        if (!this._bgmEnabled || this._muted || this._adPaused || !this._ctx || !this._bgmBus) return;
        if (this._ctx.state === 'suspended') return;

        const esc = computeBgmEscalation(isPlaying, feverActive, dangerMode, combo, clearProgress);

        // Smoothly cross-fade Percussion & Sparkle stems over ~350ms (zero abrupt pop-in!)
        if (this._percBus && Math.abs(esc.percGain - this._percTarget) > 0.01) {
            this._percTarget = esc.percGain;
            this._percBus.gain.setTargetAtTime(esc.percGain, this._ctx.currentTime, 0.16);
        }
        if (this._sparkleBus && Math.abs(esc.sparkleGain - this._sparkleTarget) > 0.01) {
            this._sparkleTarget = esc.sparkleGain;
            this._sparkleBus.gain.setTargetAtTime(esc.sparkleGain, this._ctx.currentTime, 0.20);
        }

        const stepInterval = esc.stepInterval;
        this._bgmStepTimer -= dt;
        if (this._bgmStepTimer > 0) return;
        this._bgmStepTimer = stepInterval;

        const ctx = this._ctx;
        const out = this._bgmBus;
        const now = ctx.currentTime;
        const barIdx = Math.floor(this._bgmStepIdx / 8) % BGM_CHORDS.length;
        const stepInBar = this._bgmStepIdx % 8;
        const chord = BGM_CHORDS[barIdx];
        const keyLift = esc.keyLift;

        // Layer 1a: Gently strummed warm Rhodes chord on bar downbeat
        if (stepInBar === 0) {
            for (let i = 0; i < chord.length; i++) {
                const t0 = now + i * 0.020;
                const osc = ctx.createOscillator();
                const g = ctx.createGain();
                osc.type = i === 0 ? 'triangle' : 'sine';
                osc.frequency.setValueAtTime(chord[i] * keyLift, t0);
                g.gain.setValueAtTime(0.0005, t0);
                g.gain.linearRampToValueAtTime(i === 0 ? 0.052 : 0.044, t0 + 0.055);
                g.gain.exponentialRampToValueAtTime(0.0007, t0 + stepInterval * 7.4);
                osc.connect(g);
                g.connect(out);
                osc.start(t0);
                osc.stop(t0 + stepInterval * 7.6);
            }
        }

        // Layer 1b: Muted wood-bass pulse (adds groovy syncopated octave bounce at combo >= 6 / sprint / Fever!)
        const playBassBeat =
            stepInBar === 0 ||
            (isPlaying && stepInBar === 4) ||
            (esc.bassBounce && (stepInBar === 3 || stepInBar === 6));
        if (playBassBeat) {
            const octaveBoost = stepInBar === 3 || stepInBar === 6 ? 1.5 : 1.0;
            const bassHz = chord[0] * 0.5 * octaveBoost * keyLift;
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(bassHz, now);
            g.gain.setValueAtTime(0.001, now);
            const peak = stepInBar === 0 ? 0.115 : stepInBar === 4 ? 0.078 : 0.056;
            g.gain.linearRampToValueAtTime(peak, now + 0.012);
            g.gain.exponentialRampToValueAtTime(0.0008, now + stepInterval * (stepInBar === 0 ? 2.2 : 1.4));
            osc.connect(g);
            g.connect(out);
            osc.start(now);
            osc.stop(now + stepInterval * 2.3);
        }

        // Layer 2: Playful A/B/C Plucked Kalimba Melody
        const motif =
            esc.sprintActive || combo >= BGM_ESCALATION.comboSparkleMin
                ? BGM_MELODY_C
                : barIdx < 4
                  ? BGM_MELODY_A
                  : BGM_MELODY_B;
        const noteSlot = motif[stepInBar];
        if (noteSlot >= 0 && (isPlaying || stepInBar % 2 === 0)) {
            const baseHz = chord[noteSlot % chord.length] * 2 * keyLift;
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(baseHz, now);
            g.gain.setValueAtTime(0.001, now);
            g.gain.linearRampToValueAtTime(feverActive ? 0.105 : esc.sprintActive ? 0.088 : 0.072, now + 0.007);
            g.gain.exponentialRampToValueAtTime(0.0008, now + 0.28);
            osc.connect(g);
            g.connect(out);
            osc.start(now);
            osc.stop(now + 0.31);
        }

        // Layer 3: Dynamic Lo-Fi Shaker, Wood-Rim & Warm Kick Groove (scales with combo & sprint!)
        if (this._percBus && this._percTarget > 0.05) {
            if (this._noiseBuffer && (stepInBar % 2 === 1 || (esc.kickEnabled && stepInBar === 6))) {
                const ns = ctx.createBufferSource();
                ns.buffer = this._noiseBuffer;
                const hp = ctx.createBiquadFilter();
                hp.type = 'highpass';
                hp.frequency.setValueAtTime(stepInBar % 2 === 1 ? 5600 : 7200, now);
                const ng = ctx.createGain();
                ng.gain.setValueAtTime(stepInBar % 2 === 1 ? 0.044 : 0.026, now);
                ng.gain.exponentialRampToValueAtTime(0.0008, now + 0.040);
                ns.connect(hp);
                hp.connect(ng);
                ng.connect(this._percBus);
                ns.start(now);
                ns.stop(now + 0.048);
            }
            if (stepInBar === 2 || stepInBar === 6) {
                const rim = ctx.createOscillator();
                const rg = ctx.createGain();
                rim.type = 'triangle';
                rim.frequency.setValueAtTime(780, now);
                rim.frequency.exponentialRampToValueAtTime(340, now + 0.024);
                rg.gain.setValueAtTime(0.001, now);
                rg.gain.linearRampToValueAtTime(0.058, now + 0.003);
                rg.gain.exponentialRampToValueAtTime(0.0008, now + 0.038);
                rim.connect(rg);
                rg.connect(this._percBus);
                rim.start(now);
                rim.stop(now + 0.044);
            }
            // Warm cozy lo-fi kick punch on beats 0 & 4 when combo >= 8, Final Sprint, or Fever!
            if (esc.kickEnabled && (stepInBar === 0 || stepInBar === 4)) {
                const kick = ctx.createOscillator();
                const kg = ctx.createGain();
                kick.type = 'sine';
                kick.frequency.setValueAtTime(118, now);
                kick.frequency.exponentialRampToValueAtTime(46, now + 0.075);
                kg.gain.setValueAtTime(0.001, now);
                kg.gain.linearRampToValueAtTime(0.125, now + 0.005);
                kg.gain.exponentialRampToValueAtTime(0.0008, now + 0.11);
                kick.connect(kg);
                kg.connect(this._percBus);
                kick.start(now);
                kick.stop(now + 0.125);
            }
        }

        // Layer 4: Sparkling Celesta / Glockenspiel Upper Counter-Arpeggio (combo >= 10, Sprint, or Fever!)
        if (this._sparkleBus && this._sparkleTarget > 0.05 && (stepInBar === 1 || stepInBar === 5 || (feverActive && stepInBar === 7))) {
            const glockHz = chord[(stepInBar + barIdx) % chord.length] * 4 * keyLift;
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(glockHz, now);
            g.gain.setValueAtTime(0.001, now);
            g.gain.linearRampToValueAtTime(0.052, now + 0.006);
            g.gain.exponentialRampToValueAtTime(0.0008, now + 0.24);
            osc.connect(g);
            g.connect(this._sparkleBus);
            osc.start(now);
            osc.stop(now + 0.27);
        }

        // Layer 5: Realistic Warm Dual-Pulse "Lub-Dub" Heartbeat during 6/7 Hold Danger or <=15s Urgent!
        if (isPlaying && dangerMode && !feverActive && (stepInBar === 0 || stepInBar === 4)) {
            for (let b = 0; b < 2; b++) {
                const t0 = now + b * 0.125;
                const hb = ctx.createOscillator();
                const hg = ctx.createGain();
                hb.type = 'sine';
                hb.frequency.setValueAtTime(b === 0 ? 74 : 62, t0);
                hb.frequency.exponentialRampToValueAtTime(b === 0 ? 46 : 40, t0 + 0.085);
                hg.gain.setValueAtTime(0.001, t0);
                hg.gain.linearRampToValueAtTime(b === 0 ? 0.12 : 0.085, t0 + 0.009);
                hg.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.12);
                hb.connect(hg);
                hg.connect(out);
                hb.start(t0);
                hb.stop(t0 + 0.135);
            }
        }

        this._bgmStepIdx = (this._bgmStepIdx + 1) % 64;
    }

    /** Crisp tactile wooden marimba UI click for buttons! */
    public playUiClick(): void {
        const r = this._ready();
        if (!r) return;
        const { ctx, out } = r;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(640, now);
        osc.frequency.exponentialRampToValueAtTime(920, now + 0.032);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.13, now + 0.004);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.046);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.052);
    }

    /** Playful soft bubble-flip sound for switching tabs or pages! */
    public playUiTab(): void {
        const r = this._ready();
        if (!r) return;
        const { ctx, out } = r;
        const now = ctx.currentTime;
        const freqs = [523.25, 783.99];
        for (let i = 0; i < 2; i++) {
            const t0 = now + i * 0.028;
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freqs[i], t0);
            g.gain.setValueAtTime(0.001, t0);
            g.gain.linearRampToValueAtTime(0.10, t0 + 0.005);
            g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.055);
            osc.connect(g);
            g.connect(out);
            osc.start(t0);
            osc.stop(t0 + 0.062);
        }
    }

    /** Clean directional toggle click (bright up for ON, cozy down for OFF). */
    public playUiToggle(on: boolean): void {
        const r = this._ready();
        if (!r) return;
        const { ctx, out } = r;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(on ? 520 : 720, now);
        osc.frequency.exponentialRampToValueAtTime(on ? 820 : 440, now + 0.055);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.13, now + 0.006);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.068);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.075);
    }

    /** Soft muffled wooden thud when tapping an occluded/buried item (friendly, never harsh!). */
    public playBlockedThud(): void {
        const r = this._ready();
        if (!r) return;
        const { ctx, out } = r;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const lp = ctx.createBiquadFilter();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(195, now);
        osc.frequency.exponentialRampToValueAtTime(92, now + 0.075);
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(480, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.22, now + 0.006);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
        osc.connect(lp);
        lp.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.10);
    }

    /** Ceramic-tray placement clack when parking an item into the 6-slot Hold Bar (pitch rises with slot tension!). */
    public playHoldPark(slotCount: number, maxSlots: number): void {
        const r = this._ready();
        if (!r) return;
        const { ctx, out } = r;
        const now = ctx.currentTime;
        const ratio = Math.max(0, Math.min(1, slotCount / Math.max(1, maxSlots)));
        const baseHz = 330 + ratio * 230;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(baseHz, now);
        osc.frequency.exponentialRampToValueAtTime(baseHz * 0.78, now + 0.055);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.15, now + 0.005);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.08);

        // Gentle double-bell caution at 5/6 danger!
        if (slotCount >= maxSlots - 1) {
            const warn = ctx.createOscillator();
            const wg = ctx.createGain();
            warn.type = 'sine';
            warn.frequency.setValueAtTime(880, now + 0.03);
            wg.gain.setValueAtTime(0.001, now + 0.03);
            wg.gain.linearRampToValueAtTime(0.11, now + 0.036);
            wg.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
            warn.connect(wg);
            wg.connect(out);
            warn.start(now + 0.03);
            warn.stop(now + 0.15);
        }
    }

    /** Cascading upward harp glissando when Hold Bar auto-flushes ("绝境清槽")! */
    public playHoldFlush(count: number, clutchSave: boolean): void {
        const r = this._ready();
        if (!r) return;
        const { ctx, out } = r;
        const now = ctx.currentTime;
        const n = Math.max(2, Math.min(6, count));
        for (let i = 0; i < n; i++) {
            const t0 = now + i * 0.042;
            const hz = PENTATONIC_HZ[Math.min(PENTATONIC_HZ.length - 1, i + (clutchSave ? 2 : 0))];
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(hz, t0);
            g.gain.setValueAtTime(0.001, t0);
            g.gain.linearRampToValueAtTime(clutchSave ? 0.21 : 0.16, t0 + 0.008);
            g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.24);
            osc.connect(g);
            g.connect(out);
            osc.start(t0);
            osc.stop(t0 + 0.26);
        }
    }

    /** Bright coin arrival sparkle ding as flying coins hit the HUD coin pill! */
    public playCoinTick(index = 0): void {
        const r = this._ready();
        if (!r) return;
        const { ctx, out } = r;
        const now = ctx.currentTime;
        const hz = 1318.51 * Math.pow(1.06, Math.min(6, index));
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(hz, now);
        osc.frequency.exponentialRampToValueAtTime(hz * 1.18, now + 0.05);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.11, now + 0.004);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.11);
    }

    /** Crisp tactile ASMR basket landing "plop-tock" whose pitch ascends neatly as the box fills! */
    public playBoxLand(fillRatio: number, category: 'tech' | 'clothing' | 'daily' | 'snack' | 'study'): void {
        const r = this._ready();
        if (!r) return;
        const { ctx, out } = r;
        const now = ctx.currentTime;
        const clamped = Math.max(0, Math.min(1, fillRatio));
        const catOffset =
            category === 'tech'
                ? 1.08
                : category === 'clothing'
                  ? 0.94
                  : category === 'snack'
                    ? 1.04
                    : category === 'study'
                      ? 1.12
                      : 1.0;
        const idx = Math.min(PENTATONIC_HZ.length - 1, Math.floor(clamped * 5));
        const baseHz = PENTATONIC_HZ[idx] * 0.72 * catOffset;

        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(baseHz * 1.18, now);
        osc.frequency.exponentialRampToValueAtTime(baseHz, now + 0.045);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.14, now + 0.005);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.095);

        const chime = ctx.createOscillator();
        const cg = ctx.createGain();
        chime.type = 'sine';
        chime.frequency.setValueAtTime(baseHz * 2.0, now + 0.006);
        cg.gain.setValueAtTime(0.001, now + 0.006);
        cg.gain.linearRampToValueAtTime(0.06, now + 0.012);
        cg.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        chime.connect(cg);
        cg.connect(out);
        chime.start(now + 0.006);
        chime.stop(now + 0.12);
    }

    /** Ascending crystalline star-pop chime synced to Victory 1★ / 2★ / 3★ reveal! */
    public playStarPop(starIndex: number): void {
        const r = this._ready();
        if (!r) return;
        const { ctx, out } = r;
        const now = ctx.currentTime;
        const notes = [659.25, 783.99, 1046.5];
        const hz = notes[Math.max(0, Math.min(2, starIndex))];
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(hz, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.19, now + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.36);

        const spark = ctx.createOscillator();
        const sg = ctx.createGain();
        spark.type = 'sine';
        spark.frequency.setValueAtTime(hz * 2, now + 0.015);
        sg.gain.setValueAtTime(0.001, now + 0.015);
        sg.gain.linearRampToValueAtTime(0.09, now + 0.025);
        sg.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        spark.connect(sg);
        sg.connect(out);
        spark.start(now + 0.015);
        spark.stop(now + 0.26);
    }

    /** Adorable cozy 2-note chirp/purr when petting the desk companion! */
    public playCompanionChirp(): void {
        const r = this._ready();
        if (!r) return;
        const { ctx, out } = r;
        const now = ctx.currentTime;
        const notes = [783.99, 1046.5];
        for (let i = 0; i < 2; i++) {
            const t0 = now + i * 0.065;
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(notes[i] * 0.92, t0);
            osc.frequency.exponentialRampToValueAtTime(notes[i], t0 + 0.055);
            g.gain.setValueAtTime(0.001, t0);
            g.gain.linearRampToValueAtTime(0.14, t0 + 0.01);
            g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.14);
            osc.connect(g);
            g.connect(out);
            osc.start(t0);
            osc.stop(t0 + 0.15);
        }
    }

    /** Crisp 2-stage ASMR parcel sealing SFX: cardboard flap thump + packing-tape zip! */
    public playBoxSealZip(): void {
        const r = this._ready();
        if (!r) return;
        const { ctx, out } = r;
        const now = ctx.currentTime;

        // 1. Warm cardboard flap thump (0..75ms)
        const thump = ctx.createOscillator();
        const tg = ctx.createGain();
        thump.type = 'triangle';
        thump.frequency.setValueAtTime(175, now);
        thump.frequency.exponentialRampToValueAtTime(76, now + 0.07);
        tg.gain.setValueAtTime(0.001, now);
        tg.gain.linearRampToValueAtTime(0.24, now + 0.006);
        tg.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
        thump.connect(tg);
        tg.connect(out);
        thump.start(now);
        thump.stop(now + 0.095);

        // 2. Crisp packing tape zip sweep (35..145ms)
        const nBuf = this._noiseBuffer;
        if (nBuf) {
            const src = ctx.createBufferSource();
            src.buffer = nBuf;
            const bp = ctx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.Q.setValueAtTime(2.6, now + 0.035);
            bp.frequency.setValueAtTime(1450, now + 0.035);
            bp.frequency.exponentialRampToValueAtTime(4200, now + 0.155);
            const ng = ctx.createGain();
            ng.gain.setValueAtTime(0.001, now + 0.035);
            ng.gain.linearRampToValueAtTime(0.20, now + 0.055);
            ng.gain.exponentialRampToValueAtTime(0.001, now + 0.165);
            src.connect(bp);
            bp.connect(ng);
            ng.connect(out);
            src.start(now + 0.035);
            src.stop(now + 0.175);
        }
    }

    /** Whisper-soft wood bubble pop when excavating uncovers a buried item underneath! */
    public playUnburyPop(): void {
        const r = this._ready();
        if (!r) return;
        const { ctx, out } = r;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(420, now);
        osc.frequency.exponentialRampToValueAtTime(680, now + 0.045);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.07, now + 0.005);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + 0.065);
    }

    /** Pickup / Tap Launch: layered woody snap + juicy upward pitch pop (extra rich for Chain Anchors!). */
    public playPickup(isAnchor = false, chainSize = 1): void {
        const r = this._ready();
        if (!r) return;
        const { ctx, out } = r;
        const now = ctx.currentTime;

        // Layer 1: Warm tactile pop sweep
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(isAnchor ? 300 : 360, now);
        osc.frequency.exponentialRampToValueAtTime(isAnchor ? 780 : 640, now + 0.064);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(isAnchor ? 0.24 : 0.17, now + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.088);
        osc.connect(gain);
        gain.connect(out);
        osc.start(now);
        osc.stop(now + 0.095);

        // Layer 2: Crisp harmonic pluck when launching a multi-item chain!
        if (isAnchor && chainSize >= 2) {
            const chime = ctx.createOscillator();
            const cg = ctx.createGain();
            chime.type = 'sine';
            chime.frequency.setValueAtTime(880, now + 0.012);
            chime.frequency.exponentialRampToValueAtTime(1174.66, now + 0.085);
            cg.gain.setValueAtTime(0.001, now + 0.012);
            cg.gain.linearRampToValueAtTime(0.13, now + 0.02);
            cg.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
            chime.connect(cg);
            cg.connect(out);
            chime.start(now + 0.012);
            chime.stop(now + 0.14);
        }
    }

    public playUnbind(): void {
        const r = this._ready();
        if (!r) return;
        const { ctx, out } = r;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(300, now + 0.052);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.062);
        osc.connect(gain);
        gain.connect(out);
        osc.start(now);
        osc.stop(now + 0.072);
    }

    /** ASMR Crinkly Tape Rip Sound (bandpass rip + crisp snap transient). */
    public playTapeRip(): void {
        const r = this._ready();
        if (!r || !this._noiseBuffer) return;
        const { ctx, out } = r;
        const now = ctx.currentTime;
        const ns = ctx.createBufferSource();
        ns.buffer = this._noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1500, now);
        bp.frequency.exponentialRampToValueAtTime(4600, now + 0.15);
        bp.Q.setValueAtTime(2.5, now);

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.28, now + 0.016);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);

        ns.connect(bp);
        bp.connect(g);
        g.connect(out);
        ns.start(now);
        ns.stop(now + 0.18);
    }

    /** ASMR Wooden Tray Slide & Clutter Cascade Clatter. */
    public playTrayAvalanche(): void {
        const r = this._ready();
        if (!r) return;
        const { ctx, out } = r;
        const now = ctx.currentTime;
        const taps = [240, 315, 395, 495];
        for (let i = 0; i < taps.length; i++) {
            const t0 = now + i * 0.034;
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(taps[i], t0);
            osc.frequency.exponentialRampToValueAtTime(taps[i] * 0.56, t0 + 0.055);
            g.gain.setValueAtTime(0.001, t0);
            g.gain.linearRampToValueAtTime(0.22, t0 + 0.005);
            g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.068);
            osc.connect(g);
            g.connect(out);
            osc.start(t0);
            osc.stop(t0 + 0.075);
        }
    }

    /** Soft upward silky whoosh cue. */
    public playFlickWhoosh(): void {
        const r = this._ready();
        if (!r || !this._noiseBuffer) return;
        const { ctx, out } = r;
        const now = ctx.currentTime;
        const ns = ctx.createBufferSource();
        ns.buffer = this._noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(780, now);
        bp.frequency.exponentialRampToValueAtTime(2400, now + 0.095);
        bp.Q.setValueAtTime(1.8, now);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.14, now + 0.018);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.105);
        ns.connect(bp);
        bp.connect(g);
        g.connect(out);
        ns.start(now);
        ns.stop(now + 0.115);
    }

    /** Collect Pop: rich 2-layer ascending C-Major Pentatonic marimba + category material color + high-combo harmony shimmer! */
    public playPop(combo: number, category?: 'tech' | 'clothing' | 'daily' | 'snack' | 'study'): void {
        const r = this._ready();
        if (!r) return;
        const { ctx, out } = r;
        const now = ctx.currentTime;
        const clamped = Math.max(0, Math.min(PENTATONIC_HZ.length - 1, combo - 1));
        const freq = PENTATONIC_HZ[clamped];

        // Layer 1: Warm marimba body with subtle category material timbre nuance
        const osc = ctx.createOscillator();
        const over = ctx.createOscillator();
        const gain = ctx.createGain();
        const overGain = ctx.createGain();

        osc.type = category === 'clothing' ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq * (category === 'snack' ? 0.88 : 0.93), now);
        osc.frequency.exponentialRampToValueAtTime(freq, now + 0.022);

        const overMult = category === 'daily' ? 2.5 : category === 'tech' ? 3.0 : 2.0;
        over.type = category === 'daily' || category === 'study' ? 'sine' : 'triangle';
        over.frequency.setValueAtTime(Math.min(3520, freq * overMult), now);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.24, now + 0.010);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);

        overGain.gain.setValueAtTime(category === 'daily' ? 0.085 : 0.065, now);
        overGain.gain.exponentialRampToValueAtTime(0.001, now + 0.072);

        osc.connect(gain);
        over.connect(overGain);
        overGain.connect(gain);
        gain.connect(out);

        osc.start(now);
        over.start(now);
        osc.stop(now + 0.21);
        over.stop(now + 0.08);

        // Layer 2: Sparkling major-third / fifth harmony chime when combo >= 7 (pure dopamine ladder!)
        if (combo >= 7) {
            const harm = ctx.createOscillator();
            const hg = ctx.createGain();
            harm.type = 'sine';
            harm.frequency.setValueAtTime(Math.min(2637, freq * 1.25), now + 0.015);
            hg.gain.setValueAtTime(0.001, now + 0.015);
            hg.gain.linearRampToValueAtTime(combo >= 12 ? 0.11 : 0.085, now + 0.022);
            hg.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
            harm.connect(hg);
            hg.connect(out);
            harm.start(now + 0.015);
            harm.stop(now + 0.19);
        }
    }

    /** Dedicated celebratory pentatonic chord stinger for Combo Tier Milestones (×3 / ×6 / ×10 / ×15 / ×20)! */
    public playComboTierStinger(combo: number): void {
        const r = this._ready();
        if (!r) return;
        const { ctx, out } = r;
        const now = ctx.currentTime;
        const notes =
            combo >= 20
                ? [783.99, 987.77, 1174.66, 1567.98, 2093.0]
                : combo >= 15
                  ? [659.25, 880.0, 1046.5, 1318.51, 1760.0]
                  : combo >= 10
                    ? [587.33, 783.99, 1046.5, 1318.51]
                    : combo >= 6
                      ? [523.25, 659.25, 880.0]
                      : [523.25, 783.99];
        const step = combo >= 15 ? 0.032 : 0.038;
        for (let i = 0; i < notes.length; i++) {
            const t0 = now + i * step;
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = i >= notes.length - 2 ? 'sine' : 'triangle';
            osc.frequency.setValueAtTime(notes[i], t0);
            g.gain.setValueAtTime(0.001, t0);
            g.gain.linearRampToValueAtTime(combo >= 10 ? 0.16 : 0.13, t0 + 0.008);
            g.gain.exponentialRampToValueAtTime(0.001, t0 + (combo >= 15 ? 0.34 : 0.24));
            osc.connect(g);
            g.connect(out);
            osc.start(t0);
            osc.stop(t0 + 0.36);
        }
    }

    /** Magnet Clink: shimmering metallic dual-sine 1680Hz + 2540Hz. */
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

    /** Soft gentle invalid/error cue (never shrill). */
    public playWrong(): void {
        const r = this._ready();
        if (!r) return;
        const { ctx, out } = r;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(240, now);
        osc.frequency.exponentialRampToValueAtTime(140, now + 0.14);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(620, now);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.18, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(out);
        osc.start(now);
        osc.stop(now + 0.18);
    }

    /** Crisp woody clock-tick + soft bell ping during last 10s (replaces harsh square wave!). */
    public playUrgentTick(): void {
        const r = this._ready();
        if (!r) return;
        const { ctx, out } = r;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(1046.5, now);
        osc.frequency.exponentialRampToValueAtTime(660, now + 0.028);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.11, now + 0.004);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
        osc.connect(gain);
        gain.connect(out);
        osc.start(now);
        osc.stop(now + 0.062);
    }

    public playFeverFanfare(): void {
        const r = this._ready();
        if (!r) return;
        const { ctx, out } = r;
        const now = ctx.currentTime;
        const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
        for (let i = 0; i < notes.length; i++) {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            const t0 = now + i * 0.048;
            osc.type = i === notes.length - 1 ? 'sine' : 'triangle';
            osc.frequency.setValueAtTime(notes[i], t0);
            gain.gain.setValueAtTime(0.001, t0);
            gain.gain.linearRampToValueAtTime(0.18, t0 + 0.01);
            gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.24);
            osc.connect(gain);
            gain.connect(out);
            osc.start(t0);
            osc.stop(t0 + 0.26);
        }
    }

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

    /** Crisp Box-Seal Celebration: warm cardboard fold-thump + shimmering major-9th glockenspiel arpeggio! */
    public playBinClearedChord(): void {
        const r = this._ready();
        if (!r) return;
        const { ctx, out } = r;
        const now = ctx.currentTime;

        // Layer 1: Warm box-close bass thump
        const thump = ctx.createOscillator();
        const tg = ctx.createGain();
        thump.type = 'sine';
        thump.frequency.setValueAtTime(175, now);
        thump.frequency.exponentialRampToValueAtTime(75, now + 0.09);
        tg.gain.setValueAtTime(0.001, now);
        tg.gain.linearRampToValueAtTime(0.24, now + 0.008);
        tg.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        thump.connect(tg);
        tg.connect(out);
        thump.start(now);
        thump.stop(now + 0.12);

        // Layer 2: Joyful uplifting Dmaj9 arpeggio
        const notes = [587.33, 739.99, 880.0, 1174.66, 1318.51];
        for (let i = 0; i < notes.length; i++) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            const t0 = now + 0.02 + i * 0.042;
            osc.type = i >= 3 ? 'sine' : 'triangle';
            osc.frequency.setValueAtTime(notes[i], t0);
            g.gain.setValueAtTime(0.001, t0);
            g.gain.linearRampToValueAtTime(0.19, t0 + 0.009);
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
        const chord = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
        for (let i = 0; i < chord.length; i++) {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            const t0 = now + i * 0.068;
            osc.type = i >= 4 ? 'sine' : 'triangle';
            osc.frequency.setValueAtTime(chord[i], t0);
            gain.gain.setValueAtTime(0.001, t0);
            gain.gain.linearRampToValueAtTime(0.20, t0 + 0.014);
            gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.46);
            osc.connect(gain);
            gain.connect(out);
            osc.start(t0);
            osc.stop(t0 + 0.50);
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
        if (this._ctx) {
            this._ctx.close().catch(() => {});
            this._ctx = null;
        }
        this._master = null;
        this._bgmBus = null;
        this._bgmFilter = null;
        this._percBus = null;
        this._sparkleBus = null;
        this._noiseBuffer = null;
    }
}
