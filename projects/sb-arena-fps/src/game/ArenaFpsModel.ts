/**
 * Pure TypeScript 3D First-Person Arena Shooter Engine for Sustainable Single-Player Edition:
 * 《灰盒钩索 FPS / Arena Grapple 3D》 (00:15–00:16 @VibeAtron)
 *
 * Sustainable Single-Player Systems + `game-feel-polish` Quantitative Engineering:
 * - 3 Playable Modes: 6-Room Modular Greybox Roguelite Run, Gauntlet Speedrun Time Trial, Classic 3v3 TDM
 * - Style Rank Engine (D -> SSS) + Aggressive Shield-Siphon on air/grapple/melee/stylish kills
 * - Air ADS Bullet-Time (0.38x world slow-mo while airborne + aiming down sights!)
 * - 12 Roguelite Tactical Mods (Double Grapple, Double Jump, Grapple Slam, Explosive AR, Sniper Reset, etc.)
 * - Distinct Enemy AI Roles: Assault, High-Ground Laser Sniper (1.1s telegraph!), Frontal Riot Shield Guard, Speedrun Targets
 * - True 3D Sloped Ramp physics, 110ms Coyote Time, 130ms Jump Buffer, Variable Jump Height, 1.45x Fall Gravity
 */

import { pickUniqueDraft } from '../framework/mvp/ProfileStore';
import { SfxBank } from '../framework/mvp/SfxBank';
import {
    AfpsWeeklyCupSpec,
    DpsTelemetryMeter,
    evaluateWeeklyMedal,
    getAfpsWeeklyCup,
    WeeklyMedalRank,
} from '../framework/mvp/Stage9Endgame';
import {
    AfpsRelicAggregate,
    AfpsRelicId,
    computeAfpsRelicMods,
    CUSTOM_DMG_MULTS,
    CUSTOM_HP_MULTS,
    CUSTOM_SPD_MULTS,
    CustomRunConfig,
    encodeCustomCode,
} from '../framework/mvp/Stage10Content';
import {
    AFPS_GRAPPLE_RELEASE_BOOST,
    AFPS_MIRAGE_COUNTER_MULT,
    AFPS_MIRAGE_COUNTER_WINDOW_SEC,
} from '../framework/mvp/Stage11Polish';
import { EncounterChoiceEffect, getIntelForStage } from '../framework/mvp/Stage13Campaign';
import {
    AFPS_GAUNTLET_FINISH_Z,
    AFPS_GAUNTLET_STAGE,
    AFPS_MODS,
    AFPS_OPERATORS,
    AFPS_ROGUELITE_STAGES,
    AFPS_SYNERGIES,
    AFPS_TRUE_ENDING_STAGE,
    AfpsBossVariant,
    AfpsBotRole,
    AfpsModId,
    AfpsModSpec,
    AfpsMutatorId,
    AfpsObjectiveType,
    AfpsOperatorId,
    AfpsOperatorSpec,
    AfpsProfileUpgrades,
    AfpsStageSpec,
    AfpsStyleRankId,
    AfpsSynergyId,
    AfpsSynergySpec,
    ArenaBlockSpec,
    ArenaGameMode,
    ArenaRampSpec,
    createDefaultAfpsProfile,
    GauntletMedal,
    getGauntletMedal,
    resolveStyleRank,
} from './ArenaFpsConfig';
import {
    AfpsTowerDifficulty,
    generateDailyGauntletStage,
    generateEndlessArenaStage,
    getTodayAfpsSeed,
} from './ArenaFpsGenerator';

export const AFPS_FIXED_DT = 1 / 60;
export const AFPS_MAX_FRAME_DT = 0.05;
export const AFPS_GRAVITY = 26;
export const AFPS_FALL_GRAVITY_MULT = 1.45;
export const AFPS_COYOTE_SEC = 0.11;
export const AFPS_JUMP_BUFFER_SEC = 0.13;
export const AFPS_HITSTOP_LIGHT_SEC = 0.028;
export const AFPS_HITSTOP_HEAVY_SEC = 0.085;
export const AFPS_HIT_FLASH_SEC = 0.075;
export const AFPS_GUTS_MIN_HP_RATIO = 0.15;
export const AFPS_GUTS_COOLDOWN_SEC = 40;
export const AFPS_EYE_HEIGHT = 1.68;
export const AFPS_MATCH_DURATION = 90;
export const AFPS_TARGET_SCORE = 15;
export const AFPS_AIR_SLOW_SCALE = 0.38;

export type FpsWeaponId = 'rifle' | 'smg' | 'shotgun' | 'sniper' | 'launcher' | 'railgun';

export const FPS_WEAPON_ORDER: readonly FpsWeaponId[] = ['rifle', 'smg', 'shotgun', 'sniper', 'launcher', 'railgun'];

export interface FpsWeaponSpec {
    id: FpsWeaponId;
    name: string;
    damage: number;
    pellets: number;
    spread: number;
    fireRate: number;
    magSize: number;
    reloadSec: number;
    recoil: number;
    accentColor: string;
    moveSpeedMult: number;
    pierce?: boolean;
    isProjectile?: boolean;
    chainArcs?: boolean;
}

export const FPS_WEAPONS: Record<FpsWeaponId, FpsWeaponSpec> = {
    rifle: {
        id: 'rifle',
        name: 'Assault Rifle',
        damage: 15,
        pellets: 1,
        spread: 0.012,
        fireRate: 0.11,
        magSize: 30,
        reloadSec: 1.1,
        recoil: 0.22,
        accentColor: '#FACC15',
        moveSpeedMult: 1.0,
    },
    smg: {
        id: 'smg',
        name: 'Pulse SMG',
        damage: 11,
        pellets: 1,
        spread: 0.024,
        fireRate: 0.064,
        magSize: 42,
        reloadSec: 0.85,
        recoil: 0.14,
        accentColor: '#A855F7',
        moveSpeedMult: 1.14,
    },
    shotgun: {
        id: 'shotgun',
        name: 'Scatter Shot',
        damage: 13,
        pellets: 6,
        spread: 0.068,
        fireRate: 0.58,
        magSize: 8,
        reloadSec: 1.28,
        recoil: 0.58,
        accentColor: '#F97316',
        moveSpeedMult: 1.03,
    },
    sniper: {
        id: 'sniper',
        name: 'Rail Sniper',
        damage: 68,
        pellets: 1,
        spread: 0.0012,
        fireRate: 0.84,
        magSize: 5,
        reloadSec: 1.4,
        recoil: 0.8,
        accentColor: '#38BDF8',
        moveSpeedMult: 0.96,
        pierce: true,
    },
    launcher: {
        id: 'launcher',
        name: 'Plasma Launcher',
        damage: 76,
        pellets: 1,
        spread: 0.006,
        fireRate: 0.78,
        magSize: 4,
        reloadSec: 1.5,
        recoil: 0.72,
        accentColor: '#10B981',
        moveSpeedMult: 0.95,
        isProjectile: true,
    },
    railgun: {
        id: 'railgun',
        name: 'Arc Railgun',
        damage: 88,
        pellets: 1,
        spread: 0.0008,
        fireRate: 0.92,
        magSize: 3,
        reloadSec: 1.55,
        recoil: 0.88,
        accentColor: '#22D3EE',
        moveSpeedMult: 0.98,
        pierce: true,
        chainArcs: true,
    },
};

export type FpsBranchSlot = 'A' | 'B' | 'C';

export interface FpsWeaponBranchSpec {
    slot: FpsBranchSlot;
    id: string;
    name: string;
    shortTag: string;
    desc: string;
    accentColor: string;
    damageMult?: number;
    fireRateMult?: number;
    pelletsOverride?: number;
    spreadOverride?: number;
    pierceOverride?: boolean;
    plasmaPulse?: boolean;
    ricochet?: boolean;
    slugBlast?: boolean;
    vortexOnHit?: boolean;
    homingSwarm?: boolean;
    novaBlast?: boolean;
    siphonOnHit?: boolean;
    empArc?: boolean;
    nukeBlast?: boolean;
}

export const FPS_WEAPON_BRANCHES: Record<FpsWeaponId, { A: FpsWeaponBranchSpec; B: FpsWeaponBranchSpec; C: FpsWeaponBranchSpec }> = {
    rifle: {
        A: { slot: 'A', id: 'ar_std', name: '标准突击', shortTag: '标准', desc: '均衡全自动步枪，稳定控枪压制', accentColor: '#FACC15' },
        B: {
            slot: 'B',
            id: 'ar_plasma',
            name: '离子脉爆',
            shortTag: '离子爆',
            desc: '破盾高能离子弹，每4发触发3.4m脉爆溅射',
            accentColor: '#38BDF8',
            damageMult: 1.12,
            plasmaPulse: true,
        },
        C: {
            slot: 'C',
            id: 'ar_rail',
            name: '过载轨道链',
            shortTag: '轨链穿甲',
            desc: '高能穿透光束弹(+45%伤)，无视防爆盾直穿敌阵',
            accentColor: '#67E8F9',
            damageMult: 1.45,
            fireRateMult: 1.42,
            pierceOverride: true,
        },
    },
    smg: {
        A: { slot: 'A', id: 'smg_rapid', name: '疾速脉冲', shortTag: '疾速', desc: '极速射速与高机动走射冲锋', accentColor: '#A855F7' },
        B: {
            slot: 'B',
            id: 'smg_ricochet',
            name: '跳弹风暴',
            shortTag: '跳弹',
            desc: '命中墙面/地面自动折返追踪9.5m内敌兵',
            accentColor: '#F472B6',
            damageMult: 1.08,
            ricochet: true,
        },
        C: {
            slot: 'C',
            id: 'smg_siphon',
            name: '虹吸纳米弹',
            shortTag: '吸血纳米',
            desc: '每3次命中虹吸回复 +2 护盾生命，近战狂飙续航',
            accentColor: '#4ADE80',
            damageMult: 1.05,
            siphonOnHit: true,
        },
    },
    shotgun: {
        A: { slot: 'A', id: 'sg_buck', name: '阔面霰弹', shortTag: '霰弹', desc: '6发广域弹丸，近距碎盾爆发', accentColor: '#F97316' },
        B: {
            slot: 'B',
            id: 'sg_slug',
            name: '龙息独头',
            shortTag: '龙息独头',
            desc: '精准穿甲独头弹+3.6m烈焰震爆与强空跳反冲',
            accentColor: '#FB923C',
            damageMult: 5.8,
            pelletsOverride: 1,
            spreadOverride: 0.008,
            pierceOverride: true,
            slugBlast: true,
        },
        C: {
            slot: 'C',
            id: 'sg_emp',
            name: '电磁束散弹',
            shortTag: '电磁散射',
            desc: '5发高压电磁散弹，瞬碎防爆盾并向邻敌跳弹电弧',
            accentColor: '#22D3EE',
            pelletsOverride: 5,
            damageMult: 1.15,
            empArc: true,
        },
    },
    sniper: {
        A: { slot: 'A', id: 'sn_pierce', name: '穿甲狙击', shortTag: '穿甲', desc: '贯穿多目标高爆狙击光束', accentColor: '#38BDF8' },
        B: {
            slot: 'B',
            id: 'sn_vortex',
            name: '磁暴引力',
            shortTag: '引力奇点',
            desc: '落点生成2.6s引力奇点，吸附6.8m敌群聚怪',
            accentColor: '#C084FC',
            damageMult: 0.88,
            vortexOnHit: true,
        },
        C: {
            slot: 'C',
            id: 'sn_double',
            name: '量子二连镜',
            shortTag: '双束穿狙',
            desc: '单发齐射双道金色穿透光束，双倍打击泰坦Boss',
            accentColor: '#FACC15',
            pelletsOverride: 2,
            spreadOverride: 0.014,
            damageMult: 0.74,
            pierceOverride: true,
        },
    },
    launcher: {
        A: { slot: 'A', id: 'rl_heavy', name: '高爆火箭', shortTag: '高爆', desc: '单发大威力等离子火箭与火箭跳', accentColor: '#10B981' },
        B: {
            slot: 'B',
            id: 'rl_homing',
            name: '追踪蜂群',
            shortTag: '追踪蜂群',
            desc: '齐射双枚自动制导微导弹，空中弯道锁敌',
            accentColor: '#67E8F9',
            damageMult: 0.62,
            homingSwarm: true,
        },
        C: {
            slot: 'C',
            id: 'rl_nuke',
            name: '核聚变迫击炮',
            shortTag: '聚变核爆',
            desc: '7.6m 超巨型金色聚变震爆 + 极限高度火箭跳',
            accentColor: '#F59E0B',
            damageMult: 1.42,
            fireRateMult: 1.25,
            nukeBlast: true,
        },
    },
    railgun: {
        A: { slot: 'A', id: 'rg_chain', name: '连锁电弧', shortTag: '连锁电弧', desc: '空中1.6×暴击并跳弹2名邻近敌人', accentColor: '#22D3EE' },
        B: {
            slot: 'B',
            id: 'rg_nova',
            name: '聚变新星',
            shortTag: '聚变新星',
            desc: '命中引爆5.5m电磁新星并回复45%空战子弹时间',
            accentColor: '#FDE047',
            damageMult: 1.08,
            novaBlast: true,
        },
        C: {
            slot: 'C',
            id: 'rg_singularity',
            name: '奇点终结炮',
            shortTag: '奇点电弧',
            desc: '同时触发 3D 引力奇点聚怪 + 连锁电弧双终极特效',
            accentColor: '#F43F5E',
            damageMult: 1.06,
            vortexOnHit: true,
        },
    },
};

export type ArenaBlock = ArenaBlockSpec;
export type ArenaRamp = ArenaRampSpec;

export interface ArenaBot {
    id: number;
    team: 'blue' | 'red';
    role: AfpsBotRole;
    alive: boolean;
    respawnTimer: number;
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    yaw: number;
    hp: number;
    maxHp: number;
    fireTimer: number;
    telegraphTimer: number;
    jumpTimer: number;
    strafeDir: number;
    strafeTimer: number;
    flashTimer: number;
    shootAnimTimer: number;
    lastHitDirX: number;
    lastHitDirZ: number;
    grounded: boolean;
    shieldBroken: boolean;
    staggerTimer: number;
    orbChargeTimer: number;
    orbChargeSpeed: number;
    orbChargeDamage: number;
    yankedTimer?: number;
}

export interface ArenaTracer {
    id: number;
    x1: number;
    y1: number;
    z1: number;
    x2: number;
    y2: number;
    z2: number;
    color: string;
    life: number;
    maxLife: number;
    isWhiteBeam: boolean;
    isArc?: boolean;
}

export interface ArenaGrenade {
    id: number;
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    fuse: number;
    active: boolean;
}

export interface ArenaPlasmaRocket {
    id: number;
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    life: number;
    damage: number;
    active: boolean;
    homing?: boolean;
    nuke?: boolean;
}

export interface ArenaForgeStation {
    x: number;
    y: number;
    z: number;
    used: boolean;
}

export interface ArenaGravityVortex {
    id: number;
    x: number;
    y: number;
    z: number;
    life: number;
    maxLife: number;
    radius: number;
    tickTimer: number;
}

export interface ArenaJumpPad {
    id: string;
    x: number;
    y: number;
    z: number;
    powerY: number;
    boostFwd: number;
    cooldown: number;
}

export interface ArenaBarrel {
    id: string;
    x: number;
    y: number;
    z: number;
    hp: number;
    alive: boolean;
    flashTimer: number;
}

export interface ArenaParkourRing {
    id: string;
    x: number;
    y: number;
    z: number;
    radius: number;
    collected: boolean;
}

export interface ArenaGatePuzzle {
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
    opened: boolean;
    rewardTaken: boolean;
}

export interface ArenaShieldCore {
    id: string;
    x: number;
    y: number;
    z: number;
    hp: number;
    maxHp: number;
    alive: boolean;
    flashTimer: number;
    isBossCrystal: boolean;
}

export interface ArenaHackZone {
    x: number;
    y: number;
    z: number;
    radius: number;
    progress: number;
    durationSec: number;
    inside: boolean;
    completed: boolean;
}

export interface ArenaEnergyOrb {
    id: number;
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    life: number;
    damage: number;
    parried: boolean;
    active: boolean;
}

export interface ArenaHoverDrone {
    active: boolean;
    x: number;
    y: number;
    z: number;
    life: number;
    maxLife: number;
    fireTimer: number;
    slowRadius: number;
}

export interface ArenaOverclockTerminal {
    x: number;
    y: number;
    z: number;
    activated: boolean;
}

export interface ArenaTitanBoss {
    active: boolean;
    alive: boolean;
    name: string;
    variant: AfpsBossVariant;
    x: number;
    y: number;
    z: number;
    yaw: number;
    hp: number;
    maxHp: number;
    phase: 1 | 2;
    shielded: boolean;
    staggerTimer: number;
    orbTimer: number;
    slamTimer: number;
    slamTelegraph: number;
    slamTelegraphMax?: number;
    slamRange?: number;
    flashTimer: number;
    crystalSpawns: readonly { x: number; y: number; z: number }[];
}

export interface FpsHitPopup {
    x: number;
    y: number;
    z: number;
    amount: number;
    kill: boolean;
    headshot: boolean;
    blocked: boolean;
}

export interface FpsInput {
    forward: number;
    right: number;
    jumpPressed: boolean;
    jumpHeld?: boolean;
    slidePressed?: boolean;
    slideHeld?: boolean;
    adsHeld?: boolean;
    grappleHeld: boolean;
    grapplePressed: boolean;
    fireHeld: boolean;
    reloadPressed: boolean;
    grenadePressed?: boolean;
    meleePressed?: boolean;
    dronePressed?: boolean;
    branchTogglePressed?: boolean;
    weaponSwitch: FpsWeaponId | null;
    aimYaw: number;
    aimPitch: number;
}

export interface FpsRunOptions {
    upgrades?: Partial<AfpsProfileUpgrades>;
    keepMods?: Partial<Record<AfpsModId, number>>;
    carryHp?: number;
    weaponBranches?: Partial<Record<FpsWeaponId, FpsBranchSlot>>;
    operatorId?: AfpsOperatorId;
    relics?: AfpsRelicId[];
    collectedIntel?: string[];
}

export interface FpsKilledBotEvent {
    id: number;
    team: 'blue' | 'red';
    role: AfpsBotRole;
    x: number;
    y: number;
    z: number;
    yaw: number;
    dirX: number;
    dirZ: number;
    headshot: boolean;
    viaMelee: boolean;
    siphonHealed: boolean;
}

export interface FpsStepEvents {
    fired: boolean;
    weaponFired: FpsWeaponId;
    reloadStarted: boolean;
    grappleAttached: boolean;
    grappleYanked: boolean;
    grappleVaulted: boolean;
    grenadeThrown: boolean;
    grenadeExploded: { x: number; y: number; z: number } | null;
    rocketExplosions: { x: number; y: number; z: number; rocketJump: boolean }[];
    barrelExplosions: { x: number; y: number; z: number }[];
    meleeSwung: boolean;
    parryTriggered: { x: number; y: number; z: number } | null;
    droneDeployed: boolean;
    jumpPadTriggered: boolean;
    ringCollected: { x: number; y: number; z: number; timeSaved: boolean } | null;
    gateOpened: { x: number; y: number; z: number } | null;
    coreDestroyed: { x: number; y: number; z: number } | null;
    hackCompleted: boolean;
    bossPhaseChanged: boolean;
    bossSlamHit: { x: number; y: number; z: number } | null;
    bossDefeated: boolean;
    slamTriggered: boolean;
    wallKickTriggered: boolean;
    slideTriggered: boolean;
    overclockActivated: boolean;
    railChainCount: number;
    branchToggled: { weapon: FpsWeaponId; slot: FpsBranchSlot } | null;
    vortexSpawned: { x: number; y: number; z: number } | null;
    ricochetHit: boolean;
    intelCollectedId: string | null;
    diveSlamImpact: { x: number; y: number; z: number } | null;
    forgeActivated: boolean;
    shieldHealed: number;
    airKill: boolean;
    styleTag: string | null;
    styleRankUp: AfpsStyleRankId | null;
    effectiveTimeScale: number;
    popups: FpsHitPopup[];
    impactPoints: { x: number; y: number; z: number; heavy: boolean; hitBot?: boolean }[];
    shieldBreaks: { x: number; y: number; z: number }[];
    killedBots: FpsKilledBotEvent[];
    playerHitAngle: number | null;
    gutsTriggered: boolean;
    playerDied: boolean;
    hitstopSec: number;
    landImpactSpeed: number;
    telegraphWarn: 'sniper' | 'boss' | null;
    stageCleared: boolean;
    modDraftReady: boolean;
    matchEnded: boolean;
}

/** Classic 00:15 Central Sloped Ramp & Arena Blocks (default for TDM & legacy tests). */
export const ARENA_RAMPS: readonly ArenaRamp[] = [
    { id: 'ramp_center', x: 0, sx: 8.4, zLow: 8.0, zHigh: -2.0, yLow: 0, yHigh: 3.0 },
];

export const ARENA_BLOCKS: readonly ArenaBlock[] = [
    { id: 'wall_l', x: -16, y: 6.5, z: 0, sx: 2, sy: 13, sz: 48, accent: 'wall' },
    { id: 'wall_r', x: 16, y: 6.5, z: 0, sx: 2, sy: 13, sz: 48, accent: 'wall' },
    { id: 'wall_n', x: 0, y: 5.5, z: -24, sx: 34, sy: 11, sz: 2, accent: 'wall' },
    { id: 'wall_s', x: 0, y: 5.5, z: 24, sx: 34, sy: 11, sz: 2, accent: 'wall' },
    { id: 'para_1', x: -9.5, y: 11.4, z: -23.6, sx: 4.0, sy: 1.5, sz: 2.2, accent: 'parapet' },
    { id: 'para_2', x: 0.0, y: 11.4, z: -23.6, sx: 4.4, sy: 1.5, sz: 2.2, accent: 'parapet' },
    { id: 'para_3', x: 9.5, y: 11.4, z: -23.6, sx: 4.0, sy: 1.5, sz: 2.2, accent: 'parapet' },
    { id: 'yel_l', x: -4.2, y: 6.6, z: -15.8, sx: 1.15, sy: 7.4, sz: 1.15, accent: 'yellow' },
    { id: 'yel_r', x: 4.2, y: 6.6, z: -15.8, sx: 1.15, sy: 7.4, sz: 1.15, accent: 'yellow' },
    { id: 'yel_sl', x: -4.2, y: 4.5, z: 16.5, sx: 1.15, sy: 9.0, sz: 1.15, accent: 'yellow' },
    { id: 'yel_sr', x: 4.2, y: 4.5, z: 16.5, sx: 1.15, sy: 9.0, sz: 1.15, accent: 'yellow' },
    { id: 'deck_n', x: 0, y: 1.5, z: -10.0, sx: 16.0, sy: 3.0, sz: 16.0, accent: 'platform' },
    { id: 'ramp_wall_l', x: -6.4, y: 2.3, z: 5.5, sx: 4.4, sy: 4.6, sz: 9.0, accent: 'platform' },
    { id: 'ledge_l', x: -11.8, y: 2.4, z: -6.0, sx: 6.4, sy: 4.8, sz: 12.0, accent: 'platform' },
    { id: 'ledge_r', x: 11.8, y: 2.4, z: 2.5, sx: 6.4, sy: 4.8, sz: 12.0, accent: 'platform' },
    { id: 'cov_n1', x: -5.4, y: 3.9, z: -8.5, sx: 2.6, sy: 1.8, sz: 1.8, accent: 'platform' },
    { id: 'cov_n2', x: 5.4, y: 3.9, z: -8.5, sx: 2.6, sy: 1.8, sz: 1.8, accent: 'platform' },
    { id: 'cov_s1', x: 5.8, y: 1.0, z: 12.0, sx: 3.2, sy: 2.0, sz: 1.8, accent: 'platform' },
];

/** Compute exact walkable ramp surface height at (x, z), or -1 if outside ramp footprint. */
export function getArenaRampHeight(x: number, z: number, ramps: readonly ArenaRamp[] = ARENA_RAMPS): number {
    let best = -1;
    for (let i = 0; i < ramps.length; i++) {
        const r = ramps[i];
        if (Math.abs(x - r.x) <= r.sx * 0.5) {
            const zMin = Math.min(r.zLow, r.zHigh);
            const zMax = Math.max(r.zLow, r.zHigh);
            if (z >= zMin - 0.35 && z <= zMax + 0.35) {
                const t = Math.max(0, Math.min(1, (r.zLow - z) / (r.zLow - r.zHigh)));
                const h = r.yLow + t * (r.yHigh - r.yLow);
                if (h > best) best = h;
            }
        }
    }
    return best;
}

export class ArenaFpsModel {
    // Mode, Modular Stage, Endless Cyber-Tower, Mutators, Roguelite Mods & Upgrades
    public mode: ArenaGameMode = 'tdm';
    public stageIndex = 0;
    public endlessFloor = 1;
    public endlessSeed = 0x51a7b3;
    public endlessDifficulty: AfpsTowerDifficulty | null = null;
    public activeMutator: AfpsMutatorId = 'none';
    public dailyDateKey = '';
    public weeklyWeekKey = '';
    public weeklyCup: AfpsWeeklyCupSpec | null = null;
    public weeklyScore = 0;
    public weeklyMedal: WeeklyMedalRank = 'none';
    public equippedRelics: AfpsRelicId[] = [];
    public relicMods: AfpsRelicAggregate = computeAfpsRelicMods([]);
    public customConfig: CustomRunConfig | null = null;
    public customCode = '';
    private _mirageBlinkTimer = 3.8;
    public mirageCounterWindow = 0;
    public trueEndingMode = false;
    public intelTape: { id: string; code: string; x: number; y: number; z: number; collected: boolean } | null = null;
    public rangeOverforgeActive = false;
    public rangeBossMode = false;
    public rangeDummyTimer = 0;
    private _rangeDummyEngaged = false;
    private _rangeBossRespawnTimer = 0;
    private _rangeBotHomes = new Map<number, { x: number; y: number; z: number; role: AfpsBotRole; maxHp: number; patrolAmp: number }>();
    public readonly dpsMeter = new DpsTelemetryMeter();
    public stage: AfpsStageSpec | null = null;
    public activeBlocks: readonly ArenaBlock[] = ARENA_BLOCKS;
    public activeRamps: readonly ArenaRamp[] = ARENA_RAMPS;
    public upgrades: AfpsProfileUpgrades = createDefaultAfpsProfile().upgrades;
    public modStacks: Partial<Record<AfpsModId, number>> = {};
    public pendingModDraft: AfpsModSpec[] | null = null;
    public stageCleared = false;

    // Style Rank & Air Bullet-Time
    public stylePoints = 0;
    public styleRank: AfpsStyleRankId = 'D';
    public bestStyleRank: AfpsStyleRankId = 'D';
    public lastStyleTag = '';
    public styleGraceTimer = 0;
    public styleHurtFlash = 0;
    public airSlowEnergy = 1.5;
    public airSlowMax = 1.5;
    public airSlowActive = false;

    // Gauntlet Speedrun state
    public gauntletElapsedSec = 0;
    public gauntletMedal: GauntletMedal | null = null;

    // Player kinematics & vitals
    public px = 0.2;
    public py = 0;
    public pz = 11.2;
    public vx = 0;
    public vy = 0;
    public vz = 0;
    public yaw = Math.PI;
    public pitch = 0.08;
    public grounded = true;
    public airJumpsLeft = 0;
    public coyoteTimer = 0;
    public jumpBufferTimer = 0;
    public bhopGraceTimer = 0;
    public hp = 100;
    public maxHp = 100;
    public alive = true;
    public respawnTimer = 0;
    public invulnTimer = 0;
    public gutsCooldown = 0;
    public hitstopTimer = 0;
    public adsBlend = 0;

    // Grappling Hook, Kinetic Wall-Run & Momentum Crouch-Slide!
    public grappling = false;
    public grappleX = 0;
    public grappleY = 0;
    public grappleZ = 0;
    public grappleCooldown = 0;
    public grappleCharges = 1;
    public grappleMaxCharges = 1;
    public grappleBufferTimer = 0;
    public meleeBufferTimer = 0;
    public slideBufferTimer = 0;
    public grenadeBufferTimer = 0;
    public ddaFactor = 1.0;
    private _recentHurtRate = 0;
    public slingshotTimer = 0;
    public wallRunSide: -1 | 0 | 1 = 0;
    public wallRunTimer = 0;
    public wallRunCoyoteTimer = 0;
    public lastWallRunSide: -1 | 0 | 1 = 0;
    public wallRunChainCount = 0;
    public slideTimer = 0;
    public slideCooldown = 0;
    public overclockTimer = 0;
    public overclockTerminal: ArenaOverclockTerminal | null = null;
    public forgeStation: ArenaForgeStation | null = null;
    public forgeDamageBonus = 0;
    public operatorId: AfpsOperatorId = 'vanguard';
    public bonusOverclockChips = 0;
    public diveSlamming = false;
    private _wasHighSpeedAir = false;
    private _jumpCuttable = false;
    private _grappleTimer = 0;
    private _grappleStallTimer = 0;
    private _smgHitCount = 0;

    // Weapons, Per-Weapon Tactical Branches (A/B), Frag Grenade & Fist Melee
    public weapon: FpsWeaponId = 'rifle';
    public weaponBranches: Record<FpsWeaponId, FpsBranchSlot> = {
        rifle: 'A',
        smg: 'A',
        shotgun: 'A',
        sniper: 'A',
        launcher: 'A',
        railgun: 'A',
    };
    private _rifleShotCount = 0;
    public lastKillWeapon: FpsWeaponId | null = null;
    public weaponFreshness: Record<FpsWeaponId, number> = {
        rifle: 1.5,
        smg: 1.5,
        shotgun: 1.5,
        sniper: 1.5,
        launcher: 1.5,
        railgun: 1.5,
    };
    private _lastFreshKillWep: FpsWeaponId | null = null;
    public ammo: Record<FpsWeaponId, number> = { rifle: 30, smg: 42, shotgun: 8, sniper: 5, launcher: 4, railgun: 3 };
    public fireCooldown = 0;
    public reloadTimer = 0;
    public reloadDuration = 1.4;
    public recoil = 0;
    public grenadeCooldown = 0;
    public meleeCooldown = 0;
    public meleeSwingTimer = 0;
    public droneCooldown = 0;

    // Interactive Arena Gizmos, Non-Shooting Objectives & Final Titan Boss
    public objectiveType: AfpsObjectiveType = 'elim';
    public jumpPads: ArenaJumpPad[] = [];
    public barrels: ArenaBarrel[] = [];
    public parkourRings: ArenaParkourRing[] = [];
    public gatePuzzles: ArenaGatePuzzle[] = [];
    public shieldCores: ArenaShieldCore[] = [];
    public hackZone: ArenaHackZone | null = null;
    public energyOrbs: ArenaEnergyOrb[] = [];
    public hoverDrone: ArenaHoverDrone = {
        active: false,
        x: 0,
        y: 0,
        z: 0,
        life: 0,
        maxLife: 9.0,
        fireTimer: 0,
        slowRadius: 5.5,
    };
    public boss: ArenaTitanBoss | null = null;

    // Match State
    public blueScore = 0;
    public redScore = 0;
    public playerKills = 0;
    public streak = 0;
    public timeLeft = AFPS_MATCH_DURATION;
    public finished = false;
    public winner: 'blue' | 'red' | 'draw' | null = null;

    public bots: ArenaBot[] = [];
    public tracers: ArenaTracer[] = [];
    public grenades: ArenaGrenade[] = [];
    public rockets: ArenaPlasmaRocket[] = [];
    public vortexes: ArenaGravityVortex[] = [];
    private _nextId = 1;
    private readonly _raycastSeen = new Set<number>();

    public get wallRunning(): boolean {
        return this.wallRunSide !== 0;
    }

    public getOperatorSpec(): AfpsOperatorSpec {
        return AFPS_OPERATORS.find((o) => o.id === this.operatorId) ?? AFPS_OPERATORS[0];
    }

    public getWeaponBranch(wid: FpsWeaponId = this.weapon): FpsWeaponBranchSpec {
        const slot = this.weaponBranches[wid] ?? 'A';
        return FPS_WEAPON_BRANCHES[wid][slot];
    }

    public setWeaponBranch(wid: FpsWeaponId, slot: FpsBranchSlot): void {
        this.weaponBranches[wid] = slot;
    }

    public toggleWeaponBranch(wid: FpsWeaponId = this.weapon): FpsBranchSlot {
        const cur = this.weaponBranches[wid] ?? 'A';
        const next: FpsBranchSlot = cur === 'A' ? 'B' : cur === 'B' ? 'C' : 'A';
        this.weaponBranches[wid] = next;
        return next;
    }

    public getModStacks(id: AfpsModId): number {
        return this.modStacks[id] ?? 0;
    }

    public hasSynergy(id: AfpsSynergyId): boolean {
        const syn = AFPS_SYNERGIES.find((s) => s.id === id);
        if (!syn) return false;
        return this.getModStacks(syn.requires[0]) > 0 && this.getModStacks(syn.requires[1]) > 0;
    }

    public getActiveSynergies(): AfpsSynergySpec[] {
        const out: AfpsSynergySpec[] = [];
        for (let i = 0; i < AFPS_SYNERGIES.length; i++) {
            const syn = AFPS_SYNERGIES[i];
            if (this.getModStacks(syn.requires[0]) > 0 && this.getModStacks(syn.requires[1]) > 0) {
                out.push(syn);
            }
        }
        return out;
    }

    public getRemainingEnemies(): number {
        let c = 0;
        for (let i = 0; i < this.bots.length; i++) {
            if (this.bots[i].alive && this.bots[i].team === 'red') c++;
        }
        return c;
    }

    public getRemainingCores(): number {
        let c = 0;
        for (let i = 0; i < this.shieldCores.length; i++) {
            if (this.shieldCores[i].alive) c++;
        }
        return c;
    }

    /** Classic 3v3 TDM entry (preserves 100% legacy test compatibility!). */
    public startMatch(rng: () => number = Math.random, options?: FpsRunOptions): void {
        this.mode = 'tdm';
        this.stageIndex = 0;
        this.endlessDifficulty = null;
        this.activeMutator = 'none';
        this.stage = null;
        this.activeBlocks = ARENA_BLOCKS;
        this.activeRamps = ARENA_RAMPS;
        this._initCommonRun(options);

        this.px = 0.2;
        this.py = 0;
        this.pz = 11.2;
        this.timeLeft = AFPS_MATCH_DURATION;

        const blueSpawns = [
            { x: -4.5, y: 0, z: 16.5 },
            { x: 4.5, y: 0, z: 16.5 },
        ];
        const redSpawns = [
            { x: -1.6, y: 3.8, z: -5.5 },
            { x: 3.4, y: 3.0, z: -12.0 },
            { x: -5.2, y: 3.0, z: -14.5 },
        ];
        for (const sp of blueSpawns) this.bots.push(this._makeBot('blue', 'assault', sp.x, sp.y, sp.z, 90, rng));
        for (const sp of redSpawns) this.bots.push(this._makeBot('red', 'assault', sp.x, sp.y, sp.z, 90, rng));
    }

    /** Sustainable Single-Player 6-Room Modular Greybox Roguelite Run! */
    public startRogueliteStage(stageIndex: number, rng: () => number = Math.random, options?: FpsRunOptions): void {
        const idx = Math.max(0, Math.min(AFPS_ROGUELITE_STAGES.length - 1, stageIndex));
        const st = AFPS_ROGUELITE_STAGES[idx];
        this.mode = 'roguelite';
        this.stageIndex = idx;
        this.endlessDifficulty = null;
        this.activeMutator = 'none';
        this.stage = st;
        this.activeBlocks = st.blocks;
        this.activeRamps = st.ramps;
        this._initCommonRun(options);

        this.px = st.playerSpawn.x;
        this.py = st.playerSpawn.y;
        this.pz = st.playerSpawn.z;
        this.timeLeft = 120;

        for (let i = 0; i < st.enemies.length; i++) {
            const sp = st.enemies[i];
            this.bots.push(this._makeBot('red', sp.role, sp.x, sp.y, sp.z, sp.hp ?? 85, rng));
        }
        this._loadStageGizmos(st);
        this.trueEndingMode = false;
        this._spawnStageIntelTape(idx, options?.collectedIntel);
    }

    /** Stage 13: True Ending Secret Protocol — ECLIPSE CITADEL (R7) vs MIRAGE-ZERO APEX! */
    public startTrueEndingProtocol(rng: () => number = Math.random, options?: FpsRunOptions): void {
        const st = AFPS_TRUE_ENDING_STAGE;
        this.mode = 'roguelite';
        this.stageIndex = 6;
        this.endlessDifficulty = null;
        this.activeMutator = 'none';
        this.stage = st;
        this.activeBlocks = st.blocks;
        this.activeRamps = st.ramps;
        this._initCommonRun(options);
        this.trueEndingMode = true;

        this.px = st.playerSpawn.x;
        this.py = st.playerSpawn.y;
        this.pz = st.playerSpawn.z;
        this.timeLeft = 180;

        for (let i = 0; i < st.enemies.length; i++) {
            const sp = st.enemies[i];
            this.bots.push(this._makeBot('red', sp.role, sp.x, sp.y, sp.z, sp.hp ?? 90, rng));
        }
        this._loadStageGizmos(st);
        this._spawnStageIntelTape(5, options?.collectedIntel);
    }

    /** Highest walkable surface (floor, ramp, or climbable platform top) beneath (x, z) at or below maxY. */
    public getSurfaceHeightAt(x: number, z: number, maxY = 20): number {
        let best = 0;
        const rampY = getArenaRampHeight(x, z, this.activeRamps);
        if (rampY >= 0 && rampY <= maxY && rampY > best) best = rampY;
        for (let i = 0; i < this.activeBlocks.length; i++) {
            const b = this.activeBlocks[i];
            if (b.accent === 'wall' || b.accent === 'parapet' || b.accent === 'yellow') continue;
            if (Math.abs(x - b.x) <= b.sx * 0.5 && Math.abs(z - b.z) <= b.sz * 0.5) {
                const top = b.y + b.sy * 0.5;
                if (top <= maxY && top > best) best = top;
            }
        }
        return best;
    }

    private _intersectsAnyBlockBox(x: number, yMin: number, yMax: number, z: number, pad: number): boolean {
        if (Math.abs(x) > 13.0 || Math.abs(z) > 20.5) return true;
        for (let i = 0; i < this.activeBlocks.length; i++) {
            const b = this.activeBlocks[i];
            const bMinY = b.y - b.sy * 0.5;
            const bMaxY = b.y + b.sy * 0.5;
            if (
                Math.abs(x - b.x) < b.sx * 0.5 + pad &&
                Math.abs(z - b.z) < b.sz * 0.5 + pad &&
                yMax > bMinY + 0.02 &&
                yMin < bMaxY - 0.02
            ) {
                return true;
            }
        }
        for (let i = 0; i < this.gatePuzzles.length; i++) {
            const gp = this.gatePuzzles[i];
            if (gp.opened) continue;
            if (
                Math.abs(x - gp.gateX) < gp.sx * 0.5 + pad &&
                Math.abs(z - gp.gateZ) < gp.sz * 0.5 + pad &&
                yMax > gp.gateY - gp.sy * 0.5 &&
                yMin < gp.gateY + gp.sy * 0.5
            ) {
                return true;
            }
        }
        return false;
    }

    /** Push a floor-mounted gizmo (Overclock Terminal / Forge Anvil) clear of all solid blocks and overlapping pads. */
    private _findClearFloorGizmoPos(
        cx: number,
        cz: number,
        pad = 1.15,
        avoid: ReadonlyArray<{ x: number; z: number }> = []
    ): { x: number; y: number; z: number } {
        const isClearAt = (tx: number, ty: number, tz: number): boolean => {
            if (this._intersectsAnyBlockBox(tx, ty + 0.08, ty + 2.35, tz, pad)) return false;
            for (let i = 0; i < avoid.length; i++) {
                if (Math.hypot(tx - avoid[i].x, tz - avoid[i].z) < 2.4) return false;
            }
            for (let i = 0; i < this.jumpPads.length; i++) {
                if (Math.hypot(tx - this.jumpPads[i].x, tz - this.jumpPads[i].z) < 2.2) return false;
            }
            return true;
        };
        const trySpot = (tx: number, tz: number): { x: number; y: number; z: number } | null => {
            const rampY = Math.max(0, getArenaRampHeight(tx, tz, this.activeRamps));
            if (isClearAt(tx, rampY, tz)) return { x: tx, y: rampY, z: tz };
            const surfY = this.getSurfaceHeightAt(tx, tz, 5.2);
            if (surfY > rampY + 0.25 && isClearAt(tx, surfY, tz)) return { x: tx, y: surfY, z: tz };
            return null;
        };
        const direct = trySpot(cx, cz);
        if (direct) return direct;
        const radii = [1.8, 3.0, 4.4, 6.0, 7.6];
        for (let ri = 0; ri < radii.length; ri++) {
            const r = radii[ri];
            for (let ai = 0; ai < 12; ai++) {
                const a = (ai / 12) * Math.PI * 2;
                const found = trySpot(cx + Math.cos(a) * r, cz + Math.sin(a) * r);
                if (found) return found;
            }
        }
        return { x: 0, y: Math.max(0, getArenaRampHeight(0, 10.5, this.activeRamps)), z: 10.5 };
    }

    /** Push a floating Intel Tape clear of any intersecting solid blocks (or elevate cleanly above a platform). */
    private _findClearFloatPos(cx: number, cy: number, cz: number, pad = 0.85): { x: number; y: number; z: number } {
        const isFree = (tx: number, ty: number, tz: number): boolean =>
            !this._intersectsAnyBlockBox(tx, ty - 0.55, ty + 0.75, tz, pad);
        if (isFree(cx, cy, cz)) return { x: cx, y: cy, z: cz };
        // First try elevating cleanly above any platform underneath the target spot
        const surfY = this.getSurfaceHeightAt(cx, cz, 7.0);
        const liftedY = Math.max(cy, surfY + 1.15);
        if (isFree(cx, liftedY, cz)) return { x: cx, y: liftedY, z: cz };
        // Spiral horizontally to clear pillars or tall blocks
        const radii = [1.6, 2.8, 4.2, 5.8];
        for (let ri = 0; ri < radii.length; ri++) {
            const r = radii[ri];
            for (let ai = 0; ai < 12; ai++) {
                const a = (ai / 12) * Math.PI * 2;
                const tx = cx + Math.cos(a) * r;
                const tz = cz + Math.sin(a) * r;
                if (isFree(tx, cy, tz)) return { x: tx, y: cy, z: tz };
                const sy = Math.max(1.5, this.getSurfaceHeightAt(tx, tz, 7.0) + 1.15);
                if (isFree(tx, sy, tz)) return { x: tx, y: sy, z: tz };
            }
        }
        return { x: 0, y: Math.max(1.8, this.getSurfaceHeightAt(0, 2.5, 7.0) + 1.2), z: 2.5 };
    }

    private _spawnStageIntelTape(stageIdx: number, alreadyCollected?: string[]): void {
        const spec = getIntelForStage('afps', stageIdx);
        if (!spec || (alreadyCollected && alreadyCollected.includes(spec.id))) {
            this.intelTape = null;
            return;
        }
        const spots = [
            { x: -6.8, y: 2.2, z: 3.5 },
            { x: 7.4, y: 3.6, z: -2.0 },
            { x: -7.2, y: 4.2, z: -6.5 },
            { x: 6.5, y: 3.2, z: 2.5 },
            { x: -5.8, y: 3.6, z: -4.5 },
            { x: 5.4, y: 2.8, z: -1.5 },
        ];
        const raw = spots[stageIdx % spots.length];
        const safe = this._findClearFloatPos(raw.x, raw.y, raw.z);
        this.intelTape = { id: spec.id, code: spec.code, x: safe.x, y: safe.y, z: safe.z, collected: false };
    }

    /** Stage 13: Apply a Mid-Run Tactical Encounter Event choice deterministically! */
    public applyEncounterEffect(eff: EncounterChoiceEffect): void {
        if (eff.forceOverforge) {
            this.forgeDamageBonus += 0.2;
            this.setWeaponBranch(this.weapon, 'C');
        }
        if (eff.dmgBonusPct) {
            this.forgeDamageBonus += eff.dmgBonusPct / 100;
        }
        if (eff.hpDelta) {
            this.hp = Math.max(12, Math.min(this.maxHp, this.hp + eff.hpDelta));
        }
        if (eff.soulOrSlowRefill) {
            this.airSlowEnergy = this.airSlowMax;
            this.grappleCharges = this.grappleMaxCharges;
        }
    }

    /** Procedural Endless Cyber-Tower Run (Floor 1..∞) with 5 3D templates, Drones/Rushers & Room Mutators! */
    public startEndlessFloor(
        floor: number,
        rng: () => number = Math.random,
        options?: FpsRunOptions & { runSeed?: number }
    ): void {
        const f = Math.max(1, Math.floor(floor));
        if (options?.runSeed !== undefined) this.endlessSeed = options.runSeed;
        const generated = generateEndlessArenaStage(f, this.endlessSeed);
        const st = generated.spec;
        this.mode = 'endless';
        this.endlessFloor = f;
        this.endlessDifficulty = generated.difficulty;
        this.activeMutator = generated.difficulty.mutator;
        this.stageIndex = f - 1;
        this.stage = st;
        this.activeBlocks = st.blocks;
        this.activeRamps = st.ramps;
        this._initCommonRun(options);

        this.px = st.playerSpawn.x;
        this.py = st.playerSpawn.y;
        this.pz = st.playerSpawn.z;
        this.timeLeft = 140;

        for (let i = 0; i < st.enemies.length; i++) {
            const sp = st.enemies[i];
            this.bots.push(this._makeBot('red', sp.role, sp.x, sp.y, sp.z, sp.hp ?? 85, rng));
        }
        this._loadStageGizmos(st);
        this.trueEndingMode = false;
        this._spawnStageIntelTape((f - 1) % 6, options?.collectedIntel);
    }

    /** High-Speed Titanfall-style Grapple Gauntlet Time Trial! */
    public startGauntlet(rng: () => number = Math.random, options?: FpsRunOptions): void {
        const st = AFPS_GAUNTLET_STAGE;
        this.mode = 'gauntlet';
        this.stageIndex = 0;
        this.endlessDifficulty = null;
        this.activeMutator = 'none';
        this.stage = st;
        this.activeBlocks = st.blocks;
        this.activeRamps = st.ramps;
        this._initCommonRun(options);

        this.px = st.playerSpawn.x;
        this.py = st.playerSpawn.y;
        this.pz = st.playerSpawn.z;
        this.timeLeft = 180;
        this.gauntletElapsedSec = 0;
        this.gauntletMedal = null;
        this.grappleMaxCharges = Math.max(2, this.grappleMaxCharges);
        this.grappleCharges = this.grappleMaxCharges;

        for (let i = 0; i < st.enemies.length; i++) {
            const sp = st.enemies[i];
            this.bots.push(this._makeBot('red', 'target', sp.x, sp.y, sp.z, sp.hp ?? 30, rng));
        }
        this._loadStageGizmos(st);
    }

    /** Daily Global-Seed Procedural 3D Speedrun Gauntlet (YYYYMMDD deterministic track!). */
    public startDailyGauntlet(
        rng: () => number = Math.random,
        options?: FpsRunOptions & { dateKey?: string; seed?: number }
    ): void {
        const today = getTodayAfpsSeed();
        const dateKey = options?.dateKey ?? today.dateKey;
        const seed = options?.seed ?? today.seed;
        const st = generateDailyGauntletStage(dateKey, seed);
        this.mode = 'daily_gauntlet';
        this.dailyDateKey = dateKey;
        this.stageIndex = 0;
        this.endlessDifficulty = null;
        this.activeMutator = 'none';
        this.stage = st;
        this.activeBlocks = st.blocks;
        this.activeRamps = st.ramps;
        this._initCommonRun(options);

        this.px = st.playerSpawn.x;
        this.py = st.playerSpawn.y;
        this.pz = st.playerSpawn.z;
        this.timeLeft = 180;
        this.gauntletElapsedSec = 0;
        this.gauntletMedal = null;
        this.grappleMaxCharges = Math.max(2, this.grappleMaxCharges);
        this.grappleCharges = this.grappleMaxCharges;

        for (let i = 0; i < st.enemies.length; i++) {
            const sp = st.enemies[i];
            this.bots.push(this._makeBot('red', 'target', sp.x, sp.y, sp.z, sp.hp ?? 25, rng));
        }
        this._loadStageGizmos(st);
    }

    /** Stage 9: Weekly Global-Seed Mutator Cup (ISO Week YYYY-Www, 6 rotating rule-bending cups + Platinum/Gold/Silver/Bronze). */
    public startWeeklyCupFloor(
        floor: number,
        rng: () => number = Math.random,
        options?: FpsRunOptions & { forceCupIndex?: number; dateOverride?: Date; carryWeeklyScore?: number }
    ): void {
        const f = Math.max(1, Math.floor(floor));
        const info = getAfpsWeeklyCup(options?.dateOverride ?? new Date(), options?.forceCupIndex);
        this.weeklyWeekKey = info.weekKey;
        this.weeklyCup = info.cup;
        this.weeklyScore = options?.carryWeeklyScore ?? 0;
        this.weeklyMedal = evaluateWeeklyMedal(info.cup, this.weeklyScore);
        this.endlessSeed = info.seed;
        const generated = generateEndlessArenaStage(f, info.seed);
        const st = generated.spec;
        this.mode = 'weekly_cup';
        this.endlessFloor = f;
        this.endlessDifficulty = generated.difficulty;
        this.activeMutator = generated.difficulty.mutator;
        this.stageIndex = f - 1;
        this.stage = st;
        this.activeBlocks = st.blocks;
        this.activeRamps = st.ramps;
        this._initCommonRun(options);

        const mods = info.cup.modifiers;
        if (mods.forceBranchC) {
            for (let i = 0; i < FPS_WEAPON_ORDER.length; i++) {
                this.weaponBranches[FPS_WEAPON_ORDER[i]] = 'C';
            }
        }
        if (mods.grappleCooldownMult < 0.5) {
            this.grappleMaxCharges = Math.max(2, this.grappleMaxCharges);
            this.grappleCharges = this.grappleMaxCharges;
        }

        this.px = st.playerSpawn.x;
        this.py = st.playerSpawn.y;
        this.pz = st.playerSpawn.z;
        this.timeLeft = 140;

        for (let i = 0; i < st.enemies.length; i++) {
            const sp = st.enemies[i];
            this.bots.push(this._makeBot('red', sp.role, sp.x, sp.y, sp.z, sp.hp ?? 85, rng));
        }
        this._loadStageGizmos(st);

        // Titan Slayer Cup guarantees a cycling Boss variant (including MIRAGE-ZERO!) on EVERY single floor!
        if (mods.forceBossEveryFloor && !this.boss) {
            const variants: AfpsBossVariant[] = ['omega', 'valkyrie', 'inferno', 'mirage'];
            const v = variants[(f - 1) % variants.length];
            const bossHp = Math.round(780 + f * 165);
            this.objectiveType = 'boss';
            this.boss = {
                active: true,
                alive: true,
                name: v === 'valkyrie' ? 'VALKYRIE-07' : v === 'inferno' ? 'INFERNO-X' : v === 'mirage' ? 'MIRAGE-ZERO' : 'OMEGA-09',
                variant: v,
                x: 0,
                y: v === 'valkyrie' ? 5.8 : v === 'mirage' ? 5.0 : 3.0,
                z: -12.0,
                yaw: 0,
                hp: bossHp,
                maxHp: bossHp,
                phase: 1,
                shielded: false,
                staggerTimer: 0,
                orbTimer: 1.5,
                slamTimer: 4.8,
                slamTelegraph: 0,
                slamTelegraphMax: v === 'inferno' ? 0.85 : 1.05,
                slamRange: v === 'inferno' ? 9.6 : 7.8,
                flashTimer: 0,
                crystalSpawns: [
                    { x: -6.8, y: 5.0, z: -9.0 },
                    { x: 6.8, y: 5.0, z: -9.0 },
                ],
            };
        }
    }

    /** Stage 10: Custom Run Mutator Sandbox with Friend Share Code (AFPS-XXXX-H#D#S#M#B#C#)! */
    public startCustomRunFloor(
        floor: number,
        cfg: CustomRunConfig,
        rng: () => number = Math.random,
        options?: FpsRunOptions
    ): void {
        const f = Math.max(1, Math.floor(floor));
        this.customConfig = { ...cfg, game: 'afps' };
        this.customCode = encodeCustomCode(this.customConfig);
        this.endlessSeed = cfg.seed || 0x7f3a;
        const generated = generateEndlessArenaStage(f, this.endlessSeed);
        const st = generated.spec;
        this.mode = 'custom';
        this.endlessFloor = f;
        this.endlessDifficulty = generated.difficulty;
        this.activeMutator =
            cfg.specialMode === 1 ? 'low_gravity' : cfg.specialMode === 2 ? 'aerial_protocol' : generated.difficulty.mutator;
        this.stageIndex = f - 1;
        this.stage = st;
        this.activeBlocks = st.blocks;
        this.activeRamps = st.ramps;
        this._initCommonRun(options);

        if (cfg.lockBranchC) {
            for (let i = 0; i < FPS_WEAPON_ORDER.length; i++) {
                this.weaponBranches[FPS_WEAPON_ORDER[i]] = 'C';
            }
        }
        this.px = st.playerSpawn.x;
        this.py = st.playerSpawn.y;
        this.pz = st.playerSpawn.z;
        this.timeLeft = 150;

        const hpMult = CUSTOM_HP_MULTS[cfg.enemyHpTier] ?? 1.0;
        for (let i = 0; i < st.enemies.length; i++) {
            const sp = st.enemies[i];
            this.bots.push(this._makeBot('red', sp.role, sp.x, sp.y, sp.z, Math.round((sp.hp ?? 85) * hpMult), rng));
        }
        this._loadStageGizmos(st);

        if (cfg.bossEveryStage && !this.boss) {
            const variants: AfpsBossVariant[] = ['mirage', 'omega', 'valkyrie', 'inferno'];
            const v = variants[(f - 1) % variants.length];
            const bossHp = Math.round((760 + f * 155) * hpMult);
            this.objectiveType = 'boss';
            this.boss = {
                active: true,
                alive: true,
                name: v === 'mirage' ? 'MIRAGE-ZERO' : v === 'valkyrie' ? 'VALKYRIE-07' : v === 'inferno' ? 'INFERNO-X' : 'OMEGA-09',
                variant: v,
                x: 0,
                y: v === 'valkyrie' ? 5.8 : v === 'mirage' ? 4.8 : 3.0,
                z: -11.5,
                yaw: 0,
                hp: bossHp,
                maxHp: bossHp,
                phase: 1,
                shielded: false,
                staggerTimer: 0,
                orbTimer: 1.5,
                slamTimer: 4.8,
                slamTelegraph: 0,
                slamTelegraphMax: v === 'inferno' ? 0.85 : 1.05,
                slamRange: v === 'inferno' ? 9.6 : 7.8,
                flashTimer: 0,
                crystalSpawns: [
                    { x: -6.8, y: 5.0, z: -9.0 },
                    { x: 6.8, y: 5.0, z: -9.0 },
                ],
            };
        }
    }

    /** Stage 9: Tactical 3D Firing Range & Live DPS Sandbox Lab (all 6 weapons, 18 branches, 4 operators, respawning dummies). */
    public startFiringRange(rng: () => number = Math.random, options?: FpsRunOptions): void {
        this.mode = 'range';
        this.stageIndex = 0;
        this.endlessDifficulty = null;
        this.activeMutator = 'none';
        this.weeklyCup = null;
        this.stage = null;
        this.activeBlocks = ARENA_BLOCKS;
        this.activeRamps = ARENA_RAMPS;
        this.rangeOverforgeActive = false;
        this.rangeBossMode = false;
        this.rangeDummyTimer = 0;
        this._rangeDummyEngaged = false;
        this._rangeBossRespawnTimer = 0;
        this._rangeBotHomes.clear();
        this._initCommonRun(options);
        this.dpsMeter.reset();

        this.px = 0.0;
        this.py = 0.0;
        this.pz = 11.4;
        this.yaw = Math.PI;
        this.pitch = 0.06;
        this.timeLeft = 9999;
        this.grappleMaxCharges = 2;
        this.grappleCharges = 2;

        // Place Overforge Anvil right next to spawn for live walkthrough testing
        this.forgeStation = { x: -5.4, y: 0, z: 9.2, used: false };
        this.jumpPads = [{ id: 'rng_jp_1', x: 5.8, y: 0.1, z: 8.6, powerY: 16.5, boostFwd: 5.0, cooldown: 0 }];
        this.barrels = [
            { id: 'rng_br_1', x: -3.2, y: 0.0, z: 2.2, hp: 30, alive: true, flashTimer: 0 },
            { id: 'rng_br_2', x: 3.4, y: 3.0, z: -6.2, hp: 30, alive: true, flashTimer: 0 },
        ];

        const slots: Array<{ x: number; y: number; z: number; role: AfpsBotRole; hp: number; patrolAmp: number }> = [
            { x: -3.0, y: 1.5, z: 3.0, role: 'shield', hp: 200, patrolAmp: 0 },
            { x: 1.8, y: 2.25, z: 0.5, role: 'target', hp: 220, patrolAmp: 1.6 },
            { x: 5.2, y: 5.0, z: -5.8, role: 'target', hp: 160, patrolAmp: 1.8 },
            { x: 0.0, y: 3.0, z: -9.2, role: 'target', hp: 1200, patrolAmp: 0 },
        ];
        for (let i = 0; i < slots.length; i++) {
            const sl = slots[i];
            const rampY = getArenaRampHeight(sl.x, sl.z, this.activeRamps);
            const effY = sl.y > 4.0 ? sl.y : Math.max(sl.y, rampY >= 0 ? rampY : 0);
            const b = this._makeBot('red', sl.role, sl.x, effY, sl.z, sl.hp, rng);
            this.bots.push(b);
            this._rangeBotHomes.set(b.id, { x: sl.x, y: effY, z: sl.z, role: sl.role, maxHp: sl.hp, patrolAmp: sl.patrolAmp });
        }
    }

    /** Hot-swap among the 4 Operators inside the Firing Range without reloading the scene. */
    public cycleRangeOperator(): AfpsOperatorSpec {
        const idx = AFPS_OPERATORS.findIndex((o) => o.id === this.operatorId);
        const next = AFPS_OPERATORS[(idx + 1) % AFPS_OPERATORS.length];
        this.operatorId = next.id;
        this.maxHp = 100 + this.upgrades.maxHp * 15 + this.getModStacks('shield_capacitor') * 35 + next.maxHpBonus;
        this.hp = this.maxHp;
        this.airSlowMax = (1.5 + this.upgrades.airSlowMax * 0.4 + this.getModStacks('air_bullet_time') * 1.8) * next.airSlowMult;
        this.airSlowEnergy = this.airSlowMax;
        return next;
    }

    /** Toggle full Overforge (+20% Dmg, Branch C & Synergy Mods) in Firing Range for live DPS A/B comparison. */
    public toggleRangeOverforge(): boolean {
        this.rangeOverforgeActive = !this.rangeOverforgeActive;
        if (this.rangeOverforgeActive) {
            this.forgeDamageBonus = 0.25;
            this.weaponBranches[this.weapon] = 'C';
            this.modStacks.headhunter = 2;
            this.modStacks.explosive_ar = 2;
            this.modStacks.quick_reload = 1;
            this.modStacks.double_grapple = 1;
            this.grappleMaxCharges = 1 + this.getModStacks('double_grapple') + this.relicMods.extraGrappleCharges;
            this.grappleCharges = this.grappleMaxCharges;
        } else {
            this.forgeDamageBonus = 0;
            this.modStacks = {};
            this.grappleMaxCharges = 1 + this.relicMods.extraGrappleCharges;
            this.grappleCharges = Math.min(this.grappleCharges, this.grappleMaxCharges);
        }
        this.ammo[this.weapon] = FPS_WEAPONS[this.weapon].magSize;
        return this.rangeOverforgeActive;
    }

    /** Toggle a non-hostile 2200-HP Boss Heavy Dummy on the north deck in Firing Range for TTK testing. */
    public toggleRangeBossDummy(): boolean {
        this.rangeBossMode = !this.rangeBossMode;
        this.rangeDummyTimer = 0;
        this._rangeDummyEngaged = false;
        this._rangeBossRespawnTimer = 0;
        if (this.rangeBossMode) {
            this.boss = {
                active: true,
                alive: true,
                name: 'OMEGA-09 [DUMMY]',
                variant: 'omega',
                x: 0,
                y: 3.0,
                z: -11.5,
                yaw: 0,
                hp: 2200,
                maxHp: 2200,
                phase: 1,
                shielded: false,
                staggerTimer: 0,
                orbTimer: 999,
                slamTimer: 999,
                slamTelegraph: 0,
                slamRange: 7.8,
                slamTelegraphMax: 1.05,
                flashTimer: 0,
                crystalSpawns: [],
            };
        } else {
            this.boss = null;
        }
        return this.rangeBossMode;
    }

    /** Reset live DPS telemetry, restore all Firing Range dummies to 100% HP, and refill all magazines. */
    public resetRangeTelemetry(): void {
        this.dpsMeter.reset();
        this.rangeDummyTimer = 0;
        this._rangeDummyEngaged = false;
        this._rangeBossRespawnTimer = 0;
        for (let i = 0; i < FPS_WEAPON_ORDER.length; i++) {
            const wid = FPS_WEAPON_ORDER[i];
            this.ammo[wid] = FPS_WEAPONS[wid].magSize;
        }
        for (let i = 0; i < this.bots.length; i++) {
            const b = this.bots[i];
            const home = this._rangeBotHomes.get(b.id);
            if (home) {
                b.alive = true;
                b.hp = home.maxHp;
                b.maxHp = home.maxHp;
                b.x = home.x;
                b.y = home.y;
                b.z = home.z;
                b.vx = 0;
                b.vy = 0;
                b.vz = 0;
                b.shieldBroken = false;
                b.staggerTimer = 0;
                b.orbChargeTimer = 0;
                b.respawnTimer = 0;
            }
        }
        if (this.boss) {
            this.boss.alive = true;
            this.boss.hp = this.boss.maxHp;
            this.boss.phase = 1;
            this.boss.shielded = false;
        }
        for (let i = 0; i < this.barrels.length; i++) {
            this.barrels[i].alive = true;
            this.barrels[i].hp = 30;
        }
    }

    private _addWeeklyScore(rawPoints: number): void {
        if (this.mode !== 'weekly_cup' || !this.weeklyCup || rawPoints <= 0) return;
        this.weeklyScore += Math.round(rawPoints * this.weeklyCup.modifiers.scoreMult);
        this.weeklyMedal = evaluateWeeklyMedal(this.weeklyCup, this.weeklyScore);
    }

    private _loadStageGizmos(st: AfpsStageSpec): void {
        this.objectiveType = st.objectiveType ?? 'elim';
        this.jumpPads = (st.jumpPads ?? []).map((jp) => ({
            id: jp.id,
            x: jp.x,
            y: jp.y,
            z: jp.z,
            powerY: jp.powerY,
            boostFwd: jp.boostFwd ?? 0,
            cooldown: 0,
        }));
        this.barrels = (st.barrels ?? []).map((br) => ({
            id: br.id,
            x: br.x,
            y: br.y,
            z: br.z,
            hp: 30,
            alive: true,
            flashTimer: 0,
        }));
        this.parkourRings = (st.parkourRings ?? []).map((pr) => ({
            id: pr.id,
            x: pr.x,
            y: pr.y,
            z: pr.z,
            radius: pr.radius,
            collected: false,
        }));
        this.gatePuzzles = (st.gatePuzzles ?? []).map((gp) => ({
            ...gp,
            opened: false,
            rewardTaken: false,
        }));
        this.shieldCores = (st.cores ?? []).map((cr) => ({
            id: cr.id,
            x: cr.x,
            y: cr.y,
            z: cr.z,
            hp: cr.hp,
            maxHp: cr.hp,
            alive: true,
            flashTimer: 0,
            isBossCrystal: false,
        }));
        this.hackZone = st.hackZone
            ? {
                  x: st.hackZone.x,
                  y: st.hackZone.y,
                  z: st.hackZone.z,
                  radius: st.hackZone.radius,
                  progress: 0,
                  durationSec: st.hackZone.durationSec,
                  inside: false,
                  completed: false,
              }
            : null;
        this.boss = st.boss
            ? {
                  active: true,
                  alive: true,
                  name: st.boss.name,
                  variant: st.boss.variant ?? 'omega',
                  x: st.boss.x,
                  y: st.boss.y,
                  z: st.boss.z,
                  yaw: 0,
                  hp: st.boss.hp,
                  maxHp: st.boss.hp,
                  phase: 1,
                  shielded: false,
                  staggerTimer: 0,
                  orbTimer: 1.5,
                  slamTimer: 5.0,
                  slamTelegraph: 0,
                  slamTelegraphMax: (st.boss.variant ?? 'omega') === 'inferno' ? 0.85 : 1.05,
                  slamRange: (st.boss.variant ?? 'omega') === 'inferno' ? 9.6 : 7.8,
                  flashTimer: 0,
                  crystalSpawns: st.boss.crystalSpawns,
              }
            : null;
        // Mid-Floor Risk-Reward Tactical Overclock Terminal + Weapon Overforge Anvil in Roguelite, Endless, Weekly & Custom!
        if (this.mode === 'roguelite' || this.mode === 'endless' || this.mode === 'weekly_cup' || this.mode === 'custom') {
            const rawTx = st.id.length % 2 === 0 ? 7.2 : -7.2;
            const otPos = this._findClearFloorGizmoPos(rawTx, 6.2, 1.15, [st.playerSpawn]);
            this.overclockTerminal = { x: otPos.x, y: otPos.y, z: otPos.z, activated: false };
            const fgPos = this._findClearFloorGizmoPos(-rawTx, 9.4, 1.15, [st.playerSpawn, otPos]);
            this.forgeStation = { x: fgPos.x, y: fgPos.y, z: fgPos.z, used: false };
        } else {
            this.overclockTerminal = null;
            this.forgeStation = null;
        }
    }

    private _initCommonRun(options?: FpsRunOptions): void {
        this.dpsMeter.reset();
        this._mirageBlinkTimer = 3.8;
        this.mirageCounterWindow = 0;
        this.trueEndingMode = false;
        this.intelTape = null;
        if (this.mode !== 'weekly_cup') {
            this.weeklyCup = null;
            this.weeklyScore = 0;
            this.weeklyMedal = 'none';
        }
        if (this.mode !== 'custom') {
            this.customConfig = null;
            this.customCode = '';
        }
        this.equippedRelics = options?.relics !== undefined ? options.relics.slice(0, 2) : [];
        this.relicMods = computeAfpsRelicMods(this.equippedRelics);
        this.upgrades = {
            ...createDefaultAfpsProfile().upgrades,
            ...(options?.upgrades ?? {}),
        };
        this.modStacks = options?.keepMods ? { ...options.keepMods } : {};
        this.pendingModDraft = null;
        this.stageCleared = false;
        this.stylePoints = 0;
        this.styleRank = 'D';
        this.bestStyleRank = 'D';
        this.lastStyleTag = '';
        this.styleGraceTimer = 0;
        this.styleHurtFlash = 0;

        this.operatorId = options?.operatorId ?? 'vanguard';
        const opSpec = this.getOperatorSpec();
        const rawMaxHp = 100 + this.upgrades.maxHp * 15 + this.getModStacks('shield_capacitor') * 35 + opSpec.maxHpBonus + this.relicMods.maxHpFlat;
        this.maxHp = Math.max(50, Math.round(rawMaxHp * this.relicMods.maxHpMult));
        this.hp = options?.carryHp !== undefined ? Math.min(this.maxHp, Math.max(35, options.carryHp + 25)) : this.maxHp;
        this.airSlowMax = (1.5 + this.upgrades.airSlowMax * 0.4 + this.getModStacks('air_bullet_time') * 1.8) * opSpec.airSlowMult;
        this.airSlowEnergy = this.airSlowMax;
        this.airSlowActive = false;

        this.vx = 0;
        this.vy = 0;
        this.vz = 0;
        this.yaw = Math.PI;
        this.pitch = 0.08;
        this.grounded = true;
        this.airJumpsLeft = this.getModStacks('double_jump') > 0 ? 1 : 0;
        this.coyoteTimer = AFPS_COYOTE_SEC;
        this.jumpBufferTimer = 0;
        this.bhopGraceTimer = 0;
        this.alive = true;
        this.respawnTimer = 0;
        this.invulnTimer = 0;
        this.gutsCooldown = 0;
        this.hitstopTimer = 0;
        this.adsBlend = 0;
        this.grappling = false;
        this.grappleCooldown = 0;
        this.grappleMaxCharges = 1 + this.getModStacks('double_grapple') + this.relicMods.extraGrappleCharges;
        this.grappleCharges = this.grappleMaxCharges;
        this.grappleBufferTimer = 0;
        this.meleeBufferTimer = 0;
        this.slideBufferTimer = 0;
        this.grenadeBufferTimer = 0;
        this.ddaFactor = 1.0;
        this._recentHurtRate = 0;
        this.slingshotTimer = 0;
        this._grappleTimer = 0;
        this._grappleStallTimer = 0;
        this._jumpCuttable = false;
        this.wallRunSide = 0;
        this.wallRunTimer = 0;
        this.wallRunCoyoteTimer = 0;
        this.lastWallRunSide = 0;
        this.wallRunChainCount = 0;
        this.slideTimer = 0;
        this.slideCooldown = 0;
        this.overclockTimer = 0;
        this.overclockTerminal = null;
        this.forgeStation = null;
        this.forgeDamageBonus = 0;
        this.bonusOverclockChips = 0;
        this.diveSlamming = false;
        this._wasHighSpeedAir = false;
        this._smgHitCount = 0;

        this.weapon = 'rifle';
        this._rifleShotCount = 0;
        for (let i = 0; i < FPS_WEAPON_ORDER.length; i++) {
            const wid = FPS_WEAPON_ORDER[i];
            const b = options?.weaponBranches?.[wid];
            this.weaponBranches[wid] = b === 'B' || b === 'C' ? b : 'A';
        }
        this.lastKillWeapon = null;
        this.weaponFreshness = { rifle: 1.5, smg: 1.5, shotgun: 1.5, sniper: 1.5, launcher: 1.5, railgun: 1.5 };
        this._lastFreshKillWep = null;
        this.ammo = { rifle: 30, smg: 42, shotgun: 8, sniper: 5, launcher: 4, railgun: 3 };
        this.fireCooldown = 0;
        this.reloadTimer = 0;
        this.reloadDuration = FPS_WEAPONS.rifle.reloadSec;
        this.recoil = 0;
        this.grenadeCooldown = 0;
        this.meleeCooldown = 0;
        this.meleeSwingTimer = 0;
        this.droneCooldown = 0;
        this.objectiveType = 'elim';
        this.jumpPads = [];
        this.barrels = [];
        this.parkourRings = [];
        this.gatePuzzles = [];
        this.shieldCores = [];
        this.hackZone = null;
        this.energyOrbs = [];
        this.hoverDrone = {
            active: false,
            x: 0,
            y: 0,
            z: 0,
            life: 0,
            maxLife: 9.0,
            fireTimer: 0,
            slowRadius: 5.5,
        };
        this.boss = null;
        this.blueScore = 0;
        this.redScore = 0;
        this.playerKills = 0;
        this.streak = 0;
        this.finished = false;
        this.winner = null;
        this.tracers = [];
        this.grenades = [];
        this.rockets = [];
        this.vortexes = [];
        this.bots = [];
    }

    public applyMod(id: AfpsModId): boolean {
        const spec = AFPS_MODS.find((m) => m.id === id);
        if (!spec) return false;
        const cur = this.getModStacks(id);
        if (cur >= spec.maxStacks) return false;
        this.modStacks[id] = cur + 1;
        if (id === 'shield_capacitor') {
            this.maxHp += 35;
            this.hp = this.maxHp;
        } else if (id === 'double_grapple') {
            this.grappleMaxCharges += 1;
            this.grappleCharges = this.grappleMaxCharges;
        } else if (id === 'air_bullet_time') {
            this.airSlowMax += 1.8;
            this.airSlowEnergy = this.airSlowMax;
        }
        this.pendingModDraft = null;
        return true;
    }

    public computeRewardChips(): number {
        const rankBonusMap: Record<AfpsStyleRankId, number> = {
            D: 0,
            C: 10,
            B: 20,
            A: 35,
            S: 55,
            SS: 80,
            SSS: 115,
        };
        if (this.mode === 'gauntlet') {
            if (!this.gauntletMedal) return 20;
            const medalBonus =
                this.gauntletMedal === 'platinum'
                    ? 190
                    : this.gauntletMedal === 'gold'
                      ? 135
                      : this.gauntletMedal === 'silver'
                        ? 90
                        : 55;
            return medalBonus;
        }
        if (this.mode === 'range') return 0;
        if (this.mode === 'roguelite' || this.mode === 'endless' || this.mode === 'weekly_cup' || this.mode === 'custom') {
            const base = this.stage ? this.stage.rewardChips : 75;
            const stageBonus = this.stageCleared ? base : Math.round(base * 0.45);
            const cupBonus = this.mode === 'weekly_cup' ? Math.round(this.weeklyScore * 0.04) : 0;
            return stageBonus + rankBonusMap[this.bestStyleRank] + this.bonusOverclockChips + cupBonus;
        }
        return (this.winner === 'blue' ? 95 : 40) + this.playerKills * 5 + Math.round(rankBonusMap[this.bestStyleRank] * 0.5) + this.bonusOverclockChips;
    }

    public isHighStyleHaste(): boolean {
        return this.styleRank === 'S' || this.styleRank === 'SS' || this.styleRank === 'SSS';
    }

    public getWeaponFreshness(w: FpsWeaponId = this.weapon): number {
        return this.weaponFreshness[w] ?? 1.0;
    }

    public getWeaponFreshnessLabel(w: FpsWeaponId = this.weapon): 'FRESH' | 'USED' | 'DULL' {
        const v = this.getWeaponFreshness(w);
        return v >= 1.25 ? 'FRESH' : v >= 0.75 ? 'USED' : 'DULL';
    }

    private _rollModDraft(rng: () => number): AfpsModSpec[] {
        const maxed = new Set<string>();
        for (let i = 0; i < AFPS_MODS.length; i++) {
            const m = AFPS_MODS[i];
            if (this.getModStacks(m.id) >= m.maxStacks) maxed.add(m.id);
        }
        // Synergy-weighted draft: whenever the player holds half of an uncompleted AFPS_SYNERGIES pair,
        // bias slot 0 to offer the completing partner mod while still returning 3 unique unmaxed mods!
        const completerIds: AfpsModId[] = [];
        for (let si = 0; si < AFPS_SYNERGIES.length; si++) {
            const syn = AFPS_SYNERGIES[si];
            const has0 = this.getModStacks(syn.requires[0]) > 0;
            const has1 = this.getModStacks(syn.requires[1]) > 0;
            if (has0 && !has1 && !maxed.has(syn.requires[1]) && !completerIds.includes(syn.requires[1])) {
                completerIds.push(syn.requires[1]);
            } else if (has1 && !has0 && !maxed.has(syn.requires[0]) && !completerIds.includes(syn.requires[0])) {
                completerIds.push(syn.requires[0]);
            }
        }
        if (completerIds.length > 0) {
            const pickId = completerIds[Math.floor(rng() * completerIds.length) % completerIds.length];
            const firstSpec = AFPS_MODS.find((m) => m.id === pickId);
            if (firstSpec) {
                const excl = new Set<string>(maxed);
                excl.add(firstSpec.id);
                const rest = pickUniqueDraft(AFPS_MODS, 2, rng, excl);
                return [firstSpec, ...rest];
            }
        }
        return pickUniqueDraft(AFPS_MODS, 3, rng, maxed);
    }

    private _addStyle(points: number, tag: string, ev: FpsStepEvents): void {
        const order: AfpsStyleRankId[] = ['D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];
        const prevIdx = order.indexOf(this.styleRank);
        const effPts = this.overclockTimer > 0 ? points * 2 : points;
        this.stylePoints = Math.min(340, this.stylePoints + effPts);
        this.styleGraceTimer = 1.2;
        const spec = resolveStyleRank(this.stylePoints);
        this.styleRank = spec.id;
        this.lastStyleTag = tag;
        ev.styleTag = tag;
        const nextIdx = order.indexOf(this.styleRank);
        if (nextIdx > prevIdx) {
            ev.styleRankUp = this.styleRank;
        }
        if (nextIdx > order.indexOf(this.bestStyleRank)) {
            this.bestStyleRank = this.styleRank;
        }
    }

    private _breakBotShield(bot: ArenaBot, ev?: FpsStepEvents): void {
        const wasIntactShield = bot.role === 'shield' && !bot.shieldBroken;
        bot.shieldBroken = true;
        if (wasIntactShield) {
            bot.staggerTimer = 0.6;
            bot.orbChargeTimer = 0;
            if (ev) {
                ev.shieldBreaks.push({ x: bot.x, y: bot.y + 1.15, z: bot.z });
            }
        }
    }

    private _makeBot(
        team: 'blue' | 'red',
        role: AfpsBotRole,
        x: number,
        y: number,
        z: number,
        maxHp: number,
        rng: () => number
    ): ArenaBot {
        return {
            id: this._nextId++,
            team,
            role,
            alive: true,
            respawnTimer: 0,
            x,
            y,
            z,
            vx: 0,
            vy: role === 'assault' && y > 3.2 ? 4.5 : 0,
            vz: 0,
            yaw: team === 'red' ? 0 : Math.PI,
            hp: maxHp,
            maxHp,
            fireTimer: role === 'sniper' ? 1.4 + rng() * 0.9 : 0.75 + rng() * 1.0,
            telegraphTimer: 0,
            jumpTimer: 1.2 + rng() * 2.0,
            strafeDir: rng() > 0.5 ? 1 : -1,
            strafeTimer: 0.8 + rng() * 1.4,
            flashTimer: 0,
            shootAnimTimer: 0,
            lastHitDirX: 0,
            lastHitDirZ: -1,
            grounded: true,
            shieldBroken: false,
            staggerTimer: 0,
            orbChargeTimer: 0,
            orbChargeSpeed: 16.5,
            orbChargeDamage: 16,
        };
    }

    /** Preview best grapple anchor point along view ray (enemy yank, boss vault, yellow-pipe magnetism, or wall!). */
    public previewGrappleAnchor(
        dx: number,
        dy: number,
        dz: number
    ): { x: number; y: number; z: number; dist: number; isYellow: boolean; yankBot?: ArenaBot; bossVault?: boolean } | null {
        if (!this.alive) return null;
        const ox = this.px;
        const oy = this.py + AFPS_EYE_HEIGHT;
        const oz = this.pz;
        const maxDist = 33;
        const steps = 52;
        for (let i = 4; i <= steps; i++) {
            const dist = (i / steps) * maxDist;
            const tx = ox + dx * dist;
            const ty = oy + dy * dist;
            const tz = oz + dz * dist;
            // Enemy Grapple-Yank check (within 26m, non-target bots!)
            if (dist <= 26) {
                for (let bi = 0; bi < this.bots.length; bi++) {
                    const bot = this.bots[bi];
                    if (!bot.alive || bot.team !== 'red' || bot.role === 'target') continue;
                    if (Math.hypot(tx - bot.x, tz - bot.z) <= 1.3 && ty >= bot.y - 0.1 && ty <= bot.y + 2.2) {
                        return { x: bot.x, y: bot.y + 1.2, z: bot.z, dist, isYellow: true, yankBot: bot };
                    }
                }
            }
            // Boss Grapple Vault check (within 30m: vaults player up into aerial slam / shotgun range!)
            if (dist <= 30 && this.boss && this.boss.alive) {
                if (
                    Math.hypot(tx - this.boss.x, tz - this.boss.z) <= 2.45 &&
                    ty >= this.boss.y - 0.2 &&
                    ty <= this.boss.y + 4.8
                ) {
                    return {
                        x: this.boss.x,
                        y: this.boss.y + 3.8,
                        z: this.boss.z,
                        dist,
                        isYellow: true,
                        bossVault: true,
                    };
                }
            }
            if (ty < 1.15) continue;
            // Generous magnetism for signature Yellow Grapple Pipes (+0.65m radial lock!)
            for (let bi = 0; bi < this.activeBlocks.length; bi++) {
                const b = this.activeBlocks[bi];
                if (b.accent !== 'yellow') continue;
                if (
                    Math.abs(tx - b.x) <= b.sx * 0.5 + 0.65 &&
                    Math.abs(ty - b.y) <= b.sy * 0.5 + 0.45 &&
                    Math.abs(tz - b.z) <= b.sz * 0.5 + 0.65
                ) {
                    const clampY = Math.max(b.y - b.sy * 0.42, Math.min(b.y + b.sy * 0.45, ty));
                    return { x: b.x, y: clampY, z: b.z, dist, isYellow: true };
                }
            }
            if (this._pointInBlock(tx, ty, tz)) {
                return { x: tx, y: ty, z: tz, dist, isYellow: false };
            }
        }
        return null;
    }

    public getGrappleMaxCooldown(): number {
        return this._getGrappleChargeCooldown();
    }

    private _getGrappleChargeCooldown(): number {
        const cupGrappleMult = this.weeklyCup ? this.weeklyCup.modifiers.grappleCooldownMult : 1.0;
        const styleHasteMult = this.isHighStyleHaste() ? 0.85 : 1.0;
        const cdMult =
            (1 - this.upgrades.grappleCd * 0.12) *
            this.getOperatorSpec().grappleCdMult *
            cupGrappleMult *
            this.relicMods.grappleCdMult *
            styleHasteMult;
        return Math.max(0.08, 0.65 * cdMult);
    }

    public getParryReach(): number {
        const cupMods = this.weeklyCup?.modifiers ?? null;
        return 4.6 * (cupMods ? cupMods.parryWindowMult : 1.0) * this.relicMods.parryReachMult;
    }

    public tryAttachGrapple(dx: number, dy: number, dz: number, ev?: FpsStepEvents): boolean {
        if (!this.alive || this.grappleCharges <= 0) return false;
        const anchor = this.previewGrappleAnchor(dx, dy, dz);
        if (!anchor) return false;
        this.diveSlamming = false;
        this.grappleCharges--;
        if (this.grappleCooldown <= 0) {
            this.grappleCooldown = this._getGrappleChargeCooldown();
        }

        // Enemy Grapple-Yank! Yanks enemy violently toward player, shattering Riot Shield!
        if (anchor.yankBot) {
            const bot = anchor.yankBot;
            this.grappleX = bot.x;
            this.grappleY = bot.y + 1.2;
            this.grappleZ = bot.z;
            const pullX = this.px - bot.x;
            const pullZ = this.pz - bot.z;
            const len = Math.hypot(pullX, pullZ) || 1;
            bot.vx = (pullX / len) * 19.5;
            bot.vz = (pullZ / len) * 19.5;
            bot.vy = Math.max(bot.vy, 8.6);
            bot.grounded = false;
            bot.yankedTimer = 1.2;
            this._breakBotShield(bot, ev);
            bot.flashTimer = AFPS_HIT_FLASH_SEC * 1.6;
            bot.hp -= 18;
            this.tracers.push({
                id: this._nextId++,
                x1: this.px + dx * 0.8,
                y1: this.py + AFPS_EYE_HEIGHT - 0.18,
                z1: this.pz + dz * 0.8,
                x2: bot.x,
                y2: bot.y + 1.2,
                z2: bot.z,
                color: '#38BDF8',
                life: 0.24,
                maxLife: 0.24,
                isWhiteBeam: false,
            });
            if (ev) {
                ev.grappleYanked = true;
                ev.impactPoints.push({ x: bot.x, y: bot.y + 1.2, z: bot.z, heavy: true, hitBot: true });
                const kill = bot.hp <= 0;
                if (kill) this._grantKillRewards(bot, false, false, ev);
                else this._addStyle(25, 'YANK! +25', ev);
                ev.popups.push({ x: bot.x, y: bot.y + 2.1, z: bot.z, amount: 18, kill, headshot: false, blocked: false });
            }
            return true;
        }

        this.grappling = true;
        this.diveSlamming = false;
        this.wallRunSide = 0;
        this.wallRunTimer = 0;
        this._grappleTimer = 0;
        this._grappleStallTimer = 0;
        this._jumpCuttable = false;
        this.grappleX = anchor.x;
        this.grappleY = anchor.y;
        this.grappleZ = anchor.z;
        // Boss Grapple Vault: launches the player upward & toward an aerial slam / shotgun angle over the Titan!
        if (anchor.bossVault && this.boss && this.boss.alive) {
            const bx = this.boss.x - this.px;
            const bz = this.boss.z - this.pz;
            const bLen = Math.hypot(bx, bz) || 1;
            this.vy = Math.max(this.vy + 6.5, 10.8);
            this.vx += (bx / bLen) * 8.5;
            this.vz += (bz / bLen) * 8.5;
            this.grounded = false;
            this._wasHighSpeedAir = true;
            this.slingshotTimer = Math.max(this.slingshotTimer, 1.8);
            if (ev) {
                ev.grappleVaulted = true;
                this._addStyle(25, 'TITAN VAULT! +25', ev);
            }
        }
        return true;
    }

    public deployDrone(): boolean {
        if (!this.alive || this.droneCooldown > 0) return false;
        const fwdX = Math.sin(this.yaw);
        const fwdZ = Math.cos(this.yaw);
        const rightX = -fwdZ;
        const rightZ = fwdX;
        this.droneCooldown = 14.0;
        this.hoverDrone.active = true;
        this.hoverDrone.x = Math.max(-13.5, Math.min(13.5, this.px + fwdX * 4.6 - rightX * 1.9));
        this.hoverDrone.y = this.py + 3.25;
        this.hoverDrone.z = Math.max(-21.5, Math.min(21.5, this.pz + fwdZ * 4.6 - rightZ * 1.9));
        this.hoverDrone.life = 9.0;
        this.hoverDrone.maxLife = 9.0;
        this.hoverDrone.fireTimer = 0.25;
        return true;
    }

    public throwGrenade(): boolean {
        if (!this.alive || this.grenadeCooldown > 0) return false;
        this.grenadeCooldown = 4.2;
        const dx = Math.sin(this.yaw) * Math.cos(this.pitch);
        const dy = Math.sin(this.pitch);
        const dz = Math.cos(this.yaw) * Math.cos(this.pitch);
        this.grenades.push({
            id: this._nextId++,
            x: this.px + dx * 0.8,
            y: this.py + AFPS_EYE_HEIGHT - 0.15,
            z: this.pz + dz * 0.8,
            vx: dx * 19 + this.vx * 0.35,
            vy: dy * 19 + 5.2,
            vz: dz * 19 + this.vz * 0.35,
            fuse: 1.25,
            active: true,
        });
        return true;
    }

    private _grantKillRewards(bot: ArenaBot, viaMelee: boolean, headshot: boolean, ev: FpsStepEvents): void {
        bot.alive = false;
        bot.respawnTimer = this.mode === 'tdm' ? 3.0 : 9999;
        this.blueScore++;
        this.playerKills++;
        this.streak++;

        // Compute additive & stackable ULTRAKILL Style Rank points + Aggressive Shield-Siphon!
        let pts = viaMelee ? 45 : 20;
        const mods: string[] = [];
        const airborne = !this.grounded || this.wallRunning || this.grappling;
        if (airborne) {
            ev.airKill = true;
            pts += 10;
        }
        if (viaMelee) {
            mods.push('FIST K.O.');
        }
        if (this.wallRunning) {
            pts += 22;
            mods.push('WALL-RUN');
        } else if (this.grappling) {
            pts += 22;
            mods.push('GRAPPLE');
        } else if (!this.grounded) {
            pts += 15;
            mods.push('AIRSHOT');
        }
        if (this.slingshotTimer > 0) {
            pts += 22;
            mods.push('SLINGSHOT');
        }
        if ((!bot.grounded && bot.y > 0.65) || bot.role === 'drone') {
            pts += 30;
            mods.push('AIR-JUGGLE');
            this.airSlowEnergy = Math.min(this.airSlowMax, this.airSlowEnergy + this.airSlowMax * 0.35);
        }
        if (headshot && !viaMelee) {
            pts += 15 + this.getModStacks('headhunter') * 15;
            mods.push('HEADSHOT');
        }
        if (!viaMelee && this.lastKillWeapon && this.lastKillWeapon !== this.weapon) {
            pts += 15;
            mods.push('QUICK-SWAP');
        }
        // Ultrakill Weapon Freshness (1.5x FRESH -> 1.0x USED -> 0.5x DULL): rewards multi-weapon juggling!
        if (!viaMelee) {
            const freshMult = this.weaponFreshness[this.weapon] ?? 1.0;
            pts = Math.max(8, Math.round(pts * freshMult));
            const curFresh = this.weaponFreshness[this.weapon] ?? 1.0;
            this.weaponFreshness[this.weapon] = Math.max(0.5, Number((curFresh - 0.5).toFixed(1)));
            for (let wi = 0; wi < FPS_WEAPON_ORDER.length; wi++) {
                const wid = FPS_WEAPON_ORDER[wi];
                if (wid !== this.weapon) {
                    const prevF = this.weaponFreshness[wid] ?? 1.0;
                    this.weaponFreshness[wid] = Math.min(1.5, Number((prevF + 0.5).toFixed(1)));
                }
            }
            this._lastFreshKillWep = this.weapon;
        } else {
            // Melee kills refresh all weapon freshness meters!
            for (let wi = 0; wi < FPS_WEAPON_ORDER.length; wi++) {
                const wid = FPS_WEAPON_ORDER[wi];
                const prevF = this.weaponFreshness[wid] ?? 1.0;
                this.weaponFreshness[wid] = Math.min(1.5, Number((prevF + 0.5).toFixed(1)));
            }
        }
        const tag =
            mods.length === 0
                ? `ELIM +${pts}`
                : mods.length === 1
                  ? `${mods[0]} +${pts}`
                  : `${mods[0]}+${mods[1]}${mods.length > 2 ? '+' : ''} +${pts}`;
        this.lastKillWeapon = this.weapon;
        this._addStyle(pts, tag, ev);
        this._addWeeklyScore(140 + pts * 2);
        if (this.relicMods.killShieldHeal > 0) {
            const beforeR = this.hp;
            this.hp = Math.min(this.maxHp, this.hp + this.relicMods.killShieldHeal);
            ev.shieldHealed += Math.round(this.hp - beforeR);
        }
        if (this.relicMods.killSlowRefillRatio > 0) {
            this.airSlowEnergy = Math.min(this.airSlowMax, this.airSlowEnergy + this.airSlowMax * this.relicMods.killSlowRefillRatio);
        }

        // Aggressive Shield-Siphon: Airborne, Melee, or Rank A/S/SS/SSS kills restore HP/Shield!
        const highStyle = this.styleRank === 'S' || this.styleRank === 'SS' || this.styleRank === 'SSS';
        let siphonHealed = false;
        if (viaMelee || airborne || highStyle) {
            const siphonMult = 1 + this.getModStacks('style_siphon');
            const vampBonus = viaMelee && this.hasSynergy('vampiric_brawler') ? 28 : 0;
            const baseHeal = viaMelee ? 20 + this.getModStacks('fist_lunge') * 12 : airborne ? 14 : 12;
            const heal = baseHeal * siphonMult + vampBonus;
            const before = this.hp;
            this.hp = Math.min(this.maxHp, this.hp + heal);
            const actual = Math.round(this.hp - before);
            ev.shieldHealed += actual;
            siphonHealed = actual > 0 || viaMelee || airborne;
        }

        // ULTRAKILL-style Aerial Kill Momentum Loop: refund >=35% max grapple CD (and >=50% remaining) + instant charge restore!
        if (airborne) {
            const maxCd = this._getGrappleChargeCooldown();
            this.grappleCooldown = Math.max(0, Math.min(this.grappleCooldown * 0.5, this.grappleCooldown - maxCd * 0.35));
            if (this.grappleCooldown <= 0 && this.grappleCharges < this.grappleMaxCharges) {
                this.grappleCharges++;
                if (this.grappleCharges < this.grappleMaxCharges) {
                    this.grappleCooldown = maxCd;
                }
            }
            if (this.getModStacks('double_jump') > 0 && this.airJumpsLeft === 0) {
                this.airJumpsLeft = 1;
            }
            if (this.hasSynergy('rail_overdrive')) {
                this.airSlowEnergy = Math.min(this.airSlowMax, this.airSlowEnergy + this.airSlowMax * 0.6);
                this._addStyle(35, 'RAIL OVERDRIVE +35', ev);
            }
        }

        ev.killedBots.push({
            id: bot.id,
            team: bot.team,
            role: bot.role,
            x: bot.x,
            y: bot.y,
            z: bot.z,
            yaw: bot.yaw,
            dirX: bot.lastHitDirX,
            dirZ: bot.lastHitDirZ,
            headshot,
            viaMelee,
            siphonHealed,
        });

        // Sniper Reset Mod: sniper kills refresh grapple charge & refund 1 rail round!
        if (!viaMelee && this.weapon === 'sniper' && this.getModStacks('sniper_reset') > 0) {
            this.grappleCharges = this.grappleMaxCharges;
            this.grappleCooldown = 0;
            this.ammo.sniper = Math.min(FPS_WEAPONS.sniper.magSize, this.ammo.sniper + 1);
        }
    }

    public step(rawDt: number, input: FpsInput, rng: () => number = Math.random): FpsStepEvents {
        const ev: FpsStepEvents = {
            fired: false,
            weaponFired: this.weapon,
            reloadStarted: false,
            grappleAttached: false,
            grappleYanked: false,
            grappleVaulted: false,
            grenadeThrown: false,
            grenadeExploded: null,
            rocketExplosions: [],
            barrelExplosions: [],
            meleeSwung: false,
            parryTriggered: null,
            droneDeployed: false,
            jumpPadTriggered: false,
            ringCollected: null,
            gateOpened: null,
            coreDestroyed: null,
            hackCompleted: false,
            bossPhaseChanged: false,
            bossSlamHit: null,
            bossDefeated: false,
            slamTriggered: false,
            wallKickTriggered: false,
            slideTriggered: false,
            overclockActivated: false,
            railChainCount: 0,
            branchToggled: null,
            vortexSpawned: null,
            ricochetHit: false,
            intelCollectedId: null,
            diveSlamImpact: null,
            forgeActivated: false,
            shieldHealed: 0,
            airKill: false,
            styleTag: null,
            styleRankUp: null,
            effectiveTimeScale: 1,
            popups: [],
            impactPoints: [],
            shieldBreaks: [],
            killedBots: [],
            playerHitAngle: null,
            gutsTriggered: false,
            playerDied: false,
            hitstopSec: 0,
            landImpactSpeed: 0,
            telegraphWarn: null,
            stageCleared: false,
            modDraftReady: false,
            matchEnded: false,
        };
        if (this.finished || this.pendingModDraft) return ev;

        if (this.alive) {
            this.yaw = input.aimYaw;
            this.pitch = Math.max(-1.38, Math.min(1.38, input.aimPitch));
        }
        if (input.jumpPressed) this.jumpBufferTimer = AFPS_JUMP_BUFFER_SEC;
        else if (this.jumpBufferTimer > 0) this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - rawDt);
        if (input.grapplePressed) this.grappleBufferTimer = 0.12;
        else if (this.grappleBufferTimer > 0) this.grappleBufferTimer = Math.max(0, this.grappleBufferTimer - rawDt);
        if (input.meleePressed) this.meleeBufferTimer = 0.14;
        else if (this.meleeBufferTimer > 0) this.meleeBufferTimer = Math.max(0, this.meleeBufferTimer - rawDt);
        if (input.slidePressed) this.slideBufferTimer = 0.14;
        else if (this.slideBufferTimer > 0) this.slideBufferTimer = Math.max(0, this.slideBufferTimer - rawDt);
        if (input.grenadePressed) this.grenadeBufferTimer = 0.12;
        else if (this.grenadeBufferTimer > 0) this.grenadeBufferTimer = Math.max(0, this.grenadeBufferTimer - rawDt);

        // Smooth hidden Dynamic Difficulty Adjustment (0.86..1.12) driven by hurt cadence, HP & Style Rank
        this._recentHurtRate = Math.max(0, this._recentHurtRate - rawDt * 0.26);
        const hpRatioDda = this.hp / Math.max(1, this.maxHp);
        const stylePush =
            this.styleRank === 'SSS'
                ? 0.12
                : this.styleRank === 'SS'
                  ? 0.08
                  : this.styleRank === 'S'
                    ? 0.05
                    : this.styleRank === 'A'
                      ? 0.02
                      : 0;
        const lowHpEase = hpRatioDda < 0.42 ? (0.42 - hpRatioDda) * 0.28 : 0;
        const targetDda = Math.max(0.86, Math.min(1.12, 1.0 + stylePush - this._recentHurtRate * 0.065 - lowHpEase));
        this.ddaFactor += (targetDda - this.ddaFactor) * Math.min(1, rawDt * 1.4);

        const targetAds = input.adsHeld ? 1 : 0;
        this.adsBlend += (targetAds - this.adsBlend) * Math.min(1, rawDt * 14);

        // Air ADS Bullet-Time: airborne + holding ADS slows world to 0.38x while camera aim stays 1:1 responsive!
        const cupMods = this.weeklyCup?.modifiers ?? null;
        const wantsSlow = this.alive && !this.grounded && Boolean(input.adsHeld) && this.airSlowEnergy > 0.05;
        this.airSlowActive = wantsSlow;
        if (wantsSlow) {
            this.airSlowEnergy = Math.max(0, this.airSlowEnergy - rawDt);
        } else if (this.grounded) {
            const regenMult = cupMods ? cupMods.bulletTimeRegenMult : 1.0;
            this.airSlowEnergy = Math.min(this.airSlowMax, this.airSlowEnergy + rawDt * 1.15 * regenMult);
        }
        const timeScale = wantsSlow ? AFPS_AIR_SLOW_SCALE : 1.0;
        ev.effectiveTimeScale = timeScale;

        this.dpsMeter.tick(rawDt);
        if (this.mode === 'range' && this._rangeDummyEngaged) {
            this.rangeDummyTimer += rawDt;
        }
        if (this.mode === 'range' && this.alive && this.hp < this.maxHp) {
            this.hp = Math.min(this.maxHp, this.hp + rawDt * 40);
        }

        if (this.hitstopTimer > 0) {
            this.hitstopTimer = Math.max(0, this.hitstopTimer - rawDt);
            return ev;
        }

        const dt = rawDt * timeScale;

        if (this.mode === 'gauntlet' || this.mode === 'daily_gauntlet') {
            this.gauntletElapsedSec += rawDt;
        } else if (this.mode !== 'range') {
            this.timeLeft = Math.max(0, this.timeLeft - dt);
            if (this.timeLeft <= 0) {
                this._finishMatch();
                ev.matchEnded = true;
                return ev;
            }
        }

        // Gentle Style Rank decay with 1.2s post-gain grace window (slowed by Kinetic Siphon relic!)
        if (this.styleGraceTimer > 0) {
            this.styleGraceTimer = Math.max(0, this.styleGraceTimer - dt);
        } else if (this.stylePoints > 0) {
            this.stylePoints = Math.max(0, this.stylePoints - dt * 9.5 * this.relicMods.styleDecayMult);
            this.styleRank = resolveStyleRank(this.stylePoints).id;
        }
        if (this.styleHurtFlash > 0) this.styleHurtFlash = Math.max(0, this.styleHurtFlash - rawDt * 2.8);
        if (this.slingshotTimer > 0) this.slingshotTimer = Math.max(0, this.slingshotTimer - rawDt);

        // Decay tracers
        for (let i = this.tracers.length - 1; i >= 0; i--) {
            this.tracers[i].life -= dt;
            if (this.tracers[i].life <= 0) this.tracers.splice(i, 1);
        }

        // Recharge Grapple Charges (applies operator, relic & weekly cup cooldown multipliers consistently!)
        if (this.grappleCharges < this.grappleMaxCharges) {
            if (this.grappleCooldown > 0) {
                this.grappleCooldown = Math.max(0, this.grappleCooldown - dt);
            }
            if (this.grappleCooldown <= 0) {
                this.grappleCharges++;
                if (this.grappleCharges < this.grappleMaxCharges) {
                    this.grappleCooldown = this._getGrappleChargeCooldown();
                }
            }
        } else if (this.grappleCooldown > 0) {
            this.grappleCooldown = Math.max(0, this.grappleCooldown - dt);
        }

        if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - rawDt);
        if (this.grenadeCooldown > 0) this.grenadeCooldown = Math.max(0, this.grenadeCooldown - dt);
        if (this.meleeCooldown > 0) this.meleeCooldown = Math.max(0, this.meleeCooldown - dt);
        if (this.meleeSwingTimer > 0) this.meleeSwingTimer = Math.max(0, this.meleeSwingTimer - rawDt);
        if (this.droneCooldown > 0) this.droneCooldown = Math.max(0, this.droneCooldown - dt);
        if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
        if (this.gutsCooldown > 0) this.gutsCooldown = Math.max(0, this.gutsCooldown - dt);
        if (this.recoil > 0) this.recoil = Math.max(0, this.recoil - rawDt * 7.2);
        if (this.bhopGraceTimer > 0) this.bhopGraceTimer = Math.max(0, this.bhopGraceTimer - rawDt);
        if (this.slideTimer > 0) this.slideTimer = Math.max(0, this.slideTimer - rawDt);
        if (this.slideCooldown > 0) this.slideCooldown = Math.max(0, this.slideCooldown - rawDt);
        if (this.overclockTimer > 0) this.overclockTimer = Math.max(0, this.overclockTimer - rawDt);

        // Step Bouncing 3D Frag Grenades (+ Cluster Grenade mod radius/dmg boost!)
        const clusterStacks = this.getModStacks('cluster_grenade');
        for (let i = this.grenades.length - 1; i >= 0; i--) {
            const gr = this.grenades[i];
            if (!gr.active) {
                this.grenades.splice(i, 1);
                continue;
            }
            gr.vy -= AFPS_GRAVITY * dt;
            gr.x += gr.vx * dt;
            gr.y += gr.vy * dt;
            gr.z += gr.vz * dt;
            const rampY = getArenaRampHeight(gr.x, gr.z, this.activeRamps);
            const floorY = Math.max(0.22, rampY + 0.22);
            if (gr.y <= floorY) {
                gr.y = floorY;
                gr.vy = Math.abs(gr.vy) * 0.45;
                gr.vx *= 0.72;
                gr.vz *= 0.72;
            }
            if (Math.abs(gr.x) > 14.4) {
                gr.x = Math.sign(gr.x) * 14.4;
                gr.vx *= -0.55;
            }
            if (Math.abs(gr.z) > 22.4) {
                gr.z = Math.sign(gr.z) * 22.4;
                gr.vz *= -0.55;
            }
            gr.fuse -= dt;
            if (gr.fuse <= 0) {
                gr.active = false;
                const clusterHell = this.hasSynergy('cluster_hell');
                const blastR = 7.4 * (1 + clusterStacks * 0.35) * (clusterHell ? 1.3 : 1.0);
                const baseBlastDmg = Math.round((90 + clusterStacks * 35) * (clusterHell ? 1.45 : 1.0));
                ev.grenadeExploded = { x: gr.x, y: gr.y, z: gr.z };
                ev.impactPoints.push({ x: gr.x, y: gr.y + 0.4, z: gr.z, heavy: true });
                let blastKills = 0;
                for (let bi = 0; bi < this.bots.length; bi++) {
                    const b = this.bots[bi];
                    if (!b.alive || b.team !== 'red') continue;
                    const dist = Math.hypot(b.x - gr.x, b.y + 0.9 - gr.y, b.z - gr.z);
                    if (dist <= blastR) {
                        const dmg = Math.round(baseBlastDmg * (1 - dist / (blastR + 1.5)));
                        b.hp -= dmg;
                        this._breakBotShield(b, ev); // Frag Grenades shatter shields!
                        b.flashTimer = AFPS_HIT_FLASH_SEC * 1.4;
                        const kLen = Math.hypot(b.x - gr.x, b.z - gr.z) || 1;
                        b.lastHitDirX = (b.x - gr.x) / kLen;
                        b.lastHitDirZ = (b.z - gr.z) / kLen;
                        b.vx += b.lastHitDirX * 12;
                        b.vy += 6.5;
                        b.vz += b.lastHitDirZ * 12;
                        const kill = b.hp <= 0;
                        if (kill) {
                            blastKills++;
                            this._grantKillRewards(b, false, true, ev);
                        }
                        ev.popups.push({ x: b.x, y: b.y + 2.2, z: b.z, amount: dmg, kill, headshot: true, blocked: false });
                    }
                }
                if (blastKills >= 2) this._addStyle(60, 'MULTIKILL +60', ev);
                if (blastKills > 0) ev.hitstopSec = Math.max(ev.hitstopSec, AFPS_HITSTOP_HEAVY_SEC);
                this._damageGizmosInRadius(gr.x, gr.y, gr.z, blastR, baseBlastDmg, ev, rng);
                this.grenades.splice(i, 1);
            }
        }

        // Step 3D Gravity Vortex Singularities (Sniper Branch B: pulls nearby red bots inward & pulses gravity dmg!)
        for (let vi = this.vortexes.length - 1; vi >= 0; vi--) {
            const vx = this.vortexes[vi];
            vx.life -= dt;
            vx.tickTimer -= dt;
            const doTick = vx.tickTimer <= 0;
            if (doTick) vx.tickTimer = 0.45;
            for (let bi = 0; bi < this.bots.length; bi++) {
                const b = this.bots[bi];
                if (!b.alive || b.team !== 'red') continue;
                const dx = vx.x - b.x;
                const dz = vx.z - b.z;
                const d = Math.hypot(dx, dz);
                if (d <= vx.radius && d > 0.35) {
                    const pull = 17.5 * dt;
                    b.vx += (dx / d) * pull;
                    b.vz += (dz / d) * pull;
                    if (b.y < vx.y + 0.6) b.vy = Math.max(b.vy, 2.2);
                }
                if (doTick && d <= vx.radius * 0.92) {
                    b.hp -= 12;
                    b.flashTimer = AFPS_HIT_FLASH_SEC;
                    const kill = b.hp <= 0;
                    if (kill) this._grantKillRewards(b, false, false, ev);
                    ev.popups.push({ x: b.x, y: b.y + 2.1, z: b.z, amount: 12, kill, headshot: false, blocked: false });
                }
            }
            if (vx.life <= 0) this.vortexes.splice(vi, 1);
        }

        // Step Physical 3D Plasma Rockets (Rotary Launcher [5] — AoE splash, Homing Swarm, Shield Shatter & Rocket Jumping!)
        for (let i = this.rockets.length - 1; i >= 0; i--) {
            const rk = this.rockets[i];
            if (!rk.active) {
                this.rockets.splice(i, 1);
                continue;
            }
            if (rk.homing) {
                let bestD = 28;
                let tx = 0;
                let ty = 0;
                let tz = 0;
                let found = false;
                for (let bi = 0; bi < this.bots.length; bi++) {
                    const b = this.bots[bi];
                    if (!b.alive || b.team !== 'red') continue;
                    const d = Math.hypot(b.x - rk.x, b.y + 1.1 - rk.y, b.z - rk.z);
                    if (d < bestD) {
                        bestD = d;
                        tx = b.x;
                        ty = b.y + 1.15;
                        tz = b.z;
                        found = true;
                    }
                }
                if (!found && this.boss && this.boss.alive) {
                    tx = this.boss.x;
                    ty = this.boss.y + 2.2;
                    tz = this.boss.z;
                    found = true;
                }
                if (found) {
                    const dx = tx - rk.x;
                    const dy = ty - rk.y;
                    const dz = tz - rk.z;
                    const len = Math.hypot(dx, dy, dz) || 1;
                    const spd = 29;
                    rk.vx += ((dx / len) * spd - rk.vx) * Math.min(1, dt * 8.5);
                    rk.vy += ((dy / len) * spd - rk.vy) * Math.min(1, dt * 8.5);
                    rk.vz += ((dz / len) * spd - rk.vz) * Math.min(1, dt * 8.5);
                }
            } else {
                rk.vy -= 5.8 * dt; // subtle heavy plasma arc
            }
            const nx = rk.x + rk.vx * dt;
            const ny = rk.y + rk.vy * dt;
            const nz = rk.z + rk.vz * dt;
            rk.life -= dt;

            let hitDirectBot: ArenaBot | null = null;
            for (let bi = 0; bi < this.bots.length; bi++) {
                const b = this.bots[bi];
                if (!b.alive || b.team !== 'red') continue;
                if (Math.hypot(nx - b.x, nz - b.z) <= 1.25 && ny >= b.y - 0.15 && ny <= b.y + 2.25) {
                    hitDirectBot = b;
                    break;
                }
            }
            const rampY = getArenaRampHeight(nx, nz, this.activeRamps);
            const hitWorld = ny <= Math.max(0.12, rampY + 0.12) || this._pointInBlock(nx, ny, nz) || Math.abs(nx) > 14.6 || Math.abs(nz) > 22.6;
            rk.x = nx;
            rk.y = ny;
            rk.z = nz;

            if (hitDirectBot || hitWorld || rk.life <= 0) {
                rk.active = false;
                const blastR = (rk.nuke ? 7.6 : 4.9) + clusterStacks * 0.9;
                let rocketJump = false;
                // Rocket Jumping! Blasting floor/wall near player launches you skyward with ZERO self-damage!
                if (this.alive) {
                    const pDist = Math.hypot(this.px - rk.x, this.py + 0.9 - rk.y, this.pz - rk.z);
                    if (pDist <= (rk.nuke ? 5.2 : 4.1)) {
                        const dx = this.px - rk.x;
                        const dz = this.pz - rk.z;
                        const dl = Math.hypot(dx, dz) || 1;
                        this.vx += (dx / dl) * (rk.nuke ? 12.0 : 9.5);
                        this.vz += (dz / dl) * (rk.nuke ? 12.0 : 9.5);
                        this.vy = Math.max(this.vy, rk.nuke ? 17.5 : 14.8);
                        this.grounded = false;
                        this._jumpCuttable = false;
                        this.diveSlamming = false;
                        this._wasHighSpeedAir = true;
                        rocketJump = true;
                        this._addStyle(20, 'ROCKET JUMP +20', ev);
                    }
                }
                ev.rocketExplosions.push({ x: rk.x, y: rk.y, z: rk.z, rocketJump });
                ev.impactPoints.push({ x: rk.x, y: rk.y + 0.25, z: rk.z, heavy: true, hitBot: Boolean(hitDirectBot) });
                let blastKills = 0;
                for (let bi = 0; bi < this.bots.length; bi++) {
                    const b = this.bots[bi];
                    if (!b.alive || b.team !== 'red') continue;
                    const d = Math.hypot(b.x - rk.x, b.y + 1.0 - rk.y, b.z - rk.z);
                    if (d <= blastR || b === hitDirectBot) {
                        const falloff = b === hitDirectBot ? 1.0 : Math.max(0.45, 1 - d / (blastR + 1.2));
                        const dmg = Math.round(rk.damage * falloff);
                        b.hp -= dmg;
                        this._breakBotShield(b, ev); // Plasma rockets shatter Riot Shields!
                        b.flashTimer = AFPS_HIT_FLASH_SEC * 1.4;
                        const kLen = Math.hypot(b.x - rk.x, b.z - rk.z) || 1;
                        b.lastHitDirX = (b.x - rk.x) / kLen;
                        b.lastHitDirZ = (b.z - rk.z) / kLen;
                        b.vx += b.lastHitDirX * 13;
                        b.vy += 6.2;
                        b.vz += b.lastHitDirZ * 13;
                        const kill = b.hp <= 0;
                        if (kill) {
                            blastKills++;
                            this._grantKillRewards(b, false, b === hitDirectBot, ev);
                        }
                        ev.popups.push({ x: b.x, y: b.y + 2.2, z: b.z, amount: dmg, kill, headshot: b === hitDirectBot, blocked: false });
                    }
                }
                if (blastKills >= 2) this._addStyle(55, 'PLASMA MULTI +55', ev);
                // Vortex Singularity Combo check!
                if (this.vortexes.some((v) => Math.hypot(v.x - rk.x, v.z - rk.z) <= v.radius + 1.5)) {
                    this._addStyle(55, 'VORTEX COMBO +55', ev);
                }
                if (blastKills > 0) ev.hitstopSec = Math.max(ev.hitstopSec, AFPS_HITSTOP_HEAVY_SEC);
                this._damageGizmosInRadius(rk.x, rk.y, rk.z, blastR, rk.damage, ev, rng);
                this.rockets.splice(i, 1);
            }
        }

        // Player Respawn (TDM) or Live Control
        if (!this.alive) {
            this.grappling = false;
            this.diveSlamming = false;
            this.bhopGraceTimer = 0;
            this._grappleTimer = 0;
            this._grappleStallTimer = 0;
            this._jumpCuttable = false;
            if (this.mode === 'roguelite' || this.mode === 'endless' || this.mode === 'weekly_cup' || this.mode === 'custom') {
                this.finished = true;
                this.winner = 'red';
                ev.matchEnded = true;
                return ev;
            }
            this.respawnTimer -= rawDt;
            if (this.respawnTimer <= 0) {
                this.alive = true;
                this.diveSlamming = false;
                this.bhopGraceTimer = 0;
                this.hp = this.maxHp;
                this.px = (rng() - 0.5) * 6;
                this.py = 0;
                this.pz = 14.5;
                this.vx = 0;
                this.vy = 0;
                this.vz = 0;
                this.streak = 0;
                this.ammo[this.weapon] = FPS_WEAPONS[this.weapon].magSize;
            }
        } else {
            if (input.weaponSwitch && input.weaponSwitch !== this.weapon) {
                this.weapon = input.weaponSwitch;
                this.reloadTimer = 0;
                this.reloadDuration = FPS_WEAPONS[this.weapon].reloadSec;
                this.fireCooldown = Math.min(this.fireCooldown, 0.1);
                this.recoil = 0;
            }
            if (input.branchTogglePressed) {
                const nextSlot = this.toggleWeaponBranch(this.weapon);
                ev.branchToggled = { weapon: this.weapon, slot: nextSlot };
                this._addStyle(10, `${FPS_WEAPON_BRANCHES[this.weapon][nextSlot].shortTag} 切换`, ev);
            }

            const wSpec = FPS_WEAPONS[this.weapon];
            const quickReloadStacks = this.getModStacks('quick_reload');
            const styleReloadHaste = this.isHighStyleHaste() ? 1.15 : 1.0;
            const reloadMult = Math.max(
                0.24,
                (1 - quickReloadStacks * 0.35) / ((cupMods ? cupMods.reloadSpeedMult : 1.0) * this.relicMods.reloadSpeedMult * styleReloadHaste)
            );
            const rateMult = (1 + quickReloadStacks * 0.15) * (this.overclockTimer > 0 ? 1.35 : 1.0) * this.relicMods.fireRateMult;

            if (this.reloadTimer > 0) {
                this.reloadTimer -= rawDt;
                if (this.reloadTimer <= 0) {
                    this.reloadTimer = 0;
                    this.ammo[this.weapon] = wSpec.magSize;
                }
            } else if ((input.reloadPressed || this.ammo[this.weapon] <= 0) && this.ammo[this.weapon] < wSpec.magSize) {
                const dur = wSpec.reloadSec * reloadMult;
                this.reloadDuration = dur;
                this.reloadTimer = dur;
                ev.reloadStarted = true;
            }

            const dirX = Math.sin(this.yaw) * Math.cos(this.pitch);
            const dirY = Math.sin(this.pitch);
            const dirZ = Math.cos(this.yaw) * Math.cos(this.pitch);
            const fwdX = Math.sin(this.yaw);
            const fwdZ = Math.cos(this.yaw);
            const rightX = -fwdZ;
            const rightZ = fwdX;

            if ((input.grenadePressed || this.grenadeBufferTimer > 0) && this.throwGrenade()) {
                this.grenadeBufferTimer = 0;
                if (this.hasSynergy('cluster_hell')) {
                    this.grenadeCooldown *= 0.65;
                }
                ev.grenadeThrown = true;
            }
            if (input.dronePressed && this.deployDrone()) {
                ev.droneDeployed = true;
                this._addStyle(15, 'DRONE ONLINE', ev);
            }

            // Blue Fist Melee Lunge [V] — ULTRAKILL Projectile Parry + Guard Break + Backstab + Yank-Punch HOME RUN!
            if ((input.meleePressed || this.meleeBufferTimer > 0) && this.meleeCooldown <= 0) {
                this.meleeBufferTimer = 0;
                const lungeStacks = this.getModStacks('fist_lunge');
                this.meleeCooldown = 0.65;
                this.meleeSwingTimer = 0.24;
                ev.meleeSwung = true;

                // 1. Check Parryable Enemy Plasma Orbs within getParryReach() (expanded in Blade Parry Cup & Chrono Parry Chip!)
                let parriedAny = false;
                const parryDist = this.getParryReach();
                const parryReflect = cupMods ? cupMods.parryReflectMult : 1.0;
                for (let oi = 0; oi < this.energyOrbs.length; oi++) {
                    const orb = this.energyOrbs[oi];
                    if (!orb.active || orb.parried) continue;
                    const od = Math.hypot(orb.x - this.px, orb.y - (this.py + 1.15), orb.z - this.pz);
                    if (od <= parryDist) {
                        orb.parried = true;
                        orb.vx = dirX * 46;
                        orb.vy = dirY * 46;
                        orb.vz = dirZ * 46;
                        orb.life = 2.0;
                        orb.damage = Math.round(120 * parryReflect);
                        if (parryReflect > 1.5) {
                            this.ammo[this.weapon] = FPS_WEAPONS[this.weapon].magSize;
                        }
                        if (this.relicMods.parryTriggersOverclockSec > 0) {
                            this.overclockTimer = Math.max(this.overclockTimer, this.relicMods.parryTriggersOverclockSec);
                        }
                        parriedAny = true;
                        ev.parryTriggered = { x: orb.x, y: orb.y, z: orb.z };
                        ev.impactPoints.push({ x: orb.x, y: orb.y, z: orb.z, heavy: true, hitBot: true });
                        const before = this.hp;
                        this.hp = Math.min(this.maxHp, this.hp + 18);
                        ev.shieldHealed += Math.round(this.hp - before);
                        this.airSlowEnergy = this.airSlowMax;
                        ev.hitstopSec = Math.max(ev.hitstopSec, 0.065);
                        this._addStyle(60, 'PARRY! +60', ev);
                        this._addWeeklyScore(180);
                        break;
                    }
                }

                if (parriedAny) {
                    // Instant +4.5 m/s forward momentum burst on ULTRAKILL-grade Orb Parry!
                    this.vx += fwdX * 4.5;
                    this.vz += fwdZ * 4.5;
                } else {
                    this.vx += fwdX * (10 + lungeStacks * 4.5);
                    this.vz += fwdZ * (10 + lungeStacks * 4.5);
                }

                const vampSyn = this.hasSynergy('vampiric_brawler');
                const reach = (4.4 + lungeStacks * 1.6) * (vampSyn ? 1.25 : 1.0);
                const titanMelee = this.operatorId === 'titan' ? 1.35 : 1.0;
                const dmg = Math.round((55 + lungeStacks * 35) * (vampSyn ? 1.45 : 1.0) * titanMelee);
                for (let bi = 0; bi < this.bots.length; bi++) {
                    const b = this.bots[bi];
                    if (!b.alive || b.team !== 'red') continue;
                    const toX = b.x - this.px;
                    const toZ = b.z - this.pz;
                    const d = Math.hypot(toX, b.y - this.py, toZ);
                    const horizD = Math.hypot(toX, toZ) || 1;
                    const fwdDot = (toX / horizD) * fwdX + (toZ / horizD) * fwdZ;
                    if (d <= reach && (fwdDot > -0.1 || d < 1.6)) {
                        const bFwdX = Math.sin(b.yaw);
                        const bFwdZ = Math.cos(b.yaw);
                        const backstab = fwdX * bFwdX + fwdZ * bFwdZ > 0.42;
                        const isHomeRun = (b.yankedTimer ?? 0) > 0;
                        let finalDmg = backstab ? Math.round(dmg * 1.8) : dmg;
                        if (isHomeRun) {
                            b.yankedTimer = 0;
                            finalDmg = Math.round(finalDmg * 1.65);
                            const beforeHr = this.hp;
                            this.hp = Math.min(this.maxHp, this.hp + 24);
                            ev.shieldHealed += Math.round(this.hp - beforeHr);
                        }
                        b.hp -= finalDmg;
                        this._breakBotShield(b, ev); // Fist punches straight through Riot Shields!
                        b.flashTimer = AFPS_HIT_FLASH_SEC * 1.4;
                        b.lastHitDirX = fwdX;
                        b.lastHitDirZ = fwdZ;
                        b.vx += fwdX * (isHomeRun ? 23 : 15);
                        b.vy += isHomeRun ? 9.5 : 6.0;
                        b.vz += fwdZ * (isHomeRun ? 23 : 15);
                        const kill = b.hp <= 0;
                        if (kill) {
                            this._grantKillRewards(b, true, true, ev);
                            if (isHomeRun) {
                                this._addStyle(45, 'HOME RUN! +45', ev);
                                ev.hitstopSec = Math.max(ev.hitstopSec, 0.085);
                            } else {
                                ev.hitstopSec = Math.max(ev.hitstopSec, AFPS_HITSTOP_HEAVY_SEC);
                            }
                        } else if (isHomeRun) {
                            this._addStyle(45, 'HOME RUN! +45', ev);
                            ev.hitstopSec = Math.max(ev.hitstopSec, 0.085);
                        } else {
                            this._addStyle(backstab ? 30 : 18, backstab ? 'BACKSTAB +30' : 'GUARD BREAK +18', ev);
                            ev.hitstopSec = Math.max(ev.hitstopSec, AFPS_HITSTOP_LIGHT_SEC);
                        }
                        ev.impactPoints.push({ x: b.x, y: b.y + 1.2, z: b.z, heavy: true, hitBot: true });
                        ev.popups.push({ x: b.x, y: b.y + 2.1, z: b.z, amount: finalDmg, kill, headshot: kill || backstab || isHomeRun, blocked: false });
                    }
                }
                // Punch barrels, gate switches, shield cores & Boss within melee reach!
                this._damageGizmosInRadius(this.px + fwdX * 2.1, this.py + 1.2, this.pz + fwdZ * 2.1, reach * 0.72, dmg, ev, rng);
            }

            // Grappling Hook Attach (with 0.12s buffer) / Enemy Yank / Space Mid-Grapple Slingshot Vault / Tangential Swing!
            let justAttachedGrapple = false;
            if (this.grappleBufferTimer > 0 && !this.grappling && (input.grapplePressed || input.grappleHeld)) {
                if (this.tryAttachGrapple(dirX, dirY, dirZ, ev)) {
                    ev.grappleAttached = true;
                    this.grappleBufferTimer = 0;
                    justAttachedGrapple = true;
                }
            }
            const wasGrappling = this.grappling;
            if (this.grappling && !justAttachedGrapple && this.jumpBufferTimer > 0) {
                // Instant mid-grapple Space Slingshot Vault: detach + apex upward/forward boost + SLINGSHOT +25!
                this.grappling = false;
                this._grappleTimer = 0;
                this._grappleStallTimer = 0;
                this._jumpCuttable = false;
                this.jumpBufferTimer = 0;
                this.grounded = false;
                this._wasHighSpeedAir = true;
                this.vy = Math.max(this.vy + AFPS_GRAPPLE_RELEASE_BOOST * 1.35, 11.4);
                this.vx += fwdX * 4.8;
                this.vz += fwdZ * 4.8;
                const vSpd = Math.hypot(this.vx, this.vy, this.vz);
                if (vSpd > 27.5) {
                    this.vx = (this.vx / vSpd) * 27.5;
                    this.vy = (this.vy / vSpd) * 27.5;
                    this.vz = (this.vz / vSpd) * 27.5;
                }
                this.slingshotTimer = 2.4;
                ev.grappleVaulted = true;
                this._addStyle(25, 'SLINGSHOT +25', ev);
            } else if (!input.grappleHeld && this.grappling) {
                this.grappling = false;
                this._grappleTimer = 0;
                this._grappleStallTimer = 0;
                this._jumpCuttable = false;
                if (!this.grounded && Math.hypot(this.vx, this.vy, this.vz) > 8.5) {
                    this.vy = Math.max(this.vy + AFPS_GRAPPLE_RELEASE_BOOST, AFPS_GRAPPLE_RELEASE_BOOST * 1.45);
                    this.vx += fwdX * 3.4;
                    this.vz += fwdZ * 3.4;
                    this.slingshotTimer = 2.2;
                    ev.grappleVaulted = true;
                }
            }

            if (this.grappling) {
                const gx = this.grappleX - this.px;
                const gy = this.grappleY - (this.py + AFPS_EYE_HEIGHT);
                const gz = this.grappleZ - this.pz;
                const gd = Math.hypot(gx, gy, gz) || 1;
                if (gd < 2.4) {
                    this.grappling = false;
                    this._grappleTimer = 0;
                    this._grappleStallTimer = 0;
                    this._jumpCuttable = false;
                    if (!this.grounded && wasGrappling) {
                        this.vy = Math.max(this.vy, AFPS_GRAPPLE_RELEASE_BOOST * 1.65);
                        this.slingshotTimer = 1.5;
                        ev.grappleVaulted = true;
                    }
                } else {
                    const ax = gx / gd;
                    const ay = gy / gd;
                    const az = gz / gd;
                    const pull = 36 * dt;
                    this.vx += ax * pull;
                    this.vy += ay * pull + 15 * dt;
                    this.vz += az * pull;
                    // Titanfall-style tangential swing acceleration when looking 30deg-75deg off-anchor!
                    const dotLook = Math.max(-1, Math.min(1, dirX * ax + dirY * ay + dirZ * az));
                    const lookAngle = Math.acos(dotLook);
                    if (lookAngle >= 0.52 && lookAngle <= 1.32) {
                        let tx = dirX - ax * dotLook;
                        let ty = dirY - ay * dotLook;
                        let tz = dirZ - az * dotLook;
                        const tl = Math.hypot(tx, ty, tz);
                        if (tl > 0.01) {
                            tx /= tl;
                            ty /= tl;
                            tz /= tl;
                            const swingWeight = 0.55 + 0.45 * Math.sin(((lookAngle - 0.52) / 0.80) * Math.PI);
                            const tangAccel = (26 + 10 * swingWeight) * dt;
                            this.vx += tx * tangAccel;
                            this.vy += Math.max(-0.15, ty) * tangAccel * 0.55;
                            this.vz += tz * tangAccel;
                        }
                    }
                    // Titanfall-style A/D lateral air-steering during grapple swing to curve around pillars!
                    if (Math.abs(input.right) > 0.01) {
                        const steerAccel = 22 * dt;
                        this.vx += rightX * input.right * steerAccel;
                        this.vz += rightZ * input.right * steerAccel;
                    }
                    const spd = Math.hypot(this.vx, this.vy, this.vz);
                    if (spd > 27.5) {
                        this.vx = (this.vx / spd) * 27.5;
                        this.vy = (this.vy / spd) * 27.5;
                        this.vz = (this.vz / spd) * 27.5;
                    }
                    this.grounded = false;
                    this._jumpCuttable = false;
                    this._wasHighSpeedAir = true;
                }
            } else {
                // Momentum Crouch-Slide [C / Ctrl] on ground OR Meteor Dive-Slam [C / Ctrl] while airborne (with 0.14s buffer)!
                const wantsSlideTap = input.slidePressed || this.slideBufferTimer > 0;
                if (wantsSlideTap && !this.grounded && this.py >= 2.2 && !this.diveSlamming) {
                    this.slideBufferTimer = 0;
                    this.diveSlamming = true;
                    this.wallRunSide = 0;
                    this.vy = -25.5;
                    this._wasHighSpeedAir = true;
                } else if ((wantsSlideTap || input.slideHeld) && this.grounded && this.slideCooldown <= 0 && this.slideTimer <= 0) {
                    this.slideBufferTimer = 0;
                    const sDirX = input.forward !== 0 || input.right !== 0 ? fwdX * input.forward + rightX * input.right : fwdX;
                    const sDirZ = input.forward !== 0 || input.right !== 0 ? fwdZ * input.forward + rightZ * input.right : fwdZ;
                    const sLen = Math.hypot(sDirX, sDirZ) || 1;
                    const slideSpd = Math.min(27.5, Math.max(16.8, Math.hypot(this.vx, this.vz) * 1.04));
                    this.vx = (sDirX / sLen) * slideSpd;
                    this.vz = (sDirZ / sLen) * slideSpd;
                    this.slideTimer = 0.44;
                    this.slideCooldown = 0.95;
                    ev.slideTriggered = true;
                }

                // Kinetic Titanfall-style Wall-Run detection with 0.14s coyote & chain speed bonus (+1.2 m/s per chain, capped)!
                this.wallRunSide = 0;
                if (!this.grounded && input.forward > 0.2 && this.py >= 0.45) {
                    const probe = (sx: number, sy: number, sz: number): boolean =>
                        Math.abs(sx) >= 13.75 || Math.abs(sz) >= 21.75 || this._pointInBlock(sx, sy, sz);
                    const hasRight = probe(this.px + rightX * 1.15, this.py + 1.0, this.pz + rightZ * 1.15);
                    const hasLeft = probe(this.px - rightX * 1.15, this.py + 1.0, this.pz - rightZ * 1.15);
                    if (hasRight) this.wallRunSide = 1;
                    else if (hasLeft) this.wallRunSide = -1;
                }
                if (this.wallRunSide !== 0) {
                    this.diveSlamming = false;
                    this.wallRunTimer += rawDt;
                    this.wallRunCoyoteTimer = 0.14;
                    this.lastWallRunSide = this.wallRunSide;
                    this._wasHighSpeedAir = true;
                    const chainBonus = Math.min(4, this.wallRunChainCount) * 1.2;
                    const wrSpd = Math.max(Math.hypot(this.vx, this.vz), 13.6 + chainBonus);
                    this.vx += (fwdX * wrSpd - this.vx) * Math.min(1, dt * 10);
                    this.vz += (fwdZ * wrSpd - this.vz) * Math.min(1, dt * 10);
                } else {
                    this.wallRunTimer = 0;
                    if (this.wallRunCoyoteTimer > 0) this.wallRunCoyoteTimer = Math.max(0, this.wallRunCoyoteTimer - rawDt);
                    if (this.slideTimer > 0) {
                        this.vx *= Math.pow(0.45, dt);
                        this.vz *= Math.pow(0.45, dt);
                    } else {
                        let mx = fwdX * input.forward + rightX * input.right;
                        let mz = fwdZ * input.forward + rightZ * input.right;
                        const ml = Math.hypot(mx, mz);
                        if (ml > 0.001) {
                            mx /= ml;
                            mz /= ml;
                        }
                        const customSpd = this.customConfig ? CUSTOM_SPD_MULTS[this.customConfig.speedTier] ?? 1.0 : 1.0;
                        const targetSpd =
                            (input.adsHeld ? 8.4 : 11.4) *
                            wSpec.moveSpeedMult *
                            this.getOperatorSpec().moveSpeedMult *
                            (cupMods ? cupMods.moveSpeedMult : 1.0) *
                            customSpd;
                        if (this.grounded) {
                            if (this.jumpBufferTimer > 0 || this.bhopGraceTimer > 0) {
                                // Skip grounded horizontal friction damping during buffered jump or 0.04s bhop grace window so slingshots chain at 100% speed!
                                if (ml > 0.001) {
                                    const curSpeed = this.vx * mx + this.vz * mz;
                                    const addSpeed = targetSpd - curSpeed;
                                    if (addSpeed > 0) {
                                        const accelSpeed = Math.min(addSpeed, 16 * targetSpd * dt);
                                        this.vx += mx * accelSpeed;
                                        this.vz += mz * accelSpeed;
                                    }
                                }
                            } else {
                                const accel = ml > 0.05 ? 16 : 22;
                                this.vx += (mx * targetSpd - this.vx) * Math.min(1, dt * accel);
                                this.vz += (mz * targetSpd - this.vz) * Math.min(1, dt * accel);
                            }
                        } else if (ml > 0.001) {
                            // Source/Quake-style AirAccelerate: preserves 100% of slingshot/slide/wall-kick/rocket carry while enabling silky air-strafing!
                            const airWishCap = Math.min(targetSpd, 10.8);
                            const curSpeed = this.vx * mx + this.vz * mz;
                            const addSpeed = airWishCap - curSpeed;
                            if (addSpeed > 0) {
                                const accelSpeed = Math.min(addSpeed, 5.2 * airWishCap * dt);
                                this.vx += mx * accelSpeed;
                                this.vz += mz * accelSpeed;
                            }
                        }
                    }
                }
            }

            // Coyote Time + Wall-Kick Launch (with 0.14s wall-run coyote!) + Buffered Jump + Double Jump + Variable Jump Height + 1.45x Fall Gravity
            if (this.grounded) {
                this.coyoteTimer = AFPS_COYOTE_SEC;
                this.airJumpsLeft = this.getModStacks('double_jump') > 0 ? 1 : 0;
                this.wallRunCoyoteTimer = 0;
                this.lastWallRunSide = 0;
                this.wallRunChainCount = 0;
            } else {
                this.coyoteTimer = Math.max(0, this.coyoteTimer - rawDt);
                this.bhopGraceTimer = 0;
            }

            if (this.jumpBufferTimer > 0) {
                const activeWallSide = this.wallRunSide !== 0 ? this.wallRunSide : this.wallRunCoyoteTimer > 0 ? this.lastWallRunSide : 0;
                if (activeWallSide !== 0) {
                    const kickSide = -activeWallSide;
                    this.wallRunChainCount = Math.min(4, this.wallRunChainCount + 1);
                    const chainFwd = this.wallRunChainCount * 1.2;
                    this.vy = 11.8;
                    this._jumpCuttable = false;
                    this.diveSlamming = false;
                    this.vx += rightX * kickSide * 9.5 + fwdX * (3.5 + chainFwd);
                    this.vz += rightZ * kickSide * 9.5 + fwdZ * (3.5 + chainFwd);
                    this.wallRunSide = 0;
                    this.wallRunTimer = 0;
                    this.wallRunCoyoteTimer = 0;
                    this.lastWallRunSide = 0;
                    this.jumpBufferTimer = 0;
                    if (this.operatorId === 'vanguard') {
                        this.grappleCharges = this.grappleMaxCharges;
                        const before = this.hp;
                        this.hp = Math.min(this.maxHp, this.hp + 12);
                        ev.shieldHealed += Math.round(this.hp - before);
                    } else {
                        this.grappleCharges = Math.min(this.grappleMaxCharges, this.grappleCharges + 1);
                    }
                    this.grappleCooldown = 0;
                    ev.wallKickTriggered = true;
                    this._addStyle(20, this.wallRunChainCount >= 2 ? `WALL-CHAIN x${this.wallRunChainCount} +20` : 'WALL-KICK +20', ev);
                } else if (this.coyoteTimer > 0) {
                    if (this.slideTimer > 0) {
                        // Slide-jump carries full slide velocity + subtle forward apex carry!
                        this.vx += fwdX * 1.4;
                        this.vz += fwdZ * 1.4;
                        this._wasHighSpeedAir = true;
                    }
                    this.vy = 11.6;
                    this._jumpCuttable = true;
                    this.diveSlamming = false;
                    this.grounded = false;
                    this.slideTimer = 0;
                    this.coyoteTimer = 0;
                    this.bhopGraceTimer = 0;
                    this.jumpBufferTimer = 0;
                } else if (this.airJumpsLeft > 0) {
                    this.vy = 11.0;
                    this._jumpCuttable = true;
                    this.diveSlamming = false;
                    this.airJumpsLeft--;
                    this.jumpBufferTimer = 0;
                    if (this.hasSynergy('fortress_core')) {
                        const before = this.hp;
                        this.hp = Math.min(this.maxHp, this.hp + 10);
                        ev.shieldHealed += Math.round(this.hp - before);
                        for (let bi = 0; bi < this.bots.length; bi++) {
                            const b = this.bots[bi];
                            if (!b.alive || b.team !== 'red') continue;
                            const d = Math.hypot(b.x - this.px, b.z - this.pz);
                            if (d <= 5.5 && d > 0.01) {
                                b.vx += ((b.x - this.px) / d) * 12;
                                b.vz += ((b.z - this.pz) / d) * 12;
                            }
                        }
                    }
                }
            }
            if (this.vy <= 0) {
                this._jumpCuttable = false;
            }
            if (this._jumpCuttable && input.jumpHeld === false && this.vy > 3.5 && !this.grappling) {
                this.vy *= 0.62;
            }

            const prevGrounded = this.grounded;
            const beforePx = this.px;
            const beforePy = this.py;
            const beforePz = this.pz;
            const cupGrav = cupMods ? cupMods.gravityMult : 1.0;
            const gravScale =
                (this.activeMutator === 'low_gravity' ? 0.62 : 1.0) *
                cupGrav *
                (this.grappling ? 0.35 : this.wallRunSide !== 0 ? 0.15 : 1.0);
            const grav = (!this.grappling && this.vy < 0 ? AFPS_GRAVITY * AFPS_FALL_GRAVITY_MULT : AFPS_GRAVITY) * gravScale;
            this.vy -= grav * dt;
            if (this.wallRunSide !== 0 && this.vy < -1.6) this.vy = -1.6;
            const preLandVy = this.vy;
            this.px += this.vx * dt;
            this.py += this.vy * dt;
            this.pz += this.vz * dt;

            // Stage 13: Hidden 3D Intel Tape pickup proximity check!
            if (this.intelTape && !this.intelTape.collected) {
                const idx = this.intelTape.x - this.px;
                const idy = this.intelTape.y - (this.py + 1.1);
                const idz = this.intelTape.z - this.pz;
                if (idx * idx + idy * idy + idz * idz <= 3.2 * 3.2) {
                    this.intelTape.collected = true;
                    ev.intelCollectedId = this.intelTape.id;
                    this._addStyle(35, `INTEL ${this.intelTape.code} +35`, ev);
                }
            }

            const rampY = getArenaRampHeight(this.px, this.pz, this.activeRamps);
            const baseFloor = rampY >= 0 && this.py <= rampY + 0.55 && this.vy <= 1.2 ? rampY : 0;
            if (this.py <= baseFloor) {
                this.py = baseFloor;
                if (this.vy < 0) this.vy = 0;
                this.grounded = true;
            } else {
                this.grounded = false;
            }
            this._resolveEntityBlocks(this, 0.65);

            // Grapple Anti-Softlock: auto-release after 2.8s max or stalled (< 1.2 m/s actual progress) for 0.45s!
            if (this.grappling) {
                this._grappleTimer += dt;
                const actualSpd = dt > 0.0001 ? Math.hypot(this.px - beforePx, this.py - beforePy, this.pz - beforePz) / dt : 0;
                if (this._grappleTimer > 0.12 && actualSpd < 1.2) {
                    this._grappleStallTimer += dt;
                } else {
                    this._grappleStallTimer = Math.max(0, this._grappleStallTimer - dt * 2);
                }
                if (this._grappleTimer >= 2.8 || this._grappleStallTimer >= 0.45) {
                    this.grappling = false;
                    this._grappleTimer = 0;
                    this._grappleStallTimer = 0;
                    this._jumpCuttable = false;
                    if (!this.grounded && Math.hypot(this.vx, this.vy, this.vz) > 6.5) {
                        this.vy = Math.max(this.vy, AFPS_GRAPPLE_RELEASE_BOOST);
                        ev.grappleVaulted = true;
                    }
                }
            }
            if (!prevGrounded && this.grounded) {
                this._jumpCuttable = false;
                this.bhopGraceTimer = 0.04;
                if (preLandVy < -4.5) {
                    ev.landImpactSpeed = Math.abs(preLandVy);
                }
            }

            // Meteor Dive-Slam Touchdown Shockwave ([C] while airborne! Titan Operator amplifies radius & damage!)
            if (!prevGrounded && this.grounded && this.diveSlamming) {
                this.diveSlamming = false;
                ev.diveSlamImpact = { x: this.px, y: this.py + 0.25, z: this.pz };
                ev.slamTriggered = true;
                ev.impactPoints.push({ x: this.px, y: this.py + 0.3, z: this.pz, heavy: true, hitBot: true });
                const slamR = this.operatorId === 'titan' ? 7.8 : 5.6;
                const slamDmg = this.operatorId === 'titan' ? 95 : 65;
                let slamHits = 0;
                for (let bi = 0; bi < this.bots.length; bi++) {
                    const b = this.bots[bi];
                    if (!b.alive || b.team !== 'red') continue;
                    const d = Math.hypot(b.x - this.px, b.z - this.pz);
                    if (d <= slamR) {
                        slamHits++;
                        const dmg = slamDmg;
                        b.hp -= dmg;
                        this._breakBotShield(b, ev);
                        b.vy = Math.max(b.vy, 11.2);
                        b.grounded = false;
                        b.flashTimer = AFPS_HIT_FLASH_SEC * 1.5;
                        const kill = b.hp <= 0;
                        if (kill) this._grantKillRewards(b, true, false, ev);
                        ev.popups.push({ x: b.x, y: b.y + 2.2, z: b.z, amount: dmg, kill, headshot: true, blocked: false });
                    }
                }
                this._damageGizmosInRadius(this.px, this.py + 0.4, this.pz, slamR, 65, ev, rng);
                this._addStyle(slamHits > 0 ? 50 : 20, slamHits > 0 ? 'METEOR SLAM +50' : 'DIVE SLAM +20', ev);
                if (slamHits > 0) ev.hitstopSec = Math.max(ev.hitstopSec, AFPS_HITSTOP_HEAVY_SEC * 0.85);
            }

            // Grapple Slam Shockwave on landing after grapple flight (+ thunder_slam EMP Synergy!)
            if (!prevGrounded && this.grounded && this._wasHighSpeedAir) {
                this._wasHighSpeedAir = false;
                const slamStacks = this.getModStacks('grapple_slam');
                if (slamStacks > 0) {
                    const thunderSyn = this.hasSynergy('thunder_slam');
                    ev.slamTriggered = true;
                    ev.impactPoints.push({ x: this.px, y: this.py + 0.3, z: this.pz, heavy: true });
                    const slamR = (thunderSyn ? 7.0 : 5.5) + slamStacks * 1.2;
                    for (let bi = 0; bi < this.bots.length; bi++) {
                        const b = this.bots[bi];
                        if (!b.alive || b.team !== 'red') continue;
                        const d = Math.hypot(b.x - this.px, b.z - this.pz);
                        if (d <= slamR) {
                            const dmg = 45 * slamStacks * (thunderSyn ? 2 : 1);
                            b.hp -= dmg;
                            this._breakBotShield(b, ev);
                            b.vy += thunderSyn ? 11.5 : 8;
                            b.flashTimer = AFPS_HIT_FLASH_SEC * 1.4;
                            const kill = b.hp <= 0;
                            if (kill) this._grantKillRewards(b, true, false, ev);
                            ev.popups.push({ x: b.x, y: b.y + 2.1, z: b.z, amount: dmg, kill, headshot: thunderSyn, blocked: false });
                        }
                    }
                    if (thunderSyn) this._addStyle(35, 'THUNDER SLAM +35', ev);
                }
            }

            // Hitscan & Physical Plasma Rocket Firing with Weapon-Unique & Dual-Branch Mechanics!
            if (input.fireHeld && this.fireCooldown <= 0 && this.reloadTimer <= 0 && (this.ammo[this.weapon] > 0 || this.overclockTimer > 0)) {
                const branch = this.getWeaponBranch(this.weapon);
                const effFireRate = wSpec.fireRate * (branch.fireRateMult ?? 1.0);
                const effDmgBase = wSpec.damage * (branch.damageMult ?? 1.0);
                const effPellets = branch.pelletsOverride ?? wSpec.pellets;
                const effSpread = branch.spreadOverride ?? wSpec.spread;
                const effPierce = branch.pierceOverride ?? Boolean(wSpec.pierce);
                const spreadMult = input.adsHeld ? 0.45 : 1 + this.recoil * 0.55;
                this.fireCooldown = effFireRate / rateMult;
                if (this.overclockTimer <= 0) this.ammo[this.weapon]--;
                this.recoil = Math.min(1, this.recoil + wSpec.recoil * (input.adsHeld ? 0.65 : 1.0));
                ev.fired = true;
                ev.weaponFired = this.weapon;
                if (this.weapon === 'rifle') this._rifleShotCount++;

                const eyeX = this.px;
                const eyeY = this.py + AFPS_EYE_HEIGHT;
                const eyeZ = this.pz;
                const opSpec = this.getOperatorSpec();
                const isHeavyWep = this.weapon === 'railgun' || this.weapon === 'launcher';
                const cupHeavyBonus = cupMods && isHeavyWep ? cupMods.heavyWeaponBonusMult : 1.0;
                const relicHeavyBonus = isHeavyWep ? this.relicMods.heavyWeaponDmgMult : 1.0;
                const customDmgMult = this.customConfig ? CUSTOM_DMG_MULTS[this.customConfig.playerDmgTier] ?? 1.0 : 1.0;
                const airRelicBonus = !this.grounded || this.wallRunSide !== 0 || this.slideTimer > 0 ? this.relicMods.airCritMult : 1.0;
                const upgDmgMult =
                    (1 + this.upgrades.weaponDmg * 0.08 + this.forgeDamageBonus) *
                    opSpec.techDmgMult *
                    (cupMods ? cupMods.playerDmgMult : 1.0) *
                    cupHeavyBonus *
                    this.relicMods.allDmgMult *
                    relicHeavyBonus *
                    customDmgMult *
                    airRelicBonus;
                const styleDmgMult = 1 + resolveStyleRank(this.stylePoints).dmgBonus;
                const airSlowDmgMult = this.airSlowActive && this.getModStacks('air_bullet_time') > 0 ? 1.25 : 1.0;
                const mutDmgMult =
                    this.activeMutator === 'glass_cannon'
                        ? 1.45
                        : this.activeMutator === 'aerial_protocol'
                          ? !this.grounded || this.grappling
                              ? 1.5
                              : 0.75
                          : 1.0;
                const headMult = (1.5 + this.getModStacks('headhunter') * 0.3) * (cupMods ? cupMods.headshotMult : 1.0);
                const nonHeadMult = cupMods ? cupMods.nonHeadshotMult : 1.0;
                const slideWallAutoCrit = Boolean(cupMods?.alwaysCritOnSlideOrWall && (this.slideTimer > 0 || this.wallRunSide !== 0));
                const expArStacks = this.getModStacks('explosive_ar');
                const shrapnelSyn = this.hasSynergy('shrapnel_storm');

                // Shotgun mid-air downward recoil boost (Branch B Dragon-Slug gives an even stronger kick!)
                if (this.weapon === 'shotgun' && !this.grounded && this.pitch < -0.35) {
                    this.vy = Math.min(15.2, this.vy + (branch.slugBlast ? 6.0 : 4.4));
                    this.vx -= dirX * (branch.slugBlast ? 4.4 : 3.2);
                    this.vz -= dirZ * (branch.slugBlast ? 4.4 : 3.2);
                    this._jumpCuttable = false;
                }

                const railAirMult =
                    this.weapon === 'railgun' && (!this.grounded || this.wallRunSide !== 0 || this.grappling)
                        ? this.operatorId === 'phantom'
                            ? 2.0
                            : 1.6
                        : 1.0;

                if (wSpec.isProjectile) {
                    const dmg = Math.round(effDmgBase * upgDmgMult * styleDmgMult * airSlowDmgMult * mutDmgMult);
                    const startX = eyeX + rightX * (input.adsHeld ? 0.06 : 0.22) + dirX * 0.65;
                    const startY = eyeY - (input.adsHeld ? 0.08 : 0.14) + dirY * 0.65;
                    const startZ = eyeZ + rightZ * (input.adsHeld ? 0.06 : 0.22) + dirZ * 0.65;
                    if (branch.homingSwarm) {
                        // Branch B Homing Swarm: launches twin diverging smart cryo-missiles!
                        for (const sgn of [-1, 1]) {
                            const spd = 27;
                            this.rockets.push({
                                id: this._nextId++,
                                x: startX + rightX * sgn * 0.25,
                                y: startY + 0.08,
                                z: startZ + rightZ * sgn * 0.25,
                                vx: (dirX + rightX * sgn * 0.16) * spd,
                                vy: (dirY + 0.08) * spd,
                                vz: (dirZ + rightZ * sgn * 0.16) * spd,
                                life: 2.6,
                                damage: dmg,
                                active: true,
                                homing: true,
                            });
                        }
                    } else {
                        const rocketSpd = branch.nukeBlast ? 26 : 32;
                        this.rockets.push({
                            id: this._nextId++,
                            x: startX,
                            y: startY,
                            z: startZ,
                            vx: dirX * rocketSpd,
                            vy: dirY * rocketSpd + (branch.nukeBlast ? 2.4 : 1.4),
                            vz: dirZ * rocketSpd,
                            life: 2.4,
                            damage: dmg,
                            active: true,
                            homing: false,
                            nuke: Boolean(branch.nukeBlast),
                        });
                    }
                } else {
                    const gizmoShotDmg = Math.round(effDmgBase * upgDmgMult * styleDmgMult * airSlowDmgMult * mutDmgMult * railAirMult);
                    const pelletPopupsByBot = effPellets > 1 ? new Map<number, FpsHitPopup>() : null;
                    for (let p = 0; p < effPellets; p++) {
                        const spYaw = this.yaw + (rng() - 0.5) * effSpread * 2 * spreadMult;
                        const spPitch = this.pitch + (rng() - 0.5) * effSpread * 2 * spreadMult;
                        const rx = Math.sin(spYaw) * Math.cos(spPitch);
                        const ry = Math.sin(spPitch);
                        const rz = Math.cos(spYaw) * Math.cos(spPitch);

                        const hitsResult = effPierce
                            ? this._raycastHitMulti(eyeX, eyeY, eyeZ, rx, ry, rz, 'red')
                            : (() => {
                                  const h = this._raycastHit(eyeX, eyeY, eyeZ, rx, ry, rz, 'red');
                                  return {
                                      hits: h.bot ? [{ bot: h.bot, headshot: h.headshot, x: h.endX, y: h.endY, z: h.endZ, dist: h.endDist }] : [],
                                      endX: h.endX,
                                      endY: h.endY,
                                      endZ: h.endZ,
                                      endDist: h.endDist,
                                  };
                              })();

                        // CORE-EJECT NUKE: Sniper / Railgun / Shotgun hitscan shots intercepting your airborne grenade mid-air!
                        if (
                            this.grenades.length > 0 &&
                            (this.weapon === 'sniper' || this.weapon === 'railgun' || this.weapon === 'shotgun')
                        ) {
                            let nukedGrIdx = -1;
                            let nukedDist = hitsResult.endDist;
                            for (let gi = 0; gi < this.grenades.length; gi++) {
                                const gr = this.grenades[gi];
                                if (!gr.active || gr.y < 0.32) continue;
                                const gx = gr.x - eyeX;
                                const gy = gr.y - eyeY;
                                const gz = gr.z - eyeZ;
                                const proj = gx * rx + gy * ry + gz * rz;
                                if (proj > 0.25 && proj <= nukedDist) {
                                    const cx = gx - rx * proj;
                                    const cy = gy - ry * proj;
                                    const cz = gz - rz * proj;
                                    if (cx * cx + cy * cy + cz * cz <= 0.98 * 0.98) {
                                        nukedGrIdx = gi;
                                        nukedDist = proj;
                                    }
                                }
                            }
                            if (nukedGrIdx >= 0) {
                                const gr = this.grenades[nukedGrIdx];
                                this.grenades.splice(nukedGrIdx, 1);
                                this._detonateCoreNuke(gr, ev, rng);
                                this.tracers.push({
                                    id: this._nextId++,
                                    x1: eyeX + rightX * (input.adsHeld ? 0.06 : 0.22) + dirX * 1.15,
                                    y1: eyeY - (input.adsHeld ? 0.08 : 0.14) + dirY * 1.15,
                                    z1: eyeZ + rightZ * (input.adsHeld ? 0.06 : 0.22) + dirZ * 1.15,
                                    x2: gr.x,
                                    y2: gr.y,
                                    z2: gr.z,
                                    color: '#FDE047',
                                    life: 0.34,
                                    maxLife: 0.34,
                                    isWhiteBeam: false,
                                    isArc: true,
                                });
                                continue;
                            }
                        }

                        // Unified closest-hit check: always test gizmos (Boss, Cores, Barrels, Switches, Terminals, Anvil)
                        // so a bot standing behind them never blocks shots aimed at a closer gizmo/boss!
                        const gizCandidate = this._raycastGizmo(eyeX, eyeY, eyeZ, rx, ry, rz, hitsResult.endDist);
                        const gizCloserThanFirstBot =
                            gizCandidate !== null &&
                            (hitsResult.hits.length === 0 || gizCandidate.dist <= hitsResult.hits[0].dist);
                        let gizApplied = false;
                        let tracerEndX = hitsResult.endX;
                        let tracerEndY = hitsResult.endY;
                        let tracerEndZ = hitsResult.endZ;

                        if (gizCandidate && (!effPierce ? gizCloserThanFirstBot : true)) {
                            this._applyGizmoRayHit(gizCandidate, gizmoShotDmg, ev, rng);
                            gizApplied = true;
                            if (!effPierce) {
                                hitsResult.hits.length = 0;
                                tracerEndX = gizCandidate.x;
                                tracerEndY = gizCandidate.y;
                                tracerEndZ = gizCandidate.z;
                            }
                        }

                        const tracerCol =
                            branch.slot !== 'A'
                                ? branch.accentColor
                                : this.weapon === 'railgun'
                                  ? '#22D3EE'
                                  : this.weapon === 'sniper'
                                    ? '#38BDF8'
                                    : this.weapon === 'smg'
                                      ? '#C084FC'
                                      : this.weapon === 'shotgun'
                                        ? '#FDBA74'
                                        : '#FFFFFF';
                        this.tracers.push({
                            id: this._nextId++,
                            x1: eyeX + rightX * (input.adsHeld ? 0.06 : 0.22) + dirX * 1.15,
                            y1: eyeY - (input.adsHeld ? 0.08 : 0.14) + dirY * 1.15,
                            z1: eyeZ + rightZ * (input.adsHeld ? 0.06 : 0.22) + dirZ * 1.15,
                            x2: tracerEndX,
                            y2: tracerEndY,
                            z2: tracerEndZ,
                            color: tracerCol,
                            life: this.weapon === 'railgun' ? 0.34 : this.weapon === 'sniper' ? 0.28 : branch.slot === 'B' ? 0.16 : 0.11,
                            maxLife: this.weapon === 'railgun' ? 0.34 : this.weapon === 'sniper' ? 0.28 : branch.slot === 'B' ? 0.16 : 0.11,
                            isWhiteBeam: branch.slot === 'A' && this.weapon !== 'railgun' && this.weapon !== 'sniper' && this.weapon !== 'smg',
                            isArc: this.weapon === 'railgun',
                        });

                        // Sniper Branch B / Railgun Branch C (Vortex): spawn 3D Gravity Vortex Singularity at closest impact point!
                        if (branch.vortexOnHit && p === 0) {
                            const vx = gizCloserThanFirstBot && gizCandidate ? gizCandidate.x : hitsResult.hits.length > 0 ? hitsResult.hits[0].x : tracerEndX;
                            const vy = Math.max(
                                1.2,
                                gizCloserThanFirstBot && gizCandidate ? gizCandidate.y : hitsResult.hits.length > 0 ? hitsResult.hits[0].y : tracerEndY
                            );
                            const vz = gizCloserThanFirstBot && gizCandidate ? gizCandidate.z : hitsResult.hits.length > 0 ? hitsResult.hits[0].z : tracerEndZ;
                            if (this.vortexes.length >= 2) this.vortexes.shift();
                            this.vortexes.push({
                                id: this._nextId++,
                                x: vx,
                                y: vy,
                                z: vz,
                                life: 2.6,
                                maxLife: 2.6,
                                radius: 6.8 * (cupMods ? cupMods.vortexRadiusMult : 1.0) * this.relicMods.vortexRadiusMult,
                                tickTimer: 0.25,
                            });
                            ev.vortexSpawned = { x: vx, y: vy, z: vz };
                            this._addStyle(25, 'GRAVITY VORTEX +25', ev);
                        }

                        if (hitsResult.hits.length === 0) {
                            // SMG Branch B (Ricochet Storm): rebounds wall/floor hits directly onto nearest red bot within 9.5m!
                            if (!gizApplied && branch.ricochet) {
                                let bestD = 9.5;
                                let rBot: ArenaBot | null = null;
                                for (let bi = 0; bi < this.bots.length; bi++) {
                                    const ob = this.bots[bi];
                                    if (!ob.alive || ob.team !== 'red') continue;
                                    const d = Math.hypot(ob.x - tracerEndX, ob.y + 1.1 - tracerEndY, ob.z - tracerEndZ);
                                    if (d < bestD) {
                                        bestD = d;
                                        rBot = ob;
                                    }
                                }
                                if (rBot) {
                                    const rDmg = Math.round(effDmgBase * upgDmgMult * mutDmgMult * 1.15);
                                    rBot.hp -= rDmg;
                                    rBot.flashTimer = AFPS_HIT_FLASH_SEC;
                                    ev.ricochetHit = true;
                                    this.tracers.push({
                                        id: this._nextId++,
                                        x1: tracerEndX,
                                        y1: tracerEndY,
                                        z1: tracerEndZ,
                                        x2: rBot.x,
                                        y2: rBot.y + 1.25,
                                        z2: rBot.z,
                                        color: '#F472B6',
                                        life: 0.22,
                                        maxLife: 0.22,
                                        isWhiteBeam: false,
                                    });
                                    const rKill = rBot.hp <= 0;
                                    if (rKill) this._grantKillRewards(rBot, false, false, ev);
                                    ev.popups.push({ x: rBot.x, y: rBot.y + 2.1, z: rBot.z, amount: rDmg, kill: rKill, headshot: false, blocked: false });
                                    ev.impactPoints.push({ x: rBot.x, y: rBot.y + 1.25, z: rBot.z, heavy: rKill, hitBot: true });
                                } else {
                                    ev.impactPoints.push({ x: tracerEndX, y: tracerEndY, z: tracerEndZ, heavy: false });
                                }
                            } else if (!gizApplied) {
                                ev.impactPoints.push({ x: tracerEndX, y: tracerEndY, z: tracerEndZ, heavy: false });
                            }
                        } else {
                            let pierceKills = 0;
                            const coreShieldActive = this.objectiveType === 'cores' && this.getRemainingCores() > 0;
                            for (let hi = 0; hi < hitsResult.hits.length; hi++) {
                                const hh = hitsResult.hits[hi];
                                const bot = hh.bot;
                                const shotDist = Math.hypot(bot.x - eyeX, bot.z - eyeZ);
                                const bFwdX = Math.sin(bot.yaw);
                                const bFwdZ = Math.cos(bot.yaw);
                                const facingDot = rx * bFwdX + rz * bFwdZ;
                                const backstab = facingDot > 0.45 && bot.role !== 'target';
                                // Riot Shield deflection (Pierce/Plasma/Slug shatters shields!)
                                let blocked = false;
                                if (bot.role === 'shield' && !bot.shieldBroken && !hh.headshot && !effPierce && !backstab && !branch.plasmaPulse) {
                                    if (this.weapon === 'shotgun' && shotDist < 6.5) {
                                        this._breakBotShield(bot, ev);
                                    } else if (facingDot < -0.35 && this.py < bot.y + 1.8) {
                                        blocked = true;
                                    }
                                } else if (bot.role === 'shield' && !bot.shieldBroken && (effPierce || backstab || branch.plasmaPulse)) {
                                    this._breakBotShield(bot, ev);
                                }

                                const backstabMult = this.operatorId === 'phantom' ? 1.8 : 1.55;
                                const effectiveHeadshot = hh.headshot || slideWallAutoCrit;
                                const slingshotDmgMult = this.slingshotTimer > 0 ? 1.22 : 1.0;
                                const isAirJuggle = !bot.grounded && bot.y > 0.65 && bot.role !== 'target';
                                const airJuggleMult = isAirJuggle ? 1.30 : 1.0;
                                const rawDmg =
                                    effDmgBase *
                                    upgDmgMult *
                                    styleDmgMult *
                                    airSlowDmgMult *
                                    mutDmgMult *
                                    railAirMult *
                                    slingshotDmgMult *
                                    airJuggleMult *
                                    (effectiveHeadshot ? headMult : backstab ? backstabMult : nonHeadMult) *
                                    (coreShieldActive ? 0.65 : 1.0);
                                const dmg = blocked ? Math.max(3, Math.round(rawDmg * 0.2)) : Math.round(rawDmg);
                                if (backstab && !blocked && hi === 0 && p === 0) {
                                    this._addStyle(25, 'BACKSTAB +25', ev);
                                } else if (isAirJuggle && !blocked && hi === 0 && p === 0) {
                                    this._addStyle(15, 'AIR-JUGGLE +15', ev);
                                    if (bot.role !== 'drone') bot.vy = Math.max(bot.vy, 5.2);
                                }
                                bot.hp -= dmg;
                                bot.flashTimer = AFPS_HIT_FLASH_SEC;
                                if (!blocked) {
                                    bot.lastHitDirX = rx;
                                    bot.lastHitDirZ = rz;
                                    const kb = this.weapon === 'sniper' || branch.slugBlast ? 8.5 : this.weapon === 'shotgun' ? 5.2 : 3.0;
                                    bot.vx += rx * kb;
                                    bot.vz += rz * kb;
                                }
                                const kill = bot.hp <= 0;
                                if (kill) {
                                    pierceKills++;
                                    this._grantKillRewards(bot, false, hh.headshot, ev);
                                    ev.hitstopSec = Math.max(
                                        ev.hitstopSec,
                                        this.weapon === 'sniper' || this.weapon === 'railgun' ? AFPS_HITSTOP_HEAVY_SEC : AFPS_HITSTOP_LIGHT_SEC
                                    );
                                } else if (hh.headshot && !blocked) {
                                    ev.hitstopSec = Math.max(ev.hitstopSec, AFPS_HITSTOP_LIGHT_SEC * 0.7);
                                }

                                // Weapon #6 Railgun: Branch A = Chain Lightning OR Branch B = 5.5m Fusion Nova + Air Slow Refill!
                                if (!blocked && wSpec.chainArcs) {
                                    if (branch.novaBlast) {
                                        this.airSlowEnergy = Math.min(this.airSlowMax, this.airSlowEnergy + this.airSlowMax * 0.45);
                                        ev.impactPoints.push({ x: hh.x, y: hh.y, z: hh.z, heavy: true, hitBot: true });
                                        for (let oi = 0; oi < this.bots.length; oi++) {
                                            const ob = this.bots[oi];
                                            if (!ob.alive || ob.team !== 'red' || ob.id === bot.id) continue;
                                            if (Math.hypot(ob.x - hh.x, ob.y + 1.0 - hh.y, ob.z - hh.z) <= 5.5) {
                                                const nDmg = Math.round(52 * upgDmgMult);
                                                ob.hp -= nDmg;
                                                this._breakBotShield(ob, ev);
                                                ob.vy = Math.max(ob.vy, 6.4);
                                                ob.flashTimer = AFPS_HIT_FLASH_SEC * 1.5;
                                                const nKill = ob.hp <= 0;
                                                if (nKill) this._grantKillRewards(ob, false, false, ev);
                                                ev.popups.push({ x: ob.x, y: ob.y + 2.1, z: ob.z, amount: nDmg, kill: nKill, headshot: true, blocked: false });
                                            }
                                        }
                                        this._damageGizmosInRadius(hh.x, hh.y, hh.z, 5.5, 55, ev, rng);
                                        if (hi === 0) this._addStyle(35, 'FUSION NOVA +35', ev);
                                    } else {
                                        let chains = 0;
                                        for (let oi = 0; oi < this.bots.length && chains < 2; oi++) {
                                            const ob = this.bots[oi];
                                            if (!ob.alive || ob.team !== 'red' || ob.id === bot.id) continue;
                                            if (Math.hypot(ob.x - hh.x, ob.y + 1.0 - hh.y, ob.z - hh.z) <= 6.2) {
                                                chains++;
                                                ev.railChainCount++;
                                                const arcDmg = Math.round(42 * upgDmgMult);
                                                ob.hp -= arcDmg;
                                                this._breakBotShield(ob, ev);
                                                ob.flashTimer = AFPS_HIT_FLASH_SEC * 1.4;
                                                this.tracers.push({
                                                    id: this._nextId++,
                                                    x1: hh.x,
                                                    y1: hh.y,
                                                    z1: hh.z,
                                                    x2: ob.x,
                                                    y2: ob.y + 1.35,
                                                    z2: ob.z,
                                                    color: '#67E8F9',
                                                    life: 0.28,
                                                    maxLife: 0.28,
                                                    isWhiteBeam: false,
                                                    isArc: true,
                                                });
                                                const arcKill = ob.hp <= 0;
                                                if (arcKill) this._grantKillRewards(ob, false, false, ev);
                                                ev.popups.push({ x: ob.x, y: ob.y + 2.1, z: ob.z, amount: arcDmg, kill: arcKill, headshot: false, blocked: false });
                                            }
                                        }
                                        if (chains > 0) this._addStyle(30, 'ARC CHAIN +30', ev);
                                    }
                                }

                                // SMG Branch C (Siphon Nano): every 3 hits siphons +2 Shield HP!
                                if (!blocked && branch.siphonOnHit) {
                                    this._smgHitCount++;
                                    if (this._smgHitCount % 3 === 0) {
                                        const before = this.hp;
                                        this.hp = Math.min(this.maxHp, this.hp + 2);
                                        ev.shieldHealed += Math.round(this.hp - before);
                                    }
                                }

                                // Shotgun Branch C (EMP Scatter): shatters shields & arcs cyan lightning to adjacent foe!
                                if (!blocked && branch.empArc && p === 0) {
                                    this._breakBotShield(bot, ev);
                                    for (let oi = 0; oi < this.bots.length; oi++) {
                                        const ob = this.bots[oi];
                                        if (!ob.alive || ob.team !== 'red' || ob.id === bot.id) continue;
                                        if (Math.hypot(ob.x - hh.x, ob.z - hh.z) <= 5.2) {
                                            const eDmg = Math.round(26 * upgDmgMult);
                                            ob.hp -= eDmg;
                                            this._breakBotShield(ob, ev);
                                            ob.flashTimer = AFPS_HIT_FLASH_SEC * 1.4;
                                            this.tracers.push({
                                                id: this._nextId++,
                                                x1: hh.x,
                                                y1: hh.y,
                                                z1: hh.z,
                                                x2: ob.x,
                                                y2: ob.y + 1.25,
                                                z2: ob.z,
                                                color: '#22D3EE',
                                                life: 0.24,
                                                maxLife: 0.24,
                                                isWhiteBeam: false,
                                                isArc: true,
                                            });
                                            const ek = ob.hp <= 0;
                                            if (ek) this._grantKillRewards(ob, false, false, ev);
                                            ev.popups.push({ x: ob.x, y: ob.y + 2.0, z: ob.z, amount: eDmg, kill: ek, headshot: false, blocked: false });
                                            break;
                                        }
                                    }
                                }

                                // Rifle Branch B (Plasma Pulse every 4th shot) & Shotgun Branch B (Dragon-Slug 3.6m blast)!
                                const triggerPlasmaBurst = !blocked && branch.plasmaPulse && this._rifleShotCount % 4 === 0;
                                const triggerSlugBurst = !blocked && branch.slugBlast && hi === 0;
                                if (triggerPlasmaBurst || triggerSlugBurst) {
                                    const bRad = triggerSlugBurst ? 3.6 : 3.4;
                                    const bDmg = triggerSlugBurst ? Math.round(34 * upgDmgMult) : Math.round(22 * upgDmgMult);
                                    for (let oi = 0; oi < this.bots.length; oi++) {
                                        const ob = this.bots[oi];
                                        if (!ob.alive || ob.team !== 'red' || ob.id === bot.id) continue;
                                        if (Math.hypot(ob.x - hh.x, ob.z - hh.z) <= bRad) {
                                            ob.hp -= bDmg;
                                            this._breakBotShield(ob, ev);
                                            ob.flashTimer = AFPS_HIT_FLASH_SEC * 1.3;
                                            const bKill = ob.hp <= 0;
                                            if (bKill) this._grantKillRewards(ob, false, false, ev);
                                            ev.popups.push({ x: ob.x, y: ob.y + 2.0, z: ob.z, amount: bDmg, kill: bKill, headshot: false, blocked: false });
                                        }
                                    }
                                }

                                // Explosive AR AoE Mod (+ shrapnel_storm Headshot 3.8m Shrapnel Blast Synergy!)
                                const triggerShrapnel = !blocked && shrapnelSyn && hh.headshot;
                                if ((!blocked && (this.weapon === 'rifle' || this.weapon === 'smg') && expArStacks > 0) || triggerShrapnel) {
                                    const aoeR = triggerShrapnel ? 3.8 : 2.8;
                                    const aoeDmg = triggerShrapnel ? 28 + 12 * expArStacks : 12 * expArStacks;
                                    for (let oi = 0; oi < this.bots.length; oi++) {
                                        const ob = this.bots[oi];
                                        if (!ob.alive || ob.team !== 'red' || ob.id === bot.id) continue;
                                        if (Math.hypot(ob.x - hh.x, ob.z - hh.z) <= aoeR) {
                                            ob.hp -= aoeDmg;
                                            ob.flashTimer = AFPS_HIT_FLASH_SEC;
                                            if (ob.hp <= 0) this._grantKillRewards(ob, false, false, ev);
                                        }
                                    }
                                }

                                ev.impactPoints.push({
                                    x: hh.x,
                                    y: hh.y,
                                    z: hh.z,
                                    heavy: kill || this.weapon === 'sniper' || expArStacks > 0,
                                    hitBot: true,
                                });
                                if (pelletPopupsByBot) {
                                    const prev = pelletPopupsByBot.get(bot.id);
                                    if (prev) {
                                        prev.amount += dmg;
                                        prev.kill = prev.kill || kill;
                                        prev.headshot = prev.headshot || (hh.headshot && !blocked);
                                        prev.blocked = prev.blocked && blocked;
                                    } else {
                                        const agg: FpsHitPopup = {
                                            x: bot.x,
                                            y: bot.y + 2.1,
                                            z: bot.z,
                                            amount: dmg,
                                            kill,
                                            headshot: hh.headshot && !blocked,
                                            blocked,
                                        };
                                        pelletPopupsByBot.set(bot.id, agg);
                                        ev.popups.push(agg);
                                    }
                                } else {
                                    ev.popups.push({
                                        x: bot.x,
                                        y: bot.y + 2.1,
                                        z: bot.z,
                                        amount: dmg,
                                        kill,
                                        headshot: hh.headshot && !blocked,
                                        blocked,
                                    });
                                }
                            }
                            if (wSpec.pierce && hitsResult.hits.length >= 2) {
                                this._addStyle(45, pierceKills >= 2 ? 'COLLATERAL +45' : 'PIERCE +45', ev);
                            }
                        }
                    }
                }
            }
        }

        // Update AI Bots (Assault, High-Ground Laser Sniper, Shield Guard, Gauntlet Targets, Firing Range Dummies)
        for (let bi = 0; bi < this.bots.length; bi++) {
            const bot = this.bots[bi];
            if (!bot.alive) {
                if (this.mode === 'range') {
                    const home = this._rangeBotHomes.get(bot.id);
                    if (home) {
                        bot.respawnTimer -= rawDt;
                        if (bot.respawnTimer <= 0) {
                            bot.alive = true;
                            bot.hp = home.maxHp;
                            bot.maxHp = home.maxHp;
                            bot.x = home.x;
                            bot.y = home.y;
                            bot.z = home.z;
                            bot.vx = 0;
                            bot.vy = 0;
                            bot.vz = 0;
                            bot.shieldBroken = false;
                            bot.staggerTimer = 0;
                            bot.orbChargeTimer = 0;
                        }
                    }
                    continue;
                }
                if (this.mode === 'tdm') {
                    bot.respawnTimer -= dt;
                    if (bot.respawnTimer <= 0) {
                        bot.alive = true;
                        bot.hp = bot.maxHp;
                        bot.x = (rng() - 0.5) * 11;
                        bot.z = bot.team === 'red' ? -13.5 : 16.5;
                        bot.y = bot.team === 'red' ? 3.05 : 0;
                        bot.vx = 0;
                        bot.vy = 0;
                        bot.vz = 0;
                    }
                }
                continue;
            }
            if (bot.flashTimer > 0) bot.flashTimer = Math.max(0, bot.flashTimer - dt);
            if (bot.shootAnimTimer > 0) bot.shootAnimTimer = Math.max(0, bot.shootAnimTimer - dt);
            if ((bot.yankedTimer ?? 0) > 0) bot.yankedTimer = Math.max(0, (bot.yankedTimer ?? 0) - dt);

            // Firing Range dummies stay peaceful (no enemy fire!), gently strafe if configured, and respawn cleanly!
            if (this.mode === 'range') {
                const home = this._rangeBotHomes.get(bot.id);
                if (home && home.patrolAmp > 0) {
                    bot.strafeTimer += rawDt * 1.45;
                    bot.x = home.x + Math.sin(bot.strafeTimer) * home.patrolAmp;
                    bot.y = home.y;
                    bot.z = home.z;
                }
                bot.yaw = Math.atan2(this.px - bot.x, this.pz - bot.z);
                continue;
            }

            // Gauntlet Speedrun Targets stay perched & don't shoot back!
            if (bot.role === 'target') {
                bot.yaw = Math.atan2(this.px - bot.x, this.pz - bot.z);
                continue;
            }

            // Stasis Hover-Drone slow field (50% bot speed & fire slow inside 5.5m!) + Overclock Mutator (+25%)
            const inStasis =
                this.hoverDrone.active &&
                Math.hypot(bot.x - this.hoverDrone.x, bot.z - this.hoverDrone.z) <= this.hoverDrone.slowRadius;
            const ocMult = this.activeMutator === 'overclock_foes' ? 1.25 : 1.0;
            const botDt = (inStasis ? dt * 0.5 : dt) * ocMult;

            // Guard-break stagger (0.6s after Riot Shield shatters — freezes pursuit & interrupts fire!)
            if (bot.staggerTimer > 0) {
                bot.staggerTimer = Math.max(0, bot.staggerTimer - botDt);
                bot.vx *= Math.pow(0.12, dt);
                bot.vz *= Math.pow(0.12, dt);
                bot.vy -= AFPS_GRAVITY * dt;
                bot.x += bot.vx * dt;
                bot.y += bot.vy * dt;
                bot.z += bot.vz * dt;
                const sRamp = getArenaRampHeight(bot.x, bot.z, this.activeRamps);
                const sFloor = sRamp >= 0 && bot.y <= sRamp + 0.5 && bot.vy <= 1 ? sRamp : 0;
                if (bot.y <= sFloor) {
                    bot.y = sFloor;
                    if (bot.vy < 0) bot.vy = 0;
                    bot.grounded = true;
                } else {
                    bot.grounded = false;
                }
                this._resolveEntityBlocks(bot, 0.65);
                continue;
            }

            bot.strafeTimer -= botDt;
            if (bot.strafeTimer <= 0) {
                bot.strafeDir = -bot.strafeDir;
                bot.strafeTimer = 0.85 + rng() * 1.4;
            }
            if (bot.role === 'assault' || bot.role === 'rusher') {
                bot.jumpTimer -= botDt;
                if (bot.jumpTimer <= 0 && bot.grounded) {
                    bot.vy = bot.role === 'rusher' ? 11.4 : 10.2;
                    bot.grounded = false;
                    bot.jumpTimer = (bot.role === 'rusher' ? 1.2 : 1.6) + rng() * 2.0;
                }
            }

            const tgt = this._pickBotTarget(bot);
            if (tgt) {
                const dx = tgt.x - bot.x;
                const dz = tgt.z - bot.z;
                const dist = Math.hypot(dx, dz) || 1;
                bot.yaw = Math.atan2(dx, dz);
                const nx = dx / dist;
                const nz = dz / dist;
                const tx = -nz * bot.strafeDir;
                const tz = nx * bot.strafeDir;

                // 0.25s Orb-Charge Glint telegraph before firing parryable enemy plasma orb!
                if (bot.orbChargeTimer > 0) {
                    bot.orbChargeTimer -= botDt;
                    if (bot.orbChargeTimer <= 0) {
                        bot.orbChargeTimer = 0;
                        const muzzleY = bot.role === 'drone' ? bot.y + 0.6 : bot.role === 'rusher' ? bot.y + 1.25 : bot.y + 1.4;
                        if (this._hasLineOfSight(bot.x, muzzleY, bot.z, tgt.x, tgt.y + 1.2, tgt.z)) {
                            this._spawnEnemyOrb(bot.x, muzzleY, bot.z, tgt.x, tgt.y + 1.2, tgt.z, bot.orbChargeSpeed, bot.orbChargeDamage);
                        }
                    }
                }

                if (bot.role === 'sniper') {
                    // Snipers hold high ground with gentle strafing & telegraph laser 1.1s before firing (requires clear LOS!)
                    bot.vx += (tx * 2.0 * ocMult - bot.vx) * Math.min(1, botDt * 6);
                    bot.vz += (tz * 2.0 * ocMult - bot.vz) * Math.min(1, botDt * 6);
                    const hasLos = this._hasLineOfSight(bot.x, bot.y + 1.45, bot.z, tgt.x, tgt.y + 1.25, tgt.z);
                    if (bot.telegraphTimer > 0) {
                        if (!hasLos) {
                            bot.telegraphTimer = 0;
                            bot.fireTimer = 0.45;
                        } else {
                            bot.telegraphTimer -= botDt;
                            if (bot.telegraphTimer <= 0) {
                                if (tgt.isPlayer && rng() < 0.65) {
                                    this._spawnEnemyOrb(bot.x, bot.y + 1.45, bot.z, tgt.x, tgt.y + 1.25, tgt.z, 19.5, 22);
                                } else {
                                    this._fireBotShot(bot, tgt, 18, 0.52, '#EF4444', rng, ev);
                                }
                                bot.fireTimer = 1.9 + rng() * 0.8;
                            }
                        }
                    } else {
                        bot.fireTimer -= botDt * this.ddaFactor;
                        if (bot.fireTimer <= 0 && dist < 44 && hasLos) {
                            bot.telegraphTimer = 1.1;
                            if (tgt.isPlayer && ev.telegraphWarn === null) ev.telegraphWarn = 'sniper';
                        }
                    }
                } else if (bot.role === 'drone') {
                    // Floating Jet-Drone: hovers 5.2..7.2m in mid-air, orbits target & fires parryable cyan plasma orbs!
                    const desiredSpd = 6.8 * ocMult * (inStasis ? 0.5 : 1.0);
                    const radial = dist > 14 ? 0.65 : dist < 7 ? -0.5 : 0.08;
                    bot.vx += ((nx * radial + tx * 0.92) * desiredSpd - bot.vx) * Math.min(1, dt * 6);
                    bot.vz += ((nz * radial + tz * 0.92) * desiredSpd - bot.vz) * Math.min(1, dt * 6);
                    const targetHoverY = Math.max(4.6, Math.min(8.2, tgt.y + 3.4 + Math.sin(this.timeLeft * 2.4 + bot.id) * 1.0));
                    bot.vy += ((targetHoverY - bot.y) * 2.8 - bot.vy) * Math.min(1, dt * 6);

                    bot.fireTimer -= botDt * this.ddaFactor;
                    if (bot.fireTimer <= 0 && dist < 38) {
                        bot.fireTimer = 1.35 + rng() * 0.65;
                        const wantsOrb = tgt.isPlayer && rng() < 0.65;
                        if (this._hasLineOfSight(bot.x, bot.y + 0.6, bot.z, tgt.x, tgt.y + 1.2, tgt.z)) {
                            if (wantsOrb) {
                                bot.orbChargeTimer = 0.25;
                                bot.orbChargeSpeed = 18.0;
                                bot.orbChargeDamage = 15;
                            } else {
                                this._fireBotShot(bot, tgt, 11, 0.36, '#38BDF8', rng, ev);
                            }
                        }
                    }
                } else if (bot.role === 'rusher') {
                    // Cyber-Blade Rusher: high-speed relentless pursuit + close-range parryable crimson slash orb!
                    const desiredSpd = 8.4 * ocMult * (inStasis ? 0.5 : 1.0);
                    bot.vx += ((nx * 0.96 + tx * 0.28) * desiredSpd - bot.vx) * Math.min(1, dt * 9);
                    bot.vz += ((nz * 0.96 + tz * 0.28) * desiredSpd - bot.vz) * Math.min(1, dt * 9);
                    bot.fireTimer -= botDt * this.ddaFactor;
                    if (bot.fireTimer <= 0 && dist < 11.0) {
                        bot.fireTimer = 0.95 + rng() * 0.45;
                        if (this._hasLineOfSight(bot.x, bot.y + 1.25, bot.z, tgt.x, tgt.y + 1.15, tgt.z)) {
                            if (tgt.isPlayer) {
                                bot.orbChargeTimer = 0.25;
                                bot.orbChargeSpeed = 17.5;
                                bot.orbChargeDamage = 18;
                            } else {
                                this._fireBotShot(bot, tgt, 14, 0.5, '#F43F5E', rng, ev);
                            }
                        }
                    }
                } else {
                    const desiredSpd = (bot.role === 'shield' ? 4.2 : 6.2) * ocMult * (inStasis ? 0.5 : 1.0);
                    const radial = bot.role === 'shield' ? (dist > 4 ? 0.85 : 0.1) : dist > 12 ? 0.72 : dist < 5.5 ? -0.45 : 0.1;
                    bot.vx += ((nx * radial + tx * (bot.role === 'shield' ? 0.35 : 0.85)) * desiredSpd - bot.vx) * Math.min(1, dt * 7);
                    bot.vz += ((nz * radial + tz * (bot.role === 'shield' ? 0.35 : 0.85)) * desiredSpd - bot.vz) * Math.min(1, dt * 7);

                    bot.fireTimer -= botDt * this.ddaFactor;
                    if (bot.fireTimer <= 0 && dist < 32) {
                        bot.fireTimer = (bot.role === 'shield' ? 1.15 : 0.9) + rng() * 0.7;
                        const wantsOrb = tgt.isPlayer && bot.team === 'red' && rng() < 0.28;
                        if (this._hasLineOfSight(bot.x, bot.y + 1.4, bot.z, tgt.x, tgt.y + 1.2, tgt.z)) {
                            if (wantsOrb) {
                                bot.orbChargeTimer = 0.25;
                                bot.orbChargeSpeed = 16.5;
                                bot.orbChargeDamage = 16;
                            } else {
                                this._fireBotShot(bot, tgt, 10, 0.33, bot.team === 'red' ? '#FFFFFF' : '#93C5FD', rng, ev);
                            }
                        }
                    }
                }
            }

            if (bot.role === 'drone') {
                // Drones fly freely above arena floors without gravity drag!
                bot.x = Math.max(-14.2, Math.min(14.2, bot.x + bot.vx * dt));
                bot.y = Math.max(3.6, Math.min(10.5, bot.y + bot.vy * dt));
                bot.z = Math.max(-21.5, Math.min(21.5, bot.z + bot.vz * dt));
                bot.grounded = false;
            } else {
                bot.vy -= AFPS_GRAVITY * dt;
                bot.x += bot.vx * dt;
                bot.y += bot.vy * dt;
                bot.z += bot.vz * dt;
                const bRamp = getArenaRampHeight(bot.x, bot.z, this.activeRamps);
                const bFloor = bRamp >= 0 && bot.y <= bRamp + 0.5 && bot.vy <= 1 ? bRamp : 0;
                if (bot.y <= bFloor) {
                    bot.y = bFloor;
                    if (bot.vy < 0) bot.vy = 0;
                    bot.grounded = true;
                } else {
                    bot.grounded = false;
                }
                this._resolveEntityBlocks(bot, 0.65);
            }
        }

        // Step Interactive Arena Gizmos, Parkour Rings, Stasis Drone, Parry Orbs, Hack Beacon & Titan Boss!
        this._stepGizmosAndBoss(dt, rawDt, rng, ev);

        // Check Mode-Specific Completion Conditions (Objective-Aware!)
        if (this.mode === 'range') {
            // Auto-respawn Firing Range Boss Dummy & barrels so players can test endlessly!
            if (this.boss && !this.boss.alive) {
                this._rangeBossRespawnTimer -= rawDt;
                if (this._rangeBossRespawnTimer <= 0) {
                    this.boss.alive = true;
                    this.boss.hp = this.boss.maxHp;
                    this.boss.phase = 1;
                    this.boss.shielded = false;
                }
            }
            for (let bi = 0; bi < this.bots.length; bi++) {
                const b = this.bots[bi];
                if (!b.alive && b.respawnTimer <= 0) {
                    b.respawnTimer = 1.1;
                    if (b.maxHp >= 1000 && this._rangeDummyEngaged) {
                        this.dpsMeter.recordDummyClear(this.rangeDummyTimer);
                        this.rangeDummyTimer = 0;
                        this._rangeDummyEngaged = false;
                    }
                }
            }
        } else if (this.mode === 'tdm') {
            if (this.blueScore >= AFPS_TARGET_SCORE || this.redScore >= AFPS_TARGET_SCORE) {
                this._finishMatch();
                ev.matchEnded = true;
            }
        } else if (this.mode === 'roguelite' || this.mode === 'endless' || this.mode === 'weekly_cup' || this.mode === 'custom') {
            let roomDone = false;
            if (this.objectiveType === 'boss') {
                roomDone = Boolean(this.boss && !this.boss.alive);
            } else if (this.objectiveType === 'hack') {
                roomDone = Boolean((this.hackZone && this.hackZone.completed) || this.getRemainingEnemies() === 0);
            } else if (this.objectiveType === 'cores') {
                roomDone = this.getRemainingCores() === 0 && this.getRemainingEnemies() === 0;
            } else {
                roomDone = this.getRemainingEnemies() === 0;
            }
            if (roomDone && !this.stageCleared) {
                this.stageCleared = true;
                ev.stageCleared = true;
                this._addWeeklyScore(650 + this.endlessFloor * 140);
                if (this.mode === 'endless' || this.mode === 'weekly_cup' || this.mode === 'custom' || this.stageIndex + 1 < AFPS_ROGUELITE_STAGES.length) {
                    const picks = this._rollModDraft(rng);
                    if (picks.length > 0) {
                        this.pendingModDraft = picks;
                        ev.modDraftReady = true;
                    }
                } else {
                    this.finished = true;
                    this.winner = 'blue';
                    ev.matchEnded = true;
                }
            }
        } else if (this.mode === 'gauntlet' || this.mode === 'daily_gauntlet') {
            if (this.getRemainingEnemies() === 0 && this.pz <= AFPS_GAUNTLET_FINISH_Z) {
                this.stageCleared = true;
                this.finished = true;
                this.winner = 'blue';
                this.gauntletMedal = getGauntletMedal(this.gauntletElapsedSec);
                ev.stageCleared = true;
                ev.matchEnded = true;
            }
        }

        // Record every non-blocked damage popup into live DPS & build telemetry meter!
        for (let pi = 0; pi < ev.popups.length; pi++) {
            const p = ev.popups[pi];
            if (!p.blocked && p.amount > 0) {
                this.dpsMeter.recordHit(p.amount, { crit: p.headshot, headshot: p.headshot, kill: p.kill });
                if (this.mode === 'range' && !this._rangeDummyEngaged) {
                    this._rangeDummyEngaged = true;
                    this.rangeDummyTimer = 0;
                }
            }
        }

        if (ev.hitstopSec > 0) {
            this.hitstopTimer = Math.max(this.hitstopTimer, ev.hitstopSec);
        }
        return ev;
    }

    /** Fast greybox block + closed laser-gate Line-of-Sight raymarch so bots cannot shoot straight through solid cover! */
    private _hasLineOfSight(x1: number, y1: number, z1: number, x2: number, y2: number, z2: number): boolean {
        const dx = x2 - x1;
        const dy = y2 - y1;
        const dz = z2 - z1;
        const dist = Math.hypot(dx, dy, dz);
        if (dist <= 0.65) return true;
        const steps = Math.min(72, Math.max(4, Math.ceil(dist / 0.45)));
        for (let i = 1; i < steps; i++) {
            const t = i / steps;
            if (this._pointInBlock(x1 + dx * t, y1 + dy * t, z1 + dz * t)) {
                return false;
            }
        }
        return true;
    }

    private _fireBotShot(
        bot: ArenaBot,
        tgt: { x: number; y: number; z: number; isPlayer: boolean; bot?: ArenaBot },
        dmg: number,
        hitChance: number,
        beamColor: string,
        rng: () => number,
        ev: FpsStepEvents
    ): void {
        if (!this._hasLineOfSight(bot.x, bot.y + 1.4, bot.z, tgt.x, tgt.y + 1.15, tgt.z)) {
            return;
        }
        bot.shootAnimTimer = 0.36;
        this.tracers.push({
            id: this._nextId++,
            x1: bot.x,
            y1: bot.y + 1.4,
            z1: bot.z,
            x2: tgt.x + (rng() - 0.5) * 0.7,
            y2: tgt.y + 1.15,
            z2: tgt.z + (rng() - 0.5) * 0.7,
            color: beamColor,
            life: bot.role === 'sniper' ? 0.22 : 0.12,
            maxLife: bot.role === 'sniper' ? 0.22 : 0.12,
            isWhiteBeam: true,
        });
        // Airborne / grappling players enjoy lower enemy hit accuracy (rewards vertical movement!)
        const evasionMult = tgt.isPlayer && (!this.grounded || this.grappling) ? 0.6 : 1.0;
        if (rng() < hitChance * evasionMult) {
            if (tgt.isPlayer && this.alive && this.invulnTimer <= 0) {
                const cupEnemyMult = this.weeklyCup ? this.weeklyCup.modifiers.enemyDmgMult : 1.0;
                const effDmg = Math.round(dmg * (this.activeMutator === 'glass_cannon' ? 1.45 : 1.0) * cupEnemyMult);
                const fromAngle = Math.atan2(bot.x - this.px, bot.z - this.pz);
                this._applyPlayerDamage(effDmg, fromAngle, ev, 28);
            } else if (tgt.bot && tgt.bot.alive) {
                tgt.bot.hp -= 15;
                tgt.bot.flashTimer = AFPS_HIT_FLASH_SEC;
                if (tgt.bot.hp <= 0) {
                    tgt.bot.alive = false;
                    tgt.bot.respawnTimer = 3.0;
                    if (bot.team === 'blue') this.blueScore++;
                    else this.redScore++;
                }
            }
        }
    }

    /** Centralized player damage: non-linear 0.72x low-HP armor (<=22% HP), Last-Stand Guts 1-HP, and 0.24s hurt micro-i-frames! */
    private _applyPlayerDamage(rawDmg: number, fromAngle: number, ev: FpsStepEvents, stylePenalty = 24): boolean {
        if (!this.alive || this.invulnTimer > 0) return false;
        const prevRatio = this.hp / Math.max(1, this.maxHp);
        const effDmg = prevRatio <= 0.22 ? Math.max(1, Math.round(rawDmg * 0.72)) : Math.max(1, Math.round(rawDmg));
        ev.playerHitAngle = fromAngle - this.yaw;
        this.stylePoints = Math.max(0, this.stylePoints - stylePenalty);
        this.styleRank = resolveStyleRank(this.stylePoints).id;
        this.styleHurtFlash = 1.0;
        this._recentHurtRate = Math.min(3.0, this._recentHurtRate + 1.0);
        if (this.hp - effDmg <= 0 && prevRatio > AFPS_GUTS_MIN_HP_RATIO && this.gutsCooldown <= 0) {
            this.hp = 1;
            this.gutsCooldown = AFPS_GUTS_COOLDOWN_SEC;
            this.invulnTimer = Math.max(this.invulnTimer, 0.5);
            ev.gutsTriggered = true;
        } else {
            this.hp = Math.max(0, this.hp - effDmg);
            if (this.hp <= 0) {
                this.alive = false;
                this.diveSlamming = false;
                this.respawnTimer = 2.4;
                this.redScore++;
                ev.playerDied = true;
            } else {
                // 0.24s hurt micro-i-frames so overlapping frame+1 orbs can NEVER instakill or bypass Guts!
                this.invulnTimer = Math.max(this.invulnTimer, 0.24);
            }
        }
        return true;
    }

    /** ULTRAKILL Core-Eject Nuke: mid-air grenade shot by Sniper / Railgun / Shotgun triggers a massive 10.5m nuclear blast! */
    private _detonateCoreNuke(gr: ArenaGrenade, ev: FpsStepEvents, rng: () => number): void {
        gr.active = false;
        const blastR = 10.5;
        const baseDmg = 165;
        ev.grenadeExploded = { x: gr.x, y: gr.y, z: gr.z };
        ev.impactPoints.push({ x: gr.x, y: gr.y + 0.4, z: gr.z, heavy: true, hitBot: true });
        ev.hitstopSec = Math.max(ev.hitstopSec, 0.11);
        for (let bi = 0; bi < this.bots.length; bi++) {
            const b = this.bots[bi];
            if (!b.alive || b.team !== 'red') continue;
            const dist = Math.hypot(b.x - gr.x, b.y + 0.9 - gr.y, b.z - gr.z);
            if (dist <= blastR) {
                const dmg = Math.round(baseDmg * Math.max(0.55, 1 - dist / (blastR + 2.0)));
                b.hp -= dmg;
                this._breakBotShield(b, ev);
                b.flashTimer = AFPS_HIT_FLASH_SEC * 1.8;
                const kLen = Math.hypot(b.x - gr.x, b.z - gr.z) || 1;
                b.lastHitDirX = (b.x - gr.x) / kLen;
                b.lastHitDirZ = (b.z - gr.z) / kLen;
                b.vx += b.lastHitDirX * 17;
                b.vy += 9.5;
                b.vz += b.lastHitDirZ * 17;
                const kill = b.hp <= 0;
                if (kill) this._grantKillRewards(b, false, true, ev);
                ev.popups.push({ x: b.x, y: b.y + 2.3, z: b.z, amount: dmg, kill, headshot: true, blocked: false });
            }
        }
        this._damageGizmosInRadius(gr.x, gr.y, gr.z, blastR, baseDmg, ev, rng);
        this._addStyle(85, 'CORE NUKE! +85', ev);
        this._addWeeklyScore(260);
    }

    private _finishMatch(): void {
        this.finished = true;
        this.grappling = false;
        this.winner = this.blueScore > this.redScore ? 'blue' : this.redScore > this.blueScore ? 'red' : 'draw';
    }

    private _pickBotTarget(bot: ArenaBot): { x: number; y: number; z: number; isPlayer: boolean; bot?: ArenaBot } | null {
        let bestDist = 999;
        let best: { x: number; y: number; z: number; isPlayer: boolean; bot?: ArenaBot } | null = null;
        if (bot.team === 'red' && this.alive) {
            const d = Math.hypot(this.px - bot.x, this.pz - bot.z);
            bestDist = d;
            best = { x: this.px, y: this.py, z: this.pz, isPlayer: true };
        }
        for (let i = 0; i < this.bots.length; i++) {
            const o = this.bots[i];
            if (!o.alive || o.team === bot.team) continue;
            const d = Math.hypot(o.x - bot.x, o.z - bot.z);
            if (d < bestDist) {
                bestDist = d;
                best = { x: o.x, y: o.y, z: o.z, isPlayer: false, bot: o };
            }
        }
        return best;
    }

    private _raycastHit(
        ox: number,
        oy: number,
        oz: number,
        dx: number,
        dy: number,
        dz: number,
        targetTeam: 'red' | 'blue'
    ): { bot: ArenaBot | null; headshot: boolean; endX: number; endY: number; endZ: number; endDist: number } {
        const maxDist = 54;
        const steps = 108;
        for (let i = 1; i <= steps; i++) {
            const dist = (i / steps) * maxDist;
            const x = ox + dx * dist;
            const y = oy + dy * dist;
            const z = oz + dz * dist;
            for (let bi = 0; bi < this.bots.length; bi++) {
                const b = this.bots[bi];
                if (!b.alive || b.team !== targetTeam) continue;
                const hitRad = b.role === 'target' ? 1.12 : 0.96;
                if (Math.hypot(x - b.x, z - b.z) <= hitRad && y >= b.y - 0.1 && y <= b.y + 2.15) {
                    const headshot = b.role === 'drone' ? y >= b.y + 0.65 && y <= b.y + 1.25 : y >= b.y + 1.48;
                    return { bot: b, headshot, endX: x, endY: y, endZ: z, endDist: dist };
                }
            }
            const rampY = getArenaRampHeight(x, z, this.activeRamps);
            if (y <= Math.max(0, rampY) || this._pointInBlock(x, y, z)) {
                return { bot: null, headshot: false, endX: x, endY: y, endZ: z, endDist: dist };
            }
        }
        return { bot: null, headshot: false, endX: ox + dx * maxDist, endY: oy + dy * maxDist, endZ: oz + dz * maxDist, endDist: maxDist };
    }

    /** Multi-target piercing raycast for Rail Sniper [4]: pierces multiple enemies until wall/floor! */
    private _raycastHitMulti(
        ox: number,
        oy: number,
        oz: number,
        dx: number,
        dy: number,
        dz: number,
        targetTeam: 'red' | 'blue'
    ): { hits: Array<{ bot: ArenaBot; headshot: boolean; x: number; y: number; z: number; dist: number }>; endX: number; endY: number; endZ: number; endDist: number } {
        const maxDist = 56;
        const steps = 112;
        const seen = this._raycastSeen;
        seen.clear();
        const hits: Array<{ bot: ArenaBot; headshot: boolean; x: number; y: number; z: number; dist: number }> = [];
        for (let i = 1; i <= steps; i++) {
            const dist = (i / steps) * maxDist;
            const x = ox + dx * dist;
            const y = oy + dy * dist;
            const z = oz + dz * dist;
            for (let bi = 0; bi < this.bots.length; bi++) {
                const b = this.bots[bi];
                if (!b.alive || b.team !== targetTeam || seen.has(b.id)) continue;
                const hitRad = b.role === 'target' ? 1.15 : 0.98;
                if (Math.hypot(x - b.x, z - b.z) <= hitRad && y >= b.y - 0.1 && y <= b.y + 2.18) {
                    seen.add(b.id);
                    const headshot = b.role === 'drone' ? y >= b.y + 0.65 && y <= b.y + 1.25 : y >= b.y + 1.48;
                    hits.push({ bot: b, headshot, x, y, z, dist });
                }
            }
            const rampY = getArenaRampHeight(x, z, this.activeRamps);
            if (y <= Math.max(0, rampY) || this._pointInBlock(x, y, z)) {
                return { hits, endX: x, endY: y, endZ: z, endDist: dist };
            }
        }
        return { hits, endX: ox + dx * maxDist, endY: oy + dy * maxDist, endZ: oz + dz * maxDist, endDist: maxDist };
    }

    private _spawnEnemyOrb(
        x: number,
        y: number,
        z: number,
        tx: number,
        ty: number,
        tz: number,
        speed: number,
        damage: number
    ): void {
        const dx = tx - x;
        const dy = ty - y;
        const dz = tz - z;
        const len = Math.hypot(dx, dy, dz) || 1;
        this.energyOrbs.push({
            id: this._nextId++,
            x,
            y,
            z,
            vx: (dx / len) * speed,
            vy: (dy / len) * speed,
            vz: (dz / len) * speed,
            life: 3.4,
            damage,
            parried: false,
            active: true,
        });
    }

    private _detonateBarrel(br: ArenaBarrel, ev: FpsStepEvents, rng: () => number): void {
        if (!br.alive) return;
        br.alive = false;
        br.hp = 0;
        const bx = br.x;
        const by = br.y + 0.7;
        const bz = br.z;
        const blastR = 5.8;
        ev.barrelExplosions.push({ x: bx, y: by, z: bz });
        ev.impactPoints.push({ x: bx, y: by, z: bz, heavy: true, hitBot: true });
        this._addStyle(35, 'BARREL BOOM +35', ev);
        ev.hitstopSec = Math.max(ev.hitstopSec, AFPS_HITSTOP_LIGHT_SEC);
        for (let bi = 0; bi < this.bots.length; bi++) {
            const b = this.bots[bi];
            if (!b.alive || b.team !== 'red') continue;
            const d = Math.hypot(b.x - bx, b.y + 1.0 - by, b.z - bz);
            if (d <= blastR) {
                const dmg = Math.round(98 * Math.max(0.45, 1 - d / (blastR + 1.2)));
                b.hp -= dmg;
                this._breakBotShield(b, ev);
                b.flashTimer = AFPS_HIT_FLASH_SEC * 1.5;
                const kLen = Math.hypot(b.x - bx, b.z - bz) || 1;
                b.lastHitDirX = (b.x - bx) / kLen;
                b.lastHitDirZ = (b.z - bz) / kLen;
                b.vx += b.lastHitDirX * 14;
                b.vy += 7.2;
                b.vz += b.lastHitDirZ * 14;
                const kill = b.hp <= 0;
                if (kill) this._grantKillRewards(b, false, true, ev);
                ev.popups.push({ x: b.x, y: b.y + 2.2, z: b.z, amount: dmg, kill, headshot: true, blocked: false });
            }
        }
        // Chain explosions & damage to Cores / Boss!
        this._damageGizmosInRadius(bx, by, bz, blastR, 90, ev, rng);
    }

    private _damageShieldCore(cr: ArenaShieldCore, dmg: number, ev: FpsStepEvents): void {
        if (!cr.alive) return;
        cr.hp -= dmg;
        cr.flashTimer = AFPS_HIT_FLASH_SEC * 1.4;
        const kill = cr.hp <= 0;
        ev.impactPoints.push({ x: cr.x, y: cr.y + 1.3, z: cr.z, heavy: kill, hitBot: true });
        ev.popups.push({ x: cr.x, y: cr.y + 2.3, z: cr.z, amount: dmg, kill, headshot: kill, blocked: false });
        if (kill) {
            cr.alive = false;
            ev.coreDestroyed = { x: cr.x, y: cr.y + 1.3, z: cr.z };
            ev.hitstopSec = Math.max(ev.hitstopSec, AFPS_HITSTOP_HEAVY_SEC * 0.8);
            this._addStyle(45, cr.isBossCrystal ? 'AEGIS CRACKED +45' : 'CORE DESTROYED +45', ev);
            // If Boss Aegis shield is active and all boss crystals are shattered -> Stagger Boss!
            if (cr.isBossCrystal && this.boss && this.boss.alive && this.boss.shielded) {
                const anyLeft = this.shieldCores.some((c) => c.alive && c.isBossCrystal);
                if (!anyLeft) {
                    this.boss.shielded = false;
                    this.boss.staggerTimer = 4.2;
                    this._addStyle(75, 'BOSS STAGGER! +75', ev);
                }
            }
        }
    }

    private _damageBoss(dmg: number, isParryOrCrit: boolean, ev: FpsStepEvents, rng: () => number): void {
        const boss = this.boss;
        if (!boss || !boss.alive) return;
        if (boss.shielded) {
            ev.popups.push({ x: boss.x, y: boss.y + 3.8, z: boss.z, amount: 0, kill: false, headshot: false, blocked: true });
            ev.impactPoints.push({ x: boss.x, y: boss.y + 2.1, z: boss.z, heavy: false, hitBot: false });
            return;
        }
        const counterMult = boss.variant === 'mirage' && this.mirageCounterWindow > 0 ? AFPS_MIRAGE_COUNTER_MULT : 1.0;
        const mult = (boss.staggerTimer > 0 ? 1.45 : 1.0) * this.relicMods.bossDmgMult * counterMult;
        const finalDmg = Math.round(dmg * mult);
        if (counterMult > 1.0) {
            this.mirageCounterWindow = 0;
            this._addStyle(25, 'MIRAGE COUNTER +25', ev);
        }
        boss.hp = Math.max(0, boss.hp - finalDmg);
        boss.flashTimer = AFPS_HIT_FLASH_SEC * 1.4;
        ev.impactPoints.push({ x: boss.x, y: boss.y + 2.2, z: boss.z, heavy: isParryOrCrit || boss.hp <= 0, hitBot: true });
        ev.popups.push({
            x: boss.x,
            y: boss.y + 4.1,
            z: boss.z,
            amount: finalDmg,
            kill: boss.hp <= 0,
            headshot: isParryOrCrit || boss.staggerTimer > 0,
            blocked: false,
        });
        if (isParryOrCrit) {
            boss.staggerTimer = Math.max(boss.staggerTimer, 1.8);
        }
        // Trigger Phase 2 Aegis Dome + Upper Shield Crystals at 55% HP (skip in peaceful Firing Range Dummy mode)!
        if (this.mode !== 'range' && boss.phase === 1 && boss.hp > 0 && boss.hp <= boss.maxHp * 0.55) {
            boss.phase = 2;
            boss.shielded = true;
            ev.bossPhaseChanged = true;
            this._addStyle(40, 'PHASE 2 AEGIS', ev);
            for (let i = 0; i < boss.crystalSpawns.length; i++) {
                const sp = boss.crystalSpawns[i];
                this.shieldCores.push({
                    id: `boss_cr_${i}`,
                    x: sp.x,
                    y: sp.y,
                    z: sp.z,
                    hp: 75,
                    maxHp: 75,
                    alive: true,
                    flashTimer: 0,
                    isBossCrystal: true,
                });
            }
            // Summon 1 aerial Jet-Drone + 1 cyber-blade Rusher + fire radial 5-orb parryable Phase-2 burst!
            this.bots.push(this._makeBot('red', 'drone', -6.8, 6.2, -6.5, 65, rng));
            this.bots.push(this._makeBot('red', 'rusher', 6.8, 3.2, -6.5, 78, rng));
            const baseYaw = Math.atan2(this.px - boss.x, this.pz - boss.z);
            for (let oi = -2; oi <= 2; oi++) {
                const ang = baseYaw + oi * 0.18;
                const dist = Math.max(6, Math.hypot(this.px - boss.x, this.pz - boss.z));
                const tx = boss.x + Math.sin(ang) * dist;
                const tz = boss.z + Math.cos(ang) * dist;
                this._spawnEnemyOrb(boss.x, boss.y + 2.6, boss.z, tx, this.py + 1.25, tz, 14.2, 16);
            }
        }
        if (boss.hp <= 0) {
            boss.alive = false;
            ev.bossDefeated = true;
            ev.hitstopSec = Math.max(ev.hitstopSec, AFPS_HITSTOP_HEAVY_SEC * 1.3);
            this._addStyle(120, 'TITAN FELLED! +120', ev);
            this._addWeeklyScore(1100);
            if (this.mode === 'range') {
                this._rangeBossRespawnTimer = 1.4;
                if (this._rangeDummyEngaged) {
                    this.dpsMeter.recordDummyClear(this.rangeDummyTimer);
                    this.rangeDummyTimer = 0;
                    this._rangeDummyEngaged = false;
                }
            } else {
                // Eliminate remaining boss adds cleanly on Titan defeat
                for (let i = 0; i < this.bots.length; i++) {
                    if (this.bots[i].alive && this.bots[i].team === 'red') this.bots[i].alive = false;
                }
            }
        }
    }

    private _damageGizmosInRadius(
        cx: number,
        cy: number,
        cz: number,
        radius: number,
        dmg: number,
        ev: FpsStepEvents,
        rng: () => number
    ): void {
        for (let i = 0; i < this.barrels.length; i++) {
            const br = this.barrels[i];
            if (!br.alive) continue;
            if (Math.hypot(br.x - cx, br.y + 0.65 - cy, br.z - cz) <= radius + 0.6) {
                this._detonateBarrel(br, ev, rng);
            }
        }
        for (let i = 0; i < this.gatePuzzles.length; i++) {
            const gp = this.gatePuzzles[i];
            if (gp.opened) continue;
            if (Math.hypot(gp.switchX - cx, gp.switchY - cy, gp.switchZ - cz) <= radius + 0.7) {
                gp.opened = true;
                ev.gateOpened = { x: gp.gateX, y: gp.gateY, z: gp.gateZ };
                this._addStyle(25, 'GATE OPEN +25', ev);
            }
        }
        for (let i = 0; i < this.shieldCores.length; i++) {
            const cr = this.shieldCores[i];
            if (!cr.alive) continue;
            if (Math.hypot(cr.x - cx, cr.y + 1.2 - cy, cr.z - cz) <= radius + 0.9) {
                this._damageShieldCore(cr, dmg, ev);
            }
        }
        if (this.boss && this.boss.alive) {
            if (Math.hypot(this.boss.x - cx, this.boss.y + 1.8 - cy, this.boss.z - cz) <= radius + 1.8) {
                this._damageBoss(dmg, false, ev, rng);
            }
        }
    }

    private _raycastGizmo(
        ox: number,
        oy: number,
        oz: number,
        dx: number,
        dy: number,
        dz: number,
        maxDistLimit = 54
    ): {
        kind: 'barrel' | 'gate' | 'core' | 'overclock' | 'forge' | 'boss';
        dist: number;
        x: number;
        y: number;
        z: number;
        barrel?: ArenaBarrel;
        gate?: ArenaGatePuzzle;
        core?: ArenaShieldCore;
        hitCore?: boolean;
    } | null {
        const maxDist = Math.min(56, Math.max(0.5, maxDistLimit));
        const steps = Math.max(2, Math.ceil(maxDist / 0.5));
        for (let i = 1; i <= steps; i++) {
            const dist = (i / steps) * maxDist;
            const x = ox + dx * dist;
            const y = oy + dy * dist;
            const z = oz + dz * dist;
            for (let bi = 0; bi < this.barrels.length; bi++) {
                const br = this.barrels[bi];
                if (!br.alive) continue;
                if (Math.hypot(x - br.x, z - br.z) <= 0.72 && y >= br.y - 0.1 && y <= br.y + 1.45) {
                    return { kind: 'barrel', dist, x, y, z, barrel: br };
                }
            }
            for (let gi = 0; gi < this.gatePuzzles.length; gi++) {
                const gp = this.gatePuzzles[gi];
                if (gp.opened) continue;
                if (Math.hypot(x - gp.switchX, y - gp.switchY, z - gp.switchZ) <= 0.92) {
                    return { kind: 'gate', dist, x, y, z, gate: gp };
                }
            }
            for (let ci = 0; ci < this.shieldCores.length; ci++) {
                const cr = this.shieldCores[ci];
                if (!cr.alive) continue;
                if (Math.hypot(x - cr.x, z - cr.z) <= 1.05 && y >= cr.y && y <= cr.y + 2.55) {
                    return { kind: 'core', dist, x, y, z, core: cr };
                }
            }
            if (this.overclockTerminal && !this.overclockTerminal.activated) {
                const ot = this.overclockTerminal;
                if (Math.hypot(x - ot.x, z - ot.z) <= 1.05 && y >= ot.y && y <= ot.y + 2.4) {
                    return { kind: 'overclock', dist, x, y, z };
                }
            }
            if (this.forgeStation && !this.forgeStation.used) {
                const fs = this.forgeStation;
                if (Math.hypot(x - fs.x, z - fs.z) <= 1.1 && y >= fs.y && y <= fs.y + 2.4) {
                    return { kind: 'forge', dist, x, y, z };
                }
            }
            if (this.boss && this.boss.alive) {
                const b = this.boss;
                if (Math.hypot(x - b.x, z - b.z) <= 1.75 && y >= b.y && y <= b.y + 4.35) {
                    const hitCore = y >= b.y + 1.9 && y <= b.y + 3.4;
                    return { kind: 'boss', dist, x, y, z, hitCore };
                }
            }
            const rampY = getArenaRampHeight(x, z, this.activeRamps);
            if (y <= Math.max(0, rampY) || this._pointInBlock(x, y, z)) return null;
        }
        return null;
    }

    private _applyGizmoRayHit(
        hit: {
            kind: 'barrel' | 'gate' | 'core' | 'overclock' | 'forge' | 'boss';
            barrel?: ArenaBarrel;
            gate?: ArenaGatePuzzle;
            core?: ArenaShieldCore;
            hitCore?: boolean;
        },
        dmg: number,
        ev: FpsStepEvents,
        rng: () => number
    ): void {
        if (hit.kind === 'barrel' && hit.barrel) {
            this._detonateBarrel(hit.barrel, ev, rng);
        } else if (hit.kind === 'gate' && hit.gate && !hit.gate.opened) {
            const gp = hit.gate;
            gp.opened = true;
            ev.gateOpened = { x: gp.gateX, y: gp.gateY, z: gp.gateZ };
            ev.impactPoints.push({ x: gp.switchX, y: gp.switchY, z: gp.switchZ, heavy: true, hitBot: true });
            this._addStyle(25, 'GATE OPEN +25', ev);
        } else if (hit.kind === 'core' && hit.core) {
            this._damageShieldCore(hit.core, dmg, ev);
        } else if (hit.kind === 'overclock') {
            this._activateOverclockTerminal(ev, rng);
        } else if (hit.kind === 'forge') {
            this._activateForgeStation(ev);
        } else if (hit.kind === 'boss') {
            this._damageBoss(hit.hitCore ? Math.round(dmg * 1.3) : dmg, Boolean(hit.hitCore), ev, rng);
        }
    }

    private _activateOverclockTerminal(ev: FpsStepEvents, rng: () => number): void {
        const ot = this.overclockTerminal;
        if (!ot || ot.activated) return;
        ot.activated = true;
        this.overclockTimer = this.operatorId === 'technomancer' ? 14.0 : 10.0;
        this.bonusOverclockChips += 60;
        const before = this.hp;
        this.hp = Math.min(this.maxHp, this.hp + 25);
        ev.shieldHealed += Math.round(this.hp - before);
        ev.overclockActivated = true;
        ev.impactPoints.push({ x: ot.x, y: ot.y + 1.4, z: ot.z, heavy: true, hitBot: true });
        this._addStyle(40, 'OVERCLOCK! +60', ev);
        // Risk-Reward: summons 2 agile flanker elites to contest the Overclock Surge!
        this.bots.push(this._makeBot('red', 'drone', -ot.x * 0.75, 5.8, -6.5, 65, rng));
        this.bots.push(this._makeBot('red', 'rusher', ot.x * 0.65, 3.0, -7.5, 78, rng));
    }

    private _activateForgeStation(ev: FpsStepEvents): void {
        const fs = this.forgeStation;
        if (!fs || fs.used) return;
        fs.used = true;
        this.forgeDamageBonus += 0.2;
        this.weaponBranches[this.weapon] = 'C';
        for (let i = 0; i < FPS_WEAPON_ORDER.length; i++) {
            const wid = FPS_WEAPON_ORDER[i];
            this.ammo[wid] = FPS_WEAPONS[wid].magSize;
        }
        ev.forgeActivated = true;
        ev.branchToggled = { weapon: this.weapon, slot: 'C' };
        ev.impactPoints.push({ x: fs.x, y: fs.y + 1.3, z: fs.z, heavy: true, hitBot: true });
        this._addStyle(35, 'OVERFORGE C! +20%', ev);
    }

    private _stepGizmosAndBoss(dt: number, rawDt: number, rng: () => number, ev: FpsStepEvents): void {
        // 0. Mid-Floor Tactical Overclock Terminal & Weapon Overforge Anvil proximity activation!
        if (this.forgeStation && !this.forgeStation.used && this.alive) {
            const fs = this.forgeStation;
            if (Math.hypot(this.px - fs.x, this.pz - fs.z) <= 2.45 && Math.abs(this.py - fs.y) <= 2.4) {
                this._activateForgeStation(ev);
            }
        }
        if (this.overclockTerminal && !this.overclockTerminal.activated && this.alive) {
            const ot = this.overclockTerminal;
            if (Math.hypot(this.px - ot.x, this.pz - ot.z) <= 2.35 && Math.abs(this.py - ot.y) <= 1.8) {
                this._activateOverclockTerminal(ev, rng);
            }
        }

        // 1. Kinetic Jump Pads!
        for (let i = 0; i < this.jumpPads.length; i++) {
            const jp = this.jumpPads[i];
            if (jp.cooldown > 0) jp.cooldown = Math.max(0, jp.cooldown - rawDt);
            if (this.alive && jp.cooldown <= 0) {
                if (Math.hypot(this.px - jp.x, this.pz - jp.z) <= 1.7 && Math.abs(this.py - jp.y) <= 1.15) {
                    jp.cooldown = 0.55;
                    this.vy = jp.powerY;
                    if (jp.boostFwd > 0) {
                        this.vx += Math.sin(this.yaw) * jp.boostFwd;
                        this.vz += Math.cos(this.yaw) * jp.boostFwd;
                    }
                    this.grounded = false;
                    this._jumpCuttable = false;
                    this.diveSlamming = false;
                    this._wasHighSpeedAir = true;
                    ev.jumpPadTriggered = true;
                    this._addStyle(15, 'JUMP PAD +15', ev);
                }
            }
        }

        // 2. Floating Parkour Energy Rings!
        for (let i = 0; i < this.parkourRings.length; i++) {
            const pr = this.parkourRings[i];
            if (pr.collected || !this.alive) continue;
            if (Math.hypot(this.px - pr.x, this.py + 1.1 - pr.y, this.pz - pr.z) <= pr.radius + 0.65) {
                pr.collected = true;
                this.grappleCharges = Math.min(this.grappleMaxCharges, this.grappleCharges + 1);
                this.grappleCooldown = 0;
                const before = this.hp;
                this.hp = Math.min(this.maxHp, this.hp + 15);
                ev.shieldHealed += Math.round(this.hp - before);
                this.vx += Math.sin(this.yaw) * 6.0;
                this.vz += Math.cos(this.yaw) * 6.0;
                const timeSaved = this.mode === 'gauntlet' || this.mode === 'daily_gauntlet';
                if (timeSaved) this.gauntletElapsedSec = Math.max(0.1, this.gauntletElapsedSec - 1.5);
                ev.ringCollected = { x: pr.x, y: pr.y, z: pr.z, timeSaved };
                this._addStyle(25, timeSaved ? 'RING -1.5s!' : 'RING BOOST +25', ev);
            }
        }

        // 3. Laser Gate Overcharge Cell Reward Pickup!
        for (let i = 0; i < this.gatePuzzles.length; i++) {
            const gp = this.gatePuzzles[i];
            if (!gp.opened || gp.rewardTaken || !this.alive) continue;
            if (Math.hypot(this.px - gp.rewardX, this.py + 0.8 - gp.rewardY, this.pz - gp.rewardZ) <= 1.75) {
                gp.rewardTaken = true;
                const before = this.hp;
                this.hp = Math.min(this.maxHp, this.hp + 35);
                ev.shieldHealed += Math.round(this.hp - before);
                this.grappleCharges = this.grappleMaxCharges;
                for (let wi = 0; wi < FPS_WEAPON_ORDER.length; wi++) {
                    const wid = FPS_WEAPON_ORDER[wi];
                    this.ammo[wid] = FPS_WEAPONS[wid].magSize;
                }
                this._addStyle(30, 'OVERCHARGE +30', ev);
            }
        }

        // 4. Decay Barrel & Core flash timers
        for (let i = 0; i < this.barrels.length; i++) {
            if (this.barrels[i].flashTimer > 0) this.barrels[i].flashTimer = Math.max(0, this.barrels[i].flashTimer - dt);
        }
        for (let i = 0; i < this.shieldCores.length; i++) {
            if (this.shieldCores[i].flashTimer > 0) this.shieldCores[i].flashTimer = Math.max(0, this.shieldCores[i].flashTimer - dt);
        }

        // 5. Tactical Stasis Hover-Drone [Q] — Auto-Zap + 5.5m Slow Field!
        if (this.hoverDrone.active) {
            this.hoverDrone.life -= rawDt;
            if (this.hoverDrone.life <= 0) {
                this.hoverDrone.active = false;
            } else {
                this.hoverDrone.fireTimer -= dt;
                if (this.hoverDrone.fireTimer <= 0) {
                    this.hoverDrone.fireTimer = this.operatorId === 'technomancer' ? 0.32 : 0.45;
                    let bestD = 14.5;
                    let targetBot: ArenaBot | null = null;
                    for (let bi = 0; bi < this.bots.length; bi++) {
                        const b = this.bots[bi];
                        if (!b.alive || b.team !== 'red') continue;
                        const d = Math.hypot(b.x - this.hoverDrone.x, b.z - this.hoverDrone.z);
                        if (d < bestD) {
                            bestD = d;
                            targetBot = b;
                        }
                    }
                    if (targetBot) {
                        targetBot.hp -= 16;
                        targetBot.flashTimer = AFPS_HIT_FLASH_SEC;
                        this.tracers.push({
                            id: this._nextId++,
                            x1: this.hoverDrone.x,
                            y1: this.hoverDrone.y,
                            z1: this.hoverDrone.z,
                            x2: targetBot.x,
                            y2: targetBot.y + 1.3,
                            z2: targetBot.z,
                            color: '#22D3EE',
                            life: 0.14,
                            maxLife: 0.14,
                            isWhiteBeam: false,
                            isArc: true,
                        });
                        const kill = targetBot.hp <= 0;
                        if (kill) this._grantKillRewards(targetBot, false, false, ev);
                        ev.popups.push({ x: targetBot.x, y: targetBot.y + 2.0, z: targetBot.z, amount: 16, kill, headshot: false, blocked: false });
                    } else if (this.boss && this.boss.alive && !this.boss.shielded) {
                        const bd = Math.hypot(this.boss.x - this.hoverDrone.x, this.boss.z - this.hoverDrone.z);
                        if (bd <= 18) {
                            this.tracers.push({
                                id: this._nextId++,
                                x1: this.hoverDrone.x,
                                y1: this.hoverDrone.y,
                                z1: this.hoverDrone.z,
                                x2: this.boss.x,
                                y2: this.boss.y + 2.4,
                                z2: this.boss.z,
                                color: '#22D3EE',
                                life: 0.14,
                                maxLife: 0.14,
                                isWhiteBeam: false,
                                isArc: true,
                            });
                            this._damageBoss(16, false, ev, rng);
                        }
                    }
                }
            }
        }

        // 6. Step Parryable Energy Orbs (Enemy Red Orbs & Reflected Golden Parry Bombs!)
        for (let i = this.energyOrbs.length - 1; i >= 0; i--) {
            const orb = this.energyOrbs[i];
            if (!orb.active) {
                this.energyOrbs.splice(i, 1);
                continue;
            }
            orb.x += orb.vx * dt;
            orb.y += orb.vy * dt;
            orb.z += orb.vz * dt;
            orb.life -= dt;
            let hit = false;
            if (orb.parried) {
                // Reflected Golden Orb slams enemies, barrels, cores, and Boss!
                for (let bi = 0; bi < this.bots.length; bi++) {
                    const b = this.bots[bi];
                    if (!b.alive || b.team !== 'red') continue;
                    if (Math.hypot(orb.x - b.x, orb.z - b.z) <= 1.5 && orb.y >= b.y - 0.2 && orb.y <= b.y + 2.4) {
                        hit = true;
                        b.hp -= orb.damage;
                        this._breakBotShield(b, ev);
                        b.flashTimer = AFPS_HIT_FLASH_SEC * 1.5;
                        const kill = b.hp <= 0;
                        if (kill) this._grantKillRewards(b, false, true, ev);
                        ev.popups.push({ x: b.x, y: b.y + 2.2, z: b.z, amount: orb.damage, kill, headshot: true, blocked: false });
                        this._damageGizmosInRadius(orb.x, orb.y, orb.z, 3.8, 70, ev, rng);
                        break;
                    }
                }
                if (!hit && this.boss && this.boss.alive) {
                    if (Math.hypot(orb.x - this.boss.x, orb.z - this.boss.z) <= 2.3 && orb.y >= this.boss.y && orb.y <= this.boss.y + 4.5) {
                        hit = true;
                        this._damageBoss(orb.damage, true, ev, rng);
                    }
                }
                if (!hit) {
                    for (let ci = 0; ci < this.shieldCores.length; ci++) {
                        const cr = this.shieldCores[ci];
                        if (!cr.alive) continue;
                        if (Math.hypot(orb.x - cr.x, orb.z - cr.z) <= 1.4 && orb.y >= cr.y && orb.y <= cr.y + 2.7) {
                            hit = true;
                            this._damageShieldCore(cr, orb.damage, ev);
                            break;
                        }
                    }
                }
            } else if (this.alive && this.invulnTimer <= 0) {
                if (Math.hypot(orb.x - this.px, orb.z - this.pz) <= 0.95 && orb.y >= this.py && orb.y <= this.py + 2.0) {
                    hit = true;
                    const fromAngle = Math.atan2(orb.x - this.px, orb.z - this.pz);
                    this._applyPlayerDamage(orb.damage, fromAngle, ev, 24);
                }
            }
            const hitWorld = orb.y <= 0.1 || this._pointInBlock(orb.x, orb.y, orb.z) || Math.abs(orb.x) > 15 || Math.abs(orb.z) > 23;
            if (hit || hitWorld || orb.life <= 0) {
                if (orb.parried) {
                    ev.impactPoints.push({ x: orb.x, y: orb.y, z: orb.z, heavy: true, hitBot: true });
                }
                this.energyOrbs.splice(i, 1);
            }
        }

        // 7. Signal Beacon Hack Zone Capture (Room 3)!
        if (this.hackZone && !this.hackZone.completed) {
            const hz = this.hackZone;
            hz.inside =
                this.alive &&
                Math.hypot(this.px - hz.x, this.pz - hz.z) <= hz.radius &&
                Math.abs(this.py - hz.y) <= 2.4;
            if (hz.inside) {
                hz.progress = Math.min(1, hz.progress + rawDt / hz.durationSec);
                if (hz.progress >= 1) {
                    hz.completed = true;
                    ev.hackCompleted = true;
                    this._addStyle(80, 'HACK COMPLETE! +80', ev);
                    // EMP Surge wipes remaining room defenders on hack completion!
                    for (let bi = 0; bi < this.bots.length; bi++) {
                        if (this.bots[bi].alive && this.bots[bi].team === 'red') {
                            this.bots[bi].alive = false;
                        }
                    }
                }
            }
        }

        // 8. Final Boss AI — OMEGA-09 TITAN MECH (peaceful target dummy in Firing Range!)
        if (this.boss && this.boss.alive) {
            const b = this.boss;
            if (b.flashTimer > 0) b.flashTimer = Math.max(0, b.flashTimer - dt);
            if (this.mode === 'range') {
                b.yaw = Math.atan2(this.px - b.x, this.pz - b.z);
                return;
            }
            if (b.staggerTimer > 0) {
                b.staggerTimer = Math.max(0, b.staggerTimer - dt);
                return;
            }
            const dx = this.px - b.x;
            const dz = this.pz - b.z;
            b.yaw = Math.atan2(dx, dz);
            const dist = Math.hypot(dx, dz) || 1;
            // Variant-specific choreography: Valkyrie sky-sweep, MIRAGE-ZERO symmetrical Mirror-Blink, Inferno/Omega deck patrol!
            if (b.variant === 'valkyrie') {
                const targetX = Math.sin(this.timeLeft * 1.15) * 8.2;
                const targetY = 6.2 + Math.sin(this.timeLeft * 2.1) * 1.3;
                b.x += (targetX - b.x) * Math.min(1, dt * 3.5);
                b.y += (targetY - b.y) * Math.min(1, dt * 3.5);
            } else if (b.variant === 'mirage') {
                const hoverY = 4.9 + Math.sin(this.timeLeft * 2.6) * 0.75;
                b.y += (hoverY - b.y) * Math.min(1, dt * 4.0);
                if (this.mirageCounterWindow > 0) this.mirageCounterWindow = Math.max(0, this.mirageCounterWindow - dt);
                this._mirageBlinkTimer -= dt;
                if (this._mirageBlinkTimer <= 0) {
                    this._mirageBlinkTimer = b.phase === 2 ? 2.8 : 3.9;
                    this.mirageCounterWindow = AFPS_MIRAGE_COUNTER_WINDOW_SEC;
                    const oldX = b.x;
                    b.x = Math.abs(oldX) < 2.2 ? (rng() > 0.5 ? 6.8 : -6.8) : -oldX;
                    b.flashTimer = AFPS_HIT_FLASH_SEC * 2.0;
                    ev.impactPoints.push({ x: oldX, y: b.y + 2.0, z: b.z, heavy: true, hitBot: false });
                    ev.impactPoints.push({ x: b.x, y: b.y + 2.0, z: b.z, heavy: true, hitBot: true });
                    // Mirror Blink fires a 3-prism cryo fan & leaves an aerial mirror decoy drone in Phase 2!
                    for (let oi = -1; oi <= 1; oi++) {
                        this._spawnEnemyOrb(b.x + oi * 1.4, b.y + 2.5, b.z + 1.0, this.px + oi * 1.6, this.py + 1.25, this.pz, 17.8, 19);
                    }
                    if (b.phase === 2 && this.getRemainingEnemies() < 4) {
                        this.bots.push(this._makeBot('red', 'drone', oldX, b.y + 0.8, b.z, 55, rng));
                    }
                }
            } else {
                const spd = b.variant === 'inferno' ? 2.6 : b.phase === 2 ? 2.4 : 1.5;
                b.x = Math.max(-6.2, Math.min(6.2, b.x + Math.sin(this.timeLeft * 0.9) * spd * dt));
            }

            // Attack 1: Variant-driven Parryable Plasma Orb Volley!
            b.orbTimer -= dt;
            if (b.orbTimer <= 0 && this.alive) {
                b.orbTimer =
                    b.variant === 'valkyrie'
                        ? b.phase === 2
                            ? 1.45
                            : 1.85
                        : b.phase === 2
                          ? 2.2
                          : 2.8;
                const count = b.variant === 'valkyrie' ? (b.phase === 2 ? 4 : 3) : b.phase === 2 ? 3 : 2;
                for (let k = 0; k < count; k++) {
                    const spread = (k - (count - 1) * 0.5) * 1.4;
                    this._spawnEnemyOrb(
                        b.x + spread,
                        b.y + 2.75,
                        b.z + 1.2,
                        this.px + spread * 0.5,
                        this.py + 1.25,
                        this.pz,
                        b.variant === 'valkyrie' ? 18.2 : b.phase === 2 ? 17.5 : 15.5,
                        b.variant === 'inferno' ? 24 : 20
                    );
                }
            }

            // Attack 2: Telegraphed Ground-Slam Shockwave (Inferno unleashes faster wider molten slams!)
            if (b.slamTelegraph > 0) {
                b.slamTelegraph -= dt;
                if (b.slamTelegraph <= 0) {
                    const groundY = this.getSurfaceHeightAt(b.x, b.z);
                    ev.bossSlamHit = { x: b.x, y: groundY, z: b.z };
                    const slamRange = b.slamRange ?? (b.variant === 'inferno' ? 9.6 : 7.8);
                    if (this.alive && dist <= slamRange && this.py <= groundY + 2.2 && this.invulnTimer <= 0) {
                        const dmg = b.variant === 'inferno' ? 28 : 24;
                        const fromAngle = Math.atan2(b.x - this.px, b.z - this.pz);
                        this._applyPlayerDamage(dmg, fromAngle, ev, 26);
                        if (this.alive) {
                            this.vy = 11.5;
                            this._jumpCuttable = false;
                            this.diveSlamming = false;
                            this.vx += (dx / dist) * 12;
                            this.vz += (dz / dist) * 12;
                            this.grounded = false;
                        }
                    }
                    b.slamTimer = b.variant === 'inferno' ? 3.2 : 5.4;
                }
            } else {
                b.slamTimer -= dt;
                if (b.slamTimer <= 0 && dist < (b.variant === 'inferno' ? 14.5 : 11.5)) {
                    const teleDur = b.variant === 'inferno' ? 0.85 : 1.05;
                    b.slamTelegraph = teleDur;
                    b.slamTelegraphMax = teleDur;
                    b.slamRange = b.variant === 'inferno' ? 9.6 : 7.8;
                    ev.telegraphWarn = 'boss';
                }
            }
        }
    }

    private _pointInBlock(x: number, y: number, z: number): boolean {
        for (let i = 0; i < this.activeBlocks.length; i++) {
            const b = this.activeBlocks[i];
            if (
                Math.abs(x - b.x) <= b.sx * 0.5 &&
                Math.abs(y - b.y) <= b.sy * 0.5 &&
                Math.abs(z - b.z) <= b.sz * 0.5
            ) {
                return true;
            }
        }
        for (let i = 0; i < this.gatePuzzles.length; i++) {
            const gp = this.gatePuzzles[i];
            if (gp.opened) continue;
            if (
                Math.abs(x - gp.gateX) <= gp.sx * 0.5 &&
                Math.abs(y - gp.gateY) <= gp.sy * 0.5 &&
                Math.abs(z - gp.gateZ) <= gp.sz * 0.5
            ) {
                return true;
            }
        }
        return false;
    }

    private _resolveEntityBlocks(
        ent: { px?: number; py?: number; pz?: number; x?: number; y?: number; z?: number; vy: number; grounded?: boolean },
        rad: number
    ): void {
        const isP = ent.px !== undefined;
        let x = isP ? ent.px! : ent.x!;
        let y = isP ? ent.py! : ent.y!;
        let z = isP ? ent.pz! : ent.z!;

        for (let i = 0; i < this.activeBlocks.length; i++) {
            const b = this.activeBlocks[i];
            const top = b.y + b.sy * 0.5;
            const bottom = b.y - b.sy * 0.5;
            const hx = b.sx * 0.5 + rad;
            const hz = b.sz * 0.5 + rad;
            const dx = x - b.x;
            const dz = z - b.z;
            if (Math.abs(dx) < hx && Math.abs(dz) < hz) {
                if (y >= top - 0.72 && ent.vy <= 1.2 && b.accent !== 'wall' && b.accent !== 'parapet') {
                    y = Math.max(y, top);
                    if (ent.vy < 0) ent.vy = 0;
                    ent.grounded = true;
                } else if (y < top - 0.45 && y + 1.85 > bottom) {
                    const penX = hx - Math.abs(dx);
                    const penZ = hz - Math.abs(dz);
                    const headPen = y + 1.85 - bottom;
                    // Upward ceiling collision against underside of overhead blocks (e.g., r5_bridge)
                    if (bottom > 1.85 && ent.vy >= 0 && headPen > 0 && headPen <= Math.min(penX, penZ) && headPen <= 0.95) {
                        y = Math.max(0, bottom - 1.85);
                        ent.vy = 0;
                        if (isP) this._jumpCuttable = false;
                    } else if (penX < penZ) {
                        x += dx >= 0 ? penX : -penX;
                    } else {
                        z += dz >= 0 ? penZ : -penZ;
                    }
                }
            }
        }
        // Solid Laser Gate barriers while closed!
        for (let i = 0; i < this.gatePuzzles.length; i++) {
            const gp = this.gatePuzzles[i];
            if (gp.opened) continue;
            const hx = gp.sx * 0.5 + rad;
            const hz = gp.sz * 0.5 + rad;
            const dx = x - gp.gateX;
            const dz = z - gp.gateZ;
            if (Math.abs(dx) < hx && Math.abs(dz) < hz && y < gp.gateY + gp.sy * 0.5 && y + 1.85 > gp.gateY - gp.sy * 0.5) {
                const penX = hx - Math.abs(dx);
                const penZ = hz - Math.abs(dz);
                if (penX < penZ) x += dx >= 0 ? penX : -penX;
                else z += dz >= 0 ? penZ : -penZ;
            }
        }
        x = Math.max(-14.2, Math.min(14.2, x));
        z = Math.max(-22.2, Math.min(22.2, z));

        if (isP) {
            ent.px = x;
            ent.py = y;
            ent.pz = z;
        } else {
            ent.x = x;
            ent.y = y;
            ent.z = z;
        }
    }
}

/**
 * Dual-Layer Punch + Crack FPS WebAudio with Sidechain Lowpass Ducking (`game-feel-polish §1.3`).
 */
type AfpsSfxKey =
    | 'afps_bgm'
    | 'rifle'
    | 'smg'
    | 'shotgun'
    | 'sniper'
    | 'launcher'
    | 'explosion'
    | 'grapple'
    | 'melee'
    | 'reload'
    | 'shield'
    | 'hit_kill'
    | 'siphon'
    | 'rank_up'
    | 'wall_kick'
    | 'slide_whoosh'
    | 'jump_pad';

const AFPS_SFX_MANIFEST: Record<AfpsSfxKey, string> = {
    afps_bgm: 'assets/audio/afps_bgm.m4a',
    rifle: 'assets/audio/rifle_shot.m4a',
    smg: 'assets/audio/plasma_smg.m4a',
    shotgun: 'assets/audio/shotgun_blast.m4a',
    sniper: 'assets/audio/sniper_rail.m4a',
    launcher: 'assets/audio/plasma_launcher.m4a',
    explosion: 'assets/audio/explosion.m4a',
    grapple: 'assets/audio/grapple_hook.m4a',
    melee: 'assets/audio/melee_punch.m4a',
    reload: 'assets/audio/reload_click.m4a',
    shield: 'assets/audio/shield_ricochet.m4a',
    hit_kill: 'assets/audio/hit_kill.m4a',
    siphon: 'assets/audio/soul_nova.m4a',
    rank_up: 'assets/audio/soul_rescue.m4a',
    wall_kick: 'assets/audio/wall_kick.m4a',
    slide_whoosh: 'assets/audio/slide_whoosh.m4a',
    jump_pad: 'assets/audio/jump_pad.m4a',
};

export type AfpsBgmState = 'menu' | 'play' | 'boss' | 'muted';

export class ArenaFpsAudio {
    public muted = false;
    private _ctx: AudioContext | null = null;
    private _compressor: DynamicsCompressorNode | null = null;
    private _masterFilter: BiquadFilterNode | null = null;
    private _noiseBuf: AudioBuffer | null = null;
    private _windNoiseBuf: AudioBuffer | null = null;
    private _slowMoOn = false;
    private _wireOsc: OscillatorNode | null = null;
    private _wireFilter: BiquadFilterNode | null = null;
    private _wireGain: GainNode | null = null;
    private _wireStopTimer: ReturnType<typeof setTimeout> | null = null;
    private _windSrc: AudioBufferSourceNode | null = null;
    private _windFilter: BiquadFilterNode | null = null;
    private _windGain: GainNode | null = null;
    private readonly _reloadTimers: ReturnType<typeof setTimeout>[] = [];
    private readonly _reloadOscs: OscillatorNode[] = [];
    private _bgmState: AfpsBgmState = 'muted';
    private _bgmDesiredState: AfpsBgmState = 'muted';
    private _bgmLoopRequested = false;
    private _heartbeatTimer = 0;
    private _hihatTimer = 0;
    private readonly _bank = new SfxBank<AfpsSfxKey>(AFPS_SFX_MANIFEST);

    constructor() {
        this._bank.prefetch();
    }

    public getAudioContext(): AudioContext | null {
        return this._ctx;
    }

    public getMasterInputNode(): AudioNode | null {
        return this._masterFilter;
    }

    /** Independent low-HP heartbeat (<25% HP) & S/SS/SSS hype hi-hat accents running even alongside afps_bgm.m4a! */
    public tickLowHpHeartbeat(dt: number, active: boolean, lowHp: boolean, styleRankIdx: number): void {
        if (!active || this.muted || !this._ctx || !this._masterFilter || this._ctx.state !== 'running') {
            this._heartbeatTimer = Math.min(this._heartbeatTimer, 0.25);
            this._hihatTimer = Math.min(this._hihatTimer, 0.15);
            return;
        }
        const ctx = this._ctx;
        const dest = this._masterFilter;
        const now = ctx.currentTime;

        if (lowHp) {
            this._heartbeatTimer -= dt;
            if (this._heartbeatTimer <= 0) {
                this._heartbeatTimer = 0.72;
                const playThump = (offset: number, startHz: number, endHz: number, gainPeak: number): void => {
                    const t0 = now + offset;
                    const osc = ctx.createOscillator();
                    const g = ctx.createGain();
                    osc.type = 'sine';
                    osc.frequency.setValueAtTime(startHz, t0);
                    osc.frequency.exponentialRampToValueAtTime(endHz, t0 + 0.11);
                    g.gain.setValueAtTime(0.0001, t0);
                    g.gain.linearRampToValueAtTime(gainPeak, t0 + 0.018);
                    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.13);
                    osc.connect(g);
                    g.connect(dest);
                    osc.start(t0);
                    osc.stop(t0 + 0.14);
                };
                playThump(0, 66, 36, 0.19);
                playThump(0.16, 56, 32, 0.14);
            }
        } else {
            this._heartbeatTimer = 0.15;
        }

        if (styleRankIdx >= 4 && this._noiseBuf) {
            this._hihatTimer -= dt;
            if (this._hihatTimer <= 0) {
                this._hihatTimer = styleRankIdx >= 6 ? 0.145 : styleRankIdx === 5 ? 0.175 : 0.21;
                const src = ctx.createBufferSource();
                src.buffer = this._noiseBuf;
                const hp = ctx.createBiquadFilter();
                hp.type = 'highpass';
                hp.frequency.setValueAtTime(7600, now);
                const g = ctx.createGain();
                const peak = styleRankIdx >= 6 ? 0.048 : styleRankIdx === 5 ? 0.038 : 0.028;
                g.gain.setValueAtTime(peak, now);
                g.gain.exponentialRampToValueAtTime(0.0001, now + 0.038);
                src.connect(hp);
                hp.connect(g);
                g.connect(dest);
                src.start(now, Math.random() * 0.15, 0.045);
            }
        } else {
            this._hihatTimer = 0.12;
        }
    }

    public isStudioBgmActive(): boolean {
        return this._bgmLoopRequested || this._bank.isLoopPlaying() || this._bank.has('afps_bgm');
    }

    public unlock(): void {
        if (this.muted) return;
        const g = globalThis as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
        const Ctx = g.AudioContext ?? g.webkitAudioContext;
        if (!Ctx) return;
        if (!this._ctx) {
            this._ctx = new Ctx();
            this._compressor = this._ctx.createDynamicsCompressor();
            this._compressor.threshold.value = -14;
            this._compressor.knee.value = 18;
            this._compressor.ratio.value = 6;
            this._compressor.attack.value = 0.003;
            this._compressor.release.value = 0.16;
            this._compressor.connect(this._ctx.destination);

            this._masterFilter = this._ctx.createBiquadFilter();
            this._masterFilter.type = 'lowpass';
            this._masterFilter.frequency.value = 18000;
            this._masterFilter.connect(this._compressor);
            const sr = this._ctx.sampleRate;
            const buf = this._ctx.createBuffer(1, Math.floor(sr * 0.25), sr);
            const d = buf.getChannelData(0);
            for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
            this._noiseBuf = buf;

            // Seamless 1.6s pink-tinted noise buffer for continuous aerodynamic speed wind rush
            const wLen = Math.floor(sr * 1.6);
            const wBuf = this._ctx.createBuffer(1, wLen, sr);
            const wd = wBuf.getChannelData(0);
            let b0 = 0;
            let b1 = 0;
            let b2 = 0;
            for (let i = 0; i < wLen; i++) {
                const white = Math.random() * 2 - 1;
                b0 = 0.997 * b0 + white * 0.029;
                b1 = 0.985 * b1 + white * 0.032;
                b2 = 0.95 * b2 + white * 0.048;
                wd[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.14) * 1.9));
            }
            const xfade = Math.min(2048, Math.floor(wLen * 0.04));
            for (let i = 0; i < xfade; i++) {
                const u = i / xfade;
                wd[wLen - xfade + i] = wd[wLen - xfade + i] * (1 - u) + wd[i] * u;
            }
            this._windNoiseBuf = wBuf;
        }
        const ctx = this._ctx;
        this._bank.decodeAll(ctx);
        if (ctx.state !== 'running' && ctx.state !== 'closed') {
            ctx.resume()
                .then(() => {
                    if (this._ctx !== ctx || this.muted) return;
                    this._bank.decodeAll(ctx);
                    if (this._bgmDesiredState !== 'muted') {
                        this.setBgmState(this._bgmDesiredState);
                    }
                })
                .catch(() => {});
        }
        if (this._bgmDesiredState !== 'muted') {
            this.setBgmState(this._bgmDesiredState);
        }
    }

    /** Seamless ComfyUI Studio BGM intensity controller (menu=0.14, play=0.26, boss/SSS=0.32, muted=stopped). */
    public setBgmState(state: AfpsBgmState): void {
        this._bgmDesiredState = state;
        const eff: AfpsBgmState = this.muted ? 'muted' : state;
        if (!this._ctx || !this._masterFilter) {
            this._bgmState = eff;
            return;
        }
        if (eff === 'muted') {
            if (this._bgmState !== 'muted' || this._bgmLoopRequested || this._bank.isLoopPlaying()) {
                this._bank.stopLoop(this._ctx, 0.2);
            }
            this._bgmLoopRequested = false;
            this._bgmState = 'muted';
            return;
        }
        const gain = eff === 'boss' ? 0.32 : eff === 'play' ? 0.26 : 0.14;
        const loopPlaying = this._bank.isLoopPlaying();
        const hasBgmBuf = this._bank.has('afps_bgm');
        const loopArmed = loopPlaying || (this._bgmLoopRequested && !hasBgmBuf);
        if (this._bgmState === eff && loopArmed) {
            return;
        }
        if (loopArmed) {
            this._bank.setLoopGain(this._ctx, gain, 0.35);
        } else {
            this._bgmLoopRequested = true;
            this._bank.playLoop(this._ctx, this._masterFilter, 'afps_bgm', gain, 0.45);
        }
        this._bgmState = eff;
    }

    /** Continuous speed-reactive aerodynamic wind rush ramping smoothly above 13 m/s. */
    public updateSpeedWind(speed: number, airborne: boolean, sliding: boolean, diving: boolean): void {
        if (this.muted || !this._ctx || !this._masterFilter) {
            if (this._windGain && this._ctx) {
                const t = this._ctx.currentTime;
                this._windGain.gain.cancelScheduledValues(t);
                this._windGain.gain.setTargetAtTime(0.0001, t, 0.045);
            }
            return;
        }
        const excess = Math.max(0, speed - 13);
        let norm = Math.min(1, excess / 14.5);
        if (diving) norm = Math.max(norm, 0.85);
        else if (sliding && speed > 11.5) norm = Math.max(norm, Math.min(0.45, (speed - 11.5) / 14));
        if (airborne) norm = Math.min(1, norm * 1.15);

        const t = this._ctx.currentTime;
        if (norm <= 0.005) {
            if (this._windGain) {
                this._windGain.gain.cancelScheduledValues(t);
                this._windGain.gain.setTargetAtTime(0.0001, t, 0.06);
            }
            return;
        }

        if (!this._windSrc && this._windNoiseBuf) {
            const src = this._ctx.createBufferSource();
            src.buffer = this._windNoiseBuf;
            src.loop = true;
            const bp = this._ctx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.frequency.setValueAtTime(620, t);
            bp.Q.value = 1.15;
            const g = this._ctx.createGain();
            g.gain.setValueAtTime(0.0001, t);
            src.connect(bp);
            bp.connect(g);
            g.connect(this._masterFilter);
            src.start(t);
            this._windSrc = src;
            this._windFilter = bp;
            this._windGain = g;
        }
        if (this._windFilter && this._windGain) {
            const targetFreq = diving
                ? 1450 + norm * 1250
                : sliding
                  ? 480 + norm * 650
                  : (airborne ? 680 : 520) + norm * 1380;
            const targetQ = diving ? 1.8 : sliding ? 1.35 : 1.08;
            const targetGain = 0.0001 + norm * norm * (diving ? 0.145 : airborne ? 0.11 : 0.075);
            this._windFilter.frequency.setTargetAtTime(targetFreq, t, 0.055);
            this._windFilter.Q.setTargetAtTime(targetQ, t, 0.06);
            this._windGain.gain.setTargetAtTime(targetGain, t, 0.055);
        }
    }

    /** Cancel all scheduled reload audio stages cleanly on weapon swap / pause / death / dispose. */
    public cancelReload(): void {
        for (let i = 0; i < this._reloadTimers.length; i++) {
            clearTimeout(this._reloadTimers[i]);
        }
        this._reloadTimers.length = 0;
        for (let i = 0; i < this._reloadOscs.length; i++) {
            try {
                this._reloadOscs[i].stop();
                this._reloadOscs[i].disconnect();
            } catch {}
        }
        this._reloadOscs.length = 0;
    }

    /** Cleanly stop BGM/wind/wire loops, cancel timers & suspend/close AudioContext on scene teardown. */
    public dispose(): void {
        this.cancelReload();
        if (this._wireStopTimer !== null) {
            clearTimeout(this._wireStopTimer);
            this._wireStopTimer = null;
        }
        this._bank.stopLoop(this._ctx, 0);
        this._bgmLoopRequested = false;
        this._bgmState = 'muted';
        this._bgmDesiredState = 'muted';
        if (this._wireOsc) {
            try {
                this._wireOsc.stop();
                this._wireOsc.disconnect();
            } catch {}
            this._wireOsc = null;
        }
        if (this._wireFilter) {
            try {
                this._wireFilter.disconnect();
            } catch {}
            this._wireFilter = null;
        }
        if (this._wireGain) {
            try {
                this._wireGain.disconnect();
            } catch {}
            this._wireGain = null;
        }
        if (this._windSrc) {
            try {
                this._windSrc.stop();
                this._windSrc.disconnect();
            } catch {}
            this._windSrc = null;
        }
        if (this._windFilter) {
            try {
                this._windFilter.disconnect();
            } catch {}
            this._windFilter = null;
        }
        if (this._windGain) {
            try {
                this._windGain.disconnect();
            } catch {}
            this._windGain = null;
        }
        if (this._ctx) {
            const ctx = this._ctx;
            this._ctx = null;
            this._compressor = null;
            this._masterFilter = null;
            this._noiseBuf = null;
            this._windNoiseBuf = null;
            try {
                if (typeof ctx.suspend === 'function') ctx.suspend().catch(() => {});
                if (typeof ctx.close === 'function') ctx.close().catch(() => {});
            } catch {}
        }
    }

    public setAirSlowMode(active: boolean): void {
        if (this._slowMoOn === active) return;
        this._slowMoOn = active;
        if (this.muted || !this._ctx || !this._masterFilter) return;
        const t = this._ctx.currentTime;
        this._masterFilter.frequency.cancelScheduledValues(t);
        this._masterFilter.frequency.setTargetAtTime(active ? 1450 : 18000, t, 0.06);
        if (active) {
            // Subtle time-dilation sub drop on Air Bullet-Time engage!
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(190, t);
            osc.frequency.exponentialRampToValueAtTime(52, t + 0.18);
            g.gain.setValueAtTime(0.11, t);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
            osc.connect(g);
            g.connect(this._compressor ?? this._ctx.destination);
            osc.start(t);
            osc.stop(t + 0.21);
        }
    }

    public duckOnHurt(): void {
        if (this.muted || !this._ctx || !this._masterFilter) return;
        const t = this._ctx.currentTime;
        this._masterFilter.frequency.cancelScheduledValues(t);
        this._masterFilter.frequency.setValueAtTime(480, t);
        this._masterFilter.frequency.exponentialRampToValueAtTime(this._slowMoOn ? 1450 : 18000, t + 0.26);

        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(150, t);
        osc.frequency.exponentialRampToValueAtTime(44, t + 0.14);
        g.gain.setValueAtTime(0.18, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        osc.connect(g);
        g.connect(this._compressor ?? this._ctx.destination);
        osc.start(t);
        osc.stop(t + 0.18);
    }

    public playWeapon(w: FpsWeaponId, lowMag = false): void {
        if (this.muted || !this._ctx || !this._masterFilter) return;
        const t = this._ctx.currentTime;
        // Low-mag metallic dry-click warning on final 25% of magazine!
        if (lowMag) {
            const clickDest = this._compressor ?? this._masterFilter;
            const ct = t + 0.016;
            const clk = this._ctx.createOscillator();
            const cg = this._ctx.createGain();
            clk.type = 'triangle';
            clk.frequency.setValueAtTime(2950, ct);
            clk.frequency.exponentialRampToValueAtTime(1620, ct + 0.022);
            cg.gain.setValueAtTime(0.001, ct);
            cg.gain.linearRampToValueAtTime(0.092, ct + 0.002);
            cg.gain.exponentialRampToValueAtTime(0.001, ct + 0.028);
            clk.connect(cg);
            cg.connect(clickDest);
            clk.start(ct);
            clk.stop(ct + 0.032);
            if (this._noiseBuf) {
                const ns = this._ctx.createBufferSource();
                ns.buffer = this._noiseBuf;
                const hp = this._ctx.createBiquadFilter();
                hp.type = 'highpass';
                hp.frequency.setValueAtTime(5200, ct);
                const ng = this._ctx.createGain();
                ng.gain.setValueAtTime(0.078, ct);
                ng.gain.exponentialRampToValueAtTime(0.001, ct + 0.016);
                ns.connect(hp);
                hp.connect(ng);
                ng.connect(clickDest);
                ns.start(ct);
                ns.stop(ct + 0.02);
            }
        }
        // Electric arc crackle overlay on Railgun shots (always layered even when audio bank plays!)
        if (w === 'railgun') {
            const dest = this._masterFilter;
            const arcOsc = this._ctx.createOscillator();
            const arcGain = this._ctx.createGain();
            arcOsc.type = 'sawtooth';
            arcOsc.frequency.setValueAtTime(2480, t);
            arcOsc.frequency.exponentialRampToValueAtTime(520, t + 0.13);
            arcGain.gain.setValueAtTime(0.001, t);
            arcGain.gain.linearRampToValueAtTime(0.085, t + 0.004);
            arcGain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
            arcOsc.connect(arcGain);
            arcGain.connect(dest);
            arcOsc.start(t);
            arcOsc.stop(t + 0.15);
            if (this._noiseBuf) {
                const crackTimes = [0, 0.024, 0.058];
                for (let ci = 0; ci < crackTimes.length; ci++) {
                    const st = t + crackTimes[ci];
                    const src = this._ctx.createBufferSource();
                    src.buffer = this._noiseBuf;
                    const hp = this._ctx.createBiquadFilter();
                    hp.type = 'bandpass';
                    hp.frequency.setValueAtTime(5200 - ci * 1100, st);
                    hp.Q.value = 3.2;
                    const ng = this._ctx.createGain();
                    ng.gain.setValueAtTime(0.11 - ci * 0.025, st);
                    ng.gain.exponentialRampToValueAtTime(0.001, st + 0.026);
                    src.connect(hp);
                    hp.connect(ng);
                    ng.connect(dest);
                    src.start(st);
                    src.stop(st + 0.032);
                }
            }
        }
        const bankKey: AfpsSfxKey = w === 'railgun' ? 'sniper' : w;
        const vol = w === 'railgun' ? 0.64 : w === 'launcher' ? 0.62 : w === 'sniper' ? 0.56 : w === 'shotgun' ? 0.58 : w === 'smg' ? 0.38 : 0.44;
        const rate = w === 'railgun' ? 1.32 : w === 'smg' ? 1.12 : 1.0;
        // Subtle +-3.5% pitch randomization so automatic & rapid gunshots stay organic and alive!
        if (this._bank.play(this._ctx, this._masterFilter, bankKey, vol, rate, 0.035)) {
            // Layer subtle sub-transient chest-kick under heavy .m4a shots (shotgun / sniper / launcher)!
            if (w === 'shotgun' || w === 'sniper' || w === 'launcher') {
                const sub = this._ctx.createOscillator();
                const sg = this._ctx.createGain();
                sub.type = 'sine';
                const fStart = w === 'launcher' ? 98 : w === 'sniper' ? 138 : 118;
                const fEnd = w === 'launcher' ? 30 : w === 'sniper' ? 42 : 36;
                const sDur = w === 'launcher' ? 0.16 : 0.125;
                sub.frequency.setValueAtTime(fStart, t);
                sub.frequency.exponentialRampToValueAtTime(fEnd, t + sDur);
                sg.gain.setValueAtTime(w === 'launcher' ? 0.18 : 0.155, t);
                sg.gain.exponentialRampToValueAtTime(0.001, t + sDur + 0.01);
                sub.connect(sg);
                sg.connect(this._masterFilter);
                sub.start(t);
                sub.stop(t + sDur + 0.02);
            }
            return;
        }
        const jitter = 0.965 + Math.random() * 0.07;

        // Layer 1: Punch body
        const osc = this._ctx.createOscillator();
        const g1 = this._ctx.createGain();
        osc.type = w === 'sniper' ? 'sawtooth' : w === 'shotgun' ? 'square' : w === 'launcher' ? 'sine' : 'triangle';
        const f0 = (w === 'sniper' ? 580 : w === 'smg' ? 320 : w === 'launcher' ? 135 : w === 'shotgun' ? 148 : 210) * jitter;
        const dur = w === 'sniper' ? 0.21 : w === 'launcher' ? 0.24 : w === 'shotgun' ? 0.16 : w === 'smg' ? 0.052 : 0.068;
        osc.frequency.setValueAtTime(f0, t);
        osc.frequency.exponentialRampToValueAtTime(w === 'launcher' ? 36 : 42, t + dur);
        g1.gain.setValueAtTime(w === 'launcher' ? 0.26 : w === 'sniper' ? 0.2 : w === 'shotgun' ? 0.22 : 0.14, t);
        g1.gain.exponentialRampToValueAtTime(0.001, t + dur + 0.01);
        osc.connect(g1);
        g1.connect(this._masterFilter);
        osc.start(t);
        osc.stop(t + dur + 0.02);

        // Layer 1B: Railgun electromagnetic harmonic whine (Sniper) or sub-kick (Shotgun)
        if (w === 'sniper' || w === 'shotgun') {
            const sub = this._ctx.createOscillator();
            const sg = this._ctx.createGain();
            sub.type = 'sine';
            if (w === 'sniper') {
                sub.frequency.setValueAtTime(1650 * jitter, t);
                sub.frequency.exponentialRampToValueAtTime(280, t + 0.22);
                sg.gain.setValueAtTime(0.09, t);
                sg.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
            } else {
                sub.frequency.setValueAtTime(105, t);
                sub.frequency.exponentialRampToValueAtTime(34, t + 0.14);
                sg.gain.setValueAtTime(0.18, t);
                sg.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
            }
            sub.connect(sg);
            sg.connect(this._masterFilter);
            sub.start(t);
            sub.stop(t + 0.25);
        }

        // Layer 2: Crisp tactical transient crack
        if (this._noiseBuf) {
            const src = this._ctx.createBufferSource();
            src.buffer = this._noiseBuf;
            const bp = this._ctx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.frequency.setValueAtTime((w === 'sniper' ? 4400 : w === 'shotgun' ? 1900 : 3400) * jitter, t);
            bp.Q.value = w === 'shotgun' ? 0.85 : 1.8;
            const g2 = this._ctx.createGain();
            g2.gain.setValueAtTime(w === 'shotgun' ? 0.22 : 0.15, t);
            g2.gain.exponentialRampToValueAtTime(0.001, t + (w === 'shotgun' ? 0.11 : 0.04));
            src.connect(bp);
            bp.connect(g2);
            g2.connect(this._masterFilter);
            src.start(t);
            src.stop(t + 0.13);
        }
    }

    public playReload(durationSec = 1.4): void {
        this.cancelReload();
        if (this.muted || !this._ctx || !this._masterFilter) return;
        const dur = Math.max(0.28, Math.min(2.6, durationSec));
        const seatMs = Math.round(dur * 440);
        const rackMs = Math.round(dur * 780);
        if (this._bank.play(this._ctx, this._masterFilter, 'reload', 0.44, 0.92, 0.03)) {
            const ctx = this._ctx;
            const dest = this._masterFilter;
            const t1 = setTimeout(() => {
                const idx = this._reloadTimers.indexOf(t1);
                if (idx >= 0) this._reloadTimers.splice(idx, 1);
                if (!this.muted && this._ctx === ctx) this._bank.play(ctx, dest, 'reload', 0.48, 1.06, 0.03);
            }, seatMs);
            const t2 = setTimeout(() => {
                const idx = this._reloadTimers.indexOf(t2);
                if (idx >= 0) this._reloadTimers.splice(idx, 1);
                if (!this.muted && this._ctx === ctx) this._bank.play(ctx, dest, 'reload', 0.46, 1.26, 0.025);
            }, rackMs);
            this._reloadTimers.push(t1, t2);
            return;
        }
        const t = this._ctx.currentTime;
        const stages: ReadonlyArray<{ off: number; f0: number; f1: number; amp: number }> = [
            { off: 0, f0: 360, f1: 240, amp: 0.08 },
            { off: dur * 0.44, f0: 290, f1: 420, amp: 0.095 },
            { off: dur * 0.78, f0: 540, f1: 790, amp: 0.09 },
        ];
        for (let i = 0; i < stages.length; i++) {
            const s = stages[i];
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = 'triangle';
            const st = t + s.off;
            osc.frequency.setValueAtTime(s.f0, st);
            osc.frequency.exponentialRampToValueAtTime(s.f1, st + 0.048);
            g.gain.setValueAtTime(s.amp, st);
            g.gain.exponentialRampToValueAtTime(0.001, st + 0.06);
            osc.connect(g);
            g.connect(this._masterFilter);
            this._reloadOscs.push(osc);
            osc.onended = () => {
                const idx = this._reloadOscs.indexOf(osc);
                if (idx >= 0) this._reloadOscs.splice(idx, 1);
            };
            osc.start(st);
            osc.stop(st + 0.065);
        }
    }

    /** ComfyUI Studio parkour boot wall-kick + upward snap foley. */
    public playWallKick(): void {
        if (this.muted || !this._ctx || !this._masterFilter) return;
        if (this._bank.play(this._ctx, this._masterFilter, 'wall_kick', 0.56, 1.0, 0.05)) {
            return;
        }
        const t = this._ctx.currentTime;
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(175, t);
        osc.frequency.exponentialRampToValueAtTime(64, t + 0.085);
        g.gain.setValueAtTime(0.18, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
        osc.connect(g);
        g.connect(this._masterFilter);
        osc.start(t);
        osc.stop(t + 0.105);
        if (this._noiseBuf) {
            const src = this._ctx.createBufferSource();
            src.buffer = this._noiseBuf;
            const bp = this._ctx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.frequency.setValueAtTime(950, t);
            bp.frequency.exponentialRampToValueAtTime(2900, t + 0.11);
            bp.Q.value = 1.6;
            const ng = this._ctx.createGain();
            ng.gain.setValueAtTime(0.14, t);
            ng.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
            src.connect(bp);
            bp.connect(ng);
            ng.connect(this._masterFilter);
            src.start(t);
            src.stop(t + 0.13);
        }
    }

    /** ComfyUI Studio metallic knee-slide & aerodynamic rush foley. */
    public playSlide(): void {
        if (this.muted || !this._ctx || !this._masterFilter) return;
        if (this._bank.play(this._ctx, this._masterFilter, 'slide_whoosh', 0.54, 1.0, 0.05)) {
            return;
        }
        const t = this._ctx.currentTime;
        if (this._noiseBuf) {
            const src = this._ctx.createBufferSource();
            src.buffer = this._noiseBuf;
            const bp = this._ctx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.frequency.setValueAtTime(1950, t);
            bp.frequency.exponentialRampToValueAtTime(620, t + 0.22);
            bp.Q.value = 1.3;
            const ng = this._ctx.createGain();
            ng.gain.setValueAtTime(0.001, t);
            ng.gain.linearRampToValueAtTime(0.16, t + 0.028);
            ng.gain.exponentialRampToValueAtTime(0.001, t + 0.23);
            src.connect(bp);
            bp.connect(ng);
            ng.connect(this._masterFilter);
            src.start(t);
            src.stop(t + 0.24);
        }
        const scrape = this._ctx.createOscillator();
        const sg = this._ctx.createGain();
        scrape.type = 'triangle';
        scrape.frequency.setValueAtTime(520, t);
        scrape.frequency.exponentialRampToValueAtTime(220, t + 0.18);
        sg.gain.setValueAtTime(0.055, t);
        sg.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
        scrape.connect(sg);
        sg.connect(this._masterFilter);
        scrape.start(t);
        scrape.stop(t + 0.2);
    }

    /** ComfyUI Studio pneumatic energy jump-pad launch foley. */
    public playJumpPad(): void {
        if (this.muted || !this._ctx || !this._masterFilter) return;
        if (this._bank.play(this._ctx, this._masterFilter, 'jump_pad', 0.60, 1.0, 0.04)) {
            return;
        }
        const t = this._ctx.currentTime;
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(115, t);
        osc.frequency.exponentialRampToValueAtTime(760, t + 0.22);
        g.gain.setValueAtTime(0.20, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        osc.connect(g);
        g.connect(this._masterFilter);
        osc.start(t);
        osc.stop(t + 0.25);
        if (this._noiseBuf) {
            const src = this._ctx.createBufferSource();
            src.buffer = this._noiseBuf;
            const bp = this._ctx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.frequency.setValueAtTime(520, t);
            bp.frequency.exponentialRampToValueAtTime(3400, t + 0.2);
            bp.Q.value = 1.4;
            const ng = this._ctx.createGain();
            ng.gain.setValueAtTime(0.15, t);
            ng.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
            src.connect(bp);
            bp.connect(ng);
            ng.connect(this._masterFilter);
            src.start(t);
            src.stop(t + 0.23);
        }
    }

    /** Crisp 2-stage mechanical weapon-handling draw & lock clack tailored by weapon weight. */
    public playWeaponSwap(w: FpsWeaponId): void {
        if (this.muted || !this._ctx || !this._masterFilter) return;
        const t = this._ctx.currentTime;
        const heavy = w === 'shotgun' || w === 'sniper' || w === 'launcher' || w === 'railgun';
        const baseFreq = heavy ? 340 : 540;
        const lockFreq = heavy ? 680 : 1040;
        const stages: ReadonlyArray<{ off: number; f0: number; f1: number; amp: number; dur: number }> = [
            { off: 0, f0: baseFreq, f1: baseFreq * 0.68, amp: heavy ? 0.09 : 0.068, dur: 0.036 },
            { off: 0.052, f0: lockFreq, f1: lockFreq * 1.32, amp: heavy ? 0.082 : 0.062, dur: 0.032 },
        ];
        for (let i = 0; i < stages.length; i++) {
            const s = stages[i];
            const st = t + s.off;
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = i === 0 ? 'triangle' : 'square';
            osc.frequency.setValueAtTime(s.f0, st);
            osc.frequency.exponentialRampToValueAtTime(s.f1, st + s.dur);
            g.gain.setValueAtTime(s.amp, st);
            g.gain.exponentialRampToValueAtTime(0.001, st + s.dur + 0.006);
            osc.connect(g);
            g.connect(this._masterFilter);
            osc.start(st);
            osc.stop(st + s.dur + 0.01);
        }
        if (this._noiseBuf) {
            const ns = this._ctx.createBufferSource();
            ns.buffer = this._noiseBuf;
            const bp = this._ctx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.frequency.setValueAtTime(heavy ? 2400 : 3800, t + 0.048);
            bp.Q.value = 2.6;
            const ng = this._ctx.createGain();
            ng.gain.setValueAtTime(0.08, t + 0.048);
            ng.gain.exponentialRampToValueAtTime(0.001, t + 0.078);
            ns.connect(bp);
            bp.connect(ng);
            ng.connect(this._masterFilter);
            ns.start(t + 0.048);
            ns.stop(t + 0.084);
        }
    }

    /** Crisp mechanical Shotgun pump rack or Sniper bolt-action cycle synced to viewmodel animation. */
    public playActionCycle(kind: 'pump' | 'bolt'): void {
        if (this.muted || !this._ctx || !this._masterFilter) return;
        const t = this._ctx.currentTime;
        const steps: ReadonlyArray<{ off: number; f0: number; f1: number; bpFreq: number; amp: number }> =
            kind === 'pump'
                ? [
                      { off: 0, f0: 290, f1: 180, bpFreq: 1850, amp: 0.11 },
                      { off: 0.095, f0: 220, f1: 390, bpFreq: 2550, amp: 0.125 },
                  ]
                : [
                      { off: 0, f0: 760, f1: 1180, bpFreq: 3800, amp: 0.085 },
                      { off: 0.075, f0: 620, f1: 420, bpFreq: 2900, amp: 0.09 },
                      { off: 0.165, f0: 540, f1: 980, bpFreq: 4200, amp: 0.095 },
                  ];
        for (let i = 0; i < steps.length; i++) {
            const s = steps[i];
            const st = t + s.off;
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(s.f0, st);
            osc.frequency.exponentialRampToValueAtTime(s.f1, st + 0.042);
            g.gain.setValueAtTime(s.amp, st);
            g.gain.exponentialRampToValueAtTime(0.001, st + 0.052);
            osc.connect(g);
            g.connect(this._masterFilter);
            osc.start(st);
            osc.stop(st + 0.058);
            if (this._noiseBuf) {
                const ns = this._ctx.createBufferSource();
                ns.buffer = this._noiseBuf;
                const bp = this._ctx.createBiquadFilter();
                bp.type = 'bandpass';
                bp.frequency.setValueAtTime(s.bpFreq, st);
                bp.Q.value = 2.8;
                const ng = this._ctx.createGain();
                ng.gain.setValueAtTime(s.amp * 0.9, st);
                ng.gain.exponentialRampToValueAtTime(0.001, st + 0.036);
                ns.connect(bp);
                bp.connect(ng);
                ng.connect(this._masterFilter);
                ns.start(st);
                ns.stop(st + 0.042);
            }
        }
    }

    /** Crisp ascending harmonic chime on Aerial / Wall-Run / Grapple-Vault Kills (+⚡ Grapple Refund!). */
    public playAirKillChime(): void {
        if (this.muted || !this._ctx) return;
        const t = this._ctx.currentTime;
        const dest = this._compressor ?? this._masterFilter ?? this._ctx.destination;
        const notes = [1046.5, 1318.51, 1567.98, 2093.0];
        for (let i = 0; i < notes.length; i++) {
            const st = t + i * 0.032;
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = i === notes.length - 1 ? 'sine' : 'triangle';
            osc.frequency.setValueAtTime(notes[i], st);
            osc.frequency.exponentialRampToValueAtTime(notes[i] * 1.015, st + 0.14);
            g.gain.setValueAtTime(0.001, st);
            g.gain.linearRampToValueAtTime(i === notes.length - 1 ? 0.088 : 0.064, st + 0.004);
            g.gain.exponentialRampToValueAtTime(0.001, st + 0.155);
            osc.connect(g);
            g.connect(dest);
            osc.start(st);
            osc.stop(st + 0.165);
        }
    }

    public playExplosion(): void {
        if (this.muted || !this._ctx || !this._masterFilter) return;
        if (this._bank.play(this._ctx, this._masterFilter, 'explosion', 0.68, 1.0, 0.07)) {
            return;
        }
        const t = this._ctx.currentTime;
        const osc = this._ctx.createOscillator();
        const g1 = this._ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(125, t);
        osc.frequency.exponentialRampToValueAtTime(26, t + 0.36);
        g1.gain.setValueAtTime(0.28, t);
        g1.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
        osc.connect(g1);
        g1.connect(this._masterFilter);
        osc.start(t);
        osc.stop(t + 0.42);
        if (this._noiseBuf) {
            const src = this._ctx.createBufferSource();
            src.buffer = this._noiseBuf;
            const lp = this._ctx.createBiquadFilter();
            lp.type = 'lowpass';
            lp.frequency.setValueAtTime(1450, t);
            const g2 = this._ctx.createGain();
            g2.gain.setValueAtTime(0.24, t);
            g2.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
            src.connect(lp);
            lp.connect(g2);
            g2.connect(this._masterFilter);
            src.start(t);
            src.stop(t + 0.26);
        }
    }

    public playMelee(): void {
        if (this.muted || !this._ctx || !this._masterFilter) return;
        if (this._bank.play(this._ctx, this._masterFilter, 'melee', 0.56, 1.0, 0.06)) {
            return;
        }
        const t = this._ctx.currentTime;
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(300, t);
        osc.frequency.exponentialRampToValueAtTime(75, t + 0.11);
        g.gain.setValueAtTime(0.16, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
        osc.connect(g);
        g.connect(this._masterFilter);
        osc.start(t);
        osc.stop(t + 0.13);
    }

    public playGrapple(): void {
        if (this.muted || !this._ctx || !this._masterFilter) return;
        const t = this._ctx.currentTime;
        // Crisp mechanical winch latch clack transient (always layered for instant tactile bite!)
        const latch = this._ctx.createOscillator();
        const gl = this._ctx.createGain();
        latch.type = 'square';
        latch.frequency.setValueAtTime(920, t);
        latch.frequency.exponentialRampToValueAtTime(410, t + 0.032);
        gl.gain.setValueAtTime(0.095, t);
        gl.gain.exponentialRampToValueAtTime(0.001, t + 0.038);
        latch.connect(gl);
        gl.connect(this._masterFilter);
        latch.start(t);
        latch.stop(t + 0.042);

        if (this._noiseBuf) {
            const snap = this._ctx.createBufferSource();
            snap.buffer = this._noiseBuf;
            const bp = this._ctx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.frequency.setValueAtTime(3400, t);
            bp.Q.value = 2.4;
            const ng = this._ctx.createGain();
            ng.gain.setValueAtTime(0.085, t);
            ng.gain.exponentialRampToValueAtTime(0.001, t + 0.024);
            snap.connect(bp);
            bp.connect(ng);
            ng.connect(this._masterFilter);
            snap.start(t);
            snap.stop(t + 0.028);
        }

        if (this._bank.play(this._ctx, this._masterFilter, 'grapple', 0.54, 1.04, 0.04)) {
            return;
        }

        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(440, t + 0.02);
        osc.frequency.exponentialRampToValueAtTime(1420, t + 0.16);
        g.gain.setValueAtTime(0.13, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
        osc.connect(g);
        g.connect(this._masterFilter);
        osc.start(t + 0.02);
        osc.stop(t + 0.19);
    }

    /** Subtle continuous rising wire-tension pitch proportional to grapple swing speed! */
    public updateGrappleTension(active: boolean, speed: number): void {
        if (!active || this.muted || !this._ctx || !this._masterFilter) {
            if (this._wireGain && this._ctx) {
                const t = this._ctx.currentTime;
                this._wireGain.gain.cancelScheduledValues(t);
                this._wireGain.gain.setTargetAtTime(0.0001, t, 0.03);
            }
            if (this._wireOsc && this._ctx) {
                const osc = this._wireOsc;
                const gain = this._wireGain;
                const filt = this._wireFilter;
                this._wireOsc = null;
                this._wireGain = null;
                this._wireFilter = null;
                try {
                    osc.stop(this._ctx.currentTime + 0.09);
                } catch {}
                if (this._wireStopTimer !== null) clearTimeout(this._wireStopTimer);
                this._wireStopTimer = setTimeout(() => {
                    this._wireStopTimer = null;
                    try {
                        osc.disconnect();
                        filt?.disconnect();
                        gain?.disconnect();
                    } catch {}
                }, 130);
            }
            return;
        }
        const t = this._ctx.currentTime;
        const speedNorm = Math.max(0, Math.min(1, speed / 23));
        const targetFreq = 290 + speedNorm * 490;
        const targetGain = 0.016 + speedNorm * 0.032;
        if (!this._wireOsc) {
            const osc = this._ctx.createOscillator();
            const bp = this._ctx.createBiquadFilter();
            const g = this._ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(targetFreq, t);
            bp.type = 'bandpass';
            bp.frequency.setValueAtTime(targetFreq * 2.1, t);
            bp.Q.value = 3.6;
            g.gain.setValueAtTime(0.001, t);
            g.gain.setTargetAtTime(targetGain, t, 0.035);
            osc.connect(bp);
            bp.connect(g);
            g.connect(this._masterFilter);
            osc.start(t);
            this._wireOsc = osc;
            this._wireFilter = bp;
            this._wireGain = g;
        } else if (this._wireFilter && this._wireGain) {
            this._wireOsc.frequency.setTargetAtTime(targetFreq, t, 0.04);
            this._wireFilter.frequency.setTargetAtTime(targetFreq * 2.1, t, 0.04);
            this._wireGain.gain.setTargetAtTime(targetGain, t, 0.04);
        }
    }

    /** Exhilarating upward wind-rush whoosh SFX when sling-vaulting off a grapple into mid-air! */
    public playSlingVault(): void {
        if (this.muted || !this._ctx || !this._masterFilter) return;
        const t = this._ctx.currentTime;
        const dest = this._masterFilter;

        if (this._noiseBuf) {
            const src = this._ctx.createBufferSource();
            src.buffer = this._noiseBuf;
            const bp = this._ctx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.frequency.setValueAtTime(420, t);
            bp.frequency.exponentialRampToValueAtTime(2350, t + 0.21);
            bp.Q.value = 1.6;
            const g = this._ctx.createGain();
            g.gain.setValueAtTime(0.001, t);
            g.gain.linearRampToValueAtTime(0.16, t + 0.045);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.23);
            src.connect(bp);
            bp.connect(g);
            g.connect(dest);
            src.start(t);
            src.stop(t + 0.245);
        }

        const lift = this._ctx.createOscillator();
        const lg = this._ctx.createGain();
        lift.type = 'sine';
        lift.frequency.setValueAtTime(320, t);
        lift.frequency.exponentialRampToValueAtTime(680, t + 0.16);
        lg.gain.setValueAtTime(0.001, t);
        lg.gain.linearRampToValueAtTime(0.058, t + 0.025);
        lg.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
        lift.connect(lg);
        lg.connect(dest);
        lift.start(t);
        lift.stop(t + 0.195);
    }

    public playHit(kill: boolean, headshot = false, multiKillCount = 1, weapon?: FpsWeaponId): void {
        if (this.muted || !this._ctx || !this._masterFilter) return;
        const t = this._ctx.currentTime;
        const dest = this._compressor ?? this._masterFilter;
        // Ascending pentatonic scale across rapid kills (1 -> 2 -> 3 -> 4 -> 5+): C, D, E, G, A, C'
        const pentaScale = [1.0, 1.1225, 1.2599, 1.4983, 1.6818, 2.0];
        const penta = pentaScale[Math.max(0, Math.min(pentaScale.length - 1, multiKillCount - 1))];

        let bankPlayed = false;
        if (kill || headshot) {
            const bankRate = Math.min(1.85, (kill ? 0.96 * penta : 1.18));
            bankPlayed = this._bank.play(this._ctx, this._masterFilter, 'hit_kill', kill ? 0.48 : 0.34, bankRate, 0.025);
        }

        // Musical ascending pentatonic kill-confirm chime + ALWAYS unmasked weighty sub-bass kill thump!
        if (kill) {
            const notes = [587.33 * penta, 880 * penta];
            for (let i = 0; i < notes.length; i++) {
                const osc = this._ctx.createOscillator();
                const g = this._ctx.createGain();
                osc.type = i === 0 ? 'triangle' : 'sine';
                const st = t + i * 0.028;
                osc.frequency.setValueAtTime(notes[i], st);
                osc.frequency.exponentialRampToValueAtTime(notes[i] * 1.03, st + 0.11);
                g.gain.setValueAtTime(0.001, st);
                g.gain.linearRampToValueAtTime(i === 0 ? 0.095 : 0.068, st + 0.004);
                g.gain.exponentialRampToValueAtTime(0.001, st + 0.125);
                osc.connect(g);
                g.connect(dest);
                osc.start(st);
                osc.stop(st + 0.135);
            }
            // Unmasked 145Hz -> 46Hz sub-bass kill thump (always fires BEFORE bankPlayed early return!)
            const sub = this._ctx.createOscillator();
            const gs = this._ctx.createGain();
            sub.type = 'sine';
            sub.frequency.setValueAtTime(145, t);
            sub.frequency.exponentialRampToValueAtTime(46, t + 0.125);
            gs.gain.setValueAtTime(0.21, t);
            gs.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
            sub.connect(gs);
            gs.connect(dest);
            sub.start(t);
            sub.stop(t + 0.15);
        }

        // Sharp metallic helmet-crack transient + crisp golden "PING!" harmonic bell overlay on headshots!
        if (headshot) {
            const crack = this._ctx.createOscillator();
            const cg = this._ctx.createGain();
            crack.type = 'sawtooth';
            crack.frequency.setValueAtTime(3400, t);
            crack.frequency.exponentialRampToValueAtTime(1120, t + 0.026);
            cg.gain.setValueAtTime(0.095, t);
            cg.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
            crack.connect(cg);
            cg.connect(dest);
            crack.start(t);
            crack.stop(t + 0.034);
            if (this._noiseBuf) {
                const nSrc = this._ctx.createBufferSource();
                nSrc.buffer = this._noiseBuf;
                const bp = this._ctx.createBiquadFilter();
                bp.type = 'bandpass';
                bp.frequency.setValueAtTime(5200, t);
                bp.Q.value = 3.4;
                const ng = this._ctx.createGain();
                ng.gain.setValueAtTime(0.12, t);
                ng.gain.exponentialRampToValueAtTime(0.001, t + 0.024);
                nSrc.connect(bp);
                bp.connect(ng);
                ng.connect(dest);
                nSrc.start(t);
                nSrc.stop(t + 0.03);
            }
            const pingFreqs = kill ? [2093, 3136, 4186] : [1760, 2637];
            const pingDur = kill ? 0.19 : 0.11;
            for (let i = 0; i < pingFreqs.length; i++) {
                const bell = this._ctx.createOscillator();
                const bg = this._ctx.createGain();
                bell.type = 'sine';
                bell.frequency.setValueAtTime(pingFreqs[i], t);
                bell.frequency.exponentialRampToValueAtTime(pingFreqs[i] * 0.992, t + pingDur);
                const amp = (kill ? 0.095 : 0.062) / (i + 1);
                bg.gain.setValueAtTime(0.001, t);
                bg.gain.linearRampToValueAtTime(amp, t + 0.002);
                bg.gain.exponentialRampToValueAtTime(0.001, t + pingDur);
                bell.connect(bg);
                bg.connect(dest);
                bell.start(t);
                bell.stop(t + pingDur + 0.012);
            }
        }

        if (bankPlayed) return;

        // Weapon-distinct body-hit tones so shotgun meat, railgun snap, SMG tick, and launcher thud feel unmistakable!
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        let f0 = kill ? 1040 * penta : headshot ? 940 : 680;
        let f1 = f0 * (kill ? 1.38 : 1.25);
        let dur = kill ? 0.12 : 0.065;
        let amp = kill ? 0.14 : 0.095;
        osc.type = headshot ? 'triangle' : 'sine';
        if (!kill && !headshot) {
            if (weapon === 'shotgun') {
                osc.type = 'triangle';
                f0 = 360;
                f1 = 175;
                dur = 0.075;
                amp = 0.125;
            } else if (weapon === 'sniper' || weapon === 'railgun') {
                osc.type = 'sawtooth';
                f0 = 1140;
                f1 = 1520;
                dur = 0.082;
                amp = 0.105;
            } else if (weapon === 'smg') {
                osc.type = 'sine';
                f0 = 840;
                f1 = 1020;
                dur = 0.044;
                amp = 0.08;
            } else if (weapon === 'launcher') {
                osc.type = 'triangle';
                f0 = 250;
                f1 = 105;
                dur = 0.09;
                amp = 0.13;
            }
        }
        osc.frequency.setValueAtTime(f0, t);
        osc.frequency.exponentialRampToValueAtTime(f1, t + dur);
        g.gain.setValueAtTime(amp, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur + 0.005);
        osc.connect(g);
        g.connect(this._masterFilter);
        osc.start(t);
        osc.stop(t + dur + 0.015);
    }

    public playSiphon(): void {
        if (this.muted || !this._ctx || !this._masterFilter) return;
        if (this._bank.play(this._ctx, this._masterFilter, 'siphon', 0.36, 1.38, 0.04)) {
            return;
        }
        const t = this._ctx.currentTime;
        const freqs = [587, 880];
        for (let i = 0; i < freqs.length; i++) {
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = 'sine';
            const st = t + i * 0.055;
            osc.frequency.setValueAtTime(freqs[i], st);
            osc.frequency.exponentialRampToValueAtTime(freqs[i] * 1.18, st + 0.1);
            g.gain.setValueAtTime(0.09, st);
            g.gain.exponentialRampToValueAtTime(0.001, st + 0.12);
            osc.connect(g);
            g.connect(this._masterFilter);
            osc.start(st);
            osc.stop(st + 0.13);
        }
    }

    public playStyleRankUp(rankTier: number): void {
        if (this.muted || !this._ctx || !this._masterFilter) return;
        const rate = Math.min(1.45, 0.92 + rankTier * 0.08);
        const played = this._bank.play(this._ctx, this._masterFilter, 'rank_up', 0.36, rate, 0.02);
        const t = this._ctx.currentTime;
        const dest = this._compressor ?? this._masterFilter;
        const base = 523.25 * Math.pow(1.08, Math.min(7, rankTier));
        const chord = [base, base * 1.25, base * 1.5];
        for (let i = 0; i < chord.length; i++) {
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = 'triangle';
            const st = t + i * 0.036;
            osc.frequency.setValueAtTime(chord[i], st);
            g.gain.setValueAtTime(0.001, st);
            g.gain.linearRampToValueAtTime(played ? 0.055 : 0.085, st + 0.004);
            g.gain.exponentialRampToValueAtTime(0.001, st + 0.16);
            osc.connect(g);
            g.connect(dest);
            osc.start(st);
            osc.stop(st + 0.18);
        }
    }

    public playShieldClank(): void {
        if (this.muted || !this._ctx || !this._masterFilter) return;
        if (this._bank.play(this._ctx, this._masterFilter, 'shield', 0.52, 1.0, 0.08)) {
            return;
        }
        const t = this._ctx.currentTime;
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(360, t);
        osc.frequency.exponentialRampToValueAtTime(160, t + 0.06);
        g.gain.setValueAtTime(0.09, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
        osc.connect(g);
        g.connect(this._masterFilter);
        osc.start(t);
        osc.stop(t + 0.08);
    }

    /** Crystalline hex-energy Riot Shield glass shatter SFX! */
    public playShieldBreak(): void {
        if (this.muted || !this._ctx) return;
        const t = this._ctx.currentTime;
        const dest = this._compressor ?? this._masterFilter ?? this._ctx.destination;
        // Energy-field collapse pop
        const pop = this._ctx.createOscillator();
        const pg = this._ctx.createGain();
        pop.type = 'sawtooth';
        pop.frequency.setValueAtTime(260, t);
        pop.frequency.exponentialRampToValueAtTime(54, t + 0.14);
        pg.gain.setValueAtTime(0.15, t);
        pg.gain.exponentialRampToValueAtTime(0.001, t + 0.155);
        pop.connect(pg);
        pg.connect(dest);
        pop.start(t);
        pop.stop(t + 0.165);

        // Staggered glass shard high-frequency crystalline pings
        const shards = [
            { off: 0.0, f: 2680, dur: 0.13, amp: 0.085 },
            { off: 0.018, f: 3580, dur: 0.12, amp: 0.075 },
            { off: 0.036, f: 4520, dur: 0.11, amp: 0.065 },
            { off: 0.058, f: 5640, dur: 0.095, amp: 0.05 },
        ];
        for (let i = 0; i < shards.length; i++) {
            const sh = shards[i];
            const st = t + sh.off;
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = i % 2 === 0 ? 'triangle' : 'sine';
            osc.frequency.setValueAtTime(sh.f, st);
            osc.frequency.exponentialRampToValueAtTime(sh.f * 0.78, st + sh.dur);
            g.gain.setValueAtTime(0.001, st);
            g.gain.linearRampToValueAtTime(sh.amp, st + 0.003);
            g.gain.exponentialRampToValueAtTime(0.001, st + sh.dur);
            osc.connect(g);
            g.connect(dest);
            osc.start(st);
            osc.stop(st + sh.dur + 0.012);
        }

        // Crisp high-pass glass shatter noise spray
        if (this._noiseBuf) {
            const src = this._ctx.createBufferSource();
            src.buffer = this._noiseBuf;
            const hp = this._ctx.createBiquadFilter();
            hp.type = 'highpass';
            hp.frequency.setValueAtTime(3200, t);
            const ng = this._ctx.createGain();
            ng.gain.setValueAtTime(0.16, t);
            ng.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
            src.connect(hp);
            hp.connect(ng);
            ng.connect(dest);
            src.start(t);
            src.stop(t + 0.2);
        }
    }

    /** Tactile velocity-scaled landing impact thud + crisp boot-scuff transient. */
    public playLand(impactSpeed: number): void {
        if (this.muted || !this._ctx || !this._masterFilter) return;
        const t = this._ctx.currentTime;
        const norm = Math.max(0.15, Math.min(1, (impactSpeed - 4.5) / 18));

        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(88 + norm * 32, t);
        osc.frequency.exponentialRampToValueAtTime(34, t + 0.085);
        g.gain.setValueAtTime(0.055 + norm * 0.125, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
        osc.connect(g);
        g.connect(this._masterFilter);
        osc.start(t);
        osc.stop(t + 0.105);

        if (this._noiseBuf) {
            const src = this._ctx.createBufferSource();
            src.buffer = this._noiseBuf;
            const lp = this._ctx.createBiquadFilter();
            lp.type = 'lowpass';
            lp.frequency.setValueAtTime(620 + norm * 480, t);
            const ng = this._ctx.createGain();
            ng.gain.setValueAtTime(0.035 + norm * 0.075, t);
            ng.gain.exponentialRampToValueAtTime(0.001, t + 0.048);
            src.connect(lp);
            lp.connect(ng);
            ng.connect(this._masterFilter);
            src.start(t);
            src.stop(t + 0.055);
        }
    }

    /** ULTRAKILL-style high metallic Parry bell ring (cuts cleanly through Air Bullet-Time!). */
    public playParryBell(): void {
        if (this.muted || !this._ctx) return;
        const dest = this._compressor ?? this._masterFilter ?? this._ctx.destination;
        const t = this._ctx.currentTime;
        const partials: ReadonlyArray<{ f: number; dur: number; amp: number }> = [
            { f: 1480, dur: 0.36, amp: 0.14 },
            { f: 2217, dur: 0.28, amp: 0.10 },
            { f: 3320, dur: 0.20, amp: 0.07 },
        ];
        for (let i = 0; i < partials.length; i++) {
            const p = partials[i];
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = i === 0 ? 'triangle' : 'sine';
            osc.frequency.setValueAtTime(p.f, t);
            osc.frequency.exponentialRampToValueAtTime(p.f * 0.985, t + p.dur);
            g.gain.setValueAtTime(0.001, t);
            g.gain.linearRampToValueAtTime(p.amp, t + 0.003);
            g.gain.exponentialRampToValueAtTime(0.001, t + p.dur);
            osc.connect(g);
            g.connect(dest);
            osc.start(t);
            osc.stop(t + p.dur + 0.015);
        }
        // Tight sub-impact punch underneath the metallic bell
        const punch = this._ctx.createOscillator();
        const pg = this._ctx.createGain();
        punch.type = 'sine';
        punch.frequency.setValueAtTime(195, t);
        punch.frequency.exponentialRampToValueAtTime(58, t + 0.09);
        pg.gain.setValueAtTime(0.18, t);
        pg.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
        punch.connect(pg);
        pg.connect(dest);
        punch.start(t);
        punch.stop(t + 0.11);

        if (this._noiseBuf) {
            const src = this._ctx.createBufferSource();
            src.buffer = this._noiseBuf;
            const bp = this._ctx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.frequency.setValueAtTime(4200, t);
            bp.Q.value = 3.2;
            const ng = this._ctx.createGain();
            ng.gain.setValueAtTime(0.11, t);
            ng.gain.exponentialRampToValueAtTime(0.001, t + 0.032);
            src.connect(bp);
            bp.connect(ng);
            ng.connect(dest);
            src.start(t);
            src.stop(t + 0.04);
        }
    }

    /** Subtle Sniper lock-on laser whine OR deep Boss slam charge-up telegraph cue. */
    public playTelegraphWarn(isBoss: boolean): void {
        if (this.muted || !this._ctx || !this._masterFilter) return;
        const t = this._ctx.currentTime;
        if (isBoss) {
            const osc = this._ctx.createOscillator();
            const lp = this._ctx.createBiquadFilter();
            const g = this._ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(135, t);
            osc.frequency.exponentialRampToValueAtTime(340, t + 0.38);
            lp.type = 'lowpass';
            lp.frequency.setValueAtTime(680, t);
            g.gain.setValueAtTime(0.001, t);
            g.gain.linearRampToValueAtTime(0.095, t + 0.05);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
            osc.connect(lp);
            lp.connect(g);
            g.connect(this._masterFilter);
            osc.start(t);
            osc.stop(t + 0.44);
        } else {
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(740, t);
            osc.frequency.exponentialRampToValueAtTime(1380, t + 0.24);
            g.gain.setValueAtTime(0.001, t);
            g.gain.linearRampToValueAtTime(0.052, t + 0.035);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.27);
            osc.connect(g);
            g.connect(this._masterFilter);
            osc.start(t);
            osc.stop(t + 0.29);
        }
    }
}
