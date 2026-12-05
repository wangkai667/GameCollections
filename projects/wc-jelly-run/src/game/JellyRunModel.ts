export type JellySkinId = 'classic' | 'watermelon' | 'rainbow' | 'gold';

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
    muted: boolean;
}

export const JELLY_SKINS: JellySkinDef[] = [
    { id: 'classic', name: '经典晶冻', price: 0, desc: '按数字变色 · 清透果冻', trailColor: '#FF4D8D' },
    { id: 'watermelon', name: '西瓜果冻', price: 250, desc: '鲜红果肉 · 滑行掉西瓜籽', trailColor: '#FF4D8D' },
    { id: 'rainbow', name: '彩虹霓虹', price: 600, desc: '流光七彩 · +15% 金币', trailColor: '#A855F7' },
    { id: 'gold', name: '皇家金砖', price: 1200, desc: '鎏金闪耀 · +30% 金币', trailColor: '#FACC15' },
];

export function format2048(val: number): string {
    const v = Math.max(2, Math.round(val));
    if (v >= 1024 * 1024) return `${Math.round(v / (1024 * 1024))}M`;
    if (v >= 2048) {
        const k = v / 1024;
        return Number.isInteger(k) ? `${k}K` : `${k.toFixed(1)}K`;
    }
    return `${v}`;
}

export interface JellyTierPalette {
    top: string;
    front: string;
    side: string;
    text: string;
    glow: string;
    rim: string;
}

export function getTierColors(val: number): JellyTierPalette {
    const exp = Math.max(1, Math.round(Math.log2(Math.max(2, val))));
    const palette: JellyTierPalette[] = [
        { top: '#FEF08A', front: '#FACC15', side: '#CA8A04', text: '#FFFFFF', glow: '#FFFBEB', rim: '#854D0E' }, // 2 Lemon
        { top: '#FDBA74', front: '#FF8A2B', side: '#C2410C', text: '#FFFFFF', glow: '#FFF7ED', rim: '#7C2D12' }, // 4 Tangerine
        { top: '#6EE7B7', front: '#22D3A6', side: '#0F766E', text: '#FFFFFF', glow: '#ECFDF5', rim: '#115E59' }, // 8 Mint
        { top: '#7DD3FC', front: '#38BDF8', side: '#0369A1', text: '#FFFFFF', glow: '#F0F9FF', rim: '#0C4A6E' }, // 16 Sky
        { top: '#A5B4FC', front: '#6366F1', side: '#3730A3', text: '#FFFFFF', glow: '#EEF2FF', rim: '#312E81' }, // 32 Blueberry
        { top: '#F0ABFC', front: '#D946EF', side: '#86198F', text: '#FFFFFF', glow: '#FDF4FF', rim: '#701A75' }, // 64 Grape
        { top: '#FDA4AF', front: '#FF4D8D', side: '#BE123C', text: '#FFFFFF', glow: '#FFF1F2', rim: '#881337' }, // 128 Strawberry
        { top: '#5EEAD4', front: '#14B8A6', side: '#115E59', text: '#FFFFFF', glow: '#F0FDFA', rim: '#134E4A' }, // 256 Lagoon
        { top: '#FDE047', front: '#F59E0B', side: '#B45309', text: '#FFFFFF', glow: '#FEFCE8', rim: '#78350F' }, // 512 Mango
        { top: '#FF7885', front: '#F43F5E', side: '#9F1239', text: '#FFFFFF', glow: '#FFF1F2', rim: '#881337' }, // 1024 Cherry
        { top: '#F9A8D4', front: '#EC4899', side: '#9D174D', text: '#FFFFFF', glow: '#FDF2F8', rim: '#831843' }, // 2048+ Rose Gold
    ];
    return palette[(exp - 1) % palette.length];
}

const SAVE_KEY = 'wc_jelly_run_2048_v1';

export class JellyRunModel {
    public coins = 0;
    public level = 1;
    public bestValue = 2;
    public endlessBest = 2;
    public ownedSkins: JellySkinId[] = ['classic'];
    public equippedSkin: JellySkinId = 'classic';
    public endlessMode = false;
    public muted = false;

    public runCash = 0;
    public mergeChain = 0;

    public get coinBonusMult(): number {
        if (this.equippedSkin === 'gold') return 1.3;
        if (this.equippedSkin === 'rainbow') return 1.15;
        return 1.0;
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
 * Harmonic Candy-Toy WebAudio Synthesizer:
 * Rubbery dual-oscillator jelly bloops, climbing pentatonic bell shimmers,
 * metallic blade slices, gem chimes, Fever chord bursts & multiplier marimba strikes.
 */
export class JellyAudio {
    private _ctx: AudioContext | null = null;
    public muted = false;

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
        if (this.muted || typeof window === 'undefined') return null;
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
        }
        if (this._ctx.state === 'suspended') void this._ctx.resume().catch(() => {});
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

    /** Dual-oscillator rubbery jelly bloop + climbing pentatonic bell shimmer! */
    public playMerge(chain: number, isFever = false): void {
        this.vibrate(isFever ? 'medium' : 'light');
        const ctx = this._ensure();
        if (!ctx) return;
        const now = ctx.currentTime;
        // C major pentatonic climbing across 2+ octaves
        const semis = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
        const semi = semis[Math.min(semis.length - 1, Math.max(0, chain))];
        const root = 330 * Math.pow(2, semi / 12);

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

    public playSplit(splitting: boolean): void {
        this.vibrate('light');
        const ctx = this._ensure();
        if (!ctx) return;
        const now = ctx.currentTime;
        if (splitting) {
            this._tone(ctx, 'triangle', 540, 240, now, 0.095, 0.13);
            this._tone(ctx, 'sine', 760, 420, now + 0.015, 0.07, 0.07);
        } else {
            this._tone(ctx, 'triangle', 270, 590, now, 0.09, 0.13);
            this._tone(ctx, 'sine', 420, 820, now + 0.015, 0.08, 0.075);
        }
    }

    /** Crisp metallic blade razor slice when splitting through a wedge! */
    public playSlice(): void {
        this.vibrate('medium');
        const ctx = this._ensure();
        if (!ctx) return;
        const now = ctx.currentTime;
        this._tone(ctx, 'sawtooth', 1850, 620, now, 0.075, 0.075);
        this._tone(ctx, 'triangle', 2600, 1480, now + 0.01, 0.13, 0.085);
        this._tone(ctx, 'sine', 480, 210, now, 0.09, 0.11);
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
        const now = ctx.currentTime;
        this._tone(ctx, 'sawtooth', 195, 62, now, 0.18, 0.13);
        this._tone(ctx, 'sine', 150, 52, now, 0.16, 0.15);
    }

    public playWin(): void {
        this.vibrate('heavy');
        const ctx = this._ensure();
        if (!ctx) return;
        const now = ctx.currentTime;
        const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
        for (let i = 0; i < notes.length; i++) {
            const t = now + i * 0.065;
            this._tone(ctx, 'triangle', notes[i], notes[i] * 1.01, t, 0.3, 0.14);
            this._tone(ctx, 'sine', notes[i] * 2, notes[i] * 2.01, t + 0.01, 0.22, 0.05);
        }
    }
}
