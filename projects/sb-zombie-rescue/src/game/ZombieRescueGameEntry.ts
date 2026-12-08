import { BaseGameEntry } from '../framework/core/BaseGameEntry';
import { IPlatformAdapter } from '../framework/interfaces/IPlatformAdapter';
import { DynamicBgmEngine } from '../framework/mvp/DynamicBgmEngine';
import { GamepadPoller } from '../framework/mvp/GamepadHelper';
import { ProfileStore } from '../framework/mvp/ProfileStore';
import { GlbInstance, Scene3DHelper } from '../framework/mvp/Scene3DHelper';
import { createDefaultGameSettings, GameSettingsData, SettingsStore } from '../framework/mvp/Stage3Systems';
import {
    CommercialPrefsData,
    CommercialPrefsStore,
    createCommercialBridge,
    createDefaultCommercialPrefs,
    KEYBIND_PRESET_ORDER,
    KEYBIND_PRESETS,
    LeaderboardStore,
    tLoc,
} from '../framework/mvp/Stage6Commercial';
import {
    DamageArcTracker,
    formatWeeklyMedalLabel,
    getZrWeeklyCup,
    WeeklyMedalRank,
} from '../framework/mvp/Stage9Endgame';
import {
    createDefaultCustomRun,
    CUSTOM_DMG_MULTS,
    CUSTOM_HP_MULTS,
    CUSTOM_SPD_MULTS,
    CustomRunConfig,
    decodeCustomCode,
    encodeCustomCode,
    getCodexMastery,
    randomizeCustomSeed,
    ZR_CODEX,
    ZR_RELICS,
    ZrRelicId,
} from '../framework/mvp/Stage10Content';
import {
    locName,
    locShort,
    ONBOARDING_REWARD_CREDITS,
    OnboardingTracker,
    ZR_DRILL_SPIN_CHARGE_DEG,
    ZR_DRILL_SPIN_IDLE_DEG,
    ZR_EN_MAP,
    ZR_LOW_HP_PULSE_RATIO,
    ZR_TUTORIAL_STEPS,
} from '../framework/mvp/Stage11Polish';
import {
    advanceDailyBounty,
    claimDailyBounty,
    claimSeasonTier,
    computeGhostSplitDelta,
    createDevParGhost,
    decodeGhostCode,
    encodeGhostCode,
    getDailyBounties,
    getSeasonTier,
    getSeasonTitleLabel,
    getSeasonTitleSpec,
    getUnclaimedSeasonCount,
    GHOST_FLAG_AIR_OR_DASH,
    GHOST_FLAG_FIRING,
    GHOST_FLAG_HOOK_OR_NOVA,
    GhostPlayback,
    GhostRecorder as SocialGhostRecorder,
    grantSeasonXp,
    normalizeSeasonState,
    resolveActiveGhost,
    SEASON_NAME_EN,
    SEASON_NAME_ZH,
    SEASON_PASS_TIERS,
    SeasonPassState,
} from '../framework/mvp/Stage12Social';
import {
    EncounterEventSpec,
    formatBriefingTitle,
    getBriefingForStage,
    getNextUncollectedIntel,
    isTrueEndingUnlocked,
    pickEncounterEvent,
    RadioBriefingSpec,
    TRUE_ENDING_REWARD_CREDITS,
    ZR_INTEL_TAPES,
} from '../framework/mvp/Stage13Campaign';
import { StageViewport } from '../framework/mvp/StageViewport';
import {
    chamferPath,
    easeOutBack,
    skewPlatePath,
    UiButtonSpring,
    UiFeedbackState,
    UiIconAtlas,
    UiIcons,
    UiKit,
    UiMicroAudio,
    UiRarityTier,
} from '../framework/mvp/UiKit';
import { VfxDraw } from '../framework/mvp/VfxDraw';
import {
    createDefaultZrProfile,
    getZrUpgradeCost,
    grantZrAchievement,
    ZR_ACHIEVEMENTS,
    ZR_BOONS,
    ZR_CONTRACTS,
    ZR_DISTRICTS,
    ZR_EVOLUTIONS,
    ZR_OPERATORS,
    ZR_PROFILE_KEY,
    ZR_PROFILE_VERSION,
    ZR_SKINS,
    ZR_UPGRADES,
    ZR_WEAPON_BRANCHES,
    ZR_WEAPON_ORDER,
    ZR_WEAPONS,
    ZrAchievementId,
    ZrAchievementSpec,
    ZrBoonArchetype,
    ZrBoonId,
    ZrBossVariant,
    ZrBranchSlot,
    ZrContractId,
    ZrOperatorId,
    ZrProfileData,
    ZrSkinId,
    ZrUpgradeId,
    ZrWeaponId,
} from './ZombieRescueConfig';
import { BIOME_META, ZR_MUTATORS } from './ZombieRescueGenerator';
import {
    ZombieEntity,
    ZombieKind,
    ZombieRescueAudio,
    ZombieRescueModel,
    ZrBgmMode,
    ZR_ACID_ARM_SEC,
    ZR_ACTIVE_RELOAD_MAX,
    ZR_ACTIVE_RELOAD_MIN,
    ZR_BLINK_TELEGRAPH_SEC,
    ZR_BOMBER_FUSE_SEC,
    ZR_BOSS_SPIT_WINDUP_SEC,
    ZR_COMBO_WINDOW_SEC,
    ZR_EXTRACT_RADIUS,
    ZR_EXTRACT_X,
    ZR_EXTRACT_Z,
    ZR_FIXED_DT,
    ZR_FLASH_DRAW_SEC,
    ZR_LOOT_EXTRACT_MULT,
    ZR_MAX_FRAME_DT,
    ZR_MELEE_WINDUP_STD_SEC,
    ZR_WORLD_HALF_X,
} from './ZombieRescueModel';

const ZR_BOON_DESC_EN: Record<ZrBoonId, string> = {
    zero_coll_crit: '<15% collateral: +35% crit chance & crit dmg',
    pierce_round: 'Shots pierce +1 extra zombie in a line',
    rubber_ricochet: '0 car collateral; bounces to nearest foe (9m)',
    nova_chain: '[E] Nova +35% radius, refunds +2 Soul/kill',
    soul_magnet: '+55% Soul rescue speed & +1 Soul per kill',
    frost_nova: '[E] Nova chills all zombies -45% spd (3.5s)',
    fire_rate_up: '+22% dual-gun fire rate & rapid combo ramp',
    dash_barrage: '[F] Dash fires 6 homing bolts (0 collateral)',
    crit_boom: 'Crits detonate a 2.8m fiery splash burst',
    reckless_fury: 'Per 10% collateral: +12% dmg & +6% move spd',
    vamp_combo: 'Every 10 combo hits restores +9 HP',
    vital_shield: '+30 Max HP & immediately heal +35 HP',
};

const W = StageViewport.WIDTH;
const H = StageViewport.HEIGHT;

// Diagonal isometric camera constants matching 00:12 @TSB_Phil exact road angle (top-left -> bottom-right)!
const CAM_OFFSET_X = 7.4;
const CAM_OFFSET_Y = 15.6;
const CAM_OFFSET_Z = 14.0;
const CAM_YAW_RAD = Math.atan2(CAM_OFFSET_X, CAM_OFFSET_Z);
const CAM_COS = Math.cos(CAM_YAW_RAD);
const CAM_SIN = Math.sin(CAM_YAW_RAD);
const BASE_FOV = 44;

const MAX_BULLET_POOL = 56;
const MAX_SPLAT_POOL = 72;
const MAX_SPARK_POOL = 84;
const MAX_STARBURST_POOL = 36;
const MAX_SHELL_POOL = 56;
const MAX_RING_POOL = 12;
const MAX_WISP_POOL = 24;
const MAX_BLAST_POOL = 8;
const MAX_GHOST_POOL = 18;
const MAX_DASH_SILHOUETTES = 4;
const MAX_HITFLASH_POOL = 18;
const MAX_DYING_ZOMBIES = 16;
const MAX_AMBIENT_MOTES = 22;
const MAX_RAIN_STREAKS = 28;
const MAX_ARC_BOLTS = 28;
const MAX_BEAM_TRACERS = 12;
const MAX_BLINK_SIGILS = 6;

// Trauma² smooth multi-frequency camera shake weights (trauma in [0, 1], squared response!)
const TRAUMA_SHOT_REVOLVER = 0.18;
const TRAUMA_SHOT_SHOTGUN = 0.24;
const TRAUMA_SHOT_PLASMA = 0.26;
const TRAUMA_MULTIKILL = 0.28;
const TRAUMA_HURT = 0.48;
const TRAUMA_EXPLOSION = 0.68;
const TRAUMA_BOSS_SLAM = 0.78;
const TRAUMA_NOVA = 0.86;
const TRAUMA_BOSS_MAJOR = 0.94;
const TRAUMA_DECAY = 1.65;
const TRAUMA_WORLD_AMP = 0.56;

type ZrPhase = 'title' | 'play' | 'boon' | 'event' | 'district_clear' | 'pause' | 'result';

interface HeroVisual {
    root: Laya.Sprite3D;
    fallbackRoot: Laya.Sprite3D;
    matCoat: Laya.BlinnPhongMaterial;
    matHood: Laya.BlinnPhongMaterial;
    legL: Laya.Sprite3D;
    legR: Laya.Sprite3D;
    glb: GlbInstance | null;
    flashL: Laya.Sprite3D;
    flashR: Laya.Sprite3D;
    muzzleLight: Laya.PointLightCom;
    hurtFlashState: 0 | 1 | 2 | 3; // 0=normal, 1=hurt white, 2=hurt crimson/gold, 3=dash phase cloak
    aimLaser: Laya.Sprite3D;
    aimDot: Laya.Sprite3D;
    laserMat: Laya.UnlitMaterial;
    appliedSkinId: ZrSkinId | null;
}

interface ZombieVisual {
    kind: ZombieKind;
    root: Laya.Sprite3D;
    fallbackRoot: Laya.Sprite3D;
    fallbackMat: Laya.BlinnPhongMaterial;
    baseHex: string;
    legL: Laya.Sprite3D;
    legR: Laya.Sprite3D;
    glb: GlbInstance | null;
    shadowNode: Laya.Sprite3D;
    shieldNode: Laya.Sprite3D | null;
    barrelNode: Laya.Sprite3D | null;
    barrelRenderer: Laya.MeshRenderer | null;
    barrelFlashState: 0 | 1 | 2;
    fuseRing: Laya.Sprite3D | null;
    scale: number;
    flashPhase: 0 | 1 | 2 | 3 | 4 | 5; // 0=normal, 1=white, 2=gold, 3=chilled, 4=amber melee windup, 5=crimson melee strike
}

interface HitFlashPoolItem {
    node: Laya.Sprite3D;
    renderer: Laya.MeshRenderer;
    active: boolean;
    baseS: number;
    life: number;
    maxLife: number;
}

interface DyingZombieVisual {
    rig: ZombieVisual;
    zombieKind: ZombieKind;
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    yawDeg: number;
    fallAxisX: number;
    fallAxisZ: number;
    life: number;
    maxLife: number;
    crit: boolean;
    overkill: boolean;
    spinZ: number;
    splatDropsLeft: number;
    splatTimer: number;
    bowledIds: number[];
    rockedCar: boolean;
}

interface ShellPoolItem {
    node: Laya.Sprite3D;
    renderer: Laya.MeshRenderer | null;
    scaleMult: number;
    active: boolean;
    bounced: boolean;
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    rx: number;
    ry: number;
    vrx: number;
    vry: number;
    life: number;
    maxLife: number;
}

interface RingPoolItem {
    node: Laya.Sprite3D;
    renderer: Laya.MeshRenderer;
    active: boolean;
    r0: number;
    r1: number;
    life: number;
    maxLife: number;
}

interface WispPoolItem {
    node: Laya.Sprite3D;
    active: boolean;
    sx: number;
    sy: number;
    sz: number;
    peakY: number;
    t: number;
    dur: number;
}

interface BlastPoolItem {
    node: Laya.Sprite3D;
    coreNode: Laya.Sprite3D;
    renderer: Laya.MeshRenderer | null;
    active: boolean;
    maxR: number;
    life: number;
    maxLife: number;
}

interface GhostPoolItem {
    node: Laya.Sprite3D;
    renderer: Laya.MeshRenderer;
    active: boolean;
    baseS: number;
    endS: number;
    vy: number;
    y: number;
    x: number;
    z: number;
    life: number;
    maxLife: number;
}

interface DashSilhouetteItem {
    root: Laya.Sprite3D;
    mat: Laya.UnlitMaterial;
    active: boolean;
    life: number;
    maxLife: number;
    r: number;
    g: number;
    b: number;
}

interface StreetLampSlot {
    light: Laya.PointLightCom | null;
    bulbMat: Laya.UnlitMaterial;
    poolMat: Laya.UnlitMaterial;
    x: number;
    z: number;
    flickers: boolean;
    phase: number;
    baseIntensity: number;
    baseR: number;
    baseG: number;
    baseB: number;
}

interface DynamicLightSlot {
    node: Laya.Sprite3D;
    light: Laya.PointLightCom;
    life: number;
    maxLife: number;
    peakIntensity: number;
    range: number;
}

interface RainStreakSlot {
    node: Laya.Sprite3D;
    ox: number;
    y: number;
    oz: number;
    spd: number;
}

interface CarVisualSlot {
    group: Laya.Sprite3D;
    fallback: Laya.Sprite3D;
    lightsNode: Laya.Sprite3D;
    hazardNode: Laya.Sprite3D;
    headlightNode: Laya.Sprite3D | null;
    headlightMat: Laya.UnlitMaterial | null;
    damageHits: number;
    x: number;
    z: number;
    sx: number;
    rotY: number;
    carBounceTimer: number;
    bounceAmp: number;
    tiltDirX: number;
    tiltDirZ: number;
    hazardTimer: number;
}

interface AmbientMote {
    node: Laya.Sprite3D;
    baseX: number;
    baseY: number;
    baseZ: number;
    speed: number;
    phase: number;
}

type SplatKind = 'blood' | 'ichor' | 'void' | 'frost' | 'scorch';

interface SplatPoolItem {
    node: Laya.Sprite3D;
    renderer: Laya.MeshRenderer | null;
    active: boolean;
    life: number;
    maxLife: number;
    sx: number;
    sz: number;
}

interface SparkPoolItem {
    node: Laya.Sprite3D;
    active: boolean;
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    life: number;
    maxLife: number;
}

interface DamageStarburst {
    active: boolean;
    wx: number;
    wy: number;
    wz: number;
    vx: number;
    vz: number;
    text: string;
    crit: boolean;
    kill: boolean;
    isTextTag: boolean;
    color: string;
    life: number;
    maxLife: number;
}

interface ArcBolt2D {
    active: boolean;
    x1: number;
    z1: number;
    x2: number;
    z2: number;
    life: number;
    maxLife: number;
    seed: number;
}

interface BeamTracer2D {
    active: boolean;
    x1: number;
    z1: number;
    x2: number;
    z2: number;
    life: number;
    maxLife: number;
    kind: 'cryo' | 'arc';
}

interface AcidPoolVisual {
    root: Laya.Sprite3D;
    pool: Laya.Sprite3D;
    reticleOuter: Laya.Sprite3D;
    reticleInner: Laya.Sprite3D;
    wasArming: boolean;
}

interface HitAggregateEntry {
    dmg: number;
    x: number;
    z: number;
    knockX: number;
    knockZ: number;
    crit: boolean;
    kill: boolean;
    overkill: boolean;
    headshot: boolean;
    zombieKind: ZombieKind;
}

// Cyber-Noir Street Comic Palette (Ruiner × Hotline Miami × Hades)
const NOIR_INK = '#09070F';
const NOIR_INK_ALT = '#140E1E';
const NOIR_SHADOW = '#020105';
const NOIR_CRIMSON = '#FF1E56';
const NOIR_CRIMSON_DARK = '#4A081C';
const NOIR_AMBER = '#FFB800';
const NOIR_AMBER_DARK = '#3B2502';
const NOIR_WHITE = '#FFFFFF';
const NOIR_DIM = '#362845';
const NOIR_CHROME = '#3E3252';
const NOIR_SKEW = 8;

// Mobile Right-Thumb Ergonomic Arc Layout (oversized >= 68x68 primary controls + top utility strip!)
const TOUCH_DASH_CX = W - 158;
const TOUCH_DASH_CY = H - 76;
const TOUCH_DASH_R = 39; // 78x78 virtual px
const TOUCH_NOVA_CX = W - 66;
const TOUCH_NOVA_CY = H - 118;
const TOUCH_NOVA_R = 40; // 80x80 virtual px
const TOUCH_RELOAD_CX = W - 238;
const TOUCH_RELOAD_CY = H - 64;
const TOUCH_RELOAD_R = 28;
const TOUCH_STRIP_Y = H - 206;
const TOUCH_STRIP_W = 54;
const TOUCH_STRIP_H = 44;
const TOUCH_STRIP_GAP = 8;
const TOUCH_STRIP_X0 = W - 260;

// Duckov Bottom Corner Tactical Plates (cleanly flanking bottom-left back button [0..64] & bottom-center hotbar [370..878])
const LOOT_PLATE_X = 76;
const LOOT_PLATE_Y = H - 72;
const LOOT_PLATE_W = 248;
const LOOT_PLATE_H = 56;
const RELOAD_PLATE_X = W - 266;
const RELOAD_PLATE_Y = H - 78;
const RELOAD_PLATE_W = 246;
const RELOAD_PLATE_H = 62;

const SOUND_CX = W - 82;
const SOUND_CY = 34;
const PAUSE_CX = W - 36;
const PAUSE_CY = 34;
// Bottom-Center Slanted Parallelogram Hotbar (Weapon + Soul + 5 Action Tiles)
const HOTBAR_Y = H - 64;
const HOTBAR_H = 48;
const BRANCH_BTN_X = 370;
const BRANCH_BTN_W = 118;
const SOUL_TILE_X = 498;
const SOUL_TILE_W = 66;
const SOUL_ORB_X = SOUL_TILE_X + SOUL_TILE_W * 0.5;
const SOUL_ORB_Y = HOTBAR_Y + HOTBAR_H * 0.5;
const SKILL_W = 54;
const SKILL_GAP = 8;
const SKILL_ROW_X0 = 576;
const SKILL_ROW_CY = HOTBAR_Y + HOTBAR_H * 0.5;
const SKILL_F_X = SKILL_ROW_X0 + SKILL_W * 0.5;
const SKILL_F_Y = SKILL_ROW_CY;
const SKILL_E_X = SKILL_ROW_X0 + (SKILL_W + SKILL_GAP) * 1 + SKILL_W * 0.5;
const SKILL_E_Y = SKILL_ROW_CY;
const SKILL_Q_X = SKILL_ROW_X0 + (SKILL_W + SKILL_GAP) * 2 + SKILL_W * 0.5;
const SKILL_Q_Y = SKILL_ROW_CY;
const SKILL_R_X = SKILL_ROW_X0 + (SKILL_W + SKILL_GAP) * 3 + SKILL_W * 0.5;
const SKILL_R_Y = SKILL_ROW_CY;
const SKILL_G_X = SKILL_ROW_X0 + (SKILL_W + SKILL_GAP) * 4 + SKILL_W * 0.5;
const SKILL_G_Y = SKILL_ROW_CY;
const OVERTIME_BTN_X = W * 0.5 - 68;
const OVERTIME_BTN_Y = 58;
const OVERTIME_BTN_W = 136;
const OVERTIME_BTN_H = 28;
// Title Screen Top-Right Icon Buttons
const TITLE_ARMORY_CX = W - 84;
const TITLE_ARMORY_CY = 38;
const TITLE_SOUND_CX = W - 38;
const TITLE_SOUND_CY = 38;

/**
 * Sustainable Single-Player 3D Edition of Video #3 (00:12 @TSB_Phil):
 * 《暗夜街区双枪 / Midnight Rescue》
 *
 * Adds:
 * - 5 escalating Midnight Districts + dynamic twilight lighting palette
 * - Safe House persistent meta progression (4 unlockable Akimbo weapons + 4 permanent upgrades)
 * - In-run 3-choice Soul Boon roguelite drafting (12 boons across 4 synergies)
 * - Bomber & Riot Shield zombie visual attachments (zero GLB bloat)
 * - Risk-Reward Extraction Circle + 30s Blood-Moon VIP Overtime (1.8x Insurance Payout)
 */
export class ZombieRescueGameEntry extends BaseGameEntry {
    private _scene!: Laya.Scene3D;
    private _camera!: Laya.Camera;
    private _moonLight!: Laya.DirectionLightCom;
    private _vp!: StageViewport;
    private _hud!: Laya.Sprite;

    private readonly _model = new ZombieRescueModel();
    private readonly _sfx = new ZombieRescueAudio();
    private readonly _bgm = new DynamicBgmEngine('midnight_noir');
    private readonly _ui = new UiFeedbackState();
    private readonly _uiSfx = new UiMicroAudio();
    private _profile: ZrProfileData = createDefaultZrProfile();
    private _payoutBanked = false;

    // Tripo + Blender 4.2 GLB prefabs
    private _heroPrefab: Laya.Prefab | null = null;
    private _zombiePrefab: Laya.Prefab | null = null;
    private _brutePrefab: Laya.Prefab | null = null;
    private _suvPrefab: Laya.Prefab | null = null;
    private _barricadePrefab: Laya.Prefab | null = null;
    private _cyberLampPrefab: Laya.Prefab | null = null;
    private _cryoPrefab: Laya.Prefab | null = null;
    private _chakramPrefab: Laya.Prefab | null = null;
    private readonly _bossPrefabs: Partial<Record<ZrBossVariant, Laya.Prefab>> = {};
    private _heroCryoMount: Laya.Sprite3D | null = null;
    private _heroChakramMount: Laya.Sprite3D | null = null;
    private readonly _chakramBulletNodes: Laya.Sprite3D[] = [];
    private readonly _zombiePool: Partial<Record<ZombieKind, ZombieVisual[]>> = {};
    private readonly _streetLampFallbacks: Laya.Sprite3D[] = [];
    private readonly _streetLampHolders: Array<{ holder: Laya.Sprite3D; rotY: number }> = [];
    private readonly _fireSlickNodes: Laya.Sprite3D[] = [];
    private readonly _carAlarmOuterNodes: Laya.Sprite3D[] = [];
    private readonly _carAlarmSonarNodes: Laya.Sprite3D[] = [];

    private _heroVis!: HeroVisual;
    private _heroOverdriveHalo!: Laya.Sprite3D;
    private _streetPropRoot!: Laya.Sprite3D;
    private _suburbanDecorRoot!: Laya.Sprite3D;
    private _novaRingNode!: Laya.Sprite3D;
    private _extractRingNode!: Laya.Sprite3D;
    private readonly _carSlots: CarVisualSlot[] = [];
    private readonly _streetLamps: StreetLampSlot[] = [];
    private readonly _dynLights: DynamicLightSlot[] = [];
    private readonly _ambientMotes: AmbientMote[] = [];
    private readonly _rainStreaks: RainStreakSlot[] = [];
    private readonly _zombieVis = new Map<number, ZombieVisual>();
    private readonly _soulNodes = new Map<number, Laya.Sprite3D>();
    private readonly _lootNodes = new Map<number, Laya.Sprite3D>();
    private readonly _barrelNodes = new Map<number, Laya.Sprite3D>();
    private readonly _empNodes = new Map<number, { root: Laya.Sprite3D; beacon: Laya.Sprite3D }>();
    private readonly _genNodes = new Map<
        number,
        { root: Laya.Sprite3D; ring: Laya.Sprite3D; capRenderer: Laya.MeshRenderer | null; wasHacked: boolean }
    >();
    private readonly _gadgetNodes = new Map<number, { root: Laya.Sprite3D; head: Laya.Sprite3D }>();
    private readonly _acidNodes = new Map<number, AcidPoolVisual>();
    private readonly _hiveNodes = new Map<
        number,
        { root: Laya.Sprite3D; coreRenderer: Laya.MeshRenderer | null; flashing: boolean }
    >();
    private _crateNode!: Laya.Sprite3D;
    private _wingmanNode!: { root: Laya.Sprite3D; ring: Laya.Sprite3D };
    private _convoyNode!: { root: Laya.Sprite3D; halo: Laya.Sprite3D; lightL: Laya.Sprite3D; lightR: Laya.Sprite3D };
    private _bossVis!: {
        root: Laya.Sprite3D;
        body: Laya.Sprite3D;
        glbHolder: Laya.Sprite3D;
        glb: GlbInstance | null;
        activeVariant: ZrBossVariant | null;
        flashState: 0 | 1 | 2;
        armorMat: Laya.BlinnPhongMaterial;
        lastArmorHex: string;
        chargeLane: Laya.Sprite3D;
        chargeLaneMat: Laya.UnlitMaterial;
        chargeRailMat: Laya.UnlitMaterial;
        chargeChevrons: Laya.Sprite3D[];
        chargeChevronMat: Laya.UnlitMaterial;
        slamRing: Laya.Sprite3D;
        slamOuterRing: Laya.Sprite3D;
        slamOuterMat: Laya.UnlitMaterial;
        slamInnerMat: Laya.UnlitMaterial;
        phase2AuraRing: Laya.Sprite3D;
        phase2AuraMat: Laya.UnlitMaterial;
        phase2CoreGlow: Laya.Sprite3D;
        phase2CoreMat: Laya.UnlitMaterial;
        phase2EmissiveActive: boolean;
    };
    private readonly _spitTelegraphs: Array<{
        root: Laya.Sprite3D;
        outer: Laya.Sprite3D;
        inner: Laya.Sprite3D;
    }> = [];

    // Zero-GC 3D & 2D VFX pools
    private readonly _bulletPool: Laya.Sprite3D[] = [];
    private readonly _bulletRenderers: Laya.MeshRenderer[] = [];
    private readonly _splatPool: SplatPoolItem[] = [];
    private readonly _sparkPool: SparkPoolItem[] = [];
    private readonly _sparkRenderers: Laya.MeshRenderer[] = [];
    private readonly _starbursts: DamageStarburst[] = [];
    private readonly _shellPool: ShellPoolItem[] = [];
    private readonly _ringPool: RingPoolItem[] = [];
    private readonly _wispPool: WispPoolItem[] = [];
    private readonly _blastPool: BlastPoolItem[] = [];
    private readonly _ghostPool: GhostPoolItem[] = [];
    private readonly _dashSilhouettes: DashSilhouetteItem[] = [];
    private readonly _hitFlashPool: HitFlashPoolItem[] = [];
    private readonly _dyingZombies: DyingZombieVisual[] = [];
    private readonly _arcBolts: ArcBolt2D[] = [];
    private readonly _beamTracers: BeamTracer2D[] = [];
    private readonly _blinkSigils: Array<{
        root: Laya.Sprite3D;
        outer: Laya.Sprite3D;
        inner: Laya.Sprite3D;
        outerMat: Laya.UnlitMaterial;
        innerMat: Laya.UnlitMaterial;
    }> = [];
    private readonly _hitAggPool: HitAggregateEntry[] = [];
    private readonly _hitAggMap = new Map<number, HitAggregateEntry>();
    private _arcCursor = 0;
    private _beamTracerCursor = 0;
    private _splatCursor = 0;
    private _sparkCursor = 0;
    private _shellCursor = 0;
    private _ringCursor = 0;
    private _wispCursor = 0;
    private _blastCursor = 0;
    private _ghostCursor = 0;
    private _dashSilhouetteCursor = 0;
    private _hitFlashCursor = 0;

    // Shared materials (procedural alpha/additive decals + unlit VFX)
    private _matShadow!: Laya.UnlitMaterial;
    private _matCharShadow!: Laya.UnlitMaterial;
    private _matLightPool!: Laya.UnlitMaterial;
    private _matHitWhite!: Laya.UnlitMaterial;
    private _matHitYellow!: Laya.UnlitMaterial;
    private _matHitEmber!: Laya.UnlitMaterial;
    private _matHitCrimson!: Laya.UnlitMaterial;
    private _matPhaseCloak!: Laya.UnlitMaterial;
    private _matMeleeAmber!: Laya.UnlitMaterial;
    private _matBullet!: Laya.UnlitMaterial;
    private _matBulletCrit!: Laya.UnlitMaterial;
    private _matBulletOverdrive!: Laya.UnlitMaterial;
    private _matOverdriveHalo!: Laya.UnlitMaterial;
    private _matRingOverdrive!: Laya.UnlitMaterial;
    private _matShellRed!: Laya.UnlitMaterial;
    private _matSoul!: Laya.UnlitMaterial;
    private _matSoulVip!: Laya.UnlitMaterial;
    private _matLootTech!: Laya.UnlitMaterial;
    private _matLootMod!: Laya.UnlitMaterial;
    private _matLootRelic!: Laya.UnlitMaterial;
    private _matLootSatchel!: Laya.BlinnPhongMaterial;
    private _matSoulBeacon!: Laya.UnlitMaterial;
    private _matSoulBeaconVip!: Laya.UnlitMaterial;
    private _matSoulRing!: Laya.UnlitMaterial;
    private _matSoulRingVip!: Laya.UnlitMaterial;
    private _matExtractRing!: Laya.UnlitMaterial;
    private _matSplatBlood!: Laya.UnlitMaterial;
    private _matSplatIchor!: Laya.UnlitMaterial;
    private _matSplatVoid!: Laya.UnlitMaterial;
    private _matSplatFrost!: Laya.UnlitMaterial;
    private _matSplatScorch!: Laya.UnlitMaterial;
    private _matSparkCyan!: Laya.UnlitMaterial;
    private _matSparkBlue!: Laya.UnlitMaterial;
    private _matSparkEmber!: Laya.UnlitMaterial;
    private _matSparkPlasma!: Laya.UnlitMaterial;
    private _matShellBrass!: Laya.UnlitMaterial;
    private _matRingHit!: Laya.UnlitMaterial;
    private _matRingKill!: Laya.UnlitMaterial;
    private _matRingCrit!: Laya.UnlitMaterial;
    private _matRingShield!: Laya.UnlitMaterial;
    private _matRingBomber!: Laya.UnlitMaterial;
    private _matRingBrute!: Laya.UnlitMaterial;
    private _matHitStarWhite!: Laya.UnlitMaterial;
    private _matHitStarGold!: Laya.UnlitMaterial;
    private _matHitStarBlue!: Laya.UnlitMaterial;
    private _matBlastFire!: Laya.UnlitMaterial;
    private _matBlastPlasma!: Laya.UnlitMaterial;
    private _matBlastCryo!: Laya.UnlitMaterial;
    private _matChilled!: Laya.BlinnPhongMaterial;
    private _matGhostDash!: Laya.UnlitMaterial;
    private _matDustPuff!: Laya.UnlitMaterial;
    private _matSmokePuff!: Laya.UnlitMaterial;
    private _matBarrel!: Laya.UnlitMaterial;
    private _matRiotShield!: Laya.UnlitMaterial;
    private _matAcidPool!: Laya.UnlitMaterial;
    private _matRingSpitter!: Laya.UnlitMaterial;
    private _matRingHowler!: Laya.UnlitMaterial;
    private _matNeonSpillCyan!: Laya.UnlitMaterial;
    private _matNeonSpillCrimson!: Laya.UnlitMaterial;
    private _matNeonSpillAmber!: Laya.UnlitMaterial;
    private _matRainStreak!: Laya.UnlitMaterial;
    private _texLightPool!: Laya.Texture2D | null;
    private _texHeadlightCone!: Laya.Texture2D | null;
    private _texSoftDisc!: Laya.Texture2D | null;
    private _matRoof!: Laya.BlinnPhongMaterial;
    private _matSidewalk!: Laya.BlinnPhongMaterial;
    private _matGarage!: Laya.BlinnPhongMaterial;
    private _matPorchGlow!: Laya.UnlitMaterial;
    private _matTire!: Laya.BlinnPhongMaterial;
    private _matGlass!: Laya.BlinnPhongMaterial;
    private _texHollowRing!: Laya.Texture2D | null;
    // Hoisted static materials & per-archetype PBR caches (ZERO per-wave/restart GPU material leaks!)
    private readonly _zombieKindGlbMats: Partial<Record<ZombieKind, Laya.Material>> = {};
    private readonly _litMatCache = new Map<string, Laya.BlinnPhongMaterial>();
    private readonly _unlitMatCache = new Map<string, Laya.UnlitMaterial>();
    private readonly _carHeadlightMats: Laya.UnlitMaterial[] = [];
    private readonly _colorCache = new Map<string, Laya.Color>();
    private _colSpitLime!: Laya.Color;
    private _colBossCrimson!: Laya.Color;
    private _matFuelBarrelRed!: Laya.BlinnPhongMaterial;
    private _matFuelBarrelWarn!: Laya.UnlitMaterial;
    private _matEmpBox!: Laya.BlinnPhongMaterial;
    private _matEmpCoil!: Laya.UnlitMaterial;
    private _matGenBody!: Laya.BlinnPhongMaterial;
    private _matGenCapIdle!: Laya.UnlitMaterial;
    private _matGenCapHacked!: Laya.UnlitMaterial;
    private _matGenRing!: Laya.UnlitMaterial;
    private _matHiveShell!: Laya.BlinnPhongMaterial;
    private _matHiveCore!: Laya.UnlitMaterial;
    private _matGadgetBase!: Laya.BlinnPhongMaterial;
    private _matGadgetCyan!: Laya.UnlitMaterial;
    private _matGadgetIce!: Laya.UnlitMaterial;
    private _matGadgetIceRing!: Laya.UnlitMaterial;
    private _matZombieSkin!: Laya.BlinnPhongMaterial;
    private _matSpitterSac!: Laya.UnlitMaterial;
    private _matHowlerCrest!: Laya.UnlitMaterial;
    private _matStalkerBlade!: Laya.UnlitMaterial;
    private _matPropRedCross!: Laya.UnlitMaterial;
    private _matPropNeonCyan!: Laya.UnlitMaterial;
    private _matPropReactorCore!: Laya.UnlitMaterial;
    private _matPropReactorViolet!: Laya.UnlitMaterial;
    private _matPropSubwayWin!: Laya.UnlitMaterial;
    private _matPropDarkSteel!: Laya.BlinnPhongMaterial;
    private _matPropBunkerArmor!: Laya.BlinnPhongMaterial;
    private _matPropHazard!: Laya.UnlitMaterial;
    private _matPropTail!: Laya.UnlitMaterial;
    private _matPropHead!: Laya.UnlitMaterial;
    private _matPropAcUnit!: Laya.BlinnPhongMaterial;
    private _lastMuzzleLightHex = '';
    private _lastLaserHex = '';
    private _lastBulletHex = '';
    private _lastBossState = '';

    // Reusable scratch vectors, sets & projection containers (zero 60Hz GC churn!)
    private readonly _tmpV1 = new Laya.Vector3();
    private readonly _tmpV2 = new Laya.Vector3();
    private readonly _tmpV3 = new Laya.Vector3(0, 1, 0);
    private readonly _tmpPt2 = new Laya.Vector2();
    private readonly _ray = new Laya.Ray(new Laya.Vector3(), new Laya.Vector3());
    private readonly _aliveIds = new Set<number>();
    private readonly _projScratchA = { x: 0, y: 0, visible: false };
    private readonly _projScratchB = { x: 0, y: 0, visible: false };
    private _seasonCache: SeasonPassState | null = null;
    private _overtimeBtnY = OVERTIME_BTN_Y;
    private _rangeToolbarBaseY = 228;
    private _lastTouchMs = 0;

    private _phase: ZrPhase = 'title';
    private _armoryOpen = false;
    private _armoryTab: 'upgrades' | 'operators' | 'relics' | 'branches' | 'pass' | 'codex' | 'custom' | 'skins' | 'ranks' | 'settings' = 'upgrades';
    private _customCfg: CustomRunConfig = createDefaultCustomRun('zr');
    private _customToast = '';
    private _customToastTimer = 0;
    private _seasonPassPage = 0;
    private _passToast = '';
    private _codexSubMode: 'bestiary' | 'intel' = 'bestiary';
    private _activeBriefing: RadioBriefingSpec | null = null;
    private _briefingTimer = 0;
    private _activeEvent: EncounterEventSpec | null = null;
    private _intelTapeNode!: Laya.Sprite3D;
    private _intelTapeCore!: Laya.Sprite3D;
    private readonly _onboarding = new OnboardingTracker(ZR_TUTORIAL_STEPS);
    private readonly _socialGhostRec = new SocialGhostRecorder('zr');
    private readonly _socialGhostPlay = new GhostPlayback();
    private _socialGhostElapsed = 0;
    private _socialGhostNode!: Laya.Sprite3D;
    private _socialGhostTrail: Laya.Sprite3D[] = [];
    private _socialGhostActivePos: { active: boolean; x: number; y: number; z: number } = { active: false, x: 0, y: 0, z: 0 };
    private _socialGhostLabel = '';
    private _socialGhostDelta: number | null = null;
    private _bossDrillNode: Laya.Sprite3D | null = null;
    private _drillSpinDeg = 0;
    private _settings: GameSettingsData = createDefaultGameSettings();
    private _commercialPrefs: CommercialPrefsData = createDefaultCommercialPrefs();
    private readonly _bridge = createCommercialBridge();
    private _fpsSmooth = 60;
    private _armoryAnim = 0;
    private _achToast: { spec: ZrAchievementSpec; timer: number } | null = null;
    private _bossPhase2AlertTimer = 0;
    private readonly _gamepad = new GamepadPoller();
    private _time = 0;
    private _accum = 0;
    private _modalAnim = 0;
    private _trauma = 0;
    private _fovPunch = 0;
    private _dramaticZoomTimer = 0;
    private _dramaticZoomDur = 0.45;
    private _dramaticZoomDeg = 0;
    private _empLightFlickerTimer = 0;
    private _empLightFlickerX = 0;
    private _empLightFlickerZ = 0;
    private _branchFlashTimer = 0;
    private _branchFlashColor = '#38BDF8';
    private _aimLockKind: 'none' | 'enemy' | 'car' = 'none';
    private _lastCanvasCursor = '';
    private _muzzleFlashTimer = 0;
    private _muzzleFlashMax = 0.065;
    private _muzzleFlashSpin = 0;
    private _shootAnimHold = 0;
    private _hurtFlash = 0;
    private _comboPop = 0;
    private _soulOrbPop = 0;
    private _crosshairRecoil = 0;
    private _hitMarkerTimer = 0;
    private _killMarkerTimer = 0;
    private _shieldMarkerTimer = 0;
    private _stepDustTimer = 0;
    private _dashGhostTimer = 0;
    private _heroBankRoll = 0;
    private _heroKickBack = 0;
    private _heroPitchKick = 0;
    private _heroYawTwist = 0;
    private _heroDoubleKickTimer = 0;
    private _heroDualFlash = false;
    private _flashDrawMuzzleTimer = 0;
    private _flashDrawSfxCooldown = 0;
    private _trailEmitTimer = 0;
    private _streakStampText = '';
    private _streakStampColor = NOIR_AMBER;
    private _streakStampTimer = 0;
    private _streakStampTier = 0;
    private _lastComboMilestone = 0;
    private _lastStreakBannerTier = 0;
    private _hpTrail = 1;
    private _bossHpTrail = 1;
    private _bossTrailPause = 0;
    private _lastBossHpRatio = 1;
    private _prevPx = 0;
    private _prevPz = 0;
    private _prevCamX = 0.2;
    private _prevCamZ = -0.8;
    private _lastCamShakeX = 0;
    private _lastCamShakeY = 0;
    private _lastCamShakeZ = 0;
    private _lastTouchUiMs = 0;
    private readonly _edgeGlowArcs: Array<{ angleRad: number; life: number; maxLife: number; intensity?: number }> = [];
    private _bannerText = '';
    private _bannerColor = '#38BDF8';
    private _bannerTimer = 0;

    private _aimWorldX = 2;
    private _aimWorldZ = 1;
    private _pointerSeen = false;
    private _camX = 0.2;
    private _camZ = -0.8;
    private _camLeadX = 0;
    private _camLeadZ = 0;
    private _camLeadVelX = 0;
    private _camLeadVelZ = 0;
    private _camBossBiasX = 0;
    private _camBossBiasZ = 0;
    private _camRecoilX = 0;
    private _camRecoilZ = 0;
    private _mouseDown = false;
    private _adsHeld = false;
    private _firePressedQueued = false;
    private _reloadQueued = false;
    private _novaQueued = false;
    private _dashQueued = false;
    private _turretQueued = false;
    private _cryoQueued = false;
    private _wingmanQueued = false;
    private _branchToggleQueued = false;
    private _headshotMarkerTimer = 0;
    private _keys = { w: false, s: false, a: false, d: false, shift: false };
    private _selectedDistrict = 0;
    private _selectedEndless = false;
    private _selectedBossRush = false;
    private _selectedWeeklyCup = false;
    private _selectedRange = false;
    private readonly _dmgArcs = new DamageArcTracker();
    private _showDpsHud = false;
    private _rankRightBoard: 'boss_rush' | 'weekly' = 'weekly';
    private _selectedContracts: ZrContractId[] = [];
    private _hintAlpha = 1;
    private _movedOnce = false;
    private _firedOnce = false;
    private _touchMode = false;
    private _joyActive = false;
    private _joyTouchId = -1;
    private _joyOriginX = 140;
    private _joyOriginY = H - 140;
    private _joyCurX = 140;
    private _joyCurY = H - 140;
    private _joyMoveX = 0;
    private _joyMoveY = 0;
    private _aimJoyActive = false;
    private _aimJoyTouchId = -1;
    private _aimJoyOriginX = W - 140;
    private _aimJoyOriginY = H - 140;
    private _aimJoyCurX = W - 140;
    private _aimJoyCurY = H - 140;
    private _aimJoyX = 0;
    private _aimJoyY = 0;
    private _gpAimX = 0;
    private _gpAimY = 0;

    private _onKeyDown!: (e: KeyboardEvent) => void;
    private _onKeyUp!: (e: KeyboardEvent) => void;
    private _onWinMouseDown!: (e: MouseEvent) => void;
    private _onWinMouseUp!: (e: MouseEvent) => void;
    private _onCtxMenu!: (e: MouseEvent) => void;
    private _onWinBlur!: () => void;
    private _onTouchStart!: (e: TouchEvent) => void;
    private _onTouchMove!: (e: TouchEvent) => void;
    private _onTouchEnd!: (e: TouchEvent) => void;

    constructor(root: Laya.Sprite, platform: IPlatformAdapter) {
        super(root, platform);
    }

    protected override onInit(): void {
        void UiIconAtlas.preload(['core', 'combat']);
        this._profile = ProfileStore.load(
            this.platform,
            ZR_PROFILE_KEY,
            ZR_PROFILE_VERSION,
            createDefaultZrProfile
        );
        this._settings = SettingsStore.load(this.platform);
        this._commercialPrefs = CommercialPrefsStore.load(this.platform);
        this._onboarding.reset(Boolean(this._profile.tutorialDone));
        const cloudRaw = this._bridge.pullCloudSave(ZR_PROFILE_KEY);
        if (cloudRaw) {
            try {
                const cloudParsed = JSON.parse(cloudRaw) as Partial<ZrProfileData>;
                if ((cloudParsed.totalSoulsSaved ?? 0) > this._profile.totalSoulsSaved || (cloudParsed.soulCredits ?? 0) > this._profile.soulCredits) {
                    this._profile = { ...createDefaultZrProfile(), ...this._profile, ...cloudParsed };
                }
            } catch {
                // ignore corrupt cloud payload
            }
        }
        const nativeName = this._bridge.getPlayerDisplayName();
        if (nativeName) this._commercialPrefs.playerTag = nativeName;
        const savedMuted = Boolean(this._profile.audioMuted);
        this._sfx.muted = savedMuted;
        this._uiSfx.muted = savedMuted;
        if (this._bridge.sdkChannel !== 'web') {
            this._commercialPrefs.lastCloudSyncIso = `${this._bridge.sdkChannel.toUpperCase()} SYNC`;
            this._bridge.setRichPresence('In Safe House');
        }

        this._build3DStreet();
        this._initVfxPools();

        this._vp = new StageViewport(this.root, 'transparent');
        this._hud = new Laya.Sprite();
        this._hud.size(W, H);
        this._hud.scrollRect = new Laya.Rectangle(0, 0, W, H);
        this._vp.content.addChild(this._hud);

        this._model.startRun(Math.random, {
            districtIndex: 0,
            weaponId: this._profile.equippedWeapon,
            upgrades: this._profile.upgrades,
            campaignMode: true,
        });
        this._applyDistrictLighting();
        this._sync3D(0);
        this._loadTripoModelsAsync();

        // Optional verification query modes (?autoplay=1 | ?showcase=boon)
        const search = typeof window !== 'undefined' ? window.location.search : '';
        if (search.includes('autoplay=1')) {
            this._phase = 'play';
            this._model.combo = 17;
            this._model.comboTimer = 2.6;
            this._model.collateralPercent = 2;
            let seeded = 0;
            for (const z of this._model.zombies) {
                if (z.alive && Math.hypot(z.x - this._model.px, z.z - this._model.pz) < 6.5 && seeded < 2) {
                    z.flashTimer = 0.8;
                    this._spawnSplat(z.x, z.z, 0.8, 0.4, 1.35);
                    this._spawnStarburst(z.x, 1.55, z.z, '26', false, false, '#F97316');
                    seeded++;
                }
            }
            this._sync3D(0);
        } else if (search.includes('showcase=boon')) {
            this._model.startRun(Math.random, {
                districtIndex: 2,
                weaponId: this._profile.equippedWeapon,
                upgrades: this._profile.upgrades,
                campaignMode: true,
            });
            this._applyDistrictLighting();
            this._model.souls[0].saved = true;
            this._model.souls[1].saved = true;
            this._model.pendingDraft = [
                ZR_BOONS[0],
                ZR_BOONS[4],
                ZR_BOONS[8],
            ];
            this._phase = 'boon';
            this._modalAnim = 1;
            this._sync3D(0);
        } else if (search.includes('showcase=armory')) {
            this._phase = 'title';
            this._armoryOpen = true;
            this._armoryAnim = 1;
            this._modalAnim = 1;
            this._sync3D(0);
        } else if (search.includes('showcase=clear')) {
            this._model.startRun(Math.random, {
                districtIndex: 1,
                weaponId: this._profile.equippedWeapon,
                upgrades: this._profile.upgrades,
                campaignMode: true,
            });
            this._model.maxCombo = 24;
            this._model.collateralPercent = 6;
            this._model.vipSaved = true;
            this._model.completeDistrict();
            this._phase = 'district_clear';
            this._modalAnim = 1;
            this._sync3D(0);
        } else if (search.includes('showcase=arc')) {
            this._model.startRun(Math.random, {
                districtIndex: 2,
                weaponId: 'arc_taser',
                upgrades: this._profile.upgrades,
                campaignMode: true,
            });
            this._applyDistrictLighting();
            this._hintAlpha = 0;
            this._model.combo = 18;
            this._model.comboTimer = 2.8;
            const z0 = this._model.zombies[0];
            const z1 = this._model.zombies[1];
            const z2 = this._model.zombies[2];
            if (z0 && z1 && z2) {
                z0.x = 3.2; z0.z = -0.2; z0.flashTimer = 0.08;
                z1.x = 5.4; z1.z = -1.8; z1.flashTimer = 0.08;
                z2.x = 4.9; z2.z = 1.9; z2.flashTimer = 0.08;
                this._spawnArcBolt(this._model.px + 0.6, this._model.pz, z0.x, z0.z, 1.5);
                this._spawnArcBolt(z0.x, z0.z, z1.x, z1.z, 1.5);
                this._spawnArcBolt(z1.x, z1.z, z2.x, z2.z, 1.5);
                this._spawnRing(z0.x, z0.z, 0.8, 2.2, 0.9, this._matRingShield);
                this._spawnStarburst(z0.x, 1.8, z0.z, '46', true, false, '#22D3EE');
                this._spawnStarburst(z1.x, 1.8, z1.z, '31', false, false, '#67E8F9');
            }
            this._phase = 'play';
            this._sync3D(0);
        } else if (search.includes('showcase=plasma')) {
            this._model.startRun(Math.random, {
                districtIndex: 3,
                weaponId: 'plasma_gl',
                upgrades: this._profile.upgrades,
                campaignMode: true,
            });
            this._applyDistrictLighting();
            this._hintAlpha = 0;
            this._model.combo = 22;
            this._model.comboTimer = 2.8;
            const z0 = this._model.zombies[0];
            if (z0) {
                z0.x = 3.6; z0.z = 0.4; z0.flashTimer = 0.08;
                this._spawnBlast(z0.x, z0.z, 3.4, 1.35, 'plasma');
                this._spawnRing(z0.x, z0.z, 1.1, 4.4, 1.35, this._matRingBrute);
                this._spawnStarburst(z0.x, 2.1, z0.z, '98', true, false, '#EC4899', true);
            }
            this._phase = 'play';
            this._sync3D(0);
        } else if (search.includes('showcase=overtime')) {
            this._model.startRun(Math.random, {
                districtIndex: 2,
                weaponId: 'sawed_shotgun',
                upgrades: this._profile.upgrades,
                campaignMode: true,
            });
            for (const s of this._model.souls) s.saved = true;
            this._model.extractionOpen = true;
            this._model.startOvertime(Math.random);
            this._model.combo = 14;
            this._model.comboTimer = 3.0;
            this._hintAlpha = 0;
            this._applyDistrictLighting();
            this._phase = 'play';
            this._sync3D(0);
        } else if (search.includes('showcase=turrets')) {
            this._model.startRun(Math.random, {
                districtIndex: 2,
                weaponId: 'arc_taser',
                upgrades: this._profile.upgrades,
                campaignMode: true,
            });
            this._model.soulEnergy = 42;
            this._model.px = -1.2;
            this._model.pz = 0.8;
            this._model.yaw = 0.7;
            this._model.deployGadget('sentry');
            this._model.yaw = -1.8;
            this._model.deployGadget('cryo');
            this._model.supplyCrate = { active: true, x: 4.5, z: -2.2, captureProgress: 0.45, life: 15 };
            if (this._model.generators[0]) this._model.generators[0].progress = 0.6;
            const z0 = this._model.zombies[0];
            if (z0) {
                z0.x = 4.2;
                z0.z = 2.6;
                this._spawnArcBolt(this._model.gadgets[0].x, this._model.gadgets[0].z, z0.x, z0.z, 1.6);
            }
            this._applyDistrictLighting();
            this._hintAlpha = 0;
            this._phase = 'play';
            this._sync3D(0);
        } else if (search.includes('showcase=boss_rush')) {
            this._profile.equippedSkin = 'cyber_violet';
            this._settings.showFps = true;
            this._model.startBossRushStage(2, Math.random, {
                weaponId: 'arc_taser',
                upgrades: this._profile.upgrades,
                keepBoons: { nova_chain: 2, fire_rate_up: 1 },
                carryElapsedSec: 46.8,
            });
            this._model.px = -3.4;
            this._model.pz = 0.6;
            this._model.soulEnergy = 36;
            this._model.deployWingman();
            this._model.wingman.angle = 0.6;
            this._model.wingman.x = this._model.px + 2.0;
            this._model.wingman.z = this._model.pz + 1.4;
            this._model.combo = 24;
            this._model.comboTimer = 2.8;
            if (this._model.boss) {
                this._model.boss.x = 5.0;
                this._model.boss.z = -0.5;
                this._model.boss.hp = Math.round(this._model.boss.maxHp * 0.64);
                this._spawnArcBolt(this._model.boss.x, this._model.boss.z, this._model.px + 1.6, this._model.pz - 1.2, 3.0);
                this._spawnArcBolt(this._model.wingman.x, this._model.wingman.z, this._model.boss.x, this._model.boss.z, 3.0);
            }
            const stk = this._model.zombies.find((z) => z.kind === 'stalker');
            if (stk) {
                stk.x = 1.6;
                stk.z = 2.6;
            }
            this._rebuildStreetProps3D();
            this._applyDistrictLighting();
            this._hintAlpha = 0;
            this._phase = 'play';
            this._sync3D(0);
        } else if (search.includes('showcase=convoy')) {
            this._settings.showFps = true;
            this._model.startEndlessDistrict(9, Math.random, {
                weaponId: 'twin_smg',
                upgrades: this._profile.upgrades,
                keepBoons: { fire_rate_up: 2 },
                biomeOverride: 'cargo_docks',
                missionOverride: 'convoy',
            });
            if (this._model.convoyVan) {
                this._model.convoyVan.x = 1.6;
                this._model.convoyVan.progress = 0.62;
                this._model.convoyVan.escorting = true;
                this._model.convoyVan.draftGiven = true;
            }
            this._model.pendingDraft = null;
            this._model.px = -1.8;
            this._model.pz = 1.2;
            this._model.soulEnergy = 28;
            this._model.deployWingman();
            this._model.wingman.x = this._model.px - 1.5;
            this._model.wingman.z = this._model.pz - 1.8;
            const z0 = this._model.zombies[0];
            if (z0) {
                z0.x = 5.4;
                z0.z = -1.6;
                this._spawnArcBolt(this._model.wingman.x, this._model.wingman.z, z0.x, z0.z, 3.0);
            }
            this._model.combo = 14;
            this._model.comboTimer = 2.6;
            this._rebuildStreetProps3D();
            this._applyDistrictLighting();
            this._hintAlpha = 0;
            this._phase = 'play';
            this._sync3D(0);
        } else if (search.includes('showcase=chakram')) {
            this._profile.equippedSkin = 'cyber_violet';
            this._settings.showFps = true;
            this._model.startEndlessDistrict(7, Math.random, {
                weaponId: 'void_chakram',
                weaponBranch: 'B',
                upgrades: this._profile.upgrades,
                keepBoons: { rubber_ricochet: 2 },
                biomeOverride: 'neon_plaza',
                missionOverride: 'rescue',
            });
            this._model.px = -2.4;
            this._model.pz = 0.6;
            this._model.combo = 19;
            this._model.comboTimer = 2.8;
            this._model.soulEnergy = 26;
            this._model.supplyCrate = { active: true, x: 4.8, z: -2.4, captureProgress: 0.35, life: 16 };
            const zs = this._model.zombies.filter((z) => z.alive);
            if (zs[0] && zs[1] && zs[2]) {
                zs[0].x = 2.4; zs[0].z = 1.2;
                zs[1].x = 6.2; zs[1].z = 2.6;
                zs[2].x = 7.8; zs[2].z = -1.2;
                this._spawnArcBolt(this._model.px + 0.5, this._model.pz, zs[0].x, zs[0].z, 3.0);
                this._spawnArcBolt(zs[0].x, zs[0].z, zs[1].x, zs[1].z, 3.0);
                this._spawnArcBolt(zs[1].x, zs[1].z, zs[2].x, zs[2].z, 3.0);
            }
            // Spawn 3 mid-flight spinning 3D Void Chakram discs right along the ricochet trajectory!
            this._model.bullets.push(
                { id: 9701, x: 0.3, z: 0.9, prevX: 0, prevZ: 0.8, vx: 0.1, vz: 0.02, damage: 44, crit: false, pierceLeft: 2, bouncesLeft: 3, bounced: false, hitIds: [], life: 5.0, active: true },
                { id: 9702, x: 4.1, z: 1.9, prevX: 3.8, prevZ: 1.8, vx: 0.1, vz: 0.04, damage: 44, crit: true, pierceLeft: 2, bouncesLeft: 2, bounced: true, hitIds: [], life: 5.0, active: true },
                { id: 9703, x: 6.9, z: 0.4, prevX: 6.7, prevZ: 0.8, vx: 0.05, vz: -0.1, damage: 44, crit: false, pierceLeft: 2, bouncesLeft: 1, bounced: true, hitIds: [], life: 5.0, active: true }
            );
            this._rebuildStreetProps3D();
            this._applyDistrictLighting();
            this._hintAlpha = 0;
            this._phase = 'play';
            this._sync3D(0);
        } else if (search.includes('showcase=cryo_boss')) {
            this._profile.equippedSkin = 'cyber_violet';
            this._settings.showFps = true;
            this._model.startEndlessDistrict(8, Math.random, {
                weaponId: 'cryo_beam',
                weaponBranch: 'C',
                operatorId: 'medic',
                upgrades: this._profile.upgrades,
                keepBoons: { frost_nova: 2 },
                biomeOverride: 'subway_yard',
                missionOverride: 'rescue',
            });
            this._model.px = -3.8;
            this._model.pz = 1.4;
            this._model.yaw = Math.PI * 0.54;
            this._model.combo = 22;
            this._model.comboTimer = 3.0;
            // Clear nearby zombies around hero so twin Cryo-Beam emitters & Plague Queen silhouette read 100% cleanly!
            for (const z of this._model.zombies) {
                if (Math.hypot(z.x - this._model.px, z.z - this._model.pz) < 6.5) {
                    z.x = z.x < 0 ? -12.5 : 12.5;
                }
            }
            this._model.spawnStreetBoss('plague_queen');
            if (this._model.boss) {
                this._model.boss.x = 6.2;
                this._model.boss.z = -0.6;
                this._model.boss.phase = 2;
                this._model.boss.hp = Math.round(this._model.boss.maxHp * 0.44);
                this._model.boss.yaw = -Math.PI * 0.45;
                this._model.boss.attackCooldown = 6.0;
            }
            this._model.bullets.push(
                { id: 9855, x: -0.6, z: 0.9, prevX: -1.4, prevZ: 1.0, vx: 0.12, vz: -0.02, damage: 34, crit: false, pierceLeft: 2, bounced: false, hitIds: [], life: 5.0, active: true },
                { id: 9856, x: 1.8, z: 0.4, prevX: 1.0, prevZ: 0.6, vx: 0.12, vz: -0.02, damage: 34, crit: false, pierceLeft: 2, bounced: false, hitIds: [], life: 5.0, active: true }
            );
            this._model.acidPools.push(
                { id: 9851, x: 2.2, z: 1.8, radius: 2.1, life: 5.5, maxLife: 6.5 },
                { id: 9852, x: 5.2, z: 2.2, radius: 2.1, life: 5.5, maxLife: 6.5 }
            );
            this._rebuildStreetProps3D();
            this._applyDistrictLighting();
            this._hintAlpha = 0;
            this._phase = 'play';
            this._sync3D(0);
        } else if (search.includes('showcase=zr_branches')) {
            this._profile.soulCredits = 680;
            this._profile.unlockedWeapons = [...ZR_WEAPON_ORDER];
            this._profile.equippedWeapon = 'void_chakram';
            this._profile.weaponBranches = {
                akimbo_9mm: 'C',
                twin_smg: 'C',
                soul_revolver: 'C',
                sawed_shotgun: 'C',
                arc_taser: 'C',
                plasma_gl: 'C',
                cryo_beam: 'C',
                void_chakram: 'C',
            };
            this._armoryOpen = true;
            this._armoryTab = 'branches';
            this._armoryAnim = 1;
            this._modalAnim = 1;
            this._phase = 'title';
            this._sync3D(0);
        } else if (search.includes('showcase=zr_operators')) {
            this._profile.soulCredits = 620;
            this._profile.unlockedOperators = ['warden', 'reaper', 'engineer'];
            this._profile.equippedOperator = 'reaper';
            this._armoryOpen = true;
            this._armoryTab = 'operators';
            this._armoryAnim = 1;
            this._modalAnim = 1;
            this._phase = 'title';
            this._sync3D(0);
        } else if (search.includes('showcase=zr_ranks_en')) {
            this._commercialPrefs.locale = 'en';
            this._commercialPrefs.keybindPreset = 'esdf';
            this._profile.achievements = ['first_extract', 'zero_collateral', 'vip_hunter', 'juggernaut_down'];
            const tag = this._commercialPrefs.playerTag || 'PLAYER-01';
            LeaderboardStore.submitScore(this.platform, 'zr_endless', tag, 12, 'Void Chakram · C');
            LeaderboardStore.submitScore(this.platform, 'zr_boss_rush', tag, 71.2, '3/3 · REAPER');
            this._armoryOpen = true;
            this._armoryTab = 'ranks';
            this._armoryAnim = 1;
            this._modalAnim = 1;
            this._phase = 'title';
            this._sync3D(0);
        } else if (search.includes('showcase=subway_boss')) {
            this._profile.equippedSkin = 'toxic_bio';
            this._settings.showFps = true;
            this._model.startEndlessDistrict(8, Math.random, {
                weaponId: 'plasma_gl',
                upgrades: this._profile.upgrades,
                keepBoons: { frost_nova: 1, fire_rate_up: 1 },
                biomeOverride: 'subway_yard',
                missionOverride: 'rescue',
            });
            this._model.px = -3.0;
            this._model.pz = 0.6;
            this._model.combo = 16;
            this._model.comboTimer = 2.8;
            this._model.spawnStreetBoss('plague_queen');
            if (this._model.boss) {
                this._model.boss.x = 4.8;
                this._model.boss.z = -0.4;
                this._model.boss.hp = Math.round(this._model.boss.maxHp * 0.72);
                this._model.boss.yaw = Math.atan2(-7.8, 1.0);
            }
            this._model.acidPools.push(
                { id: 9801, x: 1.8, z: 1.4, radius: 2.35, life: 5.5, maxLife: 6.5 },
                { id: 9802, x: 4.5, z: 2.4, radius: 2.35, life: 5.5, maxLife: 6.5 },
                { id: 9803, x: -0.6, z: -2.0, radius: 2.35, life: 5.5, maxLife: 6.5 }
            );
            this._rebuildStreetProps3D();
            this._applyDistrictLighting();
            this._hintAlpha = 0;
            this._phase = 'play';
            this._sync3D(0);
        } else if (search.includes('showcase=zr_settings')) {
            this._armoryOpen = true;
            this._armoryTab = 'settings';
            this._armoryAnim = 1;
            this._modalAnim = 1;
            this._phase = 'title';
            this._sync3D(0);
        } else if (search.includes('showcase=boss_p2')) {
            this._profile.equippedSkin = 'gilded_reaper';
            this._model.startRun(Math.random, {
                districtIndex: 4,
                weaponId: 'plasma_gl',
                upgrades: this._profile.upgrades,
                keepBoons: { frost_nova: 1 },
                campaignMode: true,
            });
            this._model.px = -3.4;
            this._model.pz = 0.6;
            this._model.spawnStreetBoss();
            if (this._model.boss) {
                this._model.boss.x = 5.4;
                this._model.boss.z = 0.2;
                this._model.boss.hp = Math.round(this._model.boss.maxHp * 0.42);
                this._model.boss.phase = 2;
                this._model.boss.state = 'charge_telegraph';
                this._model.boss.stateTimer = 0.45;
                this._model.boss.chargeDirX = -1;
                this._model.boss.chargeDirZ = 0.04;
                this._model.boss.yaw = Math.atan2(-1, 0.04);
                this._model.barrels.push(
                    { id: 9101, x: 0.4, z: 0.3, alive: true },
                    { id: 9102, x: 3.2, z: -2.6, alive: true }
                );
            }
            this._bossPhase2AlertTimer = 3.0;
            this._achToast = { spec: ZR_ACHIEVEMENTS[3], timer: 3.2 };
            this._applyDistrictLighting();
            this._hintAlpha = 0;
            this._phase = 'play';
            this._sync3D(0);
        } else if (search.includes('showcase=boss')) {
            this._model.startRun(Math.random, {
                districtIndex: 4,
                weaponId: 'plasma_gl',
                upgrades: this._profile.upgrades,
                campaignMode: true,
            });
            this._model.soulEnergy = 34;
            this._model.px = -2.8;
            this._model.pz = 0.6;
            this._model.yaw = 1.4;
            this._model.deployGadget('sentry');
            this._model.spawnStreetBoss();
            if (this._model.boss) {
                this._model.boss.x = 5.4;
                this._model.boss.z = 0.2;
                this._model.boss.hp = 540;
                this._model.boss.state = 'charge_telegraph';
                this._model.boss.stateTimer = 0.75;
                this._model.boss.chargeDirX = -1;
                this._model.boss.chargeDirZ = 0.05;
                this._model.boss.yaw = Math.atan2(-1, 0.05);
            }
            this._applyDistrictLighting();
            this._hintAlpha = 0;
            this._phase = 'play';
            this._sync3D(0);
        } else if (search.includes('showcase=defeat')) {
            this._model.startRun(Math.random, {
                districtIndex: 2,
                weaponId: 'soul_revolver',
                upgrades: this._profile.upgrades,
                campaignMode: true,
            });
            this._model.kills = 47;
            this._model.maxCombo = 19;
            this._model.failReason = 'hp';
            this._model.lastPayout = this._model.computeInsurancePayout(false);
            this._phase = 'result';
            this._modalAnim = 1;
            this._sync3D(0);
        } else if (search.includes('showcase=title_contracts')) {
            this._selectedEndless = true;
            this._selectedContracts = ['strict_insurance', 'blood_speed'];
            this._profile.bestEndlessDistrict = Math.max(this._profile.bestEndlessDistrict ?? 5, 9);
            this._phase = 'title';
            this._modalAnim = 1;
            this._sync3D(0);
        } else if (search.includes('showcase=endless_docks')) {
            this._model.startEndlessDistrict(7, Math.random, {
                weaponId: 'arc_taser',
                upgrades: this._profile.upgrades,
                keepBoons: { nova_chain: 2, fire_rate_up: 1 },
                contracts: ['strict_insurance', 'blood_speed'],
                biomeOverride: 'cargo_docks',
                missionOverride: 'hive_purge',
            });
            this._rebuildStreetProps3D();
            this._applyDistrictLighting();
            this._hintAlpha = 0;
            this._model.combo = 21;
            this._model.comboTimer = 2.6;
            this._model.acidPools.push({ id: 9901, x: 3.2, z: 2.1, radius: 2.25, life: 5.0, maxLife: 5.5 });
            if (this._model.hives[0]) {
                this._model.hives[0].x = -5.6;
                this._model.hives[0].z = -1.6;
                this._model.hives[0].hp = Math.round(this._model.hives[0].maxHp * 0.58);
            }
            const spitter = this._model.zombies.find((z) => z.kind === 'spitter');
            const howler = this._model.zombies.find((z) => z.kind === 'howler');
            if (spitter) {
                spitter.x = 4.6;
                spitter.z = -1.2;
                this._spawnArcBolt(this._model.px + 0.5, this._model.pz, spitter.x, spitter.z, 2.0);
                if (howler) {
                    howler.x = 6.4;
                    howler.z = 1.6;
                    this._spawnArcBolt(spitter.x, spitter.z, howler.x, howler.z, 2.0);
                }
            }
            this._phase = 'play';
            this._sync3D(0);
        } else if (search.includes('showcase=skins') || search.includes('showcase=achievements')) {
            this._profile.soulCredits = 560;
            if (!Array.isArray(this._profile.unlockedSkins)) this._profile.unlockedSkins = ['cobalt_ops'];
            if (!this._profile.unlockedSkins.includes('blood_moon')) this._profile.unlockedSkins.push('blood_moon');
            if (!this._profile.unlockedSkins.includes('gilded_reaper')) this._profile.unlockedSkins.push('gilded_reaper');
            this._profile.equippedSkin = 'gilded_reaper';
            this._profile.achievements = ['first_extract', 'zero_collateral', 'vip_hunter', 'evo_master', 'juggernaut_down'];
            this._armoryOpen = true;
            this._armoryTab = search.includes('showcase=achievements') ? 'ranks' : 'skins';
            this._armoryAnim = 1;
            this._modalAnim = 1;
            this._phase = 'title';
            this._sync3D(0);
        } else if (search.includes('showcase=duckov')) {
            const isReloadDemo = search.includes('showcase=duckov_reload');
            this._model.startRun(Math.random, {
                districtIndex: 1,
                weaponId: isReloadDemo ? 'soul_revolver' : 'akimbo_9mm',
                weaponBranch: 'B',
                operatorId: 'warden',
                upgrades: this._profile.upgrades,
                campaignMode: true,
            });
            // Position hero braced right beside foreground SUV cover facing enemies & glowing 3D loot bags
            this._model.px = -0.6;
            this._model.pz = 2.15;
            this._model.yaw = 0.62;
            this._model.inCover = true;
            this._model.coverPropId = 'car_suv_fg';
            this._model.stamina = isReloadDemo ? 42 : 76;
            this._model.magAmmo = isReloadDemo ? 0 : 11;
            this._model.adsActive = !isReloadDemo;
            this._model.adsBlend = isReloadDemo ? 0 : 1;
            this._model.aimBloom = isReloadDemo ? 0.34 : 0.06;
            if (isReloadDemo) {
                this._model.reloading = true;
                this._model.reloadDuration = 1.25;
                this._model.reloadTimer = 0.42;
                this._model.reloadProgress = 0.66; // Right inside Gold Sweet-Spot [0.54..0.78]!
            } else {
                this._model.perfectReloadTimer = 2.4;
                this._model.perfectReloadShotsLeft = 3;
                this._headshotMarkerTimer = 0.22;
            }
            this._model.lootBagCount = 3;
            this._model.lootBagValue = 193;
            this._model.safePocketValue = 110;
            this._model.safePocketLabel = '机密黑匣';
            this._model.lootDrops.push(
                { id: 8801, x: 2.8, z: 0.4, tier: 'relic', label: '机密黑匣', credits: 110, life: 24, collected: false },
                { id: 8802, x: 4.4, z: -1.8, tier: 'mod', label: '精密枪管', credits: 55, life: 24, collected: false },
                { id: 8803, x: -3.2, z: -1.2, tier: 'tech', label: '战术芯片', credits: 28, life: 24, collected: false }
            );
            if (this._model.zombies[0]) {
                this._model.zombies[0].x = 4.2;
                this._model.zombies[0].z = -0.6;
                this._model.zombies[0].alerted = true;
                this._model.zombies[0].alertPingTimer = 0.78;
                this._model.zombies[0].hp = Math.round(this._model.zombies[0].maxHp * 0.55);
            }
            if (this._model.zombies[1]) {
                this._model.zombies[1].x = 6.2;
                this._model.zombies[1].z = 1.2;
                this._model.zombies[1].alerted = true;
                this._model.zombies[1].alertPingTimer = 0.78;
            }
            this._pointerSeen = true;
            this._aimWorldX = 4.2;
            this._aimWorldZ = -0.6;
            this._rebuildStreetProps3D();
            this._applyDistrictLighting();
            this._phase = 'play';
            this._sync3D(0);
        } else if (search.includes('showcase=zr_weekly')) {
            this._model.startWeeklyCupDistrict(6, Math.random, {
                weaponId: 'arc_taser',
                weaponBranch: 'C',
                operatorId: 'reaper',
                upgrades: this._profile.upgrades,
                forceCupIndex: 3, // Tesla Overload Cup (3-Hit Auto Chain Lightning!)
                carryWeeklyScore: 6840,
            });
            this._model.combo = 22;
            this._model.comboTimer = 4.8;
            this._streakStampText = '4× QUAD!';
            this._streakStampTier = 3;
            this._streakStampColor = NOIR_CRIMSON;
            this._streakStampTimer = 4.6;
            this._dmgArcs.push(0.75, 1.0);
            this._dmgArcs.push(-1.3, 0.85);
            for (const a of this._dmgArcs.arcs) {
                a.life = 4.5;
                a.maxLife = 4.5;
            }
            this._rebuildStreetProps3D();
            this._applyDistrictLighting();
            this._spawnArcBolt(this._model.px, this._model.pz, this._model.px + 4.8, this._model.pz - 1.5, 5.0);
            this._spawnArcBolt(this._model.px + 4.8, this._model.pz - 1.5, this._model.px + 7.6, this._model.pz + 1.8, 5.0);
            this._phase = 'play';
            this._sync3D(0);
        } else if (search.includes('showcase=zr_range')) {
            this._model.startFiringRange(Math.random, {
                weaponId: 'void_chakram',
                weaponBranch: 'C',
                operatorId: 'engineer',
                upgrades: this._profile.upgrades,
            });
            this._model.toggleRangeSuperBuild();
            this._model.toggleRangeBossDummy();
            if (this._model.boss) {
                this._model.boss.x = 5.4;
                this._model.boss.z = -3.4;
            }
            for (let k = 0; k < 20; k++) {
                this._model.dpsMeter.tick(0.25);
                this._model.dpsMeter.recordHit(88 + (k % 5) * 38, { crit: k % 2 === 0, headshot: k % 2 === 0, kill: k === 19 });
            }
            this._model.dpsMeter.recordDummyClear(3.42);
            this._rebuildStreetProps3D();
            this._applyDistrictLighting();
            this._spawnArcBolt(this._model.wingman.x, this._model.wingman.z, 5.4, 1.4, 5.0);
            this._phase = 'play';
            this._sync3D(0);
        } else if (search.includes('showcase=zr_relics')) {
            this._profile.soulCredits = 680;
            this._profile.unlockedRelics = ['phantom_boots', 'surgical_optics', 'soul_dynamo', 'cryo_rounds', 'tesla_capacitor', 'companion_chip'];
            this._profile.equippedRelics = ['surgical_optics', 'companion_chip'];
            this._armoryOpen = true;
            this._armoryTab = 'relics';
            this._armoryAnim = 1;
            this._modalAnim = 1;
            this._phase = 'title';
            this._sync3D(0);
        } else if (search.includes('showcase=zr_custom')) {
            this._profile.soulCredits = 720;
            this._profile.codexKills = {
                shield: 36,
                bomber: 24,
                stalker: 18,
                howler: 15,
                boss_juggernaut: 4,
                boss_plague_queen: 3,
                boss_voltaic_warden: 2,
                boss_driller: 1,
            };
            this._customCfg = {
                game: 'zr',
                seed: 0x6f4b,
                enemyHpTier: 2,
                playerDmgTier: 2,
                speedTier: 1,
                specialMode: 1,
                bossEveryStage: true,
                lockBranchC: true,
            };
            this._armoryOpen = true;
            this._armoryTab = search.includes('codex') ? 'codex' : 'custom';
            this._armoryAnim = 1;
            this._modalAnim = 1;
            this._phase = 'title';
            this._sync3D(0);
        } else if (search.includes('showcase=zr_driller')) {
            this._profile.equippedSkin = 'gilded_reaper';
            this._profile.equippedRelics = ['heavy_caliber', 'companion_chip'];
            this._customCfg = {
                game: 'zr',
                seed: 0x6f4b,
                enemyHpTier: 2,
                playerDmgTier: 2,
                speedTier: 1,
                specialMode: 0,
                bossEveryStage: true,
                lockBranchC: true,
            };
            this._model.startCustomRunDistrict(6, this._customCfg, Math.random, {
                weaponId: 'void_chakram',
                weaponBranch: 'C',
                operatorId: 'reaper',
                upgrades: this._profile.upgrades,
                relics: ['heavy_caliber', 'companion_chip'],
                biomeOverride: 'cargo_docks',
                missionOverride: 'rescue',
            });
            this._model.px = -5.4;
            this._model.pz = 1.6;
            this._model.yaw = Math.atan2(4.4 - -5.4, -1.2 - 1.6);
            this._model.combo = 24;
            this._model.comboTimer = 4.2;
            // Clear nearby zombies around hero & Drill-Reaper so both heroic silhouettes read 100% cleanly!
            for (const z of this._model.zombies) {
                if (Math.hypot(z.x - this._model.px, z.z - this._model.pz) < 7.5 || Math.hypot(z.x - 4.4, z.z + 1.2) < 5.5) {
                    z.x = z.x < 0 ? -15.5 : 15.5;
                    z.z = z.z < 0 ? -5.5 : 5.5;
                }
            }
            if (this._model.boss) {
                this._model.boss.x = 4.4;
                this._model.boss.z = -1.2;
                this._model.boss.hp = Math.round(this._model.boss.maxHp * 0.64);
                this._model.boss.state = 'charge_telegraph';
                this._model.boss.stateTimer = 4.2;
                this._model.boss.chargeDirX = -0.96;
                this._model.boss.chargeDirZ = 0.28;
                this._model.boss.yaw = Math.atan2(-0.96, 0.28);
                this._model.boss.attackCooldown = 6.0;
            }
            this._spawnArcBolt(this._model.wingman.x, this._model.wingman.z, 4.4, -1.2, 4.5);
            this._rebuildStreetProps3D();
            this._applyDistrictLighting();
            this._hintAlpha = 0;
            this._phase = 'play';
            this._sync3D(0);
        } else if (search.includes('showcase=zr_title_en')) {
            this._commercialPrefs.locale = 'en';
            this._profile.soulCredits = 640;
            this._profile.bestDistrict = 3;
            this._profile.bestCombo = 42;
            this._selectedWeeklyCup = true;
            this._selectedContracts = ['strict_insurance'];
            this._armoryOpen = false;
            this._phase = 'title';
            this._sync3D(0);
        } else if (search.includes('showcase=zr_onboard_en')) {
            this._commercialPrefs.locale = 'en';
            this._profile.tutorialDone = false;
            this._onboarding.reset(false);
            this._onboarding.markDone('dash');
            this._onboarding.markDone('soul');
            this._profile.equippedRelics = ['surgical_optics', 'companion_chip'];
            this._model.startEndlessDistrict(6, Math.random, {
                weaponId: 'void_chakram',
                weaponBranch: 'C',
                operatorId: 'reaper',
                upgrades: this._profile.upgrades,
                relics: ['surgical_optics', 'companion_chip'],
                biomeOverride: 'cargo_docks',
                missionOverride: 'rescue',
            });
            this._model.px = -4.8;
            this._model.pz = 1.4;
            this._model.combo = 18;
            this._model.comboTimer = 4.0;
            if (this._model.souls[0]) {
                this._model.souls[0].x = -2.2;
                this._model.souls[0].z = 1.4;
                this._model.souls[0].rescueProgress = 0.65;
            }
            this._model.spawnStreetBoss('driller');
            if (this._model.boss) {
                this._model.boss.x = 5.2;
                this._model.boss.z = -1.2;
                this._model.boss.state = 'charge_telegraph';
                this._model.boss.stateTimer = 4.2;
                this._model.boss.chargeDirX = -0.96;
                this._model.boss.chargeDirZ = 0.28;
                this._model.boss.yaw = Math.atan2(-0.96, 0.28);
            }
            this._rebuildStreetProps3D();
            this._applyDistrictLighting();
            this._hintAlpha = 0;
            this._phase = 'play';
            this._sync3D(0);
        } else if (search.includes('showcase=zr_boon_en')) {
            this._commercialPrefs.locale = 'en';
            this._model.startRun(Math.random, { districtIndex: 1, weaponId: 'cryo_beam', upgrades: this._profile.upgrades });
            this._model.pendingDraft = [ZR_BOONS[0], ZR_BOONS[5], ZR_BOONS[8]];
            this._modalAnim = 1;
            this._phase = 'boon';
            this._sync3D(0);
        } else if (search.includes('showcase=zr_pass')) {
            if (search.includes('lang=en') || search.includes('zr_pass_en')) {
                this._commercialPrefs.locale = 'en';
            }
            this._profile.soulCredits = 820;
            const spShow = this._getSeasonState();
            spShow.xp = 1260;
            spShow.claimedTiers = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
            spShow.unlockedTitles = ['none', 'ghostchaser', 'neon_vanguard', 'shadow_runner'];
            spShow.equippedTitleId = 'shadow_runner';
            spShow.ghostEnabled = true;
            spShow.ghostSource = 'dev';
            const bts = getDailyBounties('zr');
            spShow.bountyProgress[bts[0].id] = bts[0].target;
            spShow.bountyProgress[bts[1].id] = Math.max(1, Math.floor(bts[1].target * 0.6));
            spShow.bountyProgress[bts[2].id] = Math.max(1, Math.floor(bts[2].target * 0.4));
            this._seasonPassPage = 2; // Showcase T11..T15 (Apex T15!) with ready CLAIM T11/T12!
            this._armoryOpen = true;
            this._armoryTab = 'pass';
            this._armoryAnim = 1;
            this._modalAnim = 1;
            this._phase = 'title';
            this._sync3D(0);
        } else if (search.includes('showcase=zr_ghost')) {
            if (search.includes('lang=en')) this._commercialPrefs.locale = 'en';
            this._profile.tutorialDone = true;
            this._onboarding.reset(true);
            const spShow = this._getSeasonState();
            spShow.ghostEnabled = true;
            spShow.ghostSource = 'dev';
            this._model.startEndlessDistrict(6, Math.random, {
                weaponId: 'void_chakram',
                weaponBranch: 'C',
                operatorId: 'reaper',
                upgrades: this._profile.upgrades,
                relics: ['surgical_optics', 'companion_chip'],
                biomeOverride: 'neon_plaza',
                missionOverride: 'rescue',
            });
            const devG = createDevParGhost('zr');
            this._socialGhostPlay.load(devG);
            this._socialGhostElapsed = 6.2; // NIGHT SHADOW dashing ahead on the neon plaza street!
            this._socialGhostLabel = devG.label;
            const gpPose = this._socialGhostPlay.sampleAt(this._socialGhostElapsed);
            this._model.px = gpPose.x - 4.4;
            this._model.pz = gpPose.z + 1.2;
            this._model.combo = 22;
            this._model.comboTimer = 4.0;
            this._rebuildStreetProps3D();
            this._applyDistrictLighting();
            this._hintAlpha = 0;
            this._phase = 'play';
            this._sync3D(0);
        } else if (search.includes('showcase=zr_reactor')) {
            if (search.includes('lang=en')) this._commercialPrefs.locale = 'en';
            this._profile.tutorialDone = true;
            this._onboarding.reset(true);
            this._profile.unlockedOperators = ['warden', 'reaper', 'medic', 'engineer', 'zero_k'];
            this._profile.equippedOperator = 'zero_k';
            this._model.startTrueEndingProtocol(Math.random, {
                weaponId: 'cryo_beam',
                weaponBranch: 'C',
                operatorId: 'zero_k',
                upgrades: this._profile.upgrades,
                relics: ['surgical_optics', 'companion_chip'],
                collectedIntel: ['zr_tape_1', 'zr_tape_2', 'zr_tape_3'],
            });
            this._model.px = -3.8;
            this._model.pz = 1.4;
            this._model.combo = 24;
            this._model.comboTimer = 4.0;
            if (this._model.boss) {
                this._model.boss.x = 5.6;
                this._model.boss.z = -1.0;
                this._model.boss.state = 'charge_telegraph';
                this._model.boss.stateTimer = 4.5;
                this._model.boss.chargeDirX = -0.96;
                this._model.boss.chargeDirZ = 0.24;
                this._model.boss.yaw = Math.atan2(-0.96, 0.24);
            }
            if (this._model.intelTape) {
                this._model.intelTape.x = 0.4;
                this._model.intelTape.z = -2.8;
            }
            this._triggerBriefing(5);
            this._briefingTimer = 99;
            this._rebuildStreetProps3D();
            this._applyDistrictLighting();
            this._hintAlpha = 0;
            this._phase = 'play';
            this._sync3D(0);
        } else if (search.includes('showcase=zr_event')) {
            if (search.includes('lang=en')) this._commercialPrefs.locale = 'en';
            this._model.startRun(Math.random, { districtIndex: 1, weaponId: 'cryo_beam', operatorId: 'zero_k', upgrades: this._profile.upgrades });
            this._activeEvent = pickEncounterEvent('zr', 0);
            this._modalAnim = 1;
            this._phase = 'event';
            this._sync3D(0);
        } else if (search.includes('showcase=zr_intel')) {
            if (search.includes('lang=en')) this._commercialPrefs.locale = 'en';
            this._profile.soulCredits = 960;
            this._profile.bestDistrict = 5;
            this._profile.collectedIntel = ['zr_tape_1', 'zr_tape_2', 'zr_tape_3', 'zr_tape_4', 'zr_tape_5'];
            this._profile.unlockedOperators = ['warden', 'reaper', 'medic', 'engineer', 'zero_k'];
            this._profile.equippedOperator = 'zero_k';
            this._codexSubMode = 'intel';
            this._armoryOpen = true;
            this._armoryTab = search.includes('ops=1') ? 'operators' : 'codex';
            this._armoryAnim = 1;
            this._modalAnim = 1;
            this._phase = 'title';
            this._sync3D(0);
        }

        Laya.stage.on(Laya.Event.MOUSE_MOVE, this, this._onMove);
        Laya.stage.on(Laya.Event.MOUSE_DOWN, this, this._onDown);
        Laya.stage.on(Laya.Event.MOUSE_UP, this, this._onUp);

        this._onKeyDown = (e: KeyboardEvent) => {
            this._unlockAudio();
            const kb = KEYBIND_PRESETS[this._commercialPrefs.keybindPreset] ?? KEYBIND_PRESETS.standard;
            if (e.code === kb.up || e.code === 'ArrowUp') this._keys.w = true;
            if (e.code === kb.down || e.code === 'ArrowDown') this._keys.s = true;
            if (e.code === kb.left || e.code === 'ArrowLeft') this._keys.a = true;
            if (e.code === kb.right || e.code === 'ArrowRight') this._keys.d = true;
            if (this._phase === 'boon' && this._model.pendingDraft) {
                if (e.code === 'Digit1') this._pickBoonIndex(0);
                if (e.code === 'Digit2') this._pickBoonIndex(1);
                if (e.code === 'Digit3') this._pickBoonIndex(2);
                return;
            }
            if (this._phase === 'event' && this._activeEvent) {
                if (e.code === 'Digit1') this._pickEncounterChoice(0);
                if (e.code === 'Digit2') this._pickEncounterChoice(1);
                if (e.code === 'Digit3') this._pickEncounterChoice(2);
                return;
            }
            if (e.code === 'Tab' && this._briefingTimer > 0) {
                this._briefingTimer = 0;
            }
            if (e.code === 'KeyX' && this._phase === 'play' && this._model.extractionOpen && !this._model.overtimeActive) {
                this._activateOvertime();
                return;
            }
            const novaKey = kb.up === 'KeyE' ? 'KeyW' : 'KeyE';
            if (e.code === novaKey || e.code === 'Space') {
                if (e.code === 'Space') e.preventDefault();
                if (this._phase === 'title') {
                    this._armoryOpen = false;
                    this._startSelectedMode();
                } else if (this._phase === 'district_clear') this._advanceOrReturn(true);
                else if (this._phase === 'result') this._restartCurrentMode();
                else if (this._phase === 'play') this._novaQueued = true;
            }
            if (e.code === kb.dash || (e.code === 'KeyF' && kb.right !== 'KeyF')) {
                if (this._phase === 'play') this._dashQueued = true;
            }
            if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
                this._keys.shift = true;
            }
            if (e.code === 'KeyQ' && this._phase === 'play') this._turretQueued = true;
            if (e.code === 'KeyR' && this._phase === 'play') this._reloadQueued = true;
            if (e.code === 'KeyC' && this._phase === 'play') this._cryoQueued = true;
            if ((e.code === kb.wingman || e.code === 'KeyG') && this._phase === 'play') this._wingmanQueued = true;
            if ((e.code === kb.branch || (e.code === 'KeyB' && kb.branch !== 'KeyB')) && this._phase === 'play') this._branchToggleQueued = true;
            if (e.code === 'KeyH' && this._phase === 'play') {
                this._showDpsHud = !this._showDpsHud;
                this._uiSfx.playClickPop(this._showDpsHud ? 1.2 : 0.92);
                return;
            }
            if (this._phase === 'play' && this._model.rangeMode) {
                if (e.code.startsWith('Digit')) {
                    const idx = parseInt(e.code.slice(5), 10) - 1;
                    if (idx >= 0 && idx < ZR_WEAPON_ORDER.length) {
                        const wid = ZR_WEAPON_ORDER[idx];
                        this._model.setRangeWeapon(wid);
                        this._showBanner(`⚔ ${ZR_WEAPONS[wid].name} [${this._model.weaponBranch}]`, ZR_WEAPONS[wid].accentColor);
                        this._uiSfx.playClickPop(1.12);
                        return;
                    }
                }
                if (e.code === 'F1') {
                    e.preventDefault();
                    this._handleRangeAction('rng_op');
                    return;
                }
                if (e.code === 'F2') {
                    e.preventDefault();
                    this._handleRangeAction('rng_super');
                    return;
                }
                if (e.code === 'F3') {
                    e.preventDefault();
                    this._handleRangeAction('rng_boss');
                    return;
                }
                if (e.code === 'F4') {
                    e.preventDefault();
                    this._handleRangeAction('rng_reset');
                    return;
                }
            }
            if (e.code === 'Tab' && this._phase === 'play' && this._onboarding.isVisible()) {
                e.preventDefault();
                this._onboarding.dismiss();
                this._profile.tutorialDone = true;
                this._saveProfile();
                this._uiSfx.playClickPop(0.92);
                return;
            }
            if (e.code === 'F11') {
                e.preventDefault();
                this._bridge.toggleFullscreen();
                return;
            }
            if (e.code === 'KeyP' || e.code === 'Escape') {
                if (this._phase === 'title' && this._armoryOpen) this._armoryOpen = false;
                else if (this._phase === 'play') this._setPhase('pause');
                else if (this._phase === 'pause') this._setPhase('play');
            }
        };
        this._onKeyUp = (e: KeyboardEvent) => {
            const kb = KEYBIND_PRESETS[this._commercialPrefs.keybindPreset] ?? KEYBIND_PRESETS.standard;
            if (e.code === kb.up || e.code === 'ArrowUp') this._keys.w = false;
            if (e.code === kb.down || e.code === 'ArrowDown') this._keys.s = false;
            if (e.code === kb.left || e.code === 'ArrowLeft') this._keys.a = false;
            if (e.code === kb.right || e.code === 'ArrowRight') this._keys.d = false;
            if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this._keys.shift = false;
        };
        this._onWinMouseDown = (e: MouseEvent) => {
            this._unlockAudio();
            if (e.button === 2 && this._phase === 'play') this._adsHeld = true;
        };
        this._onWinMouseUp = (e: MouseEvent) => {
            if (e.button === 2) this._adsHeld = false;
            else this._mouseDown = false;
        };
        this._onCtxMenu = (e: MouseEvent) => e.preventDefault();
        this._onWinBlur = () => {
            this._keys.w = false;
            this._keys.s = false;
            this._keys.a = false;
            this._keys.d = false;
            this._keys.shift = false;
            this._mouseDown = false;
            this._adsHeld = false;
            this._joyActive = false;
            this._joyTouchId = -1;
            this._joyMoveX = 0;
            this._joyMoveY = 0;
            this._aimJoyActive = false;
            this._aimJoyTouchId = -1;
            this._aimJoyX = 0;
            this._aimJoyY = 0;
        };
        this._onTouchStart = (e: TouchEvent) => {
            this._touchMode = true;
            this._lastTouchMs = Date.now();
            this._unlockAudio();
            if (this._phase !== 'play') return;
            for (let i = 0; i < e.changedTouches.length; i++) {
                const t = e.changedTouches[i];
                const pt = this._touchToVirtual(t);
                const hit = this._hitTestUi(pt.x, pt.y);
                if (hit) {
                    // Direct multi-touch skill execution so left-thumb movement + right-thumb Dash/Nova work simultaneously!
                    if (hit === 'skill_f' || hit === 'skill_e' || hit === 'nova_btn' || hit === 'skill_q' || hit === 'skill_r' || hit === 'skill_g' || hit === 'branch_btn' || hit === 'overtime_btn' || hit === 'reload_btn') {
                        this._lastTouchUiMs = Date.now();
                        this._triggerPlayUiAction(hit, pt.x, pt.y);
                    }
                    continue;
                }
                if (!this._joyActive && pt.x < W * 0.5) {
                    this._joyActive = true;
                    this._joyTouchId = t.identifier;
                    this._joyOriginX = pt.x;
                    this._joyOriginY = pt.y;
                    this._joyCurX = pt.x;
                    this._joyCurY = pt.y;
                    this._joyMoveX = 0;
                    this._joyMoveY = 0;
                } else if (!this._aimJoyActive && pt.x >= W * 0.5) {
                    this._aimJoyActive = true;
                    this._aimJoyTouchId = t.identifier;
                    this._aimJoyOriginX = pt.x;
                    this._aimJoyOriginY = pt.y;
                    this._aimJoyCurX = pt.x;
                    this._aimJoyCurY = pt.y;
                    this._aimJoyX = 0;
                    this._aimJoyY = 0;
                }
            }
        };
        this._onTouchMove = (e: TouchEvent) => {
            this._lastTouchMs = Date.now();
            for (let i = 0; i < e.changedTouches.length; i++) {
                const t = e.changedTouches[i];
                const pt = this._touchToVirtual(t);
                if (this._joyActive && t.identifier === this._joyTouchId) {
                    const dx = pt.x - this._joyOriginX;
                    const dy = pt.y - this._joyOriginY;
                    const dist = Math.hypot(dx, dy);
                    const maxR = 56;
                    const clamped = Math.min(maxR, dist);
                    this._joyCurX = this._joyOriginX + (dist > 0.01 ? (dx / dist) * clamped : 0);
                    this._joyCurY = this._joyOriginY + (dist > 0.01 ? (dy / dist) * clamped : 0);
                    this._joyMoveX = dist > 6 ? (dx / dist) * (clamped / maxR) : 0;
                    this._joyMoveY = dist > 6 ? (dy / dist) * (clamped / maxR) : 0;
                } else if (this._aimJoyActive && t.identifier === this._aimJoyTouchId) {
                    const dx = pt.x - this._aimJoyOriginX;
                    const dy = pt.y - this._aimJoyOriginY;
                    const dist = Math.hypot(dx, dy);
                    const maxR = 56;
                    const clamped = Math.min(maxR, dist);
                    this._aimJoyCurX = this._aimJoyOriginX + (dist > 0.01 ? (dx / dist) * clamped : 0);
                    this._aimJoyCurY = this._aimJoyOriginY + (dist > 0.01 ? (dy / dist) * clamped : 0);
                    this._aimJoyX = dist > 8 ? (dx / dist) * (clamped / maxR) : 0;
                    this._aimJoyY = dist > 8 ? (dy / dist) * (clamped / maxR) : 0;
                }
            }
        };
        this._onTouchEnd = (e: TouchEvent) => {
            this._lastTouchMs = Date.now();
            for (let i = 0; i < e.changedTouches.length; i++) {
                const id = e.changedTouches[i].identifier;
                if (this._joyActive && id === this._joyTouchId) {
                    this._joyActive = false;
                    this._joyTouchId = -1;
                    this._joyMoveX = 0;
                    this._joyMoveY = 0;
                }
                if (this._aimJoyActive && id === this._aimJoyTouchId) {
                    this._aimJoyActive = false;
                    this._aimJoyTouchId = -1;
                    this._aimJoyX = 0;
                    this._aimJoyY = 0;
                }
            }
        };

        if (typeof window !== 'undefined') {
            window.addEventListener('keydown', this._onKeyDown);
            window.addEventListener('keyup', this._onKeyUp);
            window.addEventListener('mousedown', this._onWinMouseDown);
            window.addEventListener('mouseup', this._onWinMouseUp);
            window.addEventListener('contextmenu', this._onCtxMenu);
            window.addEventListener('blur', this._onWinBlur);
            window.addEventListener('touchstart', this._onTouchStart, { passive: true });
            window.addEventListener('touchmove', this._onTouchMove, { passive: true });
            window.addEventListener('touchend', this._onTouchEnd, { passive: true });
            window.addEventListener('touchcancel', this._onTouchEnd, { passive: true });
        }

        this.loop.register({ update: (dt: number) => this._onFrame(dt) });
    }

    protected override onStart(): void {
        this._renderHud();
    }

    protected override onDispose(): void {
        this._sfx.dispose();
        this._syncCanvasCursor(true);
        Laya.stage.off(Laya.Event.MOUSE_MOVE, this, this._onMove);
        Laya.stage.off(Laya.Event.MOUSE_DOWN, this, this._onDown);
        Laya.stage.off(Laya.Event.MOUSE_UP, this, this._onUp);
        if (typeof window !== 'undefined') {
            window.removeEventListener('keydown', this._onKeyDown);
            window.removeEventListener('keyup', this._onKeyUp);
            window.removeEventListener('mousedown', this._onWinMouseDown);
            window.removeEventListener('mouseup', this._onWinMouseUp);
            window.removeEventListener('contextmenu', this._onCtxMenu);
            window.removeEventListener('blur', this._onWinBlur);
            window.removeEventListener('touchstart', this._onTouchStart);
            window.removeEventListener('touchmove', this._onTouchMove);
            window.removeEventListener('touchend', this._onTouchEnd);
            window.removeEventListener('touchcancel', this._onTouchEnd);
        }
        this._scene?.destroy(true);
        this._vp?.dispose();
    }

    // ==================== Profile Persistence & Safe House Economy ====================

    private _saveProfile(): void {
        ProfileStore.save(this.platform, ZR_PROFILE_KEY, ZR_PROFILE_VERSION, this._profile);
        this._commercialPrefs.lastCloudSyncIso = this._bridge.syncCloudSave(ZR_PROFILE_KEY, JSON.stringify(this._profile));
        CommercialPrefsStore.save(this.platform, this._commercialPrefs);
    }

    private _getSeasonState(): SeasonPassState {
        if (this._seasonCache && this._profile.seasonPass === this._seasonCache) {
            return this._seasonCache;
        }
        const normalized = normalizeSeasonState(this._profile.seasonPass ?? null);
        this._profile.seasonPass = normalized;
        this._seasonCache = normalized;
        return normalized;
    }

    private _touchToVirtual(t: Touch): { x: number; y: number } {
        let rx = t.clientX;
        let ry = t.clientY;
        const canvas =
            Laya.Browser?.mainCanvas?.source ??
            (typeof document !== 'undefined' ? document.querySelector('canvas') : null);
        if (canvas && typeof canvas.getBoundingClientRect === 'function') {
            const rect = canvas.getBoundingClientRect();
            rx -= rect.left;
            ry -= rect.top;
        }
        return this._vp.stageToVirtual(rx * Laya.stage.clientScaleX, ry * Laya.stage.clientScaleY);
    }

    private static _shortKeyLabel(code: string): string {
        if (code.startsWith('Key')) return code.slice(3);
        if (code.startsWith('Digit')) return code.slice(5);
        if (code === 'ShiftLeft' || code === 'ShiftRight') return 'SHF';
        if (code === 'ControlLeft' || code === 'ControlRight') return 'CTL';
        if (code === 'Space') return 'SPC';
        return code.slice(0, 3).toUpperCase();
    }

    private _advanceSeasonBounty(kind: 'kills' | 'aerial_or_crit' | 'parry_or_rescue' | 'boss_clear' | 'ghost_race' | 'style_or_combo', amount = 1): void {
        const sp = this._getSeasonState();
        const newly = advanceDailyBounty('zr', sp, kind, amount);
        if (newly.length > 0) {
            const loc = this._commercialPrefs.locale;
            const b = newly[0];
            this._showBanner(
                tLoc(loc, `✦ 每日悬赏完成 · ${b.titleZh} (+${b.xpReward} XP)`, `✦ BOUNTY READY · ${b.titleEn} (+${b.xpReward} XP)`),
                '#FACC15'
            );
            this._uiSfx.playStarPop(2);
            this._saveProfile();
        }
    }

    private _handleSeasonPassClick(action: string, cx: number, cy: number): void {
        const sp = this._getSeasonState();
        const loc = this._commercialPrefs.locale;
        if (action === 'page_prev') {
            this._seasonPassPage = Math.max(0, this._seasonPassPage - 1);
            this._uiSfx.playClickPop(1.02);
        } else if (action === 'page_next') {
            this._seasonPassPage = Math.min(2, this._seasonPassPage + 1);
            this._uiSfx.playClickPop(1.12);
        } else if (action === 'title_cycle') {
            const unlocked = sp.unlockedTitles.length > 0 ? sp.unlockedTitles : ['none'];
            const idx = unlocked.indexOf(sp.equippedTitleId);
            sp.equippedTitleId = unlocked[(idx + 1) % unlocked.length];
            this._saveProfile();
            this._ui.triggerPop('pass_title_cycle', cx, cy, getSeasonTitleSpec(sp.equippedTitleId).color, 44);
            this._uiSfx.playClickPop(1.22);
        } else if (action === 'ghost_toggle') {
            sp.ghostEnabled = !sp.ghostEnabled;
            this._saveProfile();
            this._ui.triggerPop('pass_ghost_toggle', cx, cy, sp.ghostEnabled ? '#22D3EE' : '#64748B', 40);
            this._uiSfx.playClickPop(sp.ghostEnabled ? 1.24 : 0.92);
        } else if (action === 'ghost_src') {
            const order: Array<'dev' | 'pb' | 'friend'> = ['dev', 'pb', 'friend'];
            sp.ghostSource = order[(order.indexOf(sp.ghostSource) + 1) % order.length];
            this._saveProfile();
            this._ui.triggerPop('pass_ghost_src', cx, cy, '#38BDF8', 40);
            this._uiSfx.playClickPop(1.16);
        } else if (action === 'ghost_copy') {
            const code = sp.pbGhostCode || encodeGhostCode(createDevParGhost('zr'));
            if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(code).catch(() => {});
            }
            this._passToast = tLoc(loc, `已复制幽灵码 (${code.length}B)`, `COPIED GHOST CODE (${code.length}B)`);
            this._ui.triggerPop('pass_ghost_copy', cx, cy, '#4ADE80', 44);
            this._uiSfx.playClickPop(1.26);
        } else if (action === 'ghost_import') {
            const sample = encodeGhostCode(createDevParGhost('zr'));
            const pasted = typeof window !== 'undefined' && typeof window.prompt === 'function'
                ? window.prompt(tLoc(loc, '粘贴好友幽灵竞速码 (GH-ZR-...):', 'Paste Friend Ghost Code (GH-ZR-...):'), sp.friendGhostCode || sample)
                : sample;
            if (pasted) {
                const dec = decodeGhostCode(pasted);
                if (dec && dec.game === 'zr') {
                    sp.friendGhostCode = pasted.trim();
                    sp.ghostSource = 'friend';
                    sp.ghostEnabled = true;
                    this._saveProfile();
                    this._passToast = tLoc(loc, `已载入好友幽灵: ${dec.label} (${dec.totalSec.toFixed(1)}s)`, `LOADED FRIEND GHOST: ${dec.label} (${dec.totalSec.toFixed(1)}s)`);
                    this._uiSfx.playStarPop(2);
                } else {
                    this._passToast = tLoc(loc, '幽灵码无效 (需 GH-ZR-...)', 'INVALID GHOST CODE (GH-ZR-...)');
                    this._uiSfx.playReject();
                }
            }
        } else if (action.startsWith('tier_')) {
            const tier = parseInt(action.slice(5), 10);
            const res = claimSeasonTier(sp, tier);
            if (res.ok) {
                this._profile.soulCredits += res.credits;
                this._saveProfile();
                this._passToast = tLoc(loc, `已领取 T${tier} 奖励 (+${res.credits}c)`, `CLAIMED T${tier} (+${res.credits}c)`);
                this._ui.triggerPop(`pass_${action}`, cx, cy, '#FACC15', 52);
                this._uiSfx.playStarPop(2);
            } else {
                this._ui.triggerReject(`pass_${action}`);
                this._uiSfx.playReject();
            }
        } else if (action.startsWith('bounty_')) {
            const bid = action.slice(7);
            const res = claimDailyBounty('zr', sp, bid);
            if (res.ok) {
                this._profile.soulCredits += res.credits;
                this._saveProfile();
                this._passToast = tLoc(loc, `悬赏领取 +${res.xp} XP · +${res.credits}c`, `CLAIMED +${res.xp} XP · +${res.credits}c`);
                this._ui.triggerPop(`pass_${action}`, cx, cy, '#4ADE80', 50);
                this._uiSfx.playStarPop(res.leveledUp ? 3 : 2);
            } else {
                this._ui.triggerReject(`pass_${action}`);
                this._uiSfx.playReject();
            }
        }
    }

    private _armSocialGhost(enabledForMode: boolean): void {
        const sp = this._getSeasonState();
        this._socialGhostElapsed = 0;
        this._socialGhostDelta = null;
        if (enabledForMode) {
            this._socialGhostRec.start();
            const gRec = resolveActiveGhost('zr', sp);
            this._socialGhostPlay.load(gRec);
            this._socialGhostLabel = gRec ? gRec.label : '';
        } else {
            this._socialGhostRec.stop();
            this._socialGhostPlay.load(null);
            this._socialGhostLabel = '';
        }
    }

    private _triggerBriefing(stageIdx: number): void {
        this._activeBriefing = getBriefingForStage('zr', stageIdx);
        this._briefingTimer = 5.2;
    }

    private _collectIntelTape(tapeId: string): void {
        if (!Array.isArray(this._profile.collectedIntel)) this._profile.collectedIntel = [];
        if (this._profile.collectedIntel.includes(tapeId)) return;
        const spec = ZR_INTEL_TAPES.find((t) => t.id === tapeId);
        if (!spec) return;
        this._profile.collectedIntel.push(tapeId);
        this._profile.soulCredits += spec.rewardCredits;
        const loc = this._commercialPrefs.locale;
        this._showBanner(
            tLoc(loc, `📼 解密暗夜档案 ${spec.code} · ${spec.titleZh} (+${spec.rewardCredits}c)`, `📼 INTEL DECRYPTED ${spec.code} · ${spec.titleEn} (+${spec.rewardCredits}c)`),
            '#FACC15'
        );
        this._uiSfx.playStarPop(2);
        this._saveProfile();
    }

    private _startTrueEndingRun(): void {
        this._unlockAudio();
        this._armoryOpen = false;
        this._payoutBanked = false;
        this._dmgArcs.reset();
        this._armSocialGhost(true);
        this._model.startTrueEndingProtocol(Math.random, {
            weaponId: this._profile.equippedWeapon,
            weaponBranch: this._profile.weaponBranches?.[this._profile.equippedWeapon] ?? 'A',
            operatorId: this._profile.equippedOperator ?? 'warden',
            upgrades: this._profile.upgrades,
            relics: this._profile.equippedRelics,
            contracts: this._selectedContracts,
            collectedIntel: this._profile.collectedIntel ?? [],
        });
        this._hpTrail = this._model.hp / this._model.maxHp;
        this._clearSceneEntities();
        this._rebuildStreetProps3D();
        this._applyDistrictLighting();
        this._triggerBriefing(5);
        this._sync3D(0);
        this._setPhase('play');
        if (this._model.boss && this._model.boss.alive) {
            this._sfx.playBossRoar(false, this._panFromWorldX(this._model.boss.x));
        }
    }

    private _pickEncounterChoice(idx: number): void {
        const ev = this._activeEvent;
        if (!ev || idx < 0 || idx >= ev.choices.length) return;
        const ch = ev.choices[idx];
        this._model.applyEncounterEffect(ch.effect);
        if (ch.effect.creditsDelta) this._profile.soulCredits += ch.effect.creditsDelta;
        if (ch.effect.seasonXpDelta) grantSeasonXp(this._getSeasonState(), ch.effect.seasonXpDelta);
        if (ch.effect.grantRandomIntel) {
            const nextTape = getNextUncollectedIntel('zr', this._profile.collectedIntel ?? []);
            if (nextTape) this._collectIntelTape(nextTape.id);
        }
        this._saveProfile();
        this._uiSfx.playStarPop(2);
        this._showBanner(tLoc(this._commercialPrefs.locale, `✦ 奇遇生效 · ${ch.titleZh}`, `✦ ENCOUNTER · ${ch.titleEn}`), ch.color);
        this._activeEvent = null;
        this._setPhase('play');
    }

    private _selectOrBuyOperator(id: ZrOperatorId, cx: number, cy: number): void {
        const spec = ZR_OPERATORS.find((o) => o.id === id);
        if (!spec) return;
        if (!Array.isArray(this._profile.unlockedOperators)) this._profile.unlockedOperators = ['warden'];
        if (this._profile.unlockedOperators.includes(id)) {
            this._profile.equippedOperator = id;
            this._model.operatorId = id;
            this._saveProfile();
            this._ui.triggerPop(`op_${id}`, cx, cy, spec.color, 44);
            this._uiSfx.playClickPop(1.22);
            return;
        }
        if (this._profile.soulCredits >= spec.cost) {
            this._profile.soulCredits -= spec.cost;
            this._profile.unlockedOperators.push(id);
            this._profile.equippedOperator = id;
            this._model.operatorId = id;
            this._saveProfile();
            this._ui.triggerPop(`op_${id}`, cx, cy, '#FACC15', 52);
            this._uiSfx.playStarPop(2);
        } else {
            this._ui.triggerReject(`op_${id}`);
            this._uiSfx.playReject();
        }
    }

    private _bankCurrentPayout(): void {
        if (this._payoutBanked) return;
        this._payoutBanked = true;
        const m = this._model;
        const pay = m.lastPayout ?? m.computeInsurancePayout(m.districtCleared);
        m.lastPayout = pay;
        this._profile.soulCredits += pay.totalCredits;
        this._profile.totalSoulsSaved += m.getSavedSoulCount() + (m.vipSaved ? 1 : 0);
        if (m.maxCombo > this._profile.bestCombo) this._profile.bestCombo = m.maxCombo;
        if (m.districtCleared && m.bossRushMode && m.bossRushRound >= 2) {
            const sec = Number(m.bossRushElapsedSec.toFixed(2));
            if (!this._profile.bestBossRushSec || sec < this._profile.bestBossRushSec) {
                this._profile.bestBossRushSec = sec;
            }
            LeaderboardStore.submitScore(
                this.platform,
                'zr_boss_rush',
                this._commercialPrefs.playerTag,
                sec,
                `3/3 · ${m.getOperatorSpec().nameEn}`
            );
            this._bridge.submitLeaderboard('zr_boss_rush', sec);
        }
        if (m.weeklyCupMode && m.weeklyCup && m.weeklyWeekKey) {
            const medalRank: WeeklyMedalRank = m.weeklyMedal;
            const mInfo = formatWeeklyMedalLabel(medalRank, 'zh');
            if (!this._profile.weeklyBestScore) this._profile.weeklyBestScore = {};
            if (!this._profile.weeklyBestMedal) this._profile.weeklyBestMedal = {};
            if (m.weeklyScore > (this._profile.weeklyBestScore[m.weeklyWeekKey] ?? 0)) {
                this._profile.weeklyBestScore[m.weeklyWeekKey] = m.weeklyScore;
                this._profile.weeklyBestMedal[m.weeklyWeekKey] = medalRank;
            }
            LeaderboardStore.submitScore(
                this.platform,
                'zr_weekly',
                this._commercialPrefs.playerTag,
                m.weeklyScore,
                `${mInfo.label} · ${m.getOperatorSpec().nameEn}`
            );
            this._bridge.submitLeaderboard('zr_weekly', m.weeklyScore);
        }
        if (m.districtCleared && m.endlessMode) {
            if (m.endlessDistrict > (this._profile.bestEndlessDistrict ?? 5)) {
                this._profile.bestEndlessDistrict = m.endlessDistrict;
            }
            LeaderboardStore.submitScore(
                this.platform,
                'zr_endless',
                this._commercialPrefs.playerTag,
                m.endlessDistrict,
                `${ZR_WEAPONS[m.weaponId].name}·${m.weaponBranch}`
            );
            this._bridge.submitLeaderboard('zr_endless', m.endlessDistrict);
        } else if (m.districtCleared && m.districtIndex + 1 > this._profile.bestDistrict) {
            this._profile.bestDistrict = m.districtIndex + 1;
        }
        if (m.districtCleared && !m.endlessMode && m.districtIndex >= ZR_DISTRICTS.length - 1) {
            this._profile.runsCompleted++;
        }
        if (m.districtCleared) {
            this._unlockAchievement('first_extract');
            if (m.collateralPercent < 5) this._unlockAchievement('zero_collateral');
            if (m.vipSaved) this._unlockAchievement('vip_hunter');
            if (m.activeContracts.length >= 3) this._unlockAchievement('contract_daredevil');
            if (m.activeMission === 'hive_purge') this._unlockAchievement('hive_breaker');
            if (m.endlessMode && m.endlessDistrict >= 8) this._unlockAchievement('endless_survivor');
        }
        if (m.districtCleared && m.trueEndingMode && !this._profile.trueEndingCleared) {
            this._profile.trueEndingCleared = true;
            this._profile.soulCredits += TRUE_ENDING_REWARD_CREDITS;
        }
        // Stage 12: Grant S1 Season Pass XP, Ghost Race bounty & archive PB Shareable Ghost Code!
        const sp = this._getSeasonState();
        const xpGain = Math.min(145, 35 + m.getSavedSoulCount() * 10 + (m.districtCleared ? 35 : 0) + (m.boss && !m.boss.alive ? 35 : 0));
        grantSeasonXp(sp, xpGain);
        if (sp.ghostEnabled && this._socialGhostPlay.recording) {
            advanceDailyBounty('zr', sp, 'ghost_race', 1);
        }
        if (m.districtCleared && this._socialGhostRec.getSampleCount() >= 8) {
            const rec = this._socialGhostRec.finalize(this._commercialPrefs.playerTag || 'PLAYER PB', Math.max(m.weeklyScore, pay.totalCredits * 10));
            if (sp.pbGhostSec <= 0 || rec.totalSec < sp.pbGhostSec) {
                sp.pbGhostSec = rec.totalSec;
                sp.pbGhostCode = encodeGhostCode(rec);
            }
        }
        this._saveProfile();
    }

    private _unlockAchievement(id: ZrAchievementId): void {
        const spec = grantZrAchievement(this._profile, id);
        if (!spec) return;
        this._saveProfile();
        this.platform.unlockAchievement(id);
        this._bridge.unlockPlatformAchievement(id);
        this._achToast = { spec, timer: 3.4 };
        this._uiSfx.playStarPop(3);
    }

    private _selectOrBuySkin(id: ZrSkinId, cx: number, cy: number): void {
        const spec = ZR_SKINS.find((s) => s.id === id);
        if (!spec) return;
        if (!Array.isArray(this._profile.unlockedSkins)) this._profile.unlockedSkins = ['cobalt_ops'];
        if (this._profile.unlockedSkins.includes(id)) {
            this._profile.equippedSkin = id;
            this._saveProfile();
            this._ui.triggerPop(`skin_${id}`, cx, cy, spec.laserHex, 48);
            this._uiSfx.playClickPop(1.16);
            return;
        }
        if (this._profile.soulCredits >= spec.cost) {
            this._profile.soulCredits -= spec.cost;
            this._profile.unlockedSkins.push(id);
            this._profile.equippedSkin = id;
            this._saveProfile();
            this._ui.triggerPop(`skin_${id}`, cx, cy, '#FACC15', 56);
            this._uiSfx.playStarPop(2);
            return;
        }
        this._ui.triggerReject(`skin_${id}`);
        this._uiSfx.playReject();
    }

    private _selectOrBuyWeapon(id: ZrWeaponId, cx: number, cy: number): void {
        const spec = ZR_WEAPONS[id];
        if (this._profile.unlockedWeapons.includes(id)) {
            this._profile.equippedWeapon = id;
            this._saveProfile();
            this._ui.triggerPop(`wep_${id}`, cx, cy, spec.accentColor, 44);
            this._uiSfx.playClickPop(1.15);
            return;
        }
        if (this._profile.soulCredits >= spec.cost) {
            this._profile.soulCredits -= spec.cost;
            this._profile.unlockedWeapons.push(id);
            this._profile.equippedWeapon = id;
            this._saveProfile();
            this._ui.triggerPop(`wep_${id}`, cx, cy, '#FACC15', 58);
            this._uiSfx.playStarPop(2);
            return;
        }
        this._ui.triggerReject(`wep_${id}`);
        this._uiSfx.playReject();
    }

    private _buyUpgrade(id: ZrUpgradeId, cx: number, cy: number): void {
        const lvl = this._profile.upgrades[id];
        const cost = getZrUpgradeCost(id, lvl);
        if (cost === null || this._profile.soulCredits < cost) {
            this._ui.triggerReject(`upg_${id}`);
            this._uiSfx.playReject();
            return;
        }
        this._profile.soulCredits -= cost;
        this._profile.upgrades[id] = lvl + 1;
        this._saveProfile();
        // Refresh preview HUD vitals immediately so player sees HP / Soul boost behind Safe House modal!
        if (this._phase === 'title') {
            this._model.maxHp = 100 + this._profile.upgrades.maxHp * 15;
            this._model.hp = this._model.maxHp;
            this._model.soulEnergy = Math.min(99, 19 + this._profile.upgrades.startSoul * 5);
            this._hpTrail = 1;
        }
        this._ui.triggerPop(`upg_${id}`, cx, cy, '#4ADE80', 48);
        this._uiSfx.playStarPop(1);
    }

    // ==================== Tripo + Blender 4.2 3D GLB Hot-Swap Loader ====================

    private static _isBossArmorNode(name: string): boolean {
        return name.includes('BossArmor');
    }

    private _loadTripoModelsAsync(): void {
        Scene3DHelper.loadGlbPrefab('assets/models/hero.glb').then((prefab) => {
            if (!prefab || !this._scene || this._scene.destroyed) return;
            this._heroPrefab = prefab;
            const inst = Scene3DHelper.instantiateGlb(prefab, this._heroVis.root, 2.05, -90, 0);
            Scene3DHelper.playGlbAnim(inst, 'idle', 1.0, true);
            this._heroVis.glb = inst;
            this._heroVis.fallbackRoot.active = false;
            this._applyHeroSkinTint(true);
        });

        Scene3DHelper.loadGlbPrefab('assets/models/zombie.glb').then((prefab) => {
            if (!prefab || !this._scene || this._scene.destroyed) return;
            this._zombiePrefab = prefab;
            for (const rig of this._zombieVis.values()) {
                this._attachZombieGlb(rig);
            }
        });

        Scene3DHelper.loadGlbPrefab('assets/models/enemy_brute.glb').then((prefab) => {
            if (!prefab || !this._scene || this._scene.destroyed) return;
            this._brutePrefab = prefab;
            for (const rig of this._zombieVis.values()) {
                this._attachZombieGlb(rig);
            }
        });

        Scene3DHelper.loadGlbPrefab('assets/models/prop_cyber_lamp.glb').then((prefab) => {
            if (!prefab || !this._scene || this._scene.destroyed) return;
            this._cyberLampPrefab = prefab;
            for (let i = 0; i < this._streetLampHolders.length; i++) {
                const slot = this._streetLampHolders[i];
                Scene3DHelper.instantiateGlb(prefab, slot.holder, 4.9, slot.rotY, 0);
                if (this._streetLampFallbacks[i]) this._streetLampFallbacks[i].active = false;
            }
        });

        Scene3DHelper.loadGlbPrefab('assets/models/prop_neon_barricade.glb').then((prefab) => {
            if (!prefab || !this._scene || this._scene.destroyed) return;
            this._barricadePrefab = prefab;
            this._rebuildStreetProps3D();
        });

        Scene3DHelper.loadGlbPrefab('assets/models/suv.glb').then((prefab) => {
            if (!prefab || !this._scene || this._scene.destroyed) return;
            this._suvPrefab = prefab;
            const bm = this._model.activeBiome;
            if (bm === 'suburbs' || bm === 'hospital_lot' || bm === 'neon_plaza') {
                for (const slot of this._carSlots) {
                    const scale = slot.sx * 1.04;
                    Scene3DHelper.instantiateGlb(prefab, slot.group, scale, 90, scale * 0.27);
                    slot.fallback.active = false;
                }
            }
        });

        // Stage 7 Sculpted Exotic Weapon GLBs (Weapon #7 Cryo-Beam & Weapon #8 Void Chakram!)
        Scene3DHelper.loadGlbPrefab('assets/models/cryo_beam.glb').then((prefab) => {
            if (!prefab || !this._scene || this._scene.destroyed || !this._heroCryoMount) return;
            this._cryoPrefab = prefab;
            const left = Scene3DHelper.instantiateGlb(prefab, this._heroCryoMount, 1.35, 0, 0);
            left.root.transform.localPosition = new Laya.Vector3(-0.56, 1.34, 0.72);
            const right = Scene3DHelper.instantiateGlb(prefab, this._heroCryoMount, 1.35, 0, 0);
            right.root.transform.localPosition = new Laya.Vector3(0.56, 1.34, 0.72);
        });

        Scene3DHelper.loadGlbPrefab('assets/models/chakram.glb').then((prefab) => {
            if (!prefab || !this._scene || this._scene.destroyed || !this._heroChakramMount) return;
            this._chakramPrefab = prefab;
            const left = Scene3DHelper.instantiateGlb(prefab, this._heroChakramMount, 1.15, 0, 0);
            left.root.transform.localPosition = new Laya.Vector3(-0.78, 1.34, 0.45);
            const right = Scene3DHelper.instantiateGlb(prefab, this._heroChakramMount, 1.15, 0, 0);
            right.root.transform.localPosition = new Laya.Vector3(0.78, 1.34, 0.45);
            // Populate spinning 3D Void Chakram projectile pool!
            for (let i = 0; i < 16; i++) {
                const holder = new Laya.Sprite3D();
                Scene3DHelper.instantiateGlb(prefab, holder, 1.48, 0, 0);
                holder.active = false;
                this._scene.addChild(holder);
                this._chakramBulletNodes.push(holder);
            }
        });

        // Stage 7 + Stage 10 Sculpted Street Boss GLBs (Juggernaut / Plague Queen / Voltaic Warden / Drill-Reaper!)
        const bossFiles: Array<{ variant: ZrBossVariant; path: string }> = [
            { variant: 'juggernaut', path: 'assets/models/boss_juggernaut.glb' },
            { variant: 'plague_queen', path: 'assets/models/boss_plague.glb' },
            { variant: 'voltaic_warden', path: 'assets/models/boss_voltaic.glb' },
            { variant: 'driller', path: 'assets/models/boss_driller.glb' },
        ];
        for (let i = 0; i < bossFiles.length; i++) {
            const bf = bossFiles[i];
            Scene3DHelper.loadGlbPrefab(bf.path).then((prefab) => {
                if (!prefab || !this._scene || this._scene.destroyed) return;
                this._bossPrefabs[bf.variant] = prefab;
                if (this._model.boss && this._model.boss.variant === bf.variant) {
                    this._syncBossGlbVariant(bf.variant);
                }
            });
        }
    }

    private _syncBossGlbVariant(variant: ZrBossVariant): void {
        if (!this._bossVis || this._bossVis.activeVariant === variant && this._bossVis.glb) return;
        const prefab = this._bossPrefabs[variant];
        if (!prefab) return;
        while (this._bossVis.glbHolder.numChildren > 0) {
            const ch = this._bossVis.glbHolder.getChildAt(0);
            if (ch) ch.destroy(true);
        }
        const inst = Scene3DHelper.instantiateGlb(prefab, this._bossVis.glbHolder, 1.0, 0, 0);
        this._bossVis.glb = inst;
        this._bossVis.activeVariant = variant;
        this._bossVis.flashState = 0;
        this._bossVis.phase2EmissiveActive = false;
        this._bossVis.body.active = false;
        this._bossDrillNode = null;
        if (variant === 'driller') {
            const stack: Laya.Node[] = [inst.root];
            while (stack.length > 0) {
                const cur = stack.pop();
                if (!cur) continue;
                if (typeof cur.name === 'string' && cur.name.includes('BossDrill') && cur instanceof Laya.Sprite3D) {
                    this._bossDrillNode = cur;
                    break;
                }
                for (let ci = 0; ci < cur.numChildren; ci++) stack.push(cur.getChildAt(ci));
            }
        }
    }

    private _cachedHexColor(hex: string): Laya.Color {
        let c = this._colorCache.get(hex);
        if (!c) {
            c = Scene3DHelper.hexColor(hex, 1);
            this._colorCache.set(hex, c);
        }
        return c;
    }

    private _getCachedLitMat(hex: string, shininess = 0.08, specIntensity = 0.15): Laya.BlinnPhongMaterial {
        const key = `${hex}_${shininess}_${specIntensity}`;
        let m = this._litMatCache.get(key);
        if (!m) {
            m = Scene3DHelper.makeLitMat(hex, null, 1, 1, shininess, specIntensity);
            this._litMatCache.set(key, m);
        }
        return m;
    }

    private _getCachedUnlitMat(hex: string): Laya.UnlitMaterial {
        let m = this._unlitMatCache.get(hex);
        if (!m) {
            m = Scene3DHelper.makeUnlitMat(hex);
            this._unlitMatCache.set(hex, m);
        }
        return m;
    }

    private _getOrCreateZombieKindMat(kind: ZombieKind, sourceMat: Laya.Material | null | undefined): Laya.Material | null {
        if (kind === 'shambler' || !sourceMat) return null;
        const cached = this._zombieKindGlbMats[kind];
        if (cached) return cached;
        const tintHex =
            kind === 'brute'
                ? '#C0398F' // crimson-violet Brute
                : kind === 'runner'
                  ? '#93E5FF' // pale electric Runner
                  : kind === 'spitter'
                    ? '#A3E635' // toxic lime Spitter
                    : kind === 'stalker'
                      ? '#6366F1' // shadow-indigo Stalker
                      : kind === 'shield'
                        ? '#7C93B0' // armored slate Shielder
                        : kind === 'bomber'
                          ? '#FB923C' // fiery amber Bomber
                          : '#FB7185'; // crimson-rose Howler
        const cloned = sourceMat.clone() as Laya.Material;
        const pbr = cloned as Laya.PBRStandardMaterial | Laya.BlinnPhongMaterial;
        if (pbr && 'albedoColor' in pbr) {
            const c = this._cachedHexColor(tintHex);
            pbr.albedoColor = new Laya.Color(0.24 + c.r * 0.76, 0.24 + c.g * 0.76, 0.24 + c.b * 0.76, 1);
        }
        this._zombieKindGlbMats[kind] = cloned;
        return cloned;
    }

    private static _usesBruteRig(kind: ZombieKind): boolean {
        return kind === 'brute' || kind === 'bomber' || kind === 'shield' || kind === 'howler';
    }

    private _attachZombieGlb(rig: ZombieVisual): void {
        const wantBrute = ZombieRescueGameEntry._usesBruteRig(rig.kind);
        const prefab = wantBrute ? this._brutePrefab ?? this._zombiePrefab : this._zombiePrefab;
        if (!prefab) return;
        // Upgrade heavy zombies from temporary zombie.glb fallback to sculpted enemy_brute.glb seamlessly
        if (rig.glb) {
            if (wantBrute && this._brutePrefab && rig.glb.animator && !rig.glb.currentClip.startsWith('brute_')) {
                rig.glb.root.destroy(true);
                rig.glb = null;
            } else {
                return;
            }
        }
        const scaleMult = wantBrute && this._brutePrefab ? 1.82 : 1.9;
        const inst = Scene3DHelper.instantiateGlb(prefab, rig.root, rig.scale * scaleMult, -90, 0);
        Scene3DHelper.playGlbAnim(inst, 'walk', wantBrute ? 0.96 : 1.15, true);
        if (wantBrute && this._brutePrefab) {
            inst.currentClip = 'brute_walk';
        }
        if (rig.kind !== 'shambler' && !(wantBrute && this._brutePrefab && rig.kind === 'brute') && inst.renderers.length > 0) {
            const kindMat = this._getOrCreateZombieKindMat(rig.kind, inst.renderers[0].orig[0]);
            if (kindMat) {
                for (let i = 0; i < inst.renderers.length; i++) {
                    const slot = inst.renderers[i];
                    slot.orig = slot.orig.map(() => kindMat);
                    slot.r.sharedMaterial = kindMat;
                }
            }
        }
        rig.glb = inst;
        rig.fallbackRoot.active = false;
        if (rig.flashPhase === 1) {
            Scene3DHelper.setGlbOverrideMat(inst, this._matHitWhite);
        } else if (rig.flashPhase === 2) {
            Scene3DHelper.setGlbOverrideMat(inst, this._matHitYellow);
        } else if (rig.flashPhase === 3) {
            Scene3DHelper.setGlbOverrideMat(inst, this._matChilled);
        } else if (rig.flashPhase === 4) {
            Scene3DHelper.setGlbOverrideMat(inst, this._matMeleeAmber);
        } else if (rig.flashPhase === 5) {
            Scene3DHelper.setGlbOverrideMat(inst, this._matHitCrimson);
        }
    }

    private _acquireZombieVisual(z: ZombieEntity): ZombieVisual {
        const bucket = this._zombiePool[z.kind];
        if (bucket && bucket.length > 0) {
            const rig = bucket.pop()!;
            rig.root.active = true;
            rig.shadowNode.active = true;
            rig.flashPhase = 0;
            rig.barrelFlashState = 0;
            if (rig.fuseRing) rig.fuseRing.active = false;
            if (rig.shieldNode) rig.shieldNode.active = !z.shieldBroken;
            if (rig.barrelNode) {
                this._tmpV1.setValue(1, 1, 1);
                rig.barrelNode.transform.localScale = this._tmpV1;
                if (rig.barrelRenderer) rig.barrelRenderer.sharedMaterial = this._matBarrel;
            }
            this._tmpV1.setValue(0, 0, 0);
            rig.root.transform.localRotationEuler = this._tmpV1;
            this._tmpV1.setValue(1, 1, 1);
            rig.root.transform.localScale = this._tmpV1;
            if (rig.glb) {
                Scene3DHelper.setGlbOverrideMat(rig.glb, null);
                this._attachZombieGlb(rig);
            } else {
                rig.fallbackMat.albedoColor = this._cachedHexColor(rig.baseHex);
                this._attachZombieGlb(rig);
            }
            return rig;
        }
        return this._createZombieVisual(z);
    }

    private _releaseZombieVisual(rig: ZombieVisual): void {
        rig.root.active = false;
        rig.shadowNode.active = false;
        if (rig.fuseRing) rig.fuseRing.active = false;
        if (rig.glb) Scene3DHelper.setGlbOverrideMat(rig.glb, null);
        rig.flashPhase = 0;
        let bucket = this._zombiePool[rig.kind];
        if (!bucket) {
            bucket = [];
            this._zombiePool[rig.kind] = bucket;
        }
        if (bucket.length < 28) {
            bucket.push(rig);
        } else {
            rig.root.destroy(true);
        }
    }

    private _applyDistrictLighting(): void {
        // Fog tightness on thick_fog mutator & toxic acid-lime rain tint on acid_rain mutator!
        if (this._model.activeMutator === 'thick_fog') {
            this._scene.fogStart = 16;
            this._scene.fogEnd = 44;
        } else {
            this._scene.fogStart = 28;
            this._scene.fogEnd = 68;
        }
        if (this._matRainStreak) {
            const rainCol = this._matRainStreak.albedoColor;
            if (this._model.activeMutator === 'acid_rain') {
                // #A3E635 acid rain tint
                rainCol.r = 0.639;
                rainCol.g = 0.902;
                rainCol.b = 0.208;
                rainCol.a = 0.34;
            } else {
                // #93C5FD cyber-noir rain tint
                rainCol.r = 0.576;
                rainCol.g = 0.773;
                rainCol.b = 0.992;
                rainCol.a = 0.15;
            }
            this._matRainStreak.albedoColor = rainCol;
        }

        // Adapt streetlamp light color per activeBiome (zero_reactor cyan, subway_yard emerald, neon_plaza magenta-cyan)!
        const biome = this._model.activeBiome;
        for (let li = 0; li < this._streetLamps.length; li++) {
            const lp = this._streetLamps[li];
            const lampHex =
                biome === 'zero_reactor'
                    ? '#22D3EE'
                    : biome === 'subway_yard'
                      ? '#34D399'
                      : biome === 'neon_plaza'
                        ? li % 2 === 0
                            ? '#F472B6'
                            : '#22D3EE'
                        : biome === 'cargo_docks'
                          ? '#FBBF24'
                          : biome === 'hospital_lot'
                            ? '#FDE68A'
                            : '#FFE28A';
            const c = this._cachedHexColor(lampHex);
            lp.baseR = c.r;
            lp.baseG = c.g;
            lp.baseB = c.b;
            if (lp.light) {
                const lc = lp.light.color;
                lc.r = c.r;
                lc.g = c.g;
                lc.b = c.b;
                lp.light.color = lc;
            }
            const bc = lp.bulbMat.albedoColor;
            bc.r = c.r;
            bc.g = c.g;
            bc.b = c.b;
            lp.bulbMat.albedoColor = bc;
            const pc = lp.poolMat.albedoColor;
            pc.r = c.r;
            pc.g = c.g;
            pc.b = c.b;
            lp.poolMat.albedoColor = pc;
        }

        if (this._model.overtimeActive) {
            this._scene.ambientColor = this._cachedHexColor('#6E2C4E');
            this._scene.fogColor = this._cachedHexColor('#3B122C');
            this._camera.clearColor = this._cachedHexColor('#240B1F');
            this._moonLight.color = this._cachedHexColor('#FCA5A5');
            return;
        }
        const d = this._model.district;
        this._scene.ambientColor = this._cachedHexColor(d.ambientHex);
        this._scene.fogColor = this._cachedHexColor(d.fogHex);
        this._camera.clearColor = this._cachedHexColor(d.clearHex);
        this._moonLight.color = this._cachedHexColor(d.moonHex);
    }

    // ==================== 1:1 Twilight Purple-Indigo 3D Street Scene ====================

    private _build3DStreet(): void {
        this._scene = new Laya.Scene3D();
        Laya.stage.addChildAt(this._scene, 0);

        this._scene.ambientMode = Laya.AmbientMode.SolidColor;
        this._scene.ambientColor = Scene3DHelper.hexColor('#544E8C');
        this._scene.enableFog = true;
        this._scene.fogMode = Laya.FogMode.Linear;
        this._scene.fogColor = Scene3DHelper.hexColor('#27214C');
        this._scene.fogStart = 28;
        this._scene.fogEnd = 68;

        const moonSp = new Laya.Sprite3D();
        this._moonLight = moonSp.addComponent(Laya.DirectionLightCom);
        this._moonLight.color = Scene3DHelper.hexColor('#C7D0FF');
        this._moonLight.intensity = 1.15;
        moonSp.transform.localRotationEuler = new Laya.Vector3(-54, 34, 0);
        this._scene.addChild(moonSp);

        const fillSp = new Laya.Sprite3D();
        const fill = fillSp.addComponent(Laya.DirectionLightCom);
        fill.color = Scene3DHelper.hexColor('#7C69C4');
        fill.intensity = 0.45;
        fillSp.transform.localRotationEuler = new Laya.Vector3(-35, -140, 0);
        this._scene.addChild(fillSp);

        this._camera = new Laya.Camera(0, 0.5, 130);
        this._camera.clearFlag = Laya.CameraClearFlags.SolidColor;
        this._camera.clearColor = Scene3DHelper.hexColor('#1E1A3A');
        this._camera.fieldOfView = BASE_FOV;
        this._scene.addChild(this._camera);

        const roadTex = Scene3DHelper.createCanvasTexture(128, (ctx, s) => {
            ctx.fillStyle = '#33335A';
            ctx.fillRect(0, 0, s, s);
            ctx.fillStyle = '#2B2B4E';
            for (let i = 0; i < 48; i++) {
                ctx.fillRect((i * 29) % s, (i * 47) % s, 8, 5);
            }
            ctx.fillStyle = '#242442';
            ctx.fillRect(0, 0, s, 6);
            ctx.fillRect(0, s - 6, s, 6);
            ctx.fillStyle = '#B8BCDF';
            ctx.fillRect(s * 0.14, s * 0.475, s * 0.46, s * 0.05);
        });

        const sidewalkTex = Scene3DHelper.createCanvasTexture(128, (ctx, s) => {
            ctx.fillStyle = '#7E84AC';
            ctx.fillRect(0, 0, s, s);
            ctx.strokeStyle = '#5D6288';
            ctx.lineWidth = 3;
            for (let x = 0; x < s; x += 32) {
                ctx.beginPath();
                ctx.moveTo(x, 0);
                ctx.lineTo(x, s);
                ctx.stroke();
            }
            ctx.fillStyle = '#9298BE';
            ctx.fillRect(0, 0, s, 6);
        });

        const lawnTex = Scene3DHelper.createCanvasTexture(64, (ctx, s) => {
            ctx.fillStyle = '#26344E';
            ctx.fillRect(0, 0, s, s);
            ctx.fillStyle = '#2E3F5E';
            for (let y = 0; y < s; y += 16) {
                for (let x = 0; x < s; x += 16) {
                    if ((x + y) % 32 === 0) ctx.fillRect(x, y, 8, 8);
                }
            }
        });

        const matRoad = Scene3DHelper.makeLitMat('#FFFFFF', roadTex, 8, 1, 0.3, 0.38);
        const matSidewalk = Scene3DHelper.makeLitMat('#FFFFFF', sidewalkTex, 18, 1, 0.08, 0.14);
        const matLawn = Scene3DHelper.makeLitMat('#FFFFFF', lawnTex, 12, 4, 0.04, 0.05);
        const matRoof = Scene3DHelper.makeLitMat('#151324', null, 1, 1, 0.15, 0.2);
        const matGarage = Scene3DHelper.makeLitMat('#433D58');
        const matPorchGlow = Scene3DHelper.makeUnlitMat('#FFE89A');
        const matLampPost = Scene3DHelper.makeLitMat('#1F233A');
        const matLampGlow = Scene3DHelper.makeUnlitMat('#FEF08A');
        const matFence = Scene3DHelper.makeLitMat('#645158');
        const matStoneWall = Scene3DHelper.makeLitMat('#8B91BA');
        const matStoneCap = Scene3DHelper.makeLitMat('#A4AAD0');
        const matTreeGreen = Scene3DHelper.makeLitMat('#327D3D');
        const matTreeLight = Scene3DHelper.makeLitMat('#479B4F');
        const matTrunk = Scene3DHelper.makeLitMat('#3B2A30');
        const matDeadTree = Scene3DHelper.makeLitMat('#1A1424');
        const matTire = Scene3DHelper.makeLitMat('#121626');
        const matGlass = Scene3DHelper.makeLitMat('#60A5FA', null, 1, 1, 0.55, 0.65);
        this._matSidewalk = matSidewalk;
        this._matRoof = matRoof;
        this._matGarage = matGarage;
        this._matPorchGlow = matPorchGlow;
        this._matTire = matTire;
        this._matGlass = matGlass;

        // Procedural Zero-KB Decal Textures: soft shadows, warm streetlamp light pools, crisp hollow neon rings, organic splatters, 3D impact stars!
        const texShadow = Scene3DHelper.createCanvasTexture(128, (ctx, s) => {
            const c = s * 0.5;
            const gr = ctx.createRadialGradient(c, c, s * 0.04, c, c, s * 0.48);
            gr.addColorStop(0, 'rgba(6, 5, 18, 0.72)');
            gr.addColorStop(0.55, 'rgba(6, 5, 18, 0.42)');
            gr.addColorStop(1, 'rgba(6, 5, 18, 0)');
            ctx.fillStyle = gr;
            ctx.fillRect(0, 0, s, s);
        });
        const texCharShadow = Scene3DHelper.createCanvasTexture(128, (ctx, s) => {
            const c = s * 0.5;
            const gr = ctx.createRadialGradient(c, c, s * 0.06, c, c, s * 0.49);
            gr.addColorStop(0, 'rgba(3, 2, 12, 0.88)');
            gr.addColorStop(0.38, 'rgba(4, 3, 15, 0.72)');
            gr.addColorStop(0.68, 'rgba(6, 5, 18, 0.38)');
            gr.addColorStop(1, 'rgba(6, 5, 18, 0)');
            ctx.fillStyle = gr;
            ctx.fillRect(0, 0, s, s);
        });
        const texLightPool = Scene3DHelper.createCanvasTexture(128, (ctx, s) => {
            const c = s * 0.5;
            const gr = ctx.createRadialGradient(c, c, s * 0.03, c, c, s * 0.49);
            gr.addColorStop(0, 'rgba(255, 240, 175, 0.42)');
            gr.addColorStop(0.45, 'rgba(255, 214, 118, 0.16)');
            gr.addColorStop(1, 'rgba(255, 196, 90, 0)');
            ctx.fillStyle = gr;
            ctx.fillRect(0, 0, s, s);
        });
        const texHollowRing = Scene3DHelper.createCanvasTexture(128, (ctx, s) => {
            const c = s * 0.5;
            const gr = ctx.createRadialGradient(c, c, s * 0.39, c, c, s * 0.49);
            gr.addColorStop(0, 'rgba(255, 255, 255, 0)');
            gr.addColorStop(0.35, 'rgba(255, 255, 255, 0.04)');
            gr.addColorStop(0.68, 'rgba(255, 255, 255, 0.92)');
            gr.addColorStop(0.84, 'rgba(255, 255, 255, 0.28)');
            gr.addColorStop(1, 'rgba(255, 255, 255, 0)');
            ctx.fillStyle = gr;
            ctx.fillRect(0, 0, s, s);
        });
        const texSplat = Scene3DHelper.createCanvasTexture(128, (ctx, s) => {
            const c = s * 0.5;
            ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
            ctx.beginPath();
            for (let i = 0; i < 20; i++) {
                const a = (i / 20) * Math.PI * 2;
                const r = s * (0.20 + ((i * 37) % 11) * 0.011);
                const px = c + Math.cos(a) * r;
                const py = c + Math.sin(a) * r * 1.15;
                if (i === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.fill();
            // Organic satellite comic droplets
            const drops = [
                [0.24, -0.30, 0.075], [-0.26, -0.22, 0.06], [0.32, 0.14, 0.065],
                [-0.28, 0.26, 0.07], [0.06, 0.38, 0.055], [-0.08, -0.38, 0.05],
                [0.37, -0.06, 0.042], [-0.36, 0.04, 0.045], [0.18, 0.33, 0.04],
                [-0.22, -0.35, 0.036],
            ];
            for (const [dx, dy, dr] of drops) {
                ctx.beginPath();
                ctx.arc(c + dx * s, c + dy * s, dr * s, 0, Math.PI * 2);
                ctx.fill();
            }
        });
        const texHitStar = Scene3DHelper.createCanvasTexture(128, (ctx, s) => {
            const c = s * 0.5;
            const gr = ctx.createRadialGradient(c, c, 2, c, c, s * 0.45);
            gr.addColorStop(0, 'rgba(255,255,255,1)');
            gr.addColorStop(0.28, 'rgba(255,255,255,0.75)');
            gr.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = gr;
            ctx.fillRect(0, 0, s, s);
            ctx.fillStyle = 'rgba(255,255,255,0.96)';
            for (let i = 0; i < 4; i++) {
                ctx.save();
                ctx.translate(c, c);
                ctx.rotate((i * Math.PI) / 4);
                ctx.beginPath();
                ctx.moveTo(0, -s * (i % 2 === 0 ? 0.47 : 0.32));
                ctx.lineTo(s * 0.055, 0);
                ctx.lineTo(0, s * (i % 2 === 0 ? 0.47 : 0.32));
                ctx.lineTo(-s * 0.055, 0);
                ctx.closePath();
                ctx.fill();
                ctx.restore();
            }
        });
        const texSoftPuff = Scene3DHelper.createCanvasTexture(64, (ctx, s) => {
            const c = s * 0.5;
            const gr = ctx.createRadialGradient(c, c, 2, c, c, s * 0.46);
            gr.addColorStop(0, 'rgba(255,255,255,0.58)');
            gr.addColorStop(0.55, 'rgba(255,255,255,0.22)');
            gr.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = gr;
            ctx.fillRect(0, 0, s, s);
        });
        const texScorchCrater = Scene3DHelper.createCanvasTexture(128, (ctx, s) => {
            const c = s * 0.5;
            // Outer charred soot ring (#0B0A14)
            const gr = ctx.createRadialGradient(c, c, s * 0.08, c, c, s * 0.49);
            gr.addColorStop(0, 'rgba(11, 10, 20, 0.94)');
            gr.addColorStop(0.58, 'rgba(11, 10, 20, 0.86)');
            gr.addColorStop(0.84, 'rgba(11, 10, 20, 0.45)');
            gr.addColorStop(1, 'rgba(11, 10, 20, 0)');
            ctx.fillStyle = gr;
            ctx.beginPath();
            for (let i = 0; i < 24; i++) {
                const a = (i / 24) * Math.PI * 2;
                const r = s * (0.42 + ((i * 29) % 7) * 0.011);
                const px = c + Math.cos(a) * r;
                const py = c + Math.sin(a) * r;
                if (i === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.fill();
            // Glowing ember core (#F97316 -> #FDE047)
            const em = ctx.createRadialGradient(c, c, 1, c, c, s * 0.24);
            em.addColorStop(0, 'rgba(254, 240, 138, 0.92)');
            em.addColorStop(0.42, 'rgba(249, 115, 22, 0.72)');
            em.addColorStop(1, 'rgba(249, 115, 22, 0)');
            ctx.fillStyle = em;
            ctx.fillRect(0, 0, s, s);
        });
        const texFrostPatch = Scene3DHelper.createCanvasTexture(128, (ctx, s) => {
            const c = s * 0.5;
            const gr = ctx.createRadialGradient(c, c, 4, c, c, s * 0.46);
            gr.addColorStop(0, 'rgba(224, 242, 254, 0.92)');
            gr.addColorStop(0.52, 'rgba(103, 232, 249, 0.58)');
            gr.addColorStop(1, 'rgba(103, 232, 249, 0)');
            ctx.fillStyle = gr;
            ctx.fillRect(0, 0, s, s);
            ctx.strokeStyle = 'rgba(255,255,255,0.85)';
            ctx.lineWidth = 3;
            for (let i = 0; i < 6; i++) {
                const a = (i * Math.PI) / 3;
                ctx.beginPath();
                ctx.moveTo(c, c);
                ctx.lineTo(c + Math.cos(a) * s * 0.42, c + Math.sin(a) * s * 0.42);
                ctx.stroke();
            }
        });
        const texHeadlightCone = Scene3DHelper.createCanvasTexture(128, (ctx, s) => {
            // Beam points along +X (left narrow lamp origin -> right wide fading cone)
            const gr = ctx.createLinearGradient(0, 0, s, 0);
            gr.addColorStop(0, 'rgba(255, 244, 200, 0.65)');
            gr.addColorStop(0.35, 'rgba(255, 232, 165, 0.34)');
            gr.addColorStop(0.75, 'rgba(255, 220, 140, 0.11)');
            gr.addColorStop(1, 'rgba(255, 220, 140, 0)');
            ctx.fillStyle = gr;
            ctx.beginPath();
            ctx.moveTo(0, s * 0.36);
            ctx.lineTo(s, s * 0.04);
            ctx.lineTo(s, s * 0.96);
            ctx.lineTo(0, s * 0.64);
            ctx.closePath();
            ctx.fill();
        });
        const texSoftDisc = Scene3DHelper.createCanvasTexture(128, (ctx, s) => {
            const c = s * 0.5;
            const gr = ctx.createRadialGradient(c, c, 2, c, c, s * 0.49);
            gr.addColorStop(0, 'rgba(255, 255, 255, 0.52)');
            gr.addColorStop(0.62, 'rgba(255, 255, 255, 0.24)');
            gr.addColorStop(1, 'rgba(255, 255, 255, 0)');
            ctx.fillStyle = gr;
            ctx.fillRect(0, 0, s, s);
        });
        this._texHollowRing = texHollowRing;
        this._texLightPool = texLightPool;
        this._texHeadlightCone = texHeadlightCone;
        this._texSoftDisc = texSoftDisc;

        this._matShadow = Scene3DHelper.makeDecalMat(texShadow, '#FFFFFF', 1.0, false);
        this._matCharShadow = Scene3DHelper.makeDecalMat(texCharShadow, '#FFFFFF', 1.0, false);
        this._matLightPool = Scene3DHelper.makeDecalMat(texLightPool, '#FFE599', 1.0, true);
        this._matHitWhite = Scene3DHelper.makeUnlitMat('#FFFFFF');
        this._matHitYellow = Scene3DHelper.makeUnlitMat('#FEF08A');
        this._matHitEmber = Scene3DHelper.makeUnlitMat('#FB923C');
        this._matHitCrimson = Scene3DHelper.makeUnlitMat('#FF1E56');
        this._matPhaseCloak = Scene3DHelper.makeUnlitMat('#38BDF8', 0.65);
        this._matMeleeAmber = Scene3DHelper.makeUnlitMat('#FFB800');
        this._matBullet = Scene3DHelper.makeUnlitMat('#E0F2FE');
        this._matBulletCrit = Scene3DHelper.makeUnlitMat('#FDE047');
        this._matBulletOverdrive = Scene3DHelper.makeUnlitMat('#67E8F9');
        this._matOverdriveHalo = Scene3DHelper.makeDecalMat(texHollowRing, '#FACC15', 0.72, true);
        this._matRingOverdrive = Scene3DHelper.makeDecalMat(texHollowRing, '#FACC15', 0.84, true);
        this._matShellRed = Scene3DHelper.makeUnlitMat('#DC2626');
        this._matSoul = Scene3DHelper.makeUnlitMat('#38BDF8');
        this._matSoulVip = Scene3DHelper.makeUnlitMat('#FACC15');
        this._matLootTech = Scene3DHelper.makeUnlitMat('#38BDF8');
        this._matLootMod = Scene3DHelper.makeUnlitMat('#FACC15');
        this._matLootRelic = Scene3DHelper.makeUnlitMat('#E879F9');
        this._matLootSatchel = Scene3DHelper.makeLitMat('#1E293B');
        this._matSoulBeacon = Scene3DHelper.makeDecalMat(null, '#38BDF8', 0.11, true);
        this._matSoulBeaconVip = Scene3DHelper.makeDecalMat(null, '#FFB800', 0.15, true);
        this._matSoulRing = Scene3DHelper.makeDecalMat(texHollowRing, '#38BDF8', 0.44, true);
        this._matSoulRingVip = Scene3DHelper.makeDecalMat(texHollowRing, '#FFB800', 0.52, true);
        this._matExtractRing = Scene3DHelper.makeDecalMat(texHollowRing, '#4ADE80', 0.48, true);
        // Archetype Combat Aftermath Ground Decals: blood / spitter ichor / stalker ectoplasm / cryo frost / charred blast scorch!
        this._matSplatBlood = Scene3DHelper.makeDecalMat(texSplat, '#B91C1C', 0.86, false);
        this._matSplatIchor = Scene3DHelper.makeDecalMat(texSplat, '#84CC16', 0.82, false);
        this._matSplatVoid = Scene3DHelper.makeDecalMat(texSplat, '#A855F7', 0.80, false);
        this._matSplatFrost = Scene3DHelper.makeDecalMat(texFrostPatch, '#67E8F9', 0.72, true);
        this._matSplatScorch = Scene3DHelper.makeDecalMat(texScorchCrater, '#FFFFFF', 0.94, false);
        this._matSparkCyan = Scene3DHelper.makeUnlitMat('#FDE047');
        this._matSparkBlue = Scene3DHelper.makeUnlitMat('#67E8F9');
        this._matSparkEmber = Scene3DHelper.makeUnlitMat('#FB923C');
        this._matSparkPlasma = Scene3DHelper.makeUnlitMat('#F472B6');
        this._matShellBrass = Scene3DHelper.makeUnlitMat('#FACC15');
        this._matRingHit = Scene3DHelper.makeDecalMat(texHollowRing, '#BAE6FD', 0.32, true);
        this._matRingKill = Scene3DHelper.makeDecalMat(texHollowRing, '#FB923C', 0.42, true);
        this._matRingCrit = Scene3DHelper.makeDecalMat(texHollowRing, '#FFB800', 0.45, true);
        this._matRingShield = Scene3DHelper.makeDecalMat(texHollowRing, '#38BDF8', 0.42, true);
        this._matRingBomber = Scene3DHelper.makeDecalMat(texHollowRing, '#EF4444', 0.42, true);
        this._matRingBrute = Scene3DHelper.makeDecalMat(texHollowRing, '#A855F7', 0.4, true);
        this._matHitStarWhite = Scene3DHelper.makeDecalMat(texHitStar, '#FFFFFF', 0.68, true);
        this._matHitStarGold = Scene3DHelper.makeDecalMat(texHitStar, '#FDE047', 0.74, true);
        this._matHitStarBlue = Scene3DHelper.makeDecalMat(texHitStar, '#38BDF8', 0.72, true);
        this._matBlastFire = Scene3DHelper.makeDecalMat(null, '#F97316', 0.56, true);
        this._matBlastPlasma = Scene3DHelper.makeDecalMat(null, '#EC4899', 0.56, true);
        this._matBlastCryo = Scene3DHelper.makeDecalMat(null, '#67E8F9', 0.56, true);
        this._matChilled = Scene3DHelper.makeLitMat('#67E8F9', null, 1, 1, 0.45, 0.55);
        this._matGhostDash = Scene3DHelper.makeDecalMat(texSoftPuff, '#FF1E56', 0.36, true);
        this._matDustPuff = Scene3DHelper.makeDecalMat(texSoftPuff, '#B4BBD8', 0.62, false);
        this._matSmokePuff = Scene3DHelper.makeDecalMat(texSoftPuff, '#14111F', 0.72, false);
        this._matBarrel = Scene3DHelper.makeUnlitMat('#EA580C');
        this._matRiotShield = Scene3DHelper.makeUnlitMat('#2563EB');
        this._matAcidPool = Scene3DHelper.makeDecalMat(texSplat, '#84CC16', 0.78, true);
        this._matRingSpitter = Scene3DHelper.makeDecalMat(texHollowRing, '#84CC16', 0.54, true);
        this._matRingHowler = Scene3DHelper.makeDecalMat(texHollowRing, '#FF1E56', 0.42, true);
        this._matNeonSpillCyan = Scene3DHelper.makeDecalMat(texSoftDisc, '#22D3EE', 0.24, true);
        this._matNeonSpillCrimson = Scene3DHelper.makeDecalMat(texSoftDisc, '#FF1E56', 0.22, true);
        this._matNeonSpillAmber = Scene3DHelper.makeDecalMat(texSoftDisc, '#F59E0B', 0.22, true);
        this._matRainStreak = Scene3DHelper.makeDecalMat(null, '#93C5FD', 0.15, true);

        // Hoisted static materials for barrels, EMPs, generators, hives, gadgets, zombie attachments & props (ZERO GPU leaks!)
        this._colSpitLime = this._cachedHexColor('#84CC16');
        this._colBossCrimson = this._cachedHexColor('#FF1E56');
        this._matFuelBarrelRed = Scene3DHelper.makeLitMat('#DC2626', null, 1, 1, 0.4, 0.5);
        this._matFuelBarrelWarn = Scene3DHelper.makeUnlitMat('#FACC15');
        this._matEmpBox = Scene3DHelper.makeLitMat('#0F172A', null, 1, 1, 0.35, 0.4);
        this._matEmpCoil = Scene3DHelper.makeUnlitMat('#22D3EE');
        this._matGenBody = Scene3DHelper.makeLitMat('#334155', null, 1, 1, 0.3, 0.4);
        this._matGenCapIdle = Scene3DHelper.makeUnlitMat('#FFB800');
        this._matGenCapHacked = Scene3DHelper.makeUnlitMat('#4ADE80');
        this._matGenRing = Scene3DHelper.makeDecalMat(texHollowRing, '#FFB800', 0.38, true);
        this._matHiveShell = Scene3DHelper.makeLitMat('#4C0519', null, 1, 1, 0.35, 0.45);
        this._matHiveCore = Scene3DHelper.makeUnlitMat('#F43F5E');
        this._matGadgetBase = Scene3DHelper.makeLitMat('#1E293B', null, 1, 1, 0.35, 0.45);
        this._matGadgetCyan = Scene3DHelper.makeUnlitMat('#22D3EE');
        this._matGadgetIce = Scene3DHelper.makeUnlitMat('#67E8F9');
        this._matGadgetIceRing = Scene3DHelper.makeDecalMat(texHollowRing, '#67E8F9', 0.32, true);
        this._matZombieSkin = Scene3DHelper.makeLitMat('#94A39B');
        this._matSpitterSac = Scene3DHelper.makeUnlitMat('#84CC16');
        this._matHowlerCrest = Scene3DHelper.makeUnlitMat('#F43F5E');
        this._matStalkerBlade = Scene3DHelper.makeUnlitMat('#E879F9');
        this._matPropRedCross = Scene3DHelper.makeUnlitMat('#EF4444');
        this._matPropNeonCyan = Scene3DHelper.makeUnlitMat('#22D3EE');
        this._matPropReactorCore = Scene3DHelper.makeUnlitMat('#A5F3FC');
        this._matPropReactorViolet = Scene3DHelper.makeUnlitMat('#A855F7');
        this._matPropSubwayWin = Scene3DHelper.makeUnlitMat('#A7F3D0');
        this._matPropDarkSteel = Scene3DHelper.makeLitMat('#1E293B', null, 1, 1, 0.3, 0.35);
        this._matPropBunkerArmor = Scene3DHelper.makeLitMat('#0F172A', null, 1, 1, 0.38, 0.42);
        this._matPropHazard = Scene3DHelper.makeUnlitMat('#FACC15');
        this._matPropTail = Scene3DHelper.makeUnlitMat('#EF4444');
        this._matPropHead = Scene3DHelper.makeUnlitMat('#FEF3C7');
        this._matPropAcUnit = Scene3DHelper.makeLitMat('#32304C');

        Scene3DHelper.addBox(this._scene, 96, 0.6, 11.2, matRoad, 0, -0.3, 0);
        Scene3DHelper.addBox(this._scene, 96, 0.78, 2.2, matSidewalk, 0, -0.22, -6.7);
        Scene3DHelper.addBox(this._scene, 96, 0.78, 2.2, matSidewalk, 0, -0.22, 6.7);
        Scene3DHelper.addBox(this._scene, 96, 0.6, 22, matLawn, 0, -0.3, -18.5);
        Scene3DHelper.addBox(this._scene, 96, 0.6, 22, matLawn, 0, -0.3, 18.5);

        // Suburban outdoor decor (south stone garden wall, wooden fences & trees) isolated so underground biomes hide them cleanly!
        this._suburbanDecorRoot = new Laya.Sprite3D();
        this._scene.addChild(this._suburbanDecorRoot);

        for (let wx = -24; wx <= 24; wx += 3.2) {
            Scene3DHelper.addBox(this._suburbanDecorRoot, 3.0, 1.35, 0.62, matStoneWall, wx, 0.68, 8.2);
            Scene3DHelper.addBox(this._suburbanDecorRoot, 3.16, 0.22, 0.78, matStoneCap, wx, 1.42, 8.2);
            if (Math.abs(wx) % 6.4 < 0.5) {
                Scene3DHelper.addBox(this._suburbanDecorRoot, 0.78, 1.85, 0.85, matStoneCap, wx - 1.5, 0.92, 8.2);
            }
        }

        for (let fx = -22; fx <= 22; fx += 2.6) {
            if (Math.abs(fx - 0.8) < 4.5 || Math.abs(fx + 15.5) < 4.2 || Math.abs(fx - 16) < 4.2) continue;
            Scene3DHelper.addBox(this._suburbanDecorRoot, 2.45, 1.05, 0.16, matFence, fx, 0.54, -8.35);
            Scene3DHelper.addBox(this._suburbanDecorRoot, 0.22, 1.28, 0.24, matFence, fx - 1.2, 0.64, -8.35);
        }

        const treeXs = [-9.2, -5.2, 8.8, 21.8];
        for (let i = 0; i < treeXs.length; i++) {
            const tx = treeXs[i];
            Scene3DHelper.addCylinder(this._suburbanDecorRoot, 0.52, 2.5, matTrunk, tx, 1.25, -10.8);
            Scene3DHelper.addBox(this._suburbanDecorRoot, 2.5, 2.1, 2.3, i % 2 === 0 ? matTreeGreen : matTreeLight, tx, 3.2, -10.8, 12);
            Scene3DHelper.addBox(this._suburbanDecorRoot, 1.7, 1.5, 1.7, matTreeLight, tx + 0.4, 4.4, -10.5, -18);
        }
        const deadX = -6.8;
        Scene3DHelper.addCylinder(this._suburbanDecorRoot, 0.48, 3.6, matDeadTree, deadX, 1.8, -9.8);
        const b1 = Scene3DHelper.addBox(this._suburbanDecorRoot, 0.24, 2.2, 0.24, matDeadTree, deadX - 0.7, 3.8, -9.6);
        b1.transform.localRotationEuler = new Laya.Vector3(0, 0, 38);
        const b2 = Scene3DHelper.addBox(this._suburbanDecorRoot, 0.22, 2.1, 0.22, matDeadTree, deadX + 0.65, 3.9, -9.9);
        b2.transform.localRotationEuler = new Laya.Vector3(0, 0, -34);

        const lampXList = [-15.5, -4.2, 6.2, 17.2];
        let lampIdx = 0;
        for (const lx of lampXList) {
            for (const lz of [-6.4, 6.4]) {
                const bulbMat = Scene3DHelper.makeUnlitMat('#FEF08A');
                const poolMat = Scene3DHelper.makeDecalMat(texLightPool, '#FFE599', 1.0, true);
                const lampHolder = new Laya.Sprite3D();
                lampHolder.transform.localPosition = new Laya.Vector3(lx, 0, lz);
                this._scene.addChild(lampHolder);
                const lampFb = new Laya.Sprite3D();
                lampHolder.addChild(lampFb);
                Scene3DHelper.addCylinder(lampFb, 0.16, 4.8, matLampPost, 0, 2.4, 0);
                Scene3DHelper.addBox(lampFb, 0.85, 0.16, 0.24, matLampPost, lz < 0 ? 0.35 : -0.35, 4.75, 0);
                Scene3DHelper.addSphere(lampFb, 0.46, bulbMat, lz < 0 ? 0.65 : -0.65, 4.66, 0);
                this._streetLampFallbacks.push(lampFb);
                this._streetLampHolders.push({ holder: lampHolder, rotY: lz < 0 ? 0 : 180 });
                // Warm golden twilight light pool cast onto the dark street beneath every lamp!
                Scene3DHelper.addGroundDecal(
                    this._scene,
                    7.6,
                    6.8,
                    poolMat,
                    lx + (lz < 0 ? 0.65 : -0.65),
                    0.024,
                    lz < 0 ? -3.4 : 3.4
                );
                let pl: Laya.PointLightCom | null = null;
                if (lz < 0) {
                    const plSp = new Laya.Sprite3D();
                    plSp.transform.localPosition = new Laya.Vector3(lx + 0.5, 4.4, lz + 1.4);
                    pl = plSp.addComponent(Laya.PointLightCom);
                    pl.color = Scene3DHelper.hexColor('#FFE28A');
                    pl.intensity = 2.4;
                    pl.range = 14;
                    this._scene.addChild(plSp);
                }
                // Subtle cyber-noir electrical flicker on 2 lamps (indices 2 and 5)!
                this._streetLamps.push({
                    light: pl,
                    bulbMat,
                    poolMat,
                    x: lx,
                    z: lz,
                    flickers: lampIdx === 2 || lampIdx === 5,
                    phase: lampIdx * 2.17,
                    baseIntensity: 2.4,
                    baseR: 1.0,
                    baseG: 0.89,
                    baseB: 0.54,
                });
                lampIdx++;
            }
        }
        void matLampGlow;

        // 2-Light Transient Dynamic Blast/Nova/EMP PointLight Pool (illuminates rain-slicked asphalt & zombies!)
        for (let di = 0; di < 2; di++) {
            const dlSp = new Laya.Sprite3D();
            dlSp.transform.localPosition = new Laya.Vector3(0, 2.2, 0);
            const dl = dlSp.addComponent(Laya.PointLightCom);
            dl.color = Scene3DHelper.hexColor('#FF8A2B');
            dl.intensity = 0;
            dl.range = 16;
            this._scene.addChild(dlSp);
            this._dynLights.push({ node: dlSp, light: dl, life: 0, maxLife: 0.35, peakIntensity: 0, range: 16 });
        }

        this._streetPropRoot = new Laya.Sprite3D();
        this._scene.addChild(this._streetPropRoot);
        this._rebuildStreetProps3D();

        // Drifting nocturnal twilight embers & fireflies + Slanted Cyber-Noir Rain-Streak Particles!
        const matMoteEmber = Scene3DHelper.makeDecalMat(null, '#FB923C', 0.56, true);
        const matMoteGold = Scene3DHelper.makeDecalMat(null, '#FEF08A', 0.48, true);
        const matMoteCyan = Scene3DHelper.makeDecalMat(null, '#67E8F9', 0.42, true);
        for (let i = 0; i < MAX_AMBIENT_MOTES; i++) {
            const bx = -22 + ((i * 7.3) % 44);
            const by = 0.8 + ((i * 1.7) % 3.2);
            const bz = -7.5 + ((i * 4.1) % 15);
            const mMat = i % 3 === 0 ? matMoteEmber : i % 3 === 1 ? matMoteCyan : matMoteGold;
            const node = Scene3DHelper.addSphere(this._scene, i % 3 === 0 ? 0.12 : 0.095, mMat, bx, by, bz);
            this._ambientMotes.push({
                node,
                baseX: bx,
                baseY: by,
                baseZ: bz,
                speed: 0.52 + (i % 5) * 0.18,
                phase: i * 1.37,
            });
        }
        for (let ri = 0; ri < MAX_RAIN_STREAKS; ri++) {
            const ox = (((ri * 13.7) % 28) - 14);
            const oz = (((ri * 9.3) % 18) - 9);
            const ry = 0.5 + ((ri * 2.9) % 10.5);
            const rLen = 0.72 + (ri % 4) * 0.24;
            const node = Scene3DHelper.addBox(this._scene, 0.013, rLen, 0.013, this._matRainStreak, ox, ry, oz);
            node.transform.localRotationEuler = new Laya.Vector3(8, 0, 14);
            this._rainStreaks.push({
                node,
                ox,
                y: ry,
                oz,
                spd: 22.0 + (ri % 5) * 3.2,
            });
        }

        this._novaRingNode = Scene3DHelper.addGroundDecal(this._scene, 2, 2, this._matSoulRing, 0, 0.11, 0);
        this._novaRingNode.active = false;

        this._extractRingNode = Scene3DHelper.addGroundDecal(
            this._scene,
            ZR_EXTRACT_RADIUS * 2.15,
            ZR_EXTRACT_RADIUS * 2.15,
            this._matExtractRing,
            ZR_EXTRACT_X,
            0.09,
            ZR_EXTRACT_Z
        );
        this._extractRingNode.active = false;

        // Pooled 3D Burning Plasma Fuel Slick ground decals (zero-GC)
        const matFireSlick = Scene3DHelper.makeDecalMat(texLightPool, '#FF5A1F', 0.78, true);
        for (let fi = 0; fi < 6; fi++) {
            const fsNode = Scene3DHelper.addGroundDecal(this._scene, 6.8, 6.8, matFireSlick, 0, 0.068, 0);
            fsNode.active = false;
            this._fireSlickNodes.push(fsNode);
        }
        // Pooled 3D Pulsing Car Alarm 12.5m Sonic Lure Rings (amber perimeter + cyan expanding sonar wave)
        for (let ai = 0; ai < 4; ai++) {
            const outerRing = Scene3DHelper.addGroundDecal(this._scene, 1, 1, this._matSoulRingVip, 0, 0.085, 0);
            outerRing.active = false;
            this._carAlarmOuterNodes.push(outerRing);
            const sonarRing = Scene3DHelper.addGroundDecal(this._scene, 1, 1, this._matSoulRing, 0, 0.092, 0);
            sonarRing.active = false;
            this._carAlarmSonarNodes.push(sonarRing);
        }

        this._heroVis = this._createHeroVisual();
    }

    /** Dynamically rebuild 3D street cover props & biome architecture across all 6 Biomes! */
    private _rebuildStreetProps3D(): void {
        if (!this._streetPropRoot) return;
        this._carSlots.length = 0;
        while (this._streetPropRoot.numChildren > 0) {
            const ch = this._streetPropRoot.getChildAt(0);
            if (ch) ch.destroy(true);
        }
        const biome = this._model.activeBiome;
        if (this._suburbanDecorRoot) {
            this._suburbanDecorRoot.active = biome !== 'subway_yard' && biome !== 'zero_reactor';
        }
        const matStripe = this._getCachedUnlitMat(
            biome === 'cargo_docks'
                ? '#FACC15'
                : biome === 'neon_plaza'
                  ? '#EC4899'
                  : biome === 'subway_yard'
                    ? '#10B981'
                    : '#22D3EE'
        );
        const matRedCross = this._matPropRedCross;
        const matNeonCyan = this._matPropNeonCyan;
        const matReactorCore = this._matPropReactorCore;
        const matReactorViolet = this._matPropReactorViolet;
        const matSubwayWin = this._matPropSubwayWin;
        const matDarkSteel = this._matPropDarkSteel;
        const matBunkerArmor = this._matPropBunkerArmor;
        let carHeadlightIdx = 0;

        for (const pr of this._model.streetProps) {
            const group = new Laya.Sprite3D();
            group.transform.localPosition = new Laya.Vector3(pr.x, 0, pr.z);
            group.transform.localRotationEuler = new Laya.Vector3(0, pr.rotY, 0);

            if (pr.kind === 'car') {
                Scene3DHelper.addGroundDecal(group, pr.sx * 1.18, pr.sz * 1.24, this._matShadow, 0, 0.03, 0);
                const fallback = new Laya.Sprite3D();
                const matBody = this._getCachedLitMat(pr.color, 0.3, 0.35);
                const lightsNode = new Laya.Sprite3D();
                const hazardNode = new Laya.Sprite3D();
                const matHazard = this._matPropHazard;
                let headlightNode: Laya.Sprite3D | null = null;
                let headlightMat: Laya.UnlitMaterial | null = null;

                if (biome === 'zero_reactor') {
                    // 6th Biome (True Ending): Glowing Cyan/Violet Cryogenic Containment Cores (clean contact shadow only, no neon ground halo!)
                    Scene3DHelper.addBox(fallback, pr.sx, 0.44, pr.sz, matBunkerArmor, 0, 0.22, 0);
                    Scene3DHelper.addBox(fallback, pr.sx * 0.94, 0.32, pr.sz * 0.92, matDarkSteel, 0, pr.sy - 0.16, 0);
                    Scene3DHelper.addCylinder(lightsNode, pr.sz * 0.66, pr.sy * 0.72, matNeonCyan, -pr.sx * 0.24, pr.sy * 0.48, 0);
                    Scene3DHelper.addCylinder(lightsNode, pr.sz * 0.66, pr.sy * 0.72, matNeonCyan, pr.sx * 0.24, pr.sy * 0.48, 0);
                    Scene3DHelper.addCylinder(lightsNode, pr.sz * 0.34, pr.sy * 0.76, matReactorCore, -pr.sx * 0.24, pr.sy * 0.48, 0);
                    Scene3DHelper.addCylinder(lightsNode, pr.sz * 0.34, pr.sy * 0.76, matReactorCore, pr.sx * 0.24, pr.sy * 0.48, 0);
                    Scene3DHelper.addBox(lightsNode, pr.sx * 0.88, 0.16, pr.sz * 0.96, matReactorViolet, 0, pr.sy * 0.5, 0);
                    Scene3DHelper.addBox(lightsNode, pr.sx * 0.82, 0.14, pr.sz * 0.96, matReactorViolet, 0, pr.sy * 0.76, 0);
                    for (const sxOff of [-pr.sx * 0.46, 0, pr.sx * 0.46]) {
                        for (const szOff of [-pr.sz * 0.44, pr.sz * 0.44]) {
                            Scene3DHelper.addBox(fallback, 0.28, pr.sy * 0.96, 0.28, matDarkSteel, sxOff, pr.sy * 0.48, szOff);
                        }
                    }
                    Scene3DHelper.addBox(fallback, pr.sx * 0.42, 0.36, pr.sz * 0.55, matBunkerArmor, 0, pr.sy + 0.16, 0);
                    Scene3DHelper.addSphere(hazardNode, 0.48, matHazard, -pr.sx * 0.46, pr.sy + 0.1, 0);
                    Scene3DHelper.addSphere(hazardNode, 0.48, matHazard, pr.sx * 0.46, pr.sy + 0.1, 0);
                } else if (biome === 'subway_yard') {
                    // 5th Biome: Armored 3D Underground Subway Railcar + glowing cabin windows + roof HVAC + steel rails!
                    Scene3DHelper.addBox(fallback, pr.sx + 1.2, 0.06, 0.16, matDarkSteel, 0, 0.04, -pr.sz * 0.42);
                    Scene3DHelper.addBox(fallback, pr.sx + 1.2, 0.06, 0.16, matDarkSteel, 0, 0.04, pr.sz * 0.42);
                    Scene3DHelper.addBox(fallback, pr.sx * 0.96, 0.36, pr.sz * 0.86, matDarkSteel, 0, 0.24, 0);
                    Scene3DHelper.addBox(fallback, pr.sx, pr.sy * 0.78, pr.sz, matBody, 0, 0.42 + pr.sy * 0.39, 0);
                    Scene3DHelper.addBox(fallback, pr.sx * 0.96, 0.2, pr.sz * 0.88, matDarkSteel, 0, pr.sy + 0.02, 0);
                    // Twin rooftop HVAC pods
                    Scene3DHelper.addBox(fallback, 1.3, 0.28, 1.15, matDarkSteel, -1.5, pr.sy + 0.2, 0);
                    Scene3DHelper.addBox(fallback, 1.3, 0.28, 1.15, matDarkSteel, 1.5, pr.sy + 0.2, 0);
                    // Glowing emerald-tinted cabin passenger windows & side transit line stripe!
                    Scene3DHelper.addBox(lightsNode, pr.sx + 0.06, 0.16, pr.sz + 0.06, matStripe, 0, 0.92, 0);
                    for (let w = -2; w <= 2; w++) {
                        Scene3DHelper.addBox(lightsNode, 0.88, 0.62, pr.sz + 0.08, matSubwayWin, w * 1.16, 1.62, 0);
                    }
                    // Yellow transit nose warning bumpers & headlamps
                    Scene3DHelper.addBox(lightsNode, 0.16, 0.38, pr.sz * 0.84, matHazard, pr.sx * 0.5, 0.68, 0);
                    Scene3DHelper.addBox(lightsNode, 0.16, 0.38, pr.sz * 0.84, matHazard, -pr.sx * 0.5, 0.68, 0);
                    Scene3DHelper.addSphere(hazardNode, 0.44, matHazard, pr.sx * 0.49, 2.0, 0);
                    Scene3DHelper.addSphere(hazardNode, 0.44, matHazard, -pr.sx * 0.49, 2.0, 0);
                } else if (biome === 'cargo_docks') {
                    // Authentic Corrugated 3D Shipping Container with ribbed steel seams & warning stripes!
                    Scene3DHelper.addBox(fallback, pr.sx, pr.sy, pr.sz, matBody, 0, pr.sy * 0.5, 0);
                    Scene3DHelper.addBox(fallback, pr.sx + 0.08, 0.16, pr.sz + 0.08, matDarkSteel, 0, pr.sy - 0.06, 0);
                    Scene3DHelper.addBox(fallback, pr.sx + 0.08, 0.16, pr.sz + 0.08, matDarkSteel, 0, 0.08, 0);
                    for (let r = -2; r <= 2; r++) {
                        Scene3DHelper.addBox(fallback, 0.16, pr.sy * 0.78, pr.sz + 0.06, matDarkSteel, r * (pr.sx * 0.18), pr.sy * 0.5, 0);
                    }
                    Scene3DHelper.addBox(lightsNode, pr.sx * 0.75, 0.14, pr.sz + 0.09, matStripe, 0, pr.sy * 0.82, 0);
                    Scene3DHelper.addSphere(hazardNode, 0.42, matHazard, pr.sx * 0.48, pr.sy * 0.9, 0);
                    Scene3DHelper.addSphere(hazardNode, 0.42, matHazard, -pr.sx * 0.48, pr.sy * 0.9, 0);
                } else {
                    Scene3DHelper.addBox(fallback, pr.sx, pr.sy * 0.54, pr.sz, matBody, 0, pr.sy * 0.35, 0);
                    Scene3DHelper.addBox(fallback, pr.sx * 0.6, pr.sy * 0.44, pr.sz * 0.84, this._matGlass, -0.1, pr.sy * 0.82, 0);
                    for (const wx of [-pr.sx * 0.32, pr.sx * 0.32]) {
                        for (const wz of [-pr.sz * 0.46, pr.sz * 0.46]) {
                            Scene3DHelper.addBox(fallback, 0.68, 0.68, 0.32, this._matTire, wx, 0.34, wz);
                        }
                    }
                    if (biome === 'hospital_lot') {
                        Scene3DHelper.addBox(lightsNode, 0.42, 0.22, 0.95, matRedCross, 0.4, pr.sy * 1.1, 0);
                    } else if (biome === 'neon_plaza') {
                        Scene3DHelper.addBox(lightsNode, 0.65, 0.18, 0.32, matNeonCyan, 0, pr.sy * 1.08, 0);
                    }
                    const matTail = this._matPropTail;
                    const matHead = this._matPropHead;
                    Scene3DHelper.addBox(lightsNode, 0.14, 0.2, 0.34, matHead, pr.sx * 0.48, 0.72, -pr.sz * 0.32);
                    Scene3DHelper.addBox(lightsNode, 0.14, 0.2, 0.34, matHead, pr.sx * 0.48, 0.72, pr.sz * 0.32);
                    Scene3DHelper.addBox(lightsNode, 0.14, 0.2, 0.32, matTail, -pr.sx * 0.48, 0.74, -pr.sz * 0.32);
                    Scene3DHelper.addBox(lightsNode, 0.14, 0.2, 0.32, matTail, -pr.sx * 0.48, 0.74, pr.sz * 0.32);
                    Scene3DHelper.addSphere(hazardNode, 0.46, matHazard, pr.sx * 0.5, 0.74, -pr.sz * 0.35);
                    Scene3DHelper.addSphere(hazardNode, 0.46, matHazard, pr.sx * 0.5, 0.74, pr.sz * 0.35);
                    Scene3DHelper.addSphere(hazardNode, 0.46, matHazard, -pr.sx * 0.5, 0.74, -pr.sz * 0.35);
                    Scene3DHelper.addSphere(hazardNode, 0.46, matHazard, -pr.sx * 0.5, 0.74, pr.sz * 0.35);
                    // Reuse pooled headlight cone materials across biome rebuilds (zero GPU leaks!)
                    let hlMat = this._carHeadlightMats[carHeadlightIdx];
                    if (!hlMat) {
                        hlMat = Scene3DHelper.makeDecalMat(this._texHeadlightCone, '#FEF3C7', 0.54, true);
                        this._carHeadlightMats[carHeadlightIdx] = hlMat;
                    } else {
                        const hc = hlMat.albedoColor;
                        hc.r = 0.996;
                        hc.g = 0.953;
                        hc.b = 0.78;
                        hc.a = 0.54;
                        hlMat.albedoColor = hc;
                    }
                    carHeadlightIdx++;
                    headlightMat = hlMat;
                    headlightNode = new Laya.Sprite3D();
                    Scene3DHelper.addGroundDecal(headlightNode, 4.6, 1.55, headlightMat, pr.sx * 0.5 + 2.25, 0.036, -pr.sz * 0.31, -4);
                    Scene3DHelper.addGroundDecal(headlightNode, 4.6, 1.55, headlightMat, pr.sx * 0.5 + 2.25, 0.036, pr.sz * 0.31, 4);
                    group.addChild(headlightNode);
                }

                group.addChild(fallback);
                group.addChild(lightsNode);
                hazardNode.active = false;
                group.addChild(hazardNode);

                if ((biome === 'suburbs' || biome === 'hospital_lot' || biome === 'neon_plaza') && this._suvPrefab) {
                    const scale = pr.sx * 1.04;
                    Scene3DHelper.instantiateGlb(this._suvPrefab, group, scale, 90, scale * 0.27);
                    fallback.active = false;
                }

                this._carSlots.push({
                    group,
                    fallback,
                    lightsNode,
                    hazardNode,
                    headlightNode,
                    headlightMat,
                    damageHits: 0,
                    x: pr.x,
                    z: pr.z,
                    sx: pr.sx,
                    rotY: pr.rotY,
                    carBounceTimer: 0,
                    bounceAmp: 0,
                    tiltDirX: 0,
                    tiltDirZ: 1,
                    hazardTimer: 0,
                });
            } else if (biome === 'zero_reactor') {
                // Dark Industrial Cryo-Reactor Bunker Walls (Zero suburban roofs / porches!)
                const matWall = this._getCachedLitMat(pr.color, 0.32, 0.38);
                Scene3DHelper.addBox(group, pr.sx, pr.sy * 0.88, pr.sz, matWall, 0, pr.sy * 0.44, 0);
                Scene3DHelper.addBox(group, pr.sx + 0.45, 0.42, pr.sz + 0.45, matBunkerArmor, 0, pr.sy * 0.91, 0);
                Scene3DHelper.addBox(group, pr.sx * 0.64, 0.65, pr.sz * 0.56, matDarkSteel, 0, pr.sy * 1.0, 0);
                const faceZ = pr.z < 0 ? pr.sz * 0.5 : -pr.sz * 0.5;
                const sign = pr.z < 0 ? 1 : -1;
                for (let rib = -1; rib <= 1; rib++) {
                    Scene3DHelper.addBox(group, 0.52, pr.sy * 0.86, 0.44, matDarkSteel, rib * (pr.sx * 0.34), pr.sy * 0.43, faceZ + sign * 0.16);
                }
                Scene3DHelper.addBox(group, pr.sx * 0.9, 0.24, 0.22, matNeonCyan, 0, pr.sy * 0.72, faceZ + sign * 0.12);
                Scene3DHelper.addBox(group, pr.sx * 0.84, 0.16, 0.2, matReactorViolet, 0, pr.sy * 0.54, faceZ + sign * 0.12);
                Scene3DHelper.addBox(group, 3.8, 2.5, 0.22, matBunkerArmor, 0, 1.28, faceZ + sign * 0.1);
                Scene3DHelper.addBox(group, 2.8, 0.16, 0.26, matReactorCore, 0, 2.58, faceZ + sign * 0.12);
            } else {
                const matWall = this._getCachedLitMat(pr.color);
                const matWindowWarm = this._getCachedUnlitMat(
                    biome === 'neon_plaza' ? '#F0ABFC' : biome === 'cargo_docks' ? '#38BDF8' : '#FDE68A'
                );
                const matAcUnit = this._matPropAcUnit;
                Scene3DHelper.addBox(group, pr.sx, pr.sy * 0.68, pr.sz, matWall, 0, pr.sy * 0.34, 0);
                Scene3DHelper.addBox(group, pr.sx + 0.7, pr.sy * 0.24, pr.sz + 0.7, this._matRoof, 0, pr.sy * 0.78, 0);
                Scene3DHelper.addBox(group, pr.sx * 0.72, pr.sy * 0.22, pr.sz * 0.68, this._matRoof, 0, pr.sy * 0.98, 0);
                Scene3DHelper.addBox(group, 1.35, 0.48, 1.15, matAcUnit, pr.sx * 0.22, pr.sy * 1.12, 0.3);
                Scene3DHelper.addBox(group, 1.8, 0.14, 1.1, matWindowWarm, -pr.sx * 0.14, pr.sy * 1.1, -0.2);
                const faceZ = pr.z < 0 ? pr.sz * 0.5 : -pr.sz * 0.5;
                const sign = pr.z < 0 ? 1 : -1;
                if (biome === 'neon_plaza') {
                    Scene3DHelper.addBox(group, pr.sx * 0.88, 0.22, 0.22, matStripe, 0, pr.sy * 0.66, faceZ + sign * 0.1);
                    Scene3DHelper.addBox(group, pr.sx * 0.82, 0.16, 0.2, matNeonCyan, 0, pr.sy * 0.28, faceZ + sign * 0.1);
                } else if (biome === 'hospital_lot') {
                    Scene3DHelper.addBox(group, 1.5, 0.38, 0.18, matRedCross, 0, pr.sy * 0.52, faceZ + sign * 0.1);
                    Scene3DHelper.addBox(group, 0.38, 1.5, 0.18, matRedCross, 0, pr.sy * 0.52, faceZ + sign * 0.1);
                } else if (biome === 'cargo_docks') {
                    Scene3DHelper.addBox(group, pr.sx * 0.88, 0.24, 0.2, matStripe, 0, pr.sy * 0.62, faceZ + sign * 0.1);
                    Scene3DHelper.addBox(group, 3.6, 2.5, 0.16, matDarkSteel, 0, 1.3, faceZ + sign * 0.08);
                } else if (biome === 'subway_yard') {
                    Scene3DHelper.addBox(group, pr.sx * 0.92, 0.24, 0.22, matStripe, 0, pr.sy * 0.64, faceZ + sign * 0.1);
                    Scene3DHelper.addBox(group, pr.sx * 0.62, 0.18, 0.18, matSubwayWin, 0, pr.sy * 0.44, faceZ + sign * 0.1);
                    Scene3DHelper.addBox(group, 4.2, 2.6, 0.18, matDarkSteel, 0, 1.32, faceZ + sign * 0.08);
                } else {
                    Scene3DHelper.addBox(group, 3.0, 2.7, 0.16, this._matPorchGlow, -1.6, 1.45, faceZ + sign * 0.06);
                    Scene3DHelper.addBox(group, 1.25, 1.05, 0.16, matWindowWarm, 2.1, 2.55, faceZ + sign * 0.07);
                    Scene3DHelper.addBox(group, 3.4, 0.28, 1.45, this._matSidewalk, -1.6, 0.16, faceZ + sign * 0.7);
                    Scene3DHelper.addBox(group, 0.22, 2.6, 0.22, matWall, -3.1, 1.4, faceZ + sign * 1.25);
                    Scene3DHelper.addBox(group, 0.22, 2.6, 0.22, matWall, -0.1, 1.4, faceZ + sign * 1.25);
                    Scene3DHelper.addBox(group, 3.6, 0.35, 1.8, this._matRoof, -1.6, 2.85, faceZ + sign * 0.85);
                    Scene3DHelper.addBox(group, 2.8, 2.1, 0.16, this._matGarage, 2.1, 1.1, faceZ + sign * 0.06);
                }
                if (pr.z < 0) {
                    Scene3DHelper.addGroundDecal(group, 5.2, 4.4, this._matLightPool, -1.6, 0.19, faceZ + 2.4);
                    // Subtle colored neon storefront sidewalk spill pools for cyber-noir depth!
                    const spillMat =
                        biome === 'neon_plaza'
                            ? pr.x < 0
                                ? this._matNeonSpillCrimson
                                : this._matNeonSpillCyan
                            : biome === 'hospital_lot'
                              ? this._matNeonSpillCrimson
                              : biome === 'cargo_docks'
                                ? this._matNeonSpillAmber
                                : pr.x > 0
                                  ? this._matNeonSpillCyan
                                  : this._matNeonSpillCrimson;
                    Scene3DHelper.addGroundDecal(group, 6.2, 3.6, spillMat, 1.4, 0.2, faceZ + 3.0);
                } else {
                    const sSpillMat = pr.x < 0 ? this._matNeonSpillCyan : this._matNeonSpillCrimson;
                    Scene3DHelper.addGroundDecal(group, 5.8, 3.4, sSpillMat, 0, 0.2, faceZ - 3.0);
                }
            }
            this._streetPropRoot.addChild(group);
        }

        // Sculpted Tripo Neon Tactical Street Barricades framing road edges & checkpoints across all 6 biomes!
        if (this._barricadePrefab) {
            const spots: Array<[number, number, number]> = [
                [-19.8, -6.5, 8],
                [-19.8, 6.6, -12],
                [19.8, -6.5, -10],
                [19.8, 6.6, 14],
                [-9.8, -7.2, 4],
                [9.8, 7.2, -6],
            ];
            for (const [bx, bz, rotY] of spots) {
                const inst = Scene3DHelper.instantiateGlb(this._barricadePrefab, this._streetPropRoot, 1.48, rotY, 0);
                inst.root.transform.localPosition = new Laya.Vector3(bx, 0, bz);
            }
        }
    }

    private _initVfxPools(): void {
        for (let i = 0; i < MAX_BULLET_POOL; i++) {
            const node = Scene3DHelper.addBox(this._scene, 0.14, 0.14, 1.35, this._matBullet, 0, -10, 0);
            node.active = false;
            this._bulletPool.push(node);
            const mr = node.getComponent(Laya.MeshRenderer);
            if (mr) this._bulletRenderers.push(mr);
        }
        for (let i = 0; i < MAX_SPLAT_POOL; i++) {
            const node = Scene3DHelper.addGroundDecal(this._scene, 1, 1, this._matSplatBlood, 0, -10, 0);
            node.active = false;
            const mr = node.getComponent(Laya.MeshRenderer);
            this._splatPool.push({ node, renderer: mr, active: false, life: 0, maxLife: 5.5, sx: 1, sz: 1 });
        }
        for (let i = 0; i < MAX_SPARK_POOL; i++) {
            const node = Scene3DHelper.addBox(this._scene, 0.15, 0.15, 0.22, this._matSparkCyan, 0, -10, 0);
            node.active = false;
            this._sparkPool.push({
                node,
                active: false,
                x: 0,
                y: 0,
                z: 0,
                vx: 0,
                vy: 0,
                vz: 0,
                life: 0,
                maxLife: 0.25,
            });
            const mr = node.getComponent(Laya.MeshRenderer);
            if (mr) this._sparkRenderers.push(mr);
        }
        for (let i = 0; i < MAX_STARBURST_POOL; i++) {
            this._starbursts.push({
                active: false,
                wx: 0,
                wy: 0,
                wz: 0,
                vx: 0,
                vz: 0,
                text: '',
                crit: false,
                kill: false,
                isTextTag: false,
                color: '#F97316',
                life: 0,
                maxLife: 0.55,
            });
        }
        for (let i = 0; i < MAX_ARC_BOLTS; i++) {
            this._arcBolts.push({ active: false, x1: 0, z1: 0, x2: 0, z2: 0, life: 0, maxLife: 0.22, seed: i * 1.73 });
        }
        for (let i = 0; i < MAX_BEAM_TRACERS; i++) {
            this._beamTracers.push({ active: false, x1: 0, z1: 0, x2: 0, z2: 0, life: 0, maxLife: 0.12, kind: 'cryo' });
        }
        for (let i = 0; i < 24; i++) {
            this._hitAggPool.push({
                dmg: 0,
                x: 0,
                z: 0,
                knockX: 0,
                knockZ: 0,
                crit: false,
                kill: false,
                overkill: false,
                headshot: false,
                zombieKind: 'shambler',
            });
        }
        for (let i = 0; i < MAX_SHELL_POOL; i++) {
            const node = Scene3DHelper.addBox(this._scene, 0.06, 0.06, 0.17, this._matShellBrass, 0, -10, 0);
            node.active = false;
            const mr = node.getComponent(Laya.MeshRenderer);
            this._shellPool.push({
                node,
                renderer: mr,
                scaleMult: 1.0,
                active: false,
                bounced: false,
                x: 0,
                y: 0,
                z: 0,
                vx: 0,
                vy: 0,
                vz: 0,
                rx: 0,
                ry: 0,
                vrx: 0,
                vry: 0,
                life: 0,
                maxLife: 2.4,
            });
        }
        for (let i = 0; i < MAX_RING_POOL; i++) {
            const node = Scene3DHelper.addGroundDecal(this._scene, 1, 1, this._matRingKill, 0, -10, 0);
            node.active = false;
            const mr = node.getComponent(Laya.MeshRenderer);
            if (mr) {
                this._ringPool.push({ node, renderer: mr, active: false, r0: 0.6, r1: 2.6, life: 0, maxLife: 0.24 });
            }
        }
        for (let i = 0; i < MAX_WISP_POOL; i++) {
            const node = Scene3DHelper.addSphere(this._scene, 0.34, this._matSoul, 0, -10, 0);
            node.active = false;
            this._wispPool.push({ node, active: false, sx: 0, sy: 1, sz: 0, peakY: 2.2, t: 0, dur: 0.42 });
        }
        for (let i = 0; i < MAX_BLAST_POOL; i++) {
            const node = Scene3DHelper.addSphere(this._scene, 1, this._matBlastFire, 0, -10, 0);
            node.active = false;
            const mr = node.getComponent(Laya.MeshRenderer);
            const coreNode = Scene3DHelper.addSphere(this._scene, 0.65, this._matHitWhite, 0, -10, 0);
            coreNode.active = false;
            this._blastPool.push({ node, coreNode, renderer: mr, active: false, maxR: 4, life: 0, maxLife: 0.28 });
        }
        // 4-Slot Translucent 3D Twin-Gun Hero Silhouette Dash Ghost Pool (replaces flat pink floor circles!)
        for (let i = 0; i < MAX_DASH_SILHOUETTES; i++) {
            const root = new Laya.Sprite3D();
            const mat = Scene3DHelper.makeDecalMat(null, '#38BDF8', 0.56, true);
            Scene3DHelper.addBox(root, 0.24, 0.68, 0.24, mat, -0.17, 0.34, 0);
            Scene3DHelper.addBox(root, 0.24, 0.68, 0.24, mat, 0.17, 0.34, 0);
            Scene3DHelper.addBox(root, 0.66, 0.82, 0.4, mat, 0, 1.06, 0);
            Scene3DHelper.addBox(root, 0.46, 0.46, 0.46, mat, 0, 1.66, 0);
            Scene3DHelper.addBox(root, 0.12, 0.14, 0.56, mat, -0.44, 1.18, 0.56);
            Scene3DHelper.addBox(root, 0.12, 0.14, 0.56, mat, 0.44, 1.18, 0.56);
            root.active = false;
            this._scene.addChild(root);
            this._dashSilhouettes.push({ root, mat, active: false, life: 0, maxLife: 0.24, r: 0.22, g: 0.74, b: 0.97 });
        }
        // Reusable 3D Ground Arrival Sigil Pool for Stalker (violet) & Voltaic Warden (electric cyan) 0.45s telegraphs!
        for (let i = 0; i < MAX_BLINK_SIGILS; i++) {
            const root = new Laya.Sprite3D();
            const outerMat = Scene3DHelper.makeDecalMat(this._texHollowRing, '#E879F9', 0.85, true);
            const innerMat = Scene3DHelper.makeDecalMat(this._texHollowRing, '#FFFFFF', 0.75, true);
            const outer = Scene3DHelper.addGroundDecal(root, 2.4, 2.4, outerMat, 0, 0.12, 0);
            const inner = Scene3DHelper.addGroundDecal(root, 2.4, 2.4, innerMat, 0, 0.13, 0);
            root.active = false;
            this._scene.addChild(root);
            this._blinkSigils.push({ root, outer, inner, outerMat, innerMat });
        }
        for (let i = 0; i < MAX_GHOST_POOL; i++) {
            const node = Scene3DHelper.addGroundDecal(this._scene, 1, 1, this._matGhostDash, 0, -10, 0);
            node.active = false;
            const mr = node.getComponent(Laya.MeshRenderer);
            if (mr) {
                this._ghostPool.push({
                    node,
                    renderer: mr,
                    active: false,
                    baseS: 0.5,
                    endS: 1.2,
                    vy: 0.15,
                    x: 0,
                    y: 0.08,
                    z: 0,
                    life: 0,
                    maxLife: 0.28,
                });
            }
        }
        for (let i = 0; i < MAX_HITFLASH_POOL; i++) {
            const node = Scene3DHelper.addGroundDecal(this._scene, 1, 1, this._matHitStarWhite, 0, -10, 0);
            node.active = false;
            const mr = node.getComponent(Laya.MeshRenderer);
            if (mr) {
                this._hitFlashPool.push({ node, renderer: mr, active: false, baseS: 1.1, life: 0, maxLife: 0.07 });
            }
        }

        // Parachute Air-Drop Supply Crate 3D node (clean grounded shadow, no permanent neon ring)
        this._crateNode = new Laya.Sprite3D();
        const matCrateGold = Scene3DHelper.makeLitMat('#D97706', null, 1, 1, 0.4, 0.5);
        const matCrateTrim = Scene3DHelper.makeUnlitMat('#FACC15');
        Scene3DHelper.addGroundDecal(this._crateNode, 1.85, 1.85, this._matShadow, 0, 0.04, 0);
        Scene3DHelper.addBox(this._crateNode, 1.35, 1.0, 1.35, matCrateGold, 0, 0.5, 0);
        Scene3DHelper.addBox(this._crateNode, 1.42, 0.16, 1.42, matCrateTrim, 0, 0.52, 0);
        Scene3DHelper.addCylinder(this._crateNode, 0.18, 3.8, this._matSoulBeaconVip, 0, 2.2, 0);
        this._crateNode.active = false;
        this._scene.addChild(this._crateNode);

        // Orbital Companion 「幽灵伴飞翼机 / SOUL WINGMAN」 3D Hover-Drone!
        const wmRoot = new Laya.Sprite3D();
        const matWmCore = Scene3DHelper.makeUnlitMat('#22D3EE');
        const matWmGold = Scene3DHelper.makeUnlitMat('#FACC15');
        const matWmHull = Scene3DHelper.makeLitMat('#0F172A', null, 1, 1, 0.5, 0.65);
        Scene3DHelper.addBox(wmRoot, 0.58, 0.38, 0.58, matWmHull, 0, 0, 0, 45);
        Scene3DHelper.addSphere(wmRoot, 0.34, matWmCore, 0, 0.08, 0);
        const wmRing = new Laya.Sprite3D();
        Scene3DHelper.addBox(wmRing, 1.15, 0.08, 0.16, matWmGold, 0, 0, 0);
        Scene3DHelper.addBox(wmRing, 0.16, 0.08, 1.15, matWmGold, 0, 0, 0);
        wmRoot.addChild(wmRing);
        wmRoot.active = false;
        this._scene.addChild(wmRoot);
        this._wingmanNode = { root: wmRoot, ring: wmRing };

        // Stage 12: 3D Holographic Midnight Ghost Racer (NIGHT SHADOW / PB / Friend Ghost) + 4-Orb Afterimage Trail!
        this._socialGhostNode = new Laya.Sprite3D();
        const matGhBody = Scene3DHelper.makeUnlitMat('#22D3EE', 0.56);
        const matGhCore = Scene3DHelper.makeUnlitMat('#E0F2FE', 0.9);
        const matGhAcc = Scene3DHelper.makeUnlitMat('#38BDF8', 0.78);
        Scene3DHelper.addBox(this._socialGhostNode, 0.58, 0.96, 0.38, matGhBody, 0, 1.05, 0);
        Scene3DHelper.addSphere(this._socialGhostNode, 0.42, matGhCore, 0, 1.82, 0);
        Scene3DHelper.addBox(this._socialGhostNode, 0.32, 0.14, 0.3, matGhAcc, 0, 1.84, 0.14);
        Scene3DHelper.addBox(this._socialGhostNode, 0.22, 0.72, 0.22, matGhBody, -0.18, 0.36, 0);
        Scene3DHelper.addBox(this._socialGhostNode, 0.22, 0.72, 0.22, matGhBody, 0.18, 0.36, 0);
        // Twin Holographic Pistols silhouette!
        Scene3DHelper.addBox(this._socialGhostNode, 0.12, 0.14, 0.56, matGhCore, -0.44, 1.18, 0.36);
        Scene3DHelper.addBox(this._socialGhostNode, 0.12, 0.14, 0.56, matGhCore, 0.44, 1.18, 0.36);
        Scene3DHelper.addGroundDecal(this._socialGhostNode, 1.35, 1.35, this._matShadow, 0, 0.04, 0);
        this._socialGhostNode.active = false;
        this._scene.addChild(this._socialGhostNode);
        this._socialGhostTrail = [];
        for (let gi = 0; gi < 4; gi++) {
            const tr = new Laya.Sprite3D();
            const matTr = Scene3DHelper.makeUnlitMat('#38BDF8', 0.38 - gi * 0.07);
            Scene3DHelper.addSphere(tr, 0.34 - gi * 0.05, matTr, 0, 1.15, 0);
            tr.active = false;
            this._scene.addChild(tr);
            this._socialGhostTrail.push(tr);
        }

        // Stage 13: Rotating Golden 3D Collectible Intel Tape + Vertical Hologram Beacon!
        this._intelTapeNode = new Laya.Sprite3D();
        const matIntelGold = Scene3DHelper.makeUnlitMat('#FACC15', 0.94);
        const matIntelBeam = Scene3DHelper.makeUnlitMat('#FDE047', 0.34);
        this._intelTapeCore = new Laya.Sprite3D();
        Scene3DHelper.addBox(this._intelTapeCore, 0.72, 0.44, 0.24, matIntelGold, 0, 0, 0);
        Scene3DHelper.addBox(this._intelTapeCore, 0.22, 0.22, 0.28, matGhCore, -0.18, 0, 0);
        Scene3DHelper.addBox(this._intelTapeCore, 0.22, 0.22, 0.28, matGhCore, 0.18, 0, 0);
        this._intelTapeNode.addChild(this._intelTapeCore);
        Scene3DHelper.addCylinder(this._intelTapeNode, 0.16, 4.0, matIntelBeam, 0, 2.0, 0);
        Scene3DHelper.addGroundDecal(this._intelTapeNode, 1.25, 1.25, this._matShadow, 0, 0.04, 0);
        this._intelTapeNode.active = false;
        this._scene.addChild(this._intelTapeNode);

        // 4th Endless Mission: Armored 3D Tactical Evac Convoy Van + Flashing Lightbar + Green Escort Aura!
        const cvRoot = new Laya.Sprite3D();
        const matVanArmor = Scene3DHelper.makeLitMat('#1E3A5F', null, 1, 1, 0.45, 0.6);
        const matVanDark = Scene3DHelper.makeLitMat('#0F172A', null, 1, 1, 0.35, 0.45);
        const matVanStripe = Scene3DHelper.makeUnlitMat('#4ADE80');
        const matVanRed = Scene3DHelper.makeUnlitMat('#EF4444');
        const matVanBlue = Scene3DHelper.makeUnlitMat('#38BDF8');
        const matVanHead = Scene3DHelper.makeUnlitMat('#FEF08A');
        Scene3DHelper.addGroundDecal(cvRoot, 5.6, 3.2, this._matShadow, 0, 0.04, 0);
        const cvHaloMat = Scene3DHelper.makeDecalMat(this._texHollowRing, '#4ADE80', 0.32, true);
        const cvHalo = Scene3DHelper.addGroundDecal(cvRoot, 11.4, 11.4, cvHaloMat, 0, 0.075, 0);
        Scene3DHelper.addBox(cvRoot, 4.8, 1.55, 2.35, matVanArmor, 0, 1.05, 0);
        Scene3DHelper.addBox(cvRoot, 3.6, 0.72, 2.15, matVanDark, -0.35, 2.05, 0);
        Scene3DHelper.addBox(cvRoot, 0.16, 0.52, 1.85, matVanBlue, 1.48, 1.98, 0);
        Scene3DHelper.addBox(cvRoot, 4.92, 0.16, 2.42, matVanStripe, 0, 1.18, 0);
        Scene3DHelper.addBox(cvRoot, 0.25, 0.42, 2.25, matVanHead, 2.42, 0.78, 0);
        for (const wx of [-1.55, 1.55]) {
            for (const wz of [-1.12, 1.12]) {
                Scene3DHelper.addBox(cvRoot, 0.84, 0.84, 0.36, matVanDark, wx, 0.42, wz);
            }
        }
        const cvLightL = Scene3DHelper.addBox(cvRoot, 0.32, 0.22, 0.72, matVanRed, 0.1, 2.52, -0.45);
        const cvLightR = Scene3DHelper.addBox(cvRoot, 0.32, 0.22, 0.72, matVanBlue, 0.1, 2.52, 0.45);
        cvRoot.active = false;
        this._scene.addChild(cvRoot);
        this._convoyNode = { root: cvRoot, halo: cvHalo, lightL: cvLightL, lightR: cvLightR };

        // District 5 Final Street Boss — Towering 3.2m ABOMINATION JUGGERNAUT + Crimson Charge/Slam Telegraphs!
        const bossRoot = new Laya.Sprite3D();
        const bossBody = new Laya.Sprite3D();
        bossRoot.addChild(bossBody);
        const bossArmorMat = Scene3DHelper.makeLitMat('#7F1D1D', null, 1, 1, 0.35, 0.45);
        const bossDarkMat = Scene3DHelper.makeLitMat('#18181B', null, 1, 1, 0.3, 0.35);
        const bossGlowMat = Scene3DHelper.makeUnlitMat('#F97316');
        const bossEyeMat = Scene3DHelper.makeUnlitMat('#FACC15');
        // Hulking legs, massive chest, horned pauldrons & glowing dorsal spikes
        Scene3DHelper.addBox(bossBody, 0.72, 1.25, 0.78, bossDarkMat, -0.62, 0.62, 0);
        Scene3DHelper.addBox(bossBody, 0.72, 1.25, 0.78, bossDarkMat, 0.62, 0.62, 0);
        Scene3DHelper.addBox(bossBody, 2.05, 1.55, 1.35, bossArmorMat, 0, 1.82, 0);
        Scene3DHelper.addBox(bossBody, 0.85, 0.85, 0.95, bossDarkMat, -1.32, 2.25, 0.05);
        Scene3DHelper.addBox(bossBody, 0.85, 0.85, 0.95, bossDarkMat, 1.32, 2.25, 0.05);
        Scene3DHelper.addBox(bossBody, 0.58, 1.45, 0.62, bossArmorMat, -1.38, 1.32, 0.35);
        Scene3DHelper.addBox(bossBody, 0.58, 1.45, 0.62, bossArmorMat, 1.38, 1.32, 0.35);
        Scene3DHelper.addBox(bossBody, 0.95, 0.78, 0.88, bossDarkMat, 0, 2.82, 0.25);
        Scene3DHelper.addBox(bossBody, 0.72, 0.18, 0.2, bossEyeMat, 0, 2.86, 0.68);
        Scene3DHelper.addBox(bossBody, 0.32, 0.75, 0.32, bossGlowMat, -0.45, 2.75, -0.45);
        Scene3DHelper.addBox(bossBody, 0.32, 0.75, 0.32, bossGlowMat, 0.45, 2.75, -0.45);
        Scene3DHelper.addGroundDecal(bossRoot, 3.8, 3.8, this._matShadow, 0, 0.048, 0);
        // Crimson Bull-Charge Lane Telegraph (projects forward along boss.yaw with animated chevrons + lock-in flash!)
        const chargeLane = new Laya.Sprite3D();
        const chargeLaneMat = Scene3DHelper.makeUnlitMat('#FF1E56', 0.24);
        const chargeRailMat = Scene3DHelper.makeUnlitMat('#FF1E56', 0.88);
        const chargeChevronMat = Scene3DHelper.makeUnlitMat('#FFB800', 0.9);
        Scene3DHelper.addBox(chargeLane, 2.9, 0.06, 14.5, chargeLaneMat, 0, 0.11, 7.5);
        Scene3DHelper.addBox(chargeLane, 0.14, 0.08, 14.5, chargeRailMat, -1.42, 0.125, 7.5);
        Scene3DHelper.addBox(chargeLane, 0.14, 0.08, 14.5, chargeRailMat, 1.42, 0.125, 7.5);
        const chargeChevrons: Laya.Sprite3D[] = [];
        for (let ci = 0; ci < 4; ci++) {
            const chev = new Laya.Sprite3D();
            const armL = Scene3DHelper.addBox(chev, 0.16, 0.08, 1.35, chargeChevronMat, -0.46, 0.135, 0, -40);
            const armR = Scene3DHelper.addBox(chev, 0.16, 0.08, 1.35, chargeChevronMat, 0.46, 0.135, 0, 40);
            void armL;
            void armR;
            chargeLane.addChild(chev);
            chargeChevrons.push(chev);
        }
        bossRoot.addChild(chargeLane);
        chargeLane.active = false;
        // Static Outer Crimson Boundary Ring at EXACT 4.6m hit radius (9.2m diameter) + Inner Filling Slam Ring!
        const slamOuterMat = Scene3DHelper.makeDecalMat(this._texHollowRing, '#FF1E56', 0.92, true);
        const slamOuterRing = Scene3DHelper.addGroundDecal(bossRoot, 9.2, 9.2, slamOuterMat, 0, 0.135, 0);
        slamOuterRing.active = false;
        const slamInnerMat = Scene3DHelper.makeDecalMat(this._texSoftDisc, '#FF1E56', 0.44, true);
        const slamRing = Scene3DHelper.addGroundDecal(bossRoot, 9.2, 9.2, slamInnerMat, 0, 0.125, 0);
        slamRing.active = false;
        // GLB-compatible Phase-2 Crimson Enrage Ground Aura Ring + Soft Emissive Floor Glow
        const phase2AuraMat = Scene3DHelper.makeDecalMat(this._texHollowRing, '#FF1E56', 0.85, true);
        const phase2AuraRing = Scene3DHelper.addGroundDecal(bossRoot, 5.4, 5.4, phase2AuraMat, 0, 0.105, 0);
        phase2AuraRing.active = false;
        const phase2CoreMat = Scene3DHelper.makeDecalMat(this._texSoftDisc, '#FF1E56', 0.38, true);
        const phase2CoreGlow = Scene3DHelper.addGroundDecal(bossRoot, 4.6, 4.6, phase2CoreMat, 0, 0.095, 0);
        phase2CoreGlow.active = false;
        bossRoot.active = false;
        const bossGlbHolder = new Laya.Sprite3D();
        bossRoot.addChild(bossGlbHolder);
        this._scene.addChild(bossRoot);
        this._bossVis = {
            root: bossRoot,
            body: bossBody,
            glbHolder: bossGlbHolder,
            glb: null,
            activeVariant: null,
            flashState: 0,
            armorMat: bossArmorMat,
            lastArmorHex: '#7F1D1D',
            chargeLane,
            chargeLaneMat,
            chargeRailMat,
            chargeChevrons,
            chargeChevronMat,
            slamRing,
            slamOuterRing,
            slamOuterMat,
            slamInnerMat,
            phase2AuraRing,
            phase2AuraMat,
            phase2CoreGlow,
            phase2CoreMat,
            phase2EmissiveActive: false,
        };
        // 3 pooled ground reticles for Plague Queen's 0.55s Acid Spit windup telegraph!
        for (let si = 0; si < 3; si++) {
            const sRoot = new Laya.Sprite3D();
            const outer = Scene3DHelper.addGroundDecal(sRoot, 4.8, 4.8, this._matRingSpitter, 0, 0.088, 0);
            const inner = Scene3DHelper.addGroundDecal(sRoot, 4.8, 4.8, this._matRingSpitter, 0, 0.092, 0);
            sRoot.active = false;
            this._scene.addChild(sRoot);
            this._spitTelegraphs.push({ root: sRoot, outer, inner });
        }
    }

    private _createMuzzleStarGroup(parent: Laya.Node, x: number, y: number, z: number): Laya.Sprite3D {
        const grp = new Laya.Sprite3D();
        grp.transform.localPosition = new Laya.Vector3(x, y, z);
        const matCore = Scene3DHelper.makeDecalMat(null, '#FFFFFF', 0.78, true);
        const matBlade = Scene3DHelper.makeDecalMat(null, '#FDE047', 0.72, true);
        const matTip = Scene3DHelper.makeDecalMat(null, '#FB923C', 0.68, true);
        // Sleek directional forward muzzle flare (never obscures hero or nearby zombie silhouettes!)
        Scene3DHelper.addSphere(grp, 0.16, matCore, 0, 0, 0.05);
        Scene3DHelper.addBox(grp, 0.36, 0.055, 0.06, matBlade, 0, 0, 0.08);
        Scene3DHelper.addBox(grp, 0.055, 0.36, 0.06, matBlade, 0, 0, 0.08);
        Scene3DHelper.addBox(grp, 0.08, 0.08, 0.52, matTip, 0, 0, 0.28);
        parent.addChild(grp);
        grp.active = false;
        return grp;
    }

    private _createHeroVisual(): HeroVisual {
        const root = new Laya.Sprite3D();
        const fallbackRoot = new Laya.Sprite3D();
        root.addChild(fallbackRoot);

        const matCoat = Scene3DHelper.makeLitMat('#3B82F6');
        const matHood = Scene3DHelper.makeLitMat('#1D4ED8');
        const matPants = Scene3DHelper.makeLitMat('#1E293B');
        const matGun = Scene3DHelper.makeLitMat('#334155');
        const matDash = Scene3DHelper.makeUnlitMat('#38BDF8');

        const legL = Scene3DHelper.addBox(fallbackRoot, 0.25, 0.68, 0.25, matPants, -0.17, 0.34, 0);
        const legR = Scene3DHelper.addBox(fallbackRoot, 0.25, 0.68, 0.25, matPants, 0.17, 0.34, 0);
        Scene3DHelper.addBox(fallbackRoot, 0.66, 0.78, 0.4, matCoat, 0, 1.06, 0);
        Scene3DHelper.addBox(fallbackRoot, 0.48, 0.48, 0.48, matHood, 0, 1.66, 0);
        Scene3DHelper.addBox(fallbackRoot, 0.12, 0.14, 0.42, matGun, -0.44, 1.18, 0.62);
        Scene3DHelper.addBox(fallbackRoot, 0.12, 0.14, 0.42, matGun, 0.44, 1.18, 0.62);

        const flashL = this._createMuzzleStarGroup(root, -0.34, 1.44, 1.06);
        const flashR = this._createMuzzleStarGroup(root, 0.34, 1.44, 1.06);

        // Enriched grounded soft dark contact shadow + pulsing Neon Overdrive ground halo (ONLY active during Overdrive!)
        Scene3DHelper.addGroundDecal(root, 1.82, 1.82, this._matCharShadow, 0, 0.052, 0);
        this._heroOverdriveHalo = Scene3DHelper.addGroundDecal(root, 2.3, 2.3, this._matOverdriveHalo, 0, 0.085, 0);
        this._heroOverdriveHalo.active = false;

        // Crisp 3D Tactical Laser Sight extending from hero barrels at bullet plane y=1.32!
        const laserMat = Scene3DHelper.makeUnlitMat('#38BDF8');
        const aimLaser = Scene3DHelper.addBox(this._scene, 0.045, 0.045, 1.0, laserMat, 0, 1.32, 0);
        const aimDot = Scene3DHelper.addSphere(this._scene, 0.24, laserMat, 0, 1.32, 0);
        aimLaser.active = false;
        aimDot.active = false;

        const lightSp = new Laya.Sprite3D();
        lightSp.transform.localPosition = new Laya.Vector3(0, 1.6, 0.95);
        const muzzleLight = lightSp.addComponent(Laya.PointLightCom);
        muzzleLight.color = Scene3DHelper.hexColor('#FDE047');
        muzzleLight.intensity = 0;
        muzzleLight.range = 12.5;
        root.addChild(lightSp);

        this._heroCryoMount = new Laya.Sprite3D();
        this._heroCryoMount.active = false;
        root.addChild(this._heroCryoMount);
        this._heroChakramMount = new Laya.Sprite3D();
        this._heroChakramMount.active = false;
        root.addChild(this._heroChakramMount);

        this._scene.addChild(root);
        return {
            root,
            fallbackRoot,
            matCoat,
            matHood,
            legL,
            legR,
            glb: null,
            flashL,
            flashR,
            muzzleLight,
            hurtFlashState: 0,
            aimLaser,
            aimDot,
            laserMat,
            appliedSkinId: null,
        };
    }

    /** Apply active skin `coatHex` cleanly to fallback hero coat & GLB body tint (preserving Tripo PBR shading & DualPistols!). */
    private _applyHeroSkinTint(force = false): void {
        if (!this._heroVis) return;
        const activeSkin = ZR_SKINS.find((s) => s.id === this._profile.equippedSkin) ?? ZR_SKINS[0];
        if (!force && this._heroVis.appliedSkinId === activeSkin.id) return;
        this._heroVis.appliedSkinId = activeSkin.id;
        this._heroVis.matCoat.albedoColor = Scene3DHelper.hexColor(activeSkin.coatHex);
        this._heroVis.matHood.albedoColor = Scene3DHelper.hexColor(activeSkin.id === 'cobalt_ops' ? '#1D4ED8' : activeSkin.laserHex);

        const glb = this._heroVis.glb;
        if (!glb) return;
        const isDefault = activeSkin.id === 'cobalt_ops';
        const tint = isDefault ? new Laya.Color(1, 1, 1, 1) : Scene3DHelper.hexColor(activeSkin.coatHex, 1);
        const blended = isDefault
            ? tint
            : new Laya.Color(0.38 + tint.r * 0.62, 0.38 + tint.g * 0.62, 0.38 + tint.b * 0.62, 1);
        for (let i = 0; i < glb.renderers.length; i++) {
            const slot = glb.renderers[i];
            const nodeName = slot.r.owner ? slot.r.owner.name : '';
            if (nodeName.includes('DualPistols')) continue;
            for (let mi = 0; mi < slot.orig.length; mi++) {
                const mat = slot.orig[mi] as Laya.PBRStandardMaterial | Laya.BlinnPhongMaterial | null;
                if (mat && 'albedoColor' in mat) {
                    mat.albedoColor = blended;
                }
            }
        }
    }

    private _createZombieVisual(z: ZombieEntity): ZombieVisual {
        const root = new Laya.Sprite3D();
        const fallbackRoot = new Laya.Sprite3D();
        root.addChild(fallbackRoot);

        const scale =
            z.kind === 'brute'
                ? 1.38
                : z.kind === 'shield'
                  ? 1.18
                  : z.kind === 'howler'
                    ? 1.12
                    : z.kind === 'runner'
                      ? 0.92
                      : 1.0;
        const baseHex =
            z.kind === 'brute'
                ? '#581C87'
                : z.kind === 'bomber'
                  ? '#C2410C'
                  : z.kind === 'shield'
                    ? '#1D4ED8'
                    : z.kind === 'spitter'
                      ? '#65A30D'
                      : z.kind === 'stalker'
                        ? '#7E22CE'
                        : z.kind === 'howler'
                          ? '#9D174D'
                          : z.kind === 'runner'
                            ? '#475569'
                            : '#CBD5E1';
        const fallbackMat = Scene3DHelper.makeLitMat(baseHex);
        const matSkin = this._matZombieSkin;

        const legL = Scene3DHelper.addBox(fallbackRoot, 0.24 * scale, 0.64 * scale, 0.24 * scale, fallbackMat, -0.16 * scale, 0.32 * scale, 0);
        const legR = Scene3DHelper.addBox(fallbackRoot, 0.24 * scale, 0.64 * scale, 0.24 * scale, fallbackMat, 0.16 * scale, 0.32 * scale, 0);
        Scene3DHelper.addBox(fallbackRoot, 0.58 * scale, 0.72 * scale, 0.38 * scale, fallbackMat, 0, 1.0 * scale, 0);
        Scene3DHelper.addBox(fallbackRoot, 0.42 * scale, 0.42 * scale, 0.42 * scale, matSkin, 0, 1.56 * scale, 0.04 * scale);

        // Enriched soft grounded contact shadow ONLY (distinct 3D props differentiate elites — zero ground neon rings!)
        const shadowNode = Scene3DHelper.addGroundDecal(root, 1.58 * scale, 1.58 * scale, this._matCharShadow, 0, 0.048, 0);
        let barrelNode: Laya.Sprite3D | null = null;
        let barrelRenderer: Laya.MeshRenderer | null = null;
        let fuseRing: Laya.Sprite3D | null = null;
        let shieldNode: Laya.Sprite3D | null = null;
        if (z.kind === 'bomber') {
            barrelNode = Scene3DHelper.addCylinder(root, 0.68, 0.92, this._matBarrel, 0, 1.25, -0.42);
            barrelRenderer = barrelNode.getComponent(Laya.MeshRenderer);
            fuseRing = Scene3DHelper.addGroundDecal(root, 7.8, 7.8, this._matRingBomber, 0, 0.115, 0);
            fuseRing.active = false;
        } else if (z.kind === 'shield') {
            shieldNode = Scene3DHelper.addBox(root, 1.15, 1.48, 0.14, this._matRiotShield, 0, 1.08, 0.66);
        } else if (z.kind === 'spitter') {
            Scene3DHelper.addSphere(root, 0.56, this._matSpitterSac, 0, 1.26, -0.34);
        } else if (z.kind === 'howler') {
            Scene3DHelper.addBox(root, 0.26, 0.85, 0.62, this._matHowlerCrest, 0, 1.72, -0.08);
        } else if (z.kind === 'stalker') {
            Scene3DHelper.addBox(root, 0.14, 0.14, 0.88, this._matStalkerBlade, -0.44, 1.05, 0.48);
            Scene3DHelper.addBox(root, 0.14, 0.14, 0.88, this._matStalkerBlade, 0.44, 1.05, 0.48);
        }

        this._scene.addChild(root);
        const vis: ZombieVisual = {
            kind: z.kind,
            root,
            fallbackRoot,
            fallbackMat,
            baseHex,
            legL,
            legR,
            glb: null,
            shadowNode,
            shieldNode,
            barrelNode,
            barrelRenderer,
            barrelFlashState: 0,
            fuseRing,
            scale,
            flashPhase: 0,
        };
        if (this._zombiePrefab) this._attachZombieGlb(vis);
        return vis;
    }

    // ==================== VFX Pool Spawners ====================

    private _spawnSplat(
        wx: number,
        wz: number,
        dirX: number,
        dirZ: number,
        scaleMult = 1,
        kind: SplatKind = 'blood'
    ): void {
        const item = this._splatPool[this._splatCursor];
        this._splatCursor = (this._splatCursor + 1) % MAX_SPLAT_POOL;
        item.active = true;
        item.maxLife = kind === 'scorch' ? 9.2 : kind === 'frost' ? 6.2 : 5.5;
        item.life = item.maxLife;
        if (kind === 'scorch') {
            item.sx = 2.6 * scaleMult;
            item.sz = 2.6 * scaleMult;
        } else if (kind === 'frost') {
            item.sx = (1.35 + Math.random() * 0.45) * scaleMult;
            item.sz = (1.35 + Math.random() * 0.45) * scaleMult;
        } else {
            item.sx = (1.15 + Math.random() * 0.65) * scaleMult;
            item.sz = (1.65 + Math.random() * 0.95) * scaleMult;
        }
        if (item.renderer) {
            item.renderer.sharedMaterial =
                kind === 'scorch'
                    ? this._matSplatScorch
                    : kind === 'frost'
                      ? this._matSplatFrost
                      : kind === 'ichor'
                        ? this._matSplatIchor
                        : kind === 'void'
                          ? this._matSplatVoid
                          : this._matSplatBlood;
        }
        const yawDeg = kind === 'scorch' ? Math.random() * 360 : (Math.atan2(dirX, dirZ) * 180) / Math.PI + (Math.random() - 0.5) * 32;
        item.node.active = true;
        const off = kind === 'scorch' ? 0 : 0.45;
        this._tmpV1.setValue(wx + dirX * off, kind === 'scorch' ? 0.034 : 0.038, wz + dirZ * off);
        item.node.transform.localPosition = this._tmpV1;
        this._tmpV1.setValue(0, yawDeg, 0);
        item.node.transform.localRotationEuler = this._tmpV1;
        this._tmpV1.setValue(item.sx, 1, item.sz);
        item.node.transform.localScale = this._tmpV1;
    }

    private _splatKindForHit(zombieKind: ZombieKind, weaponId: ZrWeaponId): SplatKind {
        if (weaponId === 'cryo_beam') return 'frost';
        if (zombieKind === 'spitter') return 'ichor';
        if (zombieKind === 'stalker' || weaponId === 'void_chakram') return 'void';
        return 'blood';
    }

    private _spawnSparks(
        wx: number,
        wy: number,
        wz: number,
        dirX: number,
        dirZ: number,
        count: number,
        mat: Laya.UnlitMaterial = this._matSparkCyan
    ): void {
        for (let i = 0; i < count; i++) {
            const idx = this._sparkCursor;
            const s = this._sparkPool[idx];
            this._sparkCursor = (this._sparkCursor + 1) % MAX_SPARK_POOL;
            s.active = true;
            s.x = wx;
            s.y = wy;
            s.z = wz;
            const spread = (Math.random() - 0.5) * 2.4;
            const spd = 5.2 + Math.random() * 7.2;
            s.vx = dirX * spd + spread * 3.8;
            s.vy = 2.6 + Math.random() * 5.0;
            s.vz = dirZ * spd + (Math.random() - 0.5) * 5.4;
            s.maxLife = 0.24 + Math.random() * 0.16;
            s.life = s.maxLife;
            s.node.active = true;
            if (this._sparkRenderers[idx]) this._sparkRenderers[idx].sharedMaterial = mat;
        }
    }

    private _spawnShell(
        px: number,
        pz: number,
        yaw: number,
        muzzleSide: -1 | 1,
        speedScale = 1.0,
        spreadScale = 1.0,
        yVelScale = 1.0,
        mat: Laya.UnlitMaterial = this._matShellBrass,
        scaleMult = 1.0
    ): void {
        const s = this._shellPool[this._shellCursor];
        this._shellCursor = (this._shellCursor + 1) % MAX_SHELL_POOL;
        const fwdX = Math.sin(yaw);
        const fwdZ = Math.cos(yaw);
        // Laya right-handed coords: local +X maps to world (+fwdZ, 0, -fwdX)
        const rightX = fwdZ;
        const rightZ = -fwdX;
        s.active = true;
        s.bounced = false;
        s.scaleMult = scaleMult;
        if (s.renderer) s.renderer.sharedMaterial = mat;
        s.x = px + fwdX * 0.55 + rightX * (0.34 * muzzleSide);
        s.y = 1.44;
        s.z = pz + fwdZ * 0.55 + rightZ * (0.34 * muzzleSide);
        const outSpd = (3.4 + Math.random() * 2.1 * spreadScale) * speedScale;
        const backSpd = (1.1 + (Math.random() - 0.15) * 1.25 * spreadScale) * speedScale;
        s.vx = rightX * muzzleSide * outSpd - fwdX * backSpd;
        s.vy = (3.9 + Math.random() * 1.6 * spreadScale) * yVelScale;
        s.vz = rightZ * muzzleSide * outSpd - fwdZ * backSpd;
        s.rx = Math.random() * 180;
        s.ry = Math.random() * 180;
        s.vrx = (420 + Math.random() * 360) * speedScale;
        s.vry = (300 + Math.random() * 280) * speedScale;
        s.maxLife = 2.4;
        s.life = 2.4;
        s.node.active = true;
    }

    /** Urban street destruction reactivity: rock nearby parked SUVs on suspension + amber hazards + sparks (zero collateral penalty!). */
    private _rockNearbyCars(bx: number, bz: number, maxRange = 8.5, intensity = 1.0, isEmp = false): void {
        const rangeSq = maxRange * maxRange;
        for (let ci = 0; ci < this._carSlots.length; ci++) {
            const c = this._carSlots[ci];
            const dx = c.x - bx;
            const dz = c.z - bz;
            const dSq = dx * dx + dz * dz;
            if (dSq > rangeSq) continue;
            const d = Math.sqrt(dSq);
            const falloff = Math.max(0.32, 1 - d / (maxRange + 1.0)) * intensity;
            const nx = d > 0.05 ? dx / d : 0;
            const nz = d > 0.05 ? dz / d : 1;
            const rad = (c.rotY * Math.PI) / 180;
            const cosR = Math.cos(rad);
            const sinR = Math.sin(rad);
            const localX = nx * cosR - nz * sinR;
            const localZ = nx * sinR + nz * cosR;
            c.carBounceTimer = Math.max(c.carBounceTimer, 0.72 * Math.min(1.25, falloff + 0.35));
            c.bounceAmp = Math.max(c.bounceAmp, Math.min(1.35, falloff));
            c.tiltDirX = Math.abs(localX) > 0.12 ? Math.sign(localX) : 0.7;
            c.tiltDirZ = Math.abs(localZ) > 0.12 ? Math.sign(localZ) : 0.7;
            c.hazardTimer = Math.max(c.hazardTimer, 1.35 * Math.min(1.25, falloff + 0.25));
            this._spawnSparks(
                c.x - nx * Math.min(c.sx * 0.35, 1.1),
                1.1,
                c.z - nz * Math.min(c.sx * 0.35, 1.1),
                nx,
                nz,
                isEmp ? 6 : 5,
                isEmp ? this._matSparkBlue : this._matSparkEmber
            );
        }
    }

    private _spawnRing(wx: number, wz: number, r0: number, r1: number, dur: number, mat: Laya.UnlitMaterial): void {
        if (this._ringPool.length === 0) return;
        const r = this._ringPool[this._ringCursor];
        this._ringCursor = (this._ringCursor + 1) % this._ringPool.length;
        r.active = true;
        r.r0 = r0;
        r.r1 = r1;
        r.maxLife = dur;
        r.life = dur;
        r.renderer.sharedMaterial = mat;
        r.node.active = true;
        this._tmpV1.setValue(wx, 0.09, wz);
        r.node.transform.localPosition = this._tmpV1;
        this._tmpV1.setValue(r0, 1, r0);
        r.node.transform.localScale = this._tmpV1;
    }

    private _spawnHitFlash(wx: number, wy: number, wz: number, baseS: number, mat: Laya.UnlitMaterial): void {
        if (this._hitFlashPool.length === 0) return;
        const hf = this._hitFlashPool[this._hitFlashCursor];
        this._hitFlashCursor = (this._hitFlashCursor + 1) % this._hitFlashPool.length;
        hf.active = true;
        const clampedS = Math.min(1.05, baseS * 0.55);
        hf.baseS = clampedS;
        hf.maxLife = 0.05;
        hf.life = 0.05;
        hf.renderer.sharedMaterial = mat;
        hf.node.active = true;
        this._tmpV1.setValue(wx, wy, wz);
        hf.node.transform.localPosition = this._tmpV1;
        // Tilt quad squarely toward isometric camera (+random spin for crisp directional flare!)
        this._tmpV1.setValue(46, 26 + (Math.random() - 0.5) * 45, (Math.random() - 0.5) * 90);
        hf.node.transform.localRotationEuler = this._tmpV1;
        this._tmpV1.setValue(clampedS * 1.18, 1, clampedS * 0.85);
        hf.node.transform.localScale = this._tmpV1;
    }

    private _spawnWisp(wx: number, wz: number): void {
        const w = this._wispPool[this._wispCursor];
        this._wispCursor = (this._wispCursor + 1) % MAX_WISP_POOL;
        w.active = true;
        w.sx = wx + (Math.random() - 0.5) * 0.4;
        w.sy = 1.25;
        w.sz = wz + (Math.random() - 0.5) * 0.4;
        w.peakY = 2.4 + Math.random() * 0.8;
        w.t = 0;
        w.dur = 0.38 + Math.random() * 0.1;
        w.node.active = true;
    }

    /** Transient dynamic blast/nova/EMP PointLight pool (illuminates wet asphalt & zombies in orange/cyan/crimson!). */
    private _spawnDynamicLight(wx: number, wy: number, wz: number, colorHex: string, peakIntensity: number, range = 16, dur = 0.36): void {
        if (this._dynLights.length === 0) return;
        let slot = this._dynLights[0];
        for (let i = 1; i < this._dynLights.length; i++) {
            if (this._dynLights[i].life < slot.life) slot = this._dynLights[i];
        }
        slot.life = dur;
        slot.maxLife = dur;
        slot.peakIntensity = peakIntensity;
        slot.range = range;
        this._tmpV1.setValue(wx, wy, wz);
        slot.node.transform.localPosition = this._tmpV1;
        slot.light.color = this._cachedHexColor(colorHex);
        slot.light.intensity = peakIntensity;
        slot.light.range = range;
    }

    /** Punchy 3-layer detonation: white-hot flash core + persistent ground scorch/frost + expanding shock ring + smoke/ember burst! */
    private _spawnBlast(wx: number, wz: number, radius: number, dur = 0.3, kind: 'fire' | 'plasma' | 'cryo' = 'fire'): void {
        const b = this._blastPool[this._blastCursor];
        this._blastCursor = (this._blastCursor + 1) % MAX_BLAST_POOL;
        b.active = true;
        b.maxR = Math.max(2.2, radius * 1.48);
        b.maxLife = dur;
        b.life = dur;
        if (b.renderer) {
            b.renderer.sharedMaterial =
                kind === 'cryo' ? this._matBlastCryo : kind === 'plasma' ? this._matBlastPlasma : this._matBlastFire;
        }
        b.node.active = true;
        b.coreNode.active = true;
        this._tmpV1.setValue(wx, 0.88, wz);
        b.node.transform.localPosition = this._tmpV1;
        b.coreNode.transform.localPosition = this._tmpV1;
        this._tmpV1.setValue(0.65, 0.65, 0.65);
        b.node.transform.localScale = this._tmpV1;
        this._tmpV1.setValue(radius * 0.72, radius * 0.72, radius * 0.72);
        b.coreNode.transform.localScale = this._tmpV1;

        // Layer 1: Dynamic Blast PointLight illuminating rain-slicked street & nearby zombies!
        const lightHex = kind === 'cryo' ? '#67E8F9' : kind === 'plasma' ? '#EC4899' : '#FF8A2B';
        this._spawnDynamicLight(wx, 2.3, wz, lightHex, Math.min(11.5, 6.5 + radius * 0.85), Math.max(14, radius * 3.8), 0.38);

        // Layer 2: Persistent charred blast scorch crater (8-10s) or cryo frost patch!
        this._spawnSplat(wx, wz, 1, 0, Math.max(0.85, radius / 3.2), kind === 'cryo' ? 'frost' : 'scorch');

        // Layer 3: Rising smoke & ember billow puffs!
        const smokeMat = kind === 'cryo' ? this._matDustPuff : this._matSmokePuff;
        for (let pi = 0; pi < 3; pi++) {
            const ang = (pi / 3) * Math.PI * 2 + Math.random() * 0.7;
            const dist = radius * 0.25;
            this._spawnGhost(
                wx + Math.cos(ang) * dist,
                0.35 + pi * 0.14,
                wz + Math.sin(ang) * dist,
                0.85,
                2.25,
                0.52 + pi * 0.06,
                smokeMat,
                1.35 + pi * 0.25
            );
        }
    }

    /** Spawn a translucent 3D twin-gun hero silhouette afterimage matching hero yaw + lean! */
    private _spawnDashSilhouette(wx: number, wz: number, yawRad: number, bankRollDeg: number, hexColor: string): void {
        if (this._dashSilhouettes.length === 0) return;
        const slot = this._dashSilhouettes[this._dashSilhouetteCursor];
        this._dashSilhouetteCursor = (this._dashSilhouetteCursor + 1) % this._dashSilhouettes.length;
        slot.active = true;
        slot.maxLife = 0.24;
        slot.life = 0.24;
        const col = this._cachedHexColor(hexColor);
        slot.r = col.r;
        slot.g = col.g;
        slot.b = col.b;
        const mc = slot.mat.albedoColor;
        mc.r = col.r;
        mc.g = col.g;
        mc.b = col.b;
        mc.a = 0.56;
        slot.mat.albedoColor = mc;
        slot.root.active = true;
        this._tmpV1.setValue(wx, 0, wz);
        slot.root.transform.localPosition = this._tmpV1;
        this._tmpV1.setValue(14, (yawRad * 180) / Math.PI, bankRollDeg * 1.4);
        slot.root.transform.localRotationEuler = this._tmpV1;
        this._tmpV1.setValue(1, 1, 1);
        slot.root.transform.localScale = this._tmpV1;
    }

    private _spawnBeamTracer(x1: number, z1: number, x2: number, z2: number, kind: 'cryo' | 'arc', dur = 0.12): void {
        const b = this._beamTracers[this._beamTracerCursor];
        this._beamTracerCursor = (this._beamTracerCursor + 1) % MAX_BEAM_TRACERS;
        b.active = true;
        b.x1 = x1;
        b.z1 = z1;
        b.x2 = x2;
        b.z2 = z2;
        b.kind = kind;
        b.maxLife = dur;
        b.life = dur;
    }

    private _addTrauma(amount: number): void {
        if (amount <= 0) return;
        this._trauma = Math.min(1, Math.max(this._trauma, amount) + Math.min(this._trauma, amount) * 0.42);
    }

    private _triggerDramaticZoom(deg = -3.5, dur = 0.45): void {
        this._dramaticZoomDeg = deg;
        this._dramaticZoomDur = dur;
        this._dramaticZoomTimer = dur;
    }

    private _syncCanvasCursor(forceDefault = false): void {
        if (typeof document === 'undefined') return;
        const desired = !forceDefault && this._phase === 'play' && !this._touchMode ? 'none' : 'default';
        if (desired === this._lastCanvasCursor) return;
        this._lastCanvasCursor = desired;
        const canvas =
            (Laya.Browser?.mainCanvas?.source as HTMLCanvasElement | undefined) ??
            (document.querySelector('canvas') as HTMLCanvasElement | null);
        if (canvas && canvas.style) {
            canvas.style.cursor = desired;
        }
    }

    private _spawnGhost(wx: number, wy: number, wz: number, baseS: number, endS: number, dur: number, mat: Laya.UnlitMaterial, vy = 0.35): void {
        if (this._ghostPool.length === 0) return;
        const g = this._ghostPool[this._ghostCursor];
        this._ghostCursor = (this._ghostCursor + 1) % this._ghostPool.length;
        g.active = true;
        g.x = wx;
        g.y = wy;
        g.z = wz;
        g.baseS = baseS;
        g.endS = endS;
        g.vy = vy;
        g.maxLife = dur;
        g.life = dur;
        g.renderer.sharedMaterial = mat;
        g.node.active = true;
        this._tmpV1.setValue(wx, wy, wz);
        g.node.transform.localPosition = this._tmpV1;
    }

    private _launchDyingZombie(
        zombieId: number,
        zombieKind: ZombieKind,
        x: number,
        z: number,
        knockX: number,
        knockZ: number,
        crit: boolean,
        knockbackPower = 7.6,
        overkill = false
    ): void {
        const rig = this._zombieVis.get(zombieId);
        if (!rig) return;
        this._zombieVis.delete(zombieId);
        rig.shadowNode.active = false;
        if (rig.fuseRing) rig.fuseRing.active = false;
        if (this._dyingZombies.length >= MAX_DYING_ZOMBIES) {
            const oldest = this._dyingZombies.shift();
            if (oldest) this._releaseZombieVisual(oldest.rig);
        }
        if (rig.glb) {
            Scene3DHelper.setGlbOverrideMat(rig.glb, this._matHitWhite);
            Scene3DHelper.playGlbAnim(rig.glb, 'walk', 0.05);
        } else {
            rig.fallbackMat.albedoColor = this._cachedHexColor('#FFFFFF');
        }
        const dirLen = Math.hypot(knockX, knockZ);
        const nx = dirLen > 0.01 ? knockX / dirLen : Math.sin(this._model.yaw);
        const nz = dirLen > 0.01 ? knockZ / dirLen : Math.cos(this._model.yaw);
        const baseLaunch = Math.max(6.8, Math.min(18.5, knockbackPower * (overkill ? 1.25 : 0.92)));
        const launchSpd = overkill ? Math.max(13.5, baseLaunch) : crit ? Math.max(10.5, baseLaunch) : baseLaunch;
        const fallYaw = (Math.atan2(nx, nz) * 180) / Math.PI;
        const dur = overkill ? 0.48 : 0.38;
        this._dyingZombies.push({
            rig,
            zombieKind,
            x,
            y: 0,
            z,
            vx: nx * launchSpd,
            vy: overkill ? 5.2 : crit ? 3.8 : 2.6,
            vz: nz * launchSpd,
            yawDeg: fallYaw + 180,
            fallAxisX: nx,
            fallAxisZ: nz,
            life: dur,
            maxLife: dur,
            crit,
            overkill,
            spinZ: (Math.random() > 0.5 ? 1 : -1) * (overkill ? 145 : crit ? 42 : 12),
            splatDropsLeft: overkill ? 2 : crit ? 1 : 0,
            splatTimer: 0.08,
            bowledIds: [],
            rockedCar: false,
        });
    }

    private _spawnStarburst(
        wx: number,
        wy: number,
        wz: number,
        text: string,
        crit: boolean,
        isTextTag: boolean,
        color: string,
        kill = false,
        dirX = 0,
        dirZ = 0
    ): void {
        let slot = this._starbursts[0];
        for (let i = 0; i < this._starbursts.length; i++) {
            if (!this._starbursts[i].active) {
                slot = this._starbursts[i];
                break;
            }
            if (this._starbursts[i].life < slot.life) slot = this._starbursts[i];
        }
        slot.active = true;
        slot.wx = wx + (Math.random() - 0.5) * 0.32;
        slot.wy = wy;
        slot.wz = wz + (Math.random() - 0.5) * 0.32;
        const dLen = Math.hypot(dirX, dirZ);
        const kickSpd = isTextTag ? 0 : crit || kill ? 2.4 : 1.5;
        slot.vx = dLen > 0.01 ? (dirX / dLen) * kickSpd : 0;
        slot.vz = dLen > 0.01 ? (dirZ / dLen) * kickSpd : 0;
        slot.text = text;
        slot.crit = crit;
        slot.kill = kill;
        slot.isTextTag = isTextTag;
        slot.color = color;
        slot.maxLife = isTextTag ? 0.78 : crit || kill ? 0.62 : 0.44;
        slot.life = slot.maxLife;
    }

    private _spawnArcBolt(x1: number, z1: number, x2: number, z2: number, dur = 0.22): void {
        const b = this._arcBolts[this._arcCursor];
        this._arcCursor = (this._arcCursor + 1) % MAX_ARC_BOLTS;
        b.active = true;
        b.x1 = x1;
        b.z1 = z1;
        b.x2 = x2;
        b.z2 = z2;
        b.maxLife = dur;
        b.life = dur;
        b.seed = Math.random() * 100;
    }

    private _showBanner(text: string, color: string): void {
        this._bannerText = text;
        this._bannerColor = color;
        this._bannerTimer = 1.65;
    }

    // ==================== Campaign & Phase Transitions ====================

    private _desiredBgmMode(): ZrBgmMode {
        if (this._sfx.muted) return 'muted';
        if (this._phase !== 'play') return 'menu';
        const m = this._model;
        if ((m.boss && m.boss.alive) || m.overtimeActive) return 'boss';
        if (m.overdriveTimer > 0) return 'overdrive';
        return 'play';
    }

    private _panFromWorldX(wx: number): number {
        return Math.max(-0.75, Math.min(0.75, (wx - this._camX) / 14));
    }

    private _kickCameraRecoil(dirX: number, dirZ: number, strength: number): void {
        const kickScale = this._settings.shakeScale > 0 ? Math.max(0.45, this._settings.shakeScale) : 0;
        if (kickScale <= 0 || strength <= 0) return;
        const len = Math.hypot(dirX, dirZ);
        const nx = len > 0.001 ? dirX / len : -Math.sin(this._model.yaw);
        const nz = len > 0.001 ? dirZ / len : -Math.cos(this._model.yaw);
        this._camRecoilX = Math.max(-0.85, Math.min(0.85, this._camRecoilX + nx * strength * kickScale));
        this._camRecoilZ = Math.max(-0.85, Math.min(0.85, this._camRecoilZ + nz * strength * kickScale));
    }

    private _unlockAudio(): void {
        const mode = this._desiredBgmMode();
        this._sfx.unlock(mode);
        this._sfx.setBgmState(mode);
        const ctx = this._sfx.getAudioContext();
        if (ctx) this._uiSfx.attachContext(ctx);
        this._uiSfx.unlock();
    }

    private _setPhase(p: ZrPhase): void {
        this._phase = p;
        this._modalAnim = 0;
        this._mouseDown = false;
        this._firePressedQueued = false;
        this._ui.setPressed(null);
        this._syncCanvasCursor();
        this._sfx.setBgmState(this._desiredBgmMode());
    }

    private _clearSceneEntities(): void {
        for (const s of this._splatPool) {
            s.active = false;
            s.node.active = false;
        }
        for (const s of this._sparkPool) {
            s.active = false;
            s.node.active = false;
        }
        for (const s of this._shellPool) {
            s.active = false;
            s.node.active = false;
        }
        for (const r of this._ringPool) {
            r.active = false;
            r.node.active = false;
        }
        for (const w of this._wispPool) {
            w.active = false;
            w.node.active = false;
        }
        for (const b of this._blastPool) {
            b.active = false;
            b.node.active = false;
            b.coreNode.active = false;
        }
        for (const g of this._ghostPool) {
            g.active = false;
            g.node.active = false;
        }
        for (const ds of this._dashSilhouettes) {
            ds.active = false;
            ds.root.active = false;
        }
        for (const dl of this._dynLights) {
            dl.life = 0;
            dl.light.intensity = 0;
        }
        for (const bs of this._blinkSigils) {
            bs.root.active = false;
        }
        for (const st of this._spitTelegraphs) {
            st.root.active = false;
        }
        if (this._bossVis) {
            this._bossVis.phase2AuraRing.active = false;
            this._bossVis.phase2CoreGlow.active = false;
            this._bossVis.phase2EmissiveActive = false;
        }
        for (const hf of this._hitFlashPool) {
            hf.active = false;
            hf.node.active = false;
        }
        for (const dz of this._dyingZombies) this._releaseZombieVisual(dz.rig);
        this._dyingZombies.length = 0;
        for (const ab of this._arcBolts) ab.active = false;
        for (const bt of this._beamTracers) bt.active = false;
        this._lastComboMilestone = 0;
        this._lastStreakBannerTier = 0;
        this._heroBankRoll = 0;
        this._heroKickBack = 0;
        this._heroPitchKick = 0;
        this._heroYawTwist = 0;
        this._heroDoubleKickTimer = 0;
        this._heroDualFlash = false;
        this._flashDrawMuzzleTimer = 0;
        this._flashDrawSfxCooldown = 0;
        this._trailEmitTimer = 0;
        this._streakStampTimer = 0;
        this._streakStampText = '';
        this._streakStampTier = 0;
        this._bannerTimer = 0;
        this._trauma = 0;
        this._dramaticZoomTimer = 0;
        this._empLightFlickerTimer = 0;
        this._branchFlashTimer = 0;
        this._camLeadVelX = 0;
        this._camLeadVelZ = 0;
        this._camBossBiasX = 0;
        this._camBossBiasZ = 0;
        this._camRecoilX = 0;
        this._camRecoilZ = 0;
        this._lastBossState = '';
        this._bossHpTrail = 1;
        this._bossTrailPause = 0;
        this._lastBossHpRatio = 1;
        for (const b of this._starbursts) b.active = false;
        for (const r of this._zombieVis.values()) this._releaseZombieVisual(r);
        this._zombieVis.clear();
        for (const fs of this._fireSlickNodes) fs.active = false;
        for (const ca of this._carAlarmOuterNodes) ca.active = false;
        for (const cs of this._carAlarmSonarNodes) cs.active = false;
        for (const s of this._soulNodes.values()) s.destroy(true);
        this._soulNodes.clear();
        for (const ld of this._lootNodes.values()) ld.destroy(true);
        this._lootNodes.clear();
        for (const b of this._barrelNodes.values()) b.destroy(true);
        this._barrelNodes.clear();
        for (const e of this._empNodes.values()) e.root.destroy(true);
        this._empNodes.clear();
        for (const gn of this._genNodes.values()) gn.root.destroy(true);
        this._genNodes.clear();
        for (const gd of this._gadgetNodes.values()) gd.root.destroy(true);
        this._gadgetNodes.clear();
        for (const a of this._acidNodes.values()) a.root.destroy(true);
        this._acidNodes.clear();
        for (const h of this._hiveNodes.values()) h.root.destroy(true);
        this._hiveNodes.clear();
    }

    private _startSelectedMode(): void {
        this._dmgArcs.reset();
        this._armSocialGhost(!this._selectedRange);
        if (this._selectedRange) {
            this._startFiringRange();
        } else if (this._selectedWeeklyCup) {
            this._startWeeklyCup(6);
        } else if (this._selectedBossRush) {
            this._startBossRush(0);
        } else if (this._selectedEndless) {
            this._startEndless(6);
        } else {
            const startIdx = Math.min(this._selectedDistrict, Math.min(ZR_DISTRICTS.length - 1, this._profile.bestDistrict));
            this._startCampaign(startIdx);
        }
    }

    private _startWeeklyCup(
        districtNum: number,
        keepBoons?: Partial<Record<ZrBoonId, number>>,
        carryHp?: number,
        carrySoul?: number,
        carryScore = 0
    ): void {
        this._unlockAudio();
        this._armoryOpen = false;
        this._payoutBanked = false;
        this._model.startWeeklyCupDistrict(districtNum, Math.random, {
            weaponId: this._profile.equippedWeapon,
            weaponBranch: this._profile.weaponBranches?.[this._profile.equippedWeapon] ?? 'A',
            operatorId: this._profile.equippedOperator ?? 'warden',
            upgrades: this._profile.upgrades,
            relics: this._profile.equippedRelics,
            keepBoons,
            carryHp,
            carrySoulEnergy: carrySoul,
            contracts: this._selectedContracts,
            carryWeeklyScore: carryScore,
        });
        this._hpTrail = this._model.hp / this._model.maxHp;
        this._clearSceneEntities();
        this._rebuildStreetProps3D();
        this._applyDistrictLighting();
        this._sync3D(0);
        this._setPhase('play');
        if (this._model.boss && this._model.boss.alive) {
            this._sfx.playBossRoar(false, this._panFromWorldX(this._model.boss.x));
        }
    }

    private _startFiringRange(): void {
        this._unlockAudio();
        this._armoryOpen = false;
        this._payoutBanked = false;
        this._model.startFiringRange(Math.random, {
            weaponId: this._profile.equippedWeapon,
            weaponBranch: this._profile.weaponBranches?.[this._profile.equippedWeapon] ?? 'A',
            operatorId: this._profile.equippedOperator ?? 'warden',
            upgrades: this._profile.upgrades,
        });
        this._hpTrail = 1;
        this._clearSceneEntities();
        this._rebuildStreetProps3D();
        this._applyDistrictLighting();
        this._sync3D(0);
        this._setPhase('play');
        if (this._model.boss && this._model.boss.alive) {
            this._sfx.playBossRoar(false, this._panFromWorldX(this._model.boss.x));
        }
    }

    private _handleRangeAction(action: string): void {
        if (!this._model.rangeMode) return;
        const loc = this._commercialPrefs.locale;
        if (action === 'rng_op') {
            const op = this._model.cycleRangeOperator();
            this._showBanner(tLoc(loc, `切换干员 · ${op.name}`, `AGENT · ${op.nameEn}`), op.color);
            this._uiSfx.playClickPop(1.15);
        } else if (action === 'rng_super') {
            const on = this._model.toggleRangeSuperBuild();
            this._showBanner(
                on ? tLoc(loc, '超武觉醒 + 灵魂僚机 · ON', 'SUPER EVO + WINGMAN · ON') : tLoc(loc, '基础构筑 · OFF', 'BASE BUILD · OFF'),
                on ? '#FACC15' : '#94A3B8'
            );
            this._uiSfx.playStarPop(on ? 2 : 0);
        } else if (action === 'rng_boss') {
            const on = this._model.toggleRangeBossDummy();
            this._showBanner(
                on ? tLoc(loc, '暴君木桩 3000 HP · 已部署', 'JUGGERNAUT DUMMY 3000 HP · ON') : tLoc(loc, '暴君木桩已收起', 'BOSS DUMMY REMOVED'),
                on ? '#F97316' : '#94A3B8'
            );
            this._uiSfx.playClickPop(on ? 1.24 : 0.94);
        } else if (action === 'rng_reset') {
            this._model.resetRangeTelemetry();
            this._streakStampTimer = 0;
            this._lastComboMilestone = 0;
            this._lastStreakBannerTier = 0;
            this._showBanner(tLoc(loc, 'DPS 遥测与靶阵已重置', 'TELEMETRY & DUMMIES RESET'), '#38BDF8');
            this._uiSfx.playClickPop(1.05);
        }
    }

    private _startBossRush(
        roundIdx: number,
        keepBoons?: Partial<Record<ZrBoonId, number>>,
        carryHp?: number,
        carrySoul?: number,
        carryElapsedSec = 0
    ): void {
        this._unlockAudio();
        this._armoryOpen = false;
        this._payoutBanked = false;
        this._model.startBossRushStage(roundIdx, Math.random, {
            weaponId: this._profile.equippedWeapon,
            weaponBranch: this._profile.weaponBranches?.[this._profile.equippedWeapon] ?? 'A',
            operatorId: this._profile.equippedOperator ?? 'warden',
            upgrades: this._profile.upgrades,
            relics: this._profile.equippedRelics,
            keepBoons,
            carryHp,
            carrySoulEnergy: carrySoul,
            contracts: this._selectedContracts,
            carryElapsedSec,
        });
        this._hpTrail = this._model.hp / this._model.maxHp;
        this._clearSceneEntities();
        this._rebuildStreetProps3D();
        this._applyDistrictLighting();
        this._sync3D(0);
        this._setPhase('play');
        if (this._model.boss && this._model.boss.alive) {
            this._sfx.playBossRoar(false, this._panFromWorldX(this._model.boss.x));
        }
    }

    private _startCampaign(districtIndex: number, keepBoons?: Partial<Record<ZrBoonId, number>>, carryHp?: number, carrySoul?: number): void {
        this._unlockAudio();
        this._armoryOpen = false;
        this._payoutBanked = false;
        this._model.startRun(Math.random, {
            districtIndex,
            weaponId: this._profile.equippedWeapon,
            weaponBranch: this._profile.weaponBranches?.[this._profile.equippedWeapon] ?? 'A',
            operatorId: this._profile.equippedOperator ?? 'warden',
            upgrades: this._profile.upgrades,
            relics: this._profile.equippedRelics,
            keepBoons,
            campaignMode: true,
            carryHp,
            carrySoulEnergy: carrySoul,
            contracts: this._selectedContracts,
            collectedIntel: this._profile.collectedIntel ?? [],
        });
        this._hpTrail = this._model.hp / this._model.maxHp;
        this._clearSceneEntities();
        this._rebuildStreetProps3D();
        this._applyDistrictLighting();
        this._triggerBriefing(districtIndex);
        this._sync3D(0);
        if (districtIndex === 1 || districtIndex === 3) {
            this._activeEvent = pickEncounterEvent('zr', districtIndex);
            this._setPhase('event');
        } else {
            this._setPhase('play');
        }
    }

    private _startEndless(districtNum: number, keepBoons?: Partial<Record<ZrBoonId, number>>, carryHp?: number, carrySoul?: number): void {
        this._unlockAudio();
        this._armoryOpen = false;
        this._payoutBanked = false;
        this._model.startEndlessDistrict(districtNum, Math.random, {
            weaponId: this._profile.equippedWeapon,
            weaponBranch: this._profile.weaponBranches?.[this._profile.equippedWeapon] ?? 'A',
            operatorId: this._profile.equippedOperator ?? 'warden',
            upgrades: this._profile.upgrades,
            relics: this._profile.equippedRelics,
            keepBoons,
            carryHp,
            carrySoulEnergy: carrySoul,
            contracts: this._selectedContracts,
            endlessSeed: districtNum === 6 ? ((Date.now() & 0xffffff) ^ 0x55a3b1) : this._model.endlessSeed,
        });
        this._hpTrail = this._model.hp / this._model.maxHp;
        this._clearSceneEntities();
        this._rebuildStreetProps3D();
        this._applyDistrictLighting();
        this._sync3D(0);
        this._setPhase('play');
        if (this._model.boss && this._model.boss.alive) {
            this._sfx.playBossRoar(false, this._panFromWorldX(this._model.boss.x));
        }
    }

    private _startCustomRun(districtNum: number, keepBoons?: Partial<Record<ZrBoonId, number>>, carryHp?: number, carrySoul?: number): void {
        this._unlockAudio();
        this._armoryOpen = false;
        this._payoutBanked = false;
        const cfg: CustomRunConfig = { ...this._customCfg, game: 'zr' };
        this._profile.lastCustomCode = encodeCustomCode(cfg);
        this._saveProfile();
        this._model.startCustomRunDistrict(districtNum, cfg, Math.random, {
            weaponId: this._profile.equippedWeapon,
            weaponBranch: cfg.lockBranchC ? 'C' : this._profile.weaponBranches?.[this._profile.equippedWeapon] ?? 'A',
            operatorId: this._profile.equippedOperator ?? 'warden',
            upgrades: this._profile.upgrades,
            relics: this._profile.equippedRelics,
            keepBoons,
            carryHp,
            carrySoulEnergy: carrySoul,
            contracts: this._selectedContracts,
        });
        this._hpTrail = this._model.hp / this._model.maxHp;
        this._armSocialGhost(true);
        this._clearSceneEntities();
        this._rebuildStreetProps3D();
        this._applyDistrictLighting();
        this._sync3D(0);
        this._setPhase('play');
        if (this._model.boss && this._model.boss.alive) {
            this._sfx.playBossRoar(false, this._panFromWorldX(this._model.boss.x));
        }
    }

    private _toggleOrBuyRelic(id: ZrRelicId, cx: number, cy: number): void {
        const spec = ZR_RELICS.find((r) => r.id === id);
        if (!spec) return;
        if (!Array.isArray(this._profile.unlockedRelics)) this._profile.unlockedRelics = ['phantom_boots'];
        if (!Array.isArray(this._profile.equippedRelics)) this._profile.equippedRelics = ['phantom_boots'];
        if (!this._profile.unlockedRelics.includes(id)) {
            if (this._profile.soulCredits < spec.cost) {
                this._ui.triggerReject(`relic_${id}`);
                this._uiSfx.playReject();
                return;
            }
            this._profile.soulCredits -= spec.cost;
            this._profile.unlockedRelics.push(id);
            this._uiSfx.playStarPop(2);
        } else {
            this._uiSfx.playClickPop(1.16);
        }
        const eq = this._profile.equippedRelics;
        const idx = eq.indexOf(id);
        if (idx >= 0) {
            if (eq.length > 1) eq.splice(idx, 1);
        } else {
            if (eq.length >= 2) eq.shift();
            eq.push(id);
        }
        this._saveProfile();
        this._ui.triggerPop(`relic_${id}`, cx, cy, spec.color, 44);
    }

    private _handleCustomClick(key: string, cx: number, cy: number): void {
        const c = this._customCfg;
        const loc = this._commercialPrefs.locale;
        if (key === 'hp') c.enemyHpTier = ((c.enemyHpTier + 1) % 4) as 0 | 1 | 2 | 3;
        else if (key === 'dmg') c.playerDmgTier = ((c.playerDmgTier + 1) % 3) as 0 | 1 | 2;
        else if (key === 'spd') c.speedTier = ((c.speedTier + 1) % 3) as 0 | 1 | 2;
        else if (key === 'spec') c.specialMode = ((c.specialMode + 1) % 3) as 0 | 1 | 2;
        else if (key === 'boss') c.bossEveryStage = !c.bossEveryStage;
        else if (key === 'branchc') c.lockBranchC = !c.lockBranchC;
        else if (key === 'rand') randomizeCustomSeed(c);
        else if (key === 'copy') {
            const code = encodeCustomCode(c);
            try {
                if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
                    navigator.clipboard.writeText(code).catch(() => {});
                }
            } catch {
                // ignore sandboxed clipboard
            }
            this._customToast = tLoc(loc, `已复制 ${code}`, `COPIED ${code}`);
            this._customToastTimer = 2.4;
        } else if (key === 'import') {
            let input: string | null = null;
            try {
                if (typeof window !== 'undefined' && typeof window.prompt === 'function') {
                    input = window.prompt(tLoc(loc, '输入好友挑战码 (如 ZR-6F4B-H2D2S1M1B1C1):', 'Paste Friend Code (e.g. ZR-6F4B-H2D2S1M1B1C1):'), encodeCustomCode(c));
                }
            } catch {
                input = null;
            }
            if (input) {
                const parsed = decodeCustomCode(input);
                if (parsed && parsed.game === 'zr') {
                    this._customCfg = parsed;
                    this._customToast = tLoc(loc, `已导入 ${encodeCustomCode(parsed)}`, `IMPORTED ${encodeCustomCode(parsed)}`);
                    this._customToastTimer = 2.6;
                    this._uiSfx.playStarPop(2);
                } else {
                    this._customToast = tLoc(loc, '无效挑战码格式', 'INVALID SHARE CODE');
                    this._customToastTimer = 2.2;
                    this._uiSfx.playReject();
                }
            }
            return;
        } else if (key === 'launch') {
            this._ui.triggerPop('cust_launch', cx, cy, '#FACC15', 56);
            this._uiSfx.playStarPop(2);
            this._startCustomRun(6);
            return;
        }
        this._ui.triggerPop(`cust_${key}`, cx, cy, '#38BDF8', 40);
        this._uiSfx.playClickPop(1.12);
    }

    private _recordCodexKill(entryId: string): void {
        if (!this._profile.codexKills) this._profile.codexKills = {};
        this._profile.codexKills[entryId] = (this._profile.codexKills[entryId] ?? 0) + 1;
    }

    private _markOnboarding(stepId: string): void {
        if (this._model.rangeMode) return;
        const res = this._onboarding.markDone(stepId);
        if (res.newlyDone) {
            this._uiSfx.playStarPop(res.allDoneNow ? 3 : 1);
        }
        if (res.allDoneNow) {
            this._profile.tutorialDone = true;
            this._profile.soulCredits += ONBOARDING_REWARD_CREDITS;
            this._saveProfile();
            const loc = this._commercialPrefs.locale;
            this._showBanner(
                tLoc(loc, `🎓 新手训练完成 · +${ONBOARDING_REWARD_CREDITS} 魂币!`, `🎓 TRAINING COMPLETE · +${ONBOARDING_REWARD_CREDITS} CREDITS!`),
                '#4ADE80'
            );
        }
    }

    private _restartCurrentMode(): void {
        this._dmgArcs.reset();
        this._armSocialGhost(!this._model.rangeMode);
        if (this._model.rangeMode) this._startFiringRange();
        else if (this._model.trueEndingMode) this._startTrueEndingRun();
        else if (this._model.bossRushMode) this._startBossRush(0);
        else if (this._model.customMode) this._startCustomRun(6);
        else if (this._model.weeklyCupMode) this._startWeeklyCup(6);
        else if (this._model.endlessMode) this._startEndless(6);
        else this._startCampaign(0);
    }

    private _advanceOrReturn(advance: boolean): void {
        this._bankCurrentPayout();
        if (advance) {
            if (this._model.trueEndingMode) {
                this._startTrueEndingRun();
            } else if (this._model.bossRushMode) {
                if (this._model.bossRushRound < 2) {
                    this._startBossRush(
                        this._model.bossRushRound + 1,
                        this._model.boonStacks,
                        Math.min(this._model.maxHp, this._model.hp + Math.round(this._model.maxHp * 0.4)),
                        this._model.soulEnergy,
                        this._model.bossRushElapsedSec
                    );
                } else {
                    this._startBossRush(0);
                }
            } else if (this._model.weeklyCupMode) {
                this._startWeeklyCup(
                    this._model.endlessDistrict + 1,
                    this._model.boonStacks,
                    this._model.hp,
                    this._model.soulEnergy,
                    this._model.weeklyScore
                );
            } else if (this._model.customMode) {
                this._startCustomRun(
                    this._model.endlessDistrict + 1,
                    this._model.boonStacks,
                    this._model.hp,
                    this._model.soulEnergy
                );
            } else if (this._model.endlessMode) {
                this._startEndless(
                    this._model.endlessDistrict + 1,
                    this._model.boonStacks,
                    this._model.hp,
                    this._model.soulEnergy
                );
            } else if (this._model.districtIndex + 1 < ZR_DISTRICTS.length) {
                this._startCampaign(
                    this._model.districtIndex + 1,
                    this._model.boonStacks,
                    this._model.hp,
                    this._model.soulEnergy
                );
            } else {
                // Seamless Push-Your-Luck Endless transition right after clearing Campaign District 5!
                this._startEndless(6, this._model.boonStacks, this._model.hp, this._model.soulEnergy);
            }
        } else {
            this._armoryOpen = false;
            this._setPhase('title');
        }
    }

    private _pickBoonIndex(idx: number): void {
        const draft = this._model.pendingDraft;
        if (!draft || idx < 0 || idx >= draft.length) return;
        const chosen = draft[idx];
        const prevEvo = this._model.activeEvolution?.id ?? null;
        if (this._model.applyBoon(chosen.id)) {
            this._uiSfx.playStarPop(2);
            const nextEvo = this._model.activeEvolution;
            if (nextEvo && nextEvo.id !== prevEvo) {
                this._showBanner(`✦ 超武觉醒 · ${nextEvo.name}!!`, nextEvo.color);
                this._sfx.playNova();
                this._bgm.triggerDuck(0.3, 0.12, 0.3);
                this._spawnDynamicLight(this._model.px, 2.4, this._model.pz, nextEvo.color, 11.5, 22, 0.5);
                this._unlockAchievement('evo_master');
            } else if (this._model.extractionOpen && !this._model.overtimeActive) {
                this._showBanner('▲ 撤离开启', '#4ADE80');
            } else {
                this._showBanner(`+${chosen.name}`, chosen.color);
            }
            this._setPhase('play');
        }
    }

    private _activateOvertime(): void {
        if (this._model.startOvertime()) {
            this._sfx.playNova();
            this._applyDistrictLighting();
            this._addTrauma(TRAUMA_NOVA);
            this._triggerDramaticZoom(-3.5, 0.45);
            this._spawnDynamicLight(this._model.px, 2.5, this._model.pz, '#FF1E56', 10.5, 22, 0.55);
            this._showBanner('VIP ×1.8', '#FACC15');
        }
    }

    private _canAffordAnyUpgrade(): boolean {
        for (let i = 0; i < ZR_UPGRADES.length; i++) {
            const u = ZR_UPGRADES[i];
            const cost = getZrUpgradeCost(u.id, this._profile.upgrades[u.id]);
            if (cost !== null && this._profile.soulCredits >= cost) return true;
        }
        return false;
    }

    private _updateAimGround(): void {
        this._tmpPt2.setValue(Laya.stage.mouseX, Laya.stage.mouseY);
        this._camera.viewportPointToRay(this._tmpPt2, this._ray);
        if (Math.abs(this._ray.direction.y) > 0.001) {
            // Intersect aim ray at exact bullet & 3D laser plane (y = 1.32) for pixel-true aiming!
            const t = (1.32 - this._ray.origin.y) / this._ray.direction.y;
            if (t > 0 && t < 160) {
                this._aimWorldX = this._ray.origin.x + this._ray.direction.x * t;
                this._aimWorldZ = this._ray.origin.z + this._ray.direction.z * t;
            }
        }
    }

    private _hitTestUi(px: number, py: number): string | null {
        if (this._phase === 'title') {
            if (this._armoryOpen) {
                if (Math.hypot(px - 1002, py - 216) <= 22) return 'armory_close';
                const tabIds = ['upgrades', 'operators', 'relics', 'branches', 'pass', 'codex', 'custom', 'skins', 'ranks', 'settings'];
                for (let ti = 0; ti < tabIds.length; ti++) {
                    if (VfxDraw.hitRect(px, py, 354 + ti * 51, 202, 48, 28)) return `tab_${tabIds[ti]}`;
                }
                if (this._armoryTab === 'upgrades') {
                    for (let i = 0; i < ZR_UPGRADES.length; i++) {
                        const x = 279 + i * 186;
                        if (VfxDraw.hitRect(px, py, x, 266, 164, 214)) return `upg_${ZR_UPGRADES[i].id}`;
                    }
                } else if (this._armoryTab === 'operators') {
                    for (let i = 0; i < ZR_OPERATORS.length; i++) {
                        const x = 272 + i * 148;
                        if (VfxDraw.hitRect(px, py, x, 266, 142, 214)) return `op_${ZR_OPERATORS[i].id}`;
                    }
                } else if (this._armoryTab === 'codex') {
                    if (VfxDraw.hitRect(px, py, 272, 460, 224, 36)) return 'codex_toggle';
                    if (VfxDraw.hitRect(px, py, 748, 460, 260, 36)) return 'codex_true_end';
                } else if (this._armoryTab === 'relics') {
                    for (let i = 0; i < ZR_RELICS.length; i++) {
                        const col = i % 4;
                        const row = Math.floor(i / 4);
                        const x = 272 + col * 186;
                        const y = 262 + row * 96;
                        if (VfxDraw.hitRect(px, py, x, y, 178, 86)) return `relic_${ZR_RELICS[i].id}`;
                    }
                } else if (this._armoryTab === 'branches') {
                    for (let i = 0; i < ZR_WEAPON_ORDER.length; i++) {
                        const col = i % 4;
                        const row = Math.floor(i / 4);
                        const x = 272 + col * 186;
                        const y = 266 + row * 112;
                        if (VfxDraw.hitRect(px, py, x, y, 176, 98)) return `br_${ZR_WEAPON_ORDER[i]}`;
                    }
                } else if (this._armoryTab === 'pass') {
                    if (VfxDraw.hitRect(px, py, 472, 249, 146, 30)) return 'pass_title_cycle';
                    if (VfxDraw.hitRect(px, py, 632, 249, 96, 30)) return 'pass_ghost_toggle';
                    if (VfxDraw.hitRect(px, py, 734, 249, 98, 30)) return 'pass_ghost_src';
                    if (VfxDraw.hitRect(px, py, 838, 249, 84, 30)) return 'pass_ghost_copy';
                    if (VfxDraw.hitRect(px, py, 928, 249, 84, 30)) return 'pass_ghost_import';
                    if (VfxDraw.hitRect(px, py, 268, 326, 28, 48)) return 'pass_page_prev';
                    if (VfxDraw.hitRect(px, py, 984, 326, 28, 48)) return 'pass_page_next';
                    const startIdx = this._seasonPassPage * 5;
                    for (let i = 0; i < 5; i++) {
                        const spec = SEASON_PASS_TIERS[startIdx + i];
                        if (spec && VfxDraw.hitRect(px, py, 304 + i * 136, 294, 128, 108)) return `pass_tier_${spec.tier}`;
                    }
                    const bounties = getDailyBounties('zr');
                    for (let i = 0; i < bounties.length; i++) {
                        if (VfxDraw.hitRect(px, py, 268 + i * 250, 416, 242, 74)) return `pass_bounty_${bounties[i].id}`;
                    }
                } else if (this._armoryTab === 'custom') {
                    const cKeys = ['hp', 'dmg', 'spd', 'spec', 'boss', 'branchc'];
                    for (let i = 0; i < cKeys.length; i++) {
                        const col = i % 3;
                        const row = Math.floor(i / 3);
                        const x = 274 + col * 246;
                        const y = 262 + row * 80;
                        if (VfxDraw.hitRect(px, py, x, y, 236, 70)) return `cust_${cKeys[i]}`;
                    }
                    if (VfxDraw.hitRect(px, py, 274, 434, 126, 48)) return 'cust_rand';
                    if (VfxDraw.hitRect(px, py, 410, 434, 150, 48)) return 'cust_copy';
                    if (VfxDraw.hitRect(px, py, 570, 434, 150, 48)) return 'cust_import';
                    if (VfxDraw.hitRect(px, py, 732, 434, 274, 48)) return 'cust_launch';
                } else if (this._armoryTab === 'skins') {
                    for (let i = 0; i < ZR_SKINS.length; i++) {
                        const x = 276 + i * 148;
                        if (VfxDraw.hitRect(px, py, x, 266, 138, 214)) return `skin_${ZR_SKINS[i].id}`;
                    }
                } else if (this._armoryTab === 'ranks') {
                    if (VfxDraw.hitRect(px, py, 646, 260, 360, 28)) return 'rank_toggle';
                } else if (this._armoryTab === 'settings') {
                    const sKeys = ['lang', 'keybind', 'shake', 'fov', 'rumble', 'gfx', 'fps', 'audio'];
                    for (let i = 0; i < sKeys.length; i++) {
                        const col = i % 4;
                        const row = Math.floor(i / 4);
                        const x = 274 + col * 186;
                        const y = 266 + row * 112;
                        if (VfxDraw.hitRect(px, py, x, y, 174, 98)) return `set_${sKeys[i]}`;
                    }
                }
                if (!VfxDraw.hitRect(px, py, 250, 184, 780, 332)) return 'armory_close';
                return null;
            }
            // Clean lower-third cyber-noir title layout hit-testing + top-right icon buttons
            if (VfxDraw.hitRect(px, py, TITLE_ARMORY_CX - 20, TITLE_ARMORY_CY - 20, 40, 40)) return 'armory_btn';
            if (VfxDraw.hitRect(px, py, TITLE_SOUND_CX - 20, TITLE_SOUND_CY - 20, 40, 40)) return 'title_sound_btn';
            const modeY = H - 144;
            if (VfxDraw.hitRect(px, py, 46, modeY, 96, 34)) return 'mode_campaign';
            if (VfxDraw.hitRect(px, py, 148, modeY, 96, 34)) return 'mode_endless';
            if (VfxDraw.hitRect(px, py, 250, modeY, 96, 34)) return 'mode_weekly';
            if (VfxDraw.hitRect(px, py, 352, modeY, 96, 34)) return 'mode_range';
            if (VfxDraw.hitRect(px, py, 454, modeY, 104, 34)) return 'mode_boss_rush';
            const maxUnlockedDist = Math.min(ZR_DISTRICTS.length - 1, this._profile.bestDistrict);
            if (!this._selectedEndless && !this._selectedBossRush && !this._selectedWeeklyCup && !this._selectedRange && maxUnlockedDist > 0) {
                for (let d = 0; d <= maxUnlockedDist; d++) {
                    if (VfxDraw.hitRect(px, py, 574 + d * 48, modeY, 42, 34)) return `dist_${d}`;
                }
            }
            if (!this._selectedRange) {
                for (let i = 0; i < ZR_CONTRACTS.length; i++) {
                    if (VfxDraw.hitRect(px, py, 900 + i * 116, modeY, 108, 34)) return `contract_${ZR_CONTRACTS[i].id}`;
                }
            }
            for (let i = 0; i < ZR_WEAPON_ORDER.length; i++) {
                const x = 46 + i * 62;
                if (VfxDraw.hitRect(px, py, x, H - 96, 56, 54)) return `wep_${ZR_WEAPON_ORDER[i]}`;
            }
            if (VfxDraw.hitRect(px, py, W - 266, H - 100, 220, 62)) return 'start_btn';
            return null;
        }
        if (this._phase === 'boon' && this._model.pendingDraft) {
            for (let i = 0; i < this._model.pendingDraft.length; i++) {
                const x = W * 0.5 - 396 + i * 274;
                if (VfxDraw.hitRect(px, py, x, 184, 244, 314)) return `boon_${i}`;
            }
            return null;
        }
        if (this._phase === 'event' && this._activeEvent) {
            for (let i = 0; i < this._activeEvent.choices.length; i++) {
                const x = W * 0.5 - 390 + i * 272;
                if (VfxDraw.hitRect(px, py, x, 204, 236, 286)) return `ev_${i}`;
            }
            return null;
        }
        if (this._phase === 'district_clear') {
            if (VfxDraw.hitRect(px, py, W * 0.5 - 202, 466, 188, 58)) return 'dc_next';
            if (VfxDraw.hitRect(px, py, W * 0.5 + 14, 466, 188, 58)) return 'dc_home';
            return null;
        }
        if (this._phase === 'pause') {
            if (Math.hypot(px - (W * 0.5 - 88), py - (H * 0.5 + 16)) <= 36) return 'p_resume';
            if (Math.hypot(px - W * 0.5, py - (H * 0.5 + 16)) <= 36) return 'p_restart';
            if (Math.hypot(px - (W * 0.5 + 88), py - (H * 0.5 + 16)) <= 36) return 'p_home';
            return null;
        }
        if (this._phase === 'result') {
            if (VfxDraw.hitRect(px, py, W * 0.5 - 202, 466, 188, 58)) return 'res_retry';
            if (VfxDraw.hitRect(px, py, W * 0.5 + 14, 466, 188, 58)) return 'res_home';
            return null;
        }
        if (VfxDraw.hitRect(px, py, SOUND_CX - 19, SOUND_CY - 19, 38, 38)) return 'sound_btn';
        if (VfxDraw.hitRect(px, py, PAUSE_CX - 19, PAUSE_CY - 19, 38, 38)) return 'pause_btn';
        if (this._model.extractionOpen && !this._model.overtimeActive) {
            if (VfxDraw.hitRect(px, py, OVERTIME_BTN_X, this._overtimeBtnY, OVERTIME_BTN_W, OVERTIME_BTN_H)) {
                return 'overtime_btn';
            }
        }
        if (this._touchMode) {
            if (Math.hypot(px - TOUCH_DASH_CX, py - TOUCH_DASH_CY) <= TOUCH_DASH_R + 8) return 'skill_f';
            if (Math.hypot(px - TOUCH_NOVA_CX, py - TOUCH_NOVA_CY) <= TOUCH_NOVA_R + 8) return 'skill_e';
            if (Math.hypot(px - TOUCH_RELOAD_CX, py - TOUCH_RELOAD_CY) <= TOUCH_RELOAD_R + 8) return 'reload_btn';
            const stripIds = ['skill_q', 'skill_r', 'skill_g', 'branch_btn'];
            for (let i = 0; i < stripIds.length; i++) {
                const sx = TOUCH_STRIP_X0 + i * (TOUCH_STRIP_W + TOUCH_STRIP_GAP);
                if (VfxDraw.hitRect(px, py, sx - 4, TOUCH_STRIP_Y - 4, TOUCH_STRIP_W + 8, TOUCH_STRIP_H + 8)) {
                    return stripIds[i];
                }
            }
        } else {
            if (VfxDraw.hitRect(px, py, BRANCH_BTN_X, HOTBAR_Y, BRANCH_BTN_W, HOTBAR_H)) return 'branch_btn';
            if (VfxDraw.hitRect(px, py, SOUL_TILE_X, HOTBAR_Y, SOUL_TILE_W, HOTBAR_H)) return 'nova_btn';
            if (VfxDraw.hitRect(px, py, SKILL_F_X - SKILL_W * 0.5, HOTBAR_Y, SKILL_W, HOTBAR_H)) return 'skill_f';
            if (VfxDraw.hitRect(px, py, SKILL_E_X - SKILL_W * 0.5, HOTBAR_Y, SKILL_W, HOTBAR_H)) return 'skill_e';
            if (VfxDraw.hitRect(px, py, SKILL_Q_X - SKILL_W * 0.5, HOTBAR_Y, SKILL_W, HOTBAR_H)) return 'skill_q';
            if (VfxDraw.hitRect(px, py, SKILL_R_X - SKILL_W * 0.5, HOTBAR_Y, SKILL_W, HOTBAR_H)) return 'skill_r';
            if (VfxDraw.hitRect(px, py, SKILL_G_X - SKILL_W * 0.5, HOTBAR_Y, SKILL_W, HOTBAR_H)) return 'skill_g';
            if (VfxDraw.hitRect(px, py, RELOAD_PLATE_X, RELOAD_PLATE_Y, RELOAD_PLATE_W, RELOAD_PLATE_H)) return 'reload_btn';
        }
        if (this._model.rangeMode) {
            const rngIds = ['rng_op', 'rng_super', 'rng_boss', 'rng_reset'];
            for (let i = 0; i < rngIds.length; i++) {
                if (VfxDraw.hitRect(px, py, 18, this._rangeToolbarBaseY + i * 32, 224, 26)) return rngIds[i];
            }
        }
        return null;
    }

    private _onMove(): void {
        if (this._touchMode && Date.now() - this._lastTouchMs > 600) {
            this._touchMode = false;
        }
        this._pointerSeen = true;
        const pt = this._vp.getPointerVirtual();
        const hit = this._hitTestUi(pt.x, pt.y);
        if (this._ui.setHover(hit)) this._uiSfx.playHoverTick();
        if (this._phase === 'play') this._updateAimGround();
    }

    private _onDown(): void {
        if (this._touchMode && Date.now() - this._lastTouchMs > 600) {
            this._touchMode = false;
        }
        this._unlockAudio();
        this._pointerSeen = true;
        const pt = this._vp.getPointerVirtual();
        const hit = this._hitTestUi(pt.x, pt.y);
        this._ui.setPressed(hit);

        if (this._phase === 'title') {
            if (this._armoryOpen) {
                if (hit === 'armory_close') {
                    this._armoryOpen = false;
                    this._uiSfx.playClickPop(0.92);
                } else if (hit === 'tab_upgrades') {
                    this._armoryTab = 'upgrades';
                    this._uiSfx.playClickPop(1.06);
                } else if (hit === 'tab_operators') {
                    this._armoryTab = 'operators';
                    this._uiSfx.playClickPop(1.07);
                } else if (hit === 'tab_relics') {
                    this._armoryTab = 'relics';
                    this._uiSfx.playClickPop(1.08);
                } else if (hit === 'tab_branches') {
                    this._armoryTab = 'branches';
                    this._uiSfx.playClickPop(1.09);
                } else if (hit === 'tab_pass') {
                    this._armoryTab = 'pass';
                    this._uiSfx.playClickPop(1.1);
                } else if (hit === 'tab_codex') {
                    this._armoryTab = 'codex';
                    this._uiSfx.playClickPop(1.1);
                } else if (hit === 'tab_custom') {
                    this._armoryTab = 'custom';
                    this._uiSfx.playClickPop(1.11);
                } else if (hit === 'tab_skins') {
                    this._armoryTab = 'skins';
                    this._uiSfx.playClickPop(1.12);
                } else if (hit === 'tab_ranks') {
                    this._armoryTab = 'ranks';
                    this._uiSfx.playClickPop(1.14);
                } else if (hit === 'tab_settings') {
                    this._armoryTab = 'settings';
                    this._uiSfx.playClickPop(1.18);
                } else if (hit && hit.startsWith('pass_')) {
                    this._handleSeasonPassClick(hit.slice(5), pt.x, pt.y);
                } else if (hit === 'codex_toggle') {
                    this._codexSubMode = this._codexSubMode === 'bestiary' ? 'intel' : 'bestiary';
                    this._uiSfx.playClickPop(1.14);
                } else if (hit === 'codex_true_end') {
                    const unlocked = isTrueEndingUnlocked('zr', this._profile.bestDistrict, this._profile.collectedIntel ?? []);
                    if (unlocked) {
                        this._uiSfx.playStarPop(3);
                        this._startTrueEndingRun();
                    } else {
                        this._ui.triggerReject('codex_true_end');
                        this._uiSfx.playReject();
                    }
                } else if (hit && hit.startsWith('relic_')) {
                    this._toggleOrBuyRelic(hit.slice(6) as ZrRelicId, pt.x, pt.y);
                } else if (hit && hit.startsWith('cust_')) {
                    this._handleCustomClick(hit.slice(5), pt.x, pt.y);
                } else if (hit === 'rank_toggle') {
                    this._rankRightBoard = this._rankRightBoard === 'weekly' ? 'boss_rush' : 'weekly';
                    this._uiSfx.playClickPop(1.16);
                } else if (hit && hit.startsWith('op_')) {
                    this._selectOrBuyOperator(hit.slice(3) as ZrOperatorId, pt.x, pt.y);
                } else if (hit && hit.startsWith('br_')) {
                    const wid = hit.slice(3) as ZrWeaponId;
                    if (!this._profile.weaponBranches) this._profile.weaponBranches = {};
                    const curSlot = this._profile.weaponBranches[wid] ?? 'A';
                    const nextSlot: ZrBranchSlot = curSlot === 'A' ? 'B' : curSlot === 'B' ? 'C' : 'A';
                    this._profile.weaponBranches[wid] = nextSlot;
                    if (this._profile.equippedWeapon === wid) this._model.weaponBranch = nextSlot;
                    this._saveProfile();
                    this._ui.triggerPop(hit, pt.x, pt.y, ZR_WEAPON_BRANCHES[wid][nextSlot].accentColor, 42);
                    this._uiSfx.playClickPop(nextSlot === 'C' ? 1.32 : nextSlot === 'B' ? 1.18 : 1.0);
                } else if (hit && hit.startsWith('set_')) {
                    this._cycleSetting(hit.slice(4), pt.x, pt.y);
                } else if (hit && hit.startsWith('upg_')) {
                    const uid = hit.slice(4) as ZrUpgradeId;
                    this._buyUpgrade(uid, pt.x, pt.y);
                } else if (hit && hit.startsWith('skin_')) {
                    this._selectOrBuySkin(hit.slice(5) as ZrSkinId, pt.x, pt.y);
                }
                return;
            }
            if (hit === 'start_btn') {
                this._ui.triggerPop('start_btn', pt.x, pt.y, NOIR_CRIMSON, 56);
                this._uiSfx.playClickPop(1.15);
                this._startSelectedMode();
            } else if (hit === 'title_sound_btn') {
                this._sfx.muted = !this._sfx.muted;
                this._uiSfx.muted = this._sfx.muted;
                this._profile.audioMuted = this._sfx.muted;
                this._saveProfile();
                if (!this._sfx.muted) this._unlockAudio();
                this._sfx.setBgmState(this._desiredBgmMode());
                this._ui.triggerPop('title_sound_btn', TITLE_SOUND_CX, TITLE_SOUND_CY, NOIR_CRIMSON, 36);
                if (!this._sfx.muted) this._uiSfx.playClickPop(1.2);
            } else if (hit === 'mode_campaign') {
                this._selectedEndless = false;
                this._selectedBossRush = false;
                this._selectedWeeklyCup = false;
                this._selectedRange = false;
                this._ui.triggerPop('mode_campaign', pt.x, pt.y, NOIR_CRIMSON, 36);
                this._uiSfx.playClickPop(1.06);
            } else if (hit === 'mode_endless') {
                this._selectedEndless = true;
                this._selectedBossRush = false;
                this._selectedWeeklyCup = false;
                this._selectedRange = false;
                this._ui.triggerPop('mode_endless', pt.x, pt.y, NOIR_CRIMSON, 40);
                this._uiSfx.playClickPop(1.14);
            } else if (hit === 'mode_weekly') {
                this._selectedEndless = false;
                this._selectedBossRush = false;
                this._selectedWeeklyCup = true;
                this._selectedRange = false;
                this._ui.triggerPop('mode_weekly', pt.x, pt.y, NOIR_AMBER, 42);
                this._uiSfx.playClickPop(1.16);
            } else if (hit === 'mode_range') {
                this._selectedEndless = false;
                this._selectedBossRush = false;
                this._selectedWeeklyCup = false;
                this._selectedRange = true;
                this._ui.triggerPop('mode_range', pt.x, pt.y, NOIR_AMBER, 40);
                this._uiSfx.playClickPop(1.12);
            } else if (hit === 'mode_boss_rush') {
                this._selectedEndless = false;
                this._selectedBossRush = true;
                this._selectedWeeklyCup = false;
                this._selectedRange = false;
                this._ui.triggerPop('mode_boss_rush', pt.x, pt.y, NOIR_CRIMSON, 42);
                this._uiSfx.playClickPop(1.18);
            } else if (hit && hit.startsWith('contract_')) {
                const cid = hit.slice(9) as ZrContractId;
                const idx = this._selectedContracts.indexOf(cid);
                if (idx >= 0) this._selectedContracts.splice(idx, 1);
                else this._selectedContracts.push(cid);
                this._ui.triggerPop(hit, pt.x, pt.y, NOIR_AMBER, 36);
                this._uiSfx.playClickPop(idx >= 0 ? 0.94 : 1.16);
            } else if (hit === 'armory_btn') {
                this._armoryOpen = true;
                this._armoryAnim = 0;
                this._ui.triggerPop('armory_btn', TITLE_ARMORY_CX, TITLE_ARMORY_CY, NOIR_AMBER, 46);
                this._uiSfx.playClickPop(1.12);
            } else if (hit && hit.startsWith('dist_')) {
                this._selectedDistrict = parseInt(hit.slice(5), 10) || 0;
                this._ui.triggerPop(hit, pt.x, pt.y, NOIR_CRIMSON, 32);
                this._uiSfx.playClickPop(1.08);
            } else if (hit && hit.startsWith('wep_')) {
                const wid = hit.slice(4) as ZrWeaponId;
                this._selectOrBuyWeapon(wid, pt.x, pt.y);
            }
            return;
        }
        if (this._phase === 'boon') {
            if (hit && hit.startsWith('boon_')) {
                this._pickBoonIndex(parseInt(hit.slice(5), 10));
            }
            return;
        }
        if (this._phase === 'event') {
            if (hit && hit.startsWith('ev_')) {
                this._pickEncounterChoice(parseInt(hit.slice(3), 10));
            }
            return;
        }
        if (this._phase === 'district_clear') {
            if (hit === 'dc_next') {
                this._uiSfx.playClickPop(1.15);
                this._advanceOrReturn(true);
            } else if (hit === 'dc_home') {
                this._uiSfx.playClickPop(0.95);
                this._advanceOrReturn(false);
            }
            return;
        }
        if (this._phase === 'pause') {
            if (hit === 'p_restart') {
                this._uiSfx.playClickPop(0.95);
                this._restartCurrentMode();
            } else if (hit === 'p_home') {
                this._uiSfx.playClickPop(0.92);
                this._armoryOpen = false;
                this._setPhase('title');
            } else {
                this._uiSfx.playClickPop(1.1);
                this._setPhase('play');
            }
            return;
        }
        if (this._phase === 'result') {
            if (hit === 'res_retry') {
                this._uiSfx.playClickPop(1.15);
                this._restartCurrentMode();
            } else if (hit === 'res_home') {
                this._uiSfx.playClickPop(0.95);
                this._armoryOpen = false;
                this._setPhase('title');
            }
            return;
        }
        if (hit && hit.startsWith('rng_')) {
            this._handleRangeAction(hit);
            return;
        }
        if (hit === 'sound_btn') {
            this._sfx.muted = !this._sfx.muted;
            this._uiSfx.muted = this._sfx.muted;
            this._profile.audioMuted = this._sfx.muted;
            this._saveProfile();
            if (!this._sfx.muted) this._unlockAudio();
            this._sfx.setBgmState(this._desiredBgmMode());
            this._ui.triggerPop('sound_btn', SOUND_CX, SOUND_CY, '#38BDF8', 36);
            if (!this._sfx.muted) this._uiSfx.playClickPop(1.2);
            return;
        }
        if (hit === 'pause_btn') {
            this._ui.triggerPop('pause_btn', PAUSE_CX, PAUSE_CY, '#FACC15', 36);
            this._uiSfx.playClickPop(0.9);
            this._setPhase('pause');
            return;
        }
        if (
            hit === 'overtime_btn' ||
            hit === 'skill_f' ||
            hit === 'skill_q' ||
            hit === 'skill_r' ||
            hit === 'skill_g' ||
            hit === 'branch_btn' ||
            hit === 'skill_e' ||
            hit === 'nova_btn' ||
            hit === 'reload_btn'
        ) {
            if (Date.now() - this._lastTouchUiMs < 95) return;
            this._triggerPlayUiAction(hit, pt.x, pt.y);
            return;
        }
        this._updateAimGround();
        this._mouseDown = true;
        this._firePressedQueued = true;
    }

    private _onUp(): void {
        this._ui.setPressed(null);
        this._mouseDown = false;
    }

    // ==================== Fixed-Step Simulation & Smooth 3D Sync ====================

    private _cycleSetting(key: string, cx: number, cy: number): void {
        const s = this._settings;
        if (key === 'lang') {
            this._commercialPrefs.locale = this._commercialPrefs.locale === 'zh' ? 'en' : 'zh';
            CommercialPrefsStore.save(this.platform, this._commercialPrefs);
        } else if (key === 'keybind') {
            const cur = KEYBIND_PRESET_ORDER.indexOf(this._commercialPrefs.keybindPreset);
            this._commercialPrefs.keybindPreset = KEYBIND_PRESET_ORDER[(cur + 1) % KEYBIND_PRESET_ORDER.length];
            this._keys.w = false;
            this._keys.s = false;
            this._keys.a = false;
            this._keys.d = false;
            CommercialPrefsStore.save(this.platform, this._commercialPrefs);
        } else if (key === 'shake') {
            s.shakeScale = s.shakeScale >= 0.9 ? 0.5 : s.shakeScale >= 0.4 ? 0 : 1.0;
        } else if (key === 'fov') {
            const vals = [-6, 0, 6, 12];
            const idx = vals.indexOf(s.fovOffset);
            s.fovOffset = vals[(idx + 1) % vals.length];
        } else if (key === 'rumble') {
            s.rumbleEnabled = !s.rumbleEnabled;
        } else if (key === 'gfx') {
            s.gfxQuality = s.gfxQuality === 'high' ? 'medium' : 'high';
        } else if (key === 'fps') {
            s.showFps = !s.showFps;
        } else if (key === 'audio') {
            this._sfx.muted = !this._sfx.muted;
            this._uiSfx.muted = this._sfx.muted;
            this._profile.audioMuted = this._sfx.muted;
            this._saveProfile();
            if (!this._sfx.muted) this._unlockAudio();
            this._sfx.setBgmState(this._desiredBgmMode());
        }
        SettingsStore.save(this.platform, s);
        this._ui.triggerPop(`set_${key}`, cx, cy, '#22D3EE', 42);
        if (!this._uiSfx.muted) this._uiSfx.playClickPop(1.12);
    }

    private _triggerPlayUiAction(hit: string, px: number, py: number): void {
        if (hit === 'overtime_btn') {
            this._activateOvertime();
            return;
        }
        if (hit === 'skill_f') {
            this._dashQueued = true;
            this._ui.triggerPop('skill_f', this._touchMode ? TOUCH_DASH_CX : SKILL_F_X, this._touchMode ? TOUCH_DASH_CY : SKILL_F_Y, '#60A5FA', 48);
            return;
        }
        if (hit === 'skill_q') {
            if (this._model.soulEnergy >= 10) {
                this._turretQueued = true;
                this._ui.triggerPop('skill_q', px, py, '#22D3EE', 44);
            } else {
                this._ui.triggerReject('skill_q');
                this._uiSfx.playReject();
            }
            return;
        }
        if (hit === 'skill_r') {
            if (this._model.soulEnergy >= 12) {
                this._cryoQueued = true;
                this._ui.triggerPop('skill_r', px, py, '#67E8F9', 44);
            } else {
                this._ui.triggerReject('skill_r');
                this._uiSfx.playReject();
            }
            return;
        }
        if (hit === 'skill_g') {
            if (this._model.soulEnergy >= 14) {
                this._wingmanQueued = true;
                this._ui.triggerPop('skill_g', px, py, '#FACC15', 46);
            } else {
                this._ui.triggerReject('skill_g');
                this._uiSfx.playReject();
            }
            return;
        }
        if (hit === 'reload_btn') {
            this._reloadQueued = true;
            this._ui.triggerPop('reload_btn', px, py, NOIR_AMBER, 44);
            return;
        }
        if (hit === 'branch_btn') {
            this._branchToggleQueued = true;
            this._ui.triggerPop('branch_btn', px, py, NOIR_AMBER, 40);
            return;
        }
        if (hit === 'skill_e' || hit === 'nova_btn') {
            if (this._model.soulEnergy >= 10) {
                this._novaQueued = true;
                this._ui.triggerPop(hit, this._touchMode ? TOUCH_NOVA_CX : px, this._touchMode ? TOUCH_NOVA_CY : py, '#38BDF8', 62);
            } else {
                this._ui.triggerReject(hit);
                this._uiSfx.playReject();
            }
        }
    }

    private _onFrame(rawDt: number): void {
        if (rawDt > 0.001) {
            this._fpsSmooth += (Math.min(120, 1 / rawDt) - this._fpsSmooth) * 0.1;
        }
        const dt = Math.min(ZR_MAX_FRAME_DT, Math.max(0, rawDt));
        this._accum += dt;
        let steps = 0;
        while (this._accum >= ZR_FIXED_DT && steps < 4) {
            this._prevPx = this._model.px;
            this._prevPz = this._model.pz;
            this._prevCamX = this._camX;
            this._prevCamZ = this._camZ;
            this._stepFixed(ZR_FIXED_DT);
            this._accum -= ZR_FIXED_DT;
            steps++;
        }
        if (steps === 4 && this._accum > ZR_FIXED_DT) this._accum = 0;
        const alpha = Math.max(0, Math.min(1, this._accum / ZR_FIXED_DT));
        this._syncRender(alpha);
        this._renderHud();
    }

    private _isLineOccludedByCar(ax: number, az: number, bx: number, bz: number): boolean {
        const props = this._model.streetProps;
        for (let pi = 0; pi < props.length; pi++) {
            const pr = props[pi];
            if (pr.kind !== 'car') continue;
            const t = ZombieRescueModel.segmentIntersectsProp(ax, az, bx, bz, pr);
            if (t >= 0 && t < 0.98) return true;
        }
        return false;
    }

    private static _wrapTextLines(text: string, maxUnits: number, maxLines = 2): string[] {
        const clean = text.trim();
        if (!clean) return [];
        const unitOf = (ch: string): number => (ch.charCodeAt(0) > 0x2e7f ? 1.85 : 1.0);
        const totalUnits = (s: string): number => {
            let u = 0;
            for (let i = 0; i < s.length; i++) u += unitOf(s[i]);
            return u;
        };
        if (totalUnits(clean) <= maxUnits || maxLines <= 1) return [clean];
        // Prefer natural clause split on Chinese/English comma or middle dot if both halves fit cleanly
        const commaMatch = clean.match(/^(.+?)[，,]\s*(.+)$/);
        if (commaMatch && maxLines === 2) {
            const a = commaMatch[1].trim();
            const b = commaMatch[2].trim();
            if (totalUnits(a) <= maxUnits * 1.06 && totalUnits(b) <= maxUnits * 1.06) {
                return [a, b];
            }
        }
        const lines: string[] = [];
        let cur = '';
        let curUnits = 0;
        let lastBreakIdx = -1;
        for (let i = 0; i < clean.length; i++) {
            const ch = clean[i];
            const u = unitOf(ch);
            if (curUnits + u > maxUnits && cur.length > 0 && lines.length < maxLines - 1) {
                if (lastBreakIdx > 0 && cur.length - lastBreakIdx <= 10) {
                    lines.push(cur.slice(0, lastBreakIdx).trim());
                    cur = cur.slice(lastBreakIdx).trimStart() + ch;
                } else {
                    lines.push(cur.trim());
                    cur = ch === ' ' ? '' : ch;
                }
                curUnits = totalUnits(cur);
                lastBreakIdx = -1;
            } else {
                cur += ch;
                curUnits += u;
                if (ch === ' ' || ch === '·' || ch === '，' || ch === ',' || ch === '、') {
                    lastBreakIdx = cur.length;
                }
            }
        }
        if (cur.trim().length > 0) lines.push(cur.trim());
        return lines.slice(0, maxLines);
    }

    private _stepFixed(dt: number): void {
        this._time += dt;
        this._ui.update(dt);
        if (this._phase !== 'play') this._modalAnim = Math.min(1, this._modalAnim + dt * 3.8);
        if (this._armoryOpen) this._armoryAnim = Math.min(1, this._armoryAnim + dt * 5.2);

        this._hpTrail += (this._model.hp / this._model.maxHp - this._hpTrail) * Math.min(1, dt * 4.5);
        if (this._model.boss && this._model.boss.alive) {
            const bRatio = Math.max(0, Math.min(1, this._model.boss.hp / Math.max(1, this._model.boss.maxHp)));
            if (bRatio < this._lastBossHpRatio - 0.001) {
                this._bossTrailPause = 0.12;
            } else if (bRatio > this._lastBossHpRatio + 0.05) {
                this._bossHpTrail = bRatio;
                this._bossTrailPause = 0;
            }
            this._lastBossHpRatio = bRatio;
            if (this._bossTrailPause > 0) {
                this._bossTrailPause = Math.max(0, this._bossTrailPause - dt);
            } else if (this._bossHpTrail > bRatio) {
                this._bossHpTrail = Math.max(bRatio, this._bossHpTrail - dt * 0.65);
            } else {
                this._bossHpTrail = bRatio;
            }
        } else {
            this._bossHpTrail = 1;
            this._lastBossHpRatio = 1;
            this._bossTrailPause = 0;
        }
        if (this._muzzleFlashTimer > 0) this._muzzleFlashTimer = Math.max(0, this._muzzleFlashTimer - dt);
        if (this._muzzleFlashTimer === 0) this._heroDualFlash = false;
        if (this._flashDrawMuzzleTimer > 0) this._flashDrawMuzzleTimer = Math.max(0, this._flashDrawMuzzleTimer - dt);
        if (this._flashDrawSfxCooldown > 0) this._flashDrawSfxCooldown = Math.max(0, this._flashDrawSfxCooldown - dt);
        if (this._streakStampTimer > 0) this._streakStampTimer = Math.max(0, this._streakStampTimer - dt);
        if (this._heroDoubleKickTimer > 0) {
            this._heroDoubleKickTimer = Math.max(0, this._heroDoubleKickTimer - dt);
            if (this._heroDoubleKickTimer === 0 && this._phase === 'play' && this._model.weaponId === 'sawed_shotgun') {
                // Sawed-off heavy second-barrel tactile kick follow-through!
                this._heroPitchKick = Math.min(16, this._heroPitchKick + 5.8);
                this._heroKickBack = Math.max(this._heroKickBack, 0.13);
                this._muzzleFlashTimer = Math.max(this._muzzleFlashTimer, 0.055);
                this._heroDualFlash = true;
            }
        }
        if (this._shootAnimHold > 0) this._shootAnimHold = Math.max(0, this._shootAnimHold - dt);
        if (this._hurtFlash > 0) this._hurtFlash = Math.max(0, this._hurtFlash - dt * 3.6);
        if (this._comboPop > 0) this._comboPop = Math.max(0, this._comboPop - dt * 7.5);
        if (this._soulOrbPop > 0) this._soulOrbPop = Math.max(0, this._soulOrbPop - dt * 6.5);
        if (this._crosshairRecoil > 0) this._crosshairRecoil = Math.max(0, this._crosshairRecoil - dt * 8.5);
        if (this._hitMarkerTimer > 0) this._hitMarkerTimer = Math.max(0, this._hitMarkerTimer - dt);
        if (this._headshotMarkerTimer > 0) this._headshotMarkerTimer = Math.max(0, this._headshotMarkerTimer - dt);
        if (this._killMarkerTimer > 0) this._killMarkerTimer = Math.max(0, this._killMarkerTimer - dt);
        if (this._shieldMarkerTimer > 0) this._shieldMarkerTimer = Math.max(0, this._shieldMarkerTimer - dt);
        if (this._bannerTimer > 0) this._bannerTimer = Math.max(0, this._bannerTimer - dt);
        if (this._customToastTimer > 0) {
            this._customToastTimer = Math.max(0, this._customToastTimer - dt);
            if (this._customToastTimer === 0) this._customToast = '';
        }
        if (this._bossPhase2AlertTimer > 0) this._bossPhase2AlertTimer = Math.max(0, this._bossPhase2AlertTimer - dt);
        if (this._achToast) {
            this._achToast.timer -= dt;
            if (this._achToast.timer <= 0) this._achToast = null;
        }
        const gp = this._gamepad.poll();
        if (gp.connected) {
            this._gpAimX = gp.rx;
            this._gpAimY = gp.ry;
            if (gp.startJust) {
                if (this._phase === 'play') this._setPhase('pause');
                else if (this._phase === 'pause') this._setPhase('play');
            }
            if (this._phase === 'title' && gp.aJust) {
                this._armoryOpen = false;
                this._startSelectedMode();
            } else if (this._phase === 'district_clear' && gp.aJust) {
                this._advanceOrReturn(true);
            } else if (this._phase === 'result' && gp.aJust) {
                this._restartCurrentMode();
            } else if (this._phase === 'boon' && this._model.pendingDraft) {
                if (gp.xJust) this._pickBoonIndex(0);
                else if (gp.yJust) this._pickBoonIndex(1);
                else if (gp.bJust) this._pickBoonIndex(2);
            }
        } else {
            this._gpAimX = 0;
            this._gpAimY = 0;
        }
        this._syncCanvasCursor();
        if (this._trauma > 0.001) this._trauma = Math.max(0, this._trauma - dt * TRAUMA_DECAY);
        if (this._dramaticZoomTimer > 0) this._dramaticZoomTimer = Math.max(0, this._dramaticZoomTimer - dt);
        if (this._empLightFlickerTimer > 0) this._empLightFlickerTimer = Math.max(0, this._empLightFlickerTimer - dt);
        if (this._branchFlashTimer > 0) this._branchFlashTimer = Math.max(0, this._branchFlashTimer - dt);
        for (let i = 0; i < this._dynLights.length; i++) {
            const dl = this._dynLights[i];
            if (dl.life <= 0) continue;
            dl.life -= dt;
            if (dl.life <= 0) {
                dl.life = 0;
                dl.light.intensity = 0;
            } else {
                const frac = dl.life / dl.maxLife;
                dl.light.intensity = dl.peakIntensity * frac * Math.sqrt(frac);
            }
        }
        this._fovPunch += (0 - this._fovPunch) * Math.min(1, dt * 13);
        const recoilDamp = Math.exp(-22 * dt);
        this._camRecoilX *= recoilDamp;
        this._camRecoilZ *= recoilDamp;
        if (Math.abs(this._camRecoilX) < 0.001) this._camRecoilX = 0;
        if (Math.abs(this._camRecoilZ) < 0.001) this._camRecoilZ = 0;

        // Scale non-camera VFX & ragdoll simulation dt to 0.15x during Hitstop for heavy bone-crunching punch!
        const vfxDt = this._phase === 'play' && this._model.hitstopTimer > 0 ? dt * 0.15 : dt;

        for (let i = 0; i < MAX_SPLAT_POOL; i++) {
            const sp = this._splatPool[i];
            if (!sp.active) continue;
            sp.life -= vfxDt;
            if (sp.life <= 0) {
                sp.active = false;
                sp.node.active = false;
            } else if (sp.life < 1.0) {
                const f = sp.life;
                this._tmpV1.setValue(sp.sx * f, 1, sp.sz * f);
                sp.node.transform.localScale = this._tmpV1;
            }
        }
        for (let i = 0; i < MAX_SPARK_POOL; i++) {
            const sp = this._sparkPool[i];
            if (!sp.active) continue;
            sp.life -= vfxDt;
            if (sp.life <= 0) {
                sp.active = false;
                sp.node.active = false;
            } else {
                sp.vy -= 19 * vfxDt;
                sp.x += sp.vx * vfxDt;
                sp.y = Math.max(0.08, sp.y + sp.vy * vfxDt);
                sp.z += sp.vz * vfxDt;
                this._tmpV1.setValue(sp.x, sp.y, sp.z);
                sp.node.transform.localPosition = this._tmpV1;
                const sc = (sp.life / sp.maxLife) * 0.24;
                this._tmpV1.setValue(sc, sc, sc * 1.6);
                sp.node.transform.localScale = this._tmpV1;
            }
        }
        this._dmgArcs.tick(dt);
        this._onboarding.tick(dt);
        for (let i = 0; i < MAX_SHELL_POOL; i++) {
            const sh = this._shellPool[i];
            if (!sh.active) continue;
            sh.life -= vfxDt;
            if (sh.life <= 0) {
                sh.active = false;
                sh.node.active = false;
            } else {
                sh.vy -= 19.5 * vfxDt;
                sh.x += sh.vx * vfxDt;
                sh.y += sh.vy * vfxDt;
                sh.z += sh.vz * vfxDt;
                if (sh.y < 0.06) {
                    sh.y = 0.06;
                    if (!sh.bounced) {
                        sh.bounced = true;
                        this._sfx.playShellClink();
                    }
                    sh.vy = Math.abs(sh.vy) * 0.34;
                    sh.vx *= 0.62;
                    sh.vz *= 0.62;
                    sh.vrx *= 0.55;
                    sh.vry *= 0.55;
                }
                sh.rx += sh.vrx * vfxDt;
                sh.ry += sh.vry * vfxDt;
                this._tmpV1.setValue(sh.x, sh.y, sh.z);
                sh.node.transform.localPosition = this._tmpV1;
                this._tmpV1.setValue(sh.rx, sh.ry, 0);
                sh.node.transform.localRotationEuler = this._tmpV1;
                const fade = Math.min(1, sh.life / 0.35) * sh.scaleMult;
                this._tmpV1.setValue(0.06 * fade, 0.06 * fade, 0.17 * fade);
                sh.node.transform.localScale = this._tmpV1;
            }
        }
        for (let i = 0; i < this._ringPool.length; i++) {
            const r = this._ringPool[i];
            if (!r.active) continue;
            r.life -= vfxDt;
            if (r.life <= 0) {
                r.active = false;
                r.node.active = false;
            } else {
                const p = 1 - r.life / r.maxLife;
                const ease = 1 - (1 - p) * (1 - p);
                const rad = r.r0 + (r.r1 - r.r0) * ease;
                this._tmpV1.setValue(rad, 1, rad);
                r.node.transform.localScale = this._tmpV1;
            }
        }
        for (let i = 0; i < this._hitFlashPool.length; i++) {
            const hf = this._hitFlashPool[i];
            if (!hf.active) continue;
            hf.life -= vfxDt;
            if (hf.life <= 0) {
                hf.active = false;
                hf.node.active = false;
            } else {
                const p = hf.life / hf.maxLife;
                const sc = hf.baseS * (0.35 + p * 0.65);
                this._tmpV1.setValue(sc * 1.18, 1, sc * 0.85);
                hf.node.transform.localScale = this._tmpV1;
            }
        }
        for (let i = 0; i < MAX_WISP_POOL; i++) {
            const w = this._wispPool[i];
            if (!w.active) continue;
            w.t += vfxDt;
            const u = w.t / w.dur;
            if (u >= 1) {
                w.active = false;
                w.node.active = false;
                this._soulOrbPop = 1.0;
            } else {
                const ease = u * u * (3 - 2 * u);
                const hx = this._model.px;
                const hz = this._model.pz;
                const wx = w.sx + (hx - w.sx) * ease;
                const wz = w.sz + (hz - w.sz) * ease;
                const wy = w.sy * (1 - u) + 1.35 * u + Math.sin(u * Math.PI) * (w.peakY - 1.3);
                this._tmpV1.setValue(wx, wy, wz);
                w.node.transform.localPosition = this._tmpV1;
                const sc = 0.24 + Math.sin(u * Math.PI) * 0.22;
                this._tmpV1.setValue(sc, sc, sc);
                w.node.transform.localScale = this._tmpV1;
            }
        }
        for (let i = 0; i < MAX_BLAST_POOL; i++) {
            const b = this._blastPool[i];
            if (!b.active) continue;
            b.life -= vfxDt;
            if (b.life <= 0) {
                b.active = false;
                b.node.active = false;
                b.coreNode.active = false;
            } else {
                const elapsed = b.maxLife - b.life;
                const p = elapsed / b.maxLife;
                const sc = p < 0.32 ? b.maxR * (0.38 + (p / 0.32) * 0.62) : b.maxR * (1 - (p - 0.32) / 0.68);
                this._tmpV1.setValue(sc, sc * 0.72, sc);
                b.node.transform.localScale = this._tmpV1;
                // Brief white-hot flash core snaps down rapidly in first 52ms!
                if (elapsed < 0.052) {
                    const cf = 1 - elapsed / 0.052;
                    const csc = b.maxR * (0.36 + cf * 0.22) * cf;
                    this._tmpV1.setValue(csc, csc, csc);
                    b.coreNode.transform.localScale = this._tmpV1;
                } else if (b.coreNode.active) {
                    b.coreNode.active = false;
                }
            }
        }
        for (let i = 0; i < this._dashSilhouettes.length; i++) {
            const ds = this._dashSilhouettes[i];
            if (!ds.active) continue;
            ds.life -= vfxDt;
            if (ds.life <= 0) {
                ds.active = false;
                ds.root.active = false;
            } else {
                const frac = ds.life / ds.maxLife;
                const c = ds.mat.albedoColor;
                c.r = ds.r;
                c.g = ds.g;
                c.b = ds.b;
                c.a = frac * 0.56;
                ds.mat.albedoColor = c;
            }
        }
        for (let i = 0; i < MAX_BEAM_TRACERS; i++) {
            const bt = this._beamTracers[i];
            if (!bt.active) continue;
            bt.life -= vfxDt;
            if (bt.life <= 0) bt.active = false;
        }
        for (let i = 0; i < this._ghostPool.length; i++) {
            const gh = this._ghostPool[i];
            if (!gh.active) continue;
            gh.life -= vfxDt;
            if (gh.life <= 0) {
                gh.active = false;
                gh.node.active = false;
            } else {
                const p = 1 - gh.life / gh.maxLife;
                gh.y += gh.vy * vfxDt;
                const sc = (gh.baseS + (gh.endS - gh.baseS) * p) * (1 - p * 0.45);
                this._tmpV1.setValue(gh.x, gh.y, gh.z);
                gh.node.transform.localPosition = this._tmpV1;
                this._tmpV1.setValue(sc, 1, sc);
                gh.node.transform.localScale = this._tmpV1;
            }
        }
        for (let i = this._dyingZombies.length - 1; i >= 0; i--) {
            const dz = this._dyingZombies[i];
            dz.life -= vfxDt;
            if (dz.life <= 0) {
                this._releaseZombieVisual(dz.rig);
                this._dyingZombies.splice(i, 1);
                continue;
            }
            const p = 1 - dz.life / dz.maxLife;
            const damp = Math.exp((dz.overkill ? -5.4 : -8.5) * vfxDt);
            dz.vx *= damp;
            dz.vz *= damp;
            dz.vy -= 18 * vfxDt;
            dz.x += dz.vx * vfxDt;
            dz.z += dz.vz * vfxDt;
            dz.y = Math.max(0, dz.y + dz.vy * vfxDt);

            // Physical overkill ragdoll bowling: flying corpses plow into live zombies (14 dmg + shove + stagger + sparks) & rock parked SUVs!
            if (dz.overkill && this._phase === 'play') {
                const flySpd = Math.hypot(dz.vx, dz.vz);
                if (flySpd > 4.5) {
                    const bnx = dz.vx / flySpd;
                    const bnz = dz.vz / flySpd;
                    for (let zi = 0; zi < this._model.zombies.length; zi++) {
                        const lz = this._model.zombies[zi];
                        if (!lz.alive || dz.bowledIds.includes(lz.id)) continue;
                        const bdx = lz.x - dz.x;
                        const bdz = lz.z - dz.z;
                        if (bdx * bdx + bdz * bdz <= 1.25 * 1.25) {
                            dz.bowledIds.push(lz.id);
                            lz.vx += bnx * 13.5;
                            lz.vz += bnz * 13.5;
                            lz.hitRecoilTimer = Math.max(lz.hitRecoilTimer, 0.24);
                            lz.flashTimer = 0.075;
                            lz.hp -= 14;
                            const bowledKill = lz.hp <= 0;
                            this._spawnSparks(lz.x, 1.15, lz.z, bnx, bnz, bowledKill ? 7 : 4, this._matSparkEmber);
                            this._spawnStarburst(lz.x, 1.75, lz.z, '14', false, false, bowledKill ? '#FB923C' : '#FDE047', bowledKill, bnx, bnz);
                            this._sfx.playHit(this._model.combo, bowledKill, false, false, this._panFromWorldX(lz.x));
                            if (bowledKill) {
                                lz.alive = false;
                                this._model.kills++;
                                this._model.combo++;
                                if (this._model.combo > this._model.maxCombo) this._model.maxCombo = this._model.combo;
                                this._model.comboTimer = 4.2;
                                this._model.soulEnergy = Math.min(99, this._model.soulEnergy + 1);
                                this._recordCodexKill(lz.kind);
                                this._launchDyingZombie(lz.id, lz.kind, lz.x, lz.z, bnx, bnz, false, 9.2, false);
                                this._spawnWisp(lz.x, lz.z);
                                if (lz.kind === 'bomber') {
                                    this._model.queueBomberDetonation(lz.x, lz.z, lz.id, 1);
                                }
                            }
                            dz.vx *= 0.78;
                            dz.vz *= 0.78;
                            break;
                        }
                    }
                    if (!dz.rockedCar) {
                        for (let ci = 0; ci < this._carSlots.length; ci++) {
                            const car = this._carSlots[ci];
                            const cdx = car.x - dz.x;
                            const cdz = car.z - dz.z;
                            const hitR = car.sx * 0.55;
                            if (cdx * cdx + cdz * cdz <= hitR * hitR) {
                                dz.rockedCar = true;
                                dz.vx *= -0.35;
                                dz.vz *= -0.35;
                                car.carBounceTimer = Math.max(car.carBounceTimer, 0.56);
                                car.bounceAmp = Math.max(car.bounceAmp, 0.72);
                                car.tiltDirX = Math.abs(bnx) > 0.1 ? Math.sign(bnx) : 0.7;
                                car.tiltDirZ = Math.abs(bnz) > 0.1 ? Math.sign(bnz) : 0.7;
                                car.hazardTimer = Math.max(car.hazardTimer, 0.9);
                                this._spawnSparks(dz.x, 1.0, dz.z, -bnx, -bnz, 6, this._matSparkCyan);
                                this._sfx.playClank(this._panFromWorldX(car.x));
                                break;
                            }
                        }
                    }
                }
            }

            if (dz.splatDropsLeft > 0) {
                dz.splatTimer -= vfxDt;
                if (dz.splatTimer <= 0) {
                    dz.splatDropsLeft--;
                    dz.splatTimer = 0.09;
                    this._spawnSplat(
                        dz.x,
                        dz.z,
                        dz.fallAxisX,
                        dz.fallAxisZ,
                        dz.overkill ? 1.15 : 0.78,
                        this._splatKindForHit(dz.zombieKind, this._model.weaponId)
                    );
                }
            }

            this._tmpV1.setValue(dz.x, dz.y, dz.z);
            dz.rig.root.transform.localPosition = this._tmpV1;
            // Dramatic backward knockback fall-flat tumble (-92 deg pitch + high-energy overkill roll spin!)
            const fallPitch = -Math.min(1, p * (dz.overkill ? 2.6 : 2.3)) * 92;
            this._tmpV1.setValue(fallPitch, dz.yawDeg + (dz.overkill ? p * 65 : 0), dz.spinZ * p);
            dz.rig.root.transform.localRotationEuler = this._tmpV1;
            // Crisp white -> hot orange ember -> shrink-pop dissolve!
            const shrink = p > 0.62 ? Math.max(0.04, 1 - (p - 0.62) / 0.38) : 1;
            const squashY = p < 0.25 ? 0.86 : 1;
            this._tmpV1.setValue(shrink * (p < 0.25 ? 1.15 : 1), shrink * squashY, shrink);
            dz.rig.root.transform.localScale = this._tmpV1;
            if (dz.rig.glb && p > 0.22 && p < 0.28) {
                Scene3DHelper.setGlbOverrideMat(dz.rig.glb, dz.crit ? this._matHitYellow : this._matHitEmber);
            }
        }
        const sbDamp = Math.exp(-5.5 * vfxDt);
        for (let i = 0; i < MAX_STARBURST_POOL; i++) {
            const sb = this._starbursts[i];
            if (!sb.active) continue;
            sb.wx += sb.vx * vfxDt;
            sb.wz += sb.vz * vfxDt;
            sb.vx *= sbDamp;
            sb.vz *= sbDamp;
            sb.wy += vfxDt * (sb.isTextTag ? 1.55 : sb.crit || sb.kill ? 1.65 : 1.25);
            sb.life -= vfxDt;
            if (sb.life <= 0) sb.active = false;
        }
        for (let i = 0; i < MAX_ARC_BOLTS; i++) {
            const ab = this._arcBolts[i];
            if (!ab.active) continue;
            ab.life -= vfxDt;
            if (ab.life <= 0) ab.active = false;
        }

        // Animate slanted nocturnal rain-streaks, drifting ember/firefly motes & reactive parked SUV bounce/headlights!
        const lowGfx = this._settings.gfxQuality === 'medium';
        for (let i = 0; i < this._rainStreaks.length; i++) {
            const rs = this._rainStreaks[i];
            if (lowGfx && (i & 1) === 1) {
                rs.node.active = false;
                continue;
            }
            rs.node.active = true;
            rs.y -= rs.spd * vfxDt;
            rs.ox -= rs.spd * 0.16 * vfxDt;
            if (rs.y < 0.1) {
                rs.y = 11.2 + Math.random() * 2.2;
                rs.ox = (Math.random() - 0.5) * 32;
                rs.oz = (Math.random() - 0.5) * 20;
            }
            this._tmpV1.setValue(this._camX + rs.ox, rs.y, this._camZ + rs.oz);
            rs.node.transform.localPosition = this._tmpV1;
        }
        for (let i = 0; i < this._ambientMotes.length; i++) {
            const mt = this._ambientMotes[i];
            if (lowGfx && (i & 1) === 1) {
                mt.node.active = false;
                continue;
            }
            mt.node.active = true;
            const t = this._time * mt.speed + mt.phase;
            this._tmpV1.setValue(mt.baseX + Math.sin(t * 0.7) * 1.1, mt.baseY + Math.sin(t * 1.3) * 0.45, mt.baseZ + Math.cos(t * 0.6) * 0.8);
            mt.node.transform.localPosition = this._tmpV1;
        }
        for (let i = 0; i < this._carSlots.length; i++) {
            const c = this._carSlots[i];
            if (c.carBounceTimer > 0.005) {
                c.carBounceTimer = Math.max(0, c.carBounceTimer - vfxDt);
                const decay = Math.min(1, c.carBounceTimer / 0.72);
                const osc = Math.sin(c.carBounceTimer * Math.PI * 6.5) * decay * c.bounceAmp;
                const pitchRock = osc * 5.6 * c.tiltDirZ;
                const rollRock = osc * 7.2 * c.tiltDirX;
                const hopY = Math.abs(osc) * 0.14;
                this._tmpV1.setValue(c.x, hopY, c.z);
                c.group.transform.localPosition = this._tmpV1;
                this._tmpV1.setValue(pitchRock, c.rotY, rollRock);
                c.group.transform.localRotationEuler = this._tmpV1;
                const sq = 1 + Math.abs(osc) * 0.038;
                this._tmpV1.setValue(sq, 1 - (sq - 1) * 0.75, sq);
                c.group.transform.localScale = this._tmpV1;
            } else if (c.carBounceTimer > 0 || c.bounceAmp > 0) {
                c.carBounceTimer = 0;
                c.bounceAmp = 0;
                this._tmpV1.setValue(c.x, 0, c.z);
                c.group.transform.localPosition = this._tmpV1;
                this._tmpV1.setValue(0, c.rotY, 0);
                c.group.transform.localRotationEuler = this._tmpV1;
                this._tmpV1.setValue(1, 1, 1);
                c.group.transform.localScale = this._tmpV1;
            }
            if (c.hazardTimer > 0) {
                c.hazardTimer = Math.max(0, c.hazardTimer - vfxDt);
                c.hazardNode.active = c.hazardTimer > 0 && Math.floor(this._time * 12) % 2 === 0;
            } else if (c.hazardNode.active) {
                c.hazardNode.active = false;
            }
            // Parked SUV headlight cones dim & stutter-flicker realistically on collateral damage!
            if (c.headlightNode && c.headlightMat && c.damageHits > 0) {
                if (c.damageHits >= 4) {
                    c.headlightNode.active = false;
                } else {
                    const stutter = Math.sin(this._time * (19 + i * 7.3)) * Math.sin(this._time * 43 + i);
                    const on = stutter > -0.25 - (3 - c.damageHits) * 0.18;
                    c.headlightNode.active = on;
                    if (on) {
                        const col = c.headlightMat.albedoColor;
                        col.a = Math.max(0.08, 0.34 - c.damageHits * 0.08) * (0.75 + 0.25 * Math.abs(stutter));
                        c.headlightMat.albedoColor = col;
                    }
                }
            }
        }

        // ComfyUI Studio Seamless Synthwave BGM Loop + Procedural Fallback + Always-On Tension Heartbeat & Combo Percussion!
        const mBgm = this._model;
        this._sfx.setBgmState(this._desiredBgmMode());
        this._bgm.tick(
            dt,
            {
                playing: this._phase === 'play',
                bossAlive: Boolean(mBgm.boss && mBgm.boss.alive),
                bossPhase: mBgm.boss?.phase ?? 1,
                frenzyTrigger: mBgm.overtimeActive || mBgm.overdriveTimer > 0 || mBgm.combo >= 20,
                inCombat: mBgm.getAliveZombieCount() > 0 && (mBgm.combo >= 1 || this._firedOnce),
                combo: mBgm.combo,
            },
            this._sfx.muted || this._sfx.isStudioBgmActive(),
            false,
            this._sfx.getAudioContext(),
            this._sfx.getMasterInputNode()
        );
        this._sfx.tickHeartbeatAndPercussion(
            dt,
            this._phase === 'play',
            mBgm.hp / Math.max(1, mBgm.maxHp) < 0.25,
            mBgm.combo
        );

        if (this._phase === 'play') {
            // Fade micro control hint gently once player has both moved and fired (zero blocking!)
            if (this._movedOnce && this._firedOnce && this._hintAlpha > 0) {
                this._hintAlpha = Math.max(0, this._hintAlpha - dt * 1.4);
            }

            // Re-project cursor aim onto world plane EVERY fixed step (or Twin-Stick Gamepad / Mobile Right-Stick / Smart Auto-Assist!)
            let autoFire = false;
            const stickAimX = gp.connected && Math.hypot(gp.rx, gp.ry) > 0.2 ? gp.rx : this._aimJoyActive ? this._aimJoyX : 0;
            const stickAimY = gp.connected && Math.hypot(gp.rx, gp.ry) > 0.2 ? gp.ry : this._aimJoyActive ? this._aimJoyY : 0;
            const hasManualStickAim = Math.hypot(stickAimX, stickAimY) > 0.22;
            if (hasManualStickAim) {
                let aimWorldDx = stickAimX * CAM_COS + stickAimY * CAM_SIN;
                let aimWorldDz = -stickAimX * CAM_SIN + stickAimY * CAM_COS;
                const sLen = Math.hypot(aimWorldDx, aimWorldDz) || 1;
                aimWorldDx /= sLen;
                aimWorldDz /= sLen;
                const stickYaw = Math.atan2(aimWorldDx, aimWorldDz);
                // Subtle soft angular magnetism (~7° cone) toward nearest car-unoccluded live threat on right-stick/gamepad!
                const MAGNET_CONE_RAD = (7 * Math.PI) / 180;
                let bestScore = Infinity;
                let bestMagX = 0;
                let bestMagZ = 0;
                let foundMag = false;
                const tryMagnet = (tx: number, tz: number, maxRange: number, prioBias: number): void => {
                    const dx = tx - this._model.px;
                    const dz = tz - this._model.pz;
                    const d = Math.hypot(dx, dz);
                    if (d < 0.8 || d > maxRange) return;
                    const tyaw = Math.atan2(dx, dz);
                    const angDiff = Math.abs(Math.atan2(Math.sin(tyaw - stickYaw), Math.cos(tyaw - stickYaw)));
                    if (angDiff > MAGNET_CONE_RAD) return;
                    if (this._isLineOccludedByCar(this._model.px, this._model.pz, tx, tz)) return;
                    const score = (angDiff / MAGNET_CONE_RAD) * 0.72 + (d / maxRange) * 0.28 - prioBias;
                    if (score < bestScore) {
                        bestScore = score;
                        bestMagX = tx;
                        bestMagZ = tz;
                        foundMag = true;
                    }
                };
                for (let i = 0; i < this._model.zombies.length; i++) {
                    const z = this._model.zombies[i];
                    if (z.alive) tryMagnet(z.x, z.z, 15.5, 0);
                }
                if (this._model.boss && this._model.boss.alive) {
                    tryMagnet(this._model.boss.x, this._model.boss.z, 17.5, 0.12);
                }
                for (let hi = 0; hi < this._model.hives.length; hi++) {
                    const hv = this._model.hives[hi];
                    if (hv.alive) tryMagnet(hv.x, hv.z, 16.0, 0.06);
                }
                for (let bi = 0; bi < this._model.barrels.length; bi++) {
                    const br = this._model.barrels[bi];
                    if (br.alive) tryMagnet(br.x, br.z, 14.5, 0);
                }
                if (foundMag) {
                    const mdx = bestMagX - this._model.px;
                    const mdz = bestMagZ - this._model.pz;
                    const mDist = Math.hypot(mdx, mdz) || 1;
                    const mYaw = Math.atan2(mdx, mdz);
                    const delta = Math.atan2(Math.sin(mYaw - stickYaw), Math.cos(mYaw - stickYaw));
                    const blendedYaw = stickYaw + delta * 0.78;
                    const aimDist = Math.max(2.0, Math.min(12.0, mDist));
                    this._aimWorldX = this._model.px + Math.sin(blendedYaw) * aimDist;
                    this._aimWorldZ = this._model.pz + Math.cos(blendedYaw) * aimDist;
                } else {
                    this._aimWorldX = this._model.px + aimWorldDx * 8.0;
                    this._aimWorldZ = this._model.pz + aimWorldDz * 8.0;
                }
                autoFire = true;
            } else if (this._touchMode && !this._mouseDown) {
                // Smart touch auto-aim: prioritize car-unoccluded targets & skip auto-firing through parked SUVs!
                let bestClearD = 13.5;
                let clearTx = this._model.px + Math.sin(this._model.yaw) * 6;
                let clearTz = this._model.pz + Math.cos(this._model.yaw) * 6;
                let foundClear = false;
                let bestOccD = 13.5;
                let occTx = clearTx;
                let occTz = clearTz;
                let foundOcc = false;
                const considerTouchTarget = (tx: number, tz: number, maxD: number, bonus = 0): void => {
                    const d = Math.hypot(tx - this._model.px, tz - this._model.pz);
                    if (d > maxD) return;
                    const effD = d - bonus;
                    const occluded = this._isLineOccludedByCar(this._model.px, this._model.pz, tx, tz);
                    if (!occluded) {
                        if (effD < bestClearD) {
                            bestClearD = effD;
                            clearTx = tx;
                            clearTz = tz;
                            foundClear = true;
                        }
                    } else if (effD < bestOccD) {
                        bestOccD = effD;
                        occTx = tx;
                        occTz = tz;
                        foundOcc = true;
                    }
                };
                for (let i = 0; i < this._model.zombies.length; i++) {
                    const z = this._model.zombies[i];
                    if (z.alive) considerTouchTarget(z.x, z.z, 13.5, 0);
                }
                if (this._model.boss && this._model.boss.alive) {
                    considerTouchTarget(this._model.boss.x, this._model.boss.z, 15.5, 2.0);
                }
                for (let hi = 0; hi < this._model.hives.length; hi++) {
                    const hv = this._model.hives[hi];
                    if (hv.alive) considerTouchTarget(hv.x, hv.z, 13.5, 0.5);
                }
                for (let bi = 0; bi < this._model.barrels.length; bi++) {
                    const br = this._model.barrels[bi];
                    if (br.alive) considerTouchTarget(br.x, br.z, 13.5, 0);
                }
                if (foundClear) {
                    this._aimWorldX = clearTx;
                    this._aimWorldZ = clearTz;
                    autoFire = true;
                } else if (foundOcc) {
                    // Turn to face occluded threat without firing blindly into a parked SUV!
                    this._aimWorldX = occTx;
                    this._aimWorldZ = occTz;
                    autoFire = false;
                } else {
                    this._aimWorldX = clearTx;
                    this._aimWorldZ = clearTz;
                }
            } else if (this._pointerSeen) {
                this._updateAimGround();
            } else {
                this._aimWorldX = this._model.px + Math.sin(this._model.yaw) * 6;
                this._aimWorldZ = this._model.pz + Math.cos(this._model.yaw) * 6;
            }

            const kbRight = (this._keys.d ? 1 : 0) - (this._keys.a ? 1 : 0);
            const kbDown = (this._keys.s ? 1 : 0) - (this._keys.w ? 1 : 0);
            const rawRight = Math.max(-1, Math.min(1, kbRight + this._joyMoveX + (gp.connected ? gp.lx : 0)));
            const rawDown = Math.max(-1, Math.min(1, kbDown + this._joyMoveY + (gp.connected ? gp.ly : 0)));
            if (Math.hypot(rawRight, rawDown) > 0.2) this._movedOnce = true;
            const moveX = rawRight * CAM_COS + rawDown * CAM_SIN;
            const moveZ = -rawRight * CAM_SIN + rawDown * CAM_COS;

            const ev = this._model.step(dt, {
                moveX,
                moveZ,
                aimX: this._aimWorldX,
                aimZ: this._aimWorldZ,
                fireHeld: this._mouseDown || autoFire || (gp.connected && gp.rt > 0.35),
                firePressed: this._firePressedQueued,
                novaPressed: this._novaQueued || (gp.connected && (gp.bJust || gp.ltJust)),
                dashPressed: this._dashQueued || (gp.connected && (gp.aJust || gp.lbJust)),
                turretPressed: this._turretQueued || (gp.connected && gp.xJust),
                cryoPressed: this._cryoQueued || (gp.connected && gp.yJust),
                wingmanPressed: this._wingmanQueued || (gp.connected && gp.rbJust),
                branchTogglePressed: this._branchToggleQueued,
                adsHeld: this._adsHeld || (gp.connected && gp.lt > 0.35),
                sprintHeld: this._keys.shift,
                reloadPressed: this._reloadQueued,
            });
            this._firePressedQueued = false;
            this._reloadQueued = false;
            this._novaQueued = false;
            this._dashQueued = false;
            this._turretQueued = false;
            this._cryoQueued = false;
            this._wingmanQueued = false;
            this._branchToggleQueued = false;

            if (!this._model.rangeMode) {
                const gFlag =
                    (this._model.dashTimer > 0 ? GHOST_FLAG_AIR_OR_DASH : 0) |
                    (ev.novaTriggered ? GHOST_FLAG_HOOK_OR_NOVA : 0) |
                    (ev.fired ? GHOST_FLAG_FIRING : 0);
                this._socialGhostElapsed += dt;
                this._socialGhostRec.record(dt, this._model.px, 0, this._model.pz, this._model.yaw, gFlag);
            }

            if (ev.intelCollectedId) {
                this._collectIntelTape(ev.intelCollectedId);
            }
            if (ev.dryFired) {
                this._sfx.playDryFire();
                this._ui.triggerReject('reload_btn');
            }
            if (ev.reloadEvent) {
                this._sfx.playReloadStage(ev.reloadEvent);
                const locR = this._commercialPrefs.locale;
                if (ev.reloadEvent === 'perfect') {
                    this._fovPunch = Math.min(this._fovPunch, -1.05);
                    this._spawnSparks(this._model.px, 1.45, this._model.pz, 0, 0, 10, this._matSparkCyan);
                    this._spawnDynamicLight(this._model.px, 2.0, this._model.pz, '#FACC15', 6.5, 12, 0.24);
                    this._spawnStarburst(
                        this._model.px,
                        2.35,
                        this._model.pz,
                        tLoc(locR, '⚡ 完美换弹!', '⚡ PERFECT RELOAD!'),
                        true,
                        true,
                        '#FACC15',
                        true
                    );
                    this._ui.triggerPop('reload_btn', RELOAD_PLATE_X + RELOAD_PLATE_W * 0.5, RELOAD_PLATE_Y + RELOAD_PLATE_H * 0.5, '#FACC15', 46);
                } else if (ev.reloadEvent === 'fumble') {
                    this._spawnStarburst(this._model.px, 2.25, this._model.pz, tLoc(locR, '卡壳!', 'JAM!'), false, true, '#F43F5E', false);
                }
            }
            if (ev.footstepTick) {
                this._sfx.playFootstep(ev.footstepTick === 'sprint');
            }
            for (let li = 0; li < ev.lootPicked.length; li++) {
                const lp = ev.lootPicked[li];
                const locL = this._commercialPrefs.locale;
                this._sfx.playLootPickup(lp.tier);
                const lCol = lp.tier === 'relic' ? '#E879F9' : lp.tier === 'mod' ? '#FACC15' : '#38BDF8';
                this._spawnSparks(lp.x, 0.8, lp.z, 0, 0, lp.tier === 'relic' ? 12 : 7, lp.tier === 'relic' ? this._matSparkPlasma : this._matSparkCyan);
                const tag = lp.securedInPocket
                    ? tLoc(locL, `🔒安全箱 +${lp.credits}c`, `🔒SAFE +${lp.credits}c`)
                    : `+${lp.credits}c`;
                this._spawnStarburst(lp.x, 1.85, lp.z, tag, lp.tier !== 'tech', true, lCol, lp.tier === 'relic');
            }
            if (this._briefingTimer > 0) {
                this._briefingTimer = Math.max(0, this._briefingTimer - dt);
            }
            if (ev.branchToggled) {
                const bSpec = ZR_WEAPON_BRANCHES[ev.branchToggled.weapon][ev.branchToggled.slot];
                if (!this._profile.weaponBranches) this._profile.weaponBranches = {};
                this._profile.weaponBranches[ev.branchToggled.weapon] = ev.branchToggled.slot;
                this._saveProfile();
                this._sfx.playBranchSwap();
                this._branchFlashTimer = 0.22;
                this._branchFlashColor = bSpec.accentColor;
                this._spawnRing(this._model.px, this._model.pz, 0.5, 2.2, 0.22, this._matRingShield);
                this._spawnSparks(this._model.px, 1.35, this._model.pz, 0, 0, 7, this._matSparkBlue);
                this._spawnDynamicLight(this._model.px, 2.0, this._model.pz, bSpec.accentColor, 4.8, 10, 0.22);
                this._showBanner(`分支 ${ev.branchToggled.slot} · ${bSpec.name}`, bSpec.accentColor);
            }

            let playedExplosionThisTick = false;
            const tryPlayExplosion = (chainDepth = 0, wx = this._model.px): void => {
                if (playedExplosionThisTick) return;
                playedExplosionThisTick = true;
                this._sfx.playExplosion(chainDepth, this._panFromWorldX(wx));
            };
            let sparksThisTick = 0;
            const spawnSparksCapped = (
                wx: number,
                wy: number,
                wz: number,
                dirX: number,
                dirZ: number,
                count: number,
                mat: Laya.UnlitMaterial = this._matSparkCyan
            ): void => {
                const remain = 26 - sparksThisTick;
                if (remain <= 0) return;
                const n = Math.min(count, remain);
                sparksThisTick += n;
                this._spawnSparks(wx, wy, wz, dirX, dirZ, n, mat);
            };
            let ringsThisTick = 0;
            const spawnRingCapped = (
                wx: number,
                wz: number,
                r0: number,
                r1: number,
                dur: number,
                mat: Laya.UnlitMaterial,
                priority = false
            ): void => {
                if (!priority && ringsThisTick >= 1) return;
                ringsThisTick++;
                this._spawnRing(wx, wz, r0, r1, dur, mat);
            };

            if (ev.fired) {
                this._firedOnce = true;
                this._sfx.playPistol(ev.muzzleSide, this._model.weaponId, ev.muzzleSide * 0.18);
                const wid = this._model.weaponId;
                const aimFwdX = Math.sin(this._model.yaw);
                const aimFwdZ = Math.cos(this._model.yaw);
                // Laya right-handed coords: local +X maps to world (+fwdZ, 0, -fwdX)
                const aimRightX = aimFwdZ;
                const aimRightZ = -aimFwdX;
                const muzzleX = this._model.px + aimFwdX * 0.92 + aimRightX * (0.34 * ev.muzzleSide);
                const muzzleZ = this._model.pz + aimFwdZ * 0.92 + aimRightZ * (0.34 * ev.muzzleSide);
                const kickScale = this._settings.shakeScale > 0 ? Math.max(0.45, this._settings.shakeScale) : 0;
                const camKick =
                    wid === 'plasma_gl'
                        ? 0.44
                        : wid === 'sawed_shotgun'
                          ? 0.38
                          : wid === 'soul_revolver'
                            ? 0.28
                            : wid === 'void_chakram'
                              ? 0.16
                              : wid === 'arc_taser' || wid === 'cryo_beam'
                                ? 0.12
                                : wid === 'twin_smg'
                                  ? 0.065
                                  : 0.095;
                if (kickScale > 0) {
                    const latKick = wid === 'twin_smg' ? 0.042 * ev.muzzleSide : wid === 'akimbo_9mm' ? 0.03 * ev.muzzleSide : 0;
                    this._camRecoilX = Math.max(-0.55, Math.min(0.55, this._camRecoilX + (-aimFwdX * camKick + aimRightX * latKick) * kickScale));
                    this._camRecoilZ = Math.max(-0.55, Math.min(0.55, this._camRecoilZ + (-aimFwdZ * camKick + aimRightZ * latKick) * kickScale));
                }
                if (wid === 'plasma_gl') this._fovPunch = Math.min(this._fovPunch, -1.5);
                else if (wid === 'sawed_shotgun') this._fovPunch = Math.min(this._fovPunch, -1.25);
                else if (wid === 'soul_revolver') this._fovPunch = Math.min(this._fovPunch, -0.78);
                this._muzzleFlashMax =
                    wid === 'plasma_gl' || wid === 'sawed_shotgun' || wid === 'soul_revolver'
                        ? 0.052
                        : 0.044;
                this._muzzleFlashTimer = this._muzzleFlashMax;
                this._muzzleFlashSpin = Math.random() * 180;
                this._shootAnimHold = 0.25;
                this._heroKickBack =
                    wid === 'plasma_gl'
                        ? 0.21
                        : wid === 'sawed_shotgun'
                          ? 0.19
                          : wid === 'soul_revolver'
                            ? 0.13
                            : 0.068;
                // Distinct per-weapon dual-arm recoil snap & alternating rhythm!
                if (wid === 'sawed_shotgun') {
                    this._heroPitchKick = 11.5;
                    this._heroYawTwist = ev.muzzleSide * 2.2;
                    this._heroDoubleKickTimer = 0.068;
                    this._heroDualFlash = true;
                } else if (wid === 'soul_revolver') {
                    this._heroPitchKick = 13.8;
                    this._heroYawTwist = ev.muzzleSide * 2.6;
                } else if (wid === 'twin_smg') {
                    this._heroPitchKick = 2.6;
                    this._heroYawTwist = ev.muzzleSide * 6.4;
                } else if (wid === 'plasma_gl') {
                    this._heroPitchKick = 12.6;
                    this._heroYawTwist = ev.muzzleSide * 1.8;
                    // Muzzle arc smoke puff on launcher thump!
                    this._spawnGhost(muzzleX, 1.38, muzzleZ, 0.42, 1.25, 0.34, this._matDustPuff, 0.38);
                } else if (wid === 'cryo_beam') {
                    this._heroPitchKick = 2.2;
                    this._heroYawTwist = ev.muzzleSide * 2.4;
                    this._heroDualFlash = true;
                    spawnSparksCapped(muzzleX, 1.38, muzzleZ, aimFwdX, aimFwdZ, 5, this._matSparkBlue);
                    // Crisp continuous-feel piercing cryogenic twin-beam tracer flash!
                    const beamRange = 14.8;
                    const lStartX = this._model.px + aimFwdX * 0.9 - aimRightX * 0.34;
                    const lStartZ = this._model.pz + aimFwdZ * 0.9 - aimRightZ * 0.34;
                    const rStartX = this._model.px + aimFwdX * 0.9 + aimRightX * 0.34;
                    const rStartZ = this._model.pz + aimFwdZ * 0.9 + aimRightZ * 0.34;
                    const endX = this._model.px + aimFwdX * beamRange;
                    const endZ = this._model.pz + aimFwdZ * beamRange;
                    this._spawnBeamTracer(lStartX, lStartZ, endX - aimRightX * 0.14, endZ - aimRightZ * 0.14, 'cryo', 0.13);
                    this._spawnBeamTracer(rStartX, rStartZ, endX + aimRightX * 0.14, endZ + aimRightZ * 0.14, 'cryo', 0.13);
                } else if (wid === 'arc_taser') {
                    // Dedicated twin-prong electric kick & forked muzzle arc discharge!
                    this._heroPitchKick = 3.8;
                    this._heroYawTwist = ev.muzzleSide * 5.2;
                    this._heroDualFlash = true;
                    const lStartX = this._model.px + aimFwdX * 0.88 - aimRightX * 0.34;
                    const lStartZ = this._model.pz + aimFwdZ * 0.88 - aimRightZ * 0.34;
                    const rStartX = this._model.px + aimFwdX * 0.88 + aimRightX * 0.34;
                    const rStartZ = this._model.pz + aimFwdZ * 0.88 + aimRightZ * 0.34;
                    const prongEndX = this._model.px + aimFwdX * 3.2;
                    const prongEndZ = this._model.pz + aimFwdZ * 3.2;
                    this._spawnBeamTracer(lStartX, lStartZ, prongEndX, prongEndZ, 'arc', 0.11);
                    this._spawnBeamTracer(rStartX, rStartZ, prongEndX, prongEndZ, 'arc', 0.11);
                    spawnSparksCapped(muzzleX, 1.38, muzzleZ, aimFwdX, aimFwdZ, 5, this._matSparkBlue);
                } else if (wid === 'void_chakram') {
                    this._heroPitchKick = 3.2;
                    this._heroYawTwist = ev.muzzleSide * 7.4;
                    spawnSparksCapped(muzzleX, 1.38, muzzleZ, aimFwdX, aimFwdZ, 5, this._matSparkPlasma);
                } else {
                    this._heroPitchKick = 4.6;
                    this._heroYawTwist = ev.muzzleSide * 4.0;
                }
                this._crosshairRecoil = Math.min(
                    1.35,
                    this._crosshairRecoil + (wid === 'plasma_gl' || wid === 'sawed_shotgun' ? 0.98 : wid === 'soul_revolver' ? 0.72 : 0.5)
                );

                // Flash-Draw Dash Crit Feel (firing within 0.45s after Phase Dash): cyan-gold muzzle burst + metallic snap SFX!
                if (ev.flashDrawFired) {
                    this._flashDrawMuzzleTimer = 0.14;
                    this._heroDualFlash = true;
                    if (this._flashDrawSfxCooldown <= 0) {
                        this._flashDrawSfxCooldown = 0.36;
                        this._sfx.playFlashDraw();
                    }
                    spawnSparksCapped(muzzleX, 1.42, muzzleZ, aimFwdX, aimFwdZ, 5, this._matSparkBlue);
                    spawnSparksCapped(muzzleX, 1.42, muzzleZ, aimFwdX, aimFwdZ, 4, this._matSparkCyan);
                }

                // Per-weapon brass shell-eject spread (2 crimson hulls for Sawed Shotgun!) & weighted Trauma² recoil kick!
                if (wid === 'sawed_shotgun') {
                    this._spawnShell(this._model.px, this._model.pz, this._model.yaw, -1, 1.12, 1.85, 1.25, this._matShellRed, 1.45);
                    this._spawnShell(this._model.px, this._model.pz, this._model.yaw, 1, 1.12, 1.85, 1.25, this._matShellRed, 1.45);
                    this._addTrauma(TRAUMA_SHOT_SHOTGUN);
                } else if (wid === 'soul_revolver') {
                    this._spawnShell(this._model.px, this._model.pz, this._model.yaw, ev.muzzleSide, 1.08, 0.9, 1.4);
                    this._addTrauma(TRAUMA_SHOT_REVOLVER);
                } else if (wid === 'twin_smg') {
                    this._spawnShell(this._model.px, this._model.pz, this._model.yaw, ev.muzzleSide, 1.22, 1.25, 0.96);
                } else if (wid === 'akimbo_9mm') {
                    this._spawnShell(this._model.px, this._model.pz, this._model.yaw, ev.muzzleSide, 1.0, 1.0, 1.0);
                } else if (wid === 'plasma_gl') {
                    this._addTrauma(TRAUMA_SHOT_PLASMA);
                }
            }
            // Continuous in-flight projectile trails: Plasma GL arc smoke puffs & Cryo Beam frost shimmer!
            this._trailEmitTimer -= dt;
            if (this._trailEmitTimer <= 0 && (this._model.weaponId === 'plasma_gl' || this._model.weaponId === 'cryo_beam')) {
                this._trailEmitTimer = 0.042;
                let emitted = 0;
                for (let bi = 0; bi < this._model.bullets.length && emitted < 2; bi++) {
                    const b = this._model.bullets[bi];
                    if (!b.active) continue;
                    if (this._model.weaponId === 'plasma_gl') {
                        this._spawnGhost(b.x, 1.28, b.z, 0.3, 0.85, 0.28, this._matDustPuff, 0.22);
                        emitted++;
                    } else {
                        spawnSparksCapped(b.x, 1.3, b.z, 0, 0, 2, this._matSparkBlue);
                        emitted++;
                    }
                }
            }
            for (let i = 0; i < ev.lightningArcs.length; i++) {
                const arc = ev.lightningArcs[i];
                this._spawnArcBolt(arc.x1, arc.z1, arc.x2, arc.z2, 0.22);
                spawnSparksCapped(arc.x2, 1.25, arc.z2, 0, 0, 5, this._matSparkBlue);
            }
            // Fair 0.45s blink arrival warnings (Stalker & Voltaic Warden zip warning SFX + arc line!)
            for (let i = 0; i < ev.blinkWarnings.length; i++) {
                const bw = ev.blinkWarnings[i];
                this._sfx.playBlinkWarn(bw.kind === 'voltaic', this._panFromWorldX(bw.x));
                this._spawnArcBolt(bw.srcX, bw.srcZ, bw.x, bw.z, 0.28);
            }
            // Rising bomber fuse beep while any bomber is arming its explosive charge!
            let urgentFuseProgress = -1;
            for (let zi = 0; zi < this._model.zombies.length; zi++) {
                const bz = this._model.zombies[zi];
                if (bz.alive && bz.kind === 'bomber' && (bz.fuseTimer ?? 0) > 0) {
                    const maxF = bz.fuseMaxTimer ?? ZR_BOMBER_FUSE_SEC;
                    const prog = Math.max(0, Math.min(1, 1 - (bz.fuseTimer ?? 0) / Math.max(0.05, maxF)));
                    if (prog > urgentFuseProgress) urgentFuseProgress = prog;
                }
            }
            if (urgentFuseProgress >= 0) {
                this._sfx.playFuseBeep(urgentFuseProgress);
            }
            // Rising extraction hum while hero is tethered to rescuing a survivor soul!
            let bestRescueProg = 0;
            let bestRescueVip = false;
            let bestRescueX = this._model.px;
            for (let si = 0; si < this._model.souls.length; si++) {
                const st = this._model.souls[si];
                if (!st.saved && st.rescueProgress > bestRescueProg) {
                    bestRescueProg = st.rescueProgress;
                    bestRescueVip = st.isVip;
                    bestRescueX = st.x;
                }
            }
            if (bestRescueProg > 0.01) {
                this._sfx.playRescueHumTick(bestRescueProg, bestRescueVip, this._panFromWorldX(bestRescueX));
            }
            if (ev.soulRescuePulse) {
                const rp = ev.soulRescuePulse;
                spawnRingCapped(rp.x, rp.z, 0.65, 3.8, 0.34, rp.isVip ? this._matRingCrit : this._matRingShield, true);
                this._spawnDynamicLight(rp.x, 2.0, rp.z, rp.isVip ? '#FFB800' : '#38BDF8', 8.5, 16, 0.34);
                spawnSparksCapped(rp.x, 1.3, rp.z, 0, 0, 12, rp.isVip ? this._matSparkCyan : this._matSparkBlue);
            }
            if (ev.dashTriggered) {
                this._markOnboarding('dash');
                this._sfx.playDash(this._panFromWorldX(this._model.px));
                this._fovPunch = 1.25;
                this._dashGhostTimer = 0;
                // Dash immediately interrupts weapon fire recovery animation cleanly!
                this._shootAnimHold = 0;
                this._heroKickBack = 0;
                this._heroPitchKick = 0;
                this._heroDoubleKickTimer = 0;
            }
            if (ev.overdriveTriggered) {
                this._sfx.playOverdriveIgnite();
                this._sfx.setBgmState('overdrive');
                this._spawnRing(this._model.px, this._model.pz, 0.65, 7.8, 0.42, this._matRingOverdrive);
                this._spawnRing(this._model.px, this._model.pz, 0.4, 5.9, 0.34, this._matRingShield);
                spawnSparksCapped(this._model.px, 1.35, this._model.pz, 0, 0, 14, this._matSparkCyan);
                spawnSparksCapped(this._model.px, 1.35, this._model.pz, 0, 0, 10, this._matSparkBlue);
                this._spawnDynamicLight(this._model.px, 2.3, this._model.pz, '#FACC15', 11.0, 20, 0.46);
                this._addTrauma(0.32);
                this._fovPunch = Math.max(this._fovPunch, 1.9);
                this._spawnStarburst(this._model.px, 2.55, this._model.pz, '⚡ OVERDRIVE!!', true, true, '#FACC15', true);
                const firstOverdriveStreak = this._model.combo >= 10 && this._lastStreakBannerTier < 10;
                if (firstOverdriveStreak) this._lastStreakBannerTier = 10;
                this._showBanner(firstOverdriveStreak ? '10× ⚡ OVERDRIVE!!' : '⚡ OVERDRIVE!!', '#FACC15');
            }
            if (ev.perfectPhaseDodge) {
                const pd = ev.perfectPhaseDodge;
                this._sfx.playPhaseDodge();
                this._soulOrbPop = 1.0;
                this._fovPunch = Math.max(this._fovPunch, 1.5);
                spawnRingCapped(pd.x, pd.z, 0.55, 3.6, 0.32, this._matRingShield, true);
                spawnSparksCapped(pd.x, 1.25, pd.z, 0, 0, 12, this._matSparkBlue);
                this._spawnDynamicLight(pd.x, 2.0, pd.z, '#38BDF8', 8.5, 14, 0.32);
                this._spawnStarburst(pd.x, 2.35, pd.z, 'PHASE!', true, true, '#38BDF8', true);
            }
            if (this._model.dashTimer > 0) {
                this._dashGhostTimer -= dt;
                if (this._dashGhostTimer <= 0) {
                    this._dashGhostTimer = 0.042;
                    const activeSkin = ZR_SKINS.find((s) => s.id === this._profile.equippedSkin) ?? ZR_SKINS[0];
                    this._spawnDashSilhouette(this._model.px, this._model.pz, this._model.yaw, this._heroBankRoll, activeSkin.laserHex);
                }
            } else {
                const moveSpd = Math.hypot(this._model.vx, this._model.vz);
                if (moveSpd > 2.4) {
                    this._stepDustTimer -= dt;
                    if (this._stepDustTimer <= 0) {
                        this._stepDustTimer = 0.21;
                        this._spawnGhost(
                            this._model.px + (Math.random() - 0.5) * 0.35,
                            0.055,
                            this._model.pz + (Math.random() - 0.5) * 0.35,
                            0.45,
                            1.15,
                            0.28,
                            this._matDustPuff,
                            0.18
                        );
                    }
                }
            }
            const locZ = this._commercialPrefs.locale;
            if (ev.novaTriggered) {
                this._markOnboarding('nova_tech');
                this._sfx.playNova();
                this._bgm.triggerDuck(0.32, 0.1, 0.28);
                this._addTrauma(TRAUMA_NOVA);
                this._spawnDynamicLight(this._model.px, 2.4, this._model.pz, '#38BDF8', 11.0, 20, 0.48);
                this._fovPunch = -1.6;
                this._shootAnimHold = 0;
                this._heroKickBack = 0;
                this._heroPitchKick = 0;
                this._heroDoubleKickTimer = 0;
                this._showBanner('SOUL NOVA', '#FF1E56');
            }
            if (ev.turretDeployed) {
                this._markOnboarding('nova_tech');
                const td = ev.turretDeployed;
                this._sfx.playSoulSaved();
                this._showBanner(td.kind === 'sentry' ? 'SENTRY' : 'CRYO', td.kind === 'sentry' ? '#FFB800' : '#67E8F9');
            }
            if (ev.wingmanDeployed) {
                this._markOnboarding('nova_tech');
                this._sfx.playSoulSaved();
                this._showBanner('WINGMAN 22s', '#FFB800');
            }
            if (ev.stalkerBlinked) {
                spawnSparksCapped(ev.stalkerBlinked.x, 1.0, ev.stalkerBlinked.z, 0, 0, 6, this._matSparkPlasma);
            }
            if (ev.convoyArrived) {
                this._sfx.playNova();
                this._showBanner(tLoc(locZ, '撤离车抵达', 'CONVOY ARRIVED'), '#4ADE80');
            }
            if (ev.empTriggered) {
                const em = ev.empTriggered;
                this._sfx.playNova();
                this._empLightFlickerTimer = 0.68;
                this._empLightFlickerX = em.x;
                this._empLightFlickerZ = em.z;
                this._addTrauma(0.55);
                this._spawnDynamicLight(em.x, 2.4, em.z, '#22D3EE', 10.5, 19, 0.44);
                spawnRingCapped(em.x, em.z, 1.0, 10.5, 0.34, this._matRingShield, true);
                this._spawnStarburst(em.x, 2.4, em.z, 'EMP!', true, true, '#22D3EE', true);
                this._showBanner('EMP SURGE', '#22D3EE');
                this._rockNearbyCars(em.x, em.z, 8.5, 1.05, true);
            }
            if (ev.crateClaimed) {
                const cr = ev.crateClaimed;
                this._sfx.playSoulSaved();
                spawnSparksCapped(cr.x, 1.2, cr.z, 0, 0, 10, this._matSparkCyan);
                this._spawnStarburst(cr.x, 2.3, cr.z, 'OVERDRIVE', true, true, '#FFB800', true);
                this._showBanner('OVERDRIVE', '#FFB800');
            }
            if (ev.generatorHacked) {
                const gn = ev.generatorHacked;
                this._sfx.playSoulSaved();
                spawnSparksCapped(gn.x, 1.2, gn.z, 0, 0, 10, this._matSparkCyan);
                this._spawnStarburst(gn.x, 2.3, gn.z, '+18⚡', true, true, '#4ADE80', true);
                this._showBanner('POWER ON', '#4ADE80');
            }
            if (ev.hiveDestroyed) {
                const hv = ev.hiveDestroyed;
                tryPlayExplosion(0, hv.x);
                spawnRingCapped(hv.x, hv.z, 1.0, 4.8, 0.3, this._matRingKill, true);
                this._spawnStarburst(hv.x, 2.5, hv.z, 'HIVE DOWN', true, true, '#FF1E56', true);
                this._showBanner(`${this._model.getRemainingHives()} LEFT`, '#FF1E56');
            }
            if (ev.howlerBuffed) {
                for (let zi = 0; zi < this._model.zombies.length; zi++) {
                    const hz = this._model.zombies[zi];
                    if (hz.alive && hz.kind === 'howler') {
                        spawnSparksCapped(hz.x, 1.6, hz.z, 0, 0, 5, this._matSparkPlasma);
                    }
                }
            }
            if (ev.bossSpawned) {
                const b = this._model.boss;
                const bx = b?.x ?? this._model.px;
                this._sfx.playBossRoar(false, this._panFromWorldX(bx));
                tryPlayExplosion(0, bx);
                this._addTrauma(0.55);
                this._triggerDramaticZoom(-3.5, 0.45);
                if (this._settings.rumbleEnabled) this._gamepad.rumble(150, 0.5, 0.85);
                const bCol =
                    b?.variant === 'driller'
                        ? '#FACC15'
                        : b?.variant === 'plague_queen'
                          ? '#84CC16'
                          : b?.variant === 'voltaic_warden'
                            ? '#22D3EE'
                            : '#EF4444';
                this._showBanner(`BOSS · ${b?.name ?? '暴君畸变巨兽'}!`, bCol);
            }
            if (ev.bossPhase2) {
                const bx = this._model.boss?.x ?? this._model.px;
                this._sfx.playBossRoar(true, this._panFromWorldX(bx));
                tryPlayExplosion(2, bx);
                this._bossPhase2AlertTimer = 3.2;
                this._addTrauma(TRAUMA_BOSS_MAJOR);
                this._fovPunch = -2.2;
                if (this._settings.rumbleEnabled) this._gamepad.rumble(200, 0.65, 0.95);
                if (this._model.boss) {
                    spawnRingCapped(this._model.boss.x, this._model.boss.z, 1.0, 9.0, 0.45, this._matRingKill, true);
                    this._spawnDynamicLight(this._model.boss.x, 2.6, this._model.boss.z, '#FF1E56', 11.0, 20, 0.48);
                }
                this._showBanner('⚠ 暴君二阶段狂暴 · 二连冲锋!', '#F97316');
            }
            const curBossState = this._model.boss && this._model.boss.alive ? this._model.boss.state : '';
            if (curBossState !== this._lastBossState) {
                if (curBossState === 'charge_telegraph' && this._model.boss) {
                    this._sfx.playBossTelegraph('charge', this._panFromWorldX(this._model.boss.x));
                } else if (curBossState === 'slam_telegraph' && this._model.boss) {
                    this._sfx.playBossTelegraph('slam', this._panFromWorldX(this._model.boss.x));
                }
                this._lastBossState = curBossState;
            }
            if (ev.bossSlam) {
                const bs = ev.bossSlam;
                tryPlayExplosion(1, bs.x);
                this._addTrauma(TRAUMA_BOSS_SLAM);
                this._kickCameraRecoil(this._model.px - bs.x, this._model.pz - bs.z, 0.58);
                this._spawnDynamicLight(bs.x, 2.2, bs.z, '#FF1E56', 9.5, 18, 0.36);
                if (this._settings.rumbleEnabled) this._gamepad.rumble(110, 0.45, 0.75);
                spawnRingCapped(bs.x, bs.z, 1.2, 9.6, 0.42, this._matRingKill, true);
            }
            if (ev.bossStunned) {
                this._sfx.playClank(this._panFromWorldX(this._model.boss?.x ?? this._model.px));
                if (this._settings.rumbleEnabled) this._gamepad.rumble(90, 0.4, 0.65);
                this._showBanner('BOSS STUNNED · ×1.55!', '#FACC15');
            }
            if (ev.bossDefeated) {
                const bx = this._model.boss?.x ?? this._model.px;
                tryPlayExplosion(3, bx);
                this._sfx.playSoulSaved(this._panFromWorldX(bx));
                this._bgm.triggerDuck(0.24, 0.16, 0.36);
                this._addTrauma(TRAUMA_BOSS_MAJOR);
                this._triggerDramaticZoom(-3.5, 0.45);
                if (this._model.boss) {
                    this._spawnDynamicLight(this._model.boss.x, 2.6, this._model.boss.z, '#FFB800', 12.0, 22, 0.55);
                }
                if (this._settings.rumbleEnabled) this._gamepad.rumble(240, 0.7, 1.0);
                if (this._model.boss) this._recordCodexKill(`boss_${this._model.boss.variant}`);
                this._unlockAchievement('juggernaut_down');
                this._advanceSeasonBounty('boss_clear', 1);
                this._showBanner('BOSS ELIMINATED! +140', '#FACC15');
            }
            for (let i = 0; i < ev.explosions.length; i++) {
                const ex = ev.explosions[i];
                const kind = ex.kind ?? 'fire';
                const depth = ex.chainDepth ?? 0;
                tryPlayExplosion(depth, ex.x);
                this._addTrauma(Math.min(1.0, TRAUMA_EXPLOSION + depth * 0.14));
                const exDx = this._model.px - ex.x;
                const exDz = this._model.pz - ex.z;
                const exFalloff = Math.max(0.25, 1 - Math.hypot(exDx, exDz) / 18);
                this._kickCameraRecoil(exDx, exDz, (0.34 + depth * 0.08) * exFalloff);
                this._fovPunch = Math.min(this._fovPunch, kind === 'fire' ? -1.45 - depth * 0.25 : -1.1);
                this._spawnBlast(ex.x, ex.z, ex.radius, 0.28, kind);
                if (kind === 'cryo') {
                    spawnRingCapped(ex.x, ex.z, 0.85, ex.radius * 1.65, 0.24, this._matRingShield);
                    spawnSparksCapped(ex.x, 1.2, ex.z, 0, 0, 12, this._matSparkBlue);
                    this._spawnStarburst(ex.x, 2.2, ex.z, 'SHATTER!', true, true, '#67E8F9', true);
                } else if (kind === 'plasma') {
                    spawnRingCapped(ex.x, ex.z, 0.85, ex.radius * 1.7, 0.24, this._matRingBrute);
                    spawnSparksCapped(ex.x, 1.2, ex.z, 0, 0, 12, this._matSparkPlasma);
                    this._spawnStarburst(ex.x, 2.2, ex.z, 'PLASMA!', true, true, '#F472B6', true);
                } else {
                    spawnRingCapped(ex.x, ex.z, 0.9, ex.radius * 1.7, 0.24, this._matRingKill, depth > 0);
                    spawnSparksCapped(ex.x, 1.2, ex.z, 0, 0, 14, this._matSparkEmber);
                    const tag = depth > 0 ? `CHAIN ×${depth + 1}!` : 'BOOM!';
                    this._spawnStarburst(ex.x, 2.25, ex.z, tag, true, true, depth > 0 ? '#FDE047' : '#F97316', true);
                }
                // Urban street destruction reactivity: rock all parked SUVs within 8.5m without adding collateral penalty!
                this._rockNearbyCars(ex.x, ex.z, 8.5, Math.min(1.3, Math.max(0.75, ex.radius / 3.4)), kind === 'cryo');
            }
            if (ev.carAlarmTriggered) {
                const ca = ev.carAlarmTriggered;
                this._spawnRing(ca.x, ca.z, 1.4, 11.5, 0.55, this._matRingBomber);
                this._spawnStarburst(ca.x, 2.35, ca.z, '🚨 警报引怪!', true, true, '#FACC15', true);
                this._showBanner('警报引怪！趁尸潮聚拢引爆油桶 / 灵魂爆破!', '#FACC15');
                for (let ci = 0; ci < this._carSlots.length; ci++) {
                    const c = this._carSlots[ci];
                    if (Math.hypot(c.x - ca.x, c.z - ca.z) <= c.sx) {
                        c.hazardTimer = Math.max(c.hazardTimer, 4.5);
                        break;
                    }
                }
            }
            for (let di = 0; di < ev.dashExecutionHits.length; di++) {
                const dh = ev.dashExecutionHits[di];
                this._spawnSparks(dh.x, 1.2, dh.z, 0, 0, dh.kill ? 10 : 6, this._matSparkCyan);
                this._spawnStarburst(dh.x, 2.15, dh.z, dh.kill ? '⚡ 瞬斩!' : '⚡ 破防!', true, true, '#38BDF8', dh.kill);
            }
            if (ev.collateralHit) {
                this._sfx.playCarHit(this._panFromWorldX(ev.collateralHit.x));
                this._spawnSparks(ev.collateralHit.x, 1.0, ev.collateralHit.z, 0, 0, 7, this._matSparkCyan);
                this._spawnStarburst(ev.collateralHit.x, 1.85, ev.collateralHit.z, '-$', false, true, '#FFB800');
                // Physically rock the struck parked SUV, flash its amber hazard lights & damage its headlights!
                for (let ci = 0; ci < this._carSlots.length; ci++) {
                    const c = this._carSlots[ci];
                    if (Math.hypot(c.x - ev.collateralHit.x, c.z - ev.collateralHit.z) <= c.sx * 0.85) {
                        c.damageHits++;
                        c.carBounceTimer = Math.max(c.carBounceTimer, 0.62);
                        c.bounceAmp = Math.max(c.bounceAmp, 0.85);
                        c.tiltDirX = 0.8;
                        c.tiltDirZ = 0.7;
                        c.hazardTimer = Math.max(c.hazardTimer, 0.85);
                        break;
                    }
                }
            }
            if (ev.soulSaved) {
                this._markOnboarding('soul');
                this._advanceSeasonBounty('parry_or_rescue', 1);
                this._sfx.playSoulSaved(this._panFromWorldX(ev.soulSaved.x));
                this._soulOrbPop = 1.0;
                this._spawnSparks(ev.soulSaved.x, 1.2, ev.soulSaved.z, 0, 0, 10, this._matSparkBlue);
                this._spawnStarburst(
                    ev.soulSaved.x,
                    2.3,
                    ev.soulSaved.z,
                    ev.soulSaved.isVip ? 'VIP ×1.8!' : '+SOUL',
                    true,
                    true,
                    ev.soulSaved.isVip ? '#FFB800' : '#38BDF8'
                );
            }
            if (ev.extractionOpened) {
                this._showBanner(tLoc(locZ, '撤离开启 · [X] ×1.8', 'EXTRACT OPEN · [X] ×1.8'), '#4ADE80');
            }
            for (let ri = 0; ri < ev.elementalReactions.length; ri++) {
                const rx = ev.elementalReactions[ri];
                if (rx.kind === 'thermal_shatter') {
                    spawnRingCapped(rx.x, rx.z, 0.9, 5.2, 0.28, this._matRingShield, true);
                    spawnSparksCapped(rx.x, 1.3, rx.z, 0, 0, 10, this._matSparkEmber);
                    spawnSparksCapped(rx.x, 1.3, rx.z, 0, 0, 8, this._matSparkBlue);
                    this._spawnStarburst(rx.x, 2.45, rx.z, tLoc(locZ, '冰火碎裂!', 'THERMAL SHATTER!'), true, true, '#F97316', true);
                    this._addTrauma(0.24);
                } else {
                    spawnRingCapped(rx.x, rx.z, 0.85, 4.8, 0.24, this._matRingShield, true);
                    spawnSparksCapped(rx.x, 1.35, rx.z, 0, 0, 10, this._matSparkCyan);
                    this._spawnStarburst(rx.x, 2.45, rx.z, tLoc(locZ, '超导破盾!', 'SUPERCONDUCT!'), true, true, '#22D3EE', true);
                    this._sfx.playClank(this._panFromWorldX(rx.x));
                }
            }
            if (ev.playerHurt) {
                this._sfx.duckOnHurt();
                this._bgm.triggerHurtMuffle(520, 0.28);
                this._hurtFlash = 1.0;
                if (ev.playerHurtAngle !== null) {
                    this._dmgArcs.push(ev.playerHurtAngle, 1.0);
                    this._kickCameraRecoil(-Math.sin(ev.playerHurtAngle), -Math.cos(ev.playerHurtAngle), ev.gutsTriggered ? 0.62 : 0.44);
                }
                this._addTrauma(ev.gutsTriggered ? 0.72 : TRAUMA_HURT);
                if (ev.gutsTriggered) {
                    this._fovPunch = -1.5;
                    this._showBanner('LAST STAND · 1 HP', '#FFB800');
                }
            }
            let frameKills = 0;
            let frameCrits = 0;
            let frameOverkills = 0;
            let playedClankThisTick = false;
            let playedHeadshotThisTick = false;
            let hitVoiceIdx1 = -1;
            let hitVoicePrio1 = 0;
            let hitVoiceIdx2 = -1;
            let hitVoicePrio2 = 0;
            this._hitAggMap.clear();
            let hitAggUsed = 0;
            const curWid = this._model.weaponId;
            const isHeavyWep = curWid === 'sawed_shotgun' || curWid === 'soul_revolver' || curWid === 'plasma_gl';
            const weaponSparkMat =
                curWid === 'cryo_beam' || curWid === 'arc_taser'
                    ? this._matSparkBlue
                    : curWid === 'plasma_gl' || curWid === 'void_chakram'
                      ? this._matSparkPlasma
                      : this._matSparkCyan;
            for (let i = 0; i < ev.hits.length; i++) {
                const h = ev.hits[i];
                if (!h.blocked && h.kill) {
                    frameKills++;
                    if (h.overkill) frameOverkills++;
                }
                if (!h.blocked && h.crit) frameCrits++;
                this._comboPop = 1.0;
                if (h.combo >= 15) this._advanceSeasonBounty('style_or_combo', 1);
                // Combo milestone visual & audio celebration at 10x, 20x, 30x...
                const milestone = Math.floor(h.combo / 10) * 10;
                if (milestone >= 10 && milestone > this._lastComboMilestone) {
                    this._lastComboMilestone = milestone;
                    this._sfx.playMilestone(milestone);
                }
                if (h.blocked) {
                    if (!playedClankThisTick) {
                        playedClankThisTick = true;
                        this._sfx.playClank(this._panFromWorldX(h.x));
                    }
                    this._shieldMarkerTimer = 0.14;
                    this._spawnHitFlash(h.x, 1.25, h.z, 1.25, this._matHitStarBlue);
                    spawnSparksCapped(h.x, 1.25, h.z, -h.knockX, -h.knockZ, 5, this._matSparkBlue);
                } else {
                    // Prioritize at most 2 playHit() voices per tick (kill > crit > normal) to eliminate AoE clipping!
                    const prio = h.kill ? (h.overkill ? 4 : 3) : h.crit ? 2 : 1;
                    if (prio > hitVoicePrio1) {
                        hitVoiceIdx2 = hitVoiceIdx1;
                        hitVoicePrio2 = hitVoicePrio1;
                        hitVoiceIdx1 = i;
                        hitVoicePrio1 = prio;
                    } else if (prio > hitVoicePrio2) {
                        hitVoiceIdx2 = i;
                        hitVoicePrio2 = prio;
                    }
                    this._hitMarkerTimer = 0.11;
                    if (h.headshot) {
                        this._headshotMarkerTimer = 0.22;
                        if (!playedHeadshotThisTick) {
                            playedHeadshotThisTick = true;
                            this._sfx.playHeadshotDink(this._panFromWorldX(h.x));
                        }
                    }
                    this._spawnHitFlash(
                        h.x - h.knockX * 0.35,
                        1.28,
                        h.z - h.knockZ * 0.35,
                        h.overkill ? 2.0 : h.kill ? 1.75 : h.crit ? 1.55 : 1.05,
                        curWid === 'cryo_beam'
                            ? this._matHitStarBlue
                            : h.crit || h.kill
                              ? this._matHitStarGold
                              : this._matHitStarWhite
                    );
                    // Archetype-specific ground aftermath splats (crimson blood / toxic ichor / void ectoplasm / cryo frost)!
                    this._spawnSplat(
                        h.x,
                        h.z,
                        h.knockX,
                        h.knockZ,
                        h.overkill ? 1.65 : h.kill ? 1.45 : 0.82,
                        this._splatKindForHit(h.zombieKind, curWid)
                    );
                    if (curWid === 'cryo_beam') {
                        spawnRingCapped(h.x, h.z, 0.35, 1.15, 0.16, this._matRingShield);
                    }
                    spawnSparksCapped(
                        h.x,
                        1.2,
                        h.z,
                        h.knockX,
                        h.knockZ,
                        h.overkill ? 10 : h.kill ? 8 : h.crit ? 6 : 3,
                        h.kill && curWid !== 'cryo_beam' && curWid !== 'plasma_gl' ? this._matSparkEmber : weaponSparkMat
                    );
                    // Zero-GC same-tick multi-pellet hit aggregation per zombieId -> ONE crisp knockback-directed popup!
                    let agg = this._hitAggMap.get(h.zombieId);
                    if (!agg) {
                        if (hitAggUsed < this._hitAggPool.length) {
                            agg = this._hitAggPool[hitAggUsed++];
                        } else {
                            agg = {
                                dmg: 0,
                                x: h.x,
                                z: h.z,
                                knockX: h.knockX,
                                knockZ: h.knockZ,
                                crit: false,
                                kill: false,
                                overkill: false,
                                headshot: false,
                                zombieKind: h.zombieKind,
                            };
                        }
                        agg.dmg = h.dmg;
                        agg.x = h.x;
                        agg.z = h.z;
                        agg.knockX = h.knockX;
                        agg.knockZ = h.knockZ;
                        agg.crit = h.crit;
                        agg.kill = h.kill;
                        agg.overkill = Boolean(h.overkill);
                        agg.headshot = Boolean(h.headshot);
                        agg.zombieKind = h.zombieKind;
                        this._hitAggMap.set(h.zombieId, agg);
                    } else {
                        agg.dmg += h.dmg;
                        agg.x = h.x;
                        agg.z = h.z;
                        agg.knockX += h.knockX;
                        agg.knockZ += h.knockZ;
                        if (h.crit) agg.crit = true;
                        if (h.kill) agg.kill = true;
                        if (h.overkill) agg.overkill = true;
                        if (h.headshot) agg.headshot = true;
                    }
                    if (h.kill) {
                        if (h.zombieId > 0 && h.zombieId !== 999999) this._recordCodexKill(h.zombieKind);
                        this._killMarkerTimer = 0.19;
                        // Rich ZERO-pollution kill payoff: directional bowling ragdoll launch + homing soul wisp!
                        this._launchDyingZombie(
                            h.zombieId,
                            h.zombieKind,
                            h.x,
                            h.z,
                            h.knockX,
                            h.knockZ,
                            h.crit,
                            h.knockbackPower ?? (h.crit ? 10.5 : 7.6),
                            Boolean(h.overkill)
                        );
                        this._spawnWisp(h.x, h.z);
                        if (h.crit || h.zombieKind === 'brute' || h.zombieKind === 'shield') {
                            this._spawnWisp(h.x, h.z);
                        }
                    } else if (h.crit) {
                        this._killMarkerTimer = Math.max(this._killMarkerTimer, 0.13);
                    }
                }
            }
            for (const agg of this._hitAggMap.values()) {
                this._spawnStarburst(
                    agg.x,
                    1.65,
                    agg.z,
                    agg.headshot ? `★${agg.dmg}` : `${agg.dmg}`,
                    agg.crit || agg.headshot,
                    false,
                    agg.headshot ? '#FACC15' : agg.crit ? '#FDE047' : agg.kill ? '#FB923C' : '#FFFFFF',
                    agg.kill,
                    agg.knockX,
                    agg.knockZ
                );
            }
            if (hitVoiceIdx1 >= 0) {
                const h1 = ev.hits[hitVoiceIdx1];
                this._sfx.playHit(
                    h1.combo,
                    h1.kill,
                    h1.crit,
                    Boolean(h1.overkill || isHeavyWep || frameKills >= 3),
                    this._panFromWorldX(h1.x)
                );
            }
            if (hitVoiceIdx2 >= 0) {
                const h2 = ev.hits[hitVoiceIdx2];
                this._sfx.playHit(h2.combo, h2.kill, h2.crit, Boolean(h2.overkill || isHeavyWep), this._panFromWorldX(h2.x));
            }
            if (ev.streakEscalated) {
                const st = ev.streakEscalated;
                this._sfx.playStreakChord(st.tier);
                this._addTrauma(Math.min(0.32, 0.14 + st.tier * 0.03));
                this._fovPunch = Math.max(this._fovPunch, 1.4 + st.tier * 0.25);
                this._streakStampTier = st.tier;
                this._streakStampTimer = 0.85;
                this._streakStampColor = st.tier >= 5 ? '#38BDF8' : st.tier >= 3 ? NOIR_CRIMSON : NOIR_AMBER;
                this._streakStampText = `${st.count}× ${st.label}!`;
            }
            if (frameKills > 0) {
                this._advanceSeasonBounty('kills', frameKills);
                if (frameKills >= 3 || frameOverkills > 0) {
                    this._addTrauma(frameKills >= 3 ? TRAUMA_MULTIKILL : 0.2);
                }
                if (frameKills >= 3 && !ev.streakEscalated) {
                    this._fovPunch = Math.min(this._fovPunch, -0.85);
                }
            }
            if (frameCrits > 0) {
                this._advanceSeasonBounty('aerial_or_crit', frameCrits);
            }
            if (this._model.combo === 0) this._lastComboMilestone = 0;
            const comboNow = this._model.combo;
            if (comboNow < 5) {
                this._lastStreakBannerTier = 0;
            } else {
                const nextStreakTier = comboNow >= 25 ? 25 : comboNow >= 15 ? 15 : comboNow >= 10 ? 10 : 5;
                if (nextStreakTier > this._lastStreakBannerTier) {
                    this._lastStreakBannerTier = nextStreakTier;
                    const hasPriorityBanner = Boolean(
                        ev.bossSpawned ||
                            ev.bossPhase2 ||
                            ev.bossDefeated ||
                            ev.bossStunned ||
                            ev.extractionOpened ||
                            ev.gutsTriggered ||
                            ev.convoyArrived
                    );
                    if (!hasPriorityBanner) {
                        if (nextStreakTier === 25) {
                            this._showBanner('25× GODLIKE!!', '#E879F9');
                            this._sfx.playMilestone(25);
                        } else if (nextStreakTier === 15) {
                            this._showBanner('15× UNSTOPPABLE!!', '#22D3EE');
                            this._sfx.playMilestone(15);
                        } else if (nextStreakTier === 10) {
                            this._showBanner('10× ⚡ OVERDRIVE!!', '#FACC15');
                        } else {
                            this._showBanner('5× RAMPAGE!', NOIR_AMBER);
                        }
                    }
                }
            }

            if (ev.districtCleared) {
                this._bankCurrentPayout();
                this._uiSfx.playStarPop(3);
                this._setPhase('district_clear');
            } else if (ev.lost) {
                this._bankCurrentPayout();
                this._uiSfx.playStarPop(0);
                this._setPhase('result');
            } else if (ev.draftReady && this._model.pendingDraft) {
                this._uiSfx.playStarPop(1);
                this._setPhase('boon');
            }
        }

        this._sync3D(dt);
    }

    private _sync3D(dt: number): void {
        const m = this._model;
        const fwdX = Math.sin(m.yaw);
        const fwdZ = Math.cos(m.yaw);
        // Laya right-handed coords: local +X maps to world (+fwdZ, 0, -fwdX)
        const rightX = fwdZ;
        const rightZ = -fwdX;

        // Physical weight: elastic recoil kickback, dual-arm muzzle recoil bounce & smooth lateral strafe banking!
        this._heroKickBack *= dt > 0 ? Math.exp(-26 * dt) : 0;
        this._heroPitchKick *= dt > 0 ? Math.exp(-28 * dt) : 0;
        this._heroYawTwist *= dt > 0 ? Math.exp(-30 * dt) : 0;
        const latSpd = m.vx * rightX + m.vz * rightZ;
        const targetBank = Math.max(-6, Math.min(6, -latSpd * 0.55));
        this._heroBankRoll += (targetBank - this._heroBankRoll) * (dt > 0 ? Math.min(1, dt * 14) : 1);

        this._tmpV1.setValue(m.px - fwdX * this._heroKickBack, 0, m.pz - fwdZ * this._heroKickBack);
        this._heroVis.root.transform.localPosition = this._tmpV1;
        this._tmpV1.setValue(-this._heroPitchKick, (m.yaw * 180) / Math.PI + this._heroYawTwist, this._heroBankRoll);
        this._heroVis.root.transform.localRotationEuler = this._tmpV1;

        // Pulsing electric gold-cyan ground overdrive halo beneath the hero during Neon Overdrive!
        const overdriveOn = this._phase === 'play' && m.overdriveTimer > 0;
        if (this._heroOverdriveHalo) {
            this._heroOverdriveHalo.active = overdriveOn;
            if (overdriveOn) {
                const odPulse = 0.5 + 0.5 * Math.sin(this._time * 14);
                const odSc = 2.18 + odPulse * 0.34;
                this._tmpV1.setValue(odSc, 1, odSc);
                this._heroOverdriveHalo.transform.localScale = this._tmpV1;
                this._tmpV1.setValue(0, (this._time * 165) % 360, 0);
                this._heroOverdriveHalo.transform.localRotationEuler = this._tmpV1;
                const hc = this._matOverdriveHalo.albedoColor;
                hc.r = 0.13 + (1.0 - 0.13) * odPulse;
                hc.g = 0.83 + (0.8 - 0.83) * odPulse;
                hc.b = 0.93 + (0.08 - 0.93) * odPulse;
                hc.a = 0.72 + odPulse * 0.24;
                this._matOverdriveHalo.albedoColor = hc;
            }
        }

        // Active skin coat/GLB tint + Real Hurt Strobe (ONLY on hurtInvulnTimer!) vs Smooth Cyan Phase-Cloak (on dashIframeTimer!)
        this._applyHeroSkinTint();
        const activeSkin = ZR_SKINS.find((s) => s.id === this._profile.equippedSkin) ?? ZR_SKINS[0];

        const hurtInvulnOn = this._phase === 'play' && m.hurtInvulnTimer > 0;
        const dashCloakOn = this._phase === 'play' && !hurtInvulnOn && m.dashIframeTimer > 0;
        if (this._heroVis.glb) {
            this._heroVis.glb.root.active = true;
            this._heroVis.fallbackRoot.active = false;
        } else {
            this._heroVis.fallbackRoot.active = true;
        }
        const nextHurtState: 0 | 1 | 2 | 3 = hurtInvulnOn
            ? ((Math.floor(this._time * 22) % 3) === 0 ? 1 : (Math.floor(this._time * 22) % 3) === 1 ? 2 : 0)
            : dashCloakOn
              ? 3
              : 0;
        if (dashCloakOn) {
            // Smoothly fade sleek cyan/accent phase-cloak over the trailing 0.13s of dash i-frames (zero per-frame Color alloc)!
            const cloakFade = Math.max(0, Math.min(1, m.dashIframeTimer / 0.13));
            const cloakCol = this._cachedHexColor(activeSkin.id === 'cobalt_ops' ? '#38BDF8' : activeSkin.laserHex);
            const baseCol = this._cachedHexColor(activeSkin.coatHex);
            const pc = this._matPhaseCloak.albedoColor;
            pc.r = baseCol.r + (cloakCol.r - baseCol.r) * cloakFade;
            pc.g = baseCol.g + (cloakCol.g - baseCol.g) * cloakFade;
            pc.b = baseCol.b + (cloakCol.b - baseCol.b) * cloakFade;
            pc.a = 0.62 + (1 - cloakFade) * 0.34;
            this._matPhaseCloak.albedoColor = pc;
            if (!this._heroVis.glb) {
                const mc = this._heroVis.matCoat.albedoColor;
                mc.r = pc.r;
                mc.g = pc.g;
                mc.b = pc.b;
                mc.a = 1;
                this._heroVis.matCoat.albedoColor = mc;
                const hoodBase = this._cachedHexColor(activeSkin.id === 'cobalt_ops' ? '#1D4ED8' : activeSkin.laserHex);
                const mh = this._heroVis.matHood.albedoColor;
                mh.r = hoodBase.r + (cloakCol.r - hoodBase.r) * cloakFade;
                mh.g = hoodBase.g + (cloakCol.g - hoodBase.g) * cloakFade;
                mh.b = hoodBase.b + (cloakCol.b - hoodBase.b) * cloakFade;
                mh.a = 1;
                this._heroVis.matHood.albedoColor = mh;
            }
        }
        if (nextHurtState !== this._heroVis.hurtFlashState) {
            this._heroVis.hurtFlashState = nextHurtState;
            const accentFlashMat = m.hp <= 1 ? this._matHitYellow : this._matHitCrimson;
            const accentFlashHex = m.hp <= 1 ? '#FFB800' : '#FF1E56';
            if (this._heroVis.glb) {
                Scene3DHelper.setGlbOverrideMat(
                    this._heroVis.glb,
                    nextHurtState === 1
                        ? this._matHitWhite
                        : nextHurtState === 2
                          ? accentFlashMat
                          : nextHurtState === 3
                            ? this._matPhaseCloak
                            : null
                );
            } else if (nextHurtState !== 3) {
                const coatSrc = this._cachedHexColor(
                    nextHurtState === 1 ? '#FFFFFF' : nextHurtState === 2 ? accentFlashHex : activeSkin.coatHex
                );
                const mc = this._heroVis.matCoat.albedoColor;
                mc.r = coatSrc.r;
                mc.g = coatSrc.g;
                mc.b = coatSrc.b;
                mc.a = 1;
                this._heroVis.matCoat.albedoColor = mc;
                const hoodSrc = this._cachedHexColor(
                    nextHurtState === 1
                        ? '#FFFFFF'
                        : nextHurtState === 2
                          ? accentFlashHex
                          : activeSkin.id === 'cobalt_ops'
                            ? '#1D4ED8'
                            : activeSkin.laserHex
                );
                const mh = this._heroVis.matHood.albedoColor;
                mh.r = hoodSrc.r;
                mh.g = hoodSrc.g;
                mh.b = hoodSrc.b;
                mh.a = 1;
                this._heroVis.matHood.albedoColor = mh;
            }
        }

        const spd = Math.hypot(m.vx, m.vz);
        const isMoving = spd > 0.35;
        const isShooting = this._shootAnimHold > 0 || (this._phase === 'play' && this._mouseDown);
        const adrenalineAnimMult = m.adrenalineTimer > 0 ? 1.08 + m.adrenalineTier * 0.03 : 1.0;
        if (this._heroVis.glb) {
            if (this._phase !== 'play') {
                Scene3DHelper.playGlbAnim(this._heroVis.glb, 'idle', 1.0, false, 0.16);
            } else if (m.dashTimer > 0) {
                Scene3DHelper.playGlbAnim(this._heroVis.glb, 'dash', 1.35, false, 0.06);
            } else if (isShooting && isMoving) {
                const runSpd = Math.max(0.95, Math.min(1.72, (spd / 6.2) * adrenalineAnimMult));
                const moveDot = (m.vx * fwdX + m.vz * fwdZ) / Math.max(0.01, spd);
                const clip = moveDot < -0.25 ? 'back_run_shoot' : 'run_shoot';
                Scene3DHelper.playGlbAnim(this._heroVis.glb, clip, runSpd, false, 0.12);
            } else if (isShooting) {
                Scene3DHelper.playGlbAnim(this._heroVis.glb, 'shoot', 1.65, false, 0.1);
            } else if (isMoving) {
                const runSpd = Math.max(0.95, Math.min(1.72, (spd / 6.2) * adrenalineAnimMult));
                Scene3DHelper.playGlbAnim(this._heroVis.glb, 'run', runSpd, false, 0.14);
            } else {
                Scene3DHelper.playGlbAnim(this._heroVis.glb, 'idle', 1.0, false, 0.18);
            }
        } else {
            const stride = spd > 0.5 ? Math.sin(this._time * 14 * adrenalineAnimMult) * 32 : 0;
            this._tmpV1.setValue(stride, 0, 0);
            this._heroVis.legL.transform.localRotationEuler = this._tmpV1;
            this._tmpV1.setValue(-stride, 0, 0);
            this._heroVis.legR.transform.localRotationEuler = this._tmpV1;
        }

        const flashOn = this._muzzleFlashTimer > 0;
        const flashP = flashOn ? this._muzzleFlashTimer / Math.max(0.001, this._muzzleFlashMax) : 0;
        const flashDrawActive = this._flashDrawMuzzleTimer > 0;
        const wepFlashMult =
            (m.weaponId === 'plasma_gl'
                ? 1.55
                : m.weaponId === 'sawed_shotgun'
                  ? 1.48
                  : m.weaponId === 'soul_revolver'
                    ? 1.32
                    : m.weaponId === 'arc_taser'
                      ? 1.18
                      : 1.0) * (flashDrawActive ? 1.3 : 1.0);
        const flashScale = (0.36 + flashP * 0.42) * Math.min(1.22, wepFlashMult);
        const dualActive = flashOn && (this._heroDualFlash || flashDrawActive);
        this._heroVis.flashL.active = dualActive || (flashOn && m.muzzleSide === -1);
        this._heroVis.flashR.active = dualActive || (flashOn && m.muzzleSide === 1);
        if (flashOn) {
            if (this._heroVis.flashL.active) {
                this._tmpV1.setValue(flashScale, flashScale, flashScale * (1.0 + flashP * 0.4));
                this._heroVis.flashL.transform.localScale = this._tmpV1;
                this._tmpV1.setValue(0, 0, this._muzzleFlashSpin);
                this._heroVis.flashL.transform.localRotationEuler = this._tmpV1;
            }
            if (this._heroVis.flashR.active) {
                this._tmpV1.setValue(flashScale, flashScale, flashScale * (1.0 + flashP * 0.4));
                this._heroVis.flashR.transform.localScale = this._tmpV1;
                this._tmpV1.setValue(0, 0, this._muzzleFlashSpin + 45);
                this._heroVis.flashR.transform.localRotationEuler = this._tmpV1;
            }
        }
        const branchFlashOn = this._branchFlashTimer > 0;
        const muzzleHex = flashDrawActive || (overdriveOn && flashOn)
            ? Math.floor(this._time * 36) % 2 === 0
                ? '#38BDF8'
                : '#FDE047'
            : branchFlashOn && !flashOn
              ? this._branchFlashColor
              : ZR_WEAPONS[m.weaponId].accentColor;
        if (muzzleHex !== this._lastMuzzleLightHex) {
            this._lastMuzzleLightHex = muzzleHex;
            this._heroVis.muzzleLight.color = this._cachedHexColor(muzzleHex);
        }
        // Idle hero muzzleLight drops strictly to 0; spikes to 7.5 on shot so wet street stays moody cyber-noir!
        this._heroVis.muzzleLight.intensity = flashOn
            ? 7.5 * wepFlashMult * (0.45 + 0.55 * flashP)
            : branchFlashOn
              ? 4.2 * (this._branchFlashTimer / 0.22)
              : flashDrawActive
                ? 2.2 * (this._flashDrawMuzzleTimer / 0.14)
                : 0;
        const muzzleLightOwner = this._heroVis.muzzleLight.owner as Laya.Sprite3D | null;
        if (muzzleLightOwner) {
            this._tmpV1.setValue(flashOn ? 0.34 * m.muzzleSide : 0, 1.56, 0.98);
            muzzleLightOwner.transform.localPosition = this._tmpV1;
        }

        // Cyber-Noir Streetlamps: subtle electrical flicker on 2 lamps, EMP pylon shock flicker & Blood-Moon crimson tinting in Overtime!
        const overtimeCrimson = m.overtimeActive;
        const empActive = this._empLightFlickerTimer > 0;
        for (let li = 0; li < this._streetLamps.length; li++) {
            const lp = this._streetLamps[li];
            let mult = 1.0;
            let empTint = false;
            if (lp.flickers) {
                const buzz = Math.sin(this._time * 23 + lp.phase) * Math.sin(this._time * 61 + lp.phase * 2.1);
                if (buzz < -0.78) mult = 0.34;
                else if (buzz < -0.52) mult = 0.74;
            }
            if (empActive) {
                const dEmp = Math.hypot(lp.x - this._empLightFlickerX, lp.z - this._empLightFlickerZ);
                if (dEmp < 22) {
                    const stutter = Math.sin(this._time * 54 + li * 3.1);
                    mult *= stutter > 0.15 ? 1.25 : 0.16;
                    empTint = stutter > 0.15;
                }
            }
            const r = empTint ? 0.22 : overtimeCrimson ? 1.0 : lp.baseR;
            const g = empTint ? 0.85 : overtimeCrimson ? 0.24 : lp.baseG;
            const b = empTint ? 0.98 : overtimeCrimson ? 0.36 : lp.baseB;
            if (lp.light) {
                const lc = lp.light.color;
                lc.r = r;
                lc.g = g;
                lc.b = b;
                lp.light.color = lc;
                lp.light.intensity = lp.baseIntensity * mult;
            }
            const bc = lp.bulbMat.albedoColor;
            bc.r = r * (0.45 + 0.55 * mult);
            bc.g = g * (0.45 + 0.55 * mult);
            bc.b = b * (0.45 + 0.55 * mult);
            lp.bulbMat.albedoColor = bc;
            const pc = lp.poolMat.albedoColor;
            pc.r = r;
            pc.g = g;
            pc.b = b;
            pc.a = (overtimeCrimson ? 0.42 : 0.36) * mult;
            lp.poolMat.albedoColor = pc;
        }
        if (this._heroCryoMount) {
            this._heroCryoMount.active = m.weaponId === 'cryo_beam';
        }
        if (this._heroChakramMount) {
            this._heroChakramMount.active = m.weaponId === 'void_chakram';
            if (this._heroChakramMount.active) {
                for (let ci = 0; ci < this._heroChakramMount.numChildren; ci++) {
                    const disc = this._heroChakramMount.getChildAt(ci) as Laya.Sprite3D;
                    if (disc) {
                        this._tmpV1.setValue(0, this._time * (ci === 0 ? 520 : -520), 0);
                        disc.transform.localRotationEuler = this._tmpV1;
                    }
                }
            }
        }

        // 3D Tactical Laser Sight at y=1.32: locks red onto Zombies/Bosses/Hives/Barrels & clips with amber warning dot against rotated parked cars!
        const showAimLaser = this._phase === 'play' && (this._pointerSeen || this._gamepad.connected || this._aimJoyActive);
        if (showAimLaser) {
            const cursorDist = Math.hypot(this._aimWorldX - m.px, this._aimWorldZ - m.pz);
            let laserLen = Math.max(1.2, Math.min(13.5, cursorDist));
            let lockKind: 'none' | 'enemy' | 'car' = 'none';
            for (let i = 0; i < m.zombies.length; i++) {
                const z = m.zombies[i];
                if (!z.alive) continue;
                const dx = z.x - m.px;
                const dz = z.z - m.pz;
                const proj = dx * fwdX + dz * fwdZ;
                if (proj > 0.7 && proj < laserLen) {
                    const perp = Math.abs(dx * fwdZ - dz * fwdX);
                    if (perp <= z.radius + 0.42) {
                        laserLen = proj;
                        lockKind = 'enemy';
                    }
                }
            }
            if (m.boss && m.boss.alive) {
                const dx = m.boss.x - m.px;
                const dz = m.boss.z - m.pz;
                const proj = dx * fwdX + dz * fwdZ;
                if (proj > 0.7 && proj < laserLen) {
                    const perp = Math.abs(dx * fwdZ - dz * fwdX);
                    if (perp <= 1.65) {
                        laserLen = proj;
                        lockKind = 'enemy';
                    }
                }
            }
            for (let hi = 0; hi < m.hives.length; hi++) {
                const hv = m.hives[hi];
                if (!hv.alive) continue;
                const dx = hv.x - m.px;
                const dz = hv.z - m.pz;
                const proj = dx * fwdX + dz * fwdZ;
                if (proj > 0.7 && proj < laserLen) {
                    const perp = Math.abs(dx * fwdZ - dz * fwdX);
                    if (perp <= 1.45) {
                        laserLen = proj;
                        lockKind = 'enemy';
                    }
                }
            }
            for (let bi = 0; bi < m.barrels.length; bi++) {
                const br = m.barrels[bi];
                if (!br.alive) continue;
                const dx = br.x - m.px;
                const dz = br.z - m.pz;
                const proj = dx * fwdX + dz * fwdZ;
                if (proj > 0.7 && proj < laserLen) {
                    const perp = Math.abs(dx * fwdZ - dz * fwdX);
                    if (perp <= 0.95) {
                        laserLen = proj;
                        lockKind = 'enemy';
                    }
                }
            }
            // Clip against rotated parked cars (renders amber collateral-risk warning dot when aiming at a vehicle!)
            const rayStartX = m.px + fwdX * 0.7;
            const rayStartZ = m.pz + fwdZ * 0.7;
            const rayEndX = m.px + fwdX * laserLen;
            const rayEndZ = m.pz + fwdZ * laserLen;
            for (let pi = 0; pi < m.streetProps.length; pi++) {
                const pr = m.streetProps[pi];
                if (pr.kind !== 'car') continue;
                const hitT = ZombieRescueModel.segmentIntersectsProp(rayStartX, rayStartZ, rayEndX, rayEndZ, pr);
                if (hitT >= 0) {
                    const carDist = 0.7 + (laserLen - 0.7) * hitT;
                    if (carDist < laserLen) {
                        laserLen = carDist;
                        lockKind = 'car';
                    }
                }
            }
            const startOff = 0.88;
            const beamLen = Math.max(0.3, laserLen - startOff);
            const midD = startOff + beamLen * 0.5;
            this._heroVis.aimLaser.active = true;
            this._heroVis.aimDot.active = lockKind !== 'none';
            this._tmpV1.setValue(m.px + fwdX * midD, 1.32, m.pz + fwdZ * midD);
            this._heroVis.aimLaser.transform.localPosition = this._tmpV1;
            this._tmpV1.setValue(0, (m.yaw * 180) / Math.PI, 0);
            this._heroVis.aimLaser.transform.localRotationEuler = this._tmpV1;
            const thick = m.adsBlend > 0.25 ? 0.048 : lockKind === 'enemy' ? 0.06 : lockKind === 'car' ? 0.052 : 0.036;
            this._tmpV1.setValue(thick, thick, beamLen);
            this._heroVis.aimLaser.transform.localScale = this._tmpV1;
            if (lockKind !== 'none' || m.adsBlend > 0.25) {
                this._heroVis.aimDot.active = true;
                this._tmpV1.setValue(m.px + fwdX * laserLen, 1.32, m.pz + fwdZ * laserLen);
                this._heroVis.aimDot.transform.localPosition = this._tmpV1;
                const dotScale = lockKind === 'car' ? 0.34 + Math.sin(this._time * 18) * 0.06 : m.adsBlend > 0.25 ? 0.28 : 0.24;
                this._tmpV1.setValue(dotScale, dotScale, dotScale);
                this._heroVis.aimDot.transform.localScale = this._tmpV1;
            }
            this._aimLockKind = lockKind;
            const laserHex =
                lockKind === 'car'
                    ? '#F59E0B'
                    : m.perfectReloadShotsLeft > 0
                      ? '#FACC15'
                      : lockKind === 'enemy'
                        ? '#FB7185'
                        : m.adsBlend > 0.35
                          ? '#22D3EE'
                          : overdriveOn
                        ? Math.floor(this._time * 12) % 2 === 0
                            ? '#FACC15'
                            : '#22D3EE'
                        : activeSkin.id !== 'cobalt_ops'
                          ? activeSkin.laserHex
                          : ZR_WEAPONS[m.weaponId].accentColor;
            if (laserHex !== this._lastLaserHex) {
                this._lastLaserHex = laserHex;
                this._heroVis.laserMat.albedoColor = this._cachedHexColor(laserHex);
            }
        } else {
            this._aimLockKind = 'none';
            this._heroVis.aimLaser.active = false;
            this._heroVis.aimDot.active = false;
        }

        // Trauma² Camera + Feedback-Free Screen-Space Critically-Damped Spring Look-Ahead + Boss Arena Midpoint Framing + Soft-Knee Edge Easing!
        let desiredLeadX = 0;
        let desiredLeadZ = 0;
        if (this._phase === 'play') {
            let aimScreenX = 0;
            let aimScreenY = 0;
            if (this._gamepad.connected && Math.hypot(this._gpAimX, this._gpAimY) > 0.2) {
                aimScreenX = this._gpAimX;
                aimScreenY = this._gpAimY;
            } else if (this._aimJoyActive) {
                aimScreenX = this._aimJoyX;
                aimScreenY = this._aimJoyY;
            } else if (this._pointerSeen && !this._touchMode) {
                const pt = this._vp.getPointerVirtual();
                aimScreenX = Math.max(-1, Math.min(1, (pt.x / W - 0.5) * 2));
                aimScreenY = Math.max(-1, Math.min(1, (pt.y / H - 0.5) * 2));
            }
            const aimMag = Math.hypot(aimScreenX, aimScreenY);
            if (aimMag > 0.08) {
                const eff = Math.min(1, (aimMag - 0.08) / 0.92);
                const wx = aimScreenX * CAM_COS + aimScreenY * CAM_SIN;
                const wz = -aimScreenX * CAM_SIN + aimScreenY * CAM_COS;
                const wLen = Math.max(0.001, Math.hypot(wx, wz));
                const leadMag = eff * (2.05 + m.adsBlend * 1.7);
                desiredLeadX = (wx / wLen) * leadMag;
                desiredLeadZ = (wz / wLen) * leadMag;
            }
            // Subtle movement velocity lead so running down-street opens forward sightline cleanly!
            desiredLeadX += Math.max(-1.05, Math.min(1.05, m.vx * 0.14));
            desiredLeadZ += Math.max(-1.05, Math.min(1.05, m.vz * 0.14));
            const combMag = Math.hypot(desiredLeadX, desiredLeadZ);
            const maxCombLead = 2.45 + m.adsBlend * 1.65;
            if (combMag > maxCombLead) {
                const s = maxCombLead / combMag;
                desiredLeadX *= s;
                desiredLeadZ *= s;
            }
        }
        // Boss arena midpoint framing: gently pull 18% toward active Boss (clamped <= 2.4m)!
        let targetBossBiasX = 0;
        let targetBossBiasZ = 0;
        if (this._phase === 'play' && m.boss && m.boss.alive && !m.rangeMode) {
            targetBossBiasX = (m.boss.x - m.px) * 0.18;
            targetBossBiasZ = (m.boss.z - m.pz) * 0.18;
            const bm = Math.hypot(targetBossBiasX, targetBossBiasZ);
            if (bm > 2.4) {
                const s = 2.4 / bm;
                targetBossBiasX *= s;
                targetBossBiasZ *= s;
            }
        }
        const softEdge = (v: number, lim: number, knee: number): number => {
            const av = Math.abs(v);
            const start = lim - knee;
            if (av <= start) return v;
            const over = av - start;
            const eased = start + knee * (over / (over + knee));
            return Math.sign(v) * Math.min(lim, eased);
        };
        const limX = ZR_WORLD_HALF_X - 3.5;
        const limZ = 8.6;
        if (dt <= 0) {
            this._camLeadX = desiredLeadX;
            this._camLeadZ = desiredLeadZ;
            this._camLeadVelX = 0;
            this._camLeadVelZ = 0;
            this._camBossBiasX = targetBossBiasX;
            this._camBossBiasZ = targetBossBiasZ;
            this._camX = softEdge(m.px + this._camLeadX + this._camBossBiasX, limX, 3.2);
            this._camZ = softEdge(m.pz + this._camLeadZ + this._camBossBiasZ, limZ, 2.6);
        } else {
            // Critically-damped spring on pointer/velocity look-ahead (zero overshoot, zero raycast jitter!)
            const omega = 8.5;
            const ax = (desiredLeadX - this._camLeadX) * (omega * omega) - 2 * omega * this._camLeadVelX;
            const az = (desiredLeadZ - this._camLeadZ) * (omega * omega) - 2 * omega * this._camLeadVelZ;
            this._camLeadVelX += ax * dt;
            this._camLeadVelZ += az * dt;
            this._camLeadX += this._camLeadVelX * dt;
            this._camLeadZ += this._camLeadVelZ * dt;

            const bossK = 1 - Math.exp(-4.5 * dt);
            this._camBossBiasX += (targetBossBiasX - this._camBossBiasX) * bossK;
            this._camBossBiasZ += (targetBossBiasZ - this._camBossBiasZ) * bossK;

            const targetCamX = softEdge(m.px + this._camLeadX + this._camBossBiasX, limX, 3.2);
            const targetCamZ = softEdge(m.pz + this._camLeadZ + this._camBossBiasZ, limZ, 2.6);
            const followK = 1 - Math.exp(-13.5 * dt);
            this._camX += (targetCamX - this._camX) * followK;
            this._camZ += (targetCamZ - this._camZ) * followK;
        }
        const traumaSq = this._trauma * this._trauma;
        const shAmp = traumaSq * TRAUMA_WORLD_AMP * this._settings.shakeScale;
        const tCam = this._time;
        const nX = Math.sin(tCam * 47.3) * 0.62 + Math.cos(tCam * 79.1 + 1.1) * 0.38;
        const nY = Math.sin(tCam * 53.7 + 2.3) * 0.55 + Math.cos(tCam * 91.3) * 0.45;
        const nZ = Math.cos(tCam * 41.9 + 0.7) * 0.6 + Math.sin(tCam * 83.7 + 1.9) * 0.4;
        const sx = nX * shAmp + this._camRecoilX;
        const sy = nY * shAmp * 0.42;
        const sz = nZ * shAmp + this._camRecoilZ;
        this._lastCamShakeX = sx;
        this._lastCamShakeY = sy;
        this._lastCamShakeZ = sz;
        if (dt <= 0) {
            this._prevPx = m.px;
            this._prevPz = m.pz;
            this._prevCamX = this._camX;
            this._prevCamZ = this._camZ;
        }
        this._tmpV1.setValue(this._camX + CAM_OFFSET_X + sx, CAM_OFFSET_Y + sy, this._camZ + CAM_OFFSET_Z + sz);
        this._camera.transform.position = this._tmpV1;
        this._tmpV2.setValue(this._camX + this._camRecoilX * 0.45 + nX * shAmp * 0.25, 0.85, this._camZ + this._camRecoilZ * 0.45 + nZ * shAmp * 0.25);
        this._camera.transform.lookAt(this._tmpV2, this._tmpV3, false, true);
        const adrenalineFov = m.adrenalineTimer > 0 ? Math.min(1, m.adrenalineTimer) * (0.55 + m.adrenalineTier * 0.25) : 0;
        let dramaticFov = 0;
        if (this._dramaticZoomTimer > 0) {
            const zp = 1 - this._dramaticZoomTimer / Math.max(0.01, this._dramaticZoomDur);
            const env = zp < 0.24 ? zp / 0.24 : 1 - (zp - 0.24) / 0.76;
            dramaticFov = this._dramaticZoomDeg * Math.sin(Math.max(0, Math.min(1, env)) * Math.PI * 0.5);
        }
        const traumaFov = -traumaSq * 2.1 * this._settings.shakeScale;
        const adsFov = -m.adsBlend * 3.2;
        this._camera.fieldOfView = BASE_FOV + this._settings.fovOffset * 0.5 + this._fovPunch + adrenalineFov + dramaticFov + traumaFov + adsFov;

        if (m.novaWaveLife > 0) {
            const p = 1 - m.novaWaveLife / 0.48;
            const r = 1.6 + p * m.novaWaveRadius;
            this._novaRingNode.active = true;
            this._tmpV1.setValue(m.px, 0.12, m.pz);
            this._novaRingNode.transform.localPosition = this._tmpV1;
            this._tmpV1.setValue(r * 2.1, 1, r * 2.1);
            this._novaRingNode.transform.localScale = this._tmpV1;
        } else {
            this._novaRingNode.active = false;
        }

        // Green Extraction / Holdout Beacon hollow glowing ring pulse
        if ((m.extractionOpen && !m.overtimeActive) || (m.activeMission === 'holdout' && m.holdoutProgress < 1)) {
            this._extractRingNode.active = true;
            const pulse = 1 + Math.sin(this._time * 5) * 0.07;
            const mult = m.activeMission === 'holdout' && !m.extractionOpen ? 2.55 : 2.15;
            this._tmpV1.setValue(ZR_EXTRACT_RADIUS * mult * pulse, 1, ZR_EXTRACT_RADIUS * mult * pulse);
            this._extractRingNode.transform.localScale = this._tmpV1;
        } else {
            this._extractRingNode.active = false;
        }

        // Sync Spitter & Plague Queen Acid Pools (fair 0.55s shrinking target reticle arming telegraph -> pulsing neon-lime bio-hazard!)
        const aliveIds = this._aliveIds;
        aliveIds.clear();
        for (let i = 0; i < m.acidPools.length; i++) {
            const ap = m.acidPools[i];
            aliveIds.add(ap.id);
            let vis = this._acidNodes.get(ap.id);
            if (!vis) {
                const root = new Laya.Sprite3D();
                this._tmpV1.setValue(ap.x, 0, ap.z);
                root.transform.localPosition = this._tmpV1;
                const pool = Scene3DHelper.addGroundDecal(root, 1, 1, this._matAcidPool, 0, 0.055, 0);
                const reticleOuter = Scene3DHelper.addGroundDecal(root, 1, 1, this._matRingSpitter, 0, 0.072, 0);
                const reticleInner = Scene3DHelper.addGroundDecal(root, 1, 1, this._matRingSpitter, 0, 0.076, 0);
                this._scene.addChild(root);
                vis = { root, pool, reticleOuter, reticleInner, wasArming: (ap.armTimer ?? 0) > 0 };
                this._acidNodes.set(ap.id, vis);
            }
            const armT = ap.armTimer ?? 0;
            if (armT > 0) {
                vis.wasArming = true;
                vis.pool.active = false;
                vis.reticleOuter.active = true;
                vis.reticleInner.active = true;
                const frac = Math.max(0.08, Math.min(1, armT / Math.max(0.05, ap.armMaxTimer ?? ZR_ACID_ARM_SEC)));
                const outerD = ap.radius * 2.08;
                const innerD = outerD * frac;
                this._tmpV1.setValue(outerD, 1, outerD);
                vis.reticleOuter.transform.localScale = this._tmpV1;
                this._tmpV1.setValue(innerD, 1, innerD);
                vis.reticleInner.transform.localScale = this._tmpV1;
            } else {
                if (vis.wasArming) {
                    vis.wasArming = false;
                    this._spawnSparks(ap.x, 0.35, ap.z, 0, 0, 5, this._matSparkCyan);
                }
                vis.reticleOuter.active = false;
                vis.reticleInner.active = false;
                vis.pool.active = true;
                const pulse = 0.92 + Math.sin(this._time * 7 + ap.id) * 0.08;
                const fade = Math.min(1, ap.life / 0.8);
                const d = ap.radius * 2.1 * pulse * fade;
                this._tmpV1.setValue(d, 1, d);
                vis.pool.transform.localScale = this._tmpV1;
            }
        }
        for (const [id, vis] of this._acidNodes) {
            if (!aliveIds.has(id)) {
                vis.root.destroy(true);
                this._acidNodes.delete(id);
            }
        }

        // Sync 0.45s Ground Arrival Sigils for Stalkers & Voltaic Warden Boss teleports!
        let sigilIdx = 0;
        for (let i = 0; i < m.zombies.length && sigilIdx < this._blinkSigils.length; i++) {
            const z = m.zombies[i];
            if (!z.alive || !z.blinkTelegraphActive || z.blinkTargetX === undefined || z.blinkTargetZ === undefined) continue;
            const sg = this._blinkSigils[sigilIdx++];
            sg.root.active = true;
            this._tmpV1.setValue(z.blinkTargetX, 0, z.blinkTargetZ);
            sg.root.transform.localPosition = this._tmpV1;
            const frac = Math.max(0.08, Math.min(1, (z.blinkTelegraphTimer ?? 0) / ZR_BLINK_TELEGRAPH_SEC));
            const pulse = 1.7 + Math.sin(this._time * 28) * 0.14;
            this._tmpV1.setValue(pulse, 1, pulse);
            sg.outer.transform.localScale = this._tmpV1;
            this._tmpV1.setValue(1.7 * frac, 1, 1.7 * frac);
            sg.inner.transform.localScale = this._tmpV1;
            const oc = sg.outerMat.albedoColor;
            oc.r = 0.75;
            oc.g = 0.52;
            oc.b = 0.99;
            oc.a = 0.85;
            sg.outerMat.albedoColor = oc;
            const ic = sg.innerMat.albedoColor;
            ic.r = 0.96;
            ic.g = 0.45;
            ic.b = 0.71;
            ic.a = 0.95;
            sg.innerMat.albedoColor = ic;
        }
        if (
            m.boss &&
            m.boss.alive &&
            m.boss.blinkTelegraphActive &&
            m.boss.blinkTargetX !== undefined &&
            m.boss.blinkTargetZ !== undefined &&
            sigilIdx < this._blinkSigils.length
        ) {
            const sg = this._blinkSigils[sigilIdx++];
            sg.root.active = true;
            this._tmpV1.setValue(m.boss.blinkTargetX, 0, m.boss.blinkTargetZ);
            sg.root.transform.localPosition = this._tmpV1;
            const frac = Math.max(0.08, Math.min(1, (m.boss.blinkTelegraphTimer ?? 0) / ZR_BLINK_TELEGRAPH_SEC));
            const pulse = 3.2 + Math.sin(this._time * 32) * 0.22;
            this._tmpV1.setValue(pulse, 1, pulse);
            sg.outer.transform.localScale = this._tmpV1;
            this._tmpV1.setValue(3.2 * frac, 1, 3.2 * frac);
            sg.inner.transform.localScale = this._tmpV1;
            const oc = sg.outerMat.albedoColor;
            oc.r = 0.13;
            oc.g = 0.83;
            oc.b = 0.93;
            oc.a = 0.9;
            sg.outerMat.albedoColor = oc;
            const ic = sg.innerMat.albedoColor;
            ic.r = 0.95;
            ic.g = 0.98;
            ic.b = 1.0;
            ic.a = 0.98;
            sg.innerMat.albedoColor = ic;
        }
        for (let i = sigilIdx; i < this._blinkSigils.length; i++) {
            if (this._blinkSigils[i].root.active) this._blinkSigils[i].root.active = false;
        }

        // Sync Blood Hives (pulsing crimson bio-monoliths for Hive Purge missions — hoisted static materials!)
        aliveIds.clear();
        for (let i = 0; i < m.hives.length; i++) {
            const hv = m.hives[i];
            if (!hv.alive) continue;
            aliveIds.add(hv.id);
            let vis = this._hiveNodes.get(hv.id);
            if (!vis) {
                const root = new Laya.Sprite3D();
                Scene3DHelper.addCylinder(root, 1.5, 0.45, this._matHiveShell, 0, 0.22, 0);
                Scene3DHelper.addBox(root, 1.25, 2.35, 1.25, this._matHiveShell, 0, 1.22, 0, 18);
                const coreNode = Scene3DHelper.addSphere(root, 0.95, this._matHiveCore, 0, 2.55, 0);
                const coreRenderer = coreNode.getComponent(Laya.MeshRenderer);
                Scene3DHelper.addGroundDecal(root, 2.6, 2.6, this._matShadow, 0, 0.046, 0);
                this._scene.addChild(root);
                vis = { root, coreRenderer, flashing: false };
                this._hiveNodes.set(hv.id, vis);
            }
            this._tmpV1.setValue(hv.x, 0, hv.z);
            vis.root.transform.localPosition = this._tmpV1;
            const beat = 1 + Math.sin(this._time * 6 + hv.id) * 0.06;
            this._tmpV1.setValue(beat, beat, beat);
            vis.root.transform.localScale = this._tmpV1;
            const wantFlash = hv.flashTimer > 0.02;
            if (wantFlash !== vis.flashing) {
                vis.flashing = wantFlash;
                if (vis.coreRenderer) {
                    vis.coreRenderer.sharedMaterial = wantFlash ? this._matHitWhite : this._matHiveCore;
                }
            }
        }
        for (const [id, vis] of this._hiveNodes) {
            if (!aliveIds.has(id)) {
                vis.root.destroy(true);
                this._hiveNodes.delete(id);
            }
        }

        // Sync Zombies + Directional Hit Lean / Squash-and-Stretch + Pure-White -> Warm-Gold Hit Flash + Icy Cyan Chill Tint!
        aliveIds.clear();
        for (let i = 0; i < m.zombies.length; i++) {
            const z = m.zombies[i];
            if (!z.alive) continue;
            aliveIds.add(z.id);
            let rig = this._zombieVis.get(z.id);
            if (!rig) {
                rig = this._acquireZombieVisual(z);
                this._zombieVis.set(z.id, rig);
            }
            const recoilF = z.hitRecoilTimer > 0 ? Math.min(1, z.hitRecoilTimer / 0.14) : 0;
            const windupOn = Boolean(z.meleeWindupActive && (z.meleeWindupTimer ?? 0) > 0 && z.hitRecoilTimer <= 0.06);
            const windProg = windupOn
                ? 1 - Math.max(0, Math.min(1, (z.meleeWindupTimer ?? 0) / Math.max(0.05, z.meleeWindupMax ?? ZR_MELEE_WINDUP_STD_SEC)))
                : 0;
            this._tmpV1.setValue(z.x, windupOn ? windProg * 0.16 : 0, z.z);
            rig.root.transform.localPosition = this._tmpV1;
            const zFwdX = Math.sin(z.yaw);
            const zFwdZ = Math.cos(z.yaw);
            const latKnock = z.vx * zFwdZ - z.vz * zFwdX;
            const leanRoll = recoilF > 0 ? Math.max(-18, Math.min(18, -latKnock * 1.45 * recoilF)) : 0;
            const windPitch = windupOn ? -18 * windProg : 0;
            this._tmpV1.setValue(-28 * recoilF + windPitch, (z.yaw * 180) / Math.PI, leanRoll);
            rig.root.transform.localRotationEuler = this._tmpV1;
            // Tactile hit squash-and-stretch + melee windup torso/head raise cue!
            const sqXZ = (1 + recoilF * 0.21) * (windupOn ? 1 - windProg * 0.08 : 1);
            const sqY = (1 - recoilF * 0.16) * (windupOn ? 1 + windProg * 0.2 : 1);
            this._tmpV1.setValue(sqXZ, sqY, sqXZ);
            rig.root.transform.localScale = this._tmpV1;

            if (rig.shieldNode) rig.shieldNode.active = !z.shieldBroken;
            // Bomber pulsing fuse telegraph: rapidly flashing swelling explosive tank + 3.9m ground blast ring (zero per-frame Color alloc)!
            if (z.kind === 'bomber' && rig.barrelNode && rig.fuseRing) {
                const ft = z.fuseTimer ?? 0;
                if (ft > 0) {
                    const maxF = z.fuseMaxTimer ?? ZR_BOMBER_FUSE_SEC;
                    const prog = Math.max(0, Math.min(1, 1 - ft / Math.max(0.05, maxF)));
                    const flashFast = Math.sin(this._time * (18 + prog * 36)) > 0;
                    const nextBarrelState: 0 | 1 | 2 = flashFast ? 1 : 2;
                    if (nextBarrelState !== rig.barrelFlashState) {
                        rig.barrelFlashState = nextBarrelState;
                        if (rig.barrelRenderer) {
                            rig.barrelRenderer.sharedMaterial = flashFast ? this._matHitWhite : this._matHitCrimson;
                        }
                    }
                    const swell = 1 + prog * 0.34 + (flashFast ? 0.1 : 0);
                    this._tmpV1.setValue(swell, swell, swell);
                    rig.barrelNode.transform.localScale = this._tmpV1;
                    rig.fuseRing.active = true;
                    const ringSc = 0.72 + prog * 0.28 + (flashFast ? 0.05 : 0);
                    this._tmpV1.setValue(ringSc, 1, ringSc);
                    rig.fuseRing.transform.localScale = this._tmpV1;
                } else {
                    if (rig.fuseRing.active || rig.barrelFlashState !== 0) {
                        rig.fuseRing.active = false;
                        rig.barrelFlashState = 0;
                        if (rig.barrelRenderer) rig.barrelRenderer.sharedMaterial = this._matBarrel;
                        this._tmpV1.setValue(1, 1, 1);
                        rig.barrelNode.transform.localScale = this._tmpV1;
                    }
                }
            }

            // Two-stage hit flash + amber/crimson melee windup telegraph + icy cyan chilled state!
            const isChilled = (z.slowTimer ?? 0) > 0 || m.frostWaveTimer > 0;
            const nextPhase: 0 | 1 | 2 | 3 | 4 | 5 =
                z.flashTimer > 0.03
                    ? 1
                    : z.flashTimer > 0
                      ? 2
                      : windupOn
                        ? windProg >= 0.55
                            ? 5
                            : 4
                        : isChilled
                          ? 3
                          : 0;
            if (rig.glb) {
                const isBruteRig = ZombieRescueGameEntry._usesBruteRig(z.kind) && Boolean(this._brutePrefab);
                const wantClip = isBruteRig && windupOn ? 'slash' : 'walk';
                const animSpd = (z.kind === 'runner' ? 1.8 : z.kind === 'brute' ? 0.92 : 1.15) * (isChilled ? 0.52 : 1);
                Scene3DHelper.playGlbAnim(rig.glb, wantClip, animSpd, false, 0.12);
                if (nextPhase !== rig.flashPhase) {
                    if (nextPhase === 1) Scene3DHelper.setGlbOverrideMat(rig.glb, this._matHitWhite);
                    else if (nextPhase === 2) Scene3DHelper.setGlbOverrideMat(rig.glb, this._matHitYellow);
                    else if (nextPhase === 3) Scene3DHelper.setGlbOverrideMat(rig.glb, this._matChilled);
                    else if (nextPhase === 4) Scene3DHelper.setGlbOverrideMat(rig.glb, this._matMeleeAmber);
                    else if (nextPhase === 5) Scene3DHelper.setGlbOverrideMat(rig.glb, this._matHitCrimson);
                    else Scene3DHelper.setGlbOverrideMat(rig.glb, null);
                    rig.flashPhase = nextPhase;
                }
            } else {
                const sw = Math.sin(this._time * (z.kind === 'runner' ? 14 : 9) * (isChilled ? 0.55 : 1) + z.id) * 26;
                this._tmpV1.setValue(sw, 0, 0);
                rig.legL.transform.localRotationEuler = this._tmpV1;
                this._tmpV1.setValue(-sw, 0, 0);
                rig.legR.transform.localRotationEuler = this._tmpV1;
                if (nextPhase !== rig.flashPhase) {
                    rig.fallbackMat.albedoColor = this._cachedHexColor(
                        nextPhase === 1
                            ? '#FFFFFF'
                            : nextPhase === 2
                              ? '#FEF08A'
                              : nextPhase === 3
                                ? '#67E8F9'
                                : nextPhase === 4
                                  ? '#FFB800'
                                  : nextPhase === 5
                                    ? '#FF1E56'
                                    : rig.baseHex
                    );
                    rig.flashPhase = nextPhase;
                }
            }
        }
        for (const [id, rig] of this._zombieVis) {
            if (!aliveIds.has(id)) {
                this._releaseZombieVisual(rig);
                this._zombieVis.delete(id);
            }
        }

        // Sync Burning Plasma Fuel Slicks & Pulsing Car Alarm 12.5m Sonic Lure Rings
        for (let fi = 0; fi < this._fireSlickNodes.length; fi++) {
            const node = this._fireSlickNodes[fi];
            if (fi < m.fireSlicks.length) {
                const fs = m.fireSlicks[fi];
                node.active = true;
                const pulse = fs.radius * 2 * (0.94 + Math.sin(this._time * 14 + fi) * 0.06) * Math.min(1, fs.life * 1.4);
                this._tmpV1.setValue(fs.x, 0.068, fs.z);
                node.transform.localPosition = this._tmpV1;
                this._tmpV1.setValue(pulse, 1, pulse);
                node.transform.localScale = this._tmpV1;
                if (Math.random() < 0.14) {
                    this._spawnSparks(fs.x + (Math.random() - 0.5) * fs.radius, 0.25, fs.z + (Math.random() - 0.5) * fs.radius, 0, 0, 1, this._matSparkEmber);
                }
            } else {
                node.active = false;
            }
        }
        for (let ai = 0; ai < this._carAlarmOuterNodes.length; ai++) {
            const outer = this._carAlarmOuterNodes[ai];
            const sonar = this._carAlarmSonarNodes[ai];
            if (ai < m.carAlarms.length) {
                const al = m.carAlarms[ai];
                const fade = Math.min(1, al.life * 1.6);
                const outerDia = 25.0 * (0.97 + Math.sin(this._time * 10 + ai) * 0.03) * fade;
                outer.active = true;
                this._tmpV1.setValue(al.x, 0.085, al.z);
                outer.transform.localPosition = this._tmpV1;
                this._tmpV1.setValue(outerDia, 1, outerDia);
                outer.transform.localScale = this._tmpV1;

                const waveT = (this._time * 1.35 + ai * 0.37) % 1;
                const sonarDia = (3.2 + waveT * 21.8) * fade;
                sonar.active = true;
                this._tmpV1.setValue(al.x, 0.092, al.z);
                sonar.transform.localPosition = this._tmpV1;
                this._tmpV1.setValue(sonarDia, 1, sonarDia);
                sonar.transform.localScale = this._tmpV1;
            } else {
                outer.active = false;
                sonar.active = false;
            }
        }

        // Sync Trapped Cyan & Golden VIP Souls (Hollow glowing halo + translucent vertical light beacon!)
        aliveIds.clear();
        for (let i = 0; i < m.souls.length; i++) {
            const s = m.souls[i];
            if (s.saved) continue;
            aliveIds.add(s.id);
            let node = this._soulNodes.get(s.id);
            if (!node) {
                node = new Laya.Sprite3D();
                Scene3DHelper.addSphere(node, s.isVip ? 1.05 : 0.86, s.isVip ? this._matSoulVip : this._matSoul, 0, 1.38, 0);
                Scene3DHelper.addGroundDecal(node, 2.55, 2.55, s.isVip ? this._matSoulRingVip : this._matSoulRing, 0, 0.075, 0);
                Scene3DHelper.addCylinder(
                    node,
                    s.isVip ? 0.34 : 0.22,
                    3.5,
                    s.isVip ? this._matSoulBeaconVip : this._matSoulBeacon,
                    0,
                    1.85,
                    0
                );
                this._scene.addChild(node);
                this._soulNodes.set(s.id, node);
            }
            this._tmpV1.setValue(s.x, 0, s.z);
            node.transform.localPosition = this._tmpV1;
            const coreOrb = node.getChildAt(0) as Laya.Sprite3D | null;
            if (coreOrb) {
                // Smoothly pull the rescued soul orb inward toward hero chest as extraction approaches 100%!
                const pull = s.rescueProgress > 0.01 ? s.rescueProgress * s.rescueProgress * 0.82 : 0;
                const ox = (m.px - s.x) * pull;
                const oz = (m.pz - s.z) * pull;
                const oy = 1.38 * (1 - pull) + 1.32 * pull + Math.sin(this._time * (4.5 + pull * 10) + s.id) * 0.22 * (1 - pull * 0.7);
                this._tmpV1.setValue(ox, oy, oz);
                coreOrb.transform.localPosition = this._tmpV1;
                const osc = 1 + pull * 0.24;
                this._tmpV1.setValue(osc, osc, osc);
                coreOrb.transform.localScale = this._tmpV1;
            }
        }
        for (const [id, node] of this._soulNodes) {
            if (!aliveIds.has(id)) {
                node.destroy(true);
                this._soulNodes.delete(id);
            }
        }

        // Sync 3D Tactical Extraction Loot Bags (Glowing Rarity Satchel + Vertical Pillar + Ground Ring!)
        aliveIds.clear();
        for (let i = 0; i < m.lootDrops.length; i++) {
            const ld = m.lootDrops[i];
            if (ld.collected) continue;
            aliveIds.add(ld.id);
            let node = this._lootNodes.get(ld.id);
            if (!node) {
                node = new Laya.Sprite3D();
                const lootMat = ld.tier === 'relic' ? this._matLootRelic : ld.tier === 'mod' ? this._matLootMod : this._matLootTech;
                const beamMat = ld.tier === 'relic' ? this._matRingBrute : ld.tier === 'mod' ? this._matSoulBeaconVip : this._matSoulBeacon;
                Scene3DHelper.addBox(node, 0.56, 0.36, 0.44, this._matLootSatchel, 0, 0.36, 0);
                Scene3DHelper.addBox(node, 0.60, 0.1, 0.48, lootMat, 0, 0.42, 0);
                Scene3DHelper.addCylinder(node, ld.tier === 'relic' ? 0.16 : 0.11, ld.tier === 'relic' ? 2.6 : 2.0, beamMat, 0, 1.35, 0);
                Scene3DHelper.addGroundDecal(node, 1.65, 1.65, ld.tier === 'relic' ? this._matRingBrute : ld.tier === 'mod' ? this._matSoulRingVip : this._matSoulRing, 0, 0.068, 0);
                this._scene.addChild(node);
                this._lootNodes.set(ld.id, node);
            }
            const bobY = Math.sin(this._time * 4.5 + ld.id) * 0.12;
            this._tmpV1.setValue(ld.x, bobY, ld.z);
            node.transform.localPosition = this._tmpV1;
            const satchel = node.getChildAt(0) as Laya.Sprite3D | null;
            const trim = node.getChildAt(1) as Laya.Sprite3D | null;
            const spinDeg = (this._time * 75 + ld.id * 45) % 360;
            this._tmpV1.setValue(0, spinDeg, 0);
            if (satchel) satchel.transform.localRotationEuler = this._tmpV1;
            if (trim) trim.transform.localRotationEuler = this._tmpV1;
        }
        for (const [id, node] of this._lootNodes) {
            if (!aliveIds.has(id)) {
                node.destroy(true);
                this._lootNodes.delete(id);
            }
        }

        // Sync Interactive Explosive Street Fuel Drums (hoisted static materials — zero per-wave material leaks!)
        aliveIds.clear();
        for (let i = 0; i < m.barrels.length; i++) {
            const br = m.barrels[i];
            if (!br.alive) continue;
            aliveIds.add(br.id);
            let node = this._barrelNodes.get(br.id);
            if (!node) {
                node = new Laya.Sprite3D();
                Scene3DHelper.addCylinder(node, 0.88, 1.25, this._matFuelBarrelRed, 0, 0.62, 0);
                Scene3DHelper.addCylinder(node, 0.92, 0.16, this._matFuelBarrelWarn, 0, 0.82, 0);
                Scene3DHelper.addGroundDecal(node, 1.45, 1.45, this._matShadow, 0, 0.044, 0);
                this._scene.addChild(node);
                this._barrelNodes.set(br.id, node);
            }
            const jx = br.ignited ? Math.sin(this._time * 95 + br.id) * 0.12 : 0;
            const jz = br.ignited ? Math.cos(this._time * 88 + br.id) * 0.12 : 0;
            this._tmpV1.setValue(br.x + jx, 0, br.z + jz);
            node.transform.localPosition = this._tmpV1;
            const bsc = br.ignited ? 1.16 + Math.sin(this._time * 75) * 0.1 : 1.0;
            this._tmpV1.setValue(bsc, bsc, bsc);
            node.transform.localScale = this._tmpV1;
        }
        for (const [id, node] of this._barrelNodes) {
            if (!aliveIds.has(id)) {
                node.destroy(true);
                this._barrelNodes.delete(id);
            }
        }

        // Sync High-Voltage Streetlight EMP Pylons (hoisted static materials)!
        aliveIds.clear();
        for (let i = 0; i < m.empPylons.length; i++) {
            const emp = m.empPylons[i];
            aliveIds.add(emp.id);
            let vis = this._empNodes.get(emp.id);
            if (!vis) {
                const root = new Laya.Sprite3D();
                Scene3DHelper.addBox(root, 0.9, 1.3, 0.9, this._matEmpBox, 0, 0.65, 0);
                const beacon = Scene3DHelper.addCylinder(root, 0.28, 2.4, this._matEmpCoil, 0, 1.5, 0);
                Scene3DHelper.addGroundDecal(root, 1.65, 1.65, this._matShadow, 0, 0.044, 0);
                this._scene.addChild(root);
                vis = { root, beacon };
                this._empNodes.set(emp.id, vis);
            }
            this._tmpV1.setValue(emp.x, 0, emp.z);
            vis.root.transform.localPosition = this._tmpV1;
            const ready = emp.cooldown <= 0;
            vis.beacon.active = ready;
        }
        for (const [id, vis] of this._empNodes) {
            if (!aliveIds.has(id)) {
                vis.root.destroy(true);
                this._empNodes.delete(id);
            }
        }

        // Sync Street Fuse Generators (hoisted static materials + dirty-checked cap material swap)!
        aliveIds.clear();
        for (let i = 0; i < m.generators.length; i++) {
            const gen = m.generators[i];
            aliveIds.add(gen.id);
            let vis = this._genNodes.get(gen.id);
            if (!vis) {
                const root = new Laya.Sprite3D();
                Scene3DHelper.addGroundDecal(root, 2.0, 1.6, this._matShadow, 0, 0.044, 0);
                Scene3DHelper.addBox(root, 1.35, 1.15, 0.95, this._matGenBody, 0, 0.58, 0);
                const capNode = Scene3DHelper.addBox(root, 1.1, 0.22, 0.72, gen.hacked ? this._matGenCapHacked : this._matGenCapIdle, 0, 1.24, 0);
                const capRenderer = capNode.getComponent(Laya.MeshRenderer);
                const ring = Scene3DHelper.addGroundDecal(root, 3.6, 3.6, this._matGenRing, 0, 0.07, 0);
                ring.active = false;
                this._scene.addChild(root);
                vis = { root, ring, capRenderer, wasHacked: gen.hacked };
                this._genNodes.set(gen.id, vis);
            }
            this._tmpV1.setValue(gen.x, 0, gen.z);
            vis.root.transform.localPosition = this._tmpV1;
            if (gen.hacked !== vis.wasHacked) {
                vis.wasHacked = gen.hacked;
                if (vis.capRenderer) {
                    vis.capRenderer.sharedMaterial = gen.hacked ? this._matGenCapHacked : this._matGenCapIdle;
                }
            }
            vis.ring.active = !gen.hacked && gen.progress > 0.01;
        }
        for (const [id, vis] of this._genNodes) {
            if (!aliveIds.has(id)) {
                vis.root.destroy(true);
                this._genNodes.delete(id);
            }
        }

        // Sync Deployed [Q] Auto-Sentry Turrets & [R] Cryo-Heal Beacons (hoisted static materials)!
        aliveIds.clear();
        for (let i = 0; i < m.gadgets.length; i++) {
            const gd = m.gadgets[i];
            aliveIds.add(gd.id);
            let vis = this._gadgetNodes.get(gd.id);
            if (!vis) {
                const root = new Laya.Sprite3D();
                const head = new Laya.Sprite3D();
                if (gd.kind === 'sentry') {
                    Scene3DHelper.addCylinder(root, 0.95, 0.35, this._matGadgetBase, 0, 0.18, 0);
                    Scene3DHelper.addCylinder(root, 0.32, 0.95, this._matGadgetBase, 0, 0.65, 0);
                    head.transform.localPosition = new Laya.Vector3(0, 1.18, 0);
                    Scene3DHelper.addBox(head, 0.72, 0.44, 0.82, this._matGadgetBase, 0, 0, 0);
                    Scene3DHelper.addBox(head, 0.16, 0.16, 0.95, this._matGadgetCyan, -0.2, 0, 0.52);
                    Scene3DHelper.addBox(head, 0.16, 0.16, 0.95, this._matGadgetCyan, 0.2, 0, 0.52);
                    Scene3DHelper.addGroundDecal(root, 1.5, 1.5, this._matShadow, 0, 0.045, 0);
                } else {
                    Scene3DHelper.addGroundDecal(root, 1.4, 1.4, this._matShadow, 0, 0.045, 0);
                    Scene3DHelper.addCylinder(root, 0.9, 0.32, this._matGadgetBase, 0, 0.16, 0);
                    head.transform.localPosition = new Laya.Vector3(0, 1.28, 0);
                    Scene3DHelper.addBox(head, 0.62, 1.15, 0.62, this._matGadgetIce, 0, 0, 0);
                    Scene3DHelper.addGroundDecal(root, gd.radius * 2.0, gd.radius * 2.0, this._matGadgetIceRing, 0, 0.075, 0);
                }
                root.addChild(head);
                this._scene.addChild(root);
                vis = { root, head };
                this._gadgetNodes.set(gd.id, vis);
            }
            this._tmpV1.setValue(gd.x, 0, gd.z);
            vis.root.transform.localPosition = this._tmpV1;
            if (gd.kind === 'sentry') {
                this._tmpV1.setValue(0, (gd.yaw * 180) / Math.PI, 0);
                vis.head.transform.localRotationEuler = this._tmpV1;
            } else {
                this._tmpV1.setValue(18, this._time * 130 + gd.id * 25, 18);
                vis.head.transform.localRotationEuler = this._tmpV1;
            }
        }
        for (const [id, vis] of this._gadgetNodes) {
            if (!aliveIds.has(id)) {
                vis.root.destroy(true);
                this._gadgetNodes.delete(id);
            }
        }

        // Sync Parachute Supply Crate, Orbital Soul Wingman & Armored Evac Convoy Van!
        this._crateNode.active = m.supplyCrate.active;
        if (m.supplyCrate.active) {
            this._tmpV1.setValue(m.supplyCrate.x, Math.sin(this._time * 3.5) * 0.12, m.supplyCrate.z);
            this._crateNode.transform.localPosition = this._tmpV1;
        }
        this._wingmanNode.root.active = m.wingman.active;
        if (m.wingman.active) {
            const bob = 1.95 + Math.sin(this._time * 6.0) * 0.16;
            this._tmpV1.setValue(m.wingman.x, bob, m.wingman.z);
            this._wingmanNode.root.transform.localPosition = this._tmpV1;
            this._tmpV1.setValue(0, this._time * 240, 0);
            this._wingmanNode.ring.transform.localRotationEuler = this._tmpV1;
        }
        // Stage 12: Sync 3D Holographic Midnight Ghost Racer + 4-Orb Afterimage Trail!
        const spZrSync = this._getSeasonState();
        if (this._phase === 'play' && !m.rangeMode && spZrSync.ghostEnabled && this._socialGhostPlay.recording) {
            const rec = this._socialGhostPlay.recording;
            const loopT = this._socialGhostElapsed % Math.max(1, rec.totalSec);
            const gp = this._socialGhostPlay.sampleAt(loopT);
            this._socialGhostNode.active = gp.active;
            if (gp.active) {
                const hover = Math.sin(this._time * 6.5) * 0.11;
                this._tmpV1.setValue(gp.x, gp.y + hover, gp.z);
                this._socialGhostNode.transform.localPosition = this._tmpV1;
                this._tmpV1.setValue(0, (gp.yaw * 180) / Math.PI, 0);
                this._socialGhostNode.transform.localRotationEuler = this._tmpV1;
                this._socialGhostActivePos.active = true;
                this._socialGhostActivePos.x = gp.x;
                this._socialGhostActivePos.y = gp.y + hover + 2.3;
                this._socialGhostActivePos.z = gp.z;
                this._socialGhostLabel = rec.label;
                let missionProgress = 0;
                if (m.bossRushMode && m.boss) {
                    const roundFrac = 1 - m.boss.hp / Math.max(1, m.boss.maxHp);
                    missionProgress = (m.bossRushRound + roundFrac) / 3;
                } else if (m.activeMission === 'holdout') {
                    missionProgress = m.holdoutProgress;
                } else if (m.activeMission === 'convoy' && m.convoyVan) {
                    missionProgress = m.convoyVan.progress;
                } else if (m.activeMission === 'hive_purge' && m.hives.length > 0) {
                    missionProgress = (m.hives.length - m.getRemainingHives()) / m.hives.length;
                } else if (m.souls.length > 0) {
                    missionProgress = m.getSavedSoulCount() / Math.max(1, m.getTargetSoulCount());
                } else {
                    missionProgress = Math.min(1, this._socialGhostElapsed / Math.max(1, rec.totalSec));
                }
                this._socialGhostDelta = computeGhostSplitDelta(
                    Math.max(0.05, Math.min(1, missionProgress)),
                    this._socialGhostElapsed,
                    rec
                );
                for (let gi = 0; gi < this._socialGhostTrail.length; gi++) {
                    const past = this._socialGhostPlay.sampleAt(Math.max(0, loopT - (gi + 1) * 0.16));
                    const tr = this._socialGhostTrail[gi];
                    tr.active = past.active;
                    if (past.active) {
                        this._tmpV1.setValue(past.x, past.y + hover, past.z);
                        tr.transform.localPosition = this._tmpV1;
                    }
                }
            } else {
                this._socialGhostActivePos.active = false;
                for (let gi = 0; gi < this._socialGhostTrail.length; gi++) this._socialGhostTrail[gi].active = false;
            }
        } else {
            this._socialGhostNode.active = false;
            this._socialGhostActivePos.active = false;
            this._socialGhostDelta = null;
            for (let gi = 0; gi < this._socialGhostTrail.length; gi++) this._socialGhostTrail[gi].active = false;
        }

        // Stage 13: Sync Rotating Golden 3D Collectible Intel Tape!
        const tape = m.intelTape;
        if (this._phase === 'play' && tape && !tape.collected) {
            this._intelTapeNode.active = true;
            const bob = 1.2 + Math.sin(this._time * 4.2) * 0.16;
            this._tmpV1.setValue(tape.x, 0, tape.z);
            this._intelTapeNode.transform.localPosition = this._tmpV1;
            this._tmpV1.setValue(0, bob, 0);
            this._intelTapeCore.transform.localPosition = this._tmpV1;
            this._tmpV1.setValue(18, this._time * 130, 0);
            this._intelTapeCore.transform.localRotationEuler = this._tmpV1;
        } else {
            this._intelTapeNode.active = false;
        }
        const cv = m.convoyVan;
        this._convoyNode.root.active = Boolean(cv && cv.active);
        if (cv && cv.active) {
            this._tmpV1.setValue(cv.x, 0, cv.z);
            this._convoyNode.root.transform.localPosition = this._tmpV1;
            const strobe = Math.floor(this._time * 10) % 2 === 0;
            this._convoyNode.lightL.active = strobe;
            this._convoyNode.lightR.active = !strobe;
            const hs = cv.escorting ? 1.0 + Math.sin(this._time * 7) * 0.04 : 0.92;
            this._tmpV1.setValue(hs, 1, hs);
            this._convoyNode.halo.transform.localScale = this._tmpV1;
        }

        // Sync District 5 / Endless / Boss Rush Street Boss — Sculpted Blender 4.2 GLBs (Juggernaut / Plague Queen / Voltaic Warden / Driller)!
        const boss = m.boss;
        const bossAlive = Boolean(boss && boss.alive);
        this._bossVis.root.active = bossAlive;
        if (!bossAlive) {
            this._bossVis.phase2AuraRing.active = false;
            this._bossVis.phase2CoreGlow.active = false;
            for (let si = 0; si < this._spitTelegraphs.length; si++) {
                if (this._spitTelegraphs[si].root.active) this._spitTelegraphs[si].root.active = false;
            }
        }
        if (boss && boss.alive) {
            this._syncBossGlbVariant(boss.variant);
            this._tmpV1.setValue(boss.x, 0, boss.z);
            this._bossVis.root.transform.localPosition = this._tmpV1;
            this._tmpV1.setValue(0, (boss.yaw * 180) / Math.PI, 0);
            this._bossVis.root.transform.localRotationEuler = this._tmpV1;
            const spitActive = Boolean(boss.variant === 'plague_queen' && boss.spitTelegraphActive && boss.spitTargets);
            const spitProg = spitActive
                ? 1 - Math.max(0, Math.min(1, (boss.spitTelegraphTimer ?? 0) / Math.max(0.05, boss.spitTelegraphMax ?? ZR_BOSS_SPIT_WINDUP_SEC)))
                : 0;
            const rock = boss.state === 'stunned' ? 18 : boss.state === 'charging' ? 16 : Math.sin(this._time * 6) * 5;
            const bodyPitch = boss.state === 'charging' ? 16 : spitActive ? -14 * spitProg : 0;
            this._tmpV1.setValue(bodyPitch, 0, rock);
            this._bossVis.body.transform.localRotationEuler = this._tmpV1;
            const p2Active = boss.phase === 2;
            const p2Pulse = 0.5 + 0.5 * Math.sin(this._time * 10);
            this._bossVis.phase2AuraRing.active = p2Active;
            this._bossVis.phase2CoreGlow.active = p2Active;
            if (p2Active) {
                const auraSc = 5.2 + p2Pulse * 0.72;
                this._tmpV1.setValue(auraSc, 1, auraSc);
                this._bossVis.phase2AuraRing.transform.localScale = this._tmpV1;
                this._tmpV1.setValue(0, (this._time * 72) % 360, 0);
                this._bossVis.phase2AuraRing.transform.localRotationEuler = this._tmpV1;
                const ac = this._bossVis.phase2AuraMat.albedoColor;
                ac.r = 1.0;
                ac.g = 0.12 + p2Pulse * 0.32;
                ac.b = 0.34 * (1 - p2Pulse * 0.5);
                ac.a = 0.68 + p2Pulse * 0.28;
                this._bossVis.phase2AuraMat.albedoColor = ac;
                const coreSc = 4.2 + p2Pulse * 0.65;
                this._tmpV1.setValue(coreSc, 1, coreSc);
                this._bossVis.phase2CoreGlow.transform.localScale = this._tmpV1;
                const cc2 = this._bossVis.phase2CoreMat.albedoColor;
                cc2.r = 1.0;
                cc2.g = 0.1 + p2Pulse * 0.14;
                cc2.b = 0.28;
                cc2.a = 0.26 + p2Pulse * 0.22;
                this._bossVis.phase2CoreMat.albedoColor = cc2;
            }
            if (this._bossVis.glb) {
                this._tmpV1.setValue(bodyPitch, 0, rock);
                this._bossVis.glbHolder.transform.localRotationEuler = this._tmpV1;
                if (boss.variant === 'driller' && this._bossDrillNode && !this._bossDrillNode.destroyed) {
                    const spinRate =
                        boss.state === 'charge_telegraph' || boss.state === 'charging'
                            ? ZR_DRILL_SPIN_CHARGE_DEG
                            : ZR_DRILL_SPIN_IDLE_DEG;
                    this._drillSpinDeg = (this._drillSpinDeg + spinRate * dt) % 360;
                    const curE = this._bossDrillNode.transform.localRotationEuler;
                    this._tmpV1.setValue(curE.x, curE.y, this._drillSpinDeg);
                    this._bossDrillNode.transform.localRotationEuler = this._tmpV1;
                }
                const nextFlash: 0 | 1 | 2 = boss.flashTimer > 0.03 ? 1 : boss.state === 'stunned' ? 2 : 0;
                if (nextFlash !== this._bossVis.flashState) {
                    const mat = nextFlash === 1 ? this._matHitWhite : nextFlash === 2 ? this._matHitYellow : null;
                    Scene3DHelper.setGlbFilteredMat(this._bossVis.glb, mat, ZombieRescueGameEntry._isBossArmorNode);
                    this._bossVis.flashState = nextFlash;
                }
                // GLB-compatible Phase-2 Crimson Emissive Pulse (or Toxic Lime Spit Charge Glow!)
                const wantEmissive = (p2Active || spitActive) && nextFlash === 0;
                if (wantEmissive || this._bossVis.phase2EmissiveActive) {
                    this._bossVis.phase2EmissiveActive = wantEmissive;
                    const rends = this._bossVis.glb.renderers;
                    for (let ri = 0; ri < rends.length; ri++) {
                        const origMats = rends[ri].orig;
                        for (let mi = 0; mi < origMats.length; mi++) {
                            const mat = origMats[mi] as Laya.PBRStandardMaterial | null;
                            if (mat && 'emissionColor' in mat && 'enableEmission' in mat) {
                                if (wantEmissive) {
                                    mat.enableEmission = true;
                                    if (spitActive && spitProg > 0.25) {
                                        mat.emissionColor = this._colSpitLime;
                                        mat.emissionIntensity = 0.5 + spitProg * 0.9;
                                    } else {
                                        mat.emissionColor = this._colBossCrimson;
                                        mat.emissionIntensity = 0.42 + p2Pulse * 0.68;
                                    }
                                } else {
                                    mat.emissionIntensity = 0;
                                    mat.enableEmission = false;
                                }
                            }
                        }
                    }
                }
            }
            // Sync Plague Queen 0.55s Acid Spit Windup Ground Reticle Telegraphs!
            for (let si = 0; si < this._spitTelegraphs.length; si++) {
                const st = this._spitTelegraphs[si];
                const tgt = spitActive && boss.spitTargets ? boss.spitTargets[si] : undefined;
                if (tgt) {
                    st.root.active = true;
                    this._tmpV1.setValue(tgt.x, 0, tgt.z);
                    st.root.transform.localPosition = this._tmpV1;
                    const pulseO = 4.75 + Math.sin(this._time * 26 + si) * 0.2;
                    this._tmpV1.setValue(pulseO, 1, pulseO);
                    st.outer.transform.localScale = this._tmpV1;
                    const innerD = Math.max(0.45, 4.75 * (1 - spitProg));
                    this._tmpV1.setValue(innerD, 1, innerD);
                    st.inner.transform.localScale = this._tmpV1;
                } else if (st.root.active) {
                    st.root.active = false;
                }
            }
            const bossBaseHex =
                boss.variant === 'driller'
                    ? boss.phase === 2
                        ? '#EAB308'
                        : '#CA8A04'
                    : boss.variant === 'plague_queen'
                      ? boss.phase === 2
                          ? '#65A30D'
                          : '#3F6212'
                      : boss.variant === 'voltaic_warden'
                        ? boss.phase === 2
                            ? '#06B6D4'
                            : '#1D4ED8'
                        : boss.phase === 2
                          ? '#991B1B'
                          : '#7F1D1D';
            const armorHex =
                boss.flashTimer > 0.03 ? '#FFFFFF' : boss.state === 'stunned' ? '#F59E0B' : spitActive && spitProg > 0.5 ? '#84CC16' : bossBaseHex;
            if (armorHex !== this._bossVis.lastArmorHex) {
                this._bossVis.lastArmorHex = armorHex;
                this._bossVis.armorMat.albedoColor = this._cachedHexColor(armorHex);
            }
            const showCharge = boss.state === 'charge_telegraph' || boss.state === 'charging';
            this._bossVis.chargeLane.active = showCharge;
            if (showCharge) {
                const lockFlash =
                    boss.state === 'charging' || (boss.state === 'charge_telegraph' && boss.stateTimer <= 0.22 && Math.floor(this._time * 28) % 2 === 0);
                const lc = this._bossVis.chargeLaneMat.albedoColor;
                lc.r = lockFlash ? 1.0 : 0.98;
                lc.g = lockFlash ? 0.88 : 0.18;
                lc.b = lockFlash ? 0.42 : 0.36;
                lc.a = lockFlash ? 0.52 : 0.28;
                this._bossVis.chargeLaneMat.albedoColor = lc;
                const rc = this._bossVis.chargeRailMat.albedoColor;
                rc.r = 1.0;
                rc.g = lockFlash ? 0.98 : 0.12;
                rc.b = lockFlash ? 0.92 : 0.34;
                rc.a = lockFlash ? 0.98 : 0.86;
                this._bossVis.chargeRailMat.albedoColor = rc;
                const cc = this._bossVis.chargeChevronMat.albedoColor;
                cc.r = 1.0;
                cc.g = lockFlash ? 1.0 : 0.72;
                cc.b = lockFlash ? 0.95 : 0.12;
                cc.a = lockFlash ? 0.98 : 0.88;
                this._bossVis.chargeChevronMat.albedoColor = cc;
                const chCount = this._bossVis.chargeChevrons.length;
                for (let ci = 0; ci < chCount; ci++) {
                    const ch = this._bossVis.chargeChevrons[ci];
                    const phase = ((this._time * 2.8 + ci / Math.max(1, chCount)) % 1);
                    const zPos = 1.6 + phase * 11.8;
                    this._tmpV1.setValue(0, 0.082, zPos);
                    ch.transform.localPosition = this._tmpV1;
                }
            }
            const showSlam = boss.state === 'slam_telegraph';
            this._bossVis.slamOuterRing.active = showSlam;
            this._bossVis.slamRing.active = showSlam;
            if (showSlam) {
                const slamMax = Math.max(0.05, boss.stateMaxTimer || 0.95);
                const p = Math.max(0, Math.min(1, 1 - Math.max(0, boss.stateTimer) / slamMax));
                // Static outer crimson boundary ring sits at EXACT 4.6m hit radius (scale=1.0 on 9.2m decal), flashing white-hot on imminent impact!
                const imminent = boss.stateTimer <= 0.16 && Math.floor(this._time * 32) % 2 === 0;
                const oc = this._bossVis.slamOuterMat.albedoColor;
                oc.r = 1.0;
                oc.g = imminent ? 0.96 : 0.12;
                oc.b = imminent ? 0.9 : 0.34;
                oc.a = imminent ? 0.98 : 0.88;
                this._bossVis.slamOuterMat.albedoColor = oc;
                this._tmpV1.setValue(1, 1, 1);
                this._bossVis.slamOuterRing.transform.localScale = this._tmpV1;
                // Inner expanding ring fills smoothly from 0.15 -> 1.0 to meet exact 4.6m danger edge!
                const sc = 0.15 + p * 0.85;
                this._tmpV1.setValue(sc, 1, sc);
                this._bossVis.slamRing.transform.localScale = this._tmpV1;
            }
        }

        // Sync Pooled Bullet Streaks + Real Spinning 3D Void Chakram Discs!
        const wepHex =
            m.weaponId === 'plasma_gl'
                ? '#EC4899'
                : m.weaponId === 'cryo_beam'
                  ? '#67E8F9'
                  : m.weaponId === 'void_chakram'
                    ? '#E879F9'
                    : m.weaponId === 'arc_taser'
                      ? '#22D3EE'
                      : m.weaponId === 'soul_revolver'
                        ? '#FACC15'
                        : m.weaponId === 'sawed_shotgun'
                          ? '#FDBA74'
                          : m.weaponId === 'twin_smg'
                            ? '#C084FC'
                            : '#E0F2FE';
        if (wepHex !== this._lastBulletHex) {
            this._lastBulletHex = wepHex;
            this._matBullet.albedoColor = this._cachedHexColor(wepHex);
        }
        if (overdriveOn) {
            const odT = 0.5 + 0.5 * Math.sin(this._time * 24);
            const ob = this._matBulletOverdrive.albedoColor;
            ob.r = 0.22 + (1.0 - 0.22) * odT;
            ob.g = 0.92 + (0.85 - 0.92) * odT;
            ob.b = 1.0 + (0.18 - 1.0) * odT;
            ob.a = 1;
            this._matBulletOverdrive.albedoColor = ob;
        }
        const wepThick =
            m.weaponId === 'plasma_gl'
                ? 0.42
                : m.weaponId === 'cryo_beam'
                  ? 0.24
                  : m.weaponId === 'soul_revolver'
                    ? 0.21
                    : m.weaponId === 'sawed_shotgun'
                      ? 0.16
                      : m.weaponId === 'arc_taser'
                        ? 0.18
                        : 0.14;
        const wepLen =
            m.weaponId === 'plasma_gl'
                ? 0.68
                : m.weaponId === 'cryo_beam'
                  ? 2.35
                  : m.weaponId === 'arc_taser'
                    ? 2.25
                    : m.weaponId === 'soul_revolver'
                      ? 2.0
                      : m.weaponId === 'sawed_shotgun'
                        ? 1.15
                        : 1.5;

        const useChakram3D = m.weaponId === 'void_chakram' && this._chakramBulletNodes.length > 0;
        let bIdx = 0;
        let cIdx = 0;
        for (let i = 0; i < m.bullets.length; i++) {
            const b = m.bullets[i];
            if (!b.active) continue;
            if (useChakram3D && cIdx < this._chakramBulletNodes.length) {
                const cNode = this._chakramBulletNodes[cIdx++];
                cNode.active = true;
                this._tmpV1.setValue(b.x, 1.34, b.z);
                cNode.transform.localPosition = this._tmpV1;
                this._tmpV1.setValue(0, this._time * 880 + b.id * 45, 0);
                cNode.transform.localRotationEuler = this._tmpV1;
                const sc = (b.crit ? 1.32 : 1.05) * (overdriveOn ? 1.18 : 1);
                this._tmpV1.setValue(sc, sc, sc);
                cNode.transform.localScale = this._tmpV1;
            } else if (bIdx < MAX_BULLET_POOL) {
                const slotIdx = bIdx++;
                const node = this._bulletPool[slotIdx];
                node.active = true;
                this._tmpV1.setValue(b.x, 1.32, b.z);
                node.transform.localPosition = this._tmpV1;
                this._tmpV1.setValue(0, (Math.atan2(b.vx, b.vz) * 180) / Math.PI, 0);
                node.transform.localRotationEuler = this._tmpV1;
                const bw = (b.crit ? wepThick * 1.45 : wepThick) * (overdriveOn ? 1.24 : 1);
                const bl = (b.crit ? wepLen * 1.32 : wepLen) * (overdriveOn ? 1.36 : 1);
                this._tmpV1.setValue(bw, bw, bl);
                node.transform.localScale = this._tmpV1;
                if (this._bulletRenderers[slotIdx]) {
                    this._bulletRenderers[slotIdx].sharedMaterial = b.crit
                        ? this._matBulletCrit
                        : overdriveOn
                          ? this._matBulletOverdrive
                          : this._matBullet;
                }
            }
        }
        for (let i = bIdx; i < MAX_BULLET_POOL; i++) {
            if (this._bulletPool[i].active) this._bulletPool[i].active = false;
        }
        for (let i = cIdx; i < this._chakramBulletNodes.length; i++) {
            if (this._chakramBulletNodes[i].active) this._chakramBulletNodes[i].active = false;
        }
    }

    /** 120Hz/144Hz render interpolation between fixed-step snapshots for silky hero & camera motion! */
    private _syncRender(alpha: number): void {
        if (!this._heroVis || !this._camera) return;
        const m = this._model;
        const t = this._phase === 'play' ? Math.max(0, Math.min(1, alpha)) : 1;
        const rx = this._prevPx + (m.px - this._prevPx) * t;
        const rz = this._prevPz + (m.pz - this._prevPz) * t;
        const fwdX = Math.sin(m.yaw);
        const fwdZ = Math.cos(m.yaw);
        this._tmpV1.setValue(rx - fwdX * this._heroKickBack, 0, rz - fwdZ * this._heroKickBack);
        this._heroVis.root.transform.localPosition = this._tmpV1;
        if (this._novaRingNode && this._novaRingNode.active) {
            this._tmpV1.setValue(rx, 0.12, rz);
            this._novaRingNode.transform.localPosition = this._tmpV1;
        }
        const rCamX = this._prevCamX + (this._camX - this._prevCamX) * t;
        const rCamZ = this._prevCamZ + (this._camZ - this._prevCamZ) * t;
        this._tmpV1.setValue(
            rCamX + CAM_OFFSET_X + this._lastCamShakeX,
            CAM_OFFSET_Y + this._lastCamShakeY,
            rCamZ + CAM_OFFSET_Z + this._lastCamShakeZ
        );
        this._camera.transform.position = this._tmpV1;
        this._tmpV2.setValue(
            rCamX + this._camRecoilX * 0.45 + (this._lastCamShakeX - this._camRecoilX) * 0.25,
            0.85,
            rCamZ + this._camRecoilZ * 0.45 + (this._lastCamShakeZ - this._camRecoilZ) * 0.25
        );
        this._camera.transform.lookAt(this._tmpV2, this._tmpV3, false, true);
    }

    // ==================== Exact 00:12 HUD + Safe House + Boon Draft + Insurance Statement ====================

    private _drawStarburstPolygon(
        g: Laya.Graphics,
        cx: number,
        cy: number,
        outerR: number,
        innerR: number,
        spikes: number,
        fill: string,
        stroke: string,
        lineW: number,
        rotOffset = 0
    ): void {
        const pts: number[] = [];
        const total = spikes * 2;
        for (let i = 0; i < total; i++) {
            const r = i % 2 === 0 ? outerR : innerR;
            const ang = (i * Math.PI) / spikes + rotOffset;
            pts.push(Math.cos(ang) * r, Math.sin(ang) * r);
        }
        g.drawPoly(cx, cy, pts, fill, stroke, lineW);
    }

    // ==================== Cyber-Noir Street Comic UI Primitives (Ruiner × Hotline Miami × Hades) ====================

    /** Hard-edged slanted parallelogram plate with two-tone obsidian depth, top 1px bevel, recessed inner hairline & 4px comic shadow. */
    private _drawNoirPlate(
        g: Laya.Graphics,
        x: number,
        y: number,
        w: number,
        h: number,
        opts: {
            skew?: number;
            fill?: string;
            fillAlpha?: number;
            border?: string;
            borderW?: number;
            accentCol?: string;
            shadow?: number;
        } = {}
    ): void {
        const sk = opts.skew ?? NOIR_SKEW;
        const sh = opts.shadow ?? 4;
        const fill = opts.fill ?? NOIR_INK;
        const alpha = opts.fillAlpha ?? 0.9;
        const border = opts.border ?? NOIR_CHROME;
        const bw = opts.borderW ?? 1.8;
        const path = skewPlatePath(w, h, sk);

        if (sh > 0) {
            VfxDraw.withAlpha(g, 0.92, () => {
                g.drawPath(x + sh, y + sh, path, { fillStyle: NOIR_SHADOW });
            });
        }
        VfxDraw.withAlpha(g, alpha, () => {
            g.drawPath(x, y, path, { fillStyle: fill });
        });
        // Two-tone commercial depth sheen across upper 46%
        if (h >= 18 && w >= 24) {
            const topH = Math.max(6, h * 0.46);
            const topSk = sk * (topH / h);
            const topShift = sk >= 0 ? sk - topSk : 0;
            VfxDraw.withAlpha(g, 0.08, () => {
                g.drawPath(x + topShift, y, skewPlatePath(w - Math.abs(sk - topSk), topH, topSk), { fillStyle: '#FFFFFF' });
            });
        }
        if (opts.accentCol) {
            const absSk = Math.abs(sk);
            const bar =
                sk >= 0
                    ? [x + absSk, y, x + absSk + 4.5, y, x + 4.5, y + h, x, y + h]
                    : [x, y, x + 4.5, y, x + absSk + 4.5, y + h, x + absSk, y + h];
            g.drawPoly(0, 0, bar, opts.accentCol);
        }
        if (bw > 0) {
            g.drawPath(x, y, path, undefined, { strokeStyle: border, lineWidth: bw });
        }
        // Top 1px light bevel + recessed inner hairline
        const absSk = Math.abs(sk);
        const topX1 = sk >= 0 ? x + absSk + 2 : x + 2;
        const topX2 = sk >= 0 ? x + w - 2 : x + w - absSk - 2;
        if (topX2 > topX1 + 6) {
            VfxDraw.withAlpha(g, 0.24, () => {
                g.drawLine(topX1, y + 1.2, topX2, y + 1.2, NOIR_WHITE, 1);
            });
        }
        if (w > 28 && h > 18) {
            VfxDraw.withAlpha(g, 0.1, () => {
                g.drawPath(x + 2.5, y + 2.5, skewPlatePath(w - 5, h - 5, sk * ((h - 5) / h)), undefined, {
                    strokeStyle: NOIR_WHITE,
                    lineWidth: 0.85,
                });
            });
        }
    }

    /** Spring-animated slanted Cyber-Noir Street Comic button with two-tone depth, 1px top bevel, inner hairline & 4px comic shadow. */
    private _drawNoirButton(
        g: Laya.Graphics,
        o: {
            x: number;
            y: number;
            w: number;
            h: number;
            skew?: number;
            fill: string;
            border: string;
            accentCol?: string;
            active?: boolean;
            disabled?: boolean;
            spring?: UiButtonSpring;
        }
    ): { cx: number; cy: number; scale: number } {
        const sp = o.spring ?? { hoverT: 0, pressT: 0, popT: 0, shakeT: 0 };
        const scale = 1 + sp.hoverT * 0.035 - sp.pressT * 0.045 + Math.sin(sp.popT * Math.PI) * 0.06;
        const liftY = (o.active ? -2 : 0) - sp.hoverT * 2.5 + sp.pressT * 3;
        const shakeX = Math.sin(sp.shakeT * 36) * 4.5 * sp.shakeT;
        const sw = o.w * scale;
        const sh = o.h * scale;
        const bx = o.x + (o.w - sw) * 0.5 + shakeX;
        const by = o.y + (o.h - sh) * 0.5 + liftY;
        const sk = o.skew ?? NOIR_SKEW;
        const shadowOff = Math.max(1.5, 4.5 - sp.pressT * 3);
        const path = skewPlatePath(sw, sh, sk);

        const draw = () => {
            VfxDraw.withAlpha(g, 0.94, () => {
                g.drawPath(bx + shadowOff, by + shadowOff, path, { fillStyle: NOIR_SHADOW });
            });
            const strokeCol = sp.hoverT > 0.2 ? NOIR_WHITE : o.border;
            VfxDraw.withAlpha(g, 0.94, () => {
                g.drawPath(bx, by, path, { fillStyle: o.fill }, { strokeStyle: strokeCol, lineWidth: o.active || sp.hoverT > 0.2 ? 2.2 : 1.8 });
            });
            // Two-tone depth upper band + 1px light bevel + inner hairline
            if (sh >= 20 && sw >= 26) {
                const topH = Math.max(6, sh * 0.45);
                const topSk = sk * (topH / sh);
                const topShift = sk >= 0 ? sk - topSk : 0;
                VfxDraw.withAlpha(g, 0.09 + sp.hoverT * 0.06, () => {
                    g.drawPath(bx + topShift, by, skewPlatePath(sw - Math.abs(sk - topSk), topH, topSk), { fillStyle: '#FFFFFF' });
                });
                const absSk = Math.abs(sk);
                const topX1 = sk >= 0 ? bx + absSk + 2 : bx + 2;
                const topX2 = sk >= 0 ? bx + sw - 2 : bx + sw - absSk - 2;
                if (topX2 > topX1 + 6) {
                    VfxDraw.withAlpha(g, 0.28 + sp.hoverT * 0.16, () => {
                        g.drawLine(topX1, by + 1.2, topX2, by + 1.2, NOIR_WHITE, 1);
                    });
                }
                VfxDraw.withAlpha(g, 0.11, () => {
                    g.drawPath(bx + 2.5, by + 2.5, skewPlatePath(sw - 5, sh - 5, sk * ((sh - 5) / sh)), undefined, {
                        strokeStyle: NOIR_WHITE,
                        lineWidth: 0.85,
                    });
                });
            }
            if (o.accentCol) {
                const absSk = Math.abs(sk);
                const xL = sk >= 0 ? bx + 1 : bx + absSk + 1;
                const wB = Math.max(4, sw - absSk - 2);
                g.drawRect(xL, by + sh - 3.5, wB, 3.5, o.accentCol);
            }
        };
        if (o.disabled) VfxDraw.withAlpha(g, 0.45, draw);
        else draw();
        return { cx: bx + sw * 0.5, cy: by + sh * 0.5, scale };
    }

    /** Hard-edged 0px-corner black/crimson square icon button with 4px solid comic drop-shadow. */
    private _drawNoirSquareBtn(
        g: Laya.Graphics,
        cx: number,
        cy: number,
        size: number,
        opts: { fill?: string; border?: string; spring?: UiButtonSpring } = {}
    ): { cx: number; cy: number; scale: number } {
        const sp = opts.spring ?? { hoverT: 0, pressT: 0, popT: 0, shakeT: 0 };
        const scale = 1 + sp.hoverT * 0.06 - sp.pressT * 0.06 + Math.sin(sp.popT * Math.PI) * 0.08;
        const s = size * scale;
        const x = cx - s * 0.5;
        const y = cy - s * 0.5 - sp.hoverT * 2 + sp.pressT * 2.5;
        const sh = Math.max(1.5, 4 - sp.pressT * 2.5);
        g.drawRect(x + sh, y + sh, s, s, NOIR_SHADOW);
        g.drawRect(x, y, s, s, opts.fill ?? NOIR_INK, sp.hoverT > 0.15 ? NOIR_WHITE : (opts.border ?? NOIR_CHROME), 1.8);
        VfxDraw.withAlpha(g, 0.24, () => g.drawLine(x + 2, y + 1.2, x + s - 2, y + 1.2, NOIR_WHITE, 1));
        return { cx, cy: y + s * 0.5, scale };
    }

    /** Sharp 0px-corner pitch-black & white comic keycap stamp. */
    private _drawNoirKeycap(g: Laya.Graphics, cx: number, cy: number, keyLabel: string, accentCol = NOIR_CRIMSON): void {
        const w = Math.max(18, keyLabel.length * 7 + 7);
        const h = 16;
        const x = cx - w * 0.5;
        const y = cy - h * 0.5;
        g.drawRect(x + 2, y + 2, w, h, NOIR_SHADOW);
        g.drawRect(x, y, w, h, NOIR_INK, accentCol, 1.6);
        VfxDraw.drawText(g, keyLabel, cx, cy - 5.5, 'bold 10px PingFang SC', NOIR_WHITE, 'transparent', 0);
    }

    /** Diagonal yellow-black caution-tape hazard stripes clipped cleanly within a slanted bar. */
    private _drawCautionStripes(g: Laya.Graphics, x: number, y: number, w: number, h: number, ratio: number, skew = 6): void {
        const clamped = Math.max(0, Math.min(1, ratio));
        if (clamped <= 0.005) return;
        const fillW = Math.max(12, w * clamped);
        const step = 14;
        const stripeW = 6;
        const diag = 14;
        VfxDraw.withAlpha(g, 0.34 + clamped * 0.38, () => {
            for (let ox = -diag; ox < fillW; ox += step) {
                const topX1 = Math.max(x + skew, Math.min(x + skew + fillW, x + skew + ox + diag));
                const topX2 = Math.max(x + skew, Math.min(x + skew + fillW, x + skew + ox + diag + stripeW));
                const botX1 = Math.max(x, Math.min(x + fillW, x + ox));
                const botX2 = Math.max(x, Math.min(x + fillW, x + ox + stripeW));
                if (topX2 - topX1 + (botX2 - botX1) < 1.5) continue;
                g.drawPoly(0, 0, [topX1, y, topX2, y, botX2, y + h, botX1, y + h], NOIR_AMBER);
            }
        });
    }

    /** Heavy Ruiner/Hades slanted Crimson Boss Health Bar with lag-drain trail, 50% gold diamond phase notch (◆) & attached 6px Telegraph/Stun sub-bar. */
    private _drawNoirBossBar(
        g: Laya.Graphics,
        o: {
            cx: number;
            y: number;
            w: number;
            title: string;
            hpRatio: number;
            trailRatio?: number;
            phaseNotch?: number;
            stunned?: boolean;
            accentCol?: string;
            subBarRatio?: number;
            subBarCol?: string;
            subBarLabel?: string;
        }
    ): void {
        const bx = o.cx - o.w * 0.5;
        const bh = 20;
        const barY = o.y + 18;
        const col = o.stunned ? NOIR_AMBER : (o.accentCol ?? NOIR_CRIMSON);
        const ratio = Math.max(0, Math.min(1, o.hpRatio));
        const trail = Math.max(ratio, Math.min(1, o.trailRatio ?? ratio));
        const sk = 10;

        UiIcons.drawCrown(g, o.cx - 122, o.y + 7, 7.5, col, NOIR_INK);
        VfxDraw.drawCrispText(g, o.title, o.cx + 6, o.y, 'bold 12.5px PingFang SC', o.stunned ? NOIR_AMBER : NOIR_WHITE, 'center', 0.88);

        this._drawNoirPlate(g, bx, barY, o.w, bh, { skew: sk, fill: NOIR_INK, fillAlpha: 0.94, border: o.stunned ? NOIR_AMBER : NOIR_CHROME, borderW: 2.0, shadow: 4 });

        // Lag-drain impact trail bar (120ms pause then 0.65/s drain)
        const trailW = (o.w - 14) * trail;
        if (trailW > 2 && trail > ratio + 0.004) {
            VfxDraw.withAlpha(g, 0.88, () => {
                g.drawPath(bx + 7, barY + 4, skewPlatePath(trailW, bh - 8, 6), { fillStyle: '#FEF3C7' });
            });
        }
        const innerW = (o.w - 14) * ratio;
        if (innerW > 2) {
            g.drawPath(bx + 7, barY + 4, skewPlatePath(innerW, bh - 8, 6), { fillStyle: col });
            VfxDraw.withAlpha(g, 0.34, () => {
                g.drawPath(bx + 9, barY + 4, skewPlatePath(Math.max(2, innerW - 4), 4, 3), { fillStyle: NOIR_WHITE });
            });
        }
        // 50% Gold Diamond Phase Notch (◆)
        if (o.phaseNotch && o.phaseNotch > 0.05 && o.phaseNotch < 0.95) {
            const nx = bx + 7 + (o.w - 14) * o.phaseNotch;
            g.drawLine(nx + 2.5, barY - 1, nx - 2.5, barY + bh + 1, '#FDE047', 2.0);
            g.drawPoly(nx + 1.5, barY - 4, [0, -4.4, 4.4, 0, 0, 4.4, -4.4, 0], '#FDE047', NOIR_INK, 1.1);
        }
        // Attached 6px Telegraph / Stun ×1.55 countdown sub-bar directly beneath the Boss bar!
        if (o.subBarRatio !== undefined && o.subBarRatio > 0.005) {
            const subY = barY + bh + 3;
            const subW = o.w - 28;
            const subX = o.cx - subW * 0.5;
            const subCol = o.subBarCol ?? NOIR_AMBER;
            g.drawPath(subX, subY, skewPlatePath(subW, 6, 4), { fillStyle: '#0D0916' }, { strokeStyle: NOIR_CHROME, lineWidth: 1 });
            const fillSubW = Math.max(4, (subW - 4) * Math.max(0, Math.min(1, o.subBarRatio)));
            g.drawPath(subX + 2, subY + 1, skewPlatePath(fillSubW, 4, 2.5), { fillStyle: subCol });
            if (o.subBarLabel) {
                VfxDraw.drawCrispText(g, o.subBarLabel, subX + subW + 8, subY - 3, 'bold 9.5px PingFang SC', subCol, 'left', 0.85);
            }
        }
    }

    /** Ruiner/Hades slanted parallelogram hotbar action tile (PNG icon + soul cost + crisp white keycap + bottom charge strip). */
    private _drawNoirActionTile(
        g: Laya.Graphics,
        cx: number,
        cy: number,
        key: string,
        accentCol: string,
        chargeRatio: number,
        icon: 'dash' | 'nova' | 'sentry' | 'cryo' | 'wingman',
        ready: boolean,
        spring?: UiButtonSpring,
        soulCost?: number
    ): void {
        const sp = spring ?? { hoverT: 0, pressT: 0, popT: 0, shakeT: 0 };
        const scale = 1 + sp.hoverT * 0.05 - sp.pressT * 0.05 + Math.sin(sp.popT * Math.PI) * 0.08;
        const liftY = -sp.hoverT * 2.5 + sp.pressT * 2.5;
        const shakeX = Math.sin(sp.shakeT * 36) * 4 * sp.shakeT;
        const tw = SKILL_W * scale;
        const th = HOTBAR_H * scale;
        const x = cx - tw * 0.5 + shakeX;
        const y = cy - th * 0.5 + liftY;
        const border = sp.hoverT > 0.2 ? NOIR_WHITE : ready ? NOIR_CHROME : NOIR_DIM;
        const fill = ready ? (accentCol === NOIR_AMBER ? '#1F1606' : accentCol === NOIR_CRIMSON ? '#220813' : NOIR_INK_ALT) : NOIR_INK;

        this._drawNoirPlate(g, x, y, tw, th, {
            skew: NOIR_SKEW,
            fill,
            fillAlpha: ready ? 0.94 : 0.82,
            border,
            borderW: ready ? 1.9 : 1.4,
            accentCol: ready ? accentCol : undefined,
            shadow: 4,
        });

        const cr = Math.max(0, Math.min(1, chargeRatio));
        if (cr < 0.99) {
            const bw = tw - 14;
            g.drawRect(x + 4, y + th - 6, bw, 3.5, '#1B1528');
            if (cr > 0.02) g.drawRect(x + 4, y + th - 6, bw * cr, 3.5, accentCol);
        }

        const icx = cx + shakeX;
        const icy = cy + liftY - (cr < 0.99 ? 2 : 0);
        const iconAlpha = ready ? 1 : 0.36;
        if (icon === 'dash') {
            VfxDraw.withAlpha(g, iconAlpha, () => UiIcons.drawBolt(g, icx, icy, 12.5 * scale, ready ? NOIR_WHITE : '#64748B'));
        } else if (icon === 'nova') {
            VfxDraw.withAlpha(g, iconAlpha, () => UiIcons.drawClapBurst(g, icx, icy, 13 * scale, ready ? NOIR_CRIMSON : '#64748B'));
        } else if (icon === 'sentry') {
            UiIcons.drawTurret(g, icx, icy, 13 * scale, iconAlpha);
        } else if (icon === 'cryo') {
            UiIcons.drawCryo(g, icx, icy, 13 * scale, iconAlpha);
        } else {
            UiIcons.drawWingman(g, icx, icy, 13 * scale, iconAlpha);
        }

        if (soulCost !== undefined && soulCost > 0) {
            VfxDraw.drawText(
                g,
                `${soulCost}`,
                x + 17,
                y + 3,
                'bold 9.5px PingFang SC',
                ready ? '#38BDF8' : '#64748B',
                NOIR_SHADOW,
                2
            );
        }

        this._drawNoirKeycap(g, x + tw - 11, y + th - 6, key, ready ? accentCol : NOIR_DIM);
    }

    // ==================== Minimal 4-Corner Cyber-Noir In-Game HUD ====================

    private _renderHud(): void {
        const g = this._hud.graphics;
        g.clear();
        const m = this._model;

        // Clean modal isolation: hide ALL combat HUD behind Title / Boon / Event / Clear / Pause / Result
        if (this._phase === 'title') {
            this._drawTitleModal(g);
            this._ui.drawRipples(g);
            return;
        }
        if (this._phase !== 'play') {
            if (this._phase === 'boon') this._drawBoonDraftModal(g);
            else if (this._phase === 'event') this._drawEncounterModal(g);
            else if (this._phase === 'district_clear') this._drawDistrictClearModal(g);
            else if (this._phase === 'pause') this._drawPauseModal(g);
            else if (this._phase === 'result') this._drawResultModal(g);
            this._ui.drawRipples(g);
            return;
        }

        const locHud = this._commercialPrefs.locale;

        // 1. World-Space Crisp Borderless Micro-Icons + Tethered Soul Extraction Energy Beams!
        const hasRightCombo = m.combo >= 2 || this._streakStampTimer > 0 || m.overdriveTimer > 0;
        for (let i = 0; i < m.souls.length; i++) {
            const s = m.souls[i];
            if (s.saved) continue;
            // Crackling cyan/gold energy tether from pulled soul orb to hero chest while rescuing!
            if (s.rescueProgress > 0.01) {
                const pull = s.rescueProgress * s.rescueProgress * 0.82;
                const orbWx = s.x + (m.px - s.x) * pull;
                const orbWz = s.z + (m.pz - s.z) * pull;
                const orbWy = 1.38 * (1 - pull) + 1.32 * pull;
                const pOrb = Scene3DHelper.projectToVirtualInto(this._camera, this._vp, orbWx, orbWy, orbWz, this._projScratchA);
                const pHero = Scene3DHelper.projectToVirtualInto(this._camera, this._vp, m.px, 1.32, m.pz, this._projScratchB);
                if (pOrb.visible || pHero.visible) {
                    const tdx = pHero.x - pOrb.x;
                    const tdy = pHero.y - pOrb.y;
                    const tDist = Math.hypot(tdx, tdy) || 1;
                    const tnx = -tdy / tDist;
                    const tny = tdx / tDist;
                    const pts: number[] = [pOrb.x, pOrb.y];
                    const segs = 6;
                    for (let k = 1; k < segs; k++) {
                        const f = k / segs;
                        const amp = Math.sin(f * Math.PI) * (5 + s.rescueProgress * 7);
                        const jag = Math.sin(this._time * 42 + k * 3.9 + s.id) * amp;
                        pts.push(pOrb.x + tdx * f + tnx * jag, pOrb.y + tdy * f + tny * jag);
                    }
                    pts.push(pHero.x, pHero.y);
                    const tetherCol = s.isVip ? NOIR_AMBER : '#38BDF8';
                    VfxDraw.withAlpha(g, 0.45 + s.rescueProgress * 0.35, () => g.drawLines(0, 0, pts, tetherCol, 6.2));
                    VfxDraw.withAlpha(g, 0.95, () => g.drawLines(0, 0, pts, s.isVip ? '#FEF08A' : '#E0F2FE', 2.4));
                }
            }
            const pt = Scene3DHelper.projectToVirtualInto(this._camera, this._vp, s.x, 2.35, s.z, this._projScratchA);
            const inTopHud = pt.y < 68 && (pt.x < 244 || pt.x > W - 232 || Math.abs(pt.x - W * 0.5) < 204);
            const inComboZone = hasRightCombo && pt.x > W - 148 && pt.y > H * 0.5 - 115 && pt.y < H * 0.5 + 106;
            if (pt.visible && !inTopHud && !inComboZone && pt.x > 34 && pt.x < W - 34 && pt.y > 34 && pt.y < H - 84) {
                const bob = Math.sin(this._time * 5 + s.id) * 2.8;
                const by = pt.y - 14 + bob;
                if (s.rescueProgress > 0.01) {
                    g.drawRect(pt.x - 18, pt.y + 12, 36, 5, NOIR_INK, s.isVip ? NOIR_AMBER : '#38BDF8', 1.2);
                    g.drawRect(pt.x - 17, pt.y + 13, Math.max(2, 34 * Math.min(1, s.rescueProgress)), 3, s.isVip ? NOIR_AMBER : '#38BDF8');
                }
                if (s.isVip) {
                    UiIcons.drawCrown(g, pt.x, by - 4, 9.5, NOIR_AMBER, NOIR_INK);
                    VfxDraw.drawText(g, '×1.8', pt.x, by + 7, 'bold 11px PingFang SC', NOIR_AMBER, NOIR_SHADOW, 2.6);
                } else {
                    this._drawSoulBadge(g, pt.x, by, 9, '#38BDF8', '#E0F2FE', NOIR_INK);
                }
            } else if (!inTopHud && !inComboZone) {
                // Off-screen directional soul beacon: cleanly sidesteps the right-side combo/spree stamp & adds a directional chevron arrow!
                let cx = Math.max(28, Math.min(W - 28, pt.x));
                let cy = Math.max(70, Math.min(H - 86, pt.y));
                if (hasRightCombo && cx > W - 148 && cy > H * 0.5 - 122 && cy < H * 0.5 + 110) {
                    cy = cy < H * 0.5 - 20 ? H * 0.5 - 128 : H * 0.5 + 116;
                }
                const ang = Math.atan2(pt.y - cy, pt.x - cx);
                const ax = cx + Math.cos(ang) * 14;
                const ay = cy + Math.sin(ang) * 14;
                const pCos = Math.cos(ang);
                const pSin = Math.sin(ang);
                const arrCol = s.isVip ? NOIR_AMBER : '#38BDF8';
                VfxDraw.withAlpha(g, 0.92, () => {
                    g.drawPoly(
                        0,
                        0,
                        [
                            ax + pCos * 5,
                            ay + pSin * 5,
                            ax - pCos * 3 - pSin * 5,
                            ay - pSin * 3 + pCos * 5,
                            ax - pCos * 3 + pSin * 5,
                            ay - pSin * 3 - pCos * 5,
                        ],
                        arrCol,
                        NOIR_INK,
                        1.4
                    );
                    if (s.isVip) UiIcons.drawCrown(g, cx, cy, 8.2, NOIR_AMBER, NOIR_INK);
                    else this._drawSoulBadge(g, cx, cy, 7.8, '#38BDF8', '#E0F2FE', NOIR_INK);
                });
            }
        }

        // Extraction / Holdout world icon badge (clean slanted tag, no double circles)
        if (m.extractionOpen && !m.overtimeActive) {
            const ep = Scene3DHelper.projectToVirtualInto(this._camera, this._vp, ZR_EXTRACT_X, 1.4, ZR_EXTRACT_Z, this._projScratchA);
            if (ep.visible) {
                this._drawNoirPlate(g, ep.x - 36, ep.y - 13, 72, 24, { skew: 6, fill: '#052E16', border: '#4ADE80', borderW: 1.8, shadow: 3 });
                UiIcons.drawFlag(g, ep.x - 16, ep.y - 1, 7, '#4ADE80');
                VfxDraw.drawText(g, m.extractProgress > 0.01 ? `${Math.round(m.extractProgress * 100)}%` : 'GO', ep.x + 12, ep.y - 7, 'bold 11.5px PingFang SC', '#86EFAC', 'transparent', 0);
            }
        } else if (m.activeMission === 'holdout' && m.holdoutProgress < 1) {
            const hp = Scene3DHelper.projectToVirtualInto(this._camera, this._vp, ZR_EXTRACT_X, 1.4, ZR_EXTRACT_Z, this._projScratchA);
            if (hp.visible) {
                this._drawNoirPlate(g, hp.x - 38, hp.y - 13, 76, 24, { skew: 6, fill: NOIR_INK, border: NOIR_AMBER, borderW: 1.8, shadow: 3 });
                UiIcons.drawFlag(g, hp.x - 17, hp.y - 1, 7, NOIR_AMBER);
                VfxDraw.drawText(g, `${Math.round(m.holdoutProgress * 100)}%`, hp.x + 12, hp.y - 7, 'bold 11.5px PingFang SC', NOIR_AMBER, 'transparent', 0);
            }
        }

        // Blood Hives minimal world HP bar
        for (let hi = 0; hi < m.hives.length; hi++) {
            const hv = m.hives[hi];
            if (!hv.alive) continue;
            const pt = Scene3DHelper.projectToVirtualInto(this._camera, this._vp, hv.x, 3.25, hv.z, this._projScratchA);
            if (pt.visible && pt.x > 36 && pt.x < W - 36 && pt.y > 46 && pt.y < H - 80) {
                const bw = 48;
                const ratio = Math.max(0, hv.hp / Math.max(1, hv.maxHp));
                UiIcons.drawTarget(g, pt.x, pt.y - 12, 7.5, NOIR_CRIMSON);
                g.drawRect(pt.x - bw * 0.5 - 1, pt.y, bw + 2, 6, NOIR_INK);
                if (ratio > 0) g.drawRect(pt.x - bw * 0.5, pt.y + 1, Math.max(3, bw * ratio), 4, NOIR_CRIMSON);
            }
        }

        // Diegetic Micro HP Bars above damaged zombies & elites
        for (let i = 0; i < m.zombies.length; i++) {
            const z = m.zombies[i];
            if (!z.alive) continue;
            const isElite = z.kind === 'brute' || z.kind === 'shield' || z.kind === 'bomber' || z.kind === 'spitter' || z.kind === 'howler';
            if (!isElite && z.hp >= z.maxHp) continue;
            const headY = z.kind === 'brute' ? 2.7 : 2.15;
            const zp = Scene3DHelper.projectToVirtualInto(this._camera, this._vp, z.x, headY, z.z, this._projScratchA);
            if (!zp.visible || zp.x < 30 || zp.x > W - 30 || zp.y < 64 || zp.y > H - 72) continue;
            const bw = isElite ? 38 : 28;
            const bh = isElite ? 5 : 3.8;
            const ratio = Math.max(0, Math.min(1, z.hp / Math.max(1, z.maxHp)));
            const barCol =
                z.flashTimer > 0
                    ? NOIR_WHITE
                    : z.kind === 'brute'
                      ? '#C084FC'
                      : z.kind === 'bomber'
                        ? '#FB923C'
                        : z.kind === 'shield'
                          ? '#60A5FA'
                          : z.kind === 'spitter'
                            ? '#84CC16'
                            : NOIR_CRIMSON;
            g.drawRect(zp.x - bw * 0.5 - 1, zp.y - 1, bw + 2, bh + 2, NOIR_INK);
            if (ratio > 0) g.drawRect(zp.x - bw * 0.5, zp.y, Math.max(2, bw * ratio), bh, barCol);
        }

        // Duckov Acoustic/LOS Enemy Alert Ping ("!") above newly alerted threats
        for (let i = 0; i < m.zombies.length; i++) {
            const z = m.zombies[i];
            if (!z.alive || (z.alertPingTimer ?? 0) <= 0) continue;
            const headY = z.kind === 'brute' ? 3.1 : 2.52;
            const ap = Scene3DHelper.projectToVirtualInto(this._camera, this._vp, z.x, headY, z.z, this._projScratchA);
            if (!ap.visible || ap.x < 28 || ap.x > W - 28 || ap.y < 58 || ap.y > H - 76) continue;
            const p = Math.min(1, (z.alertPingTimer ?? 0) / 0.85);
            const popY = (1 - Math.min(1, (1 - p) * 5)) * 6;
            VfxDraw.withAlpha(g, Math.min(1, p * 2.4), () => {
                this._drawNoirPlate(g, ap.x - 10, ap.y - 18 - popY, 20, 20, {
                    skew: 3,
                    fill: NOIR_CRIMSON,
                    border: NOIR_AMBER,
                    borderW: 1.5,
                    shadow: 2,
                });
                VfxDraw.drawCrispText(g, '!', ap.x, ap.y - 15 - popY, 'bold 13px PingFang SC', NOIR_WHITE, 'center', 0.9);
            });
        }

        // 3D Tactical Extraction Loot Bag World Tags (+28c / +55c / +110c)
        for (let i = 0; i < m.lootDrops.length; i++) {
            const ld = m.lootDrops[i];
            if (ld.collected) continue;
            const lp = Scene3DHelper.projectToVirtualInto(this._camera, this._vp, ld.x, 1.75, ld.z, this._projScratchA);
            if (!lp.visible || lp.x < 34 || lp.x > W - 34 || lp.y < 60 || lp.y > H - 84) continue;
            const lCol = ld.tier === 'relic' ? '#E879F9' : ld.tier === 'mod' ? NOIR_AMBER : '#38BDF8';
            const bob = Math.sin(this._time * 5.2 + ld.id) * 2.5;
            this._drawNoirPlate(g, lp.x - 28, lp.y - 12 + bob, 56, 20, {
                skew: 4,
                fill: NOIR_INK,
                fillAlpha: 0.9,
                border: lCol,
                borderW: 1.5,
                shadow: 2,
            });
            VfxDraw.drawCrispText(g, `+${ld.credits}c`, lp.x + 1, lp.y - 8 + bob, 'bold 10.5px PingFang SC', lCol, 'center', 0.85);
        }

        // Hero-Attached Diegetic Active Reload Sweet-Spot Bar (crystal clear on desktop & mobile!)
        if (m.reloading) {
            const hpTop = Scene3DHelper.projectToVirtualInto(this._camera, this._vp, m.px, 2.55, m.pz, this._projScratchA);
            if (hpTop.visible && hpTop.x > 40 && hpTop.x < W - 40 && hpTop.y > 56 && hpTop.y < H - 86) {
                const rw = 64;
                const rh = 8;
                const rx = hpTop.x - rw * 0.5;
                const ry = hpTop.y - 12;
                const inSweet = !m.activeReloadAttempted && m.reloadProgress >= ZR_ACTIVE_RELOAD_MIN && m.reloadProgress <= ZR_ACTIVE_RELOAD_MAX;
                g.drawRect(rx - 2, ry - 2, rw + 4, rh + 4, NOIR_INK, inSweet ? NOIR_AMBER : NOIR_CHROME, 1.5);
                g.drawRect(rx, ry, rw, rh, '#151022');
                // Gold Sweet-Spot window [54%..78%]
                if (!m.activeReloadAttempted) {
                    const swX = rx + rw * ZR_ACTIVE_RELOAD_MIN;
                    const swW = rw * (ZR_ACTIVE_RELOAD_MAX - ZR_ACTIVE_RELOAD_MIN);
                    g.drawRect(swX, ry, swW, rh, inSweet ? '#FDE047' : '#CA8A04');
                }
                // Progress fill + sharp cursor needle
                g.drawRect(rx, ry + 1, Math.max(2, rw * m.reloadProgress), rh - 2, inSweet ? '#FEF08A' : '#38BDF8');
                const cxNeedle = rx + rw * m.reloadProgress;
                g.drawRect(cxNeedle - 1.5, ry - 3, 3, rh + 6, NOIR_WHITE, NOIR_INK, 0.8);
                VfxDraw.drawCrispText(
                    g,
                    inSweet ? '[R] ⚡' : 'RELOAD',
                    hpTop.x,
                    ry - 15,
                    'bold 10px PingFang SC',
                    inSweet ? NOIR_AMBER : '#CBD5E1',
                    'center',
                    0.9
                );
            }
        }

        // Jagged Chain-Lightning Arcs (crisp jagged bolt lines, no big endpoint glow blobs)
        for (let i = 0; i < MAX_ARC_BOLTS; i++) {
            const ab = this._arcBolts[i];
            if (!ab.active) continue;
            const p1 = Scene3DHelper.projectToVirtualInto(this._camera, this._vp, ab.x1, 1.32, ab.z1, this._projScratchA);
            const p2 = Scene3DHelper.projectToVirtualInto(this._camera, this._vp, ab.x2, 1.32, ab.z2, this._projScratchB);
            if (!p1.visible && !p2.visible) continue;
            const alpha = Math.min(1, (ab.life / ab.maxLife) * 1.6);
            const dx = p2.x - p1.x;
            const dy = p2.y - p1.y;
            const dist = Math.hypot(dx, dy) || 1;
            const nx = -dy / dist;
            const ny = dx / dist;
            const pts: number[] = [p1.x, p1.y];
            const segs = 5;
            for (let k = 1; k < segs; k++) {
                const t = k / segs;
                const jag = Math.sin(ab.seed + k * 4.7 + this._time * 48) * Math.min(16, dist * 0.15);
                pts.push(p1.x + dx * t + nx * jag, p1.y + dy * t + ny * jag);
            }
            pts.push(p2.x, p2.y);
            VfxDraw.withAlpha(g, alpha * 0.48, () => g.drawLines(0, 0, pts, '#22D3EE', 5.5));
            VfxDraw.withAlpha(g, alpha, () => g.drawLines(0, 0, pts, '#ECFEFF', 2.4));
        }

        // Cryo-Beam Piercing Twin-Beam Flash Tracers & Arc-Taser Twin-Prong Electric Discharge!
        for (let i = 0; i < MAX_BEAM_TRACERS; i++) {
            const bt = this._beamTracers[i];
            if (!bt.active) continue;
            const p1 = Scene3DHelper.projectToVirtualInto(this._camera, this._vp, bt.x1, 1.32, bt.z1, this._projScratchA);
            const p2 = Scene3DHelper.projectToVirtualInto(this._camera, this._vp, bt.x2, 1.32, bt.z2, this._projScratchB);
            if (!p1.visible && !p2.visible) continue;
            const alpha = Math.min(1, (bt.life / bt.maxLife) * 1.45);
            if (bt.kind === 'cryo') {
                VfxDraw.withAlpha(g, alpha * 0.42, () => g.drawLine(p1.x, p1.y, p2.x, p2.y, '#38BDF8', 7.2 * alpha));
                VfxDraw.withAlpha(g, alpha * 0.95, () => g.drawLine(p1.x, p1.y, p2.x, p2.y, '#ECFEFF', 2.6 * alpha));
                // Tiny crystalline frost ticks along the piercing beam!
                const bdx = p2.x - p1.x;
                const bdy = p2.y - p1.y;
                const bLen = Math.hypot(bdx, bdy) || 1;
                const bnx = (-bdy / bLen) * 5;
                const bny = (bdx / bLen) * 5;
                VfxDraw.withAlpha(g, alpha * 0.72, () => {
                    for (let k = 1; k <= 3; k++) {
                        const f = k * 0.25;
                        const mx = p1.x + bdx * f;
                        const my = p1.y + bdy * f;
                        g.drawLine(mx - bnx, my - bny, mx + bnx, my + bny, '#67E8F9', 1.6);
                    }
                });
            } else {
                const dx = p2.x - p1.x;
                const dy = p2.y - p1.y;
                const dist = Math.hypot(dx, dy) || 1;
                const nx = -dy / dist;
                const ny = dx / dist;
                const jag = Math.sin(this._time * 75 + i * 2.7) * 7.5;
                const pts = [p1.x, p1.y, p1.x + dx * 0.5 + nx * jag, p1.y + dy * 0.5 + ny * jag, p2.x, p2.y];
                VfxDraw.withAlpha(g, alpha * 0.55, () => g.drawLines(0, 0, pts, '#22D3EE', 4.6));
                VfxDraw.withAlpha(g, alpha, () => g.drawLines(0, 0, pts, '#FFFFFF', 2.0));
            }
        }

        // Void Chakram Distinct Spinning Crescent Slash Glints!
        if (m.weaponId === 'void_chakram') {
            for (let i = 0; i < m.bullets.length; i++) {
                const b = m.bullets[i];
                if (!b.active) continue;
                const bp = Scene3DHelper.projectToVirtualInto(this._camera, this._vp, b.x, 1.36, b.z, this._projScratchA);
                if (!bp.visible || bp.x < 12 || bp.x > W - 12 || bp.y < 12 || bp.y > H - 12) continue;
                const r = b.crit ? 15 : 11.5;
                const a0 = this._time * 18 + b.id * 1.7;
                const p0x = bp.x + Math.cos(a0) * r;
                const p0y = bp.y + Math.sin(a0) * r * 0.72;
                const p1x = bp.x + Math.cos(a0 + 1.1) * r;
                const p1y = bp.y + Math.sin(a0 + 1.1) * r * 0.72;
                const p2x = bp.x + Math.cos(a0 + Math.PI) * r;
                const p2y = bp.y + Math.sin(a0 + Math.PI) * r * 0.72;
                const p3x = bp.x + Math.cos(a0 + Math.PI + 1.1) * r;
                const p3y = bp.y + Math.sin(a0 + Math.PI + 1.1) * r * 0.72;
                VfxDraw.withAlpha(g, 0.88, () => {
                    g.drawLine(p0x, p0y, p1x, p1y, b.crit ? NOIR_AMBER : '#E879F9', 2.6);
                    g.drawLine(p2x, p2y, p3x, p3y, '#FFFFFF', 2.0);
                });
            }
        }

        // Clean borderless bouncing micro-icons over EMP Pylons, Fuse Generators & Air-Drop Crate (zero heavy square frames!)
        for (let i = 0; i < m.empPylons.length; i++) {
            const emp = m.empPylons[i];
            const pt = Scene3DHelper.projectToVirtualInto(this._camera, this._vp, emp.x, 2.7, emp.z, this._projScratchA);
            if (!pt.visible || pt.x < 24 || pt.x > W - 24 || pt.y < 60 || pt.y > H - 76) continue;
            const ready = emp.cooldown <= 0;
            const bob = ready ? Math.sin(this._time * 5.2 + emp.id) * 2.4 : 0;
            VfxDraw.withAlpha(g, ready ? 0.94 : 0.34, () => {
                UiIcons.drawBolt(g, pt.x, pt.y + bob, ready ? 8.2 : 6.4, ready ? '#38BDF8' : '#64748B');
            });
            if (emp.chargeProgress > 0.02) {
                g.drawRect(pt.x - 14, pt.y + 13, 28, 4, NOIR_INK);
                g.drawRect(pt.x - 14, pt.y + 13, Math.max(2, 28 * emp.chargeProgress), 4, '#22D3EE');
            }
        }
        for (let i = 0; i < m.generators.length; i++) {
            const gen = m.generators[i];
            if (gen.hacked) continue;
            const pt = Scene3DHelper.projectToVirtualInto(this._camera, this._vp, gen.x, 2.1, gen.z, this._projScratchA);
            if (!pt.visible || pt.x < 24 || pt.x > W - 24 || pt.y < 60 || pt.y > H - 76) continue;
            const bob = Math.sin(this._time * 4.8 + gen.id) * 2.4;
            VfxDraw.withAlpha(g, 0.94, () => {
                UiIcons.drawWrench(g, pt.x, pt.y + bob, 8, NOIR_AMBER);
            });
            if (gen.progress > 0.02) {
                g.drawRect(pt.x - 18, pt.y + 14, 36, 5, NOIR_INK);
                g.drawRect(pt.x - 17, pt.y + 15, Math.max(3, 34 * gen.progress), 3, NOIR_AMBER);
            }
        }
        if (m.supplyCrate.active) {
            const pt = Scene3DHelper.projectToVirtualInto(this._camera, this._vp, m.supplyCrate.x, 2.2, m.supplyCrate.z, this._projScratchA);
            if (pt.visible && pt.x > 24 && pt.x < W - 24 && pt.y > 60 && pt.y < H - 76) {
                const bob = Math.sin(this._time * 5.6) * 2.6;
                UiIcons.drawBolt(g, pt.x, pt.y + bob, 8.8, NOIR_AMBER);
                if (m.supplyCrate.captureProgress > 0.02) {
                    g.drawRect(pt.x - 18, pt.y + 14, 36, 5, NOIR_INK);
                    g.drawRect(pt.x - 17, pt.y + 15, Math.max(3, 34 * m.supplyCrate.captureProgress), 3, '#4ADE80');
                }
            }
        }

        // Compact world distance stamp for Ghost / Intel Tape (zero top-center stacking)
        if (this._socialGhostActivePos.active && this._socialGhostLabel) {
            const gp = Scene3DHelper.projectToVirtualInto(
                this._camera,
                this._vp,
                this._socialGhostActivePos.x,
                this._socialGhostActivePos.y,
                this._socialGhostActivePos.z,
                this._projScratchA
            );
            if (gp.visible && gp.x > 42 && gp.x < W - 42 && gp.y > 64 && gp.y < H - 76) {
                const gDist = Math.round(Math.hypot(this._socialGhostActivePos.x - m.px, this._socialGhostActivePos.z - m.pz));
                VfxDraw.drawText(g, `${gDist}m`, gp.x, gp.y - 14, 'bold 10.5px PingFang SC', '#67E8F9', NOIR_SHADOW, 2.5);
            }
        }
        if (m.intelTape && !m.intelTape.collected) {
            const tp = Scene3DHelper.projectToVirtualInto(this._camera, this._vp, m.intelTape.x, 2.5, m.intelTape.z, this._projScratchA);
            if (tp.visible && tp.x > 40 && tp.x < W - 40 && tp.y > 64 && tp.y < H - 76) {
                const bob = Math.sin(this._time * 5.0) * 2.4;
                UiIcons.drawStar(g, tp.x, tp.y + bob, 7.8, true, NOIR_INK, NOIR_AMBER);
            }
        }

        // 2. Layered Hit & Kill Popups (Comic Starbursts)
        for (let i = 0; i < MAX_STARBURST_POOL; i++) {
            const sb = this._starbursts[i];
            if (!sb.active) continue;
            const pt = Scene3DHelper.projectToVirtualInto(this._camera, this._vp, sb.wx, sb.wy, sb.wz, this._projScratchA);
            if (!pt.visible) continue;
            const p = sb.life / sb.maxLife;
            const alpha = Math.min(1, p * 2.4);
            const pop = p > 0.78 ? 1 + (p - 0.78) * 2.1 : 1;
            VfxDraw.withAlpha(g, alpha, () => {
                if (!sb.isTextTag) {
                    if (sb.crit || sb.kill) {
                        const r = (sb.crit ? 21 : 17) * pop;
                        this._drawStarburstPolygon(
                            g,
                            pt.x,
                            pt.y,
                            r,
                            r * 0.54,
                            sb.crit ? 9 : 7,
                            sb.crit ? NOIR_AMBER : NOIR_CRIMSON,
                            NOIR_INK,
                            2,
                            i * 0.5
                        );
                        VfxDraw.drawText(
                            g,
                            sb.text,
                            pt.x,
                            pt.y - (sb.crit ? 10 : 8),
                            sb.crit ? 'bold 16px PingFang SC' : 'bold 14.5px PingFang SC',
                            NOIR_WHITE,
                            NOIR_INK,
                            2.6
                        );
                    } else {
                        VfxDraw.drawText(g, sb.text, pt.x, pt.y - 8, 'bold 14px PingFang SC', NOIR_WHITE, NOIR_INK, 2.8);
                    }
                } else {
                    VfxDraw.drawText(g, sb.text, pt.x, pt.y, 'bold 15px PingFang SC', sb.color, NOIR_SHADOW, 3);
                }
            });
        }

        // Neon Overdrive Electric Gold-Cyan Corner Pulse Vignette (strictly corners & perimeter — never obscures center!)
        if (m.overdriveTimer > 0) {
            const odFade = Math.min(1, m.overdriveTimer * 2.2);
            const odPulse = 0.5 + 0.5 * Math.sin(this._time * 11.5);
            const odAltPulse = 0.5 + 0.5 * Math.sin(this._time * 11.5 + Math.PI);
            const edgeBase = (0.11 + odPulse * 0.08) * odFade;
            for (let k = 0; k < 3; k++) {
                const band = 5 + k * 8;
                const col = k === 0 ? '#FACC15' : k === 1 ? '#22D3EE' : '#38BDF8';
                const layerAlpha = edgeBase * (0.48 - k * 0.13);
                VfxDraw.withAlpha(g, layerAlpha, () => {
                    g.drawRect(0, 0, band, H, col);
                    g.drawRect(W - band, 0, band, H, col);
                    g.drawRect(0, 0, W, band * 0.52, col);
                    g.drawRect(0, H - band * 0.52, W, band * 0.52, col);
                });
            }
            const cornerScale = 1 + odPulse * 0.14;
            for (let layer = 0; layer < 3; layer++) {
                const cw = (112 - layer * 30) * cornerScale;
                const ch = (74 - layer * 20) * cornerScale;
                const cCol = layer === 2 ? '#FACC15' : layer === 1 ? '#22D3EE' : '#38BDF8';
                const cAlpha = (0.075 + layer * 0.045 + (layer === 2 ? odPulse : odAltPulse) * 0.05) * odFade;
                VfxDraw.withAlpha(g, cAlpha, () => {
                    g.drawPoly(0, 0, [0, 0, cw, 0, 0, ch], cCol);
                    g.drawPoly(0, 0, [W, 0, W - cw, 0, W, ch], cCol);
                    g.drawPoly(0, 0, [0, H, cw, H, 0, H - ch], cCol);
                    g.drawPoly(0, 0, [W, H, W - cw, H, W, H - ch], cCol);
                });
            }
            const bLen = 46 + odPulse * 14;
            const bCol = odPulse > 0.5 ? '#FACC15' : '#22D3EE';
            VfxDraw.withAlpha(g, (0.42 + odPulse * 0.34) * odFade, () => {
                g.drawLines(0, 0, [6, 6 + bLen * 0.65, 6, 6, 6 + bLen, 6], bCol, 2.2);
                g.drawLines(0, 0, [W - 6 - bLen, 6, W - 6, 6, W - 6, 6 + bLen * 0.65], bCol, 2.2);
                g.drawLines(0, 0, [6, H - 6 - bLen * 0.65, 6, H - 6, 6 + bLen, H - 6], bCol, 2.2);
                g.drawLines(0, 0, [W - 6 - bLen, H - 6, W - 6, H - 6, W - 6, H - 6 - bLen * 0.65], bCol, 2.2);
            });
        }

        // Directional Screen-Edge Threat Glow (replaces full-4-edge crimson hurt box!) + Hero Threat Arcs
        const hpRatio = m.hp / Math.max(1, m.maxHp);
        const lowHpEdge = hpRatio <= ZR_LOW_HP_PULSE_RATIO;
        this._edgeGlowArcs.length = 0;
        if (this._dmgArcs.arcs.length > 0) {
            const heroPt = Scene3DHelper.projectToVirtualInto(this._camera, this._vp, m.px, 1.2, m.pz, this._projScratchA);
            for (let ai = 0; ai < this._dmgArcs.arcs.length; ai++) {
                const arc = this._dmgArcs.arcs[ai];
                const alpha = Math.max(0, arc.life / arc.maxLife) * 0.9;
                const srcPt = Scene3DHelper.projectToVirtualInto(
                    this._camera,
                    this._vp,
                    m.px + Math.sin(arc.angleRad) * 4.0,
                    1.2,
                    m.pz + Math.cos(arc.angleRad) * 4.0,
                    this._projScratchB
                );
                const centerA = heroPt.visible && srcPt.visible
                    ? Math.atan2(srcPt.y - heroPt.y, srcPt.x - heroPt.x)
                    : -Math.PI * 0.5 + arc.angleRad;
                this._edgeGlowArcs.push({ angleRad: centerA, life: arc.life, maxLife: arc.maxLife, intensity: 1.0 });
                if (heroPt.visible) {
                    const arcR = 62;
                    const arcPts: number[] = [];
                    for (let k = -4; k <= 4; k++) {
                        const a = centerA + (k / 4) * 0.5;
                        arcPts.push(heroPt.x + Math.cos(a) * arcR, heroPt.y + Math.sin(a) * arcR * 0.8);
                    }
                    VfxDraw.withAlpha(g, alpha, () => g.drawLines(0, 0, arcPts, NOIR_CRIMSON, 6.5));
                }
            }
        }
        UiKit.drawEdgeThreatGlow(g, W, H, this._edgeGlowArcs, hpRatio, this._time);

        // ==================== CORNER 1: TOP-LEFT — Slanted Obsidian-Gunmetal HP Slash Bar + Tiny Boon Row ====================
        const hpBorder = lowHpEdge ? NOIR_AMBER : NOIR_CHROME;
        this._drawNoirPlate(g, 20, 16, 212, 36, {
            skew: NOIR_SKEW,
            fill: NOIR_INK,
            fillAlpha: 0.92,
            border: hpBorder,
            borderW: 1.9,
            accentCol: lowHpEdge ? NOIR_AMBER : NOIR_CRIMSON,
            shadow: 4,
        });
        UiIcons.drawShield(g, 43, 34, 9.5, lowHpEdge ? NOIR_AMBER : NOIR_CRIMSON, NOIR_INK);
        UiKit.drawSegmentedBar(
            g,
            60,
            27,
            116,
            14,
            m.hp / Math.max(1, m.maxHp),
            this._hpTrail,
            5,
            6,
            lowHpEdge ? NOIR_AMBER : NOIR_CRIMSON,
            NOIR_WHITE,
            '#1D1326'
        );
        VfxDraw.drawText(g, `${Math.ceil(m.hp)}`, 200, 25, 'bold 17px PingFang SC', NOIR_WHITE, NOIR_SHADOW, 2.5);

        // Slim Tactical Stamina Bar tucked cleanly beneath HP plate (Shift Sprint / Dash economy)
        const stamRatio = Math.max(0, Math.min(1, m.stamina / Math.max(1, m.maxStamina)));
        const stamCol = m.sprinting ? NOIR_AMBER : stamRatio < 0.22 ? NOIR_CRIMSON : '#38BDF8';
        this._drawNoirPlate(g, 20, 55, 212, 10, {
            skew: 5,
            fill: NOIR_INK,
            fillAlpha: 0.9,
            border: m.sprinting ? NOIR_AMBER : NOIR_CHROME,
            borderW: 1.2,
            shadow: 2,
        });
        g.drawRect(27, 57.5, 194, 5, '#130F21');
        if (stamRatio > 0.01) {
            g.drawRect(27, 57.5, Math.max(3, 194 * stamRatio), 5, stamCol);
        }

        if (this._settings.showFps) {
            const fpsVal = Math.max(1, Math.round(this._fpsSmooth));
            const fpsCol = fpsVal >= 50 ? '#4ADE80' : fpsVal >= 30 ? NOIR_AMBER : NOIR_CRIMSON;
            this._drawNoirPlate(g, 240, 20, 62, 26, { skew: 5, fill: NOIR_INK, border: NOIR_DIM, borderW: 1.4, shadow: 3 });
            VfxDraw.drawText(g, `${fpsVal}`, 271, 26, 'bold 12px PingFang SC', fpsCol, 'transparent', 0);
        }

        // Single compact active Boon icon row (NO blue boxes, max 1 clean row)
        let bSlot = 0;
        for (let i = 0; i < ZR_BOONS.length && bSlot < 8; i++) {
            const bs = ZR_BOONS[i];
            const st = m.getBoonStacks(bs.id);
            if (st <= 0) continue;
            const bx = 20 + bSlot * 30;
            const by = 70;
            this._drawNoirPlate(g, bx, by, 26, 24, { skew: 4, fill: NOIR_INK, border: bs.color, borderW: 1.5, shadow: 2 });
            this._drawArchetypeIcon(g, bs.archetype, bx + 13, by + 12, 6.5, bs.color);
            if (st > 1) {
                VfxDraw.drawText(g, `${st}`, bx + 23, by + 13, 'bold 9.5px PingFang SC', NOIR_AMBER, NOIR_SHADOW, 2);
            }
            bSlot++;
        }
        // Firing Range ONLY (or manual [H] DPS toggle): compact telemetry & lab controls
        const leftPanelY = bSlot > 0 ? 102 : 72;
        this._rangeToolbarBaseY = leftPanelY + 148;
        if (m.rangeMode || this._showDpsHud) {
            this._drawDpsTelemetryPanel(g, leftPanelY);
        }
        if (m.rangeMode) {
            this._drawRangeToolbar(g);
        }

        // ==================== CORNER 2: TOP-CENTER — Strictly Clean Status & Boss Telemetry ====================
        const minsHud = Math.floor(m.timeLeft / 60);
        const secsHud = Math.floor(m.timeLeft % 60);
        const timeStrHud = m.rangeMode ? '∞' : `${minsHud}:${String(secsHud).padStart(2, '0')}`;
        const collPctHud = Math.round(m.collateralPercent);
        const collLimitHud = m.getCollateralLimit();
        const collRatioHud = Math.max(0, Math.min(1, collPctHud / Math.max(1, collLimitHud)));
        const collColorHud = collPctHud >= collLimitHud * 0.65 ? NOIR_CRIMSON : collPctHud > 0 ? NOIR_AMBER : '#CBD5E1';
        const distBadgeHud = m.rangeMode
            ? 'LAB'
            : m.bossRushMode
              ? `R${m.bossRushRound + 1}/3`
              : m.trueEndingMode
                ? 'ZERO'
                : m.weeklyCupMode
                  ? 'CUP'
                  : m.customMode
                    ? 'MOD'
                    : m.endlessMode
                      ? `∞D${m.endlessDistrict}`
                      : `D${m.districtIndex + 1}`;
        const distColHud =
            m.rangeMode || m.weeklyCupMode || m.customMode
                ? NOIR_AMBER
                : m.trueEndingMode
                  ? '#38BDF8'
                  : m.endlessMode
                    ? BIOME_META[m.activeBiome].accent
                    : NOIR_WHITE;

        let centerBelowY = 60;
        if (m.boss && m.boss.alive) {
            const b = m.boss;
            const bTitle = locName(locHud, ZR_EN_MAP, b.variant, b.name);
            const ratio = Math.max(0, b.hp / b.maxHp);
            const hasSubBar =
                b.state === 'stunned' ||
                b.state === 'charge_telegraph' ||
                b.state === 'slam_telegraph' ||
                b.state === 'charging';
            const subRatio = hasSubBar
                ? b.state === 'stunned' || b.state === 'charging'
                    ? Math.max(0, Math.min(1, b.stateTimer / Math.max(0.1, b.stateMaxTimer || 1)))
                    : Math.max(0, Math.min(1, 1 - b.stateTimer / Math.max(0.1, b.stateMaxTimer || 1)))
                : 0;
            const subCol =
                b.state === 'stunned'
                    ? '#FACC15'
                    : b.state === 'slam_telegraph'
                      ? '#FF1E56'
                      : '#FB923C';
            const subLbl =
                b.state === 'stunned'
                    ? '×1.55'
                    : b.state === 'slam_telegraph'
                      ? 'SLAM'
                      : b.state === 'charge_telegraph'
                        ? 'CHARGE'
                        : b.state === 'charging'
                          ? 'RUSH'
                          : undefined;
            this._drawNoirBossBar(g, {
                cx: W * 0.5,
                y: 12,
                w: 380,
                title: b.state === 'stunned' ? `${bTitle} · ×1.55` : `${bTitle} · P${b.phase}`,
                hpRatio: ratio,
                trailRatio: this._bossHpTrail,
                phaseNotch: 0.5,
                stunned: b.state === 'stunned',
                accentCol: b.phase === 2 ? NOIR_AMBER : NOIR_CRIMSON,
                subBarRatio: hasSubBar ? subRatio : undefined,
                subBarCol: subCol,
                subBarLabel: subLbl,
            });
            // Compact inline strip directly beneath Boss HP Bar (and attached 6px Telegraph/Stun sub-bar!)
            const subW = 248;
            const subH = 24;
            const subX = Math.round(W * 0.5 - subW * 0.5);
            const subY = hasSubBar ? 62 : 55;
            this._drawNoirPlate(g, subX, subY, subW, subH, {
                skew: 6,
                fill: NOIR_INK,
                fillAlpha: 0.9,
                border: m.overtimeActive ? NOIR_AMBER : NOIR_CHROME,
                borderW: 1.6,
                shadow: 3,
            });
            if (collPctHud > 0) {
                this._drawCautionStripes(g, subX + 158, subY + 2, 82, subH - 4, Math.max(0.32, collRatioHud), 5);
            }
            g.drawLine(subX + 60, subY + 4, subX + 55, subY + subH - 4, NOIR_DIM, 1.3);
            g.drawLine(subX + 158, subY + 4, subX + 153, subY + subH - 4, NOIR_DIM, 1.3);
            VfxDraw.drawText(g, distBadgeHud, subX + 32, subY + 5, 'bold 11.5px PingFang SC', distColHud, NOIR_SHADOW, 1.8);
            const timeColB = m.overtimeActive ? NOIR_AMBER : m.timeLeft < 15 ? NOIR_CRIMSON : NOIR_WHITE;
            UiIcons.drawClock(g, subX + 78, subY + 12, 6.8, timeColB);
            VfxDraw.drawText(g, timeStrHud, subX + 114, subY + 5, 'bold 12.5px PingFang SC', timeColB, 'transparent', 0);
            UiIcons.drawWarningTri(g, subX + 176, subY + 12, 6.8, collColorHud);
            const collLabelB = collLimitHud < 100 ? `${collPctHud}/${collLimitHud}` : `${collPctHud}%`;
            VfxDraw.drawText(g, collLabelB, subX + 212, subY + 5, 'bold 12px PingFang SC', collColorHud, NOIR_SHADOW, 1.8);
            centerBelowY = subY + subH + 6;
        } else {
            // Strictly ONE Crisp Single-Row Slanted Noir Ticket: Mode/District | Objective | Clock | Collateral Risk!
            const saved = m.getSavedSoulCount();
            const target = m.getTargetSoulCount();
            const distBadge = m.bossRushMode ? 'BOSS' : distBadgeHud;
            const pillW = 366;
            const pillH = 36;
            const pillX = Math.round(W * 0.5 - pillW * 0.5);
            const pillY = 16;
            const stripBorder = m.overtimeActive ? NOIR_AMBER : m.extractionOpen ? '#4ADE80' : NOIR_CHROME;
            this._drawNoirPlate(g, pillX, pillY, pillW, pillH, {
                skew: NOIR_SKEW,
                fill: NOIR_INK,
                fillAlpha: 0.93,
                border: stripBorder,
                borderW: 1.9,
                accentCol: m.overtimeActive ? NOIR_AMBER : m.extractionOpen ? '#4ADE80' : NOIR_CRIMSON,
                shadow: 4,
            });

            // Diagonal yellow-black caution-tape hazard stripes on Collateral Risk cell when > 0%!
            if (collPctHud > 0) {
                this._drawCautionStripes(g, pillX + 260, pillY + 2, 98, pillH - 4, Math.max(0.32, collRatioHud), 6);
            }

            // Crisp slanted internal dividers (4 inline segments: District | Objective | Clock | Risk)
            g.drawLine(pillX + 64, pillY + 5, pillX + 58, pillY + pillH - 5, NOIR_DIM, 1.5);
            g.drawLine(pillX + 168, pillY + 5, pillX + 162, pillY + pillH - 5, NOIR_DIM, 1.5);
            g.drawLine(pillX + 266, pillY + 5, pillX + 260, pillY + pillH - 5, NOIR_DIM, 1.5);

            // Cell 0 (Inline Left Segment): District / Mode Badge (D1, ∞D6, BOSS, CUP, LAB)
            VfxDraw.drawText(
                g,
                distBadge,
                pillX + 35,
                pillY + 10,
                distBadge.length >= 4 ? 'bold 12.5px PingFang SC' : 'bold 14.5px PingFang SC',
                distColHud,
                NOIR_SHADOW,
                2
            );

            // Cell 1: Mission Objective Icon + Number (Crisp Cyan Soul Badge — unmistakable vs crimson HP!)
            if (m.rangeMode) {
                UiIcons.drawTarget(g, pillX + 90, pillY + 18, 8.2, NOIR_AMBER);
                VfxDraw.drawText(g, 'DPS', pillX + 128, pillY + 10, 'bold 14px PingFang SC', NOIR_AMBER, 'transparent', 0);
            } else if (m.bossRushMode) {
                UiIcons.drawCrown(g, pillX + 90, pillY + 18, 8.2, NOIR_CRIMSON, NOIR_INK);
                VfxDraw.drawText(g, `R${m.bossRushRound + 1}/3`, pillX + 128, pillY + 10, 'bold 14.5px PingFang SC', NOIR_WHITE, 'transparent', 0);
            } else if (m.activeMission === 'convoy' && m.convoyVan) {
                UiIcons.drawShield(g, pillX + 90, pillY + 18, 8.2, m.convoyVan.escorting ? '#4ADE80' : NOIR_AMBER, NOIR_INK);
                VfxDraw.drawText(g, `${Math.round(m.convoyVan.progress * 100)}%`, pillX + 128, pillY + 10, 'bold 14.5px PingFang SC', NOIR_WHITE, 'transparent', 0);
            } else if (m.activeMission === 'hive_purge') {
                const totalHives = Math.max(1, m.hives.length);
                const clearedHives = totalHives - m.getRemainingHives();
                UiIcons.drawTarget(g, pillX + 90, pillY + 18, 8.2, m.extractionOpen ? '#4ADE80' : NOIR_CRIMSON);
                VfxDraw.drawText(g, `${clearedHives}/${totalHives}`, pillX + 128, pillY + 10, 'bold 14.5px PingFang SC', NOIR_WHITE, 'transparent', 0);
            } else if (m.activeMission === 'holdout') {
                UiIcons.drawFlag(g, pillX + 90, pillY + 18, 8.2, m.extractionOpen ? '#4ADE80' : NOIR_AMBER);
                VfxDraw.drawText(g, `${Math.round(m.holdoutProgress * 100)}%`, pillX + 128, pillY + 10, 'bold 14.5px PingFang SC', NOIR_WHITE, 'transparent', 0);
            } else {
                this._drawSoulBadge(
                    g,
                    pillX + 90,
                    pillY + 18,
                    8.5,
                    m.extractionOpen ? '#4ADE80' : '#38BDF8',
                    m.extractionOpen ? '#DCFCE7' : '#E0F2FE',
                    NOIR_INK
                );
                VfxDraw.drawText(g, `${saved}/${target}`, pillX + 128, pillY + 10, 'bold 15px PingFang SC', m.extractionOpen ? '#4ADE80' : NOIR_WHITE, 'transparent', 0);
            }

            // Cell 2: Clock Icon + mm:ss
            const timeCol = m.overtimeActive ? NOIR_AMBER : m.timeLeft < 15 ? NOIR_CRIMSON : NOIR_WHITE;
            UiIcons.drawClock(g, pillX + 188, pillY + 18, 8.2, timeCol);
            VfxDraw.drawText(g, timeStrHud, pillX + 227, pillY + 10, 'bold 15px PingFang SC', timeCol, 'transparent', 0);

            // Cell 3: Warning Icon + Collateral %
            UiIcons.drawWarningTri(g, pillX + 286, pillY + 18, 8.2, collColorHud);
            const collLabel = collLimitHud < 100 ? `${collPctHud}/${collLimitHud}` : `${collPctHud}%`;
            VfxDraw.drawText(g, collLabel, pillX + 326, pillY + 10, 'bold 14.5px PingFang SC', collColorHud, NOIR_SHADOW, 2);
            centerBelowY = 60;
        }

        // Compact Overtime button ONLY when extraction is open (or tiny ×1.8 crown tag while active)
        if (m.overtimeActive) {
            this._drawNoirPlate(g, W * 0.5 - 48, centerBelowY, 96, 24, {
                skew: 6,
                fill: NOIR_CRIMSON_DARK,
                border: NOIR_AMBER,
                borderW: 1.8,
                shadow: 3,
            });
            UiIcons.drawCrown(g, W * 0.5 - 22, centerBelowY + 12, 7.2, NOIR_AMBER, NOIR_INK);
            VfxDraw.drawText(g, '×1.8', W * 0.5 + 14, centerBelowY + 5, 'bold 13px PingFang SC', NOIR_AMBER, 'transparent', 0);
            centerBelowY += 30;
        } else if (m.extractionOpen) {
            this._overtimeBtnY = centerBelowY;
            const ovBtn = this._drawNoirButton(g, {
                x: OVERTIME_BTN_X,
                y: this._overtimeBtnY,
                w: OVERTIME_BTN_W,
                h: OVERTIME_BTN_H,
                skew: 7,
                fill: NOIR_CRIMSON_DARK,
                border: NOIR_AMBER,
                accentCol: NOIR_AMBER,
                active: true,
                spring: this._ui.getSpring('overtime_btn'),
            });
            UiIcons.drawCrown(g, ovBtn.cx - 38, ovBtn.cy, 7.5, NOIR_AMBER, NOIR_INK);
            VfxDraw.drawText(g, '×1.8', ovBtn.cx - 2, ovBtn.cy - 7, 'bold 13.5px PingFang SC', NOIR_AMBER, NOIR_SHADOW, 2);
            this._drawNoirKeycap(g, ovBtn.cx + 42, ovBtn.cy, 'X', NOIR_AMBER);
            centerBelowY += OVERTIME_BTN_H + 8;
        }

        // Pulsing Boss Phase-2 Enrage Alert Bar when `_bossPhase2AlertTimer > 0`
        if (this._bossPhase2AlertTimer > 0) {
            const p2Alpha = Math.min(1, this._bossPhase2AlertTimer * 2.2);
            const p2Pulse = 0.5 + 0.5 * Math.sin(this._time * 18);
            const bossNow = m.boss;
            const p2Label =
                bossNow?.variant === 'plague_queen'
                    ? tLoc(locHud, 'PHASE 2 · 瘟疫母体狂暴 · 剧毒连喷!', 'PHASE 2 · PLAGUE QUEEN ENRAGE!')
                    : bossNow?.variant === 'voltaic_warden'
                      ? tLoc(locHud, 'PHASE 2 · 雷霆典狱长过载 · 高频瞬移!', 'PHASE 2 · VOLTAIC OVERLOAD!')
                      : bossNow?.variant === 'driller'
                        ? tLoc(locHud, 'PHASE 2 · 钻机王过载 · 震地连冲!', 'PHASE 2 · DRILL-REAPER OVERDRIVE!')
                        : tLoc(locHud, 'PHASE 2 · 暴君狂暴 · 二连冲锋!', 'PHASE 2 · JUGGERNAUT ENRAGE!');
            let p2EstW = 0;
            for (let i = 0; i < p2Label.length; i++) p2EstW += p2Label.charCodeAt(i) > 0x2e7f ? 13.5 : 8.2;
            const p2W = Math.max(280, Math.min(480, Math.ceil(p2EstW + 84)));
            const p2H = 30;
            const p2X = Math.round(W * 0.5 - p2W * 0.5);
            const p2Y = centerBelowY;
            VfxDraw.withAlpha(g, p2Alpha, () => {
                this._drawNoirPlate(g, p2X, p2Y, p2W, p2H, {
                    skew: 8,
                    fill: p2Pulse > 0.5 ? NOIR_CRIMSON_DARK : NOIR_INK,
                    fillAlpha: 0.95,
                    border: p2Pulse > 0.5 ? NOIR_AMBER : NOIR_CRIMSON,
                    borderW: 2.2,
                    accentCol: NOIR_AMBER,
                    shadow: 4,
                });
                this._drawCautionStripes(g, p2X + 6, p2Y + 3, 24, p2H - 6, 0.72, 5);
                this._drawCautionStripes(g, p2X + p2W - 30, p2Y + 3, 24, p2H - 6, 0.72, 5);
                UiIcons.drawWarningTri(g, p2X + 42, p2Y + p2H * 0.5, 7.2, p2Pulse > 0.5 ? NOIR_AMBER : NOIR_CRIMSON);
                UiIcons.drawWarningTri(g, p2X + p2W - 42, p2Y + p2H * 0.5, 7.2, p2Pulse > 0.5 ? NOIR_AMBER : NOIR_CRIMSON);
                VfxDraw.drawText(
                    g,
                    p2Label,
                    W * 0.5,
                    p2Y + 7,
                    'bold 13px PingFang SC',
                    p2Pulse > 0.5 ? NOIR_AMBER : NOIR_WHITE,
                    NOIR_SHADOW,
                    2.4
                );
            });
            centerBelowY += p2H + 6;
        }

        // Single brief transient toast with dynamic plate width (never clips Evolution / Boss / Streak banners!)
        if (this._bannerTimer > 0 && this._bannerText.length > 0) {
            const ba = Math.min(1, this._bannerTimer * 2.5);
            let estWidth = 0;
            for (let i = 0; i < this._bannerText.length; i++) {
                const ch = this._bannerText.charCodeAt(i);
                estWidth += ch > 0x2e7f ? 13.5 : ch >= 0x2500 ? 12.0 : 8.4;
            }
            const bw = Math.max(196, Math.min(480, Math.ceil(estWidth + 52)));
            const bx = Math.round(W * 0.5 - bw * 0.5);
            VfxDraw.withAlpha(g, ba, () => {
                this._drawNoirPlate(g, bx, centerBelowY, bw, 28, {
                    skew: 7,
                    fill: NOIR_INK,
                    border: this._bannerColor,
                    borderW: 1.8,
                    accentCol: this._bannerColor,
                    shadow: 3,
                });
                VfxDraw.drawText(g, this._bannerText, W * 0.5, centerBelowY + 6, 'bold 13px PingFang SC', this._bannerColor, NOIR_SHADOW, 2);
            });
        }

        // ==================== CORNER 3: TOP-RIGHT — Coin Count + Square Noir Sound & Pause (Obsidian-Gunmetal Chrome) ====================
        const liveCoins = this._profile.soulCredits;
        this._drawNoirPlate(g, W - 216, 16, 102, 36, {
            skew: NOIR_SKEW,
            fill: NOIR_INK,
            fillAlpha: 0.92,
            border: NOIR_CHROME,
            borderW: 1.8,
            accentCol: NOIR_AMBER,
            shadow: 4,
        });
        UiIcons.drawCoin(g, W - 190, 34, 9.2);
        VfxDraw.drawText(g, `${liveCoins}`, W - 146, 25, 'bold 16px PingFang SC', NOIR_AMBER, NOIR_SHADOW, 2);

        const sndBtn = this._drawNoirSquareBtn(g, SOUND_CX, SOUND_CY, 36, {
            fill: NOIR_INK,
            border: NOIR_CHROME,
            spring: this._ui.getSpring('sound_btn'),
        });
        UiIcons.drawSound(g, sndBtn.cx, sndBtn.cy, 9 * sndBtn.scale, this._sfx.muted, NOIR_WHITE);

        const pauseBtn = this._drawNoirSquareBtn(g, PAUSE_CX, PAUSE_CY, 36, {
            fill: NOIR_INK,
            border: NOIR_CHROME,
            spring: this._ui.getSpring('pause_btn'),
        });
        UiIcons.drawPause(g, pauseBtn.cx, pauseBtn.cy, 9 * pauseBtn.scale, NOIR_WHITE);

        // Unified 6-Tier Escalating Spree Stamp (DOUBLE -> TRIPLE -> QUAD -> RAMPAGE -> MASSACRE -> GODLIKE!)
        if (this._streakStampTimer > 0 && this._streakStampText) {
            const p = Math.min(1, this._streakStampTimer / 0.85);
            const pop = p > 0.76 ? 1 + ((p - 0.76) / 0.24) * 0.24 : 1;
            const alpha = Math.min(1, p * 2.6);
            const sw = (this._streakStampTier >= 4 ? 174 : 150) * pop;
            const sh = 32 * pop;
            const sx = W - 18 - sw;
            const sy = H * 0.5 - 76 - (sh - 32) * 0.5;
            VfxDraw.withAlpha(g, alpha, () => {
                this._drawNoirPlate(g, sx, sy, sw, sh, {
                    skew: 9,
                    fill: this._streakStampTier >= 3 ? NOIR_CRIMSON_DARK : NOIR_INK,
                    fillAlpha: 0.94,
                    border: this._streakStampColor,
                    borderW: 2.2,
                    accentCol: NOIR_AMBER,
                    shadow: 4,
                });
                VfxDraw.drawText(
                    g,
                    this._streakStampText,
                    sx + sw * 0.5 + 3,
                    sy + sh * 0.5 - 8.5,
                    'bold 14.5px PingFang SC',
                    this._streakStampTier >= 3 ? NOIR_AMBER : NOIR_WHITE,
                    NOIR_SHADOW,
                    2.6
                );
            });
        }

        // Sleek Right-Side Comic Combo Stamp (only when combo >= 2)
        if (m.combo >= 2) {
            const cScale = 1 + this._comboPop * 0.14;
            const cw = 90 * cScale;
            const ch = 52 * cScale;
            const cx = W - 18 - cw;
            const cy = H * 0.5 - ch * 0.5;
            const hotCol = m.overdriveTimer > 0 ? '#FACC15' : m.combo >= 15 ? NOIR_AMBER : NOIR_CRIMSON;
            this._drawNoirPlate(g, cx, cy, cw, ch, {
                skew: NOIR_SKEW,
                fill: NOIR_INK,
                fillAlpha: 0.92,
                border: hotCol,
                borderW: 2.2,
                accentCol: m.overdriveTimer > 0 ? '#22D3EE' : hotCol,
                shadow: 4,
            });
            VfxDraw.drawText(
                g,
                `${m.combo}×`,
                cx + cw * 0.5 + 3,
                cy + 6,
                'bold 23px PingFang SC',
                m.overdriveTimer > 0 || hotCol === NOIR_AMBER ? '#FACC15' : NOIR_WHITE,
                NOIR_SHADOW,
                3
            );
            const decayRatio = Math.max(0, Math.min(1, m.comboTimer / ZR_COMBO_WINDOW_SEC));
            UiKit.drawSegmentedBar(g, cx + 10, cy + ch - 11, cw - 20, 5.5, decayRatio, decayRatio, 4, 4, hotCol, NOIR_WHITE, '#1F152A');
        }

        // Compact NEON OVERDRIVE surge progress bar directly under the Combo badge!
        if (m.overdriveTimer > 0) {
            const odPulse = 0.5 + 0.5 * Math.sin(this._time * 16);
            const ow = 122;
            const oh = 36;
            const ox = W - 18 - ow;
            const oy = H * 0.5 + 34;
            const odBorder = odPulse > 0.5 ? '#FACC15' : '#22D3EE';
            const odAccent = odPulse > 0.5 ? '#22D3EE' : '#FACC15';
            this._drawNoirPlate(g, ox, oy, ow, oh, {
                skew: 7,
                fill: '#141B2D',
                fillAlpha: 0.94,
                border: odBorder,
                borderW: 2.0,
                accentCol: odAccent,
                shadow: 4,
            });
            UiIcons.drawBolt(g, ox + 17, oy + 12, 6.2, '#FACC15');
            VfxDraw.drawText(g, 'OVERDRIVE', ox + 59, oy + 5, 'bold 10.5px PingFang SC', '#FACC15', NOIR_SHADOW, 2);
            VfxDraw.drawText(g, `${m.overdriveTimer.toFixed(1)}s`, ox + ow - 19, oy + 5, 'bold 10.5px PingFang SC', '#67E8F9', NOIR_SHADOW, 2);
            const odRatio = Math.max(0, Math.min(1, m.overdriveTimer / Math.max(1, m.overdriveMaxDuration)));
            UiKit.drawSegmentedBar(g, ox + 10, oy + oh - 10, ow - 20, 5.5, odRatio, odRatio, 5, 3, odBorder, NOIR_WHITE, '#0F172A');
        }

        // Compact Achievement Toast (top-right below buttons, icon + short title only)
        if (this._achToast) {
            const toast = this._achToast;
            const slide = Math.min(1, toast.timer * 3, (3.4 - toast.timer) * 4 + 0.15);
            const tw = 212;
            const tx = W - tw - 18 + (1 - slide) * 40;
            const ty = 64;
            VfxDraw.withAlpha(g, Math.max(0.05, Math.min(1, slide)), () => {
                this._drawNoirPlate(g, tx, ty, tw, 36, { skew: 7, fill: NOIR_INK, border: NOIR_AMBER, borderW: 2, accentCol: NOIR_AMBER, shadow: 4 });
                UiIcons.drawCrown(g, tx + 24, ty + 18, 8.5, NOIR_AMBER, NOIR_INK);
                VfxDraw.drawText(
                    g,
                    `${locName(locHud, ZR_EN_MAP, toast.spec.id, toast.spec.name)} +${toast.spec.rewardCredits}`,
                    tx + 118,
                    ty + 11,
                    'bold 11.5px PingFang SC',
                    NOIR_AMBER,
                    'transparent',
                    0
                );
            });
        }

        // ==================== CORNER 4: BOTTOM HOTBAR (Desktop Center Slanted Bar vs Mobile Right-Thumb Arc!) ====================
        const kbHud = KEYBIND_PRESETS[this._commercialPrefs.keybindPreset] ?? KEYBIND_PRESETS.standard;
        const branchKeyLbl = ZombieRescueGameEntry._shortKeyLabel(kbHud.branch);
        const dashKeyLbl = ZombieRescueGameEntry._shortKeyLabel(kbHud.dash);
        const novaKeyLbl = kbHud.up === 'KeyE' ? 'W' : 'E';
        const wingKeyLbl = ZombieRescueGameEntry._shortKeyLabel(kbHud.wingman);
        const curBranch = m.getWeaponBranch(m.weaponId);
        const brFlashing = this._branchFlashTimer > 0;
        const brBorder = brFlashing ? this._branchFlashColor : m.activeEvolution ? NOIR_AMBER : curBranch.slot !== 'A' ? curBranch.accentColor : NOIR_CHROME;
        const novaReady = m.soulEnergy >= 10;
        const dashReady = m.dashCooldown <= 0;
        const dashRatio = dashReady ? 1 : 1 - m.dashCooldown / m.dashMaxCooldown;
        const novaRatio = Math.min(1, m.soulEnergy / 10);
        const turretReady = m.soulEnergy >= 10;
        const turretRatio = Math.min(1, m.soulEnergy / 10);
        const cryoReady = m.soulEnergy >= 12;
        const cryoRatio = Math.min(1, m.soulEnergy / 12);
        const wingReady = m.soulEnergy >= 14;
        const wingRatio = m.wingman.active ? m.wingman.life / m.wingman.maxLife : Math.min(1, m.soulEnergy / 14);

        if (this._touchMode) {
            // Oversized Right-Thumb Arc Buttons (>= 78x78 virtual px) for Dash [F] & Nova [E] + Clean Utility Strip [Q]/[R]/[G]/[B]!
            const drawThumbArcBtn = (
                cx: number,
                cy: number,
                r: number,
                label: string,
                accentCol: string,
                ready: boolean,
                ratio: number,
                icon: 'dash' | 'nova',
                springId: string,
                subText?: string
            ): void => {
                const sp = this._ui.getSpring(springId);
                const sc = 1 + sp.popT * 0.08 - sp.pressT * 0.07;
                const rr = r * sc;
                VfxDraw.withAlpha(g, 0.88, () => {
                    g.drawCircle(cx, cy + 4, rr, NOIR_SHADOW);
                    g.drawCircle(cx, cy, rr, ready ? (icon === 'nova' ? '#250918' : '#121829') : NOIR_INK, ready ? accentCol : NOIR_CHROME, ready ? 2.6 : 1.6);
                });
                UiKit.drawArcMeter(g, cx, cy, rr - 4.5, -90, 270, ratio, ready ? accentCol : '#64748B', '#1C1628', 3.4);
                if (icon === 'dash') {
                    VfxDraw.withAlpha(g, ready ? 1 : 0.4, () => UiIcons.drawBolt(g, cx, cy - 5, 16 * sc, ready ? NOIR_WHITE : '#64748B'));
                } else {
                    VfxDraw.withAlpha(g, ready ? 1 : 0.4, () => UiIcons.drawClapBurst(g, cx, cy - 6, 17 * sc, ready ? NOIR_CRIMSON : '#64748B'));
                }
                VfxDraw.drawCrispText(g, subText ?? label, cx, cy + 12, 'bold 11px PingFang SC', ready ? accentCol : '#94A3B8', 'center', 0.88);
            };
            drawThumbArcBtn(TOUCH_DASH_CX, TOUCH_DASH_CY, TOUCH_DASH_R, 'DASH', '#38BDF8', dashReady, dashRatio, 'dash', 'skill_f', dashReady ? 'DASH' : `${m.dashCooldown.toFixed(1)}s`);
            drawThumbArcBtn(TOUCH_NOVA_CX, TOUCH_NOVA_CY, TOUCH_NOVA_R, 'NOVA', NOIR_CRIMSON, novaReady, novaRatio, 'nova', 'skill_e', `⚡${m.soulEnergy}`);

            // Thumb-reachable Tactical Reload / Active Reload Sweet-Spot circle button
            const relSweetTouch = m.reloading && !m.activeReloadAttempted && m.reloadProgress >= ZR_ACTIVE_RELOAD_MIN && m.reloadProgress <= ZR_ACTIVE_RELOAD_MAX;
            const relBorderTouch = relSweetTouch ? NOIR_AMBER : m.reloading ? '#38BDF8' : m.magAmmo <= Math.max(1, Math.ceil(m.magMax * 0.25)) ? NOIR_CRIMSON : NOIR_CHROME;
            VfxDraw.withAlpha(g, 0.9, () => {
                g.drawCircle(TOUCH_RELOAD_CX, TOUCH_RELOAD_CY + 3, TOUCH_RELOAD_R, NOIR_SHADOW);
                g.drawCircle(TOUCH_RELOAD_CX, TOUCH_RELOAD_CY, TOUCH_RELOAD_R, relSweetTouch ? NOIR_AMBER_DARK : NOIR_INK, relBorderTouch, 2.2);
            });
            UiKit.drawArcMeter(
                g,
                TOUCH_RELOAD_CX,
                TOUCH_RELOAD_CY,
                TOUCH_RELOAD_R - 4,
                -90,
                270,
                m.reloading ? m.reloadProgress : m.magAmmo / Math.max(1, m.magMax),
                relSweetTouch ? NOIR_AMBER : '#38BDF8',
                '#1C1628',
                3.0
            );
            VfxDraw.drawCrispText(
                g,
                m.reloading ? (relSweetTouch ? '⚡R' : '...') : `${m.magAmmo}/${m.magMax}`,
                TOUCH_RELOAD_CX,
                TOUCH_RELOAD_CY - 6,
                'bold 11px PingFang SC',
                relSweetTouch ? NOIR_AMBER : NOIR_WHITE,
                'center',
                0.9
            );

            // Clean horizontal thumb utility strip directly above right-thumb arc: [Q] Sentry, [C] Cryo, [G] Wingman, [B] Branch
            const stripItems: Array<{
                id: string;
                key: string;
                accent: string;
                ready: boolean;
                ratio: number;
                kind: 'sentry' | 'cryo' | 'wingman' | 'branch';
                cost?: number;
            }> = [
                { id: 'skill_q', key: 'Q', accent: NOIR_AMBER, ready: turretReady, ratio: turretRatio, kind: 'sentry', cost: 10 },
                { id: 'skill_r', key: 'C', accent: '#67E8F9', ready: cryoReady, ratio: cryoRatio, kind: 'cryo', cost: 12 },
                { id: 'skill_g', key: 'G', accent: NOIR_AMBER, ready: wingReady || m.wingman.active, ratio: wingRatio, kind: 'wingman', cost: 14 },
                { id: 'branch_btn', key: curBranch.slot, accent: brBorder, ready: true, ratio: 1, kind: 'branch' },
            ];
            for (let si = 0; si < stripItems.length; si++) {
                const it = stripItems[si];
                const sx = TOUCH_STRIP_X0 + si * (TOUCH_STRIP_W + TOUCH_STRIP_GAP);
                const btn = this._drawNoirButton(g, {
                    x: sx,
                    y: TOUCH_STRIP_Y,
                    w: TOUCH_STRIP_W,
                    h: TOUCH_STRIP_H,
                    skew: 6,
                    fill: it.ready ? NOIR_INK_ALT : NOIR_INK,
                    border: it.ready ? it.accent : NOIR_CHROME,
                    accentCol: it.ready ? it.accent : undefined,
                    active: it.ready && it.kind === 'branch' && curBranch.slot !== 'A',
                    spring: this._ui.getSpring(it.id),
                });
                if (it.kind === 'sentry') UiIcons.drawTurret(g, btn.cx, btn.cy - 2, 12, it.ready ? 1 : 0.36);
                else if (it.kind === 'cryo') UiIcons.drawCryo(g, btn.cx, btn.cy - 2, 12, it.ready ? 1 : 0.36);
                else if (it.kind === 'wingman') UiIcons.drawWingman(g, btn.cx, btn.cy - 2, 12, it.ready ? 1 : 0.36);
                else {
                    VfxDraw.drawCrispText(g, curBranch.slot, btn.cx, btn.cy - 12, 'bold 13px PingFang SC', it.accent, 'center', 0.85);
                    VfxDraw.drawCrispText(g, ZR_WEAPONS[m.weaponId].shortTag, btn.cx, btn.cy + 3, 'bold 9px PingFang SC', '#CBD5E1', 'center', 0.8);
                }
                if (it.cost !== undefined) {
                    VfxDraw.drawCrispText(g, `${it.cost}`, sx + TOUCH_STRIP_W - 8, TOUCH_STRIP_Y + 3, 'bold 9px PingFang SC', it.ready ? it.accent : '#64748B', 'right', 0.85);
                }
            }
        } else {
            // Desktop Bottom-Center Slanted Parallelogram Hotbar (Obsidian-Gunmetal Chrome!)
            const brBtn = this._drawNoirButton(g, {
                x: BRANCH_BTN_X,
                y: HOTBAR_Y,
                w: BRANCH_BTN_W,
                h: HOTBAR_H,
                skew: NOIR_SKEW,
                fill: brFlashing ? '#1E293B' : m.activeEvolution ? NOIR_AMBER_DARK : NOIR_INK,
                border: brBorder,
                accentCol: curBranch.slot !== 'A' || m.activeEvolution ? brBorder : NOIR_CRIMSON,
                active: curBranch.slot !== 'A' || Boolean(m.activeEvolution) || brFlashing,
                spring: this._ui.getSpring('branch_btn'),
            });
            this._drawWeaponSilhouette(g, brBtn.cx - 24, brBtn.cy - 2, m.weaponId, NOIR_WHITE, brBorder);
            VfxDraw.drawText(g, curBranch.slot, brBtn.cx + 18, brBtn.cy - 17, 'bold 13.5px PingFang SC', curBranch.slot !== 'A' ? curBranch.accentColor : NOIR_WHITE, NOIR_SHADOW, 2);
            VfxDraw.drawText(g, ZR_WEAPONS[m.weaponId].shortTag, brBtn.cx + 16, brBtn.cy + 1, 'bold 10px PingFang SC', '#CBD5E1', NOIR_SHADOW, 1.5);
            if (m.activeEvolution) {
                UiIcons.drawStar(g, BRANCH_BTN_X + 16, HOTBAR_Y + 9, 5.5, true, NOIR_INK, NOIR_AMBER);
            }
            this._drawNoirKeycap(g, BRANCH_BTN_X + BRANCH_BTN_W - 11, HOTBAR_Y + HOTBAR_H - 6, branchKeyLbl, brBorder);

            // 4B. Compact Soul Energy Counter Tile (clickable for Nova too!)
            const soulBtn = this._drawNoirButton(g, {
                x: SOUL_TILE_X,
                y: HOTBAR_Y,
                w: SOUL_TILE_W,
                h: HOTBAR_H,
                skew: NOIR_SKEW,
                fill: novaReady ? '#1A1128' : NOIR_INK,
                border: novaReady ? NOIR_AMBER : NOIR_CHROME,
                accentCol: novaReady ? NOIR_AMBER : undefined,
                active: novaReady,
                spring: this._ui.getSpring('nova_btn'),
            });
            const orbPop = 1 + this._soulOrbPop * 0.14;
            this._drawSoulBadge(
                g,
                soulBtn.cx - 14,
                soulBtn.cy,
                9 * orbPop,
                '#38BDF8',
                novaReady ? '#FEF08A' : '#E0F2FE',
                NOIR_INK
            );
            VfxDraw.drawText(g, `${m.soulEnergy}`, soulBtn.cx + 12, soulBtn.cy - 9, 'bold 16px PingFang SC', novaReady ? NOIR_AMBER : '#E0F2FE', NOIR_SHADOW, 2);

            // 4C. 5 Slanted Skill Action Tiles: [F] Dash, [E] Nova (10), [Q] Turret (10), [C] Cryo (12), [G] Wingman (14)
            this._drawNoirActionTile(g, SKILL_F_X, SKILL_F_Y, dashKeyLbl, NOIR_WHITE, dashRatio, 'dash', dashReady, this._ui.getSpring('skill_f'));
            this._drawNoirActionTile(g, SKILL_E_X, SKILL_E_Y, novaKeyLbl, NOIR_CRIMSON, novaRatio, 'nova', novaReady, this._ui.getSpring('skill_e'), 10);
            this._drawNoirActionTile(g, SKILL_Q_X, SKILL_Q_Y, 'Q', NOIR_AMBER, turretRatio, 'sentry', turretReady, this._ui.getSpring('skill_q'), 10);
            this._drawNoirActionTile(g, SKILL_R_X, SKILL_R_Y, 'C', '#67E8F9', cryoRatio, 'cryo', cryoReady, this._ui.getSpring('skill_r'), 12);
            this._drawNoirActionTile(g, SKILL_G_X, SKILL_G_Y, wingKeyLbl, NOIR_AMBER, wingRatio, 'wingman', wingReady || m.wingman.active, this._ui.getSpring('skill_g'), 14);

            // ==================== CORNER 4D: BOTTOM-LEFT — Extraction Backpack, Safe Pocket & Cover Brace ====================
            if (m.inCover) {
                this._drawNoirPlate(g, LOOT_PLATE_X, LOOT_PLATE_Y - 28, 192, 22, {
                    skew: 6,
                    fill: '#07241D',
                    fillAlpha: 0.92,
                    border: '#34D399',
                    borderW: 1.5,
                    accentCol: '#34D399',
                    shadow: 3,
                });
                UiIcons.drawShield(g, LOOT_PLATE_X + 18, LOOT_PLATE_Y - 17, 6.2, '#34D399', NOIR_INK);
                VfxDraw.drawCrispText(
                    g,
                    tLoc(locHud, '掩体依托 · -35%伤 / 稳枪', 'COVER BRACE · -35% DMG'),
                    LOOT_PLATE_X + 31,
                    LOOT_PLATE_Y - 23,
                    'bold 10.5px PingFang SC',
                    '#A7F3D0',
                    'left',
                    0.85
                );
            }
            const hasLoot = m.lootBagValue > 0;
            this._drawNoirPlate(g, LOOT_PLATE_X, LOOT_PLATE_Y, LOOT_PLATE_W, LOOT_PLATE_H, {
                skew: NOIR_SKEW,
                fill: NOIR_INK,
                fillAlpha: 0.93,
                border: hasLoot ? NOIR_AMBER : NOIR_CHROME,
                borderW: 1.8,
                accentCol: hasLoot ? NOIR_AMBER : '#38BDF8',
                shadow: 4,
            });
            g.drawLine(LOOT_PLATE_X + 132, LOOT_PLATE_Y + 7, LOOT_PLATE_X + 126, LOOT_PLATE_Y + LOOT_PLATE_H - 7, NOIR_DIM, 1.4);
            // Left half: At-risk Extraction Backpack Loot
            UiIcons.drawCoin(g, LOOT_PLATE_X + 22, LOOT_PLATE_Y + 20, 7.5);
            VfxDraw.drawCrispText(
                g,
                tLoc(locHud, `战利品 ×${m.lootBagCount}`, `LOOT ×${m.lootBagCount}`),
                LOOT_PLATE_X + 36,
                LOOT_PLATE_Y + 10,
                'bold 10.5px PingFang SC',
                '#CBD5E1',
                'left',
                0.8
            );
            VfxDraw.drawCrispText(
                g,
                hasLoot ? `+${Math.round(m.lootBagValue * ZR_LOOT_EXTRACT_MULT)}c` : '0c',
                LOOT_PLATE_X + 36,
                LOOT_PLATE_Y + 28,
                'bold 15px PingFang SC',
                hasLoot ? NOIR_AMBER : '#64748B',
                'left',
                0.9
            );
            // Right half: Guaranteed Safe Pocket (survives death!)
            const safeOn = m.safePocketValue > 0;
            UiIcons.drawShield(g, LOOT_PLATE_X + 146, LOOT_PLATE_Y + 20, 7.0, safeOn ? '#E879F9' : '#64748B', NOIR_INK);
            VfxDraw.drawCrispText(
                g,
                tLoc(locHud, '安全箱', 'SAFE BOX'),
                LOOT_PLATE_X + 159,
                LOOT_PLATE_Y + 10,
                'bold 10.5px PingFang SC',
                safeOn ? '#F5D0FE' : '#94A3B8',
                'left',
                0.8
            );
            VfxDraw.drawCrispText(
                g,
                safeOn ? `+${m.safePocketValue}c` : tLoc(locHud, '空置', 'EMPTY'),
                LOOT_PLATE_X + 159,
                LOOT_PLATE_Y + 28,
                'bold 14px PingFang SC',
                safeOn ? '#E879F9' : '#64748B',
                'left',
                0.9
            );

            // ==================== CORNER 4E: BOTTOM-RIGHT — Duckov Tactical Magazine, Pips & ADS / Active Reload ====================
            const lowAmmo = !m.reloading && m.magAmmo <= Math.max(1, Math.ceil(m.magMax * 0.25));
            const inSweetHud = m.reloading && !m.activeReloadAttempted && m.reloadProgress >= ZR_ACTIVE_RELOAD_MIN && m.reloadProgress <= ZR_ACTIVE_RELOAD_MAX;
            const perfRounds = m.perfectReloadShotsLeft > 0;
            const magBorder = inSweetHud || perfRounds ? NOIR_AMBER : m.adsActive ? '#22D3EE' : lowAmmo ? NOIR_CRIMSON : NOIR_CHROME;
            this._drawNoirButton(g, {
                x: RELOAD_PLATE_X,
                y: RELOAD_PLATE_Y,
                w: RELOAD_PLATE_W,
                h: RELOAD_PLATE_H,
                skew: NOIR_SKEW,
                fill: inSweetHud ? NOIR_AMBER_DARK : lowAmmo ? '#240915' : NOIR_INK,
                border: magBorder,
                accentCol: magBorder,
                active: inSweetHud || perfRounds || m.adsActive,
                spring: this._ui.getSpring('reload_btn'),
            });
            // Big crisp ammo fraction (left side)
            const ammoColor = perfRounds ? NOIR_AMBER : lowAmmo ? NOIR_CRIMSON : NOIR_WHITE;
            VfxDraw.drawCrispText(g, `${m.magAmmo}`, RELOAD_PLATE_X + 44, RELOAD_PLATE_Y + 8, 'bold 24px PingFang SC', ammoColor, 'right', 0.9);
            VfxDraw.drawCrispText(g, `/${m.magMax}`, RELOAD_PLATE_X + 47, RELOAD_PLATE_Y + 17, 'bold 12px PingFang SC', '#94A3B8', 'left', 0.8);

            // Right status badge: PERFECT ROUNDS | ACTIVE RELOAD SWEET-SPOT | RMB ADS | TACTICAL HINT
            const statusText = m.reloading
                ? inSweetHud
                    ? tLoc(locHud, '⚡ 按[R]完美换弹!', '⚡ [R] PERFECT!')
                    : tLoc(locHud, '换弹中 · 等甜区', 'RELOADING...')
                : perfRounds
                  ? tLoc(locHud, `⚡ 完美弹 ×${m.perfectReloadShotsLeft}`, `⚡ HOT ×${m.perfectReloadShotsLeft}`)
                  : m.adsActive
                    ? tLoc(locHud, '🎯 精准瞄准 · 爆头', '🎯 ADS · HEADSHOT')
                    : lowAmmo
                      ? tLoc(locHud, '按 [R] 换弹!', 'PRESS [R] RELOAD')
                      : tLoc(locHud, '[R]换弹 · 右键瞄准', '[R] RELOAD · RMB ADS');
            const statusCol = inSweetHud || perfRounds ? NOIR_AMBER : m.adsActive ? '#22D3EE' : lowAmmo ? NOIR_CRIMSON : '#CBD5E1';
            VfxDraw.drawCrispText(g, statusText, RELOAD_PLATE_X + RELOAD_PLATE_W - 16, RELOAD_PLATE_Y + 11, 'bold 11px PingFang SC', statusCol, 'right', 0.85);

            // Bottom strip inside Magazine Plate: either Active Reload Sweet-Spot Track OR crisp Cartridge Pips!
            const stripX = RELOAD_PLATE_X + 18;
            const stripY = RELOAD_PLATE_Y + 41;
            const stripW = RELOAD_PLATE_W - 38;
            if (m.reloading) {
                g.drawRect(stripX, stripY, stripW, 10, '#140F22', NOIR_DIM, 1.1);
                if (!m.activeReloadAttempted) {
                    g.drawRect(
                        stripX + stripW * ZR_ACTIVE_RELOAD_MIN,
                        stripY,
                        stripW * (ZR_ACTIVE_RELOAD_MAX - ZR_ACTIVE_RELOAD_MIN),
                        10,
                        inSweetHud ? '#FDE047' : '#CA8A04'
                    );
                }
                g.drawRect(stripX + 1, stripY + 1, Math.max(2, (stripW - 2) * m.reloadProgress), 8, inSweetHud ? '#FEF08A' : '#38BDF8');
                const nX = stripX + stripW * m.reloadProgress;
                g.drawRect(nX - 1.5, stripY - 2, 3, 14, NOIR_WHITE, NOIR_INK, 0.8);
            } else {
                const pipCount = Math.min(18, m.magMax);
                const filledPips = Math.ceil((m.magAmmo / Math.max(1, m.magMax)) * pipCount);
                const pipGap = 3;
                const pipW = Math.max(4, (stripW - (pipCount - 1) * pipGap) / pipCount);
                for (let pi = 0; pi < pipCount; pi++) {
                    const px = stripX + pi * (pipW + pipGap);
                    const isFilled = pi < filledPips;
                    const pipCol = !isFilled
                        ? '#1C162B'
                        : perfRounds
                          ? NOIR_AMBER
                          : lowAmmo
                            ? NOIR_CRIMSON
                            : m.adsActive
                              ? '#22D3EE'
                              : '#E2E8F0';
                    g.drawRect(px, stripY, pipW, 10, pipCol);
                }
            }
            this._drawNoirKeycap(g, RELOAD_PLATE_X + RELOAD_PLATE_W - 11, RELOAD_PLATE_Y + RELOAD_PLATE_H - 6, 'R', magBorder);
        }

        // Touch Virtual Twin-Sticks (mobile only)
        if (this._joyActive) {
            VfxDraw.withAlpha(g, 0.34, () => g.drawCircle(this._joyOriginX, this._joyOriginY, 54, NOIR_INK, NOIR_WHITE, 2));
            VfxDraw.withAlpha(g, 0.78, () => g.drawCircle(this._joyCurX, this._joyCurY, 22, NOIR_WHITE, NOIR_INK, 2));
        }
        if (this._aimJoyActive) {
            VfxDraw.withAlpha(g, 0.34, () => g.drawCircle(this._aimJoyOriginX, this._aimJoyOriginY, 54, NOIR_INK, NOIR_CRIMSON, 2));
            VfxDraw.withAlpha(g, 0.82, () => g.drawCircle(this._aimJoyCurX, this._aimJoyCurY, 22, NOIR_CRIMSON, NOIR_WHITE, 2));
        }
        if (this._pointerSeen && !this._touchMode) {
            this._drawTacticalCrosshair(g);
        }

        this._ui.drawRipples(g);
    }

    /** Unmistakable luminous cyan Soul Wisp/Orb badge (distinct from crimson HP/blood drop!). */
    private _drawSoulBadge(
        g: Laya.Graphics,
        cx: number,
        cy: number,
        r: number,
        primaryHex = '#38BDF8',
        coreHex = '#E0F2FE',
        outlineHex = NOIR_INK
    ): void {
        const outer = [
            cx, cy - r * 1.04,
            cx + r * 0.42, cy - r * 0.24,
            cx + r * 0.72, cy + r * 0.24,
            cx + r * 0.48, cy + r * 0.78,
            cx, cy + r * 0.96,
            cx - r * 0.48, cy + r * 0.78,
            cx - r * 0.72, cy + r * 0.24,
            cx - r * 0.42, cy - r * 0.24,
        ];
        g.drawPoly(0, 0, outer, primaryHex, outlineHex, Math.max(1.5, r * 0.2));
        const inner = [
            cx, cy - r * 0.44,
            cx + r * 0.34, cy + r * 0.24,
            cx, cy + r * 0.62,
            cx - r * 0.34, cy + r * 0.24,
        ];
        g.drawPoly(0, 0, inner, coreHex);
        g.drawCircle(cx - r * 0.18, cy + r * 0.12, Math.max(1.2, r * 0.16), NOIR_WHITE);
    }

    private _drawArchetypeIcon(g: Laya.Graphics, arch: ZrBoonArchetype, cx: number, cy: number, r: number, color: string): void {
        if (arch === 'precision') UiIcons.drawCrosshair(g, cx, cy, r, color);
        else if (arch === 'soul') this._drawSoulBadge(g, cx, cy, r, '#38BDF8', '#E0F2FE', NOIR_INK);
        else if (arch === 'barrage') UiIcons.drawFlame(g, cx, cy, r, color);
        else UiIcons.drawCrown(g, cx, cy, r, color, NOIR_INK);
    }

    private _drawZrUpgradeIcon(g: Laya.Graphics, cx: number, cy: number, id: ZrUpgradeId, col: string, r = 16): void {
        if (id === 'maxHp') UiIcons.drawShield(g, cx, cy, r, col, NOIR_INK);
        else if (id === 'startSoul') this._drawSoulBadge(g, cx, cy, r * 0.85, '#38BDF8', '#E0F2FE', NOIR_INK);
        else if (id === 'dashCd') UiIcons.drawBolt(g, cx, cy, r, col);
        else UiIcons.drawCoin(g, cx, cy, r, col, NOIR_AMBER_DARK);
    }

    /** Cohesive Cyber-Noir Tactical Silhouette language across ALL 8 weapons (crisp ink outlines + crimson/amber highlights). */
    private _drawWeaponSilhouette(
        g: Laya.Graphics,
        cx: number,
        cy: number,
        wid: ZrWeaponId,
        bodyCol: string,
        accentCol: string = NOIR_AMBER
    ): void {
        const darkMetal = '#334155';
        const ink = NOIR_INK;
        if (wid === 'akimbo_9mm') {
            // Twin staggered tactical 9mm pistols
            g.drawRect(cx - 16, cy - 10, 21, 5.5, bodyCol, ink, 1.5);
            g.drawRect(cx - 14, cy - 4.5, 6.5, 7, darkMetal, ink, 1.4);
            g.drawRect(cx + 3, cy - 9, 3.5, 2.5, accentCol);
            g.drawRect(cx - 5, cy - 1, 21, 5.5, bodyCol, ink, 1.5);
            g.drawRect(cx - 3, cy + 4.5, 6.5, 7, darkMetal, ink, 1.4);
            g.drawRect(cx + 14, cy, 3.5, 2.5, accentCol);
        } else if (wid === 'twin_smg') {
            // Compact twin-mag tactical SMG with suppressor tip & crimson/amber extended mag
            g.drawRect(cx - 16, cy - 7.5, 24, 7.2, bodyCol, ink, 1.5);
            g.drawRect(cx + 8, cy - 6, 9, 4, darkMetal, ink, 1.4);
            g.drawRect(cx - 2, cy - 0.5, 5, 11.5, accentCol, ink, 1.4);
            g.drawRect(cx - 14, cy - 0.5, 6, 9, darkMetal, ink, 1.4);
            g.drawRect(cx - 11, cy - 5.5, 11, 2.2, NOIR_CRIMSON);
        } else if (wid === 'soul_revolver') {
            // Heavy long-barrel magnum revolver with 6-chamber amber cylinder
            g.drawRect(cx - 15, cy - 8, 32, 5.2, bodyCol, ink, 1.5);
            g.drawRect(cx + 11, cy - 10, 4.5, 2.2, accentCol, ink, 1.1);
            g.drawCircle(cx - 4, cy - 1.5, 5.6, accentCol, ink, 1.5);
            g.drawCircle(cx - 4, cy - 1.5, 2.0, ink);
            g.drawPoly(0, 0, [cx - 15, cy - 3, cx - 9, cy - 3, cx - 12, cy + 9.5, cx - 18, cy + 9.5], darkMetal, ink, 1.4);
        } else if (wid === 'sawed_shotgun') {
            // Iconic double-barrel sawed-off shotgun with stacked barrels & amber forend
            g.drawRect(cx - 16, cy - 8.5, 32, 4.6, bodyCol, ink, 1.5);
            g.drawRect(cx - 15, cy - 3.6, 30, 4.2, '#CBD5E1', ink, 1.4);
            g.drawRect(cx - 2, cy - 3.5, 13, 4.6, accentCol, ink, 1.3);
            g.drawPoly(0, 0, [cx - 17, cy - 2, cx - 8, cy - 2, cx - 11, cy + 9.5, cx - 18, cy + 7.5], darkMetal, ink, 1.4);
        } else if (wid === 'arc_taser') {
            // Twin-prong Tesla rail caster with glowing coil core
            g.drawRect(cx - 16, cy - 6.5, 20, 8.5, bodyCol, ink, 1.5);
            g.drawRect(cx + 4, cy - 8.5, 13, 3.4, accentCol, ink, 1.3);
            g.drawRect(cx + 4, cy + 0.5, 13, 3.4, accentCol, ink, 1.3);
            g.drawRect(cx - 11, cy - 4.2, 10, 3.6, NOIR_CRIMSON, ink, 1.1);
            g.drawRect(cx - 13, cy + 2, 6, 8.5, darkMetal, ink, 1.4);
        } else if (wid === 'plasma_gl') {
            // Heavy drum-fed rotary grenade launcher with flared muzzle bell
            g.drawRect(cx - 16, cy - 8, 28, 6.2, bodyCol, ink, 1.5);
            g.drawRect(cx + 11, cy - 9.5, 6, 9.2, accentCol, ink, 1.5);
            g.drawCircle(cx - 2, cy + 1.5, 6.8, darkMetal, ink, 1.5);
            g.drawCircle(cx - 2, cy + 1.5, 3.2, NOIR_CRIMSON, ink, 1.1);
            g.drawRect(cx - 16, cy - 1.5, 6, 9, darkMetal, ink, 1.4);
        } else if (wid === 'cryo_beam') {
            // Twin-rail cryogenic lance rifle with crystalline emitter fins
            g.drawRect(cx - 17, cy - 6.5, 29, 5.2, bodyCol, ink, 1.5);
            g.drawRect(cx - 10, cy - 1, 20, 4.2, accentCol, ink, 1.4);
            g.drawPoly(0, 0, [cx + 12, cy - 8.5, cx + 18, cy - 3.5, cx + 12, cy + 1.5], '#67E8F9', ink, 1.4);
            g.drawRect(cx - 15, cy - 1, 6, 9.5, darkMetal, ink, 1.4);
        } else {
            // Razor-edged dual-crescent Void Chakram throwing disc
            g.drawCircle(cx, cy - 0.5, 10.5, bodyCol, ink, 1.6);
            g.drawCircle(cx, cy - 0.5, 5.2, ink, accentCol, 1.6);
            g.drawPoly(0, 0, [cx, cy - 13.5, cx + 3.2, cy - 9.5, cx - 3.2, cy - 9.5], accentCol, ink, 1.2);
            g.drawPoly(0, 0, [cx, cy + 12.5, cx + 3.2, cy + 8.5, cx - 3.2, cy + 8.5], accentCol, ink, 1.2);
            g.drawPoly(0, 0, [cx + 13.5, cy - 0.5, cx + 9.5, cy + 2.7, cx + 9.5, cy - 3.7], NOIR_CRIMSON, ink, 1.2);
            g.drawPoly(0, 0, [cx - 13.5, cy - 0.5, cx - 9.5, cy + 2.7, cx - 9.5, cy - 3.7], NOIR_CRIMSON, ink, 1.2);
        }
    }

    /** Crisp Diegetic Duckov-Noir Crosshair: live aimBloom 4-ticks + Circular Active Reload Sweet-Spot Ring + ADS Precision Diamond + Headshot Star! */
    private _drawTacticalCrosshair(g: Laya.Graphics): void {
        const pt = this._vp.getPointerVirtual();
        const m = this._model;
        const bloomPx = m.aimBloom * 22 + this._crosshairRecoil * 3.5;
        const r = Math.max(4.5, 5.5 + bloomPx - m.adsBlend * 2.2);
        const tickLen = 6.2 + m.adsBlend * 2.5;
        const firing = this._muzzleFlashTimer > 0;
        const flashDrawReady = m.postDashCritTimer > 0 || this._flashDrawMuzzleTimer > 0;
        const perfReady = m.perfectReloadShotsLeft > 0;
        const col =
            this._headshotMarkerTimer > 0 || this._killMarkerTimer > 0 || perfReady
                ? NOIR_AMBER
                : m.adsActive
                  ? '#22D3EE'
                  : flashDrawReady
                    ? '#38BDF8'
                    : firing
                      ? NOIR_CRIMSON
                      : NOIR_WHITE;

        // 4 dynamic bloom ticks + crisp precision center dot (tightens sharply under RMB ADS / Cover Brace!)
        g.drawLine(pt.x - r - tickLen, pt.y, pt.x - r, pt.y, col, 2.1);
        g.drawLine(pt.x + r, pt.y, pt.x + r + tickLen, pt.y, col, 2.1);
        g.drawLine(pt.x, pt.y - r - tickLen, pt.x, pt.y - r, col, 2.1);
        g.drawLine(pt.x, pt.y + r, pt.x, pt.y + r + tickLen, col, 2.1);
        g.drawRect(pt.x - 1.5, pt.y - 1.5, 3, 3, this._aimLockKind === 'car' ? NOIR_AMBER : m.adsActive ? '#22D3EE' : NOIR_CRIMSON);

        // RMB Precision ADS Scope Diamond + Horizontal Rangefinder Hairlines
        if (m.adsBlend > 0.08) {
            const ds = 4.2 + (1 - m.adsBlend) * 5;
            VfxDraw.withAlpha(g, m.adsBlend * 0.9, () => {
                g.drawPoly(0, 0, [pt.x, pt.y - ds, pt.x + ds, pt.y, pt.x, pt.y + ds, pt.x - ds, pt.y], undefined, '#22D3EE', 1.4);
                g.drawLine(pt.x - r - tickLen - 9, pt.y, pt.x - r - tickLen - 3, pt.y, '#67E8F9', 1.2);
                g.drawLine(pt.x + r + tickLen + 3, pt.y, pt.x + r + tickLen + 9, pt.y, '#67E8F9', 1.2);
            });
        }

        // Circular Active Reload Ring with Gold Sweet-Spot Window [54%..78%] directly around crosshair!
        if (m.reloading) {
            const relR = r + 11.5;
            const inSweet = !m.activeReloadAttempted && m.reloadProgress >= ZR_ACTIVE_RELOAD_MIN && m.reloadProgress <= ZR_ACTIVE_RELOAD_MAX;
            const drawCircleArc = (f0: number, f1: number, strokeCol: string, w: number, alpha: number): void => {
                const segs = 14;
                const pts: number[] = [];
                for (let k = 0; k <= segs; k++) {
                    const a = -Math.PI * 0.5 + (f0 + (f1 - f0) * (k / segs)) * Math.PI * 2;
                    pts.push(pt.x + Math.cos(a) * relR, pt.y + Math.sin(a) * relR);
                }
                VfxDraw.withAlpha(g, alpha, () => g.drawLines(0, 0, pts, strokeCol, w));
            };
            drawCircleArc(0, 1, NOIR_DIM, 2.6, 0.72);
            if (!m.activeReloadAttempted) {
                drawCircleArc(ZR_ACTIVE_RELOAD_MIN, ZR_ACTIVE_RELOAD_MAX, inSweet ? '#FDE047' : '#CA8A04', inSweet ? 4.4 : 3.4, 0.96);
            }
            if (m.reloadProgress > 0.01) {
                drawCircleArc(0, m.reloadProgress, inSweet ? NOIR_AMBER : '#38BDF8', 2.8, 0.95);
            }
            const tipA = -Math.PI * 0.5 + m.reloadProgress * Math.PI * 2;
            g.drawCircle(pt.x + Math.cos(tipA) * relR, pt.y + Math.sin(tipA) * relR, 2.6, NOIR_WHITE, NOIR_INK, 1.0);
        } else {
            // Razor-thin diegetic side micro-arcs (Left = Dash CD, Right = Flash-Draw / Magazine pip!)
            const arcR = r + 10.5;
            const drawMiniArc = (aStart: number, aEnd: number, strokeCol: string, width: number, alpha: number): void => {
                const segs = 6;
                const pts: number[] = [];
                for (let k = 0; k <= segs; k++) {
                    const a = aStart + (aEnd - aStart) * (k / segs);
                    pts.push(pt.x + Math.cos(a) * arcR, pt.y + Math.sin(a) * arcR);
                }
                VfxDraw.withAlpha(g, alpha, () => g.drawLines(0, 0, pts, strokeCol, width));
            };
            const dashReady = m.dashCooldown <= 0;
            const dashRatio = dashReady ? 1 : Math.max(0, Math.min(1, 1 - m.dashCooldown / Math.max(0.01, m.dashMaxCooldown)));
            const leftStart = (142 * Math.PI) / 180;
            const leftEnd = (218 * Math.PI) / 180;
            drawMiniArc(leftStart, leftEnd, NOIR_DIM, 1.8, 0.55);
            if (dashRatio > 0.02) {
                drawMiniArc(leftEnd - (leftEnd - leftStart) * dashRatio, leftEnd, dashReady ? '#E0F2FE' : '#38BDF8', 2.0, dashReady ? 0.85 : 0.72);
            }

            const rightTop = (-38 * Math.PI) / 180;
            const rightBot = (38 * Math.PI) / 180;
            drawMiniArc(rightTop, rightBot, NOIR_DIM, 1.8, 0.55);
            const ammoFrac = Math.max(0, Math.min(1, m.magAmmo / Math.max(1, m.magMax)));
            if (m.postDashCritTimer > 0) {
                const fdFrac = Math.max(0.05, Math.min(1, m.postDashCritTimer / ZR_FLASH_DRAW_SEC));
                drawMiniArc(rightBot - (rightBot - rightTop) * fdFrac, rightBot, '#38BDF8', 2.4, 0.95);
            } else if (ammoFrac > 0.01) {
                const ammoArcCol = perfReady ? NOIR_AMBER : ammoFrac <= 0.25 ? NOIR_CRIMSON : '#E2E8F0';
                drawMiniArc(rightBot - (rightBot - rightTop) * ammoFrac, rightBot, ammoArcCol, 2.1, 0.88);
            }
        }

        // Crisp Lock-On Corner Brackets (Enemy = crimson, Parked SUV = pulsing amber collateral warning!)
        if (this._aimLockKind !== 'none') {
            const brkR = r + 4.5;
            const brkLen = 4.2;
            const isCar = this._aimLockKind === 'car';
            const brkCol = isCar ? NOIR_AMBER : NOIR_CRIMSON;
            const brkAlpha = isCar ? 0.65 + Math.sin(this._time * 22) * 0.32 : 0.88;
            VfxDraw.withAlpha(g, brkAlpha, () => {
                // Top-left, Top-right, Bottom-left, Bottom-right angled corner brackets
                g.drawLines(0, 0, [pt.x - brkR, pt.y - brkR + brkLen, pt.x - brkR, pt.y - brkR, pt.x - brkR + brkLen, pt.y - brkR], brkCol, 1.8);
                g.drawLines(0, 0, [pt.x + brkR - brkLen, pt.y - brkR, pt.x + brkR, pt.y - brkR, pt.x + brkR, pt.y - brkR + brkLen], brkCol, 1.8);
                g.drawLines(0, 0, [pt.x - brkR, pt.y + brkR - brkLen, pt.x - brkR, pt.y + brkR, pt.x - brkR + brkLen, pt.y + brkR], brkCol, 1.8);
                g.drawLines(0, 0, [pt.x + brkR - brkLen, pt.y + brkR, pt.x + brkR, pt.y + brkR, pt.x + brkR, pt.y + brkR - brkLen], brkCol, 1.8);
                if (isCar) {
                    VfxDraw.drawText(g, '!', pt.x, pt.y - brkR - 14, 'bold 11px PingFang SC', NOIR_AMBER, NOIR_SHADOW, 2.2);
                }
            });
        }

        if (this._hitMarkerTimer > 0 && this._killMarkerTimer <= 0) {
            const p = this._hitMarkerTimer / 0.11;
            const d0 = 4;
            const d1 = 9 + (1 - p) * 2.5;
            VfxDraw.withAlpha(g, Math.min(1, p * 1.6), () => {
                g.drawLine(pt.x - d1, pt.y - d1, pt.x - d0, pt.y - d0, NOIR_WHITE, 2.2);
                g.drawLine(pt.x + d0, pt.y - d0, pt.x + d1, pt.y - d1, NOIR_WHITE, 2.2);
                g.drawLine(pt.x - d1, pt.y + d1, pt.x - d0, pt.y + d0, NOIR_WHITE, 2.2);
                g.drawLine(pt.x + d0, pt.y + d0, pt.x + d1, pt.y + d1, NOIR_WHITE, 2.2);
            });
        }
        if (this._killMarkerTimer > 0) {
            const p = this._killMarkerTimer / 0.19;
            const d0 = 4.5;
            const d1 = 12 + (1 - p) * 4;
            VfxDraw.withAlpha(g, Math.min(1, p * 1.5), () => {
                g.drawLine(pt.x - d1, pt.y - d1, pt.x - d0, pt.y - d0, NOIR_CRIMSON, 3);
                g.drawLine(pt.x + d0, pt.y - d0, pt.x + d1, pt.y - d1, NOIR_CRIMSON, 3);
                g.drawLine(pt.x - d1, pt.y + d1, pt.x - d0, pt.y + d0, NOIR_CRIMSON, 3);
                g.drawLine(pt.x + d0, pt.y + d0, pt.x + d1, pt.y + d1, NOIR_CRIMSON, 3);
            });
        }
        if (this._headshotMarkerTimer > 0) {
            const p = this._headshotMarkerTimer / 0.22;
            const d0 = 4.5;
            const d1 = 13.5 + (1 - p) * 4.5;
            VfxDraw.withAlpha(g, Math.min(1, p * 1.5), () => {
                g.drawLine(pt.x - d1, pt.y - d1, pt.x - d0, pt.y - d0, NOIR_AMBER, 3.2);
                g.drawLine(pt.x + d0, pt.y - d0, pt.x + d1, pt.y - d1, NOIR_AMBER, 3.2);
                g.drawLine(pt.x - d1, pt.y + d1, pt.x - d0, pt.y + d0, NOIR_AMBER, 3.2);
                g.drawLine(pt.x + d0, pt.y + d0, pt.x + d1, pt.y + d1, NOIR_AMBER, 3.2);
                g.drawCircle(pt.x, pt.y, d0 + 1.5, undefined, '#FEF08A', 1.6);
            });
        }
        if (this._shieldMarkerTimer > 0) {
            const p = this._shieldMarkerTimer / 0.14;
            const s = 10 + (1 - p) * 4;
            VfxDraw.withAlpha(g, p, () => {
                g.drawPoly(0, 0, [pt.x, pt.y - s, pt.x + s, pt.y, pt.x, pt.y + s, pt.x - s, pt.y], undefined, NOIR_AMBER, 2.2);
            });
        }
    }

    private _drawDpsTelemetryPanel(g: Laya.Graphics, py = 70): void {
        const snap = this._model.dpsMeter.getSnapshot();
        const px = 20;
        const pw = 216;
        const ph = 136;
        this._drawNoirPlate(g, px, py, pw, ph, {
            skew: 6,
            fill: NOIR_INK,
            fillAlpha: 0.92,
            border: NOIR_AMBER,
            borderW: 1.8,
            accentCol: NOIR_CRIMSON,
            shadow: 4,
        });
        UiIcons.drawBolt(g, px + 22, py + 16, 7.5, NOIR_AMBER);
        VfxDraw.drawText(g, `${snap.currentDps}`, px + 68, py + 6, 'bold 24px PingFang SC', NOIR_WHITE, NOIR_SHADOW, 2);
        VfxDraw.drawText(g, 'DPS', px + 114, py + 16, 'bold 10.5px PingFang SC', NOIR_CRIMSON, 'transparent', 0);
        this._drawNoirKeycap(g, px + pw - 20, py + 15, 'H', NOIR_DIM);

        VfxDraw.drawText(g, `MAX ${snap.peakDps}`, px + 62, py + 38, 'bold 10.5px PingFang SC', NOIR_AMBER, 'transparent', 0);
        VfxDraw.drawText(
            g,
            snap.lastTtkSeconds > 0 ? `TTK ${snap.lastTtkSeconds.toFixed(2)}s` : `CRIT ${snap.critRatePct}%`,
            px + 158,
            py + 38,
            'bold 10.5px PingFang SC',
            '#4ADE80',
            'transparent',
            0
        );

        const chartX = px + 14;
        const chartY = py + 56;
        const chartW = pw - 28;
        const chartH = 50;
        g.drawRect(chartX, chartY, chartW, chartH, '#05040A', NOIR_DIM, 1);
        const bars = snap.sparkline;
        const barStep = chartW / bars.length;
        for (let i = 0; i < bars.length; i++) {
            const ratio = Math.min(1, bars[i] / Math.max(80, snap.maxBinDps));
            const bh = Math.max(2, Math.round(ratio * (chartH - 6)));
            const col = ratio > 0.78 ? NOIR_CRIMSON : ratio > 0.45 ? NOIR_AMBER : '#CBD5E1';
            g.drawRect(chartX + i * barStep + 1.5, chartY + chartH - 3 - bh, Math.max(3, barStep - 3), bh, col);
        }
        VfxDraw.drawText(g, `Σ${snap.totalDamage} · ${snap.critRatePct}% · ↑${snap.maxHit}`, px + pw * 0.5, py + 114, 'bold 10px PingFang SC', '#CBD5E1', 'transparent', 0);
    }

    private _drawRangeToolbar(g: Laya.Graphics): void {
        const m = this._model;
        const loc = this._commercialPrefs.locale;
        const op = m.getOperatorSpec();
        const items: Array<{ id: string; key: string; label: string; col: string; active: boolean }> = [
            { id: 'rng_op', key: 'F1', label: loc === 'en' ? op.nameEn : op.name.split(' · ')[0], col: NOIR_AMBER, active: true },
            { id: 'rng_super', key: 'F2', label: m.rangeSuperBuild ? 'EVO ON' : 'EVO OFF', col: m.rangeSuperBuild ? NOIR_AMBER : '#94A3B8', active: m.rangeSuperBuild },
            { id: 'rng_boss', key: 'F3', label: m.rangeBossMode ? 'BOSS ON' : 'BOSS OFF', col: m.rangeBossMode ? NOIR_CRIMSON : '#94A3B8', active: m.rangeBossMode },
            { id: 'rng_reset', key: 'F4', label: 'RESET', col: NOIR_WHITE, active: false },
        ];
        for (let i = 0; i < items.length; i++) {
            const it = items[i];
            const y = this._rangeToolbarBaseY + i * 32;
            const hover = this._ui.hoverId === it.id;
            this._drawNoirPlate(g, 18, y, 216, 26, {
                skew: 6,
                fill: hover ? NOIR_CRIMSON_DARK : NOIR_INK,
                border: hover ? NOIR_WHITE : it.col,
                borderW: 1.6,
                accentCol: it.col,
                shadow: 3,
            });
            this._drawNoirKeycap(g, 42, y + 13, it.key, it.col);
            VfxDraw.drawText(g, it.label, 140, y + 6, 'bold 11px PingFang SC', hover ? NOIR_WHITE : it.col, 'transparent', 0);
        }
    }

    // ==================== Dramatic Lower-Third Cinematic Street-Noir Title Screen ====================

    private _drawTitleModal(g: Laya.Graphics): void {
        const p = this._profile;
        const loc = this._commercialPrefs.locale;
        const fade = Math.min(1, this._modalAnim * 2.2);

        // Lower-band atmospheric ink fade ONLY — upper 65%+ rain-slicked cyber-noir street stays WIDE OPEN!
        for (let k = 0; k < 10; k++) {
            const t = 1 - k / 10;
            VfxDraw.withAlpha(g, t * t * 0.72 * fade, () => g.drawRect(0, H - (k + 1) * 24, W, 24.5, NOIR_INK));
        }

        // Top-Right Clean Icon Bar: Coin + Armory Wrench + Sound
        this._drawNoirPlate(g, W - 222, 19, 106, 38, {
            skew: NOIR_SKEW,
            fill: NOIR_INK,
            fillAlpha: 0.92,
            border: NOIR_AMBER,
            borderW: 2,
            shadow: 4,
        });
        UiIcons.drawCoin(g, W - 194, 38, 9.5);
        VfxDraw.drawText(g, `${p.soulCredits}`, W - 148, 29, 'bold 16.5px PingFang SC', NOIR_AMBER, NOIR_SHADOW, 2);

        const canAfford = this._canAffordAnyUpgrade() || getUnclaimedSeasonCount('zr', this._getSeasonState()) > 0;
        const armBtn = this._drawNoirSquareBtn(g, TITLE_ARMORY_CX, TITLE_ARMORY_CY, 38, {
            fill: this._armoryOpen ? NOIR_CRIMSON_DARK : NOIR_INK,
            border: canAfford ? NOIR_AMBER : NOIR_CRIMSON,
            spring: this._ui.getSpring('armory_btn'),
        });
        UiIcons.drawWrench(g, armBtn.cx, armBtn.cy, 10.5 * armBtn.scale, canAfford ? NOIR_AMBER : NOIR_WHITE);
        if (canAfford && !this._armoryOpen) {
            g.drawRect(TITLE_ARMORY_CX + 11, TITLE_ARMORY_CY - 17, 7, 7, NOIR_AMBER, NOIR_INK, 1.4);
        }

        const sndBtn = this._drawNoirSquareBtn(g, TITLE_SOUND_CX, TITLE_SOUND_CY, 38, {
            fill: NOIR_INK,
            border: this._sfx.muted ? NOIR_DIM : NOIR_CRIMSON,
            spring: this._ui.getSpring('title_sound_btn'),
        });
        UiIcons.drawSound(g, sndBtn.cx, sndBtn.cy, 10 * sndBtn.scale, this._sfx.muted, NOIR_WHITE);

        // Lower-Third Dramatic Comic Title Logo (bold slanted crimson slash + stark white headline)
        g.drawPoly(0, 0, [52, H - 208, 60, H - 208, 52, H - 160, 44, H - 160], NOIR_CRIMSON);
        VfxDraw.drawText(
            g,
            tLoc(loc, '暗夜街区双枪', 'MIDNIGHT RESCUE'),
            loc === 'en' ? 216 : 178,
            H - 206,
            loc === 'en' ? 'bold 34px PingFang SC' : 'bold 38px PingFang SC',
            NOIR_WHITE,
            NOIR_SHADOW,
            5
        );

        // Clean Single-Row Mode Selector (PNG icon + crisp 2-4 char label)
        const modeY = H - 144;
        const campActive = !this._selectedEndless && !this._selectedBossRush && !this._selectedWeeklyCup && !this._selectedRange;
        const modeDefs: Array<{
            id: string;
            x: number;
            w: number;
            active: boolean;
            accent: string;
            label: string;
            icon: 'flag' | 'bolt' | 'crown' | 'target' | 'warn';
        }> = [
            { id: 'mode_campaign', x: 46, w: 96, active: campActive, accent: NOIR_CRIMSON, label: tLoc(loc, '战役', 'OPS'), icon: 'flag' },
            { id: 'mode_endless', x: 148, w: 96, active: this._selectedEndless, accent: NOIR_CRIMSON, label: tLoc(loc, '无尽', 'END'), icon: 'bolt' },
            { id: 'mode_weekly', x: 250, w: 96, active: this._selectedWeeklyCup, accent: NOIR_AMBER, label: tLoc(loc, '周赛', 'CUP'), icon: 'crown' },
            { id: 'mode_range', x: 352, w: 96, active: this._selectedRange, accent: NOIR_AMBER, label: tLoc(loc, '靶场', 'LAB'), icon: 'target' },
            { id: 'mode_boss_rush', x: 454, w: 104, active: this._selectedBossRush, accent: NOIR_CRIMSON, label: tLoc(loc, '首领', 'BOSS'), icon: 'warn' },
        ];
        for (let i = 0; i < modeDefs.length; i++) {
            const md = modeDefs[i];
            const btn = this._drawNoirButton(g, {
                x: md.x,
                y: modeY,
                w: md.w,
                h: 34,
                skew: 7,
                fill: md.active ? (md.accent === NOIR_AMBER ? NOIR_AMBER_DARK : NOIR_CRIMSON_DARK) : NOIR_INK,
                border: md.active ? md.accent : NOIR_DIM,
                accentCol: md.active ? md.accent : undefined,
                active: md.active,
                spring: this._ui.getSpring(md.id),
            });
            const ix = btn.cx - 22;
            if (md.icon === 'flag') UiIcons.drawFlag(g, ix, btn.cy, 7.8, md.active ? NOIR_WHITE : md.accent);
            else if (md.icon === 'bolt') UiIcons.drawBolt(g, ix, btn.cy, 7.8, md.active ? NOIR_WHITE : md.accent);
            else if (md.icon === 'crown') UiIcons.drawCrown(g, ix, btn.cy, 7.8, md.active ? NOIR_AMBER : md.accent, NOIR_INK);
            else if (md.icon === 'target') UiIcons.drawTarget(g, ix, btn.cy, 7.8, md.active ? NOIR_WHITE : md.accent);
            else UiIcons.drawWarningTri(g, ix, btn.cy, 7.8, md.active ? NOIR_AMBER : md.accent);
            VfxDraw.drawText(g, md.label, btn.cx + 11, btn.cy - 7, 'bold 12px PingFang SC', md.active ? NOIR_WHITE : '#CBD5E1', 'transparent', 0);
        }

        // Inline District Tabs (only when Campaign active & D2+ unlocked, ZERO extra stacked rows!)
        const maxUnlockedDist = Math.min(ZR_DISTRICTS.length - 1, p.bestDistrict);
        if (campActive && maxUnlockedDist > 0) {
            const selIdx = Math.min(this._selectedDistrict, maxUnlockedDist);
            for (let d = 0; d <= maxUnlockedDist; d++) {
                const dx = 574 + d * 48;
                const active = d === selIdx;
                const dBtn = this._drawNoirButton(g, {
                    x: dx,
                    y: modeY,
                    w: 42,
                    h: 34,
                    skew: 6,
                    fill: active ? NOIR_CRIMSON : NOIR_INK,
                    border: active ? NOIR_WHITE : NOIR_DIM,
                    active,
                    spring: this._ui.getSpring(`dist_${d}`),
                });
                VfxDraw.drawText(g, `D${d + 1}`, dBtn.cx, dBtn.cy - 7, 'bold 12.5px PingFang SC', active ? NOIR_WHITE : '#94A3B8', 'transparent', 0);
            }
        }

        // Right-aligned 3 Compact Slanted Risk Contract Toggle Chips (slanted right edge flush with PLAY button!)
        if (!this._selectedRange) {
            if (this._selectedContracts.length > 0) {
                const bonusPct = this._selectedContracts.length * 40;
                this._drawNoirPlate(g, 1156, modeY - 28, 88, 22, {
                    skew: 4,
                    fill: NOIR_AMBER_DARK,
                    border: NOIR_AMBER,
                    borderW: 1.6,
                    shadow: 2,
                });
                UiIcons.drawCrown(g, 1175, modeY - 17, 6.0, NOIR_AMBER, NOIR_INK);
                VfxDraw.drawText(g, `+${bonusPct}%`, 1212, modeY - 23.5, 'bold 12px PingFang SC', NOIR_AMBER, NOIR_SHADOW, 1.8);
            }
            for (let i = 0; i < ZR_CONTRACTS.length; i++) {
                const c = ZR_CONTRACTS[i];
                const active = this._selectedContracts.includes(c.id);
                const cx = 900 + i * 116;
                const cBtn = this._drawNoirButton(g, {
                    x: cx,
                    y: modeY,
                    w: 108,
                    h: 34,
                    skew: 6,
                    fill: active ? NOIR_AMBER_DARK : NOIR_INK,
                    border: active ? NOIR_AMBER : NOIR_DIM,
                    accentCol: active ? NOIR_AMBER : undefined,
                    active,
                    spring: this._ui.getSpring(`contract_${c.id}`),
                });
                UiIcons.drawWarningTri(g, cBtn.cx - 35, cBtn.cy, 6.5, active ? NOIR_AMBER : '#64748B');
                VfxDraw.drawText(
                    g,
                    locName(loc, ZR_EN_MAP, c.id, c.name),
                    cBtn.cx + 8,
                    cBtn.cy - 6.5,
                    loc === 'en' ? 'bold 10px PingFang SC' : 'bold 11px PingFang SC',
                    active ? NOIR_AMBER : '#94A3B8',
                    'transparent',
                    0
                );
            }
        }

        // Bottom Row Left: 8 Cohesive Uniform Slanted Noir Weapon Loadout Tiles
        for (let i = 0; i < ZR_WEAPON_ORDER.length; i++) {
            const wid = ZR_WEAPON_ORDER[i];
            const w = ZR_WEAPONS[wid];
            const unlocked = p.unlockedWeapons.includes(wid);
            const equipped = p.equippedWeapon === wid;
            const canUnlock = !unlocked && p.soulCredits >= w.cost;
            const rawBr = p.weaponBranches?.[wid];
            const brSlot: ZrBranchSlot = rawBr === 'C' ? 'C' : rawBr === 'B' ? 'B' : 'A';
            const x = 46 + i * 62;
            const btn = this._drawNoirButton(g, {
                x,
                y: H - 96,
                w: 56,
                h: 54,
                skew: 7,
                fill: equipped ? NOIR_CRIMSON_DARK : NOIR_INK,
                border: equipped ? NOIR_CRIMSON : canUnlock ? NOIR_AMBER : unlocked ? '#56436E' : '#2E233D',
                accentCol: equipped ? NOIR_AMBER : canUnlock ? NOIR_AMBER : unlocked ? NOIR_CRIMSON : undefined,
                active: equipped,
                spring: this._ui.getSpring(`wep_${wid}`),
            });
            const bodyCol = equipped ? NOIR_WHITE : unlocked ? '#E2E8F0' : canUnlock ? '#CBD5E1' : '#94A3B8';
            const accentCol = equipped ? NOIR_AMBER : unlocked ? NOIR_CRIMSON : canUnlock ? NOIR_AMBER : '#64748B';
            VfxDraw.withAlpha(g, unlocked ? 1 : canUnlock ? 0.85 : 0.64, () => {
                this._drawWeaponSilhouette(g, btn.cx, btn.cy - 6, wid, bodyCol, accentCol);
            });
            if (!unlocked) {
                UiIcons.drawCoin(g, btn.cx - 13, btn.cy + 15, 4.4, canUnlock ? NOIR_AMBER : '#64748B', NOIR_INK);
                VfxDraw.drawText(g, `${w.cost}`, btn.cx + 7, btn.cy + 9, 'bold 9.5px PingFang SC', canUnlock ? NOIR_AMBER : '#94A3B8', 'transparent', 0);
            } else {
                VfxDraw.drawText(
                    g,
                    w.shortTag,
                    btn.cx,
                    btn.cy + 9,
                    'bold 9.5px PingFang SC',
                    equipped ? NOIR_AMBER : '#CBD5E1',
                    'transparent',
                    0
                );
                if (brSlot !== 'A') {
                    VfxDraw.drawText(g, brSlot, x + 13, btn.cy - 22, 'bold 9.5px PingFang SC', NOIR_AMBER, 'transparent', 0);
                }
            }
        }

        // Hover-Only Compact Icon+Bar Weapon Stat Strip (positioned cleanly below weapon row — zero overlap with title headline!)
        if (!this._armoryOpen && this._ui.hoverId && this._ui.hoverId.startsWith('wep_')) {
            const hWid = this._ui.hoverId.slice(4) as ZrWeaponId;
            const hIdx = ZR_WEAPON_ORDER.indexOf(hWid);
            const hw = ZR_WEAPONS[hWid];
            if (hIdx >= 0 && hw) {
                const pw = hw.specialTag ? 196 : 154;
                const px = Math.max(46, Math.min(W - pw - 280, 46 + hIdx * 62 + 28 - pw * 0.5));
                const py = H - 36;
                this._drawNoirPlate(g, px, py, pw, 26, { skew: 6, fill: NOIR_INK, border: NOIR_CRIMSON, borderW: 1.8, shadow: 3 });
                UiIcons.drawTarget(g, px + 18, py + 13, 6, NOIR_CRIMSON);
                UiKit.drawSegmentedBar(g, px + 28, py + 9.5, 40, 7, hw.dmgRating / 5, hw.dmgRating / 5, 5, 3, NOIR_CRIMSON, NOIR_WHITE, '#1E1529');
                UiIcons.drawBolt(g, px + 82, py + 13, 6, NOIR_AMBER);
                UiKit.drawSegmentedBar(g, px + 92, py + 9.5, 40, 7, hw.spdRating / 5, hw.spdRating / 5, 5, 3, NOIR_AMBER, NOIR_WHITE, '#1E1529');
                if (hw.specialTag) {
                    VfxDraw.drawText(g, hw.specialTag, px + pw - 24, py + 6, 'bold 10.5px PingFang SC', NOIR_AMBER, 'transparent', 0);
                }
            }
        }

        // Bottom Row Right: Blazing Crimson Slanted PLAY Button
        const playBtn = this._drawNoirButton(g, {
            x: W - 266,
            y: H - 100,
            w: 220,
            h: 62,
            skew: 10,
            fill: NOIR_CRIMSON,
            border: NOIR_WHITE,
            accentCol: NOIR_AMBER,
            active: true,
            spring: this._ui.getSpring('start_btn'),
        });
        UiIcons.drawPlay(g, playBtn.cx - 42, playBtn.cy, 15 * playBtn.scale, NOIR_WHITE, NOIR_INK);
        VfxDraw.drawText(g, tLoc(loc, '出击', 'PLAY'), playBtn.cx + 22, playBtn.cy - 13, 'bold 24px PingFang SC', NOIR_WHITE, NOIR_SHADOW, 3.5);

        if (this._armoryOpen) {
            this._drawArmoryDrawer(g);
        }
    }

    // ==================== Safe House Armory Drawer (Cyber-Noir Restyle, Ultra-Terse Labels) ====================

    private _drawArmoryDrawer(g: Laya.Graphics): void {
        const p = this._profile;
        const s = easeOutBack(this._armoryAnim);
        VfxDraw.withAlpha(g, 0.7 * Math.min(1, this._armoryAnim * 2), () => g.drawRect(0, 0, W, H, '#040309'));
        g.save();
        g.translate(W * 0.5 * (1 - s), H * 0.5 * (1 - s));
        g.scale(s, s);
        this._drawNoirPlate(g, 250, 184, 780, 332, {
            skew: 10,
            fill: NOIR_INK,
            fillAlpha: 0.96,
            border: NOIR_CRIMSON,
            borderW: 2.4,
            accentCol: NOIR_CRIMSON,
            shadow: 6,
        });

        const loc = this._commercialPrefs.locale;
        UiIcons.drawWrench(g, 278, 216, 11.5, NOIR_AMBER);
        VfxDraw.drawText(g, tLoc(loc, '安全屋', 'BASE'), 320, 207, 'bold 16px PingFang SC', NOIR_WHITE, NOIR_SHADOW, 2);

        const tabDefs: Array<{ id: 'upgrades' | 'operators' | 'relics' | 'branches' | 'pass' | 'codex' | 'custom' | 'skins' | 'ranks' | 'settings'; label: string; col: string }> = [
            { id: 'upgrades', label: tLoc(loc, '强化', 'UPG'), col: NOIR_CRIMSON },
            { id: 'operators', label: tLoc(loc, '干员', 'OPS'), col: NOIR_AMBER },
            { id: 'relics', label: tLoc(loc, '遗物', 'RLC'), col: NOIR_CRIMSON },
            { id: 'branches', label: tLoc(loc, '分支', 'MOD'), col: NOIR_AMBER },
            { id: 'pass', label: tLoc(loc, '战令', 'S1'), col: NOIR_AMBER },
            { id: 'codex', label: tLoc(loc, '图鉴', 'DEX'), col: NOIR_CRIMSON },
            { id: 'custom', label: tLoc(loc, '沙盒', 'LAB'), col: NOIR_AMBER },
            { id: 'skins', label: tLoc(loc, '涂装', 'SKN'), col: NOIR_CRIMSON },
            { id: 'ranks', label: tLoc(loc, '榜单', 'RNK'), col: NOIR_AMBER },
            { id: 'settings', label: tLoc(loc, '设置', 'SET'), col: NOIR_WHITE },
        ];
        const unclaimedPassZr = getUnclaimedSeasonCount('zr', this._getSeasonState());
        for (let ti = 0; ti < tabDefs.length; ti++) {
            const tb = tabDefs[ti];
            const tx = 354 + ti * 51;
            const active = this._armoryTab === tb.id;
            this._drawNoirPlate(g, tx, 202, 48, 28, {
                skew: 5,
                fill: active ? NOIR_CRIMSON_DARK : NOIR_INK_ALT,
                border: active ? tb.col : NOIR_DIM,
                borderW: active ? 2 : 1.2,
                shadow: 2,
            });
            VfxDraw.drawText(g, tb.label, tx + 24, 209, 'bold 10.5px PingFang SC', active ? NOIR_WHITE : '#94A3B8', 'transparent', 0);
            if (tb.id === 'pass' && unclaimedPassZr > 0 && !active) {
                g.drawRect(tx + 40, 203, 6, 6, NOIR_AMBER);
            }
        }

        this._drawNoirPlate(g, 876, 201, 96, 32, { skew: 6, fill: NOIR_INK_ALT, border: NOIR_AMBER, borderW: 1.8, shadow: 2 });
        UiIcons.drawCoin(g, 896, 217, 7.5);
        VfxDraw.drawText(g, `${p.soulCredits}`, 936, 209, 'bold 14.5px PingFang SC', NOIR_AMBER, 'transparent', 0);

        const closeBtn = this._drawNoirSquareBtn(g, 1002, 216, 32, { fill: NOIR_INK_ALT, border: NOIR_CRIMSON, spring: this._ui.getSpring('armory_close') });
        UiIcons.drawClose(g, closeBtn.cx, closeBtn.cy, 8 * closeBtn.scale, NOIR_WHITE);

        if (this._armoryTab === 'pass') {
            this._drawSeasonPassTab(g);
        } else if (this._armoryTab === 'upgrades') {
            for (let i = 0; i < ZR_UPGRADES.length; i++) {
                const u = ZR_UPGRADES[i];
                const lvl = p.upgrades[u.id];
                const cost = getZrUpgradeCost(u.id, lvl);
                const canBuy = cost !== null && p.soulCredits >= cost;
                const x = 279 + i * 186;
                const btn = this._drawNoirButton(g, {
                    x,
                    y: 266,
                    w: 164,
                    h: 214,
                    skew: 8,
                    fill: canBuy ? NOIR_CRIMSON_DARK : NOIR_INK_ALT,
                    border: canBuy ? NOIR_CRIMSON : NOIR_DIM,
                    accentCol: canBuy ? NOIR_AMBER : u.color,
                    active: this._ui.hoverId === `upg_${u.id}`,
                    spring: this._ui.getSpring(`upg_${u.id}`),
                });
                this._drawZrUpgradeIcon(g, btn.cx, 316, u.id, u.color, 18);
                VfxDraw.drawText(g, u.shortStat, btn.cx, 360, 'bold 18px PingFang SC', NOIR_WHITE, NOIR_SHADOW, 2.5);
                UiKit.drawSegmentedBar(g, btn.cx - 56, 397, 112, 8, lvl / u.maxLevel, lvl / u.maxLevel, u.maxLevel, 4, NOIR_CRIMSON, NOIR_WHITE, '#1E152B');
                this._drawNoirPlate(g, btn.cx - 50, 424, 100, 32, { skew: 5, fill: NOIR_INK, border: cost === null ? '#4ADE80' : canBuy ? NOIR_AMBER : NOIR_DIM, borderW: 1.5, shadow: 2 });
                if (cost === null) {
                    VfxDraw.drawText(g, 'MAX', btn.cx, 432, 'bold 14px PingFang SC', '#4ADE80', 'transparent', 0);
                } else {
                    UiIcons.drawCoin(g, btn.cx - 22, 440, 7.5, canBuy ? NOIR_AMBER : '#64748B', NOIR_INK);
                    VfxDraw.drawText(g, `${cost}`, btn.cx + 12, 432, 'bold 15px PingFang SC', canBuy ? NOIR_AMBER : '#94A3B8', 'transparent', 0);
                }
            }
        } else if (this._armoryTab === 'operators') {
            const ownedOps = Array.isArray(p.unlockedOperators) ? p.unlockedOperators : ['warden'];
            const eqOp = p.equippedOperator ?? 'warden';
            for (let i = 0; i < ZR_OPERATORS.length; i++) {
                const op = ZR_OPERATORS[i];
                const owned = ownedOps.includes(op.id);
                const equipped = eqOp === op.id;
                const canBuy = !owned && p.soulCredits >= op.cost;
                const x = 272 + i * 148;
                const btn = this._drawNoirButton(g, {
                    x,
                    y: 266,
                    w: 142,
                    h: 214,
                    skew: 7,
                    fill: equipped ? NOIR_CRIMSON_DARK : NOIR_INK_ALT,
                    border: equipped ? NOIR_CRIMSON : canBuy ? NOIR_AMBER : NOIR_DIM,
                    accentCol: op.color,
                    active: equipped || this._ui.hoverId === `op_${op.id}`,
                    spring: this._ui.getSpring(`op_${op.id}`),
                });
                if (op.id === 'warden') UiIcons.drawShield(g, btn.cx, 298, 14, op.color, NOIR_INK);
                else if (op.id === 'reaper') UiIcons.drawCrosshair(g, btn.cx, 298, 14, op.color);
                else if (op.id === 'medic') {
                    g.drawRect(btn.cx - 4.2, 298 - 11, 8.4, 22, op.color, NOIR_INK, 1.8);
                    g.drawRect(btn.cx - 11, 298 - 4.2, 22, 8.4, op.color, NOIR_INK, 1.8);
                }
                else if (op.id === 'zero_k') UiIcons.drawTarget(g, btn.cx, 298, 14, op.color);
                else UiIcons.drawBolt(g, btn.cx, 298, 14, op.color);
                VfxDraw.drawText(g, loc === 'en' ? op.nameEn : op.name.split(' · ')[0], btn.cx, 324, 'bold 13px PingFang SC', NOIR_WHITE, NOIR_SHADOW, 2);
                VfxDraw.drawText(g, op.roleTag, btn.cx, 345, 'bold 10px PingFang SC', op.color, 'transparent', 0);
                g.drawLine(btn.cx - 46, 365, btn.cx + 46, 365, NOIR_DIM, 1.2);
                const passiveRaw = loc === 'en' ? op.passiveDescEn : op.passiveDesc;
                const passiveLines = ZombieRescueGameEntry._wrapTextLines(passiveRaw, 20, 2);
                for (let li = 0; li < passiveLines.length; li++) {
                    const line = passiveLines[li];
                    const font = line.length > 13 ? 'bold 9px PingFang SC' : 'bold 9.5px PingFang SC';
                    VfxDraw.drawText(g, line, btn.cx, 374 + li * 16, font, '#E2E8F0', 'transparent', 0);
                }
                this._drawNoirPlate(g, btn.cx - 46, 434, 92, 28, { skew: 5, fill: NOIR_INK, border: equipped ? '#4ADE80' : owned ? NOIR_WHITE : canBuy ? NOIR_AMBER : NOIR_DIM, borderW: 1.5, shadow: 2 });
                if (equipped) {
                    VfxDraw.drawText(g, 'ON', btn.cx, 440, 'bold 12px PingFang SC', '#4ADE80', 'transparent', 0);
                } else if (owned) {
                    VfxDraw.drawText(g, tLoc(loc, '出战', 'USE'), btn.cx, 440, 'bold 11.5px PingFang SC', NOIR_WHITE, 'transparent', 0);
                } else {
                    UiIcons.drawCoin(g, btn.cx - 20, 448, 6.2, canBuy ? NOIR_AMBER : '#64748B', NOIR_INK);
                    VfxDraw.drawText(g, `${op.cost}`, btn.cx + 10, 440, 'bold 12px PingFang SC', canBuy ? NOIR_AMBER : '#94A3B8', 'transparent', 0);
                }
            }
        } else if (this._armoryTab === 'relics') {
            const unlocked = Array.isArray(p.unlockedRelics) ? p.unlockedRelics : ['phantom_boots'];
            const equipped = Array.isArray(p.equippedRelics) ? p.equippedRelics : ['phantom_boots'];
            for (let i = 0; i < ZR_RELICS.length; i++) {
                const r = ZR_RELICS[i];
                const col = i % 4;
                const row = Math.floor(i / 4);
                const x = 272 + col * 186;
                const y = 262 + row * 96;
                const owned = unlocked.includes(r.id);
                const slotIdx = equipped.indexOf(r.id);
                const isEq = slotIdx >= 0;
                const canBuy = !owned && p.soulCredits >= r.cost;
                this._drawNoirButton(g, {
                    x,
                    y,
                    w: 178,
                    h: 86,
                    skew: 6,
                    fill: isEq ? NOIR_CRIMSON_DARK : NOIR_INK_ALT,
                    border: isEq ? NOIR_CRIMSON : owned ? NOIR_DIM : canBuy ? NOIR_AMBER : '#221A2E',
                    accentCol: isEq ? NOIR_AMBER : undefined,
                    active: isEq,
                    spring: this._ui.getSpring(`relic_${r.id}`),
                });
                VfxDraw.drawText(g, tLoc(loc, r.nameZh, r.nameEn), x + 76, y + 14, 'bold 12px PingFang SC', isEq ? NOIR_WHITE : r.color, 'transparent', 0);
                if (isEq) {
                    g.drawRect(x + 134, y + 10, 32, 16, NOIR_AMBER);
                    VfxDraw.drawText(g, `S${slotIdx + 1}`, x + 150, y + 12, 'bold 10px PingFang SC', NOIR_INK, 'transparent', 0);
                } else if (!owned) {
                    UiIcons.drawCoin(g, x + 136, y + 18, 5.5, canBuy ? NOIR_AMBER : '#64748B', NOIR_INK);
                    VfxDraw.drawText(g, `${r.cost}`, x + 158, y + 12, 'bold 10.5px PingFang SC', canBuy ? NOIR_AMBER : '#64748B', 'transparent', 0);
                }
                VfxDraw.drawText(g, tLoc(loc, r.shortTagZh, r.shortTagEn), x + 89, y + 48, 'bold 11px PingFang SC', r.color, 'transparent', 0);
            }
            VfxDraw.drawText(g, `SLOTS ${equipped.length}/2`, 640, 472, 'bold 12px PingFang SC', NOIR_AMBER, 'transparent', 0);
        } else if (this._armoryTab === 'codex') {
            const mast = getCodexMastery(ZR_CODEX, p.codexKills);
            const collected = Array.isArray(p.collectedIntel) ? p.collectedIntel : [];
            const trueUnlocked = isTrueEndingUnlocked('zr', p.bestDistrict, collected);
            if (this._codexSubMode === 'bestiary') {
                for (let i = 0; i < ZR_CODEX.length; i++) {
                    const c = ZR_CODEX[i];
                    const col = i % 4;
                    const row = Math.floor(i / 4);
                    const x = 272 + col * 186;
                    const y = 262 + row * 96;
                    const kills = p.codexKills?.[c.id] ?? 0;
                    const known = kills > 0;
                    this._drawNoirPlate(g, x, y, 178, 86, {
                        skew: 6,
                        fill: c.isBoss ? NOIR_CRIMSON_DARK : NOIR_INK_ALT,
                        border: known ? c.color : NOIR_DIM,
                        borderW: 1.6,
                        accentCol: c.color,
                        shadow: 3,
                    });
                    VfxDraw.drawText(g, tLoc(loc, c.nameZh, c.nameEn), x + 90, y + 16, 'bold 12px PingFang SC', known ? NOIR_WHITE : '#94A3B8', 'transparent', 0);
                    UiIcons.drawTarget(g, x + 56, y + 52, 7, c.color);
                    VfxDraw.drawText(g, `${kills}`, x + 102, y + 44, 'bold 14px PingFang SC', c.color, 'transparent', 0);
                }
            } else {
                for (let i = 0; i < ZR_INTEL_TAPES.length; i++) {
                    const tSpec = ZR_INTEL_TAPES[i];
                    const col = i % 3;
                    const row = Math.floor(i / 3);
                    const x = 272 + col * 248;
                    const y = 262 + row * 96;
                    const has = collected.includes(tSpec.id);
                    this._drawNoirPlate(g, x, y, 240, 86, {
                        skew: 6,
                        fill: has ? NOIR_CRIMSON_DARK : NOIR_INK_ALT,
                        border: has ? NOIR_AMBER : NOIR_DIM,
                        borderW: 1.6,
                        shadow: 3,
                    });
                    UiIcons.drawStar(g, x + 28, y + 43, 9, has, NOIR_INK, NOIR_AMBER);
                    VfxDraw.drawText(g, `${tSpec.code} · D${tSpec.stageIdx + 1}`, x + 132, y + 20, 'bold 12px PingFang SC', has ? NOIR_AMBER : '#64748B', 'transparent', 0);
                    VfxDraw.drawText(g, has ? tLoc(loc, tSpec.titleZh, tSpec.titleEn) : 'LOCKED', x + 132, y + 48, 'bold 11.5px PingFang SC', has ? NOIR_WHITE : '#475569', 'transparent', 0);
                }
            }
            this._drawNoirButton(g, { x: 272, y: 460, w: 224, h: 36, skew: 6, fill: NOIR_INK_ALT, border: NOIR_AMBER, spring: this._ui.getSpring('codex_toggle') });
            VfxDraw.drawText(g, this._codexSubMode === 'bestiary' ? `INTEL ${collected.length}/6 ▶` : `CODEX ${mast.pct}%`, 384, 471, 'bold 11.5px PingFang SC', NOIR_AMBER, 'transparent', 0);
            this._drawNoirButton(g, {
                x: 748,
                y: 460,
                w: 260,
                h: 36,
                skew: 6,
                fill: trueUnlocked ? NOIR_CRIMSON : NOIR_INK_ALT,
                border: trueUnlocked ? NOIR_WHITE : NOIR_DIM,
                active: trueUnlocked,
                spring: this._ui.getSpring('codex_true_end'),
            });
            if (!trueUnlocked) UiIcons.drawLock(g, 780, 478, 7.5, '#64748B');
            else UiIcons.drawPlay(g, 780, 478, 7.5, NOIR_WHITE, NOIR_INK);
            VfxDraw.drawText(g, trueUnlocked ? 'D6 ZERO REACTOR' : '3 INTEL / D5', 886, 471, 'bold 11.5px PingFang SC', trueUnlocked ? NOIR_WHITE : '#64748B', 'transparent', 0);
        } else if (this._armoryTab === 'custom') {
            const c = this._customCfg;
            const code = encodeCustomCode(c);
            const specLabels = ['STD', '1.6×', '25% CAP'];
            const tiles = [
                { key: 'hp', title: 'HP', val: `${Math.round(CUSTOM_HP_MULTS[c.enemyHpTier] * 100)}%`, col: NOIR_CRIMSON },
                { key: 'dmg', title: 'DMG', val: `${Math.round(CUSTOM_DMG_MULTS[c.playerDmgTier] * 100)}%`, col: NOIR_AMBER },
                { key: 'spd', title: 'SPD', val: `${Math.round(CUSTOM_SPD_MULTS[c.speedTier] * 100)}%`, col: NOIR_WHITE },
                { key: 'spec', title: 'RULE', val: specLabels[c.specialMode], col: NOIR_AMBER },
                { key: 'boss', title: 'BOSS', val: c.bossEveryStage ? 'ALL' : 'OFF', col: NOIR_CRIMSON },
                { key: 'branchc', title: 'MOD C', val: c.lockBranchC ? 'ON' : 'OFF', col: NOIR_AMBER },
            ];
            for (let i = 0; i < tiles.length; i++) {
                const tl = tiles[i];
                const col = i % 3;
                const row = Math.floor(i / 3);
                const x = 274 + col * 246;
                const y = 262 + row * 80;
                this._drawNoirButton(g, { x, y, w: 236, h: 70, skew: 7, fill: NOIR_INK_ALT, border: tl.col, accentCol: tl.col, active: true, spring: this._ui.getSpring(`cust_${tl.key}`) });
                VfxDraw.drawText(g, tl.title, x + 118, y + 12, 'bold 11px PingFang SC', '#94A3B8', 'transparent', 0);
                VfxDraw.drawText(g, tl.val, x + 118, y + 36, 'bold 17px PingFang SC', tl.col, 'transparent', 0);
            }
            this._drawNoirButton(g, { x: 274, y: 434, w: 126, h: 48, skew: 6, fill: NOIR_INK_ALT, border: NOIR_DIM, spring: this._ui.getSpring('cust_rand') });
            VfxDraw.drawText(g, 'SEED', 337, 451, 'bold 12px PingFang SC', NOIR_WHITE, 'transparent', 0);
            this._drawNoirButton(g, { x: 410, y: 434, w: 150, h: 48, skew: 6, fill: NOIR_INK_ALT, border: NOIR_AMBER, spring: this._ui.getSpring('cust_copy') });
            VfxDraw.drawText(g, this._customToast || code, 485, 451, 'bold 10.5px PingFang SC', NOIR_AMBER, 'transparent', 0);
            this._drawNoirButton(g, { x: 570, y: 434, w: 150, h: 48, skew: 6, fill: NOIR_INK_ALT, border: NOIR_DIM, spring: this._ui.getSpring('cust_import') });
            VfxDraw.drawText(g, 'IMPORT', 645, 451, 'bold 12px PingFang SC', NOIR_WHITE, 'transparent', 0);
            this._drawNoirButton(g, { x: 732, y: 434, w: 274, h: 48, skew: 8, fill: NOIR_CRIMSON, border: NOIR_WHITE, accentCol: NOIR_AMBER, active: true, spring: this._ui.getSpring('cust_launch') });
            UiIcons.drawPlay(g, 822, 458, 10, NOIR_WHITE, NOIR_INK);
            VfxDraw.drawText(g, 'LAUNCH', 886, 450, 'bold 15px PingFang SC', NOIR_WHITE, NOIR_SHADOW, 2);
        } else if (this._armoryTab === 'branches') {
            for (let i = 0; i < ZR_WEAPON_ORDER.length; i++) {
                const wid = ZR_WEAPON_ORDER[i];
                const rawBr = p.weaponBranches?.[wid];
                const slot: ZrBranchSlot = rawBr === 'C' ? 'C' : rawBr === 'B' ? 'B' : 'A';
                const bSpec = ZR_WEAPON_BRANCHES[wid][slot];
                const col = i % 4;
                const row = Math.floor(i / 4);
                const x = 272 + col * 186;
                const y = 266 + row * 112;
                const btn = this._drawNoirButton(g, {
                    x,
                    y,
                    w: 176,
                    h: 98,
                    skew: 7,
                    fill: slot === 'C' ? NOIR_CRIMSON_DARK : slot === 'B' ? NOIR_AMBER_DARK : NOIR_INK_ALT,
                    border: bSpec.accentColor,
                    accentCol: bSpec.accentColor,
                    active: slot !== 'A',
                    spring: this._ui.getSpring(`br_${wid}`),
                });
                VfxDraw.drawText(g, slot, x + 150, y + 10, 'bold 13px PingFang SC', bSpec.accentColor, 'transparent', 0);
                VfxDraw.drawText(g, locName(loc, ZR_EN_MAP, bSpec.id, bSpec.name), btn.cx, y + 32, 'bold 13px PingFang SC', NOIR_WHITE, NOIR_SHADOW, 2);
                VfxDraw.drawText(g, locShort(loc, ZR_EN_MAP, bSpec.id, bSpec.shortTag), btn.cx, y + 64, 'bold 11px PingFang SC', bSpec.accentColor, 'transparent', 0);
            }
        } else if (this._armoryTab === 'skins') {
            const ownedList = Array.isArray(p.unlockedSkins) ? p.unlockedSkins : ['cobalt_ops'];
            for (let i = 0; i < ZR_SKINS.length; i++) {
                const sk = ZR_SKINS[i];
                const owned = ownedList.includes(sk.id);
                const equipped = (p.equippedSkin ?? 'cobalt_ops') === sk.id;
                const canBuy = !owned && p.soulCredits >= sk.cost;
                const x = 276 + i * 148;
                const btn = this._drawNoirButton(g, {
                    x,
                    y: 266,
                    w: 138,
                    h: 214,
                    skew: 7,
                    fill: equipped ? NOIR_CRIMSON_DARK : NOIR_INK_ALT,
                    border: equipped ? NOIR_CRIMSON : canBuy ? NOIR_AMBER : NOIR_DIM,
                    accentCol: sk.laserHex,
                    active: equipped,
                    spring: this._ui.getSpring(`skin_${sk.id}`),
                });
                g.drawPath(btn.cx - 42, 294, skewPlatePath(84, 52, 6), { fillStyle: sk.coatHex }, { strokeStyle: sk.laserHex, lineWidth: 2 });
                g.drawLine(btn.cx - 24, 320, btn.cx + 24, 320, sk.laserHex, 3);
                VfxDraw.drawText(g, locName(loc, ZR_EN_MAP, sk.id, sk.name), btn.cx, 362, 'bold 13.5px PingFang SC', NOIR_WHITE, NOIR_SHADOW, 2);
                this._drawNoirPlate(g, btn.cx - 44, 424, 88, 30, { skew: 5, fill: NOIR_INK, border: equipped ? '#4ADE80' : owned ? NOIR_WHITE : canBuy ? NOIR_AMBER : NOIR_DIM, borderW: 1.5, shadow: 2 });
                if (equipped) VfxDraw.drawText(g, 'ON', btn.cx, 431, 'bold 12px PingFang SC', '#4ADE80', 'transparent', 0);
                else if (owned) VfxDraw.drawText(g, tLoc(loc, '装备', 'USE'), btn.cx, 431, 'bold 12px PingFang SC', NOIR_WHITE, 'transparent', 0);
                else {
                    UiIcons.drawCoin(g, btn.cx - 20, 439, 6.5, canBuy ? NOIR_AMBER : '#64748B', NOIR_INK);
                    VfxDraw.drawText(g, `${sk.cost}`, btn.cx + 10, 431, 'bold 12.5px PingFang SC', canBuy ? NOIR_AMBER : '#94A3B8', 'transparent', 0);
                }
            }
        } else if (this._armoryTab === 'ranks') {
            const endRows = LeaderboardStore.getBoard(this.platform, 'zr_endless');
            const rightIsWeekly = this._rankRightBoard === 'weekly';
            const rightId: 'zr_weekly' | 'zr_boss_rush' = rightIsWeekly ? 'zr_weekly' : 'zr_boss_rush';
            const rightRows = LeaderboardStore.getBoard(this.platform, rightId);
            const boards: Array<{ title: string; boardId: 'zr_endless' | 'zr_boss_rush' | 'zr_weekly'; x: number; col: string; rows: typeof endRows }> = [
                { title: 'ENDLESS', boardId: 'zr_endless', x: 274, col: NOIR_CRIMSON, rows: endRows },
                { title: rightIsWeekly ? 'WEEKLY [⇄]' : 'BOSS RUSH [⇄]', boardId: rightId, x: 646, col: NOIR_AMBER, rows: rightRows },
            ];
            for (const bd of boards) {
                this._drawNoirPlate(g, bd.x, 260, 360, 210, { skew: 7, fill: NOIR_INK_ALT, border: bd.col, borderW: 1.8, shadow: 4 });
                VfxDraw.drawText(g, bd.title, bd.x + 180, 270, 'bold 13px PingFang SC', bd.col, 'transparent', 0);
                for (let ri = 0; ri < bd.rows.length; ri++) {
                    const row = bd.rows[ri];
                    const ry = 300 + ri * 31;
                    if (row.isPlayer) g.drawRect(bd.x + 12, ry - 2, 336, 24, NOIR_CRIMSON_DARK);
                    VfxDraw.drawText(g, `#${ri + 1}`, bd.x + 30, ry + 2, 'bold 11.5px PingFang SC', ri === 0 ? NOIR_AMBER : '#94A3B8', 'transparent', 0);
                    VfxDraw.drawText(g, row.name, bd.x + 120, ry + 2, 'bold 11.5px PingFang SC', row.isPlayer ? '#4ADE80' : NOIR_WHITE, 'transparent', 0);
                    VfxDraw.drawText(g, LeaderboardStore.formatScore(bd.boardId, row.score, loc), bd.x + 310, ry + 2, 'bold 12px PingFang SC', bd.col, 'transparent', 0);
                }
            }
        } else {
            const st = this._settings;
            const kb = KEYBIND_PRESETS[this._commercialPrefs.keybindPreset] ?? KEYBIND_PRESETS.standard;
            const cards: Array<{ key: string; title: string; value: string; col: string }> = [
                { key: 'lang', title: tLoc(loc, '语言', 'LANG'), value: loc === 'en' ? 'EN' : '中文', col: NOIR_AMBER },
                { key: 'keybind', title: tLoc(loc, '键位', 'KEYS'), value: kb.id.toUpperCase(), col: NOIR_CRIMSON },
                { key: 'shake', title: tLoc(loc, '震动', 'SHAKE'), value: st.shakeScale >= 0.9 ? '100%' : st.shakeScale >= 0.4 ? '50%' : 'OFF', col: NOIR_AMBER },
                { key: 'fov', title: 'FOV', value: `${Math.round(BASE_FOV + st.fovOffset * 0.5)}°`, col: NOIR_WHITE },
                { key: 'rumble', title: tLoc(loc, '手柄', 'PAD'), value: st.rumbleEnabled ? 'ON' : 'OFF', col: NOIR_CRIMSON },
                { key: 'gfx', title: tLoc(loc, '画质', 'GFX'), value: st.gfxQuality === 'high' ? 'HIGH' : 'MED', col: NOIR_AMBER },
                { key: 'fps', title: 'FPS', value: st.showFps ? 'ON' : 'OFF', col: '#4ADE80' },
                { key: 'audio', title: tLoc(loc, '音效', 'SFX'), value: this._sfx.muted ? 'OFF' : 'ON', col: NOIR_CRIMSON },
            ];
            for (let i = 0; i < cards.length; i++) {
                const c = cards[i];
                const col = i % 4;
                const row = Math.floor(i / 4);
                const x = 274 + col * 186;
                const y = 266 + row * 112;
                const btn = this._drawNoirButton(g, {
                    x,
                    y,
                    w: 174,
                    h: 98,
                    skew: 7,
                    fill: NOIR_INK_ALT,
                    border: c.col,
                    accentCol: c.col,
                    active: this._ui.hoverId === `set_${c.key}`,
                    spring: this._ui.getSpring(`set_${c.key}`),
                });
                VfxDraw.drawText(g, c.title, btn.cx, y + 18, 'bold 12px PingFang SC', '#94A3B8', 'transparent', 0);
                VfxDraw.drawText(g, c.value, btn.cx, y + 48, 'bold 20px PingFang SC', c.col, NOIR_SHADOW, 2);
            }
        }
        g.restore();
    }

    // ==================== Boon Draft / Clear / Pause / Result / Season Pass / Encounter Modals ====================

    private _drawBoonDraftModal(g: Laya.Graphics): void {
        const draft = this._model.pendingDraft;
        if (!draft) return;
        const s = easeOutBack(this._modalAnim);
        VfxDraw.withAlpha(g, 0.78 * Math.min(1, this._modalAnim * 2), () => g.drawRect(0, 0, W, H, '#040309'));
        g.save();
        g.translate(W * 0.5 * (1 - s), H * 0.5 * (1 - s));
        g.scale(s, s);

        const locB = this._commercialPrefs.locale;
        this._drawNoirPlate(g, W * 0.5 - 156, 102, 312, 46, {
            skew: 9,
            fill: NOIR_INK,
            border: NOIR_CHROME,
            borderW: 2.0,
            accentCol: NOIR_AMBER,
            shadow: 5,
        });
        this._drawSoulBadge(g, W * 0.5 - 102, 125, 11.5, '#38BDF8', '#E0F2FE', NOIR_INK);
        VfxDraw.drawCrispText(g, tLoc(locB, '灵魂共鸣 · 三选一', 'SOUL BOON · PICK 1'), W * 0.5 + 14, 113, 'bold 21px PingFang SC', NOIR_WHITE, 'center', 0.9);

        const ARCH_LABEL: Record<ZrBoonArchetype, { zh: string; en: string }> = {
            precision: { zh: '精准', en: 'PRECISION' },
            soul: { zh: '灵魂', en: 'SOUL' },
            barrage: { zh: '弹幕', en: 'BARRAGE' },
            outlaw: { zh: '狂徒', en: 'OUTLAW' },
        };

        for (let i = 0; i < draft.length; i++) {
            const b = draft[i];
            const cur = this._model.getBoonStacks(b.id);
            const evoMatch = !this._model.activeEvolution
                ? ZR_EVOLUTIONS.find((e) => e.weapon === this._model.weaponId && e.boon === b.id)
                : undefined;
            const willAwaken = Boolean(evoMatch && cur + 1 >= evoMatch.minStacks);
            const rarity: UiRarityTier = evoMatch ? 'legendary' : b.maxStacks === 1 || cur >= 1 ? 'epic' : 'rare';
            const accent = evoMatch ? NOIR_AMBER : b.color;
            const sp = this._ui.getSpring(`boon_${i}`);
            const isHovered = this._ui.hoverId === `boon_${i}`;
            const liftY = -sp.hoverT * 6 + sp.pressT * 3;
            const cardW = 244;
            const cardH = 314;
            const bx = W * 0.5 - 396 + i * 274;
            const by = 184 + liftY;
            const cx = bx + cardW * 0.5;

            // 1. Commercial 5-tier Rarity Frame (Legendary Gold + Holographic Glint for Evo-awakening boons!)
            UiKit.drawRarityFrame(g, bx, by, cardW, cardH, rarity, this._time + i * 0.55, {
                cut: 12,
                selected: isHovered || willAwaken,
            });

            // 2. Top Archetype / Evo Ribbon
            const ribbonH = 26;
            const ribbonFill = evoMatch ? (willAwaken ? '#F59E0B' : '#451A03') : '#141024';
            g.drawPath(bx + 10, by + 8, chamferPath(cardW - 20, ribbonH, 6, 6, 6, 6), { fillStyle: ribbonFill }, { strokeStyle: accent, lineWidth: 1.2 });
            if (evoMatch) {
                const nextEvoStacks = Math.min(evoMatch.minStacks, cur + 1);
                const evoRibbon = willAwaken
                    ? tLoc(locB, `✦ 超武觉醒 · ${evoMatch.shortTag}`, `✦ EVO READY · ${locName(locB, ZR_EN_MAP, evoMatch.id, evoMatch.shortTag)}`)
                    : tLoc(locB, `✦ 超武路径 ${cur}→${nextEvoStacks}/${evoMatch.minStacks}`, `✦ EVO PATH ${cur}→${nextEvoStacks}/${evoMatch.minStacks}`);
                VfxDraw.drawCrispText(g, evoRibbon, cx, by + 14, 'bold 11px PingFang SC', willAwaken ? '#09070F' : '#FEF08A', 'center', willAwaken ? 0 : 0.85);
            } else {
                const archLbl = locB === 'en' ? ARCH_LABEL[b.archetype].en : `${ARCH_LABEL[b.archetype].zh} · ${ARCH_LABEL[b.archetype].en}`;
                VfxDraw.drawCrispText(g, archLbl, bx + 22, by + 14, 'bold 10.5px PingFang SC', accent, 'left', 0.8);
                VfxDraw.drawCrispText(g, `${cur}/${b.maxStacks}`, bx + cardW - 20, by + 14, 'bold 10.5px PingFang SC', '#CBD5E1', 'right', 0.8);
            }

            // 3. Recessed Enamel Icon Well + Boon Title + Stack Pip Gauge
            const wellY = by + 72;
            g.drawPath(cx - 28, wellY - 26, chamferPath(56, 52, 12, 12, 12, 12), { fillStyle: '#090710' }, { strokeStyle: accent, lineWidth: 1.6 });
            VfxDraw.withAlpha(g, 0.22, () => g.drawCircle(cx, wellY, 20, accent));
            this._drawArchetypeIcon(g, b.archetype, cx, wellY, 16.5, accent);
            VfxDraw.drawCrispText(
                g,
                locName(locB, ZR_EN_MAP, b.id, b.name),
                cx,
                by + 106,
                'bold 17px PingFang SC',
                evoMatch ? '#FEF08A' : NOIR_WHITE,
                'center',
                0.9
            );
            UiKit.drawSegmentedBar(g, cx - 44, by + 131, 88, 6, (cur + 1) / b.maxStacks, (cur + 1) / b.maxStacks, b.maxStacks, 3, accent, NOIR_WHITE, '#191326');

            // 4. Stat Strip + Dark Recessed Description Trough with VfxDraw.drawCrispText
            g.drawPath(bx + 14, by + 146, chamferPath(cardW - 28, 28, 6, 6, 6, 6), { fillStyle: '#0B0914' }, { strokeStyle: accent, lineWidth: 1.2 });
            VfxDraw.drawCrispText(g, locShort(locB, ZR_EN_MAP, b.id, b.shortStat), cx, by + 153, 'bold 13px PingFang SC', accent, 'center', 0.85);

            const troughY = by + 182;
            const troughH = evoMatch ? 72 : 66;
            g.drawPath(bx + 14, troughY, chamferPath(cardW - 28, troughH, 7, 7, 7, 7), { fillStyle: '#08060F' }, { strokeStyle: NOIR_CHROME, lineWidth: 1.1 });
            const descText = locB === 'en' ? (ZR_BOON_DESC_EN[b.id] ?? b.desc) : b.desc;
            const descLines = ZombieRescueGameEntry._wrapTextLines(descText, 27, 2);
            for (let di = 0; di < descLines.length; di++) {
                VfxDraw.drawCrispText(g, descLines[di], cx, troughY + 10 + di * 17, 'bold 11px PingFang SC', '#E2E8F0', 'center', 0.72);
            }
            if (evoMatch) {
                const evoSub = tLoc(
                    locB,
                    `✦ 联动超武: ${evoMatch.name}`,
                    `✦ UNLOCKS: ${locName(locB, ZR_EN_MAP, evoMatch.id, evoMatch.shortTag)}`
                );
                VfxDraw.drawCrispText(g, evoSub, cx, troughY + 48, 'bold 10.5px PingFang SC', '#FACC15', 'center', 0.85);
            }

            // 5. Clear Bottom CTA Pill
            const ctaY = by + cardH - 44;
            const ctaFill = isHovered || willAwaken ? accent : '#161126';
            const ctaFg = isHovered || willAwaken ? '#09070F' : NOIR_WHITE;
            g.drawPath(bx + 18, ctaY, chamferPath(cardW - 36, 30, 8, 8, 8, 8), { fillStyle: ctaFill }, { strokeStyle: accent, lineWidth: 1.5 });
            const ctaLabel = willAwaken
                ? tLoc(locB, `[${i + 1}] 觉醒超武!`, `[${i + 1}] AWAKEN EVO!`)
                : tLoc(locB, `[${i + 1}] 选择词条`, `[${i + 1}] SELECT`);
            VfxDraw.drawCrispText(g, ctaLabel, cx, ctaY + 8, 'bold 12.5px PingFang SC', ctaFg, 'center', isHovered || willAwaken ? 0 : 0.85);
        }
        g.restore();
    }

    private _drawDistrictClearModal(g: Laya.Graphics): void {
        const m = this._model;
        const pay = m.lastPayout ?? m.computeInsurancePayout(true);
        const isTrueEnd = m.trueEndingMode;
        const isBossRush = m.bossRushMode;
        const isBossRushWin = isBossRush && m.bossRushRound >= 2;
        const isWeekly = m.weeklyCupMode && Boolean(m.weeklyCup);
        const isCustom = m.customMode;
        const isEndlessNext = !isTrueEnd && !isBossRush && (m.endlessMode || m.districtIndex + 1 >= ZR_DISTRICTS.length);
        const nextEndlessNum = m.endlessMode ? m.endlessDistrict + 1 : 6;
        const s = easeOutBack(this._modalAnim);
        const rank = isTrueEnd || isBossRushWin || (pay.vipSaved && m.collateralPercent < 15) ? 'S+' : m.collateralPercent < 12 ? 'S' : m.collateralPercent < 30 ? 'A' : 'B';
        const rankCol = rank.startsWith('S') ? NOIR_AMBER : rank === 'A' ? '#4ADE80' : NOIR_WHITE;

        VfxDraw.withAlpha(g, 0.74, () => g.drawRect(0, 0, W, H, '#040309'));
        g.save();
        g.translate(W * 0.5 * (1 - s), H * 0.5 * (1 - s));
        g.scale(s, s);
        this._drawNoirPlate(g, W * 0.5 - 264, 150, 528, 406, {
            skew: 10,
            fill: NOIR_INK,
            fillAlpha: 0.96,
            border: NOIR_CRIMSON,
            borderW: 2.6,
            accentCol: NOIR_AMBER,
            shadow: 6,
        });

        const locDc = this._commercialPrefs.locale;
        const headerTitle = isTrueEnd
            ? 'D6 PURGED'
            : isBossRushWin
              ? `RUSH ${m.bossRushElapsedSec.toFixed(1)}s`
              : isBossRush
                ? `BOSS R${m.bossRushRound + 1}/3`
                : isWeekly
                  ? formatWeeklyMedalLabel(m.weeklyMedal, locDc).label
                  : isCustom || m.endlessMode
                    ? `∞D${m.endlessDistrict}`
                    : `D${m.districtIndex + 1} CLEAR`;
        VfxDraw.drawText(g, headerTitle, W * 0.5 - 52, 192, 'bold 30px PingFang SC', NOIR_WHITE, NOIR_SHADOW, 4);

        // Hard-edged Slanted Rank Stamp
        this._drawNoirPlate(g, W * 0.5 + 126, 184, 86, 72, { skew: 8, fill: NOIR_CRIMSON_DARK, border: rankCol, borderW: 2.5, shadow: 4 });
        VfxDraw.drawText(g, rank, W * 0.5 + 169, 200, 'bold 34px PingFang SC', rankCol, NOIR_SHADOW, 3);

        // 3 Icon + Number Stat Tiles
        const tileW = 142;
        const tileGap = 18;
        const tileX0 = W * 0.5 - (tileW * 3 + tileGap * 2) * 0.5;
        const collPct = Math.round(m.collateralPercent);
        const collCol = collPct >= 30 ? NOIR_CRIMSON : '#4ADE80';
        const tiles: Array<{ val: string; col: string; kind: 'coin' | 'bolt' | 'warn' }> = [
            { val: `+${pay.totalCredits}`, col: NOIR_AMBER, kind: 'coin' },
            { val: `${m.maxCombo}×`, col: NOIR_CRIMSON, kind: 'bolt' },
            { val: `${collPct}%`, col: collCol, kind: 'warn' },
        ];
        for (let i = 0; i < tiles.length; i++) {
            const t = tiles[i];
            const tx = tileX0 + i * (tileW + tileGap);
            const tcx = tx + tileW * 0.5;
            this._drawNoirPlate(g, tx, 294, tileW, 114, { skew: 7, fill: NOIR_INK_ALT, border: t.col, borderW: 1.8, shadow: 4 });
            if (t.kind === 'coin') UiIcons.drawCoin(g, tcx, 332, 15);
            else if (t.kind === 'bolt') UiIcons.drawBolt(g, tcx, 332, 15, t.col);
            else UiIcons.drawWarningTri(g, tcx, 332, 15, t.col);
            VfxDraw.drawText(g, t.val, tcx, 366, 'bold 24px PingFang SC', t.col, NOIR_SHADOW, 2.5);
        }
        if ((pay.lootBonus ?? 0) > 0 || m.headshotKills > 0) {
            const lootLine =
                (pay.lootBonus ?? 0) > 0
                    ? tLoc(locDc, `✦ 撤离战利品 ×1.45: +${pay.lootBonus}c   ·   精准爆头击杀: ${m.headshotKills}`, `✦ EXTRACT LOOT ×1.45: +${pay.lootBonus}c   ·   HEADSHOTS: ${m.headshotKills}`)
                    : tLoc(locDc, `✦ 精准爆头击杀: ${m.headshotKills}`, `✦ PRECISION HEADSHOTS: ${m.headshotKills}`);
            this._drawNoirPlate(g, W * 0.5 - 210, 422, 420, 28, {
                skew: 6,
                fill: NOIR_INK_ALT,
                border: NOIR_AMBER,
                borderW: 1.4,
                shadow: 2,
            });
            VfxDraw.drawCrispText(g, lootLine, W * 0.5, 429, 'bold 12px PingFang SC', '#FEF08A', 'center', 0.85);
        }

        const nextBtn = this._drawNoirButton(g, {
            x: W * 0.5 - 202,
            y: 466,
            w: 188,
            h: 58,
            skew: 8,
            fill: NOIR_CRIMSON,
            border: NOIR_WHITE,
            accentCol: NOIR_AMBER,
            active: true,
            spring: this._ui.getSpring('dc_next'),
        });
        const nextLabel = isTrueEnd
            ? 'D6'
            : isBossRushWin
              ? tLoc(locDc, '再战', 'AGAIN')
              : isBossRush
                ? `R${m.bossRushRound + 2}/3`
                : isEndlessNext
                  ? `∞D${nextEndlessNum}`
                  : `D${m.districtIndex + 2}`;
        UiIcons.drawPlay(g, nextBtn.cx - 38, nextBtn.cy, 12, NOIR_WHITE, NOIR_INK);
        VfxDraw.drawText(g, nextLabel, nextBtn.cx + 18, nextBtn.cy - 11, 'bold 20px PingFang SC', NOIR_WHITE, NOIR_SHADOW, 2.5);

        const homeBtn = this._drawNoirButton(g, {
            x: W * 0.5 + 14,
            y: 466,
            w: 188,
            h: 58,
            skew: 8,
            fill: NOIR_INK_ALT,
            border: NOIR_AMBER,
            accentCol: NOIR_AMBER,
            spring: this._ui.getSpring('dc_home'),
        });
        UiIcons.drawHome(g, homeBtn.cx - 36, homeBtn.cy, 12, NOIR_AMBER);
        VfxDraw.drawText(g, tLoc(locDc, '安全屋', 'BASE'), homeBtn.cx + 18, homeBtn.cy - 11, 'bold 19px PingFang SC', NOIR_AMBER, NOIR_SHADOW, 2);
        g.restore();
    }

    private _drawPauseModal(g: Laya.Graphics): void {
        const s = easeOutBack(this._modalAnim);
        VfxDraw.withAlpha(g, 0.72, () => g.drawRect(0, 0, W, H, '#040309'));
        g.save();
        g.translate(W * 0.5 * (1 - s), H * 0.5 * (1 - s));
        g.scale(s, s);
        this._drawNoirPlate(g, W * 0.5 - 170, H * 0.5 - 88, 340, 176, {
            skew: 9,
            fill: NOIR_INK,
            fillAlpha: 0.96,
            border: NOIR_CRIMSON,
            borderW: 2.4,
            accentCol: NOIR_AMBER,
            shadow: 6,
        });
        UiIcons.drawPause(g, W * 0.5, H * 0.5 - 50, 14, NOIR_AMBER);

        const rBtn = this._drawNoirSquareBtn(g, W * 0.5 - 88, H * 0.5 + 16, 62, { fill: NOIR_CRIMSON, border: NOIR_WHITE, spring: this._ui.getSpring('p_resume') });
        UiIcons.drawPlay(g, rBtn.cx + 2, rBtn.cy, 16 * rBtn.scale, NOIR_WHITE, NOIR_INK);

        const reBtn = this._drawNoirSquareBtn(g, W * 0.5, H * 0.5 + 16, 62, { fill: NOIR_AMBER_DARK, border: NOIR_AMBER, spring: this._ui.getSpring('p_restart') });
        UiIcons.drawReset(g, reBtn.cx, reBtn.cy, 16 * reBtn.scale, NOIR_AMBER);

        const homeBtn = this._drawNoirSquareBtn(g, W * 0.5 + 88, H * 0.5 + 16, 62, { fill: NOIR_INK_ALT, border: NOIR_DIM, spring: this._ui.getSpring('p_home') });
        UiIcons.drawHome(g, homeBtn.cx, homeBtn.cy, 16 * homeBtn.scale, NOIR_WHITE);
        g.restore();
    }

    private _drawResultModal(g: Laya.Graphics): void {
        const m = this._model;
        const pay = m.lastPayout ?? m.computeInsurancePayout(false);
        const s = easeOutBack(this._modalAnim);
        VfxDraw.withAlpha(g, 0.74, () => g.drawRect(0, 0, W, H, '#040309'));
        g.save();
        g.translate(W * 0.5 * (1 - s), H * 0.5 * (1 - s));
        g.scale(s, s);
        this._drawNoirPlate(g, W * 0.5 - 264, 150, 528, 406, {
            skew: 10,
            fill: NOIR_INK,
            fillAlpha: 0.96,
            border: NOIR_CRIMSON,
            borderW: 2.6,
            accentCol: NOIR_CRIMSON,
            shadow: 6,
        });
        const locFail = this._commercialPrefs.locale;
        const title = m.weeklyCupMode && m.weeklyCup
            ? formatWeeklyMedalLabel(m.weeklyMedal, locFail).label
            : m.failReason === 'collateral'
              ? tLoc(locFail, '误伤超标', 'COLLATERAL')
              : m.failReason === 'time'
                ? tLoc(locFail, '超时', 'TIME UP')
                : tLoc(locFail, '失守', 'DOWN');
        VfxDraw.drawText(g, title, W * 0.5, 196, 'bold 32px PingFang SC', NOIR_CRIMSON, NOIR_SHADOW, 4);

        const tileW = 142;
        const tileGap = 18;
        const tileX0 = W * 0.5 - (tileW * 3 + tileGap * 2) * 0.5;
        const modeStatVal = m.trueEndingMode
            ? 'D6'
            : m.bossRushMode
              ? `R${m.bossRushRound + 1}/3`
              : m.weeklyCupMode
                ? `${m.weeklyScore}`
                : m.customMode || m.endlessMode
                  ? `∞D${m.endlessDistrict}`
                  : `D${m.districtIndex + 1}/5`;
        const tiles: Array<{ val: string; col: string; kind: 'flag' | 'target' | 'coin' }> = [
            { val: modeStatVal, col: NOIR_WHITE, kind: 'flag' },
            { val: `${m.kills}`, col: NOIR_CRIMSON, kind: 'target' },
            { val: `+${pay.totalCredits}`, col: NOIR_AMBER, kind: 'coin' },
        ];
        for (let i = 0; i < tiles.length; i++) {
            const t = tiles[i];
            const tx = tileX0 + i * (tileW + tileGap);
            const tcx = tx + tileW * 0.5;
            this._drawNoirPlate(g, tx, 294, tileW, 114, { skew: 7, fill: NOIR_INK_ALT, border: t.col, borderW: 1.8, shadow: 4 });
            if (t.kind === 'flag') UiIcons.drawFlag(g, tcx, 332, 15, t.col);
            else if (t.kind === 'target') UiIcons.drawTarget(g, tcx, 332, 15, t.col);
            else UiIcons.drawCoin(g, tcx, 332, 15);
            VfxDraw.drawText(g, t.val, tcx, 366, 'bold 24px PingFang SC', t.col, NOIR_SHADOW, 2.5);
        }
        if ((pay.safePocketKept ?? 0) > 0) {
            const safeLine = tLoc(
                locFail,
                `🔒 安全箱成功带回: ${m.safePocketLabel || '机密战利品'} (+${pay.safePocketKept}c)`,
                `🔒 SAFE POCKET SECURED: +${pay.safePocketKept}c`
            );
            this._drawNoirPlate(g, W * 0.5 - 210, 422, 420, 28, {
                skew: 6,
                fill: '#1E102E',
                border: '#E879F9',
                borderW: 1.5,
                shadow: 2,
            });
            VfxDraw.drawCrispText(g, safeLine, W * 0.5, 429, 'bold 12px PingFang SC', '#F5D0FE', 'center', 0.85);
        }

        const retryBtn = this._drawNoirButton(g, {
            x: W * 0.5 - 202,
            y: 466,
            w: 188,
            h: 58,
            skew: 8,
            fill: NOIR_CRIMSON,
            border: NOIR_WHITE,
            accentCol: NOIR_AMBER,
            active: true,
            spring: this._ui.getSpring('res_retry'),
        });
        UiIcons.drawReset(g, retryBtn.cx - 34, retryBtn.cy, 12, NOIR_WHITE);
        VfxDraw.drawText(g, tLoc(locFail, '再战', 'RETRY'), retryBtn.cx + 16, retryBtn.cy - 11, 'bold 20px PingFang SC', NOIR_WHITE, NOIR_SHADOW, 2.5);

        const homeBtn = this._drawNoirButton(g, {
            x: W * 0.5 + 14,
            y: 466,
            w: 188,
            h: 58,
            skew: 8,
            fill: NOIR_INK_ALT,
            border: NOIR_AMBER,
            accentCol: NOIR_AMBER,
            spring: this._ui.getSpring('res_home'),
        });
        UiIcons.drawHome(g, homeBtn.cx - 36, homeBtn.cy, 12, NOIR_AMBER);
        VfxDraw.drawText(g, tLoc(locFail, '安全屋', 'BASE'), homeBtn.cx + 18, homeBtn.cy - 11, 'bold 19px PingFang SC', NOIR_AMBER, NOIR_SHADOW, 2);
        g.restore();
    }

    private _drawSeasonPassTab(g: Laya.Graphics): void {
        const sp = this._getSeasonState();
        const loc = this._commercialPrefs.locale;
        const tInfo = getSeasonTier(sp.xp);
        const titleSpec = getSeasonTitleSpec(sp.equippedTitleId);
        const titleLabel = getSeasonTitleLabel(loc, sp.equippedTitleId);

        this._drawNoirPlate(g, 268, 246, 198, 36, { skew: 6, fill: NOIR_INK_ALT, border: NOIR_AMBER, borderW: 1.6, shadow: 3 });
        VfxDraw.drawText(g, `S1 · LV.${tInfo.tier}`, 366, 250, 'bold 11px PingFang SC', NOIR_AMBER, 'transparent', 0);
        g.drawRect(280, 268, 128, 7, NOIR_INK, NOIR_DIM, 1);
        g.drawRect(281, 269, Math.round(126 * tInfo.progress01), 5, NOIR_CRIMSON);
        VfxDraw.drawText(g, `${tInfo.intoTierXp}/100`, 436, 265, 'bold 9.5px PingFang SC', NOIR_WHITE, 'transparent', 0);

        this._drawNoirButton(g, { x: 472, y: 249, w: 146, h: 30, skew: 5, fill: NOIR_INK_ALT, border: titleSpec.color, spring: this._ui.getSpring('pass_title_cycle') });
        VfxDraw.drawText(g, titleLabel, 545, 258, 'bold 10.5px PingFang SC', titleSpec.color, 'transparent', 0);

        const srcText = sp.ghostSource === 'friend' ? 'FRIEND' : sp.ghostSource === 'pb' ? 'PB' : 'PAR';
        this._drawNoirButton(g, { x: 632, y: 249, w: 96, h: 30, skew: 5, fill: sp.ghostEnabled ? NOIR_CRIMSON_DARK : NOIR_INK_ALT, border: sp.ghostEnabled ? NOIR_CRIMSON : NOIR_DIM, active: sp.ghostEnabled, spring: this._ui.getSpring('pass_ghost_toggle') });
        VfxDraw.drawText(g, sp.ghostEnabled ? 'GHOST ON' : 'GHOST OFF', 680, 258, 'bold 10px PingFang SC', sp.ghostEnabled ? NOIR_WHITE : '#94A3B8', 'transparent', 0);

        this._drawNoirButton(g, { x: 734, y: 249, w: 98, h: 30, skew: 5, fill: NOIR_INK_ALT, border: NOIR_AMBER, spring: this._ui.getSpring('pass_ghost_src') });
        VfxDraw.drawText(g, srcText, 783, 258, 'bold 10px PingFang SC', NOIR_AMBER, 'transparent', 0);

        this._drawNoirButton(g, { x: 838, y: 249, w: 84, h: 30, skew: 5, fill: NOIR_INK_ALT, border: '#4ADE80', spring: this._ui.getSpring('pass_ghost_copy') });
        VfxDraw.drawText(g, 'COPY', 880, 258, 'bold 10px PingFang SC', '#4ADE80', 'transparent', 0);

        this._drawNoirButton(g, { x: 928, y: 249, w: 84, h: 30, skew: 5, fill: NOIR_INK_ALT, border: NOIR_CRIMSON, spring: this._ui.getSpring('pass_ghost_import') });
        VfxDraw.drawText(g, 'IMPORT', 970, 258, 'bold 10px PingFang SC', NOIR_WHITE, 'transparent', 0);

        this._drawNoirButton(g, { x: 268, y: 326, w: 28, h: 48, skew: 4, fill: NOIR_INK_ALT, border: this._seasonPassPage > 0 ? NOIR_AMBER : NOIR_DIM, spring: this._ui.getSpring('pass_page_prev') });
        VfxDraw.drawText(g, '◀', 282, 342, 'bold 13px PingFang SC', this._seasonPassPage > 0 ? NOIR_AMBER : '#475569', 'transparent', 0);

        this._drawNoirButton(g, { x: 984, y: 326, w: 28, h: 48, skew: 4, fill: NOIR_INK_ALT, border: this._seasonPassPage < 2 ? NOIR_AMBER : NOIR_DIM, spring: this._ui.getSpring('pass_page_next') });
        VfxDraw.drawText(g, '▶', 998, 342, 'bold 13px PingFang SC', this._seasonPassPage < 2 ? NOIR_AMBER : '#475569', 'transparent', 0);

        const startIdx = this._seasonPassPage * 5;
        for (let i = 0; i < 5; i++) {
            const spec = SEASON_PASS_TIERS[startIdx + i];
            if (!spec) continue;
            const x = 304 + i * 136;
            const unlocked = sp.xp >= spec.xpRequired;
            const claimed = sp.claimedTiers.includes(spec.tier);
            const claimable = unlocked && !claimed;
            const btn = this._drawNoirButton(g, {
                x,
                y: 294,
                w: 128,
                h: 108,
                skew: 6,
                fill: claimed ? '#092318' : claimable ? NOIR_AMBER_DARK : NOIR_INK_ALT,
                border: claimable ? NOIR_AMBER : claimed ? '#4ADE80' : NOIR_DIM,
                accentCol: spec.color,
                active: claimable,
                spring: this._ui.getSpring(`pass_tier_${spec.tier}`),
            });
            VfxDraw.drawText(g, `T${spec.tier}`, btn.cx, 302, 'bold 11.5px PingFang SC', spec.color, 'transparent', 0);
            if (spec.titleId) UiIcons.drawCrown(g, btn.cx, 336, 11, spec.color, NOIR_INK);
            else UiIcons.drawCoin(g, btn.cx, 336, 11, claimable ? NOIR_AMBER : spec.color, NOIR_INK);
            const stText = claimed ? '✓' : claimable ? 'CLAIM' : `${spec.xpRequired}`;
            VfxDraw.drawText(g, stText, btn.cx, 372, 'bold 12px PingFang SC', claimed ? '#4ADE80' : claimable ? NOIR_AMBER : '#94A3B8', 'transparent', 0);
        }

        const bounties = getDailyBounties('zr');
        for (let i = 0; i < bounties.length; i++) {
            const b = bounties[i];
            const bx = 268 + i * 250;
            const prog = sp.bountyProgress[b.id] ?? 0;
            const done = prog >= b.target;
            const claimed = sp.claimedBounties.includes(b.id);
            const ready = done && !claimed;
            this._drawNoirButton(g, {
                x: bx,
                y: 416,
                w: 242,
                h: 74,
                skew: 6,
                fill: claimed ? '#092318' : ready ? NOIR_AMBER_DARK : NOIR_INK_ALT,
                border: ready ? NOIR_AMBER : claimed ? '#4ADE80' : NOIR_DIM,
                accentCol: b.color,
                active: ready,
                spring: this._ui.getSpring(`pass_bounty_${b.id}`),
            });
            VfxDraw.drawText(g, tLoc(loc, b.titleZh, b.titleEn), bx + 122, 424, 'bold 10.5px PingFang SC', NOIR_WHITE, 'transparent', 0);
            g.drawRect(bx + 14, 448, 134, 7, NOIR_INK, NOIR_DIM, 1);
            g.drawRect(bx + 15, 449, Math.round(132 * Math.min(1, prog / b.target)), 5, done ? '#4ADE80' : NOIR_CRIMSON);
            VfxDraw.drawText(g, `${prog}/${b.target}`, bx + 81, 460, 'bold 10px PingFang SC', '#CBD5E1', 'transparent', 0);
            VfxDraw.drawText(g, claimed ? '✓' : ready ? 'CLAIM' : `+${b.creditsReward}`, bx + 194, 452, 'bold 11.5px PingFang SC', claimed ? '#4ADE80' : NOIR_AMBER, 'transparent', 0);
        }
        if (this._passToast) {
            VfxDraw.drawText(g, this._passToast, W * 0.5, 496, 'bold 10.5px PingFang SC', NOIR_AMBER, 'transparent', 0);
        }
    }

    private _drawEncounterModal(g: Laya.Graphics): void {
        const ev = this._activeEvent;
        if (!ev) return;
        const loc = this._commercialPrefs.locale;
        VfxDraw.withAlpha(g, 0.76, () => g.drawRect(0, 0, W, H, '#040309'));
        this._drawNoirPlate(g, W * 0.5 - 200, 100, 400, 48, { skew: 9, fill: NOIR_INK, border: NOIR_CRIMSON, borderW: 2.2, accentCol: NOIR_AMBER, shadow: 5 });
        VfxDraw.drawText(g, tLoc(loc, ev.titleZh, ev.titleEn), W * 0.5, 114, 'bold 20px PingFang SC', NOIR_AMBER, NOIR_SHADOW, 3);

        for (let i = 0; i < ev.choices.length; i++) {
            const ch = ev.choices[i];
            const x = W * 0.5 - 390 + i * 272;
            const btn = this._drawNoirButton(g, {
                x,
                y: 204,
                w: 236,
                h: 286,
                skew: 9,
                fill: NOIR_INK_ALT,
                border: ch.color,
                accentCol: ch.color,
                active: this._ui.hoverId === `ev_${i}`,
                spring: this._ui.getSpring(`ev_${i}`),
            });
            if (i === 0) UiIcons.drawBolt(g, btn.cx, 268, 20, ch.color);
            else if (i === 1) UiIcons.drawShield(g, btn.cx, 268, 20, ch.color, NOIR_INK);
            else UiIcons.drawCrown(g, btn.cx, 268, 20, ch.color, NOIR_INK);

            VfxDraw.drawText(g, tLoc(loc, ch.titleZh, ch.titleEn), btn.cx, 326, 'bold 17px PingFang SC', NOIR_WHITE, NOIR_SHADOW, 2.5);
            this._drawNoirPlate(g, x + 24, 386, 188, 38, { skew: 6, fill: NOIR_INK, border: ch.color, borderW: 1.6, shadow: 3 });
            VfxDraw.drawText(g, tLoc(loc, ch.tagZh, ch.tagEn), btn.cx, 397, 'bold 12px PingFang SC', ch.color, 'transparent', 0);
            this._drawNoirKeycap(g, btn.cx, 458, `${i + 1}`, ch.color);
        }
    }
}
