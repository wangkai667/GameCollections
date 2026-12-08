/**
 * Pure TypeScript 3D top-down twin-stick simulation for Sustainable Single-Player Edition:
 * 《暗夜街区双枪 / Midnight Rescue》 (00:12 @TSB_Phil)
 *
 * Sustainable Single-Player Systems + `game-feel-polish` Quantitative Engineering:
 * - 5 escalating Midnight Districts + 4 unlockable Akimbo weapons + 12 Roguelite Soul Boons (3-choice draft)
 * - 5 distinct zombie archetypes: Shambler, Runner, Brute, Bomber (barrel blast + collateral risk!), Shield (frontal block!)
 * - Risk-Reward Extraction & 30s Blood-Moon Overtime VIP Soul (1.8x insurance payout!)
 * - Collateral Insurance Payout formula turning Collateral Damage into a deep strategic lever
 * - Tiered Hitstop (32ms/90ms) + 130ms Input Buffer + Solid Lemon-Yellow Hit Flash + Last-Stand Guts 1-HP
 */

import { pickUniqueDraft } from '../framework/mvp/ProfileStore';
import { SfxBank } from '../framework/mvp/SfxBank';
import {
    DpsTelemetryMeter,
    evaluateWeeklyMedal,
    getZrWeeklyCup,
    WeeklyMedalRank,
    ZrWeeklyCupSpec,
} from '../framework/mvp/Stage9Endgame';
import {
    computeZrRelicMods,
    CUSTOM_DMG_MULTS,
    CUSTOM_HP_MULTS,
    CUSTOM_SPD_MULTS,
    CustomRunConfig,
    encodeCustomCode,
    ZrRelicAggregate,
    ZrRelicId,
} from '../framework/mvp/Stage10Content';
import { ZR_DASH_IFRAME_SEC } from '../framework/mvp/Stage11Polish';
import { EncounterChoiceEffect, getIntelForStage } from '../framework/mvp/Stage13Campaign';
import {
    createDefaultZrProfile,
    ZR_BOONS,
    ZR_CONTRACTS,
    ZR_DISTRICTS,
    ZR_EVOLUTIONS,
    ZR_OPERATORS,
    ZR_OVERTIME_PAYOUT_MULT,
    ZR_OVERTIME_SEC,
    ZR_WEAPON_BRANCHES,
    ZR_WEAPONS,
    ZrBiomeId,
    ZrBoonId,
    ZrBoonSpec,
    ZrBossVariant,
    ZrBranchSlot,
    ZrContractId,
    ZrDistrictSpec,
    ZrEvolutionSpec,
    ZrMissionKind,
    ZrOperatorId,
    ZrOperatorSpec,
    ZrProfileUpgrades,
    ZrWeaponBranchSpec,
    ZrWeaponId,
} from './ZombieRescueConfig';
import {
    generateProceduralStreet,
    ProceduralStreetLayout,
    ZrEndlessThreat,
    ZrMutatorId,
} from './ZombieRescueGenerator';

export const ZR_FIXED_DT = 1 / 60;
export const ZR_MAX_FRAME_DT = 0.05;
export const ZR_WORLD_HALF_X = 24;
export const ZR_WORLD_HALF_Z = 16;
export const ZR_TOTAL_SOULS = 6;
export const ZR_TIME_LIMIT = 90;

// Quantified game-feel-polish constants (Zero magic numbers)
export const ZR_HITSTOP_LIGHT_SEC = 0.032;
export const ZR_HITSTOP_HEAVY_SEC = 0.062;
export const ZR_HITSTOP_LIGHT_COOLDOWN_SEC = 0.16;
export const ZR_HIT_FLASH_SEC = 0.075;
export const ZR_INPUT_BUFFER_SEC = 0.16;
export const ZR_FIRE_BUFFER_SEC = 0.12;
export const ZR_FLASH_DRAW_SEC = 0.45;
export const ZR_STREAK_WINDOW_SEC = 1.65;
export const ZR_COMBO_WINDOW_SEC = 2.6;
export const ZR_PLAYER_HURTBOX_RADIUS = 0.54; // 0.75x of 0.72 visual radius
export const ZR_BULLET_HITBOX_BONUS = 0.50;
export const ZR_GUTS_MIN_HP_RATIO = 0.15;
export const ZR_GUTS_COOLDOWN_SEC = 45;
export const ZR_GUTS_INVULN_SEC = 0.45;
export const ZR_BREATHER_SEC = 1.1;
export const ZR_ACID_ARM_SEC = 0.55;
export const ZR_BLINK_TELEGRAPH_SEC = 0.45;
export const ZR_BOMBER_FUSE_SEC = 0.65;
export const ZR_DOMINO_DELAY_SEC = 0.13;
export const ZR_MELEE_WINDUP_FAST_SEC = 0.26;
export const ZR_MELEE_WINDUP_STD_SEC = 0.28;
export const ZR_MELEE_WINDUP_HEAVY_SEC = 0.32;
export const ZR_BOSS_SPIT_WINDUP_SEC = 0.55;
export const ZR_PERFECT_DODGE_CRIT_SEC = 0.75;
export const ZR_CONVERGE_MIN_DIST = 1.35;
export const ZR_CONVERGE_MAX_RAD = (18 * Math.PI) / 180;
export const ZR_EXTRACT_X = 0;
export const ZR_EXTRACT_Z = -0.5;
export const ZR_EXTRACT_RADIUS = 2.85;

// Duckov-style Tactical Extraction Gunplay Constants (Zero magic numbers)
export const ZR_ACTIVE_RELOAD_MIN = 0.54;
export const ZR_ACTIVE_RELOAD_MAX = 0.78;
export const ZR_PERFECT_RELOAD_BUFF_SEC = 3.2;
export const ZR_PERFECT_RELOAD_SHOTS = 4;
export const ZR_PERFECT_RELOAD_DMG_MULT = 1.28;
export const ZR_ADS_SPEED_MULT = 0.68;
export const ZR_ADS_SPREAD_MULT = 0.34;
export const ZR_ADS_BLOOM_CAP = 0.24;
export const ZR_SPRINT_SPEED_MULT = 1.34;
export const ZR_RELOAD_SPEED_MULT = 0.84;
export const ZR_STAMINA_MAX = 100;
export const ZR_STAMINA_SPRINT_DRAIN = 26;
export const ZR_STAMINA_DASH_COST = 28;
export const ZR_STAMINA_REGEN_RATE = 34;
export const ZR_STAMINA_REGEN_DELAY = 0.45;
export const ZR_COVER_BRACE_DIST = 1.65;
export const ZR_COVER_DMG_MULT = 0.65;
export const ZR_HEADSHOT_BLOOM_THRESH = 0.34;
export const ZR_HEADSHOT_CORE_RATIO = 0.72;
export const ZR_HEADSHOT_DMG_MULT = 1.65;
export const ZR_LOOT_PICKUP_RADIUS = 2.45;
export const ZR_LOOT_EXTRACT_MULT = 1.45;

export type ZrLootTier = 'tech' | 'mod' | 'relic';

export interface ZrLootDrop {
    id: number;
    x: number;
    z: number;
    tier: ZrLootTier;
    label: string;
    credits: number;
    life: number;
    collected: boolean;
}

export interface StreetProp {
    id: string;
    kind: 'car' | 'house';
    x: number;
    z: number;
    sx: number;
    sy: number;
    sz: number;
    color: string;
    rotY: number;
}

export type ZombieKind = 'shambler' | 'runner' | 'brute' | 'bomber' | 'shield' | 'spitter' | 'howler' | 'stalker';

export interface ZombieEntity {
    id: number;
    kind: ZombieKind;
    alive: boolean;
    x: number;
    z: number;
    vx: number;
    vz: number;
    yaw: number;
    hp: number;
    maxHp: number;
    radius: number;
    speed: number;
    flashTimer: number;
    hitRecoilTimer: number;
    shieldBroken: boolean;
    actionTimer: number;
    slowTimer?: number;
    burnTimer?: number;
    frenzyTimer?: number;
    elementalCd?: number;
    blinkTelegraphActive?: boolean;
    blinkTargetX?: number;
    blinkTargetZ?: number;
    blinkTelegraphTimer?: number;
    fuseTimer?: number;
    fuseMaxTimer?: number;
    meleeWindupActive?: boolean;
    meleeWindupTimer?: number;
    meleeWindupMax?: number;
    meleeCooldown?: number;
    alerted?: boolean;
    alertPingTimer?: number;
}

export interface ZrAcidPool {
    id: number;
    x: number;
    z: number;
    radius: number;
    life: number;
    maxLife: number;
    armTimer?: number;
    armMaxTimer?: number;
}

export interface ZrFireSlick {
    id: number;
    x: number;
    z: number;
    radius: number;
    life: number;
    maxLife: number;
    tickAccum: number;
}

export interface ZrCarAlarm {
    propId: string;
    x: number;
    z: number;
    life: number;
    maxLife: number;
}

export interface ZrBloodHive {
    id: number;
    x: number;
    z: number;
    hp: number;
    maxHp: number;
    alive: boolean;
    flashTimer: number;
    spawnTimer: number;
}

export interface SoulTarget {
    id: number;
    x: number;
    z: number;
    saved: boolean;
    rescueProgress: number;
    isVip: boolean;
}

export interface ZrBullet {
    id: number;
    x: number;
    z: number;
    prevX: number;
    prevZ: number;
    vx: number;
    vz: number;
    damage: number;
    crit: boolean;
    flashDraw?: boolean;
    pierceLeft: number;
    bounced: boolean;
    bouncesLeft?: number;
    boomerangReturned?: boolean;
    returnDelay?: number;
    returnTargetKind?: 'boss' | 'hive';
    returnTargetId?: number;
    hitIds: number[];
    life: number;
    active: boolean;
    zeroCollateral?: boolean;
    aimedBloom?: number;
    adsShot?: boolean;
    perfectReload?: boolean;
}

export interface ZrInput {
    moveX: number;
    moveZ: number;
    aimX: number;
    aimZ: number;
    fireHeld: boolean;
    firePressed?: boolean;
    novaPressed: boolean;
    dashPressed: boolean;
    turretPressed?: boolean;
    cryoPressed?: boolean;
    wingmanPressed?: boolean;
    branchTogglePressed?: boolean;
    adsHeld?: boolean;
    sprintHeld?: boolean;
    reloadPressed?: boolean;
}

export interface ZrConvoyVan {
    active: boolean;
    x: number;
    z: number;
    startX: number;
    endX: number;
    progress: number;
    escorting: boolean;
    draftGiven: boolean;
}

export interface ZrWingmanState {
    active: boolean;
    angle: number;
    x: number;
    z: number;
    life: number;
    maxLife: number;
    fireTimer: number;
}

export interface ZrFuelBarrel {
    id: number;
    x: number;
    z: number;
    alive: boolean;
    ignited?: boolean;
}

export interface ZrPendingDetonation {
    kind: 'barrel' | 'bomber';
    x: number;
    z: number;
    barrelId?: number;
    zombieId?: number;
    delay: number;
    chainDepth: number;
}

export interface ZrEmpPylon {
    id: number;
    x: number;
    z: number;
    cooldown: number;
    chargeProgress: number;
}

export interface ZrSupplyCrate {
    active: boolean;
    x: number;
    z: number;
    captureProgress: number;
    life: number;
}

export type ZrGadgetKind = 'sentry' | 'cryo';

export interface ZrDeployGadget {
    id: number;
    kind: ZrGadgetKind;
    x: number;
    z: number;
    yaw: number;
    life: number;
    maxLife: number;
    fireTimer: number;
    radius: number;
}

export interface ZrFuseGenerator {
    id: number;
    x: number;
    z: number;
    progress: number;
    hacked: boolean;
}

export interface ZrStreetBoss {
    active: boolean;
    alive: boolean;
    variant: ZrBossVariant;
    name: string;
    x: number;
    z: number;
    vx: number;
    vz: number;
    yaw: number;
    hp: number;
    maxHp: number;
    phase: 1 | 2;
    state: 'chase' | 'charge_telegraph' | 'charging' | 'slam_telegraph' | 'stunned';
    stateTimer: number;
    stateMaxTimer: number;
    attackCooldown: number;
    chargeDirX: number;
    chargeDirZ: number;
    chargeComboLeft?: number;
    flashTimer: number;
    blinkTelegraphActive?: boolean;
    blinkTargetX?: number;
    blinkTargetZ?: number;
    blinkTelegraphTimer?: number;
    spitTelegraphActive?: boolean;
    spitTelegraphTimer?: number;
    spitTelegraphMax?: number;
    spitTargets?: Array<{ x: number; z: number }>;
}

export interface ZrHitEvent {
    zombieId: number;
    zombieKind: ZombieKind;
    x: number;
    z: number;
    dmg: number;
    kill: boolean;
    crit: boolean;
    blocked: boolean;
    knockX: number;
    knockZ: number;
    combo: number;
    knockbackPower?: number;
    overkill?: boolean;
    headshot?: boolean;
}

export interface ZrInsurancePayout {
    districtIndex: number;
    baseReward: number;
    comboBonus: number;
    collateralPenaltyPct: number;
    vipMultiplier: number;
    contractMultiplier?: number;
    lootBonus?: number;
    safePocketKept?: number;
    totalCredits: number;
    vipSaved: boolean;
}

export interface ZrRunOptions {
    districtIndex?: number;
    weaponId?: ZrWeaponId;
    weaponBranch?: ZrBranchSlot;
    operatorId?: ZrOperatorId;
    upgrades?: Partial<ZrProfileUpgrades>;
    keepBoons?: Partial<Record<ZrBoonId, number>>;
    campaignMode?: boolean;
    carryHp?: number;
    carrySoulEnergy?: number;
    contracts?: ZrContractId[];
    endlessDistrict?: number;
    endlessSeed?: number;
    biomeOverride?: ZrBiomeId;
    missionOverride?: ZrMissionKind;
    relics?: ZrRelicId[];
    collectedIntel?: string[];
}

export interface ZrStepEvents {
    fired: boolean;
    flashDrawFired: boolean;
    muzzleSide: -1 | 1;
    hits: ZrHitEvent[];
    streakEscalated: { count: number; tier: 1 | 2 | 3 | 4 | 5 | 6; label: string } | null;
    explosions: { x: number; z: number; radius: number; kind?: 'fire' | 'plasma' | 'cryo'; chainDepth?: number }[];
    lightningArcs: { x1: number; z1: number; x2: number; z2: number }[];
    elementalReactions: { kind: 'thermal_shatter' | 'superconduct'; x: number; z: number; label: string; dmg: number }[];
    blinkWarnings: { x: number; z: number; srcX: number; srcZ: number; kind: 'stalker' | 'voltaic' }[];
    bomberFusesStarted: { x: number; z: number }[];
    collateralHit: { x: number; z: number } | null;
    carAlarmTriggered: { x: number; z: number } | null;
    dashExecutionHits: { x: number; z: number; kill: boolean }[];
    soulSaved: { x: number; z: number; savedCount: number; isVip: boolean } | null;
    soulRescuePulse: { x: number; z: number; isVip: boolean } | null;
    draftReady: boolean;
    extractionOpened: boolean;
    districtCleared: boolean;
    novaTriggered: boolean;
    dashTriggered: boolean;
    overdriveTriggered: boolean;
    perfectPhaseDodge: { x: number; z: number } | null;
    turretDeployed: { kind: ZrGadgetKind; x: number; z: number } | null;
    wingmanDeployed: boolean;
    stalkerBlinked: { x: number; z: number } | null;
    convoyArrived: boolean;
    branchToggled: { weapon: ZrWeaponId; slot: ZrBranchSlot } | null;
    empTriggered: { x: number; z: number } | null;
    crateClaimed: { x: number; z: number } | null;
    generatorHacked: { x: number; z: number } | null;
    hiveDestroyed: { x: number; z: number } | null;
    evolutionAwakened: ZrEvolutionSpec | null;
    howlerBuffed: boolean;
    bossSpawned: boolean;
    bossPhase2: boolean;
    bossSlam: { x: number; z: number } | null;
    bossStunned: boolean;
    bossDefeated: boolean;
    intelCollectedId: string | null;
    playerHurt: boolean;
    playerHurtAngle: number | null;
    gutsTriggered: boolean;
    hitstopSec: number;
    won: boolean;
    lost: boolean;
    failReason: 'hp' | 'time' | 'collateral' | null;
    // Duckov tactical gunplay & extraction events
    dryFired: boolean;
    reloadEvent: 'start' | 'mag_in' | 'complete' | 'perfect' | 'fumble' | null;
    lootPicked: { x: number; z: number; tier: ZrLootTier; label: string; credits: number; securedInPocket: boolean }[];
    zombiesAlerted: { x: number; z: number }[];
    footstepTick: 'walk' | 'sprint' | null;
}

export const ZR_STREET_PROPS: readonly StreetProp[] = [
    // Exact 00:12 foreground orange-brown off-road SUV + parked street SUVs
    { id: 'car_suv_fg', kind: 'car', x: -0.6, z: 4.5, sx: 4.3, sy: 1.75, sz: 2.15, color: '#B45309', rotY: -14 },
    { id: 'car_suv_nw', kind: 'car', x: -11.5, z: -2.6, sx: 4.1, sy: 1.65, sz: 2.05, color: '#7C2D12', rotY: 11 },
    { id: 'car_suv_ne', kind: 'car', x: 12.6, z: -3.2, sx: 4.2, sy: 1.7, sz: 2.1, color: '#1E3A8A', rotY: -8 },
    { id: 'car_suv_sw', kind: 'car', x: -15.2, z: 3.6, sx: 4.0, sy: 1.6, sz: 2.0, color: '#475569', rotY: 6 },
    // Cozy cream-walled suburban houses lining the twilight street
    { id: 'h_n1', kind: 'house', x: -15.5, z: -13.0, sx: 8.6, sy: 5.4, sz: 6.4, color: '#DDD3C2', rotY: 0 },
    { id: 'h_n2', kind: 'house', x: 0.8, z: -13.0, sx: 9.0, sy: 5.6, sz: 6.4, color: '#E5DCCB', rotY: 0 },
    { id: 'h_n3', kind: 'house', x: 16.0, z: -13.0, sx: 8.6, sy: 5.4, sz: 6.4, color: '#D6CCBC', rotY: 0 },
    { id: 'h_s1', kind: 'house', x: -14.5, z: 13.6, sx: 8.4, sy: 5.0, sz: 6.0, color: '#CFC6B8', rotY: 0 },
    { id: 'h_s2', kind: 'house', x: 13.5, z: 13.6, sx: 8.4, sy: 5.0, sz: 6.0, color: '#D8CFC0', rotY: 0 },
];

export class ZombieRescueModel {
    // Campaign, Loadout, Procedural Endless Biomes, Contracts & Weapon Evolutions
    public districtIndex = 0;
    public district: ZrDistrictSpec = ZR_DISTRICTS[0];
    public weaponId: ZrWeaponId = 'akimbo_9mm';
    public weaponBranch: ZrBranchSlot = 'A';
    public operatorId: ZrOperatorId = 'warden';
    public campaignMode = false;
    public endlessMode = false;
    public endlessDistrict = 6;
    public endlessSeed = 0x99a7c1;
    public endlessThreat: ZrEndlessThreat | null = null;
    public bossRushMode = false;
    public bossRushRound = 0; // 0..2 (3 back-to-back Boss Arenas!)
    public bossRushElapsedSec = 0;
    public weeklyCupMode = false;
    public weeklyWeekKey = '';
    public weeklyCup: ZrWeeklyCupSpec | null = null;
    public weeklyScore = 0;
    public weeklyMedal: WeeklyMedalRank = 'none';
    public rangeMode = false;
    public rangeSuperBuild = false;
    public rangeBossMode = false;
    public rangeDummyTimer = 0;
    private _rangeDummyEngaged = false;
    private _rangeBossRespawnTimer = 0;
    private _rangeHomes = new Map<number, { x: number; z: number; kind: ZombieKind; maxHp: number; patrolAmp: number; respawnTimer: number }>();
    private _postDashCritTimer = 0;
    public get postDashCritTimer(): number {
        return this._postDashCritTimer;
    }
    public adrenalineTimer = 0;
    public adrenalineTier: 0 | 1 | 2 | 3 = 0;
    private _streakBurstCount = 0;
    private _streakBurstWindow = 0;
    private _streakTierTriggered: 0 | 1 | 2 | 3 | 4 | 5 | 6 = 0;
    private _weeklyHitCounter = 0;
    private _relicHitCounter = 0;
    private _relicKillCounter = 0;
    public equippedRelics: ZrRelicId[] = ['phantom_boots'];
    public relicMods: ZrRelicAggregate = computeZrRelicMods(['phantom_boots']);
    public customMode = false;
    public customConfig: CustomRunConfig | null = null;
    public customCode = '';
    public readonly dpsMeter = new DpsTelemetryMeter();
    public activeBiome: ZrBiomeId = 'suburbs';
    public activeMission: ZrMissionKind = 'rescue';
    public activeMutator: ZrMutatorId = 'none';
    public activeContracts: ZrContractId[] = [];
    public streetProps: readonly StreetProp[] = ZR_STREET_PROPS;
    public activeEvolution: ZrEvolutionSpec | null = null;
    public acidPools: ZrAcidPool[] = [];
    public fireSlicks: ZrFireSlick[] = [];
    public carAlarms: ZrCarAlarm[] = [];
    private _carAlarmCooldowns = new Map<string, number>();
    private _dashTaggedIds = new Set<number>();
    public hives: ZrBloodHive[] = [];
    public convoyVan: ZrConvoyVan | null = null;
    public wingman: ZrWingmanState = { active: false, angle: 0, x: 0, z: 0, life: 0, maxLife: 22.0, fireTimer: 0 };
    public holdoutProgress = 0;
    public holdoutDraftGiven = false;
    public upgrades: ZrProfileUpgrades = createDefaultZrProfile().upgrades;
    public boonStacks: Partial<Record<ZrBoonId, number>> = {};
    public pendingDraft: ZrBoonSpec[] | null = null;
    public extractionOpen = false;
    public extractProgress = 0; // 0..1 hold inside green extraction circle (~0.85s) so player never accidentally extracts mid-fight!
    public overtimeActive = false;
    public vipSaved = false;
    public frostWaveTimer = 0;
    public districtCleared = false;
    public lastPayout: ZrInsurancePayout | null = null;
    public trueEndingMode = false;
    public encounterDmgMult = 1.0;
    public intelTape: { id: string; code: string; x: number; z: number; collected: boolean } | null = null;

    // Hero kinematics & combat stats
    public px = 0.2;
    public pz = -0.8;
    public vx = 0;
    public vz = 0;
    public yaw = 0.45;
    public hp = 100;
    public maxHp = 100;
    public hurtInvulnTimer = 0;
    public dashIframeTimer = 0;
    private _phaseDodgeRewardedThisDash = false;
    public get invulnKind(): 'none' | 'hurt' | 'dash' {
        if (this.hurtInvulnTimer > 0) return 'hurt';
        if (this.dashIframeTimer > 0) return 'dash';
        return 'none';
    }
    public get invulnTimer(): number {
        return Math.max(this.hurtInvulnTimer, this.dashIframeTimer);
    }
    public set invulnTimer(v: number) {
        if (v <= 0) {
            this.hurtInvulnTimer = 0;
            this.dashIframeTimer = 0;
        } else {
            this.hurtInvulnTimer = Math.max(this.hurtInvulnTimer, v);
        }
    }
    public dashTimer = 0;
    public dashCooldown = 0;
    public dashMaxCooldown = 1.6;

    public fireCooldown = 0;
    public muzzleSide: -1 | 1 = 1;
    public shotCounter = 0;
    public soulEnergy = 19;
    public novaWaveRadius = 0;
    public novaWaveLife = 0;

    // Duckov Tactical Extraction Shooter state (Magazine, Active Reload, Dynamic Bloom, ADS, Stamina, Cover Brace, Loot Pack + Safe Pocket)
    public magAmmo = 18;
    public magMax = 18;
    public reloading = false;
    public reloadTimer = 0;
    public reloadDuration = 1.15;
    public reloadProgress = 0;
    public activeReloadAttempted = false;
    private _reloadMagInEmitted = false;
    public perfectReloadTimer = 0;
    public perfectReloadShotsLeft = 0;
    public aimBloom = 0.05;
    public adsActive = false;
    public adsBlend = 0;
    public stamina = ZR_STAMINA_MAX;
    public maxStamina = ZR_STAMINA_MAX;
    public sprinting = false;
    private _staminaRegenDelay = 0;
    private _footstepAccum = 0;
    public inCover = false;
    public coverPropId: string | null = null;
    public lootDrops: ZrLootDrop[] = [];
    public lootBagCount = 0;
    public lootBagValue = 0;
    public safePocketValue = 0;
    public safePocketLabel = '';
    public headshotKills = 0;
    private _reloadBuffer = 0;
    private _dryFireSfxCooldown = 0;

    // game-feel-polish states
    public combo = 0;
    public maxCombo = 0;
    public comboTimer = 0;
    public hitstopTimer = 0;
    public hitstopCooldown = 0;
    public gutsCooldown = 0;
    public breatherTimer = 0;
    public ddaFactor = 1.0;

    private _novaBuffer = 0;
    private _dashBuffer = 0;
    private _fireBuffer = 0;
    private _turretBuffer = 0;
    private _cryoBuffer = 0;
    private _wingmanBuffer = 0;
    private _branchBuffer = 0;
    private _pendingDetonations: ZrPendingDetonation[] = [];
    private _vampCounter = 0;

    public collateralPercent = 0;
    public timeLeft = ZR_TIME_LIMIT;
    public kills = 0;
    public finished = false;
    public won = false;
    public failReason: 'hp' | 'time' | 'collateral' | null = null;

    public zombies: ZombieEntity[] = [];
    public souls: SoulTarget[] = [];
    public bullets: ZrBullet[] = [];
    // Interactive Street Traps, Deployable Turrets/Cryo Beacons, Generators, Crates & Final Street Boss!
    public barrels: ZrFuelBarrel[] = [];
    public empPylons: ZrEmpPylon[] = [];
    public supplyCrate: ZrSupplyCrate = { active: false, x: 0, z: 0, captureProgress: 0, life: 0 };
    public gadgets: ZrDeployGadget[] = [];
    public generators: ZrFuseGenerator[] = [];
    public boss: ZrStreetBoss | null = null;
    public overdriveTimer = 0;
    public overdriveMaxDuration = 5.0;
    private _overdriveArmedCombo = 10;
    private readonly _chainVisited = new Set<number>();
    public bonusCredits = 0;
    private _crateSpawnTimer = 11.0;
    private _spawnTimer = 0.9;
    private _waveClock = 0;
    private _lastWaveSurgeCycle = -1;
    private _pendingEvoAwakened: ZrEvolutionSpec | null = null;
    private _nextId = 1;

    public getBoonStacks(id: ZrBoonId): number {
        return this.boonStacks[id] ?? 0;
    }

    public hasContract(id: ZrContractId): boolean {
        return this.activeContracts.includes(id);
    }

    public getCollateralLimit(): number {
        const contractLim = this.hasContract('strict_insurance') ? 50 : 100;
        const cupLim = this.weeklyCupMode && this.weeklyCup ? this.weeklyCup.modifiers.collateralLimitPct : 100;
        const customLim = this.customMode && this.customConfig?.specialMode === 2 ? 25 : 100;
        return Math.min(contractLim, cupLim, customLim);
    }

    public getRemainingHives(): number {
        let c = 0;
        for (let i = 0; i < this.hives.length; i++) if (this.hives[i].alive) c++;
        return c;
    }

    public getActiveEvolution(): ZrEvolutionSpec | null {
        for (let i = 0; i < ZR_EVOLUTIONS.length; i++) {
            const e = ZR_EVOLUTIONS[i];
            if (e.weapon === this.weaponId && this.getBoonStacks(e.boon) >= e.minStacks) {
                this.activeEvolution = e;
                return e;
            }
        }
        this.activeEvolution = null;
        return null;
    }

    public isObjectiveComplete(): boolean {
        if (this.bossRushMode) return Boolean(this.boss && !this.boss.alive);
        if (this.activeMission === 'convoy') return Boolean(this.convoyVan && this.convoyVan.progress >= 1);
        if (this.activeMission === 'holdout') return this.holdoutProgress >= 1;
        if (this.activeMission === 'hive_purge') return this.hives.length > 0 && this.getRemainingHives() === 0;
        return this.getSavedSoulCount() >= this.district.targetSouls;
    }

    public getTargetSoulCount(): number {
        return this.district.targetSouls;
    }

    public getSavedSoulCount(): number {
        let c = 0;
        for (let i = 0; i < this.souls.length; i++) {
            if (this.souls[i].saved && !this.souls[i].isVip) c++;
        }
        return c;
    }

    public getAliveZombieCount(): number {
        let c = 0;
        for (let i = 0; i < this.zombies.length; i++) if (this.zombies[i].alive) c++;
        return c;
    }

    public getOperatorSpec(): ZrOperatorSpec {
        return ZR_OPERATORS.find((o) => o.id === this.operatorId) ?? ZR_OPERATORS[0];
    }

    public getWeaponBranch(wid: ZrWeaponId = this.weaponId): ZrWeaponBranchSpec {
        return ZR_WEAPON_BRANCHES[wid][this.weaponBranch];
    }

    public toggleWeaponBranch(): ZrBranchSlot {
        this.weaponBranch = this.weaponBranch === 'A' ? 'B' : this.weaponBranch === 'B' ? 'C' : 'A';
        return this.weaponBranch;
    }

    public startRun(rng: () => number = Math.random, options?: ZrRunOptions): void {
        const dIdx = Math.max(0, Math.min(ZR_DISTRICTS.length - 1, options?.districtIndex ?? 0));
        this.districtIndex = dIdx;
        this.district = ZR_DISTRICTS[dIdx];
        this.weaponId = options?.weaponId ?? 'akimbo_9mm';
        this.weaponBranch = options?.weaponBranch ?? 'A';
        this.operatorId = options?.operatorId ?? this.operatorId ?? 'warden';
        this.campaignMode = options?.campaignMode ?? false;
        this.endlessMode = false;
        this.endlessThreat = null;
        this.bossRushMode = false;
        this.bossRushRound = 0;
        this.bossRushElapsedSec = 0;
        this.weeklyCupMode = false;
        this.weeklyCup = null;
        this.weeklyScore = 0;
        this.weeklyMedal = 'none';
        this.rangeMode = false;
        this.rangeSuperBuild = false;
        this.rangeBossMode = false;
        this.rangeDummyTimer = 0;
        this._rangeDummyEngaged = false;
        this._rangeBossRespawnTimer = 0;
        this._rangeHomes.clear();
        this._postDashCritTimer = 0;
        this.adrenalineTimer = 0;
        this.adrenalineTier = 0;
        this._streakBurstCount = 0;
        this._streakBurstWindow = 0;
        this._streakTierTriggered = 0;
        this._weeklyHitCounter = 0;
        this._relicHitCounter = 0;
        this._relicKillCounter = 0;
        this.equippedRelics = options?.relics ? options.relics.slice(0, 2) : this.equippedRelics.slice(0, 2);
        this.relicMods = computeZrRelicMods(this.equippedRelics);
        this.customMode = false;
        this.customConfig = null;
        this.customCode = '';
        this.dpsMeter.reset();
        this.activeBiome = 'suburbs';
        this.activeMission = 'rescue';
        this.activeMutator = 'none';
        this.activeContracts = options?.contracts ? [...options.contracts] : [];
        this.streetProps = ZR_STREET_PROPS;
        this.acidPools = [];
        this.fireSlicks = [];
        this.carAlarms = [];
        this._carAlarmCooldowns.clear();
        this._dashTaggedIds.clear();
        this.hives = [];
        this.convoyVan = null;
        this.wingman = { active: false, angle: 0, x: 0, z: 0, life: 0, maxLife: 22.0, fireTimer: 0 };
        this.holdoutProgress = 0;
        this.holdoutDraftGiven = false;
        this.upgrades = {
            ...createDefaultZrProfile().upgrades,
            ...(options?.upgrades ?? {}),
        };
        this.boonStacks = options?.keepBoons ? { ...options.keepBoons } : {};
        this.activeEvolution = this.getActiveEvolution();
        this.pendingDraft = null;
        this.extractionOpen = false;
        this.extractProgress = 0;
        this.overtimeActive = false;
        this.vipSaved = false;
        this.frostWaveTimer = 0;
        this.districtCleared = false;
        this.lastPayout = null;

        const opSpec = this.getOperatorSpec();
        const rMod = this.relicMods;
        const vitalBonus = this.getBoonStacks('vital_shield') * 30;
        const baseMaxHp = 100 + this.upgrades.maxHp * 15 + vitalBonus + opSpec.maxHpBonus;
        this.maxHp = this.hasContract('iron_night') ? Math.max(45, Math.round(baseMaxHp * 0.75)) : baseMaxHp;
        this.hp = options?.carryHp !== undefined ? Math.min(this.maxHp, Math.max(30, options.carryHp + 20)) : this.maxHp;
        this.dashMaxCooldown = Math.max(0.5, 1.6 * (1 - this.upgrades.dashCd * 0.1) * opSpec.dashCdMult * rMod.dashCdMult);
        this.soulEnergy =
            options?.carrySoulEnergy !== undefined
                ? Math.min(99, Math.max(12, options.carrySoulEnergy))
                : Math.min(99, 19 + this.upgrades.startSoul * 5 + opSpec.startSoulBonus + rMod.startSoulBonus);
        if (rMod.startWithWingman) {
            const dur = 32.0 * opSpec.gadgetDurMult;
            this.wingman = { active: true, angle: 0, x: 2.4, z: -0.8, life: dur, maxLife: dur, fireTimer: 0.2 };
        }

        this.px = 0.2;
        this.pz = -0.8;
        this.vx = 0;
        this.vz = 0;
        this.yaw = 0.45;
        this.hurtInvulnTimer = 0;
        this.dashIframeTimer = 0;
        this._phaseDodgeRewardedThisDash = false;
        this.dashTimer = 0;
        this.dashCooldown = 0;
        this.fireCooldown = 0;
        this.muzzleSide = 1;
        this.shotCounter = 0;
        this._syncMagToWeapon();
        this.perfectReloadTimer = 0;
        this.perfectReloadShotsLeft = 0;
        this.aimBloom = 0.05;
        this.adsActive = false;
        this.adsBlend = 0;
        this.stamina = ZR_STAMINA_MAX;
        this.maxStamina = ZR_STAMINA_MAX;
        this.sprinting = false;
        this._staminaRegenDelay = 0;
        this._footstepAccum = 0;
        this.inCover = false;
        this.coverPropId = null;
        this.lootDrops = [];
        this.lootBagCount = 0;
        this.lootBagValue = 0;
        this.safePocketValue = 0;
        this.safePocketLabel = '';
        this.headshotKills = 0;
        this._reloadBuffer = 0;
        this._dryFireSfxCooldown = 0;
        this.novaWaveRadius = 0;
        this.novaWaveLife = 0;
        this.combo = 0;
        this.maxCombo = 0;
        this.comboTimer = 0;
        this.hitstopTimer = 0;
        this.hitstopCooldown = 0;
        this.gutsCooldown = 0;
        this.breatherTimer = 0;
        this.ddaFactor = 1.0;
        this._novaBuffer = 0;
        this._dashBuffer = 0;
        this._fireBuffer = 0;
        this._turretBuffer = 0;
        this._cryoBuffer = 0;
        this._wingmanBuffer = 0;
        this._branchBuffer = 0;
        this._pendingDetonations = [];
        this._vampCounter = 0;
        this.collateralPercent = 0;
        this.timeLeft = this.district.timeLimit;
        this.kills = 0;
        this.finished = false;
        this.won = false;
        this.failReason = null;
        this.zombies = [];
        this.bullets = [];
        this.gadgets = [];
        this.boss = null;
        this.overdriveTimer = 0;
        this.overdriveMaxDuration = 5.0;
        this._overdriveArmedCombo = 10;
        this.bonusCredits = 0;
        this._crateSpawnTimer = 11.0;
        this.supplyCrate = { active: false, x: 0, z: 0, captureProgress: 0, life: 0 };
        this._spawnTimer = 1.05;
        this._waveClock = 0;
        this._lastWaveSurgeCycle = -1;
        this._pendingEvoAwakened = null;

        // Place 6 Explosive Street Fuel Drums (including 2 tactical twin-barrel domino pairs clear of parked SUVs!)
        const barrelSpots: Array<[number, number]> = [
            [-6.8, 1.6],
            [-6.2, -2.8],
            [6.6, 2.0],
            [7.4, -2.4],
            [-2.8, -5.8],
            [11.0, 2.4],
        ];
        this.barrels = barrelSpots.map(([bx, bz]) => ({
            id: this._nextId++,
            x: bx,
            z: bz,
            alive: true,
            ignited: false,
        }));

        // Place 3 High-Voltage Streetlight EMP Pylons along the north curb!
        const empSpots: Array<[number, number]> = [
            [-12.2, -7.8],
            [0.2, -8.2],
            [12.2, -7.8],
        ];
        this.empPylons = empSpots.map(([ex, ez]) => ({
            id: this._nextId++,
            x: ex,
            z: ez,
            cooldown: 0,
            chargeProgress: 0,
        }));

        // Place 2 Interactive Street Fuse Generators on Districts 2..5 (Hack to energize grid & cut collateral!)
        this.generators =
            this.districtIndex >= 1
                ? [
                      { id: this._nextId++, x: -8.6, z: 7.4, progress: 0, hacked: false },
                      { id: this._nextId++, x: 8.6, z: 7.4, progress: 0, hacked: false },
                  ]
                : [];

        // Place targetSouls across street pockets (6..8 spots)
        const allSpots = [
            { x: -16.2, z: -5.4 },
            { x: -3.0, z: -6.8 },
            { x: 15.8, z: -6.0 },
            { x: -16.8, z: 6.2 },
            { x: 0.4, z: 7.4 },
            { x: 17.0, z: 5.2 },
            { x: -9.5, z: -7.2 },
            { x: 9.2, z: 6.8 },
        ];
        const count = this.district.targetSouls;
        this.souls = allSpots.slice(0, count).map((s) => ({
            id: this._nextId++,
            x: s.x,
            z: s.z,
            saved: false,
            rescueProgress: 0,
            isVip: false,
        }));

        // Initial authentic 00:12 street crowd + district special variants
        const initialOffsets: Array<[number, number, ZombieKind]> = [
            [2.4, 2.2, 'shambler'],
            [4.5, 1.5, 'shambler'],
            [6.2, 2.8, 'shambler'],
            [7.5, 0.5, 'runner'],
            [-4.6, 2.5, 'shambler'],
            [-6.5, -1.2, 'shambler'],
            [3.2, -4.4, 'shambler'],
            [5.8, -4.8, 'runner'],
            [8.4, -3.5, this.district.bomberWeight > 0 ? 'bomber' : 'shambler'],
            [10.2, 1.8, this.district.shieldWeight > 0 ? 'shield' : 'shambler'],
            [-11.5, 1.4, 'shambler'],
            [-13.5, -3.2, 'runner'],
            [14.2, 0.4, 'brute'],
            [-9.0, 5.2, this.district.bomberWeight > 0 ? 'bomber' : 'shambler'],
        ];
        for (const [x, z, kind] of initialOffsets) {
            this._pushZombieAt(x, z, kind);
        }
        for (let i = 0; i < 4; i++) {
            this._spawnZombie(rng);
        }
        this.trueEndingMode = false;
        this.encounterDmgMult = 1.0;
        this._spawnDistrictIntelTape(this.districtIndex, options?.collectedIntel);
    }

    /** Launch a procedural Endless Extraction District (D6..∞) across 4 Biomes & 3 Mission Objectives! */
    public startEndlessDistrict(
        districtNum: number,
        rng: () => number = Math.random,
        options?: ZrRunOptions
    ): ProceduralStreetLayout {
        const d = Math.max(6, Math.floor(districtNum));
        const seed = options?.endlessSeed ?? this.endlessSeed;
        this.startRun(rng, {
            ...options,
            districtIndex: 4,
            campaignMode: true,
        });
        const layout = generateProceduralStreet(d, seed, options?.biomeOverride, options?.missionOverride);
        this.endlessMode = true;
        this.endlessDistrict = d;
        this.endlessSeed = seed;
        this.endlessThreat = layout.threat;
        this.activeBiome = layout.biome;
        this.activeMission = layout.mission;
        this.activeMutator = layout.threat.mutator;
        this.district = layout.districtSpec;
        this.districtIndex = layout.districtSpec.index;
        this.timeLeft = layout.districtSpec.timeLimit;
        this.streetProps = layout.props;
        this.acidPools = [];
        this.fireSlicks = [];
        this.carAlarms = [];
        this._carAlarmCooldowns.clear();
        this._dashTaggedIds.clear();
        this.holdoutProgress = 0;
        this.holdoutDraftGiven = false;

        this.barrels = layout.barrelSpawns.map((b) => ({ id: this._nextId++, x: b.x, z: b.z, alive: true }));
        this.empPylons = layout.empSpawns.map((e) => ({
            id: this._nextId++,
            x: e.x,
            z: e.z,
            cooldown: 0,
            chargeProgress: 0,
        }));
        this.generators = layout.generatorSpawns.map((g) => ({
            id: this._nextId++,
            x: g.x,
            z: g.z,
            progress: 0,
            hacked: false,
        }));

        if (layout.mission === 'hive_purge') {
            this.souls = [];
            const hiveHp = Math.round(210 * layout.threat.hpScale);
            this.hives = layout.hiveSpawns.map((h) => ({
                id: this._nextId++,
                x: h.x,
                z: h.z,
                hp: hiveHp,
                maxHp: hiveHp,
                alive: true,
                flashTimer: 0,
                spawnTimer: 5.5 + rng() * 3.0,
            }));
        } else if (layout.mission === 'holdout') {
            this.souls = [];
            this.hives = [];
            this.convoyVan = null;
        } else if (layout.mission === 'convoy') {
            this.souls = [];
            this.hives = [];
            this.convoyVan = {
                active: true,
                x: -14.5,
                z: 0.4,
                startX: -14.5,
                endX: 14.5,
                progress: 0,
                escorting: false,
                draftGiven: false,
            };
            this.px = -10.8;
            this.pz = 0.4;
        } else {
            this.hives = [];
            this.convoyVan = null;
            // Ensure souls are placed safely clear of procedural cover props
            const candidateSpots = [
                { x: -16.2, z: -5.4 },
                { x: -3.2, z: -7.2 },
                { x: 15.8, z: -5.8 },
                { x: -16.8, z: 6.2 },
                { x: 0.4, z: 7.4 },
                { x: 17.0, z: 5.2 },
                { x: -7.4, z: -7.6 },
                { x: 7.4, z: -7.6 },
                { x: -7.4, z: 7.6 },
                { x: 7.4, z: 7.6 },
            ];
            this.souls = candidateSpots.slice(0, this.district.targetSouls).map((s) => {
                const probe = { x: s.x, z: s.z };
                this._pushOutProps(probe, 1.35);
                return {
                    id: this._nextId++,
                    x: probe.x,
                    z: probe.z,
                    saved: false,
                    rescueProgress: 0,
                    isVip: false,
                };
            });
        }

        // Replace initial street crowd with Endless Biome pack including Spitter & Howler elites!
        this.zombies = [];
        const initialPack: Array<[number, number, ZombieKind]> = [
            [4.8, 2.2, 'shambler'],
            [6.8, -1.6, 'runner'],
            [-5.2, 2.8, 'shambler'],
            [-7.4, -2.0, 'runner'],
            [8.6, 3.6, 'spitter'],
            [-9.2, -3.4, 'howler'],
            [11.4, 0.8, 'shield'],
            [-11.8, 1.2, 'bomber'],
            [14.2, -1.2, 'brute'],
            [-14.0, 2.4, 'spitter'],
            [12.8, -4.4, 'howler'],
            [10.4, -3.2, 'stalker'],
            [5.4, -5.2, 'shambler'],
        ];
        for (const [x, z, kind] of initialPack) {
            this._pushZombieAt(x, z, kind);
        }
        for (let i = 0; i < 4; i++) {
            this._spawnZombie(rng);
        }
        this.activeEvolution = this.getActiveEvolution();
        return layout;
    }


    /** Mode #3: 3-Round Back-to-Back Boss Arena Gauntlet (Juggernaut -> Plague Queen -> Voltaic Warden)! */
    public startBossRushStage(
        roundIdx: number,
        rng: () => number = Math.random,
        options?: ZrRunOptions & { carryElapsedSec?: number }
    ): ProceduralStreetLayout {
        const round = Math.max(0, Math.min(2, Math.floor(roundIdx)));
        const setups: readonly { biome: ZrBiomeId; variant: ZrBossVariant; distNum: number; hp: number }[] = [
            { biome: 'cargo_docks', variant: 'juggernaut', distNum: 6, hp: 920 },
            { biome: 'subway_yard', variant: 'plague_queen', distNum: 8, hp: 1080 },
            { biome: 'neon_plaza', variant: 'voltaic_warden', distNum: 10, hp: 1240 },
        ];
        const st = setups[round];
        const layout = this.startEndlessDistrict(st.distNum, rng, {
            ...options,
            biomeOverride: st.biome,
            missionOverride: 'rescue',
        });
        this.endlessMode = false;
        this.bossRushMode = true;
        this.bossRushRound = round;
        this.bossRushElapsedSec = options?.carryElapsedSec ?? 0;
        this.timeLeft = 180;
        this.souls = [];
        this.hives = [];
        this.convoyVan = null;
        this.soulEnergy = Math.max(this.soulEnergy, 34);
        this.px = -6.5;
        this.pz = 0.4;
        // Trim initial street pack to a clean elite boss escort squad!
        this.zombies = [];
        const escort: Array<[number, number, ZombieKind]> = [
            [6.8, -3.2, 'runner'],
            [7.4, 3.0, 'stalker'],
            [11.2, -1.5, 'spitter'],
            [11.8, 2.2, 'shield'],
        ];
        for (const [x, z, k] of escort) this._pushZombieAt(x, z, k);
        this.spawnStreetBoss(st.variant);
        if (this.boss) {
            this.boss.hp = st.hp;
            this.boss.maxHp = st.hp;
            this.boss.x = 8.5;
            this.boss.z = 0.2;
        }
        return layout;
    }


    /** Stage 9: Weekly Global-Seed Mutator Cup (ISO Week YYYY-Www, 6 rotating rule-bending cups + Platinum/Gold/Silver/Bronze). */
    public startWeeklyCupDistrict(
        districtNum: number,
        rng: () => number = Math.random,
        options?: ZrRunOptions & { forceCupIndex?: number; dateOverride?: Date; carryWeeklyScore?: number }
    ): ProceduralStreetLayout {
        const d = Math.max(6, Math.floor(districtNum));
        const info = getZrWeeklyCup(options?.dateOverride ?? new Date(), options?.forceCupIndex);
        const layout = this.startEndlessDistrict(d, rng, {
            ...options,
            endlessSeed: info.seed,
        });
        this.weeklyCupMode = true;
        this.weeklyWeekKey = info.weekKey;
        this.weeklyCup = info.cup;
        this.weeklyScore = options?.carryWeeklyScore ?? 0;
        this.weeklyMedal = evaluateWeeklyMedal(info.cup, this.weeklyScore);

        const mods = info.cup.modifiers;
        this.dashMaxCooldown = Math.max(0.32, this.dashMaxCooldown * mods.dashCooldownMult);
        if (mods.startingBoons > 0 && Object.keys(this.boonStacks).length === 0) {
            const starters: ZrBoonId[] = ['fire_rate_up', 'pierce_round', 'crit_boom'];
            for (let i = 0; i < Math.min(mods.startingBoons, starters.length); i++) {
                this.applyBoon(starters[i]);
            }
        }
        if (mods.enemyCountMult > 1.05) {
            this.district = {
                ...this.district,
                maxZombies: Math.round(this.district.maxZombies * mods.enemyCountMult),
            };
            const extra = Math.min(8, Math.round(6 * (mods.enemyCountMult - 1)));
            for (let i = 0; i < extra; i++) this._spawnZombie(rng);
        }
        if (mods.forceBossRushWave && !this.boss) {
            const variants: ZrBossVariant[] = ['juggernaut', 'plague_queen', 'voltaic_warden', 'driller'];
            const v = variants[(d - 6) % variants.length];
            this.spawnStreetBoss(v);
            const spawned = this.boss as ZrStreetBoss | null;
            if (spawned) {
                spawned.hp = Math.round(spawned.maxHp * 1.15);
                spawned.maxHp = spawned.hp;
            }
        }
        return layout;
    }


    /** Stage 10: Custom Run Mutator Sandbox with Deterministic Friend Share Code (`ZR-XXXX-...`) & Drill-Reaper Boss! */
    public startCustomRunDistrict(
        districtNum: number,
        cfg: CustomRunConfig,
        rng: () => number = Math.random,
        options?: ZrRunOptions
    ): ProceduralStreetLayout {
        const d = Math.max(6, Math.floor(districtNum));
        const normalized: CustomRunConfig = { ...cfg, game: 'zr' };
        const layout = this.startEndlessDistrict(d, rng, {
            ...options,
            endlessSeed: normalized.seed,
            weaponBranch: normalized.lockBranchC ? 'C' : options?.weaponBranch,
        });
        this.customMode = true;
        this.customConfig = normalized;
        this.customCode = encodeCustomCode(normalized);
        if (normalized.lockBranchC) this.weaponBranch = 'C';
        const hpMult = CUSTOM_HP_MULTS[normalized.enemyHpTier] ?? 1.0;
        const spdMult = CUSTOM_SPD_MULTS[normalized.speedTier] ?? 1.0;
        for (let i = 0; i < this.zombies.length; i++) {
            const z = this.zombies[i];
            z.maxHp = Math.max(12, Math.round(z.maxHp * hpMult));
            z.hp = z.maxHp;
            z.speed = Number((z.speed * spdMult).toFixed(2));
        }
        if (normalized.specialMode === 1) {
            // 1.6x Street Swarm!
            this.district = { ...this.district, maxZombies: Math.round(this.district.maxZombies * 1.6) };
            for (let i = 0; i < 6; i++) this._spawnZombie(rng);
        }
        if (normalized.bossEveryStage) {
            const bossOrder: ZrBossVariant[] = ['driller', 'juggernaut', 'plague_queen', 'voltaic_warden'];
            const v = bossOrder[(d - 6) % bossOrder.length];
            this.spawnStreetBoss(v);
            const spawned = this.boss as ZrStreetBoss | null;
            if (spawned) {
                spawned.maxHp = Math.max(320, Math.round(spawned.maxHp * hpMult));
                spawned.hp = spawned.maxHp;
            }
        }
        return layout;
    }

    /** Stage 13: True Ending Secret Finale — ZERO REACTOR (D6) vs DRILL-REAPER APEX! */
    public startTrueEndingProtocol(rng: () => number = Math.random, options?: ZrRunOptions): ProceduralStreetLayout {
        const layout = this.startEndlessDistrict(6, rng, {
            ...options,
            biomeOverride: 'zero_reactor',
            missionOverride: 'rescue',
        });
        this.trueEndingMode = true;
        this.spawnStreetBoss('driller');
        const b = this.boss as ZrStreetBoss | null;
        if (b) {
            b.name = 'DRILL-REAPER APEX';
            b.maxHp = Math.max(1250, Math.round(b.maxHp * 1.25));
            b.hp = b.maxHp;
        }
        this._spawnDistrictIntelTape(5, options?.collectedIntel);
        return layout;
    }

    private _spawnDistrictIntelTape(stageIdx: number, alreadyCollected?: string[]): void {
        const spec = getIntelForStage('zr', stageIdx);
        if (!spec || (alreadyCollected && alreadyCollected.includes(spec.id))) {
            this.intelTape = null;
            return;
        }
        const spots = [
            { x: -7.6, z: -2.4 },
            { x: 7.8, z: 2.2 },
            { x: -8.2, z: 3.6 },
            { x: 6.4, z: -3.2 },
            { x: -6.8, z: -4.2 },
            { x: 4.8, z: -2.6 },
        ];
        const pt = spots[stageIdx % spots.length];
        this.intelTape = { id: spec.id, code: spec.code, x: pt.x, z: pt.z, collected: false };
    }

    /** Stage 13: Apply a Mid-Run Tactical Encounter Event choice deterministically! */
    public applyEncounterEffect(eff: EncounterChoiceEffect): void {
        if (eff.dmgBonusPct) {
            this.encounterDmgMult += eff.dmgBonusPct / 100;
        }
        if (eff.hpDelta) {
            this.hp = Math.max(12, Math.min(this.maxHp, this.hp + eff.hpDelta));
        }
        if (eff.soulOrSlowRefill) {
            this.soulEnergy = Math.max(this.soulEnergy, 40);
        }
        if (eff.collateralDelta) {
            this.collateralPercent = Math.max(0, Math.min(95, this.collateralPercent + eff.collateralDelta));
        }
    }

    /** Stage 9: Tactical Midnight Weapon Lab / Firing Range (all 8 weapons, 24 branches, 4 agents, respawning dummies & live DPS!). */
    public startFiringRange(rng: () => number = Math.random, options?: ZrRunOptions): void {
        this.startRun(rng, {
            ...options,
            districtIndex: 0,
            campaignMode: false,
        });
        this.rangeMode = true;
        this.rangeSuperBuild = false;
        this.rangeBossMode = false;
        this.rangeDummyTimer = 0;
        this._rangeDummyEngaged = false;
        this._rangeBossRespawnTimer = 0;
        this._rangeHomes.clear();
        this.dpsMeter.reset();
        this.timeLeft = 9999;
        this.soulEnergy = 99;
        this.souls = [];
        this.hives = [];
        this.convoyVan = null;
        this.generators = [];
        this.px = -4.2;
        this.pz = 0.0;
        this.yaw = Math.PI * 0.5;
        this.zombies = [];

        const slots: Array<{ x: number; z: number; kind: ZombieKind; hp: number; patrolAmp: number }> = [
            // Dense 4-zombie AoE/Chain Cluster
            { x: 4.8, z: -1.4, kind: 'shambler', hp: 160, patrolAmp: 0 },
            { x: 6.2, z: -0.4, kind: 'shambler', hp: 160, patrolAmp: 0 },
            { x: 5.4, z: 1.4, kind: 'shambler', hp: 160, patrolAmp: 0 },
            { x: 7.4, z: 0.9, kind: 'runner', hp: 140, patrolAmp: 0 },
            // Frontal Riot Shield Test Dummy
            { x: 3.4, z: -4.2, kind: 'shield', hp: 220, patrolAmp: 0 },
            // Moving Strafe Target
            { x: 1.2, z: 4.8, kind: 'runner', hp: 180, patrolAmp: 3.4 },
            // Heavy 2600 HP Armored Brute Dummy (tracks TTK!)
            { x: 11.4, z: 0.0, kind: 'brute', hp: 2600, patrolAmp: 0 },
        ];
        for (let i = 0; i < slots.length; i++) {
            const sl = slots[i];
            this._pushZombieAt(sl.x, sl.z, sl.kind);
            const z = this.zombies[this.zombies.length - 1];
            z.hp = sl.hp;
            z.maxHp = sl.hp;
            z.yaw = -Math.PI * 0.5;
            this._rangeHomes.set(z.id, { x: sl.x, z: sl.z, kind: sl.kind, maxHp: sl.hp, patrolAmp: sl.patrolAmp, respawnTimer: 0 });
        }
    }

    public setRangeWeapon(wid: ZrWeaponId): void {
        if (!ZR_WEAPONS[wid]) return;
        this.weaponId = wid;
        this._syncMagToWeapon();
        if (this.rangeSuperBuild) {
            this._applySuperBuildBoonsForWeapon(wid);
        }
        this.activeEvolution = this.getActiveEvolution();
    }

    private _syncMagToWeapon(): void {
        const wSpec = ZR_WEAPONS[this.weaponId];
        this.magMax = wSpec.magSize;
        this.magAmmo = wSpec.magSize;
        this.reloading = false;
        this.reloadTimer = 0;
        this.reloadDuration = wSpec.reloadSec;
        this.reloadProgress = 0;
        this.activeReloadAttempted = false;
        this._reloadMagInEmitted = false;
    }

    private _startReload(ev: ZrStepEvents): void {
        if (this.reloading) return;
        const wSpec = ZR_WEAPONS[this.weaponId];
        const fireRateBoost = 1 + this.getBoonStacks('fire_rate_up') * 0.12 + (this.overdriveTimer > 0 ? 0.2 : 0);
        this.reloading = true;
        this.reloadDuration = Math.max(0.55, wSpec.reloadSec / fireRateBoost);
        this.reloadTimer = this.reloadDuration;
        this.reloadProgress = 0;
        this.activeReloadAttempted = false;
        this._reloadMagInEmitted = false;
        ev.reloadEvent = 'start';
    }

    private _completePerfectReload(ev: ZrStepEvents): void {
        this.magAmmo = this.magMax;
        this.reloading = false;
        this.reloadTimer = 0;
        this.reloadProgress = 0;
        this.activeReloadAttempted = false;
        this._reloadMagInEmitted = false;
        this.perfectReloadTimer = ZR_PERFECT_RELOAD_BUFF_SEC;
        this.perfectReloadShotsLeft = ZR_PERFECT_RELOAD_SHOTS;
        this.aimBloom = Math.min(this.aimBloom, 0.04);
        ev.reloadEvent = 'perfect';
    }

    private _updateCoverBrace(): void {
        let bestDistSq = ZR_COVER_BRACE_DIST * ZR_COVER_BRACE_DIST;
        let foundId: string | null = null;
        for (let i = 0; i < this.streetProps.length; i++) {
            const pr = this.streetProps[i];
            const hx = pr.sx * 0.5;
            const hz = pr.sz * 0.5;
            const dx = this.px - pr.x;
            const dz = this.pz - pr.z;
            let lx = dx;
            let lz = dz;
            if (Math.abs(pr.rotY) > 0.001) {
                const rad = (pr.rotY * Math.PI) / 180;
                const c = Math.cos(rad);
                const s = Math.sin(rad);
                lx = dx * c - dz * s;
                lz = dx * s + dz * c;
            }
            const cx = Math.max(-hx, Math.min(hx, lx));
            const cz = Math.max(-hz, Math.min(hz, lz));
            const dSq = (lx - cx) * (lx - cx) + (lz - cz) * (lz - cz);
            if (dSq <= bestDistSq) {
                bestDistSq = dSq;
                foundId = pr.id;
            }
        }
        this.inCover = foundId !== null;
        this.coverPropId = foundId;
    }

    private _maybeDropLoot(x: number, z: number, kind: ZombieKind | 'boss' | 'crate', rng: () => number): void {
        if (this.rangeMode) return;
        let dropChance = 0.14;
        if (kind === 'boss' || kind === 'crate' || kind === 'brute') dropChance = 1.0;
        else if (kind === 'shield' || kind === 'bomber' || kind === 'spitter' || kind === 'howler' || kind === 'stalker') dropChance = 0.65;
        if (rng() > dropChance) return;

        const r = rng();
        let tier: ZrLootTier = 'tech';
        if (kind === 'boss' || (kind === 'brute' && r > 0.45) || (kind === 'crate' && r > 0.5) || r > 0.88) {
            tier = 'relic';
        } else if (kind === 'crate' || kind === 'brute' || kind === 'shield' || kind === 'stalker' || r > 0.52) {
            tier = 'mod';
        }
        const meta: Record<ZrLootTier, { label: string; credits: number }> = {
            tech: { label: '战术芯片', credits: 28 },
            mod: { label: '精密枪管', credits: 55 },
            relic: { label: '机密黑匣', credits: 110 },
        };
        if (this.lootDrops.length >= 14) {
            const idx = this.lootDrops.findIndex((d) => d.collected);
            if (idx >= 0) this.lootDrops.splice(idx, 1);
            else this.lootDrops.shift();
        }
        this.lootDrops.push({
            id: this._nextId++,
            x: Math.max(-ZR_WORLD_HALF_X + 2.0, Math.min(ZR_WORLD_HALF_X - 2.0, x + (rng() - 0.5) * 0.7)),
            z: Math.max(-8.4, Math.min(8.4, z + (rng() - 0.5) * 0.7)),
            tier,
            label: meta[tier].label,
            credits: meta[tier].credits,
            life: 28.0,
            collected: false,
        });
    }

    private _emitGunfireAlert(radius: number, ev: ZrStepEvents): void {
        if (this.rangeMode) return;
        const rSq = radius * radius;
        for (let i = 0; i < this.zombies.length; i++) {
            const z = this.zombies[i];
            if (!z.alive || z.alerted) continue;
            const dx = z.x - this.px;
            const dz = z.z - this.pz;
            if (dx * dx + dz * dz <= rSq) {
                z.alerted = true;
                z.alertPingTimer = 0.85;
                ev.zombiesAlerted.push({ x: z.x, z: z.z });
            }
        }
    }

    public cycleRangeOperator(): ZrOperatorSpec {
        const idx = ZR_OPERATORS.findIndex((o) => o.id === this.operatorId);
        const next = ZR_OPERATORS[(idx + 1) % ZR_OPERATORS.length];
        this.operatorId = next.id;
        const vitalBonus = this.getBoonStacks('vital_shield') * 30;
        this.maxHp = 100 + this.upgrades.maxHp * 15 + vitalBonus + next.maxHpBonus;
        this.hp = this.maxHp;
        this.dashMaxCooldown = Math.max(0.65, 1.6 * (1 - this.upgrades.dashCd * 0.1) * next.dashCdMult);
        return next;
    }

    private _applySuperBuildBoonsForWeapon(wid: ZrWeaponId): void {
        this.boonStacks = { fire_rate_up: 2, crit_boom: 2, pierce_round: 2 };
        const evoSpec = ZR_EVOLUTIONS.find((e) => e.weapon === wid);
        if (evoSpec) {
            this.boonStacks[evoSpec.boon] = Math.max(this.boonStacks[evoSpec.boon] ?? 0, evoSpec.minStacks);
        }
        this.activeEvolution = this.getActiveEvolution();
    }

    public toggleRangeSuperBuild(): boolean {
        this.rangeSuperBuild = !this.rangeSuperBuild;
        if (this.rangeSuperBuild) {
            this.weaponBranch = 'C';
            this._applySuperBuildBoonsForWeapon(this.weaponId);
            this.wingman = { active: true, angle: 0, x: this.px + 2.2, z: this.pz, life: 999, maxLife: 999, fireTimer: 0.2 };
        } else {
            this.boonStacks = {};
            this.activeEvolution = null;
            this.wingman.active = false;
        }
        return this.rangeSuperBuild;
    }

    public toggleRangeBossDummy(): boolean {
        this.rangeBossMode = !this.rangeBossMode;
        this.rangeDummyTimer = 0;
        this._rangeDummyEngaged = false;
        this._rangeBossRespawnTimer = 0;
        if (this.rangeBossMode) {
            this.spawnStreetBoss('juggernaut');
            if (this.boss) {
                this.boss.x = 12.2;
                this.boss.z = -2.2;
                this.boss.hp = 3000;
                this.boss.maxHp = 3000;
            }
        } else {
            this.boss = null;
        }
        return this.rangeBossMode;
    }

    public resetRangeTelemetry(): void {
        this.dpsMeter.reset();
        this.rangeDummyTimer = 0;
        this._rangeDummyEngaged = false;
        this._rangeBossRespawnTimer = 0;
        this.soulEnergy = 99;
        this.collateralPercent = 0;
        for (let i = 0; i < this.zombies.length; i++) {
            const z = this.zombies[i];
            const home = this._rangeHomes.get(z.id);
            if (home) {
                z.alive = true;
                z.hp = home.maxHp;
                z.maxHp = home.maxHp;
                z.x = home.x;
                z.z = home.z;
                z.vx = 0;
                z.vz = 0;
                z.shieldBroken = false;
                home.respawnTimer = 0;
            }
        }
        if (this.boss) {
            this.boss.alive = true;
            this.boss.hp = this.boss.maxHp;
            this.boss.phase = 1;
        }
    }

    private _addWeeklyScore(rawPoints: number): void {
        if (!this.weeklyCupMode || !this.weeklyCup || rawPoints <= 0) return;
        this.weeklyScore += Math.round(rawPoints * this.weeklyCup.modifiers.scoreMult);
        this.weeklyMedal = evaluateWeeklyMedal(this.weeklyCup, this.weeklyScore);
    }

    /** Apply one of the 3 offered Soul Boons and resume live combat cleanly. */
    public applyBoon(id: ZrBoonId): boolean {
        const spec = ZR_BOONS.find((b) => b.id === id);
        if (!spec) return false;
        const cur = this.getBoonStacks(id);
        if (cur >= spec.maxStacks) return false;
        const prevEvoId = this.activeEvolution?.id ?? null;
        this.boonStacks[id] = cur + 1;
        if (id === 'vital_shield') {
            this.maxHp += 30;
            this.hp = Math.min(this.maxHp, this.hp + 35);
        }
        const nextEvo = this.getActiveEvolution();
        if (nextEvo && nextEvo.id !== prevEvoId) {
            this._pendingEvoAwakened = nextEvo;
        }
        this.pendingDraft = null;
        return true;
    }

    /** Current 18s 3-stage wave pacing phase: tension build (0-9s), elite surge (9-13.5s), breather (13.5-18s). */
    public getWaveStage(): 'build' | 'surge' | 'breather' {
        const phase = this._waveClock % 18.0;
        if (phase < 9.0) return 'build';
        if (phase < 13.5) return 'surge';
        return 'breather';
    }

    /** Trigger 30s Blood-Moon Overtime for a Golden VIP Soul worth 1.8x district credits! */
    public startOvertime(rng: () => number = Math.random): boolean {
        if (!this.extractionOpen || this.overtimeActive || this.finished) return false;
        this.overtimeActive = true;
        this.timeLeft = ZR_OVERTIME_SEC;
        // Spawn Golden VIP Soul on the far opposite side of the street!
        const vipX = this.px >= 0 ? -15.5 : 15.5;
        const vipZ = rng() > 0.5 ? -5.6 : 5.6;
        this.souls.push({
            id: this._nextId++,
            x: vipX,
            z: vipZ,
            saved: false,
            rescueProgress: 0,
            isVip: true,
        });
        // Surge blood-moon reinforcement wave!
        for (let i = 0; i < 6; i++) {
            this._spawnZombie(rng);
        }
        return true;
    }

    /** Compute Insurance Payout factoring combo multiplier, collateral deduction, meta insurance, VIP & Hazard Contracts. */
    public computeInsurancePayout(cleared: boolean): ZrInsurancePayout {
        let progressRatio = 1;
        if (!cleared) {
            if (this.bossRushMode && this.boss) {
                progressRatio = Math.min(0.85, 1 - this.boss.hp / Math.max(1, this.boss.maxHp));
            } else if (this.activeMission === 'convoy' && this.convoyVan) {
                progressRatio = Math.min(0.85, this.convoyVan.progress);
            } else if (this.activeMission === 'holdout') {
                progressRatio = Math.min(0.85, this.holdoutProgress);
            } else if (this.activeMission === 'hive_purge' && this.hives.length > 0) {
                const killedHives = this.hives.length - this.getRemainingHives();
                progressRatio = Math.min(0.85, killedHives / this.hives.length);
            } else {
                const saved = this.getSavedSoulCount();
                progressRatio = Math.min(0.85, saved / Math.max(1, this.district.targetSouls));
            }
        }
        const baseReward = Math.round(
            (this.bossRushMode ? (this.bossRushRound >= 2 ? 600 : 220) : this.district.baseReward) * progressRatio
        );
        const comboBonus = Math.round(baseReward * Math.min(0.65, this.maxCombo * 0.025));
        const insuranceMitigation = 1 - this.upgrades.insurance * 0.12;
        const effectivePenaltyPct = Math.min(75, Math.round(this.collateralPercent * 0.65 * insuranceMitigation));
        const vipMultiplier = this.vipSaved ? ZR_OVERTIME_PAYOUT_MULT : 1.0;
        let contractMultiplier = 1.0;
        for (let i = 0; i < this.activeContracts.length; i++) {
            const cSpec = ZR_CONTRACTS.find((c) => c.id === this.activeContracts[i]);
            if (cSpec) contractMultiplier += cSpec.bonusMult;
        }
        const raw =
            (baseReward + comboBonus + this.bonusCredits) *
            (1 - effectivePenaltyPct / 100) *
            vipMultiplier *
            contractMultiplier;
        const lootBonus = cleared ? Math.round(this.lootBagValue * ZR_LOOT_EXTRACT_MULT) : 0;
        const safePocketKept = cleared ? 0 : this.safePocketValue;
        const totalCredits = Math.max(cleared ? 35 : 15, Math.round(raw)) + lootBonus + safePocketKept;
        return {
            districtIndex: this.districtIndex,
            baseReward,
            comboBonus,
            collateralPenaltyPct: effectivePenaltyPct,
            vipMultiplier,
            contractMultiplier: Number(contractMultiplier.toFixed(2)),
            lootBonus,
            safePocketKept,
            totalCredits,
            vipSaved: this.vipSaved,
        };
    }

    /** Deploy a Soul-powered tactical street gadget ([Q] Auto-Sentry Turret = 10 Soul, [R] Cryo-Heal Beacon = 12 Soul). */
    public deployGadget(kind: ZrGadgetKind): boolean {
        const cost = kind === 'sentry' ? 10 : 12;
        if (this.soulEnergy < cost || this.finished) return false;
        this.soulEnergy -= cost;
        const fwdX = Math.sin(this.yaw);
        const fwdZ = Math.cos(this.yaw);
        const gx = Math.max(-ZR_WORLD_HALF_X + 2.2, Math.min(ZR_WORLD_HALF_X - 2.2, this.px + fwdX * 1.9));
        const gz = Math.max(-8.2, Math.min(8.2, this.pz + fwdZ * 1.9));
        if (this.gadgets.length >= 3) {
            this.gadgets.shift();
        }
        const durMult = this.getOperatorSpec().gadgetDurMult;
        const maxLife = (kind === 'sentry' ? 18.0 : 16.0) * durMult;
        this.gadgets.push({
            id: this._nextId++,
            kind,
            x: gx,
            z: gz,
            yaw: this.yaw,
            life: maxLife,
            maxLife,
            fireTimer: 0.25,
            radius: kind === 'sentry' ? 9.5 : 4.9,
        });
        return true;
    }

    /** Deploy Orbital Companion 「幽灵伴飞翼机 / SOUL WINGMAN」 ([G], 14 Soul, 22s auto-fire & soul rescue boost!). */
    public deployWingman(): boolean {
        if (this.soulEnergy < 14 || this.finished) return false;
        this.soulEnergy -= 14;
        const dur = 22.0 * this.getOperatorSpec().gadgetDurMult;
        this.wingman.active = true;
        this.wingman.maxLife = dur;
        this.wingman.life = dur;
        this.wingman.fireTimer = 0.15;
        this.wingman.x = this.px + 2.2;
        this.wingman.z = this.pz;
        return true;
    }
    public spawnStreetBoss(variantOverride?: ZrBossVariant): void {
        if (this.boss && this.boss.alive) return;
        const spawnX = this.px >= 0 ? -14.5 : 14.5;
        const hp = this.endlessThreat ? this.endlessThreat.bossHp : 820;
        const variant: ZrBossVariant = variantOverride ?? this.endlessThreat?.bossVariant ?? 'juggernaut';
        const name =
            variant === 'driller'
                ? `DRILL-REAPER · 装甲钻机王`
                : variant === 'plague_queen'
                  ? `∞ 剧毒瘟疫母体 · D${this.endlessDistrict || 8}`
                  : variant === 'voltaic_warden'
                    ? `∞ 雷霆典狱长 · D${this.endlessDistrict || 10}`
                    : this.endlessMode
                      ? `∞ 血月巨兽 · D${this.endlessDistrict}`
                      : '暴君畸变巨兽';
        const finalHp = variant === 'driller' ? Math.round(hp * 1.2) : hp;
        this.boss = {
            active: true,
            alive: true,
            variant,
            name,
            x: spawnX,
            z: 0.5,
            vx: 0,
            vz: 0,
            yaw: Math.atan2(this.px - spawnX, this.pz - 0.5),
            hp: finalHp,
            maxHp: finalHp,
            phase: 1,
            state: 'chase',
            stateTimer: 0,
            stateMaxTimer: 1.0,
            attackCooldown: 2.2,
            chargeDirX: 1,
            chargeDirZ: 0,
            flashTimer: 0,
        };
    }

    /** Complete current district cleanly (called on extraction zone entry or VIP rescue). */
    public completeDistrict(): ZrInsurancePayout {
        this.districtCleared = true;
        this.finished = true;
        this.won = true;
        this.lastPayout = this.computeInsurancePayout(true);
        return this.lastPayout;
    }

    private _rollBoonDraft(rng: () => number): ZrBoonSpec[] {
        const unmaxed: ZrBoonSpec[] = [];
        for (let i = 0; i < ZR_BOONS.length; i++) {
            const b = ZR_BOONS[i];
            if (this.getBoonStacks(b.id) < b.maxStacks) unmaxed.push(b);
        }
        if (unmaxed.length <= 3) {
            const maxed = new Set<string>();
            for (let i = 0; i < ZR_BOONS.length; i++) {
                if (this.getBoonStacks(ZR_BOONS[i].id) >= ZR_BOONS[i].maxStacks) maxed.add(ZR_BOONS[i].id);
            }
            return pickUniqueDraft(ZR_BOONS, 3, rng, maxed);
        }

        const chosen: ZrBoonSpec[] = [];
        const pickedIds = new Set<string>();
        const pickFrom = (pool: ZrBoonSpec[]): ZrBoonSpec | null => {
            const avail = pool.filter((b) => !pickedIds.has(b.id));
            if (avail.length === 0) return null;
            const pick = avail[Math.floor(rng() * avail.length) % avail.length];
            pickedIds.add(pick.id);
            chosen.push(pick);
            return pick;
        };

        // Slot 0: When no Super-Weapon Evolution is active yet, prioritize an unmaxed Evolution-path boon for the equipped weapon!
        const weaponEvo = ZR_EVOLUTIONS.find((e) => e.weapon === this.weaponId);
        if (this.activeEvolution === null && weaponEvo) {
            const evoBoon = unmaxed.find((b) => b.id === weaponEvo.boon);
            if (evoBoon) {
                pickedIds.add(evoBoon.id);
                chosen.push(evoBoon);
            }
        }
        if (chosen.length === 0) {
            pickFrom(unmaxed);
        }

        // Slot 1: Archetype synergy / build deepener (matches active boon archetype or weapon's primary synergy archetype)
        const archCounts: Record<string, number> = {};
        for (let i = 0; i < ZR_BOONS.length; i++) {
            const st = this.getBoonStacks(ZR_BOONS[i].id);
            if (st > 0) archCounts[ZR_BOONS[i].archetype] = (archCounts[ZR_BOONS[i].archetype] ?? 0) + st;
        }
        let targetArch: string | null = null;
        let bestArchCount = 0;
        for (const [arch, cnt] of Object.entries(archCounts)) {
            if (cnt > bestArchCount) {
                bestArchCount = cnt;
                targetArch = arch;
            }
        }
        if (!targetArch) {
            const evoSpecBoon = weaponEvo ? ZR_BOONS.find((b) => b.id === weaponEvo.boon) : null;
            targetArch = evoSpecBoon?.archetype ?? 'precision';
        }
        const synergyPool = unmaxed.filter((b) => b.archetype === targetArch && !pickedIds.has(b.id));
        if (!pickFrom(synergyPool)) {
            pickFrom(unmaxed);
        }

        // Slot 2: Survival / utility card (HP/sustain/mobility/crowd-control)
        const utilityIds = new Set<ZrBoonId>([
            'vital_shield',
            'vamp_combo',
            'dash_barrage',
            'soul_magnet',
            'frost_nova',
            'rubber_ricochet',
        ]);
        const utilityPool = unmaxed.filter((b) => utilityIds.has(b.id) && !pickedIds.has(b.id));
        if (!pickFrom(utilityPool)) {
            pickFrom(unmaxed);
        }

        return chosen;
    }

    private _pushZombieAt(x: number, z: number, kind: ZombieKind): void {
        const custHp = this.customMode && this.customConfig ? CUSTOM_HP_MULTS[this.customConfig.enemyHpTier] ?? 1.0 : 1.0;
        const custSpd = this.customMode && this.customConfig ? CUSTOM_SPD_MULTS[this.customConfig.speedTier] ?? 1.0 : 1.0;
        const tierMult = (this.endlessThreat ? this.endlessThreat.hpScale : 1 + this.districtIndex * 0.12) * custHp;
        const spdMult =
            (this.endlessThreat ? this.endlessThreat.speedScale : 1.0) *
            (this.hasContract('blood_speed') ? 1.22 : 1.0) *
            (this.activeMutator === 'blood_frenzy' ? 1.14 : 1.0) *
            custSpd;
        const baseHp =
            kind === 'brute'
                ? 115
                : kind === 'shield'
                  ? 82
                  : kind === 'howler'
                    ? 64
                    : kind === 'stalker'
                      ? 54
                      : kind === 'spitter'
                        ? 46
                        : kind === 'bomber'
                          ? 42
                          : kind === 'runner'
                            ? 38
                            : 52;
        const maxHp = Math.round(baseHp * tierMult);
        const baseSpd =
            kind === 'runner'
                ? 5.3
                : kind === 'stalker'
                  ? 4.95
                  : kind === 'brute'
                    ? 2.5
                    : kind === 'shield'
                      ? 2.75
                      : kind === 'bomber'
                        ? 4.0
                        : kind === 'howler'
                          ? 3.45
                          : kind === 'spitter'
                            ? 3.1
                            : 3.3;
        this.zombies.push({
            id: this._nextId++,
            kind,
            alive: true,
            x,
            z,
            vx: 0,
            vz: 0,
            yaw: Math.atan2(this.px - x, this.pz - z),
            hp: maxHp,
            maxHp,
            radius: kind === 'brute' ? 0.92 : kind === 'shield' ? 0.72 : kind === 'howler' ? 0.64 : 0.56,
            speed: baseSpd * spdMult,
            flashTimer: 0,
            hitRecoilTimer: 0,
            shieldBroken: false,
            actionTimer: kind === 'stalker' ? 2.6 : kind === 'spitter' ? 1.8 : kind === 'howler' ? 2.2 : 0,
            alerted: this.rangeMode || this.overtimeActive || Math.hypot(x - this.px, z - this.pz) <= 11.5,
            alertPingTimer: 0,
        });
    }

    private _spawnZombie(rng: () => number, forceKind?: ZombieKind): void {
        const edge = rng() > 0.5 ? 1 : -1;
        const x = edge * (18.5 + rng() * 4.5);
        const z = (rng() - 0.5) * 13.5;
        let kind: ZombieKind;
        if (forceKind) {
            kind = forceKind;
        } else {
            const d = this.district;
            const r = rng();
            const spitterW = this.endlessThreat
                ? this.endlessThreat.spitterWeight + (this.activeMutator === 'acid_rain' ? 0.08 : 0)
                : 0;
            const howlerW = this.endlessThreat ? this.endlessThreat.howlerWeight : 0;
            const stalkerW = this.endlessThreat || this.bossRushMode ? 0.09 : 0;
            if (r < stalkerW) kind = 'stalker';
            else if (r < stalkerW + spitterW) kind = 'spitter';
            else if (r < stalkerW + spitterW + howlerW) kind = 'howler';
            else if (r < stalkerW + spitterW + howlerW + d.bomberWeight) kind = 'bomber';
            else if (r < stalkerW + spitterW + howlerW + d.bomberWeight + d.shieldWeight) kind = 'shield';
            else if (r < stalkerW + spitterW + howlerW + d.bomberWeight + d.shieldWeight + d.bruteWeight) kind = 'brute';
            else if (r < stalkerW + spitterW + howlerW + d.bomberWeight + d.shieldWeight + d.bruteWeight + d.runnerWeight)
                kind = 'runner';
            else kind = 'shambler';
        }
        this._pushZombieAt(x, z, kind);
    }

    public queueBomberDetonation(x: number, z: number, zombieId?: number, chainDepth = 1): void {
        if (this._pendingDetonations.length >= 16) return;
        this._pendingDetonations.push({
            kind: 'bomber',
            x,
            z,
            zombieId,
            delay: ZR_DOMINO_DELAY_SEC,
            chainDepth,
        });
    }

    private _queueNearbyBarrels(cx: number, cz: number, range: number, chainDepth: number): void {
        for (let fi = 0; fi < this.barrels.length; fi++) {
            const other = this.barrels[fi];
            if (!other.alive || other.ignited) continue;
            if (Math.hypot(other.x - cx, other.z - cz) <= range) {
                other.ignited = true;
                if (this._pendingDetonations.length < 16) {
                    this._pendingDetonations.push({
                        kind: 'barrel',
                        barrelId: other.id,
                        x: other.x,
                        z: other.z,
                        delay: ZR_DOMINO_DELAY_SEC,
                        chainDepth,
                    });
                }
            }
        }
    }

    private _triggerBomberExplosion(
        bx: number,
        bz: number,
        ev: ZrStepEvents,
        rng: () => number = Math.random,
        chainDepth = 0
    ): void {
        const radius = 3.9;
        ev.explosions.push({ x: bx, z: bz, radius, kind: 'fire', chainDepth });
        ev.hitstopSec = Math.max(ev.hitstopSec, Math.min(0.095, 0.062 + chainDepth * 0.011));
        for (let i = 0; i < this.zombies.length; i++) {
            const o = this.zombies[i];
            if (!o.alive) continue;
            const d = Math.hypot(o.x - bx, o.z - bz);
            if (d <= radius) {
                o.hp -= 70;
                o.flashTimer = ZR_HIT_FLASH_SEC * 1.4;
                o.shieldBroken = true;
                const nx = d > 0.01 ? (o.x - bx) / d : 1;
                const nz = d > 0.01 ? (o.z - bz) / d : 0;
                const kill = o.hp <= 0;
                if (kill) {
                    o.alive = false;
                    this.kills++;
                    this.soulEnergy = Math.min(99, this.soulEnergy + 1 + this.getBoonStacks('soul_magnet'));
                    if (o.kind === 'bomber') {
                        this.queueBomberDetonation(o.x, o.z, o.id, chainDepth + 1);
                    }
                } else {
                    o.vx += nx * 12;
                    o.vz += nz * 12;
                }
                this.combo++;
                this.comboTimer = ZR_COMBO_WINDOW_SEC;
                if (this.combo > this.maxCombo) this.maxCombo = this.combo;
                ev.hits.push({
                    zombieId: o.id,
                    zombieKind: o.kind,
                    x: o.x,
                    z: o.z,
                    dmg: 70,
                    kill,
                    crit: true,
                    blocked: false,
                    knockX: nx,
                    knockZ: nz,
                    combo: this.combo,
                    knockbackPower: 14.5,
                    overkill: kill,
                });
            }
        }
        // Bomber detonation cascades into nearby Fuel Barrels (0.13s staggered domino link) & damages Boss/Hives!
        this._queueNearbyBarrels(bx, bz, 4.8, chainDepth + 1);
        if (this.boss && this.boss.alive && Math.hypot(this.boss.x - bx, this.boss.z - bz) <= radius + 1.2) {
            this._damageBoss(95, false, ev, rng);
        }
        for (let hi = 0; hi < this.hives.length; hi++) {
            const hv = this.hives[hi];
            if (hv.alive && Math.hypot(hv.x - bx, hv.z - bz) <= radius + 1.2) {
                this._damageHive(hv, 80, ev, rng);
            }
        }
        // Check collateral blast damage to nearby parked vehicles using rotated OBB local distance!
        if (!this.rangeMode) {
            for (let pi = 0; pi < this.streetProps.length; pi++) {
                const pr = this.streetProps[pi];
                if (pr.kind !== 'car') continue;
                const hx = pr.sx * 0.5;
                const hz = pr.sz * 0.5;
                const dx = bx - pr.x;
                const dz = bz - pr.z;
                let lx = dx;
                let lz = dz;
                if (Math.abs(pr.rotY) > 0.001) {
                    const rad = (pr.rotY * Math.PI) / 180;
                    const c = Math.cos(rad);
                    const s = Math.sin(rad);
                    lx = dx * c - dz * s;
                    lz = dx * s + dz * c;
                }
                const cx = Math.max(-hx, Math.min(hx, lx));
                const cz = Math.max(-hz, Math.min(hz, lz));
                if ((lx - cx) * (lx - cx) + (lz - cz) * (lz - cz) <= radius * radius) {
                    this.collateralPercent = Math.min(100, this.collateralPercent + 7.5 * this.district.collateralMult);
                    ev.collateralHit = { x: pr.x, z: pr.z };
                    this._tryTriggerCarAlarm(pr, ev);
                    break;
                }
            }
        }
    }

    private _tryTriggerCarAlarm(pr: StreetProp, ev: ZrStepEvents): void {
        if (this.rangeMode) return;
        if ((this._carAlarmCooldowns.get(pr.id) ?? 0) > 0) return;
        this._carAlarmCooldowns.set(pr.id, 10.5);
        this.carAlarms.push({
            propId: pr.id,
            x: pr.x,
            z: pr.z,
            life: 4.5,
            maxLife: 4.5,
        });
        ev.carAlarmTriggered = { x: pr.x, z: pr.z };
    }

    private _checkCollateralFail(ev: ZrStepEvents): boolean {
        if (!this.rangeMode && this.collateralPercent >= this.getCollateralLimit()) {
            this.finished = true;
            this.won = false;
            this.overdriveTimer = 0;
            this._overdriveArmedCombo = 10;
            this.failReason = 'collateral';
            this.lastPayout = this.computeInsurancePayout(false);
            ev.lost = true;
            ev.failReason = 'collateral';
            return true;
        }
        return false;
    }

    private static _pointToSegDistSq(
        px: number,
        pz: number,
        ax: number,
        az: number,
        bx: number,
        bz: number
    ): number {
        const abx = bx - ax;
        const abz = bz - az;
        const lenSq = abx * abx + abz * abz;
        if (lenSq <= 1e-8) {
            const dx = px - ax;
            const dz = pz - az;
            return dx * dx + dz * dz;
        }
        let t = ((px - ax) * abx + (pz - az) * abz) / lenSq;
        if (t < 0) t = 0;
        else if (t > 1) t = 1;
        const cx = ax + abx * t;
        const cz = az + abz * t;
        const dx = px - cx;
        const dz = pz - cz;
        return dx * dx + dz * dz;
    }

    /**
     * Zero-allocation swept 2D segment vs rotated street prop OBB intersection.
     * Transforms segment endpoints into the prop's local `rotY` frame and returns hit `t` in `[0, 1]`, or `-1` on miss.
     */
    public static segmentIntersectsProp(
        ax: number,
        az: number,
        bx: number,
        bz: number,
        pr: StreetProp
    ): number {
        const hx = pr.sx * 0.5;
        const hz = pr.sz * 0.5;
        let lax = ax - pr.x;
        let laz = az - pr.z;
        let lbx = bx - pr.x;
        let lbz = bz - pr.z;
        if (Math.abs(pr.rotY) > 0.001) {
            const rad = (pr.rotY * Math.PI) / 180;
            const c = Math.cos(rad);
            const s = Math.sin(rad);
            const tAx = lax * c - laz * s;
            const tAz = lax * s + laz * c;
            const tBx = lbx * c - lbz * s;
            const tBz = lbx * s + lbz * c;
            lax = tAx;
            laz = tAz;
            lbx = tBx;
            lbz = tBz;
        }
        let tMin = 0;
        let tMax = 1;
        const dx = lbx - lax;
        const dz = lbz - laz;
        if (Math.abs(dx) < 1e-8) {
            if (lax < -hx || lax > hx) return -1;
        } else {
            const inv = 1 / dx;
            let t1 = (-hx - lax) * inv;
            let t2 = (hx - lax) * inv;
            if (t1 > t2) {
                const tmp = t1;
                t1 = t2;
                t2 = tmp;
            }
            if (t1 > tMin) tMin = t1;
            if (t2 < tMax) tMax = t2;
            if (tMin > tMax) return -1;
        }
        if (Math.abs(dz) < 1e-8) {
            if (laz < -hz || laz > hz) return -1;
        } else {
            const inv = 1 / dz;
            let t1 = (-hz - laz) * inv;
            let t2 = (hz - laz) * inv;
            if (t1 > t2) {
                const tmp = t1;
                t1 = t2;
                t2 = tmp;
            }
            if (t1 > tMin) tMin = t1;
            if (t2 < tMax) tMax = t2;
            if (tMin > tMax) return -1;
        }
        return tMin;
    }

    public triggerSoulNova(): { ok: boolean; kills: ZrHitEvent[] } {
        if (this.soulEnergy < 10) return { ok: false, kills: [] };
        this.soulEnergy -= 10;
        const chainStacks = this.getBoonStacks('nova_chain');
        this.novaWaveRadius = 10.2 * (1 + chainStacks * 0.35) * this.relicMods.novaRadiusMult;
        this.novaWaveLife = 0.48;
        if (this.getBoonStacks('frost_nova') > 0) {
            this.frostWaveTimer = 3.5;
        }
        const hits: ZrHitEvent[] = [];
        const novaScale = this.endlessThreat ? this.endlessThreat.hpScale : 1 + this.districtIndex * 0.14;
        const novaDmg = Math.round(88 * novaScale);
        for (let i = 0; i < this.zombies.length; i++) {
            const z = this.zombies[i];
            if (!z.alive) continue;
            const dx = z.x - this.px;
            const dz = z.z - this.pz;
            const d = Math.hypot(dx, dz);
            if (d <= this.novaWaveRadius) {
                const dmg = novaDmg;
                z.hp -= dmg;
                z.shieldBroken = true; // Soul Nova shatters Riot Shields!
                z.flashTimer = ZR_HIT_FLASH_SEC * 1.5;
                z.hitRecoilTimer = 0.18;
                const nx = d > 0.01 ? dx / d : 1;
                const nz = d > 0.01 ? dz / d : 0;
                const kill = z.hp <= 0;
                this.combo++;
                this.comboTimer = ZR_COMBO_WINDOW_SEC;
                if (this.combo > this.maxCombo) this.maxCombo = this.combo;
                if (kill) {
                    z.alive = false;
                    this.kills++;
                    if (chainStacks > 0) {
                        this.soulEnergy = Math.min(99, this.soulEnergy + chainStacks * 2);
                    }
                } else {
                    z.vx += nx * 15;
                    z.vz += nz * 15;
                }
                hits.push({
                    zombieId: z.id,
                    zombieKind: z.kind,
                    x: z.x,
                    z: z.z,
                    dmg,
                    kill,
                    crit: true,
                    blocked: false,
                    knockX: nx,
                    knockZ: nz,
                    combo: this.combo,
                    knockbackPower: 16.0,
                    overkill: kill,
                });
            }
        }
        return { ok: true, kills: hits };
    }

    public step(dt: number, input: ZrInput, rng: () => number = Math.random): ZrStepEvents {
        const ev: ZrStepEvents = {
            fired: false,
            flashDrawFired: false,
            muzzleSide: this.muzzleSide,
            hits: [],
            streakEscalated: null,
            explosions: [],
            lightningArcs: [],
            elementalReactions: [],
            blinkWarnings: [],
            bomberFusesStarted: [],
            collateralHit: null,
            carAlarmTriggered: null,
            dashExecutionHits: [],
            soulSaved: null,
            soulRescuePulse: null,
            draftReady: false,
            extractionOpened: false,
            districtCleared: false,
            novaTriggered: false,
            dashTriggered: false,
            overdriveTriggered: false,
            perfectPhaseDodge: null,
            turretDeployed: null,
            wingmanDeployed: false,
            stalkerBlinked: null,
            convoyArrived: false,
            branchToggled: null,
            empTriggered: null,
            crateClaimed: null,
            generatorHacked: null,
            hiveDestroyed: null,
            evolutionAwakened: null,
            howlerBuffed: false,
            bossSpawned: false,
            bossPhase2: false,
            bossSlam: null,
            bossStunned: false,
            bossDefeated: false,
            intelCollectedId: null,
            playerHurt: false,
            playerHurtAngle: null,
            gutsTriggered: false,
            hitstopSec: 0,
            won: false,
            lost: false,
            failReason: null,
            dryFired: false,
            reloadEvent: null,
            lootPicked: [],
            zombiesAlerted: [],
            footstepTick: null,
        };
        if (this.finished || this.pendingDraft) return ev;
        if (this._pendingEvoAwakened) {
            ev.evolutionAwakened = this._pendingEvoAwakened;
            this._pendingEvoAwakened = null;
        }

        // ALWAYS capture ALL combat input buffers even during hitstop so zero inputs are ever dropped!
        if (input.novaPressed) this._novaBuffer = ZR_INPUT_BUFFER_SEC;
        else if (this._novaBuffer > 0) this._novaBuffer = Math.max(0, this._novaBuffer - dt);
        if (input.dashPressed) this._dashBuffer = ZR_INPUT_BUFFER_SEC;
        else if (this._dashBuffer > 0) this._dashBuffer = Math.max(0, this._dashBuffer - dt);
        if (input.firePressed || (this.hitstopTimer > 0 && input.fireHeld)) this._fireBuffer = ZR_FIRE_BUFFER_SEC;
        else if (this._fireBuffer > 0) this._fireBuffer = Math.max(0, this._fireBuffer - dt);
        if (input.turretPressed) this._turretBuffer = ZR_INPUT_BUFFER_SEC;
        else if (this._turretBuffer > 0) this._turretBuffer = Math.max(0, this._turretBuffer - dt);
        if (input.cryoPressed) this._cryoBuffer = ZR_INPUT_BUFFER_SEC;
        else if (this._cryoBuffer > 0) this._cryoBuffer = Math.max(0, this._cryoBuffer - dt);
        if (input.wingmanPressed) this._wingmanBuffer = ZR_INPUT_BUFFER_SEC;
        else if (this._wingmanBuffer > 0) this._wingmanBuffer = Math.max(0, this._wingmanBuffer - dt);
        if (input.branchTogglePressed) this._branchBuffer = ZR_INPUT_BUFFER_SEC;
        else if (this._branchBuffer > 0) this._branchBuffer = Math.max(0, this._branchBuffer - dt);
        if (input.reloadPressed) this._reloadBuffer = ZR_INPUT_BUFFER_SEC;
        else if (this._reloadBuffer > 0) this._reloadBuffer = Math.max(0, this._reloadBuffer - dt);

        const aimDx = input.aimX - this.px;
        const aimDz = input.aimZ - this.pz;
        if (Math.hypot(aimDx, aimDz) > 0.05) {
            this.yaw = Math.atan2(aimDx, aimDz);
        }

        this.dpsMeter.tick(dt);
        if (this._postDashCritTimer > 0) this._postDashCritTimer = Math.max(0, this._postDashCritTimer - dt);
        if (this.rangeMode) {
            if (this._rangeDummyEngaged) this.rangeDummyTimer += dt;
            if (this.hp < this.maxHp) this.hp = Math.min(this.maxHp, this.hp + dt * 40);
            if (this.soulEnergy < 99) this.soulEnergy = Math.min(99, this.soulEnergy + dt * 18);
        }

        if (this.hitstopTimer > 0) {
            this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
            return ev;
        }

        const cupMods = this.weeklyCupMode && this.weeklyCup ? this.weeklyCup.modifiers : null;
        if (this.bossRushMode) this.bossRushElapsedSec += dt;
        if (!this.rangeMode) {
            this.timeLeft = Math.max(0, this.timeLeft - dt);
            if (this.timeLeft <= 0) {
                if (this.overtimeActive && this.extractionOpen) {
                    // Overtime ran out without saving VIP -> extract safely with base district clear!
                    this.completeDistrict();
                    ev.districtCleared = true;
                    ev.won = true;
                    return ev;
                }
                this.finished = true;
                this.won = false;
                this.overdriveTimer = 0;
                this._overdriveArmedCombo = 10;
                this.failReason = 'time';
                this.lastPayout = this.computeInsurancePayout(false);
                ev.lost = true;
                ev.failReason = 'time';
                return ev;
            }
        }

        if (this.hurtInvulnTimer > 0) this.hurtInvulnTimer = Math.max(0, this.hurtInvulnTimer - dt);
        if (this.dashIframeTimer > 0) this.dashIframeTimer = Math.max(0, this.dashIframeTimer - dt);
        if (this.hitstopCooldown > 0) this.hitstopCooldown = Math.max(0, this.hitstopCooldown - dt);
        if (this.dashTimer > 0) this.dashTimer = Math.max(0, this.dashTimer - dt);
        if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);
        if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - dt);
        if (this._dryFireSfxCooldown > 0) this._dryFireSfxCooldown = Math.max(0, this._dryFireSfxCooldown - dt);
        if (this.perfectReloadTimer > 0) {
            this.perfectReloadTimer = Math.max(0, this.perfectReloadTimer - dt);
            if (this.perfectReloadTimer === 0) this.perfectReloadShotsLeft = 0;
        }
        // Tactical Reload progression + Gears/Duckov Active Reload Gold Sweet-Spot [54%..78%]!
        if (this.reloading) {
            const wantActiveSnap = this._reloadBuffer > 0 || Boolean(input.firePressed);
            if (wantActiveSnap && !this.activeReloadAttempted && this.reloadProgress >= 0.14) {
                this._reloadBuffer = 0;
                this._fireBuffer = 0;
                if (this.reloadProgress >= ZR_ACTIVE_RELOAD_MIN && this.reloadProgress <= ZR_ACTIVE_RELOAD_MAX) {
                    this._completePerfectReload(ev);
                } else {
                    this.activeReloadAttempted = true;
                    this.reloadTimer += 0.22;
                    this.reloadDuration += 0.22;
                    ev.reloadEvent = 'fumble';
                }
            }
            if (this.reloading) {
                this.reloadTimer = Math.max(0, this.reloadTimer - dt);
                this.reloadProgress = Math.max(0, Math.min(1, 1 - this.reloadTimer / Math.max(0.05, this.reloadDuration)));
                if (!this._reloadMagInEmitted && this.reloadProgress >= 0.45) {
                    this._reloadMagInEmitted = true;
                    if (!ev.reloadEvent) ev.reloadEvent = 'mag_in';
                }
                if (this.reloadTimer <= 0) {
                    this.magAmmo = this.magMax;
                    this.reloading = false;
                    this.reloadProgress = 0;
                    this.activeReloadAttempted = false;
                    this._reloadMagInEmitted = false;
                    ev.reloadEvent = 'complete';
                }
            }
        } else if (this._reloadBuffer > 0 && this.magAmmo < this.magMax) {
            this._reloadBuffer = 0;
            this._startReload(ev);
        }
        if (this.novaWaveLife > 0) this.novaWaveLife = Math.max(0, this.novaWaveLife - dt);
        if (this.gutsCooldown > 0) this.gutsCooldown = Math.max(0, this.gutsCooldown - dt);
        if (this.breatherTimer > 0) this.breatherTimer = Math.max(0, this.breatherTimer - dt);
        if (this.frostWaveTimer > 0) this.frostWaveTimer = Math.max(0, this.frostWaveTimer - dt);
        if (this.adrenalineTimer > 0) {
            this.adrenalineTimer = Math.max(0, this.adrenalineTimer - dt);
            if (this.adrenalineTimer === 0) this.adrenalineTier = 0;
        }
        if (this._streakBurstWindow > 0) {
            this._streakBurstWindow = Math.max(0, this._streakBurstWindow - dt);
            if (this._streakBurstWindow === 0) {
                this._streakBurstCount = 0;
                this._streakTierTriggered = 0;
            }
        }
        if (this.comboTimer > 0) {
            this.comboTimer = Math.max(0, this.comboTimer - dt);
            if (this.comboTimer === 0) {
                this.combo = 0;
                this._overdriveArmedCombo = 10;
            }
        }

        const targetDda = this.hp < 35 ? 0.88 : this.combo >= 12 ? 1.10 : 1.0;
        this.ddaFactor += (targetDda - this.ddaFactor) * Math.min(1, dt * 1.5);

        const recklessStacks = this.getBoonStacks('reckless_fury');
        const collateralTiers = Math.floor(this.collateralPercent / 10);
        const speedMult = 1 + recklessStacks * collateralTiers * 0.06;
        const dmgBoonMult = 1 + recklessStacks * collateralTiers * 0.12;

        // 1. Snappy Movement + Buffered [F] Phase Dash (+ Dash Barrage boon!)
        let mx = input.moveX;
        let mz = input.moveZ;
        const ml = Math.hypot(mx, mz);
        if (ml > 0.001) {
            mx /= ml;
            mz /= ml;
        }
        if (this._dashBuffer > 0 && this.dashCooldown <= 0) {
            this._dashBuffer = 0;
            const staminaOk = this.stamina >= 15;
            this.stamina = Math.max(0, this.stamina - ZR_STAMINA_DASH_COST);
            this._staminaRegenDelay = ZR_STAMINA_REGEN_DELAY;
            this.dashTimer = 0.17;
            this.dashCooldown = staminaOk ? this.dashMaxCooldown : this.dashMaxCooldown * 1.15;
            this.dashIframeTimer = Math.max(this.dashIframeTimer, ZR_DASH_IFRAME_SEC);
            this._phaseDodgeRewardedThisDash = false;
            this._dashTaggedIds.clear();
            // Panic-save Dash-Cancel: immediately interrupts weapon fire recovery so Flash-Draw shots snap instantly!
            this.fireCooldown = Math.min(this.fireCooldown, 0.05);
            const dxDir = ml > 0.05 ? mx : Math.sin(this.yaw);
            const dzDir = ml > 0.05 ? mz : Math.cos(this.yaw);
            this.vx = dxDir * 24 * speedMult;
            this.vz = dzDir * 24 * speedMult;
            ev.dashTriggered = true;
            this._postDashCritTimer = Math.max(this._postDashCritTimer, ZR_FLASH_DRAW_SEC, cupMods?.postDashCritSec ?? 0);

            if (this.getBoonStacks('dash_barrage') > 0) {
                const wSpec = ZR_WEAPONS[this.weaponId];
                // Aim up to 6 dash_barrage shots directly at the nearest live enemies/boss/hives (with 0 car collateral)!
                const barrageTargets: Array<{ x: number; z: number; d: number }> = [];
                for (let zi = 0; zi < this.zombies.length; zi++) {
                    const zt = this.zombies[zi];
                    if (!zt.alive) continue;
                    barrageTargets.push({ x: zt.x, z: zt.z, d: Math.hypot(zt.x - this.px, zt.z - this.pz) });
                }
                if (this.boss && this.boss.alive) {
                    barrageTargets.push({
                        x: this.boss.x,
                        z: this.boss.z,
                        d: Math.hypot(this.boss.x - this.px, this.boss.z - this.pz),
                    });
                }
                for (let hi = 0; hi < this.hives.length; hi++) {
                    const hv = this.hives[hi];
                    if (!hv.alive) continue;
                    barrageTargets.push({ x: hv.x, z: hv.z, d: Math.hypot(hv.x - this.px, hv.z - this.pz) });
                }
                barrageTargets.sort((a, b) => a.d - b.d);
                for (let k = 0; k < 6; k++) {
                    let ang = this.yaw + (k * Math.PI) / 3;
                    if (barrageTargets.length > 0) {
                        const tgt = barrageTargets[k % barrageTargets.length];
                        const fan = k >= barrageTargets.length ? ((k % 3) - 1) * 0.065 : 0;
                        ang = Math.atan2(tgt.x - this.px, tgt.z - this.pz) + fan;
                    }
                    this.bullets.push({
                        id: this._nextId++,
                        x: this.px + Math.sin(ang) * 0.7,
                        z: this.pz + Math.cos(ang) * 0.7,
                        prevX: this.px,
                        prevZ: this.pz,
                        vx: Math.sin(ang) * 40,
                        vz: Math.cos(ang) * 40,
                        damage: Math.round(wSpec.damage * 1.2 * dmgBoonMult),
                        crit: true,
                        pierceLeft: wSpec.pierce + this.getBoonStacks('pierce_round'),
                        bounced: false,
                        hitIds: [],
                        life: 0.75,
                        active: true,
                        zeroCollateral: true,
                    });
                }
            }
        }
        // Duckov Tactical Stamina Sprint + RMB Precision ADS + Live Cover Brace + Dynamic Recoil Bloom!
        this.adsActive = Boolean(input.adsHeld && !this.reloading && this.dashTimer <= 0);
        const adsRate = dt * 11.5;
        this.adsBlend += ((this.adsActive ? 1 : 0) - this.adsBlend) * Math.min(1, adsRate);
        const wantSprint = Boolean(input.sprintHeld && ml > 0.1 && !this.adsActive && !this.reloading && this.dashTimer <= 0 && this.stamina > 2);
        if (wantSprint) {
            this.sprinting = true;
            this.stamina = Math.max(0, this.stamina - ZR_STAMINA_SPRINT_DRAIN * dt);
            this._staminaRegenDelay = ZR_STAMINA_REGEN_DELAY;
        } else {
            this.sprinting = false;
            if (this._staminaRegenDelay > 0) {
                this._staminaRegenDelay = Math.max(0, this._staminaRegenDelay - dt);
            } else if (this.stamina < this.maxStamina) {
                const restMult = ml < 0.1 ? 1.35 : 1.0;
                this.stamina = Math.min(this.maxStamina, this.stamina + ZR_STAMINA_REGEN_RATE * restMult * dt);
            }
        }
        if (this.dashTimer <= 0) {
            const custPlayerSpd = this.customMode && this.customConfig ? CUSTOM_SPD_MULTS[this.customConfig.speedTier] ?? 1.0 : 1.0;
            const adrenalineMult =
                this.adrenalineTimer > 0
                    ? this.adrenalineTier >= 3
                        ? 1.15
                        : this.adrenalineTier === 2
                          ? 1.12
                          : 1.08
                    : 1.0;
            const overdriveSpdMult = this.overdriveTimer > 0 ? 1.12 : 1.0;
            const tacticalMoveMult = this.adsActive
                ? ZR_ADS_SPEED_MULT
                : this.reloading
                  ? ZR_RELOAD_SPEED_MULT
                  : this.sprinting
                    ? ZR_SPRINT_SPEED_MULT
                    : 1.0;
            const maxSpd =
                9.8 *
                speedMult *
                adrenalineMult *
                overdriveSpdMult *
                tacticalMoveMult *
                this.getOperatorSpec().moveSpeedMult *
                this.relicMods.moveSpeedMult *
                custPlayerSpd;
            const accelRate = ml > 0.05 ? 16 : 24;
            this.vx += (mx * maxSpd - this.vx) * Math.min(1, dt * accelRate);
            this.vz += (mz * maxSpd - this.vz) * Math.min(1, dt * accelRate);
        }
        this.px = Math.max(-ZR_WORLD_HALF_X + 1.5, Math.min(ZR_WORLD_HALF_X - 1.5, this.px + this.vx * dt));
        this.pz = Math.max(-9.2, Math.min(9.2, this.pz + this.vz * dt));
        this._pushOutProps(this, 0.70);
        this._updateCoverBrace();

        // Tactile footstep cadence + live dynamic aimBloom settling
        const curMoveSpd = Math.hypot(this.vx, this.vz);
        if (this.dashTimer <= 0 && curMoveSpd > 2.2) {
            this._footstepAccum += dt * (this.sprinting ? 3.5 : 2.35);
            if (this._footstepAccum >= 1) {
                this._footstepAccum -= 1;
                ev.footstepTick = this.sprinting ? 'sprint' : 'walk';
            }
        } else {
            this._footstepAccum = 0.65;
        }
        const moveRatio = Math.min(1, curMoveSpd / 10.2);
        let targetBloomFloor = this.adsActive ? 0.02 : this.sprinting ? 0.56 : 0.05 + moveRatio * 0.24;
        if (this.inCover) targetBloomFloor *= 0.65;
        if (this.aimBloom > targetBloomFloor) {
            const settleRate = this.adsActive ? 5.6 : this.inCover ? 4.2 : 3.0;
            this.aimBloom = Math.max(targetBloomFloor, this.aimBloom - settleRate * dt);
        } else {
            this.aimBloom = Math.min(targetBloomFloor, this.aimBloom + 5.2 * dt);
        }
        if (this.adsActive && this.aimBloom > ZR_ADS_BLOOM_CAP) {
            this.aimBloom = Math.max(ZR_ADS_BLOOM_CAP, this.aimBloom - 7.5 * dt);
        }

        // Tactical Extraction Loot Drops: auto-pickup into Extraction Backpack & auto-secure highest relic into Safe Pocket!
        for (let li = this.lootDrops.length - 1; li >= 0; li--) {
            const ld = this.lootDrops[li];
            if (ld.collected) {
                this.lootDrops.splice(li, 1);
                continue;
            }
            ld.life -= dt;
            if (ld.life <= 0) {
                this.lootDrops.splice(li, 1);
                continue;
            }
            if (Math.hypot(this.px - ld.x, this.pz - ld.z) <= ZR_LOOT_PICKUP_RADIUS) {
                ld.collected = true;
                this.lootBagCount++;
                this.lootBagValue += ld.credits;
                let securedInPocket = false;
                if (ld.credits > this.safePocketValue) {
                    this.safePocketValue = ld.credits;
                    this.safePocketLabel = ld.label;
                    securedInPocket = true;
                }
                ev.lootPicked.push({
                    x: ld.x,
                    z: ld.z,
                    tier: ld.tier,
                    label: ld.label,
                    credits: ld.credits,
                    securedInPocket,
                });
                this.lootDrops.splice(li, 1);
            }
        }

        // Tactical Phase-Cut Dash Execution: dashing directly through zombies breaks shields, staggers & shaves Dash CD!
        if (this.dashTimer > 0 && this.dashIframeTimer > 0) {
            for (let zi = 0; zi < this.zombies.length; zi++) {
                const z = this.zombies[zi];
                if (!z.alive || this._dashTaggedIds.has(z.id)) continue;
                const d = Math.hypot(z.x - this.px, z.z - this.pz);
                if (d <= z.radius + 1.15) {
                    this._dashTaggedIds.add(z.id);
                    let cutDmg = 28 + this.upgrades.dashCd * 8;
                    if ((z.slowTimer ?? 0) > 0 || this.frostWaveTimer > 0) {
                        cutDmg += this._triggerThermalShatter(z, cutDmg, ev, rng);
                    }
                    z.hp -= cutDmg;
                    z.shieldBroken = true;
                    z.flashTimer = ZR_HIT_FLASH_SEC * 1.4;
                    z.hitRecoilTimer = 0.36;
                    this.dashCooldown = Math.max(0.18, this.dashCooldown - 0.35);
                    const kill = z.hp <= 0;
                    const nx = d > 0.01 ? (z.x - this.px) / d : Math.sin(this.yaw);
                    const nz = d > 0.01 ? (z.z - this.pz) / d : Math.cos(this.yaw);
                    if (kill) {
                        z.alive = false;
                        this.kills++;
                        this.combo++;
                        this.comboTimer = ZR_COMBO_WINDOW_SEC;
                        if (this.combo > this.maxCombo) this.maxCombo = this.combo;
                        this.soulEnergy = Math.min(99, this.soulEnergy + 3);
                        if (z.kind === 'bomber') this.queueBomberDetonation(z.x, z.z, z.id, 1);
                    } else {
                        z.vx += nx * 10.5;
                        z.vz += nz * 10.5;
                    }
                    ev.dashExecutionHits.push({ x: z.x, z: z.z, kill });
                    ev.hits.push({
                        zombieId: z.id,
                        zombieKind: z.kind,
                        x: z.x,
                        z: z.z,
                        dmg: cutDmg,
                        kill,
                        crit: true,
                        blocked: false,
                        knockX: nx,
                        knockZ: nz,
                        combo: this.combo,
                        knockbackPower: 12.5,
                        overkill: kill,
                    });
                }
            }
        }

        // Tick Car Alarm Decoys & Burning Plasma Fuel Slicks!
        for (const [k, cd] of this._carAlarmCooldowns) {
            if (cd <= dt) this._carAlarmCooldowns.delete(k);
            else this._carAlarmCooldowns.set(k, cd - dt);
        }
        for (let ai = this.carAlarms.length - 1; ai >= 0; ai--) {
            this.carAlarms[ai].life -= dt;
            if (this.carAlarms[ai].life <= 0) this.carAlarms.splice(ai, 1);
        }
        for (let fi = this.fireSlicks.length - 1; fi >= 0; fi--) {
            const fs = this.fireSlicks[fi];
            fs.life -= dt;
            if (fs.life <= 0) {
                this.fireSlicks.splice(fi, 1);
                continue;
            }
            fs.tickAccum += dt;
            if (fs.tickAccum >= 0.25) {
                fs.tickAccum -= 0.25;
                for (let zi = 0; zi < this.zombies.length; zi++) {
                    const z = this.zombies[zi];
                    if (!z.alive) continue;
                    if (Math.hypot(z.x - fs.x, z.z - fs.z) <= fs.radius + z.radius * 0.5) {
                        let burnDmg = 9;
                        if ((z.slowTimer ?? 0) > 0 || this.frostWaveTimer > 0) {
                            burnDmg += this._triggerThermalShatter(z, burnDmg, ev, rng);
                        }
                        z.hp -= burnDmg;
                        z.flashTimer = Math.max(z.flashTimer, 0.045);
                        z.burnTimer = Math.max(z.burnTimer ?? 0, 2.5);
                        const kill = z.hp <= 0;
                        if (kill) {
                            z.alive = false;
                            this.kills++;
                            this.combo++;
                            this.comboTimer = ZR_COMBO_WINDOW_SEC;
                            if (this.combo > this.maxCombo) this.maxCombo = this.combo;
                            this.soulEnergy = Math.min(99, this.soulEnergy + 2);
                            if (z.kind === 'bomber') this.queueBomberDetonation(z.x, z.z, z.id, 1);
                            ev.hits.push({
                                zombieId: z.id,
                                zombieKind: z.kind,
                                x: z.x,
                                z: z.z,
                                dmg: burnDmg,
                                kill: true,
                                crit: false,
                                blocked: false,
                                knockX: 0,
                                knockZ: 0,
                                combo: this.combo,
                            });
                        }
                    }
                }
            }
        }

        // Stage 13: Hidden 3D Intel Tape pickup proximity check!
        if (this.intelTape && !this.intelTape.collected) {
            if (Math.hypot(this.intelTape.x - this.px, this.intelTape.z - this.pz) <= 2.6) {
                this.intelTape.collected = true;
                ev.intelCollectedId = this.intelTape.id;
                this.soulEnergy = Math.min(99, this.soulEnergy + 12);
            }
        }

        // 2. Buffered [E] / RMB Soul Nova + Deployable Tactical Street Gadgets ([Q] Sentry / [R] Cryo-Heal / [G] Wingman / [B] Branch)!
        if (this.overdriveTimer > 0) this.overdriveTimer = Math.max(0, this.overdriveTimer - dt);
        // Step staggered Barrel x Bomber Domino Chain queue (0.13s per link)!
        if (this._pendingDetonations.length > 0) {
            for (let di = this._pendingDetonations.length - 1; di >= 0; di--) {
                const pd = this._pendingDetonations[di];
                pd.delay -= dt;
                if (pd.delay <= 0) {
                    this._pendingDetonations.splice(di, 1);
                    if (pd.kind === 'barrel' && pd.barrelId !== undefined) {
                        const br = this.barrels.find((b) => b.id === pd.barrelId);
                        if (br && br.alive) {
                            this._detonateFuelBarrel(br, ev, rng, pd.chainDepth);
                        }
                    } else if (pd.kind === 'bomber') {
                        this._triggerBomberExplosion(pd.x, pd.z, ev, rng, pd.chainDepth);
                        if (this._checkCollateralFail(ev)) return ev;
                    }
                }
            }
        }
        if (this._turretBuffer > 0 && this.deployGadget('sentry')) {
            this._turretBuffer = 0;
            const gLast = this.gadgets[this.gadgets.length - 1];
            ev.turretDeployed = { kind: 'sentry', x: gLast.x, z: gLast.z };
        }
        if (this._cryoBuffer > 0 && this.deployGadget('cryo')) {
            this._cryoBuffer = 0;
            const gLast = this.gadgets[this.gadgets.length - 1];
            ev.turretDeployed = { kind: 'cryo', x: gLast.x, z: gLast.z };
        }
        if (this._wingmanBuffer > 0 && this.deployWingman()) {
            this._wingmanBuffer = 0;
            ev.wingmanDeployed = true;
        }
        if (this._branchBuffer > 0) {
            this._branchBuffer = 0;
            const nextSlot = this.toggleWeaponBranch();
            ev.branchToggled = { weapon: this.weaponId, slot: nextSlot };
        }
        if (this._novaBuffer > 0 && this.soulEnergy >= 10) {
            this._novaBuffer = 0;
            // Clutch Nova immediately interrupts weapon fire recovery!
            this.fireCooldown = 0;
            const nr = this.triggerSoulNova();
            if (nr.ok) {
                ev.novaTriggered = true;
                ev.hits.push(...nr.kills);
                // Soul Nova killing Bombers cascades into staggered domino detonations!
                for (let ki = 0; ki < nr.kills.length; ki++) {
                    const kh = nr.kills[ki];
                    if (kh.kill && kh.zombieKind === 'bomber') {
                        this.queueBomberDetonation(kh.x, kh.z, kh.zombieId, 1);
                    }
                }
                if (this.boss && this.boss.alive && Math.hypot(this.boss.x - this.px, this.boss.z - this.pz) <= this.novaWaveRadius) {
                    this._damageBoss(95, false, ev, rng);
                }
                for (let hi = 0; hi < this.hives.length; hi++) {
                    const hv = this.hives[hi];
                    if (hv.alive && Math.hypot(hv.x - this.px, hv.z - this.pz) <= this.novaWaveRadius) {
                        this._damageHive(hv, 90, ev, rng);
                    }
                }
                if (nr.kills.length > 0) {
                    ev.hitstopSec = Math.max(ev.hitstopSec, 0.062);
                }
            }
        }

        // 3. Weapon-Driven Akimbo Firing + Dual Tactical Branches + Roguelite Boons + Supply Overdrive + 8 Super-Weapon Evolutions!
        const wSpec = ZR_WEAPONS[this.weaponId];
        const branch = this.getWeaponBranch(this.weaponId);
        const evo = this.getActiveEvolution();
        const evoFireMult = evo?.id === 'evo_tempest' ? 1.45 : 1.0;
        const fireRateBonus =
            (1 + this.getBoonStacks('fire_rate_up') * 0.22) *
            (this.overdriveTimer > 0 ? 1.25 : 1.0) *
            evoFireMult;
        const effectiveFireRate = (wSpec.fireRate * (branch.fireRateMult ?? 1.0)) / fireRateBonus;
        if ((input.fireHeld || this._fireBuffer > 0) && this.fireCooldown <= 0) {
            if (this.reloading) {
                this._fireBuffer = 0;
            } else if (this.magAmmo <= 0) {
                this._fireBuffer = 0;
                if (this._dryFireSfxCooldown <= 0) {
                    this._dryFireSfxCooldown = 0.25;
                    ev.dryFired = true;
                }
                this._startReload(ev);
            } else {
                this._fireBuffer = 0;
                this.fireCooldown = effectiveFireRate;
                // Overdrive grants free bottomless chamber rounds; standard play consumes magazine cleanly!
                if (this.overdriveTimer <= 0) {
                    this.magAmmo = Math.max(0, this.magAmmo - 1);
                }
                const usedPerfectReload = this.perfectReloadShotsLeft > 0;
                if (usedPerfectReload) {
                    this.perfectReloadShotsLeft = Math.max(0, this.perfectReloadShotsLeft - 1);
                    if (this.perfectReloadShotsLeft === 0) this.perfectReloadTimer = 0;
                }
                this.muzzleSide = this.muzzleSide === 1 ? -1 : 1;
                this.shotCounter++;
                const isFlashDraw = this._postDashCritTimer > 0;
                ev.fired = true;
                ev.flashDrawFired = isFlashDraw;
                ev.muzzleSide = this.muzzleSide;
                this._emitGunfireAlert(wSpec.noiseRadius, ev);

                const shotBloomSnap = this.aimBloom;
                const bloomKick =
                    wSpec.bloomPerShot *
                    (this.adsActive ? 0.42 : 1.0) *
                    (this.inCover ? 0.68 : 1.0) *
                    (usedPerfectReload ? 0.55 : 1.0);
                this.aimBloom = Math.min(this.adsActive ? ZR_ADS_BLOOM_CAP : 1.0, this.aimBloom + bloomKick);

                const fwdX = Math.sin(this.yaw);
                const fwdZ = Math.cos(this.yaw);
                // Laya right-handed coords: local +X maps to world (+fwdZ, 0, -fwdX)
                const rightX = fwdZ;
                const rightZ = -fwdX;
                const bx = this.px + fwdX * 0.72 + rightX * (0.34 * this.muzzleSide);
                const bz = this.pz + fwdZ * 0.72 + rightZ * (0.34 * this.muzzleSide);
                // Close-range convergence: deflect bullet vector from barrel (bx, bz) toward (aimX, aimZ) when cursor > 1.35m (clamped ±18°)
                let baseDirX = fwdX;
                let baseDirZ = fwdZ;
                const cursorDist = Math.hypot(input.aimX - this.px, input.aimZ - this.pz);
                if (cursorDist > ZR_CONVERGE_MIN_DIST) {
                    const cdx = input.aimX - bx;
                    const cdz = input.aimZ - bz;
                    if (Math.hypot(cdx, cdz) > 0.1) {
                        const convYaw = Math.atan2(cdx, cdz);
                        const delta = Math.atan2(Math.sin(convYaw - this.yaw), Math.cos(convYaw - this.yaw));
                        const clamped = Math.max(-ZR_CONVERGE_MAX_RAD, Math.min(ZR_CONVERGE_MAX_RAD, delta));
                        const shotYaw = this.yaw + clamped;
                        baseDirX = Math.sin(shotYaw);
                        baseDirZ = Math.cos(shotYaw);
                    }
                }
                const zeroCollStacks = this.getBoonStacks('zero_coll_crit');
                const extraCritChance =
                    (zeroCollStacks > 0 && this.collateralPercent < 15 ? zeroCollStacks * 0.35 : 0) +
                    (this.collateralPercent < 15 ? this.relicMods.cleanCritChanceBonus : 0);
                const critMult =
                    (1.5 +
                        (zeroCollStacks > 0 && this.collateralPercent < 15 ? zeroCollStacks * 0.25 : 0) +
                        (evo?.id === 'evo_judgment' ? 0.45 : evo?.id === 'evo_phantom' ? 0.5 : 0) +
                        (branch.extraCritMult ?? 0) +
                        (this.operatorId === 'reaper' ? 0.3 : 0)) *
                    (cupMods ? cupMods.critBonusMult : 1.0);
                const pierceTotal =
                    wSpec.pierce +
                    this.getBoonStacks('pierce_round') +
                    (branch.extraPierce ?? 0) +
                    this.relicMods.extraPierce +
                    (this.operatorId === 'reaper' ? 1 : 0) +
                    (this.overdriveTimer > 0 ? 1 : 0) +
                    (evo?.id === 'evo_judgment' ? 2 : evo?.id === 'evo_reaper' ? 3 : 0);
                const basePellets = branch.pelletsOverride ?? wSpec.pellets;
                const pelletCount =
                    evo?.id === 'evo_hellfire'
                        ? 7
                        : evo?.id === 'evo_tempest' || evo?.id === 'evo_phantom'
                          ? Math.max(2, basePellets + 1)
                          : basePellets;
                const effSpread = branch.spreadOverride ?? wSpec.spread;
                const bloomSpreadScale =
                    (0.32 + shotBloomSnap * 1.35) *
                    (this.adsActive ? ZR_ADS_SPREAD_MULT : 1.0) *
                    (this.inCover ? 0.72 : 1.0);
                const finalSpread =
                    pelletCount > 1 ? Math.max(effSpread * 0.62, effSpread * bloomSpreadScale) : effSpread * bloomSpreadScale;
                const baseBounces = (wSpec.autoRicochet ?? 0) + (branch.extraBounces ?? 0) + (evo?.id === 'evo_phantom' ? 3 : 0);

                for (let p = 0; p < pelletCount; p++) {
                    const spread = (rng() - 0.5) * finalSpread * 2;
                    const c = Math.cos(spread);
                    const s = Math.sin(spread);
                    const dirX = baseDirX * c - baseDirZ * s;
                    const dirZ = baseDirX * s + baseDirZ * c;
                    const crit =
                        this._postDashCritTimer > 0 ||
                        this.shotCounter % 5 === 0 ||
                        (extraCritChance > 0 && rng() < extraCritChance);
                    const comboBonus = 1 + Math.min(0.45 + this.relicMods.comboCapBonus, this.combo * 0.015);
                    const cupDmgMult = cupMods ? cupMods.playerDmgMult : 1.0;
                    const custDmgMult = this.customMode && this.customConfig ? CUSTOM_DMG_MULTS[this.customConfig.playerDmgTier] ?? 1.0 : 1.0;
                    const overdriveDmgMult = this.overdriveTimer > 0 ? 1.2 : 1.0;
                    const perfectReloadMult = usedPerfectReload ? ZR_PERFECT_RELOAD_DMG_MULT : 1.0;
                    const dmg = Math.round(
                        wSpec.damage *
                            (branch.damageMult ?? 1.0) *
                            dmgBoonMult *
                            overdriveDmgMult *
                            perfectReloadMult *
                            cupDmgMult *
                            custDmgMult *
                            this.encounterDmgMult *
                            this.relicMods.allDmgMult *
                            (crit ? critMult : 1.0) *
                            comboBonus
                    );
                    this.bullets.push({
                        id: this._nextId++,
                        x: bx,
                        z: bz,
                        prevX: bx,
                        prevZ: bz,
                        vx: dirX * wSpec.bulletSpeed,
                        vz: dirZ * wSpec.bulletSpeed,
                        damage: dmg,
                        crit,
                        flashDraw: isFlashDraw,
                        pierceLeft: pierceTotal,
                        bounced: false,
                        bouncesLeft: baseBounces,
                        hitIds: [],
                        life: wSpec.id === 'sawed_shotgun' && !branch.pelletsOverride ? 0.45 : baseBounces > 0 ? 1.45 : 0.95,
                        active: true,
                        aimedBloom: shotBloomSnap,
                        adsShot: this.adsActive,
                        perfectReload: usedPerfectReload,
                    });
                }
                // Auto-start reload seamlessly when last chamber round leaves magazine so mobile & continuous fire never jam!
                if (this.magAmmo <= 0) {
                    this._startReload(ev);
                }
            }
        }

        // 4. Bullets vs Zombies (Shield deflection, Bomber explosion, Pierce, Crit Boom) & Collateral Props
        const hasRicochet = this.getBoonStacks('rubber_ricochet') > 0;
        const critBoomStacks = this.getBoonStacks('crit_boom');
        const vampStacks = this.getBoonStacks('vamp_combo');
        const soulMagStacks = this.getBoonStacks('soul_magnet');

        for (let bi = 0; bi < this.bullets.length; bi++) {
            const b = this.bullets[bi];
            if (!b.active) continue;
            // Void Chakram Solo Boss/Hive Boomerang Return Pivot!
            if (b.returnDelay !== undefined && b.returnDelay > 0) {
                b.returnDelay -= dt;
                if (b.returnDelay <= 0) {
                    b.returnDelay = 0;
                    let tx = 0;
                    let tz = 0;
                    let found = false;
                    if (b.returnTargetKind === 'boss' && this.boss && this.boss.alive) {
                        tx = this.boss.x;
                        tz = this.boss.z;
                        found = true;
                        const idx = b.hitIds.indexOf(999999);
                        if (idx >= 0) b.hitIds.splice(idx, 1);
                    } else if (b.returnTargetKind === 'hive' && b.returnTargetId !== undefined) {
                        const hv = this.hives.find((h) => h.alive && -h.id === b.returnTargetId);
                        if (hv) {
                            tx = hv.x;
                            tz = hv.z;
                            found = true;
                            const idx = b.hitIds.indexOf(b.returnTargetId);
                            if (idx >= 0) b.hitIds.splice(idx, 1);
                        }
                    }
                    if (found) {
                        const rdx = tx - b.x;
                        const rdz = tz - b.z;
                        const rLen = Math.hypot(rdx, rdz) || 1;
                        const spd = Math.max(36, Math.hypot(b.vx, b.vz) || wSpec.bulletSpeed);
                        b.vx = (rdx / rLen) * spd;
                        b.vz = (rdz / rLen) * spd;
                        b.life = Math.max(b.life, 0.55);
                        ev.lightningArcs.push({ x1: b.x, z1: b.z, x2: tx, z2: tz });
                    }
                }
            }
            b.prevX = b.x;
            b.prevZ = b.z;
            b.x += b.vx * dt;
            b.z += b.vz * dt;
            b.life -= dt;
            if (b.life <= 0 || Math.abs(b.x) > ZR_WORLD_HALF_X + 2 || Math.abs(b.z) > ZR_WORLD_HALF_Z) {
                b.active = false;
                continue;
            }

            let consumed = false;
            for (let zi = 0; zi < this.zombies.length; zi++) {
                const z = this.zombies[zi];
                if (!z.alive || b.hitIds.includes(z.id)) continue;
                const distSq = ZombieRescueModel._pointToSegDistSq(z.x, z.z, b.prevX, b.prevZ, b.x, b.z);
                const hitR = z.radius + ZR_BULLET_HITBOX_BONUS;
                if (distSq <= hitR * hitR) {
                    b.hitIds.push(z.id);
                    const spdLen = Math.hypot(b.vx, b.vz) || 1;
                    const nx = b.vx / spdLen;
                    const nz = b.vz / spdLen;

                    // Riot Shield Zombie frontal 75% deflection vs Backstab 1.45x Crit + Duckov Precision Headshot Weakspot!
                    let blocked = false;
                    let finalDmg = b.damage;
                    if (!z.alerted) {
                        z.alerted = true;
                        z.alertPingTimer = 0.75;
                    }
                    const zFwdX = Math.sin(z.yaw);
                    const zFwdZ = Math.cos(z.yaw);
                    const dot = nx * zFwdX + nz * zFwdZ;
                    const backstab = dot > 0.42;
                    if (z.kind === 'shield' && !z.shieldBroken) {
                        if (wSpec.chainTargets || wSpec.aoeRadius || branch.shatterShields || backstab) {
                            z.shieldBroken = true;
                        } else if (dot < -0.42) {
                            blocked = true;
                            finalDmg = Math.max(4, Math.round(b.damage * 0.25));
                        }
                    }
                    const relX = z.x - b.prevX;
                    const relZ = z.z - b.prevZ;
                    const perpDist = Math.abs(relX * nz - relZ * nx);
                    const coreHitR = z.radius * ZR_HEADSHOT_CORE_RATIO;
                    const tightAim = Boolean(b.adsShot || (b.aimedBloom !== undefined && b.aimedBloom <= ZR_HEADSHOT_BLOOM_THRESH));
                    const isHeadshot = !blocked && tightAim && perpDist <= coreHitR;
                    if (isHeadshot) {
                        finalDmg = Math.round(finalDmg * (b.crit ? 1.28 : ZR_HEADSHOT_DMG_MULT));
                    }
                    if (backstab && !blocked) {
                        finalDmg = Math.round(finalDmg * 1.45);
                    }
                    // Cryo-Beam Branch B (Shatter Lance) & Cryo Core Relic: bonus vs chilled/slowed enemies!
                    const isChilled = (z.slowTimer ?? 0) > 0 || this.frostWaveTimer > 0;
                    if (isChilled) {
                        const chillMult = (branch.chillDmgMult ?? 1.0) * this.relicMods.chilledDmgMult;
                        if (chillMult > 1.0) finalDmg = Math.round(finalDmg * chillMult);
                    }
                    // Apply Cryo Chill slow on Cryo-Beam, SMG Frost Branch C, Arc Storm-Coil, Cryo Core Relic, or Weekly Cup!
                    if (wSpec.cryoChill || branch.cryoChill || branch.id === 'arc_storm' || cupMods?.cryoAllWeapons || this.relicMods.allCryoChill) {
                        z.slowTimer = Math.max(z.slowTimer ?? 0, 2.8);
                    }
                    // Cross-Element Reactions: Thermal Shatter (Fire hits Chilled) & Superconduct (Arc hits Chilled/Burning)!
                    const isFireAttack =
                        Boolean(branch.killFlameRadius) ||
                        evo?.id === 'evo_hellfire' ||
                        (b.crit && !blocked && critBoomStacks > 0);
                    const isArcAttack =
                        Boolean(wSpec.chainTargets) ||
                        Boolean(branch.extraChains) ||
                        evo?.id === 'evo_mjolnir';
                    if (!blocked && isFireAttack) {
                        if (isChilled) {
                            finalDmg += this._triggerThermalShatter(z, finalDmg, ev, rng);
                        }
                        z.burnTimer = Math.max(z.burnTimer ?? 0, 2.8);
                    }
                    if (!blocked && isArcAttack && (isChilled || (z.burnTimer ?? 0) > 0)) {
                        finalDmg += this._triggerSuperconduct(z, finalDmg, ev);
                    }
                    // Tesla Overload Weekly Cup OR Stage 10 Tesla Capacitor Relic: auto chain lightning every N hits!
                    const effArcEvery =
                        cupMods && cupMods.autoArcEveryNHits > 0
                            ? cupMods.autoArcEveryNHits
                            : this.relicMods.autoArcEveryNHits;
                    if (!blocked && effArcEvery > 0) {
                        this._weeklyHitCounter++;
                        this._relicHitCounter++;
                        if (this._weeklyHitCounter % effArcEvery === 0) {
                            let bestD = 7.2;
                            let arcTgt: ZombieEntity | null = null;
                            for (let oi = 0; oi < this.zombies.length; oi++) {
                                const oz = this.zombies[oi];
                                if (!oz.alive || oz.id === z.id) continue;
                                const od = Math.hypot(oz.x - z.x, oz.z - z.z);
                                if (od < bestD) {
                                    bestD = od;
                                    arcTgt = oz;
                                }
                            }
                            if (arcTgt) {
                                const arcDmg = Math.max(18, Math.round(finalDmg * 0.72));
                                arcTgt.hp -= arcDmg;
                                arcTgt.shieldBroken = true;
                                arcTgt.flashTimer = ZR_HIT_FLASH_SEC * 1.4;
                                const arcKill = arcTgt.hp <= 0;
                                if (arcKill) {
                                    arcTgt.alive = false;
                                    this.kills++;
                                }
                                ev.lightningArcs.push({ x1: z.x, z1: z.z, x2: arcTgt.x, z2: arcTgt.z });
                                ev.hits.push({
                                    zombieId: arcTgt.id,
                                    zombieKind: arcTgt.kind,
                                    x: arcTgt.x,
                                    z: arcTgt.z,
                                    dmg: arcDmg,
                                    kill: arcKill,
                                    crit: true,
                                    blocked: false,
                                    knockX: 0,
                                    knockZ: 0,
                                    combo: this.combo,
                                });
                            }
                        }
                    }
                    // Super Weapon Evo: Reaper Execution (+60% dmg vs <=55% HP targets!)
                    if (evo?.id === 'evo_reaper' && z.hp <= z.maxHp * 0.55) {
                        finalDmg = Math.round(finalDmg * 1.6);
                    }

                    z.hp -= finalDmg;
                    z.flashTimer = ZR_HIT_FLASH_SEC;
                    const heavyWep =
                        wSpec.id === 'sawed_shotgun' ||
                        wSpec.id === 'plasma_gl' ||
                        wSpec.id === 'soul_revolver' ||
                        wSpec.id === 'void_chakram';
                    const wepKbMult =
                        wSpec.id === 'plasma_gl'
                            ? 1.55
                            : wSpec.id === 'sawed_shotgun'
                              ? 1.45
                              : wSpec.id === 'soul_revolver'
                                ? 1.35
                                : wSpec.id === 'void_chakram'
                                  ? 1.2
                                  : 1.08;
                    const staggerDur = blocked
                        ? 0.05
                        : wSpec.id === 'plasma_gl'
                          ? 0.24
                          : wSpec.id === 'sawed_shotgun'
                            ? 0.2
                            : wSpec.id === 'soul_revolver'
                              ? 0.19
                              : wSpec.id === 'void_chakram'
                                ? 0.16
                                : 0.12;
                    z.hitRecoilTimer = Math.max(z.hitRecoilTimer, staggerDur);
                    const kbForce =
                        (blocked ? 1.5 : z.kind === 'brute' ? 3.8 * wepKbMult : wSpec.knockback * wepKbMult) *
                        (b.crit ? 1.28 : 1.0) *
                        (b.flashDraw ? 1.38 : 1.0);
                    z.vx += nx * kbForce;
                    z.vz += nz * kbForce;

                    // SUPERIOT-inspired Domino Bowling: forceful knockback / Flash-Draw / heavy impact shoves tightly packed neighbors behind target!
                    if (!blocked && (kbForce >= 8.5 || b.flashDraw)) {
                        const dominoImpulse = Math.min(13.5, Math.max(8.5, kbForce * 0.58));
                        for (let ni = 0; ni < this.zombies.length; ni++) {
                            const nzEnt = this.zombies[ni];
                            if (!nzEnt.alive || nzEnt.id === z.id) continue;
                            const ddx = nzEnt.x - z.x;
                            const ddz = nzEnt.z - z.z;
                            const dSq = ddx * ddx + ddz * ddz;
                            if (dSq > 0.001 && dSq <= 1.75 * 1.75) {
                                const dd = Math.sqrt(dSq);
                                const align = (ddx * nx + ddz * nz) / dd;
                                if (align > 0.25) {
                                    const falloff = 1 - dd / 1.85;
                                    nzEnt.vx += nx * dominoImpulse * falloff;
                                    nzEnt.vz += nz * dominoImpulse * falloff;
                                    nzEnt.hitRecoilTimer = Math.max(nzEnt.hitRecoilTimer, 0.14);
                                }
                            }
                        }
                    }

                    this.combo++;
                    this.comboTimer = ZR_COMBO_WINDOW_SEC;
                    if (this.combo > this.maxCombo) this.maxCombo = this.combo;
                    if (vampStacks > 0) {
                        this._vampCounter++;
                        if (this._vampCounter >= 10) {
                            this._vampCounter = 0;
                            this.hp = Math.min(this.maxHp, this.hp + 9 * vampStacks);
                        }
                    }

                    const kill = z.hp <= 0;
                    const overkill =
                        kill &&
                        !blocked &&
                        (z.hp <= -Math.max(12, z.maxHp * 0.2) || b.crit || heavyWep);
                    if (kill) {
                        z.alive = false;
                        this.kills++;
                        if (isHeadshot) this.headshotKills++;
                        this._maybeDropLoot(z.x, z.z, z.kind, rng);
                        const rawEnergy = (z.kind === 'brute' ? 5 : z.kind === 'shield' ? 3 : 1) + soulMagStacks + (branch.killBonusSoul ?? 0);
                        const energyGain = Math.max(1, Math.round(rawEnergy * this.relicMods.soulGainMult));
                        this.soulEnergy = Math.min(99, this.soulEnergy + energyGain);
                        if (branch.killHealHp) {
                            this.hp = Math.min(this.maxHp, this.hp + branch.killHealHp);
                        }
                        if (this.relicMods.vampEvery6KillsHeal > 0) {
                            this._relicKillCounter++;
                            if (this._relicKillCounter >= 6) {
                                this._relicKillCounter = 0;
                                this.hp = Math.min(this.maxHp, this.hp + this.relicMods.vampEvery6KillsHeal);
                            }
                        }
                        // Cryo-Beam Frozen Shatter Nova OR SMG Branch B Incendiary Kill Burst!
                        const killBurstR = wSpec.cryoChill
                            ? evo?.id === 'evo_zerok'
                                ? 4.8
                                : 3.4
                            : branch.killFlameRadius ?? 0;
                        if (killBurstR > 0) {
                            ev.explosions.push({ x: z.x, z: z.z, radius: killBurstR, kind: wSpec.cryoChill ? 'cryo' : 'fire' });
                            for (let oi = 0; oi < this.zombies.length; oi++) {
                                const oz = this.zombies[oi];
                                if (!oz.alive || oz.id === z.id) continue;
                                const od = Math.hypot(oz.x - z.x, oz.z - z.z);
                                if (od <= killBurstR) {
                                    let sdmg = Math.round(finalDmg * 0.65);
                                    if (!wSpec.cryoChill) {
                                        if ((oz.slowTimer ?? 0) > 0 || this.frostWaveTimer > 0) {
                                            sdmg += this._triggerThermalShatter(oz, sdmg, ev, rng);
                                        }
                                        oz.burnTimer = Math.max(oz.burnTimer ?? 0, 2.4);
                                    }
                                    oz.hp -= sdmg;
                                    if (wSpec.cryoChill) oz.slowTimer = Math.max(oz.slowTimer ?? 0, 2.8);
                                    oz.flashTimer = ZR_HIT_FLASH_SEC;
                                    const sk = oz.hp <= 0;
                                    if (sk) {
                                        oz.alive = false;
                                        this.kills++;
                                        this.soulEnergy = Math.min(99, this.soulEnergy + 1);
                                        if (oz.kind === 'bomber') {
                                            this.queueBomberDetonation(oz.x, oz.z, oz.id, 1);
                                        }
                                    }
                                    ev.hits.push({
                                        zombieId: oz.id,
                                        zombieKind: oz.kind,
                                        x: oz.x,
                                        z: oz.z,
                                        dmg: sdmg,
                                        kill: sk,
                                        crit: true,
                                        blocked: false,
                                        knockX: nx,
                                        knockZ: nz,
                                        combo: this.combo,
                                    });
                                }
                            }
                        }
                        // Per-weapon tuned SUPERIOT hitstop: 0ms SMG normal, 18ms 9mm, 40ms Revolver, 50ms Shotgun point-blank/overkill, 62ms Plasma GL / Brute / Bomber!
                        let stopDur = 0;
                        if (z.kind === 'brute' || z.kind === 'bomber') {
                            stopDur = 0.062;
                        } else if (wSpec.id === 'plasma_gl') {
                            stopDur = 0.062;
                        } else if (wSpec.id === 'sawed_shotgun') {
                            const pbDist = Math.hypot(z.x - this.px, z.z - this.pz);
                            stopDur = pbDist <= 4.2 || overkill ? 0.05 : 0.028;
                        } else if (wSpec.id === 'soul_revolver') {
                            stopDur = 0.04;
                        } else if (wSpec.id === 'twin_smg') {
                            stopDur = 0;
                        } else if (wSpec.id === 'akimbo_9mm') {
                            stopDur = 0.018;
                        } else {
                            stopDur = 0.022;
                        }
                        if (stopDur > 0) ev.hitstopSec = Math.max(ev.hitstopSec, stopDur);
                        if (z.kind === 'bomber') {
                            this._triggerBomberExplosion(z.x, z.z, ev, rng, 0);
                            if (this._checkCollateralFail(ev)) return ev;
                        }
                    } else if ((b.crit || isHeadshot) && !blocked) {
                        if (wSpec.id === 'soul_revolver') {
                            ev.hitstopSec = Math.max(ev.hitstopSec, 0.04);
                        } else if (wSpec.id === 'sawed_shotgun' && Math.hypot(z.x - this.px, z.z - this.pz) <= 4.2) {
                            ev.hitstopSec = Math.max(ev.hitstopSec, 0.05);
                        } else if (isHeadshot) {
                            ev.hitstopSec = Math.max(ev.hitstopSec, 0.026);
                        }
                    }

                    // Arc Taser Chain Lightning (Base: 2 chains / Branch B Storm-Coil: +2 / Super Evo Mjolnir: 5 chains!)
                    const chainCount = (evo?.id === 'evo_mjolnir' ? 5 : wSpec.chainTargets ?? 0) + (branch.extraChains ?? 0);
                    const chainReach = evo?.id === 'evo_mjolnir' || branch.extraChains ? 5.8 : 4.1;
                    if (chainCount > 0) {
                        let curX = z.x;
                        let curZ = z.z;
                        const visited = this._chainVisited;
                        visited.clear();
                        visited.add(z.id);
                        for (let ci = 0; ci < chainCount; ci++) {
                            let bestZ: ZombieEntity | null = null;
                            let bestD = chainReach;
                            for (let oi = 0; oi < this.zombies.length; oi++) {
                                const oz = this.zombies[oi];
                                if (!oz.alive || visited.has(oz.id)) continue;
                                const od = Math.hypot(oz.x - curX, oz.z - curZ);
                                if (od < bestD) {
                                    bestD = od;
                                    bestZ = oz;
                                }
                            }
                            if (!bestZ) break;
                            visited.add(bestZ.id);
                            ev.lightningArcs.push({ x1: curX, z1: curZ, x2: bestZ.x, z2: bestZ.z });
                            let arcDmg = Math.round(finalDmg * 0.68);
                            if ((bestZ.slowTimer ?? 0) > 0 || this.frostWaveTimer > 0 || (bestZ.burnTimer ?? 0) > 0) {
                                arcDmg += this._triggerSuperconduct(bestZ, arcDmg, ev);
                            }
                            bestZ.hp -= arcDmg;
                            bestZ.shieldBroken = true;
                            bestZ.flashTimer = ZR_HIT_FLASH_SEC;
                            bestZ.hitRecoilTimer = 0.1;
                            this.combo++;
                            this.comboTimer = ZR_COMBO_WINDOW_SEC;
                            if (this.combo > this.maxCombo) this.maxCombo = this.combo;
                            const aKill = bestZ.hp <= 0;
                            const anx = bestD > 0.01 ? (bestZ.x - curX) / bestD : nx;
                            const anz = bestD > 0.01 ? (bestZ.z - curZ) / bestD : nz;
                            if (aKill) {
                                bestZ.alive = false;
                                this.kills++;
                                this.soulEnergy = Math.min(99, this.soulEnergy + 1 + soulMagStacks);
                                if (bestZ.kind === 'bomber') {
                                    this.queueBomberDetonation(bestZ.x, bestZ.z, bestZ.id, 1);
                                }
                            } else {
                                bestZ.vx += anx * 4.5;
                                bestZ.vz += anz * 4.5;
                            }
                            ev.hits.push({
                                zombieId: bestZ.id,
                                zombieKind: bestZ.kind,
                                x: bestZ.x,
                                z: bestZ.z,
                                dmg: arcDmg,
                                kill: aKill,
                                crit: false,
                                blocked: false,
                                knockX: anx,
                                knockZ: anz,
                                combo: this.combo,
                            });
                            curX = bestZ.x;
                            curZ = bestZ.z;
                        }
                    }

                    // Soul Plasma Cannon / Evo Cryo-Nova / Evo Hellfire Shotgun / Branch B Cluster AoE Explosion!
                    const effectiveAoe =
                        (evo?.id === 'evo_cryonova'
                            ? 4.6
                            : evo?.id === 'evo_hellfire'
                              ? 2.4
                              : wSpec.aoeRadius ?? 0) + (branch.extraAoe ?? 0);
                    if (effectiveAoe > 0) {
                        const splashR = effectiveAoe;
                        if (evo?.id === 'evo_cryonova') {
                            this.frostWaveTimer = Math.max(this.frostWaveTimer, 2.4);
                        }
                        // Plasma GL Branch C (Black Hole Vortex Pull): implodes nearby zombies strongly inward toward detonation core!
                        const isVortexPull = Boolean(branch.vortexPullRadius && branch.vortexPullRadius > 0);
                        if (isVortexPull && branch.vortexPullRadius) {
                            for (let oi = 0; oi < this.zombies.length; oi++) {
                                const oz = this.zombies[oi];
                                if (!oz.alive || oz.id === z.id) continue;
                                const pdx = z.x - oz.x;
                                const pdz = z.z - oz.z;
                                const pd = Math.hypot(pdx, pdz);
                                if (pd > 0.3 && pd <= branch.vortexPullRadius) {
                                    const yank = Math.min(pd - 0.5, 1.35);
                                    oz.x += (pdx / pd) * yank;
                                    oz.z += (pdz / pd) * yank;
                                    oz.vx += (pdx / pd) * 14.5;
                                    oz.vz += (pdz / pd) * 14.5;
                                }
                            }
                        }
                        const aoeKind: 'fire' | 'plasma' | 'cryo' =
                            evo?.id === 'evo_cryonova'
                                ? 'cryo'
                                : wSpec.id === 'plasma_gl' || branch.id === 'arc_nova'
                                  ? 'plasma'
                                  : 'fire';
                        ev.explosions.push({ x: z.x, z: z.z, radius: splashR, kind: aoeKind });
                        ev.hitstopSec = Math.max(ev.hitstopSec, wSpec.id === 'plasma_gl' ? 0.062 : 0.032);
                        for (let oi = 0; oi < this.zombies.length; oi++) {
                            const oz = this.zombies[oi];
                            if (!oz.alive || oz.id === z.id) continue;
                            const od = Math.hypot(oz.x - z.x, oz.z - z.z);
                            if (od <= splashR) {
                                let sdmg = Math.round(finalDmg * 0.72 * (1 - (od / splashR) * 0.35));
                                if (aoeKind === 'fire') {
                                    if ((oz.slowTimer ?? 0) > 0 || this.frostWaveTimer > 0) {
                                        sdmg += this._triggerThermalShatter(oz, sdmg, ev, rng);
                                    }
                                    oz.burnTimer = Math.max(oz.burnTimer ?? 0, 2.4);
                                }
                                oz.hp -= sdmg;
                                oz.shieldBroken = true;
                                oz.flashTimer = ZR_HIT_FLASH_SEC;
                                oz.hitRecoilTimer = 0.14;
                                const snx = od > 0.01 ? (oz.x - z.x) / od : nx;
                                const snz = od > 0.01 ? (oz.z - z.z) / od : nz;
                                const skill = oz.hp <= 0;
                                if (skill) {
                                    oz.alive = false;
                                    this.kills++;
                                    this.soulEnergy = Math.min(99, this.soulEnergy + 1 + soulMagStacks);
                                    if (oz.kind === 'bomber') {
                                        this.queueBomberDetonation(oz.x, oz.z, oz.id, 1);
                                    }
                                } else if (!isVortexPull) {
                                    oz.vx += snx * 10.5;
                                    oz.vz += snz * 10.5;
                                }
                                ev.hits.push({
                                    zombieId: oz.id,
                                    zombieKind: oz.kind,
                                    x: oz.x,
                                    z: oz.z,
                                    dmg: sdmg,
                                    kill: skill,
                                    crit: b.crit,
                                    blocked: false,
                                    knockX: snx,
                                    knockZ: snz,
                                    combo: this.combo,
                                    knockbackPower: 14.5,
                                    overkill: skill,
                                });
                            }
                        }
                    }

                    // Crit Boom AoE splash boon!
                    if (b.crit && !blocked && critBoomStacks > 0) {
                        const splashR = 2.8 + critBoomStacks * 0.6;
                        ev.explosions.push({ x: z.x, z: z.z, radius: splashR * 0.7 });
                        for (let oi = 0; oi < this.zombies.length; oi++) {
                            const oz = this.zombies[oi];
                            if (!oz.alive || oz.id === z.id) continue;
                            const od = Math.hypot(oz.x - z.x, oz.z - z.z);
                            if (od <= splashR) {
                                let sdmg = Math.round(finalDmg * 0.55 * critBoomStacks);
                                if ((oz.slowTimer ?? 0) > 0 || this.frostWaveTimer > 0) {
                                    sdmg += this._triggerThermalShatter(oz, sdmg, ev, rng);
                                }
                                oz.burnTimer = Math.max(oz.burnTimer ?? 0, 2.2);
                                oz.hp -= sdmg;
                                oz.flashTimer = ZR_HIT_FLASH_SEC;
                                oz.hitRecoilTimer = 0.14;
                                const snx = od > 0.01 ? (oz.x - z.x) / od : nx;
                                const snz = od > 0.01 ? (oz.z - z.z) / od : nz;
                                const skill = oz.hp <= 0;
                                if (skill) {
                                    oz.alive = false;
                                    this.kills++;
                                    if (oz.kind === 'bomber') {
                                        this.queueBomberDetonation(oz.x, oz.z, oz.id, 1);
                                    }
                                } else {
                                    oz.vx += snx * 8;
                                    oz.vz += snz * 8;
                                }
                                ev.hits.push({
                                    zombieId: oz.id,
                                    zombieKind: oz.kind,
                                    x: oz.x,
                                    z: oz.z,
                                    dmg: sdmg,
                                    kill: skill,
                                    crit: true,
                                    blocked: false,
                                    knockX: snx,
                                    knockZ: snz,
                                    combo: this.combo,
                                });
                            }
                        }
                    }

                    ev.hits.push({
                        zombieId: z.id,
                        zombieKind: z.kind,
                        x: z.x,
                        z: z.z,
                        dmg: finalDmg,
                        kill,
                        crit: (b.crit || isHeadshot) && !blocked,
                        blocked,
                        knockX: nx,
                        knockZ: nz,
                        combo: this.combo,
                        knockbackPower: kbForce,
                        overkill,
                        headshot: isHeadshot,
                    });

                    // Void Chakram Auto-Ricochet Boomerang Homing onto next unhit zombie!
                    if (!blocked && (b.bouncesLeft ?? 0) > 0) {
                        let nextZ: ZombieEntity | null = null;
                        let bestD = 10.5;
                        for (let oi = 0; oi < this.zombies.length; oi++) {
                            const oz = this.zombies[oi];
                            if (!oz.alive || b.hitIds.includes(oz.id)) continue;
                            const od = Math.hypot(oz.x - z.x, oz.z - z.z);
                            if (od < bestD) {
                                bestD = od;
                                nextZ = oz;
                            }
                        }
                        if (nextZ) {
                            b.bouncesLeft = (b.bouncesLeft ?? 1) - 1;
                            const rdx = nextZ.x - z.x;
                            const rdz = nextZ.z - z.z;
                            const rLen = Math.hypot(rdx, rdz) || 1;
                            const spd = Math.hypot(b.vx, b.vz) || wSpec.bulletSpeed;
                            b.vx = (rdx / rLen) * spd;
                            b.vz = (rdz / rLen) * spd;
                            b.prevX = z.x;
                            b.prevZ = z.z;
                            b.x = z.x + (rdx / rLen) * 0.45;
                            b.z = z.z + (rdz / rLen) * 0.45;
                            b.life = Math.max(b.life, 0.55);
                            ev.lightningArcs.push({ x1: z.x, z1: z.z, x2: nextZ.x, z2: nextZ.z });
                            consumed = true;
                            break;
                        }
                    }

                    if (blocked || b.pierceLeft <= 0) {
                        b.active = false;
                        consumed = true;
                        break;
                    } else {
                        b.pierceLeft--;
                    }
                }
            }
            if (consumed || !b.active) continue;

            // Check bullets vs Explosive Street Fuel Drums (ZERO car collateral!)
            let hitSpecial = false;
            for (let fi = 0; fi < this.barrels.length; fi++) {
                const br = this.barrels[fi];
                if (!br.alive) continue;
                if (ZombieRescueModel._pointToSegDistSq(br.x, br.z, b.prevX, b.prevZ, b.x, b.z) <= 0.95 * 0.95) {
                    b.active = false;
                    hitSpecial = true;
                    this._detonateFuelBarrel(br, ev, rng);
                    break;
                }
            }
            if (hitSpecial) continue;

            // Check bullets vs Blood Hives (Hive Purge mission — full Chain Lightning, AoE & Void Chakram Ricochet/Boomerang Parity!)
            for (let hi = 0; hi < this.hives.length; hi++) {
                const hv = this.hives[hi];
                if (!hv.alive || b.hitIds.includes(-hv.id)) continue;
                if (ZombieRescueModel._pointToSegDistSq(hv.x, hv.z, b.prevX, b.prevZ, b.x, b.z) <= 1.45 * 1.45) {
                    b.hitIds.push(-hv.id);
                    hitSpecial = true;
                    this._damageHive(hv, b.damage, ev, rng, b.crit);
                    // Arc Taser Chain Lightning parity on Blood Hives (arcs to escorts or self-overcharge if solo!)
                    const hiveChainCount = (evo?.id === 'evo_mjolnir' ? 5 : wSpec.chainTargets ?? 0) + (branch.extraChains ?? 0);
                    const hiveChainReach = evo?.id === 'evo_mjolnir' || branch.extraChains ? 5.8 : 4.1;
                    if (hiveChainCount > 0) {
                        this._triggerChainFromSpecial(hv.x, hv.z, b.damage, hiveChainCount, hiveChainReach, 'hive', hv.id, ev, rng, soulMagStacks);
                    }
                    // Void Chakram ricochet / solo boomerang return parity on Blood Hives!
                    if ((b.bouncesLeft ?? 0) > 0) {
                        if (!this._applySpecialRicochet(b, hv.x, hv.z, 'hive', -hv.id, wSpec.bulletSpeed, ev)) {
                            b.active = false;
                        }
                    } else {
                        b.active = false;
                    }
                    break;
                }
            }
            if (hitSpecial) continue;

            // Check bullets vs District 5 / Endless Street Boss (full Chain Lightning, AoE & Void Chakram Ricochet/Boomerang Parity!)
            if (this.boss && this.boss.alive && !b.hitIds.includes(999999)) {
                if (ZombieRescueModel._pointToSegDistSq(this.boss.x, this.boss.z, b.prevX, b.prevZ, b.x, b.z) <= 1.65 * 1.65) {
                    b.hitIds.push(999999);
                    const bossDmg = Math.round(b.damage * (branch.bossDmgMult ?? 1.0));
                    const hitBossX = this.boss.x;
                    const hitBossZ = this.boss.z;
                    this._damageBoss(bossDmg, false, ev, rng, b.crit);
                    // Arc Taser Chain Lightning parity on Boss (arcs to nearby escorts or overcharge boomerang bolt if solo!)
                    const bossChainCount = (evo?.id === 'evo_mjolnir' ? 5 : wSpec.chainTargets ?? 0) + (branch.extraChains ?? 0);
                    const bossChainReach = evo?.id === 'evo_mjolnir' || branch.extraChains ? 5.8 : 4.5;
                    if (bossChainCount > 0) {
                        this._triggerChainFromSpecial(hitBossX, hitBossZ, bossDmg, bossChainCount, bossChainReach, 'boss', 999999, ev, rng, soulMagStacks);
                    }
                    const effBossAoe =
                        (evo?.id === 'evo_cryonova'
                            ? 4.6
                            : evo?.id === 'evo_hellfire'
                              ? 2.4
                              : wSpec.aoeRadius ?? 0) + (branch.extraAoe ?? 0);
                    if (effBossAoe > 0) {
                        const splashX = hitBossX;
                        const splashZ = hitBossZ;
                        const aoeKind: 'fire' | 'plasma' | 'cryo' =
                            evo?.id === 'evo_cryonova'
                                ? 'cryo'
                                : wSpec.id === 'plasma_gl' || branch.id === 'arc_nova'
                                  ? 'plasma'
                                  : 'fire';
                        if (evo?.id === 'evo_cryonova') {
                            this.frostWaveTimer = Math.max(this.frostWaveTimer, 2.4);
                        }
                        const isVortexPull = Boolean(branch.vortexPullRadius && branch.vortexPullRadius > 0);
                        if (isVortexPull && branch.vortexPullRadius) {
                            for (let oi = 0; oi < this.zombies.length; oi++) {
                                const oz = this.zombies[oi];
                                if (!oz.alive) continue;
                                const pdx = splashX - oz.x;
                                const pdz = splashZ - oz.z;
                                const pd = Math.hypot(pdx, pdz);
                                if (pd > 0.3 && pd <= branch.vortexPullRadius) {
                                    const yank = Math.min(pd - 0.5, 1.35);
                                    oz.x += (pdx / pd) * yank;
                                    oz.z += (pdz / pd) * yank;
                                    oz.vx += (pdx / pd) * 14.5;
                                    oz.vz += (pdz / pd) * 14.5;
                                }
                            }
                        }
                        ev.explosions.push({ x: splashX, z: splashZ, radius: effBossAoe, kind: aoeKind });
                        ev.hitstopSec = Math.max(ev.hitstopSec, wSpec.id === 'plasma_gl' ? 0.062 : 0.032);
                        for (let oi = 0; oi < this.zombies.length; oi++) {
                            const oz = this.zombies[oi];
                            if (!oz.alive) continue;
                            const od = Math.hypot(oz.x - splashX, oz.z - splashZ);
                            if (od <= effBossAoe) {
                                const sdmg = Math.round(bossDmg * 0.72 * (1 - (od / effBossAoe) * 0.35));
                                oz.hp -= sdmg;
                                oz.shieldBroken = true;
                                oz.flashTimer = ZR_HIT_FLASH_SEC;
                                oz.hitRecoilTimer = 0.14;
                                const snx = od > 0.01 ? (oz.x - splashX) / od : 1;
                                const snz = od > 0.01 ? (oz.z - splashZ) / od : 0;
                                const skill = oz.hp <= 0;
                                if (skill) {
                                    oz.alive = false;
                                    this.kills++;
                                    this.soulEnergy = Math.min(99, this.soulEnergy + 1 + soulMagStacks);
                                    if (oz.kind === 'bomber') {
                                        this.queueBomberDetonation(oz.x, oz.z, oz.id, 1);
                                    }
                                } else if (!isVortexPull) {
                                    oz.vx += snx * 10.5;
                                    oz.vz += snz * 10.5;
                                }
                                ev.hits.push({
                                    zombieId: oz.id,
                                    zombieKind: oz.kind,
                                    x: oz.x,
                                    z: oz.z,
                                    dmg: sdmg,
                                    kill: skill,
                                    crit: b.crit,
                                    blocked: false,
                                    knockX: snx,
                                    knockZ: snz,
                                    combo: this.combo,
                                    knockbackPower: 14.5,
                                    overkill: skill,
                                });
                            }
                        }
                    }
                    // Void Chakram ricochet to nearby escorts OR solo boomerang return for a 2nd Boss slice!
                    if ((b.bouncesLeft ?? 0) > 0) {
                        if (!this._applySpecialRicochet(b, hitBossX, hitBossZ, 'boss', 999999, wSpec.bulletSpeed, ev)) {
                            b.active = false;
                        }
                    } else {
                        b.active = false;
                    }
                    continue;
                }
            }

            // Check Collateral Damage (or Rubber Ricochet / Evo Judgment / Hollow-Point 0-Collateral!) against rotated street prop OBBs
            for (let pi = 0; pi < this.streetProps.length; pi++) {
                const pr = this.streetProps[pi];
                const hitT = ZombieRescueModel.segmentIntersectsProp(b.prevX, b.prevZ, b.x, b.z, pr);
                if (hitT >= 0) {
                    if (hasRicochet && !b.bounced) {
                        b.bounced = true;
                        const hitX = b.prevX + (b.x - b.prevX) * hitT;
                        const hitZ = b.prevZ + (b.z - b.prevZ) * hitT;
                        const spd = Math.hypot(b.vx, b.vz) || wSpec.bulletSpeed;
                        let bestD = 9.0;
                        let tx = 0;
                        let tz = 0;
                        let found = false;
                        for (let oi = 0; oi < this.zombies.length; oi++) {
                            const oz = this.zombies[oi];
                            if (!oz.alive || b.hitIds.includes(oz.id)) continue;
                            const od = Math.hypot(oz.x - hitX, oz.z - hitZ);
                            if (od < bestD) {
                                bestD = od;
                                tx = oz.x;
                                tz = oz.z;
                                found = true;
                            }
                        }
                        if (this.boss && this.boss.alive && !b.hitIds.includes(999999)) {
                            const bd = Math.hypot(this.boss.x - hitX, this.boss.z - hitZ);
                            if (bd < bestD) {
                                bestD = bd;
                                tx = this.boss.x;
                                tz = this.boss.z;
                                found = true;
                            }
                        }
                        for (let hi = 0; hi < this.hives.length; hi++) {
                            const hv = this.hives[hi];
                            if (!hv.alive || b.hitIds.includes(-hv.id)) continue;
                            const hd = Math.hypot(hv.x - hitX, hv.z - hitZ);
                            if (hd < bestD) {
                                bestD = hd;
                                tx = hv.x;
                                tz = hv.z;
                                found = true;
                            }
                        }
                        const safeT = Math.max(0, hitT - 0.08);
                        b.x = b.prevX + (b.x - b.prevX) * safeT;
                        b.z = b.prevZ + (b.z - b.prevZ) * safeT;
                        b.prevX = b.x;
                        b.prevZ = b.z;
                        if (found) {
                            const rdx = tx - b.x;
                            const rdz = tz - b.z;
                            const rLen = Math.hypot(rdx, rdz) || 1;
                            b.vx = (rdx / rLen) * spd;
                            b.vz = (rdz / rLen) * spd;
                            b.life = Math.max(b.life, 0.55);
                        } else {
                            const awayX = b.x - pr.x;
                            const awayZ = b.z - pr.z;
                            const aLen = Math.hypot(awayX, awayZ) || 1;
                            b.vx = (awayX / aLen) * spd;
                            b.vz = (awayZ / aLen) * spd;
                        }
                        break;
                    }
                    b.active = false;
                    const effCollMult = branch.collateralMultOverride ?? wSpec.collateralMult;
                    if (b.zeroCollateral || this.rangeMode || evo?.id === 'evo_judgment' || effCollMult <= 0) {
                        break; // Dash Barrage, Firing Range, Super Weapon Judgment & Branch B Hollow-Point guarantee ZERO collateral damage!
                    }
                    const baseInc = pr.kind === 'car' ? 2.0 : 1.0;
                    const ovMult = this.overdriveTimer > 0 ? 0.3 : 1.0;
                    const inc =
                        baseInc *
                        effCollMult *
                        this.district.collateralMult *
                        ovMult *
                        this.getOperatorSpec().collateralMult *
                        this.relicMods.collateralMult;
                    this.collateralPercent = Math.min(100, this.collateralPercent + inc);
                    const hitX = b.prevX + (b.x - b.prevX) * hitT;
                    const hitZ = b.prevZ + (b.z - b.prevZ) * hitT;
                    ev.collateralHit = { x: hitX, z: hitZ };
                    if (pr.kind === 'car') this._tryTriggerCarAlarm(pr, ev);
                    if (this._checkCollateralFail(ev)) return ev;
                    break;
                }
            }
        }
        if (this.bullets.length > 84) this.bullets = this.bullets.filter((b) => b.active);

        // 5. 3-Stage Wave Crescendo/Breather Spawning (18s Cycle: 0-9s build 1.0->1.35x, 9-13.5s elite surge + bonus soul, 13.5-18s breather 0.50x) & Horde Swarm AI!
        const overtimeMult = this.overtimeActive ? 1.55 : 1.0;
        if (!this.rangeMode) {
            this._waveClock += dt;
        }
        const waveCycle = Math.floor(this._waveClock / 18.0);
        const wavePhase = this._waveClock % 18.0;
        const inWaveSurge = wavePhase >= 9.0 && wavePhase < 13.5;
        const waveDensityMult =
            wavePhase < 9.0
                ? 1.0 + (wavePhase / 9.0) * 0.35
                : inWaveSurge
                  ? 1.42
                  : 0.5;
        if (!this.rangeMode && inWaveSurge && waveCycle !== this._lastWaveSurgeCycle) {
            this._lastWaveSurgeCycle = waveCycle;
            this.soulEnergy = Math.min(99, this.soulEnergy + 3);
        }
        if (!this.rangeMode && this.breatherTimer <= 0) {
            this._spawnTimer -= dt * this.ddaFactor * overtimeMult * waveDensityMult;
            if (this._spawnTimer <= 0 && this.getAliveZombieCount() < this.district.maxZombies) {
                this._spawnTimer = Math.max(0.45, this.district.spawnInterval - this.getSavedSoulCount() * 0.08);
                if (inWaveSurge && rng() < 0.45) {
                    const elitePool: ZombieKind[] = this.endlessThreat
                        ? ['howler', 'spitter', 'stalker', 'brute', 'shield', 'bomber']
                        : this.districtIndex >= 2
                          ? ['shield', 'bomber', 'brute', 'runner']
                          : ['brute', 'runner'];
                    this._spawnZombie(rng, elitePool[Math.floor(rng() * elitePool.length) % elitePool.length]);
                } else {
                    this._spawnZombie(rng);
                }
                if (rng() < (this.overtimeActive ? 0.72 : inWaveSurge ? 0.62 : 0.45)) this._spawnZombie(rng);
            }
        }

        const frostMult = this.frostWaveTimer > 0 ? 0.55 : 1.0;
        const cupSpdMult = cupMods ? cupMods.enemySpeedMult : 1.0;
        for (let i = 0; i < this.zombies.length; i++) {
            const z = this.zombies[i];
            if (!z.alive) {
                if (this.rangeMode) {
                    const home = this._rangeHomes.get(z.id);
                    if (home) {
                        if (home.respawnTimer <= 0) {
                            home.respawnTimer = 1.25;
                            if (home.maxHp >= 2000 && this._rangeDummyEngaged) {
                                this.dpsMeter.recordDummyClear(this.rangeDummyTimer);
                                this.rangeDummyTimer = 0;
                                this._rangeDummyEngaged = false;
                            }
                        } else {
                            home.respawnTimer -= dt;
                            if (home.respawnTimer <= 0) {
                                z.alive = true;
                                z.hp = home.maxHp;
                                z.maxHp = home.maxHp;
                                z.x = home.x;
                                z.z = home.z;
                                z.vx = 0;
                                z.vz = 0;
                                z.shieldBroken = false;
                            }
                        }
                    }
                }
                continue;
            }
            if (z.flashTimer > 0) z.flashTimer = Math.max(0, z.flashTimer - dt);
            if (z.hitRecoilTimer > 0) z.hitRecoilTimer = Math.max(0, z.hitRecoilTimer - dt);
            if ((z.slowTimer ?? 0) > 0) z.slowTimer = Math.max(0, (z.slowTimer ?? 0) - dt);
            if ((z.burnTimer ?? 0) > 0) z.burnTimer = Math.max(0, (z.burnTimer ?? 0) - dt);
            if ((z.frenzyTimer ?? 0) > 0) z.frenzyTimer = Math.max(0, (z.frenzyTimer ?? 0) - dt);
            if ((z.elementalCd ?? 0) > 0) z.elementalCd = Math.max(0, (z.elementalCd ?? 0) - dt);
            if ((z.alertPingTimer ?? 0) > 0) z.alertPingTimer = Math.max(0, (z.alertPingTimer ?? 0) - dt);

            if (this.rangeMode) {
                const home = this._rangeHomes.get(z.id);
                if (home && home.patrolAmp > 0) {
                    z.actionTimer += dt * 1.45;
                    z.x = home.x + Math.sin(z.actionTimer) * home.patrolAmp;
                    z.z = home.z;
                }
                z.yaw = Math.atan2(this.px - z.x, this.pz - z.z);
                continue;
            }

            const dx = this.px - z.x;
            const dz = this.pz - z.z;
            const dist = Math.hypot(dx, dz) || 1;
            const detectR = this.sprinting ? 13.5 : 10.5;
            if (!z.alerted && (dist <= detectR || this.carAlarms.length > 0 || this.overtimeActive)) {
                z.alerted = true;
                z.alertPingTimer = 0.85;
                ev.zombiesAlerted.push({ x: z.x, z: z.z });
            }
            // Car Alarm Decoy Lure: nearby zombies within 12m (not already biting the player!) swarm the blaring alarmed vehicle!
            let moveDx = dx;
            let moveDz = dz;
            let moveDist = dist;
            if (this.carAlarms.length > 0 && z.kind !== 'stalker' && dist > 2.2) {
                let bestAlarmDist = 12.5;
                for (let ai = 0; ai < this.carAlarms.length; ai++) {
                    const al = this.carAlarms[ai];
                    const ad = Math.hypot(al.x - z.x, al.z - z.z);
                    if (ad < bestAlarmDist && ad > 2.0) {
                        bestAlarmDist = ad;
                        moveDx = al.x - z.x;
                        moveDz = al.z - z.z;
                        moveDist = ad;
                    }
                }
            }
            z.yaw = Math.atan2(moveDx, moveDz);

            let sepX = 0;
            let sepZ = 0;
            for (let j = 0; j < this.zombies.length; j++) {
                if (i === j || !this.zombies[j].alive) continue;
                const o = this.zombies[j];
                const sx = z.x - o.x;
                const sz = z.z - o.z;
                const minD = z.radius + o.radius;
                const sdSq = sx * sx + sz * sz;
                if (sdSq > 0.0001 && sdSq < minD * minD) {
                    const sd = Math.sqrt(sdSq);
                    sepX += (sx / sd) * (minD - sd) * 4.5;
                    sepZ += (sz / sd) * (minD - sd) * 4.5;
                }
            }

            let cryoSlow = (z.slowTimer ?? 0) > 0 ? 0.52 : 1.0;
            for (let gi = 0; gi < this.gadgets.length; gi++) {
                const gd = this.gadgets[gi];
                if (gd.kind === 'cryo' && Math.hypot(z.x - gd.x, z.z - gd.z) <= gd.radius) {
                    cryoSlow = 0.45;
                    break;
                }
            }
            const frenzyMult = (z.frenzyTimer ?? 0) > 0 ? 1.28 : 1.0;
            const alertSpdMult = z.alerted === false ? 0.48 : 1.0;
            const desiredSpd =
                (z.hitRecoilTimer > 0 ? 0.3 * z.speed : z.speed * this.ddaFactor * (this.overtimeActive ? 1.15 : 1.0)) *
                frostMult *
                cryoSlow *
                frenzyMult *
                cupSpdMult *
                alertSpdMult *
                (z.kind === 'spitter' && dist < 9.5 && dist > 4.2 ? 0.25 : 1.0);
            const damp = z.hitRecoilTimer > 0 ? 11 : 6;
            z.vx += ((moveDx / moveDist) * desiredSpd + sepX - z.vx) * Math.min(1, dt * damp);
            z.vz += ((moveDz / moveDist) * desiredSpd + sepZ - z.vz) * Math.min(1, dt * damp);
            z.x += z.vx * dt;
            z.z += z.vz * dt;
            this._pushOutProps(z, z.radius);

            // Special Elite Archetype Abilities: Fair Arming Acid Pools, 0.45s Stalker Blink Sigil, Bomber Fuse & Howler Frenzy!
            if (z.kind === 'spitter') {
                z.actionTimer -= dt;
                if (z.actionTimer <= 0 && dist <= 13.5) {
                    z.actionTimer = 3.2;
                    if (this.acidPools.length >= 7) this.acidPools.shift();
                    this.acidPools.push({
                        id: this._nextId++,
                        x: this.px,
                        z: this.pz,
                        radius: 2.25,
                        life: 5.5,
                        maxLife: 5.5,
                        armTimer: ZR_ACID_ARM_SEC,
                        armMaxTimer: ZR_ACID_ARM_SEC,
                    });
                }
            } else if (z.kind === 'stalker') {
                // 8th Enemy Archetype: Shadow-Blink Assassin projects a 0.45s ground arrival sigil + zip warning before snapping in!
                z.actionTimer -= dt;
                if (
                    !z.blinkTelegraphActive &&
                    z.actionTimer > 0 &&
                    z.actionTimer <= ZR_BLINK_TELEGRAPH_SEC &&
                    dist <= 14.0 &&
                    dist > 3.2
                ) {
                    const behindX = Math.max(-ZR_WORLD_HALF_X + 2.0, Math.min(ZR_WORLD_HALF_X - 2.0, this.px - Math.sin(this.yaw) * 3.1));
                    const behindZ = Math.max(-8.2, Math.min(8.2, this.pz - Math.cos(this.yaw) * 3.1));
                    const probe = { x: behindX, z: behindZ };
                    this._pushOutProps(probe, z.radius);
                    z.blinkTelegraphActive = true;
                    z.blinkTargetX = probe.x;
                    z.blinkTargetZ = probe.z;
                    z.blinkTelegraphTimer = z.actionTimer;
                    ev.blinkWarnings.push({ x: probe.x, z: probe.z, srcX: z.x, srcZ: z.z, kind: 'stalker' });
                } else if (z.blinkTelegraphActive) {
                    z.blinkTelegraphTimer = Math.max(0, z.actionTimer);
                    // Slow slightly during blink charge-up windup
                    z.vx *= 0.82;
                    z.vz *= 0.82;
                }
                if (z.actionTimer <= 0 && (z.blinkTelegraphActive || (dist <= 14.0 && dist > 3.2))) {
                    z.actionTimer = 3.8;
                    if (z.blinkTelegraphActive && z.blinkTargetX !== undefined && z.blinkTargetZ !== undefined) {
                        z.x = z.blinkTargetX;
                        z.z = z.blinkTargetZ;
                    } else {
                        const behindX = this.px - Math.sin(this.yaw) * 3.1;
                        const behindZ = this.pz - Math.cos(this.yaw) * 3.1;
                        z.x = Math.max(-ZR_WORLD_HALF_X + 2.0, Math.min(ZR_WORLD_HALF_X - 2.0, behindX));
                        z.z = Math.max(-8.2, Math.min(8.2, behindZ));
                        this._pushOutProps(z, z.radius);
                    }
                    z.blinkTelegraphActive = false;
                    z.blinkTelegraphTimer = 0;
                    z.flashTimer = 0.14;
                    ev.stalkerBlinked = { x: z.x, z: z.z };
                }
            } else if (z.kind === 'bomber') {
                // Pulsing Fuse Telegraph before self-detonation when closing within 3.0m or critically wounded!
                if ((z.fuseTimer ?? 0) > 0) {
                    z.fuseTimer = Math.max(0, (z.fuseTimer ?? 0) - dt);
                    if (this.dashIframeTimer > 0 && dist <= z.radius + ZR_PLAYER_HURTBOX_RADIUS + 0.55) {
                        this._tryTriggerPerfectPhaseDodge(ev);
                    }
                    if (z.fuseTimer <= 0) {
                        z.alive = false;
                        this._triggerBomberExplosion(z.x, z.z, ev, rng, 0);
                        if (Math.hypot(this.px - z.x, this.pz - z.z) <= 3.6) {
                            if (this.dashIframeTimer > 0) {
                                this._tryTriggerPerfectPhaseDodge(ev);
                            } else if (this.invulnTimer <= 0) {
                                this._applyBossPlayerHit(18, ev, z.x, z.z);
                            }
                        }
                        if (this._checkCollateralFail(ev) || this.finished) return ev;
                        continue;
                    }
                } else if (dist <= 3.0 || (z.hp < z.maxHp * 0.35 && dist <= 5.2)) {
                    z.fuseTimer = ZR_BOMBER_FUSE_SEC;
                    z.fuseMaxTimer = ZR_BOMBER_FUSE_SEC;
                    ev.bomberFusesStarted.push({ x: z.x, z: z.z });
                }
            } else if (z.kind === 'howler') {
                z.actionTimer -= dt;
                if (z.actionTimer <= 0 && dist <= 16.0) {
                    z.actionTimer = 4.2;
                    ev.howlerBuffed = true;
                    z.frenzyTimer = Math.max(z.frenzyTimer ?? 0, 2.6);
                    for (let oi = 0; oi < this.zombies.length; oi++) {
                        const oz = this.zombies[oi];
                        if (!oz.alive || oz.id === z.id) continue;
                        if (Math.hypot(oz.x - z.x, oz.z - z.z) <= 7.2) {
                            oz.frenzyTimer = 2.6;
                            oz.flashTimer = Math.max(oz.flashTimer, 0.08);
                        }
                    }
                }
            }

            if ((z.meleeCooldown ?? 0) > 0) {
                z.meleeCooldown = Math.max(0, (z.meleeCooldown ?? 0) - dt);
            }
            const contactR = z.radius + ZR_PLAYER_HURTBOX_RADIUS;
            const windupStartR = contactR + 0.65;
            if (z.hitRecoilTimer > 0.06) {
                // Suppress melee contact damage while zombie is staggered by gunfire!
                if (z.meleeWindupActive) {
                    z.meleeWindupTimer = Math.min(z.meleeWindupMax ?? ZR_MELEE_WINDUP_STD_SEC, (z.meleeWindupTimer ?? 0) + dt * 0.5);
                }
            } else {
                let triggerMeleeStrike = false;
                if (this.dashIframeTimer > 0 && dist <= contactR + 0.35) {
                    this._tryTriggerPerfectPhaseDodge(ev);
                } else if (dist <= 0.48 && !z.meleeWindupActive && (z.meleeCooldown ?? 0) <= 0) {
                    // Instantaneous core overlap strike
                    triggerMeleeStrike = true;
                } else {
                    if (!z.meleeWindupActive) {
                        if (dist <= windupStartR && (z.meleeCooldown ?? 0) <= 0) {
                            const wDur =
                                z.kind === 'brute'
                                    ? ZR_MELEE_WINDUP_HEAVY_SEC
                                    : z.kind === 'runner' || z.kind === 'stalker'
                                      ? ZR_MELEE_WINDUP_FAST_SEC
                                      : ZR_MELEE_WINDUP_STD_SEC;
                            z.meleeWindupActive = true;
                            z.meleeWindupMax = wDur;
                            z.meleeWindupTimer = wDur;
                        }
                    }
                    if (z.meleeWindupActive) {
                        if (dist > contactR + 1.15) {
                            z.meleeWindupActive = false;
                            z.meleeWindupTimer = 0;
                        } else {
                            z.meleeWindupTimer = Math.max(0, (z.meleeWindupTimer ?? 0) - dt);
                            if (z.meleeWindupTimer <= 0) {
                                z.meleeWindupActive = false;
                                z.meleeCooldown = 0.42;
                                if (dist <= contactR + 0.18) {
                                    if (this.dashIframeTimer > 0) {
                                        this._tryTriggerPerfectPhaseDodge(ev);
                                    } else {
                                        triggerMeleeStrike = true;
                                    }
                                }
                            }
                        }
                    }
                }

                if (triggerMeleeStrike && this.invulnTimer <= 0) {
                    z.meleeCooldown = 0.42;
                    let dmg = z.kind === 'brute' ? 23 : z.kind === 'bomber' ? 16 : 11;
                    const prevRatio = this.hp / this.maxHp;
                    // Non-Linear Low-HP Armor: 0.72x damage reduction when HP <= 22% (applied cleanly before Guts 1-HP check!)
                    if (prevRatio <= 0.22) {
                        dmg = Math.max(1, Math.round(dmg * 0.72));
                    }
                    ev.playerHurtAngle = Math.atan2(z.x - this.px, z.z - this.pz);
                    if (this.hp - dmg <= 0 && prevRatio > ZR_GUTS_MIN_HP_RATIO && this.gutsCooldown <= 0) {
                        this.hp = 1;
                        this.gutsCooldown = ZR_GUTS_COOLDOWN_SEC;
                        this.hurtInvulnTimer = Math.max(this.hurtInvulnTimer, ZR_GUTS_INVULN_SEC + 0.35);
                        ev.gutsTriggered = true;
                        ev.playerHurt = true;
                        ev.hitstopSec = Math.max(ev.hitstopSec, ZR_HITSTOP_HEAVY_SEC);
                    } else {
                        this.hp = Math.max(0, this.hp - dmg);
                        this.hurtInvulnTimer = Math.max(this.hurtInvulnTimer, 0.58);
                        ev.playerHurt = true;
                        if (this.hp <= 0) {
                            this.finished = true;
                            this.won = false;
                            this.overdriveTimer = 0;
                            this._overdriveArmedCombo = 10;
                            this.failReason = 'hp';
                            this.lastPayout = this.computeInsurancePayout(false);
                            ev.lost = true;
                            ev.failReason = 'hp';
                            return ev;
                        }
                    }
                    z.vx -= (dx / dist) * 6;
                    z.vz -= (dz / dist) * 6;
                }
            }
        }
        if (this.zombies.length > 52) this.zombies = this.zombies.filter((z) => z.alive);

        // 6. Trapped Soul Rescue Zones + Every-2-Souls Boon Draft + Extraction / VIP Overtime!
        const opSpecNow = this.getOperatorSpec();
        const rescueSpeed = 1.55 * (1 + soulMagStacks * 0.55) * (this.wingman.active ? 1.5 : 1.0) * opSpecNow.rescueSpeedMult;
        for (let i = 0; i < this.souls.length; i++) {
            const s = this.souls[i];
            if (s.saved) continue;
            const d = Math.hypot(this.px - s.x, this.pz - s.z);
            if (d <= 2.8) {
                s.rescueProgress = Math.min(1, s.rescueProgress + dt * rescueSpeed);
                if (s.rescueProgress >= 1) {
                    s.saved = true;
                    const soulGainMult = cupMods ? cupMods.soulGainMult : 1.0;
                    this.soulEnergy = Math.min(99, this.soulEnergy + Math.round((s.isVip ? 15 : 8) * soulGainMult));
                    this._addWeeklyScore(s.isVip ? 550 : 220);
                    this.hp = Math.min(this.maxHp, this.hp + (this.operatorId === 'medic' ? 18 : 14));
                    if (this.operatorId === 'medic') {
                        this.frostWaveTimer = Math.max(this.frostWaveTimer, 2.4);
                    }
                    this.breatherTimer = ZR_BREATHER_SEC;
                    const savedCount = this.getSavedSoulCount();
                    ev.soulSaved = { x: s.x, z: s.z, savedCount, isVip: s.isVip };
                    ev.soulRescuePulse = { x: this.px, z: this.pz, isVip: s.isVip };
                    // 3.6m non-lethal protective knockback pulse on soul rescue completion!
                    for (let zi = 0; zi < this.zombies.length; zi++) {
                        const oz = this.zombies[zi];
                        if (!oz.alive) continue;
                        const pdx = oz.x - this.px;
                        const pdz = oz.z - this.pz;
                        const pd = Math.hypot(pdx, pdz);
                        if (pd <= 3.6) {
                            const pnx = pd > 0.01 ? pdx / pd : 1;
                            const pnz = pd > 0.01 ? pdz / pd : 0;
                            oz.vx += pnx * 16.5;
                            oz.vz += pnz * 16.5;
                            oz.hitRecoilTimer = Math.max(oz.hitRecoilTimer, 0.32);
                            oz.flashTimer = ZR_HIT_FLASH_SEC;
                        }
                    }

                    if (s.isVip) {
                        this.vipSaved = true;
                        this.completeDistrict();
                        ev.districtCleared = true;
                        ev.won = true;
                        return ev;
                    }

                    // Every 2 normal souls rescued triggers a 3-choice Roguelite Soul Boon Draft!
                    if (savedCount > 0 && savedCount % 2 === 0 && savedCount < this.district.targetSouls) {
                        const picks = this._rollBoonDraft(rng);
                        if (picks.length > 0) {
                            this.pendingDraft = picks;
                            ev.draftReady = true;
                        }
                    }
                }
            } else {
                s.rescueProgress = Math.max(0, s.rescueProgress - dt * 0.4);
            }
        }

        // 6b. Step Acid Pools (Spitter / Plague Queen hazard — deals damage ONLY once armTimer <= 0!)
        for (let ai = this.acidPools.length - 1; ai >= 0; ai--) {
            const pool = this.acidPools[ai];
            if ((pool.armTimer ?? 0) > 0) {
                pool.armTimer = Math.max(0, (pool.armTimer ?? 0) - dt);
                continue;
            }
            pool.life -= dt;
            if (pool.life <= 0) {
                this.acidPools.splice(ai, 1);
                continue;
            }
            if (Math.hypot(this.px - pool.x, this.pz - pool.z) <= pool.radius) {
                if (this.dashIframeTimer > 0) {
                    this._tryTriggerPerfectPhaseDodge(ev);
                } else if (this.invulnTimer <= 0) {
                    this._applyBossPlayerHit(8, ev, pool.x, pool.z);
                    if (this.finished) return ev;
                }
            }
        }
        if (this.activeMission === 'holdout' && this.holdoutProgress < 1) {
            if (Math.hypot(this.px - ZR_EXTRACT_X, this.pz - ZR_EXTRACT_Z) <= ZR_EXTRACT_RADIUS + 1.35) {
                this.holdoutProgress = Math.min(1, this.holdoutProgress + dt / 20);
                if (this.holdoutProgress >= 0.5 && !this.holdoutDraftGiven) {
                    this.holdoutDraftGiven = true;
                    const picks = this._rollBoonDraft(rng);
                    if (picks.length > 0) {
                        this.pendingDraft = picks;
                        ev.draftReady = true;
                    }
                }
            }
        } else if (this.activeMission === 'convoy' && this.convoyVan && this.convoyVan.active) {
            // 4th Endless Mission: Armored Tactical Evac Van rolls forward while player escorts within 5.8m!
            const cv = this.convoyVan;
            const dVan = Math.hypot(this.px - cv.x, this.pz - cv.z);
            cv.escorting = dVan <= 5.8;
            if (cv.escorting && cv.progress < 1) {
                const span = Math.max(1, cv.endX - cv.startX);
                cv.x = Math.min(cv.endX, cv.x + dt * 1.95);
                cv.progress = Math.max(0, Math.min(1, (cv.x - cv.startX) / span));
                if (cv.progress >= 0.5 && !cv.draftGiven) {
                    cv.draftGiven = true;
                    const picks = this._rollBoonDraft(rng);
                    if (picks.length > 0) {
                        this.pendingDraft = picks;
                        ev.draftReady = true;
                    }
                }
                if (cv.progress >= 1) {
                    ev.convoyArrived = true;
                    ev.explosions.push({ x: cv.x, z: cv.z, radius: 6.5 });
                    for (let zi = 0; zi < this.zombies.length; zi++) {
                        const z = this.zombies[zi];
                        if (z.alive && Math.hypot(z.x - cv.x, z.z - cv.z) <= 8.5) {
                            z.alive = false;
                            this.kills++;
                        }
                    }
                }
            }
        } else if (this.activeMission === 'hive_purge') {
            for (let hi = 0; hi < this.hives.length; hi++) {
                const hv = this.hives[hi];
                if (!hv.alive) continue;
                if (hv.flashTimer > 0) hv.flashTimer = Math.max(0, hv.flashTimer - dt);
                hv.spawnTimer -= dt;
                if (hv.spawnTimer <= 0 && this.getAliveZombieCount() < this.district.maxZombies) {
                    hv.spawnTimer = 7.2;
                    this._pushZombieAt(hv.x + (rng() - 0.5) * 1.8, hv.z + (rng() - 0.5) * 1.8, 'runner');
                }
            }
        }

        // 7. Interactive Street Traps, EMP Pylons, Supply Crates, Deployable Turrets/Cryo, Fuse Generators & Final Street Boss!
        this._stepStreetSystemsAndBoss(dt, rng, ev);
        if (this.finished) return ev;

        // Check district objective completion (skipped in peaceful Firing Range!)
        if (this.rangeMode) {
            if (this.boss && !this.boss.alive) {
                this._rangeBossRespawnTimer -= dt;
                if (this._rangeBossRespawnTimer <= 0) {
                    this.boss.alive = true;
                    this.boss.hp = this.boss.maxHp;
                    this.boss.phase = 1;
                    this.boss.state = 'chase';
                }
            }
        } else if (this.isObjectiveComplete()) {
            if (this.bossRushMode) {
                this.completeDistrict();
                ev.districtCleared = true;
                ev.won = true;
                return ev;
            }
            const needsBoss = this.districtIndex === 4 || (this.endlessMode && Boolean(this.endlessThreat?.hasBoss));
            if (!this.campaignMode) {
                this.completeDistrict();
                ev.districtCleared = true;
                ev.won = true;
            } else if (needsBoss && !this.boss) {
                this.spawnStreetBoss();
                ev.bossSpawned = true;
            } else if (this.boss && this.boss.alive) {
                // Must defeat Street Boss to open Extraction!
            } else if (!this.extractionOpen) {
                this.extractionOpen = true;
                ev.extractionOpened = true;
                // Offer one last boon draft if player hasn't drafted at completion
                const picks = this._rollBoonDraft(rng);
                if (picks.length > 0) {
                    this.pendingDraft = picks;
                    ev.draftReady = true;
                }
            } else if (!this.overtimeActive) {
                // Deliberate 0.85s stand-in-zone extraction prevents accidental instant extract while fighting!
                if (Math.hypot(this.px - ZR_EXTRACT_X, this.pz - ZR_EXTRACT_Z) <= ZR_EXTRACT_RADIUS) {
                    this.extractProgress = Math.min(1, this.extractProgress + dt * 1.18);
                    if (this.extractProgress >= 1) {
                        const cleanBonus = this.collateralPercent < 5 && cupMods ? Math.round(600 * cupMods.zeroCollBonusMult) : 0;
                        this._addWeeklyScore(850 + cleanBonus);
                        this.completeDistrict();
                        ev.districtCleared = true;
                        ev.won = true;
                    }
                } else {
                    this.extractProgress = Math.max(0, this.extractProgress - dt * 0.8);
                }
            }
        }

        // Feed every non-blocked damage hit into Live DPS Telemetry Meter & Weekly Score!
        let stepMultiKills = 0;
        for (let hi = 0; hi < ev.hits.length; hi++) {
            const h = ev.hits[hi];
            if (!h.blocked && h.dmg > 0) {
                this.dpsMeter.recordHit(h.dmg, { crit: h.crit, headshot: Boolean(h.headshot || h.crit), kill: h.kill });
                if (this.rangeMode && !this._rangeDummyEngaged) {
                    this._rangeDummyEngaged = true;
                    this.rangeDummyTimer = 0;
                }
                if (h.kill) {
                    stepMultiKills++;
                    this._addWeeklyScore(h.zombieKind === 'brute' ? 140 : 48);
                }
            }
        }
        // Multi-kill (3+ simultaneous kills in one volley/blast) bypasses light hitstop throttle for chunky horde-mow pop!
        if (stepMultiKills >= 3) {
            ev.hitstopSec = Math.max(ev.hitstopSec, 0.056);
        }
        // Unified Escalating Spree System (DOUBLE -> TRIPLE -> QUAD -> RAMPAGE -> MASSACRE -> GODLIKE) + Adrenaline Speed Surge!
        if (stepMultiKills > 0) {
            this._streakBurstCount += stepMultiKills;
            this._streakBurstWindow = ZR_STREAK_WINDOW_SEC;
            const nextTier: 0 | 1 | 2 | 3 | 4 | 5 | 6 =
                this._streakBurstCount >= 15
                    ? 6
                    : this._streakBurstCount >= 10
                      ? 5
                      : this._streakBurstCount >= 6
                        ? 4
                        : this._streakBurstCount >= 4
                          ? 3
                          : this._streakBurstCount >= 3
                            ? 2
                            : this._streakBurstCount >= 2
                              ? 1
                              : 0;
            if (nextTier !== 0 && nextTier > this._streakTierTriggered) {
                this._streakTierTriggered = nextTier;
                const spreeLabels: Record<1 | 2 | 3 | 4 | 5 | 6, string> = {
                    1: 'DOUBLE',
                    2: 'TRIPLE',
                    3: 'QUAD',
                    4: 'RAMPAGE',
                    5: 'MASSACRE',
                    6: 'GODLIKE',
                };
                this.adrenalineTier = (nextTier >= 4 ? 3 : nextTier >= 2 ? 2 : 1) as 1 | 2 | 3;
                this.adrenalineTimer = nextTier >= 4 ? 2.4 : nextTier >= 2 ? 1.85 : 1.3;
                ev.streakEscalated = { count: this._streakBurstCount, tier: nextTier, label: spreeLabels[nextTier] };
            }
        }

        // NEON OVERDRIVE Kill-Streak Surge: reaching 10× combo (or each subsequent 10× milestone) ignites 5.0s Overdrive!
        if (this.combo < 10) {
            this._overdriveArmedCombo = 10;
        } else if (this.combo >= this._overdriveArmedCombo && this.overdriveTimer <= 0) {
            this.overdriveTimer = 5.0;
            this.overdriveMaxDuration = 5.0;
            this._overdriveArmedCombo = Math.floor(this.combo / 10) * 10 + 10;
            ev.overdriveTriggered = true;
        }

        if (ev.hitstopSec > 0) {
            if (ev.hitstopSec >= 0.048) {
                // Heavy Shotgun Point-Blank/Overkill / Plasma GL / Barrel / Nova / Boss / Multi-Kill bypass light cooldown cleanly!
                this.hitstopTimer = Math.max(this.hitstopTimer, ev.hitstopSec);
                this.hitstopCooldown = Math.max(this.hitstopCooldown, ZR_HITSTOP_LIGHT_COOLDOWN_SEC);
            } else {
                if (this.hitstopCooldown <= 0) {
                    this.hitstopTimer = Math.max(this.hitstopTimer, ev.hitstopSec);
                    this.hitstopCooldown = ev.hitstopSec >= 0.038 ? 0.14 : ZR_HITSTOP_LIGHT_COOLDOWN_SEC;
                } else {
                    ev.hitstopSec = 0;
                }
            }
        }
        return ev;
    }

    /** Chain Lightning parity when Arc Taser / Storm-Coil / Mjolnir hits Bosses or Blood Hives (arcs to escorts or overcharges solo target!). */
    private _triggerChainFromSpecial(
        originX: number,
        originZ: number,
        baseDmg: number,
        chainCount: number,
        chainReach: number,
        originKind: 'boss' | 'hive',
        originId: number,
        ev: ZrStepEvents,
        rng: () => number,
        soulMagStacks: number
    ): void {
        let curX = originX;
        let curZ = originZ;
        let chainsLanded = 0;
        const visited = this._chainVisited;
        visited.clear();
        for (let ci = 0; ci < chainCount; ci++) {
            let bestZ: ZombieEntity | null = null;
            let bestD = chainReach;
            for (let oi = 0; oi < this.zombies.length; oi++) {
                const oz = this.zombies[oi];
                if (!oz.alive || visited.has(oz.id)) continue;
                const od = Math.hypot(oz.x - curX, oz.z - curZ);
                if (od < bestD) {
                    bestD = od;
                    bestZ = oz;
                }
            }
            if (!bestZ) break;
            chainsLanded++;
            visited.add(bestZ.id);
            ev.lightningArcs.push({ x1: curX, z1: curZ, x2: bestZ.x, z2: bestZ.z });
            const arcDmg = Math.round(baseDmg * 0.68);
            bestZ.hp -= arcDmg;
            bestZ.shieldBroken = true;
            bestZ.flashTimer = ZR_HIT_FLASH_SEC;
            bestZ.hitRecoilTimer = 0.1;
            this.combo++;
            this.comboTimer = ZR_COMBO_WINDOW_SEC;
            if (this.combo > this.maxCombo) this.maxCombo = this.combo;
            const aKill = bestZ.hp <= 0;
            const anx = bestD > 0.01 ? (bestZ.x - curX) / bestD : 1;
            const anz = bestD > 0.01 ? (bestZ.z - curZ) / bestD : 0;
            if (aKill) {
                bestZ.alive = false;
                this.kills++;
                this.soulEnergy = Math.min(99, this.soulEnergy + 1 + soulMagStacks);
                if (bestZ.kind === 'bomber') {
                    this.queueBomberDetonation(bestZ.x, bestZ.z, bestZ.id, 1);
                }
            } else {
                bestZ.vx += anx * 4.5;
                bestZ.vz += anz * 4.5;
            }
            ev.hits.push({
                zombieId: bestZ.id,
                zombieKind: bestZ.kind,
                x: bestZ.x,
                z: bestZ.z,
                dmg: arcDmg,
                kill: aKill,
                crit: false,
                blocked: false,
                knockX: anx,
                knockZ: anz,
                combo: this.combo,
            });
            curX = bestZ.x;
            curZ = bestZ.z;
        }
        // Solo Boss / Hive boomerang overcharge arc: snaps out & rebounds back onto the solo target for bonus shock!
        if (chainsLanded === 0) {
            const sideAng = this.yaw + Math.PI * 0.5;
            const apexX = originX + Math.sin(sideAng) * 2.2;
            const apexZ = originZ + Math.cos(sideAng) * 2.2;
            ev.lightningArcs.push(
                { x1: originX, z1: originZ, x2: apexX, z2: apexZ },
                { x1: apexX, z1: apexZ, x2: originX, z2: originZ }
            );
            const soloShock = Math.max(12, Math.round(baseDmg * 0.45));
            if (originKind === 'boss' && this.boss && this.boss.alive) {
                this._damageBoss(soloShock, false, ev, rng, true);
            } else if (originKind === 'hive') {
                const hv = this.hives.find((h) => h.alive && h.id === originId);
                if (hv) this._damageHive(hv, soloShock, ev, rng, true);
            }
        }
    }

    /** Void Chakram Ricochet / Solo Boomerang Return parity when slicing Bosses or Blood Hives! */
    private _applySpecialRicochet(
        b: ZrBullet,
        originX: number,
        originZ: number,
        originKind: 'boss' | 'hive',
        originHitId: number,
        defaultSpeed: number,
        ev: ZrStepEvents
    ): boolean {
        let nextZ: ZombieEntity | null = null;
        let bestD = 10.5;
        for (let oi = 0; oi < this.zombies.length; oi++) {
            const oz = this.zombies[oi];
            if (!oz.alive || b.hitIds.includes(oz.id)) continue;
            const od = Math.hypot(oz.x - originX, oz.z - originZ);
            if (od < bestD) {
                bestD = od;
                nextZ = oz;
            }
        }
        const spd = Math.hypot(b.vx, b.vz) || defaultSpeed;
        if (nextZ) {
            b.bouncesLeft = (b.bouncesLeft ?? 1) - 1;
            const rdx = nextZ.x - originX;
            const rdz = nextZ.z - originZ;
            const rLen = Math.hypot(rdx, rdz) || 1;
            b.vx = (rdx / rLen) * spd;
            b.vz = (rdz / rLen) * spd;
            b.prevX = originX;
            b.prevZ = originZ;
            b.x = originX + (rdx / rLen) * 0.65;
            b.z = originZ + (rdz / rLen) * 0.65;
            b.life = Math.max(b.life, 0.55);
            ev.lightningArcs.push({ x1: originX, z1: originZ, x2: nextZ.x, z2: nextZ.z });
            return true;
        }
        if (!b.boomerangReturned) {
            b.boomerangReturned = true;
            b.bouncesLeft = Math.max(0, (b.bouncesLeft ?? 1) - 1);
            b.returnDelay = 0.15;
            b.returnTargetKind = originKind;
            b.returnTargetId = originHitId;
            // Curve outward past target then boomerang right back for a second hit!
            const inAng = Math.atan2(b.vx, b.vz) + 0.85;
            b.vx = Math.sin(inAng) * spd * 0.72;
            b.vz = Math.cos(inAng) * spd * 0.72;
            b.prevX = originX;
            b.prevZ = originZ;
            b.x = originX + Math.sin(inAng) * 0.9;
            b.z = originZ + Math.cos(inAng) * 0.9;
            b.life = Math.max(b.life, 0.75);
            ev.lightningArcs.push({ x1: originX, z1: originZ, x2: b.x + Math.sin(inAng) * 1.4, z2: b.z + Math.cos(inAng) * 1.4 });
            return true;
        }
        return false;
    }

    private _detonateFuelBarrel(br: ZrFuelBarrel, ev: ZrStepEvents, rng: () => number, chainDepth = 0): void {
        if (!br.alive) return;
        br.alive = false;
        br.ignited = false;
        const radius = 4.6;
        ev.explosions.push({ x: br.x, z: br.z, radius, kind: 'fire', chainDepth });
        if (this.fireSlicks.length >= 6) this.fireSlicks.shift();
        this.fireSlicks.push({
            id: this._nextId++,
            x: br.x,
            z: br.z,
            radius: 3.5,
            life: 3.8,
            maxLife: 3.8,
            tickAccum: 0,
        });
        ev.hitstopSec = Math.max(ev.hitstopSec, Math.min(0.095, 0.062 + chainDepth * 0.012));
        for (let i = 0; i < this.zombies.length; i++) {
            const z = this.zombies[i];
            if (!z.alive) continue;
            const d = Math.hypot(z.x - br.x, z.z - br.z);
            if (d <= radius) {
                let dmg = 108;
                if ((z.slowTimer ?? 0) > 0 || this.frostWaveTimer > 0) {
                    dmg += this._triggerThermalShatter(z, dmg, ev, rng);
                }
                z.burnTimer = Math.max(z.burnTimer ?? 0, 3.2);
                z.hp -= dmg;
                z.shieldBroken = true;
                z.flashTimer = ZR_HIT_FLASH_SEC * 1.5;
                z.hitRecoilTimer = 0.18;
                const nx = d > 0.01 ? (z.x - br.x) / d : 1;
                const nz = d > 0.01 ? (z.z - br.z) / d : 0;
                const kill = z.hp <= 0;
                this.combo++;
                this.comboTimer = ZR_COMBO_WINDOW_SEC;
                if (this.combo > this.maxCombo) this.maxCombo = this.combo;
                if (kill) {
                    z.alive = false;
                    this.kills++;
                    this.soulEnergy = Math.min(99, this.soulEnergy + 2);
                    if (z.kind === 'bomber') {
                        this.queueBomberDetonation(z.x, z.z, z.id, chainDepth + 1);
                    }
                } else {
                    z.vx += nx * 13;
                    z.vz += nz * 13;
                }
                ev.hits.push({
                    zombieId: z.id,
                    zombieKind: z.kind,
                    x: z.x,
                    z: z.z,
                    dmg,
                    kill,
                    crit: true,
                    blocked: false,
                    knockX: nx,
                    knockZ: nz,
                    combo: this.combo,
                    knockbackPower: 15.5,
                    overkill: kill,
                });
            }
        }
        // Staggered Domino Chain (0.13s delay): ignite nearby Fuel Barrels within 5.6m!
        this._queueNearbyBarrels(br.x, br.z, 5.6, chainDepth + 1);
        // Massive trap bonus damage + Stun against Juggernaut Boss & Blood Hives!
        if (this.boss && this.boss.alive && Math.hypot(this.boss.x - br.x, this.boss.z - br.z) <= radius + 1.4) {
            this._damageBoss(180, true, ev, rng);
        }
        for (let hi = 0; hi < this.hives.length; hi++) {
            const hv = this.hives[hi];
            if (hv.alive && Math.hypot(hv.x - br.x, hv.z - br.z) <= radius + 1.5) {
                this._damageHive(hv, 130, ev, rng);
            }
        }
    }

    private _triggerEmpPylon(emp: ZrEmpPylon, ev: ZrStepEvents, rng: () => number): void {
        emp.cooldown = 18.0;
        emp.chargeProgress = 0;
        ev.empTriggered = { x: emp.x, z: emp.z };
        ev.hitstopSec = Math.max(ev.hitstopSec, ZR_HITSTOP_LIGHT_SEC);
        const radius = 6.9;
        for (let i = 0; i < this.zombies.length; i++) {
            const z = this.zombies[i];
            if (!z.alive) continue;
            const d = Math.hypot(z.x - emp.x, z.z - emp.z);
            if (d <= radius) {
                ev.lightningArcs.push({ x1: emp.x, z1: emp.z, x2: z.x, z2: z.z });
                let empDmg = 46;
                if ((z.slowTimer ?? 0) > 0 || this.frostWaveTimer > 0 || (z.burnTimer ?? 0) > 0) {
                    empDmg += this._triggerSuperconduct(z, empDmg, ev);
                }
                z.hp -= empDmg;
                z.shieldBroken = true;
                z.flashTimer = ZR_HIT_FLASH_SEC * 1.5;
                z.hitRecoilTimer = 0.85; // Stuns horde cleanly!
                const kill = z.hp <= 0;
                if (kill) {
                    z.alive = false;
                    this.kills++;
                    this.soulEnergy = Math.min(99, this.soulEnergy + 1);
                    if (z.kind === 'bomber') {
                        this.queueBomberDetonation(z.x, z.z, z.id, 1);
                    }
                }
                ev.hits.push({
                    zombieId: z.id,
                    zombieKind: z.kind,
                    x: z.x,
                    z: z.z,
                    dmg: empDmg,
                    kill,
                    crit: true,
                    blocked: false,
                    knockX: 0,
                    knockZ: 0,
                    combo: this.combo,
                });
            }
        }
        if (this.boss && this.boss.alive && Math.hypot(this.boss.x - emp.x, this.boss.z - emp.z) <= radius + 1.2) {
            ev.lightningArcs.push({ x1: emp.x, z1: emp.z, x2: this.boss.x, z2: this.boss.z });
            this._damageBoss(140, true, ev, rng);
        }
    }

    private _damageBoss(dmg: number, causeStun: boolean, ev: ZrStepEvents, rng: () => number, isCrit = false): void {
        const b = this.boss;
        if (!b || !b.alive) return;
        const mult = (b.state === 'stunned' ? 1.55 : 1.0) * this.relicMods.bossDmgMult;
        const finalDmg = Math.round(dmg * mult);
        b.hp = Math.max(0, b.hp - finalDmg);
        b.flashTimer = ZR_HIT_FLASH_SEC * 1.4;
        this.combo++;
        this.comboTimer = ZR_COMBO_WINDOW_SEC;
        if (this.combo > this.maxCombo) this.maxCombo = this.combo;
        if (causeStun && b.hp > 0) {
            b.state = 'stunned';
            b.stateTimer = 2.8;
            b.stateMaxTimer = 2.8;
            b.vx = 0;
            b.vz = 0;
            b.blinkTelegraphActive = false;
            b.blinkTelegraphTimer = 0;
            b.spitTelegraphActive = false;
            b.spitTelegraphTimer = 0;
            b.spitTargets = undefined;
            ev.bossStunned = true;
        }
        ev.hits.push({
            zombieId: 999999,
            zombieKind: 'brute',
            x: b.x,
            z: b.z,
            dmg: finalDmg,
            kill: b.hp <= 0,
            crit: isCrit || causeStun || b.state === 'stunned',
            blocked: false,
            knockX: 0,
            knockZ: 0,
            combo: this.combo,
        });
        // Phase 2 Enrage at 50% HP (skipped in peaceful Firing Range Boss Dummy!)
        if (!this.rangeMode && b.phase === 1 && b.hp > 0 && b.hp <= b.maxHp * 0.5) {
            b.phase = 2;
            ev.bossPhase2 = true;
            ev.explosions.push({ x: b.x, z: b.z, radius: 4.4 });
            this._spawnZombie(rng, 'runner');
            this._spawnZombie(rng, 'runner');
            this._spawnZombie(rng, 'spitter');
            this._spawnZombie(rng, 'howler');
            this.barrels.push(
                { id: this._nextId++, x: -4.2, z: 0.6, alive: true },
                { id: this._nextId++, x: 4.2, z: -1.8, alive: true }
            );
        }
        if (b.hp <= 0) {
            b.alive = false;
            ev.bossDefeated = true;
            ev.explosions.push({ x: b.x, z: b.z, radius: 5.5 });
            ev.hitstopSec = Math.max(ev.hitstopSec, ZR_HITSTOP_HEAVY_SEC * 1.3);
            this.bonusCredits += 140;
            this.soulEnergy = Math.min(99, this.soulEnergy + 20);
            this._maybeDropLoot(b.x - 0.8, b.z, 'boss', rng);
            this._maybeDropLoot(b.x + 0.8, b.z, 'boss', rng);
            this._addWeeklyScore(1200);
            if (this.rangeMode) {
                this._rangeBossRespawnTimer = 1.4;
                if (this._rangeDummyEngaged) {
                    this.dpsMeter.recordDummyClear(this.rangeDummyTimer);
                    this.rangeDummyTimer = 0;
                    this._rangeDummyEngaged = false;
                }
            }
        }
    }

    private _stepStreetSystemsAndBoss(dt: number, rng: () => number, ev: ZrStepEvents): void {
        // 0. Orbital Companion 「幽灵伴飞翼机 / SOUL WINGMAN」: orbits hero & zaps nearest threat with 0% car collateral!
        if (this.wingman.active) {
            this.wingman.life -= dt;
            if (this.wingman.life <= 0) {
                this.wingman.active = false;
            } else {
                this.wingman.angle += dt * 2.4;
                this.wingman.x = this.px + Math.cos(this.wingman.angle) * 2.35;
                this.wingman.z = this.pz + Math.sin(this.wingman.angle) * 2.35;
                this.wingman.fireTimer -= dt;
                if (this.wingman.fireTimer <= 0) {
                    let bestD = 11.5;
                    let targetZ: ZombieEntity | null = null;
                    for (let zi = 0; zi < this.zombies.length; zi++) {
                        const z = this.zombies[zi];
                        if (!z.alive) continue;
                        const d = Math.hypot(z.x - this.wingman.x, z.z - this.wingman.z);
                        if (d < bestD) {
                            bestD = d;
                            targetZ = z;
                        }
                    }
                    if (targetZ) {
                        this.wingman.fireTimer = 0.55 / (this.getOperatorSpec().gadgetRateMult * this.relicMods.gadgetRateMult);
                        ev.lightningArcs.push({ x1: this.wingman.x, z1: this.wingman.z, x2: targetZ.x, z2: targetZ.z });
                        const dmg = 30;
                        targetZ.hp -= dmg;
                        targetZ.flashTimer = ZR_HIT_FLASH_SEC;
                        const kill = targetZ.hp <= 0;
                        if (kill) {
                            targetZ.alive = false;
                            this.kills++;
                            this.soulEnergy = Math.min(99, this.soulEnergy + 1);
                        }
                        ev.hits.push({
                            zombieId: targetZ.id,
                            zombieKind: targetZ.kind,
                            x: targetZ.x,
                            z: targetZ.z,
                            dmg,
                            kill,
                            crit: true,
                            blocked: false,
                            knockX: 0,
                            knockZ: 0,
                            combo: this.combo,
                        });
                    } else if (this.boss && this.boss.alive && Math.hypot(this.boss.x - this.wingman.x, this.boss.z - this.wingman.z) <= 13.0) {
                        this.wingman.fireTimer = 0.55 / (this.getOperatorSpec().gadgetRateMult * this.relicMods.gadgetRateMult);
                        ev.lightningArcs.push({ x1: this.wingman.x, z1: this.wingman.z, x2: this.boss.x, z2: this.boss.z });
                        this._damageBoss(30, false, ev, rng);
                    }
                }
            }
        }

        // 1. Deployable Street Gadgets: [Q] Auto-Sentry Turret (0% Car Collateral!) & [R] Cryo-Heal Beacon!
        for (let i = this.gadgets.length - 1; i >= 0; i--) {
            const gd = this.gadgets[i];
            gd.life -= dt;
            if (gd.life <= 0) {
                this.gadgets.splice(i, 1);
                continue;
            }
            if (gd.kind === 'cryo') {
                // Heals player gently inside icy aura!
                if (Math.hypot(this.px - gd.x, this.pz - gd.z) <= gd.radius) {
                    this.hp = Math.min(this.maxHp, this.hp + dt * 4.5);
                }
            } else {
                // Auto-Sentry locks & zaps closest zombie or Boss with ZERO car collateral!
                gd.fireTimer -= dt;
                if (gd.fireTimer <= 0) {
                    let bestD = gd.radius;
                    let targetZ: ZombieEntity | null = null;
                    for (let zi = 0; zi < this.zombies.length; zi++) {
                        const z = this.zombies[zi];
                        if (!z.alive) continue;
                        const d = Math.hypot(z.x - gd.x, z.z - gd.z);
                        if (d < bestD) {
                            bestD = d;
                            targetZ = z;
                        }
                    }
                    if (targetZ) {
                        gd.fireTimer = 0.36 / (this.getOperatorSpec().gadgetRateMult * this.relicMods.gadgetRateMult);
                        gd.yaw = Math.atan2(targetZ.x - gd.x, targetZ.z - gd.z);
                        ev.lightningArcs.push({ x1: gd.x, z1: gd.z, x2: targetZ.x, z2: targetZ.z });
                        const dmg = 24;
                        targetZ.hp -= dmg;
                        targetZ.flashTimer = ZR_HIT_FLASH_SEC;
                        const kill = targetZ.hp <= 0;
                        if (kill) {
                            targetZ.alive = false;
                            this.kills++;
                            this.soulEnergy = Math.min(99, this.soulEnergy + 1);
                        }
                        ev.hits.push({
                            zombieId: targetZ.id,
                            zombieKind: targetZ.kind,
                            x: targetZ.x,
                            z: targetZ.z,
                            dmg,
                            kill,
                            crit: false,
                            blocked: false,
                            knockX: 0,
                            knockZ: 0,
                            combo: this.combo,
                        });
                    } else if (this.boss && this.boss.alive && Math.hypot(this.boss.x - gd.x, this.boss.z - gd.z) <= gd.radius + 2.0) {
                        gd.fireTimer = 0.36 / (this.getOperatorSpec().gadgetRateMult * this.relicMods.gadgetRateMult);
                        gd.yaw = Math.atan2(this.boss.x - gd.x, this.boss.z - gd.z);
                        ev.lightningArcs.push({ x1: gd.x, z1: gd.z, x2: this.boss.x, z2: this.boss.z });
                        this._damageBoss(24, false, ev, rng);
                    }
                }
            }
        }

        // 2. High-Voltage Streetlight EMP Pylons (Proximity Auto-Trigger!)
        for (let i = 0; i < this.empPylons.length; i++) {
            const emp = this.empPylons[i];
            if (emp.cooldown > 0) {
                emp.cooldown = Math.max(0, emp.cooldown - dt);
                emp.chargeProgress = 0;
                continue;
            }
            if (Math.hypot(this.px - emp.x, this.pz - emp.z) <= 2.45) {
                emp.chargeProgress = Math.min(1, emp.chargeProgress + dt * 2.1);
                if (emp.chargeProgress >= 1) {
                    this._triggerEmpPylon(emp, ev, rng);
                }
            } else {
                emp.chargeProgress = Math.max(0, emp.chargeProgress - dt * 1.4);
            }
        }

        // 3. Parachute Air-Drop Supply Crate (Smarter DDA: scales spawn interval by ddaFactor so struggling players get rescue drops faster!)
        if (!this.supplyCrate.active) {
            this._crateSpawnTimer -= dt / Math.max(0.75, this.ddaFactor);
            if (this._crateSpawnTimer <= 0) {
                this._crateSpawnTimer = Math.max(13.5, 21.0 * this.ddaFactor);
                this.supplyCrate.active = true;
                this.supplyCrate.x = (rng() - 0.5) * 20;
                this.supplyCrate.z = (rng() - 0.5) * 9.5;
                this._pushOutProps(this.supplyCrate, 1.35);
                this.supplyCrate.x = Math.max(-ZR_WORLD_HALF_X + 2.4, Math.min(ZR_WORLD_HALF_X - 2.4, this.supplyCrate.x));
                this.supplyCrate.z = Math.max(-8.0, Math.min(8.0, this.supplyCrate.z));
                this.supplyCrate.captureProgress = 0;
                this.supplyCrate.life = 18.0;
            }
        } else {
            this.supplyCrate.life -= dt;
            if (this.supplyCrate.life <= 0) {
                this.supplyCrate.active = false;
            } else if (Math.hypot(this.px - this.supplyCrate.x, this.pz - this.supplyCrate.z) <= 2.2) {
                this.supplyCrate.captureProgress = Math.min(1, this.supplyCrate.captureProgress + dt * 1.6);
                if (this.supplyCrate.captureProgress >= 1) {
                    this.supplyCrate.active = false;
                    this.hp = Math.min(this.maxHp, this.hp + 24);
                    this.soulEnergy = Math.min(99, this.soulEnergy + 12);
                    this.overdriveTimer = Math.max(this.overdriveTimer, 6.5);
                    this.overdriveMaxDuration = Math.max(this.overdriveMaxDuration, 6.5);
                    this._maybeDropLoot(this.supplyCrate.x - 0.6, this.supplyCrate.z, 'crate', rng);
                    this._maybeDropLoot(this.supplyCrate.x + 0.6, this.supplyCrate.z, 'crate', rng);
                    ev.crateClaimed = { x: this.supplyCrate.x, z: this.supplyCrate.z };
                }
            } else {
                this.supplyCrate.captureProgress = Math.max(0, this.supplyCrate.captureProgress - dt * 0.6);
            }
        }

        // 4. Street Fuse Generators (Hold 2.2s to Hack Grid -> Recharge EMPs + Soul + Collateral Reduction!)
        for (let i = 0; i < this.generators.length; i++) {
            const gen = this.generators[i];
            if (gen.hacked) continue;
            if (Math.hypot(this.px - gen.x, this.pz - gen.z) <= 2.65) {
                gen.progress = Math.min(1, gen.progress + dt / 2.2);
                if (gen.progress >= 1) {
                    gen.hacked = true;
                    for (let e = 0; e < this.empPylons.length; e++) this.empPylons[e].cooldown = 0;
                    this.soulEnergy = Math.min(99, this.soulEnergy + 18);
                    this.collateralPercent = Math.max(0, this.collateralPercent - 12);
                    this.bonusCredits += 40;
                    ev.generatorHacked = { x: gen.x, z: gen.z };
                }
            } else {
                gen.progress = Math.max(0, gen.progress - dt * 0.25);
            }
        }

        // 5. District 5 Final Street Boss — ABOMINATION JUGGERNAUT AI (Peaceful Boss Dummy in Firing Range!)
        const boss = this.boss;
        if (!boss || !boss.alive) return;
        if (boss.flashTimer > 0) boss.flashTimer = Math.max(0, boss.flashTimer - dt);
        if (this.rangeMode) {
            boss.yaw = Math.atan2(this.px - boss.x, this.pz - boss.z);
            return;
        }
        const dx = this.px - boss.x;
        const dz = this.pz - boss.z;
        const dist = Math.hypot(dx, dz) || 1;

        if (boss.state === 'stunned') {
            boss.stateTimer -= dt;
            if (boss.stateTimer <= 0) {
                boss.state = 'chase';
                boss.attackCooldown = 1.6;
            }
            return;
        }

        if (boss.state === 'charge_telegraph') {
            boss.stateTimer -= dt;
            if (boss.stateTimer <= 0) {
                boss.state = 'charging';
                boss.stateTimer = 0.72;
                boss.stateMaxTimer = 0.72;
            }
            return;
        }

        if (boss.state === 'charging') {
            const spd =
                boss.variant === 'driller'
                    ? boss.phase === 2
                        ? 23.5
                        : 20.5
                    : boss.phase === 2
                      ? 20.5
                      : 17.5;
            boss.x = Math.max(-ZR_WORLD_HALF_X + 2.2, Math.min(ZR_WORLD_HALF_X - 2.2, boss.x + boss.chargeDirX * spd * dt));
            boss.z = Math.max(-8.4, Math.min(8.4, boss.z + boss.chargeDirZ * spd * dt));
            // Baiting Boss into a Fuel Barrel or charged EMP Pylon triggers massive Trap Stun!
            for (let fi = 0; fi < this.barrels.length; fi++) {
                const br = this.barrels[fi];
                if (br.alive && Math.hypot(boss.x - br.x, boss.z - br.z) <= 2.2) {
                    this._detonateFuelBarrel(br, ev, rng);
                    return;
                }
            }
            for (let ei = 0; ei < this.empPylons.length; ei++) {
                const emp = this.empPylons[ei];
                if (emp.cooldown <= 0 && Math.hypot(boss.x - emp.x, boss.z - emp.z) <= 2.3) {
                    this._triggerEmpPylon(emp, ev, rng);
                    return;
                }
            }
            const chargeDist = Math.hypot(this.px - boss.x, this.pz - boss.z);
            if (chargeDist <= 2.15 && this.dashIframeTimer > 0) {
                this._tryTriggerPerfectPhaseDodge(ev);
            } else if (chargeDist <= 1.85 && this.invulnTimer <= 0) {
                this._applyBossPlayerHit(boss.variant === 'driller' ? 24 : 22, ev, boss.x, boss.z);
            }
            boss.stateTimer -= dt;
            if (boss.stateTimer <= 0) {
                if (boss.variant === 'driller') {
                    // DRILL-REAPER emerges from tunnel-bore surge with an earth-shattering tremor burst!
                    ev.bossSlam = { x: boss.x, z: boss.z };
                    ev.explosions.push({ x: boss.x, z: boss.z, radius: 4.2 });
                    if (Math.hypot(this.px - boss.x, this.pz - boss.z) <= 4.0) {
                        if (this.dashIframeTimer > 0) {
                            this._tryTriggerPerfectPhaseDodge(ev);
                        } else if (this.invulnTimer <= 0) {
                            this._applyBossPlayerHit(20, ev, boss.x, boss.z);
                        }
                    }
                    if (boss.phase === 2 && this.getAliveZombieCount() < this.district.maxZombies) {
                        this._spawnZombie(rng, 'shield');
                    }
                }
                if (boss.phase === 2 && (boss.chargeComboLeft ?? 0) > 0) {
                    // Phase-2 Signature Double-Charge Rush Combo: immediately snaps toward hero for 2nd dash!
                    boss.chargeComboLeft = 0;
                    const ndx = this.px - boss.x;
                    const ndz = this.pz - boss.z;
                    const nd = Math.hypot(ndx, ndz) || 1;
                    boss.chargeDirX = ndx / nd;
                    boss.chargeDirZ = ndz / nd;
                    boss.yaw = Math.atan2(boss.chargeDirX, boss.chargeDirZ);
                    boss.state = 'charge_telegraph';
                    boss.stateTimer = 0.48;
                    boss.stateMaxTimer = 0.48;
                } else {
                    boss.state = 'chase';
                    boss.attackCooldown = boss.phase === 2 ? 2.1 : 2.8;
                }
            }
            return;
        }

        if (boss.state === 'slam_telegraph') {
            boss.stateTimer -= dt;
            if (boss.stateTimer <= 0) {
                ev.bossSlam = { x: boss.x, z: boss.z };
                if (boss.variant === 'plague_queen' && this.acidPools.length < 12) {
                    this.acidPools.push({
                        id: this._nextId++,
                        x: boss.x,
                        z: boss.z,
                        radius: 2.6,
                        life: 7.0,
                        maxLife: 7.0,
                        armTimer: ZR_ACID_ARM_SEC,
                        armMaxTimer: ZR_ACID_ARM_SEC,
                    });
                }
                if (Math.hypot(this.px - boss.x, this.pz - boss.z) <= 4.6) {
                    if (this.dashIframeTimer > 0) {
                        this._tryTriggerPerfectPhaseDodge(ev);
                    } else if (this.invulnTimer <= 0) {
                        this._applyBossPlayerHit(24, ev, boss.x, boss.z);
                    }
                }
                boss.state = 'chase';
                boss.attackCooldown = boss.phase === 2 ? 2.0 : 2.6;
            }
            return;
        }

        // Default 'chase' state
        boss.yaw = Math.atan2(dx, dz);
        const chaseSpd =
            (boss.variant === 'voltaic_warden'
                ? boss.phase === 2
                    ? 4.7
                    : 3.7
                : boss.phase === 2
                  ? 4.4
                  : 3.4) * (boss.spitTelegraphActive ? 0.22 : 1.0);
        boss.x += (dx / dist) * chaseSpd * dt;
        boss.z += (dz / dist) * chaseSpd * dt;
        this._pushOutProps(boss, 1.35);
        boss.attackCooldown -= dt;
        // Fair 0.45s ground arrival sigil + zip warning before Voltaic Warden Tesla Flank Blink!
        if (
            boss.variant === 'voltaic_warden' &&
            !boss.blinkTelegraphActive &&
            boss.attackCooldown > 0 &&
            boss.attackCooldown <= ZR_BLINK_TELEGRAPH_SEC &&
            dist > 4.8
        ) {
            const ang = Math.atan2(dz, dx) + (rng() > 0.5 ? 1.15 : -1.15);
            const probe = {
                x: Math.max(-ZR_WORLD_HALF_X + 3.0, Math.min(ZR_WORLD_HALF_X - 3.0, this.px + Math.cos(ang) * 4.8)),
                z: Math.max(-7.8, Math.min(7.8, this.pz + Math.sin(ang) * 4.8)),
            };
            this._pushOutProps(probe, 1.35);
            boss.blinkTelegraphActive = true;
            boss.blinkTargetX = probe.x;
            boss.blinkTargetZ = probe.z;
            boss.blinkTelegraphTimer = boss.attackCooldown;
            ev.blinkWarnings.push({ x: probe.x, z: probe.z, srcX: boss.x, srcZ: boss.z, kind: 'voltaic' });
        } else if (boss.blinkTelegraphActive) {
            boss.blinkTelegraphTimer = Math.max(0, boss.attackCooldown);
        }
        // Fair 0.55s Acid Spit windup + ground reticle telegraph before Plague Queen Bio-Toxic Barrage!
        if (
            boss.variant === 'plague_queen' &&
            !boss.spitTelegraphActive &&
            boss.attackCooldown > 0 &&
            boss.attackCooldown <= ZR_BOSS_SPIT_WINDUP_SEC &&
            dist > 4.8
        ) {
            const offsets: Array<[number, number]> = [
                [0, 0],
                [-2.6, 1.8],
                [2.6, -1.8],
            ];
            boss.spitTargets = offsets.map(([ox, oz]) => ({
                x: Math.max(-ZR_WORLD_HALF_X + 2.5, Math.min(ZR_WORLD_HALF_X - 2.5, this.px + ox)),
                z: Math.max(-8.2, Math.min(8.2, this.pz + oz)),
            }));
            boss.spitTelegraphActive = true;
            boss.spitTelegraphMax = ZR_BOSS_SPIT_WINDUP_SEC;
            boss.spitTelegraphTimer = boss.attackCooldown;
        } else if (boss.spitTelegraphActive) {
            boss.spitTelegraphTimer = Math.max(0, boss.attackCooldown);
        }
        if (boss.attackCooldown <= 0) {
            if (dist <= 4.8 && !boss.blinkTelegraphActive && !boss.spitTelegraphActive) {
                const slamDur = boss.variant === 'voltaic_warden' ? 0.82 : 0.95;
                boss.state = 'slam_telegraph';
                boss.stateTimer = slamDur;
                boss.stateMaxTimer = slamDur;
            } else if (boss.variant === 'plague_queen') {
                // Plague Queen signature: 3-Pool Bio-Toxic Acid Barrage bracketing the hero (each arms over 0.55s!)
                const targets =
                    boss.spitTargets && boss.spitTargets.length >= 3
                        ? boss.spitTargets
                        : [
                              {
                                  x: Math.max(-ZR_WORLD_HALF_X + 2.5, Math.min(ZR_WORLD_HALF_X - 2.5, this.px)),
                                  z: Math.max(-8.2, Math.min(8.2, this.pz)),
                              },
                              {
                                  x: Math.max(-ZR_WORLD_HALF_X + 2.5, Math.min(ZR_WORLD_HALF_X - 2.5, this.px - 2.6)),
                                  z: Math.max(-8.2, Math.min(8.2, this.pz + 1.8)),
                              },
                              {
                                  x: Math.max(-ZR_WORLD_HALF_X + 2.5, Math.min(ZR_WORLD_HALF_X - 2.5, this.px + 2.6)),
                                  z: Math.max(-8.2, Math.min(8.2, this.pz - 1.8)),
                              },
                          ];
                for (let oi = 0; oi < targets.length; oi++) {
                    if (this.acidPools.length >= 12) this.acidPools.shift();
                    this.acidPools.push({
                        id: this._nextId++,
                        x: targets[oi].x,
                        z: targets[oi].z,
                        radius: 2.35,
                        life: 6.5,
                        maxLife: 6.5,
                        armTimer: ZR_ACID_ARM_SEC,
                        armMaxTimer: ZR_ACID_ARM_SEC,
                    });
                }
                boss.spitTelegraphActive = false;
                boss.spitTelegraphTimer = 0;
                boss.spitTargets = undefined;
                if (boss.phase === 2 && this.getAliveZombieCount() < this.district.maxZombies) {
                    this._spawnZombie(rng, 'spitter');
                }
                boss.attackCooldown = boss.phase === 2 ? 2.5 : 3.3;
            } else if (boss.variant === 'voltaic_warden') {
                // Voltaic Warden signature: Tesla Flank Blink teleport + 3 jagged EMP Lightning Arcs!
                const oldX = boss.x;
                const oldZ = boss.z;
                const ang = Math.atan2(dz, dx) + (rng() > 0.5 ? 1.15 : -1.15);
                if (boss.blinkTelegraphActive && boss.blinkTargetX !== undefined && boss.blinkTargetZ !== undefined) {
                    boss.x = boss.blinkTargetX;
                    boss.z = boss.blinkTargetZ;
                } else {
                    boss.x = Math.max(-ZR_WORLD_HALF_X + 3.0, Math.min(ZR_WORLD_HALF_X - 3.0, this.px + Math.cos(ang) * 4.8));
                    boss.z = Math.max(-7.8, Math.min(7.8, this.pz + Math.sin(ang) * 4.8));
                    this._pushOutProps(boss, 1.35);
                }
                boss.blinkTelegraphActive = false;
                boss.blinkTelegraphTimer = 0;
                ev.lightningArcs.push(
                    { x1: oldX, z1: oldZ, x2: boss.x, z2: boss.z },
                    { x1: boss.x, z1: boss.z, x2: this.px, z2: this.pz },
                    { x1: boss.x, z1: boss.z, x2: boss.x + Math.cos(ang + 1.4) * 3.8, z2: boss.z + Math.sin(ang + 1.4) * 3.8 }
                );
                ev.bossSlam = { x: boss.x, z: boss.z };
                if (boss.phase === 2 && this.getAliveZombieCount() < this.district.maxZombies) {
                    this._spawnZombie(rng, 'shield');
                }
                boss.attackCooldown = boss.phase === 2 ? 2.4 : 3.2;
            } else {
                boss.state = 'charge_telegraph';
                boss.stateTimer = 1.0;
                boss.stateMaxTimer = 1.0;
                boss.chargeComboLeft = boss.phase === 2 ? 1 : 0;
                boss.chargeDirX = dx / dist;
                boss.chargeDirZ = dz / dist;
                boss.yaw = Math.atan2(boss.chargeDirX, boss.chargeDirZ);
            }
        }
        if (dist <= 1.95 && this.dashIframeTimer > 0) {
            this._tryTriggerPerfectPhaseDodge(ev);
        } else if (dist <= 1.75 && this.invulnTimer <= 0) {
            this._applyBossPlayerHit(18, ev, boss.x, boss.z);
        }
    }

    private _tryTriggerPerfectPhaseDodge(ev: ZrStepEvents): void {
        if (this.dashIframeTimer <= 0 || this._phaseDodgeRewardedThisDash || this.rangeMode) return;
        this._phaseDodgeRewardedThisDash = true;
        this.soulEnergy = Math.min(99, this.soulEnergy + 4);
        this._postDashCritTimer = Math.max(this._postDashCritTimer, ZR_PERFECT_DODGE_CRIT_SEC);
        if (this.reloading || this.magAmmo < this.magMax) {
            this._completePerfectReload(ev);
        }
        ev.perfectPhaseDodge = { x: this.px, z: this.pz };
        ev.hitstopSec = Math.max(ev.hitstopSec, 0.028);
    }

    /** Cross-Element Reaction #1: Fire / Dash Phase-Cut hitting a Chilled zombie unleashes Thermal Shatter (+45% dmg + 3.2m frost-fire shockwave!). */
    private _triggerThermalShatter(z: ZombieEntity, baseDmg: number, ev: ZrStepEvents, rng: () => number): number {
        if ((z.elementalCd ?? 0) > 0) return 0;
        const bonusDmg = Math.max(12, Math.round(baseDmg * 0.45));
        z.elementalCd = 0.4;
        z.slowTimer = 0;
        ev.elementalReactions.push({ kind: 'thermal_shatter', x: z.x, z: z.z, label: '冰火碎裂!', dmg: bonusDmg });
        ev.explosions.push({ x: z.x, z: z.z, radius: 3.2, kind: 'cryo' });
        ev.hitstopSec = Math.max(ev.hitstopSec, 0.032);
        const splashDmg = Math.max(14, Math.round(bonusDmg * 0.85));
        for (let oi = 0; oi < this.zombies.length; oi++) {
            const oz = this.zombies[oi];
            if (!oz.alive || oz.id === z.id) continue;
            const ddx = oz.x - z.x;
            const ddz = oz.z - z.z;
            const od = Math.hypot(ddx, ddz);
            if (od <= 3.2) {
                oz.hp -= splashDmg;
                oz.shieldBroken = true;
                oz.burnTimer = Math.max(oz.burnTimer ?? 0, 1.8);
                oz.flashTimer = ZR_HIT_FLASH_SEC * 1.4;
                oz.hitRecoilTimer = Math.max(oz.hitRecoilTimer, 0.22);
                const onx = od > 0.01 ? ddx / od : 1;
                const onz = od > 0.01 ? ddz / od : 0;
                const okill = oz.hp <= 0;
                if (okill) {
                    oz.alive = false;
                    this.kills++;
                    this.soulEnergy = Math.min(99, this.soulEnergy + 1);
                    if (oz.kind === 'bomber') this.queueBomberDetonation(oz.x, oz.z, oz.id, 1);
                } else {
                    oz.vx += onx * 11.5;
                    oz.vz += onz * 11.5;
                }
                ev.hits.push({
                    zombieId: oz.id,
                    zombieKind: oz.kind,
                    x: oz.x,
                    z: oz.z,
                    dmg: splashDmg,
                    kill: okill,
                    crit: true,
                    blocked: false,
                    knockX: onx,
                    knockZ: onz,
                    combo: this.combo,
                });
            }
        }
        if (this.boss && this.boss.alive && Math.hypot(this.boss.x - z.x, this.boss.z - z.z) <= 3.8) {
            this._damageBoss(bonusDmg, false, ev, rng, true);
        }
        return bonusDmg;
    }

    /** Cross-Element Reaction #2: Arc / EMP hitting a Chilled or Burning zombie triggers Superconduct (+35% dmg + instant shield shatter + cyan arc burst!). */
    private _triggerSuperconduct(z: ZombieEntity, baseDmg: number, ev: ZrStepEvents): number {
        if ((z.elementalCd ?? 0) > 0) return 0;
        const bonusDmg = Math.max(10, Math.round(baseDmg * 0.35));
        z.elementalCd = 0.4;
        z.shieldBroken = true;
        ev.elementalReactions.push({ kind: 'superconduct', x: z.x, z: z.z, label: '超导破盾!', dmg: bonusDmg });
        ev.hitstopSec = Math.max(ev.hitstopSec, 0.026);
        let arcsSent = 0;
        const arcSplashDmg = Math.max(12, Math.round(bonusDmg * 0.72));
        for (let oi = 0; oi < this.zombies.length; oi++) {
            const oz = this.zombies[oi];
            if (!oz.alive || oz.id === z.id) continue;
            const od = Math.hypot(oz.x - z.x, oz.z - z.z);
            if (od <= 4.6) {
                oz.shieldBroken = true;
                if (arcsSent < 2) {
                    arcsSent++;
                    ev.lightningArcs.push({ x1: z.x, z1: z.z, x2: oz.x, z2: oz.z });
                    oz.hp -= arcSplashDmg;
                    oz.flashTimer = ZR_HIT_FLASH_SEC * 1.4;
                    oz.hitRecoilTimer = Math.max(oz.hitRecoilTimer, 0.25);
                    const okill = oz.hp <= 0;
                    if (okill) {
                        oz.alive = false;
                        this.kills++;
                        this.soulEnergy = Math.min(99, this.soulEnergy + 1);
                        if (oz.kind === 'bomber') this.queueBomberDetonation(oz.x, oz.z, oz.id, 1);
                    }
                    ev.hits.push({
                        zombieId: oz.id,
                        zombieKind: oz.kind,
                        x: oz.x,
                        z: oz.z,
                        dmg: arcSplashDmg,
                        kill: okill,
                        crit: true,
                        blocked: false,
                        knockX: 0,
                        knockZ: 0,
                        combo: this.combo,
                    });
                }
            }
        }
        return bonusDmg;
    }

    private _applyBossPlayerHit(rawDmg: number, ev: ZrStepEvents, srcX?: number, srcZ?: number): void {
        if (srcX !== undefined && srcZ !== undefined) {
            ev.playerHurtAngle = Math.atan2(srcX - this.px, srcZ - this.pz);
        }
        const prevRatio = this.hp / this.maxHp;
        const coverMitigated = this.inCover ? Math.max(1, Math.round(rawDmg * ZR_COVER_DMG_MULT)) : rawDmg;
        const dmg = prevRatio <= 0.22 ? Math.max(1, Math.round(coverMitigated * 0.72)) : coverMitigated;
        if (this.hp - dmg <= 0 && prevRatio > ZR_GUTS_MIN_HP_RATIO && this.gutsCooldown <= 0) {
            this.hp = 1;
            this.gutsCooldown = ZR_GUTS_COOLDOWN_SEC;
            this.hurtInvulnTimer = Math.max(this.hurtInvulnTimer, ZR_GUTS_INVULN_SEC + 0.4);
            ev.gutsTriggered = true;
            ev.playerHurt = true;
            ev.hitstopSec = Math.max(ev.hitstopSec, ZR_HITSTOP_HEAVY_SEC);
        } else {
            this.hp = Math.max(0, this.hp - dmg);
            this.hurtInvulnTimer = Math.max(this.hurtInvulnTimer, 0.65);
            ev.playerHurt = true;
            if (this.hp <= 0) {
                this.finished = true;
                this.won = false;
                this.overdriveTimer = 0;
                this._overdriveArmedCombo = 10;
                this.failReason = 'hp';
                this.lastPayout = this.computeInsurancePayout(false);
                ev.lost = true;
                ev.failReason = 'hp';
            }
        }
    }

    private _damageHive(hv: ZrBloodHive, dmg: number, ev: ZrStepEvents, rng: () => number, isCrit = false): void {
        if (!hv.alive) return;
        const finalDmg = Math.round(dmg);
        hv.hp = Math.max(0, hv.hp - finalDmg);
        hv.flashTimer = ZR_HIT_FLASH_SEC * 1.4;
        this.combo++;
        this.comboTimer = ZR_COMBO_WINDOW_SEC;
        if (this.combo > this.maxCombo) this.maxCombo = this.combo;
        const kill = hv.hp <= 0;
        ev.hits.push({
            zombieId: -hv.id,
            zombieKind: 'brute',
            x: hv.x,
            z: hv.z,
            dmg: finalDmg,
            kill,
            crit: isCrit || kill,
            blocked: false,
            knockX: 0,
            knockZ: 0,
            combo: this.combo,
        });
        if (kill) {
            hv.alive = false;
            this.soulEnergy = Math.min(99, this.soulEnergy + 12);
            this.bonusCredits += 45;
            ev.hiveDestroyed = { x: hv.x, z: hv.z };
            ev.explosions.push({ x: hv.x, z: hv.z, radius: 3.8, kind: 'fire' });
            ev.hitstopSec = Math.max(ev.hitstopSec, ZR_HITSTOP_HEAVY_SEC);
            if (this.getRemainingHives() === 1) {
                const picks = this._rollBoonDraft(rng);
                if (picks.length > 0) {
                    this.pendingDraft = picks;
                    ev.draftReady = true;
                }
            }
        }
    }

    private _pushOutProps(ent: { x?: number; z?: number; px?: number; pz?: number }, radius: number): void {
        const isPlayer = ent.px !== undefined;
        let x = isPlayer ? ent.px! : ent.x!;
        let z = isPlayer ? ent.pz! : ent.z!;
        for (let i = 0; i < this.streetProps.length; i++) {
            const pr = this.streetProps[i];
            const hx = pr.sx * 0.5;
            const hz = pr.sz * 0.5;
            const dx = x - pr.x;
            const dz = z - pr.z;
            if (Math.abs(pr.rotY) > 0.001) {
                const rad = (pr.rotY * Math.PI) / 180;
                const c = Math.cos(rad);
                const s = Math.sin(rad);
                const lx = dx * c - dz * s;
                const lz = dx * s + dz * c;
                const cx = Math.max(-hx, Math.min(hx, lx));
                const cz = Math.max(-hz, Math.min(hz, lz));
                const rx = lx - cx;
                const rz = lz - cz;
                const distSq = rx * rx + rz * rz;
                if (distSq < radius * radius) {
                    let pushLx = 0;
                    let pushLz = 0;
                    if (distSq > 1e-8) {
                        const dist = Math.sqrt(distSq);
                        const pen = radius - dist;
                        pushLx = (rx / dist) * pen;
                        pushLz = (rz / dist) * pen;
                    } else {
                        const penX = hx + radius - Math.abs(lx);
                        const penZ = hz + radius - Math.abs(lz);
                        if (penX < penZ) pushLx = lx >= 0 ? penX : -penX;
                        else pushLz = lz >= 0 ? penZ : -penZ;
                    }
                    x += pushLx * c + pushLz * s;
                    z += -pushLx * s + pushLz * c;
                }
            } else {
                const ex = hx + radius;
                const ez = hz + radius;
                if (Math.abs(dx) < ex && Math.abs(dz) < ez) {
                    const penX = ex - Math.abs(dx);
                    const penZ = ez - Math.abs(dz);
                    if (penX < penZ) x += dx >= 0 ? penX : -penX;
                    else z += dz >= 0 ? penZ : -penZ;
                }
            }
        }
        if (isPlayer) {
            ent.px = x;
            ent.pz = z;
        } else {
            ent.x = x;
            ent.z = z;
        }
    }
}

const PENTATONIC_SEMITONES = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];

export type ZrBgmMode = 'menu' | 'play' | 'overdrive' | 'boss' | 'muted';

type ZrSfxKey =
    | 'pistol'
    | 'smg'
    | 'revolver'
    | 'shotgun'
    | 'arc'
    | 'launcher'
    | 'explosion'
    | 'dash'
    | 'phase_dash'
    | 'nova'
    | 'shield'
    | 'kill'
    | 'soul_saved'
    | 'boss_roar'
    | 'zr_bgm';

const ZR_SFX_MANIFEST: Record<ZrSfxKey, string> = {
    pistol: './assets/audio/pistol_shot.m4a',
    smg: './assets/audio/plasma_smg.m4a',
    revolver: './assets/audio/sniper_rail.m4a',
    shotgun: './assets/audio/shotgun_blast.m4a',
    arc: './assets/audio/arc_taser.m4a',
    launcher: './assets/audio/plasma_launcher.m4a',
    explosion: './assets/audio/explosion.m4a',
    dash: './assets/audio/melee_punch.m4a',
    phase_dash: './assets/audio/phase_dash.m4a',
    nova: './assets/audio/soul_nova.m4a',
    shield: './assets/audio/shield_ricochet.m4a',
    kill: './assets/audio/hit_kill.m4a',
    soul_saved: './assets/audio/soul_rescue.m4a',
    boss_roar: './assets/audio/boss_roar.m4a',
    zr_bgm: './assets/audio/zr_bgm.m4a',
};

/**
 * Dual-Layer Combat WebAudio + ComfyUI AI SFX Bank + Studio BGM Loop + Spatial Stereo Panning + Master Lowpass Ducking (`game-feel-polish §1.3`).
 */
export class ZombieRescueAudio {
    public muted = false;
    private _ctx: AudioContext | null = null;
    private _masterFilter: BiquadFilterNode | null = null;
    private _limiter: DynamicsCompressorNode | null = null;
    private _noiseBuf: AudioBuffer | null = null;
    private _beatAccum = 0;
    private _beatStep = 0;
    private _hbAccum = 0;
    private _percAccum = 0;
    private _percStep = 0;
    private _lastShellClinkTime = 0;
    private _lastRescueHumTime = 0;
    private _lastFuseBeepTime = 0;
    private _bgmMode: ZrBgmMode = 'menu';
    private _bgmAppliedMode: ZrBgmMode | null = null;
    private _bgmPendingStart = false;
    private readonly _pannerPool = new Map<number, StereoPannerNode>();
    private readonly _bank = new SfxBank<ZrSfxKey>(ZR_SFX_MANIFEST);

    constructor() {
        this._bank.prefetch();
    }

    public getAudioContext(): AudioContext | null {
        return this._ctx;
    }

    public getMasterInputNode(): AudioNode | null {
        return this._masterFilter;
    }

    public isStudioBgmActive(): boolean {
        return this._bank.isLoopPlaying() || this._bank.has('zr_bgm');
    }

    private _destWithPan(dest: AudioNode, pan?: number): AudioNode {
        if (
            !this._ctx ||
            pan === undefined ||
            Math.abs(pan) < 0.015 ||
            typeof this._ctx.createStereoPanner !== 'function'
        ) {
            return dest;
        }
        const clamped = Math.max(-0.85, Math.min(0.85, pan));
        // Only pool when targeting _masterFilter (standard bus) for zero per-shot AudioNode leaks!
        if (dest === this._masterFilter) {
            const bucket = Math.round(clamped * 20);
            let node = this._pannerPool.get(bucket);
            if (!node) {
                node = this._ctx.createStereoPanner();
                node.pan.value = bucket / 20;
                node.connect(dest);
                this._pannerPool.set(bucket, node);
            }
            return node;
        }
        const panner = this._ctx.createStereoPanner();
        panner.pan.value = clamped;
        panner.connect(dest);
        return panner;
    }

    public setBgmState(mode: ZrBgmMode): void {
        this._bgmMode = mode;
        const effective: ZrBgmMode = this.muted ? 'muted' : mode;
        if (!this._ctx || !this._masterFilter) {
            this._bgmAppliedMode = null;
            return;
        }
        if (effective === 'muted') {
            if (this._bgmAppliedMode !== 'muted' || this._bank.isLoopPlaying() || this._bgmPendingStart) {
                this._bgmPendingStart = false;
                this._bank.stopLoop(this._ctx, 0.16);
                this._bgmAppliedMode = 'muted';
            }
            return;
        }
        const targetGain =
            effective === 'menu'
                ? 0.14
                : effective === 'play'
                  ? 0.26
                  : 0.32;
        if (this._bank.isLoopPlaying()) {
            this._bgmPendingStart = false;
            if (this._bgmAppliedMode !== effective) {
                this._bank.setLoopGain(this._ctx, targetGain, 0.32);
                this._bgmAppliedMode = effective;
            }
        } else if (this._bank.has('zr_bgm') || !this._bgmPendingStart) {
            const started = this._bank.playLoop(this._ctx, this._masterFilter, 'zr_bgm', targetGain, 0.45);
            this._bgmPendingStart = !started;
            this._bgmAppliedMode = started ? effective : null;
        } else if (this._bgmAppliedMode !== effective) {
            // Keep queued pending-loop gain synced while zr_bgm.m4a finishes async decoding
            this._bank.setLoopGain(this._ctx, targetGain, 0.32);
            this._bgmAppliedMode = effective;
        }
    }

    public stopBgm(fadeSec = 0.16): void {
        this._bgmPendingStart = false;
        this._bgmAppliedMode = 'muted';
        this._bank.stopLoop(this._ctx, fadeSec);
    }

    public dispose(): void {
        this.stopBgm(0.08);
        for (const node of this._pannerPool.values()) {
            try {
                node.disconnect();
            } catch {
                // ignore
            }
        }
        this._pannerPool.clear();
    }

    public unlock(initialMode?: ZrBgmMode): void {
        if (initialMode !== undefined) this._bgmMode = initialMode;
        if (this.muted) return;
        const g = globalThis as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
        const Ctx = g.AudioContext ?? g.webkitAudioContext;
        if (!Ctx) return;
        if (!this._ctx) {
            this._ctx = new Ctx();
            this._masterFilter = this._ctx.createBiquadFilter();
            this._masterFilter.type = 'lowpass';
            this._masterFilter.frequency.value = 18000;
            if (typeof this._ctx.createDynamicsCompressor === 'function') {
                this._limiter = this._ctx.createDynamicsCompressor();
                this._limiter.threshold.value = -8;
                this._limiter.knee.value = 12;
                this._limiter.ratio.value = 10;
                this._limiter.attack.value = 0.003;
                this._limiter.release.value = 0.14;
                this._masterFilter.connect(this._limiter);
                this._limiter.connect(this._ctx.destination);
            } else {
                this._masterFilter.connect(this._ctx.destination);
            }
            const sr = this._ctx.sampleRate;
            const buf = this._ctx.createBuffer(1, Math.floor(sr * 0.18), sr);
            const data = buf.getChannelData(0);
            for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
            this._noiseBuf = buf;
        }
        if (this._ctx.state !== 'running') {
            this._ctx
                .resume()
                .then(() => {
                    if (!this.muted) this.setBgmState(this._bgmMode);
                })
                .catch(() => {});
        }
        this._bank.decodeAll(this._ctx);
        this.setBgmState(this._bgmMode);
    }

    /**
     * Dedicated Tension Overlay: low-HP (<25%) lub-dub sub-bass heartbeat & high-combo (10+) crisp hi-hat accents.
     * Runs independently even while studio `zr_bgm.m4a` is playing!
     */
    public tickHeartbeatAndPercussion(dt: number, active: boolean, lowHp: boolean, combo = 0): void {
        if (this.muted || !this._ctx || !this._masterFilter || !active || this._ctx.state !== 'running') {
            this._hbAccum = 0;
            this._percAccum = 0;
            return;
        }
        const ctx = this._ctx;
        const t = ctx.currentTime;
        if (lowHp) {
            this._hbAccum += dt;
            if (this._hbAccum >= 0.62) {
                this._hbAccum -= 0.62;
                const dest = this._limiter ?? ctx.destination;
                const beats = [0, 0.16];
                for (let i = 0; i < beats.length; i++) {
                    const bt = t + beats[i];
                    const osc = ctx.createOscillator();
                    const g = ctx.createGain();
                    osc.type = 'sine';
                    osc.frequency.setValueAtTime(i === 0 ? 66 : 56, bt);
                    osc.frequency.exponentialRampToValueAtTime(34, bt + 0.11);
                    g.gain.setValueAtTime(0.001, bt);
                    g.gain.linearRampToValueAtTime(i === 0 ? 0.16 : 0.11, bt + 0.018);
                    g.gain.exponentialRampToValueAtTime(0.001, bt + 0.13);
                    osc.connect(g);
                    g.connect(dest);
                    osc.start(bt);
                    osc.stop(bt + 0.14);
                }
            }
        } else {
            this._hbAccum = 0;
        }

        if (combo >= 10 && this._noiseBuf) {
            this._percAccum += dt;
            const hatStep = combo >= 20 ? 0.18 : 0.24;
            if (this._percAccum >= hatStep) {
                this._percAccum -= hatStep;
                const stepIdx = this._percStep++;
                const hat = ctx.createBufferSource();
                hat.buffer = this._noiseBuf;
                const hp = ctx.createBiquadFilter();
                hp.type = 'highpass';
                hp.frequency.setValueAtTime(6800, t);
                const hg = ctx.createGain();
                const accent = stepIdx % 2 === 1 ? 1.0 : 0.65;
                hg.gain.setValueAtTime((combo >= 20 ? 0.045 : 0.028) * accent, t);
                hg.gain.exponentialRampToValueAtTime(0.0008, t + 0.032);
                hat.connect(hp);
                hp.connect(hg);
                hg.connect(this._masterFilter);
                hat.start(t);
                hat.stop(t + 0.038);
            }
        } else {
            this._percAccum = 0;
        }
    }

    public tickMusic(dt: number, active: boolean, lowHp: boolean, combo = 0): void {
        if (this.muted || !this._ctx || !this._masterFilter || !active) return;
        this._beatAccum += dt;
        const stepSec = lowHp ? 0.27 : combo >= 12 ? 0.28 : 0.34;
        if (this._beatAccum < stepSec) return;
        this._beatAccum -= stepSec;
        const t = this._ctx.currentTime;
        const bassNotes = [55, 55, 65.41, 49, 55, 55, 73.42, 65.41];
        const stepIdx = this._beatStep++;
        const freq = bassNotes[stepIdx % bassNotes.length];

        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = lowHp ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(lowHp ? 58 : freq, t);
        if (lowHp) osc.frequency.exponentialRampToValueAtTime(36, t + 0.11);
        g.gain.setValueAtTime(lowHp ? 0.08 : 0.034, t);
        g.gain.exponentialRampToValueAtTime(0.0008, t + 0.22);
        osc.connect(g);
        g.connect(this._masterFilter);
        osc.start(t);
        osc.stop(t + 0.24);

        // High-combo rhythmic hi-hat & pulse layer (game-feel-polish §3)
        if (combo >= 8 && this._noiseBuf && stepIdx % 2 === 1) {
            const hat = this._ctx.createBufferSource();
            hat.buffer = this._noiseBuf;
            const hp = this._ctx.createBiquadFilter();
            hp.type = 'highpass';
            hp.frequency.setValueAtTime(6200, t);
            const hg = this._ctx.createGain();
            hg.gain.setValueAtTime(combo >= 16 ? 0.042 : 0.025, t);
            hg.gain.exponentialRampToValueAtTime(0.0008, t + 0.032);
            hat.connect(hp);
            hp.connect(hg);
            hg.connect(this._masterFilter);
            hat.start(t);
            hat.stop(t + 0.038);
        }
    }

    public duckOnHurt(): void {
        if (this.muted || !this._ctx || !this._masterFilter) return;
        const t = this._ctx.currentTime;
        this._masterFilter.frequency.cancelScheduledValues(t);
        this._masterFilter.frequency.setValueAtTime(520, t);
        this._masterFilter.frequency.exponentialRampToValueAtTime(18000, t + 0.28);

        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(145, t);
        osc.frequency.exponentialRampToValueAtTime(42, t + 0.16);
        g.gain.setValueAtTime(0.18, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
        osc.connect(g);
        g.connect(this._limiter ?? this._ctx.destination);
        osc.start(t);
        osc.stop(t + 0.2);
    }

    public playPistol(side: -1 | 1, weapon: ZrWeaponId = 'akimbo_9mm', pan = side * 0.18): void {
        if (this.muted || !this._ctx || !this._masterFilter) return;
        const t = this._ctx.currentTime;
        const dest = this._destWithPan(this._masterFilter, pan);
        const microJitter = 0.96 + Math.random() * 0.08;
        const key: ZrSfxKey =
            weapon === 'plasma_gl'
                ? 'launcher'
                : weapon === 'arc_taser' || weapon === 'cryo_beam'
                  ? 'arc'
                  : weapon === 'sawed_shotgun'
                    ? 'shotgun'
                    : weapon === 'soul_revolver' || weapon === 'void_chakram'
                      ? 'revolver'
                      : weapon === 'twin_smg'
                        ? 'smg'
                        : 'pistol';
        const baseRate =
            weapon === 'cryo_beam'
                ? 1.38
                : weapon === 'void_chakram'
                  ? 1.32
                  : weapon === 'twin_smg'
                    ? side > 0
                        ? 1.16
                        : 1.06
                    : weapon === 'arc_taser'
                      ? side > 0
                          ? 1.07
                          : 0.95
                      : weapon === 'plasma_gl'
                        ? 0.96
                        : weapon === 'soul_revolver'
                          ? 0.92
                          : weapon === 'sawed_shotgun'
                            ? 0.98
                            : side > 0
                              ? 1.04
                              : 0.96;
        const vol =
            weapon === 'plasma_gl'
                ? 0.56
                : weapon === 'arc_taser'
                  ? 0.44
                  : weapon === 'sawed_shotgun'
                    ? 0.54
                    : weapon === 'soul_revolver'
                      ? 0.48
                      : weapon === 'twin_smg'
                        ? 0.34
                        : 0.40;
        const bankPlayed = this._bank.play(this._ctx, dest, key, vol, baseRate * microJitter, 0.04);

        // Tactile weapon-class mechanical/acoustic signature layer (plays cleanly alongside AI bank or standalone!)
        if (weapon === 'soul_revolver') {
            // Crisp metallic cylinder chime + snappy high hammer ping
            const chime = this._ctx.createOscillator();
            const cg = this._ctx.createGain();
            chime.type = 'triangle';
            chime.frequency.setValueAtTime(1920 * microJitter, t + 0.052);
            chime.frequency.exponentialRampToValueAtTime(2560 * microJitter, t + 0.11);
            cg.gain.setValueAtTime(0.042, t + 0.052);
            cg.gain.exponentialRampToValueAtTime(0.0008, t + 0.135);
            chime.connect(cg);
            cg.connect(dest);
            chime.start(t + 0.052);
            chime.stop(t + 0.145);
        } else if (weapon === 'sawed_shotgun') {
            // Heavy double-barrel sub-thump punch
            const thump = this._ctx.createOscillator();
            const tg = this._ctx.createGain();
            thump.type = 'sine';
            thump.frequency.setValueAtTime(102 * microJitter, t);
            thump.frequency.exponentialRampToValueAtTime(34, t + 0.11);
            tg.gain.setValueAtTime(0.18, t);
            tg.gain.exponentialRampToValueAtTime(0.001, t + 0.125);
            thump.connect(tg);
            tg.connect(dest);
            thump.start(t);
            thump.stop(t + 0.135);
        } else if (weapon === 'plasma_gl') {
            // Deep hollow launcher tube thump
            const thump = this._ctx.createOscillator();
            const tg = this._ctx.createGain();
            thump.type = 'sine';
            thump.frequency.setValueAtTime(132 * microJitter, t);
            thump.frequency.exponentialRampToValueAtTime(38, t + 0.14);
            tg.gain.setValueAtTime(0.21, t);
            tg.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
            thump.connect(tg);
            tg.connect(dest);
            thump.start(t);
            thump.stop(t + 0.17);
        } else if (weapon === 'cryo_beam') {
            // Continuous crystalline frost shimmer
            const frost = this._ctx.createOscillator();
            const fg = this._ctx.createGain();
            frost.type = 'sine';
            frost.frequency.setValueAtTime(2480 * microJitter, t);
            frost.frequency.exponentialRampToValueAtTime(3320 * microJitter, t + 0.085);
            fg.gain.setValueAtTime(0.036, t);
            fg.gain.exponentialRampToValueAtTime(0.0008, t + 0.095);
            frost.connect(fg);
            fg.connect(dest);
            frost.start(t);
            frost.stop(t + 0.105);
            if (this._noiseBuf) {
                const src = this._ctx.createBufferSource();
                src.buffer = this._noiseBuf;
                const bp = this._ctx.createBiquadFilter();
                bp.type = 'bandpass';
                bp.frequency.setValueAtTime(3800 * microJitter, t);
                bp.Q.value = 3.2;
                const ng = this._ctx.createGain();
                ng.gain.setValueAtTime(0.048, t);
                ng.gain.exponentialRampToValueAtTime(0.0008, t + 0.09);
                src.connect(bp);
                bp.connect(ng);
                ng.connect(dest);
                src.start(t);
                src.stop(t + 0.095);
            }
        } else if (weapon === 'void_chakram') {
            // Whistling boomerang hum sweep
            const hum = this._ctx.createOscillator();
            const hg = this._ctx.createGain();
            hum.type = 'sine';
            hum.frequency.setValueAtTime(540 * microJitter, t);
            hum.frequency.exponentialRampToValueAtTime(1260 * microJitter, t + 0.055);
            hum.frequency.exponentialRampToValueAtTime(480 * microJitter, t + 0.14);
            hg.gain.setValueAtTime(0.068, t);
            hg.gain.exponentialRampToValueAtTime(0.0008, t + 0.15);
            hum.connect(hg);
            hg.connect(dest);
            hum.start(t);
            hum.stop(t + 0.16);
        } else if (weapon === 'twin_smg') {
            // Rapid alternating L/R mechanical bolt buzz
            const tick = this._ctx.createOscillator();
            const tg = this._ctx.createGain();
            tick.type = 'square';
            tick.frequency.setValueAtTime((side > 0 ? 780 : 660) * microJitter, t);
            tick.frequency.exponentialRampToValueAtTime(240, t + 0.022);
            tg.gain.setValueAtTime(0.03, t);
            tg.gain.exponentialRampToValueAtTime(0.0008, t + 0.025);
            tick.connect(tg);
            tg.connect(dest);
            tick.start(t);
            tick.stop(t + 0.028);
        }

        if (bankPlayed) {
            return;
        }
        const baseFreq = weapon === 'soul_revolver' ? 210 : weapon === 'sawed_shotgun' ? 115 : weapon === 'twin_smg' ? 185 : 150;

        const osc = this._ctx.createOscillator();
        const g1 = this._ctx.createGain();
        osc.type = weapon === 'sawed_shotgun' ? 'square' : 'triangle';
        osc.frequency.setValueAtTime((side > 0 ? baseFreq : baseFreq * 0.9) * microJitter, t);
        osc.frequency.exponentialRampToValueAtTime(44, t + (weapon === 'sawed_shotgun' ? 0.12 : 0.072));
        g1.gain.setValueAtTime(weapon === 'sawed_shotgun' ? 0.21 : 0.15, t);
        g1.gain.exponentialRampToValueAtTime(0.001, t + (weapon === 'sawed_shotgun' ? 0.13 : 0.08));
        osc.connect(g1);
        g1.connect(dest);
        osc.start(t);
        osc.stop(t + 0.14);

        if (this._noiseBuf) {
            const src = this._ctx.createBufferSource();
            src.buffer = this._noiseBuf;
            const bp = this._ctx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.frequency.setValueAtTime((weapon === 'sawed_shotgun' ? 1900 : 3200) * microJitter, t);
            bp.Q.value = weapon === 'sawed_shotgun' ? 0.9 : 1.6;
            const g2 = this._ctx.createGain();
            g2.gain.setValueAtTime(weapon === 'sawed_shotgun' ? 0.18 : 0.11, t);
            g2.gain.exponentialRampToValueAtTime(0.001, t + (weapon === 'sawed_shotgun' ? 0.08 : 0.038));
            src.connect(bp);
            bp.connect(g2);
            g2.connect(dest);
            src.start(t);
            src.stop(t + 0.09);
        }
    }

    /** Crisp cyan-gold Flash-Draw metallic snap SFX when firing within 0.45s after Phase Dash! */
    public playFlashDraw(): void {
        if (this.muted || !this._ctx || !this._masterFilter) return;
        const t = this._ctx.currentTime;
        const j = 0.96 + Math.random() * 0.08;
        // High metallic steel snap
        const snap = this._ctx.createOscillator();
        const sg = this._ctx.createGain();
        snap.type = 'triangle';
        snap.frequency.setValueAtTime(1520 * j, t);
        snap.frequency.exponentialRampToValueAtTime(3040 * j, t + 0.055);
        sg.gain.setValueAtTime(0.11, t);
        sg.gain.exponentialRampToValueAtTime(0.001, t + 0.105);
        snap.connect(sg);
        sg.connect(this._masterFilter);
        snap.start(t);
        snap.stop(t + 0.115);

        // Tight kinetic punch underlayer
        const sub = this._ctx.createOscillator();
        const bg = this._ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(220 * j, t);
        sub.frequency.exponentialRampToValueAtTime(68, t + 0.07);
        bg.gain.setValueAtTime(0.14, t);
        bg.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
        sub.connect(bg);
        bg.connect(this._masterFilter);
        sub.start(t);
        sub.stop(t + 0.085);
    }

    /** Escalating kinetic bass-punch power chord for unified spree tiers (DOUBLE -> TRIPLE -> QUAD -> RAMPAGE -> MASSACRE -> GODLIKE)! */
    public playStreakChord(tier: 1 | 2 | 3 | 4 | 5 | 6): void {
        if (this.muted || !this._ctx || !this._masterFilter) return;
        const t = this._ctx.currentTime;
        const postDest: AudioNode = this._limiter ?? this._ctx.destination;
        // Kinetic sub-bass punch
        const sub = this._ctx.createOscillator();
        const subG = this._ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(78 + tier * 9, t);
        sub.frequency.exponentialRampToValueAtTime(34, t + 0.22);
        subG.gain.setValueAtTime(0.14 + tier * 0.02, t);
        subG.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        sub.connect(subG);
        subG.connect(postDest);
        sub.start(t);
        sub.stop(t + 0.25);

        // Rising Hotline-Miami / Ruiner synth power chords across 6 tiers
        const chords: Record<1 | 2 | 3 | 4 | 5 | 6, readonly number[]> = {
            1: [220.0, 329.63],
            2: [261.63, 392.0, 523.25],
            3: [293.66, 440.0, 587.33],
            4: [329.63, 493.88, 659.25, 830.61],
            5: [392.0, 587.33, 783.99, 987.77],
            6: [440.0, 659.25, 880.0, 1108.73, 1318.51],
        };
        const notes = chords[tier];
        for (let i = 0; i < notes.length; i++) {
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = i === 0 ? 'sawtooth' : 'triangle';
            const st = t + i * 0.02;
            osc.frequency.setValueAtTime(notes[i], st);
            g.gain.setValueAtTime((0.056 / Math.sqrt(notes.length)) * 1.38, st);
            g.gain.exponentialRampToValueAtTime(0.0008, st + 0.2 + tier * 0.028);
            osc.connect(g);
            g.connect(this._masterFilter);
            osc.start(st);
            osc.stop(st + 0.24 + tier * 0.028);
        }
    }

    public playExplosion(chainDepth = 0, pan?: number): void {
        if (this.muted || !this._ctx || !this._masterFilter) return;
        const t = this._ctx.currentTime;
        const postDest: AudioNode = this._destWithPan(this._limiter ?? this._ctx.destination, pan);
        const filterDest: AudioNode = this._destWithPan(this._masterFilter, pan);
        const depth = Math.max(0, Math.min(5, chainDepth));
        const rate = 1.0 + depth * 0.13;
        // Brief sidechain dip so explosion sub-punch breathes cleanly!
        this._masterFilter.frequency.cancelScheduledValues(t);
        this._masterFilter.frequency.setValueAtTime(900, t);
        this._masterFilter.frequency.exponentialRampToValueAtTime(18000, t + 0.24);
        const bankPlayed = this._bank.play(this._ctx, postDest, 'explosion', Math.min(0.82, 0.66 + depth * 0.04), rate, 0.04);

        // Escalating domino harmonic punch layer on chain >= 1 (or full synth fallback when bank not ready)
        if (!bankPlayed || depth > 0) {
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(140 * (1 + depth * 0.16), t);
            osc.frequency.exponentialRampToValueAtTime(28 + depth * 4, t + 0.32);
            g.gain.setValueAtTime(bankPlayed ? 0.18 + depth * 0.02 : 0.26, t);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
            osc.connect(g);
            g.connect(postDest);
            osc.start(t);
            osc.stop(t + 0.38);
        }
        if (depth > 0) {
            // Rising brassy domino chime accent so chains feel euphoric!
            const chime = this._ctx.createOscillator();
            const cg = this._ctx.createGain();
            chime.type = 'sawtooth';
            const baseF = 330 * Math.pow(1.18, depth);
            chime.frequency.setValueAtTime(baseF, t);
            chime.frequency.exponentialRampToValueAtTime(baseF * 1.45, t + 0.12);
            cg.gain.setValueAtTime(0.065, t);
            cg.gain.exponentialRampToValueAtTime(0.0008, t + 0.16);
            chime.connect(cg);
            cg.connect(filterDest);
            chime.start(t);
            chime.stop(t + 0.17);
        }
        if (bankPlayed) return;

        if (this._noiseBuf) {
            const src = this._ctx.createBufferSource();
            src.buffer = this._noiseBuf;
            const lp = this._ctx.createBiquadFilter();
            lp.type = 'lowpass';
            lp.frequency.setValueAtTime(1600 * rate, t);
            lp.frequency.exponentialRampToValueAtTime(240, t + 0.18);
            const ng = this._ctx.createGain();
            ng.gain.setValueAtTime(0.22, t);
            ng.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
            src.connect(lp);
            lp.connect(ng);
            ng.connect(postDest);
            src.start(t);
            src.stop(t + 0.19);
        }
    }

    public playHit(combo: number, kill: boolean, crit: boolean, heavyWeight = false, pan?: number): void {
        if (this.muted || !this._ctx || !this._masterFilter) return;
        const t = this._ctx.currentTime;
        const dest = this._destWithPan(this._masterFilter, pan);
        // Exact ±4% micro pitch jitter + extended harmonic combo climb so 50 consecutive shots never sound robotic!
        const jitter = 0.96 + Math.random() * 0.08;
        const clampedCombo = Math.max(0, combo - 1);
        const octWrap = Math.floor(clampedCombo / PENTATONIC_SEMITONES.length);
        const semi = PENTATONIC_SEMITONES[clampedCombo % PENTATONIC_SEMITONES.length] + Math.min(12, octWrap * 5);
        const baseFreq = (kill ? 523.25 : 392) * Math.pow(2, semi / 12) * jitter;

        // Layer 0: Crisp 2.8kHz transient hitmarker click on EVERY hit!
        const click = this._ctx.createOscillator();
        const clg = this._ctx.createGain();
        click.type = 'triangle';
        click.frequency.setValueAtTime(2800 * jitter, t);
        click.frequency.exponentialRampToValueAtTime(1680 * jitter, t + 0.015);
        clg.gain.setValueAtTime(kill || crit ? 0.068 : 0.048, t);
        clg.gain.exponentialRampToValueAtTime(0.0008, t + 0.018);
        click.connect(clg);
        clg.connect(dest);
        click.start(t);
        click.stop(t + 0.022);

        // Layer 1: High-clarity melodic/crit crack
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = crit ? 'square' : 'triangle';
        osc.frequency.setValueAtTime(baseFreq, t);
        if (kill) osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.28, t + 0.075);
        g.gain.setValueAtTime(kill ? 0.092 : 0.052, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + (kill ? 0.12 : 0.06));
        osc.connect(g);
        g.connect(dest);
        osc.start(t);
        osc.stop(t + 0.13);

        // Layer 1a: Harmonic 5th shimmer overtone on high combos (5+) & crits for lively musical climb!
        if (combo >= 5 || crit) {
            const harm = this._ctx.createOscillator();
            const hg = this._ctx.createGain();
            harm.type = 'sine';
            harm.frequency.setValueAtTime(baseFreq * 1.498, t);
            hg.gain.setValueAtTime(kill ? 0.038 : 0.022, t);
            hg.gain.exponentialRampToValueAtTime(0.0008, t + (kill ? 0.095 : 0.048));
            harm.connect(hg);
            hg.connect(dest);
            harm.start(t);
            harm.stop(t + 0.105);
        }

        // Layer 1b: Punchy low-end tactile body thump (meaty weight on crits, heavy weapons & kills, protected by master limiter!)
        if (kill || crit || heavyWeight) {
            const thump = this._ctx.createOscillator();
            const tg = this._ctx.createGain();
            thump.type = 'sine';
            thump.frequency.setValueAtTime((heavyWeight ? 112 : kill ? 104 : 88) * jitter, t);
            thump.frequency.exponentialRampToValueAtTime(34, t + (heavyWeight ? 0.095 : 0.072));
            tg.gain.setValueAtTime(heavyWeight ? 0.19 : kill ? 0.15 : 0.11, t);
            tg.gain.exponentialRampToValueAtTime(0.001, t + (heavyWeight ? 0.105 : 0.08));
            thump.connect(tg);
            tg.connect(dest);
            thump.start(t);
            thump.stop(t + 0.11);
        }

        // Layer 2: AI Kill/Crit confirmation sample (ALWAYS layered with tactile crunch noise below!)
        let bankPlayed = false;
        if (kill || crit) {
            const kRate = Math.min(1.44, (0.94 + Math.min(28, combo) * 0.015) * jitter);
            bankPlayed = this._bank.play(this._ctx, dest, 'kill', kill ? 0.42 : 0.26, kRate, 0.04);
        }
        // Layer 3: Bandpass crunch noise ALWAYS plays beneath hit_kill.m4a for juicy tactile punch!
        if (this._noiseBuf) {
            const src = this._ctx.createBufferSource();
            src.buffer = this._noiseBuf;
            const bp = this._ctx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.frequency.setValueAtTime((heavyWeight ? 1450 : kill ? 2100 : 2550) * jitter, t);
            bp.Q.value = (kill || crit ? 1.05 : 1.55) * (0.9 + Math.random() * 0.2);
            const ng = this._ctx.createGain();
            const baseGain = heavyWeight ? 0.13 : kill ? 0.092 : 0.044;
            ng.gain.setValueAtTime(bankPlayed ? baseGain * 0.72 : baseGain, t);
            ng.gain.exponentialRampToValueAtTime(0.001, t + (kill ? 0.058 : 0.028));
            src.connect(bp);
            bp.connect(ng);
            ng.connect(dest);
            src.start(t);
            src.stop(t + (kill ? 0.065 : 0.034));
        }
    }

    /** Crisp metallic slide-rack SFX on [B] weapon branch swap! */
    public playBranchSwap(): void {
        if (this.muted || !this._ctx || !this._masterFilter) return;
        const t = this._ctx.currentTime;
        // Click 1: slide pull back
        const o1 = this._ctx.createOscillator();
        const g1 = this._ctx.createGain();
        o1.type = 'triangle';
        o1.frequency.setValueAtTime(1420, t);
        o1.frequency.exponentialRampToValueAtTime(2260, t + 0.028);
        g1.gain.setValueAtTime(0.085, t);
        g1.gain.exponentialRampToValueAtTime(0.0008, t + 0.036);
        o1.connect(g1);
        g1.connect(this._masterFilter);
        o1.start(t);
        o1.stop(t + 0.04);

        // Click 2: metallic chamber lock-in 48ms later
        const o2 = this._ctx.createOscillator();
        const g2 = this._ctx.createGain();
        o2.type = 'square';
        o2.frequency.setValueAtTime(2680, t + 0.048);
        o2.frequency.exponentialRampToValueAtTime(1820, t + 0.085);
        g2.gain.setValueAtTime(0.072, t + 0.048);
        g2.gain.exponentialRampToValueAtTime(0.0008, t + 0.092);
        o2.connect(g2);
        g2.connect(this._masterFilter);
        o2.start(t + 0.048);
        o2.stop(t + 0.098);

        if (this._noiseBuf) {
            const src = this._ctx.createBufferSource();
            src.buffer = this._noiseBuf;
            const bp = this._ctx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.frequency.setValueAtTime(3400, t);
            bp.Q.value = 3.2;
            const ng = this._ctx.createGain();
            ng.gain.setValueAtTime(0.065, t);
            ng.gain.exponentialRampToValueAtTime(0.0008, t + 0.065);
            src.connect(bp);
            bp.connect(ng);
            ng.connect(this._masterFilter);
            src.start(t);
            src.stop(t + 0.07);
        }
    }

    /** Throttled delicate metallic brass-shell clink on rain-slicked asphalt! */
    public playShellClink(): void {
        if (this.muted || !this._ctx || !this._masterFilter) return;
        const t = this._ctx.currentTime;
        if (t - this._lastShellClinkTime < 0.068) return;
        this._lastShellClinkTime = t;
        const j = 0.9 + Math.random() * 0.24;
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(4200 * j, t);
        osc.frequency.exponentialRampToValueAtTime(5300 * j, t + 0.022);
        g.gain.setValueAtTime(0.024, t);
        g.gain.exponentialRampToValueAtTime(0.0006, t + 0.028);
        osc.connect(g);
        g.connect(this._masterFilter);
        osc.start(t);
        osc.stop(t + 0.032);
    }

    /** Smooth rising energy-tether extraction hum while rescuing a trapped soul! */
    public playRescueHumTick(progress: number, isVip: boolean, pan?: number): void {
        if (this.muted || !this._ctx || !this._masterFilter) return;
        const t = this._ctx.currentTime;
        if (t - this._lastRescueHumTime < 0.1) return;
        this._lastRescueHumTime = t;
        const dest = this._destWithPan(this._masterFilter, pan);
        const p = Math.max(0, Math.min(1, progress));
        const base = (isVip ? 390 : 290) + p * (isVip ? 540 : 440);
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(base, t);
        osc.frequency.exponentialRampToValueAtTime(base * 1.12, t + 0.095);
        g.gain.setValueAtTime(0.042 + p * 0.032, t);
        g.gain.exponentialRampToValueAtTime(0.0008, t + 0.115);
        osc.connect(g);
        g.connect(dest);
        osc.start(t);
        osc.stop(t + 0.12);
    }

    /** Sharp electric/void zip warning before Stalker or Voltaic Warden teleport snap-in! */
    public playBlinkWarn(isBoss: boolean, pan?: number): void {
        if (this.muted || !this._ctx || !this._masterFilter) return;
        const t = this._ctx.currentTime;
        const dest = this._destWithPan(this._masterFilter, pan);
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = isBoss ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(isBoss ? 520 : 680, t);
        osc.frequency.exponentialRampToValueAtTime(isBoss ? 1880 : 2150, t + 0.18);
        g.gain.setValueAtTime(isBoss ? 0.09 : 0.062, t);
        g.gain.exponentialRampToValueAtTime(0.0008, t + 0.2);
        osc.connect(g);
        g.connect(dest);
        osc.start(t);
        osc.stop(t + 0.21);
    }

    /** Urgent rising bomber fuse beep warning! */
    public playFuseBeep(progress01: number): void {
        if (this.muted || !this._ctx || !this._masterFilter) return;
        const t = this._ctx.currentTime;
        const interval = 0.18 - Math.min(0.11, progress01 * 0.11);
        if (t - this._lastFuseBeepTime < interval) return;
        this._lastFuseBeepTime = t;
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'square';
        const f = 980 + progress01 * 760;
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.048, t);
        g.gain.exponentialRampToValueAtTime(0.0008, t + 0.045);
        osc.connect(g);
        g.connect(this._masterFilter);
        osc.start(t);
        osc.stop(t + 0.05);
    }

    public playMilestone(milestone: number): void {
        if (this.muted || !this._ctx || !this._masterFilter) return;
        if (this._bank.play(this._ctx, this._masterFilter, 'soul_saved', 0.46, milestone >= 20 ? 1.2 : 1.04, 0.02)) {
            return;
        }
        const root = milestone >= 20 ? 659.25 : 523.25;
        [1, 1.25, 1.5].forEach((m, idx) => {
            if (!this._ctx || !this._masterFilter) return;
            const t = this._ctx.currentTime + idx * 0.04;
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(root * m, t);
            g.gain.setValueAtTime(0.09, t);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
            osc.connect(g);
            g.connect(this._masterFilter);
            osc.start(t);
            osc.stop(t + 0.2);
        });
    }

    public playCarHit(pan?: number): void {
        if (this.muted || !this._ctx || !this._masterFilter) return;
        const t = this._ctx.currentTime;
        const dest = this._destWithPan(this._masterFilter, pan);
        // Metallic fender thud + quick double-chirp car alarm warning!
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(880, t);
        osc.frequency.setValueAtTime(660, t + 0.045);
        g.gain.setValueAtTime(0.055, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
        osc.connect(g);
        g.connect(dest);
        osc.start(t);
        osc.stop(t + 0.11);
    }

    /** Crisp crystalline cyan phase-dodge chime on Perfect Phase-Dodge! */
    public playPhaseDodge(): void {
        if (this.muted || !this._ctx || !this._masterFilter) return;
        const t = this._ctx.currentTime;
        const freqs = [880, 1318.5, 1760];
        for (let i = 0; i < freqs.length; i++) {
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = i === 0 ? 'triangle' : 'sine';
            const st = t + i * 0.032;
            osc.frequency.setValueAtTime(freqs[i], st);
            osc.frequency.exponentialRampToValueAtTime(freqs[i] * 1.12, st + 0.14);
            g.gain.setValueAtTime(i === 0 ? 0.11 : 0.085, st);
            g.gain.exponentialRampToValueAtTime(0.0008, st + 0.19);
            osc.connect(g);
            g.connect(this._masterFilter);
            osc.start(st);
            osc.stop(st + 0.21);
        }
    }

    /** Neon phase-shift dash: ComfyUI AI `phase_dash.m4a` layered with crisp synth air snap! */
    public playDash(pan?: number): void {
        if (this.muted || !this._ctx || !this._masterFilter) return;
        const t = this._ctx.currentTime;
        const dest = this._destWithPan(this._masterFilter, pan);
        const bankPlayed = this._bank.play(this._ctx, dest, 'phase_dash', 0.56, 1.0, 0.05);
        // Subtle crisp synth air snap layer (full fallback if bank not yet decoded)
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(bankPlayed ? 640 : 440, t);
        osc.frequency.exponentialRampToValueAtTime(bankPlayed ? 210 : 155, t + 0.095);
        g.gain.setValueAtTime(bankPlayed ? 0.064 : 0.13, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
        osc.connect(g);
        g.connect(dest);
        osc.start(t);
        osc.stop(t + 0.12);
        if (this._noiseBuf) {
            const src = this._ctx.createBufferSource();
            src.buffer = this._noiseBuf;
            const bp = this._ctx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.frequency.setValueAtTime(2800, t);
            bp.frequency.exponentialRampToValueAtTime(980, t + 0.075);
            bp.Q.value = 1.8;
            const ng = this._ctx.createGain();
            ng.gain.setValueAtTime(bankPlayed ? 0.05 : 0.11, t);
            ng.gain.exponentialRampToValueAtTime(0.0008, t + 0.082);
            src.connect(bp);
            bp.connect(ng);
            ng.connect(dest);
            src.start(t);
            src.stop(t + 0.088);
        }
    }

    /** Heavy cyber-mutant Boss Roar (`boss_roar.m4a`) for Boss Spawn & Phase-2 Enrage! */
    public playBossRoar(enrage = false, pan?: number): void {
        if (this.muted || !this._ctx || !this._masterFilter) return;
        const t = this._ctx.currentTime;
        const postDest = this._destWithPan(this._limiter ?? this._ctx.destination, pan);
        if (enrage) {
            this._masterFilter.frequency.cancelScheduledValues(t);
            this._masterFilter.frequency.setValueAtTime(760, t);
            this._masterFilter.frequency.exponentialRampToValueAtTime(18000, t + 0.38);
        }
        const bankPlayed = this._bank.play(
            this._ctx,
            postDest,
            'boss_roar',
            enrage ? 0.84 : 0.72,
            enrage ? 1.07 : 0.94,
            0.03
        );
        const sub = this._ctx.createOscillator();
        const sg = this._ctx.createGain();
        sub.type = bankPlayed ? 'sine' : 'sawtooth';
        sub.frequency.setValueAtTime(enrage ? 104 : 88, t);
        sub.frequency.exponentialRampToValueAtTime(32, t + 0.54);
        sg.gain.setValueAtTime(bankPlayed ? (enrage ? 0.15 : 0.09) : 0.24, t);
        sg.gain.exponentialRampToValueAtTime(0.001, t + 0.58);
        sub.connect(sg);
        sg.connect(postDest);
        sub.start(t);
        sub.stop(t + 0.6);
    }

    /** Subtle ominous metallic boss charge/slam telegraph warning tone! */
    public playBossTelegraph(kind: 'charge' | 'slam' = 'charge', pan?: number): void {
        if (this.muted || !this._ctx || !this._masterFilter) return;
        const t = this._ctx.currentTime;
        const dest = this._destWithPan(this._masterFilter, pan);
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = kind === 'charge' ? 'sawtooth' : 'triangle';
        if (kind === 'charge') {
            osc.frequency.setValueAtTime(165, t);
            osc.frequency.exponentialRampToValueAtTime(325, t + 0.3);
        } else {
            osc.frequency.setValueAtTime(240, t);
            osc.frequency.exponentialRampToValueAtTime(125, t + 0.16);
            osc.frequency.exponentialRampToValueAtTime(360, t + 0.32);
        }
        g.gain.setValueAtTime(0.082, t);
        g.gain.exponentialRampToValueAtTime(0.0008, t + 0.34);
        osc.connect(g);
        g.connect(dest);
        osc.start(t);
        osc.stop(t + 0.36);
    }

    /** Rising electric cyber-noir synth surge when NEON OVERDRIVE ignites at 10× combo! */
    public playOverdriveIgnite(): void {
        if (this.muted || !this._ctx || !this._masterFilter) return;
        const t = this._ctx.currentTime;
        const postDest: AudioNode = this._limiter ?? this._ctx.destination;
        const sub = this._ctx.createOscillator();
        const sg = this._ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(112, t);
        sub.frequency.exponentialRampToValueAtTime(42, t + 0.24);
        sg.gain.setValueAtTime(0.18, t);
        sg.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
        sub.connect(sg);
        sg.connect(postDest);
        sub.start(t);
        sub.stop(t + 0.28);

        const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
        for (let i = 0; i < notes.length; i++) {
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = i % 2 === 0 ? 'sawtooth' : 'triangle';
            const st = t + i * 0.036;
            osc.frequency.setValueAtTime(notes[i], st);
            osc.frequency.exponentialRampToValueAtTime(notes[i] * 1.06, st + 0.24);
            g.gain.setValueAtTime(0.058, st);
            g.gain.exponentialRampToValueAtTime(0.0008, st + 0.28);
            osc.connect(g);
            g.connect(this._masterFilter);
            osc.start(st);
            osc.stop(st + 0.3);
        }
    }

    public playNova(): void {
        if (this.muted || !this._ctx || !this._masterFilter) return;
        if (this._bank.play(this._ctx, this._masterFilter, 'nova', 0.62, 1.0, 0.04)) {
            return;
        }
        const t = this._ctx.currentTime;
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(820, t);
        osc.frequency.exponentialRampToValueAtTime(62, t + 0.36);
        g.gain.setValueAtTime(0.24, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
        osc.connect(g);
        g.connect(this._masterFilter);
        osc.start(t);
        osc.stop(t + 0.42);
    }

    public playSoulSaved(pan?: number): void {
        if (this.muted || !this._ctx || !this._masterFilter) return;
        const dest = this._destWithPan(this._masterFilter, pan);
        if (this._bank.play(this._ctx, dest, 'soul_saved', 0.54, 1.0, 0.03)) {
            return;
        }
        [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
            if (!this._ctx || !this._masterFilter) return;
            const t = this._ctx.currentTime + idx * 0.055;
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(f, t);
            g.gain.setValueAtTime(0.13, t);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
            osc.connect(g);
            g.connect(dest);
            osc.start(t);
            osc.stop(t + 0.26);
        });
    }

    public playClank(pan?: number): void {
        if (this.muted || !this._ctx || !this._masterFilter) return;
        const dest = this._destWithPan(this._masterFilter, pan);
        if (this._bank.play(this._ctx, dest, 'shield', 0.44, 1.02, 0.08)) {
            return;
        }
        const t = this._ctx.currentTime;
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(220, t);
        osc.frequency.exponentialRampToValueAtTime(115, t + 0.055);
        g.gain.setValueAtTime(0.075, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
        osc.connect(g);
        g.connect(dest);
        osc.start(t);
        osc.stop(t + 0.07);
    }

    /** Crisp metallic Escape-from-Duckov / CS-grade Headshot Dink (high-clarity steel bell ping + crisp crack)! */
    public playHeadshotDink(pan?: number): void {
        if (this.muted || !this._ctx || !this._masterFilter) return;
        const t = this._ctx.currentTime;
        const dest = this._destWithPan(this._masterFilter, pan);
        const j = 0.97 + Math.random() * 0.06;

        const bell1 = this._ctx.createOscillator();
        const g1 = this._ctx.createGain();
        bell1.type = 'triangle';
        bell1.frequency.setValueAtTime(3420 * j, t);
        bell1.frequency.exponentialRampToValueAtTime(2740 * j, t + 0.085);
        g1.gain.setValueAtTime(0.145, t);
        g1.gain.exponentialRampToValueAtTime(0.0008, t + 0.095);
        bell1.connect(g1);
        g1.connect(dest);
        bell1.start(t);
        bell1.stop(t + 0.105);

        const bell2 = this._ctx.createOscillator();
        const g2 = this._ctx.createGain();
        bell2.type = 'sine';
        bell2.frequency.setValueAtTime(5180 * j, t + 0.008);
        bell2.frequency.exponentialRampToValueAtTime(4460 * j, t + 0.078);
        g2.gain.setValueAtTime(0.095, t + 0.008);
        g2.gain.exponentialRampToValueAtTime(0.0008, t + 0.09);
        bell2.connect(g2);
        g2.connect(dest);
        bell2.start(t + 0.008);
        bell2.stop(t + 0.098);
    }

    /** Crisp empty-magazine dry-fire hammer click! */
    public playDryFire(): void {
        if (this.muted || !this._ctx || !this._masterFilter) return;
        const t = this._ctx.currentTime;
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(1750, t);
        osc.frequency.exponentialRampToValueAtTime(620, t + 0.022);
        g.gain.setValueAtTime(0.082, t);
        g.gain.exponentialRampToValueAtTime(0.0008, t + 0.028);
        osc.connect(g);
        g.connect(this._masterFilter);
        osc.start(t);
        osc.stop(t + 0.032);
    }

    /** 3-stage tactical mechanical reload SFX + Gears/Duckov Perfect Reload golden harmonic lock! */
    public playReloadStage(stage: 'start' | 'mag_in' | 'complete' | 'perfect' | 'fumble'): void {
        if (this.muted || !this._ctx || !this._masterFilter) return;
        const t = this._ctx.currentTime;
        const dest = this._masterFilter;

        if (stage === 'start') {
            // Mag release click + slide drop
            const o = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            o.type = 'triangle';
            o.frequency.setValueAtTime(1180, t);
            o.frequency.exponentialRampToValueAtTime(460, t + 0.048);
            g.gain.setValueAtTime(0.075, t);
            g.gain.exponentialRampToValueAtTime(0.0008, t + 0.056);
            o.connect(g);
            g.connect(dest);
            o.start(t);
            o.stop(t + 0.06);
        } else if (stage === 'mag_in') {
            // Solid mag lock-in snap
            const o = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            o.type = 'square';
            o.frequency.setValueAtTime(520, t);
            o.frequency.exponentialRampToValueAtTime(1420, t + 0.035);
            g.gain.setValueAtTime(0.072, t);
            g.gain.exponentialRampToValueAtTime(0.0008, t + 0.045);
            o.connect(g);
            g.connect(dest);
            o.start(t);
            o.stop(t + 0.05);
        } else if (stage === 'fumble') {
            // Muted dull metallic clunk
            const o = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            o.type = 'sawtooth';
            o.frequency.setValueAtTime(250, t);
            o.frequency.exponentialRampToValueAtTime(115, t + 0.09);
            g.gain.setValueAtTime(0.078, t);
            g.gain.exponentialRampToValueAtTime(0.0008, t + 0.1);
            o.connect(g);
            g.connect(dest);
            o.start(t);
            o.stop(t + 0.11);
        } else {
            // Crisp steel bolt-rack slide lock ('complete' or 'perfect')
            const b1 = this._ctx.createOscillator();
            const bg1 = this._ctx.createGain();
            b1.type = 'triangle';
            b1.frequency.setValueAtTime(1480, t);
            b1.frequency.exponentialRampToValueAtTime(2680, t + 0.036);
            bg1.gain.setValueAtTime(0.095, t);
            bg1.gain.exponentialRampToValueAtTime(0.0008, t + 0.046);
            b1.connect(bg1);
            bg1.connect(dest);
            b1.start(t);
            b1.stop(t + 0.052);

            const b2 = this._ctx.createOscillator();
            const bg2 = this._ctx.createGain();
            b2.type = 'square';
            b2.frequency.setValueAtTime(2150, t + 0.042);
            b2.frequency.exponentialRampToValueAtTime(1620, t + 0.082);
            bg2.gain.setValueAtTime(0.072, t + 0.042);
            bg2.gain.exponentialRampToValueAtTime(0.0008, t + 0.09);
            b2.connect(bg2);
            bg2.connect(dest);
            b2.start(t + 0.042);
            b2.stop(t + 0.098);

            if (stage === 'perfect') {
                const notes = [880, 1318.5, 1760];
                for (let i = 0; i < notes.length; i++) {
                    const ch = this._ctx.createOscillator();
                    const cg = this._ctx.createGain();
                    ch.type = 'sine';
                    const st = t + 0.03 + i * 0.032;
                    ch.frequency.setValueAtTime(notes[i], st);
                    cg.gain.setValueAtTime(0.085, st);
                    cg.gain.exponentialRampToValueAtTime(0.0008, st + 0.18);
                    ch.connect(cg);
                    cg.connect(dest);
                    ch.start(st);
                    ch.stop(st + 0.19);
                }
            }
        }
    }

    /** Tactile Extraction Loot Bag pickup chime (scales with tech / mod / relic rarity)! */
    public playLootPickup(tier: ZrLootTier): void {
        if (this.muted || !this._ctx || !this._masterFilter) return;
        const t = this._ctx.currentTime;
        const notes = tier === 'relic' ? [659.25, 987.77, 1318.51, 1760] : tier === 'mod' ? [587.33, 880, 1174.66] : [523.25, 783.99];
        for (let i = 0; i < notes.length; i++) {
            const osc = this._ctx.createOscillator();
            const g = this._ctx.createGain();
            osc.type = i === 0 ? 'triangle' : 'sine';
            const st = t + i * 0.035;
            osc.frequency.setValueAtTime(notes[i], st);
            g.gain.setValueAtTime(tier === 'relic' ? 0.095 : 0.072, st);
            g.gain.exponentialRampToValueAtTime(0.0008, st + 0.15);
            osc.connect(g);
            g.connect(this._masterFilter);
            osc.start(st);
            osc.stop(st + 0.16);
        }
    }

    /** Subtle damp asphalt tactical boot footstep! */
    public playFootstep(sprinting: boolean): void {
        if (this.muted || !this._ctx || !this._masterFilter || !this._noiseBuf) return;
        const t = this._ctx.currentTime;
        const src = this._ctx.createBufferSource();
        src.buffer = this._noiseBuf;
        const bp = this._ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(sprinting ? 1150 : 780, t);
        bp.Q.value = 1.4;
        const g = this._ctx.createGain();
        g.gain.setValueAtTime(sprinting ? 0.036 : 0.02, t);
        g.gain.exponentialRampToValueAtTime(0.0006, t + 0.042);
        src.connect(bp);
        bp.connect(g);
        g.connect(this._masterFilter);
        src.start(t);
        src.stop(t + 0.048);
    }
}
