import { SfxBank } from '../framework/mvp/SfxBank';

export type JellySkinId = 'classic' | 'watermelon' | 'rainbow' | 'gold';
export type JellyUpgradeId = 'startVal' | 'feverDur' | 'coinBoost';
export type JellySfxKey = 'jelly_bgm' | 'jelly_merge' | 'jelly_split' | 'jelly_slice' | 'jelly_bounce' | 'jelly_win';
export type JellyBgmState = 'ready' | 'run' | 'fever' | 'win' | 'muted';

export interface JellyBiomeSpec {
    id: string;
    name: string;
    skyTop: string;
    skyMid: string;
    skyLow: string;
    horizonMist: string;
    seaTop: string;
    seaBot: string;
    sunColor: string;
    backHill: string;
    frontHill: string;
}

export const JELLY_BIOMES: readonly JellyBiomeSpec[] = [
    {
        id: 'tropical_cyan',
        name: '热带蓝莓海',
        skyTop: '#38BDF8',
        skyMid: '#67E8F9',
        skyLow: '#BAE6FD',
        horizonMist: '#FEF9C3',
        seaTop: '#99F6E4',
        seaBot: '#67E8F9',
        sunColor: '#FEF08A',
        backHill: '#DDD6FE',
        frontHill: '#A7F3D0',
    },
    {
        id: 'sunset_sorbet',
        name: '蜜桃夕阳冰沙',
        skyTop: '#FB7185',
        skyMid: '#FDBA74',
        skyLow: '#FDE68A',
        horizonMist: '#FFFBEB',
        seaTop: '#FECDD3',
        seaBot: '#FDA4AF',
        sunColor: '#FFF7ED',
        backHill: '#F5D0FE',
        frontHill: '#FDE68A',
    },
    {
        id: 'mint_glacier',
        name: '薄荷冰川汽水',
        skyTop: '#0EA5E9',
        skyMid: '#5EEAD4',
        skyLow: '#CCFBF1',
        horizonMist: '#F0FDF4',
        seaTop: '#A5F3FC',
        seaBot: '#38BDF8',
        sunColor: '#ECFDF5',
        backHill: '#BAE6FD',
        frontHill: '#99F6E4',
    },
    {
        id: 'neon_soda',
        name: '星夜葡萄苏打',
        skyTop: '#312E81',
        skyMid: '#7C3AED',
        skyLow: '#C084FC',
        horizonMist: '#F5D0FE',
        seaTop: '#6366F1',
        seaBot: '#4338CA',
        sunColor: '#FDE047',
        backHill: '#6D28D9',
        frontHill: '#A78BFA',
    },
];

export interface JellyUpgradeSpec {
    id: JellyUpgradeId;
    name: string;
    shortDesc: string;
    baseCost: number;
    maxLevel: number;
}

export const JELLY_UPGRADES: readonly JellyUpgradeSpec[] = [
    { id: 'startVal', name: '起步翻倍', shortDesc: '开局果冻 ×2', baseCost: 120, maxLevel: 3 },
    { id: 'feverDur', name: '狂热续航', shortDesc: '狂热 +1.2s', baseCost: 100, maxLevel: 3 },
    { id: 'coinBoost', name: '糖果掘金', shortDesc: '金币 +18%', baseCost: 110, maxLevel: 3 },
];

export const BOSS_WALL_THRESHOLDS: readonly number[] = [128, 256, 512, 1024, 2048];

const JELLY_SFX_MANIFEST: Record<JellySfxKey, string> = {
    jelly_bgm: './assets/audio/jelly_bgm.m4a',
    jelly_merge: './assets/audio/jelly_merge.m4a',
    jelly_split: './assets/audio/jelly_split.m4a',
    jelly_slice: './assets/audio/jelly_slice.m4a',
    jelly_bounce: './assets/audio/jelly_bounce.m4a',
    jelly_win: './assets/audio/jelly_win.m4a',
};

export interface JellySkinDef {
    id: JellySkinId;
    name: string;
    price: number;
    desc: string;
    trailColor: string;
}

export interface JellySaveData {
    coins: number;
    level: number;
    bestValue: number;
    endlessBest: number;
    ownedSkins: JellySkinId[];
    equippedSkin: JellySkinId;
    upgrades?: Partial<Record<JellyUpgradeId, number>>;
    muted: boolean;
}

export const JELLY_SKINS: JellySkinDef[] = [
    { id: 'classic', name: '经典晶冻', price: 0, desc: '按数字变色 · 清透果冻', trailColor: '#FF4D8D' },
    { id: 'watermelon', name: '西瓜果冻', price: 250, desc: '鲜红果肉 · 滑行掉西瓜籽', trailColor: '#FF4D8D' },
    { id: 'rainbow', name: '彩虹霓虹', price: 600, desc: '流光七彩 · +15% 金币', trailColor: '#A855F7' },
    { id: 'gold', name: '皇家金砖', price: 1200, desc: '鎏金闪耀 · +30% 金币', trailColor: '#FACC15' },
];

export function format2048(val: number, compactAt = 2048): string {
    const v = Math.max(2, Math.round(val));
    if (v >= 1024 * 1024) return `${Math.round(v / (1024 * 1024))}M`;
    if (v >= compactAt) {
        const k = v / 1024;
        return Number.isInteger(k) ? `${k}K` : `${k.toFixed(1)}K`;
    }
    return `${v}`;
}

/** In-game display formatter: keeps iconic 2048 / 4096 / 8192 digits exact and compacts only at 16384+. */
export function format2048Display(val: number): string {
    return format2048(val, 16384);
}

export interface JellyTierPalette {
    top: string;
    front: string;
    side: string;
    text: string;
    glow: string;
    rim: string;
    isBright?: boolean;
    isCrown?: boolean;
}

export function getTierColors(val: number): JellyTierPalette {
    const exp = Math.max(1, Math.round(Math.log2(Math.max(2, val))));
    const palette: JellyTierPalette[] = [
        // 11 vivid, distinct candy/jelly hues avoiding hazard crimson #F43F5E and duplicate pinks/yellows
        { top: '#FEF9C3', front: '#FACC15', side: '#CA8A04', text: '#FFFFFF', glow: '#FFFBEB', rim: '#854D0E', isBright: true }, // 2 Honey Lemon
        { top: '#FED7AA', front: '#FF7B24', side: '#C2410C', text: '#FFFFFF', glow: '#FFF7ED', rim: '#7C2D12' }, // 4 Tangerine
        { top: '#D9F99D', front: '#6ED62A', side: '#3B8A14', text: '#FFFFFF', glow: '#F7FEE7', rim: '#1F5C0A', isBright: true }, // 8 Green Apple
        { top: '#6EE7B7', front: '#10C481', side: '#047857', text: '#FFFFFF', glow: '#ECFDF5', rim: '#065F46' }, // 16 Jade Mint
        { top: '#A5F3FC', front: '#06B6D4', side: '#0E7490', text: '#FFFFFF', glow: '#ECFEFF', rim: '#155E75', isBright: true }, // 32 Tropical Cyan
        { top: '#93C5FD', front: '#2B7FFF', side: '#1D4ED8', text: '#FFFFFF', glow: '#EFF6FF', rim: '#1E3A8A' }, // 64 Soda Cobalt
        { top: '#C7D2FE', front: '#635BFF', side: '#3730A3', text: '#FFFFFF', glow: '#EEF2FF', rim: '#2E267A' }, // 128 Royal Indigo
        { top: '#E9D5FF', front: '#A347FF', side: '#6B21A8', text: '#FFFFFF', glow: '#FAF5FF', rim: '#4C1D95' }, // 256 Amethyst Grape
        { top: '#F5C2FF', front: '#E03CE8', side: '#9D17A8', text: '#FFFFFF', glow: '#FDF4FF', rim: '#701A75' }, // 512 Orchid Fuchsia
        { top: '#FBCFE8', front: '#FF559F', side: '#BE185D', text: '#FFFFFF', glow: '#FDF2F8', rim: '#831843' }, // 1024 Bubblegum Berry
        { top: '#FFFBEB', front: '#FFB800', side: '#B45309', text: '#FFFFFF', glow: '#FEF08A', rim: '#78350F', isBright: true, isCrown: true }, // 2048+ Prismatic Gold-Crown
    ];
    return palette[Math.min(exp - 1, palette.length - 1)];
}

const SAVE_KEY = 'wc_jelly_run_2048_v1';

export class JellyRunModel {
    public coins = 0;
    public level = 1;
    public bestValue = 2;
    public endlessBest = 2;
    public ownedSkins: JellySkinId[] = ['classic'];
    public equippedSkin: JellySkinId = 'classic';
    public upgrades: Record<JellyUpgradeId, number> = { startVal: 0, feverDur: 0, coinBoost: 0 };
    public endlessMode = false;
    public muted = false;

    public runCash = 0;
    public mergeChain = 0;

    public get coinBonusMult(): number {
        const skinMult = this.equippedSkin === 'gold' ? 1.3 : this.equippedSkin === 'rainbow' ? 1.15 : 1.0;
        return skinMult * (1 + (this.upgrades.coinBoost ?? 0) * 0.18);
    }

    public getBiomeForLevel(levelOverride?: number): JellyBiomeSpec {
        const lv = Math.max(1, Math.floor(levelOverride ?? this.level));
        return JELLY_BIOMES[(lv - 1) % JELLY_BIOMES.length];
    }

    public getStartValue(): number {
        const base = this.endlessMode ? 8 : Math.min(32, Math.pow(2, 1 + Math.floor((this.level - 1) / 3)));
        const bonusPow = Math.pow(2, this.upgrades.startVal ?? 0);
        return Math.min(128, base * bonusPow);
    }

    public getFeverDuration(baseDuration: number): number {
        return baseDuration + (this.upgrades.feverDur ?? 0) * 1.2;
    }

    public getUpgradeCost(id: JellyUpgradeId): number {
        const spec = JELLY_UPGRADES.find((u) => u.id === id);
        if (!spec) return 9999;
        const lv = this.upgrades[id] ?? 0;
        return Math.round(spec.baseCost * Math.pow(1.85, lv));
    }

    public buyUpgrade(id: JellyUpgradeId): { ok: boolean; level: number; cost: number } {
        const spec = JELLY_UPGRADES.find((u) => u.id === id);
        if (!spec) return { ok: false, level: 0, cost: 0 };
        const cur = this.upgrades[id] ?? 0;
        if (cur >= spec.maxLevel) return { ok: false, level: cur, cost: 0 };
        const cost = this.getUpgradeCost(id);
        if (this.coins < cost) return { ok: false, level: cur, cost };
        this.coins -= cost;
        this.upgrades[id] = cur + 1;
        this.save();
        return { ok: true, level: cur + 1, cost };
    }

    /** Compute Candy-Glass Boss Wall Gauntlet breaks at finish based on final merged cube value! */
    public static resolveBossWallGauntlet(finalVal: number): { wallsBroken: number; bonusCash: number; extraMult: number } {
        let wallsBroken = 0;
        for (let i = 0; i < BOSS_WALL_THRESHOLDS.length; i++) {
            if (finalVal >= BOSS_WALL_THRESHOLDS[i]) wallsBroken++;
        }
        return {
            wallsBroken,
            bonusCash: wallsBroken * 45,
            extraMult: Number((wallsBroken * 0.25).toFixed(2)),
        };
    }

    public load(): void {
        try {
            const raw = this._readStorage(SAVE_KEY);
            if (!raw) return;
            const d = JSON.parse(raw) as Partial<JellySaveData>;
            if (typeof d.coins === 'number' && Number.isFinite(d.coins)) this.coins = Math.max(0, Math.floor(d.coins));
            if (typeof d.level === 'number' && Number.isFinite(d.level)) this.level = Math.max(1, Math.floor(d.level));
            if (typeof d.bestValue === 'number' && Number.isFinite(d.bestValue)) this.bestValue = Math.max(2, Math.floor(d.bestValue));
            if (typeof d.endlessBest === 'number' && Number.isFinite(d.endlessBest)) this.endlessBest = Math.max(2, Math.floor(d.endlessBest));
            if (Array.isArray(d.ownedSkins)) {
                const valid = d.ownedSkins.filter((s): s is JellySkinId => JELLY_SKINS.some((x) => x.id === s));
                if (!valid.includes('classic')) valid.unshift('classic');
                this.ownedSkins = valid;
            }
            if (typeof d.equippedSkin === 'string' && this.ownedSkins.includes(d.equippedSkin as JellySkinId)) {
                this.equippedSkin = d.equippedSkin as JellySkinId;
            }
            if (d.upgrades && typeof d.upgrades === 'object') {
                for (const u of JELLY_UPGRADES) {
                    const lv = d.upgrades[u.id];
                    if (typeof lv === 'number' && Number.isFinite(lv)) {
                        this.upgrades[u.id] = Math.max(0, Math.min(u.maxLevel, Math.floor(lv)));
                    }
                }
            }
            if (typeof d.muted === 'boolean') this.muted = d.muted;
        } catch {
            // Safe defaults
        }
    }

    public save(): void {
        const payload: JellySaveData = {
            coins: this.coins,
            level: this.level,
            bestValue: this.bestValue,
            endlessBest: this.endlessBest,
            ownedSkins: this.ownedSkins,
            equippedSkin: this.equippedSkin,
            upgrades: this.upgrades,
            muted: this.muted,
        };
        try {
            this._writeStorage(SAVE_KEY, JSON.stringify(payload));
        } catch {
            // Ignore
        }
    }

    /** Splits a cube value cleanly into two power-of-two halves (minimum 2). */
    public static splitValue(v: number): number {
        return Math.max(2, Math.floor(v / 2));
    }

    /** Combines two split cubes back into one doubled power-of-two cube. */
    public static combineSplitValues(a: number, b: number): number {
        const sum = Math.max(2, a) + Math.max(2, b);
        let p = 2;
        while (p * 2 <= sum) p *= 2;
        return p;
    }

    public recordValue(val: number): void {
        if (val > this.bestValue) this.bestValue = val;
        if (this.endlessMode && val > this.endlessBest) this.endlessBest = val;
    }

    public settleStageWin(finalVal: number, targetMult: number): number {
        this.recordValue(finalVal);
        const exp = Math.max(1, Math.round(Math.log2(Math.max(2, finalVal))));
        const base = exp * 18 + this.runCash;
        const payout = Math.round(base * targetMult * this.coinBonusMult);
        this.coins += payout;
        if (!this.endlessMode) this.level++;
        this.save();
        return payout;
    }

    public buyOrEquipSkin(id: JellySkinId): 'bought' | 'equipped' | 'insufficient' {
        const spec = JELLY_SKINS.find((s) => s.id === id);
        if (!spec) return 'insufficient';
        if (this.ownedSkins.includes(id)) {
            this.equippedSkin = id;
            this.save();
            return 'equipped';
        }
        if (this.coins < spec.price) return 'insufficient';
        this.coins -= spec.price;
        this.ownedSkins.push(id);
        this.equippedSkin = id;
        this.save();
        return 'bought';
    }

    private _readStorage(key: string): string | null {
        const g = globalThis as {
            wx?: { getStorageSync?: (k: string) => unknown };
            localStorage?: { getItem: (k: string) => string | null };
        };
        if (g.wx && typeof g.wx.getStorageSync === 'function') {
            const v = g.wx.getStorageSync(key);
            return typeof v === 'string' && v.length > 0 ? v : null;
        }
        if (g.localStorage) return g.localStorage.getItem(key);
        return null;
    }

    private _writeStorage(key: string, value: string): void {
        const g = globalThis as {
            wx?: { setStorageSync?: (k: string, v: string) => void };
            localStorage?: { setItem: (k: string, v: string) => void };
        };
        if (g.wx && typeof g.wx.setStorageSync === 'function') {
            g.wx.setStorageSync(key, value);
            return;
        }
        if (g.localStorage) g.localStorage.setItem(key, value);
    }
}

/**
 * ComfyUI Studio Tropical Audio Engine + Harmonic Candy-Toy WebAudio Synth Fallback:
 * - Preloads & decodes ComfyUI tropical marimba-pop BGM loop + juicy gummy SFX via SfxBank
 * - Dynamic BGM gain staging (ready/shop/result 0.15, run 0.25, Sugar Fever 0.32, muted stop)
 * - Pentatonic pitch-climbing merge chimes & 100% WebAudio synth fallback for headless Node tests
 */
export class JellyAudio {
    private _ctx: AudioContext | null = null;
    private _bgmFilter: BiquadFilterNode | null = null;
    private _bgmBusGain: GainNode | null = null;
    private _noiseBuf: AudioBuffer | null = null;
    private _muted = false;
    private _bgmState: JellyBgmState = 'ready';
    private _appliedBgmState: JellyBgmState | null = null;
    private _pendingBgmState: Exclude<JellyBgmState, 'muted'> | null = null;
    private _iosPrimed = false;
    private readonly _bank = new SfxBank<JellySfxKey>(JELLY_SFX_MANIFEST);

    constructor() {
        this._bank.prefetch();
    }

    public get muted(): boolean {
        return this._muted;
    }

    public set muted(val: boolean) {
        this._muted = val;
        if (val) {
            this._bank.stopLoop(this._ctx, 0.12);
            this._appliedBgmState = 'muted';
            this._pendingBgmState = null;
        } else if (this._appliedBgmState === 'muted') {
            this._appliedBgmState = null;
            this._pendingBgmState = null;
        }
    }

    public unlock(): AudioContext | null {
        const ctx = this._ensure();
        if (!ctx) return null;
        this._primeSilentPulse(ctx);
        this._bank.decodeAll(ctx);
        if (!this._muted && this._bgmState !== 'muted') {
            this._applyBgm(ctx, this._bgmState, !this._bank.isLoopPlaying());
        }
        return ctx;
    }

    public setBgmState(state: JellyBgmState): void {
        this._bgmState = state;
        const eff: JellyBgmState = this._muted ? 'muted' : state;
        if (eff === 'muted') {
            if (this._appliedBgmState !== 'muted' || this._bank.isLoopPlaying()) {
                this._bank.stopLoop(this._ctx, 0.18);
            }
            this._appliedBgmState = 'muted';
            this._pendingBgmState = null;
            return;
        }
        if (!this._ctx || this._ctx.state === 'closed') return;
        this._applyBgm(this._ctx, eff, false);
    }

    private _ensureBgmBus(ctx: AudioContext): AudioNode {
        if (!this._bgmFilter || !this._bgmBusGain) {
            if (typeof ctx.createBiquadFilter === 'function' && typeof ctx.createGain === 'function') {
                this._bgmFilter = ctx.createBiquadFilter();
                this._bgmFilter.type = 'lowpass';
                this._bgmFilter.frequency.value = 16000;
                this._bgmBusGain = ctx.createGain();
                this._bgmBusGain.gain.value = 1.0;
                this._bgmFilter.connect(this._bgmBusGain);
                this._bgmBusGain.connect(ctx.destination);
            }
        }
        return this._bgmFilter ?? ctx.destination;
    }

    private _syncLoopPlaybackRate(ctx: AudioContext, eff: Exclude<JellyBgmState, 'muted'>): void {
        const src = (this._bank as unknown as { _activeLoopSrc?: AudioBufferSourceNode | null })._activeLoopSrc;
        if (!src || !src.playbackRate) return;
        const targetRate = eff === 'fever' ? 1.06 : 1.0;
        try {
            src.playbackRate.setTargetAtTime(targetRate, ctx.currentTime, 0.14);
        } catch {
            // Ignore on restricted WebAudio implementations
        }
    }

    /** Brief 520Hz lowpass muffle dip on hit / div2 / cliff / guts save with smooth recovery! */
    public dipBgmLowpass(durationSec = 0.28): void {
        if (!this._ctx || !this._bgmFilter) return;
        const now = this._ctx.currentTime;
        try {
            const f = this._bgmFilter.frequency;
            f.cancelScheduledValues(now);
            f.setValueAtTime(520, now);
            f.setTargetAtTime(16000, now + durationSec, 0.12);
        } catch {
            // Safe ignore
        }
    }

    /** Sidechain duck BGM smoothly on >=1024 milestone fanfares and finish climax slams! */
    public duckBgm(durationSec = 0.45, depth = 0.35): void {
        if (!this._ctx || !this._bgmBusGain) return;
        const now = this._ctx.currentTime;
        try {
            const g = this._bgmBusGain.gain;
            g.cancelScheduledValues(now);
            g.setValueAtTime(Math.max(0.05, g.value), now);
            g.linearRampToValueAtTime(depth, now + 0.035);
            g.setTargetAtTime(1.0, now + durationSec, 0.16);
        } catch {
            // Safe ignore
        }
    }

    private _applyBgm(ctx: AudioContext, eff: Exclude<JellyBgmState, 'muted'>, force = false): void {
        const playing = this._bank.isLoopPlaying();
        if (playing) {
            this._syncLoopPlaybackRate(ctx, eff);
        }
        if (!force && this._appliedBgmState === eff && playing) return;
        const gain = eff === 'fever' ? 0.32 : eff === 'run' ? 0.25 : 0.15;
        const fade = eff === 'fever' ? 0.22 : 0.35;
        if (playing) {
            if (this._pendingBgmState === eff && !force) {
                // Pending decode auto-started at the exact target state; preserve its smooth fade-in
                this._appliedBgmState = eff;
                this._pendingBgmState = null;
                return;
            }
            this._bank.setLoopGain(ctx, gain, fade);
            this._appliedBgmState = eff;
            this._pendingBgmState = null;
            return;
        }
        if (!force && this._pendingBgmState === eff) return;
        const dest = this._ensureBgmBus(ctx);
        const started = this._bank.playLoop(ctx, dest, 'jelly_bgm', gain, fade);
        if (started) {
            this._syncLoopPlaybackRate(ctx, eff);
            this._appliedBgmState = eff;
            this._pendingBgmState = null;
        } else {
            this._appliedBgmState = null;
            this._pendingBgmState = eff;
        }
    }

    private readonly _onCtxStateChange = (): void => {
        if (this._ctx && this._ctx.state === 'running' && !this._muted) {
            this._onContextRunning(this._ctx);
        }
    };

    private _onContextRunning(ctx: AudioContext): void {
        this._bank.decodeAll(ctx);
        if (!this._muted && this._bgmState !== 'muted') {
            this._applyBgm(ctx, this._bgmState, !this._bank.isLoopPlaying());
        }
    }

    private _primeSilentPulse(ctx: AudioContext): void {
        if (this._iosPrimed || typeof ctx.createBuffer !== 'function') return;
        try {
            const buf = ctx.createBuffer(1, 1, 22050);
            const src = ctx.createBufferSource();
            src.buffer = buf;
            src.connect(ctx.destination);
            src.start(0);
            this._iosPrimed = true;
        } catch {
            // Safe ignore on restricted WebAudio runtimes
        }
    }

    public dispose(): void {
        this._bank.stopLoop(this._ctx, 0.05);
        this._appliedBgmState = null;
        this._pendingBgmState = null;
        this._iosPrimed = false;
        if (this._ctx) {
            try {
                if (typeof this._ctx.removeEventListener === 'function') {
                    this._ctx.removeEventListener('statechange', this._onCtxStateChange);
                }
                if (this._ctx.state !== 'closed') {
                    void this._ctx.close().catch(() => {});
                }
            } catch {
                // Ignore
            }
            this._ctx = null;
            this._bgmFilter = null;
            this._bgmBusGain = null;
            this._noiseBuf = null;
        }
    }

    public vibrate(type: 'light' | 'medium' | 'heavy'): void {
        const g = globalThis as { wx?: { vibrateShort?: (opts: { type: 'light' | 'medium' | 'heavy' }) => void } };
        if (g.wx && typeof g.wx.vibrateShort === 'function') {
            try {
                g.wx.vibrateShort({ type });
            } catch {
                // Ignore
            }
        }
    }

    public ensureContext(): AudioContext | null {
        return this._ensure();
    }

    private _ensure(): AudioContext | null {
        if (this._muted || typeof window === 'undefined') return null;
        if (this._ctx && this._ctx.state === 'closed') {
            this._ctx = null;
            this._bgmFilter = null;
            this._bgmBusGain = null;
            this._noiseBuf = null;
            this._appliedBgmState = null;
            this._pendingBgmState = null;
            this._iosPrimed = false;
        }
        if (!this._ctx) {
            const g = window as unknown as {
                AudioContext?: new () => AudioContext;
                webkitAudioContext?: new () => AudioContext;
            };
            const Ctor = g.AudioContext ?? g.webkitAudioContext;
            if (!Ctor) return null;
            try {
                this._ctx = new Ctor();
            } catch {
                return null;
            }
            const createdCtx = this._ctx;
            if (typeof createdCtx.addEventListener === 'function') {
                createdCtx.addEventListener('statechange', this._onCtxStateChange);
            }
            this._bank.decodeAll(createdCtx);
        }
        if (this._ctx.state !== 'running') {
            const resumeCtx = this._ctx;
            try {
                const p = resumeCtx.resume();
                if (p && typeof p.then === 'function') {
                    void p
                        .then(() => {
                            if (this._ctx === resumeCtx && !this._muted) {
                                this._onContextRunning(resumeCtx);
                            }
                        })
                        .catch(() => {});
                }
            } catch {
                // Ignore resume failure prior to user gesture
            }
        }
        return this._ctx;
    }

    private _tone(
        ctx: AudioContext,
        type: OscillatorType,
        fStart: number,
        fEnd: number,
        startTime: number,
        dur: number,
        peakGain: number
    ): void {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(Math.max(20, fStart), startTime);
        if (Math.abs(fEnd - fStart) > 0.5) {
            osc.frequency.exponentialRampToValueAtTime(Math.max(20, fEnd), startTime + dur);
        }
        gain.gain.setValueAtTime(0.0008, startTime);
        gain.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(0.012, dur * 0.2));
        gain.gain.exponentialRampToValueAtTime(0.0008, startTime + dur);
        osc.connect(gain).connect(ctx.destination);
        osc.start(startTime);
        osc.stop(startTime + dur + 0.015);
    }

    /** ComfyUI gummy bubble pop + marimba chime climbing pentatonically with chain combo (with synth fallback)! */
    public playMerge(chain: number, isFever = false): void {
        this.vibrate(isFever ? 'medium' : 'light');
        const ctx = this._ensure();
        if (!ctx) return;
        const now = ctx.currentTime;
        // C major pentatonic climbing across 2+ octaves
        const semis = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
        const semi = semis[Math.min(semis.length - 1, Math.max(0, chain))];
        const root = 330 * Math.pow(2, semi / 12);
        const clipRate = Math.min(2.0, 0.89 * Math.pow(2, Math.min(semi, 14) / 12));

        if (this._bank.play(ctx, ctx.destination, 'jelly_merge', isFever ? 0.66 : 0.56, clipRate, 0.02)) {
            // Subtle climbing pentatonic candy-bell sparkle layered over the ComfyUI clip
            this._tone(ctx, 'sine', root * 2.0, root * 2.04, now + 0.02, 0.19, isFever ? 0.085 : 0.055);
            if (isFever) {
                this._tone(ctx, 'triangle', root * 2.5, root * 2.54, now + 0.045, 0.22, 0.065);
            }
            return;
        }

        // 1. Rubbery jelly body bloop (pitch-bending sine)
        this._tone(ctx, 'sine', root * 0.72, root * 1.32, now, 0.11, 0.17);
        // 2. Warm gummy sub-body (triangle)
        this._tone(ctx, 'triangle', root * 0.5, root * 0.88, now, 0.09, 0.09);
        // 3. Climbing pentatonic candy bell shimmer (octave harmonic)
        this._tone(ctx, 'sine', root * 2.0, root * 2.04, now + 0.025, 0.22, isFever ? 0.13 : 0.09);
        if (isFever) {
            // Extra fifth sparkle overtone during Sugar Fever!
            this._tone(ctx, 'triangle', root * 2.5, root * 2.54, now + 0.05, 0.24, 0.095);
        }
    }

    public playSplit(splitting = true): void {
        this.vibrate('light');
        const ctx = this._ensure();
        if (!ctx) return;
        const now = ctx.currentTime;
        if (this._bank.play(ctx, ctx.destination, 'jelly_split', 0.56, splitting ? 0.96 : 1.18, 0.04)) {
            // Light directional micro-glide so split vs snap-merge stays immediately distinguishable
            if (splitting) {
                this._tone(ctx, 'sine', 640, 340, now, 0.065, 0.045);
            } else {
                this._tone(ctx, 'sine', 340, 680, now, 0.065, 0.045);
            }
            return;
        }
        if (splitting) {
            this._tone(ctx, 'triangle', 540, 240, now, 0.095, 0.13);
            this._tone(ctx, 'sine', 760, 420, now + 0.015, 0.07, 0.07);
        } else {
            this._tone(ctx, 'triangle', 270, 590, now, 0.09, 0.13);
            this._tone(ctx, 'sine', 420, 820, now + 0.015, 0.08, 0.075);
        }
    }

    /** ComfyUI crisp fruit-blade jelly slice layered with bright crystalline shimmer (synth fallback preserved)! */
    public playSlice(): void {
        this.vibrate('medium');
        const ctx = this._ensure();
        if (!ctx) return;
        const now = ctx.currentTime;
        if (this._bank.play(ctx, ctx.destination, 'jelly_slice', 0.64, 1.0, 0.05)) {
            this._tone(ctx, 'sine', 2093, 2140, now + 0.015, 0.14, 0.04);
            return;
        }
        // Metallic blade sweep
        this._tone(ctx, 'sawtooth', 1850, 620, now, 0.075, 0.07);
        this._tone(ctx, 'triangle', 2600, 1480, now + 0.01, 0.13, 0.08);
        this._tone(ctx, 'sine', 480, 210, now, 0.09, 0.1);
        // Bandpass-filtered white-noise razor air slice
        this._playFilteredNoise(ctx, now, 0.085, 3400, 1.8, 0.12);
        // Bright crystal slice chime
        this._tone(ctx, 'sine', 2093, 2140, now + 0.018, 0.17, 0.065);
        this._tone(ctx, 'sine', 3136, 3180, now + 0.028, 0.14, 0.04);
    }

    /** ComfyUI elastic rubbery jelly bounce bump (synth fallback preserved)! */
    public playBounce(): void {
        this.vibrate('light');
        const ctx = this._ensure();
        if (!ctx) return;
        const now = ctx.currentTime;
        if (this._bank.play(ctx, ctx.destination, 'jelly_bounce', 0.6, 1.0, 0.06)) {
            return;
        }
        this._tone(ctx, 'sine', 165, 330, now, 0.085, 0.16);
        this._tone(ctx, 'sine', 320, 205, now + 0.075, 0.11, 0.11);
        this._tone(ctx, 'triangle', 330, 520, now + 0.015, 0.09, 0.075);
    }

    /** Crisp candy-clock tick when finish timing cursor crosses center sweet spot! */
    public playTick(): void {
        const ctx = this._ensure();
        if (!ctx) return;
        const now = ctx.currentTime;
        this._tone(ctx, 'sine', 1320, 960, now, 0.032, 0.075);
        this._tone(ctx, 'triangle', 2640, 2200, now, 0.02, 0.035);
    }

    private _playFilteredNoise(
        ctx: AudioContext,
        startTime: number,
        dur: number,
        freq: number,
        q: number,
        peakGain: number
    ): void {
        if (typeof ctx.createBuffer !== 'function' || typeof ctx.createBiquadFilter !== 'function') return;
        try {
            if (!this._noiseBuf) {
                const len = Math.max(256, Math.floor(ctx.sampleRate * 0.12));
                const buf = ctx.createBuffer(1, len, ctx.sampleRate);
                const ch = buf.getChannelData(0);
                for (let i = 0; i < len; i++) {
                    ch[i] = Math.random() * 2 - 1;
                }
                this._noiseBuf = buf;
            }
            const src = ctx.createBufferSource();
            src.buffer = this._noiseBuf;
            const filter = ctx.createBiquadFilter();
            filter.type = 'bandpass';
            filter.frequency.setValueAtTime(freq, startTime);
            filter.frequency.exponentialRampToValueAtTime(Math.max(400, freq * 0.45), startTime + dur);
            filter.Q.setValueAtTime(q, startTime);
            const gain = ctx.createGain();
            gain.gain.setValueAtTime(0.0008, startTime);
            gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.008);
            gain.gain.exponentialRampToValueAtTime(0.0008, startTime + dur);
            src.connect(filter).connect(gain).connect(ctx.destination);
            src.start(startTime);
            src.stop(startTime + dur + 0.015);
        } catch {
            // Safe fallback on limited WebAudio environments
        }
    }

    /** Electric airy shimmer on a close-call near-miss! */
    public playNearMiss(): void {
        this.vibrate('light');
        const ctx = this._ensure();
        if (!ctx) return;
        const now = ctx.currentTime;
        this._tone(ctx, 'sine', 640, 1280, now, 0.09, 0.09);
        this._tone(ctx, 'triangle', 987.77, 1479.98, now + 0.04, 0.14, 0.085);
    }

    /** Bouncy gelatin bump when ram-pushing a smaller cube forward! */
    public playPush(): void {
        this.vibrate('light');
        const ctx = this._ensure();
        if (!ctx) return;
        const now = ctx.currentTime;
        this._tone(ctx, 'sine', 210, 390, now, 0.085, 0.14);
        this._tone(ctx, 'triangle', 320, 460, now + 0.01, 0.065, 0.07);
    }

    /** Sparkling dual star-coin / gem pickup bell! */
    public playCash(): void {
        this.vibrate('light');
        const ctx = this._ensure();
        if (!ctx) return;
        const now = ctx.currentTime;
        this._tone(ctx, 'sine', 987.77, 1010, now, 0.1, 0.11);
        this._tone(ctx, 'sine', 1318.51, 1345, now + 0.055, 0.18, 0.12);
        this._tone(ctx, 'triangle', 1975.53, 1990, now + 0.06, 0.14, 0.05);
    }

    public playJump(): void {
        this.vibrate('light');
        const ctx = this._ensure();
        if (!ctx) return;
        const now = ctx.currentTime;
        this._tone(ctx, 'sine', 240, 820, now, 0.21, 0.15);
        this._tone(ctx, 'triangle', 480, 1180, now + 0.03, 0.17, 0.075);
    }

    /** Soft elastic jelly plop when touching back down onto the runway! */
    public playLand(): void {
        const ctx = this._ensure();
        if (!ctx) return;
        const now = ctx.currentTime;
        this._tone(ctx, 'sine', 195, 115, now, 0.07, 0.12);
        this._tone(ctx, 'sine', 120, 235, now + 0.045, 0.065, 0.08);
    }

    /** Euphoric Sugar Fever ignition chord sweep! */
    public playFever(): void {
        this.vibrate('heavy');
        const ctx = this._ensure();
        if (!ctx) return;
        const now = ctx.currentTime;
        const notes = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98];
        for (let i = 0; i < notes.length; i++) {
            const t = now + i * 0.045;
            this._tone(ctx, 'triangle', notes[i], notes[i] * 1.03, t, 0.28, 0.11);
            this._tone(ctx, 'sine', notes[i] * 2, notes[i] * 2.02, t + 0.015, 0.22, 0.05);
        }
    }

    /** Turbo ramp launch lift-off whoosh! */
    public playLaunch(): void {
        this.vibrate('heavy');
        const ctx = this._ensure();
        if (!ctx) return;
        const now = ctx.currentTime;
        this._tone(ctx, 'sine', 260, 1080, now, 0.36, 0.16);
        this._tone(ctx, 'triangle', 390, 1560, now + 0.04, 0.34, 0.1);
        this._tone(ctx, 'sine', 784, 1568, now + 0.12, 0.26, 0.08);
    }

    /** Celebratory marimba-bell island touchdown scaled by multiplier tier! */
    public playDiscHit(tier: number): void {
        this.vibrate('heavy');
        const ctx = this._ensure();
        if (!ctx) return;
        if (tier >= 4) this.duckBgm(0.38, 0.42);
        const now = ctx.currentTime;
        const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1318.51];
        const f = scale[Math.min(scale.length - 1, Math.max(0, tier))];
        // Impact thump + crisp marimba strike + sparkling octave ring
        this._tone(ctx, 'sine', 160, 75, now, 0.11, 0.18);
        this._tone(ctx, 'triangle', f, f * 1.015, now, 0.32, 0.16);
        this._tone(ctx, 'sine', f * 1.5, f * 1.52, now + 0.03, 0.28, 0.1);
        this._tone(ctx, 'sine', f * 2.0, f * 2.03, now + 0.06, 0.34, 0.085);
    }

    public playHit(): void {
        this.vibrate('medium');
        const ctx = this._ensure();
        if (!ctx) return;
        this.dipBgmLowpass(0.28);
        const now = ctx.currentTime;
        this._tone(ctx, 'sawtooth', 195, 62, now, 0.18, 0.13);
        this._tone(ctx, 'sine', 150, 52, now, 0.16, 0.15);
    }

    /** Crisp dual-chime purchase sound for Shop skins & permanent upgrades. */
    public playShopBuy(): void {
        this.vibrate('light');
        const ctx = this._ensure();
        if (!ctx) return;
        const now = ctx.currentTime;
        this._tone(ctx, 'triangle', 783.99, 792, now, 0.11, 0.14);
        this._tone(ctx, 'sine', 1174.66, 1190, now + 0.065, 0.22, 0.15);
        this._tone(ctx, 'sine', 1567.98, 1585, now + 0.08, 0.2, 0.075);
    }

    /** Ascending crystalline shatter burst for Candy-Glass Boss Wall Gauntlet smashes! */
    public playGlassShatter(wallIdx: number): void {
        this.vibrate('heavy');
        const ctx = this._ensure();
        if (!ctx) return;
        this.duckBgm(0.32, 0.45);
        const now = ctx.currentTime;
        const semis = [0, 2, 4, 7, 12];
        const semi = semis[Math.max(0, Math.min(semis.length - 1, wallIdx))];
        const root = 659.25 * Math.pow(2, semi / 12);
        // Punchy glass-break sub impact
        this._tone(ctx, 'sine', 190, 62, now, 0.14, 0.2);
        // Filtered crystal crack noise burst
        this._playFilteredNoise(ctx, now, 0.11, 4200, 1.4, 0.14);
        // Ascending sparkling sugar-glass chime shards
        this._tone(ctx, 'triangle', root, root * 1.03, now + 0.01, 0.24, 0.14);
        this._tone(ctx, 'sine', root * 1.5, root * 1.53, now + 0.032, 0.22, 0.1);
        this._tone(ctx, 'sine', root * 2.0, root * 2.04, now + 0.058, 0.28, 0.085);
    }

    /** Ascending harmonic fanfare chord scaling up the 2048 milestone ladder (128 → 4096)! */
    public playMilestone(milestoneVal: number): void {
        const isLegend = milestoneVal >= 2048;
        this.vibrate(milestoneVal >= 1024 ? 'heavy' : 'medium');
        const ctx = this._ensure();
        if (!ctx) return;
        if (milestoneVal >= 1024) this.duckBgm(0.55, 0.35);
        const now = ctx.currentTime;
        const tier = Math.max(0, Math.min(5, Math.round(Math.log2(Math.max(128, milestoneVal))) - 7));
        const semitoneSteps = [0, 2, 4, 5, 7, 12];
        const root = 523.25 * Math.pow(2, semitoneSteps[tier] / 12);
        const ratios = isLegend
            ? [1.0, 1.25, 1.5, 1.875, 2.0, 2.5, 3.0]
            : milestoneVal >= 1024
            ? [1.0, 1.25, 1.5, 1.875, 2.0]
            : [1.0, 1.25, 1.5, 2.0];

        if (isLegend) {
            // Warm octave bass foundation for 2048 / 4096 legendary fanfare
            this._tone(ctx, 'triangle', root * 0.5, root * 0.504, now, 0.55, 0.14);
        }
        for (let i = 0; i < ratios.length; i++) {
            const f = root * ratios[i];
            const t = now + i * 0.046;
            const dur = isLegend ? 0.44 : 0.34;
            this._tone(ctx, 'triangle', f, f * 1.012, t, dur, isLegend ? 0.13 : 0.115);
            this._tone(ctx, 'sine', f * 2.0, f * 2.018, t + 0.014, dur * 0.82, isLegend ? 0.072 : 0.056);
        }
    }

    public playWin(): void {
        this.vibrate('heavy');
        const ctx = this._ensure();
        if (!ctx) return;
        const now = ctx.currentTime;
        if (this._bank.play(ctx, ctx.destination, 'jelly_win', 0.68, 1.0, 0.02)) {
            return;
        }
        const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
        for (let i = 0; i < notes.length; i++) {
            const t = now + i * 0.065;
            this._tone(ctx, 'triangle', notes[i], notes[i] * 1.01, t, 0.3, 0.14);
            this._tone(ctx, 'sine', notes[i] * 2, notes[i] * 2.01, t + 0.01, 0.22, 0.05);
        }
    }
}
