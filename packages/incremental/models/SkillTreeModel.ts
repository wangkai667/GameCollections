import {
    ComputedStats,
    CurrencyKey,
    ResourceBag,
    SkillNodeDef,
    SkillNodeVisualState,
    StatModifiers,
} from './IncrementalTypes';
import type { MetaProgressModel } from './MetaProgressModel';

export interface SkillTreeSnapshot {
    version: number;
    resources: ResourceBag;
    levels: Record<string, number>;
    runCount: number;
    bossTier: number;
    prestigeCount: number;
    totalEarnedPrimary: number;
    overdriveTrialReady: boolean;
}

export interface BaseStatDefaults {
    damage: number;
    auraRadius: number;
    attackRate: number;
    autoCount: number;
    autoSpeed: number;
    critChance: number;
    critMultiplier: number;
    magnetRadius: number;
    dropMultiplier: number;
    baseRunDuration: number;
    chainCount: number;
    aoeRadius: number;
    rareChance: number;
}

export class SkillTreeModel {
    public readonly nodes: readonly SkillNodeDef[];
    public readonly baseStats: BaseStatDefaults;
    private readonly _nodeMap = new Map<string, SkillNodeDef>();

    public resources: ResourceBag = {
        primary: 0,
        secondary: 0,
        rare: 0,
        prestigeCores: 0,
    };
    public levels: Record<string, number> = {};
    public runCount = 0;
    public bossTier = 1;
    public prestigeCount = 0;
    public totalEarnedPrimary = 0;
    public overdriveTrialReady = false;

    constructor(nodes: readonly SkillNodeDef[], baseStats: BaseStatDefaults) {
        this.nodes = nodes;
        this.baseStats = baseStats;
        for (const n of nodes) {
            this._nodeMap.set(n.id, n);
        }
        this._ensureCoreUnlocked();
    }

    private _ensureCoreUnlocked(): void {
        for (const n of this.nodes) {
            if (n.quadrant === 'core' && n.baseCost === 0 && (this.levels[n.id] ?? 0) === 0) {
                this.levels[n.id] = 1;
            }
        }
    }

    public getNode(id: string): SkillNodeDef | null {
        return this._nodeMap.get(id) ?? null;
    }

    public getLevel(id: string): number {
        return this.levels[id] ?? 0;
    }

    public isParentSatisfied(node: SkillNodeDef): boolean {
        if (node.permanent && this.prestigeCount === 0 && this.resources.prestigeCores === 0) {
            return false;
        }
        if (node.parents.length === 0) return true;
        for (const pid of node.parents) {
            if (this.getLevel(pid) > 0) return true;
        }
        return false;
    }

    public isParentVisible(node: SkillNodeDef): boolean {
        if (node.permanent) {
            return this.prestigeCount > 0 || this.resources.prestigeCores > 0 || this.canPrestige();
        }
        if (node.parents.length === 0) return true;
        for (const pid of node.parents) {
            const parent = this._nodeMap.get(pid);
            if (!parent) continue;
            if (this.getLevel(pid) > 0 || this.isParentSatisfied(parent)) {
                return true;
            }
        }
        return false;
    }

    public getCost(id: string): number {
        const node = this._nodeMap.get(id);
        if (!node) return Infinity;
        const lvl = this.getLevel(id);
        if (lvl >= node.maxLevel) return Infinity;
        return Math.max(1, Math.round(node.baseCost * Math.pow(node.costGrowth, lvl)));
    }

    public getCurrencyBalance(key: CurrencyKey): number {
        return this.resources[key];
    }

    public getVisualState(id: string): SkillNodeVisualState {
        const node = this._nodeMap.get(id);
        if (!node) return 'fog';
        const lvl = this.getLevel(id);
        if (lvl >= node.maxLevel) return 'maxed';
        if (!this.isParentSatisfied(node)) {
            return 'fog';
        }
        const cost = this.getCost(id);
        if (this.getCurrencyBalance(node.currency) >= cost) {
            return 'affordable';
        }
        if (lvl > 0) return 'unlocked';
        return 'locked_cost';
    }

    public canBuy(id: string): boolean {
        const node = this._nodeMap.get(id);
        if (!node) return false;
        const lvl = this.getLevel(id);
        if (lvl >= node.maxLevel) return false;
        if (!this.isParentSatisfied(node)) return false;
        const cost = this.getCost(id);
        return this.getCurrencyBalance(node.currency) >= cost;
    }

    public buy(id: string): boolean {
        const node = this._nodeMap.get(id);
        if (!node || !this.canBuy(id)) return false;
        const cost = this.getCost(id);
        this.resources[node.currency] -= cost;
        this.levels[id] = this.getLevel(id) + 1;
        return true;
    }

    /** Buy All affordable non-permanent nodes greedily (cheapest first) for late-game comfort */
    public buyAllAffordable(): SkillNodeDef[] {
        const bought: SkillNodeDef[] = [];
        for (let guard = 0; guard < 120; guard++) {
            const candidates = this.nodes
                .filter((n) => !n.permanent && this.canBuy(n.id))
                .sort((a, b) => this.getCost(a.id) - this.getCost(b.id));
            if (candidates.length === 0) break;
            const pick = candidates[0];
            if (this.buy(pick.id)) {
                bought.push(pick);
            } else {
                break;
            }
        }
        return bought;
    }

    public addRunRewards(primary: number, secondary: number, rare: number): void {
        const p = Math.max(0, Math.round(primary));
        const s = Math.max(0, Math.round(secondary));
        const r = Math.max(0, Math.round(rare));
        this.resources.primary += p;
        this.resources.secondary += s;
        this.resources.rare += r;
        this.totalEarnedPrimary += p;
    }

    public getUnlockedNodeCount(): number {
        let count = 0;
        for (const n of this.nodes) {
            if (this.getLevel(n.id) > 0) count++;
        }
        return count;
    }

    public getTotalUpgradeLevels(): number {
        let sum = 0;
        for (const n of this.nodes) {
            sum += this.getLevel(n.id);
        }
        return sum;
    }

    /** Four-stage active incremental progression curve from document.md Section 1 */
    public getStageLabel(): string {
        const upgrades = this.getTotalUpgradeLevels();
        if (this.bossTier >= 2 || this.prestigeCount > 0 || upgrades >= 34) {
            return `IV · 破核飞升 (Boss T${Math.min(5, this.bossTier)}/5)`;
        }
        if (upgrades >= 16 || this.runCount >= 11) {
            return 'III · 满屏爆发';
        }
        if (upgrades >= 5 || this.runCount >= 4) {
            return 'II · 自动协同';
        }
        return 'I · 克制起步';
    }

    public isBossReady(): boolean {
        return this.getTotalUpgradeLevels() >= 5 || this.runCount >= 3;
    }

    public computePrestigeGain(): number {
        const score = Math.log10(Math.max(10, this.totalEarnedPrimary)) * 1.4 + (this.bossTier - 1) * 3.2 + Math.sqrt(this.resources.rare) * 0.8;
        if (this.bossTier < 2 && this.totalEarnedPrimary < 6000) return 0;
        return Math.max(1, Math.floor(score));
    }

    public canPrestige(): boolean {
        return this.computePrestigeGain() > 0 && (this.bossTier >= 2 || this.totalEarnedPrimary >= 6000);
    }

    public ascend(): number {
        const gain = this.computePrestigeGain();
        if (gain <= 0) return 0;

        // Preserve permanent prestige nodes across ascensions!
        const preserved: Record<string, number> = {};
        for (const n of this.nodes) {
            if (n.permanent && (this.levels[n.id] ?? 0) > 0) {
                preserved[n.id] = this.levels[n.id];
            }
        }

        this.resources.prestigeCores += gain;
        this.resources.primary = 0;
        this.resources.secondary = 0;
        this.resources.rare = 0;
        this.levels = preserved;
        this.bossTier = 1;
        this.prestigeCount += 1;
        this.totalEarnedPrimary = 0;
        this.overdriveTrialReady = false;
        this._ensureCoreUnlocked();

        // Permanent starter-seed bonus if unlocked
        const seedLevel = this._getFlagLevel('prestige_seed');
        if (seedLevel > 0) {
            this.resources.primary = seedLevel * 85;
            this.resources.secondary = seedLevel * 25;
        }
        return gain;
    }

    private _getFlagLevel(flag: string): number {
        let sum = 0;
        for (const n of this.nodes) {
            if (n.specialFlag === flag) sum += this.getLevel(n.id);
        }
        return sum;
    }

    public computeStats(meta?: MetaProgressModel): ComputedStats {
        const prestigeMultiplier = 1 + this.resources.prestigeCores * 0.35;
        const achBonus = meta ? meta.achievementBonusMultiplier : 1;
        const stats: StatModifiers = {
            damage: this.baseStats.damage,
            damageMult: 1,
            auraRadius: this.baseStats.auraRadius,
            attackRate: this.baseStats.attackRate,
            autoCount: this.baseStats.autoCount,
            autoSpeed: this.baseStats.autoSpeed,
            critChance: this.baseStats.critChance,
            critMultiplier: this.baseStats.critMultiplier,
            magnetRadius: this.baseStats.magnetRadius,
            dropMultiplier: this.baseStats.dropMultiplier,
            runDurationBonus: 0,
            comboExtendSec: 0,
            chainCount: this.baseStats.chainCount,
            aoeRadius: this.baseStats.aoeRadius,
            rareChance: this.baseStats.rareChance,
            specialPower: 0,
        };
        const flags = new Set<string>();

        for (const node of this.nodes) {
            const lvl = this.getLevel(node.id);
            if (lvl <= 0) continue;
            if (node.specialFlag) {
                flags.add(node.specialFlag);
            }
            const p = node.perLevel;
            if (p.damage) stats.damage += p.damage * lvl;
            if (p.damageMult) stats.damageMult += p.damageMult * lvl;
            if (p.auraRadius) stats.auraRadius += p.auraRadius * lvl;
            if (p.attackRate) stats.attackRate += p.attackRate * lvl;
            if (p.autoCount) stats.autoCount += p.autoCount * lvl;
            if (p.autoSpeed) stats.autoSpeed += p.autoSpeed * lvl;
            if (p.critChance) stats.critChance += p.critChance * lvl;
            if (p.critMultiplier) stats.critMultiplier += p.critMultiplier * lvl;
            if (p.magnetRadius) stats.magnetRadius += p.magnetRadius * lvl;
            if (p.dropMultiplier) stats.dropMultiplier += p.dropMultiplier * lvl;
            if (p.runDurationBonus) stats.runDurationBonus += p.runDurationBonus * lvl;
            if (p.comboExtendSec) stats.comboExtendSec += p.comboExtendSec * lvl;
            if (p.chainCount) stats.chainCount += p.chainCount * lvl;
            if (p.aoeRadius) stats.aoeRadius += p.aoeRadius * lvl;
            if (p.rareChance) stats.rareChance += p.rareChance * lvl;
            if (p.specialPower) stats.specialPower += p.specialPower * lvl;
        }

        // Apply equipped Build Relic modifiers (if any)
        const relic = meta?.getEquippedRelic();
        if (relic) {
            const m = relic.modifiers;
            if (m.damage) stats.damage += m.damage;
            if (m.damageMult) stats.damageMult += m.damageMult;
            if (m.auraRadius) stats.auraRadius += m.auraRadius;
            if (m.attackRate) stats.attackRate += m.attackRate;
            if (m.autoCount) stats.autoCount += m.autoCount;
            if (m.autoSpeed) stats.autoSpeed += m.autoSpeed;
            if (m.critChance) stats.critChance += m.critChance;
            if (m.critMultiplier) stats.critMultiplier += m.critMultiplier;
            if (m.magnetRadius) stats.magnetRadius += m.magnetRadius;
            if (m.dropMultiplier) stats.dropMultiplier += m.dropMultiplier;
            if (m.runDurationBonus) stats.runDurationBonus += m.runDurationBonus;
            if (m.comboExtendSec) stats.comboExtendSec += m.comboExtendSec;
            if (m.chainCount) stats.chainCount += m.chainCount;
            if (m.aoeRadius) stats.aoeRadius += m.aoeRadius;
            if (m.rareChance) stats.rareChance += m.rareChance;
            if (m.specialPower) stats.specialPower += m.specialPower;
            if (relic.specialFlags) {
                for (const fl of relic.specialFlags) flags.add(fl);
            }
        }

        stats.damage = Math.max(1, stats.damage * Math.max(0.25, stats.damageMult) * prestigeMultiplier * achBonus);
        stats.dropMultiplier = Math.max(0.5, stats.dropMultiplier * (1 + this.resources.prestigeCores * 0.22) * achBonus);
        stats.autoCount = Math.max(1, stats.autoCount);
        stats.auraRadius = Math.max(36, stats.auraRadius);
        stats.critChance = Math.min(0.92, Math.max(0, stats.critChance));
        stats.rareChance = Math.min(0.72, Math.max(0, stats.rareChance));

        return {
            ...stats,
            prestigeMultiplier,
            flags,
        };
    }

    public toSnapshot(): SkillTreeSnapshot {
        return {
            version: 2,
            resources: { ...this.resources },
            levels: { ...this.levels },
            runCount: this.runCount,
            bossTier: this.bossTier,
            prestigeCount: this.prestigeCount,
            totalEarnedPrimary: this.totalEarnedPrimary,
            overdriveTrialReady: this.overdriveTrialReady,
        };
    }

    public loadSnapshot(snap: Partial<SkillTreeSnapshot> | null | undefined): void {
        if (!snap || typeof snap !== 'object') return;
        if (snap.resources) {
            this.resources = {
                primary: Number(snap.resources.primary) || 0,
                secondary: Number(snap.resources.secondary) || 0,
                rare: Number(snap.resources.rare) || 0,
                prestigeCores: Number(snap.resources.prestigeCores) || 0,
            };
        }
        if (snap.levels && typeof snap.levels === 'object') {
            this.levels = {};
            for (const [k, v] of Object.entries(snap.levels)) {
                const node = this._nodeMap.get(k);
                if (node) {
                    this.levels[k] = Math.max(0, Math.min(node.maxLevel, Math.floor(Number(v) || 0)));
                }
            }
        }
        this.runCount = Math.max(0, Math.floor(Number(snap.runCount) || 0));
        this.bossTier = Math.max(1, Math.floor(Number(snap.bossTier) || 1));
        this.prestigeCount = Math.max(0, Math.floor(Number(snap.prestigeCount) || 0));
        this.totalEarnedPrimary = Math.max(0, Number(snap.totalEarnedPrimary) || 0);
        this.overdriveTrialReady = Boolean(snap.overdriveTrialReady);
        this._ensureCoreUnlocked();
    }
}
