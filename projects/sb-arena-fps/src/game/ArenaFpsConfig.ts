/**
 * Data-driven Single-Player Roguelite, Gauntlet Time Trial & Armory configuration for:
 * 《灰盒钩索 FPS / Arena Grapple 3D》
 *
 * Includes:
 * - 3 Playable Modes: Roguelite Arena Run (6 modular greybox rooms), Gauntlet Time Trial, Classic 3v3 TDM
 * - Style Rank progression (D -> SSS) with Aggressive Shield-Siphon on air/melee/stylish kills
 * - 12 Tactical Mods across Mobility / Weapon / Style archetypes
 * - 4 Armory permanent upgrades & local persistence schema
 */

import type { GhostRunData } from '../framework/mvp/Stage3Systems';
import type { WeeklyMedalRank } from '../framework/mvp/Stage9Endgame';
import type { AfpsRelicId } from '../framework/mvp/Stage10Content';
import { createDefaultSeasonState, type SeasonPassState } from '../framework/mvp/Stage12Social';

export type ArenaGameMode = 'roguelite' | 'endless' | 'weekly_cup' | 'custom' | 'range' | 'gauntlet' | 'daily_gauntlet' | 'tdm';

export type AfpsBossVariant = 'omega' | 'valkyrie' | 'inferno' | 'mirage';

export type AfpsBotRole = 'assault' | 'sniper' | 'shield' | 'drone' | 'rusher' | 'target';

export type AfpsObjectiveType = 'elim' | 'cores' | 'hack' | 'boss';

export type AfpsMutatorId = 'none' | 'low_gravity' | 'overclock_foes' | 'glass_cannon' | 'aerial_protocol';

export interface AfpsMutatorSpec {
    id: AfpsMutatorId;
    name: string;
    shortTag: string;
    desc: string;
    color: string;
    chipMult: number;
}

export const AFPS_MUTATORS: Record<AfpsMutatorId, AfpsMutatorSpec> = {
    none: { id: 'none', name: '标准协议', shortTag: '', desc: '标准重力与火力参数', color: '#94A3B8', chipMult: 1.0 },
    low_gravity: { id: 'low_gravity', name: '低重力空域', shortTag: '低重力', desc: '重力降为 62%，超高滞空与飞荡滑翔', color: '#38BDF8', chipMult: 1.2 },
    overclock_foes: { id: 'overclock_foes', name: '敌群超频', shortTag: '超频', desc: '敌军射速与移速 +25%，芯片收益 +35%', color: '#F97316', chipMult: 1.35 },
    glass_cannon: { id: 'glass_cannon', name: '脆皮死斗', shortTag: '死斗', desc: '双方伤害 +45%，瞬间决胜负', color: '#EF4444', chipMult: 1.3 },
    aerial_protocol: { id: 'aerial_protocol', name: '滞空指令', shortTag: '空战', desc: '滞空/钩索伤害 +50%，地面伤害 -25%', color: '#A855F7', chipMult: 1.25 },
};

export type AfpsSynergyId =
    | 'thunder_slam'
    | 'shrapnel_storm'
    | 'rail_overdrive'
    | 'cluster_hell'
    | 'vampiric_brawler'
    | 'fortress_core';

export interface AfpsSynergySpec {
    id: AfpsSynergyId;
    name: string;
    requires: readonly [AfpsModId, AfpsModId];
    shortStat: string;
    desc: string;
    color: string;
}

export const AFPS_SYNERGIES: readonly AfpsSynergySpec[] = [
    {
        id: 'thunder_slam',
        name: '雷霆坠击',
        requires: ['double_grapple', 'grapple_slam'],
        shortStat: '7m 电磁冲击',
        desc: '飞荡落地冲击波扩大至 7m 并触发高频眩晕与双倍伤害',
        color: '#38BDF8',
    },
    {
        id: 'shrapnel_storm',
        name: '裂片连爆',
        requires: ['explosive_ar', 'headhunter'],
        shortStat: '爆头 3.8m 溅射',
        desc: '任意武器爆头触发 3.8m 爆裂裂片冲击邻近敌人',
        color: '#F59E0B',
    },
    {
        id: 'rail_overdrive',
        name: '滞空超频狙',
        requires: ['sniper_reset', 'air_bullet_time'],
        shortStat: '空杀 +60% 慢动作',
        desc: '滞空击杀立即回复 60% 慢动作能量与双倍风格分',
        color: '#A855F7',
    },
    {
        id: 'cluster_hell',
        name: '炼狱集束雷',
        requires: ['cluster_grenade', 'quick_reload'],
        shortStat: '[G] 冷却 -35% · 超广爆',
        desc: '手雷伤害 +45%、范围再扩 30% 且冷却大幅缩短',
        color: '#F97316',
    },
    {
        id: 'vampiric_brawler',
        name: '嗜血蓝拳王',
        requires: ['fist_lunge', 'style_siphon'],
        shortStat: '[V] +45%伤 · +28盾',
        desc: '蓝拳伤害暴涨 +45%，近战击杀额外虹吸 +28 护盾',
        color: '#EC4899',
    },
    {
        id: 'fortress_core',
        name: '空域护盾脉冲',
        requires: ['double_jump', 'shield_capacitor'],
        shortStat: '二段跳回盾 +10',
        desc: '空中二段跳瞬间恢复 +10 护盾并击退近身敌人',
        color: '#4ADE80',
    },
];

export interface JumpPadSpec {
    id: string;
    x: number;
    y: number;
    z: number;
    powerY: number;
    boostFwd?: number;
}

export interface ExplosiveBarrelSpec {
    id: string;
    x: number;
    y: number;
    z: number;
}

export interface ParkourRingSpec {
    id: string;
    x: number;
    y: number;
    z: number;
    radius: number;
}

export interface GatePuzzleSpec {
    id: string;
    switchX: number;
    switchY: number;
    switchZ: number;
    gateX: number;
    gateY: number;
    gateZ: number;
    sx: number;
    sy: number;
    sz: number;
    rewardX: number;
    rewardY: number;
    rewardZ: number;
}

export interface ShieldCoreSpec {
    id: string;
    x: number;
    y: number;
    z: number;
    hp: number;
}

export interface HackZoneSpec {
    x: number;
    y: number;
    z: number;
    radius: number;
    durationSec: number;
}

export interface BossStageSpec {
    name: string;
    variant?: AfpsBossVariant;
    x: number;
    y: number;
    z: number;
    hp: number;
    crystalSpawns: readonly { x: number; y: number; z: number }[];
}

export type AfpsStyleRankId = 'D' | 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS';

export type AfpsModArchetype = 'mobility' | 'weapon' | 'style';

export type AfpsModId =
    | 'air_bullet_time'
    | 'double_grapple'
    | 'grapple_slam'
    | 'double_jump'
    | 'explosive_ar'
    | 'sniper_reset'
    | 'cluster_grenade'
    | 'quick_reload'
    | 'fist_lunge'
    | 'style_siphon'
    | 'headhunter'
    | 'shield_capacitor';

export type AfpsUpgradeId = 'maxHp' | 'grappleCd' | 'airSlowMax' | 'weaponDmg';

export type GauntletMedal = 'platinum' | 'gold' | 'silver' | 'bronze';

export interface ArenaBlockSpec {
    id: string;
    x: number;
    y: number;
    z: number;
    sx: number;
    sy: number;
    sz: number;
    accent?: 'yellow' | 'wall' | 'platform' | 'parapet';
}

export interface ArenaRampSpec {
    id: string;
    x: number;
    sx: number;
    zLow: number;
    zHigh: number;
    yLow: number;
    yHigh: number;
}

export interface StageEnemySpawn {
    role: AfpsBotRole;
    x: number;
    y: number;
    z: number;
    hp?: number;
}

export interface AfpsStageSpec {
    index: number;
    id: string;
    name: string;
    subtitle: string;
    rewardChips: number;
    objectiveType?: AfpsObjectiveType;
    playerSpawn: { x: number; y: number; z: number };
    blocks: readonly ArenaBlockSpec[];
    ramps: readonly ArenaRampSpec[];
    enemies: readonly StageEnemySpawn[];
    jumpPads?: readonly JumpPadSpec[];
    barrels?: readonly ExplosiveBarrelSpec[];
    parkourRings?: readonly ParkourRingSpec[];
    gatePuzzles?: readonly GatePuzzleSpec[];
    cores?: readonly ShieldCoreSpec[];
    hackZone?: HackZoneSpec;
    boss?: BossStageSpec;
}

export interface AfpsModSpec {
    id: AfpsModId;
    archetype: AfpsModArchetype;
    name: string;
    tag: string;
    desc: string;
    shortStat: string;
    color: string;
    maxStacks: number;
}

export interface AfpsStyleRankSpec {
    id: AfpsStyleRankId;
    label: string;
    minPoints: number;
    color: string;
    dmgBonus: number;
}

export interface AfpsUpgradeSpec {
    id: AfpsUpgradeId;
    name: string;
    maxLevel: number;
    costs: readonly number[];
    perLevelDesc: string;
    shortStat: string;
    color: string;
}

export interface AfpsProfileUpgrades {
    maxHp: number;
    grappleCd: number;
    airSlowMax: number;
    weaponDmg: number;
}

export type AfpsSkinId = 'standard' | 'cyber_neon' | 'crimson_carbon' | 'arctic_chrome' | 'void_gold';

export interface AfpsSkinSpec {
    id: AfpsSkinId;
    name: string;
    shortTag: string;
    cost: number;
    bodyHex: string;
    accentHex: string;
    muzzleHex: string;
    unlockHint: string;
}

export const AFPS_SKINS: readonly AfpsSkinSpec[] = [
    {
        id: 'standard',
        name: '战术灰金',
        shortTag: 'STANDARD',
        cost: 0,
        bodyHex: '#334155',
        accentHex: '#F59E0B',
        muzzleHex: '#FEF08A',
        unlockHint: '默认解锁',
    },
    {
        id: 'cyber_neon',
        name: '赛博霓虹',
        shortTag: 'NEON',
        cost: 220,
        bodyHex: '#1E1B4B',
        accentHex: '#22D3EE',
        muzzleHex: '#67E8F9',
        unlockHint: '220 芯片',
    },
    {
        id: 'crimson_carbon',
        name: '猩红碳纤',
        shortTag: 'CRIMSON',
        cost: 320,
        bodyHex: '#271217',
        accentHex: '#F43F5E',
        muzzleHex: '#FDA4AF',
        unlockHint: '320 芯片',
    },
    {
        id: 'arctic_chrome',
        name: '极地白铬',
        shortTag: 'ARCTIC',
        cost: 420,
        bodyHex: '#E2E8F0',
        accentHex: '#38BDF8',
        muzzleHex: '#BAE6FD',
        unlockHint: '420 芯片',
    },
    {
        id: 'void_gold',
        name: '虚空鎏金',
        shortTag: 'PRESTIGE',
        cost: 600,
        bodyHex: '#18181B',
        accentHex: '#FACC15',
        muzzleHex: '#FEF08A',
        unlockHint: '无尽F5或600',
    },
];

export type AfpsAchievementId =
    | 'first_blood'
    | 'aerial_ace'
    | 'parry_master'
    | 'synergy_awakened'
    | 'tower_climber'
    | 'tower_legend'
    | 'daily_runner'
    | 'titan_slayer';

export interface AfpsAchievementSpec {
    id: AfpsAchievementId;
    name: string;
    desc: string;
    rewardChips: number;
    color: string;
}

export const AFPS_ACHIEVEMENTS: readonly AfpsAchievementSpec[] = [
    { id: 'first_blood', name: '首杀入场', desc: '累计击破 10 名敌军', rewardChips: 80, color: '#38BDF8' },
    { id: 'aerial_ace', name: '空战王牌', desc: '单局达到 S 级或以上评价', rewardChips: 150, color: '#F97316' },
    { id: 'parry_master', name: '蓝拳弹反', desc: '使用 [V] 成功弹反敌人能量球', rewardChips: 140, color: '#FACC15' },
    { id: 'synergy_awakened', name: '双模组超进化', desc: '局内激活任意双模组协同', rewardChips: 160, color: '#C084FC' },
    { id: 'tower_climber', name: '赛博登塔者', desc: '无尽高塔通关第 5 层 BOSS', rewardChips: 220, color: '#A855F7' },
    { id: 'tower_legend', name: '虚空宗师', desc: '无尽高塔突破第 10 层', rewardChips: 360, color: '#EF4444' },
    { id: 'daily_runner', name: '每日极速', desc: '完成一次每日全球种子赛道', rewardChips: 180, color: '#F59E0B' },
    { id: 'titan_slayer', name: '泰坦终结者', desc: '击败 OMEGA 巨型机甲 BOSS', rewardChips: 240, color: '#4ADE80' },
];

export type AfpsOperatorId = 'vanguard' | 'phantom' | 'titan' | 'technomancer' | 'eclipse';

export interface AfpsOperatorSpec {
    id: AfpsOperatorId;
    name: string;
    nameEn: string;
    roleTag: string;
    cost: number;
    color: string;
    passiveDesc: string;
    passiveDescEn: string;
    maxHpBonus: number;
    moveSpeedMult: number;
    grappleCdMult: number;
    airSlowMult: number;
    techDmgMult: number;
}

export const AFPS_OPERATORS: readonly AfpsOperatorSpec[] = [
    {
        id: 'vanguard',
        name: '先锋 · VANGUARD',
        nameEn: 'VANGUARD',
        roleTag: '全能钩索',
        cost: 0,
        color: '#38BDF8',
        passiveDesc: '钩索冷却 -15%，蹬墙满充能+12血',
        passiveDescEn: 'Grapple CD -15%, WallKick +12 HP',
        maxHpBonus: 0,
        moveSpeedMult: 1.0,
        grappleCdMult: 0.85,
        airSlowMult: 1.0,
        techDmgMult: 1.0,
    },
    {
        id: 'phantom',
        name: '幻影 · PHANTOM',
        nameEn: 'PHANTOM',
        roleTag: '极速空狙',
        cost: 240,
        color: '#C084FC',
        passiveDesc: '移速+12% · 空慢+35%，背刺空狙 +25%',
        passiveDescEn: 'Spd+12% · Slow+35%, Air Crit +25%',
        maxHpBonus: 0,
        moveSpeedMult: 1.12,
        grappleCdMult: 0.95,
        airSlowMult: 1.35,
        techDmgMult: 1.08,
    },
    {
        id: 'titan',
        name: '泰坦 · TITAN',
        nameEn: 'TITAN',
        roleTag: '重装陨击',
        cost: 320,
        color: '#F97316',
        passiveDesc: '护盾+35 · 蓝拳+35%，流星下砸 95伤',
        passiveDescEn: '+35 HP · Fist+35%, Meteor 95 Dmg',
        maxHpBonus: 35,
        moveSpeedMult: 0.98,
        grappleCdMult: 1.0,
        airSlowMult: 1.0,
        techDmgMult: 1.12,
    },
    {
        id: 'technomancer',
        name: '技师 · TECHNO',
        nameEn: 'TECHNOMANCER',
        roleTag: '超频奇点',
        cost: 380,
        color: '#22D3EE',
        passiveDesc: '超频14s · 浮游炮1.4×，科技伤害 +20%',
        passiveDescEn: '14s OC · Drone 1.4x, Tech Dmg +20%',
        maxHpBonus: 10,
        moveSpeedMult: 1.04,
        grappleCdMult: 0.92,
        airSlowMult: 1.15,
        techDmgMult: 1.2,
    },
    {
        id: 'eclipse',
        name: '星蚀 · ECLIPSE',
        nameEn: 'ECLIPSE',
        roleTag: '相位暴击',
        cost: 420,
        color: '#E879F9',
        passiveDesc: '移速+10% · 钩索-18%，暴击科技增伤 +25%',
        passiveDescEn: 'Spd+10% · Hook-18%, Crit Tech +25%',
        maxHpBonus: 15,
        moveSpeedMult: 1.1,
        grappleCdMult: 0.82,
        airSlowMult: 1.25,
        techDmgMult: 1.25,
    },
];

export interface AfpsProfileData {
    arenaChips: number;
    upgrades: AfpsProfileUpgrades;
    bestRogueliteStage: number;
    bestEndlessFloor: number;
    bestGauntletSec: number | null;
    dailyBestSec: Record<string, number>;
    weeklyBestScore?: Record<string, number>;
    weeklyBestMedal?: Record<string, WeeklyMedalRank>;
    unlockedRelics?: AfpsRelicId[];
    equippedRelics?: AfpsRelicId[];
    codexKills?: Record<string, number>;
    lastCustomCode?: string;
    bestGauntletGhost?: GhostRunData | null;
    dailyBestGhosts?: Record<string, GhostRunData>;
    bestStyleRank: AfpsStyleRankId;
    totalElims: number;
    equippedSkin: AfpsSkinId;
    unlockedSkins: AfpsSkinId[];
    achievements: AfpsAchievementId[];
    weaponBranches?: Partial<Record<string, 'A' | 'B' | 'C'>>;
    equippedOperator?: AfpsOperatorId;
    unlockedOperators?: AfpsOperatorId[];
    tutorialDone?: boolean;
    seasonPass?: SeasonPassState;
    collectedIntel?: string[];
    trueEndingCleared?: boolean;
}

export const AFPS_PROFILE_KEY = 'sb_arena_fps_profile';
export const AFPS_PROFILE_VERSION = 1;
export const AFPS_GAUNTLET_FINISH_Z = -19.0;

export const AFPS_STYLE_RANKS: readonly AfpsStyleRankSpec[] = [
    { id: 'D', label: 'DESTRUCTIVE', minPoints: 0, color: '#94A3B8', dmgBonus: 0 },
    { id: 'C', label: 'CHAOTIC', minPoints: 25, color: '#38BDF8', dmgBonus: 0.05 },
    { id: 'B', label: 'BRUTAL', minPoints: 55, color: '#4ADE80', dmgBonus: 0.1 },
    { id: 'A', label: 'ANARCHIC', minPoints: 95, color: '#FACC15', dmgBonus: 0.16 },
    { id: 'S', label: 'SUPREME', minPoints: 145, color: '#F97316', dmgBonus: 0.24 },
    { id: 'SS', label: 'SHINING', minPoints: 205, color: '#EC4899', dmgBonus: 0.32 },
    { id: 'SSS', label: 'ULTRA-GRAPPLE', minPoints: 280, color: '#EF4444', dmgBonus: 0.42 },
];

export function resolveStyleRank(points: number): AfpsStyleRankSpec {
    let cur = AFPS_STYLE_RANKS[0];
    for (let i = 0; i < AFPS_STYLE_RANKS.length; i++) {
        if (points >= AFPS_STYLE_RANKS[i].minPoints) cur = AFPS_STYLE_RANKS[i];
    }
    return cur;
}

export function getGauntletMedal(seconds: number): GauntletMedal {
    if (seconds <= 18.0) return 'platinum';
    if (seconds <= 25.0) return 'gold';
    if (seconds <= 34.0) return 'silver';
    return 'bronze';
}

export const PERIMETER_WALLS: readonly ArenaBlockSpec[] = [
    { id: 'wall_l', x: -16, y: 6.5, z: 0, sx: 2, sy: 13, sz: 48, accent: 'wall' },
    { id: 'wall_r', x: 16, y: 6.5, z: 0, sx: 2, sy: 13, sz: 48, accent: 'wall' },
    { id: 'wall_n', x: 0, y: 5.5, z: -24, sx: 34, sy: 11, sz: 2, accent: 'wall' },
    { id: 'wall_s', x: 0, y: 5.5, z: 24, sx: 34, sy: 11, sz: 2, accent: 'wall' },
    { id: 'para_1', x: -9.5, y: 11.4, z: -23.6, sx: 4.0, sy: 1.5, sz: 2.2, accent: 'parapet' },
    { id: 'para_2', x: 0.0, y: 11.4, z: -23.6, sx: 4.4, sy: 1.5, sz: 2.2, accent: 'parapet' },
    { id: 'para_3', x: 9.5, y: 11.4, z: -23.6, sx: 4.0, sy: 1.5, sz: 2.2, accent: 'parapet' },
];

/** 6 Modular Handcrafted Greybox Roguelite Rooms (Zero extra 3D asset cost!) */
export const AFPS_ROGUELITE_STAGES: readonly AfpsStageSpec[] = [
    // Room 1: Classic 00:15 Central Sloped Ramp + Jump Pads + Explosive Barrels + Parkour Rings!
    {
        index: 0,
        id: 'room_1_ramp',
        name: '房间 1/6 · 中央斜坡廊道',
        subtitle: '踩弹射跳板飞跃油桶阵，穿空中能量环充能，蓝拳 [V] 弹反红球！',
        rewardChips: 75,
        objectiveType: 'elim',
        playerSpawn: { x: 0.2, y: 0, z: 13.5 },
        ramps: [{ id: 'r1_center', x: 0, sx: 8.4, zLow: 8.0, zHigh: -2.0, yLow: 0, yHigh: 3.0 }],
        blocks: [
            ...PERIMETER_WALLS,
            { id: 'r1_yl', x: -4.2, y: 6.6, z: -15.8, sx: 1.15, sy: 7.4, sz: 1.15, accent: 'yellow' },
            { id: 'r1_yr', x: 4.2, y: 6.6, z: -15.8, sx: 1.15, sy: 7.4, sz: 1.15, accent: 'yellow' },
            { id: 'r1_deck', x: 0, y: 1.5, z: -10.0, sx: 16.0, sy: 3.0, sz: 16.0, accent: 'platform' },
            { id: 'r1_wl', x: -6.4, y: 2.3, z: 5.5, sx: 4.4, sy: 4.6, sz: 9.0, accent: 'platform' },
            { id: 'r1_ll', x: -11.8, y: 2.4, z: -6.0, sx: 6.4, sy: 4.8, sz: 12.0, accent: 'platform' },
            { id: 'r1_lr', x: 11.8, y: 2.4, z: 2.5, sx: 6.4, sy: 4.8, sz: 12.0, accent: 'platform' },
        ],
        enemies: [
            { role: 'assault', x: -1.4, y: 3.6, z: -5.2, hp: 75 },
            { role: 'assault', x: 3.6, y: 3.0, z: -11.5, hp: 75 },
            { role: 'assault', x: -5.2, y: 3.0, z: -13.5, hp: 75 },
            { role: 'assault', x: 8.8, y: 4.8, z: 2.0, hp: 75 },
        ],
        jumpPads: [
            { id: 'jp1_l', x: -6.2, y: 0.05, z: 11.2, powerY: 16.5, boostFwd: 7.5 },
            { id: 'jp1_r', x: 6.2, y: 0.05, z: 11.2, powerY: 16.5, boostFwd: 7.5 },
        ],
        barrels: [
            { id: 'br1_1', x: -1.8, y: 3.0, z: -7.2 },
            { id: 'br1_2', x: 3.2, y: 3.0, z: -10.2 },
            { id: 'br1_3', x: 9.6, y: 4.8, z: 3.8 },
        ],
        parkourRings: [
            { id: 'pr1_1', x: 0, y: 6.8, z: 2.5, radius: 2.2 },
            { id: 'pr1_2', x: 6.2, y: 7.4, z: 4.5, radius: 2.2 },
        ],
    },
    // Room 2: Twin Yellow Sniper Towers — Shield Pylon Core Sabotage!
    {
        index: 1,
        id: 'room_2_snipers',
        name: '房间 2/6 · 能量核破坏战',
        subtitle: '先摧毁双高台护盾能量核（解除狙击手减伤），善用弹反与油桶连锁爆破！',
        rewardChips: 105,
        objectiveType: 'cores',
        playerSpawn: { x: 0, y: 0, z: 16.0 },
        ramps: [
            { id: 'r2_rl', x: -8.5, sx: 4.8, zLow: 9.0, zHigh: -3.0, yLow: 0, yHigh: 3.8 },
            { id: 'r2_rr', x: 8.5, sx: 4.8, zLow: 9.0, zHigh: -3.0, yLow: 0, yHigh: 3.8 },
        ],
        blocks: [
            ...PERIMETER_WALLS,
            { id: 'r2_tl', x: -8.5, y: 1.9, z: -10.5, sx: 8.0, sy: 3.8, sz: 15.0, accent: 'platform' },
            { id: 'r2_tr', x: 8.5, y: 1.9, z: -10.5, sx: 8.0, sy: 3.8, sz: 15.0, accent: 'platform' },
            { id: 'r2_yl', x: -3.2, y: 5.5, z: -4.0, sx: 1.2, sy: 11.0, sz: 1.2, accent: 'yellow' },
            { id: 'r2_yr', x: 3.2, y: 5.5, z: -4.0, sx: 1.2, sy: 11.0, sz: 1.2, accent: 'yellow' },
            { id: 'r2_cov', x: 0, y: 1.2, z: 4.5, sx: 5.4, sy: 2.4, sz: 2.2, accent: 'platform' },
        ],
        enemies: [
            { role: 'sniper', x: -8.5, y: 3.8, z: -14.5, hp: 70 },
            { role: 'sniper', x: 8.5, y: 3.8, z: -14.5, hp: 70 },
            { role: 'assault', x: -2.0, y: 0, z: -6.0, hp: 85 },
            { role: 'assault', x: 2.5, y: 0, z: -11.0, hp: 85 },
            { role: 'assault', x: 0, y: 0, z: -16.5, hp: 85 },
        ],
        cores: [
            { id: 'core2_l', x: -8.5, y: 3.8, z: -8.2, hp: 90 },
            { id: 'core2_r', x: 8.5, y: 3.8, z: -8.2, hp: 90 },
        ],
        jumpPads: [
            { id: 'jp2_c', x: 0, y: 0.05, z: 10.2, powerY: 17.5, boostFwd: 9.0 },
        ],
        barrels: [
            { id: 'br2_1', x: -7.4, y: 3.8, z: -12.6 },
            { id: 'br2_2', x: 7.4, y: 3.8, z: -12.6 },
            { id: 'br2_3', x: 0, y: 0, z: -9.0 },
        ],
        parkourRings: [
            { id: 'pr2_1', x: 0, y: 8.2, z: -1.0, radius: 2.3 },
        ],
    },
    // Room 3: Vertical Grapple Skywell — Signal Beacon Hack + Parkour Rings + Laser Gate Cache!
    {
        index: 2,
        id: 'room_3_skywell',
        name: '房间 3/6 · 信号塔占点黑入',
        subtitle: '占领中央高台信号区至 100% 破译！可放 [Q] 浮游炮减速控场并穿环回能',
        rewardChips: 135,
        objectiveType: 'hack',
        playerSpawn: { x: 0, y: 0, z: 17.0 },
        ramps: [{ id: 'r3_r', x: 0, sx: 6.4, zLow: 11.75, zHigh: 3.75, yLow: 0, yHigh: 2.6 }],
        blocks: [
            ...PERIMETER_WALLS,
            { id: 'r3_p1', x: 0, y: 1.3, z: 0.5, sx: 7.2, sy: 2.6, sz: 6.5, accent: 'platform' },
            { id: 'r3_p2', x: -9.0, y: 2.6, z: -6.5, sx: 7.0, sy: 5.2, sz: 7.0, accent: 'platform' },
            { id: 'r3_p3', x: 9.0, y: 2.6, z: -6.5, sx: 7.0, sy: 5.2, sz: 7.0, accent: 'platform' },
            { id: 'r3_p4', x: 0, y: 3.2, z: -15.5, sx: 10.5, sy: 6.4, sz: 7.0, accent: 'platform' },
            { id: 'r3_y1', x: -5.0, y: 6.0, z: 1.0, sx: 1.2, sy: 12.0, sz: 1.2, accent: 'yellow' },
            { id: 'r3_y2', x: 5.0, y: 6.0, z: 1.0, sx: 1.2, sy: 12.0, sz: 1.2, accent: 'yellow' },
            { id: 'r3_y3', x: 0, y: 6.5, z: -8.5, sx: 1.3, sy: 13.0, sz: 1.3, accent: 'yellow' },
        ],
        enemies: [
            { role: 'sniper', x: 0, y: 6.4, z: -16.0, hp: 80 },
            { role: 'assault', x: -9.0, y: 5.2, z: -6.5, hp: 90 },
            { role: 'assault', x: 9.0, y: 5.2, z: -6.5, hp: 90 },
            { role: 'assault', x: -3.5, y: 0, z: -11.0, hp: 90 },
            { role: 'assault', x: 3.5, y: 0, z: -11.0, hp: 90 },
            { role: 'sniper', x: -10.0, y: 5.2, z: -4.0, hp: 75 },
        ],
        hackZone: { x: 0, y: 2.6, z: 0.5, radius: 4.2, durationSec: 6.5 },
        jumpPads: [
            { id: 'jp3_l', x: -7.5, y: 0.05, z: 7.5, powerY: 18.0, boostFwd: 7.5 },
            { id: 'jp3_r', x: 7.5, y: 0.05, z: 7.5, powerY: 18.0, boostFwd: 7.5 },
        ],
        parkourRings: [
            { id: 'pr3_1', x: -5.5, y: 8.6, z: -2.0, radius: 2.3 },
            { id: 'pr3_2', x: 5.5, y: 8.6, z: -2.0, radius: 2.3 },
            { id: 'pr3_3', x: 0, y: 9.8, z: -8.5, radius: 2.4 },
        ],
        barrels: [
            { id: 'br3_1', x: -8.5, y: 5.2, z: -5.0 },
            { id: 'br3_2', x: 8.5, y: 5.2, z: -5.0 },
        ],
        gatePuzzles: [
            {
                id: 'gp3_cache',
                switchX: -4.2,
                switchY: 4.4,
                switchZ: -2.5,
                gateX: 0,
                gateY: 1.8,
                gateZ: 12.8,
                sx: 4.6,
                sy: 3.2,
                sz: 0.5,
                rewardX: 0,
                rewardY: 0.8,
                rewardZ: 14.5,
            },
        ],
    },
    // Room 4: Shield Bastion Corridor — Switch-Gate Laser Barrier + Grapple-Yank + Explosive Barrels!
    {
        index: 3,
        id: 'room_4_bastion',
        name: '房间 4/6 · 机关盾阵突破',
        subtitle: '击碎左侧蓝晶开关解除激光屏障，钩索拉盾破防或绕背触发 1.8× 背刺！',
        rewardChips: 165,
        objectiveType: 'elim',
        playerSpawn: { x: 0, y: 0, z: 16.5 },
        ramps: [{ id: 'r4_c', x: 0, sx: 9.6, zLow: 6.0, zHigh: -4.0, yLow: 0, yHigh: 3.2 }],
        blocks: [
            ...PERIMETER_WALLS,
            { id: 'r4_top', x: 0, y: 1.6, z: -12.0, sx: 20.0, sy: 3.2, sz: 16.0, accent: 'platform' },
            { id: 'r4_c1', x: -5.2, y: 1.2, z: 8.5, sx: 3.2, sy: 2.4, sz: 2.2, accent: 'platform' },
            { id: 'r4_c2', x: 5.2, y: 1.2, z: 8.5, sx: 3.2, sy: 2.4, sz: 2.2, accent: 'platform' },
            { id: 'r4_yl', x: -7.5, y: 5.8, z: -2.0, sx: 1.2, sy: 11.6, sz: 1.2, accent: 'yellow' },
            { id: 'r4_yr', x: 7.5, y: 5.8, z: -2.0, sx: 1.2, sy: 11.6, sz: 1.2, accent: 'yellow' },
        ],
        enemies: [
            { role: 'shield', x: -2.6, y: 3.2, z: -5.5, hp: 120 },
            { role: 'shield', x: 2.6, y: 3.2, z: -5.5, hp: 120 },
            { role: 'sniper', x: 0, y: 3.2, z: -16.5, hp: 85 },
            { role: 'assault', x: -6.5, y: 3.2, z: -12.0, hp: 95 },
            { role: 'assault', x: 6.5, y: 3.2, z: -12.0, hp: 95 },
        ],
        jumpPads: [
            { id: 'jp4_l', x: -9.5, y: 0.05, z: 10.5, powerY: 17.5, boostFwd: 8.5 },
            { id: 'jp4_r', x: 9.5, y: 0.05, z: 10.5, powerY: 17.5, boostFwd: 8.5 },
        ],
        barrels: [
            { id: 'br4_1', x: 0, y: 3.2, z: -5.8 },
            { id: 'br4_2', x: -6.0, y: 3.2, z: -10.5 },
            { id: 'br4_3', x: 6.0, y: 3.2, z: -10.5 },
        ],
        gatePuzzles: [
            {
                id: 'gp4_flank',
                switchX: -7.5,
                switchY: 6.2,
                switchZ: 1.2,
                gateX: -12.0,
                gateY: 2.0,
                gateZ: -1.5,
                sx: 5.6,
                sy: 4.0,
                sz: 0.6,
                rewardX: -12.0,
                rewardY: 0.9,
                rewardZ: -6.5,
            },
        ],
    },
    // Room 5: Crossfire Overpass — 3 Reactor Core Sabotage + Parkour Loops!
    {
        index: 4,
        id: 'room_5_overpass',
        name: '房间 5/6 · 三核反应堆破袭',
        subtitle: '高速跃桥摧毁 3 座高能反应堆核心，穿越金环无缝续接钩索！',
        rewardChips: 200,
        objectiveType: 'cores',
        playerSpawn: { x: 0, y: 0, z: 17.5 },
        ramps: [
            { id: 'r5_r1', x: -10.5, sx: 4.8, zLow: 10.0, zHigh: -2.0, yLow: 0, yHigh: 3.8 },
            { id: 'r5_r2', x: 10.5, sx: 4.8, zLow: 10.0, zHigh: -2.0, yLow: 0, yHigh: 3.8 },
        ],
        blocks: [
            ...PERIMETER_WALLS,
            { id: 'r5_bridge', x: 0, y: 3.4, z: -5.0, sx: 26.0, sy: 0.8, sz: 6.0, accent: 'platform' },
            { id: 'r5_pil1', x: -5.5, y: 5.5, z: -5.0, sx: 1.3, sy: 11.0, sz: 1.3, accent: 'yellow' },
            { id: 'r5_pil2', x: 5.5, y: 5.5, z: -5.0, sx: 1.3, sy: 11.0, sz: 1.3, accent: 'yellow' },
            { id: 'r5_back', x: 0, y: 1.8, z: -16.0, sx: 14.0, sy: 3.6, sz: 7.5, accent: 'platform' },
            { id: 'r5_mid', x: 0, y: 1.0, z: 5.5, sx: 4.2, sy: 2.0, sz: 3.0, accent: 'platform' },
        ],
        enemies: [
            { role: 'shield', x: 0, y: 3.8, z: -5.0, hp: 130 },
            { role: 'sniper', x: -9.5, y: 3.8, z: -5.0, hp: 90 },
            { role: 'sniper', x: 9.5, y: 3.8, z: -5.0, hp: 90 },
            { role: 'assault', x: -4.5, y: 3.6, z: -15.5, hp: 100 },
            { role: 'assault', x: 4.5, y: 3.6, z: -15.5, hp: 100 },
            { role: 'assault', x: 0, y: 0, z: -10.5, hp: 100 },
        ],
        cores: [
            { id: 'core5_l', x: -9.8, y: 3.8, z: -6.8, hp: 95 },
            { id: 'core5_r', x: 9.8, y: 3.8, z: -6.8, hp: 95 },
            { id: 'core5_b', x: 0, y: 3.6, z: -17.2, hp: 115 },
        ],
        jumpPads: [
            { id: 'jp5_c', x: 0, y: 0.05, z: 11.5, powerY: 18.0, boostFwd: 8.0 },
        ],
        barrels: [
            { id: 'br5_1', x: -2.2, y: 3.8, z: -5.0 },
            { id: 'br5_2', x: 2.2, y: 3.8, z: -5.0 },
            { id: 'br5_3', x: 0, y: 3.6, z: -14.8 },
        ],
        parkourRings: [
            { id: 'pr5_1', x: -5.5, y: 9.2, z: -1.0, radius: 2.3 },
            { id: 'pr5_2', x: 5.5, y: 9.2, z: -1.0, radius: 2.3 },
        ],
    },
    // Room 6: FINAL BOSS — OMEGA-09 TITAN MECH (2-Phase Parry + Aegis Shield Crystal Encounter!)
    {
        index: 5,
        id: 'room_6_finale',
        name: '房间 6/6 · OMEGA-09 机甲决战',
        subtitle: '蓝拳 [V] 弹反泰坦等离子球重创核心！二阶段钩索登高击碎护盾晶柱破防！',
        rewardChips: 320,
        objectiveType: 'boss',
        playerSpawn: { x: 0, y: 0, z: 17.0 },
        ramps: [
            { id: 'r6_c', x: 0, sx: 8.6, zLow: 8.0, zHigh: -2.0, yLow: 0, yHigh: 3.2 },
        ],
        blocks: [
            ...PERIMETER_WALLS,
            { id: 'r6_deck', x: 0, y: 1.6, z: -10.5, sx: 18.0, sy: 3.2, sz: 17.0, accent: 'platform' },
            { id: 'r6_tl', x: -11.5, y: 2.8, z: -10.5, sx: 5.8, sy: 5.6, sz: 14.0, accent: 'platform' },
            { id: 'r6_tr', x: 11.5, y: 2.8, z: -10.5, sx: 5.8, sy: 5.6, sz: 14.0, accent: 'platform' },
            { id: 'r6_yl', x: -4.5, y: 6.6, z: -15.5, sx: 1.25, sy: 7.8, sz: 1.25, accent: 'yellow' },
            { id: 'r6_yr', x: 4.5, y: 6.6, z: -15.5, sx: 1.25, sy: 7.8, sz: 1.25, accent: 'yellow' },
            { id: 'r6_y3', x: -4.5, y: 5.0, z: 3.0, sx: 1.15, sy: 10.0, sz: 1.15, accent: 'yellow' },
            { id: 'r6_y4', x: 4.5, y: 5.0, z: 3.0, sx: 1.15, sy: 10.0, sz: 1.15, accent: 'yellow' },
        ],
        enemies: [
            { role: 'assault', x: -5.2, y: 3.2, z: -6.5, hp: 95 },
            { role: 'assault', x: 5.2, y: 3.2, z: -6.5, hp: 95 },
        ],
        boss: {
            name: 'OMEGA-09 泰坦机甲',
            x: 0,
            y: 3.2,
            z: -11.5,
            hp: 680,
            crystalSpawns: [
                { x: -11.5, y: 5.6, z: -10.5 },
                { x: 11.5, y: 5.6, z: -10.5 },
            ],
        },
        jumpPads: [
            { id: 'jp6_l', x: -8.2, y: 0.05, z: 8.5, powerY: 18.5, boostFwd: 8.5 },
            { id: 'jp6_r', x: 8.2, y: 0.05, z: 8.5, powerY: 18.5, boostFwd: 8.5 },
            { id: 'jp6_c', x: 0, y: 3.25, z: -3.2, powerY: 16.5, boostFwd: 0 },
        ],
        barrels: [
            { id: 'br6_1', x: -4.8, y: 3.2, z: -10.0 },
            { id: 'br6_2', x: 4.8, y: 3.2, z: -10.0 },
            { id: 'br6_3', x: -4.8, y: 3.2, z: -14.0 },
            { id: 'br6_4', x: 4.8, y: 3.2, z: -14.0 },
        ],
        parkourRings: [
            { id: 'pr6_1', x: -7.5, y: 9.2, z: -3.5, radius: 2.3 },
            { id: 'pr6_2', x: 7.5, y: 9.2, z: -3.5, radius: 2.3 },
        ],
    },
];

/** Stage 13: True Ending Secret Finale 3D Special Arena — ECLIPSE CITADEL (Suspended Sky-Bridges + MIRAGE-ZERO APEX!) */
export const AFPS_TRUE_ENDING_STAGE: AfpsStageSpec = {
    index: 6,
    id: 'r7_eclipse_citadel',
    name: '日蚀浮空圣殿 · ECLIPSE CITADEL',
    subtitle: '真结局终极协议：驾驭双侧浮空跳板与光环，在镜像反击窗内击破 MIRAGE-ZERO APEX！',
    rewardChips: 300,
    objectiveType: 'boss',
    playerSpawn: { x: 0, y: 0, z: 18.2 },
    ramps: [
        { id: 'ec_r1', x: -6.8, sx: 4.8, zLow: 11.5, zHigh: 3.0, yLow: 0, yHigh: 3.4 },
        { id: 'ec_r2', x: 6.8, sx: 4.8, zLow: 11.5, zHigh: 3.0, yLow: 0, yHigh: 3.4 },
    ],
    blocks: [
        ...PERIMETER_WALLS,
        { id: 'ec_bridge_l', x: -8.2, y: 1.7, z: -4.5, sx: 6.4, sy: 3.4, sz: 14.0, accent: 'platform' },
        { id: 'ec_bridge_r', x: 8.2, y: 1.7, z: -4.5, sx: 6.4, sy: 3.4, sz: 14.0, accent: 'platform' },
        { id: 'ec_altar', x: 0, y: 1.1, z: -13.5, sx: 14.0, sy: 2.2, sz: 7.5, accent: 'platform' },
        { id: 'ec_monolith_l', x: -13.2, y: 5.5, z: -12.0, sx: 2.2, sy: 11.0, sz: 2.2, accent: 'yellow' },
        { id: 'ec_monolith_r', x: 13.2, y: 5.5, z: -12.0, sx: 2.2, sy: 11.0, sz: 2.2, accent: 'yellow' },
        { id: 'ec_y1', x: -3.8, y: 6.8, z: 1.5, sx: 1.2, sy: 13.6, sz: 1.2, accent: 'yellow' },
        { id: 'ec_y2', x: 3.8, y: 6.8, z: 1.5, sx: 1.2, sy: 13.6, sz: 1.2, accent: 'yellow' },
        { id: 'ec_y3', x: 0, y: 8.2, z: -6.5, sx: 1.3, sy: 12.0, sz: 1.3, accent: 'yellow' },
    ],
    enemies: [
        { role: 'drone', x: -9.5, y: 6.2, z: -3.0, hp: 75 },
        { role: 'drone', x: 9.5, y: 6.2, z: -3.0, hp: 75 },
        { role: 'sniper', x: -8.2, y: 3.4, z: -8.0, hp: 90 },
        { role: 'sniper', x: 8.2, y: 3.4, z: -8.0, hp: 90 },
    ],
    barrels: [
        { id: 'ec_b1', x: -6.2, y: 3.4, z: -2.0 },
        { id: 'ec_b2', x: 6.2, y: 3.4, z: -2.0 },
    ],
    jumpPads: [
        { id: 'jp_ec1', x: -12.0, y: 0.05, z: 10.0, powerY: 18.5, boostFwd: 9.5 },
        { id: 'jp_ec2', x: 12.0, y: 0.05, z: 10.0, powerY: 18.5, boostFwd: 9.5 },
        { id: 'jp_ec3', x: -8.2, y: 3.45, z: -10.5, powerY: 16.5, boostFwd: 8.0 },
        { id: 'jp_ec4', x: 8.2, y: 3.45, z: -10.5, powerY: 16.5, boostFwd: 8.0 },
    ],
    parkourRings: [
        { id: 'pr_ec1', x: -6.0, y: 8.8, z: 0.5, radius: 2.4 },
        { id: 'pr_ec2', x: 6.0, y: 8.8, z: 0.5, radius: 2.4 },
        { id: 'pr_ec3', x: 0, y: 10.2, z: -6.5, radius: 2.5 },
    ],
    boss: {
        name: 'MIRAGE-ZERO APEX',
        variant: 'mirage',
        x: 0,
        y: 4.8,
        z: -13.0,
        hp: 1450,
        crystalSpawns: [
            { x: -9.5, y: 6.4, z: -10.0 },
            { x: 9.5, y: 6.4, z: -10.0 },
        ],
    },
};

/** Titanfall-inspired Grapple Speedrun Gauntlet Track + Kinetic Jump Pads & Time-Shave Parkour Rings! */
export const AFPS_GAUNTLET_STAGE: AfpsStageSpec = {
    index: 0,
    id: 'gauntlet_01',
    name: '极速钩索试炼场 · 赛道 #1',
    subtitle: '穿金环减时 -1.5s + 充能！消灭全部 12 靶并冲过终点金门冲击白金牌',
    rewardChips: 110,
    objectiveType: 'elim',
    playerSpawn: { x: 0, y: 0, z: 18.5 },
    ramps: [
        { id: 'g_ramp1', x: 0, sx: 8.4, zLow: 11.0, zHigh: 1.0, yLow: 0, yHigh: 3.0 },
    ],
    blocks: [
        ...PERIMETER_WALLS,
        { id: 'g_deck', x: 0, y: 1.5, z: -6.5, sx: 14.0, sy: 3.0, sz: 15.0, accent: 'platform' },
        { id: 'g_lpad', x: -10.5, y: 2.4, z: -2.0, sx: 6.2, sy: 4.8, sz: 12.0, accent: 'platform' },
        { id: 'g_rpad', x: 10.5, y: 2.4, z: -8.0, sx: 6.2, sy: 4.8, sz: 12.0, accent: 'platform' },
        { id: 'g_y1', x: -4.2, y: 5.8, z: 5.5, sx: 1.2, sy: 11.6, sz: 1.2, accent: 'yellow' },
        { id: 'g_y2', x: 4.2, y: 5.8, z: 5.5, sx: 1.2, sy: 11.6, sz: 1.2, accent: 'yellow' },
        { id: 'g_y3', x: -4.2, y: 6.5, z: -18.5, sx: 1.35, sy: 10.0, sz: 1.35, accent: 'yellow' },
        { id: 'g_y4', x: 4.2, y: 6.5, z: -18.5, sx: 1.35, sy: 10.0, sz: 1.35, accent: 'yellow' },
    ],
    enemies: [
        { role: 'target', x: -2.4, y: 0.6, z: 10.0, hp: 30 },
        { role: 'target', x: 2.4, y: 1.2, z: 8.0, hp: 30 },
        { role: 'target', x: 0, y: 2.4, z: 4.0, hp: 30 },
        { role: 'target', x: -10.2, y: 4.8, z: 1.5, hp: 30 },
        { role: 'target', x: -10.2, y: 4.8, z: -4.5, hp: 30 },
        { role: 'target', x: -2.8, y: 3.0, z: -2.0, hp: 30 },
        { role: 'target', x: 2.8, y: 3.0, z: -4.5, hp: 30 },
        { role: 'target', x: 10.2, y: 4.8, z: -5.5, hp: 30 },
        { role: 'target', x: 10.2, y: 4.8, z: -11.5, hp: 30 },
        { role: 'target', x: -3.2, y: 3.0, z: -11.5, hp: 30 },
        { role: 'target', x: 3.2, y: 3.0, z: -11.5, hp: 30 },
        { role: 'target', x: 0, y: 0.2, z: -16.5, hp: 30 },
    ],
    jumpPads: [
        { id: 'jp_g1', x: -5.2, y: 0.05, z: 13.0, powerY: 17.5, boostFwd: 9.0 },
        { id: 'jp_g2', x: 5.2, y: 0.05, z: 13.0, powerY: 17.5, boostFwd: 9.0 },
    ],
    parkourRings: [
        { id: 'pr_g1', x: 0, y: 6.4, z: 5.5, radius: 2.4 },
        { id: 'pr_g2', x: -6.5, y: 7.8, z: -1.5, radius: 2.4 },
        { id: 'pr_g3', x: 6.5, y: 7.8, z: -7.5, radius: 2.4 },
        { id: 'pr_g4', x: 0, y: 5.8, z: -14.5, radius: 2.4 },
    ],
};

export const AFPS_MODS: readonly AfpsModSpec[] = [
    // Mobility & Air Bullet-Time
    {
        id: 'air_bullet_time',
        archetype: 'mobility',
        name: '滞空超频',
        tag: '机动',
        desc: '空中 [Shift] 子弹时间上限 +1.8s，且慢动作期间伤害 +25%',
        shortStat: '+1.8s · +25%',
        color: '#38BDF8',
        maxStacks: 2,
    },
    {
        id: 'double_grapple',
        archetype: 'mobility',
        name: '双线钩索',
        tag: '机动',
        desc: '钩索充能上限变为 2 次，空中无缝连续飞荡变向',
        shortStat: '×2 充能',
        color: '#38BDF8',
        maxStacks: 1,
    },
    {
        id: 'grapple_slam',
        archetype: 'mobility',
        name: '飞荡震地',
        tag: '机动',
        desc: '高速落地瞬间释放 5.5m 震荡波，击飞并重创周围红军',
        shortStat: '5.5m 震波',
        color: '#38BDF8',
        maxStacks: 2,
    },
    {
        id: 'double_jump',
        archetype: 'mobility',
        name: '喷射二段跳',
        tag: '机动',
        desc: '解锁空中二段跳，拉高空中射击与越盾机动高度',
        shortStat: '+1 空中跳',
        color: '#38BDF8',
        maxStacks: 1,
    },
    // Weapon Overdrive
    {
        id: 'explosive_ar',
        archetype: 'weapon',
        name: '爆裂光球弹',
        tag: '武器',
        desc: '步枪命中触发 2.8m 爆裂光球范围溅射，附带 +12 AoE 伤害',
        shortStat: '2.8m · +12',
        color: '#F59E0B',
        maxStacks: 2,
    },
    {
        id: 'sniper_reset',
        archetype: 'weapon',
        name: '穿云连狙',
        tag: '武器',
        desc: '轨道狙击击杀瞬间重置钩索冷却并自动返还 1 发弹药',
        shortStat: '击杀返弹+钩',
        color: '#F59E0B',
        maxStacks: 1,
    },
    {
        id: 'cluster_grenade',
        archetype: 'weapon',
        name: '子母破片雷',
        tag: '武器',
        desc: '[G] 破片手雷爆炸范围 +35% 且伤害提升，轰穿盾阵',
        shortStat: '[G] +35% 范围',
        color: '#F59E0B',
        maxStacks: 2,
    },
    {
        id: 'quick_reload',
        archetype: 'weapon',
        name: '战术快扩',
        tag: '武器',
        desc: '全枪械换弹提速 40%，射击射速提升 +15%',
        shortStat: '+40% 换弹',
        color: '#F59E0B',
        maxStacks: 2,
    },
    // Style & Siphon
    {
        id: 'fist_lunge',
        archetype: 'style',
        name: '蓝拳破甲冲',
        tag: '风格',
        desc: '[V] 蓝拳突刺距离延长、伤害 +35 且击杀立刻回盾 +24',
        shortStat: '[V] +35 · +24',
        color: '#EC4899',
        maxStacks: 2,
    },
    {
        id: 'style_siphon',
        archetype: 'style',
        name: '狂飙虹吸',
        tag: '风格',
        desc: '空中/近战/风格击杀的护盾回复量翻倍，越残血越能秀',
        shortStat: '×2 回盾',
        color: '#EC4899',
        maxStacks: 2,
    },
    {
        id: 'headhunter',
        archetype: 'style',
        name: '猎头焦点',
        tag: '风格',
        desc: '爆头伤害倍率提升至 2.1× 并额外狂涨风格评级分数',
        shortStat: '2.1× 爆头',
        color: '#EC4899',
        maxStacks: 2,
    },
    {
        id: 'shield_capacitor',
        archetype: 'style',
        name: '扩容护盾芯',
        tag: '风格',
        desc: '本局最大生命/护盾 +35 并立刻全额恢复至满状态',
        shortStat: '+35 满盾',
        color: '#EC4899',
        maxStacks: 2,
    },
];

export const AFPS_UPGRADES: readonly AfpsUpgradeSpec[] = [
    {
        id: 'maxHp',
        name: '战术护盾',
        maxLevel: 5,
        costs: [65, 120, 185, 260, 350],
        perLevelDesc: '+15 最大护盾',
        shortStat: '+15',
        color: '#4ADE80',
    },
    {
        id: 'grappleCd',
        name: '绞盘超频',
        maxLevel: 5,
        costs: [60, 115, 180, 250, 340],
        perLevelDesc: '-12% 钩索冷却',
        shortStat: '-12%',
        color: '#38BDF8',
    },
    {
        id: 'airSlowMax',
        name: '滞空核心',
        maxLevel: 5,
        costs: [55, 110, 175, 245, 330],
        perLevelDesc: '+0.4s 空中慢动作',
        shortStat: '+0.4s',
        color: '#A855F7',
    },
    {
        id: 'weaponDmg',
        name: '枪管增压',
        maxLevel: 5,
        costs: [70, 130, 200, 280, 380],
        perLevelDesc: '+8% 全武器伤害',
        shortStat: '+8%',
        color: '#F59E0B',
    },
];

export function createDefaultAfpsProfile(): AfpsProfileData {
    return {
        arenaChips: 0,
        upgrades: {
            maxHp: 0,
            grappleCd: 0,
            airSlowMax: 0,
            weaponDmg: 0,
        },
        bestRogueliteStage: 0,
        bestEndlessFloor: 0,
        bestGauntletSec: null,
        dailyBestSec: {},
        weeklyBestScore: {},
        weeklyBestMedal: {},
        bestStyleRank: 'D',
        totalElims: 0,
        equippedSkin: 'standard',
        unlockedSkins: ['standard'],
        achievements: [],
        weaponBranches: {},
        equippedOperator: 'vanguard',
        unlockedOperators: ['vanguard'],
        unlockedRelics: ['zero_cd_hook'],
        equippedRelics: ['zero_cd_hook'],
        codexKills: {},
        lastCustomCode: '',
        tutorialDone: false,
        seasonPass: createDefaultSeasonState(),
        collectedIntel: [],
        trueEndingCleared: false,
    };
}

/** Idempotently unlock a Steam/TapTap achievement on the player profile and grant its chip bounty. */
export function grantAfpsAchievement(profile: AfpsProfileData, id: AfpsAchievementId): AfpsAchievementSpec | null {
    if (!Array.isArray(profile.achievements)) profile.achievements = [];
    if (profile.achievements.includes(id)) return null;
    const spec = AFPS_ACHIEVEMENTS.find((a) => a.id === id);
    if (!spec) return null;
    profile.achievements.push(id);
    profile.arenaChips += spec.rewardChips;
    // Reaching Tower Climber (F5) also auto-awards Prestige Void Gold skin!
    if (id === 'tower_climber' && Array.isArray(profile.unlockedSkins) && !profile.unlockedSkins.includes('void_gold')) {
        profile.unlockedSkins.push('void_gold');
    }
    return spec;
}

export function getAfpsUpgradeCost(id: AfpsUpgradeId, currentLevel: number): number | null {
    const spec = AFPS_UPGRADES.find((u) => u.id === id);
    if (!spec || currentLevel >= spec.maxLevel) return null;
    return spec.costs[currentLevel];
}
