/**
 * 《星穹魔塔 / Arcane Spire: Idle Defense》
 * Pure TypeScript configuration tables, progression formulas & persistent profile schema.
 * Zero LayaAir runtime dependency -> runs identically in browser, TapTap Android/MiniGame & Node unit tests.
 */

export type MtUpgradeTab = 'attack' | 'defense' | 'utility';
export type MtRarity = 'common' | 'rare' | 'epic';
export type MtBoonArchetype = 'flame' | 'frost' | 'arcane' | 'economy';
export type MtSkinId = 'arcane_violet' | 'solar_archmage' | 'frost_oracle' | 'celestial_gold';

export type MtUpgradeId =
    // Attack (6)
    | 'damage'
    | 'atkSpeed'
    | 'critChance'
    | 'critFactor'
    | 'range'
    | 'multiBounce'
    // Defense (6)
    | 'maxHp'
    | 'regen'
    | 'defensePct'
    | 'thorns'
    | 'knockback'
    | 'lifesteal'
    // Utility (6)
    | 'goldKill'
    | 'goldWave'
    | 'interest'
    | 'soulBonus'
    | 'freeUpgrade'
    | 'waveSkip';

export type MtSkillId =
    // Attack Column
    | 'flame_ring'
    | 'sky_meteor'
    | 'arcane_orbs'
    | 'chain_nova'
    // Defense Column
    | 'frost_dome'
    | 'bastion_wall'
    | 'soul_siphon'
    | 'aegis_guts'
    // Utility Column
    | 'gold_fountain'
    | 'soul_pendant'
    | 'chrono_clock'
    | 'grimoire_mastery';

export type MtRuneId =
    | 'rune_damage'
    | 'rune_atkspd'
    | 'rune_crit'
    | 'rune_health'
    | 'rune_slow'
    | 'rune_souls'
    | 'rune_enemy_balance'
    | 'rune_cooldown'
    | 'rune_boss_hunter'
    | 'rune_chrono_skip';

export type MtLabId =
    | 'lab_compound'
    | 'lab_vault'
    | 'lab_bargain'
    | 'lab_efficiency'
    | 'lab_precision'
    | 'lab_ricochet';

export type MtBoonId =
    | 'boon_inferno_ring'
    | 'boon_meteor_cascade'
    | 'boon_pyro_execute'
    | 'boon_glacier_dome'
    | 'boon_shatter_chill'
    | 'boon_thorn_bastion'
    | 'boon_prism_split'
    | 'boon_orb_overclock'
    | 'boon_arcane_echo'
    | 'boon_golden_greed'
    | 'boon_soul_harvest'
    | 'boon_vital_surge';

export type MtAchievementId =
    | 'first_wave_5'
    | 'boss_slayer_1'
    | 'boss_slayer_10'
    | 'world_2_unlock'
    | 'world_3_unlock'
    | 'skill_tree_5'
    | 'rune_collector_5'
    | 'wave_25_survivor';

export interface MtWorldSpec {
    index: number;
    id: string;
    nameZh: string;
    nameEn: string;
    subtitleZh: string;
    unlockPrevWave: number;
    enemyHpScale: number;
    enemyDmgScale: number;
    rewardMult: number;
    checkerA: string;
    checkerB: string;
    propMain: string;
    propAccent: string;
    skyHex: string;
    fogHex: string;
    ambientHex: string;
    sunHex: string;
    accentHex: string;
}

export interface MtUpgradeSpec {
    id: MtUpgradeId;
    tab: MtUpgradeTab;
    nameZh: string;
    nameEn: string;
    descZh: string;
    baseCost: number;
    costGrowth: number;
    maxLevel: number;
}

export interface MtSkillSpec {
    id: MtSkillId;
    branch: MtUpgradeTab;
    row: 0 | 1 | 2 | 3;
    tierGate: number; // Required total skill points invested in this branch
    prereq: MtSkillId | null;
    nameZh: string;
    nameEn: string;
    descZh: string;
    baseSoulCost: number;
    costMult: number;
    maxLevel: number;
    accentHex: string;
}

export interface MtRuneSpec {
    id: MtRuneId;
    rarity: MtRarity;
    nameZh: string;
    nameEn: string;
    descZh: string;
    shortTagZh: string;
}

export interface MtLabSpec {
    id: MtLabId;
    nameZh: string;
    nameEn: string;
    descZh: string;
    baseSoulCost: number;
    costMult: number;
    baseDurationSec: number;
    durationMult: number;
    maxLevel: number;
}

export interface MtBoonSpec {
    id: MtBoonId;
    archetype: MtBoonArchetype;
    role: 'amplify' | 'twist' | 'safety';
    rarity: MtRarity;
    nameZh: string;
    descZh: string;
    maxStacks: number;
}

export interface MtSkinSpec {
    id: MtSkinId;
    nameZh: string;
    descZh: string;
    robeHex: string;
    trimHex: string;
    eyeHex: string;
    staffHex: string;
    unlockSouls: number;
    bonusLabelZh: string;
}

export interface MtAchievementSpec {
    id: MtAchievementId;
    nameZh: string;
    descZh: string;
    rewardGems: number;
}

export interface MtDailyQuestState {
    id: 'q_slay' | 'q_boss' | 'q_upgrade';
    titleZh: string;
    target: number;
    progress: number;
    rewardGems: number;
    rewardSouls: number;
    claimed: boolean;
}

export interface MtLabJob {
    labId: MtLabId;
    startedAtMs: number;
    durationSec: number;
}

export interface MtProfileData {
    souls: number;
    gems: number;
    totalBossKills: number;
    totalEnemiesSlain: number;
    totalRuns: number;
    selectedWorld: number;
    bestWaveByWorld: number[];
    skillLevels: Record<MtSkillId, number>;
    runeLevels: Record<MtRuneId, number>;
    runeCopies: Record<MtRuneId, number>;
    equippedRunes: MtRuneId[];
    unlockedRuneSlots: number;
    labLevels: Record<MtLabId, number>;
    labSlotsUnlocked: number;
    labQueue: MtLabJob[];
    unlockedSkins: MtSkinId[];
    equippedSkin: MtSkinId;
    achievements: MtAchievementId[];
    dailyQuestDay: string;
    dailyQuests: MtDailyQuestState[];
    dailySupplyDay: string;
    audioMuted: boolean;
    audioBgmVol: number;
    audioSfxVol: number;
    shakeEnabled: boolean;
    qualityPref: 'auto' | 'high' | 'medium' | 'low';
    onboardingDone: boolean;
    playerTag: string;
    lastActiveMs: number;
}

export const MT_PROFILE_KEY = 'sb_mage_tower_profile_v1';
export const MT_PROFILE_VERSION = 1;

// TapTap Fair Economy Constants (Zero IAP paywalls)
export const RUNE_PULL_1_COST = 45;
export const RUNE_PULL_5_COST = 200;
export const RUNE_SLOT_COSTS: readonly number[] = [0, 0, 0, 120, 250, 400]; // Slots 1..3 free, 4..6 unlockable with earned Gems
export const LAB_ASSISTANT_GEM_COST = 180;
export const RUNE_UPGRADE_REQ: readonly number[] = [0, 3, 5, 8, 12, 18, 25];

export const MT_WORLDS: readonly MtWorldSpec[] = [
    {
        index: 0,
        id: 'emerald_glade',
        nameZh: '翡翠林地',
        nameEn: 'Emerald Glade',
        subtitleZh: '世界 1 · 1.0× 灵魂与金币',
        unlockPrevWave: 0,
        enemyHpScale: 1.0,
        enemyDmgScale: 1.0,
        rewardMult: 1.0,
        checkerA: '#78BF49',
        checkerB: '#69B03C',
        propMain: '#3C8233',
        propAccent: '#86909C',
        skyHex: '#203E2E',
        fogHex: '#2B513D',
        ambientHex: '#6F8B78',
        sunHex: '#FFF6D8',
        accentHex: '#4ADE80',
    },
    {
        index: 1,
        id: 'sunlit_dunes',
        nameZh: '黄金沙峡',
        nameEn: 'Sunlit Dunes',
        subtitleZh: '世界 2 · 2.2× 灵魂与金币',
        unlockPrevWave: 8,
        enemyHpScale: 2.15,
        enemyDmgScale: 1.75,
        rewardMult: 2.2,
        checkerA: '#E8BD5B',
        checkerB: '#D8AB48',
        propMain: '#9C6D3F',
        propAccent: '#DFC799',
        skyHex: '#473018',
        fogHex: '#593C1E',
        ambientHex: '#9C7E5A',
        sunHex: '#FFE4A8',
        accentHex: '#F59E0B',
    },
    {
        index: 2,
        id: 'frost_tundra',
        nameZh: '凛冬冻土',
        nameEn: 'Frost Tundra',
        subtitleZh: '世界 3 · 4.5× 灵魂与金币',
        unlockPrevWave: 10,
        enemyHpScale: 4.5,
        enemyDmgScale: 3.1,
        rewardMult: 4.5,
        checkerA: '#B8DDF5',
        checkerB: '#9FCBE8',
        propMain: '#47769B',
        propAccent: '#5EEAD4',
        skyHex: '#152A40',
        fogHex: '#1E3C59',
        ambientHex: '#6E8EA8',
        sunHex: '#E0F2FE',
        accentHex: '#38BDF8',
    },
    {
        index: 3,
        id: 'obsidian_rift',
        nameZh: '星穹裂隙',
        nameEn: 'Obsidian Rift',
        subtitleZh: '世界 4 · 9.0× 灵魂与金币',
        unlockPrevWave: 12,
        enemyHpScale: 8.8,
        enemyDmgScale: 5.2,
        rewardMult: 9.0,
        checkerA: '#3C2B5C',
        checkerB: '#2E1F4A',
        propMain: '#6D28D9',
        propAccent: '#E879F9',
        skyHex: '#110A21',
        fogHex: '#1D1136',
        ambientHex: '#6C5696',
        sunHex: '#E9D5FF',
        accentHex: '#C084FC',
    },
];

export const MT_UPGRADES: readonly MtUpgradeSpec[] = [
    // Tab 1: Attack
    { id: 'damage', tab: 'attack', nameZh: '魔导伤害', nameEn: 'Damage', descZh: '基础法弹攻击力', baseCost: 8, costGrowth: 1.24, maxLevel: 99 },
    { id: 'atkSpeed', tab: 'attack', nameZh: '施法攻速', nameEn: 'Atk Speed', descZh: '每秒发射法弹次数', baseCost: 7, costGrowth: 1.27, maxLevel: 60 },
    { id: 'critChance', tab: 'attack', nameZh: '暴击几率', nameEn: 'Crit %', descZh: '触发高额暴击概率', baseCost: 10, costGrowth: 1.29, maxLevel: 45 },
    { id: 'critFactor', tab: 'attack', nameZh: '暴击倍率', nameEn: 'Crit Dmg', descZh: '暴击伤害乘数', baseCost: 12, costGrowth: 1.26, maxLevel: 50 },
    { id: 'range', tab: 'attack', nameZh: '结界射程', nameEn: 'Range', descZh: '扩大射程环与远距增伤', baseCost: 12, costGrowth: 1.32, maxLevel: 35 },
    { id: 'multiBounce', tab: 'attack', nameZh: '多重弹射', nameEn: 'Multi/Bounce', descZh: '齐射多目标与魔弹弹跳', baseCost: 18, costGrowth: 1.35, maxLevel: 40 },
    // Tab 2: Defense
    { id: 'maxHp', tab: 'defense', nameZh: '城堡生命', nameEn: 'Castle HP', descZh: '提高城塔最大生命上限', baseCost: 8, costGrowth: 1.24, maxLevel: 99 },
    { id: 'regen', tab: 'defense', nameZh: '魔力回血', nameEn: 'HP Regen', descZh: '每秒自动修复城塔生命', baseCost: 9, costGrowth: 1.26, maxLevel: 70 },
    { id: 'defensePct', tab: 'defense', nameZh: '魔导护甲', nameEn: 'Defense %', descZh: '百分比减伤（上限72%）', baseCost: 14, costGrowth: 1.34, maxLevel: 36 },
    { id: 'thorns', tab: 'defense', nameZh: '荆棘反伤', nameEn: 'Thorns %', descZh: '受击按敌方最大生命反伤', baseCost: 14, costGrowth: 1.32, maxLevel: 40 },
    { id: 'knockback', tab: 'defense', nameZh: '冲击击退', nameEn: 'Knockback', descZh: '普攻概率击退近身敌人', baseCost: 12, costGrowth: 1.30, maxLevel: 40 },
    { id: 'lifesteal', tab: 'defense', nameZh: '灵魂汲取', nameEn: 'Lifesteal', descZh: '造成伤害按比例回复城塔血量', baseCost: 16, costGrowth: 1.33, maxLevel: 35 },
    // Tab 3: Utility
    { id: 'goldKill', tab: 'utility', nameZh: '击杀赏金', nameEn: 'Gold/Kill', descZh: '提升每次击杀金币倍率', baseCost: 10, costGrowth: 1.28, maxLevel: 55 },
    { id: 'goldWave', tab: 'utility', nameZh: '波次俸禄', nameEn: 'Gold/Wave', descZh: '每波结束发放额外金币', baseCost: 12, costGrowth: 1.27, maxLevel: 55 },
    { id: 'interest', tab: 'utility', nameZh: '复利金库', nameEn: 'Interest %', descZh: '波次结束按持有金币生息', baseCost: 18, costGrowth: 1.36, maxLevel: 30 },
    { id: 'soulBonus', tab: 'utility', nameZh: '灵魂亲和', nameEn: 'Soul Mult', descZh: '提升局内灵魂紫液产出', baseCost: 16, costGrowth: 1.34, maxLevel: 40 },
    { id: 'freeUpgrade', tab: 'utility', nameZh: '免费进阶', nameEn: 'Free Upg %', descZh: '每波概率随机白嫖1级升级', baseCost: 20, costGrowth: 1.35, maxLevel: 35 },
    { id: 'waveSkip', tab: 'utility', nameZh: '时空跃迁', nameEn: 'Wave Skip', descZh: '波次连跳双倍奖励与冷却加速', baseCost: 24, costGrowth: 1.38, maxLevel: 25 },
];

export const MT_UPGRADE_MAP: Record<MtUpgradeId, MtUpgradeSpec> = Object.fromEntries(
    MT_UPGRADES.map((u) => [u.id, u])
) as Record<MtUpgradeId, MtUpgradeSpec>;

export const MT_SKILLS: readonly MtSkillSpec[] = [
    // Attack Column (Red)
    {
        id: 'flame_ring',
        branch: 'attack',
        row: 0,
        tierGate: 0,
        prereq: null,
        nameZh: '烈焰圣环',
        nameEn: 'Flame Ring',
        descZh: '每3.5秒释放环塔火波，灼烧近身敌群',
        baseSoulCost: 12,
        costMult: 1.55,
        maxLevel: 10,
        accentHex: '#FB7185',
    },
    {
        id: 'sky_meteor',
        branch: 'attack',
        row: 1,
        tierGate: 0,
        prereq: 'flame_ring',
        nameZh: '天穹陨光',
        nameEn: 'Sky Meteor',
        descZh: '自动召唤金色光柱轰击高血量目标与首领',
        baseSoulCost: 22,
        costMult: 1.6,
        maxLevel: 10,
        accentHex: '#F97316',
    },
    {
        id: 'arcane_orbs',
        branch: 'attack',
        row: 2,
        tierGate: 3,
        prereq: 'flame_ring',
        nameZh: '星穹法球',
        nameEn: 'Arcane Orbs',
        descZh: '召唤2~5颗旋转法球绕塔高速切割敌人',
        baseSoulCost: 36,
        costMult: 1.65,
        maxLevel: 8,
        accentHex: '#FACC15',
    },
    {
        id: 'chain_nova',
        branch: 'attack',
        row: 3,
        tierGate: 7,
        prereq: 'sky_meteor',
        nameZh: '雷链超载',
        nameEn: 'Chain Nova',
        descZh: '暴击触发连锁闪电并引爆15%残血敌人',
        baseSoulCost: 60,
        costMult: 1.72,
        maxLevel: 8,
        accentHex: '#F43F5E',
    },
    // Defense Column (Blue)
    {
        id: 'frost_dome',
        branch: 'defense',
        row: 0,
        tierGate: 0,
        prereq: null,
        nameZh: '凛冬护盾罩',
        nameEn: 'Frost Dome',
        descZh: '周期展开裂纹冰盾，击退并减速-35%敌军',
        baseSoulCost: 12,
        costMult: 1.55,
        maxLevel: 10,
        accentHex: '#38BDF8',
    },
    {
        id: 'bastion_wall',
        branch: 'defense',
        row: 1,
        tierGate: 0,
        prereq: 'frost_dome',
        nameZh: '磐石壁垒',
        nameEn: 'Bastion Wall',
        descZh: '永久提升开局生命上限、护甲与反伤倍率',
        baseSoulCost: 22,
        costMult: 1.6,
        maxLevel: 10,
        accentHex: '#60A5FA',
    },
    {
        id: 'soul_siphon',
        branch: 'defense',
        row: 2,
        tierGate: 3,
        prereq: 'frost_dome',
        nameZh: '绯红汲魂手',
        nameEn: 'Soul Siphon',
        descZh: '魔弹与法术命中按比例吸血并附带护盾再生',
        baseSoulCost: 36,
        costMult: 1.65,
        maxLevel: 8,
        accentHex: '#818CF8',
    },
    {
        id: 'aegis_guts',
        branch: 'defense',
        row: 3,
        tierGate: 7,
        prereq: 'bastion_wall',
        nameZh: '不屈圣盾',
        nameEn: 'Aegis Guts',
        descZh: '强化丝血保护：触发恢复35%血并击退',
        baseSoulCost: 60,
        costMult: 1.72,
        maxLevel: 6,
        accentHex: '#2DD4BF',
    },
    // Utility Column (Green)
    {
        id: 'gold_fountain',
        branch: 'utility',
        row: 0,
        tierGate: 0,
        prereq: null,
        nameZh: '黄金之泉',
        nameEn: 'Gold Fountain',
        descZh: '提升开局初始金币与全额金币产出倍率',
        baseSoulCost: 12,
        costMult: 1.55,
        maxLevel: 10,
        accentHex: '#4ADE80',
    },
    {
        id: 'soul_pendant',
        branch: 'utility',
        row: 1,
        tierGate: 0,
        prereq: 'gold_fountain',
        nameZh: '聚魂秘坠',
        nameEn: 'Soul Pendant',
        descZh: '永久提升敌人与首领掉落的灵魂紫液倍率',
        baseSoulCost: 24,
        costMult: 1.62,
        maxLevel: 10,
        accentHex: '#A78BFA',
    },
    {
        id: 'chrono_clock',
        branch: 'utility',
        row: 2,
        tierGate: 3,
        prereq: 'gold_fountain',
        nameZh: '星盘沙漏',
        nameEn: 'Chrono Clock',
        descZh: '解锁3×战斗倍速并降低所有自动/主动法术冷却',
        baseSoulCost: 36,
        costMult: 1.65,
        maxLevel: 8,
        accentHex: '#34D399',
    },
    {
        id: 'grimoire_mastery',
        branch: 'utility',
        row: 3,
        tierGate: 7,
        prereq: 'soul_pendant',
        nameZh: '魔典启迪',
        nameEn: 'Grimoire Mastery',
        descZh: '开局自带随机高阶祝福并提升三选一史诗概率',
        baseSoulCost: 60,
        costMult: 1.75,
        maxLevel: 6,
        accentHex: '#FBBF24',
    },
];

export const MT_SKILL_MAP: Record<MtSkillId, MtSkillSpec> = Object.fromEntries(
    MT_SKILLS.map((s) => [s.id, s])
) as Record<MtSkillId, MtSkillSpec>;

export const MT_RUNES: readonly MtRuneSpec[] = [
    { id: 'rune_damage', rarity: 'common', nameZh: '烈阳魔纹', nameEn: 'Damage', descZh: '全攻击伤害 +18%/级', shortTagZh: '攻+18%' },
    { id: 'rune_atkspd', rarity: 'common', nameZh: '疾风魔纹', nameEn: 'Atk Spd', descZh: '施法攻速 +12%/级', shortTagZh: '速+12%' },
    { id: 'rune_crit', rarity: 'common', nameZh: '鹰眼魔纹', nameEn: 'Crit', descZh: '暴击率 +5% / 暴伤 +0.25×/级', shortTagZh: '暴击' },
    { id: 'rune_health', rarity: 'common', nameZh: '生命魔纹', nameEn: 'Vitality', descZh: '城堡生命与回血 +22%/级', shortTagZh: '血+22%' },
    { id: 'rune_slow', rarity: 'common', nameZh: '寒霜魔纹', nameEn: 'Slow Aura', descZh: '射程内敌军移速 -(12+4×级)%', shortTagZh: '减速光环' },
    { id: 'rune_souls', rarity: 'rare', nameZh: '聚魂晶纹', nameEn: 'Soul Bonus', descZh: '灵魂紫液获取 +25%/级', shortTagZh: '魂+25%' },
    { id: 'rune_enemy_balance', rarity: 'rare', nameZh: '狂潮平衡', nameEn: 'Enemy Balance', descZh: '刷怪量 +35%，金币与灵魂 +(45+15×级)%', shortTagZh: '高危高产' },
    { id: 'rune_cooldown', rarity: 'rare', nameZh: '急涌秘纹', nameEn: 'Spell CD', descZh: '法术与主动大招冷却 -(9+4×级)%', shortTagZh: '冷却缩减' },
    { id: 'rune_boss_hunter', rarity: 'epic', nameZh: '弑君圣纹', nameEn: 'Boss Hunter', descZh: '首领伤害 +(32+15×级)%，首领多掉绿宝石', shortTagZh: '破首领' },
    { id: 'rune_chrono_skip', rarity: 'epic', nameZh: '时空跃纹', nameEn: 'Wave Skip', descZh: '波次跃迁率 +(8+4×级)%，连杀收益 +20%/级', shortTagZh: '跳波加速' },
];

export const MT_RUNE_MAP: Record<MtRuneId, MtRuneSpec> = Object.fromEntries(
    MT_RUNES.map((r) => [r.id, r])
) as Record<MtRuneId, MtRuneSpec>;

export const MT_LABS: readonly MtLabSpec[] = [
    { id: 'lab_compound', nameZh: '复利精算', nameEn: 'Compound Interest', descZh: '每波金币利息率永久 +1.5%/级', baseSoulCost: 25, costMult: 1.75, baseDurationSec: 45, durationMult: 1.55, maxLevel: 10 },
    { id: 'lab_vault', nameZh: '深渊金库', nameEn: 'Deep Vaults', descZh: '单波利息上限永久 +40%/级', baseSoulCost: 30, costMult: 1.72, baseDurationSec: 50, durationMult: 1.55, maxLevel: 10 },
    { id: 'lab_bargain', nameZh: '灵魂议价', nameEn: 'Soul Bargaining', descZh: '技能树灵魂消耗永久 -5%/级', baseSoulCost: 35, costMult: 1.80, baseDurationSec: 60, durationMult: 1.6, maxLevel: 7 },
    { id: 'lab_efficiency', nameZh: '炼金加速', nameEn: 'Lab Efficiency', descZh: '所有实验室研究速度 +15%/级', baseSoulCost: 28, costMult: 1.70, baseDurationSec: 40, durationMult: 1.5, maxLevel: 10 },
    { id: 'lab_precision', nameZh: '致命校准', nameEn: 'Lethal Precision', descZh: '暴击倍率 +0.25× 且远距增伤 +8%/级', baseSoulCost: 32, costMult: 1.75, baseDurationSec: 55, durationMult: 1.55, maxLevel: 10 },
    { id: 'lab_ricochet', nameZh: '弹射校准', nameEn: 'Ricochet Calibration', descZh: '多重/弹射率 +4% 且法球伤 +18%/级', baseSoulCost: 34, costMult: 1.76, baseDurationSec: 55, durationMult: 1.55, maxLevel: 10 },
];

export const MT_LAB_MAP: Record<MtLabId, MtLabSpec> = Object.fromEntries(
    MT_LABS.map((l) => [l.id, l])
) as Record<MtLabId, MtLabSpec>;

export const MT_BOONS: readonly MtBoonSpec[] = [
    // Flame
    { id: 'boon_inferno_ring', archetype: 'flame', role: 'amplify', rarity: 'rare', nameZh: '炽炎扩张', descZh: '烈焰圣环伤害 +75%，爆发半径扩大 25%', maxStacks: 3 },
    { id: 'boon_meteor_cascade', archetype: 'flame', role: 'twist', rarity: 'epic', nameZh: '天火连陨', descZh: '天穹陨光与[Q]大招额外召唤 +2 道落星光柱', maxStacks: 2 },
    { id: 'boon_pyro_execute', archetype: 'flame', role: 'twist', rarity: 'rare', nameZh: '余烬处决', descZh: '敌人血量低于 18% 时受到法术伤害直接引爆', maxStacks: 2 },
    // Frost
    { id: 'boon_glacier_dome', archetype: 'frost', role: 'safety', rarity: 'rare', nameZh: '极寒壁垒', descZh: '立即获得 40% 最大生命冰盾，[E]冰盾冷却 -22%', maxStacks: 3 },
    { id: 'boon_shatter_chill', archetype: 'frost', role: 'twist', rarity: 'epic', nameZh: '碎冰增伤', descZh: '被减速或冻结的敌人承受的暴击伤害 +45%', maxStacks: 2 },
    { id: 'boon_thorn_bastion', archetype: 'frost', role: 'safety', rarity: 'common', nameZh: '晶刺反震', descZh: '城堡护甲 +10%，荆棘反伤额外附带强力击退', maxStacks: 3 },
    // Arcane
    { id: 'boon_prism_split', archetype: 'arcane', role: 'amplify', rarity: 'rare', nameZh: '棱镜分裂', descZh: '法弹额外 +1 多重目标，弹射次数 +1', maxStacks: 3 },
    { id: 'boon_orb_overclock', archetype: 'arcane', role: 'twist', rarity: 'epic', nameZh: '超频法球', descZh: '立刻获得 +1 颗旋转星穹法球，转速提升 35%', maxStacks: 2 },
    { id: 'boon_arcane_echo', archetype: 'arcane', role: 'amplify', rarity: 'common', nameZh: '奥术回响', descZh: '施法攻速 +22%，全局法术冷却缩减 12%', maxStacks: 3 },
    // Economy / Survival
    { id: 'boon_golden_greed', archetype: 'economy', role: 'safety', rarity: 'common', nameZh: '炼金狂潮', descZh: '立刻获得 60 金币，本局击杀金币与利息 +35%', maxStacks: 3 },
    { id: 'boon_soul_harvest', archetype: 'economy', role: 'amplify', rarity: 'epic', nameZh: '灵魂虹吸', descZh: '本局所有灵魂紫液掉落 +50%，首领必掉双倍宝石', maxStacks: 2 },
    { id: 'boon_vital_surge', archetype: 'economy', role: 'safety', rarity: 'common', nameZh: '生命涌泉', descZh: '立刻回复 60% 城塔生命，本局最大生命 +25%', maxStacks: 3 },
];

export const MT_BOON_MAP: Record<MtBoonId, MtBoonSpec> = Object.fromEntries(
    MT_BOONS.map((b) => [b.id, b])
) as Record<MtBoonId, MtBoonSpec>;

export const MT_SKINS: readonly MtSkinSpec[] = [
    {
        id: 'arcane_violet',
        nameZh: '星穹学徒',
        descZh: '经典深紫星穹法袍与奥术秘杖',
        robeHex: '#6D28D9',
        trimHex: '#FACC15',
        eyeHex: '#FF4D6D',
        staffHex: '#E879F9',
        unlockSouls: 0,
        bonusLabelZh: '默认外观',
    },
    {
        id: 'solar_archmage',
        nameZh: '烈阳大法师',
        descZh: '炽炎赤金战袍，挥洒日冕火环',
        robeHex: '#DC2626',
        trimHex: '#FDE047',
        eyeHex: '#FEF08A',
        staffHex: '#FB923C',
        unlockSouls: 150,
        bonusLabelZh: '法术伤害 +8%',
    },
    {
        id: 'frost_oracle',
        nameZh: '凛冬星谕者',
        descZh: '极地霜蓝长袍，自带寒晶法环',
        robeHex: '#0284C7',
        trimHex: '#E0F2FE',
        eyeHex: '#67E8F9',
        staffHex: '#38BDF8',
        unlockSouls: 320,
        bonusLabelZh: '护盾与生命 +12%',
    },
    {
        id: 'celestial_gold',
        nameZh: '苍穹圣主',
        descZh: '鎏金曜石冕服，星辰环绕的巅峰贤者',
        robeHex: '#1E293B',
        trimHex: '#F59E0B',
        eyeHex: '#FDE047',
        staffHex: '#FBBF24',
        unlockSouls: 650,
        bonusLabelZh: '灵魂收益 +15%',
    },
];

export const MT_SKIN_MAP: Record<MtSkinId, MtSkinSpec> = Object.fromEntries(
    MT_SKINS.map((s) => [s.id, s])
) as Record<MtSkinId, MtSkinSpec>;

export const MT_ACHIEVEMENTS: readonly MtAchievementSpec[] = [
    { id: 'first_wave_5', nameZh: '初守星塔', descZh: '单局抵御至第 5 波', rewardGems: 35 },
    { id: 'boss_slayer_1', nameZh: '首领克星', descZh: '累计击败 1 名巨型魔物首领', rewardGems: 50 },
    { id: 'boss_slayer_10', nameZh: '十斩巨兽', descZh: '累计击败 10 名巨型魔物首领', rewardGems: 120 },
    { id: 'world_2_unlock', nameZh: '踏入沙峡', descZh: '解锁世界 2 · 黄金沙峡', rewardGems: 60 },
    { id: 'world_3_unlock', nameZh: '凛冬远征', descZh: '解锁世界 3 · 凛冬冻土', rewardGems: 100 },
    { id: 'skill_tree_5', nameZh: '奥术启蒙', descZh: '在技能树累计点亮 5 级技能', rewardGems: 45 },
    { id: 'rune_collector_5', nameZh: '符文收藏家', descZh: '解锁至少 5 种不同的魔导符文', rewardGems: 60 },
    { id: 'wave_25_survivor', nameZh: '不朽堡垒', descZh: '任意世界抵御至第 25 波', rewardGems: 150 },
];

export const MT_ACHIEVEMENT_MAP: Record<MtAchievementId, MtAchievementSpec> = Object.fromEntries(
    MT_ACHIEVEMENTS.map((a) => [a.id, a])
) as Record<MtAchievementId, MtAchievementSpec>;

export function getTodayDayKey(nowMs = Date.now()): string {
    const d = new Date(nowMs);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

export function createDailyQuests(): MtDailyQuestState[] {
    return [
        { id: 'q_slay', titleZh: '今日击退 60 名入侵魔物', target: 60, progress: 0, rewardGems: 40, rewardSouls: 25, claimed: false },
        { id: 'q_boss', titleZh: '今日击败 2 名巨型首领', target: 2, progress: 0, rewardGems: 60, rewardSouls: 45, claimed: false },
        { id: 'q_upgrade', titleZh: '局内累计完成 25 次强化', target: 25, progress: 0, rewardGems: 35, rewardSouls: 20, claimed: false },
    ];
}

export function createDefaultMtProfile(nowMs = Date.now()): MtProfileData {
    const skillLevels = Object.fromEntries(MT_SKILLS.map((s) => [s.id, 0])) as Record<MtSkillId, number>;
    const runeLevels = Object.fromEntries(MT_RUNES.map((r) => [r.id, 0])) as Record<MtRuneId, number>;
    const runeCopies = Object.fromEntries(MT_RUNES.map((r) => [r.id, 0])) as Record<MtRuneId, number>;
    const labLevels = Object.fromEntries(MT_LABS.map((l) => [l.id, 0])) as Record<MtLabId, number>;

    // Starter kit so first battle feels immediately engaging (1 starter Damage Rune + 15 Souls + 60 Gems)
    runeLevels.rune_damage = 1;
    runeCopies.rune_damage = 1;
    skillLevels.flame_ring = 1;

    return {
        souls: 20,
        gems: 65,
        totalBossKills: 0,
        totalEnemiesSlain: 0,
        totalRuns: 0,
        selectedWorld: 0,
        bestWaveByWorld: [0, 0, 0, 0],
        skillLevels,
        runeLevels,
        runeCopies,
        equippedRunes: ['rune_damage'],
        unlockedRuneSlots: 3,
        labLevels,
        labSlotsUnlocked: 1,
        labQueue: [],
        unlockedSkins: ['arcane_violet'],
        equippedSkin: 'arcane_violet',
        achievements: [],
        dailyQuestDay: getTodayDayKey(nowMs),
        dailyQuests: createDailyQuests(),
        dailySupplyDay: '',
        audioMuted: false,
        audioBgmVol: 0.75,
        audioSfxVol: 0.85,
        shakeEnabled: true,
        qualityPref: 'auto',
        onboardingDone: false,
        playerTag: 'TAPTAP_MAGE',
        lastActiveMs: nowMs,
    };
}

export function normalizeMtProfile(raw: Partial<MtProfileData> | null | undefined, nowMs = Date.now()): MtProfileData {
    const base = createDefaultMtProfile(nowMs);
    if (!raw) return base;
    const p: MtProfileData = {
        ...base,
        ...raw,
        bestWaveByWorld: [0, 1, 2, 3].map((i) => Math.max(0, Number(raw.bestWaveByWorld?.[i] ?? 0))),
        skillLevels: { ...base.skillLevels, ...(raw.skillLevels ?? {}) },
        runeLevels: { ...base.runeLevels, ...(raw.runeLevels ?? {}) },
        runeCopies: { ...base.runeCopies, ...(raw.runeCopies ?? {}) },
        labLevels: { ...base.labLevels, ...(raw.labLevels ?? {}) },
        equippedRunes: Array.isArray(raw.equippedRunes)
            ? raw.equippedRunes.filter((id): id is MtRuneId => Boolean(MT_RUNE_MAP[id as MtRuneId]))
            : base.equippedRunes,
        labQueue: Array.isArray(raw.labQueue) ? raw.labQueue : [],
        unlockedSkins: Array.isArray(raw.unlockedSkins) && raw.unlockedSkins.length > 0
            ? raw.unlockedSkins
            : base.unlockedSkins,
        achievements: Array.isArray(raw.achievements) ? raw.achievements : [],
        dailyQuests: Array.isArray(raw.dailyQuests) && raw.dailyQuests.length === 3 ? raw.dailyQuests : base.dailyQuests,
    };
    const today = getTodayDayKey(nowMs);
    if (p.dailyQuestDay !== today) {
        p.dailyQuestDay = today;
        p.dailyQuests = createDailyQuests();
    }
    p.selectedWorld = Math.max(0, Math.min(MT_WORLDS.length - 1, Math.floor(p.selectedWorld)));
    p.unlockedRuneSlots = Math.max(3, Math.min(6, Math.floor(p.unlockedRuneSlots)));
    p.labSlotsUnlocked = Math.max(1, Math.min(2, Math.floor(p.labSlotsUnlocked)));
    p.audioBgmVol = Math.max(0, Math.min(1, Number.isFinite(p.audioBgmVol) ? p.audioBgmVol : 0.75));
    p.audioSfxVol = Math.max(0, Math.min(1, Number.isFinite(p.audioSfxVol) ? p.audioSfxVol : 0.85));
    p.shakeEnabled = p.shakeEnabled !== false;
    p.qualityPref =
        p.qualityPref === 'high' || p.qualityPref === 'medium' || p.qualityPref === 'low' ? p.qualityPref : 'auto';
    p.onboardingDone = Boolean(p.onboardingDone);
    return p;
}

export function isWorldUnlocked(profile: MtProfileData, worldIndex: number): boolean {
    if (worldIndex <= 0) return true;
    const spec = MT_WORLDS[worldIndex];
    if (!spec) return false;
    return (profile.bestWaveByWorld[worldIndex - 1] ?? 0) >= spec.unlockPrevWave;
}

export function getBranchTotalPoints(profile: MtProfileData, branch: MtUpgradeTab): number {
    let sum = 0;
    for (const s of MT_SKILLS) {
        if (s.branch === branch) sum += profile.skillLevels[s.id] ?? 0;
    }
    return sum;
}

export function getSkillSoulCost(profile: MtProfileData, skillId: MtSkillId): number {
    const spec = MT_SKILL_MAP[skillId];
    const lv = profile.skillLevels[skillId] ?? 0;
    const raw = spec.baseSoulCost * Math.pow(spec.costMult, lv);
    const discount = Math.min(0.35, (profile.labLevels.lab_bargain ?? 0) * 0.05);
    return Math.max(5, Math.round(raw * (1 - discount)));
}

export function canUpgradeSkill(profile: MtProfileData, skillId: MtSkillId): { ok: boolean; reasonZh: string; cost: number } {
    const spec = MT_SKILL_MAP[skillId];
    const lv = profile.skillLevels[skillId] ?? 0;
    const cost = getSkillSoulCost(profile, skillId);
    if (lv >= spec.maxLevel) return { ok: false, reasonZh: '已满级', cost };
    if (spec.prereq && (profile.skillLevels[spec.prereq] ?? 0) <= 0) {
        return { ok: false, reasonZh: `需前置：${MT_SKILL_MAP[spec.prereq].nameZh}`, cost };
    }
    const branchPts = getBranchTotalPoints(profile, spec.branch);
    if (branchPts < spec.tierGate) {
        return { ok: false, reasonZh: `需本系投入 ${spec.tierGate} 级`, cost };
    }
    if (profile.souls < cost) {
        return { ok: false, reasonZh: '灵魂不足', cost };
    }
    return { ok: true, reasonZh: '可升级', cost };
}

export function getLabSoulCost(profile: MtProfileData, labId: MtLabId): number {
    const spec = MT_LAB_MAP[labId];
    const lv = profile.labLevels[labId] ?? 0;
    return Math.round(spec.baseSoulCost * Math.pow(spec.costMult, lv));
}

export function getLabDurationSec(profile: MtProfileData, labId: MtLabId): number {
    const spec = MT_LAB_MAP[labId];
    const lv = profile.labLevels[labId] ?? 0;
    const speedMult = 1 + (profile.labLevels.lab_efficiency ?? 0) * 0.15;
    return Math.max(15, Math.round((spec.baseDurationSec * Math.pow(spec.durationMult, lv)) / speedMult));
}

export function getRuneCopiesNeeded(level: number): number {
    if (level <= 0) return 1;
    if (level < RUNE_UPGRADE_REQ.length) return RUNE_UPGRADE_REQ[level];
    return 25 + (level - RUNE_UPGRADE_REQ.length + 1) * 10;
}

export function formatCompactNumber(v: number): string {
    if (!Number.isFinite(v)) return '0';
    const abs = Math.abs(v);
    if (abs >= 1_000_000) return `${(v / 1_000_000).toFixed(2)}M`;
    if (abs >= 10_000) return `${(v / 1_000).toFixed(1)}K`;
    if (abs >= 1_000) return `${(v / 1_000).toFixed(2)}K`;
    return `${Math.round(v)}`;
}
