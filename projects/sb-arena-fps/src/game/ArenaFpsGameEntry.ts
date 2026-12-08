import { BaseGameEntry } from '../framework/core/BaseGameEntry';
import { IPlatformAdapter } from '../framework/interfaces/IPlatformAdapter';
import { DynamicBgmEngine } from '../framework/mvp/DynamicBgmEngine';
import { GamepadPoller } from '../framework/mvp/GamepadHelper';
import { ProfileStore } from '../framework/mvp/ProfileStore';
import { GlbInstance, Scene3DHelper } from '../framework/mvp/Scene3DHelper';
import {
    buildBenchmarkGhost,
    createDefaultGameSettings,
    GameSettingsData,
    GhostPlayer,
    GhostRecorder,
    SettingsStore,
} from '../framework/mvp/Stage3Systems';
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
    MultiKillTracker,
    WeeklyMedalRank,
} from '../framework/mvp/Stage9Endgame';
import {
    AFPS_CODEX,
    AFPS_RELICS,
    AfpsRelicId,
    createDefaultCustomRun,
    CUSTOM_DMG_MULTS,
    CUSTOM_HP_MULTS,
    CUSTOM_SPD_MULTS,
    CustomRunConfig,
    decodeCustomCode,
    encodeCustomCode,
    getCodexMastery,
    randomizeCustomSeed,
} from '../framework/mvp/Stage10Content';
import {
    AFPS_EN_MAP,
    AFPS_MIRAGE_COUNTER_WINDOW_SEC,
    AFPS_SPEEDLINE_THRESHOLD,
    AFPS_TUTORIAL_STEPS,
    locDesc,
    locName,
    locShort,
    ONBOARDING_REWARD_CREDITS,
    OnboardingTracker,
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
    AFPS_INTEL_TAPES,
    EncounterEventSpec,
    getBriefingForStage,
    getNextUncollectedIntel,
    isTrueEndingUnlocked,
    pickEncounterEvent,
    RadioBriefingSpec,
    TRUE_ENDING_REWARD_CREDITS,
} from '../framework/mvp/Stage13Campaign';
import { StageViewport } from '../framework/mvp/StageViewport';
import {
    chamferPath,
    easeOutBack,
    roundRectPath,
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
    AFPS_ACHIEVEMENTS,
    AFPS_GAUNTLET_FINISH_Z,
    AFPS_MODS,
    AFPS_OPERATORS,
    AFPS_PROFILE_KEY,
    AFPS_PROFILE_VERSION,
    AFPS_ROGUELITE_STAGES,
    AFPS_SKINS,
    AFPS_STYLE_RANKS,
    AFPS_SYNERGIES,
    AFPS_UPGRADES,
    AfpsAchievementId,
    AfpsAchievementSpec,
    AfpsBossVariant,
    AfpsModArchetype,
    AfpsModId,
    AfpsOperatorId,
    AfpsProfileData,
    AfpsSkinId,
    AfpsStyleRankId,
    AfpsUpgradeId,
    ArenaGameMode,
    createDefaultAfpsProfile,
    getAfpsUpgradeCost,
    grantAfpsAchievement,
    resolveStyleRank,
} from './ArenaFpsConfig';
import {
    AFPS_EYE_HEIGHT,
    AFPS_FIXED_DT,
    AFPS_MAX_FRAME_DT,
    AfpsBgmState,
    ArenaBot,
    ArenaFpsAudio,
    ArenaFpsModel,
    FPS_WEAPON_BRANCHES,
    FPS_WEAPON_ORDER,
    FPS_WEAPONS,
    FpsBranchSlot,
    FpsWeaponId,
} from './ArenaFpsModel';

const W = StageViewport.WIDTH;
const H = StageViewport.HEIGHT;

const BASE_FOV = 74;
const ADS_FOV = 58;
const GRAPPLE_FOV = 86;

// Restrained commercial camera micro-shake caps (deliver punch via 3D VFX & viewmodel kick, NEVER dizzying shake!)
const SHAKE_MAX = 2.2;
const SHAKE_WORLD_AMP = 0.011;

const MAX_BURST_ORBS = 84;
const MAX_SPARK_3D = 84;
const MAX_SHELL_3D = 20;
const MAX_IMPACT_STARS = 18;
const MAX_SHOCK_RINGS = 16;
const MAX_SIPHON_ORBS = 14;
const MAX_GRENADE_NODES = 6;
const MAX_ROCKET_NODES = 8;
const MAX_FLOATS = 28;
const MAX_DUST_MOTES = 24;

type AfpsPhase = 'title' | 'play' | 'mod_draft' | 'event' | 'pause' | 'result';

interface RoomAtmosphere {
    fogHex: string;
    ambientHex: string;
    sunHex: string;
    sunIntensity: number;
    bounceHex: string;
    clearHex: string;
}

const ROOM_ATMOSPHERES: readonly RoomAtmosphere[] = [
    { fogHex: '#7CB3E6', ambientHex: '#AABBD1', sunHex: '#FFFDF5', sunIntensity: 1.42, bounceHex: '#7DD3FC', clearHex: '#3478C0' },
    { fogHex: '#6BA9E8', ambientHex: '#A2B9D6', sunHex: '#F0F9FF', sunIntensity: 1.46, bounceHex: '#60A5FA', clearHex: '#2866B0' },
    { fogHex: '#5EC6E8', ambientHex: '#9CC4D8', sunHex: '#F2FEFF', sunIntensity: 1.48, bounceHex: '#38BDF8', clearHex: '#2274A8' },
    { fogHex: '#A8B8D8', ambientHex: '#BCAFA8', sunHex: '#FFE8BA', sunIntensity: 1.45, bounceHex: '#93C5FD', clearHex: '#4A6FA5' },
    { fogHex: '#8E9FD4', ambientHex: '#AE9FB8', sunHex: '#FFD5AC', sunIntensity: 1.42, bounceHex: '#A78BFA', clearHex: '#435898' },
    { fogHex: '#6D8BC4', ambientHex: '#9EA8C4', sunHex: '#FFF1C8', sunIntensity: 1.52, bounceHex: '#F87171', clearHex: '#2A4278' },
    { fogHex: '#3B1E6E', ambientHex: '#8A78B8', sunHex: '#FDE7FF', sunIntensity: 1.55, bounceHex: '#E879F9', clearHex: '#150834' },
];

interface BotVisual3D {
    root: Laya.Sprite3D;
    animRoot: Laya.Sprite3D;
    shadowNode: Laya.Sprite3D;
    fallbackRoot: Laya.Sprite3D;
    fallbackRenderers: Laya.MeshRenderer[];
    team: 'blue' | 'red';
    role: ArenaBot['role'];
    legL: Laya.Sprite3D;
    legR: Laya.Sprite3D;
    glb: GlbInstance | null;
    shieldNode: Laya.Sprite3D | null;
    haloNode: Laya.Sprite3D | null;
    bladeL: Laya.Sprite3D | null;
    bladeR: Laya.Sprite3D | null;
    visorPip: Laya.Sprite3D | null;
    flashState: 0 | 1 | 2; // 0=team, 1=white, 2=gold
    hitSquash: number;
    dyingTimer: number;
    dyingMax: number;
    dyingDirX: number;
    dyingDirZ: number;
    dyingFallPitch: number;
    dyingFallRoll: number;
    dyingX: number;
    dyingY: number;
    dyingZ: number;
    dyingYaw: number;
    dyingVy: number;
}

interface HitFloat {
    active: boolean;
    wx: number;
    wy: number;
    wz: number;
    text: string;
    color: string;
    size: number;
    life: number;
    maxLife: number;
}

interface ImpactBurstOrb {
    active: boolean;
    wx: number;
    wy: number;
    wz: number;
    ox: number;
    oy: number;
    vx: number;
    vy: number;
    radius: number;
    color: string;
    isStreak: boolean;
    life: number;
    maxLife: number;
}

interface SparkCube3D {
    node: Laya.Sprite3D;
    mr: Laya.MeshRenderer | null;
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    rx: number;
    ry: number;
    scale: number;
    bounce: number;
    life: number;
    active: boolean;
}

interface ShellCasing3D {
    node: Laya.Sprite3D;
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    rx: number;
    ry: number;
    life: number;
    active: boolean;
}

interface ImpactStar3D {
    node: Laya.Sprite3D;
    x: number;
    y: number;
    z: number;
    baseScale: number;
    rotZ: number;
    life: number;
    maxLife: number;
    active: boolean;
}

interface ShockRing3D {
    node: Laya.Sprite3D;
    mat: Laya.UnlitMaterial;
    color: Laya.Color;
    x: number;
    y: number;
    z: number;
    startR: number;
    endR: number;
    life: number;
    maxLife: number;
    active: boolean;
}

interface SiphonOrb2D {
    active: boolean;
    sx: number;
    sy: number;
    cx: number;
    cy: number;
    t: number;
    dur: number;
}

interface DustMote3D {
    node: Laya.Sprite3D;
    bx: number;
    by: number;
    bz: number;
    phase: number;
    speed: number;
}

// Mirror's Edge Catalyst × Titanfall 2 Minimalist Visor FPS Palette & Layout Constants
const VISOR_ORANGE = '#FF5500';
const VISOR_ORANGE_HI = '#FF7A33';
const VISOR_CYAN = '#38BDF8';
const VISOR_WHITE = '#F8FAFC';
const VISOR_SMOKE = '#0F172A';

const TITLE_MODE_ORDER: readonly ArenaGameMode[] = ['roguelite', 'endless', 'gauntlet', 'tdm', 'weekly_cup', 'daily_gauntlet', 'range', 'custom'];
const SOUND_CX = W - 81;
const SOUND_CY = 33;
const PAUSE_CX = W - 41;
const PAUSE_CY = 33;
const WEP_SLOT_W = 32;
const WEP_SLOT_H = 34;
const WEP_SLOT_GAP = 4;
const WEP_SLOT_X0 = W - 236;
const WEP_SLOT_Y = H - 44;
const ABIL_SIZE = 34;
const ABIL_GAP = 4;
const ABIL_X0 = WEP_SLOT_X0 - 200;
const ABIL_Y = H - 44;
const TAC_Q_CX = ABIL_X0 + 2 * (ABIL_SIZE + ABIL_GAP) + ABIL_SIZE * 0.5;
const TAC_G_CX = ABIL_X0 + 3 * (ABIL_SIZE + ABIL_GAP) + ABIL_SIZE * 0.5;
const TAC_V_CX = ABIL_X0 + 4 * (ABIL_SIZE + ABIL_GAP) + ABIL_SIZE * 0.5;
const TAC_CY = ABIL_Y + ABIL_SIZE * 0.5;
const MAX_ORB_NODES = 16;

/**
 * Commercial Release Edition of 《灰盒钩索 FPS / Arena Grapple 3D》:
 * - Rebuilt zero-root-motion Blender 4.2 rigged `fighter.glb` (`idle`/`run`/`jump`/`shoot` + visor & rifle)
 * - Straightened 0-roll Blender 4.2 `rifle.glb` with centered glowing holo-optic & weapon-reactive rails
 * - Restrained micro-shake + rich 3D visual combat payoff (3D starburst flashes, shell ejection,
 *   hollow neon shockwave rings, knockback death collapse ragdolls, flying shield-siphon orbs)
 * - Live grapple anchor lock-on diamond bracket, per-room lighting palettes, Air Bullet-Time vignette
 * - Streamlined icon-first HUD, kinetic Style Rank emblem, Armory Hub, Mod Draft & Medal Result stamp
 */
export class ArenaFpsGameEntry extends BaseGameEntry {
    private _scene!: Laya.Scene3D;
    private _stageRoot!: Laya.Sprite3D;
    private _camera!: Laya.Camera;
    private _sunLight!: Laya.DirectionLightCom;
    private _bounceLight!: Laya.DirectionLightCom;
    private _vp!: StageViewport;
    private _hud!: Laya.Sprite;

    private readonly _model = new ArenaFpsModel();
    private readonly _sfx = new ArenaFpsAudio();
    private readonly _bgm = new DynamicBgmEngine('cyber_arena');
    private readonly _ui = new UiFeedbackState();
    private readonly _uiSfx = new UiMicroAudio();
    private _profile: AfpsProfileData = createDefaultAfpsProfile();
    private _selectedMode: ArenaGameMode = 'roguelite';
    private _rewardBanked = false;
    private _lastRewardChips = 0;
    private _runEarnedChips = 0;
    private _newGauntletRecord = false;

    // Shared stage, team & procedural decal materials
    private _fighterPrefab: Laya.Prefab | null = null;
    private _dronePrefab: Laya.Prefab | null = null;
    private _jumpPadPrefab: Laya.Prefab | null = null;
    private _grapplePylonPrefab: Laya.Prefab | null = null;
    private _droneFallback: Laya.Sprite3D | null = null;
    private readonly _jumpPadHolders: Array<{ holder: Laya.Sprite3D; fallback: Laya.Sprite3D }> = [];
    private readonly _pylonHolders: Array<{ holder: Laya.Sprite3D; fallback: Laya.Sprite3D; sy: number }> = [];
    private readonly _bossPrefabs: Partial<Record<AfpsBossVariant, Laya.Prefab>> = {};
    private _matTeamBlue!: Laya.BlinnPhongMaterial;
    private _matTeamRed!: Laya.BlinnPhongMaterial;
    private _matEnemySniper!: Laya.BlinnPhongMaterial;
    private _matEnemyRusher!: Laya.BlinnPhongMaterial;
    private _matEnemyShield!: Laya.BlinnPhongMaterial;
    private _matBotGun!: Laya.BlinnPhongMaterial;
    private _matDroneCore!: Laya.BlinnPhongMaterial;
    private _matDroneEye!: Laya.UnlitMaterial;
    private _matDroneWing!: Laya.UnlitMaterial;
    private _matRusherBlade!: Laya.UnlitMaterial;
    private _matSniperPip!: Laya.UnlitMaterial;
    private _matFlashWhite!: Laya.UnlitMaterial;
    private _matFlashGold!: Laya.UnlitMaterial;
    private _matWall!: Laya.BlinnPhongMaterial;
    private _matPlat!: Laya.BlinnPhongMaterial;
    private _matRamp!: Laya.BlinnPhongMaterial;
    private _matYellowPipe!: Laya.BlinnPhongMaterial;
    private _matYellowCollar!: Laya.BlinnPhongMaterial;
    private _matEnergyShield!: Laya.UnlitMaterial;
    private _matShadow!: Laya.UnlitMaterial;
    private _matStarFlash!: Laya.UnlitMaterial;
    private _matShellBrass!: Laya.BlinnPhongMaterial;
    // Cached stage gizmo & boss materials (zero per-floor material leaks!)
    private _matTrimCyan!: Laya.UnlitMaterial;
    private _matGoldBeam!: Laya.UnlitMaterial;
    private _matPadBase!: Laya.BlinnPhongMaterial;
    private _matPadGlow!: Laya.UnlitMaterial;
    private _matBarrelRed!: Laya.BlinnPhongMaterial;
    private _matBarrelStripe!: Laya.UnlitMaterial;
    private _matBarrelCap!: Laya.BlinnPhongMaterial;
    private _matRingGold!: Laya.UnlitMaterial;
    private _matRingInner!: Laya.UnlitMaterial;
    private _matSwitch!: Laya.UnlitMaterial;
    private _matLaser!: Laya.UnlitMaterial;
    private _matReward!: Laya.UnlitMaterial;
    private _matCoreBoss!: Laya.UnlitMaterial;
    private _matCoreStage!: Laya.UnlitMaterial;
    private _matCoreBossTrim!: Laya.UnlitMaterial;
    private _matCoreStageTrim!: Laya.UnlitMaterial;
    private _matHackBeam!: Laya.UnlitMaterial;
    private _matHackRing!: Laya.UnlitMaterial;
    private _matOcAmber!: Laya.UnlitMaterial;
    private _matOcViolet!: Laya.UnlitMaterial;
    private _matForgeCyan!: Laya.UnlitMaterial;
    private _matForgeCrimson!: Laya.UnlitMaterial;
    private _matBossDark!: Laya.BlinnPhongMaterial;
    private _matBossArmor!: Laya.BlinnPhongMaterial;
    private _matBossTrim!: Laya.UnlitMaterial;
    private _matBossCore!: Laya.UnlitMaterial;
    private _matBossCoreHalo!: Laya.UnlitMaterial;
    private _matBossShieldDome!: Laya.UnlitMaterial;
    private _matBossSlamRing!: Laya.UnlitMaterial;
    private _matCopingSlate!: Laya.BlinnPhongMaterial;
    private _matRunnerOrange!: Laya.UnlitMaterial;
    private _matWallRailCyan!: Laya.UnlitMaterial;
    private _matPipeGlowCollar!: Laya.UnlitMaterial;
    private _matPadChevron!: Laya.UnlitMaterial;
    private _matHeadVisorRed!: Laya.UnlitMaterial;
    private _matHeadVisorBlue!: Laya.UnlitMaterial;
    private _matHeadVisorSniper!: Laya.UnlitMaterial;
    private _matHeadVisorRusher!: Laya.UnlitMaterial;
    private _matSparkGold!: Laya.UnlitMaterial;
    private _matSparkOrange!: Laya.UnlitMaterial;
    private _matSparkWallDust!: Laya.UnlitMaterial;
    private _matSparkWallBright!: Laya.UnlitMaterial;
    private _matSparkCyan!: Laya.UnlitMaterial;
    private _matSparkRed!: Laya.UnlitMaterial;
    private _matSparkViolet!: Laya.UnlitMaterial;
    private _matSparkPink!: Laya.UnlitMaterial;
    private _texHollowRing: Laya.Texture2D | null = null;
    private readonly _procTextures: Laya.Texture2D[] = [];
    // Cached Laya.Color constants & scratch color (zero per-tick hexColor() allocations!)
    private readonly _colHackIdle = Scene3DHelper.hexColor('#38BDF8', 0.42);
    private readonly _colHackActive = Scene3DHelper.hexColor('#4ADE80', 0.42);
    private readonly _colBossVulnCore = Scene3DHelper.hexColor('#FEF08A');
    private readonly _colBossVulnHalo = Scene3DHelper.hexColor('#FACC15');
    private readonly _colWhite = Scene3DHelper.hexColor('#FFFFFF');
    private readonly _colStaggerAmber = Scene3DHelper.hexColor('#F59E0B');
    private readonly _colLatchCyan = Scene3DHelper.hexColor('#38BDF8');
    private readonly _colLatchGold = Scene3DHelper.hexColor('#FACC15');
    private readonly _tmpColor = new Laya.Color(1, 1, 1, 1);
    // Depth-tested 3D Grapple Hook Claw + expanding cyan/gold latch ring
    private _grappleClawRoot!: Laya.Sprite3D;
    private _grappleClawCoreMr: Laya.MeshRenderer | null = null;
    private _grappleLatchRing!: Laya.Sprite3D;
    private _matGrappleLatchRing!: Laya.UnlitMaterial;
    private _matGrappleClawCyan!: Laya.UnlitMaterial;
    private _matGrappleClawGold!: Laya.UnlitMaterial;
    private _grappleLatchGold = false;
    private readonly _padChevrons: Array<{ node: Laya.Sprite3D; baseX: number; baseY: number; baseZ: number; phase: number }> = [];

    // First-Person Viewmodel (6 bespoke sculpted Blender 4.2 weapon GLBs!)
    private _gunRoot!: Laya.Sprite3D;
    private _gunFallback!: Laya.Sprite3D;
    private readonly _gunModels: Partial<Record<FpsWeaponId, GlbInstance>> = {};
    private _gunAccentMat!: Laya.UnlitMaterial;
    private _gunBodyMat!: Laya.BlinnPhongMaterial;
    private _gunTrimMat!: Laya.BlinnPhongMaterial;
    private _matGunBody!: Laya.BlinnPhongMaterial;
    private _matGunOrange!: Laya.BlinnPhongMaterial;
    private _matRailChassis!: Laya.BlinnPhongMaterial;
    private _matRailTrim!: Laya.BlinnPhongMaterial;
    private _gunFlashRoot!: Laya.Sprite3D;
    private _gunFlashMat!: Laya.UnlitMaterial;
    private _gunLight!: Laya.PointLightCom;
    private _blueHandRoot!: Laya.Sprite3D;
    private _grappleMuzzleNode!: Laya.Sprite3D;
    private _lastWeaponVisual: FpsWeaponId = 'rifle';
    private _lastBranchVisual: FpsBranchSlot = 'A';
    private _lastSkinVisual: AfpsSkinId = 'standard';
    private _equipAnim = 0;

    // Zero-GC Pools & Reusable Vectors
    private readonly _botVis = new Map<number, BotVisual3D>();
    private readonly _sparks3D: SparkCube3D[] = [];
    private readonly _shells3D: ShellCasing3D[] = [];
    private readonly _impactStars: ImpactStar3D[] = [];
    private readonly _shockRings: ShockRing3D[] = [];
    private readonly _siphonOrbs: SiphonOrb2D[] = [];
    private readonly _grenadeNodes: Laya.Sprite3D[] = [];
    private readonly _rocketNodes: Laya.Sprite3D[] = [];
    private readonly _vortexNodes: Array<{ root: Laya.Sprite3D; ringA: Laya.Sprite3D; ringB: Laya.Sprite3D }> = [];
    private readonly _orbNodes: Array<{
        root: Laya.Sprite3D;
        outerMr: Laya.MeshRenderer;
        innerMr: Laya.MeshRenderer;
        streakMr: Laya.MeshRenderer;
    }> = [];
    private _matOrbEnemy!: Laya.UnlitMaterial;
    private _matOrbEnemyCore!: Laya.UnlitMaterial;
    private _matOrbEnemyStreak!: Laya.UnlitMaterial;
    private _matOrbParry!: Laya.UnlitMaterial;
    private _matOrbParryCore!: Laya.UnlitMaterial;
    private _matOrbParryStreak!: Laya.UnlitMaterial;
    private _droneNode!: Laya.Sprite3D;
    private readonly _barrelNodes = new Map<string, Laya.Sprite3D>();
    private readonly _ringNodes = new Map<string, Laya.Sprite3D>();
    private readonly _gateVis = new Map<string, { switchNode: Laya.Sprite3D; barrierNode: Laya.Sprite3D; rewardNode: Laya.Sprite3D }>();
    private readonly _coreNodes = new Map<string, { root: Laya.Sprite3D; spinner: Laya.Sprite3D }>();
    private _hackZoneNode: { root: Laya.Sprite3D; ringMat: Laya.UnlitMaterial; beam: Laya.Sprite3D; insideState: boolean | null } | null = null;
    private _overclockNode: { root: Laya.Sprite3D; crystal: Laya.Sprite3D } | null = null;
    private _forgeNode: { root: Laya.Sprite3D; anvil: Laya.Sprite3D } | null = null;
    private _railgunView!: Laya.Sprite3D;
    private _bossVis: {
        root: Laya.Sprite3D;
        torso: Laya.Sprite3D;
        fallbackParts: Laya.Sprite3D;
        glbHolder: Laya.Sprite3D;
        glb: GlbInstance | null;
        variant: AfpsBossVariant;
        flashState: 0 | 1 | 2;
        coreNode: Laya.Sprite3D;
        coreHalo: Laya.Sprite3D;
        coreHex: string;
        coreColor: Laya.Color;
        armorP1Color: Laya.Color;
        armorP2Color: Laya.Color;
        haloColorTmp: Laya.Color;
        lastBossVuln: boolean | null;
        armorColorKey: number;
        shieldDome: Laya.Sprite3D;
        slamRing: Laya.Sprite3D;
        armorMat: Laya.BlinnPhongMaterial;
    } | null = null;
    private readonly _dustMotes: DustMote3D[] = [];
    private readonly _burstOrbs: ImpactBurstOrb[] = [];
    private readonly _floats: HitFloat[] = [];
    private _sparkCursor = 0;
    private _shellCursor = 0;
    private _starCursor = 0;
    private _ringCursor = 0;
    private _orbCursor = 0;
    private _siphonCursor = 0;

    private readonly _tmpV1 = new Laya.Vector3();
    private readonly _tmpV2 = new Laya.Vector3();
    private readonly _tmpV3 = new Laya.Vector3(0, 1, 0);
    private readonly _projA: { x: number; y: number; visible: boolean } = { x: 0, y: 0, visible: false };
    private readonly _projB: { x: number; y: number; visible: boolean } = { x: 0, y: 0, visible: false };
    // 120Hz/144Hz Decoupled Camera Interpolation & Live Orthonormal Camera Basis
    private _prevPx = 0;
    private _prevPy = 0;
    private _prevPz = 12;
    private _liveEyeX = 0;
    private _liveEyeY = AFPS_EYE_HEIGHT;
    private _liveEyeZ = 12;
    private _liveCamFwdX = 0;
    private _liveCamFwdY = 0;
    private _liveCamFwdZ = -1;
    private _liveCamRightX = 1;
    private _liveCamRightY = 0;
    private _liveCamRightZ = 0;
    private _liveCamUpX = 0;
    private _liveCamUpY = 1;
    private _liveCamUpZ = 0;
    private _warnSfxCd = 0;
    private _airKillPop = 0;
    private _yankTetherTimer = 0;
    private readonly _yankTetherDur = 0.22;
    private _yankTargetBotId = -1;
    private _yankEndX = 0;
    private _yankEndY = 0;
    private _yankEndZ = 0;
    private _gpPrevSlide = false;
    private _gpPrevBranch = false;

    private _phase: AfpsPhase = 'title';
    private _armoryOpen = false;
    private _armoryTab: 'upgrades' | 'operators' | 'relics' | 'branches' | 'pass' | 'codex' | 'custom' | 'skins' | 'ranks' | 'settings' = 'upgrades';
    private _armoryAnim = 0;
    private _customCfg: CustomRunConfig = createDefaultCustomRun('afps');
    private _customToast = '';
    private _seasonPassPage = 0;
    private _passToast = '';
    private _codexSubMode: 'bestiary' | 'intel' = 'bestiary';
    private _activeBriefing: RadioBriefingSpec | null = null;
    private _briefingTimer = 0;
    private _activeEvent: EncounterEventSpec | null = null;
    private _intelTapeNode!: Laya.Sprite3D;
    private _intelTapeCore!: Laya.Sprite3D;
    private readonly _onboarding = new OnboardingTracker(AFPS_TUTORIAL_STEPS);
    private readonly _socialGhostRec = new SocialGhostRecorder('afps');
    private readonly _socialGhostPlay = new GhostPlayback();
    private _socialGhostElapsed = 0;
    private _socialGhostTrail: Laya.Sprite3D[] = [];
    private _socialGhostLabel = '';
    private _socialGhostDelta: number | null = null;
    private _achToast: { spec: AfpsAchievementSpec; timer: number } | null = null;
    private _bossPhase2AlertTimer = 0;
    private readonly _gamepad = new GamepadPoller();
    private _settings: GameSettingsData = createDefaultGameSettings();
    private _commercialPrefs: CommercialPrefsData = createDefaultCommercialPrefs();
    private readonly _bridge = createCommercialBridge();
    private readonly _ghostRecorder = new GhostRecorder(0.1);
    private readonly _ghostPlayer = new GhostPlayer();
    private _ghostNode!: Laya.Sprite3D;
    private _ghostActivePos: { active: boolean; x: number; y: number; z: number } = { active: false, x: 0, y: 0, z: 0 };
    private _fpsSmooth = 60;
    private _time = 0;
    private _accum = 0;
    private _modalAnim = 0;
    private _shake = 0;
    private _speedLineAlpha = 0;
    private _speedFov = 0;
    private _fovSpring = BASE_FOV;
    private _fovSpringVel = 0;
    private _adsVisual = 0;
    private _gpAdsHeld = false;
    private _camRecoilPitch = 0;
    private _camRecoilPitchVel = 0;
    private _camRecoilYaw = 0;
    private _camRecoilYawVel = 0;
    private _hurtFlinchRoll = 0;
    private _hurtFlinchRollVel = 0;
    private _hurtFlinchPitch = 0;
    private _hurtFlinchPitchVel = 0;
    private _camBankRoll = 0;
    private _camBankRollVel = 0;
    private _lastSlideBankSign = -1;
    private _walkBobPhase = 0;
    private _vmCantRoll = 0;
    private _vmCantPitch = 0;
    private _vmCantX = 0;
    private _vmCantY = 0;
    private _actionCycleDelay = 0;
    private _actionCycleTimer = 0;
    private _actionCycleDur = 0;
    private _actionCycleKind: 'pump' | 'bolt' | null = null;
    private _grappleAge = 0;
    private _grappleSparkAccum = 0;
    private _ptrLockDiscardEvents = 0;
    private _ptrLockAcquireMs = 0;
    private readonly _grapplePolyPts: number[] = [];
    private _muzzleTimer = 0;
    private _hitMarker = 0;
    private _hitMarkerType: 'hit' | 'kill' | 'block' = 'hit';
    private _hitMarkerCrit = false;
    private _hitMarkerScale = 1;
    private _dmgArcTimer = 0;
    private _dmgArcAngle = 0;
    private readonly _dmgArcs = new DamageArcTracker();
    private readonly _multiKill = new MultiKillTracker();
    private _showDpsHud = false;
    private _rankRightBoard: 'gauntlet' | 'weekly' = 'weekly';
    private _hurtVignette = 0;
    private _siphonFlash = 0;
    private _parryFlash = 0;
    private _rankUpFlash = 0;
    private _rankUpColor = VISOR_CYAN;
    private _grappleLatchSnap = 0;
    private _stylePop = 0;
    private _hpTrail = 1;
    private _bossHpTrail = 1;
    private _bossTrailPause = 0;
    private _lastBossHpRatio = 1;
    private readonly _edgeGlowArcs: Array<{ angleRad: number; life: number; maxLife: number; intensity?: number }> = [];
    private _strafeRoll = 0;
    private _wallRunRoll = 0;
    private _wallRunRollVel = 0;
    private _slideEyeDip = 0;
    private _landDip = 0;
    private _landDipVel = 0;
    private _vmLandBob = 0;
    private _vmLandBobVel = 0;
    private _vmSwayX = 0;
    private _vmSwayY = 0;
    private _prevViewYaw = Math.PI;
    private _prevViewPitch = 0.08;
    private _vmKickZ = 0;
    private _vmKickZVel = 0;
    private _vmClimbPitch = 0;
    private _vmClimbPitchVel = 0;
    private _vmKickRoll = 0;
    private _vmKickRollVel = 0;
    private _vmVibX = 0;
    private _vmVibY = 0;
    private _vmRecoilStiff = 320;
    private _vmRecoilDamp = 28;
    private _airLagY = 0;
    private _firstHintTimer = 3.2;
    private _bannerText = '';
    private _bannerColor = '#38BDF8';
    private _bannerTimer = 0;
    private readonly _feedItems: Array<{ text: string; color: string; life: number }> = [];

    // Live Grapple Anchor Lock Preview
    private _grapplePreview: { x: number; y: number; z: number; dist: number; isYellow: boolean; yankBot?: ArenaBot; bossVault?: boolean } | null = null;

    // FPS Controls
    private _aimYaw = Math.PI;
    private _aimPitch = 0.08;
    private _pointerLocked = false;
    private _mouseDown = false;
    private _adsHeld = false;
    private _grappleHeld = false;
    private _grappleQueued = false;
    private _jumpQueued = false;
    private _jumpHeld = false;
    private _slideQueued = false;
    private _slideHeld = false;
    private _reloadQueued = false;
    private _grenadeQueued = false;
    private _meleeQueued = false;
    private _droneQueued = false;
    private _branchToggleQueued = false;
    private _weaponQueued: FpsWeaponId | null = null;
    private _keys = { w: false, s: false, a: false, d: false, left: false, right: false };
    private _touchMode = false;
    private _joyActive = false;
    private _joyTouchId = -1;
    private _joyOriginX = 140;
    private _joyOriginY = H - 150;
    private _joyCurX = 140;
    private _joyCurY = H - 150;
    private _joyMoveX = 0;
    private _joyMoveY = 0;
    private _lookTouchId = -1;
    private _lookLastX = 0;
    private _lookLastY = 0;
    private _fireTouchId = -1;
    private _grappleTouchId = -1;
    private _jumpTouchId = -1;
    private _parryTouchId = -1;
    private _slideTouchId = -1;
    private _adsTouchId = -1;
    private _touchFireHeld = false;
    private _touchAdsHeld = false;
    private _lastTouchUiMs = 0;

    private _onKeyDown!: (e: KeyboardEvent) => void;
    private _onKeyUp!: (e: KeyboardEvent) => void;
    private _onWinPointerDown!: () => void;
    private _onWinMouseMove!: (e: MouseEvent) => void;
    private _onWinMouseDown!: (e: MouseEvent) => void;
    private _onWinMouseUp!: (e: MouseEvent) => void;
    private _onWinWheel!: (e: WheelEvent) => void;
    private _onCtxMenu!: (e: MouseEvent) => void;
    private _onPointerLockChange!: () => void;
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
            AFPS_PROFILE_KEY,
            AFPS_PROFILE_VERSION,
            createDefaultAfpsProfile
        );
        this._settings = SettingsStore.load(this.platform);
        this._commercialPrefs = CommercialPrefsStore.load(this.platform);
        this._onboarding.reset(Boolean(this._profile.tutorialDone));
        const cloudRaw = this._bridge.pullCloudSave(AFPS_PROFILE_KEY);
        if (cloudRaw) {
            try {
                const cloudParsed = JSON.parse(cloudRaw) as Partial<AfpsProfileData>;
                if ((cloudParsed.totalElims ?? 0) > this._profile.totalElims || (cloudParsed.arenaChips ?? 0) > this._profile.arenaChips) {
                    this._profile = { ...createDefaultAfpsProfile(), ...this._profile, ...cloudParsed };
                }
            } catch {
                // ignore corrupt cloud payload
            }
        }
        const nativeName = this._bridge.getPlayerDisplayName();
        if (nativeName) this._commercialPrefs.playerTag = nativeName;
        if (this._bridge.sdkChannel !== 'web') {
            this._commercialPrefs.lastCloudSyncIso = `${this._bridge.sdkChannel.toUpperCase()} SYNC`;
            this._bridge.setRichPresence('In Armory Lobby');
        }

        this._build3DArenaBase();
        this._initVfxPools();

        this._vp = new StageViewport(this.root, 'transparent');
        this._hud = new Laya.Sprite();
        this._hud.size(W, H);
        this._hud.scrollRect = new Laya.Rectangle(0, 0, W, H);
        this._vp.content.addChild(this._hud);

        this._model.startRogueliteStage(0, Math.random, { upgrades: this._profile.upgrades });
        this._rebuildStageGeometry();
        this._sync3D(0);
        this._loadTripoModelsAsync();

        // Deterministic verification showcase flags (?autoplay=1 | ?showcase=mod | ?showcase=gauntlet | ?showcase=result)
        const search = typeof window !== 'undefined' ? window.location.search : '';
        if (search.includes('autoplay=1')) {
            this._phase = 'play';
            this._firstHintTimer = 0;
            this._model.modStacks.air_bullet_time = 1;
            this._model.modStacks.double_grapple = 1;
            this._model.grappleMaxCharges = 2;
            this._model.grappleCharges = 2;
            this._model.stylePoints = 168;
            this._model.styleRank = 'S';
            this._model.lastStyleTag = 'AIRSHOT +35';
            this._model.adsBlend = 0.0;
            this._dmgArcTimer = 0.86;
            this._dmgArcAngle = -1.1;
            this._hitMarker = 0.92;
            this._hitMarkerType = 'kill';
            this._muzzleTimer = 0.05;
            const targetRed = this._model.bots.find((b) => b.team === 'red');
            if (targetRed) {
                targetRed.x = -1.2;
                targetRed.y = 3.0;
                targetRed.z = -5.6;
                targetRed.hp = Math.round(targetRed.maxHp * 0.45);
                targetRed.flashTimer = 0.06;
                this._model.tracers.push({
                    id: 9999,
                    x1: this._model.px + 0.22,
                    y1: this._model.py + AFPS_EYE_HEIGHT - 0.14,
                    z1: this._model.pz - 0.5,
                    x2: targetRed.x,
                    y2: targetRed.y + 1.25,
                    z2: targetRed.z,
                    color: '#FFFFFF',
                    life: 1.4,
                    maxLife: 1.4,
                    isWhiteBeam: true,
                });
                this._spawnImpactStar(targetRed.x, targetRed.y + 1.32, targetRed.z, 1.35);
                this._spawnImpactBurst(targetRed.x, targetRed.y + 1.32, targetRed.z, true);
                for (let i = 0; i < MAX_BURST_ORBS; i++) {
                    const o = this._burstOrbs[i];
                    if (o.active) {
                        o.maxLife = 1.4;
                        o.life = 1.28;
                    }
                }
                this._spawnFloat(targetRed.x - 0.65, targetRed.y + 1.85, targetRed.z, '23', '#FACC15', 32);
                for (let i = 0; i < MAX_FLOATS; i++) {
                    const f = this._floats[i];
                    if (f.active) {
                        f.maxLife = 1.4;
                        f.life = 1.32;
                    }
                }
            }
            if (search.includes('weapon=smg')) this._model.weapon = 'smg';
            else if (search.includes('weapon=shotgun')) this._model.weapon = 'shotgun';
            else if (search.includes('weapon=sniper')) this._model.weapon = 'sniper';
            else if (search.includes('weapon=launcher')) this._model.weapon = 'launcher';
            if (search.includes('ads=1')) this._model.adsBlend = 1.0;
            this._applyWeaponVisualTint(this._model.weapon, true);
            this._sync3D(0);
        } else if (search.includes('showcase=mod')) {
            this._model.pendingModDraft = [
                AFPS_MODS[0],
                AFPS_MODS[4],
                AFPS_MODS[8],
            ];
            this._phase = 'mod_draft';
            this._modalAnim = 1;
            this._sync3D(0);
        } else if (search.includes('showcase=gauntlet')) {
            this._selectedMode = 'gauntlet';
            this._startSelectedMode();
            this._firstHintTimer = 0;
        } else if (search.includes('showcase=daily')) {
            this._selectedMode = 'daily_gauntlet';
            this._startSelectedMode();
            this._firstHintTimer = 0;
        } else if (search.includes('showcase=endless')) {
            this._selectedMode = 'endless';
            this._resetVisualPools();
            this._model.startEndlessFloor(8, Math.random, {
                upgrades: this._profile.upgrades,
                keepMods: { double_grapple: 1, grapple_slam: 1, explosive_ar: 1, headhunter: 1 },
                runSeed: 20261204,
            });
            this._rebuildStageGeometry();
            this._aimYaw = Math.PI;
            this._aimPitch = 0.14;
            this._model.yaw = Math.PI;
            this._model.pitch = 0.14;
            this._model.stylePoints = 155;
            this._model.styleRank = 'S';
            this._phase = 'play';
            this._firstHintTimer = 0;
            this._sync3D(0);
        } else if (search.includes('showcase=armory')) {
            this._phase = 'title';
            this._armoryOpen = true;
            this._armoryAnim = 1;
            this._modalAnim = 1;
            this._sync3D(0);
        } else if (search.includes('showcase=boss_p2')) {
            this._profile.equippedSkin = 'void_gold';
            this._selectedMode = 'roguelite';
            this._resetVisualPools();
            this._model.startRogueliteStage(5, Math.random, { upgrades: this._profile.upgrades });
            if (this._model.boss) {
                this._model.boss.hp = Math.round(this._model.boss.maxHp * 0.48);
                this._model.boss.phase = 2;
                this._model.boss.shielded = true;
                this._model.shieldCores = this._model.boss.crystalSpawns.map((sp, i) => ({
                    id: `boss_cr_${i}`,
                    x: sp.x,
                    y: sp.y,
                    z: sp.z,
                    hp: 75,
                    maxHp: 75,
                    alive: true,
                    flashTimer: 0,
                    isBossCrystal: true,
                }));
                this._model.energyOrbs.push(
                    { id: 9001, x: -2.4, y: 4.8, z: -4.2, vx: 0.2, vy: -0.2, vz: 3.5, life: 5, damage: 16, parried: false, active: true },
                    { id: 9002, x: 0.2, y: 4.4, z: -3.2, vx: 0, vy: -0.2, vz: 3.5, life: 5, damage: 16, parried: false, active: true },
                    { id: 9003, x: 2.6, y: 4.8, z: -4.2, vx: -0.2, vy: -0.2, vz: 3.5, life: 5, damage: 16, parried: false, active: true }
                );
            }
            this._rebuildStageGeometry();
            this._model.px = 0;
            this._model.py = 3.0;
            this._model.pz = 4.2;
            this._aimYaw = Math.PI;
            this._aimPitch = 0.14;
            this._model.yaw = Math.PI;
            this._model.pitch = 0.14;
            this._bossPhase2AlertTimer = 3.2;
            this._achToast = { spec: AFPS_ACHIEVEMENTS[2], timer: 3.2 };
            this._firstHintTimer = 0;
            this._applyWeaponVisualTint(this._model.weapon, true);
            this._phase = 'play';
            this._sync3D(0);
        } else if (search.includes('showcase=boss')) {
            this._selectedMode = 'roguelite';
            this._resetVisualPools();
            this._model.startRogueliteStage(5, Math.random, { upgrades: this._profile.upgrades });
            this._rebuildStageGeometry();
            this._model.px = 0;
            this._model.py = 3.2;
            this._model.pz = -0.2;
            this._aimYaw = Math.PI;
            this._aimPitch = 0.08;
            this._model.yaw = Math.PI;
            this._model.pitch = 0.08;
            this._model.deployDrone();
            this._model.energyOrbs.push({
                id: 9901,
                x: -0.9,
                y: 5.2,
                z: -5.8,
                vx: 0.4,
                vy: -0.3,
                vz: 14,
                life: 3.0,
                damage: 20,
                parried: false,
                active: true,
            });
            this._phase = 'play';
            this._firstHintTimer = 0;
            this._sync3D(0);
        } else if (search.includes('showcase=hack')) {
            this._selectedMode = 'roguelite';
            this._resetVisualPools();
            this._model.startRogueliteStage(2, Math.random, { upgrades: this._profile.upgrades });
            this._rebuildStageGeometry();
            this._model.px = 0;
            this._model.py = 2.6;
            this._model.pz = 2.6;
            this._aimYaw = Math.PI;
            this._aimPitch = 0.14;
            this._model.yaw = Math.PI;
            this._model.pitch = 0.14;
            if (this._model.hackZone) {
                this._model.hackZone.progress = 0.54;
                this._model.hackZone.inside = true;
            }
            this._model.deployDrone();
            this._phase = 'play';
            this._firstHintTimer = 0;
            this._sync3D(0);
        } else if (search.includes('showcase=result')) {
            this._selectedMode = 'roguelite';
            this._model.stageIndex = 5;
            this._model.stageCleared = true;
            this._model.finished = true;
            this._model.winner = 'blue';
            this._model.playerKills = 32;
            this._model.bestStyleRank = 'SS';
            this._lastRewardChips = 370;
            this._profile.arenaChips = Math.max(this._profile.arenaChips, 480);
            this._phase = 'result';
            this._modalAnim = 1;
            this._sync3D(0);
        } else if (search.includes('showcase=skins')) {
            this._profile.arenaChips = 520;
            if (!this._profile.unlockedSkins) this._profile.unlockedSkins = ['standard'];
            if (!this._profile.unlockedSkins.includes('cyber_neon')) this._profile.unlockedSkins.push('cyber_neon');
            if (!this._profile.unlockedSkins.includes('void_gold')) this._profile.unlockedSkins.push('void_gold');
            this._profile.equippedSkin = 'void_gold';
            this._profile.achievements = ['first_blood', 'aerial_ace', 'parry_master', 'tower_climber'];
            this._armoryOpen = true;
            this._armoryTab = search.includes('tab=ach') ? 'ranks' : 'skins';
            this._armoryAnim = 1;
            this._modalAnim = 1;
            this._phase = 'title';
            this._applyWeaponVisualTint(this._model.weapon, true);
            this._sync3D(0);
        } else if (search.includes('showcase=settings')) {
            this._armoryOpen = true;
            this._armoryTab = 'settings';
            this._armoryAnim = 1;
            this._modalAnim = 1;
            this._phase = 'title';
            this._sync3D(0);
        } else if (search.includes('showcase=ghost')) {
            this._selectedMode = 'daily_gauntlet';
            this._settings.ghostEnabled = true;
            this._settings.showFps = true;
            this._startSelectedMode();
            this._model.gauntletElapsedSec = 5.2;
            this._model.px = 0;
            this._model.py = 1.6;
            this._model.pz = 12.6;
            this._aimYaw = Math.PI;
            this._aimPitch = 0.1;
            this._model.yaw = Math.PI;
            this._model.pitch = 0.1;
            this._firstHintTimer = 0;
            this._sync3D(0);
        } else if (search.includes('showcase=valkyrie')) {
            this._selectedMode = 'endless';
            this._settings.showFps = true;
            this._resetVisualPools();
            this._model.startEndlessFloor(10, Math.random, { upgrades: this._profile.upgrades, runSeed: 20261204 });
            for (const b of this._model.bots) {
                b.x = b.id % 2 === 0 ? -11.5 : 11.5;
                b.z = -12.0;
            }
            this._model.px = 0.0;
            this._model.py = 3.0;
            this._model.pz = 9.2;
            this._aimYaw = Math.PI;
            this._aimPitch = 0.20;
            this._model.yaw = Math.PI;
            this._model.pitch = 0.20;
            if (this._model.boss) {
                this._model.boss.x = 0.0;
                this._model.boss.y = 5.4;
                this._model.boss.z = -6.2;
                this._model.boss.orbTimer = 4.0;
            }
            this._rebuildStageGeometry();
            this._model.px = 0;
            this._model.py = 2.6;
            this._model.pz = 7.4;
            this._aimYaw = Math.PI;
            this._aimPitch = 0.24;
            this._model.yaw = Math.PI;
            this._model.pitch = 0.24;
            this._firstHintTimer = 0;
            this._phase = 'play';
            this._sync3D(0);
        } else if (search.includes('showcase=railgun')) {
            this._selectedMode = 'endless';
            this._settings.showFps = true;
            this._resetVisualPools();
            this._model.startEndlessFloor(4, Math.random, { upgrades: this._profile.upgrades, runSeed: 20261204 });
            this._model.weapon = 'railgun';
            this._model.overclockTimer = 8.4;
            this._model.wallRunSide = 1;
            this._wallRunRoll = 7.5;
            this._model.px = 5.4;
            this._model.py = 3.2;
            this._model.pz = 9.5;
            this._aimYaw = Math.PI + 0.14;
            this._aimPitch = 0.04;
            this._model.yaw = Math.PI + 0.14;
            this._model.pitch = 0.04;
            this._model.stylePoints = 188;
            this._model.styleRank = 'SS';
            if (this._model.overclockTerminal) {
                this._model.overclockTerminal.x = 2.6;
                this._model.overclockTerminal.y = 0;
                this._model.overclockTerminal.z = 1.8;
                this._model.overclockTerminal.activated = false;
            }
            const b0 = this._model.bots[0];
            const b1 = this._model.bots[1];
            if (b0 && b1) {
                b0.x = 1.6; b0.y = 3.0; b0.z = -4.0;
                b1.x = -2.2; b1.y = 3.0; b1.z = -5.4;
                this._model.tracers.push(
                    { id: 8801, x1: 5.5, y1: 4.5, z1: 8.2, x2: b0.x, y2: b0.y + 1.35, z2: b0.z, color: '#22D3EE', life: 4.0, maxLife: 4.0, isWhiteBeam: false },
                    { id: 8802, x1: b0.x, y1: b0.y + 1.35, z1: b0.z, x2: b1.x, y2: b1.y + 1.35, z2: b1.z, color: '#67E8F9', life: 4.0, maxLife: 4.0, isWhiteBeam: false }
                );
            }
            this._rebuildStageGeometry();
            this._applyWeaponVisualTint('railgun', true);
            this._firstHintTimer = 0;
            this._phase = 'play';
            this._sync3D(0);
        } else if (search.includes('showcase=vortex')) {
            this._selectedMode = 'endless';
            this._settings.showFps = true;
            this._resetVisualPools();
            this._model.startEndlessFloor(4, Math.random, {
                upgrades: this._profile.upgrades,
                weaponBranches: { rifle: 'B', smg: 'B', shotgun: 'B', sniper: 'B', launcher: 'B', railgun: 'B' },
                runSeed: 20261204,
            });
            this._model.weapon = 'sniper';
            this._model.px = 0.2;
            this._model.py = 3.0;
            this._model.pz = 10.2;
            this._aimYaw = Math.PI;
            this._aimPitch = 0.05;
            this._model.yaw = Math.PI;
            this._model.pitch = 0.05;
            this._model.stylePoints = 195;
            this._model.styleRank = 'SS';
            this._model.vortexes.push({ id: 9801, x: 0.0, y: 5.2, z: -2.8, life: 5.0, maxLife: 5.0, radius: 6.8, tickTimer: 0.4 });
            const reds = this._model.bots.filter((b) => b.team === 'red');
            if (reds[0]) { reds[0].x = -2.2; reds[0].y = 3.8; reds[0].z = -3.0; }
            if (reds[1]) { reds[1].x = 2.3; reds[1].y = 3.8; reds[1].z = -2.6; }
            if (reds[2]) { reds[2].x = 0.4; reds[2].y = 4.2; reds[2].z = -5.4; }
            this._model.tracers.push({
                id: 9802,
                x1: 0.42,
                y1: 4.5,
                z1: 9.0,
                x2: 0.0,
                y2: 5.2,
                z2: -2.8,
                color: '#C084FC',
                life: 4.0,
                maxLife: 4.0,
                isWhiteBeam: false,
            });
            this._model.rockets.push(
                { id: 9803, x: -2.6, y: 4.4, z: 3.5, vx: 6, vy: -1, vz: -18, life: 4.0, damage: 50, active: true, homing: true },
                { id: 9804, x: 2.8, y: 4.5, z: 3.0, vx: -6, vy: -1, vz: -18, life: 4.0, damage: 50, active: true, homing: true }
            );
            this._rebuildStageGeometry();
            this._firstHintTimer = 0;
            this._applyWeaponVisualTint('sniper', true);
            this._phase = 'play';
            this._sync3D(0);
        } else if (search.includes('showcase=branches')) {
            this._profile.weaponBranches = { rifle: 'C', smg: 'C', shotgun: 'C', sniper: 'C', launcher: 'C', railgun: 'C' };
            this._armoryOpen = true;
            this._armoryTab = 'branches';
            this._armoryAnim = 1;
            this._modalAnim = 1;
            this._phase = 'title';
            this._sync3D(0);
        } else if (search.includes('showcase=operators')) {
            this._profile.arenaChips = 560;
            this._profile.unlockedOperators = ['vanguard', 'phantom', 'technomancer'];
            this._profile.equippedOperator = 'technomancer';
            this._armoryOpen = true;
            this._armoryTab = 'operators';
            this._armoryAnim = 1;
            this._modalAnim = 1;
            this._phase = 'title';
            this._sync3D(0);
        } else if (search.includes('showcase=ranks_en')) {
            this._commercialPrefs.locale = 'en';
            this._commercialPrefs.keybindPreset = 'pro';
            this._profile.achievements = ['first_blood', 'aerial_ace', 'parry_master'];
            const tag = this._commercialPrefs.playerTag || 'PLAYER-01';
            LeaderboardStore.submitScore(this.platform, 'afps_endless', tag, 12, 'SS · TECHNO');
            LeaderboardStore.submitScore(this.platform, 'afps_gauntlet', tag, 18.7, 'GOLD');
            this._armoryOpen = true;
            this._armoryTab = 'ranks';
            this._armoryAnim = 1;
            this._modalAnim = 1;
            this._phase = 'title';
            this._sync3D(0);
        } else if (search.includes('showcase=forge_c')) {
            this._selectedMode = 'endless';
            this._settings.showFps = true;
            this._resetVisualPools();
            this._model.startEndlessFloor(6, Math.random, {
                upgrades: this._profile.upgrades,
                operatorId: 'technomancer',
                weaponBranches: { rifle: 'C', smg: 'C', shotgun: 'C', sniper: 'C', launcher: 'C', railgun: 'C' },
                runSeed: 20261204,
            });
            this._model.weapon = 'railgun';
            this._model.forgeDamageBonus = 0.2;
            this._model.px = -0.2;
            this._model.py = 2.6;
            this._model.pz = 10.6;
            this._aimYaw = Math.PI;
            this._aimPitch = 0.02;
            this._model.yaw = Math.PI;
            this._model.pitch = 0.02;
            this._model.stylePoints = 240;
            this._model.styleRank = 'SS';
            if (this._model.forgeStation) {
                this._model.forgeStation.x = -3.8;
                this._model.forgeStation.y = 0;
                this._model.forgeStation.z = 2.6;
                this._model.forgeStation.used = false;
            }
            const fReds = this._model.bots.filter((b) => b.team === 'red');
            for (let ri = 0; ri < fReds.length; ri++) {
                fReds[ri].x = -4.5 + ri * 3.8;
                fReds[ri].y = 3.0;
                fReds[ri].z = -11.5 - (ri % 2) * 2.5;
            }
            this._model.vortexes.push({ id: 9821, x: 2.0, y: 4.8, z: -3.2, life: 5.0, maxLife: 5.0, radius: 6.8, tickTimer: 0.4 });
            this._model.tracers.push({
                id: 9822,
                x1: 0.25,
                y1: 3.9,
                z1: 9.2,
                x2: 2.0,
                y2: 4.8,
                z2: -3.2,
                color: '#F43F5E',
                life: 4.0,
                maxLife: 4.0,
                isWhiteBeam: false,
            });
            this._rebuildStageGeometry();
            this._firstHintTimer = 0;
            this._applyWeaponVisualTint('railgun', true);
            this._phase = 'play';
            this._sync3D(0);
        } else if (search.includes('showcase=inferno')) {
            this._selectedMode = 'endless';
            this._settings.showFps = true;
            this._resetVisualPools();
            this._model.startEndlessFloor(15, Math.random, {
                upgrades: this._profile.upgrades,
                operatorId: 'titan',
                weaponBranches: { rifle: 'C', smg: 'C', shotgun: 'C', sniper: 'C', launcher: 'C', railgun: 'C' },
                runSeed: 0x3377aa,
            });
            this._model.weapon = 'railgun';
            this._model.px = 0.0;
            this._model.py = 3.0;
            this._model.pz = 7.4;
            this._aimYaw = Math.PI;
            this._aimPitch = 0.08;
            this._model.yaw = Math.PI;
            this._model.pitch = 0.08;
            this._model.stylePoints = 275;
            this._model.styleRank = 'SSS';
            for (const bt of this._model.bots) {
                bt.x = bt.id % 2 === 0 ? -11.8 : 11.8;
                bt.y = 3.0;
                bt.z = -14.5;
            }
            if (this._model.boss) {
                this._model.boss.x = 0.0;
                this._model.boss.y = 3.0;
                this._model.boss.z = -5.2;
                this._model.boss.yaw = 0;
                this._model.boss.phase = 2;
                this._model.boss.hp = Math.round(this._model.boss.maxHp * 0.44);
                this._model.boss.shielded = false;
                this._model.boss.orbTimer = 5.0;
                this._model.boss.slamTimer = 5.0;
            }
            this._rebuildStageGeometry();
            this._firstHintTimer = 0;
            this._applyWeaponVisualTint('railgun', true);
            this._phase = 'play';
            this._sync3D(0);
        } else if (search.includes('showcase=weekly_cup')) {
            this._resetVisualPools();
            this._model.startWeeklyCupFloor(3, Math.random, {
                upgrades: this._profile.upgrades,
                operatorId: 'technomancer',
                forceCupIndex: 2, // Overforge Singularity Cup (All Branch C + +45% Vortex!)
                carryWeeklyScore: 5480,
            });
            this._model.weapon = 'sniper';
            this._model.px = 0;
            this._model.py = 3.0;
            this._model.pz = 7.2;
            this._aimYaw = Math.PI;
            this._aimPitch = 0.05;
            this._model.yaw = Math.PI;
            this._model.pitch = 0.05;
            this._model.stylePoints = 220;
            this._model.styleRank = 'SS';
            // Keep bots framed cleanly ahead on the north deck without clipping the lens
            for (let bi = 0; bi < this._model.bots.length; bi++) {
                const bt = this._model.bots[bi];
                bt.x = -5.5 + (bi % 4) * 3.6;
                bt.y = 3.0;
                bt.z = -9.5 - Math.floor(bi / 4) * 3.2;
            }
            this._multiKill.registerKills(3);
            this._multiKill.bannerTimer = 4.6;
            this._dmgArcs.push(0.55, 1.0);
            this._dmgArcs.push(-0.72, 0.85);
            for (const a of this._dmgArcs.arcs) {
                a.life = 4.5;
                a.maxLife = 4.5;
            }
            this._hitMarker = 0.92;
            this._hitMarkerType = 'kill';
            this._rebuildStageGeometry();
            this._firstHintTimer = 0;
            this._applyWeaponVisualTint('sniper', true);
            this._phase = 'play';
            this._sync3D(0);
        } else if (search.includes('showcase=range')) {
            this._resetVisualPools();
            this._model.startFiringRange(Math.random, {
                upgrades: this._profile.upgrades,
                operatorId: 'phantom',
            });
            this._model.toggleRangeOverforge();
            this._model.toggleRangeBossDummy();
            this._model.weapon = 'railgun';
            this._model.setWeaponBranch('railgun', 'C');
            this._model.px = 0.0;
            this._model.py = 0.6;
            this._model.pz = 8.4;
            this._aimYaw = Math.PI;
            this._aimPitch = 0.14;
            this._model.yaw = Math.PI;
            this._model.pitch = 0.14;
            // Seed crisp live 24-bar DPS waveform & TTK sample for immediate Telemetry showcase
            for (let k = 0; k < 20; k++) {
                this._model.dpsMeter.tick(0.25);
                this._model.dpsMeter.recordHit(95 + (k % 5) * 42, { crit: k % 2 === 0, headshot: k % 3 === 0, kill: k === 19 });
            }
            this._model.dpsMeter.recordDummyClear(3.84);
            this._rebuildStageGeometry();
            this._firstHintTimer = 0;
            this._applyWeaponVisualTint('railgun', true);
            this._phase = 'play';
            this._sync3D(0);
        } else if (search.includes('showcase=afps_relics')) {
            this._profile.arenaChips = 640;
            this._profile.unlockedRelics = ['zero_cd_hook', 'aerial_executioner', 'chrono_parry', 'boss_breaker'];
            this._profile.equippedRelics = ['zero_cd_hook', 'boss_breaker'];
            this._armoryOpen = true;
            this._armoryTab = 'relics';
            this._armoryAnim = 1;
            this._modalAnim = 1;
            this._phase = 'title';
            this._sync3D(0);
        } else if (search.includes('showcase=afps_custom')) {
            this._customCfg = createDefaultCustomRun('afps');
            this._profile.codexKills = {
                shield: 14,
                sniper: 9,
                drone: 22,
                rusher: 17,
                boss_omega: 4,
                boss_valkyrie: 3,
                boss_inferno: 2,
                boss_mirage: 1,
            };
            this._armoryOpen = true;
            this._armoryTab = search.includes('codex') ? 'codex' : 'custom';
            this._armoryAnim = 1;
            this._modalAnim = 1;
            this._phase = 'title';
            this._sync3D(0);
        } else if (search.includes('showcase=afps_mirage')) {
            this._resetVisualPools();
            const cfgMirage = createDefaultCustomRun('afps');
            cfgMirage.bossEveryStage = true;
            cfgMirage.lockBranchC = true;
            this._model.startCustomRunFloor(1, cfgMirage, Math.random, {
                upgrades: this._profile.upgrades,
                operatorId: 'technomancer',
                relics: ['zero_cd_hook', 'boss_breaker'],
            });
            this._model.weapon = 'railgun';
            this._model.px = -4.2;
            this._model.py = 3.2;
            this._model.pz = 6.2;
            const aimYaw = Math.atan2(2.6 - -4.2, -5.8 - 6.2);
            this._aimYaw = aimYaw;
            this._aimPitch = 0.08;
            this._model.yaw = aimYaw;
            this._model.pitch = 0.08;
            this._model.stylePoints = 250;
            this._model.styleRank = 'SS';
            for (const bt of this._model.bots) {
                bt.x = bt.id % 2 === 0 ? -12.2 : 12.2;
                bt.y = 3.0;
                bt.z = -16.5;
            }
            if (this._model.boss) {
                this._model.boss.x = 2.6;
                this._model.boss.y = 3.6;
                this._model.boss.z = -5.8;
                this._model.boss.yaw = Math.atan2(-4.2 - 2.6, 6.2 - -5.8);
                this._model.boss.hp = Math.round(this._model.boss.maxHp * 0.72);
                this._model.boss.orbTimer = 8.0;
                this._model.boss.slamTimer = 8.0;
            }
            this._rebuildStageGeometry();
            this._firstHintTimer = 0;
            this._applyWeaponVisualTint('railgun', true);
            this._phase = 'play';
            this._sync3D(0);
        } else if (search.includes('showcase=afps_title_en')) {
            this._commercialPrefs.locale = 'en';
            this._profile.arenaChips = 580;
            this._profile.bestRogueliteStage = 4;
            this._profile.bestStyleRank = 'SS';
            this._selectedMode = 'weekly_cup';
            this._armoryOpen = false;
            this._phase = 'title';
            this._sync3D(0);
        } else if (search.includes('showcase=afps_onboard_en')) {
            this._commercialPrefs.locale = 'en';
            this._profile.tutorialDone = false;
            this._onboarding.reset(false);
            this._onboarding.markDone('grapple');
            this._onboarding.markDone('air_hit');
            this._resetVisualPools();
            this._model.startRogueliteStage(0, Math.random, {
                upgrades: this._profile.upgrades,
                operatorId: 'vanguard',
                relics: ['zero_cd_hook', 'aerial_executioner'],
            });
            this._model.weapon = 'railgun';
            this._model.setWeaponBranch('railgun', 'C');
            this._model.px = -3.4;
            this._model.py = 3.6;
            this._model.pz = 6.0;
            this._model.vx = 14.5;
            this._model.vz = -10.0;
            this._model.overclockTimer = 6.4;
            this._model.stylePoints = 195;
            this._model.styleRank = 'S';
            this._aimYaw = Math.PI - 0.15;
            this._aimPitch = 0.04;
            this._model.yaw = this._aimYaw;
            this._model.pitch = this._aimPitch;
            this._rebuildStageGeometry();
            this._firstHintTimer = 0;
            this._applyWeaponVisualTint('railgun', true);
            this._phase = 'play';
            this._sync3D(0);
        } else if (search.includes('showcase=afps_mod_en')) {
            this._commercialPrefs.locale = 'en';
            this._model.startRogueliteStage(1, Math.random, { upgrades: this._profile.upgrades });
            this._model.pendingModDraft = [AFPS_MODS[0], AFPS_MODS[1], AFPS_MODS[4]];
            this._modalAnim = 1;
            this._phase = 'mod_draft';
            this._sync3D(0);
        } else if (search.includes('showcase=afps_pass')) {
            if (search.includes('lang=en') || search.includes('afps_pass_en')) {
                this._commercialPrefs.locale = 'en';
            }
            this._profile.arenaChips = 740;
            const spShow = this._getSeasonState();
            spShow.xp = 760;
            spShow.claimedTiers = [1, 2, 3, 4];
            spShow.unlockedTitles = ['none', 'ghostchaser', 'neon_vanguard'];
            spShow.equippedTitleId = 'neon_vanguard';
            spShow.ghostEnabled = true;
            spShow.ghostSource = 'dev';
            const bts = getDailyBounties('afps');
            spShow.bountyProgress[bts[0].id] = bts[0].target;
            spShow.bountyProgress[bts[1].id] = Math.max(1, Math.floor(bts[1].target * 0.65));
            spShow.bountyProgress[bts[2].id] = Math.max(1, Math.floor(bts[2].target * 0.35));
            this._seasonPassPage = 1; // Showcase T6..T10 with ready CLAIM cards!
            this._armoryOpen = true;
            this._armoryTab = 'pass';
            this._armoryAnim = 1;
            this._modalAnim = 1;
            this._phase = 'title';
            this._sync3D(0);
        } else if (search.includes('showcase=afps_ghost')) {
            if (search.includes('lang=en')) this._commercialPrefs.locale = 'en';
            this._profile.tutorialDone = true;
            this._onboarding.reset(true);
            const spShow = this._getSeasonState();
            spShow.ghostEnabled = true;
            spShow.ghostSource = 'dev';
            this._resetVisualPools();
            this._model.startRogueliteStage(0, Math.random, {
                upgrades: this._profile.upgrades,
                operatorId: 'vanguard',
                relics: ['zero_cd_hook', 'aerial_executioner'],
            });
            this._model.weapon = 'railgun';
            this._model.setWeaponBranch('railgun', 'C');
            const devG = createDevParGhost('afps');
            this._socialGhostPlay.load(devG);
            this._socialGhostElapsed = 7.4; // Right as DEV ACE vaults over the yellow ramp!
            this._socialGhostLabel = devG.label;
            this._model.px = -1.6;
            this._model.py = 2.0;
            this._model.pz = 8.4;
            const gpAim = this._socialGhostPlay.sampleAt(this._socialGhostElapsed);
            this._aimYaw = Math.atan2(gpAim.x - this._model.px, gpAim.z - this._model.pz);
            this._aimPitch = 0.14;
            this._model.yaw = this._aimYaw;
            this._model.pitch = this._aimPitch;
            this._model.stylePoints = 215;
            this._model.styleRank = 'S';
            this._rebuildStageGeometry();
            this._firstHintTimer = 0;
            this._applyWeaponVisualTint('railgun', true);
            this._phase = 'play';
            this._sync3D(0);
        } else if (search.includes('showcase=afps_citadel')) {
            if (search.includes('lang=en')) this._commercialPrefs.locale = 'en';
            this._profile.tutorialDone = true;
            this._onboarding.reset(true);
            this._profile.unlockedOperators = ['vanguard', 'phantom', 'titan', 'technomancer', 'eclipse'];
            this._profile.equippedOperator = 'eclipse';
            this._resetVisualPools();
            this._model.startTrueEndingProtocol(Math.random, {
                upgrades: this._profile.upgrades,
                operatorId: 'eclipse',
                relics: ['zero_cd_hook', 'boss_breaker'],
                collectedIntel: ['afps_tape_1', 'afps_tape_2', 'afps_tape_3'],
            });
            this._model.weapon = 'railgun';
            this._model.setWeaponBranch('railgun', 'C');
            this._model.px = -1.8;
            this._model.py = 4.2;
            this._model.pz = 7.8;
            const bAimYaw = Math.atan2(2.8 - -1.8, -10.0 - 7.8);
            this._aimYaw = bAimYaw;
            this._aimPitch = 0.06;
            this._model.yaw = bAimYaw;
            this._model.pitch = 0.06;
            this._model.stylePoints = 270;
            this._model.styleRank = 'SS';
            if (this._model.boss) {
                this._model.boss.x = 3.2;
                this._model.boss.y = 4.8;
                this._model.boss.z = -10.0;
                this._model.boss.hp = Math.round(this._model.boss.maxHp * 0.78);
                this._model.boss.orbTimer = 8;
                this._model.boss.slamTimer = 8;
            }
            if (this._model.intelTape) {
                this._model.intelTape.x = -0.8;
                this._model.intelTape.y = 3.1;
                this._model.intelTape.z = -0.5;
            }
            this._triggerBriefing(6);
            this._briefingTimer = 99;
            this._rebuildStageGeometry();
            this._firstHintTimer = 0;
            this._applyWeaponVisualTint('railgun', true);
            this._phase = 'play';
            this._sync3D(0);
        } else if (search.includes('showcase=afps_event')) {
            if (search.includes('lang=en')) this._commercialPrefs.locale = 'en';
            this._model.startRogueliteStage(2, Math.random, { upgrades: this._profile.upgrades, operatorId: 'eclipse' });
            this._activeEvent = pickEncounterEvent('afps', 0);
            this._modalAnim = 1;
            this._phase = 'event';
            this._sync3D(0);
        } else if (search.includes('showcase=afps_intel')) {
            if (search.includes('lang=en')) this._commercialPrefs.locale = 'en';
            this._profile.arenaChips = 920;
            this._profile.bestRogueliteStage = 6;
            this._profile.collectedIntel = ['afps_tape_1', 'afps_tape_2', 'afps_tape_3', 'afps_tape_4', 'afps_tape_5'];
            this._profile.unlockedOperators = ['vanguard', 'phantom', 'titan', 'technomancer', 'eclipse'];
            this._profile.equippedOperator = 'eclipse';
            this._codexSubMode = 'intel';
            this._armoryOpen = true;
            this._armoryTab = search.includes('ops=1') ? 'operators' : 'codex';
            this._armoryAnim = 1;
            this._modalAnim = 1;
            this._phase = 'title';
            this._sync3D(0);
        }

        Laya.stage.on(Laya.Event.MOUSE_MOVE, this, this._onStageMove);
        Laya.stage.on(Laya.Event.MOUSE_DOWN, this, this._onStageDown);
        Laya.stage.on(Laya.Event.MOUSE_UP, this, this._onStageUp);

        this._onKeyDown = (e: KeyboardEvent) => {
            this._unlockAudio();
            const kb = KEYBIND_PRESETS[this._commercialPrefs.keybindPreset] ?? KEYBIND_PRESETS.standard;
            if (e.code === kb.up) this._keys.w = true;
            if (e.code === kb.down) this._keys.s = true;
            if (e.code === kb.left) this._keys.a = true;
            if (e.code === kb.right) this._keys.d = true;
            if (e.code === 'ArrowLeft') this._keys.left = true;
            if (e.code === 'ArrowRight') this._keys.right = true;
            if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this._adsHeld = true;
            if (this._phase === 'mod_draft' && this._model.pendingModDraft) {
                if (e.code === 'Digit1') this._pickModIndex(0);
                if (e.code === 'Digit2') this._pickModIndex(1);
                if (e.code === 'Digit3') this._pickModIndex(2);
                this._requestPointerLockIfPlaying();
                return;
            }
            if (this._phase === 'event' && this._activeEvent) {
                if (e.code === 'Digit1') this._pickEncounterChoice(0);
                if (e.code === 'Digit2') this._pickEncounterChoice(1);
                if (e.code === 'Digit3') this._pickEncounterChoice(2);
                this._requestPointerLockIfPlaying();
                return;
            }
            if (e.code === 'Tab' && this._briefingTimer > 0) {
                this._briefingTimer = 0;
            }
            if (e.code === 'Space') {
                e.preventDefault();
                if (this._phase === 'title' || this._phase === 'result') {
                    this._armoryOpen = false;
                    this._startSelectedMode();
                    this._requestPointerLockIfPlaying();
                    return;
                }
                if (!this._jumpHeld) this._jumpQueued = true;
                this._jumpHeld = true;
            }
            if (e.code === 'KeyT' && kb.branch !== 'KeyT' && this._phase === 'play' && (this._model.mode === 'gauntlet' || this._model.mode === 'daily_gauntlet')) {
                this._startSelectedMode();
                return;
            }
            if (e.code === kb.grapple) {
                if (!this._grappleHeld) this._grappleQueued = true;
                this._grappleHeld = true;
            }
            const droneKey = kb.grapple === 'KeyQ' ? 'KeyE' : 'KeyQ';
            const reloadKey = kb.grapple === 'KeyR' ? 'KeyW' : 'KeyR';
            if (e.code === droneKey) this._droneQueued = true;
            if (e.code === reloadKey) this._reloadQueued = true;
            if (e.code === 'KeyG') this._grenadeQueued = true;
            if (e.code === 'KeyV') this._meleeQueued = true;
            if ((e.code === kb.branch || e.code === 'KeyB') && this._phase === 'play') this._branchToggleQueued = true;
            if (e.code === kb.slide || e.code === 'KeyC' || e.code === 'ControlLeft') {
                if (!this._slideHeld) this._slideQueued = true;
                this._slideHeld = true;
            }
            if (e.code === 'Digit1') this._selectWeapon('rifle', 0);
            if (e.code === 'Digit2') this._selectWeapon('smg', 1);
            if (e.code === 'Digit3') this._selectWeapon('shotgun', 2);
            if (e.code === 'Digit4') this._selectWeapon('sniper', 3);
            if (e.code === 'Digit5') this._selectWeapon('launcher', 4);
            if (e.code === 'Digit6') this._selectWeapon('railgun', 5);
            if (e.code === 'KeyH' && this._phase === 'play') {
                this._showDpsHud = !this._showDpsHud;
                this._uiSfx.playClickPop(this._showDpsHud ? 1.2 : 0.92);
                return;
            }
            if (this._phase === 'play' && this._model.mode === 'range') {
                if (e.code === 'F1') {
                    e.preventDefault();
                    this._handleRangeAction('rng_op');
                    return;
                }
                if (e.code === 'F2') {
                    e.preventDefault();
                    this._handleRangeAction('rng_forge');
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
                else if (this._phase === 'play' && (e.code === 'KeyP' || !this._pointerLocked)) this._setPhase('pause');
                else if (this._phase === 'pause') {
                    this._setPhase('play');
                    if (!this._touchMode) this._requestPointerLock();
                }
            }
        };
        this._onKeyUp = (e: KeyboardEvent) => {
            const kb = KEYBIND_PRESETS[this._commercialPrefs.keybindPreset] ?? KEYBIND_PRESETS.standard;
            if (e.code === kb.up) this._keys.w = false;
            if (e.code === kb.down) this._keys.s = false;
            if (e.code === kb.left) this._keys.a = false;
            if (e.code === kb.right) this._keys.d = false;
            if (e.code === 'ArrowLeft') this._keys.left = false;
            if (e.code === 'ArrowRight') this._keys.right = false;
            if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this._adsHeld = false;
            if (e.code === 'Space') this._jumpHeld = false;
            if (e.code === kb.grapple) this._grappleHeld = false;
            if (e.code === kb.slide || e.code === 'KeyC' || e.code === 'ControlLeft') this._slideHeld = false;
        };
        this._onWinMouseMove = (e: MouseEvent) => {
            if (this._phase !== 'play' || !this._pointerLocked) return;
            const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
            if (this._ptrLockDiscardEvents > 0 || nowMs - this._ptrLockAcquireMs < 40) {
                if (this._ptrLockDiscardEvents > 0) this._ptrLockDiscardEvents--;
                return;
            }
            const sens = this._settings.mouseSens;
            // Clamp per-event mouse delta to +-120px to prevent Chromium focus/warp spikes!
            const dx = Math.max(-120, Math.min(120, e.movementX || 0));
            const dy = Math.max(-120, Math.min(120, e.movementY || 0));
            this._aimYaw -= dx * 0.0025 * sens;
            this._aimPitch = Math.max(-1.38, Math.min(1.38, this._aimPitch - dy * 0.0023 * sens));
        };
        this._onWinPointerDown = () => {
            this._unlockAudio();
        };
        this._onWinMouseDown = (e: MouseEvent) => {
            this._unlockAudio();
            if (e.button === 2 && this._phase === 'play') {
                this._grappleQueued = true;
                this._grappleHeld = true;
                this._firstHintTimer = Math.min(this._firstHintTimer, 1.2);
            }
        };
        this._onWinMouseUp = (e: MouseEvent) => {
            if (e.button === 2) this._grappleHeld = false;
            else this._mouseDown = false;
        };
        this._onWinWheel = (e: WheelEvent) => {
            if (this._phase !== 'play' || Math.abs(e.deltaY) < 4) return;
            const curIdx = FPS_WEAPON_ORDER.indexOf(this._model.weapon);
            const nextIdx = (curIdx + (e.deltaY > 0 ? 1 : -1) + FPS_WEAPON_ORDER.length) % FPS_WEAPON_ORDER.length;
            this._selectWeapon(FPS_WEAPON_ORDER[nextIdx], nextIdx);
        };
        this._onCtxMenu = (e: MouseEvent) => e.preventDefault();
        this._onPointerLockChange = () => {
            const wasLocked = this._pointerLocked;
            this._pointerLocked = typeof document !== 'undefined' && Boolean(document.pointerLockElement);
            if (!wasLocked && this._pointerLocked) {
                this._ptrLockDiscardEvents = 2;
                this._ptrLockAcquireMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
            }
            if (wasLocked && !this._pointerLocked && this._phase === 'play') {
                this._setPhase('pause');
            }
        };
        this._onWinBlur = () => {
            this._keys.w = false;
            this._keys.s = false;
            this._keys.a = false;
            this._keys.d = false;
            this._keys.left = false;
            this._keys.right = false;
            this._mouseDown = false;
            this._adsHeld = false;
            this._grappleHeld = false;
            this._jumpHeld = false;
            this._slideHeld = false;
            this._joyActive = false;
            this._joyTouchId = -1;
            this._lookTouchId = -1;
            this._fireTouchId = -1;
            this._grappleTouchId = -1;
            this._jumpTouchId = -1;
            this._parryTouchId = -1;
            this._slideTouchId = -1;
            this._adsTouchId = -1;
            this._joyMoveX = 0;
            this._joyMoveY = 0;
            this._touchFireHeld = false;
            this._touchAdsHeld = false;
            this._slideHeld = false;
        };
        this._onTouchStart = (e: TouchEvent) => {
            this._unlockAudio();
            this._touchMode = true;
            if (this._phase !== 'play') return;
            for (let i = 0; i < e.changedTouches.length; i++) {
                const t = e.changedTouches[i];
                const pt = this._touchToVirtual(t);
                // Right-thumb primary Fire pad (76x76 at W-92, H-178)
                if (Math.hypot(pt.x - (W - 92), pt.y - (H - 178)) <= 44) {
                    this._fireTouchId = t.identifier;
                    this._touchFireHeld = true;
                    continue;
                }
                // Right-thumb Grapple pad (60x60 at W-186, H-150)
                if (Math.hypot(pt.x - (W - 186), pt.y - (H - 150)) <= 35) {
                    this._grappleTouchId = t.identifier;
                    this._grappleQueued = true;
                    this._grappleHeld = true;
                    continue;
                }
                // Right-thumb Jump pad (58x58 at W-186, H-226)
                if (Math.hypot(pt.x - (W - 186), pt.y - (H - 226)) <= 34) {
                    this._jumpTouchId = t.identifier;
                    this._jumpQueued = true;
                    this._jumpHeld = true;
                    continue;
                }
                // Right-thumb Parry / Melee [V] pad (58x58 at W-92, H-266)
                if (Math.hypot(pt.x - (W - 92), pt.y - (H - 266)) <= 34) {
                    this._parryTouchId = t.identifier;
                    this._meleeQueued = true;
                    continue;
                }
                // Right-thumb Slide / Dive-Slam [C] pad (58x58 at W-260, H-158)
                if (Math.hypot(pt.x - (W - 260), pt.y - (H - 158)) <= 34) {
                    this._slideTouchId = t.identifier;
                    this._slideQueued = true;
                    this._slideHeld = true;
                    continue;
                }
                // Right-thumb Air-Slow [ADS] pad (58x58 at W-260, H-234)
                if (Math.hypot(pt.x - (W - 260), pt.y - (H - 234)) <= 34) {
                    this._adsTouchId = t.identifier;
                    this._touchAdsHeld = true;
                    continue;
                }
                const uiHit = this._hitTestUi(pt.x, pt.y);
                if (uiHit) {
                    this._lastTouchUiMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
                    if (uiHit === 'tac_q') {
                        this._droneQueued = true;
                        this._ui.triggerPop('tac_q', TAC_Q_CX, TAC_CY, '#22D3EE', 34);
                    } else if (uiHit === 'tac_g') {
                        this._grenadeQueued = true;
                        this._ui.triggerPop('tac_g', TAC_G_CX, TAC_CY, '#A3E635', 34);
                    } else if (uiHit === 'tac_v') {
                        this._meleeQueued = true;
                        this._ui.triggerPop('tac_v', TAC_V_CX, TAC_CY, '#3B82F6', 34);
                    } else if (uiHit === 'branch_btn') {
                        this._branchToggleQueued = true;
                        this._uiSfx.playClickPop(1.22);
                    } else if (uiHit === 'pause_btn') {
                        this._ui.triggerPop('pause_btn', PAUSE_CX, PAUSE_CY, '#FACC15', 36);
                        this._uiSfx.playClickPop(0.9);
                        this._setPhase('pause');
                    } else if (uiHit === 'sound_btn') {
                        this._sfx.muted = !this._sfx.muted;
                        this._uiSfx.muted = this._sfx.muted;
                        this._ui.triggerPop('sound_btn', SOUND_CX, SOUND_CY, '#38BDF8', 36);
                        if (this._sfx.muted) {
                            this._sfx.cancelReload();
                            this._sfx.updateSpeedWind(0, false, false, false);
                            this._sfx.setBgmState('muted');
                        } else {
                            this._unlockAudio();
                            this._uiSfx.playClickPop(1.2);
                        }
                    } else if (uiHit.startsWith('wep_')) {
                        const wIdx = parseInt(uiHit.slice(4), 10);
                        if (wIdx >= 0 && wIdx < FPS_WEAPON_ORDER.length) {
                            this._selectWeapon(FPS_WEAPON_ORDER[wIdx], wIdx);
                        }
                    }
                    continue;
                }
                if (!this._joyActive && pt.x < W * 0.46) {
                    this._joyActive = true;
                    this._joyTouchId = t.identifier;
                    this._joyOriginX = pt.x;
                    this._joyOriginY = pt.y;
                    this._joyCurX = pt.x;
                    this._joyCurY = pt.y;
                    this._joyMoveX = 0;
                    this._joyMoveY = 0;
                } else if (this._lookTouchId < 0 && pt.x >= W * 0.46) {
                    this._lookTouchId = t.identifier;
                    this._lookLastX = pt.x;
                    this._lookLastY = pt.y;
                }
            }
        };
        this._onTouchMove = (e: TouchEvent) => {
            for (let i = 0; i < e.changedTouches.length; i++) {
                const t = e.changedTouches[i];
                const pt = this._touchToVirtual(t);
                if (this._joyActive && t.identifier === this._joyTouchId) {
                    const dx = pt.x - this._joyOriginX;
                    const dy = pt.y - this._joyOriginY;
                    const dist = Math.hypot(dx, dy);
                    const maxR = 54;
                    const clamped = Math.min(maxR, dist);
                    this._joyCurX = this._joyOriginX + (dist > 0.01 ? (dx / dist) * clamped : 0);
                    this._joyCurY = this._joyOriginY + (dist > 0.01 ? (dy / dist) * clamped : 0);
                    this._joyMoveX = dist > 6 ? (dx / dist) * (clamped / maxR) : 0;
                    this._joyMoveY = dist > 6 ? (dy / dist) * (clamped / maxR) : 0;
                } else if (t.identifier === this._lookTouchId) {
                    const dx = pt.x - this._lookLastX;
                    const dy = pt.y - this._lookLastY;
                    this._lookLastX = pt.x;
                    this._lookLastY = pt.y;
                    this._aimYaw -= dx * 0.0065;
                    this._aimPitch = Math.max(-1.38, Math.min(1.38, this._aimPitch - dy * 0.0055));
                }
            }
        };
        this._onTouchEnd = (e: TouchEvent) => {
            for (let i = 0; i < e.changedTouches.length; i++) {
                const id = e.changedTouches[i].identifier;
                if (id === this._joyTouchId) {
                    this._joyActive = false;
                    this._joyTouchId = -1;
                    this._joyMoveX = 0;
                    this._joyMoveY = 0;
                }
                if (id === this._lookTouchId) {
                    this._lookTouchId = -1;
                }
                if (id === this._fireTouchId) {
                    this._fireTouchId = -1;
                    this._touchFireHeld = false;
                }
                if (id === this._grappleTouchId) {
                    this._grappleTouchId = -1;
                    this._grappleHeld = false;
                }
                if (id === this._jumpTouchId) {
                    this._jumpTouchId = -1;
                    this._jumpHeld = false;
                }
                if (id === this._parryTouchId) {
                    this._parryTouchId = -1;
                }
                if (id === this._slideTouchId) {
                    this._slideTouchId = -1;
                    this._slideHeld = false;
                }
                if (id === this._adsTouchId) {
                    this._adsTouchId = -1;
                    this._touchAdsHeld = false;
                }
            }
            if (e.touches.length === 0) {
                this._fireTouchId = -1;
                this._grappleTouchId = -1;
                this._jumpTouchId = -1;
                this._parryTouchId = -1;
                this._slideTouchId = -1;
                this._adsTouchId = -1;
                this._touchFireHeld = false;
                this._grappleHeld = false;
                this._jumpHeld = false;
                this._slideHeld = false;
                this._touchAdsHeld = false;
            }
        };

        if (typeof window !== 'undefined') {
            window.addEventListener('keydown', this._onKeyDown);
            window.addEventListener('keyup', this._onKeyUp);
            window.addEventListener('pointerdown', this._onWinPointerDown, { passive: true });
            window.addEventListener('mousemove', this._onWinMouseMove);
            window.addEventListener('mousedown', this._onWinMouseDown);
            window.addEventListener('mouseup', this._onWinMouseUp);
            window.addEventListener('wheel', this._onWinWheel, { passive: true });
            window.addEventListener('contextmenu', this._onCtxMenu);
            window.addEventListener('blur', this._onWinBlur);
            window.addEventListener('touchstart', this._onTouchStart, { passive: true });
            window.addEventListener('touchmove', this._onTouchMove, { passive: true });
            window.addEventListener('touchend', this._onTouchEnd, { passive: true });
            window.addEventListener('touchcancel', this._onTouchEnd, { passive: true });
            document.addEventListener('pointerlockchange', this._onPointerLockChange);
        }

        this.loop.register({ update: (dt: number) => this._onFrame(dt) });
    }

    protected override onStart(): void {
        this._sfx.setBgmState(this._resolveBgmState());
        this._renderHud();
    }

    protected override onDispose(): void {
        Laya.stage.off(Laya.Event.MOUSE_MOVE, this, this._onStageMove);
        Laya.stage.off(Laya.Event.MOUSE_DOWN, this, this._onStageDown);
        Laya.stage.off(Laya.Event.MOUSE_UP, this, this._onStageUp);
        if (typeof window !== 'undefined') {
            window.removeEventListener('keydown', this._onKeyDown);
            window.removeEventListener('keyup', this._onKeyUp);
            window.removeEventListener('pointerdown', this._onWinPointerDown);
            window.removeEventListener('mousemove', this._onWinMouseMove);
            window.removeEventListener('mousedown', this._onWinMouseDown);
            window.removeEventListener('mouseup', this._onWinMouseUp);
            window.removeEventListener('wheel', this._onWinWheel);
            window.removeEventListener('contextmenu', this._onCtxMenu);
            window.removeEventListener('blur', this._onWinBlur);
            window.removeEventListener('touchstart', this._onTouchStart);
            window.removeEventListener('touchmove', this._onTouchMove);
            window.removeEventListener('touchend', this._onTouchEnd);
            window.removeEventListener('touchcancel', this._onTouchEnd);
            document.removeEventListener('pointerlockchange', this._onPointerLockChange);
        }
        this._bgm.enabled = false;
        this._sfx.dispose();
        this._scene?.destroy(true);
        for (let i = 0; i < this._procTextures.length; i++) {
            try {
                this._procTextures[i].destroy();
            } catch {}
        }
        this._procTextures.length = 0;
        this._texHollowRing = null;
        this._vp?.dispose();
    }

    // ==================== Armory Profile Persistence ====================

    private _saveProfile(): void {
        ProfileStore.save(this.platform, AFPS_PROFILE_KEY, AFPS_PROFILE_VERSION, this._profile);
        this._commercialPrefs.lastCloudSyncIso = this._bridge.syncCloudSave(AFPS_PROFILE_KEY, JSON.stringify(this._profile));
        CommercialPrefsStore.save(this.platform, this._commercialPrefs);
    }

    private _getSeasonState(): SeasonPassState {
        if (!this._profile.seasonPass) {
            this._profile.seasonPass = normalizeSeasonState(null);
        } else {
            this._profile.seasonPass = normalizeSeasonState(this._profile.seasonPass);
        }
        return this._profile.seasonPass;
    }

    private _advanceSeasonBounty(kind: 'kills' | 'aerial_or_crit' | 'parry_or_rescue' | 'boss_clear' | 'ghost_race' | 'style_or_combo', amount = 1): void {
        const sp = this._getSeasonState();
        const newly = advanceDailyBounty('afps', sp, kind, amount);
        if (newly.length > 0) {
            const loc = this._commercialPrefs.locale;
            const b = newly[0];
            this._showBanner(
                tLoc(loc, `✦ 每日悬赏完成 · ${b.titleZh} (+${b.xpReward} XP)`, `✦ BOUNTY READY · ${b.titleEn} (+${b.xpReward} XP)`),
                '#FACC15'
            );
            this._sfx.playStyleRankUp(4);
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
            this._settings.ghostEnabled = sp.ghostEnabled;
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
            const code = sp.pbGhostCode || encodeGhostCode(createDevParGhost('afps'));
            if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(code).catch(() => {});
            }
            this._passToast = tLoc(loc, `已复制幽灵码 (${code.length}B)`, `COPIED GHOST CODE (${code.length}B)`);
            this._ui.triggerPop('pass_ghost_copy', cx, cy, '#4ADE80', 44);
            this._uiSfx.playClickPop(1.26);
        } else if (action === 'ghost_import') {
            const sample = encodeGhostCode(createDevParGhost('afps'));
            const pasted = typeof window !== 'undefined' && typeof window.prompt === 'function'
                ? window.prompt(tLoc(loc, '粘贴好友幽灵竞速码 (GH-AFPS-...):', 'Paste Friend Ghost Code (GH-AFPS-...):'), sp.friendGhostCode || sample)
                : sample;
            if (pasted) {
                const dec = decodeGhostCode(pasted);
                if (dec && dec.game === 'afps') {
                    sp.friendGhostCode = pasted.trim();
                    sp.ghostSource = 'friend';
                    sp.ghostEnabled = true;
                    this._saveProfile();
                    this._passToast = tLoc(loc, `已载入好友幽灵: ${dec.label} (${dec.totalSec.toFixed(1)}s)`, `LOADED FRIEND GHOST: ${dec.label} (${dec.totalSec.toFixed(1)}s)`);
                    this._uiSfx.playStarPop(2);
                } else {
                    this._passToast = tLoc(loc, '幽灵码无效 (需 GH-AFPS-...)', 'INVALID GHOST CODE (GH-AFPS-...)');
                    this._uiSfx.playReject();
                }
            }
        } else if (action.startsWith('tier_')) {
            const tier = parseInt(action.slice(5), 10);
            const res = claimSeasonTier(sp, tier);
            if (res.ok) {
                this._profile.arenaChips += res.credits;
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
            const res = claimDailyBounty('afps', sp, bid);
            if (res.ok) {
                this._profile.arenaChips += res.credits;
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

    private _selectOrBuyOperator(id: AfpsOperatorId, cx: number, cy: number): void {
        const spec = AFPS_OPERATORS.find((o) => o.id === id);
        if (!spec) return;
        if (!Array.isArray(this._profile.unlockedOperators)) this._profile.unlockedOperators = ['vanguard'];
        if (this._profile.unlockedOperators.includes(id)) {
            this._profile.equippedOperator = id;
            this._model.operatorId = id;
            this._saveProfile();
            this._ui.triggerPop(`op_${id}`, cx, cy, spec.color, 44);
            this._uiSfx.playClickPop(1.22);
            return;
        }
        if (this._profile.arenaChips >= spec.cost) {
            this._profile.arenaChips -= spec.cost;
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

    private _bankStageOrMatchReward(): void {
        if (this._rewardBanked) return;
        this._rewardBanked = true;
        const m = this._model;
        const reward = m.computeRewardChips();
        this._runEarnedChips += reward;
        this._lastRewardChips = this._runEarnedChips;
        this._profile.arenaChips += reward;
        this._profile.totalElims += m.playerKills;

        const order: AfpsStyleRankId[] = ['D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];
        if (order.indexOf(m.bestStyleRank) > order.indexOf(this._profile.bestStyleRank)) {
            this._profile.bestStyleRank = m.bestStyleRank;
        }
        if (m.mode === 'roguelite' && m.stageCleared && m.stageIndex + 1 > this._profile.bestRogueliteStage) {
            this._profile.bestRogueliteStage = m.stageIndex + 1;
        }
        if (m.mode === 'endless' && m.endlessFloor > (this._profile.bestEndlessFloor ?? 0)) {
            this._profile.bestEndlessFloor = m.endlessFloor;
        }
        if (m.mode === 'endless') {
            LeaderboardStore.submitScore(
                this.platform,
                'afps_endless',
                this._commercialPrefs.playerTag,
                m.endlessFloor,
                `${m.bestStyleRank} · ${m.getOperatorSpec().nameEn}`
            );
            this._bridge.submitLeaderboard('afps_endless', m.endlessFloor);
        } else if (m.mode === 'weekly_cup' && m.weeklyCup && m.weeklyWeekKey) {
            const medalRank: WeeklyMedalRank = m.weeklyMedal;
            const mInfo = formatWeeklyMedalLabel(medalRank, 'zh');
            if (!this._profile.weeklyBestScore) this._profile.weeklyBestScore = {};
            if (!this._profile.weeklyBestMedal) this._profile.weeklyBestMedal = {};
            const prevBest = this._profile.weeklyBestScore[m.weeklyWeekKey] ?? 0;
            if (m.weeklyScore > prevBest) {
                this._profile.weeklyBestScore[m.weeklyWeekKey] = m.weeklyScore;
                this._profile.weeklyBestMedal[m.weeklyWeekKey] = medalRank;
            }
            LeaderboardStore.submitScore(
                this.platform,
                'afps_weekly',
                this._commercialPrefs.playerTag,
                m.weeklyScore,
                `${mInfo.label} · ${m.getOperatorSpec().nameEn}`
            );
            this._bridge.submitLeaderboard('afps_weekly', m.weeklyScore);
        }
        this._newGauntletRecord = false;
        if (m.mode === 'gauntlet' && m.stageCleared) {
            LeaderboardStore.submitScore(
                this.platform,
                'afps_gauntlet',
                this._commercialPrefs.playerTag,
                m.gauntletElapsedSec,
                (m.gauntletMedal ?? 'bronze').toUpperCase()
            );
            this._bridge.submitLeaderboard('afps_gauntlet', m.gauntletElapsedSec);
            if (this._profile.bestGauntletSec === null || m.gauntletElapsedSec < this._profile.bestGauntletSec) {
                this._profile.bestGauntletSec = Number(m.gauntletElapsedSec.toFixed(2));
                this._profile.bestGauntletGhost = this._ghostRecorder.finalize(m.gauntletElapsedSec, 'PB GHOST');
                this._newGauntletRecord = true;
            }
        } else if (m.mode === 'daily_gauntlet' && m.stageCleared && m.dailyDateKey) {
            const prev = this._profile.dailyBestSec?.[m.dailyDateKey];
            if (prev === undefined || m.gauntletElapsedSec < prev) {
                if (!this._profile.dailyBestSec) this._profile.dailyBestSec = {};
                if (!this._profile.dailyBestGhosts) this._profile.dailyBestGhosts = {};
                this._profile.dailyBestSec[m.dailyDateKey] = Number(m.gauntletElapsedSec.toFixed(2));
                this._profile.dailyBestGhosts[m.dailyDateKey] = this._ghostRecorder.finalize(m.gauntletElapsedSec, 'DAILY PB');
                this._newGauntletRecord = true;
            }
        }
        if (m.mode === 'daily_gauntlet' && m.stageCleared) {
            this._unlockAchievement('daily_runner');
        }
        if (this._profile.totalElims >= 10) {
            this._unlockAchievement('first_blood');
        }
        if (m.trueEndingMode && m.stageCleared) {
            if (!this._profile.trueEndingCleared) {
                this._profile.trueEndingCleared = true;
                this._profile.arenaChips += TRUE_ENDING_REWARD_CREDITS;
                this._runEarnedChips += TRUE_ENDING_REWARD_CREDITS;
                this._lastRewardChips = this._runEarnedChips;
            }
        }
        // Stage 12: Grant S1 Season Pass XP, advance Ghost Race bounty & archive PB Shareable Ghost Code!
        const sp = this._getSeasonState();
        const xpGain = Math.min(140, 35 + m.playerKills * 4 + (m.stageCleared ? 30 : 0) + (m.boss && !m.boss.alive ? 35 : 0));
        grantSeasonXp(sp, xpGain);
        if (sp.ghostEnabled && this._socialGhostPlay.recording) {
            advanceDailyBounty('afps', sp, 'ghost_race', 1);
        }
        if (m.stageCleared && this._socialGhostRec.getSampleCount() >= 8) {
            const rec = this._socialGhostRec.finalize(this._commercialPrefs.playerTag || 'PLAYER PB', Math.max(m.weeklyScore, m.playerKills * 120));
            if (sp.pbGhostSec <= 0 || rec.totalSec < sp.pbGhostSec) {
                sp.pbGhostSec = rec.totalSec;
                sp.pbGhostCode = encodeGhostCode(rec);
            }
        }
        this._saveProfile();
    }

    private _triggerBriefing(stageIdx: number): void {
        this._activeBriefing = getBriefingForStage('afps', stageIdx);
        this._briefingTimer = 5.2;
    }

    private _collectIntelTape(tapeId: string): void {
        if (!Array.isArray(this._profile.collectedIntel)) this._profile.collectedIntel = [];
        if (this._profile.collectedIntel.includes(tapeId)) return;
        const spec = AFPS_INTEL_TAPES.find((t) => t.id === tapeId);
        if (!spec) return;
        this._profile.collectedIntel.push(tapeId);
        this._profile.arenaChips += spec.rewardCredits;
        const loc = this._commercialPrefs.locale;
        this._showBanner(
            tLoc(loc, `📼 解密机密档案 ${spec.code} · ${spec.titleZh} (+${spec.rewardCredits}c)`, `📼 INTEL DECRYPTED ${spec.code} · ${spec.titleEn} (+${spec.rewardCredits}c)`),
            '#FACC15'
        );
        this._sfx.playStyleRankUp(5);
        this._saveProfile();
    }

    private _startTrueEndingRun(): void {
        this._unlockAudio();
        this._armoryOpen = false;
        this._rewardBanked = false;
        this._runEarnedChips = 0;
        this._lastRewardChips = 0;
        this._firstHintTimer = 0;
        this._yankTetherTimer = 0;
        this._yankTargetBotId = -1;
        this._airKillPop = 0;
        this._grappleLatchGold = false;
        this._sfx.cancelReload();
        this._multiKill.reset();
        this._dmgArcs.reset();
        this._resetVisualPools();
        const savedBranches = (this._profile.weaponBranches ?? {}) as Partial<Record<FpsWeaponId, FpsBranchSlot>>;
        const opId = this._profile.equippedOperator ?? 'vanguard';
        const relics = this._profile.equippedRelics ?? ['zero_cd_hook'];
        this._model.startTrueEndingProtocol(Math.random, {
            upgrades: this._profile.upgrades,
            weaponBranches: savedBranches,
            operatorId: opId,
            relics,
            collectedIntel: this._profile.collectedIntel ?? [],
        });
        this._aimYaw = Math.PI;
        this._aimPitch = 0.08;
        this._prevViewYaw = Math.PI;
        this._prevViewPitch = 0.08;
        this._hpTrail = 1;
        this._applyWeaponVisualTint(this._model.weapon, true);
        this._rebuildStageGeometry();
        this._triggerBriefing(6);
        this._showBanner(tLoc(this._commercialPrefs.locale, '✦ 真结局协议 · 日蚀浮空圣殿', '✦ TRUE ENDING · ECLIPSE CITADEL'), '#E879F9');
        this._sync3D(0);
        this._setPhase('play');
    }

    private _pickEncounterChoice(idx: number): void {
        const ev = this._activeEvent;
        if (!ev || idx < 0 || idx >= ev.choices.length) return;
        const ch = ev.choices[idx];
        this._model.applyEncounterEffect(ch.effect);
        if (ch.effect.creditsDelta) this._profile.arenaChips += ch.effect.creditsDelta;
        if (ch.effect.seasonXpDelta) grantSeasonXp(this._getSeasonState(), ch.effect.seasonXpDelta);
        if (ch.effect.grantRandomIntel) {
            const nextTape = getNextUncollectedIntel('afps', this._profile.collectedIntel ?? []);
            if (nextTape) this._collectIntelTape(nextTape.id);
        }
        this._saveProfile();
        this._uiSfx.playStarPop(2);
        this._showBanner(tLoc(this._commercialPrefs.locale, `✦ 奇遇生效 · ${ch.titleZh}`, `✦ ENCOUNTER · ${ch.titleEn}`), ch.color);
        this._activeEvent = null;
        this._setPhase('play');
    }

    private _unlockAchievement(id: AfpsAchievementId): void {
        const spec = grantAfpsAchievement(this._profile, id);
        if (!spec) return;
        this._saveProfile();
        this.platform.unlockAchievement(id);
        this._bridge.unlockPlatformAchievement(id);
        this._achToast = { spec, timer: 3.4 };
        this._sfx.playStyleRankUp(5);
    }

    private _selectOrBuySkin(id: AfpsSkinId, cx: number, cy: number): void {
        const spec = AFPS_SKINS.find((s) => s.id === id);
        if (!spec) return;
        if (!Array.isArray(this._profile.unlockedSkins)) this._profile.unlockedSkins = ['standard'];
        if (this._profile.unlockedSkins.includes(id)) {
            this._profile.equippedSkin = id;
            this._saveProfile();
            this._applyWeaponVisualTint(this._model.weapon, true);
            this._ui.triggerPop(`skin_${id}`, cx, cy, spec.accentHex, 48);
            this._uiSfx.playClickPop(1.16);
            return;
        }
        if (this._profile.arenaChips >= spec.cost) {
            this._profile.arenaChips -= spec.cost;
            this._profile.unlockedSkins.push(id);
            this._profile.equippedSkin = id;
            this._saveProfile();
            this._applyWeaponVisualTint(this._model.weapon, true);
            this._ui.triggerPop(`skin_${id}`, cx, cy, '#FACC15', 56);
            this._uiSfx.playStarPop(2);
            return;
        }
        this._ui.triggerReject(`skin_${id}`);
        this._uiSfx.playReject();
    }

    private _buyUpgrade(id: AfpsUpgradeId, cx: number, cy: number): void {
        const lvl = this._profile.upgrades[id];
        const cost = getAfpsUpgradeCost(id, lvl);
        if (cost === null || this._profile.arenaChips < cost) {
            this._ui.triggerReject(`upg_${id}`);
            this._uiSfx.playReject();
            return;
        }
        this._profile.arenaChips -= cost;
        this._profile.upgrades[id] = lvl + 1;
        this._saveProfile();
        this._ui.triggerPop(`upg_${id}`, cx, cy, '#4ADE80', 48);
        this._uiSfx.playStarPop(1);
    }

    // ==================== Tripo + Blender 4.2 GLB Loader ====================

    private static _isArmorNode(name: string): boolean {
        return !name.includes('Weapon') && !name.includes('Visor');
    }

    private static _isAccentRailNode(name: string): boolean {
        return name.includes('WeaponAccentRail');
    }

    private static _isWeaponBodyNode(name: string): boolean {
        return name.includes('Body');
    }

    private static _isWeaponTrimNode(name: string): boolean {
        return name.includes('Trim') || name.includes('Slate') || name.includes('Capacitor');
    }

    private static _isBossArmorNode(name: string): boolean {
        return name.includes('BossArmor');
    }

    private _getBotArmorMat(team: 'blue' | 'red', role: ArenaBot['role']): Laya.BlinnPhongMaterial {
        if (team === 'blue') return this._matTeamBlue;
        if (role === 'sniper') return this._matEnemySniper;
        if (role === 'rusher') return this._matEnemyRusher;
        if (role === 'shield') return this._matEnemyShield;
        return this._matTeamRed;
    }

    private _loadTripoModelsAsync(): void {
        Scene3DHelper.loadGlbPrefab('assets/models/fighter.glb').then((prefab) => {
            if (!prefab || !this._scene || this._scene.destroyed) return;
            this._fighterPrefab = prefab;
            for (const rig of this._botVis.values()) {
                this._attachFighterGlb(rig);
            }
        });

        // Tripo Cyber Hover Combat Drone (enemy drone bots + player [Q] hover drone!)
        Scene3DHelper.loadGlbPrefab('assets/models/enemy_drone.glb').then((prefab) => {
            if (!prefab || !this._scene || this._scene.destroyed) return;
            this._dronePrefab = prefab;
            for (const rig of this._botVis.values()) {
                if (rig.role === 'drone') this._attachFighterGlb(rig);
            }
            if (this._droneNode && !this._droneNode.destroyed) {
                Scene3DHelper.instantiateGlb(prefab, this._droneNode, 1.12, 0, 0);
                if (this._droneFallback) this._droneFallback.active = false;
            }
        });

        // Tripo Kinetic Jump Pad Platform (replaces primitive cylinder pads across all arenas!)
        Scene3DHelper.loadGlbPrefab('assets/models/prop_jump_pad.glb').then((prefab) => {
            if (!prefab || !this._scene || this._scene.destroyed) return;
            this._jumpPadPrefab = prefab;
            for (let i = 0; i < this._jumpPadHolders.length; i++) {
                const jp = this._jumpPadHolders[i];
                if (!jp.holder.destroyed) {
                    Scene3DHelper.instantiateGlb(prefab, jp.holder, 0.36, 0, 0);
                    jp.fallback.active = false;
                }
            }
        });

        // Tripo Industrial Grapple Anchor Pylon (replaces primitive yellow pipes!)
        Scene3DHelper.loadGlbPrefab('assets/models/prop_grapple_pylon.glb').then((prefab) => {
            if (!prefab || !this._scene || this._scene.destroyed) return;
            this._grapplePylonPrefab = prefab;
            for (let i = 0; i < this._pylonHolders.length; i++) {
                const py = this._pylonHolders[i];
                if (!py.holder.destroyed) {
                    const inst = Scene3DHelper.instantiateGlb(prefab, py.holder, 1.0, 0, 0);
                    inst.root.transform.localScale = new Laya.Vector3(1.45, py.sy, 1.45);
                    py.fallback.active = false;
                }
            }
        });

        const weaponFiles: Array<{ id: FpsWeaponId; path: string }> = [
            { id: 'rifle', path: 'assets/models/rifle.glb' },
            { id: 'smg', path: 'assets/models/smg.glb' },
            { id: 'shotgun', path: 'assets/models/shotgun.glb' },
            { id: 'sniper', path: 'assets/models/sniper.glb' },
            { id: 'launcher', path: 'assets/models/launcher.glb' },
            { id: 'railgun', path: 'assets/models/railgun.glb' },
        ];
        for (let i = 0; i < weaponFiles.length; i++) {
            const wf = weaponFiles[i];
            Scene3DHelper.loadGlbPrefab(wf.path).then((prefab) => {
                if (!prefab || !this._scene || this._scene.destroyed) return;
                const inst = Scene3DHelper.instantiateGlb(prefab, this._gunRoot, 0.78, 0, -0.02);
                this._gunModels[wf.id] = inst;
                this._applyWeaponVisualTint(this._model.weapon, true);
            });
        }

        const bossFiles: Array<{ variant: AfpsBossVariant; path: string }> = [
            { variant: 'omega', path: 'assets/models/boss_omega.glb' },
            { variant: 'valkyrie', path: 'assets/models/boss_valkyrie.glb' },
            { variant: 'inferno', path: 'assets/models/boss_inferno.glb' },
            { variant: 'mirage', path: 'assets/models/boss_mirage.glb' },
        ];
        for (let i = 0; i < bossFiles.length; i++) {
            const bf = bossFiles[i];
            Scene3DHelper.loadGlbPrefab(bf.path).then((prefab) => {
                if (!prefab || !this._scene || this._scene.destroyed) return;
                this._bossPrefabs[bf.variant] = prefab;
                if (this._bossVis && this._bossVis.variant === bf.variant) {
                    this._attachBossGlb();
                }
            });
        }
    }

    private _attachBossGlb(): void {
        if (!this._bossVis || this._bossVis.glb) return;
        const prefab = this._bossPrefabs[this._bossVis.variant];
        if (!prefab) return;
        const inst = Scene3DHelper.instantiateGlb(prefab, this._bossVis.glbHolder, 1.0, 0, 0);
        this._bossVis.glb = inst;
        this._bossVis.fallbackParts.active = false;
    }

    private _attachFighterGlb(rig: BotVisual3D): void {
        if (rig.glb) return;
        if (rig.role === 'drone') {
            if (!this._dronePrefab) return;
            const inst = Scene3DHelper.instantiateGlb(this._dronePrefab, rig.animRoot, 1.65, 0, 0.95);
            rig.glb = inst;
            rig.fallbackRoot.active = false;
            return;
        }
        if (!this._fighterPrefab) return;
        const inst = Scene3DHelper.instantiateGlb(this._fighterPrefab, rig.animRoot, 2.05, -90, 0);
        const startClip = rig.role === 'target' ? 'idle' : 'run';
        Scene3DHelper.playGlbAnim(inst, startClip, rig.role === 'target' ? 0.9 : 1.25, true);
        // Selective tint: differentiate sniper/rusher/shield enemy silhouettes while keeping visor & rifle crisp!
        Scene3DHelper.setGlbFilteredMat(
            inst,
            this._getBotArmorMat(rig.team, rig.role),
            ArenaFpsGameEntry._isArmorNode
        );
        rig.glb = inst;
        rig.fallbackRoot.active = false;
    }

    private _applyWeaponVisualTint(weapon: FpsWeaponId, force = false): void {
        const curSlot = this._model.weaponBranches[weapon] ?? 'A';
        const skin = AFPS_SKINS.find((s) => s.id === this._profile.equippedSkin) ?? AFPS_SKINS[0];
        const changed =
            this._lastWeaponVisual !== weapon ||
            this._lastBranchVisual !== curSlot ||
            this._lastSkinVisual !== skin.id;
        if (!force && !changed) return;
        if (this._lastWeaponVisual !== weapon) {
            this._sfx.cancelReload();
            this._equipAnim = 1.0;
            this._actionCycleKind = null;
            this._actionCycleTimer = 0;
            this._actionCycleDelay = 0;
            this._actionCycleDur = 0;
        }
        this._lastWeaponVisual = weapon;
        this._lastBranchVisual = curSlot;
        this._lastSkinVisual = skin.id;
        const wSpec = FPS_WEAPONS[weapon];
        const branchSpec = FPS_WEAPON_BRANCHES[weapon][curSlot];
        const isCustomSkin = skin.id !== 'standard';
        const accentHex = curSlot !== 'A' ? branchSpec.accentColor : !isCustomSkin ? wSpec.accentColor : skin.accentHex;
        const flashHex =
            curSlot !== 'A'
                ? branchSpec.accentColor
                : isCustomSkin
                  ? skin.muzzleHex
                  : weapon === 'railgun'
                    ? '#22D3EE'
                    : weapon === 'sniper'
                      ? '#7DD3FC'
                      : weapon === 'smg'
                        ? '#E879F9'
                        : weapon === 'shotgun'
                          ? '#FDBA74'
                          : weapon === 'launcher'
                            ? '#34D399'
                            : '#FEF08A';
        this._gunAccentMat.albedoColor = Scene3DHelper.hexColor(accentHex);
        this._gunBodyMat.albedoColor = Scene3DHelper.hexColor(skin.bodyHex);
        this._gunTrimMat.albedoColor = Scene3DHelper.hexColor(skin.accentHex);
        this._matGunBody.albedoColor = Scene3DHelper.hexColor(isCustomSkin ? skin.bodyHex : '#272D38');
        this._matGunOrange.albedoColor = Scene3DHelper.hexColor(isCustomSkin ? skin.accentHex : '#C27832');
        this._matRailChassis.albedoColor = Scene3DHelper.hexColor(isCustomSkin ? skin.bodyHex : '#0F172A');
        this._matRailTrim.albedoColor = Scene3DHelper.hexColor(isCustomSkin ? skin.accentHex : '#334155');
        this._gunFlashMat.albedoColor = Scene3DHelper.hexColor(flashHex);
        this._gunLight.color = Scene3DHelper.hexColor(flashHex);

        // Align 3D muzzle starburst flash depth precisely to each weapon's barrel tip!
        const flashZ = weapon === 'railgun' ? -0.72 : weapon === 'sniper' ? -0.74 : weapon === 'smg' ? -0.44 : weapon === 'launcher' ? -0.52 : -0.56;
        this._tmpV1.setValue(0, 0.04, flashZ);
        this._gunFlashRoot.transform.localPosition = this._tmpV1;

        const hasActiveGlb = Boolean(this._gunModels[weapon]);
        if (this._railgunView) this._railgunView.active = weapon === 'railgun' && !hasActiveGlb;
        this._gunFallback.active = weapon !== 'railgun' && !hasActiveGlb;
        for (let i = 0; i < FPS_WEAPON_ORDER.length; i++) {
            const wid = FPS_WEAPON_ORDER[i];
            const inst = this._gunModels[wid];
            if (inst) {
                inst.root.active = wid === weapon;
                if (wid === weapon) {
                    // Apply skin bodyHex + accentHex trim across ALL branches (A/B/C), while WeaponAccentRail showcases Branch B/C glow!
                    Scene3DHelper.setGlbFilteredMat(inst, isCustomSkin ? this._gunBodyMat : null, ArenaFpsGameEntry._isWeaponBodyNode);
                    Scene3DHelper.setGlbFilteredMat(inst, isCustomSkin ? this._gunTrimMat : null, ArenaFpsGameEntry._isWeaponTrimNode);
                    Scene3DHelper.setGlbFilteredMat(inst, this._gunAccentMat, ArenaFpsGameEntry._isAccentRailNode);
                }
            }
        }
    }

    // ==================== Bright Greybox Arena + Procedural Decals + Per-Room Lighting ====================

    private _trackTex(tex: Laya.Texture2D | null): Laya.Texture2D | null {
        if (tex) this._procTextures.push(tex);
        return tex;
    }

    private _build3DArenaBase(): void {
        this._scene = new Laya.Scene3D();
        Laya.stage.addChildAt(this._scene, 0);

        this._scene.ambientMode = Laya.AmbientMode.SolidColor;
        this._scene.ambientColor = Scene3DHelper.hexColor('#AABBD1');
        this._scene.enableFog = true;
        this._scene.fogMode = Laya.FogMode.Linear;
        this._scene.fogColor = Scene3DHelper.hexColor('#7CB3E6');
        this._scene.fogStart = 58;
        this._scene.fogEnd = 152;

        const sunSp = new Laya.Sprite3D();
        this._sunLight = sunSp.addComponent(Laya.DirectionLightCom);
        this._sunLight.color = Scene3DHelper.hexColor('#FFFDF5');
        this._sunLight.intensity = 1.42;
        sunSp.transform.localRotationEuler = new Laya.Vector3(-48, 36, 0);
        this._scene.addChild(sunSp);

        const skyBounceSp = new Laya.Sprite3D();
        this._bounceLight = skyBounceSp.addComponent(Laya.DirectionLightCom);
        this._bounceLight.color = Scene3DHelper.hexColor('#7DD3FC');
        this._bounceLight.intensity = 0.36;
        skyBounceSp.transform.localRotationEuler = new Laya.Vector3(-25, -145, 0);
        this._scene.addChild(skyBounceSp);

        this._camera = new Laya.Camera(0, 0.1, 240);
        this._camera.clearFlag = Laya.CameraClearFlags.SolidColor;
        this._camera.clearColor = Scene3DHelper.hexColor('#3478C0');
        this._camera.fieldOfView = BASE_FOV;
        this._scene.addChild(this._camera);

        // Shared team, enemy-role & flash materials (zero per-bot / per-floor material leaks!)
        this._matTeamBlue = Scene3DHelper.makeLitMat('#2563EB', null, 1, 1, 0.45, 0.6);
        this._matTeamRed = Scene3DHelper.makeLitMat('#DC2626', null, 1, 1, 0.45, 0.6);
        this._matEnemySniper = Scene3DHelper.makeLitMat('#7C3AED', null, 1, 1, 0.48, 0.62);
        this._matEnemyRusher = Scene3DHelper.makeLitMat('#EC4899', null, 1, 1, 0.48, 0.65);
        this._matEnemyShield = Scene3DHelper.makeLitMat('#C2410C', null, 1, 1, 0.42, 0.56);
        this._matBotGun = Scene3DHelper.makeLitMat('#1E293B');
        this._matDroneCore = Scene3DHelper.makeLitMat('#0F172A', null, 1, 1, 0.5, 0.6);
        this._matDroneEye = Scene3DHelper.makeUnlitMat('#38BDF8');
        this._matDroneWing = Scene3DHelper.makeUnlitMat('#A855F7');
        this._matRusherBlade = Scene3DHelper.makeUnlitMat('#FB7185');
        this._matSniperPip = Scene3DHelper.makeUnlitMat('#EF4444');
        this._matFlashWhite = Scene3DHelper.makeUnlitMat('#FFFFFF');
        this._matFlashGold = Scene3DHelper.makeUnlitMat('#FDE047');
        // Translucent Hex-Grid Energy Riot Shield material (alpha = 0.52, single-sided so it never double-renders into a muddy square!)
        const texHexShield = this._trackTex(Scene3DHelper.createCanvasTexture(128, (ctx, s) => {
            ctx.fillStyle = 'rgba(14, 165, 233, 0.18)';
            ctx.fillRect(0, 0, s, s);
            ctx.strokeStyle = 'rgba(125, 211, 252, 0.78)';
            ctx.lineWidth = 1.6;
            const r = 14;
            const dx = r * 1.5;
            const dy = r * Math.sqrt(3);
            for (let row = -1; row <= Math.ceil(s / dy) + 1; row++) {
                for (let col = -1; col <= Math.ceil(s / dx) + 1; col++) {
                    const cx = col * dx;
                    const cy = row * dy + (col & 1 ? dy * 0.5 : 0);
                    ctx.beginPath();
                    for (let k = 0; k < 6; k++) {
                        const a = (k * Math.PI) / 3;
                        const px = cx + Math.cos(a) * r;
                        const py = cy + Math.sin(a) * r;
                        if (k === 0) ctx.moveTo(px, py);
                        else ctx.lineTo(px, py);
                    }
                    ctx.closePath();
                    ctx.stroke();
                }
            }
            ctx.strokeStyle = 'rgba(186, 230, 253, 0.82)';
            ctx.lineWidth = 2.5;
            ctx.strokeRect(1.5, 1.5, s - 3, s - 3);
        }));
        this._matEnergyShield = Scene3DHelper.makeDecalMat(texHexShield, '#38BDF8', 0.52, false);
        this._matEnergyShield.cull = Laya.RenderState.CULL_BACK;
        this._matShellBrass = Scene3DHelper.makeLitMat('#F59E0B', null, 1, 1, 0.72, 0.85);
        // Mirror's Edge Architectural Contrast, Enemy Visor & Material-Branched Spark Materials
        this._matCopingSlate = Scene3DHelper.makeLitMat('#1E293B', null, 1, 1, 0.22, 0.28);
        this._matRunnerOrange = Scene3DHelper.makeUnlitMat('#FF5500');
        this._matWallRailCyan = Scene3DHelper.makeUnlitMat('#38BDF8', 0.86);
        this._matPipeGlowCollar = Scene3DHelper.makeUnlitMat('#FEF08A');
        this._matPadChevron = Scene3DHelper.makeUnlitMat('#38BDF8', 0.56);
        this._matHeadVisorRed = Scene3DHelper.makeUnlitMat('#FF5500');
        this._matHeadVisorBlue = Scene3DHelper.makeUnlitMat('#38BDF8');
        this._matHeadVisorSniper = Scene3DHelper.makeUnlitMat('#FACC15');
        this._matHeadVisorRusher = Scene3DHelper.makeUnlitMat('#FF2D78');
        this._matSparkGold = Scene3DHelper.makeUnlitMat('#FEF08A');
        this._matSparkOrange = Scene3DHelper.makeUnlitMat('#FB923C');
        this._matSparkWallDust = Scene3DHelper.makeUnlitMat('#94A3B8');
        this._matSparkWallBright = Scene3DHelper.makeUnlitMat('#E2E8F0');
        this._matSparkCyan = Scene3DHelper.makeUnlitMat('#38BDF8');
        this._matSparkRed = Scene3DHelper.makeUnlitMat('#EF4444');
        this._matSparkViolet = Scene3DHelper.makeUnlitMat('#A855F7');
        this._matSparkPink = Scene3DHelper.makeUnlitMat('#EC4899');

        // Procedural zero-KB CanvasTextures for soft contact shadows, hollow neon rings & 3D impact starbursts!
        const texShadow = this._trackTex(Scene3DHelper.createCanvasTexture(128, (ctx, s) => {
            const g = ctx.createRadialGradient(s * 0.5, s * 0.5, s * 0.06, s * 0.5, s * 0.5, s * 0.48);
            g.addColorStop(0, 'rgba(10,16,28,0.52)');
            g.addColorStop(0.62, 'rgba(10,16,28,0.22)');
            g.addColorStop(1, 'rgba(10,16,28,0)');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, s, s);
        }));
        this._matShadow = Scene3DHelper.makeDecalMat(texShadow, '#FFFFFF', 0.92, false);

        // Razor-thin single-line boundary ring texture (strictly for Hack Zone, Boss Slam & toned-down AoE blasts)
        this._texHollowRing = this._trackTex(Scene3DHelper.createCanvasTexture(128, (ctx, s) => {
            const c = s * 0.5;
            const g = ctx.createRadialGradient(c, c, s * 0.41, c, c, s * 0.49);
            g.addColorStop(0.0, 'rgba(255,255,255,0)');
            g.addColorStop(0.45, 'rgba(255,255,255,0.68)');
            g.addColorStop(0.75, 'rgba(255,255,255,0.36)');
            g.addColorStop(1.0, 'rgba(255,255,255,0)');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, s, s);
        }));

        // Cached stage gizmo & boss materials initialized once
        this._matTrimCyan = Scene3DHelper.makeUnlitMat('#38BDF8');
        this._matGoldBeam = Scene3DHelper.makeUnlitMat('#FACC15');
        this._matPadBase = Scene3DHelper.makeLitMat('#1E293B', null, 1, 1, 0.3, 0.35);
        this._matPadGlow = Scene3DHelper.makeUnlitMat('#38BDF8');
        this._matBarrelRed = Scene3DHelper.makeLitMat('#DC2626', null, 1, 1, 0.4, 0.5);
        this._matBarrelStripe = Scene3DHelper.makeUnlitMat('#FACC15');
        this._matBarrelCap = Scene3DHelper.makeLitMat('#1E293B', null, 1, 1, 0.25, 0.3);
        this._matRingGold = Scene3DHelper.makeUnlitMat('#FF5500');
        this._matRingInner = Scene3DHelper.makeUnlitMat('#F8FAFC');
        this._matSwitch = Scene3DHelper.makeUnlitMat('#22D3EE');
        this._matLaser = Scene3DHelper.makeUnlitMat('#EF4444', 0.78);
        this._matReward = Scene3DHelper.makeUnlitMat('#4ADE80');
        this._matCoreBoss = Scene3DHelper.makeUnlitMat('#38BDF8');
        this._matCoreStage = Scene3DHelper.makeUnlitMat('#A855F7');
        this._matCoreBossTrim = Scene3DHelper.makeUnlitMat('#E0F2FE');
        this._matCoreStageTrim = Scene3DHelper.makeUnlitMat('#F0ABFC');
        this._matHackBeam = Scene3DHelper.makeUnlitMat('#38BDF8', 0.14);
        this._matHackRing = Scene3DHelper.makeDecalMat(this._texHollowRing, '#38BDF8', 0.42, true);
        this._matOcAmber = Scene3DHelper.makeUnlitMat('#F59E0B');
        this._matOcViolet = Scene3DHelper.makeUnlitMat('#A855F7');
        this._matForgeCyan = Scene3DHelper.makeUnlitMat('#22D3EE');
        this._matForgeCrimson = Scene3DHelper.makeUnlitMat('#F43F5E');
        this._matBossDark = Scene3DHelper.makeLitMat('#1E293B', null, 1, 1, 0.35, 0.4);
        this._matBossArmor = Scene3DHelper.makeLitMat('#B91C1C', null, 1, 1, 0.45, 0.55);
        this._matBossTrim = Scene3DHelper.makeUnlitMat('#FACC15');
        this._matBossCore = Scene3DHelper.makeUnlitMat('#22D3EE');
        this._matBossCoreHalo = Scene3DHelper.makeDecalMat(this._texHollowRing, '#22D3EE', 0.78, true);
        this._matBossShieldDome = Scene3DHelper.makeUnlitMat('#38BDF8', 0.24);
        this._matBossSlamRing = Scene3DHelper.makeDecalMat(this._texHollowRing, '#EF4444', 0.52, true);

        const texStar = this._trackTex(Scene3DHelper.createCanvasTexture(128, (ctx, s) => {
            const c = s * 0.5;
            const g = ctx.createRadialGradient(c, c, 2, c, c, c * 0.68);
            g.addColorStop(0, 'rgba(255,255,255,1)');
            g.addColorStop(0.35, 'rgba(255,244,195,0.85)');
            g.addColorStop(1, 'rgba(255,200,80,0)');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, s, s);
            ctx.fillStyle = 'rgba(255,255,255,0.95)';
            for (let k = 0; k < 4; k++) {
                ctx.save();
                ctx.translate(c, c);
                ctx.rotate((k * Math.PI) / 4);
                ctx.beginPath();
                ctx.moveTo(0, -c * (k % 2 === 0 ? 0.94 : 0.64));
                ctx.lineTo(c * 0.1, 0);
                ctx.lineTo(0, c * (k % 2 === 0 ? 0.94 : 0.64));
                ctx.lineTo(-c * 0.1, 0);
                ctx.closePath();
                ctx.fill();
                ctx.restore();
            }
        }));
        this._matStarFlash = Scene3DHelper.makeDecalMat(texStar, '#FFFBEB', 0.96, true);
        this._gunFlashMat = Scene3DHelper.makeDecalMat(texStar, '#FEF08A', 0.96, true);

        const skyTex = this._trackTex(Scene3DHelper.createCanvasTexture(512, (ctx, s) => {
            const grad = ctx.createLinearGradient(0, 0, 0, s);
            grad.addColorStop(0.0, '#1B4F96');
            grad.addColorStop(0.32, '#2F74C0');
            grad.addColorStop(0.55, '#66AEEC');
            grad.addColorStop(0.75, '#9BD0FA');
            grad.addColorStop(1.0, '#3C6EA0');
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, s, s);
            for (let i = 0; i < 42; i++) {
                const cx = (i * 89) % s;
                const cy = s * (0.14 + ((i * 37) % 34) / 100);
                const rx = 26 + (i % 5) * 18;
                const ry = 8 + (i % 4) * 5;
                ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.42)' : 'rgba(236,246,255,0.26)';
                ctx.beginPath();
                ctx.ellipse(cx, cy, rx, ry, ((i % 3) - 1) * 0.14, 0, Math.PI * 2);
                ctx.fill();
            }
        }));
        Scene3DHelper.addSphere(this._scene, 200, Scene3DHelper.makeSkyDomeMat(skyTex), 0, 10, 0);

        const matPlanetDark = Scene3DHelper.makeUnlitMat('#202B3A');
        const matPlanetRim = Scene3DHelper.makeUnlitMat('#5E90BD');
        Scene3DHelper.addSphere(this._scene, 37.5, matPlanetRim, -2.5, 25.5, -75.5);
        Scene3DHelper.addSphere(this._scene, 36.8, matPlanetDark, -1.6, 24.4, -74.0);

        // First-Person Viewmodel Root + Sculpted Tactical Blue Hand & Layered Starburst Muzzle Flash
        this._gunRoot = new Laya.Sprite3D();
        this._gunRoot.transform.localPosition = new Laya.Vector3(0.27, -0.24, -0.50);

        this._gunFallback = new Laya.Sprite3D();
        this._matGunBody = Scene3DHelper.makeLitMat('#272D38', null, 1, 1, 0.38, 0.45);
        this._matGunOrange = Scene3DHelper.makeLitMat('#C27832', null, 1, 1, 0.3, 0.35);
        this._gunAccentMat = Scene3DHelper.makeUnlitMat('#FACC15');
        this._gunBodyMat = Scene3DHelper.makeLitMat('#334155', null, 1, 1, 0.45, 0.58);
        this._gunTrimMat = Scene3DHelper.makeLitMat('#F59E0B', null, 1, 1, 0.5, 0.68);
        Scene3DHelper.addBox(this._gunFallback, 0.10, 0.14, 0.52, this._matGunBody, 0, 0, 0);
        Scene3DHelper.addBox(this._gunFallback, 0.08, 0.10, 0.30, this._matGunOrange, 0, 0.01, -0.32);
        Scene3DHelper.addBox(this._gunFallback, 0.04, 0.04, 0.24, this._matGunBody, 0, 0.03, -0.52);
        Scene3DHelper.addBox(this._gunFallback, 0.11, 0.02, 0.32, this._gunAccentMat, 0, 0.075, -0.06);
        this._gunRoot.addChild(this._gunFallback);

        // Dedicated Sculpted 3D First-Person Viewmodel for Weapon #6: ARC RAILGUN!
        this._railgunView = new Laya.Sprite3D();
        this._matRailChassis = Scene3DHelper.makeLitMat('#0F172A', null, 1, 1, 0.55, 0.7);
        this._matRailTrim = Scene3DHelper.makeLitMat('#334155', null, 1, 1, 0.45, 0.6);
        const matRailCyan = Scene3DHelper.makeUnlitMat('#22D3EE');
        const matRailCore = Scene3DHelper.makeUnlitMat('#A855F7');
        Scene3DHelper.addBox(this._railgunView, 0.12, 0.14, 0.44, this._matRailChassis, 0, -0.01, 0.04);
        // Twin parallel electromagnetic accelerator prongs + glowing inner rail strips!
        Scene3DHelper.addBox(this._railgunView, 0.034, 0.048, 0.56, this._matRailTrim, -0.048, 0.02, -0.34);
        Scene3DHelper.addBox(this._railgunView, 0.034, 0.048, 0.56, this._matRailTrim, 0.048, 0.02, -0.34);
        Scene3DHelper.addBox(this._railgunView, 0.016, 0.018, 0.54, matRailCyan, -0.026, 0.02, -0.34);
        Scene3DHelper.addBox(this._railgunView, 0.016, 0.018, 0.54, matRailCyan, 0.026, 0.02, -0.34);
        // Pulsing dorsal capacitor cells + open holo-frame sight!
        Scene3DHelper.addBox(this._railgunView, 0.045, 0.042, 0.24, matRailCore, 0, 0.068, -0.18);
        Scene3DHelper.addBox(this._railgunView, 0.014, 0.065, 0.016, matRailCyan, -0.046, 0.095, 0.02);
        Scene3DHelper.addBox(this._railgunView, 0.014, 0.065, 0.016, matRailCyan, 0.046, 0.095, 0.02);
        Scene3DHelper.addBox(this._railgunView, 0.105, 0.012, 0.016, matRailCyan, 0, 0.128, 0.02);
        this._railgunView.active = false;
        this._gunRoot.addChild(this._railgunView);

        // Sleek tactical blue armored support/melee gauntlet parented DIRECTLY to camera (independent of gun ADS/recoil!)
        this._blueHandRoot = new Laya.Sprite3D();
        const matBlueSleeve = Scene3DHelper.makeLitMat('#1D4ED8', null, 1, 1, 0.42, 0.55);
        const matBlueCuff = Scene3DHelper.makeLitMat('#0F172A', null, 1, 1, 0.5, 0.65);
        const matCyanTrim = Scene3DHelper.makeUnlitMat('#38BDF8');
        const armSeg = Scene3DHelper.addBox(this._blueHandRoot, 0.072, 0.068, 0.28, matBlueSleeve, -0.02, -0.02, 0.14, 0);
        armSeg.transform.localRotationEuler = new Laya.Vector3(10, -14, 8);
        Scene3DHelper.addBox(this._blueHandRoot, 0.082, 0.078, 0.042, matBlueCuff, 0.0, 0.0, 0.0, 0);
        Scene3DHelper.addBox(this._blueHandRoot, 0.085, 0.014, 0.044, matCyanTrim, 0.0, 0.032, 0.0, 0);
        Scene3DHelper.addBox(this._blueHandRoot, 0.078, 0.062, 0.105, matBlueCuff, 0.01, 0.005, -0.085, 0);
        Scene3DHelper.addBox(this._blueHandRoot, 0.080, 0.016, 0.035, matCyanTrim, 0.01, 0.028, -0.115, 0);
        this._grappleMuzzleNode = new Laya.Sprite3D();
        this._grappleMuzzleNode.transform.localPosition = new Laya.Vector3(0.0, 0.01, -0.14);
        this._blueHandRoot.addChild(this._grappleMuzzleNode);
        this._blueHandRoot.transform.localPosition = new Laya.Vector3(-0.24, -0.34, -0.44);
        this._camera.addChild(this._blueHandRoot);

        // Layered 3D Star-Cone Muzzle Flash (replaces plain yellow sphere!)
        this._gunFlashRoot = new Laya.Sprite3D();
        this._gunFlashRoot.transform.localPosition = new Laya.Vector3(0, 0.04, -0.56);
        const flashFront = Scene3DHelper.addGroundDecal(this._gunFlashRoot, 0.44, 0.44, this._gunFlashMat, 0, 0, 0, 0);
        flashFront.transform.localRotationEuler = new Laya.Vector3(90, 0, 0);
        const flashSideA = Scene3DHelper.addGroundDecal(this._gunFlashRoot, 0.28, 0.56, this._gunFlashMat, 0, 0, -0.18, 0);
        flashSideA.transform.localRotationEuler = new Laya.Vector3(0, 0, 45);
        const flashSideB = Scene3DHelper.addGroundDecal(this._gunFlashRoot, 0.28, 0.56, this._gunFlashMat, 0, 0, -0.18, 0);
        flashSideB.transform.localRotationEuler = new Laya.Vector3(0, 0, -45);
        this._gunFlashRoot.active = false;
        this._gunRoot.addChild(this._gunFlashRoot);

        const gLightSp = new Laya.Sprite3D();
        gLightSp.transform.localPosition = new Laya.Vector3(0, 0.06, -0.68);
        this._gunLight = gLightSp.addComponent(Laya.PointLightCom);
        this._gunLight.color = Scene3DHelper.hexColor('#FEF08A');
        this._gunLight.intensity = 0;
        this._gunLight.range = 8.5;
        this._gunRoot.addChild(gLightSp);
        this._camera.addChild(this._gunRoot);

        const wallGridTex = this._trackTex(Scene3DHelper.createCanvasTexture(128, (ctx, s) => {
            ctx.fillStyle = '#E0E5EB';
            ctx.fillRect(0, 0, s, s);
            ctx.fillStyle = '#D5DCE4';
            ctx.fillRect(4, 4, s * 0.45, s * 0.45);
            ctx.fillRect(s * 0.52, s * 0.52, s * 0.45, s * 0.45);
            ctx.strokeStyle = '#738092';
            ctx.lineWidth = 4;
            ctx.strokeRect(2, 2, s - 4, s - 4);
            ctx.strokeStyle = '#9AA6B5';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(s * 0.5, 0);
            ctx.lineTo(s * 0.5, s);
            ctx.moveTo(0, s * 0.5);
            ctx.lineTo(s, s * 0.5);
            ctx.stroke();
        }));
        const floorGridTex = this._trackTex(Scene3DHelper.createCanvasTexture(128, (ctx, s) => {
            ctx.fillStyle = '#6A7686';
            ctx.fillRect(0, 0, s, s);
            ctx.strokeStyle = '#4B5563';
            ctx.lineWidth = 4;
            ctx.strokeRect(2, 2, s - 4, s - 4);
            ctx.strokeStyle = '#7D8A9C';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(s * 0.5, 0);
            ctx.lineTo(s * 0.5, s);
            ctx.moveTo(0, s * 0.5);
            ctx.lineTo(s, s * 0.5);
            ctx.stroke();
        }));

        const matFloor = Scene3DHelper.makeLitMat('#FFFFFF', floorGridTex, 18, 26, 0.12, 0.18);
        this._matRamp = Scene3DHelper.makeLitMat('#B6C3D4', floorGridTex, 4, 6, 0.12, 0.2);
        this._matWall = Scene3DHelper.makeLitMat('#FFFFFF', wallGridTex, 10, 4, 0.08, 0.12);
        this._matPlat = Scene3DHelper.makeLitMat('#E6ECF2', wallGridTex, 4, 2, 0.08, 0.14);
        this._matYellowPipe = Scene3DHelper.makeLitMat('#F59E0B', null, 1, 1, 0.35, 0.48);
        this._matYellowCollar = Scene3DHelper.makeLitMat('#D97706', null, 1, 1, 0.3, 0.4);

        // Permanent Arena Floor
        Scene3DHelper.addBox(this._scene, 36, 1, 52, matFloor, 0, -0.5, 0);

        // Subtle sunlit drifting atmosphere dust motes
        const matMote = Scene3DHelper.makeUnlitMat('#E0F2FE');
        for (let i = 0; i < MAX_DUST_MOTES; i++) {
            const bx = ((i * 19) % 24) - 12;
            const by = 1.6 + ((i * 7) % 8);
            const bz = ((i * 29) % 36) - 18;
            const node = Scene3DHelper.addBox(this._scene, 0.075, 0.075, 0.075, matMote, bx, by, bz);
            this._dustMotes.push({ node, bx, by, bz, phase: i * 0.77, speed: 0.45 + (i % 5) * 0.14 });
        }

        // Dynamic Modular Stage Container
        this._stageRoot = new Laya.Sprite3D();
        this._scene.addChild(this._stageRoot);
    }

    private _applyRoomAtmosphere(): void {
        let idx = 0;
        if (this._model.mode === 'roguelite') {
            idx = this._model.stageIndex % ROOM_ATMOSPHERES.length;
        } else if (this._model.mode === 'endless' || this._model.mode === 'weekly_cup' || this._model.mode === 'custom') {
            idx = Math.max(0, this._model.endlessFloor - 1) % ROOM_ATMOSPHERES.length;
        }
        const atm = ROOM_ATMOSPHERES[idx];
        this._scene.fogColor = Scene3DHelper.hexColor(atm.fogHex);
        this._scene.ambientColor = Scene3DHelper.hexColor(atm.ambientHex);
        this._sunLight.color = Scene3DHelper.hexColor(atm.sunHex);
        this._sunLight.intensity = atm.sunIntensity;
        this._bounceLight.color = Scene3DHelper.hexColor(atm.bounceHex);
        this._camera.clearColor = Scene3DHelper.hexColor(atm.clearHex);
    }

    private _rebuildStageGeometry(): void {
        this._applyRoomAtmosphere();
        if (this._stageRoot) {
            this._stageRoot.destroy(true);
        }
        this._stageRoot = new Laya.Sprite3D();
        this._scene.addChild(this._stageRoot);

        for (let i = 0; i < this._model.activeRamps.length; i++) {
            const r = this._model.activeRamps[i];
            const dz = r.zLow - r.zHigh;
            const dy = r.yHigh - r.yLow;
            const len = Math.hypot(dz, dy);
            const slopeDeg = (Math.atan2(dy, dz) * 180) / Math.PI;
            const rampNode = Scene3DHelper.addBox(
                this._stageRoot,
                r.sx,
                0.5,
                len,
                this._matRamp,
                r.x,
                (r.yLow + r.yHigh) * 0.5 - 0.24,
                (r.zLow + r.zHigh) * 0.5
            );
            rampNode.transform.localRotationEuler = new Laya.Vector3(slopeDeg, 0, 0);
            // Crisp Mirror's Edge Runner's Vision (#FF5500) accent stripes along both ramp edges + slim dark-slate crest lip!
            for (const side of [-1, 1]) {
                const strip = Scene3DHelper.addBox(
                    this._stageRoot,
                    0.13,
                    0.055,
                    len,
                    this._matRunnerOrange,
                    r.x + side * (r.sx * 0.5 - 0.08),
                    (r.yLow + r.yHigh) * 0.5 + 0.03,
                    (r.zLow + r.zHigh) * 0.5
                );
                strip.transform.localRotationEuler = new Laya.Vector3(slopeDeg, 0, 0);
            }
            Scene3DHelper.addBox(this._stageRoot, r.sx + 0.08, 0.11, 0.24, this._matCopingSlate, r.x, r.yHigh - 0.04, r.zHigh);
            Scene3DHelper.addBox(this._stageRoot, r.sx - 0.1, dy * 0.52, dz * 0.55, this._matPlat, r.x, dy * 0.26, r.zHigh + dz * 0.28);
        }

        this._jumpPadHolders.length = 0;
        this._pylonHolders.length = 0;
        for (let i = 0; i < this._model.activeBlocks.length; i++) {
            const blk = this._model.activeBlocks[i];
            if (blk.accent === 'yellow') {
                const pylonHolder = new Laya.Sprite3D();
                pylonHolder.transform.localPosition = new Laya.Vector3(blk.x, blk.y - blk.sy * 0.5, blk.z);
                this._stageRoot.addChild(pylonHolder);
                const pylonFb = new Laya.Sprite3D();
                pylonHolder.addChild(pylonFb);
                Scene3DHelper.addCylinder(pylonFb, blk.sx * 0.78, blk.sy, this._matYellowPipe, 0, blk.sy * 0.5, 0);
                Scene3DHelper.addCylinder(pylonFb, blk.sx * 1.05, 0.36, this._matYellowCollar, 0, blk.sy * 0.88, 0);
                Scene3DHelper.addCylinder(pylonFb, blk.sx * 1.05, 0.36, this._matYellowCollar, 0, blk.sy * 0.12, 0);
                // Glowing anchor lock-on collars remain visible atop sculpted Tripo Grapple Pylon!
                Scene3DHelper.addCylinder(pylonHolder, blk.sx * 1.18, 0.12, this._matPipeGlowCollar, 0, blk.sy * 0.72, 0);
                Scene3DHelper.addCylinder(pylonHolder, blk.sx * 1.18, 0.12, this._matPipeGlowCollar, 0, blk.sy * 0.45, 0);
                if (this._grapplePylonPrefab) {
                    const inst = Scene3DHelper.instantiateGlb(this._grapplePylonPrefab, pylonHolder, 1.0, 0, 0);
                    inst.root.transform.localScale = new Laya.Vector3(1.45, blk.sy, 1.45);
                    pylonFb.active = false;
                }
                this._pylonHolders.push({ holder: pylonHolder, fallback: pylonFb, sy: blk.sy });
            } else {
                const mat = blk.accent === 'wall' || blk.accent === 'parapet' ? this._matWall : this._matPlat;
                Scene3DHelper.addBox(this._stageRoot, blk.sx, blk.sy, blk.sz, mat, blk.x, blk.y, blk.z);
                if (blk.accent === 'platform' && blk.sy >= 1.2) {
                    // Slim dark-slate platform coping lip + #FF5500 Mirror's Edge Runner's Vision leading accent stripe!
                    const topY = blk.y + blk.sy * 0.5;
                    Scene3DHelper.addBox(this._stageRoot, blk.sx + 0.08, 0.10, blk.sz + 0.08, this._matCopingSlate, blk.x, topY - 0.04, blk.z);
                    Scene3DHelper.addBox(this._stageRoot, blk.sx + 0.10, 0.055, 0.11, this._matRunnerOrange, blk.x, topY + 0.005, blk.z + blk.sz * 0.5 + 0.01);
                    if (blk.sz >= 6) {
                        Scene3DHelper.addBox(this._stageRoot, blk.sx + 0.10, 0.055, 0.11, this._matRunnerOrange, blk.x, topY + 0.005, blk.z - blk.sz * 0.5 - 0.01);
                    }
                } else if (blk.accent === 'wall' && blk.sz >= 20 && Math.abs(blk.x) >= 12) {
                    // Cyan horizontal wall-run guide rails along inner side walls!
                    const innerX = blk.x - Math.sign(blk.x) * (blk.sx * 0.5 + 0.04);
                    const railLen = Math.min(blk.sz - 4, 38);
                    Scene3DHelper.addBox(this._stageRoot, 0.06, 0.11, railLen, this._matWallRailCyan, innerX, 3.2, blk.z);
                    Scene3DHelper.addBox(this._stageRoot, 0.06, 0.08, railLen, this._matWallRailCyan, innerX, 5.4, blk.z);
                }
            }
        }

        // Gauntlet Golden Finish Arch Banner + Clean Flat Floor Finish Line
        if (this._model.mode === 'gauntlet' || this._model.mode === 'daily_gauntlet') {
            Scene3DHelper.addBox(this._stageRoot, 9.6, 0.55, 0.55, this._matGoldBeam, 0, 6.2, AFPS_GAUNTLET_FINISH_Z);
            Scene3DHelper.addBox(this._stageRoot, 7.6, 0.05, 0.45, this._matGoldBeam, 0, 0.03, AFPS_GAUNTLET_FINISH_Z);
        }

        // Clear & Rebuild Interactive 3D Stage Gizmos, Objectives & Final Titan Boss (using cached materials!)
        this._barrelNodes.clear();
        this._ringNodes.clear();
        this._gateVis.clear();
        this._coreNodes.clear();
        this._padChevrons.length = 0;
        this._hackZoneNode = null;
        this._overclockNode = null;
        this._bossVis = null;

        // 1. Kinetic Jump Pads (Tripo prop_jump_pad.glb + Rising Translucent Kinetic Chevrons!)
        for (let i = 0; i < this._model.jumpPads.length; i++) {
            const jp = this._model.jumpPads[i];
            const holder = new Laya.Sprite3D();
            holder.transform.localPosition = new Laya.Vector3(jp.x, jp.y, jp.z);
            const padFb = new Laya.Sprite3D();
            holder.addChild(padFb);
            Scene3DHelper.addCylinder(padFb, 2.2, 0.16, this._matPadBase, 0, 0.08, 0);
            Scene3DHelper.addCylinder(padFb, 1.55, 0.18, this._matPadGlow, 0, 0.12, 0);
            if (this._jumpPadPrefab) {
                Scene3DHelper.instantiateGlb(this._jumpPadPrefab, holder, 0.36, 0, 0);
                padFb.active = false;
            }
            this._jumpPadHolders.push({ holder, fallback: padFb });
            this._stageRoot.addChild(holder);
            for (let c = 0; c < 3; c++) {
                const chev = new Laya.Sprite3D();
                const armL = Scene3DHelper.addBox(chev, 0.72, 0.075, 0.09, this._matPadChevron, -0.26, 0, 0);
                armL.transform.localRotationEuler = new Laya.Vector3(0, 0, 32);
                const armR = Scene3DHelper.addBox(chev, 0.72, 0.075, 0.09, this._matPadChevron, 0.26, 0, 0);
                armR.transform.localRotationEuler = new Laya.Vector3(0, 0, -32);
                chev.transform.localPosition = new Laya.Vector3(jp.x, jp.y + 0.65 + c * 0.65, jp.z);
                this._stageRoot.addChild(chev);
                this._padChevrons.push({ node: chev, baseX: jp.x, baseY: jp.y, baseZ: jp.z, phase: c / 3 + i * 0.19 });
            }
        }

        // 2. Explosive Red Plasma Barrels!
        for (let i = 0; i < this._model.barrels.length; i++) {
            const br = this._model.barrels[i];
            const holder = new Laya.Sprite3D();
            holder.transform.localPosition = new Laya.Vector3(br.x, br.y, br.z);
            Scene3DHelper.addCylinder(holder, 0.92, 1.32, this._matBarrelRed, 0, 0.66, 0);
            Scene3DHelper.addCylinder(holder, 0.96, 0.16, this._matBarrelStripe, 0, 0.92, 0);
            Scene3DHelper.addCylinder(holder, 0.96, 0.14, this._matBarrelStripe, 0, 0.40, 0);
            Scene3DHelper.addCylinder(holder, 0.86, 0.08, this._matBarrelCap, 0, 1.34, 0);
            this._stageRoot.addChild(holder);
            this._barrelNodes.set(br.id, holder);
        }

        // 3. Ultra-Sleek Architectural Mirror's Edge Aerial Parkour Hoops (razor-thin over skyline!)
        for (let i = 0; i < this._model.parkourRings.length; i++) {
            const pr = this._model.parkourRings[i];
            const holder = new Laya.Sprite3D();
            holder.transform.localPosition = new Laya.Vector3(pr.x, pr.y, pr.z);
            const segs = 16;
            for (let k = 0; k < segs; k++) {
                const a = (k / segs) * Math.PI * 2;
                const isQuarter = k % 4 === 0;
                const seg = Scene3DHelper.addBox(
                    holder,
                    isQuarter ? 0.068 : 0.048,
                    isQuarter ? 0.64 : 0.56,
                    isQuarter ? 0.068 : 0.048,
                    isQuarter ? this._matRingInner : this._matRingGold,
                    Math.cos(a) * pr.radius,
                    Math.sin(a) * pr.radius,
                    0
                );
                seg.transform.localRotationEuler = new Laya.Vector3(0, 0, (a * 180) / Math.PI);
            }
            this._stageRoot.addChild(holder);
            this._ringNodes.set(pr.id, holder);
        }

        // 4. Switch-Gate Laser Barrier Puzzles + Golden Overcharge Cell!
        for (let i = 0; i < this._model.gatePuzzles.length; i++) {
            const gp = this._model.gatePuzzles[i];
            const switchNode = new Laya.Sprite3D();
            switchNode.transform.localPosition = new Laya.Vector3(gp.switchX, gp.switchY, gp.switchZ);
            Scene3DHelper.addBox(switchNode, 0.82, 0.82, 0.82, this._matSwitch, 0, 0, 0);
            switchNode.transform.localRotationEuler = new Laya.Vector3(45, 45, 0);
            this._stageRoot.addChild(switchNode);

            const barrierNode = new Laya.Sprite3D();
            barrierNode.transform.localPosition = new Laya.Vector3(gp.gateX, gp.gateY, gp.gateZ);
            for (let b = 0; b < 4; b++) {
                const by = -gp.sy * 0.38 + (b / 3) * gp.sy * 0.76;
                Scene3DHelper.addBox(barrierNode, gp.sx, 0.18, 0.22, this._matLaser, 0, by, 0);
            }
            Scene3DHelper.addBox(barrierNode, 0.35, gp.sy, 0.45, this._matPadBase, -gp.sx * 0.5, 0, 0);
            Scene3DHelper.addBox(barrierNode, 0.35, gp.sy, 0.45, this._matPadBase, gp.sx * 0.5, 0, 0);
            this._stageRoot.addChild(barrierNode);

            const rewardNode = new Laya.Sprite3D();
            rewardNode.transform.localPosition = new Laya.Vector3(gp.rewardX, gp.rewardY, gp.rewardZ);
            Scene3DHelper.addSphere(rewardNode, 0.75, this._matReward, 0, 0, 0);
            this._stageRoot.addChild(rewardNode);
            this._gateVis.set(gp.id, { switchNode, barrierNode, rewardNode });
        }

        // 5. Shield Pylon Cores (initial stage cores; Phase-2 Boss crystals attach dynamically!)
        for (let i = 0; i < this._model.shieldCores.length; i++) {
            this._createCoreVisual(this._model.shieldCores[i].id, this._model.shieldCores[i].x, this._model.shieldCores[i].y, this._model.shieldCores[i].z, false);
        }

        // 6. Signal Beacon Hack Zone (Single minimal thin ground boundary line!)
        if (this._model.hackZone) {
            const hz = this._model.hackZone;
            const root = new Laya.Sprite3D();
            root.transform.localPosition = new Laya.Vector3(hz.x, hz.y, hz.z);
            this._matHackRing.albedoColor = this._colHackIdle;
            Scene3DHelper.addGroundDecal(root, hz.radius * 2, hz.radius * 2, this._matHackRing, 0, 0.06, 0);
            const beam = Scene3DHelper.addCylinder(root, 0.08, 9.0, this._matHackBeam, 0, 4.5, 0);
            Scene3DHelper.addCylinder(root, 1.1, 0.35, this._matPadBase, 0, 0.18, 0);
            this._stageRoot.addChild(root);
            this._hackZoneNode = { root, ringMat: this._matHackRing, beam, insideState: false };
        }

        // 6b. Mid-Floor Risk-Reward Tactical Overclock Terminal (Clean pedestal, zero neon floor ring)
        if (this._model.overclockTerminal) {
            const ot = this._model.overclockTerminal;
            const root = new Laya.Sprite3D();
            root.transform.localPosition = new Laya.Vector3(ot.x, ot.y, ot.z);
            Scene3DHelper.addCylinder(root, 1.3, 0.36, this._matPadBase, 0, 0.18, 0);
            const crystal = new Laya.Sprite3D();
            crystal.transform.localPosition = new Laya.Vector3(0, 1.48, 0);
            Scene3DHelper.addBox(crystal, 0.65, 1.15, 0.65, this._matOcAmber, 0, 0, 0);
            Scene3DHelper.addBox(crystal, 0.96, 0.18, 0.96, this._matOcViolet, 0, 0, 0);
            root.addChild(crystal);
            this._stageRoot.addChild(root);
            this._overclockNode = { root, crystal };
        }

        // 6c. Mid-Floor Tactical Weapon Overforge Anvil (Clean pedestal, zero neon floor ring)
        this._forgeNode = null;
        if (this._model.forgeStation) {
            const fs = this._model.forgeStation;
            const root = new Laya.Sprite3D();
            root.transform.localPosition = new Laya.Vector3(fs.x, fs.y, fs.z);
            Scene3DHelper.addCylinder(root, 1.35, 0.42, this._matPadBase, 0, 0.21, 0);
            const anvil = new Laya.Sprite3D();
            anvil.transform.localPosition = new Laya.Vector3(0, 1.42, 0);
            Scene3DHelper.addBox(anvil, 1.15, 0.28, 0.46, this._matForgeCyan, 0, 0, 0);
            Scene3DHelper.addBox(anvil, 0.36, 0.72, 0.36, this._matForgeCrimson, 0, 0.32, 0);
            root.addChild(anvil);
            this._stageRoot.addChild(root);
            this._forgeNode = { root, anvil };
        }

        // 7. FINAL / ENDLESS BOSS — Articulated 4.2m Boss Archetypes (OMEGA / VALKYRIE / INFERNO / MIRAGE)!
        if (this._model.boss) {
            const b = this._model.boss;
            const root = new Laya.Sprite3D();
            root.transform.localPosition = new Laya.Vector3(b.x, b.y, b.z);
            const armorHex =
                b.variant === 'valkyrie' ? '#6D28D9' : b.variant === 'inferno' ? '#9A3412' : b.variant === 'mirage' ? '#0E7490' : '#B91C1C';
            const armorP2Hex =
                b.variant === 'valkyrie' ? '#7C3AED' : b.variant === 'inferno' ? '#C2410C' : b.variant === 'mirage' ? '#0891B2' : '#991B1B';
            const trimHex =
                b.variant === 'valkyrie' ? '#38BDF8' : b.variant === 'inferno' ? '#F97316' : b.variant === 'mirage' ? '#E879F9' : '#FACC15';
            const coreHex =
                b.variant === 'valkyrie' ? '#E879F9' : b.variant === 'inferno' ? '#FDE047' : b.variant === 'mirage' ? '#67E8F9' : '#22D3EE';
            const armorP1Color = Scene3DHelper.hexColor(armorHex);
            const armorP2Color = Scene3DHelper.hexColor(armorP2Hex);
            const coreColor = Scene3DHelper.hexColor(coreHex);
            this._matBossArmor.albedoColor = armorP1Color;
            this._matBossTrim.albedoColor = Scene3DHelper.hexColor(trimHex);
            this._matBossCore.albedoColor = coreColor;
            this._matBossCoreHalo.albedoColor = Scene3DHelper.hexColor(coreHex, 0.78);
            const armorMat = this._matBossArmor;
            const darkMat = this._matBossDark;
            const goldMat = this._matBossTrim;
            const coreMat = this._matBossCore;
            const fallbackParts = new Laya.Sprite3D();
            root.addChild(fallbackParts);
            const glbHolder = new Laya.Sprite3D();
            root.addChild(glbHolder);
            // Persistent glowing Boss weakpoint core + additive halo on glbHolder (stays visible even after Boss GLB hides fallbackParts!)
            const coreHalo = new Laya.Sprite3D();
            coreHalo.transform.localPosition = new Laya.Vector3(0, 2.55, 0.92);
            Scene3DHelper.addSphere(coreHalo, 0.44, coreMat, 0, 0, 0);
            const haloQuad = Scene3DHelper.addGroundDecal(coreHalo, 1.55, 1.55, this._matBossCoreHalo, 0, 0, 0.14);
            haloQuad.transform.localRotationEuler = new Laya.Vector3(90, 0, 0);
            glbHolder.addChild(coreHalo);
            // Heavy armored legs & stance (fallback before sculpted GLB loads)
            Scene3DHelper.addBox(fallbackParts, 0.72, 1.75, 0.82, darkMat, -0.78, 0.88, 0);
            Scene3DHelper.addBox(fallbackParts, 0.72, 1.75, 0.82, darkMat, 0.78, 0.88, 0);
            Scene3DHelper.addBox(fallbackParts, 0.88, 0.35, 1.15, armorMat, -0.78, 0.18, 0.12);
            Scene3DHelper.addBox(fallbackParts, 0.88, 0.35, 1.15, armorMat, 0.78, 0.18, 0.12);
            // Articulated upper torso
            const torso = new Laya.Sprite3D();
            torso.transform.localPosition = new Laya.Vector3(0, 2.45, 0);
            Scene3DHelper.addBox(torso, 2.35, 1.65, 1.45, armorMat, 0, 0, 0);
            // Variant-Specific Iconic 3D Attachments!
            if (b.variant === 'valkyrie') {
                // Swept glowing twin aerial jet-wings!
                const wL = Scene3DHelper.addBox(torso, 3.2, 0.24, 1.1, goldMat, -2.6, 0.75, -0.35);
                wL.transform.localRotationEuler = new Laya.Vector3(0, 0, 22);
                const wR = Scene3DHelper.addBox(torso, 3.2, 0.24, 1.1, goldMat, 2.6, 0.75, -0.35);
                wR.transform.localRotationEuler = new Laya.Vector3(0, 0, -22);
                const wL2 = Scene3DHelper.addBox(torso, 2.4, 0.18, 0.8, coreMat, -2.2, 0.15, -0.45);
                wL2.transform.localRotationEuler = new Laya.Vector3(0, 0, 12);
                const wR2 = Scene3DHelper.addBox(torso, 2.4, 0.18, 0.8, coreMat, 2.2, 0.15, -0.45);
                wR2.transform.localRotationEuler = new Laya.Vector3(0, 0, -12);
            } else if (b.variant === 'inferno') {
                // Towering molten twin dorsal mortar stacks!
                Scene3DHelper.addCylinder(torso, 0.56, 1.8, darkMat, -1.25, 1.35, -0.4);
                Scene3DHelper.addCylinder(torso, 0.56, 1.8, darkMat, 1.25, 1.35, -0.4);
                Scene3DHelper.addSphere(torso, 0.52, goldMat, -1.25, 2.25, -0.4);
                Scene3DHelper.addSphere(torso, 0.52, goldMat, 1.25, 2.25, -0.4);
            }
            // Twin heavy shoulder missile pods + trim
            Scene3DHelper.addBox(torso, 0.85, 0.95, 1.1, darkMat, -1.55, 0.65, 0.1);
            Scene3DHelper.addBox(torso, 0.85, 0.95, 1.1, darkMat, 1.55, 0.65, 0.1);
            Scene3DHelper.addBox(torso, 0.9, 0.18, 1.15, goldMat, -1.55, 1.15, 0.1);
            Scene3DHelper.addBox(torso, 0.9, 0.18, 1.15, goldMat, 1.55, 1.15, 0.1);
            // Heavy Twin Plasma Cannons on arms
            Scene3DHelper.addBox(torso, 0.52, 0.52, 2.0, darkMat, -1.58, -0.25, 0.85);
            Scene3DHelper.addBox(torso, 0.52, 0.52, 2.0, darkMat, 1.58, -0.25, 0.85);
            // Angular Mech Head + Glowing Visor
            Scene3DHelper.addBox(torso, 0.98, 0.68, 0.92, armorMat, 0, 1.18, 0.12);
            Scene3DHelper.addBox(torso, 0.84, 0.22, 0.25, goldMat, 0, 1.2, 0.52);
            // Glowing Cyan Reactor Chest Core Weakpoint!
            const coreNode = Scene3DHelper.addSphere(torso, 0.78, coreMat, 0, 0.08, 0.72);
            fallbackParts.addChild(torso);
            // Phase 2 Invulnerable Aegis Energy Dome
            const shieldDome = Scene3DHelper.addSphere(root, 4.9, this._matBossShieldDome, 0, 2.2, 0);
            shieldDome.active = false;
            // Telegraphed Ground-Slam Warning Ring (unit 1x1 decal scaled dynamically to slamRange * 2 in _sync3D!)
            const slamRing = Scene3DHelper.addGroundDecal(root, 1.0, 1.0, this._matBossSlamRing, 0, 0.08, 0);
            slamRing.active = false;

            this._stageRoot.addChild(root);
            this._bossVis = {
                root,
                torso,
                fallbackParts,
                glbHolder,
                glb: null,
                variant: b.variant,
                flashState: 0,
                coreNode,
                coreHalo,
                coreHex,
                coreColor,
                armorP1Color,
                armorP2Color,
                haloColorTmp: new Laya.Color(coreColor.r, coreColor.g, coreColor.b, 0.78),
                lastBossVuln: null,
                armorColorKey: -1,
                shieldDome,
                slamRing,
                armorMat,
            };
            this._attachBossGlb();
        }
    }

    private _createCoreVisual(id: string, x: number, y: number, z: number, isBossCrystal: boolean): void {
        if (this._coreNodes.has(id)) return;
        const root = new Laya.Sprite3D();
        root.transform.localPosition = new Laya.Vector3(x, y, z);
        const coreMat = isBossCrystal ? this._matCoreBoss : this._matCoreStage;
        const trimMat = isBossCrystal ? this._matCoreBossTrim : this._matCoreStageTrim;
        Scene3DHelper.addCylinder(root, 1.35, 0.4, this._matPadBase, 0, 0.2, 0);
        const spinner = new Laya.Sprite3D();
        spinner.transform.localPosition = new Laya.Vector3(0, 1.45, 0);
        Scene3DHelper.addBox(spinner, 0.85, 1.55, 0.85, coreMat, 0, 0, 0);
        Scene3DHelper.addBox(spinner, 1.25, 0.16, 1.25, trimMat, 0, 0, 0);
        root.addChild(spinner);
        this._stageRoot.addChild(root);
        this._coreNodes.set(id, { root, spinner });
    }

    private _initVfxPools(): void {
        for (let i = 0; i < MAX_SPARK_3D; i++) {
            const node = Scene3DHelper.addBox(this._scene, 0.14, 0.14, 0.22, i % 3 === 0 ? this._matSparkCyan : this._matSparkGold, 0, -50, 0);
            node.active = false;
            const mr = node.getComponent(Laya.MeshRenderer);
            this._sparks3D.push({
                node,
                mr,
                x: 0,
                y: -50,
                z: 0,
                vx: 0,
                vy: 0,
                vz: 0,
                rx: 0,
                ry: 0,
                scale: 1,
                bounce: 0.35,
                life: 0,
                active: false,
            });
        }
        // 3D spinning brass shell casings
        for (let i = 0; i < MAX_SHELL_3D; i++) {
            const node = Scene3DHelper.addBox(this._scene, 0.035, 0.035, 0.095, this._matShellBrass, 0, -50, 0);
            node.active = false;
            this._shells3D.push({ node, x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, life: 0, active: false });
        }
        // 3D additive camera-facing impact starburst flashes
        for (let i = 0; i < MAX_IMPACT_STARS; i++) {
            const holder = new Laya.Sprite3D();
            const quad = Scene3DHelper.addGroundDecal(holder, 1.0, 1.0, this._matStarFlash, 0, 0, 0, 0);
            quad.transform.localRotationEuler = new Laya.Vector3(90, 0, 0);
            holder.active = false;
            this._scene.addChild(holder);
            this._impactStars.push({ node: holder, x: 0, y: -50, z: 0, baseScale: 1, rotZ: 0, life: 0, maxLife: 0.12, active: false });
        }
        // Subdued 3D expanding shockwave rings (strictly for heavy AoE blasts only)
        for (let i = 0; i < MAX_SHOCK_RINGS; i++) {
            const mat = Scene3DHelper.makeDecalMat(this._texHollowRing, '#FACC15', 0.38, true);
            const node = Scene3DHelper.addGroundDecal(this._scene, 1.0, 1.0, mat, 0, -50, 0, 0);
            node.active = false;
            this._shockRings.push({
                node,
                mat,
                color: Scene3DHelper.hexColor('#FACC15', 0.38),
                x: 0,
                y: -50,
                z: 0,
                startR: 0.4,
                endR: 2.6,
                life: 0,
                maxLife: 0.28,
                active: false,
            });
        }
        // Depth-tested 3D Grapple Hook Claw + expanding cyan/gold latch ring oriented along tether vector!
        this._matGrappleClawCyan = Scene3DHelper.makeUnlitMat('#38BDF8');
        this._matGrappleClawGold = Scene3DHelper.makeUnlitMat('#FACC15');
        this._matGrappleLatchRing = Scene3DHelper.makeDecalMat(this._texHollowRing, '#38BDF8', 0.92, true);
        this._grappleClawRoot = new Laya.Sprite3D();
        // Mechanical winch ferrule pointing back along +Z toward player gauntlet
        Scene3DHelper.addBox(this._grappleClawRoot, 0.16, 0.16, 0.28, this._matPadBase, 0, 0, 0.12);
        const clawCore = Scene3DHelper.addSphere(this._grappleClawRoot, 0.22, this._matGrappleClawCyan, 0, 0, 0.02);
        this._grappleClawCoreMr = clawCore.getComponent(Laya.MeshRenderer);
        // 3 splayed metallic grappling prongs gripping into target surface (-Z)
        for (let p = 0; p < 3; p++) {
            const holder = new Laya.Sprite3D();
            holder.transform.localRotationEuler = new Laya.Vector3(0, 0, p * 120);
            const arm = Scene3DHelper.addBox(holder, 0.055, 0.075, 0.34, this._matCopingSlate, 0, 0.14, -0.05);
            arm.transform.localRotationEuler = new Laya.Vector3(34, 0, 0);
            const tip = Scene3DHelper.addBox(holder, 0.045, 0.045, 0.14, this._matGrappleClawCyan, 0, 0.21, -0.22);
            tip.transform.localRotationEuler = new Laya.Vector3(-22, 0, 0);
            this._grappleClawRoot.addChild(holder);
        }
        // Depth-tested expanding cyan/gold latch ring in local XY plane perpendicular to tether
        this._grappleLatchRing = Scene3DHelper.addGroundDecal(this._grappleClawRoot, 1.0, 1.0, this._matGrappleLatchRing, 0, 0, 0.04);
        this._grappleLatchRing.transform.localRotationEuler = new Laya.Vector3(90, 0, 0);
        this._grappleLatchRing.active = false;
        this._grappleClawRoot.active = false;
        this._scene.addChild(this._grappleClawRoot);
        for (let i = 0; i < MAX_SIPHON_ORBS; i++) {
            this._siphonOrbs.push({ active: false, sx: 0, sy: 0, cx: 0, cy: 0, t: 0, dur: 0.45 });
        }

        const matGrenade = Scene3DHelper.makeLitMat('#374151', null, 1, 1, 0.4, 0.5);
        const matPin = Scene3DHelper.makeUnlitMat('#EF4444');
        for (let i = 0; i < MAX_GRENADE_NODES; i++) {
            const gRoot = new Laya.Sprite3D();
            Scene3DHelper.addSphere(gRoot, 0.34, matGrenade, 0, 0, 0);
            Scene3DHelper.addSphere(gRoot, 0.13, matPin, 0, 0.2, 0);
            gRoot.active = false;
            this._scene.addChild(gRoot);
            this._grenadeNodes.push(gRoot);
        }
        // Physical 3D glowing emerald Plasma Rockets for Rotary Launcher [5]!
        const matPlasmaOuter = Scene3DHelper.makeUnlitMat('#10B981');
        const matPlasmaCore = Scene3DHelper.makeUnlitMat('#ECFDF5');
        for (let i = 0; i < MAX_ROCKET_NODES; i++) {
            const rRoot = new Laya.Sprite3D();
            Scene3DHelper.addSphere(rRoot, 0.36, matPlasmaOuter, 0, 0, 0);
            Scene3DHelper.addSphere(rRoot, 0.20, matPlasmaCore, 0, 0, 0);
            Scene3DHelper.addBox(rRoot, 0.14, 0.14, 0.65, matPlasmaOuter, 0, 0, -0.25);
            rRoot.active = false;
            this._scene.addChild(rRoot);
            this._rocketNodes.push(rRoot);
        }
        // Pooled Parryable Enemy Orbs (High-Contrast Crimson-Magenta #FF1E56 + Dark Core + Velocity Streak -> Golden when Parried!)
        this._matOrbEnemy = Scene3DHelper.makeUnlitMat('#FF1E56', 0.64);
        this._matOrbEnemyCore = Scene3DHelper.makeUnlitMat('#190412');
        this._matOrbEnemyStreak = Scene3DHelper.makeUnlitMat('#FF1E56', 0.52);
        this._matOrbParry = Scene3DHelper.makeUnlitMat('#FACC15', 0.72);
        this._matOrbParryCore = Scene3DHelper.makeUnlitMat('#FFFFFF');
        this._matOrbParryStreak = Scene3DHelper.makeUnlitMat('#FEF08A', 0.65);
        for (let i = 0; i < MAX_ORB_NODES; i++) {
            const oRoot = new Laya.Sprite3D();
            const inner = Scene3DHelper.addSphere(oRoot, 0.34, this._matOrbEnemyCore, 0, 0, 0);
            const outer = Scene3DHelper.addSphere(oRoot, 0.66, this._matOrbEnemy, 0, 0, 0);
            const streak = Scene3DHelper.addBox(oRoot, 0.16, 0.16, 1.35, this._matOrbEnemyStreak, 0, 0, -0.78);
            oRoot.active = false;
            this._scene.addChild(oRoot);
            const outerMr = outer.getComponent(Laya.MeshRenderer);
            const innerMr = inner.getComponent(Laya.MeshRenderer);
            const streakMr = streak.getComponent(Laya.MeshRenderer);
            if (outerMr && innerMr && streakMr) this._orbNodes.push({ root: oRoot, outerMr, innerMr, streakMr });
        }
        // Tactical Stasis Hover-Drone [Q] (Upgrades seamlessly to Tripo enemy_drone.glb!)
        this._droneNode = new Laya.Sprite3D();
        const droneFb = new Laya.Sprite3D();
        this._droneNode.addChild(droneFb);
        this._droneFallback = droneFb;
        const matDroneBody = Scene3DHelper.makeLitMat('#E2E8F0', null, 1, 1, 0.4, 0.5);
        const matDroneEye = Scene3DHelper.makeUnlitMat('#22D3EE');
        Scene3DHelper.addSphere(droneFb, 0.48, matDroneBody, 0, 0, 0);
        Scene3DHelper.addBox(droneFb, 1.05, 0.08, 0.20, matDroneEye, 0, 0.08, 0);
        Scene3DHelper.addBox(droneFb, 0.20, 0.08, 1.05, matDroneEye, 0, 0.08, 0);
        Scene3DHelper.addSphere(droneFb, 0.22, matDroneEye, 0, 0, 0.24);
        this._droneNode.active = false;
        this._scene.addChild(this._droneNode);

        // 3D Translucent Cyan Hologram Speedrun Ghost Runner + Stage 12 Afterimage Trail (subdued & proximity-culled!)
        this._ghostNode = new Laya.Sprite3D();
        const matGhostBody = Scene3DHelper.makeUnlitMat('#22D3EE', 0.34);
        const matGhostCore = Scene3DHelper.makeUnlitMat('#7DD3FC', 0.56);
        const matGhostAccent = Scene3DHelper.makeUnlitMat('#38BDF8', 0.52);
        Scene3DHelper.addBox(this._ghostNode, 0.56, 1.0, 0.38, matGhostBody, 0, 1.1, 0);
        Scene3DHelper.addSphere(this._ghostNode, 0.34, matGhostCore, 0, 1.84, 0);
        Scene3DHelper.addBox(this._ghostNode, 0.32, 0.12, 0.28, matGhostAccent, 0, 1.86, 0.14);
        Scene3DHelper.addBox(this._ghostNode, 0.22, 0.76, 0.22, matGhostBody, -0.18, 0.4, 0);
        Scene3DHelper.addBox(this._ghostNode, 0.22, 0.76, 0.22, matGhostBody, 0.18, 0.4, 0);
        Scene3DHelper.addBox(this._ghostNode, 0.22, 0.24, 0.30, matGhostAccent, -0.42, 1.44, 0);
        Scene3DHelper.addBox(this._ghostNode, 0.22, 0.24, 0.30, matGhostAccent, 0.42, 1.44, 0);
        this._ghostNode.active = false;
        this._scene.addChild(this._ghostNode);
        this._socialGhostTrail = [];
        for (let gi = 0; gi < 4; gi++) {
            const tr = new Laya.Sprite3D();
            const matTr = Scene3DHelper.makeUnlitMat('#38BDF8', 0.22 - gi * 0.045);
            Scene3DHelper.addSphere(tr, 0.22 - gi * 0.035, matTr, 0, 1.25, 0);
            tr.active = false;
            this._scene.addChild(tr);
            this._socialGhostTrail.push(tr);
        }

        // Stage 13: Rotating Golden 3D Collectible Intel Tape + Minimal Hairline Beacon!
        this._intelTapeNode = new Laya.Sprite3D();
        const matIntelGold = Scene3DHelper.makeUnlitMat('#FACC15', 0.94);
        const matIntelBeam = Scene3DHelper.makeUnlitMat('#FDE047', 0.16);
        this._intelTapeCore = new Laya.Sprite3D();
        Scene3DHelper.addBox(this._intelTapeCore, 0.72, 0.44, 0.24, matIntelGold, 0, 0, 0);
        Scene3DHelper.addBox(this._intelTapeCore, 0.22, 0.22, 0.28, matGhostCore, -0.18, 0, 0);
        Scene3DHelper.addBox(this._intelTapeCore, 0.22, 0.22, 0.28, matGhostCore, 0.18, 0, 0);
        this._intelTapeNode.addChild(this._intelTapeCore);
        Scene3DHelper.addCylinder(this._intelTapeNode, 0.04, 4.2, matIntelBeam, 0, 2.0, 0);
        this._intelTapeNode.active = false;
        this._scene.addChild(this._intelTapeNode);

        // 3D Gravity Vortex Singularity Pool (Sniper Branch B — clean core + orbiting arms, no flat halo decal)
        const matVortexCore = Scene3DHelper.makeUnlitMat('#1E0B36');
        const matVortexGlow = Scene3DHelper.makeUnlitMat('#C084FC', 0.55);
        const matVortexCyan = Scene3DHelper.makeUnlitMat('#67E8F9', 0.78);
        for (let i = 0; i < 2; i++) {
            const root = new Laya.Sprite3D();
            Scene3DHelper.addSphere(root, 1.05, matVortexCore, 0, 0, 0);
            Scene3DHelper.addSphere(root, 1.48, matVortexGlow, 0, 0, 0);
            const ringA = new Laya.Sprite3D();
            Scene3DHelper.addBox(ringA, 3.2, 0.10, 0.14, matVortexCyan, 0, 0, 0);
            Scene3DHelper.addBox(ringA, 0.14, 0.10, 3.2, matVortexCyan, 0, 0, 0);
            root.addChild(ringA);
            const ringB = new Laya.Sprite3D();
            Scene3DHelper.addBox(ringB, 2.6, 0.12, 0.14, matVortexGlow, 0, 0, 0);
            Scene3DHelper.addBox(ringB, 0.14, 2.6, 0.12, matVortexGlow, 0, 0, 0);
            root.addChild(ringB);
            root.active = false;
            this._scene.addChild(root);
            this._vortexNodes.push({ root, ringA, ringB });
        }
        for (let i = 0; i < MAX_BURST_ORBS; i++) {
            this._burstOrbs.push({
                active: false,
                wx: 0,
                wy: 0,
                wz: 0,
                ox: 0,
                oy: 0,
                vx: 0,
                vy: 0,
                radius: 8,
                color: '#FFFFFF',
                isStreak: false,
                life: 0,
                maxLife: 0.22,
            });
        }
        for (let i = 0; i < MAX_FLOATS; i++) {
            this._floats.push({
                active: false,
                wx: 0,
                wy: 0,
                wz: 0,
                text: '',
                color: '#EF4444',
                size: 26,
                life: 0,
                maxLife: 0.55,
            });
        }
    }

    private _createBotVisual(bot: ArenaBot): BotVisual3D {
        const root = new Laya.Sprite3D();
        const animRoot = new Laya.Sprite3D();
        root.addChild(animRoot);

        // Soft grounded radial contact shadow right beneath feet!
        const shadowNode = Scene3DHelper.addGroundDecal(root, 1.55, 1.55, this._matShadow, 0, 0.03, 0);

        const fallbackRoot = new Laya.Sprite3D();
        animRoot.addChild(fallbackRoot);

        const fallbackMat = bot.role === 'drone' ? this._matDroneCore : this._getBotArmorMat(bot.team, bot.role);
        const fallbackRenderers: Laya.MeshRenderer[] = [];

        let legL: Laya.Sprite3D;
        let legR: Laya.Sprite3D;
        let shieldNode: Laya.Sprite3D | null = null;
        let haloNode: Laya.Sprite3D | null = null;
        let bladeL: Laya.Sprite3D | null = null;
        let bladeR: Laya.Sprite3D | null = null;
        let visorPip: Laya.Sprite3D | null = null;

        if (bot.role === 'drone') {
            // Futuristic hovering quad-thruster Jet-Drone silhouette (clean, no overhead ring)
            Scene3DHelper.addBox(fallbackRoot, 1.05, 0.65, 1.05, this._matDroneCore, 0, 0.9, 0);
            Scene3DHelper.addBox(fallbackRoot, 0.52, 0.28, 0.16, this._matDroneEye, 0, 0.92, 0.55);
            legL = Scene3DHelper.addBox(fallbackRoot, 0.95, 0.14, 0.34, this._matDroneWing, -0.82, 1.0, 0);
            legR = Scene3DHelper.addBox(fallbackRoot, 0.95, 0.14, 0.34, this._matDroneWing, 0.82, 1.0, 0);
        } else {
            legL = Scene3DHelper.addBox(fallbackRoot, 0.34, 0.66, 0.34, fallbackMat, -0.22, 0.33, 0);
            legR = Scene3DHelper.addBox(fallbackRoot, 0.34, 0.66, 0.34, fallbackMat, 0.22, 0.33, 0);
            const torsoBox = Scene3DHelper.addBox(fallbackRoot, 0.92, 0.88, 0.58, fallbackMat, 0, 1.05, 0);
            const headBox = Scene3DHelper.addBox(fallbackRoot, 0.62, 0.58, 0.58, fallbackMat, 0, 1.72, 0);
            const armorNodes = [legL, legR, torsoBox, headBox];
            for (let ai = 0; ai < armorNodes.length; ai++) {
                const mr = armorNodes[ai].getComponent(Laya.MeshRenderer);
                if (mr) fallbackRenderers.push(mr);
            }
            // Bright visor / head-crest pip on animRoot at y=1.72 for crisp distant headshot acquisition (stays visible with GLB!)
            const visorMat =
                bot.team === 'blue'
                    ? this._matHeadVisorBlue
                    : bot.role === 'sniper'
                      ? this._matHeadVisorSniper
                      : bot.role === 'rusher'
                        ? this._matHeadVisorRusher
                        : this._matHeadVisorRed;
            visorPip = Scene3DHelper.addBox(animRoot, 0.36, 0.11, 0.16, visorMat, 0, 1.72, 0.27);
            if (bot.role === 'rusher') {
                // Twin glowing crimson cyber-blades parented directly to animRoot so GLB load NEVER hides them!
                bladeL = Scene3DHelper.addBox(animRoot, 0.10, 0.14, 1.24, this._matRusherBlade, -0.58, 1.06, 0.56);
                bladeR = Scene3DHelper.addBox(animRoot, 0.10, 0.14, 1.24, this._matRusherBlade, 0.58, 1.06, 0.56);
                haloNode = Scene3DHelper.addBox(animRoot, 0.34, 0.14, 0.14, this._matRusherBlade, 0, 2.16, 0.12);
            } else {
                Scene3DHelper.addBox(fallbackRoot, 0.16, 0.18, 0.72, this._matBotGun, 0.52, 1.12, 0.35);
            }
            if (bot.role === 'shield') {
                shieldNode = Scene3DHelper.addBox(animRoot, 1.42, 1.66, 0.10, this._matEnergyShield, 0, 1.05, 0.80);
            } else if (bot.role === 'sniper') {
                haloNode = Scene3DHelper.addBox(animRoot, 0.22, 0.22, 0.22, this._matSniperPip, 0, 2.18, 0.1);
            }
        }

        this._scene.addChild(root);
        const vis: BotVisual3D = {
            root,
            animRoot,
            shadowNode,
            fallbackRoot,
            fallbackRenderers,
            team: bot.team,
            role: bot.role,
            legL,
            legR,
            glb: null,
            shieldNode,
            haloNode,
            bladeL,
            bladeR,
            visorPip,
            flashState: 0,
            hitSquash: 0,
            dyingTimer: 0,
            dyingMax: 0.56,
            dyingDirX: 0,
            dyingDirZ: -1,
            dyingFallPitch: -86,
            dyingFallRoll: 18,
            dyingX: bot.x,
            dyingY: bot.y,
            dyingZ: bot.z,
            dyingYaw: bot.yaw,
            dyingVy: 0,
        };
        if (bot.role === 'drone' ? this._dronePrefab : this._fighterPrefab) this._attachFighterGlb(vis);
        return vis;
    }

    // ==================== Commercial 3D + 2D Hit / Kill / Shell / Siphon VFX ====================

    private _spawnImpactStar(wx: number, wy: number, wz: number, scale: number): void {
        const camPos = this._camera.transform.position;
        if (Math.hypot(wx - camPos.x, wy - camPos.y, wz - camPos.z) < 1.2) return;
        const st = this._impactStars[this._starCursor];
        this._starCursor = (this._starCursor + 1) % MAX_IMPACT_STARS;
        const clampedScale = Math.min(1.05, Math.max(0.28, scale * 0.68));
        st.active = true;
        st.x = wx;
        st.y = wy;
        st.z = wz;
        st.baseScale = clampedScale;
        st.rotZ = Math.random() * 360;
        st.maxLife = 0.11;
        st.life = 0.11;
        st.node.active = true;
        this._tmpV1.setValue(wx, wy, wz);
        st.node.transform.localPosition = this._tmpV1;
        this._tmpV1.setValue(clampedScale, clampedScale, clampedScale);
        st.node.transform.localScale = this._tmpV1;
    }

    private _spawnShockRing(wx: number, wy: number, wz: number, startR: number, endR: number, hex: string, maxLife: number): void {
        // Subdued, crisp blast ripple: smaller radius, shorter life, low alpha so sparks/tracers lead combat readability!
        const r = this._shockRings[this._ringCursor];
        this._ringCursor = (this._ringCursor + 1) % MAX_SHOCK_RINGS;
        const scaledStart = Math.max(0.35, startR * 0.55);
        const scaledEnd = Math.min(3.4, Math.max(scaledStart + 0.8, endR * 0.44));
        const dur = Math.max(0.16, maxLife * 0.62);
        r.active = true;
        r.x = wx;
        r.y = wy;
        r.z = wz;
        r.startR = scaledStart;
        r.endR = scaledEnd;
        r.life = dur;
        r.maxLife = dur;
        const c = Scene3DHelper.hexColor(hex);
        r.color.setValue(c.r, c.g, c.b, 0.36);
        r.mat.albedoColor = r.color;
        r.node.active = true;
        this._tmpV1.setValue(wx, wy, wz);
        r.node.transform.localPosition = this._tmpV1;
        this._tmpV1.setValue(scaledStart, 1, scaledStart);
        r.node.transform.localScale = this._tmpV1;
    }

    private _ejectShellCasing(kind: 'standard' | 'sniper' = 'standard'): void {
        const m = this._model;
        const sh = this._shells3D[this._shellCursor];
        this._shellCursor = (this._shellCursor + 1) % MAX_SHELL_3D;
        const ads = this._adsVisual;
        // True camera-space ejection port (0.26 * (1 - ads), -0.10, -0.38) transformed by camera right/up/fwd!
        const portX = 0.26 * (1 - ads);
        const portY = -0.10;
        const portFwd = 0.38;
        sh.active = true;
        sh.x = this._liveEyeX + this._liveCamRightX * portX + this._liveCamUpX * portY + this._liveCamFwdX * portFwd;
        sh.y = this._liveEyeY + this._liveCamRightY * portX + this._liveCamUpY * portY + this._liveCamFwdY * portFwd;
        sh.z = this._liveEyeZ + this._liveCamRightZ * portX + this._liveCamUpZ * portY + this._liveCamFwdZ * portFwd;
        const rightSpd = (kind === 'sniper' ? 3.2 : 2.5) + Math.random() * 1.4;
        const upSpd = (kind === 'sniper' ? 2.7 : 2.2) + Math.random() * 1.2;
        const fwdSpd = -0.45 + Math.random() * 0.55;
        sh.vx = this._liveCamRightX * rightSpd + this._liveCamUpX * upSpd + this._liveCamFwdX * fwdSpd + m.vx * 0.42;
        sh.vy = this._liveCamRightY * rightSpd + this._liveCamUpY * upSpd + this._liveCamFwdY * fwdSpd + m.vy * 0.35;
        sh.vz = this._liveCamRightZ * rightSpd + this._liveCamUpZ * upSpd + this._liveCamFwdZ * fwdSpd + m.vz * 0.42;
        sh.rx = Math.random() * 360;
        sh.ry = Math.random() * 360;
        sh.life = kind === 'sniper' ? 0.92 : 0.72;
        this._tmpV1.setValue(sh.x, sh.y, sh.z);
        sh.node.transform.localPosition = this._tmpV1;
        this._tmpV1.setValue(sh.rx, sh.ry, 0);
        sh.node.transform.localRotationEuler = this._tmpV1;
        const sc = kind === 'sniper' ? 1.38 : 1.0;
        this._tmpV1.setValue(0.035 * sc, 0.035 * sc, 0.095 * sc);
        sh.node.transform.localScale = this._tmpV1;
        sh.node.active = true;
    }

    private _spawnSiphonOrbs(wx: number, wy: number, wz: number): void {
        const pt = Scene3DHelper.projectToVirtualInto(this._camera, this._vp, wx, wy, wz, this._projA);
        const sx = pt.visible ? pt.x : W * 0.5;
        const sy = pt.visible ? pt.y : H * 0.5;
        for (let i = 0; i < 3; i++) {
            const o = this._siphonOrbs[this._siphonCursor];
            this._siphonCursor = (this._siphonCursor + 1) % MAX_SIPHON_ORBS;
            o.active = true;
            o.sx = sx + (Math.random() - 0.5) * 44;
            o.sy = sy + (Math.random() - 0.5) * 34;
            o.cx = (sx + 160) * 0.5 + (Math.random() - 0.5) * 180;
            o.cy = Math.min(sy, H - 140) - 60 - Math.random() * 80;
            o.t = 0;
            o.dur = 0.38 + i * 0.07;
        }
    }

    private _spawnImpactBurst(wx: number, wy: number, wz: number, heavy: boolean, hitBot = true): void {
        const camPos = this._camera.transform.position;
        if (Math.hypot(wx - camPos.x, wy - camPos.y, wz - camPos.z) < 1.2) return;
        // Material-branched VFX: crisp spark streaks + tiny micro-core flecks (NEVER big flat opaque polygons!)
        const palette = hitBot
            ? ['#FFFFFF', '#FEF08A', '#FACC15', '#FF5500', '#FB923C']
            : ['#CBD5E1', '#94A3B8', '#E2E8F0', '#F8FAFC', '#64748B'];
        const count = heavy ? 14 : hitBot ? 9 : 7;
        for (let i = 0; i < count; i++) {
            const o = this._burstOrbs[this._orbCursor];
            this._orbCursor = (this._orbCursor + 1) % MAX_BURST_ORBS;
            const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
            const isStreak = i >= Math.floor(count * 0.22);
            const speed = isStreak ? (heavy ? 245 : 165) + Math.random() * 140 : (heavy ? 70 : 42) + Math.random() * 40;
            o.active = true;
            o.wx = wx;
            o.wy = wy;
            o.wz = wz;
            o.ox = Math.cos(ang) * (isStreak ? 6 : 2);
            o.oy = Math.sin(ang) * (isStreak ? 6 : 2);
            o.vx = Math.cos(ang) * speed;
            o.vy = Math.sin(ang) * speed;
            o.radius = isStreak ? (heavy ? 2.6 : 1.9) : (heavy ? 5.5 : 3.8) + Math.random() * 2.5;
            o.color = palette[i % palette.length];
            o.isStreak = isStreak;
            o.maxLife = (heavy ? 0.22 : 0.16) + Math.random() * 0.06;
            o.life = o.maxLife;
        }
    }

    private _spawnSparks(wx: number, wy: number, wz: number, count: number, kind: 'bot' | 'wall' | 'cyan' = 'bot'): void {
        const camPos = this._camera.transform.position;
        for (let i = 0; i < count; i++) {
            const sp = this._sparks3D[this._sparkCursor];
            this._sparkCursor = (this._sparkCursor + 1) % MAX_SPARK_3D;
            sp.active = true;
            sp.x = wx;
            sp.y = wy;
            sp.z = wz;
            sp.vx = (Math.random() - 0.5) * (kind === 'wall' ? 9.5 : 12.5);
            sp.vy = (kind === 'wall' ? 2.2 : 3.2) + Math.random() * 6.8;
            sp.vz = (Math.random() - 0.5) * (kind === 'wall' ? 9.5 : 12.5);
            sp.rx = Math.random() * 360;
            sp.ry = Math.random() * 360;
            // Real-world metric scale on 1m unit box (0.05..0.10m crisp sparks — NEVER 1m+ giant cubes!)
            const sz = (kind === 'wall' ? 0.052 : 0.064) * (0.75 + Math.random() * 0.55);
            sp.scale = sz;
            sp.bounce = kind === 'wall' ? 0.52 : 0.32;
            sp.life = 0.24 + Math.random() * 0.2;
            if (sp.mr) {
                if (kind === 'cyan') {
                    sp.mr.sharedMaterial = i % 3 === 0 ? this._matSparkWallBright : this._matSparkCyan;
                } else if (kind === 'wall') {
                    sp.mr.sharedMaterial = i % 2 === 0 ? this._matSparkWallDust : this._matSparkWallBright;
                } else {
                    sp.mr.sharedMaterial = i % 2 === 0 ? this._matSparkOrange : this._matSparkGold;
                }
            }
            this._tmpV1.setValue(sp.x, sp.y, sp.z);
            sp.node.transform.localPosition = this._tmpV1;
            this._tmpV1.setValue(sp.rx, sp.ry, 0);
            sp.node.transform.localRotationEuler = this._tmpV1;
            this._tmpV1.setValue(sz, sz, sz * 1.65);
            sp.node.transform.localScale = this._tmpV1;
            sp.node.active = Math.hypot(sp.x - camPos.x, sp.y - camPos.y, sp.z - camPos.z) >= 1.2;
        }
    }

    private _spawnShatterCubes(
        wx: number,
        wy: number,
        wz: number,
        team: 'blue' | 'red',
        role: ArenaBot['role'],
        dirX: number,
        dirZ: number,
        count = 10
    ): void {
        const camPos = this._camera.transform.position;
        const primaryMat =
            role === 'drone'
                ? this._matSparkCyan
                : team === 'blue'
                  ? this._matSparkCyan
                  : role === 'sniper'
                    ? this._matSparkViolet
                    : role === 'rusher'
                      ? this._matSparkPink
                      : role === 'shield'
                        ? this._matSparkOrange
                        : this._matSparkRed;
        for (let i = 0; i < count; i++) {
            const sp = this._sparks3D[this._sparkCursor];
            this._sparkCursor = (this._sparkCursor + 1) % MAX_SPARK_3D;
            sp.active = true;
            sp.x = wx + (Math.random() - 0.5) * 0.55;
            sp.y = wy + (Math.random() - 0.5) * 0.65;
            sp.z = wz + (Math.random() - 0.5) * 0.55;
            sp.vx = dirX * (3.5 + Math.random() * 4.5) + (Math.random() - 0.5) * 9.5;
            sp.vy = 3.2 + Math.random() * 6.5;
            sp.vz = dirZ * (3.5 + Math.random() * 4.5) + (Math.random() - 0.5) * 9.5;
            sp.rx = Math.random() * 360;
            sp.ry = Math.random() * 360;
            // Crisp 11..21cm colored armor-shatter debris cubes on unit box!
            const sz = 0.11 + Math.random() * 0.10;
            sp.scale = sz;
            sp.bounce = 0.44;
            sp.life = 0.44 + Math.random() * 0.30;
            if (sp.mr) {
                sp.mr.sharedMaterial = i % 3 === 0 ? this._matSparkGold : primaryMat;
            }
            this._tmpV1.setValue(sp.x, sp.y, sp.z);
            sp.node.transform.localPosition = this._tmpV1;
            this._tmpV1.setValue(sp.rx, sp.ry, 0);
            sp.node.transform.localRotationEuler = this._tmpV1;
            this._tmpV1.setValue(sz, sz, sz * 0.78);
            sp.node.transform.localScale = this._tmpV1;
            sp.node.active = Math.hypot(sp.x - camPos.x, sp.y - camPos.y, sp.z - camPos.z) >= 1.2;
        }
    }

    private _spawnCyanShards(wx: number, wy: number, wz: number, count = 10): void {
        const camPos = this._camera.transform.position;
        for (let i = 0; i < count; i++) {
            const sp = this._sparks3D[this._sparkCursor];
            this._sparkCursor = (this._sparkCursor + 1) % MAX_SPARK_3D;
            sp.active = true;
            sp.x = wx + (Math.random() - 0.5) * 0.75;
            sp.y = wy + (Math.random() - 0.5) * 0.75;
            sp.z = wz + (Math.random() - 0.5) * 0.45;
            sp.vx = (Math.random() - 0.5) * 11.0;
            sp.vy = 2.6 + Math.random() * 5.8;
            sp.vz = (Math.random() - 0.5) * 11.0;
            sp.rx = Math.random() * 360;
            sp.ry = Math.random() * 360;
            // Crisp 13..22cm flat translucent cyan hex-shield shards on unit box!
            const sz = 0.13 + Math.random() * 0.09;
            sp.scale = sz;
            sp.bounce = 0.5;
            sp.life = 0.38 + Math.random() * 0.24;
            if (sp.mr) {
                sp.mr.sharedMaterial = i % 3 === 0 ? this._matSparkWallBright : this._matSparkCyan;
            }
            this._tmpV1.setValue(sp.x, sp.y, sp.z);
            sp.node.transform.localPosition = this._tmpV1;
            this._tmpV1.setValue(sp.rx, sp.ry, 0);
            sp.node.transform.localRotationEuler = this._tmpV1;
            this._tmpV1.setValue(sz * 1.15, sz * 1.15, sz * 0.24);
            sp.node.transform.localScale = this._tmpV1;
            sp.node.active = Math.hypot(sp.x - camPos.x, sp.y - camPos.y, sp.z - camPos.z) >= 1.2;
        }
    }

    private _spawnFloat(wx: number, wy: number, wz: number, text: string, color: string, size: number): void {
        for (let i = 0; i < MAX_FLOATS; i++) {
            const f = this._floats[i];
            if (!f.active) {
                f.active = true;
                f.wx = wx + (Math.random() - 0.5) * 0.5;
                f.wy = wy;
                f.wz = wz;
                f.text = text;
                f.color = color;
                f.size = size;
                f.life = 0.58;
                f.maxLife = 0.58;
                return;
            }
        }
    }

    private _showBanner(text: string, color: string): void {
        this._bannerText = text;
        this._bannerColor = color;
        this._bannerTimer = 2.0;
        this._pushFeed(text, color);
    }

    private _pushFeed(text: string, color: string): void {
        if (!text) return;
        this._feedItems.unshift({ text, color, life: 3.4 });
        if (this._feedItems.length > 3) this._feedItems.length = 3;
    }

    // ==================== Phase Transitions, Pointer Lock & Input ====================

    private _resolveBgmState(): AfpsBgmState {
        if (this._sfx.muted) return 'muted';
        if (this._phase !== 'play') return 'menu';
        const m = this._model;
        return (m.boss && m.boss.alive) || m.styleRank === 'SSS' ? 'boss' : 'play';
    }

    private _unlockAudio(): void {
        this._sfx.unlock();
        this._uiSfx.unlock();
        this._sfx.setBgmState(this._resolveBgmState());
    }

    private _setPhase(next: AfpsPhase): void {
        if (this._phase === next) return;
        this._phase = next;
        this._modalAnim = 0;
        this._ui.setHover(null);
        this._ui.setPressed(null);
        if (next !== 'play') {
            this._mouseDown = false;
            this._adsHeld = false;
            this._grappleHeld = false;
            this._jumpHeld = false;
            this._slideHeld = false;
            this._touchFireHeld = false;
            this._fireTouchId = -1;
            this._grappleTouchId = -1;
            this._jumpTouchId = -1;
            this._sfx.setAirSlowMode(false);
            this._sfx.updateGrappleTension(false, 0);
            this._sfx.updateSpeedWind(0, false, false, false);
            this._sfx.cancelReload();
            this._grappleLatchSnap = 0;
            this._yankTetherTimer = 0;
            this._yankTargetBotId = -1;
            this._airKillPop = 0;
            if (typeof document !== 'undefined' && document.pointerLockElement) {
                document.exitPointerLock?.();
            }
        }
        this._sfx.setBgmState(this._resolveBgmState());
    }

    private _resetVisualPools(): void {
        for (let i = 0; i < MAX_FLOATS; i++) this._floats[i].active = false;
        for (let i = 0; i < MAX_BURST_ORBS; i++) this._burstOrbs[i].active = false;
        for (let i = 0; i < MAX_SIPHON_ORBS; i++) this._siphonOrbs[i].active = false;
        for (let i = 0; i < MAX_SPARK_3D; i++) {
            this._sparks3D[i].active = false;
            this._sparks3D[i].node.active = false;
        }
        for (let i = 0; i < MAX_SHELL_3D; i++) {
            this._shells3D[i].active = false;
            this._shells3D[i].node.active = false;
        }
        for (let i = 0; i < MAX_IMPACT_STARS; i++) {
            this._impactStars[i].active = false;
            this._impactStars[i].node.active = false;
        }
        for (let i = 0; i < MAX_SHOCK_RINGS; i++) {
            this._shockRings[i].active = false;
            this._shockRings[i].node.active = false;
        }
        if (this._grappleClawRoot) this._grappleClawRoot.active = false;
        for (const r of this._botVis.values()) r.root.destroy(true);
        this._botVis.clear();
    }

    private _requestPointerLockIfPlaying(): void {
        if (!this._touchMode && this._phase === 'play') {
            this._requestPointerLock();
        }
    }

    private _requestPointerLock(): void {
        if (this._pointerLocked || typeof document === 'undefined') return;
        const canvas = document.querySelector('canvas');
        if (canvas && typeof canvas.requestPointerLock === 'function') {
            try {
                const res = canvas.requestPointerLock() as unknown;
                if (res && typeof (res as Promise<void>).catch === 'function') {
                    (res as Promise<void>).catch(() => {});
                }
            } catch {
                // Non-fatal in headless or sandboxed iframes
            }
        }
    }

    private _startSelectedMode(): void {
        this._unlockAudio();
        this._armoryOpen = false;
        this._rewardBanked = false;
        this._runEarnedChips = 0;
        this._lastRewardChips = 0;
        this._firstHintTimer = 3.2;
        this._feedItems.length = 0;
        this._grappleLatchSnap = 0;
        this._yankTetherTimer = 0;
        this._yankTargetBotId = -1;
        this._airKillPop = 0;
        this._grappleLatchGold = false;
        this._sfx.cancelReload();
        this._parryFlash = 0;
        this._rankUpFlash = 0;
        this._landDip = 0;
        this._landDipVel = 0;
        this._vmLandBob = 0;
        this._vmLandBobVel = 0;
        this._vmSwayX = 0;
        this._vmSwayY = 0;
        this._vmKickZ = 0;
        this._vmKickZVel = 0;
        this._vmClimbPitch = 0;
        this._vmClimbPitchVel = 0;
        this._vmKickRoll = 0;
        this._vmKickRollVel = 0;
        this._vmVibX = 0;
        this._vmVibY = 0;
        this._wallRunRoll = 0;
        this._wallRunRollVel = 0;
        this._speedFov = 0;
        this._speedLineAlpha = 0;
        this._fovSpring = BASE_FOV + this._settings.fovOffset;
        this._fovSpringVel = 0;
        this._adsVisual = 0;
        this._gpAdsHeld = false;
        this._camRecoilPitch = 0;
        this._camRecoilPitchVel = 0;
        this._camRecoilYaw = 0;
        this._camRecoilYawVel = 0;
        this._hurtFlinchRoll = 0;
        this._hurtFlinchRollVel = 0;
        this._hurtFlinchPitch = 0;
        this._hurtFlinchPitchVel = 0;
        this._camBankRoll = 0;
        this._camBankRollVel = 0;
        this._walkBobPhase = 0;
        this._vmCantRoll = 0;
        this._vmCantPitch = 0;
        this._vmCantX = 0;
        this._vmCantY = 0;
        this._actionCycleDelay = 0;
        this._actionCycleTimer = 0;
        this._actionCycleDur = 0;
        this._actionCycleKind = null;
        this._grappleAge = 0;
        this._grappleSparkAccum = 0;
        this._multiKill.reset();
        this._dmgArcs.reset();
        this._resetVisualPools();
        const savedBranches = (this._profile.weaponBranches ?? {}) as Partial<Record<FpsWeaponId, FpsBranchSlot>>;
        const opId = this._profile.equippedOperator ?? 'vanguard';
        const relics = this._profile.equippedRelics ?? ['zero_cd_hook'];
        if (this._selectedMode === 'roguelite') {
            this._model.startRogueliteStage(0, Math.random, {
                upgrades: this._profile.upgrades,
                weaponBranches: savedBranches,
                operatorId: opId,
                relics,
                collectedIntel: this._profile.collectedIntel ?? [],
            });
            this._triggerBriefing(0);
        } else if (this._selectedMode === 'endless') {
            const runSeed = Math.floor(Math.random() * 0x7fffffff) || 1337;
            this._model.startEndlessFloor(1, Math.random, {
                upgrades: this._profile.upgrades,
                weaponBranches: savedBranches,
                operatorId: opId,
                relics,
                runSeed,
                collectedIntel: this._profile.collectedIntel ?? [],
            });
        } else if (this._selectedMode === 'weekly_cup') {
            this._model.startWeeklyCupFloor(1, Math.random, {
                upgrades: this._profile.upgrades,
                weaponBranches: savedBranches,
                operatorId: opId,
                relics,
                collectedIntel: this._profile.collectedIntel ?? [],
            });
            const cup = this._model.weeklyCup;
            const loc = this._commercialPrefs.locale;
            this._showBanner(`🏆 ${this._model.weeklyWeekKey} · ${cup ? tLoc(loc, cup.nameZh, cup.nameEn) : 'WEEKLY'}`, cup?.accentColor ?? '#F43F5E');
        } else if (this._selectedMode === 'custom') {
            this._model.startCustomRunFloor(1, this._customCfg, Math.random, {
                upgrades: this._profile.upgrades,
                weaponBranches: savedBranches,
                operatorId: opId,
                relics,
                collectedIntel: this._profile.collectedIntel ?? [],
            });
            this._showBanner(`⚙ ${this._model.customCode}`, '#22D3EE');
        } else if (this._selectedMode === 'range') {
            this._model.startFiringRange(Math.random, { upgrades: this._profile.upgrades, weaponBranches: savedBranches, operatorId: opId, relics });
            this._showBanner(tLoc(this._commercialPrefs.locale, '🎯 战术靶场 · 实时 DPS 实验室', '🎯 FIRING RANGE · LIVE DPS LAB'), '#22D3EE');
        } else if (this._selectedMode === 'daily_gauntlet') {
            // Competitive Time-Trial fairness: isolate Daily Gauntlet from Roguelite relics & branch overrides!
            this._model.startDailyGauntlet(Math.random, {
                upgrades: this._profile.upgrades,
                operatorId: 'vanguard',
                relics: [],
                weaponBranches: {},
            });
            this._ghostRecorder.reset();
            const savedG = this._profile.dailyBestGhosts?.[this._model.dailyDateKey] ?? null;
            if (savedG) {
                this._ghostPlayer.load(savedG);
            } else {
                const pts = [
                    { x: 0, y: 0.4, z: 18.8 },
                    ...(this._model.parkourRings.map((r) => ({ x: r.x * 0.55, y: Math.min(3.4, Math.max(0.8, r.y - 2.6)), z: r.z }))),
                    { x: 0, y: 2.6, z: -19.0 },
                ];
                this._ghostPlayer.load(buildBenchmarkGhost(pts, 21.5, 'GOLD PAR'));
            }
            this._showBanner(`✦ DAILY · ${this._model.dailyDateKey}`, '#F59E0B');
        } else if (this._selectedMode === 'gauntlet') {
            // Competitive Time-Trial fairness: isolate Gauntlet from Roguelite relics, operator passives & branch overrides!
            this._model.startGauntlet(Math.random, {
                upgrades: this._profile.upgrades,
                operatorId: 'vanguard',
                relics: [],
                weaponBranches: {},
            });
            this._ghostRecorder.reset();
            if (this._profile.bestGauntletGhost) {
                this._ghostPlayer.load(this._profile.bestGauntletGhost);
            } else {
                const pts = [
                    { x: 0, y: 0, z: 18.8 },
                    { x: 0, y: 2.8, z: 7.5 },
                    { x: -6.5, y: 4.0, z: -2.0 },
                    { x: 6.0, y: 4.5, z: -10.0 },
                    { x: 0, y: 3.2, z: -19.0 },
                ];
                this._ghostPlayer.load(buildBenchmarkGhost(pts, 23.0, 'GOLD PAR'));
            }
            this._showBanner('GO!', '#FACC15');
        } else {
            // Balanced 3v3 Arena TDM: isolate from Roguelite relic passives while honoring operator & weapon branches!
            this._ghostPlayer.load(null);
            this._model.startMatch(Math.random, {
                upgrades: this._profile.upgrades,
                operatorId: opId,
                relics: [],
                weaponBranches: savedBranches,
            });
            this._showBanner('3v3 · 15', '#60A5FA');
        }
        this._aimYaw = Math.PI;
        this._aimPitch = 0.08;
        this._prevViewYaw = Math.PI;
        this._prevViewPitch = 0.08;
        this._hpTrail = 1;
        // Stage 12: Arm Asynchronous 3D Holographic Ghost Racer across all combat modes!
        const spRun = this._getSeasonState();
        this._socialGhostElapsed = 0;
        this._socialGhostDelta = null;
        if (this._selectedMode !== 'range') {
            this._socialGhostRec.start();
            const activeG = resolveActiveGhost('afps', spRun);
            this._socialGhostPlay.load(activeG);
            this._socialGhostLabel = activeG ? activeG.label : '';
        } else {
            this._socialGhostRec.stop();
            this._socialGhostPlay.load(null);
            this._socialGhostLabel = '';
        }
        this._applyWeaponVisualTint(this._model.weapon, true);
        this._rebuildStageGeometry();
        this._sync3D(0);
        this._setPhase('play');
    }

    private _pickModIndex(idx: number): void {
        const draft = this._model.pendingModDraft;
        if (!draft || idx < 0 || idx >= draft.length) return;
        const chosen = draft[idx];
        const prevSynCount = this._model.getActiveSynergies().length;
        if (!this._model.applyMod(chosen.id)) return;
        this._uiSfx.playStarPop(2);

        const newSyns = this._model.getActiveSynergies();
        const unlockedSyn = newSyns.length > prevSynCount ? newSyns[newSyns.length - 1] : null;
        const roomChips = this._model.stage ? this._model.stage.rewardChips : 75;
        this._runEarnedChips += roomChips;
        this._profile.arenaChips += roomChips;

        this._resetVisualPools();
        if (unlockedSyn) {
            this._unlockAchievement('synergy_awakened');
        }
        const carryRelics = [...this._model.equippedRelics];
        const carryOp = this._model.operatorId;
        const carryBranches: Partial<Record<FpsWeaponId, FpsBranchSlot>> = { ...this._model.weaponBranches };
        const carryIntel = this._profile.collectedIntel ?? [];
        if (this._model.mode === 'endless') {
            const nextFloor = this._model.endlessFloor + 1;
            if (this._model.endlessFloor >= 5) this._unlockAchievement('tower_climber');
            if (this._model.endlessFloor >= 10) this._unlockAchievement('tower_legend');
            if (this._model.endlessFloor > (this._profile.bestEndlessFloor ?? 0)) {
                this._profile.bestEndlessFloor = this._model.endlessFloor;
            }
            this._saveProfile();
            this._model.startEndlessFloor(nextFloor, Math.random, {
                upgrades: this._profile.upgrades,
                keepMods: this._model.modStacks,
                carryHp: this._model.hp,
                operatorId: carryOp,
                relics: carryRelics,
                weaponBranches: carryBranches,
                collectedIntel: carryIntel,
            });
        } else if (this._model.mode === 'weekly_cup') {
            const nextFloor = this._model.endlessFloor + 1;
            const carryScore = this._model.weeklyScore;
            this._saveProfile();
            this._model.startWeeklyCupFloor(nextFloor, Math.random, {
                upgrades: this._profile.upgrades,
                keepMods: this._model.modStacks,
                carryHp: this._model.hp,
                carryWeeklyScore: carryScore,
                operatorId: carryOp,
                relics: carryRelics,
                weaponBranches: carryBranches,
                collectedIntel: carryIntel,
            });
        } else if (this._model.mode === 'custom' && this._model.customConfig) {
            const nextFloor = this._model.endlessFloor + 1;
            this._saveProfile();
            this._model.startCustomRunFloor(nextFloor, this._model.customConfig, Math.random, {
                upgrades: this._profile.upgrades,
                keepMods: this._model.modStacks,
                carryHp: this._model.hp,
                operatorId: carryOp,
                relics: carryRelics,
                weaponBranches: carryBranches,
                collectedIntel: carryIntel,
            });
        } else {
            const nextIdx = this._model.stageIndex + 1;
            if (nextIdx > this._profile.bestRogueliteStage) this._profile.bestRogueliteStage = nextIdx;
            this._saveProfile();
            this._model.startRogueliteStage(nextIdx, Math.random, {
                upgrades: this._profile.upgrades,
                keepMods: this._model.modStacks,
                carryHp: this._model.hp,
                operatorId: carryOp,
                relics: carryRelics,
                weaponBranches: carryBranches,
                collectedIntel: carryIntel,
            });
            this._triggerBriefing(nextIdx);
        }
        this._aimYaw = Math.PI;
        this._aimPitch = 0.08;
        this._prevViewYaw = Math.PI;
        this._prevViewPitch = 0.08;
        this._hpTrail = this._model.hp / this._model.maxHp;
        this._rebuildStageGeometry();
        this._sync3D(0);
        this._showBanner(unlockedSyn ? `✦ 超进化 · ${unlockedSyn.name}!!` : `+${chosen.name}`, unlockedSyn ? unlockedSyn.color : chosen.color);
        if (this._model.mode === 'roguelite' && (this._model.stageIndex === 2 || this._model.stageIndex === 4)) {
            this._activeEvent = pickEncounterEvent('afps', this._model.stageIndex);
            this._setPhase('event');
        } else {
            this._setPhase('play');
        }
    }

    private _selectWeapon(w: FpsWeaponId, idx: number): void {
        if (w === this._model.weapon && (this._weaponQueued === null || this._weaponQueued === w)) return;
        this._weaponQueued = w;
        const cx = WEP_SLOT_X0 + idx * (WEP_SLOT_W + WEP_SLOT_GAP) + WEP_SLOT_W * 0.5;
        this._ui.triggerPop(`wep_${idx}`, cx, WEP_SLOT_Y + WEP_SLOT_H * 0.5, '#38BDF8', 40);
        if (this._phase === 'play') {
            this._sfx.cancelReload();
            this._sfx.playWeaponSwap(w);
        } else {
            this._uiSfx.playClickPop(1.0 + idx * 0.14);
        }
    }

    private _canAffordAnyUpgrade(): boolean {
        for (let i = 0; i < AFPS_UPGRADES.length; i++) {
            const u = AFPS_UPGRADES[i];
            const cost = getAfpsUpgradeCost(u.id, this._profile.upgrades[u.id]);
            if (cost !== null && this._profile.arenaChips >= cost) return true;
        }
        return false;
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
                    for (let i = 0; i < AFPS_UPGRADES.length; i++) {
                        const x = 279 + i * 186;
                        if (VfxDraw.hitRect(px, py, x, 266, 164, 214)) return `upg_${AFPS_UPGRADES[i].id}`;
                    }
                } else if (this._armoryTab === 'operators') {
                    for (let i = 0; i < AFPS_OPERATORS.length; i++) {
                        const x = 272 + i * 148;
                        if (VfxDraw.hitRect(px, py, x, 266, 142, 214)) return `op_${AFPS_OPERATORS[i].id}`;
                    }
                } else if (this._armoryTab === 'codex') {
                    if (VfxDraw.hitRect(px, py, 272, 460, 224, 36)) return 'codex_toggle';
                    if (VfxDraw.hitRect(px, py, 748, 460, 260, 36)) return 'codex_true_end';
                } else if (this._armoryTab === 'relics') {
                    for (let i = 0; i < AFPS_RELICS.length; i++) {
                        const col = i % 4;
                        const row = Math.floor(i / 4);
                        const x = 272 + col * 186;
                        const y = 262 + row * 96;
                        if (VfxDraw.hitRect(px, py, x, y, 178, 86)) return `relic_${AFPS_RELICS[i].id}`;
                    }
                } else if (this._armoryTab === 'branches') {
                    for (let i = 0; i < FPS_WEAPON_ORDER.length; i++) {
                        const col = i % 3;
                        const row = Math.floor(i / 3);
                        const x = 276 + col * 246;
                        const y = 266 + row * 112;
                        if (VfxDraw.hitRect(px, py, x, y, 234, 98)) return `br_${FPS_WEAPON_ORDER[i]}`;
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
                    const bounties = getDailyBounties('afps');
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
                    for (let i = 0; i < AFPS_SKINS.length; i++) {
                        const x = 276 + i * 148;
                        if (VfxDraw.hitRect(px, py, x, 266, 138, 214)) return `skin_${AFPS_SKINS[i].id}`;
                    }
                } else if (this._armoryTab === 'ranks') {
                    if (VfxDraw.hitRect(px, py, 646, 260, 360, 28)) return 'rank_toggle';
                } else if (this._armoryTab === 'settings') {
                    const sKeys = ['lang', 'keybind', 'sens', 'fov', 'shake', 'rumble', 'ghost', 'fps'];
                    for (let i = 0; i < sKeys.length; i++) {
                        const col = i % 4;
                        const row = Math.floor(i / 4);
                        const x = 272 + col * 186;
                        const y = 266 + row * 112;
                        if (VfxDraw.hitRect(px, py, x, y, 178, 98)) return `set_${sKeys[i]}`;
                    }
                }
                if (!VfxDraw.hitRect(px, py, 250, 184, 780, 332)) return 'armory_close';
                return null;
            }
            for (let i = 0; i < TITLE_MODE_ORDER.length; i++) {
                const col = i % 4;
                const row = Math.floor(i / 4);
                const x = 48 + col * 95;
                const y = 282 + row * 48;
                if (VfxDraw.hitRect(px, py, x, y, 89, 42)) return `mode_${TITLE_MODE_ORDER[i]}`;
            }
            if (VfxDraw.hitRect(px, py, 48, 408, 242, 58)) return 'start_btn';
            if (VfxDraw.hitRect(px, py, 302, 408, 56, 58)) return 'armory_btn';
            if (VfxDraw.hitRect(px, py, 366, 408, 56, 58)) return 'sound_btn';
            return null;
        }
        if (this._phase === 'mod_draft' && this._model.pendingModDraft) {
            for (let i = 0; i < this._model.pendingModDraft.length; i++) {
                const x = W * 0.5 - 396 + i * 272;
                if (VfxDraw.hitRect(px, py, x, 176, 248, 336)) return `mod_${i}`;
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
        if (this._phase === 'pause') {
            if (VfxDraw.hitRect(px, py, W * 0.5 - 122, H * 0.5 - 12, 68, 56)) return 'p_resume';
            if (VfxDraw.hitRect(px, py, W * 0.5 - 34, H * 0.5 - 12, 68, 56)) return 'p_restart';
            if (VfxDraw.hitRect(px, py, W * 0.5 + 54, H * 0.5 - 12, 68, 56)) return 'p_home';
            return null;
        }
        if (this._phase === 'result') {
            if (VfxDraw.hitRect(px, py, W * 0.5 - 202, 466, 188, 58)) return 'res_retry';
            if (VfxDraw.hitRect(px, py, W * 0.5 + 14, 466, 188, 58)) return 'res_home';
            return null;
        }
        const tPad = this._touchMode ? 8 : 0;
        if (VfxDraw.hitRect(px, py, SOUND_CX - 18 - tPad, SOUND_CY - 18 - tPad, 36 + tPad * 2, 36 + tPad * 2)) return 'sound_btn';
        if (VfxDraw.hitRect(px, py, PAUSE_CX - 18 - tPad, PAUSE_CY - 18 - tPad, 36 + tPad * 2, 36 + tPad * 2)) return 'pause_btn';
        if (VfxDraw.hitRect(px, py, TAC_Q_CX - ABIL_SIZE * 0.5 - tPad, ABIL_Y - tPad, ABIL_SIZE + tPad * 2, ABIL_SIZE + tPad * 2)) return 'tac_q';
        if (VfxDraw.hitRect(px, py, TAC_G_CX - ABIL_SIZE * 0.5 - tPad, ABIL_Y - tPad, ABIL_SIZE + tPad * 2, ABIL_SIZE + tPad * 2)) return 'tac_g';
        if (VfxDraw.hitRect(px, py, TAC_V_CX - ABIL_SIZE * 0.5 - tPad, ABIL_Y - tPad, ABIL_SIZE + tPad * 2, ABIL_SIZE + tPad * 2)) return 'tac_v';
        if (VfxDraw.hitRect(px, py, WEP_SLOT_X0 - tPad, H - 74 - tPad, 64 + tPad * 2, 22 + tPad * 2)) return 'branch_btn';
        if (this._model.mode === 'range') {
            const rngIds = ['rng_op', 'rng_forge', 'rng_boss', 'rng_reset'];
            for (let i = 0; i < rngIds.length; i++) {
                if (VfxDraw.hitRect(px, py, 20, 206 + i * 32, 224, 26)) return rngIds[i];
            }
        }
        for (let i = 0; i < FPS_WEAPON_ORDER.length; i++) {
            const x = WEP_SLOT_X0 + i * (WEP_SLOT_W + WEP_SLOT_GAP);
            if (VfxDraw.hitRect(px, py, x - tPad * 0.5, WEP_SLOT_Y - tPad, WEP_SLOT_W + tPad, WEP_SLOT_H + tPad * 2)) return `wep_${i}`;
        }
        return null;
    }

    /** Convert DOM Touch client coordinates into letterboxed virtual HUD coordinates, subtracting canvas offset! */
    private _touchToVirtual(t: Touch): { x: number; y: number } {
        const canvas = (Laya.Render as unknown as { canvas?: HTMLCanvasElement })?.canvas;
        const rect = canvas?.getBoundingClientRect?.();
        const localX = rect ? t.clientX - rect.left : t.clientX;
        const localY = rect ? t.clientY - rect.top : t.clientY;
        return this._vp.stageToVirtual(localX * Laya.stage.clientScaleX, localY * Laya.stage.clientScaleY);
    }

    private _onStageMove(): void {
        const pt = this._vp.getPointerVirtual();
        const hit = this._hitTestUi(pt.x, pt.y);
        if (this._ui.setHover(hit)) this._uiSfx.playHoverTick();
    }

    private _onStageDown(e: Laya.Event): void {
        this._unlockAudio();
        if ((e.nativeEvent as MouseEvent | undefined)?.button === 2) return;
        const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
        if (this._phase === 'play' && this._touchMode && nowMs - this._lastTouchUiMs < 280) return;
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
                    const unlocked = isTrueEndingUnlocked('afps', this._profile.bestRogueliteStage, this._profile.collectedIntel ?? []);
                    if (unlocked) {
                        this._uiSfx.playStarPop(3);
                        this._startTrueEndingRun();
                        this._requestPointerLockIfPlaying();
                    } else {
                        this._ui.triggerReject('codex_true_end');
                        this._uiSfx.playReject();
                    }
                } else if (hit && hit.startsWith('relic_')) {
                    this._toggleOrBuyRelic(hit.slice(6) as AfpsRelicId, pt.x, pt.y);
                } else if (hit && hit.startsWith('cust_')) {
                    this._handleCustomClick(hit.slice(5), pt.x, pt.y);
                } else if (hit === 'rank_toggle') {
                    this._rankRightBoard = this._rankRightBoard === 'weekly' ? 'gauntlet' : 'weekly';
                    this._uiSfx.playClickPop(1.16);
                } else if (hit && hit.startsWith('op_')) {
                    this._selectOrBuyOperator(hit.slice(3) as AfpsOperatorId, pt.x, pt.y);
                } else if (hit && hit.startsWith('br_')) {
                    const wid = hit.slice(3) as FpsWeaponId;
                    if (!this._profile.weaponBranches) this._profile.weaponBranches = {};
                    const cur = this._profile.weaponBranches[wid] ?? 'A';
                    const nextSlot: FpsBranchSlot = cur === 'A' ? 'B' : cur === 'B' ? 'C' : 'A';
                    this._profile.weaponBranches[wid] = nextSlot;
                    this._model.setWeaponBranch(wid, nextSlot);
                    this._saveProfile();
                    this._ui.triggerPop(hit, pt.x, pt.y, FPS_WEAPON_BRANCHES[wid][nextSlot].accentColor, 44);
                    this._uiSfx.playClickPop(nextSlot === 'C' ? 1.32 : nextSlot === 'B' ? 1.18 : 1.0);
                } else if (hit && hit.startsWith('set_')) {
                    this._cycleSetting(hit.slice(4), pt.x, pt.y);
                } else if (hit && hit.startsWith('upg_')) {
                    this._buyUpgrade(hit.slice(4) as AfpsUpgradeId, pt.x, pt.y);
                } else if (hit && hit.startsWith('skin_')) {
                    this._selectOrBuySkin(hit.slice(5) as AfpsSkinId, pt.x, pt.y);
                }
                return;
            }
            if (hit === 'start_btn') {
                this._ui.triggerPop('start_btn', pt.x, pt.y, VISOR_ORANGE, 52);
                this._uiSfx.playClickPop(1.15);
                this._startSelectedMode();
                this._requestPointerLockIfPlaying();
            } else if (hit === 'armory_btn') {
                this._armoryOpen = true;
                this._armoryAnim = 0;
                this._ui.triggerPop('armory_btn', 330, 437, VISOR_ORANGE, 42);
                this._uiSfx.playClickPop(1.12);
            } else if (hit === 'sound_btn') {
                this._sfx.muted = !this._sfx.muted;
                this._uiSfx.muted = this._sfx.muted;
                this._ui.triggerPop('sound_btn', 394, 437, VISOR_CYAN, 38);
                if (this._sfx.muted) {
                    this._sfx.cancelReload();
                    this._sfx.updateSpeedWind(0, false, false, false);
                    this._sfx.setBgmState('muted');
                } else {
                    this._unlockAudio();
                    this._uiSfx.playClickPop(1.2);
                }
            } else if (hit && hit.startsWith('mode_')) {
                this._selectedMode = hit.slice(5) as ArenaGameMode;
                this._ui.triggerPop(hit, pt.x, pt.y, VISOR_ORANGE, 42);
                this._uiSfx.playClickPop(1.1);
            }
            return;
        }
        if (this._phase === 'mod_draft') {
            if (hit && hit.startsWith('mod_')) {
                this._pickModIndex(parseInt(hit.slice(4), 10));
                this._requestPointerLockIfPlaying();
            }
            return;
        }
        if (this._phase === 'event') {
            if (hit && hit.startsWith('ev_')) {
                this._pickEncounterChoice(parseInt(hit.slice(3), 10));
                this._requestPointerLockIfPlaying();
            }
            return;
        }
        if (this._phase === 'pause') {
            if (hit === 'p_restart') {
                this._uiSfx.playClickPop(0.95);
                this._startSelectedMode();
                this._requestPointerLockIfPlaying();
            } else if (hit === 'p_home') {
                this._uiSfx.playClickPop(0.92);
                this._armoryOpen = false;
                this._setPhase('title');
            } else {
                this._uiSfx.playClickPop(1.1);
                this._setPhase('play');
                this._requestPointerLockIfPlaying();
            }
            return;
        }
        if (this._phase === 'result') {
            if (hit === 'res_retry') {
                this._uiSfx.playClickPop(1.15);
                this._startSelectedMode();
                this._requestPointerLockIfPlaying();
            } else if (hit === 'res_home') {
                this._uiSfx.playClickPop(0.95);
                this._armoryOpen = false;
                this._setPhase('title');
            }
            return;
        }
        if (hit === 'sound_btn') {
            this._sfx.muted = !this._sfx.muted;
            this._uiSfx.muted = this._sfx.muted;
            this._ui.triggerPop('sound_btn', SOUND_CX, SOUND_CY, '#38BDF8', 36);
            if (this._sfx.muted) {
                this._sfx.cancelReload();
                this._sfx.updateSpeedWind(0, false, false, false);
                this._sfx.setBgmState('muted');
            } else {
                this._unlockAudio();
                this._uiSfx.playClickPop(1.2);
            }
            return;
        }
        if (hit === 'pause_btn') {
            this._ui.triggerPop('pause_btn', PAUSE_CX, PAUSE_CY, '#FACC15', 36);
            this._uiSfx.playClickPop(0.9);
            this._setPhase('pause');
            return;
        }
        if (hit === 'tac_q') {
            this._droneQueued = true;
            this._ui.triggerPop('tac_q', TAC_Q_CX, TAC_CY, '#22D3EE', 34);
            return;
        }
        if (hit === 'tac_g') {
            this._grenadeQueued = true;
            this._ui.triggerPop('tac_g', TAC_G_CX, TAC_CY, '#A3E635', 34);
            return;
        }
        if (hit === 'tac_v') {
            this._meleeQueued = true;
            this._ui.triggerPop('tac_v', TAC_V_CX, TAC_CY, '#3B82F6', 34);
            return;
        }
        if (hit === 'branch_btn') {
            this._branchToggleQueued = true;
            this._uiSfx.playClickPop(1.22);
            return;
        }
        if (hit && hit.startsWith('rng_')) {
            this._handleRangeAction(hit);
            return;
        }
        if (hit && hit.startsWith('wep_')) {
            const wIdx = parseInt(hit.slice(4), 10);
            if (wIdx >= 0 && wIdx < FPS_WEAPON_ORDER.length) {
                this._selectWeapon(FPS_WEAPON_ORDER[wIdx], wIdx);
                return;
            }
        }
        const canLock =
            !this._touchMode &&
            typeof document !== 'undefined' &&
            typeof document.querySelector('canvas')?.requestPointerLock === 'function';
        if (!this._pointerLocked && canLock) {
            this._requestPointerLock();
            this._firstHintTimer = Math.min(this._firstHintTimer, 0.8);
            return;
        }
        this._mouseDown = true;
        this._firstHintTimer = Math.min(this._firstHintTimer, 0.8);
    }

    private _recordCodexKill(entryId: string): void {
        if (!this._profile.codexKills) this._profile.codexKills = {};
        this._profile.codexKills[entryId] = (this._profile.codexKills[entryId] ?? 0) + 1;
    }

    private _markOnboarding(stepId: string): void {
        if (this._model.mode === 'range') return;
        const res = this._onboarding.markDone(stepId);
        if (res.newlyDone) {
            this._uiSfx.playStarPop(res.allDoneNow ? 3 : 1);
        }
        if (res.allDoneNow) {
            this._profile.tutorialDone = true;
            this._profile.arenaChips += ONBOARDING_REWARD_CREDITS;
            this._saveProfile();
            const loc = this._commercialPrefs.locale;
            this._showBanner(
                tLoc(loc, `🎓 新手训练完成 · +${ONBOARDING_REWARD_CREDITS} 芯片!`, `🎓 TRAINING COMPLETE · +${ONBOARDING_REWARD_CREDITS} CHIPS!`),
                '#4ADE80'
            );
        }
    }

    private _toggleOrBuyRelic(id: AfpsRelicId, cx: number, cy: number): void {
        const spec = AFPS_RELICS.find((r) => r.id === id);
        if (!spec) return;
        if (!Array.isArray(this._profile.unlockedRelics)) this._profile.unlockedRelics = ['zero_cd_hook'];
        if (!Array.isArray(this._profile.equippedRelics)) this._profile.equippedRelics = ['zero_cd_hook'];
        if (this._profile.unlockedRelics.includes(id)) {
            const idx = this._profile.equippedRelics.indexOf(id);
            if (idx >= 0) {
                this._profile.equippedRelics.splice(idx, 1);
                this._uiSfx.playClickPop(0.92);
            } else {
                if (this._profile.equippedRelics.length >= 2) this._profile.equippedRelics.shift();
                this._profile.equippedRelics.push(id);
                this._uiSfx.playClickPop(1.2);
            }
            this._saveProfile();
            this._ui.triggerPop(`relic_${id}`, cx, cy, spec.color, 44);
            return;
        }
        if (this._profile.arenaChips >= spec.cost) {
            this._profile.arenaChips -= spec.cost;
            this._profile.unlockedRelics.push(id);
            if (this._profile.equippedRelics.length >= 2) this._profile.equippedRelics.shift();
            this._profile.equippedRelics.push(id);
            this._saveProfile();
            this._ui.triggerPop(`relic_${id}`, cx, cy, '#FACC15', 52);
            this._uiSfx.playStarPop(2);
        } else {
            this._ui.triggerReject(`relic_${id}`);
            this._uiSfx.playReject();
        }
    }

    private _handleCustomClick(action: string, cx: number, cy: number): void {
        const c = this._customCfg;
        if (action === 'hp') c.enemyHpTier = ((c.enemyHpTier + 1) % 4) as 0 | 1 | 2 | 3;
        else if (action === 'dmg') c.playerDmgTier = ((c.playerDmgTier + 1) % 3) as 0 | 1 | 2;
        else if (action === 'spd') c.speedTier = ((c.speedTier + 1) % 3) as 0 | 1 | 2;
        else if (action === 'spec') c.specialMode = ((c.specialMode + 1) % 3) as 0 | 1 | 2;
        else if (action === 'boss') c.bossEveryStage = !c.bossEveryStage;
        else if (action === 'branchc') c.lockBranchC = !c.lockBranchC;
        else if (action === 'rand') randomizeCustomSeed(c);
        else if (action === 'copy') {
            const code = encodeCustomCode(c);
            this._profile.lastCustomCode = code;
            this._saveProfile();
            try {
                if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
                    navigator.clipboard.writeText(code).catch(() => {});
                }
            } catch {}
            this._customToast = `✓ ${code}`;
            this._uiSfx.playStarPop(1);
            this._ui.triggerPop('cust_copy', cx, cy, '#4ADE80', 44);
            return;
        } else if (action === 'import') {
            try {
                const raw = typeof window !== 'undefined' && typeof window.prompt === 'function'
                    ? window.prompt('输入好友挑战分享码 (如 AFPS-7F3A-H1D1S0M1B1C1):', encodeCustomCode(c))
                    : null;
                if (raw) {
                    const parsed = decodeCustomCode(raw);
                    if (parsed && parsed.game === 'afps') {
                        this._customCfg = parsed;
                        this._customToast = `✓ IMPORTED ${encodeCustomCode(parsed)}`;
                        this._uiSfx.playStarPop(2);
                    } else {
                        this._customToast = '✗ INVALID CODE';
                        this._uiSfx.playReject();
                    }
                }
            } catch {}
            return;
        } else if (action === 'launch') {
            this._selectedMode = 'custom';
            this._profile.lastCustomCode = encodeCustomCode(c);
            this._saveProfile();
            this._uiSfx.playStarPop(2);
            this._startSelectedMode();
            this._requestPointerLockIfPlaying();
            return;
        }
        this._customToast = '';
        this._ui.triggerPop(`cust_${action}`, cx, cy, '#22D3EE', 38);
        this._uiSfx.playClickPop(1.12);
    }

    private _handleRangeAction(action: string): void {
        if (this._model.mode !== 'range') return;
        const loc = this._commercialPrefs.locale;
        if (action === 'rng_op') {
            const op = this._model.cycleRangeOperator();
            this._showBanner(tLoc(loc, `切换特工 · ${op.name}`, `OPERATOR · ${op.nameEn}`), op.color);
            this._uiSfx.playClickPop(1.15);
        } else if (action === 'rng_forge') {
            const on = this._model.toggleRangeOverforge();
            this._applyWeaponVisualTint(this._model.weapon, true);
            this._showBanner(
                on ? tLoc(loc, '超锻满配构筑 · ON', 'OVERFORGE MAX BUILD · ON') : tLoc(loc, '基础构筑 · OFF', 'BASE BUILD · OFF'),
                on ? '#FACC15' : '#94A3B8'
            );
            this._uiSfx.playStarPop(on ? 2 : 0);
        } else if (action === 'rng_boss') {
            const on = this._model.toggleRangeBossDummy();
            this._rebuildStageGeometry();
            this._showBanner(
                on ? tLoc(loc, '泰坦重甲木桩 2200 HP · 已部署', 'TITAN DUMMY 2200 HP · DEPLOYED') : tLoc(loc, '泰坦木桩已收起', 'TITAN DUMMY REMOVED'),
                on ? '#F97316' : '#94A3B8'
            );
            this._uiSfx.playClickPop(on ? 1.24 : 0.94);
        } else if (action === 'rng_reset') {
            this._model.resetRangeTelemetry();
            this._multiKill.reset();
            this._showBanner(tLoc(loc, 'DPS 遥测与靶位已重置', 'TELEMETRY & DUMMIES RESET'), '#38BDF8');
            this._uiSfx.playClickPop(1.05);
        }
    }

    private _onStageUp(): void {
        this._ui.setPressed(null);
        this._mouseDown = false;
    }

    // ==================== Fixed-Step Simulation & Commercial 3D Sync ====================

    private _cycleSetting(key: string, cx: number, cy: number): void {
        const s = this._settings;
        if (key === 'lang') {
            this._commercialPrefs.locale = this._commercialPrefs.locale === 'zh' ? 'en' : 'zh';
            CommercialPrefsStore.save(this.platform, this._commercialPrefs);
        } else if (key === 'keybind') {
            const idx = KEYBIND_PRESET_ORDER.indexOf(this._commercialPrefs.keybindPreset);
            this._commercialPrefs.keybindPreset = KEYBIND_PRESET_ORDER[(idx + 1) % KEYBIND_PRESET_ORDER.length];
            CommercialPrefsStore.save(this.platform, this._commercialPrefs);
            this._keys.w = false;
            this._keys.s = false;
            this._keys.a = false;
            this._keys.d = false;
            this._grappleHeld = false;
            this._slideHeld = false;
        } else if (key === 'sens') {
            const vals = [0.6, 0.8, 1.0, 1.2, 1.5, 1.8];
            const idx = vals.findIndex((v) => Math.abs(v - s.mouseSens) < 0.05);
            s.mouseSens = vals[(idx + 1) % vals.length];
        } else if (key === 'fov') {
            const vals = [-6, 0, 6, 12];
            const idx = vals.indexOf(s.fovOffset);
            s.fovOffset = vals[(idx + 1) % vals.length];
        } else if (key === 'shake') {
            s.shakeScale = s.shakeScale >= 0.9 ? 0.5 : s.shakeScale >= 0.4 ? 0 : 1.0;
        } else if (key === 'rumble') {
            s.rumbleEnabled = !s.rumbleEnabled;
        } else if (key === 'ghost') {
            s.ghostEnabled = !s.ghostEnabled;
            this._getSeasonState().ghostEnabled = s.ghostEnabled;
            this._saveProfile();
        } else if (key === 'fps') {
            if (!s.showFps && s.gfxQuality === 'high') s.showFps = true;
            else if (s.showFps && s.gfxQuality === 'high') s.gfxQuality = 'medium';
            else {
                s.gfxQuality = 'high';
                s.showFps = false;
            }
        }
        SettingsStore.save(this.platform, s);
        this._ui.triggerPop(`set_${key}`, cx, cy, '#38BDF8', 42);
        this._uiSfx.playClickPop(1.12);
    }

    private _pollExtraGamepadButtons(): { slideHeld: boolean; slideJust: boolean; branchJust: boolean } {
        let slideHeld = false;
        let branchHeld = false;
        if (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') {
            const pads = navigator.getGamepads();
            for (let i = 0; i < pads.length; i++) {
                const p = pads[i];
                if (!p || !p.connected) continue;
                const b = p.buttons;
                // L3 (10) or D-Pad Down (13) -> Slide / Dive-Slam
                slideHeld = Boolean((b[10] && b[10].pressed) || (b[13] && b[13].pressed));
                // D-Pad Left (14), D-Pad Right (15), or Back/Select (8) -> Weapon Branch [B]
                branchHeld = Boolean((b[14] && b[14].pressed) || (b[15] && b[15].pressed) || (b[8] && b[8].pressed));
                break;
            }
        }
        const slideJust = slideHeld && !this._gpPrevSlide;
        const branchJust = branchHeld && !this._gpPrevBranch;
        this._gpPrevSlide = slideHeld;
        this._gpPrevBranch = branchHeld;
        return { slideHeld, slideJust, branchJust };
    }

    private _onFrame(rawDt: number): void {
        if (rawDt > 0.001) {
            this._fpsSmooth += (Math.min(120, 1 / rawDt) - this._fpsSmooth) * 0.1;
        }
        const dt = Math.min(AFPS_MAX_FRAME_DT, Math.max(0, rawDt));
        if (this._parryFlash > 0) this._parryFlash = Math.max(0, this._parryFlash - dt * 24);
        // Crisp 28ms grapple micro-latch snap: freezes world motion briefly on attach while keeping live aim 1:1 responsive!
        if (this._grappleLatchSnap > 0 && this._phase === 'play') {
            this._grappleLatchSnap = Math.max(0, this._grappleLatchSnap - dt);
            this._syncCameraAndViewmodel(dt, 1);
            this._renderHud();
            return;
        }
        this._accum += dt;
        let steps = 0;
        while (this._accum >= AFPS_FIXED_DT && steps < 4) {
            this._stepFixed(AFPS_FIXED_DT);
            this._accum -= AFPS_FIXED_DT;
            steps++;
            if (this._grappleLatchSnap > 0) break;
        }
        if (steps === 4 && this._accum > AFPS_FIXED_DT) this._accum = 0;
        // 120Hz/144Hz Decoupled Camera & Viewmodel Sync: smooth interpolated position + live mouse look every render frame!
        const alpha = this._phase === 'play' ? Math.max(0, Math.min(1, this._accum / AFPS_FIXED_DT)) : 1;
        this._syncCameraAndViewmodel(dt, alpha);
        this._renderHud();
    }

    private _stepFixed(dt: number): void {
        this._time += dt;
        this._ui.update(dt);
        if (this._phase !== 'play') this._modalAnim = Math.min(1, this._modalAnim + dt * 3.8);
        if (this._armoryOpen) this._armoryAnim = Math.min(1, this._armoryAnim + dt * 5.2);

        this._hpTrail += (this._model.hp / this._model.maxHp - this._hpTrail) * Math.min(1, dt * 4.5);
        if (this._muzzleTimer > 0) this._muzzleTimer = Math.max(0, this._muzzleTimer - dt);
        if (this._hitMarker > 0) this._hitMarker = Math.max(0, this._hitMarker - dt * 5.0);
        this._hitMarkerScale += (1 - this._hitMarkerScale) * Math.min(1, dt * 16);
        if (this._dmgArcTimer > 0) this._dmgArcTimer = Math.max(0, this._dmgArcTimer - dt * 1.45);
        if (this._hurtVignette > 0) this._hurtVignette = Math.max(0, this._hurtVignette - dt * 2.2);
        if (this._siphonFlash > 0) this._siphonFlash = Math.max(0, this._siphonFlash - dt * 3.2);
        if (this._rankUpFlash > 0) this._rankUpFlash = Math.max(0, this._rankUpFlash - dt * 2.6);
        if (this._stylePop > 0) this._stylePop = Math.max(0, this._stylePop - dt * 5.2);
        if (this._airKillPop > 0) this._airKillPop = Math.max(0, this._airKillPop - dt * 1.15);
        if (this._yankTetherTimer > 0) {
            this._yankTetherTimer = Math.max(0, this._yankTetherTimer - dt);
            if (this._yankTargetBotId >= 0) {
                const bots = this._model.bots;
                for (let bi = 0; bi < bots.length; bi++) {
                    const bt = bots[bi];
                    if (bt.id === this._yankTargetBotId && bt.alive) {
                        this._yankEndX = bt.x;
                        this._yankEndY = bt.y + 1.18;
                        this._yankEndZ = bt.z;
                        break;
                    }
                }
            }
            if (this._yankTetherTimer <= 0) this._yankTargetBotId = -1;
        }
        if (this._equipAnim > 0) this._equipAnim = Math.max(0, this._equipAnim - dt * 6.5);
        if (this._bannerTimer > 0) this._bannerTimer = Math.max(0, this._bannerTimer - dt);
        if (this._bossPhase2AlertTimer > 0) this._bossPhase2AlertTimer = Math.max(0, this._bossPhase2AlertTimer - dt);
        if (this._warnSfxCd > 0) this._warnSfxCd = Math.max(0, this._warnSfxCd - dt);
        if (this._achToast) {
            this._achToast.timer -= dt;
            if (this._achToast.timer <= 0) this._achToast = null;
        }

        // Standard Gamepad Polling (Steam Deck / Xbox / DualSense / TapTap Controller!)
        const gp = this._gamepad.poll();
        if (gp.connected) {
            if (gp.startJust) {
                if (this._phase === 'play') this._setPhase('pause');
                else if (this._phase === 'pause') this._setPhase('play');
            }
            if ((this._phase === 'title' || this._phase === 'result') && gp.aJust) {
                this._armoryOpen = false;
                this._startSelectedMode();
            } else if (this._phase === 'mod_draft' && this._model.pendingModDraft) {
                if (gp.xJust) this._pickModIndex(0);
                else if (gp.yJust) this._pickModIndex(1);
                else if (gp.bJust) this._pickModIndex(2);
            }
        }
        for (let i = this._feedItems.length - 1; i >= 0; i--) {
            this._feedItems[i].life -= dt;
            if (this._feedItems[i].life <= 0) this._feedItems.splice(i, 1);
        }
        if (this._firstHintTimer > 0 && this._phase === 'play') {
            this._firstHintTimer = Math.max(0, this._firstHintTimer - dt);
        }
        if (this._shake > 0.02) this._shake = Math.max(0, this._shake - dt * 18);
        else this._shake = 0;

        // ComfyUI Studio BGM Loop (afps_bgm.m4a) with dynamic gain states + fallback synth BGM routed through masterFilter!
        const mBgm = this._model;
        const styleOrderBgm: AfpsStyleRankId[] = ['D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];
        const styleRankIdx = Math.max(0, styleOrderBgm.indexOf(mBgm.styleRank));
        this._sfx.setBgmState(this._resolveBgmState());
        this._bgm.tick(
            dt,
            {
                playing: this._phase === 'play',
                bossAlive: Boolean(mBgm.boss && mBgm.boss.alive),
                bossPhase: mBgm.boss?.phase ?? 1,
                frenzyTrigger:
                    mBgm.overclockTimer > 0 ||
                    mBgm.styleRank === 'S' ||
                    mBgm.styleRank === 'SS' ||
                    mBgm.styleRank === 'SSS',
                inCombat: mBgm.getRemainingEnemies() > 0 && (mBgm.stylePoints > 2 || mBgm.playerKills > 0 || mBgm.mode === 'gauntlet'),
                combo: this._multiKill.count,
            },
            this._sfx.muted || this._sfx.isStudioBgmActive(),
            mBgm.airSlowActive,
            this._sfx.getAudioContext(),
            this._sfx.getMasterInputNode()
        );
        this._sfx.tickLowHpHeartbeat(
            dt,
            this._phase === 'play' && mBgm.alive,
            mBgm.hp / Math.max(1, mBgm.maxHp) < 0.25,
            styleRankIdx
        );
        // Smooth Boss HP trail bar (120ms pause then 0.62/s drain)
        if (mBgm.boss && mBgm.boss.alive) {
            const bRatio = Math.max(0, Math.min(1, mBgm.boss.hp / Math.max(1, mBgm.boss.maxHp)));
            if (bRatio < this._lastBossHpRatio - 0.002) {
                this._bossTrailPause = 0.12;
            } else if (bRatio > this._lastBossHpRatio + 0.05) {
                this._bossHpTrail = bRatio;
                this._bossTrailPause = 0;
            }
            this._lastBossHpRatio = bRatio;
            if (this._bossTrailPause > 0) {
                this._bossTrailPause = Math.max(0, this._bossTrailPause - dt);
            } else if (this._bossHpTrail > bRatio) {
                this._bossHpTrail = Math.max(bRatio, this._bossHpTrail - dt * 0.62);
            } else {
                this._bossHpTrail = bRatio;
            }
        } else {
            this._bossHpTrail = 1;
            this._lastBossHpRatio = 1;
            this._bossTrailPause = 0;
        }

        // Update floating damage popups & Stage 9 Multi-Kill / Directional Threat Arcs
        this._multiKill.tick(dt);
        this._dmgArcs.tick(dt);
        this._onboarding.tick(dt);
        for (let i = 0; i < MAX_FLOATS; i++) {
            const f = this._floats[i];
            if (!f.active) continue;
            f.wy += dt * 1.45;
            f.life -= dt;
            if (f.life <= 0) f.active = false;
        }
        // Update crisp stylized hit puffs & spark streaks
        for (let i = 0; i < MAX_BURST_ORBS; i++) {
            const o = this._burstOrbs[i];
            if (!o.active) continue;
            o.life -= dt;
            if (o.life <= 0) {
                o.active = false;
            } else {
                o.ox += o.vx * dt;
                o.oy += o.vy * dt;
                o.vx *= 0.86;
                o.vy = o.vy * 0.86 + (o.isStreak ? 160 * dt : 0);
            }
        }
        // Update flying shield-siphon orbs homing toward bottom-left shield gauge
        for (let i = 0; i < MAX_SIPHON_ORBS; i++) {
            const o = this._siphonOrbs[i];
            if (!o.active) continue;
            o.t += dt / o.dur;
            if (o.t >= 1) {
                o.active = false;
                this._siphonFlash = 1.0;
            }
        }
        // Update 3D sparks & bouncing shatter debris (platform-aware floor bounce + tumble + <1.2m near-camera culling!)
        const camP = this._camera.transform.position;
        for (let i = 0; i < MAX_SPARK_3D; i++) {
            const sp = this._sparks3D[i];
            if (!sp.active) continue;
            sp.life -= dt;
            if (sp.life <= 0) {
                sp.active = false;
                sp.node.active = false;
                continue;
            }
            sp.vy -= 22 * dt;
            sp.x += sp.vx * dt;
            sp.y += sp.vy * dt;
            sp.z += sp.vz * dt;
            const floorY = this._model.getSurfaceHeightAt(sp.x, sp.z, sp.y + 0.55) + 0.06;
            if (sp.y <= floorY) {
                sp.y = floorY;
                if (sp.vy < -1.2) {
                    sp.vy = Math.abs(sp.vy) * sp.bounce;
                    sp.vx *= 0.72;
                    sp.vz *= 0.72;
                } else {
                    sp.vy = 0;
                    sp.vx *= 0.8;
                    sp.vz *= 0.8;
                }
            }
            sp.rx += dt * 520;
            sp.ry += dt * 390;
            const farEnough = Math.hypot(sp.x - camP.x, sp.y - camP.y, sp.z - camP.z) >= 1.2;
            sp.node.active = farEnough;
            if (farEnough) {
                this._tmpV1.setValue(sp.x, sp.y, sp.z);
                sp.node.transform.localPosition = this._tmpV1;
                this._tmpV1.setValue(sp.rx, sp.ry, 0);
                sp.node.transform.localRotationEuler = this._tmpV1;
            }
        }
        // Update 3D spinning brass shells
        for (let i = 0; i < MAX_SHELL_3D; i++) {
            const sh = this._shells3D[i];
            if (!sh.active) continue;
            sh.life -= dt;
            if (sh.life <= 0) {
                sh.active = false;
                sh.node.active = false;
                continue;
            }
            sh.vy -= 18 * dt;
            sh.x += sh.vx * dt;
            sh.y += sh.vy * dt;
            sh.z += sh.vz * dt;
            const shellFloorY = this._model.getSurfaceHeightAt(sh.x, sh.z, sh.y + 0.45) + 0.05;
            if (sh.y <= shellFloorY) {
                sh.y = shellFloorY;
                if (sh.vy < -0.6) {
                    sh.vy = Math.abs(sh.vy) * 0.42;
                    sh.vx *= 0.65;
                    sh.vz *= 0.65;
                } else {
                    sh.vy = 0;
                    sh.vx *= 0.78;
                    sh.vz *= 0.78;
                }
            }
            sh.rx += dt * 780;
            sh.ry += dt * 520;
            this._tmpV1.setValue(sh.x, sh.y, sh.z);
            sh.node.transform.localPosition = this._tmpV1;
            this._tmpV1.setValue(sh.rx, sh.ry, 0);
            sh.node.transform.localRotationEuler = this._tmpV1;
        }
        // Update 3D starburst impact flashes (with <1.2m near-camera culling!)
        for (let i = 0; i < MAX_IMPACT_STARS; i++) {
            const st = this._impactStars[i];
            if (!st.active) continue;
            st.life -= dt;
            if (st.life <= 0) {
                st.active = false;
                st.node.active = false;
                continue;
            }
            const farEnough = Math.hypot(st.x - camP.x, st.y - camP.y, st.z - camP.z) >= 1.2;
            st.node.active = farEnough;
            if (farEnough) {
                const p = st.life / st.maxLife;
                const sc = st.baseScale * (0.45 + Math.sin(p * Math.PI) * 0.72);
                this._tmpV1.setValue(sc, sc, sc);
                st.node.transform.localScale = this._tmpV1;
            }
        }
        // Update 3D expanding hollow shockwave rings
        for (let i = 0; i < MAX_SHOCK_RINGS; i++) {
            const r = this._shockRings[i];
            if (!r.active) continue;
            r.life -= dt;
            if (r.life <= 0) {
                r.active = false;
                r.node.active = false;
                continue;
            }
            const t = 1 - r.life / r.maxLife;
            const ease = 1 - (1 - t) * (1 - t);
            const curR = r.startR + (r.endR - r.startR) * ease;
            this._tmpV1.setValue(curR, 1, curR);
            r.node.transform.localScale = this._tmpV1;
            r.color.a = (1 - t) * 0.36;
            r.mat.albedoColor = r.color;
        }

        if (this._phase === 'play') {
            if (this._keys.left) this._aimYaw += dt * 2.2;
            if (this._keys.right) this._aimYaw -= dt * 2.2;
            const gpExtra = gp.connected
                ? this._pollExtraGamepadButtons()
                : ((this._gpPrevSlide = false), (this._gpPrevBranch = false), { slideHeld: false, slideJust: false, branchJust: false });
            if (gp.connected) {
                this._aimYaw -= gp.rx * dt * 2.85 * this._settings.mouseSens;
                this._aimPitch = Math.max(-1.38, Math.min(1.38, this._aimPitch - gp.ry * dt * 2.15 * this._settings.mouseSens));
                if (gp.yJust) {
                    const curIdx = FPS_WEAPON_ORDER.indexOf(this._model.weapon);
                    const nextIdx = (curIdx + 1) % FPS_WEAPON_ORDER.length;
                    this._selectWeapon(FPS_WEAPON_ORDER[nextIdx], nextIdx);
                }
                if (gp.aJust) this._jumpQueued = true;
                if (gp.lbJust) this._grappleQueued = true;
                if (gp.xJust) this._reloadQueued = true;
                if (gp.rbJust) this._grenadeQueued = true;
                if (gp.bJust) this._meleeQueued = true;
                if (gp.dUpJust) this._droneQueued = true;
                if (gpExtra.slideJust) this._slideQueued = true;
                if (gpExtra.branchJust) this._branchToggleQueued = true;
            }
            this._gpAdsHeld = gp.connected && gp.lt > 0.35;

            const kbFwd = (this._keys.w ? 1 : 0) - (this._keys.s ? 1 : 0);
            const kbRight = (this._keys.d ? 1 : 0) - (this._keys.a ? 1 : 0);
            const fwdIn = Math.max(-1, Math.min(1, kbFwd - (gp.connected ? gp.ly : 0) - this._joyMoveY));
            const rightIn = Math.max(-1, Math.min(1, kbRight + (gp.connected ? gp.lx : 0) + this._joyMoveX));
            if (Math.hypot(fwdIn, rightIn) > 0.1) {
                this._firstHintTimer = Math.min(this._firstHintTimer, 2.2);
            }

            this._prevPx = this._model.px;
            this._prevPy = this._model.py;
            this._prevPz = this._model.pz;

            // Zero Hitstop Input Loss: preserve queued actions while hitstopTimer > 0 so no press is dropped!
            const wasInHitstop = this._model.hitstopTimer > 0;
            const ev = this._model.step(dt, {
                forward: fwdIn,
                right: rightIn,
                jumpPressed: this._jumpQueued,
                jumpHeld: this._jumpHeld || (gp.connected && gp.a),
                slidePressed: this._slideQueued,
                slideHeld: this._slideHeld || gpExtra.slideHeld,
                adsHeld: this._adsHeld || this._gpAdsHeld || this._touchAdsHeld,
                grappleHeld: this._grappleHeld || (gp.connected && gp.lb),
                grapplePressed: this._grappleQueued,
                fireHeld: this._mouseDown || this._touchFireHeld || (gp.connected && gp.rt > 0.35),
                reloadPressed: this._reloadQueued,
                grenadePressed: this._grenadeQueued,
                meleePressed: this._meleeQueued,
                dronePressed: this._droneQueued,
                branchTogglePressed: this._branchToggleQueued,
                weaponSwitch: this._weaponQueued,
                aimYaw: this._aimYaw,
                aimPitch: this._aimPitch,
            });
            this._jumpQueued = false;
            if (!wasInHitstop) {
                this._slideQueued = false;
                this._grappleQueued = false;
                this._reloadQueued = false;
                this._grenadeQueued = false;
                this._meleeQueued = false;
                this._droneQueued = false;
                this._branchToggleQueued = false;
                this._weaponQueued = null;
            }
            if (this._model.grappling) {
                this._grappleAge += dt;
                this._grappleSparkAccum += dt;
                if (this._grappleSparkAccum >= 0.085) {
                    this._grappleSparkAccum = 0;
                    const gSpd = Math.hypot(this._model.vx, this._model.vy, this._model.vz);
                    this._spawnSparks(this._model.grappleX, this._model.grappleY, this._model.grappleZ, 2, gSpd >= 18 ? 'bot' : 'cyan');
                }
            } else {
                this._grappleAge = 0;
                this._grappleSparkAccum = 0;
            }

            if (this._model.mode === 'gauntlet' || this._model.mode === 'daily_gauntlet') {
                this._ghostRecorder.record(this._model.gauntletElapsedSec, this._model.px, this._model.py, this._model.pz, this._model.yaw);
            }
            if (this._model.mode !== 'range') {
                const gFlag =
                    (!this._model.grounded ? GHOST_FLAG_AIR_OR_DASH : 0) |
                    (this._model.grappling ? GHOST_FLAG_HOOK_OR_NOVA : 0) |
                    (ev.fired ? GHOST_FLAG_FIRING : 0);
                this._socialGhostElapsed += AFPS_FIXED_DT;
                this._socialGhostRec.record(AFPS_FIXED_DT, this._model.px, this._model.py, this._model.pz, this._model.yaw, gFlag);
            }

            // Air Bullet-Time WebAudio lowpass sweep + live rising wire-tension grapple pitch + speed wind rush!
            const playerSpd3D = this._model.alive ? Math.hypot(this._model.vx, this._model.vy, this._model.vz) : 0;
            this._sfx.setAirSlowMode(this._model.airSlowActive);
            this._sfx.updateGrappleTension(this._model.grappling && this._model.alive, playerSpd3D);
            this._sfx.updateSpeedWind(
                playerSpd3D,
                !this._model.grounded,
                this._model.slideTimer > 0,
                this._model.diveSlamming
            );
            this._applyWeaponVisualTint(this._model.weapon);

            if (ev.intelCollectedId) {
                this._collectIntelTape(ev.intelCollectedId);
            }
            if (this._briefingTimer > 0) {
                this._briefingTimer = Math.max(0, this._briefingTimer - AFPS_FIXED_DT);
            }
            if (ev.reloadStarted) {
                this._sfx.playReload(this._model.reloadDuration);
                this._actionCycleKind = null;
                this._actionCycleTimer = 0;
                this._actionCycleDelay = 0;
            }
            if (ev.fired) {
                const firedMag = FPS_WEAPONS[ev.weaponFired].magSize;
                const isLowMag =
                    this._model.overclockTimer <= 0 &&
                    this._model.ammo[ev.weaponFired] <= Math.max(1, Math.ceil(firedMag * 0.25));
                this._sfx.playWeapon(ev.weaponFired, isLowMag);
                this._muzzleTimer = ev.weaponFired === 'smg' ? 0.042 : 0.058;
                // Rotate 3D starburst flash randomly each shot for dynamic muzzle energy
                this._tmpV1.setValue(0, 0, Math.random() * 360);
                this._gunFlashRoot.transform.localRotationEuler = this._tmpV1;
                if (ev.weaponFired !== 'sniper' && ev.weaponFired !== 'launcher' && ev.weaponFired !== 'railgun') {
                    this._ejectShellCasing();
                }
                // Critically-damped visual camera recoil impulse (recovers cleanly with zero aim drift!)
                const camAdsDamp = 1 - this._adsVisual * 0.42;
                const yawSign = Math.random() > 0.5 ? 1 : -1;
                if (ev.weaponFired === 'railgun') {
                    this._camRecoilPitchVel += 0.62 * camAdsDamp;
                    this._camRecoilYawVel += yawSign * 0.14 * camAdsDamp;
                } else if (ev.weaponFired === 'sniper') {
                    this._camRecoilPitchVel += 0.56 * camAdsDamp;
                    this._camRecoilYawVel += yawSign * 0.12 * camAdsDamp;
                    this._actionCycleKind = 'bolt';
                    this._actionCycleDelay = 0.16;
                    this._actionCycleDur = 0.28;
                    this._actionCycleTimer = 0.28;
                } else if (ev.weaponFired === 'launcher') {
                    this._camRecoilPitchVel += 0.52 * camAdsDamp;
                    this._camRecoilYawVel += yawSign * 0.16 * camAdsDamp;
                } else if (ev.weaponFired === 'shotgun') {
                    this._camRecoilPitchVel += 0.48 * camAdsDamp;
                    this._camRecoilYawVel += yawSign * 0.18 * camAdsDamp;
                    this._actionCycleKind = 'pump';
                    this._actionCycleDelay = 0.13;
                    this._actionCycleDur = 0.22;
                    this._actionCycleTimer = 0.22;
                } else if (ev.weaponFired === 'smg') {
                    this._camRecoilPitchVel += 0.13 * camAdsDamp;
                    this._camRecoilYawVel += (Math.random() - 0.5) * 0.16 * camAdsDamp;
                } else {
                    this._camRecoilPitchVel += 0.22 * camAdsDamp;
                    this._camRecoilYawVel += yawSign * 0.08 * camAdsDamp;
                }
                // Distinct per-weapon viewmodel kick-back, muzzle-climb & wrist roll-up recovery springs!
                const adsDamp = 1 - this._adsVisual * 0.38;
                if (ev.weaponFired === 'shotgun') {
                    // Punchy Shotgun roll-up + hefty shoulder thump
                    this._vmRecoilStiff = 195;
                    this._vmRecoilDamp = 18;
                    this._vmKickZ = Math.min(0.14, this._vmKickZ + 0.075 * adsDamp);
                    this._vmKickZVel += 1.45 * adsDamp;
                    this._vmClimbPitch = Math.min(22, this._vmClimbPitch + 9.5 * adsDamp);
                    this._vmClimbPitchVel += 145 * adsDamp;
                    this._vmKickRollVel += 115 * adsDamp;
                } else if (ev.weaponFired === 'railgun') {
                    // Heavy Railgun electromagnetic recoil kick + crisp shudder
                    this._vmRecoilStiff = 170;
                    this._vmRecoilDamp = 17;
                    this._vmKickZ = Math.min(0.16, this._vmKickZ + 0.095 * adsDamp);
                    this._vmKickZVel += 1.75 * adsDamp;
                    this._vmClimbPitch = Math.min(20, this._vmClimbPitch + 8.5 * adsDamp);
                    this._vmClimbPitchVel += 130 * adsDamp;
                    this._vmKickRollVel += (Math.random() > 0.5 ? 1 : -1) * 48 * adsDamp;
                } else if (ev.weaponFired === 'sniper' || ev.weaponFired === 'launcher') {
                    this._vmRecoilStiff = 185;
                    this._vmRecoilDamp = 19;
                    this._vmKickZ = Math.min(0.15, this._vmKickZ + 0.082 * adsDamp);
                    this._vmKickZVel += 1.55 * adsDamp;
                    this._vmClimbPitch = Math.min(18, this._vmClimbPitch + 7.5 * adsDamp);
                    this._vmClimbPitchVel += 120 * adsDamp;
                    this._vmKickRollVel += (ev.weaponFired === 'launcher' ? 40 : -32) * adsDamp;
                } else if (ev.weaponFired === 'smg') {
                    // Rapid SMG micro-vibration + tight hyper-fast spring recovery
                    this._vmRecoilStiff = 460;
                    this._vmRecoilDamp = 34;
                    this._vmKickZ = Math.min(0.055, this._vmKickZ + 0.022 * adsDamp);
                    this._vmKickZVel += 0.58 * adsDamp;
                    this._vmClimbPitch = Math.min(7.5, this._vmClimbPitch + 1.8 * adsDamp);
                    this._vmClimbPitchVel += 42 * adsDamp;
                    this._vmKickRollVel += (Math.random() - 0.5) * 95 * adsDamp;
                    this._vmVibX = (Math.random() - 0.5) * 0.014 * adsDamp;
                    this._vmVibY = (Math.random() - 0.5) * 0.011 * adsDamp;
                } else {
                    // Snappy Rifle kick: crisp tight Z punch + fast authoritative muzzle-climb recovery
                    this._vmRecoilStiff = 360;
                    this._vmRecoilDamp = 30;
                    this._vmKickZ = Math.min(0.08, this._vmKickZ + 0.042 * adsDamp);
                    this._vmKickZVel += 0.92 * adsDamp;
                    this._vmClimbPitch = Math.min(11, this._vmClimbPitch + 3.4 * adsDamp);
                    this._vmClimbPitchVel += 72 * adsDamp;
                    this._vmKickRollVel += (Math.random() > 0.5 ? 1 : -1) * 28 * adsDamp;
                }
                // Restrained micro-shake: ZERO on rifle/SMG, subtle tactile pulse on heavy weapons only!
                const shotShake =
                    ev.weaponFired === 'railgun'
                        ? 1.35
                        : ev.weaponFired === 'launcher'
                          ? 1.25
                          : ev.weaponFired === 'sniper'
                            ? 1.15
                            : ev.weaponFired === 'shotgun'
                              ? 0.75
                              : 0;
                if (shotShake > 0) this._shake = Math.min(SHAKE_MAX, Math.max(this._shake, shotShake));
                const fovVelKick =
                    ev.weaponFired === 'railgun'
                        ? -24
                        : ev.weaponFired === 'launcher'
                          ? -18
                          : ev.weaponFired === 'sniper'
                            ? -20
                            : ev.weaponFired === 'shotgun'
                              ? -12
                              : ev.weaponFired === 'smg'
                                ? -3
                                : -5;
                this._impulseFovVel(fovVelKick);
            }
            const locB = this._commercialPrefs.locale;
            if (ev.wallKickTriggered) {
                this._sfx.playWallKick();
                this._impulseFovVel(26);
                this._showBanner('WALL-KICK +1', '#38BDF8');
            }
            if (ev.slideTriggered) {
                this._sfx.playSlide();
                this._impulseFovVel(22);
                this._lastSlideBankSign = rightIn > 0.1 ? -1 : rightIn < -0.1 ? 1 : -1;
            }
            if (ev.overclockActivated) {
                this._sfx.playStyleRankUp(5);
                this._impulseFovVel(26);
                this._showBanner('OVERCLOCK 10s', '#FF5500');
            }
            if (ev.branchToggled) {
                const bSpec = FPS_WEAPON_BRANCHES[ev.branchToggled.weapon][ev.branchToggled.slot];
                if (!this._profile.weaponBranches) this._profile.weaponBranches = {};
                this._profile.weaponBranches[ev.branchToggled.weapon] = ev.branchToggled.slot;
                this._saveProfile();
                this._applyWeaponVisualTint(this._model.weapon, true);
                this._showBanner(`${ev.branchToggled.slot} · ${locShort(locB, AFPS_EN_MAP, bSpec.id, bSpec.shortTag)}`, bSpec.accentColor);
            }
            if (ev.forgeActivated) {
                this._sfx.playStyleRankUp(6);
                this._impulseFovVel(22);
                this._applyWeaponVisualTint(this._model.weapon, true);
                this._showBanner('FORGE +20%', '#F43F5E');
            }
            if (ev.vortexSpawned) {
                this._sfx.playSiphon();
                this._showBanner('VORTEX', '#C084FC');
            }
            let playedExplosionThisTick = false;
            const playExplosionOnce = () => {
                if (!playedExplosionThisTick) {
                    this._sfx.playExplosion();
                    playedExplosionThisTick = true;
                }
            };
            if (ev.landImpactSpeed > 5.0) {
                // Proportional Landing Impact Camera Dip (-0.08m to -0.24m) + crisp spring rebound + viewmodel bob impulse!
                const landNorm = Math.max(0, Math.min(1, (ev.landImpactSpeed - 5.0) / 17.0));
                const dipMag = 0.08 + landNorm * 0.16;
                this._landDip = Math.max(-0.24, Math.min(this._landDip, -dipMag * 0.55));
                this._landDipVel = Math.min(this._landDipVel, -dipMag * 28.0);
                this._vmLandBobVel -= (0.026 + landNorm * 0.036) * 28.0;
            }
            if (ev.landImpactSpeed > 4.5 && !ev.diveSlamImpact && !ev.slamTriggered) {
                this._sfx.playLand(ev.landImpactSpeed);
            }
            if (ev.telegraphWarn && this._warnSfxCd <= 0) {
                this._sfx.playTelegraphWarn(ev.telegraphWarn === 'boss');
                this._warnSfxCd = ev.telegraphWarn === 'boss' ? 0.85 : 0.72;
            }
            if (ev.diveSlamImpact) {
                const ds = ev.diveSlamImpact;
                playExplosionOnce();
                this._shake = Math.min(SHAKE_MAX, 2.0);
                this._impulseFovVel(-26);
                this._spawnShockRing(ds.x, ds.y, ds.z, 0.9, 6.8, '#38BDF8', 0.46);
                this._spawnImpactBurst(ds.x, ds.y + 0.3, ds.z, true);
                this._showBanner('☄ METEOR SLAM!', '#38BDF8');
            }
            for (let i = 0; i < ev.rocketExplosions.length; i++) {
                const ex = ev.rocketExplosions[i];
                playExplosionOnce();
                this._shake = Math.min(SHAKE_MAX, 1.85);
                this._impulseFovVel(ex.rocketJump ? 28 : -16);
                this._spawnImpactStar(ex.x, ex.y + 0.45, ex.z, 2.5);
                this._spawnShockRing(ex.x, Math.max(0.08, ex.y + 0.08), ex.z, 0.7, 7.6, '#10B981', 0.42);
                this._spawnImpactBurst(ex.x, ex.y + 0.45, ex.z, true);
                this._spawnSparks(ex.x, ex.y + 0.35, ex.z, 14);
                if (ex.rocketJump) this._showBanner('ROCKET JUMP!', '#34D399');
            }
            if (ev.grappleAttached) {
                this._markOnboarding('grapple');
                this._sfx.playGrapple();
                this._grappleAge = 0;
                this._grappleSparkAccum = 0;
                this._grappleLatchGold = Boolean(this._grapplePreview?.isYellow);
                // Crisp 28ms micro-latch snap + tactile tug impulse when hook locks onto geometry!
                if (!ev.grappleYanked) {
                    this._grappleLatchSnap = 0.028;
                    this._impulseFovVel(-18);
                    this._vmLandBobVel -= 0.28;
                    this._spawnImpactStar(this._model.grappleX, this._model.grappleY, this._model.grappleZ, 0.95);
                    this._spawnSparks(this._model.grappleX, this._model.grappleY, this._model.grappleZ, 6, 'cyan');
                }
                this._shake = Math.min(SHAKE_MAX, Math.max(this._shake, 0.35));
            }
            if (ev.grappleVaulted) {
                // Grapple Sling-Vault Release: upward wind-rush whoosh SFX + direct +34 spring widen impulse!
                this._sfx.playSlingVault();
                this._impulseFovVel(34);
                this._vmLandBobVel += 0.42;
            }
            if (ev.grenadeThrown) {
                this._markOnboarding('tactical');
                this._sfx.playMelee();
            }
            if (ev.grenadeExploded) {
                playExplosionOnce();
                const isCoreNuke = Boolean(ev.styleTag && ev.styleTag.includes('CORE NUKE'));
                this._bgm.triggerDuck(isCoreNuke ? 0.24 : 0.34, isCoreNuke ? 0.12 : 0.07, isCoreNuke ? 0.3 : 0.2);
                this._shake = Math.min(SHAKE_MAX, isCoreNuke ? 2.6 : 2.0);
                this._impulseFovVel(isCoreNuke ? -32 : -22);
                const ex = ev.grenadeExploded;
                this._spawnImpactStar(ex.x, ex.y + 0.6, ex.z, isCoreNuke ? 4.2 : 2.8);
                this._spawnShockRing(ex.x, ex.y + 0.08, ex.z, 0.8, isCoreNuke ? 14.5 : 9.5, isCoreNuke ? '#FDE047' : '#FB923C', isCoreNuke ? 0.56 : 0.44);
                this._spawnImpactBurst(ex.x, ex.y + 0.6, ex.z, true);
                this._spawnSparks(ex.x, ex.y + 0.5, ex.z, isCoreNuke ? 26 : 16);
                if (isCoreNuke) this._showBanner('CORE NUKE! +85', '#FDE047');
            }
            if (ev.slamTriggered) {
                playExplosionOnce();
                this._shake = Math.min(SHAKE_MAX, 1.9);
                this._spawnShockRing(this._model.px, this._model.py + 0.08, this._model.pz, 0.9, 8.2, '#38BDF8', 0.42);
                this._showBanner('GRAPPLE SLAM!', '#38BDF8');
            }
            if (ev.meleeSwung) {
                this._markOnboarding('tactical');
                this._sfx.playMelee();
                this._shake = Math.min(SHAKE_MAX, Math.max(this._shake, 0.75));
            }
            if (ev.grappleYanked) {
                this._markOnboarding('grapple');
                this._sfx.playGrapple();
                this._yankTetherTimer = this._yankTetherDur;
                this._yankEndX = this._model.grappleX;
                this._yankEndY = this._model.grappleY;
                this._yankEndZ = this._model.grappleZ;
                this._yankTargetBotId = -1;
                let bestYankDist = 5.5;
                for (let bi = 0; bi < this._model.bots.length; bi++) {
                    const bt = this._model.bots[bi];
                    if (!bt.alive || bt.team !== 'red') continue;
                    const d = Math.hypot(bt.x - this._yankEndX, bt.y + 1.15 - this._yankEndY, bt.z - this._yankEndZ);
                    if (d < bestYankDist) {
                        bestYankDist = d;
                        this._yankTargetBotId = bt.id;
                    }
                }
                this._spawnImpactStar(this._yankEndX, this._yankEndY, this._yankEndZ, 1.05);
                this._spawnSparks(this._yankEndX, this._yankEndY, this._yankEndZ, 7, 'cyan');
                this._showBanner('GRAPPLE YANK!', '#38BDF8');
            }
            if (ev.parryTriggered) {
                this._markOnboarding('tactical');
                const pt = ev.parryTriggered;
                this._sfx.playParryBell();
                this._sfx.playSiphon();
                this._bgm.triggerDuck(0.28, 0.08, 0.22);
                // Brief 1-frame crisp white flash pop + instant shield-flash feedback!
                this._parryFlash = 1.0;
                this._siphonFlash = 1.0;
                this._impulseFovVel(-28);
                this._spawnImpactStar(pt.x, pt.y, pt.z, 2.6);
                this._showBanner('PARRY +60', '#FACC15');
                if (this._settings.rumbleEnabled) this._gamepad.rumble(75, 0.5, 0.85);
                this._unlockAchievement('parry_master');
                this._advanceSeasonBounty('parry_or_rescue', 1);
            }
            if (ev.droneDeployed) {
                this._markOnboarding('tactical');
                this._sfx.playSiphon();
                this._showBanner('DRONE', '#22D3EE');
            }
            if (ev.jumpPadTriggered) {
                this._sfx.playJumpPad();
                this._impulseFovVel(32);
            }
            if (ev.ringCollected) {
                const rc = ev.ringCollected;
                this._sfx.playSiphon();
                this._showBanner(rc.timeSaved ? '-1.5s' : 'BOOST', '#FACC15');
            }
            if (ev.gateOpened) {
                this._sfx.playStyleRankUp(3);
                this._showBanner('GATE OPEN', '#22D3EE');
            }
            if (ev.coreDestroyed) {
                const cd = ev.coreDestroyed;
                playExplosionOnce();
                this._spawnImpactStar(cd.x, cd.y, cd.z, 2.8);
                this._spawnShockRing(cd.x, Math.max(0.1, cd.y - 1.0), cd.z, 0.9, 8.2, '#A855F7', 0.48);
                this._showBanner('CORE SHATTERED!', '#C084FC');
            }
            for (let i = 0; i < ev.barrelExplosions.length; i++) {
                const bx = ev.barrelExplosions[i];
                playExplosionOnce();
                this._shake = Math.min(SHAKE_MAX, 1.9);
                this._impulseFovVel(-18);
                this._spawnImpactStar(bx.x, bx.y + 0.5, bx.z, 2.9);
                this._spawnShockRing(bx.x, Math.max(0.08, bx.y - 0.5), bx.z, 0.9, 9.2, '#EF4444', 0.46);
                this._spawnImpactBurst(bx.x, bx.y + 0.4, bx.z, true);
                this._spawnSparks(bx.x, bx.y + 0.4, bx.z, 18);
            }
            if (ev.hackCompleted) {
                this._sfx.playStyleRankUp(5);
                this._showBanner('SIGNAL HACKED!', '#4ADE80');
            }
            if (ev.bossPhaseChanged) {
                playExplosionOnce();
                this._bossPhase2AlertTimer = 3.2;
                this._shake = SHAKE_MAX;
                this._impulseFovVel(-32);
                if (this._settings.rumbleEnabled) this._gamepad.rumble(180, 0.6, 0.9);
                this._showBanner('PHASE 2', '#38BDF8');
            }
            if (ev.bossSlamHit) {
                const bs = ev.bossSlamHit;
                playExplosionOnce();
                this._shake = Math.min(SHAKE_MAX, 1.8);
                if (this._settings.rumbleEnabled) this._gamepad.rumble(120, 0.4, 0.75);
                const slamDiam = (this._model.boss?.slamRange ?? 7.8) * 2;
                this._spawnShockRing(bs.x, bs.y + 0.1, bs.z, 1.2, slamDiam, '#EF4444', 0.55);
            }
            if (ev.bossDefeated) {
                playExplosionOnce();
                this._sfx.playStyleRankUp(6);
                this._impulseFovVel(-36);
                this._bgm.triggerDuck(0.22, 0.16, 0.36);
                if (this._settings.rumbleEnabled) this._gamepad.rumble(220, 0.7, 1.0);
                this._unlockAchievement('titan_slayer');
                const vBoss = this._model.boss?.variant ?? 'omega';
                this._recordCodexKill(`boss_${vBoss}`);
                const bName =
                    vBoss === 'valkyrie'
                        ? 'VALKYRIE-07'
                        : vBoss === 'inferno'
                          ? 'INFERNO-X'
                          : vBoss === 'mirage'
                            ? 'MIRAGE-ZERO'
                            : 'OMEGA-09';
                this._showBanner(`${bName} DESTROYED!`, '#FACC15');
                this._advanceSeasonBounty('boss_clear', 1);
            }
            if (ev.styleTag) {
                this._stylePop = 1.0;
                this._pushFeed(ev.styleTag, '#FACC15');
            }
            if (ev.styleRankUp) {
                const order: AfpsStyleRankId[] = ['D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];
                const idx = order.indexOf(ev.styleRankUp);
                this._sfx.playStyleRankUp(idx);
                this._stylePop = 1.45;
                this._rankUpFlash = 1.0;
                this._rankUpColor =
                    ev.styleRankUp === 'S' || ev.styleRankUp === 'SS' || ev.styleRankUp === 'SSS'
                        ? VISOR_ORANGE
                        : ev.styleRankUp === 'A'
                          ? VISOR_ORANGE_HI
                          : VISOR_CYAN;
                if (idx >= 3) this._advanceSeasonBounty('style_or_combo', 1);
                if (idx >= 4) this._unlockAchievement('aerial_ace');
            }
            if (ev.shieldHealed > 0) {
                this._sfx.playSiphon();
                this._siphonFlash = 1.0;
                this._showBanner(`+${ev.shieldHealed}`, '#4ADE80');
            }
            if (ev.playerHitAngle !== null) {
                this._dmgArcAngle = ev.playerHitAngle;
                this._dmgArcTimer = 1.0;
                this._dmgArcs.push(ev.playerHitAngle, 1.0);
                this._hurtVignette = 0.85;
                this._shake = Math.min(SHAKE_MAX, 1.5);
                // Directional hurt-flinch roll & brief upward flinch (recovers cleanly via critical damping!)
                const latSin = Math.sin(ev.playerHitAngle);
                const flinchSign = Math.abs(latSin) > 0.16 ? -Math.sign(latSin) : Math.random() > 0.5 ? 1 : -1;
                this._hurtFlinchRollVel += flinchSign * 44;
                this._hurtFlinchPitchVel += 0.34;
                this._sfx.duckOnHurt();
                this._bgm.triggerHurtMuffle(520, 0.28);
                if (ev.gutsTriggered) {
                    this._showBanner('LAST STAND · 1 HP!', '#FACC15');
                }
            }
            for (let i = 0; i < ev.shieldBreaks.length; i++) {
                const sb = ev.shieldBreaks[i];
                this._sfx.playShieldBreak();
                this._spawnImpactStar(sb.x, sb.y, sb.z, 1.65);
                this._spawnCyanShards(sb.x, sb.y, sb.z, 10);
                this._pushFeed('SHIELD SHATTER!', VISOR_CYAN);
            }
            for (let i = 0; i < ev.impactPoints.length; i++) {
                const ip = ev.impactPoints[i];
                const isBotHit = Boolean(ip.hitBot);
                this._spawnImpactStar(ip.x, ip.y, ip.z, ip.heavy ? 1.45 : isBotHit ? 0.92 : 0.65);
                this._spawnImpactBurst(ip.x, ip.y, ip.z, ip.heavy, isBotHit);
                this._spawnSparks(ip.x, ip.y, ip.z, ip.heavy ? 10 : isBotHit ? 5 : 4, isBotHit ? 'bot' : 'wall');
            }
            // Deduplicate per-tick hit/kill/shield SFX so multi-pellet shotgun blasts & railgun pierces stay punchy!
            let anyPopupHit = false;
            let anyPopupKill = false;
            let anyPopupHeadshot = false;
            let anyPopupBlock = false;
            for (let i = 0; i < ev.popups.length; i++) {
                const p = ev.popups[i];
                this._hitMarker = 1.0;
                if (!p.blocked && (!this._model.grounded || this._model.wallRunSide !== 0)) {
                    this._markOnboarding('air_hit');
                }
                if (p.blocked) {
                    anyPopupBlock = true;
                    this._spawnFloat(p.x, p.y, p.z, 'SHIELD', '#38BDF8', 22);
                } else {
                    anyPopupHit = true;
                    if (p.kill) anyPopupKill = true;
                    if (p.headshot) anyPopupHeadshot = true;
                    const tag = p.headshot && !p.kill ? `${p.amount}!` : `${p.amount}`;
                    this._spawnFloat(p.x, p.y, p.z, tag, p.kill ? '#FACC15' : p.headshot ? '#FDE047' : '#FCA5A5', p.kill ? 34 : p.headshot ? 30 : 25);
                    if (p.kill) this._impulseFovVel(-18);
                }
            }
            // Register rapid multi-kill chain BEFORE kill SFX so ascending pentatonic pitch climbs 1->2->3->4->5+!
            let multiKillAnn: ReturnType<MultiKillTracker['registerKills']> = null;
            if (ev.killedBots.length > 0) {
                const redKills = ev.killedBots.filter((kb) => kb.team === 'red');
                if (redKills.length > 0) {
                    this._advanceSeasonBounty('kills', redKills.length);
                    const airOrHead = redKills.filter((kb) => kb.headshot || !this._model.grounded).length;
                    if (airOrHead > 0) this._advanceSeasonBounty('aerial_or_crit', airOrHead);
                }
                multiKillAnn = this._multiKill.registerKills(ev.killedBots.length);
            }
            if (anyPopupHit) {
                const isAirborneCrit = !this._model.grounded || this._model.grappling || this._model.wallRunSide !== 0;
                const isCritSnap = anyPopupHeadshot || (anyPopupKill && isAirborneCrit);
                this._hitMarkerType = anyPopupKill ? 'kill' : 'hit';
                this._hitMarkerCrit = isCritSnap;
                this._hitMarkerScale = isCritSnap ? 1.22 : 1.0;
                this._sfx.playHit(anyPopupKill, anyPopupHeadshot, Math.max(1, this._multiKill.count), this._model.weapon);
            } else if (anyPopupBlock) {
                this._hitMarkerType = 'block';
                this._hitMarkerCrit = false;
                this._hitMarkerScale = 1.0;
                this._sfx.playShieldClank();
            }
            // Dramatic Directional Knockback Collapse Ragdoll + Colored 3D Armor-Shatter Cubes + Flying Siphon Orbs!
            for (let i = 0; i < ev.killedBots.length; i++) {
                const kb = ev.killedBots[i];
                if (kb.team === 'red') this._recordCodexKill(kb.role);
                const rig = this._botVis.get(kb.id);
                if (rig) {
                    rig.dyingTimer = rig.dyingMax;
                    rig.dyingDirX = kb.dirX;
                    rig.dyingDirZ = kb.dirZ;
                    // Transform shot direction into bot local space for directional fall pitch & roll!
                    const bFwdX = Math.sin(kb.yaw);
                    const bFwdZ = Math.cos(kb.yaw);
                    const bRightX = -bFwdZ;
                    const bRightZ = bFwdX;
                    const fwdDot = kb.dirX * bFwdX + kb.dirZ * bFwdZ;
                    const rightDot = kb.dirX * bRightX + kb.dirZ * bRightZ;
                    rig.dyingFallPitch = fwdDot > 0.18 ? 86 : -86;
                    rig.dyingFallRoll = Math.max(-52, Math.min(52, rightDot * 48 + (fwdDot >= 0 ? 12 : -12)));
                    rig.dyingX = kb.x;
                    rig.dyingY = kb.y;
                    rig.dyingZ = kb.z;
                    rig.dyingYaw = kb.yaw;
                    rig.dyingVy = kb.viaMelee ? 5.6 : 3.2;
                }
                this._spawnShatterCubes(kb.x, kb.y + 1.05, kb.z, kb.team, kb.role, kb.dirX, kb.dirZ, kb.viaMelee || kb.headshot ? 12 : 9);
                if (kb.siphonHealed) {
                    this._spawnSiphonOrbs(kb.x, kb.y + 1.2, kb.z);
                }
            }
            if (multiKillAnn) {
                this._pushFeed(tLoc(this._commercialPrefs.locale, multiKillAnn.titleZh, multiKillAnn.titleEn), multiKillAnn.color);
            }

            if (ev.playerDied) {
                this._sfx.cancelReload();
            }
            if (ev.airKill) {
                this._airKillPop = 1.0;
                this._sfx.playAirKillChime();
                this._pushFeed('AIR KILL! +⚡', '#67E8F9');
                this._ui.triggerPop('abil_grp', ABIL_X0 + ABIL_SIZE * 0.5, ABIL_Y + ABIL_SIZE * 0.5, '#67E8F9', 44);
                if (ev.killedBots.length > 0) {
                    const akb = ev.killedBots[0];
                    this._spawnFloat(akb.x, akb.y + 2.35, akb.z, 'AIR KILL! +⚡', '#67E8F9', 26);
                }
            }
            if (ev.modDraftReady && this._model.pendingModDraft) {
                this._uiSfx.playStarPop(2);
                this._setPhase('mod_draft');
            } else if (ev.matchEnded) {
                this._bankStageOrMatchReward();
                this._uiSfx.playStarPop(this._model.winner === 'blue' ? 3 : 0);
                this._setPhase('result');
            }
        } else {
            this._sfx.updateGrappleTension(false, 0);
            this._sfx.updateSpeedWind(0, false, false, false);
            this._prevPx = this._model.px;
            this._prevPy = this._model.py;
            this._prevPz = this._model.pz;
        }

        this._sync3D(dt);
    }

    /** Direct FOV spring velocity impulse (replaces double-damped _fovPunch for crisp snappy feedback!). */
    private _impulseFovVel(delta: number): void {
        this._fovSpringVel = Math.max(-110, Math.min(110, this._fovSpringVel + delta));
    }

    /** Per-render-frame 120Hz/144Hz smooth camera & viewmodel sway using interpolated player position + live mouse aim! */
    private _syncCameraAndViewmodel(renderDt: number, alpha: number): void {
        const m = this._model;
        const animTime = this._time + (this._phase === 'play' ? this._accum : 0);
        const horizSpd = Math.hypot(m.vx, m.vz);
        const speed3D = Math.hypot(m.vx, m.vy * 0.72, m.vz);

        // Render-rate smooth ADS interpolation (_adsVisual) for silky 120Hz+ transitions!
        const adsTarget =
            renderDt === 0
                ? m.adsBlend
                : this._phase === 'play' && m.alive
                  ? this._adsHeld || this._gpAdsHeld
                      ? 1
                      : 0
                  : 0;
        if (renderDt > 0) {
            this._adsVisual += (adsTarget - this._adsVisual) * (1 - Math.exp(-16 * renderDt));
        } else {
            this._adsVisual = adsTarget;
        }
        const ads = this._adsVisual;

        // True 3D-velocity spring FOV + grapple whip surge + smooth ADS blending EVEN mid-grapple!
        const userFov = BASE_FOV + this._settings.fovOffset;
        const speedNorm = Math.max(0, Math.min(1, (speed3D - 11.5) / 14.5));
        const grappleWhip =
            m.grappling
                ? 5.5 + Math.min(4.8, (speed3D / 25) * 4.8) + (this._grappleAge < 0.24 ? (1 - this._grappleAge / 0.24) * 2.2 : 0)
                : 0;
        const slideFov = m.slideTimer > 0 ? 3.4 : 0;
        const speedSurgeTarget =
            this._phase === 'play' && m.alive
                ? (speedNorm * 8.5 + grappleWhip + slideFov) * (1 - ads * 0.74)
                : 0;
        this._speedFov = speedSurgeTarget;
        const baseTarget = userFov + (ADS_FOV - BASE_FOV) * ads;
        const targetFov = Math.max(46, Math.min(106, baseTarget + speedSurgeTarget));

        // Smooth render-rate speed-line alpha ramp (zero abrupt 1-frame pop-in/out!)
        const wantsSpeedLines =
            this._phase === 'play' &&
            m.alive &&
            (m.grappling || m.wallRunSide !== 0 || m.slideTimer > 0 || m.overclockTimer > 0 || horizSpd >= AFPS_SPEEDLINE_THRESHOLD || speed3D > 14.5);
        const targetSpeedLineAlpha = wantsSpeedLines
            ? m.overclockTimer > 0
                ? 0.34
                : m.grappling || m.wallRunSide !== 0
                  ? 0.38
                  : Math.min(0.28, Math.max(0.12, (Math.max(speed3D, horizSpd) - AFPS_SPEEDLINE_THRESHOLD) * 0.048))
            : 0;
        if (renderDt > 0) {
            const rampRate = targetSpeedLineAlpha > this._speedLineAlpha ? 11.0 : 7.5;
            this._speedLineAlpha += (targetSpeedLineAlpha - this._speedLineAlpha) * (1 - Math.exp(-rampRate * renderDt));
            if (this._speedLineAlpha < 0.004 && targetSpeedLineAlpha === 0) this._speedLineAlpha = 0;
        } else {
            this._speedLineAlpha = targetSpeedLineAlpha;
        }

        // Gentle scenic camera breathe on Title screen behind the Armory Hub
        const titleOrbit = this._phase === 'title' ? Math.sin(animTime * 0.35) * 0.22 : 0;
        const viewYaw = this._phase === 'play' ? this._aimYaw : m.yaw + titleOrbit;
        const viewPitch = this._phase === 'title' ? 0.1 : this._phase === 'play' ? this._aimPitch : m.pitch;
        const rightIn = (this._keys.d ? 1 : 0) - (this._keys.a ? 1 : 0);

        const aimFwdX = Math.sin(viewYaw) * Math.cos(viewPitch);
        const aimFwdY = Math.sin(viewPitch);
        const aimFwdZ = Math.cos(viewYaw) * Math.cos(viewPitch);
        const rightCamX = -Math.cos(viewYaw);
        const rightCamZ = Math.sin(viewYaw);

        // Camera banking targets: Wall-Run (+-7.5deg), Grapple Swing (+-4.2deg), Crouch-Slide (+-3.0deg), Ground Strafe (+-1.2deg)!
        const targetWrRoll = this._phase === 'play' ? m.wallRunSide * 7.5 : 0;
        let targetBankRoll = 0;
        if (this._phase === 'play' && m.alive) {
            if (m.grappling) {
                const latVel = m.vx * rightCamX + m.vz * rightCamZ;
                targetBankRoll = Math.max(-4.2, Math.min(4.2, -(latVel / 13.5) * 4.2 - rightIn * 1.1));
            } else if (m.slideTimer > 0) {
                const slideSign = rightIn !== 0 ? -Math.sign(rightIn) : this._lastSlideBankSign;
                targetBankRoll = slideSign * 3.0;
            } else if (m.grounded) {
                targetBankRoll = -rightIn * 1.2 * (1 - ads * 0.65);
            }
        }
        const targetDip = this._phase === 'play' && m.slideTimer > 0 ? -0.62 : 0;
        this._slideEyeDip += (targetDip - this._slideEyeDip) * (renderDt > 0 ? 1 - Math.exp(-16 * renderDt) : 1);

        // Sub-stepped physical springs: FOV, camera recoil, hurt flinch, banking roll, wall-run roll, landing dip & viewmodel springs!
        if (renderDt > 0) {
            const subSteps = Math.min(4, Math.max(1, Math.ceil(renderDt / 0.016)));
            const h = renderDt / subSteps;
            for (let s = 0; s < subSteps; s++) {
                // Damped spring FOV
                this._fovSpringVel += (135 * (targetFov - this._fovSpring) - 22.5 * this._fovSpringVel) * h;
                this._fovSpring += this._fovSpringVel * h;
                // Critically-damped visual camera recoil springs (zero aim drift!)
                this._camRecoilPitchVel += (400 * (0 - this._camRecoilPitch) - 40 * this._camRecoilPitchVel) * h;
                this._camRecoilPitch = Math.max(-0.08, Math.min(0.14, this._camRecoilPitch + this._camRecoilPitchVel * h));
                this._camRecoilYawVel += (400 * (0 - this._camRecoilYaw) - 40 * this._camRecoilYawVel) * h;
                this._camRecoilYaw = Math.max(-0.07, Math.min(0.07, this._camRecoilYaw + this._camRecoilYawVel * h));
                // Critically-damped directional hurt-flinch roll & pitch springs
                this._hurtFlinchRollVel += (260 * (0 - this._hurtFlinchRoll) - 32.2 * this._hurtFlinchRollVel) * h;
                this._hurtFlinchRoll = Math.max(-4.5, Math.min(4.5, this._hurtFlinchRoll + this._hurtFlinchRollVel * h));
                this._hurtFlinchPitchVel += (290 * (0 - this._hurtFlinchPitch) - 34 * this._hurtFlinchPitchVel) * h;
                this._hurtFlinchPitch = Math.max(-0.04, Math.min(0.06, this._hurtFlinchPitch + this._hurtFlinchPitchVel * h));
                // Smooth camera banking roll spring (strafe / slide / grapple swing)
                this._camBankRollVel += (120 * (targetBankRoll - this._camBankRoll) - 21.8 * this._camBankRollVel) * h;
                this._camBankRoll += this._camBankRollVel * h;
                // Wall-run spring roll (damped smoothly at 12/s)
                this._wallRunRollVel += (144 * (targetWrRoll - this._wallRunRoll) - 12 * 1.9 * this._wallRunRollVel) * h;
                this._wallRunRoll += this._wallRunRollVel * h;
                // Landing impact camera dip-and-rebound spring
                this._landDipVel += (210 * (0 - this._landDip) - 21 * this._landDipVel) * h;
                this._landDip = Math.max(-0.26, Math.min(0.06, this._landDip + this._landDipVel * h));
                // Viewmodel landing bob impulse spring
                this._vmLandBobVel += (190 * (0 - this._vmLandBob) - 18 * this._vmLandBobVel) * h;
                this._vmLandBob = Math.max(-0.08, Math.min(0.05, this._vmLandBob + this._vmLandBobVel * h));
                // Distinct per-weapon recoil kick-back, muzzle-climb & roll recovery springs
                this._vmKickZVel += (this._vmRecoilStiff * (0 - this._vmKickZ) - this._vmRecoilDamp * this._vmKickZVel) * h;
                this._vmKickZ = Math.max(-0.025, Math.min(0.18, this._vmKickZ + this._vmKickZVel * h));
                this._vmClimbPitchVel += (this._vmRecoilStiff * (0 - this._vmClimbPitch) - this._vmRecoilDamp * this._vmClimbPitchVel) * h;
                this._vmClimbPitch = Math.max(-4, Math.min(24, this._vmClimbPitch + this._vmClimbPitchVel * h));
                this._vmKickRollVel += (this._vmRecoilStiff * 0.85 * (0 - this._vmKickRoll) - this._vmRecoilDamp * 0.9 * this._vmKickRollVel) * h;
                this._vmKickRoll = Math.max(-16, Math.min(18, this._vmKickRoll + this._vmKickRollVel * h));
            }
            const vibDecay = Math.exp(-26 * renderDt);
            this._vmVibX *= vibDecay;
            this._vmVibY *= vibDecay;
            if (this._actionCycleDelay > 0) {
                this._actionCycleDelay = Math.max(0, this._actionCycleDelay - renderDt);
                if (this._actionCycleDelay <= 0 && this._phase === 'play' && m.alive && this._actionCycleKind) {
                    this._sfx.playActionCycle(this._actionCycleKind);
                    if (this._actionCycleKind === 'bolt') {
                        this._ejectShellCasing('sniper');
                    }
                }
            } else if (this._actionCycleTimer > 0) {
                this._actionCycleTimer = Math.max(0, this._actionCycleTimer - renderDt);
                if (this._actionCycleTimer <= 0) this._actionCycleKind = null;
            }
        } else {
            this._fovSpring = targetFov;
            this._fovSpringVel = 0;
            this._wallRunRoll = targetWrRoll;
            this._wallRunRollVel = 0;
            this._camBankRoll = targetBankRoll;
            this._camBankRollVel = 0;
        }
        this._camera.fieldOfView = Math.max(46, Math.min(106, this._fovSpring));

        // Apply visual recoil & hurt-flinch offsets ONLY to camera look vector (never drifts player aim!)
        const visYaw = viewYaw + this._camRecoilYaw;
        const visPitch = Math.max(-1.42, Math.min(1.42, viewPitch + this._camRecoilPitch + this._hurtFlinchPitch));
        const fwdX = Math.sin(visYaw) * Math.cos(visPitch);
        const fwdY = Math.sin(visPitch);
        const fwdZ = Math.cos(visYaw) * Math.cos(visPitch);
        this._liveCamFwdX = fwdX;
        this._liveCamFwdY = fwdY;
        this._liveCamFwdZ = fwdZ;
        const visRightX = -Math.cos(visYaw);
        const visRightZ = Math.sin(visYaw);
        this._liveCamRightX = visRightX;
        this._liveCamRightY = 0;
        this._liveCamRightZ = visRightZ;
        this._liveCamUpX = -visRightZ * fwdY;
        this._liveCamUpY = visRightZ * fwdX - visRightX * fwdZ;
        this._liveCamUpZ = visRightX * fwdY;

        // Mouse-turn inertial lag sway (_vmSwayX, _vmSwayY) on the 3D weapon rig
        if (renderDt > 0 && this._phase === 'play') {
            let dYaw = viewYaw - this._prevViewYaw;
            while (dYaw > Math.PI) dYaw -= Math.PI * 2;
            while (dYaw < -Math.PI) dYaw += Math.PI * 2;
            const dPitch = viewPitch - this._prevViewPitch;
            const swayScale = 1 - ads * 0.74;
            this._vmSwayX = Math.max(-0.036, Math.min(0.036, this._vmSwayX + dYaw * 0.14 * swayScale));
            this._vmSwayY = Math.max(-0.026, Math.min(0.026, this._vmSwayY - dPitch * 0.12 * swayScale));
            const swayDecay = Math.exp(-13 * renderDt);
            this._vmSwayX *= swayDecay;
            this._vmSwayY *= swayDecay;
        } else {
            this._vmSwayX = 0;
            this._vmSwayY = 0;
        }
        this._prevViewYaw = viewYaw;
        this._prevViewPitch = viewPitch;

        // Interpolate player eye position between previous and current fixed physics tick (snap on teleports/respawns!)
        const jumpDist = Math.hypot(m.px - this._prevPx, m.py - this._prevPy, m.pz - this._prevPz);
        const a = jumpDist > 4.0 ? 1 : alpha;
        const ipx = this._prevPx + (m.px - this._prevPx) * a;
        const ipy = this._prevPy + (m.py - this._prevPy) * a;
        const ipz = this._prevPz + (m.pz - this._prevPz) * a;

        const shakeAmp = SHAKE_WORLD_AMP * this._settings.shakeScale;
        const sx = (Math.random() - 0.5) * this._shake * shakeAmp;
        const sy = (Math.random() - 0.5) * this._shake * shakeAmp;
        const eyeX = ipx + sx;
        const eyeY = ipy + AFPS_EYE_HEIGHT + this._slideEyeDip + this._landDip + sy;
        const eyeZ = ipz;
        this._liveEyeX = eyeX;
        this._liveEyeY = eyeY;
        this._liveEyeZ = eyeZ;

        this._tmpV1.setValue(eyeX, eyeY, eyeZ);
        this._camera.transform.position = this._tmpV1;
        this._tmpV2.setValue(eyeX + fwdX * 22, eyeY + fwdY * 22, eyeZ + fwdZ * 22);
        const totalRollDeg = this._wallRunRoll + this._camBankRoll + this._hurtFlinchRoll;
        const rollRad = (totalRollDeg * Math.PI) / 180;
        this._tmpV3.setValue(-visRightX * Math.sin(rollRad), Math.cos(rollRad), -visRightZ * Math.sin(rollRad));
        this._camera.transform.lookAt(this._tmpV2, this._tmpV3, false, true);
        this._tmpV3.setValue(0, 1, 0);

        // Update Live Grapple Lock Preview along exact true player aim ray
        if (this._phase === 'play' && m.alive && !m.grappling && m.grappleCharges > 0) {
            this._grapplePreview = m.previewGrappleAnchor(aimFwdX, aimFwdY, aimFwdZ);
        } else {
            this._grapplePreview = null;
        }

        // First-Person Viewmodel Choreography: Speed-Scaled Bob, Titanfall Cant, 3-Stage Reload, Pump/Bolt, Melee Dip & Clean HUD Separation!
        this._gunRoot.active = this._phase !== 'title';
        const moving = horizSpd > 0.8 && m.grounded && m.slideTimer <= 0;
        if (renderDt > 0 && moving) {
            this._walkBobPhase += renderDt * (4.4 + Math.min(11.5, horizSpd * 0.58));
        }
        const spdRatio = moving ? Math.min(1.25, horizSpd / 11.4) : 0;
        const bobAmp = spdRatio * (1 - ads * 0.80);
        const bobX = moving ? Math.cos(this._walkBobPhase) * 0.014 * bobAmp : 0;
        const bobY = moving ? Math.abs(Math.sin(this._walkBobPhase)) * 0.018 * bobAmp : Math.sin(animTime * 2.1) * 0.0035;

        // Titanfall-style Weapon Cant during Slide (+18deg + tuck), Wall-Run (-wallRunSide * 12deg) & fast non-firing sprint!
        const hipMask = 1 - ads * 0.88;
        const isFastSprint = moving && horizSpd > 9.4 && m.fireCooldown <= 0 && m.reloadTimer <= 0 && ads < 0.15;
        let cantRollTgt = 0;
        let cantPitchTgt = 0;
        let cantXTgt = 0;
        let cantYTgt = 0;
        if (m.slideTimer > 0) {
            cantRollTgt = 18 * hipMask;
            cantPitchTgt = -3.5 * hipMask;
            cantXTgt = -0.036 * hipMask;
            cantYTgt = -0.022 * hipMask;
        } else if (m.wallRunSide !== 0) {
            cantRollTgt = -m.wallRunSide * 12 * hipMask;
            cantXTgt = -m.wallRunSide * 0.022 * hipMask;
        } else if (isFastSprint) {
            cantRollTgt = -10.5 * hipMask;
            cantPitchTgt = -4.5 * hipMask;
            cantXTgt = -0.024 * hipMask;
            cantYTgt = -0.012 * hipMask;
        }

        const vmBlend = renderDt > 0 ? 1 - Math.exp(-12 * renderDt) : 1;
        this._vmCantRoll += (cantRollTgt - this._vmCantRoll) * vmBlend;
        this._vmCantPitch += (cantPitchTgt - this._vmCantPitch) * vmBlend;
        this._vmCantX += (cantXTgt - this._vmCantX) * vmBlend;
        this._vmCantY += (cantYTgt - this._vmCantY) * vmBlend;

        const targetRoll = -rightIn * 3.8 * (1 - ads * 0.75);
        this._strafeRoll += (targetRoll - this._strafeRoll) * vmBlend;
        const targetAirY = m.grounded ? 0 : Math.max(-0.045, Math.min(0.045, -m.vy * 0.0038));
        this._airLagY += (targetAirY - this._airLagY) * vmBlend;

        // Crisp 3-Stage Procedural Reload: 1) Cant/Eject (0..0.35) -> 2) Mag-Seat Bump (0.35..0.72) -> 3) Bolt-Rack Settle (0.72..1.0)!
        let relY = 0;
        let relZ = 0;
        let relPitch = 0;
        let relRoll = 0;
        if (m.reloadTimer > 0) {
            const reloadDur = Math.max(0.05, m.reloadDuration);
            const p = Math.max(0, Math.min(1, 1 - m.reloadTimer / reloadDur));
            if (p < 0.35) {
                const u = p / 0.35;
                const e = u * (2 - u);
                relY = -0.11 * e;
                relPitch = -19 * e;
                relRoll = 26 * e;
            } else if (p < 0.72) {
                const u = (p - 0.35) / 0.37;
                const seatBump = u > 0.35 && u < 0.75 ? Math.sin(((u - 0.35) / 0.4) * Math.PI) : 0;
                relY = -0.11 + seatBump * 0.042;
                relZ = -seatBump * 0.018;
                relPitch = -19 + seatBump * 7.5;
                relRoll = 26 - seatBump * 6;
            } else {
                const u = (p - 0.72) / 0.28;
                const back = 1 - u;
                const rack = u > 0.15 && u < 0.78 ? Math.sin(((u - 0.15) / 0.63) * Math.PI) : 0;
                relY = -0.11 * back + rack * 0.014;
                relZ = rack * 0.038;
                relPitch = -19 * back + rack * 5.0;
                relRoll = 26 * back - rack * 9.5;
            }
        }

        // Secondary Shotgun Pump / Sniper Bolt Kick choreography!
        let cycZ = 0;
        let cycPitch = 0;
        let cycRoll = 0;
        if (this._actionCycleKind && this._actionCycleDelay <= 0 && this._actionCycleTimer > 0 && this._actionCycleDur > 0) {
            const u = 1 - this._actionCycleTimer / this._actionCycleDur;
            const pulse = Math.sin(u * Math.PI);
            if (this._actionCycleKind === 'pump') {
                cycZ = pulse * 0.032;
                cycPitch = -pulse * 3.5;
                cycRoll = pulse * 6.5;
            } else {
                cycZ = pulse * 0.026;
                cycPitch = pulse * 4.2;
                cycRoll = pulse * 10.5;
            }
        }

        const equipDip = this._equipAnim * this._equipAnim * 0.22;
        const meleeFrac = m.meleeSwingTimer > 0 ? Math.sin((m.meleeSwingTimer / 0.24) * Math.PI) : 0;
        const meleeDipY = meleeFrac * 0.22;
        const meleeShiftX = meleeFrac * 0.08;
        // Elevated, sleek hipfire pose (0.335, -0.148, -0.50 @ 0.90x scale) for generous separation above bottom-right HUD dock!
        const gx = (0.335 + bobX + this._vmCantX) * (1 - ads) + 0.0 * ads + this._vmSwayX + this._vmVibX + meleeShiftX;
        const gy =
            (-0.148 - bobY + this._airLagY + this._vmCantY + relY - equipDip - meleeDipY) * (1 - ads) +
            (-0.132 + relY * 0.65 - equipDip * 0.6 - meleeDipY * 0.8) * ads +
            this._vmSwayY +
            this._vmLandBob * (1 - ads * 0.55) +
            this._vmVibY;
        const gz = -0.50 + ads * 0.05 + this._vmKickZ + relZ + cycZ + (m.slideTimer > 0 ? 0.025 * hipMask : 0);
        this._tmpV1.setValue(gx, gy, gz);
        this._gunRoot.transform.localPosition = this._tmpV1;
        const vmScale = 0.90 + ads * 0.10;
        this._tmpV1.setValue(vmScale, vmScale, vmScale);
        this._gunRoot.transform.localScale = this._tmpV1;
        // Crisp per-weapon muzzle climb + wrist roll-up + Titanfall cant + 3-stage reload + pump/bolt!
        const swayYawDeg = this._vmSwayX * 145;
        const swayPitchDeg = this._vmSwayY * 130;
        this._tmpV1.setValue(
            this._vmClimbPitch + swayPitchDeg + this._vmCantPitch + relPitch + cycPitch - equipDip * 52 - meleeFrac * 26,
            swayYawDeg,
            this._strafeRoll + this._vmKickRoll + this._vmCantRoll + relRoll + cycRoll + this._vmSwayX * 95
        );
        this._gunRoot.transform.localRotationEuler = this._tmpV1;

        // Independent Camera-Parented Blue Gauntlet: explosive melee snap, anchor-tracking grapple aim & retracting yank tug!
        const activeTether = m.grappling || this._yankTetherTimer > 0;
        this._blueHandRoot.active = this._phase !== 'title' && (m.meleeSwingTimer > 0 || activeTether);
        if (m.meleeSwingTimer > 0) {
            const mt = 1 - m.meleeSwingTimer / 0.24;
            const punch = Math.pow(Math.max(0, Math.sin(mt * Math.PI)), 0.52);
            this._tmpV1.setValue(-0.16 + punch * 0.20, -0.25 + punch * 0.16, -0.34 - punch * 0.52);
            this._blueHandRoot.transform.localPosition = this._tmpV1;
            this._tmpV1.setValue(punch * 14, punch * 18, -punch * 54);
            this._blueHandRoot.transform.localRotationEuler = this._tmpV1;
        } else if (activeTether) {
            const ancX = m.grappling ? m.grappleX : this._yankEndX;
            const ancY = m.grappling ? m.grappleY : this._yankEndY;
            const ancZ = m.grappling ? m.grappleZ : this._yankEndZ;
            const toX = ancX - eyeX;
            const toY = ancY - eyeY;
            const toZ = ancZ - eyeZ;
            const locX = toX * this._liveCamRightX + toY * this._liveCamRightY + toZ * this._liveCamRightZ;
            const locY = toX * this._liveCamUpX + toY * this._liveCamUpY + toZ * this._liveCamUpZ;
            const locFwd = Math.max(0.65, toX * fwdX + toY * fwdY + toZ * fwdZ);
            const aimShiftX = Math.max(-0.06, Math.min(0.10, (locX / locFwd) * 0.08));
            const aimShiftY = Math.max(-0.06, Math.min(0.09, (locY / locFwd) * 0.08));
            const aimPitchDeg = Math.max(-18, Math.min(26, ((Math.atan2(locY, locFwd) * 180) / Math.PI) * 0.52));
            const aimYawDeg = Math.max(-24, Math.min(20, ((-Math.atan2(locX, locFwd) * 180) / Math.PI) * 0.52));
            const yankPullZ = !m.grappling && this._yankTetherTimer > 0 ? (1 - this._yankTetherTimer / this._yankTetherDur) * 0.12 : 0;
            this._tmpV1.setValue(-0.24 + aimShiftX, -0.19 + aimShiftY, -0.46 + yankPullZ);
            this._blueHandRoot.transform.localPosition = this._tmpV1;
            this._tmpV1.setValue(6 + aimPitchDeg, 10 + aimYawDeg, 12);
            this._blueHandRoot.transform.localRotationEuler = this._tmpV1;
        } else {
            this._tmpV1.setValue(-0.26, -0.36, -0.44);
            this._blueHandRoot.transform.localPosition = this._tmpV1;
            this._tmpV1.setValue(0, 0, 0);
            this._blueHandRoot.transform.localRotationEuler = this._tmpV1;
        }

        // Depth-Tested 3D Grapple Hook Claw + Expanding Cyan/Gold Latch Ring oriented along tether vector!
        const showClaw = this._phase === 'play' && activeTether;
        if (showClaw) {
            const handW = this._grappleMuzzleNode.transform.position;
            let clawX = m.grappleX;
            let clawY = m.grappleY;
            let clawZ = m.grappleZ;
            let ringAge = this._grappleAge;
            if (!m.grappling && this._yankTetherTimer > 0) {
                const rp = Math.max(0, Math.min(1, 1 - this._yankTetherTimer / this._yankTetherDur));
                const re = rp * rp;
                clawX = this._yankEndX + (handW.x - this._yankEndX) * re;
                clawY = this._yankEndY + (handW.y - this._yankEndY) * re;
                clawZ = this._yankEndZ + (handW.z - this._yankEndZ) * re;
                ringAge = rp * this._yankTetherDur;
            }
            const camClawDist = Math.hypot(clawX - eyeX, clawY - eyeY, clawZ - eyeZ);
            this._grappleClawRoot.active = camClawDist >= 0.72;
            if (this._grappleClawRoot.active) {
                this._tmpV1.setValue(clawX, clawY, clawZ);
                this._grappleClawRoot.transform.localPosition = this._tmpV1;
                const dx = handW.x - clawX;
                const dy = handW.y - clawY;
                const dz = handW.z - clawZ;
                const horiz = Math.max(1e-4, Math.hypot(dx, dz));
                const yawDeg = (Math.atan2(dx, dz) * 180) / Math.PI;
                const pitchDeg = (-Math.atan2(dy, horiz) * 180) / Math.PI;
                this._tmpV1.setValue(pitchDeg, yawDeg, 0);
                this._grappleClawRoot.transform.localRotationEuler = this._tmpV1;
                const isGoldClaw = speed3D >= 18 || this._grappleLatchGold || (!m.grappling && this._yankTetherTimer > 0);
                if (this._grappleClawCoreMr) {
                    this._grappleClawCoreMr.sharedMaterial = isGoldClaw ? this._matGrappleClawGold : this._matGrappleClawCyan;
                }
                const ringDur = 0.28;
                if (ringAge >= 0 && ringAge < ringDur) {
                    const rt = ringAge / ringDur;
                    const re = 1 - (1 - rt) * (1 - rt);
                    const ringSc = 0.38 + re * 1.48;
                    this._grappleLatchRing.active = true;
                    this._tmpV1.setValue(ringSc, 1, ringSc);
                    this._grappleLatchRing.transform.localScale = this._tmpV1;
                    const baseLatch = isGoldClaw ? this._colLatchGold : this._colLatchCyan;
                    this._tmpColor.setValue(baseLatch.r, baseLatch.g, baseLatch.b, (1 - rt) * 0.94);
                    this._matGrappleLatchRing.albedoColor = this._tmpColor;
                } else {
                    this._grappleLatchRing.active = false;
                }
            }
        } else if (this._grappleClawRoot.active) {
            this._grappleClawRoot.active = false;
            this._grappleLatchRing.active = false;
        }

        // Scale muzzle flash to 0.55x during ADS so it never blinds the holo-optic!
        this._gunFlashRoot.active = this._muzzleTimer > 0 && this._phase !== 'title';
        if (this._gunFlashRoot.active) {
            const flashSc = 1 - ads * 0.45;
            this._tmpV1.setValue(flashSc, flashSc, flashSc);
            this._gunFlashRoot.transform.localScale = this._tmpV1;
        }
        this._gunLight.intensity = this._muzzleTimer > 0 ? 3.8 * (1 - ads * 0.35) : 0;

        // Billboard active 3D starburst flashes toward live camera (and hide if < 1.2m from eye!)
        for (let i = 0; i < MAX_IMPACT_STARS; i++) {
            const st = this._impactStars[i];
            if (!st.active) continue;
            const farEnough = Math.hypot(st.x - eyeX, st.y - eyeY, st.z - eyeZ) >= 1.2;
            st.node.active = farEnough;
            if (!farEnough) continue;
            this._tmpV1.setValue(eyeX, eyeY, eyeZ);
            st.node.transform.lookAt(this._tmpV1, this._tmpV3, false, false);
        }
    }

    private _sync3D(dt: number): void {
        const m = this._model;
        if (dt === 0) {
            this._prevPx = m.px;
            this._prevPy = m.py;
            this._prevPz = m.pz;
            this._syncCameraAndViewmodel(0, 1);
        }

        // Gentle ambient sunlit motes drift (halved in medium graphics mode)
        const lowGfx = this._settings.gfxQuality === 'medium';
        for (let i = 0; i < MAX_DUST_MOTES; i++) {
            const dm = this._dustMotes[i];
            if (lowGfx && (i & 1) === 1) {
                dm.node.active = false;
                continue;
            }
            dm.node.active = true;
            const t = this._time * dm.speed + dm.phase;
            this._tmpV1.setValue(dm.bx + Math.sin(t) * 0.5, dm.by + Math.cos(t * 0.7) * 0.4, dm.bz + Math.cos(t * 0.9) * 0.5);
            dm.node.transform.localPosition = this._tmpV1;
        }

        // Sync 3D Translucent Cyan Hologram Ghost Runner across ALL Modes (Stage 12 Social Ghost + Gauntlet!)
        const spSync = this._getSeasonState();
        const useGauntletGhost =
            this._phase === 'play' &&
            (m.mode === 'gauntlet' || m.mode === 'daily_gauntlet') &&
            this._settings.ghostEnabled &&
            Boolean(this._ghostPlayer.run);
        const useSocialGhost =
            this._phase === 'play' &&
            !useGauntletGhost &&
            m.mode !== 'range' &&
            spSync.ghostEnabled &&
            Boolean(this._socialGhostPlay.recording);

        if (useGauntletGhost) {
            const gs = this._ghostPlayer.sample(m.gauntletElapsedSec);
            const gDist = Math.hypot(gs.x - m.px, gs.y + 1.2 - (m.py + AFPS_EYE_HEIGHT), gs.z - m.pz);
            const showGhost = gs.active && gDist >= 4.5;
            this._ghostNode.active = showGhost;
            if (showGhost) {
                const hover = Math.sin(this._time * 6.5) * 0.12;
                this._tmpV1.setValue(gs.x, gs.y + hover, gs.z);
                this._ghostNode.transform.localPosition = this._tmpV1;
                this._tmpV1.setValue(0, (gs.yaw * 180) / Math.PI, 0);
                this._ghostNode.transform.localRotationEuler = this._tmpV1;
                this._ghostActivePos.active = true;
                this._ghostActivePos.x = gs.x;
                this._ghostActivePos.y = gs.y + hover + 2.35;
                this._ghostActivePos.z = gs.z;
                this._socialGhostLabel = this._ghostPlayer.run!.label;
                this._socialGhostDelta = this._ghostPlayer.computeDeltaSec(m.gauntletElapsedSec, m.pz);
                for (let gi = 0; gi < this._socialGhostTrail.length; gi++) {
                    const past = this._ghostPlayer.sample(Math.max(0, m.gauntletElapsedSec - (gi + 1) * 0.16));
                    const tr = this._socialGhostTrail[gi];
                    const tDist = Math.hypot(past.x - m.px, past.y + 1.2 - (m.py + AFPS_EYE_HEIGHT), past.z - m.pz);
                    tr.active = past.active && tDist >= 4.0;
                    if (tr.active) {
                        this._tmpV1.setValue(past.x, past.y + hover, past.z);
                        tr.transform.localPosition = this._tmpV1;
                    }
                }
            } else {
                this._ghostActivePos.active = false;
                for (let gi = 0; gi < this._socialGhostTrail.length; gi++) this._socialGhostTrail[gi].active = false;
            }
        } else if (useSocialGhost && this._socialGhostPlay.recording) {
            const rec = this._socialGhostPlay.recording;
            const loopT = this._socialGhostElapsed % Math.max(1, rec.totalSec);
            const gp = this._socialGhostPlay.sampleAt(loopT);
            const gDist = Math.hypot(gp.x - m.px, gp.y + 1.2 - (m.py + AFPS_EYE_HEIGHT), gp.z - m.pz);
            // Proximity-cull ghost within 4.5m of player camera so translucent hologram spheres NEVER clip the periphery!
            const showGhost = gp.active && gDist >= 4.5;
            this._ghostNode.active = showGhost;
            if (showGhost) {
                const hover = Math.sin(this._time * 6.5) * 0.14;
                this._tmpV1.setValue(gp.x, gp.y + hover, gp.z);
                this._ghostNode.transform.localPosition = this._tmpV1;
                this._tmpV1.setValue(0, (gp.yaw * 180) / Math.PI, 0);
                this._ghostNode.transform.localRotationEuler = this._tmpV1;
                this._ghostActivePos.active = true;
                this._ghostActivePos.x = gp.x;
                this._ghostActivePos.y = gp.y + hover + 2.38;
                this._ghostActivePos.z = gp.z;
                this._socialGhostLabel = rec.label;
                const playerProg = Math.max(0, Math.min(1, (14 - m.pz) / 33));
                this._socialGhostDelta = computeGhostSplitDelta(playerProg, loopT, rec);
                for (let gi = 0; gi < this._socialGhostTrail.length; gi++) {
                    const pastT = Math.max(0, loopT - (gi + 1) * 0.16);
                    const past = this._socialGhostPlay.sampleAt(pastT);
                    const tr = this._socialGhostTrail[gi];
                    const tDist = Math.hypot(past.x - m.px, past.y + 1.2 - (m.py + AFPS_EYE_HEIGHT), past.z - m.pz);
                    tr.active = past.active && tDist >= 4.0;
                    if (tr.active) {
                        this._tmpV1.setValue(past.x, past.y + hover, past.z);
                        tr.transform.localPosition = this._tmpV1;
                    }
                }
            } else {
                this._ghostActivePos.active = false;
                for (let gi = 0; gi < this._socialGhostTrail.length; gi++) this._socialGhostTrail[gi].active = false;
            }
        } else {
            this._ghostNode.active = false;
            this._ghostActivePos.active = false;
            this._socialGhostDelta = null;
            for (let gi = 0; gi < this._socialGhostTrail.length; gi++) this._socialGhostTrail[gi].active = false;
        }

        // Stage 13: Sync Rotating Golden 3D Collectible Intel Tape!
        const tape = m.intelTape;
        if (this._phase === 'play' && tape && !tape.collected) {
            this._intelTapeNode.active = true;
            const bob = Math.sin(this._time * 4.2) * 0.18;
            this._tmpV1.setValue(tape.x, tape.y + bob, tape.z);
            this._intelTapeNode.transform.localPosition = this._tmpV1;
            this._tmpV1.setValue(18, this._time * 130, 0);
            this._intelTapeCore.transform.localRotationEuler = this._tmpV1;
        } else {
            this._intelTapeNode.active = false;
        }

        // Sync Interactive Arena Gizmos, Rising Jump Pad Chevrons, Parry Orbs, Hover-Drone & OMEGA-09 Titan Boss!
        for (let i = 0; i < this._padChevrons.length; i++) {
            const pc = this._padChevrons[i];
            const cyc = (this._time * 0.95 + pc.phase) % 1;
            const yOff = 0.48 + cyc * 1.95;
            const sc = Math.sin(cyc * Math.PI) * 1.1;
            this._tmpV1.setValue(pc.baseX, pc.baseY + yOff, pc.baseZ);
            pc.node.transform.localPosition = this._tmpV1;
            this._tmpV1.setValue(sc, sc, sc);
            pc.node.transform.localScale = this._tmpV1;
            const faceYaw = (Math.atan2(m.px - pc.baseX, m.pz - pc.baseZ) * 180) / Math.PI;
            this._tmpV1.setValue(0, faceYaw, 0);
            pc.node.transform.localRotationEuler = this._tmpV1;
        }
        for (let i = 0; i < m.barrels.length; i++) {
            const br = m.barrels[i];
            const node = this._barrelNodes.get(br.id);
            if (node) node.active = br.alive;
        }
        for (let i = 0; i < m.parkourRings.length; i++) {
            const pr = m.parkourRings[i];
            const node = this._ringNodes.get(pr.id);
            if (node) {
                node.active = !pr.collected;
                if (!pr.collected) {
                    this._tmpV1.setValue(0, Math.sin(this._time * 1.4 + i) * 18, this._time * 75 + i * 40);
                    node.transform.localRotationEuler = this._tmpV1;
                }
            }
        }
        for (let i = 0; i < m.gatePuzzles.length; i++) {
            const gp = m.gatePuzzles[i];
            const vis = this._gateVis.get(gp.id);
            if (vis) {
                vis.switchNode.active = !gp.opened;
                vis.barrierNode.active = !gp.opened;
                vis.rewardNode.active = !gp.rewardTaken;
                if (!gp.opened) {
                    this._tmpV1.setValue(45, this._time * 110, 45);
                    vis.switchNode.transform.localRotationEuler = this._tmpV1;
                }
                if (!gp.rewardTaken) {
                    this._tmpV1.setValue(gp.rewardX, gp.rewardY + Math.sin(this._time * 3.8) * 0.22, gp.rewardZ);
                    vis.rewardNode.transform.localPosition = this._tmpV1;
                }
            }
        }
        for (let i = 0; i < m.shieldCores.length; i++) {
            const cr = m.shieldCores[i];
            if (cr.alive && !this._coreNodes.has(cr.id)) {
                this._createCoreVisual(cr.id, cr.x, cr.y, cr.z, cr.isBossCrystal);
            }
            const vis = this._coreNodes.get(cr.id);
            if (vis) {
                vis.root.active = cr.alive;
                if (cr.alive) {
                    this._tmpV1.setValue(0, this._time * 115 + i * 45, 0);
                    vis.spinner.transform.localRotationEuler = this._tmpV1;
                    this._tmpV1.setValue(0, 1.45 + Math.sin(this._time * 3.2 + i) * 0.18, 0);
                    vis.spinner.transform.localPosition = this._tmpV1;
                }
            }
        }
        if (this._hackZoneNode && m.hackZone) {
            const hz = m.hackZone;
            this._hackZoneNode.root.active = !hz.completed;
            if (hz.inside !== this._hackZoneNode.insideState) {
                this._hackZoneNode.ringMat.albedoColor = hz.inside ? this._colHackActive : this._colHackIdle;
                this._hackZoneNode.insideState = hz.inside;
            }
            const s = 1 + Math.sin(this._time * (hz.inside ? 7 : 2.5)) * 0.03;
            this._tmpV1.setValue(s, 1, s);
            this._hackZoneNode.beam.transform.localScale = this._tmpV1;
        }
        if (this._overclockNode && m.overclockTerminal) {
            const ot = m.overclockTerminal;
            this._overclockNode.root.active = !ot.activated;
            if (!ot.activated) {
                this._tmpV1.setValue(25, this._time * 135, 25);
                this._overclockNode.crystal.transform.localRotationEuler = this._tmpV1;
                this._tmpV1.setValue(0, 1.48 + Math.sin(this._time * 4.2) * 0.16, 0);
                this._overclockNode.crystal.transform.localPosition = this._tmpV1;
            }
        }
        if (this._forgeNode && m.forgeStation) {
            const fs = m.forgeStation;
            this._forgeNode.root.active = !fs.used;
            if (!fs.used) {
                this._tmpV1.setValue(0, this._time * 110, 0);
                this._forgeNode.anvil.transform.localRotationEuler = this._tmpV1;
                this._tmpV1.setValue(0, 1.42 + Math.sin(this._time * 3.8) * 0.14, 0);
                this._forgeNode.anvil.transform.localPosition = this._tmpV1;
            }
        }
        // Tactical Stasis Hover-Drone [Q]
        this._droneNode.active = m.hoverDrone.active;
        if (m.hoverDrone.active) {
            const bob = Math.sin(this._time * 5.2) * 0.18;
            this._tmpV1.setValue(m.hoverDrone.x, m.hoverDrone.y + bob, m.hoverDrone.z);
            this._droneNode.transform.localPosition = this._tmpV1;
            this._tmpV1.setValue(0, this._time * 190, 0);
            this._droneNode.transform.localRotationEuler = this._tmpV1;
        }
        // Parryable Energy Orbs (High-Contrast Crimson-Magenta + Dark Core + Velocity Streak -> Parried Gold!)
        for (let i = 0; i < this._orbNodes.length; i++) {
            const slot = this._orbNodes[i];
            if (i < m.energyOrbs.length) {
                const orb = m.energyOrbs[i];
                slot.root.active = true;
                this._tmpV1.setValue(orb.x, orb.y, orb.z);
                slot.root.transform.localPosition = this._tmpV1;
                const horizV = Math.hypot(orb.vx, orb.vz);
                const yawDeg = (Math.atan2(orb.vx, orb.vz) * 180) / Math.PI;
                const pitchDeg = (-Math.atan2(orb.vy, Math.max(0.01, horizV)) * 180) / Math.PI;
                this._tmpV1.setValue(pitchDeg, yawDeg, 0);
                slot.root.transform.localRotationEuler = this._tmpV1;
                slot.outerMr.sharedMaterial = orb.parried ? this._matOrbParry : this._matOrbEnemy;
                slot.innerMr.sharedMaterial = orb.parried ? this._matOrbParryCore : this._matOrbEnemyCore;
                slot.streakMr.sharedMaterial = orb.parried ? this._matOrbParryStreak : this._matOrbEnemyStreak;
                const sc = orb.parried ? 1.32 : 1.0 + Math.sin(this._time * 16 + orb.id) * 0.14;
                this._tmpV1.setValue(sc, sc, sc);
                slot.root.transform.localScale = this._tmpV1;
            } else {
                slot.root.active = false;
            }
        }
        // OMEGA-09 TITAN MECH Boss Rig!
        if (this._bossVis && m.boss) {
            const b = m.boss;
            this._bossVis.root.active = b.alive;
            if (b.alive) {
                const bossHitstopJitter = m.hitstopTimer > 0 && b.flashTimer > 0;
                const bjx = bossHitstopJitter ? (Math.random() - 0.5) * 0.14 : 0;
                const bjz = bossHitstopJitter ? (Math.random() - 0.5) * 0.14 : 0;
                this._tmpV1.setValue(b.x + bjx, b.y, b.z + bjz);
                this._bossVis.root.transform.localPosition = this._tmpV1;
                this._tmpV1.setValue(0, (b.yaw * 180) / Math.PI, 0);
                this._bossVis.root.transform.localRotationEuler = this._tmpV1;
                const sway = b.staggerTimer > 0 ? 18 : Math.sin(this._time * 2.4) * 3.5;
                this._tmpV1.setValue(b.staggerTimer > 0 ? 20 : 0, 0, sway);
                this._bossVis.torso.transform.localRotationEuler = this._tmpV1;
                if (this._bossVis.glb) {
                    const hoverY = b.variant === 'valkyrie' ? Math.sin(this._time * 3.8) * 0.22 : Math.abs(Math.sin(this._time * 2.8)) * 0.08;
                    this._tmpV1.setValue(0, hoverY, 0);
                    this._bossVis.glbHolder.transform.localPosition = this._tmpV1;
                    this._tmpV1.setValue(b.staggerTimer > 0 ? 14 : 0, 0, sway * 0.7);
                    this._bossVis.glbHolder.transform.localRotationEuler = this._tmpV1;
                    const nextFlash: 0 | 1 | 2 = b.flashTimer > 0.03 ? 1 : b.staggerTimer > 0 ? 2 : 0;
                    if (nextFlash !== this._bossVis.flashState) {
                        const mat = nextFlash === 1 ? this._matFlashWhite : nextFlash === 2 ? this._matFlashGold : null;
                        Scene3DHelper.setGlbFilteredMat(this._bossVis.glb, mat, ArenaFpsGameEntry._isBossArmorNode);
                        this._bossVis.flashState = nextFlash;
                    }
                }
                const mirageWindow = b.variant === 'mirage' && m.mirageCounterWindow > 0;
                const bossVuln = b.staggerTimer > 0 || mirageWindow;
                const coreSc = bossVuln
                    ? 1.24 + Math.sin(this._time * 22) * 0.22
                    : 1 + Math.sin(this._time * (b.phase === 2 ? 12 : 6)) * 0.14;
                this._tmpV1.setValue(coreSc, coreSc, coreSc);
                this._bossVis.coreNode.transform.localScale = this._tmpV1;
                // Keep glowing weakpoint core halo visible directly on glbHolder whenever !b.shielded; pulse brighter during stagger or Mirage counter-window!
                this._bossVis.coreHalo.active = !b.shielded;
                if (!b.shielded) {
                    const haloSc = bossVuln
                        ? 1.28 + Math.sin(this._time * 22) * 0.24
                        : 1.0 + Math.sin(this._time * (b.phase === 2 ? 11 : 6)) * 0.14;
                    this._tmpV1.setValue(haloSc, haloSc, haloSc);
                    this._bossVis.coreHalo.transform.localScale = this._tmpV1;
                    const haloAlpha = Math.max(
                        0.45,
                        Math.min(1, bossVuln ? 0.94 + Math.sin(this._time * 26) * 0.06 : 0.68 + Math.sin(this._time * 8) * 0.14)
                    );
                    if (bossVuln !== this._bossVis.lastBossVuln) {
                        this._matBossCore.albedoColor = bossVuln ? this._colBossVulnCore : this._bossVis.coreColor;
                        this._bossVis.lastBossVuln = bossVuln;
                    }
                    const haloBase = bossVuln ? this._colBossVulnHalo : this._bossVis.coreColor;
                    this._bossVis.haloColorTmp.setValue(haloBase.r, haloBase.g, haloBase.b, haloAlpha);
                    this._matBossCoreHalo.albedoColor = this._bossVis.haloColorTmp;
                }
                const bossCamDist = Math.hypot(b.x - m.px, b.y + 2.2 - (m.py + AFPS_EYE_HEIGHT), b.z - m.pz);
                this._bossVis.shieldDome.active = b.shielded && bossCamDist >= 5.2;
                this._bossVis.slamRing.active = b.slamTelegraph > 0;
                if (b.slamTelegraph > 0) {
                    const groundY = m.getSurfaceHeightAt(b.x, b.z);
                    const teleMax = Math.max(0.1, b.slamTelegraphMax ?? (b.variant === 'inferno' ? 0.85 : 1.05));
                    const slamDiam = (b.slamRange ?? (b.variant === 'inferno' ? 9.6 : 7.8)) * 2;
                    const p = Math.max(0, Math.min(1, 1 - b.slamTelegraph / teleMax));
                    const rs = slamDiam * (0.25 + p * 0.75);
                    this._tmpV1.setValue(0, groundY + 0.08 - b.y, 0);
                    this._bossVis.slamRing.transform.localPosition = this._tmpV1;
                    this._tmpV1.setValue(rs, 1, rs);
                    this._bossVis.slamRing.transform.localScale = this._tmpV1;
                }
                const armorKey = (b.flashTimer > 0.03 ? 2 : b.staggerTimer > 0 ? 1 : 0) * 4 + b.phase;
                if (armorKey !== this._bossVis.armorColorKey) {
                    this._bossVis.armorMat.albedoColor =
                        b.flashTimer > 0.03
                            ? this._colWhite
                            : b.staggerTimer > 0
                              ? this._colStaggerAmber
                              : b.phase === 2
                                ? this._bossVis.armorP2Color
                                : this._bossVis.armorP1Color;
                    this._bossVis.armorColorKey = armorKey;
                }
            }
        }

        // Grenade 3D meshes
        for (let i = 0; i < MAX_GRENADE_NODES; i++) {
            const node = this._grenadeNodes[i];
            if (i < m.grenades.length && m.grenades[i].active) {
                const gr = m.grenades[i];
                node.active = true;
                this._tmpV1.setValue(gr.x, gr.y, gr.z);
                node.transform.localPosition = this._tmpV1;
                this._tmpV1.setValue(this._time * 360, this._time * 240, 0);
                node.transform.localRotationEuler = this._tmpV1;
            } else if (node.active) {
                node.active = false;
            }
        }
        // Physical 3D Plasma Rocket meshes (Rotary Launcher [5])
        for (let i = 0; i < MAX_ROCKET_NODES; i++) {
            const node = this._rocketNodes[i];
            if (i < m.rockets.length && m.rockets[i].active) {
                const rk = m.rockets[i];
                node.active = true;
                this._tmpV1.setValue(rk.x, rk.y, rk.z);
                node.transform.localPosition = this._tmpV1;
                const yawDeg = (Math.atan2(rk.vx, rk.vz) * 180) / Math.PI;
                this._tmpV1.setValue(0, yawDeg, this._time * 540);
                node.transform.localRotationEuler = this._tmpV1;
            } else if (node.active) {
                node.active = false;
            }
        }
        // 3D Gravity Vortex Singularities (Sniper Branch B!)
        for (let i = 0; i < this._vortexNodes.length; i++) {
            const vn = this._vortexNodes[i];
            if (i < m.vortexes.length) {
                const vx = m.vortexes[i];
                const vDist = Math.hypot(vx.x - m.px, vx.y - (m.py + AFPS_EYE_HEIGHT), vx.z - m.pz);
                vn.root.active = vDist >= 2.2;
                if (!vn.root.active) continue;
                this._tmpV1.setValue(vx.x, vx.y, vx.z);
                vn.root.transform.localPosition = this._tmpV1;
                const pulse = 0.88 + Math.sin(this._time * 9 + i) * 0.14;
                this._tmpV1.setValue(pulse, pulse, pulse);
                vn.root.transform.localScale = this._tmpV1;
                this._tmpV1.setValue(24, this._time * 240, 12);
                vn.ringA.transform.localRotationEuler = this._tmpV1;
                this._tmpV1.setValue(this._time * 180, -this._time * 160, 45);
                vn.ringB.transform.localRotationEuler = this._tmpV1;
            } else if (vn.root.active) {
                vn.root.active = false;
            }
        }

        // Sync Rebuilt Rigged Fighters (4-clip state machine + squash/stretch + knockback death ragdoll!)
        for (let i = 0; i < m.bots.length; i++) {
            const bot = m.bots[i];
            let rig = this._botVis.get(bot.id);
            if (!rig) {
                rig = this._createBotVisual(bot);
                this._botVis.set(bot.id, rig);
            }

            if (!bot.alive) {
                if (rig.dyingTimer > 0) {
                    rig.root.active = true;
                    rig.dyingTimer = Math.max(0, rig.dyingTimer - dt);
                    const t = 1 - rig.dyingTimer / rig.dyingMax;
                    rig.dyingX += rig.dyingDirX * dt * 4.5 * (1 - t);
                    rig.dyingZ += rig.dyingDirZ * dt * 4.5 * (1 - t);
                    rig.dyingVy -= 18 * dt;
                    // Platform-aware floor clamp so enemies killed on high decks NEVER clip through floors!
                    const floorY = this._model.getSurfaceHeightAt(rig.dyingX, rig.dyingZ, rig.dyingY + 0.6);
                    rig.dyingY = Math.max(floorY, rig.dyingY + rig.dyingVy * dt);
                    if (rig.dyingY <= floorY + 0.01 && rig.dyingVy < 0) rig.dyingVy = 0;
                    this._tmpV1.setValue(rig.dyingX, rig.dyingY, rig.dyingZ);
                    rig.root.transform.localPosition = this._tmpV1;
                    this._tmpV1.setValue(0, (rig.dyingYaw * 180) / Math.PI, 0);
                    rig.root.transform.localRotationEuler = this._tmpV1;

                    // Directional shot-impact fall pitch/roll + dissolve scale-down in final 35% of collapse!
                    const fallFrac = Math.min(1, t * 1.72);
                    const sc = t > 0.65 ? Math.max(0.02, 1 - (t - 0.65) / 0.35) : 1.0;
                    this._tmpV1.setValue(0, 0, 0);
                    rig.animRoot.transform.localPosition = this._tmpV1;
                    this._tmpV1.setValue(rig.dyingFallPitch * fallFrac, 0, rig.dyingFallRoll * fallFrac);
                    rig.animRoot.transform.localRotationEuler = this._tmpV1;
                    this._tmpV1.setValue(sc, sc, sc);
                    rig.animRoot.transform.localScale = this._tmpV1;
                    rig.shadowNode.active = sc > 0.25;
                    if (rig.shieldNode) rig.shieldNode.active = false;
                    if (rig.haloNode) rig.haloNode.active = false;
                    if (rig.bladeL) rig.bladeL.active = false;
                    if (rig.bladeR) rig.bladeR.active = false;
                    if (rig.visorPip) rig.visorPip.active = false;
                    if (rig.flashState !== 2) {
                        if (rig.glb) {
                            Scene3DHelper.setGlbFilteredMat(rig.glb, this._matFlashGold, ArenaFpsGameEntry._isArmorNode);
                        } else if (rig.fallbackRenderers.length > 0) {
                            for (let ri = 0; ri < rig.fallbackRenderers.length; ri++) {
                                rig.fallbackRenderers[ri].sharedMaterial = this._matFlashGold;
                            }
                        }
                        rig.flashState = 2;
                    }
                    if (rig.dyingTimer <= 0) {
                        rig.root.active = false;
                    }
                } else {
                    rig.root.active = false;
                }
                continue;
            }

            // Alive bot — reset death transform cleanly on respawn!
            rig.dyingTimer = 0;
            rig.root.active = true;
            this._tmpV1.setValue(bot.x, bot.y, bot.z);
            rig.root.transform.localPosition = this._tmpV1;
            this._tmpV1.setValue(0, (bot.yaw * 180) / Math.PI, 0);
            rig.root.transform.localRotationEuler = this._tmpV1;

            // Grounded shadow fades subtly when bot jumps
            rig.shadowNode.active = bot.grounded || bot.y < 1.8;
            const shScale = Math.max(0.55, 1.55 - Math.max(0, bot.vy * 0.04));
            this._tmpV1.setValue(shScale, 1, shScale);
            rig.shadowNode.transform.localScale = this._tmpV1;

            // Snappy impact squash/stretch pop + punchy 2-frame freeze-jitter on struck enemies during hitstop!
            if (bot.flashTimer > 0.04 && rig.hitSquash < 0.5) {
                rig.hitSquash = 1.0;
            }
            const inHitstopFreeze = m.hitstopTimer > 0 && bot.flashTimer > 0;
            if (!inHitstopFreeze && rig.hitSquash > 0.01) {
                rig.hitSquash = Math.max(0, rig.hitSquash - dt * 7.5);
            }
            const sq = rig.hitSquash;
            if (inHitstopFreeze) {
                const jx = (Math.random() - 0.5) * 0.11;
                const jz = (Math.random() - 0.5) * 0.11;
                this._tmpV1.setValue(jx, 0, jz);
                rig.animRoot.transform.localPosition = this._tmpV1;
            } else {
                this._tmpV1.setValue(0, 0, 0);
                rig.animRoot.transform.localPosition = this._tmpV1;
            }
            const staggerTilt = bot.staggerTimer > 0 ? -16 * Math.min(1, bot.staggerTimer / 0.25) : 0;
            const staggerRoll = bot.staggerTimer > 0 ? Math.sin(this._time * 32) * 8 : 0;
            this._tmpV1.setValue(staggerTilt, 0, staggerRoll);
            rig.animRoot.transform.localRotationEuler = this._tmpV1;
            this._tmpV1.setValue(1 + sq * 0.13, 1 - sq * 0.12, 1 + sq * 0.13);
            rig.animRoot.transform.localScale = this._tmpV1;

            if (rig.shieldNode) {
                const shDist = Math.hypot(bot.x - m.px, bot.y + 1.1 - (m.py + AFPS_EYE_HEIGHT), bot.z - m.pz);
                rig.shieldNode.active = !bot.shieldBroken && shDist >= 1.2;
            }
            if (rig.bladeL) rig.bladeL.active = true;
            if (rig.bladeR) rig.bladeR.active = true;
            if (rig.visorPip) rig.visorPip.active = true;
            if (rig.haloNode) {
                rig.haloNode.active = true;
                if (bot.role === 'target') {
                    this._tmpV1.setValue(0, this._time * 95 + bot.id * 40, 0);
                    rig.haloNode.transform.localRotationEuler = this._tmpV1;
                }
            }

            // Pure-white -> warm-gold two-stage hit flash on FighterArmor ONLY (visor & gun stay crisp!)
            const nextFlash: 0 | 1 | 2 = bot.flashTimer > 0.036 ? 1 : bot.flashTimer > 0 ? 2 : 0;
            if (rig.glb) {
                const moveSpd = Math.hypot(bot.vx, bot.vz);
                let clip = 'idle';
                let spd = 1.0;
                if (bot.role === 'target') {
                    clip = 'idle';
                    spd = 0.85;
                } else if (!bot.grounded) {
                    clip = 'jump';
                    spd = 1.1;
                } else if (bot.shootAnimTimer > 0) {
                    clip = 'shoot';
                    spd = 1.35;
                } else if (moveSpd > 0.9) {
                    clip = 'run';
                    spd = Math.max(0.85, Math.min(1.5, moveSpd * 0.22));
                } else {
                    clip = 'idle';
                    spd = 1.0;
                }
                if (m.airSlowActive) spd *= 0.38;
                if (inHitstopFreeze) spd = 0;
                Scene3DHelper.playGlbAnim(rig.glb, clip, spd, false, 0.14);

                if (nextFlash !== rig.flashState) {
                    const mat =
                        nextFlash === 1
                            ? this._matFlashWhite
                            : nextFlash === 2
                              ? this._matFlashGold
                              : this._getBotArmorMat(rig.team, rig.role);
                    Scene3DHelper.setGlbFilteredMat(rig.glb, mat, ArenaFpsGameEntry._isArmorNode);
                    rig.flashState = nextFlash;
                }
            } else {
                const sw = bot.role === 'target' ? 0 : Math.sin(this._time * 11 + bot.id) * 28;
                this._tmpV1.setValue(sw, 0, 0);
                rig.legL.transform.localRotationEuler = this._tmpV1;
                this._tmpV1.setValue(-sw, 0, 0);
                rig.legR.transform.localRotationEuler = this._tmpV1;
                if (bot.role !== 'drone' && nextFlash !== rig.flashState) {
                    const mat =
                        nextFlash === 1
                            ? this._matFlashWhite
                            : nextFlash === 2
                              ? this._matFlashGold
                              : this._getBotArmorMat(rig.team, rig.role);
                    for (let ri = 0; ri < rig.fallbackRenderers.length; ri++) {
                        rig.fallbackRenderers[ri].sharedMaterial = mat;
                    }
                    rig.flashState = nextFlash;
                }
            }
        }
    }

    // ==================== Mirror's Edge Catalyst × Titanfall 2 Minimalist Visor Primitives ====================

    private _drawVisorPanel(
        g: Laya.Graphics,
        x: number,
        y: number,
        w: number,
        h: number,
        opts: {
            fill?: string;
            fillAlpha?: number;
            border?: string;
            borderAlpha?: number;
            accentCol?: string;
            accentEdge?: 'left' | 'top' | 'bottom' | 'none';
            r?: number;
        } = {}
    ): void {
        const fill = opts.fill ?? VISOR_SMOKE;
        const fillAlpha = opts.fillAlpha ?? 0.42;
        const border = opts.border ?? VISOR_WHITE;
        const borderAlpha = opts.borderAlpha ?? 0.24;
        const r = opts.r ?? 2;
        const useChamfer = w >= 28 && h >= 22;
        const cut = useChamfer ? Math.min(8, Math.floor(Math.min(w, h) * 0.28)) : 0;
        const path = useChamfer ? chamferPath(w, h, cut, 2, cut, 2) : r > 0 ? roundRectPath(w, h, r) : null;

        if (fillAlpha > 0) {
            VfxDraw.withAlpha(g, fillAlpha, () => {
                if (path) g.drawPath(x, y, path, { fillStyle: fill });
                else g.drawRect(x, y, w, h, fill);
            });
            // Subtle 1px top specular sheen for tactical metallic visor depth
            if (useChamfer) {
                VfxDraw.withAlpha(g, Math.min(0.22, fillAlpha * 0.32), () => {
                    g.drawLine(x + cut + 1, y + 1, x + w - 3, y + 1, '#FFFFFF', 1);
                });
            }
        }
        if (borderAlpha > 0) {
            VfxDraw.withAlpha(g, borderAlpha, () => {
                if (path) g.drawPath(x, y, path, undefined, { strokeStyle: border, lineWidth: 1 });
                else g.drawRect(x, y, w, h, undefined, border, 1);
            });
            if (w >= 72 && h >= 32) {
                VfxDraw.withAlpha(g, Math.min(0.75, borderAlpha + 0.16), () => {
                    UiKit.drawCornerBrackets(g, x, y, w, h, Math.min(8, Math.floor(h * 0.22)), border, 1.2);
                });
            }
        }
        if (opts.accentCol && opts.accentEdge && opts.accentEdge !== 'none') {
            if (opts.accentEdge === 'left') {
                g.drawRect(x, y + (useChamfer ? cut : 0), 3, Math.max(4, h - (useChamfer ? cut : 0)), opts.accentCol);
            } else if (opts.accentEdge === 'top') {
                g.drawRect(x + (useChamfer ? cut : 0), y, Math.max(4, w - (useChamfer ? cut + 2 : 0)), 3, opts.accentCol);
            } else if (opts.accentEdge === 'bottom') {
                g.drawRect(x + 2, y + h - 3, Math.max(4, w - (useChamfer ? cut + 2 : 0)), 3, opts.accentCol);
            }
        }
    }

    private _drawVisorButton(
        g: Laya.Graphics,
        o: {
            x: number;
            y: number;
            w: number;
            h: number;
            fill?: string;
            fillAlpha?: number;
            border?: string;
            borderAlpha?: number;
            accentCol?: string;
            accentEdge?: 'left' | 'top' | 'bottom' | 'none';
            active?: boolean;
            solid?: boolean;
            spring?: UiButtonSpring;
        }
    ): { cx: number; cy: number; scale: number; x: number; y: number; w: number; h: number } {
        const sp = o.spring ?? { hoverT: 0, pressT: 0, popT: 0, shakeT: 0 };
        const scale = 1 + sp.hoverT * 0.02 - sp.pressT * 0.03 + Math.sin(sp.popT * Math.PI) * 0.045;
        const shiftX = Math.sin(sp.shakeT * 36) * 4 * sp.shakeT + sp.hoverT * 1.5;
        const shiftY = sp.pressT * 1.5;
        const sw = o.w * scale;
        const sh = o.h * scale;
        const bx = o.x + (o.w - sw) * 0.5 + shiftX;
        const by = o.y + (o.h - sh) * 0.5 + shiftY;
        const accent = o.accentCol ?? VISOR_ORANGE;
        const fillAlpha = o.solid ? 0.96 : (o.fillAlpha ?? (o.active ? 0.62 : 0.44)) + sp.hoverT * 0.14;
        const fill = o.fill ?? (o.solid ? VISOR_ORANGE : VISOR_SMOKE);
        const border = o.solid ? VISOR_WHITE : o.active || sp.hoverT > 0.2 ? accent : (o.border ?? VISOR_WHITE);
        const borderAlpha = o.solid ? 0.24 + sp.hoverT * 0.42 : o.active ? 0.85 : (o.borderAlpha ?? 0.24) + sp.hoverT * 0.32;

        this._drawVisorPanel(g, bx, by, sw, sh, {
            fill,
            fillAlpha: Math.min(1, fillAlpha),
            border,
            borderAlpha: Math.min(1, borderAlpha),
            accentCol: o.solid ? undefined : o.active || o.accentEdge ? accent : undefined,
            accentEdge: o.accentEdge ?? (o.active ? 'left' : 'none'),
            r: 2,
        });
        if (o.solid && sp.hoverT > 0.05) {
            const c = Math.min(8, Math.floor(Math.min(sw, sh) * 0.28));
            VfxDraw.withAlpha(g, sp.hoverT * 0.16, () => g.drawPath(bx, by, chamferPath(sw, sh, c, 2, c, 2), { fillStyle: '#FFFFFF' }));
        }
        return { cx: bx + sw * 0.5, cy: by + sh * 0.5, scale, x: bx, y: by, w: sw, h: sh };
    }

    private _drawVisorBar(
        g: Laya.Graphics,
        x: number,
        y: number,
        w: number,
        h: number,
        ratio: number,
        trailRatio: number,
        segments: number,
        fillCol: string,
        bgAlpha = 0.36
    ): void {
        const clamped = Math.max(0, Math.min(1, ratio));
        const trail = Math.max(clamped, Math.min(1, trailRatio));
        const gap = segments > 1 ? 3 : 0;
        const cellW = (w - gap * (segments - 1)) / Math.max(1, segments);
        for (let i = 0; i < segments; i++) {
            const cx = x + i * (cellW + gap);
            const segStart = i / segments;
            const segEnd = (i + 1) / segments;
            VfxDraw.withAlpha(g, bgAlpha, () => g.drawRect(cx, y, cellW, h, VISOR_SMOKE));
            VfxDraw.withAlpha(g, 0.22, () => g.drawRect(cx, y, cellW, h, undefined, VISOR_WHITE, 1));
            if (trail > segStart) {
                const tFrac = Math.min(1, (trail - segStart) / (segEnd - segStart));
                VfxDraw.withAlpha(g, 0.72, () => g.drawRect(cx, y, Math.max(1, cellW * tFrac), h, '#FFFFFF'));
            }
            if (clamped > segStart) {
                const fFrac = Math.min(1, (clamped - segStart) / (segEnd - segStart));
                g.drawRect(cx, y, Math.max(1, cellW * fFrac), h, fillCol);
            }
        }
    }

    private _drawVisorKeycap(g: Laya.Graphics, cx: number, cy: number, keyLabel: string, active = true): void {
        const kw = Math.max(18, keyLabel.length * 6.5 + 8);
        const kh = 15;
        VfxDraw.withAlpha(g, active ? 0.72 : 0.42, () => g.drawRect(cx - kw * 0.5, cy - kh * 0.5, kw, kh, VISOR_SMOKE));
        VfxDraw.withAlpha(g, active ? 0.52 : 0.22, () => g.drawRect(cx - kw * 0.5, cy - kh * 0.5, kw, kh, undefined, VISOR_WHITE, 1));
        VfxDraw.drawText(g, keyLabel, cx, cy - 5, 'bold 9.5px PingFang SC', active ? VISOR_WHITE : '#94A3B8', 'transparent', 0);
    }

    private _drawVisorAbilityTile(
        g: Laya.Graphics,
        x: number,
        y: number,
        size: number,
        opts: {
            ready: boolean;
            chargeRatio: number;
            keyLabel: string;
            accentCol: string;
            active?: boolean;
            hover?: boolean;
            drawIcon?: () => void;
        }
    ): void {
        const borderCol = opts.active ? VISOR_ORANGE : opts.hover ? VISOR_WHITE : opts.ready ? VISOR_WHITE : '#64748B';
        this._drawVisorPanel(g, x, y, size, size, {
            fill: VISOR_SMOKE,
            fillAlpha: opts.active ? 0.62 : opts.ready ? 0.42 : 0.28,
            border: borderCol,
            borderAlpha: opts.active ? 0.92 : opts.hover ? 0.82 : opts.ready ? 0.30 : 0.16,
            r: 2,
        });
        const cr = Math.max(0, Math.min(1, opts.chargeRatio));
        VfxDraw.withAlpha(g, 0.24, () => g.drawRect(x + 1, y + size - 3.5, size - 2, 2.5, VISOR_SMOKE));
        if (cr > 0.02) {
            g.drawRect(x + 1, y + size - 3.5, (size - 2) * cr, 2.5, opts.active ? VISOR_ORANGE : opts.ready ? opts.accentCol : '#64748B');
        }
        if (opts.drawIcon) opts.drawIcon();
        // Clean visor keycap pill docked directly above the tile (zero overlap with tile icon or charge count!)
        const capW = Math.max(18, Math.min(size, opts.keyLabel.length * 6 + 6));
        const capX = x + (size - capW) * 0.5;
        const capY = y - 14;
        VfxDraw.withAlpha(g, opts.active ? 0.88 : opts.ready ? 0.64 : 0.36, () => {
            g.drawRect(capX, capY, capW, 12, VISOR_SMOKE, opts.active ? VISOR_ORANGE : opts.ready ? opts.accentCol : '#64748B', 1);
        });
        VfxDraw.drawText(
            g,
            opts.keyLabel,
            x + size * 0.5,
            capY + 1.5,
            'bold 8.5px PingFang SC',
            opts.ready ? VISOR_WHITE : '#94A3B8',
            'transparent',
            0
        );
    }

    /** Crisp off-screen directional edge chevron along viewport perimeter for close incoming orbs & flanking rushers. */
    private _drawEdgeChevron(
        g: Laya.Graphics,
        screenAng: number,
        fillCol: string,
        strokeCol: string,
        alpha: number,
        size = 11
    ): void {
        const dx = Math.cos(screenAng);
        const dy = Math.sin(screenAng);
        const tx = Math.abs(dx) > 1e-4 ? (W * 0.5 - 42) / Math.abs(dx) : 1e6;
        const ty = Math.abs(dy) > 1e-4 ? (H * 0.5 - 42) / Math.abs(dy) : 1e6;
        const t = Math.min(tx, ty);
        const ex = W * 0.5 + dx * t;
        const ey = H * 0.5 + dy * t;
        const px = -dy;
        const py = dx;
        const tipX = ex + dx * (size * 0.68);
        const tipY = ey + dy * (size * 0.68);
        const b1X = ex - dx * (size * 0.52) + px * (size * 0.72);
        const b1Y = ey - dy * (size * 0.52) + py * (size * 0.72);
        const notchX = ex - dx * (size * 0.16);
        const notchY = ey - dy * (size * 0.16);
        const b2X = ex - dx * (size * 0.52) - px * (size * 0.72);
        const b2Y = ey - dy * (size * 0.52) - py * (size * 0.72);
        VfxDraw.withAlpha(g, alpha, () => {
            g.drawPoly(0, 0, [tipX, tipY, b1X, b1Y, notchX, notchY, b2X, b2Y], fillCol, strokeCol, 1.5);
        });
    }

    private _drawVisorBossBar(
        g: Laya.Graphics,
        cx: number,
        y: number,
        w: number,
        title: string,
        hpRatio: number,
        phaseNotch: number,
        shielded: boolean,
        stunned: boolean,
        accentCol: string,
        subBar?: { ratio: number; color: string; label: string } | null
    ): number {
        const bx = cx - w * 0.5;
        const barY = y + 16;
        const bh = 12;
        const col = shielded ? VISOR_CYAN : stunned ? '#FACC15' : accentCol;
        const ratio = Math.max(0, Math.min(1, hpRatio));
        VfxDraw.drawCrispText(g, title, cx, y, 'bold 12px PingFang SC', stunned ? '#FEF08A' : VISOR_WHITE, 'center', 0.85);
        UiKit.drawMetallicBar(g, bx, barY, w, bh, ratio, this._bossHpTrail, {
            fillCol: col,
            trailCol: '#FEF08A',
            bgCol: '#090F1E',
            borderCol: col,
            phaseNotches: phaseNotch > 0.05 && phaseNotch < 0.95 ? [phaseNotch] : undefined,
            cut: 4,
        });
        // Flanking visor end-brackets
        g.drawRect(bx - 6, barY - 1, 2.5, bh + 2, col);
        g.drawRect(bx + w + 3.5, barY - 1, 2.5, bh + 2, col);
        // 55% Gold diamond phase notch (◆)
        if (phaseNotch > 0.05 && phaseNotch < 0.95) {
            const nx = bx + w * phaseNotch;
            const ny = barY + bh * 0.5;
            const dr = 5.5;
            g.drawPoly(nx, ny, [0, -dr, dr, 0, 0, dr, -dr, 0], '#FACC15', '#0B1120', 1.4);
            g.drawPoly(nx, ny, [0, -2.2, 2.2, 0, 0, 2.2, -2.2, 0], '#FFFFFF');
        }
        let bottomY = barY + bh;
        // Docked 6px Slam-Telegraph / Stagger x1.45 / Mirage x1.25 countdown sub-bar!
        if (subBar && subBar.ratio > 0.01) {
            const subY = barY + bh + 4;
            const subH = 6;
            const subW = w * 0.72;
            const subX = cx - subW * 0.5;
            const sr = Math.max(0, Math.min(1, subBar.ratio));
            VfxDraw.withAlpha(g, 0.72, () => g.drawRect(subX, subY, subW, subH, '#090F1E', subBar.color, 1));
            g.drawRect(subX + 1, subY + 1, Math.max(2, (subW - 2) * sr), subH - 2, subBar.color);
            VfxDraw.drawCrispText(g, subBar.label, subX + subW + 8, subY - 3, 'bold 9.5px PingFang SC', subBar.color, 'left', 0.85);
            bottomY = subY + subH;
        }
        return bottomY;
    }

    private _drawArchetypeIcon(g: Laya.Graphics, cx: number, cy: number, arch: AfpsModArchetype, col: string, r = 16): void {
        if (arch === 'mobility') {
            UiIcons.drawGrappleHook(g, cx, cy, r, col);
        } else if (arch === 'weapon') {
            UiIcons.drawCrosshair(g, cx, cy, r, col);
        } else {
            UiIcons.drawBolt(g, cx, cy, r, col);
        }
    }

    private _drawUpgradeIcon(g: Laya.Graphics, cx: number, cy: number, id: AfpsUpgradeId, col: string, r = 18): void {
        if (id === 'maxHp') UiIcons.drawShield(g, cx, cy, r, col, '#050712');
        else if (id === 'grappleCd') UiIcons.drawGrappleHook(g, cx, cy, r, col);
        else if (id === 'airSlowMax') UiIcons.drawHourglass(g, cx, cy, r, col);
        else UiIcons.drawCrosshair(g, cx, cy, r, col);
    }

    private _drawWeaponSlotIcon(g: Laya.Graphics, cx: number, cy: number, wid: FpsWeaponId, r: number, alpha = 1): void {
        if (wid === 'rifle') UiIcons.drawDualGuns(g, cx, cy, r, alpha);
        else if (wid === 'smg') UiIcons.drawIcon(g, 'bolt', cx, cy, r * 2.1, alpha) || UiIcons.drawBolt(g, cx, cy, r, '#C084FC');
        else if (wid === 'shotgun') UiIcons.drawIcon(g, 'flame', cx, cy, r * 2.1, alpha) || UiIcons.drawFlame(g, cx, cy, r, '#FB923C');
        else if (wid === 'sniper') UiIcons.drawIcon(g, 'crosshair', cx, cy, r * 2.1, alpha) || UiIcons.drawCrosshair(g, cx, cy, r, VISOR_CYAN);
        else if (wid === 'launcher') UiIcons.drawGrenade(g, cx, cy, r, alpha);
        else UiIcons.drawCryo(g, cx, cy, r, alpha);
    }

    // ==================== Minimalist Visor FPS HUD, Reticle & Modals ====================

    private _renderHud(): void {
        const g = this._hud.graphics;
        g.clear();
        const m = this._model;

        // Clean modal isolation: hide ALL combat HUD elements behind Title / Mod Draft / Pause / Result
        if (this._phase === 'title') {
            this._drawTitleModal(g);
            this._ui.drawRipples(g);
            return;
        }
        if (this._phase !== 'play') {
            if (this._phase === 'mod_draft') this._drawModDraftModal(g);
            else if (this._phase === 'event') this._drawEncounterModal(g);
            else if (this._phase === 'pause') this._drawPauseModal(g);
            else if (this._phase === 'result') this._drawResultModal(g);
            this._ui.drawRipples(g);
            return;
        }

        // 0. Subtle Air Bullet-Time Edge Tint + High-Speed Wind Streaks + Hurt Vignette
        if (m.airSlowActive) {
            for (let k = 0; k < 3; k++) {
                const t = 14 + k * 20;
                VfxDraw.withAlpha(g, (3 - k) * 0.04, () => {
                    g.drawRect(0, 0, W, t, VISOR_CYAN);
                    g.drawRect(0, H - t, W, t, VISOR_CYAN);
                    g.drawRect(0, 0, t, H, VISOR_CYAN);
                    g.drawRect(W - t, 0, t, H, VISOR_CYAN);
                });
            }
        }

        const spd = Math.hypot(m.vx, m.vy, m.vz);
        const horizSpd = Math.hypot(m.vx, m.vz);
        if (this._speedLineAlpha > 0.008) {
            const lineCol = m.overclockTimer > 0 ? VISOR_ORANGE_HI : '#E0F2FE';
            VfxDraw.withAlpha(g, this._speedLineAlpha, () => {
                for (let i = 0; i < 14; i++) {
                    const a = (i / 14) * Math.PI * 2 + Math.sin(this._time * 8 + i) * 0.04;
                    const r0 = 330 + ((i * 53 + Math.floor(this._time * 260)) % 95);
                    const r1 = r0 + 125;
                    g.drawLine(
                        W * 0.5 + Math.cos(a) * r0,
                        H * 0.5 + Math.sin(a) * r0 * 0.62,
                        W * 0.5 + Math.cos(a) * r1,
                        H * 0.5 + Math.sin(a) * r1 * 0.62,
                        lineCol,
                        1.8
                    );
                }
            });
        }

        // Brief 1-frame ULTRAKILL crisp white Parry flash pop!
        if (this._parryFlash > 0.02) {
            const pf = this._parryFlash;
            VfxDraw.withAlpha(g, pf * 0.42, () => g.drawRect(0, 0, W, H, '#FFFFFF'));
            const pr = 26 + (1 - pf) * 44;
            VfxDraw.withAlpha(g, pf * 0.92, () => {
                g.drawPoly(W * 0.5, H * 0.5, [0, -pr, pr, 0, 0, pr, -pr, 0], undefined, '#FEF08A', 2.8);
            });
        }

        // Adrenaline Kill-Streak Edge Pulse (S / SS / SSS) & Air-Kill High-Velocity Cyan-Orange Corner Border Glow (alpha <= 0.22)
        const adrTier = m.styleRank === 'SSS' ? 3 : m.styleRank === 'SS' ? 2 : m.styleRank === 'S' ? 1 : 0;
        const airKillGlow = this._airKillPop > 0.01 ? Math.min(1, this._airKillPop) : 0;
        if (m.alive && (adrTier > 0 || airKillGlow > 0)) {
            const pulseHz = adrTier === 3 ? 10.0 : adrTier === 2 ? 7.6 : adrTier === 1 ? 5.6 : 12.0;
            const pulse = 0.5 + 0.5 * Math.sin(this._time * pulseHz);
            const rankAlpha =
                adrTier === 3
                    ? 0.13 + pulse * 0.075
                    : adrTier === 2
                      ? 0.095 + pulse * 0.065
                      : adrTier === 1
                        ? 0.065 + pulse * 0.05
                        : 0;
            const airAlpha = airKillGlow > 0 ? 0.22 * Math.sin(airKillGlow * Math.PI * 0.5) : 0;
            const glowAlpha = Math.min(0.22, Math.max(rankAlpha, airAlpha));
            const spreadBoost = (adrTier * 0.25 + airKillGlow * 0.5) * 28 + pulse * 14;
            const outerX = 136 + spreadBoost;
            const outerY = 82 + spreadBoost * 0.58;
            const innerX = 78 + spreadBoost * 0.62;
            const innerY = 48 + spreadBoost * 0.36;
            const railX = 112 + spreadBoost * 0.72;
            const railY = 66 + spreadBoost * 0.46;

            // Outer cyan high-velocity corner slipstream glow
            const cyanWashA = Math.min(0.22, glowAlpha * (airKillGlow > 0.1 ? 0.42 : 0.32));
            VfxDraw.withAlpha(g, cyanWashA, () => {
                g.drawPoly(0, 0, [0, 0, outerX, 0, 0, outerY], VISOR_CYAN);
                g.drawPoly(0, 0, [W, 0, W - outerX, 0, W, outerY], VISOR_CYAN);
                g.drawPoly(0, 0, [0, H, outerX, H, 0, H - outerY], VISOR_CYAN);
                g.drawPoly(0, 0, [W, H, W - outerX, H, W, H - outerY], VISOR_CYAN);
            });

            // Inner signal-orange adrenaline heat core in all 4 corners
            const orangeWashA = Math.min(0.22, glowAlpha * (adrTier >= 2 ? 0.46 : 0.36));
            VfxDraw.withAlpha(g, orangeWashA, () => {
                g.drawPoly(0, 0, [0, 0, innerX, 0, 0, innerY], VISOR_ORANGE);
                g.drawPoly(0, 0, [W, 0, W - innerX, 0, W, innerY], VISOR_ORANGE);
                g.drawPoly(0, 0, [0, H, innerX, H, 0, H - innerY], VISOR_ORANGE);
                g.drawPoly(0, 0, [W, H, W - innerX, H, W, H - innerY], VISOR_ORANGE);
            });

            // Crisp cyan-orange high-velocity corner border edge rails & bevel streaks (strictly alpha <= 0.22)
            VfxDraw.withAlpha(g, glowAlpha, () => {
                g.drawRect(0, 0, railX, 3.5, VISOR_CYAN);
                g.drawRect(W - railX, 0, railX, 3.5, VISOR_CYAN);
                g.drawRect(0, H - 3.5, railX, 3.5, VISOR_CYAN);
                g.drawRect(W - railX, H - 3.5, railX, 3.5, VISOR_CYAN);
                g.drawRect(0, 0, 3.5, railY, VISOR_ORANGE_HI);
                g.drawRect(W - 3.5, 0, 3.5, railY, VISOR_ORANGE_HI);
                g.drawRect(0, H - railY, 3.5, railY, VISOR_ORANGE_HI);
                g.drawRect(W - 3.5, H - railY, 3.5, railY, VISOR_ORANGE_HI);
                const bx0 = 12;
                const by0 = 12;
                const bx1 = 44 + pulse * 10;
                const by1 = 26 + pulse * 6;
                const bevelCol = airKillGlow > 0.2 ? '#67E8F9' : VISOR_ORANGE_HI;
                g.drawLines(0, 0, [bx0, by1, bx0, by0, bx1, by0], bevelCol, 1.8);
                g.drawLines(0, 0, [W - bx1, by0, W - bx0, by0, W - bx0, by1], bevelCol, 1.8);
                g.drawLines(0, 0, [bx0, H - by1, bx0, H - by0, bx1, H - by0], bevelCol, 1.8);
                g.drawLines(0, 0, [W - bx1, H - by0, W - bx0, H - by0, W - bx0, H - by1], bevelCol, 1.8);
            });
        }

        // Directional Edge Threat Glow (replaces full 4-edge red hurt frame with directional screen-edge pulses + low-HP heartbeat edge!)
        const glowArcs = this._edgeGlowArcs;
        glowArcs.length = 0;
        for (let ai = 0; ai < this._dmgArcs.arcs.length; ai++) {
            const a = this._dmgArcs.arcs[ai];
            glowArcs.push({
                angleRad: -Math.PI * 0.5 - a.angleRad,
                life: a.life,
                maxLife: a.maxLife,
                intensity: a.intensity,
            });
        }
        UiKit.drawEdgeThreatGlow(g, W, H, glowArcs, m.alive ? m.hp / Math.max(1, m.maxHp) : 1, this._time);

        // 1. Escalating High-Ground Sniper Laser (thin amber -> pulsing thick crimson -> white lock flash) + Off-Screen Sniper Chevron!
        for (let i = 0; i < m.bots.length; i++) {
            const bot = m.bots[i];
            if (!bot.alive) continue;
            if (bot.role === 'sniper' && bot.telegraphTimer > 0) {
                const lockProg = 1 - Math.max(0, Math.min(1, bot.telegraphTimer / 1.1));
                const p1 = Scene3DHelper.projectToVirtualInto(this._camera, this._vp, bot.x, bot.y + 1.5, bot.z, this._projA);
                const onScreen = p1.visible && p1.x >= 40 && p1.x <= W - 40 && p1.y >= 40 && p1.y <= H - 40;
                if (onScreen) {
                    const laserCol = lockProg >= 0.84 ? '#FFFFFF' : lockProg >= 0.5 ? '#EF4444' : '#F59E0B';
                    const laserW = lockProg >= 0.84 ? 3.4 : lockProg >= 0.5 ? 2.6 + Math.sin(this._time * 36) * 0.9 : 1.5;
                    const alpha = lockProg >= 0.84 ? 0.96 : lockProg >= 0.5 ? 0.72 + Math.sin(this._time * 34) * 0.24 : 0.62;
                    VfxDraw.withAlpha(g, alpha, () => {
                        if (lockProg >= 0.5) {
                            VfxDraw.withAlpha(g, 0.34, () => g.drawLine(p1.x, p1.y, W * 0.5, H * 0.56, '#EF4444', laserW + 4.0));
                        }
                        g.drawLine(p1.x, p1.y, W * 0.5, H * 0.56, laserCol, laserW);
                        const dr = lockProg >= 0.84 ? 9 : 6.5;
                        g.drawPoly(p1.x, p1.y, [0, -dr, dr, 0, 0, dr, -dr, 0], lockProg >= 0.84 ? '#FFFFFF' : '#EF4444', '#FEF08A', 1.6);
                    });
                } else {
                    // Off-screen directional sniper-lock chevron around center!
                    const relAng = Math.atan2(bot.x - m.px, bot.z - m.pz) - m.yaw;
                    const screenAng = -Math.PI * 0.5 - relAng;
                    const ringR = 112;
                    const tipX = W * 0.5 + Math.cos(screenAng) * (ringR + 12);
                    const tipY = H * 0.5 + Math.sin(screenAng) * (ringR + 12);
                    const b1X = W * 0.5 + Math.cos(screenAng - 0.12) * (ringR - 4);
                    const b1Y = H * 0.5 + Math.sin(screenAng - 0.12) * (ringR - 4);
                    const b2X = W * 0.5 + Math.cos(screenAng + 0.12) * (ringR - 4);
                    const b2Y = H * 0.5 + Math.sin(screenAng + 0.12) * (ringR - 4);
                    const chevCol = lockProg >= 0.84 ? '#FFFFFF' : lockProg >= 0.5 ? '#EF4444' : '#F59E0B';
                    const chevA = 0.55 + 0.45 * Math.abs(Math.sin(this._time * (14 + lockProg * 24)));
                    VfxDraw.withAlpha(g, chevA, () => {
                        g.drawPoly(0, 0, [tipX, tipY, b1X, b1Y, b2X, b2Y], chevCol, '#FEF08A', 1.4);
                    });
                }
            }
            // 0.25s Enemy Orb-Charge Glint diamond telegraph before firing parryable plasma orb!
            if (bot.orbChargeTimer > 0) {
                const muzzleY = bot.role === 'drone' ? bot.y + 0.6 : bot.role === 'rusher' ? bot.y + 1.25 : bot.y + 1.4;
                const gp = Scene3DHelper.projectToVirtualInto(this._camera, this._vp, bot.x, muzzleY, bot.z, this._projA);
                if (gp.visible && gp.x > 20 && gp.x < W - 20 && gp.y > 20 && gp.y < H - 20) {
                    const p = 1 - Math.max(0, Math.min(1, bot.orbChargeTimer / 0.25));
                    const r = 7 + p * 11;
                    VfxDraw.withAlpha(g, 0.92, () => {
                        g.drawLine(gp.x - r * 1.45, gp.y, gp.x + r * 1.45, gp.y, '#FFFFFF', 2.0);
                        g.drawLine(gp.x, gp.y - r * 1.45, gp.x, gp.y + r * 1.45, '#FFFFFF', 2.0);
                        g.drawPoly(gp.x, gp.y, [0, -r, r, 0, 0, r, -r, 0], VISOR_ORANGE, '#FEF08A', 1.8);
                    });
                }
            }
        }
        // Boss 0.25s Orb-Charge Glint telegraph!
        if (m.boss && m.boss.alive && m.mode !== 'range' && m.boss.orbTimer > 0 && m.boss.orbTimer <= 0.25) {
            const bp = Scene3DHelper.projectToVirtualInto(this._camera, this._vp, m.boss.x, m.boss.y + 2.75, m.boss.z, this._projA);
            if (bp.visible && bp.x > 20 && bp.x < W - 20 && bp.y > 20 && bp.y < H - 20) {
                const p = 1 - m.boss.orbTimer / 0.25;
                const r = 10 + p * 14;
                VfxDraw.withAlpha(g, 0.94, () => {
                    g.drawLine(bp.x - r * 1.6, bp.y, bp.x + r * 1.6, bp.y, '#FFFFFF', 2.4);
                    g.drawLine(bp.x, bp.y - r * 1.6, bp.x, bp.y + r * 1.6, '#FFFFFF', 2.4);
                    g.drawPoly(bp.x, bp.y, [0, -r, r, 0, 0, r, -r, 0], '#FACC15', '#FFFFFF', 2.0);
                });
            }
        }

        // 2. Animated Hitscan Tracer Tails + Jagged 4-Segment Railgun/EMP Arcs & 6-Segment Tension Grapple Cable!
        const camPos = this._camera.transform.position;
        const camFwdX = this._liveCamFwdX;
        const camFwdY = this._liveCamFwdY;
        const camFwdZ = this._liveCamFwdZ;
        const nearClip = 0.48;
        for (let i = 0; i < m.tracers.length; i++) {
            const tr = m.tracers[i];
            const progress = 1 - Math.max(0, Math.min(1, tr.life / Math.max(0.01, tr.maxLife)));
            // Animate hitscan tracer tails catching up to impact point!
            const tailT = tr.isArc ? 0 : Math.min(0.86, progress * 1.12);
            let x1 = tr.x1 + (tr.x2 - tr.x1) * tailT;
            let y1 = tr.y1 + (tr.y2 - tr.y1) * tailT;
            let z1 = tr.z1 + (tr.z2 - tr.z1) * tailT;
            let x2 = tr.x2;
            let y2 = tr.y2;
            let z2 = tr.z2;
            const d1 = (x1 - camPos.x) * camFwdX + (y1 - camPos.y) * camFwdY + (z1 - camPos.z) * camFwdZ;
            const d2 = (x2 - camPos.x) * camFwdX + (y2 - camPos.y) * camFwdY + (z2 - camPos.z) * camFwdZ;
            if (d1 < nearClip && d2 < nearClip) continue;
            if (d1 < nearClip) {
                const t = (nearClip - d1) / Math.max(1e-4, d2 - d1);
                x1 = x1 + (x2 - x1) * t;
                y1 = y1 + (y2 - y1) * t;
                z1 = z1 + (z2 - z1) * t;
            } else if (d2 < nearClip) {
                const t = (nearClip - d2) / Math.max(1e-4, d1 - d2);
                x2 = x2 + (x1 - x2) * t;
                y2 = y2 + (y1 - y2) * t;
                z2 = z2 + (z1 - z2) * t;
            }
            const p1 = Scene3DHelper.projectToVirtualInto(this._camera, this._vp, x1, y1, z1, this._projA);
            const p2 = Scene3DHelper.projectToVirtualInto(this._camera, this._vp, x2, y2, z2, this._projB);
            if (!p1.visible || !p2.visible) continue;
            const alpha = Math.min(1, (tr.life / tr.maxLife) * 1.45);
            const haloCol =
                tr.color === '#C084FC'
                    ? '#A855F7'
                    : tr.color === '#FDBA74'
                      ? VISOR_ORANGE
                      : tr.isWhiteBeam
                        ? '#FEF08A'
                        : VISOR_CYAN;
            if (tr.isArc) {
                // Jagged 4-segment electromagnetic Railgun / EMP lightning arc!
                const dx2d = p2.x - p1.x;
                const dy2d = p2.y - p1.y;
                const len2d = Math.hypot(dx2d, dy2d) || 1;
                const nx2d = -dy2d / len2d;
                const ny2d = dx2d / len2d;
                const jitterAmp = Math.min(18, Math.max(5, len2d * 0.045));
                const tickSeed = Math.floor(this._time * 32);
                const arcPts = this._grapplePolyPts;
                arcPts.length = 0;
                arcPts.push(p1.x, p1.y);
                for (let seg = 1; seg <= 3; seg++) {
                    const f = seg / 4;
                    const j = Math.sin(tr.id * 19.3 + seg * 11.7 + tickSeed * 2.3) * jitterAmp;
                    arcPts.push(p1.x + dx2d * f + nx2d * j, p1.y + dy2d * f + ny2d * j);
                }
                arcPts.push(p2.x, p2.y);
                VfxDraw.withAlpha(g, alpha * 0.45, () => g.drawLines(0, 0, arcPts, haloCol, 6.8));
                VfxDraw.withAlpha(g, alpha, () => g.drawLines(0, 0, arcPts, '#FFFFFF', 2.4));
            } else {
                VfxDraw.withAlpha(g, alpha * 0.4, () => {
                    g.drawLine(p1.x, p1.y, p2.x, p2.y, haloCol, tr.isWhiteBeam ? 5.5 : 7.0);
                });
                VfxDraw.withAlpha(g, alpha, () => {
                    g.drawLine(p1.x, p1.y, p2.x, p2.y, tr.color, tr.isWhiteBeam ? 2.4 : 3.2);
                });
            }
        }

        if (m.grappling) {
            // 6-Segment Tension Grapple Cable with damped initial whip-wave (0.16s) + speed-tension color shift!
            const handPos = this._grappleMuzzleNode.transform.position;
            const gx1 = handPos.x;
            const gy1 = handPos.y;
            const gz1 = handPos.z;
            const gx2 = m.grappleX;
            const gy2 = m.grappleY;
            const gz2 = m.grappleZ;
            const whipEnv = this._grappleAge < 0.16 ? 1 - this._grappleAge / 0.16 : 0;
            const rightCamX = -Math.cos(this._aimYaw);
            const rightCamZ = Math.sin(this._aimYaw);
            const cableCol = spd >= 18 ? VISOR_ORANGE : spd >= 14 ? '#FEF08A' : VISOR_CYAN;
            const pts = this._grapplePolyPts;
            pts.length = 0;
            let anchorEndX = 0;
            let anchorEndY = 0;
            let anchorVis = false;
            const segs = 6;
            let prevWx = 0;
            let prevWy = 0;
            let prevWz = 0;
            let prevDepth = 0;
            for (let si = 0; si <= segs; si++) {
                const t = si / segs;
                const wave = whipEnv > 0 ? Math.sin(t * Math.PI * 2.6 - this._grappleAge * 48) * Math.sin(t * Math.PI) * whipEnv * 0.44 : 0;
                const sag = whipEnv <= 0 ? -Math.sin(t * Math.PI) * Math.max(0.02, 0.22 - spd * 0.008) : 0;
                const wx = gx1 + (gx2 - gx1) * t + rightCamX * wave;
                const wy = gy1 + (gy2 - gy1) * t + sag + wave * 0.35;
                const wz = gz1 + (gz2 - gz1) * t + rightCamZ * wave;
                const depth = (wx - camPos.x) * camFwdX + (wy - camPos.y) * camFwdY + (wz - camPos.z) * camFwdZ;
                if (depth >= nearClip) {
                    if (si > 0 && prevDepth < nearClip) {
                        const ct = (nearClip - prevDepth) / Math.max(1e-4, depth - prevDepth);
                        const cPrj = Scene3DHelper.projectToVirtualInto(
                            this._camera,
                            this._vp,
                            prevWx + (wx - prevWx) * ct,
                            prevWy + (wy - prevWy) * ct,
                            prevWz + (wz - prevWz) * ct,
                            this._projA
                        );
                        if (cPrj.visible) pts.push(cPrj.x, cPrj.y);
                    }
                    const prj = Scene3DHelper.projectToVirtualInto(this._camera, this._vp, wx, wy, wz, this._projA);
                    if (prj.visible) {
                        pts.push(prj.x, prj.y);
                        if (si === segs) {
                            anchorEndX = prj.x;
                            anchorEndY = prj.y;
                            anchorVis = true;
                        }
                    }
                } else if (si > 0 && prevDepth >= nearClip) {
                    // Clip segment cleanly against near-plane when swinging 75deg off-anchor past the latch point!
                    const ct = (nearClip - prevDepth) / Math.max(1e-4, depth - prevDepth);
                    const cPrj = Scene3DHelper.projectToVirtualInto(
                        this._camera,
                        this._vp,
                        prevWx + (wx - prevWx) * ct,
                        prevWy + (wy - prevWy) * ct,
                        prevWz + (wz - prevWz) * ct,
                        this._projA
                    );
                    if (cPrj.visible) pts.push(cPrj.x, cPrj.y);
                }
                prevWx = wx;
                prevWy = wy;
                prevWz = wz;
                prevDepth = depth;
            }
            if (pts.length >= 4) {
                VfxDraw.withAlpha(g, 0.42, () => g.drawLines(0, 0, pts, cableCol, spd >= 18 ? 6.8 : 5.6));
                g.drawLines(0, 0, pts, spd >= 18 ? '#FEF08A' : '#FFFFFF', 2.4);
                // 2 bright sliding winch-energy beads racing along the 3D cable scaled by swing speed!
                const beadRate = 1.65 + Math.min(2.8, spd * 0.11);
                const beadOuterR = 4.6 + Math.min(4.2, spd * 0.16);
                const beadCoreR = 2.6 + Math.min(2.2, spd * 0.08);
                for (let bi = 0; bi < 2; bi++) {
                    const u = 1 - ((this._time * beadRate + bi * 0.5) % 1);
                    const bWave = whipEnv > 0 ? Math.sin(u * Math.PI * 2.6 - this._grappleAge * 48) * Math.sin(u * Math.PI) * whipEnv * 0.44 : 0;
                    const bSag = whipEnv <= 0 ? -Math.sin(u * Math.PI) * Math.max(0.02, 0.22 - spd * 0.008) : 0;
                    const bx = gx1 + (gx2 - gx1) * u + rightCamX * bWave;
                    const by = gy1 + (gy2 - gy1) * u + bSag + bWave * 0.35;
                    const bz = gz1 + (gz2 - gz1) * u + rightCamZ * bWave;
                    const bDepth = (bx - camPos.x) * camFwdX + (by - camPos.y) * camFwdY + (bz - camPos.z) * camFwdZ;
                    if (bDepth >= nearClip) {
                        const bPrj = Scene3DHelper.projectToVirtualInto(this._camera, this._vp, bx, by, bz, this._projA);
                        if (bPrj.visible) {
                            VfxDraw.withAlpha(g, 0.48, () => g.drawCircle(bPrj.x, bPrj.y, beadOuterR, cableCol));
                            g.drawPoly(
                                bPrj.x,
                                bPrj.y,
                                [0, -beadCoreR, beadCoreR, 0, 0, beadCoreR, -beadCoreR, 0],
                                '#FFFFFF',
                                cableCol,
                                1.2
                            );
                        }
                    }
                }
                if (anchorVis) {
                    const ar = spd >= 18 ? 6.5 : 5.4;
                    VfxDraw.withAlpha(g, 0.78, () => {
                        g.drawPoly(anchorEndX, anchorEndY, [0, -ar, ar, 0, 0, ar, -ar, 0], undefined, cableCol, 1.5);
                    });
                }
            }
        } else if (this._yankTetherTimer > 0) {
            // Crisp 0.22s Retracting Enemy Grapple-Yank Hook Tether + Fast Winch Bead!
            const handPos = this._grappleMuzzleNode.transform.position;
            const rp = Math.max(0, Math.min(1, 1 - this._yankTetherTimer / this._yankTetherDur));
            const re = rp * rp;
            const gx1 = handPos.x;
            const gy1 = handPos.y;
            const gz1 = handPos.z;
            const gx2 = this._yankEndX + (gx1 - this._yankEndX) * re;
            const gy2 = this._yankEndY + (gy1 - this._yankEndY) * re;
            const gz2 = this._yankEndZ + (gz1 - this._yankEndZ) * re;
            const rightCamX = -Math.cos(this._aimYaw);
            const rightCamZ = Math.sin(this._aimYaw);
            const pts = this._grapplePolyPts;
            pts.length = 0;
            const segs = 4;
            let prevWx = 0;
            let prevWy = 0;
            let prevWz = 0;
            let prevDepth = 0;
            let tipX = 0;
            let tipY = 0;
            let tipVis = false;
            const yAlpha = Math.max(0.2, 1 - rp * 0.72);
            for (let si = 0; si <= segs; si++) {
                const t = si / segs;
                const tremor = Math.sin(t * Math.PI * 3.0 + rp * 34) * Math.sin(t * Math.PI) * (1 - rp) * 0.22;
                const wx = gx1 + (gx2 - gx1) * t + rightCamX * tremor;
                const wy = gy1 + (gy2 - gy1) * t + tremor * 0.4;
                const wz = gz1 + (gz2 - gz1) * t + rightCamZ * tremor;
                const depth = (wx - camPos.x) * camFwdX + (wy - camPos.y) * camFwdY + (wz - camPos.z) * camFwdZ;
                if (depth >= nearClip) {
                    if (si > 0 && prevDepth < nearClip) {
                        const ct = (nearClip - prevDepth) / Math.max(1e-4, depth - prevDepth);
                        const cPrj = Scene3DHelper.projectToVirtualInto(
                            this._camera,
                            this._vp,
                            prevWx + (wx - prevWx) * ct,
                            prevWy + (wy - prevWy) * ct,
                            prevWz + (wz - prevWz) * ct,
                            this._projA
                        );
                        if (cPrj.visible) pts.push(cPrj.x, cPrj.y);
                    }
                    const prj = Scene3DHelper.projectToVirtualInto(this._camera, this._vp, wx, wy, wz, this._projA);
                    if (prj.visible) {
                        pts.push(prj.x, prj.y);
                        if (si === segs) {
                            tipX = prj.x;
                            tipY = prj.y;
                            tipVis = true;
                        }
                    }
                } else if (si > 0 && prevDepth >= nearClip) {
                    const ct = (nearClip - prevDepth) / Math.max(1e-4, depth - prevDepth);
                    const cPrj = Scene3DHelper.projectToVirtualInto(
                        this._camera,
                        this._vp,
                        prevWx + (wx - prevWx) * ct,
                        prevWy + (wy - prevWy) * ct,
                        prevWz + (wz - prevWz) * ct,
                        this._projA
                    );
                    if (cPrj.visible) pts.push(cPrj.x, cPrj.y);
                }
                prevWx = wx;
                prevWy = wy;
                prevWz = wz;
                prevDepth = depth;
            }
            if (pts.length >= 4) {
                VfxDraw.withAlpha(g, yAlpha * 0.52, () => g.drawLines(0, 0, pts, '#FACC15', 6.4));
                VfxDraw.withAlpha(g, yAlpha, () => g.drawLines(0, 0, pts, '#E0F2FE', 2.4));
                // Fast retracting energy bead zipping into gauntlet
                const u = 1 - rp;
                const bx = gx1 + (gx2 - gx1) * u;
                const by = gy1 + (gy2 - gy1) * u;
                const bz = gz1 + (gz2 - gz1) * u;
                const bDepth = (bx - camPos.x) * camFwdX + (by - camPos.y) * camFwdY + (bz - camPos.z) * camFwdZ;
                if (bDepth >= nearClip) {
                    const bPrj = Scene3DHelper.projectToVirtualInto(this._camera, this._vp, bx, by, bz, this._projA);
                    if (bPrj.visible) {
                        VfxDraw.withAlpha(g, yAlpha * 0.65, () => g.drawCircle(bPrj.x, bPrj.y, 7.2, '#FACC15'));
                        VfxDraw.withAlpha(g, yAlpha, () => g.drawPoly(bPrj.x, bPrj.y, [0, -4, 4, 0, 0, 4, -4, 0], '#FFFFFF'));
                    }
                }
                if (tipVis) {
                    VfxDraw.withAlpha(g, yAlpha, () => {
                        g.drawPoly(tipX, tipY, [0, -7, 7, 0, 0, 7, -7, 0], '#FACC15', '#FFFFFF', 1.6);
                    });
                }
            }
        } else if (this._grapplePreview) {
            const gp = this._grapplePreview;
            const pt = Scene3DHelper.projectToVirtualInto(this._camera, this._vp, gp.x, gp.y, gp.z, this._projA);
            if (pt.visible) {
                const col = gp.yankBot ? VISOR_ORANGE : gp.isYellow ? '#FACC15' : VISOR_CYAN;
                const r = (gp.yankBot ? 12 : 9.5) + Math.sin(this._time * 10) * 1.4;
                VfxDraw.withAlpha(g, 0.9, () => {
                    g.drawPoly(pt.x, pt.y, [0, -r, r, 0, 0, r, -r, 0], undefined, col, 2.0);
                    g.drawRect(pt.x - 1.5, pt.y - 1.5, 3, 3, '#FFFFFF');
                    if (gp.yankBot) {
                        this._drawVisorKeycap(g, pt.x, pt.y - r - 12, 'RMB', true);
                    }
                });
            }
        }

        // Diegetic Golden [V] PARRY Window Diamond + Off-Screen Directional Edge Chevrons for Close Incoming Orbs!
        const parryReach = m.getParryReach();
        const parryWarnDist = Math.max(8.2, parryReach + 3.6);
        let orbEdgeCount = 0;
        for (let i = 0; i < m.energyOrbs.length; i++) {
            const orb = m.energyOrbs[i];
            if (!orb.active || orb.parried) continue;
            const d = Math.hypot(orb.x - m.px, orb.y - (m.py + 1.15), orb.z - m.pz);
            const pt = Scene3DHelper.projectToVirtualInto(this._camera, this._vp, orb.x, orb.y, orb.z, this._projA);
            const onScreen = pt.visible && pt.x >= 32 && pt.x <= W - 32 && pt.y >= 32 && pt.y <= H - 32;
            if (onScreen) {
                if (d > parryWarnDist) continue;
                const readyParry = d <= parryReach;
                const rad = readyParry ? 17 : 13;
                VfxDraw.withAlpha(g, readyParry ? 0.94 : 0.68, () => {
                    g.drawPoly(pt.x, pt.y, [0, -rad, rad, 0, 0, rad, -rad, 0], undefined, readyParry ? '#FACC15' : '#FF1E56', readyParry ? 2.4 : 1.8);
                    if (readyParry) {
                        this._drawVisorKeycap(g, pt.x, pt.y - rad - 11, 'V', true);
                    }
                });
            } else if (m.alive && d <= 15.0 && orbEdgeCount < 4) {
                const approaching = (m.px - orb.x) * orb.vx + (m.py + 1.15 - orb.y) * orb.vy + (m.pz - orb.z) * orb.vz > 0;
                if (approaching) {
                    orbEdgeCount++;
                    const relAng = Math.atan2(orb.x - m.px, orb.z - m.pz) - this._aimYaw;
                    const screenAng = -Math.PI * 0.5 - relAng;
                    const urgent = d <= parryReach * 1.15;
                    const pulseA = urgent ? 0.72 + 0.28 * Math.abs(Math.sin(this._time * 24)) : 0.56 + 0.28 * (1 - d / 15.0);
                    this._drawEdgeChevron(g, screenAng, urgent ? '#FACC15' : '#FF1E56', '#FFFFFF', pulseA, urgent ? 12.5 : 10.5);
                }
            }
        }

        // 3. Diegetic Enemy Micro HP Bars, Undamaged Rusher/Drone Overhead Pips & Off-Screen Flanking Rusher Edge Chevrons!
        let rusherEdgeCount = 0;
        for (let i = 0; i < m.bots.length; i++) {
            const bot = m.bots[i];
            if (!bot.alive || bot.team !== 'red') continue;
            const damaged = bot.hp < bot.maxHp;
            const isElite = bot.role === 'shield' || bot.role === 'sniper';
            const isFastThreat = bot.role === 'rusher' || bot.role === 'drone';
            const headY = bot.role === 'drone' ? bot.y + 1.65 : bot.y + 2.38;
            const pt = Scene3DHelper.projectToVirtualInto(this._camera, this._vp, bot.x, headY, bot.z, this._projA);
            const onScreen = pt.visible && pt.x >= 30 && pt.x <= W - 30 && pt.y >= 30 && pt.y <= H - 30;
            if (!onScreen) {
                if (m.alive && bot.role === 'rusher' && rusherEdgeCount < 3) {
                    const rd = Math.hypot(bot.x - m.px, bot.z - m.pz);
                    if (rd <= 13.5) {
                        rusherEdgeCount++;
                        const relAng = Math.atan2(bot.x - m.px, bot.z - m.pz) - this._aimYaw;
                        const screenAng = -Math.PI * 0.5 - relAng;
                        const urgent = rd <= 6.5;
                        const pulseA = urgent ? 0.7 + 0.3 * Math.abs(Math.sin(this._time * 20)) : 0.5 + 0.35 * (1 - rd / 13.5);
                        this._drawEdgeChevron(g, screenAng, '#FF1E56', '#FEF08A', pulseA, urgent ? 12 : 10);
                    }
                }
                continue;
            }
            if (damaged || isElite) {
                const bw = isElite ? 48 : 38;
                const ratio = Math.max(0, bot.hp / bot.maxHp);
                VfxDraw.withAlpha(g, 0.82, () => {
                    g.drawRect(pt.x - bw * 0.5 - 1, pt.y - 3, bw + 2, 6, VISOR_SMOKE);
                    g.drawRect(
                        pt.x - bw * 0.5,
                        pt.y - 2,
                        bw * ratio,
                        4,
                        bot.role === 'shield' && !bot.shieldBroken ? VISOR_CYAN : bot.role === 'rusher' ? '#FF1E56' : bot.role === 'drone' ? '#E879F9' : VISOR_ORANGE
                    );
                });
            } else if (isFastThreat) {
                // Crisp diegetic overhead threat pip on undamaged Rusher / Jet-Drone!
                const pipCol = bot.role === 'rusher' ? '#FF1E56' : '#E879F9';
                const pipTrim = bot.role === 'rusher' ? '#FEF08A' : VISOR_CYAN;
                VfxDraw.withAlpha(g, 0.9, () => {
                    if (bot.role === 'rusher') {
                        g.drawPoly(pt.x, pt.y, [-5.5, -4, 5.5, -4, 0, 5], pipCol, VISOR_SMOKE, 1.5);
                        g.drawRect(pt.x - 1.2, pt.y - 2.2, 2.4, 2.4, pipTrim);
                    } else {
                        g.drawPoly(pt.x, pt.y, [0, -5.5, 5.5, 0, 0, 5.5, -5.5, 0], pipCol, VISOR_SMOKE, 1.5);
                        g.drawRect(pt.x - 1.2, pt.y - 1.2, 2.4, 2.4, pipTrim);
                    }
                });
            }
        }

        // 3b. Minimal World-Space Icon+Metric Tags (culled cleanly inside active top-left onboarding box so UI layers NEVER collide!)
        const obActive = this._onboarding.isVisible() && m.mode !== 'range' && !this._showDpsHud;
        const obAvoidH = this._settings.showFps ? 140 : 120;
        const inObZone = (sx: number, sy: number): boolean => obActive && sx < 310 && sy < obAvoidH;
        if (this._ghostActivePos.active && this._socialGhostLabel) {
            const gp = Scene3DHelper.projectToVirtualInto(this._camera, this._vp, this._ghostActivePos.x, this._ghostActivePos.y, this._ghostActivePos.z, this._projA);
            if (gp.visible && gp.x > 42 && gp.x < W - 42 && gp.y > 42 && gp.y < H - 42 && !inObZone(gp.x, gp.y)) {
                const gDist = Math.round(Math.hypot(this._ghostActivePos.x - m.px, this._ghostActivePos.z - m.pz));
                this._drawVisorPanel(g, gp.x - 42, gp.y - 20, 84, 18, { fillAlpha: 0.48, border: VISOR_CYAN, borderAlpha: 0.65, accentCol: VISOR_CYAN, accentEdge: 'left' });
                VfxDraw.drawText(g, `${gDist}m`, gp.x + 2, gp.y - 16, 'bold 10px PingFang SC', '#E0F2FE', 'transparent', 0);
            }
        }
        if (m.intelTape && !m.intelTape.collected) {
            const tp = Scene3DHelper.projectToVirtualInto(this._camera, this._vp, m.intelTape.x, m.intelTape.y + 1.15, m.intelTape.z, this._projA);
            if (tp.visible && tp.x > 40 && tp.x < W - 40 && tp.y > 40 && tp.y < H - 40 && !inObZone(tp.x, tp.y)) {
                const tDist = Math.round(Math.hypot(m.intelTape.x - m.px, m.intelTape.z - m.pz));
                this._drawVisorPanel(g, tp.x - 36, tp.y - 20, 72, 18, { fillAlpha: 0.5, border: '#FACC15', borderAlpha: 0.7, accentCol: '#FACC15', accentEdge: 'left' });
                UiIcons.drawStar(g, tp.x - 22, tp.y - 11, 5.5, true, '#050712', '#FACC15');
                VfxDraw.drawText(g, `${tDist}m`, tp.x + 8, tp.y - 16, 'bold 10px PingFang SC', '#FEF08A', 'transparent', 0);
            }
        }
        if (m.overclockTerminal && !m.overclockTerminal.activated) {
            const ot = m.overclockTerminal;
            const op = Scene3DHelper.projectToVirtualInto(this._camera, this._vp, ot.x, ot.y + 2.4, ot.z, this._projA);
            if (op.visible && op.x > 48 && op.x < W - 48 && op.y > 48 && op.y < H - 48 && !inObZone(op.x, op.y)) {
                this._drawVisorPanel(g, op.x - 34, op.y - 14, 68, 20, { fillAlpha: 0.52, border: VISOR_ORANGE, borderAlpha: 0.78, accentCol: VISOR_ORANGE, accentEdge: 'left' });
                UiIcons.drawBolt(g, op.x - 18, op.y - 4, 6.2, VISOR_ORANGE_HI);
                VfxDraw.drawText(g, '+60', op.x + 10, op.y - 10, 'bold 10.5px PingFang SC', '#FEF08A', 'transparent', 0);
            }
        }
        if (m.forgeStation && !m.forgeStation.used) {
            const fs = m.forgeStation;
            const fp = Scene3DHelper.projectToVirtualInto(this._camera, this._vp, fs.x, fs.y + 2.3, fs.z, this._projA);
            if (fp.visible && fp.x > 40 && fp.x < W - 40 && fp.y > 40 && fp.y < H - 40 && !inObZone(fp.x, fp.y)) {
                this._drawVisorPanel(g, fp.x - 36, fp.y - 12, 72, 20, { fillAlpha: 0.52, border: VISOR_CYAN, borderAlpha: 0.78, accentCol: VISOR_CYAN, accentEdge: 'left' });
                UiIcons.drawWrench(g, fp.x - 20, fp.y - 2, 6.0, VISOR_CYAN);
                VfxDraw.drawText(g, '+20%', fp.x + 10, fp.y - 8, 'bold 10.5px PingFang SC', '#E0F2FE', 'transparent', 0);
            }
        }

        // 4. Crisp Energy Sparks & Compact Impact Streaks (culled when < 1.2m from camera!)
        for (let i = 0; i < MAX_BURST_ORBS; i++) {
            const o = this._burstOrbs[i];
            if (!o.active) continue;
            if (Math.hypot(o.wx - camPos.x, o.wy - camPos.y, o.wz - camPos.z) < 1.2) continue;
            const base = Scene3DHelper.projectToVirtualInto(this._camera, this._vp, o.wx, o.wy, o.wz, this._projA);
            if (!base.visible) continue;
            const p = o.life / o.maxLife;
            const bx = base.x + o.ox;
            const by = base.y + o.oy;
            if (o.isStreak) {
                VfxDraw.withAlpha(g, Math.min(1, p * 1.45), () => {
                    g.drawLine(bx, by, bx - o.vx * 0.032, by - o.vy * 0.032, o.color, o.radius);
                });
            } else {
                const sz = Math.min(6.5, Math.max(2, o.radius * 0.55 * (0.45 + p * 0.5)));
                VfxDraw.withAlpha(g, p * 0.42, () => {
                    g.drawRect(bx - sz * 0.5, by - sz * 0.5, sz, sz, o.color);
                });
            }
        }

        // 5. Crisp Flying Shield-Siphon Sparks curving into Bottom-Left Shield Bar (shifted +42px clear of #hub-back)
        const targetX = 186;
        const targetY = H - 42;
        for (let i = 0; i < MAX_SIPHON_ORBS; i++) {
            const o = this._siphonOrbs[i];
            if (!o.active) continue;
            const u = 1 - o.t;
            const px = u * u * o.sx + 2 * u * o.t * o.cx + o.t * o.t * targetX;
            const py = u * u * o.sy + 2 * u * o.t * o.cy + o.t * o.t * targetY;
            g.drawPoly(px, py, [0, -5, 5, 0, 0, 5, -5, 0], '#ECFDF5', '#4ADE80', 1.6);
        }

        // 6. Floating Damage Numbers
        for (let i = 0; i < MAX_FLOATS; i++) {
            const f = this._floats[i];
            if (!f.active) continue;
            const pt = Scene3DHelper.projectToVirtualInto(this._camera, this._vp, f.wx, f.wy, f.wz, this._projA);
            if (!pt.visible) continue;
            VfxDraw.withAlpha(g, Math.min(1, (f.life / f.maxLife) * 1.9), () => {
                VfxDraw.drawText(g, f.text, pt.x, pt.y, `bold ${f.size}px PingFang SC`, f.color, VISOR_SMOKE, 3);
            });
        }

        // 7. Weapon-Specific Mirror's Edge × Titanfall 2 Crosshairs + 3-Tier Hitmarker (smooth _adsVisual interpolation, zero overlap!)
        if (m.alive) {
            const cx = W * 0.5;
            const cy = H * 0.5;
            const ads = this._adsVisual;
            const moveSpread = Math.min(5, Math.hypot(m.vx, m.vz) * 0.3);
            const hipGap = 6.5 + moveSpread;
            const spread = hipGap + (3.5 - hipGap) * ads + m.recoil * 11;
            const chCol = this._grapplePreview?.isYellow ? '#FEF08A' : VISOR_WHITE;
            const dotCol = m.weapon === 'railgun' || m.weapon === 'sniper' ? VISOR_CYAN : VISOR_ORANGE;
            const activeChBranch = m.getWeaponBranch(m.weapon);

            if (m.weapon === 'shotgun') {
                if (activeChBranch.pelletsOverride === 1) {
                    // Dragon-Slug Precision Cross (tight, smooth _adsVisual convergence!)
                    const hipSlugGap = 4.6 + moveSpread * 0.4;
                    const slugGap = hipSlugGap + (2.4 - hipSlugGap) * ads + m.recoil * 6.5;
                    const slugLen = 6.6 - ads * 1.4;
                    g.drawLine(cx - slugGap - slugLen - 0.5, cy, cx - slugGap + 0.5, cy, VISOR_SMOKE, 3.0);
                    g.drawLine(cx + slugGap - 0.5, cy, cx + slugGap + slugLen + 0.5, cy, VISOR_SMOKE, 3.0);
                    g.drawLine(cx, cy - slugGap - slugLen - 0.5, cx, cy - slugGap + 0.5, VISOR_SMOKE, 3.0);
                    g.drawLine(cx, cy + slugGap - 0.5, cx, cy + slugGap + slugLen + 0.5, VISOR_SMOKE, 3.0);
                    g.drawLine(cx - slugGap - slugLen, cy, cx - slugGap, cy, '#FDBA74', 1.7);
                    g.drawLine(cx + slugGap, cy, cx + slugGap + slugLen, cy, '#FDBA74', 1.7);
                    g.drawLine(cx, cy - slugGap - slugLen, cx, cy - slugGap, '#FDBA74', 1.7);
                    g.drawLine(cx, cy + slugGap, cx, cy + slugGap + slugLen, '#FDBA74', 1.7);
                    g.drawRect(cx - 1.3, cy - 1.3, 2.6, 2.6, VISOR_ORANGE);
                } else {
                    // Crisp 4-corner shotgun brackets smoothly interpolated via _adsVisual
                    const hipD = 14 + moveSpread * 0.5;
                    const d = hipD + (10 - hipD) * ads + m.recoil * 8;
                    const t = 5.4 - ads * 1.1;
                    g.drawLines(0, 0, [cx - d, cy - d + t, cx - d, cy - d, cx - d + t, cy - d], VISOR_WHITE, 1.8);
                    g.drawLines(0, 0, [cx + d - t, cy - d, cx + d, cy - d, cx + d, cy - d + t], VISOR_WHITE, 1.8);
                    g.drawLines(0, 0, [cx - d, cy + d - t, cx - d, cy + d, cx - d + t, cy + d], VISOR_WHITE, 1.8);
                    g.drawLines(0, 0, [cx + d - t, cy + d, cx + d, cy + d, cx + d, cy + d - t], VISOR_WHITE, 1.8);
                    g.drawRect(cx - 1.2, cy - 1.2, 2.4, 2.4, VISOR_ORANGE);
                }
            } else if (m.weapon === 'launcher') {
                // Plasma Launcher open aiming chevron + 2 graduated trajectory drop stadia (cy+11..cy+22)
                const w0 = 9 - ads * 2.2 + m.recoil * 6;
                g.drawLines(0, 0, [cx - w0, cy + 3, cx, cy - 4, cx + w0, cy + 3], '#34D399', 2.0);
                VfxDraw.withAlpha(g, 0.72, () => {
                    g.drawLines(0, 0, [cx - 6, cy + 11, cx, cy + 14.5, cx + 6, cy + 11], '#A7F3D0', 1.6);
                    g.drawLines(0, 0, [cx - 4, cy + 19, cx, cy + 22, cx + 4, cy + 19], '#6EE7B7', 1.4);
                });
                g.drawRect(cx - 1.2, cy - 1.2, 2.4, 2.4, '#FFFFFF');
            } else if (m.weapon === 'railgun') {
                // Arc Railgun precision cross + twin glowing side-rails lit bright when Air-Crit is primed!
                const airPrimed = !m.grounded || m.wallRunSide !== 0 || m.grappling;
                const railCol = airPrimed ? '#FACC15' : VISOR_CYAN;
                const railX = spread + 11;
                const railH = airPrimed ? 11 : 8;
                const tickLen = 8 - ads * 1.6;
                g.drawLine(cx - spread - tickLen, cy, cx - spread, cy, '#E0F2FE', 1.6);
                g.drawLine(cx + spread, cy, cx + spread + tickLen, cy, '#E0F2FE', 1.6);
                VfxDraw.withAlpha(g, airPrimed ? 0.96 : 0.62, () => {
                    g.drawLine(cx - railX, cy - railH, cx - railX, cy + railH, railCol, airPrimed ? 2.6 : 1.6);
                    g.drawLine(cx + railX, cy - railH, cx + railX, cy + railH, railCol, airPrimed ? 2.6 : 1.6);
                    if (airPrimed) {
                        g.drawLines(0, 0, [cx - railX - 5, cy - 4, cx - railX - 2, cy, cx - railX - 5, cy + 4], '#FEF08A', 1.6);
                        g.drawLines(0, 0, [cx + railX + 5, cy - 4, cx + railX + 2, cy, cx + railX + 5, cy + 4], '#FEF08A', 1.6);
                    }
                });
                g.drawRect(cx - 1.4, cy - 1.4, 2.8, 2.8, airPrimed ? '#FACC15' : VISOR_CYAN);
            } else {
                const len = m.weapon === 'sniper' ? 10 - ads * 1.5 : m.weapon === 'smg' ? 5.5 - ads * 0.8 : 7.5 - ads * 2.0;
                const lineCol = m.weapon === 'sniper' ? '#E0F2FE' : chCol;
                g.drawLine(cx - spread - len - 0.5, cy, cx - spread + 0.5, cy, VISOR_SMOKE, 3.0);
                g.drawLine(cx + spread - 0.5, cy, cx + spread + len + 0.5, cy, VISOR_SMOKE, 3.0);
                g.drawLine(cx, cy - spread - len - 0.5, cx, cy - spread + 0.5, VISOR_SMOKE, 3.0);
                g.drawLine(cx, cy + spread - 0.5, cx, cy + spread + len + 0.5, VISOR_SMOKE, 3.0);
                g.drawLine(cx - spread - len, cy, cx - spread, cy, lineCol, 1.6);
                g.drawLine(cx + spread, cy, cx + spread + len, cy, lineCol, 1.6);
                g.drawLine(cx, cy - spread - len, cx, cy - spread, lineCol, 1.6);
                g.drawLine(cx, cy + spread, cx, cy + spread + len, lineCol, 1.6);
                // Sniper precision ADS hairlines & vertical stadia rangefinder ticks!
                if (m.weapon === 'sniper' && ads > 0.45) {
                    const hairA = Math.min(0.85, (ads - 0.45) * 1.55);
                    VfxDraw.withAlpha(g, hairA, () => {
                        g.drawLine(cx - 78, cy, cx - spread - len - 2, cy, VISOR_CYAN, 1.0);
                        g.drawLine(cx + spread + len + 2, cy, cx + 78, cy, VISOR_CYAN, 1.0);
                        g.drawLine(cx, cy - 52, cx, cy - spread - len - 2, VISOR_CYAN, 1.0);
                        g.drawLine(cx, cy + spread + len + 2, cx, cy + 56, VISOR_CYAN, 1.0);
                        g.drawLine(cx - 5, cy + 26, cx + 5, cy + 26, '#E0F2FE', 1.1);
                        g.drawLine(cx - 3.5, cy + 38, cx + 3.5, cy + 38, '#E0F2FE', 1.1);
                    });
                }
                g.drawRect(cx - 1.2, cy - 1.2, 2.4, 2.4, dotCol);
            }

            // Strictly separated below-reticle stack: Launcher drop stadia (cy+11..22) -> Grapple chevron -> Kill-confirm diamond!
            let belowCursorY = m.weapon === 'launcher' ? cy + 28 : cy + 18;
            if (this._grapplePreview) {
                const gCol = this._grapplePreview.isYellow ? '#FACC15' : VISOR_CYAN;
                const gY = belowCursorY;
                VfxDraw.withAlpha(g, 0.88, () => {
                    g.drawLines(0, 0, [cx - 6, gY + 4, cx, gY, cx + 6, gY + 4], gCol, 1.8);
                });
                belowCursorY += 13;
            }

            // 3-Tier Hitmarker + Expanding Golden Crit Ring (r = 12 + (1 - _hitMarker) * 14)!
            if (this._hitMarker > 0.01) {
                const isKill = this._hitMarkerType === 'kill';
                const isBlock = this._hitMarkerType === 'block';
                const isCrit = this._hitMarkerCrit && !isBlock;
                const snapSc = this._hitMarkerScale;
                const d = ((isKill ? 14.5 : 10) + (1 - this._hitMarker) * 5) * snapSc;
                const inner = 4.5 * snapSc;
                VfxDraw.withAlpha(g, this._hitMarker, () => {
                    if (isCrit) {
                        const critRingR = 12 + (1 - this._hitMarker) * 14;
                        g.drawCircle(cx, cy, critRingR, undefined, '#FACC15', 2.0);
                    }
                    if (isBlock) {
                        g.drawPoly(cx, cy, [0, -10, 10, 0, 0, 10, -10, 0], undefined, VISOR_CYAN, 2.0);
                    } else if (isKill) {
                        // Tier 3: Bold signal-orange X + optional nested gold crit X + separated kill-confirm diamond below reticle!
                        g.drawLine(cx - d, cy - d, cx - inner, cy - inner, VISOR_ORANGE, 2.9);
                        g.drawLine(cx + d, cy - d, cx + inner, cy - inner, VISOR_ORANGE, 2.9);
                        g.drawLine(cx - d, cy + d, cx - inner, cy + inner, VISOR_ORANGE, 2.9);
                        g.drawLine(cx + d, cy + d, cx + inner, cy + inner, VISOR_ORANGE, 2.9);
                        if (isCrit) {
                            const d2 = d + 4.5;
                            const in2 = d + 1.2;
                            g.drawLine(cx - d2, cy - d2, cx - in2, cy - in2, '#FACC15', 2.0);
                            g.drawLine(cx + d2, cy - d2, cx + in2, cy - in2, '#FACC15', 2.0);
                            g.drawLine(cx - d2, cy + d2, cx - in2, cy + in2, '#FACC15', 2.0);
                            g.drawLine(cx + d2, cy + d2, cx + in2, cy + in2, '#FACC15', 2.0);
                        }
                        const ky = belowCursorY + 5;
                        g.drawPoly(cx, ky, [0, -5.5, 5.5, 0, 0, 5.5, -5.5, 0], VISOR_SMOKE, isCrit ? '#FACC15' : VISOR_ORANGE, 1.8);
                        g.drawLine(cx - 2.2, ky - 1, cx - 0.8, ky - 1, '#FFFFFF', 1.4);
                        g.drawLine(cx + 0.8, ky - 1, cx + 2.2, ky - 1, '#FFFFFF', 1.4);
                        g.drawLine(cx - 1.5, ky + 2.2, cx + 1.5, ky + 2.2, VISOR_ORANGE_HI, 1.2);
                    } else if (isCrit) {
                        // Tier 2: Nested Gold Double-X (headshot/crit)!
                        const dOut = d + 4.2;
                        const inOut = d + 1.0;
                        g.drawLine(cx - d, cy - d, cx - inner, cy - inner, '#FACC15', 2.3);
                        g.drawLine(cx + d, cy - d, cx + inner, cy - inner, '#FACC15', 2.3);
                        g.drawLine(cx - d, cy + d, cx - inner, cy + inner, '#FACC15', 2.3);
                        g.drawLine(cx + d, cy + d, cx + inner, cy + inner, '#FACC15', 2.3);
                        g.drawLine(cx - dOut, cy - dOut, cx - inOut, cy - inOut, '#FEF08A', 1.8);
                        g.drawLine(cx + dOut, cy - dOut, cx + inOut, cy - inOut, '#FEF08A', 1.8);
                        g.drawLine(cx - dOut, cy + dOut, cx - inOut, cy + inOut, '#FEF08A', 1.8);
                        g.drawLine(cx + dOut, cy + dOut, cx + inOut, cy + inOut, '#FEF08A', 1.8);
                    } else {
                        // Tier 1: Crisp white X (body hit)
                        g.drawLine(cx - d, cy - d, cx - inner, cy - inner, VISOR_WHITE, 2.0);
                        g.drawLine(cx + d, cy - d, cx + inner, cy - inner, VISOR_WHITE, 2.0);
                        g.drawLine(cx - d, cy + d, cx - inner, cy + inner, VISOR_WHITE, 2.0);
                        g.drawLine(cx + d, cy + d, cx + inner, cy + inner, VISOR_WHITE, 2.0);
                    }
                });
            }

            // Directional incoming damage pointers
            for (let ai = 0; ai < this._dmgArcs.arcs.length; ai++) {
                const arc = this._dmgArcs.arcs[ai];
                const alpha = Math.max(0, arc.life / arc.maxLife) * 0.85;
                const arcPts: number[] = [];
                const centerA = -Math.PI * 0.5 - arc.angleRad;
                const arcR = 82;
                for (let i = -5; i <= 5; i++) {
                    const a = centerA + (i / 5) * 0.42;
                    arcPts.push(cx + Math.cos(a) * arcR, cy + Math.sin(a) * arcR);
                }
                const tipX = cx + Math.cos(centerA) * (arcR + 10);
                const tipY = cy + Math.sin(centerA) * (arcR + 10);
                const b1X = cx + Math.cos(centerA - 0.12) * (arcR - 2);
                const b1Y = cy + Math.sin(centerA - 0.12) * (arcR - 2);
                const b2X = cx + Math.cos(centerA + 0.12) * (arcR - 2);
                const b2Y = cy + Math.sin(centerA + 0.12) * (arcR - 2);
                VfxDraw.withAlpha(g, alpha, () => {
                    g.drawLines(0, 0, arcPts, '#EF4444', 5.0);
                    g.drawPoly(0, 0, [tipX, tipY, b1X, b1Y, b2X, b2Y], '#EF4444');
                });
            }

            // Active-ONLY compact reload / air-slow micro-arc (NEVER shown when idle!)
            if (m.airSlowActive) {
                const airRatio = Math.min(1, m.airSlowEnergy / Math.max(0.1, m.airSlowMax));
                UiKit.drawArcMeter(g, cx, cy, 30, 210, 150, airRatio, VISOR_CYAN, VISOR_SMOKE, 2.2);
            }
            if (m.reloadTimer > 0) {
                const reloadRatio = Math.max(0, Math.min(1, 1 - m.reloadTimer / Math.max(0.05, m.reloadDuration)));
                UiKit.drawArcMeter(g, cx, cy, 30, 30, -30, reloadRatio, VISOR_ORANGE, VISOR_SMOKE, 2.2);
            }
        }

        // 8. CORNER 1 — TOP-CENTER (STRICTLY 1 Clean Element: Razor Boss Bar OR Single Slim Status Pill)
        this._drawTopCenterBar(g);

        // Brief Arcade Multi-Kill Accent Stamp (only while active, non-stacking clean white/orange text)
        if (this._multiKill.currentBanner && this._multiKill.bannerTimer > 0) {
            const mk = this._multiKill.currentBanner;
            const alpha = Math.min(1, this._multiKill.bannerTimer * 2.2);
            VfxDraw.withAlpha(g, alpha, () => {
                VfxDraw.drawText(g, `${mk.count}×`, W * 0.5, 62, 'bold 20px PingFang SC', VISOR_ORANGE, VISOR_SMOKE, 3);
            });
        }
        // Crisp "AIR KILL! +⚡" Grapple-Refund Kinetic Callout Pop above Reticle!
        if (this._airKillPop > 0.01) {
            const p = this._airKillPop;
            const akAlpha = Math.min(1, p * 2.1);
            const popRise = (1 - p) * 20;
            const akY = H * 0.5 - 66 - popRise;
            const akSize = Math.round(16 + Math.max(0, p - 0.72) * 18);
            VfxDraw.withAlpha(g, akAlpha, () => {
                this._drawVisorPanel(g, W * 0.5 - 68, akY - 5, 136, 26, {
                    fillAlpha: 0.56,
                    border: '#67E8F9',
                    borderAlpha: 0.85,
                    accentCol: '#FACC15',
                    accentEdge: 'left',
                    r: 3,
                });
                VfxDraw.drawText(
                    g,
                    'AIR KILL! +⚡',
                    W * 0.5 + 2,
                    akY,
                    `bold ${akSize}px PingFang SC`,
                    p > 0.76 ? '#FEF08A' : '#67E8F9',
                    VISOR_SMOKE,
                    3
                );
            });
        }

        // 9. CORNER 2 — TOP-LEFT (Open Sky! Feather-light 3-line onboarding checklist ONLY while active, or Range DPS)
        if (this._settings.showFps) {
            const fpsVal = Math.max(1, Math.round(this._fpsSmooth));
            const fpsCol = fpsVal >= 50 ? '#4ADE80' : fpsVal >= 30 ? '#FACC15' : '#F87171';
            VfxDraw.drawText(g, `${fpsVal} FPS`, 24, 18, 'bold 11px PingFang SC', fpsCol, VISOR_SMOKE, 2, 'left');
        }
        if (this._onboarding.isVisible() && m.mode !== 'range' && !this._showDpsHud) {
            const obFade = this._onboarding.fadeOutTimer > 0 ? Math.min(1, this._onboarding.fadeOutTimer / 1.0) : 1;
            const locOb = this._commercialPrefs.locale;
            const ox = 24;
            const oy = this._settings.showFps ? 40 : 18;
            const ow = 264;
            const oh = 86;
            VfxDraw.withAlpha(g, obFade, () => {
                this._drawVisorPanel(g, ox, oy, ow, oh, {
                    fillAlpha: 0.42,
                    border: VISOR_WHITE,
                    borderAlpha: 0.24,
                    accentCol: VISOR_CYAN,
                    accentEdge: 'left',
                    r: 2,
                });
                // Clean header row with [TAB] tucked top-right (zero overlap with step text!)
                VfxDraw.drawText(
                    g,
                    tLoc(locOb, '战术引导', 'FIELD OPS'),
                    ox + 11,
                    oy + 5,
                    'bold 9.5px PingFang SC',
                    VISOR_CYAN,
                    'transparent',
                    0,
                    'left'
                );
                VfxDraw.drawText(
                    g,
                    tLoc(locOb, '[TAB] 隐藏', '[TAB] HIDE'),
                    ox + ow - 8,
                    oy + 5,
                    'bold 8.5px PingFang SC',
                    '#94A3B8',
                    'transparent',
                    0,
                    'right'
                );
                VfxDraw.withAlpha(g, 0.18, () => g.drawLine(ox + 10, oy + 20, ox + ow - 8, oy + 20, VISOR_WHITE, 1));
                const steps = this._onboarding.steps;
                for (let si = 0; si < steps.length; si++) {
                    const st = steps[si];
                    const done = this._onboarding.completed.has(st.id);
                    const sy = oy + 26 + si * 19;
                    g.drawRect(ox + 11, sy + 2, 9, 9, done ? '#4ADE80' : 'transparent', done ? '#4ADE80' : '#94A3B8', 1.2);
                    const lineTxt = locOb === 'en' ? st.hintEn : st.hintZh;
                    VfxDraw.drawText(
                        g,
                        lineTxt,
                        ox + 26,
                        sy,
                        'bold 10.5px PingFang SC',
                        done ? '#86EFAC' : '#E2E8F0',
                        VISOR_SMOKE,
                        1.5,
                        'left'
                    );
                }
            });
        }
        if (m.mode === 'range' || this._showDpsHud) {
            this._drawDpsTelemetryPanel(g);
        }
        if (m.mode === 'range') {
            this._drawRangeToolbar(g);
        }

        // 10. CORNER 3 — TOP-RIGHT (Compact Coin Counter + Minimal Borderless Square Sound & Pause Icon Buttons)
        this._drawVisorPanel(g, W - 196, 16, 90, 34, { fillAlpha: 0.42, border: VISOR_WHITE, borderAlpha: 0.24, r: 2 });
        UiIcons.drawCoin(g, W - 176, 33, 8.5);
        VfxDraw.drawText(g, `${this._profile.arenaChips}`, W - 116, 24, 'bold 14.5px PingFang SC', VISOR_WHITE, VISOR_SMOKE, 2, 'right');

        const drawTopIconBtn = (cx: number, cy: number, id: string, activeBorder = VISOR_WHITE) => {
            const sp = this._ui.getSpring(id);
            const hover = sp.hoverT > 0.1;
            const s = 34;
            this._drawVisorPanel(g, cx - s * 0.5, cy - s * 0.5, s, s, {
                fillAlpha: hover ? 0.64 : 0.42,
                border: hover ? VISOR_ORANGE : activeBorder,
                borderAlpha: hover ? 0.92 : 0.26,
                r: 2,
            });
            return { cx, cy, scale: 1 + sp.hoverT * 0.06 - sp.pressT * 0.06 };
        };
        const sndBtn = drawTopIconBtn(SOUND_CX, SOUND_CY, 'sound_btn');
        UiIcons.drawSound(g, sndBtn.cx, sndBtn.cy, 8.2 * sndBtn.scale, this._sfx.muted, VISOR_WHITE);
        const pauseBtn = drawTopIconBtn(PAUSE_CX, PAUSE_CY, 'pause_btn');
        UiIcons.drawPause(g, pauseBtn.cx, pauseBtn.cy, 8.2 * pauseBtn.scale, VISOR_WHITE);

        // Compact max-2 fading micro-tag feed below top-right (offset +44px when _achToast visible; 22-char cap!)
        const feedBaseY = this._achToast ? 104 : 60;
        const maxFeed = Math.min(2, this._feedItems.length);
        for (let i = 0; i < maxFeed; i++) {
            const fi = this._feedItems[i];
            const alpha = Math.min(0.88, fi.life * 1.2);
            const fy = feedBaseY + i * 22;
            VfxDraw.withAlpha(g, alpha, () => {
                g.drawRect(W - 26, fy + 2, 2.5, 14, fi.color);
                VfxDraw.drawText(g, fi.text.slice(0, 22), W - 34, fy + 2, 'bold 10.5px PingFang SC', fi.color, VISOR_SMOKE, 2, 'right');
            });
        }

        // 11. CORNER 4A — BOTTOM-LEFT (Shifted +42px clear of fixed HTML #hub-back button!)
        const blShift = 42;
        if (m.mode !== 'gauntlet' && m.mode !== 'daily_gauntlet' && (m.stylePoints > 2 || m.styleRank !== 'D')) {
            const rankSpec = resolveStyleRank(m.stylePoints);
            const rIdx = AFPS_STYLE_RANKS.findIndex((r) => r.id === rankSpec.id);
            const curMin = rankSpec.minPoints;
            const nextMin = rIdx >= 0 && rIdx + 1 < AFPS_STYLE_RANKS.length ? AFPS_STYLE_RANKS[rIdx + 1].minPoints : 340;
            const tierFill = Math.max(0, Math.min(1, (m.stylePoints - curMin) / Math.max(1, nextMin - curMin)));
            const sPop = 1 + this._stylePop * 0.16;
            const hurtStyle = m.styleHurtFlash > 0.08;
            const rankCol = hurtStyle
                ? '#EF4444'
                : rankSpec.id === 'S' || rankSpec.id === 'SS' || rankSpec.id === 'SSS'
                  ? VISOR_ORANGE
                  : rankSpec.id === 'A'
                    ? VISOR_ORANGE_HI
                    : VISOR_CYAN;
            const rankFontPx = Math.round(26 * sPop);
            const styleMetaX = Math.round(58 + blShift + Math.max(36, rankSpec.id.length * rankFontPx * 0.68 + 14));
            if (this._rankUpFlash > 0.02) {
                const rf = this._rankUpFlash;
                const sweepW = Math.max(204, styleMetaX - (blShift + 26) + 104) + (1 - rf) * 42;
                VfxDraw.withAlpha(g, rf * 0.28, () => {
                    g.drawRect(blShift + 26, H - 98, sweepW, 36, this._rankUpColor);
                });
                VfxDraw.withAlpha(g, rf * 0.9, () => {
                    g.drawRect(blShift + 26, H - 98, 3.5, 36, '#FFFFFF');
                    g.drawLine(blShift + 26, H - 98, blShift + 26 + sweepW, H - 98, this._rankUpColor, 1.5);
                });
            }
            UiIcons.drawBolt(g, 42 + blShift, H - 78, 9.2 * sPop, rankCol);
            VfxDraw.drawText(
                g,
                rankSpec.id,
                58 + blShift,
                H - 93,
                `bold ${rankFontPx}px PingFang SC`,
                rankCol,
                VISOR_SMOKE,
                3,
                'left'
            );
            // Within-tier style progress bar + inline active bonus chip (+24% DMG · SIPHON at S+, dynamically offset clear of SSS!)
            if (rankSpec.dmgBonus > 0) {
                const dmgPct = Math.round(rankSpec.dmgBonus * 100);
                const chipTxt = rIdx >= 4 ? `+${dmgPct}% DMG · SIPHON` : `+${dmgPct}% DMG`;
                VfxDraw.drawText(
                    g,
                    chipTxt,
                    styleMetaX,
                    H - 94,
                    'bold 9.5px PingFang SC',
                    hurtStyle ? '#FCA5A5' : rIdx >= 4 ? '#FEF08A' : '#E0F2FE',
                    VISOR_SMOKE,
                    2,
                    'left'
                );
            }
            this._drawVisorBar(g, styleMetaX, H - 78, 96, 4.5, tierFill, tierFill, 4, rankCol, 0.28);
        }

        const hpCol = this._siphonFlash > 0.15 ? '#4ADE80' : m.hp <= 25 ? '#EF4444' : m.hp / m.maxHp > 0.6 ? VISOR_WHITE : VISOR_CYAN;
        UiIcons.drawShield(g, 42 + blShift, H - 42, 10.5, hpCol, VISOR_SMOKE);
        this._drawVisorBar(g, 62 + blShift, H - 48, 152, 11, m.hp / m.maxHp, this._hpTrail, 5, hpCol, 0.38);
        VfxDraw.drawText(
            g,
            `${Math.ceil(m.hp)}`,
            226 + blShift,
            H - 54,
            'bold 22px PingFang SC',
            m.hp <= 25 ? '#FCA5A5' : VISOR_WHITE,
            VISOR_SMOKE,
            3,
            'left'
        );

        // Ultra-Minimal Translucent Kinetic Speedometer (strictly visible when horizSpd > 13 m/s, wall-running, or sliding!)
        if (m.alive && (horizSpd > 13 || m.wallRunSide !== 0 || m.slideTimer > 0)) {
            const stateTag =
                m.wallRunSide !== 0
                    ? 'WALL-RUN'
                    : m.grappling
                      ? 'GRAPPLE'
                      : m.slideTimer > 0
                        ? 'SLIDE'
                        : !m.grounded
                          ? 'AIR'
                          : 'SPRINT';
            const speedCol = spd >= 18 || m.wallRunSide !== 0 ? VISOR_ORANGE_HI : VISOR_CYAN;
            const spdTxt = `${horizSpd.toFixed(1)} m/s · ${stateTag}`;
            const sw = Math.max(124, spdTxt.length * 6.8 + 18);
            const sx = W * 0.5 - sw * 0.5;
            const sy = H - 72;
            this._drawVisorPanel(g, sx, sy, sw, 20, {
                fillAlpha: 0.34,
                border: speedCol,
                borderAlpha: 0.42,
                accentCol: speedCol,
                accentEdge: 'left',
                r: 2,
            });
            VfxDraw.drawText(g, spdTxt, W * 0.5 + 2, sy + 4, 'bold 10.5px PingFang SC', VISOR_WHITE, VISOR_SMOKE, 1.5);
        }

        // 12. CORNER 4B — BOTTOM-RIGHT (Giant Condensed Ammo + Slim Single Row of Square Ability & Weapon Tiles, separated cleanly from rifle!)
        const wSpec = FPS_WEAPONS[m.weapon];
        const activeBranch = m.getWeaponBranch(m.weapon);
        const kbHud = KEYBIND_PRESETS[this._commercialPrefs.keybindPreset] ?? KEYBIND_PRESETS.standard;
        const branchKeyLbl = kbHud.branch.replace('Key', '');
        const ammoRatio =
            m.reloadTimer > 0
                ? Math.max(0, Math.min(1, 1 - m.reloadTimer / Math.max(0.05, m.reloadDuration)))
                : m.ammo[m.weapon] / wSpec.magSize;

        // Compact clickable [B] A/B/C branch tag left of crisp condensed ammo readout (clean breathing room below rifle!)
        this._drawVisorButton(g, {
            x: WEP_SLOT_X0,
            y: H - 74,
            w: 64,
            h: 22,
            fillAlpha: 0.44,
            border: activeBranch.slot !== 'A' ? activeBranch.accentColor : VISOR_WHITE,
            accentCol: activeBranch.slot !== 'A' ? activeBranch.accentColor : VISOR_ORANGE,
            accentEdge: activeBranch.slot !== 'A' ? 'left' : 'none',
            active: activeBranch.slot !== 'A',
            spring: this._ui.getSpring('branch_btn'),
        });
        VfxDraw.drawText(
            g,
            `${branchKeyLbl} · ${activeBranch.slot}`,
            WEP_SLOT_X0 + 33,
            H - 69,
            'bold 10px PingFang SC',
            activeBranch.slot !== 'A' ? activeBranch.accentColor : '#E2E8F0',
            'transparent',
            0
        );

        // Crisp condensed Ammo readout (`24 / 30`) + DualGuns PNG icon
        UiIcons.drawDualGuns(g, WEP_SLOT_X0 + 82, H - 63, 9.5);
        if (m.reloadTimer > 0) {
            UiIcons.drawReset(g, WEP_SLOT_X0 + 138, H - 63, 10.5, VISOR_ORANGE);
        } else {
            const lowMag = m.ammo[m.weapon] <= Math.ceil(wSpec.magSize * 0.25);
            VfxDraw.drawText(
                g,
                m.overclockTimer > 0 ? '∞' : `${m.ammo[m.weapon]}`,
                WEP_SLOT_X0 + 162,
                H - 80,
                'bold 28px PingFang SC',
                m.overclockTimer > 0 ? VISOR_ORANGE : lowMag ? '#FCA5A5' : VISOR_WHITE,
                VISOR_SMOKE,
                3,
                'right'
            );
            VfxDraw.drawText(
                g,
                `/ ${wSpec.magSize}`,
                WEP_SLOT_X0 + 168,
                H - 68,
                'bold 13px PingFang SC',
                '#94A3B8',
                VISOR_SMOKE,
                2,
                'left'
            );
        }
        // Thin 2px ammo progress rule above weapon strip
        const stripW = FPS_WEAPON_ORDER.length * WEP_SLOT_W + (FPS_WEAPON_ORDER.length - 1) * WEP_SLOT_GAP;
        VfxDraw.withAlpha(g, 0.25, () => g.drawRect(WEP_SLOT_X0, H - 49, stripW, 2, VISOR_WHITE));
        g.drawRect(WEP_SLOT_X0, H - 49, stripW * ammoRatio, 2, m.reloadTimer > 0 || m.overclockTimer > 0 ? VISOR_ORANGE : VISOR_CYAN);

        // Single clean horizontal row: 5 flat translucent square Ability Tiles (RMB / SHF / Q / G / V)
        const droneKeyLbl = kbHud.grapple === 'KeyQ' ? 'E' : 'Q';
        const grpKeyCustom = kbHud.grapple.replace('Key', '');
        const grpKeyLbl = this._commercialPrefs.keybindPreset === 'standard' ? 'RMB' : grpKeyCustom;
        const grpReady = m.grappleCharges > 0;
        const grpMaxCd = Math.max(0.08, m.getGrappleMaxCooldown());
        const grpPartial = m.grappleCharges < m.grappleMaxCharges ? Math.max(0, Math.min(1, 1 - m.grappleCooldown / grpMaxCd)) : 0;
        const grpChargeRatio = Math.max(0, Math.min(1, (m.grappleCharges + grpPartial) / Math.max(1, m.grappleMaxCharges)));
        const abilDefs: Array<{
            id: string;
            key: string;
            ready: boolean;
            active: boolean;
            chargeRatio: number;
            col: string;
            kind: 'grapple' | 'slow' | 'drone' | 'grenade' | 'fist';
        }> = [
            {
                id: 'abil_grp',
                key: grpKeyLbl,
                ready: grpReady,
                active: m.grappling,
                chargeRatio: grpChargeRatio,
                col: VISOR_CYAN,
                kind: 'grapple',
            },
            {
                id: 'abil_slow',
                key: 'SHF',
                ready: m.airSlowEnergy > 0.15,
                active: m.airSlowActive,
                chargeRatio: m.airSlowEnergy / Math.max(0.1, m.airSlowMax),
                col: VISOR_CYAN,
                kind: 'slow',
            },
            {
                id: 'tac_q',
                key: droneKeyLbl,
                ready: m.droneCooldown <= 0,
                active: m.hoverDrone.active,
                chargeRatio: 1 - Math.max(0, m.droneCooldown / 14.0),
                col: VISOR_CYAN,
                kind: 'drone',
            },
            {
                id: 'tac_g',
                key: 'G',
                ready: m.grenadeCooldown <= 0,
                active: false,
                chargeRatio: 1 - Math.max(0, m.grenadeCooldown / 4.2),
                col: '#4ADE80',
                kind: 'grenade',
            },
            {
                id: 'tac_v',
                key: 'V',
                ready: m.meleeCooldown <= 0,
                active: false,
                chargeRatio: 1 - Math.max(0, m.meleeCooldown / 0.65),
                col: VISOR_ORANGE,
                kind: 'fist',
            },
        ];
        for (let i = 0; i < abilDefs.length; i++) {
            const ab = abilDefs[i];
            const ax = ABIL_X0 + i * (ABIL_SIZE + ABIL_GAP);
            const acx = ax + ABIL_SIZE * 0.5;
            const acy = ABIL_Y + 15.5;
            const icAlpha = ab.ready ? 1 : 0.4;
            this._drawVisorAbilityTile(g, ax, ABIL_Y, ABIL_SIZE, {
                ready: ab.ready,
                chargeRatio: ab.chargeRatio,
                keyLabel: ab.key,
                accentCol: ab.col,
                active: ab.active,
                hover: this._ui.hoverId === ab.id,
                drawIcon: () => {
                    if (ab.kind === 'grapple') {
                        UiIcons.drawIcon(g, 'grapple', acx, acy, 15.5, icAlpha) || UiIcons.drawGrappleHook(g, acx, acy, 7.2, ab.ready ? VISOR_CYAN : '#64748B');
                        if (m.grappleMaxCharges > 1) {
                            VfxDraw.drawText(g, `${m.grappleCharges}`, ax + 3, ABIL_Y + 1.5, 'bold 8.5px PingFang SC', VISOR_CYAN, VISOR_SMOKE, 1.8, 'left');
                        }
                    } else if (ab.kind === 'slow') {
                        UiIcons.drawIcon(g, 'hourglass', acx, acy, 15.5, icAlpha) || UiIcons.drawHourglass(g, acx, acy, 7.2, ab.ready ? VISOR_CYAN : '#64748B');
                    } else if (ab.kind === 'drone') {
                        UiIcons.drawWingman(g, acx, acy, 7.6, icAlpha);
                    } else if (ab.kind === 'grenade') {
                        UiIcons.drawGrenade(g, acx, acy, 7.6, icAlpha);
                    } else {
                        UiIcons.drawFist(g, acx, acy, 7.6, icAlpha);
                    }
                },
            });
        }

        // Subtle 1px vertical hairline divider between Ability Tiles and Weapon Slots
        VfxDraw.withAlpha(g, 0.25, () => g.drawLine(WEP_SLOT_X0 - 7, ABIL_Y + 4, WEP_SLOT_X0 - 7, ABIL_Y + ABIL_SIZE - 4, VISOR_WHITE, 1));

        // 6 Slim Flat Translucent Weapon Slots ([1..6]) with PNG Icons + Signal-Orange Active Tick
        for (let i = 0; i < FPS_WEAPON_ORDER.length; i++) {
            const wid = FPS_WEAPON_ORDER[i];
            const bSlot = m.weaponBranches[wid] ?? 'A';
            const bSpec = FPS_WEAPON_BRANCHES[wid][bSlot];
            const active = m.weapon === wid;
            const col = active ? VISOR_ORANGE : bSlot !== 'A' ? bSpec.accentColor : VISOR_WHITE;
            const sx = WEP_SLOT_X0 + i * (WEP_SLOT_W + WEP_SLOT_GAP);
            const sy = WEP_SLOT_Y;
            this._drawVisorPanel(g, sx, sy, WEP_SLOT_W, WEP_SLOT_H, {
                fillAlpha: active ? 0.64 : 0.36,
                border: col,
                borderAlpha: active ? 0.92 : this._ui.hoverId === `wep_${i}` ? 0.65 : 0.20,
                accentCol: active ? VISOR_ORANGE : bSlot !== 'A' ? bSpec.accentColor : undefined,
                accentEdge: active ? 'bottom' : bSlot !== 'A' ? 'top' : 'none',
                r: 2,
            });
            this._drawWeaponSlotIcon(g, sx + WEP_SLOT_W * 0.5, sy + 19, wid, 7.8, active ? 1 : 0.62);
            VfxDraw.drawText(g, `${i + 1}`, sx + 3.5, sy + 1.5, 'bold 8.5px PingFang SC', active ? VISOR_WHITE : '#94A3B8', 'transparent', 0, 'left');
        }

        // 13. Boss Phase-2 Crystal Tether Lines & Minimal Break Marker
        if (m.boss && m.boss.alive && m.boss.shielded) {
            const bPt = Scene3DHelper.projectToVirtualInto(this._camera, this._vp, m.boss.x, m.boss.y + 2.5, m.boss.z, this._projA);
            const pulse = 0.6 + 0.35 * Math.sin(this._time * 12);
            for (let ci = 0; ci < m.shieldCores.length; ci++) {
                const cr = m.shieldCores[ci];
                if (!cr.alive || !cr.isBossCrystal) continue;
                const cPt = Scene3DHelper.projectToVirtualInto(this._camera, this._vp, cr.x, cr.y + 1.45, cr.z, this._projB);
                if (bPt.visible && cPt.visible) {
                    VfxDraw.withAlpha(g, 0.32 * pulse, () => g.drawLine(bPt.x, bPt.y, cPt.x, cPt.y, VISOR_CYAN, 6));
                    VfxDraw.withAlpha(g, 0.85, () => g.drawLine(bPt.x, bPt.y, cPt.x, cPt.y, '#E0F2FE', 2));
                }
                if (cPt.visible && cPt.x > 30 && cPt.x < W - 30 && cPt.y > 40 && cPt.y < H - 40) {
                    const r = 12 + Math.sin(this._time * 9 + ci) * 2;
                    g.drawPoly(cPt.x, cPt.y, [0, -r, r, 0, 0, r, -r, 0], undefined, VISOR_CYAN, 2.0);
                    UiIcons.drawTarget(g, cPt.x, cPt.y - r - 12, 6.5, VISOR_CYAN);
                }
            }
        }

        // 13a. Mirage Counter Punish Marker (single clean diamond bracket + 1.25×, zero concentric circle stack)
        if (m.boss && m.boss.alive && m.boss.variant === 'mirage' && m.mirageCounterWindow > 0) {
            const pulse = 0.74 + 0.26 * Math.sin(this._time * 20);
            const mp = Scene3DHelper.projectToVirtualInto(this._camera, this._vp, m.boss.x, m.boss.y + 2.35, m.boss.z, this._projA);
            if (mp.visible && mp.x > 40 && mp.x < W - 40 && mp.y > 40 && mp.y < H - 40) {
                const rad = 22;
                VfxDraw.withAlpha(g, 0.92 * pulse, () => {
                    g.drawPoly(mp.x, mp.y, [0, -rad, rad, 0, 0, rad, -rad, 0], undefined, '#FACC15', 2.2);
                    VfxDraw.drawText(g, '1.25×', mp.x, mp.y - rad - 16, 'bold 12px PingFang SC', '#FEF08A', VISOR_SMOKE, 2);
                });
            }
        }

        // 13b. Achievement Unlock Visor Toast (compact icon + title + chips)
        if (this._achToast) {
            const toast = this._achToast;
            const locHud = this._commercialPrefs.locale;
            const slide = Math.min(1, toast.timer * 3, (3.4 - toast.timer) * 4 + 0.15);
            const tw = 216;
            const tx = W - tw - 24 + (1 - slide) * 32;
            const ty = 62;
            VfxDraw.withAlpha(g, Math.max(0.05, Math.min(1, slide)), () => {
                this._drawVisorPanel(g, tx, ty, tw, 36, {
                    fillAlpha: 0.78,
                    border: '#FACC15',
                    borderAlpha: 0.75,
                    accentCol: VISOR_ORANGE,
                    accentEdge: 'left',
                });
                UiIcons.drawCrown(g, tx + 22, ty + 18, 9, '#FACC15', VISOR_SMOKE);
                VfxDraw.drawText(
                    g,
                    locName(locHud, AFPS_EN_MAP, toast.spec.id, toast.spec.name),
                    tx + 38,
                    ty + 11,
                    'bold 11.5px PingFang SC',
                    VISOR_WHITE,
                    'transparent',
                    0,
                    'left'
                );
                VfxDraw.drawText(g, `+${toast.spec.rewardChips}`, tx + tw - 10, ty + 11, 'bold 11.5px PingFang SC', '#FACC15', 'transparent', 0, 'right');
            });
        }

        // 13c. Mobile Touch Dual-Zone Overlay (ONLY visible when touch input detected; right-thumb arc >= 56x56 pads!)
        if (this._touchMode && m.alive) {
            if (this._joyActive) {
                this._drawVisorPanel(g, this._joyOriginX - 46, this._joyOriginY - 46, 92, 92, { fillAlpha: 0.28, border: VISOR_CYAN, borderAlpha: 0.55, r: 4 });
                this._drawVisorPanel(g, this._joyCurX - 18, this._joyCurY - 18, 36, 36, { fill: VISOR_CYAN, fillAlpha: 0.65, border: VISOR_WHITE, borderAlpha: 0.85, r: 2 });
            }
            // Primary Fire (76x76 at W-92, H-178)
            VfxDraw.withAlpha(g, this._touchFireHeld ? 0.94 : 0.72, () => {
                this._drawVisorPanel(g, W - 130, H - 216, 76, 76, { fill: VISOR_ORANGE, fillAlpha: 0.74, border: VISOR_WHITE, borderAlpha: 0.82, r: 3 });
                UiIcons.drawTarget(g, W - 92, H - 178, 15, VISOR_WHITE);
            });
            // Grapple [E] (60x60 at W-186, H-150)
            VfxDraw.withAlpha(g, this._grappleHeld ? 0.94 : 0.7, () => {
                this._drawVisorPanel(g, W - 216, H - 180, 60, 60, { fillAlpha: 0.6, border: VISOR_CYAN, borderAlpha: 0.82, r: 3 });
                UiIcons.drawGrappleHook(g, W - 186, H - 150, 12, VISOR_CYAN);
            });
            // Jump [SPACE] (58x58 at W-186, H-226)
            VfxDraw.withAlpha(g, this._jumpHeld ? 0.94 : 0.68, () => {
                this._drawVisorPanel(g, W - 215, H - 255, 58, 58, { fillAlpha: 0.58, border: VISOR_WHITE, borderAlpha: 0.62, r: 3 });
                UiIcons.drawBolt(g, W - 186, H - 226, 11, VISOR_WHITE);
            });
            // Parry / Blue Fist [V] (58x58 at W-92, H-266)
            VfxDraw.withAlpha(g, m.meleeCooldown <= 0 ? 0.76 : 0.42, () => {
                this._drawVisorPanel(g, W - 121, H - 295, 58, 58, {
                    fill: '#1E3A8A',
                    fillAlpha: 0.68,
                    border: '#60A5FA',
                    borderAlpha: 0.86,
                    r: 3,
                });
                UiIcons.drawShield(g, W - 92, H - 270, 10.5, '#93C5FD');
                VfxDraw.drawCrispText(g, 'V', W - 92, H - 254, 'bold 10px PingFang SC', '#EFF6FF', 'center', 0.8);
            });
            // Slide / Dive-Slam [C] (58x58 at W-260, H-158)
            VfxDraw.withAlpha(g, this._slideHeld || m.diveSlamming ? 0.94 : 0.68, () => {
                this._drawVisorPanel(g, W - 289, H - 187, 58, 58, {
                    fillAlpha: 0.6,
                    border: '#FACC15',
                    borderAlpha: 0.78,
                    r: 3,
                });
                g.drawLines(W - 260, H - 168, [-7, 0, 0, 6, 7, 0], '#FACC15', 2.2);
                g.drawLines(W - 260, H - 162, [-6, 0, 0, 5, 6, 0], '#FEF08A', 1.8);
                VfxDraw.drawCrispText(g, 'C', W - 260, H - 146, 'bold 10px PingFang SC', '#FEF08A', 'center', 0.8);
            });
            // Air-Slow [ADS] (58x58 at W-260, H-234)
            VfxDraw.withAlpha(g, this._touchAdsHeld || m.airSlowActive ? 0.94 : 0.68, () => {
                this._drawVisorPanel(g, W - 289, H - 263, 58, 58, {
                    fill: this._touchAdsHeld ? '#0E7490' : VISOR_SMOKE,
                    fillAlpha: 0.66,
                    border: '#22D3EE',
                    borderAlpha: 0.82,
                    r: 3,
                });
                UiIcons.drawCrosshair(g, W - 260, H - 239, 10, '#67E8F9');
                VfxDraw.drawCrispText(g, 'ADS', W - 260, H - 222, 'bold 9px PingFang SC', '#CFFAFE', 'center', 0.8);
            });
        }

        if (!m.alive && m.mode === 'tdm') {
            VfxDraw.withAlpha(g, 0.45, () => g.drawRect(0, 0, W, H, '#7F1D1D'));
            VfxDraw.drawText(g, `${m.respawnTimer.toFixed(1)}s`, W * 0.5, H * 0.45, 'bold 42px PingFang SC', '#FFFFFF', VISOR_SMOKE, 4);
        }

        this._ui.drawRipples(g);
    }

    private _drawDpsTelemetryPanel(g: Laya.Graphics): void {
        const snap = this._model.dpsMeter.getSnapshot();
        const px = 20;
        const py = 48;
        const pw = 224;
        const ph = 146;
        this._drawVisorPanel(g, px, py, pw, ph, {
            fillAlpha: 0.56,
            border: VISOR_WHITE,
            borderAlpha: 0.28,
            accentCol: VISOR_ORANGE,
            accentEdge: 'top',
        });
        UiIcons.drawBolt(g, px + 18, py + 17, 7.5, VISOR_ORANGE);
        VfxDraw.drawText(g, 'DPS', px + 30, py + 11, 'bold 11px PingFang SC', VISOR_WHITE, 'transparent', 0, 'left');
        this._drawVisorKeycap(g, px + pw - 20, py + 16, 'H', true);

        VfxDraw.drawText(g, `${snap.currentDps}`, px + 16, py + 30, 'bold 26px PingFang SC', VISOR_WHITE, VISOR_SMOKE, 2, 'left');
        VfxDraw.drawText(g, `PK ${snap.peakDps}`, px + pw - 12, py + 32, 'bold 11px PingFang SC', VISOR_ORANGE_HI, 'transparent', 0, 'right');
        VfxDraw.drawText(
            g,
            snap.lastTtkSeconds > 0 ? `TTK ${snap.lastTtkSeconds.toFixed(2)}s` : `CRIT ${snap.critRatePct}%`,
            px + pw - 12,
            py + 48,
            'bold 10.5px PingFang SC',
            VISOR_CYAN,
            'transparent',
            0,
            'right'
        );

        const chartX = px + 12;
        const chartY = py + 68;
        const chartW = pw - 24;
        const chartH = 48;
        VfxDraw.withAlpha(g, 0.55, () => g.drawRect(chartX, chartY, chartW, chartH, VISOR_SMOKE));
        VfxDraw.withAlpha(g, 0.2, () => g.drawRect(chartX, chartY, chartW, chartH, undefined, VISOR_WHITE, 1));
        const bars = snap.sparkline;
        const barStep = chartW / bars.length;
        for (let i = 0; i < bars.length; i++) {
            const ratio = Math.min(1, bars[i] / Math.max(80, snap.maxBinDps));
            const bh = Math.max(2, Math.round(ratio * (chartH - 6)));
            const col = ratio > 0.78 ? VISOR_ORANGE : ratio > 0.45 ? '#FACC15' : VISOR_CYAN;
            g.drawRect(chartX + i * barStep + 1.5, chartY + chartH - 3 - bh, Math.max(3, barStep - 3), bh, col);
        }

        VfxDraw.drawText(
            g,
            `${snap.totalDamage} · ${snap.critRatePct}% · MAX ${snap.maxHit}`,
            px + pw * 0.5,
            py + 124,
            'bold 10.5px PingFang SC',
            '#CBD5E1',
            'transparent',
            0
        );
    }

    private _drawRangeToolbar(g: Laya.Graphics): void {
        const m = this._model;
        const loc = this._commercialPrefs.locale;
        const op = m.getOperatorSpec();
        const items: Array<{ id: string; key: string; label: string; col: string; active: boolean }> = [
            { id: 'rng_op', key: 'F1', label: loc === 'en' ? op.nameEn : op.name.split(' · ')[0], col: op.color, active: true },
            { id: 'rng_forge', key: 'F2', label: m.rangeOverforgeActive ? 'FORGE ON' : 'FORGE OFF', col: m.rangeOverforgeActive ? VISOR_ORANGE : '#94A3B8', active: m.rangeOverforgeActive },
            { id: 'rng_boss', key: 'F3', label: m.rangeBossMode ? 'BOSS ON' : 'BOSS OFF', col: m.rangeBossMode ? VISOR_ORANGE : '#94A3B8', active: m.rangeBossMode },
            { id: 'rng_reset', key: 'F4', label: 'RESET', col: VISOR_CYAN, active: false },
        ];
        for (let i = 0; i < items.length; i++) {
            const it = items[i];
            const y = 206 + i * 32;
            const hover = this._ui.hoverId === it.id;
            this._drawVisorPanel(g, 20, y, 224, 26, {
                fillAlpha: hover ? 0.68 : 0.48,
                border: hover ? VISOR_WHITE : it.active ? it.col : VISOR_WHITE,
                borderAlpha: hover ? 0.85 : it.active ? 0.65 : 0.22,
                accentCol: it.col,
                accentEdge: 'left',
            });
            this._drawVisorKeycap(g, 42, y + 13, it.key, true);
            VfxDraw.drawText(g, it.label, 146, y + 6, 'bold 11px PingFang SC', hover ? VISOR_WHITE : it.col, 'transparent', 0);
        }
    }

    private _drawTopCenterBar(g: Laya.Graphics): void {
        const m = this._model;

        // If Boss is alive: render upgraded 12px metallic Boss HP bar + 55% gold diamond notch + Slam/Stagger/Mirage sub-bar
        // AND keep a compact room countdown & crystal count chip visible cleanly underneath!
        if (m.boss && m.boss.alive) {
            const boss = m.boss;
            const bCode =
                boss.variant === 'valkyrie'
                    ? 'VALKYRIE-07'
                    : boss.variant === 'inferno'
                      ? 'INFERNO-X'
                      : boss.variant === 'mirage'
                        ? 'MIRAGE-ZERO'
                        : 'OMEGA-09';
            const bAccent =
                boss.variant === 'valkyrie'
                    ? '#A855F7'
                    : boss.variant === 'inferno'
                      ? VISOR_ORANGE
                      : boss.variant === 'mirage'
                        ? VISOR_CYAN
                        : VISOR_ORANGE;
            const title =
                m.mode === 'range'
                    ? `${bCode}  ·  ${Math.round(boss.hp)} / ${boss.maxHp}`
                    : boss.shielded
                      ? `${bCode}  ·  SHIELDED`
                      : `${bCode}  ·  P${boss.phase}`;
            let subBar: { ratio: number; color: string; label: string } | null = null;
            if (boss.staggerTimer > 0) {
                subBar = { ratio: boss.staggerTimer / 4.2, color: '#FACC15', label: 'STAGGER x1.45' };
            } else if (boss.slamTelegraph > 0) {
                const denom = Math.max(0.2, boss.slamTelegraphMax || 1.0);
                subBar = { ratio: 1 - boss.slamTelegraph / denom, color: '#F43F5E', label: 'SLAM TELEGRAPH' };
            } else if (boss.variant === 'mirage' && m.mirageCounterWindow > 0) {
                subBar = {
                    ratio: m.mirageCounterWindow / AFPS_MIRAGE_COUNTER_WINDOW_SEC,
                    color: '#22D3EE',
                    label: 'MIRAGE x1.25',
                };
            }
            const bottomY = this._drawVisorBossBar(
                g,
                W * 0.5,
                12,
                388,
                title,
                boss.hp / Math.max(1, boss.maxHp),
                0.55,
                boss.shielded,
                boss.staggerTimer > 0,
                bAccent,
                subBar
            );
            if (m.mode !== 'range') {
                let bossCrystals = 0;
                for (let ci = 0; ci < m.shieldCores.length; ci++) {
                    if (m.shieldCores[ci].alive && m.shieldCores[ci].isBossCrystal) bossCrystals++;
                }
                const isWeekly = m.mode === 'weekly_cup' && Boolean(m.weeklyCup);
                const isEndless = m.mode === 'endless' || isWeekly || m.mode === 'custom';
                const mins = Math.floor(m.timeLeft / 60);
                const secs = Math.floor(m.timeLeft % 60);
                const timeTxt = isWeekly ? `${m.weeklyScore}` : `${mins}:${String(secs).padStart(2, '0')}`;
                const chipY = bottomY + 5;
                const chipW = bossCrystals > 0 ? 186 : 148;
                const chipX = W * 0.5 - chipW * 0.5;
                this._drawVisorPanel(g, chipX, chipY, chipW, 22, {
                    fillAlpha: 0.52,
                    border: bossCrystals > 0 ? VISOR_CYAN : VISOR_WHITE,
                    borderAlpha: bossCrystals > 0 ? 0.58 : 0.28,
                    r: 2,
                });
                const stageTxt = isEndless ? `F${m.endlessFloor}` : `R${m.stageIndex + 1}/${AFPS_ROGUELITE_STAGES.length}`;
                VfxDraw.drawCrispText(g, stageTxt, chipX + 26, chipY + 5, 'bold 10.5px PingFang SC', VISOR_CYAN, 'center', 0.75);
                VfxDraw.withAlpha(g, 0.25, () => g.drawLine(chipX + 52, chipY + 4, chipX + 52, chipY + 18, VISOR_WHITE, 1));
                UiIcons.drawClock(g, chipX + 66, chipY + 11, 6.2, VISOR_WHITE);
                VfxDraw.drawCrispText(g, timeTxt, chipX + 96, chipY + 5, 'bold 11px PingFang SC', VISOR_WHITE, 'center', 0.75);
                if (bossCrystals > 0) {
                    VfxDraw.withAlpha(g, 0.25, () => g.drawLine(chipX + 124, chipY + 4, chipX + 124, chipY + 18, VISOR_WHITE, 1));
                    g.drawPoly(chipX + 142, chipY + 11, [0, -5, 5, 0, 0, 5, -5, 0], '#22D3EE', '#FFFFFF', 1.2);
                    VfxDraw.drawCrispText(g, `${bossCrystals}`, chipX + 162, chipY + 5, 'bold 11px PingFang SC', '#67E8F9', 'center', 0.8);
                }
            }
            return;
        }

        // Firing Range minimal single pill
        if (m.mode === 'range') {
            this._drawVisorPanel(g, W * 0.5 - 78, 16, 156, 34, {
                fillAlpha: 0.42,
                border: VISOR_WHITE,
                borderAlpha: 0.26,
                accentCol: VISOR_CYAN,
                accentEdge: 'top',
            });
            UiIcons.drawTarget(g, W * 0.5 - 42, 33, 8.5, VISOR_CYAN);
            VfxDraw.drawText(g, 'RANGE', W * 0.5 + 12, 24, 'bold 13.5px PingFang SC', VISOR_WHITE, VISOR_SMOKE, 2);
            return;
        }

        // Gauntlet / Daily Speedrun minimal single pill (`Clock 12.45s · Target 3/8` + inline split)
        if (m.mode === 'gauntlet' || m.mode === 'daily_gauntlet') {
            const rem = m.getRemainingEnemies();
            const delta = this._settings.ghostEnabled && this._ghostPlayer.run ? this._ghostPlayer.computeDeltaSec(m.gauntletElapsedSec, m.pz) : null;
            const pw = delta !== null ? 316 : 244;
            const px = W * 0.5 - pw * 0.5;
            this._drawVisorPanel(g, px, 16, pw, 34, {
                fillAlpha: 0.42,
                border: VISOR_WHITE,
                borderAlpha: 0.26,
                accentCol: VISOR_ORANGE,
                accentEdge: 'top',
            });
            UiIcons.drawClock(g, px + 24, 33, 8.5, VISOR_ORANGE_HI);
            VfxDraw.drawText(g, `${m.gauntletElapsedSec.toFixed(2)}s`, px + 76, 24, 'bold 16px PingFang SC', VISOR_WHITE, VISOR_SMOKE, 2);
            VfxDraw.withAlpha(g, 0.24, () => g.drawLine(px + 126, 23, px + 126, 43, VISOR_WHITE, 1));
            if (rem > 0) {
                UiIcons.drawTarget(g, px + 148, 33, 8.5, VISOR_ORANGE);
                VfxDraw.drawText(g, `${rem}/${m.bots.length}`, px + 188, 24, 'bold 15px PingFang SC', VISOR_WHITE, VISOR_SMOKE, 2);
            } else {
                UiIcons.drawFlag(g, px + 148, 33, 8.5, '#4ADE80');
                VfxDraw.drawText(g, 'GO!', px + 188, 24, 'bold 15px PingFang SC', '#4ADE80', VISOR_SMOKE, 2);
            }
            if (delta !== null) {
                const dCol = delta <= 0 ? '#4ADE80' : '#FB7185';
                VfxDraw.withAlpha(g, 0.24, () => g.drawLine(px + 228, 23, px + 228, 43, VISOR_WHITE, 1));
                VfxDraw.drawText(g, `${delta > 0 ? '+' : ''}${delta.toFixed(2)}s`, px + 272, 25, 'bold 12.5px PingFang SC', dCol, 'transparent', 0);
            }
            return;
        }

        // Roguelite / Endless / Weekly Cup / Custom — Single Slim Hairline Visor Strip (`Flag R1/6 · Target 5 · Clock 0:42`)
        if (m.mode === 'roguelite' || m.mode === 'endless' || m.mode === 'weekly_cup' || m.mode === 'custom') {
            const isWeekly = m.mode === 'weekly_cup' && Boolean(m.weeklyCup);
            const isEndless = m.mode === 'endless' || isWeekly || m.mode === 'custom';
            const rem = m.getRemainingEnemies();
            const pw = 296;
            const px = W * 0.5 - pw * 0.5;
            this._drawVisorPanel(g, px, 16, pw, 34, {
                fillAlpha: 0.42,
                border: VISOR_WHITE,
                borderAlpha: 0.26,
                accentCol: VISOR_ORANGE,
                accentEdge: 'top',
            });

            // Segment 1: Stage / Floor (`Flag + R1/6` or `∞F3`)
            UiIcons.drawFlag(g, px + 24, 33, 8.5, VISOR_CYAN);
            const stageTxt = isEndless ? `F${m.endlessFloor}` : `R${m.stageIndex + 1}/${AFPS_ROGUELITE_STAGES.length}`;
            VfxDraw.drawText(g, stageTxt, px + 66, 24, 'bold 14.5px PingFang SC', VISOR_WHITE, VISOR_SMOKE, 2);

            VfxDraw.withAlpha(g, 0.24, () => {
                g.drawLine(px + 106, 23, px + 106, 43, VISOR_WHITE, 1);
                g.drawLine(px + 196, 23, px + 196, 43, VISOR_WHITE, 1);
            });

            // Segment 2: Objective / Remaining Enemies (`Target + 5`, `Bolt + 54%`, or Core count)
            if (m.objectiveType === 'cores' && m.getRemainingCores() > 0) {
                UiIcons.drawTarget(g, px + 128, 33, 8.5, '#C084FC');
                VfxDraw.drawText(g, `${m.getRemainingCores()}`, px + 162, 24, 'bold 15px PingFang SC', '#E9D5FF', VISOR_SMOKE, 2);
            } else if (m.objectiveType === 'hack' && m.hackZone) {
                const pct = Math.round(m.hackZone.progress * 100);
                UiIcons.drawBolt(g, px + 126, 33, 8.2, m.hackZone.inside ? '#4ADE80' : VISOR_CYAN);
                VfxDraw.drawText(g, `${pct}%`, px + 162, 24, 'bold 14.5px PingFang SC', m.hackZone.inside ? '#4ADE80' : VISOR_CYAN, VISOR_SMOKE, 2);
                // Inline 3px bottom progress stripe along the SAME pill (zero extra stacked box!)
                g.drawRect(px + 1, 47, (pw - 2) * m.hackZone.progress, 3, m.hackZone.inside ? '#4ADE80' : VISOR_CYAN);
            } else {
                UiIcons.drawTarget(g, px + 128, 33, 8.5, VISOR_ORANGE);
                VfxDraw.drawText(g, `${rem}`, px + 162, 24, 'bold 15px PingFang SC', VISOR_WHITE, VISOR_SMOKE, 2);
            }

            // Segment 3: Timer / Score (`Clock + 0:42`)
            if (isWeekly) {
                UiIcons.drawCrown(g, px + 218, 33, 8.2, '#FACC15', VISOR_SMOKE);
                VfxDraw.drawText(g, `${m.weeklyScore}`, px + 260, 24, 'bold 14.5px PingFang SC', '#FEF08A', VISOR_SMOKE, 2);
            } else {
                const mins = Math.floor(m.timeLeft / 60);
                const secs = Math.floor(m.timeLeft % 60);
                UiIcons.drawClock(g, px + 216, 33, 8.2, VISOR_WHITE);
                VfxDraw.drawText(g, `${mins}:${String(secs).padStart(2, '0')}`, px + 260, 24, 'bold 15px PingFang SC', VISOR_WHITE, VISOR_SMOKE, 2);
            }
            return;
        }

        // Classic 3v3 TDM — Minimalist Flat Single Scoreboard Pill
        const sbW = 280;
        const sbX = W * 0.5 - sbW * 0.5;
        this._drawVisorPanel(g, sbX, 16, sbW, 34, {
            fillAlpha: 0.44,
            border: VISOR_WHITE,
            borderAlpha: 0.26,
            accentCol: VISOR_CYAN,
            accentEdge: 'top',
        });
        g.drawRect(sbX, 16, 4, 34, VISOR_CYAN);
        g.drawRect(sbX + sbW - 4, 16, 4, 34, VISOR_ORANGE);
        VfxDraw.drawText(g, `${m.blueScore}`, sbX + 54, 21, 'bold 20px PingFang SC', VISOR_CYAN, VISOR_SMOKE, 2);
        const mins = Math.floor(m.timeLeft / 60);
        const secs = Math.floor(m.timeLeft % 60);
        UiIcons.drawClock(g, W * 0.5 - 26, 33, 7.5, VISOR_WHITE);
        VfxDraw.drawText(g, `${mins}:${String(secs).padStart(2, '0')}`, W * 0.5 + 10, 24, 'bold 15px PingFang SC', VISOR_WHITE, VISOR_SMOKE, 2);
        VfxDraw.drawText(g, `${m.redScore}`, sbX + sbW - 54, 21, 'bold 20px PingFang SC', VISOR_ORANGE, VISOR_SMOKE, 2);
    }

    private _drawTitleModal(g: Laya.Graphics): void {
        const p = this._profile;
        const loc = this._commercialPrefs.locale;
        const fade = Math.min(1, this._modalAnim * 2.4);

        // Soft left-side atmospheric scrim ONLY (right 65%+ of live sunlit 3D arena stays 100% open & unobstructed!)
        for (let k = 0; k < 14; k++) {
            const t = 1 - k / 14;
            const a = t * t * 0.56 * fade;
            VfxDraw.withAlpha(g, a, () => g.drawRect(k * 34, 0, 35, H, VISOR_SMOKE));
        }

        // Left-Aligned Mirror's Edge Catalyst × Titanfall 2 Architectural Title Block (Bilingual ZH/EN Cohesion)
        g.drawRect(48, 140, 4, 76, VISOR_ORANGE);
        if (loc === 'en') {
            VfxDraw.drawText(g, 'ARENA', 66, 134, 'bold 38px PingFang SC', '#FFFFFF', VISOR_SMOKE, 2, 'left');
            VfxDraw.drawText(g, 'GRAPPLE', 66, 176, 'bold 38px PingFang SC', VISOR_WHITE, VISOR_SMOKE, 2, 'left');
            g.drawRect(256, 184, 38, 24, VISOR_ORANGE);
            VfxDraw.drawText(g, '3D', 275, 189, 'bold 13px PingFang SC', '#FFFFFF', 'transparent', 0);
        } else {
            VfxDraw.drawText(g, '灰盒钩索 FPS', 66, 138, 'bold 40px PingFang SC', '#FFFFFF', VISOR_SMOKE, 2, 'left');
            g.drawRect(66, 192, 184, 24, VISOR_ORANGE);
            VfxDraw.drawText(g, 'ARENA GRAPPLE 3D', 158, 197, 'bold 12.5px PingFang SC', '#FFFFFF', 'transparent', 0);
        }

        // Minimal 1px hairline rule + compact borderless inline icon stats (Coin · Stage · Rank)
        VfxDraw.withAlpha(g, 0.26, () => g.drawLine(48, 232, 422, 232, VISOR_WHITE, 1));
        UiIcons.drawCoin(g, 58, 252, 8.2);
        VfxDraw.drawText(g, `${p.arenaChips}`, 74, 244, 'bold 14px PingFang SC', VISOR_WHITE, VISOR_SMOKE, 2, 'left');
        UiIcons.drawFlag(g, 152, 252, 8.2, VISOR_CYAN);
        VfxDraw.drawText(g, `${p.bestRogueliteStage}/6`, 168, 244, 'bold 14px PingFang SC', '#E0F2FE', VISOR_SMOKE, 2, 'left');
        UiIcons.drawCrown(g, 234, 252, 8.2, VISOR_ORANGE, VISOR_SMOKE);
        VfxDraw.drawText(g, p.bestStyleRank, 250, 244, 'bold 14px PingFang SC', VISOR_ORANGE_HI, VISOR_SMOKE, 2, 'left');

        // Compact Flat Horizontal Mode Tabs inside Left Column (icon + 2-4 char name, all 7 modes preserved)
        const modeMeta: Record<ArenaGameMode, { label: string; icon: 'grapple' | 'bolt' | 'clock' | 'crosshair' | 'crown' | 'star' | 'target' }> = {
            roguelite: { label: tLoc(loc, '闯关', 'RUN'), icon: 'grapple' },
            endless: { label: tLoc(loc, '无限', 'TWR'), icon: 'bolt' },
            gauntlet: { label: tLoc(loc, '试炼', 'TRL'), icon: 'clock' },
            tdm: { label: '3v3', icon: 'crosshair' },
            weekly_cup: { label: tLoc(loc, '周赛', 'CUP'), icon: 'crown' },
            daily_gauntlet: { label: tLoc(loc, '每日', 'DAY'), icon: 'star' },
            range: { label: tLoc(loc, '靶场', 'RNG'), icon: 'target' },
            custom: { label: tLoc(loc, '沙盒', 'LAB'), icon: 'target' },
        };
        for (let i = 0; i < TITLE_MODE_ORDER.length; i++) {
            const modeId = TITLE_MODE_ORDER[i];
            const meta = modeMeta[modeId];
            const active = this._selectedMode === modeId;
            const col = i % 4;
            const row = Math.floor(i / 4);
            const x = 48 + col * 95;
            const y = 282 + row * 48;
            const btn = this._drawVisorButton(g, {
                x,
                y,
                w: 89,
                h: 42,
                fillAlpha: active ? 0.64 : 0.42,
                border: active ? VISOR_ORANGE : VISOR_WHITE,
                accentCol: VISOR_ORANGE,
                accentEdge: active ? 'left' : 'none',
                active,
                spring: this._ui.getSpring(`mode_${modeId}`),
            });
            const icCol = active ? VISOR_ORANGE_HI : '#CBD5E1';
            const ix = btn.x + 22;
            if (meta.icon === 'grapple') UiIcons.drawGrappleHook(g, ix, btn.cy, 8, icCol);
            else if (meta.icon === 'bolt') UiIcons.drawBolt(g, ix, btn.cy, 8, icCol);
            else if (meta.icon === 'clock') UiIcons.drawClock(g, ix, btn.cy, 8, icCol);
            else if (meta.icon === 'crosshair') UiIcons.drawCrosshair(g, ix, btn.cy, 8, icCol);
            else if (meta.icon === 'crown') UiIcons.drawCrown(g, ix, btn.cy, 8, icCol, VISOR_SMOKE);
            else if (meta.icon === 'star') UiIcons.drawStar(g, ix, btn.cy, 8, true, VISOR_SMOKE, icCol);
            else UiIcons.drawTarget(g, ix, btn.cy, 8, icCol);
            VfxDraw.drawText(
                g,
                meta.label,
                btn.x + 38,
                btn.cy - 7,
                'bold 12.5px PingFang SC',
                active ? '#FFFFFF' : '#CBD5E1',
                'transparent',
                0,
                'left'
            );
        }

        // Crisp 1-line Mode Spec Readout above PLAY (balanced 4x2 mode grid -> spec strip -> PLAY!)
        const modeSpecs: Record<ArenaGameMode, string> = {
            roguelite: tLoc(loc, '6 房间构筑 · 模组三选一 · 泰坦首领', '6 ROOMS · MOD DRAFT · TITAN BOSS'),
            endless: tLoc(loc, '无限赛博高塔 · 4 首领轮换 · 词缀加倍', 'INFINITE TOWER · 4 BOSSES · MUTATORS'),
            gauntlet: tLoc(loc, '12 空中靶标 · 冲线竞速 · 18s 白金勋章', '12 TARGETS · SPEEDRUN · 18s PLATINUM'),
            tdm: tLoc(loc, '经典 3v3 灰盒死斗 · 率先 15 击杀获胜', 'CLASSIC 3v3 ARENA · FIRST TO 15 ELIMS'),
            weekly_cup: tLoc(loc, '全球同种周赛杯 · 专属规则 · 冲榜勋章', 'GLOBAL WEEKLY CUP · SPECIAL MUTATOR'),
            daily_gauntlet: tLoc(loc, '每日种子空域赛道 · 幽灵影像对决', 'DAILY SEEDED TRACK · GHOST RACE'),
            range: tLoc(loc, '全武器靶场实验室 · 24 条实时 DPS 波形', 'WEAPON LAB · LIVE 24-BAR DPS TELEMETRY'),
            custom: tLoc(loc, '自定义分享码沙盒 · 自由调节难度与首领', 'CUSTOM SHARE-CODE SANDBOX · FULL TUNING'),
        };
        this._drawVisorPanel(g, 48, 378, 374, 22, {
            fillAlpha: 0.42,
            border: VISOR_WHITE,
            borderAlpha: 0.20,
            accentCol: VISOR_CYAN,
            accentEdge: 'left',
            r: 2,
        });
        VfxDraw.drawText(g, modeSpecs[this._selectedMode], 58, 383, 'bold 10.5px PingFang SC', '#E0F2FE', 'transparent', 0, 'left');

        // Bold Signal-Orange Sharp Rectangular PLAY Button + Icon-Only Armory & Sound Buttons
        const playBtn = this._drawVisorButton(g, {
            x: 48,
            y: 408,
            w: 242,
            h: 58,
            fill: VISOR_ORANGE,
            solid: true,
            active: true,
            spring: this._ui.getSpring('start_btn'),
        });
        UiIcons.drawPlay(g, playBtn.cx - 38, playBtn.cy, 12.5 * playBtn.scale, '#FFFFFF', VISOR_ORANGE);
        VfxDraw.drawText(g, tLoc(loc, '开始', 'PLAY'), playBtn.cx + 12, playBtn.cy - 11, 'bold 21px PingFang SC', '#FFFFFF', 'transparent', 0);

        const hasNotify = this._canAffordAnyUpgrade() || getUnclaimedSeasonCount('afps', this._getSeasonState()) > 0;
        const armBtn = this._drawVisorButton(g, {
            x: 302,
            y: 408,
            w: 56,
            h: 58,
            fillAlpha: this._armoryOpen ? 0.72 : 0.46,
            border: hasNotify || this._armoryOpen ? VISOR_ORANGE : VISOR_WHITE,
            accentCol: VISOR_ORANGE,
            accentEdge: this._armoryOpen ? 'bottom' : 'none',
            active: this._armoryOpen,
            spring: this._ui.getSpring('armory_btn'),
        });
        UiIcons.drawWrench(g, armBtn.cx, armBtn.cy, 12.5 * armBtn.scale, hasNotify ? VISOR_ORANGE_HI : VISOR_WHITE);
        if (hasNotify && !this._armoryOpen) {
            g.drawRect(armBtn.x + armBtn.w - 10, armBtn.y + 6, 5, 5, VISOR_ORANGE);
        }

        const sndBtn = this._drawVisorButton(g, {
            x: 366,
            y: 408,
            w: 56,
            h: 58,
            fillAlpha: 0.46,
            border: VISOR_WHITE,
            spring: this._ui.getSpring('sound_btn'),
        });
        UiIcons.drawSound(g, sndBtn.cx, sndBtn.cy, 12 * sndBtn.scale, this._sfx.muted, VISOR_WHITE);

        if (this._armoryOpen) {
            this._drawArmoryDrawer(g);
        }
    }

    private _drawArmoryDrawer(g: Laya.Graphics): void {
        const p = this._profile;
        const s = easeOutBack(this._armoryAnim);
        VfxDraw.withAlpha(g, 0.58 * Math.min(1, this._armoryAnim * 2), () => g.drawRect(0, 0, W, H, '#050A16'));
        g.save();
        g.translate(W * 0.5 * (1 - s), H * 0.5 * (1 - s));
        g.scale(s, s);
        this._drawVisorPanel(g, 250, 184, 780, 332, {
            fill: VISOR_SMOKE,
            fillAlpha: 0.88,
            border: VISOR_WHITE,
            borderAlpha: 0.28,
            accentCol: VISOR_ORANGE,
            accentEdge: 'top',
            r: 2,
        });

        const loc = this._commercialPrefs.locale;
        UiIcons.drawWrench(g, 276, 216, 11, VISOR_ORANGE);
        VfxDraw.drawText(g, tLoc(loc, '军械库', 'BASE'), 294, 208, 'bold 15.5px PingFang SC', VISOR_WHITE, 'transparent', 0, 'left');

        const unlockedAchCount = Array.isArray(p.achievements) ? p.achievements.length : 0;
        const tabs: Array<{
            id: 'upgrades' | 'operators' | 'relics' | 'branches' | 'pass' | 'codex' | 'custom' | 'skins' | 'ranks' | 'settings';
            label: string;
            x: number;
            w: number;
            col: string;
        }> = [
            { id: 'upgrades', label: tLoc(loc, '强化', 'UPG'), x: 354, w: 48, col: VISOR_ORANGE },
            { id: 'operators', label: tLoc(loc, '干员', 'OPS'), x: 405, w: 48, col: VISOR_ORANGE },
            { id: 'relics', label: tLoc(loc, '芯片', 'CHP'), x: 456, w: 48, col: VISOR_CYAN },
            { id: 'branches', label: tLoc(loc, '分支', 'MOD'), x: 507, w: 48, col: VISOR_CYAN },
            { id: 'pass', label: tLoc(loc, '战令', 'S1'), x: 558, w: 48, col: '#FACC15' },
            { id: 'codex', label: tLoc(loc, '图鉴', 'DEX'), x: 609, w: 48, col: '#F43F5E' },
            { id: 'custom', label: tLoc(loc, '沙盒', 'LAB'), x: 660, w: 48, col: VISOR_CYAN },
            { id: 'skins', label: tLoc(loc, '涂装', 'SKN'), x: 711, w: 48, col: '#C084FC' },
            { id: 'ranks', label: tLoc(loc, '榜单', 'RNK'), x: 762, w: 48, col: '#FACC15' },
            { id: 'settings', label: tLoc(loc, '设置', 'SET'), x: 813, w: 48, col: '#4ADE80' },
        ];
        const unclaimedPass = getUnclaimedSeasonCount('afps', this._getSeasonState());
        for (let ti = 0; ti < tabs.length; ti++) {
            const tb = tabs[ti];
            const active = this._armoryTab === tb.id;
            this._drawVisorPanel(g, tb.x, 202, tb.w, 28, {
                fillAlpha: active ? 0.72 : 0.34,
                border: active ? tb.col : VISOR_WHITE,
                borderAlpha: active ? 0.85 : 0.18,
                accentCol: active ? tb.col : undefined,
                accentEdge: active ? 'bottom' : 'none',
            });
            VfxDraw.drawText(g, tb.label, tb.x + tb.w * 0.5, 209, 'bold 10.5px PingFang SC', active ? '#FFFFFF' : '#94A3B8', 'transparent', 0);
            if (tb.id === 'pass' && unclaimedPass > 0 && !active) {
                g.drawRect(tb.x + tb.w - 7, 204, 4, 4, VISOR_ORANGE);
            }
        }

        this._drawVisorPanel(g, 876, 201, 96, 32, { fillAlpha: 0.52, border: VISOR_WHITE, borderAlpha: 0.24, accentCol: '#FACC15', accentEdge: 'left' });
        UiIcons.drawCoin(g, 894, 217, 7.8);
        VfxDraw.drawText(g, `${p.arenaChips}`, 936, 209, 'bold 14.5px PingFang SC', '#FEF08A', 'transparent', 0);

        const clSp = this._ui.getSpring('armory_close');
        this._drawVisorPanel(g, 986, 200, 32, 32, {
            fillAlpha: clSp.hoverT > 0.1 ? 0.72 : 0.42,
            border: clSp.hoverT > 0.1 ? VISOR_ORANGE : VISOR_WHITE,
            borderAlpha: clSp.hoverT > 0.1 ? 0.9 : 0.24,
        });
        UiIcons.drawClose(g, 1002, 216, 7.5, VISOR_WHITE);

        if (this._armoryTab === 'pass') {
            this._drawSeasonPassTab(g);
        } else if (this._armoryTab === 'upgrades') {
            for (let i = 0; i < AFPS_UPGRADES.length; i++) {
                const u = AFPS_UPGRADES[i];
                const lvl = p.upgrades[u.id];
                const cost = getAfpsUpgradeCost(u.id, lvl);
                const canBuy = cost !== null && p.arenaChips >= cost;
                const x = 279 + i * 186;
                const btn = this._drawVisorButton(g, {
                    x,
                    y: 266,
                    w: 164,
                    h: 214,
                    fillAlpha: canBuy ? 0.56 : 0.36,
                    border: canBuy ? VISOR_ORANGE : VISOR_WHITE,
                    accentCol: u.color,
                    accentEdge: 'top',
                    active: this._ui.hoverId === `upg_${u.id}`,
                    spring: this._ui.getSpring(`upg_${u.id}`),
                });
                this._drawVisorPanel(g, btn.cx - 24, 294, 48, 48, { fillAlpha: 0.52, border: u.color, borderAlpha: 0.55 });
                this._drawUpgradeIcon(g, btn.cx, 318, u.id, u.color, 14);
                VfxDraw.drawText(g, locShort(loc, AFPS_EN_MAP, u.id, u.shortStat), btn.cx, 360, 'bold 17px PingFang SC', VISOR_WHITE, 'transparent', 0);
                this._drawVisorBar(g, btn.cx - 54, 396, 108, 7, lvl / u.maxLevel, lvl / u.maxLevel, u.maxLevel, u.color, 0.34);
                this._drawVisorPanel(g, btn.cx - 50, 424, 100, 30, {
                    fillAlpha: 0.55,
                    border: cost === null ? '#4ADE80' : canBuy ? VISOR_ORANGE : VISOR_WHITE,
                    borderAlpha: cost === null || canBuy ? 0.78 : 0.22,
                });
                if (cost === null) {
                    VfxDraw.drawText(g, 'MAX', btn.cx, 432, 'bold 13.5px PingFang SC', '#4ADE80', 'transparent', 0);
                } else {
                    UiIcons.drawCoin(g, btn.cx - 22, 439, 7, canBuy ? '#FACC15' : '#64748B', VISOR_SMOKE);
                    VfxDraw.drawText(g, `${cost}`, btn.cx + 10, 432, 'bold 14.5px PingFang SC', canBuy ? '#FEF08A' : '#94A3B8', 'transparent', 0);
                }
            }
        } else if (this._armoryTab === 'operators') {
            const ownedOps = Array.isArray(p.unlockedOperators) ? p.unlockedOperators : ['vanguard'];
            const eqOp = p.equippedOperator ?? 'vanguard';
            const opBadges: Record<AfpsOperatorId, string> = {
                vanguard: '-15% HOOK',
                phantom: '+15% SPD',
                titan: '+35 HP',
                technomancer: '+25% TECH',
                eclipse: '1.25× CRIT',
            };
            for (let i = 0; i < AFPS_OPERATORS.length; i++) {
                const op = AFPS_OPERATORS[i];
                const owned = ownedOps.includes(op.id);
                const equipped = eqOp === op.id;
                const canBuy = !owned && p.arenaChips >= op.cost;
                const x = 272 + i * 148;
                const btn = this._drawVisorButton(g, {
                    x,
                    y: 266,
                    w: 142,
                    h: 214,
                    fillAlpha: equipped ? 0.62 : 0.38,
                    border: equipped ? VISOR_ORANGE : canBuy ? '#FACC15' : VISOR_WHITE,
                    accentCol: equipped ? VISOR_ORANGE : op.color,
                    accentEdge: 'top',
                    active: equipped || this._ui.hoverId === `op_${op.id}`,
                    spring: this._ui.getSpring(`op_${op.id}`),
                });
                this._drawVisorPanel(g, btn.cx - 22, 288, 44, 44, { fillAlpha: 0.52, border: op.color, borderAlpha: 0.55 });
                if (op.id === 'vanguard') UiIcons.drawGrappleHook(g, btn.cx, 310, 12, op.color);
                else if (op.id === 'phantom') UiIcons.drawBolt(g, btn.cx, 310, 12, op.color);
                else if (op.id === 'titan') UiIcons.drawShield(g, btn.cx, 310, 12, op.color, VISOR_SMOKE);
                else if (op.id === 'eclipse') UiIcons.drawTarget(g, btn.cx, 310, 12, op.color);
                else UiIcons.drawCrown(g, btn.cx, 310, 12, op.color, VISOR_SMOKE);
                VfxDraw.drawText(g, loc === 'en' ? op.nameEn : op.name.split(' · ')[0], btn.cx, 344, 'bold 13.5px PingFang SC', VISOR_WHITE, 'transparent', 0);
                VfxDraw.drawText(g, op.roleTag, btn.cx, 366, 'bold 9.5px PingFang SC', op.color, 'transparent', 0);
                this._drawVisorPanel(g, btn.cx - 48, 386, 96, 24, { fillAlpha: 0.45, border: op.color, borderAlpha: 0.45 });
                VfxDraw.drawText(g, opBadges[op.id], btn.cx, 392, 'bold 10.5px PingFang SC', VISOR_WHITE, 'transparent', 0);
                this._drawVisorPanel(g, btn.cx - 48, 428, 96, 30, {
                    fillAlpha: 0.55,
                    border: equipped ? '#4ADE80' : owned ? VISOR_CYAN : canBuy ? VISOR_ORANGE : VISOR_WHITE,
                    borderAlpha: equipped || owned || canBuy ? 0.78 : 0.22,
                });
                if (equipped) {
                    VfxDraw.drawText(g, tLoc(loc, '已出战', 'ACTIVE'), btn.cx, 436, 'bold 12px PingFang SC', '#4ADE80', 'transparent', 0);
                } else if (owned) {
                    VfxDraw.drawText(g, tLoc(loc, '出战', 'DEPLOY'), btn.cx, 436, 'bold 12px PingFang SC', VISOR_CYAN, 'transparent', 0);
                } else {
                    UiIcons.drawCoin(g, btn.cx - 20, 443, 6.2, canBuy ? '#FACC15' : '#64748B', VISOR_SMOKE);
                    VfxDraw.drawText(g, `${op.cost}`, btn.cx + 10, 436, 'bold 12.5px PingFang SC', canBuy ? '#FEF08A' : '#94A3B8', 'transparent', 0);
                }
            }
        } else if (this._armoryTab === 'relics') {
            const unlocked = Array.isArray(p.unlockedRelics) ? p.unlockedRelics : ['zero_cd_hook'];
            const equipped = Array.isArray(p.equippedRelics) ? p.equippedRelics : ['zero_cd_hook'];
            for (let i = 0; i < AFPS_RELICS.length; i++) {
                const r = AFPS_RELICS[i];
                const col = i % 4;
                const row = Math.floor(i / 4);
                const x = 272 + col * 186;
                const y = 262 + row * 96;
                const owned = unlocked.includes(r.id);
                const slotIdx = equipped.indexOf(r.id);
                const isEq = slotIdx >= 0;
                const canBuy = !owned && p.arenaChips >= r.cost;
                this._drawVisorButton(g, {
                    x,
                    y,
                    w: 178,
                    h: 86,
                    fillAlpha: isEq ? 0.62 : 0.36,
                    border: isEq ? VISOR_ORANGE : canBuy ? '#FACC15' : VISOR_WHITE,
                    accentCol: isEq ? VISOR_ORANGE : r.color,
                    accentEdge: isEq ? 'left' : 'none',
                    active: isEq,
                    spring: this._ui.getSpring(`relic_${r.id}`),
                });
                VfxDraw.drawText(g, tLoc(loc, r.nameZh, r.nameEn), x + 12, y + 12, 'bold 12px PingFang SC', isEq ? VISOR_WHITE : r.color, 'transparent', 0, 'left');
                if (isEq) {
                    g.drawRect(x + 144, y + 10, 26, 16, VISOR_ORANGE);
                    VfxDraw.drawText(g, `S${slotIdx + 1}`, x + 157, y + 12, 'bold 10px PingFang SC', '#FFFFFF', 'transparent', 0);
                } else if (!owned) {
                    UiIcons.drawCoin(g, x + 136, y + 18, 6, canBuy ? '#FACC15' : '#64748B', VISOR_SMOKE);
                    VfxDraw.drawText(g, `${r.cost}`, x + 156, y + 12, 'bold 10.5px PingFang SC', canBuy ? '#FACC15' : '#64748B', 'transparent', 0);
                }
                this._drawVisorPanel(g, x + 12, y + 42, 154, 26, { fillAlpha: 0.45, border: r.color, borderAlpha: 0.4 });
                VfxDraw.drawText(g, tLoc(loc, r.shortTagZh, r.shortTagEn), x + 89, y + 48, 'bold 10.5px PingFang SC', VISOR_WHITE, 'transparent', 0);
            }
            this._drawVisorPanel(g, 272, 460, 736, 36, { fillAlpha: 0.44, border: VISOR_CYAN, borderAlpha: 0.45, accentCol: VISOR_CYAN, accentEdge: 'left' });
            UiIcons.drawBolt(g, 294, 478, 8, VISOR_CYAN);
            VfxDraw.drawText(g, `SLOTS ${equipped.length}/2`, 312, 471, 'bold 12px PingFang SC', VISOR_WHITE, 'transparent', 0, 'left');
        } else if (this._armoryTab === 'codex') {
            const mast = getCodexMastery(AFPS_CODEX, p.codexKills);
            const collected = Array.isArray(p.collectedIntel) ? p.collectedIntel : [];
            const trueUnlocked = isTrueEndingUnlocked('afps', p.bestRogueliteStage, collected);
            if (this._codexSubMode === 'bestiary') {
                for (let i = 0; i < AFPS_CODEX.length; i++) {
                    const c = AFPS_CODEX[i];
                    const col = i % 4;
                    const row = Math.floor(i / 4);
                    const x = 272 + col * 186;
                    const y = 262 + row * 96;
                    const kills = p.codexKills?.[c.id] ?? 0;
                    const known = kills > 0;
                    this._drawVisorPanel(g, x, y, 178, 86, {
                        fillAlpha: c.isBoss ? 0.56 : 0.38,
                        border: known ? c.color : VISOR_WHITE,
                        borderAlpha: known ? 0.68 : 0.18,
                        accentCol: c.color,
                        accentEdge: 'top',
                    });
                    VfxDraw.drawText(g, tLoc(loc, c.nameZh, c.nameEn), x + 89, y + 12, 'bold 11.5px PingFang SC', known ? VISOR_WHITE : '#94A3B8', 'transparent', 0);
                    UiIcons.drawTarget(g, x + 52, y + 40, 6.5, c.color);
                    VfxDraw.drawText(g, `${kills}`, x + 76, y + 34, 'bold 11px PingFang SC', c.color, 'transparent', 0);
                    VfxDraw.drawText(
                        g,
                        known ? tLoc(loc, c.roleZh, c.roleEn) : '---',
                        x + 122,
                        y + 34,
                        'bold 10px PingFang SC',
                        '#CBD5E1',
                        'transparent',
                        0
                    );
                    VfxDraw.drawText(
                        g,
                        known ? tLoc(loc, c.weaknessZh, c.weaknessEn).slice(0, 14) : 'LOCKED',
                        x + 89,
                        y + 60,
                        '9.5px PingFang SC',
                        known ? '#E2E8F0' : '#64748B',
                        'transparent',
                        0
                    );
                }
            } else {
                for (let i = 0; i < AFPS_INTEL_TAPES.length; i++) {
                    const tSpec = AFPS_INTEL_TAPES[i];
                    const col = i % 3;
                    const row = Math.floor(i / 3);
                    const x = 272 + col * 248;
                    const y = 262 + row * 96;
                    const has = collected.includes(tSpec.id);
                    this._drawVisorPanel(g, x, y, 240, 86, {
                        fillAlpha: has ? 0.54 : 0.32,
                        border: has ? tSpec.color : VISOR_WHITE,
                        borderAlpha: has ? 0.72 : 0.16,
                        accentCol: has ? tSpec.color : '#475569',
                        accentEdge: 'left',
                    });
                    VfxDraw.drawText(
                        g,
                        `${tSpec.code} · ${has ? tLoc(loc, tSpec.titleZh, tSpec.titleEn) : 'LOCKED'}`,
                        x + 122,
                        y + 14,
                        'bold 11px PingFang SC',
                        has ? tSpec.color : '#64748B',
                        'transparent',
                        0
                    );
                    VfxDraw.drawText(
                        g,
                        has ? tLoc(loc, tSpec.summaryZh, tSpec.summaryEn).slice(0, 20) : `R${tSpec.stageIdx + 1}`,
                        x + 122,
                        y + 40,
                        '10px PingFang SC',
                        has ? '#E2E8F0' : '#475569',
                        'transparent',
                        0
                    );
                    if (has) {
                        UiIcons.drawStar(g, x + 220, y + 66, 6, true, VISOR_SMOKE, '#4ADE80');
                    } else {
                        UiIcons.drawLock(g, x + 220, y + 66, 6.5, '#64748B');
                    }
                }
            }
            this._drawVisorButton(g, {
                x: 272,
                y: 460,
                w: 224,
                h: 36,
                border: VISOR_CYAN,
                accentCol: VISOR_CYAN,
                accentEdge: 'left',
                spring: this._ui.getSpring('codex_toggle'),
            });
            UiIcons.drawFlag(g, 294, 478, 7.5, VISOR_CYAN);
            VfxDraw.drawText(
                g,
                this._codexSubMode === 'bestiary' ? `INTEL ${collected.length}/6` : `CODEX ${mast.pct}%`,
                394,
                471,
                'bold 11.5px PingFang SC',
                VISOR_WHITE,
                'transparent',
                0
            );
            VfxDraw.drawText(
                g,
                `${collected.length}/6 · ${mast.pct}%`,
                622,
                471,
                'bold 11.5px PingFang SC',
                p.trueEndingCleared ? '#FACC15' : '#CBD5E1',
                'transparent',
                0
            );
            this._drawVisorButton(g, {
                x: 748,
                y: 460,
                w: 260,
                h: 36,
                fill: trueUnlocked ? VISOR_ORANGE : VISOR_SMOKE,
                solid: trueUnlocked,
                border: trueUnlocked ? VISOR_WHITE : '#475569',
                active: trueUnlocked,
                spring: this._ui.getSpring('codex_true_end'),
            });
            if (trueUnlocked) {
                UiIcons.drawPlay(g, 774, 478, 7.5, '#FFFFFF', VISOR_ORANGE);
            } else {
                UiIcons.drawLock(g, 774, 478, 7.5, '#64748B');
            }
            VfxDraw.drawText(
                g,
                trueUnlocked ? tLoc(loc, '日蚀圣殿 R7', 'ECLIPSE R7') : '3 INTEL / R6',
                888,
                471,
                'bold 11.5px PingFang SC',
                trueUnlocked ? '#FFFFFF' : '#64748B',
                'transparent',
                0
            );
        } else if (this._armoryTab === 'custom') {
            const c = this._customCfg;
            const code = encodeCustomCode(c);
            const specLabels = [tLoc(loc, '标准', 'STD'), tLoc(loc, '低重力', 'LOW-G'), tLoc(loc, '空战', 'AIR')];
            const tiles = [
                { key: 'hp', title: tLoc(loc, '敌军血量', 'ENEMY HP'), val: `${Math.round(CUSTOM_HP_MULTS[c.enemyHpTier] * 100)}%`, col: VISOR_ORANGE },
                { key: 'dmg', title: tLoc(loc, '玩家伤害', 'PLAYER DMG'), val: `${Math.round(CUSTOM_DMG_MULTS[c.playerDmgTier] * 100)}%`, col: '#FACC15' },
                { key: 'spd', title: tLoc(loc, '移速倍率', 'SPEED'), val: `${Math.round(CUSTOM_SPD_MULTS[c.speedTier] * 100)}%`, col: VISOR_CYAN },
                { key: 'spec', title: tLoc(loc, '物理协议', 'RULE'), val: specLabels[c.specialMode], col: '#C084FC' },
                { key: 'boss', title: tLoc(loc, '全层首领', 'ALL-BOSS'), val: c.bossEveryStage ? 'ON' : 'OFF', col: VISOR_ORANGE },
                { key: 'branchc', title: tLoc(loc, '锁定C支', 'BRANCH C'), val: c.lockBranchC ? 'ON' : 'OFF', col: VISOR_CYAN },
            ];
            for (let i = 0; i < tiles.length; i++) {
                const tl = tiles[i];
                const col = i % 3;
                const row = Math.floor(i / 3);
                const x = 274 + col * 246;
                const y = 262 + row * 80;
                this._drawVisorButton(g, {
                    x,
                    y,
                    w: 236,
                    h: 70,
                    fillAlpha: 0.44,
                    border: tl.col,
                    accentCol: tl.col,
                    accentEdge: 'left',
                    active: true,
                    spring: this._ui.getSpring(`cust_${tl.key}`),
                });
                VfxDraw.drawText(g, tl.title, x + 118, y + 12, 'bold 11px PingFang SC', '#94A3B8', 'transparent', 0);
                VfxDraw.drawText(g, tl.val, x + 118, y + 36, 'bold 16px PingFang SC', tl.col, 'transparent', 0);
            }
            this._drawVisorButton(g, { x: 274, y: 434, w: 126, h: 48, spring: this._ui.getSpring('cust_rand') });
            UiIcons.drawReset(g, 298, 458, 8, VISOR_WHITE);
            VfxDraw.drawText(g, tLoc(loc, '随机', 'RAND'), 350, 451, 'bold 12px PingFang SC', VISOR_WHITE, 'transparent', 0);

            this._drawVisorButton(g, { x: 410, y: 434, w: 150, h: 48, border: VISOR_CYAN, spring: this._ui.getSpring('cust_copy') });
            VfxDraw.drawText(g, this._customToast || code.slice(0, 14), 485, 444, 'bold 10px PingFang SC', VISOR_CYAN, 'transparent', 0);
            VfxDraw.drawText(g, tLoc(loc, '复制码', 'COPY'), 485, 463, 'bold 10px PingFang SC', '#CBD5E1', 'transparent', 0);

            this._drawVisorButton(g, { x: 570, y: 434, w: 150, h: 48, border: '#C084FC', spring: this._ui.getSpring('cust_import') });
            VfxDraw.drawText(g, tLoc(loc, '导入码', 'IMPORT'), 645, 451, 'bold 11.5px PingFang SC', '#E9D5FF', 'transparent', 0);

            this._drawVisorButton(g, { x: 732, y: 434, w: 274, h: 48, fill: VISOR_ORANGE, solid: true, active: true, spring: this._ui.getSpring('cust_launch') });
            UiIcons.drawPlay(g, 818, 458, 9, '#FFFFFF', VISOR_ORANGE);
            VfxDraw.drawText(g, tLoc(loc, '启动沙盒', 'LAUNCH LAB'), 884, 450, 'bold 13.5px PingFang SC', '#FFFFFF', 'transparent', 0);
        } else if (this._armoryTab === 'branches') {
            const wepLbl: Record<FpsWeaponId, string> = {
                rifle: tLoc(loc, '步枪', 'RIFLE'),
                smg: tLoc(loc, '冲锋', 'SMG'),
                shotgun: tLoc(loc, '霰弹', 'SHOTGUN'),
                sniper: tLoc(loc, '狙击', 'SNIPER'),
                launcher: tLoc(loc, '炮塔', 'LAUNCH'),
                railgun: tLoc(loc, '轨炮', 'RAILGUN'),
            };
            for (let i = 0; i < FPS_WEAPON_ORDER.length; i++) {
                const wid = FPS_WEAPON_ORDER[i];
                const rawSlot = p.weaponBranches?.[wid];
                const slot: FpsBranchSlot = rawSlot === 'C' ? 'C' : rawSlot === 'B' ? 'B' : 'A';
                const bSpec = FPS_WEAPON_BRANCHES[wid][slot];
                const col = i % 3;
                const row = Math.floor(i / 3);
                const x = 276 + col * 246;
                const y = 266 + row * 112;
                const btn = this._drawVisorButton(g, {
                    x,
                    y,
                    w: 234,
                    h: 98,
                    fillAlpha: slot !== 'A' ? 0.58 : 0.38,
                    border: slot !== 'A' ? bSpec.accentColor : VISOR_WHITE,
                    accentCol: bSpec.accentColor,
                    accentEdge: 'left',
                    active: slot !== 'A' || this._ui.hoverId === `br_${wid}`,
                    spring: this._ui.getSpring(`br_${wid}`),
                });
                this._drawWeaponSlotIcon(g, x + 26, y + 24, wid, 9);
                VfxDraw.drawText(g, `${i + 1} · ${wepLbl[wid]}`, x + 44, y + 16, 'bold 11px PingFang SC', '#94A3B8', 'transparent', 0, 'left');
                this._drawVisorPanel(g, x + 178, y + 10, 44, 20, { fillAlpha: 0.6, border: bSpec.accentColor, borderAlpha: 0.8 });
                VfxDraw.drawText(g, slot, x + 200, y + 14, 'bold 11px PingFang SC', bSpec.accentColor, 'transparent', 0);
                VfxDraw.drawText(g, locName(loc, AFPS_EN_MAP, bSpec.id, bSpec.name), btn.cx, y + 44, 'bold 14.5px PingFang SC', VISOR_WHITE, 'transparent', 0);
                VfxDraw.drawText(g, locShort(loc, AFPS_EN_MAP, bSpec.id, bSpec.shortTag), btn.cx, y + 70, 'bold 10.5px PingFang SC', bSpec.accentColor, 'transparent', 0);
            }
        } else if (this._armoryTab === 'skins') {
            const ownedList = Array.isArray(p.unlockedSkins) ? p.unlockedSkins : ['standard'];
            for (let i = 0; i < AFPS_SKINS.length; i++) {
                const sk = AFPS_SKINS[i];
                const owned = ownedList.includes(sk.id);
                const equipped = (p.equippedSkin ?? 'standard') === sk.id;
                const canBuy = !owned && p.arenaChips >= sk.cost;
                const x = 276 + i * 148;
                const btn = this._drawVisorButton(g, {
                    x,
                    y: 266,
                    w: 138,
                    h: 214,
                    fillAlpha: equipped ? 0.6 : 0.38,
                    border: equipped ? VISOR_ORANGE : canBuy ? '#FACC15' : VISOR_WHITE,
                    accentCol: sk.accentHex,
                    accentEdge: 'top',
                    active: equipped || this._ui.hoverId === `skin_${sk.id}`,
                    spring: this._ui.getSpring(`skin_${sk.id}`),
                });
                g.drawRect(btn.cx - 44, 296, 88, 48, sk.bodyHex, sk.accentHex, 1.4);
                g.drawRect(btn.cx - 44, 338, 88, 6, sk.accentHex);
                UiIcons.drawDualGuns(g, btn.cx, 318, 12);
                VfxDraw.drawText(g, locName(loc, AFPS_EN_MAP, sk.id, sk.name), btn.cx, 364, 'bold 13.5px PingFang SC', VISOR_WHITE, 'transparent', 0);
                VfxDraw.drawText(g, locShort(loc, AFPS_EN_MAP, sk.id, sk.shortTag), btn.cx, 386, 'bold 10px PingFang SC', sk.accentHex, 'transparent', 0);
                this._drawVisorPanel(g, btn.cx - 46, 424, 92, 30, {
                    fillAlpha: 0.55,
                    border: equipped ? '#4ADE80' : owned ? VISOR_CYAN : canBuy ? VISOR_ORANGE : VISOR_WHITE,
                    borderAlpha: equipped || owned || canBuy ? 0.78 : 0.22,
                });
                if (equipped) {
                    VfxDraw.drawText(g, tLoc(loc, '已装备', 'ACTIVE'), btn.cx, 432, 'bold 11.5px PingFang SC', '#4ADE80', 'transparent', 0);
                } else if (owned) {
                    VfxDraw.drawText(g, tLoc(loc, '装备', 'EQUIP'), btn.cx, 432, 'bold 11.5px PingFang SC', VISOR_CYAN, 'transparent', 0);
                } else {
                    UiIcons.drawCoin(g, btn.cx - 20, 439, 6.5, canBuy ? '#FACC15' : '#64748B', VISOR_SMOKE);
                    VfxDraw.drawText(g, `${sk.cost}`, btn.cx + 10, 432, 'bold 12.5px PingFang SC', canBuy ? '#FEF08A' : '#94A3B8', 'transparent', 0);
                }
            }
        } else if (this._armoryTab === 'ranks') {
            const endRows = LeaderboardStore.getBoard(this.platform, 'afps_endless');
            const rightIsWeekly = this._rankRightBoard === 'weekly';
            const rightId: 'afps_weekly' | 'afps_gauntlet' = rightIsWeekly ? 'afps_weekly' : 'afps_gauntlet';
            const rightRows = LeaderboardStore.getBoard(this.platform, rightId);
            const boards: Array<{ title: string; boardId: 'afps_endless' | 'afps_gauntlet' | 'afps_weekly'; x: number; col: string; rows: typeof endRows }> = [
                { title: tLoc(loc, '无限塔 TOP 5', 'TOWER TOP 5'), boardId: 'afps_endless', x: 274, col: VISOR_ORANGE, rows: endRows },
                {
                    title: rightIsWeekly ? tLoc(loc, '周赛杯 TOP 5 ⇄', 'WEEKLY TOP 5 ⇄') : tLoc(loc, '极速试炼 ⇄', 'TRIAL TOP 5 ⇄'),
                    boardId: rightId,
                    x: 646,
                    col: rightIsWeekly ? VISOR_CYAN : '#FACC15',
                    rows: rightRows,
                },
            ];
            for (const bd of boards) {
                this._drawVisorPanel(g, bd.x, 260, 360, 186, {
                    fillAlpha: 0.44,
                    border: VISOR_WHITE,
                    borderAlpha: 0.24,
                    accentCol: bd.col,
                    accentEdge: 'top',
                });
                VfxDraw.drawText(g, bd.title, bd.x + 180, 270, 'bold 12.5px PingFang SC', bd.col, 'transparent', 0);
                for (let ri = 0; ri < bd.rows.length; ri++) {
                    const row = bd.rows[ri];
                    const ry = 296 + ri * 28;
                    if (row.isPlayer) {
                        VfxDraw.withAlpha(g, 0.3, () => g.drawRect(bd.x + 10, ry - 2, 340, 23, VISOR_CYAN));
                    }
                    VfxDraw.drawText(g, `#${ri + 1}`, bd.x + 28, ry + 2, 'bold 11.5px PingFang SC', ri === 0 ? '#FACC15' : '#94A3B8', 'transparent', 0);
                    VfxDraw.drawText(g, row.name, bd.x + 112, ry + 2, 'bold 11.5px PingFang SC', row.isPlayer ? '#4ADE80' : '#E2E8F0', 'transparent', 0);
                    VfxDraw.drawText(g, row.meta, bd.x + 228, ry + 3, '10px PingFang SC', '#94A3B8', 'transparent', 0);
                    VfxDraw.drawText(g, LeaderboardStore.formatScore(bd.boardId, row.score, loc), bd.x + 318, ry + 2, 'bold 12px PingFang SC', bd.col, 'transparent', 0);
                }
            }
            this._drawVisorPanel(g, 274, 458, 732, 38, { fillAlpha: 0.44, border: VISOR_WHITE, borderAlpha: 0.22, accentCol: '#4ADE80', accentEdge: 'left' });
            UiIcons.drawCrown(g, 304, 477, 8, '#FACC15', VISOR_SMOKE);
            VfxDraw.drawText(g, `${unlockedAchCount}/${AFPS_ACHIEVEMENTS.length}`, 338, 470, 'bold 12px PingFang SC', VISOR_WHITE, 'transparent', 0);
            UiIcons.drawTarget(g, 430, 477, 8, VISOR_ORANGE);
            VfxDraw.drawText(g, `${p.totalElims}`, 464, 470, 'bold 12px PingFang SC', VISOR_WHITE, 'transparent', 0);
            VfxDraw.drawText(g, this._commercialPrefs.lastCloudSyncIso, 988, 470, 'bold 11px PingFang SC', '#94A3B8', 'transparent', 0, 'right');
        } else {
            const st = this._settings;
            const kb = KEYBIND_PRESETS[this._commercialPrefs.keybindPreset] ?? KEYBIND_PRESETS.standard;
            const shakePct = Math.round(st.shakeScale * 100);
            const cards: Array<{ key: string; title: string; value: string; col: string }> = [
                { key: 'lang', title: tLoc(loc, '语言', 'LANG'), value: loc === 'en' ? 'EN' : '中文', col: VISOR_CYAN },
                { key: 'keybind', title: tLoc(loc, '键位', 'KEYS'), value: loc === 'en' ? kb.labelEn : kb.labelZh, col: '#FACC15' },
                { key: 'sens', title: tLoc(loc, '灵敏度', 'SENS'), value: `${st.mouseSens.toFixed(1)}×`, col: VISOR_CYAN },
                { key: 'fov', title: 'FOV', value: `${BASE_FOV + st.fovOffset}°`, col: VISOR_ORANGE },
                { key: 'shake', title: tLoc(loc, '震动', 'SHAKE'), value: shakePct === 0 ? 'OFF' : `${shakePct}%`, col: VISOR_ORANGE_HI },
                { key: 'rumble', title: tLoc(loc, '手柄', 'HAPTIC'), value: st.rumbleEnabled ? 'ON' : 'OFF', col: '#4ADE80' },
                { key: 'ghost', title: tLoc(loc, '幽灵', 'GHOST'), value: st.ghostEnabled ? 'ON' : 'OFF', col: VISOR_CYAN },
                { key: 'fps', title: 'GFX · FPS', value: `${st.gfxQuality === 'high' ? 'HI' : 'MD'} · ${st.showFps ? 'ON' : 'OFF'}`, col: '#F472B6' },
            ];
            for (let i = 0; i < cards.length; i++) {
                const c = cards[i];
                const col = i % 4;
                const row = Math.floor(i / 4);
                const x = 272 + col * 186;
                const y = 266 + row * 112;
                const btn = this._drawVisorButton(g, {
                    x,
                    y,
                    w: 178,
                    h: 98,
                    fillAlpha: 0.44,
                    border: c.col,
                    accentCol: c.col,
                    accentEdge: 'top',
                    active: this._ui.hoverId === `set_${c.key}`,
                    spring: this._ui.getSpring(`set_${c.key}`),
                });
                VfxDraw.drawText(g, c.title, btn.cx, y + 18, 'bold 12px PingFang SC', '#94A3B8', 'transparent', 0);
                VfxDraw.drawText(g, c.value, btn.cx, y + 48, 'bold 18px PingFang SC', c.col, 'transparent', 0);
            }
        }
        g.restore();
    }

    /** Compact line-wrapper for commercial 5-part Mod Draft description trough (handles EN words & ZH text cleanly). */
    private _wrapCardDesc(text: string, maxChars: number, maxLines = 3): string[] {
        const clean = text.trim();
        if (!clean) return [];
        const hasSpaces = clean.includes(' ');
        const lines: string[] = [];
        if (hasSpaces) {
            const words = clean.split(/\s+/);
            let cur = '';
            for (let i = 0; i < words.length; i++) {
                const w = words[i];
                const next = cur ? `${cur} ${w}` : w;
                if (next.length <= maxChars || !cur) {
                    cur = next;
                } else {
                    lines.push(cur);
                    cur = w;
                    if (lines.length >= maxLines - 1) {
                        const rem = [cur, ...words.slice(i + 1)].join(' ');
                        lines.push(rem.length > maxChars ? `${rem.slice(0, maxChars - 2)}..` : rem);
                        return lines;
                    }
                }
            }
            if (cur) lines.push(cur);
            return lines.slice(0, maxLines);
        }
        for (let i = 0; i < clean.length && lines.length < maxLines; i += maxChars) {
            let chunk = clean.slice(i, i + maxChars);
            if (lines.length === maxLines - 1 && i + maxChars < clean.length) {
                chunk = `${chunk.slice(0, Math.max(1, maxChars - 1))}…`;
            }
            lines.push(chunk);
        }
        return lines;
    }

    private _drawModDraftModal(g: Laya.Graphics): void {
        const draft = this._model.pendingModDraft;
        if (!draft) return;
        const s = easeOutBack(this._modalAnim);
        VfxDraw.withAlpha(g, 0.72 * Math.min(1, this._modalAnim * 2), () => g.drawRect(0, 0, W, H, '#050A16'));
        g.save();
        g.translate(W * 0.5 * (1 - s), H * 0.5 * (1 - s));
        g.scale(s, s);

        const locM = this._commercialPrefs.locale;
        const m = this._model;
        const isFloorRun = m.mode === 'endless' || m.mode === 'weekly_cup' || m.mode === 'custom';
        const badgeTxt = isFloorRun ? `F${m.endlessFloor}` : `R${m.stageIndex + 1}`;
        const badgeW = badgeTxt.length >= 3 ? 50 : 42;
        g.drawRect(W * 0.5 - 78 - badgeW, 108, badgeW, 26, VISOR_ORANGE);
        VfxDraw.drawCrispText(g, badgeTxt, W * 0.5 - 78 - badgeW * 0.5, 114, 'bold 13.5px PingFang SC', '#FFFFFF', 'center', 0.65);
        VfxDraw.drawCrispText(g, tLoc(locM, '战术模组', 'TACTICAL MODS'), W * 0.5 + 22, 106, 'bold 26px PingFang SC', VISOR_WHITE, 'center', 0.85);

        for (let i = 0; i < draft.length; i++) {
            const mod = draft[i];
            const cur = this._model.getModStacks(mod.id);
            // Detect whether picking this mod completes an uncompleted AFPS_SYNERGIES pair!
            let completingSyn: (typeof AFPS_SYNERGIES)[number] | null = null;
            if (cur === 0) {
                for (let si = 0; si < AFPS_SYNERGIES.length; si++) {
                    const syn = AFPS_SYNERGIES[si];
                    if (
                        (syn.requires[0] === mod.id && m.getModStacks(syn.requires[1]) > 0) ||
                        (syn.requires[1] === mod.id && m.getModStacks(syn.requires[0]) > 0)
                    ) {
                        completingSyn = syn;
                        break;
                    }
                }
            }
            const rarity: UiRarityTier = completingSyn ? 'legendary' : mod.maxStacks === 1 || cur > 0 ? 'epic' : 'rare';
            const accentCol = completingSyn ? '#FACC15' : mod.color;
            const sp = this._ui.getSpring(`mod_${i}`);
            const isHover = this._ui.hoverId === `mod_${i}`;
            const scale = 1 + sp.hoverT * 0.025 - sp.pressT * 0.03 + Math.sin(sp.popT * Math.PI) * 0.04;
            const baseW = 248;
            const baseH = 336;
            const baseX = W * 0.5 - 396 + i * 272;
            const baseY = 176;
            const sw = baseW * scale;
            const sh = baseH * scale;
            const bx = baseX + (baseW - sw) * 0.5;
            const by = baseY + (baseH - sh) * 0.5 + sp.pressT * 2;
            const cx = bx + sw * 0.5;

            // 5-Part Commercial Rarity Card Frame (legendary holographic gold for Synergy unlock!)
            UiKit.drawRarityFrame(g, bx, by, sw, sh, rarity, this._time, { cut: 10, selected: isHover, fillAlpha: 0.91 });

            // Part 1: Top Synergy Unlock OR Archetype Ribbon
            const ribX = bx + 12;
            const ribY = by + 11;
            const ribW = sw - 24;
            const ribH = 22;
            if (completingSyn) {
                const synName = locName(locM, AFPS_EN_MAP, completingSyn.id, completingSyn.name);
                const synLabel = locM === 'en' ? `* SYNERGY: ${synName}` : `✦ 协同解锁: ${synName}`;
                VfxDraw.withAlpha(g, 0.94, () => g.drawPath(ribX, ribY, chamferPath(ribW, ribH, 5, 2, 5, 2), { fillStyle: '#FACC15' }));
                VfxDraw.drawCrispText(g, synLabel, cx, ribY + 4, 'bold 11px PingFang SC', '#0B1120', 'center', 0.25);
            } else {
                const archLabel =
                    mod.archetype === 'mobility'
                        ? tLoc(locM, '机动协同模组', 'MOBILITY MOD')
                        : mod.archetype === 'weapon'
                          ? tLoc(locM, '火力强化模组', 'WEAPON MOD')
                          : tLoc(locM, '战术反制模组', 'TACTICAL MOD');
                VfxDraw.withAlpha(g, 0.28, () =>
                    g.drawPath(ribX, ribY, chamferPath(ribW, ribH, 5, 2, 5, 2), { fillStyle: mod.color }, { strokeStyle: mod.color, lineWidth: 1 })
                );
                VfxDraw.drawCrispText(g, archLabel, cx, ribY + 4, 'bold 10.5px PingFang SC', mod.color, 'center', 0.75);
            }

            // Part 2: Recessed Enamel Icon Well + Name + Stack Pips
            const iconY = by + 44;
            this._drawVisorPanel(g, cx - 28, iconY, 56, 56, {
                fill: '#070C18',
                fillAlpha: 0.88,
                border: accentCol,
                borderAlpha: 0.8,
            });
            this._drawArchetypeIcon(g, cx, iconY + 28, mod.archetype, accentCol, 18);

            VfxDraw.drawCrispText(g, locName(locM, AFPS_EN_MAP, mod.id, mod.name), cx, by + 112, 'bold 17.5px PingFang SC', VISOR_WHITE, 'center', 0.85);

            const cellSpan = mod.maxStacks * 22;
            this._drawVisorBar(g, cx - cellSpan * 0.5, by + 140, cellSpan, 6, cur / mod.maxStacks, cur / mod.maxStacks, mod.maxStacks, '#FACC15', 0.42);

            // Part 3: Stat Highlight Pill
            const statY = by + 158;
            this._drawVisorPanel(g, bx + 16, statY, sw - 32, 32, {
                fill: '#0A1326',
                fillAlpha: 0.82,
                border: accentCol,
                borderAlpha: 0.68,
                accentCol,
                accentEdge: 'left',
            });
            VfxDraw.drawCrispText(g, locShort(locM, AFPS_EN_MAP, mod.id, mod.shortStat), cx + 2, statY + 8, 'bold 13.5px PingFang SC', accentCol, 'center', 0.8);

            // Part 4: Dark Recessed Description Trough with Crisp Wrapped Text
            const descY = by + 200;
            const descH = 74;
            const descW = sw - 32;
            VfxDraw.withAlpha(g, 0.88, () =>
                g.drawPath(bx + 16, descY, chamferPath(descW, descH, 6, 2, 6, 2), { fillStyle: '#060B18' }, { strokeStyle: '#283858', lineWidth: 1 })
            );
            const rawDesc = locDesc(locM, AFPS_EN_MAP, mod.id, mod.desc);
            const wrapped = this._wrapCardDesc(rawDesc, locM === 'en' ? 28 : 14, 3);
            const lineH = 18;
            const startLineY = descY + Math.max(10, (descH - wrapped.length * lineH) * 0.5);
            for (let li = 0; li < wrapped.length; li++) {
                VfxDraw.drawCrispText(g, wrapped[li], cx, startLineY + li * lineH, '11.5px PingFang SC', '#CBD5E1', 'center', 0.75);
            }

            // Part 5: Bottom CTA Select Bar
            const ctaY = by + sh - 46;
            const ctaW = sw - 32;
            const ctaH = 32;
            const ctaFill = completingSyn ? '#FACC15' : isHover ? accentCol : '#13203A';
            const ctaTextCol = completingSyn || isHover ? '#090F1E' : VISOR_WHITE;
            const ctaLabel = completingSyn
                ? tLoc(locM, `[${i + 1}] 激活协同!`, `[${i + 1}] UNLOCK SYNERGY!`)
                : tLoc(locM, `[${i + 1}] 装配模组`, `[${i + 1}] EQUIP MOD`);
            VfxDraw.withAlpha(g, completingSyn || isHover ? 0.96 : 0.84, () =>
                g.drawPath(
                    bx + 16,
                    ctaY,
                    chamferPath(ctaW, ctaH, 6, 2, 6, 2),
                    { fillStyle: ctaFill },
                    { strokeStyle: accentCol, lineWidth: 1.4 }
                )
            );
            VfxDraw.drawCrispText(g, ctaLabel, cx, ctaY + 8, 'bold 12.5px PingFang SC', ctaTextCol, 'center', completingSyn || isHover ? 0.2 : 0.75);
        }
        g.restore();
    }

    private _drawPauseModal(g: Laya.Graphics): void {
        const s = easeOutBack(this._modalAnim);
        VfxDraw.withAlpha(g, 0.58, () => g.drawRect(0, 0, W, H, '#050A16'));
        g.save();
        g.translate(W * 0.5 * (1 - s), H * 0.5 * (1 - s));
        g.scale(s, s);
        this._drawVisorPanel(g, W * 0.5 - 160, H * 0.5 - 82, 320, 164, {
            fill: VISOR_SMOKE,
            fillAlpha: 0.88,
            border: VISOR_WHITE,
            borderAlpha: 0.28,
            accentCol: VISOR_ORANGE,
            accentEdge: 'top',
        });
        UiIcons.drawPause(g, W * 0.5, H * 0.5 - 46, 12, VISOR_WHITE);

        const rBtn = this._drawVisorButton(g, {
            x: W * 0.5 - 122,
            y: H * 0.5 - 12,
            w: 68,
            h: 56,
            fill: VISOR_ORANGE,
            solid: true,
            active: true,
            spring: this._ui.getSpring('p_resume'),
        });
        UiIcons.drawPlay(g, rBtn.cx + 2, rBtn.cy, 13 * rBtn.scale, '#FFFFFF', VISOR_ORANGE);

        const reBtn = this._drawVisorButton(g, {
            x: W * 0.5 - 34,
            y: H * 0.5 - 12,
            w: 68,
            h: 56,
            border: VISOR_CYAN,
            spring: this._ui.getSpring('p_restart'),
        });
        UiIcons.drawReset(g, reBtn.cx, reBtn.cy, 13 * reBtn.scale, VISOR_WHITE);

        const homeBtn = this._drawVisorButton(g, {
            x: W * 0.5 + 54,
            y: H * 0.5 - 12,
            w: 68,
            h: 56,
            border: VISOR_WHITE,
            spring: this._ui.getSpring('p_home'),
        });
        UiIcons.drawHome(g, homeBtn.cx, homeBtn.cy, 13 * homeBtn.scale, VISOR_WHITE);
        g.restore();
    }

    private _drawResultModal(g: Laya.Graphics): void {
        const m = this._model;
        const s = easeOutBack(this._modalAnim);
        VfxDraw.withAlpha(g, 0.64, () => g.drawRect(0, 0, W, H, '#050A16'));
        g.save();
        g.translate(W * 0.5 * (1 - s), H * 0.5 * (1 - s));
        g.scale(s, s);
        const won = m.winner === 'blue';
        this._drawVisorPanel(g, W * 0.5 - 264, 150, 528, 406, {
            fill: VISOR_SMOKE,
            fillAlpha: 0.9,
            border: VISOR_WHITE,
            borderAlpha: 0.28,
            accentCol: won ? VISOR_CYAN : VISOR_ORANGE,
            accentEdge: 'top',
        });

        const locRes = this._commercialPrefs.locale;
        let headline = won ? tLoc(locRes, '全关制霸', 'CLEARED') : tLoc(locRes, '挑战中断', 'ENDED');
        let stat1Val = `${m.playerKills}`;
        let stat2Val = `${m.stageIndex + 1}/6`;
        let stat1Icon: 'target' | 'clock' = 'target';
        let stat2Icon: 'flag' | 'bolt' = 'flag';
        let stampText: string = m.bestStyleRank;
        let stampCol = resolveStyleRank(m.stylePoints).color;

        if (m.mode === 'gauntlet' || m.mode === 'daily_gauntlet') {
            headline = this._newGauntletRecord ? tLoc(locRes, '新纪录', 'NEW PB') : tLoc(locRes, '冲线完成', 'FINISH');
            stat1Val = `${m.gauntletElapsedSec.toFixed(2)}s`;
            stat1Icon = 'clock';
            const bestSec = m.mode === 'daily_gauntlet' ? this._profile.dailyBestSec?.[m.dailyDateKey] : this._profile.bestGauntletSec;
            stat2Val = `${bestSec?.toFixed(2) ?? '--'}s`;
            stat2Icon = 'bolt';
            stampText = m.gauntletMedal === 'platinum' ? 'PLAT' : m.gauntletMedal === 'gold' ? 'GOLD' : m.gauntletMedal === 'silver' ? 'SILV' : 'BRNZ';
            stampCol = m.gauntletMedal === 'platinum' ? VISOR_CYAN : m.gauntletMedal === 'gold' ? '#FACC15' : '#CBD5E1';
        } else if (m.mode === 'weekly_cup' && m.weeklyCup) {
            const mInfo = formatWeeklyMedalLabel(m.weeklyMedal, locRes);
            headline = m.weeklyWeekKey;
            stat1Val = `${m.weeklyScore}`;
            stat2Val = `F${m.endlessFloor}`;
            stat2Icon = 'bolt';
            stampText = mInfo.label;
            stampCol = mInfo.color;
        } else if (m.mode === 'endless' || m.mode === 'custom') {
            headline = `FLOOR ${m.endlessFloor}`;
            stat1Val = `${m.playerKills}`;
            stat2Val = `F${m.endlessFloor}`;
            stampText = m.bestStyleRank;
            stampCol = VISOR_ORANGE;
        } else if (m.mode !== 'roguelite') {
            headline = won ? tLoc(locRes, '胜利', 'VICTORY') : m.winner === 'red' ? tLoc(locRes, '落败', 'DEFEAT') : tLoc(locRes, '平局', 'DRAW');
            stat1Val = `${m.blueScore}:${m.redScore}`;
            stat2Val = `${m.playerKills}`;
            stat2Icon = 'bolt';
        }

        VfxDraw.drawText(g, headline, W * 0.5 - 228, 192, 'bold 34px PingFang SC', won ? VISOR_WHITE : '#FCA5A5', 'transparent', 0, 'left');

        // Crisp Square Rank Stamp
        this._drawVisorPanel(g, W * 0.5 + 148, 180, 82, 74, { fillAlpha: 0.62, border: stampCol, borderAlpha: 0.85, accentCol: stampCol, accentEdge: 'left' });
        VfxDraw.drawText(g, stampText, W * 0.5 + 190, 202, `bold ${stampText.length > 2 ? 19 : 30}px PingFang SC`, stampCol, 'transparent', 0);

        // 3 Minimal Icon+Number Stat Tiles
        const tileW = 142;
        const tileGap = 18;
        const tileX0 = W * 0.5 - (tileW * 3 + tileGap * 2) * 0.5;
        const tiles = [
            { val: stat1Val, col: VISOR_ORANGE_HI, kind: stat1Icon },
            { val: stat2Val, col: VISOR_CYAN, kind: stat2Icon },
            { val: `+${this._lastRewardChips}`, col: '#FDE047', kind: 'coin' as const },
        ];
        for (let i = 0; i < tiles.length; i++) {
            const t = tiles[i];
            const tx = tileX0 + i * (tileW + tileGap);
            const tcx = tx + tileW * 0.5;
            this._drawVisorPanel(g, tx, 294, tileW, 114, { fillAlpha: 0.46, border: VISOR_WHITE, borderAlpha: 0.22, accentCol: t.col, accentEdge: 'top' });
            if (t.kind === 'target') UiIcons.drawTarget(g, tcx, 334, 14, t.col);
            else if (t.kind === 'clock') UiIcons.drawClock(g, tcx, 334, 14, '#FACC15');
            else if (t.kind === 'flag') UiIcons.drawFlag(g, tcx, 334, 14, t.col);
            else if (t.kind === 'bolt') UiIcons.drawBolt(g, tcx, 334, 14, '#FACC15');
            else UiIcons.drawCoin(g, tcx, 334, 14);
            VfxDraw.drawText(g, t.val, tcx, 368, 'bold 24px PingFang SC', VISOR_WHITE, 'transparent', 0);
        }

        // Concise Telemetry Stat Badges (`PEAK DPS · CRIT% · MAX STREAK`)
        const snapR = m.dpsMeter.getSnapshot();
        this._drawVisorPanel(g, W * 0.5 - 231, 418, 462, 34, { fillAlpha: 0.44, border: VISOR_WHITE, borderAlpha: 0.2, accentCol: VISOR_CYAN, accentEdge: 'left' });
        UiIcons.drawBolt(g, W * 0.5 - 208, 435, 7.5, VISOR_ORANGE);
        VfxDraw.drawText(
            g,
            `${snapR.peakDps} DPS   ·   ${snapR.critRatePct}% CRIT   ·   ${this._multiKill.bestStreak}×`,
            W * 0.5 + 6,
            428,
            'bold 12px PingFang SC',
            '#E2E8F0',
            'transparent',
            0
        );

        const retryBtn = this._drawVisorButton(g, {
            x: W * 0.5 - 202,
            y: 466,
            w: 188,
            h: 58,
            fill: VISOR_ORANGE,
            solid: true,
            active: true,
            spring: this._ui.getSpring('res_retry'),
        });
        UiIcons.drawReset(g, retryBtn.cx - 34, retryBtn.cy, 12, '#FFFFFF');
        VfxDraw.drawText(g, tLoc(locRes, '再战', 'RETRY'), retryBtn.cx + 16, retryBtn.cy - 10, 'bold 19px PingFang SC', '#FFFFFF', 'transparent', 0);

        const homeBtn = this._drawVisorButton(g, {
            x: W * 0.5 + 14,
            y: 466,
            w: 188,
            h: 58,
            border: VISOR_WHITE,
            spring: this._ui.getSpring('res_home'),
        });
        UiIcons.drawHome(g, homeBtn.cx - 34, homeBtn.cy, 12, VISOR_WHITE);
        VfxDraw.drawText(g, tLoc(locRes, '基地', 'BASE'), homeBtn.cx + 16, homeBtn.cy - 10, 'bold 19px PingFang SC', VISOR_WHITE, 'transparent', 0);
        g.restore();
    }

    private _drawSeasonPassTab(g: Laya.Graphics): void {
        const sp = this._getSeasonState();
        const loc = this._commercialPrefs.locale;
        const tInfo = getSeasonTier(sp.xp);
        const titleSpec = getSeasonTitleSpec(sp.equippedTitleId);
        const titleLabel = getSeasonTitleLabel(loc, sp.equippedTitleId);

        this._drawVisorPanel(g, 268, 246, 198, 36, { fillAlpha: 0.48, border: VISOR_CYAN, borderAlpha: 0.45, accentCol: VISOR_ORANGE, accentEdge: 'left' });
        VfxDraw.drawText(g, `${tLoc(loc, SEASON_NAME_ZH, SEASON_NAME_EN)} · LV.${tInfo.tier}`, 368, 250, 'bold 10.5px PingFang SC', VISOR_WHITE, 'transparent', 0);
        this._drawVisorBar(g, 280, 268, 126, 6, tInfo.progress01, tInfo.progress01, 1, VISOR_CYAN, 0.4);
        VfxDraw.drawText(g, `${tInfo.intoTierXp}/100`, 436, 265, 'bold 9.5px PingFang SC', VISOR_CYAN, 'transparent', 0);

        this._drawVisorButton(g, { x: 472, y: 249, w: 146, h: 30, border: titleSpec.color, accentCol: titleSpec.color, active: this._ui.hoverId === 'pass_title_cycle', spring: this._ui.getSpring('pass_title_cycle') });
        VfxDraw.drawText(g, titleLabel, 545, 258, 'bold 10.5px PingFang SC', titleSpec.color, 'transparent', 0);

        const srcText = sp.ghostSource === 'friend' ? tLoc(loc, '好友', 'FRIEND') : sp.ghostSource === 'pb' ? 'PB' : 'DEV';
        this._drawVisorButton(g, { x: 632, y: 249, w: 96, h: 30, border: sp.ghostEnabled ? VISOR_CYAN : '#64748B', active: sp.ghostEnabled, spring: this._ui.getSpring('pass_ghost_toggle') });
        VfxDraw.drawText(g, sp.ghostEnabled ? 'GHOST ON' : 'GHOST OFF', 680, 258, 'bold 10px PingFang SC', sp.ghostEnabled ? VISOR_CYAN : '#94A3B8', 'transparent', 0);

        this._drawVisorButton(g, { x: 734, y: 249, w: 98, h: 30, border: VISOR_CYAN, spring: this._ui.getSpring('pass_ghost_src') });
        VfxDraw.drawText(g, srcText, 783, 258, 'bold 10px PingFang SC', VISOR_WHITE, 'transparent', 0);

        this._drawVisorButton(g, { x: 838, y: 249, w: 84, h: 30, border: '#4ADE80', spring: this._ui.getSpring('pass_ghost_copy') });
        VfxDraw.drawText(g, tLoc(loc, '复制', 'COPY'), 880, 258, 'bold 10px PingFang SC', '#86EFAC', 'transparent', 0);

        this._drawVisorButton(g, { x: 928, y: 249, w: 84, h: 30, border: '#C084FC', spring: this._ui.getSpring('pass_ghost_import') });
        VfxDraw.drawText(g, tLoc(loc, '导入', 'IMPORT'), 970, 258, 'bold 10px PingFang SC', '#E9D5FF', 'transparent', 0);

        this._drawVisorButton(g, { x: 268, y: 326, w: 28, h: 48, border: this._seasonPassPage > 0 ? VISOR_CYAN : '#475569', spring: this._ui.getSpring('pass_page_prev') });
        VfxDraw.drawText(g, '◀', 282, 342, 'bold 12px PingFang SC', this._seasonPassPage > 0 ? VISOR_WHITE : '#475569', 'transparent', 0);

        this._drawVisorButton(g, { x: 984, y: 326, w: 28, h: 48, border: this._seasonPassPage < 2 ? VISOR_CYAN : '#475569', spring: this._ui.getSpring('pass_page_next') });
        VfxDraw.drawText(g, '▶', 998, 342, 'bold 12px PingFang SC', this._seasonPassPage < 2 ? VISOR_WHITE : '#475569', 'transparent', 0);

        const startIdx = this._seasonPassPage * 5;
        for (let i = 0; i < 5; i++) {
            const spec = SEASON_PASS_TIERS[startIdx + i];
            if (!spec) continue;
            const x = 304 + i * 136;
            const unlocked = sp.xp >= spec.xpRequired;
            const claimed = sp.claimedTiers.includes(spec.tier);
            const claimable = unlocked && !claimed;
            const btn = this._drawVisorButton(g, {
                x,
                y: 294,
                w: 128,
                h: 108,
                fillAlpha: claimable ? 0.62 : 0.38,
                border: claimable ? VISOR_ORANGE : claimed ? '#4ADE80' : VISOR_WHITE,
                accentCol: spec.color,
                accentEdge: 'top',
                active: claimable,
                spring: this._ui.getSpring(`pass_tier_${spec.tier}`),
            });
            VfxDraw.drawText(g, `T${spec.tier}`, btn.cx, 302, 'bold 11px PingFang SC', spec.color, 'transparent', 0);
            if (spec.titleId) {
                UiIcons.drawCrown(g, btn.cx, 332, 9.5, spec.color, VISOR_SMOKE);
            } else {
                UiIcons.drawCoin(g, btn.cx, 332, 9.5, claimable ? '#FACC15' : spec.color, VISOR_SMOKE);
            }
            VfxDraw.drawText(g, tLoc(loc, spec.labelZh, spec.labelEn), btn.cx, 352, 'bold 10px PingFang SC', VISOR_WHITE, 'transparent', 0);
            const stText = claimed ? '✓' : claimable ? tLoc(loc, '领取', 'CLAIM') : `${spec.xpRequired} XP`;
            const stCol = claimed ? '#4ADE80' : claimable ? VISOR_ORANGE_HI : '#94A3B8';
            VfxDraw.drawText(g, stText, btn.cx, 378, 'bold 10.5px PingFang SC', stCol, 'transparent', 0);
        }

        const bounties = getDailyBounties('afps');
        for (let i = 0; i < bounties.length; i++) {
            const b = bounties[i];
            const bx = 268 + i * 250;
            const prog = sp.bountyProgress[b.id] ?? 0;
            const done = prog >= b.target;
            const claimed = sp.claimedBounties.includes(b.id);
            const ready = done && !claimed;
            this._drawVisorButton(g, {
                x: bx,
                y: 416,
                w: 242,
                h: 74,
                fillAlpha: ready ? 0.6 : 0.38,
                border: ready ? VISOR_ORANGE : claimed ? '#4ADE80' : VISOR_WHITE,
                accentCol: b.color,
                accentEdge: 'left',
                active: ready,
                spring: this._ui.getSpring(`pass_bounty_${b.id}`),
            });
            VfxDraw.drawText(g, tLoc(loc, b.titleZh, b.titleEn), bx + 122, 424, 'bold 10.5px PingFang SC', VISOR_WHITE, 'transparent', 0);
            this._drawVisorBar(g, bx + 14, 447, 132, 7, Math.min(1, prog / b.target), Math.min(1, prog / b.target), 1, done ? '#4ADE80' : b.color, 0.4);
            VfxDraw.drawText(g, `${prog}/${b.target}`, bx + 80, 460, 'bold 10px PingFang SC', '#CBD5E1', 'transparent', 0);
            VfxDraw.drawText(g, `+${b.creditsReward}c`, bx + 194, 444, 'bold 10px PingFang SC', '#FDE047', 'transparent', 0);
            VfxDraw.drawText(
                g,
                claimed ? '✓' : ready ? tLoc(loc, '领取', 'CLAIM') : '...',
                bx + 194,
                462,
                'bold 10px PingFang SC',
                claimed ? '#4ADE80' : ready ? VISOR_ORANGE_HI : '#94A3B8',
                'transparent',
                0
            );
        }

        if (this._passToast) {
            VfxDraw.drawText(g, this._passToast, W * 0.5, 496, 'bold 10.5px PingFang SC', VISOR_CYAN, 'transparent', 0);
        }
    }

    private _drawEncounterModal(g: Laya.Graphics): void {
        const ev = this._activeEvent;
        if (!ev) return;
        const loc = this._commercialPrefs.locale;
        VfxDraw.withAlpha(g, 0.68, () => g.drawRect(0, 0, W, H, '#050A16'));
        this._drawVisorPanel(g, W * 0.5 - 220, 100, 440, 56, {
            fillAlpha: 0.86,
            border: VISOR_WHITE,
            borderAlpha: 0.28,
            accentCol: ev.accentColor,
            accentEdge: 'left',
        });
        VfxDraw.drawText(g, tLoc(loc, ev.titleZh, ev.titleEn), W * 0.5, 118, 'bold 19px PingFang SC', VISOR_WHITE, 'transparent', 0);

        for (let i = 0; i < ev.choices.length; i++) {
            const ch = ev.choices[i];
            const x = W * 0.5 - 390 + i * 272;
            const btn = this._drawVisorButton(g, {
                x,
                y: 204,
                w: 236,
                h: 286,
                fillAlpha: 0.78,
                border: ch.color,
                accentCol: ch.color,
                accentEdge: 'top',
                active: this._ui.hoverId === `ev_${i}`,
                spring: this._ui.getSpring(`ev_${i}`),
            });
            this._drawVisorPanel(g, btn.cx - 28, 244, 56, 56, { fillAlpha: 0.54, border: ch.color, borderAlpha: 0.65 });
            if (i === 0) UiIcons.drawBolt(g, btn.cx, 272, 15, ch.color);
            else if (i === 1) UiIcons.drawShield(g, btn.cx, 272, 15, ch.color, VISOR_SMOKE);
            else UiIcons.drawCrown(g, btn.cx, 272, 15, ch.color, VISOR_SMOKE);

            VfxDraw.drawText(g, tLoc(loc, ch.titleZh, ch.titleEn), btn.cx, 326, 'bold 17px PingFang SC', VISOR_WHITE, 'transparent', 0);
            this._drawVisorPanel(g, x + 24, 376, 188, 36, { fillAlpha: 0.52, border: ch.color, borderAlpha: 0.55, accentCol: ch.color, accentEdge: 'left' });
            VfxDraw.drawText(g, tLoc(loc, ch.tagZh, ch.tagEn), btn.cx, 387, 'bold 12px PingFang SC', VISOR_WHITE, 'transparent', 0);
            this._drawVisorKeycap(g, btn.cx, 456, `${i + 1}`, true);
        }
    }
}
