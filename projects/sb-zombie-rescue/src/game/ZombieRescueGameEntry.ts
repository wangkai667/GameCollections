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
    MultiKillTracker,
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
    hexPoly,
    octaPoly,
    roundRectPath,
    skewPlatePath,
    UiFeedbackState,
    UiIcons,
    UiKit,
    UiMicroAudio,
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
    ZombieRescueAudio,
    ZombieRescueModel,
    ZR_EXTRACT_RADIUS,
    ZR_EXTRACT_X,
    ZR_EXTRACT_Z,
    ZR_FIXED_DT,
    ZR_MAX_FRAME_DT,
    ZR_WORLD_HALF_X,
} from './ZombieRescueModel';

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
const MAX_SPLAT_POOL = 48;
const MAX_SPARK_POOL = 84;
const MAX_STARBURST_POOL = 36;
const MAX_SHELL_POOL = 28;
const MAX_RING_POOL = 24;
const MAX_WISP_POOL = 24;
const MAX_BLAST_POOL = 6;
const MAX_GHOST_POOL = 14;
const MAX_HITFLASH_POOL = 18;
const MAX_DYING_ZOMBIES = 16;
const MAX_AMBIENT_MOTES = 22;
const MAX_ARC_BOLTS = 24;

// Quantified restrained camera micro-shake (ZERO shake on standard shots & regular kills!)
const SHAKE_SHOT_NORMAL = 0;
const SHAKE_SHOT_SHOTGUN = 0.45;
const SHAKE_KILL = 0;
const SHAKE_EXPLOSION = 1.6;
const SHAKE_HURT = 1.9;
const SHAKE_NOVA = 2.1;
const SHAKE_MAX = 2.3;
const SHAKE_DECAY = 28;
const SHAKE_WORLD_AMP = 0.022;

type ZrPhase = 'title' | 'play' | 'boon' | 'event' | 'district_clear' | 'pause' | 'result';

interface HeroVisual {
    root: Laya.Sprite3D;
    fallbackRoot: Laya.Sprite3D;
    legL: Laya.Sprite3D;
    legR: Laya.Sprite3D;
    glb: GlbInstance | null;
    flashL: Laya.Sprite3D;
    flashR: Laya.Sprite3D;
    muzzleLight: Laya.PointLightCom;
    dashRing: Laya.Sprite3D;
    footHalo: Laya.Sprite3D;
    footHaloMat: Laya.UnlitMaterial;
    aimLaser: Laya.Sprite3D;
    aimDot: Laya.Sprite3D;
    laserMat: Laya.UnlitMaterial;
}

interface ZombieVisual {
    root: Laya.Sprite3D;
    fallbackRoot: Laya.Sprite3D;
    fallbackMat: Laya.BlinnPhongMaterial;
    baseHex: string;
    legL: Laya.Sprite3D;
    legR: Laya.Sprite3D;
    glb: GlbInstance | null;
    shadowNode: Laya.Sprite3D;
    auraNode: Laya.Sprite3D | null;
    shieldNode: Laya.Sprite3D | null;
    barrelNode: Laya.Sprite3D | null;
    scale: number;
    flashPhase: 0 | 1 | 2; // 0=normal, 1=hot white, 2=warm gold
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
}

interface ShellPoolItem {
    node: Laya.Sprite3D;
    active: boolean;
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

interface CarVisualSlot {
    group: Laya.Sprite3D;
    fallback: Laya.Sprite3D;
    lightsNode: Laya.Sprite3D;
    hazardNode: Laya.Sprite3D;
    x: number;
    z: number;
    sx: number;
    rotY: number;
    hitBounce: number;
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

interface SplatPoolItem {
    node: Laya.Sprite3D;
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

const SOUND_CX = W - 86;
const SOUND_CY = 35;
const PAUSE_CX = W - 36;
const PAUSE_CY = 35;
const SKILL_F_X = 48;
const SKILL_F_Y = H - 176;
const SKILL_E_X = 48;
const SKILL_E_Y = H - 98;
const SKILL_Q_X = 112;
const SKILL_Q_Y = H - 176;
const SKILL_R_X = 112;
const SKILL_R_Y = H - 98;
const SKILL_G_X = 176;
const SKILL_G_Y = H - 98;
const SOUL_ORB_X = W - 82;
const SOUL_ORB_Y = H - 48;
const OVERTIME_BTN_X = W * 0.5 - 68;
const OVERTIME_BTN_Y = 54;
const OVERTIME_BTN_W = 136;
const OVERTIME_BTN_H = 30;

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
    private _suvPrefab: Laya.Prefab | null = null;
    private _cryoPrefab: Laya.Prefab | null = null;
    private _chakramPrefab: Laya.Prefab | null = null;
    private readonly _bossPrefabs: Partial<Record<ZrBossVariant, Laya.Prefab>> = {};
    private _heroCryoMount: Laya.Sprite3D | null = null;
    private _heroChakramMount: Laya.Sprite3D | null = null;
    private readonly _chakramBulletNodes: Laya.Sprite3D[] = [];

    private _heroVis!: HeroVisual;
    private _streetPropRoot!: Laya.Sprite3D;
    private _novaRingNode!: Laya.Sprite3D;
    private _extractRingNode!: Laya.Sprite3D;
    private readonly _carSlots: CarVisualSlot[] = [];
    private readonly _ambientMotes: AmbientMote[] = [];
    private readonly _zombieVis = new Map<number, ZombieVisual>();
    private readonly _soulNodes = new Map<number, Laya.Sprite3D>();
    private readonly _barrelNodes = new Map<number, Laya.Sprite3D>();
    private readonly _empNodes = new Map<number, { root: Laya.Sprite3D; ring: Laya.Sprite3D; beacon: Laya.Sprite3D }>();
    private readonly _genNodes = new Map<number, { root: Laya.Sprite3D; ringMat: Laya.UnlitMaterial; capMat: Laya.UnlitMaterial }>();
    private readonly _gadgetNodes = new Map<number, { root: Laya.Sprite3D; head: Laya.Sprite3D }>();
    private readonly _acidNodes = new Map<number, Laya.Sprite3D>();
    private readonly _hiveNodes = new Map<number, { root: Laya.Sprite3D; coreMat: Laya.UnlitMaterial }>();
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
        chargeLane: Laya.Sprite3D;
        slamRing: Laya.Sprite3D;
    };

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
    private readonly _hitFlashPool: HitFlashPoolItem[] = [];
    private readonly _dyingZombies: DyingZombieVisual[] = [];
    private readonly _arcBolts: ArcBolt2D[] = [];
    private _arcCursor = 0;
    private _splatCursor = 0;
    private _sparkCursor = 0;
    private _shellCursor = 0;
    private _ringCursor = 0;
    private _wispCursor = 0;
    private _blastCursor = 0;
    private _ghostCursor = 0;
    private _hitFlashCursor = 0;

    // Shared materials (procedural alpha/additive decals + unlit VFX)
    private _matShadow!: Laya.UnlitMaterial;
    private _matLightPool!: Laya.UnlitMaterial;
    private _matHitWhite!: Laya.UnlitMaterial;
    private _matHitYellow!: Laya.UnlitMaterial;
    private _matHitEmber!: Laya.UnlitMaterial;
    private _matBullet!: Laya.UnlitMaterial;
    private _matBulletCrit!: Laya.UnlitMaterial;
    private _matSoul!: Laya.UnlitMaterial;
    private _matSoulVip!: Laya.UnlitMaterial;
    private _matSoulBeacon!: Laya.UnlitMaterial;
    private _matSoulBeaconVip!: Laya.UnlitMaterial;
    private _matSoulRing!: Laya.UnlitMaterial;
    private _matSoulRingVip!: Laya.UnlitMaterial;
    private _matExtractRing!: Laya.UnlitMaterial;
    private _matSplatOrange!: Laya.UnlitMaterial;
    private _matSparkCyan!: Laya.UnlitMaterial;
    private _matSparkBlue!: Laya.UnlitMaterial;
    private _matSparkEmber!: Laya.UnlitMaterial;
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
    private _matGhostDash!: Laya.UnlitMaterial;
    private _matDustPuff!: Laya.UnlitMaterial;
    private _matBarrel!: Laya.UnlitMaterial;
    private _matRiotShield!: Laya.UnlitMaterial;
    private _matAcidPool!: Laya.UnlitMaterial;
    private _matRingSpitter!: Laya.UnlitMaterial;
    private _matRingHowler!: Laya.UnlitMaterial;
    private _matRoof!: Laya.BlinnPhongMaterial;
    private _matSidewalk!: Laya.BlinnPhongMaterial;
    private _matGarage!: Laya.BlinnPhongMaterial;
    private _matPorchGlow!: Laya.UnlitMaterial;
    private _matTire!: Laya.BlinnPhongMaterial;
    private _matGlass!: Laya.BlinnPhongMaterial;
    private _texHollowRing!: Laya.Texture2D | null;

    // Reusable scratch vectors
    private readonly _tmpV1 = new Laya.Vector3();
    private readonly _tmpV2 = new Laya.Vector3();
    private readonly _tmpV3 = new Laya.Vector3(0, 1, 0);
    private readonly _tmpPt2 = new Laya.Vector2();
    private readonly _ray = new Laya.Ray(new Laya.Vector3(), new Laya.Vector3());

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
    private _shake = 0;
    private _fovPunch = 0;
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
    private _lastComboMilestone = 0;
    private _hpTrail = 1;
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
    private _mouseDown = false;
    private _novaQueued = false;
    private _dashQueued = false;
    private _turretQueued = false;
    private _cryoQueued = false;
    private _wingmanQueued = false;
    private _branchToggleQueued = false;
    private _keys = { w: false, s: false, a: false, d: false };
    private _selectedDistrict = 0;
    private _selectedEndless = false;
    private _selectedBossRush = false;
    private _selectedWeeklyCup = false;
    private _selectedRange = false;
    private readonly _dmgArcs = new DamageArcTracker();
    private readonly _multiKill = new MultiKillTracker();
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

    private _onKeyDown!: (e: KeyboardEvent) => void;
    private _onKeyUp!: (e: KeyboardEvent) => void;
    private _onWinMouseDown!: (e: MouseEvent) => void;
    private _onWinMouseUp!: () => void;
    private _onCtxMenu!: (e: MouseEvent) => void;
    private _onWinBlur!: () => void;
    private _onTouchStart!: (e: TouchEvent) => void;
    private _onTouchMove!: (e: TouchEvent) => void;
    private _onTouchEnd!: (e: TouchEvent) => void;

    constructor(root: Laya.Sprite, platform: IPlatformAdapter) {
        super(root, platform);
    }

    protected override onInit(): void {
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
                this._spawnBlast(z0.x, z0.z, 3.4, 1.35);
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
            this._multiKill.registerKills(4);
            this._multiKill.bannerTimer = 4.6;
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
            const kb = KEYBIND_PRESETS[this._commercialPrefs.keybindPreset] ?? KEYBIND_PRESETS.standard;
            if (e.code === kb.up || e.code === 'KeyW' || e.code === 'ArrowUp') this._keys.w = true;
            if (e.code === kb.down || e.code === 'KeyS' || e.code === 'ArrowDown') this._keys.s = true;
            if (e.code === kb.left || e.code === 'KeyA' || e.code === 'ArrowLeft') this._keys.a = true;
            if (e.code === kb.right || e.code === 'KeyD' || e.code === 'ArrowRight') this._keys.d = true;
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
            if ((e.code === 'KeyE' && kb.up !== 'KeyE') || e.code === 'Space') {
                if (e.code === 'Space') e.preventDefault();
                if (this._phase === 'title') {
                    this._armoryOpen = false;
                    this._startSelectedMode();
                } else if (this._phase === 'district_clear') this._advanceOrReturn(true);
                else if (this._phase === 'result') {
                    if (this._model.endlessMode) this._startEndless(6);
                    else this._startCampaign(0);
                } else if (this._phase === 'play') this._novaQueued = true;
            }
            if (e.code === kb.dash || e.code === 'KeyF' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
                if (this._phase === 'play' && !(kb.right === 'KeyF' && e.code === 'KeyF')) this._dashQueued = true;
            }
            if (e.code === 'KeyQ' && this._phase === 'play') this._turretQueued = true;
            if (e.code === 'KeyR' && this._phase === 'play') this._cryoQueued = true;
            if ((e.code === kb.wingman || e.code === 'KeyG') && this._phase === 'play') this._wingmanQueued = true;
            if ((e.code === kb.branch || e.code === 'KeyB') && this._phase === 'play') this._branchToggleQueued = true;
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
            if (e.code === kb.up || e.code === 'KeyW' || e.code === 'ArrowUp') this._keys.w = false;
            if (e.code === kb.down || e.code === 'KeyS' || e.code === 'ArrowDown') this._keys.s = false;
            if (e.code === kb.left || e.code === 'KeyA' || e.code === 'ArrowLeft') this._keys.a = false;
            if (e.code === kb.right || e.code === 'KeyD' || e.code === 'ArrowRight') this._keys.d = false;
        };
        this._onWinMouseDown = (e: MouseEvent) => {
            if (e.button === 2 && this._phase === 'play') this._novaQueued = true;
        };
        this._onWinMouseUp = () => {
            this._mouseDown = false;
        };
        this._onCtxMenu = (e: MouseEvent) => e.preventDefault();
        this._onWinBlur = () => {
            this._keys.w = false;
            this._keys.s = false;
            this._keys.a = false;
            this._keys.d = false;
            this._mouseDown = false;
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
            if (this._phase !== 'play') return;
            for (let i = 0; i < e.changedTouches.length; i++) {
                const t = e.changedTouches[i];
                const pt = this._vp.stageToVirtual(t.clientX * Laya.stage.clientScaleX, t.clientY * Laya.stage.clientScaleY);
                if (this._hitTestUi(pt.x, pt.y)) continue;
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
            for (let i = 0; i < e.changedTouches.length; i++) {
                const t = e.changedTouches[i];
                const pt = this._vp.stageToVirtual(t.clientX * Laya.stage.clientScaleX, t.clientY * Laya.stage.clientScaleY);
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
        if (!this._profile.seasonPass) {
            this._profile.seasonPass = normalizeSeasonState(null);
        } else {
            this._profile.seasonPass = normalizeSeasonState(this._profile.seasonPass);
        }
        return this._profile.seasonPass;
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
        this._multiKill.reset();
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
        this._showBanner(tLoc(this._commercialPrefs.locale, '✦ 真结局协议 · 零点地下反应堆', '✦ TRUE ENDING · ZERO REACTOR'), '#22D3EE');
        this._sync3D(0);
        this._setPhase('play');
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
        });

        Scene3DHelper.loadGlbPrefab('assets/models/zombie.glb').then((prefab) => {
            if (!prefab || !this._scene || this._scene.destroyed) return;
            this._zombiePrefab = prefab;
            for (const rig of this._zombieVis.values()) {
                this._attachZombieGlb(rig);
            }
        });

        Scene3DHelper.loadGlbPrefab('assets/models/suv.glb').then((prefab) => {
            if (!prefab || !this._scene || this._scene.destroyed) return;
            this._suvPrefab = prefab;
            if (this._model.activeBiome === 'suburbs') {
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

    private _attachZombieGlb(rig: ZombieVisual): void {
        if (!this._zombiePrefab || rig.glb) return;
        const inst = Scene3DHelper.instantiateGlb(this._zombiePrefab, rig.root, rig.scale * 1.9, -90, 0);
        Scene3DHelper.playGlbAnim(inst, 'walk', 1.15, true);
        rig.glb = inst;
        rig.fallbackRoot.active = false;
        if (rig.flashPhase === 1) {
            Scene3DHelper.setGlbOverrideMat(inst, this._matHitWhite);
        } else if (rig.flashPhase === 2) {
            Scene3DHelper.setGlbOverrideMat(inst, this._matHitYellow);
        }
    }

    private _applyDistrictLighting(): void {
        if (this._model.overtimeActive) {
            this._scene.ambientColor = Scene3DHelper.hexColor('#6E2C4E');
            this._scene.fogColor = Scene3DHelper.hexColor('#3B122C');
            this._camera.clearColor = Scene3DHelper.hexColor('#240B1F');
            this._moonLight.color = Scene3DHelper.hexColor('#FCA5A5');
            return;
        }
        const d = this._model.district;
        this._scene.ambientColor = Scene3DHelper.hexColor(d.ambientHex);
        this._scene.fogColor = Scene3DHelper.hexColor(d.fogHex);
        this._camera.clearColor = Scene3DHelper.hexColor(d.clearHex);
        this._moonLight.color = Scene3DHelper.hexColor(d.moonHex);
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

        const matRoad = Scene3DHelper.makeLitMat('#FFFFFF', roadTex, 8, 1, 0.14, 0.22);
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
            const gr = ctx.createRadialGradient(c, c, s * 0.30, c, c, s * 0.49);
            gr.addColorStop(0, 'rgba(255, 255, 255, 0)');
            gr.addColorStop(0.45, 'rgba(255, 255, 255, 0.12)');
            gr.addColorStop(0.68, 'rgba(255, 255, 255, 0.98)');
            gr.addColorStop(0.84, 'rgba(255, 255, 255, 0.55)');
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
        this._texHollowRing = texHollowRing;

        this._matShadow = Scene3DHelper.makeDecalMat(texShadow, '#FFFFFF', 1.0, false);
        this._matLightPool = Scene3DHelper.makeDecalMat(texLightPool, '#FFE599', 1.0, true);
        this._matHitWhite = Scene3DHelper.makeUnlitMat('#FFFFFF');
        this._matHitYellow = Scene3DHelper.makeUnlitMat('#FEF08A');
        this._matHitEmber = Scene3DHelper.makeUnlitMat('#FB923C');
        this._matBullet = Scene3DHelper.makeUnlitMat('#E0F2FE');
        this._matBulletCrit = Scene3DHelper.makeUnlitMat('#FDE047');
        this._matSoul = Scene3DHelper.makeUnlitMat('#38BDF8');
        this._matSoulVip = Scene3DHelper.makeUnlitMat('#FACC15');
        this._matSoulBeacon = Scene3DHelper.makeDecalMat(null, '#38BDF8', 0.18, true);
        this._matSoulBeaconVip = Scene3DHelper.makeDecalMat(null, '#FACC15', 0.24, true);
        this._matSoulRing = Scene3DHelper.makeDecalMat(texHollowRing, '#38BDF8', 0.92, true);
        this._matSoulRingVip = Scene3DHelper.makeDecalMat(texHollowRing, '#FACC15', 0.95, true);
        this._matExtractRing = Scene3DHelper.makeDecalMat(texHollowRing, '#4ADE80', 0.95, true);
        this._matSplatOrange = Scene3DHelper.makeDecalMat(texSplat, '#EA580C', 0.82, false);
        this._matSparkCyan = Scene3DHelper.makeUnlitMat('#FDE047');
        this._matSparkBlue = Scene3DHelper.makeUnlitMat('#67E8F9');
        this._matSparkEmber = Scene3DHelper.makeUnlitMat('#FB923C');
        this._matShellBrass = Scene3DHelper.makeUnlitMat('#FACC15');
        this._matRingHit = Scene3DHelper.makeDecalMat(texHollowRing, '#BAE6FD', 0.85, true);
        this._matRingKill = Scene3DHelper.makeDecalMat(texHollowRing, '#FB923C', 0.95, true);
        this._matRingCrit = Scene3DHelper.makeDecalMat(texHollowRing, '#FDE047', 1.0, true);
        this._matRingShield = Scene3DHelper.makeDecalMat(texHollowRing, '#38BDF8', 0.95, true);
        this._matRingBomber = Scene3DHelper.makeDecalMat(texHollowRing, '#EF4444', 0.85, true);
        this._matRingBrute = Scene3DHelper.makeDecalMat(texHollowRing, '#A855F7', 0.82, true);
        this._matHitStarWhite = Scene3DHelper.makeDecalMat(texHitStar, '#FFFFFF', 1.0, true);
        this._matHitStarGold = Scene3DHelper.makeDecalMat(texHitStar, '#FDE047', 1.0, true);
        this._matHitStarBlue = Scene3DHelper.makeDecalMat(texHitStar, '#38BDF8', 1.0, true);
        this._matBlastFire = Scene3DHelper.makeDecalMat(null, '#F97316', 0.65, true);
        this._matGhostDash = Scene3DHelper.makeDecalMat(texHollowRing, '#38BDF8', 0.88, true);
        this._matDustPuff = Scene3DHelper.makeDecalMat(texSoftPuff, '#B4BBD8', 0.72, false);
        this._matBarrel = Scene3DHelper.makeUnlitMat('#EA580C');
        this._matRiotShield = Scene3DHelper.makeUnlitMat('#2563EB');
        this._matAcidPool = Scene3DHelper.makeDecalMat(texSplat, '#84CC16', 0.85, true);
        this._matRingSpitter = Scene3DHelper.makeDecalMat(texHollowRing, '#84CC16', 0.9, true);
        this._matRingHowler = Scene3DHelper.makeDecalMat(texHollowRing, '#F43F5E', 0.92, true);

        Scene3DHelper.addBox(this._scene, 96, 0.6, 11.2, matRoad, 0, -0.3, 0);
        Scene3DHelper.addBox(this._scene, 96, 0.78, 2.2, matSidewalk, 0, -0.22, -6.7);
        Scene3DHelper.addBox(this._scene, 96, 0.78, 2.2, matSidewalk, 0, -0.22, 6.7);
        Scene3DHelper.addBox(this._scene, 96, 0.6, 22, matLawn, 0, -0.3, -18.5);
        Scene3DHelper.addBox(this._scene, 96, 0.6, 22, matLawn, 0, -0.3, 18.5);

        for (let wx = -24; wx <= 24; wx += 3.2) {
            Scene3DHelper.addBox(this._scene, 3.0, 1.35, 0.62, matStoneWall, wx, 0.68, 8.2);
            Scene3DHelper.addBox(this._scene, 3.16, 0.22, 0.78, matStoneCap, wx, 1.42, 8.2);
            if (Math.abs(wx) % 6.4 < 0.5) {
                Scene3DHelper.addBox(this._scene, 0.78, 1.85, 0.85, matStoneCap, wx - 1.5, 0.92, 8.2);
            }
        }

        for (let fx = -22; fx <= 22; fx += 2.6) {
            if (Math.abs(fx - 0.8) < 4.5 || Math.abs(fx + 15.5) < 4.2 || Math.abs(fx - 16) < 4.2) continue;
            Scene3DHelper.addBox(this._scene, 2.45, 1.05, 0.16, matFence, fx, 0.54, -8.35);
            Scene3DHelper.addBox(this._scene, 0.22, 1.28, 0.24, matFence, fx - 1.2, 0.64, -8.35);
        }

        const treeXs = [-9.2, -5.2, 8.8, 21.8];
        for (let i = 0; i < treeXs.length; i++) {
            const tx = treeXs[i];
            Scene3DHelper.addCylinder(this._scene, 0.52, 2.5, matTrunk, tx, 1.25, -10.8);
            Scene3DHelper.addBox(this._scene, 2.5, 2.1, 2.3, i % 2 === 0 ? matTreeGreen : matTreeLight, tx, 3.2, -10.8, 12);
            Scene3DHelper.addBox(this._scene, 1.7, 1.5, 1.7, matTreeLight, tx + 0.4, 4.4, -10.5, -18);
        }
        const deadX = -6.8;
        Scene3DHelper.addCylinder(this._scene, 0.48, 3.6, matDeadTree, deadX, 1.8, -9.8);
        const b1 = Scene3DHelper.addBox(this._scene, 0.24, 2.2, 0.24, matDeadTree, deadX - 0.7, 3.8, -9.6);
        b1.transform.localRotationEuler = new Laya.Vector3(0, 0, 38);
        const b2 = Scene3DHelper.addBox(this._scene, 0.22, 2.1, 0.22, matDeadTree, deadX + 0.65, 3.9, -9.9);
        b2.transform.localRotationEuler = new Laya.Vector3(0, 0, -34);

        const lampXList = [-15.5, -4.2, 6.2, 17.2];
        for (const lx of lampXList) {
            for (const lz of [-6.4, 6.4]) {
                Scene3DHelper.addCylinder(this._scene, 0.16, 4.8, matLampPost, lx, 2.4, lz);
                Scene3DHelper.addBox(this._scene, 0.85, 0.16, 0.24, matLampPost, lx + (lz < 0 ? 0.35 : -0.35), 4.75, lz);
                Scene3DHelper.addSphere(this._scene, 0.46, matLampGlow, lx + (lz < 0 ? 0.65 : -0.65), 4.66, lz);
                // Warm golden twilight light pool cast onto the dark street beneath every lamp!
                Scene3DHelper.addGroundDecal(
                    this._scene,
                    7.6,
                    6.8,
                    this._matLightPool,
                    lx + (lz < 0 ? 0.65 : -0.65),
                    0.024,
                    lz < 0 ? -3.4 : 3.4
                );
                if (lz < 0) {
                    const plSp = new Laya.Sprite3D();
                    plSp.transform.localPosition = new Laya.Vector3(lx + 0.5, 4.4, lz + 1.4);
                    const pl = plSp.addComponent(Laya.PointLightCom);
                    pl.color = Scene3DHelper.hexColor('#FFE28A');
                    pl.intensity = 2.4;
                    pl.range = 14;
                    this._scene.addChild(plSp);
                }
            }
        }

        this._streetPropRoot = new Laya.Sprite3D();
        this._scene.addChild(this._streetPropRoot);
        this._rebuildStreetProps3D();

        // Drifting nocturnal twilight ambient motes / fireflies adding cinematic depth across the street!
        const matMoteGold = Scene3DHelper.makeDecalMat(null, '#FEF08A', 0.48, true);
        const matMoteCyan = Scene3DHelper.makeDecalMat(null, '#67E8F9', 0.42, true);
        for (let i = 0; i < MAX_AMBIENT_MOTES; i++) {
            const bx = -22 + ((i * 7.3) % 44);
            const by = 1.0 + ((i * 1.7) % 2.8);
            const bz = -7.5 + ((i * 4.1) % 15);
            const node = Scene3DHelper.addSphere(this._scene, i % 3 === 0 ? 0.14 : 0.1, i % 3 === 0 ? matMoteCyan : matMoteGold, bx, by, bz);
            this._ambientMotes.push({
                node,
                baseX: bx,
                baseY: by,
                baseZ: bz,
                speed: 0.45 + (i % 5) * 0.18,
                phase: i * 1.37,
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

        this._heroVis = this._createHeroVisual();
    }

    /** Dynamically rebuild 3D street cover props & biome architecture across all 4 Biomes! */
    private _rebuildStreetProps3D(): void {
        if (!this._streetPropRoot) return;
        this._carSlots.length = 0;
        while (this._streetPropRoot.numChildren > 0) {
            const ch = this._streetPropRoot.getChildAt(0);
            if (ch) ch.destroy(true);
        }
        const biome = this._model.activeBiome;
        const matStripe = Scene3DHelper.makeUnlitMat(
            biome === 'cargo_docks'
                ? '#FACC15'
                : biome === 'neon_plaza'
                  ? '#EC4899'
                  : biome === 'subway_yard'
                    ? '#10B981'
                    : '#22D3EE'
        );
        const matRedCross = Scene3DHelper.makeUnlitMat('#EF4444');
        const matNeonCyan = Scene3DHelper.makeUnlitMat('#22D3EE');
        const matSubwayWin = Scene3DHelper.makeUnlitMat('#A7F3D0');
        const matDarkSteel = Scene3DHelper.makeLitMat('#1E293B', null, 1, 1, 0.3, 0.35);

        for (const pr of this._model.streetProps) {
            const group = new Laya.Sprite3D();
            group.transform.localPosition = new Laya.Vector3(pr.x, 0, pr.z);
            group.transform.localRotationEuler = new Laya.Vector3(0, pr.rotY, 0);

            if (pr.kind === 'car') {
                Scene3DHelper.addGroundDecal(group, pr.sx * 1.18, pr.sz * 1.24, this._matShadow, 0, 0.03, 0);
                const fallback = new Laya.Sprite3D();
                const matBody = Scene3DHelper.makeLitMat(pr.color, null, 1, 1, 0.3, 0.35);
                const lightsNode = new Laya.Sprite3D();
                const hazardNode = new Laya.Sprite3D();
                const matHazard = Scene3DHelper.makeUnlitMat('#FACC15');

                if (biome === 'subway_yard') {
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
                    const matTail = Scene3DHelper.makeUnlitMat('#EF4444');
                    const matHead = Scene3DHelper.makeUnlitMat('#FEF3C7');
                    Scene3DHelper.addBox(lightsNode, 0.14, 0.2, 0.34, matHead, pr.sx * 0.48, 0.72, -pr.sz * 0.32);
                    Scene3DHelper.addBox(lightsNode, 0.14, 0.2, 0.34, matHead, pr.sx * 0.48, 0.72, pr.sz * 0.32);
                    Scene3DHelper.addBox(lightsNode, 0.14, 0.2, 0.32, matTail, -pr.sx * 0.48, 0.74, -pr.sz * 0.32);
                    Scene3DHelper.addBox(lightsNode, 0.14, 0.2, 0.32, matTail, -pr.sx * 0.48, 0.74, pr.sz * 0.32);
                    Scene3DHelper.addSphere(hazardNode, 0.46, matHazard, pr.sx * 0.5, 0.74, -pr.sz * 0.35);
                    Scene3DHelper.addSphere(hazardNode, 0.46, matHazard, pr.sx * 0.5, 0.74, pr.sz * 0.35);
                    Scene3DHelper.addSphere(hazardNode, 0.46, matHazard, -pr.sx * 0.5, 0.74, -pr.sz * 0.35);
                    Scene3DHelper.addSphere(hazardNode, 0.46, matHazard, -pr.sx * 0.5, 0.74, pr.sz * 0.35);
                }

                group.addChild(fallback);
                group.addChild(lightsNode);
                hazardNode.active = false;
                group.addChild(hazardNode);

                if (biome === 'suburbs' && this._suvPrefab) {
                    const scale = pr.sx * 1.04;
                    Scene3DHelper.instantiateGlb(this._suvPrefab, group, scale, 90, scale * 0.27);
                    fallback.active = false;
                }

                this._carSlots.push({
                    group,
                    fallback,
                    lightsNode,
                    hazardNode,
                    x: pr.x,
                    z: pr.z,
                    sx: pr.sx,
                    rotY: pr.rotY,
                    hitBounce: 0,
                    hazardTimer: 0,
                });
            } else {
                const matWall = Scene3DHelper.makeLitMat(pr.color);
                const matWindowWarm = Scene3DHelper.makeUnlitMat(biome === 'neon_plaza' ? '#F0ABFC' : biome === 'cargo_docks' ? '#38BDF8' : '#FDE68A');
                const matAcUnit = Scene3DHelper.makeLitMat('#32304C');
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
                }
            }
            this._streetPropRoot.addChild(group);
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
            const node = Scene3DHelper.addGroundDecal(this._scene, 1, 1, this._matSplatOrange, 0, -10, 0);
            node.active = false;
            this._splatPool.push({ node, active: false, life: 0, maxLife: 4.5, sx: 1, sz: 1 });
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
        for (let i = 0; i < MAX_SHELL_POOL; i++) {
            const node = Scene3DHelper.addBox(this._scene, 0.06, 0.06, 0.17, this._matShellBrass, 0, -10, 0);
            node.active = false;
            this._shellPool.push({
                node,
                active: false,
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
                maxLife: 0.55,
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
            this._blastPool.push({ node, active: false, maxR: 4, life: 0, maxLife: 0.26 });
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

        // Parachute Air-Drop Supply Crate 3D node
        this._crateNode = new Laya.Sprite3D();
        const matCrateGold = Scene3DHelper.makeLitMat('#D97706', null, 1, 1, 0.4, 0.5);
        const matCrateTrim = Scene3DHelper.makeUnlitMat('#FACC15');
        Scene3DHelper.addBox(this._crateNode, 1.35, 1.0, 1.35, matCrateGold, 0, 0.5, 0);
        Scene3DHelper.addBox(this._crateNode, 1.42, 0.16, 1.42, matCrateTrim, 0, 0.52, 0);
        Scene3DHelper.addCylinder(this._crateNode, 0.25, 4.5, this._matSoulBeaconVip, 0, 2.5, 0);
        Scene3DHelper.addGroundDecal(this._crateNode, 3.8, 3.8, this._matSoulRingVip, 0, 0.09, 0);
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
        Scene3DHelper.addCylinder(this._socialGhostNode, 0.1, 3.2, matGhBody, 0, 1.6, 0);
        Scene3DHelper.addGroundDecal(this._socialGhostNode, 2.2, 2.2, this._matRingShield, 0, 0.08, 0);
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
        Scene3DHelper.addCylinder(this._intelTapeNode, 0.24, 5.2, matIntelBeam, 0, 2.2, 0);
        Scene3DHelper.addGroundDecal(this._intelTapeNode, 2.0, 2.0, this._matRingCrit, 0, 0.08, 0);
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
        const cvHalo = Scene3DHelper.addGroundDecal(cvRoot, 11.4, 11.4, this._matExtractRing, 0, 0.08, 0);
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
        Scene3DHelper.addGroundDecal(bossRoot, 3.6, 3.6, this._matRingKill, 0, 0.075, 0);
        // Crimson Bull-Charge Lane Telegraph (projects forward along boss.yaw!)
        const laneMat = Scene3DHelper.makeUnlitMat('#EF4444', 0.42);
        const chargeLane = Scene3DHelper.addBox(bossRoot, 2.9, 0.08, 14.5, laneMat, 0, 0.12, 7.5);
        chargeLane.active = false;
        // Crimson Radial Ground-Slam Telegraph Ring!
        const slamMat = Scene3DHelper.makeDecalMat(this._texHollowRing, '#EF4444', 0.95, true);
        const slamRing = Scene3DHelper.addGroundDecal(bossRoot, 9.2, 9.2, slamMat, 0, 0.14, 0);
        slamRing.active = false;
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
            chargeLane,
            slamRing,
        };
    }

    private _createMuzzleStarGroup(parent: Laya.Node, x: number, y: number, z: number): Laya.Sprite3D {
        const grp = new Laya.Sprite3D();
        grp.transform.localPosition = new Laya.Vector3(x, y, z);
        const matCore = Scene3DHelper.makeUnlitMat('#FFFFFF');
        const matBlade = Scene3DHelper.makeUnlitMat('#FDE047');
        const matTip = Scene3DHelper.makeUnlitMat('#FB923C');
        Scene3DHelper.addSphere(grp, 0.34, matCore, 0, 0, 0.04);
        Scene3DHelper.addBox(grp, 0.72, 0.12, 0.12, matBlade, 0, 0, 0.08);
        Scene3DHelper.addBox(grp, 0.12, 0.72, 0.12, matBlade, 0, 0, 0.08);
        Scene3DHelper.addBox(grp, 0.18, 0.18, 0.78, matTip, 0, 0, 0.36);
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

        const flashL = this._createMuzzleStarGroup(root, -0.32, 1.46, 0.98);
        const flashR = this._createMuzzleStarGroup(root, 0.32, 1.46, 0.98);

        // Grounded soft contact shadow + subtle diegetic foot halo (cyan -> violet at 10x -> gold at 20x!)
        Scene3DHelper.addGroundDecal(root, 1.45, 1.45, this._matShadow, 0, 0.048, 0);
        const footHaloMat = Scene3DHelper.makeDecalMat(this._texHollowRing, '#38BDF8', 0.55, true);
        const footHalo = Scene3DHelper.addGroundDecal(root, 1.72, 1.72, footHaloMat, 0, 0.068, 0);

        const dashRing = Scene3DHelper.addGroundDecal(root, 2.2, 2.2, this._matGhostDash, 0, 0.088, 0);
        dashRing.active = false;

        // Crisp 3D Tactical Laser Sight extending from hero forward along aim yaw (turns hot coral when locked onto a zombie!)
        const laserMat = Scene3DHelper.makeUnlitMat('#38BDF8');
        const aimLaser = Scene3DHelper.addBox(this._scene, 0.045, 0.045, 1.0, laserMat, 0, 1.38, 0);
        const aimDot = Scene3DHelper.addSphere(this._scene, 0.24, laserMat, 0, 1.38, 0);
        aimLaser.active = false;
        aimDot.active = false;

        const lightSp = new Laya.Sprite3D();
        lightSp.transform.localPosition = new Laya.Vector3(0, 1.6, 0.95);
        const muzzleLight = lightSp.addComponent(Laya.PointLightCom);
        muzzleLight.color = Scene3DHelper.hexColor('#FDE047');
        muzzleLight.intensity = 0.6;
        muzzleLight.range = 10;
        root.addChild(lightSp);

        this._heroCryoMount = new Laya.Sprite3D();
        this._heroCryoMount.active = false;
        root.addChild(this._heroCryoMount);
        this._heroChakramMount = new Laya.Sprite3D();
        this._heroChakramMount.active = false;
        root.addChild(this._heroChakramMount);

        this._scene.addChild(root);
        return { root, fallbackRoot, legL, legR, glb: null, flashL, flashR, muzzleLight, dashRing, footHalo, footHaloMat, aimLaser, aimDot, laserMat };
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
        const matSkin = Scene3DHelper.makeLitMat('#94A39B');

        const legL = Scene3DHelper.addBox(fallbackRoot, 0.24 * scale, 0.64 * scale, 0.24 * scale, fallbackMat, -0.16 * scale, 0.32 * scale, 0);
        const legR = Scene3DHelper.addBox(fallbackRoot, 0.24 * scale, 0.64 * scale, 0.24 * scale, fallbackMat, 0.16 * scale, 0.32 * scale, 0);
        Scene3DHelper.addBox(fallbackRoot, 0.58 * scale, 0.72 * scale, 0.38 * scale, fallbackMat, 0, 1.0 * scale, 0);
        Scene3DHelper.addBox(fallbackRoot, 0.42 * scale, 0.42 * scale, 0.42 * scale, matSkin, 0, 1.56 * scale, 0.04 * scale);

        // Soft grounded contact shadow under every zombie + distinct archetype ground hazard rings!
        const shadowNode = Scene3DHelper.addGroundDecal(root, 1.32 * scale, 1.32 * scale, this._matShadow, 0, 0.046, 0);
        let auraNode: Laya.Sprite3D | null = null;
        let barrelNode: Laya.Sprite3D | null = null;
        let shieldNode: Laya.Sprite3D | null = null;
        if (z.kind === 'bomber') {
            barrelNode = Scene3DHelper.addCylinder(root, 0.68, 0.92, this._matBarrel, 0, 1.25, -0.42);
            auraNode = Scene3DHelper.addGroundDecal(root, 2.0, 2.0, this._matRingBomber, 0, 0.068, 0);
        } else if (z.kind === 'shield') {
            shieldNode = Scene3DHelper.addBox(root, 1.15, 1.48, 0.14, this._matRiotShield, 0, 1.08, 0.66);
            auraNode = Scene3DHelper.addGroundDecal(root, 1.9, 1.9, this._matRingShield, 0, 0.068, 0);
        } else if (z.kind === 'brute') {
            auraNode = Scene3DHelper.addGroundDecal(root, 2.35, 2.35, this._matRingBrute, 0, 0.068, 0);
        } else if (z.kind === 'spitter') {
            const matSac = Scene3DHelper.makeUnlitMat('#84CC16');
            Scene3DHelper.addSphere(root, 0.56, matSac, 0, 1.26, -0.34);
            auraNode = Scene3DHelper.addGroundDecal(root, 2.1, 2.1, this._matRingSpitter, 0, 0.068, 0);
        } else if (z.kind === 'howler') {
            const matCrest = Scene3DHelper.makeUnlitMat('#F43F5E');
            Scene3DHelper.addBox(root, 0.26, 0.85, 0.62, matCrest, 0, 1.72, -0.08);
            auraNode = Scene3DHelper.addGroundDecal(root, 2.4, 2.4, this._matRingHowler, 0, 0.068, 0);
        } else if (z.kind === 'stalker') {
            const matBlade = Scene3DHelper.makeUnlitMat('#E879F9');
            Scene3DHelper.addBox(root, 0.14, 0.14, 0.88, matBlade, -0.44, 1.05, 0.48);
            Scene3DHelper.addBox(root, 0.14, 0.14, 0.88, matBlade, 0.44, 1.05, 0.48);
            auraNode = Scene3DHelper.addGroundDecal(root, 1.85, 1.85, this._matRingBrute, 0, 0.068, 0);
        }

        this._scene.addChild(root);
        const vis: ZombieVisual = {
            root,
            fallbackRoot,
            fallbackMat,
            baseHex,
            legL,
            legR,
            glb: null,
            shadowNode,
            auraNode,
            shieldNode,
            barrelNode,
            scale,
            flashPhase: 0,
        };
        if (this._zombiePrefab) this._attachZombieGlb(vis);
        return vis;
    }

    // ==================== VFX Pool Spawners ====================

    private _spawnSplat(wx: number, wz: number, dirX: number, dirZ: number, scaleMult = 1): void {
        const item = this._splatPool[this._splatCursor];
        this._splatCursor = (this._splatCursor + 1) % MAX_SPLAT_POOL;
        item.active = true;
        item.maxLife = 4.2;
        item.life = 4.2;
        item.sx = (1.15 + Math.random() * 0.65) * scaleMult;
        item.sz = (1.65 + Math.random() * 0.95) * scaleMult;
        const yawDeg = (Math.atan2(dirX, dirZ) * 180) / Math.PI + (Math.random() - 0.5) * 32;
        item.node.active = true;
        this._tmpV1.setValue(wx + dirX * 0.45, 0.038, wz + dirZ * 0.45);
        item.node.transform.localPosition = this._tmpV1;
        this._tmpV1.setValue(0, yawDeg, 0);
        item.node.transform.localRotationEuler = this._tmpV1;
        this._tmpV1.setValue(item.sx, 1, item.sz);
        item.node.transform.localScale = this._tmpV1;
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

    private _spawnShell(px: number, pz: number, yaw: number, muzzleSide: -1 | 1): void {
        const s = this._shellPool[this._shellCursor];
        this._shellCursor = (this._shellCursor + 1) % MAX_SHELL_POOL;
        const fwdX = Math.sin(yaw);
        const fwdZ = Math.cos(yaw);
        const rightX = -fwdZ;
        const rightZ = fwdX;
        s.active = true;
        s.x = px + fwdX * 0.55 + rightX * (0.34 * muzzleSide);
        s.y = 1.44;
        s.z = pz + fwdZ * 0.55 + rightZ * (0.34 * muzzleSide);
        const outSpd = 2.6 + Math.random() * 1.6;
        s.vx = rightX * muzzleSide * outSpd - fwdX * (0.8 + Math.random() * 0.8);
        s.vy = 3.2 + Math.random() * 1.4;
        s.vz = rightZ * muzzleSide * outSpd - fwdZ * (0.8 + Math.random() * 0.8);
        s.rx = Math.random() * 180;
        s.ry = Math.random() * 180;
        s.vrx = 420 + Math.random() * 360;
        s.vry = 300 + Math.random() * 280;
        s.maxLife = 0.58;
        s.life = 0.58;
        s.node.active = true;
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
        hf.baseS = baseS;
        hf.maxLife = 0.075;
        hf.life = 0.075;
        hf.renderer.sharedMaterial = mat;
        hf.node.active = true;
        this._tmpV1.setValue(wx, wy, wz);
        hf.node.transform.localPosition = this._tmpV1;
        // Tilt quad squarely toward isometric camera (+random spin for crisp comic variety!)
        this._tmpV1.setValue(46, 26 + (Math.random() - 0.5) * 45, (Math.random() - 0.5) * 90);
        hf.node.transform.localRotationEuler = this._tmpV1;
        this._tmpV1.setValue(baseS, 1, baseS);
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

    private _spawnBlast(wx: number, wz: number, radius: number, dur = 0.26): void {
        const b = this._blastPool[this._blastCursor];
        this._blastCursor = (this._blastCursor + 1) % MAX_BLAST_POOL;
        b.active = true;
        b.maxR = Math.max(2.2, radius * 1.45);
        b.maxLife = dur;
        b.life = dur;
        b.node.active = true;
        this._tmpV1.setValue(wx, 0.85, wz);
        b.node.transform.localPosition = this._tmpV1;
        this._tmpV1.setValue(0.6, 0.6, 0.6);
        b.node.transform.localScale = this._tmpV1;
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

    private _launchDyingZombie(zombieId: number, x: number, z: number, knockX: number, knockZ: number, crit: boolean): void {
        const rig = this._zombieVis.get(zombieId);
        if (!rig) return;
        this._zombieVis.delete(zombieId);
        rig.shadowNode.active = false;
        if (rig.auraNode) rig.auraNode.active = false;
        if (this._dyingZombies.length >= MAX_DYING_ZOMBIES) {
            const oldest = this._dyingZombies.shift();
            if (oldest) oldest.rig.root.destroy(true);
        }
        if (rig.glb) {
            Scene3DHelper.setGlbOverrideMat(rig.glb, this._matHitWhite);
            Scene3DHelper.playGlbAnim(rig.glb, 'walk', 0.05);
        } else {
            rig.fallbackMat.albedoColor = Scene3DHelper.hexColor('#FFFFFF');
        }
        const launchSpd = crit ? 10.5 : 7.6;
        const fallYaw = (Math.atan2(knockX, knockZ) * 180) / Math.PI;
        this._dyingZombies.push({
            rig,
            x,
            y: 0,
            z,
            vx: knockX * launchSpd,
            vy: crit ? 3.8 : 2.6,
            vz: knockZ * launchSpd,
            yawDeg: fallYaw + 180,
            fallAxisX: knockX,
            fallAxisZ: knockZ,
            life: 0.38,
            maxLife: 0.38,
            crit,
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
        kill = false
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
        slot.wx = wx + (Math.random() - 0.5) * 0.45;
        slot.wy = wy;
        slot.wz = wz + (Math.random() - 0.5) * 0.45;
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

    private _unlockAudio(): void {
        this._sfx.unlock();
        this._uiSfx.unlock();
    }

    private _setPhase(p: ZrPhase): void {
        this._phase = p;
        this._modalAnim = 0;
        this._mouseDown = false;
        this._ui.setPressed(null);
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
        }
        for (const g of this._ghostPool) {
            g.active = false;
            g.node.active = false;
        }
        for (const hf of this._hitFlashPool) {
            hf.active = false;
            hf.node.active = false;
        }
        for (const dz of this._dyingZombies) dz.rig.root.destroy(true);
        this._dyingZombies.length = 0;
        for (const ab of this._arcBolts) ab.active = false;
        this._lastComboMilestone = 0;
        this._heroBankRoll = 0;
        this._heroKickBack = 0;
        for (const b of this._starbursts) b.active = false;
        for (const r of this._zombieVis.values()) r.root.destroy(true);
        this._zombieVis.clear();
        for (const s of this._soulNodes.values()) s.destroy(true);
        this._soulNodes.clear();
        for (const a of this._acidNodes.values()) a.destroy(true);
        this._acidNodes.clear();
        for (const h of this._hiveNodes.values()) h.root.destroy(true);
        this._hiveNodes.clear();
    }

    private _startSelectedMode(): void {
        this._multiKill.reset();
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
        const cup = this._model.weeklyCup;
        const loc = this._commercialPrefs.locale;
        this._showBanner(`🏆 ${this._model.weeklyWeekKey} · ${cup ? tLoc(loc, cup.nameZh, cup.nameEn) : 'WEEKLY'}`, cup?.accentColor ?? '#F43F5E');
        this._setPhase('play');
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
        this._showBanner(tLoc(this._commercialPrefs.locale, '🎯 暗夜武器实验室 · [1-8] 全武器热切', '🎯 WEAPON LAB · [1-8] ALL 8 WEAPONS'), '#22D3EE');
        this._setPhase('play');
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
            this._multiKill.reset();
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
        this._showBanner(`☠ BOSS RUSH R${roundIdx + 1}/3 · ${this._model.boss?.name ?? ''}`, '#F43F5E');
        this._setPhase('play');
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
        this._showBanner(`D${districtIndex + 1}`, '#67E8F9');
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
        const layout = this._model.startEndlessDistrict(districtNum, Math.random, {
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
        this._showBanner(`∞D${districtNum} · ${layout.biomeName}`, BIOME_META[layout.biome].accent);
        this._setPhase('play');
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
        this._showBanner(`⚙ ${this._model.customCode}`, '#FACC15');
        this._setPhase('play');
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

    private _advanceOrReturn(advance: boolean): void {
        this._bankCurrentPayout();
        if (advance) {
            if (this._model.bossRushMode) {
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
            this._shake = Math.min(SHAKE_MAX, SHAKE_NOVA);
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
            // Intersect aim ray at chest/pistol plane (y = 1.0) so cursor tracks bullet & zombie chest height dead-on!
            const t = (1.0 - this._ray.origin.y) / this._ray.direction.y;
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
                    const sKeys = ['lang', 'keybind', 'shake', 'fov', 'fps', 'audio'];
                    for (let i = 0; i < sKeys.length; i++) {
                        const col = i % 3;
                        const row = Math.floor(i / 3);
                        const x = 276 + col * 246;
                        const y = 266 + row * 112;
                        if (VfxDraw.hitRect(px, py, x, y, 234, 98)) return `set_${sKeys[i]}`;
                    }
                }
                if (!VfxDraw.hitRect(px, py, 250, 184, 780, 332)) return 'armory_close';
                return null;
            }
            // Top-right S1 Season Pass Pill + Mode & Hazard Contracts Strip
            if (VfxDraw.hitRect(px, py, W - 498, 24, 118, 38)) return 'title_pass_pill';
            if (VfxDraw.hitRect(px, py, 80, H - 146, 88, 30)) return 'mode_campaign';
            if (VfxDraw.hitRect(px, py, 174, H - 146, 96, 30)) return 'mode_endless';
            if (VfxDraw.hitRect(px, py, 276, H - 146, 96, 30)) return 'mode_weekly';
            if (VfxDraw.hitRect(px, py, 378, H - 146, 88, 30)) return 'mode_range';
            if (VfxDraw.hitRect(px, py, 472, H - 146, 100, 30)) return 'mode_boss_rush';
            for (let ci = 0; ci < ZR_CONTRACTS.length; ci++) {
                const cx = 584 + ci * 108;
                if (VfxDraw.hitRect(px, py, cx, H - 146, 102, 30)) return `contract_${ZR_CONTRACTS[ci].id}`;
            }
            // Optional unlocked District Selector pills when in Campaign mode & D2+ unlocked
            const maxUnlockedDist = Math.min(ZR_DISTRICTS.length - 1, this._profile.bestDistrict);
            if (!this._selectedEndless && !this._selectedBossRush && !this._selectedWeeklyCup && !this._selectedRange && maxUnlockedDist > 0) {
                const totalW = (maxUnlockedDist + 1) * 56 - 10;
                for (let d = 0; d <= maxUnlockedDist; d++) {
                    const dx = W * 0.5 - totalW * 0.5 + d * 56;
                    if (VfxDraw.hitRect(px, py, dx, H - 182, 46, 26)) return `dist_${d}`;
                }
            }
            // 8 sleek Akimbo / Exotic Weapon silhouette tiles (clean 24px gap before PLAY button at 750!)
            for (let i = 0; i < ZR_WEAPON_ORDER.length; i++) {
                const x = 236 + i * 62;
                if (VfxDraw.hitRect(px, py, x, H - 98, 56, 58)) return `wep_${ZR_WEAPON_ORDER[i]}`;
            }
            if (VfxDraw.hitRect(px, py, 750, H - 100, 154, 62)) return 'start_btn';
            if (Math.hypot(px - 956, py - (H - 69)) <= 34) return 'armory_btn';
            return null;
        }
        if (this._phase === 'boon' && this._model.pendingDraft) {
            for (let i = 0; i < this._model.pendingDraft.length; i++) {
                const x = W * 0.5 - 390 + i * 272;
                if (VfxDraw.hitRect(px, py, x, 194, 236, 296)) return `boon_${i}`;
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
        if (Math.hypot(px - SOUND_CX, py - SOUND_CY) <= 20) return 'sound_btn';
        if (Math.hypot(px - PAUSE_CX, py - PAUSE_CY) <= 20) return 'pause_btn';
        if (this._model.extractionOpen && !this._model.overtimeActive) {
            if (VfxDraw.hitRect(px, py, OVERTIME_BTN_X, OVERTIME_BTN_Y, OVERTIME_BTN_W, OVERTIME_BTN_H)) {
                return 'overtime_btn';
            }
        }
        if (VfxDraw.hitRect(px, py, SKILL_F_X - 28, SKILL_F_Y - 28, 56, 56)) return 'skill_f';
        if (VfxDraw.hitRect(px, py, SKILL_E_X - 28, SKILL_E_Y - 28, 56, 56)) return 'skill_e';
        if (VfxDraw.hitRect(px, py, SKILL_Q_X - 28, SKILL_Q_Y - 28, 56, 56)) return 'skill_q';
        if (VfxDraw.hitRect(px, py, SKILL_R_X - 28, SKILL_R_Y - 28, 56, 56)) return 'skill_r';
        if (VfxDraw.hitRect(px, py, SKILL_G_X - 28, SKILL_G_Y - 28, 56, 56)) return 'skill_g';
        if (VfxDraw.hitRect(px, py, W - 134, H - 106, 116, 24)) return 'branch_btn';
        if (this._model.rangeMode) {
            const rngIds = ['rng_op', 'rng_super', 'rng_boss', 'rng_reset'];
            for (let i = 0; i < rngIds.length; i++) {
                if (VfxDraw.hitRect(px, py, 18, 228 + i * 32, 224, 26)) return rngIds[i];
            }
        }
        if (VfxDraw.hitRect(px, py, SOUL_ORB_X - 78, SOUL_ORB_Y - 30, 152, 60)) return 'nova_btn';
        return null;
    }

    private _onMove(): void {
        this._pointerSeen = true;
        const pt = this._vp.getPointerVirtual();
        const hit = this._hitTestUi(pt.x, pt.y);
        if (this._ui.setHover(hit)) this._uiSfx.playHoverTick();
        if (this._phase === 'play') this._updateAimGround();
    }

    private _onDown(): void {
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
                this._ui.triggerPop('start_btn', pt.x, pt.y, '#38BDF8', 56);
                this._uiSfx.playClickPop(1.15);
                this._startSelectedMode();
            } else if (hit === 'title_pass_pill') {
                this._armoryOpen = true;
                this._armoryTab = 'pass';
                this._armoryAnim = 0;
                this._ui.triggerPop('title_pass_pill', W - 439, 43, '#FACC15', 44);
                this._uiSfx.playClickPop(1.18);
            } else if (hit === 'mode_campaign') {
                this._selectedEndless = false;
                this._selectedBossRush = false;
                this._selectedWeeklyCup = false;
                this._selectedRange = false;
                this._ui.triggerPop('mode_campaign', pt.x, pt.y, '#38BDF8', 36);
                this._uiSfx.playClickPop(1.06);
            } else if (hit === 'mode_endless') {
                this._selectedEndless = true;
                this._selectedBossRush = false;
                this._selectedWeeklyCup = false;
                this._selectedRange = false;
                this._ui.triggerPop('mode_endless', pt.x, pt.y, '#A855F7', 40);
                this._uiSfx.playClickPop(1.14);
            } else if (hit === 'mode_weekly') {
                this._selectedEndless = false;
                this._selectedBossRush = false;
                this._selectedWeeklyCup = true;
                this._selectedRange = false;
                this._ui.triggerPop('mode_weekly', pt.x, pt.y, '#38BDF8', 42);
                this._uiSfx.playClickPop(1.16);
            } else if (hit === 'mode_range') {
                this._selectedEndless = false;
                this._selectedBossRush = false;
                this._selectedWeeklyCup = false;
                this._selectedRange = true;
                this._ui.triggerPop('mode_range', pt.x, pt.y, '#22D3EE', 40);
                this._uiSfx.playClickPop(1.12);
            } else if (hit === 'mode_boss_rush') {
                this._selectedEndless = false;
                this._selectedBossRush = true;
                this._selectedWeeklyCup = false;
                this._selectedRange = false;
                this._ui.triggerPop('mode_boss_rush', pt.x, pt.y, '#F43F5E', 42);
                this._uiSfx.playClickPop(1.18);
            } else if (hit && hit.startsWith('contract_')) {
                const cid = hit.slice(9) as ZrContractId;
                const idx = this._selectedContracts.indexOf(cid);
                if (idx >= 0) this._selectedContracts.splice(idx, 1);
                else this._selectedContracts.push(cid);
                this._ui.triggerPop(hit, pt.x, pt.y, '#FACC15', 36);
                this._uiSfx.playClickPop(idx >= 0 ? 0.94 : 1.16);
            } else if (hit === 'armory_btn') {
                this._armoryOpen = true;
                this._armoryAnim = 0;
                this._ui.triggerPop('armory_btn', 956, H - 69, '#FACC15', 46);
                this._uiSfx.playClickPop(1.12);
            } else if (hit && hit.startsWith('dist_')) {
                this._selectedDistrict = parseInt(hit.slice(5), 10) || 0;
                this._ui.triggerPop(hit, pt.x, pt.y, '#38BDF8', 32);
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
                if (this._model.rangeMode) this._startFiringRange();
                else if (this._model.customMode) this._startCustomRun(6);
                else if (this._model.weeklyCupMode) this._startWeeklyCup(6);
                else if (this._model.endlessMode) this._startEndless(6);
                else this._startCampaign(0);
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
                if (this._model.customMode) this._startCustomRun(6);
                else if (this._model.weeklyCupMode) this._startWeeklyCup(6);
                else if (this._model.endlessMode) this._startEndless(6);
                else this._startCampaign(0);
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
        if (hit === 'overtime_btn') {
            this._activateOvertime();
            return;
        }
        if (hit === 'skill_f') {
            this._dashQueued = true;
            this._ui.triggerPop('skill_f', SKILL_F_X, SKILL_F_Y, '#60A5FA', 44);
            return;
        }
        if (hit === 'skill_q') {
            if (this._model.soulEnergy >= 10) {
                this._turretQueued = true;
                this._ui.triggerPop('skill_q', SKILL_Q_X, SKILL_Q_Y, '#22D3EE', 44);
            } else {
                this._ui.triggerReject('skill_q');
                this._uiSfx.playReject();
            }
            return;
        }
        if (hit === 'skill_r') {
            if (this._model.soulEnergy >= 12) {
                this._cryoQueued = true;
                this._ui.triggerPop('skill_r', SKILL_R_X, SKILL_R_Y, '#67E8F9', 44);
            } else {
                this._ui.triggerReject('skill_r');
                this._uiSfx.playReject();
            }
            return;
        }
        if (hit === 'skill_g') {
            if (this._model.soulEnergy >= 14) {
                this._wingmanQueued = true;
                this._ui.triggerPop('skill_g', SKILL_G_X, SKILL_G_Y, '#FACC15', 46);
            } else {
                this._ui.triggerReject('skill_g');
                this._uiSfx.playReject();
            }
            return;
        }
        if (hit === 'branch_btn') {
            this._branchToggleQueued = true;
            this._uiSfx.playClickPop(1.22);
            return;
        }
        if (hit === 'skill_e' || hit === 'nova_btn') {
            if (this._model.soulEnergy >= 10) {
                this._novaQueued = true;
                this._ui.triggerPop(hit, pt.x, pt.y, '#38BDF8', 60);
            } else {
                this._ui.triggerReject(hit);
                this._uiSfx.playReject();
            }
            return;
        }
        this._updateAimGround();
        this._mouseDown = true;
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
        }
        SettingsStore.save(this.platform, s);
        this._ui.triggerPop(`set_${key}`, cx, cy, '#22D3EE', 42);
        if (!this._uiSfx.muted) this._uiSfx.playClickPop(1.12);
    }

    private _onFrame(rawDt: number): void {
        if (rawDt > 0.001) {
            this._fpsSmooth += (Math.min(120, 1 / rawDt) - this._fpsSmooth) * 0.1;
        }
        const dt = Math.min(ZR_MAX_FRAME_DT, Math.max(0, rawDt));
        this._accum += dt;
        let steps = 0;
        while (this._accum >= ZR_FIXED_DT && steps < 4) {
            this._stepFixed(ZR_FIXED_DT);
            this._accum -= ZR_FIXED_DT;
            steps++;
        }
        if (steps === 4 && this._accum > ZR_FIXED_DT) this._accum = 0;
        this._renderHud();
    }

    private _stepFixed(dt: number): void {
        this._time += dt;
        this._ui.update(dt);
        if (this._phase !== 'play') this._modalAnim = Math.min(1, this._modalAnim + dt * 3.8);
        if (this._armoryOpen) this._armoryAnim = Math.min(1, this._armoryAnim + dt * 5.2);

        this._hpTrail += (this._model.hp / this._model.maxHp - this._hpTrail) * Math.min(1, dt * 4.5);
        if (this._muzzleFlashTimer > 0) this._muzzleFlashTimer = Math.max(0, this._muzzleFlashTimer - dt);
        if (this._shootAnimHold > 0) this._shootAnimHold = Math.max(0, this._shootAnimHold - dt);
        if (this._hurtFlash > 0) this._hurtFlash = Math.max(0, this._hurtFlash - dt * 3.6);
        if (this._comboPop > 0) this._comboPop = Math.max(0, this._comboPop - dt * 7.5);
        if (this._soulOrbPop > 0) this._soulOrbPop = Math.max(0, this._soulOrbPop - dt * 6.5);
        if (this._crosshairRecoil > 0) this._crosshairRecoil = Math.max(0, this._crosshairRecoil - dt * 8.5);
        if (this._hitMarkerTimer > 0) this._hitMarkerTimer = Math.max(0, this._hitMarkerTimer - dt);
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
                if (this._model.endlessMode) this._startEndless(6);
                else this._startCampaign(0);
            } else if (this._phase === 'boon' && this._model.pendingDraft) {
                if (gp.xJust) this._pickBoonIndex(0);
                else if (gp.yJust) this._pickBoonIndex(1);
                else if (gp.bJust) this._pickBoonIndex(2);
            }
        }
        if (this._shake > 0.01) this._shake = Math.max(0, this._shake - dt * SHAKE_DECAY);
        this._fovPunch += (0 - this._fovPunch) * Math.min(1, dt * 13);

        for (let i = 0; i < MAX_SPLAT_POOL; i++) {
            const sp = this._splatPool[i];
            if (!sp.active) continue;
            sp.life -= dt;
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
            sp.life -= dt;
            if (sp.life <= 0) {
                sp.active = false;
                sp.node.active = false;
            } else {
                sp.vy -= 19 * dt;
                sp.x += sp.vx * dt;
                sp.y = Math.max(0.08, sp.y + sp.vy * dt);
                sp.z += sp.vz * dt;
                this._tmpV1.setValue(sp.x, sp.y, sp.z);
                sp.node.transform.localPosition = this._tmpV1;
                const sc = (sp.life / sp.maxLife) * 0.24;
                this._tmpV1.setValue(sc, sc, sc * 1.6);
                sp.node.transform.localScale = this._tmpV1;
            }
        }
        this._multiKill.tick(dt);
        this._dmgArcs.tick(dt);
        this._onboarding.tick(dt);
        for (let i = 0; i < MAX_SHELL_POOL; i++) {
            const sh = this._shellPool[i];
            if (!sh.active) continue;
            sh.life -= dt;
            if (sh.life <= 0) {
                sh.active = false;
                sh.node.active = false;
            } else {
                sh.vy -= 19.5 * dt;
                sh.x += sh.vx * dt;
                sh.y += sh.vy * dt;
                sh.z += sh.vz * dt;
                if (sh.y < 0.06) {
                    sh.y = 0.06;
                    sh.vy = Math.abs(sh.vy) * 0.34;
                    sh.vx *= 0.62;
                    sh.vz *= 0.62;
                    sh.vrx *= 0.55;
                    sh.vry *= 0.55;
                }
                sh.rx += sh.vrx * dt;
                sh.ry += sh.vry * dt;
                this._tmpV1.setValue(sh.x, sh.y, sh.z);
                sh.node.transform.localPosition = this._tmpV1;
                this._tmpV1.setValue(sh.rx, sh.ry, 0);
                sh.node.transform.localRotationEuler = this._tmpV1;
                const fade = Math.min(1, sh.life / 0.16);
                this._tmpV1.setValue(0.06 * fade, 0.06 * fade, 0.17 * fade);
                sh.node.transform.localScale = this._tmpV1;
            }
        }
        for (let i = 0; i < this._ringPool.length; i++) {
            const r = this._ringPool[i];
            if (!r.active) continue;
            r.life -= dt;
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
            hf.life -= dt;
            if (hf.life <= 0) {
                hf.active = false;
                hf.node.active = false;
            } else {
                const p = hf.life / hf.maxLife;
                const sc = hf.baseS * (0.45 + p * 0.95);
                this._tmpV1.setValue(sc, 1, sc);
                hf.node.transform.localScale = this._tmpV1;
            }
        }
        for (let i = 0; i < MAX_WISP_POOL; i++) {
            const w = this._wispPool[i];
            if (!w.active) continue;
            w.t += dt;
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
            b.life -= dt;
            if (b.life <= 0) {
                b.active = false;
                b.node.active = false;
            } else {
                const p = 1 - b.life / b.maxLife;
                const sc = p < 0.35 ? b.maxR * (0.35 + (p / 0.35) * 0.65) : b.maxR * (1 - (p - 0.35) / 0.65);
                this._tmpV1.setValue(sc, sc * 0.72, sc);
                b.node.transform.localScale = this._tmpV1;
            }
        }
        for (let i = 0; i < this._ghostPool.length; i++) {
            const gh = this._ghostPool[i];
            if (!gh.active) continue;
            gh.life -= dt;
            if (gh.life <= 0) {
                gh.active = false;
                gh.node.active = false;
            } else {
                const p = 1 - gh.life / gh.maxLife;
                gh.y += gh.vy * dt;
                const sc = (gh.baseS + (gh.endS - gh.baseS) * p) * (1 - p * 0.45);
                this._tmpV1.setValue(gh.x, gh.y, gh.z);
                gh.node.transform.localPosition = this._tmpV1;
                this._tmpV1.setValue(sc, 1, sc);
                gh.node.transform.localScale = this._tmpV1;
            }
        }
        for (let i = this._dyingZombies.length - 1; i >= 0; i--) {
            const dz = this._dyingZombies[i];
            dz.life -= dt;
            if (dz.life <= 0) {
                dz.rig.root.destroy(true);
                this._dyingZombies.splice(i, 1);
                continue;
            }
            const p = 1 - dz.life / dz.maxLife;
            const damp = Math.exp(-8.5 * dt);
            dz.vx *= damp;
            dz.vz *= damp;
            dz.vy -= 18 * dt;
            dz.x += dz.vx * dt;
            dz.z += dz.vz * dt;
            dz.y = Math.max(0, dz.y + dz.vy * dt);

            this._tmpV1.setValue(dz.x, dz.y, dz.z);
            dz.rig.root.transform.localPosition = this._tmpV1;
            // Dramatic backward knockback fall-flat tumble (-92 deg pitch!)
            const fallPitch = -Math.min(1, p * 2.3) * 92;
            this._tmpV1.setValue(fallPitch, dz.yawDeg, dz.crit ? p * 34 : 0);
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
        for (let i = 0; i < MAX_STARBURST_POOL; i++) {
            const sb = this._starbursts[i];
            if (!sb.active) continue;
            sb.wy += dt * (sb.isTextTag ? 1.55 : sb.crit || sb.kill ? 1.65 : 1.25);
            sb.life -= dt;
            if (sb.life <= 0) sb.active = false;
        }
        for (let i = 0; i < MAX_ARC_BOLTS; i++) {
            const ab = this._arcBolts[i];
            if (!ab.active) continue;
            ab.life -= dt;
            if (ab.life <= 0) ab.active = false;
        }

        // Animate ambient firefly motes & reactive parked SUV bounce / hazard blinkers!
        const lowGfx = this._settings.gfxQuality === 'medium';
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
            if (c.hitBounce > 0.005) {
                c.hitBounce = Math.max(0, c.hitBounce - dt * 6.5);
                const rock = Math.sin(c.hitBounce * Math.PI * 3) * c.hitBounce * 4.5;
                this._tmpV1.setValue(rock, c.rotY, rock * 0.6);
                c.group.transform.localRotationEuler = this._tmpV1;
                const sq = 1 + Math.sin(c.hitBounce * Math.PI) * 0.05;
                this._tmpV1.setValue(sq, 1 - (sq - 1) * 0.8, sq);
                c.group.transform.localScale = this._tmpV1;
            } else if (c.hitBounce > 0) {
                c.hitBounce = 0;
                this._tmpV1.setValue(0, c.rotY, 0);
                c.group.transform.localRotationEuler = this._tmpV1;
                this._tmpV1.setValue(1, 1, 1);
                c.group.transform.localScale = this._tmpV1;
            }
            if (c.hazardTimer > 0) {
                c.hazardTimer = Math.max(0, c.hazardTimer - dt);
                c.hazardNode.active = c.hazardTimer > 0 && Math.floor(this._time * 12) % 2 === 0;
            } else if (c.hazardNode.active) {
                c.hazardNode.active = false;
            }
        }

        // Adaptive 4-Layer Midnight Synthwave Dynamic BGM Sequencer (Explore -> Combat -> Boss P1 -> Boss P2 / Blood-Moon!)
        const mBgm = this._model;
        this._bgm.tick(
            dt,
            {
                playing: this._phase === 'play',
                bossAlive: Boolean(mBgm.boss && mBgm.boss.alive),
                bossPhase: mBgm.boss?.phase ?? 1,
                frenzyTrigger: mBgm.overtimeActive || mBgm.overdriveTimer > 0 || mBgm.combo >= 20,
                inCombat: mBgm.getAliveZombieCount() > 0 && (mBgm.combo >= 1 || this._firedOnce),
            },
            this._sfx.muted,
            false,
            this._sfx.getAudioContext()
        );

        if (this._phase === 'play') {
            // Fade micro control hint gently once player has both moved and fired (zero blocking!)
            if (this._movedOnce && this._firedOnce && this._hintAlpha > 0) {
                this._hintAlpha = Math.max(0, this._hintAlpha - dt * 1.4);
            }

            // Re-project cursor aim onto world plane EVERY fixed step (or Twin-Stick Gamepad / Mobile Right-Stick / Auto-Assist!)
            let autoFire = false;
            const stickAimX = gp.connected && Math.hypot(gp.rx, gp.ry) > 0.2 ? gp.rx : this._aimJoyActive ? this._aimJoyX : 0;
            const stickAimY = gp.connected && Math.hypot(gp.rx, gp.ry) > 0.2 ? gp.ry : this._aimJoyActive ? this._aimJoyY : 0;
            const hasManualStickAim = Math.hypot(stickAimX, stickAimY) > 0.22;
            if (hasManualStickAim) {
                const aimWorldDx = stickAimX * CAM_COS + stickAimY * CAM_SIN;
                const aimWorldDz = -stickAimX * CAM_SIN + stickAimY * CAM_COS;
                this._aimWorldX = this._model.px + aimWorldDx * 8.0;
                this._aimWorldZ = this._model.pz + aimWorldDz * 8.0;
                autoFire = true;
            } else if (this._touchMode && !this._mouseDown) {
                let bestD = 12.5;
                let tx = this._model.px + Math.sin(this._model.yaw) * 6;
                let tz = this._model.pz + Math.cos(this._model.yaw) * 6;
                for (let i = 0; i < this._model.zombies.length; i++) {
                    const z = this._model.zombies[i];
                    if (!z.alive) continue;
                    const d = Math.hypot(z.x - this._model.px, z.z - this._model.pz);
                    if (d < bestD) {
                        bestD = d;
                        tx = z.x;
                        tz = z.z;
                        autoFire = true;
                    }
                }
                this._aimWorldX = tx;
                this._aimWorldZ = tz;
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
                novaPressed: this._novaQueued || (gp.connected && (gp.bJust || gp.ltJust)),
                dashPressed: this._dashQueued || (gp.connected && (gp.aJust || gp.lbJust)),
                turretPressed: this._turretQueued || (gp.connected && gp.xJust),
                cryoPressed: this._cryoQueued || (gp.connected && gp.yJust),
                wingmanPressed: this._wingmanQueued || (gp.connected && gp.rbJust),
                branchTogglePressed: this._branchToggleQueued,
            });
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
            if (this._briefingTimer > 0) {
                this._briefingTimer = Math.max(0, this._briefingTimer - dt);
            }
            if (ev.branchToggled) {
                const bSpec = ZR_WEAPON_BRANCHES[ev.branchToggled.weapon][ev.branchToggled.slot];
                if (!this._profile.weaponBranches) this._profile.weaponBranches = {};
                this._profile.weaponBranches[ev.branchToggled.weapon] = ev.branchToggled.slot;
                this._saveProfile();
                this._showBanner(`分支 ${ev.branchToggled.slot} · ${bSpec.name}`, bSpec.accentColor);
            }

            if (ev.fired) {
                this._firedOnce = true;
                this._sfx.playPistol(ev.muzzleSide, this._model.weaponId);
                this._muzzleFlashMax =
                    this._model.weaponId === 'plasma_gl' || this._model.weaponId === 'sawed_shotgun' || this._model.weaponId === 'soul_revolver'
                        ? 0.088
                        : 0.062;
                this._muzzleFlashTimer = this._muzzleFlashMax;
                this._muzzleFlashSpin = Math.random() * 180;
                this._shootAnimHold = 0.25;
                this._heroKickBack =
                    this._model.weaponId === 'plasma_gl'
                        ? 0.16
                        : this._model.weaponId === 'sawed_shotgun'
                          ? 0.14
                          : this._model.weaponId === 'soul_revolver'
                            ? 0.11
                            : 0.065;
                this._crosshairRecoil = Math.min(
                    1.35,
                    this._crosshairRecoil + (this._model.weaponId === 'plasma_gl' || this._model.weaponId === 'sawed_shotgun' ? 0.95 : 0.52)
                );
                // Eject gleaming brass shell casing for ballistic weapons (skip on energy Arc Taser & Plasma GL!)
                if (this._model.weaponId !== 'arc_taser' && this._model.weaponId !== 'plasma_gl') {
                    this._spawnShell(this._model.px, this._model.pz, this._model.yaw, ev.muzzleSide);
                }
                if (this._model.weaponId === 'sawed_shotgun') {
                    this._spawnShell(this._model.px, this._model.pz, this._model.yaw, ev.muzzleSide);
                    this._shake = Math.min(SHAKE_MAX, Math.max(this._shake, SHAKE_SHOT_SHOTGUN));
                } else if (this._model.weaponId === 'plasma_gl') {
                    this._shake = Math.min(SHAKE_MAX, Math.max(this._shake, 0.55));
                } else if (SHAKE_SHOT_NORMAL > 0) {
                    this._shake = Math.min(SHAKE_MAX, Math.max(this._shake, SHAKE_SHOT_NORMAL));
                }
            }
            for (let i = 0; i < ev.lightningArcs.length; i++) {
                const arc = ev.lightningArcs[i];
                this._spawnArcBolt(arc.x1, arc.z1, arc.x2, arc.z2, 0.22);
                this._spawnSparks(arc.x2, 1.25, arc.z2, 0, 0, 6, this._matSparkBlue);
                this._spawnRing(arc.x2, arc.z2, 0.45, 1.85, 0.2, this._matRingShield);
            }
            if (ev.dashTriggered) {
                this._markOnboarding('dash');
                this._sfx.playDash();
                this._fovPunch = 1.25;
                this._dashGhostTimer = 0;
                this._spawnRing(this._model.px, this._model.pz, 0.85, 2.8, 0.24, this._matRingShield);
            }
            if (this._model.dashTimer > 0) {
                this._dashGhostTimer -= dt;
                if (this._dashGhostTimer <= 0) {
                    this._dashGhostTimer = 0.035;
                    this._spawnGhost(this._model.px, 0.09, this._model.pz, 1.85, 0.55, 0.24, this._matGhostDash, 0.08);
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
                this._shake = Math.min(SHAKE_MAX, SHAKE_NOVA);
                this._fovPunch = -1.6;
                this._spawnRing(this._model.px, this._model.pz, 1.2, this._model.novaWaveRadius * 1.4, 0.36, this._matRingShield);
                this._showBanner('SOUL NOVA', '#38BDF8');
            }
            if (ev.turretDeployed) {
                this._markOnboarding('nova_tech');
                const td = ev.turretDeployed;
                this._sfx.playSoulSaved();
                this._spawnRing(td.x, td.z, 0.7, 3.2, 0.32, td.kind === 'sentry' ? this._matRingShield : this._matRingCrit);
                this._showBanner(td.kind === 'sentry' ? 'SENTRY ONLINE' : 'CRYO BEACON', td.kind === 'sentry' ? '#22D3EE' : '#67E8F9');
            }
            if (ev.wingmanDeployed) {
                this._markOnboarding('nova_tech');
                this._sfx.playSoulSaved();
                this._spawnRing(this._model.px, this._model.pz, 0.9, 4.2, 0.36, this._matRingCrit);
                this._showBanner(tLoc(locZ, '✦ 幽灵伴飞翼机上线 22s!', '✦ SOUL WINGMAN ONLINE 22s!'), '#FACC15');
            }
            if (ev.stalkerBlinked) {
                this._spawnRing(ev.stalkerBlinked.x, ev.stalkerBlinked.z, 0.6, 2.8, 0.25, this._matRingBrute);
            }
            if (ev.convoyArrived) {
                this._sfx.playNova();
                this._showBanner(tLoc(locZ, '装甲撤离车抵达 · EMP 清场!', 'CONVOY ARRIVED · EMP CLEAR!'), '#4ADE80');
            }
            if (ev.empTriggered) {
                const em = ev.empTriggered;
                this._sfx.playNova();
                this._spawnRing(em.x, em.z, 1.0, 12.5, 0.42, this._matRingShield);
                this._spawnStarburst(em.x, 2.4, em.z, 'EMP SURGE!', true, true, '#22D3EE', true);
                this._showBanner('EMP SURGE!', '#22D3EE');
            }
            if (ev.crateClaimed) {
                const cr = ev.crateClaimed;
                this._sfx.playSoulSaved();
                this._spawnRing(cr.x, cr.z, 0.9, 4.4, 0.36, this._matRingCrit);
                this._spawnStarburst(cr.x, 2.3, cr.z, 'OVERDRIVE!', true, true, '#FACC15', true);
                this._showBanner('OVERDRIVE 6.5s', '#FACC15');
            }
            if (ev.generatorHacked) {
                const gn = ev.generatorHacked;
                this._sfx.playSoulSaved();
                this._spawnRing(gn.x, gn.z, 1.0, 5.2, 0.38, this._matRingCrit);
                this._spawnStarburst(gn.x, 2.3, gn.z, 'GRID +18⚡', true, true, '#4ADE80', true);
                this._showBanner('POWER RESTORED!', '#4ADE80');
            }
            if (ev.hiveDestroyed) {
                const hv = ev.hiveDestroyed;
                this._sfx.playExplosion();
                this._spawnRing(hv.x, hv.z, 1.2, 6.2, 0.4, this._matRingKill);
                this._spawnStarburst(hv.x, 2.5, hv.z, '血巢摧毁!', true, true, '#F43F5E', true);
                this._showBanner(`血巢摧毁 · 剩余 ${this._model.getRemainingHives()}`, '#F43F5E');
            }
            if (ev.howlerBuffed) {
                for (let zi = 0; zi < this._model.zombies.length; zi++) {
                    const hz = this._model.zombies[zi];
                    if (hz.alive && hz.kind === 'howler') {
                        this._spawnRing(hz.x, hz.z, 0.8, 6.4, 0.35, this._matRingHowler);
                    }
                }
            }
            if (ev.bossSpawned) {
                this._sfx.playExplosion();
                if (this._settings.rumbleEnabled) this._gamepad.rumble(150, 0.5, 0.85);
                const b = this._model.boss;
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
                this._sfx.playExplosion();
                this._bossPhase2AlertTimer = 3.2;
                this._shake = SHAKE_MAX;
                this._fovPunch = -2.2;
                if (this._settings.rumbleEnabled) this._gamepad.rumble(200, 0.65, 0.95);
                if (this._model.boss) {
                    this._spawnRing(this._model.boss.x, this._model.boss.z, 1.0, 9.0, 0.45, this._matRingKill);
                }
                this._showBanner('⚠ 暴君二阶段狂暴 · 二连冲锋!', '#F97316');
            }
            if (ev.bossSlam) {
                const bs = ev.bossSlam;
                this._sfx.playExplosion();
                this._shake = Math.min(SHAKE_MAX, SHAKE_EXPLOSION);
                if (this._settings.rumbleEnabled) this._gamepad.rumble(110, 0.45, 0.75);
                this._spawnRing(bs.x, bs.z, 1.2, 9.6, 0.42, this._matRingKill);
            }
            if (ev.bossStunned) {
                this._sfx.playClank();
                if (this._settings.rumbleEnabled) this._gamepad.rumble(90, 0.4, 0.65);
                this._showBanner('BOSS STUNNED · ×1.55!', '#FACC15');
            }
            if (ev.bossDefeated) {
                this._sfx.playExplosion();
                this._sfx.playSoulSaved();
                if (this._settings.rumbleEnabled) this._gamepad.rumble(240, 0.7, 1.0);
                if (this._model.boss) this._recordCodexKill(`boss_${this._model.boss.variant}`);
                this._unlockAchievement('juggernaut_down');
                this._advanceSeasonBounty('boss_clear', 1);
                this._showBanner('BOSS ELIMINATED! +140', '#FACC15');
            }
            for (let i = 0; i < ev.explosions.length; i++) {
                const ex = ev.explosions[i];
                this._sfx.playExplosion();
                this._shake = Math.min(SHAKE_MAX, Math.max(this._shake, SHAKE_EXPLOSION));
                this._spawnBlast(ex.x, ex.z, ex.radius);
                this._spawnRing(ex.x, ex.z, 0.9, ex.radius * 2.1, 0.32, this._matRingKill);
                this._spawnRing(ex.x, ex.z, 0.5, ex.radius * 1.45, 0.22, this._matRingCrit);
                this._spawnSplat(ex.x, ex.z, 1, 0, 2.2);
                this._spawnSparks(ex.x, 1.2, ex.z, 0, 0, 16, this._matSparkEmber);
                this._spawnStarburst(ex.x, 2.2, ex.z, 'BOOM!', true, true, '#F97316', true);
            }
            if (ev.collateralHit) {
                this._sfx.playCarHit();
                this._spawnSparks(ev.collateralHit.x, 1.0, ev.collateralHit.z, 0, 0, 7, this._matSparkCyan);
                this._spawnRing(ev.collateralHit.x, ev.collateralHit.z, 0.4, 1.5, 0.18, this._matRingCrit);
                this._spawnStarburst(ev.collateralHit.x, 1.85, ev.collateralHit.z, '-$', false, true, '#FACC15');
                // Physically rock the struck parked SUV & flash its amber hazard lights!
                for (let ci = 0; ci < this._carSlots.length; ci++) {
                    const c = this._carSlots[ci];
                    if (Math.hypot(c.x - ev.collateralHit.x, c.z - ev.collateralHit.z) <= c.sx * 0.85) {
                        c.hitBounce = 1.0;
                        c.hazardTimer = 0.72;
                        break;
                    }
                }
            }
            if (ev.soulSaved) {
                this._markOnboarding('soul');
                this._advanceSeasonBounty('parry_or_rescue', 1);
                this._sfx.playSoulSaved();
                this._soulOrbPop = 1.0;
                this._spawnRing(
                    ev.soulSaved.x,
                    ev.soulSaved.z,
                    0.8,
                    3.8,
                    0.34,
                    ev.soulSaved.isVip ? this._matRingCrit : this._matRingShield
                );
                this._spawnSparks(ev.soulSaved.x, 1.2, ev.soulSaved.z, 0, 0, 10, this._matSparkBlue);
                this._spawnStarburst(
                    ev.soulSaved.x,
                    2.3,
                    ev.soulSaved.z,
                    ev.soulSaved.isVip ? 'VIP ×1.8!' : '+SOUL',
                    true,
                    true,
                    ev.soulSaved.isVip ? '#FACC15' : '#38BDF8'
                );
            }
            if (ev.extractionOpened) {
                this._showBanner('绿圈撤离开启 · [X] 血月加时×1.8', '#4ADE80');
            }
            if (ev.playerHurt) {
                this._sfx.duckOnHurt();
                this._hurtFlash = 1.0;
                if (ev.playerHurtAngle !== null) {
                    this._dmgArcs.push(ev.playerHurtAngle, 1.0);
                }
                this._shake = Math.min(SHAKE_MAX, SHAKE_HURT);
                this._spawnRing(this._model.px, this._model.pz, 0.7, 2.6, 0.22, this._matRingKill);
                if (ev.gutsTriggered) {
                    this._fovPunch = -1.5;
                    this._showBanner('LAST STAND · 1 HP', '#FACC15');
                }
            }
            let frameKills = 0;
            let frameCrits = 0;
            for (let i = 0; i < ev.hits.length; i++) {
                const h = ev.hits[i];
                if (!h.blocked && h.kill) frameKills++;
                if (!h.blocked && h.crit) frameCrits++;
                this._comboPop = 1.0;
                if (h.combo >= 15) this._advanceSeasonBounty('style_or_combo', 1);
                // Combo milestone visual & audio celebration at 10x, 20x, 30x...
                const milestone = Math.floor(h.combo / 10) * 10;
                if (milestone >= 10 && milestone > this._lastComboMilestone) {
                    this._lastComboMilestone = milestone;
                    this._sfx.playMilestone(milestone);
                    this._spawnRing(this._model.px, this._model.pz, 1.1, 4.4, 0.34, milestone >= 20 ? this._matRingCrit : this._matRingBrute);
                }
                if (h.blocked) {
                    this._sfx.playClank();
                    this._shieldMarkerTimer = 0.14;
                    this._spawnHitFlash(h.x, 1.25, h.z, 1.25, this._matHitStarBlue);
                    this._spawnSparks(h.x, 1.25, h.z, -h.knockX, -h.knockZ, 6, this._matSparkBlue);
                    this._spawnRing(h.x, h.z, 0.55, 1.85, 0.19, this._matRingShield);
                } else {
                    this._sfx.playHit(h.combo, h.kill, h.crit);
                    this._hitMarkerTimer = 0.11;
                    this._spawnHitFlash(
                        h.x - h.knockX * 0.35,
                        1.28,
                        h.z - h.knockZ * 0.35,
                        h.kill ? 1.75 : h.crit ? 1.55 : 1.05,
                        h.crit || h.kill ? this._matHitStarGold : this._matHitStarWhite
                    );
                    this._spawnSplat(h.x, h.z, h.knockX, h.knockZ, h.kill ? 1.45 : 0.82);
                    this._spawnSparks(
                        h.x,
                        1.2,
                        h.z,
                        h.knockX,
                        h.knockZ,
                        h.kill ? 11 : h.crit ? 7 : 4,
                        h.kill ? this._matSparkEmber : this._matSparkCyan
                    );
                    this._spawnStarburst(
                        h.x,
                        1.65,
                        h.z,
                        `${h.dmg}`,
                        h.crit,
                        false,
                        h.crit ? '#FDE047' : h.kill ? '#FB923C' : '#FFFFFF',
                        h.kill
                    );
                    if (h.kill) {
                        if (h.zombieId !== 999999) this._recordCodexKill(h.zombieKind);
                        this._killMarkerTimer = 0.19;
                        if (SHAKE_KILL > 0) this._shake = Math.min(SHAKE_MAX, Math.max(this._shake, SHAKE_KILL));
                        // Rich ZERO-shake visual kill payoff: knockback tumble-collapse + expanding hollow neon ring + homing soul wisp!
                        this._launchDyingZombie(h.zombieId, h.x, h.z, h.knockX, h.knockZ, h.crit);
                        this._spawnRing(
                            h.x,
                            h.z,
                            0.75,
                            h.crit ? 3.5 : 2.75,
                            0.28,
                            h.crit ? this._matRingCrit : this._matRingKill
                        );
                        this._spawnWisp(h.x, h.z);
                        if (h.crit || h.zombieKind === 'brute' || h.zombieKind === 'shield') {
                            this._spawnWisp(h.x, h.z);
                        }
                    } else if (h.crit) {
                        this._killMarkerTimer = Math.max(this._killMarkerTimer, 0.13);
                        this._spawnRing(h.x, h.z, 0.5, 1.9, 0.17, this._matRingCrit);
                    } else {
                        this._spawnRing(h.x, h.z, 0.42, 1.35, 0.14, this._matRingHit);
                    }
                }
            }
            if (frameKills > 0) {
                this._advanceSeasonBounty('kills', frameKills);
                const mk = this._multiKill.registerKills(frameKills);
                if (mk) this._sfx.playMilestone(mk.count * 10);
            }
            if (frameCrits > 0) {
                this._advanceSeasonBounty('aerial_or_crit', frameCrits);
            }
            if (this._model.combo === 0) this._lastComboMilestone = 0;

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
        const rightX = -fwdZ;
        const rightZ = fwdX;

        // Physical weight: elastic recoil kickback & smooth lateral strafe banking!
        this._heroKickBack *= dt > 0 ? Math.exp(-26 * dt) : 0;
        const latSpd = m.vx * rightX + m.vz * rightZ;
        const targetBank = Math.max(-6, Math.min(6, -latSpd * 0.55));
        this._heroBankRoll += (targetBank - this._heroBankRoll) * (dt > 0 ? Math.min(1, dt * 14) : 1);

        this._tmpV1.setValue(m.px - fwdX * this._heroKickBack, 0, m.pz - fwdZ * this._heroKickBack);
        this._heroVis.root.transform.localPosition = this._tmpV1;
        this._tmpV1.setValue(0, (m.yaw * 180) / Math.PI, this._heroBankRoll);
        this._heroVis.root.transform.localRotationEuler = this._tmpV1;

        // Reactive diegetic foot halo (skin-tinted -> violet at 10x combo -> blazing gold at 20x!)
        const activeSkin = ZR_SKINS.find((s) => s.id === this._profile.equippedSkin) ?? ZR_SKINS[0];
        const haloPulse = 1 + Math.sin(this._time * 5.2) * 0.045 + this._comboPop * 0.09;
        this._tmpV1.setValue(1.74 * haloPulse, 1, 1.74 * haloPulse);
        this._heroVis.footHalo.transform.localScale = this._tmpV1;
        const haloHex =
            m.combo >= 20
                ? '#FACC15'
                : m.combo >= 10
                  ? '#C084FC'
                  : activeSkin.id !== 'cobalt_ops'
                    ? activeSkin.haloHex
                    : ZR_WEAPONS[m.weaponId].accentColor;
        this._heroVis.footHaloMat.albedoColor = Scene3DHelper.hexColor(haloHex, m.combo >= 10 || activeSkin.id !== 'cobalt_ops' ? 0.82 : 0.52);

        const spd = Math.hypot(m.vx, m.vz);
        const isMoving = spd > 0.35;
        const isShooting = this._shootAnimHold > 0 || (this._phase === 'play' && this._mouseDown);
        if (this._heroVis.glb) {
            if (this._phase !== 'play') {
                Scene3DHelper.playGlbAnim(this._heroVis.glb, 'idle', 1.0, false, 0.16);
            } else if (m.dashTimer > 0) {
                Scene3DHelper.playGlbAnim(this._heroVis.glb, 'dash', 1.35, false, 0.06);
            } else if (isShooting && isMoving) {
                const runSpd = Math.max(0.95, Math.min(1.55, spd / 6.2));
                const moveDot = (m.vx * fwdX + m.vz * fwdZ) / Math.max(0.01, spd);
                const clip = moveDot < -0.25 ? 'back_run_shoot' : 'run_shoot';
                Scene3DHelper.playGlbAnim(this._heroVis.glb, clip, runSpd, false, 0.12);
            } else if (isShooting) {
                Scene3DHelper.playGlbAnim(this._heroVis.glb, 'shoot', 1.65, false, 0.1);
            } else if (isMoving) {
                const runSpd = Math.max(0.95, Math.min(1.55, spd / 6.2));
                Scene3DHelper.playGlbAnim(this._heroVis.glb, 'run', runSpd, false, 0.14);
            } else {
                Scene3DHelper.playGlbAnim(this._heroVis.glb, 'idle', 1.0, false, 0.18);
            }
        } else {
            const stride = spd > 0.5 ? Math.sin(this._time * 14) * 32 : 0;
            this._tmpV1.setValue(stride, 0, 0);
            this._heroVis.legL.transform.localRotationEuler = this._tmpV1;
            this._tmpV1.setValue(-stride, 0, 0);
            this._heroVis.legR.transform.localRotationEuler = this._tmpV1;
        }

        const flashOn = this._muzzleFlashTimer > 0;
        const flashP = flashOn ? this._muzzleFlashTimer / Math.max(0.001, this._muzzleFlashMax) : 0;
        const wepFlashMult =
            m.weaponId === 'plasma_gl'
                ? 1.55
                : m.weaponId === 'sawed_shotgun'
                  ? 1.45
                  : m.weaponId === 'soul_revolver'
                    ? 1.3
                    : m.weaponId === 'arc_taser'
                      ? 1.18
                      : 1.0;
        const flashScale = (0.55 + flashP * 0.85) * wepFlashMult;
        this._heroVis.flashL.active = flashOn && m.muzzleSide === -1;
        this._heroVis.flashR.active = flashOn && m.muzzleSide === 1;
        if (flashOn) {
            const activeFlash = m.muzzleSide === -1 ? this._heroVis.flashL : this._heroVis.flashR;
            this._tmpV1.setValue(flashScale, flashScale, flashScale * (0.9 + flashP * 0.45));
            activeFlash.transform.localScale = this._tmpV1;
            this._tmpV1.setValue(0, 0, this._muzzleFlashSpin);
            activeFlash.transform.localRotationEuler = this._tmpV1;
        }
        this._heroVis.muzzleLight.color = Scene3DHelper.hexColor(ZR_WEAPONS[m.weaponId].accentColor);
        this._heroVis.muzzleLight.intensity = flashOn ? 5.2 * wepFlashMult : 0.7;
        this._heroVis.dashRing.active = m.dashTimer > 0;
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

        // 3D Tactical Laser Sight: projects from hero barrels along aim yaw, snapping to closest zombie in line of fire!
        if (this._phase === 'play' && this._pointerSeen) {
            const cursorDist = Math.hypot(this._aimWorldX - m.px, this._aimWorldZ - m.pz);
            let laserLen = Math.max(1.2, Math.min(11.5, cursorDist));
            let lockedZombie = false;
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
                        lockedZombie = true;
                    }
                }
            }
            const startOff = 0.88;
            const beamLen = Math.max(0.3, laserLen - startOff);
            const midD = startOff + beamLen * 0.5;
            this._heroVis.aimLaser.active = true;
            this._heroVis.aimDot.active = lockedZombie;
            this._tmpV1.setValue(m.px + fwdX * midD, 1.38, m.pz + fwdZ * midD);
            this._heroVis.aimLaser.transform.localPosition = this._tmpV1;
            this._tmpV1.setValue(0, (m.yaw * 180) / Math.PI, 0);
            this._heroVis.aimLaser.transform.localRotationEuler = this._tmpV1;
            const thick = lockedZombie ? 0.06 : 0.036;
            this._tmpV1.setValue(thick, thick, beamLen);
            this._heroVis.aimLaser.transform.localScale = this._tmpV1;
            if (lockedZombie) {
                this._tmpV1.setValue(m.px + fwdX * laserLen, 1.38, m.pz + fwdZ * laserLen);
                this._heroVis.aimDot.transform.localPosition = this._tmpV1;
            }
            this._heroVis.laserMat.albedoColor = lockedZombie
                ? Scene3DHelper.hexColor('#FB7185')
                : Scene3DHelper.hexColor(activeSkin.id !== 'cobalt_ops' ? activeSkin.laserHex : ZR_WEAPONS[m.weaponId].accentColor);
        } else {
            this._heroVis.aimLaser.active = false;
            this._heroVis.aimDot.active = false;
        }

        // 100% Hero-Focused Camera Lock (+ subtle bounded aim look-ahead <= 0.75m) with curbed micro-shake!
        let desiredLeadX = 0;
        let desiredLeadZ = 0;
        if (this._phase === 'play' && this._pointerSeen) {
            const adx = this._aimWorldX - m.px;
            const adz = this._aimWorldZ - m.pz;
            const ad = Math.hypot(adx, adz);
            if (ad > 0.4) {
                const leadMag = Math.min(0.75, ad * 0.08);
                desiredLeadX = (adx / ad) * leadMag;
                desiredLeadZ = (adz / ad) * leadMag;
            }
        }
        if (dt <= 0) {
            this._camLeadX = desiredLeadX;
            this._camLeadZ = desiredLeadZ;
            this._camX = m.px + this._camLeadX;
            this._camZ = m.pz + this._camLeadZ;
        } else {
            const leadK = 1 - Math.exp(-8 * dt);
            this._camLeadX += (desiredLeadX - this._camLeadX) * leadK;
            this._camLeadZ += (desiredLeadZ - this._camLeadZ) * leadK;
            const followK = 1 - Math.exp(-14 * dt);
            this._camX += (m.px + this._camLeadX - this._camX) * followK;
            this._camZ += (m.pz + this._camLeadZ - this._camZ) * followK;
        }
        const shakeAmp = SHAKE_WORLD_AMP * this._settings.shakeScale;
        const sx = (Math.random() - 0.5) * this._shake * shakeAmp;
        const sz = (Math.random() - 0.5) * this._shake * shakeAmp;
        this._tmpV1.setValue(this._camX + CAM_OFFSET_X + sx, CAM_OFFSET_Y, this._camZ + CAM_OFFSET_Z + sz);
        this._camera.transform.position = this._tmpV1;
        this._tmpV2.setValue(this._camX, 0.85, this._camZ);
        this._camera.transform.lookAt(this._tmpV2, this._tmpV3, false, true);
        this._camera.fieldOfView = BASE_FOV + this._settings.fovOffset * 0.5 + this._fovPunch;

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

        // Sync Spitter Acid Pools (pulsing neon-lime ground bio-hazards!)
        const aliveAcid = new Set<number>();
        for (let i = 0; i < m.acidPools.length; i++) {
            const ap = m.acidPools[i];
            aliveAcid.add(ap.id);
            let node = this._acidNodes.get(ap.id);
            if (!node) {
                node = Scene3DHelper.addGroundDecal(this._scene, ap.radius * 2.1, ap.radius * 2.1, this._matAcidPool, ap.x, 0.055, ap.z);
                this._acidNodes.set(ap.id, node);
            }
            const pulse = 0.92 + Math.sin(this._time * 7 + ap.id) * 0.08;
            const fade = Math.min(1, ap.life / 0.8);
            this._tmpV1.setValue(ap.radius * 2.1 * pulse * fade, 1, ap.radius * 2.1 * pulse * fade);
            node.transform.localScale = this._tmpV1;
        }
        for (const [id, node] of this._acidNodes) {
            if (!aliveAcid.has(id)) {
                node.destroy(true);
                this._acidNodes.delete(id);
            }
        }

        // Sync Blood Hives (pulsing crimson bio-monoliths for Hive Purge missions!)
        const aliveHive = new Set<number>();
        for (let i = 0; i < m.hives.length; i++) {
            const hv = m.hives[i];
            if (!hv.alive) continue;
            aliveHive.add(hv.id);
            let vis = this._hiveNodes.get(hv.id);
            if (!vis) {
                const root = new Laya.Sprite3D();
                const matShell = Scene3DHelper.makeLitMat('#4C0519', null, 1, 1, 0.35, 0.45);
                const coreMat = Scene3DHelper.makeUnlitMat('#F43F5E');
                Scene3DHelper.addCylinder(root, 1.5, 0.45, matShell, 0, 0.22, 0);
                Scene3DHelper.addBox(root, 1.25, 2.35, 1.25, matShell, 0, 1.22, 0, 18);
                Scene3DHelper.addSphere(root, 0.95, coreMat, 0, 2.55, 0);
                Scene3DHelper.addGroundDecal(root, 3.8, 3.8, this._matRingHowler, 0, 0.075, 0);
                this._scene.addChild(root);
                vis = { root, coreMat };
                this._hiveNodes.set(hv.id, vis);
            }
            this._tmpV1.setValue(hv.x, 0, hv.z);
            vis.root.transform.localPosition = this._tmpV1;
            const beat = 1 + Math.sin(this._time * 6 + hv.id) * 0.06;
            this._tmpV1.setValue(beat, beat, beat);
            vis.root.transform.localScale = this._tmpV1;
            vis.coreMat.albedoColor = Scene3DHelper.hexColor(hv.flashTimer > 0.02 ? '#FFFFFF' : '#F43F5E');
        }
        for (const [id, vis] of this._hiveNodes) {
            if (!aliveHive.has(id)) {
                vis.root.destroy(true);
                this._hiveNodes.delete(id);
            }
        }

        // Sync Zombies + Hit Squash-and-Stretch + Pure-White -> Warm-Gold Flash
        const aliveZ = new Set<number>();
        for (let i = 0; i < m.zombies.length; i++) {
            const z = m.zombies[i];
            if (!z.alive) continue;
            aliveZ.add(z.id);
            let rig = this._zombieVis.get(z.id);
            if (!rig) {
                rig = this._createZombieVisual(z);
                this._zombieVis.set(z.id, rig);
            }
            this._tmpV1.setValue(z.x, 0, z.z);
            rig.root.transform.localPosition = this._tmpV1;
            const recoilF = z.hitRecoilTimer > 0 ? Math.min(1, z.hitRecoilTimer / 0.12) : 0;
            this._tmpV1.setValue(-24 * recoilF, (z.yaw * 180) / Math.PI, 0);
            rig.root.transform.localRotationEuler = this._tmpV1;
            // Tactile hit squash-and-stretch deformation (ZERO camera shake needed!)
            const sqXZ = 1 + recoilF * 0.18;
            const sqY = 1 - recoilF * 0.14;
            this._tmpV1.setValue(sqXZ, sqY, sqXZ);
            rig.root.transform.localScale = this._tmpV1;

            if (rig.shieldNode) rig.shieldNode.active = !z.shieldBroken;

            // Two-stage hit flash: blazing pure white (#FFFFFF) -> warm gold (#FEF08A) -> normal PBR!
            const nextPhase: 0 | 1 | 2 = z.flashTimer > 0.03 ? 1 : z.flashTimer > 0 ? 2 : 0;
            if (rig.glb) {
                const animSpd = (z.kind === 'runner' ? 1.8 : z.kind === 'brute' ? 0.85 : 1.15) * (m.frostWaveTimer > 0 ? 0.55 : 1);
                Scene3DHelper.playGlbAnim(rig.glb, 'walk', animSpd);
                if (nextPhase !== rig.flashPhase) {
                    if (nextPhase === 1) Scene3DHelper.setGlbOverrideMat(rig.glb, this._matHitWhite);
                    else if (nextPhase === 2) Scene3DHelper.setGlbOverrideMat(rig.glb, this._matHitYellow);
                    else Scene3DHelper.setGlbOverrideMat(rig.glb, null);
                    rig.flashPhase = nextPhase;
                }
            } else {
                const sw = Math.sin(this._time * (z.kind === 'runner' ? 14 : 9) + z.id) * 26;
                this._tmpV1.setValue(sw, 0, 0);
                rig.legL.transform.localRotationEuler = this._tmpV1;
                this._tmpV1.setValue(-sw, 0, 0);
                rig.legR.transform.localRotationEuler = this._tmpV1;
                rig.fallbackMat.albedoColor = Scene3DHelper.hexColor(
                    nextPhase === 1 ? '#FFFFFF' : nextPhase === 2 ? '#FEF08A' : rig.baseHex
                );
                rig.flashPhase = nextPhase;
            }
        }
        for (const [id, rig] of this._zombieVis) {
            if (!aliveZ.has(id)) {
                rig.root.destroy(true);
                this._zombieVis.delete(id);
            }
        }

        // Sync Trapped Cyan & Golden VIP Souls (Hollow glowing halo + translucent vertical light beacon!)
        const aliveS = new Set<number>();
        for (let i = 0; i < m.souls.length; i++) {
            const s = m.souls[i];
            if (s.saved) continue;
            aliveS.add(s.id);
            let node = this._soulNodes.get(s.id);
            if (!node) {
                node = new Laya.Sprite3D();
                Scene3DHelper.addSphere(node, s.isVip ? 1.05 : 0.86, s.isVip ? this._matSoulVip : this._matSoul, 0, 1.38, 0);
                Scene3DHelper.addGroundDecal(node, 3.3, 3.3, s.isVip ? this._matSoulRingVip : this._matSoulRing, 0, 0.08, 0);
                Scene3DHelper.addCylinder(
                    node,
                    s.isVip ? 0.52 : 0.36,
                    4.2,
                    s.isVip ? this._matSoulBeaconVip : this._matSoulBeacon,
                    0,
                    2.15,
                    0
                );
                this._scene.addChild(node);
                this._soulNodes.set(s.id, node);
            }
            this._tmpV1.setValue(s.x, 0, s.z);
            node.transform.localPosition = this._tmpV1;
            const coreOrb = node.getChildAt(0) as Laya.Sprite3D | null;
            if (coreOrb) {
                this._tmpV1.setValue(0, 1.38 + Math.sin(this._time * 4.5 + s.id) * 0.22, 0);
                coreOrb.transform.localPosition = this._tmpV1;
            }
        }
        for (const [id, node] of this._soulNodes) {
            if (!aliveS.has(id)) {
                node.destroy(true);
                this._soulNodes.delete(id);
            }
        }

        // Sync Interactive Explosive Street Fuel Drums!
        const aliveB = new Set<number>();
        for (let i = 0; i < m.barrels.length; i++) {
            const br = m.barrels[i];
            if (!br.alive) continue;
            aliveB.add(br.id);
            let node = this._barrelNodes.get(br.id);
            if (!node) {
                node = new Laya.Sprite3D();
                const matRed = Scene3DHelper.makeLitMat('#DC2626', null, 1, 1, 0.4, 0.5);
                const matWarn = Scene3DHelper.makeUnlitMat('#FACC15');
                Scene3DHelper.addCylinder(node, 0.88, 1.25, matRed, 0, 0.62, 0);
                Scene3DHelper.addCylinder(node, 0.92, 0.16, matWarn, 0, 0.82, 0);
                Scene3DHelper.addGroundDecal(node, 2.0, 2.0, this._matRingBomber, 0, 0.065, 0);
                this._scene.addChild(node);
                this._barrelNodes.set(br.id, node);
            }
            this._tmpV1.setValue(br.x, 0, br.z);
            node.transform.localPosition = this._tmpV1;
        }
        for (const [id, node] of this._barrelNodes) {
            if (!aliveB.has(id)) {
                node.destroy(true);
                this._barrelNodes.delete(id);
            }
        }

        // Sync High-Voltage Streetlight EMP Pylons!
        const aliveE = new Set<number>();
        for (let i = 0; i < m.empPylons.length; i++) {
            const emp = m.empPylons[i];
            aliveE.add(emp.id);
            let vis = this._empNodes.get(emp.id);
            if (!vis) {
                const root = new Laya.Sprite3D();
                const matBox = Scene3DHelper.makeLitMat('#0F172A', null, 1, 1, 0.35, 0.4);
                const matCoil = Scene3DHelper.makeUnlitMat('#22D3EE');
                Scene3DHelper.addBox(root, 0.9, 1.3, 0.9, matBox, 0, 0.65, 0);
                const beacon = Scene3DHelper.addCylinder(root, 0.28, 2.4, matCoil, 0, 1.5, 0);
                const ring = Scene3DHelper.addGroundDecal(root, 3.6, 3.6, this._matSoulRing, 0, 0.07, 0);
                this._scene.addChild(root);
                vis = { root, ring, beacon };
                this._empNodes.set(emp.id, vis);
            }
            this._tmpV1.setValue(emp.x, 0, emp.z);
            vis.root.transform.localPosition = this._tmpV1;
            const ready = emp.cooldown <= 0;
            vis.ring.active = ready;
            vis.beacon.active = ready;
        }
        for (const [id, vis] of this._empNodes) {
            if (!aliveE.has(id)) {
                vis.root.destroy(true);
                this._empNodes.delete(id);
            }
        }

        // Sync Street Fuse Generators!
        const aliveG = new Set<number>();
        for (let i = 0; i < m.generators.length; i++) {
            const gen = m.generators[i];
            aliveG.add(gen.id);
            let vis = this._genNodes.get(gen.id);
            if (!vis) {
                const root = new Laya.Sprite3D();
                const matBody = Scene3DHelper.makeLitMat('#334155', null, 1, 1, 0.3, 0.4);
                const capMat = Scene3DHelper.makeUnlitMat('#F59E0B');
                const ringMat = Scene3DHelper.makeDecalMat(this._texHollowRing, '#F59E0B', 0.85, true);
                Scene3DHelper.addBox(root, 1.35, 1.15, 0.95, matBody, 0, 0.58, 0);
                Scene3DHelper.addBox(root, 1.1, 0.22, 0.72, capMat, 0, 1.24, 0);
                Scene3DHelper.addGroundDecal(root, 4.4, 4.4, ringMat, 0, 0.07, 0);
                this._scene.addChild(root);
                vis = { root, ringMat, capMat };
                this._genNodes.set(gen.id, vis);
            }
            this._tmpV1.setValue(gen.x, 0, gen.z);
            vis.root.transform.localPosition = this._tmpV1;
            const colHex = gen.hacked ? '#4ADE80' : '#F59E0B';
            vis.capMat.albedoColor = Scene3DHelper.hexColor(colHex);
            vis.ringMat.albedoColor = Scene3DHelper.hexColor(colHex, gen.hacked ? 0.35 : 0.88);
        }
        for (const [id, vis] of this._genNodes) {
            if (!aliveG.has(id)) {
                vis.root.destroy(true);
                this._genNodes.delete(id);
            }
        }

        // Sync Deployed [Q] Auto-Sentry Turrets & [R] Cryo-Heal Beacons!
        const aliveD = new Set<number>();
        for (let i = 0; i < m.gadgets.length; i++) {
            const gd = m.gadgets[i];
            aliveD.add(gd.id);
            let vis = this._gadgetNodes.get(gd.id);
            if (!vis) {
                const root = new Laya.Sprite3D();
                const head = new Laya.Sprite3D();
                const matBase = Scene3DHelper.makeLitMat('#1E293B', null, 1, 1, 0.35, 0.45);
                if (gd.kind === 'sentry') {
                    const matCyan = Scene3DHelper.makeUnlitMat('#22D3EE');
                    Scene3DHelper.addCylinder(root, 0.95, 0.35, matBase, 0, 0.18, 0);
                    Scene3DHelper.addCylinder(root, 0.32, 0.95, matBase, 0, 0.65, 0);
                    head.transform.localPosition = new Laya.Vector3(0, 1.18, 0);
                    Scene3DHelper.addBox(head, 0.72, 0.44, 0.82, matBase, 0, 0, 0);
                    Scene3DHelper.addBox(head, 0.16, 0.16, 0.95, matCyan, -0.2, 0, 0.52);
                    Scene3DHelper.addBox(head, 0.16, 0.16, 0.95, matCyan, 0.2, 0, 0.52);
                    Scene3DHelper.addGroundDecal(root, 3.2, 3.2, this._matRingShield, 0, 0.075, 0);
                } else {
                    const matIce = Scene3DHelper.makeUnlitMat('#67E8F9');
                    const matIceRing = Scene3DHelper.makeDecalMat(this._texHollowRing, '#67E8F9', 0.72, true);
                    Scene3DHelper.addCylinder(root, 0.9, 0.32, matBase, 0, 0.16, 0);
                    head.transform.localPosition = new Laya.Vector3(0, 1.28, 0);
                    Scene3DHelper.addBox(head, 0.62, 1.15, 0.62, matIce, 0, 0, 0);
                    Scene3DHelper.addGroundDecal(root, gd.radius * 2.0, gd.radius * 2.0, matIceRing, 0, 0.075, 0);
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
            if (!aliveD.has(id)) {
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
                const savedRatio = m.souls.length > 0 ? m.getSavedSoulCount() / m.souls.length : Math.min(1, loopT / Math.max(1, rec.totalSec));
                this._socialGhostDelta = computeGhostSplitDelta(Math.max(0.05, savedRatio), loopT, rec);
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

        // Sync District 5 / Endless / Boss Rush Street Boss — Sculpted Blender 4.2 GLBs (Juggernaut / Plague Queen / Voltaic Warden)!
        const boss = m.boss;
        this._bossVis.root.active = Boolean(boss && boss.alive);
        if (boss && boss.alive) {
            this._syncBossGlbVariant(boss.variant);
            this._tmpV1.setValue(boss.x, 0, boss.z);
            this._bossVis.root.transform.localPosition = this._tmpV1;
            this._tmpV1.setValue(0, (boss.yaw * 180) / Math.PI, 0);
            this._bossVis.root.transform.localRotationEuler = this._tmpV1;
            const rock = boss.state === 'stunned' ? 18 : boss.state === 'charging' ? 16 : Math.sin(this._time * 6) * 5;
            this._tmpV1.setValue(boss.state === 'charging' ? 16 : 0, 0, rock);
            this._bossVis.body.transform.localRotationEuler = this._tmpV1;
            if (this._bossVis.glb) {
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
            this._bossVis.armorMat.albedoColor = Scene3DHelper.hexColor(
                boss.flashTimer > 0.03 ? '#FFFFFF' : boss.state === 'stunned' ? '#F59E0B' : bossBaseHex
            );
            this._bossVis.chargeLane.active = boss.state === 'charge_telegraph' || boss.state === 'charging';
            this._bossVis.slamRing.active = boss.state === 'slam_telegraph';
            if (boss.state === 'slam_telegraph') {
                const p = 1 - Math.max(0, boss.stateTimer) / 0.95;
                const sc = 0.25 + p * 0.75;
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
        this._matBullet.albedoColor = Scene3DHelper.hexColor(wepHex);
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
                const sc = b.crit ? 1.32 : 1.05;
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
                const bw = b.crit ? wepThick * 1.45 : wepThick;
                const bl = b.crit ? wepLen * 1.32 : wepLen;
                this._tmpV1.setValue(bw, bw, bl);
                node.transform.localScale = this._tmpV1;
                if (this._bulletRenderers[slotIdx]) {
                    this._bulletRenderers[slotIdx].sharedMaterial = b.crit ? this._matBulletCrit : this._matBullet;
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

    private _renderHud(): void {
        const g = this._hud.graphics;
        g.clear();
        const m = this._model;

        // Clean modal isolation: hide ALL combat HUD elements behind Title / Boon / Clear / Pause / Result!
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

        // 1. Minimalist World-Space Soul Beacons (Icon-first, zero text clutter!)
        for (let i = 0; i < m.souls.length; i++) {
            const s = m.souls[i];
            if (s.saved) continue;
            const pt = Scene3DHelper.projectToVirtual(this._camera, this._vp, s.x, 2.35, s.z);
            const inTopRightHud = pt.x > W - 436 && pt.y < 76;
            const inTopLeftHud = pt.x < 236 && pt.y < 76;
            if (pt.visible && !inTopRightHud && !inTopLeftHud && pt.x > 36 && pt.x < W - 36 && pt.y > 36 && pt.y < H - 36) {
                const bob = Math.sin(this._time * 5 + s.id) * 3;
                const by = pt.y - 16 + bob;
                if (s.rescueProgress > 0.01) {
                    g.drawCircle(pt.x, pt.y + 18, 22, '#082F49', s.isVip ? '#FACC15' : '#38BDF8', 2.6);
                    g.drawPie(pt.x, pt.y + 18, 19, -90, -90 + s.rescueProgress * 360, s.isVip ? '#FACC15' : '#38BDF8');
                }
                if (s.isVip) {
                    g.drawPath(pt.x - 32, by - 12, roundRectPath(64, 24, 12), { fillStyle: '#422006' }, { strokeStyle: '#FACC15', lineWidth: 2 });
                    UiIcons.drawCrown(g, pt.x - 16, by, 7, '#FACC15', '#422006');
                    VfxDraw.drawText(g, '×1.8', pt.x + 10, by - 6, 'bold 11px PingFang SC', '#FEF08A', 'transparent', 0);
                } else {
                    const pulse = 0.5 + 0.5 * Math.sin(this._time * 5.5 + s.id);
                    VfxDraw.withAlpha(g, 0.25 + pulse * 0.22, () => g.drawCircle(pt.x, by, 16 + pulse * 4, '#38BDF8'));
                    g.drawCircle(pt.x, by, 13, '#0B1628', '#67E8F9', 2);
                    if (s.rescueProgress > 0.02) {
                        g.drawPie(pt.x, by, 18, -90, -90 + Math.min(1, s.rescueProgress) * 360, '#22D3EE');
                        g.drawCircle(pt.x, by, 12, '#0B1628', '#67E8F9', 1.8);
                    }
                    UiIcons.drawDrop(g, pt.x, by, 7, '#67E8F9', '#082F49');
                }
            } else {
                const cx = Math.max(36, Math.min(W - 36, pt.x));
                const cy = Math.max(76, Math.min(H - 48, pt.y));
                VfxDraw.withAlpha(g, 0.85, () => {
                    g.drawCircle(cx, cy, 13, s.isVip ? '#422006' : '#082F49', s.isVip ? '#FACC15' : '#38BDF8', 2.2);
                    if (s.isVip) UiIcons.drawCrown(g, cx, cy, 6.5, '#FACC15', '#422006');
                    else UiIcons.drawDrop(g, cx, cy, 6.5, '#67E8F9', '#082F49');
                });
            }
        }

        // Extraction / Holdout Beacon world icon marker + radial hold progress
        const locHud = this._commercialPrefs.locale;
        if (m.extractionOpen && !m.overtimeActive) {
            const ep = Scene3DHelper.projectToVirtual(this._camera, this._vp, ZR_EXTRACT_X, 1.4, ZR_EXTRACT_Z);
            if (ep.visible) {
                if (m.extractProgress > 0.01) {
                    g.drawCircle(ep.x, ep.y + 20, 24, '#052E16', '#4ADE80', 3);
                    g.drawPie(ep.x, ep.y + 20, 21, -90, -90 + m.extractProgress * 360, '#4ADE80');
                }
                g.drawPath(ep.x - 42, ep.y - 14, roundRectPath(84, 24, 12), { fillStyle: '#052E16' }, { strokeStyle: '#4ADE80', lineWidth: 2 });
                VfxDraw.drawText(g, tLoc(locHud, '▲ 撤离', '▲ EXTRACT'), ep.x, ep.y - 8, 'bold 11.5px PingFang SC', '#86EFAC', 'transparent', 0);
            }
        } else if (m.activeMission === 'holdout' && m.holdoutProgress < 1) {
            const hp = Scene3DHelper.projectToVirtual(this._camera, this._vp, ZR_EXTRACT_X, 1.4, ZR_EXTRACT_Z);
            if (hp.visible) {
                g.drawCircle(hp.x, hp.y + 22, 24, '#082F49', '#38BDF8', 2.8);
                if (m.holdoutProgress > 0.01) {
                    g.drawPie(hp.x, hp.y + 22, 21, -90, -90 + m.holdoutProgress * 360, '#22D3EE');
                }
                g.drawPath(hp.x - 44, hp.y - 14, roundRectPath(88, 24, 12), { fillStyle: '#082F49' }, { strokeStyle: '#38BDF8', lineWidth: 2 });
                VfxDraw.drawText(g, `${tLoc(locHud, '坚守', 'HOLD')} ${Math.round(m.holdoutProgress * 100)}%`, hp.x, hp.y - 8, 'bold 11px PingFang SC', '#BAE6FD', 'transparent', 0);
            }
        }

        // Blood Hive World-Space Target Badges + HP Bars (Hive Purge Mission!)
        for (let hi = 0; hi < m.hives.length; hi++) {
            const hv = m.hives[hi];
            if (!hv.alive) continue;
            const pt = Scene3DHelper.projectToVirtual(this._camera, this._vp, hv.x, 3.25, hv.z);
            if (pt.visible && pt.x > 36 && pt.x < W - 36 && pt.y > 46 && pt.y < H - 40) {
                const bw = 54;
                const ratio = Math.max(0, hv.hp / Math.max(1, hv.maxHp));
                g.drawPath(pt.x - bw * 0.5 - 2, pt.y - 18, roundRectPath(bw + 4, 18, 6), { fillStyle: '#3B0812' }, { strokeStyle: '#F43F5E', lineWidth: 1.5 });
                VfxDraw.drawText(g, tLoc(locHud, '血巢', 'HIVE'), pt.x, pt.y - 15, 'bold 10px PingFang SC', '#FDA4AF', 'transparent', 0);
                g.drawPath(pt.x - bw * 0.5 - 1, pt.y + 3, roundRectPath(bw + 2, 7, 3), { fillStyle: '#090716' });
                if (ratio > 0) {
                    g.drawPath(pt.x - bw * 0.5, pt.y + 4, roundRectPath(Math.max(3, bw * ratio), 5, 2), { fillStyle: '#F43F5E' });
                }
            }
        }

        // 1.5 Diegetic Micro HP Bars above damaged zombies & elites
        for (let i = 0; i < m.zombies.length; i++) {
            const z = m.zombies[i];
            if (!z.alive) continue;
            const isElite = z.kind === 'brute' || z.kind === 'shield' || z.kind === 'bomber' || z.kind === 'spitter' || z.kind === 'howler';
            if (!isElite && z.hp >= z.maxHp) continue;
            const headY = z.kind === 'brute' ? 2.7 : 2.15;
            const zp = Scene3DHelper.projectToVirtual(this._camera, this._vp, z.x, headY, z.z);
            if (!zp.visible || zp.x < 30 || zp.x > W - 30 || zp.y < 64 || zp.y > H - 40) continue;
            const bw = isElite ? 40 : 30;
            const bh = isElite ? 5.5 : 4.2;
            const ratio = Math.max(0, Math.min(1, z.hp / Math.max(1, z.maxHp)));
            const barCol =
                z.flashTimer > 0
                    ? '#FFFFFF'
                    : z.kind === 'brute'
                      ? '#C084FC'
                      : z.kind === 'bomber'
                        ? '#FB923C'
                        : z.kind === 'shield'
                          ? '#60A5FA'
                          : z.kind === 'spitter'
                            ? '#84CC16'
                            : z.kind === 'howler'
                              ? '#F43F5E'
                              : '#F87171';
            g.drawPath(zp.x - bw * 0.5 - 1, zp.y - 1, roundRectPath(bw + 2, bh + 2, 3), { fillStyle: '#090716' });
            if (ratio > 0) {
                g.drawPath(zp.x - bw * 0.5, zp.y, roundRectPath(Math.max(2, bw * ratio), bh, 2), { fillStyle: barCol });
            }
        }

        // 1.75 Jagged Glowing Chain-Lightning Arcs (Arc Taser Weapon VFX!)
        for (let i = 0; i < MAX_ARC_BOLTS; i++) {
            const ab = this._arcBolts[i];
            if (!ab.active) continue;
            const p1 = Scene3DHelper.projectToVirtual(this._camera, this._vp, ab.x1, 1.32, ab.z1);
            const p2 = Scene3DHelper.projectToVirtual(this._camera, this._vp, ab.x2, 1.32, ab.z2);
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
                const jag = Math.sin(ab.seed + k * 4.7 + this._time * 48) * Math.min(18, dist * 0.16);
                pts.push(p1.x + dx * t + nx * jag, p1.y + dy * t + ny * jag);
            }
            pts.push(p2.x, p2.y);
            VfxDraw.withAlpha(g, alpha * 0.52, () => {
                g.drawLines(0, 0, pts, '#22D3EE', 7.5);
                g.drawCircle(p2.x, p2.y, 12 * alpha, '#22D3EE');
            });
            VfxDraw.withAlpha(g, alpha, () => {
                g.drawLines(0, 0, pts, '#ECFEFF', 2.8);
                g.drawCircle(p2.x, p2.y, 5 * alpha, '#FFFFFF');
            });
        }

        // 1b. Diegetic World Micro-Badges over EMP Pylons, Fuse Generators & Air-Drop Supply Crate!
        for (let i = 0; i < m.empPylons.length; i++) {
            const emp = m.empPylons[i];
            const pt = Scene3DHelper.projectToVirtual(this._camera, this._vp, emp.x, 2.7, emp.z);
            if (!pt.visible || pt.x < 24 || pt.x > W - 24 || pt.y < 24 || pt.y > H - 24) continue;
            const ready = emp.cooldown <= 0;
            VfxDraw.withAlpha(g, ready ? 0.92 : 0.42, () => {
                g.drawCircle(pt.x, pt.y, 12, '#082F49', ready ? '#22D3EE' : '#475569', 1.8);
                UiIcons.drawBolt(g, pt.x, pt.y, 6.5, ready ? '#ECFEFF' : '#64748B');
            });
            if (emp.chargeProgress > 0.02) {
                g.drawPie(pt.x, pt.y, 15, -90, -90 + emp.chargeProgress * 360, '#22D3EE');
            }
        }
        for (let i = 0; i < m.generators.length; i++) {
            const gen = m.generators[i];
            if (gen.hacked) continue;
            const pt = Scene3DHelper.projectToVirtual(this._camera, this._vp, gen.x, 2.1, gen.z);
            if (!pt.visible || pt.x < 24 || pt.x > W - 24 || pt.y < 24 || pt.y > H - 24) continue;
            VfxDraw.withAlpha(g, 0.9, () => {
                g.drawCircle(pt.x, pt.y, 13, '#422006', '#F59E0B', 1.8);
                UiIcons.drawWrench(g, pt.x, pt.y, 6.5, '#FEF08A');
            });
            if (gen.progress > 0.02) {
                VfxDraw.withAlpha(g, 0.85, () => {
                    g.drawPath(pt.x - 20, pt.y + 17, roundRectPath(40, 6, 3), { fillStyle: '#0B091A' });
                    g.drawPath(pt.x - 19, pt.y + 18, roundRectPath(Math.max(4, 38 * gen.progress), 4, 2), { fillStyle: '#FACC15' });
                });
            }
        }
        if (m.supplyCrate.active) {
            const pt = Scene3DHelper.projectToVirtual(this._camera, this._vp, m.supplyCrate.x, 2.2, m.supplyCrate.z);
            if (pt.visible && pt.x > 24 && pt.x < W - 24 && pt.y > 24 && pt.y < H - 24) {
                VfxDraw.withAlpha(g, 0.95, () => {
                    g.drawCircle(pt.x, pt.y, 14, '#422006', '#FACC15', 2.0);
                    UiIcons.drawBolt(g, pt.x, pt.y, 7.5, '#FEF08A');
                });
                if (m.supplyCrate.captureProgress > 0.02) {
                    VfxDraw.withAlpha(g, 0.88, () => {
                        g.drawPath(pt.x - 22, pt.y + 18, roundRectPath(44, 6, 3), { fillStyle: '#0B091A' });
                        g.drawPath(pt.x - 21, pt.y + 19, roundRectPath(Math.max(4, 42 * m.supplyCrate.captureProgress), 4, 2), { fillStyle: '#4ADE80' });
                    });
                }
            }
        }

        // 2. Layered Hit & Kill Popups
        for (let i = 0; i < MAX_STARBURST_POOL; i++) {
            const sb = this._starbursts[i];
            if (!sb.active) continue;
            const pt = Scene3DHelper.projectToVirtual(this._camera, this._vp, sb.wx, sb.wy, sb.wz);
            if (!pt.visible) continue;
            const p = sb.life / sb.maxLife;
            const alpha = Math.min(1, p * 2.4);
            const pop = p > 0.78 ? 1 + (p - 0.78) * 2.1 : 1;
            VfxDraw.withAlpha(g, alpha, () => {
                if (!sb.isTextTag) {
                    if (sb.crit || sb.kill) {
                        const r = (sb.crit ? 22 : 18) * pop;
                        this._drawStarburstPolygon(
                            g,
                            pt.x,
                            pt.y,
                            r,
                            r * 0.54,
                            sb.crit ? 9 : 7,
                            sb.crit ? '#F59E0B' : '#EA580C',
                            '#1A0B05',
                            2,
                            i * 0.5
                        );
                        VfxDraw.drawText(
                            g,
                            sb.text,
                            pt.x,
                            pt.y - (sb.crit ? 10 : 8),
                            sb.crit ? 'bold 17px PingFang SC' : 'bold 15px PingFang SC',
                            '#FEF9C3',
                            '#1C0903',
                            2.6
                        );
                    } else {
                        VfxDraw.drawText(g, sb.text, pt.x, pt.y - 8, 'bold 14px PingFang SC', '#F8FAFC', '#0B091A', 2.8);
                    }
                } else {
                    VfxDraw.drawText(g, sb.text, pt.x, pt.y, 'bold 16px PingFang SC', sb.color, '#090B12', 3);
                }
            });
        }

        // Feathered multi-layer directional edge vignette on hurt / low HP
        const lowHpEdge = m.hp / Math.max(1, m.maxHp) <= ZR_LOW_HP_PULSE_RATIO;
        if (this._hurtFlash > 0.01 || lowHpEdge) {
            const a = Math.max(this._hurtFlash * 0.28, lowHpEdge ? 0.11 + Math.sin(this._time * 8) * 0.06 : 0);
            for (let k = 0; k < 3; k++) {
                const band = 10 + k * 14;
                const layerAlpha = a * (0.52 - k * 0.16);
                VfxDraw.withAlpha(g, layerAlpha, () => {
                    g.drawRect(0, 0, band, H, '#EF4444');
                    g.drawRect(W - band, 0, band, H, '#EF4444');
                    g.drawRect(0, 0, W, band * 0.55, '#EF4444');
                    g.drawRect(0, H - band * 0.55, W, band * 0.55, '#EF4444');
                });
            }
        }

        // 3. Cyberpunk 2077 Style Top-Left Tactical Vitals Plate (5-segment skewed HP bar + corner warning brackets)
        const lowHp = lowHpEdge;
        UiKit.drawChamferPlate(g, 22, 16, 214, 40, {
            cutTL: 0,
            cutTR: 12,
            cutBR: 12,
            cutBL: 0,
            fill: '#0A091B',
            fillAlpha: 0.84,
            border: lowHp ? '#EF4444' : '#38BDF8',
            borderW: lowHp ? 1.8 : 1.25,
            accentCol: lowHp ? '#EF4444' : '#4ADE80',
            accentEdge: 'left',
            brackets: lowHp,
            bracketColor: '#EF4444',
        });
        UiIcons.drawShield(g, 44, 36, 9.2, lowHp ? '#EF4444' : '#4ADE80', '#050712');
        UiKit.drawSegmentedBar(
            g,
            60,
            29,
            116,
            13,
            m.hp / m.maxHp,
            this._hpTrail,
            5,
            5,
            lowHp ? '#EF4444' : '#4ADE80',
            '#FFFFFF',
            '#101428'
        );
        VfxDraw.drawText(g, `${Math.ceil(m.hp)}`, 204, 26, 'bold 16px PingFang SC', lowHp ? '#FCA5A5' : '#FFFFFF', '#050712', 2.5);

        // Optional Commercial Steam/TapTap Live FPS & Quality Monitor Badge (zero overlap beside HP plate!)
        if (this._settings.showFps) {
            const fpsVal = Math.max(1, Math.round(this._fpsSmooth));
            const fpsCol = fpsVal >= 50 ? '#4ADE80' : fpsVal >= 30 ? '#FACC15' : '#F87171';
            UiKit.drawChamferPlate(g, 244, 20, 122, 28, {
                cutTL: 7,
                cutTR: 0,
                cutBR: 7,
                cutBL: 0,
                fill: '#0A091B',
                fillAlpha: 0.84,
                border: '#3B366B',
                borderW: 1.1,
                accentCol: fpsCol,
                accentEdge: 'left',
            });
            VfxDraw.drawText(
                g,
                `${fpsVal} FPS · ${this._settings.gfxQuality === 'high' ? tLoc(locHud, '高', 'HI') : tLoc(locHud, '中', 'MD')}`,
                308,
                27,
                'bold 11.5px PingFang SC',
                fpsCol,
                'transparent',
                0
            );
        }

        // Sleek 4-Layer Adaptive BGM Live Equalizer Pill beside top-left HP/FPS plate (zero overlap with center radar!)
        if (!this._sfx.muted) {
            const bgm = this._bgm.getSnapshot();
            const locBgm = this._commercialPrefs.locale;
            const eqX = this._settings.showFps ? 374 : 244;
            const eqY = 20;
            UiKit.drawChamferPlate(g, eqX, eqY, 94, 28, {
                cutTL: 7,
                cutTR: 0,
                cutBR: 7,
                cutBL: 0,
                fill: '#0A091B',
                fillAlpha: 0.84,
                border: bgm.color,
                borderW: 1.15,
                accentCol: bgm.color,
                accentEdge: 'left',
            });
            const barWeights = [bgm.layers.pad, bgm.layers.rhythm, bgm.layers.riff, bgm.layers.frenzy];
            for (let bi = 0; bi < 4; bi++) {
                const act = Math.max(0.18, barWeights[bi]);
                const wave = 0.55 + 0.45 * Math.sin(this._time * (bgm.bpm * 0.14) + bi * 1.45);
                const bh = Math.round(4 + act * wave * 12);
                g.drawRect(eqX + 10 + bi * 6, eqY + 21 - bh, 3.8, bh, barWeights[bi] > 0.1 ? bgm.color : '#334155');
            }
            VfxDraw.drawText(
                g,
                locBgm === 'en' ? bgm.labelEn : bgm.labelZh,
                eqX + 64,
                eqY + 7,
                'bold 10.5px PingFang SC',
                bgm.color,
                'transparent',
                0
            );
        }

        // Hexagonal Active Roguelite Boon Medallions cleanly floating beneath HP plate
        let bSlot = 0;
        for (let i = 0; i < ZR_BOONS.length; i++) {
            const bs = ZR_BOONS[i];
            const st = m.getBoonStacks(bs.id);
            if (st <= 0) continue;
            const bx = 36 + bSlot * 32;
            const by = 76;
            VfxDraw.withAlpha(g, 0.86, () => {
                g.drawPoly(0, 0, hexPoly(bx, by, 13.5), '#0C0B20', bs.color, 1.6);
            });
            this._drawArchetypeIcon(g, bs.archetype, bx, by, 6.2, bs.color);
            if (st > 1) {
                VfxDraw.drawText(g, `${st}`, bx + 11, by + 5, 'bold 9px PingFang SC', '#FEF08A', '#050712', 2);
            }
            bSlot++;
        }

        // Supply Crate Overdrive chamfered amber tag (never overlaps active boon hexes!)
        if (m.overdriveTimer > 0) {
            const odX = 24 + bSlot * 32;
            const odY = 64;
            UiKit.drawChamferPlate(g, odX, odY, 96, 24, {
                cutTL: 6,
                cutTR: 0,
                cutBR: 6,
                cutBL: 0,
                fill: '#2E1605',
                fillAlpha: 0.9,
                border: '#FACC15',
                borderW: 1.3,
                accentCol: '#FACC15',
                accentEdge: 'left',
            });
            UiIcons.drawBolt(g, odX + 18, odY + 12, 6.5, '#FACC15');
            VfxDraw.drawText(g, `${m.overdriveTimer.toFixed(1)}s`, odX + 58, odY + 5, 'bold 12px PingFang SC', '#FEF08A', 'transparent', 0);
        }

        // Top-Center Cyber-Noir Night-Vision Street Radar Visor + Monumental Boss Bar
        if (this._bannerTimer <= 0.02) {
            const rw = 220;
            const rh = 20;
            const rx = W * 0.5 - rw * 0.5;
            const ry = 22;
            UiKit.drawChamferPlate(g, rx, ry, rw, rh, {
                cutTL: 8,
                cutTR: 8,
                cutBR: 8,
                cutBL: 8,
                fill: '#0A091B',
                fillAlpha: 0.8,
                border: m.overtimeActive ? '#FACC15' : '#38BDF8',
                borderW: 1.15,
                brackets: true,
                bracketColor: m.overtimeActive ? '#FACC15' : '#334155',
            });
            // Subtle tactical radar scanline & vertical grid ticks
            g.drawLine(rx + 12, ry + rh * 0.5, rx + rw - 12, ry + rh * 0.5, '#1E293B', 1.2);
            for (let t = 1; t < 6; t++) {
                const gx = rx + (rw * t) / 6;
                g.drawLine(gx, ry + 3, gx, ry + rh - 3, '#1E293B', 0.9);
            }
            const mapX = (wx: number): number => rx + 14 + ((wx + ZR_WORLD_HALF_X) / (ZR_WORLD_HALF_X * 2)) * (rw - 28);
            const mapY = (wz: number): number => ry + rh * 0.5 + Math.max(-5.5, Math.min(5.5, wz * 0.52));

            for (let i = 0; i < m.zombies.length; i++) {
                const z = m.zombies[i];
                if (!z.alive || (z.kind !== 'brute' && z.kind !== 'bomber' && z.kind !== 'shield')) continue;
                g.drawCircle(mapX(z.x), mapY(z.z), 2.3, z.kind === 'bomber' ? '#FB923C' : z.kind === 'shield' ? '#60A5FA' : '#C084FC');
            }
            if (m.extractionOpen && !m.overtimeActive) {
                const ex = mapX(ZR_EXTRACT_X);
                const ey = mapY(ZR_EXTRACT_Z);
                g.drawPoly(0, 0, [ex, ey - 5.5, ex + 5.5, ey, ex, ey + 5.5, ex - 5.5, ey], '#4ADE80', '#052E16', 1.2);
            }
            for (let i = 0; i < m.souls.length; i++) {
                const s = m.souls[i];
                if (s.saved) continue;
                g.drawCircle(mapX(s.x), mapY(s.z), s.isVip ? 4.2 : 3.2, s.isVip ? '#FACC15' : '#38BDF8', '#090B14', 1);
            }
            const pmx = mapX(m.px);
            const pmy = mapY(m.pz);
            g.drawPoly(pmx, pmy, [0, -4.5, 4, 3.5, 0, 1.5, -4, 3.5], '#FFFFFF', '#0EA5E9', 1.1);

            // Chamfered Blood-Moon Overtime badge ([Crown] ×1.8)
            if (m.overtimeActive) {
                const p = 0.8 + Math.sin(this._time * 8) * 0.16;
                VfxDraw.withAlpha(g, p, () => {
                    UiKit.drawChamferPlate(g, W * 0.5 - 52, 50, 104, 24, {
                        cutTL: 7,
                        cutTR: 7,
                        cutBR: 7,
                        cutBL: 7,
                        fill: '#3B080A',
                        fillAlpha: 0.9,
                        border: '#FACC15',
                        borderW: 1.4,
                        accentCol: '#EF4444',
                        accentEdge: 'left',
                    });
                });
                UiIcons.drawCrown(g, W * 0.5 - 26, 62, 7, '#FACC15', '#450A0A');
                VfxDraw.drawText(g, '×1.8', W * 0.5 + 12, 55, 'bold 13px PingFang SC', '#FEF08A', 'transparent', 0);
            }

            // Boss Rush Mode Ribbon OR Endless Biome + Threat Tier + Mutator Tactical Ribbon below radar!
            if (m.bossRushMode) {
                const bm = BIOME_META[m.activeBiome];
                const bmLabel = locName(locHud, ZR_EN_MAP, m.activeBiome, bm.name);
                const tagStr = tLoc(
                    locHud,
                    `☠ 首领车轮战 R${m.bossRushRound + 1}/3 · ${bmLabel} · ${m.bossRushElapsedSec.toFixed(1)}s`,
                    `☠ BOSS RUSH R${m.bossRushRound + 1}/3 · ${bmLabel} · ${m.bossRushElapsedSec.toFixed(1)}s`
                );
                UiKit.drawChamferPlate(g, W * 0.5 - 156, 46, 312, 24, {
                    cutTL: 7,
                    cutTR: 7,
                    cutBR: 7,
                    cutBL: 7,
                    fill: '#230814',
                    fillAlpha: 0.92,
                    border: '#F43F5E',
                    borderW: 1.4,
                    accentCol: '#FACC15',
                    accentEdge: 'left',
                });
                VfxDraw.drawText(g, tagStr, W * 0.5 + 4, 51, 'bold 11.5px PingFang SC', '#FFE4E6', 'transparent', 0);
            } else if (m.rangeMode) {
                const locR = this._commercialPrefs.locale;
                UiKit.drawChamferPlate(g, W * 0.5 - 196, 46, 392, 24, {
                    cutTL: 7,
                    cutTR: 7,
                    cutBR: 7,
                    cutBL: 7,
                    fill: '#081224',
                    fillAlpha: 0.9,
                    border: '#22D3EE',
                    borderW: 1.3,
                    accentCol: '#22D3EE',
                    accentEdge: 'left',
                });
                VfxDraw.drawText(
                    g,
                    tLoc(locR, '🎯 暗夜武器实验室 · [1-8] 全 8 武器 · [B] A/B/C 分支', '🎯 WEAPON LAB · [1-8] ALL 8 WEAPONS · [B] A/B/C'),
                    W * 0.5,
                    51,
                    'bold 11.5px PingFang SC',
                    '#67E8F9',
                    'transparent',
                    0
                );
            } else if (m.weeklyCupMode && m.weeklyCup) {
                const locW = this._commercialPrefs.locale;
                const medalInfo = formatWeeklyMedalLabel(m.weeklyMedal, locW);
                const wkStr = `🏆 ${m.weeklyWeekKey} · ${tLoc(locW, m.weeklyCup.nameZh, m.weeklyCup.nameEn)} · ${m.weeklyScore} (${medalInfo.label})`;
                UiKit.drawChamferPlate(g, W * 0.5 - 196, 46, 392, 24, {
                    cutTL: 7,
                    cutTR: 7,
                    cutBR: 7,
                    cutBL: 7,
                    fill: '#0C0A1E',
                    fillAlpha: 0.92,
                    border: m.weeklyCup.accentColor,
                    borderW: 1.35,
                    accentCol: medalInfo.color,
                    accentEdge: 'left',
                });
                VfxDraw.drawText(g, wkStr, W * 0.5, 51, 'bold 11.5px PingFang SC', m.weeklyCup.accentColor, 'transparent', 0);
            } else if (m.customMode && m.customCode) {
                const bm = BIOME_META[m.activeBiome];
                const bmLabel = locName(locHud, ZR_EN_MAP, m.activeBiome, bm.name);
                UiKit.drawChamferPlate(g, W * 0.5 - 196, 46, 392, 24, {
                    cutTL: 7,
                    cutTR: 7,
                    cutBR: 7,
                    cutBL: 7,
                    fill: '#141028',
                    fillAlpha: 0.92,
                    border: '#FACC15',
                    borderW: 1.35,
                    accentCol: '#FACC15',
                    accentEdge: 'left',
                });
                VfxDraw.drawText(
                    g,
                    `⚙ CUSTOM SANDBOX · ${m.customCode} · ${bmLabel}`,
                    W * 0.5 + 4,
                    51,
                    'bold 11px PingFang SC',
                    '#FEF08A',
                    'transparent',
                    0
                );
            } else if (m.endlessMode && m.endlessThreat) {
                const th = m.endlessThreat;
                const bm = BIOME_META[m.activeBiome];
                const mut = ZR_MUTATORS[m.activeMutator];
                const bmLabel = locName(locHud, ZR_EN_MAP, m.activeBiome, bm.name);
                const missionShort = locName(
                    locHud,
                    ZR_EN_MAP,
                    m.activeMission,
                    m.activeMission === 'convoy'
                        ? '装甲护送'
                        : m.activeMission === 'hive_purge'
                          ? '清剿血巢'
                          : m.activeMission === 'holdout'
                            ? '信标坚守'
                            : '灵魂搜救'
                );
                const mutShort = locShort(locHud, ZR_EN_MAP, m.activeMutator, mut.shortTag);
                const tagStr = `∞D${m.endlessDistrict} · ${bmLabel} · ${missionShort}`;
                const badgeW = mutShort ? 336 : 278;
                const bx = W * 0.5 - badgeW * 0.5;
                const by = 46;
                UiKit.drawChamferPlate(g, bx, by, badgeW, 24, {
                    cutTL: 7,
                    cutTR: 7,
                    cutBR: 7,
                    cutBL: 7,
                    fill: '#090B1A',
                    fillAlpha: 0.88,
                    border: th.color,
                    borderW: 1.25,
                    accentCol: bm.accent,
                    accentEdge: 'left',
                });
                // 4-pip sawtooth threat tier diamonds
                for (let pi = 0; pi < 4; pi++) {
                    const px = bx + 14 + pi * 9;
                    const py = by + 12;
                    const lit = pi < th.tier;
                    g.drawPoly(px, py, [0, -3.6, 3.6, 0, 0, 3.6, -3.6, 0], lit ? th.color : '#1E293B');
                }
                VfxDraw.drawText(
                    g,
                    tagStr,
                    bx + (mutShort ? 156 : 158),
                    by + 5,
                    'bold 10.5px PingFang SC',
                    '#E2E8F0',
                    'transparent',
                    0
                );
                if (mutShort) {
                    g.drawPath(bx + badgeW - 54, by + 3, roundRectPath(48, 18, 5), { fillStyle: '#1E1B3A' }, { strokeStyle: mut.color, lineWidth: 1.1 });
                    VfxDraw.drawText(g, mutShort, bx + badgeW - 30, by + 6, 'bold 9.5px PingFang SC', mut.color, 'transparent', 0);
                }
            }

            // Monumental Hades / Destiny 2 style Street Boss Health Bar with Phase Notch & Variant Color!
            if (m.boss && m.boss.alive) {
                const b = m.boss;
                const bTitle = locName(locHud, ZR_EN_MAP, b.variant, b.name);
                const ratio = Math.max(0, b.hp / b.maxHp);
                const bAccent =
                    b.variant === 'driller'
                        ? '#FACC15'
                        : b.variant === 'plague_queen'
                          ? '#84CC16'
                          : b.variant === 'voltaic_warden'
                            ? '#22D3EE'
                            : b.phase === 2
                              ? '#F97316'
                              : '#EF4444';
                UiKit.drawBossBar(g, {
                    cx: W * 0.5,
                    y: m.overtimeActive || m.endlessMode || m.bossRushMode || m.rangeMode || m.weeklyCupMode || m.customMode ? 88 : 50,
                    w: 360,
                    title: m.rangeMode
                        ? `${bTitle} [DUMMY]  //  ${Math.round(b.hp)} / ${b.maxHp} HP`
                        : b.state === 'stunned'
                          ? `${bTitle}  //  STUNNED ×1.55`
                          : `${bTitle}  //  PHASE ${b.phase}`,
                    hpRatio: ratio,
                    phaseNotch: 0.5,
                    stunned: b.state === 'stunned',
                    accentCol: bAccent,
                });
            }
        }

        // 4. Top-Right Cyber-Noir Chamfered Telemetry Plate + Octagonal Sound & Pause Pods
        const mins = Math.floor(m.timeLeft / 60);
        const secs = Math.floor(m.timeLeft % 60);
        const timeStr = m.rangeMode ? '∞' : `${mins}:${String(secs).padStart(2, '0')}`;
        const saved = m.getSavedSoulCount();
        const target = m.getTargetSoulCount();
        const collPct = Math.round(m.collateralPercent);
        const collLimit = m.getCollateralLimit();
        const collColor = collPct >= collLimit * 0.65 ? '#EF4444' : collPct >= collLimit * 0.35 ? '#F472B6' : '#4ADE80';

        const pillX = W - 418;
        const pillY = 16;
        const pillW = 294;
        const pillH = 38;
        const teleAccent = m.overtimeActive ? '#FACC15' : m.extractionOpen ? '#4ADE80' : '#38BDF8';
        UiKit.drawChamferPlate(g, pillX, pillY, pillW, pillH, {
            cutTL: 12,
            cutTR: 0,
            cutBR: 0,
            cutBL: 12,
            fill: '#0A091B',
            fillAlpha: 0.84,
            border: m.overtimeActive ? '#FACC15' : m.extractionOpen ? '#4ADE80' : '#3B366B',
            borderW: 1.3,
            accentCol: teleAccent,
            accentEdge: 'top',
        });
        // Precision vertical hairline dividers separating Objective | Clock | Risk%
        g.drawLine(pillX + 102, pillY + 9, pillX + 102, pillY + pillH - 9, '#2A2750', 1.2);
        g.drawLine(pillX + 202, pillY + 9, pillX + 202, pillY + pillH - 9, '#2A2750', 1.2);
        // Mission-Aware Objective Counter (Weapon Lab / Boss Rush / Convoy / Blood Hives / Holdout% / Souls)
        if (m.rangeMode) {
            UiIcons.drawTarget(g, pillX + 28, pillY + 19, 8.5, '#22D3EE');
            VfxDraw.drawText(g, 'LAB', pillX + 64, pillY + 11, 'bold 14px PingFang SC', '#67E8F9', 'transparent', 0);
        } else if (m.bossRushMode) {
            UiIcons.drawCrown(g, pillX + 28, pillY + 19, 8.5, '#F43F5E', '#450A0A');
            VfxDraw.drawText(g, `R${m.bossRushRound + 1}/3`, pillX + 64, pillY + 11, 'bold 15px PingFang SC', '#FDA4AF', 'transparent', 0);
        } else if (m.activeMission === 'convoy' && m.convoyVan) {
            UiIcons.drawShield(g, pillX + 28, pillY + 19, 8.5, m.convoyVan.escorting ? '#4ADE80' : '#FACC15', '#052E16');
            VfxDraw.drawText(
                g,
                `${Math.round(m.convoyVan.progress * 100)}%`,
                pillX + 64,
                pillY + 11,
                'bold 15px PingFang SC',
                m.convoyVan.escorting ? '#86EFAC' : '#FEF08A',
                'transparent',
                0
            );
        } else if (m.activeMission === 'hive_purge') {
            const totalHives = Math.max(1, m.hives.length);
            const clearedHives = totalHives - m.getRemainingHives();
            UiIcons.drawTarget(g, pillX + 28, pillY + 19, 8.5, m.extractionOpen ? '#4ADE80' : '#F43F5E');
            VfxDraw.drawText(
                g,
                `${clearedHives}/${totalHives}`,
                pillX + 64,
                pillY + 11,
                'bold 15px PingFang SC',
                m.extractionOpen ? '#86EFAC' : '#FDA4AF',
                'transparent',
                0
            );
        } else if (m.activeMission === 'holdout') {
            UiIcons.drawFlag(g, pillX + 28, pillY + 19, 8.5, m.extractionOpen ? '#4ADE80' : '#22D3EE');
            VfxDraw.drawText(
                g,
                `${Math.round(m.holdoutProgress * 100)}%`,
                pillX + 64,
                pillY + 11,
                'bold 15px PingFang SC',
                m.extractionOpen ? '#86EFAC' : '#BAE6FD',
                'transparent',
                0
            );
        } else {
            UiIcons.drawDrop(g, pillX + 28, pillY + 19, 8.5, m.extractionOpen ? '#4ADE80' : '#67E8F9', '#082F49');
            VfxDraw.drawText(
                g,
                `${saved}/${target}`,
                pillX + 64,
                pillY + 11,
                'bold 15px PingFang SC',
                m.extractionOpen ? '#86EFAC' : '#E0F2FE',
                'transparent',
                0
            );
        }
        // Clock
        const timeCol = m.overtimeActive ? '#FACC15' : m.timeLeft < 15 ? '#FCA5A5' : '#FEF08A';
        UiIcons.drawClock(g, pillX + 124, pillY + 19, 8.5, timeCol);
        VfxDraw.drawText(g, timeStr, pillX + 162, pillY + 11, 'bold 15px PingFang SC', timeCol, 'transparent', 0);
        // Collateral Risk (shows /50% cap when Strict Insurance contract active!)
        UiIcons.drawWarningTri(g, pillX + 220, pillY + 19, 8.0, collColor);
        const collLabel = collLimit < 100 ? `${collPct}/${collLimit}` : `${collPct}%`;
        VfxDraw.drawText(g, collLabel, pillX + 260, pillY + 11, 'bold 14px PingFang SC', collColor, 'transparent', 0);

        // Octagonal Tactical Sound & Pause Pods (exact hit coordinates preserved!)
        const sndSp = this._ui.getSpring('sound_btn');
        const sndScale = 1 + sndSp.hoverT * 0.08 - sndSp.pressT * 0.08;
        VfxDraw.withAlpha(g, 0.88, () => {
            g.drawPoly(0, 0, octaPoly(SOUND_CX, SOUND_CY, 18 * sndScale), '#0B0A1F', sndSp.hoverT > 0.1 ? '#38BDF8' : '#475569', 1.6);
        });
        UiIcons.drawSound(g, SOUND_CX, SOUND_CY, 8.5 * sndScale, this._sfx.muted, '#F8FAFC');

        const pauseSp = this._ui.getSpring('pause_btn');
        const pauseScale = 1 + pauseSp.hoverT * 0.08 - pauseSp.pressT * 0.08;
        VfxDraw.withAlpha(g, 0.88, () => {
            g.drawPoly(0, 0, octaPoly(PAUSE_CX, PAUSE_CY, 18 * pauseScale), '#0B0A1F', '#FACC15', 1.8);
        });
        UiIcons.drawPause(g, PAUSE_CX, PAUSE_CY, 8.5 * pauseScale, '#FEF08A');

        // Stage 9: Directional Threat Arcs around Hero + Arcade Multi-Kill Streak Banner + Live DPS Telemetry & Lab Toolbar!
        if (this._dmgArcs.arcs.length > 0) {
            const heroPt = Scene3DHelper.projectToVirtual(this._camera, this._vp, m.px, 1.0, m.pz);
            if (heroPt.visible) {
                for (let ai = 0; ai < this._dmgArcs.arcs.length; ai++) {
                    const arc = this._dmgArcs.arcs[ai];
                    const alpha = Math.max(0, arc.life / arc.maxLife) * 0.9;
                    const centerA = -Math.PI * 0.5 + arc.angleRad;
                    const arcR = 64;
                    const arcPts: number[] = [];
                    for (let k = -5; k <= 5; k++) {
                        const a = centerA + (k / 5) * 0.54;
                        arcPts.push(heroPt.x + Math.cos(a) * arcR, heroPt.y + Math.sin(a) * arcR * 0.8);
                    }
                    VfxDraw.withAlpha(g, alpha, () => {
                        g.drawLines(0, 0, arcPts, '#EF4444', 7.0);
                    });
                }
            }
        }
        if (this._multiKill.currentBanner && this._multiKill.bannerTimer > 0) {
            const mk = this._multiKill.currentBanner;
            const locMk = this._commercialPrefs.locale;
            const alpha = Math.min(1, this._multiKill.bannerTimer * 2.2);
            const popY = 144 - Math.min(10, (1.65 - this._multiKill.bannerTimer) * 18);
            VfxDraw.withAlpha(g, alpha, () => {
                UiKit.drawChamferPlate(g, W * 0.5 - 122, popY, 244, 34, {
                    cutTL: 10,
                    cutTR: 0,
                    cutBR: 10,
                    cutBL: 0,
                    fill: '#0A091B',
                    fillAlpha: 0.92,
                    border: mk.color,
                    borderW: 2.0,
                    accentCol: mk.color,
                    accentEdge: 'left',
                });
                VfxDraw.drawText(
                    g,
                    `✦ ${tLoc(locMk, mk.titleZh, mk.titleEn)}`,
                    W * 0.5 + 2,
                    popY + 7,
                    'bold 17px PingFang SC',
                    mk.color,
                    '#050712',
                    3
                );
            });
        }
        if (m.rangeMode || this._showDpsHud) {
            this._drawDpsTelemetryPanel(g);
        }
        if (m.rangeMode) {
            this._drawRangeToolbar(g);
        } else if (this._onboarding.isVisible() && !this._showDpsHud) {
            this._drawOnboardingHud(g);
        }

        // Stage 12: Floating 3D Holographic Ghost Nameplate + Live Split Delta Pill!
        if (this._socialGhostActivePos.active && this._socialGhostLabel) {
            const gp = Scene3DHelper.projectToVirtual(
                this._camera,
                this._vp,
                this._socialGhostActivePos.x,
                this._socialGhostActivePos.y,
                this._socialGhostActivePos.z
            );
            if (gp.visible && gp.x > 42 && gp.x < W - 42 && gp.y > 42 && gp.y < H - 42) {
                const gDist = Math.round(Math.hypot(this._socialGhostActivePos.x - m.px, this._socialGhostActivePos.z - m.pz));
                VfxDraw.withAlpha(g, 0.94, () => {
                    g.drawPoly(gp.x, gp.y + 8, [0, -7, 7, 0, 0, 7, -7, 0], '#22D3EE', '#E0F2FE', 1.6);
                    UiKit.drawChamferPlate(g, gp.x - 66, gp.y - 23, 132, 21, {
                        cutTL: 5,
                        cutTR: 0,
                        cutBR: 5,
                        cutBL: 0,
                        fill: '#082F49',
                        fillAlpha: 0.9,
                        border: '#22D3EE',
                        borderW: 1.3,
                        accentCol: '#67E8F9',
                        accentEdge: 'left',
                    });
                    VfxDraw.drawText(g, `◈ ${this._socialGhostLabel} · ${gDist}m`, gp.x + 2, gp.y - 19, 'bold 10px PingFang SC', '#A5F3FC', 'transparent', 0);
                });
            }
            if (this._socialGhostDelta !== null) {
                const delta = this._socialGhostDelta;
                const ahead = delta <= 0;
                const dCol = ahead ? '#4ADE80' : '#FB7185';
                const dStr = `${delta > 0 ? '+' : ''}${delta.toFixed(2)}s`;
                const locGh = this._commercialPrefs.locale;
                const stTag = ahead ? tLoc(locGh, '领先', 'AHEAD') : tLoc(locGh, '落后', 'BEHIND');
                const hasBoss = Boolean(m.boss && m.boss.alive);
                const pillX = hasBoss ? W - 278 : W * 0.5 - 128;
                const pillY = hasBoss ? 68 : 74;
                UiKit.drawChamferPlate(g, pillX, pillY, 256, 22, {
                    cutTL: 6,
                    cutTR: 0,
                    cutBR: 6,
                    cutBL: 0,
                    fill: '#0A091B',
                    fillAlpha: 0.9,
                    border: dCol,
                    borderW: 1.25,
                    accentCol: '#22D3EE',
                    accentEdge: 'left',
                });
                VfxDraw.drawText(g, `◈ ${this._socialGhostLabel}  ${dStr} ${stTag}`, pillX + 132, pillY + 4, 'bold 10.5px PingFang SC', dCol, 'transparent', 0);
            }
        }
        // Stage 13: Floating Golden 3D Collectible Intel Tape Tag + Zero-Hijack Tactical Radio Briefing!
        if (m.intelTape && !m.intelTape.collected) {
            const tp = Scene3DHelper.projectToVirtual(this._camera, this._vp, m.intelTape.x, 2.5, m.intelTape.z);
            if (tp.visible && tp.x > 40 && tp.x < W - 40 && tp.y > 40 && tp.y < H - 40) {
                const tDist = Math.round(Math.hypot(m.intelTape.x - m.px, m.intelTape.z - m.pz));
                UiKit.drawChamferPlate(g, tp.x - 54, tp.y - 22, 108, 20, {
                    cutTL: 5,
                    cutTR: 0,
                    cutBR: 5,
                    cutBL: 0,
                    fill: '#1F1806',
                    fillAlpha: 0.9,
                    border: '#FACC15',
                    borderW: 1.3,
                    accentCol: '#FACC15',
                    accentEdge: 'left',
                });
                VfxDraw.drawText(g, `📼 ${m.intelTape.code} · ${tDist}m`, tp.x + 2, tp.y - 18, 'bold 10px PingFang SC', '#FEF08A', 'transparent', 0);
            }
        }
        if (this._activeBriefing && this._briefingTimer > 0) {
            this._drawRadioBriefing(g);
        }

        // 5. Right-Side Cyber-Noir Kinetic Combo Plate + 4-Segment Slanted Decay Bar (Cyberpunk × DMC!)
        if (m.combo >= 2) {
            const cScale = 1 + this._comboPop * 0.16;
            const cw = 94 * cScale;
            const ch = 56 * cScale;
            const cx = W - 18 - cw;
            const cy = H * 0.5 - ch * 0.5;
            const hotCol = m.combo >= 15 ? '#FACC15' : m.combo >= 8 ? '#F472B6' : '#C084FC';
            UiKit.drawChamferPlate(g, cx, cy, cw, ch, {
                cutTL: 12,
                cutTR: 0,
                cutBR: 12,
                cutBL: 0,
                fill: '#130926',
                fillAlpha: 0.88,
                border: hotCol,
                borderW: 1.6,
                accentCol: hotCol,
                accentEdge: 'left',
                brackets: true,
                bracketColor: hotCol,
            });
            VfxDraw.drawText(g, `${m.combo}×`, cx + cw * 0.5 + 2, cy + 7, 'bold 24px PingFang SC', '#FEF08A', '#1E0836', 3.2);
            const decayRatio = Math.max(0, Math.min(1, m.comboTimer / 3.2));
            UiKit.drawSegmentedBar(g, cx + 11, cy + ch - 13, cw - 20, 6.5, decayRatio, decayRatio, 4, 3.5, hotCol, '#FFFFFF', '#1E1138');
        }

        // 6. Bottom-Left Spaced 2x2 Octagonal Tactical Skill Pods ([F] Dash, [E] Nova, [Q] Auto-Sentry Turret, [R] Cryo-Heal Beacon!)
        const dashReady = m.dashCooldown <= 0;
        const dashRatio = dashReady ? 1 : 1 - m.dashCooldown / m.dashMaxCooldown;
        this._drawSkillMedallion(g, SKILL_F_X, SKILL_F_Y, 'F', dashReady ? '#0C3B5E' : '#111626', dashReady ? '#7DD3FC' : '#475569', dashRatio, 'dash', dashReady);

        const novaReady = m.soulEnergy >= 10;
        const novaRatio = Math.min(1, m.soulEnergy / 10);
        this._drawSkillMedallion(g, SKILL_E_X, SKILL_E_Y, 'E', novaReady ? '#6B240C' : '#111626', novaReady ? '#FDE047' : '#475569', novaRatio, 'nova', novaReady);

        const turretReady = m.soulEnergy >= 10;
        const turretRatio = Math.min(1, m.soulEnergy / 10);
        this._drawSkillMedallion(g, SKILL_Q_X, SKILL_Q_Y, 'Q', turretReady ? '#0B4657' : '#111626', turretReady ? '#22D3EE' : '#475569', turretRatio, 'sentry', turretReady);

        const cryoReady = m.soulEnergy >= 12;
        const cryoRatio = Math.min(1, m.soulEnergy / 12);
        this._drawSkillMedallion(g, SKILL_R_X, SKILL_R_Y, 'R', cryoReady ? '#0C3B5E' : '#111626', cryoReady ? '#67E8F9' : '#475569', cryoRatio, 'cryo', cryoReady);

        const wingReady = m.soulEnergy >= 14;
        const wingRatio = m.wingman.active ? m.wingman.life / m.wingman.maxLife : Math.min(1, m.soulEnergy / 14);
        this._drawSkillMedallion(g, SKILL_G_X, SKILL_G_Y, 'G', m.wingman.active ? '#422006' : wingReady ? '#1E3A5F' : '#111626', m.wingman.active || wingReady ? '#FACC15' : '#475569', wingRatio, 'wingman', wingReady || m.wingman.active);

        // 7. Bottom-Right Cyber-Noir Hex Soul Energy Conduit
        const orbSpring = this._ui.getSpring('nova_btn');
        const orbPop = 1 + this._soulOrbPop * 0.14;
        const oy = SOUL_ORB_Y + orbSpring.pressT * 3 - orbSpring.hoverT * 2;
        const pulse = novaReady ? 0.5 + Math.sin(this._time * 5.5) * 0.5 : 0;
        UiKit.drawChamferPlate(g, SOUL_ORB_X - 46, oy - 20, 114, 40, {
            cutTL: 0,
            cutTR: 12,
            cutBR: 0,
            cutBL: 12,
            fill: '#0A091B',
            fillAlpha: 0.86,
            border: novaReady ? '#67E8F9' : '#3B366B',
            borderW: novaReady ? 1.6 : 1.25,
            accentCol: novaReady ? '#22D3EE' : '#475569',
            accentEdge: 'bottom',
        });
        VfxDraw.drawText(g, `${m.soulEnergy}`, SOUL_ORB_X + 26, oy - 12, 'bold 22px PingFang SC', '#FDE047', '#0B0E1A', 3);
        if (pulse > 0.05 || this._soulOrbPop > 0.05) {
            VfxDraw.withAlpha(g, 0.16 + pulse * 0.18 + this._soulOrbPop * 0.25, () =>
                g.drawPoly(0, 0, hexPoly(SOUL_ORB_X - 40, oy, (26 + pulse * 3) * orbPop), '#22D3EE')
            );
        }
        g.drawPoly(0, 0, hexPoly(SOUL_ORB_X - 40, oy, 22 * orbPop), '#0D1328', novaReady ? '#67E8F9' : '#94A3B8', 2.2);
        UiIcons.drawDrop(g, SOUL_ORB_X - 40, oy + 1, 12.5 * orbPop, '#67E8F9', '#083344');
        g.drawCircle(SOUL_ORB_X - 42, oy + 3, 3.6 * orbPop, '#ECFEFF');

        // In-Combat Active Weapon Branch Quick-Toggle Pill ([B] A/B/C) & Tactical Agent Badge!
        const loc = this._commercialPrefs.locale;
        const activeOp = m.getOperatorSpec();
        UiKit.drawChamferPlate(g, 18, H - 234, 128, 22, {
            cutTL: 6,
            cutTR: 0,
            cutBR: 6,
            cutBL: 0,
            fill: '#0A091B',
            fillAlpha: 0.88,
            border: activeOp.color,
            borderW: 1.2,
            accentCol: activeOp.color,
            accentEdge: 'left',
        });
        VfxDraw.drawText(
            g,
            `${loc === 'en' ? activeOp.nameEn : activeOp.name}`,
            86,
            H - 230,
            'bold 10.5px PingFang SC',
            activeOp.color,
            'transparent',
            0
        );
        // Stage 10: Active Equipped Relics Pills cleanly positioned next to Agent Badge!
        const eqRelics = m.equippedRelics ?? [];
        for (let ri = 0; ri < eqRelics.length; ri++) {
            const rSpec = ZR_RELICS.find((r) => r.id === eqRelics[ri]);
            if (!rSpec) continue;
            const rx = 152 + ri * 116;
            UiKit.drawChamferPlate(g, rx, H - 234, 110, 22, {
                cutTL: 5,
                cutTR: 0,
                cutBR: 5,
                cutBL: 0,
                fill: '#0A091B',
                fillAlpha: 0.88,
                border: rSpec.color,
                borderW: 1.15,
                accentCol: rSpec.color,
                accentEdge: 'left',
            });
            VfxDraw.drawText(
                g,
                tLoc(loc, rSpec.nameZh, rSpec.nameEn),
                rx + 58,
                H - 230,
                'bold 10px PingFang SC',
                rSpec.color,
                'transparent',
                0
            );
        }

        const curBranch = m.getWeaponBranch(m.weaponId);
        const brX = W - 134;
        const brY = H - 106;
        UiKit.drawChamferPlate(g, brX, brY, 116, 24, {
            cutTL: 7,
            cutTR: 0,
            cutBR: 7,
            cutBL: 0,
            fill: curBranch.slot === 'C' ? '#360B1E' : curBranch.slot === 'B' ? '#23103D' : '#0A091B',
            fillAlpha: 0.9,
            border: curBranch.accentColor,
            borderW: curBranch.slot !== 'A' ? 1.5 : 1.1,
            accentCol: curBranch.accentColor,
            accentEdge: 'left',
        });
        VfxDraw.drawText(
            g,
            `[B] ${curBranch.slot}·${locShort(loc, ZR_EN_MAP, curBranch.id, curBranch.shortTag)}`,
            brX + 60,
            brY + 5,
            'bold 10.5px PingFang SC',
            curBranch.slot !== 'A' ? curBranch.accentColor : '#CBD5E1',
            'transparent',
            0
        );

        // Awakened Super-Weapon Evolution Golden Badge floating cleanly above Branch Pill!
        if (m.activeEvolution) {
            const evo = m.activeEvolution;
            const ew = 196;
            const ex = W - ew - 18;
            const ey = brY - 34;
            UiKit.drawChamferPlate(g, ex, ey, ew, 28, {
                cutTL: 8,
                cutTR: 0,
                cutBR: 8,
                cutBL: 0,
                fill: '#231604',
                fillAlpha: 0.92,
                border: evo.color,
                borderW: 1.5,
                accentCol: evo.color,
                accentEdge: 'left',
            });
            VfxDraw.drawText(g, `✦ ${locName(loc, ZR_EN_MAP, evo.id, evo.name)}`, ex + ew * 0.5 + 4, ey + 7, 'bold 12px PingFang SC', '#FEF08A', '#1E1102', 2);
        }
        // Active Hazard Contracts Multiplier Pill (if contracts active!)
        if (m.activeContracts.length > 0) {
            const pct = m.activeContracts.length * 40;
            const cx = W - 120;
            const cy = 62;
            UiKit.drawChamferPlate(g, cx, cy, 102, 22, {
                cutTL: 6,
                cutTR: 0,
                cutBR: 6,
                cutBL: 0,
                fill: '#2A1205',
                fillAlpha: 0.88,
                border: '#F59E0B',
                borderW: 1.2,
                accentCol: '#FACC15',
                accentEdge: 'left',
            });
            VfxDraw.drawText(g, `${tLoc(loc, '契约', 'RISK')} +${pct}%`, cx + 53, cy + 4, 'bold 11px PingFang SC', '#FEF08A', 'transparent', 0);
        }

        // Compact Beveled Blood-Moon Overtime Trigger Button once extraction opens
        if (m.extractionOpen && !m.overtimeActive) {
            const ovBtn = UiKit.drawChamferButton(g, {
                x: OVERTIME_BTN_X,
                y: OVERTIME_BTN_Y,
                w: OVERTIME_BTN_W,
                h: OVERTIME_BTN_H,
                cut: 9,
                fill: '#5B0F14',
                border: '#FACC15',
                accentCol: '#FACC15',
                glowCol: '#EF4444',
                active: true,
                spring: this._ui.getSpring('overtime_btn'),
            });
            UiIcons.drawCrown(g, ovBtn.cx - 38, ovBtn.cy, 7.5, '#FACC15', '#450A0A');
            VfxDraw.drawText(g, '×1.8', ovBtn.cx - 2, ovBtn.cy - 8, 'bold 14px PingFang SC', '#FEF08A', '#0A0716', 2);
            UiKit.drawTacticalKeycap(g, ovBtn.cx + 42, ovBtn.cy, 'X', '#FACC15');
        }

        // Sleek chamfered top-center tactical event toast
        if (this._bannerTimer > 0) {
            const ba = Math.min(1, this._bannerTimer * 2.5);
            VfxDraw.withAlpha(g, ba, () => {
                UiKit.drawChamferPlate(g, W * 0.5 - 104, 16, 208, 32, {
                    cutTL: 9,
                    cutTR: 9,
                    cutBR: 9,
                    cutBL: 9,
                    fill: '#0A091B',
                    fillAlpha: 0.9,
                    border: this._bannerColor,
                    borderW: 1.5,
                    accentCol: this._bannerColor,
                    accentEdge: 'top',
                });
                VfxDraw.drawText(g, this._bannerText, W * 0.5, 24, 'bold 14px PingFang SC', this._bannerColor, '#050610', 2.4);
            });
        }

        // Boss Phase-2 Enrage Holographic Warning Strip + Steam/TapTap Achievement Unlock Toast!
        if (this._bossPhase2AlertTimer > 0 && m.boss && m.boss.alive) {
            const ba = Math.min(1, this._bossPhase2AlertTimer * 1.6);
            VfxDraw.withAlpha(g, ba, () => {
                UiKit.drawChamferPlate(g, W * 0.5 - 196, 108, 392, 28, {
                    cutTL: 8,
                    cutTR: 8,
                    cutBR: 8,
                    cutBL: 8,
                    fill: '#3B0812',
                    fillAlpha: 0.92,
                    border: '#F97316',
                    borderW: 1.5,
                    accentCol: '#FACC15',
                    accentEdge: 'left',
                });
                VfxDraw.drawText(
                    g,
                    tLoc(loc, '⚠ 暴君狂暴二阶段 · 诱入油桶眩晕 ×1.55 破甲!!', '⚠ BOSS PHASE 2 · BAIT CHARGE INTO BARRELS ×1.55!!'),
                    W * 0.5 + 4,
                    115,
                    'bold 12px PingFang SC',
                    '#FEF08A',
                    '#050712',
                    2
                );
            });
        }
        if (this._achToast) {
            const toast = this._achToast;
            const slide = Math.min(1, toast.timer * 3, (3.4 - toast.timer) * 4 + 0.15);
            const tw = 248;
            const tx = W - tw - 18 + (1 - slide) * 40;
            const ty = 92;
            VfxDraw.withAlpha(g, Math.max(0.05, Math.min(1, slide)), () => {
                UiKit.drawChamferPlate(g, tx, ty, tw, 48, {
                    cutTL: 10,
                    cutTR: 0,
                    cutBR: 10,
                    cutBL: 0,
                    fill: '#0A091B',
                    fillAlpha: 0.94,
                    border: '#FACC15',
                    borderW: 1.6,
                    accentCol: toast.spec.color,
                    accentEdge: 'left',
                });
                UiIcons.drawCrown(g, tx + 26, ty + 24, 10, '#FACC15', '#422006');
                VfxDraw.drawText(
                    g,
                    `${tLoc(loc, '成就解锁', 'UNLOCKED')} · ${locName(loc, ZR_EN_MAP, toast.spec.id, toast.spec.name)}`,
                    tx + 132,
                    ty + 8,
                    'bold 12px PingFang SC',
                    '#FEF08A',
                    'transparent',
                    0
                );
                VfxDraw.drawText(
                    g,
                    tLoc(loc, `${toast.spec.desc}  +${toast.spec.rewardCredits}`, `REWARD +${toast.spec.rewardCredits} CREDITS`),
                    tx + 138,
                    ty + 26,
                    '10px PingFang SC',
                    '#CBD5E1',
                    'transparent',
                    0
                );
            });
        }

        // Minimal keycap-only auto-fading first-run hint (auto-adapts to Gamepad!)
        if (this._hintAlpha > 0.02 && !this._touchMode) {
            VfxDraw.withAlpha(g, this._hintAlpha * 0.78, () => {
                UiKit.drawChamferPlate(g, W * 0.5 - 144, H - 40, 288, 26, {
                    cutTL: 7,
                    cutTR: 7,
                    cutBR: 0,
                    cutBL: 0,
                    fill: '#0A091B',
                    fillAlpha: 0.82,
                    border: '#312E5E',
                    borderW: 1.1,
                });
                const hintStr = this._gamepad.connected
                    ? tLoc(loc, 'LS 移动 · RS 瞄准射击 · A 闪避 · B 新星 · X 炮塔', 'LS MOVE · RS AIM/FIRE · A DASH · B NOVA · X TURRET')
                    : 'WASD  ·  LMB  ·  F  ·  E  ·  Q  ·  R';
                VfxDraw.drawText(g, hintStr, W * 0.5, H - 34, 'bold 10.5px PingFang SC', '#BAE6FD', 'transparent', 0);
            });
        }
        if (this._joyActive) {
            VfxDraw.withAlpha(g, 0.36, () => {
                g.drawCircle(this._joyOriginX, this._joyOriginY, 56, '#0F172A', '#38BDF8', 2.4);
            });
            VfxDraw.withAlpha(g, 0.78, () => {
                g.drawCircle(this._joyCurX, this._joyCurY, 24, '#38BDF8', '#E0F2FE', 2.4);
            });
        }
        if (this._aimJoyActive) {
            VfxDraw.withAlpha(g, 0.36, () => {
                g.drawCircle(this._aimJoyOriginX, this._aimJoyOriginY, 56, '#1E0818', '#F43F5E', 2.4);
            });
            VfxDraw.withAlpha(g, 0.82, () => {
                g.drawCircle(this._aimJoyCurX, this._aimJoyCurY, 24, '#F43F5E', '#FFE4E6', 2.4);
            });
        }
        if (this._pointerSeen && !this._touchMode) {
            this._drawTacticalCrosshair(g);
        }

        this._ui.drawRipples(g);
    }

    private _drawArchetypeIcon(g: Laya.Graphics, arch: ZrBoonArchetype, cx: number, cy: number, r: number, color: string): void {
        if (arch === 'precision') UiIcons.drawCrosshair(g, cx, cy, r, color);
        else if (arch === 'soul') UiIcons.drawDrop(g, cx, cy, r, color, '#082F49');
        else if (arch === 'barrage') UiIcons.drawFlame(g, cx, cy, r, color);
        else UiIcons.drawCrown(g, cx, cy, r, color, '#1E1133');
    }

    private _drawZrUpgradeIcon(g: Laya.Graphics, cx: number, cy: number, id: ZrUpgradeId, col: string, r = 16): void {
        if (id === 'maxHp') UiIcons.drawShield(g, cx, cy, r, col, '#050712');
        else if (id === 'startSoul') UiIcons.drawDrop(g, cx, cy, r, col, '#082F49');
        else if (id === 'dashCd') UiIcons.drawBoostBrush(g, cx, cy, r * 0.9, col);
        else UiIcons.drawCoin(g, cx, cy, r, col, '#422006');
    }

    private _drawWeaponSilhouette(g: Laya.Graphics, cx: number, cy: number, wid: ZrWeaponId, col: string): void {
        if (wid === 'akimbo_9mm') {
            // Twin sleek pistols (offset silhouette)
            g.drawRect(cx - 17, cy - 10, 20, 5, col);
            g.drawRect(cx - 15, cy - 5, 5.5, 8.5, '#94A3B8');
            g.drawRect(cx - 3, cy + 1, 20, 5, col);
            g.drawRect(cx - 1, cy + 6, 5.5, 8.5, '#CBD5E1');
        } else if (wid === 'twin_smg') {
            // Compact rapid-fire dual SMGs with extended mag
            g.drawRect(cx - 16, cy - 8, 25, 6.5, col);
            g.drawRect(cx + 9, cy - 6.5, 7, 3, '#E2E8F0');
            g.drawRect(cx - 3, cy - 1.5, 4.5, 12, '#A855F7');
            g.drawRect(cx - 14, cy - 1.5, 5.5, 8.5, '#94A3B8');
        } else if (wid === 'soul_revolver') {
            // Long-barrel golden revolver with cylinder
            g.drawRect(cx - 18, cy - 7, 34, 4.8, col);
            g.drawCircle(cx - 5, cy - 1.5, 5, '#FEF08A', '#422006', 1.3);
            g.drawRect(cx - 16, cy - 1.5, 6.5, 11, '#94A3B8');
        } else if (wid === 'sawed_shotgun') {
            // Chunky double-barrel sawed-off shotgun
            g.drawRect(cx - 18, cy - 7, 31, 4.8, col);
            g.drawRect(cx - 16, cy - 1.5, 29, 4.2, '#FDBA74');
            g.drawRect(cx - 18, cy + 2, 9, 8.5, '#94A3B8');
        } else if (wid === 'arc_taser') {
            // Twin-prong electric arc caster + glowing spark bolt!
            g.drawRect(cx - 16, cy - 5.5, 22, 7.5, '#334155');
            g.drawRect(cx + 6, cy - 7.5, 10, 3, col);
            g.drawRect(cx + 6, cy + 1, 10, 3, col);
            g.drawRect(cx - 13, cy + 2, 5.5, 8.5, '#94A3B8');
            UiIcons.drawBolt(g, cx + 12, cy - 1.5, 5.5, '#ECFEFF');
        } else if (wid === 'plasma_gl') {
            // Soul Plasma Cannon (chunky rotary drum launcher!)
            g.drawRect(cx - 17, cy - 7, 30, 6.5, col);
            g.drawCircle(cx - 2, cy + 1, 7, '#831843', '#F472B6', 1.5);
            g.drawRect(cx + 12, cy - 8.5, 5, 9.5, '#FBCFE8');
        } else if (wid === 'cryo_beam') {
            // Twin Cryo-Shard Emitter with glowing frost crystal prism tip!
            g.drawRect(cx - 16, cy - 6.5, 22, 5.2, '#1E3A5F');
            g.drawRect(cx - 14, cy - 1, 20, 4.2, col);
            g.drawPoly(cx + 11, cy - 2, [0, -7, 8, 0, 0, 7, -6, 0], '#ECFEFF', col, 1.4);
            g.drawRect(cx - 13, cy + 3, 5.5, 8, '#94A3B8');
        } else {
            // Void Chakram: Spinning neon-violet cyber-ring disc with razor cross-fins!
            g.drawCircle(cx, cy, 11.5, '#2E1065', col, 2.6);
            g.drawCircle(cx, cy, 5.5, '#0A091B', '#F0ABFC', 1.5);
            g.drawPoly(cx, cy - 12, [0, -4, 3.5, 2, -3.5, 2], '#F0ABFC');
            g.drawPoly(cx, cy + 12, [0, 4, 3.5, -2, -3.5, -2], '#F0ABFC');
            g.drawPoly(cx - 12, cy, [-4, 0, 2, -3.5, 2, 3.5], '#F0ABFC');
            g.drawPoly(cx + 12, cy, [4, 0, -2, -3.5, -2, 3.5], '#F0ABFC');
        }
    }

    private _drawTacticalCrosshair(g: Laya.Graphics): void {
        const pt = this._vp.getPointerVirtual();
        const wid = this._model.weaponId;
        const bloom = this._crosshairRecoil * 6.5;
        const r = 9 + bloom;
        const firing = this._muzzleFlashTimer > 0;
        const baseCol = ZR_WEAPONS[wid].accentColor;
        const col = this._killMarkerTimer > 0 ? '#FDE047' : firing ? '#FEF08A' : baseCol;

        if (wid === 'sawed_shotgun') {
            const sr = 15 + bloom;
            g.drawCircle(pt.x, pt.y, sr, null, col, 2.2);
            g.drawCircle(pt.x, pt.y, 2.2, '#FFFFFF');
        } else if (wid === 'arc_taser') {
            const dr = 11 + bloom * 0.7;
            g.drawPoly(0, 0, [pt.x, pt.y - dr, pt.x + dr, pt.y, pt.x, pt.y + dr, pt.x - dr, pt.y], undefined, col, 2.0);
            g.drawCircle(pt.x, pt.y, 2.4, '#ECFEFF');
        } else if (wid === 'plasma_gl') {
            const pr = 14 + bloom * 0.8;
            g.drawCircle(pt.x, pt.y, pr, null, col, 2.2);
            g.drawCircle(pt.x, pt.y, pr * 0.45, null, '#FBCFE8', 1.4);
            g.drawCircle(pt.x, pt.y, 2.2, '#FFFFFF');
        } else {
            g.drawCircle(pt.x, pt.y, r, null, col, 1.8);
            g.drawLine(pt.x - r - 6, pt.y, pt.x - r + 2, pt.y, col, 2);
            g.drawLine(pt.x + r - 2, pt.y, pt.x + r + 6, pt.y, col, 2);
            g.drawLine(pt.x, pt.y - r - 6, pt.x, pt.y - r + 2, col, 2);
            g.drawLine(pt.x, pt.y + r - 2, pt.x, pt.y + r + 6, col, 2);
            g.drawCircle(pt.x, pt.y, 2, '#FFFFFF');
        }

        if (this._hitMarkerTimer > 0 && this._killMarkerTimer <= 0) {
            const p = this._hitMarkerTimer / 0.11;
            const d0 = 4;
            const d1 = 9 + (1 - p) * 3;
            VfxDraw.withAlpha(g, Math.min(1, p * 1.6), () => {
                g.drawLine(pt.x - d1, pt.y - d1, pt.x - d0, pt.y - d0, '#FFFFFF', 2.4);
                g.drawLine(pt.x + d0, pt.y - d0, pt.x + d1, pt.y - d1, '#FFFFFF', 2.4);
                g.drawLine(pt.x - d1, pt.y + d1, pt.x - d0, pt.y + d0, '#FFFFFF', 2.4);
                g.drawLine(pt.x + d0, pt.y + d0, pt.x + d1, pt.y + d1, '#FFFFFF', 2.4);
            });
        }

        if (this._killMarkerTimer > 0) {
            const p = this._killMarkerTimer / 0.19;
            const d0 = 4.5;
            const d1 = 12 + (1 - p) * 5;
            VfxDraw.withAlpha(g, Math.min(1, p * 1.5), () => {
                g.drawCircle(pt.x, pt.y, 13 + (1 - p) * 14, null, '#FB7185', 2.2);
                g.drawLine(pt.x - d1, pt.y - d1, pt.x - d0, pt.y - d0, '#FB7185', 3);
                g.drawLine(pt.x + d0, pt.y - d0, pt.x + d1, pt.y - d1, '#FB7185', 3);
                g.drawLine(pt.x - d1, pt.y + d1, pt.x - d0, pt.y + d0, '#FB7185', 3);
                g.drawLine(pt.x + d0, pt.y + d0, pt.x + d1, pt.y + d1, '#FB7185', 3);
            });
        }

        if (this._shieldMarkerTimer > 0) {
            const p = this._shieldMarkerTimer / 0.14;
            const s = 12 + (1 - p) * 6;
            VfxDraw.withAlpha(g, p, () => {
                g.drawPoly(0, 0, [pt.x, pt.y - s, pt.x + s, pt.y, pt.x, pt.y + s, pt.x - s, pt.y], undefined, '#38BDF8', 2.4);
            });
        }
    }

    private _drawSkillMedallion(
        g: Laya.Graphics,
        cx: number,
        cy: number,
        key: string,
        fill: string,
        border: string,
        fillRatio: number,
        icon: 'dash' | 'nova' | 'sentry' | 'cryo' | 'wingman',
        ready: boolean
    ): void {
        UiKit.drawTacticalPod(g, {
            cx,
            cy,
            r: 25,
            shape: 'octa',
            fill,
            accentCol: border,
            ready,
            chargeRatio: fillRatio,
            keyLabel: key,
            pulseTime: ready ? this._time : undefined,
        });
        const iy = fillRatio < 0.99 ? cy - 2 : cy;
        if (icon === 'dash') {
            UiIcons.drawBoostBrush(g, cx, iy, 11.5, ready ? '#E0F2FE' : '#64748B');
        } else if (icon === 'nova') {
            UiIcons.drawClapBurst(g, cx, iy, 11.5, ready ? '#FEF08A' : '#64748B');
        } else if (icon === 'sentry') {
            UiIcons.drawCrosshair(g, cx, iy, 11, ready ? '#ECFEFF' : '#64748B');
            g.drawCircle(cx, iy, 2.8, ready ? '#FACC15' : '#475569');
        } else if (icon === 'wingman') {
            const c = ready ? '#FACC15' : '#64748B';
            g.drawPoly(cx, iy, [0, -10.5, 11, 0, 0, 10.5, -11, 0], undefined, c, 2.0);
            g.drawCircle(cx, iy, 4.0, ready ? '#22D3EE' : '#334155');
        } else {
            // Cryo-Heal diamond crystal + cross
            const c = ready ? '#ECFEFF' : '#64748B';
            g.drawPoly(cx, iy, [0, -10.5, 8.5, 0, 0, 10.5, -8.5, 0], undefined, c, 2.0);
            g.drawLine(cx - 4.2, iy, cx + 4.2, iy, c, 2.0);
            g.drawLine(cx, iy - 4.2, cx, iy + 4.2, c, 2.0);
        }
    }

    private _drawDpsTelemetryPanel(g: Laya.Graphics): void {
        const snap = this._model.dpsMeter.getSnapshot();
        const loc = this._commercialPrefs.locale;
        const px = 18;
        const py = 70;
        const pw = 226;
        const ph = 148;
        UiKit.drawChamferPlate(g, px, py, pw, ph, {
            cutTL: 10,
            cutTR: 0,
            cutBR: 12,
            cutBL: 0,
            fill: '#0A091B',
            fillAlpha: 0.9,
            border: '#22D3EE',
            borderW: 1.5,
            accentCol: '#22D3EE',
            accentEdge: 'top',
        });
        VfxDraw.drawText(g, tLoc(loc, '⚡ 实时 DPS 遥测', '⚡ LIVE DPS TELEMETRY'), px + 88, py + 8, 'bold 11.5px PingFang SC', '#67E8F9', 'transparent', 0);
        UiKit.drawTacticalKeycap(g, px + pw - 22, py + 15, 'H', '#64748B');

        VfxDraw.drawText(g, `${snap.currentDps}`, px + 62, py + 28, 'bold 28px PingFang SC', '#FFFFFF', '#050712', 3);
        VfxDraw.drawText(g, 'DPS', px + 112, py + 41, 'bold 11px PingFang SC', '#38BDF8', 'transparent', 0);

        VfxDraw.drawText(g, tLoc(loc, `峰值 ${snap.peakDps}`, `PEAK ${snap.peakDps}`), px + 178, py + 30, 'bold 11.5px PingFang SC', '#FACC15', 'transparent', 0);
        VfxDraw.drawText(
            g,
            snap.lastTtkSeconds > 0 ? `TTK ${snap.lastTtkSeconds.toFixed(2)}s` : `${tLoc(loc, '暴击', 'CRIT')} ${snap.critRatePct}%`,
            px + 178,
            py + 46,
            'bold 11px PingFang SC',
            snap.lastTtkSeconds > 0 ? '#4ADE80' : '#F472B6',
            'transparent',
            0
        );

        const chartX = px + 12;
        const chartY = py + 68;
        const chartW = pw - 24;
        const chartH = 48;
        g.drawRect(chartX, chartY, chartW, chartH, '#060512', '#2A2750', 1);
        const bars = snap.sparkline;
        const barStep = chartW / bars.length;
        for (let i = 0; i < bars.length; i++) {
            const ratio = Math.min(1, bars[i] / Math.max(80, snap.maxBinDps));
            const bh = Math.max(2, Math.round(ratio * (chartH - 6)));
            const col = ratio > 0.78 ? '#F43F5E' : ratio > 0.45 ? '#FACC15' : '#22D3EE';
            g.drawRect(chartX + i * barStep + 1.5, chartY + chartH - 3 - bh, Math.max(3, barStep - 3), bh, col);
        }

        VfxDraw.drawText(
            g,
            tLoc(
                loc,
                `总伤 ${snap.totalDamage}  ·  暴击 ${snap.critRatePct}%  ·  单发 ${snap.maxHit}`,
                `DMG ${snap.totalDamage} · CRIT ${snap.critRatePct}% · MAX ${snap.maxHit}`
            ),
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
            { id: 'rng_op', key: 'F1', label: tLoc(loc, `干员: ${op.name}`, `AGENT: ${op.nameEn}`), col: op.color, active: true },
            {
                id: 'rng_super',
                key: 'F2',
                label: m.rangeSuperBuild ? tLoc(loc, '超武+僚机 · ON', 'SUPER EVO · ON') : tLoc(loc, '超武+僚机 · OFF', 'SUPER EVO · OFF'),
                col: m.rangeSuperBuild ? '#FACC15' : '#94A3B8',
                active: m.rangeSuperBuild,
            },
            {
                id: 'rng_boss',
                key: 'F3',
                label: m.rangeBossMode ? tLoc(loc, '暴君木桩 · ON', 'BOSS DUMMY · ON') : tLoc(loc, '召唤暴君木桩', 'SPAWN BOSS DUMMY'),
                col: m.rangeBossMode ? '#F97316' : '#94A3B8',
                active: m.rangeBossMode,
            },
            { id: 'rng_reset', key: 'F4', label: tLoc(loc, '重置 DPS / 靶阵', 'RESET DPS / LAB'), col: '#38BDF8', active: false },
        ];
        for (let i = 0; i < items.length; i++) {
            const it = items[i];
            const y = 228 + i * 32;
            const hover = this._ui.hoverId === it.id;
            UiKit.drawChamferPlate(g, 18, y, 224, 26, {
                cutTL: 6,
                cutTR: 0,
                cutBR: 6,
                cutBL: 0,
                fill: hover ? '#1E1542' : it.active ? '#141032' : '#0A091B',
                fillAlpha: 0.9,
                border: hover ? '#FFFFFF' : it.col,
                borderW: 1.2,
                accentCol: it.col,
                accentEdge: 'left',
            });
            UiKit.drawTacticalKeycap(g, 40, y + 13, it.key, it.col);
            VfxDraw.drawText(g, it.label, 144, y + 6, 'bold 11px PingFang SC', hover ? '#FFFFFF' : it.col, 'transparent', 0);
        }
    }

    /** Stage 11: Zero-Hijack Interactive 3-Step First-Run Micro-Tutorial Checklist (top-left below HP plate!) */
    private _drawOnboardingHud(g: Laya.Graphics): void {
        const ob = this._onboarding;
        const loc = this._commercialPrefs.locale;
        const alpha = ob.fadeOutTimer > 0 ? Math.min(1, ob.fadeOutTimer * 0.9) : 0.94;
        const px = 22;
        const py = 66;
        const pw = 276;
        const ph = 128;
        VfxDraw.withAlpha(g, alpha, () => {
            UiKit.drawChamferPlate(g, px, py, pw, ph, {
                cutTL: 10,
                cutTR: 0,
                cutBR: 10,
                cutBL: 0,
                fill: '#0A091B',
                fillAlpha: 0.88,
                border: ob.rewardClaimed ? '#4ADE80' : '#38BDF8',
                borderW: 1.4,
                accentCol: ob.rewardClaimed ? '#4ADE80' : '#38BDF8',
                accentEdge: 'left',
            });
            VfxDraw.drawText(
                g,
                tLoc(loc, `▸ 暗夜实训 ${ob.getDoneCount()}/3 (+60c)`, `▸ FIELD OPS ${ob.getDoneCount()}/3 (+60c)`),
                px + 106,
                py + 8,
                'bold 11.5px PingFang SC',
                ob.rewardClaimed ? '#4ADE80' : '#7DD3FC',
                'transparent',
                0
            );
            VfxDraw.drawText(g, '[TAB]', px + pw - 26, py + 9, 'bold 9.5px PingFang SC', '#64748B', 'transparent', 0);
            for (let i = 0; i < ob.steps.length; i++) {
                const st = ob.steps[i];
                const done = ob.completed.has(st.id);
                const sy = py + 32 + i * 30;
                const boxCol = done ? '#4ADE80' : st.color;
                g.drawRect(px + 12, sy + 2, 14, 14, done ? '#064E3B' : '#0F172A', boxCol, 1.4);
                if (done) {
                    VfxDraw.drawText(g, '✓', px + 19, sy + 1, 'bold 11px PingFang SC', '#4ADE80', 'transparent', 0);
                }
                VfxDraw.drawText(
                    g,
                    tLoc(loc, `${st.titleZh} · ${st.hintZh}`, `${st.titleEn}: ${st.hintEn}`),
                    px + 150,
                    sy + 3,
                    '10.5px PingFang SC',
                    done ? '#86EFAC' : '#E2E8F0',
                    'transparent',
                    0
                );
            }
        });
    }

    private _drawTitleModal(g: Laya.Graphics): void {
        const p = this._profile;
        const locT = this._commercialPrefs.locale;
        const fade = Math.min(1, this._modalAnim * 2.2);

        // Seamless multi-strip feathered cinema vignette (70%+ live 3D midnight street unobstructed!)
        for (let k = 0; k < 12; k++) {
            const t = 1 - k / 12;
            const aTop = t * t * 0.48 * fade;
            const aBot = t * t * 0.62 * fade;
            VfxDraw.withAlpha(g, aTop, () => g.drawRect(0, k * 10, W, 10.5, '#070614'));
            VfxDraw.withAlpha(g, aBot, () => g.drawRect(0, H - (k + 1) * 14, W, 14.5, '#070614'));
        }

        // Top-Left Cyber-Noir Architectural Wordmark (glowing vertical neon rail + bold title + micro-code)
        g.drawRect(30, 22, 4, 46, '#22D3EE');
        VfxDraw.drawText(
            g,
            tLoc(locT, '暗夜街区双枪', 'MIDNIGHT RESCUE'),
            locT === 'en' ? 166 : 136,
            20,
            locT === 'en' ? 'bold 27px PingFang SC' : 'bold 30px PingFang SC',
            '#ECFEFF',
            '#050918',
            4
        );
        VfxDraw.drawText(g, 'MIDNIGHT  //  TACTICAL OPS', 118, 56, 'bold 10px PingFang SC', '#7DD3FC', '#040714', 3.2);

        // Top-Right Chamfered Icon-Only Telemetry Plates (Cyberpunk 2077 angular modules)
        const chipY = 24;
        UiKit.drawChamferPlate(g, W - 158, chipY, 120, 38, {
            cutTL: 10,
            cutTR: 0,
            cutBR: 10,
            cutBL: 0,
            fill: '#0A091B',
            fillAlpha: 0.84,
            border: '#FACC15',
            borderW: 1.35,
            accentCol: '#FACC15',
            accentEdge: 'left',
        });
        UiIcons.drawCoin(g, W - 134, chipY + 19, 9.2);
        VfxDraw.drawText(g, `${p.soulCredits}`, W - 84, chipY + 9, 'bold 17px PingFang SC', '#FEF08A', '#050712', 2);

        UiKit.drawChamferPlate(g, W - 266, chipY, 98, 38, {
            cutTL: 10,
            cutTR: 0,
            cutBR: 10,
            cutBL: 0,
            fill: '#0A091B',
            fillAlpha: 0.84,
            border: '#4ADE80',
            borderW: 1.3,
            accentCol: '#4ADE80',
            accentEdge: 'left',
        });
        UiIcons.drawFlag(g, W - 242, chipY + 19, 8.8, '#4ADE80');
        const distBestStr = (p.bestEndlessDistrict ?? 5) > 5 ? `∞D${p.bestEndlessDistrict}` : `${p.bestDistrict}/5`;
        VfxDraw.drawText(g, distBestStr, W - 200, chipY + 9, 'bold 16px PingFang SC', '#86EFAC', '#050712', 2);

        UiKit.drawChamferPlate(g, W - 368, chipY, 92, 38, {
            cutTL: 10,
            cutTR: 0,
            cutBR: 10,
            cutBL: 0,
            fill: '#0A091B',
            fillAlpha: 0.84,
            border: '#C084FC',
            borderW: 1.3,
            accentCol: '#C084FC',
            accentEdge: 'left',
        });
        UiIcons.drawBolt(g, W - 344, chipY + 19, 8.8, '#C084FC');
        VfxDraw.drawText(g, `${p.bestCombo}×`, W - 304, chipY + 9, 'bold 16px PingFang SC', '#E9D5FF', '#050712', 2);

        // Stage 12: Clickable S1 Season Pass Pill (top-right left of Best Combo) + Equipped Season Title!
        const spZrTitle = this._getSeasonState();
        const stZrInfo = getSeasonTier(spZrTitle.xp);
        const unclaimedZrSp = getUnclaimedSeasonCount('zr', spZrTitle);
        UiKit.drawChamferPlate(g, W - 498, chipY, 118, 38, {
            cutTL: 10,
            cutTR: 0,
            cutBR: 10,
            cutBL: 0,
            fill: '#0A091B',
            fillAlpha: 0.88,
            border: unclaimedZrSp > 0 ? '#FACC15' : '#22D3EE',
            borderW: unclaimedZrSp > 0 ? 1.6 : 1.3,
            accentCol: '#22D3EE',
            accentEdge: 'left',
        });
        VfxDraw.drawText(g, `S1 · LV.${stZrInfo.tier}`, W - 438, chipY + 10, 'bold 14px PingFang SC', '#ECFEFF', '#050712', 2);
        if (unclaimedZrSp > 0) {
            g.drawCircle(W - 388, chipY + 10, 5.5, '#FACC15', '#0A091B', 1.4);
            VfxDraw.drawText(g, `${unclaimedZrSp}`, W - 388, chipY + 4, 'bold 8.5px PingFang SC', '#0A091B', 'transparent', 0);
        }
        if (spZrTitle.equippedTitleId && spZrTitle.equippedTitleId !== 'none') {
            const tSp = getSeasonTitleSpec(spZrTitle.equippedTitleId);
            const tLbl = getSeasonTitleLabel(locT, spZrTitle.equippedTitleId);
            VfxDraw.drawText(g, `✦ ${tLbl}`, 270, 56, 'bold 10.5px PingFang SC', tSp.color, '#040714', 2.5);
        }

        // 5 Mode Toggle Blades (Campaign | ∞ Endless | 🏆 Weekly Cup | 🎯 Weapon Lab | ☠ Boss Rush) + 3 Stackable Contracts!
        const loc = this._commercialPrefs.locale;
        const wkPreview = getZrWeeklyCup();
        if (!this._armoryOpen && (this._selectedWeeklyCup || this._selectedRange)) {
            const isWk = this._selectedWeeklyCup;
            const stripCol = isWk ? wkPreview.cup.accentColor : '#22D3EE';
            UiKit.drawChamferPlate(g, W * 0.5 - 290, H - 196, 580, 40, {
                cutTL: 10,
                cutTR: 0,
                cutBR: 10,
                cutBL: 0,
                fill: '#0A091B',
                fillAlpha: 0.92,
                border: stripCol,
                borderW: 1.5,
                accentCol: stripCol,
                accentEdge: 'left',
            });
            if (isWk) {
                const bestWk = p.weeklyBestScore?.[wkPreview.weekKey] ?? 0;
                const bestMedal = formatWeeklyMedalLabel(p.weeklyBestMedal?.[wkPreview.weekKey] ?? 'none', loc);
                VfxDraw.drawText(
                    g,
                    `🏆 ${wkPreview.weekKey} · ${tLoc(loc, wkPreview.cup.nameZh, wkPreview.cup.nameEn)}  (${bestWk > 0 ? `${bestMedal.label} ${bestWk}` : tLoc(loc, '未挑战', 'UNPLAYED')})`,
                    W * 0.5,
                    H - 190,
                    'bold 12px PingFang SC',
                    stripCol,
                    'transparent',
                    0
                );
                VfxDraw.drawText(g, tLoc(loc, wkPreview.cup.rulesZh, wkPreview.cup.rulesEn), W * 0.5, H - 173, '11px PingFang SC', '#E2E8F0', 'transparent', 0);
            } else {
                VfxDraw.drawText(
                    g,
                    tLoc(loc, '🎯 暗夜武器实验室 · 24 柱实时 DPS 波形遥测 + TTK 计时', '🎯 MIDNIGHT WEAPON LAB · LIVE 24-BAR DPS + TTK TELEMETRY'),
                    W * 0.5,
                    H - 190,
                    'bold 12px PingFang SC',
                    '#67E8F9',
                    'transparent',
                    0
                );
                VfxDraw.drawText(
                    g,
                    tLoc(loc, '全 8 武器 [1-8] · 24 分支 [B] · 4 干员 [F1] · 超武+僚机 [F2] · 暴君木桩 [F3] 零停顿热切', 'ALL 8 WEAPONS [1-8] · 24 BRANCHES [B] · 4 AGENTS [F1] · SUPER EVO [F2] · BOSS DUMMY [F3]'),
                    W * 0.5,
                    H - 173,
                    '11px PingFang SC',
                    '#E2E8F0',
                    'transparent',
                    0
                );
            }
        }
        const stripY = H - 146;
        const campActive = !this._selectedEndless && !this._selectedBossRush && !this._selectedWeeklyCup && !this._selectedRange;
        const campBtn = UiKit.drawChamferButton(g, {
            x: 80,
            y: stripY,
            w: 88,
            h: 30,
            cut: 8,
            fill: campActive ? '#0C3B5E' : '#0E0C22',
            border: campActive ? '#38BDF8' : '#3B366B',
            accentCol: campActive ? '#38BDF8' : undefined,
            active: campActive,
            spring: this._ui.getSpring('mode_campaign'),
        });
        VfxDraw.drawText(g, tLoc(loc, '战役 D1-5', 'CAMPAIGN'), campBtn.cx, campBtn.cy - 7, 'bold 10.5px PingFang SC', campActive ? '#E0F2FE' : '#94A3B8', 'transparent', 0);

        const endBtn = UiKit.drawChamferButton(g, {
            x: 174,
            y: stripY,
            w: 96,
            h: 30,
            cut: 8,
            fill: this._selectedEndless ? '#3B0F63' : '#0E0C22',
            border: this._selectedEndless ? '#C084FC' : '#3B366B',
            accentCol: this._selectedEndless ? '#C084FC' : undefined,
            glowCol: this._selectedEndless ? '#A855F7' : undefined,
            active: this._selectedEndless,
            spring: this._ui.getSpring('mode_endless'),
        });
        VfxDraw.drawText(g, tLoc(loc, '∞ 无尽撤离', '∞ ENDLESS'), endBtn.cx, endBtn.cy - 7, 'bold 10.5px PingFang SC', this._selectedEndless ? '#F3E8FF' : '#CBD5E1', 'transparent', 0);

        const wkBtn = UiKit.drawChamferButton(g, {
            x: 276,
            y: stripY,
            w: 96,
            h: 30,
            cut: 8,
            fill: this._selectedWeeklyCup ? '#1E1B4B' : '#0E0C22',
            border: this._selectedWeeklyCup ? wkPreview.cup.accentColor : '#3B366B',
            accentCol: this._selectedWeeklyCup ? wkPreview.cup.accentColor : undefined,
            glowCol: this._selectedWeeklyCup ? wkPreview.cup.accentColor : undefined,
            active: this._selectedWeeklyCup,
            spring: this._ui.getSpring('mode_weekly'),
        });
        VfxDraw.drawText(g, tLoc(loc, '🏆 周赛杯', '🏆 WEEKLY'), wkBtn.cx, wkBtn.cy - 7, 'bold 10.5px PingFang SC', this._selectedWeeklyCup ? '#FFFFFF' : wkPreview.cup.accentColor, 'transparent', 0);

        const rngBtn = UiKit.drawChamferButton(g, {
            x: 378,
            y: stripY,
            w: 88,
            h: 30,
            cut: 8,
            fill: this._selectedRange ? '#083344' : '#0E0C22',
            border: this._selectedRange ? '#22D3EE' : '#3B366B',
            accentCol: this._selectedRange ? '#22D3EE' : undefined,
            glowCol: this._selectedRange ? '#22D3EE' : undefined,
            active: this._selectedRange,
            spring: this._ui.getSpring('mode_range'),
        });
        VfxDraw.drawText(g, tLoc(loc, '🎯 靶场', '🎯 LAB'), rngBtn.cx, rngBtn.cy - 7, 'bold 10.5px PingFang SC', this._selectedRange ? '#ECFEFF' : '#67E8F9', 'transparent', 0);

        const brBtn = UiKit.drawChamferButton(g, {
            x: 472,
            y: stripY,
            w: 100,
            h: 30,
            cut: 8,
            fill: this._selectedBossRush ? '#5B0F1A' : '#0E0C22',
            border: this._selectedBossRush ? '#F43F5E' : '#3B366B',
            accentCol: this._selectedBossRush ? '#F43F5E' : undefined,
            glowCol: this._selectedBossRush ? '#F43F5E' : undefined,
            active: this._selectedBossRush,
            spring: this._ui.getSpring('mode_boss_rush'),
        });
        VfxDraw.drawText(g, tLoc(loc, '☠ BOSS连战', '☠ BOSS RUSH'), brBtn.cx, brBtn.cy - 7, 'bold 10.5px PingFang SC', this._selectedBossRush ? '#FFE4E6' : '#FDA4AF', 'transparent', 0);

        for (let ci = 0; ci < ZR_CONTRACTS.length; ci++) {
            const cSpec = ZR_CONTRACTS[ci];
            const active = this._selectedContracts.includes(cSpec.id);
            const cx = 584 + ci * 108;
            const cBtn = UiKit.drawChamferButton(g, {
                x: cx,
                y: stripY,
                w: 102,
                h: 30,
                cut: 7,
                fill: active ? '#3B1A06' : '#0E0C22',
                border: active ? cSpec.color : '#332E59',
                accentCol: active ? cSpec.color : undefined,
                active,
                spring: this._ui.getSpring(`contract_${cSpec.id}`),
            });
            VfxDraw.drawText(
                g,
                `${locShort(loc, ZR_EN_MAP, cSpec.id, cSpec.shortTag)} +40%`,
                cBtn.cx,
                cBtn.cy - 7,
                'bold 10px PingFang SC',
                active ? '#FEF08A' : '#94A3B8',
                'transparent',
                0
            );
        }

        // Optional Slanted District Chevron Tabs floating cleanly above strip when in Campaign mode & D2+ unlocked
        const maxUnlockedDist = Math.min(ZR_DISTRICTS.length - 1, p.bestDistrict);
        if (campActive && maxUnlockedDist > 0) {
            const selIdx = Math.min(this._selectedDistrict, maxUnlockedDist);
            const totalW = (maxUnlockedDist + 1) * 56 - 10;
            for (let d = 0; d <= maxUnlockedDist; d++) {
                const dx = W * 0.5 - totalW * 0.5 + d * 56;
                const active = d === selIdx;
                VfxDraw.withAlpha(g, active ? 0.94 : 0.76, () => {
                    g.drawPath(
                        dx,
                        H - 182,
                        skewPlatePath(48, 26, 6),
                        { fillStyle: active ? '#0369A1' : '#0E0C22' },
                        { strokeStyle: active ? '#7DD3FC' : '#3B366B', lineWidth: active ? 1.8 : 1.1 }
                    );
                });
                VfxDraw.drawText(g, `D${d + 1}`, dx + 24, H - 176, 'bold 12px PingFang SC', active ? '#FFFFFF' : '#94A3B8', 'transparent', 0);
            }
        }

        // Bottom Floating Tactical Play Dock: 8 Chamfered Weapon Loadout Blades + Glowing ▶ DEPLOY + Octagonal Armory Pod
        for (let i = 0; i < ZR_WEAPON_ORDER.length; i++) {
            const wid = ZR_WEAPON_ORDER[i];
            const w = ZR_WEAPONS[wid];
            const unlocked = p.unlockedWeapons.includes(wid);
            const equipped = p.equippedWeapon === wid;
            const canUnlock = !unlocked && p.soulCredits >= w.cost;
            const rawBr = p.weaponBranches?.[wid];
            const brSlot: ZrBranchSlot = rawBr === 'C' ? 'C' : rawBr === 'B' ? 'B' : 'A';
            const x = 236 + i * 62;
            const btn = UiKit.drawChamferButton(g, {
                x,
                y: H - 98,
                w: 56,
                h: 58,
                cut: 9,
                fill: equipped ? '#112949' : unlocked ? '#0D0C24' : '#090818',
                border: equipped ? w.accentColor : canUnlock ? '#FACC15' : unlocked ? '#3E3A6E' : '#252242',
                accentCol: equipped ? w.accentColor : canUnlock ? '#FACC15' : brSlot !== 'A' && unlocked ? ZR_WEAPON_BRANCHES[wid][brSlot].accentColor : undefined,
                glowCol: equipped ? w.accentColor : undefined,
                active: equipped,
                spring: this._ui.getSpring(`wep_${wid}`),
            });
            VfxDraw.withAlpha(g, unlocked ? 1 : 0.45, () => {
                this._drawWeaponSilhouette(g, btn.cx, btn.cy - (unlocked ? 1 : 8), wid, unlocked ? w.accentColor : '#94A3B8');
            });
            if (equipped) {
                g.drawPoly(x + 47, btn.cy - 20, [0, -4, 4, 0, 0, 4, -4, 0], '#4ADE80', '#052E16', 1.1);
            } else if (!unlocked) {
                UiIcons.drawCoin(g, btn.cx - 14, btn.cy + 16, 4.4, canUnlock ? '#FACC15' : '#64748B', '#090716');
                VfxDraw.drawText(g, `${w.cost}`, btn.cx + 7, btn.cy + 10, 'bold 9.5px PingFang SC', canUnlock ? '#FEF08A' : '#94A3B8', 'transparent', 0);
            }
            if (unlocked && brSlot !== 'A') {
                VfxDraw.drawText(g, brSlot, x + 10, btn.cy - 24, 'bold 9px PingFang SC', ZR_WEAPON_BRANCHES[wid][brSlot].accentColor, 'transparent', 0);
            }
        }

        // Sleek Chamfered Hover Stat Card with Slanted Segmented Rating Bars cleanly floating above hovered weapon tile
        if (!this._armoryOpen && this._ui.hoverId && this._ui.hoverId.startsWith('wep_')) {
            const hWid = this._ui.hoverId.slice(4) as ZrWeaponId;
            const hIdx = ZR_WEAPON_ORDER.indexOf(hWid);
            const hw = ZR_WEAPONS[hWid];
            if (hIdx >= 0 && hw) {
                const hcx = 236 + hIdx * 62 + 28;
                const pw = hw.specialTag ? 204 : 158;
                const px = Math.max(20, Math.min(W - pw - 20, hcx - pw * 0.5));
                const py = !this._selectedEndless && !this._selectedBossRush && maxUnlockedDist > 0 ? H - 218 : H - 182;
                UiKit.drawChamferPlate(g, px, py, pw, 28, {
                    cutTL: 8,
                    cutTR: 0,
                    cutBR: 8,
                    cutBL: 0,
                    fill: '#0A091B',
                    fillAlpha: 0.92,
                    border: hw.accentColor,
                    borderW: 1.3,
                    accentCol: hw.accentColor,
                    accentEdge: 'left',
                });
                UiIcons.drawTarget(g, px + 18, py + 14, 6.2, hw.accentColor);
                UiKit.drawSegmentedBar(g, px + 29, py + 10.5, 42, 7, hw.dmgRating / 5, hw.dmgRating / 5, 5, 2.5, hw.accentColor, '#FFFFFF', '#1E1B3A');
                UiIcons.drawBolt(g, px + 84, py + 14, 6.2, '#FDE047');
                UiKit.drawSegmentedBar(g, px + 95, py + 10.5, 42, 7, hw.spdRating / 5, hw.spdRating / 5, 5, 2.5, '#FDE047', '#FFFFFF', '#1E1B3A');
                if (hw.specialTag) {
                    VfxDraw.drawText(g, hw.specialTag, px + pw - 26, py + 7, 'bold 11px PingFang SC', hw.accentColor, 'transparent', 0);
                }
            }
        }

        // Hero Glowing Chamfered DEPLOY Button (Pure iconic ▶ Play button at exact 750, H-100, 154×62!)
        const playBtn = UiKit.drawChamferButton(g, {
            x: 750,
            y: H - 100,
            w: 154,
            h: 62,
            cut: 14,
            fill: '#0284C7',
            border: '#BAE6FD',
            accentCol: '#38BDF8',
            glowCol: '#38BDF8',
            active: true,
            spring: this._ui.getSpring('start_btn'),
        });
        UiIcons.drawPlay(g, playBtn.cx + 4, playBtn.cy, 17 * playBtn.scale, '#FFFFFF', '#082F49');

        // Octagonal Safe House Upgrades Pod (exact center 956, H - 69 preserved!)
        const canAfford = this._canAffordAnyUpgrade();
        const armSp = this._ui.getSpring('armory_btn');
        const armScale = 1 + armSp.hoverT * 0.06 - armSp.pressT * 0.06 + Math.sin(armSp.popT * Math.PI) * 0.08;
        const acx = 956;
        const acy = H - 69 - armSp.hoverT * 2 + armSp.pressT * 2;
        if (canAfford && !this._armoryOpen) {
            const pGlow = 0.5 + 0.5 * Math.sin(this._time * 4.5);
            VfxDraw.withAlpha(g, 0.14 + pGlow * 0.16, () => {
                g.drawPoly(0, 0, octaPoly(acx, acy, (35 + pGlow * 3) * armScale), '#FACC15');
            });
        }
        VfxDraw.withAlpha(g, 0.9, () => {
            g.drawPoly(
                0,
                0,
                octaPoly(acx, acy, 31 * armScale),
                this._armoryOpen ? '#173459' : '#0E0C24',
                canAfford ? '#FACC15' : '#433E7A',
                canAfford ? 2.2 : 1.6
            );
        });
        if (this._armoryOpen || canAfford || armSp.hoverT > 0.2) {
            UiKit.drawCornerBrackets(g, acx - 34, acy - 34, 68, 68, 9, canAfford ? '#FACC15' : '#38BDF8', 1.4);
        }
        UiIcons.drawWrench(g, acx, acy, 14 * armScale, canAfford ? '#FDE047' : '#CBD5E1');
        if (canAfford && !this._armoryOpen) {
            g.drawPoly(acx + 22, acy - 22, [0, -6.5, 6.5, 0, 0, 6.5, -6.5, 0], '#FACC15', '#090B12', 1.8);
        }

        if (this._armoryOpen) {
            this._drawArmoryDrawer(g);
        }
    }

    private _drawArmoryDrawer(g: Laya.Graphics): void {
        const p = this._profile;
        const s = easeOutBack(this._armoryAnim);
        VfxDraw.withAlpha(g, 0.62 * Math.min(1, this._armoryAnim * 2), () => g.drawRect(0, 0, W, H, '#05040E'));
        g.save();
        g.translate(W * 0.5 * (1 - s), H * 0.5 * (1 - s));
        g.scale(s, s);
        UiKit.drawChamferPlate(g, 250, 184, 780, 332, {
            cutTL: 20,
            cutTR: 0,
            cutBR: 20,
            cutBL: 0,
            fill: '#0B0A1E',
            fillAlpha: 0.95,
            border: '#67E8F9',
            borderW: 1.8,
            accentCol: '#22D3EE',
            accentEdge: 'top',
            brackets: true,
            bracketColor: '#38BDF8',
        });

        const loc = this._commercialPrefs.locale;
        UiIcons.drawWrench(g, 276, 216, 11.5, '#FACC15');
        VfxDraw.drawText(g, tLoc(loc, '安全屋', 'BASE'), 322, 207, 'bold 17px PingFang SC', '#FFFFFF', '#070614', 2.5);

        const earnedAch = Array.isArray(p.achievements) ? p.achievements : [];
        const tabDefs: Array<{ id: 'upgrades' | 'operators' | 'relics' | 'branches' | 'pass' | 'codex' | 'custom' | 'skins' | 'ranks' | 'settings'; label: string; col: string }> = [
            { id: 'upgrades', label: tLoc(loc, '强化', 'UPG'), col: '#22D3EE' },
            { id: 'operators', label: tLoc(loc, '干员', 'OPS'), col: '#F97316' },
            { id: 'relics', label: tLoc(loc, '遗物', 'RLC'), col: '#67E8F9' },
            { id: 'branches', label: tLoc(loc, '分支', 'MOD'), col: '#E879F9' },
            { id: 'pass', label: tLoc(loc, '战令', 'S1'), col: '#FACC15' },
            { id: 'codex', label: tLoc(loc, '图鉴', 'DEX'), col: '#F43F5E' },
            { id: 'custom', label: tLoc(loc, '沙盒', 'LAB'), col: '#FACC15' },
            { id: 'skins', label: tLoc(loc, '涂装', 'SKN'), col: '#C084FC' },
            { id: 'ranks', label: tLoc(loc, '榜单', 'RNK'), col: '#38BDF8' },
            { id: 'settings', label: tLoc(loc, '设置', 'SET'), col: '#4ADE80' },
        ];
        const unclaimedPassZr = getUnclaimedSeasonCount('zr', this._getSeasonState());
        for (let ti = 0; ti < tabDefs.length; ti++) {
            const tb = tabDefs[ti];
            const tx = 354 + ti * 51;
            const active = this._armoryTab === tb.id;
            UiKit.drawChamferPlate(g, tx, 202, 48, 28, {
                cutTL: 6,
                cutTR: 0,
                cutBR: 6,
                cutBL: 0,
                fill: active ? '#1D1844' : '#0E0C24',
                border: active ? tb.col : '#33305C',
                borderW: active ? 1.6 : 1.0,
                accentCol: active ? tb.col : undefined,
                accentEdge: 'bottom',
            });
            VfxDraw.drawText(g, tb.label, tx + 24, 209, 'bold 10.5px PingFang SC', active ? '#FFFFFF' : '#94A3B8', 'transparent', 0);
            if (tb.id === 'pass' && unclaimedPassZr > 0 && !active) {
                g.drawCircle(tx + 43, 206, 3.6, '#FACC15');
            }
        }

        UiKit.drawChamferPlate(g, 876, 201, 96, 32, {
            cutTL: 8,
            cutTR: 0,
            cutBR: 8,
            cutBL: 0,
            fill: '#14122E',
            fillAlpha: 0.9,
            border: '#FACC15',
            borderW: 1.3,
            accentCol: '#FACC15',
            accentEdge: 'left',
        });
        UiIcons.drawCoin(g, 895, 217, 7.5);
        VfxDraw.drawText(g, `${p.soulCredits}`, 936, 209, 'bold 14.5px PingFang SC', '#FEF08A', 'transparent', 0);

        const closeSp = this._ui.getSpring('armory_close');
        const closeScale = 1 + closeSp.hoverT * 0.08 - closeSp.pressT * 0.08;
        g.drawPoly(0, 0, octaPoly(1002, 216, 18 * closeScale), '#1A1838', closeSp.hoverT > 0.1 ? '#F87171' : '#64748B', 1.6);
        UiIcons.drawClose(g, 1002, 216, 8 * closeScale, '#E2E8F0');

        if (this._armoryTab === 'pass') {
            this._drawSeasonPassTab(g);
        } else if (this._armoryTab === 'upgrades') {
            for (let i = 0; i < ZR_UPGRADES.length; i++) {
                const u = ZR_UPGRADES[i];
                const lvl = p.upgrades[u.id];
                const cost = getZrUpgradeCost(u.id, lvl);
                const canBuy = cost !== null && p.soulCredits >= cost;
                const x = 279 + i * 186;
                const btn = UiKit.drawChamferButton(g, {
                    x,
                    y: 266,
                    w: 164,
                    h: 214,
                    cut: 14,
                    fill: canBuy ? '#141236' : '#0E0C24',
                    border: canBuy ? u.color : '#33305C',
                    accentCol: canBuy ? u.color : undefined,
                    glowCol: canBuy ? u.color : undefined,
                    active: this._ui.hoverId === `upg_${u.id}`,
                    spring: this._ui.getSpring(`upg_${u.id}`),
                });
                g.drawPoly(0, 0, hexPoly(btn.cx, 318, 29), '#090818', u.color, 2.0);
                this._drawZrUpgradeIcon(g, btn.cx, 318, u.id, u.color, 14.5);
                VfxDraw.drawText(g, u.shortStat, btn.cx, 362, 'bold 18px PingFang SC', '#FFFFFF', '#070614', 2.5);
                UiKit.drawSegmentedBar(g, btn.cx - 56, 397, 112, 8, lvl / u.maxLevel, lvl / u.maxLevel, u.maxLevel, 3.5, u.color, '#FFFFFF', '#1D1A3B');
                UiKit.drawChamferPlate(g, btn.cx - 52, 424, 104, 32, {
                    cutTL: 7,
                    cutTR: 0,
                    cutBR: 7,
                    cutBL: 0,
                    fill: '#080716',
                    fillAlpha: 0.9,
                    border: cost === null ? '#4ADE80' : canBuy ? '#FACC15' : '#33305C',
                    borderW: 1.3,
                });
                if (cost === null) {
                    VfxDraw.drawText(g, 'MAX', btn.cx, 432, 'bold 14px PingFang SC', '#4ADE80', 'transparent', 0);
                } else {
                    UiIcons.drawCoin(g, btn.cx - 24, 440, 7.5, canBuy ? '#FACC15' : '#64748B', '#0F172A');
                    VfxDraw.drawText(g, `${cost}`, btn.cx + 10, 432, 'bold 15px PingFang SC', canBuy ? '#FEF08A' : '#94A3B8', 'transparent', 0);
                }
            }
        } else if (this._armoryTab === 'operators') {
            // 5 Playable Midnight Tactical Agents (Warden / Reaper / Medic / Engineer / Zero-K)!
            const ownedOps = Array.isArray(p.unlockedOperators) ? p.unlockedOperators : ['warden'];
            const eqOp = p.equippedOperator ?? 'warden';
            for (let i = 0; i < ZR_OPERATORS.length; i++) {
                const op = ZR_OPERATORS[i];
                const owned = ownedOps.includes(op.id);
                const equipped = eqOp === op.id;
                const canBuy = !owned && p.soulCredits >= op.cost;
                const x = 272 + i * 148;
                const btn = UiKit.drawChamferButton(g, {
                    x,
                    y: 266,
                    w: 142,
                    h: 214,
                    cut: 11,
                    fill: equipped ? '#1D1546' : '#0E0C24',
                    border: equipped ? op.color : canBuy ? '#FACC15' : '#33305C',
                    accentCol: op.color,
                    glowCol: equipped ? op.color : undefined,
                    active: equipped || this._ui.hoverId === `op_${op.id}`,
                    spring: this._ui.getSpring(`op_${op.id}`),
                });
                g.drawPoly(0, 0, hexPoly(btn.cx, 310, 24), '#090818', op.color, 2.0);
                if (op.id === 'warden') UiIcons.drawShield(g, btn.cx, 310, 12, op.color, '#050712');
                else if (op.id === 'reaper') UiIcons.drawCrosshair(g, btn.cx, 310, 12, op.color);
                else if (op.id === 'medic') UiIcons.drawDrop(g, btn.cx, 310, 12, op.color, '#052E16');
                else if (op.id === 'zero_k') UiIcons.drawTarget(g, btn.cx, 310, 12, op.color);
                else UiIcons.drawBolt(g, btn.cx, 310, 12, op.color);
                VfxDraw.drawText(g, loc === 'en' ? op.nameEn : op.name.split(' · ')[0], btn.cx, 342, 'bold 13px PingFang SC', '#FFFFFF', '#070614', 2);
                VfxDraw.drawText(g, op.roleTag, btn.cx, 362, 'bold 9.5px PingFang SC', op.color, 'transparent', 0);
                const rawDesc = loc === 'en' ? op.passiveDescEn : op.passiveDesc;
                const parts = rawDesc.split(/[，,]\s*/);
                const line1 = parts.slice(0, Math.ceil(parts.length / 2)).join(' · ');
                const line2 = parts.slice(Math.ceil(parts.length / 2)).join(' · ');
                VfxDraw.drawText(g, line1, btn.cx, 382, '9px PingFang SC', '#CBD5E1', 'transparent', 0);
                if (line2) {
                    VfxDraw.drawText(g, line2, btn.cx, 398, '9px PingFang SC', '#94A3B8', 'transparent', 0);
                }
                UiKit.drawChamferPlate(g, btn.cx - 48, 428, 96, 30, {
                    cutTL: 6,
                    cutTR: 0,
                    cutBR: 6,
                    cutBL: 0,
                    fill: '#080716',
                    border: equipped ? '#4ADE80' : owned ? '#38BDF8' : canBuy ? '#FACC15' : '#33305C',
                });
                if (equipped) {
                    VfxDraw.drawText(g, tLoc(loc, '已出战', 'ACTIVE'), btn.cx, 435, 'bold 12px PingFang SC', '#4ADE80', 'transparent', 0);
                } else if (owned) {
                    VfxDraw.drawText(g, tLoc(loc, '切换出战', 'DEPLOY'), btn.cx, 435, 'bold 12px PingFang SC', '#7DD3FC', 'transparent', 0);
                } else {
                    UiIcons.drawCoin(g, btn.cx - 20, 443, 6.2, canBuy ? '#FACC15' : '#64748B', '#0F172A');
                    VfxDraw.drawText(g, `${op.cost}`, btn.cx + 10, 435, 'bold 12.5px PingFang SC', canBuy ? '#FEF08A' : '#94A3B8', 'transparent', 0);
                }
            }
        } else if (this._armoryTab === 'relics') {
            // Stage 10: 8 Equippable Midnight Relics (2 Active Pre-Run Loadout Slots!)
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
                UiKit.drawChamferButton(g, {
                    x,
                    y,
                    w: 178,
                    h: 86,
                    cut: 10,
                    fill: isEq ? '#1D1844' : '#0E0C24',
                    border: isEq ? r.color : owned ? '#3E3A6E' : canBuy ? '#FACC15' : '#262344',
                    accentCol: isEq ? r.color : undefined,
                    active: isEq,
                    spring: this._ui.getSpring(`relic_${r.id}`),
                });
                VfxDraw.drawText(g, tLoc(loc, r.nameZh, r.nameEn), x + 78, y + 10, 'bold 12px PingFang SC', isEq ? '#FFFFFF' : r.color, 'transparent', 0);
                if (isEq) {
                    g.drawRect(x + 128, y + 8, 42, 16, r.color);
                    VfxDraw.drawText(g, `S${slotIdx + 1}`, x + 149, y + 10, 'bold 10px PingFang SC', '#070614', 'transparent', 0);
                } else if (!owned) {
                    VfxDraw.drawText(g, `${r.cost}c`, x + 150, y + 10, 'bold 10.5px PingFang SC', canBuy ? '#FACC15' : '#64748B', 'transparent', 0);
                }
                VfxDraw.drawText(g, tLoc(loc, r.shortTagZh, r.shortTagEn), x + 89, y + 34, 'bold 10.5px PingFang SC', r.color, 'transparent', 0);
                VfxDraw.drawText(g, tLoc(loc, r.descZh, r.descEn).slice(0, 18), x + 89, y + 58, '9.5px PingFang SC', '#CBD5E1', 'transparent', 0);
            }
            UiKit.drawChamferPlate(g, 272, 460, 736, 36, { cutTL: 7, cutTR: 0, cutBR: 7, cutBL: 0, fill: '#131030', border: '#67E8F9', accentCol: '#67E8F9', accentEdge: 'left' });
            VfxDraw.drawText(
                g,
                tLoc(loc, `⚙ 已装配遗物槽位 (${equipped.length}/2)：点击任意已解锁遗物可自由切换双槽协同出战`, `⚙ EQUIPPED RELICS (${equipped.length}/2): CLICK ANY UNLOCKED RELIC TO ASSIGN ACTIVE SLOTS`),
                640,
                472,
                'bold 11.5px PingFang SC',
                '#E0F2FE',
                'transparent',
                0
            );
        } else if (this._armoryTab === 'codex') {
            // Stage 10 + 13: Dual-View Codex (Bestiary <-> 6 Hidden Midnight Intel Logs + True Ending ZERO REACTOR!)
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
                    UiKit.drawChamferPlate(g, x, y, 178, 86, {
                        cutTL: 9,
                        cutTR: 0,
                        cutBR: 9,
                        cutBL: 0,
                        fill: c.isBoss ? '#1C1133' : '#0E0C24',
                        border: known ? c.color : '#33305C',
                        borderW: known ? 1.4 : 1.0,
                        accentCol: c.color,
                        accentEdge: 'top',
                    });
                    VfxDraw.drawText(g, tLoc(loc, c.nameZh, c.nameEn), x + 89, y + 10, 'bold 11.5px PingFang SC', known ? '#FFFFFF' : '#94A3B8', 'transparent', 0);
                    VfxDraw.drawText(g, `${tLoc(loc, c.roleZh, c.roleEn)}  ·  ${kills} K.O.`, x + 89, y + 32, 'bold 10px PingFang SC', c.color, 'transparent', 0);
                    VfxDraw.drawText(
                        g,
                        known ? tLoc(loc, c.weaknessZh, c.weaknessEn).slice(0, 17) : tLoc(loc, '首次击破解锁弱点档案', 'DEFEAT TO UNLOCK INTEL'),
                        x + 89,
                        y + 56,
                        '9.5px PingFang SC',
                        known ? '#E2E8F0' : '#64748B',
                        'transparent',
                        0
                    );
                }
            } else {
                for (let i = 0; i < ZR_INTEL_TAPES.length; i++) {
                    const tSpec = ZR_INTEL_TAPES[i];
                    const col = i % 3;
                    const row = Math.floor(i / 3);
                    const x = 272 + col * 248;
                    const y = 262 + row * 96;
                    const has = collected.includes(tSpec.id);
                    UiKit.drawChamferPlate(g, x, y, 240, 86, {
                        cutTL: 9,
                        cutTR: 0,
                        cutBR: 9,
                        cutBL: 0,
                        fill: has ? '#171336' : '#0D0B22',
                        border: has ? tSpec.color : '#33305C',
                        borderW: has ? 1.4 : 1.0,
                        accentCol: has ? tSpec.color : '#334155',
                        accentEdge: 'left',
                    });
                    VfxDraw.drawText(
                        g,
                        `${tSpec.code} · ${has ? tLoc(loc, tSpec.titleZh, tSpec.titleEn) : tLoc(loc, '未解密档案', 'ENCRYPTED')}`,
                        x + 122,
                        y + 10,
                        'bold 11px PingFang SC',
                        has ? tSpec.color : '#64748B',
                        'transparent',
                        0
                    );
                    const sumRaw = has
                        ? tLoc(loc, tSpec.summaryZh, tSpec.summaryEn)
                        : tLoc(loc, `于 D${tSpec.stageIdx + 1} 街区收集金色磁带`, `FIND GOLDEN TAPE IN D${tSpec.stageIdx + 1}`);
                    const splitAt = loc === 'en' ? 30 : 15;
                    const sLine1 = sumRaw.slice(0, splitAt);
                    const sLine2 = sumRaw.slice(splitAt, splitAt * 2);
                    VfxDraw.drawText(g, sLine1, x + 122, y + 31, '9.5px PingFang SC', has ? '#E2E8F0' : '#475569', 'transparent', 0);
                    if (sLine2) {
                        VfxDraw.drawText(g, sLine2, x + 122, y + 46, '9.5px PingFang SC', has ? '#CBD5E1' : '#475569', 'transparent', 0);
                    }
                    if (has) {
                        VfxDraw.drawText(g, tLoc(loc, '✓ 已归档解密', '✓ DECRYPTED'), x + 122, y + 65, 'bold 9.5px PingFang SC', '#4ADE80', 'transparent', 0);
                    }
                }
            }
            UiKit.drawChamferButton(g, {
                x: 272,
                y: 460,
                w: 224,
                h: 36,
                cut: 7,
                fill: '#17143A',
                border: '#22D3EE',
                accentCol: '#22D3EE',
                spring: this._ui.getSpring('codex_toggle'),
            });
            VfxDraw.drawText(
                g,
                this._codexSubMode === 'bestiary'
                    ? tLoc(loc, `📼 机密磁带 (${collected.length}/6) ▶`, `📼 INTEL LOGS (${collected.length}/6) ▶`)
                    : tLoc(loc, `📖 返回首领图鉴 (${mast.pct}%)`, `📖 BESTIARY (${mast.pct}%)`),
                384,
                471,
                'bold 11px PingFang SC',
                '#67E8F9',
                'transparent',
                0
            );
            VfxDraw.drawText(
                g,
                p.trueEndingCleared
                    ? tLoc(loc, '★ 真结局已净化', '★ TRUE END PURGED')
                    : tLoc(loc, `磁带 ${collected.length}/6 · 图鉴 ${mast.pct}%`, `INTEL ${collected.length}/6 · CODEX ${mast.pct}%`),
                622,
                471,
                'bold 11px PingFang SC',
                p.trueEndingCleared ? '#FACC15' : '#CBD5E1',
                'transparent',
                0
            );
            UiKit.drawChamferButton(g, {
                x: 748,
                y: 460,
                w: 260,
                h: 36,
                cut: 7,
                fill: trueUnlocked ? '#083344' : '#0E0C24',
                border: trueUnlocked ? '#22D3EE' : '#33305C',
                accentCol: trueUnlocked ? '#22D3EE' : undefined,
                glowCol: trueUnlocked ? '#22D3EE' : undefined,
                active: trueUnlocked,
                spring: this._ui.getSpring('codex_true_end'),
            });
            VfxDraw.drawText(
                g,
                trueUnlocked
                    ? tLoc(loc, '✦ 启动真结局 · 零点反应堆 D6', '✦ LAUNCH ZERO REACTOR D6')
                    : tLoc(loc, '🔒 需 3 磁带或通关 D5 解锁', '🔒 NEED 3 INTEL OR CLEAR D5'),
                878,
                471,
                'bold 11px PingFang SC',
                trueUnlocked ? '#A5F3FC' : '#64748B',
                'transparent',
                0
            );
        } else if (this._armoryTab === 'custom') {
            // Stage 10: Custom Run Mutator Sandbox + Deterministic Friend Share-Code Generator!
            const c = this._customCfg;
            const code = encodeCustomCode(c);
            const specLabels = [tLoc(loc, '标准街区', 'STANDARD'), tLoc(loc, '1.6× 尸潮狂涌', '1.6× SWARM'), tLoc(loc, '25% 严苛红线', '25% COLL CAP')];
            const tiles = [
                { key: 'hp', title: tLoc(loc, '尸潮血量倍率', 'HORDE HP'), val: `${Math.round(CUSTOM_HP_MULTS[c.enemyHpTier] * 100)}%`, col: '#F87171' },
                { key: 'dmg', title: tLoc(loc, '双枪伤害倍率', 'PLAYER DMG'), val: `${Math.round(CUSTOM_DMG_MULTS[c.playerDmgTier] * 100)}%`, col: '#FACC15' },
                { key: 'spd', title: tLoc(loc, '全局移速倍率', 'MOVE SPEED'), val: `${Math.round(CUSTOM_SPD_MULTS[c.speedTier] * 100)}%`, col: '#38BDF8' },
                { key: 'spec', title: tLoc(loc, '街区特殊协议', 'STREET RULE'), val: specLabels[c.specialMode], col: '#C084FC' },
                { key: 'boss', title: tLoc(loc, '每区必出首领', 'ALL-BOSS RUN'), val: c.bossEveryStage ? 'ON · 4 BOSS' : 'OFF', col: '#F97316' },
                { key: 'branchc', title: tLoc(loc, '全武器锁定C支', 'LOCK BRANCH C'), val: c.lockBranchC ? 'ON · BRANCH C' : 'OFF', col: '#22D3EE' },
            ];
            for (let i = 0; i < tiles.length; i++) {
                const tl = tiles[i];
                const col = i % 3;
                const row = Math.floor(i / 3);
                const x = 274 + col * 246;
                const y = 262 + row * 80;
                UiKit.drawChamferButton(g, {
                    x,
                    y,
                    w: 236,
                    h: 70,
                    cut: 10,
                    fill: '#0E0C24',
                    border: tl.col,
                    accentCol: tl.col,
                    active: true,
                    spring: this._ui.getSpring(`cust_${tl.key}`),
                });
                VfxDraw.drawText(g, tl.title, x + 118, y + 12, 'bold 11.5px PingFang SC', '#94A3B8', 'transparent', 0);
                VfxDraw.drawText(g, tl.val, x + 118, y + 36, 'bold 16px PingFang SC', tl.col, 'transparent', 0);
            }
            UiKit.drawChamferButton(g, { x: 274, y: 434, w: 126, h: 48, cut: 9, fill: '#151232', border: '#64748B', spring: this._ui.getSpring('cust_rand') });
            VfxDraw.drawText(g, tLoc(loc, '🎲 随机种子', '🎲 RAND SEED'), 337, 451, 'bold 12px PingFang SC', '#E2E8F0', 'transparent', 0);

            UiKit.drawChamferButton(g, { x: 410, y: 434, w: 150, h: 48, cut: 9, fill: '#12264A', border: '#38BDF8', spring: this._ui.getSpring('cust_copy') });
            VfxDraw.drawText(g, this._customToast || code, 485, 444, 'bold 10.5px PingFang SC', '#67E8F9', 'transparent', 0);
            VfxDraw.drawText(g, tLoc(loc, '📋 点击复制分享码', '📋 COPY SHARE CODE'), 485, 463, '9.5px PingFang SC', '#CBD5E1', 'transparent', 0);

            UiKit.drawChamferButton(g, { x: 570, y: 434, w: 150, h: 48, cut: 9, fill: '#221340', border: '#C084FC', spring: this._ui.getSpring('cust_import') });
            VfxDraw.drawText(g, tLoc(loc, '📥 导入好友挑战码', '📥 IMPORT FRIEND CODE'), 645, 451, 'bold 11.5px PingFang SC', '#E9D5FF', 'transparent', 0);

            UiKit.drawChamferButton(g, { x: 732, y: 434, w: 274, h: 48, cut: 11, fill: '#92400E', border: '#FACC15', accentCol: '#FACC15', active: true, spring: this._ui.getSpring('cust_launch') });
            VfxDraw.drawText(g, tLoc(loc, '▶ 启动自定义挑战（含 DRILL-REAPER）', '▶ LAUNCH CUSTOM RUN (DRILL-REAPER)'), 869, 450, 'bold 12.5px PingFang SC', '#FFFFFF', '#070614', 2);
        } else if (this._armoryTab === 'branches') {
            // 8 Weapons x 3 Tactical Branches (24 Dual-Gun Builds! A -> B -> C Ultimate Toggle)
            for (let i = 0; i < ZR_WEAPON_ORDER.length; i++) {
                const wid = ZR_WEAPON_ORDER[i];
                const w = ZR_WEAPONS[wid];
                const rawBr = p.weaponBranches?.[wid];
                const slot: ZrBranchSlot = rawBr === 'C' ? 'C' : rawBr === 'B' ? 'B' : 'A';
                const bSpec = ZR_WEAPON_BRANCHES[wid][slot];
                const col = i % 4;
                const row = Math.floor(i / 4);
                const x = 272 + col * 186;
                const y = 266 + row * 112;
                const btn = UiKit.drawChamferButton(g, {
                    x,
                    y,
                    w: 176,
                    h: 98,
                    cut: 10,
                    fill: slot === 'C' ? '#360B1E' : slot === 'B' ? '#20103C' : '#0E0C24',
                    border: bSpec.accentColor,
                    accentCol: bSpec.accentColor,
                    glowCol: slot !== 'A' ? bSpec.accentColor : undefined,
                    active: slot !== 'A' || this._ui.hoverId === `br_${wid}`,
                    spring: this._ui.getSpring(`br_${wid}`),
                });
                VfxDraw.drawText(g, locName(loc, ZR_EN_MAP, wid, w.name), x + 52, y + 11, 'bold 10px PingFang SC', '#94A3B8', 'transparent', 0);
                UiKit.drawChamferPlate(g, x + 112, y + 8, 56, 18, {
                    cutTL: 4,
                    cutTR: 0,
                    cutBR: 4,
                    cutBL: 0,
                    fill: slot === 'C' ? '#4C0519' : slot === 'B' ? '#3B0764' : '#0B1020',
                    border: bSpec.accentColor,
                    borderW: 1.1,
                });
                VfxDraw.drawText(g, slot === 'C' ? 'C ★' : slot === 'B' ? 'B ✦' : 'A', x + 140, y + 11, 'bold 9.5px PingFang SC', bSpec.accentColor, 'transparent', 0);
                VfxDraw.drawText(g, locName(loc, ZR_EN_MAP, bSpec.id, bSpec.name), btn.cx, y + 36, 'bold 13.5px PingFang SC', '#FFFFFF', '#070614', 2);
                VfxDraw.drawText(g, locShort(loc, ZR_EN_MAP, bSpec.id, bSpec.shortTag), btn.cx, y + 66, 'bold 10.5px PingFang SC', bSpec.accentColor, 'transparent', 0);
            }
        } else if (this._armoryTab === 'skins') {
            const ownedList = Array.isArray(p.unlockedSkins) ? p.unlockedSkins : ['cobalt_ops'];
            for (let i = 0; i < ZR_SKINS.length; i++) {
                const sk = ZR_SKINS[i];
                const owned = ownedList.includes(sk.id);
                const equipped = (p.equippedSkin ?? 'cobalt_ops') === sk.id;
                const canBuy = !owned && p.soulCredits >= sk.cost;
                const x = 276 + i * 148;
                const btn = UiKit.drawChamferButton(g, {
                    x,
                    y: 266,
                    w: 138,
                    h: 214,
                    cut: 12,
                    fill: equipped ? '#1D1746' : '#0E0C24',
                    border: equipped ? sk.laserHex : canBuy ? '#FACC15' : '#33305C',
                    accentCol: sk.laserHex,
                    glowCol: equipped ? sk.laserHex : undefined,
                    active: equipped || this._ui.hoverId === `skin_${sk.id}`,
                    spring: this._ui.getSpring(`skin_${sk.id}`),
                });
                g.drawPath(btn.cx - 46, 294, chamferPath(92, 54, 8, 0, 8, 0), { fillStyle: sk.coatHex }, { strokeStyle: sk.laserHex, lineWidth: 1.8 });
                g.drawCircle(btn.cx, 321, 16, undefined, sk.haloHex, 2.4);
                g.drawLine(btn.cx - 24, 321, btn.cx + 24, 321, sk.laserHex, 2.6);
                VfxDraw.drawText(g, locName(loc, ZR_EN_MAP, sk.id, sk.name), btn.cx, 362, 'bold 13.5px PingFang SC', '#FFFFFF', '#070614', 2);
                VfxDraw.drawText(g, locShort(loc, ZR_EN_MAP, sk.id, sk.shortTag), btn.cx, 386, 'bold 10px PingFang SC', sk.laserHex, 'transparent', 0);
                UiKit.drawChamferPlate(g, btn.cx - 48, 424, 96, 30, {
                    cutTL: 6,
                    cutTR: 0,
                    cutBR: 6,
                    cutBL: 0,
                    fill: '#080716',
                    border: equipped ? '#4ADE80' : owned ? '#38BDF8' : canBuy ? '#FACC15' : '#33305C',
                });
                if (equipped) {
                    VfxDraw.drawText(g, tLoc(loc, '已装备', 'EQUIPPED'), btn.cx, 431, 'bold 12px PingFang SC', '#4ADE80', 'transparent', 0);
                } else if (owned) {
                    VfxDraw.drawText(g, tLoc(loc, '装备', 'EQUIP'), btn.cx, 431, 'bold 12px PingFang SC', '#7DD3FC', 'transparent', 0);
                } else {
                    UiIcons.drawCoin(g, btn.cx - 22, 439, 6.5, canBuy ? '#FACC15' : '#64748B', '#0F172A');
                    VfxDraw.drawText(g, `${sk.cost}`, btn.cx + 10, 431, 'bold 13px PingFang SC', canBuy ? '#FEF08A' : '#94A3B8', 'transparent', 0);
                }
            }
        } else if (this._armoryTab === 'ranks') {
            // Dual Steam/TapTap Ranked Leaderboards (Endless District + Click-Switchable Weekly Cup / Boss Rush!)
            const endRows = LeaderboardStore.getBoard(this.platform, 'zr_endless');
            const rightIsWeekly = this._rankRightBoard === 'weekly';
            const rightId: 'zr_weekly' | 'zr_boss_rush' = rightIsWeekly ? 'zr_weekly' : 'zr_boss_rush';
            const rightRows = LeaderboardStore.getBoard(this.platform, rightId);
            const boards: Array<{ title: string; boardId: 'zr_endless' | 'zr_boss_rush' | 'zr_weekly'; x: number; col: string; rows: typeof endRows }> = [
                { title: tLoc(loc, '∞ 无尽街区撤离榜', '∞ ENDLESS DISTRICT TOP 5'), boardId: 'zr_endless', x: 274, col: '#C084FC', rows: endRows },
                {
                    title: rightIsWeekly
                        ? tLoc(loc, '🏆 每周词缀杯排行 [点击切BOSS]', '🏆 WEEKLY CUP TOP 5 [CLICK: BOSS]')
                        : tLoc(loc, '☠ BOSS连战速通榜 [点击切周赛]', '☠ BOSS RUSH SPEEDRUN [CLICK: WEEKLY]'),
                    boardId: rightId,
                    x: 646,
                    col: rightIsWeekly ? '#22D3EE' : '#F43F5E',
                    rows: rightRows,
                },
            ];
            for (const bd of boards) {
                UiKit.drawChamferPlate(g, bd.x, 260, 360, 186, {
                    cutTL: 10,
                    cutTR: 0,
                    cutBR: 10,
                    cutBL: 0,
                    fill: '#0E0C24',
                    border: bd.col,
                    borderW: 1.4,
                    accentCol: bd.col,
                    accentEdge: 'top',
                });
                VfxDraw.drawText(g, bd.title, bd.x + 180, 270, 'bold 13px PingFang SC', bd.col, 'transparent', 0);
                for (let ri = 0; ri < bd.rows.length; ri++) {
                    const row = bd.rows[ri];
                    const ry = 296 + ri * 28;
                    if (row.isPlayer) {
                        g.drawRect(bd.x + 10, ry - 2, 340, 23, '#251748');
                    }
                    VfxDraw.drawText(g, `#${ri + 1}`, bd.x + 28, ry + 2, 'bold 11.5px PingFang SC', ri === 0 ? '#FACC15' : '#94A3B8', 'transparent', 0);
                    VfxDraw.drawText(g, row.name, bd.x + 112, ry + 2, 'bold 11.5px PingFang SC', row.isPlayer ? '#4ADE80' : '#E2E8F0', 'transparent', 0);
                    VfxDraw.drawText(g, row.meta, bd.x + 228, ry + 3, '10px PingFang SC', '#94A3B8', 'transparent', 0);
                    VfxDraw.drawText(
                        g,
                        LeaderboardStore.formatScore(bd.boardId, row.score, loc),
                        bd.x + 318,
                        ry + 2,
                        'bold 12px PingFang SC',
                        bd.col,
                        'transparent',
                        0
                    );
                }
            }
            UiKit.drawChamferPlate(g, 274, 458, 732, 38, {
                cutTL: 8,
                cutTR: 0,
                cutBR: 8,
                cutBL: 0,
                fill: '#131030',
                border: '#67E8F9',
                borderW: 1.3,
                accentCol: '#4ADE80',
                accentEdge: 'left',
            });
            VfxDraw.drawText(
                g,
                tLoc(
                    loc,
                    `🏆 生涯成就 ${earnedAch.length}/${ZR_ACHIEVEMENTS.length}   ·   ☁ 云端同步: ${this._commercialPrefs.lastCloudSyncIso}   ·   累计救援: ${p.totalSoulsSaved}`,
                    `🏆 ACHIEVEMENTS ${earnedAch.length}/${ZR_ACHIEVEMENTS.length}   ·   ☁ CLOUD: ${this._commercialPrefs.lastCloudSyncIso}   ·   RESCUED: ${p.totalSoulsSaved}`
                ),
                640,
                470,
                'bold 12px PingFang SC',
                '#E0F2FE',
                'transparent',
                0
            );
        } else {
            // 6 Steam / TapTap Interactive Bilingual Settings Cards (Language, Keybinds, Shake, FOV, FPS, Audio!)
            const st = this._settings;
            const kb = KEYBIND_PRESETS[this._commercialPrefs.keybindPreset] ?? KEYBIND_PRESETS.standard;
            const cards: Array<{ key: string; title: string; value: string; sub: string; col: string }> = [
                {
                    key: 'lang',
                    title: tLoc(loc, '界面语言 / LANG', 'LANGUAGE'),
                    value: loc === 'en' ? 'English' : '简体中文',
                    sub: tLoc(loc, 'Steam / TapTap 双语切换', 'Instant ZH / EN Switch'),
                    col: '#22D3EE',
                },
                {
                    key: 'keybind',
                    title: tLoc(loc, '键位预设', 'KEYBIND PRESET'),
                    value: loc === 'en' ? kb.labelEn : kb.labelZh,
                    sub: loc === 'en' ? kb.descEn : kb.descZh,
                    col: '#FACC15',
                },
                {
                    key: 'shake',
                    title: tLoc(loc, '镜头震动', 'CAMERA SHAKE'),
                    value: st.shakeScale >= 0.9 ? '100%' : st.shakeScale >= 0.4 ? '50%' : 'OFF',
                    sub: tLoc(loc, '爆炸与暴击震感强度', 'Impact & Blast Recoil'),
                    col: '#F59E0B',
                },
                {
                    key: 'fov',
                    title: tLoc(loc, '俯视角视野', 'CAMERA FOV'),
                    value: `${Math.round(BASE_FOV + st.fovOffset * 0.5)}°`,
                    sub: `FOV ${st.fovOffset >= 0 ? '+' : ''}${Math.round(st.fovOffset * 0.5)}°`,
                    col: '#A855F7',
                },
                {
                    key: 'fps',
                    title: tLoc(loc, 'FPS 实时监控', 'FPS MONITOR'),
                    value: st.showFps ? tLoc(loc, '显示', 'ON') : tLoc(loc, '隐藏', 'OFF'),
                    sub: tLoc(loc, '左上角帧率遥测浮标', 'Top-Left Live Telemetry'),
                    col: '#4ADE80',
                },
                {
                    key: 'audio',
                    title: tLoc(loc, '音频总开关', 'MASTER AUDIO'),
                    value: this._sfx.muted ? tLoc(loc, '已静音', 'MUTED') : tLoc(loc, '开启', 'ON'),
                    sub: tLoc(loc, '双枪音效 & 电子配乐', 'Gunfire & Synth OST'),
                    col: '#F472B6',
                },
            ];
            for (let i = 0; i < cards.length; i++) {
                const c = cards[i];
                const col = i % 3;
                const row = Math.floor(i / 3);
                const x = 276 + col * 246;
                const y = 266 + row * 112;
                const btn = UiKit.drawChamferButton(g, {
                    x,
                    y,
                    w: 234,
                    h: 98,
                    cut: 11,
                    fill: '#13102D',
                    border: c.col,
                    accentCol: c.col,
                    active: this._ui.hoverId === `set_${c.key}`,
                    spring: this._ui.getSpring(`set_${c.key}`),
                });
                VfxDraw.drawText(g, c.title, btn.cx, y + 14, 'bold 13px PingFang SC', '#CBD5E1', 'transparent', 0);
                VfxDraw.drawText(g, c.value, btn.cx, y + 40, 'bold 18px PingFang SC', c.col, '#070614', 2);
                VfxDraw.drawText(g, c.sub, btn.cx, y + 72, '10.5px PingFang SC', '#64748B', 'transparent', 0);
            }
        }
        g.restore();
    }

    private _drawBoonDraftModal(g: Laya.Graphics): void {
        const draft = this._model.pendingDraft;
        if (!draft) return;
        const s = easeOutBack(this._modalAnim);
        VfxDraw.withAlpha(g, 0.72 * Math.min(1, this._modalAnim * 2), () => g.drawRect(0, 0, W, H, '#060512'));
        g.save();
        g.translate(W * 0.5 * (1 - s), H * 0.5 * (1 - s));
        g.scale(s, s);

        const locB = this._commercialPrefs.locale;
        UiKit.drawChamferPlate(g, W * 0.5 - 168, 106, 336, 46, {
            cutTL: 12,
            cutTR: 12,
            cutBR: 12,
            cutBL: 12,
            fill: '#0A091B',
            fillAlpha: 0.9,
            border: '#38BDF8',
            borderW: 1.4,
            accentCol: '#22D3EE',
            accentEdge: 'bottom',
        });
        UiIcons.drawDrop(g, W * 0.5 - 122, 129, 13, '#67E8F9', '#082F49');
        VfxDraw.drawText(
            g,
            tLoc(locB, '灵魂共鸣', 'SOUL RESONANCE'),
            W * 0.5 + 14,
            115,
            locB === 'en' ? 'bold 23px PingFang SC' : 'bold 28px PingFang SC',
            '#FFFFFF',
            '#082F49',
            4
        );

        for (let i = 0; i < draft.length; i++) {
            const b = draft[i];
            const cur = this._model.getBoonStacks(b.id);
            const x = W * 0.5 - 390 + i * 272;
            const btn = UiKit.drawChamferButton(g, {
                x,
                y: 194,
                w: 236,
                h: 296,
                cut: 16,
                fill: '#100E28',
                border: b.color,
                accentCol: b.color,
                glowCol: b.color,
                active: this._ui.hoverId === `boon_${i}`,
                spring: this._ui.getSpring(`boon_${i}`),
            });
            // Top tactical rarity bar
            g.drawRect(x + 18, 196, 200, 3.2, b.color);

            VfxDraw.withAlpha(g, 0.2, () => g.drawPoly(0, 0, hexPoly(btn.cx, 260, 44), b.color));
            g.drawPoly(0, 0, hexPoly(btn.cx, 260, 36), '#090818', b.color, 2.2);
            this._drawArchetypeIcon(g, b.archetype, btn.cx, 260, 17, b.color);

            VfxDraw.drawText(g, locName(locB, ZR_EN_MAP, b.id, b.name), btn.cx, 314, 'bold 20px PingFang SC', '#FFFFFF', '#070614', 3);

            UiKit.drawSegmentedBar(g, btn.cx - 48, 350, 96, 7.5, cur / b.maxStacks, cur / b.maxStacks, b.maxStacks, 3, '#FDE047', '#FFFFFF', '#1F1B40');

            // Bold single-line shortStat chamfered telemetry plate
            UiKit.drawChamferPlate(g, btn.cx - 96, 378, 192, 38, {
                cutTL: 9,
                cutTR: 0,
                cutBR: 9,
                cutBL: 0,
                fill: '#080716',
                fillAlpha: 0.92,
                border: b.color,
                borderW: 1.5,
                accentCol: b.color,
                accentEdge: 'left',
            });
            VfxDraw.drawText(g, locShort(locB, ZR_EN_MAP, b.id, b.shortStat), btn.cx, 388, 'bold 14.5px PingFang SC', b.color, 'transparent', 0);

            UiKit.drawTacticalKeycap(g, btn.cx, 452, `${i + 1}`, b.color);
        }
        g.restore();
    }

    private _drawDistrictClearModal(g: Laya.Graphics): void {
        const m = this._model;
        const pay = m.lastPayout ?? m.computeInsurancePayout(true);
        const isEndlessNext = m.endlessMode || m.districtIndex + 1 >= ZR_DISTRICTS.length;
        const nextEndlessNum = m.endlessMode ? m.endlessDistrict + 1 : 6;
        const s = easeOutBack(this._modalAnim);
        const rank = pay.vipSaved && m.collateralPercent < 15 ? 'S+' : m.collateralPercent < 12 ? 'S' : m.collateralPercent < 30 ? 'A' : 'B';
        const rankCol = rank.startsWith('S') ? '#FACC15' : rank === 'A' ? '#4ADE80' : '#38BDF8';

        VfxDraw.withAlpha(g, 0.68, () => g.drawRect(0, 0, W, H, '#060512'));
        g.save();
        g.translate(W * 0.5 * (1 - s), H * 0.5 * (1 - s));
        g.scale(s, s);
        UiKit.drawChamferPlate(g, W * 0.5 - 264, 150, 528, 406, {
            cutTL: 22,
            cutTR: 0,
            cutBR: 22,
            cutBL: 0,
            fill: '#0C0B20',
            fillAlpha: 0.95,
            border: m.endlessMode ? '#C084FC' : '#4ADE80',
            borderW: 2.0,
            accentCol: m.endlessMode ? '#C084FC' : '#4ADE80',
            accentEdge: 'top',
            brackets: true,
            bracketColor: m.endlessMode ? '#C084FC' : '#4ADE80',
        });

        const locDc = this._commercialPrefs.locale;
        VfxDraw.drawText(
            g,
            m.endlessMode
                ? tLoc(locDc, `∞D${m.endlessDistrict} 撤离成功`, `∞D${m.endlessDistrict} EXTRACTED`)
                : m.districtIndex + 1 < ZR_DISTRICTS.length
                  ? tLoc(locDc, `D${m.districtIndex + 1} 撤离成功`, `D${m.districtIndex + 1} EXTRACTED`)
                  : tLoc(locDc, '战役全区制霸', 'CITY CLEARED'),
            W * 0.5 - 52,
            188,
            'bold 30px PingFang SC',
            m.endlessMode ? '#E9D5FF' : '#4ADE80',
            '#052E16',
            4
        );
        if (pay.vipSaved) {
            UiKit.drawChamferPlate(g, W * 0.5 - 104, 236, 102, 26, {
                cutTL: 7,
                cutTR: 0,
                cutBR: 7,
                cutBL: 0,
                fill: '#381B05',
                fillAlpha: 0.92,
                border: '#FACC15',
                borderW: 1.4,
                accentCol: '#FACC15',
                accentEdge: 'left',
            });
            UiIcons.drawCrown(g, W * 0.5 - 76, 249, 8.2, '#FACC15', '#422006');
            VfxDraw.drawText(g, '×1.8', W * 0.5 - 36, 242, 'bold 13px PingFang SC', '#FEF08A', 'transparent', 0);
        }

        // Hexagonal AAA Tactical Rank Crest
        g.save();
        g.translate(W * 0.5 + 168, 224);
        VfxDraw.withAlpha(g, 0.18, () => g.drawPoly(0, 0, hexPoly(0, 0, 48), rankCol));
        g.drawPoly(0, 0, hexPoly(0, 0, 43), '#090818', rankCol, 3.0);
        g.drawPoly(0, 0, hexPoly(0, 0, 35), undefined, rankCol, 1.1);
        VfxDraw.drawText(g, rank, 0, -17, 'bold 30px PingFang SC', rankCol, '#090716', 3);
        g.restore();

        // 3 Chamfered Telemetry Stat Tiles
        const tileW = 142;
        const tileGap = 18;
        const tileX0 = W * 0.5 - (tileW * 3 + tileGap * 2) * 0.5;
        const collPct = Math.round(m.collateralPercent);
        const collCol = collPct >= 30 ? '#F87171' : '#4ADE80';
        const tiles: Array<{ val: string; col: string; kind: 'coin' | 'bolt' | 'warn' }> = [
            { val: `+${pay.totalCredits}`, col: '#FDE047', kind: 'coin' },
            { val: `${m.maxCombo}×`, col: '#C084FC', kind: 'bolt' },
            { val: `${collPct}%`, col: collCol, kind: 'warn' },
        ];
        for (let i = 0; i < tiles.length; i++) {
            const t = tiles[i];
            const tx = tileX0 + i * (tileW + tileGap);
            const tcx = tx + tileW * 0.5;
            UiKit.drawChamferPlate(g, tx, 294, tileW, 114, {
                cutTL: 10,
                cutTR: 0,
                cutBR: 10,
                cutBL: 0,
                fill: '#100E28',
                fillAlpha: 0.9,
                border: '#2F2C58',
                borderW: 1.3,
                accentCol: t.col,
                accentEdge: 'top',
            });
            if (t.kind === 'coin') UiIcons.drawCoin(g, tcx, 332, 14);
            else if (t.kind === 'bolt') UiIcons.drawBolt(g, tcx, 332, 14, t.col);
            else UiIcons.drawWarningTri(g, tcx, 332, 14, t.col);
            VfxDraw.drawText(g, t.val, tcx, 366, 'bold 24px PingFang SC', t.col, '#070614', 2.5);
        }

        const nextBtn = UiKit.drawChamferButton(g, {
            x: W * 0.5 - 202,
            y: 466,
            w: 188,
            h: 58,
            cut: 12,
            fill: isEndlessNext ? '#6D28D9' : '#059669',
            border: isEndlessNext ? '#E9D5FF' : '#A7F3D0',
            accentCol: isEndlessNext ? '#C084FC' : '#4ADE80',
            glowCol: isEndlessNext ? '#A855F7' : '#4ADE80',
            active: true,
            spring: this._ui.getSpring('dc_next'),
        });
        UiIcons.drawPlay(g, nextBtn.cx - 52, nextBtn.cy, 11, '#FFFFFF', '#052E16');
        VfxDraw.drawText(
            g,
            isEndlessNext
                ? tLoc(locDc, `深入 ∞D${nextEndlessNum}`, `PUSH ∞D${nextEndlessNum}`)
                : tLoc(locDc, `深入 D${m.districtIndex + 2}`, `NEXT D${m.districtIndex + 2}`),
            nextBtn.cx + 14,
            nextBtn.cy - 10,
            'bold 17px PingFang SC',
            '#FFFFFF',
            '#052E16',
            2.5
        );

        const homeBtn = UiKit.drawChamferButton(g, {
            x: W * 0.5 + 14,
            y: 466,
            w: 188,
            h: 58,
            cut: 12,
            fill: '#161C30',
            border: '#FDE047',
            accentCol: '#FACC15',
            spring: this._ui.getSpring('dc_home'),
        });
        UiIcons.drawHome(g, homeBtn.cx - 46, homeBtn.cy, 11, '#FEF08A');
        VfxDraw.drawText(
            g,
            isEndlessNext ? tLoc(locDc, '携款撤离', 'CASH OUT') : tLoc(locDc, '安全屋', 'BASE'),
            homeBtn.cx + 16,
            homeBtn.cy - 10,
            'bold 17px PingFang SC',
            '#FEF08A',
            '#0F172A',
            2.5
        );
        g.restore();
    }

    private _drawPauseModal(g: Laya.Graphics): void {
        const s = easeOutBack(this._modalAnim);
        VfxDraw.withAlpha(g, 0.62, () => g.drawRect(0, 0, W, H, '#060512'));
        g.save();
        g.translate(W * 0.5 * (1 - s), H * 0.5 * (1 - s));
        g.scale(s, s);
        UiKit.drawChamferPlate(g, W * 0.5 - 170, H * 0.5 - 88, 340, 176, {
            cutTL: 18,
            cutTR: 0,
            cutBR: 18,
            cutBL: 0,
            fill: '#0C0B20',
            fillAlpha: 0.95,
            border: '#FACC15',
            borderW: 2.0,
            accentCol: '#FACC15',
            accentEdge: 'top',
            brackets: true,
            bracketColor: '#FACC15',
        });
        UiIcons.drawPause(g, W * 0.5, H * 0.5 - 52, 13, '#FEF08A');

        const drawPausePod = (id: string, cx: number, cy: number, fill: string, border: string): { cx: number; cy: number; sc: number } => {
            const sp = this._ui.getSpring(id);
            const sc = 1 + sp.hoverT * 0.08 - sp.pressT * 0.08;
            if (sp.hoverT > 0.05) {
                VfxDraw.withAlpha(g, sp.hoverT * 0.22, () => g.drawPoly(0, 0, octaPoly(cx, cy, 40 * sc), border));
            }
            g.drawPoly(0, 0, octaPoly(cx, cy, 35 * sc), fill, border, 2.2);
            return { cx, cy, sc };
        };

        const rBtn = drawPausePod('p_resume', W * 0.5 - 88, H * 0.5 + 16, '#059669', '#A7F3D0');
        UiIcons.drawPlay(g, rBtn.cx + 2, rBtn.cy, 15 * rBtn.sc, '#FFFFFF', '#064E3B');

        const reBtn = drawPausePod('p_restart', W * 0.5, H * 0.5 + 16, '#D97706', '#FEF08A');
        UiIcons.drawReset(g, reBtn.cx, reBtn.cy, 15 * reBtn.sc, '#FFFFFF');

        const homeBtn = drawPausePod('p_home', W * 0.5 + 88, H * 0.5 + 16, '#1E293B', '#94A3B8');
        UiIcons.drawHome(g, homeBtn.cx, homeBtn.cy, 15 * homeBtn.sc, '#F8FAFC');
        g.restore();
    }

    private _drawResultModal(g: Laya.Graphics): void {
        const m = this._model;
        const pay = m.lastPayout ?? m.computeInsurancePayout(false);
        const s = easeOutBack(this._modalAnim);
        VfxDraw.withAlpha(g, 0.68, () => g.drawRect(0, 0, W, H, '#060512'));
        g.save();
        g.translate(W * 0.5 * (1 - s), H * 0.5 * (1 - s));
        g.scale(s, s);
        UiKit.drawChamferPlate(g, W * 0.5 - 264, 150, 528, 406, {
            cutTL: 22,
            cutTR: 0,
            cutBR: 22,
            cutBL: 0,
            fill: '#0C0B20',
            fillAlpha: 0.95,
            border: '#EF4444',
            borderW: 2.0,
            accentCol: '#EF4444',
            accentEdge: 'top',
            brackets: true,
            bracketColor: '#EF4444',
        });
        const locFail = this._commercialPrefs.locale;
        const title = m.weeklyCupMode && m.weeklyCup
            ? `🏆 ${m.weeklyWeekKey} · ${formatWeeklyMedalLabel(m.weeklyMedal, locFail).label}`
            : m.failReason === 'collateral'
              ? tLoc(locFail, '误伤超标', 'COLLATERAL CAP')
              : m.failReason === 'time'
                ? tLoc(locFail, '营救超时', 'TIME EXPIRED')
                : tLoc(locFail, '防线失守', 'LINE BREACHED');
        VfxDraw.drawText(g, title, W * 0.5, 194, 'bold 30px PingFang SC', m.weeklyCupMode ? '#FACC15' : '#FCA5A5', '#070614', 4);

        // 3 Chamfered Telemetry Stat Tiles
        const tileW = 142;
        const tileGap = 18;
        const tileX0 = W * 0.5 - (tileW * 3 + tileGap * 2) * 0.5;
        const tiles: Array<{ val: string; col: string; kind: 'flag' | 'target' | 'coin' }> = [
            { val: m.weeklyCupMode ? `${m.weeklyScore}` : m.endlessMode ? `∞D${m.endlessDistrict}` : `D${m.districtIndex + 1}/5`, col: '#67E8F9', kind: 'flag' },
            { val: `${m.kills}`, col: '#FB923C', kind: 'target' },
            { val: `+${pay.totalCredits}`, col: '#FDE047', kind: 'coin' },
        ];
        for (let i = 0; i < tiles.length; i++) {
            const t = tiles[i];
            const tx = tileX0 + i * (tileW + tileGap);
            const tcx = tx + tileW * 0.5;
            UiKit.drawChamferPlate(g, tx, 294, tileW, 114, {
                cutTL: 10,
                cutTR: 0,
                cutBR: 10,
                cutBL: 0,
                fill: '#100E28',
                fillAlpha: 0.9,
                border: '#2F2C58',
                borderW: 1.3,
                accentCol: t.col,
                accentEdge: 'top',
            });
            if (t.kind === 'flag') UiIcons.drawFlag(g, tcx, 332, 14, t.col);
            else if (t.kind === 'target') UiIcons.drawTarget(g, tcx, 332, 14, t.col);
            else UiIcons.drawCoin(g, tcx, 332, 14);
            VfxDraw.drawText(g, t.val, tcx, 366, 'bold 24px PingFang SC', t.col, '#070614', 2.5);
        }

        // Stage 9 Build Telemetry Strip (Peak DPS · Crit% · Multi-Kill Streak · Agent)
        const snapR = m.dpsMeter.getSnapshot();
        const opR = m.getOperatorSpec();
        const locR = this._commercialPrefs.locale;
        UiKit.drawChamferPlate(g, W * 0.5 - 231, 418, 462, 34, {
            cutTL: 7,
            cutTR: 0,
            cutBR: 7,
            cutBL: 0,
            fill: '#0E0C24',
            border: '#3B366B',
            accentCol: opR.color,
            accentEdge: 'left',
        });
        VfxDraw.drawText(
            g,
            tLoc(
                locR,
                `⚡ 峰值秒伤 ${snapR.peakDps}  ·  暴击率 ${snapR.critRatePct}%  ·  最高连杀 ${this._multiKill.bestStreak}x  ·  ${opR.name}`,
                `⚡ PEAK ${snapR.peakDps} DPS · CRIT ${snapR.critRatePct}% · BEST ${this._multiKill.bestStreak}x · ${opR.nameEn}`
            ),
            W * 0.5,
            428,
            'bold 11.5px PingFang SC',
            '#E2E8F0',
            'transparent',
            0
        );

        const retryBtn = UiKit.drawChamferButton(g, {
            x: W * 0.5 - 202,
            y: 466,
            w: 188,
            h: 58,
            cut: 12,
            fill: '#0284C7',
            border: '#BAE6FD',
            accentCol: '#38BDF8',
            glowCol: '#38BDF8',
            active: true,
            spring: this._ui.getSpring('res_retry'),
        });
        UiIcons.drawReset(g, retryBtn.cx - 34, retryBtn.cy, 12, '#FFFFFF');
        VfxDraw.drawText(g, tLoc(locFail, '再战', 'RETRY'), retryBtn.cx + 16, retryBtn.cy - 11, 'bold 20px PingFang SC', '#FFFFFF', '#082F49', 2.5);

        const homeBtn = UiKit.drawChamferButton(g, {
            x: W * 0.5 + 14,
            y: 466,
            w: 188,
            h: 58,
            cut: 12,
            fill: '#161C30',
            border: '#FDE047',
            accentCol: '#FACC15',
            spring: this._ui.getSpring('res_home'),
        });
        UiIcons.drawHome(g, homeBtn.cx - 38, homeBtn.cy, 12, '#FEF08A');
        VfxDraw.drawText(g, tLoc(locFail, '安全屋', 'BASE'), homeBtn.cx + 18, homeBtn.cy - 11, 'bold 19px PingFang SC', '#FEF08A', '#0F172A', 2.5);
        g.restore();
    }

    /** Stage 12: S1 Cyber Eclipse 15-Tier Season Pass + 3 Daily Bounties + Shareable Midnight Ghost Controls */
    private _drawSeasonPassTab(g: Laya.Graphics): void {
        const sp = this._getSeasonState();
        const loc = this._commercialPrefs.locale;
        const tInfo = getSeasonTier(sp.xp);
        const titleSpec = getSeasonTitleSpec(sp.equippedTitleId);
        const titleLabel = getSeasonTitleLabel(loc, sp.equippedTitleId);

        UiKit.drawChamferPlate(g, 268, 246, 198, 36, {
            cutTL: 7,
            cutTR: 0,
            cutBR: 7,
            cutBL: 0,
            fill: '#110F2B',
            border: '#22D3EE',
            borderW: 1.2,
            accentCol: '#FACC15',
            accentEdge: 'left',
        });
        VfxDraw.drawText(g, `${tLoc(loc, SEASON_NAME_ZH, SEASON_NAME_EN)} · LV.${tInfo.tier}`, 368, 250, 'bold 10.5px PingFang SC', '#FEF08A', 'transparent', 0);
        g.drawRect(280, 268, 128, 7, '#09081A', '#33305C', 1);
        g.drawRect(281, 269, Math.round(126 * tInfo.progress01), 5, '#22D3EE');
        VfxDraw.drawText(g, `${tInfo.intoTierXp}/100`, 436, 265, 'bold 9.5px PingFang SC', '#67E8F9', 'transparent', 0);

        UiKit.drawChamferButton(g, {
            x: 472,
            y: 249,
            w: 146,
            h: 30,
            cut: 7,
            fill: '#17143A',
            border: titleSpec.color,
            accentCol: titleSpec.color,
            active: this._ui.hoverId === 'pass_title_cycle',
            spring: this._ui.getSpring('pass_title_cycle'),
        });
        VfxDraw.drawText(g, `✦ ${titleLabel}`, 545, 258, 'bold 10.5px PingFang SC', titleSpec.color, 'transparent', 0);

        const srcText = sp.ghostSource === 'friend' ? tLoc(loc, '好友幽灵', 'FRIEND') : sp.ghostSource === 'pb' ? tLoc(loc, '个人记录', 'PB RUN') : 'NIGHT SHADOW';
        UiKit.drawChamferButton(g, {
            x: 632,
            y: 249,
            w: 96,
            h: 30,
            cut: 6,
            fill: sp.ghostEnabled ? '#082F49' : '#121026',
            border: sp.ghostEnabled ? '#22D3EE' : '#475569',
            accentCol: sp.ghostEnabled ? '#22D3EE' : undefined,
            active: sp.ghostEnabled,
            spring: this._ui.getSpring('pass_ghost_toggle'),
        });
        VfxDraw.drawText(g, sp.ghostEnabled ? tLoc(loc, '◈ 幽灵:开', '◈ GHOST:ON') : tLoc(loc, '◈ 幽灵:关', '◈ GHOST:OFF'), 680, 258, 'bold 10px PingFang SC', sp.ghostEnabled ? '#A5F3FC' : '#94A3B8', 'transparent', 0);

        UiKit.drawChamferButton(g, {
            x: 734,
            y: 249,
            w: 98,
            h: 30,
            cut: 6,
            fill: '#131636',
            border: '#38BDF8',
            spring: this._ui.getSpring('pass_ghost_src'),
        });
        VfxDraw.drawText(g, srcText, 783, 258, 'bold 9.5px PingFang SC', '#7DD3FC', 'transparent', 0);

        UiKit.drawChamferButton(g, {
            x: 838,
            y: 249,
            w: 84,
            h: 30,
            cut: 6,
            fill: '#0F2922',
            border: '#4ADE80',
            spring: this._ui.getSpring('pass_ghost_copy'),
        });
        VfxDraw.drawText(g, tLoc(loc, '复制幽灵码', 'COPY CODE'), 880, 258, 'bold 9.5px PingFang SC', '#86EFAC', 'transparent', 0);

        UiKit.drawChamferButton(g, {
            x: 928,
            y: 249,
            w: 84,
            h: 30,
            cut: 6,
            fill: '#23153C',
            border: '#C084FC',
            spring: this._ui.getSpring('pass_ghost_import'),
        });
        VfxDraw.drawText(g, tLoc(loc, '导入好友码', 'IMPORT'), 970, 258, 'bold 9.5px PingFang SC', '#E9D5FF', 'transparent', 0);

        UiKit.drawChamferButton(g, {
            x: 268,
            y: 326,
            w: 28,
            h: 48,
            cut: 6,
            fill: this._seasonPassPage > 0 ? '#1A1640' : '#0E0C24',
            border: this._seasonPassPage > 0 ? '#38BDF8' : '#33305C',
            spring: this._ui.getSpring('pass_page_prev'),
        });
        VfxDraw.drawText(g, '◀', 282, 342, 'bold 13px PingFang SC', this._seasonPassPage > 0 ? '#7DD3FC' : '#475569', 'transparent', 0);

        UiKit.drawChamferButton(g, {
            x: 984,
            y: 326,
            w: 28,
            h: 48,
            cut: 6,
            fill: this._seasonPassPage < 2 ? '#1A1640' : '#0E0C24',
            border: this._seasonPassPage < 2 ? '#38BDF8' : '#33305C',
            spring: this._ui.getSpring('pass_page_next'),
        });
        VfxDraw.drawText(g, '▶', 998, 342, 'bold 13px PingFang SC', this._seasonPassPage < 2 ? '#7DD3FC' : '#475569', 'transparent', 0);

        const startIdx = this._seasonPassPage * 5;
        for (let i = 0; i < 5; i++) {
            const spec = SEASON_PASS_TIERS[startIdx + i];
            if (!spec) continue;
            const x = 304 + i * 136;
            const unlocked = sp.xp >= spec.xpRequired;
            const claimed = sp.claimedTiers.includes(spec.tier);
            const claimable = unlocked && !claimed;
            const btn = UiKit.drawChamferButton(g, {
                x,
                y: 294,
                w: 128,
                h: 108,
                cut: 9,
                fill: claimed ? '#0B241E' : claimable ? '#241B0A' : '#110F2B',
                border: claimable ? '#FACC15' : claimed ? '#4ADE80' : unlocked ? spec.color : '#33305C',
                accentCol: spec.color,
                glowCol: claimable ? '#FACC15' : undefined,
                active: claimable,
                spring: this._ui.getSpring(`pass_tier_${spec.tier}`),
            });
            VfxDraw.drawText(g, `TIER ${spec.tier}`, btn.cx, 302, 'bold 11px PingFang SC', spec.color, 'transparent', 0);
            if (spec.titleId) {
                UiIcons.drawCrown(g, btn.cx, 332, 9.5, spec.color, '#050712');
            } else {
                UiIcons.drawCoin(g, btn.cx, 332, 9.5, claimable ? '#FACC15' : spec.color, '#050712');
            }
            VfxDraw.drawText(g, tLoc(loc, spec.labelZh, spec.labelEn), btn.cx, 352, 'bold 10px PingFang SC', '#F8FAFC', 'transparent', 0);
            const stText = claimed ? tLoc(loc, '✓ 已领取', '✓ CLAIMED') : claimable ? tLoc(loc, '点击领取', 'CLAIM!') : `${spec.xpRequired} XP`;
            const stCol = claimed ? '#4ADE80' : claimable ? '#FEF08A' : '#64748B';
            UiKit.drawChamferPlate(g, x + 12, 374, 104, 21, {
                cutTL: 4,
                cutTR: 0,
                cutBR: 4,
                cutBL: 0,
                fill: claimable ? '#854D0E' : claimed ? '#064E3B' : '#0E0C24',
                border: stCol,
                borderW: 1.1,
            });
            VfxDraw.drawText(g, stText, btn.cx, 378, 'bold 10px PingFang SC', stCol, 'transparent', 0);
        }

        const bounties = getDailyBounties('zr');
        for (let i = 0; i < bounties.length; i++) {
            const b = bounties[i];
            const bx = 268 + i * 250;
            const prog = sp.bountyProgress[b.id] ?? 0;
            const done = prog >= b.target;
            const claimed = sp.claimedBounties.includes(b.id);
            const ready = done && !claimed;
            UiKit.drawChamferButton(g, {
                x: bx,
                y: 416,
                w: 242,
                h: 74,
                cut: 8,
                fill: claimed ? '#0A201A' : ready ? '#241B0A' : '#100E28',
                border: ready ? '#FACC15' : claimed ? '#4ADE80' : b.color,
                accentCol: b.color,
                glowCol: ready ? '#FACC15' : undefined,
                active: ready,
                spring: this._ui.getSpring(`pass_bounty_${b.id}`),
            });
            VfxDraw.drawText(g, tLoc(loc, b.titleZh, b.titleEn), bx + 122, 424, 'bold 10.5px PingFang SC', '#F1F5F9', 'transparent', 0);
            g.drawRect(bx + 14, 447, 134, 8, '#09081A', '#33305C', 1);
            g.drawRect(bx + 15, 448, Math.round(132 * Math.min(1, prog / b.target)), 6, done ? '#4ADE80' : b.color);
            VfxDraw.drawText(g, `${prog}/${b.target}`, bx + 81, 460, 'bold 10px PingFang SC', '#CBD5E1', 'transparent', 0);
            VfxDraw.drawText(g, `+${b.xpReward}XP · +${b.creditsReward}c`, bx + 194, 445, 'bold 9.5px PingFang SC', '#FDE047', 'transparent', 0);
            VfxDraw.drawText(
                g,
                claimed ? tLoc(loc, '✓ 完成', '✓ DONE') : ready ? tLoc(loc, '✦ 领取', '✦ CLAIM') : tLoc(loc, '进行中', 'ACTIVE'),
                bx + 194,
                462,
                'bold 10px PingFang SC',
                claimed ? '#4ADE80' : ready ? '#FEF08A' : '#94A3B8',
                'transparent',
                0
            );
        }

        if (this._passToast) {
            VfxDraw.drawText(g, this._passToast, W * 0.5, 496, 'bold 10.5px PingFang SC', '#67E8F9', 'transparent', 0);
        }
    }

    /** Stage 13: Zero-Hijack Tactical Radio Comms Story Briefing Strip! */
    private _drawRadioBriefing(g: Laya.Graphics): void {
        const b = this._activeBriefing;
        if (!b) return;
        const loc = this._commercialPrefs.locale;
        const fade = Math.min(1, this._briefingTimer * 1.4);
        const bw = 540;
        const bh = 54;
        const bx = W * 0.5 - bw * 0.5;
        const by = H - 78;
        VfxDraw.withAlpha(g, fade * 0.94, () => {
            UiKit.drawChamferPlate(g, bx, by, bw, bh, {
                cutTL: 10,
                cutTR: 0,
                cutBR: 10,
                cutBL: 0,
                fill: '#0A091B',
                fillAlpha: 0.92,
                border: b.color,
                borderW: 1.5,
                accentCol: b.color,
                accentEdge: 'left',
            });
            for (let wi = 0; wi < 5; wi++) {
                const amp = 6 + Math.abs(Math.sin(this._time * 12 + wi * 1.4)) * 18;
                g.drawRect(bx + 16 + wi * 6, by + bh * 0.5 - amp * 0.5, 3.5, amp, b.color);
            }
            VfxDraw.drawText(g, formatBriefingTitle(loc, b), bx + 166, by + 8, 'bold 11px PingFang SC', b.color, 'transparent', 0);
            VfxDraw.drawText(g, '[TAB]', bx + bw - 28, by + 9, 'bold 9.5px PingFang SC', '#64748B', 'transparent', 0);
            VfxDraw.drawText(g, tLoc(loc, b.lineZh, b.lineEn), bx + 288, by + 28, 'bold 11.5px PingFang SC', '#F1F5F9', 'transparent', 0);
        });
    }

    /** Stage 13: Mid-Run Roguelite Random Tactical Encounter Event Modal (3 Risk/Reward Choices!) */
    private _drawEncounterModal(g: Laya.Graphics): void {
        const ev = this._activeEvent;
        if (!ev) return;
        const loc = this._commercialPrefs.locale;
        VfxDraw.withAlpha(g, 0.72, () => g.drawRect(0, 0, W, H, '#050412'));
        UiKit.drawChamferPlate(g, W * 0.5 - 240, 86, 480, 74, {
            cutTL: 12,
            cutTR: 0,
            cutBR: 12,
            cutBL: 0,
            fill: '#100E28',
            fillAlpha: 0.94,
            border: ev.accentColor,
            borderW: 1.8,
            accentCol: ev.accentColor,
            accentEdge: 'left',
        });
        VfxDraw.drawText(
            g,
            `✦ ${tLoc(loc, '暗夜奇遇事件', 'MIDNIGHT ENCOUNTER')} · ${tLoc(loc, ev.titleZh, ev.titleEn)}`,
            W * 0.5,
            98,
            'bold 17px PingFang SC',
            ev.accentColor,
            '#050712',
            2.5
        );
        VfxDraw.drawText(g, tLoc(loc, ev.subtitleZh, ev.subtitleEn), W * 0.5, 130, '12px PingFang SC', '#E2E8F0', 'transparent', 0);

        for (let i = 0; i < ev.choices.length; i++) {
            const ch = ev.choices[i];
            const x = W * 0.5 - 390 + i * 272;
            const btn = UiKit.drawChamferButton(g, {
                x,
                y: 204,
                w: 236,
                h: 286,
                cut: 16,
                fill: '#100E28',
                border: ch.color,
                accentCol: ch.color,
                glowCol: this._ui.hoverId === `ev_${i}` ? ch.color : undefined,
                active: this._ui.hoverId === `ev_${i}`,
                spring: this._ui.getSpring(`ev_${i}`),
            });
            g.drawPoly(0, 0, hexPoly(btn.cx, 272, 34), '#090818', ch.color, 2.2);
            if (i === 0) UiIcons.drawBolt(g, btn.cx, 272, 16, ch.color);
            else if (i === 1) UiIcons.drawShield(g, btn.cx, 272, 16, ch.color, '#050712');
            else UiIcons.drawCrown(g, btn.cx, 272, 16, ch.color, '#050712');

            VfxDraw.drawText(g, tLoc(loc, ch.titleZh, ch.titleEn), btn.cx, 326, 'bold 17px PingFang SC', '#FFFFFF', '#050712', 2.5);
            VfxDraw.drawText(g, tLoc(loc, ch.descZh, ch.descEn), btn.cx, 362, 'bold 11.5px PingFang SC', '#CBD5E1', 'transparent', 0);
            UiKit.drawChamferPlate(g, x + 24, 398, 188, 34, {
                cutTL: 7,
                cutTR: 0,
                cutBR: 7,
                cutBL: 0,
                fill: '#080716',
                border: ch.color,
                borderW: 1.3,
            });
            VfxDraw.drawText(g, tLoc(loc, ch.tagZh, ch.tagEn), btn.cx, 408, 'bold 11.5px PingFang SC', ch.color, 'transparent', 0);
            UiKit.drawTacticalKeycap(g, btn.cx, 462, `${i + 1}`, ch.color);
        }
    }
}
