export type GateOp = 'mul' | 'div' | 'add' | 'sub';
export type HatId = 'none' | 'crown' | 'cowboy' | 'wizard' | 'viking';
export type WeaponTier = 'cannon' | 'bazooka' | 'nuke';
export type HitZone = 'weakpoint' | 'body' | 'limb';

export interface GateDef {
    op: GateOp;
    value: number;
    label: string;
    isPositive: boolean;
}

export interface HatDef {
    id: HatId;
    name: string;
    gemPrice: number;
    perk: string;
}

export interface IslandBossDef {
    name: string;
    kind: 'skeleton' | 'alien' | 'lava' | 'cyber';
    bodyColor: string;
    hornColor: string;
    eyeColor: string;
    hp: number;
}

export interface ManRunnerSave {
    coins: number;
    diamonds: number;
    island: number;
    startLevel: number;
    cannonLevel: number;
    bestPower: number;
    ownedHats: HatId[];
    equippedHat: HatId;
    muted: boolean;
}

export const RUNNER_HATS: HatDef[] = [
    { id: 'none', name: '经典光头', gemPrice: 0, perk: '原版大头本色' },
    { id: 'crown', name: '皇家金冠', gemPrice: 20, perk: '尊贵王冠 · 金币 +15%' },
    { id: 'cowboy', name: '西部牛仔帽', gemPrice: 40, perk: '精准射手 · 弱点暴击 +20%' },
    { id: 'wizard', name: '星辰魔法帽', gemPrice: 70, perk: '魔力增幅 · 火箭伤害 +15%' },
    { id: 'viking', name: '维京双角盔', gemPrice: 110, perk: '狂战护佑 · 伤害+20% 金币+20%' },
];

export const ISLAND_BOSSES: IslandBossDef[] = [
    { name: '巨型骷髅领主', kind: 'skeleton', bodyColor: '#E2E8F0', hornColor: '#94A3B8', eyeColor: '#EF4444', hp: 720 },
    { name: '外星触手霸主', kind: 'alien', bodyColor: '#22C55E', hornColor: '#A855F7', eyeColor: '#FDE047', hp: 1450 },
    { name: '熔岩独眼巨魔', kind: 'lava', bodyColor: '#DC2626', hornColor: '#FACC15', eyeColor: '#FEF08A', hp: 2500 },
    { name: '赛博机甲泰坦', kind: 'cyber', bodyColor: '#0F766E', hornColor: '#FB923C', eyeColor: '#22D3EE', hp: 4000 },
];

export function formatPower(val: number): string {
    const v = Math.max(2, Math.round(val));
    if (v >= 1000000) return `${(v / 1000000).toFixed(1)}M`;
    if (v >= 10000) return `${Math.round(v / 1000)}K`;
    return `${v}`;
}

export function applyGateOp(current: number, gate: GateDef): number {
    let next = current;
    if (gate.op === 'mul') next = current * gate.value;
    else if (gate.op === 'div') next = Math.floor(current / gate.value);
    else if (gate.op === 'add') next = current + gate.value;
    else next = current - gate.value;
    return Math.max(2, Math.min(262144, Math.round(next)));
}

export function resolveWeaponTier(power: number): { tier: WeaponTier; name: string; dmgMult: number } {
    if (power >= 1024) return { tier: 'nuke', name: '🌈 2048 彩虹核弹筒', dmgMult: 1.45 };
    if (power >= 256) return { tier: 'bazooka', name: '🚀 双联重型巴祖卡', dmgMult: 1.2 };
    return { tier: 'cannon', name: '💥 战术单筒火箭炮', dmgMult: 1.0 };
}

const SAVE_KEY = 'wc_man_runner_2048_v2';

export class ManRunnerModel {
    public coins = 0;
    public diamonds = 0;
    public island = 1;
    public startLevel = 1;
    public cannonLevel = 1;
    public bestPower = 2;
    public ownedHats: HatId[] = ['none'];
    public equippedHat: HatId = 'none';
    public muted = false;

    public runDiamonds = 0;

    public get startPower(): number {
        return Math.pow(2, Math.min(7, this.startLevel));
    }

    public get startUpgradeCost(): number {
        return 80 * Math.pow(2, this.startLevel - 1);
    }

    public get cannonUpgradeCost(): number {
        return 100 * this.cannonLevel;
    }

    public get cannonPowerMult(): number {
        const hatDmg = this.equippedHat === 'viking' ? 1.2 : this.equippedHat === 'wizard' ? 1.15 : 1.0;
        return (1 + (this.cannonLevel - 1) * 0.35) * hatDmg;
    }

    public get critBonusMult(): number {
        return this.equippedHat === 'cowboy' ? 3.0 : 2.5;
    }

    public get coinBonusMult(): number {
        if (this.equippedHat === 'viking') return 1.2;
        if (this.equippedHat === 'crown') return 1.15;
        return 1.0;
    }

    public get currentBoss(): IslandBossDef {
        const base = ISLAND_BOSSES[(this.island - 1) % ISLAND_BOSSES.length];
        const loopMult = Math.pow(1.6, Math.floor((this.island - 1) / ISLAND_BOSSES.length));
        return { ...base, hp: Math.round(base.hp * loopMult) };
    }

    public calcShotDamage(power: number, zone: HitZone): number {
        const weapon = resolveWeaponTier(power);
        const base = Math.max(90, power * this.cannonPowerMult * weapon.dmgMult * 0.42);
        const zoneMult = zone === 'weakpoint' ? this.critBonusMult : zone === 'body' ? 1.0 : 0.65;
        return Math.round(base * zoneMult);
    }

    public load(): void {
        try {
            const raw = this._readStorage(SAVE_KEY);
            if (!raw) return;
            const d = JSON.parse(raw) as Partial<ManRunnerSave>;
            if (typeof d.coins === 'number' && Number.isFinite(d.coins)) this.coins = Math.max(0, Math.floor(d.coins));
            if (typeof d.diamonds === 'number' && Number.isFinite(d.diamonds)) this.diamonds = Math.max(0, Math.floor(d.diamonds));
            if (typeof d.island === 'number' && Number.isFinite(d.island)) this.island = Math.max(1, Math.floor(d.island));
            if (typeof d.startLevel === 'number' && Number.isFinite(d.startLevel)) this.startLevel = Math.max(1, Math.min(7, Math.floor(d.startLevel)));
            if (typeof d.cannonLevel === 'number' && Number.isFinite(d.cannonLevel)) this.cannonLevel = Math.max(1, Math.min(12, Math.floor(d.cannonLevel)));
            if (typeof d.bestPower === 'number' && Number.isFinite(d.bestPower)) this.bestPower = Math.max(2, Math.floor(d.bestPower));
            if (Array.isArray(d.ownedHats)) {
                const valid = d.ownedHats.filter((h): h is HatId => RUNNER_HATS.some((x) => x.id === h));
                if (!valid.includes('none')) valid.unshift('none');
                this.ownedHats = valid;
            }
            if (typeof d.equippedHat === 'string' && this.ownedHats.includes(d.equippedHat as HatId)) {
                this.equippedHat = d.equippedHat as HatId;
            }
            if (typeof d.muted === 'boolean') this.muted = d.muted;
        } catch {
            // Safe defaults
        }
    }

    public save(): void {
        const payload: ManRunnerSave = {
            coins: this.coins,
            diamonds: this.diamonds,
            island: this.island,
            startLevel: this.startLevel,
            cannonLevel: this.cannonLevel,
            bestPower: this.bestPower,
            ownedHats: this.ownedHats,
            equippedHat: this.equippedHat,
            muted: this.muted,
        };
        try {
            this._writeStorage(SAVE_KEY, JSON.stringify(payload));
        } catch {
            // Ignore
        }
    }

    public upgradeStartPower(): boolean {
        if (this.startLevel >= 7 || this.coins < this.startUpgradeCost) return false;
        this.coins -= this.startUpgradeCost;
        this.startLevel++;
        this.save();
        return true;
    }

    public upgradeCannon(): boolean {
        if (this.cannonLevel >= 12 || this.coins < this.cannonUpgradeCost) return false;
        this.coins -= this.cannonUpgradeCost;
        this.cannonLevel++;
        this.save();
        return true;
    }

    public buyOrEquipHat(id: HatId): 'bought' | 'equipped' | 'insufficient' {
        const def = RUNNER_HATS.find((h) => h.id === id);
        if (!def) return 'insufficient';
        if (this.ownedHats.includes(id)) {
            this.equippedHat = id;
            this.save();
            return 'equipped';
        }
        if (this.diamonds < def.gemPrice) return 'insufficient';
        this.diamonds -= def.gemPrice;
        this.ownedHats.push(id);
        this.equippedHat = id;
        this.save();
        return 'bought';
    }

    public settleBossResult(bossDefeated: boolean, finalPower: number): number {
        if (finalPower > this.bestPower) this.bestPower = finalPower;
        const baseCoins = Math.round((95 + this.island * 48 + Math.log2(Math.max(2, finalPower)) * 20) * this.coinBonusMult);
        const payout = bossDefeated ? baseCoins * 2 : Math.round(baseCoins * 0.65);
        this.coins += payout;
        this.diamonds += this.runDiamonds + (bossDefeated ? 18 : 4);
        if (bossDefeated) this.island++;
        this.save();
        return payout;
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

export class ManRunnerAudio {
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

    public playGate(positive: boolean): void {
        this.vibrate(positive ? 'light' : 'medium');
        const ctx = this._ensure();
        if (!ctx) return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = positive ? 'triangle' : 'sawtooth';
        osc.frequency.setValueAtTime(positive ? 420 : 240, now);
        osc.frequency.exponentialRampToValueAtTime(positive ? 880 : 95, now + 0.16);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.19);
    }

    public playRocketLaunch(): void {
        this.vibrate('medium');
        const ctx = this._ensure();
        if (!ctx) return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(160, now);
        osc.frequency.exponentialRampToValueAtTime(620, now + 0.25);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.3);
    }

    public playExplosion(crit: boolean): void {
        this.vibrate('heavy');
        const ctx = this._ensure();
        if (!ctx) return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(crit ? 260 : 140, now);
        osc.frequency.exponentialRampToValueAtTime(36, now + 0.32);
        gain.gain.setValueAtTime(crit ? 0.26 : 0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.36);
    }

    public playVictory(): void {
        this.vibrate('heavy');
        const ctx = this._ensure();
        if (!ctx) return;
        const now = ctx.currentTime;
        [523, 659, 784, 1046, 1318].forEach((f, idx) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'triangle';
            const t = now + idx * 0.06;
            osc.frequency.setValueAtTime(f, t);
            gain.gain.setValueAtTime(0.16, t);
            gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
            osc.connect(gain).connect(ctx.destination);
            osc.start(t);
            osc.stop(t + 0.32);
        });
    }
}
