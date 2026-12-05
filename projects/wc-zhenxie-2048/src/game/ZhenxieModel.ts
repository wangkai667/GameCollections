/**
 * Pure TypeScript core model & deterministic 2048 × 《向僵尸开炮》 Guofeng Zhiguai engine
 * for 《镇邪 2048：道长开炮》 (wc-zhenxie-2048).
 * Zero engine runtime globals so Node tests can verify every mechanic deterministically.
 */

// ==================== Quantified Game-Feel & Performance Constants ====================

export const FIXED_DT = 1 / 60;
export const MAX_FRAME_DT = 0.05;
export const MAX_SUBSTEPS = 4;

export const MAX_SQUAD_SLOTS = 5;
export const MAX_TIER = 2048;

// Tiered Hitstop (seconds; converted from 60fps reference frames)
export const HITSTOP_LIGHT_SEC = 0.028;      // ~1.7 frames: crisp elite hit / small merge
export const HITSTOP_HEAVY_SEC = 0.072;      // ~4.3 frames: chain merge / gate flip / weakpoint break
export const HITSTOP_BOSS_KILL_SEC = 0.145;  // ~8.7 frames: Boss finish + zoom punch

// Input Buffering & Smooth Horizontal Acceleration
export const INPUT_BUFFER_SEC = 0.135;       // 135ms input buffer for split/merge/skill actions
export const MOVE_ACCEL = 11.5;              // Snappy lane acceleration (0 -> max ~85ms)
export const MOVE_DECEL = 16.0;              // Crisp braking/turnaround
export const SPLIT_LOCK_SEC = 2.6;           // Split twins stay wide for sweeping before auto-remerge

// Player-Favored Hitboxes & Last-Stand Guts Protection
export const PLAYER_HURTBOX_SCALE = 0.76;    // Smaller hurtbox for heroic near-misses
export const BULLET_HITBOX_SCALE = 1.24;     // Generous bullet & talisman hit radius
export const CORE_MAGNET_SCALE = 1.32;       // Generous 2048 core pickup magnet
export const GUTS_TRIGGER_MIN_RATIO = 0.15;  // Lethal hit while >15% HP saves at 1 HP once per stage
export const LOW_HP_DAMAGE_REDUCTION = 0.28; // Extra resilience under 22% Wall HP
export const LOW_HP_THRESHOLD = 0.22;
export const GUTS_INVULN_SEC = 0.55;

// Subtle Dynamic Difficulty Adjustment (DDA)
export const DDA_MIN_MULT = 0.88;
export const DDA_MAX_MULT = 1.12;

// Pre-Allocated Pool Hard Caps (Mobile Steady-FPS Budget)
export const MAX_BULLETS = 220;
export const MAX_PARTICLES = 160;
export const MAX_FLOATS = 28;
export const MAX_LIGHTNING_ARCS = 18;
export const MAX_FIRE_POOLS = 10;

// Ascending Pentatonic Scale for Merge Chains (C major pentatonic semitone offsets)
export const PENTATONIC_SEMITONES: readonly number[] = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];

// ==================== 2048 Taoist Tier Visual & Combat Spec ====================

export interface TaoistTierSpec {
    tier: number;
    title: string;
    weaponName: string;
    robeColor: string;
    trimColor: string;
    glowColor: string;
    bulletColor: string;
    damage: number;
    fireInterval: number;
    bulletCount: number;
    spreadRad: number;
    pierce: number;
    aoeRadius: number;
    bulletSpeed: number;
    isBeam: boolean;
}

export const TAOIST_TIERS: readonly TaoistTierSpec[] = [
    {
        tier: 2,
        title: '青衣童子',
        weaponName: '桃木飞钉',
        robeColor: '#22B8CF',
        trimColor: '#CCFBF1',
        glowColor: '#67E8F9',
        bulletColor: '#67E8F9',
        damage: 14,
        fireInterval: 0.34,
        bulletCount: 1,
        spreadRad: 0,
        pierce: 0,
        aoeRadius: 0,
        bulletSpeed: 980,
        isBeam: false,
    },
    {
        tier: 4,
        title: '玄符弟子',
        weaponName: '双发青符',
        robeColor: '#3B82F6',
        trimColor: '#DBEAFE',
        glowColor: '#60A5FA',
        bulletColor: '#93C5FD',
        damage: 20,
        fireInterval: 0.31,
        bulletCount: 2,
        spreadRad: 0.08,
        pierce: 0,
        aoeRadius: 0,
        bulletSpeed: 1020,
        isBeam: false,
    },
    {
        tier: 8,
        title: '铜钱术士',
        weaponName: '三才铜钱阵',
        robeColor: '#10B981',
        trimColor: '#D1FAE5',
        glowColor: '#34D399',
        bulletColor: '#FDE047',
        damage: 29,
        fireInterval: 0.29,
        bulletCount: 3,
        spreadRad: 0.16,
        pierce: 0,
        aoeRadius: 0,
        bulletSpeed: 1060,
        isBeam: false,
    },
    {
        tier: 16,
        title: '茅山道长',
        weaponName: '朱砂连珠符',
        robeColor: '#EAB308',
        trimColor: '#FEF9C3',
        glowColor: '#FACC15',
        bulletColor: '#FB923C',
        damage: 46,
        fireInterval: 0.24,
        bulletCount: 3,
        spreadRad: 0.14,
        pierce: 1,
        aoeRadius: 0,
        bulletSpeed: 1140,
        isBeam: false,
    },
    {
        tier: 32,
        title: '赤火法师',
        weaponName: '八卦烈焰弹',
        robeColor: '#EF4444',
        trimColor: '#FEE2E2',
        glowColor: '#FB7185',
        bulletColor: '#F97316',
        damage: 78,
        fireInterval: 0.24,
        bulletCount: 2,
        spreadRad: 0.12,
        pierce: 1,
        aoeRadius: 56,
        bulletSpeed: 1180,
        isBeam: false,
    },
    {
        tier: 64,
        title: '五雷天师',
        weaponName: '贯穿天师雷',
        robeColor: '#9333EA',
        trimColor: '#F3E8FF',
        glowColor: '#C084FC',
        bulletColor: '#38BDF8',
        damage: 138,
        fireInterval: 0.22,
        bulletCount: 2,
        spreadRad: 0.1,
        pierce: 3,
        aoeRadius: 68,
        bulletSpeed: 1280,
        isBeam: true,
    },
    {
        tier: 128,
        title: '鎏金掌门',
        weaponName: '冰火双龙符',
        robeColor: '#F59E0B',
        trimColor: '#FEF3C7',
        glowColor: '#FDE047',
        bulletColor: '#FACC15',
        damage: 245,
        fireInterval: 0.2,
        bulletCount: 3,
        spreadRad: 0.16,
        pierce: 3,
        aoeRadius: 82,
        bulletSpeed: 1340,
        isBeam: true,
    },
    {
        tier: 256,
        title: '镇妖金身',
        weaponName: '金钟雷法炮',
        robeColor: '#FACC15',
        trimColor: '#FFFFFF',
        glowColor: '#FEF08A',
        bulletColor: '#22D3EE',
        damage: 450,
        fireInterval: 0.18,
        bulletCount: 4,
        spreadRad: 0.2,
        pierce: 4,
        aoeRadius: 96,
        bulletSpeed: 1420,
        isBeam: true,
    },
    {
        tier: 512,
        title: '紫微仙尊',
        weaponName: '九霄万符阵',
        robeColor: '#EC4899',
        trimColor: '#FDF2F8',
        glowColor: '#F472B6',
        bulletColor: '#FDE047',
        damage: 820,
        fireInterval: 0.16,
        bulletCount: 5,
        spreadRad: 0.24,
        pierce: 5,
        aoeRadius: 112,
        bulletSpeed: 1480,
        isBeam: true,
    },
    {
        tier: 1024,
        title: '太清道祖',
        weaponName: '太极诛邪束',
        robeColor: '#06B6D4',
        trimColor: '#ECFEFF',
        glowColor: '#67E8F9',
        bulletColor: '#A855F7',
        damage: 1480,
        fireInterval: 0.15,
        bulletCount: 5,
        spreadRad: 0.24,
        pierce: 6,
        aoeRadius: 126,
        bulletSpeed: 1520,
        isBeam: true,
    },
    {
        tier: 2048,
        title: '天师至尊',
        weaponName: '混沌五雷灭世',
        robeColor: '#FDE047',
        trimColor: '#FFFFFF',
        glowColor: '#FF6B6B',
        bulletColor: '#FFFBEB',
        damage: 2800,
        fireInterval: 0.14,
        bulletCount: 6,
        spreadRad: 0.28,
        pierce: 8,
        aoeRadius: 145,
        bulletSpeed: 1600,
        isBeam: true,
    },
];

export function getTierSpec(tier: number): TaoistTierSpec {
    for (let i = TAOIST_TIERS.length - 1; i >= 0; i--) {
        if (tier >= TAOIST_TIERS[i].tier) return TAOIST_TIERS[i];
    }
    return TAOIST_TIERS[0];
}

export function normalizePowerOfTwo(v: number): number {
    let p = 2;
    while (p < MAX_TIER && p * 2 <= v) {
        p *= 2;
    }
    return Math.min(MAX_TIER, Math.max(2, p));
}

// ==================== 2048 Live 5-Slot Squad Engine ====================

export interface SquadUnit {
    id: number;
    tier: number;
    fireCooldown: number;
    squash: number;        // Q-bounce animation scalar (1 = normal)
    splitLock: number;     // >0 while manually split to prevent instant snap-back
    fromManualSplit: boolean;
    xOffset: number;       // Smooth visual offset within formation
}

export interface MergeStep {
    fromTier: number;
    toTier: number;
    grantsSkillProc: boolean;
}

export interface InsertCoreResult {
    accepted: boolean;
    blockedFull: boolean;
    merges: MergeStep[];
    chainCount: number;
    highestAfter: number;
    skillProcCount: number;
}

export class Squad2048Queue {
    public units: SquadUnit[] = [];
    private _nextId = 1;

    public reset(startTier: number): void {
        this.units = [];
        this._nextId = 1;
        this.units.push(this._makeUnit(normalizePowerOfTwo(startTier), false, 0));
    }

    private _makeUnit(tier: number, fromManualSplit: boolean, splitLock: number): SquadUnit {
        return {
            id: this._nextId++,
            tier: normalizePowerOfTwo(tier),
            fireCooldown: 0.05,
            squash: 1.32,
            splitLock,
            fromManualSplit,
            xOffset: 0,
        };
    }

    public getHighestTier(): number {
        let best = 2;
        for (let i = 0; i < this.units.length; i++) {
            if (this.units[i].tier > best) best = this.units[i].tier;
        }
        return best;
    }

    public getTotalPower(): number {
        let sum = 0;
        for (let i = 0; i < this.units.length; i++) sum += this.units[i].tier;
        return sum;
    }

    /** Predict how many domino merges picking up `value` would trigger right now! */
    public previewChainCount(value: number): number {
        const v = normalizePowerOfTwo(value);
        const counts = new Map<number, number>();
        for (let i = 0; i < this.units.length; i++) {
            const t = this.units[i].tier;
            counts.set(t, (counts.get(t) ?? 0) + 1);
        }
        let cur = v;
        let chains = 0;
        while (cur < MAX_TIER && (counts.get(cur) ?? 0) >= 1) {
            counts.set(cur, (counts.get(cur) ?? 1) - 1);
            cur *= 2;
            chains++;
        }
        return chains;
    }

    /**
     * Core 2048 Insert & Domino Chain Merge:
     * - If any unit matches `value`, merges `V + V -> 2V` and cascades until no matching pair remains!
     * - If no unit matches and `units.length < MAX_SQUAD_SLOTS`, joins formation for wider barrage!
     * - If 5 slots full and no match, returns `blockedFull: true` (true 2048 slot pressure!).
     */
    public insertOrMergeCore(rawValue: number, allowSkillProc = true): InsertCoreResult {
        const value = normalizePowerOfTwo(rawValue);
        const matchIdx = this.units.findIndex((u) => u.tier === value && u.tier < MAX_TIER);

        if (matchIdx < 0) {
            if (this.units.length >= MAX_SQUAD_SLOTS) {
                return {
                    accepted: false,
                    blockedFull: true,
                    merges: [],
                    chainCount: 0,
                    highestAfter: this.getHighestTier(),
                    skillProcCount: 0,
                };
            }
            this.units.push(this._makeUnit(value, false, 0));
            this._sortDescending();
            return {
                accepted: true,
                blockedFull: false,
                merges: [],
                chainCount: 0,
                highestAfter: this.getHighestTier(),
                skillProcCount: 0,
            };
        }

        const merges: MergeStep[] = [];
        let skillProcCount = 0;
        let current = this.units[matchIdx];
        current.tier = Math.min(MAX_TIER, current.tier * 2);
        current.squash = 1.48;
        current.splitLock = 0;
        current.fromManualSplit = false;

        merges.push({ fromTier: value, toTier: current.tier, grantsSkillProc: allowSkillProc });
        if (allowSkillProc) skillProcCount++;

        // Domino Cascade: keep collapsing any newly matching pairs!
        let cascading = true;
        while (cascading) {
            cascading = false;
            for (let i = 0; i < this.units.length; i++) {
                const u = this.units[i];
                if (u.id === current.id) continue;
                if (u.tier === current.tier && current.tier < MAX_TIER) {
                    const prevTier = current.tier;
                    const grant = allowSkillProc && !(u.fromManualSplit && current.fromManualSplit);
                    this.units.splice(i, 1);
                    current.tier = Math.min(MAX_TIER, prevTier * 2);
                    current.squash = 1.56;
                    current.splitLock = 0;
                    current.fromManualSplit = false;
                    merges.push({ fromTier: prevTier, toTier: current.tier, grantsSkillProc: grant });
                    if (grant) skillProcCount++;
                    cascading = true;
                    break;
                }
            }
        }

        this._sortDescending();
        return {
            accepted: true,
            blockedFull: false,
            merges,
            chainCount: merges.length,
            highestAfter: this.getHighestTier(),
            skillProcCount,
        };
    }

    /** Active Split (Jelly Run 2048 feel): split highest >= 4 unit into two half-tier twins for wide sweeping! */
    public splitHighest(): { split: boolean; newTier: number } {
        if (this.units.length >= MAX_SQUAD_SLOTS) return { split: false, newTier: 0 };
        let bestIdx = -1;
        let bestTier = 2;
        for (let i = 0; i < this.units.length; i++) {
            if (this.units[i].tier >= 4 && this.units[i].tier > bestTier) {
                bestTier = this.units[i].tier;
                bestIdx = i;
            }
        }
        if (bestIdx < 0) return { split: false, newTier: 0 };

        const half = Math.max(2, bestTier >> 1);
        const host = this.units[bestIdx];
        host.tier = half;
        host.squash = 0.72;
        host.splitLock = SPLIT_LOCK_SEC;
        host.fromManualSplit = true;

        const twin = this._makeUnit(half, true, SPLIT_LOCK_SEC);
        twin.squash = 0.72;
        this.units.splice(bestIdx + 1, 0, twin);
        return { split: true, newTier: half };
    }

    /** Manually snap any identical unlocked or split pairs together right now! */
    public mergeAllPairsNow(): MergeStep[] {
        const steps: MergeStep[] = [];
        let merged = true;
        while (merged) {
            merged = false;
            outer: for (let i = 0; i < this.units.length; i++) {
                for (let j = i + 1; j < this.units.length; j++) {
                    if (this.units[i].tier === this.units[j].tier && this.units[i].tier < MAX_TIER) {
                        const fromTier = this.units[i].tier;
                        const bothManual = this.units[i].fromManualSplit && this.units[j].fromManualSplit;
                        this.units[i].tier = Math.min(MAX_TIER, fromTier * 2);
                        this.units[i].squash = 1.44;
                        this.units[i].splitLock = 0;
                        this.units[i].fromManualSplit = false;
                        this.units.splice(j, 1);
                        steps.push({ fromTier, toTier: this.units[i].tier, grantsSkillProc: !bothManual });
                        merged = true;
                        break outer;
                    }
                }
            }
        }
        if (steps.length > 0) this._sortDescending();
        return steps;
    }

    /** Tick split locks and auto-merge expired split twins cleanly. */
    public tickLocks(dt: number): MergeStep[] {
        let readyToCollapse = false;
        for (let i = 0; i < this.units.length; i++) {
            const u = this.units[i];
            u.squash += (1 - u.squash) * Math.min(1, dt * 12);
            if (u.splitLock > 0) {
                u.splitLock = Math.max(0, u.splitLock - dt);
                if (u.splitLock === 0) readyToCollapse = true;
            }
        }
        if (!readyToCollapse) return [];

        const steps: MergeStep[] = [];
        let merged = true;
        while (merged) {
            merged = false;
            outer: for (let i = 0; i < this.units.length; i++) {
                if (this.units[i].splitLock > 0) continue;
                for (let j = i + 1; j < this.units.length; j++) {
                    if (this.units[j].splitLock > 0) continue;
                    if (this.units[i].tier === this.units[j].tier && this.units[i].tier < MAX_TIER) {
                        const fromTier = this.units[i].tier;
                        const bothManual = this.units[i].fromManualSplit && this.units[j].fromManualSplit;
                        this.units[i].tier = Math.min(MAX_TIER, fromTier * 2);
                        this.units[i].squash = 1.42;
                        this.units[i].fromManualSplit = false;
                        this.units.splice(j, 1);
                        steps.push({ fromTier, toTier: this.units[i].tier, grantsSkillProc: !bothManual });
                        merged = true;
                        break outer;
                    }
                }
            }
        }
        if (steps.length > 0) this._sortDescending();
        return steps;
    }

    /** Upgrade every unit in the squad by one power of two (Auspicious ×2 Gate). */
    public upgradeAllOneTier(): void {
        for (let i = 0; i < this.units.length; i++) {
            this.units[i].tier = Math.min(MAX_TIER, this.units[i].tier * 2);
            this.units[i].squash = 1.45;
            this.units[i].fromManualSplit = false;
            this.units[i].splitLock = 0;
        }
        this._sortDescending();
    }

    /** Downgrade highest unit by 1 tier on hazard/red-gate impact; returns dropped recoverable half-tier (0 if already 2). */
    public demoteHighestUnit(): { lostUnit: boolean; droppedCoreTier: number } {
        if (this.units.length === 0) return { lostUnit: true, droppedCoreTier: 0 };
        let bestIdx = 0;
        for (let i = 1; i < this.units.length; i++) {
            if (this.units[i].tier > this.units[bestIdx].tier) bestIdx = i;
        }
        const u = this.units[bestIdx];
        if (u.tier >= 4) {
            const half = u.tier >> 1;
            u.tier = half;
            u.squash = 0.7;
            u.splitLock = 1.2;
            u.fromManualSplit = false;
            this._sortDescending();
            return { lostUnit: false, droppedCoreTier: half };
        }
        if (this.units.length > 1) {
            this.units.splice(bestIdx, 1);
            return { lostUnit: false, droppedCoreTier: 2 };
        }
        return { lostUnit: true, droppedCoreTier: 0 };
    }

    public hasMergeablePair(): boolean {
        for (let i = 0; i < this.units.length; i++) {
            for (let j = i + 1; j < this.units.length; j++) {
                if (this.units[i].tier === this.units[j].tier && this.units[i].tier < MAX_TIER) {
                    return true;
                }
            }
        }
        return false;
    }

    private _sortDescending(): void {
        // Place highest tier at center visually by sorting descending then arranging outside-in in renderer
        this.units.sort((a, b) => b.tier - a.tier);
    }
}

// ==================== Dynamic Red-to-Blue Gate & Shootable Core Logic ====================

export type GateEffectKind = 'upgrade_all' | 'copy_top' | 'rapid_fire' | 'drop_core' | 'curse_halve' | 'curse_slow';

export interface DynamicGate {
    id: number;
    laneSide: 'left' | 'right';
    isRed: boolean;
    effect: GateEffectKind;
    label: string;
    subLabel: string;
    flipHp: number;
    flipMaxHp: number;
    coreBonusTier: number;
    flashTimer: number;
}

export function hitDynamicGate(gate: DynamicGate, damage: number, topSquadTier: number): boolean {
    if (!gate.isRed) return false;
    gate.flipHp = Math.max(0, gate.flipHp - damage);
    gate.flashTimer = 0.08;
    if (gate.flipHp <= 0) {
        gate.isRed = false;
        gate.effect = 'copy_top';
        gate.coreBonusTier = normalizePowerOfTwo(Math.max(4, topSquadTier));
        gate.label = `+${gate.coreBonusTier}`;
        gate.subLabel = '破煞翻吉·同阶连合';
        gate.flashTimer = 0.25;
        return true;
    }
    return false;
}

export interface ShootableCore {
    id: number;
    z: number;
    laneX: number;
    tier: number;
    charge: number;
    chargeNeeded: number;
    flashTimer: number;
    collected: boolean;
    fromDrop: boolean;
    bounceT: number;
}

export function hitShootableCore(core: ShootableCore, damage: number): boolean {
    if (core.collected || core.tier >= MAX_TIER) return false;
    core.charge += damage;
    core.flashTimer = 0.07;
    if (core.charge >= core.chargeNeeded) {
        core.charge = 0;
        core.tier = Math.min(MAX_TIER, core.tier * 2);
        core.chargeNeeded = Math.round(core.chargeNeeded * 1.48);
        core.flashTimer = 0.18;
        return true;
    }
    return false;
}

// ==================== 9 Transformative Daoist Roguelike Skills ====================

export type DaoSkillId =
    | 'five_thunder'
    | 'bagua_fire'
    | 'frost_talisman'
    | 'ten_thousand_talismans'
    | 'coin_ricochet'
    | 'golden_bell'
    | 'break_curse_eye'
    | 'magnet_merge'
    | 'fortress_spirit';

export type SkillRole = 'synergy' | 'transform' | 'sustain';

export interface DaoSkillDef {
    id: DaoSkillId;
    name: string;
    shortDesc: string;
    role: SkillRole;
    borderColor: string;
    bgColor: string;
    iconColor: string;
    maxLevel: number;
}

export const DAO_SKILLS: readonly DaoSkillDef[] = [
    {
        id: 'five_thunder',
        name: '五雷正法',
        shortDesc: '每次合体降3道连锁天雷',
        role: 'synergy',
        borderColor: '#FACC15',
        bgColor: '#2B200B',
        iconColor: '#FDE047',
        maxLevel: 4,
    },
    {
        id: 'bagua_fire',
        name: '八卦烈火',
        shortDesc: '主炮与合体引爆八卦火海',
        role: 'transform',
        borderColor: '#EF4444',
        bgColor: '#311014',
        iconColor: '#FB923C',
        maxLevel: 4,
    },
    {
        id: 'frost_talisman',
        name: '玄冰符阵',
        shortDesc: '命中分裂冰刺并减速45%',
        role: 'transform',
        borderColor: '#38BDF8',
        bgColor: '#0D2638',
        iconColor: '#67E8F9',
        maxLevel: 4,
    },
    {
        id: 'ten_thousand_talismans',
        name: '万符齐发',
        shortDesc: '全队道长+2道扇形符箓',
        role: 'transform',
        borderColor: '#A855F7',
        bgColor: '#241236',
        iconColor: '#E879F9',
        maxLevel: 4,
    },
    {
        id: 'coin_ricochet',
        name: '金钱穿刺',
        shortDesc: '弹道穿透+2且撞墙反弹',
        role: 'synergy',
        borderColor: '#F59E0B',
        bgColor: '#2C1D0B',
        iconColor: '#FCD34D',
        maxLevel: 4,
    },
    {
        id: 'golden_bell',
        name: '镇魔金钟',
        shortDesc: '召唤护体旋转金钟弹开尸潮',
        role: 'sustain',
        borderColor: '#FBBF24',
        bgColor: '#29210C',
        iconColor: '#FEF08A',
        maxLevel: 3,
    },
    {
        id: 'break_curse_eye',
        name: '破煞神眼',
        shortDesc: '红门翻蓝与控分核充能+80%',
        role: 'synergy',
        borderColor: '#2DD4BF',
        bgColor: '#0B2B29',
        iconColor: '#5EEAD4',
        maxLevel: 3,
    },
    {
        id: 'magnet_merge',
        name: '缩地成寸',
        shortDesc: '大范围吸核+合体暴击+45%',
        role: 'synergy',
        borderColor: '#F472B6',
        bgColor: '#301025',
        iconColor: '#F9A8D4',
        maxLevel: 3,
    },
    {
        id: 'fortress_spirit',
        name: '聚灵镇墙',
        shortDesc: '城墙上限+30%·合体回墙6%',
        role: 'sustain',
        borderColor: '#4ADE80',
        bgColor: '#0E2B1C',
        iconColor: '#86EFAC',
        maxLevel: 3,
    },
];

export function getSkillDef(id: DaoSkillId): DaoSkillDef {
    return DAO_SKILLS.find((s) => s.id === id) ?? DAO_SKILLS[0];
}

/**
 * Rule 3.4 balanced 3-choice draft:
 * 1 synergy/build-deepener + 1 mechanical transform + 1 sustain/clutch utility (no duplicate cards).
 */
export function draftThreeDaoSkills(
    levels: Partial<Record<DaoSkillId, number>>,
    rng: () => number = Math.random
): DaoSkillDef[] {
    const avail = DAO_SKILLS.filter((s) => (levels[s.id] ?? 0) < s.maxLevel);
    if (avail.length <= 3) return avail.slice();

    const pickFrom = (pool: DaoSkillDef[], chosen: Set<DaoSkillId>): DaoSkillDef | null => {
        const filtered = pool.filter((s) => !chosen.has(s.id));
        if (filtered.length === 0) return null;
        return filtered[Math.floor(rng() * filtered.length)];
    };

    const chosen = new Set<DaoSkillId>();
    const result: DaoSkillDef[] = [];

    // 1) Prefer deepening an already owned skill or picking a synergy skill
    const owned = avail.filter((s) => (levels[s.id] ?? 0) > 0);
    const synergyPool = owned.length > 0 && rng() < 0.65
        ? owned
        : avail.filter((s) => s.role === 'synergy');
    const c1 = pickFrom(synergyPool, chosen) ?? pickFrom(avail, chosen);
    if (c1) {
        chosen.add(c1.id);
        result.push(c1);
    }

    // 2) Mechanical transform card
    const c2 = pickFrom(avail.filter((s) => s.role === 'transform'), chosen) ?? pickFrom(avail, chosen);
    if (c2) {
        chosen.add(c2.id);
        result.push(c2);
    }

    // 3) Sustain / clutch card
    const c3 = pickFrom(avail.filter((s) => s.role === 'sustain'), chosen) ?? pickFrom(avail, chosen);
    if (c3) {
        chosen.add(c3.id);
        result.push(c3);
    }

    return result;
}

// ==================== Stage Configs & Single-Player 5-to-1 Bagua Gem Meta ====================

export interface StageConfig {
    stage: number;
    name: string;
    subtitle: string;
    bossName: string;
    trackLength: number;
    baseHpScale: number;
    bossHp: number;
    rewardIngots: number;
    skyTint: string;
    traitLabel: string;
}

const STAGE_CATALOG: readonly Omit<StageConfig, 'stage' | 'baseHpScale' | 'bossHp' | 'rewardIngots'>[] = [
    { name: '古镇初夜', subtitle: '青石灯笼街', bossName: '百年绿僵王', trackLength: 4200, skyTint: '#0F2537', traitLabel: '寻常行尸' },
    { name: '义庄阴风', subtitle: '纸钱飘摇道', bossName: '铁甲铜尸王', trackLength: 4500, skyTint: '#11223A', traitLabel: '重甲护身' },
    { name: '乱葬岗桥', subtitle: '红灯鬼雾桥', bossName: '红衣鬼新娘', trackLength: 4800, skyTint: '#1B1633', traitLabel: '疾行迅鬼' },
    { name: '荒村鬼市', subtitle: '灯火通明巷', bossName: '聚宝尸将', trackLength: 5100, skyTint: '#1D1A2B', traitLabel: '双倍掉核' },
    { name: '百年古刹', subtitle: '残碑镇妖殿', bossName: '千年紫袍尸王', trackLength: 5400, skyTint: '#151936', traitLabel: '尸王亲临' },
    { name: '幽冥阴司', subtitle: '黄泉石板路', bossName: '黑山老妖相', trackLength: 5700, skyTint: '#10142C', traitLabel: '煞门暴增' },
];

export function getStageConfig(stageNum: number): StageConfig {
    const idx = Math.max(0, (stageNum - 1) % STAGE_CATALOG.length);
    const loop = Math.floor(Math.max(0, stageNum - 1) / STAGE_CATALOG.length);
    const base = STAGE_CATALOG[idx];
    const scale = Math.pow(1.36, stageNum - 1);
    return {
        stage: stageNum,
        name: loop > 0 ? `${base.name}·劫${loop + 1}` : base.name,
        subtitle: base.subtitle,
        bossName: base.bossName,
        trackLength: base.trackLength + loop * 400,
        baseHpScale: scale,
        bossHp: Math.round(1150 * Math.pow(1.42, stageNum - 1)),
        rewardIngots: Math.round(140 + stageNum * 55),
        skyTint: base.skyTint,
        traitLabel: base.traitLabel,
    };
}

export type GemRarity = 'blue' | 'purple' | 'gold' | 'red';
export type GemAffixKind = 'start_tier' | 'gate_power' | 'merge_crit' | 'wall_hp' | 'fire_rate';

export interface BaguaGem {
    id: number;
    rarity: GemRarity;
    affix: GemAffixKind;
    equipped: boolean;
}

export const GEM_RARITY_ORDER: readonly GemRarity[] = ['blue', 'purple', 'gold', 'red'];

export const GEM_RARITY_META: Record<GemRarity, { name: string; color: string; mult: number }> = {
    blue: { name: '蓝品', color: '#38BDF8', mult: 1 },
    purple: { name: '紫品', color: '#C084FC', mult: 1.8 },
    gold: { name: '金品', color: '#FACC15', mult: 3.0 },
    red: { name: '红品仙符', color: '#FB7185', mult: 5.0 },
};

export function describeGem(gem: BaguaGem): string {
    const m = GEM_RARITY_META[gem.rarity].mult;
    switch (gem.affix) {
        case 'start_tier':
            return gem.rarity === 'red' ? '开局道长直冲 16 阶' : gem.rarity === 'gold' ? '开局道长直冲 8 阶' : '开局道长 4 阶起步';
        case 'gate_power':
            return `红门翻蓝速度 +${Math.round(18 * m)}%`;
        case 'merge_crit':
            return `2048 合体雷火伤 +${Math.round(16 * m)}%`;
        case 'wall_hp':
            return `镇妖城墙上限 +${Math.round(15 * m)}%`;
        case 'fire_rate':
            return `全队发符射速 +${Math.round(8 * m)}%`;
    }
}

export interface ZhenxieSaveData {
    stage: number;
    highestStage: number;
    ingots: number;
    highestTierEver: number;
    totalKills: number;
    totalMerges: number;
    startPowerLv: number;  // 0..3 -> start at 2/4/8/16
    fireRateLv: number;    // 0..8 -> +6% per lv
    wallLv: number;        // 0..8 -> +15% per lv
    gems: BaguaGem[];
    nextGemId: number;
    muted: boolean;
    recentFails: number;
    recentWins: number;
}

const SAVE_KEY = 'wc_zhenxie_2048_v1';

export class ZhenxieMetaModel {
    public data: ZhenxieSaveData = this._defaultSave();

    private _defaultSave(): ZhenxieSaveData {
        return {
            stage: 1,
            highestStage: 1,
            ingots: 160,
            highestTierEver: 2,
            totalKills: 0,
            totalMerges: 0,
            startPowerLv: 0,
            fireRateLv: 0,
            wallLv: 0,
            gems: [
                { id: 1, rarity: 'blue', affix: 'gate_power', equipped: true },
                { id: 2, rarity: 'blue', affix: 'merge_crit', equipped: true },
                { id: 3, rarity: 'purple', affix: 'fire_rate', equipped: true },
            ],
            nextGemId: 4,
            muted: false,
            recentFails: 0,
            recentWins: 0,
        };
    }

    public load(): void {
        try {
            const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(SAVE_KEY) : null;
            if (!raw) return;
            const parsed = JSON.parse(raw) as Partial<ZhenxieSaveData>;
            this.data = {
                ...this._defaultSave(),
                ...parsed,
                gems: Array.isArray(parsed.gems) && parsed.gems.length > 0 ? parsed.gems : this._defaultSave().gems,
            };
        } catch {
            // Keep default save on parse failure
        }
    }

    public save(): void {
        try {
            if (typeof localStorage !== 'undefined') {
                localStorage.setItem(SAVE_KEY, JSON.stringify(this.data));
            }
        } catch {
            // Ignore storage quota errors
        }
    }

    public getStartTier(): number {
        let tier = 2 << Math.min(3, this.data.startPowerLv);
        for (const g of this.data.gems) {
            if (g.equipped && g.affix === 'start_tier') {
                const bonus = g.rarity === 'red' ? 16 : g.rarity === 'gold' ? 8 : 4;
                if (bonus > tier) tier = bonus;
            }
        }
        return normalizePowerOfTwo(tier);
    }

    public getFireRateMultiplier(): number {
        let bonus = this.data.fireRateLv * 0.07;
        for (const g of this.data.gems) {
            if (g.equipped && g.affix === 'fire_rate') {
                bonus += 0.08 * GEM_RARITY_META[g.rarity].mult;
            }
        }
        return 1 + bonus;
    }

    public getWallHpMax(): number {
        let bonus = this.data.wallLv * 0.16;
        for (const g of this.data.gems) {
            if (g.equipped && g.affix === 'wall_hp') {
                bonus += 0.15 * GEM_RARITY_META[g.rarity].mult;
            }
        }
        return Math.round(1000 * (1 + bonus));
    }

    public getGatePowerBonus(): number {
        let bonus = 0;
        for (const g of this.data.gems) {
            if (g.equipped && g.affix === 'gate_power') {
                bonus += 0.18 * GEM_RARITY_META[g.rarity].mult;
            }
        }
        return 1 + bonus;
    }

    public getMergeCritBonus(): number {
        let bonus = 0;
        for (const g of this.data.gems) {
            if (g.equipped && g.affix === 'merge_crit') {
                bonus += 0.16 * GEM_RARITY_META[g.rarity].mult;
            }
        }
        return 1 + bonus;
    }

    public getDdaMultiplier(): number {
        const pressure = this.data.recentWins * 0.03 - this.data.recentFails * 0.05;
        return Math.max(DDA_MIN_MULT, Math.min(DDA_MAX_MULT, 1 + pressure));
    }

    public getUpgradeCost(kind: 'start' | 'fire' | 'wall'): number {
        if (kind === 'start') return 180 * Math.pow(2, this.data.startPowerLv);
        if (kind === 'fire') return 110 + this.data.fireRateLv * 95;
        return 100 + this.data.wallLv * 85;
    }

    public buyUpgrade(kind: 'start' | 'fire' | 'wall'): boolean {
        const cap = kind === 'start' ? 3 : 8;
        const cur = kind === 'start' ? this.data.startPowerLv : kind === 'fire' ? this.data.fireRateLv : this.data.wallLv;
        if (cur >= cap) return false;
        const cost = this.getUpgradeCost(kind);
        if (this.data.ingots < cost) return false;
        this.data.ingots -= cost;
        if (kind === 'start') this.data.startPowerLv++;
        else if (kind === 'fire') this.data.fireRateLv++;
        else this.data.wallLv++;
        this.save();
        return true;
    }

    public awardRandomGem(stageNum: number, rng: () => number = Math.random): BaguaGem {
        const affixes: readonly GemAffixKind[] = ['start_tier', 'gate_power', 'merge_crit', 'wall_hp', 'fire_rate'];
        const roll = rng();
        const rarity: GemRarity =
            roll < 0.05 + stageNum * 0.01 ? 'gold' : roll < 0.34 + stageNum * 0.03 ? 'purple' : 'blue';
        const gem: BaguaGem = {
            id: this.data.nextGemId++,
            rarity,
            affix: affixes[Math.floor(rng() * affixes.length)],
            equipped: this.data.gems.filter((g) => g.equipped).length < 5,
        };
        this.data.gems.push(gem);
        this.save();
        return gem;
    }

    /** 5-to-1 Bagua Gem Synthesis (《向僵尸开炮》 signature retention loop). */
    public synthesizeFiveToOne(rng: () => number = Math.random): { merged: number; created: BaguaGem[] } {
        const created: BaguaGem[] = [];
        const affixes: readonly GemAffixKind[] = ['start_tier', 'gate_power', 'merge_crit', 'wall_hp', 'fire_rate'];
        const tiers: readonly GemRarity[] = ['blue', 'purple', 'gold'];

        for (let t = 0; t < tiers.length; t++) {
            const rarity = tiers[t];
            const nextRarity = GEM_RARITY_ORDER[t + 1];
            // Prioritize unequipped first, then equipped if user has >=5 total of that rarity
            while (true) {
                const pool = this.data.gems.filter((g) => g.rarity === rarity);
                if (pool.length < 5) break;
                pool.sort((a, b) => Number(a.equipped) - Number(b.equipped));
                const toConsume = new Set(pool.slice(0, 5).map((g) => g.id));
                const hadEquipped = pool.slice(0, 5).some((g) => g.equipped);
                this.data.gems = this.data.gems.filter((g) => !toConsume.has(g.id));
                const upgraded: BaguaGem = {
                    id: this.data.nextGemId++,
                    rarity: nextRarity,
                    affix: affixes[Math.floor(rng() * affixes.length)],
                    equipped: hadEquipped || this.data.gems.filter((g) => g.equipped).length < 5,
                };
                this.data.gems.push(upgraded);
                created.push(upgraded);
            }
        }
        if (created.length > 0) this.save();
        return { merged: created.length, created };
    }

    public toggleEquipGem(id: number): boolean {
        const g = this.data.gems.find((x) => x.id === id);
        if (!g) return false;
        if (g.equipped) {
            g.equipped = false;
            this.save();
            return true;
        }
        const eqCount = this.data.gems.filter((x) => x.equipped).length;
        if (eqCount >= 5) {
            // Replace weakest equipped gem automatically
            const equipped = this.data.gems.filter((x) => x.equipped);
            equipped.sort((a, b) => GEM_RARITY_ORDER.indexOf(a.rarity) - GEM_RARITY_ORDER.indexOf(b.rarity));
            if (equipped.length > 0) equipped[0].equipped = false;
        }
        g.equipped = true;
        this.save();
        return true;
    }

    public recordTierDiscovery(tier: number): boolean {
        if (tier > this.data.highestTierEver) {
            this.data.highestTierEver = tier;
            this.data.ingots += Math.min(400, 30 + Math.round(Math.log2(tier) * 24));
            this.save();
            return true;
        }
        return false;
    }
}

// ==================== Last-Stand Guts Protection Helper ====================

export interface WallDamageResult {
    newHp: number;
    triggeredGuts: boolean;
    wallBroken: boolean;
}

export function applyWallDamageWithGuts(
    currentHp: number,
    maxHp: number,
    rawDamage: number,
    gutsAlreadyUsed: boolean
): WallDamageResult {
    const ratio = maxHp > 0 ? currentHp / maxHp : 0;
    const effectiveDmg = ratio <= LOW_HP_THRESHOLD ? rawDamage * (1 - LOW_HP_DAMAGE_REDUCTION) : rawDamage;
    const nextHp = currentHp - effectiveDmg;

    if (nextHp <= 0 && !gutsAlreadyUsed && ratio > GUTS_TRIGGER_MIN_RATIO) {
        return {
            newHp: 1,
            triggeredGuts: true,
            wallBroken: false,
        };
    }

    if (nextHp <= 0) {
        return {
            newHp: 0,
            triggeredGuts: false,
            wallBroken: true,
        };
    }

    return {
        newHp: nextHp,
        triggeredGuts: false,
        wallBroken: false,
    };
}

// ==================== Procedural Guofeng Dual-Layer WebAudio SFX ====================

export class ZhenxieAudio {
    public muted = false;
    private _ctx: AudioContext | null = null;
    private _masterGain: GainNode | null = null;
    private _filter: BiquadFilterNode | null = null;
    private _lastShotTime = 0;

    public unlock(): void {
        if (this.muted) return;
        const g = globalThis as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
        const Ctx = g.AudioContext ?? g.webkitAudioContext;
        if (!Ctx) return;
        if (!this._ctx) {
            this._ctx = new Ctx();
            this._filter = this._ctx.createBiquadFilter();
            this._filter.type = 'lowpass';
            this._filter.frequency.value = 18000;
            this._masterGain = this._ctx.createGain();
            this._masterGain.gain.value = 0.55;
            this._filter.connect(this._masterGain);
            this._masterGain.connect(this._ctx.destination);
        }
        if (this._ctx.state === 'suspended') {
            this._ctx.resume().catch(() => {});
        }
    }

    private _ready(): { ctx: AudioContext; out: AudioNode } | null {
        if (this.muted || !this._ctx || !this._filter) return null;
        return { ctx: this._ctx, out: this._filter };
    }

    /** Crisp paper-talisman / coin launch SFX with ±6% pitch jitter. */
    public playShot(tier: number): void {
        const audio = this._ready();
        if (!audio) return;
        const now = audio.ctx.currentTime;
        if (now - this._lastShotTime < 0.055) return;
        this._lastShotTime = now;

        const osc = audio.ctx.createOscillator();
        const gain = audio.ctx.createGain();
        const jitter = 0.94 + Math.random() * 0.12;
        const baseFreq = tier >= 64 ? 640 : tier >= 16 ? 520 : 420;
        osc.type = tier >= 64 ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(baseFreq * jitter, now);
        osc.frequency.exponentialRampToValueAtTime(160 * jitter, now + 0.055);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
        osc.connect(gain);
        gain.connect(audio.out);
        osc.start(now);
        osc.stop(now + 0.065);
    }

    /** Dual-layer impact SFX: Low-end Body (80-130Hz) + High-end Crack (2.4-4.5kHz). */
    public playHit(heavy = false): void {
        const audio = this._ready();
        if (!audio) return;
        const now = audio.ctx.currentTime;
        const jitter = 0.93 + Math.random() * 0.14;

        // Layer 1: Body thud
        const body = audio.ctx.createOscillator();
        const bodyG = audio.ctx.createGain();
        body.type = 'sine';
        body.frequency.setValueAtTime((heavy ? 128 : 98) * jitter, now);
        body.frequency.exponentialRampToValueAtTime(48, now + (heavy ? 0.11 : 0.065));
        bodyG.gain.setValueAtTime(heavy ? 0.24 : 0.11, now);
        bodyG.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.12 : 0.07));
        body.connect(bodyG);
        bodyG.connect(audio.out);
        body.start(now);
        body.stop(now + (heavy ? 0.13 : 0.075));

        // Layer 2: Crisp crack transient
        const crack = audio.ctx.createOscillator();
        const crackG = audio.ctx.createGain();
        crack.type = 'square';
        crack.frequency.setValueAtTime((heavy ? 3200 : 2500) * jitter, now);
        crack.frequency.exponentialRampToValueAtTime(880, now + 0.032);
        crackG.gain.setValueAtTime(heavy ? 0.08 : 0.04, now);
        crackG.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
        crack.connect(crackG);
        crackG.connect(audio.out);
        crack.start(now);
        crack.stop(now + 0.04);
    }

    /** Ascending Guofeng Pentatonic Merge Chime + Bronze Bell overtone on chain >= 2. */
    public playMerge(chainStep: number): void {
        const audio = this._ready();
        if (!audio) return;
        const now = audio.ctx.currentTime;
        const idx = Math.min(PENTATONIC_SEMITONES.length - 1, Math.max(0, chainStep));
        const semi = PENTATONIC_SEMITONES[idx];
        const freq = 392 * Math.pow(2, semi / 12); // G4 pentatonic base

        const osc = audio.ctx.createOscillator();
        const over = audio.ctx.createOscillator();
        const gain = audio.ctx.createGain();
        osc.type = 'triangle';
        over.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        over.frequency.setValueAtTime(freq * 1.5, now);

        gain.gain.setValueAtTime(0.22, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);

        osc.connect(gain);
        over.connect(gain);
        gain.connect(audio.out);
        osc.start(now);
        over.start(now);
        osc.stop(now + 0.28);
        over.stop(now + 0.28);
    }

    /** Five-Thunder Daoist Lightning Crack + Sidechain Ducking for punchy impact. */
    public playThunder(): void {
        const audio = this._ready();
        if (!audio) return;
        const now = audio.ctx.currentTime;
        this.duckBrief(0.12);

        const osc = audio.ctx.createOscillator();
        const g = audio.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(920, now);
        osc.frequency.exponentialRampToValueAtTime(62, now + 0.22);
        g.gain.setValueAtTime(0.26, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        osc.connect(g);
        g.connect(audio.out);
        osc.start(now);
        osc.stop(now + 0.25);
    }

    /** Crisp bronze temple bell (Guts protection / Gate flip / Victory). */
    public playTempleBell(): void {
        const audio = this._ready();
        if (!audio) return;
        const now = audio.ctx.currentTime;
        const freqs = [523.25, 783.99, 1046.5];
        for (const f of freqs) {
            const osc = audio.ctx.createOscillator();
            const g = audio.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(f, now);
            g.gain.setValueAtTime(0.14, now);
            g.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
            osc.connect(g);
            g.connect(audio.out);
            osc.start(now);
            osc.stop(now + 0.58);
        }
    }

    /** Muffle audio briefly via lowpass (550Hz -> 18000Hz) on wall hit for visceral tension. */
    public triggerDamageMuffle(): void {
        if (!this._ctx || !this._filter) return;
        const now = this._ctx.currentTime;
        this._filter.frequency.cancelScheduledValues(now);
        this._filter.frequency.setValueAtTime(520, now);
        this._filter.frequency.exponentialRampToValueAtTime(18000, now + 0.36);
    }

    /** Brief gain ducking before big thunder/boss finish. */
    public duckBrief(holdSec: number): void {
        if (!this._ctx || !this._masterGain) return;
        const now = this._ctx.currentTime;
        this._masterGain.gain.cancelScheduledValues(now);
        this._masterGain.gain.setValueAtTime(0.28, now);
        this._masterGain.gain.linearRampToValueAtTime(0.55, now + holdSec + 0.16);
    }

    /** Low-HP dual-beat heartbeat pulse (58-70Hz). */
    public playHeartbeat(): void {
        const audio = this._ready();
        if (!audio) return;
        const now = audio.ctx.currentTime;
        for (const off of [0, 0.18]) {
            const osc = audio.ctx.createOscillator();
            const g = audio.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(64, now + off);
            osc.frequency.exponentialRampToValueAtTime(42, now + off + 0.1);
            g.gain.setValueAtTime(0.16, now + off);
            g.gain.exponentialRampToValueAtTime(0.001, now + off + 0.12);
            osc.connect(g);
            g.connect(audio.out);
            osc.start(now + off);
            osc.stop(now + off + 0.13);
        }
    }
}
