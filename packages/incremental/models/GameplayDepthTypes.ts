import { StatModifiers } from './IncrementalTypes';

export interface ZoneDef {
    index: number; // 0..7
    name: string;
    subtitle: string;
    bgColor: string;
    accentTint: string;
    hpMult: number;
    rewardMult: number;
    specialRateBonus: number;
    unlockBossTier: number; // 0 = unlocked from start, 1 = clear Boss T1, etc.
}

export type MutationRarity = 'common' | 'rare' | 'mythic';

export interface RunMutationDef {
    id: string;
    name: string;
    desc: string;
    icon: string;
    color: string;
    rarity: MutationRarity;
    statBonus?: Partial<StatModifiers>;
    extraTimeSec?: number;
    cooldownMult?: number;
    killExplosion?: boolean;
    eliteDamageMult?: number;
}

export interface ChallengeModifierDef {
    id: string;
    name: string;
    icon: string;
    desc: string;
    hpMult: number;
    timePenaltySec: number;
    rewardMultBonus: number; // additive bonus e.g. +0.6 => x1.6
    eliteRateMult: number;
    color: string;
}

export interface ActiveSkillUiState {
    keyHint: string;
    name: string;
    icon: string;
    cooldown: number;
    maxCooldown: number;
    ready: boolean;
}

export interface BountyDef {
    id: string;
    title: string;
    target: number;
    metric: 'combo' | 'specials' | 'skills' | 'broken' | 'waves';
    rewardPrimary: number;
    rewardSecondary: number;
    rewardRare: number;
}

export interface BountyProgressState {
    bountyIndex: number;
    progress: number;
    completedCount: number;
}

export const STANDARD_CHALLENGE_MODIFIERS: readonly ChallengeModifierDef[] = [
    {
        id: 'mod_haste',
        name: '极速限域',
        icon: '⏱',
        desc: '单局时间 -5s，敌方血量 ×1.35，全收益 +60%',
        hpMult: 1.35,
        timePenaltySec: 5,
        rewardMultBonus: 0.6,
        eliteRateMult: 1.2,
        color: '#38BDF8',
    },
    {
        id: 'mod_elites',
        name: '精英狂潮',
        icon: '☠',
        desc: '游走精英刷新频率翻倍，血量 ×1.5，全收益 +80%',
        hpMult: 1.5,
        timePenaltySec: 0,
        rewardMultBonus: 0.8,
        eliteRateMult: 2.1,
        color: '#F43F5E',
    },
    {
        id: 'mod_fortress',
        name: '铁壁重阵',
        icon: '🛡',
        desc: '阵型血量 ×2.2，高难攻坚试炼，全收益 +110%',
        hpMult: 2.2,
        timePenaltySec: 0,
        rewardMultBonus: 1.1,
        eliteRateMult: 1.35,
        color: '#F59E0B',
    },
    {
        id: 'mod_void_rift',
        name: '虚空裂隙',
        icon: '✦',
        desc: '血量 ×3.4、时间 -4s、精英狂涌，全收益 +180%',
        hpMult: 3.4,
        timePenaltySec: 4,
        rewardMultBonus: 1.8,
        eliteRateMult: 2.4,
        color: '#C084FC',
    },
];

export const STANDARD_RUN_MUTATIONS: readonly RunMutationDef[] = [
    // ---- Common (6) ----
    {
        id: 'mut_frenzy',
        name: '极速狂潮',
        desc: '本局攻速 +55%，单位机动全面提速',
        icon: '⚡',
        color: '#38BDF8',
        rarity: 'common',
        statBonus: { attackRate: 1.5, autoSpeed: 1.4 },
    },
    {
        id: 'mut_crit_feast',
        name: '致命会心',
        desc: '本局暴击率 +35%，暴击倍率 +0.9',
        icon: '✸',
        color: '#F43F5E',
        rarity: 'common',
        statBonus: { critChance: 0.35, critMultiplier: 0.9 },
    },
    {
        id: 'mut_chrono_gift',
        name: '时空沙漏',
        desc: '立即恢复 +5.5 秒倒计时，且连击续时翻倍',
        icon: '⏱',
        color: '#22D3EE',
        rarity: 'common',
        extraTimeSec: 5.5,
        statBonus: { comboExtendSec: 0.14 },
    },
    {
        id: 'mut_giant_field',
        name: '领域扩张',
        desc: '本局光环/力场半径 +44，磁吸范围大幅暴涨',
        icon: '◎',
        color: '#10B981',
        rarity: 'common',
        statBonus: { auraRadius: 44, magnetRadius: 165 },
    },
    {
        id: 'mut_sharpen',
        name: '破甲锋芒',
        desc: '本局基础伤害 +48%，爆破范围 +32',
        icon: '⚔',
        color: '#FB7185',
        rarity: 'common',
        statBonus: { damageMult: 0.48, aoeRadius: 32 },
    },
    {
        id: 'mut_magnet_storm',
        name: '引力收割',
        desc: '磁吸半径 +240，全部资源收益 +45%',
        icon: '🧲',
        color: '#34D399',
        rarity: 'common',
        statBonus: { magnetRadius: 240, dropMultiplier: 0.45 },
    },

    // ---- Rare (7) ----
    {
        id: 'mut_chain_blast',
        name: '连环殉爆',
        desc: '击碎任意目标触发范围震爆，额外伤害 +38%',
        icon: '💥',
        color: '#F59E0B',
        rarity: 'rare',
        statBonus: { damageMult: 0.38, aoeRadius: 52 },
        killExplosion: true,
    },
    {
        id: 'mut_golden_greed',
        name: '黄金丰收',
        desc: '本局全部资源掉落倍率 +85%，稀有掉率 +14%',
        icon: '💎',
        color: '#EAB308',
        rarity: 'rare',
        statBonus: { dropMultiplier: 0.85, rareChance: 0.14 },
    },
    {
        id: 'mut_swarm_split',
        name: '多维分裂',
        desc: '本局额外 +4 单位 / +4 连锁弹跳，清屏爆炸',
        icon: '❖',
        color: '#A855F7',
        rarity: 'rare',
        statBonus: { autoCount: 4, chainCount: 4 },
    },
    {
        id: 'mut_fast_cd',
        name: '超频冷却',
        desc: '本局主动技能 Q/E 冷却缩减 45%，伤害 +32%',
        icon: '↻',
        color: '#6366F1',
        rarity: 'rare',
        statBonus: { damageMult: 0.32 },
        cooldownMult: 0.55,
    },
    {
        id: 'mut_hunter',
        name: '精英猎手',
        desc: '对游走精英与特殊节点伤害 ×2.4，稀有爆率飙升',
        icon: '🎯',
        color: '#EC4899',
        rarity: 'rare',
        statBonus: { rareChance: 0.16, damageMult: 0.28 },
        eliteDamageMult: 2.4,
    },
    {
        id: 'mut_overclock_core',
        name: '热能过载',
        desc: '攻速 +75%、暴击率 +25%，清波节奏极致加速',
        icon: '🔥',
        color: '#F97316',
        rarity: 'rare',
        statBonus: { attackRate: 2.0, critChance: 0.25 },
    },
    {
        id: 'mut_echo_nova',
        name: '共振回响',
        desc: '光环半径 +58，击杀连爆且全资源 +40%',
        icon: '◉',
        color: '#14B8A6',
        rarity: 'rare',
        statBonus: { auraRadius: 58, dropMultiplier: 0.4 },
        killExplosion: true,
    },

    // ---- Mythic (5) ----
    {
        id: 'mut_mythic_godslayer',
        name: '【神话】诛神锋刃',
        desc: '本局最终伤害 ×2.1、暴击倍率 +1.6，碾压一切护甲',
        icon: '👑',
        color: '#EF4444',
        rarity: 'mythic',
        statBonus: { damageMult: 1.1, critMultiplier: 1.6 },
    },
    {
        id: 'mut_mythic_legion',
        name: '【神话】万象星群',
        desc: '本局 +7 单位 / +6 连锁弹射且速度 +2.0，漫天弹幕',
        icon: '✧',
        color: '#C084FC',
        rarity: 'mythic',
        statBonus: { autoCount: 7, chainCount: 6, autoSpeed: 2.0 },
    },
    {
        id: 'mut_mythic_chrono',
        name: '【神话】永恒时停',
        desc: '立即 +9.0s 倒计时，Q/E 冷却缩减 55%，连击疯狂续时',
        icon: '⌛',
        color: '#06B6D4',
        rarity: 'mythic',
        extraTimeSec: 9.0,
        cooldownMult: 0.45,
        statBonus: { comboExtendSec: 0.22 },
    },
    {
        id: 'mut_mythic_midas',
        name: '【神话】点石成金',
        desc: '全资源倍率 +160%，稀有掉率 +24%，财富海啸',
        icon: '💰',
        color: '#FACC15',
        rarity: 'mythic',
        statBonus: { dropMultiplier: 1.6, rareChance: 0.24 },
    },
    {
        id: 'mut_mythic_apocalypse',
        name: '【神话】天灾殉爆',
        desc: '击杀触发超大连环震爆 + 精英伤害 ×3.0 + 伤害 +75%',
        icon: '☄',
        color: '#FB923C',
        rarity: 'mythic',
        killExplosion: true,
        eliteDamageMult: 3.0,
        statBonus: { damageMult: 0.75, aoeRadius: 92 },
    },
];

export const STANDARD_BOUNTIES: readonly BountyDef[] = [
    { id: 'b_combo15', title: '单局达成 COMBO x15', target: 15, metric: 'combo', rewardPrimary: 95, rewardSecondary: 30, rewardRare: 1 },
    { id: 'b_skills2', title: '单局释放 2 次主动技(Q/E)', target: 2, metric: 'skills', rewardPrimary: 130, rewardSecondary: 45, rewardRare: 1 },
    { id: 'b_spec3', title: '击碎 3 个特殊/游走节点', target: 3, metric: 'specials', rewardPrimary: 180, rewardSecondary: 60, rewardRare: 2 },
    { id: 'b_wave2', title: '单局清空 2 波以上阵型', target: 2, metric: 'waves', rewardPrimary: 280, rewardSecondary: 95, rewardRare: 2 },
    { id: 'b_combo40', title: '单局达成 COMBO x40', target: 40, metric: 'combo', rewardPrimary: 450, rewardSecondary: 160, rewardRare: 3 },
    { id: 'b_broken80', title: '单局击碎 80 个目标', target: 80, metric: 'broken', rewardPrimary: 820, rewardSecondary: 280, rewardRare: 4 },
    { id: 'b_spec8', title: '击碎 8 个特殊/游走节点', target: 8, metric: 'specials', rewardPrimary: 1400, rewardSecondary: 480, rewardRare: 5 },
    { id: 'b_combo80', title: '单局达成 COMBO x80', target: 80, metric: 'combo', rewardPrimary: 2600, rewardSecondary: 900, rewardRare: 6 },
    { id: 'b_wave5', title: '单局清空 5 波以上阵型', target: 5, metric: 'waves', rewardPrimary: 5200, rewardSecondary: 1800, rewardRare: 8 },
    { id: 'b_broken180', title: '单局击碎 180 个目标', target: 180, metric: 'broken', rewardPrimary: 9800, rewardSecondary: 3400, rewardRare: 10 },
];

export function rollThreeMutations(alreadyPicked: Set<string>, waveIndex = 1): RunMutationDef[] {
    const pool = STANDARD_RUN_MUTATIONS.filter((m) => !alreadyPicked.has(m.id));
    const source = pool.length >= 3 ? [...pool] : [...STANDARD_RUN_MUTATIONS];
    const picked: RunMutationDef[] = [];
    // Higher waveIndex boosts Mythic & Rare appearance weight
    const weightOf = (m: RunMutationDef): number => {
        if (m.rarity === 'mythic') return waveIndex >= 3 ? 2.4 : 0.9;
        if (m.rarity === 'rare') return 2.2;
        return waveIndex >= 3 ? 1.1 : 2.5;
    };
    while (picked.length < 3 && source.length > 0) {
        let totalW = 0;
        for (const m of source) totalW += weightOf(m);
        let r = Math.random() * totalW;
        let chosen = 0;
        for (let i = 0; i < source.length; i++) {
            r -= weightOf(source[i]);
            if (r <= 0) {
                chosen = i;
                break;
            }
        }
        picked.push(source.splice(chosen, 1)[0]);
    }
    return picked;
}
