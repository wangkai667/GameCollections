/**
 * Pure-TS Data Configs & Progression Models for Pachinko Rogue (Zero Laya runtime dependency).
 */

export type OrbKind = 'fire' | 'lightning' | 'frost' | 'venom';
export type PegKind = 'blue' | 'gold' | 'red' | 'bomb' | 'crystal';
export type EnemyIntentKind = 'attack' | 'heavy' | 'shield';

export interface OrbConfig {
    kind: OrbKind;
    name: string;
    shortLabel: string;
    color: string;
    baseDamage: number;
    desc: string;
}

export interface RelicConfig {
    id: string;
    name: string;
    icon: string;
    color: string;
    desc: string;
    apply: (mods: PachinkoRunMods) => void;
}

export interface PachinkoRunMods {
    flatDamageBonus: number;
    pegScoreMult: number;
    bombRadiusBonus: number;
    lightningChains: number;
    extraSplitBalls: number;
    critMult: number;
    goldPerHitBonus: number;
    startShieldPerWave: number;
    chestHealBonus: number;
    venomStacksPerHit: number;
}

export interface PachinkoSaveData {
    bestWave: number;
    totalKills: number;
    totalRuns: number;
}

export const ORB_CONFIGS: Record<OrbKind, OrbConfig> = {
    fire: {
        kind: 'fire',
        name: '烈焰爆裂弹',
        shortLabel: '🔥 烈焰',
        color: '#FB923C',
        baseDamage: 14,
        desc: '高额单体与溅射火伤，命中炸弹触发双倍爆破',
    },
    lightning: {
        kind: 'lightning',
        name: '雷电连锁弹',
        shortLabel: '⚡ 雷电',
        color: '#38BDF8',
        baseDamage: 12,
        desc: '每次弹射自动向周围钉子传导连锁闪电',
    },
    frost: {
        kind: 'frost',
        name: '寒霜分裂弹',
        shortLabel: '❄️ 分裂',
        color: '#67E8F9',
        baseDamage: 10,
        desc: '首次撞击水晶或暴击钉时分裂出双倍寒冰子球，并延缓敌人蓄力',
    },
    venom: {
        kind: 'venom',
        name: '剧毒穿透弹',
        shortLabel: '☠️ 穿透',
        color: '#4ADE80',
        baseDamage: 11,
        desc: '直线穿透普通钉子横扫全场，给 Boss 叠加持续剧毒',
    },
};

export const ORB_ORDER: OrbKind[] = ['fire', 'lightning', 'frost', 'venom'];

export const RELIC_POOL: RelicConfig[] = [
    {
        id: 'double_spark',
        name: '超导线圈',
        icon: '⚡',
        color: '#38BDF8',
        desc: '连锁闪电目标数 +2，所有伤害 +15%',
        apply: (m) => {
            m.lightningChains += 2;
            m.pegScoreMult *= 1.15;
        },
    },
    {
        id: 'blast_powder',
        name: '黑火药桶',
        icon: '💣',
        color: '#FB923C',
        desc: '炸弹引爆范围 +45px，基础充能 +12',
        apply: (m) => {
            m.bombRadiusBonus += 45;
            m.flatDamageBonus += 12;
        },
    },
    {
        id: 'prism_split',
        name: '棱镜折射',
        icon: '💎',
        color: '#67E8F9',
        desc: '每次发射/触发水晶额外分裂 +1 颗弹珠',
        apply: (m) => {
            m.extraSplitBalls += 1;
        },
    },
    {
        id: 'crimson_fang',
        name: '猩红尖牙',
        icon: '🩸',
        color: '#F87171',
        desc: '红色暴击钉倍率提升至 ×2.6',
        apply: (m) => {
            m.critMult += 0.6;
        },
    },
    {
        id: 'golden_magnet',
        name: '点金圣杯',
        icon: '🪙',
        color: '#FACC15',
        desc: '击中金钉额外获得 +2 金币，全局倍率 +20%',
        apply: (m) => {
            m.goldPerHitBonus += 2;
            m.pegScoreMult *= 1.2;
        },
    },
    {
        id: 'aegis_rune',
        name: '圣盾符文',
        icon: '🛡',
        color: '#60A5FA',
        desc: '每波开局自动获得 +25 护盾，落入宝箱额外回血 +12',
        apply: (m) => {
            m.startShieldPerWave += 25;
            m.chestHealBonus += 12;
        },
    },
    {
        id: 'venom_flask',
        name: '蚀骨毒瓶',
        icon: '☠️',
        color: '#4ADE80',
        desc: '任意弹珠命中敌人均额外附加 +6 层持续毒伤',
        apply: (m) => {
            m.venomStacksPerHit += 6;
        },
    },
    {
        id: 'arcane_lens',
        name: '奥术增幅镜',
        icon: '🔮',
        color: '#C084FC',
        desc: '所有钉子充能伤害提升 ×1.35',
        apply: (m) => {
            m.pegScoreMult *= 1.35;
        },
    },
    {
        id: 'dragon_heart',
        name: '赤龙之心',
        icon: '🔥',
        color: '#F97316',
        desc: '每发基础伤害 +24，暴击倍率 +0.35',
        apply: (m) => {
            m.flatDamageBonus += 24;
            m.critMult += 0.35;
        },
    },
];

export interface PegLayoutDef {
    x: number;
    y: number;
    r: number;
    kind: PegKind;
}

export class PachinkoModel {
    public mods: PachinkoRunMods = this._defaultMods();
    public ownedRelics: RelicConfig[] = [];
    public wave = 1;
    public gold = 28;
    public heroHp = 120;
    public heroMaxHp = 120;
    public heroShield = 0;
    public kills = 0;
    public selectedOrb: OrbKind = 'fire';
    public overchargeReady = true;
    public save: PachinkoSaveData = { bestWave: 1, totalKills: 0, totalRuns: 0 };

    private _defaultMods(): PachinkoRunMods {
        return {
            flatDamageBonus: 0,
            pegScoreMult: 1,
            bombRadiusBonus: 0,
            lightningChains: 2,
            extraSplitBalls: 0,
            critMult: 2.0,
            goldPerHitBonus: 0,
            startShieldPerWave: 0,
            chestHealBonus: 8,
            venomStacksPerHit: 0,
        };
    }

    public resetRun(): void {
        this.mods = this._defaultMods();
        this.ownedRelics = [];
        this.wave = 1;
        this.gold = 28;
        this.heroMaxHp = 120;
        this.heroHp = 120;
        this.heroShield = 0;
        this.kills = 0;
        this.selectedOrb = 'fire';
        this.overchargeReady = true;
        this.save.totalRuns += 1;
    }

    public loadSave(raw: string | null): void {
        if (!raw) return;
        try {
            const p = JSON.parse(raw) as Partial<PachinkoSaveData>;
            this.save = {
                bestWave: Math.max(1, Number(p.bestWave) || 1),
                totalKills: Math.max(0, Number(p.totalKills) || 0),
                totalRuns: Math.max(0, Number(p.totalRuns) || 0),
            };
        } catch {
            // ignore corrupted save
        }
    }

    public serializeSave(): string {
        return JSON.stringify(this.save);
    }

    public pickRelicChoices(count = 3): RelicConfig[] {
        const ownedIds = new Set(this.ownedRelics.map((r) => r.id));
        const pool = RELIC_POOL.filter((r) => !ownedIds.has(r.id));
        const source = pool.length >= count ? [...pool] : [...RELIC_POOL];
        const out: RelicConfig[] = [];
        while (out.length < count && source.length > 0) {
            const idx = Math.floor(Math.random() * source.length);
            out.push(source.splice(idx, 1)[0]);
        }
        return out;
    }

    public applyRelic(relic: RelicConfig): void {
        this.ownedRelics.push(relic);
        relic.apply(this.mods);
    }

    public computePegGain(kind: PegKind): { damage: number; gold: number; isCrit: boolean } {
        let base = 7;
        let gold = 0;
        let isCrit = false;
        if (kind === 'gold') {
            base = 15;
            gold = 1 + this.mods.goldPerHitBonus;
        } else if (kind === 'red') {
            base = Math.round(14 * this.mods.critMult);
            isCrit = true;
        } else if (kind === 'crystal') {
            base = 20;
            isCrit = true;
        } else if (kind === 'bomb') {
            base = 40;
            isCrit = true;
        }
        return {
            damage: Math.max(1, Math.round(base * this.mods.pegScoreMult)),
            gold,
            isCrit,
        };
    }

    public computeFinalShotDamage(accumulatedPegDmg: number, bucketMult: number, orb: OrbKind): number {
        const orbBase = ORB_CONFIGS[orb].baseDamage + this.mods.flatDamageBonus;
        return Math.max(18, Math.round((accumulatedPegDmg + orbBase) * bucketMult));
    }

    public applyHeroDamage(rawDmg: number): { shieldAbsorbed: number; hpLost: number; dead: boolean } {
        let dmg = Math.max(0, Math.round(rawDmg));
        const shieldAbsorbed = Math.min(this.heroShield, dmg);
        this.heroShield -= shieldAbsorbed;
        dmg -= shieldAbsorbed;
        const hpLost = Math.min(this.heroHp, dmg);
        this.heroHp -= hpLost;
        return { shieldAbsorbed, hpLost, dead: this.heroHp <= 0 };
    }

    public advanceWave(): void {
        this.wave += 1;
        this.gold += 14 + this.wave * 2;
        this.heroShield = Math.max(this.heroShield, this.mods.startShieldPerWave);
        this.overchargeReady = true;
        if (this.wave > this.save.bestWave) {
            this.save.bestWave = this.wave;
        }
    }

    /** Generates 3 distinct rotating pegboard formations while keeping Wave 1 100% identical to concept art! */
    public buildPegLayout(wave: number): PegLayoutDef[] {
        const pegs: PegLayoutDef[] = [];
        const variant = (wave - 1) % 3;

        if (variant === 0) {
            // Exact Concept Art 01_物理弹射肉鸽.jpg Symmetrical Double-Arch Formation
            const archCenters = [312, 968];
            for (let side = 0; side < 2; side++) {
                const cx = archCenters[side];
                const cy = 548;
                for (let i = 0; i < 11; i++) {
                    const a = Math.PI + (Math.PI * i) / 10;
                    pegs.push({ x: cx + Math.cos(a) * 168, y: cy + Math.sin(a) * 176, r: 12, kind: 'blue' });
                }
                for (let i = 0; i < 9; i++) {
                    const a = Math.PI + (Math.PI * i) / 8;
                    pegs.push({ x: cx + Math.cos(a) * 124, y: cy + Math.sin(a) * 130, r: 12, kind: 'gold' });
                }
                const bombXs = side === 0 ? [290, 338, 386] : [894, 942, 990];
                for (const bx of bombXs) pegs.push({ x: bx, y: 536, r: 16, kind: 'bomb' });
            }
            pegs.push({ x: 348, y: 454, r: 12, kind: 'red' });
            pegs.push({ x: 382, y: 478, r: 12, kind: 'red' });
            pegs.push({ x: 416, y: 504, r: 12, kind: 'red' });
            const cCols = [560, 600, 640, 680, 720];
            for (const cx of cCols) {
                pegs.push({ x: cx, y: 462, r: 12, kind: 'blue' });
                pegs.push({ x: cx, y: 502, r: 12, kind: 'gold' });
                pegs.push({ x: cx, y: 542, r: 12, kind: 'blue' });
            }
            pegs.push({ x: 600, y: 582, r: 12, kind: 'blue' });
            pegs.push({ x: 640, y: 582, r: 12, kind: 'blue' });
            pegs.push({ x: 680, y: 582, r: 12, kind: 'blue' });
        } else if (variant === 1) {
            // Twin Diamond Vault Formation
            const centers = [350, 930];
            for (const cx of centers) {
                for (let r = -2; r <= 2; r++) {
                    const span = 2 - Math.abs(r);
                    for (let c = -span; c <= span; c++) {
                        const kind: PegKind = r === 0 && c === 0 ? 'bomb' : Math.abs(c) === span ? 'gold' : 'blue';
                        pegs.push({ x: cx + c * 52, y: 472 + r * 42, r: kind === 'bomb' ? 16 : 12, kind });
                    }
                }
            }
            // Center chevron of red crit pegs & bombs
            for (let i = -2; i <= 2; i++) {
                pegs.push({ x: 640 + i * 48, y: 430 + Math.abs(i) * 34, r: 12, kind: i === 0 ? 'bomb' : 'red' });
                pegs.push({ x: 640 + i * 48, y: 515 + Math.abs(i) * 22, r: 12, kind: 'gold' });
            }
        } else {
            // Boss Crucible Concentric Rings Formation
            for (let i = 0; i < 16; i++) {
                const a = (Math.PI * 2 * i) / 16;
                pegs.push({ x: 640 + Math.cos(a) * 180, y: 486 + Math.sin(a) * 96, r: 12, kind: i % 4 === 0 ? 'red' : 'blue' });
            }
            for (let i = 0; i < 10; i++) {
                const a = (Math.PI * 2 * i) / 10;
                pegs.push({ x: 640 + Math.cos(a) * 104, y: 486 + Math.sin(a) * 56, r: 12, kind: i % 2 === 0 ? 'gold' : 'bomb' });
            }
            for (const sx of [210, 260, 310, 970, 1020, 1070]) {
                pegs.push({ x: sx, y: 425, r: 12, kind: 'blue' });
                pegs.push({ x: sx, y: 475, r: 12, kind: 'gold' });
                pegs.push({ x: sx, y: 525, r: 16, kind: sx === 260 || sx === 1020 ? 'bomb' : 'blue' });
            }
        }

        // Bottom row of glowing Cyan Diamond Crystals (always present!)
        const crystalXs = [154, 224, 314, 362, 434, 488, 792, 846, 916, 964, 1054, 1124];
        for (const cx of crystalXs) {
            pegs.push({ x: cx, y: 584, r: 14, kind: 'crystal' });
        }
        return pegs;
    }
}
