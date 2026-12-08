/**
 * Data-driven Single-Player Roguelite & Safe House configuration for:
 * 《暗夜街区双枪 / Midnight Rescue》
 *
 * Includes:
 * - 5 escalating Midnight Districts (lighting tint, horde weights, collateral multiplier, payout bonus)
 * - 4 unlockable Akimbo weapons
 * - 12 Soul Boons across 4 distinct playstyles (Precision / Soul / Barrage / Outlaw)
 * - 4 Safe House permanent upgrades & local save schema
 */

import type { WeeklyMedalRank } from '../framework/mvp/Stage9Endgame';
import type { ZrRelicId } from '../framework/mvp/Stage10Content';
import { createDefaultSeasonState, type SeasonPassState } from '../framework/mvp/Stage12Social';

export type ZrBiomeId = 'suburbs' | 'neon_plaza' | 'cargo_docks' | 'hospital_lot' | 'subway_yard' | 'zero_reactor';

export type ZrBossVariant = 'juggernaut' | 'plague_queen' | 'voltaic_warden' | 'driller';

export type ZrMissionKind = 'rescue' | 'holdout' | 'hive_purge' | 'convoy';

export type ZrContractId = 'strict_insurance' | 'blood_speed' | 'iron_night';

export interface ZrContractSpec {
    id: ZrContractId;
    name: string;
    shortTag: string;
    desc: string;
    bonusMult: number;
    color: string;
}

export const ZR_CONTRACTS: readonly ZrContractSpec[] = [
    {
        id: 'strict_insurance',
        name: '零容忍红线',
        shortTag: '50%红线',
        desc: '街区误伤红线收紧至 50%，结算保险金 +40%',
        bonusMult: 0.4,
        color: '#FACC15',
    },
    {
        id: 'blood_speed',
        name: '极速狂潮',
        shortTag: '疾速潮',
        desc: '全体丧尸移速 +22%，结算保险金 +40%',
        bonusMult: 0.4,
        color: '#F43F5E',
    },
    {
        id: 'iron_night',
        name: '孤狼绝境',
        shortTag: '75%血量',
        desc: '开局生命上限压至 75%，结算保险金 +40%',
        bonusMult: 0.4,
        color: '#A855F7',
    },
];

export type ZrEvolutionId =
    | 'evo_judgment'
    | 'evo_tempest'
    | 'evo_reaper'
    | 'evo_hellfire'
    | 'evo_mjolnir'
    | 'evo_cryonova'
    | 'evo_zerok'
    | 'evo_phantom';

export interface ZrEvolutionSpec {
    id: ZrEvolutionId;
    weapon: ZrWeaponId;
    boon: ZrBoonId;
    minStacks: number;
    name: string;
    shortTag: string;
    desc: string;
    color: string;
}

export const ZR_EVOLUTIONS: readonly ZrEvolutionSpec[] = [
    {
        id: 'evo_judgment',
        weapon: 'akimbo_9mm',
        boon: 'zero_coll_crit',
        minStacks: 2,
        name: '裁决双鹰 · JUDGMENT',
        shortTag: '超武·裁决',
        desc: '零车体误伤 + 必穿2体 + 暴击伤害 +45%',
        color: '#38BDF8',
    },
    {
        id: 'evo_tempest',
        weapon: 'twin_smg',
        boon: 'fire_rate_up',
        minStacks: 2,
        name: '风暴加特林 · TEMPEST',
        shortTag: '超武·风暴',
        desc: '双枪射速再飙 +45%，每枪发射双发弹幕风暴',
        color: '#C084FC',
    },
    {
        id: 'evo_reaper',
        weapon: 'soul_revolver',
        boon: 'pierce_round',
        minStacks: 2,
        name: '死神点名 · REAPER',
        shortTag: '超武·死神',
        desc: '穿透 4 体 + 对半血以下精英触发 +60% 斩杀暴击',
        color: '#FACC15',
    },
    {
        id: 'evo_hellfire',
        weapon: 'sawed_shotgun',
        boon: 'crit_boom',
        minStacks: 2,
        name: '地狱火双管 · HELLFIRE',
        shortTag: '超武·地狱火',
        desc: '7 弹片扇形轰击，每次命中引爆高伤烈焰溅射',
        color: '#F97316',
    },
    {
        id: 'evo_mjolnir',
        weapon: 'arc_taser',
        boon: 'nova_chain',
        minStacks: 2,
        name: '雷神网链 · MJOLNIR',
        shortTag: '超武·雷神',
        desc: '高压电链跃迁至 5 名丧尸，瞬碎全部防爆盾',
        color: '#22D3EE',
    },
    {
        id: 'evo_cryonova',
        weapon: 'plasma_gl',
        boon: 'frost_nova',
        minStacks: 1,
        name: '极寒聚变 · CRYO-NOVA',
        shortTag: '超武·极寒',
        desc: '4.6m 极寒爆破范围，附带 2.5s 群体冻伤减速',
        color: '#F472B6',
    },
    {
        id: 'evo_zerok',
        weapon: 'cryo_beam',
        boon: 'frost_nova',
        minStacks: 1,
        name: '绝对零度 · ZERO-K',
        shortTag: '超武·零度',
        desc: '冰冻击杀引爆 4.8m 连锁冰霜碎裂新星',
        color: '#67E8F9',
    },
    {
        id: 'evo_phantom',
        weapon: 'void_chakram',
        boon: 'rubber_ricochet',
        minStacks: 1,
        name: '虚空轮舞 · PHANTOM',
        shortTag: '超武·轮舞',
        desc: '双飞刃自动弹射 6 次，暴击伤害 +50%',
        color: '#E879F9',
    },
];

export type ZrWeaponId =
    | 'akimbo_9mm'
    | 'twin_smg'
    | 'soul_revolver'
    | 'sawed_shotgun'
    | 'arc_taser'
    | 'plasma_gl'
    | 'cryo_beam'
    | 'void_chakram';

export type ZrBranchSlot = 'A' | 'B' | 'C';

export interface ZrWeaponBranchSpec {
    slot: ZrBranchSlot;
    id: string;
    name: string;
    shortTag: string;
    desc: string;
    accentColor: string;
    damageMult?: number;
    fireRateMult?: number;
    pelletsOverride?: number;
    spreadOverride?: number;
    extraPierce?: number;
    collateralMultOverride?: number;
    extraCritMult?: number;
    bossDmgMult?: number;
    killFlameRadius?: number;
    killBonusSoul?: number;
    extraChains?: number;
    extraAoe?: number;
    chillDmgMult?: number;
    extraBounces?: number;
    shatterShields?: boolean;
    cryoChill?: boolean;
    vortexPullRadius?: number;
    killHealHp?: number;
}

export type ZrOperatorId = 'warden' | 'reaper' | 'medic' | 'engineer' | 'zero_k';

export interface ZrOperatorSpec {
    id: ZrOperatorId;
    name: string;
    nameEn: string;
    roleTag: string;
    cost: number;
    color: string;
    passiveDesc: string;
    passiveDescEn: string;
    maxHpBonus: number;
    moveSpeedMult: number;
    dashCdMult: number;
    rescueSpeedMult: number;
    collateralMult: number;
    startSoulBonus: number;
    gadgetRateMult: number;
    gadgetDurMult: number;
}

export const ZR_OPERATORS: readonly ZrOperatorSpec[] = [
    {
        id: 'warden',
        name: '特勤 · WARDEN',
        nameEn: 'WARDEN',
        roleTag: '稳健执法',
        cost: 0,
        color: '#38BDF8',
        passiveDesc: '车体误伤 -25%，灵魂营救 +12%',
        passiveDescEn: 'Collateral -25%, Soul Rescue +12%',
        maxHpBonus: 0,
        moveSpeedMult: 1.0,
        dashCdMult: 1.0,
        rescueSpeedMult: 1.12,
        collateralMult: 0.75,
        startSoulBonus: 0,
        gadgetRateMult: 1.0,
        gadgetDurMult: 1.0,
    },
    {
        id: 'reaper',
        name: '幽影 · REAPER',
        nameEn: 'REAPER',
        roleTag: '暴击刺客',
        cost: 240,
        color: '#E879F9',
        passiveDesc: '移速+15% · 闪避-25%，暴伤+30% 穿+1',
        passiveDescEn: 'Spd+15% · Dash-25%, Crit+30% Pierce',
        maxHpBonus: 0,
        moveSpeedMult: 1.15,
        dashCdMult: 0.75,
        rescueSpeedMult: 1.0,
        collateralMult: 1.0,
        startSoulBonus: 0,
        gadgetRateMult: 1.0,
        gadgetDurMult: 1.0,
    },
    {
        id: 'medic',
        name: '医疗官 · MEDIC',
        nameEn: 'MEDIC',
        roleTag: '极速援护',
        cost: 300,
        color: '#4ADE80',
        passiveDesc: '生命+30 · 营救+50%，救魂回18+寒冰',
        passiveDescEn: '+30 HP · Save+50%, Heal+18 & Frost',
        maxHpBonus: 30,
        moveSpeedMult: 1.04,
        dashCdMult: 0.95,
        rescueSpeedMult: 1.5,
        collateralMult: 0.9,
        startSoulBonus: 4,
        gadgetRateMult: 1.0,
        gadgetDurMult: 1.15,
    },
    {
        id: 'engineer',
        name: '工兵 · ENGINEER',
        nameEn: 'ENGINEER',
        roleTag: '炮塔僚机',
        cost: 360,
        color: '#FACC15',
        passiveDesc: '开局 +15 灵魂，炮塔僚机+35%速/+40%时',
        passiveDescEn: '+15 Start Soul, Turret +35%/+40%',
        maxHpBonus: 10,
        moveSpeedMult: 1.0,
        dashCdMult: 0.92,
        rescueSpeedMult: 1.1,
        collateralMult: 0.9,
        startSoulBonus: 15,
        gadgetRateMult: 1.35,
        gadgetDurMult: 1.4,
    },
    {
        id: 'zero_k',
        name: '零号 · ZERO-K',
        nameEn: 'ZERO-K',
        roleTag: '低温精准',
        cost: 420,
        color: '#22D3EE',
        passiveDesc: '生命+20 · 闪避-15%，车损-20% 营救+25%',
        passiveDescEn: '+20 HP · Dash-15%, Coll-20% Save+25%',
        maxHpBonus: 20,
        moveSpeedMult: 1.08,
        dashCdMult: 0.85,
        rescueSpeedMult: 1.25,
        collateralMult: 0.8,
        startSoulBonus: 10,
        gadgetRateMult: 1.15,
        gadgetDurMult: 1.2,
    },
];

export type ZrBoonArchetype = 'precision' | 'soul' | 'barrage' | 'outlaw';

export type ZrBoonId =
    | 'zero_coll_crit'
    | 'pierce_round'
    | 'rubber_ricochet'
    | 'nova_chain'
    | 'soul_magnet'
    | 'frost_nova'
    | 'fire_rate_up'
    | 'dash_barrage'
    | 'crit_boom'
    | 'reckless_fury'
    | 'vamp_combo'
    | 'vital_shield';

export type ZrUpgradeId = 'maxHp' | 'startSoul' | 'dashCd' | 'insurance';

export interface ZrWeaponSpec {
    id: ZrWeaponId;
    name: string;
    shortTag: string;
    cost: number;
    damage: number;
    fireRate: number;
    pellets: number;
    spread: number;
    pierce: number;
    bulletSpeed: number;
    collateralMult: number;
    knockback: number;
    accentColor: string;
    desc: string;
    dmgRating: number;
    spdRating: number;
    magSize: number;
    reloadSec: number;
    bloomPerShot: number;
    noiseRadius: number;
    specialTag?: string;
    chainTargets?: number;
    aoeRadius?: number;
    cryoChill?: boolean;
    autoRicochet?: number;
}

export interface ZrDistrictSpec {
    index: number;
    id: string;
    name: string;
    subtitle: string;
    targetSouls: number;
    timeLimit: number;
    baseReward: number;
    collateralMult: number;
    maxZombies: number;
    spawnInterval: number;
    bomberWeight: number;
    shieldWeight: number;
    runnerWeight: number;
    bruteWeight: number;
    clearHex: string;
    ambientHex: string;
    fogHex: string;
    moonHex: string;
}

export interface ZrBoonSpec {
    id: ZrBoonId;
    archetype: ZrBoonArchetype;
    name: string;
    tag: string;
    desc: string;
    shortStat: string;
    color: string;
    maxStacks: number;
}

export interface ZrUpgradeSpec {
    id: ZrUpgradeId;
    name: string;
    shortLabel: string;
    maxLevel: number;
    costs: readonly number[];
    perLevelDesc: string;
    shortStat: string;
    color: string;
}

export interface ZrProfileUpgrades {
    maxHp: number;
    startSoul: number;
    dashCd: number;
    insurance: number;
}

export type ZrSkinId = 'cobalt_ops' | 'blood_moon' | 'toxic_bio' | 'cyber_violet' | 'gilded_reaper';

export interface ZrSkinSpec {
    id: ZrSkinId;
    name: string;
    shortTag: string;
    cost: number;
    coatHex: string;
    laserHex: string;
    haloHex: string;
}

export const ZR_SKINS: readonly ZrSkinSpec[] = [
    { id: 'cobalt_ops', name: '钴蓝特勤', shortTag: 'COBALT', cost: 0, coatHex: '#3B82F6', laserHex: '#38BDF8', haloHex: '#38BDF8' },
    { id: 'blood_moon', name: '血月猎手', shortTag: 'CRIMSON', cost: 220, coatHex: '#991B1B', laserHex: '#F43F5E', haloHex: '#FB7185' },
    { id: 'toxic_bio', name: '生化酸毒', shortTag: 'VENOM', cost: 320, coatHex: '#365314', laserHex: '#84CC16', haloHex: '#A3E635' },
    { id: 'cyber_violet', name: '赛博魅影', shortTag: 'PHANTOM', cost: 420, coatHex: '#581C87', laserHex: '#C084FC', haloHex: '#E879F9' },
    { id: 'gilded_reaper', name: '鎏金死神', shortTag: 'PRESTIGE', cost: 600, coatHex: '#18181B', laserHex: '#FACC15', haloHex: '#FEF08A' },
];

export type ZrAchievementId =
    | 'first_extract'
    | 'zero_collateral'
    | 'vip_hunter'
    | 'evo_master'
    | 'contract_daredevil'
    | 'hive_breaker'
    | 'endless_survivor'
    | 'juggernaut_down';

export interface ZrAchievementSpec {
    id: ZrAchievementId;
    name: string;
    desc: string;
    rewardCredits: number;
    color: string;
}

export const ZR_ACHIEVEMENTS: readonly ZrAchievementSpec[] = [
    { id: 'first_extract', name: '暗夜撤离', desc: '成功撤离任意暗夜街区', rewardCredits: 80, color: '#4ADE80' },
    { id: 'zero_collateral', name: '零误伤神枪手', desc: '误伤低于 5% 完成撤离', rewardCredits: 160, color: '#38BDF8' },
    { id: 'vip_hunter', name: '血月赏金猎人', desc: '血月加时营救金色 VIP 灵魂', rewardCredits: 180, color: '#FACC15' },
    { id: 'evo_master', name: '双枪超武觉醒', desc: '局内合成任意双枪超武进化', rewardCredits: 180, color: '#22D3EE' },
    { id: 'contract_daredevil', name: '三重绝命契约', desc: '携 3 项风险契约完成撤离', rewardCredits: 260, color: '#F43F5E' },
    { id: 'hive_breaker', name: '血巢净化者', desc: '完成一次清剿血巢生态任务', rewardCredits: 180, color: '#FB923C' },
    { id: 'endless_survivor', name: '深渊行者', desc: '无尽撤离突破第 8 街区', rewardCredits: 240, color: '#C084FC' },
    { id: 'juggernaut_down', name: '暴君猎手', desc: '击败暗夜畸变巨兽 BOSS', rewardCredits: 220, color: '#F59E0B' },
];

export interface ZrProfileData {
    soulCredits: number;
    unlockedWeapons: ZrWeaponId[];
    equippedWeapon: ZrWeaponId;
    upgrades: ZrProfileUpgrades;
    bestDistrict: number;
    bestEndlessDistrict: number;
    bestCombo: number;
    totalSoulsSaved: number;
    runsCompleted: number;
    equippedSkin: ZrSkinId;
    unlockedSkins: ZrSkinId[];
    achievements: ZrAchievementId[];
    bestBossRushSec?: number | null;
    weeklyBestScore?: Record<string, number>;
    weeklyBestMedal?: Record<string, WeeklyMedalRank>;
    weaponBranches?: Partial<Record<ZrWeaponId, ZrBranchSlot>>;
    equippedOperator?: ZrOperatorId;
    unlockedOperators?: ZrOperatorId[];
    unlockedRelics?: ZrRelicId[];
    equippedRelics?: ZrRelicId[];
    codexKills?: Record<string, number>;
    lastCustomCode?: string;
    tutorialDone?: boolean;
    seasonPass?: SeasonPassState;
    collectedIntel?: string[];
    trueEndingCleared?: boolean;
    audioMuted?: boolean;
}

export const ZR_PROFILE_KEY = 'sb_zombie_rescue_profile';
export const ZR_PROFILE_VERSION = 1;
export const ZR_OVERTIME_SEC = 30;
export const ZR_OVERTIME_PAYOUT_MULT = 1.8;

export const ZR_WEAPONS: Record<ZrWeaponId, ZrWeaponSpec> = {
    akimbo_9mm: {
        id: 'akimbo_9mm',
        name: '双持9mm',
        shortTag: '9MM',
        cost: 0,
        damage: 26,
        fireRate: 0.118,
        pellets: 1,
        spread: 0.055,
        pierce: 0,
        bulletSpeed: 42,
        collateralMult: 1.0,
        knockback: 6.2,
        accentColor: '#38BDF8',
        desc: '均衡双枪连射，稳健控场',
        dmgRating: 3,
        spdRating: 4,
        magSize: 18,
        reloadSec: 1.15,
        bloomPerShot: 0.14,
        noiseRadius: 13.5,
    },
    twin_smg: {
        id: 'twin_smg',
        name: '双持微冲',
        shortTag: 'SMG',
        cost: 160,
        damage: 17,
        fireRate: 0.068,
        pellets: 1,
        spread: 0.105,
        pierce: 0,
        bulletSpeed: 44,
        collateralMult: 0.8,
        knockback: 4.2,
        accentColor: '#A855F7',
        desc: '极速弹幕倾泻，疯狂叠连击',
        dmgRating: 2,
        spdRating: 5,
        magSize: 32,
        reloadSec: 1.35,
        bloomPerShot: 0.10,
        noiseRadius: 14.5,
    },
    soul_revolver: {
        id: 'soul_revolver',
        name: '灵魂左轮',
        shortTag: 'REV',
        cost: 280,
        damage: 56,
        fireRate: 0.255,
        pellets: 1,
        spread: 0.018,
        pierce: 1,
        bulletSpeed: 52,
        collateralMult: 0.45,
        knockback: 9.4,
        accentColor: '#FACC15',
        desc: '高伤穿透1体，车体误伤减半',
        dmgRating: 5,
        spdRating: 2,
        magSize: 6,
        reloadSec: 1.25,
        bloomPerShot: 0.26,
        noiseRadius: 17.5,
        specialTag: '穿透',
    },
    sawed_shotgun: {
        id: 'sawed_shotgun',
        name: '双管短霰',
        shortTag: 'SHG',
        cost: 400,
        damage: 18,
        fireRate: 0.41,
        pellets: 5,
        spread: 0.24,
        pierce: 0,
        bulletSpeed: 36,
        collateralMult: 1.1,
        knockback: 10.5,
        accentColor: '#F97316',
        desc: '5弹片扇形重击退，近身清潮',
        dmgRating: 5,
        spdRating: 2,
        magSize: 4,
        reloadSec: 1.45,
        bloomPerShot: 0.34,
        noiseRadius: 19.0,
        specialTag: '×5',
    },
    arc_taser: {
        id: 'arc_taser',
        name: '连锁电弧',
        shortTag: 'ARC',
        cost: 320,
        damage: 34,
        fireRate: 0.21,
        pellets: 1,
        spread: 0.025,
        pierce: 0,
        bulletSpeed: 54,
        collateralMult: 0.30,
        knockback: 5.5,
        accentColor: '#22D3EE',
        desc: '命中连锁电击3体并破盾，超低误伤',
        dmgRating: 4,
        spdRating: 4,
        magSize: 12,
        reloadSec: 1.10,
        bloomPerShot: 0.12,
        noiseRadius: 9.0,
        specialTag: '⚡×3',
        chainTargets: 2,
    },
    plasma_gl: {
        id: 'plasma_gl',
        name: '魂能榴弹',
        shortTag: 'GL',
        cost: 520,
        damage: 68,
        fireRate: 0.54,
        pellets: 1,
        spread: 0.032,
        pierce: 0,
        bulletSpeed: 28,
        collateralMult: 1.25,
        knockback: 11.8,
        accentColor: '#EC4899',
        desc: '3.4m 范围魂能爆破，重击退破盾',
        dmgRating: 5,
        spdRating: 2,
        magSize: 5,
        reloadSec: 1.55,
        bloomPerShot: 0.28,
        noiseRadius: 20.0,
        specialTag: '3.4m',
        aoeRadius: 3.4,
    },
    cryo_beam: {
        id: 'cryo_beam',
        name: '冰霜双束',
        shortTag: 'CRYO',
        cost: 360,
        damage: 32,
        fireRate: 0.19,
        pellets: 1,
        spread: 0.014,
        pierce: 2,
        bulletSpeed: 54,
        collateralMult: 0.05,
        knockback: 5.0,
        accentColor: '#67E8F9',
        desc: '零误伤穿透冰晶，减速并在击杀时碎冰爆破',
        dmgRating: 4,
        spdRating: 4,
        magSize: 16,
        reloadSec: 1.20,
        bloomPerShot: 0.08,
        noiseRadius: 8.5,
        specialTag: '❄穿2',
        cryoChill: true,
    },
    void_chakram: {
        id: 'void_chakram',
        name: '暗影飞刃',
        shortTag: 'DISC',
        cost: 480,
        damage: 42,
        fireRate: 0.24,
        pellets: 1,
        spread: 0.02,
        pierce: 0,
        bulletSpeed: 46,
        collateralMult: 0.08,
        knockback: 6.4,
        accentColor: '#E879F9',
        desc: '自动在3名丧尸间回旋弹射，极低车体误伤',
        dmgRating: 4,
        spdRating: 4,
        magSize: 8,
        reloadSec: 1.05,
        bloomPerShot: 0.10,
        noiseRadius: 7.0,
        specialTag: '✦弹×3',
        autoRicochet: 3,
    },
};

export const ZR_WEAPON_BRANCHES: Record<ZrWeaponId, { A: ZrWeaponBranchSpec; B: ZrWeaponBranchSpec; C: ZrWeaponBranchSpec }> = {
    akimbo_9mm: {
        A: { slot: 'A', id: '9mm_std', name: '标准双枪', shortTag: '标准', desc: '均衡双枪连射', accentColor: '#38BDF8' },
        B: {
            slot: 'B',
            id: '9mm_hollow',
            name: '穿甲爆头弹',
            shortTag: '零误伤穿甲',
            desc: '零车体误伤 + 穿透+1 + 暴击+55%',
            accentColor: '#7DD3FC',
            fireRateMult: 1.15,
            extraPierce: 1,
            extraCritMult: 0.55,
            collateralMultOverride: 0,
        },
        C: {
            slot: 'C',
            id: '9mm_smart',
            name: '量子追踪弹',
            shortTag: '零误伤弹×2',
            desc: '零车体误伤 + 自动2连弹射追敌',
            accentColor: '#22D3EE',
            damageMult: 1.1,
            extraBounces: 2,
            collateralMultOverride: 0,
        },
    },
    twin_smg: {
        A: { slot: 'A', id: 'smg_std', name: '疾速微冲', shortTag: '标准', desc: '超高射速叠连击', accentColor: '#A855F7' },
        B: {
            slot: 'B',
            id: 'smg_incendiary',
            name: '燃烧弹链',
            shortTag: '烈焰溅射',
            desc: '伤害+15%，击杀引爆2.4m烈焰溅射',
            accentColor: '#FB923C',
            damageMult: 1.15,
            killFlameRadius: 2.4,
        },
        C: {
            slot: 'C',
            id: 'smg_frost',
            name: '极冻暴风',
            shortTag: '冰风暴+25%',
            desc: '射速再+25%，每发冰霜减速控场',
            accentColor: '#67E8F9',
            fireRateMult: 0.8,
            cryoChill: true,
        },
    },
    soul_revolver: {
        A: { slot: 'A', id: 'rev_std', name: '灵魂左轮', shortTag: '标准', desc: '高伤精准穿透', accentColor: '#FACC15' },
        B: {
            slot: 'B',
            id: 'rev_siphon',
            name: '灵魂收割者',
            shortTag: '噬魂+2',
            desc: '穿透+1，每次击杀额外收割 +2 灵魂能量',
            accentColor: '#67E8F9',
            extraPierce: 1,
            killBonusSoul: 2,
        },
        C: {
            slot: 'C',
            id: 'rev_exec',
            name: '处决黄金弹',
            shortTag: '斩Boss+55%',
            desc: '对Boss+55%伤，暴伤+75%且瞬碎防爆盾',
            accentColor: '#F59E0B',
            damageMult: 1.18,
            bossDmgMult: 1.55,
            extraCritMult: 0.75,
            shatterShields: true,
        },
    },
    sawed_shotgun: {
        A: { slot: 'A', id: 'shg_std', name: '双管短霰', shortTag: '标准', desc: '5弹片广域清潮', accentColor: '#F97316' },
        B: {
            slot: 'B',
            id: 'shg_slug',
            name: '独头破甲弹',
            shortTag: '破甲独头',
            desc: '双发重独头弹，瞬碎防爆盾且对Boss +40%伤',
            accentColor: '#FACC15',
            pelletsOverride: 2,
            spreadOverride: 0.04,
            damageMult: 2.35,
            bossDmgMult: 1.4,
            shatterShields: true,
        },
        C: {
            slot: 'C',
            id: 'shg_arc',
            name: '雷霆龙息',
            shortTag: '6弹电链',
            desc: '6弹片高压雷霆霰弹，每次命中跳弹2体电弧',
            accentColor: '#38BDF8',
            pelletsOverride: 6,
            extraChains: 2,
            shatterShields: true,
        },
    },
    arc_taser: {
        A: { slot: 'A', id: 'arc_std', name: '连锁电弧', shortTag: '标准', desc: '3体高压电链', accentColor: '#22D3EE' },
        B: {
            slot: 'B',
            id: 'arc_storm',
            name: '过载雷暴',
            shortTag: '雷暴×5',
            desc: '电弧跃迁+2体并附带感电减速效果',
            accentColor: '#A5F3FC',
            extraChains: 2,
            shatterShields: true,
        },
        C: {
            slot: 'C',
            id: 'arc_nova',
            name: '聚变电浆链',
            shortTag: '电链+爆破',
            desc: '4连跳电弧 + 落点引爆2.8m聚变冲击波',
            accentColor: '#C084FC',
            extraChains: 2,
            extraAoe: 2.8,
            shatterShields: true,
        },
    },
    plasma_gl: {
        A: { slot: 'A', id: 'gl_std', name: '魂能榴弹', shortTag: '标准', desc: '3.4m 范围爆破', accentColor: '#EC4899' },
        B: {
            slot: 'B',
            id: 'gl_cluster',
            name: '集束分裂弹',
            shortTag: '集束4.6m',
            desc: '爆破半径+1.2m并释放二次震爆',
            accentColor: '#F472B6',
            extraAoe: 1.2,
            damageMult: 1.12,
        },
        C: {
            slot: 'C',
            id: 'gl_vortex',
            name: '黑洞引力弹',
            shortTag: '引力聚怪',
            desc: '4.4m 爆破同时强力牵引5.5m尸群聚拢',
            accentColor: '#A855F7',
            extraAoe: 1.0,
            vortexPullRadius: 5.5,
        },
    },
    cryo_beam: {
        A: { slot: 'A', id: 'cryo_std', name: '冰霜双束', shortTag: '标准', desc: '零误伤冰晶穿透与碎冰爆', accentColor: '#67E8F9' },
        B: {
            slot: 'B',
            id: 'cryo_lance',
            name: '极寒碎冰枪',
            shortTag: '碎冰1.8×',
            desc: '穿透+2，对减速冻结目标触发1.8×碎冰暴击',
            accentColor: '#BAE6FD',
            extraPierce: 2,
            chillDmgMult: 1.8,
        },
        C: {
            slot: 'C',
            id: 'cryo_hail',
            name: '绝对冰雹',
            shortTag: '3路冰扇',
            desc: '三路扇形冰晶风暴，整条街区群体冻伤碎冰',
            accentColor: '#E0F2FE',
            pelletsOverride: 3,
            spreadOverride: 0.16,
            damageMult: 0.72,
            cryoChill: true,
        },
    },
    void_chakram: {
        A: { slot: 'A', id: 'disc_std', name: '暗影飞刃', shortTag: '标准', desc: '3次自动追敌回旋弹射', accentColor: '#E879F9' },
        B: {
            slot: 'B',
            id: 'disc_twin',
            name: '裂影双刃',
            shortTag: '双刃弹×5',
            desc: '齐发双回旋飞刃，弹射次数+2并破盾',
            accentColor: '#F0ABFC',
            pelletsOverride: 2,
            spreadOverride: 0.14,
            damageMult: 0.72,
            extraBounces: 2,
            shatterShields: true,
        },
        C: {
            slot: 'C',
            id: 'disc_vamp',
            name: '虚空噬魂轮',
            shortTag: '吸血噬魂',
            desc: '5连弹射破盾，击杀回复+2生命与+2灵魂',
            accentColor: '#F43F5E',
            extraBounces: 2,
            killBonusSoul: 2,
            killHealHp: 2,
            shatterShields: true,
        },
    },
};

export const ZR_WEAPON_ORDER: readonly ZrWeaponId[] = [
    'akimbo_9mm',
    'twin_smg',
    'soul_revolver',
    'sawed_shotgun',
    'arc_taser',
    'plasma_gl',
    'cryo_beam',
    'void_chakram',
];

export const ZR_DISTRICTS: readonly ZrDistrictSpec[] = [
    {
        index: 0,
        id: 'd1_suburbs',
        name: '第1街区 · 暮紫住宅街',
        subtitle: '营救街区受困灵魂，注意停放越野车误伤',
        targetSouls: 6,
        timeLimit: 90,
        baseReward: 90,
        collateralMult: 1.0,
        maxZombies: 24,
        spawnInterval: 1.32,
        bomberWeight: 0.0,
        shieldWeight: 0.0,
        runnerWeight: 0.24,
        bruteWeight: 0.12,
        clearHex: '#1E1A3A',
        ambientHex: '#544E8C',
        fogHex: '#27214C',
        moonHex: '#C7D0FF',
    },
    {
        index: 1,
        id: 'd2_graveyard',
        name: '第2街区 · 月夜墓园口',
        subtitle: '警报：背负爆炸油桶的自爆丧尸已混入尸潮！',
        targetSouls: 6,
        timeLimit: 90,
        baseReward: 130,
        collateralMult: 1.1,
        maxZombies: 26,
        spawnInterval: 1.16,
        bomberWeight: 0.16,
        shieldWeight: 0.0,
        runnerWeight: 0.30,
        bruteWeight: 0.14,
        clearHex: '#171D38',
        ambientHex: '#46588E',
        fogHex: '#1E284D',
        moonHex: '#93C5FD',
    },
    {
        index: 2,
        id: 'd3_gas_row',
        name: '第3街区 · 爆燃加油街',
        subtitle: '重型防爆盾丧尸登场！冲刺绕背或用 [E] 破盾',
        targetSouls: 6,
        timeLimit: 95,
        baseReward: 175,
        collateralMult: 1.3,
        maxZombies: 28,
        spawnInterval: 1.05,
        bomberWeight: 0.18,
        shieldWeight: 0.16,
        runnerWeight: 0.26,
        bruteWeight: 0.14,
        clearHex: '#291933',
        ambientHex: '#69477A',
        fogHex: '#352042',
        moonHex: '#FDE68A',
    },
    {
        index: 3,
        id: 'd4_neon_ave',
        name: '第4街区 · 霓虹商业街',
        subtitle: '高密度全兵种混合狂潮，善用肉鸽词条构筑',
        targetSouls: 7,
        timeLimit: 100,
        baseReward: 225,
        collateralMult: 1.25,
        maxZombies: 30,
        spawnInterval: 0.94,
        bomberWeight: 0.18,
        shieldWeight: 0.18,
        runnerWeight: 0.30,
        bruteWeight: 0.16,
        clearHex: '#181436',
        ambientHex: '#564396',
        fogHex: '#251C52',
        moonHex: '#DDD6FE',
    },
    {
        index: 4,
        id: 'd5_bloodmoon',
        name: '第5街区 · 血月撤离广场',
        subtitle: '终极血月总攻！营救全部灵魂完成午夜大逃亡',
        targetSouls: 8,
        timeLimit: 110,
        baseReward: 320,
        collateralMult: 1.2,
        maxZombies: 34,
        spawnInterval: 0.84,
        bomberWeight: 0.20,
        shieldWeight: 0.20,
        runnerWeight: 0.28,
        bruteWeight: 0.18,
        clearHex: '#2D1426',
        ambientHex: '#7A3E5C',
        fogHex: '#3E1930',
        moonHex: '#FCA5A5',
    },
];

export const ZR_BOONS: readonly ZrBoonSpec[] = [
    // Precision (精准控伤流)
    {
        id: 'zero_coll_crit',
        archetype: 'precision',
        name: '零损狙心',
        tag: '精准',
        desc: '误伤率 <15% 时，暴击率 +35% 且暴击倍率提升',
        shortStat: '<15% → +35% 暴击',
        color: '#38BDF8',
        maxStacks: 2,
    },
    {
        id: 'pierce_round',
        archetype: 'precision',
        name: '穿魂弹芯',
        tag: '精准',
        desc: '所有子弹额外穿透 +1 名丧尸，直线成串收割',
        shortStat: '+1 穿透',
        color: '#38BDF8',
        maxStacks: 2,
    },
    {
        id: 'rubber_ricochet',
        archetype: 'precision',
        name: '防损跳弹',
        tag: '精准',
        desc: '子弹擦碰街区车辆与民宅不计误伤并反向弹射',
        shortStat: '0 误伤 · 跳弹',
        color: '#38BDF8',
        maxStacks: 1,
    },
    // Soul (灵魂过载流)
    {
        id: 'nova_chain',
        archetype: 'soul',
        name: '连锁魂爆',
        tag: '灵魂',
        desc: '[E] 冲击波半径 +35%，每次击杀返还 +2 灵魂能量',
        shortStat: '[E] +35% · +2 魂',
        color: '#22D3EE',
        maxStacks: 2,
    },
    {
        id: 'soul_magnet',
        archetype: 'soul',
        name: '极速萃魂',
        tag: '灵魂',
        desc: '灵魂营救速度 +55%，击杀额外获得 +1 灵魂能量',
        shortStat: '+55% 营救 · +1 魂',
        color: '#22D3EE',
        maxStacks: 2,
    },
    {
        id: 'frost_nova',
        archetype: 'soul',
        name: '霜冻余波',
        tag: '灵魂',
        desc: '[E] 冲击波后令全场丧尸减速 45%，持续 3.5 秒',
        shortStat: '[E] -45% 冰冻',
        color: '#22D3EE',
        maxStacks: 1,
    },
    // Barrage (双枪弹幕流)
    {
        id: 'fire_rate_up',
        archetype: 'barrage',
        name: '疾风扳机',
        tag: '弹幕',
        desc: '双枪射速 +22%，枪口火光与连击频率飙升',
        shortStat: '+22% 射速',
        color: '#A855F7',
        maxStacks: 2,
    },
    {
        id: 'dash_barrage',
        archetype: 'barrage',
        name: '闪避齐射',
        tag: '弹幕',
        desc: '[F] 相位冲刺瞬间向四周倾泻 6 发强力追踪弹',
        shortStat: '[F] ×6 追踪弹',
        color: '#A855F7',
        maxStacks: 1,
    },
    {
        id: 'crit_boom',
        archetype: 'barrage',
        name: '爆裂橙星',
        tag: '弹幕',
        desc: '暴击命中引发 2.8m 橙色范围溅射，波及周围尸群',
        shortStat: '2.8m 暴击溅射',
        color: '#A855F7',
        maxStacks: 2,
    },
    // Outlaw (街头狂徒流)
    {
        id: 'reckless_fury',
        archetype: 'outlaw',
        name: '拆迁狂怒',
        tag: '狂徒',
        desc: '每 10% 误伤率提供 +12% 伤害与 +6% 移速',
        shortStat: '+12% 伤 · +6% 速',
        color: '#F97316',
        maxStacks: 2,
    },
    {
        id: 'vamp_combo',
        archetype: 'outlaw',
        name: '嗜血连斩',
        tag: '狂徒',
        desc: '每累积 10 次连击立即恢复 +9 HP',
        shortStat: '10× → +9 HP',
        color: '#F97316',
        maxStacks: 2,
    },
    {
        id: 'vital_shield',
        archetype: 'outlaw',
        name: '午夜装甲',
        tag: '狂徒',
        desc: '本局最大生命 +30 并立即恢复 35 HP',
        shortStat: '+30 HP · 回血',
        color: '#F97316',
        maxStacks: 2,
    },
];

export const ZR_UPGRADES: readonly ZrUpgradeSpec[] = [
    {
        id: 'maxHp',
        name: '防弹卫衣',
        shortLabel: '生命',
        maxLevel: 5,
        costs: [60, 110, 170, 240, 320],
        perLevelDesc: '+15 最大HP',
        shortStat: '+15',
        color: '#4ADE80',
    },
    {
        id: 'startSoul',
        name: '聚魂圣匣',
        shortLabel: '初始魂',
        maxLevel: 5,
        costs: [50, 100, 160, 230, 310],
        perLevelDesc: '+5 初始灵魂',
        shortStat: '+5',
        color: '#38BDF8',
    },
    {
        id: 'dashCd',
        name: '相位跑鞋',
        shortLabel: '闪避CD',
        maxLevel: 5,
        costs: [65, 120, 185, 260, 350],
        perLevelDesc: '-10% 冲刺CD',
        shortStat: '-10%',
        color: '#A855F7',
    },
    {
        id: 'insurance',
        name: '街区保险',
        shortLabel: '降误伤',
        maxLevel: 5,
        costs: [55, 105, 165, 235, 320],
        perLevelDesc: '-12% 误伤赔付',
        shortStat: '-12%',
        color: '#FACC15',
    },
];

export function createDefaultZrProfile(): ZrProfileData {
    return {
        soulCredits: 0,
        unlockedWeapons: ['akimbo_9mm'],
        equippedWeapon: 'akimbo_9mm',
        upgrades: {
            maxHp: 0,
            startSoul: 0,
            dashCd: 0,
            insurance: 0,
        },
        bestDistrict: 0,
        bestEndlessDistrict: 0,
        bestCombo: 0,
        totalSoulsSaved: 0,
        runsCompleted: 0,
        equippedSkin: 'cobalt_ops',
        unlockedSkins: ['cobalt_ops'],
        achievements: [],
        weeklyBestScore: {},
        weeklyBestMedal: {},
        weaponBranches: {},
        equippedOperator: 'warden',
        unlockedOperators: ['warden'],
        unlockedRelics: ['phantom_boots'],
        equippedRelics: ['phantom_boots'],
        codexKills: {},
        lastCustomCode: '',
        tutorialDone: false,
        seasonPass: createDefaultSeasonState(),
        collectedIntel: [],
        trueEndingCleared: false,
        audioMuted: false,
    };
}

/** Idempotently unlock a Steam/TapTap achievement on Midnight Rescue profile & award Soul Credits. */
export function grantZrAchievement(profile: ZrProfileData, id: ZrAchievementId): ZrAchievementSpec | null {
    if (!Array.isArray(profile.achievements)) profile.achievements = [];
    if (profile.achievements.includes(id)) return null;
    const spec = ZR_ACHIEVEMENTS.find((a) => a.id === id);
    if (!spec) return null;
    profile.achievements.push(id);
    profile.soulCredits += spec.rewardCredits;
    if (id === 'juggernaut_down' && Array.isArray(profile.unlockedSkins) && !profile.unlockedSkins.includes('gilded_reaper')) {
        profile.unlockedSkins.push('gilded_reaper');
    }
    return spec;
}

export function getZrUpgradeCost(id: ZrUpgradeId, currentLevel: number): number | null {
    const spec = ZR_UPGRADES.find((u) => u.id === id);
    if (!spec || currentLevel >= spec.maxLevel) return null;
    return spec.costs[currentLevel];
}
