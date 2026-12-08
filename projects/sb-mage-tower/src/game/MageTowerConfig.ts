/**
 * 《星穹魔塔 / Arcane Spire: Idle Defense》 — Commercial Release v2.0 Config & Data Schema.
 * Pure TypeScript configuration tables, progression formulas, drop-rate disclosures & persistent profile schema.
 * Zero LayaAir runtime dependency -> runs identically in TapTap Android, WeChat/Douyin MiniGame & Node tests.
 */

export type MtUpgradeTab = 'attack' | 'defense' | 'utility';
export type MtRarity = 'common' | 'rare' | 'epic';
export type MtBoonArchetype = 'flame' | 'frost' | 'arcane' | 'economy';
export type MtLocale = 'zh' | 'en';
export type MtGameMode = 'campaign' | 'daily' | 'boss_rush';
export type MtAutoBuyPreset = 'balanced' | 'attack' | 'defense' | 'economy';
export type MtBossArchetype = 'behemoth' | 'scorpion' | 'frost_titan' | 'void_weaver';
export type MtBiomeHazard = 'none' | 'sandstorm' | 'frost_armor' | 'void_rift';

export type MtSkinId =
    | 'arcane_violet'
    | 'solar_archmage'
    | 'frost_oracle'
    | 'celestial_gold'
    | 'emerald_druid'
    | 'void_sovereign';

export type MtSpireSkinId = 'stone_keep' | 'sun_citadel' | 'glacier_bastion' | 'astral_obelisk';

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

export type MtWorkshopId =
    | 'ws_damage'
    | 'ws_atkSpeed'
    | 'ws_critChance'
    | 'ws_critFactor'
    | 'ws_range'
    | 'ws_multiBounce'
    | 'ws_maxHp'
    | 'ws_regen'
    | 'ws_defensePct'
    | 'ws_thorns'
    | 'ws_goldKill'
    | 'ws_soulBonus';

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
    | 'rune_chrono_skip'
    | 'rune_shield_boost'
    | 'rune_orb_master'
    | 'rune_crit_execute'
    | 'rune_treasure_hunter'
    | 'rune_thorns_guard'
    | 'rune_smite_overload';

export type MtLabId =
    | 'lab_compound'
    | 'lab_vault'
    | 'lab_bargain'
    | 'lab_efficiency'
    | 'lab_precision'
    | 'lab_ricochet'
    | 'lab_auto_buy'
    | 'lab_workshop_disc';

export type MtBoonId =
    // Flame (8)
    | 'boon_inferno_ring'
    | 'boon_meteor_cascade'
    | 'boon_pyro_execute'
    | 'boon_searing_brand'
    | 'boon_solar_flare'
    | 'boon_magma_trail'
    | 'boon_ember_fury'
    | 'boon_phoenix_ward'
    // Frost (7)
    | 'boon_glacier_dome'
    | 'boon_shatter_chill'
    | 'boon_thorn_bastion'
    | 'boon_permafrost_aura'
    | 'boon_ice_reflection'
    | 'boon_frozen_heart'
    | 'boon_cryo_nova'
    // Arcane (8)
    | 'boon_prism_split'
    | 'boon_orb_overclock'
    | 'boon_arcane_echo'
    | 'boon_storm_conduit'
    | 'boon_sniper_lens'
    | 'boon_smite_tempest'
    | 'boon_mana_surge'
    | 'boon_focus_lens'
    // Economy / Survival (7)
    | 'boon_golden_greed'
    | 'boon_soul_harvest'
    | 'boon_vital_surge'
    | 'boon_compound_bloom'
    | 'boon_bounty_hunter'
    | 'boon_lucky_smith'
    | 'boon_sanctuary_blessing';

export type MtEvolutionId =
    | 'evo_solar_corona'
    | 'evo_absolute_zero'
    | 'evo_astral_prism'
    | 'evo_aegis_fortress'
    | 'evo_midas_spire'
    | 'evo_storm_judgment';

export type MtAchievementId =
    | 'first_wave_5'
    | 'boss_slayer_1'
    | 'boss_slayer_10'
    | 'boss_slayer_50'
    | 'world_2_unlock'
    | 'world_3_unlock'
    | 'world_4_unlock'
    | 'skill_tree_5'
    | 'skill_tree_20'
    | 'workshop_20'
    | 'rune_collector_5'
    | 'rune_collector_12'
    | 'evolution_first'
    | 'daily_challenger'
    | 'boss_rush_clear'
    | 'wave_25_survivor';

export type MtAdSlotId =
    | 'revive'
    | 'run_double'
    | 'offline_double'
    | 'daily_supply'
    | 'lab_speedup'
    | 'boon_reroll';

export interface MtWorldSpec {
    index: number;
    id: string;
    nameZh: string;
    nameEn: string;
    subtitleZh: string;
    hazard: MtBiomeHazard;
    hazardTitleZh: string;
    hazardDescZh: string;
    bossArchetype: MtBossArchetype;
    bossNameZh: string;
    bossTipZh: string;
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

export interface MtWorkshopSpec {
    id: MtWorkshopId;
    tab: MtUpgradeTab;
    linkedUpgrade: MtUpgradeId;
    nameZh: string;
    nameEn: string;
    descZh: string;
    baseSoulCost: number;
    costGrowth: number;
    maxLevel: number;
    perLevelLabelZh: string;
}

export interface MtSkillSpec {
    id: MtSkillId;
    branch: MtUpgradeTab;
    row: 0 | 1 | 2 | 3;
    tierGate: number;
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

export interface MtEvolutionSpec {
    id: MtEvolutionId;
    nameZh: string;
    descZh: string;
    accentHex: string;
    reqSkill: MtSkillId;
    reqArchetype: MtBoonArchetype;
    reqBoonStacks: number;
}

export interface MtSkinSpec {
    id: MtSkinId;
    nameZh: string;
    descZh: string;
    robeHex: string;
    trimHex: string;
    eyeHex: string;
    staffHex: string;
    tintHex: string;
    unlockSouls: number;
    bonusLabelZh: string;
}

export interface MtSpireSkinSpec {
    id: MtSpireSkinId;
    nameZh: string;
    descZh: string;
    stoneHex: string;
    accentHex: string;
    glowHex: string;
    unlockGems: number;
    bonusLabelZh: string;
}

export interface MtAchievementSpec {
    id: MtAchievementId;
    nameZh: string;
    descZh: string;
    rewardGems: number;
}

export interface MtSeasonTierSpec {
    tier: number;
    xpRequired: number;
    rewardKind: 'gems' | 'souls' | 'skin' | 'spire_skin';
    rewardAmount: number;
    rewardId?: string;
    labelZh: string;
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

export interface MtRunCheckpoint {
    version: number;
    savedAtMs: number;
    mode: MtGameMode;
    worldIndex: number;
    ascensionTier: number;
    dailySeed: number;
    wave: number;
    gold: number;
    totalGoldEarned: number;
    soulsEarned: number;
    gemsEarned: number;
    enemiesSlain: number;
    bossesSlain: number;
    upgradesBoughtRun: number;
    runTimeSec: number;
    hp: number;
    maxHp: number;
    shield: number;
    upgradeLevels: Record<MtUpgradeId, number>;
    boonStacks: Partial<Record<MtBoonId, number>>;
    evolutions: MtEvolutionId[];
    reviveUsed: boolean;
    boonRerollsUsed: number;
    speedMode: 1 | 2 | 3;
    dmgFromPrimary: number;
    dmgFromSpells: number;
    dmgFromOrbsThorns: number;
    bossRushStage: number;
}

export interface MtProfileData {
    souls: number;
    gems: number;
    totalSoulsSpent: number;
    profileRevision: number;
    totalBossKills: number;
    totalEnemiesSlain: number;
    totalRuns: number;
    selectedWorld: number;
    selectedAscension: number;
    maxAscensionUnlocked: number;
    bestWaveByWorld: number[];
    bestDailyDay: string;
    bestDailyWave: number;
    bestBossRushSec: number;
    workshopLevels: Record<MtWorkshopId, number>;
    skillLevels: Record<MtSkillId, number>;
    runeLevels: Record<MtRuneId, number>;
    runeCopies: Record<MtRuneId, number>;
    equippedRunes: MtRuneId[];
    runePresets: [MtRuneId[], MtRuneId[], MtRuneId[]];
    activeRunePreset: 0 | 1 | 2;
    unlockedRuneSlots: number;
    runePityRare: number;
    runePityEpic: number;
    labLevels: Record<MtLabId, number>;
    labSlotsUnlocked: number;
    labQueue: MtLabJob[];
    unlockedSkins: MtSkinId[];
    equippedSkin: MtSkinId;
    unlockedSpireSkins: MtSpireSkinId[];
    equippedSpireSkin: MtSpireSkinId;
    achievements: MtAchievementId[];
    seasonXp: number;
    seasonClaimedTiers: number[];
    dailyQuestDay: string;
    dailyQuests: MtDailyQuestState[];
    dailySupplyDay: string;
    adDailyDay: string;
    adDailyCounts: Record<MtAdSlotId, number>;
    autoBuyEnabled: boolean;
    autoBuyPreset: MtAutoBuyPreset;
    audioMuted: boolean;
    audioBgmVol: number;
    audioSfxVol: number;
    shakeEnabled: boolean;
    qualityPref: 'auto' | 'high' | 'medium' | 'low';
    locale: MtLocale;
    privacyAccepted: boolean;
    privacyVersion: number;
    onboardingDone: boolean;
    playerTag: string;
    lastActiveMs: number;
    lastMonotonicWallMs: number;
}

export const MT_PROFILE_KEY = 'sb_mage_tower_profile_v2';
export const MT_LEGACY_PROFILE_KEY = 'sb_mage_tower_profile_v1';
export const MT_CHECKPOINT_KEY = 'sb_mage_tower_checkpoint_v1';
export const MT_PROFILE_VERSION = 2;
export const MT_PRIVACY_VERSION = 1;
export const MT_MAX_ASCENSION = 5;

// Pure IAA Fair Economy Constants (Zero IAP paywalls)
export const RUNE_PULL_1_COST = 45;
export const RUNE_PULL_5_COST = 200;
export const RUNE_PITY_RARE_CAP = 10;
export const RUNE_PITY_EPIC_CAP = 30;
export const RUNE_SLOT_COSTS: readonly number[] = [0, 0, 0, 120, 250, 420];
export const LAB_ASSISTANT_GEM_COST = 180;
export const LAB_SPEEDUP_SEC = 7200; // 2 hours per rewarded video
export const RUNE_UPGRADE_REQ: readonly number[] = [0, 3, 5, 8, 12, 18, 25];

/** Legally required transparent gacha probability disclosure (国内概率公示红线). */
export const MT_RUNE_DROP_RATES = {
    common: 0.56,
    rare: 0.30,
    epic: 0.14,
    pityRare: RUNE_PITY_RARE_CAP,
    pityEpic: RUNE_PITY_EPIC_CAP,
    disclosureZh: '普通 56% · 稀有 30% · 史诗 14%（10抽必出稀有+，30抽必出史诗）',
    disclosureEn: 'Common 56% · Rare 30% · Epic 14% (Pity: 10 Rare+, 30 Epic)',
} as const;

/** Healthy daily frequency caps for Pure IAA rewarded ads (prevents fatigue & store rejection). */
export const MT_AD_DAILY_CAPS: Record<MtAdSlotId, number> = {
    revive: 8,
    run_double: 10,
    offline_double: 3,
    daily_supply: 1,
    lab_speedup: 4,
    boon_reroll: 6,
};

export const MT_WORLDS: readonly MtWorldSpec[] = [
    {
        index: 0,
        id: 'emerald_glade',
        nameZh: '翡翠林地',
        nameEn: 'Emerald Glade',
        subtitleZh: '世界 1 · 1.0× 收益',
        hazard: 'none',
        hazardTitleZh: '林地试炼',
        hazardDescZh: '无环境减益，适合搭建基础魔导流派',
        bossArchetype: 'behemoth',
        bossNameZh: '巨角铠甲巨兽',
        bossTipZh: '重锤蓄力时按 [E] 冰盾或双击点雷破招打断',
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
        subtitleZh: '世界 2 · 1.8× 收益',
        hazard: 'sandstorm',
        hazardTitleZh: '流沙风暴',
        hazardDescZh: '每22秒刮起沙暴射程-20%，点破场内沙晶提前驱散并超载',
        bossArchetype: 'scorpion',
        bossNameZh: '噬沙巨蝎王',
        bossTipZh: '半血潜沙突袭并召唤炎魔，预留冰盾击退化解爆发',
        unlockPrevWave: 8,
        enemyHpScale: 2.35,
        enemyDmgScale: 1.85,
        rewardMult: 1.8,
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
        subtitleZh: '世界 3 · 3.2× 收益',
        hazard: 'frost_armor',
        hazardTitleZh: '极寒霜甲',
        hazardDescZh: '敌军自带15%霜甲减伤，被烈焰灼烧后融甲易伤+35%',
        bossArchetype: 'frost_titan',
        bossNameZh: '霜冠冰魔像',
        bossTipZh: '周期展开50%减伤寒晶甲，释放[Q]陨爆或火环瞬破冰甲',
        unlockPrevWave: 10,
        enemyHpScale: 5.2,
        enemyDmgScale: 3.3,
        rewardMult: 3.2,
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
        subtitleZh: '世界 4 · 5.5× 收益',
        hazard: 'void_rift',
        hazardTitleZh: '虚空涌潮',
        hazardDescZh: '周期开启裂隙加速刷怪，但全军灵魂产出额外+25%',
        bossArchetype: 'void_weaver',
        bossNameZh: '虚空织梦者',
        bossTipZh: '召唤虚空方尖碑期间减伤75%，点击魔晶/方尖碑破除无敌',
        unlockPrevWave: 12,
        enemyHpScale: 11.5,
        enemyDmgScale: 5.8,
        rewardMult: 5.5,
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
    { id: 'damage', tab: 'attack', nameZh: '魔导伤害', nameEn: 'Damage', descZh: '基础法弹攻击力', baseCost: 10, costGrowth: 1.28, maxLevel: 99 },
    { id: 'atkSpeed', tab: 'attack', nameZh: '施法攻速', nameEn: 'Atk Speed', descZh: '每秒发射法弹次数', baseCost: 9, costGrowth: 1.30, maxLevel: 60 },
    { id: 'critChance', tab: 'attack', nameZh: '暴击几率', nameEn: 'Crit %', descZh: '触发高额暴击概率', baseCost: 12, costGrowth: 1.32, maxLevel: 45 },
    { id: 'critFactor', tab: 'attack', nameZh: '暴击倍率', nameEn: 'Crit Dmg', descZh: '暴击伤害乘数', baseCost: 14, costGrowth: 1.29, maxLevel: 50 },
    { id: 'range', tab: 'attack', nameZh: '结界射程', nameEn: 'Range', descZh: '扩大射程环与远距增伤', baseCost: 14, costGrowth: 1.34, maxLevel: 35 },
    { id: 'multiBounce', tab: 'attack', nameZh: '多重弹射', nameEn: 'Multi/Bounce', descZh: '齐射多目标与魔弹弹跳', baseCost: 22, costGrowth: 1.38, maxLevel: 40 },
    // Tab 2: Defense
    { id: 'maxHp', tab: 'defense', nameZh: '城堡生命', nameEn: 'Castle HP', descZh: '提高城塔最大生命上限', baseCost: 10, costGrowth: 1.28, maxLevel: 99 },
    { id: 'regen', tab: 'defense', nameZh: '魔力回血', nameEn: 'HP Regen', descZh: '每秒自动修复城塔生命', baseCost: 11, costGrowth: 1.29, maxLevel: 70 },
    { id: 'defensePct', tab: 'defense', nameZh: '魔导护甲', nameEn: 'Defense %', descZh: '百分比减伤（上限72%）', baseCost: 16, costGrowth: 1.36, maxLevel: 36 },
    { id: 'thorns', tab: 'defense', nameZh: '荆棘反伤', nameEn: 'Thorns %', descZh: '近战受击反伤（不触发吸血）', baseCost: 16, costGrowth: 1.35, maxLevel: 40 },
    { id: 'knockback', tab: 'defense', nameZh: '冲击击退', nameEn: 'Knockback', descZh: '普攻概率击退近身敌人', baseCost: 14, costGrowth: 1.32, maxLevel: 40 },
    { id: 'lifesteal', tab: 'defense', nameZh: '灵魂汲取', nameEn: 'Lifesteal', descZh: '主法弹命中按比例回血', baseCost: 18, costGrowth: 1.35, maxLevel: 35 },
    // Tab 3: Utility
    { id: 'goldKill', tab: 'utility', nameZh: '击杀赏金', nameEn: 'Gold/Kill', descZh: '提升每次击杀金币倍率', baseCost: 12, costGrowth: 1.30, maxLevel: 55 },
    { id: 'goldWave', tab: 'utility', nameZh: '波次俸禄', nameEn: 'Gold/Wave', descZh: '每波结束发放额外金币', baseCost: 14, costGrowth: 1.29, maxLevel: 55 },
    { id: 'interest', tab: 'utility', nameZh: '复利金库', nameEn: 'Interest %', descZh: '波次结束按持有金币生息', baseCost: 20, costGrowth: 1.38, maxLevel: 30 },
    { id: 'soulBonus', tab: 'utility', nameZh: '灵魂亲和', nameEn: 'Soul Mult', descZh: '提升局内灵魂紫液产出', baseCost: 18, costGrowth: 1.36, maxLevel: 40 },
    { id: 'freeUpgrade', tab: 'utility', nameZh: '免费进阶', nameEn: 'Free Upg %', descZh: '每波概率随机白嫖1级升级', baseCost: 22, costGrowth: 1.38, maxLevel: 35 },
    { id: 'waveSkip', tab: 'utility', nameZh: '时空跃迁', nameEn: 'Wave Skip', descZh: '波次连跳双倍奖励与冷却加速', baseCost: 26, costGrowth: 1.40, maxLevel: 25 },
];

export const MT_UPGRADE_MAP: Record<MtUpgradeId, MtUpgradeSpec> = Object.fromEntries(
    MT_UPGRADES.map((u) => [u.id, u])
) as Record<MtUpgradeId, MtUpgradeSpec>;

/** Permanent Workshop (工坊): deep 30-day Soul sink raising starting stats of every run! */
export const MT_WORKSHOP: readonly MtWorkshopSpec[] = [
    { id: 'ws_damage', tab: 'attack', linkedUpgrade: 'damage', nameZh: '基础魔导力', nameEn: 'Base Damage', descZh: '永久提升开局基础攻击力', baseSoulCost: 14, costGrowth: 1.22, maxLevel: 50, perLevelLabelZh: '+6% 攻' },
    { id: 'ws_atkSpeed', tab: 'attack', linkedUpgrade: 'atkSpeed', nameZh: '奥术韵律', nameEn: 'Base Haste', descZh: '永久提升初始施法攻速', baseSoulCost: 16, costGrowth: 1.25, maxLevel: 35, perLevelLabelZh: '+3% 速' },
    { id: 'ws_critChance', tab: 'attack', linkedUpgrade: 'critChance', nameZh: '精准符刻', nameEn: 'Base Crit', descZh: '永久提升初始暴击几率', baseSoulCost: 18, costGrowth: 1.26, maxLevel: 30, perLevelLabelZh: '+1% 暴' },
    { id: 'ws_critFactor', tab: 'attack', linkedUpgrade: 'critFactor', nameZh: '破灭棱镜', nameEn: 'Base Crit Dmg', descZh: '永久提升基础暴击倍率', baseSoulCost: 20, costGrowth: 1.25, maxLevel: 35, perLevelLabelZh: '+0.08×' },
    { id: 'ws_range', tab: 'attack', linkedUpgrade: 'range', nameZh: '星环校准', nameEn: 'Base Range', descZh: '永久扩大结界初始射程', baseSoulCost: 22, costGrowth: 1.28, maxLevel: 25, perLevelLabelZh: '+0.12m' },
    { id: 'ws_multiBounce', tab: 'attack', linkedUpgrade: 'multiBounce', nameZh: '法弹分裂芯', nameEn: 'Base Multi', descZh: '永久提升初始多重与弹射率', baseSoulCost: 28, costGrowth: 1.30, maxLevel: 25, perLevelLabelZh: '+1.5%' },
    { id: 'ws_maxHp', tab: 'defense', linkedUpgrade: 'maxHp', nameZh: '城垣石基', nameEn: 'Base HP', descZh: '永久提升开局城堡生命上限', baseSoulCost: 14, costGrowth: 1.22, maxLevel: 50, perLevelLabelZh: '+7% 血' },
    { id: 'ws_regen', tab: 'defense', linkedUpgrade: 'regen', nameZh: '生命法阵', nameEn: 'Base Regen', descZh: '永久提升城堡基础回血速度', baseSoulCost: 15, costGrowth: 1.23, maxLevel: 40, perLevelLabelZh: '+1.2/s' },
    { id: 'ws_defensePct', tab: 'defense', linkedUpgrade: 'defensePct', nameZh: '曜石护板', nameEn: 'Base Armor', descZh: '永久提升基础护甲减伤', baseSoulCost: 20, costGrowth: 1.28, maxLevel: 25, perLevelLabelZh: '+0.8%' },
    { id: 'ws_thorns', tab: 'defense', linkedUpgrade: 'thorns', nameZh: '荆棘尖刺', nameEn: 'Base Thorns', descZh: '永久提升近战荆棘反伤率', baseSoulCost: 20, costGrowth: 1.26, maxLevel: 30, perLevelLabelZh: '+1.5%' },
    { id: 'ws_goldKill', tab: 'utility', linkedUpgrade: 'goldKill', nameZh: '赏金契约', nameEn: 'Base Gold', descZh: '永久提升击杀与波次金币收益', baseSoulCost: 18, costGrowth: 1.24, maxLevel: 40, perLevelLabelZh: '+5% 金' },
    { id: 'ws_soulBonus', tab: 'utility', linkedUpgrade: 'soulBonus', nameZh: '聚魂圣杯', nameEn: 'Base Souls', descZh: '永久提升全渠道灵魂紫液收益', baseSoulCost: 24, costGrowth: 1.28, maxLevel: 35, perLevelLabelZh: '+6% 魂' },
];

export const MT_WORKSHOP_MAP: Record<MtWorkshopId, MtWorkshopSpec> = Object.fromEntries(
    MT_WORKSHOP.map((w) => [w.id, w])
) as Record<MtWorkshopId, MtWorkshopSpec>;

export const MT_SKILLS: readonly MtSkillSpec[] = [
    // Attack Column
    { id: 'flame_ring', branch: 'attack', row: 0, tierGate: 0, prereq: null, nameZh: '烈焰圣环', nameEn: 'Flame Ring', descZh: '每3.5秒释放环塔火波，灼烧近身敌群', baseSoulCost: 18, costMult: 1.62, maxLevel: 10, accentHex: '#FB7185' },
    { id: 'sky_meteor', branch: 'attack', row: 1, tierGate: 0, prereq: 'flame_ring', nameZh: '天穹陨光', nameEn: 'Sky Meteor', descZh: '自动召唤金色光柱轰击高血量目标与首领', baseSoulCost: 30, costMult: 1.65, maxLevel: 10, accentHex: '#F97316' },
    { id: 'arcane_orbs', branch: 'attack', row: 2, tierGate: 3, prereq: 'flame_ring', nameZh: '星穹法球', nameEn: 'Arcane Orbs', descZh: '召唤2~5颗旋转法球绕塔高速切割敌人', baseSoulCost: 48, costMult: 1.70, maxLevel: 8, accentHex: '#FACC15' },
    { id: 'chain_nova', branch: 'attack', row: 3, tierGate: 7, prereq: 'sky_meteor', nameZh: '雷链超载', nameEn: 'Chain Nova', descZh: '暴击触发连锁闪电并引爆15%残血敌人', baseSoulCost: 85, costMult: 1.78, maxLevel: 8, accentHex: '#F43F5E' },
    // Defense Column
    { id: 'frost_dome', branch: 'defense', row: 0, tierGate: 0, prereq: null, nameZh: '凛冬护盾罩', nameEn: 'Frost Dome', descZh: '周期展开裂纹冰盾，击退并减速-35%敌军', baseSoulCost: 18, costMult: 1.62, maxLevel: 10, accentHex: '#38BDF8' },
    { id: 'bastion_wall', branch: 'defense', row: 1, tierGate: 0, prereq: 'frost_dome', nameZh: '磐石壁垒', nameEn: 'Bastion Wall', descZh: '永久提升开局生命上限、护甲与反伤倍率', baseSoulCost: 30, costMult: 1.65, maxLevel: 10, accentHex: '#60A5FA' },
    { id: 'soul_siphon', branch: 'defense', row: 2, tierGate: 3, prereq: 'frost_dome', nameZh: '绯红汲魂手', nameEn: 'Soul Siphon', descZh: '主法弹与法术命中按比例吸血并再生护盾', baseSoulCost: 48, costMult: 1.70, maxLevel: 8, accentHex: '#818CF8' },
    { id: 'aegis_guts', branch: 'defense', row: 3, tierGate: 7, prereq: 'bastion_wall', nameZh: '不屈圣盾', nameEn: 'Aegis Guts', descZh: '强化丝血保护：触发恢复35%血并击退清场', baseSoulCost: 85, costMult: 1.78, maxLevel: 6, accentHex: '#2DD4BF' },
    // Utility Column
    { id: 'gold_fountain', branch: 'utility', row: 0, tierGate: 0, prereq: null, nameZh: '黄金之泉', nameEn: 'Gold Fountain', descZh: '提升开局初始金币与全额金币产出倍率', baseSoulCost: 18, costMult: 1.62, maxLevel: 10, accentHex: '#4ADE80' },
    { id: 'soul_pendant', branch: 'utility', row: 1, tierGate: 0, prereq: 'gold_fountain', nameZh: '聚魂秘坠', nameEn: 'Soul Pendant', descZh: '永久提升敌人与首领掉落的灵魂紫液倍率', baseSoulCost: 32, costMult: 1.68, maxLevel: 10, accentHex: '#A78BFA' },
    { id: 'chrono_clock', branch: 'utility', row: 2, tierGate: 3, prereq: 'gold_fountain', nameZh: '星盘沙漏', nameEn: 'Chrono Clock', descZh: '解锁3×战斗倍速并降低所有自动/主动法术冷却', baseSoulCost: 48, costMult: 1.70, maxLevel: 8, accentHex: '#34D399' },
    { id: 'grimoire_mastery', branch: 'utility', row: 3, tierGate: 7, prereq: 'soul_pendant', nameZh: '魔典启迪', nameEn: 'Grimoire Mastery', descZh: '开局自带随机祝福并提升三选一史诗概率', baseSoulCost: 85, costMult: 1.80, maxLevel: 6, accentHex: '#FBBF24' },
];

export const MT_SKILL_MAP: Record<MtSkillId, MtSkillSpec> = Object.fromEntries(
    MT_SKILLS.map((s) => [s.id, s])
) as Record<MtSkillId, MtSkillSpec>;

export const MT_RUNES: readonly MtRuneSpec[] = [
    // Common (7)
    { id: 'rune_damage', rarity: 'common', nameZh: '烈阳魔纹', nameEn: 'Damage', descZh: '全攻击伤害 +16%/级', shortTagZh: '攻+16%' },
    { id: 'rune_atkspd', rarity: 'common', nameZh: '疾风魔纹', nameEn: 'Atk Spd', descZh: '施法攻速 +11%/级', shortTagZh: '速+11%' },
    { id: 'rune_crit', rarity: 'common', nameZh: '鹰眼魔纹', nameEn: 'Crit', descZh: '暴击率 +4.5% / 暴伤 +0.22×/级', shortTagZh: '暴击' },
    { id: 'rune_health', rarity: 'common', nameZh: '生命魔纹', nameEn: 'Vitality', descZh: '城堡生命与回血 +20%/级', shortTagZh: '血+20%' },
    { id: 'rune_slow', rarity: 'common', nameZh: '寒霜魔纹', nameEn: 'Slow Aura', descZh: '射程内敌军移速 -(10+4×级)%', shortTagZh: '减速光环' },
    { id: 'rune_shield_boost', rarity: 'common', nameZh: '圣盾纹章', nameEn: 'Aegis Ward', descZh: '冰盾获取量与护盾上限 +20%/级', shortTagZh: '盾+20%' },
    { id: 'rune_thorns_guard', rarity: 'common', nameZh: '铁荆秘纹', nameEn: 'Iron Briar', descZh: '护甲 +3%/级，反伤上限 +20%/级', shortTagZh: '甲+反伤' },
    // Rare (5)
    { id: 'rune_souls', rarity: 'rare', nameZh: '聚魂晶纹', nameEn: 'Soul Bonus', descZh: '灵魂紫液获取 +22%/级', shortTagZh: '魂+22%' },
    { id: 'rune_enemy_balance', rarity: 'rare', nameZh: '狂潮平衡', nameEn: 'Enemy Balance', descZh: '刷怪量 +35%，金币与灵魂 +(40+14×级)%', shortTagZh: '高危高产' },
    { id: 'rune_cooldown', rarity: 'rare', nameZh: '急涌秘纹', nameEn: 'Spell CD', descZh: '法术与主动大招冷却 -(8+4×级)%', shortTagZh: '冷却缩减' },
    { id: 'rune_orb_master', rarity: 'rare', nameZh: '星环主宰', nameEn: 'Orb Master', descZh: '旋转法球伤害 +25%/级、转速 +15%/级', shortTagZh: '球伤+25%' },
    { id: 'rune_treasure_hunter', rarity: 'rare', nameZh: '寻宝罗盘', nameEn: 'Gold Compass', descZh: '偷金地精与魔晶刷新率 +35%/级，掉落+30%', shortTagZh: '寻宝翻倍' },
    // Epic (4)
    { id: 'rune_boss_hunter', rarity: 'epic', nameZh: '弑君圣纹', nameEn: 'Boss Hunter', descZh: '首领伤害 +(30+14×级)%，首领多掉绿宝石', shortTagZh: '破首领' },
    { id: 'rune_chrono_skip', rarity: 'epic', nameZh: '时空跃纹', nameEn: 'Wave Skip', descZh: '波次跃迁率 +(8+4×级)%，连杀收益 +18%/级', shortTagZh: '跳波加速' },
    { id: 'rune_crit_execute', rarity: 'epic', nameZh: '处决圣印', nameEn: 'Executioner', descZh: '暴击直接斩杀低于 (10+3×级)% 血量非首领', shortTagZh: '暴击斩杀' },
    { id: 'rune_smite_overload', rarity: 'epic', nameZh: '天雷过载', nameEn: 'Smite Surge', descZh: '点屏天雷伤害 +45%/级，每次触发缩短大招0.4s', shortTagZh: '点雷强化' },
];

export const MT_RUNE_MAP: Record<MtRuneId, MtRuneSpec> = Object.fromEntries(
    MT_RUNES.map((r) => [r.id, r])
) as Record<MtRuneId, MtRuneSpec>;

export const MT_LABS: readonly MtLabSpec[] = [
    { id: 'lab_compound', nameZh: '复利精算', nameEn: 'Compound Interest', descZh: '每波金币利息率永久 +1.5%/级', baseSoulCost: 35, costMult: 1.80, baseDurationSec: 90, durationMult: 1.65, maxLevel: 10 },
    { id: 'lab_vault', nameZh: '深渊金库', nameEn: 'Deep Vaults', descZh: '单波利息上限永久 +40%/级', baseSoulCost: 40, costMult: 1.78, baseDurationSec: 105, durationMult: 1.65, maxLevel: 10 },
    { id: 'lab_bargain', nameZh: '灵魂议价', nameEn: 'Soul Bargaining', descZh: '技能树灵魂消耗永久 -5%/级', baseSoulCost: 45, costMult: 1.85, baseDurationSec: 120, durationMult: 1.70, maxLevel: 7 },
    { id: 'lab_efficiency', nameZh: '炼金加速', nameEn: 'Lab Efficiency', descZh: '所有实验室研究速度 +15%/级', baseSoulCost: 38, costMult: 1.75, baseDurationSec: 80, durationMult: 1.60, maxLevel: 10 },
    { id: 'lab_precision', nameZh: '致命校准', nameEn: 'Lethal Precision', descZh: '暴击倍率 +0.25× 且远距增伤 +8%/级', baseSoulCost: 42, costMult: 1.80, baseDurationSec: 110, durationMult: 1.65, maxLevel: 10 },
    { id: 'lab_ricochet', nameZh: '弹射校准', nameEn: 'Ricochet Calibration', descZh: '多重/弹射率 +4% 且法球伤 +18%/级', baseSoulCost: 44, costMult: 1.80, baseDurationSec: 110, durationMult: 1.65, maxLevel: 10 },
    { id: 'lab_auto_buy', nameZh: '智能购置', nameEn: 'Auto-Buy AI', descZh: 'Lv1解锁局内自动买升级，每级加快购置频率', baseSoulCost: 50, costMult: 1.95, baseDurationSec: 90, durationMult: 1.80, maxLevel: 5 },
    { id: 'lab_workshop_disc', nameZh: '工坊锻折', nameEn: 'Forge Discount', descZh: '永久工坊升级灵魂消耗 -4%/级', baseSoulCost: 45, costMult: 1.82, baseDurationSec: 100, durationMult: 1.65, maxLevel: 8 },
];

export const MT_LAB_MAP: Record<MtLabId, MtLabSpec> = Object.fromEntries(
    MT_LABS.map((l) => [l.id, l])
) as Record<MtLabId, MtLabSpec>;

export const MT_BOONS: readonly MtBoonSpec[] = [
    // Flame (8)
    { id: 'boon_inferno_ring', archetype: 'flame', role: 'amplify', rarity: 'rare', nameZh: '炽炎扩张', descZh: '烈焰圣环伤害 +70%，爆发半径扩大 25%', maxStacks: 3 },
    { id: 'boon_meteor_cascade', archetype: 'flame', role: 'twist', rarity: 'epic', nameZh: '天火连陨', descZh: '天穹陨光与[Q]大招额外召唤 +2 道落星光柱', maxStacks: 2 },
    { id: 'boon_pyro_execute', archetype: 'flame', role: 'twist', rarity: 'rare', nameZh: '余烬处决', descZh: '敌人血量低于 16% 时受法术伤害直接引爆', maxStacks: 2 },
    { id: 'boon_searing_brand', archetype: 'flame', role: 'amplify', rarity: 'common', nameZh: '焦炎烙印', descZh: '所有灼烧持续伤害 +65%，并使目标易伤 +12%', maxStacks: 3 },
    { id: 'boon_solar_flare', archetype: 'flame', role: 'amplify', rarity: 'rare', nameZh: '日冕耀斑', descZh: '所有技能与主攻击基础伤害 +24%', maxStacks: 3 },
    { id: 'boon_magma_trail', archetype: 'flame', role: 'twist', rarity: 'common', nameZh: '熔岩余波', descZh: '普攻暴击有 35% 概率点燃目标 2.5 秒', maxStacks: 3 },
    { id: 'boon_ember_fury', archetype: 'flame', role: 'amplify', rarity: 'epic', nameZh: '怒火炽燃', descZh: '连杀超过 10 层时全局攻击力额外 +32%', maxStacks: 2 },
    { id: 'boon_phoenix_ward', archetype: 'flame', role: 'safety', rarity: 'rare', nameZh: '凤凰余晖', descZh: '城塔受击释放小型火焰冲击并回复 12% 生命', maxStacks: 2 },
    // Frost (7)
    { id: 'boon_glacier_dome', archetype: 'frost', role: 'safety', rarity: 'rare', nameZh: '极寒壁垒', descZh: '立即获得 35% 最大生命冰盾，[E]冰盾冷却 -20%', maxStacks: 3 },
    { id: 'boon_shatter_chill', archetype: 'frost', role: 'twist', rarity: 'epic', nameZh: '碎冰增伤', descZh: '被减速或冻结的敌人承受的暴击伤害 +45%', maxStacks: 2 },
    { id: 'boon_thorn_bastion', archetype: 'frost', role: 'safety', rarity: 'common', nameZh: '晶刺反震', descZh: '城堡护甲 +8%，荆棘反伤额外附带强力击退', maxStacks: 3 },
    { id: 'boon_permafrost_aura', archetype: 'frost', role: 'twist', rarity: 'common', nameZh: '永冻领域', descZh: '射程内敌军移动速度额外降低 14%', maxStacks: 3 },
    { id: 'boon_ice_reflection', archetype: 'frost', role: 'safety', rarity: 'rare', nameZh: '寒镜折返', descZh: '持有护盾期间，城堡全伤害 +25%', maxStacks: 2 },
    { id: 'boon_frozen_heart', archetype: 'frost', role: 'safety', rarity: 'common', nameZh: '霜心涌动', descZh: '城堡生命回复 +45%，受击护盾损耗降低 15%', maxStacks: 3 },
    { id: 'boon_cryo_nova', archetype: 'frost', role: 'twist', rarity: 'epic', nameZh: '绝对冰环', descZh: '冰火裂变爆炸半径 +40% 且附加 2 秒深冻', maxStacks: 2 },
    // Arcane (8)
    { id: 'boon_prism_split', archetype: 'arcane', role: 'amplify', rarity: 'rare', nameZh: '棱镜分裂', descZh: '法弹额外 +1 多重目标，弹射次数 +1', maxStacks: 3 },
    { id: 'boon_orb_overclock', archetype: 'arcane', role: 'twist', rarity: 'epic', nameZh: '超频法球', descZh: '立刻获得 +1 颗旋转星穹法球，转速提升 35%', maxStacks: 2 },
    { id: 'boon_arcane_echo', archetype: 'arcane', role: 'amplify', rarity: 'common', nameZh: '奥术回响', descZh: '施法攻速 +20%，全局法术冷却缩减 10%', maxStacks: 3 },
    { id: 'boon_storm_conduit', archetype: 'arcane', role: 'twist', rarity: 'rare', nameZh: '雷暴导流', descZh: '暴击闪电额外跳跃 +2 目标，伤害提升 35%', maxStacks: 3 },
    { id: 'boon_sniper_lens', archetype: 'arcane', role: 'amplify', rarity: 'common', nameZh: '星轨瞄准镜', descZh: '射程 +1.2m，远距离伤害加成翻倍', maxStacks: 3 },
    { id: 'boon_smite_tempest', archetype: 'arcane', role: 'twist', rarity: 'rare', nameZh: '落雷风暴', descZh: '点屏天雷范围扩大 40%，伤害 +65% 且必暴击', maxStacks: 2 },
    { id: 'boon_mana_surge', archetype: 'arcane', role: 'amplify', rarity: 'epic', nameZh: '奥能洪流', descZh: '超载持续时间 +3 秒，超载期间全伤 +35%', maxStacks: 2 },
    { id: 'boon_focus_lens', archetype: 'arcane', role: 'amplify', rarity: 'common', nameZh: '集火增幅', descZh: '对集火目标与首领伤害额外 +28%', maxStacks: 3 },
    // Economy / Survival (7)
    { id: 'boon_golden_greed', archetype: 'economy', role: 'safety', rarity: 'common', nameZh: '炼金狂潮', descZh: '立刻获得 55 金币，本局击杀金币与利息 +30%', maxStacks: 3 },
    { id: 'boon_soul_harvest', archetype: 'economy', role: 'amplify', rarity: 'epic', nameZh: '灵魂虹吸', descZh: '本局所有灵魂紫液掉落 +40%，首领必掉双倍宝石', maxStacks: 2 },
    { id: 'boon_vital_surge', archetype: 'economy', role: 'safety', rarity: 'common', nameZh: '生命涌泉', descZh: '立刻回复 55% 城塔生命，本局最大生命 +22%', maxStacks: 3 },
    { id: 'boon_compound_bloom', archetype: 'economy', role: 'safety', rarity: 'rare', nameZh: '复利盛开', descZh: '每波复利上限 +65%，并获得 1 次随机免费升阶', maxStacks: 2 },
    { id: 'boon_bounty_hunter', archetype: 'economy', role: 'amplify', rarity: 'rare', nameZh: '赏金猎手', descZh: '精英、首领与偷金地精掉落金币与灵魂 +60%', maxStacks: 2 },
    { id: 'boon_lucky_smith', archetype: 'economy', role: 'safety', rarity: 'common', nameZh: '幸运锻炉', descZh: '每波免费进阶概率 +16%，并立即免费升 2 级', maxStacks: 3 },
    { id: 'boon_sanctuary_blessing', archetype: 'economy', role: 'safety', rarity: 'epic', nameZh: '圣殿庇佑', descZh: '丝血锁血冷却减半，触发后立刻获得 5 秒超载', maxStacks: 1 },
];

export const MT_BOON_MAP: Record<MtBoonId, MtBoonSpec> = Object.fromEntries(
    MT_BOONS.map((b) => [b.id, b])
) as Record<MtBoonId, MtBoonSpec>;

/** 6 Super-Weapon Evolutions unlocked mid-run (Wave 7+) when matching Skill + Boon archetype stacks align! */
export const MT_EVOLUTIONS: readonly MtEvolutionSpec[] = [
    { id: 'evo_solar_corona', nameZh: '超武·日冕火轮', descZh: '烈焰圣环触发双段火波，旋转法球附带爆炸炽焰！', accentHex: '#F97316', reqSkill: 'flame_ring', reqArchetype: 'flame', reqBoonStacks: 2 },
    { id: 'evo_absolute_zero', nameZh: '超武·绝对零度', descZh: '寒霜护盾翻倍，所有冰火裂变必定造成 2.4× 粉碎重击！', accentHex: '#38BDF8', reqSkill: 'frost_dome', reqArchetype: 'frost', reqBoonStacks: 2 },
    { id: 'evo_astral_prism', nameZh: '超武·星穹棱镜', descZh: '主法弹额外 +2 多重发射与 +2 弹射，弹幕铺满全屏！', accentHex: '#C084FC', reqSkill: 'arcane_orbs', reqArchetype: 'arcane', reqBoonStacks: 2 },
    { id: 'evo_aegis_fortress', nameZh: '超武·永恒圣堡', descZh: '每波结束自动充满 45% 圣盾，护甲上限突破至 80%！', accentHex: '#2DD4BF', reqSkill: 'bastion_wall', reqArchetype: 'frost', reqBoonStacks: 2 },
    { id: 'evo_midas_spire', nameZh: '超武·炼金圣塔', descZh: '金币与灵魂收益 +55%，每波额外白嫖 2 级局内强化！', accentHex: '#FACC15', reqSkill: 'gold_fountain', reqArchetype: 'economy', reqBoonStacks: 2 },
    { id: 'evo_storm_judgment', nameZh: '超武·苍穹雷狱', descZh: '暴击与落陨同时引动全屏天雷链，首领伤害 +50%！', accentHex: '#F43F5E', reqSkill: 'sky_meteor', reqArchetype: 'arcane', reqBoonStacks: 2 },
];

export const MT_EVOLUTION_MAP: Record<MtEvolutionId, MtEvolutionSpec> = Object.fromEntries(
    MT_EVOLUTIONS.map((e) => [e.id, e])
) as Record<MtEvolutionId, MtEvolutionSpec>;

export const MT_SKINS: readonly MtSkinSpec[] = [
    { id: 'arcane_violet', nameZh: '星穹学徒', descZh: '经典深紫星穹法袍与奥术秘杖', robeHex: '#6D28D9', trimHex: '#FACC15', eyeHex: '#FF4D6D', staffHex: '#E879F9', tintHex: '#FFFFFF', unlockSouls: 0, bonusLabelZh: '默认外观' },
    { id: 'solar_archmage', nameZh: '烈阳大法师', descZh: '炽炎赤金战袍，挥洒日冕火环', robeHex: '#DC2626', trimHex: '#FDE047', eyeHex: '#FEF08A', staffHex: '#FB923C', tintHex: '#FF9E80', unlockSouls: 180, bonusLabelZh: '法术伤害 +8%' },
    { id: 'frost_oracle', nameZh: '凛冬星谕者', descZh: '极地霜蓝长袍，自带寒晶法环', robeHex: '#0284C7', trimHex: '#E0F2FE', eyeHex: '#67E8F9', staffHex: '#38BDF8', tintHex: '#9CE6FF', unlockSouls: 420, bonusLabelZh: '护盾与生命 +12%' },
    { id: 'emerald_druid', nameZh: '翡翠森语者', descZh: '生命绿金法袍，自然灵流环绕', robeHex: '#059669', trimHex: '#A7F3D0', eyeHex: '#4ADE80', staffHex: '#34D399', tintHex: '#96F7C8', unlockSouls: 750, bonusLabelZh: '金币与回血 +12%' },
    { id: 'celestial_gold', nameZh: '苍穹圣主', descZh: '鎏金曜石冕服，星辰环绕贤者', robeHex: '#1E293B', trimHex: '#F59E0B', eyeHex: '#FDE047', staffHex: '#FBBF24', tintHex: '#FFE48F', unlockSouls: 1400, bonusLabelZh: '灵魂收益 +15%' },
    { id: 'void_sovereign', nameZh: '虚空星帝', descZh: '深渊暗紫圣袍，S1 季票巅峰限定', robeHex: '#3B0764', trimHex: '#E879F9', eyeHex: '#F43F5E', staffHex: '#C084FC', tintHex: '#D8B4FE', unlockSouls: 2600, bonusLabelZh: '全伤+10% · 魂+10%' },
];

export const MT_SKIN_MAP: Record<MtSkinId, MtSkinSpec> = Object.fromEntries(
    MT_SKINS.map((s) => [s.id, s])
) as Record<MtSkinId, MtSkinSpec>;

export const MT_SPIRE_SKINS: readonly MtSpireSkinSpec[] = [
    { id: 'stone_keep', nameZh: '经典石砌魔塔', descZh: '坚固厚重的青灰石堡与蓝金盾徽', stoneHex: '#64748B', accentHex: '#EAB308', glowHex: '#FB923C', unlockGems: 0, bonusLabelZh: '默认城堡' },
    { id: 'sun_citadel', nameZh: '黄金日冕神殿', descZh: '曜金神殿壁垒，自带暖金光柱', stoneHex: '#D97706', accentHex: '#FEF08A', glowHex: '#FACC15', unlockGems: 220, bonusLabelZh: '初始金币 +30' },
    { id: 'glacier_bastion', nameZh: '极寒晶玉尖塔', descZh: '通透冰晶石塔，开局附带护盾', stoneHex: '#0284C7', accentHex: '#BAE6FD', glowHex: '#38BDF8', unlockGems: 360, bonusLabelZh: '开局护盾 +15%' },
    { id: 'astral_obelisk', nameZh: '星穹虚空圣殿', descZh: '黑曜石浮空秘塔，星环共鸣增幅', stoneHex: '#4C1D95', accentHex: '#E879F9', glowHex: '#C084FC', unlockGems: 540, bonusLabelZh: '法术冷却 -6%' },
];

export const MT_SPIRE_SKIN_MAP: Record<MtSpireSkinId, MtSpireSkinSpec> = Object.fromEntries(
    MT_SPIRE_SKINS.map((s) => [s.id, s])
) as Record<MtSpireSkinId, MtSpireSkinSpec>;

export const MT_ACHIEVEMENTS: readonly MtAchievementSpec[] = [
    { id: 'first_wave_5', nameZh: '初守星塔', descZh: '单局抵御至第 5 波', rewardGems: 35 },
    { id: 'boss_slayer_1', nameZh: '首领克星', descZh: '累计击败 1 名世界首领', rewardGems: 50 },
    { id: 'boss_slayer_10', nameZh: '十斩巨兽', descZh: '累计击败 10 名世界首领', rewardGems: 110 },
    { id: 'boss_slayer_50', nameZh: '弑神统帅', descZh: '累计击败 50 名世界首领', rewardGems: 220 },
    { id: 'world_2_unlock', nameZh: '踏入沙峡', descZh: '解锁世界 2 · 黄金沙峡', rewardGems: 60 },
    { id: 'world_3_unlock', nameZh: '凛冬远征', descZh: '解锁世界 3 · 凛冬冻土', rewardGems: 100 },
    { id: 'world_4_unlock', nameZh: '直面虚空', descZh: '解锁世界 4 · 星穹裂隙', rewardGems: 160 },
    { id: 'skill_tree_5', nameZh: '奥术启蒙', descZh: '技能树累计点亮 5 级', rewardGems: 45 },
    { id: 'skill_tree_20', nameZh: '魔导宗师', descZh: '技能树累计点亮 20 级', rewardGems: 120 },
    { id: 'workshop_20', nameZh: '圣殿工匠', descZh: '永久工坊累计强化 20 级', rewardGems: 90 },
    { id: 'rune_collector_5', nameZh: '符文收藏家', descZh: '解锁 5 种不同的魔导符文', rewardGems: 60 },
    { id: 'rune_collector_12', nameZh: '星纹博学者', descZh: '解锁 12 种不同的魔导符文', rewardGems: 150 },
    { id: 'evolution_first', nameZh: '超武觉醒', descZh: '局内觉醒任意 1 项超武进化', rewardGems: 80 },
    { id: 'daily_challenger', nameZh: '每日试炼者', descZh: '完成 1 局每日同种挑战', rewardGems: 65 },
    { id: 'boss_rush_clear', nameZh: '四王制霸', descZh: '通关首领车轮战（击败全部4王）', rewardGems: 180 },
    { id: 'wave_25_survivor', nameZh: '不朽堡垒', descZh: '任意世界抵御至第 25 波', rewardGems: 150 },
];

export const MT_ACHIEVEMENT_MAP: Record<MtAchievementId, MtAchievementSpec> = Object.fromEntries(
    MT_ACHIEVEMENTS.map((a) => [a.id, a])
) as Record<MtAchievementId, MtAchievementSpec>;

/** S1 Free 15-Tier Season Pass (100% Free Pure IAA, zero paywall!). */
export const MT_SEASON_TIERS: readonly MtSeasonTierSpec[] = [
    { tier: 1, xpRequired: 30, rewardKind: 'gems', rewardAmount: 45, labelZh: '45 绿宝石' },
    { tier: 2, xpRequired: 70, rewardKind: 'souls', rewardAmount: 80, labelZh: '80 灵魂' },
    { tier: 3, xpRequired: 120, rewardKind: 'gems', rewardAmount: 60, labelZh: '60 绿宝石' },
    { tier: 4, xpRequired: 180, rewardKind: 'souls', rewardAmount: 140, labelZh: '140 灵魂' },
    { tier: 5, xpRequired: 260, rewardKind: 'gems', rewardAmount: 90, labelZh: '90 绿宝石' },
    { tier: 6, xpRequired: 350, rewardKind: 'souls', rewardAmount: 220, labelZh: '220 灵魂' },
    { tier: 7, xpRequired: 460, rewardKind: 'gems', rewardAmount: 110, labelZh: '110 绿宝石' },
    { tier: 8, xpRequired: 580, rewardKind: 'spire_skin', rewardAmount: 1, rewardId: 'sun_citadel', labelZh: '城堡·日冕神殿' },
    { tier: 9, xpRequired: 720, rewardKind: 'souls', rewardAmount: 360, labelZh: '360 灵魂' },
    { tier: 10, xpRequired: 880, rewardKind: 'gems', rewardAmount: 150, labelZh: '150 绿宝石' },
    { tier: 11, xpRequired: 1060, rewardKind: 'souls', rewardAmount: 520, labelZh: '520 灵魂' },
    { tier: 12, xpRequired: 1260, rewardKind: 'gems', rewardAmount: 200, labelZh: '200 绿宝石' },
    { tier: 13, xpRequired: 1480, rewardKind: 'souls', rewardAmount: 750, labelZh: '750 灵魂' },
    { tier: 14, xpRequired: 1720, rewardKind: 'gems', rewardAmount: 260, labelZh: '260 绿宝石' },
    { tier: 15, xpRequired: 2000, rewardKind: 'skin', rewardAmount: 1, rewardId: 'void_sovereign', labelZh: '限定·虚空星帝' },
];

export function getTodayDayKey(nowMs = Date.now()): string {
    const d = new Date(nowMs);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

export function getDailySeedFromDayKey(dayKey: string): number {
    let h = 2166136261;
    for (let i = 0; i < dayKey.length; i++) {
        h ^= dayKey.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return Math.abs(h % 2147483640) + 7;
}

export function createDailyQuests(): MtDailyQuestState[] {
    return [
        { id: 'q_slay', titleZh: '今日击退 60 名入侵魔物', target: 60, progress: 0, rewardGems: 45, rewardSouls: 30, claimed: false },
        { id: 'q_boss', titleZh: '今日击败 2 名世界首领', target: 2, progress: 0, rewardGems: 65, rewardSouls: 50, claimed: false },
        { id: 'q_upgrade', titleZh: '局内累计完成 25 次强化', target: 25, progress: 0, rewardGems: 40, rewardSouls: 25, claimed: false },
    ];
}

export function createZeroAdCounts(): Record<MtAdSlotId, number> {
    return {
        revive: 0,
        run_double: 0,
        offline_double: 0,
        daily_supply: 0,
        lab_speedup: 0,
        boon_reroll: 0,
    };
}

export function createDefaultMtProfile(nowMs = Date.now()): MtProfileData {
    const workshopLevels = Object.fromEntries(MT_WORKSHOP.map((w) => [w.id, 0])) as Record<MtWorkshopId, number>;
    const skillLevels = Object.fromEntries(MT_SKILLS.map((s) => [s.id, 0])) as Record<MtSkillId, number>;
    const runeLevels = Object.fromEntries(MT_RUNES.map((r) => [r.id, 0])) as Record<MtRuneId, number>;
    const runeCopies = Object.fromEntries(MT_RUNES.map((r) => [r.id, 0])) as Record<MtRuneId, number>;
    const labLevels = Object.fromEntries(MT_LABS.map((l) => [l.id, 0])) as Record<MtLabId, number>;

    runeLevels.rune_damage = 1;
    runeCopies.rune_damage = 0;
    skillLevels.flame_ring = 1;

    const today = getTodayDayKey(nowMs);
    return {
        souls: 25,
        gems: 65,
        totalSoulsSpent: 0,
        profileRevision: 1,
        totalBossKills: 0,
        totalEnemiesSlain: 0,
        totalRuns: 0,
        selectedWorld: 0,
        selectedAscension: 0,
        maxAscensionUnlocked: 0,
        bestWaveByWorld: [0, 0, 0, 0],
        bestDailyDay: '',
        bestDailyWave: 0,
        bestBossRushSec: 0,
        workshopLevels,
        skillLevels,
        runeLevels,
        runeCopies,
        equippedRunes: ['rune_damage'],
        runePresets: [['rune_damage'], ['rune_damage'], ['rune_damage']],
        activeRunePreset: 0,
        unlockedRuneSlots: 3,
        runePityRare: 0,
        runePityEpic: 0,
        labLevels,
        labSlotsUnlocked: 1,
        labQueue: [],
        unlockedSkins: ['arcane_violet'],
        equippedSkin: 'arcane_violet',
        unlockedSpireSkins: ['stone_keep'],
        equippedSpireSkin: 'stone_keep',
        achievements: [],
        seasonXp: 0,
        seasonClaimedTiers: [],
        dailyQuestDay: today,
        dailyQuests: createDailyQuests(),
        dailySupplyDay: '',
        adDailyDay: today,
        adDailyCounts: createZeroAdCounts(),
        autoBuyEnabled: false,
        autoBuyPreset: 'balanced',
        audioMuted: false,
        audioBgmVol: 0.75,
        audioSfxVol: 0.85,
        shakeEnabled: true,
        qualityPref: 'auto',
        locale: 'zh',
        privacyAccepted: false,
        privacyVersion: 0,
        onboardingDone: false,
        playerTag: '星穹守护者',
        lastActiveMs: nowMs,
        lastMonotonicWallMs: nowMs,
    };
}

export function normalizeMtProfile(raw: Partial<MtProfileData> | null | undefined, nowMs = Date.now()): MtProfileData {
    const base = createDefaultMtProfile(nowMs);
    if (!raw) return base;
    const rawEquipped = Array.isArray(raw.equippedRunes)
        ? raw.equippedRunes.filter((id): id is MtRuneId => Boolean(MT_RUNE_MAP[id as MtRuneId]))
        : base.equippedRunes;
    const rawPresets = Array.isArray(raw.runePresets) && raw.runePresets.length === 3
        ? (raw.runePresets.map((arr) =>
              Array.isArray(arr) ? arr.filter((id): id is MtRuneId => Boolean(MT_RUNE_MAP[id as MtRuneId])) : rawEquipped.slice()
          ) as [MtRuneId[], MtRuneId[], MtRuneId[]])
        : ([rawEquipped.slice(), rawEquipped.slice(), rawEquipped.slice()] as [MtRuneId[], MtRuneId[], MtRuneId[]]);

    const p: MtProfileData = {
        ...base,
        ...raw,
        bestWaveByWorld: [0, 1, 2, 3].map((i) => Math.max(0, Number(raw.bestWaveByWorld?.[i] ?? 0))),
        workshopLevels: { ...base.workshopLevels, ...(raw.workshopLevels ?? {}) },
        skillLevels: { ...base.skillLevels, ...(raw.skillLevels ?? {}) },
        runeLevels: { ...base.runeLevels, ...(raw.runeLevels ?? {}) },
        runeCopies: { ...base.runeCopies, ...(raw.runeCopies ?? {}) },
        labLevels: { ...base.labLevels, ...(raw.labLevels ?? {}) },
        equippedRunes: rawEquipped,
        runePresets: rawPresets,
        labQueue: Array.isArray(raw.labQueue) ? raw.labQueue : [],
        unlockedSkins: Array.isArray(raw.unlockedSkins) && raw.unlockedSkins.length > 0 ? raw.unlockedSkins : base.unlockedSkins,
        unlockedSpireSkins:
            Array.isArray(raw.unlockedSpireSkins) && raw.unlockedSpireSkins.length > 0
                ? raw.unlockedSpireSkins
                : base.unlockedSpireSkins,
        achievements: Array.isArray(raw.achievements) ? raw.achievements : [],
        seasonClaimedTiers: Array.isArray(raw.seasonClaimedTiers) ? raw.seasonClaimedTiers : [],
        dailyQuests: Array.isArray(raw.dailyQuests) && raw.dailyQuests.length === 3 ? raw.dailyQuests : base.dailyQuests,
        adDailyCounts: { ...createZeroAdCounts(), ...(raw.adDailyCounts ?? {}) },
    };
    const today = getTodayDayKey(nowMs);
    if (p.dailyQuestDay !== today) {
        p.dailyQuestDay = today;
        p.dailyQuests = createDailyQuests();
    }
    if (p.adDailyDay !== today) {
        p.adDailyDay = today;
        p.adDailyCounts = createZeroAdCounts();
    }
    p.selectedWorld = Math.max(0, Math.min(MT_WORLDS.length - 1, Math.floor(p.selectedWorld)));
    p.maxAscensionUnlocked = Math.max(0, Math.min(MT_MAX_ASCENSION, Math.floor(p.maxAscensionUnlocked || 0)));
    p.selectedAscension = Math.max(0, Math.min(p.maxAscensionUnlocked, Math.floor(p.selectedAscension || 0)));
    p.unlockedRuneSlots = Math.max(3, Math.min(6, Math.floor(p.unlockedRuneSlots)));
    p.activeRunePreset = p.activeRunePreset === 1 || p.activeRunePreset === 2 ? p.activeRunePreset : 0;
    p.labSlotsUnlocked = Math.max(1, Math.min(2, Math.floor(p.labSlotsUnlocked)));
    p.profileRevision = Math.max(1, Math.floor(Number(p.profileRevision) || 1));
    p.totalSoulsSpent = Math.max(0, Math.floor(Number(p.totalSoulsSpent) || 0));
    p.audioBgmVol = Math.max(0, Math.min(1, Number.isFinite(p.audioBgmVol) ? p.audioBgmVol : 0.75));
    p.audioSfxVol = Math.max(0, Math.min(1, Number.isFinite(p.audioSfxVol) ? p.audioSfxVol : 0.85));
    p.shakeEnabled = p.shakeEnabled !== false;
    p.qualityPref =
        p.qualityPref === 'high' || p.qualityPref === 'medium' || p.qualityPref === 'low' ? p.qualityPref : 'auto';
    p.locale = p.locale === 'en' ? 'en' : 'zh';
    p.autoBuyPreset =
        p.autoBuyPreset === 'attack' || p.autoBuyPreset === 'defense' || p.autoBuyPreset === 'economy'
            ? p.autoBuyPreset
            : 'balanced';
    p.onboardingDone = Boolean(p.onboardingDone);
    p.privacyAccepted = Boolean(p.privacyAccepted);
    // Monotonic clock anchor prevents backward-clock tampering
    if (!Number.isFinite(p.lastMonotonicWallMs) || p.lastMonotonicWallMs <= 0) {
        p.lastMonotonicWallMs = nowMs;
    }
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

export function getWorkshopSoulCost(profile: MtProfileData, wsId: MtWorkshopId): number {
    const spec = MT_WORKSHOP_MAP[wsId];
    const lv = profile.workshopLevels[wsId] ?? 0;
    const raw = spec.baseSoulCost * Math.pow(spec.costGrowth, lv);
    const discount = Math.min(0.32, (profile.labLevels.lab_workshop_disc ?? 0) * 0.04);
    return Math.max(6, Math.round(raw * (1 - discount)));
}

export function getSkillSoulCost(profile: MtProfileData, skillId: MtSkillId): number {
    const spec = MT_SKILL_MAP[skillId];
    const lv = profile.skillLevels[skillId] ?? 0;
    const raw = spec.baseSoulCost * Math.pow(spec.costMult, lv);
    const discount = Math.min(0.35, (profile.labLevels.lab_bargain ?? 0) * 0.05);
    return Math.max(8, Math.round(raw * (1 - discount)));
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
    return Math.max(20, Math.round((spec.baseDurationSec * Math.pow(spec.durationMult, lv)) / speedMult));
}

export function getRuneCopiesNeeded(level: number): number {
    if (level <= 0) return 1;
    if (level < RUNE_UPGRADE_REQ.length) return RUNE_UPGRADE_REQ[level];
    return 25 + (level - RUNE_UPGRADE_REQ.length + 1) * 10;
}

export function getAdRemainingToday(profile: MtProfileData, slot: MtAdSlotId, nowMs = Date.now()): number {
    const today = getTodayDayKey(nowMs);
    if (profile.adDailyDay !== today) {
        profile.adDailyDay = today;
        profile.adDailyCounts = createZeroAdCounts();
    }
    const cap = MT_AD_DAILY_CAPS[slot] ?? 3;
    const used = profile.adDailyCounts[slot] ?? 0;
    return Math.max(0, cap - used);
}

export function consumeAdQuota(profile: MtProfileData, slot: MtAdSlotId, nowMs = Date.now()): boolean {
    if (getAdRemainingToday(profile, slot, nowMs) <= 0) return false;
    profile.adDailyCounts[slot] = (profile.adDailyCounts[slot] ?? 0) + 1;
    profile.profileRevision++;
    return true;
}

export function formatCompactNumber(v: number): string {
    if (!Number.isFinite(v)) return '0';
    const abs = Math.abs(v);
    if (abs >= 1_000_000) return `${(v / 1_000_000).toFixed(2)}M`;
    if (abs >= 10_000) return `${(v / 1_000).toFixed(1)}K`;
    if (abs >= 1_000) return `${(v / 1_000).toFixed(2)}K`;
    return `${Math.round(v)}`;
}

/** Lightweight ZH/EN helper for commercial localization across HUD & modals. */
export function mtText(locale: MtLocale, zh: string, en: string): string {
    return locale === 'en' ? en : zh;
}
