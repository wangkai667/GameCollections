/**
 * Commercial Fantasy Audio Engine for 《星穹魔塔 / Arcane Spire》 v2.0.
 *
 * Features:
 * - Loads local AI-generated orchestral BGM + 10 combat/UI SFX (supports both Web/TapTap `./assets/audio/`
 *   and WeChat MiniGame subpackage `subpackages/audio/` path automatically!)
 * - Seamless procedural WebAudio fallback before audio decode or while subpackage loads
 * - Automatic background suspend/resume on `visibilitychange`, `pagehide`, `wx.onHide`/`wx.onShow`
 * - Dynamic lowpass muffle on tower hit, sidechain ducking on Meteor/Boss Roar, Low-HP heartbeat,
 *   Overdrive synth arp layer, Evolution heroic fanfare & Treasure chime!
 */

import { SfxBank } from '../framework/mvp/SfxBank';

const PENTATONIC_SEMITONES = [0, 2, 4, 7, 9, 12, 14, 16, 19];

/** 4-Biome distinct fantasy modal scales (Hz) for adaptive atmosphere & procedural score. */
const BIOME_SCALES: readonly (readonly number[])[] = [
    [293.66, 349.23, 440.0, 523.25, 587.33, 440.0, 392.0, 329.63], // W1 Emerald Glade (D Minor Celtic)
    [293.66, 311.13, 369.99, 392.0, 440.0, 466.16, 369.99, 311.13], // W2 Sunlit Dunes (D Hijaz / Phrygian Dominant)
    [523.25, 587.33, 659.25, 739.99, 783.99, 1046.5, 783.99, 659.25], // W3 Frost Tundra (C Lydian Crystalline)
    [185.0, 196.0, 220.0, 261.63, 277.18, 220.0, 196.0, 174.61], // W4 Obsidian Rift (Dark Tritone Void)
];
const BIOME_BASS_ROOT = [73.42, 73.42, 65.41, 55.0];

type MtSfxKey =
    | 'bgm'
    | 'cast'
    | 'meteor'
    | 'frost'
    | 'flame'
    | 'lightning'
    | 'kill'
    | 'tower_hit'
    | 'boss_roar'
    | 'upgrade'
    | 'ui_click';

function buildAudioManifest(): Record<MtSfxKey, string> {
    const base =
        ((globalThis as { __MT_ASSET_BASE_AUDIO__?: string }).__MT_ASSET_BASE_AUDIO__ || './assets/audio').replace(/\/$/, '');
    return {
        bgm: `${base}/spire_bgm.m4a`,
        cast: `${base}/mt_cast.m4a`,
        meteor: `${base}/mt_meteor.m4a`,
        frost: `${base}/mt_frost.m4a`,
        flame: `${base}/mt_flame.m4a`,
        lightning: `${base}/mt_lightning.m4a`,
        kill: `${base}/mt_kill.m4a`,
        tower_hit: `${base}/mt_tower_hit.m4a`,
        boss_roar: `${base}/mt_boss_roar.m4a`,
        upgrade: `${base}/mt_upgrade.m4a`,
        ui_click: `${base}/mt_ui_click.m4a`,
    };
}

export class MageTowerAudio {
    public muted = false;
    public bgmVolume = 0.75;
    public sfxVolume = 0.85;

    private _bank = new SfxBank<MtSfxKey>(buildAudioManifest());
    private _ctx: AudioContext | null = null;
    private _master: GainNode | null = null;
    private _compressor: DynamicsCompressorNode | null = null;
    private _sfxBus: GainNode | null = null;
    private _spaceSend: GainNode | null = null;
    private _bgmFilter: BiquadFilterNode | null = null;
    private _bgmGain: GainNode | null = null;
    private _noiseBuf: AudioBuffer | null = null;
    private _bgmStep = 0;
    private _bgmTimer = 0;
    private _padTimer = 0.8;
    private _heartbeatTimer = 0;
    private _arpTimer = 0;
    private _arpStep = 0;
    private _muffleTimer = 0;
    private _duckTimer = 0;
    private _backgroundSuspended = false;
    private _lastShootMs = 0;
    private _lastKillMs = 0;
    private _lastLightningMs = 0;
    private _lastHitMs = 0;
    private _lastShatterMs = 0;
    private _lastCritMs = 0;
    private _lastHoverMs = 0;

    private _onVisChange: (() => void) | null = null;
    private _onPageHide: (() => void) | null = null;
    private _onPageShow: (() => void) | null = null;

    constructor() {
        this._bindLifecycleHooks();
    }

    /** Re-initialize sample bank after WeChat/Douyin audio subpackage finishes loading! */
    public reloadSubpackageBank(): void {
        this._bank = new SfxBank<MtSfxKey>(buildAudioManifest());
        this._bank.prefetch();
        if (this._ctx) this._bank.decodeAll(this._ctx);
    }

    private _bindLifecycleHooks(): void {
        if (typeof document !== 'undefined') {
            this._onVisChange = () => {
                if (document.hidden) this.suspendForBackground();
                else this.resumeFromBackground();
            };
            document.addEventListener('visibilitychange', this._onVisChange);
        }
        if (typeof window !== 'undefined') {
            this._onPageHide = () => this.suspendForBackground();
            this._onPageShow = () => this.resumeFromBackground();
            window.addEventListener('pagehide', this._onPageHide);
            window.addEventListener('pageshow', this._onPageShow);
        }
        try {
            const g = globalThis as {
                wx?: { onHide?: (cb: () => void) => void; onShow?: (cb: () => void) => void };
                tt?: { onHide?: (cb: () => void) => void; onShow?: (cb: () => void) => void };
            };
            const mini = g.wx || g.tt;
            mini?.onHide?.(() => this.suspendForBackground());
            mini?.onShow?.(() => this.resumeFromBackground());
        } catch {
            // optional mini-game lifecycle hook
        }
    }

    public suspendForBackground(): void {
        this._backgroundSuspended = true;
        if (this._ctx && this._ctx.state === 'running') {
            this._ctx.suspend().catch(() => {});
        }
    }

    public resumeFromBackground(): void {
        this._backgroundSuspended = false;
        if (!this.muted && this._ctx && this._ctx.state === 'suspended') {
            this._ctx.resume().catch(() => {});
        }
    }

    public dispose(): void {
        if (typeof document !== 'undefined' && this._onVisChange) {
            document.removeEventListener('visibilitychange', this._onVisChange);
        }
        if (typeof window !== 'undefined') {
            if (this._onPageHide) window.removeEventListener('pagehide', this._onPageHide);
            if (this._onPageShow) window.removeEventListener('pageshow', this._onPageShow);
        }
        this._bank.stopLoop(this._ctx, 0.05);
    }

    public prefetch(): void {
        this._bank.prefetch();
    }

    private _ensureCtx(): AudioContext | null {
        if (this.muted || this._backgroundSuspended || typeof window === 'undefined') return null;
        if (!this._ctx) {
            const Ctor =
                window.AudioContext ||
                (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
            if (!Ctor) return null;
            this._ctx = new Ctor();

            // Commercial Mastering Bus: Master Gain -> Dynamics Compressor/Limiter -> Warm Air Shelf -> Destination
            this._master = this._ctx.createGain();
            this._master.gain.value = 0.54;

            this._compressor = this._ctx.createDynamicsCompressor();
            this._compressor.threshold.value = -14;
            this._compressor.knee.value = 18;
            this._compressor.ratio.value = 6;
            this._compressor.attack.value = 0.004;
            this._compressor.release.value = 0.18;

            const airShelf = this._ctx.createBiquadFilter();
            airShelf.type = 'highshelf';
            airShelf.frequency.value = 6200;
            airShelf.gain.value = 1.6;

            this._master.connect(this._compressor);
            this._compressor.connect(airShelf);
            airShelf.connect(this._ctx.destination);

            // Procedural Arcane-Hall Spatial Delay/Reverb Send Bus (zero external IR assets!)
            this._spaceSend = this._ctx.createGain();
            this._spaceSend.gain.value = 0.28;
            const dlyA = this._ctx.createDelay(0.6);
            dlyA.delayTime.value = 0.145;
            const dlyB = this._ctx.createDelay(0.6);
            dlyB.delayTime.value = 0.235;
            const fbA = this._ctx.createGain();
            fbA.gain.value = 0.24;
            const fbB = this._ctx.createGain();
            fbB.gain.value = 0.22;
            const spaceLp = this._ctx.createBiquadFilter();
            spaceLp.type = 'lowpass';
            spaceLp.frequency.value = 2600;
            const spaceOut = this._ctx.createGain();
            spaceOut.gain.value = 0.42;

            this._spaceSend.connect(dlyA);
            this._spaceSend.connect(dlyB);
            dlyA.connect(spaceLp);
            dlyB.connect(spaceLp);
            spaceLp.connect(spaceOut);
            spaceOut.connect(this._master);
            dlyA.connect(fbA);
            fbA.connect(dlyB);
            dlyB.connect(fbB);
            fbB.connect(dlyA);

            this._sfxBus = this._ctx.createGain();
            this._sfxBus.gain.value = this.sfxVolume;
            this._sfxBus.connect(this._master);

            this._bgmFilter = this._ctx.createBiquadFilter();
            this._bgmFilter.type = 'lowpass';
            this._bgmFilter.frequency.value = 16000;
            this._bgmGain = this._ctx.createGain();
            this._bgmGain.gain.value = 0.36 * this.bgmVolume;
            this._bgmFilter.connect(this._bgmGain);
            this._bgmGain.connect(this._master);

            // Reusable 1.0s white-noise buffer for tactile Foley transients
            const sr = this._ctx.sampleRate || 44100;
            const buf = this._ctx.createBuffer(1, sr, sr);
            const ch = buf.getChannelData(0);
            for (let i = 0; i < sr; i++) ch[i] = Math.random() * 2 - 1;
            this._noiseBuf = buf;
        }
        if (this._ctx.state === 'suspended') {
            this._ctx.resume().catch(() => {});
        }
        this._bank.decodeAll(this._ctx);
        return this._ctx;
    }

    /** Trigger a shaped filtered-noise Foley transient (impact snap, fire whoosh, crystal crackle). */
    private _playNoiseBurst(
        ctx: AudioContext,
        startTime: number,
        durSec: number,
        filterType: BiquadFilterType,
        freqStart: number,
        freqEnd: number,
        q: number,
        gainPeak: number,
        sendSpace = 0
    ): void {
        if (!this._noiseBuf || !this._sfxBus) return;
        const src = ctx.createBufferSource();
        src.buffer = this._noiseBuf;
        const filt = ctx.createBiquadFilter();
        filt.type = filterType;
        filt.Q.value = q;
        filt.frequency.setValueAtTime(freqStart, startTime);
        if (Math.abs(freqEnd - freqStart) > 1) {
            filt.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), startTime + durSec);
        }
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, startTime);
        g.gain.linearRampToValueAtTime(gainPeak, startTime + Math.min(0.012, durSec * 0.2));
        g.gain.exponentialRampToValueAtTime(0.0001, startTime + durSec);
        src.connect(filt);
        filt.connect(g);
        g.connect(this._sfxBus);
        if (sendSpace > 0.01 && this._spaceSend) {
            const sg = ctx.createGain();
            sg.gain.value = sendSpace;
            g.connect(sg);
            sg.connect(this._spaceSend);
        }
        src.start(startTime, Math.random() * 0.4, durSec + 0.02);
        src.stop(startTime + durSec + 0.03);
    }

    public unlock(): void {
        this._ensureCtx();
    }

    public setMuted(muted: boolean): void {
        this.muted = muted;
        if (muted) {
            this._bank.stopLoop(this._ctx, 0.12);
        }
    }

    public setVolumes(bgmVol: number, sfxVol: number): void {
        this.bgmVolume = Math.max(0, Math.min(1, bgmVol));
        this.sfxVolume = Math.max(0, Math.min(1, sfxVol));
        if (this._ctx && this._sfxBus) {
            this._sfxBus.gain.setTargetAtTime(this.sfxVolume, this._ctx.currentTime, 0.04);
        }
        if (this._ctx && this._bgmGain) {
            this._bgmGain.gain.setTargetAtTime(0.38 * this.bgmVolume, this._ctx.currentTime, 0.05);
        }
    }

    private _duckBgm(durationSec: number, depth = 0.32): void {
        if (!this._ctx || !this._bgmGain) return;
        this._duckTimer = Math.max(this._duckTimer, durationSec);
        const now = this._ctx.currentTime;
        this._bgmGain.gain.cancelScheduledValues(now);
        this._bgmGain.gain.setTargetAtTime(0.38 * this.bgmVolume * depth, now, 0.04);
    }

    public updateBgm(
        dt: number,
        activePlay: boolean,
        bossAlive: boolean,
        hpRatio = 1,
        overdriveOrStreak = false,
        worldIndex = 0
    ): void {
        if (this.muted || this._backgroundSuspended || this.bgmVolume <= 0.01) {
            if (this._bank.isLoopPlaying()) this._bank.stopLoop(this._ctx, 0.12);
            return;
        }
        if (!this._ctx || !this._bgmFilter || !this._bgmGain || this._ctx.state !== 'running') return;
        const wIdx = Math.max(0, Math.min(BIOME_SCALES.length - 1, worldIndex));
        const biomeScale = BIOME_SCALES[wIdx];

        // Subtle Lobby warm filter vs crisp Battle filter
        const targetCutoff = this._muffleTimer > 0 ? 520 : activePlay ? 16000 : 4800;
        if (this._muffleTimer > 0) {
            this._muffleTimer = Math.max(0, this._muffleTimer - dt);
        }
        this._bgmFilter.frequency.setTargetAtTime(targetCutoff, this._ctx.currentTime, 0.12);

        if (this._duckTimer > 0) {
            this._duckTimer = Math.max(0, this._duckTimer - dt);
            if (this._duckTimer <= 0) {
                const targetGain = 0.36 * this.bgmVolume * (bossAlive ? 1.15 : activePlay ? 1.0 : 0.68);
                this._bgmGain.gain.setTargetAtTime(targetGain, this._ctx.currentTime, 0.16);
            }
        }

        // Dynamic Layer 0: Biome-Adaptive Atmospheric Shimmer Pad (distinct sonic identity per World!)
        this._padTimer -= dt;
        if (this._padTimer <= 0 && this._spaceSend) {
            this._padTimer = activePlay ? 3.2 : 4.2;
            const t = this._ctx.currentTime;
            const n1 = biomeScale[this._bgmStep % 4];
            const n2 = biomeScale[(this._bgmStep + 2) % biomeScale.length];
            const padVol = (activePlay ? 0.024 : 0.018) * this.bgmVolume;
            [n1, n2].forEach((freq, idx) => {
                if (!this._ctx || !this._spaceSend) return;
                const osc = this._ctx.createOscillator();
                const g = this._ctx.createGain();
                osc.type = wIdx === 3 ? 'sawtooth' : wIdx === 2 ? 'sine' : 'triangle';
                const f = wIdx === 2 ? freq * 1.5 : wIdx === 3 ? freq * 0.5 : freq;
                osc.frequency.setValueAtTime(f, t + idx * 0.12);
                g.gain.setValueAtTime(0.0001, t + idx * 0.12);
                g.gain.linearRampToValueAtTime(padVol, t + idx * 0.12 + 0.45);
                g.gain.exponentialRampToValueAtTime(0.0001, t + idx * 0.12 + 2.4);
                osc.connect(g);
                g.connect(this._spaceSend);
                osc.start(t + idx * 0.12);
                osc.stop(t + idx * 0.12 + 2.45);
            });
        }

        // Dynamic Layer 1: Low-HP 62Hz Heartbeat
        if (activePlay && hpRatio > 0 && hpRatio < 0.25 && this._master) {
            this._heartbeatTimer -= dt;
            if (this._heartbeatTimer <= 0) {
                this._heartbeatTimer = 0.56 + hpRatio * 1.4;
                const t = this._ctx.currentTime;
                const urgency = (0.25 - hpRatio) / 0.25;
                const vol = (0.14 + urgency * 0.14) * this.bgmVolume;
                const playBeat = (offset: number, startHz: number, endHz: number, gainScale: number) => {
                    if (!this._ctx || !this._master) return;
                    const osc = this._ctx.createOscillator();
                    const g = this._ctx.createGain();
                    osc.type = 'sine';
                    osc.frequency.setValueAtTime(startHz, t + offset);
                    osc.frequency.exponentialRampToValueAtTime(endHz, t + offset + 0.11);
                    g.gain.setValueAtTime(0.0001, t + offset);
                    g.gain.linearRampToValueAtTime(vol * gainScale, t + offset + 0.015);
                    g.gain.exponentialRampToValueAtTime(0.0001, t + offset + 0.14);
                    osc.connect(g);
                    g.connect(this._master);
                    osc.start(t + offset);
                    osc.stop(t + offset + 0.15);
                };
                playBeat(0, 62, 42, 1.0);
                playBeat(0.16, 56, 36, 0.72);
            }
        } else {
            this._heartbeatTimer = Math.min(this._heartbeatTimer, 0.15);
        }

        // Dynamic Layer 2: Overdrive / Boss Intensity Arp Pulse (harmonized to current Biome!)
        if (activePlay && (overdriveOrStreak || bossAlive)) {
            this._arpTimer -= dt;
            if (this._arpTimer <= 0) {
                this._arpTimer = bossAlive ? 0.165 : 0.145;
                const f = biomeScale[this._arpStep % biomeScale.length] * (bossAlive ? 1.0 : 2.0);
                this._arpStep = (this._arpStep + 1) % biomeScale.length;
                const t = this._ctx.currentTime;
                const osc = this._ctx.createOscillator();
                const g = this._ctx.createGain();
                osc.type = bossAlive ? 'sawtooth' : 'triangle';
                osc.frequency.setValueAtTime(f, t);
                g.gain.setValueAtTime(0.0001, t);
                g.gain.linearRampToValueAtTime(bossAlive ? 0.032 : 0.044, t + 0.012);
                g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
                osc.connect(g);
                g.connect(this._bgmFilter);
                osc.start(t);
                osc.stop(t + 0.13);
            }
        }

        const loopGain = bossAlive ? 0.54 : activePlay ? 0.44 : 0.28;
        if (this._bank.has('bgm')) {
            this._bank.playLoop(this._ctx, this._bgmFilter, 'bgm', loopGain, 0.45);
            return;
        }

        // Procedural Biome-Adaptive Fantasy Score Fallback while BGM decodes
        const stepDur = bossAlive ? 0.19 : activePlay ? 0.24 : 0.34;
        this._bgmTimer -= dt;
        if (this._bgmTimer > 0) return;
        this._bgmTimer = stepDur;

        const freq = biomeScale[this._bgmStep % biomeScale.length];
        const now = this._ctx.currentTime;

        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = bossAlive ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(bossAlive ? 0.075 : 0.055, now + 0.018);
        g.gain.exponentialRampToValueAtTime(0.0001, now + stepDur * 1.45);
        osc.connect(g);
        g.connect(this._bgmFilter);
        if (this._spaceSend) {
            const sg = this._ctx.createGain();
            sg.gain.value = 0.22;
            g.connect(sg);
            sg.connect(this._spaceSend);
        }
        osc.start(now);
        osc.stop(now + stepDur * 1.5);

        if (activePlay && this._bgmStep % 4 === 0) {
            const bass = this._ctx.createOscillator();
            const bg = this._ctx.createGain();
            bass.type = 'sine';
            bass.frequency.setValueAtTime(BIOME_BASS_ROOT[wIdx] * (bossAlive ? 1.0 : 1.5), now);
            bg.gain.setValueAtTime(0.13, now);
            bg.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
            bass.connect(bg);
            bg.connect(this._bgmFilter);
            bass.start(now);
            bass.stop(now + 0.26);
        }
        this._bgmStep = (this._bgmStep + 1) % 64;
    }

    public playShoot(): void {
        if (this.sfxVolume <= 0.01) return;
        const nowMs = Date.now();
        if (nowMs - this._lastShootMs < 64) return;
        this._lastShootMs = nowMs;
        const ctx = this._ensureCtx();
        if (!ctx || !this._sfxBus) return;
        const jitter = 0.94 + Math.random() * 0.12;
        if (this._bank.play(ctx, this._sfxBus, 'cast', 0.30, 1.02 * jitter, 0.06)) {
            this._playNoiseBurst(ctx, ctx.currentTime, 0.032, 'bandpass', 2400 * jitter, 980, 2.2, 0.035, 0.15);
            return;
        }

        const t = ctx.currentTime;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(780 * jitter, t);
        osc.frequency.exponentialRampToValueAtTime(320 * jitter, t + 0.065);
        g.gain.setValueAtTime(0.095, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.072);
        osc.connect(g);
        g.connect(this._sfxBus);
        osc.start(t);
        osc.stop(t + 0.075);
        this._playNoiseBurst(ctx, t, 0.036, 'bandpass', 2600, 1100, 2.0, 0.04, 0.18);
    }

    public playKill(streak: number): void {
        if (this.sfxVolume <= 0.01) return;
        const nowMs = Date.now();
        if (nowMs - this._lastKillMs < 52) return;
        this._lastKillMs = nowMs;
        const ctx = this._ensureCtx();
        if (!ctx || !this._sfxBus) return;
        const semi = PENTATONIC_SEMITONES[Math.min(PENTATONIC_SEMITONES.length - 1, Math.max(0, streak - 1))];
        const sampleRate = Math.pow(2, (semi * 0.42) / 12);
        const t = ctx.currentTime;

        // Silky metallic coin-soul harmonic sparkle chime layered onto kills!
        const chimeHz = 1046.5 * Math.pow(2, semi / 12);
        const chime = ctx.createOscillator();
        const cg = ctx.createGain();
        chime.type = 'sine';
        chime.frequency.setValueAtTime(chimeHz, t + 0.012);
        chime.frequency.exponentialRampToValueAtTime(chimeHz * 1.12, t + 0.09);
        cg.gain.setValueAtTime(0.0001, t + 0.012);
        cg.gain.linearRampToValueAtTime(0.042, t + 0.02);
        cg.gain.exponentialRampToValueAtTime(0.0005, t + 0.13);
        chime.connect(cg);
        cg.connect(this._sfxBus);
        if (this._spaceSend) cg.connect(this._spaceSend);
        chime.start(t + 0.012);
        chime.stop(t + 0.14);

        if (this._bank.play(ctx, this._sfxBus, 'kill', 0.42, sampleRate, 0.04)) return;

        const freq = 523.25 * Math.pow(2, semi / 12);
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.18, t + 0.09);
        g.gain.setValueAtTime(0.11, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
        osc.connect(g);
        g.connect(this._sfxBus);
        osc.start(t);
        osc.stop(t + 0.12);
    }

    public playFlameRing(): void {
        if (this.sfxVolume <= 0.01) return;
        const ctx = this._ensureCtx();
        if (!ctx || !this._sfxBus) return;
        this._playNoiseBurst(ctx, ctx.currentTime, 0.28, 'bandpass', 620, 180, 1.1, 0.15, 0.35);
        if (this._bank.play(ctx, this._sfxBus, 'flame', 0.56, 1.0, 0.06)) return;
        this.playMeteor();
    }

    public playLightning(): void {
        if (this.sfxVolume <= 0.01) return;
        const nowMs = Date.now();
        if (nowMs - this._lastLightningMs < 78) return;
        this._lastLightningMs = nowMs;
        const ctx = this._ensureCtx();
        if (!ctx || !this._sfxBus) return;
        const t = ctx.currentTime;
        this._playNoiseBurst(ctx, t, 0.085, 'highpass', 3200, 1600, 1.4, 0.09, 0.42);
        if (this._bank.play(ctx, this._sfxBus, 'lightning', 0.44, 1.05, 0.10)) return;

        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(1520, t);
        osc.frequency.exponentialRampToValueAtTime(280, t + 0.09);
        g.gain.setValueAtTime(0.085, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.10);
        osc.connect(g);
        g.connect(this._sfxBus);
        osc.start(t);
        osc.stop(t + 0.11);
    }

    public playMeteor(): void {
        if (this.sfxVolume <= 0.01) return;
        const ctx = this._ensureCtx();
        if (!ctx || !this._sfxBus) return;
        this._duckBgm(0.65, 0.32);
        const t = ctx.currentTime;
        const sub = ctx.createOscillator();
        const sg = ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(175, t);
        sub.frequency.exponentialRampToValueAtTime(36, t + 0.34);
        sg.gain.setValueAtTime(0.28, t);
        sg.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
        sub.connect(sg);
        sg.connect(this._sfxBus);
        sub.start(t);
        sub.stop(t + 0.38);

        this._playNoiseBurst(ctx, t, 0.36, 'lowpass', 1400, 180, 0.9, 0.18, 0.45);
        this._bank.play(ctx, this._sfxBus, 'meteor', 0.68, 0.98, 0.06);
    }

    public playFrostDome(): void {
        if (this.sfxVolume <= 0.01) return;
        const ctx = this._ensureCtx();
        if (!ctx || !this._sfxBus) return;
        this._duckBgm(0.45, 0.45);
        const t = ctx.currentTime;
        this._playNoiseBurst(ctx, t, 0.22, 'highpass', 3600, 1800, 1.8, 0.08, 0.55);
        if (this._bank.play(ctx, this._sfxBus, 'frost', 0.60, 1.0, 0.05)) return;

        for (const f of [880, 1318.5, 1760, 2349.3]) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(f, t);
            osc.frequency.exponentialRampToValueAtTime(f * 0.78, t + 0.28);
            g.gain.setValueAtTime(0.065, t);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.30);
            osc.connect(g);
            g.connect(this._sfxBus);
            if (this._spaceSend) g.connect(this._spaceSend);
            osc.start(t);
            osc.stop(t + 0.31);
        }
    }

    public playTowerHit(): void {
        if (this.sfxVolume <= 0.01) return;
        const nowMs = Date.now();
        if (nowMs - this._lastHitMs < 110) return;
        this._lastHitMs = nowMs;
        const ctx = this._ensureCtx();
        if (!ctx || !this._sfxBus) return;
        this._muffleTimer = 0.30;
        if (this._bank.play(ctx, this._sfxBus, 'tower_hit', 0.62, 0.96, 0.07)) return;

        const t = ctx.currentTime;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(135, t);
        osc.frequency.exponentialRampToValueAtTime(55, t + 0.14);
        g.gain.setValueAtTime(0.22, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        osc.connect(g);
        g.connect(this._sfxBus);
        osc.start(t);
        osc.stop(t + 0.17);
    }

    public playUpgrade(): void {
        if (this.sfxVolume <= 0.01) return;
        const ctx = this._ensureCtx();
        if (!ctx || !this._sfxBus) return;
        if (this._bank.play(ctx, this._sfxBus, 'upgrade', 0.56, 1.0, 0.03)) return;

        const t = ctx.currentTime;
        [523.25, 659.25, 783.99].forEach((f, idx) => {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(f, t + idx * 0.04);
            g.gain.setValueAtTime(0.14, t + idx * 0.04);
            g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.04 + 0.14);
            osc.connect(g);
            g.connect(this._sfxBus!);
            osc.start(t + idx * 0.04);
            osc.stop(t + idx * 0.04 + 0.15);
        });
    }

    public playEvolutionFanfare(): void {
        if (this.sfxVolume <= 0.01) return;
        const ctx = this._ensureCtx();
        if (!ctx || !this._sfxBus) return;
        this._duckBgm(0.85, 0.25);
        const t = ctx.currentTime;
        const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
        notes.forEach((f, i) => {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = i >= 4 ? 'sawtooth' : 'triangle';
            const st = t + i * 0.055;
            osc.frequency.setValueAtTime(f, st);
            g.gain.setValueAtTime(i >= 4 ? 0.09 : 0.15, st);
            g.gain.exponentialRampToValueAtTime(0.0008, st + 0.34);
            osc.connect(g);
            g.connect(this._sfxBus!);
            osc.start(st);
            osc.stop(st + 0.36);
        });
    }

    public playBossAlert(): void {
        if (this.sfxVolume <= 0.01) return;
        const ctx = this._ensureCtx();
        if (!ctx || !this._sfxBus) return;
        this._duckBgm(1.1, 0.25);
        if (this._bank.play(ctx, this._sfxBus, 'boss_roar', 0.78, 1.0, 0.02)) return;

        const t = ctx.currentTime;
        [146.83, 138.59].forEach((f, idx) => {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(f, t + idx * 0.22);
            g.gain.setValueAtTime(0.20, t + idx * 0.22);
            g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.22 + 0.35);
            osc.connect(g);
            g.connect(this._sfxBus!);
            osc.start(t + idx * 0.22);
            osc.stop(t + idx * 0.22 + 0.38);
        });
    }

    public playShatter(): void {
        if (this.sfxVolume <= 0.01) return;
        const nowMs = Date.now();
        if (nowMs - this._lastShatterMs < 75) return;
        this._lastShatterMs = nowMs;
        const ctx = this._ensureCtx();
        if (!ctx || !this._sfxBus) return;
        this._duckBgm(0.32, 0.55);

        const t = ctx.currentTime;
        this._playNoiseBurst(ctx, t, 0.14, 'highpass', 3800, 1600, 1.6, 0.14, 0.65);

        const sub = ctx.createOscillator();
        const sg = ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(210, t);
        sub.frequency.exponentialRampToValueAtTime(54, t + 0.17);
        sg.gain.setValueAtTime(0.26, t);
        sg.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
        sub.connect(sg);
        sg.connect(this._sfxBus);
        sub.start(t);
        sub.stop(t + 0.20);

        const freqs = [2180, 2940, 3820, 4680];
        for (let i = 0; i < freqs.length; i++) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'triangle';
            const f = freqs[i];
            osc.frequency.setValueAtTime(f, t + i * 0.014);
            osc.frequency.exponentialRampToValueAtTime(f * 0.68, t + i * 0.014 + 0.19);
            g.gain.setValueAtTime(0.075, t + i * 0.014);
            g.gain.exponentialRampToValueAtTime(0.0006, t + i * 0.014 + 0.21);
            osc.connect(g);
            g.connect(this._sfxBus);
            if (this._spaceSend) g.connect(this._spaceSend);
            osc.start(t + i * 0.014);
            osc.stop(t + i * 0.014 + 0.22);
        }
    }

    /** Heavy metallic guard-break + triumphant fifth brass sting when interrupting Boss Slam! */
    public playGuardBreak(): void {
        if (this.sfxVolume <= 0.01) return;
        const ctx = this._ensureCtx();
        if (!ctx || !this._sfxBus) return;
        this._duckBgm(0.55, 0.30);
        const t = ctx.currentTime;
        this._playNoiseBurst(ctx, t, 0.18, 'bandpass', 2400, 620, 1.8, 0.18, 0.55);
        [293.66, 440.0, 587.33].forEach((f, i) => {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = i === 0 ? 'sawtooth' : 'triangle';
            const st = t + i * 0.025;
            osc.frequency.setValueAtTime(f, st);
            g.gain.setValueAtTime(0.11, st);
            g.gain.exponentialRampToValueAtTime(0.0008, st + 0.34);
            osc.connect(g);
            g.connect(this._sfxBus!);
            if (this._spaceSend) g.connect(this._spaceSend);
            osc.start(st);
            osc.stop(st + 0.36);
        });
    }

    public playGutsSave(): void {
        if (this.sfxVolume <= 0.01) return;
        const ctx = this._ensureCtx();
        if (!ctx || !this._sfxBus) return;
        this._duckBgm(0.65, 0.28);

        const t = ctx.currentTime;
        const notes = [440, 659.25, 880, 1318.51];
        for (let i = 0; i < notes.length; i++) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(notes[i], t + i * 0.045);
            g.gain.setValueAtTime(0.13, t + i * 0.045);
            g.gain.exponentialRampToValueAtTime(0.0008, t + i * 0.045 + 0.34);
            osc.connect(g);
            g.connect(this._sfxBus);
            if (this._spaceSend) g.connect(this._spaceSend);
            osc.start(t + i * 0.045);
            osc.stop(t + i * 0.045 + 0.36);
        }
    }

    public playOverdrive(): void {
        if (this.sfxVolume <= 0.01) return;
        const ctx = this._ensureCtx();
        if (!ctx || !this._sfxBus) return;
        this._duckBgm(0.35, 0.55);

        const t = ctx.currentTime;
        const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
        for (let i = 0; i < notes.length; i++) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = i >= 3 ? 'sawtooth' : 'triangle';
            const start = t + i * 0.038;
            osc.frequency.setValueAtTime(notes[i], start);
            osc.frequency.exponentialRampToValueAtTime(notes[i] * 1.08, start + 0.15);
            g.gain.setValueAtTime(i >= 3 ? 0.08 : 0.12, start);
            g.gain.exponentialRampToValueAtTime(0.0008, start + 0.18);
            osc.connect(g);
            g.connect(this._sfxBus);
            if (this._spaceSend) g.connect(this._spaceSend);
            osc.start(start);
            osc.stop(start + 0.19);
        }
    }

    public playCritCrack(): void {
        if (this.sfxVolume <= 0.01) return;
        const nowMs = Date.now();
        if (nowMs - this._lastCritMs < 60) return;
        this._lastCritMs = nowMs;
        const ctx = this._ensureCtx();
        if (!ctx || !this._sfxBus) return;

        const t = ctx.currentTime;
        const jitter = 0.94 + Math.random() * 0.12;
        const body = ctx.createOscillator();
        const bg = ctx.createGain();
        body.type = 'sine';
        body.frequency.setValueAtTime(112 * jitter, t);
        body.frequency.exponentialRampToValueAtTime(42, t + 0.08);
        bg.gain.setValueAtTime(0.22, t);
        bg.gain.exponentialRampToValueAtTime(0.001, t + 0.088);
        body.connect(bg);
        bg.connect(this._sfxBus);
        body.start(t);
        body.stop(t + 0.092);

        this._playNoiseBurst(ctx, t, 0.045, 'bandpass', 3600 * jitter, 1400, 2.6, 0.11, 0.25);

        const ping = ctx.createOscillator();
        const pg = ctx.createGain();
        ping.type = 'triangle';
        ping.frequency.setValueAtTime(2640 * jitter, t);
        ping.frequency.exponentialRampToValueAtTime(1760 * jitter, t + 0.055);
        pg.gain.setValueAtTime(0.06, t);
        pg.gain.exponentialRampToValueAtTime(0.0006, t + 0.062);
        ping.connect(pg);
        pg.connect(this._sfxBus);
        if (this._spaceSend) pg.connect(this._spaceSend);
        ping.start(t);
        ping.stop(t + 0.066);
    }

    /** Whisper-soft tactile silk hover tick for desktop buttons & cards. */
    public playUiHover(): void {
        if (this.sfxVolume <= 0.01) return;
        const nowMs = Date.now();
        if (nowMs - this._lastHoverMs < 42) return;
        this._lastHoverMs = nowMs;
        const ctx = this._ensureCtx();
        if (!ctx || !this._sfxBus) return;
        const t = ctx.currentTime;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1180, t);
        osc.frequency.exponentialRampToValueAtTime(1480, t + 0.018);
        g.gain.setValueAtTime(0.022, t);
        g.gain.exponentialRampToValueAtTime(0.0005, t + 0.022);
        osc.connect(g);
        g.connect(this._sfxBus);
        osc.start(t);
        osc.stop(t + 0.025);
    }

    public playUiClick(ok = true): void {
        if (this.sfxVolume <= 0.01) return;
        const ctx = this._ensureCtx();
        if (!ctx || !this._sfxBus) return;
        if (this._bank.play(ctx, this._sfxBus, 'ui_click', 0.42, ok ? 1.04 : 0.72, 0.04)) return;

        const t = ctx.currentTime;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = ok ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(ok ? 720 : 210, t);
        osc.frequency.exponentialRampToValueAtTime(ok ? 1040 : 145, t + 0.05);
        g.gain.setValueAtTime(0.10, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.058);
        osc.connect(g);
        g.connect(this._sfxBus);
        if (ok && this._spaceSend) g.connect(this._spaceSend);
        osc.start(t);
        osc.stop(t + 0.062);
    }
}
