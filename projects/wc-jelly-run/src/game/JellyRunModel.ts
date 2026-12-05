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
    { id: 'classic', name: '经典晶冻', price: 0, desc: '按数字变色 · 清透果冻光泽', trailColor: '#F43F5E' },
    { id: 'watermelon', name: '西瓜果冻', price: 250, desc: '原版同款 · 滑行掉落鲜红西瓜片!', trailColor: '#EC4899' },
    { id: 'rainbow', name: '彩虹霓虹', price: 600, desc: '动态七彩流光 + 15% 金币', trailColor: '#A855F7' },
    { id: 'gold', name: '皇家金砖', price: 1200, desc: '耀眼鎏金果冻 + 30% 金币', trailColor: '#FACC15' },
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

export function getTierColors(val: number): { top: string; front: string; side: string; text: string } {
    const exp = Math.max(1, Math.round(Math.log2(Math.max(2, val))));
    const palette: Array<{ top: string; front: string; side: string; text: string }> = [
        { top: '#FDE047', front: '#EAB308', side: '#CA8A04', text: '#FFFFFF' }, // 2
        { top: '#FB923C', front: '#EA580C', side: '#C2410C', text: '#FFFFFF' }, // 4
        { top: '#4ADE80', front: '#16A34A', side: '#15803D', text: '#FFFFFF' }, // 8
        { top: '#38BDF8', front: '#0284C7', side: '#0369A1', text: '#FFFFFF' }, // 16
        { top: '#818CF8', front: '#4F46E5', side: '#3730A3', text: '#FFFFFF' }, // 32
        { top: '#E879F9', front: '#C026D3', side: '#86198F', text: '#FFFFFF' }, // 64
        { top: '#FB7185', front: '#E11D48', side: '#9F1239', text: '#FFFFFF' }, // 128
        { top: '#2DD4BF', front: '#0D9488', side: '#115E59', text: '#FFFFFF' }, // 256
        { top: '#FBBF24', front: '#D97706', side: '#92400E', text: '#FFFFFF' }, // 512
        { top: '#FF4D4F', front: '#DC2626', side: '#991B1B', text: '#FFFFFF' }, // 1024 (Red like screenshot!)
        { top: '#F472B6', front: '#DB2777', side: '#9D174D', text: '#FFFFFF' }, // 2048+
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

    public playMerge(chain: number): void {
        this.vibrate('light');
        const ctx = this._ensure();
        if (!ctx) return;
        const now = ctx.currentTime;
        const semis = [0, 2, 4, 7, 9, 12, 14, 16, 19, 24];
        const semi = semis[Math.min(semis.length - 1, Math.max(0, chain))];
        const freq = 360 * Math.pow(2, semi / 12);
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq * 0.85, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.45, now + 0.11);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.14);
    }

    public playSplit(splitting: boolean): void {
        this.vibrate('light');
        const ctx = this._ensure();
        if (!ctx) return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(splitting ? 520 : 280, now);
        osc.frequency.exponentialRampToValueAtTime(splitting ? 250 : 580, now + 0.09);
        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.11);
    }

    public playJump(): void {
        const ctx = this._ensure();
        if (!ctx) return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(240, now);
        osc.frequency.exponentialRampToValueAtTime(760, now + 0.22);
        gain.gain.setValueAtTime(0.16, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.25);
    }

    public playHit(): void {
        this.vibrate('medium');
        const ctx = this._ensure();
        if (!ctx) return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(200, now);
        osc.frequency.exponentialRampToValueAtTime(60, now + 0.18);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.21);
    }

    public playWin(): void {
        this.vibrate('heavy');
        const ctx = this._ensure();
        if (!ctx) return;
        const now = ctx.currentTime;
        [523, 659, 784, 1046].forEach((f, idx) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'triangle';
            const t = now + idx * 0.065;
            osc.frequency.setValueAtTime(f, t);
            gain.gain.setValueAtTime(0.16, t);
            gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
            osc.connect(gain).connect(ctx.destination);
            osc.start(t);
            osc.stop(t + 0.3);
        });
    }
}
