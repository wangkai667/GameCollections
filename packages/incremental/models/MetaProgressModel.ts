import { StatModifiers } from './IncrementalTypes';
import { STANDARD_CHALLENGE_MODIFIERS } from './GameplayDepthTypes';

export interface GameSettings {
    sfxEnabled: boolean;
    bgmEnabled: boolean;
    shakeEnabled: boolean;
    reducedFloatText: boolean;
}

export interface LifetimeStats {
    totalRuns: number;
    totalTargetsBroken: number;
    bestCombo: number;
    bestRunPrimary: number;
    highestBossCleared: number;
    totalPrestiges: number;
    totalUpgradesBought: number;
    bestEndlessWave?: number;
}

export interface RelicDef {
    id: string;
    name: string;
    tag: string;
    desc: string;
    icon: string;
    unlockHint: string;
    unlockCheck: (stats: LifetimeStats, totalUpgrades: number) => boolean;
    modifiers: Partial<StatModifiers>;
    specialFlags?: string[];
}

export interface AchievementDef {
    id: string;
    title: string;
    desc: string;
    icon: string;
    check: (stats: LifetimeStats, totalUpgrades: number) => boolean;
}

export interface MetaProgressSnapshot {
    settings: GameSettings;
    lifetime: LifetimeStats;
    unlockedAchievements: string[];
    equippedRelicId: string;
    selectedZoneIndex?: number;
    bountyIndex?: number;
    bountiesCompleted?: number;
    activeModifiers?: string[];
}

export const DEFAULT_SETTINGS: GameSettings = {
    sfxEnabled: true,
    bgmEnabled: true,
    shakeEnabled: true,
    reducedFloatText: false,
};

export function createStandardAchievements(gameLabel: string): AchievementDef[] {
    return [
        {
            id: 'ach_first_run',
            title: '初入战阵',
            desc: `完成第 1 局${gameLabel}收割`,
            icon: '★',
            check: (s) => s.totalRuns >= 1,
        },
        {
            id: 'ach_first_upgrade',
            title: '质变之始',
            desc: '在星图中点亮首个升级节点',
            icon: '✦',
            check: (_s, up) => up >= 2,
        },
        {
            id: 'ach_combo_25',
            title: '行云流水',
            desc: '单局达成 COMBO x25 连击',
            icon: '⚡',
            check: (s) => s.bestCombo >= 25,
        },
        {
            id: 'ach_combo_80',
            title: '狂潮席卷',
            desc: '单局达成 COMBO x80 超高连击',
            icon: '🔥',
            check: (s) => s.bestCombo >= 80,
        },
        {
            id: 'ach_shatter_200',
            title: '碎石百炼',
            desc: '累计击碎 200 个目标',
            icon: '❖',
            check: (s) => s.totalTargetsBroken >= 200,
        },
        {
            id: 'ach_shatter_1500',
            title: '清屏宗师',
            desc: '累计击碎 1,500 个目标',
            icon: '✸',
            check: (s) => s.totalTargetsBroken >= 1500,
        },
        {
            id: 'ach_run_1k',
            title: '满载而归',
            desc: '单局收获超过 1,000 主资源',
            icon: '◈',
            check: (s) => s.bestRunPrimary >= 1000,
        },
        {
            id: 'ach_run_25k',
            title: '指数爆发',
            desc: '单局收获超过 25,000 主资源',
            icon: '💎',
            check: (s) => s.bestRunPrimary >= 25000,
        },
        {
            id: 'ach_upgrades_30',
            title: '星图领主',
            desc: '累计点亮 30 级星图节点',
            icon: '◎',
            check: (_s, up) => up >= 30,
        },
        {
            id: 'ach_boss_1',
            title: '初破巨核',
            desc: '击败第 1 阶关底 Boss',
            icon: '⚔',
            check: (s) => s.highestBossCleared >= 1,
        },
        {
            id: 'ach_boss_3',
            title: '三阶征服者',
            desc: '击败第 3 阶关底 Boss',
            icon: '👑',
            check: (s) => s.highestBossCleared >= 3,
        },
        {
            id: 'ach_boss_5',
            title: '终焉破核',
            desc: '击败第 5 阶终极关底 Boss',
            icon: '☢',
            check: (s) => s.highestBossCleared >= 5,
        },
        {
            id: 'ach_prestige_1',
            title: '奇点飞升',
            desc: '完成首次转生飞升获得永久核心',
            icon: '☯',
            check: (s) => s.totalPrestiges >= 1,
        },
        {
            id: 'ach_shatter_10k',
            title: '万劫破灭',
            desc: '累计击碎 10,000 个阵型目标',
            icon: '☄',
            check: (s) => s.totalTargetsBroken >= 10000,
        },
        {
            id: 'ach_combo_150',
            title: '神域连斩',
            desc: '单局达成 COMBO x150 极限连击',
            icon: '✧',
            check: (s) => s.bestCombo >= 150,
        },
        {
            id: 'ach_run_500k',
            title: '星海暴富',
            desc: '单局收获超过 500,000 主资源',
            icon: '💰',
            check: (s) => s.bestRunPrimary >= 500000,
        },
        {
            id: 'ach_upgrades_80',
            title: '星穹主宰',
            desc: '累计点亮 80 级星图节点',
            icon: '★',
            check: (_s, up) => up >= 80,
        },
        {
            id: 'ach_boss_8',
            title: '八阶至尊',
            desc: '征服第 8 阶终焉神话 Boss',
            icon: '👑',
            check: (s) => s.highestBossCleared >= 8,
        },
        {
            id: 'ach_endless_6',
            title: '无尽远征',
            desc: '在无尽试炼模式中突破第 6 波',
            icon: '∞',
            check: (s) => (s.bestEndlessWave ?? 0) >= 6,
        },
        {
            id: 'ach_prestige_3',
            title: '三度涅槃',
            desc: '累计完成 3 次飞升转生',
            icon: '☀',
            check: (s) => s.totalPrestiges >= 3,
        },
    ];
}

/**
 * Pure TS meta-progression model (zero Laya dependency):
 * Tracks achievements (+3% permanent global bonus each), selectable build relics,
 * lifetime stats, and user settings.
 */
export class MetaProgressModel {
    public readonly achievements: readonly AchievementDef[];
    public readonly relics: readonly RelicDef[];

    public settings: GameSettings = { ...DEFAULT_SETTINGS };
    public lifetime: LifetimeStats = {
        totalRuns: 0,
        totalTargetsBroken: 0,
        bestCombo: 0,
        bestRunPrimary: 0,
        highestBossCleared: 0,
        totalPrestiges: 0,
        totalUpgradesBought: 0,
    };
    public readonly unlockedAchievements = new Set<string>();
    public equippedRelicId: string;
    public selectedZoneIndex = 0;
    public bountyIndex = 0;
    public bountiesCompleted = 0;
    public endlessMode = false;
    public readonly activeModifiers = new Set<string>();

    constructor(achievements: readonly AchievementDef[], relics: readonly RelicDef[]) {
        this.achievements = achievements;
        this.relics = relics;
        this.equippedRelicId = relics[0]?.id ?? 'balanced';
    }

    public toggleModifier(modId: string): boolean {
        if (!STANDARD_CHALLENGE_MODIFIERS.some((m) => m.id === modId)) return false;
        if (this.activeModifiers.has(modId)) {
            this.activeModifiers.delete(modId);
            return false;
        }
        this.activeModifiers.add(modId);
        return true;
    }

    public getActiveModifierEffect(): {
        hpMult: number;
        rewardMult: number;
        timePenaltySec: number;
        eliteRateMult: number;
        count: number;
    } {
        let hpMult = 1;
        let rewardBonus = 0;
        let timePenaltySec = 0;
        let eliteRateMult = 1;
        let count = 0;
        for (const m of STANDARD_CHALLENGE_MODIFIERS) {
            if (!this.activeModifiers.has(m.id)) continue;
            hpMult *= m.hpMult;
            rewardBonus += m.rewardMultBonus;
            timePenaltySec += m.timePenaltySec;
            eliteRateMult *= m.eliteRateMult;
            count++;
        }
        return {
            hpMult,
            rewardMult: 1 + rewardBonus,
            timePenaltySec: Math.min(10, timePenaltySec),
            eliteRateMult,
            count,
        };
    }

    public get achievementBonusMultiplier(): number {
        return (1 + this.unlockedAchievements.size * 0.03 + this.bountiesCompleted * 0.015) * this.codexMasteryMultiplier;
    }

    public getEquippedRelic(): RelicDef | null {
        for (const r of this.relics) {
            if (r.id === this.equippedRelicId) return r;
        }
        return this.relics[0] ?? null;
    }

    public isRelicUnlocked(relicId: string, totalUpgrades: number): boolean {
        const relic = this.relics.find((r) => r.id === relicId);
        if (!relic) return false;
        return relic.unlockCheck(this.lifetime, totalUpgrades);
    }

    public equipRelic(relicId: string, totalUpgrades: number): boolean {
        if (!this.isRelicUnlocked(relicId, totalUpgrades)) return false;
        this.equippedRelicId = relicId;
        return true;
    }

    public recordRun(
        earnedPrimary: number,
        targetsBroken: number,
        peakCombo: number,
        bossDefeatedTier: number,
        wavesCleared = 0
    ): void {
        this.lifetime.totalRuns += 1;
        this.lifetime.totalTargetsBroken += Math.max(0, Math.round(targetsBroken));
        if (peakCombo > this.lifetime.bestCombo) this.lifetime.bestCombo = peakCombo;
        if (earnedPrimary > this.lifetime.bestRunPrimary) {
            this.lifetime.bestRunPrimary = Math.round(earnedPrimary);
        }
        if (bossDefeatedTier > this.lifetime.highestBossCleared) {
            this.lifetime.highestBossCleared = bossDefeatedTier;
        }
        if (this.endlessMode && wavesCleared > (this.lifetime.bestEndlessWave ?? 0)) {
            this.lifetime.bestEndlessWave = wavesCleared;
        }
    }

    public get codexUnlockedCount(): number {
        const zonesUnlocked = Math.min(8, 1 + this.lifetime.highestBossCleared);
        const bossesCleared = Math.min(8, this.lifetime.highestBossCleared);
        const specialsSeen = this.lifetime.totalRuns > 0 ? 4 : 0;
        return zonesUnlocked + bossesCleared + specialsSeen;
    }

    public get codexMasteryMultiplier(): number {
        return 1 + this.codexUnlockedCount * 0.02;
    }

    public recordUpgradeBought(count = 1): void {
        this.lifetime.totalUpgradesBought += count;
    }

    public recordPrestige(): void {
        this.lifetime.totalPrestiges += 1;
    }

    /** Evaluates all achievements and returns any newly unlocked ones */
    public evaluateAchievements(totalUpgrades: number): AchievementDef[] {
        const newly: AchievementDef[] = [];
        for (const a of this.achievements) {
            if (this.unlockedAchievements.has(a.id)) continue;
            if (a.check(this.lifetime, totalUpgrades)) {
                this.unlockedAchievements.add(a.id);
                newly.push(a);
            }
        }
        return newly;
    }

    public toSnapshot(): MetaProgressSnapshot {
        return {
            settings: { ...this.settings },
            lifetime: { ...this.lifetime },
            unlockedAchievements: Array.from(this.unlockedAchievements),
            equippedRelicId: this.equippedRelicId,
            selectedZoneIndex: this.selectedZoneIndex,
            bountyIndex: this.bountyIndex,
            bountiesCompleted: this.bountiesCompleted,
            activeModifiers: Array.from(this.activeModifiers),
        };
    }

    public loadSnapshot(snap: Partial<MetaProgressSnapshot> | null | undefined): void {
        if (!snap || typeof snap !== 'object') return;
        if (snap.settings) {
            this.settings = {
                sfxEnabled: snap.settings.sfxEnabled !== false,
                bgmEnabled: snap.settings.bgmEnabled !== false,
                shakeEnabled: snap.settings.shakeEnabled !== false,
                reducedFloatText: Boolean(snap.settings.reducedFloatText),
            };
        }
        if (snap.lifetime) {
            this.lifetime = {
                totalRuns: Number(snap.lifetime.totalRuns) || 0,
                totalTargetsBroken: Number(snap.lifetime.totalTargetsBroken) || 0,
                bestCombo: Number(snap.lifetime.bestCombo) || 0,
                bestRunPrimary: Number(snap.lifetime.bestRunPrimary) || 0,
                highestBossCleared: Number(snap.lifetime.highestBossCleared) || 0,
                totalPrestiges: Number(snap.lifetime.totalPrestiges) || 0,
                totalUpgradesBought: Number(snap.lifetime.totalUpgradesBought) || 0,
            };
        }
        this.unlockedAchievements.clear();
        if (Array.isArray(snap.unlockedAchievements)) {
            for (const id of snap.unlockedAchievements) {
                if (typeof id === 'string') this.unlockedAchievements.add(id);
            }
        }
        if (typeof snap.equippedRelicId === 'string' && this.relics.some((r) => r.id === snap.equippedRelicId)) {
            this.equippedRelicId = snap.equippedRelicId;
        }
        this.selectedZoneIndex = Math.max(0, Math.min(7, Math.floor(Number(snap.selectedZoneIndex) || 0)));
        this.bountyIndex = Math.max(0, Math.floor(Number(snap.bountyIndex) || 0));
        this.bountiesCompleted = Math.max(0, Math.floor(Number(snap.bountiesCompleted) || 0));
        this.activeModifiers.clear();
        if (Array.isArray(snap.activeModifiers)) {
            for (const id of snap.activeModifiers) {
                if (typeof id === 'string' && STANDARD_CHALLENGE_MODIFIERS.some((m) => m.id === id)) {
                    this.activeModifiers.add(id);
                }
            }
        }
    }

    public resetProgress(): void {
        this.lifetime = {
            totalRuns: 0,
            totalTargetsBroken: 0,
            bestCombo: 0,
            bestRunPrimary: 0,
            highestBossCleared: 0,
            totalPrestiges: 0,
            totalUpgradesBought: 0,
        };
        this.unlockedAchievements.clear();
        this.equippedRelicId = this.relics[0]?.id ?? 'balanced';
        this.selectedZoneIndex = 0;
        this.bountyIndex = 0;
        this.bountiesCompleted = 0;
        this.activeModifiers.clear();
    }
}
