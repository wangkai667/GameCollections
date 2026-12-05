export type PropKind =
    | 'watermelon'
    | 'pineapple'
    | 'dragonfruit'
    | 'kiwi'
    | 'orange'
    | 'golden'
    | 'donut'
    | 'cake'
    | 'soap'
    | 'sushi'
    | 'piggy'
    | 'bomb';

export type BladeShape = 'katana' | 'cleaver' | 'kunai' | 'saber' | 'pan' | 'fish' | 'greatsword';

export interface BladeDef {
    id: string;
    name: string;
    price: number;
    perk: string;
    bladeColor: string;
    edgeColor: string;
    trailColor: string;
    hiltColor: string;
    guardColor: string;
    hitBonus: number;
    coinMult: number;
    spinBonus: number;
    feverBonus: number;
    shape: BladeShape;
}

export interface StageTheme {
    name: string;
    skyTop: string;
    skyMid: string;
    skyBot: string;
    beamColor: string;
    platTop: string;
    platFront: string;
    platTrim: string;
    platBorder: string;
}

export interface FinishSlotDef {
    id: string;
    label: string;
    op: 'bonus' | 'mul' | 'add' | 'div' | 'sub';
    value: number;
    color: string;
    rim: string;
    isTrap: boolean;
}

export interface SliceSaveData {
    coins: number;
    stageIdx: number;
    bestCombo: number;
    totalSliced: number;
    ownedBlades: string[];
    equippedBladeId: string;
    mysteryProgress: number; // 0..100 (+25% per stage clear)
    muted: boolean;
}

export const BLADES: BladeDef[] = [
    {
        id: 'cyan_katana',
        name: '流光武士刀',
        price: 0,
        perk: '均衡手感 · 清爽青光刃',
        bladeColor: '#E0F2FE',
        edgeColor: '#22D3EE',
        trailColor: '#22D3EE',
        hiltColor: '#1E293B',
        guardColor: '#FACC15',
        hitBonus: 0,
        coinMult: 1,
        spinBonus: 1,
        feverBonus: 0,
        shape: 'katana',
    },
    {
        id: 'crimson_cleaver',
        name: '烈焰斩骨刀',
        price: 400,
        perk: '切割范围 +16% · 烈焰刀痕',
        bladeColor: '#FFEDD5',
        edgeColor: '#FB923C',
        trailColor: '#F97316',
        hiltColor: '#451A03',
        guardColor: '#EF4444',
        hitBonus: 10,
        coinMult: 1.05,
        spinBonus: 0.95,
        feverBonus: 0,
        shape: 'cleaver',
    },
    {
        id: 'emerald_kunai',
        name: '疾风苦无',
        price: 900,
        perk: '翻刀加速 +16% · 翠风连斩',
        bladeColor: '#DCFCE7',
        edgeColor: '#4ADE80',
        trailColor: '#22C55E',
        hiltColor: '#064E3B',
        guardColor: '#86EFAC',
        hitBonus: 4,
        coinMult: 1.1,
        spinBonus: 1.16,
        feverBonus: 0.5,
        shape: 'kunai',
    },
    {
        id: 'sakura_odachi',
        name: '樱吹雪太刀',
        price: 1500,
        perk: '金币收益 +20% · 樱花流光',
        bladeColor: '#FCE7F3',
        edgeColor: '#F472B6',
        trailColor: '#EC4899',
        hiltColor: '#500724',
        guardColor: '#FDE047',
        hitBonus: 6,
        coinMult: 1.2,
        spinBonus: 1.05,
        feverBonus: 0.5,
        shape: 'katana',
    },
    {
        id: 'frying_pan',
        name: '中华铁平底锅',
        price: 2100,
        perk: '搞笑整活 · 超宽拍切 +16px · 当当音效',
        bladeColor: '#475569',
        edgeColor: '#94A3B8',
        trailColor: '#FBBF24',
        hiltColor: '#7C2D12',
        guardColor: '#CBD5E1',
        hitBonus: 16,
        coinMult: 1.18,
        spinBonus: 0.96,
        feverBonus: 1.0,
        shape: 'pan',
    },
    {
        id: 'salted_fish',
        name: '咸鱼大宝剑',
        price: 2700,
        perk: '搞笑整活 · 金币 +25% · 碧蓝水花光',
        bladeColor: '#BAE6FD',
        edgeColor: '#0284C7',
        trailColor: '#38BDF8',
        hiltColor: '#0369A1',
        guardColor: '#FDE047',
        hitBonus: 11,
        coinMult: 1.25,
        spinBonus: 1.08,
        feverBonus: 1.0,
        shape: 'fish',
    },
    {
        id: 'plasma_saber',
        name: '星际光剑',
        price: 3300,
        perk: '狂热时间 +2.5秒 · 宽幅等离子光刃',
        bladeColor: '#F5D0FE',
        edgeColor: '#C084FC',
        trailColor: '#A855F7',
        hiltColor: '#334155',
        guardColor: '#38BDF8',
        hitBonus: 12,
        coinMult: 1.25,
        spinBonus: 1.1,
        feverBonus: 2.5,
        shape: 'saber',
    },
    {
        id: 'pixel_greatsword',
        name: '像素钻石巨剑',
        price: 4000,
        perk: '超长巨刃 +18px · 金币 +30%',
        bladeColor: '#A5F3FC',
        edgeColor: '#06B6D4',
        trailColor: '#22D3EE',
        hiltColor: '#78350F',
        guardColor: '#0E7490',
        hitBonus: 18,
        coinMult: 1.3,
        spinBonus: 1.02,
        feverBonus: 1.5,
        shape: 'greatsword',
    },
    {
        id: 'dragon_gold',
        name: '黄金屠龙刃',
        price: 5000,
        perk: '全属性拉满 · 金币 +40% 范围 +18px',
        bladeColor: '#FEF9C3',
        edgeColor: '#FACC15',
        trailColor: '#FDE047',
        hiltColor: '#78350F',
        guardColor: '#F59E0B',
        hitBonus: 18,
        coinMult: 1.4,
        spinBonus: 1.14,
        feverBonus: 2.5,
        shape: 'katana',
    },
];

export const STAGE_THEMES: StageTheme[] = [
    {
        name: '盛夏海风果园',
        skyTop: '#0284C7',
        skyMid: '#38BDF8',
        skyBot: '#6366F1',
        beamColor: '#FFFFFF',
        platTop: '#F8FAFC',
        platFront: '#CBD5E1',
        platTrim: '#38BDF8',
        platBorder: '#0369A1',
    },
    {
        name: '落日甜品工坊',
        skyTop: '#BE123C',
        skyMid: '#F97316',
        skyBot: '#F59E0B',
        beamColor: '#FEF08A',
        platTop: '#FFFBEB',
        platFront: '#FDE68A',
        platTrim: '#FB923C',
        platBorder: '#C2410C',
    },
    {
        name: '霓虹赛博夜市',
        skyTop: '#1E1B4B',
        skyMid: '#581C87',
        skyBot: '#9D174D',
        beamColor: '#22D3EE',
        platTop: '#F1F5F9',
        platFront: '#CBD5E1',
        platTrim: '#EC4899',
        platBorder: '#6D28D9',
    },
    {
        name: '皇家金猪果宴',
        skyTop: '#0F172A',
        skyMid: '#1D4ED8',
        skyBot: '#0F766E',
        beamColor: '#FDE047',
        platTop: '#FEFCE8',
        platFront: '#FDE047',
        platTrim: '#F59E0B',
        platBorder: '#B45309',
    },
];

/** Original Slice Master risk-reward finish wall with BONUS, x10, ÷2, -100! */
export const FINISH_SLOTS: FinishSlotDef[] = [
    { id: 'bonus', label: '🎁 BONUS', op: 'bonus', value: 1, color: '#FACC15', rim: '#FEF9C3', isTrap: false },
    { id: 'mul10', label: '×10', op: 'mul', value: 10, color: '#EC4899', rim: '#FBCFE8', isTrap: false },
    { id: 'div2', label: '÷2 陷阱!', op: 'div', value: 2, color: '#DC2626', rim: '#FCA5A5', isTrap: true },
    { id: 'mul5', label: '×5', op: 'mul', value: 5, color: '#8B5CF6', rim: '#DDD6FE', isTrap: false },
    { id: 'add150', label: '+150', op: 'add', value: 150, color: '#0EA5E9', rim: '#BAE6FD', isTrap: false },
    { id: 'sub100', label: '-100 坑!', op: 'sub', value: 100, color: '#991B1B', rim: '#FCA5A5', isTrap: true },
    { id: 'mul3', label: '×3', op: 'mul', value: 3, color: '#10B981', rim: '#A7F3D0', isTrap: false },
    { id: 'mul2', label: '×2', op: 'mul', value: 2, color: '#14B8A6', rim: '#99F6E4', isTrap: false },
];

const SAVE_KEY = 'wc_slice_master_pro_v2';

export class SliceMasterModel {
    public coins = 0;
    public stageIdx = 0;
    public bestCombo = 0;
    public totalSliced = 0;
    public ownedBlades: string[] = ['cyan_katana'];
    public equippedBladeId = 'cyan_katana';
    public trialBladeId: string | null = null;
    public mysteryProgress = 0;
    public muted = false;

    // Run-level state
    public stageScore = 0;
    public stageSlicedCount = 0;
    public bonusCoinsEarned = 0;
    public combo = 0;
    public comboTimer = 0;
    public feverGauge = 0;
    public feverTimer = 0;

    public get activeBlade(): BladeDef {
        const id = this.trialBladeId ?? this.equippedBladeId;
        return BLADES.find((b) => b.id === id) ?? BLADES[0];
    }

    public get currentTheme(): StageTheme {
        return STAGE_THEMES[this.stageIdx % STAGE_THEMES.length];
    }

    public get isFever(): boolean {
        return this.feverTimer > 0;
    }

    public load(): void {
        try {
            const raw = this._readStorage(SAVE_KEY);
            if (!raw) return;
            const parsed = JSON.parse(raw) as Partial<SliceSaveData>;
            if (typeof parsed.coins === 'number' && Number.isFinite(parsed.coins)) this.coins = Math.max(0, Math.floor(parsed.coins));
            if (typeof parsed.stageIdx === 'number' && Number.isFinite(parsed.stageIdx)) this.stageIdx = Math.max(0, Math.floor(parsed.stageIdx));
            if (typeof parsed.bestCombo === 'number' && Number.isFinite(parsed.bestCombo)) this.bestCombo = Math.max(0, Math.floor(parsed.bestCombo));
            if (typeof parsed.totalSliced === 'number' && Number.isFinite(parsed.totalSliced)) this.totalSliced = Math.max(0, Math.floor(parsed.totalSliced));
            if (typeof parsed.mysteryProgress === 'number' && Number.isFinite(parsed.mysteryProgress)) {
                this.mysteryProgress = Math.max(0, Math.min(99, Math.floor(parsed.mysteryProgress)));
            }
            if (Array.isArray(parsed.ownedBlades)) {
                const valid = parsed.ownedBlades.filter((id): id is string => typeof id === 'string' && BLADES.some((b) => b.id === id));
                if (!valid.includes('cyan_katana')) valid.unshift('cyan_katana');
                this.ownedBlades = valid;
            }
            if (typeof parsed.equippedBladeId === 'string' && this.ownedBlades.includes(parsed.equippedBladeId)) {
                this.equippedBladeId = parsed.equippedBladeId;
            }
            if (typeof parsed.muted === 'boolean') this.muted = parsed.muted;
        } catch {
            // Keep defaults
        }
    }

    public save(): void {
        const payload: SliceSaveData = {
            coins: this.coins,
            stageIdx: this.stageIdx,
            bestCombo: this.bestCombo,
            totalSliced: this.totalSliced,
            ownedBlades: this.ownedBlades,
            equippedBladeId: this.equippedBladeId,
            mysteryProgress: this.mysteryProgress,
            muted: this.muted,
        };
        try {
            this._writeStorage(SAVE_KEY, JSON.stringify(payload));
        } catch {
            // Ignore storage errors
        }
    }

    public resetStageProgress(): void {
        this.stageScore = 0;
        this.stageSlicedCount = 0;
        this.bonusCoinsEarned = 0;
        this.combo = 0;
        this.comboTimer = 0;
        this.feverGauge = 0;
        this.feverTimer = 0;
    }

    public recordSlice(kind: PropKind, inBonusRound = false): {
        points: number;
        directCoins: number;
        ignitedFever: boolean;
        convertedBomb: boolean;
    } {
        const convertedBomb = kind === 'bomb' && this.isFever;
        this.combo++;
        this.comboTimer = 2.2;
        this.stageSlicedCount++;
        this.totalSliced++;
        if (this.combo > this.bestCombo) this.bestCombo = this.combo;

        const base =
            kind === 'piggy' ? 220 :
            kind === 'golden' ? 160 :
            kind === 'cake' ? 115 :
            kind === 'soap' ? 105 :
            kind === 'donut' ? 95 :
            kind === 'sushi' ? 90 :
            kind === 'dragonfruit' ? 85 :
            kind === 'pineapple' ? 75 :
            kind === 'bomb' ? 140 : 65;

        const comboBonus = Math.min(200, (this.combo - 1) * 18);
        const feverMult = this.isFever ? 2 : 1;
        const points = Math.round((base + comboBonus) * feverMult);
        this.stageScore += points;

        // Piggy banks drop direct spendable coins on slice!
        let directCoins = 0;
        if (kind === 'piggy') {
            directCoins = Math.round((inBonusRound ? 55 : 30) * this.activeBlade.coinMult);
            this.bonusCoinsEarned += directCoins;
            this.coins += directCoins;
        } else if (inBonusRound) {
            directCoins = Math.round(25 * this.activeBlade.coinMult);
            this.bonusCoinsEarned += directCoins;
            this.coins += directCoins;
        }

        let ignitedFever = false;
        if (!this.isFever && !inBonusRound) {
            const charge = kind === 'golden' || kind === 'piggy' ? 32 : kind === 'soap' || kind === 'cake' ? 22 : 16;
            this.feverGauge = Math.min(100, this.feverGauge + charge);
            if (this.feverGauge >= 100) {
                this.feverGauge = 0;
                this.feverTimer = 6.0 + this.activeBlade.feverBonus;
                ignitedFever = true;
            }
        }
        return { points, directCoins, ignitedFever, convertedBomb };
    }

    public tickTimers(dt: number): void {
        if (this.comboTimer > 0) {
            this.comboTimer = Math.max(0, this.comboTimer - dt);
            if (this.comboTimer <= 0) this.combo = 0;
        }
        if (this.feverTimer > 0) {
            this.feverTimer = Math.max(0, this.feverTimer - dt);
        }
    }

    /** Evaluates original Slice Master finish wall slot (`×10`, `+150`, `÷2`, `-100`, `BONUS`) + optional +3x cursor. */
    public settleFinishSlot(slot: FinishSlotDef, hitSweetSpot: boolean): {
        finalScore: number;
        payoutCoins: number;
        unlockedBlade: BladeDef | null;
        mysteryBonusCoins: number;
    } {
        const raw = Math.max(60, this.stageScore);
        let finalScore = raw;
        if (slot.op === 'mul') {
            finalScore = Math.round(raw * (slot.value + (hitSweetSpot ? 3 : 0)));
        } else if (slot.op === 'add') {
            finalScore = raw + slot.value * (hitSweetSpot ? 3 : 1);
        } else if (slot.op === 'div') {
            finalScore = Math.max(20, Math.round(raw / slot.value));
        } else if (slot.op === 'sub') {
            finalScore = Math.max(20, raw - slot.value);
        } else {
            // BONUS round already multiplied + direct piggy coins!
            finalScore = Math.round(raw * (hitSweetSpot ? 6 : 4));
        }

        const payoutCoins = Math.max(10, Math.round(finalScore * this.activeBlade.coinMult * 0.22));
        this.coins += payoutCoins;
        this.trialBladeId = null;

        // Progressive +25% Mystery Blade Box per cleared stage!
        let unlockedBlade: BladeDef | null = null;
        let mysteryBonusCoins = 0;
        this.mysteryProgress += 25;
        if (this.mysteryProgress >= 100) {
            this.mysteryProgress = 0;
            const locked = BLADES.filter((b) => !this.ownedBlades.includes(b.id));
            if (locked.length > 0) {
                unlockedBlade = locked[0];
                this.ownedBlades.push(unlockedBlade.id);
                this.equippedBladeId = unlockedBlade.id;
            } else {
                mysteryBonusCoins = 600;
                this.coins += mysteryBonusCoins;
            }
        }

        this.save();
        return { finalScore, payoutCoins, unlockedBlade, mysteryBonusCoins };
    }

    public advanceStage(): void {
        this.stageIdx++;
        this.save();
    }

    public buyOrEquipBlade(id: string): 'equipped' | 'bought' | 'insufficient' {
        const def = BLADES.find((b) => b.id === id);
        if (!def) return 'insufficient';
        if (this.ownedBlades.includes(id)) {
            this.equippedBladeId = id;
            this.trialBladeId = null;
            this.save();
            return 'equipped';
        }
        if (this.coins < def.price) return 'insufficient';
        this.coins -= def.price;
        this.ownedBlades.push(id);
        this.equippedBladeId = id;
        this.trialBladeId = null;
        this.save();
        return 'bought';
    }

    public grantTrialBlade(id: string): boolean {
        if (!BLADES.some((b) => b.id === id)) return false;
        this.trialBladeId = id;
        return true;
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
