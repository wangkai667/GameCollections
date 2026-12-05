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
    getAfpsWeeklyCup,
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
    formatBriefingTitle,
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
    AFPS_ACHIEVEMENTS,
    AFPS_GAUNTLET_FINISH_Z,
    AFPS_MODS,
    AFPS_MUTATORS,
    AFPS_OPERATORS,
    AFPS_PROFILE_KEY,
    AFPS_PROFILE_VERSION,
    AFPS_ROGUELITE_STAGES,
    AFPS_SKINS,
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
const MAX_SPARK_3D = 44;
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
    fallbackMat: Laya.BlinnPhongMaterial;
    baseHex: string;
    team: 'blue' | 'red';
    role: ArenaBot['role'];
    legL: Laya.Sprite3D;
    legR: Laya.Sprite3D;
    glb: GlbInstance | null;
    shieldNode: Laya.Sprite3D | null;
    haloNode: Laya.Sprite3D | null;
    flashState: 0 | 1 | 2; // 0=team, 1=white, 2=gold
    hitSquash: number;
    dyingTimer: number;
    dyingMax: number;
    dyingDirX: number;
    dyingDirZ: number;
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
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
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

const SOUND_CX = W - 86;
const SOUND_CY = 34;
const PAUSE_CX = W - 36;
const PAUSE_CY = 34;
const WEP_SLOT_W = 44;
const WEP_SLOT_H = 48;
const WEP_SLOT_GAP = 8;
const WEP_SLOT_X0 = W - 332;
const WEP_SLOT_Y = H - 66;
const TAC_Q_CX = WEP_SLOT_X0 + 3 * (WEP_SLOT_W + WEP_SLOT_GAP) + WEP_SLOT_W * 0.5;
const TAC_G_CX = WEP_SLOT_X0 + 4 * (WEP_SLOT_W + WEP_SLOT_GAP) + WEP_SLOT_W * 0.5;
const TAC_V_CX = WEP_SLOT_X0 + 5 * (WEP_SLOT_W + WEP_SLOT_GAP) + WEP_SLOT_W * 0.5;
const TAC_CY = H - 104;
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
    private readonly _bossPrefabs: Partial<Record<AfpsBossVariant, Laya.Prefab>> = {};
    private _matTeamBlue!: Laya.BlinnPhongMaterial;
    private _matTeamRed!: Laya.BlinnPhongMaterial;
    private _matFlashWhite!: Laya.UnlitMaterial;
    private _matFlashGold!: Laya.UnlitMaterial;
    private _matWall!: Laya.BlinnPhongMaterial;
    private _matPlat!: Laya.BlinnPhongMaterial;
    private _matRamp!: Laya.BlinnPhongMaterial;
    private _matYellowPipe!: Laya.BlinnPhongMaterial;
    private _matYellowCollar!: Laya.BlinnPhongMaterial;
    private _matEnergyShield!: Laya.UnlitMaterial;
    private _matTargetHalo!: Laya.UnlitMaterial;
    private _matShadow!: Laya.UnlitMaterial;
    private _matPipeRing!: Laya.UnlitMaterial;
    private _matStarFlash!: Laya.UnlitMaterial;
    private _matShellBrass!: Laya.BlinnPhongMaterial;
    private _texHollowRing: Laya.Texture2D | null = null;

    // First-Person Viewmodel (5 bespoke sculpted Blender 4.2 weapon GLBs!)
    private _gunRoot!: Laya.Sprite3D;
    private _gunFallback!: Laya.Sprite3D;
    private readonly _gunModels: Partial<Record<FpsWeaponId, GlbInstance>> = {};
    private _gunAccentMat!: Laya.UnlitMaterial;
    private _gunFlashRoot!: Laya.Sprite3D;
    private _gunFlashMat!: Laya.UnlitMaterial;
    private _gunLight!: Laya.PointLightCom;
    private _blueHandRoot!: Laya.Sprite3D;
    private _lastWeaponVisual: FpsWeaponId = 'rifle';
    private _lastBranchVisual: FpsBranchSlot = 'A';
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
    private readonly _orbNodes: Array<{ root: Laya.Sprite3D; outerMr: Laya.MeshRenderer }> = [];
    private _matOrbEnemy!: Laya.UnlitMaterial;
    private _matOrbParry!: Laya.UnlitMaterial;
    private _droneNode!: Laya.Sprite3D;
    private _droneFieldRing!: Laya.Sprite3D;
    private readonly _barrelNodes = new Map<string, Laya.Sprite3D>();
    private readonly _ringNodes = new Map<string, Laya.Sprite3D>();
    private readonly _gateVis = new Map<string, { switchNode: Laya.Sprite3D; barrierNode: Laya.Sprite3D; rewardNode: Laya.Sprite3D }>();
    private readonly _coreNodes = new Map<string, { root: Laya.Sprite3D; spinner: Laya.Sprite3D }>();
    private _hackZoneNode: { root: Laya.Sprite3D; ringMat: Laya.UnlitMaterial; beam: Laya.Sprite3D } | null = null;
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
    private _fovPunch = 0;
    private _muzzleTimer = 0;
    private _hitMarker = 0;
    private _hitMarkerType: 'hit' | 'kill' | 'block' = 'hit';
    private _dmgArcTimer = 0;
    private _dmgArcAngle = 0;
    private readonly _dmgArcs = new DamageArcTracker();
    private readonly _multiKill = new MultiKillTracker();
    private _showDpsHud = false;
    private _rankRightBoard: 'gauntlet' | 'weekly' = 'weekly';
    private _hurtVignette = 0;
    private _siphonFlash = 0;
    private _stylePop = 0;
    private _hpTrail = 1;
    private _strafeRoll = 0;
    private _wallRunRoll = 0;
    private _slideEyeDip = 0;
    private _airLagY = 0;
    private _firstHintTimer = 3.2;
    private _bannerText = '';
    private _bannerColor = '#38BDF8';
    private _bannerTimer = 0;
    private readonly _feedItems: Array<{ text: string; color: string; life: number }> = [];

    // Live Grapple Anchor Lock Preview
    private _grapplePreview: { x: number; y: number; z: number; dist: number; isYellow: boolean; yankBot?: ArenaBot } | null = null;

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
    private _touchFireHeld = false;

    private _onKeyDown!: (e: KeyboardEvent) => void;
    private _onKeyUp!: (e: KeyboardEvent) => void;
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
                this._spawnShockRing(targetRed.x, targetRed.y + 0.06, targetRed.z, 0.5, 3.6, '#FACC15', 0.55);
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
            this._wallRunRoll = 11.5;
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
            const kb = KEYBIND_PRESETS[this._commercialPrefs.keybindPreset] ?? KEYBIND_PRESETS.standard;
            if (e.code === kb.up || e.code === 'KeyW') this._keys.w = true;
            if (e.code === kb.down || e.code === 'KeyS') this._keys.s = true;
            if (e.code === kb.left || e.code === 'KeyA') this._keys.a = true;
            if (e.code === kb.right || e.code === 'KeyD') this._keys.d = true;
            if (e.code === 'ArrowLeft') this._keys.left = true;
            if (e.code === 'ArrowRight') this._keys.right = true;
            if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this._adsHeld = true;
            if (this._phase === 'mod_draft' && this._model.pendingModDraft) {
                if (e.code === 'Digit1') this._pickModIndex(0);
                if (e.code === 'Digit2') this._pickModIndex(1);
                if (e.code === 'Digit3') this._pickModIndex(2);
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
            if (e.code === 'Space') {
                e.preventDefault();
                if (this._phase === 'title' || this._phase === 'result') {
                    this._armoryOpen = false;
                    this._startSelectedMode();
                    return;
                }
                if (!this._jumpHeld) this._jumpQueued = true;
                this._jumpHeld = true;
            }
            if (e.code === 'KeyT' && kb.branch !== 'KeyT' && this._phase === 'play' && (this._model.mode === 'gauntlet' || this._model.mode === 'daily_gauntlet')) {
                this._startSelectedMode();
                return;
            }
            if (e.code === kb.grapple || (kb.id === 'standard' && e.code === 'KeyE')) {
                if (!this._grappleHeld) this._grappleQueued = true;
                this._grappleHeld = true;
            }
            if (e.code === 'KeyQ' && kb.grapple !== 'KeyQ') this._droneQueued = true;
            if (e.code === 'KeyR' && kb.grapple !== 'KeyR') this._reloadQueued = true;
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
                else if (this._phase === 'play' && !this._pointerLocked) this._setPhase('pause');
                else if (this._phase === 'pause') this._setPhase('play');
            }
        };
        this._onKeyUp = (e: KeyboardEvent) => {
            const kb = KEYBIND_PRESETS[this._commercialPrefs.keybindPreset] ?? KEYBIND_PRESETS.standard;
            if (e.code === kb.up || e.code === 'KeyW') this._keys.w = false;
            if (e.code === kb.down || e.code === 'KeyS') this._keys.s = false;
            if (e.code === kb.left || e.code === 'KeyA') this._keys.a = false;
            if (e.code === kb.right || e.code === 'KeyD') this._keys.d = false;
            if (e.code === 'ArrowLeft') this._keys.left = false;
            if (e.code === 'ArrowRight') this._keys.right = false;
            if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this._adsHeld = false;
            if (e.code === 'Space') this._jumpHeld = false;
            if (e.code === kb.grapple || (kb.id === 'standard' && e.code === 'KeyE')) this._grappleHeld = false;
            if (e.code === kb.slide || e.code === 'KeyC' || e.code === 'ControlLeft') this._slideHeld = false;
        };
        this._onWinMouseMove = (e: MouseEvent) => {
            if (this._phase !== 'play' || !this._pointerLocked) return;
            const sens = this._settings.mouseSens;
            this._aimYaw -= e.movementX * 0.0025 * sens;
            this._aimPitch = Math.max(-1.05, Math.min(1.05, this._aimPitch - e.movementY * 0.0023 * sens));
        };
        this._onWinMouseDown = (e: MouseEvent) => {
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
            this._pointerLocked = typeof document !== 'undefined' && Boolean(document.pointerLockElement);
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
            this._joyActive = false;
            this._joyTouchId = -1;
            this._lookTouchId = -1;
            this._joyMoveX = 0;
            this._joyMoveY = 0;
            this._touchFireHeld = false;
        };
        this._onTouchStart = (e: TouchEvent) => {
            this._touchMode = true;
            if (this._phase !== 'play') return;
            for (let i = 0; i < e.changedTouches.length; i++) {
                const t = e.changedTouches[i];
                const pt = this._vp.stageToVirtual(t.clientX * Laya.stage.clientScaleX, t.clientY * Laya.stage.clientScaleY);
                if (Math.hypot(pt.x - (W - 92), pt.y - (H - 188)) <= 42) {
                    this._touchFireHeld = true;
                    continue;
                }
                if (Math.hypot(pt.x - (W - 180), pt.y - (H - 150)) <= 34) {
                    this._grappleQueued = true;
                    this._grappleHeld = true;
                    continue;
                }
                if (Math.hypot(pt.x - (W - 180), pt.y - (H - 228)) <= 32) {
                    this._jumpQueued = true;
                    this._jumpHeld = true;
                    continue;
                }
                if (this._hitTestUi(pt.x, pt.y)) continue;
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
                const pt = this._vp.stageToVirtual(t.clientX * Laya.stage.clientScaleX, t.clientY * Laya.stage.clientScaleY);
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
                    this._aimPitch = Math.max(-1.05, Math.min(1.05, this._aimPitch - dy * 0.0055));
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
            }
            if (e.touches.length === 0) {
                this._touchFireHeld = false;
                this._grappleHeld = false;
                this._jumpHeld = false;
            }
        };

        if (typeof window !== 'undefined') {
            window.addEventListener('keydown', this._onKeyDown);
            window.addEventListener('keyup', this._onKeyUp);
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
        this._renderHud();
    }

    protected override onDispose(): void {
        Laya.stage.off(Laya.Event.MOUSE_MOVE, this, this._onStageMove);
        Laya.stage.off(Laya.Event.MOUSE_DOWN, this, this._onStageDown);
        Laya.stage.off(Laya.Event.MOUSE_UP, this, this._onStageUp);
        if (typeof window !== 'undefined') {
            window.removeEventListener('keydown', this._onKeyDown);
            window.removeEventListener('keyup', this._onKeyUp);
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
        this._scene?.destroy(true);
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

    private static _isBossArmorNode(name: string): boolean {
        return name.includes('BossArmor');
    }

    private _loadTripoModelsAsync(): void {
        Scene3DHelper.loadGlbPrefab('assets/models/fighter.glb').then((prefab) => {
            if (!prefab || !this._scene || this._scene.destroyed) return;
            this._fighterPrefab = prefab;
            for (const rig of this._botVis.values()) {
                this._attachFighterGlb(rig);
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
        if (!this._fighterPrefab || rig.glb || rig.role === 'drone') return;
        const inst = Scene3DHelper.instantiateGlb(this._fighterPrefab, rig.animRoot, 2.05, -90, 0);
        const startClip = rig.role === 'target' ? 'idle' : 'run';
        Scene3DHelper.playGlbAnim(inst, startClip, rig.role === 'target' ? 0.9 : 1.25, true);
        // Selective tint: keep dark tactical rifle & glowing helmet visor crisp!
        Scene3DHelper.setGlbFilteredMat(
            inst,
            rig.team === 'blue' ? this._matTeamBlue : this._matTeamRed,
            ArenaFpsGameEntry._isArmorNode
        );
        rig.glb = inst;
        rig.fallbackRoot.active = false;
    }

    private _applyWeaponVisualTint(weapon: FpsWeaponId, force = false): void {
        const curSlot = this._model.weaponBranches[weapon] ?? 'A';
        const changed = this._lastWeaponVisual !== weapon || this._lastBranchVisual !== curSlot;
        if (!force && !changed) return;
        if (this._lastWeaponVisual !== weapon) this._equipAnim = 1.0;
        this._lastWeaponVisual = weapon;
        this._lastBranchVisual = curSlot;
        const wSpec = FPS_WEAPONS[weapon];
        const branchSpec = FPS_WEAPON_BRANCHES[weapon][curSlot];
        const skin = AFPS_SKINS.find((s) => s.id === this._profile.equippedSkin) ?? AFPS_SKINS[0];
        const accentHex = curSlot !== 'A' ? branchSpec.accentColor : skin.id === 'standard' ? wSpec.accentColor : skin.accentHex;
        const flashHex =
            curSlot !== 'A'
                ? branchSpec.accentColor
                : skin.id !== 'standard'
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
                    Scene3DHelper.setGlbFilteredMat(inst, this._gunAccentMat, ArenaFpsGameEntry._isAccentRailNode);
                }
            }
        }
    }

    // ==================== Bright Greybox Arena + Procedural Decals + Per-Room Lighting ====================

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

        // Shared team & flash materials
        this._matTeamBlue = Scene3DHelper.makeLitMat('#2563EB', null, 1, 1, 0.45, 0.6);
        this._matTeamRed = Scene3DHelper.makeLitMat('#DC2626', null, 1, 1, 0.45, 0.6);
        this._matFlashWhite = Scene3DHelper.makeUnlitMat('#FFFFFF');
        this._matFlashGold = Scene3DHelper.makeUnlitMat('#FDE047');
        this._matEnergyShield = Scene3DHelper.makeUnlitMat('#38BDF8');
        this._matShellBrass = Scene3DHelper.makeLitMat('#F59E0B', null, 1, 1, 0.72, 0.85);

        // Procedural zero-KB CanvasTextures for soft contact shadows, hollow neon rings & 3D impact starbursts!
        const texShadow = Scene3DHelper.createCanvasTexture(128, (ctx, s) => {
            const g = ctx.createRadialGradient(s * 0.5, s * 0.5, s * 0.06, s * 0.5, s * 0.5, s * 0.48);
            g.addColorStop(0, 'rgba(10,16,28,0.52)');
            g.addColorStop(0.62, 'rgba(10,16,28,0.22)');
            g.addColorStop(1, 'rgba(10,16,28,0)');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, s, s);
        });
        this._matShadow = Scene3DHelper.makeDecalMat(texShadow, '#FFFFFF', 0.92, false);

        this._texHollowRing = Scene3DHelper.createCanvasTexture(128, (ctx, s) => {
            const c = s * 0.5;
            const g = ctx.createRadialGradient(c, c, s * 0.28, c, c, s * 0.49);
            g.addColorStop(0.0, 'rgba(255,255,255,0)');
            g.addColorStop(0.32, 'rgba(255,255,255,0.06)');
            g.addColorStop(0.56, 'rgba(255,255,255,0.98)');
            g.addColorStop(0.76, 'rgba(255,255,255,0.72)');
            g.addColorStop(1.0, 'rgba(255,255,255,0)');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, s, s);
        });
        this._matTargetHalo = Scene3DHelper.makeDecalMat(this._texHollowRing, '#FACC15', 0.92, true);
        this._matPipeRing = Scene3DHelper.makeDecalMat(this._texHollowRing, '#38BDF8', 0.65, true);

        const texStar = Scene3DHelper.createCanvasTexture(128, (ctx, s) => {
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
        });
        this._matStarFlash = Scene3DHelper.makeDecalMat(texStar, '#FFFBEB', 0.96, true);
        this._gunFlashMat = Scene3DHelper.makeDecalMat(texStar, '#FEF08A', 0.96, true);

        const skyTex = Scene3DHelper.createCanvasTexture(512, (ctx, s) => {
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
        });
        Scene3DHelper.addSphere(this._scene, 200, Scene3DHelper.makeSkyDomeMat(skyTex), 0, 10, 0);

        const matPlanetDark = Scene3DHelper.makeUnlitMat('#202B3A');
        const matPlanetRim = Scene3DHelper.makeUnlitMat('#5E90BD');
        Scene3DHelper.addSphere(this._scene, 37.5, matPlanetRim, -2.5, 25.5, -75.5);
        Scene3DHelper.addSphere(this._scene, 36.8, matPlanetDark, -1.6, 24.4, -74.0);

        // First-Person Viewmodel Root + Sculpted Tactical Blue Hand & Layered Starburst Muzzle Flash
        this._gunRoot = new Laya.Sprite3D();
        this._gunRoot.transform.localPosition = new Laya.Vector3(0.27, -0.24, -0.50);

        this._gunFallback = new Laya.Sprite3D();
        const matGunBody = Scene3DHelper.makeLitMat('#272D38', null, 1, 1, 0.38, 0.45);
        const matGunOrange = Scene3DHelper.makeLitMat('#C27832', null, 1, 1, 0.3, 0.35);
        this._gunAccentMat = Scene3DHelper.makeUnlitMat('#FACC15');
        Scene3DHelper.addBox(this._gunFallback, 0.10, 0.14, 0.52, matGunBody, 0, 0, 0);
        Scene3DHelper.addBox(this._gunFallback, 0.08, 0.10, 0.30, matGunOrange, 0, 0.01, -0.32);
        Scene3DHelper.addBox(this._gunFallback, 0.04, 0.04, 0.24, matGunBody, 0, 0.03, -0.52);
        Scene3DHelper.addBox(this._gunFallback, 0.11, 0.02, 0.32, this._gunAccentMat, 0, 0.075, -0.06);
        this._gunRoot.addChild(this._gunFallback);

        // Dedicated Sculpted 3D First-Person Viewmodel for Weapon #6: ARC RAILGUN!
        this._railgunView = new Laya.Sprite3D();
        const matRailChassis = Scene3DHelper.makeLitMat('#0F172A', null, 1, 1, 0.55, 0.7);
        const matRailTrim = Scene3DHelper.makeLitMat('#334155', null, 1, 1, 0.45, 0.6);
        const matRailCyan = Scene3DHelper.makeUnlitMat('#22D3EE');
        const matRailCore = Scene3DHelper.makeUnlitMat('#A855F7');
        Scene3DHelper.addBox(this._railgunView, 0.12, 0.14, 0.44, matRailChassis, 0, -0.01, 0.04);
        // Twin parallel electromagnetic accelerator prongs + glowing inner rail strips!
        Scene3DHelper.addBox(this._railgunView, 0.034, 0.048, 0.56, matRailTrim, -0.048, 0.02, -0.34);
        Scene3DHelper.addBox(this._railgunView, 0.034, 0.048, 0.56, matRailTrim, 0.048, 0.02, -0.34);
        Scene3DHelper.addBox(this._railgunView, 0.016, 0.018, 0.54, matRailCyan, -0.026, 0.02, -0.34);
        Scene3DHelper.addBox(this._railgunView, 0.016, 0.018, 0.54, matRailCyan, 0.026, 0.02, -0.34);
        // Pulsing dorsal capacitor cells + open holo-frame sight!
        Scene3DHelper.addBox(this._railgunView, 0.045, 0.042, 0.24, matRailCore, 0, 0.068, -0.18);
        Scene3DHelper.addBox(this._railgunView, 0.014, 0.065, 0.016, matRailCyan, -0.046, 0.095, 0.02);
        Scene3DHelper.addBox(this._railgunView, 0.014, 0.065, 0.016, matRailCyan, 0.046, 0.095, 0.02);
        Scene3DHelper.addBox(this._railgunView, 0.105, 0.012, 0.016, matRailCyan, 0, 0.128, 0.02);
        this._railgunView.active = false;
        this._gunRoot.addChild(this._railgunView);

        // Sleek tactical blue armored support gauntlet tucked cleanly under handguard!
        this._blueHandRoot = new Laya.Sprite3D();
        const matBlueSleeve = Scene3DHelper.makeLitMat('#1D4ED8', null, 1, 1, 0.42, 0.55);
        const matBlueCuff = Scene3DHelper.makeLitMat('#0F172A', null, 1, 1, 0.5, 0.65);
        const matCyanTrim = Scene3DHelper.makeUnlitMat('#38BDF8');
        const armSeg = Scene3DHelper.addBox(this._blueHandRoot, 0.068, 0.064, 0.24, matBlueSleeve, -0.10, -0.17, 0.02, -26);
        armSeg.transform.localRotationEuler = new Laya.Vector3(14, -22, 10);
        Scene3DHelper.addBox(this._blueHandRoot, 0.076, 0.072, 0.036, matBlueCuff, -0.06, -0.145, -0.09, -18);
        Scene3DHelper.addBox(this._blueHandRoot, 0.078, 0.012, 0.038, matCyanTrim, -0.06, -0.115, -0.09, -18);
        Scene3DHelper.addBox(this._blueHandRoot, 0.068, 0.052, 0.092, matBlueCuff, -0.01, -0.118, -0.175, -8);
        this._gunRoot.addChild(this._blueHandRoot);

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

        const wallGridTex = Scene3DHelper.createCanvasTexture(128, (ctx, s) => {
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
        });
        const floorGridTex = Scene3DHelper.createCanvasTexture(128, (ctx, s) => {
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
        });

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
        const idx = this._model.mode === 'roguelite' ? this._model.stageIndex % ROOM_ATMOSPHERES.length : 0;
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

        const matTrimCyan = Scene3DHelper.makeUnlitMat('#38BDF8');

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
            // Crisp cyan tactical trim strips along both ramp edges for high-speed vertical sightline!
            for (const side of [-1, 1]) {
                const strip = Scene3DHelper.addBox(
                    this._stageRoot,
                    0.12,
                    0.06,
                    len,
                    matTrimCyan,
                    r.x + side * (r.sx * 0.5 - 0.08),
                    (r.yLow + r.yHigh) * 0.5 + 0.03,
                    (r.zLow + r.zHigh) * 0.5
                );
                strip.transform.localRotationEuler = new Laya.Vector3(slopeDeg, 0, 0);
            }
            Scene3DHelper.addBox(this._stageRoot, r.sx - 0.1, dy * 0.52, dz * 0.55, this._matPlat, r.x, dy * 0.26, r.zHigh + dz * 0.28);
        }

        for (let i = 0; i < this._model.activeBlocks.length; i++) {
            const blk = this._model.activeBlocks[i];
            if (blk.accent === 'yellow') {
                Scene3DHelper.addCylinder(this._stageRoot, blk.sx * 0.78, blk.sy, this._matYellowPipe, blk.x, blk.y, blk.z);
                Scene3DHelper.addCylinder(this._stageRoot, blk.sx * 1.05, 0.36, this._matYellowCollar, blk.x, blk.y + blk.sy * 0.38, blk.z);
                Scene3DHelper.addCylinder(this._stageRoot, blk.sx * 1.05, 0.36, this._matYellowCollar, blk.x, blk.y - blk.sy * 0.38, blk.z);
                // Glowing cyan grapple anchor halo around each yellow pipe!
                Scene3DHelper.addGroundDecal(this._stageRoot, blk.sx * 2.1, blk.sx * 2.1, this._matPipeRing, blk.x, blk.y + blk.sy * 0.15, blk.z);
            } else {
                const mat = blk.accent === 'wall' || blk.accent === 'parapet' ? this._matWall : this._matPlat;
                Scene3DHelper.addBox(this._stageRoot, blk.sx, blk.sy, blk.sz, mat, blk.x, blk.y, blk.z);
            }
        }

        // Gauntlet Golden Finish Arch Banner + Glowing Floor Pad
        if (this._model.mode === 'gauntlet' || this._model.mode === 'daily_gauntlet') {
            const matGoldBeam = Scene3DHelper.makeUnlitMat('#FACC15');
            Scene3DHelper.addBox(this._stageRoot, 9.6, 0.65, 0.65, matGoldBeam, 0, 6.2, AFPS_GAUNTLET_FINISH_Z);
            Scene3DHelper.addGroundDecal(this._stageRoot, 7.6, 4.4, this._matTargetHalo, 0, 0.05, AFPS_GAUNTLET_FINISH_Z);
        }

        // Clear & Rebuild Interactive 3D Stage Gizmos, Objectives & Final Titan Boss!
        this._barrelNodes.clear();
        this._ringNodes.clear();
        this._gateVis.clear();
        this._coreNodes.clear();
        this._hackZoneNode = null;
        this._overclockNode = null;
        this._bossVis = null;

        // 1. Kinetic Jump Pads (Glowing cyan launch plates + rising chevron halo!)
        const matPadBase = Scene3DHelper.makeLitMat('#1E293B', null, 1, 1, 0.3, 0.35);
        const matPadGlow = Scene3DHelper.makeUnlitMat('#38BDF8');
        const matPadRing = Scene3DHelper.makeDecalMat(this._texHollowRing, '#38BDF8', 0.92, true);
        for (let i = 0; i < this._model.jumpPads.length; i++) {
            const jp = this._model.jumpPads[i];
            const holder = new Laya.Sprite3D();
            holder.transform.localPosition = new Laya.Vector3(jp.x, jp.y, jp.z);
            Scene3DHelper.addCylinder(holder, 2.2, 0.16, matPadBase, 0, 0.08, 0);
            Scene3DHelper.addCylinder(holder, 1.55, 0.18, matPadGlow, 0, 0.12, 0);
            Scene3DHelper.addGroundDecal(holder, 2.6, 2.6, matPadRing, 0, 0.22, 0);
            this._stageRoot.addChild(holder);
        }

        // 2. Explosive Red Plasma Barrels!
        const matBarrelRed = Scene3DHelper.makeLitMat('#DC2626', null, 1, 1, 0.4, 0.5);
        const matBarrelStripe = Scene3DHelper.makeUnlitMat('#FACC15');
        const matBarrelCap = Scene3DHelper.makeLitMat('#1E293B', null, 1, 1, 0.25, 0.3);
        for (let i = 0; i < this._model.barrels.length; i++) {
            const br = this._model.barrels[i];
            const holder = new Laya.Sprite3D();
            holder.transform.localPosition = new Laya.Vector3(br.x, br.y, br.z);
            Scene3DHelper.addCylinder(holder, 0.92, 1.32, matBarrelRed, 0, 0.66, 0);
            Scene3DHelper.addCylinder(holder, 0.96, 0.16, matBarrelStripe, 0, 0.92, 0);
            Scene3DHelper.addCylinder(holder, 0.96, 0.14, matBarrelStripe, 0, 0.40, 0);
            Scene3DHelper.addCylinder(holder, 0.86, 0.08, matBarrelCap, 0, 1.34, 0);
            this._stageRoot.addChild(holder);
            this._barrelNodes.set(br.id, holder);
        }

        // 3. Floating Golden Parkour Energy Rings!
        const matRingGold = Scene3DHelper.makeUnlitMat('#FACC15');
        const matRingInner = Scene3DHelper.makeUnlitMat('#FEF08A');
        for (let i = 0; i < this._model.parkourRings.length; i++) {
            const pr = this._model.parkourRings[i];
            const holder = new Laya.Sprite3D();
            holder.transform.localPosition = new Laya.Vector3(pr.x, pr.y, pr.z);
            const segs = 10;
            for (let k = 0; k < segs; k++) {
                const a = (k / segs) * Math.PI * 2;
                const seg = Scene3DHelper.addBox(
                    holder,
                    0.26,
                    1.15,
                    0.24,
                    k % 2 === 0 ? matRingGold : matRingInner,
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
        const matSwitch = Scene3DHelper.makeUnlitMat('#22D3EE');
        const matLaser = Scene3DHelper.makeUnlitMat('#EF4444', 0.78);
        const matReward = Scene3DHelper.makeUnlitMat('#4ADE80');
        for (let i = 0; i < this._model.gatePuzzles.length; i++) {
            const gp = this._model.gatePuzzles[i];
            const switchNode = new Laya.Sprite3D();
            switchNode.transform.localPosition = new Laya.Vector3(gp.switchX, gp.switchY, gp.switchZ);
            Scene3DHelper.addBox(switchNode, 0.82, 0.82, 0.82, matSwitch, 0, 0, 0);
            switchNode.transform.localRotationEuler = new Laya.Vector3(45, 45, 0);
            this._stageRoot.addChild(switchNode);

            const barrierNode = new Laya.Sprite3D();
            barrierNode.transform.localPosition = new Laya.Vector3(gp.gateX, gp.gateY, gp.gateZ);
            for (let b = 0; b < 4; b++) {
                const by = -gp.sy * 0.38 + (b / 3) * gp.sy * 0.76;
                Scene3DHelper.addBox(barrierNode, gp.sx, 0.18, 0.22, matLaser, 0, by, 0);
            }
            Scene3DHelper.addBox(barrierNode, 0.35, gp.sy, 0.45, matPadBase, -gp.sx * 0.5, 0, 0);
            Scene3DHelper.addBox(barrierNode, 0.35, gp.sy, 0.45, matPadBase, gp.sx * 0.5, 0, 0);
            this._stageRoot.addChild(barrierNode);

            const rewardNode = new Laya.Sprite3D();
            rewardNode.transform.localPosition = new Laya.Vector3(gp.rewardX, gp.rewardY, gp.rewardZ);
            Scene3DHelper.addSphere(rewardNode, 0.75, matReward, 0, 0, 0);
            this._stageRoot.addChild(rewardNode);
            this._gateVis.set(gp.id, { switchNode, barrierNode, rewardNode });
        }

        // 5. Shield Pylon Cores (initial stage cores; Phase-2 Boss crystals attach dynamically!)
        for (let i = 0; i < this._model.shieldCores.length; i++) {
            this._createCoreVisual(this._model.shieldCores[i].id, this._model.shieldCores[i].x, this._model.shieldCores[i].y, this._model.shieldCores[i].z, false);
        }

        // 6. Signal Beacon Hack Zone (Room 3!)
        if (this._model.hackZone) {
            const hz = this._model.hackZone;
            const root = new Laya.Sprite3D();
            root.transform.localPosition = new Laya.Vector3(hz.x, hz.y, hz.z);
            const ringMat = Scene3DHelper.makeDecalMat(this._texHollowRing, '#38BDF8', 0.92, true);
            Scene3DHelper.addGroundDecal(root, hz.radius * 2, hz.radius * 2, ringMat, 0, 0.06, 0);
            const beamMat = Scene3DHelper.makeUnlitMat('#38BDF8', 0.24);
            const beam = Scene3DHelper.addCylinder(root, 0.22, 12.0, beamMat, 0, 6.0, 0);
            Scene3DHelper.addCylinder(root, 1.1, 0.35, matPadBase, 0, 0.18, 0);
            this._stageRoot.addChild(root);
            this._hackZoneNode = { root, ringMat, beam };
        }

        // 6b. Mid-Floor Risk-Reward Tactical Overclock Terminal!
        if (this._model.overclockTerminal) {
            const ot = this._model.overclockTerminal;
            const root = new Laya.Sprite3D();
            root.transform.localPosition = new Laya.Vector3(ot.x, ot.y, ot.z);
            const matAmber = Scene3DHelper.makeUnlitMat('#F59E0B');
            const matViolet = Scene3DHelper.makeUnlitMat('#A855F7');
            const ringMat = Scene3DHelper.makeDecalMat(this._texHollowRing, '#FACC15', 0.9, true);
            Scene3DHelper.addCylinder(root, 1.3, 0.36, matPadBase, 0, 0.18, 0);
            Scene3DHelper.addGroundDecal(root, 4.2, 4.2, ringMat, 0, 0.07, 0);
            const crystal = new Laya.Sprite3D();
            crystal.transform.localPosition = new Laya.Vector3(0, 1.48, 0);
            Scene3DHelper.addBox(crystal, 0.65, 1.15, 0.65, matAmber, 0, 0, 0);
            Scene3DHelper.addBox(crystal, 0.96, 0.18, 0.96, matViolet, 0, 0, 0);
            root.addChild(crystal);
            this._stageRoot.addChild(root);
            this._overclockNode = { root, crystal };
        }

        // 6c. Mid-Floor Tactical Weapon Overforge Anvil (Branch C +20% Damage!)
        this._forgeNode = null;
        if (this._model.forgeStation) {
            const fs = this._model.forgeStation;
            const root = new Laya.Sprite3D();
            root.transform.localPosition = new Laya.Vector3(fs.x, fs.y, fs.z);
            const matCyan = Scene3DHelper.makeUnlitMat('#22D3EE');
            const matCrimson = Scene3DHelper.makeUnlitMat('#F43F5E');
            const ringMat = Scene3DHelper.makeDecalMat(this._texHollowRing, '#22D3EE', 0.9, true);
            Scene3DHelper.addCylinder(root, 1.35, 0.42, matPadBase, 0, 0.21, 0);
            Scene3DHelper.addGroundDecal(root, 4.4, 4.4, ringMat, 0, 0.08, 0);
            const anvil = new Laya.Sprite3D();
            anvil.transform.localPosition = new Laya.Vector3(0, 1.42, 0);
            Scene3DHelper.addBox(anvil, 1.15, 0.28, 0.46, matCyan, 0, 0, 0);
            Scene3DHelper.addBox(anvil, 0.36, 0.72, 0.36, matCrimson, 0, 0.32, 0);
            root.addChild(anvil);
            this._stageRoot.addChild(root);
            this._forgeNode = { root, anvil };
        }

        // 7. FINAL / ENDLESS BOSS — 3 Distinct Articulated 4.2m Boss Archetypes (OMEGA / VALKYRIE / INFERNO)!
        if (this._model.boss) {
            const b = this._model.boss;
            const root = new Laya.Sprite3D();
            root.transform.localPosition = new Laya.Vector3(b.x, b.y, b.z);
            const armorHex = b.variant === 'valkyrie' ? '#6D28D9' : b.variant === 'inferno' ? '#9A3412' : '#B91C1C';
            const trimHex = b.variant === 'valkyrie' ? '#38BDF8' : b.variant === 'inferno' ? '#F97316' : '#FACC15';
            const coreHex = b.variant === 'valkyrie' ? '#E879F9' : b.variant === 'inferno' ? '#FDE047' : '#22D3EE';
            const armorMat = Scene3DHelper.makeLitMat(armorHex, null, 1, 1, 0.45, 0.55);
            const darkMat = Scene3DHelper.makeLitMat('#1E293B', null, 1, 1, 0.35, 0.4);
            const goldMat = Scene3DHelper.makeUnlitMat(trimHex);
            const coreMat = Scene3DHelper.makeUnlitMat(coreHex);
            const fallbackParts = new Laya.Sprite3D();
            root.addChild(fallbackParts);
            const glbHolder = new Laya.Sprite3D();
            root.addChild(glbHolder);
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
            const shieldMat = Scene3DHelper.makeUnlitMat('#38BDF8', 0.34);
            const shieldDome = Scene3DHelper.addSphere(root, 4.9, shieldMat, 0, 2.2, 0);
            shieldDome.active = false;
            // Telegraphed Ground-Slam Warning Ring
            const slamMat = Scene3DHelper.makeDecalMat(this._texHollowRing, '#EF4444', 0.95, true);
            const slamRing = Scene3DHelper.addGroundDecal(root, 15.2, 15.2, slamMat, 0, 0.08, 0);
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
        const pedMat = Scene3DHelper.makeLitMat('#1E293B', null, 1, 1, 0.3, 0.4);
        const coreMat = Scene3DHelper.makeUnlitMat(isBossCrystal ? '#38BDF8' : '#A855F7');
        const trimMat = Scene3DHelper.makeUnlitMat(isBossCrystal ? '#E0F2FE' : '#F0ABFC');
        Scene3DHelper.addCylinder(root, 1.35, 0.4, pedMat, 0, 0.2, 0);
        const spinner = new Laya.Sprite3D();
        spinner.transform.localPosition = new Laya.Vector3(0, 1.45, 0);
        Scene3DHelper.addBox(spinner, 0.85, 1.55, 0.85, coreMat, 0, 0, 0);
        Scene3DHelper.addBox(spinner, 1.25, 0.16, 1.25, trimMat, 0, 0, 0);
        root.addChild(spinner);
        this._stageRoot.addChild(root);
        this._coreNodes.set(id, { root, spinner });
    }

    private _initVfxPools(): void {
        const matSparkW = Scene3DHelper.makeUnlitMat('#FEF08A');
        const matSparkC = Scene3DHelper.makeUnlitMat('#38BDF8');
        for (let i = 0; i < MAX_SPARK_3D; i++) {
            const node = Scene3DHelper.addBox(this._scene, 0.14, 0.14, 0.24, i % 3 === 0 ? matSparkC : matSparkW, 0, -50, 0);
            node.active = false;
            this._sparks3D.push({ node, x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, life: 0, active: false });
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
        // 3D expanding hollow neon shockwave rings (kill / explosion / grapple slam!)
        for (let i = 0; i < MAX_SHOCK_RINGS; i++) {
            const mat = Scene3DHelper.makeDecalMat(this._texHollowRing, '#FACC15', 0.9, true);
            const node = Scene3DHelper.addGroundDecal(this._scene, 1.0, 1.0, mat, 0, -50, 0, 0);
            node.active = false;
            this._shockRings.push({ node, mat, x: 0, y: -50, z: 0, startR: 0.5, endR: 3.5, life: 0, maxLife: 0.4, active: false });
        }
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
        // Pooled Parryable Enemy Orbs (Crimson -> Golden when Parried by Blue Fist [V]!)
        this._matOrbEnemy = Scene3DHelper.makeUnlitMat('#F97316');
        this._matOrbParry = Scene3DHelper.makeUnlitMat('#FACC15');
        const matOrbInner = Scene3DHelper.makeUnlitMat('#FFFFFF');
        for (let i = 0; i < MAX_ORB_NODES; i++) {
            const oRoot = new Laya.Sprite3D();
            const outer = Scene3DHelper.addSphere(oRoot, 0.62, this._matOrbEnemy, 0, 0, 0);
            Scene3DHelper.addSphere(oRoot, 0.30, matOrbInner, 0, 0, 0);
            oRoot.active = false;
            this._scene.addChild(oRoot);
            const outerMr = outer.getComponent(Laya.MeshRenderer);
            if (outerMr) this._orbNodes.push({ root: oRoot, outerMr });
        }
        // Tactical Stasis Hover-Drone [Q] + 5.5m Slow Field Halo Ring!
        this._droneNode = new Laya.Sprite3D();
        const matDroneBody = Scene3DHelper.makeLitMat('#E2E8F0', null, 1, 1, 0.4, 0.5);
        const matDroneEye = Scene3DHelper.makeUnlitMat('#22D3EE');
        Scene3DHelper.addSphere(this._droneNode, 0.48, matDroneBody, 0, 0, 0);
        Scene3DHelper.addBox(this._droneNode, 1.05, 0.08, 0.20, matDroneEye, 0, 0.08, 0);
        Scene3DHelper.addBox(this._droneNode, 0.20, 0.08, 1.05, matDroneEye, 0, 0.08, 0);
        Scene3DHelper.addSphere(this._droneNode, 0.22, matDroneEye, 0, 0, 0.24);
        this._droneNode.active = false;
        this._scene.addChild(this._droneNode);
        const matStasisRing = Scene3DHelper.makeDecalMat(this._texHollowRing, '#22D3EE', 0.72, true);
        this._droneFieldRing = Scene3DHelper.addGroundDecal(this._scene, 11.0, 11.0, matStasisRing, 0, -50, 0);
        this._droneFieldRing.active = false;

        // 3D Translucent Cyan Hologram Speedrun Ghost Runner + Stage 12 Afterimage Trail!
        this._ghostNode = new Laya.Sprite3D();
        const matGhostBody = Scene3DHelper.makeUnlitMat('#22D3EE', 0.52);
        const matGhostCore = Scene3DHelper.makeUnlitMat('#E0F2FE', 0.88);
        const matGhostAccent = Scene3DHelper.makeUnlitMat('#38BDF8', 0.72);
        Scene3DHelper.addBox(this._ghostNode, 0.64, 1.05, 0.44, matGhostBody, 0, 1.1, 0);
        Scene3DHelper.addSphere(this._ghostNode, 0.46, matGhostCore, 0, 1.88, 0);
        Scene3DHelper.addBox(this._ghostNode, 0.36, 0.14, 0.34, matGhostAccent, 0, 1.9, 0.16);
        Scene3DHelper.addBox(this._ghostNode, 0.24, 0.78, 0.24, matGhostBody, -0.2, 0.4, 0);
        Scene3DHelper.addBox(this._ghostNode, 0.24, 0.78, 0.24, matGhostBody, 0.2, 0.4, 0);
        Scene3DHelper.addBox(this._ghostNode, 0.26, 0.28, 0.34, matGhostAccent, -0.46, 1.45, 0);
        Scene3DHelper.addBox(this._ghostNode, 0.26, 0.28, 0.34, matGhostAccent, 0.46, 1.45, 0);
        Scene3DHelper.addCylinder(this._ghostNode, 0.12, 3.8, matGhostBody, 0, 1.9, 0);
        const ghostHalo = Scene3DHelper.addGroundDecal(this._ghostNode, 2.2, 2.2, matStasisRing, 0, 0.08, 0);
        ghostHalo.active = true;
        this._ghostNode.active = false;
        this._scene.addChild(this._ghostNode);
        this._socialGhostTrail = [];
        for (let gi = 0; gi < 4; gi++) {
            const tr = new Laya.Sprite3D();
            const matTr = Scene3DHelper.makeUnlitMat('#38BDF8', 0.34 - gi * 0.06);
            Scene3DHelper.addSphere(tr, 0.36 - gi * 0.05, matTr, 0, 1.25, 0);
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
        Scene3DHelper.addBox(this._intelTapeCore, 0.22, 0.22, 0.28, matGhostCore, -0.18, 0, 0);
        Scene3DHelper.addBox(this._intelTapeCore, 0.22, 0.22, 0.28, matGhostCore, 0.18, 0, 0);
        this._intelTapeNode.addChild(this._intelTapeCore);
        Scene3DHelper.addCylinder(this._intelTapeNode, 0.26, 6.2, matIntelBeam, 0, 2.6, 0);
        this._intelTapeNode.active = false;
        this._scene.addChild(this._intelTapeNode);

        // 3D Gravity Vortex Singularity Pool (Sniper Branch B!)
        const matVortexCore = Scene3DHelper.makeUnlitMat('#1E0B36');
        const matVortexGlow = Scene3DHelper.makeUnlitMat('#C084FC', 0.62);
        const matVortexCyan = Scene3DHelper.makeUnlitMat('#67E8F9', 0.85);
        for (let i = 0; i < 2; i++) {
            const root = new Laya.Sprite3D();
            Scene3DHelper.addSphere(root, 1.05, matVortexCore, 0, 0, 0);
            Scene3DHelper.addSphere(root, 1.55, matVortexGlow, 0, 0, 0);
            const ringA = new Laya.Sprite3D();
            Scene3DHelper.addBox(ringA, 3.4, 0.12, 0.18, matVortexCyan, 0, 0, 0);
            Scene3DHelper.addBox(ringA, 0.18, 0.12, 3.4, matVortexCyan, 0, 0, 0);
            Scene3DHelper.addGroundDecal(ringA, 4.4, 4.4, Scene3DHelper.makeDecalMat(this._texHollowRing, '#C084FC', 0.88, true), 0, 0, 0);
            root.addChild(ringA);
            const ringB = new Laya.Sprite3D();
            Scene3DHelper.addBox(ringB, 2.8, 0.14, 0.16, matVortexGlow, 0, 0, 0);
            Scene3DHelper.addBox(ringB, 0.16, 2.8, 0.14, matVortexGlow, 0, 0, 0);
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

        const baseHex =
            bot.role === 'drone'
                ? '#0EA5E9'
                : bot.role === 'rusher'
                  ? '#F43F5E'
                  : bot.team === 'red'
                    ? '#DC2626'
                    : '#2563EB';
        const fallbackMat = Scene3DHelper.makeLitMat(baseHex, null, 1, 1, 0.35, 0.45);
        const matGun = Scene3DHelper.makeLitMat('#1E293B');

        let legL: Laya.Sprite3D;
        let legR: Laya.Sprite3D;
        let shieldNode: Laya.Sprite3D | null = null;
        let haloNode: Laya.Sprite3D | null = null;

        if (bot.role === 'drone') {
            // Futuristic hovering quad-thruster Jet-Drone silhouette!
            const matCore = Scene3DHelper.makeLitMat('#0F172A', null, 1, 1, 0.5, 0.6);
            const matEye = Scene3DHelper.makeUnlitMat('#38BDF8');
            const matWing = Scene3DHelper.makeUnlitMat('#A855F7');
            Scene3DHelper.addBox(fallbackRoot, 1.05, 0.65, 1.05, matCore, 0, 0.9, 0);
            Scene3DHelper.addBox(fallbackRoot, 0.52, 0.28, 0.16, matEye, 0, 0.92, 0.55);
            legL = Scene3DHelper.addBox(fallbackRoot, 0.95, 0.14, 0.34, matWing, -0.82, 1.0, 0);
            legR = Scene3DHelper.addBox(fallbackRoot, 0.95, 0.14, 0.34, matWing, 0.82, 1.0, 0);
            haloNode = Scene3DHelper.addGroundDecal(animRoot, 1.65, 1.65, this._matTargetHalo, 0, 1.48, 0);
        } else {
            legL = Scene3DHelper.addBox(fallbackRoot, 0.34, 0.66, 0.34, fallbackMat, -0.22, 0.33, 0);
            legR = Scene3DHelper.addBox(fallbackRoot, 0.34, 0.66, 0.34, fallbackMat, 0.22, 0.33, 0);
            Scene3DHelper.addBox(fallbackRoot, 0.92, 0.88, 0.58, fallbackMat, 0, 1.05, 0);
            Scene3DHelper.addBox(fallbackRoot, 0.62, 0.58, 0.58, fallbackMat, 0, 1.72, 0);
            if (bot.role === 'rusher') {
                // Twin glowing crimson cyber-blades for Rusher!
                const matBlade = Scene3DHelper.makeUnlitMat('#FB7185');
                Scene3DHelper.addBox(fallbackRoot, 0.12, 0.16, 1.15, matBlade, -0.56, 1.08, 0.52);
                Scene3DHelper.addBox(fallbackRoot, 0.12, 0.16, 1.15, matBlade, 0.56, 1.08, 0.52);
                haloNode = Scene3DHelper.addBox(animRoot, 0.34, 0.16, 0.16, matBlade, 0, 2.16, 0.12);
            } else {
                Scene3DHelper.addBox(fallbackRoot, 0.16, 0.18, 0.72, matGun, 0.52, 1.12, 0.35);
            }
            if (bot.role === 'shield') {
                shieldNode = Scene3DHelper.addBox(animRoot, 1.38, 1.62, 0.12, this._matEnergyShield, 0, 1.05, 0.78);
            } else if (bot.role === 'target') {
                haloNode = Scene3DHelper.addGroundDecal(animRoot, 1.55, 1.55, this._matTargetHalo, 0, 2.22, 0);
            } else if (bot.role === 'sniper') {
                const matSnipPip = Scene3DHelper.makeUnlitMat('#EF4444');
                haloNode = Scene3DHelper.addBox(animRoot, 0.22, 0.22, 0.22, matSnipPip, 0, 2.18, 0.1);
            }
        }

        this._scene.addChild(root);
        const vis: BotVisual3D = {
            root,
            animRoot,
            shadowNode,
            fallbackRoot,
            fallbackMat,
            baseHex,
            team: bot.team,
            role: bot.role,
            legL,
            legR,
            glb: null,
            shieldNode,
            haloNode,
            flashState: 0,
            hitSquash: 0,
            dyingTimer: 0,
            dyingMax: 0.52,
            dyingDirX: 0,
            dyingDirZ: -1,
            dyingX: bot.x,
            dyingY: bot.y,
            dyingZ: bot.z,
            dyingYaw: bot.yaw,
            dyingVy: 0,
        };
        if (this._fighterPrefab && bot.role !== 'drone') this._attachFighterGlb(vis);
        return vis;
    }

    // ==================== Commercial 3D + 2D Hit / Kill / Shell / Siphon VFX ====================

    private _spawnImpactStar(wx: number, wy: number, wz: number, scale: number): void {
        const st = this._impactStars[this._starCursor];
        this._starCursor = (this._starCursor + 1) % MAX_IMPACT_STARS;
        st.active = true;
        st.x = wx;
        st.y = wy;
        st.z = wz;
        st.baseScale = scale;
        st.rotZ = Math.random() * 360;
        st.maxLife = 0.13;
        st.life = 0.13;
        st.node.active = true;
        this._tmpV1.setValue(wx, wy, wz);
        st.node.transform.localPosition = this._tmpV1;
        this._tmpV1.setValue(scale, scale, scale);
        st.node.transform.localScale = this._tmpV1;
    }

    private _spawnShockRing(wx: number, wy: number, wz: number, startR: number, endR: number, hex: string, maxLife: number): void {
        const r = this._shockRings[this._ringCursor];
        this._ringCursor = (this._ringCursor + 1) % MAX_SHOCK_RINGS;
        r.active = true;
        r.x = wx;
        r.y = wy;
        r.z = wz;
        r.startR = startR;
        r.endR = endR;
        r.life = maxLife;
        r.maxLife = maxLife;
        const c = Scene3DHelper.hexColor(hex);
        r.mat.albedoColor = new Laya.Color(c.r, c.g, c.b, 0.92);
        r.node.active = true;
        this._tmpV1.setValue(wx, wy, wz);
        r.node.transform.localPosition = this._tmpV1;
        this._tmpV1.setValue(startR, 1, startR);
        r.node.transform.localScale = this._tmpV1;
    }

    private _ejectShellCasing(): void {
        const m = this._model;
        const sh = this._shells3D[this._shellCursor];
        this._shellCursor = (this._shellCursor + 1) % MAX_SHELL_3D;
        const fwdX = Math.sin(m.yaw);
        const fwdZ = Math.cos(m.yaw);
        const rightX = -fwdZ;
        const rightZ = fwdX;
        sh.active = true;
        sh.x = m.px + rightX * 0.34 + fwdX * 0.32;
        sh.y = m.py + AFPS_EYE_HEIGHT - 0.16;
        sh.z = m.pz + rightZ * 0.34 + fwdZ * 0.32;
        sh.vx = rightX * (2.6 + Math.random() * 1.4) + m.vx * 0.35;
        sh.vy = 2.4 + Math.random() * 1.2;
        sh.vz = rightZ * (2.6 + Math.random() * 1.4) + m.vz * 0.35;
        sh.rx = Math.random() * 360;
        sh.ry = Math.random() * 360;
        sh.life = 0.65;
        sh.node.active = true;
    }

    private _spawnSiphonOrbs(wx: number, wy: number, wz: number): void {
        const pt = Scene3DHelper.projectToVirtual(this._camera, this._vp, wx, wy, wz);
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

    private _spawnImpactBurst(wx: number, wy: number, wz: number, heavy: boolean): void {
        // Crisp stylized spark-streaks + compact glowing core puffs (NEVER oversized opaque polka-dots!)
        const palette = ['#FFFFFF', '#FEF08A', '#FDE047', '#FB923C', '#38BDF8'];
        const count = heavy ? 16 : 9;
        for (let i = 0; i < count; i++) {
            const o = this._burstOrbs[this._orbCursor];
            this._orbCursor = (this._orbCursor + 1) % MAX_BURST_ORBS;
            const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
            const isStreak = i >= Math.floor(count * 0.35);
            const speed = isStreak ? (heavy ? 240 : 155) + Math.random() * 140 : (heavy ? 75 : 42) + Math.random() * 45;
            o.active = true;
            o.wx = wx;
            o.wy = wy;
            o.wz = wz;
            o.ox = Math.cos(ang) * (isStreak ? 6 : 3);
            o.oy = Math.sin(ang) * (isStreak ? 6 : 3);
            o.vx = Math.cos(ang) * speed;
            o.vy = Math.sin(ang) * speed;
            o.radius = isStreak ? (heavy ? 3.2 : 2.2) : (heavy ? 12 : 7) + Math.random() * (heavy ? 9 : 5);
            o.color = palette[i % palette.length];
            o.isStreak = isStreak;
            o.maxLife = (heavy ? 0.24 : 0.16) + Math.random() * 0.08;
            o.life = o.maxLife;
        }
    }

    private _spawnSparks(wx: number, wy: number, wz: number, count: number): void {
        for (let i = 0; i < count; i++) {
            const sp = this._sparks3D[this._sparkCursor];
            this._sparkCursor = (this._sparkCursor + 1) % MAX_SPARK_3D;
            sp.active = true;
            sp.x = wx;
            sp.y = wy;
            sp.z = wz;
            sp.vx = (Math.random() - 0.5) * 11;
            sp.vy = 2.5 + Math.random() * 7;
            sp.vz = (Math.random() - 0.5) * 11;
            sp.life = 0.24 + Math.random() * 0.22;
            sp.node.active = true;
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

    private _unlockAudio(): void {
        this._sfx.unlock();
        this._uiSfx.unlock();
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
            this._sfx.setAirSlowMode(false);
            if (typeof document !== 'undefined' && document.pointerLockElement) {
                document.exitPointerLock?.();
            }
        }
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
        for (const r of this._botVis.values()) r.root.destroy(true);
        this._botVis.clear();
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
            this._showBanner(`R1 · ${this._model.stage?.name ?? ''}`, '#60A5FA');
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
            this._showBanner(`∞ F1 · ${this._model.endlessDifficulty?.label ?? '裂空初阶'}`, '#A855F7');
        } else if (this._selectedMode === 'weekly_cup') {
            this._model.startWeeklyCupFloor(1, Math.random, { upgrades: this._profile.upgrades, weaponBranches: savedBranches, operatorId: opId, relics });
            const cup = this._model.weeklyCup;
            const loc = this._commercialPrefs.locale;
            this._showBanner(`🏆 ${this._model.weeklyWeekKey} · ${cup ? tLoc(loc, cup.nameZh, cup.nameEn) : 'WEEKLY'}`, cup?.accentColor ?? '#F43F5E');
        } else if (this._selectedMode === 'custom') {
            this._model.startCustomRunFloor(1, this._customCfg, Math.random, { upgrades: this._profile.upgrades, weaponBranches: savedBranches, operatorId: opId, relics });
            this._showBanner(`⚙ ${this._model.customCode}`, '#22D3EE');
        } else if (this._selectedMode === 'range') {
            this._model.startFiringRange(Math.random, { upgrades: this._profile.upgrades, weaponBranches: savedBranches, operatorId: opId, relics });
            this._showBanner(tLoc(this._commercialPrefs.locale, '🎯 战术靶场 · 实时 DPS 实验室', '🎯 FIRING RANGE · LIVE DPS LAB'), '#22D3EE');
        } else if (this._selectedMode === 'daily_gauntlet') {
            this._model.startDailyGauntlet(Math.random, { upgrades: this._profile.upgrades, weaponBranches: savedBranches, operatorId: opId });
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
            this._model.startGauntlet(Math.random, { upgrades: this._profile.upgrades });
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
            this._ghostPlayer.load(null);
            this._model.startMatch(Math.random, { upgrades: this._profile.upgrades });
            this._showBanner('3v3 · 15', '#60A5FA');
        }
        this._aimYaw = Math.PI;
        this._aimPitch = 0.08;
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
            });
        } else if (this._model.mode === 'custom' && this._model.customConfig) {
            const nextFloor = this._model.endlessFloor + 1;
            this._saveProfile();
            this._model.startCustomRunFloor(nextFloor, this._model.customConfig, Math.random, {
                upgrades: this._profile.upgrades,
                keepMods: this._model.modStacks,
                carryHp: this._model.hp,
                relics: this._profile.equippedRelics,
            });
        } else {
            const nextIdx = this._model.stageIndex + 1;
            if (nextIdx > this._profile.bestRogueliteStage) this._profile.bestRogueliteStage = nextIdx;
            this._saveProfile();
            this._model.startRogueliteStage(nextIdx, Math.random, {
                upgrades: this._profile.upgrades,
                keepMods: this._model.modStacks,
                carryHp: this._model.hp,
                relics: this._profile.equippedRelics,
                collectedIntel: this._profile.collectedIntel ?? [],
            });
            this._triggerBriefing(nextIdx);
        }
        this._aimYaw = Math.PI;
        this._aimPitch = 0.08;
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
        this._weaponQueued = w;
        const cx = WEP_SLOT_X0 + idx * (WEP_SLOT_W + WEP_SLOT_GAP) + WEP_SLOT_W * 0.5;
        this._ui.triggerPop(`wep_${idx}`, cx, WEP_SLOT_Y + WEP_SLOT_H * 0.5, '#38BDF8', 40);
        this._uiSfx.playClickPop(1.0 + idx * 0.14);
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
                    const sKeys = ['lang', 'keybind', 'sens', 'fov', 'rumble', 'fps'];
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
            const modes: ArenaGameMode[] = ['roguelite', 'endless', 'weekly_cup', 'range', 'daily_gauntlet', 'gauntlet', 'tdm'];
            for (let i = 0; i < modes.length; i++) {
                const x = 56 + i * 104;
                if (VfxDraw.hitRect(px, py, x, H - 98, 98, 58)) return `mode_${modes[i]}`;
            }
            if (VfxDraw.hitRect(px, py, W - 494, 24, 118, 34)) return 'title_pass_pill';
            if (VfxDraw.hitRect(px, py, 796, H - 101, 158, 64)) return 'start_btn';
            if (Math.hypot(px - 1008, py - (H - 69)) <= 34) return 'armory_btn';
            return null;
        }
        if (this._phase === 'mod_draft' && this._model.pendingModDraft) {
            for (let i = 0; i < this._model.pendingModDraft.length; i++) {
                const x = W * 0.5 - 390 + i * 272;
                if (VfxDraw.hitRect(px, py, x, 194, 236, 296)) return `mod_${i}`;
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
        if (Math.hypot(px - TAC_Q_CX, py - TAC_CY) <= 21) return 'tac_q';
        if (Math.hypot(px - TAC_G_CX, py - TAC_CY) <= 21) return 'tac_g';
        if (Math.hypot(px - TAC_V_CX, py - TAC_CY) <= 21) return 'tac_v';
        if (VfxDraw.hitRect(px, py, WEP_SLOT_X0 - 110, H - 102, 104, 24)) return 'branch_btn';
        if (this._model.mode === 'range') {
            const rngIds = ['rng_op', 'rng_forge', 'rng_boss', 'rng_reset'];
            for (let i = 0; i < rngIds.length; i++) {
                if (VfxDraw.hitRect(px, py, 20, 206 + i * 32, 224, 26)) return rngIds[i];
            }
        }
        for (let i = 0; i < FPS_WEAPON_ORDER.length; i++) {
            const x = WEP_SLOT_X0 + i * (WEP_SLOT_W + WEP_SLOT_GAP);
            if (VfxDraw.hitRect(px, py, x, WEP_SLOT_Y, WEP_SLOT_W, WEP_SLOT_H)) return `wep_${i}`;
        }
        return null;
    }

    private _onStageMove(): void {
        const pt = this._vp.getPointerVirtual();
        const hit = this._hitTestUi(pt.x, pt.y);
        if (this._ui.setHover(hit)) this._uiSfx.playHoverTick();
        if (this._phase === 'play' && !this._pointerLocked && !hit) {
            const nx = (pt.x / W - 0.5) * 2;
            const ny = (pt.y / H - 0.5) * 2;
            this._aimYaw = Math.PI - nx * 1.15;
            this._aimPitch = Math.max(-0.55, Math.min(0.65, -ny * 0.58));
        }
    }

    private _onStageDown(e: Laya.Event): void {
        if ((e.nativeEvent as MouseEvent | undefined)?.button === 2) return;
        this._unlockAudio();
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
                this._ui.triggerPop('start_btn', pt.x, pt.y, '#38BDF8', 56);
                this._uiSfx.playClickPop(1.15);
                this._startSelectedMode();
            } else if (hit === 'armory_btn') {
                this._armoryOpen = true;
                this._armoryAnim = 0;
                this._ui.triggerPop('armory_btn', 930, H - 69, '#FACC15', 46);
                this._uiSfx.playClickPop(1.12);
            } else if (hit === 'title_pass_pill') {
                this._armoryOpen = true;
                this._armoryTab = 'pass';
                this._armoryAnim = 0;
                this._ui.triggerPop('title_pass_pill', W - 435, 41, '#FACC15', 44);
                this._uiSfx.playClickPop(1.18);
            } else if (hit && hit.startsWith('mode_')) {
                this._selectedMode = hit.slice(5) as ArenaGameMode;
                this._ui.triggerPop(hit, pt.x, pt.y, '#38BDF8', 46);
                this._uiSfx.playClickPop(1.1);
            }
            return;
        }
        if (this._phase === 'mod_draft') {
            if (hit && hit.startsWith('mod_')) {
                this._pickModIndex(parseInt(hit.slice(4), 10));
            }
            return;
        }
        if (this._phase === 'event') {
            if (hit && hit.startsWith('ev_')) {
                this._pickEncounterChoice(parseInt(hit.slice(3), 10));
            }
            return;
        }
        if (this._phase === 'pause') {
            if (hit === 'p_restart') {
                this._uiSfx.playClickPop(0.95);
                this._startSelectedMode();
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
                this._startSelectedMode();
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
            if (!this._sfx.muted) this._uiSfx.playClickPop(1.2);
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
        this._requestPointerLock();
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

    private _onFrame(rawDt: number): void {
        if (rawDt > 0.001) {
            this._fpsSmooth += (Math.min(120, 1 / rawDt) - this._fpsSmooth) * 0.1;
        }
        const dt = Math.min(AFPS_MAX_FRAME_DT, Math.max(0, rawDt));
        this._accum += dt;
        let steps = 0;
        while (this._accum >= AFPS_FIXED_DT && steps < 4) {
            this._stepFixed(AFPS_FIXED_DT);
            this._accum -= AFPS_FIXED_DT;
            steps++;
        }
        if (steps === 4 && this._accum > AFPS_FIXED_DT) this._accum = 0;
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
        if (this._dmgArcTimer > 0) this._dmgArcTimer = Math.max(0, this._dmgArcTimer - dt * 1.45);
        if (this._hurtVignette > 0) this._hurtVignette = Math.max(0, this._hurtVignette - dt * 2.2);
        if (this._siphonFlash > 0) this._siphonFlash = Math.max(0, this._siphonFlash - dt * 3.2);
        if (this._stylePop > 0) this._stylePop = Math.max(0, this._stylePop - dt * 5.2);
        if (this._equipAnim > 0) this._equipAnim = Math.max(0, this._equipAnim - dt * 6.5);
        if (this._bannerTimer > 0) this._bannerTimer = Math.max(0, this._bannerTimer - dt);
        if (this._bossPhase2AlertTimer > 0) this._bossPhase2AlertTimer = Math.max(0, this._bossPhase2AlertTimer - dt);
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
        this._fovPunch += (0 - this._fovPunch) * Math.min(1, dt * 12);

        // Adaptive 4-Layer WebAudio Dynamic BGM Sequencer (Explore -> Combat -> Boss P1 -> Boss P2 / Frenzy!)
        const mBgm = this._model;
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
            },
            this._sfx.muted,
            mBgm.airSlowActive,
            this._sfx.getAudioContext()
        );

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
        // Update 3D sparks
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
            sp.y = Math.max(0.08, sp.y + sp.vy * dt);
            sp.z += sp.vz * dt;
            this._tmpV1.setValue(sp.x, sp.y, sp.z);
            sp.node.transform.localPosition = this._tmpV1;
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
            if (sh.y <= 0.06) {
                sh.y = 0.06;
                sh.vy = Math.abs(sh.vy) * 0.42;
                sh.vx *= 0.65;
                sh.vz *= 0.65;
            }
            sh.rx += dt * 780;
            sh.ry += dt * 520;
            this._tmpV1.setValue(sh.x, sh.y, sh.z);
            sh.node.transform.localPosition = this._tmpV1;
            this._tmpV1.setValue(sh.rx, sh.ry, 0);
            sh.node.transform.localRotationEuler = this._tmpV1;
        }
        // Update 3D starburst impact flashes
        for (let i = 0; i < MAX_IMPACT_STARS; i++) {
            const st = this._impactStars[i];
            if (!st.active) continue;
            st.life -= dt;
            if (st.life <= 0) {
                st.active = false;
                st.node.active = false;
                continue;
            }
            const p = st.life / st.maxLife;
            const sc = st.baseScale * (0.45 + Math.sin(p * Math.PI) * 0.85);
            this._tmpV1.setValue(sc, sc, sc);
            st.node.transform.localScale = this._tmpV1;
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
            const col = r.mat.albedoColor;
            r.mat.albedoColor = new Laya.Color(col.r, col.g, col.b, (1 - t) * 0.9);
        }

        if (this._phase === 'play') {
            if (this._keys.left) this._aimYaw += dt * 2.2;
            if (this._keys.right) this._aimYaw -= dt * 2.2;
            if (gp.connected) {
                this._aimYaw -= gp.rx * dt * 2.85 * this._settings.mouseSens;
                this._aimPitch = Math.max(-1.05, Math.min(1.05, this._aimPitch - gp.ry * dt * 2.15 * this._settings.mouseSens));
                if (gp.yJust) {
                    const curIdx = FPS_WEAPON_ORDER.indexOf(this._model.weapon);
                    const nextIdx = (curIdx + 1) % FPS_WEAPON_ORDER.length;
                    this._selectWeapon(FPS_WEAPON_ORDER[nextIdx], nextIdx);
                }
            }

            const kbFwd = (this._keys.w ? 1 : 0) - (this._keys.s ? 1 : 0);
            const kbRight = (this._keys.d ? 1 : 0) - (this._keys.a ? 1 : 0);
            const fwdIn = Math.max(-1, Math.min(1, kbFwd - (gp.connected ? gp.ly : 0) - this._joyMoveY));
            const rightIn = Math.max(-1, Math.min(1, kbRight + (gp.connected ? gp.lx : 0) + this._joyMoveX));
            if (Math.hypot(fwdIn, rightIn) > 0.1) {
                this._firstHintTimer = Math.min(this._firstHintTimer, 2.2);
            }

            const ev = this._model.step(dt, {
                forward: fwdIn,
                right: rightIn,
                jumpPressed: this._jumpQueued || (gp.connected && gp.aJust),
                jumpHeld: this._jumpHeld || (gp.connected && gp.a),
                slidePressed: this._slideQueued,
                slideHeld: this._slideHeld,
                adsHeld: this._adsHeld || (gp.connected && gp.lt > 0.35),
                grappleHeld: this._grappleHeld || (gp.connected && gp.lb),
                grapplePressed: this._grappleQueued || (gp.connected && gp.lbJust),
                fireHeld: this._mouseDown || this._touchFireHeld || (gp.connected && gp.rt > 0.35),
                reloadPressed: this._reloadQueued || (gp.connected && gp.xJust),
                grenadePressed: this._grenadeQueued || (gp.connected && gp.rbJust),
                meleePressed: this._meleeQueued || (gp.connected && gp.bJust),
                dronePressed: this._droneQueued || (gp.connected && gp.dUpJust),
                branchTogglePressed: this._branchToggleQueued,
                weaponSwitch: this._weaponQueued,
                aimYaw: this._aimYaw,
                aimPitch: this._aimPitch,
            });
            this._jumpQueued = false;
            this._slideQueued = false;
            this._grappleQueued = false;
            this._reloadQueued = false;
            this._grenadeQueued = false;
            this._meleeQueued = false;
            this._droneQueued = false;
            this._branchToggleQueued = false;
            this._weaponQueued = null;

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

            // Air Bullet-Time WebAudio lowpass sweep
            this._sfx.setAirSlowMode(this._model.airSlowActive);
            this._applyWeaponVisualTint(this._model.weapon);

            if (ev.intelCollectedId) {
                this._collectIntelTape(ev.intelCollectedId);
            }
            if (this._briefingTimer > 0) {
                this._briefingTimer = Math.max(0, this._briefingTimer - AFPS_FIXED_DT);
            }
            if (ev.reloadStarted) {
                this._sfx.playReload();
            }
            if (ev.fired) {
                this._sfx.playWeapon(ev.weaponFired);
                this._muzzleTimer = ev.weaponFired === 'smg' ? 0.042 : 0.058;
                // Rotate 3D starburst flash randomly each shot for dynamic muzzle energy
                this._tmpV1.setValue(0, 0, Math.random() * 360);
                this._gunFlashRoot.transform.localRotationEuler = this._tmpV1;
                if (ev.weaponFired !== 'sniper' && ev.weaponFired !== 'launcher' && ev.weaponFired !== 'railgun') {
                    this._ejectShellCasing();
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
                const fovKick =
                    ev.weaponFired === 'railgun'
                        ? -2.8
                        : ev.weaponFired === 'launcher'
                          ? -2.2
                          : ev.weaponFired === 'sniper'
                            ? -2.4
                            : ev.weaponFired === 'shotgun'
                              ? -1.1
                              : ev.weaponFired === 'smg'
                                ? -0.25
                                : -0.45;
                this._fovPunch = Math.min(this._fovPunch, fovKick);
            }
            const locB = this._commercialPrefs.locale;
            if (ev.wallKickTriggered) {
                this._sfx.playGrapple();
                this._fovPunch = Math.min(this._fovPunch, -2.4);
                this._showBanner(tLoc(locB, 'WALL-KICK · +1 钩索!', 'WALL-KICK · +1 GRAPPLE!'), '#38BDF8');
            }
            if (ev.slideTriggered) {
                this._sfx.playMelee();
                this._fovPunch = Math.max(this._fovPunch, 3.2);
            }
            if (ev.overclockActivated) {
                this._sfx.playStyleRankUp(5);
                this._fovPunch = -3.4;
                if (this._model.overclockTerminal) {
                    const ot = this._model.overclockTerminal;
                    this._spawnShockRing(ot.x, ot.y + 0.15, ot.z, 1.0, 9.5, '#FACC15', 0.48);
                }
                this._showBanner(tLoc(locB, '⚡ OVERCLOCK 10s · 无限弹药!', '⚡ OVERCLOCK 10s · INF AMMO!'), '#FACC15');
            }
            if (ev.branchToggled) {
                const bSpec = FPS_WEAPON_BRANCHES[ev.branchToggled.weapon][ev.branchToggled.slot];
                if (!this._profile.weaponBranches) this._profile.weaponBranches = {};
                this._profile.weaponBranches[ev.branchToggled.weapon] = ev.branchToggled.slot;
                this._saveProfile();
                this._applyWeaponVisualTint(this._model.weapon, true);
                this._showBanner(
                    `${tLoc(locB, '分支', 'MOD')} ${ev.branchToggled.slot} · ${locName(locB, AFPS_EN_MAP, bSpec.id, bSpec.name)}`,
                    bSpec.accentColor
                );
            }
            if (ev.forgeActivated) {
                this._sfx.playStyleRankUp(6);
                this._fovPunch = -3.0;
                if (this._model.forgeStation) {
                    const fs = this._model.forgeStation;
                    this._spawnShockRing(fs.x, fs.y + 0.15, fs.z, 0.9, 8.2, '#F43F5E', 0.46);
                }
                this._applyWeaponVisualTint(this._model.weapon, true);
                this._showBanner(tLoc(locB, '⚒ OVERFORGE · 分支 C +20% 伤害!', '⚒ OVERFORGE · BRANCH C +20% DMG!'), '#F43F5E');
            }
            if (ev.vortexSpawned) {
                const vx = ev.vortexSpawned;
                this._sfx.playSiphon();
                this._spawnShockRing(vx.x, Math.max(0.15, vx.y - 0.6), vx.z, 0.8, 7.2, '#C084FC', 0.5);
                this._showBanner(tLoc(locB, '🌀 引力奇点展开!', '🌀 GRAVITY VORTEX!'), '#C084FC');
            }
            if (ev.diveSlamImpact) {
                const ds = ev.diveSlamImpact;
                this._sfx.playExplosion();
                this._shake = Math.min(SHAKE_MAX, 2.0);
                this._fovPunch = -3.0;
                this._spawnShockRing(ds.x, ds.y, ds.z, 0.9, 6.8, '#38BDF8', 0.46);
                this._spawnImpactBurst(ds.x, ds.y + 0.3, ds.z, true);
                this._showBanner('☄ METEOR SLAM!', '#38BDF8');
            }
            for (let i = 0; i < ev.rocketExplosions.length; i++) {
                const ex = ev.rocketExplosions[i];
                this._sfx.playExplosion();
                this._shake = Math.min(SHAKE_MAX, 1.85);
                this._fovPunch = Math.min(this._fovPunch, -2.6);
                this._spawnImpactStar(ex.x, ex.y + 0.45, ex.z, 2.5);
                this._spawnShockRing(ex.x, Math.max(0.08, ex.y + 0.08), ex.z, 0.7, 7.6, '#10B981', 0.42);
                this._spawnImpactBurst(ex.x, ex.y + 0.45, ex.z, true);
                this._spawnSparks(ex.x, ex.y + 0.35, ex.z, 14);
                if (ex.rocketJump) this._showBanner('ROCKET JUMP!', '#34D399');
            }
            if (ev.grappleAttached) {
                this._markOnboarding('grapple');
                this._sfx.playGrapple();
                this._shake = Math.min(SHAKE_MAX, Math.max(this._shake, 0.35));
                this._spawnImpactStar(this._model.grappleX, this._model.grappleY, this._model.grappleZ, 1.25);
                this._spawnSparks(this._model.grappleX, this._model.grappleY, this._model.grappleZ, 7);
            }
            if (ev.grenadeThrown) {
                this._markOnboarding('tactical');
                this._sfx.playMelee();
            }
            if (ev.grenadeExploded) {
                this._sfx.playExplosion();
                this._shake = Math.min(SHAKE_MAX, 2.0);
                this._fovPunch = -3.2;
                const ex = ev.grenadeExploded;
                this._spawnImpactStar(ex.x, ex.y + 0.6, ex.z, 2.8);
                this._spawnShockRing(ex.x, ex.y + 0.08, ex.z, 0.8, 9.5, '#FB923C', 0.44);
                this._spawnImpactBurst(ex.x, ex.y + 0.6, ex.z, true);
                this._spawnSparks(ex.x, ex.y + 0.5, ex.z, 16);
            }
            if (ev.slamTriggered) {
                this._sfx.playExplosion();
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
                this._showBanner('GRAPPLE YANK!', '#38BDF8');
            }
            if (ev.parryTriggered) {
                this._markOnboarding('tactical');
                const pt = ev.parryTriggered;
                this._sfx.playShieldClank();
                this._sfx.playSiphon();
                this._fovPunch = Math.min(this._fovPunch, -3.2);
                this._spawnImpactStar(pt.x, pt.y, pt.z, 2.8);
                this._spawnShockRing(pt.x, Math.max(0.1, pt.y - 0.5), pt.z, 0.6, 5.8, '#FACC15', 0.42);
                this._showBanner('PARRY! +60', '#FACC15');
                if (this._settings.rumbleEnabled) this._gamepad.rumble(75, 0.5, 0.85);
                this._unlockAchievement('parry_master');
                this._advanceSeasonBounty('parry_or_rescue', 1);
            }
            if (ev.droneDeployed) {
                this._markOnboarding('tactical');
                this._sfx.playSiphon();
                this._spawnShockRing(this._model.hoverDrone.x, this._model.py + 0.1, this._model.hoverDrone.z, 0.8, 6.2, '#22D3EE', 0.44);
                this._showBanner('DRONE ONLINE', '#22D3EE');
            }
            if (ev.jumpPadTriggered) {
                this._sfx.playGrapple();
                this._fovPunch = Math.min(this._fovPunch, -2.5);
                this._spawnShockRing(this._model.px, this._model.py + 0.12, this._model.pz, 0.7, 4.6, '#38BDF8', 0.36);
            }
            if (ev.ringCollected) {
                const rc = ev.ringCollected;
                this._sfx.playSiphon();
                this._spawnShockRing(rc.x, rc.y, rc.z, 0.8, 5.2, '#FACC15', 0.38);
                this._showBanner(rc.timeSaved ? 'RING -1.5s!' : 'RING BOOST!', '#FACC15');
            }
            if (ev.gateOpened) {
                const go = ev.gateOpened;
                this._sfx.playStyleRankUp(3);
                this._spawnShockRing(go.x, go.y, go.z, 0.8, 6.0, '#22D3EE', 0.45);
                this._showBanner('GATE OPEN!', '#22D3EE');
            }
            if (ev.coreDestroyed) {
                const cd = ev.coreDestroyed;
                this._sfx.playExplosion();
                this._spawnImpactStar(cd.x, cd.y, cd.z, 2.8);
                this._spawnShockRing(cd.x, Math.max(0.1, cd.y - 1.0), cd.z, 0.9, 8.2, '#A855F7', 0.48);
                this._showBanner('CORE SHATTERED!', '#C084FC');
            }
            for (let i = 0; i < ev.barrelExplosions.length; i++) {
                const bx = ev.barrelExplosions[i];
                this._sfx.playExplosion();
                this._shake = Math.min(SHAKE_MAX, 1.9);
                this._fovPunch = Math.min(this._fovPunch, -2.6);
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
                this._sfx.playExplosion();
                this._bossPhase2AlertTimer = 3.2;
                this._shake = SHAKE_MAX;
                this._fovPunch = -4.0;
                if (this._settings.rumbleEnabled) this._gamepad.rumble(180, 0.6, 0.9);
                this._showBanner(tLoc(locB, '⚠ PHASE 2 · 摧毁护盾晶柱!', '⚠ PHASE 2 · DESTROY AEGIS CRYSTALS!'), '#38BDF8');
            }
            if (ev.bossSlamHit) {
                const bs = ev.bossSlamHit;
                this._sfx.playExplosion();
                this._shake = Math.min(SHAKE_MAX, 1.8);
                if (this._settings.rumbleEnabled) this._gamepad.rumble(120, 0.4, 0.75);
                this._spawnShockRing(bs.x, bs.y + 0.1, bs.z, 1.2, 15.0, '#EF4444', 0.55);
            }
            if (ev.bossDefeated) {
                this._sfx.playExplosion();
                this._sfx.playStyleRankUp(6);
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
                this._stylePop = 1.35;
                if (idx >= 3) this._advanceSeasonBounty('style_or_combo', 1);
                if (idx >= 4) this._unlockAchievement('aerial_ace');
            }
            if (ev.shieldHealed > 0) {
                this._sfx.playSiphon();
                this._siphonFlash = 1.0;
                this._showBanner(tLoc(locB, `风格虹吸 +${ev.shieldHealed} 护盾`, `STYLE SIPHON +${ev.shieldHealed} SHIELD`), '#4ADE80');
            }
            if (ev.playerHitAngle !== null) {
                this._dmgArcAngle = ev.playerHitAngle;
                this._dmgArcTimer = 1.0;
                this._dmgArcs.push(ev.playerHitAngle, 1.0);
                this._hurtVignette = 0.85;
                this._shake = Math.min(SHAKE_MAX, 1.5);
                this._sfx.duckOnHurt();
                if (ev.gutsTriggered) {
                    this._showBanner('LAST STAND · 1 HP!', '#FACC15');
                }
            }
            for (let i = 0; i < ev.impactPoints.length; i++) {
                const ip = ev.impactPoints[i];
                this._spawnImpactStar(ip.x, ip.y, ip.z, ip.heavy ? 1.45 : 0.85);
                this._spawnImpactBurst(ip.x, ip.y, ip.z, ip.heavy);
                this._spawnSparks(ip.x, ip.y, ip.z, ip.heavy ? 10 : 4);
            }
            for (let i = 0; i < ev.popups.length; i++) {
                const p = ev.popups[i];
                this._hitMarker = 1.0;
                if (!p.blocked && (!this._model.grounded || this._model.wallRunSide !== 0)) {
                    this._markOnboarding('air_hit');
                }
                if (p.blocked) {
                    this._hitMarkerType = 'block';
                    this._sfx.playShieldClank();
                    this._spawnFloat(p.x, p.y, p.z, 'SHIELD', '#38BDF8', 22);
                } else {
                    this._hitMarkerType = p.kill ? 'kill' : 'hit';
                    this._sfx.playHit(p.kill, p.headshot);
                    const tag = p.headshot && !p.kill ? `${p.amount}!` : `${p.amount}`;
                    this._spawnFloat(p.x, p.y, p.z, tag, p.kill ? '#FACC15' : p.headshot ? '#FDE047' : '#FCA5A5', p.kill ? 34 : p.headshot ? 30 : 25);
                    if (p.kill) this._fovPunch = Math.min(this._fovPunch, -2.0);
                }
            }
            // Dramatic Knockback Death Collapse Ragdoll + Expanding Neon Ring + Flying Siphon Orbs!
            for (let i = 0; i < ev.killedBots.length; i++) {
                const kb = ev.killedBots[i];
                if (kb.team === 'red') this._recordCodexKill(kb.role);
                const rig = this._botVis.get(kb.id);
                if (rig) {
                    rig.dyingTimer = rig.dyingMax;
                    rig.dyingDirX = kb.dirX;
                    rig.dyingDirZ = kb.dirZ;
                    rig.dyingX = kb.x;
                    rig.dyingY = kb.y;
                    rig.dyingZ = kb.z;
                    rig.dyingYaw = kb.yaw;
                    rig.dyingVy = kb.viaMelee ? 5.2 : 2.8;
                }
                this._spawnShockRing(kb.x, kb.y + 0.06, kb.z, 0.5, 3.8, kb.headshot ? '#FACC15' : '#38BDF8', 0.42);
                if (kb.siphonHealed) {
                    this._spawnSiphonOrbs(kb.x, kb.y + 1.2, kb.z);
                }
            }
            if (ev.killedBots.length > 0) {
                const redKills = ev.killedBots.filter((kb) => kb.team === 'red');
                if (redKills.length > 0) {
                    this._advanceSeasonBounty('kills', redKills.length);
                    const airOrHead = redKills.filter((kb) => kb.headshot || !this._model.grounded).length;
                    if (airOrHead > 0) this._advanceSeasonBounty('aerial_or_crit', airOrHead);
                }
                const mk = this._multiKill.registerKills(ev.killedBots.length);
                if (mk) {
                    this._sfx.playStyleRankUp(Math.min(6, mk.count + 1));
                    this._pushFeed(tLoc(this._commercialPrefs.locale, mk.titleZh, mk.titleEn), mk.color);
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
        }

        this._sync3D(dt);
    }

    private _sync3D(dt: number): void {
        const m = this._model;
        const userFov = BASE_FOV + this._settings.fovOffset;
        const baseTarget = m.grappling ? GRAPPLE_FOV + this._settings.fovOffset : userFov + (ADS_FOV - BASE_FOV) * m.adsBlend;
        const targetFov = baseTarget + this._fovPunch;
        this._camera.fieldOfView += (targetFov - this._camera.fieldOfView) * Math.min(1, dt * 12 + 0.08);

        // Gentle scenic camera breathe on Title screen behind the Armory Hub
        const titleOrbit = this._phase === 'title' ? Math.sin(this._time * 0.35) * 0.22 : 0;
        const viewYaw = m.yaw + titleOrbit;
        const viewPitch = this._phase === 'title' ? 0.1 : m.pitch;

        const fwdX = Math.sin(viewYaw) * Math.cos(viewPitch);
        const fwdY = Math.sin(viewPitch);
        const fwdZ = Math.cos(viewYaw) * Math.cos(viewPitch);
        const rightCamX = -Math.cos(viewYaw);
        const rightCamZ = Math.sin(viewYaw);
        const targetWrRoll = this._phase === 'play' ? m.wallRunSide * 11.5 : 0;
        this._wallRunRoll += (targetWrRoll - this._wallRunRoll) * (dt > 0 ? Math.min(1, dt * 12) : 1);
        const targetDip = this._phase === 'play' && m.slideTimer > 0 ? -0.62 : 0;
        this._slideEyeDip += (targetDip - this._slideEyeDip) * (dt > 0 ? Math.min(1, dt * 16) : 1);

        const shakeAmp = SHAKE_WORLD_AMP * this._settings.shakeScale;
        const sx = (Math.random() - 0.5) * this._shake * shakeAmp;
        const sy = (Math.random() - 0.5) * this._shake * shakeAmp;
        const eyeX = m.px + sx;
        const eyeY = m.py + AFPS_EYE_HEIGHT + this._slideEyeDip + sy;
        const eyeZ = m.pz;

        this._tmpV1.setValue(eyeX, eyeY, eyeZ);
        this._camera.transform.position = this._tmpV1;
        this._tmpV2.setValue(eyeX + fwdX * 22, eyeY + fwdY * 22, eyeZ + fwdZ * 22);
        const rollRad = (this._wallRunRoll * Math.PI) / 180;
        this._tmpV3.setValue(-rightCamX * Math.sin(rollRad), Math.cos(rollRad), -rightCamZ * Math.sin(rollRad));
        this._camera.transform.lookAt(this._tmpV2, this._tmpV3, false, true);
        this._tmpV3.setValue(0, 1, 0);

        // Update Live Grapple Lock Preview (only while playing & ready!)
        if (this._phase === 'play' && m.alive && !m.grappling && m.grappleCharges > 0) {
            this._grapplePreview = m.previewGrappleAnchor(fwdX, fwdY, fwdZ);
        } else {
            this._grapplePreview = null;
        }

        // First-Person Viewmodel: Hide cleanly on Title, smooth strafe tilt + air lag + DEAD-CENTER ADS!
        this._gunRoot.active = this._phase !== 'title';
        const horizSpd = Math.hypot(m.vx, m.vz);
        const moving = horizSpd > 1.0 && m.grounded;
        const bobX = moving ? Math.cos(this._time * 6.5) * 0.011 * (1 - m.adsBlend * 0.78) : 0;
        const bobY = moving ? Math.abs(Math.sin(this._time * 6.5)) * 0.014 * (1 - m.adsBlend * 0.78) : Math.sin(this._time * 2.1) * 0.004;
        const rightIn = (this._keys.d ? 1 : 0) - (this._keys.a ? 1 : 0);
        const targetRoll = -rightIn * 3.8 * (1 - m.adsBlend * 0.75);
        this._strafeRoll += (targetRoll - this._strafeRoll) * Math.min(1, dt * 10 + 0.1);
        const targetAirY = m.grounded ? 0 : Math.max(-0.045, Math.min(0.045, -m.vy * 0.0038));
        this._airLagY += (targetAirY - this._airLagY) * Math.min(1, dt * 10 + 0.1);

        const reloadDip = m.reloadTimer > 0 ? Math.sin((m.reloadTimer / FPS_WEAPONS[m.weapon].reloadSec) * Math.PI) * 0.24 : 0;
        const equipDip = this._equipAnim * this._equipAnim * 0.22;
        const ads = m.adsBlend;
        // True centered ADS: glides smoothly onto X=0 so you look RIGHT THROUGH any of the 5 hollow holo sights!
        const gx = (0.265 + bobX) * (1 - ads) + 0.0 * ads;
        const gy = (-0.235 - bobY + this._airLagY - reloadDip - equipDip) * (1 - ads) + (-0.132 - reloadDip * 0.65 - equipDip * 0.6) * ads;
        const gz = -0.50 + ads * 0.05 + m.recoil * 0.11;
        this._tmpV1.setValue(gx, gy, gz);
        this._gunRoot.transform.localPosition = this._tmpV1;
        // Crisp upward muzzle kick on fire + snappy weapon draw pitch + smooth strafe roll!
        this._tmpV1.setValue(m.recoil * 9.5 - reloadDip * 35 - equipDip * 52, 0, this._strafeRoll);
        this._gunRoot.transform.localRotationEuler = this._tmpV1;

        const punch = m.meleeSwingTimer > 0 ? Math.sin((m.meleeSwingTimer / 0.24) * Math.PI) : 0;
        this._tmpV1.setValue(punch * 0.14, punch * 0.08, -punch * 0.46);
        this._blueHandRoot.transform.localPosition = this._tmpV1;

        this._gunFlashRoot.active = this._muzzleTimer > 0 && this._phase !== 'title';
        this._gunLight.intensity = this._muzzleTimer > 0 ? 3.8 : 0;

        // Billboard active 3D starburst flashes toward camera!
        for (let i = 0; i < MAX_IMPACT_STARS; i++) {
            const st = this._impactStars[i];
            if (!st.active) continue;
            this._tmpV1.setValue(eyeX, eyeY, eyeZ);
            st.node.transform.lookAt(this._tmpV1, this._tmpV3, false, false);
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
            this._ghostNode.active = gs.active;
            if (gs.active) {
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
                    tr.active = past.active;
                    if (past.active) {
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
            this._ghostNode.active = gp.active;
            if (gp.active) {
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
                    tr.active = past.active;
                    if (past.active) {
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

        // Sync Interactive Arena Gizmos, Parry Orbs, Hover-Drone & OMEGA-09 Titan Boss!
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
            this._hackZoneNode.ringMat.albedoColor = Scene3DHelper.hexColor(hz.inside ? '#4ADE80' : '#38BDF8', 0.92);
            const s = 1 + Math.sin(this._time * (hz.inside ? 9 : 3)) * 0.04;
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
        this._droneFieldRing.active = m.hoverDrone.active;
        if (m.hoverDrone.active) {
            const bob = Math.sin(this._time * 5.2) * 0.18;
            this._tmpV1.setValue(m.hoverDrone.x, m.hoverDrone.y + bob, m.hoverDrone.z);
            this._droneNode.transform.localPosition = this._tmpV1;
            this._tmpV1.setValue(0, this._time * 190, 0);
            this._droneNode.transform.localRotationEuler = this._tmpV1;
            this._tmpV1.setValue(m.hoverDrone.x, Math.max(0.08, m.py + 0.08), m.hoverDrone.z);
            this._droneFieldRing.transform.localPosition = this._tmpV1;
        }
        // Parryable Energy Orbs (Enemy Crimson -> Parried Gold!)
        for (let i = 0; i < this._orbNodes.length; i++) {
            const slot = this._orbNodes[i];
            if (i < m.energyOrbs.length) {
                const orb = m.energyOrbs[i];
                slot.root.active = true;
                this._tmpV1.setValue(orb.x, orb.y, orb.z);
                slot.root.transform.localPosition = this._tmpV1;
                slot.outerMr.sharedMaterial = orb.parried ? this._matOrbParry : this._matOrbEnemy;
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
                this._tmpV1.setValue(b.x, b.y, b.z);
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
                const coreSc = 1 + Math.sin(this._time * (b.phase === 2 ? 12 : 6)) * 0.14;
                this._tmpV1.setValue(coreSc, coreSc, coreSc);
                this._bossVis.coreNode.transform.localScale = this._tmpV1;
                this._bossVis.shieldDome.active = b.shielded;
                this._bossVis.slamRing.active = b.slamTelegraph > 0;
                if (b.slamTelegraph > 0) {
                    const p = 1 - b.slamTelegraph / 1.05;
                    const rs = 0.25 + p * 0.75;
                    this._tmpV1.setValue(rs, 1, rs);
                    this._bossVis.slamRing.transform.localScale = this._tmpV1;
                }
                const baseArmorHex =
                    b.variant === 'valkyrie'
                        ? b.phase === 2
                            ? '#7C3AED'
                            : '#6D28D9'
                        : b.variant === 'inferno'
                          ? b.phase === 2
                              ? '#C2410C'
                              : '#9A3412'
                          : b.phase === 2
                            ? '#991B1B'
                            : '#B91C1C';
                this._bossVis.armorMat.albedoColor = Scene3DHelper.hexColor(
                    b.flashTimer > 0.03 ? '#FFFFFF' : b.staggerTimer > 0 ? '#F59E0B' : baseArmorHex
                );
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
                vn.root.active = true;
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
                    rig.dyingY = Math.max(0, rig.dyingY + rig.dyingVy * dt);
                    this._tmpV1.setValue(rig.dyingX, rig.dyingY, rig.dyingZ);
                    rig.root.transform.localPosition = this._tmpV1;
                    this._tmpV1.setValue(0, (rig.dyingYaw * 180) / Math.PI, 0);
                    rig.root.transform.localRotationEuler = this._tmpV1;

                    // Tip backward 86 deg + dissolve scale-down in final 35% of collapse!
                    const fallAngle = Math.min(86, t * 145);
                    const sc = t > 0.65 ? Math.max(0.02, 1 - (t - 0.65) / 0.35) : 1.0;
                    this._tmpV1.setValue(-fallAngle, 0, t * 22);
                    rig.animRoot.transform.localRotationEuler = this._tmpV1;
                    this._tmpV1.setValue(sc, sc, sc);
                    rig.animRoot.transform.localScale = this._tmpV1;
                    rig.shadowNode.active = sc > 0.25;
                    if (rig.shieldNode) rig.shieldNode.active = false;
                    if (rig.haloNode) rig.haloNode.active = false;
                    if (rig.glb && rig.flashState !== 2) {
                        Scene3DHelper.setGlbFilteredMat(rig.glb, this._matFlashGold, ArenaFpsGameEntry._isArmorNode);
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

            // Snappy impact squash/stretch pop on hit!
            if (bot.flashTimer > 0.04 && rig.hitSquash < 0.5) {
                rig.hitSquash = 1.0;
            }
            if (rig.hitSquash > 0.01) {
                rig.hitSquash = Math.max(0, rig.hitSquash - dt * 7.5);
            }
            const sq = rig.hitSquash;
            this._tmpV1.setValue(0, 0, 0);
            rig.animRoot.transform.localRotationEuler = this._tmpV1;
            this._tmpV1.setValue(1 + sq * 0.13, 1 - sq * 0.12, 1 + sq * 0.13);
            rig.animRoot.transform.localScale = this._tmpV1;

            if (rig.shieldNode) rig.shieldNode.active = !bot.shieldBroken;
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
                Scene3DHelper.playGlbAnim(rig.glb, clip, spd, false, 0.14);

                if (nextFlash !== rig.flashState) {
                    const mat =
                        nextFlash === 1
                            ? this._matFlashWhite
                            : nextFlash === 2
                              ? this._matFlashGold
                              : rig.team === 'blue'
                                ? this._matTeamBlue
                                : this._matTeamRed;
                    Scene3DHelper.setGlbFilteredMat(rig.glb, mat, ArenaFpsGameEntry._isArmorNode);
                    rig.flashState = nextFlash;
                }
            } else {
                const sw = bot.role === 'target' ? 0 : Math.sin(this._time * 11 + bot.id) * 28;
                this._tmpV1.setValue(sw, 0, 0);
                rig.legL.transform.localRotationEuler = this._tmpV1;
                this._tmpV1.setValue(-sw, 0, 0);
                rig.legR.transform.localRotationEuler = this._tmpV1;
                rig.fallbackMat.albedoColor = Scene3DHelper.hexColor(
                    nextFlash === 1 ? '#FFFFFF' : nextFlash === 2 ? '#FDE047' : rig.baseHex
                );
            }
        }
    }

    // ==================== Streamlined Commercial HUD, Crosshair, Grapple Lock & Modals ====================

    private _drawGlossyFighterBust(g: Laya.Graphics, cx: number, cy: number, team: 'blue' | 'red', alive: boolean, level: number): void {
        const body = team === 'blue' ? '#2563EB' : '#DC2626';
        const hi = team === 'blue' ? '#60A5FA' : '#F87171';
        const dark = team === 'blue' ? '#1E3A8A' : '#7F1D1D';
        VfxDraw.withAlpha(g, alive ? 1 : 0.28, () => {
            g.drawPath(cx - 17, cy + 4, roundRectPath(34, 18, 7), { fillStyle: body }, { strokeStyle: dark, lineWidth: 2 });
            g.drawPath(cx - 12, cy - 16, roundRectPath(24, 22, 8), { fillStyle: body }, { strokeStyle: dark, lineWidth: 2 });
            g.drawPath(cx - 8, cy - 13, roundRectPath(12, 6, 3), { fillStyle: hi });
            g.drawCircle(cx - 14, cy + 16, 8, '#0284C7', '#E0F2FE', 1.5);
            VfxDraw.drawText(g, `${level}`, cx - 14, cy + 10, 'bold 10px PingFang SC', '#FFFFFF', 'transparent', 0);
        });
    }

    private _drawArchetypeIcon(g: Laya.Graphics, cx: number, cy: number, arch: AfpsModArchetype, col: string, r = 16): void {
        if (arch === 'mobility') {
            UiIcons.drawGrappleHook(g, cx, cy, r, col);
        } else if (arch === 'weapon') {
            UiIcons.drawCrosshair(g, cx, cy, r, col);
            g.drawCircle(cx, cy, Math.max(2.2, r * 0.2), '#FEF08A');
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

    private _renderHud(): void {
        const g = this._hud.graphics;
        g.clear();
        const m = this._model;

        // Clean modal isolation: hide ALL combat HUD elements behind Title / Mod Draft / Pause / Result!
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

        // 0. Feathered Air Bullet-Time Focus Vignette + Speed Lines when Grappling / Flying!
        if (m.airSlowActive) {
            for (let k = 0; k < 4; k++) {
                const t = 18 + k * 22;
                VfxDraw.withAlpha(g, (4 - k) * 0.045, () => {
                    g.drawRect(0, 0, W, t, '#38BDF8');
                    g.drawRect(0, H - t, W, t, '#38BDF8');
                    g.drawRect(0, 0, t, H, '#38BDF8');
                    g.drawRect(W - t, 0, t, H, '#38BDF8');
                });
            }
            const hasMods = Object.values(m.modStacks).some((v) => (v ?? 0) > 0);
            const slowPillY = hasMods ? 96 : 66;
            UiKit.drawChamferPlate(g, W * 0.5 - 46, slowPillY, 92, 24, {
                cutTL: 7,
                cutTR: 7,
                cutBR: 7,
                cutBL: 7,
                fill: '#082F49',
                fillAlpha: 0.88,
                border: '#38BDF8',
                borderW: 1.3,
                accentCol: '#7DD3FC',
                accentEdge: 'left',
            });
            UiIcons.drawHourglass(g, W * 0.5 - 24, slowPillY + 12, 6.5, '#7DD3FC');
            VfxDraw.drawText(g, '0.38×', W * 0.5 + 10, slowPillY + 5, 'bold 12px PingFang SC', '#E0F2FE', 'transparent', 0);
        }

        // High-speed grapple / wall-run / slide radial wind streaks
        const spd = Math.hypot(m.vx, m.vy, m.vz);
        if (m.grappling || m.wallRunSide !== 0 || m.slideTimer > 0 || spd > 14.5) {
            const intensity = m.grappling || m.wallRunSide !== 0 ? 0.48 : Math.min(0.36, (spd - 14.0) * 0.05);
            VfxDraw.withAlpha(g, intensity, () => {
                for (let i = 0; i < 16; i++) {
                    const a = (i / 16) * Math.PI * 2 + Math.sin(this._time * 8 + i) * 0.04;
                    const r0 = 310 + ((i * 53 + Math.floor(this._time * 260)) % 95);
                    const r1 = r0 + 135;
                    g.drawLine(
                        W * 0.5 + Math.cos(a) * r0,
                        H * 0.5 + Math.sin(a) * r0 * 0.62,
                        W * 0.5 + Math.cos(a) * r1,
                        H * 0.5 + Math.sin(a) * r1 * 0.62,
                        '#E0F2FE',
                        2.2
                    );
                }
            });
        }

        // Feathered hurt / low-HP crimson edge glow
        const lowHpGlow = m.hp / m.maxHp < 0.28 ? 0.22 + Math.sin(this._time * 7) * 0.1 : 0;
        const redAlpha = Math.max(this._hurtVignette * 0.32, lowHpGlow);
        if (redAlpha > 0.01) {
            for (let k = 0; k < 3; k++) {
                const t = 20 + k * 24;
                VfxDraw.withAlpha(g, redAlpha * (0.42 - k * 0.12), () => {
                    g.drawRect(0, 0, W, t, '#DC2626');
                    g.drawRect(0, H - t, W, t, '#DC2626');
                    g.drawRect(0, 0, t, H, '#DC2626');
                    g.drawRect(W - t, 0, t, H, '#DC2626');
                });
            }
        }

        // 1. High-Ground Sniper Red Laser Telegraph Lines
        for (let i = 0; i < m.bots.length; i++) {
            const bot = m.bots[i];
            if (!bot.alive || bot.role !== 'sniper' || bot.telegraphTimer <= 0) continue;
            const p1 = Scene3DHelper.projectToVirtual(this._camera, this._vp, bot.x, bot.y + 1.5, bot.z);
            if (!p1.visible) continue;
            const pulse = 0.45 + Math.sin(this._time * 28) * 0.45;
            VfxDraw.withAlpha(g, pulse, () => {
                g.drawLine(p1.x, p1.y, W * 0.5, H * 0.56, '#EF4444', 2.8);
                g.drawCircle(p1.x, p1.y, 10, '#EF4444', '#FEF08A', 2.2);
            });
        }

        // 2. Dual-Layer Bullet Tracers (Near-Plane Clipped!) & Crisp Grapple Tether Cable
        const camPos = this._camera.transform.position;
        const camFwdX = Math.sin(m.yaw) * Math.cos(m.pitch);
        const camFwdY = Math.sin(m.pitch);
        const camFwdZ = Math.cos(m.yaw) * Math.cos(m.pitch);
        const nearClip = 0.48;
        for (let i = 0; i < m.tracers.length; i++) {
            const tr = m.tracers[i];
            let x1 = tr.x1;
            let y1 = tr.y1;
            let z1 = tr.z1;
            let x2 = tr.x2;
            let y2 = tr.y2;
            let z2 = tr.z2;
            const d1 = (x1 - camPos.x) * camFwdX + (y1 - camPos.y) * camFwdY + (z1 - camPos.z) * camFwdZ;
            const d2 = (x2 - camPos.x) * camFwdX + (y2 - camPos.y) * camFwdY + (z2 - camPos.z) * camFwdZ;
            if (d1 < nearClip && d2 < nearClip) continue;
            if (d1 < nearClip) {
                const t = (nearClip - d1) / (d2 - d1);
                x1 = x1 + (x2 - x1) * t;
                y1 = y1 + (y2 - y1) * t;
                z1 = z1 + (z2 - z1) * t;
            } else if (d2 < nearClip) {
                const t = (nearClip - d2) / (d1 - d2);
                x2 = x2 + (x1 - x2) * t;
                y2 = y2 + (y1 - y2) * t;
                z2 = z2 + (z1 - z2) * t;
            }
            const p1 = Scene3DHelper.projectToVirtual(this._camera, this._vp, x1, y1, z1);
            const p2 = Scene3DHelper.projectToVirtual(this._camera, this._vp, x2, y2, z2);
            if (!p1.visible || !p2.visible) continue;
            const alpha = Math.min(1, (tr.life / tr.maxLife) * 1.45);
            const haloCol =
                tr.color === '#C084FC'
                    ? '#A855F7'
                    : tr.color === '#FDBA74'
                      ? '#F97316'
                      : tr.isWhiteBeam
                        ? '#FEF08A'
                        : '#38BDF8';
            VfxDraw.withAlpha(g, alpha * 0.45, () => {
                g.drawLine(p1.x, p1.y, p2.x, p2.y, haloCol, tr.isWhiteBeam ? 7.0 : 9.0);
            });
            VfxDraw.withAlpha(g, alpha, () => {
                g.drawLine(p1.x, p1.y, p2.x, p2.y, tr.color, tr.isWhiteBeam ? 2.8 : 4.0);
            });
        }
        if (m.grappling) {
            const anchor = Scene3DHelper.projectToVirtual(this._camera, this._vp, m.grappleX, m.grappleY, m.grappleZ);
            if (anchor.visible) {
                VfxDraw.withAlpha(g, 0.45, () => g.drawLine(250, H - 24, anchor.x, anchor.y, '#38BDF8', 8.5));
                g.drawLine(250, H - 24, anchor.x, anchor.y, '#FFFFFF', 3.4);
                g.drawCircle(anchor.x, anchor.y, 10, '#38BDF8', '#FFFFFF', 2.6);
            }
        } else if (this._grapplePreview) {
            const gp = this._grapplePreview;
            const pt = Scene3DHelper.projectToVirtual(this._camera, this._vp, gp.x, gp.y, gp.z);
            if (pt.visible) {
                const col = gp.yankBot ? '#F97316' : gp.isYellow ? '#FACC15' : '#38BDF8';
                const r = (gp.yankBot ? 14 : 11) + Math.sin(this._time * 10) * 1.8;
                VfxDraw.withAlpha(g, 0.92, () => {
                    g.drawPoly(pt.x, pt.y, [0, -r, r, 0, 0, r, -r, 0], undefined, col, 2.6);
                    g.drawCircle(pt.x, pt.y, 2.5, '#FFFFFF');
                    if (gp.yankBot) {
                        VfxDraw.drawText(g, 'RMB', pt.x, pt.y - r - 15, 'bold 10px PingFang SC', '#FDBA74', '#050712', 2);
                    }
                });
            }
        }

        // Diegetic Golden [V] PARRY Window Diamond over close incoming enemy plasma orbs!
        for (let i = 0; i < m.energyOrbs.length; i++) {
            const orb = m.energyOrbs[i];
            if (!orb.active || orb.parried) continue;
            const d = Math.hypot(orb.x - m.px, orb.y - (m.py + 1.2), orb.z - m.pz);
            if (d > 8.2) continue;
            const pt = Scene3DHelper.projectToVirtual(this._camera, this._vp, orb.x, orb.y, orb.z);
            if (!pt.visible) continue;
            const readyParry = d <= 4.8;
            const rad = readyParry ? 20 : 15;
            VfxDraw.withAlpha(g, readyParry ? 0.96 : 0.65, () => {
                g.drawPoly(pt.x, pt.y, [0, -rad, rad, 0, 0, rad, -rad, 0], undefined, readyParry ? '#FACC15' : '#FB923C', readyParry ? 3 : 2);
                if (readyParry) {
                    UiKit.drawTacticalKeycap(g, pt.x, pt.y - rad - 13, 'V', '#FACC15');
                }
            });
        }

        // 3. Diegetic Damaged Enemy Micro HP Bars
        for (let i = 0; i < m.bots.length; i++) {
            const bot = m.bots[i];
            if (!bot.alive || bot.team !== 'red') continue;
            const damaged = bot.hp < bot.maxHp;
            const isElite = bot.role === 'shield' || bot.role === 'sniper';
            if (!damaged && !isElite) continue;
            const pt = Scene3DHelper.projectToVirtual(this._camera, this._vp, bot.x, bot.y + 2.38, bot.z);
            if (!pt.visible || pt.x < 30 || pt.x > W - 30 || pt.y < 30 || pt.y > H - 30) continue;
            const bw = isElite ? 52 : 42;
            const ratio = Math.max(0, bot.hp / bot.maxHp);
            VfxDraw.withAlpha(g, 0.86, () => {
                g.drawPath(pt.x - bw * 0.5 - 1, pt.y - 4, roundRectPath(bw + 2, 7, 3), { fillStyle: '#090E1A' });
                g.drawRect(pt.x - bw * 0.5, pt.y - 3, bw * ratio, 5, bot.role === 'shield' && !bot.shieldBroken ? '#38BDF8' : '#EF4444');
            });
        }

        // 3b. Floating Hologram 3D Ghost Rival Nameplate (All Modes + Distance Readout!)
        if (this._ghostActivePos.active && this._socialGhostLabel) {
            const gp = Scene3DHelper.projectToVirtual(this._camera, this._vp, this._ghostActivePos.x, this._ghostActivePos.y, this._ghostActivePos.z);
            if (gp.visible && gp.x > 42 && gp.x < W - 42 && gp.y > 42 && gp.y < H - 42) {
                const gDist = Math.round(Math.hypot(this._ghostActivePos.x - m.px, this._ghostActivePos.z - m.pz));
                VfxDraw.withAlpha(g, 0.94, () => {
                    g.drawPoly(gp.x, gp.y + 8, [0, -7, 7, 0, 0, 7, -7, 0], '#22D3EE', '#E0F2FE', 1.6);
                    UiKit.drawChamferPlate(g, gp.x - 56, gp.y - 23, 112, 21, {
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
        }
        // Stage 13: Floating Golden 3D Collectible Intel Tape Tag + Non-Blocking Tactical Radio Briefing!
        if (m.intelTape && !m.intelTape.collected) {
            const tp = Scene3DHelper.projectToVirtual(this._camera, this._vp, m.intelTape.x, m.intelTape.y + 1.2, m.intelTape.z);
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

        // 3c. Diegetic Tactical Overclock Terminal Badge + Active Overclock / Wall-Run HUD Strips + Kinetic Speedlines!
        const locHud = this._commercialPrefs.locale;
        const horizSpd = Math.hypot(m.vx, m.vz);
        if (m.alive && (horizSpd >= AFPS_SPEEDLINE_THRESHOLD || m.overclockTimer > 0)) {
            const intensity = Math.min(1, m.overclockTimer > 0 ? 0.85 : (horizSpd - AFPS_SPEEDLINE_THRESHOLD) / 8.0);
            const lineCol = m.overclockTimer > 0 ? '#FACC15' : '#67E8F9';
            VfxDraw.withAlpha(g, 0.24 * intensity, () => {
                for (let si = 0; si < 16; si++) {
                    const ang = (si / 16) * Math.PI * 2 + Math.sin(this._time * 6 + si) * 0.03;
                    const rIn = 460 + ((si * 47) % 70);
                    const rOut = 740;
                    g.drawLine(
                        W * 0.5 + Math.cos(ang) * rIn,
                        H * 0.5 + Math.sin(ang) * rIn * 0.62,
                        W * 0.5 + Math.cos(ang) * rOut,
                        H * 0.5 + Math.sin(ang) * rOut * 0.62,
                        lineCol,
                        1.8
                    );
                }
            });
        }
        // Subtle peripheral low-HP heartbeat pulse (no cheap full-screen red wash!)
        if (m.alive && m.hp / Math.max(1, m.maxHp) <= 0.3) {
            const hb = 0.5 + 0.5 * Math.sin(this._time * 7.5);
            VfxDraw.withAlpha(g, 0.16 + hb * 0.18, () => {
                g.drawRect(0, 0, W, 14, '#DC2626');
                g.drawRect(0, H - 14, W, 14, '#DC2626');
                g.drawRect(0, 14, 14, H - 28, '#DC2626');
                g.drawRect(W - 14, 14, 14, H - 28, '#DC2626');
            });
        }
        if (m.overclockTerminal && !m.overclockTerminal.activated) {
            const ot = m.overclockTerminal;
            const op = Scene3DHelper.projectToVirtual(this._camera, this._vp, ot.x, ot.y + 2.45, ot.z);
            if (op.visible && op.x > 48 && op.x < W - 48 && op.y > 48 && op.y < H - 48) {
                VfxDraw.withAlpha(g, 0.94, () => {
                    UiKit.drawChamferPlate(g, op.x - 58, op.y - 16, 116, 22, {
                        cutTL: 6,
                        cutTR: 0,
                        cutBR: 6,
                        cutBL: 0,
                        fill: '#2A1405',
                        fillAlpha: 0.9,
                        border: '#FACC15',
                        borderW: 1.3,
                        accentCol: '#A855F7',
                        accentEdge: 'left',
                    });
                    VfxDraw.drawText(g, tLoc(locHud, '⚡ 超频终端 +60', '⚡ OVERCLOCK +60'), op.x + 2, op.y - 11, 'bold 10.5px PingFang SC', '#FEF08A', 'transparent', 0);
                });
            }
        }
        if (m.overclockTimer > 0) {
            UiKit.drawChamferPlate(g, W * 0.5 - 116, H - 102, 232, 26, {
                cutTL: 7,
                cutTR: 7,
                cutBR: 7,
                cutBL: 7,
                fill: '#2E1404',
                fillAlpha: 0.92,
                border: '#FACC15',
                borderW: 1.5,
                accentCol: '#F59E0B',
                accentEdge: 'left',
            });
            VfxDraw.drawText(
                g,
                tLoc(locHud, `⚡ OVERCLOCK ${m.overclockTimer.toFixed(1)}s · 无限弹药`, `⚡ OVERCLOCK ${m.overclockTimer.toFixed(1)}s · INF AMMO`),
                W * 0.5 + 4,
                H - 96,
                'bold 11.5px PingFang SC',
                '#FEF08A',
                'transparent',
                0
            );
        }
        if (m.wallRunSide !== 0) {
            UiKit.drawChamferPlate(g, W * 0.5 - 88, H - 70, 176, 22, {
                cutTL: 6,
                cutTR: 6,
                cutBR: 6,
                cutBL: 6,
                fill: '#082F49',
                fillAlpha: 0.88,
                border: '#38BDF8',
                borderW: 1.3,
            });
            VfxDraw.drawText(g, tLoc(locHud, 'WALL-RUN · [SPACE] 蹬墙跳', 'WALL-RUN · [SPACE] VAULT'), W * 0.5, H - 65, 'bold 10.5px PingFang SC', '#E0F2FE', 'transparent', 0);
        }

        // 4. Crisp Translucent Energy Sparks & Compact Impact Puffs
        for (let i = 0; i < MAX_BURST_ORBS; i++) {
            const o = this._burstOrbs[i];
            if (!o.active) continue;
            const base = Scene3DHelper.projectToVirtual(this._camera, this._vp, o.wx, o.wy, o.wz);
            if (!base.visible) continue;
            const p = o.life / o.maxLife;
            const bx = base.x + o.ox;
            const by = base.y + o.oy;
            if (o.isStreak) {
                VfxDraw.withAlpha(g, Math.min(1, p * 1.5), () => {
                    g.drawLine(bx, by, bx - o.vx * 0.036, by - o.vy * 0.036, o.color, o.radius);
                });
            } else {
                const r = o.radius * (0.55 + p * 0.5);
                VfxDraw.withAlpha(g, p * 0.58, () => {
                    g.drawCircle(bx, by, r, o.color);
                });
            }
        }

        // 5. Physical Flying Emerald Shield-Siphon Orbs curving into the Health/Shield Bar
        const targetX = 172;
        const targetY = H - 39;
        for (let i = 0; i < MAX_SIPHON_ORBS; i++) {
            const o = this._siphonOrbs[i];
            if (!o.active) continue;
            const u = 1 - o.t;
            const px = u * u * o.sx + 2 * u * o.t * o.cx + o.t * o.t * targetX;
            const py = u * u * o.sy + 2 * u * o.t * o.cy + o.t * o.t * targetY;
            VfxDraw.withAlpha(g, 0.42, () => g.drawCircle(px, py, 12, '#4ADE80'));
            g.drawCircle(px, py, 5.5, '#ECFDF5', '#4ADE80', 2);
        }

        // 6. Floating Damage Numbers
        for (let i = 0; i < MAX_FLOATS; i++) {
            const f = this._floats[i];
            if (!f.active) continue;
            const pt = Scene3DHelper.projectToVirtual(this._camera, this._vp, f.wx, f.wy, f.wz);
            if (!pt.visible) continue;
            VfxDraw.withAlpha(g, Math.min(1, (f.life / f.maxLife) * 1.9), () => {
                VfxDraw.drawText(g, f.text, pt.x, pt.y, `bold ${f.size}px PingFang SC`, f.color, '#090B12', 4);
            });
        }

        // 7. Weapon-Adaptive Tactical FPS Crosshair + Kill/Shield Confirm Markers + Directional Damage Arc
        if (m.alive) {
            const cx = W * 0.5;
            const cy = H * 0.5;
            const moveSpread = Math.min(6, Math.hypot(m.vx, m.vz) * 0.35);
            const spread = (m.adsBlend > 0.5 ? 3.5 : 7.5 + moveSpread) + m.recoil * 14;
            const chCol = this._grapplePreview?.isYellow ? '#FEF08A' : '#FFFFFF';
            const dotCol = FPS_WEAPONS[m.weapon].accentColor;

            if (m.weapon === 'shotgun') {
                const ringR = (m.adsBlend > 0.5 ? 12 : 18 + moveSpread * 0.7) + m.recoil * 10;
                g.drawCircle(cx, cy, ringR, undefined, '#0F172A', 4.2);
                g.drawCircle(cx, cy, ringR, undefined, '#FDBA74', 2.0);
                g.drawCircle(cx, cy, 2.2, '#FEF08A');
            } else if (m.weapon === 'railgun') {
                const br = (m.adsBlend > 0.5 ? 10 : 15) + m.recoil * 10;
                g.drawLine(cx - br - 12, cy - 5, cx - br, cy - 5, '#0F172A', 4.0);
                g.drawLine(cx - br - 12, cy + 5, cx - br, cy + 5, '#0F172A', 4.0);
                g.drawLine(cx + br, cy - 5, cx + br + 12, cy - 5, '#0F172A', 4.0);
                g.drawLine(cx + br, cy + 5, cx + br + 12, cy + 5, '#0F172A', 4.0);
                g.drawLine(cx - br - 11, cy - 5, cx - br, cy - 5, '#22D3EE', 2.0);
                g.drawLine(cx - br - 11, cy + 5, cx - br, cy + 5, '#22D3EE', 2.0);
                g.drawLine(cx + br, cy - 5, cx + br + 11, cy - 5, '#22D3EE', 2.0);
                g.drawLine(cx + br, cy + 5, cx + br + 11, cy + 5, '#22D3EE', 2.0);
                g.drawPoly(cx, cy, [0, -5, 5, 0, 0, 5, -5, 0], '#A855F7', '#E0F2FE', 1.4);
            } else if (m.weapon === 'launcher') {
                const br = (m.adsBlend > 0.5 ? 11 : 15) + m.recoil * 8;
                g.drawLines(0, 0, [cx - br, cy - 9, cx - br - 4, cy, cx - br, cy + 9], '#0F172A', 4.2);
                g.drawLines(0, 0, [cx + br, cy - 9, cx + br + 4, cy, cx + br, cy + 9], '#0F172A', 4.2);
                g.drawLines(0, 0, [cx - br, cy - 9, cx - br - 4, cy, cx - br, cy + 9], '#34D399', 2.2);
                g.drawLines(0, 0, [cx + br, cy - 9, cx + br + 4, cy, cx + br, cy + 9], '#34D399', 2.2);
                g.drawLine(cx - 5, cy + 12, cx + 5, cy + 12, '#34D399', 1.8);
                g.drawCircle(cx, cy, 2.4, '#34D399');
            } else {
                const len = m.weapon === 'sniper' ? 12 : m.weapon === 'smg' ? 6 : m.adsBlend > 0.5 ? 6 : 8.5;
                const lineCol = m.weapon === 'sniper' ? '#7DD3FC' : m.weapon === 'smg' ? '#E9D5FF' : chCol;
                g.drawLine(cx - spread - len - 1, cy, cx - spread + 1, cy, '#0F172A', 3.8);
                g.drawLine(cx + spread - 1, cy, cx + spread + len + 1, cy, '#0F172A', 3.8);
                g.drawLine(cx, cy - spread - len - 1, cx, cy - spread + 1, '#0F172A', 3.8);
                g.drawLine(cx, cy + spread - 1, cx, cy + spread + len + 1, '#0F172A', 3.8);
                g.drawLine(cx - spread - len, cy, cx - spread, cy, lineCol, m.weapon === 'sniper' ? 1.6 : 2.0);
                g.drawLine(cx + spread, cy, cx + spread + len, cy, lineCol, m.weapon === 'sniper' ? 1.6 : 2.0);
                g.drawLine(cx, cy - spread - len, cx, cy - spread, lineCol, m.weapon === 'sniper' ? 1.6 : 2.0);
                g.drawLine(cx, cy + spread, cx, cy + spread + len, lineCol, m.weapon === 'sniper' ? 1.6 : 2.0);
                g.drawCircle(cx, cy, 2.0, dotCol);
            }

            if (this._grapplePreview) {
                const gCol = this._grapplePreview.isYellow ? '#FACC15' : '#38BDF8';
                VfxDraw.withAlpha(g, 0.9, () => {
                    g.drawLines(0, 0, [cx - 7, cy + 25, cx, cy + 20, cx + 7, cy + 25], gCol, 2.2);
                });
            }

            if (this._hitMarker > 0.01) {
                const isKill = this._hitMarkerType === 'kill';
                const isBlock = this._hitMarkerType === 'block';
                const hc = isKill ? '#FACC15' : isBlock ? '#38BDF8' : '#FFFFFF';
                const d = (isKill ? 16 : 12) + (1 - this._hitMarker) * 7;
                VfxDraw.withAlpha(g, this._hitMarker, () => {
                    if (isBlock) {
                        g.drawPoly(cx, cy, [0, -13, 13, 0, 0, 13, -13, 0], undefined, '#38BDF8', 2.8);
                    } else {
                        g.drawLine(cx - d, cy - d, cx - 5, cy - 5, hc, isKill ? 3.5 : 2.6);
                        g.drawLine(cx + d, cy - d, cx + 5, cy - 5, hc, isKill ? 3.5 : 2.6);
                        g.drawLine(cx - d, cy + d, cx - 5, cy + 5, hc, isKill ? 3.5 : 2.6);
                        g.drawLine(cx + d, cy + d, cx + 5, cy + 5, hc, isKill ? 3.5 : 2.6);
                        if (isKill) {
                            g.drawCircle(cx, cy, 20 + (1 - this._hitMarker) * 12, undefined, '#EF4444', 2.4);
                        }
                    }
                });
            }

            // Multi-Directional Threat Damage Arcs (up to 4 simultaneous incoming hit vectors!)
            for (let ai = 0; ai < this._dmgArcs.arcs.length; ai++) {
                const arc = this._dmgArcs.arcs[ai];
                const alpha = Math.max(0, arc.life / arc.maxLife) * 0.92;
                const arcPts: number[] = [];
                const centerA = -Math.PI * 0.5 + arc.angleRad;
                const arcR = 86;
                for (let i = -6; i <= 6; i++) {
                    const a = centerA + (i / 6) * 0.52;
                    arcPts.push(cx + Math.cos(a) * arcR, cy + Math.sin(a) * arcR);
                }
                const tipX = cx + Math.cos(centerA) * (arcR + 13);
                const tipY = cy + Math.sin(centerA) * (arcR + 13);
                const b1X = cx + Math.cos(centerA - 0.14) * (arcR - 2);
                const b1Y = cy + Math.sin(centerA - 0.14) * (arcR - 2);
                const b2X = cx + Math.cos(centerA + 0.14) * (arcR - 2);
                const b2Y = cy + Math.sin(centerA + 0.14) * (arcR - 2);
                VfxDraw.withAlpha(g, alpha, () => {
                    g.drawLines(0, 0, arcPts, '#EF4444', 8.0);
                    g.drawPoly(0, 0, [tipX, tipY, b1X, b1Y, b2X, b2Y], '#EF4444');
                });
            }

            // 7b. Titanfall 2 / Returnal Peripheral Reticle Micro-Arcs (Left: Air-Slow Stamina | Right: Magazine/Reload!)
            const wCur = FPS_WEAPONS[m.weapon];
            const airRatio = Math.min(1, m.airSlowEnergy / Math.max(0.1, m.airSlowMax));
            const magRatio = m.reloadTimer > 0 ? 1 - m.reloadTimer / wCur.reloadSec : m.ammo[m.weapon] / wCur.magSize;
            const lowMag = m.reloadTimer <= 0 && m.ammo[m.weapon] <= Math.ceil(wCur.magSize * 0.25);
            VfxDraw.withAlpha(g, m.airSlowActive || !m.grounded ? 0.88 : 0.44, () => {
                UiKit.drawArcMeter(g, cx, cy, 46, 212, 148, airRatio, m.airSlowActive ? '#7DD3FC' : '#38BDF8', '#090F1E', 2.8);
            });
            VfxDraw.withAlpha(g, m.reloadTimer > 0 || lowMag ? 0.92 : 0.48, () => {
                UiKit.drawArcMeter(
                    g,
                    cx,
                    cy,
                    46,
                    32,
                    -32,
                    magRatio,
                    m.reloadTimer > 0 ? '#FACC15' : lowMag ? '#EF4444' : wCur.accentColor,
                    '#090F1E',
                    2.8
                );
            });
        }

        // 8. AAA Sci-Fi Helmet Visor Top Telemetry + Monumental Boss Bar
        this._drawTopCenterBar(g);

        // 8a. Stage 9 Arcade Multi-Kill Streak Banner (DOUBLE / TRIPLE / QUAD / ULTRA / GODLIKE!)
        if (this._multiKill.currentBanner && this._multiKill.bannerTimer > 0) {
            const mk = this._multiKill.currentBanner;
            const locMk = this._commercialPrefs.locale;
            const alpha = Math.min(1, this._multiKill.bannerTimer * 2.2);
            const popY = 148 - Math.min(10, (1.65 - this._multiKill.bannerTimer) * 18);
            VfxDraw.withAlpha(g, alpha, () => {
                UiKit.drawChamferPlate(g, W * 0.5 - 122, popY, 244, 34, {
                    cutTL: 10,
                    cutTR: 0,
                    cutBR: 10,
                    cutBL: 0,
                    fill: '#080E1C',
                    fillAlpha: 0.9,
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

        // 8c. Stage 9 Live 24-Bar DPS Telemetry Panel & Tactical Firing Range Hot-Swap Toolbar!
        if (m.mode === 'range' || this._showDpsHud) {
            this._drawDpsTelemetryPanel(g);
        }
        if (m.mode === 'range') {
            this._drawRangeToolbar(g);
        } else if (this._onboarding.isVisible() && !this._showDpsHud) {
            this._drawOnboardingHud(g);
        }

        // 8b. Optional Commercial Steam/TapTap Live FPS & Quality Monitor Badge (top-left!)
        if (this._settings.showFps) {
            const fpsVal = Math.max(1, Math.round(this._fpsSmooth));
            const fpsCol = fpsVal >= 50 ? '#4ADE80' : fpsVal >= 30 ? '#FACC15' : '#F87171';
            UiKit.drawChamferPlate(g, 20, 14, 122, 26, {
                cutTL: 6,
                cutTR: 0,
                cutBR: 6,
                cutBL: 0,
                fill: '#080E1C',
                fillAlpha: 0.84,
                border: '#334155',
                borderW: 1.1,
                accentCol: fpsCol,
                accentEdge: 'left',
            });
            VfxDraw.drawText(
                g,
                `${fpsVal} FPS · ${this._settings.gfxQuality === 'high' ? tLoc(locHud, '高', 'HI') : tLoc(locHud, '中', 'MD')}`,
                84,
                20,
                'bold 11.5px PingFang SC',
                fpsCol,
                'transparent',
                0
            );
        }

        // 9. Right-Edge Kinetic Style Rank Emblem (DMC × Overwatch angled telemetry!) + Sliding Event Feed
        if (m.mode !== 'gauntlet' && m.mode !== 'daily_gauntlet' && (m.stylePoints > 2 || m.styleRank !== 'D')) {
            const rankSpec = resolveStyleRank(m.stylePoints);
            const sPop = 1 + this._stylePop * 0.22;
            const rx = W - 66;
            const ry = H * 0.34;
            VfxDraw.withAlpha(g, 0.16, () => {
                g.drawPoly(0, 0, hexPoly(rx, ry, 36 * sPop), rankSpec.color);
            });
            VfxDraw.withAlpha(g, 0.72, () => {
                g.drawPoly(0, 0, hexPoly(rx, ry, 34), '#070D1A', rankSpec.color, 1.8);
            });
            VfxDraw.drawText(
                g,
                rankSpec.id,
                rx,
                ry - 24,
                `bold ${Math.round(42 * sPop)}px PingFang SC`,
                rankSpec.color,
                '#050712',
                4
            );
            const fillRatio = Math.min(1, m.stylePoints / 280);
            UiKit.drawSegmentedBar(g, rx - 34, ry + 38, 68, 6, fillRatio, fillRatio, 4, 3, rankSpec.color, '#FFFFFF', '#0B1324');
        }
        // Valorant / Apex Sliding Tactical Event Feed (top-right below buttons!)
        for (let i = 0; i < this._feedItems.length; i++) {
            const fi = this._feedItems[i];
            const alpha = Math.min(1, fi.life * 1.4);
            const fy = 66 + i * 26;
            const fw = 152;
            const fx = W - fw - 18;
            VfxDraw.withAlpha(g, alpha * 0.78, () => {
                g.drawPath(fx, fy, chamferPath(fw, 22, 6, 0, 0, 0), { fillStyle: '#080E1C' });
                g.drawRect(fx + fw - 3, fy, 3, 22, fi.color);
            });
            VfxDraw.withAlpha(g, alpha, () => {
                VfxDraw.drawText(g, fi.text, fx + fw * 0.5 - 3, fy + 4, 'bold 11px PingFang SC', fi.color, 'transparent', 0);
            });
        }

        // 10. Top-Right Chamfered Octagonal Tactical Audio & Pause Pods + Live 4-Layer Adaptive BGM EQ Pill!
        if (!this._sfx.muted) {
            const bgm = this._bgm.getSnapshot();
            const locBgm = this._commercialPrefs.locale;
            const eqX = SOUND_CX - 118;
            const eqY = 20;
            UiKit.drawChamferPlate(g, eqX, eqY, 94, 28, {
                cutTL: 7,
                cutTR: 0,
                cutBR: 7,
                cutBL: 0,
                fill: '#080E1C',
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
        const drawOctaBtn = (cx: number, cy: number, id: string, borderCol: string) => {
            const sp = this._ui.getSpring(id);
            const sc = 1 + sp.hoverT * 0.08 - sp.pressT * 0.08;
            const r = 17 * sc;
            VfxDraw.withAlpha(g, 0.86, () => {
                g.drawPoly(0, 0, octaPoly(cx, cy, r), '#080E1C', sp.hoverT > 0.1 ? '#FFFFFF' : borderCol, 1.8);
            });
            return { cx, cy, scale: sc };
        };
        const sndBtn = drawOctaBtn(SOUND_CX, SOUND_CY, 'sound_btn', '#475569');
        UiIcons.drawSound(g, sndBtn.cx, sndBtn.cy, 8.2 * sndBtn.scale, this._sfx.muted, '#F8FAFC');
        const pauseBtn = drawOctaBtn(PAUSE_CX, PAUSE_CY, 'pause_btn', '#FACC15');
        UiIcons.drawPause(g, pauseBtn.cx, pauseBtn.cy, 8.2 * pauseBtn.scale, '#FEF08A');

        // 11. Bottom-Left Apex Legends × Titanfall 2 Segmented Shield-HP Plate + Slanted Mobility Strip
        const grpReady = m.grappleCharges > 0;
        UiKit.drawChamferPlate(g, 64, H - 94, 108, 24, {
            cutTL: 7,
            cutTR: 0,
            cutBR: 7,
            cutBL: 0,
            fill: m.grappling ? '#0C4A6E' : '#080E1C',
            fillAlpha: 0.78,
            border: grpReady ? '#38BDF8' : '#334155',
            accentCol: grpReady ? '#38BDF8' : '#475569',
            accentEdge: 'left',
        });
        UiIcons.drawGrappleHook(g, 82, H - 82, 7.2, grpReady ? '#38BDF8' : '#64748B');
        for (let c = 0; c < m.grappleMaxCharges; c++) {
            g.drawPath(96 + c * 15, H - 86, skewPlatePath(11, 8, 3), {
                fillStyle: c < m.grappleCharges ? '#38BDF8' : '#1E293B',
            });
        }
        UiKit.drawTacticalKeycap(g, 152, H - 82, 'RMB', grpReady ? '#38BDF8' : '#475569');

        UiKit.drawChamferPlate(g, 178, H - 94, 98, 24, {
            cutTL: 7,
            cutTR: 0,
            cutBR: 7,
            cutBL: 0,
            fill: m.airSlowActive ? '#0C4A6E' : '#080E1C',
            fillAlpha: 0.78,
            border: m.airSlowActive ? '#7DD3FC' : '#334155',
        });
        UiIcons.drawHourglass(g, 194, H - 82, 6.8, m.airSlowActive ? '#E0F2FE' : '#7DD3FC');
        UiKit.drawSegmentedBar(
            g,
            208,
            H - 86,
            58,
            8,
            m.airSlowEnergy / Math.max(0.1, m.airSlowMax),
            m.airSlowEnergy / Math.max(0.1, m.airSlowMax),
            3,
            3,
            '#38BDF8',
            '#E0F2FE',
            '#111B30'
        );

        // Apex Legends Style Chamfered Segmented Shield/HP Plate (5 skewed cells + white drain + bold tabular HP!)
        const hpCol = this._siphonFlash > 0.15 ? '#86EFAC' : m.hp <= 25 ? '#EF4444' : '#38BDF8';
        UiKit.drawChamferPlate(g, 64, H - 62, 224, 42, {
            cutTL: 10,
            cutTR: 0,
            cutBR: 12,
            cutBL: 0,
            fill: '#080E1C',
            fillAlpha: 0.84,
            border: m.hp <= 25 ? '#EF4444' : this._siphonFlash > 0.05 ? '#4ADE80' : '#334155',
            accentCol: hpCol,
            accentEdge: 'left',
            brackets: m.hp <= 25 || this._siphonFlash > 0.1,
            bracketColor: hpCol,
        });
        UiIcons.drawShield(g, 86, H - 41, 9.5, hpCol, '#050712');
        UiKit.drawSegmentedBar(g, 104, H - 47, 128, 12, m.hp / m.maxHp, this._hpTrail, 5, 5, hpCol, '#FFFFFF', '#132038');
        VfxDraw.drawText(
            g,
            `${Math.ceil(m.hp)}`,
            258,
            H - 52,
            'bold 20px PingFang SC',
            m.hp <= 25 ? '#FCA5A5' : '#FFFFFF',
            '#050712',
            2.5
        );

        // 12. Bottom-Right Overwatch 2 × Valorant Borderless Ammo + 5 Chamfered Weapon Blades + 3 Hex Tactical Pods!
        const wSpec = FPS_WEAPONS[m.weapon];
        const ammoCx = WEP_SLOT_X0 - 52;
        const ammoRatio = m.reloadTimer > 0 ? 1 - m.reloadTimer / wSpec.reloadSec : m.ammo[m.weapon] / wSpec.magSize;
        if (m.reloadTimer > 0) {
            UiIcons.drawReset(g, ammoCx, H - 48, 12, '#FACC15');
        } else {
            VfxDraw.drawText(
                g,
                m.overclockTimer > 0 ? '∞' : `${m.ammo[m.weapon]}`,
                ammoCx,
                H - 68,
                'bold 34px PingFang SC',
                m.overclockTimer > 0 ? '#FACC15' : m.ammo[m.weapon] <= Math.ceil(wSpec.magSize * 0.25) ? '#FCA5A5' : '#FFFFFF',
                '#050712',
                4
            );
        }
        UiKit.drawSegmentedBar(
            g,
            ammoCx - 34,
            H - 28,
            68,
            6,
            ammoRatio,
            ammoRatio,
            5,
            4,
            m.reloadTimer > 0 ? '#FACC15' : wSpec.accentColor,
            '#FFFFFF',
            '#0F172A'
        );

        // Active Weapon Tactical Branch Quick-Toggle Pill ([B] A/B/C) + Active Operator Tag!
        const activeBranch = m.getWeaponBranch(m.weapon);
        const brX = WEP_SLOT_X0 - 114;
        const brY = H - 102;
        UiKit.drawChamferPlate(g, brX, brY, 108, 24, {
            cutTL: 7,
            cutTR: 0,
            cutBR: 7,
            cutBL: 0,
            fill: activeBranch.slot === 'C' ? '#3B081B' : activeBranch.slot === 'B' ? '#1E113A' : '#080E1C',
            fillAlpha: 0.92,
            border: activeBranch.accentColor,
            borderW: activeBranch.slot !== 'A' ? 1.6 : 1.1,
            accentCol: activeBranch.accentColor,
            accentEdge: 'left',
        });
        VfxDraw.drawText(
            g,
            `[B] ${activeBranch.slot}·${locShort(locHud, AFPS_EN_MAP, activeBranch.id, activeBranch.shortTag)}`,
            brX + 56,
            brY + 5,
            'bold 10.5px PingFang SC',
            activeBranch.slot !== 'A' ? activeBranch.accentColor : '#CBD5E1',
            'transparent',
            0
        );

        // Compact Operator Identity Badge above bottom-left shield strip!
        const opSpec = m.getOperatorSpec();
        const opShort = this._commercialPrefs.locale === 'en' ? opSpec.nameEn : opSpec.name.split(' · ')[0];
        UiKit.drawChamferPlate(g, 64, H - 126, 152, 22, {
            cutTL: 6,
            cutTR: 0,
            cutBR: 6,
            cutBL: 0,
            fill: '#080E1C',
            fillAlpha: 0.86,
            border: opSpec.color,
            borderW: 1.2,
            accentCol: opSpec.color,
            accentEdge: 'left',
        });
        VfxDraw.drawText(
            g,
            m.forgeDamageBonus > 0 ? `${opShort} · +20%⚒` : opShort,
            142,
            H - 121,
            'bold 10.5px PingFang SC',
            opSpec.color,
            'transparent',
            0
        );
        // Equipped Stage 10 Tactical Relic Chips beside Operator badge!
        for (let ri = 0; ri < m.equippedRelics.length; ri++) {
            const rSpec = AFPS_RELICS.find((r) => r.id === m.equippedRelics[ri]);
            if (!rSpec) continue;
            const rx = 222 + ri * 128;
            UiKit.drawChamferPlate(g, rx, H - 126, 122, 22, {
                cutTL: 5,
                cutTR: 0,
                cutBR: 5,
                cutBL: 0,
                fill: '#080E1C',
                fillAlpha: 0.86,
                border: rSpec.color,
                borderW: 1.1,
                accentCol: rSpec.color,
                accentEdge: 'left',
            });
            VfxDraw.drawText(
                g,
                tLoc(this._commercialPrefs.locale, rSpec.nameZh, rSpec.nameEn),
                rx + 63,
                H - 121,
                'bold 10px PingFang SC',
                rSpec.color,
                'transparent',
                0
            );
        }

        // Floating world indicator over active 3D Weapon Overforge Anvil!
        if (m.forgeStation && !m.forgeStation.used) {
            const fs = m.forgeStation;
            const fp = Scene3DHelper.projectToVirtual(this._camera, this._vp, fs.x, fs.y + 2.35, fs.z);
            if (fp.visible && fp.x > 40 && fp.x < W - 40 && fp.y > 40 && fp.y < H - 40) {
                UiKit.drawChamferPlate(g, fp.x - 58, fp.y - 12, 116, 22, {
                    cutTL: 6,
                    cutTR: 6,
                    cutBR: 6,
                    cutBL: 6,
                    fill: '#230816',
                    fillAlpha: 0.9,
                    border: '#22D3EE',
                    borderW: 1.3,
                });
                VfxDraw.drawText(g, tLoc(locHud, '⚒ 锻造台 +20%·C', '⚒ FORGE +20%·C'), fp.x, fp.y - 7, 'bold 10.5px PingFang SC', '#67E8F9', 'transparent', 0);
            }
        }

        // Floating world indicator over active 3D Gravity Vortex Singularities!
        for (let vi = 0; vi < m.vortexes.length; vi++) {
            const vx = m.vortexes[vi];
            const vp = Scene3DHelper.projectToVirtual(this._camera, this._vp, vx.x, vx.y + 1.55, vx.z);
            if (vp.visible && vp.x > 40 && vp.x < W - 40 && vp.y > 40 && vp.y < H - 40) {
                UiKit.drawChamferPlate(g, vp.x - 46, vp.y - 12, 92, 22, {
                    cutTL: 6,
                    cutTR: 6,
                    cutBR: 6,
                    cutBL: 6,
                    fill: '#1E0B36',
                    fillAlpha: 0.88,
                    border: '#C084FC',
                    borderW: 1.3,
                });
                VfxDraw.drawText(g, tLoc(locHud, '🌀 引力奇点', '🌀 VORTEX'), vp.x, vp.y - 7, 'bold 10.5px PingFang SC', '#F3E8FF', 'transparent', 0);
            }
        }

        // 6 Spaced 45-Degree Chamfered Tactical Weapon Blades ([1..6]) with Branch A/B/C highlight!
        for (let i = 0; i < FPS_WEAPON_ORDER.length; i++) {
            const wid = FPS_WEAPON_ORDER[i];
            const sp = FPS_WEAPONS[wid];
            const bSlot = m.weaponBranches[wid] ?? 'A';
            const bSpec = FPS_WEAPON_BRANCHES[wid][bSlot];
            const active = m.weapon === wid;
            const col = bSlot !== 'A' ? bSpec.accentColor : sp.accentColor;
            const sx = WEP_SLOT_X0 + i * (WEP_SLOT_W + WEP_SLOT_GAP);
            const sy = WEP_SLOT_Y - (active ? 6 : 0);
            UiKit.drawChamferPlate(g, sx, sy, WEP_SLOT_W, WEP_SLOT_H, {
                cutTL: 8,
                cutTR: 0,
                cutBR: 8,
                cutBL: 0,
                fill: active ? '#122645' : '#080E1C',
                fillAlpha: active ? 0.92 : 0.72,
                border: active ? col : bSlot !== 'A' ? col : '#334155',
                borderW: active ? 2.0 : 1.1,
                accentCol: active || bSlot !== 'A' ? col : undefined,
                accentEdge: active ? 'bottom' : bSlot !== 'A' ? 'top' : 'none',
                brackets: active,
                bracketColor: col,
            });
            if (wid === 'rifle') {
                g.drawRect(sx + 8, sy + 21, 26, 5.2, col);
                g.drawRect(sx + 34, sy + 22, 7, 2.8, '#94A3B8');
                g.drawRect(sx + 18, sy + 26.5, 5.2, 8.5, '#64748B');
            } else if (wid === 'smg') {
                g.drawRect(sx + 11, sy + 19, 22, 5.8, col);
                g.drawRect(sx + 33, sy + 20.5, 6, 2.8, '#E9D5FF');
                g.drawRect(sx + 23, sy + 25, 4.5, 10.5, '#A855F7');
                g.drawRect(sx + 13, sy + 25, 5, 7.5, '#64748B');
            } else if (wid === 'shotgun') {
                g.drawRect(sx + 8, sy + 19, 29, 4.8, col);
                g.drawRect(sx + 12, sy + 25, 21, 3.6, '#94A3B8');
                g.drawRect(sx + 10, sy + 27, 8, 7.5, '#64748B');
            } else if (wid === 'sniper') {
                g.drawRect(sx + 6, sy + 22, 36, 4.0, col);
                g.drawRect(sx + 15, sy + 16, 13, 3.5, '#E0F2FE');
                g.drawRect(sx + 16, sy + 26.5, 4.8, 8.2, '#64748B');
            } else if (wid === 'launcher') {
                g.drawRect(sx + 6, sy + 19, 28, 6.0, col);
                g.drawCircle(sx + 21, sy + 26, 6.8, '#065F46', '#34D399', 1.5);
                g.drawRect(sx + 33, sy + 17.5, 4.5, 9, '#6EE7B7');
            } else {
                // Weapon #6: Arc Railgun twin electromagnetic rails + glowing violet core!
                g.drawRect(sx + 6, sy + 17, 30, 3.2, col);
                g.drawRect(sx + 6, sy + 23.5, 30, 3.2, col);
                g.drawRect(sx + 10, sy + 20.5, 16, 2.8, '#A855F7');
                g.drawRect(sx + 8, sy + 27, 6, 7.5, '#64748B');
            }
            VfxDraw.drawText(g, `${i + 1}`, sx + 11, sy + 3, 'bold 10px PingFang SC', active ? '#FFFFFF' : '#64748B', 'transparent', 0);
        }

        // 3 Hexagonal AAA Tactical Ability Pods ([Q] Stasis Drone, [G] Frag Grenade, [V] Fist/Parry)
        const tacs: Array<{ cx: number; key: string; ready: boolean; chargeRatio: number; col: string; fill: string; kind: 'drone' | 'grenade' | 'fist' }> = [
            { cx: TAC_Q_CX, key: 'Q', ready: m.droneCooldown <= 0, chargeRatio: 1 - Math.max(0, m.droneCooldown / 14.0), col: '#22D3EE', fill: '#083344', kind: 'drone' },
            { cx: TAC_G_CX, key: 'G', ready: m.grenadeCooldown <= 0, chargeRatio: 1 - Math.max(0, m.grenadeCooldown / 4.2), col: '#A3E635', fill: '#1A2E05', kind: 'grenade' },
            { cx: TAC_V_CX, key: 'V', ready: m.meleeCooldown <= 0, chargeRatio: 1 - Math.max(0, m.meleeCooldown / 0.65), col: '#3B82F6', fill: '#172554', kind: 'fist' },
        ];
        for (let i = 0; i < tacs.length; i++) {
            const tc = tacs[i];
            UiKit.drawTacticalPod(g, {
                cx: tc.cx,
                cy: TAC_CY,
                r: 20,
                shape: 'hex',
                fill: tc.fill,
                accentCol: tc.col,
                ready: tc.ready,
                chargeRatio: tc.chargeRatio,
                keyLabel: tc.key,
            });
            if (tc.kind === 'drone') {
                g.drawCircle(tc.cx, TAC_CY - 1, 5.2, tc.ready ? '#06B6D4' : '#334155', '#E0F2FE', 1.2);
                g.drawLine(tc.cx - 8.5, TAC_CY - 1, tc.cx + 8.5, TAC_CY - 1, tc.ready ? '#67E8F9' : '#475569', 1.6);
                g.drawLine(tc.cx, TAC_CY - 9.5, tc.cx, TAC_CY + 7.5, tc.ready ? '#67E8F9' : '#475569', 1.6);
            } else if (tc.kind === 'grenade') {
                g.drawCircle(tc.cx, TAC_CY + 1, 6.8, tc.ready ? '#65A30D' : '#334155', '#ECFCCB', 1.2);
                g.drawRect(tc.cx - 2.4, TAC_CY - 9, 4.8, 3.6, '#FACC15');
            } else {
                g.drawPath(tc.cx - 7.5, TAC_CY - 7, chamferPath(15, 13, 3, 3, 3, 3), { fillStyle: tc.ready ? '#2563EB' : '#334155' }, { strokeStyle: '#93C5FD', lineWidth: 1.2 });
            }
        }

        // 13. OMEGA Phase-2 Energy Tether Beams linking Boss -> Intact Shield Crystals + Holographic Warning!
        if (m.boss && m.boss.alive && m.boss.shielded) {
            const bPt = Scene3DHelper.projectToVirtual(this._camera, this._vp, m.boss.x, m.boss.y + 2.5, m.boss.z);
            const pulse = 0.65 + 0.35 * Math.sin(this._time * 12);
            for (let ci = 0; ci < m.shieldCores.length; ci++) {
                const cr = m.shieldCores[ci];
                if (!cr.alive || !cr.isBossCrystal) continue;
                const cPt = Scene3DHelper.projectToVirtual(this._camera, this._vp, cr.x, cr.y + 1.45, cr.z);
                if (bPt.visible && cPt.visible) {
                    VfxDraw.withAlpha(g, 0.38 * pulse, () => g.drawLine(bPt.x, bPt.y, cPt.x, cPt.y, '#38BDF8', 9));
                    VfxDraw.withAlpha(g, 0.92, () => g.drawLine(bPt.x, bPt.y, cPt.x, cPt.y, '#E0F2FE', 2.8));
                }
                if (cPt.visible && cPt.x > 30 && cPt.x < W - 30 && cPt.y > 40 && cPt.y < H - 40) {
                    const r = 14 + Math.sin(this._time * 9 + ci) * 2.5;
                    g.drawPoly(cPt.x, cPt.y, [0, -r, r, 0, 0, r, -r, 0], undefined, '#38BDF8', 2.4);
                    VfxDraw.drawText(g, tLoc(locHud, '击碎!', 'BREAK!'), cPt.x, cPt.y - r - 15, 'bold 11px PingFang SC', '#7DD3FC', '#050712', 2.5);
                }
            }
            if (this._bossPhase2AlertTimer > 0) {
                const a = Math.min(1, this._bossPhase2AlertTimer * 1.6);
                VfxDraw.withAlpha(g, a, () => {
                    UiKit.drawChamferPlate(g, W * 0.5 - 196, 114, 392, 28, {
                        cutTL: 8,
                        cutTR: 8,
                        cutBR: 8,
                        cutBL: 8,
                        fill: '#3B0812',
                        fillAlpha: 0.92,
                        border: '#38BDF8',
                        borderW: 1.5,
                        accentCol: '#FACC15',
                        accentEdge: 'left',
                    });
                    VfxDraw.drawText(
                        g,
                        tLoc(locHud, '⚠ OMEGA PHASE 2 · 击碎浮空护盾晶柱破盾!!', '⚠ OMEGA PHASE 2 · SHATTER AEGIS CRYSTALS!!'),
                        W * 0.5 + 4,
                        121,
                        'bold 12px PingFang SC',
                        '#FEF08A',
                        '#050712',
                        2
                    );
                });
            }
        }

        // 13b. Steam / TapTap Achievement Unlock Toast (non-blocking top-right notification!)
        if (this._achToast) {
            const toast = this._achToast;
            const slide = Math.min(1, toast.timer * 3, (3.4 - toast.timer) * 4 + 0.15);
            const tw = 248;
            const tx = W - tw - 18 + (1 - slide) * 40;
            const ty = 64;
            VfxDraw.withAlpha(g, Math.max(0.05, Math.min(1, slide)), () => {
                UiKit.drawChamferPlate(g, tx, ty, tw, 48, {
                    cutTL: 10,
                    cutTR: 0,
                    cutBR: 10,
                    cutBL: 0,
                    fill: '#0A1326',
                    fillAlpha: 0.94,
                    border: '#FACC15',
                    borderW: 1.6,
                    accentCol: toast.spec.color,
                    accentEdge: 'left',
                });
                UiIcons.drawCrown(g, tx + 26, ty + 24, 10, '#FACC15', '#422006');
                VfxDraw.drawText(
                    g,
                    `${tLoc(locHud, '成就解锁', 'UNLOCKED')} · ${locName(locHud, AFPS_EN_MAP, toast.spec.id, toast.spec.name)}`,
                    tx + 132,
                    ty + 8,
                    'bold 12px PingFang SC',
                    '#FEF08A',
                    'transparent',
                    0
                );
                VfxDraw.drawText(
                    g,
                    tLoc(locHud, `${toast.spec.desc}  +${toast.spec.rewardChips}`, `REWARD +${toast.spec.rewardChips} CHIPS`),
                    tx + 138,
                    ty + 26,
                    '10px PingFang SC',
                    '#CBD5E1',
                    'transparent',
                    0
                );
            });
        }

        // 13c. TapTap Mobile Touch Dual-Zone Overlay (ONLY visible when touch input detected!)
        if (this._touchMode && m.alive) {
            if (this._joyActive) {
                VfxDraw.withAlpha(g, 0.35, () => g.drawCircle(this._joyOriginX, this._joyOriginY, 54, '#080E1C', '#38BDF8', 2.2));
                VfxDraw.withAlpha(g, 0.78, () => g.drawCircle(this._joyCurX, this._joyCurY, 22, '#38BDF8', '#E0F2FE', 2));
            }
            VfxDraw.withAlpha(g, this._touchFireHeld ? 0.92 : 0.65, () => {
                g.drawCircle(W - 92, H - 188, 38, '#7F1D1D', '#F87171', 2.4);
                UiIcons.drawTarget(g, W - 92, H - 188, 14, '#FFFFFF');
                g.drawCircle(W - 180, H - 150, 28, '#0C3B5E', '#38BDF8', 2.0);
                UiIcons.drawGrappleHook(g, W - 180, H - 150, 11, '#E0F2FE');
                g.drawCircle(W - 180, H - 228, 26, '#1E293B', '#A855F7', 2.0);
                VfxDraw.drawText(g, tLoc(locHud, '跳', 'JMP'), W - 180, H - 236, 'bold 13px PingFang SC', '#F3E8FF', 'transparent', 0);
            });
        }

        // 14. Auto-Fading Minimal Keycap Strip (switches automatically for Gamepad!)
        if (this._firstHintTimer > 0 && m.alive && !this._touchMode) {
            const a = Math.min(0.76, this._firstHintTimer * 0.8);
            VfxDraw.withAlpha(g, a, () => {
                UiKit.drawChamferPlate(g, W * 0.5 - 144, H - 38, 288, 24, { cutTL: 6, cutTR: 6, cutBR: 0, cutBL: 0, fill: '#080E1C', fillAlpha: 0.78, border: '#334155' });
                if (this._gamepad.connected) {
                    VfxDraw.drawText(
                        g,
                        tLoc(locHud, 'LS 移动  ·  RS 瞄准  ·  RT 开火  ·  LB 钩索  ·  B 弹反', 'LS MOVE · RS AIM · RT FIRE · LB HOOK · B PARRY'),
                        W * 0.5,
                        H - 32,
                        'bold 10px PingFang SC',
                        '#7DD3FC',
                        'transparent',
                        0
                    );
                } else {
                    VfxDraw.drawText(g, 'WASD   ·   RMB', W * 0.5 - 66, H - 32, 'bold 11px PingFang SC', '#CBD5E1', 'transparent', 0);
                    UiIcons.drawGrappleHook(g, W * 0.5 - 4, H - 26, 6.5, '#38BDF8');
                    VfxDraw.drawText(g, '·   SHIFT', W * 0.5 + 48, H - 32, 'bold 11px PingFang SC', '#CBD5E1', 'transparent', 0);
                    UiIcons.drawHourglass(g, W * 0.5 + 94, H - 26, 6.5, '#7DD3FC');
                }
            });
        }

        if (!m.alive && m.mode === 'tdm') {
            VfxDraw.withAlpha(g, 0.52, () => g.drawRect(0, 0, W, H, '#7F1D1D'));
            VfxDraw.drawText(g, `${m.respawnTimer.toFixed(1)}s`, W * 0.5, H * 0.45, 'bold 42px PingFang SC', '#FFFFFF', '#090B12', 5);
        }

        this._ui.drawRipples(g);
    }

    /** Stage 11: Zero-Hijack Interactive 3-Step First-Run Micro-Tutorial Checklist (top-left compact card!) */
    private _drawOnboardingHud(g: Laya.Graphics): void {
        const ob = this._onboarding;
        const loc = this._commercialPrefs.locale;
        const alpha = ob.fadeOutTimer > 0 ? Math.min(1, ob.fadeOutTimer * 0.9) : 0.94;
        const px = 20;
        const py = this._settings.showFps ? 48 : 18;
        const pw = 276;
        const ph = 128;
        VfxDraw.withAlpha(g, alpha, () => {
            UiKit.drawChamferPlate(g, px, py, pw, ph, {
                cutTL: 10,
                cutTR: 0,
                cutBR: 10,
                cutBL: 0,
                fill: '#080E1C',
                fillAlpha: 0.88,
                border: ob.rewardClaimed ? '#4ADE80' : '#38BDF8',
                borderW: 1.4,
                accentCol: ob.rewardClaimed ? '#4ADE80' : '#38BDF8',
                accentEdge: 'left',
            });
            VfxDraw.drawText(
                g,
                tLoc(loc, `▸ 战术实训 ${ob.getDoneCount()}/3 (+60c)`, `▸ FIELD OPS ${ob.getDoneCount()}/3 (+60c)`),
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

    private _drawDpsTelemetryPanel(g: Laya.Graphics): void {
        const snap = this._model.dpsMeter.getSnapshot();
        const loc = this._commercialPrefs.locale;
        const px = 20;
        const py = 48;
        const pw = 226;
        const ph = 148;
        UiKit.drawChamferPlate(g, px, py, pw, ph, {
            cutTL: 10,
            cutTR: 0,
            cutBR: 12,
            cutBL: 0,
            fill: '#080E1C',
            fillAlpha: 0.88,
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

        // 24-Bar Neon Gradient Sparkline Waveform
        const chartX = px + 12;
        const chartY = py + 68;
        const chartW = pw - 24;
        const chartH = 48;
        g.drawRect(chartX, chartY, chartW, chartH, '#050A14', '#1E293B', 1);
        const bars = snap.sparkline;
        const barStep = chartW / bars.length;
        for (let i = 0; i < bars.length; i++) {
            const ratio = Math.min(1, bars[i] / Math.max(80, snap.maxBinDps));
            const bh = Math.max(2, Math.round(ratio * (chartH - 6)));
            const col = ratio > 0.78 ? '#F43F5E' : ratio > 0.45 ? '#FACC15' : '#22D3EE';
            g.drawRect(chartX + i * barStep + 1.5, chartY + chartH - 3 - bh, Math.max(3, barStep - 3), bh, col);
        }

        // Bottom Micro Metrics Row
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
            { id: 'rng_op', key: 'F1', label: tLoc(loc, `特工: ${op.name}`, `OP: ${op.nameEn}`), col: op.color, active: true },
            {
                id: 'rng_forge',
                key: 'F2',
                label: m.rangeOverforgeActive ? tLoc(loc, '超锻满配 · ON', 'OVERFORGE · ON') : tLoc(loc, '超锻满配 · OFF', 'OVERFORGE · OFF'),
                col: m.rangeOverforgeActive ? '#FACC15' : '#94A3B8',
                active: m.rangeOverforgeActive,
            },
            {
                id: 'rng_boss',
                key: 'F3',
                label: m.rangeBossMode ? tLoc(loc, '泰坦木桩 · ON', 'BOSS DUMMY · ON') : tLoc(loc, '召唤泰坦木桩', 'SPAWN BOSS DUMMY'),
                col: m.rangeBossMode ? '#F97316' : '#94A3B8',
                active: m.rangeBossMode,
            },
            { id: 'rng_reset', key: 'F4', label: tLoc(loc, '重置 DPS / 靶位', 'RESET DPS / DUMMIES'), col: '#38BDF8', active: false },
        ];
        for (let i = 0; i < items.length; i++) {
            const it = items[i];
            const y = 206 + i * 32;
            const hover = this._ui.hoverId === it.id;
            UiKit.drawChamferPlate(g, 20, y, 224, 26, {
                cutTL: 6,
                cutTR: 0,
                cutBR: 6,
                cutBL: 0,
                fill: hover ? '#172E54' : it.active ? '#0E1C36' : '#080E1C',
                fillAlpha: 0.88,
                border: hover ? '#FFFFFF' : it.col,
                borderW: 1.2,
                accentCol: it.col,
                accentEdge: 'left',
            });
            UiKit.drawTacticalKeycap(g, 42, y + 13, it.key, it.col);
            VfxDraw.drawText(g, it.label, 146, y + 6, 'bold 11px PingFang SC', hover ? '#FFFFFF' : it.col, 'transparent', 0);
        }
    }

    private _drawTopCenterBar(g: Laya.Graphics): void {
        const m = this._model;
        if (m.mode === 'range') {
            const loc = this._commercialPrefs.locale;
            UiKit.drawChamferPlate(g, W * 0.5 - 196, 8, 392, 42, {
                cutTL: 0,
                cutTR: 0,
                cutBR: 14,
                cutBL: 14,
                fill: '#080E1C',
                fillAlpha: 0.88,
                border: '#22D3EE',
                accentCol: '#22D3EE',
                accentEdge: 'top',
            });
            VfxDraw.drawText(
                g,
                tLoc(loc, '🎯 实战训练靶场  ·  [1-6] 全武器  ·  [B] A/B/C 分支', '🎯 FIRING RANGE  ·  [1-6] ALL WEAPONS  ·  [B] A/B/C'),
                W * 0.5,
                21,
                'bold 12.5px PingFang SC',
                '#67E8F9',
                'transparent',
                0
            );
            if (m.boss && m.boss.alive) {
                UiKit.drawBossBar(g, {
                    cx: W * 0.5,
                    y: 60,
                    w: 368,
                    title: `OMEGA-09 TARGET DUMMY  //  ${Math.round(m.boss.hp)} / ${m.boss.maxHp} HP`,
                    hpRatio: m.boss.hp / m.boss.maxHp,
                    phaseNotch: 0.5,
                    shielded: false,
                    stunned: false,
                    accentCol: '#F97316',
                });
            }
            return;
        }
        if (m.mode === 'gauntlet' || m.mode === 'daily_gauntlet') {
            const isDaily = m.mode === 'daily_gauntlet';
            const rem = m.getRemainingEnemies();
            UiKit.drawChamferPlate(g, W * 0.5 - 196, 10, 392, 44, {
                cutTL: 0,
                cutTR: 0,
                cutBR: 14,
                cutBL: 14,
                fill: '#080E1C',
                fillAlpha: 0.84,
                border: isDaily ? '#F59E0B' : '#FACC15',
                accentCol: isDaily ? '#F59E0B' : '#FACC15',
                accentEdge: 'top',
            });
            UiIcons.drawClock(g, W * 0.5 - 160, 32, 9, isDaily ? '#F59E0B' : '#FACC15');
            VfxDraw.drawText(g, `${m.gauntletElapsedSec.toFixed(2)}s`, W * 0.5 - 92, 19, 'bold 23px PingFang SC', '#FEF08A', '#050712', 3);
            if (rem > 0) {
                UiIcons.drawTarget(g, W * 0.5 + 14, 32, 8.5, '#F87171');
                VfxDraw.drawText(g, `${rem}/${m.bots.length}`, W * 0.5 + 58, 22, 'bold 18px PingFang SC', '#FCA5A5', '#050712', 2);
            } else {
                UiIcons.drawFlag(g, W * 0.5 + 18, 32, 9, '#4ADE80');
                VfxDraw.drawText(g, 'GO!', W * 0.5 + 60, 21, 'bold 19px PingFang SC', '#4ADE80', '#050712', 2);
            }
            if (isDaily) {
                VfxDraw.drawText(g, '✦ DAILY', W * 0.5 + 144, 24, 'bold 13px PingFang SC', '#FDE047', '#050712', 2);
            } else {
                UiKit.drawTacticalKeycap(g, W * 0.5 + 154, 32, 'T', '#FACC15');
            }
            // Live Split Delta Pill vs PB / GOLD PAR Ghost!
            if (this._settings.ghostEnabled && this._ghostPlayer.run) {
                const delta = this._ghostPlayer.computeDeltaSec(m.gauntletElapsedSec, m.pz);
                if (delta !== null) {
                    const ahead = delta <= 0;
                    const dCol = ahead ? '#4ADE80' : '#FB7185';
                    const dStr = `${delta > 0 ? '+' : ''}${delta.toFixed(2)}s`;
                    UiKit.drawChamferPlate(g, W * 0.5 - 108, 60, 216, 24, {
                        cutTL: 6,
                        cutTR: 6,
                        cutBR: 6,
                        cutBL: 6,
                        fill: '#081122',
                        fillAlpha: 0.88,
                        border: dCol,
                        borderW: 1.3,
                        accentCol: '#22D3EE',
                        accentEdge: 'left',
                    });
                    VfxDraw.drawText(
                        g,
                        `${dStr}  VS ${this._ghostPlayer.run.label}`,
                        W * 0.5 + 4,
                        65,
                        'bold 12px PingFang SC',
                        dCol,
                        'transparent',
                        0
                    );
                }
            }
            return;
        }

        if (m.mode === 'roguelite' || m.mode === 'endless' || m.mode === 'weekly_cup' || m.mode === 'custom') {
            const isCustom = m.mode === 'custom';
            const isWeekly = m.mode === 'weekly_cup' && Boolean(m.weeklyCup);
            const isEndless = m.mode === 'endless' || isWeekly || isCustom;
            const ed = m.endlessDifficulty;
            const rem = m.getRemainingEnemies();
            const accent = isCustom ? '#22D3EE' : isWeekly && m.weeklyCup ? m.weeklyCup.accentColor : isEndless && ed ? ed.color : '#38BDF8';
            // Sci-Fi Helmet Visor Bar (Flat top flush against viewport edge, chamfered bottom!)
            UiKit.drawChamferPlate(g, W * 0.5 - 190, 8, 380, 44, {
                cutTL: 0,
                cutTR: 0,
                cutBR: 16,
                cutBL: 16,
                fill: '#080E1C',
                fillAlpha: 0.84,
                border: isEndless ? accent : '#334155',
                accentCol: accent,
                accentEdge: 'top',
            });
            if (isCustom) {
                VfxDraw.drawText(g, `⚙ F${m.endlessFloor}`, W * 0.5 - 144, 20, 'bold 17px PingFang SC', '#67E8F9', '#050712', 2.5);
                VfxDraw.drawText(g, 'SANDBOX', W * 0.5 - 82, 22, 'bold 11px PingFang SC', '#38BDF8', 'transparent', 0);
            } else if (isWeekly && m.weeklyCup) {
                const medalInfo = formatWeeklyMedalLabel(m.weeklyMedal, this._commercialPrefs.locale);
                VfxDraw.drawText(g, `🏆 F${m.endlessFloor}`, W * 0.5 - 144, 20, 'bold 17px PingFang SC', accent, '#050712', 2.5);
                VfxDraw.drawText(g, medalInfo.label, W * 0.5 - 82, 22, 'bold 12px PingFang SC', medalInfo.color, 'transparent', 0);
            } else if (isEndless && ed) {
                // Endless Floor Crest + 4-Pip Difficulty Diamonds
                VfxDraw.drawText(g, `∞F${m.endlessFloor}`, W * 0.5 - 144, 20, 'bold 19px PingFang SC', accent, '#050712', 2.5);
                for (let k = 0; k < 4; k++) {
                    const col = k < ed.tier ? accent : '#1E293B';
                    g.drawPoly(W * 0.5 - 98 + k * 12, 30, [0, -4.5, 4.5, 0, 0, 4.5, -4.5, 0], col, k < ed.tier ? '#FFFFFF' : '#475569', 0.9);
                }
            } else {
                // 6 Slanted Room Progress Chevron Cells!
                for (let k = 0; k < AFPS_ROGUELITE_STAGES.length; k++) {
                    const col = k < m.stageIndex ? '#4ADE80' : k === m.stageIndex ? '#38BDF8' : '#1E293B';
                    g.drawPath(W * 0.5 - 158 + k * 16, 25, skewPlatePath(12, 10, 4), { fillStyle: col });
                }
            }
            // Thin vertical hairline dividers
            VfxDraw.withAlpha(g, 0.35, () => {
                g.drawLine(W * 0.5 - 48, 17, W * 0.5 - 48, 43, '#64748B', 1);
                g.drawLine(W * 0.5 + 58, 17, W * 0.5 + 58, 43, '#64748B', 1);
            });
            if (isWeekly) {
                VfxDraw.drawText(g, `${m.weeklyScore}`, W * 0.5 + 5, 19, 'bold 22px PingFang SC', '#FACC15', '#050712', 2.5);
            } else {
                const mins = Math.floor(m.timeLeft / 60);
                const secs = Math.floor(m.timeLeft % 60);
                VfxDraw.drawText(g, `${mins}:${String(secs).padStart(2, '0')}`, W * 0.5 + 5, 19, 'bold 23px PingFang SC', '#FFFFFF', '#050712', 2.5);
            }
            if (m.objectiveType === 'cores' && m.getRemainingCores() > 0) {
                const cRem = m.getRemainingCores();
                g.drawPoly(W * 0.5 + 96, 30, [0, -8, 7, 0, 0, 8, -7, 0], '#C084FC', '#FFFFFF', 1.4);
                VfxDraw.drawText(g, `${cRem}`, W * 0.5 + 126, 20, 'bold 20px PingFang SC', '#E9D5FF', '#050712', 2.5);
            } else if (m.objectiveType === 'hack' && m.hackZone) {
                const pct = Math.round(m.hackZone.progress * 100);
                UiIcons.drawBolt(g, W * 0.5 + 90, 30, 8, m.hackZone.inside ? '#4ADE80' : '#38BDF8');
                VfxDraw.drawText(g, `${pct}%`, W * 0.5 + 128, 21, 'bold 18px PingFang SC', m.hackZone.inside ? '#86EFAC' : '#7DD3FC', '#050712', 2.5);
            } else {
                UiIcons.drawTarget(g, W * 0.5 + 96, 30, 8.5, '#F87171');
                VfxDraw.drawText(g, `${rem}`, W * 0.5 + 126, 20, 'bold 20px PingFang SC', '#FCA5A5', '#050712', 2.5);
            }

            // Sleek Hack Zone Segmented Bar OR Monumental AAA OMEGA-09 Boss Bar!
            let nextSubY = 72;
            if (m.objectiveType === 'hack' && m.hackZone && !m.hackZone.completed) {
                const hz = m.hackZone;
                UiKit.drawChamferPlate(g, W * 0.5 - 128, 60, 256, 18, {
                    cutTL: 6,
                    cutTR: 6,
                    cutBR: 6,
                    cutBL: 6,
                    fill: '#080E1C',
                    fillAlpha: 0.84,
                    border: hz.inside ? '#4ADE80' : '#38BDF8',
                });
                UiKit.drawSegmentedBar(
                    g,
                    W * 0.5 - 118,
                    65,
                    236,
                    8,
                    hz.progress,
                    hz.progress,
                    10,
                    4,
                    hz.inside ? '#4ADE80' : '#38BDF8',
                    '#FFFFFF',
                    '#111C32'
                );
                nextSubY = 96;
            } else if (m.boss && m.boss.alive) {
                const boss = m.boss;
                const bCode =
                    boss.variant === 'valkyrie'
                        ? 'VALKYRIE-07 AERIAL TITAN'
                        : boss.variant === 'inferno'
                          ? 'INFERNO-X MOLTEN TITAN'
                          : boss.variant === 'mirage'
                            ? 'MIRAGE-ZERO CRYO SOVEREIGN'
                            : 'OMEGA-09 TITAN MECH';
                const bAccent =
                    boss.variant === 'valkyrie'
                        ? '#A855F7'
                        : boss.variant === 'inferno'
                          ? '#F97316'
                          : boss.variant === 'mirage'
                            ? '#67E8F9'
                            : '#EF4444';
                UiKit.drawBossBar(g, {
                    cx: W * 0.5,
                    y: 62,
                    w: 388,
                    title: boss.shielded ? `${bCode}  //  AEGIS LOCKED` : `${bCode}  //  PHASE ${boss.phase}`,
                    hpRatio: boss.hp / boss.maxHp,
                    phaseNotch: 0.55,
                    shielded: boss.shielded,
                    stunned: boss.staggerTimer > 0,
                    accentCol: bAccent,
                });
                nextSubY = 114;
            }

            // Active Mod Tactical Hex Micro-Medallions + Custom / Weekly Cup / Endless Mutator Ribbons!
            if (isCustom && m.customCode) {
                UiKit.drawChamferPlate(g, W * 0.5 - 146, nextSubY - 11, 292, 22, {
                    cutTL: 6,
                    cutTR: 6,
                    cutBR: 6,
                    cutBL: 6,
                    fill: '#080E1C',
                    fillAlpha: 0.9,
                    border: '#22D3EE',
                    borderW: 1.3,
                });
                VfxDraw.drawText(g, `⚙ CODE: ${m.customCode}`, W * 0.5, nextSubY - 6, 'bold 11px PingFang SC', '#67E8F9', 'transparent', 0);
                nextSubY += 24;
            } else if (isWeekly && m.weeklyCup) {
                const locW = this._commercialPrefs.locale;
                const cupTitle = `${m.weeklyWeekKey} · ${tLoc(locW, m.weeklyCup.nameZh, m.weeklyCup.nameEn)} · ${tLoc(locW, m.weeklyCup.badgeZh, m.weeklyCup.badgeEn)}`;
                UiKit.drawChamferPlate(g, W * 0.5 - 166, nextSubY - 11, 332, 22, {
                    cutTL: 6,
                    cutTR: 6,
                    cutBR: 6,
                    cutBL: 6,
                    fill: '#080E1C',
                    fillAlpha: 0.9,
                    border: m.weeklyCup.accentColor,
                    borderW: 1.3,
                });
                VfxDraw.drawText(g, cupTitle, W * 0.5, nextSubY - 6, 'bold 11px PingFang SC', m.weeklyCup.accentColor, 'transparent', 0);
                nextSubY += 24;
            } else if (isEndless && ed) {
                const mut = AFPS_MUTATORS[m.activeMutator];
                const badgeTxt = m.activeMutator !== 'none' ? `${ed.label} · ${mut.name}` : ed.label;
                UiKit.drawChamferPlate(g, W * 0.5 - 106, nextSubY - 11, 212, 22, {
                    cutTL: 6,
                    cutTR: 6,
                    cutBR: 6,
                    cutBL: 6,
                    fill: '#080E1C',
                    fillAlpha: 0.88,
                    border: m.activeMutator !== 'none' ? mut.color : ed.color,
                    borderW: 1.2,
                });
                VfxDraw.drawText(g, badgeTxt, W * 0.5, nextSubY - 6, 'bold 11.5px PingFang SC', m.activeMutator !== 'none' ? mut.color : ed.color, 'transparent', 0);
                nextSubY += 24;
            }
            const activeSyns = m.getActiveSynergies();
            if (activeSyns.length > 0) {
                const sw = 104;
                const gap = 8;
                const totalSw = activeSyns.length * sw + (activeSyns.length - 1) * gap;
                let sx = W * 0.5 - totalSw * 0.5;
                for (let i = 0; i < activeSyns.length; i++) {
                    const syn = activeSyns[i];
                    UiKit.drawChamferPlate(g, sx, nextSubY - 10, sw, 20, {
                        cutTL: 5,
                        cutTR: 0,
                        cutBR: 5,
                        cutBL: 0,
                        fill: '#1E1B4B',
                        fillAlpha: 0.9,
                        border: syn.color,
                        borderW: 1.2,
                        accentCol: syn.color,
                        accentEdge: 'left',
                    });
                    VfxDraw.drawText(g, `✦ ${syn.name}`, sx + sw * 0.5 + 2, nextSubY - 6, 'bold 10.5px PingFang SC', '#FEF08A', 'transparent', 0);
                    sx += sw + gap;
                }
                nextSubY += 24;
            }
            const activeMods = Object.entries(m.modStacks).filter(([, v]) => (v ?? 0) > 0) as Array<[AfpsModId, number]>;
            if (activeMods.length > 0) {
                const step = 30;
                const totalW = (activeMods.length - 1) * step;
                let mx = W * 0.5 - totalW * 0.5;
                for (let i = 0; i < activeMods.length; i++) {
                    const [id, st] = activeMods[i];
                    const spec = AFPS_MODS.find((s) => s.id === id);
                    if (!spec) continue;
                    VfxDraw.withAlpha(g, 0.82, () => {
                        g.drawPoly(0, 0, hexPoly(mx, nextSubY, 12), '#080E1C', spec.color, 1.5);
                    });
                    this._drawArchetypeIcon(g, mx, nextSubY, spec.archetype, spec.color, 6.0);
                    if (st > 1) {
                        VfxDraw.drawText(g, `${st}`, mx + 10, nextSubY - 2, 'bold 9px PingFang SC', '#FEF08A', '#050712', 2);
                    }
                    mx += step;
                }
                nextSubY += 22;
            }
            // Stage 12: Live Ghost Rival Split Delta Pill under top bar (when racing a 3D Holographic Ghost!)
            if (this._ghostActivePos.active && this._socialGhostLabel && this._socialGhostDelta !== null) {
                const delta = this._socialGhostDelta;
                const ahead = delta <= 0;
                const dCol = ahead ? '#4ADE80' : '#FB7185';
                const dStr = `${delta > 0 ? '+' : ''}${delta.toFixed(2)}s`;
                const locSp = this._commercialPrefs.locale;
                const tagState = ahead ? tLoc(locSp, '领先', 'AHEAD') : tLoc(locSp, '落后', 'BEHIND');
                UiKit.drawChamferPlate(g, W * 0.5 - 122, nextSubY - 6, 244, 22, {
                    cutTL: 6,
                    cutTR: 0,
                    cutBR: 6,
                    cutBL: 0,
                    fill: '#081122',
                    fillAlpha: 0.88,
                    border: dCol,
                    borderW: 1.25,
                    accentCol: '#22D3EE',
                    accentEdge: 'left',
                });
                VfxDraw.drawText(
                    g,
                    `◈ ${this._socialGhostLabel}  ${dStr} ${tagState}`,
                    W * 0.5 + 3,
                    nextSubY - 2,
                    'bold 11px PingFang SC',
                    dCol,
                    'transparent',
                    0
                );
            }
            return;
        }

        // Classic 3v3 Chamfered Visor Scoreboard
        const sbW = 468;
        const sbX = W * 0.5 - sbW * 0.5;
        UiKit.drawChamferPlate(g, sbX, 8, sbW, 50, {
            cutTL: 0,
            cutTR: 0,
            cutBR: 16,
            cutBL: 16,
            fill: '#080E1C',
            fillAlpha: 0.82,
            border: '#334155',
            accentCol: '#38BDF8',
            accentEdge: 'top',
        });
        const blueAlive = [m.alive, ...m.bots.filter((b) => b.team === 'blue').map((b) => b.alive)];
        for (let i = 0; i < 3; i++) {
            this._drawGlossyFighterBust(g, sbX + 36 + i * 44, 34, 'blue', blueAlive[i], i + 1);
        }
        VfxDraw.drawText(g, `${m.blueScore}`, W * 0.5 - 64, 17, 'bold 30px PingFang SC', '#60A5FA', '#090B12', 3);
        const mins = Math.floor(m.timeLeft / 60);
        const secs = Math.floor(m.timeLeft % 60);
        VfxDraw.drawText(g, `${mins}:${String(secs).padStart(2, '0')}`, W * 0.5, 21, 'bold 22px PingFang SC', '#FFFFFF', '#090B12', 2.5);
        VfxDraw.drawText(g, `${m.redScore}`, W * 0.5 + 64, 17, 'bold 30px PingFang SC', '#F87171', '#090B12', 3);
        const redAlive = m.bots.filter((b) => b.team === 'red').map((b) => b.alive);
        for (let i = 0; i < 3; i++) {
            this._drawGlossyFighterBust(g, sbX + sbW - 124 + i * 44, 34, 'red', redAlive[i], i + 1);
        }
    }

    private _drawTitleModal(g: Laya.Graphics): void {
        const p = this._profile;
        const fade = Math.min(1, this._modalAnim * 2.2);

        // Seamless multi-strip feathered cinema vignette (75%+ live 3D arena preserved!)
        for (let k = 0; k < 12; k++) {
            const t = 1 - k / 12;
            const aTop = t * t * 0.44 * fade;
            const aBot = t * t * 0.58 * fade;
            VfxDraw.withAlpha(g, aTop, () => g.drawRect(0, k * 10, W, 10.5, '#070E1E'));
            VfxDraw.withAlpha(g, aBot, () => g.drawRect(0, H - (k + 1) * 13, W, 13.5, '#070E1E'));
        }

        // Top-Left AAA Architectural Title Block (Titanfall 2 / Overwatch 2 slash rail!)
        g.drawRect(44, 26, 4.5, 36, '#38BDF8');
        VfxDraw.drawText(g, 'ARENA GRAPPLE', 184, 25, 'bold 29px PingFang SC', '#FFFFFF', '#09142B', 4);
        g.drawPath(320, 29, skewPlatePath(44, 24, 6), { fillStyle: '#0284C7' }, { strokeStyle: '#7DD3FC', lineWidth: 1.4 });
        VfxDraw.drawText(g, '3D', 342, 33, 'bold 13px PingFang SC', '#FFFFFF', 'transparent', 0);

        // Top-Right Chamfered Tactical Telemetry Strip (ZERO rounded bubbles!)
        const chipY = 24;
        UiKit.drawChamferPlate(g, W - 158, chipY, 116, 34, { cutTL: 9, cutTR: 0, cutBR: 9, cutBL: 0, fill: '#080E1C', fillAlpha: 0.84, border: '#FACC15', accentCol: '#FACC15', accentEdge: 'left' });
        UiIcons.drawCoin(g, W - 134, chipY + 17, 9.0);
        VfxDraw.drawText(g, `${p.arenaChips}`, W - 88, chipY + 7, 'bold 17px PingFang SC', '#FEF08A', '#050712', 2);

        UiKit.drawChamferPlate(g, W - 266, chipY, 96, 34, { cutTL: 9, cutTR: 0, cutBR: 9, cutBL: 0, fill: '#080E1C', fillAlpha: 0.84, border: '#38BDF8', accentCol: '#38BDF8', accentEdge: 'left' });
        UiIcons.drawFlag(g, W - 242, chipY + 17, 8.5, '#38BDF8');
        VfxDraw.drawText(g, `${p.bestRogueliteStage}/6`, W - 204, chipY + 7, 'bold 16px PingFang SC', '#E0F2FE', '#050712', 2);

        UiKit.drawChamferPlate(g, W - 364, chipY, 86, 34, { cutTL: 9, cutTR: 0, cutBR: 9, cutBL: 0, fill: '#080E1C', fillAlpha: 0.84, border: '#F472B6', accentCol: '#F472B6', accentEdge: 'left' });
        UiIcons.drawCrown(g, W - 340, chipY + 17, 8.2, '#F472B6', '#050712');
        VfxDraw.drawText(g, p.bestStyleRank, W - 306, chipY + 7, 'bold 17px PingFang SC', '#FBCFE8', '#050712', 2);

        // Stage 12: Clickable S1 Season Pass Pill (top-right left of Style Rank) + Equipped Season Title!
        const spTitle = this._getSeasonState();
        const stInfo = getSeasonTier(spTitle.xp);
        const unclaimedSp = getUnclaimedSeasonCount('afps', spTitle);
        UiKit.drawChamferPlate(g, W - 494, chipY, 118, 34, {
            cutTL: 9,
            cutTR: 0,
            cutBR: 9,
            cutBL: 0,
            fill: '#080E1C',
            fillAlpha: 0.86,
            border: unclaimedSp > 0 ? '#FACC15' : '#22D3EE',
            borderW: unclaimedSp > 0 ? 1.6 : 1.2,
            accentCol: '#22D3EE',
            accentEdge: 'left',
        });
        VfxDraw.drawText(g, `S1 · LV.${stInfo.tier}`, W - 434, chipY + 8, 'bold 14px PingFang SC', '#E0F2FE', '#050712', 2);
        if (unclaimedSp > 0) {
            g.drawCircle(W - 384, chipY + 9, 5.5, '#FACC15', '#09142B', 1.4);
            VfxDraw.drawText(g, `${unclaimedSp}`, W - 384, chipY + 3, 'bold 8.5px PingFang SC', '#09142B', 'transparent', 0);
        }
        if (spTitle.equippedTitleId && spTitle.equippedTitleId !== 'none') {
            const tSpec = getSeasonTitleSpec(spTitle.equippedTitleId);
            const tLabel = getSeasonTitleLabel(this._commercialPrefs.locale, spTitle.equippedTitleId);
            VfxDraw.drawText(g, `✦ ${tLabel}`, 144, 62, 'bold 11.5px PingFang SC', tSpec.color, '#050712', 2);
        }

        // Bottom AAA Chamfered Command Rail (7 Mode Blades: Campaign / Endless / Weekly Cup / Firing Range / Daily / Trial / 3v3!)
        const loc = this._commercialPrefs.locale;
        const wkPreview = getAfpsWeeklyCup();
        if (!this._armoryOpen && (this._selectedMode === 'weekly_cup' || this._selectedMode === 'range')) {
            const isWk = this._selectedMode === 'weekly_cup';
            const stripCol = isWk ? wkPreview.cup.accentColor : '#22D3EE';
            UiKit.drawChamferPlate(g, W * 0.5 - 290, H - 154, 580, 42, {
                cutTL: 10,
                cutTR: 0,
                cutBR: 10,
                cutBL: 0,
                fill: '#080E1C',
                fillAlpha: 0.9,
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
                    H - 148,
                    'bold 12.5px PingFang SC',
                    stripCol,
                    'transparent',
                    0
                );
                VfxDraw.drawText(
                    g,
                    tLoc(loc, wkPreview.cup.rulesZh, wkPreview.cup.rulesEn),
                    W * 0.5,
                    H - 130,
                    '11px PingFang SC',
                    '#E2E8F0',
                    'transparent',
                    0
                );
            } else {
                VfxDraw.drawText(
                    g,
                    tLoc(loc, '🎯 实战训练靶场 · 24 柱实时 DPS 波形遥测 + TTK 计时', '🎯 TACTICAL FIRING RANGE · LIVE 24-BAR DPS + TTK TELEMETRY'),
                    W * 0.5,
                    H - 148,
                    'bold 12.5px PingFang SC',
                    '#67E8F9',
                    'transparent',
                    0
                );
                VfxDraw.drawText(
                    g,
                    tLoc(loc, '全 6 武器 · 18 分支 [B] · 4 特工 [F1] · 超锻构筑 [F2] · 2200 HP 泰坦木桩 [F3] 零停顿热切', 'ALL 6 WEAPONS · 18 BRANCHES [B] · 4 OPS [F1] · OVERFORGE [F2] · BOSS DUMMY [F3]'),
                    W * 0.5,
                    H - 130,
                    '11px PingFang SC',
                    '#E2E8F0',
                    'transparent',
                    0
                );
            }
        }
        const modeCards: Array<{ id: ArenaGameMode; label: string; col: string }> = [
            { id: 'roguelite', label: tLoc(loc, '闯关', 'RUN'), col: '#38BDF8' },
            { id: 'endless', label: tLoc(loc, '∞无限塔', '∞TOWER'), col: '#A855F7' },
            { id: 'weekly_cup', label: tLoc(loc, '周赛杯', 'WEEKLY'), col: wkPreview.cup.accentColor },
            { id: 'range', label: tLoc(loc, '靶场', 'RANGE'), col: '#22D3EE' },
            { id: 'daily_gauntlet', label: tLoc(loc, '每日', 'DAILY'), col: '#F59E0B' },
            { id: 'gauntlet', label: tLoc(loc, '试炼', 'TRIAL'), col: '#FACC15' },
            { id: 'tdm', label: '3v3', col: '#F87171' },
        ];
        for (let i = 0; i < modeCards.length; i++) {
            const mc = modeCards[i];
            const active = this._selectedMode === mc.id;
            const x = 56 + i * 104;
            const btn = UiKit.drawChamferButton(g, {
                x,
                y: H - 98,
                w: 98,
                h: 58,
                cut: 10,
                fill: active ? (mc.id === 'endless' ? '#2E1065' : mc.id === 'weekly_cup' ? '#3B0764' : '#122B4E') : '#080E1C',
                border: active ? mc.col : '#334155',
                accentCol: active ? mc.col : undefined,
                glowCol: active ? mc.col : undefined,
                active,
                spring: this._ui.getSpring(`mode_${mc.id}`),
            });
            const icCol = active ? mc.col : '#94A3B8';
            if (mc.id === 'roguelite') UiIcons.drawGrappleHook(g, btn.cx - 26, btn.cy, 8.5, icCol);
            else if (mc.id === 'endless') UiIcons.drawBolt(g, btn.cx - 31, btn.cy, 8.5, icCol);
            else if (mc.id === 'weekly_cup') UiIcons.drawCrown(g, btn.cx - 29, btn.cy, 8.2, icCol, '#050712');
            else if (mc.id === 'range') UiIcons.drawTarget(g, btn.cx - 25, btn.cy, 8.5, icCol);
            else if (mc.id === 'daily_gauntlet') UiIcons.drawStar(g, btn.cx - 25, btn.cy, 8.5, true, '#050712', icCol);
            else if (mc.id === 'gauntlet') UiIcons.drawClock(g, btn.cx - 25, btn.cy, 8.5, icCol);
            else UiIcons.drawCrosshair(g, btn.cx - 24, btn.cy, 8.5, icCol);
            VfxDraw.drawText(
                g,
                mc.label,
                btn.cx + (mc.id === 'endless' || mc.id === 'weekly_cup' ? 11 : 13),
                btn.cy - 8,
                mc.id === 'endless' || mc.id === 'weekly_cup' ? 'bold 13.5px PingFang SC' : 'bold 14.5px PingFang SC',
                active ? '#FFFFFF' : '#CBD5E1',
                'transparent',
                0
            );
        }

        // Hero Angled Chamfered DEPLOY Button!
        const endMode = this._selectedMode === 'endless' || this._selectedMode === 'weekly_cup';
        const playBtn = UiKit.drawChamferButton(g, {
            x: 796,
            y: H - 101,
            w: 158,
            h: 64,
            cut: 15,
            fill: endMode ? '#7C3AED' : this._selectedMode === 'range' ? '#0E7490' : '#1D4ED8',
            border: endMode ? '#E9D5FF' : '#7DD3FC',
            accentCol: endMode ? '#C084FC' : '#38BDF8',
            glowCol: endMode ? '#A855F7' : '#38BDF8',
            active: true,
            spring: this._ui.getSpring('start_btn'),
        });
        UiIcons.drawPlay(g, playBtn.cx + 4, playBtn.cy, 18 * playBtn.scale, '#FFFFFF', endMode ? '#3B0764' : '#0C4A6E');

        // Octagonal Armory Upgrade Toggle Pod
        const canAfford = this._canAffordAnyUpgrade();
        const armSp = this._ui.getSpring('armory_btn');
        const armSc = 1 + armSp.hoverT * 0.06 - armSp.pressT * 0.06;
        const armR = 30 * armSc;
        if (canAfford && !this._armoryOpen) {
            const pulse = 0.5 + 0.5 * Math.sin(this._time * 4.5);
            VfxDraw.withAlpha(g, 0.14 + pulse * 0.16, () => {
                g.drawPoly(0, 0, octaPoly(1008, H - 69, armR + 5 + pulse * 2), '#FACC15');
            });
        }
        g.drawPoly(0, 0, octaPoly(1008, H - 69, armR), this._armoryOpen ? '#17345A' : '#0A1224', canAfford ? '#FACC15' : '#475569', 2.4);
        UiIcons.drawWrench(g, 1008, H - 69, 13.5 * armSc, canAfford ? '#FDE047' : '#CBD5E1');
        if (canAfford && !this._armoryOpen) {
            g.drawPoly(1030, H - 90, [0, -6, 6, 0, 0, 6, -6, 0], '#FACC15', '#090B12', 1.6);
        }

        if (this._armoryOpen) {
            this._drawArmoryDrawer(g);
        }
    }

    private _drawArmoryDrawer(g: Laya.Graphics): void {
        const p = this._profile;
        const s = easeOutBack(this._armoryAnim);
        VfxDraw.withAlpha(g, 0.62 * Math.min(1, this._armoryAnim * 2), () => g.drawRect(0, 0, W, H, '#050A16'));
        g.save();
        g.translate(W * 0.5 * (1 - s), H * 0.5 * (1 - s));
        g.scale(s, s);
        UiKit.drawChamferPlate(g, 250, 184, 780, 332, {
            cutTL: 20,
            cutTR: 0,
            cutBR: 20,
            cutBL: 0,
            fill: '#080F1E',
            fillAlpha: 0.94,
            border: '#38BDF8',
            borderW: 2.0,
            accentCol: '#38BDF8',
            accentEdge: 'top',
            brackets: true,
        });

        // Clean Header: Icon + Title + 9 Compact Tabs (强化/干员/芯片/分支/图鉴/沙盒/涂装/榜单/设置) + Coins + Close
        const loc = this._commercialPrefs.locale;
        UiIcons.drawWrench(g, 276, 216, 11.5, '#FACC15');
        VfxDraw.drawText(g, tLoc(loc, '军械库', 'BASE'), 322, 207, 'bold 17px PingFang SC', '#FFFFFF', '#050712', 3);

        const unlockedAchCount = Array.isArray(p.achievements) ? p.achievements.length : 0;
        const tabs: Array<{
            id: 'upgrades' | 'operators' | 'relics' | 'branches' | 'pass' | 'codex' | 'custom' | 'skins' | 'ranks' | 'settings';
            label: string;
            x: number;
            w: number;
            col: string;
        }> = [
            { id: 'upgrades', label: tLoc(loc, '强化', 'UPG'), x: 354, w: 48, col: '#38BDF8' },
            { id: 'operators', label: tLoc(loc, '干员', 'OPS'), x: 405, w: 48, col: '#F97316' },
            { id: 'relics', label: tLoc(loc, '芯片', 'CHP'), x: 456, w: 48, col: '#67E8F9' },
            { id: 'branches', label: tLoc(loc, '分支', 'MOD'), x: 507, w: 48, col: '#22D3EE' },
            { id: 'pass', label: tLoc(loc, '战令', 'S1'), x: 558, w: 48, col: '#FACC15' },
            { id: 'codex', label: tLoc(loc, '图鉴', 'DEX'), x: 609, w: 48, col: '#F43F5E' },
            { id: 'custom', label: tLoc(loc, '沙盒', 'LAB'), x: 660, w: 48, col: '#38BDF8' },
            { id: 'skins', label: tLoc(loc, '涂装', 'SKN'), x: 711, w: 48, col: '#C084FC' },
            { id: 'ranks', label: tLoc(loc, '榜单', 'RNK'), x: 762, w: 48, col: '#FACC15' },
            { id: 'settings', label: tLoc(loc, '设置', 'SET'), x: 813, w: 48, col: '#4ADE80' },
        ];
        const unclaimedPass = getUnclaimedSeasonCount('afps', this._getSeasonState());
        for (let ti = 0; ti < tabs.length; ti++) {
            const tb = tabs[ti];
            const active = this._armoryTab === tb.id;
            UiKit.drawChamferPlate(g, tb.x, 202, tb.w, 28, {
                cutTL: 6,
                cutTR: 0,
                cutBR: 6,
                cutBL: 0,
                fill: active ? '#15284A' : '#0B1324',
                border: active ? tb.col : '#334155',
                borderW: active ? 1.6 : 1.0,
                accentCol: active ? tb.col : undefined,
                accentEdge: 'bottom',
            });
            VfxDraw.drawText(g, tb.label, tb.x + tb.w * 0.5, 209, 'bold 10.5px PingFang SC', active ? '#FFFFFF' : '#94A3B8', 'transparent', 0);
            if (tb.id === 'pass' && unclaimedPass > 0 && !active) {
                g.drawCircle(tb.x + tb.w - 5, 206, 3.6, '#FACC15');
            }
        }

        UiKit.drawChamferPlate(g, 876, 201, 96, 32, { cutTL: 8, cutTR: 0, cutBR: 8, cutBL: 0, fill: '#101B32', border: '#FACC15', accentCol: '#FACC15', accentEdge: 'left' });
        UiIcons.drawCoin(g, 894, 217, 7.8);
        VfxDraw.drawText(g, `${p.arenaChips}`, 936, 209, 'bold 15px PingFang SC', '#FEF08A', 'transparent', 0);

        const clSp = this._ui.getSpring('armory_close');
        g.drawPoly(0, 0, octaPoly(1002, 216, 17 * (1 + clSp.hoverT * 0.08)), '#162238', clSp.hoverT > 0.1 ? '#FFFFFF' : '#64748B', 1.8);
        UiIcons.drawClose(g, 1002, 216, 7.5, '#E2E8F0');

        if (this._armoryTab === 'pass') {
            this._drawSeasonPassTab(g);
        } else if (this._armoryTab === 'upgrades') {
            // 4 Spacious AAA Chamfered Upgrade Cards
            for (let i = 0; i < AFPS_UPGRADES.length; i++) {
                const u = AFPS_UPGRADES[i];
                const lvl = p.upgrades[u.id];
                const cost = getAfpsUpgradeCost(u.id, lvl);
                const canBuy = cost !== null && p.arenaChips >= cost;
                const x = 279 + i * 186;
                const btn = UiKit.drawChamferButton(g, {
                    x,
                    y: 266,
                    w: 164,
                    h: 214,
                    cut: 14,
                    fill: canBuy ? '#10213A' : '#0B1324',
                    border: canBuy ? u.color : '#334155',
                    accentCol: u.color,
                    glowCol: canBuy ? u.color : undefined,
                    active: this._ui.hoverId === `upg_${u.id}`,
                    spring: this._ui.getSpring(`upg_${u.id}`),
                });
                g.drawPoly(0, 0, hexPoly(btn.cx, 318, 28), '#070D1A', u.color, 2.0);
                this._drawUpgradeIcon(g, btn.cx, 318, u.id, u.color, 15);
                VfxDraw.drawText(g, locShort(loc, AFPS_EN_MAP, u.id, u.shortStat), btn.cx, 362, 'bold 18px PingFang SC', '#FFFFFF', '#050712', 2.5);
                UiKit.drawSegmentedBar(g, btn.cx - 56, 396, 112, 8, lvl / u.maxLevel, lvl / u.maxLevel, u.maxLevel, 4, u.color, u.color, '#1E293B');
                UiKit.drawChamferPlate(g, btn.cx - 52, 424, 104, 30, {
                    cutTL: 7,
                    cutTR: 0,
                    cutBR: 7,
                    cutBL: 0,
                    fill: '#070D1A',
                    border: cost === null ? '#4ADE80' : canBuy ? '#FACC15' : '#334155',
                });
                if (cost === null) {
                    VfxDraw.drawText(g, 'MAX', btn.cx, 431, 'bold 14px PingFang SC', '#4ADE80', 'transparent', 0);
                } else {
                    UiIcons.drawCoin(g, btn.cx - 24, 439, 7.2, canBuy ? '#FACC15' : '#64748B', '#0F172A');
                    VfxDraw.drawText(g, `${cost}`, btn.cx + 10, 431, 'bold 15px PingFang SC', canBuy ? '#FEF08A' : '#94A3B8', 'transparent', 0);
                }
            }
        } else if (this._armoryTab === 'operators') {
            // 5 Playable Kinetic Operators (Vanguard / Phantom / Titan / Technomancer / Eclipse)!
            const ownedOps = Array.isArray(p.unlockedOperators) ? p.unlockedOperators : ['vanguard'];
            const eqOp = p.equippedOperator ?? 'vanguard';
            for (let i = 0; i < AFPS_OPERATORS.length; i++) {
                const op = AFPS_OPERATORS[i];
                const owned = ownedOps.includes(op.id);
                const equipped = eqOp === op.id;
                const canBuy = !owned && p.arenaChips >= op.cost;
                const x = 272 + i * 148;
                const btn = UiKit.drawChamferButton(g, {
                    x,
                    y: 266,
                    w: 142,
                    h: 214,
                    cut: 11,
                    fill: equipped ? '#142B4F' : '#0B1324',
                    border: equipped ? op.color : canBuy ? '#FACC15' : '#334155',
                    accentCol: op.color,
                    glowCol: equipped ? op.color : undefined,
                    active: equipped || this._ui.hoverId === `op_${op.id}`,
                    spring: this._ui.getSpring(`op_${op.id}`),
                });
                g.drawPoly(0, 0, hexPoly(btn.cx, 310, 24), '#070D1A', op.color, 2.0);
                if (op.id === 'vanguard') UiIcons.drawGrappleHook(g, btn.cx, 310, 12, op.color);
                else if (op.id === 'phantom') UiIcons.drawBolt(g, btn.cx, 310, 12, op.color);
                else if (op.id === 'titan') UiIcons.drawShield(g, btn.cx, 310, 12, op.color, '#050712');
                else if (op.id === 'eclipse') UiIcons.drawTarget(g, btn.cx, 310, 12, op.color);
                else UiIcons.drawCrown(g, btn.cx, 310, 12, op.color, '#050712');
                VfxDraw.drawText(g, loc === 'en' ? op.nameEn : op.name.split(' · ')[0], btn.cx, 342, 'bold 13px PingFang SC', '#FFFFFF', '#050712', 2);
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
                    fill: '#070D1A',
                    border: equipped ? '#4ADE80' : owned ? '#38BDF8' : canBuy ? '#FACC15' : '#334155',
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
            // Stage 10: 8 Equippable Cyber Tactical Chips (2 Active Pre-Run Loadout Slots!)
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
                UiKit.drawChamferButton(g, {
                    x,
                    y,
                    w: 178,
                    h: 86,
                    cut: 10,
                    fill: isEq ? '#12294B' : '#0B1324',
                    border: isEq ? r.color : owned ? '#334155' : canBuy ? '#FACC15' : '#1E293B',
                    accentCol: isEq ? r.color : undefined,
                    active: isEq,
                    spring: this._ui.getSpring(`relic_${r.id}`),
                });
                VfxDraw.drawText(g, tLoc(loc, r.nameZh, r.nameEn), x + 78, y + 10, 'bold 12px PingFang SC', isEq ? '#FFFFFF' : r.color, 'transparent', 0);
                if (isEq) {
                    g.drawRect(x + 128, y + 8, 42, 16, r.color);
                    VfxDraw.drawText(g, `S${slotIdx + 1}`, x + 149, y + 10, 'bold 10px PingFang SC', '#050712', 'transparent', 0);
                } else if (!owned) {
                    VfxDraw.drawText(g, `${r.cost}c`, x + 150, y + 10, 'bold 10.5px PingFang SC', canBuy ? '#FACC15' : '#64748B', 'transparent', 0);
                }
                VfxDraw.drawText(g, tLoc(loc, r.shortTagZh, r.shortTagEn), x + 89, y + 34, 'bold 10.5px PingFang SC', r.color, 'transparent', 0);
                VfxDraw.drawText(g, tLoc(loc, r.descZh, r.descEn).slice(0, 18), x + 89, y + 58, '9.5px PingFang SC', '#CBD5E1', 'transparent', 0);
            }
            UiKit.drawChamferPlate(g, 272, 460, 736, 36, { cutTL: 7, cutTR: 0, cutBR: 7, cutBL: 0, fill: '#0D1930', border: '#67E8F9', accentCol: '#67E8F9', accentEdge: 'left' });
            VfxDraw.drawText(
                g,
                tLoc(loc, `⚙ 已装配芯片槽位 (${equipped.length}/2)：点击任意已解锁芯片可自由切换双槽协同配装`, `⚙ EQUIPPED CHIPS (${equipped.length}/2): CLICK ANY UNLOCKED CHIP TO ASSIGN ACTIVE SLOTS`),
                640,
                472,
                'bold 11.5px PingFang SC',
                '#E0F2FE',
                'transparent',
                0
            );
        } else if (this._armoryTab === 'codex') {
            // Stage 10 + 13: Dual-View Codex (Enemy & 4-Boss Bestiary <-> 6 Hidden Intel Logs + True Ending R7!)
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
                    UiKit.drawChamferPlate(g, x, y, 178, 86, {
                        cutTL: 9,
                        cutTR: 0,
                        cutBR: 9,
                        cutBL: 0,
                        fill: c.isBoss ? '#160E28' : '#0B1324',
                        border: known ? c.color : '#283548',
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
                for (let i = 0; i < AFPS_INTEL_TAPES.length; i++) {
                    const tSpec = AFPS_INTEL_TAPES[i];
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
                        fill: has ? '#141B34' : '#0B1221',
                        border: has ? tSpec.color : '#283548',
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
                        : tLoc(loc, `于 R${tSpec.stageIdx + 1} 或无尽层收集金色磁带`, `FIND GOLDEN TAPE IN R${tSpec.stageIdx + 1}`);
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
            // Footer: Toggle Bestiary <-> Intel Logs | Mastery | True Ending Citadel Launch Button!
            UiKit.drawChamferButton(g, {
                x: 272,
                y: 460,
                w: 224,
                h: 36,
                cut: 7,
                fill: '#13203A',
                border: '#38BDF8',
                accentCol: '#38BDF8',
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
                '#7DD3FC',
                'transparent',
                0
            );
            VfxDraw.drawText(
                g,
                p.trueEndingCleared
                    ? tLoc(loc, '★ 真结局已通关', '★ TRUE END CLEARED')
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
                fill: trueUnlocked ? '#3B0764' : '#0F172A',
                border: trueUnlocked ? '#E879F9' : '#334155',
                accentCol: trueUnlocked ? '#E879F9' : undefined,
                glowCol: trueUnlocked ? '#E879F9' : undefined,
                active: trueUnlocked,
                spring: this._ui.getSpring('codex_true_end'),
            });
            VfxDraw.drawText(
                g,
                trueUnlocked
                    ? tLoc(loc, '✦ 启动真结局 · 日蚀圣殿 R7', '✦ LAUNCH ECLIPSE CITADEL R7')
                    : tLoc(loc, '🔒 需 3 磁带或通关 R6 解锁', '🔒 NEED 3 INTEL OR CLEAR R6'),
                878,
                471,
                'bold 11px PingFang SC',
                trueUnlocked ? '#F5D0FE' : '#64748B',
                'transparent',
                0
            );
        } else if (this._armoryTab === 'custom') {
            // Stage 10: Custom Run Mutator Sandbox + Deterministic Friend Share-Code Generator!
            const c = this._customCfg;
            const code = encodeCustomCode(c);
            const specLabels = [tLoc(loc, '标准重力', 'STD GRAV'), tLoc(loc, '低重力空域', 'LOW GRAVITY'), tLoc(loc, '滞空死斗', 'AERIAL ONLY')];
            const tiles = [
                { key: 'hp', title: tLoc(loc, '敌兵血量倍率', 'ENEMY HP'), val: `${Math.round(CUSTOM_HP_MULTS[c.enemyHpTier] * 100)}%`, col: '#F87171' },
                { key: 'dmg', title: tLoc(loc, '玩家伤害倍率', 'PLAYER DMG'), val: `${Math.round(CUSTOM_DMG_MULTS[c.playerDmgTier] * 100)}%`, col: '#FACC15' },
                { key: 'spd', title: tLoc(loc, '机动移速倍率', 'MOVE SPEED'), val: `${Math.round(CUSTOM_SPD_MULTS[c.speedTier] * 100)}%`, col: '#38BDF8' },
                { key: 'spec', title: tLoc(loc, '场地物理协议', 'ARENA RULE'), val: specLabels[c.specialMode], col: '#C084FC' },
                { key: 'boss', title: tLoc(loc, '每层必出首领', 'ALL-BOSS FLOOR'), val: c.bossEveryStage ? 'ON · 4 BOSS' : 'OFF', col: '#F97316' },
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
                    fill: '#0B1324',
                    border: tl.col,
                    accentCol: tl.col,
                    active: true,
                    spring: this._ui.getSpring(`cust_${tl.key}`),
                });
                VfxDraw.drawText(g, tl.title, x + 118, y + 12, 'bold 11.5px PingFang SC', '#94A3B8', 'transparent', 0);
                VfxDraw.drawText(g, tl.val, x + 118, y + 36, 'bold 16px PingFang SC', tl.col, 'transparent', 0);
            }
            // Bottom Share-Code Controls + Hero Launch Sandbox Button!
            UiKit.drawChamferButton(g, { x: 274, y: 434, w: 126, h: 48, cut: 9, fill: '#101B32', border: '#64748B', spring: this._ui.getSpring('cust_rand') });
            VfxDraw.drawText(g, tLoc(loc, '🎲 随机种子', '🎲 RAND SEED'), 337, 451, 'bold 12px PingFang SC', '#E2E8F0', 'transparent', 0);

            UiKit.drawChamferButton(g, { x: 410, y: 434, w: 150, h: 48, cut: 9, fill: '#0C2D48', border: '#38BDF8', spring: this._ui.getSpring('cust_copy') });
            VfxDraw.drawText(g, this._customToast || code, 485, 444, 'bold 10.5px PingFang SC', '#67E8F9', 'transparent', 0);
            VfxDraw.drawText(g, tLoc(loc, '📋 点击复制分享码', '📋 COPY SHARE CODE'), 485, 463, '9.5px PingFang SC', '#CBD5E1', 'transparent', 0);

            UiKit.drawChamferButton(g, { x: 570, y: 434, w: 150, h: 48, cut: 9, fill: '#171336', border: '#C084FC', spring: this._ui.getSpring('cust_import') });
            VfxDraw.drawText(g, tLoc(loc, '📥 导入好友挑战码', '📥 IMPORT FRIEND CODE'), 645, 451, 'bold 11.5px PingFang SC', '#E9D5FF', 'transparent', 0);

            UiKit.drawChamferButton(g, { x: 732, y: 434, w: 274, h: 48, cut: 11, fill: '#0E7490', border: '#67E8F9', accentCol: '#22D3EE', active: true, spring: this._ui.getSpring('cust_launch') });
            VfxDraw.drawText(g, tLoc(loc, '▶ 启动自定义挑战（含 MIRAGE-ZERO）', '▶ LAUNCH CUSTOM RUN (MIRAGE-ZERO)'), 869, 450, 'bold 13px PingFang SC', '#FFFFFF', '#050712', 2);
        } else if (this._armoryTab === 'branches') {
            // 6 Weapons x 3 Tactical Branches (18 Builds! A -> B -> C Forge Toggle)
            const wepCn: Record<FpsWeaponId, string> = {
                rifle: loc === 'en' ? '[1] Rifle' : '[1] 突击步枪',
                smg: loc === 'en' ? '[2] Pulse SMG' : '[2] 脉冲冲锋',
                shotgun: loc === 'en' ? '[3] Shotgun' : '[3] 战术霰弹',
                sniper: loc === 'en' ? '[4] Rail Sniper' : '[4] 磁轨狙击',
                launcher: loc === 'en' ? '[5] Launcher' : '[5] 等离子炮',
                railgun: loc === 'en' ? '[6] Railgun' : '[6] 电弧轨炮',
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
                const btn = UiKit.drawChamferButton(g, {
                    x,
                    y,
                    w: 234,
                    h: 98,
                    cut: 11,
                    fill: slot === 'C' ? '#320B1C' : slot === 'B' ? '#181136' : '#0D192E',
                    border: bSpec.accentColor,
                    accentCol: bSpec.accentColor,
                    glowCol: slot !== 'A' ? bSpec.accentColor : undefined,
                    active: slot !== 'A' || this._ui.hoverId === `br_${wid}`,
                    spring: this._ui.getSpring(`br_${wid}`),
                });
                VfxDraw.drawText(g, wepCn[wid], x + 56, y + 12, 'bold 11.5px PingFang SC', '#94A3B8', 'transparent', 0);
                UiKit.drawChamferPlate(g, x + 148, y + 8, 74, 20, {
                    cutTL: 5,
                    cutTR: 0,
                    cutBR: 5,
                    cutBL: 0,
                    fill: slot === 'C' ? '#4C0519' : slot === 'B' ? '#2E1065' : '#0F172A',
                    border: bSpec.accentColor,
                    borderW: 1.2,
                });
                VfxDraw.drawText(
                    g,
                    slot === 'C' ? tLoc(loc, '终极 C ★', 'ULT C ★') : slot === 'B' ? tLoc(loc, '分支 B ✦', 'MOD B ✦') : tLoc(loc, '分支 A', 'STD A'),
                    x + 185,
                    y + 12,
                    'bold 10px PingFang SC',
                    bSpec.accentColor,
                    'transparent',
                    0
                );
                VfxDraw.drawText(g, locName(loc, AFPS_EN_MAP, bSpec.id, bSpec.name), btn.cx, y + 36, 'bold 16px PingFang SC', '#FFFFFF', '#050712', 2);
                VfxDraw.drawText(g, loc === 'en' ? locShort(loc, AFPS_EN_MAP, bSpec.id, bSpec.shortTag) : bSpec.desc, btn.cx, y + 66, '10px PingFang SC', '#CBD5E1', 'transparent', 0);
            }
        } else if (this._armoryTab === 'skins') {
            // 5 Unlockable 3D Weapon Skin Finish Cards!
            const ownedList = Array.isArray(p.unlockedSkins) ? p.unlockedSkins : ['standard'];
            for (let i = 0; i < AFPS_SKINS.length; i++) {
                const sk = AFPS_SKINS[i];
                const owned = ownedList.includes(sk.id);
                const equipped = (p.equippedSkin ?? 'standard') === sk.id;
                const canBuy = !owned && p.arenaChips >= sk.cost;
                const x = 276 + i * 148;
                const btn = UiKit.drawChamferButton(g, {
                    x,
                    y: 266,
                    w: 138,
                    h: 214,
                    cut: 12,
                    fill: equipped ? '#152C4F' : '#0B1324',
                    border: equipped ? sk.accentHex : canBuy ? '#FACC15' : '#334155',
                    accentCol: sk.accentHex,
                    glowCol: equipped ? sk.accentHex : undefined,
                    active: equipped || this._ui.hoverId === `skin_${sk.id}`,
                    spring: this._ui.getSpring(`skin_${sk.id}`),
                });
                // 3-tone metallic finish preview swatch + rifle silhouette!
                g.drawPath(btn.cx - 46, 294, chamferPath(92, 54, 8, 0, 8, 0), { fillStyle: sk.bodyHex }, { strokeStyle: sk.accentHex, lineWidth: 1.8 });
                g.drawRect(btn.cx - 32, 314, 52, 8, sk.accentHex);
                g.drawRect(btn.cx + 20, 316, 14, 4, sk.muzzleHex);
                g.drawRect(btn.cx - 10, 322, 10, 16, '#94A3B8');
                VfxDraw.drawText(g, locName(loc, AFPS_EN_MAP, sk.id, sk.name), btn.cx, 362, 'bold 14px PingFang SC', '#FFFFFF', '#050712', 2);
                VfxDraw.drawText(g, locShort(loc, AFPS_EN_MAP, sk.id, sk.shortTag), btn.cx, 386, 'bold 10px PingFang SC', sk.accentHex, 'transparent', 0);
                UiKit.drawChamferPlate(g, btn.cx - 48, 424, 96, 30, {
                    cutTL: 6,
                    cutTR: 0,
                    cutBR: 6,
                    cutBL: 0,
                    fill: '#070D1A',
                    border: equipped ? '#4ADE80' : owned ? '#38BDF8' : canBuy ? '#FACC15' : '#334155',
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
            // Dual Steam/TapTap Ranked Leaderboards (Endless Tower + Click-Switchable Weekly Cup / Gauntlet Speedrun!)
            const endRows = LeaderboardStore.getBoard(this.platform, 'afps_endless');
            const rightIsWeekly = this._rankRightBoard === 'weekly';
            const rightId: 'afps_weekly' | 'afps_gauntlet' = rightIsWeekly ? 'afps_weekly' : 'afps_gauntlet';
            const rightRows = LeaderboardStore.getBoard(this.platform, rightId);
            const boards: Array<{ title: string; boardId: 'afps_endless' | 'afps_gauntlet' | 'afps_weekly'; x: number; col: string; rows: typeof endRows }> = [
                { title: tLoc(loc, '∞ 赛博无限塔排行', '∞ CYBER TOWER TOP 5'), boardId: 'afps_endless', x: 274, col: '#A855F7', rows: endRows },
                {
                    title: rightIsWeekly
                        ? tLoc(loc, '🏆 每周词缀杯排行 [点击切速通]', '🏆 WEEKLY CUP TOP 5 [CLICK: TRIAL]')
                        : tLoc(loc, '⚡ 极速试炼竞速榜 [点击切周赛]', '⚡ GAUNTLET SPEEDRUN [CLICK: WEEKLY]'),
                    boardId: rightId,
                    x: 646,
                    col: rightIsWeekly ? '#38BDF8' : '#FACC15',
                    rows: rightRows,
                },
            ];
            for (const bd of boards) {
                UiKit.drawChamferPlate(g, bd.x, 260, 360, 186, {
                    cutTL: 10,
                    cutTR: 0,
                    cutBR: 10,
                    cutBL: 0,
                    fill: '#0A1326',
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
                        g.drawRect(bd.x + 10, ry - 2, 340, 23, '#172E54');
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
            // Bottom Steam / TapTap Cloud Save & Career Achievements Telemetry Bar!
            UiKit.drawChamferPlate(g, 274, 458, 732, 38, {
                cutTL: 8,
                cutTR: 0,
                cutBR: 8,
                cutBL: 0,
                fill: '#0D1930',
                border: '#38BDF8',
                borderW: 1.3,
                accentCol: '#4ADE80',
                accentEdge: 'left',
            });
            VfxDraw.drawText(
                g,
                tLoc(
                    loc,
                    `🏆 生涯成就 ${unlockedAchCount}/${AFPS_ACHIEVEMENTS.length}   ·   ☁ 云端通道: ${this._commercialPrefs.lastCloudSyncIso}   ·   累计击破: ${p.totalElims}`,
                    `🏆 ACHIEVEMENTS ${unlockedAchCount}/${AFPS_ACHIEVEMENTS.length}   ·   ☁ CLOUD: ${this._commercialPrefs.lastCloudSyncIso}   ·   ELIMS: ${p.totalElims}`
                ),
                640,
                470,
                'bold 12px PingFang SC',
                '#E0F2FE',
                'transparent',
                0
            );
        } else {
            // 6 Steam / TapTap Interactive Commercial Settings Cards (Language, Keybinds, Sens, FOV, Rumble, Quality/FPS!)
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
                { key: 'sens', title: tLoc(loc, '准星灵敏度', 'AIM SENS'), value: `${st.mouseSens.toFixed(1)}×`, sub: tLoc(loc, '鼠标 & 手柄摇杆', 'Mouse & Gamepad'), col: '#38BDF8' },
                { key: 'fov', title: tLoc(loc, '视野广角 FOV', 'FIELD OF VIEW'), value: `${BASE_FOV + st.fovOffset}°`, sub: `FOV ${st.fovOffset >= 0 ? '+' : ''}${st.fovOffset}°`, col: '#A855F7' },
                {
                    key: 'rumble',
                    title: tLoc(loc, '手柄触觉震动', 'HAPTICS'),
                    value: st.rumbleEnabled ? tLoc(loc, '开启', 'ON') : tLoc(loc, '关闭', 'OFF'),
                    sub: 'Xbox / Steam Deck / PS5',
                    col: '#4ADE80',
                },
                {
                    key: 'fps',
                    title: tLoc(loc, '画质 & FPS', 'GFX & FPS'),
                    value: `${st.gfxQuality === 'high' ? tLoc(loc, '高画质', 'HIGH') : tLoc(loc, '中画质', 'MED')} · ${st.showFps ? 'FPS' : 'OFF'}`,
                    sub: tLoc(loc, '点击切换性能档位', 'Toggle Quality & FPS'),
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
                    fill: '#0E1A30',
                    border: c.col,
                    accentCol: c.col,
                    active: this._ui.hoverId === `set_${c.key}`,
                    spring: this._ui.getSpring(`set_${c.key}`),
                });
                VfxDraw.drawText(g, c.title, btn.cx, y + 14, 'bold 13px PingFang SC', '#CBD5E1', 'transparent', 0);
                VfxDraw.drawText(g, c.value, btn.cx, y + 40, 'bold 18px PingFang SC', c.col, '#050712', 2);
                VfxDraw.drawText(g, c.sub, btn.cx, y + 72, '10.5px PingFang SC', '#64748B', 'transparent', 0);
            }
        }
        g.restore();
    }

    private _drawModDraftModal(g: Laya.Graphics): void {
        const draft = this._model.pendingModDraft;
        if (!draft) return;
        const s = easeOutBack(this._modalAnim);
        VfxDraw.withAlpha(g, 0.72 * Math.min(1, this._modalAnim * 2), () => g.drawRect(0, 0, W, H, '#050A16'));
        g.save();
        g.translate(W * 0.5 * (1 - s), H * 0.5 * (1 - s));
        g.scale(s, s);

        // Tactical slanted stage tag + crisp title
        const locM = this._commercialPrefs.locale;
        g.drawPath(W * 0.5 - 122, 114, skewPlatePath(52, 30, 7), { fillStyle: '#0C4A6E' }, { strokeStyle: '#38BDF8', lineWidth: 1.6 });
        VfxDraw.drawText(g, `R${this._model.stageIndex + 1}`, W * 0.5 - 96, 121, 'bold 15px PingFang SC', '#7DD3FC', 'transparent', 0);
        VfxDraw.drawText(g, tLoc(locM, '战术芯片', 'CYBER MODS'), W * 0.5 + 32, 113, 'bold 30px PingFang SC', '#FFFFFF', '#050712', 4);

        for (let i = 0; i < draft.length; i++) {
            const mod = draft[i];
            const cur = this._model.getModStacks(mod.id);
            const x = W * 0.5 - 390 + i * 272;
            const btn = UiKit.drawChamferButton(g, {
                x,
                y: 194,
                w: 236,
                h: 296,
                cut: 18,
                fill: '#0B1324',
                border: mod.color,
                accentCol: mod.color,
                glowCol: mod.color,
                active: this._ui.hoverId === `mod_${i}`,
                spring: this._ui.getSpring(`mod_${i}`),
            });
            // Top diagonal accent stripe
            g.drawRect(x + 20, 194, 196, 3.5, mod.color);
            // Large Hexagonal Glowing Icon Emblem
            VfxDraw.withAlpha(g, 0.18, () => g.drawPoly(0, 0, hexPoly(btn.cx, 260, 42), mod.color));
            g.drawPoly(0, 0, hexPoly(btn.cx, 260, 34), '#070D1A', mod.color, 2.2);
            this._drawArchetypeIcon(g, btn.cx, 260, mod.archetype, mod.color, 18);

            VfxDraw.drawText(g, locName(locM, AFPS_EN_MAP, mod.id, mod.name), btn.cx, 314, 'bold 20px PingFang SC', '#FFFFFF', '#050712', 3);

            // Slanted stack cells
            const cellSpan = mod.maxStacks * 22;
            UiKit.drawSegmentedBar(g, btn.cx - cellSpan * 0.5, 350, cellSpan, 7, cur / mod.maxStacks, cur / mod.maxStacks, mod.maxStacks, 3, '#FDE047', '#FDE047', '#1E293B');

            // Chamfered single-line shortStat Hero Plate
            UiKit.drawChamferPlate(g, btn.cx - 94, 378, 188, 36, { cutTL: 9, cutTR: 0, cutBR: 9, cutBL: 0, fill: '#070D1A', border: mod.color, accentCol: mod.color, accentEdge: 'left' });
            VfxDraw.drawText(g, locShort(locM, AFPS_EN_MAP, mod.id, mod.shortStat), btn.cx + 2, 388, 'bold 14.5px PingFang SC', mod.color, 'transparent', 0);

            UiKit.drawTacticalKeycap(g, btn.cx, 452, `${i + 1}`, mod.color);
        }
        g.restore();
    }

    private _drawPauseModal(g: Laya.Graphics): void {
        const s = easeOutBack(this._modalAnim);
        VfxDraw.withAlpha(g, 0.62, () => g.drawRect(0, 0, W, H, '#050712'));
        g.save();
        g.translate(W * 0.5 * (1 - s), H * 0.5 * (1 - s));
        g.scale(s, s);
        UiKit.drawChamferPlate(g, W * 0.5 - 170, H * 0.5 - 88, 340, 176, {
            cutTL: 18,
            cutTR: 0,
            cutBR: 18,
            cutBL: 0,
            fill: '#080F1E',
            fillAlpha: 0.94,
            border: '#FACC15',
            borderW: 2.0,
            accentCol: '#FACC15',
            accentEdge: 'top',
            brackets: true,
        });
        UiIcons.drawPause(g, W * 0.5, H * 0.5 - 52, 13, '#FEF08A');

        const drawPausePod = (cx: number, id: string, fill: string, border: string) => {
            const sp = this._ui.getSpring(id);
            const sc = 1 + sp.hoverT * 0.08 - sp.pressT * 0.08;
            g.drawPoly(0, 0, octaPoly(cx, H * 0.5 + 16, 33 * sc), fill, border, 2.2);
            return { cx, cy: H * 0.5 + 16, scale: sc };
        };
        const rBtn = drawPausePod(W * 0.5 - 88, 'p_resume', '#065F46', '#4ADE80');
        UiIcons.drawPlay(g, rBtn.cx + 2, rBtn.cy, 14 * rBtn.scale, '#FFFFFF', '#064E3B');

        const reBtn = drawPausePod(W * 0.5, 'p_restart', '#92400E', '#FACC15');
        UiIcons.drawReset(g, reBtn.cx, reBtn.cy, 14 * reBtn.scale, '#FEF08A');

        const homeBtn = drawPausePod(W * 0.5 + 88, 'p_home', '#1E293B', '#94A3B8');
        UiIcons.drawHome(g, homeBtn.cx, homeBtn.cy, 14 * homeBtn.scale, '#F8FAFC');
        g.restore();
    }

    private _drawResultModal(g: Laya.Graphics): void {
        const m = this._model;
        const s = easeOutBack(this._modalAnim);
        VfxDraw.withAlpha(g, 0.68, () => g.drawRect(0, 0, W, H, '#050712'));
        g.save();
        g.translate(W * 0.5 * (1 - s), H * 0.5 * (1 - s));
        g.scale(s, s);
        const won = m.winner === 'blue';
        UiKit.drawChamferPlate(g, W * 0.5 - 264, 150, 528, 406, {
            cutTL: 22,
            cutTR: 0,
            cutBR: 22,
            cutBL: 0,
            fill: '#080F1E',
            fillAlpha: 0.94,
            border: won ? '#38BDF8' : '#EF4444',
            borderW: 2.2,
            accentCol: won ? '#38BDF8' : '#EF4444',
            accentEdge: 'top',
            brackets: true,
        });

        const locRes = this._commercialPrefs.locale;
        let headline = won ? tLoc(locRes, '全关制霸', 'ARENA CLEARED') : tLoc(locRes, '挑战中断', 'RUN ENDED');
        let stat1Val = `${m.playerKills}`;
        let stat2Val = `${m.stageIndex + 1}/6`;
        let stat1Icon: 'target' | 'clock' = 'target';
        let stat2Icon: 'flag' | 'bolt' = 'flag';
        let stampText: string = m.bestStyleRank;
        let stampCol = resolveStyleRank(m.stylePoints).color;

        if (m.mode === 'gauntlet' || m.mode === 'daily_gauntlet') {
            const medalZh =
                m.gauntletMedal === 'platinum'
                    ? tLoc(locRes, '白金', 'PLAT')
                    : m.gauntletMedal === 'gold'
                      ? tLoc(locRes, '金牌', 'GOLD')
                      : m.gauntletMedal === 'silver'
                        ? tLoc(locRes, '银牌', 'SILV')
                        : tLoc(locRes, '铜牌', 'BRNZ');
            headline = this._newGauntletRecord
                ? tLoc(locRes, '新纪录!', 'NEW RECORD!')
                : m.mode === 'daily_gauntlet'
                  ? tLoc(locRes, '每日冲线', 'DAILY CLEAR')
                  : tLoc(locRes, '试炼冲线', 'TRIAL CLEAR');
            stat1Val = `${m.gauntletElapsedSec.toFixed(2)}s`;
            stat1Icon = 'clock';
            const bestSec =
                m.mode === 'daily_gauntlet'
                    ? this._profile.dailyBestSec?.[m.dailyDateKey]
                    : this._profile.bestGauntletSec;
            stat2Val = `${bestSec?.toFixed(2) ?? '--'}s`;
            stat2Icon = 'bolt';
            stampText = medalZh;
            stampCol = m.gauntletMedal === 'platinum' ? '#38BDF8' : m.gauntletMedal === 'gold' ? '#FACC15' : '#CBD5E1';
        } else if (m.mode === 'weekly_cup' && m.weeklyCup) {
            const mInfo = formatWeeklyMedalLabel(m.weeklyMedal, locRes);
            headline = `🏆 ${m.weeklyWeekKey} · ${tLoc(locRes, m.weeklyCup.badgeZh, m.weeklyCup.badgeEn)}`;
            stat1Val = `${m.weeklyScore}`;
            stat2Val = `F${m.endlessFloor}`;
            stat2Icon = 'bolt';
            stampText = mInfo.label;
            stampCol = mInfo.color;
        } else if (m.mode === 'endless' || m.mode === 'custom') {
            headline = tLoc(locRes, `∞ 第 ${m.endlessFloor} 层止步`, `∞ FLOOR ${m.endlessFloor} REACHED`);
            stat1Val = `${m.playerKills}`;
            stat2Val = `∞F${m.endlessFloor}`;
            stampText = m.bestStyleRank;
            stampCol = '#A855F7';
        } else if (m.mode === 'roguelite') {
            headline = won ? tLoc(locRes, '全关制霸', 'ARENA CLEARED') : tLoc(locRes, '挑战中断', 'RUN ENDED');
            stat1Val = `${m.playerKills}`;
            stat2Val = `${m.stageIndex + 1}/6`;
            stampText = m.bestStyleRank;
            stampCol = won ? '#FACC15' : '#F87171';
        } else {
            headline = won
                ? tLoc(locRes, '蓝队完胜', 'BLUE VICTORY')
                : m.winner === 'red'
                  ? tLoc(locRes, '红队胜出', 'RED VICTORY')
                  : tLoc(locRes, '平局', 'DRAW');
            stat1Val = `${m.blueScore}:${m.redScore}`;
            stat2Val = `${m.playerKills}`;
            stat2Icon = 'bolt';
        }

        VfxDraw.drawText(g, headline, W * 0.5 - 52, 188, 'bold 34px PingFang SC', won ? '#60A5FA' : '#FCA5A5', '#050712', 4);

        // Hexagonal AAA Tactical Rank / Medal Crest
        g.save();
        g.translate(W * 0.5 + 168, 224);
        g.rotate(-0.14);
        g.drawPoly(0, 0, hexPoly(0, 0, 44), '#070D1A', stampCol, 3.0);
        g.drawPoly(0, 0, hexPoly(0, 0, 35), undefined, stampCol, 1.2);
        VfxDraw.drawText(
            g,
            stampText,
            0,
            stampText.length > 2 ? -10 : -17,
            `bold ${stampText.length > 2 ? 20 : 30}px PingFang SC`,
            stampCol,
            '#050712',
            3
        );
        g.restore();

        // 3 Chamfered Telemetry Stat Tiles
        const tileW = 142;
        const tileGap = 18;
        const tileX0 = W * 0.5 - (tileW * 3 + tileGap * 2) * 0.5;
        const tiles = [
            { val: stat1Val, col: '#F87171', kind: stat1Icon },
            { val: stat2Val, col: '#38BDF8', kind: stat2Icon },
            { val: `+${this._lastRewardChips}`, col: '#FDE047', kind: 'coin' as const },
        ];
        for (let i = 0; i < tiles.length; i++) {
            const t = tiles[i];
            const tx = tileX0 + i * (tileW + tileGap);
            const tcx = tx + tileW * 0.5;
            UiKit.drawChamferPlate(g, tx, 294, tileW, 114, { cutTL: 12, cutTR: 0, cutBR: 12, cutBL: 0, fill: '#0E192D', border: '#283B5E', accentCol: t.col, accentEdge: 'top' });
            if (t.kind === 'target') UiIcons.drawTarget(g, tcx, 334, 14, t.col);
            else if (t.kind === 'clock') UiIcons.drawClock(g, tcx, 334, 14, '#FACC15');
            else if (t.kind === 'flag') UiIcons.drawFlag(g, tcx, 334, 14, t.col);
            else if (t.kind === 'bolt') UiIcons.drawBolt(g, tcx, 334, 14, '#FACC15');
            else UiIcons.drawCoin(g, tcx, 334, 14);
            VfxDraw.drawText(g, t.val, tcx, 368, 'bold 24px PingFang SC', t.col, '#050712', 2.5);
        }

        // Stage 9 Build Telemetry Summary Strip (Peak DPS · Crit% · Multi-Kill Streak · Operator)
        const snapR = m.dpsMeter.getSnapshot();
        const opR = m.getOperatorSpec();
        const locR = this._commercialPrefs.locale;
        UiKit.drawChamferPlate(g, W * 0.5 - 231, 418, 462, 34, {
            cutTL: 7,
            cutTR: 0,
            cutBR: 7,
            cutBL: 0,
            fill: '#0A1326',
            border: '#334155',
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
            cut: 13,
            fill: '#1D4ED8',
            border: '#7DD3FC',
            accentCol: '#38BDF8',
            active: true,
            spring: this._ui.getSpring('res_retry'),
        });
        UiIcons.drawReset(g, retryBtn.cx - 34, retryBtn.cy, 12, '#FFFFFF');
        VfxDraw.drawText(g, tLoc(locRes, '再战', 'RETRY'), retryBtn.cx + 16, retryBtn.cy - 11, 'bold 20px PingFang SC', '#FFFFFF', '#0C4A6E', 2.5);

        const homeBtn = UiKit.drawChamferButton(g, {
            x: W * 0.5 + 14,
            y: 466,
            w: 188,
            h: 58,
            cut: 13,
            fill: '#111C32',
            border: '#FDE047',
            accentCol: '#FACC15',
            spring: this._ui.getSpring('res_home'),
        });
        UiIcons.drawHome(g, homeBtn.cx - 34, homeBtn.cy, 12, '#FEF08A');
        VfxDraw.drawText(g, tLoc(locRes, '基地', 'BASE'), homeBtn.cx + 16, homeBtn.cy - 11, 'bold 20px PingFang SC', '#FEF08A', '#0F172A', 2.5);
        g.restore();
    }

    /** Stage 12: S1 Cyber Eclipse 15-Tier Season Pass + 3 Daily Bounties + Shareable Ghost Rival Controls */
    private _drawSeasonPassTab(g: Laya.Graphics): void {
        const sp = this._getSeasonState();
        const loc = this._commercialPrefs.locale;
        const tInfo = getSeasonTier(sp.xp);
        const titleSpec = getSeasonTitleSpec(sp.equippedTitleId);
        const titleLabel = getSeasonTitleLabel(loc, sp.equippedTitleId);

        // Row 1 Left: Season Identity + XP Bar + Clickable Title Cycle Pill
        UiKit.drawChamferPlate(g, 268, 246, 198, 36, {
            cutTL: 7,
            cutTR: 0,
            cutBR: 7,
            cutBL: 0,
            fill: '#0D192E',
            border: '#22D3EE',
            borderW: 1.2,
            accentCol: '#FACC15',
            accentEdge: 'left',
        });
        VfxDraw.drawText(g, `${tLoc(loc, SEASON_NAME_ZH, SEASON_NAME_EN)} · LV.${tInfo.tier}`, 368, 250, 'bold 10.5px PingFang SC', '#FEF08A', 'transparent', 0);
        g.drawRect(280, 268, 128, 7, '#091224', '#334155', 1);
        g.drawRect(281, 269, Math.round(126 * tInfo.progress01), 5, '#22D3EE');
        VfxDraw.drawText(g, `${tInfo.intoTierXp}/100`, 436, 265, 'bold 9.5px PingFang SC', '#67E8F9', 'transparent', 0);

        UiKit.drawChamferButton(g, {
            x: 472,
            y: 249,
            w: 146,
            h: 30,
            cut: 7,
            fill: '#131D34',
            border: titleSpec.color,
            accentCol: titleSpec.color,
            active: this._ui.hoverId === 'pass_title_cycle',
            spring: this._ui.getSpring('pass_title_cycle'),
        });
        VfxDraw.drawText(g, `✦ ${titleLabel}`, 545, 258, 'bold 10.5px PingFang SC', titleSpec.color, 'transparent', 0);

        // Row 1 Right: 3D Holographic Ghost Rival Controls (Toggle / Source / Copy PB Code / Import Friend Code)
        const srcText = sp.ghostSource === 'friend' ? tLoc(loc, '好友幽灵', 'FRIEND') : sp.ghostSource === 'pb' ? tLoc(loc, '个人记录', 'PB RUN') : 'DEV ACE';
        UiKit.drawChamferButton(g, {
            x: 632,
            y: 249,
            w: 96,
            h: 30,
            cut: 6,
            fill: sp.ghostEnabled ? '#082F49' : '#111827',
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
            fill: '#0E1B33',
            border: '#38BDF8',
            spring: this._ui.getSpring('pass_ghost_src'),
        });
        VfxDraw.drawText(g, srcText, 783, 258, 'bold 10px PingFang SC', '#7DD3FC', 'transparent', 0);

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

        // Row 2: 5-Tier Battle Pass Track (T1..5, T6..10, T11..15)
        UiKit.drawChamferButton(g, {
            x: 268,
            y: 326,
            w: 28,
            h: 48,
            cut: 6,
            fill: this._seasonPassPage > 0 ? '#142442' : '#0B1221',
            border: this._seasonPassPage > 0 ? '#38BDF8' : '#334155',
            spring: this._ui.getSpring('pass_page_prev'),
        });
        VfxDraw.drawText(g, '◀', 282, 342, 'bold 13px PingFang SC', this._seasonPassPage > 0 ? '#7DD3FC' : '#475569', 'transparent', 0);

        UiKit.drawChamferButton(g, {
            x: 984,
            y: 326,
            w: 28,
            h: 48,
            cut: 6,
            fill: this._seasonPassPage < 2 ? '#142442' : '#0B1221',
            border: this._seasonPassPage < 2 ? '#38BDF8' : '#334155',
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
                fill: claimed ? '#0B241E' : claimable ? '#1E1A0B' : '#0C1528',
                border: claimable ? '#FACC15' : claimed ? '#4ADE80' : unlocked ? spec.color : '#334155',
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
                fill: claimable ? '#854D0E' : claimed ? '#064E3B' : '#0F172A',
                border: stCol,
                borderW: 1.1,
            });
            VfxDraw.drawText(g, stText, btn.cx, 378, 'bold 10px PingFang SC', stCol, 'transparent', 0);
        }

        // Row 3: 3 Rotating Daily Bounties
        const bounties = getDailyBounties('afps');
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
                fill: claimed ? '#0A201A' : ready ? '#1F1B0B' : '#0B1324',
                border: ready ? '#FACC15' : claimed ? '#4ADE80' : b.color,
                accentCol: b.color,
                glowCol: ready ? '#FACC15' : undefined,
                active: ready,
                spring: this._ui.getSpring(`pass_bounty_${b.id}`),
            });
            VfxDraw.drawText(g, tLoc(loc, b.titleZh, b.titleEn), bx + 122, 424, 'bold 10.5px PingFang SC', '#F1F5F9', 'transparent', 0);
            g.drawRect(bx + 14, 447, 134, 8, '#091224', '#334155', 1);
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

    /** Stage 13: Zero-Hijack Tactical Radio Comms Story Briefing Strip (non-blocking bottom-center strip!) */
    private _drawRadioBriefing(g: Laya.Graphics): void {
        const b = this._activeBriefing;
        if (!b) return;
        const loc = this._commercialPrefs.locale;
        const fade = Math.min(1, this._briefingTimer * 1.4);
        const bw = 540;
        const bh = 54;
        const bx = W * 0.5 - bw * 0.5;
        const by = H - 190;
        VfxDraw.withAlpha(g, fade * 0.94, () => {
            UiKit.drawChamferPlate(g, bx, by, bw, bh, {
                cutTL: 10,
                cutTR: 0,
                cutBR: 10,
                cutBL: 0,
                fill: '#080E1C',
                fillAlpha: 0.92,
                border: b.color,
                borderW: 1.5,
                accentCol: b.color,
                accentEdge: 'left',
            });
            // Animated 5-bar radio voice waveform on left
            for (let wi = 0; wi < 5; wi++) {
                const amp = 6 + Math.abs(Math.sin(this._time * 12 + wi * 1.4)) * 18;
                g.drawRect(bx + 16 + wi * 6, by + bh * 0.5 - amp * 0.5, 3.5, amp, b.color);
            }
            VfxDraw.drawText(g, formatBriefingTitle(loc, b), bx + 160, by + 8, 'bold 11px PingFang SC', b.color, 'transparent', 0);
            VfxDraw.drawText(g, '[TAB]', bx + bw - 28, by + 9, 'bold 9.5px PingFang SC', '#64748B', 'transparent', 0);
            VfxDraw.drawText(g, tLoc(loc, b.lineZh, b.lineEn), bx + 288, by + 28, 'bold 11.5px PingFang SC', '#F1F5F9', 'transparent', 0);
        });
    }

    /** Stage 13: Mid-Run Roguelite Random Tactical Encounter Event Modal (3 Risk/Reward Choices!) */
    private _drawEncounterModal(g: Laya.Graphics): void {
        const ev = this._activeEvent;
        if (!ev) return;
        const loc = this._commercialPrefs.locale;
        VfxDraw.withAlpha(g, 0.72, () => g.drawRect(0, 0, W, H, '#040814'));
        UiKit.drawChamferPlate(g, W * 0.5 - 240, 86, 480, 74, {
            cutTL: 12,
            cutTR: 0,
            cutBR: 12,
            cutBL: 0,
            fill: '#0B1326',
            fillAlpha: 0.94,
            border: ev.accentColor,
            borderW: 1.8,
            accentCol: ev.accentColor,
            accentEdge: 'left',
        });
        VfxDraw.drawText(
            g,
            `✦ ${tLoc(loc, '战术奇遇事件', 'TACTICAL ENCOUNTER')} · ${tLoc(loc, ev.titleZh, ev.titleEn)}`,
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
                fill: '#0A1326',
                border: ch.color,
                accentCol: ch.color,
                glowCol: this._ui.hoverId === `ev_${i}` ? ch.color : undefined,
                active: this._ui.hoverId === `ev_${i}`,
                spring: this._ui.getSpring(`ev_${i}`),
            });
            g.drawPoly(0, 0, hexPoly(btn.cx, 272, 34), '#060B17', ch.color, 2.2);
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
                fill: '#070E1C',
                border: ch.color,
                borderW: 1.3,
            });
            VfxDraw.drawText(g, tLoc(loc, ch.tagZh, ch.tagEn), btn.cx, 408, 'bold 11.5px PingFang SC', ch.color, 'transparent', 0);
            UiKit.drawTacticalKeycap(g, btn.cx, 462, `${i + 1}`, ch.color);
        }
    }
}
