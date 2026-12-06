import { BaseGameEntry } from '../framework/core/BaseGameEntry';
import { IPlatformAdapter } from '../framework/interfaces/IPlatformAdapter';
import { StageViewport } from '../framework/mvp/StageViewport';
import {
    easeOutBack,
    easeOutCubic,
    hexPoly,
    roundRectPath,
    UiButtonSpring,
    UiFeedbackState,
    UiIconAtlas,
    UiIcons,
    UiMicroAudio,
} from '../framework/mvp/UiKit';
import { VfxDraw } from '../framework/mvp/VfxDraw';
import { TextureAtlasManager } from '../framework/resource/TextureAtlasManager';
import {
    CrystalHazard,
    getCrystalPos,
    getCrystalPosInto,
    GravityPlanet,
    INK_COLORS,
    INK_COST_MULT,
    InkKind,
    InkStroke,
    ORBIT_BALL_RADIUS,
    ORBIT_CHAPTERS,
    ORBIT_FIXED_DT,
    ORBIT_LEVELS,
    ORBIT_MAX_FRAME_DT,
    getOrbitChapterForLevel,
    PlatformBlock,
    pointToSegmentDistance,
    PreviewData,
    RainbowOrbitAudio,
    RainbowOrbitModel,
    SwitchGate,
    Vec2,
    WindZone,
    WormholePair,
} from './RainbowOrbitModel';
import {
    computeOrbitDifficulty,
    DailySeedInfo,
    generateSolvedOrbitLevel,
    getCampaignHintStroke,
    getOrbitArchetypeLabel,
    getTodayDailySeed,
    OrbitDifficultyProfile,
} from './OrbitLevelGenerator';
import { BUDDY_HAT_NODES, BUDDY_RIM_COUNT, BuddyEmotion, BuddyRig } from './BuddyRig';

const W = StageViewport.WIDTH;
const H = StageViewport.HEIGHT;

interface PastelSpark {
    active: boolean;
    kind: 'dot' | 'droplet' | 'star' | 'shard' | 'poof' | 'streak' | 'crown';
    screenSpace: boolean;
    x: number;
    y: number;
    vx: number;
    vy: number;
    gravity: number;
    drag: number;
    rot: number;
    vRot: number;
    color: string;
    size: number;
    life: number;
    maxLife: number;
}

interface PortalPrismArc {
    active: boolean;
    fromX: number;
    fromY: number;
    toX: number;
    toY: number;
    color: string;
    life: number;
    maxLife: number;
}

interface StarMagnetPop {
    active: boolean;
    startX: number;
    startY: number;
    x: number;
    y: number;
    life: number;
    maxLife: number;
}

interface BurstRing {
    active: boolean;
    x: number;
    y: number;
    r: number;
    maxR: number;
    color: string;
    life: number;
    maxLife: number;
}

interface StrokeRenderCache {
    ptsRef: Vec2[];
    pointCount: number;
    tailX: number;
    tailY: number;
    renderPts: Vec2[];
    flat: number[];
    shadowFlat: number[];
    specFlat: number[];
    cumLen: number[];
    totalArcLen: number;
}

interface StageToast {
    text: string;
    accent: string;
    fill: string;
    life: number;
    maxLife: number;
    isMaster: boolean;
}

interface TrickCallout {
    active: boolean;
    text: string;
    accent: string;
    fill: string;
    textCol: string;
    x: number;
    y: number;
    life: number;
    maxLife: number;
}

interface SkyBiomeDef {
    name: string;
    stops: readonly string[];
    rainbowAlpha: number;
    doubleRainbow?: boolean;
    aurora?: boolean;
    constellations?: boolean;
    horizonTint: string;
    cloudShadow: string;
}

const SKY_BIOMES: readonly SkyBiomeDef[] = [
    {
        name: '晨光彩虹',
        stops: ['#9BE9FF', '#C4F7E6', '#F8F6CC', '#FFD9E3', '#E4D5FF', '#BFE3FF'],
        rainbowAlpha: 0.16,
        horizonTint: '#EEF2FF',
        cloudShadow: '#C4B5FD',
    },
    {
        name: '蜜桃晚霞',
        stops: ['#A5D8FF', '#FDE68A', '#FED7AA', '#FBCFE8', '#E9D5FF', '#DDD6FE'],
        rainbowAlpha: 0.17,
        horizonTint: '#FFF1F2',
        cloudShadow: '#F9A8D4',
    },
    {
        name: '薰衣草秘境',
        stops: ['#A5B4FC', '#C4B5FD', '#E9D5FF', '#FCE7F3', '#FDE68A', '#DDD6FE'],
        rainbowAlpha: 0.15,
        constellations: true,
        horizonTint: '#F5F3FF',
        cloudShadow: '#A78BFA',
    },
    {
        name: '极光薄荷',
        stops: ['#7DD3FC', '#99F6E4', '#CFFAFE', '#E0E7FF', '#DDD6FE', '#BAE6FD'],
        rainbowAlpha: 0.14,
        aurora: true,
        constellations: true,
        horizonTint: '#ECFEFF',
        cloudShadow: '#818CF8',
    },
    {
        name: '星河盛典',
        stops: ['#818CF8', '#A5B4FC', '#DDD6FE', '#FBCFE8', '#FEF08A', '#C7D2FE'],
        rainbowAlpha: 0.2,
        doubleRainbow: true,
        aurora: true,
        constellations: true,
        horizonTint: '#EEF2FF',
        cloudShadow: '#8B5CF6',
    },
];

const LEVEL_SHORT_TITLES: readonly string[] = [
    '彩虹启航',
    '云端造桥',
    '薄荷加速',
    '粉红弹垫',
    '引力弹弓',
    '粉云蹦床',
    '晶门排斥',
    '虫洞星门',
    '巡逻晶阵',
    '银河满贯',
];

const SKY_FAR_WISPS = [
    { x: 165, y: H - 14, rx: 195, ry: 34, col: '#FFFFFF' },
    { x: 540, y: H - 4, rx: 245, ry: 38, col: '#FCE7F3' },
    { x: 965, y: H - 16, rx: 215, ry: 32, col: '#FFFFFF' },
    { x: 1210, y: H + 4, rx: 165, ry: 30, col: '#E0E7FF' },
] as const;

const SKY_METEORS = [
    { period: 4.4, phaseOff: 0.1, x0: 210, y0: 62, dx: 420, dy: 120, col: '#FEF08A' },
    { period: 6.2, phaseOff: 0.55, x0: 980, y0: 54, dx: -360, dy: 135, col: '#BAE6FD' },
    { period: 7.8, phaseOff: 0.82, x0: 520, y0: 44, dx: 340, dy: 155, col: '#FBCFE8' },
] as const;

const SKY_CLOUDS = [
    { x: 245, y: 122, s: 1.0 },
    { x: 645, y: 108, s: 0.84 },
    { x: 1085, y: 132, s: 1.12 },
    { x: 175, y: 560, s: 0.88 },
    { x: 960, y: 585, s: 0.92 },
] as const;

const SKY_MOTE_COLS = ['#FFFFFF', '#FEF08A', '#FBCFE8', '#BAE6FD'] as const;

const STAGE_TOAST_DUR = 2.0;
const STAGE_TOAST_Y = 66;
const FULL_STAR_CELEB_DUR = 1.45;
const STAGE_TRANSITION_DUR = 0.26;
const TIER_NAMES: Record<1 | 2 | 3 | 4 | 5, string> = {
    1: '新星',
    2: '漫游',
    3: '秘境',
    4: '星渊',
    5: '宗师',
};

const LAUNCH_ANTICIPATION_DUR = 0.11;
const CELEBRATION_SLOWMO_DUR = 0.22;
const CELEBRATION_SLOWMO_SCALE = 0.42;
const FAIL_REVEAL_DUR = 0.38;
const CONFETTI_PALETTE = ['#FDE047', '#F472B6', '#38BDF8', '#34D399', '#A78BFA', '#FB923C'] as const;
const CRYSTAL_SHARD_PALETTE = ['#C084FC', '#A855F7', '#E9D5FF', '#F472B6', '#FFFFFF'] as const;

const RAINBOW_MANIFEST: Record<string, string> = {
    saturn_bg: './assets/textures/saturn_bg_3d.png',
    purple_plat: './assets/textures/purple_platform_3d.png',
    pink_cloud: './assets/textures/pink_cloud_3d.png',
    sunny_planet: './assets/textures/sunny_planet_3d.png',
    gravity_planet: './assets/textures/gravity_planet_3d.png',
    repel_planet: './assets/textures/repel_planet_3d.png',
    crystal: './assets/textures/crystal_3d.png',
    buddy_idle_0: './assets/textures/buddy_idle_f0.png',
    buddy_idle_1: './assets/textures/buddy_idle_f1.png',
    buddy_idle_2: './assets/textures/buddy_idle_f2.png',
    buddy_idle_3: './assets/textures/buddy_idle_f3.png',
    buddy_jump_0: './assets/textures/buddy_jump_f0.png',
    buddy_jump_1: './assets/textures/buddy_jump_f1.png',
    buddy_jump_2: './assets/textures/buddy_jump_f2.png',
    buddy_jump_3: './assets/textures/buddy_jump_f3.png',
    buddy_jump_4: './assets/textures/buddy_jump_f4.png',
    buddy_jump_5: './assets/textures/buddy_jump_f5.png',
};

// Minimalist Ceramic / Airy Cloud-Puzzle Palette (Monument Valley × Kirby × Alto's Odyssey)
const CERAMIC_WHITE = '#FFFFFF';
const CERAMIC_INK = '#4C3B78';
const CERAMIC_BORDER = '#D2C4F0';
const CERAMIC_MUTED = '#7C6BA6';
const CERAMIC_CORAL = '#FB7185';
const CERAMIC_MINT = '#34D399';
const CERAMIC_SKY = '#38BDF8';
const CERAMIC_GOLD = '#F59E0B';

// Top Bar (Single Clean Airy Row: y = 14..54)
const TOP_CY = 34;
const TOP_LEFT_X = 18;
const TOP_LEFT_Y = 14;
const TOP_LEFT_W = 256;
const TOP_LEFT_H = 40;
const TOP_GRID_HIT_W = 136;
const TIER_BADGE_X = TOP_LEFT_X + TOP_LEFT_W + 10;
const TIER_BADGE_Y = 19;
const TIER_BADGE_H = 30;

const INK_PILL_W = 244;
const INK_PILL_H = 38;
const INK_PILL_X = W * 0.5 - INK_PILL_W * 0.5;
const INK_PILL_Y = 15;

const HINT_BTN_X = W - 208;
const HINT_BTN_Y = TOP_CY;
const HINT_BTN_R = 19;

const MODE_PILL_X = W - 174;
const MODE_PILL_Y = 15;
const MODE_PILL_W = 96;
const MODE_PILL_H = 38;

const SOUND_BTN_X = W - 38;
const SOUND_BTN_Y = TOP_CY;
const SOUND_BTN_R = 19;

// Bottom-Center: Floating 7-Slot Artist Palette Pill (3 Brushes + Erase + Undo + Redo + Clear) + Clean Circular Play/Stop Button
const DOCK_CY = H - 46;
const DOCK_BTN_R = 21;
const DOCK_BTN_STEP = 53;
const DOCK_SLOT_COUNT = 7;
const DOCK_PILL_W = 394;
const DOCK_PILL_H = 64;
const DOCK_PILL_X = 402;
const DOCK_PILL_Y = DOCK_CY - DOCK_PILL_H * 0.5;
const DOCK_BTN_X0 = DOCK_PILL_X + 38;

const PLAY_BTN_X = 842;
const PLAY_BTN_Y = DOCK_CY;
const PLAY_BTN_R = 31;

// Ultra-Compact Stalled Prompt Pill ([Space] + Reset Icon — lifted cleanly above dock tooltips!)
const STALL_PILL_W = 104;
const STALL_PILL_H = 32;
const STALL_PILL_X = W * 0.5 - STALL_PILL_W * 0.5;
const STALL_PILL_Y = DOCK_PILL_Y - 68;

// Level Select & Endless Main Journey Hub Modal
const MENU_W = 876;
const MENU_H = 524;
const MENU_X = W * 0.5 - MENU_W * 0.5;
const MENU_Y = 98;
const MENU_ENDLESS_X = MENU_X + 26;
const MENU_ENDLESS_Y = MENU_Y + 16;
const MENU_ENDLESS_W = 132;
const MENU_ENDLESS_H = 40;
const MENU_CAMP_TAB_X = MENU_ENDLESS_X + MENU_ENDLESS_W + 10;
const MENU_CAMP_TAB_Y = MENU_ENDLESS_Y;
const MENU_CAMP_TAB_W = 132;
const MENU_CAMP_TAB_H = 40;
const MENU_CLOSE_X = MENU_X + MENU_W - 44;
const MENU_CLOSE_Y = MENU_Y + 36;
const MENU_CLOSE_R = 20;
const MENU_DAILY_W = 122;
const MENU_DAILY_H = 40;
const MENU_DAILY_X = MENU_CLOSE_X - MENU_CLOSE_R - 14 - MENU_DAILY_W;
const MENU_DAILY_Y = MENU_Y + 16;

// Endless Main Journey Hub Layout (Actions + 4x2 Milestone Checkpoints)
const HUB_HERO_X = MENU_X + 28;
const HUB_HERO_Y = MENU_Y + 70;
const HUB_HERO_W = MENU_W - 56;
const HUB_HERO_H = 134;
const HUB_ACT_Y = MENU_Y + 218;
const HUB_ACT_H = 48;
const HUB_RESUME_X = HUB_HERO_X;
const HUB_RESUME_W = 292;
const HUB_NEWRUN_X = HUB_RESUME_X + HUB_RESUME_W + 14;
const HUB_NEWRUN_W = 260;
const HUB_EXIT_X = HUB_NEWRUN_X + HUB_NEWRUN_W + 14;
const HUB_EXIT_W = HUB_HERO_X + HUB_HERO_W - HUB_EXIT_X;
const HUB_MS_Y0 = MENU_Y + 302;
const HUB_MS_H = 96;
const HUB_MILESTONES: readonly { stage: number; title: string; sub: string }[] = [
    { stage: 1, title: '新手启程', sub: '完整辅助线' },
    { stage: 4, title: '短程过渡', sub: '辅助线缩短' },
    { stage: 6, title: '告别辅助', sub: '无辅助线挑战' },
    { stage: 11, title: '秘境启幕', sub: 'T3 秘境机关' },
    { stage: 16, title: '星渊试炼', sub: 'T4 高速巡逻' },
    { stage: 21, title: '宗师之路', sub: 'T5 极限精墨' },
    { stage: 31, title: '银河深空', sub: '全机关混搭' },
    { stage: 51, title: '终极星穹', sub: '传奇无尽' },
];

// 5 Chapter Tabs inside Level Select
const MENU_TAB_COUNT = 5;
const MENU_TAB_W = 156;
const MENU_TAB_H = 44;
const MENU_TAB_GAP = 11;
const MENU_TAB_X0 = W * 0.5 - (MENU_TAB_COUNT * MENU_TAB_W + (MENU_TAB_COUNT - 1) * MENU_TAB_GAP) * 0.5;
const MENU_TAB_Y = MENU_Y + 68;
const MENU_STORY_BTN_W = 88;
const MENU_STORY_BTN_H = 24;
const MENU_STORY_BTN_X = MENU_X + MENU_W - 30 - MENU_STORY_BTN_W;
const MENU_STORY_BTN_Y = MENU_Y + 119;

// 4x3 = 12 Stage Constellation Cards per Chapter
const MENU_COLS = 4;
const MENU_CARD_W = 192;
const MENU_CARD_H = 104;
const MENU_CARD_GAP_X = 16;
const MENU_CARD_GAP_Y = 14;
const MENU_GRID_X0 = W * 0.5 - (MENU_COLS * MENU_CARD_W + (MENU_COLS - 1) * MENU_CARD_GAP_X) * 0.5;
const MENU_GRID_Y0 = MENU_Y + 150;

// Illustrated Chapter Story Prologue / Epilogue Card
const STORY_W = 636;
const STORY_H = 392;
const STORY_X = W * 0.5 - STORY_W * 0.5;
const STORY_Y = H * 0.5 - STORY_H * 0.5;
const STORY_BTN_W = 206;
const STORY_BTN_H = 46;
const STORY_BTN_X = W * 0.5 - STORY_BTN_W * 0.5;
const STORY_BTN_Y = STORY_Y + STORY_H - 64;

// Result Modal (Feather-Light Single Frosted Ceramic Card with Rich Breakdown + Labels)
const RES_W = 414;
const RES_H = 352;
const RES_X = W * 0.5 - RES_W * 0.5;
const RES_Y = 178;
const RES_BTN_Y = 456;
const RES_PRI_X = W * 0.5 - 94;
const RES_PRI_R = 31;
const RES_SEC_X = W * 0.5 - 2;
const RES_SEC_R = 25;
const RES_TER_X = W * 0.5 + 68;
const RES_TER_R = 25;
const RES_GRID_X = W * 0.5 + 132;
const RES_GRID_R = 25;

/**
 * Airy Cloud-Puzzle Physics Game 《彩虹引力画线》:
 * - Minimalist ceramic frosted-white HUD, studio PNG icon atlas (`UiIconAtlas`), and distraction-free sky canvas
 * - Chaikin-smoothed tactile material inks, live trajectory prediction, wormholes, wind corridors & diamond switch gates
 */
export class RainbowOrbitGameEntry extends BaseGameEntry {
    private _vp!: StageViewport;
    private _skyBgLayer!: Laya.Sprite;
    private _layer!: Laya.Sprite;
    private readonly _atlas = new TextureAtlasManager();
    private readonly _model = new RainbowOrbitModel();
    private readonly _sfx = new RainbowOrbitAudio();
    private readonly _ui = new UiFeedbackState();
    private readonly _uiSfx = new UiMicroAudio();
    private readonly _buddyRig = new BuddyRig();
    private readonly _buddyPolyBuf: number[] = new Array(BUDDY_RIM_COUNT * 4).fill(0);
    private readonly _buddyCapBuf: number[] = new Array(28).fill(0);
    private _lastRolling = false;
    private _lastRollingSpeed = 0;
    private _lastContactNx = 0;
    private _lastContactNy = -1;
    private _lastInWind = false;
    private _lastWindFx = 0;
    private _lastWindFy = 0;
    private _lastInGravityWell: 'attract' | 'repel' | 'goal' | undefined;
    private _lastGravityIntensity = 0;
    private _lastCrystalPanic = 0;

    private _time = 0;
    private _accum = 0;
    private _hitstop = 0;
    private _slowMoTimer = 0;
    private _launchWindupActive = false;
    private _launchWindupTimer = 0;
    private _isShowcaseMode = false;
    private _activeStroke: InkStroke | null = null;
    private _erasing = false;
    private _rightErasing = false;
    private _shiftHeld = false;
    private _rulerStartPt: Vec2 | null = null;
    private _levelMenuOpen = false;
    private _menuView: 'endless' | 'campaign' = 'endless';
    private _menuChapterTab = 0;
    private _menuKeyIdx = 0;
    private _storyModal: { chapterIdx: number; mode: 'prologue' | 'epilogue'; onContinue: (() => void) | null } | null = null;
    private _storyAnim = 0;
    private _activeBiomeIdx = -1;
    private _stageTransitionTimer = 0;
    private _titleOverlayAlpha = 1.0;
    private _titleDismissed = false;
    private _hintRibbonDismissed = false;
    private _prevWillWin = false;
    private _winLockPulse = 0;
    private _previewThrottleAccum = 0;
    private _runBounces = 0;
    private _runCloudBounces = 0;
    private _runGrazes = 0;
    private _runWarps = 0;
    private _runFlightTime = 0;
    private _gateUnlockWave: number[] = [];
    private readonly _matPool: Laya.Matrix[] = Array.from({ length: 16 }, () => new Laya.Matrix());
    private _matCursor = 0;
    private readonly _rainbowLut: string[] = [];
    private readonly _hintArcCache = new WeakMap<InkStroke, { cumLen: number[]; totalLen: number }>();
    private readonly _trickCallouts: TrickCallout[] = [];
    private _trickCursor = 0;
    private _keyUpHandler!: (e: KeyboardEvent) => void;
    // Clamped World Camera Rig (Edit 1:1 + sky cursor parallax, Flight follow + speed zoom, Victory zoom & world-only directional shake)
    private _camX = W * 0.5;
    private _camY = H * 0.5;
    private _camZoom = 1.0;
    private _camShakeX = 0;
    private _camShakeY = 0;
    private _camShakeVx = 0;
    private _camShakeVy = 0;
    private _skyParallaxX = 0;
    private _skyParallaxY = 0;
    private _buddyScaleX = 1;
    private _buddyScaleY = 1;
    private _buddyScaleVx = 0;
    private _buddyScaleVy = 0;
    private _buddySquashAngle = 0;
    private _buddyStartClampFlash = 0;
    private _rollingSlopeAngle = 0;
    private _rollingBlend = 0;
    private _rollSparkAccum = 0;
    private _parCrownPop = 0;
    private _inkPillWiggle = 0;
    private _inkEmptyFeedbackFired = false;
    private _failRevealTimer = 0;
    private _lastCrashReason: 'crystal' | 'bounds' | null = null;
    private _crystalFlashTimer = 0;
    private _crystalFlashPos: Vec2 = { x: 0, y: 0 };
    private _platSquash: { amp: number; phase: number }[] = [];
    private _rampFlora: {
        platIdx: number;
        localX: number;
        angle: number;
        vel: number;
        bloom: number;
        cooldown: number;
        color: string;
        style: 'sprout' | 'blossom';
    }[] = [];
    private _inkTrail = 1.0;
    private _starPopAnim = [0, 0, 0];
    private _menuAnim = 0;
    private _resultAnim = 0;
    private _resultStarChimed = 0;
    private _resultParChimed = false;
    private _resultBestChimed = false;
    private _isNewEndlessBest = false;
    private _wasShowingResult = false;
    private _stageToast: StageToast | null = null;
    private _activeArchetypeLabel = '';
    private _fullStarHaloTimer = 0;
    private _fullStarBanner: { active: boolean; x: number; y: number; life: number; maxLife: number } = {
        active: false,
        x: 0,
        y: 0,
        life: 0,
        maxLife: FULL_STAR_CELEB_DUR,
    };
    private _cachedDailySeed: DailySeedInfo = getTodayDailySeed();
    private _dailySeedRefreshAccum = 0;
    private readonly _strokeRenderCache = new WeakMap<InkStroke, StrokeRenderCache>();
    private readonly _scratchCrystalPos: Vec2 = { x: 0, y: 0 };
    private _pointer: Vec2 = { x: -999, y: -999 };
    private _pointerInCanvas = false;
    private _lastDrawPt: Vec2 = { x: 0, y: 0 };
    private _lastDrawTime = 0;
    private _dragEndSnapPt: Vec2 | null = null;
    private _wasAboveParOnDrag = false;
    private _eraseHoverIdx = -1;
    private readonly _eraseRibbon: { x: number; y: number; life: number }[] = [];
    private _eraseRibbonHead = 0;
    private _eraseRibbonCount = 0;
    private _windFlowPhase = 0;
    private _windFlowSpeed = 1.15;
    private readonly _portalSpinPhase: number[] = [0, 0, 0, 0, 0, 0, 0, 0];
    private readonly _portalProx: number[] = [0, 0, 0, 0, 0, 0, 0, 0];
    private readonly _crystalGraze: { minDist: number; awarded: boolean }[] = [];
    private _buddyJumpAnimFrame = 0;
    private _trailBoostTint = 0;
    private _trailBounceTint = 0;
    private _trailGoalWellTint = 0;
    private _lastEndlessTier = 0;
    private _previewData: PreviewData = {
        points: [],
        bouncePoints: [],
        starHits: [],
        switchHits: [],
        willWin: false,
        willCrash: false,
        willStall: false,
    };
    private _previewDirty = true;
    private _activeDiff: OrbitDifficultyProfile | null = null;
    private _activeDailyInfo: DailySeedInfo | null = null;
    private readonly _sparks: PastelSpark[] = [];
    private _sparkCursor = 0;
    private readonly _starMagnetPops: StarMagnetPop[] = [];
    private readonly _burstRings: BurstRing[] = [];
    private _ringCursor = 0;
    private readonly _portalArcs: PortalPrismArc[] = [];
    private _keyDownHandler!: (e: KeyboardEvent) => void;
    private _audioGestureHandler!: () => void;
    private _ctxMenuHandler!: (e: MouseEvent) => void;
    private _blurHandler!: () => void;
    private _docLeaveHandler!: () => void;

    constructor(root: Laya.Sprite, platform: IPlatformAdapter) {
        super(root, platform);
    }

    protected override onInit(): void {
        this._vp = new StageViewport(this.root, '#BFE3FF');
        this._skyBgLayer = new Laya.Sprite();
        this._skyBgLayer.size(W, H);
        this._skyBgLayer.scrollRect = new Laya.Rectangle(0, 0, W, H);
        this._buildStaticSkyCache();
        this._vp.content.addChild(this._skyBgLayer);

        this._layer = new Laya.Sprite();
        this._layer.size(W, H);
        this._layer.scrollRect = new Laya.Rectangle(0, 0, W, H);
        this._vp.content.addChild(this._layer);

        for (let i = 0; i < 240; i++) {
            this._sparks.push({
                active: false,
                kind: 'dot',
                screenSpace: false,
                x: 0,
                y: 0,
                vx: 0,
                vy: 0,
                gravity: 0,
                drag: 0,
                rot: 0,
                vRot: 0,
                color: '#FEF08A',
                size: 6,
                life: 0,
                maxLife: 0.45,
            });
        }
        for (let i = 0; i < 6; i++) {
            this._starMagnetPops.push({ active: false, startX: 0, startY: 0, x: 0, y: 0, life: 0, maxLife: 0.24 });
        }
        for (let i = 0; i < 16; i++) {
            this._burstRings.push({ active: false, x: 0, y: 0, r: 8, maxR: 72, color: '#FDE047', life: 0, maxLife: 0.36 });
        }
        for (let i = 0; i < 4; i++) {
            this._portalArcs.push({ active: false, fromX: 0, fromY: 0, toX: 0, toY: 0, color: '#A855F7', life: 0, maxLife: 0.24 });
        }
        for (let i = 0; i < 10; i++) {
            this._eraseRibbon.push({ x: 0, y: 0, life: 0 });
        }
        for (let i = 0; i < 12; i++) {
            this._crystalGraze.push({ minDist: Infinity, awarded: false });
        }
        for (let i = 0; i < 4; i++) {
            this._trickCallouts.push({
                active: false,
                text: '',
                accent: '#F59E0B',
                fill: '#FFFBEB',
                textCol: '#B45309',
                x: 0,
                y: 0,
                life: 0,
                maxLife: 1.15,
            });
        }

        this._refreshCachedDailySeed();
        this._loadEndlessClean(this._model.currentEndlessStage, false);
        void this._atlas.preload(RAINBOW_MANIFEST);
        void UiIconAtlas.preload(['core', 'craft']);
        this._applyUrlShowcaseIfRequested();

        Laya.stage.on(Laya.Event.MOUSE_DOWN, this, this._onDown);
        Laya.stage.on(Laya.Event.MOUSE_MOVE, this, this._onMove);
        Laya.stage.on(Laya.Event.MOUSE_UP, this, this._onUp);
        Laya.stage.on(Laya.Event.MOUSE_OUT, this, this._onOut);
        Laya.stage.on(Laya.Event.RIGHT_MOUSE_DOWN, this, this._onRightDown);
        Laya.stage.on(Laya.Event.RIGHT_MOUSE_UP, this, this._onRightUp);

        this._ctxMenuHandler = (e: MouseEvent) => e.preventDefault();
        this._blurHandler = () => {
            this._shiftHeld = false;
            this._onPointerExit();
        };
        this._docLeaveHandler = () => this._onPointerExit();
        this._audioGestureHandler = () => this._unlockAudio();
        this._keyUpHandler = (e: KeyboardEvent) => {
            if (e.key === 'Shift' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
                this._shiftHeld = false;
            }
        };

        this._keyDownHandler = (e: KeyboardEvent) => {
            this._unlockAudio();
            if (!this._titleDismissed) this._titleDismissed = true;
            if (e.key === 'Shift' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
                this._shiftHeld = true;
            }
            if (this._storyModal) {
                if (e.code === 'Enter' || e.code === 'Space' || e.code === 'Escape') {
                    e.preventDefault();
                    this._dismissStoryModal();
                }
                return;
            }
            if (this._levelMenuOpen) {
                if (e.code === 'Escape') {
                    this._levelMenuOpen = false;
                    this._uiSfx.playClickPop(0.85);
                    this._syncCursorStyle();
                    return;
                }
                if (e.code === 'KeyQ' || e.code === 'BracketLeft') {
                    e.preventDefault();
                    this._menuChapterTab = (this._menuChapterTab + ORBIT_CHAPTERS.length - 1) % ORBIT_CHAPTERS.length;
                    this._menuKeyIdx = ORBIT_CHAPTERS[this._menuChapterTab].startIdx;
                    this._uiSfx.playHoverTick();
                    return;
                }
                if (e.code === 'KeyE' || e.code === 'BracketRight' || e.code === 'Tab') {
                    e.preventDefault();
                    this._menuChapterTab = (this._menuChapterTab + 1) % ORBIT_CHAPTERS.length;
                    this._menuKeyIdx = ORBIT_CHAPTERS[this._menuChapterTab].startIdx;
                    this._uiSfx.playHoverTick();
                    return;
                }
                if (e.code === 'ArrowRight' || e.code === 'KeyD') {
                    e.preventDefault();
                    this._menuKeyIdx = (this._menuKeyIdx + 1) % ORBIT_LEVELS.length;
                    this._menuChapterTab = Math.floor(this._menuKeyIdx / 12);
                    this._uiSfx.playHoverTick();
                    return;
                }
                if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
                    e.preventDefault();
                    this._menuKeyIdx = (this._menuKeyIdx + ORBIT_LEVELS.length - 1) % ORBIT_LEVELS.length;
                    this._menuChapterTab = Math.floor(this._menuKeyIdx / 12);
                    this._uiSfx.playHoverTick();
                    return;
                }
                if (e.code === 'ArrowDown' || e.code === 'KeyS') {
                    e.preventDefault();
                    const ch = ORBIT_CHAPTERS[this._menuChapterTab];
                    const local = ((this._menuKeyIdx - ch.startIdx) + MENU_COLS) % 12;
                    this._menuKeyIdx = ch.startIdx + local;
                    this._uiSfx.playHoverTick();
                    return;
                }
                if (e.code === 'ArrowUp' || e.code === 'KeyW') {
                    e.preventDefault();
                    const ch = ORBIT_CHAPTERS[this._menuChapterTab];
                    const local = ((this._menuKeyIdx - ch.startIdx) + 12 - MENU_COLS) % 12;
                    this._menuKeyIdx = ch.startIdx + local;
                    this._uiSfx.playHoverTick();
                    return;
                }
                if (e.code === 'Enter' || e.code === 'Space') {
                    e.preventDefault();
                    if (!this._model.isLevelUnlocked(this._menuKeyIdx)) {
                        this._ui.triggerReject(`lv_${this._menuKeyIdx}`);
                        this._sfx.playSoftReject();
                        this._showStageToast(`通关第 ${this._menuKeyIdx} 关即可解锁`, '#94A3B8', '#F8FAFC', false);
                        return;
                    }
                    this._uiSfx.playClickPop(1.15);
                    this._loadLevelClean(this._menuKeyIdx, false);
                    this._levelMenuOpen = false;
                    this._syncCursorStyle();
                    return;
                }
                return;
            }

            // Allow instant skip / quick undo during the 0.38s Fail-Beat reveal delay!
            if (this._model.levelFailed && this._failRevealTimer > 0) {
                if (e.code === 'Space' || e.code === 'Enter') {
                    e.preventDefault();
                    this._unlockAudio();
                    this._failRevealTimer = 0;
                    this._resultAnim = 0.28;
                    this._syncCursorStyle();
                    return;
                }
                if (e.code === 'KeyZ') {
                    e.preventDefault();
                    this._unlockAudio();
                    this._dismissFailAndUndo();
                    return;
                }
                if (e.code === 'KeyR') {
                    this._unlockAudio();
                    this._resetCurrentSpecClean();
                    this._uiSfx.playClickPop(0.85);
                    return;
                }
                return;
            }

            if (this._isShowingResult()) {
                if (e.code === 'Space' || e.code === 'Enter') {
                    e.preventDefault();
                    this._unlockAudio();
                    this._uiSfx.playClickPop(1.2);
                    if (this._model.levelWon) {
                        this._advanceNextStageAction();
                    } else {
                        this._dismissFailToEdit();
                    }
                } else if (!this._model.levelWon && e.code === 'KeyZ') {
                    e.preventDefault();
                    this._unlockAudio();
                    this._dismissFailAndUndo();
                } else if (e.code === 'KeyR') {
                    this._unlockAudio();
                    this._resetCurrentSpecClean();
                    this._uiSfx.playClickPop(0.85);
                }
                return;
            }
            if (this._model.levelWon) return;

            if (e.code === 'Escape') {
                e.preventDefault();
                this._openJourneyMenu();
                return;
            }
            if (e.code === 'Space') {
                e.preventDefault();
                this._unlockAudio();
                this._togglePlayAction();
                return;
            }
            if (e.code === 'Digit1') {
                this._unlockAudio();
                this._selectBrush('normal', 0, 1.0);
            } else if (e.code === 'Digit2') {
                this._unlockAudio();
                this._selectBrush('bounce', 1, 1.15);
            } else if (e.code === 'Digit3') {
                this._unlockAudio();
                this._selectBrush('boost', 2, 1.3);
            } else if (e.code === 'KeyE') {
                this._unlockAudio();
                this._selectEraseAction();
            } else if (e.code === 'KeyZ') {
                this._unlockAudio();
                if (e.shiftKey) this._redoAction();
                else this._undoAction();
            } else if (e.code === 'KeyY') {
                this._unlockAudio();
                this._redoAction();
            } else if (e.code === 'KeyR') {
                this._unlockAudio();
                this._resetAction();
            } else if (e.code === 'KeyH') {
                this._unlockAudio();
                this._toggleHintAction();
            }
        };
        if (typeof window !== 'undefined') {
            window.addEventListener('pointerdown', this._audioGestureHandler, { capture: true, passive: true });
            window.addEventListener('mousedown', this._audioGestureHandler, { capture: true, passive: true });
            window.addEventListener('touchstart', this._audioGestureHandler, { capture: true, passive: true });
            window.addEventListener('keydown', this._audioGestureHandler, { capture: true, passive: true });
            window.addEventListener('keydown', this._keyDownHandler);
            window.addEventListener('keyup', this._keyUpHandler);
            window.addEventListener('contextmenu', this._ctxMenuHandler);
            window.addEventListener('blur', this._blurHandler);
        }
        if (typeof document !== 'undefined') {
            document.addEventListener('mouseleave', this._docLeaveHandler);
        }

        this.loop.register({ update: (dt: number) => this._onFrame(dt) });
    }

    private _applyUrlShowcaseIfRequested(): void {
        if (typeof window === 'undefined' || !window.location?.search) return;
        const params = new URLSearchParams(window.location.search);
        const mode = params.get('showcase');
        if (!mode) return;
        this._isShowcaseMode = true;
        if (mode === 'title') {
            this._titleDismissed = false;
            this._titleOverlayAlpha = 1.0;
            return;
        }
        this._titleDismissed = true;
        this._titleOverlayAlpha = 0;
        if (mode === 'l2_draw') {
            this._loadLevelClean(1);
            this._model.setBrush('normal');
            const st = this._model.startStroke(395, 372);
            if (st) {
                for (let k = 1; k <= 14; k++) {
                    const t = k / 14;
                    this._model.extendStroke(st, 395 + t * 430, 372 + Math.sin(t * Math.PI) * 58 + t * 28);
                }
                this._model.smoothStroke(st);
            }
            this._previewDirty = true;
        } else if (mode === 'l6_wind') {
            this._loadLevelClean(5);
            this._model.setBrush('bounce');
            const st = this._model.startStroke(350, 445);
            if (st) {
                for (let k = 1; k <= 6; k++) this._model.extendStroke(st, 350 + k * 28, 445 + k * 5);
                this._model.smoothStroke(st);
            }
            this._previewDirty = true;
        } else if (mode === 'l7_gate') {
            this._loadLevelClean(6);
            this._model.setBrush('boost');
            const st = this._model.startStroke(370, 385);
            if (st) {
                for (let k = 1; k <= 10; k++) {
                    const t = k / 10;
                    this._model.extendStroke(st, 370 + t * 290, 385 + t * 155);
                }
                this._model.smoothStroke(st);
            }
            this._previewDirty = true;
        } else if (mode === 'l8_portal') {
            this._loadLevelClean(7, false, false);
        } else if (mode === 'l5_gravity') {
            this._loadLevelClean(4, false, false);
        } else if (mode === 'l9_patrol') {
            this._loadLevelClean(8, false, false);
        } else if (mode === 'l10_finale') {
            this._loadLevelClean(9, false, false);
        } else if (mode === 'fail') {
            this._loadLevelClean(7, false, false);
            this._model.levelFailed = true;
            this._model.ball.alive = false;
            this._lastCrashReason = 'crystal';
            this._failRevealTimer = 0;
            this._wasShowingResult = true;
            this._resultAnim = 1.4;
        } else if (mode === 'menu' || mode === 'menu_ch3') {
            this._model.bestStars = ORBIT_LEVELS.map((_, i) =>
                i < 12 ? (i % 4 === 2 ? 2 : 3) : i < 18 ? (i % 3 === 0 ? 3 : 2) : 0
            );
            this._model.bestParMastery = ORBIT_LEVELS.map((_, i) => i < 16 && i % 2 === 0);
            this._model.highestUnlockedLevel = mode === 'menu_ch3' ? 29 : 18;
            this._model.bestEndlessStage = 14;
            this._model.currentEndlessStage = 15;
            this._model.endlessTotalStars = 39;
            this._model.endlessTotalCrowns = 8;
            this._menuView = 'campaign';
            this._menuChapterTab = mode === 'menu_ch3' ? 2 : 0;
            this._menuKeyIdx = mode === 'menu_ch3' ? 26 : 6;
            this._levelMenuOpen = true;
            this._menuAnim = 1;
        } else if (mode === 'hub') {
            this._model.bestEndlessStage = 14;
            this._model.currentEndlessStage = 15;
            this._model.endlessTotalStars = 39;
            this._model.endlessTotalCrowns = 8;
            this._model.endlessClearedStages = 14;
            this._loadEndlessClean(15, false);
            this._menuView = 'endless';
            this._levelMenuOpen = true;
            this._menuAnim = 1;
        } else if (mode === 'endless_s1') {
            this._loadEndlessClean(1, false);
        } else if (mode === 'endless_s6') {
            this._loadEndlessClean(6, false);
        } else if (mode === 'story') {
            this._loadLevelClean(0, false, false);
            this._storyModal = { chapterIdx: 0, mode: 'prologue', onContinue: null };
            this._storyAnim = 1;
        } else if (mode === 'epilogue') {
            this._loadLevelClean(59, false, false);
            this._model.bestStars = ORBIT_LEVELS.map(() => 3);
            this._model.bestParMastery = ORBIT_LEVELS.map((_, i) => i % 2 === 0);
            this._model.highestUnlockedLevel = 59;
            this._storyModal = { chapterIdx: 4, mode: 'epilogue', onContinue: null };
            this._storyAnim = 1;
        } else if (mode === 'lv36') {
            this._loadLevelClean(35, false, false);
        } else if (mode === 'lv60') {
            this._loadLevelClean(59, false, false);
        } else if (mode === 'endless') {
            this._loadEndlessClean(1);
        } else if (mode === 'endless_t5') {
            this._loadEndlessClean(25);
        } else if (mode === 'hint') {
            this._loadEndlessClean(2);
            this._toggleHintAction();
        } else if (mode === 'daily') {
            this._loadDailyClean();
        } else if (mode === 'win') {
            this._loadLevelClean(0, false, false);
            for (const st of this._model.stars) st.collected = true;
            this._runFlightTime = 2.35;
            this._runGrazes = 1;
            this._runBounces = 2;
            this._model.levelWon = true;
            this._model.victoryTimer = 0;
            this._wasShowingResult = true;
            this._resultAnim = 1.4;
            this._resultStarChimed = 3;
            this._resultParChimed = true;
        }
    }

    protected override onStart(): void {
        this._refreshPreviewIfNeeded();
        this._render(1);
    }

    protected override onDispose(): void {
        Laya.stage.off(Laya.Event.MOUSE_DOWN, this, this._onDown);
        Laya.stage.off(Laya.Event.MOUSE_MOVE, this, this._onMove);
        Laya.stage.off(Laya.Event.MOUSE_UP, this, this._onUp);
        Laya.stage.off(Laya.Event.MOUSE_OUT, this, this._onOut);
        Laya.stage.off(Laya.Event.RIGHT_MOUSE_DOWN, this, this._onRightDown);
        Laya.stage.off(Laya.Event.RIGHT_MOUSE_UP, this, this._onRightUp);
        if (typeof window !== 'undefined') {
            window.removeEventListener('pointerdown', this._audioGestureHandler, true);
            window.removeEventListener('mousedown', this._audioGestureHandler, true);
            window.removeEventListener('touchstart', this._audioGestureHandler, true);
            window.removeEventListener('keydown', this._audioGestureHandler, true);
            window.removeEventListener('keydown', this._keyDownHandler);
            window.removeEventListener('keyup', this._keyUpHandler);
            window.removeEventListener('contextmenu', this._ctxMenuHandler);
            window.removeEventListener('blur', this._blurHandler);
        }
        if (typeof document !== 'undefined') {
            document.removeEventListener('mouseleave', this._docLeaveHandler);
            if (document.body) document.body.style.cursor = 'default';
        }
        this._uiSfx.dispose();
        this._sfx.dispose();
        this._vp?.dispose();
    }

    private _unlockAudio(): void {
        if (this._sfx.muted) return;
        this._sfx.unlock();
        const sharedCtx = this._sfx.getContext();
        if (sharedCtx) {
            this._uiSfx.attachContext(sharedCtx);
        } else {
            this._uiSfx.unlock();
        }
        this._syncBgmState();
    }

    private _panFromX(x: number): number {
        return Math.max(-0.65, Math.min(0.65, (x / W - 0.5) * 1.3));
    }

    private _syncBgmState(): void {
        if (this._sfx.muted) {
            this._sfx.setBgmState('muted');
        } else if (this._isAnyModalOpen() || (this._isShowingResult() && !this._model.levelWon)) {
            this._sfx.setBgmState('menu');
        } else if (this._model.levelWon) {
            this._sfx.setBgmState('win');
        } else if ((this._model.simulating && !this._model.levelFailed) || this._launchWindupActive) {
            this._sfx.setBgmState('flight');
        } else {
            this._sfx.setBgmState('edit');
        }
    }

    private _refreshCachedDailySeed(): DailySeedInfo {
        this._cachedDailySeed = getTodayDailySeed();
        this._dailySeedRefreshAccum = 0;
        return this._cachedDailySeed;
    }

    private _getCachedDailySeed(): DailySeedInfo {
        return this._cachedDailySeed;
    }

    private _showStageToast(text: string, accent: string, fill: string, isMaster = false): void {
        this._stageToast = {
            text,
            accent,
            fill,
            life: STAGE_TOAST_DUR,
            maxLife: STAGE_TOAST_DUR,
            isMaster,
        };
    }

    private _cancelLaunchWindup(): void {
        this._launchWindupActive = false;
        this._launchWindupTimer = 0;
    }

    private _setBuddyScale(sx: number, sy: number, squashAngle = 0): void {
        this._buddyScaleX = sx;
        this._buddyScaleY = sy;
        this._buddyScaleVx = 0;
        this._buddyScaleVy = 0;
        this._buddySquashAngle = squashAngle;
    }

    private _snapCameraToEdit(): void {
        this._camX = W * 0.5;
        this._camY = H * 0.5;
        this._camZoom = 1.0;
        this._camShakeX = 0;
        this._camShakeY = 0;
        this._camShakeVx = 0;
        this._camShakeVy = 0;
    }

    private _punchCamera(nx: number, ny: number, strength: number): void {
        const len = Math.hypot(nx, ny);
        const dx = len > 0.001 ? nx / len : 0;
        const dy = len > 0.001 ? ny / len : -1;
        this._camShakeX += dx * strength * 0.42;
        this._camShakeY += dy * strength * 0.42;
        this._camShakeVx += dx * strength * 24;
        this._camShakeVy += dy * strength * 24;
    }

    private _isStageParEarned(): boolean {
        if (this._model.playMode === 'campaign') {
            return (
                this._model.bestParMastery[this._model.levelIndex] === true ||
                (this._model.levelWon && this._model.isParInkEarned())
            );
        }
        // Unified PAR evaluation for both Endless & Daily!
        return this._model.levelWon && this._model.isParInkEarned();
    }

    private _resetCrystalGraze(): void {
        const needed = this._model.spec.crystals.length;
        while (this._crystalGraze.length < needed) {
            this._crystalGraze.push({ minDist: Infinity, awarded: false });
        }
        for (let i = 0; i < this._crystalGraze.length; i++) {
            this._crystalGraze[i].minDist = Infinity;
            this._crystalGraze[i].awarded = false;
        }
    }

    private _clearEraseRibbon(): void {
        for (let i = 0; i < this._eraseRibbon.length; i++) {
            this._eraseRibbon[i].life = 0;
        }
        this._eraseRibbonHead = 0;
        this._eraseRibbonCount = 0;
    }

    private _pushEraseRibbonPoint(x: number, y: number): void {
        const cap = this._eraseRibbon.length;
        if (cap === 0) return;
        if (this._eraseRibbonCount > 0) {
            const prevIdx = (this._eraseRibbonHead - 1 + cap) % cap;
            const prev = this._eraseRibbon[prevIdx];
            if (prev.life > 0 && Math.hypot(x - prev.x, y - prev.y) < 4.5) {
                prev.life = 0.22;
                return;
            }
        }
        const slot = this._eraseRibbon[this._eraseRibbonHead];
        slot.x = x;
        slot.y = y;
        slot.life = 0.22;
        this._eraseRibbonHead = (this._eraseRibbonHead + 1) % cap;
        if (this._eraseRibbonCount < cap) this._eraseRibbonCount++;
    }

    private _resetFlightKinesthetics(): void {
        this._buddyJumpAnimFrame = 0;
        this._trailBoostTint = 0;
        this._trailBounceTint = 0;
        this._trailGoalWellTint = 0;
        this._windFlowSpeed = 1.15;
        this._fullStarHaloTimer = 0;
        this._fullStarBanner.active = false;
        this._fullStarBanner.life = 0;
        this._lastRolling = false;
        this._lastRollingSpeed = 0;
        this._lastContactNx = 0;
        this._lastContactNy = -1;
        this._lastInWind = false;
        this._lastWindFx = 0;
        this._lastWindFy = 0;
        this._lastInGravityWell = undefined;
        this._lastGravityIntensity = 0;
        this._lastCrystalPanic = 0;
        this._buddyRig.reset(this._model.ball.x, this._model.ball.y);
        this._runBounces = 0;
        this._runCloudBounces = 0;
        this._runGrazes = 0;
        this._runWarps = 0;
        this._runFlightTime = 0;
        this._gateUnlockWave = (this._model.spec.gates ?? []).map(() => 0);
        for (const tc of this._trickCallouts) {
            tc.active = false;
            tc.life = 0;
        }
        this._resetCrystalGraze();
    }

    private _spawnTrickCallout(
        text: string,
        x: number,
        y: number,
        accent: string,
        fill: string,
        textCol: string,
        dur = 1.15
    ): void {
        const slot = this._trickCallouts[this._trickCursor];
        this._trickCursor = (this._trickCursor + 1) % this._trickCallouts.length;
        slot.active = true;
        slot.text = text;
        slot.accent = accent;
        slot.fill = fill;
        slot.textCol = textCol;
        slot.x = x;
        slot.y = y - 34;
        slot.maxLife = dur;
        slot.life = dur;
    }

    private _dismissFailToEdit(): void {
        this._cancelLaunchWindup();
        this._failRevealTimer = 0;
        this._lastCrashReason = null;
        this._crystalFlashTimer = 0;
        this._slowMoTimer = 0;
        this._setBuddyScale(1, 1);
        this._snapCameraToEdit();
        this._model.resetBall(true);
        this._rollingSlopeAngle = 0;
        this._rollingBlend = 0;
        this._rollSparkAccum = 0;
        this._resetFlightKinesthetics();
        this._platSquash = this._model.spec.platforms.map(() => ({ amp: 0, phase: 0 }));
        this._previewDirty = true;
        this._wasShowingResult = false;
        this._resultAnim = 0;
        this._resultParChimed = false;
        this._resultBestChimed = false;
        this._isNewEndlessBest = false;
        this._syncCursorStyle();
    }

    private _dismissFailAndUndo(): void {
        this._dismissFailToEdit();
        const cx = DOCK_BTN_X0 + 4 * DOCK_BTN_STEP;
        const prevStrokes = this._model.strokes.slice();
        if (this._model.undoStroke()) {
            for (const st of prevStrokes) {
                if (!this._model.strokes.includes(st)) {
                    this._spawnStrokeDissolvePuffs(st);
                }
            }
            this._previewDirty = true;
            this._previewThrottleAccum = 1;
            this._ui.triggerPop('tool_4', cx, DOCK_CY, CERAMIC_SKY, 34);
            this._sfx.playUndoPop(false);
        } else {
            this._uiSfx.playClickPop(1.05);
        }
    }

    private _cancelActiveDrag(playFinishJuice = false, clearRightErase = true): void {
        const pendingEndSnap = this._dragEndSnapPt;
        this._dragEndSnapPt = null;
        this._rulerStartPt = null;
        this._wasAboveParOnDrag = false;
        if (this._activeStroke) {
            const stroke = this._activeStroke;
            if (stroke.points.length < 2) {
                this._model.abortStroke(stroke);
            } else {
                let snappedEnd: Vec2 | null = null;
                if (playFinishJuice) {
                    const tip = stroke.points[stroke.points.length - 1];
                    const endSnap = pendingEndSnap ?? this._findSnapEndpoint(tip.x, tip.y, stroke.kind, 22);
                    if (endSnap) {
                        const bs = this._model.spec.ballStart;
                        const safeR = ORBIT_BALL_RADIUS + 10;
                        const segHit = pointToSegmentDistance(bs.x, bs.y, tip.x, tip.y, endSnap.x, endSnap.y);
                        const snapDist = Math.hypot(endSnap.x - tip.x, endSnap.y - tip.y);
                        const snapCost = snapDist * INK_COST_MULT[stroke.kind];
                        if (segHit.dist >= safeR - 1.5 && snapDist <= 34 && this._model.getRemainingInk() + 1.0 >= snapCost) {
                            if (snapDist >= 2.5) {
                                stroke.points.push({ x: endSnap.x, y: endSnap.y });
                            } else {
                                tip.x = endSnap.x;
                                tip.y = endSnap.y;
                            }
                            if (stroke.points.length < 4) {
                                let len = 0;
                                for (let i = 0; i < stroke.points.length - 1; i++) {
                                    len += Math.hypot(
                                        stroke.points[i + 1].x - stroke.points[i].x,
                                        stroke.points[i + 1].y - stroke.points[i].y
                                    );
                                }
                                stroke.length = len;
                                stroke.cost = len * INK_COST_MULT[stroke.kind];
                            }
                            snappedEnd = endSnap;
                        }
                    }
                }
                this._model.smoothStroke(stroke);
                if (playFinishJuice) {
                    const p0 = stroke.points[0];
                    const pEnd = stroke.points[stroke.points.length - 1];
                    const dx = pEnd.x - p0.x;
                    const dy = pEnd.y - p0.y;
                    const len = Math.hypot(dx, dy) || 1;
                    const pan = this._panFromX(pEnd.x);
                    stroke.bounceFlash = snappedEnd ? 0.44 : 0.32;
                    stroke.wobbleAmp = 2.6;
                    stroke.wobblePhase = 0.25;
                    stroke.wobbleNx = -dy / len;
                    stroke.wobbleNy = dx / len;
                    stroke.wobbleCenterT = 0.5;
                    if (snappedEnd) {
                        this._sfx.playSnapLock(pan);
                        this._spawnBurstRing(snappedEnd.x, snappedEnd.y, stroke.color, 28, 0.2);
                        this._spawnBurstRing(snappedEnd.x, snappedEnd.y, '#FFFFFF', 18, 0.14);
                    } else {
                        this._sfx.playStrokeFinish(stroke.kind, pan);
                    }
                    this._ui.spawnRipple(pEnd.x, pEnd.y, stroke.color, 20);
                    this._spawnPaintDroplets(pEnd.x, pEnd.y, dx / len, dy / len, 260, stroke.color, 5);
                }
            }
            this._activeStroke = null;
            this._previewDirty = true;
            this._previewThrottleAccum = 1;
        }
        this._erasing = false;
        if (clearRightErase) this._rightErasing = false;
        this._inkEmptyFeedbackFired = false;
    }

    private _isAnyModalOpen(): boolean {
        return this._levelMenuOpen || this._storyModal !== null;
    }

    private _openStoryModal(chapterIdx: number, mode: 'prologue' | 'epilogue', onContinue: (() => void) | null = null): void {
        this._cancelActiveDrag();
        this._cancelLaunchWindup();
        this._titleDismissed = true;
        this._titleOverlayAlpha = 0;
        this._storyModal = { chapterIdx, mode, onContinue };
        this._storyAnim = 0;
        this._syncBgmState();
        this._syncCursorStyle();
    }

    private _dismissStoryModal(): void {
        if (!this._storyModal) return;
        const modal = this._storyModal;
        this._storyModal = null;
        if (modal.mode === 'prologue') {
            this._model.markChapterStorySeen(modal.chapterIdx);
        }
        this._uiSfx.playClickPop(1.18);
        if (modal.onContinue) {
            modal.onContinue();
        }
        this._syncBgmState();
        this._syncCursorStyle();
    }

    private _loadLevelClean(idx: number, keepStrokes = false, playTransition = true): void {
        this._cancelActiveDrag();
        this._activeDiff = null;
        this._activeDailyInfo = null;
        this._activeArchetypeLabel = '';
        this._lastEndlessTier = 0;
        this._stageToast = null;
        this._hintRibbonDismissed = false;
        this._model.loadLevel(idx, keepStrokes);
        this._menuKeyIdx = this._model.levelIndex;
        this._menuChapterTab = Math.floor(this._model.levelIndex / 12);
        this._model.solutionHint = getCampaignHintStroke(this._model.levelIndex);
        this._syncSkyBiome();
        this._resetUiAnimState();
        const ch = getOrbitChapterForLevel(this._model.levelIndex);
        if (
            playTransition &&
            !this._isShowcaseMode &&
            this._model.levelIndex === ch.startIdx &&
            !this._model.seenChapterStories[ch.id]
        ) {
            this._openStoryModal(ch.id, 'prologue', null);
            return;
        }
        if (playTransition && !this._isShowcaseMode) {
            this._stageTransitionTimer = STAGE_TRANSITION_DUR;
            const lvName = this._model.spec.name;
            const isBoss = (this._model.levelIndex + 1) % 12 === 0;
            this._showStageToast(
                lvName,
                isBoss ? '#F59E0B' : ch.accent,
                isBoss ? '#FEFCE8' : ch.bgTint,
                isBoss
            );
            if (isBoss) this._sfx.playTierFanfare(true);
        }
    }

    private _openJourneyMenu(viewOverride?: 'endless' | 'campaign'): void {
        this._cancelActiveDrag();
        this._cancelLaunchWindup();
        this._uiSfx.playClickPop(1.05);
        this._refreshCachedDailySeed();
        this._menuKeyIdx = this._model.levelIndex;
        this._menuChapterTab = Math.floor(this._model.levelIndex / 12);
        this._menuView = viewOverride ?? (this._model.playMode === 'campaign' ? 'campaign' : 'endless');
        this._levelMenuOpen = true;
        this._menuAnim = 0;
        this._syncBgmState();
        this._syncCursorStyle();
    }

    private _exitJourneySafely(): void {
        this._uiSfx.playClickPop(0.9);
        // Progress is already persisted in localStorage on every load & clear!
        if (typeof window !== 'undefined' && window.location?.pathname) {
            const p = window.location.pathname;
            if (p.includes('/sandbox/sb-rainbow-orbit')) {
                window.location.href = '../../index.html';
                return;
            }
        }
        this._showStageToast(
            `已自动保存至第 ∞${this._model.currentEndlessStage} 关，随时可安全关闭页面`,
            '#10B981',
            '#ECFDF5',
            false
        );
    }

    private _loadEndlessClean(stageNum: number, showFeedback = true): void {
        this._cancelActiveDrag();
        const prevTier = this._lastEndlessTier;
        const safeStage = Math.max(1, Math.floor(stageNum));
        const seed = this._model.getEndlessStageSeed(safeStage);
        const gen = generateSolvedOrbitLevel(seed, safeStage);
        const archLabel = getOrbitArchetypeLabel(gen.archetype);
        this._activeDiff = gen.difficulty;
        this._activeDailyInfo = null;
        this._activeArchetypeLabel = archLabel;
        this._hintRibbonDismissed = safeStage > 6;
        this._model.loadCustomSpec(gen.spec, gen.solution, 'endless', safeStage);
        this._syncSkyBiome();
        this._resetUiAnimState();
        if (showFeedback && !this._isShowcaseMode) {
            this._stageTransitionTimer = STAGE_TRANSITION_DUR;
        }
        this._lastEndlessTier = gen.difficulty.tier;
        if (!showFeedback) return;
        const tierName = TIER_NAMES[gen.difficulty.tier];
        if (safeStage === 6) {
            this._showStageToast(
                `★ 辅助线已关闭 · ∞6 · 凭直觉与飞行残影破关!`,
                '#8B5CF6',
                '#F5F3FF',
                true
            );
            if (!this._isShowcaseMode) {
                this._sfx.playTierFanfare(true);
            }
        } else if (gen.difficulty.isMasterTrial) {
            this._showStageToast(
                `★ 大师试炼 · ∞${safeStage} · T${gen.difficulty.tier} ${tierName} · ${archLabel}`,
                '#F59E0B',
                '#FEFCE8',
                true
            );
            if (!this._isShowcaseMode) {
                this._sfx.playTierFanfare(true);
            }
        } else if (prevTier > 0 && gen.difficulty.tier > prevTier) {
            this._showStageToast(
                `阶位晋升 · ∞${safeStage} · T${gen.difficulty.tier} ${tierName} · ${archLabel}`,
                gen.difficulty.color,
                '#F8F6FF',
                false
            );
            if (!this._isShowcaseMode) {
                this._sfx.playTierFanfare(false);
            }
        } else {
            const guideTag = safeStage <= 3 ? '完整辅助线' : safeStage <= 5 ? '短程辅助线' : '无辅助线';
            this._showStageToast(
                `∞${safeStage} · T${gen.difficulty.tier} ${tierName} · ${archLabel} · ${guideTag}`,
                gen.difficulty.color,
                '#F8F6FF',
                false
            );
        }
    }

    private _loadDailyClean(): void {
        this._cancelActiveDrag();
        const daily = this._refreshCachedDailySeed();
        const gen = generateSolvedOrbitLevel(daily.seed, 99, undefined, daily.difficultyStage);
        const archLabel = getOrbitArchetypeLabel(gen.archetype);
        this._activeDiff = gen.difficulty;
        this._activeDailyInfo = daily;
        this._activeArchetypeLabel = archLabel;
        this._lastEndlessTier = 0;
        this._hintRibbonDismissed = true;
        const dailySpec = { ...gen.spec, name: `每日神图 · ${daily.dateKey}` };
        this._model.loadCustomSpec(dailySpec, gen.solution, 'daily', 1, daily.dateKey);
        this._syncSkyBiome();
        this._resetUiAnimState();
        if (!this._isShowcaseMode) {
            this._stageTransitionTimer = STAGE_TRANSITION_DUR;
        }
        const tierName = TIER_NAMES[gen.difficulty.tier];
        this._showStageToast(
            `每日神图 · ${daily.weekdayLabel} · T${gen.difficulty.tier} ${tierName} · ${archLabel}`,
            gen.difficulty.color,
            '#FFFBEB',
            false
        );
        if (!this._isShowcaseMode) {
            this._sfx.playTierFanfare(false);
        }
    }

    private _resetCurrentSpecClean(): void {
        this._cancelActiveDrag();
        if (this._model.playMode === 'campaign') {
            this._loadLevelClean(this._model.levelIndex, false);
            return;
        }
        this._model.clearStrokes();
        this._model.ghostTrail = [];
        this._model.lastCrashPos = null;
        this._model.resetBall(false);
        this._resetUiAnimState();
    }

    private _advanceNextStageAction(): void {
        if (this._model.playMode === 'endless') {
            this._loadEndlessClean(this._model.endlessStage + 1);
        } else if (this._model.playMode === 'daily') {
            this._loadEndlessClean(Math.max(1, this._model.bestEndlessStage + 1));
        } else {
            const clearedIdx = this._model.levelIndex;
            const isChapterFinale = (clearedIdx + 1) % 12 === 0;
            const chIdx = Math.floor(clearedIdx / 12);
            if (isChapterFinale) {
                const nextIdx = clearedIdx + 1;
                this._model.levelWon = false;
                this._openStoryModal(chIdx, 'epilogue', () => {
                    if (nextIdx >= ORBIT_LEVELS.length) {
                        this._loadEndlessClean(1);
                    } else {
                        this._loadLevelClean(nextIdx, false);
                    }
                });
                this._sfx.playTierFanfare(true);
            } else if (clearedIdx >= ORBIT_LEVELS.length - 1) {
                this._loadEndlessClean(1);
            } else {
                this._loadLevelClean(clearedIdx + 1, false);
            }
        }
    }

    private _toggleHintAction(): void {
        this._cancelActiveDrag();
        this._cancelLaunchWindup();
        if (!this._model.solutionHint) {
            this._ui.triggerReject('hint_btn');
            this._sfx.playSoftReject();
            return;
        }
        if (this._model.simulating) this._model.resetBall(true);
        const revealed = this._model.toggleHint();
        if (revealed) {
            this._model.setBrush(this._model.solutionHint.kind);
        }
        this._ui.triggerPop('hint_btn', HINT_BTN_X, HINT_BTN_Y, revealed ? '#FDE047' : CERAMIC_BORDER, 32);
        this._sfx.playChime(revealed ? 780 : 420, 0.1, 0.1);
    }

    private _resetUiAnimState(): void {
        this._cancelLaunchWindup();
        this._hitstop = 0;
        this._slowMoTimer = 0;
        this._parCrownPop = 0;
        this._inkPillWiggle = 0;
        this._inkEmptyFeedbackFired = false;
        this._failRevealTimer = 0;
        this._lastCrashReason = null;
        this._crystalFlashTimer = 0;
        this._buddyStartClampFlash = 0;
        this._rollingSlopeAngle = 0;
        this._rollingBlend = 0;
        this._rollSparkAccum = 0;
        this._dragEndSnapPt = null;
        this._wasAboveParOnDrag = false;
        this._clearEraseRibbon();
        this._resetFlightKinesthetics();
        for (let i = 0; i < this._portalProx.length; i++) this._portalProx[i] = 0;
        this._setBuddyScale(1, 1);
        this._snapCameraToEdit();
        this._platSquash = this._model.spec.platforms.map(() => ({ amp: 0, phase: 0 }));
        this._rebuildRampFlora();
        for (const sp of this._starMagnetPops) sp.active = false;
        for (const arc of this._portalArcs) arc.active = false;
        this._inkTrail = this._model.getRemainingInk() / Math.max(1, this._model.spec.inkBudget);
        this._starPopAnim = [0, 0, 0];
        this._previewDirty = true;
        this._previewThrottleAccum = 1;
        this._prevWillWin = false;
        this._winLockPulse = 0;
        this._wasShowingResult = false;
        this._resultAnim = 0;
        this._resultStarChimed = 0;
        this._resultParChimed = false;
        this._resultBestChimed = false;
        this._isNewEndlessBest = false;
        this._eraseHoverIdx = -1;
        this._syncCursorStyle();
    }

    private _triggerInkEmptyFeedback(x: number, y: number): void {
        this._inkPillWiggle = 1.0;
        this._sfx.playDryNib();
        for (let i = 0; i < 6; i++) {
            const p = this._sparks[this._sparkCursor];
            this._sparkCursor = (this._sparkCursor + 1) % this._sparks.length;
            const a = (i / 6) * Math.PI * 2 + Math.random() * 0.5;
            const spd = 28 + Math.random() * 44;
            p.active = true;
            p.kind = 'poof';
            p.screenSpace = false;
            p.x = x + (Math.random() - 0.5) * 4;
            p.y = y + (Math.random() - 0.5) * 4;
            p.vx = Math.cos(a) * spd;
            p.vy = Math.sin(a) * spd - 14;
            p.gravity = -18;
            p.drag = 4.5;
            p.rot = 0;
            p.vRot = 0;
            p.color = i % 2 === 0 ? '#DDD6FE' : '#FFFFFF';
            p.size = 3.2 + Math.random() * 2.6;
            p.maxLife = 0.28 + Math.random() * 0.14;
            p.life = p.maxLife;
        }
    }

    /** Distributes delicate pastel ink-bead dissolve puffs along removed stroke vertices on Erase, Undo & Clear! */
    private _spawnStrokeDissolvePuffs(stroke: InkStroke): void {
        const pts = stroke.points;
        if (pts.length === 0) return;
        const maxSamples = Math.min(12, Math.max(3, pts.length));
        for (let s = 0; s < maxSamples; s++) {
            const idx = maxSamples === 1 ? 0 : Math.min(pts.length - 1, Math.round((s / (maxSamples - 1)) * (pts.length - 1)));
            const pt = pts[idx];
            for (let k = 0; k < 2; k++) {
                const p = this._sparks[this._sparkCursor];
                this._sparkCursor = (this._sparkCursor + 1) % this._sparks.length;
                const a = Math.random() * Math.PI * 2;
                const spd = 26 + Math.random() * 64;
                p.active = true;
                p.kind = k === 0 ? 'droplet' : 'poof';
                p.screenSpace = false;
                p.x = pt.x + (Math.random() - 0.5) * 8;
                p.y = pt.y + (Math.random() - 0.5) * 8;
                p.vx = Math.cos(a) * spd;
                p.vy = Math.sin(a) * spd - 24;
                p.gravity = k === 0 ? 110 : -24;
                p.drag = 3.6;
                p.rot = 0;
                p.vRot = 0;
                p.color = k === 0 ? stroke.color : this._lerpHex(stroke.color, '#FFFFFF', 0.62);
                p.size = k === 0 ? 2.8 + Math.random() * 2.2 : 4.2 + Math.random() * 3.0;
                p.maxLife = 0.3 + Math.random() * 0.18;
                p.life = p.maxLife;
            }
        }
    }

    private _selectBrush(kind: InkKind, slotIdx: number, pitch: number): void {
        this._cancelActiveDrag();
        this._cancelLaunchWindup();
        if (this._model.simulating) this._model.resetBall(true);
        this._setBuddyScale(1, 1);
        this._model.setBrush(kind);
        this._eraseHoverIdx = -1;
        const cx = DOCK_BTN_X0 + slotIdx * DOCK_BTN_STEP;
        this._ui.triggerPop(`tool_${slotIdx}`, cx, DOCK_CY, INK_COLORS[kind], 34);
        this._uiSfx.playClickPop(pitch);
        this._syncCursorStyle();
    }

    private _selectEraseAction(): void {
        this._cancelActiveDrag();
        this._cancelLaunchWindup();
        if (this._model.simulating) this._model.resetBall(true);
        this._setBuddyScale(1, 1);
        this._model.tool = 'erase';
        const cx = DOCK_BTN_X0 + 3 * DOCK_BTN_STEP;
        this._ui.triggerPop('tool_3', cx, DOCK_CY, CERAMIC_CORAL, 34);
        this._uiSfx.playClickPop(0.92);
        this._syncCursorStyle();
    }

    private _undoAction(): void {
        this._cancelActiveDrag();
        this._cancelLaunchWindup();
        if (this._model.simulating) {
            this._model.resetBall(true);
            this._snapCameraToEdit();
        }
        this._setBuddyScale(1, 1);
        const cx = DOCK_BTN_X0 + 4 * DOCK_BTN_STEP;
        const prevStrokes = this._model.strokes.slice();
        if (this._model.undoStroke()) {
            for (const st of prevStrokes) {
                if (!this._model.strokes.includes(st)) {
                    this._spawnStrokeDissolvePuffs(st);
                }
            }
            this._previewDirty = true;
            this._previewThrottleAccum = 1;
            this._ui.triggerPop('tool_4', cx, DOCK_CY, CERAMIC_SKY, 34);
            this._sfx.playUndoPop(false);
        } else {
            this._ui.triggerReject('tool_4');
            this._sfx.playSoftReject();
        }
    }

    private _redoAction(): void {
        this._cancelActiveDrag();
        this._cancelLaunchWindup();
        if (this._model.simulating) {
            this._model.resetBall(true);
            this._snapCameraToEdit();
        }
        this._setBuddyScale(1, 1);
        const cx = DOCK_BTN_X0 + 5 * DOCK_BTN_STEP;
        if (this._model.redoStroke()) {
            this._previewDirty = true;
            this._previewThrottleAccum = 1;
            this._ui.triggerPop('tool_5', cx, DOCK_CY, CERAMIC_MINT, 34);
            this._sfx.playUndoPop(true);
        } else {
            this._ui.triggerReject('tool_5');
            this._sfx.playSoftReject();
        }
    }

    private _resetAction(): void {
        this._cancelActiveDrag();
        this._cancelLaunchWindup();
        const cx = DOCK_BTN_X0 + 6 * DOCK_BTN_STEP;
        if (this._model.strokes.length > 0 || this._model.simulating || this._model.ghostTrail.length > 0) {
            for (const st of this._model.strokes) {
                this._spawnStrokeDissolvePuffs(st);
            }
            // Undoable clear! Pressing Z right after accidental Clear restores your strokes!
            this._model.clearStrokes(true);
            this._model.ghostTrail = [];
            this._model.lastCrashPos = null;
            this._model.resetBall(false);
            this._resetUiAnimState();
            this._ui.triggerPop('tool_6', cx, DOCK_CY, CERAMIC_GOLD, 34);
            this._uiSfx.playClickPop(0.8);
        } else {
            this._ui.triggerReject('tool_6');
            this._sfx.playSoftReject();
        }
    }

    private _executeImmediateLaunch(): void {
        this._cancelLaunchWindup();
        this._isNewEndlessBest = false;
        this._resultBestChimed = false;
        this._model.launch();
        this._rollingSlopeAngle = 0;
        this._rollingBlend = 0;
        this._rollSparkAccum = 0;
        this._resetFlightKinesthetics();
        this._platSquash = this._model.spec.platforms.map(() => ({ amp: 0, phase: 0 }));
        this._setBuddyScale(0.82, 1.22, 0);
        this._buddyRig.applyImpact(0, -1, 0.85, 0.08);
        this._sfx.playLaunchPop();
        const bs = this._model.spec.ballStart;
        this._spawnPaintDroplets(bs.x - 10, bs.y + 8, -1, 0.25, 220, '#93C5FD', 6);
        this._syncCursorStyle();
    }

    private _resetFlightToEdit(): void {
        this._cancelLaunchWindup();
        this._hitstop = 0;
        this._slowMoTimer = 0;
        this._failRevealTimer = 0;
        this._model.resetBall(true);
        this._rollingSlopeAngle = 0;
        this._rollingBlend = 0;
        this._rollSparkAccum = 0;
        this._resetFlightKinesthetics();
        this._platSquash = this._model.spec.platforms.map(() => ({ amp: 0, phase: 0 }));
        this._setBuddyScale(1, 1);
        this._snapCameraToEdit();
        this._starPopAnim = [0, 0, 0];
        this._isNewEndlessBest = false;
        this._resultBestChimed = false;
        this._eraseHoverIdx = -1;
        this._previewDirty = true;
        this._ui.triggerPop('play_btn', PLAY_BTN_X, PLAY_BTN_Y, CERAMIC_MINT, 46);
        this._sfx.playChime(340, 0.14, 0.14);
        this._syncCursorStyle();
    }

    private _togglePlayAction(): void {
        this._cancelActiveDrag();
        this._hitstop = 0;
        this._slowMoTimer = 0;
        if (this._model.simulating) {
            this._resetFlightToEdit();
            return;
        }
        if (this._launchWindupActive) {
            this._cancelLaunchWindup();
            this._setBuddyScale(1, 1);
            this._snapCameraToEdit();
            this._ui.triggerPop('play_btn', PLAY_BTN_X, PLAY_BTN_Y, CERAMIC_MINT, 38);
            this._sfx.playChime(340, 0.1, 0.1);
            this._syncCursorStyle();
            return;
        }
        this._starPopAnim = [0, 0, 0];
        this._eraseHoverIdx = -1;
        this._ui.triggerPop('play_btn', PLAY_BTN_X, PLAY_BTN_Y, CERAMIC_CORAL, 46);
        if (this._isShowcaseMode) {
            this._executeImmediateLaunch();
            return;
        }
        // 110ms Launch Anticipation Crouch
        this._hintRibbonDismissed = true;
        this._launchWindupActive = true;
        this._launchWindupTimer = 0;
        this._sfx.playLaunchWindup();
        const bs = this._model.spec.ballStart;
        this._spawnPaintDroplets(bs.x, bs.y + ORBIT_BALL_RADIUS * 0.8, 0, -1, 120, '#FFFFFF', 4);
        this._syncCursorStyle();
    }

    private _refreshPreviewIfNeeded(forceImmediate = false): void {
        if (!this._previewDirty) return;
        // Throttle mid-drag 1,280-substep shadow simulation to ~30Hz for silky 60fps sketching; immediate on release/idle!
        if (!forceImmediate && this._activeStroke && this._previewThrottleAccum < 0.032) return;
        this._previewDirty = false;
        this._previewThrottleAccum = 0;
        const wasWin = this._prevWillWin;
        const previewSteps = this._model.getCampaignPreviewSteps();
        this._previewData = this._model.computePreviewData(previewSteps, this._activeStroke);
        this._prevWillWin = this._previewData.willWin;
        // Delightful Win-Lock shimmer the moment the player's sketch locks onto a winning trajectory!
        if (!wasWin && this._previewData.willWin && !this._isShowcaseMode && this._model.strokes.length > 0) {
            this._winLockPulse = 1.0;
            this._sfx.playWinLockShimmer();
            this._ui.triggerPop('play_btn', PLAY_BTN_X, PLAY_BTN_Y, '#34D399', 40);
        }
    }

    private _isShowingResult(): boolean {
        return (
            (this._model.levelWon && this._model.victoryTimer <= 0) ||
            (this._model.levelFailed && this._failRevealTimer <= 0)
        );
    }

    private _getTierBadgeWidth(): number {
        if (this._model.playMode === 'endless' && this._activeDiff) {
            return this._activeDiff.isMasterTrial ? 92 : 84;
        }
        if (this._model.playMode === 'daily' && this._activeDiff) {
            return 94;
        }
        return 0;
    }

    private _isOverAnyHudElement(px: number, py: number): boolean {
        if (VfxDraw.hitRect(px, py, TOP_LEFT_X - 4, TOP_LEFT_Y - 4, TOP_LEFT_W + 8, TOP_LEFT_H + 8)) return true;
        const tbw = this._getTierBadgeWidth();
        if (tbw > 0 && VfxDraw.hitRect(px, py, TIER_BADGE_X - 4, TIER_BADGE_Y - 4, tbw + 8, TIER_BADGE_H + 8)) return true;
        if (VfxDraw.hitRect(px, py, INK_PILL_X - 4, INK_PILL_Y - 4, INK_PILL_W + 8, INK_PILL_H + 8)) return true;
        if (VfxDraw.hitRect(px, py, HINT_BTN_X - HINT_BTN_R - 6, TOP_LEFT_Y - 4, W - (HINT_BTN_X - HINT_BTN_R - 6) - 10, TOP_LEFT_H + 8)) {
            return true;
        }
        if (VfxDraw.hitRect(px, py, DOCK_PILL_X - 6, DOCK_PILL_Y - 6, DOCK_PILL_W + 12, DOCK_PILL_H + 12)) return true;
        if (Math.hypot(px - PLAY_BTN_X, py - PLAY_BTN_Y) <= PLAY_BTN_R + 8) return true;
        if (this._model.isStalled && VfxDraw.hitRect(px, py, STALL_PILL_X - 4, STALL_PILL_Y - 4, STALL_PILL_W + 8, STALL_PILL_H + 8)) {
            return true;
        }
        return false;
    }

    private _isCanvasCursorActive(): boolean {
        if (!this._pointerInCanvas) return false;
        if (this._pointer.x < 4 || this._pointer.x > W - 4 || this._pointer.y < 4 || this._pointer.y > H - 4) return false;
        if (this._isAnyModalOpen() || this._isShowingResult() || (this._model.levelFailed && this._failRevealTimer > 0)) return false;
        if (this._model.simulating || this._launchWindupActive || this._model.levelWon) return false;
        if (!this._activeStroke && !this._erasing && !this._rightErasing) {
            if (this._ui.hoverId || this._isOverAnyHudElement(this._pointer.x, this._pointer.y)) return false;
        }
        return true;
    }

    private _syncCursorStyle(): void {
        if (typeof document === 'undefined' || !document.body) return;
        if (this._ui.hoverId) {
            document.body.style.cursor = 'pointer';
        } else if (this._isCanvasCursorActive()) {
            document.body.style.cursor = 'none';
        } else {
            document.body.style.cursor = 'default';
        }
    }

    private _isOverBuddyStart(px: number, py: number): boolean {
        const bs = this._model.spec.ballStart;
        return Math.hypot(px - bs.x, py - bs.y) < ORBIT_BALL_RADIUS + 14;
    }

    /** Prevent starting strokes behind sleek ceramic HUD pills or directly over Buddy's start circle! */
    private _isPointBlockedFromDrawing(px: number, py: number): boolean {
        if (px < 8 || px > W - 8 || py < 8 || py > H - 8) return true;
        if (this._isOverAnyHudElement(px, py)) return true;
        // Buddy's start circle
        if (this._isOverBuddyStart(px, py)) return true;
        return false;
    }

    /** Magnetic endpoint snap: seamlessly dock new strokes onto nearby endpoints of the same brush (24px radius)! */
    private _findSnapEndpoint(px: number, py: number, kind: InkKind, maxRadius = 24): Vec2 | null {
        let bestDist = maxRadius;
        let bestPt: Vec2 | null = null;
        for (const st of this._model.strokes) {
            if (st === this._activeStroke || st.kind !== kind || st.points.length < 2) continue;
            const ends = [st.points[0], st.points[st.points.length - 1]];
            for (const ep of ends) {
                const d = Math.hypot(px - ep.x, py - ep.y);
                if (d < bestDist && !this._isPointBlockedFromDrawing(ep.x, ep.y)) {
                    bestDist = d;
                    bestPt = { x: ep.x, y: ep.y };
                }
            }
        }
        return bestPt;
    }

    private _hitTestUi(px: number, py: number): string | null {
        if (this._storyModal) {
            if (VfxDraw.hitRect(px, py, STORY_BTN_X, STORY_BTN_Y, STORY_BTN_W, STORY_BTN_H)) return 'story_continue';
            return null;
        }
        if (this._levelMenuOpen) {
            if (Math.hypot(px - MENU_CLOSE_X, py - MENU_CLOSE_Y) <= MENU_CLOSE_R + 4) return 'menu_close';
            if (VfxDraw.hitRect(px, py, MENU_ENDLESS_X, MENU_ENDLESS_Y, MENU_ENDLESS_W, MENU_ENDLESS_H)) return 'menu_endless';
            if (VfxDraw.hitRect(px, py, MENU_CAMP_TAB_X, MENU_CAMP_TAB_Y, MENU_CAMP_TAB_W, MENU_CAMP_TAB_H)) return 'menu_campaign_tab';
            if (VfxDraw.hitRect(px, py, MENU_DAILY_X, MENU_DAILY_Y, MENU_DAILY_W, MENU_DAILY_H)) return 'menu_daily';
            if (this._menuView === 'endless') {
                if (VfxDraw.hitRect(px, py, HUB_RESUME_X, HUB_ACT_Y, HUB_RESUME_W, HUB_ACT_H)) return 'endless_resume';
                if (VfxDraw.hitRect(px, py, HUB_NEWRUN_X, HUB_ACT_Y, HUB_NEWRUN_W, HUB_ACT_H)) return 'endless_newrun';
                if (VfxDraw.hitRect(px, py, HUB_EXIT_X, HUB_ACT_Y, HUB_EXIT_W, HUB_ACT_H)) return 'endless_exit';
                for (let m = 0; m < HUB_MILESTONES.length; m++) {
                    const col = m % MENU_COLS;
                    const row = Math.floor(m / MENU_COLS);
                    const bx = MENU_GRID_X0 + col * (MENU_CARD_W + MENU_CARD_GAP_X);
                    const by = HUB_MS_Y0 + row * (HUB_MS_H + MENU_CARD_GAP_Y);
                    if (VfxDraw.hitRect(px, py, bx, by, MENU_CARD_W, HUB_MS_H)) return `ms_${m}`;
                }
                return null;
            }
            if (VfxDraw.hitRect(px, py, MENU_STORY_BTN_X, MENU_STORY_BTN_Y, MENU_STORY_BTN_W, MENU_STORY_BTN_H)) return 'menu_story';
            for (let t = 0; t < ORBIT_CHAPTERS.length; t++) {
                const tx = MENU_TAB_X0 + t * (MENU_TAB_W + MENU_TAB_GAP);
                if (VfxDraw.hitRect(px, py, tx, MENU_TAB_Y, MENU_TAB_W, MENU_TAB_H)) return `tab_${t}`;
            }
            const ch = ORBIT_CHAPTERS[this._menuChapterTab] ?? ORBIT_CHAPTERS[0];
            for (let local = 0; local < 12; local++) {
                const globalIdx = ch.startIdx + local;
                if (globalIdx >= ORBIT_LEVELS.length) break;
                const col = local % MENU_COLS;
                const row = Math.floor(local / MENU_COLS);
                const bx = MENU_GRID_X0 + col * (MENU_CARD_W + MENU_CARD_GAP_X);
                const by = MENU_GRID_Y0 + row * (MENU_CARD_H + MENU_CARD_GAP_Y);
                if (VfxDraw.hitRect(px, py, bx, by, MENU_CARD_W, MENU_CARD_H)) return `lv_${globalIdx}`;
            }
            return null;
        }

        if (this._isShowingResult()) {
            if (this._model.levelWon) {
                if (Math.hypot(px - (W * 0.5 - 82), py - RES_BTN_Y) <= RES_PRI_R + 4) return 'res_primary';
                if (Math.hypot(px - (W * 0.5 + 10), py - RES_BTN_Y) <= RES_SEC_R + 4) return 'res_secondary';
                if (Math.hypot(px - (W * 0.5 + 84), py - RES_BTN_Y) <= RES_GRID_R + 4) return 'res_grid';
            } else {
                if (Math.hypot(px - RES_PRI_X, py - RES_BTN_Y) <= RES_PRI_R + 4) return 'res_primary';
                if (Math.hypot(px - RES_SEC_X, py - RES_BTN_Y) <= RES_SEC_R + 4) return 'res_undo';
                if (Math.hypot(px - RES_TER_X, py - RES_BTN_Y) <= RES_TER_R + 4) return 'res_secondary';
                if (Math.hypot(px - RES_GRID_X, py - RES_BTN_Y) <= RES_GRID_R + 4) return 'res_grid';
            }
            return null;
        }

        if (this._model.levelWon || (this._model.levelFailed && this._failRevealTimer > 0)) return null;

        // Top Bar Controls
        if (VfxDraw.hitRect(px, py, TOP_LEFT_X, TOP_LEFT_Y, TOP_GRID_HIT_W, TOP_LEFT_H)) return 'grid_btn';
        const tbw = this._getTierBadgeWidth();
        if (tbw > 0 && VfxDraw.hitRect(px, py, TIER_BADGE_X, TIER_BADGE_Y, tbw, TIER_BADGE_H)) return 'tier_badge';
        if (this._model.solutionHint !== null && Math.hypot(px - HINT_BTN_X, py - HINT_BTN_Y) <= HINT_BTN_R + 4) return 'hint_btn';
        if (VfxDraw.hitRect(px, py, MODE_PILL_X, MODE_PILL_Y, MODE_PILL_W * 0.5, MODE_PILL_H)) return 'mode_endless';
        if (VfxDraw.hitRect(px, py, MODE_PILL_X + MODE_PILL_W * 0.5, MODE_PILL_Y, MODE_PILL_W * 0.5, MODE_PILL_H)) return 'mode_daily';
        if (Math.hypot(px - SOUND_BTN_X, py - SOUND_BTN_Y) <= SOUND_BTN_R + 4) return 'sound_btn';

        // Stalled quick reset pill
        if (this._model.isStalled && VfxDraw.hitRect(px, py, STALL_PILL_X, STALL_PILL_Y, STALL_PILL_W, STALL_PILL_H)) {
            return 'stalled_btn';
        }

        // Bottom Floating 7-Slot Artist Palette + Play/Stop Circle
        if (Math.hypot(px - PLAY_BTN_X, py - PLAY_BTN_Y) <= PLAY_BTN_R + 4) return 'play_btn';
        for (let i = 0; i < DOCK_SLOT_COUNT; i++) {
            const cx = DOCK_BTN_X0 + i * DOCK_BTN_STEP;
            if (Math.hypot(px - cx, py - DOCK_CY) <= DOCK_BTN_R + 4) return `tool_${i}`;
        }
        return null;
    }

    private _eraseStrokeAtWithJuice(x: number, y: number): boolean {
        const idx = this._model.findStrokeIndexNear(x, y, 28);
        if (idx < 0) return false;
        const removed = this._model.strokes[idx];
        if (!this._model.eraseNear(x, y, 28)) return false;
        if (removed) this._spawnStrokeDissolvePuffs(removed);
        this._previewDirty = true;
        this._eraseHoverIdx = this._model.findStrokeIndexNear(x, y, 28);
        this._sfx.playEraseSwoosh();
        this._spawnSparks(x, y, '#FDA4AF', 5);
        return true;
    }

    private _onRightDown(): void {
        this._unlockAudio();
        if (!this._titleDismissed) this._titleDismissed = true;
        const pt = this._vp.getPointerVirtual();
        this._pointer.x = pt.x;
        this._pointer.y = pt.y;
        this._pointerInCanvas = pt.x >= 0 && pt.x <= W && pt.y >= 0 && pt.y <= H;
        if (this._rightErasing) return;
        if (
            this._isAnyModalOpen() ||
            this._isShowingResult() ||
            (this._model.levelFailed && this._failRevealTimer > 0) ||
            this._model.simulating ||
            this._launchWindupActive ||
            this._model.levelWon
        ) {
            return;
        }
        if (this._activeStroke) this._cancelActiveDrag(false);
        this._rightErasing = true;
        this._pushEraseRibbonPoint(pt.x, pt.y);
        this._eraseHoverIdx = this._model.findStrokeIndexNear(pt.x, pt.y, 28);
        this._eraseStrokeAtWithJuice(pt.x, pt.y);
        this._syncCursorStyle();
    }

    private _onRightUp(): void {
        if (!this._rightErasing) return;
        this._rightErasing = false;
        this._eraseHoverIdx =
            this._model.tool === 'erase' && !this._isAnyModalOpen() && !this._isShowingResult()
                ? this._model.findStrokeIndexNear(this._pointer.x, this._pointer.y, 28)
                : -1;
        this._ui.setHover(this._hitTestUi(this._pointer.x, this._pointer.y));
        this._syncCursorStyle();
    }

    private _onDown(e?: Laya.Event): void {
        if ((e?.nativeEvent as MouseEvent | undefined)?.button === 2) {
            this._onRightDown();
            return;
        }
        this._unlockAudio();
        if (!this._titleDismissed) this._titleDismissed = true;
        const pt = this._vp.getPointerVirtual();
        this._pointer.x = pt.x;
        this._pointer.y = pt.y;
        this._pointerInCanvas = pt.x >= 0 && pt.x <= W && pt.y >= 0 && pt.y <= H;

        // Instantly skip 0.38s Fail-Beat reveal delay on click!
        if (this._model.levelFailed && this._failRevealTimer > 0) {
            this._failRevealTimer = 0;
            this._resultAnim = 0.28;
            this._syncCursorStyle();
            return;
        }

        const hit = this._hitTestUi(pt.x, pt.y);
        this._ui.setPressed(hit);

        if (this._storyModal) {
            if (hit === 'story_continue' || !VfxDraw.hitRect(pt.x, pt.y, STORY_X, STORY_Y, STORY_W, STORY_H)) {
                this._ui.triggerPop('story_continue', W * 0.5, STORY_BTN_Y + STORY_BTN_H * 0.5, '#FDE047', 58);
                this._dismissStoryModal();
            }
            return;
        }

        if (this._levelMenuOpen) {
            if (hit === 'menu_endless') {
                this._ui.triggerPop('menu_endless', pt.x, pt.y, '#A78BFA', 48);
                this._uiSfx.playClickPop(1.12);
                this._menuView = 'endless';
                return;
            }
            if (hit === 'menu_campaign_tab') {
                this._ui.triggerPop('menu_campaign_tab', pt.x, pt.y, '#F59E0B', 48);
                this._uiSfx.playClickPop(1.12);
                this._menuView = 'campaign';
                return;
            }
            if (hit === 'menu_daily') {
                this._ui.triggerPop('menu_daily', pt.x, pt.y, '#FDE047', 54);
                this._uiSfx.playClickPop(1.22);
                this._loadDailyClean();
                this._levelMenuOpen = false;
                this._syncCursorStyle();
                return;
            }
            if (this._menuView === 'endless') {
                if (hit === 'endless_resume') {
                    this._ui.triggerPop('endless_resume', pt.x, pt.y, CERAMIC_MINT, 54);
                    this._uiSfx.playClickPop(1.2);
                    const targetStage = Math.max(1, this._model.currentEndlessStage);
                    if (this._model.playMode !== 'endless' || this._model.endlessStage !== targetStage || this._model.levelWon) {
                        this._loadEndlessClean(targetStage);
                    }
                    this._levelMenuOpen = false;
                    this._syncCursorStyle();
                    return;
                }
                if (hit === 'endless_newrun') {
                    this._ui.triggerPop('endless_newrun', pt.x, pt.y, '#818CF8', 54);
                    this._uiSfx.playClickPop(1.18);
                    const firstStage = this._model.resetEndlessJourney(true);
                    this._loadEndlessClean(firstStage);
                    this._levelMenuOpen = false;
                    this._syncCursorStyle();
                    return;
                }
                if (hit === 'endless_exit') {
                    this._ui.triggerPop('endless_exit', pt.x, pt.y, CERAMIC_CORAL, 54);
                    this._exitJourneySafely();
                    return;
                }
                if (hit && hit.startsWith('ms_')) {
                    const mi = parseInt(hit.slice(3), 10);
                    const ms = HUB_MILESTONES[mi];
                    if (ms) {
                        const maxReach = Math.max(1, this._model.bestEndlessStage + 1, this._model.currentEndlessStage);
                        if (ms.stage > maxReach) {
                            this._ui.triggerReject(hit);
                            this._sfx.playSoftReject();
                            this._showStageToast(`通关第 ∞${ms.stage - 1} 关即可解锁此节点`, '#94A3B8', '#F8FAFC', false);
                            return;
                        }
                        this._ui.triggerPop(hit, pt.x, pt.y, '#A78BFA', 52);
                        this._uiSfx.playClickPop(1.16);
                        this._loadEndlessClean(ms.stage);
                        this._levelMenuOpen = false;
                        this._syncCursorStyle();
                    }
                    return;
                }
            }
            if (hit === 'menu_story') {
                this._ui.triggerPop('menu_story', pt.x, pt.y, '#C4B5FD', 42);
                this._uiSfx.playClickPop(1.1);
                this._levelMenuOpen = false;
                this._openStoryModal(this._menuChapterTab, 'prologue', null);
                return;
            }
            if (hit && hit.startsWith('tab_')) {
                const tabIdx = parseInt(hit.slice(4), 10);
                if (tabIdx >= 0 && tabIdx < ORBIT_CHAPTERS.length) {
                    this._menuChapterTab = tabIdx;
                    this._menuKeyIdx = ORBIT_CHAPTERS[tabIdx].startIdx;
                    this._ui.triggerPop(hit, pt.x, pt.y, ORBIT_CHAPTERS[tabIdx].accent, 44);
                    this._uiSfx.playClickPop(1.1);
                }
                return;
            }
            if (hit && hit.startsWith('lv_')) {
                const idx = parseInt(hit.slice(3), 10);
                if (!this._model.isLevelUnlocked(idx)) {
                    this._ui.triggerReject(hit);
                    this._sfx.playSoftReject();
                    this._showStageToast(`通关第 ${idx} 关即可解锁`, '#94A3B8', '#F8FAFC', false);
                    return;
                }
                this._ui.triggerPop(hit, pt.x, pt.y, '#FDE047', 52);
                this._uiSfx.playClickPop(1.15);
                this._loadLevelClean(idx, false);
                this._levelMenuOpen = false;
                this._syncCursorStyle();
                return;
            }
            if (hit === 'menu_close' || !VfxDraw.hitRect(pt.x, pt.y, MENU_X, MENU_Y, MENU_W, MENU_H)) {
                this._uiSfx.playClickPop(0.85);
                this._levelMenuOpen = false;
                this._syncCursorStyle();
            }
            return;
        }

        if (this._isShowingResult()) {
            if (hit === 'res_primary') {
                const priX = this._model.levelWon ? W * 0.5 - 82 : RES_PRI_X;
                this._ui.triggerPop('res_primary', priX, RES_BTN_Y, CERAMIC_MINT, 44);
                this._uiSfx.playClickPop(1.2);
                if (this._model.levelWon) {
                    this._advanceNextStageAction();
                } else {
                    this._dismissFailToEdit();
                }
                return;
            }
            if (hit === 'res_undo') {
                this._ui.triggerPop('res_undo', RES_SEC_X, RES_BTN_Y, CERAMIC_SKY, 38);
                this._dismissFailAndUndo();
                return;
            }
            if (hit === 'res_secondary') {
                const secX = this._model.levelWon ? W * 0.5 + 10 : RES_TER_X;
                this._ui.triggerPop('res_secondary', secX, RES_BTN_Y, CERAMIC_GOLD, 38);
                this._uiSfx.playClickPop(0.9);
                this._resetCurrentSpecClean();
                return;
            }
            if (hit === 'res_grid') {
                const gX = this._model.levelWon ? W * 0.5 + 84 : RES_GRID_X;
                this._ui.triggerPop('res_grid', gX, RES_BTN_Y, CERAMIC_SKY, 38);
                this._openJourneyMenu();
                return;
            }
            return;
        }

        if (this._model.levelWon) return;

        if (hit === 'grid_btn') {
            this._ui.triggerPop('grid_btn', TOP_LEFT_X + 42, TOP_CY, CERAMIC_BORDER, 34);
            this._openJourneyMenu();
            return;
        }
        if (hit === 'tier_badge' && this._activeDiff) {
            const tbw = this._getTierBadgeWidth();
            this._ui.triggerPop('tier_badge', TIER_BADGE_X + tbw * 0.5, TOP_CY, this._activeDiff.color, 30);
            this._uiSfx.playClickPop(1.12);
            const tierName = TIER_NAMES[this._activeDiff.tier];
            const archSuffix = this._activeArchetypeLabel ? ` · ${this._activeArchetypeLabel}` : '';
            if (this._model.playMode === 'daily') {
                const dailyInfo = this._activeDailyInfo ?? this._getCachedDailySeed();
                this._showStageToast(
                    `每日神图 · ${dailyInfo.weekdayLabel} · T${this._activeDiff.tier} ${tierName}${archSuffix}`,
                    this._activeDiff.color,
                    '#FFFBEB',
                    false
                );
            } else {
                const toastLabel = this._activeDiff.isMasterTrial
                    ? `★ 大师试炼 · ∞${this._model.endlessStage} · T${this._activeDiff.tier} ${tierName}${archSuffix}`
                    : `∞${this._model.endlessStage} · T${this._activeDiff.tier} ${tierName}${archSuffix}`;
                this._showStageToast(
                    toastLabel,
                    this._activeDiff.color,
                    this._activeDiff.isMasterTrial ? '#FEFCE8' : '#F8F6FF',
                    this._activeDiff.isMasterTrial
                );
            }
            return;
        }
        if (hit === 'mode_endless') {
            this._cancelActiveDrag();
            this._ui.triggerPop('mode_endless', MODE_PILL_X + MODE_PILL_W * 0.25, TOP_CY, '#818CF8', 34);
            this._uiSfx.playClickPop(1.18);
            if (this._model.playMode === 'endless') {
                this._openJourneyMenu('endless');
            } else {
                this._loadEndlessClean(Math.max(1, this._model.currentEndlessStage));
            }
            return;
        }
        if (hit === 'mode_daily') {
            this._cancelActiveDrag();
            this._ui.triggerPop('mode_daily', MODE_PILL_X + MODE_PILL_W * 0.75, TOP_CY, CERAMIC_GOLD, 34);
            this._uiSfx.playClickPop(1.18);
            if (this._model.playMode === 'daily') {
                this._loadEndlessClean(Math.max(1, this._model.currentEndlessStage));
            } else {
                this._loadDailyClean();
            }
            return;
        }
        if (hit === 'stalled_btn') {
            this._togglePlayAction();
            return;
        }
        if (hit === 'sound_btn') {
            this._sfx.muted = !this._sfx.muted;
            this._uiSfx.muted = this._sfx.muted;
            this._ui.triggerPop('sound_btn', SOUND_BTN_X, SOUND_BTN_Y, CERAMIC_SKY, 32);
            if (this._sfx.muted) {
                this._sfx.setBgmState('muted');
            } else {
                this._unlockAudio();
                this._syncBgmState();
                this._uiSfx.playClickPop(1.15);
            }
            return;
        }
        if (hit === 'play_btn') {
            this._togglePlayAction();
            return;
        }
        if (hit === 'hint_btn') {
            this._toggleHintAction();
            return;
        }
        if (hit === 'tool_0') {
            this._selectBrush('normal', 0, 1.0);
            return;
        }
        if (hit === 'tool_1') {
            this._selectBrush('bounce', 1, 1.15);
            return;
        }
        if (hit === 'tool_2') {
            this._selectBrush('boost', 2, 1.3);
            return;
        }
        if (hit === 'tool_3') {
            this._selectEraseAction();
            return;
        }
        if (hit === 'tool_4') {
            this._undoAction();
            return;
        }
        if (hit === 'tool_5') {
            this._redoAction();
            return;
        }
        if (hit === 'tool_6') {
            this._resetAction();
            return;
        }

        // Instant retry loop: clicking the empty canvas mid-flight immediately resets Buddy (preserving ghost trail) back to edit mode!
        if (this._model.simulating || this._launchWindupActive) {
            if (!this._isOverAnyHudElement(pt.x, pt.y)) {
                this._ui.spawnRipple(pt.x, pt.y, CERAMIC_MINT, 34);
                this._resetFlightToEdit();
            }
            return;
        }

        this._snapCameraToEdit();
        if (this._model.tool === 'draw') {
            if (this._isPointBlockedFromDrawing(pt.x, pt.y)) {
                if (this._isOverBuddyStart(pt.x, pt.y)) {
                    this._buddyStartClampFlash = 0.7;
                    this._ui.spawnRipple(pt.x, pt.y, '#FB7185', 28);
                    this._sfx.playSoftReject();
                }
                return;
            }
            const snapPt = this._findSnapEndpoint(pt.x, pt.y, this._model.inkKind);
            const startX = snapPt ? snapPt.x : pt.x;
            const startY = snapPt ? snapPt.y : pt.y;
            this._inkEmptyFeedbackFired = false;
            this._dragEndSnapPt = null;
            this._wasAboveParOnDrag = this._model.isParInkEarned();
            this._activeStroke = this._model.startStroke(startX, startY);
            if (this._activeStroke) {
                this._hintRibbonDismissed = true;
                this._rulerStartPt = { x: startX, y: startY };
                this._lastDrawPt.x = startX;
                this._lastDrawPt.y = startY;
                this._lastDrawTime = this._time;
                const pan = this._panFromX(startX);
                if (snapPt) {
                    this._sfx.playSnapLock(pan);
                    this._spawnBurstRing(startX, startY, this._activeStroke.color, 24, 0.18);
                } else {
                    this._sfx.playDrawTick(this._activeStroke.kind, 180, 0, pan);
                }
                this._ui.spawnRipple(startX, startY, this._activeStroke.color, 26);
                this._spawnPaintDroplets(startX, startY, 0, -1, 180, this._activeStroke.color, 3);
            } else {
                this._wasAboveParOnDrag = false;
                this._inkEmptyFeedbackFired = true;
                this._triggerInkEmptyFeedback(pt.x, pt.y);
            }
        } else {
            this._erasing = true;
            this._pushEraseRibbonPoint(pt.x, pt.y);
            this._eraseStrokeAtWithJuice(pt.x, pt.y);
        }
    }

    private _onMove(): void {
        const pt = this._vp.getPointerVirtual();
        this._pointer.x = pt.x;
        this._pointer.y = pt.y;
        this._pointerInCanvas = pt.x >= 0 && pt.x <= W && pt.y >= 0 && pt.y <= H;

        if (!this._activeStroke && !this._erasing && !this._rightErasing) {
            const hit = this._hitTestUi(pt.x, pt.y);
            if (this._ui.setHover(hit)) {
                this._uiSfx.playHoverTick();
            }
            this._syncCursorStyle();
        }
        if (this._model.simulating || this._launchWindupActive) {
            this._eraseHoverIdx = -1;
            return;
        }
        if ((this._model.tool === 'erase' || this._rightErasing) && !this._isAnyModalOpen() && !this._isShowingResult()) {
            this._eraseHoverIdx = this._model.findStrokeIndexNear(pt.x, pt.y, 28);
        } else {
            this._eraseHoverIdx = -1;
        }

        if (this._activeStroke) {
            if (!this._sfx.muted && (!this._sfx.getContext() || this._sfx.getContext()?.state !== 'running')) {
                this._unlockAudio();
            }
            // Mid-drag HUD & Safe Canvas Margin Clamping so strokes never disappear behind top/bottom capsules!
            let drawX = Math.max(12, Math.min(W - 12, pt.x));
            let drawY = Math.max(60, Math.min(H - 86, pt.y));

            // Mid-Drag Buddy Protection with Smooth Circular Tangent Slide (never abruptly freezes diagonal strokes!)
            const bs = this._model.spec.ballStart;
            const safeR = ORBIT_BALL_RADIUS + 10;
            const lastPt = this._activeStroke.points[this._activeStroke.points.length - 1];
            const distToBuddy = Math.hypot(drawX - bs.x, drawY - bs.y);
            if (distToBuddy < safeR) {
                let nx = distToBuddy > 0.01 ? (drawX - bs.x) / distToBuddy : lastPt.x - bs.x;
                let ny = distToBuddy > 0.01 ? (drawY - bs.y) / distToBuddy : lastPt.y - bs.y;
                const nLen = Math.hypot(nx, ny) || 1;
                nx /= nLen;
                ny /= nLen;
                drawX = bs.x + nx * safeR;
                drawY = bs.y + ny * safeR;
                this._buddyStartClampFlash = Math.max(this._buddyStartClampFlash, 0.55);
            }
            const segHit = pointToSegmentDistance(bs.x, bs.y, lastPt.x, lastPt.y, drawX, drawY);
            if (segHit.dist < safeR - 1.5) {
                // Smoothly route along the outer perimeter of Buddy's safe ring instead of stalling the brush!
                const cx = segHit.cx - bs.x;
                const cy = segHit.cy - bs.y;
                const cLen = Math.hypot(cx, cy);
                const px = cLen > 0.01 ? cx / cLen : -(drawY - lastPt.y);
                const py = cLen > 0.01 ? cy / cLen : drawX - lastPt.x;
                const pLen = Math.hypot(px, py) || 1;
                drawX = bs.x + (px / pLen) * (safeR + 1.5);
                drawY = bs.y + (py / pLen) * (safeR + 1.5);
                this._buddyStartClampFlash = Math.max(this._buddyStartClampFlash, 0.6);
            }

            // Live End-of-Stroke Magnetic Snap detection (excluding _activeStroke!)
            let nextEndSnap: Vec2 | null = null;
            if (this._activeStroke.points.length >= 2) {
                const cand = this._findSnapEndpoint(drawX, drawY, this._activeStroke.kind, 22);
                if (cand) {
                    const snapSeg = pointToSegmentDistance(bs.x, bs.y, lastPt.x, lastPt.y, cand.x, cand.y);
                    if (snapSeg.dist >= safeR - 1.5) {
                        nextEndSnap = cand;
                    }
                }
            }
            this._dragEndSnapPt = nextEndSnap;

            // Precision Shift-Ruler Straight-Line Mode: holding Shift builds a silky straight bridge/trampoline/ramp!
            let extended = false;
            const dx = drawX - this._lastDrawPt.x;
            const dy = drawY - this._lastDrawPt.y;
            const moveDist = Math.hypot(dx, dy);
            if (this._shiftHeld && this._rulerStartPt) {
                const r0 = this._rulerStartPt;
                const rdx = drawX - r0.x;
                const rdy = drawY - r0.y;
                const rTotal = Math.hypot(rdx, rdy);
                if (rTotal >= 10) {
                    const mult = INK_COST_MULT[this._activeStroke.kind];
                    const budgetWithoutThis = Math.max(0, this._model.getRemainingInk() + this._activeStroke.cost);
                    const maxLen = budgetWithoutThis / mult;
                    const useLen = Math.min(rTotal, maxLen);
                    const tx = r0.x + (rdx / rTotal) * useLen;
                    const ty = r0.y + (rdy / rTotal) * useLen;
                    if (pointToSegmentDistance(bs.x, bs.y, r0.x, r0.y, tx, ty).dist >= safeR - 1.5) {
                        const subSteps = Math.max(2, Math.ceil(useLen / 18));
                        const pts: Vec2[] = [];
                        for (let s = 0; s <= subSteps; s++) {
                            const f = s / subSteps;
                            pts.push({ x: r0.x + (tx - r0.x) * f, y: r0.y + (ty - r0.y) * f });
                        }
                        this._activeStroke.points = pts;
                        this._activeStroke.length = useLen;
                        this._activeStroke.cost = useLen < rTotal ? budgetWithoutThis : useLen * mult;
                        extended = moveDist >= 8;
                    }
                }
            } else {
                extended = this._model.extendStroke(this._activeStroke, drawX, drawY);
            }

            if (extended) {
                this._previewDirty = true;
                const elapsed = Math.max(0.012, this._time - this._lastDrawTime);
                const drawSpeed = moveDist / elapsed;
                const prog = Math.min(1, this._activeStroke.length / Math.max(260, this._model.spec.inkBudget * 0.45));
                this._sfx.playDrawTick(this._activeStroke.kind, drawSpeed, prog, this._panFromX(drawX));
                const invD = moveDist > 0.5 ? 1 / moveDist : 0;
                const dirX = invD > 0 ? dx * invD : 1;
                const dirY = invD > 0 ? dy * invD : 0;
                const dropCount = drawSpeed > 520 ? 3 : 2;
                this._spawnPaintDroplets(drawX, drawY, dirX, dirY, drawSpeed, this._activeStroke.color, dropCount);
                this._lastDrawPt.x = drawX;
                this._lastDrawPt.y = drawY;
                this._lastDrawTime = this._time;
                if (this._wasAboveParOnDrag && !this._model.isParInkEarned()) {
                    this._wasAboveParOnDrag = false;
                    this._sfx.playParDip();
                    this._spawnGoldenSparkleBurst(drawX, drawY, 5, false);
                }
                if (this._model.getRemainingInk() < 1.5 && !this._inkEmptyFeedbackFired) {
                    this._inkEmptyFeedbackFired = true;
                    this._triggerInkEmptyFeedback(drawX, drawY);
                }
            } else if (moveDist >= 10 && this._model.getRemainingInk() < 2.0 && !this._inkEmptyFeedbackFired) {
                this._inkEmptyFeedbackFired = true;
                this._triggerInkEmptyFeedback(drawX, drawY);
            }
        } else if (this._erasing || this._rightErasing) {
            this._pushEraseRibbonPoint(pt.x, pt.y);
            this._eraseStrokeAtWithJuice(pt.x, pt.y);
        }
    }

    private _onUp(e?: Laya.Event): void {
        if ((e?.nativeEvent as MouseEvent | undefined)?.button === 2) {
            this._onRightUp();
            return;
        }
        this._ui.setPressed(null);
        // Preserve active right-click erase if user releases LMB while holding RMB!
        this._cancelActiveDrag(true, false);
        if (this._pointerInCanvas) {
            this._ui.setHover(this._hitTestUi(this._pointer.x, this._pointer.y));
        }
        this._syncCursorStyle();
    }

    private _onPointerExit(): void {
        this._pointerInCanvas = false;
        this._eraseHoverIdx = -1;
        this._rightErasing = false;
        this._ui.setHover(null);
        this._ui.setPressed(null);
        this._cancelActiveDrag(true);
        this._syncCursorStyle();
    }

    private _onOut(): void {
        this._onPointerExit();
    }

    private _onFrame(rawDt: number): void {
        const dt = Math.min(ORBIT_MAX_FRAME_DT, Math.max(0, rawDt));
        this._accum += dt;
        let steps = 0;
        while (this._accum >= ORBIT_FIXED_DT && steps < 4) {
            this._stepFixed(ORBIT_FIXED_DT);
            this._accum -= ORBIT_FIXED_DT;
            steps++;
        }
        if (steps === 4 && this._accum > ORBIT_FIXED_DT) this._accum = 0;
        if (!this._model.simulating) this._refreshPreviewIfNeeded();
        this._render(this._accum / ORBIT_FIXED_DT);
    }

    private _stepFixed(dt: number): void {
        this._time += dt;
        this._previewThrottleAccum += dt;
        if (this._stageTransitionTimer > 0) {
            this._stageTransitionTimer = Math.max(0, this._stageTransitionTimer - dt);
        }
        if (this._titleDismissed && this._titleOverlayAlpha > 0) {
            this._titleOverlayAlpha = Math.max(0, this._titleOverlayAlpha - dt * 3.8);
        }
        if (this._winLockPulse > 0) {
            this._winLockPulse = Math.max(0, this._winLockPulse - dt * 1.9);
        }
        for (let gi = 0; gi < this._gateUnlockWave.length; gi++) {
            if (this._gateUnlockWave[gi] > 0) {
                this._gateUnlockWave[gi] = Math.max(0, this._gateUnlockWave[gi] - dt * 2.1);
            }
        }
        for (const tc of this._trickCallouts) {
            if (!tc.active) continue;
            tc.life -= dt;
            tc.y -= dt * 20;
            if (tc.life <= 0 || this._model.levelFailed) {
                tc.active = false;
                tc.life = 0;
            }
        }
        this._sfx.tick(dt);
        this._syncBgmState();
        this._ui.update(dt);

        this._dailySeedRefreshAccum += dt;
        if (this._dailySeedRefreshAccum >= 60) {
            this._refreshCachedDailySeed();
        }
        if (this._stageToast) {
            this._stageToast.life -= dt;
            if (this._stageToast.life <= 0) this._stageToast = null;
        }
        if (this._fullStarHaloTimer > 0) {
            this._fullStarHaloTimer = Math.max(0, this._fullStarHaloTimer - dt);
        }
        if (this._fullStarBanner.active) {
            this._fullStarBanner.life -= dt;
            if (this._fullStarBanner.life <= 0 || this._model.levelFailed) {
                this._fullStarBanner.active = false;
                this._fullStarBanner.life = 0;
            } else {
                const bCur = this._model.ball;
                const age = this._fullStarBanner.maxLife - this._fullStarBanner.life;
                const targetX = Math.max(82, Math.min(W - 82, bCur.x));
                const targetY = Math.max(76, Math.min(H - 94, bCur.y - 46 - Math.min(18, age * 15)));
                this._fullStarBanner.x += (targetX - this._fullStarBanner.x) * Math.min(1, dt * 10);
                this._fullStarBanner.y += (targetY - this._fullStarBanner.y) * Math.min(1, dt * 10);
            }
        }

        // 2D elastic spring restoring Buddy's squash-and-stretch (holds peak impact/portal pose across 38ms hitstop!)
        if (!this._launchWindupActive && this._hitstop <= 0) {
            const stiffness = 195;
            const damping = 16.5;
            const ax = (1 - this._buddyScaleX) * stiffness - this._buddyScaleVx * damping;
            const ay = (1 - this._buddyScaleY) * stiffness - this._buddyScaleVy * damping;
            this._buddyScaleVx += ax * dt;
            this._buddyScaleVy += ay * dt;
            this._buddyScaleX = Math.max(0.42, Math.min(1.55, this._buddyScaleX + this._buddyScaleVx * dt));
            this._buddyScaleY = Math.max(0.62, Math.min(1.55, this._buddyScaleY + this._buddyScaleVy * dt));
        }

        if (this._parCrownPop > 0) {
            this._parCrownPop = Math.max(0, this._parCrownPop - dt * 2.1);
        }
        if (this._inkPillWiggle > 0) {
            this._inkPillWiggle = Math.max(0, this._inkPillWiggle - dt * 3.6);
        }
        if (this._crystalFlashTimer > 0) {
            this._crystalFlashTimer = Math.max(0, this._crystalFlashTimer - dt);
        }
        if (this._buddyStartClampFlash > 0) {
            this._buddyStartClampFlash = Math.max(0, this._buddyStartClampFlash - dt * 2.6);
        }
        if (this._model.levelFailed && this._failRevealTimer > 0) {
            this._failRevealTimer = Math.max(0, this._failRevealTimer - dt);
        }

        // Advance per-platform spring squash (bouncy pink clouds + hard taps)
        for (const ps of this._platSquash) {
            if (ps.amp > 0.005) {
                ps.phase += dt * 30;
                ps.amp *= Math.exp(-7.5 * dt);
                if (ps.amp < 0.005) ps.amp = 0;
            }
        }
        this._stepRampFlora(dt);

        // Advance 240ms luminous portal prism arcs
        for (const arc of this._portalArcs) {
            if (!arc.active) continue;
            arc.life -= dt;
            if (arc.life <= 0) arc.active = false;
        }

        // Decay zero-alloc 10-point eraser sweep ribbon
        let ribbonAlive = false;
        for (let i = 0; i < this._eraseRibbon.length; i++) {
            const rp = this._eraseRibbon[i];
            if (rp.life > 0) {
                rp.life = Math.max(0, rp.life - dt);
                if (rp.life > 0) ribbonAlive = true;
            }
        }
        if (!ribbonAlive && !this._erasing && !this._rightErasing) {
            this._eraseRibbonCount = 0;
        }

        // Smoothly accelerate curly wind-swirl phase when Buddy rides inside any WindZone
        const bFlow = this._model.ball;
        let ridingWind = false;
        if (this._model.simulating && !this._model.levelWon && bFlow.alive && this._model.spec.winds) {
            for (const wz of this._model.spec.winds) {
                if (bFlow.x >= wz.x && bFlow.x <= wz.x + wz.w && bFlow.y >= wz.y && bFlow.y <= wz.y + wz.h) {
                    ridingWind = true;
                    break;
                }
            }
        }
        this._windFlowSpeed += ((ridingWind ? 2.45 : 1.15) - this._windFlowSpeed) * Math.min(1, dt * 6.5);
        this._windFlowPhase += dt * this._windFlowSpeed;

        // Smooth wormhole vortex spin ramp (2.2 -> 6.5) as Buddy approaches within radius + 95px (portalCooldown <= 0)
        const portals = this._model.spec.portals;
        if (portals) {
            const canSuck = this._model.simulating && !this._model.levelWon && bFlow.alive && bFlow.portalCooldown <= 0;
            for (let pi = 0; pi < portals.length && pi < 4; pi++) {
                const portal = portals[pi];
                for (let side = 0; side < 2; side++) {
                    const idx = pi * 2 + side;
                    const node = side === 0 ? portal.a : portal.b;
                    let targetProx = 0;
                    if (canSuck) {
                        const d = Math.hypot(bFlow.x - node.x, bFlow.y - node.y);
                        const senseR = portal.radius + 95;
                        if (d < senseR) {
                            targetProx = Math.max(0, Math.min(1, 1 - Math.max(0, d - portal.radius) / 95));
                        }
                    }
                    this._portalProx[idx] += (targetProx - this._portalProx[idx]) * Math.min(1, dt * 12);
                    const spinRate = 2.2 + this._portalProx[idx] * (6.5 - 2.2);
                    this._portalSpinPhase[idx] += dt * spinRate;
                }
            }
        }

        // Speed-paced Buddy jump animation frame accumulation (7 + min(9, speed * 0.012) fps)
        if (this._model.simulating || this._model.levelWon) {
            const jumpSpd = this._model.levelWon ? 480 : Math.hypot(bFlow.vx, bFlow.vy);
            const jumpFps = 7 + Math.min(9, jumpSpd * 0.012);
            this._buddyJumpAnimFrame = (this._buddyJumpAnimFrame + dt * jumpFps) % 6;
        } else {
            this._buddyJumpAnimFrame = 0;
        }

        // Decay mechanic-infused leading trail tint timers
        if (this._trailBoostTint > 0) this._trailBoostTint = Math.max(0, this._trailBoostTint - dt * 2.2);
        if (this._trailBounceTint > 0) this._trailBounceTint = Math.max(0, this._trailBounceTint - dt * 2.4);
        if (!this._model.simulating || this._model.levelWon || this._model.levelFailed) {
            this._trailGoalWellTint = Math.max(0, this._trailGoalWellTint - dt * 3.8);
        }

        // Clamped World Camera Rig + Damped World-Only Directional Shake + Sky Parallax
        this._stepCameraRig(dt);

        const inSlowMo = this._slowMoTimer > 0;
        this._sfx.setSlowMoFilter(inSlowMo);
        if (this._slowMoTimer > 0) {
            this._slowMoTimer = Math.max(0, this._slowMoTimer - dt);
        }

        // Smooth liquid ink trailing delta gauge
        const inkRatio = this._model.getRemainingInk() / Math.max(1, this._model.spec.inkBudget);
        this._inkTrail += (inkRatio - this._inkTrail) * Math.min(1, dt * 5.5);

        for (let i = 0; i < 3; i++) {
            if (this._starPopAnim[i] > 0) this._starPopAnim[i] = Math.max(0, this._starPopAnim[i] - dt * 2.6);
        }

        if (this._levelMenuOpen) {
            this._menuAnim = Math.min(1, this._menuAnim + dt * 3.8);
        }
        if (this._storyModal) {
            this._storyAnim = Math.min(1, this._storyAnim + dt * 3.6);
        }

        const showingRes = this._isShowingResult();
        if (!showingRes) {
            if (this._wasShowingResult) {
                this._wasShowingResult = false;
                this._syncCursorStyle();
            }
        } else if (!this._wasShowingResult) {
            this._wasShowingResult = true;
            this._resultAnim = Math.max(this._resultAnim, 0);
            this._resultStarChimed = 0;
            this._resultParChimed = false;
            this._resultBestChimed = false;
            this._syncCursorStyle();
        }
        if (showingRes) {
            this._resultAnim = Math.min(1.4, this._resultAnim + dt * 2.4);
            if (this._model.levelWon) {
                const earned = Math.max(1, this._model.getCollectedStarCount());
                const thresholds = [0.22, 0.52, 0.82];
                for (let i = 0; i < earned; i++) {
                    if (this._resultAnim >= thresholds[i] && this._resultStarChimed <= i) {
                        this._resultStarChimed = i + 1;
                        this._uiSfx.playStarPop(i);
                        this._spawnMiniStarConfetti(W * 0.5 + (i - 1) * 74, 258 - (i === 1 ? 14 : 0), 12, 190, true);
                    }
                }
                // Personal-Best Endless celebratory sparkle burst on Victory Card!
                if (this._isNewEndlessBest && this._resultAnim >= 0.68 && !this._resultBestChimed) {
                    this._resultBestChimed = true;
                    this._spawnGoldenSparkleBurst(W * 0.5, 386, 14, true);
                }
                // 4th staggered pop beat for PAR Crown on the Result Card!
                if (this._model.isParInkEarned() && this._resultAnim >= 1.04 && !this._resultParChimed) {
                    this._resultParChimed = true;
                    this._sfx.playParCrown();
                    this._spawnGoldenSparkleBurst(W * 0.5 + 32, 334, 16, true);
                }
            }
        }

        // Update elastic star magnet pops (starburst flare at origin -> magnetic zip to Buddy!)
        const bNow = this._model.ball;
        for (const sp of this._starMagnetPops) {
            if (!sp.active) continue;
            sp.life -= dt;
            if (sp.life <= 0) {
                sp.active = false;
                continue;
            }
            const prog = 1 - sp.life / sp.maxLife;
            // Brief 20% starburst bloom beat at origin, then snappy magnetic zip into Buddy
            const pullT = Math.max(0, Math.min(1, (prog - 0.16) / 0.72));
            const ease = pullT * pullT;
            sp.x = sp.startX + (bNow.x - sp.startX) * ease;
            sp.y = sp.startY + (bNow.y - sp.startY) * ease;
        }

        const partDt = inSlowMo ? dt * 0.56 : dt;
        for (const p of this._sparks) {
            if (!p.active) continue;
            const pdt = p.screenSpace ? dt : partDt;
            if (p.drag > 0) {
                const damp = Math.exp(-p.drag * pdt);
                p.vx *= damp;
                p.vy *= damp;
            }
            p.vy += p.gravity * pdt;
            p.x += p.vx * pdt;
            p.y += p.vy * pdt;
            p.rot += p.vRot * pdt;
            p.life -= pdt;
            if (p.life <= 0) p.active = false;
        }
        for (const r of this._burstRings) {
            if (!r.active) continue;
            r.life -= dt;
            if (r.life <= 0) r.active = false;
            else r.r = 10 + (r.maxR - 10) * (1 - r.life / r.maxLife);
        }

        // 110ms Launch Anticipation Crouch (purely presentation-side before deterministic model.launch())
        if (this._launchWindupActive) {
            this._launchWindupTimer += dt;
            const p = Math.min(1, this._launchWindupTimer / LAUNCH_ANTICIPATION_DUR);
            const crouchT = Math.sin(p * Math.PI * 0.5);
            this._buddyScaleX = 1 + 0.24 * crouchT;
            this._buddyScaleY = 1 - 0.24 * crouchT;
            this._buddySquashAngle = 0;
            this._stepBuddyRig(dt);
            if (this._launchWindupTimer >= LAUNCH_ANTICIPATION_DUR) {
                this._executeImmediateLaunch();
            }
            this._model.stepStrokeSprings(dt);
            return;
        }

        // Crisp 38ms kinesthetic micro-hitstop on Trampoline Launch / Wormhole Warp / Switch Unlock / Crystal Crash!
        if (this._hitstop > 0) {
            this._hitstop = Math.max(0, this._hitstop - dt);
            return;
        }

        const simDt = inSlowMo ? dt * CELEBRATION_SLOWMO_SCALE : dt;

        if (this._model.levelWon) {
            this._model.stepStrokeSprings(dt);
            if (this._model.victoryTimer > 0) {
                this._model.stepVictoryOrbit(simDt);
                if (Math.random() < 0.62) {
                    this._spawnMiniStarConfetti(this._model.ball.x, this._model.ball.y, 2, 145, false);
                }
            } else if (!this._isShowcaseMode) {
                // Keep Buddy joyfully orbiting the Sunny Goal Planet behind the frosted Result Card!
                this._model.stepVictoryOrbit(dt * 0.42);
            }
            this._stepBuddyRig(dt);
            return;
        }

        if (this._model.simulating && !this._model.levelWon && !this._model.levelFailed) {
            this._runFlightTime += simDt;
            let uncollectedMask = 0;
            for (let i = 0; i < this._model.stars.length; i++) {
                if (!this._model.stars[i].collected) uncollectedMask |= 1 << i;
            }
            const starsBefore = this._model.getCollectedStarCount();
            const parBefore = this._isStageParEarned();
            const bestEndlessBefore = this._model.bestEndlessStage;
            const prevGates = this._model.gateUnlocked.slice();
            const ev = this._model.stepPhysics(simDt);
            const bn = ev.bounceNormal;
            const panNow = this._panFromX(this._model.ball.x);
            const squashAng = bn ? Math.atan2(bn.y, bn.x) + Math.PI * 0.5 : 0;

            if (ev.bouncedPlatIdx !== undefined && this._platSquash[ev.bouncedPlatIdx]) {
                const plat = this._model.spec.platforms[ev.bouncedPlatIdx];
                if (plat?.bouncy) {
                    this._platSquash[ev.bouncedPlatIdx].amp = 1.0;
                    this._platSquash[ev.bouncedPlatIdx].phase = 0;
                    this._spawnCloudPoofs(
                        this._model.ball.x,
                        this._model.ball.y + 10,
                        bn ? bn.x : 0,
                        bn ? bn.y : -1,
                        '#FCE7F3',
                        11
                    );
                } else if ((ev.bounceSpeed ?? 0) > 195) {
                    this._platSquash[ev.bouncedPlatIdx].amp = Math.max(this._platSquash[ev.bouncedPlatIdx].amp, 0.24);
                    this._platSquash[ev.bouncedPlatIdx].phase = 0;
                }
            }

            if (ev.bounceStrong) {
                const chainIdx = this._runBounces;
                this._runBounces++;
                this._trailBounceTint = 1.0;
                this._setBuddyScale(1.36, 0.72, squashAng);
                const impNorm = Math.min(1.5, 0.85 + (ev.bounceSpeed ?? 320) / 520);
                this._buddyRig.applyImpact(bn ? bn.x : 0, bn ? bn.y : -1, impNorm, 0.22);
                this._hitstop = 0.038;
                this._punchCamera(bn ? bn.x : 0, bn ? bn.y : -1, 6.8);
                // Juicy pearl-cream marshmallow droplets spraying tangentially off Buddy's squishing rim!
                this._spawnPaintDroplets(
                    this._model.ball.x,
                    this._model.ball.y,
                    bn ? bn.x : 0,
                    bn ? bn.y : -1,
                    240,
                    '#FFFBF0',
                    4
                );
                if (ev.bouncedKind === 'cloud') {
                    this._runCloudBounces++;
                    this._sfx.playCloudBoing(ev.bounceSpeed ?? 340, panNow, chainIdx);
                    this._spawnSparks(this._model.ball.x, this._model.ball.y, '#F9A8D4', 12);
                    this._spawnBurstRing(this._model.ball.x, this._model.ball.y, '#F472B6', 50);
                } else {
                    this._sfx.playBoing(ev.bounceSpeed ?? 320, panNow, chainIdx);
                    this._spawnSparks(this._model.ball.x, this._model.ball.y, '#F472B6', 12);
                    this._spawnBurstRing(this._model.ball.x, this._model.ball.y, '#F472B6', 44);
                }
                if (this._runBounces >= 2) {
                    this._spawnTrickCallout(
                        `弹跳 ×${this._runBounces}!`,
                        this._model.ball.x,
                        this._model.ball.y,
                        '#EC4899',
                        '#FDF2F8',
                        '#BE185D'
                    );
                }
            } else if (ev.bounced) {
                const chainIdx = this._runBounces;
                this._trailBounceTint = Math.max(this._trailBounceTint, 0.72);
                this._setBuddyScale(1.22, 0.82, squashAng);
                const impNorm = Math.min(1.05, 0.35 + (ev.bounceSpeed ?? 220) / 520);
                this._buddyRig.applyImpact(bn ? bn.x : 0, bn ? bn.y : -1, impNorm, 0.12);
                if (ev.bouncedKind === 'gate') {
                    this._sfx.playGatePing(panNow);
                    this._spawnSparks(this._model.ball.x, this._model.ball.y, '#FDE047', 10);
                    this._spawnBurstRing(this._model.ball.x, this._model.ball.y, '#F59E0B', 38);
                } else {
                    this._sfx.playBounce(ev.bounceSpeed ?? 240, panNow, chainIdx);
                    this._spawnSparks(this._model.ball.x, this._model.ball.y, '#FFFFFF', 6);
                    if ((ev.bounceSpeed ?? 0) > 150 && bn) {
                        this._spawnCloudPoofs(
                            this._model.ball.x - bn.x * ORBIT_BALL_RADIUS * 0.75,
                            this._model.ball.y - bn.y * ORBIT_BALL_RADIUS * 0.75,
                            bn.x,
                            bn.y,
                            '#FFFFFF',
                            4
                        );
                    }
                }
            }
            if (ev.boosted) {
                this._trailBoostTint = 1.0;
                const spdNow = Math.hypot(this._model.ball.vx, this._model.ball.vy);
                this._sfx.playBoostZip(spdNow, panNow);
                this._spawnBoostStreaks(this._model.ball.x, this._model.ball.y, this._model.ball.vx, this._model.ball.vy);
            }
            const inGoalWell = ev.inGravityWell === 'goal';
            this._trailGoalWellTint += ((inGoalWell ? 1 : 0) - this._trailGoalWellTint) * Math.min(1, dt * (inGoalWell ? 9.5 : 4.2));
            if (ev.rolling && ev.contactNormal) {
                const cn = ev.contactNormal;
                const rSpd = ev.rollingSpeed ?? 0;
                const rKind = ev.rollingKind ?? 'platform';
                this._rollingBlend += (1 - this._rollingBlend) * Math.min(1, dt * 14);
                if (cn.y < -0.25) {
                    const targetSlope = Math.max(-0.58, Math.min(0.58, Math.atan2(cn.x, -cn.y)));
                    this._rollingSlopeAngle += (targetSlope - this._rollingSlopeAngle) * Math.min(1, dt * 14);
                }
                if (rSpd > 90) {
                    this._sfx.playRollTick(rSpd, rKind);
                    this._rollSparkAccum += dt * Math.min(18, (rSpd - 80) * 0.036);
                    if (this._rollSparkAccum >= 1) {
                        this._rollSparkAccum -= Math.floor(this._rollSparkAccum);
                        const bCur = this._model.ball;
                        const contactX = bCur.x - cn.x * (ORBIT_BALL_RADIUS - 2);
                        const contactY = bCur.y - cn.y * (ORBIT_BALL_RADIUS - 2);
                        this._spawnRollingContactMote(contactX, contactY, bCur.vx, bCur.vy, cn.x, cn.y, rKind);
                    }
                }
            } else {
                this._rollingBlend += (0 - this._rollingBlend) * Math.min(1, dt * 9.5);
                this._rollingSlopeAngle += (0 - this._rollingSlopeAngle) * Math.min(1, dt * 6);
                this._rollSparkAccum = 0;
            }
            if (ev.inWind) {
                this._sfx.playWindWhoosh();
                if (Math.random() < 0.35) this._spawnSparks(this._model.ball.x, this._model.ball.y, '#BAE6FD', 2);
            }
            const airSpd = Math.hypot(this._model.ball.vx, this._model.ball.vy);
            if (!ev.rolling && airSpd > 520) {
                this._sfx.playAeroWhisper((airSpd - 520) / 420, panNow);
            }
            if (ev.inGravityWell && (ev.gravityIntensity ?? 0) > 0.32) {
                this._sfx.playGravityShimmer(ev.inGravityWell === 'repel', ev.gravityIntensity ?? 0.5);
            }
            if (ev.switchTriggered) {
                this._punchCamera(0, -1, 5.5);
                this._hitstop = 0.038;
                this._sfx.playSwitchUnlock(panNow);
                for (let gi = 0; gi < this._model.gateUnlocked.length; gi++) {
                    if (!prevGates[gi] && this._model.gateUnlocked[gi]) {
                        this._gateUnlockWave[gi] = 1.0;
                    }
                }
                if (ev.switchPos) {
                    this._spawnSparks(ev.switchPos.x, ev.switchPos.y, '#FDE047', 18);
                    this._spawnBurstRing(ev.switchPos.x, ev.switchPos.y, CERAMIC_MINT, 54);
                    this._spawnTrickCallout('屏障解除!', ev.switchPos.x, ev.switchPos.y, '#10B981', '#ECFDF5', '#047857');
                }
            }
            this._lastRolling = Boolean(ev.rolling && ev.contactNormal);
            this._lastRollingSpeed = ev.rollingSpeed ?? 0;
            if (ev.rolling && ev.contactNormal) {
                this._lastContactNx = ev.contactNormal.x;
                this._lastContactNy = ev.contactNormal.y;
            }
            this._lastInGravityWell = ev.inGravityWell;
            this._lastGravityIntensity = ev.gravityIntensity ?? 0;
            this._lastInWind = ev.inWind;
            this._lastWindFx = 0;
            this._lastWindFy = 0;
            if (ev.inWind && this._model.spec.winds) {
                const bW = this._model.ball;
                for (const wz of this._model.spec.winds) {
                    if (bW.x >= wz.x && bW.x <= wz.x + wz.w && bW.y >= wz.y && bW.y <= wz.y + wz.h) {
                        this._lastWindFx += wz.fx;
                        this._lastWindFy += wz.fy;
                    }
                }
            }
            if (ev.warped) {
                this._runWarps++;
                const exitAng = Math.atan2(this._model.ball.vy, this._model.ball.vx);
                this._setBuddyScale(1.42, 0.54, exitAng);
                this._buddyRig.onPortalWarp(this._model.ball.x, this._model.ball.y, this._model.ball.vx, this._model.ball.vy);
                this._punchCamera(this._model.ball.vx, this._model.ball.vy, 5.8);
                this._hitstop = 0.038;
                this._sfx.playWarp(this._panFromX(this._model.ball.x));
                const col = ev.warpColor ?? '#C084FC';
                if (ev.warpFrom && ev.warpTo) {
                    this._spawnPortalPrismArc(ev.warpFrom.x, ev.warpFrom.y, ev.warpTo.x, ev.warpTo.y, col);
                }
                if (ev.warpFrom) {
                    this._spawnSparks(ev.warpFrom.x, ev.warpFrom.y, col, 14);
                    this._spawnBurstRing(ev.warpFrom.x, ev.warpFrom.y, col, 46);
                }
                if (ev.warpTo) {
                    this._spawnSparks(ev.warpTo.x, ev.warpTo.y, '#FFFFFF', 14);
                    this._spawnBurstRing(ev.warpTo.x, ev.warpTo.y, '#FFFFFF', 46);
                    this._spawnTrickCallout('星门跃迁!', ev.warpTo.x, ev.warpTo.y, '#A855F7', '#F5F3FF', '#6D28D9');
                }
            }
            if (ev.starPicked) {
                const starsAfter = this._model.getCollectedStarCount();
                const hitFullStars = starsAfter === 3 && starsBefore < 3;
                for (let k = starsBefore; k < Math.min(3, starsAfter); k++) {
                    this._starPopAnim[k] = 1.0;
                }
                this._sfx.playStarPickup(starsAfter, panNow);
                this._setBuddyScale(hitFullStars ? 1.24 : 1.16, hitFullStars ? 0.8 : 0.86, 0);
                let burstAny = false;
                for (let i = 0; i < this._model.stars.length; i++) {
                    if ((uncollectedMask & (1 << i)) !== 0 && this._model.stars[i].collected) {
                        const st = this._model.stars[i];
                        this._spawnStarMagnetPop(st.x, st.y);
                        this._spawnMiniStarConfetti(st.x, st.y, hitFullStars ? 28 : 14, hitFullStars ? 275 : 185, false);
                        burstAny = true;
                    }
                }
                if (!burstAny) {
                    this._spawnMiniStarConfetti(
                        this._model.ball.x,
                        this._model.ball.y,
                        hitFullStars ? 26 : 14,
                        hitFullStars ? 260 : 180,
                        false
                    );
                }
                if (hitFullStars) {
                    const bx = this._model.ball.x;
                    const by = this._model.ball.y;
                    this._fullStarHaloTimer = FULL_STAR_CELEB_DUR;
                    this._fullStarBanner.active = true;
                    this._fullStarBanner.x = Math.max(82, Math.min(W - 82, bx));
                    this._fullStarBanner.y = Math.max(76, Math.min(H - 94, by - 42));
                    this._fullStarBanner.maxLife = FULL_STAR_CELEB_DUR;
                    this._fullStarBanner.life = FULL_STAR_CELEB_DUR;
                    this._spawnGoldenMiniCrownBurst(bx, by, 8);
                    this._spawnGoldenSparkleBurst(bx, by, 14, false);
                    this._spawnBurstRing(bx, by, '#FACC15', 60, 0.36);
                    this._spawnBurstRing(bx, by, '#FFFFFF', 40, 0.24);
                    this._sfx.playFullStarHarpChord();
                    this._slowMoTimer = CELEBRATION_SLOWMO_DUR;
                    this._punchCamera(0, -1, 3.8);
                }
            }
            if (ev.won) {
                this._isNewEndlessBest =
                    this._model.playMode === 'endless' && this._model.bestEndlessStage > bestEndlessBefore;
                this._slowMoTimer = CELEBRATION_SLOWMO_DUR;
                this._sfx.playVictory();
                this._setBuddyScale(1.24, 0.82, 0);
                this._buddyRig.applyImpact(0, -1, 0.9, 0);
                this._punchCamera(0, -1, 5.2);
                this._spawnMiniStarConfetti(this._model.ball.x, this._model.ball.y, 26, 280, false);
                if (this._isNewEndlessBest) {
                    this._spawnGoldenSparkleBurst(this._model.ball.x, this._model.ball.y, 18, false);
                }
                const goalPl = this._model.spec.planets.find((p) => p.isGoal);
                if (goalPl) {
                    // Upward Confetti Fountain + Sunlit Triumph Wave Ring from Goal Planet!
                    this._spawnVictoryFountain(goalPl.x, goalPl.y - goalPl.radius * 0.55, 32);
                    this._spawnBurstRing(goalPl.x, goalPl.y, '#FDE047', goalPl.radius * 2.75, 0.48);
                    this._spawnBurstRing(goalPl.x, goalPl.y, '#FFFFFF', goalPl.radius * 2.1, 0.34);
                }
                if (!parBefore && this._isStageParEarned()) {
                    this._parCrownPop = 1.0;
                    this._spawnMiniStarConfetti(TOP_LEFT_X + 54, TOP_CY, 12, 165, true);
                }
            }
            // Zero-alloc Near-Miss Crystal Graze Reward: dip inside cr.radius + ORBIT_BALL_RADIUS + 26px & clear past +34px alive!
            if (!ev.crashed && !ev.won && this._model.ball.alive) {
                const crystals = this._model.spec.crystals;
                const bxNow = this._model.ball.x;
                const byNow = this._model.ball.y;
                for (let ci = 0; ci < crystals.length; ci++) {
                    const gz = this._crystalGraze[ci];
                    if (!gz || gz.awarded) continue;
                    const cr = crystals[ci];
                    const cp = getCrystalPosInto(cr, this._model.simTime, this._scratchCrystalPos);
                    const dist = Math.hypot(bxNow - cp.x, byNow - cp.y);
                    if (dist < gz.minDist) gz.minDist = dist;
                    const enterR = cr.radius + ORBIT_BALL_RADIUS + 26;
                    const clearR = cr.radius + ORBIT_BALL_RADIUS + 34;
                    if (gz.minDist < enterR && dist > clearR) {
                        gz.awarded = true;
                        this._runGrazes++;
                        const mx = (bxNow + cp.x) * 0.5;
                        const my = (byNow + cp.y) * 0.5;
                        this._spawnGoldenSparkleBurst(mx, my, 10, false);
                        this._spawnBurstRing(mx, my, '#FEF08A', 28, 0.22);
                        if (this._hitstop <= 0 && !ev.bounceStrong && !ev.warped) {
                            this._setBuddyScale(1.18, 0.86, Math.atan2(this._model.ball.vy, this._model.ball.vx));
                            this._slowMoTimer = Math.max(this._slowMoTimer, 0.085);
                            this._punchCamera(bxNow - cp.x, byNow - cp.y, 3.6);
                        }
                        this._sfx.playNearMiss(this._runGrazes, this._panFromX(mx));
                        this._spawnTrickCallout(
                            this._runGrazes >= 2 ? `连擦 ×${this._runGrazes}!` : '擦晶高手!',
                            mx,
                            my,
                            '#F59E0B',
                            '#FFFBEB',
                            '#B45309'
                        );
                    }
                }
            }

            if (ev.crashed) {
                this._lastCrashReason = ev.crashReason ?? 'crystal';
                this._failRevealTimer = this._isShowcaseMode ? 0 : FAIL_REVEAL_DUR;
                if (this._lastCrashReason === 'bounds') {
                    // Soft downward cartoon whistle + pastel cloud poof at clamped exit edge!
                    this._sfx.playBoundsFall();
                    const ex = Math.max(24, Math.min(W - 24, this._model.ball.x));
                    const ey = Math.max(24, Math.min(H - 24, this._model.ball.y));
                    const inNx = ex <= 30 ? 1 : ex >= W - 30 ? -1 : 0;
                    const inNy = ey <= 30 ? 1 : ey >= H - 30 ? -1 : -0.6;
                    this._punchCamera(inNx, inNy, 4.6);
                    this._spawnCloudPoofs(ex, ey, inNx, inNy, '#FFFFFF', 14);
                    this._spawnBurstRing(ex, ey, '#BAE6FD', 54, 0.3);
                } else {
                    // Crisp Crystal Shatter: faceted amethyst shards + white crystal flash + glass shatter SFX!
                    this._hitstop = 0.042;
                    this._sfx.playCrash(panNow);
                    this._punchCamera(bn ? bn.x : -this._model.ball.vx, bn ? bn.y : -this._model.ball.vy, 9.6);
                    this._crystalFlashTimer = 0.16;
                    this._crystalFlashPos.x = this._model.ball.x;
                    this._crystalFlashPos.y = this._model.ball.y;
                    this._spawnCrystalShards(this._model.ball.x, this._model.ball.y, 16);
                    this._spawnBurstRing(this._model.ball.x, this._model.ball.y, '#C084FC', 58, 0.28);
                    this._spawnBurstRing(this._model.ball.x, this._model.ball.y, '#FFFFFF', 38, 0.2);
                }
            }
            this._stepBuddyRig(simDt);
        } else {
            this._model.stepStrokeSprings(dt);
            this._stepBuddyRig(dt);
        }
    }

    /** Feeds live physics, wind, gravity wells, crystal panic & gaze targets into BuddyRig! */
    private _stepBuddyRig(dt: number): void {
        const b = this._model.ball;
        const sp = this._model.spec;
        let crystalPanic = 0;
        let nearestCrystalX = b.x + 120;
        let nearestCrystalY = b.y;
        if (this._model.simulating && !this._model.levelWon && b.alive) {
            for (const cr of sp.crystals) {
                const cp = getCrystalPosInto(cr, this._model.simTime, this._scratchCrystalPos);
                const d = Math.hypot(b.x - cp.x, b.y - cp.y);
                const warnR = cr.radius + 94;
                if (d < warnR) {
                    const pNorm = Math.max(0, Math.min(1, 1 - d / warnR));
                    if (pNorm > crystalPanic) {
                        crystalPanic = pNorm;
                        nearestCrystalX = cp.x;
                        nearestCrystalY = cp.y;
                    }
                }
            }
        }
        this._lastCrystalPanic = crystalPanic;

        // Pick expressive gaze target: threatening crystal -> cursor in edit -> nearest uncollected star -> Sunny Goal Planet!
        let lookX = b.x + 140;
        let lookY = b.y;
        let cursorNear = false;
        const goalPl = sp.planets.find((p) => p.isGoal);
        if (goalPl) {
            lookX = goalPl.x;
            lookY = goalPl.y;
        }
        if (crystalPanic > 0.22) {
            lookX = nearestCrystalX;
            lookY = nearestCrystalY;
        } else if (!this._model.simulating && !this._model.levelWon && this._pointerInCanvas && !this._isAnyModalOpen() && !this._isShowingResult()) {
            const dCur = Math.hypot(this._pointer.x - b.x, this._pointer.y - b.y);
            if (dCur < 460 || this._activeStroke !== null) {
                lookX = this._pointer.x;
                lookY = this._pointer.y;
                cursorNear = dCur < 360 || this._activeStroke !== null;
            }
        } else if (this._model.simulating && !this._model.levelWon) {
            let bestStarD = 260;
            for (const st of this._model.stars) {
                if (st.collected) continue;
                const d = Math.hypot(st.x - b.x, st.y - b.y);
                if (d < bestStarD) {
                    bestStarD = d;
                    lookX = st.x;
                    lookY = st.y;
                }
            }
        }

        const previewExcited = !this._model.simulating && !this._model.levelWon && !this._launchWindupActive && this._previewData.willWin;
        this._buddyRig.step(dt, {
            x: b.x,
            y: b.y,
            vx: b.vx,
            vy: b.vy,
            rot: b.rot,
            simulating: this._model.simulating,
            launchWindup: this._launchWindupActive,
            launchWindupRatio: this._launchWindupActive ? Math.min(1, this._launchWindupTimer / LAUNCH_ANTICIPATION_DUR) : 0,
            rolling: this._lastRolling,
            rollingSpeed: this._lastRollingSpeed,
            contactNx: this._lastContactNx,
            contactNy: this._lastContactNy,
            inWind: this._lastInWind,
            windFx: this._lastWindFx,
            windFy: this._lastWindFy,
            inGravityWell: this._lastInGravityWell,
            gravityIntensity: this._lastGravityIntensity,
            boostTint: this._trailBoostTint,
            bounceTint: this._trailBounceTint,
            crystalPanic,
            previewExcited,
            stalled: this._model.isStalled,
            levelWon: this._model.levelWon,
            levelFailed: this._model.levelFailed,
            fullStars: this._model.getCollectedStarCount() >= 3,
            lookTargetX: lookX,
            lookTargetY: lookY,
            cursorNear,
            time: this._time,
        });
    }

    private _stepCameraRig(dt: number): void {
        // 1. Damped directional world-only camera spring shake (HUD stays 100% rock-steady!)
        const skStiff = 360;
        const skDamp = 22;
        this._camShakeVx += (-this._camShakeX * skStiff - this._camShakeVx * skDamp) * dt;
        this._camShakeVy += (-this._camShakeY * skStiff - this._camShakeVy * skDamp) * dt;
        this._camShakeX += this._camShakeVx * dt;
        this._camShakeY += this._camShakeVy * dt;
        if (Math.abs(this._camShakeX) < 0.03 && Math.abs(this._camShakeVx) < 0.4) {
            this._camShakeX = 0;
            this._camShakeVx = 0;
        }
        if (Math.abs(this._camShakeY) < 0.03 && Math.abs(this._camShakeVy) < 0.4) {
            this._camShakeY = 0;
            this._camShakeVy = 0;
        }

        // 2. Camera framing target per state
        let targetX = W * 0.5;
        let targetY = H * 0.5;
        let targetZoom = 1.0;
        let posRate = 7.0;
        let zoomRate = 5.5;

        if (this._model.levelWon && !this._isShowcaseMode) {
            const goalPl = this._model.spec.planets.find((p) => p.isGoal);
            targetZoom = 1.12;
            targetX = goalPl ? W * 0.5 + (goalPl.x - W * 0.5) * 0.65 : W * 0.5;
            targetY = goalPl ? H * 0.5 + (goalPl.y - H * 0.5) * 0.65 : H * 0.5;
            posRate = 3.2;
            zoomRate = 3.8;
        } else if (this._model.levelFailed && !this._isShowcaseMode) {
            // Gently frame & hold onto Buddy's crash spot during the dramatic 0.38s Fail Reveal beat!
            const cp = this._model.lastCrashPos ?? { x: this._model.ball.x, y: this._model.ball.y };
            targetZoom = 1.06;
            targetX = W * 0.5 + (Math.max(80, Math.min(W - 80, cp.x)) - W * 0.5) * 0.42;
            targetY = H * 0.5 + (Math.max(80, Math.min(H - 80, cp.y)) - H * 0.5) * 0.42;
            posRate = 5.4;
            zoomRate = 4.6;
        } else if (this._model.simulating && !this._model.levelFailed && !this._isShowcaseMode) {
            const b = this._model.ball;
            const speed = Math.hypot(b.vx, b.vy);
            const bounceLeadY = this._trailBounceTint * Math.min(0, b.vy * 0.08);
            const leadX = Math.max(0, Math.min(W, b.x + b.vx * 0.145));
            const leadY = Math.max(0, Math.min(H, b.y + b.vy * 0.145 + bounceLeadY));
            targetX = W * 0.5 + (leadX - W * 0.5) * 0.22;
            targetY = H * 0.5 + (leadY - H * 0.5) * 0.22;

            // Silky anticipatory camera framing blend toward Sunny Goal Planet when entering its gravity well!
            const goalPlLead = this._model.spec.planets.find((p) => p.isGoal);
            if (goalPlLead && this._trailGoalWellTint > 0.06) {
                const gw = Math.min(0.28, this._trailGoalWellTint * 0.28);
                targetX += (goalPlLead.x - targetX) * gw;
                targetY += (goalPlLead.y - targetY) * gw;
            }

            // Subtle slingshot/boost speed zoom-bias + Goal-Well anticipation zoom (1.00 -> 1.065x)!
            const speedZoom = Math.min(0.048, Math.max(0, (speed - 280) / 560) * 0.048);
            const goalWellZoom = this._trailGoalWellTint * 0.042;
            let desiredZoom = 1.0 + Math.max(speedZoom, goalWellZoom);

            // Comfort-frame check across Buddy, uncollected stars, and Goal Planet
            let minX = Math.max(0, Math.min(W, b.x));
            let maxX = minX;
            let minY = Math.max(0, Math.min(H, b.y));
            let maxY = minY;
            for (const st of this._model.stars) {
                if (st.collected) continue;
                if (st.x < minX) minX = st.x;
                if (st.x > maxX) maxX = st.x;
                if (st.y < minY) minY = st.y;
                if (st.y > maxY) maxY = st.y;
            }
            const goalPl = this._model.spec.planets.find((p) => p.isGoal);
            if (goalPl) {
                minX = Math.min(minX, goalPl.x - goalPl.radius);
                maxX = Math.max(maxX, goalPl.x + goalPl.radius);
                minY = Math.min(minY, goalPl.y - goalPl.radius);
                maxY = Math.max(maxY, goalPl.y + goalPl.radius);
            }
            const spanX = Math.max(1, maxX - minX + 160);
            const spanY = Math.max(1, maxY - minY + 150);
            const maxSafeZoom = Math.max(1.0, Math.min(W / spanX, H / spanY));
            targetZoom = Math.max(1.0, Math.min(desiredZoom, maxSafeZoom));
            posRate = 4.6;
            zoomRate = 3.8;
        } else if (!this._model.levelFailed) {
            // Edit mode stays strictly 1:1 for exact drawing accuracy!
            this._camX = W * 0.5;
            this._camY = H * 0.5;
            this._camZoom = 1.0;
        }

        if (this._model.simulating || this._model.levelWon || this._model.levelFailed) {
            this._camZoom += (targetZoom - this._camZoom) * Math.min(1, dt * zoomRate);
            this._camZoom = Math.max(1.0, this._camZoom);
            const halfW = W / (2 * this._camZoom);
            const halfH = H / (2 * this._camZoom);
            const clampedTargetX = Math.max(halfW, Math.min(W - halfW, targetX));
            const clampedTargetY = Math.max(halfH, Math.min(H - halfH, targetY));
            this._camX += (clampedTargetX - this._camX) * Math.min(1, dt * posRate);
            this._camY += (clampedTargetY - this._camY) * Math.min(1, dt * posRate);
            this._camX = Math.max(halfW, Math.min(W - halfW, this._camX));
            this._camY = Math.max(halfH, Math.min(H - halfH, this._camY));
        }

        // 3. Subtle Sky Parallax (±6px cursor parallax + breath in Edit Mode, camera offset in Flight/Victory)
        let skyTx = Math.sin(this._time * 0.55) * 2.5;
        let skyTy = Math.cos(this._time * 0.42) * 1.8;
        if (!this._model.simulating && !this._model.levelWon && this._pointerInCanvas) {
            skyTx += Math.max(-6, Math.min(6, (0.5 - this._pointer.x / W) * 12));
            skyTy += Math.max(-6, Math.min(6, (0.5 - this._pointer.y / H) * 12));
        } else {
            skyTx += (W * 0.5 - this._camX) * 0.25;
            skyTy += (H * 0.5 - this._camY) * 0.25;
        }
        this._skyParallaxX += (skyTx - this._skyParallaxX) * Math.min(1, dt * 4.5);
        this._skyParallaxY += (skyTy - this._skyParallaxY) * Math.min(1, dt * 4.5);
    }

    private _spawnBurstRing(x: number, y: number, color: string, maxR: number, dur = 0.24): void {
        const r = this._burstRings[this._ringCursor];
        this._ringCursor = (this._ringCursor + 1) % this._burstRings.length;
        r.active = true;
        r.x = x;
        r.y = y;
        r.r = 10;
        r.maxR = maxR;
        r.color = color;
        r.maxLife = dur;
        r.life = dur;
    }

    private _spawnPortalPrismArc(fromX: number, fromY: number, toX: number, toY: number, color: string): void {
        const slot = this._portalArcs.find((a) => !a.active) ?? this._portalArcs[0];
        slot.active = true;
        slot.fromX = fromX;
        slot.fromY = fromY;
        slot.toX = toX;
        slot.toY = toY;
        slot.color = color;
        slot.maxLife = 0.24;
        slot.life = 0.24;
    }

    private _spawnStarMagnetPop(x: number, y: number): void {
        const slot = this._starMagnetPops.find((s) => !s.active) ?? this._starMagnetPops[0];
        slot.active = true;
        slot.startX = x;
        slot.startY = y;
        slot.x = x;
        slot.y = y;
        slot.maxLife = 0.24;
        slot.life = 0.24;
    }

    private _spawnSparks(x: number, y: number, color: string, count: number): void {
        for (let i = 0; i < count; i++) {
            const p = this._sparks[this._sparkCursor];
            this._sparkCursor = (this._sparkCursor + 1) % this._sparks.length;
            const a = Math.random() * Math.PI * 2;
            const spd = 60 + Math.random() * 195;
            p.active = true;
            p.kind = 'dot';
            p.screenSpace = false;
            p.x = x;
            p.y = y;
            p.vx = Math.cos(a) * spd;
            p.vy = Math.sin(a) * spd;
            p.gravity = 0;
            p.drag = 0;
            p.rot = 0;
            p.vRot = 0;
            p.color = color;
            p.size = 4 + Math.random() * 5.5;
            p.maxLife = 0.35 + Math.random() * 0.25;
            p.life = p.maxLife;
        }
    }

    /** Spinning faceted amethyst triangle shards for crisp crystal shatter crashes! */
    private _spawnCrystalShards(x: number, y: number, count: number): void {
        for (let i = 0; i < count; i++) {
            const p = this._sparks[this._sparkCursor];
            this._sparkCursor = (this._sparkCursor + 1) % this._sparks.length;
            const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
            const spd = 120 + Math.random() * 240;
            p.active = true;
            p.kind = 'shard';
            p.screenSpace = false;
            p.x = x + (Math.random() - 0.5) * 10;
            p.y = y + (Math.random() - 0.5) * 10;
            p.vx = Math.cos(a) * spd;
            p.vy = Math.sin(a) * spd - 55;
            p.gravity = 320;
            p.drag = 1.4;
            p.rot = Math.random() * Math.PI * 2;
            p.vRot = (Math.random() < 0.5 ? -1 : 1) * (8 + Math.random() * 11);
            p.color = CRYSTAL_SHARD_PALETTE[i % CRYSTAL_SHARD_PALETTE.length];
            p.size = 6.5 + Math.random() * 5.5;
            p.maxLife = 0.42 + Math.random() * 0.26;
            p.life = p.maxLife;
        }
    }

    /** Fluffy pastel cloud poofs for bounds falls & bouncy pink cloud spring launches! */
    private _spawnCloudPoofs(x: number, y: number, dirX: number, dirY: number, color: string, count: number): void {
        for (let i = 0; i < count; i++) {
            const p = this._sparks[this._sparkCursor];
            this._sparkCursor = (this._sparkCursor + 1) % this._sparks.length;
            const a = Math.random() * Math.PI * 2;
            const spread = 35 + Math.random() * 95;
            p.active = true;
            p.kind = 'poof';
            p.screenSpace = false;
            p.x = x + (Math.random() - 0.5) * 18;
            p.y = y + (Math.random() - 0.5) * 14;
            p.vx = dirX * (45 + Math.random() * 70) + Math.cos(a) * spread;
            p.vy = dirY * (45 + Math.random() * 70) + Math.sin(a) * spread;
            p.gravity = -35;
            p.drag = 3.2;
            p.rot = 0;
            p.vRot = 0;
            p.color = i % 3 === 0 ? '#FFFFFF' : color;
            p.size = 6.5 + Math.random() * 7.5;
            p.maxLife = 0.36 + Math.random() * 0.24;
            p.life = p.maxLife;
        }
    }

    /** Immediate mint directional speed-streaks emitting behind Buddy when riding Mint Boost ink! */
    private _spawnBoostStreaks(x: number, y: number, vx: number, vy: number): void {
        const spd = Math.hypot(vx, vy) || 1;
        const ux = vx / spd;
        const uy = vy / spd;
        const nx = -uy;
        const ny = ux;
        for (let i = 0; i < 3; i++) {
            const p = this._sparks[this._sparkCursor];
            this._sparkCursor = (this._sparkCursor + 1) % this._sparks.length;
            const side = (Math.random() - 0.5) * 24;
            p.active = true;
            p.kind = 'streak';
            p.screenSpace = false;
            p.x = x - ux * 10 + nx * side;
            p.y = y - uy * 10 + ny * side;
            p.vx = -ux * (140 + Math.random() * 140) + nx * side * 1.4;
            p.vy = -uy * (140 + Math.random() * 140) + ny * side * 1.4;
            p.gravity = 0;
            p.drag = 4.2;
            p.rot = Math.atan2(uy, ux);
            p.vRot = 0;
            p.color = i === 0 ? '#FFFFFF' : i === 1 ? '#5EEAD4' : '#99F6E4';
            p.size = 14 + Math.random() * 14;
            p.maxLife = 0.16 + Math.random() * 0.08;
            p.life = p.maxLife;
        }
    }

    /** Joyful upward confetti fountain erupting from the Sunny Goal Planet on victory! */
    private _spawnVictoryFountain(x: number, y: number, count: number): void {
        for (let i = 0; i < count; i++) {
            const p = this._sparks[this._sparkCursor];
            this._sparkCursor = (this._sparkCursor + 1) % this._sparks.length;
            const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.15;
            const spd = 230 + Math.random() * 240;
            p.active = true;
            p.kind = 'star';
            p.screenSpace = false;
            p.x = x + (Math.random() - 0.5) * 26;
            p.y = y + (Math.random() - 0.5) * 12;
            p.vx = Math.cos(ang) * spd;
            p.vy = Math.sin(ang) * spd;
            p.gravity = 340;
            p.drag = 1.25;
            p.rot = Math.random() * Math.PI * 2;
            p.vRot = (Math.random() - 0.5) * 14;
            p.color = CONFETTI_PALETTE[i % CONFETTI_PALETTE.length];
            p.size = 5.5 + Math.random() * 4.8;
            p.maxLife = 0.65 + Math.random() * 0.42;
            p.life = p.maxLife;
        }
    }

    /** Delicate surface-skimming chalk/glitter dust emitted right at Buddy's contact base while rolling! */
    private _spawnRollingContactMote(
        x: number,
        y: number,
        vx: number,
        vy: number,
        nx: number,
        ny: number,
        kind: 'platform' | InkKind
    ): void {
        const p = this._sparks[this._sparkCursor];
        this._sparkCursor = (this._sparkCursor + 1) % this._sparks.length;
        const spd = Math.hypot(vx, vy) || 1;
        const ux = vx / spd;
        const uy = vy / spd;
        const backSpd = 24 + Math.min(85, spd * 0.16);
        const liftSpd = 22 + Math.random() * 34;
        p.active = true;
        p.kind = kind === 'boost' ? 'droplet' : 'poof';
        p.screenSpace = false;
        p.x = x - ux * 4 + (Math.random() - 0.5) * 5;
        p.y = y - uy * 4 + (Math.random() - 0.5) * 5;
        p.vx = -ux * backSpd + nx * liftSpd + (Math.random() - 0.5) * 18;
        p.vy = -uy * backSpd + ny * liftSpd + (Math.random() - 0.5) * 18;
        p.gravity = kind === 'boost' ? 60 : -16;
        p.drag = 4.2;
        p.rot = 0;
        p.vRot = 0;
        p.color =
            kind === 'boost'
                ? '#5EEAD4'
                : kind === 'normal'
                  ? Math.random() < 0.45
                      ? '#FFFFFF'
                      : '#C7D2FE'
                  : Math.random() < 0.5
                    ? '#FFFFFF'
                    : '#DDD6FE';
        p.size = kind === 'boost' ? 2.1 + Math.random() * 1.4 : 2.6 + Math.random() * 1.9;
        p.maxLife = 0.22 + Math.random() * 0.14;
        p.life = p.maxLife;
    }

    /** Crisp tiny colored pastel paint droplets flinging softly off the moving brush nib! */
    private _spawnPaintDroplets(
        x: number,
        y: number,
        dirX: number,
        dirY: number,
        speed: number,
        color: string,
        count: number
    ): void {
        const nx = -dirY;
        const ny = dirX;
        const spdBoost = Math.min(1.5, 0.55 + speed / 680);
        for (let i = 0; i < count; i++) {
            const p = this._sparks[this._sparkCursor];
            this._sparkCursor = (this._sparkCursor + 1) % this._sparks.length;
            const side = (Math.random() < 0.5 ? -1 : 1) * (36 + Math.random() * 72);
            const back = -(16 + Math.random() * 44);
            p.active = true;
            p.kind = 'droplet';
            p.screenSpace = false;
            p.x = x + (Math.random() - 0.5) * 6;
            p.y = y + (Math.random() - 0.5) * 6;
            p.vx = (dirX * back + nx * side) * spdBoost;
            p.vy = (dirY * back + ny * side - 24) * spdBoost;
            p.gravity = 240;
            p.drag = 3.2;
            p.rot = 0;
            p.vRot = 0;
            p.color = i === 0 ? color : this._lerpHex(color, '#FFFFFF', 0.34);
            p.size = 2.2 + Math.random() * 2.0;
            p.maxLife = 0.24 + Math.random() * 0.16;
            p.life = p.maxLife;
        }
    }

    /** Crisp colorful 5-point mini-star confetti bursting across the sky (ZERO glow halo rings!). */
    private _spawnMiniStarConfetti(x: number, y: number, count: number, maxSpeed = 240, screenSpace = false): void {
        for (let i = 0; i < count; i++) {
            const p = this._sparks[this._sparkCursor];
            this._sparkCursor = (this._sparkCursor + 1) % this._sparks.length;
            const a = Math.random() * Math.PI * 2;
            const spd = 70 + Math.random() * maxSpeed;
            p.active = true;
            p.kind = 'star';
            p.screenSpace = screenSpace;
            p.x = x + (Math.random() - 0.5) * 14;
            p.y = y + (Math.random() - 0.5) * 14;
            p.vx = Math.cos(a) * spd;
            p.vy = Math.sin(a) * spd - 45;
            p.gravity = 210;
            p.drag = 1.65;
            p.rot = Math.random() * Math.PI * 2;
            p.vRot = (Math.random() - 0.5) * 12;
            p.color = CONFETTI_PALETTE[Math.floor(Math.random() * CONFETTI_PALETTE.length)];
            p.size = 5.0 + Math.random() * 4.5;
            p.maxLife = 0.52 + Math.random() * 0.36;
            p.life = p.maxLife;
        }
    }

    /** Crisp golden/ivory sparkle burst for PAR dips, near-miss crystal grazes, and Result Card PAR Crown pops! */
    private _spawnGoldenSparkleBurst(x: number, y: number, count: number, screenSpace = false): void {
        const goldPalette = ['#FDE047', '#FACC15', '#FEF08A', '#FFFFFF'] as const;
        for (let i = 0; i < count; i++) {
            const p = this._sparks[this._sparkCursor];
            this._sparkCursor = (this._sparkCursor + 1) % this._sparks.length;
            const a = (i / Math.max(1, count)) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
            const spd = (screenSpace ? 65 : 50) + Math.random() * (screenSpace ? 135 : 105);
            p.active = true;
            p.kind = i % 2 === 0 ? 'star' : 'droplet';
            p.screenSpace = screenSpace;
            p.x = x + (Math.random() - 0.5) * 6;
            p.y = y + (Math.random() - 0.5) * 6;
            p.vx = Math.cos(a) * spd;
            p.vy = Math.sin(a) * spd - (screenSpace ? 32 : 18);
            p.gravity = screenSpace ? 175 : 95;
            p.drag = 2.4;
            p.rot = Math.random() * Math.PI * 2;
            p.vRot = (Math.random() - 0.5) * 10;
            p.color = goldPalette[i % goldPalette.length];
            p.size = i % 2 === 0 ? 4.4 + Math.random() * 3.0 : 2.2 + Math.random() * 1.8;
            p.maxLife = 0.34 + Math.random() * 0.22;
            p.life = p.maxLife;
        }
    }

    /** Joyful golden mini-crown burst radiating around Buddy the instant 3/3 stars are collected mid-flight! */
    private _spawnGoldenMiniCrownBurst(x: number, y: number, count = 8): void {
        const crownCols = ['#FACC15', '#FDE047', '#F59E0B', '#FEF08A'] as const;
        for (let i = 0; i < count; i++) {
            const p = this._sparks[this._sparkCursor];
            this._sparkCursor = (this._sparkCursor + 1) % this._sparks.length;
            const a = -Math.PI * 0.5 + ((i - (count - 1) * 0.5) / Math.max(1, count)) * Math.PI * 1.45 + (Math.random() - 0.5) * 0.24;
            const spd = 125 + Math.random() * 145;
            p.active = true;
            p.kind = 'crown';
            p.screenSpace = false;
            p.x = x + (Math.random() - 0.5) * 12;
            p.y = y + (Math.random() - 0.5) * 10;
            p.vx = Math.cos(a) * spd;
            p.vy = Math.sin(a) * spd - 48;
            p.gravity = 240;
            p.drag = 1.65;
            p.rot = (Math.random() - 0.5) * 0.6;
            p.vRot = (Math.random() < 0.5 ? -1 : 1) * (3.2 + Math.random() * 4.5);
            p.color = crownCols[i % crownCols.length];
            p.size = 6.2 + Math.random() * 2.4;
            p.maxLife = 0.58 + Math.random() * 0.28;
            p.life = p.maxLife;
        }
    }

    /** Soft tapering coral-cream sweep ribbon from preallocated 10-point ring buffer while drag-erasing! */
    private _drawEraseSweepRibbon(g: Laya.Graphics): void {
        if (this._eraseRibbonCount < 2) return;
        const cap = this._eraseRibbon.length;
        const count = this._eraseRibbonCount;
        let lastActiveX = 0;
        let lastActiveY = 0;
        let lastActiveLife = 0;
        for (let i = 1; i < count; i++) {
            const idx0 = (this._eraseRibbonHead - count + (i - 1) + cap * 2) % cap;
            const idx1 = (this._eraseRibbonHead - count + i + cap * 2) % cap;
            const p0 = this._eraseRibbon[idx0];
            const p1 = this._eraseRibbon[idx1];
            if (p0.life <= 0 || p1.life <= 0) continue;
            const segDist = Math.hypot(p1.x - p0.x, p1.y - p0.y);
            if (segDist > 160) continue;
            const t = i / Math.max(1, count - 1);
            const lifeFade = Math.min(1, Math.min(p0.life, p1.life) / 0.22);
            const outerW = 3.0 + t * 13.5;
            const innerW = 1.2 + t * 6.0;
            VfxDraw.withAlpha(g, 0.38 * t * lifeFade, () => {
                g.drawLine(p0.x, p0.y, p1.x, p1.y, '#FDA4AF', outerW);
            });
            VfxDraw.withAlpha(g, 0.72 * t * lifeFade, () => {
                g.drawLine(p0.x, p0.y, p1.x, p1.y, '#FFF1F2', innerW);
            });
            lastActiveX = p1.x;
            lastActiveY = p1.y;
            lastActiveLife = p1.life;
        }
        if (lastActiveLife > 0) {
            const capFade = Math.min(1, lastActiveLife / 0.22);
            VfxDraw.withAlpha(g, 0.42 * capFade, () => {
                g.drawCircle(lastActiveX, lastActiveY, 7.2, '#FDA4AF');
            });
            VfxDraw.withAlpha(g, 0.75 * capFade, () => {
                g.drawCircle(lastActiveX, lastActiveY, 3.2, '#FFF1F2');
            });
        }
    }

    private _drawMiniStarPoly(g: Laya.Graphics, x: number, y: number, r: number, rot: number, color: string): void {
        const pts: number[] = [];
        for (let i = 0; i < 10; i++) {
            const a = rot - Math.PI * 0.5 + (i * Math.PI) / 5;
            const rad = i % 2 === 0 ? r : r * 0.45;
            pts.push(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
        }
        g.drawPoly(0, 0, pts, color, CERAMIC_INK, 0.9);
    }

    private _drawMiniCrownPoly(g: Laya.Graphics, x: number, y: number, r: number, rot: number, color: string): void {
        const c = Math.cos(rot);
        const s = Math.sin(rot);
        const local: readonly [number, number][] = [
            [-1.0, 0.58],
            [-1.12, -0.45],
            [-0.42, 0.08],
            [0, -0.92],
            [0.42, 0.08],
            [1.12, -0.45],
            [1.0, 0.58],
        ];
        const pts: number[] = [];
        for (let i = 0; i < local.length; i++) {
            const lx = local[i][0] * r;
            const ly = local[i][1] * r;
            pts.push(x + lx * c - ly * s, y + lx * s + ly * c);
        }
        g.drawPoly(0, 0, pts, color, '#B45309', 1.0);
        const gx = x + -(-0.92 * r) * s;
        const gy = y + -0.92 * r * c;
        g.drawCircle(gx, gy, Math.max(1.1, r * 0.22), '#FFFFFF');
    }

    private _drawSparkParticle(g: Laya.Graphics, p: PastelSpark): void {
        const ratio = Math.max(0, p.life / p.maxLife);
        VfxDraw.withAlpha(g, ratio, () => {
            if (p.kind === 'crown') {
                this._drawMiniCrownPoly(g, p.x, p.y, p.size * (0.65 + ratio * 0.45), p.rot, p.color);
            } else if (p.kind === 'star') {
                this._drawMiniStarPoly(g, p.x, p.y, p.size * (0.65 + ratio * 0.45), p.rot, p.color);
            } else if (p.kind === 'shard') {
                // Spinning faceted amethyst triangle shard with crisp sunlit highlight facet!
                const r = p.size * (0.55 + ratio * 0.5);
                const c = Math.cos(p.rot);
                const s = Math.sin(p.rot);
                const pts = [
                    p.x + c * r * 1.15,
                    p.y + s * r * 1.15,
                    p.x + (-c * 0.72 - s * 0.68) * r,
                    p.y + (-s * 0.72 + c * 0.68) * r,
                    p.x + (-c * 0.55 + s * 0.78) * r,
                    p.y + (-s * 0.55 - c * 0.78) * r,
                ];
                g.drawPoly(0, 0, pts, p.color, CERAMIC_INK, 1.0);
                // Crisp inner facet highlight line
                VfxDraw.withAlpha(g, 0.72, () => {
                    g.drawLine(p.x, p.y, pts[0], pts[1], '#FFFFFF', 1.2);
                });
            } else if (p.kind === 'poof') {
                // Soft expanding pastel cloud puff
                const pr = p.size * (0.75 + (1 - ratio) * 0.65);
                g.drawCircle(p.x, p.y, pr, p.color);
                VfxDraw.withAlpha(g, 0.55, () => {
                    g.drawCircle(p.x - pr * 0.22, p.y - pr * 0.22, pr * 0.45, '#FFFFFF');
                });
            } else if (p.kind === 'streak') {
                // Crisp tapered directional mint speed-streak
                const ux = Math.cos(p.rot);
                const uy = Math.sin(p.rot);
                const len = p.size * (0.45 + ratio * 0.85);
                g.drawLine(p.x, p.y, p.x - ux * len, p.y - uy * len, p.color, 1.6 + ratio * 2.2);
            } else if (p.kind === 'droplet') {
                const dr = p.size * (0.55 + ratio * 0.45);
                g.drawCircle(p.x, p.y, dr, p.color, CERAMIC_INK, 0.75);
                g.drawCircle(p.x - dr * 0.28, p.y - dr * 0.28, Math.max(0.7, dr * 0.28), CERAMIC_WHITE);
            } else {
                g.drawCircle(p.x, p.y, p.size, p.color, CERAMIC_INK, 0.9);
            }
        });
    }

    private _drawStarburst4(g: Laya.Graphics, cx: number, cy: number, outerR: number, innerR: number, color: string, rot = 0): void {
        const pts: number[] = [];
        for (let i = 0; i < 8; i++) {
            const a = rot + (i * Math.PI) / 4;
            const rad = i % 2 === 0 ? outerR : innerR;
            pts.push(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
        }
        g.drawPoly(0, 0, pts, color);
    }

    private _drawPortalPrismArcs(g: Laya.Graphics): void {
        for (const arc of this._portalArcs) {
            if (!arc.active) continue;
            const ratio = Math.max(0, arc.life / arc.maxLife);
            const prog = 1 - ratio;
            const mx = (arc.fromX + arc.toX) * 0.5;
            const my = (arc.fromY + arc.toY) * 0.5 - 42;
            const segs = 14;
            const pts: number[] = [];
            for (let i = 0; i <= segs; i++) {
                const t = i / segs;
                const u = 1 - t;
                pts.push(
                    u * u * arc.fromX + 2 * u * t * mx + t * t * arc.toX,
                    u * u * arc.fromY + 2 * u * t * my + t * t * arc.toY
                );
            }
            // Luminous 3-band pastel prism ribbon
            VfxDraw.withAlpha(g, ratio * 0.42, () => {
                g.drawLines(0, 0, pts, arc.color, 10 * ratio + 2);
            });
            VfxDraw.withAlpha(g, ratio * 0.72, () => {
                g.drawLines(0, 0, pts, '#67E8F9', 5.2 * ratio + 1.2);
            });
            VfxDraw.withAlpha(g, ratio * 0.95, () => {
                g.drawLines(0, 0, pts, '#FFFFFF', 2.4 * ratio + 0.8);
            });
            // Crisp iris flares at both warpFrom & warpTo
            const flareR = 14 + prog * 26;
            const flareInner = Math.max(2, flareR * 0.22);
            VfxDraw.withAlpha(g, ratio * 0.88, () => {
                this._drawStarburst4(g, arc.fromX, arc.fromY, flareR * 0.85, flareInner * 0.85, arc.color, prog * 0.9);
                this._drawStarburst4(g, arc.fromX, arc.fromY, flareR * 0.55, flareInner * 0.5, '#FFFFFF', prog * 0.9);
                this._drawStarburst4(g, arc.toX, arc.toY, flareR, flareInner, '#67E8F9', -prog * 1.1);
                this._drawStarburst4(g, arc.toX, arc.toY, flareR * 0.65, flareInner * 0.55, '#FFFFFF', -prog * 1.1);
            });
        }
    }

    // ==================== Dreamy Celestial Pastel World + Storybook Glass Commercial UI ====================

    private _nextMat(): Laya.Matrix {
        if (this._matCursor >= this._matPool.length) {
            this._matPool.push(new Laya.Matrix());
        }
        const m = this._matPool[this._matCursor++];
        m.identity();
        return m;
    }

    private _render(alpha: number): void {
        this._matCursor = 0;
        const g = this._layer.graphics;
        g.clear();

        // 1. Living 3-Layer Parallax Sky (screen space over static _skyBgLayer — edges never expose!)
        this._drawRainbowSkyEffects(g);

        // Clamped World Camera Rig wrapping Steps 2–11 (HUD, cursor & modals stay 100% rock-steady!)
        const shakeMag = Math.hypot(this._camShakeX, this._camShakeY);
        const minZoomForShake =
            shakeMag > 0.05
                ? Math.max(1 + (Math.abs(this._camShakeX) * 2 + 2) / W, 1 + (Math.abs(this._camShakeY) * 2 + 2) / H)
                : 1.0;
        const renderZoom = Math.max(1.0, this._camZoom, minZoomForShake);
        const halfW = W / (2 * renderZoom);
        const halfH = H / (2 * renderZoom);
        const renderCamX = Math.max(halfW, Math.min(W - halfW, this._camX + this._camShakeX));
        const renderCamY = Math.max(halfH, Math.min(H - halfH, this._camY + this._camShakeY));

        g.save();
        if (renderZoom > 1.0001 || Math.abs(renderCamX - W * 0.5) > 0.05 || Math.abs(renderCamY - H * 0.5) > 0.05) {
            g.translate(W * 0.5, H * 0.5);
            g.scale(renderZoom, renderZoom);
            g.translate(-renderCamX, -renderCamY);
        }

        // Interpolated Buddy world position shared across planet eye-tracking, wind/portal/crystal reactions!
        const bInterp = this._model.ball;
        const buddyX = bInterp.prevX + (bInterp.x - bInterp.prevX) * alpha;
        const buddyY = bInterp.prevY + (bInterp.y - bInterp.prevY) * alpha;

        // 2. Cosmic Wind Gust Corridors (curly sinusoidal ribbons accelerating when Buddy rides inWind!)
        if (this._model.spec.winds) {
            for (const wz of this._model.spec.winds) {
                this._drawWindZone(g, wz, buddyX, buddyY);
            }
        }

        // 3. Reactive Gravity Planets (Kirby-style expressions, sunlit crescent rims, orbiting motes & lively chevrons!)
        for (const pl of this._model.spec.planets) {
            this._drawPlanet(g, pl, buddyX, buddyY);
        }

        // 4. Swirling Spiral Wormhole Portals (suction anticipation & cooldown arc) + 240ms Luminous Prism Warp Arcs
        if (this._model.spec.portals) {
            for (let pi = 0; pi < this._model.spec.portals.length; pi++) {
                this._drawPortalPair(g, this._model.spec.portals[pi], pi);
            }
        }
        this._drawPortalPrismArcs(g);

        // 5. Orbital Diamond Switches & Prismatic Laser Gates (with preview predicted-unlock telegraph + unlock energy wave!)
        if (this._model.spec.gates) {
            const predSwitches = !this._model.simulating ? this._previewData.switchHits : [];
            for (let gi = 0; gi < this._model.spec.gates.length; gi++) {
                this._drawSwitchGate(
                    g,
                    this._model.spec.gates[gi],
                    this._model.gateUnlocked[gi] === true,
                    predSwitches.includes(gi),
                    gi
                );
            }
        }

        // 6. Platforms & Spring-Squashing Bouncy Clouds
        for (let pi = 0; pi < this._model.spec.platforms.length; pi++) {
            this._drawPlatform(g, this._model.spec.platforms[pi], pi);
        }

        // 7. Vivid Amethyst Crystals (apex specular shimmer, proximity shiver/rim, patrol chevron & ghosts!) & Stars
        for (let ci = 0; ci < this._model.spec.crystals.length; ci++) {
            this._drawCrystal(g, this._model.spec.crystals[ci], ci, buddyX, buddyY);
        }
        const previewHits = !this._model.simulating ? this._previewData.starHits : [];
        for (let i = 0; i < this._model.stars.length; i++) {
            const st = this._model.stars[i];
            if (!st.collected) this._drawStar(g, st.x, st.y, 19, previewHits.includes(i));
        }

        // 8. Edit-Mode Ghost Breadcrumbs + Full-Horizon 320-Step Live Preview + Solver Hint Blueprint
        if (!this._model.simulating && !this._model.levelWon && !this._model.levelFailed) {
            this._drawGhostAndPreview(g);
            if (this._model.hintRevealed && this._model.solutionHint) {
                this._drawHintStroke(g, this._model.solutionHint);
            }
        }

        // 9. Tactile Chaikin Watercolor Ink Strokes (clean 4-pass layering, ZERO endcap interior rings!) + Seamless Snap Joints
        for (let i = 0; i < this._model.strokes.length; i++) {
            this._drawInkStroke(g, this._model.strokes[i], i === this._eraseHoverIdx);
        }
        this._drawStrokeJointBeads(g);

        // 9b. Soft Tapering Coral-Cream Eraser Sweep Ribbon
        if (!this._model.simulating && !this._model.levelWon && this._eraseRibbonCount >= 2) {
            this._drawEraseSweepRibbon(g);
        }

        // 10. Expressive 3D Blue Buddy + Gravity Tether + Smooth RGB Rainbow Ribbon + Emotions
        this._drawTripoBuddyHero(g, alpha);

        // 10b. Expanding Golden 4-Point Starburst Flares + Elastic Star Magnet Pop Transitions
        for (const sp of this._starMagnetPops) {
            if (!sp.active) continue;
            const prog = 1 - sp.life / sp.maxLife;
            // Expanding golden 4-point starburst flare right at the collected star's origin!
            if (prog < 0.78) {
                const fT = prog / 0.78;
                const flareR = 10 + Math.sin(fT * Math.PI * 0.75) * 30;
                const flareAlpha = (1 - fT) * 0.92;
                VfxDraw.withAlpha(g, flareAlpha, () => {
                    this._drawStarburst4(g, sp.startX, sp.startY, flareR, flareR * 0.24, '#FDE047', fT * 0.65);
                    this._drawStarburst4(g, sp.startX, sp.startY, flareR * 0.58, flareR * 0.14, '#FFFFFF', fT * 0.65);
                });
            }
            const popScale = prog < 0.45 ? 1 + (prog / 0.45) * 0.48 : Math.max(0, (1 - (prog - 0.45) / 0.55) * 1.48);
            const popAlpha = Math.max(0, 1 - Math.max(0, prog - 0.35) / 0.65);
            // Luminous golden comet ribbon tail trailing behind the magnetically zipping star!
            if (prog > 0.14 && popAlpha > 0.04) {
                const tailX = sp.startX + (sp.x - sp.startX) * 0.35;
                const tailY = sp.startY + (sp.y - sp.startY) * 0.35;
                VfxDraw.withAlpha(g, popAlpha * 0.62, () => {
                    g.drawLine(tailX, tailY, sp.x, sp.y, '#FDE047', 6.4 * popAlpha + 1.5);
                    g.drawLine(tailX, tailY, sp.x, sp.y, '#FFFFFF', 2.4 * popAlpha + 0.8);
                });
            }
            if (popScale > 0.05 && popAlpha > 0.02) {
                VfxDraw.withAlpha(g, popAlpha, () => {
                    UiIcons.drawStar(g, sp.x, sp.y, 19 * popScale, true, CERAMIC_INK, '#FDE047');
                });
            }
        }

        // 10c. Crisp White Crystal Shatter Flash
        if (this._crystalFlashTimer > 0) {
            const ft = this._crystalFlashTimer / 0.16;
            const fr = 16 + (1 - ft) * 44;
            VfxDraw.withAlpha(g, ft * 0.92, () => {
                this._drawStarburst4(g, this._crystalFlashPos.x, this._crystalFlashPos.y, fr, fr * 0.28, '#FFFFFF', (1 - ft) * 0.5);
                g.drawCircle(this._crystalFlashPos.x, this._crystalFlashPos.y, fr * 0.45, '#FFFFFF');
            });
        }

        // 11. Subtle Impact Rings, Crisp Paint Droplets, Shards, Cloud Poofs, Speed Streaks & World Confetti
        for (const r of this._burstRings) {
            if (!r.active) continue;
            const p = r.life / r.maxLife;
            VfxDraw.withAlpha(g, p * 0.42, () => {
                g.drawCircle(r.x, r.y, r.r, undefined, r.color, 2.2 * p + 0.7);
            });
        }
        for (const p of this._sparks) {
            if (!p.active || p.screenSpace) continue;
            this._drawSparkParticle(g, p);
        }

        g.restore();

        // 11a. Dynamic Atmospheric Rim Lighting (3/3 Sunlit Gold Bloom, Boost Aqua Speed-Frame, Crystal Peril Pulse!)
        this._drawAtmosphericRimLight(g);

        // 11b. Screen-space Trick & 3/3 Full-Star Floating Callouts (projected cleanly so they NEVER clip under zoom!)
        this._drawTrickCallouts(g, renderCamX, renderCamY, renderZoom);
        this._drawFullStarBanner(g, renderCamX, renderCamY, renderZoom);

        // 12. Minimalist Ceramic Airy Cloud-Puzzle HUD (100% rock-steady in screen space!)
        this._drawHud(g);

        // 12a. Feather-Light Zero-Friction Storybook Floating Title Crest on First Boot!
        if (this._titleOverlayAlpha > 0.01 && !this._isAnyModalOpen() && !this._isShowingResult()) {
            this._drawStorybookTitleCrest(g);
        }

        // 12b. Diegetic Canvas Brush / Eraser Cursor
        if (this._isCanvasCursorActive()) {
            this._drawCanvasCursor(g);
        }

        if (this._storyModal) {
            this._drawStoryModal(g);
        } else if (this._levelMenuOpen) {
            this._drawLevelMenu(g);
        } else if (this._isShowingResult()) {
            this._drawResultCard(g);
        }

        // 13. Global Touch Ripple Layer + Screen-Space UI Confetti + Soft Pastel Stage Bloom Transition!
        this._ui.drawRipples(g);
        for (const p of this._sparks) {
            if (!p.active || !p.screenSpace) continue;
            this._drawSparkParticle(g, p);
        }
        if (this._stageTransitionTimer > 0) {
            const ft = Math.max(0, Math.min(1, this._stageTransitionTimer / STAGE_TRANSITION_DUR));
            const ease = ft * ft;
            VfxDraw.withAlpha(g, ease * 0.68, () => {
                g.drawRect(0, 0, W, H, '#F8FAFF');
            });
            // Expanding airy pastel iris ring
            const irisR = 140 + (1 - ft) * 680;
            VfxDraw.withAlpha(g, ease * 0.55, () => {
                g.drawCircle(W * 0.5, H * 0.5, irisR, undefined, '#FFFFFF', 26 * ft + 4);
                g.drawCircle(W * 0.5, H * 0.5, irisR * 0.92, undefined, '#E0E7FF', 10 * ft + 2);
            });
        }
    }

    private _lerpHex(a: string, b: string, t: number): string {
        const ar = parseInt(a.slice(1, 3), 16);
        const ag = parseInt(a.slice(3, 5), 16);
        const ab = parseInt(a.slice(5, 7), 16);
        const br = parseInt(b.slice(1, 3), 16);
        const bg = parseInt(b.slice(3, 5), 16);
        const bb = parseInt(b.slice(5, 7), 16);
        const r = Math.round(ar + (br - ar) * t);
        const gg = Math.round(ag + (bg - ag) * t);
        const bl = Math.round(ab + (bb - ab) * t);
        return `#${r.toString(16).padStart(2, '0')}${gg.toString(16).padStart(2, '0')}${bl.toString(16).padStart(2, '0')}`;
    }

    private _getBiomeIndex(): number {
        if (this._model.playMode === 'daily') return 4;
        if (this._model.playMode === 'endless') {
            if (this._activeDiff?.isMasterTrial) return 4;
            return Math.floor(Math.max(0, this._model.endlessStage - 1) / 3) % SKY_BIOMES.length;
        }
        return getOrbitChapterForLevel(this._model.levelIndex).biomeIdx;
    }

    private _syncSkyBiome(): void {
        const idx = this._getBiomeIndex();
        if (idx === this._activeBiomeIdx) return;
        this._activeBiomeIdx = idx;
        this._buildStaticSkyCache();
    }

    /** Pre-renders static 40-strip biome aurora sky, rainbow arc & nebula washes once into a bitmap-cached background Sprite! */
    private _buildStaticSkyCache(): void {
        const biome = SKY_BIOMES[Math.max(0, Math.min(SKY_BIOMES.length - 1, this._activeBiomeIdx < 0 ? 0 : this._activeBiomeIdx))];
        this._skyBgLayer.cacheAs = 'none';
        const g = this._skyBgLayer.graphics;
        g.clear();
        const stops = biome.stops;
        const strips = 40;
        const sh = H / strips;
        for (let i = 0; i < strips; i++) {
            const u = (i / (strips - 1)) * (stops.length - 1);
            const idx = Math.min(stops.length - 2, Math.floor(u));
            const col = this._lerpHex(stops[idx], stops[idx + 1], u - idx);
            g.drawRect(0, i * sh, W, sh + 1.5, col);
        }

        // Soft upper-sky Aurora Mint / Celestial Nebula silk bands on higher biomes
        if (biome.aurora) {
            VfxDraw.withAlpha(g, 0.16, () => {
                const bandA: number[] = [];
                const bandB: number[] = [];
                for (let i = 0; i <= 24; i++) {
                    const u = i / 24;
                    const x = u * W;
                    bandA.push(x, 128 + Math.sin(u * Math.PI * 2.4 + 0.5) * 44);
                    bandB.push(x, 186 + Math.cos(u * Math.PI * 2.1 - 0.3) * 38);
                }
                g.drawLines(0, 0, bandA, '#5EEAD4', 36);
                g.drawLines(0, 0, bandB, '#F0ABFC', 26);
            });
        }

        // Whisper-soft pastel rainbow sky arc (plus luminous secondary arc on Starlight Finale biome!)
        VfxDraw.withAlpha(g, biome.rainbowAlpha, () => {
            g.drawCircle(W * 0.54, H + 210, 580, undefined, '#FFFFFF', 22);
            g.drawCircle(W * 0.54, H + 210, 556, undefined, '#FEF08A', 16);
            g.drawCircle(W * 0.54, H + 210, 536, undefined, '#FBCFE8', 16);
            g.drawCircle(W * 0.54, H + 210, 518, undefined, '#BAE6FD', 12);
        });
        if (biome.doubleRainbow) {
            VfxDraw.withAlpha(g, 0.1, () => {
                g.drawCircle(W * 0.54, H + 210, 650, undefined, '#FEF08A', 12);
                g.drawCircle(W * 0.54, H + 210, 636, undefined, '#A5F3FC', 10);
            });
        }
        this._skyBgLayer.cacheAs = 'bitmap';
    }

    /** Storybook Cel-Art Background Celestial Vista: Pastel Saturn / Twilight Crescent Moon / Aurora Curtains / Far Cloud Spires! */
    private _drawBackgroundCelestialVista(g: Laya.Graphics, biomeIdx: number, px: number, py: number): void {
        const farX = px * 0.16;
        const farY = py * 0.16;
        const ink = '#4E4760';

        // 1. Biome-distinct Atmospheric Sky Phenomenon (Morning/Sunset sunlit rays OR Aurora live silk curtains!)
        if (biomeIdx === 0 || biomeIdx === 1) {
            // Whisper-soft warm diagonal sunlit skybeams streaming gently from upper-left
            const rayCol = biomeIdx === 0 ? '#FFFBEB' : '#FEF08A';
            const rayBaseA = biomeIdx === 0 ? 0.08 : 0.1;
            for (let i = 0; i < 3; i++) {
                const sway = Math.sin(this._time * 0.45 + i * 1.6) * 14;
                const x0 = 60 + i * 155 + farX * 0.6 + sway;
                const wTop = 44 + i * 16;
                const wBot = 128 + i * 28;
                const skew = 220 + i * 35;
                VfxDraw.withAlpha(g, rayBaseA * (0.85 + Math.sin(this._time * 0.8 + i) * 0.15), () => {
                    g.drawPoly(0, 0, [x0, -20, x0 + wTop, -20, x0 + skew + wBot, H + 20, x0 + skew, H + 20], rayCol);
                });
            }
        } else if (biomeIdx === 3 || biomeIdx === 4) {
            // Living undulating pastel Aurora silk veil curtains!
            const ribbonCols = biomeIdx === 3 ? ['#5EEAD4', '#A5F3FC', '#C4B5FD'] : ['#C4B5FD', '#F9A8D4', '#FEF08A'];
            for (let r = 0; r < 2; r++) {
                const pts: number[] = [];
                const yBase = 104 + r * 52 + farY * 0.7;
                for (let k = 0; k <= 20; k++) {
                    const u = k / 20;
                    const x = -20 + u * (W + 40);
                    const y =
                        yBase +
                        Math.sin(u * Math.PI * 2.5 + this._time * (0.55 + r * 0.22) + r * 2.1) * 26 +
                        Math.cos(u * Math.PI * 5.2 - this._time * 0.35) * 9;
                    pts.push(x, y);
                }
                VfxDraw.withAlpha(g, 0.14 + Math.sin(this._time * 1.2 + r) * 0.03, () => {
                    g.drawLines(0, 0, pts, ribbonCols[r], 32 - r * 8);
                });
                VfxDraw.withAlpha(g, 0.2, () => {
                    g.drawLines(0, 0, pts, '#FFFFFF', 6);
                });
            }
        }

        // 2. Distant Monument-Valley Pastel Cloud-Observatory Spires along the lower-right / far horizon!
        const spireTint =
            biomeIdx === 0
                ? '#C7D2FE'
                : biomeIdx === 1
                  ? '#FBCFE8'
                  : biomeIdx === 2
                    ? '#A78BFA'
                    : biomeIdx === 3
                      ? '#99F6E4'
                      : '#DDD6FE';
        const spireBaseY = H - 36 + farY;
        const spireX = W - 210 + farX;
        VfxDraw.withAlpha(g, biomeIdx >= 2 ? 0.28 : 0.2, () => {
            // Central domed observatory tower + twin slender celestial minarets
            g.drawPath(spireX - 18, spireBaseY - 74, roundRectPath(36, 92, 6), { fillStyle: spireTint });
            g.drawCircle(spireX, spireBaseY - 74, 18, spireTint);
            g.drawPoly(0, 0, [spireX - 5, spireBaseY - 90, spireX, spireBaseY - 114, spireX + 5, spireBaseY - 90], spireTint);
            g.drawPath(spireX - 56, spireBaseY - 48, roundRectPath(22, 68, 4), { fillStyle: spireTint });
            g.drawPoly(0, 0, [spireX - 56, spireBaseY - 46, spireX - 45, spireBaseY - 72, spireX - 34, spireBaseY - 46], spireTint);
            g.drawPath(spireX + 34, spireBaseY - 56, roundRectPath(24, 74, 4), { fillStyle: spireTint });
            g.drawPoly(0, 0, [spireX + 34, spireBaseY - 54, spireX + 46, spireBaseY - 82, spireX + 58, spireBaseY - 54], spireTint);
            // Tiny warm sunlit observatory windows
            g.drawCircle(spireX, spireBaseY - 54, 4.2, '#FFFBEB');
            g.drawCircle(spireX - 45, spireBaseY - 30, 2.8, '#FFFBEB');
            g.drawCircle(spireX + 46, spireBaseY - 36, 3.0, '#FFFBEB');
        });

        // 3. Upper-Left Hero Celestial Body (replaces flat saturn_bg PNG with crisp Storybook Vector Cel Art!)
        const cx = 98 + px * 0.24;
        const cy = 128 + py * 0.24 + Math.sin(this._time * 0.7) * 3.2;
        if (biomeIdx === 2) {
            // Lavender Twilight: Mathematically Exact Storybook Golden Crescent Moon with tiny dangling star charm!
            const mr = 54;
            const cutDx = mr * 0.42;
            const cutDy = -mr * 0.34;
            const cutR = mr * 0.86;
            const distC = Math.hypot(cutDx, cutDy);
            const baseA = Math.atan2(cutDy, cutDx);
            const alphaOut = Math.acos(Math.max(-1, Math.min(1, (mr * mr + distC * distC - cutR * cutR) / (2 * mr * distC))));
            const betaIn = Math.acos(Math.max(-1, Math.min(1, (cutR * cutR + distC * distC - mr * mr) / (2 * cutR * distC))));
            VfxDraw.withAlpha(g, 0.22, () => {
                g.drawCircle(cx, cy, mr * 1.24, '#FEF08A');
            });
            const cPts: number[] = [];
            const steps = 20;
            const outStart = baseA + alphaOut;
            const outEnd = baseA + Math.PI * 2 - alphaOut;
            for (let i = 0; i <= steps; i++) {
                const a = outStart + (i / steps) * (outEnd - outStart);
                cPts.push(cx + Math.cos(a) * mr, cy + Math.sin(a) * mr);
            }
            const inStart = baseA + Math.PI - betaIn;
            const inEnd = baseA + Math.PI + betaIn;
            for (let i = 0; i <= steps; i++) {
                const a = inStart + (i / steps) * (inEnd - inStart);
                cPts.push(cx + cutDx + Math.cos(a) * cutR, cy + cutDy + Math.sin(a) * cutR);
            }
            VfxDraw.withAlpha(g, 0.94, () => {
                g.drawPoly(0, 0, cPts, '#FEF08A', ink, 2.4);
            });
            // Tiny hanging star charm swaying softly from the exact upper-right crescent cusp!
            const sway = Math.sin(this._time * 2.2) * 3.5;
            const tipX = cx + Math.cos(outEnd) * mr;
            const tipY = cy + Math.sin(outEnd) * mr;
            VfxDraw.withAlpha(g, 0.72, () => {
                g.drawLine(tipX, tipY + 2, tipX + sway, tipY + 26, '#FFFBEB', 1.4);
            });
            this._drawStarburst4(g, tipX + sway, tipY + 30, 7.2, 2.8, '#FDE047', this._time * 1.4);
            g.drawCircle(tipX + sway, tipY + 30, 2.2, '#FFFFFF');
        } else {
            // Crisp Storybook Cel-Art Pastel Saturn + 3D Tilted Ring + Orbiting Mini-Moonlet!
            const sr = 62;
            const tilt = -0.34 + Math.sin(this._time * 0.55) * 0.03;
            const ringRx = sr * 1.72;
            const ringRy = sr * 0.44;
            const bodyFill =
                biomeIdx === 1 ? '#FDE68A' : biomeIdx === 3 ? '#A7F3D0' : biomeIdx === 4 ? '#DDD6FE' : '#BAE6FD';
            const shadeFill =
                biomeIdx === 1 ? '#FDBA74' : biomeIdx === 3 ? '#34D399' : biomeIdx === 4 ? '#A78BFA' : '#7DD3FC';
            const ringFill = biomeIdx === 4 ? '#FDE68A' : '#FEF08A';

            // Back ring arc
            this._drawPlanetRingHalf(g, cx, cy, ringRx, ringRy, tilt, true, ringFill, '#FFFBEB', 9.5, 0.88);
            if (biomeIdx === 4) {
                this._drawPlanetRingHalf(g, cx, cy, ringRx * 1.18, ringRy * 1.18, tilt, true, '#F9A8D4', '#FFFFFF', 4.5, 0.62);
            }
            // Main pastel cel sphere
            g.save();
            g.translate(cx, cy);
            VfxDraw.withAlpha(g, 0.94, () => {
                g.drawCircle(0, 0, sr, bodyFill);
            });
            VfxDraw.withAlpha(g, 0.45, () => {
                g.drawCircle(-sr * 0.24, -sr * 0.26, sr * 0.54, '#FFFFFF');
            });
            this._drawCelShadowCrescent(g, sr, shadeFill, 0.4);
            // Soft floating foreground cloud puff nestled at Saturn's right edge
            VfxDraw.withAlpha(g, 0.86, () => {
                g.drawCircle(-sr * 0.42, -sr * 0.44, 7.5, '#FFFFFF');
                g.drawCircle(-sr * 0.56, -sr * 0.24, 3.6, '#FFFFFF');
            });
            VfxDraw.withAlpha(g, 0.84, () => {
                g.drawCircle(0, 0, sr, undefined, ink, 2.5);
            });
            g.restore();

            // Front ring arc
            this._drawPlanetRingHalf(g, cx, cy, ringRx, ringRy, tilt, false, ringFill, '#FFFBEB', 9.5, 0.92);
            if (biomeIdx === 4) {
                this._drawPlanetRingHalf(g, cx, cy, ringRx * 1.18, ringRy * 1.18, tilt, false, '#F9A8D4', '#FFFFFF', 4.5, 0.68);
            }
            // Tiny serene pastel cloud hugging Saturn's lower-right cheek
            VfxDraw.withAlpha(g, 0.9, () => {
                g.drawCircle(cx + 42, cy + 8, 16, '#FFFFFF');
                g.drawCircle(cx + 58, cy + 12, 13, '#FFFFFF');
                g.drawCircle(cx + 28, cy + 13, 12, '#FFFFFF');
                g.drawPath(cx + 22, cy + 8, roundRectPath(44, 15, 7.5), { fillStyle: '#FFFFFF' });
            });
            // Orbiting pearl moonlet circling Saturn!
            const ma = this._time * 0.42;
            const mx = cx + Math.cos(ma) * ringRx * 0.92 * Math.cos(tilt) - Math.sin(ma) * ringRy * Math.sin(tilt);
            const my = cy + Math.cos(ma) * ringRx * 0.92 * Math.sin(tilt) + Math.sin(ma) * ringRy * Math.cos(tilt);
            if (Math.sin(ma) >= -0.15) {
                g.drawCircle(mx, my, 6.2, '#FFFBEB', ink, 1.7);
                g.drawCircle(mx - 1.8, my - 1.8, 2.0, '#FFFFFF');
            }
        }
    }

    /** Subtle reactive screen-edge atmospheric rim lighting (Sunlit 3/3 Gold, Aqua Boost Speed-Frame, Rose Crystal Peril!). */
    private _drawAtmosphericRimLight(g: Laya.Graphics): void {
        const speed = this._model.simulating ? Math.hypot(this._model.ball.vx, this._model.ball.vy) : 0;
        const boostAlpha = this._model.simulating && !this._model.levelWon
            ? Math.max(this._trailBoostTint * 0.16, speed > 560 ? Math.min(0.18, ((speed - 560) / 380) * 0.18) : 0)
            : 0;
        const perilAlpha =
            this._model.simulating && !this._model.levelWon && this._lastCrystalPanic > 0.25
                ? Math.min(0.18, (this._lastCrystalPanic - 0.25) * 0.26) * (0.75 + Math.sin(this._time * 18) * 0.25)
                : 0;
        const goldAlpha =
            this._model.levelWon
                ? 0.14
                : this._fullStarHaloTimer > 0
                  ? (this._fullStarHaloTimer / FULL_STAR_CELEB_DUR) * 0.18
                  : this._model.simulating && this._model.getCollectedStarCount() >= 3
                    ? 0.09
                    : 0;

        if (goldAlpha > 0.01) {
            VfxDraw.withAlpha(g, goldAlpha, () => {
                g.drawRect(0, 0, W, 24, '#FEF08A');
                g.drawRect(0, H - 24, W, 24, '#FEF08A');
                g.drawRect(0, 0, 26, H, '#FEF08A');
                g.drawRect(W - 26, 0, 26, H, '#FEF08A');
            });
        }
        if (boostAlpha > 0.01) {
            VfxDraw.withAlpha(g, boostAlpha, () => {
                g.drawRect(0, 0, 32, H, '#5EEAD4');
                g.drawRect(W - 32, 0, 32, H, '#5EEAD4');
                g.drawRect(0, 0, W, 14, '#A5F3FC');
            });
        }
        if (perilAlpha > 0.01) {
            VfxDraw.withAlpha(g, perilAlpha, () => {
                g.drawRect(0, 0, W, 22, '#F43F5E');
                g.drawRect(0, H - 22, W, 22, '#F43F5E');
                g.drawRect(0, 0, 28, H, '#C084FC');
                g.drawRect(W - 28, 0, 28, H, '#C084FC');
            });
        }
    }

    /** Living 3-Layer Parallax Sky: far pastel cloud-banks (0.18x), mid sunlit puff clouds (0.48x), shooting stars & dust motes (0.78x). */
    private _drawRainbowSkyEffects(g: Laya.Graphics): void {
        const px = this._skyParallaxX;
        const py = this._skyParallaxY;
        const biomeIdx = Math.max(0, Math.min(SKY_BIOMES.length - 1, this._activeBiomeIdx < 0 ? 0 : this._activeBiomeIdx));
        const biome = SKY_BIOMES[biomeIdx];

        // ===== Depth Plane 1 (Far, 0.18x parallax): Painterly Monument Valley × Kirby pastel cloud-horizon + biome vistas =====
        const farX = px * 0.18;
        const farY = py * 0.18;

        // Subtle animated pastel constellation star-threads in Twilight / Aurora / Celestial biomes
        if (biome.constellations) {
            const conA = 0.22 + Math.sin(this._time * 1.4) * 0.06;
            VfxDraw.withAlpha(g, conA, () => {
                const c1 = [295 + farX, 145 + farY, 372 + farX, 118 + farY, 442 + farX, 152 + farY, 512 + farX, 116 + farY];
                const c2 = [760 + farX, 128 + farY, 835 + farX, 96 + farY, 912 + farX, 134 + farY, 976 + farX, 108 + farY];
                g.drawLines(0, 0, c1, '#FFFFFF', 1.3);
                g.drawLines(0, 0, c2, '#FFFFFF', 1.3);
                for (let i = 0; i < c1.length; i += 2) {
                    g.drawCircle(c1[i], c1[i + 1], 2.4, '#FFFFFF');
                    g.drawCircle(c2[i], c2[i + 1], 2.4, '#FEF08A');
                }
            });
        }

        // Biome-distinct Storybook Celestial Vista (Sunbeams / Aurora / Observatory Spires / Vector Cel Saturn or Crescent Moon!)
        this._drawBackgroundCelestialVista(g, biomeIdx, px, py);

        // Soft continuous rolling horizon cloud-bank (organic multi-harmonic contour, zero repeating uniform circles!)
        const ridgePts: number[] = [-48, H + 48];
        const ridgeSteps = 28;
        for (let i = 0; i <= ridgeSteps; i++) {
            const u = i / ridgeSteps;
            const rx = -48 + u * (W + 96) + farX;
            const wave =
                Math.sin(u * Math.PI * 2.35 + 0.4 + this._time * 0.08) * 18 +
                Math.cos(u * Math.PI * 4.7 - 0.8) * 9 +
                Math.sin(u * Math.PI * 7.1 + 1.9) * 4;
            const ry = H - 22 - Math.max(-10, wave) + farY;
            ridgePts.push(rx, ry);
        }
        ridgePts.push(W + 48, H + 48);
        VfxDraw.withAlpha(g, 0.16, () => {
            g.drawPoly(0, 0, ridgePts, biome.horizonTint);
        });

        // Subtle varied elongated horizontal pastel cloud wisps along the lower sky
        VfxDraw.withAlpha(g, 0.15, () => {
            for (let i = 0; i < SKY_FAR_WISPS.length; i++) {
                const w = SKY_FAR_WISPS[i];
                const drift = Math.sin(this._time * 0.24 + i * 1.45) * 6;
                g.save();
                g.translate(w.x + farX + drift, w.y + farY);
                g.scale(w.rx / 40, w.ry / 40);
                g.drawCircle(0, 0, 40, w.col);
                g.restore();
            }
        });

        // Varied multi-arc shooting stars with tapered tails
        for (const m of SKY_METEORS) {
            const ph = ((this._time / m.period) + m.phaseOff) % 1;
            if (ph >= 0.22) continue;
            const st = ph / 0.22;
            const alpha = Math.sin(st * Math.PI) * 0.82;
            const sx = m.x0 + m.dx * st + px * 0.35;
            const sy = m.y0 + m.dy * st + py * 0.35;
            const mag = Math.hypot(m.dx, m.dy) || 1;
            const ux = m.dx / mag;
            const uy = m.dy / mag;
            const tailLen = 64 * (0.65 + Math.sin(st * Math.PI) * 0.5);
            for (let seg = 0; seg < 3; seg++) {
                const t0 = seg / 3;
                const t1 = (seg + 1) / 3;
                VfxDraw.withAlpha(g, alpha * (0.28 + t1 * 0.68), () => {
                    g.drawLine(
                        sx - ux * tailLen * (1 - t0),
                        sy - uy * tailLen * (1 - t0),
                        sx - ux * tailLen * (1 - t1),
                        sy - uy * tailLen * (1 - t1),
                        seg === 2 ? '#FFFFFF' : m.col,
                        1.0 + seg * 0.95
                    );
                });
            }
            VfxDraw.withAlpha(g, alpha, () => {
                this._drawStarburst4(g, sx, sy, 5.2, 1.8, '#FFFFFF', this._time * 4);
                g.drawCircle(sx, sy, 2.4, m.col);
            });
        }

        // ===== Depth Plane 2 (Mid, 0.48x parallax): Organic rounded-puff clouds with biome-tinted underside shading =====
        const midX = px * 0.48;
        const midY = py * 0.48;
        for (let i = 0; i < SKY_CLOUDS.length; i++) {
            const c = SKY_CLOUDS[i];
            const cx = ((c.x + this._time * (6.5 + i * 1.5)) % (W + 200)) - 100 + midX;
            const cy = c.y + Math.sin(this._time * 0.85 + i * 1.7) * 3.0 + midY;
            const s = c.s;
            VfxDraw.withAlpha(g, 0.34, () => {
                g.drawCircle(cx, cy + 7 * s, 26 * s, biome.cloudShadow);
                g.drawCircle(cx - 24 * s, cy + 12 * s, 19 * s, biome.cloudShadow);
                g.drawCircle(cx + 25 * s, cy + 12 * s, 21 * s, biome.cloudShadow);
                g.drawPath(cx - 34 * s, cy + 8 * s, roundRectPath(68 * s, 21 * s, 10.5 * s), { fillStyle: biome.cloudShadow });
            });
            VfxDraw.withAlpha(g, 0.9, () => {
                g.drawCircle(cx - 24 * s, cy + 7 * s, 19 * s, '#FFFFFF');
                g.drawCircle(cx + 25 * s, cy + 7 * s, 21 * s, '#FFFFFF');
                g.drawCircle(cx - 8 * s, cy - 1 * s, 24 * s, '#FFFFFF');
                g.drawCircle(cx + 9 * s, cy + 2 * s, 22 * s, '#FFFFFF');
                g.drawPath(cx - 36 * s, cy + 5 * s, roundRectPath(72 * s, 20 * s, 10 * s), { fillStyle: '#FFFFFF' });
            });
            VfxDraw.withAlpha(g, 0.62, () => {
                g.drawCircle(cx - 12 * s, cy - 9 * s, 12 * s, '#FFFBEB');
                g.drawCircle(cx + 7 * s, cy - 6 * s, 10 * s, '#FFFBEB');
            });
        }

        // ===== Depth Plane 3 (Near sky, 0.78x parallax): Sparkling starlight twinkles & drifting pastel dust motes =====
        const nearX = px * 0.78;
        const nearY = py * 0.78;
        VfxDraw.withAlpha(g, 0.78, () => {
            for (let i = 0; i < 18; i++) {
                const sx = ((i * 89 + 46) % (W - 60)) + 30 + nearX * 0.55;
                const sy = ((i * 59 + 72) % (H - 160)) + 60 + nearY * 0.55;
                const tw = 2.8 + Math.sin(this._time * 3.8 + i) * 2.1;
                g.drawLine(sx - tw, sy, sx + tw, sy, '#FFFFFF', 1.8);
                g.drawLine(sx, sy - tw, sx, sy + tw, '#FFFFFF', 1.8);
                g.drawCircle(sx, sy, 1.6, '#FEF08A');
            }
        });
        for (let i = 0; i < 18; i++) {
            const mx = (((i * 113 + 35 + this._time * (5.5 + (i % 4) * 2.2)) % (W + 40)) - 20) + nearX;
            const my = (((i * 73 + 90 - this._time * (3.2 + (i % 3) * 1.4)) % (H + 40) + (H + 40)) % (H + 40) - 20) + nearY;
            const sway = Math.sin(this._time * 1.9 + i * 1.3) * 4.5;
            const ma = 0.28 + (0.5 + Math.sin(this._time * 2.6 + i) * 0.5) * 0.36;
            const mr = 1.6 + (i % 3) * 0.85;
            VfxDraw.withAlpha(g, ma, () => {
                g.drawCircle(mx + sway, my, mr, SKY_MOTE_COLS[i % SKY_MOTE_COLS.length]);
            });
        }
    }

    private _drawWindZone(g: Laya.Graphics, wz: WindZone, bx: number, by: number): void {
        const buddyInWind =
            this._model.simulating &&
            !this._model.levelWon &&
            this._model.ball.alive &&
            bx >= wz.x &&
            bx <= wz.x + wz.w &&
            by >= wz.y &&
            by <= wz.y + wz.h;
        const isWarm = wz.color === '#F472B6';
        const auraFill = isWarm ? '#FCE7F3' : '#E0F2FE';
        const headCol = isWarm ? '#DB2777' : '#0284C7';
        const ribbonTint = isWarm ? '#F9A8D4' : '#7DD3FC';

        // Airy feathered cloud-stream corridor (double soft rounded cushion, never harsh boxy rectangle!)
        VfxDraw.withAlpha(g, buddyInWind ? 0.24 : 0.14, () => {
            g.drawPath(wz.x - 4, wz.y - 4, roundRectPath(wz.w + 8, wz.h + 8, 30), { fillStyle: auraFill });
        });
        VfxDraw.withAlpha(g, buddyInWind ? 0.2 : 0.13, () => {
            g.drawPath(wz.x, wz.y, roundRectPath(wz.w, wz.h, 26), { fillStyle: wz.color });
        });
        VfxDraw.withAlpha(g, buddyInWind ? 0.78 : 0.46, () => {
            g.drawPath(wz.x, wz.y, roundRectPath(wz.w, wz.h, 26), undefined, {
                strokeStyle: '#FFFFFF',
                lineWidth: buddyInWind ? 2.6 : 1.8,
            });
        });
        const mag = Math.hypot(wz.fx, wz.fy) || 1;
        const dx = wz.fx / mag;
        const dy = wz.fy / mag;
        const nx = -dy;
        const ny = dx;
        const cx = wz.x + wz.w * 0.5;
        const cy = wz.y + wz.h * 0.5;
        const padX = Math.max(12, Math.min(20, wz.w * 0.14));
        const padY = Math.max(12, Math.min(20, wz.h * 0.14));
        const halfW = Math.max(10, wz.w * 0.5 - padX);
        const halfH = Math.max(10, wz.h * 0.5 - padY);
        const crossSpan = Math.abs(nx) * halfW + Math.abs(ny) * halfH;
        const minBoxX = wz.x + 8;
        const maxBoxX = wz.x + wz.w - 8;
        const minBoxY = wz.y + 8;
        const maxBoxY = wz.y + wz.h - 8;
        const clampX = (v: number) => Math.max(minBoxX, Math.min(maxBoxX, v));
        const clampY = (v: number) => Math.max(minBoxY, Math.min(maxBoxY, v));

        // 7 Flowing sinusoidal silk wind ribbons with integrated sleek arrowheads & drifting breeze petals!
        for (let k = 0; k < 7; k++) {
            const ph = (this._windFlowPhase + k * 0.142857) % 1;
            const lane = (((k * 0.6180339887) % 1) - 0.5) * 1.68;
            const ox = cx + nx * lane * crossSpan * 0.72;
            const oy = cy + ny * lane * crossSpan * 0.72;
            const rx = ox - cx;
            const ry = oy - cy;
            let tMin = -1e6;
            let tMax = 1e6;
            if (Math.abs(dx) > 0.001) {
                const t1 = (-halfW - rx) / dx;
                const t2 = (halfW - rx) / dx;
                tMin = Math.max(tMin, Math.min(t1, t2));
                tMax = Math.min(tMax, Math.max(t1, t2));
            }
            if (Math.abs(dy) > 0.001) {
                const t1 = (-halfH - ry) / dy;
                const t2 = (halfH - ry) / dy;
                tMin = Math.max(tMin, Math.min(t1, t2));
                tMax = Math.min(tMax, Math.max(t1, t2));
            }
            const span = tMax - tMin;
            if (span <= 14) continue;

            const ribbonLen = Math.min(64, span * 0.48);
            const headT = tMin + ph * span;
            const tailT = Math.max(tMin, headT - ribbonLen);
            const activeLen = headT - tailT;
            if (activeLen < 8) continue;

            const a = Math.sin(ph * Math.PI) * (buddyInWind ? 0.96 : 0.85);
            const waveAmp = (buddyInWind ? 5.2 : 4.2) * Math.min(1, activeLen / 30);
            const pts: number[] = [];
            const segs = 10;
            let tipX = ox + dx * headT;
            let tipY = oy + dy * headT;
            let prevX = tipX - dx * 6;
            let prevY = tipY - dy * 6;
            for (let i = 0; i <= segs; i++) {
                const u = i / segs;
                const t = tailT + u * activeLen;
                const env = Math.sin(u * Math.PI);
                const wave = Math.sin(u * Math.PI * 2.0 - this._windFlowPhase * 4.8 + k * 1.35) * waveAmp * env;
                const px = clampX(ox + dx * t + nx * wave);
                const py = clampY(oy + dy * t + ny * wave);
                pts.push(px, py);
                if (i === segs - 1) {
                    prevX = px;
                    prevY = py;
                } else if (i === segs) {
                    tipX = px;
                    tipY = py;
                }
            }
            // Align arrowhead directly to the ribbon's true leading tangent so it NEVER looks detached!
            const hdx = tipX - prevX;
            const hdy = tipY - prevY;
            const hLen = Math.hypot(hdx, hdy) || 1;
            const tux = hLen > 1 ? hdx / hLen : dx;
            const tuy = hLen > 1 ? hdy / hLen : dy;
            const tnx = -tuy;
            const tny = tux;

            VfxDraw.withAlpha(g, a, () => {
                if (pts.length >= 4) {
                    g.drawLines(0, 0, pts, ribbonTint, buddyInWind ? 5.2 : 4.2);
                    g.drawLines(0, 0, pts, '#FFFFFF', buddyInWind ? 2.8 : 2.2);
                }
                g.drawLines(
                    0,
                    0,
                    [
                        tipX - tux * 7.2 + tnx * 5.2,
                        tipY - tuy * 7.2 + tny * 5.2,
                        tipX + tux * 1.2,
                        tipY + tuy * 1.2,
                        tipX - tux * 7.2 - tnx * 5.2,
                        tipY - tuy * 7.2 - tny * 5.2,
                    ],
                    headCol,
                    buddyInWind ? 2.6 : 2.2
                );
            });

            // Tiny drifting airy wind-sparkle mote & floating pastel dandelion petal!
            if (k % 2 === 0) {
                const moteT = tMin + ((ph + 0.5) % 1) * span;
                const mx = clampX(ox + dx * moteT + nx * Math.sin(this._time * 4 + k) * 5);
                const my = clampY(oy + dy * moteT + ny * Math.sin(this._time * 4 + k) * 5);
                VfxDraw.withAlpha(g, a * 0.8, () => {
                    g.save();
                    g.translate(mx, my);
                    g.rotate(this._time * 3.4 + k * 1.5);
                    g.scale(1.5, 0.72);
                    g.drawCircle(0, 0, 2.5, k % 4 === 0 ? '#FFFFFF' : isWarm ? '#FCE7F3' : '#BAE6FD');
                    g.restore();
                });
            }
        }
        // Soft storybook cloud-tuft cushions hugging the wind corridor edges!
        VfxDraw.withAlpha(g, buddyInWind ? 0.58 : 0.42, () => {
            g.drawCircle(wz.x + 12, wz.y + 12, 9.5, '#FFFFFF');
            g.drawCircle(wz.x + 22, wz.y + 8, 7.5, '#FFFFFF');
            g.drawCircle(wz.x + wz.w - 12, wz.y + wz.h - 12, 9.5, '#FFFFFF');
            g.drawCircle(wz.x + wz.w - 22, wz.y + wz.h - 8, 7.5, '#FFFFFF');
        });
    }

    private _drawSwitchGate(g: Laya.Graphics, gt: SwitchGate, unlocked: boolean, predictedUnlock = false, gateIdx = 0): void {
        // Dotted energy tether linking Switch Orb to Prismatic Gate (+ racing golden-mint unlock wave!)
        const mx = (gt.gateA.x + gt.gateB.x) * 0.5;
        const my = (gt.gateA.y + gt.gateB.y) * 0.5;
        const unlockWave = this._gateUnlockWave[gateIdx] ?? 0;
        const waveProg = unlockWave > 0 ? 1 - unlockWave : -1;
        for (let i = 1; i < 10; i++) {
            const t = i / 10;
            const px = gt.switchPos.x + (mx - gt.switchPos.x) * t;
            const py = gt.switchPos.y + (my - gt.switchPos.y) * t;
            const waveDist = waveProg >= 0 ? Math.abs(t - waveProg) : 9;
            const waveBoost = waveDist < 0.22 ? (1 - waveDist / 0.22) : 0;
            VfxDraw.withAlpha(g, Math.min(1, (unlocked ? 0.28 : predictedUnlock ? 0.65 : 0.48) + waveBoost * 0.72), () => {
                g.drawCircle(
                    px,
                    py,
                    (predictedUnlock ? 3.2 : 2.8) + waveBoost * 4.5,
                    waveBoost > 0.25 ? '#FEF08A' : unlocked || predictedUnlock ? '#34D399' : gt.color
                );
            });
        }

        // Prismatic Gate Pylons + Crisp Laser Beam (dashed ghosted beam when preview predicts unlock!)
        const pylonBorder = unlocked || predictedUnlock ? CERAMIC_MINT : CERAMIC_GOLD;
        const pylonFill = unlocked ? '#ECFDF5' : predictedUnlock ? '#F0FDF4' : '#FFFBEB';
        g.drawPoly(0, 0, hexPoly(gt.gateA.x, gt.gateA.y, 11), pylonFill, pylonBorder, 1.8);
        g.drawPoly(0, 0, hexPoly(gt.gateB.x, gt.gateB.y, 11), pylonFill, pylonBorder, 1.8);
        if (!unlocked) {
            if (predictedUnlock) {
                // Dashed ghosted laser beam showing the gate WILL unlock on this trajectory!
                const dx = gt.gateB.x - gt.gateA.x;
                const dy = gt.gateB.y - gt.gateA.y;
                const len = Math.hypot(dx, dy) || 1;
                const dash = 12;
                const gap = 12;
                const period = dash + gap;
                const shift = (this._time * 28) % period;
                for (let d = -shift; d < len; d += period) {
                    const s0 = Math.max(0, d);
                    const s1 = Math.min(len, d + dash);
                    if (s1 <= s0 + 1) continue;
                    const ax = gt.gateA.x + (dx / len) * s0;
                    const ay = gt.gateA.y + (dy / len) * s0;
                    const bx = gt.gateA.x + (dx / len) * s1;
                    const by = gt.gateA.y + (dy / len) * s1;
                    VfxDraw.withAlpha(g, 0.46, () => {
                        g.drawLine(ax, ay, bx, by, CERAMIC_MINT, 5.2);
                        g.drawLine(ax, ay, bx, by, '#FFFFFF', 1.8);
                    });
                }
            } else {
                // Prismatic Refracted Barrier Beam with glowing traveling crystal pulse nodes!
                VfxDraw.withAlpha(g, 0.34, () => g.drawLine(gt.gateA.x, gt.gateA.y, gt.gateB.x, gt.gateB.y, '#FDE047', 12));
                VfxDraw.withAlpha(g, 0.92, () => g.drawLine(gt.gateA.x, gt.gateA.y, gt.gateB.x, gt.gateB.y, '#F59E0B', 6.4));
                g.drawLine(gt.gateA.x, gt.gateA.y, gt.gateB.x, gt.gateB.y, '#FFFFFF', 2.4);
                for (let p = 0; p < 3; p++) {
                    const f = (this._time * 0.9 + p / 3) % 1;
                    const nx = gt.gateA.x + (gt.gateB.x - gt.gateA.x) * f;
                    const ny = gt.gateA.y + (gt.gateB.y - gt.gateA.y) * f;
                    VfxDraw.withAlpha(g, 0.88, () => {
                        g.drawCircle(nx, ny, 3.8, '#FEF08A');
                        g.drawCircle(nx, ny, 1.8, '#FFFFFF');
                    });
                }
            }
        }

        // Floating Orbital Diamond Switch + rotating golden-mint crystal halo!
        const bob = Math.sin(this._time * 4.2) * 3.5;
        const sx = gt.switchPos.x;
        const sy = gt.switchPos.y + bob;
        const haloCol = unlocked || predictedUnlock ? CERAMIC_MINT : '#F59E0B';
        const haloR = gt.switchRadius * (unlocked ? 0.92 : 1.06 + Math.sin(this._time * 5.2) * 0.06);
        VfxDraw.withAlpha(g, unlocked ? 0.36 : 0.65, () => {
            for (let k = 0; k < 4; k++) {
                const a0 = this._time * 1.4 + (k * Math.PI) * 0.5;
                const a1 = a0 + 0.72;
                g.drawLine(
                    sx + Math.cos(a0) * haloR,
                    sy + Math.sin(a0) * haloR,
                    sx + Math.cos(a1) * haloR,
                    sy + Math.sin(a1) * haloR,
                    haloCol,
                    2.2
                );
            }
        });
        if (!unlocked) {
            const spA = -this._time * 2.1;
            VfxDraw.withAlpha(g, 0.88, () => {
                this._drawStarburst4(g, sx + Math.cos(spA) * (haloR + 3), sy + Math.sin(spA) * (haloR + 3), 4.6, 1.6, '#FEF08A', this._time * 3);
            });
        }
        UiIcons.drawDiamondSwitch(g, sx, sy, gt.switchRadius * 0.78, unlocked || predictedUnlock);
    }

    /** Crisp Kirby-style minimalist vector face (#4C3B78 eyes + soft coral blush + reactive mouth) over planet's open center! */
    private _drawPlanetFace(
        g: Laya.Graphics,
        pl: GravityPlanet,
        winPreview: boolean,
        buddyInside: boolean,
        bx: number,
        by: number,
        rock: number
    ): void {
        const r = pl.radius;
        const s = Math.max(0.68, Math.min(1.18, r / 58));
        const fcx = 0;
        const fcy = -r * 0.05;
        const eyeSpan = r * 0.21;
        const eyeY = fcy - r * 0.04;
        const mouthY = fcy + r * 0.1;

        // Track Buddy (or cursor when hovering near planet in Edit Mode!)
        let targetX = bx;
        let targetY = by;
        if (!this._model.simulating && !this._model.levelWon && this._pointerInCanvas) {
            if (Math.hypot(this._pointer.x - pl.x, this._pointer.y - pl.y) < pl.gravityRadius + 95) {
                targetX = this._pointer.x;
                targetY = this._pointer.y;
            }
        }
        const rawDx = targetX - (pl.x + fcx);
        const rawDy = targetY - (pl.y + fcy);
        const rawDist = Math.hypot(rawDx, rawDy) || 1;
        const cosR = Math.cos(-rock);
        const sinR = Math.sin(-rock);
        const locDx = rawDx * cosR - rawDy * sinR;
        const locDy = rawDx * sinR + rawDy * cosR;
        const lookScale = Math.min(1, rawDist / 180);
        const lookX = (locDx / rawDist) * 2.4 * s * lookScale;
        const lookY = (locDy / rawDist) * 1.9 * s * lookScale;

        const isRepel = !pl.isGoal && pl.strength < 0;
        const isAttract = !pl.isGoal && pl.strength >= 0;
        const goalWon = pl.isGoal && this._model.levelWon;
        const goalHappy = pl.isGoal && !goalWon && (winPreview || buddyInside);
        const attractPull = isAttract && buddyInside;
        const repelPush = isRepel && buddyInside;

        g.save();
        g.translate(pl.x, pl.y);
        g.rotate(rock);

        // Soft coral blush ovals (puffed brighter & larger on Repel push or Goal joy!)
        const puffPulse = repelPush ? 1 + Math.sin(this._time * 14) * 0.09 : 1;
        const blushR = (repelPush ? 5.6 : goalWon ? 5.0 : 4.2) * s * puffPulse;
        const blushAlpha = repelPush ? 0.62 : goalWon || goalHappy ? 0.46 : 0.34;
        const blushOffX = eyeSpan + r * (repelPush ? 0.12 : 0.1);
        const blushY = fcy + r * 0.075;
        VfxDraw.withAlpha(g, blushAlpha, () => {
            for (const dir of [-1, 1]) {
                g.save();
                g.translate(fcx + dir * blushOffX, blushY);
                g.scale(1.42, 0.82);
                g.drawCircle(0, 0, blushR, '#FB7185');
                g.restore();
            }
        });
        // Subtle rosy puff cheek-rim arcs when Repel Planet puffs its cheeks!
        if (repelPush) {
            VfxDraw.withAlpha(g, 0.72, () => {
                for (const dir of [-1, 1]) {
                    const cx = fcx + dir * (blushOffX + 3.2 * s);
                    g.drawLines(
                        0,
                        0,
                        [
                            cx - dir * 1.4 * s,
                            blushY - 4.2 * s,
                            cx + dir * 2.2 * s,
                            blushY,
                            cx - dir * 1.4 * s,
                            blushY + 4.2 * s,
                        ],
                        '#F43F5E',
                        1.8 * s
                    );
                }
            });
        }

        const drawOvalEye = (ex: number, ey: number, rx: number, ry: number, sparkle: boolean, dualDot = false) => {
            g.save();
            g.translate(ex, ey);
            g.scale(rx / 5, ry / 5);
            g.drawCircle(0, 0, 5, CERAMIC_INK);
            g.restore();
            if (sparkle) {
                const sp = (3.8 + Math.sin(this._time * 12) * 0.8) * s;
                this._drawStarburst4(g, ex, ey - 0.5 * s, sp, sp * 0.34, '#FEF08A', this._time * 3.5);
                this._drawStarburst4(g, ex, ey - 0.5 * s, sp * 0.58, sp * 0.22, '#FFFFFF', this._time * 3.5);
            } else {
                g.drawCircle(ex + lookX * 0.38 - 0.8 * s, ey + lookY * 0.38 - 1.5 * s, 1.45 * s, '#FFFFFF');
                if (dualDot) {
                    g.drawCircle(ex + lookX * 0.3 + 1.1 * s, ey + lookY * 0.3 + 1.4 * s, 0.9 * s, '#FFFFFF');
                }
            }
        };

        const blinkMod = (this._time + pl.x * 0.017 + pl.y * 0.011) % 4.6;
        const isBlinking = !goalWon && !goalHappy && !attractPull && !repelPush && blinkMod > 4.46;

        // Eyes per planet expression state
        if (goalWon) {
            // Sunny Goal on Victory: ecstatic sparkling eyes!
            const hop = -Math.abs(Math.sin(this._time * 10)) * 1.8 * s;
            drawOvalEye(fcx - eyeSpan, eyeY + hop, 4.4 * s, 5.6 * s, true);
            drawOvalEye(fcx + eyeSpan, eyeY + hop, 4.4 * s, 5.6 * s, true);
        } else if (goalHappy) {
            // Sunny Goal on winPreview / buddyInside: joyful `^ ^` smiling eyes!
            const bounce = -Math.sin(this._time * 7) * 0.9 * s;
            for (const dir of [-1, 1]) {
                const ex = fcx + dir * eyeSpan;
                const ey = eyeY + bounce;
                const w = 4.6 * s;
                const h = 3.8 * s;
                g.drawLines(
                    0,
                    0,
                    [ex - w, ey + h * 0.45, ex - w * 0.45, ey - h * 0.5, ex, ey - h * 0.72, ex + w * 0.45, ey - h * 0.5, ex + w, ey + h * 0.45],
                    CERAMIC_INK,
                    2.5 * s
                );
            }
        } else if (repelPush) {
            // Repel Planet pushing Buddy away: energetic squinting `> <` eyes!
            const vib = Math.sin(this._time * 28) * 0.6 * s;
            const ew = 4.6 * s;
            const eh = 3.6 * s;
            const lx = fcx - eyeSpan + vib;
            const rx = fcx + eyeSpan - vib;
            g.drawLines(0, 0, [lx - ew * 0.6, eyeY - eh, lx + ew * 0.7, eyeY, lx - ew * 0.6, eyeY + eh], CERAMIC_INK, 2.6 * s);
            g.drawLines(0, 0, [rx + ew * 0.6, eyeY - eh, rx - ew * 0.7, eyeY, rx + ew * 0.6, eyeY + eh], CERAMIC_INK, 2.6 * s);
        } else if (attractPull) {
            // Attract Planet pulling Buddy: cute wide-eyed tracking look!
            drawOvalEye(fcx - eyeSpan + lookX * 0.85, eyeY + lookY * 0.85, 4.3 * s, 5.5 * s, false, true);
            drawOvalEye(fcx + eyeSpan + lookX * 0.85, eyeY + lookY * 0.85, 4.3 * s, 5.5 * s, false, true);
        } else if (isBlinking) {
            for (const dir of [-1, 1]) {
                const ex = fcx + dir * eyeSpan;
                g.drawLines(0, 0, [ex - 3.8 * s, eyeY, ex, eyeY + 1.3 * s, ex + 3.8 * s, eyeY], CERAMIC_INK, 2.1 * s);
            }
        } else {
            // Default calm Kirby eyes subtly tracking Buddy (or cursor in Edit Mode!)
            drawOvalEye(fcx - eyeSpan + lookX * 0.75, eyeY + lookY * 0.75, 3.3 * s, 4.9 * s, false);
            drawOvalEye(fcx + eyeSpan + lookX * 0.75, eyeY + lookY * 0.75, 3.3 * s, 4.9 * s, false);
        }

        // Reactive Mouth
        if (goalWon) {
            // Joyful open happy smile with coral tongue
            const mw = 5.4 * s;
            const mh = 5.2 * s;
            g.drawPoly(
                0,
                0,
                [
                    fcx - mw, mouthY - 1.0 * s,
                    fcx + mw, mouthY - 1.0 * s,
                    fcx + mw * 0.72, mouthY + mh * 0.65,
                    fcx, mouthY + mh,
                    fcx - mw * 0.72, mouthY + mh * 0.65,
                ],
                '#FB7185',
                CERAMIC_INK,
                1.8 * s
            );
            g.drawCircle(fcx, mouthY + mh * 0.45, 2.2 * s, '#FDA4AF');
        } else if (attractPull) {
            // Cute surprised/pulling `"o"` mouth!
            const oR = (3.4 + Math.sin(this._time * 10) * 0.45) * s;
            g.drawCircle(fcx + lookX * 0.35, mouthY + 1.2 * s + lookY * 0.25, oR, '#FDA4AF', CERAMIC_INK, 1.9 * s);
        } else if (repelPush) {
            // Tight puffed `"w"` effort mouth!
            const mw = 4.6 * s;
            g.drawLines(
                0,
                0,
                [
                    fcx - mw, mouthY + 0.4 * s,
                    fcx - mw * 0.45, mouthY + 2.4 * s,
                    fcx, mouthY - 0.5 * s,
                    fcx + mw * 0.45, mouthY + 2.4 * s,
                    fcx + mw, mouthY + 0.4 * s,
                ],
                CERAMIC_INK,
                2.0 * s
            );
        } else if (goalHappy) {
            // Big cheerful smile curve
            const mw = 5.2 * s;
            g.drawLines(
                0,
                0,
                [fcx - mw, mouthY - 0.6 * s, fcx - mw * 0.45, mouthY + 2.8 * s, fcx + mw * 0.45, mouthY + 2.8 * s, fcx + mw, mouthY - 0.6 * s],
                CERAMIC_INK,
                2.1 * s
            );
        } else {
            // Tiny sweet Kirby smile
            const mw = 3.6 * s;
            g.drawLines(
                0,
                0,
                [fcx - mw, mouthY - 0.3 * s, fcx - mw * 0.4, mouthY + 1.9 * s, fcx + mw * 0.4, mouthY + 1.9 * s, fcx + mw, mouthY - 0.3 * s],
                CERAMIC_INK,
                1.8 * s
            );
        }

        g.restore();
    }

    /** Draws either the back half (behind planet) or front half (in front of planet) of a tilted storybook planetary ring! */
    private _drawPlanetRingHalf(
        g: Laya.Graphics,
        cx: number,
        cy: number,
        rx: number,
        ry: number,
        tilt: number,
        backHalf: boolean,
        ringFill: string,
        ringHi: string,
        bandWidth: number,
        alpha = 0.92
    ): void {
        const segs = 18;
        const aStart = backHalf ? Math.PI : 0;
        const aEnd = backHalf ? Math.PI * 2 : Math.PI;
        const pts: number[] = [];
        for (let i = 0; i <= segs; i++) {
            const a = aStart + (i / segs) * (aEnd - aStart);
            pts.push(Math.cos(a) * rx, Math.sin(a) * ry);
        }
        g.save();
        g.translate(cx, cy);
        g.rotate(tilt);
        VfxDraw.withAlpha(g, alpha, () => {
            g.drawLines(0, 0, pts, '#4E4760', bandWidth + 3.4);
            g.drawLines(0, 0, pts, ringFill, bandWidth);
            VfxDraw.withAlpha(g, 0.72, () => {
                g.drawLines(0, 0, pts, ringHi, Math.max(1.2, bandWidth * 0.34));
            });
        });
        g.restore();
    }

    /** Builds a clean inner lower-right cel shadow crescent polygon strictly inside circle radius rInner! */
    private _drawCelShadowCrescent(g: Laya.Graphics, r: number, col: string, alpha: number): void {
        const rIn = r - 1.2;
        const pts: number[] = [];
        // Outer arc along lower-right rim (-0.18 rad -> 2.38 rad)
        const steps = 16;
        for (let i = 0; i <= steps; i++) {
            const a = -0.18 + (i / steps) * 2.56;
            pts.push(Math.cos(a) * rIn, Math.sin(a) * rIn);
        }
        // Inner concave return curve shifting toward upper-left so light falls warmly from top-left
        for (let i = steps; i >= 0; i--) {
            const f = i / steps;
            const a = -0.18 + f * 2.56;
            const pinch = Math.sin(f * Math.PI);
            const ri = rIn * (1 - 0.34 * pinch);
            pts.push(Math.cos(a) * ri - pinch * r * 0.08, Math.sin(a) * ri - pinch * r * 0.08);
        }
        VfxDraw.withAlpha(g, alpha, () => {
            g.drawPoly(0, 0, pts, col);
        });
    }

    /** Crisp multi-layered Storybook Cel-Art Planet Body (Goal Sun-Cream, Attract Aqua-Sky, Repel Berry-Candy)! */
    private _drawCelPlanetBody(
        g: Laya.Graphics,
        pl: GravityPlanet,
        winPreview: boolean,
        buddyInside: boolean,
        bx: number,
        by: number,
        rock: number
    ): void {
        const r = pl.radius;
        const isRepel = !pl.isGoal && pl.strength < 0;
        const ink = '#4E4760';
        const tilt = pl.isGoal ? -0.24 : isRepel ? 0.3 : -0.32;
        const ringRx = r * (pl.isGoal ? 1.46 : 1.54);
        const ringRy = r * (pl.isGoal ? 0.36 : 0.4);
        const ringFill = pl.isGoal ? (winPreview ? '#BBF7D0' : '#FDE68A') : isRepel ? '#F9A8D4' : '#7DD3FC';
        const ringHi = pl.isGoal ? '#FFFBEB' : isRepel ? '#FCE7F3' : '#E0F2FE';
        const ringW = Math.max(4.5, r * 0.12);

        // Orbiting pastel mini-moonlet position (drawn behind planet when sin(oa) < 0, in front when >= 0!)
        const moonPhase = this._time * (isRepel ? -0.85 : 0.72) + pl.x * 0.015;
        const moonBack = Math.sin(moonPhase) < 0;
        const moonLocalX = Math.cos(moonPhase) * ringRx;
        const moonLocalY = Math.sin(moonPhase) * ringRy;
        const cosT = Math.cos(tilt);
        const sinT = Math.sin(tilt);
        const moonX = pl.x + moonLocalX * cosT - moonLocalY * sinT;
        const moonY = pl.y + moonLocalX * sinT + moonLocalY * cosT;
        const drawMiniMoon = () => {
            if (pl.isGoal) return;
            const mr = Math.max(4.4, r * 0.13);
            const mFill = isRepel ? '#FDE047' : '#FFFBEB';
            g.drawCircle(moonX, moonY, mr, mFill, ink, 1.8);
            g.drawCircle(moonX - mr * 0.28, moonY - mr * 0.28, mr * 0.34, '#FFFFFF');
        };

        // 1. Back half of tilted 3D pastel planetary ring (+ moonlet if currently behind!)
        this._drawPlanetRingHalf(g, pl.x, pl.y, ringRx, ringRy, tilt, true, ringFill, ringHi, ringW, pl.isGoal ? 0.72 : 0.9);
        if (moonBack) drawMiniMoon();

        // 2. Main Storybook Cel-Shaded Planet Sphere
        g.save();
        g.translate(pl.x, pl.y);
        g.rotate(rock);

        const baseCol = pl.isGoal ? '#FEF08A' : isRepel ? '#FBCFE8' : '#BAE6FD';
        const midShade = pl.isGoal ? '#FCD34D' : isRepel ? '#F472B6' : '#38BDF8';
        const deepShade = pl.isGoal ? '#F59E0B' : isRepel ? '#DB2777' : '#0284C7';
        const patchA = pl.isGoal ? '#FFFBEB' : isRepel ? '#FCE7F3' : '#A7F3D0';
        const patchB = pl.isGoal ? '#FDE68A' : isRepel ? '#F5D0FE' : '#E0F2FE';

        VfxDraw.withAlpha(g, winPreview || buddyInside ? 0.34 : 0.22, () => {
            g.drawCircle(0, 0, r * 1.12, pl.isGoal ? '#FEF08A' : isRepel ? '#F9A8D4' : '#7DD3FC');
        });
        g.drawCircle(0, 0, r, baseCol);
        VfxDraw.withAlpha(g, 0.54, () => {
            g.drawCircle(-r * 0.24, -r * 0.26, r * 0.56, '#FFFFFF');
        });

        const drift = Math.sin(this._time * 0.55 + pl.x * 0.01) * r * 0.08;
        const drawBandPill = (px: number, py: number, w: number, h: number, col: string, a: number) => {
            VfxDraw.withAlpha(g, a, () => {
                g.drawPath(px - w * 0.5, py - h * 0.5, roundRectPath(w, h, h * 0.5), { fillStyle: col });
            });
        };
        if (pl.isGoal) {
            drawBandPill(-r * 0.42 + drift * 0.5, -r * 0.34, r * 0.5, r * 0.22, patchA, 0.88);
            drawBandPill(r * 0.4 - drift * 0.4, -r * 0.28, r * 0.44, r * 0.2, patchB, 0.82);
            drawBandPill(-r * 0.44 - drift * 0.3, r * 0.42, r * 0.42, r * 0.18, '#FCE7F3', 0.72);
            drawBandPill(r * 0.36 + drift * 0.4, r * 0.44, r * 0.44, r * 0.19, '#DBEAFE', 0.74);
        } else if (isRepel) {
            drawBandPill(-r * 0.32 + drift, -r * 0.44, r * 0.68, r * 0.22, patchA, 0.82);
            drawBandPill(r * 0.3 - drift, -r * 0.18, r * 0.5, r * 0.18, patchB, 0.74);
            drawBandPill(-r * 0.2 - drift * 0.6, r * 0.46, r * 0.62, r * 0.2, '#FEF08A', 0.56);
        } else {
            drawBandPill(-r * 0.36 + drift, -r * 0.4, r * 0.6, r * 0.24, patchA, 0.78);
            drawBandPill(r * 0.34 - drift * 0.7, -r * 0.24, r * 0.5, r * 0.2, patchB, 0.84);
            drawBandPill(r * 0.2 + drift * 0.5, r * 0.46, r * 0.56, r * 0.2, patchA, 0.68);
        }

        this._drawCelShadowCrescent(g, r, midShade, pl.isGoal ? 0.44 : 0.46);
        this._drawCelShadowCrescent(g, r * 0.99, deepShade, pl.isGoal ? 0.16 : 0.2);

        VfxDraw.withAlpha(g, 0.86, () => {
            g.save();
            g.translate(-r * 0.46, -r * 0.46);
            g.rotate(-0.72);
            g.scale(1.65, 0.7);
            g.drawCircle(0, 0, r * 0.15, '#FFFFFF');
            g.restore();
            g.drawCircle(-r * 0.62, -r * 0.18, r * 0.065, '#FFFFFF');
        });
        g.drawCircle(0, 0, r, undefined, ink, Math.max(2.5, Math.min(3.2, r * 0.058)));
        g.restore();

        // 3. Crisp Kirby-style Planet Expression over the open pastel center!
        this._drawPlanetFace(g, pl, winPreview, buddyInside, bx, by, rock);

        // 4. Front half of tilted 3D pastel planetary ring (+ moonlet when crossing in front!)
        this._drawPlanetRingHalf(g, pl.x, pl.y, ringRx, ringRy, tilt, false, ringFill, ringHi, ringW, pl.isGoal ? 0.78 : 0.94);
        if (!moonBack) drawMiniMoon();
    }

    private _drawPlanet(g: Laya.Graphics, pl: GravityPlanet, bx: number, by: number): void {
        const winPreview = pl.isGoal && !this._model.simulating && this._previewData.willWin;
        const buddyInside =
            this._model.simulating &&
            !this._model.levelWon &&
            this._model.ball.alive &&
            Math.hypot(bx - pl.x, by - pl.y) < pl.gravityRadius;
        const isRepel = !pl.isGoal && pl.strength < 0;
        const rimCol = winPreview ? '#16A34A' : pl.isGoal ? '#F59E0B' : isRepel ? '#EC4899' : '#0284C7';
        const auraCol = winPreview ? '#BBF7D0' : pl.isGoal ? '#FEF3C7' : isRepel ? '#FCE7F3' : '#BAE6FD';

        // Soft airy atmospheric radial haze inside gravity well (immediately shows gravity reach without muddying the sky!)
        VfxDraw.withAlpha(g, winPreview || buddyInside ? 0.14 : 0.085, () => {
            g.drawCircle(pl.x, pl.y, pl.gravityRadius, auraCol);
        });
        VfxDraw.withAlpha(g, winPreview || buddyInside ? 0.12 : 0.07, () => {
            g.drawCircle(pl.x, pl.y, pl.radius + (pl.gravityRadius - pl.radius) * 0.52, auraCol);
        });

        // 6 Delicate Swirling Curved Gravitational Flow Streamlines inside gravity well!
        const streamCount = 6;
        const streamSpeed = buddyInside ? 0.78 : 0.34;
        for (let i = 0; i < streamCount; i++) {
            const baseA = (i * Math.PI * 2) / streamCount + this._time * (isRepel ? -0.18 : 0.22);
            const ph = (this._time * streamSpeed + i * 0.167) % 1;
            const rOuter = pl.gravityRadius - 6;
            const rInner = pl.radius + 14;
            const segs = 7;
            const pts: number[] = [];
            const arcSpan = 0.42;
            for (let k = 0; k <= segs; k++) {
                const u = k / segs;
                const progress = isRepel ? ph * 0.58 + u * 0.42 : 1 - (ph * 0.58 + u * 0.42);
                const r = rInner + (rOuter - rInner) * Math.max(0, Math.min(1, progress));
                const swirl = (1 - progress) * (isRepel ? -0.45 : 0.55);
                const a = baseA + swirl + u * (isRepel ? -arcSpan * 0.25 : arcSpan * 0.25);
                pts.push(pl.x + Math.cos(a) * r, pl.y + Math.sin(a) * r);
            }
            const sa = Math.sin(ph * Math.PI) * (buddyInside ? 0.34 : winPreview ? 0.24 : 0.17);
            if (sa > 0.015) {
                VfxDraw.withAlpha(g, sa, () => {
                    g.drawLines(0, 0, pts, rimCol, buddyInside ? 2.1 : 1.5);
                    g.drawCircle(pts[pts.length - 2], pts[pts.length - 1], buddyInside ? 2.4 : 1.7, '#FFFFFF');
                });
            }
        }

        // Subtle animated inward-pull / outward-push harmonic wave ring so players FEEL gravity direction at a glance!
        const waveCycle = (this._time * (buddyInside ? 0.85 : 0.36) + (pl.x * 0.003)) % 1;
        const waveFrac = isRepel ? waveCycle : 1 - waveCycle;
        const waveR = pl.radius + 10 + waveFrac * (pl.gravityRadius - pl.radius - 10);
        const waveA = Math.sin(waveCycle * Math.PI) * (buddyInside ? 0.34 : winPreview ? 0.24 : 0.16);
        VfxDraw.withAlpha(g, waveA, () => {
            g.drawCircle(pl.x, pl.y, waveR, undefined, rimCol, buddyInside ? 2.0 : 1.35);
        });

        // Crisp legible dashed gravity boundary ring (always clearly readable even against bright pastel skies!)
        const dashCount = Math.max(26, Math.round(pl.gravityRadius * 0.16));
        const stepA = (Math.PI * 2) / dashCount;
        const dashArc = stepA * 0.44;
        const rotSpeed = buddyInside ? 0.18 : 0.06;
        const rotPhase = this._time * (isRepel ? -rotSpeed : rotSpeed);
        const ringAlpha = winPreview ? 0.44 : buddyInside ? 0.48 : 0.28;
        VfxDraw.withAlpha(g, ringAlpha, () => {
            for (let i = 0; i < dashCount; i++) {
                const a0 = rotPhase + i * stepA;
                const a1 = a0 + dashArc;
                g.drawLine(
                    pl.x + Math.cos(a0) * pl.gravityRadius,
                    pl.y + Math.sin(a0) * pl.gravityRadius,
                    pl.x + Math.cos(a1) * pl.gravityRadius,
                    pl.y + Math.sin(a1) * pl.gravityRadius,
                    rimCol,
                    winPreview || buddyInside ? 2.2 : 1.6
                );
            }
        });

        // Win-lock celebratory pulse ring expanding softly from the Goal Planet when preview flips to WIN!
        if (pl.isGoal && this._winLockPulse > 0.01) {
            const p = 1 - this._winLockPulse;
            const pr = pl.radius + 8 + p * 84;
            VfxDraw.withAlpha(g, this._winLockPulse * 0.72, () => {
                g.drawCircle(pl.x, pl.y, pr, undefined, '#FDE047', 4.5 * this._winLockPulse + 1);
                g.drawCircle(pl.x, pl.y, pr * 0.92, undefined, '#34D399', 2.4 * this._winLockPulse + 0.8);
            });
        }

        // Goal Planet: radiant 12-petal alternating sunlit sunbeams rotating smoothly behind sphere!
        if (pl.isGoal) {
            const rayCount = 12;
            const rayRot = this._time * (winPreview || this._model.levelWon ? 0.55 : 0.24);
            const rayAlpha = winPreview || this._model.levelWon ? 0.9 : 0.66;
            const rIn = pl.radius + 6;
            VfxDraw.withAlpha(g, rayAlpha, () => {
                for (let i = 0; i < rayCount; i++) {
                    const a = rayRot + (i * Math.PI * 2) / rayCount;
                    const isLong = i % 2 === 0;
                    const pulse = Math.sin(this._time * 4.5 + i * 1.1) * 2.2;
                    const rOut = pl.radius + (isLong ? (winPreview || this._model.levelWon ? 24 : 18) : 13) + pulse;
                    g.drawLine(
                        pl.x + Math.cos(a) * rIn,
                        pl.y + Math.sin(a) * rIn,
                        pl.x + Math.cos(a) * rOut,
                        pl.y + Math.sin(a) * rOut,
                        isLong ? '#FDE047' : '#FFFBEB',
                        isLong ? 3.8 : 2.6
                    );
                }
            });
        }

        const rock = Math.sin(this._time * 0.9 + pl.x) * 0.04;
        this._drawCelPlanetBody(g, pl, winPreview, buddyInside, bx, by, rock);

        // Delicate orbiting dust motes gently circling each planet
        const moteCount = pl.isGoal ? 4 : 3;
        const moteColor = pl.isGoal ? '#FEF08A' : pl.strength < 0 ? '#F9A8D4' : '#BAE6FD';
        for (let i = 0; i < moteCount; i++) {
            const oa = this._time * (pl.strength < 0 ? -0.95 : 0.85) + (i * Math.PI * 2) / moteCount + pl.x * 0.01;
            const orbitR = pl.radius + 13 + (i % 2) * 8;
            const mx = pl.x + Math.cos(oa) * orbitR;
            const my = pl.y + Math.sin(oa) * orbitR * 0.86;
            VfxDraw.withAlpha(g, 0.74, () => {
                g.drawCircle(mx, my, 2.2 + (i % 2) * 0.8, i === 0 ? '#FFFFFF' : moteColor);
            });
        }

        if (pl.isGoal) {
            const bob = Math.sin(this._time * 4.2) * 3.5;
            const crownR = winPreview ? 16.5 * (1 + Math.sin(this._time * 6) * 0.08) : 15.5;
            UiIcons.drawCrown(g, pl.x, pl.y - pl.radius - 17 + bob, crownR, '#FDE047', CERAMIC_INK);
        } else {
            // 4 crisp minimal inward/outward pull chevrons — pulse lively when Buddy enters this gravity field!
            const sign = pl.strength < 0 ? 1 : -1;
            const chevCol = pl.strength < 0 ? '#EC4899' : '#0284C7';
            const chevSpeed = buddyInside ? 11.5 : 4.0;
            const chevAmp = buddyInside ? 5.8 : 2.5;
            VfxDraw.withAlpha(g, buddyInside ? 0.96 : 0.74, () => {
                for (let i = 0; i < 4; i++) {
                    const a = (i * Math.PI) / 2 + Math.PI * 0.25;
                    const rMid = pl.radius + 15 + Math.sin(this._time * chevSpeed + (buddyInside ? i * 0.4 : 0)) * chevAmp * sign;
                    const cx = pl.x + Math.cos(a) * rMid;
                    const cy = pl.y + Math.sin(a) * rMid;
                    const ux = Math.cos(a) * sign;
                    const uy = Math.sin(a) * sign;
                    const nx = -uy;
                    const ny = ux;
                    const s = buddyInside ? 1.18 : 1.0;
                    g.drawLines(
                        0,
                        0,
                        [
                            cx - ux * 4.5 * s + nx * 5.2 * s,
                            cy - uy * 4.5 * s + ny * 5.2 * s,
                            cx + ux * 4.5 * s,
                            cy + uy * 4.5 * s,
                            cx - ux * 4.5 * s - nx * 5.2 * s,
                            cy - uy * 4.5 * s - ny * 5.2 * s,
                        ],
                        chevCol,
                        buddyInside ? 2.7 : 2.2
                    );
                }
            });
        }
    }

    private _drawPortalPair(g: Laya.Graphics, portal: WormholePair, pi: number): void {
        const idxA = Math.min(this._portalSpinPhase.length - 2, pi * 2);
        const idxB = idxA + 1;
        const spinA = this._portalSpinPhase[idxA];
        const spinB = this._portalSpinPhase[idxB];
        const proxA = this._portalProx[idxA];
        const proxB = this._portalProx[idxB];

        // Subtle sparse dotted tether connecting Portal A -> Portal B (brightens when suction anticipation triggers!)
        const tetherBoost = Math.max(proxA, proxB);
        const steps = 8;
        for (let i = 1; i < steps; i++) {
            const t = i / steps + ((this._time * (0.28 + tetherBoost * 0.45)) % (1 / steps));
            if (t >= 0.96) continue;
            const px = portal.a.x + (portal.b.x - portal.a.x) * t;
            const py = portal.a.y + (portal.b.y - portal.a.y) * t - Math.sin(t * Math.PI) * 32;
            VfxDraw.withAlpha(g, 0.28 + tetherBoost * 0.4, () => {
                g.drawCircle(px, py, 2.5 + tetherBoost * 1.0, portal.color);
            });
        }
        this._drawPortalNode(g, portal.a, portal.radius, portal.color, portal.exitAngleA, spinA, proxA, proxB);
        this._drawPortalNode(g, portal.b, portal.radius, portal.color, portal.exitAngleB, spinB, proxB, proxA);
    }

    private _drawPortalNode(
        g: Laya.Graphics,
        pos: Vec2,
        radius: number,
        color: string,
        exitAngle: number | undefined,
        spinAngle: number,
        suctionProx: number,
        pairedExitPulse: number
    ): void {
        const cd = this._model.simulating ? this._model.ball.portalCooldown : 0;
        const onCooldown = cd > 0.005;

        // 3 Inward-pulling spiral intake arcs when Buddy approaches within radius + 95px (portalCooldown <= 0)!
        if (suctionProx > 0.04 && !onCooldown) {
            const intakeFlow = this._time * (2.2 + suctionProx * 1.8);
            for (let arm = 0; arm < 3; arm++) {
                const phase = (intakeFlow + arm / 3) % 1;
                const arcPts: number[] = [];
                const arcSegs = 6;
                const rOuter = radius + 24 + suctionProx * 14;
                const rInner = radius * 0.84;
                for (let k = 0; k <= arcSegs; k++) {
                    const u = k / arcSegs;
                    const frac = Math.min(1, phase * 0.65 + u * 0.55);
                    const r = rOuter + (rInner - rOuter) * frac;
                    const a = spinAngle * 1.15 + (arm * Math.PI * 2) / 3 - frac * 1.35;
                    arcPts.push(pos.x + Math.cos(a) * r, pos.y + Math.sin(a) * r);
                }
                const arcAlpha = Math.sin(phase * Math.PI) * (0.35 + suctionProx * 0.55);
                VfxDraw.withAlpha(g, arcAlpha, () => {
                    g.drawLines(0, 0, arcPts, color, 2.6 + suctionProx * 1.2);
                    g.drawLines(0, 0, arcPts, '#FFFFFF', 1.2);
                });
            }
        }

        // Multi-Layered Storybook Vector Galaxy Vortex (3 counter-rotating luminous spiral arms + orbiting stardust gems!)
        const coreAlpha = onCooldown ? 0.62 : 0.98;
        const ink = '#4E4760';
        VfxDraw.withAlpha(g, onCooldown ? 0.14 : 0.24 + suctionProx * 0.2, () => {
            g.drawCircle(pos.x, pos.y, radius * (1.22 + Math.sin(this._time * 4.5) * 0.04), color);
        });
        VfxDraw.withAlpha(g, coreAlpha, () => {
            // Deep royal indigo cosmic event-horizon disc with bold storybook rim!
            g.drawCircle(pos.x, pos.y, radius * 0.96, '#312E81', ink, 2.6);
            g.drawCircle(pos.x, pos.y, radius * 0.74, '#1E1B4B');
            // 3 Luminous pastel galaxy spiral arms swirling smoothly into the core
            const armCols = [color, '#67E8F9', '#F0ABFC'];
            for (let arm = 0; arm < 3; arm++) {
                const pts: number[] = [];
                for (let k = 0; k <= 10; k++) {
                    const frac = k / 10;
                    const a = spinAngle * 1.45 + (arm * Math.PI * 2) / 3 + frac * 2.85;
                    const r = (0.14 + frac * 0.72) * radius;
                    pts.push(pos.x + Math.cos(a) * r, pos.y + Math.sin(a) * r);
                }
                VfxDraw.withAlpha(g, 0.75, () => g.drawLines(0, 0, pts, armCols[arm], 3.8));
                VfxDraw.withAlpha(g, 0.92, () => g.drawLines(0, 0, pts, '#FFFFFF', 1.45));
            }
            // Radiant pulsing star-singularity core
            const coreR = radius * (0.22 + Math.sin(this._time * 7) * 0.03 + suctionProx * 0.06);
            g.drawCircle(pos.x, pos.y, coreR * 1.45, '#A5F3FC');
            this._drawStarburst4(g, pos.x, pos.y, coreR * 1.8, coreR * 0.55, '#FFFFFF', -spinAngle * 1.2);
            g.drawCircle(pos.x, pos.y, coreR * 0.75, '#FFFFFF');
        });
        // 4 Orbiting cosmic dust gems circling the portal horizon!
        for (let k = 0; k < 4; k++) {
            const oa = -spinAngle * 0.85 + (k * Math.PI) * 0.5;
            const gr = radius * 1.02;
            const gx = pos.x + Math.cos(oa) * gr;
            const gy = pos.y + Math.sin(oa) * gr;
            VfxDraw.withAlpha(g, onCooldown ? 0.35 : 0.88, () => {
                g.drawCircle(gx, gy, k % 2 === 0 ? 2.6 : 1.9, k % 2 === 0 ? '#FEF08A' : '#FFFFFF');
            });
        }
        VfxDraw.withAlpha(g, onCooldown ? 0.42 : 0.78 + suctionProx * 0.22, () => {
            g.drawCircle(pos.x, pos.y, radius, undefined, color, 2.2 + suctionProx * 1.0);
        });

        // Clean shrinking cooldown arc around rim while portalCooldown > 0
        if (onCooldown) {
            const cdRatio = Math.max(0, Math.min(1, cd / 0.42));
            const cdR = radius + 4.5;
            const segs = Math.max(3, Math.ceil(cdRatio * 20));
            const cdPts: number[] = [];
            const startA = -Math.PI * 0.5;
            const sweep = cdRatio * Math.PI * 2;
            for (let i = 0; i <= segs; i++) {
                const a = startA + (i / segs) * sweep;
                cdPts.push(pos.x + Math.cos(a) * cdR, pos.y + Math.sin(a) * cdR);
            }
            if (cdPts.length >= 4) {
                VfxDraw.withAlpha(g, 0.9, () => {
                    g.drawLines(0, 0, cdPts, '#FFFFFF', 3.6);
                    g.drawLines(0, 0, cdPts, color, 2.0);
                });
            }
        }

        // Paired exit anticipation pulse on exit chevron!
        if (exitAngle !== undefined) {
            const pulseWave = pairedExitPulse > 0.04 ? Math.sin(this._time * 16) * 0.5 + 0.5 : 0;
            const ext = radius + 26 + pairedExitPulse * (4 + pulseWave * 5);
            const ex = pos.x + Math.cos(exitAngle) * ext;
            const ey = pos.y + Math.sin(exitAngle) * ext;
            VfxDraw.drawArrow(
                g,
                pos.x + Math.cos(exitAngle) * (radius + 4),
                pos.y + Math.sin(exitAngle) * (radius + 4),
                ex,
                ey,
                '#FFFFFF',
                3.4 + pairedExitPulse * 1.2,
                8.5 + pairedExitPulse * 2.2,
                CERAMIC_INK
            );
            if (pairedExitPulse > 0.04 && !onCooldown) {
                const ux = Math.cos(exitAngle);
                const uy = Math.sin(exitAngle);
                const nx = -uy;
                const ny = ux;
                const cx = ex + ux * (6 + pulseWave * 5);
                const cy = ey + uy * (6 + pulseWave * 5);
                VfxDraw.withAlpha(g, (0.45 + pulseWave * 0.45) * pairedExitPulse, () => {
                    g.drawLines(
                        0,
                        0,
                        [cx - ux * 5 + nx * 6.5, cy - uy * 5 + ny * 6.5, cx + ux * 3, cy + uy * 3, cx - ux * 5 - nx * 6.5, cy - uy * 5 - ny * 6.5],
                        color,
                        2.6
                    );
                });
            }
        } else if (pairedExitPulse > 0.04 && !onCooldown) {
            const pulseR = radius + 5 + Math.sin(this._time * 16) * 2.5;
            VfxDraw.withAlpha(g, 0.58 * pairedExitPulse, () => {
                g.drawCircle(pos.x, pos.y, pulseR, undefined, '#FFFFFF', 2.2);
            });
        }
    }

    /** Builds physically swaying storybook blossom & sprout pins along every non-bouncy architectural ramp! */
    private _rebuildRampFlora(): void {
        this._rampFlora = [];
        const palette = ['#F9A8D4', '#FEF08A', '#7DD3FC', '#C4B5FD'];
        const plats = this._model.spec.platforms;
        for (let pi = 0; pi < plats.length; pi++) {
            const plat = plats[pi];
            if (plat.bouncy) continue;
            const count = Math.max(3, Math.min(6, Math.round(plat.w / 56)));
            const span = Math.max(24, plat.w - 46);
            for (let k = 0; k < count; k++) {
                const frac = count === 1 ? 0.5 : k / (count - 1);
                const localX = -span * 0.5 + frac * span;
                this._rampFlora.push({
                    platIdx: pi,
                    localX,
                    angle: 0,
                    vel: 0,
                    bloom: 0,
                    cooldown: 0,
                    color: palette[(pi * 3 + k) % palette.length],
                    style: k % 2 === 0 ? 'blossom' : 'sprout',
                });
            }
        }
    }

    /** Steps damped spring physics for ramp flora so Buddy physically bends & wakes every blossom he rolls over! */
    private _stepRampFlora(dt: number): void {
        const plats = this._model.spec.platforms;
        const b = this._model.ball;
        const live = this._model.simulating && !this._model.levelWon && b.alive;
        const bSpd = live ? Math.hypot(b.vx, b.vy) : 0;

        for (let i = 0; i < this._rampFlora.length; i++) {
            const pin = this._rampFlora[i];
            const plat = plats[pin.platIdx];
            if (!plat) continue;
            if (pin.cooldown > 0) pin.cooldown = Math.max(0, pin.cooldown - dt);
            if (pin.bloom > 0) pin.bloom = Math.max(0, pin.bloom - dt * 2.4);

            const breeze = Math.sin(this._time * 2.4 + i * 1.15 + plat.x * 0.01) * 0.08;
            if (live && bSpd > 28) {
                const cosA = Math.cos(plat.angle);
                const sinA = Math.sin(plat.angle);
                const topHalf = plat.h * 0.5;
                const wx = plat.x + pin.localX * cosA + topHalf * sinA;
                const wy = plat.y + pin.localX * sinA - topHalf * cosA;
                const d = Math.hypot(b.x - wx, b.y - wy);
                if (d < ORBIT_BALL_RADIUS + 18) {
                    const tangentSpd = b.vx * cosA + b.vy * sinA;
                    const pushDir = Math.abs(tangentSpd) > 8 ? Math.sign(tangentSpd) : 1;
                    const strength = Math.min(1.6, 0.5 + bSpd / 280);
                    pin.vel += pushDir * strength * 14.5 * dt * 14;
                    pin.bloom = Math.max(pin.bloom, 1.0);
                    if (pin.cooldown <= 0) {
                        pin.cooldown = 0.28;
                        this._sfx.playFloraPlink(i, this._panFromX(wx));
                        // Shed 2 tiny sunlit pastel pollen petals!
                        for (let k = 0; k < 2; k++) {
                            const p = this._sparks[this._sparkCursor];
                            this._sparkCursor = (this._sparkCursor + 1) % this._sparks.length;
                            p.active = true;
                            p.kind = 'dot';
                            p.screenSpace = false;
                            p.x = wx + (Math.random() - 0.5) * 6;
                            p.y = wy - 8 + (Math.random() - 0.5) * 4;
                            p.vx = b.vx * 0.18 + (Math.random() - 0.5) * 55;
                            p.vy = -38 - Math.random() * 44;
                            p.gravity = 42;
                            p.drag = 2.6;
                            p.rot = 0;
                            p.vRot = 0;
                            p.color = k === 0 ? pin.color : '#FFFFFF';
                            p.size = 2.2 + Math.random() * 1.4;
                            p.maxLife = 0.45 + Math.random() * 0.2;
                            p.life = p.maxLife;
                        }
                    }
                }
            }

            const acc = (breeze - pin.angle) * 118 - pin.vel * 6.8;
            pin.vel += acc * dt;
            pin.angle = Math.max(-1.15, Math.min(1.15, pin.angle + pin.vel * dt));
        }
    }

    private _drawPlatform(g: Laya.Graphics, plat: PlatformBlock, idx: number): void {
        const sq = this._platSquash[idx];
        const sqAmp = sq?.amp ?? 0;
        const wave = sqAmp > 0.005 ? Math.sin(sq.phase) * sqAmp : 0;
        const sx = 1 + wave * (plat.bouncy ? 0.16 : 0.05);
        const sy = 1 - wave * (plat.bouncy ? 0.22 : 0.08);
        const ink = '#4E4760';

        // ===== Bouncy Pink Cloud: Ultra-Plush Storybook Cotton-Candy Vector Cloud Pillow! =====
        if (plat.bouncy) {
            g.save();
            g.translate(plat.x, plat.y);
            g.rotate(plat.angle);
            const floatY = Math.sin(this._time * 2.6 + idx * 1.7) * 2.2;
            g.translate(0, floatY);

            // Soft cotton-candy aura behind cloud
            const auraPulse = 1 + Math.sin(this._time * 3.8 + idx) * 0.04;
            VfxDraw.withAlpha(g, 0.22 + sqAmp * 0.26, () => {
                g.drawCircle(-plat.w * 0.3 * auraPulse, 4, plat.h * 0.84 * auraPulse, '#F472B6');
                g.drawCircle(plat.w * 0.3 * auraPulse, 4, plat.h * 0.84 * auraPulse, '#F472B6');
                g.drawCircle(0, -6, plat.h * 0.96 * auraPulse, '#F9A8D4');
            });

            // 3 cute bobbing upward pink spring chevrons floating softly above the cloud rim!
            for (let k = -1; k <= 1; k++) {
                const ph = (this._time * 1.45 + (k + 1) * 0.22) % 1;
                const cy = -plat.h * 0.96 - ph * 16;
                const cx = k * plat.w * 0.22;
                const ca = Math.sin(ph * Math.PI) * (0.8 + sqAmp * 0.2);
                VfxDraw.withAlpha(g, ca, () => {
                    g.drawLines(0, 0, [cx - 6, cy + 4, cx, cy - 2.5, cx + 6, cy + 4], '#EC4899', 2.4);
                    g.drawLines(0, 0, [cx - 4.2, cy + 8.5, cx, cy + 4, cx + 4.2, cy + 8.5], '#F9A8D4', 1.8);
                });
            }

            if (Math.abs(sx - 1) > 0.002 || Math.abs(sy - 1) > 0.002) {
                g.scale(sx, sy);
            }

            // 5 plush scalloped cotton-candy cloud lobes aligned cleanly to exact collider bounds!
            const hw = plat.w * 0.5;
            const hh = plat.h * 0.5;
            const lobes: { x: number; y: number; r: number }[] = [
                { x: -hw * 0.72, y: hh * 0.12, r: hh * 0.86 },
                { x: hw * 0.72, y: hh * 0.12, r: hh * 0.86 },
                { x: -hw * 0.36, y: -hh * 0.28, r: hh * 1.04 },
                { x: hw * 0.36, y: -hh * 0.24, r: hh * 1.0 },
                { x: 0, y: -hh * 0.42, r: hh * 1.12 },
            ];
            const baseW = plat.w * 0.82;
            const baseH = hh * 1.15;
            const baseX = -baseW * 0.5;
            const baseY = -hh * 0.12;
            const outPad = 2.8;

            // Pass 1: Continuous bold #4E4760 outer storybook contour (ZERO interior ink seams!)
            g.drawPath(baseX - outPad, baseY - outPad * 0.5, roundRectPath(baseW + outPad * 2, baseH + outPad * 1.6, (baseH + outPad * 1.6) * 0.48), { fillStyle: ink });
            for (const lb of lobes) {
                g.drawCircle(lb.x, lb.y, lb.r + outPad, ink);
            }
            // Pass 2: Warm rose-pink plush lower cushion shade
            g.drawPath(baseX, baseY, roundRectPath(baseW, baseH, baseH * 0.48), { fillStyle: '#F9A8D4' });
            for (const lb of lobes) {
                g.drawCircle(lb.x, lb.y, lb.r, '#F9A8D4');
            }
            // Pass 3: Creamy cotton-candy strawberry blush body lifted slightly upward
            g.drawPath(baseX + 2, baseY - 2, roundRectPath(baseW - 4, baseH * 0.76, baseH * 0.38), { fillStyle: '#FCE7F3' });
            for (const lb of lobes) {
                g.drawCircle(lb.x, lb.y - 2.6, lb.r * 0.92, '#FCE7F3');
            }
            // Pass 4: Radiant sunlit pearl-white upper puffs + glossy bubbles!
            VfxDraw.withAlpha(g, 0.9, () => {
                g.drawCircle(-hw * 0.36, -hh * 0.46, hh * 0.62, '#FFFFFF');
                g.drawCircle(0, -hh * 0.62, hh * 0.68, '#FFFFFF');
                g.drawCircle(hw * 0.36, -hh * 0.42, hh * 0.56, '#FFFFFF');
                g.drawCircle(-hw * 0.7, -hh * 0.1, hh * 0.42, '#FFFFFF');
            });
            VfxDraw.withAlpha(g, 0.85, () => {
                g.drawCircle(-hw * 0.18, -hh * 0.95, 3.4, '#FFFFFF');
                g.drawCircle(-hw * 0.46, -hh * 0.76, 2.4, '#FFFFFF');
            });

            // Pass 5: Expressive Kirby-Cloud Face (calm blinking -> beaming ecstatic `^ ‿ ^` on bounce!)
            const happy = sqAmp > 0.1;
            const blink = !happy && ((this._time + idx * 1.9) % 4.4) > 4.26;
            VfxDraw.withAlpha(g, happy ? 0.66 : 0.44, () => {
                g.save();
                g.translate(-22, 5);
                g.scale(1.35, 0.8);
                g.drawCircle(0, 0, 5.2, '#FB7185');
                g.restore();
                g.save();
                g.translate(22, 5);
                g.scale(1.35, 0.8);
                g.drawCircle(0, 0, 5.2, '#FB7185');
                g.restore();
            });
            if (happy) {
                for (const dir of [-1, 1]) {
                    const ex = dir * 13;
                    g.drawLines(0, 0, [ex - 4.8, 1.5, ex, -4.4, ex + 4.8, 1.5], CERAMIC_INK, 2.5);
                }
                g.drawPoly(0, 0, [-5.5, 4, 5.5, 4, 3.8, 9.2, 0, 10.4, -3.8, 9.2], '#FB7185', CERAMIC_INK, 1.7);
            } else if (blink) {
                for (const dir of [-1, 1]) {
                    const ex = dir * 13;
                    g.drawLines(0, 0, [ex - 4, -0.5, ex, 1.2, ex + 4, -0.5], CERAMIC_INK, 2.0);
                }
                g.drawLines(0, 0, [-4.2, 4, 0, 6.6, 4.2, 4], CERAMIC_INK, 2.0);
            } else {
                for (const dir of [-1, 1]) {
                    const ex = dir * 13;
                    g.save();
                    g.translate(ex, -1.2);
                    g.scale(0.85, 1.15);
                    g.drawCircle(0, 0, 3.2, CERAMIC_INK);
                    g.restore();
                    g.drawCircle(ex - 0.9, -2.5, 1.15, '#FFFFFF');
                }
                g.drawLines(0, 0, [-4.4, 4, 0, 6.8, 4.4, 4], CERAMIC_INK, 2.0);
            }
            g.restore();
            return;
        }

        // ===== Non-Bouncy Ramp: Monument-Valley × Kirby Isometric Pastel Storybook Platform + Swaying Flora! =====
        g.save();
        g.translate(plat.x, plat.y);
        g.rotate(plat.angle);
        if (Math.abs(sx - 1) > 0.002 || Math.abs(sy - 1) > 0.002) {
            g.scale(sx, sy);
        }

        const hw = plat.w * 0.5;
        const hh = plat.h * 0.5;
        const rCorner = Math.min(11, hh * 0.55);
        const depth3d = 7.5;

        // 1. Soft airy underside ambient shadow
        VfxDraw.withAlpha(g, 0.16, () => {
            g.drawPath(-hw + 3, -hh + depth3d + 4, roundRectPath(plat.w, plat.h, rCorner), { fillStyle: '#6D28D9' });
        });

        // 2. Extruded 3D Shaded Architectural Front/Underside Slab
        g.drawPath(
            -hw,
            -hh + depth3d,
            roundRectPath(plat.w, plat.h, rCorner),
            { fillStyle: '#A78BFA' },
            { strokeStyle: ink, lineWidth: 2.6 }
        );
        // Subtle deeper underside edge rim
        VfxDraw.withAlpha(g, 0.34, () => {
            g.drawPath(-hw + 3, hh + depth3d - 6.5, roundRectPath(plat.w - 6, 4.5, 2.2), { fillStyle: '#6D28D9' });
        });

        // 3. Main Sunlit Pastel Lavender Deck aligned 1:1 to exact physics collider!
        g.drawPath(
            -hw,
            -hh,
            roundRectPath(plat.w, plat.h, rCorner),
            { fillStyle: '#DDD6FE' },
            { strokeStyle: ink, lineWidth: 2.6 }
        );

        // 4. Sunlit Upper Deck Bevel Lip + Crisp White Specular Top Edge
        g.drawPath(-hw + 2.5, -hh + 2.2, roundRectPath(plat.w - 5, Math.max(7, plat.h * 0.36), Math.max(4, rCorner - 2)), {
            fillStyle: '#F5F3FF',
        });
        VfxDraw.withAlpha(g, 0.85, () => {
            g.drawLine(-hw + rCorner, -hh + 2.8, hw - rCorner, -hh + 2.8, '#FFFFFF', 2.0);
        });

        // 5. Delicate Monument-Valley Geometric Diamond Inlays & Pearl Rivets along front face!
        const inlayCount = Math.max(2, Math.floor(plat.w / 72));
        const inlaySpan = Math.max(20, plat.w - 58);
        for (let i = 0; i < inlayCount; i++) {
            const frac = inlayCount === 1 ? 0.5 : i / (inlayCount - 1);
            const ix = -inlaySpan * 0.5 + frac * inlaySpan;
            const iy = 2.5;
            VfxDraw.withAlpha(g, 0.55, () => {
                g.drawPoly(0, 0, [ix, iy - 4.2, ix + 5.8, iy, ix, iy + 4.2, ix - 5.8, iy], '#C4B5FD', '#8B5CF6', 1.2);
                g.drawCircle(ix, iy, 1.5, '#FFFBEB');
            });
        }
        // Subtle corner pearl studs
        for (const dir of [-1, 1]) {
            g.drawCircle(dir * (hw - 12), 2.5, 2.4, '#EDE9FE', '#8B5CF6', 1.1);
        }

        // 6. Physically Spring-Bending Storybook Sprout & Blossom Pins along the sunlit top edge!
        for (let i = 0; i < this._rampFlora.length; i++) {
            const pin = this._rampFlora[i];
            if (pin.platIdx !== idx) continue;
            g.save();
            g.translate(pin.localX, -hh + 1.5);
            g.rotate(pin.angle);
            const stemH = pin.style === 'blossom' ? 11.5 : 9.5;
            // Tiny soil/moss tuft base
            g.drawCircle(0, 0, 3.0, '#86EFAC', ink, 1.3);
            // Curving stem
            g.drawLines(0, 0, [0, 0, pin.angle * 3.2, -stemH * 0.5, 0, -stemH], ink, 3.4);
            g.drawLines(0, 0, [0, 0, pin.angle * 3.2, -stemH * 0.5, 0, -stemH], '#4ADE80', 1.7);
            if (pin.style === 'blossom') {
                const budR = 4.2 + pin.bloom * 1.4;
                if (pin.bloom > 0.05) {
                    VfxDraw.withAlpha(g, pin.bloom * 0.45, () => {
                        g.drawCircle(0, -stemH - 1.5, budR * 1.75, '#FEF08A');
                    });
                }
                g.drawCircle(0, -stemH - 1.5, budR, pin.color, ink, 1.6);
                g.drawCircle(0, -stemH - 1.5, 1.6, '#FFFBEB');
            } else {
                // Twin mini sprout leaves
                for (const dir of [-1, 1]) {
                    g.save();
                    g.translate(0, -stemH);
                    g.rotate(dir * -0.45);
                    g.drawPoly(0, 0, [0, 0, dir * 3.2, -2.6, dir * 6.8, -0.4, dir * 3.2, 2.2], '#4ADE80', ink, 1.4);
                    g.restore();
                }
                if (pin.bloom > 0.08) {
                    VfxDraw.withAlpha(g, pin.bloom * 0.9, () => {
                        this._drawStarburst4(g, 0, -stemH - 2, 4.5 * pin.bloom, 1.6 * pin.bloom, '#FEF08A', this._time * 3);
                    });
                }
            }
            g.restore();
        }

        g.restore();
    }

    /** Crisp cel-shaded 3D-faceted spiky Amethyst-Magenta Crystal Cluster matching the bold #4E4760 toon outline! */
    private _drawAmethystCrystalCluster(
        g: Laya.Graphics,
        cx: number,
        cy: number,
        r: number,
        rot: number,
        alpha = 1,
        isGhost = false,
        dangerTint = false
    ): void {
        const outline = isGhost ? (dangerTint ? '#E11D48' : '#6366F1') : '#4E4760';
        const deepFill = isGhost ? (dangerTint ? '#FDA4AF' : '#C7D2FE') : '#7E22CE';
        const midFill = isGhost ? (dangerTint ? '#FECDD3' : '#DDD6FE') : '#A855F7';
        const lightFill = isGhost ? '#FFFFFF' : '#D8B4FE';
        const coreHi = isGhost ? '#FFFFFF' : '#F5D0FE';
        const rimHi = isGhost ? '#FFFFFF' : '#F472B6';

        g.save();
        if (alpha < 0.99) g.alpha(alpha);
        g.translate(cx, cy);
        g.rotate(rot);

        // Soft pulsing amethyst danger aura behind live crystal
        if (!isGhost) {
            const auraR = r * (1.14 + Math.sin(this._time * 4.2 + cx * 0.03) * 0.05);
            VfxDraw.withAlpha(g, 0.2, () => {
                g.drawCircle(0, 0, auraR, '#C084FC');
            });
        }

        // 6 Sharp radial amethyst spikes poking boldly out of the crystal core
        const spikeCount = 6;
        for (let i = 0; i < spikeCount; i++) {
            const a = -Math.PI * 0.42 + (i * Math.PI * 2) / spikeCount;
            const tipR = r * (i % 2 === 0 ? 1.12 : 0.96);
            const baseR = r * 0.48;
            const halfW = r * (i % 2 === 0 ? 0.29 : 0.24);
            const ux = Math.cos(a);
            const uy = Math.sin(a);
            const nx = -uy;
            const ny = ux;
            const tx = ux * tipR;
            const ty = uy * tipR;
            const bxL = ux * baseR + nx * halfW;
            const byL = uy * baseR + ny * halfW;
            const bxR = ux * baseR - nx * halfW;
            const byR = uy * baseR - ny * halfW;
            const midBaseX = ux * baseR;
            const midBaseY = uy * baseR;

            // Full spike outline + mid fill
            g.drawPoly(0, 0, [bxL, byL, tx, ty, bxR, byR], midFill, outline, isGhost ? 1.5 : 2.6);
            // Shaded right facet vs sunlit left facet for crisp 3D gem depth!
            g.drawPoly(0, 0, [midBaseX, midBaseY, tx, ty, bxR, byR], deepFill);
            g.drawPoly(0, 0, [bxL, byL, tx, ty, midBaseX, midBaseY], i === 0 || i === 5 ? lightFill : midFill);
            // Crisp specular edge highlight on upper spikes
            if (!isGhost && (i === 0 || i === 1 || i === 5)) {
                VfxDraw.withAlpha(g, 0.78, () => {
                    g.drawLine(midBaseX * 0.9, midBaseY * 0.9, tx * 0.88, ty * 0.88, '#FFFFFF', 1.4);
                });
            }
        }

        // Central faceted hexagonal amethyst body
        const coreR = r * 0.68;
        const hex: number[] = [];
        for (let i = 0; i < 6; i++) {
            const a = -Math.PI * 0.5 + (i * Math.PI) / 3;
            hex.push(Math.cos(a) * coreR, Math.sin(a) * coreR);
        }
        g.drawPoly(0, 0, hex, midFill, outline, isGhost ? 1.5 : 2.8);

        // Top-left sunlit gem facet + bottom-right deep shadow facet + inner luminous magenta table
        g.drawPoly(0, 0, [0, 0, hex[0], hex[1], hex[10], hex[11], hex[8], hex[9]], lightFill);
        g.drawPoly(0, 0, [0, 0, hex[2], hex[3], hex[4], hex[5], hex[6], hex[7]], deepFill);
        const tableR = coreR * 0.46;
        const tableHex: number[] = [];
        for (let i = 0; i < 6; i++) {
            const a = -Math.PI * 0.5 + (i * Math.PI) / 3;
            tableHex.push(Math.cos(a) * tableR - r * 0.04, Math.sin(a) * tableR - r * 0.05);
        }
        g.drawPoly(0, 0, tableHex, coreHi, rimHi, isGhost ? 0.8 : 1.3);
        if (!isGhost) {
            g.drawCircle(-r * 0.14, -r * 0.18, Math.max(2.2, r * 0.1), '#FFFFFF');
        }

        g.restore();
    }

    private _drawCrystal(g: Laya.Graphics, cr: CrystalHazard, idx: number, bx: number, by: number): void {
        const isMoving = Boolean(cr.ampX || cr.ampY);
        const pos = getCrystalPosInto(cr, this._model.simulating ? this._model.simTime : 0, this._scratchCrystalPos);
        const posX = pos.x;
        const posY = pos.y;

        if (isMoving) {
            const x1 = cr.x - (cr.ampX ?? 0);
            const y1 = cr.y - (cr.ampY ?? 0);
            const x2 = cr.x + (cr.ampX ?? 0);
            const y2 = cr.y + (cr.ampY ?? 0);
            VfxDraw.withAlpha(g, 0.55, () => {
                g.drawLine(x1, y1, x2, y2, '#FFFFFF', 4.0);
                g.drawLine(x1, y1, x2, y2, '#F43F5E', 1.6);
            });
            g.drawPoly(0, 0, hexPoly(x1, y1, 5.5), CERAMIC_CORAL, CERAMIC_INK, 1.2);
            g.drawPoly(0, 0, hexPoly(x2, y2, 5.5), CERAMIC_CORAL, CERAMIC_INK, 1.2);

            // Crisp initial patrol direction chevron on moving crystal rails in Edit Mode!
            if (!this._model.simulating) {
                const ph0 = cr.phase ?? 0;
                const spd = cr.speed ?? 0;
                let dirMag = Math.cos(ph0) * spd;
                if (Math.abs(dirMag) < 0.05) {
                    dirMag = Math.cos(ph0 + 0.08 * spd) * spd;
                }
                const vx0 = (cr.ampX ?? 0) * dirMag;
                const vy0 = (cr.ampY ?? 0) * dirMag;
                const vLen = Math.hypot(vx0, vy0);
                if (vLen > 0.001) {
                    const ux = vx0 / vLen;
                    const uy = vy0 / vLen;
                    const nx = -uy;
                    const ny = ux;
                    const pulse = Math.sin(this._time * 4.5 + idx) * 2.5;
                    const chevDist = cr.radius + 14 + pulse;
                    const cx = posX + ux * chevDist;
                    const cy = posY + uy * chevDist;
                    VfxDraw.withAlpha(g, 0.9, () => {
                        g.drawLines(
                            0,
                            0,
                            [
                                cx - ux * 5.5 + nx * 6.2,
                                cy - uy * 5.5 + ny * 6.2,
                                cx + ux * 5.5,
                                cy + uy * 5.5,
                                cx - ux * 5.5 - nx * 6.2,
                                cy - uy * 5.5 - ny * 6.2,
                            ],
                            '#FFFFFF',
                            4.2
                        );
                        g.drawLines(
                            0,
                            0,
                            [
                                cx - ux * 5.5 + nx * 6.2,
                                cy - uy * 5.5 + ny * 6.2,
                                cx + ux * 5.5,
                                cy + uy * 5.5,
                                cx - ux * 5.5 - nx * 6.2,
                                cy - uy * 5.5 - ny * 6.2,
                            ],
                            '#E11D48',
                            2.2
                        );
                    });
                }
            }
        }

        // Fixed Moving-Crystal Preview Ghost: check culprit FIRST before falling back to nearT so non-culprit patrols stay accurate!
        if (!this._model.simulating && isMoving) {
            const crashT = this._previewData.willCrash ? this._previewData.crashTime : undefined;
            const nearT = this._previewData.nearCrystalTimes?.[idx];
            const cp = this._previewData.crashPos;
            let isCulprit = false;
            let ghostPos: Vec2 | null = null;
            if (crashT !== undefined && cp !== undefined) {
                const candPos = getCrystalPos(cr, crashT);
                if (Math.hypot(candPos.x - cp.x, candPos.y - cp.y) < cr.radius + ORBIT_BALL_RADIUS + 26) {
                    isCulprit = true;
                    ghostPos = candPos;
                }
            }
            const isNearRail = !isCulprit && nearT !== undefined;
            if (!ghostPos && nearT !== undefined) {
                ghostPos = getCrystalPos(cr, nearT);
            }
            if (ghostPos) {
                VfxDraw.withAlpha(g, isCulprit ? 0.46 : 0.3, () => {
                    g.drawLine(posX, posY, ghostPos!.x, ghostPos!.y, isCulprit ? CERAMIC_CORAL : '#818CF8', isCulprit ? 2.4 : 1.8);
                });
                this._drawAmethystCrystalCluster(g, ghostPos.x, ghostPos.y, cr.radius * 0.92, 0, isCulprit ? 0.48 : 0.34, true, isCulprit);
                if (isNearRail) {
                    VfxDraw.withAlpha(g, 0.55, () => {
                        g.drawCircle(ghostPos!.x, ghostPos!.y, cr.radius * 0.96, undefined, '#6366F1', 1.4);
                    });
                }
            }
        }

        const bob = isMoving ? 0 : Math.sin(this._time * 2.5 + cr.x) * 3.5;
        let prox = 0;
        if (this._model.simulating && !this._model.levelWon && this._model.ball.alive) {
            const warnR = cr.radius + 88;
            const d = Math.hypot(bx - posX, by - (posY + bob));
            if (d < warnR) {
                prox = Math.max(0, Math.min(1, 1 - d / warnR));
            }
        }
        const shiverX = prox > 0.02 ? Math.sin(this._time * 52 + idx * 1.7) * 2.1 * prox : 0;
        const shiverY = prox > 0.02 ? Math.cos(this._time * 44 + idx * 2.3) * 1.6 * prox : 0;
        const drawX = posX + shiverX;
        const drawY = posY + bob + shiverY;
        const rot = Math.sin(this._time * 1.15 + cr.x * 0.02) * 0.09;

        if (prox > 0.02) {
            const rimR = cr.radius * (1.12 + prox * 0.12);
            VfxDraw.withAlpha(g, prox * 0.82, () => {
                g.drawPoly(0, 0, hexPoly(drawX, drawY, rimR), undefined, '#F43F5E', 2.6 + prox * 1.2);
                g.drawPoly(0, 0, hexPoly(drawX, drawY, rimR - 1.8), undefined, '#FFFFFF', 1.2);
            });
            // Subtle crackling jagged violet-magenta peril spark leaping toward Buddy inside danger radius!
            if (prox > 0.24) {
                const toDx = bx - drawX;
                const toDy = by - drawY;
                const toD = Math.hypot(toDx, toDy) || 1;
                const ux = toDx / toD;
                const uy = toDy / toD;
                const nx = -uy;
                const ny = ux;
                const arcLen = Math.min(toD * 0.62, cr.radius + 32 * prox);
                const jig1 = Math.sin(this._time * 64 + idx * 3.1) * 7.5 * prox;
                const jig2 = Math.cos(this._time * 58 + idx * 5.7) * 6.5 * prox;
                const arcPts = [
                    drawX + ux * cr.radius * 0.85,
                    drawY + uy * cr.radius * 0.85,
                    drawX + ux * (cr.radius * 0.85 + arcLen * 0.36) + nx * jig1,
                    drawY + uy * (cr.radius * 0.85 + arcLen * 0.36) + ny * jig1,
                    drawX + ux * (cr.radius * 0.85 + arcLen * 0.72) - nx * jig2,
                    drawY + uy * (cr.radius * 0.85 + arcLen * 0.72) - ny * jig2,
                    drawX + ux * (cr.radius * 0.85 + arcLen),
                    drawY + uy * (cr.radius * 0.85 + arcLen),
                ];
                VfxDraw.withAlpha(g, (prox - 0.2) * 1.05, () => {
                    g.drawLines(0, 0, arcPts, '#F472B6', 3.4);
                    g.drawLines(0, 0, arcPts, '#FFFFFF', 1.4);
                });
            }
        }

        this._drawAmethystCrystalCluster(g, drawX, drawY, cr.radius, rot, 1, false, false);

        // Periodic 4-point specular glint near upper crystal spire apex!
        const glintCycle = ((this._time / 2.9) + idx * 0.37 + cr.x * 0.007) % 1;
        const glintEnv = glintCycle < 0.24 ? Math.sin((glintCycle / 0.24) * Math.PI) : 0;
        const glintStrength = Math.max(glintEnv, prox * 0.72);
        if (glintStrength > 0.04) {
            const lx = cr.radius * 0.22;
            const ly = -cr.radius * 0.82;
            const cosR = Math.cos(rot);
            const sinR = Math.sin(rot);
            const gx = drawX + lx * cosR - ly * sinR;
            const gy = drawY + lx * sinR + ly * cosR;
            const gr = (5.6 + cr.radius * 0.15) * glintStrength;
            const gRot = glintCycle * 2.6 + idx;
            VfxDraw.withAlpha(g, Math.min(1, 0.4 + glintStrength * 0.6), () => {
                this._drawStarburst4(g, gx, gy, gr, gr * 0.24, '#FFFFFF', gRot);
                g.drawCircle(gx, gy, Math.max(1.2, gr * 0.2), '#F5D0FE');
            });
        }
    }

    private _drawStar(g: Laya.Graphics, x: number, y: number, r: number, predictedHit: boolean): void {
        const bob = Math.sin(this._time * 4 + x * 0.02) * 4.5;
        let sx = x;
        let cy = y + bob;
        let scale = predictedHit ? 1.12 + Math.sin(this._time * 8) * 0.08 : 1.0;

        // Rotating golden predicted-capture halo + orbiting sparkle whenever Edit Preview collects this star!
        if (predictedHit && !this._model.simulating) {
            const haloR = r * 1.48 + Math.sin(this._time * 6 + x) * 1.8;
            const dashes = 8;
            const stepA = (Math.PI * 2) / dashes;
            const rot = this._time * 1.4;
            VfxDraw.withAlpha(g, 0.72, () => {
                for (let i = 0; i < dashes; i++) {
                    const a0 = rot + i * stepA;
                    const a1 = a0 + stepA * 0.45;
                    g.drawLine(
                        sx + Math.cos(a0) * haloR,
                        cy + Math.sin(a0) * haloR,
                        sx + Math.cos(a1) * haloR,
                        cy + Math.sin(a1) * haloR,
                        '#10B981',
                        2.0
                    );
                }
            });
            const spA = -rot * 1.6;
            const tw = 4.6 + Math.sin(this._time * 11 + x) * 1.3;
            VfxDraw.withAlpha(g, 0.92, () => {
                this._drawStarburst4(g, sx + Math.cos(spA) * (haloR + 3), cy + Math.sin(spA) * (haloR + 3), tw, tw * 0.28, '#FEF08A', this._time * 2.4);
            });
        }

        // Playful elastic magnetic lean when Buddy swoops close to grab the star!
        if (this._model.simulating && !this._model.levelWon && this._model.ball.alive) {
            const dx = this._model.ball.x - sx;
            const dy = this._model.ball.y - cy;
            const dist = Math.hypot(dx, dy);
            if (dist < 105 && dist > 1) {
                const pull = Math.pow(1 - dist / 105, 1.5);
                sx += (dx / dist) * pull * 10;
                cy += (dy / dist) * pull * 10;
                scale *= 1 + pull * 0.24;
            }
        }
        // Soft warm golden stardust aura + twinkling top glint on collectible stars!
        const starGlowR = r * scale * (1.28 + Math.sin(this._time * 5.2 + x * 0.04) * 0.08);
        VfxDraw.withAlpha(g, predictedHit ? 0.32 : 0.2, () => {
            g.drawCircle(sx, cy, starGlowR, '#FEF08A');
        });
        UiIcons.drawStar(g, sx, cy, r * scale, true, CERAMIC_INK, '#FDE047');
        const starGlint = Math.max(0, Math.sin(this._time * 3.4 + x * 0.03));
        if (starGlint > 0.55) {
            const gs = (starGlint - 0.55) * 9.5;
            VfxDraw.withAlpha(g, (starGlint - 0.55) * 2.0, () => {
                this._drawStarburst4(g, sx - r * 0.24 * scale, cy - r * 0.26 * scale, gs, gs * 0.28, '#FFFFFF', this._time * 2.4);
            });
        }
    }

    private _drawGhostAndPreview(g: Laya.Graphics): void {
        // Dashed previous-run Ghost Trail + Crash X Marker
        const ghost = this._model.ghostTrail;
        if (ghost.length >= 4) {
            VfxDraw.withAlpha(g, 0.34, () => {
                for (let i = 0; i < ghost.length; i += 2) {
                    const pt = ghost[i];
                    g.drawCircle(pt.x, pt.y, 3.8, '#FB7185', '#FFFFFF', 1.0);
                }
            });
            if (this._model.lastCrashPos) {
                const cp = this._model.lastCrashPos;
                VfxDraw.withAlpha(g, 0.56, () => {
                    g.drawLine(cp.x - 6.5, cp.y - 6.5, cp.x + 6.5, cp.y + 6.5, '#E11D48', 2.4);
                    g.drawLine(cp.x + 6.5, cp.y - 6.5, cp.x - 6.5, cp.y + 6.5, '#E11D48', 2.4);
                });
            }
        }

        // Silky Continuous Starlight Filament Thread beneath the Pearl Preview Beads (effortless arc readability!)
        const prev = this._previewData.points;
        const winReady = this._previewData.willWin;
        const willCrash = this._previewData.willCrash;
        if (prev.length >= 2) {
            const silkCol = winReady ? '#34D399' : willCrash ? '#FB7185' : '#818CF8';
            let segPts: number[] = [prev[0].x, prev[0].y];
            const flushSilk = () => {
                if (segPts.length >= 4) {
                    VfxDraw.withAlpha(g, winReady ? 0.28 : 0.2, () => {
                        g.drawLines(0, 0, segPts, silkCol, 4.2);
                    });
                    VfxDraw.withAlpha(g, winReady ? 0.52 : 0.36, () => {
                        g.drawLines(0, 0, segPts, '#FFFFFF', 1.5);
                    });
                }
            };
            for (let i = 1; i < prev.length; i++) {
                const p1 = prev[i - 1];
                const p2 = prev[i];
                if (Math.hypot(p2.x - p1.x, p2.y - p1.y) > 120) {
                    flushSilk();
                    segPts = [p2.x, p2.y];
                } else {
                    segPts.push(p2.x, p2.y);
                }
            }
            flushSilk();
        }

        // Silky Arc-Length-Uniform Luminous Pearl Preview Beads with Smooth Traveling Light Wave (ZERO barbell glitches!)
        const pearlStep = 18;
        const phaseOffset = (this._time * 42) % pearlStep;
        let segAcc = 0;
        let nextMark = phaseOffset;
        let drawn = 0;
        const wavePhase = (this._time * 18) % 24;
        for (let i = 1; i < prev.length; i++) {
            const p1 = prev[i - 1];
            const p2 = prev[i];
            const seg = Math.hypot(p2.x - p1.x, p2.y - p1.y);
            if (seg > 120) {
                // Predicted Wormhole Warp Bridge linking entry -> exit cleanly!
                const mx = (p1.x + p2.x) * 0.5;
                const my = (p1.y + p2.y) * 0.5 - 38;
                VfxDraw.withAlpha(g, 0.52, () => {
                    for (let k = 1; k < 10; k++) {
                        const t = k / 10;
                        const u = 1 - t;
                        const wx = u * u * p1.x + 2 * u * t * mx + t * t * p2.x;
                        const wy = u * u * p1.y + 2 * u * t * my + t * t * p2.y;
                        g.drawCircle(wx, wy, 2.8, '#C084FC', '#FFFFFF', 1.0);
                    }
                });
                segAcc = 0;
                nextMark = phaseOffset;
                continue;
            }
            if (seg < 0.5) continue;
            while (nextMark <= segAcc + seg && drawn < 78) {
                const frac = Math.max(0, Math.min(1, (nextMark - segAcc) / seg));
                const px = p1.x + (p2.x - p1.x) * frac;
                const py = p1.y + (p2.y - p1.y) * frac;
                drawn++;
                const fade = Math.max(0.24, 1 - drawn / 72);
                const nearCrash = willCrash && i > prev.length - 26;
                // Smooth periodic traveling wave boosting bead size & brightness smoothly!
                const dWave = Math.min(Math.abs((drawn % 24) - wavePhase), 24 - Math.abs((drawn % 24) - wavePhase));
                const waveBoost = dWave < 3.2 ? Math.cos((dWave / 3.2) * Math.PI * 0.5) : 0;
                const rimCol = winReady ? '#059669' : nearCrash ? '#E11D48' : '#4F46E5';
                const coreCol = winReady
                    ? waveBoost > 0.35 ? '#FEF08A' : '#ECFDF5'
                    : nearCrash
                      ? waveBoost > 0.35 ? '#FDA4AF' : '#FFF1F2'
                      : waveBoost > 0.35 ? '#BAE6FD' : '#FFFFFF';
                const rad = 3.1 + fade * 1.7 + waveBoost * 1.85;
                if (waveBoost > 0.25) {
                    VfxDraw.withAlpha(g, fade * waveBoost * 0.26, () => {
                        g.drawCircle(px, py, rad + 3.2, rimCol);
                    });
                }
                VfxDraw.withAlpha(g, Math.min(0.96, fade * 0.86 + waveBoost * 0.14), () => {
                    g.drawCircle(px, py, rad, coreCol, rimCol, 1.45);
                    if (rad > 4.4) {
                        g.drawCircle(px - 1.1, py - 1.1, 1.15, '#FFFFFF');
                    }
                });
                nextMark += pearlStep;
            }
            segAcc += seg;
        }

        // Crisp Impact Bounce Diamonds along predicted path!
        for (const bp of this._previewData.bouncePoints) {
            VfxDraw.withAlpha(g, 0.92, () => {
                g.drawPoly(bp.x, bp.y, [0, -7, 7, 0, 0, 7, -7, 0], '#FDE047', CERAMIC_INK, 1.5);
                g.drawCircle(bp.x, bp.y, 2.0, '#FFFFFF');
            });
        }

        // Crisp Tactile Coral Starburst + X at predicted crash point!
        if (willCrash && this._previewData.crashPos) {
            const cx = Math.max(28, Math.min(W - 28, this._previewData.crashPos.x));
            const cy = Math.max(28, Math.min(H - 28, this._previewData.crashPos.y));
            const arm = 8.5 + Math.sin(this._time * 8) * 1.0;
            VfxDraw.withAlpha(g, 0.28, () => {
                g.drawCircle(cx, cy, 16 + Math.sin(this._time * 8) * 2.2, '#FDA4AF');
            });
            VfxDraw.withAlpha(g, 0.94, () => {
                g.drawLine(cx - arm, cy - arm, cx + arm, cy + arm, '#FFFFFF', 4.8);
                g.drawLine(cx + arm, cy - arm, cx - arm, cy + arm, '#FFFFFF', 4.8);
                g.drawLine(cx - arm, cy - arm, cx + arm, cy + arm, '#E11D48', 2.7);
                g.drawLine(cx + arm, cy - arm, cx - arm, cy + arm, '#E11D48', 2.7);
            });
        } else if (this._previewData.willStall && prev.length >= 2) {
            const endPt = prev[prev.length - 1];
            const sx = Math.max(28, Math.min(W - 28, endPt.x));
            const sy = Math.max(28, Math.min(H - 28, endPt.y));
            VfxDraw.withAlpha(g, 0.9, () => {
                g.drawCircle(sx, sy, 9.5, '#FFFBEB', CERAMIC_GOLD, 1.8);
                g.drawLine(sx - 2.6, sy - 3.6, sx - 2.6, sy + 3.6, '#D97706', 2.0);
                g.drawLine(sx + 2.6, sy - 3.6, sx + 2.6, sy + 3.6, '#D97706', 2.0);
            });
        }
    }

    private _drawHintStroke(g: Laya.Graphics, hint: InkStroke): void {
        const pts = hint.points;
        if (pts.length < 2) return;
        const winReady = this._previewData.willWin;
        const pulse = 0.56 + Math.sin(this._time * 4.5) * 0.18;

        // Cached cumulative arc-length per hint stroke (zero per-frame array alloc!)
        let arcEntry = this._hintArcCache.get(hint);
        if (!arcEntry) {
            const cl: number[] = [0];
            for (let i = 1; i < pts.length; i++) {
                cl.push(cl[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
            }
            arcEntry = { cumLen: cl, totalLen: cl[cl.length - 1] };
            this._hintArcCache.set(hint, arcEntry);
        }
        const cumLen = arcEntry.cumLen;
        const totalLen = arcEntry.totalLen;
        const sampleByArc = (targetD: number): Vec2 => {
            if (totalLen <= 0.001) return pts[0];
            const clamped = Math.max(0, Math.min(totalLen, targetD));
            let segI = 0;
            while (segI < cumLen.length - 2 && cumLen[segI + 1] < clamped) segI++;
            const span = Math.max(0.0001, cumLen[segI + 1] - cumLen[segI]);
            const f = (clamped - cumLen[segI]) / span;
            return {
                x: pts[segI].x + (pts[segI + 1].x - pts[segI].x) * f,
                y: pts[segI].y + (pts[segI + 1].y - pts[segI].y) * f,
            };
        };

        // Uniform arc-length dashed hint curve (gently dimmed once preview predicts a Win!)
        const curveAlpha = winReady ? 0.28 : 0.82 * pulse;
        const dashLen = 14;
        const gapLen = 10;
        const period = dashLen + gapLen;
        let acc = 0;
        VfxDraw.withAlpha(g, curveAlpha, () => {
            for (let i = 0; i < pts.length - 1; i++) {
                const p1 = pts[i];
                const p2 = pts[i + 1];
                const dx = p2.x - p1.x;
                const dy = p2.y - p1.y;
                const seg = Math.hypot(dx, dy);
                if (seg < 1) continue;
                let pos = 0;
                while (pos < seg) {
                    const mod = (acc + pos) % period;
                    if (mod < dashLen) {
                        const step = Math.min(dashLen - mod, seg - pos);
                        const t0 = pos / seg;
                        const t1 = (pos + step) / seg;
                        const ax = p1.x + dx * t0;
                        const ay = p1.y + dy * t0;
                        const bx0 = p1.x + dx * t1;
                        const by0 = p1.y + dy * t1;
                        g.drawLine(ax, ay, bx0, by0, hint.color, 6.0);
                        g.drawLine(ax, ay, bx0, by0, '#FFFFFF', 2.0);
                        pos += step;
                    } else {
                        pos += Math.min(period - mod, seg - pos);
                    }
                }
                acc += seg;
            }
        });

        // Uniform cumulative arc-length paced animated hint bead
        const beadPt = sampleByArc(((this._time * 0.58) % 1) * totalLen);
        VfxDraw.withAlpha(g, winReady ? 0.35 : 0.98, () => {
            g.drawCircle(beadPt.x, beadPt.y, winReady ? 4.4 : 5.5, '#FEF08A', CERAMIC_INK, 1.5);
        });

        // Minimal Start & End anchor dots + Clamped Arc-Length Midpoint Keycap or Mint Checkmark Sparkle Badge!
        const pStart = pts[0];
        const pEnd = pts[pts.length - 1];
        VfxDraw.withAlpha(g, winReady ? 0.38 : 0.96, () => {
            g.drawCircle(pStart.x, pStart.y, 4.5, '#FEF08A', CERAMIC_INK, 1.4);
            g.drawCircle(pEnd.x, pEnd.y, 5.5, hint.color, '#FFFFFF', 1.6);
        });

        const pMid = sampleByArc(totalLen * 0.5);
        const badgeX = Math.max(42, Math.min(W - 42, pMid.x));
        const badgeY = Math.max(76, Math.min(H - 110, pMid.y - 22));
        if (winReady) {
            const checkPulse = 1 + Math.sin(this._time * 5.2) * 0.08;
            const br = 10.2 * checkPulse;
            g.drawCircle(badgeX, badgeY, br, '#ECFDF5', CERAMIC_MINT, 1.8);
            g.drawLines(
                0,
                0,
                [badgeX - 4.4, badgeY + 0.4, badgeX - 1.2, badgeY + 3.6, badgeX + 4.8, badgeY - 3.6],
                '#059669',
                2.3
            );
            const spkR = 4.2 + Math.sin(this._time * 7.2) * 1.4;
            VfxDraw.withAlpha(g, 0.85, () => {
                this._drawStarburst4(g, badgeX + 12.5, badgeY - 8.5, spkR, spkR * 0.3, '#34D399', this._time * 2.2);
                this._drawStarburst4(g, badgeX - 11.5, badgeY - 6.5, spkR * 0.65, spkR * 0.22, '#FFFFFF', -this._time * 2.6);
            });
        } else {
            const keyTxt = hint.kind === 'normal' ? '1' : hint.kind === 'bounce' ? '2' : '3';
            this._drawCeramicKeycap(g, badgeX, badgeY, keyTxt);
        }
    }

    /** Purely visual 1-pass Chaikin corner-cutting for silky watercolor brush curves (zero collision mutation!). */
    private _chaikinSubdivide(pts: Vec2[]): Vec2[] {
        if (pts.length < 3) return pts;
        const out: Vec2[] = [pts[0]];
        for (let i = 0; i < pts.length - 1; i++) {
            const a = pts[i];
            const b = pts[i + 1];
            out.push(
                { x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 },
                { x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 }
            );
        }
        out.push(pts[pts.length - 1]);
        return out;
    }

    private _buildStrokeGeometry(
        renderPts: Vec2[],
        specInset: number
    ): { flat: number[]; shadowFlat: number[]; specFlat: number[]; cumLen: number[]; totalArcLen: number } {
        const len = renderPts.length;
        const flat: number[] = [];
        const shadowFlat: number[] = [];
        const cumLen: number[] = [0];
        for (let i = 0; i < len; i++) {
            const p = renderPts[i];
            flat.push(p.x, p.y);
            shadowFlat.push(p.x, p.y + 4);
            if (i > 0) {
                cumLen.push(cumLen[i - 1] + Math.hypot(p.x - renderPts[i - 1].x, p.y - renderPts[i - 1].y));
            }
        }
        const totalArcLen = cumLen[cumLen.length - 1] || 1;
        // Compute continuous per-vertex unit normals and pick consistent upper-lit orientation
        const normalsX: number[] = [];
        const normalsY: number[] = [];
        let sumNy = 0;
        for (let i = 0; i < len; i++) {
            const prev = renderPts[Math.max(0, i - 1)];
            const next = renderPts[Math.min(len - 1, i + 1)];
            const dx = next.x - prev.x;
            const dy = next.y - prev.y;
            const nLen = Math.hypot(dx, dy) || 1;
            const nx = -dy / nLen;
            const ny = dx / nLen;
            normalsX.push(nx);
            normalsY.push(ny);
            sumNy += ny;
        }
        const nSign = sumNy > 0 ? -1 : 1;
        const specFlat: number[] = [];
        for (let i = 0; i < len; i++) {
            specFlat.push(
                renderPts[i].x + normalsX[i] * nSign * specInset,
                renderPts[i].y + normalsY[i] * nSign * specInset
            );
        }
        return { flat, shadowFlat, specFlat, cumLen, totalArcLen };
    }

    private _drawInkStroke(g: Laya.Graphics, st: InkStroke, eraseTarget = false): void {
        if (st.points.length < 2) return;
        const amp = st.wobbleAmp ?? 0;
        const flash = st.bounceFlash ?? 0;
        const canUseCache = amp <= 0.05 && st !== this._activeStroke;

        let renderPts: Vec2[];
        let flat: number[];
        let shadowFlat: number[];
        let specFlat: number[];
        let cumLen: number[];
        let totalArcLen: number;

        if (canUseCache) {
            const pts = st.points;
            const tail = pts[pts.length - 1];
            let cached = this._strokeRenderCache.get(st);
            if (!cached || cached.ptsRef !== pts || cached.pointCount !== pts.length || cached.tailX !== tail.x || cached.tailY !== tail.y) {
                const subdiv = this._chaikinSubdivide(pts);
                const geom = this._buildStrokeGeometry(subdiv, 2.6);
                cached = {
                    ptsRef: pts,
                    pointCount: pts.length,
                    tailX: tail.x,
                    tailY: tail.y,
                    renderPts: subdiv,
                    flat: geom.flat,
                    shadowFlat: geom.shadowFlat,
                    specFlat: geom.specFlat,
                    cumLen: geom.cumLen,
                    totalArcLen: geom.totalArcLen,
                };
                this._strokeRenderCache.set(st, cached);
            }
            renderPts = cached.renderPts;
            flat = cached.flat;
            shadowFlat = cached.shadowFlat;
            specFlat = cached.specFlat;
            cumLen = cached.cumLen;
            totalArcLen = cached.totalArcLen;
        } else {
            let srcPts: Vec2[] = st.points;
            if (amp > 0.05) {
                // Subdivide very short strokes visually so even 2–4 point trampoline pads bow like plucked strings!
                let basePts = st.points;
                if (basePts.length < 6) {
                    const sub: Vec2[] = [];
                    const totalSamples = 7;
                    const lastIdx = basePts.length - 1;
                    for (let s = 0; s <= totalSamples; s++) {
                        const u = (s / totalSamples) * lastIdx;
                        const i0 = Math.min(lastIdx - 1, Math.floor(u));
                        const f = u - i0;
                        sub.push({
                            x: basePts[i0].x + (basePts[i0 + 1].x - basePts[i0].x) * f,
                            y: basePts[i0].y + (basePts[i0 + 1].y - basePts[i0].y) * f,
                        });
                    }
                    basePts = sub;
                }
                const first = basePts[0];
                const last = basePts[basePts.length - 1];
                const chordDx = last.x - first.x;
                const chordDy = last.y - first.y;
                const chordLen = Math.hypot(chordDx, chordDy) || 1;
                const wnx = st.wobbleNx ?? -chordDy / chordLen;
                const wny = st.wobbleNy ?? chordDx / chordLen;
                const phase = st.wobblePhase ?? 0;
                const centerT = st.wobbleCenterT ?? 0.5;
                const isBoost = st.kind === 'boost';
                const n = basePts.length;
                srcPts = [];
                for (let i = 0; i < n; i++) {
                    const p = basePts[i];
                    const t = i / (n - 1);
                    const anchorEnv = Math.sin(t * Math.PI);
                    const localEnv = 0.45 + 0.55 * Math.exp(-Math.pow((t - centerT) * 2.5, 2));
                    const wave = isBoost ? Math.sin(phase - t * 6.5) : Math.sin(phase);
                    const disp = wave * amp * anchorEnv * localEnv;
                    srcPts.push({ x: p.x + wnx * disp, y: p.y + wny * disp });
                }
            }
            // Apply 1-pass purely visual Chaikin corner-cutting for buttery watercolor stroke silhouettes!
            renderPts = this._chaikinSubdivide(srcPts);
            const geom = this._buildStrokeGeometry(renderPts, 2.6 + flash * 0.5);
            flat = geom.flat;
            shadowFlat = geom.shadowFlat;
            specFlat = geom.specFlat;
            cumLen = geom.cumLen;
            totalArcLen = geom.totalArcLen;
        }

        const outerW = 15 + flash * 4.5;
        const innerW = 11 + flash * 3.5;
        const inkCol = eraseTarget ? '#E11D48' : CERAMIC_INK;
        const fillCol = eraseTarget ? '#FDA4AF' : st.color;
        const p0 = renderPts[0];
        const pEnd = renderPts[renderPts.length - 1];

        // Eraser hover pre-selection highlight so player sees exact targeted stroke before click/sweep
        if (eraseTarget) {
            const ePulse = 0.65 + Math.sin(this._time * 12) * 0.35;
            VfxDraw.withAlpha(g, 0.34 * ePulse, () => {
                g.drawLines(0, 0, flat, CERAMIC_CORAL, 24);
                g.drawCircle(p0.x, p0.y, 12, CERAMIC_CORAL);
                g.drawCircle(pEnd.x, pEnd.y, 12, CERAMIC_CORAL);
            });
        }

        // Fresh wet-ink / active impact luminous outer watercolor aura glow!
        if (!eraseTarget && (flash > 0.03 || amp > 0.25)) {
            const glowA = Math.min(0.42, flash * 0.45 + Math.min(0.24, amp * 0.03));
            const glowCol = st.kind === 'bounce' ? '#F9A8D4' : st.kind === 'boost' ? '#5EEAD4' : '#A5B4FC';
            VfxDraw.withAlpha(g, glowA, () => {
                g.drawLines(0, 0, flat, glowCol, outerW + 8);
                g.drawCircle(p0.x, p0.y, (outerW + 8) * 0.5, glowCol);
                g.drawCircle(pEnd.x, pEnd.y, (outerW + 8) * 0.5, glowCol);
            });
        }

        // Pass 1: Soft elevation drop shadow (line + rounded endcaps together!)
        VfxDraw.withAlpha(g, 0.14, () => {
            g.drawLines(0, 0, shadowFlat, CERAMIC_INK, 15);
            g.drawCircle(p0.x, p0.y + 4, 7.5, CERAMIC_INK);
            g.drawCircle(pEnd.x, pEnd.y + 4, 7.5, CERAMIC_INK);
        });

        // Pass 2: Outer CERAMIC_INK contour (line + solid endcaps — ZERO dark ring across stroke interior!)
        g.drawLines(0, 0, flat, inkCol, outerW);
        g.drawCircle(p0.x, p0.y, outerW * 0.5, inkCol);
        g.drawCircle(pEnd.x, pEnd.y, outerW * 0.5, inkCol);

        // Pass 3: Vibrant watercolor core fill (line + solid endcaps seamlessly blended!)
        g.drawLines(0, 0, flat, fillCol, innerW);
        g.drawCircle(p0.x, p0.y, innerW * 0.5, fillCol);
        g.drawCircle(pEnd.x, pEnd.y, innerW * 0.5, fillCol);

        // Pass 4: Perpendicular-normal inset glossy specular ribbon across ALL 3 brushes!

        if (st.kind === 'normal') {
            // Indigo Star Bridge: glossy top-lit specular ribbon + iridescent sheen + embedded stardust motes!
            VfxDraw.withAlpha(g, 0.56, () => {
                g.drawLines(0, 0, specFlat, '#FFFFFF', 2.8);
            });
            const seedOff = ((p0.x * 0.013 + p0.y * 0.019) % 1 + 1) % 1;
            const sheenCenter = (this._time * 0.36 + seedOff) % 1.35 - 0.15;
            const sheenHalf = 0.18;
            const sheenPts: number[] = [];
            for (let i = 0; i < renderPts.length; i++) {
                const u = cumLen[i] / totalArcLen;
                if (u >= sheenCenter - sheenHalf && u <= sheenCenter + sheenHalf) {
                    sheenPts.push(specFlat[i * 2], specFlat[i * 2 + 1]);
                }
            }
            if (sheenPts.length >= 4) {
                VfxDraw.withAlpha(g, 0.65, () => {
                    g.drawLines(0, 0, sheenPts, '#BAE6FD', 5.0);
                });
                VfxDraw.withAlpha(g, 0.92, () => {
                    g.drawLines(0, 0, sheenPts, '#FFFFFF', 2.4);
                });
            }
            // Embedded sparse pearlescent stardust specks twinkling softly inside the watercolor bridge
            const dustCount = Math.min(8, Math.floor(totalArcLen / 42));
            for (let k = 0; k < dustCount; k++) {
                const targetD = ((k + 0.5) / Math.max(1, dustCount)) * totalArcLen;
                let segI = 0;
                while (segI < cumLen.length - 2 && cumLen[segI + 1] < targetD) segI++;
                const segSpan = Math.max(0.001, cumLen[segI + 1] - cumLen[segI]);
                const frac = Math.max(0, Math.min(1, (targetD - cumLen[segI]) / segSpan));
                const dp1 = renderPts[segI];
                const dp2 = renderPts[segI + 1];
                const dxp = dp1.x + (dp2.x - dp1.x) * frac;
                const dyp = dp1.y + (dp2.y - dp1.y) * frac;
                const tw = 0.45 + 0.55 * Math.sin(this._time * 3.8 + k * 2.1 + seedOff * 10);
                VfxDraw.withAlpha(g, tw * 0.72, () => {
                    g.drawCircle(dxp, dyp, 1.55, k % 2 === 0 ? '#FEF08A' : '#FFFFFF');
                });
            }
        } else if (st.kind === 'bounce') {
            // Strawberry Bounce: glossy blush specular edge + stationary breathing elastic cushion scallops stretching under wobbleAmp!
            VfxDraw.withAlpha(g, 0.58 + flash * 0.36, () => {
                g.drawLines(0, 0, specFlat, '#FCE7F3', 3.2);
            });
            const scallopCount = Math.max(2, Math.floor(totalArcLen / 22));
            const stretchScale = 1 + Math.min(0.45, amp * 0.035) + flash * 0.28;
            for (let k = 0; k < scallopCount; k++) {
                const targetD = ((k + 0.5) / scallopCount) * totalArcLen;
                let segI = 0;
                while (segI < cumLen.length - 2 && cumLen[segI + 1] < targetD) segI++;
                const segSpan = Math.max(0.001, cumLen[segI + 1] - cumLen[segI]);
                const frac = Math.max(0, Math.min(1, (targetD - cumLen[segI]) / segSpan));
                const p1 = renderPts[segI];
                const p2 = renderPts[segI + 1];
                const cx = p1.x + (p2.x - p1.x) * frac;
                const cy = p1.y + (p2.y - p1.y) * frac;
                const dx = p2.x - p1.x;
                const dy = p2.y - p1.y;
                const segL = Math.hypot(dx, dy) || 1;
                const tx = dx / segL;
                const ty = dy / segL;
                const breathe = 1 + Math.sin(this._time * 3.4 + k * 0.75) * 0.1;
                const halfW = (4.4 + flash * 1.6) * breathe * stretchScale;
                const puffW = (3.6 + flash * 1.4) * breathe;
                // Elastic strawberry-cream cushion pill nestled inside the trampoline ribbon
                g.drawLine(cx - tx * halfW, cy - ty * halfW, cx + tx * halfW, cy + ty * halfW, '#FEF08A', puffW + 1.8);
                VfxDraw.withAlpha(g, 0.88, () => {
                    g.drawLine(cx - tx * halfW * 0.65, cy - ty * halfW * 0.65, cx + tx * halfW * 0.65, cy + ty * halfW * 0.65, '#FFFFFF', Math.max(1.4, puffW * 0.55));
                });
            }
        } else if (st.kind === 'boost') {
            // Mint Boost: outer aqua airflow aura + crisp pale-mint specular edge + double-layered animated speed chevrons!
            VfxDraw.withAlpha(g, 0.22 + flash * 0.28, () => {
                g.drawLines(0, 0, flat, '#5EEAD4', outerW + 6.5);
            });
            VfxDraw.withAlpha(g, 0.7 + flash * 0.3, () => {
                g.drawLines(0, 0, specFlat, '#CCFBF1', 2.8 + flash * 0.9);
            });
            const chevronSpeed = 92 + flash * 80;
            const spacing = 26;
            const phase = (this._time * chevronSpeed) % spacing;
            let distAcc = phase;
            for (let i = 0; i < renderPts.length - 1; i++) {
                const p1 = renderPts[i];
                const p2 = renderPts[i + 1];
                const dx = p2.x - p1.x;
                const dy = p2.y - p1.y;
                const seg = Math.hypot(dx, dy);
                if (seg < 1) continue;
                const tx = dx / seg;
                const ty = dy / seg;
                const nx = -ty;
                const ny = tx;
                let cur = spacing - distAcc;
                while (cur <= seg) {
                    const t = cur / seg;
                    const cx = p1.x + dx * t;
                    const cy = p1.y + dy * t;
                    const tipX = cx + tx * (5.8 + flash * 1.5);
                    const tipY = cy + ty * (5.8 + flash * 1.5);
                    const backX = cx - tx * 4.2;
                    const backY = cy - ty * 4.2;
                    const wing = 4.7 + flash * 0.85;
                    VfxDraw.withAlpha(g, 0.48 + flash * 0.45, () => {
                        g.drawLine(backX + nx * wing, backY + ny * wing, tipX, tipY, '#99F6E4', 4.4 + flash * 1.4);
                        g.drawLine(backX - nx * wing, backY - ny * wing, tipX, tipY, '#99F6E4', 4.4 + flash * 1.4);
                        const gBackX = backX - tx * 5.2;
                        const gBackY = backY - ty * 5.2;
                        const gTipX = tipX - tx * 5.2;
                        const gTipY = tipY - ty * 5.2;
                        g.drawLine(gBackX + nx * 3.4, gBackY + ny * 3.4, gTipX, gTipY, '#CCFBF1', 1.7);
                        g.drawLine(gBackX - nx * 3.4, gBackY - ny * 3.4, gTipX, gTipY, '#CCFBF1', 1.7);
                    });
                    g.drawLine(backX + nx * wing, backY + ny * wing, tipX, tipY, '#FFFFFF', 2.2 + flash * 0.6);
                    g.drawLine(backX - nx * wing, backY - ny * wing, tipX, tipY, '#FFFFFF', 2.2 + flash * 0.6);
                    cur += spacing;
                }
                distAcc = (distAcc + seg) % spacing;
            }
        }

        // Pass 5: Traveling Impact Light-Wave Ripple radiating smoothly outward from wobbleCenterT when Buddy hits the stroke!
        if (!eraseTarget && (flash > 0.04 || amp > 0.35)) {
            const cT = st.wobbleCenterT ?? 0.5;
            const spread = Math.min(0.55, Math.max(0.05, (1 - Math.min(1, flash * 1.35)) * 0.52 + (st.wobblePhase ?? 0) * 0.025));
            const rippleA = Math.min(0.95, flash * 1.15 + Math.min(0.4, amp * 0.08));
            const rippleCol = st.kind === 'bounce' ? '#FEF08A' : st.kind === 'boost' ? '#CCFBF1' : '#FFFFFF';
            for (const dir of [-1, 1]) {
                const uCrest = cT + dir * spread;
                if (uCrest < 0.02 || uCrest > 0.98) continue;
                const targetD = uCrest * totalArcLen;
                let segI = 0;
                while (segI < cumLen.length - 2 && cumLen[segI + 1] < targetD) segI++;
                const segSpan = Math.max(0.001, cumLen[segI + 1] - cumLen[segI]);
                const frac = Math.max(0, Math.min(1, (targetD - cumLen[segI]) / segSpan));
                const rp1 = renderPts[segI];
                const rp2 = renderPts[segI + 1];
                const rx = rp1.x + (rp2.x - rp1.x) * frac;
                const ry = rp1.y + (rp2.y - rp1.y) * frac;
                VfxDraw.withAlpha(g, rippleA * 0.55, () => {
                    g.drawCircle(rx, ry, 7.5 + flash * 3.5, rippleCol);
                });
                VfxDraw.withAlpha(g, rippleA, () => {
                    this._drawStarburst4(g, rx, ry, 6.2 + flash * 2.5, 2.2, '#FFFFFF', this._time * 6 * dir);
                });
            }
        }
    }

    /** Seamless ceramic pearl joint beads hiding dark endcap seams whenever two same-brush strokes magnetically connect! */
    private _drawStrokeJointBeads(g: Laya.Graphics): void {
        const strokes = this._model.strokes;
        if (strokes.length < 2) return;
        for (let i = 0; i < strokes.length; i++) {
            const a = strokes[i];
            if (a.points.length < 2) continue;
            const aEnds = [a.points[0], a.points[a.points.length - 1]];
            for (let j = i + 1; j < strokes.length; j++) {
                const b = strokes[j];
                if (b.kind !== a.kind || b.points.length < 2) continue;
                const bEnds = [b.points[0], b.points[b.points.length - 1]];
                for (let ei = 0; ei < 2; ei++) {
                    for (let ej = 0; ej < 2; ej++) {
                        const pa = aEnds[ei];
                        const pb = bEnds[ej];
                        if (Math.hypot(pa.x - pb.x, pa.y - pb.y) <= 5.5) {
                            const jx = (pa.x + pb.x) * 0.5;
                            const jy = (pa.y + pb.y) * 0.5;
                            g.drawCircle(jx, jy, 6.2, a.color);
                            g.drawCircle(jx, jy, 3.6, '#FFFFFF');
                            g.drawCircle(jx, jy, 2.0, a.color);
                        }
                    }
                }
            }
        }
    }

    private _sampleRainbowHex(t: number): string {
        if (this._rainbowLut.length === 0) {
            const stops = ['#7DD3FC', '#A5B4FC', '#F9A8D4', '#FDE047'];
            for (let i = 0; i < 32; i++) {
                const u = (i / 31) * (stops.length - 1);
                const idx = Math.min(stops.length - 2, Math.floor(u));
                this._rainbowLut.push(this._lerpHex(stops[idx], stops[idx + 1], u - idx));
            }
        }
        const lutIdx = Math.max(0, Math.min(31, Math.round(t * 31)));
        return this._rainbowLut[lutIdx];
    }

    /**
     * Renders Proposal A's 4-Node Flexible Twilight-Indigo Starry Wizard Nightcap + Dangling Crescent-Star Bell!
     */
    private _drawStarCloudWizardHat(
        g: Laya.Graphics,
        drawX: number,
        drawY: number,
        rig: BuddyRig,
        scale: number,
        useLivePhysics: boolean
    ): void {
        const s = scale;
        const ink = '#4E4760';
        const n = BUDDY_RIM_COUNT;
        const cxArr = rig.localContourX;
        const cyArr = rig.localContourY;

        // Build 4-node hat spine (live physics in-world, or clean local cozy droop on Result Card portrait!)
        const hx: number[] = [];
        const hy: number[] = [];
        const crownX = drawX + cxArr[12] * s;
        const crownY = drawY + cyArr[12] * s + 3.2 * s;
        if (useLivePhysics && rig.hatInitialized) {
            const offX = drawX - this._model.ball.x;
            const offY = drawY - this._model.ball.y;
            for (let i = 0; i < BUDDY_HAT_NODES; i++) {
                hx.push(rig.hatX[i] + offX);
                hy.push(rig.hatY[i] + offY);
            }
        } else {
            const dir = -1;
            hx.push(crownX, crownX + dir * 5.5 * s, crownX + dir * 14.2 * s, crownX + dir * 21.8 * s);
            hy.push(crownY, crownY - 10.5 * s, crownY - 13.8 * s, crownY - 8.2 * s);
        }

        // Compute smooth perpendicular normals along the 4 hat spine nodes
        const hnx: number[] = [];
        const hny: number[] = [];
        let sumNy = 0;
        for (let i = 0; i < BUDDY_HAT_NODES; i++) {
            const p0 = Math.max(0, i - 1);
            const p1 = Math.min(BUDDY_HAT_NODES - 1, i + 1);
            const dx = hx[p1] - hx[p0];
            const dy = hy[p1] - hy[p0];
            const len = Math.hypot(dx, dy) || 1;
            const nx = -dy / len;
            const ny = dx / len;
            hnx.push(nx);
            hny.push(ny);
            sumNy += ny;
        }
        const nSign = sumNy > 0 ? -1 : 1;

        // Smooth tapered cone polygon (Chaikin-subdivided along outer & inner edges for silky S-curve!)
        const widths = [18.5 * s, 13.2 * s, 6.8 * s, 2.0 * s];
        const topEdge: Vec2[] = [];
        const botEdge: Vec2[] = [];
        for (let i = 0; i < BUDDY_HAT_NODES; i++) {
            const w = widths[i];
            if (i === 0) {
                // Anchor base cleanly to Buddy's crown width so hat hugs the brim with zero gap!
                const leftBaseX = drawX + cxArr[10] * s * 0.94;
                const leftBaseY = drawY + cyArr[10] * s * 0.94;
                const rightBaseX = drawX + cxArr[14] * s * 0.94;
                const rightBaseY = drawY + cyArr[14] * s * 0.94;
                const topIsRight = (rightBaseX - leftBaseX) * hnx[0] * nSign + (rightBaseY - leftBaseY) * hny[0] * nSign >= 0;
                topEdge.push(topIsRight ? { x: rightBaseX, y: rightBaseY } : { x: leftBaseX, y: leftBaseY });
                botEdge.push(topIsRight ? { x: leftBaseX, y: leftBaseY } : { x: rightBaseX, y: rightBaseY });
            } else {
                topEdge.push({ x: hx[i] + hnx[i] * w * nSign, y: hy[i] + hny[i] * w * nSign });
                botEdge.push({ x: hx[i] - hnx[i] * w * nSign, y: hy[i] - hny[i] * w * nSign });
            }
        }
        const smoothTop = this._chaikinSubdivide(topEdge);
        const smoothBot = this._chaikinSubdivide(botEdge);
        const conePoly: number[] = [];
        for (let i = 0; i < smoothTop.length; i++) conePoly.push(smoothTop[i].x, smoothTop[i].y);
        for (let i = smoothBot.length - 1; i >= 0; i--) conePoly.push(smoothBot[i].x, smoothBot[i].y);

        // 1. Main Twilight-Indigo Starry Wizard Cone!
        g.drawPoly(0, 0, conePoly, '#4F46E5', ink, 2.45 * s);

        // Sunlit periwinkle upper crest highlight & deep indigo underside fold shadow
        const hiPts: number[] = [];
        for (let i = 0; i < smoothTop.length - 1; i++) {
            hiPts.push(smoothTop[i].x * 0.78 + smoothBot[i].x * 0.22, smoothTop[i].y * 0.78 + smoothBot[i].y * 0.22);
        }
        VfxDraw.withAlpha(g, 0.56, () => {
            g.drawLines(0, 0, hiPts, '#818CF8', 3.4 * s);
        });
        const shPts: number[] = [];
        for (let i = 0; i < smoothBot.length - 1; i++) {
            shPts.push(smoothBot[i].x * 0.8 + smoothTop[i].x * 0.2, smoothBot[i].y * 0.8 + smoothTop[i].y * 0.2);
        }
        VfxDraw.withAlpha(g, 0.36, () => {
            g.drawLines(0, 0, shPts, '#312E81', 3.0 * s);
        });

        // 2. Twinkling Golden Stars & Stardust Specks flexing along the curved wizard hat!
        const starSpecs: { idx: number; lat: number; r: number; kind: 'star' | 'dot' }[] = [
            { idx: 1, lat: 0.24, r: 3.1, kind: 'star' },
            { idx: 1, lat: -0.35, r: 1.5, kind: 'dot' },
            { idx: 2, lat: 0.16, r: 2.6, kind: 'star' },
            { idx: 2, lat: -0.25, r: 1.3, kind: 'dot' },
            { idx: 0, lat: 0.1, r: 1.6, kind: 'dot' },
        ];
        for (let k = 0; k < starSpecs.length; k++) {
            const sp = starSpecs[k];
            const si = sp.idx;
            const sj = Math.min(BUDDY_HAT_NODES - 1, si + 1);
            const sxp = (hx[si] + hx[sj]) * 0.5 + hnx[si] * widths[si] * sp.lat * nSign;
            const syp = (hy[si] + hy[sj]) * 0.5 + hny[si] * widths[si] * sp.lat * nSign;
            const tw = 0.78 + Math.sin(this._time * 4.4 + k * 1.9) * 0.22;
            VfxDraw.withAlpha(g, tw, () => {
                if (sp.kind === 'star') {
                    this._drawStarburst4(g, sxp, syp, sp.r * s, sp.r * 0.42 * s, '#FDE047', 0.25 + k);
                } else {
                    g.drawCircle(sxp, syp, sp.r * s, k % 2 === 0 ? '#FEF08A' : '#E0E7FF');
                }
            });
        }

        // 3. Cozy Rolled Twilight-Indigo Wizard Brim Cuff hugging Buddy's forehead!
        const capBuf = this._buddyCapBuf;
        let cIdx = 0;
        for (let ri = 9; ri <= 15; ri++) {
            const idx = ri % n;
            capBuf[cIdx++] = drawX + cxArr[idx] * s * 1.04;
            capBuf[cIdx++] = drawY + cyArr[idx] * s * 1.04 - 1.2 * s;
        }
        for (let ri = 15; ri >= 9; ri--) {
            const idx = ri % n;
            const edgeFactor = Math.abs(ri - 12) / 3; // 0 at center forehead, 1 at side temples
            const inset = 0.76 + edgeFactor * 0.18;
            capBuf[cIdx++] = drawX + cxArr[idx] * s * inset;
            capBuf[cIdx++] = drawY + cyArr[idx] * s * inset + 2.4 * s;
        }
        g.drawPoly(0, 0, capBuf.slice(0, cIdx), '#4338CA', ink, 2.35 * s);
        // Sunlit lavender-indigo brim fold sheen
        VfxDraw.withAlpha(g, 0.58, () => {
            const b10x = drawX + cxArr[10] * s * 0.9;
            const b10y = drawY + cyArr[10] * s * 0.9;
            const b12x = drawX + cxArr[12] * s * 0.88;
            const b12y = drawY + cyArr[12] * s * 0.88;
            const b14x = drawX + cxArr[14] * s * 0.9;
            const b14y = drawY + cyArr[14] * s * 0.9;
            g.drawLines(0, 0, [b10x, b10y, b12x, b12y, b14x, b14y], '#818CF8', 2.4 * s);
        });

        // 4. Dangling Glowing Golden Crescent-Star Bell Charm hanging from the floppy hat tip!
        const tipX = hx[BUDDY_HAT_NODES - 1];
        const tipY = hy[BUDDY_HAT_NODES - 1];
        const swing = rig.sproutAngle * 0.58;
        const cordLen = 6.2 * s;
        const bellX = tipX + Math.sin(swing) * cordLen;
        const bellY = tipY + Math.cos(swing) * cordLen;

        // Delicate cord
        g.drawLine(tipX, tipY, bellX, bellY - 2.0 * s, ink, 1.8 * s);
        // Warm golden magic halo behind crescent-star charm
        const glowR = (7.2 + rig.dewGlow * 3.8) * s;
        VfxDraw.withAlpha(g, 0.34 + rig.dewGlow * 0.34, () => {
            g.drawCircle(bellX, bellY, glowR, '#FEF08A');
        });
        // Crisp Golden Crescent Moon + Cradled Sparkling Mini-Star!
        const mr = 5.0 * s;
        const cPts: number[] = [];
        for (let i = 0; i <= 10; i++) {
            const a = 0.55 + (i / 10) * 4.55;
            cPts.push(bellX + Math.cos(a) * mr, bellY + Math.sin(a) * mr);
        }
        for (let i = 10; i >= 0; i--) {
            const f = i / 10;
            const a = 0.55 + f * 4.55;
            const cut = Math.sin(f * Math.PI);
            const ri = mr * (1 - 0.52 * cut);
            cPts.push(bellX + Math.cos(a) * ri + 2.2 * s * cut, bellY + Math.sin(a) * ri - 0.5 * s * cut);
        }
        g.drawPoly(0, 0, cPts, '#FDE047', ink, 1.45 * s);
        this._drawStarburst4(g, bellX + 2.6 * s, bellY - 0.4 * s, 3.4 * s, 1.3 * s, '#FDE047', this._time * 2.4);
        g.drawCircle(bellX + 2.6 * s, bellY - 0.4 * s, 1.15 * s, '#FFFFFF');
    }

    /** Draws Proposal A Star-Cloud Wizard Sprite's expressive anime-Kirby face (13 emotions + star catchlights)! */
    private _drawBuddyFace(
        g: Laya.Graphics,
        cx: number,
        cy: number,
        rig: BuddyRig,
        emotion: BuddyEmotion,
        scale = 1
    ): void {
        const s = scale;
        const fx = cx + rig.faceLagX * s + rig.facing * 1.5 * s;
        const fy = cy + rig.faceLagY * s + 2.2 * s + rig.crouchAmount * 3.2 * s;
        const eyeSpan = 7.4 * s;
        const eyeY = fy - 1.4 * s;
        const mouthY = fy + 4.4 * s;
        const lx = rig.lookX * 2.2 * s;
        const ly = rig.lookY * 1.6 * s;

        // Soft rosy coral-peach cheek blushes!
        VfxDraw.withAlpha(g, rig.cheekBlush * 0.88, () => {
            for (const dir of [-1, 1]) {
                g.save();
                g.translate(fx + dir * (eyeSpan + 4.5 * s), fy + 2.8 * s);
                g.scale(1.42, 0.78);
                g.drawCircle(0, 0, 3.4 * s, '#FB7185');
                g.restore();
            }
        });
        if (emotion === 'victory' || emotion === 'excited_preview') {
            VfxDraw.withAlpha(g, 0.82, () => {
                for (const dir of [-1, 1]) {
                    const bx0 = fx + dir * (eyeSpan + 4.2 * s);
                    const by0 = fy + 2.8 * s;
                    g.drawLine(bx0 - 1.5 * s, by0 + 1.0 * s, bx0 - 0.3 * s, by0 - 1.0 * s, '#FFFFFF', 1.1 * s);
                    g.drawLine(bx0 + 0.6 * s, by0 + 1.0 * s, bx0 + 1.8 * s, by0 - 1.0 * s, '#FFFFFF', 1.1 * s);
                }
            });
        }

        const drawGlossyStarEye = (ex: number, ey: number, rx: number, ry: number, extraSparkle = false) => {
            const blinkSquash = Math.max(0.14, 1 - rig.blinkT * 0.86);
            if (rig.blinkT > 0.72) {
                g.drawLines(0, 0, [ex - rx * 1.1, ey, ex, ey + 1.4 * s, ex + rx * 1.1, ey], '#3B2D63', 2.0 * s);
                return;
            }
            g.save();
            g.translate(ex, ey);
            g.scale(rx / 5, (ry * blinkSquash) / 5);
            g.drawCircle(0, 0, 5, '#3B2D63');
            g.restore();
            if (blinkSquash > 0.45) {
                // Proposal A signature crisp 4-point white starlight catchlight + warm lower pearl reflection!
                const starSp = (extraSparkle ? 2.4 : 1.95) * s;
                this._drawStarburst4(g, ex + lx * 0.22 - 0.7 * s, ey + ly * 0.22 - 1.4 * s, starSp, starSp * 0.42, '#FFFFFF', 0);
                g.drawCircle(ex + lx * 0.2 + 0.9 * s, ey + ly * 0.2 + 1.6 * s, 0.9 * s, '#FDE68A');
            }
        };

        // Eyes per expressive state (matching Proposal A's exact expression poses!)
        if (emotion === 'victory') {
            // Proposal A Bottom-Left Victory: HUGE glowing golden 5-point Star Eyes!
            const hop = -Math.abs(Math.sin(this._time * 12)) * 1.1 * s;
            for (const dir of [-1, 1]) {
                const ex = fx + dir * eyeSpan;
                const ey = eyeY + hop;
                this._drawMiniStarPoly(g, ex, ey, 5.4 * s, Math.sin(this._time * 6) * 0.12, '#FDE047');
                g.drawCircle(ex - 0.8 * s, ey - 0.8 * s, 1.3 * s, '#FFFFFF');
            }
        } else if (emotion === 'dizzy') {
            // Proposal A Bottom-Right Dizzy: Spinning comic `@ @` spiral eyes!
            for (const dir of [-1, 1]) {
                const ex = fx + dir * eyeSpan;
                const ey = eyeY;
                g.drawCircle(ex, ey, 4.6 * s, '#FFFFFF', '#3B2D63', 1.6 * s);
                const pts: number[] = [];
                for (let k = 0; k <= 10; k++) {
                    const f = k / 10;
                    const a = this._time * 7 * dir + f * Math.PI * 3.2;
                    const r = f * 3.5 * s;
                    pts.push(ex + Math.cos(a) * r, ey + Math.sin(a) * r);
                }
                g.drawLines(0, 0, pts, '#3B2D63', 1.5 * s);
            }
        } else if (emotion === 'excited_preview') {
            for (const dir of [-1, 1]) {
                const ex = fx + dir * eyeSpan;
                g.drawLines(
                    0,
                    0,
                    [ex - 3.6 * s, eyeY + 1.5 * s, ex - 1.5 * s, eyeY - 1.8 * s, ex, eyeY - 2.4 * s, ex + 1.5 * s, eyeY - 1.8 * s, ex + 3.6 * s, eyeY + 1.5 * s],
                    '#3B2D63',
                    2.2 * s
                );
            }
        } else if (emotion === 'bounce') {
            // Proposal A Top-Right Ramp Bounce: joyful `> <` happy squint eyes!
            const ew = 3.8 * s;
            const eh = 2.9 * s;
            g.drawLines(0, 0, [fx - eyeSpan - ew * 0.6, eyeY - eh, fx - eyeSpan + ew * 0.7, eyeY, fx - eyeSpan - ew * 0.6, eyeY + eh], '#3B2D63', 2.2 * s);
            g.drawLines(0, 0, [fx + eyeSpan + ew * 0.6, eyeY - eh, fx + eyeSpan - ew * 0.7, eyeY, fx + eyeSpan + ew * 0.6, eyeY + eh], '#3B2D63', 2.2 * s);
        } else if (emotion === 'panic') {
            const vib = Math.sin(this._time * 52) * 0.8 * s;
            for (const dir of [-1, 1]) {
                const ex = fx + dir * eyeSpan;
                g.drawCircle(ex, eyeY, 4.7 * s, '#FFFFFF', '#3B2D63', 1.7 * s);
                g.drawCircle(ex + lx * 0.55 + vib, eyeY + ly * 0.55, 1.85 * s, '#3B2D63');
            }
        } else if (emotion === 'boost' || emotion === 'crouch') {
            // Proposal A Middle-Right Zooming Pose: adorable determined fierce tilted brows!
            for (const dir of [-1, 1]) {
                const ex = fx + dir * eyeSpan + lx * 0.55;
                drawGlossyStarEye(ex, eyeY + 0.5 * s, 3.2 * s, 3.9 * s, emotion === 'boost');
                g.drawLine(ex - dir * 3.6 * s, eyeY - 4.4 * s, ex + dir * 2.6 * s, eyeY - 2.3 * s, '#3B2D63', 1.85 * s);
            }
        } else if (emotion === 'gravity_awe') {
            drawGlossyStarEye(fx - eyeSpan + lx * 0.75, eyeY + ly * 0.75, 3.8 * s, 5.1 * s, true);
            drawGlossyStarEye(fx + eyeSpan + lx * 0.75, eyeY + ly * 0.75, 3.8 * s, 5.1 * s, true);
        } else if (emotion === 'stalled') {
            drawGlossyStarEye(fx - eyeSpan, eyeY, 3.4 * s, 4.4 * s, false);
            g.drawLines(0, 0, [fx + eyeSpan - 3.2 * s, eyeY - 0.5 * s, fx + eyeSpan + 3.2 * s, eyeY + 0.8 * s], '#3B2D63', 2.1 * s);
        } else {
            // Tall signature glossy starry oval eyes!
            drawGlossyStarEye(fx - eyeSpan + lx * 0.72, eyeY + ly * 0.72, 3.4 * s, 4.8 * s, false);
            drawGlossyStarEye(fx + eyeSpan + lx * 0.72, eyeY + ly * 0.72, 3.4 * s, 4.8 * s, false);
        }

        // Reactive Mouth
        if (emotion === 'victory' || emotion === 'idle' || emotion === 'curious') {
            const openBig = emotion === 'victory';
            const mw = (openBig ? 4.8 : 3.6) * s;
            const mh = (openBig ? 4.8 : 3.4) * s;
            g.drawPoly(
                0,
                0,
                [
                    fx - mw, mouthY - 0.8 * s,
                    fx + mw, mouthY - 0.8 * s,
                    fx + mw * 0.68, mouthY + mh * 0.68,
                    fx, mouthY + mh,
                    fx - mw * 0.68, mouthY + mh * 0.68,
                ],
                '#FB7185',
                '#3B2D63',
                1.5 * s
            );
            g.drawCircle(fx, mouthY + mh * 0.48, (openBig ? 1.8 : 1.3) * s, '#FDA4AF');
        } else if (emotion === 'gravity_awe' || emotion === 'dizzy') {
            const oR = (emotion === 'gravity_awe' ? 2.8 : 2.3) * s;
            g.drawCircle(fx + lx * 0.2, mouthY + 0.6 * s, oR, '#FDA4AF', '#3B2D63', 1.55 * s);
        } else if (emotion === 'panic' || emotion === 'stalled') {
            const mw = 4.2 * s;
            g.drawLines(
                0,
                0,
                [
                    fx - mw, mouthY + 0.8 * s,
                    fx - mw * 0.4, mouthY - 1.2 * s,
                    fx + mw * 0.2, mouthY + 1.2 * s,
                    fx + mw, mouthY - 0.6 * s,
                ],
                '#3B2D63',
                1.7 * s
            );
        } else if (emotion === 'excited_preview' || emotion === 'bounce') {
            const mw = 4.0 * s;
            g.drawLines(0, 0, [fx - mw, mouthY - 0.4 * s, fx - mw * 0.4, mouthY + 2.4 * s, fx + mw * 0.4, mouthY + 2.4 * s, fx + mw, mouthY - 0.4 * s], '#3B2D63', 1.9 * s);
        } else if (emotion === 'boost' || emotion === 'crouch') {
            // Confident cute determined smile matching Proposal A middle-right zoom pose!
            const mw = 3.2 * s;
            g.drawLines(0, 0, [fx - mw, mouthY + 0.2 * s, fx, mouthY + 1.8 * s, fx + mw, mouthY - 0.4 * s], '#3B2D63', 1.75 * s);
        } else {
            const mw = 3.6 * s;
            g.drawLines(0, 0, [fx - mw, mouthY, fx - mw * 0.4, mouthY + 2.0 * s, fx, mouthY - 0.1 * s, fx + mw * 0.4, mouthY + 2.0 * s, fx + mw, mouthY], '#3B2D63', 1.7 * s);
        }
    }

    /**
     * Masterpiece Storybook Cel-Art Renderer for Proposal A: Star-Cloud Wizard Sprite ("星云小云团")!
     * Driven 100% by BuddyRig's 16-node marshmallow soft-body, 4-node flexible starry wizard nightcap +
     * dangling crescent-star bell & articulated mochi limbs!
     */
    private _drawStarSproutBuddy(
        g: Laya.Graphics,
        drawX: number,
        drawY: number,
        rig: BuddyRig,
        scale = 1,
        emotionOverride?: BuddyEmotion,
        useLiveHat = true
    ): void {
        const em = emotionOverride ?? rig.emotion;
        const s = scale;
        const ink = '#4E4760';

        // Compute articulated foot & hand positions (smoothly tucking on high-speed roll!)
        const limbVis = 1 - rig.rollTuck * 0.72;
        const crouchY = rig.crouchAmount * 4.5 * s;
        const pat = Math.sin(rig.limbPatterPhase);
        const patCos = Math.cos(rig.limbPatterPhase);
        let lFootX = -7.6 * s;
        let lFootY = 20.5 * s + crouchY;
        let rFootX = 7.6 * s;
        let rFootY = 20.5 * s + crouchY;
        let lHandX = -21.5 * s;
        let lHandY = 4.2 * s + crouchY;
        let rHandX = 21.5 * s;
        let rHandY = 4.2 * s + crouchY;

        if (em === 'roll') {
            lFootX = -7.0 * s + pat * 5.2 * s;
            lFootY = (19.5 + Math.max(0, patCos) * 2.5) * s * limbVis + 14 * (1 - limbVis) * s;
            rFootX = 7.0 * s - pat * 5.2 * s;
            rFootY = (19.5 + Math.max(0, -patCos) * 2.5) * s * limbVis + 14 * (1 - limbVis) * s;
            lHandX = (-20.5 + patCos * 2.8) * s * limbVis - 15 * (1 - limbVis) * s;
            lHandY = (4.0 - pat * 3.5) * s;
            rHandX = (20.5 - patCos * 2.8) * s * limbVis + 15 * (1 - limbVis) * s;
            rHandY = (4.0 + pat * 3.5) * s;
        } else if (em === 'soar' || em === 'boost' || em === 'gravity_awe' || em === 'bounce') {
            const wingLift = em === 'boost' ? -3.5 * s : em === 'bounce' ? -7.5 * s : -3.2 * s;
            const flutter = Math.sin(this._time * 16) * 2.0 * s;
            lHandX = -22.5 * s;
            lHandY = wingLift + flutter;
            rHandX = 22.5 * s;
            rHandY = wingLift - flutter;
            lFootX = -8.5 * s - rig.facing * 3.4 * s;
            lFootY = 20.8 * s + flutter * 0.6;
            rFootX = 8.5 * s - rig.facing * 3.4 * s;
            rFootY = 20.8 * s - flutter * 0.6;
        } else if (em === 'panic') {
            const kick = Math.sin(this._time * 32) * 3.5 * s;
            lHandX = -19.5 * s;
            lHandY = -3.8 * s + kick * 0.4;
            rHandX = 19.5 * s;
            rHandY = -3.8 * s - kick * 0.4;
            lFootX = -8.2 * s + kick * 0.5;
            lFootY = 21.0 * s + kick;
            rFootX = 8.2 * s - kick * 0.5;
            rFootY = 21.0 * s - kick;
        } else if (em === 'victory' || em === 'excited_preview') {
            const cheer = Math.abs(Math.sin(this._time * (em === 'victory' ? 14 : 6.4))) * 5.2 * s;
            lHandX = -22.5 * s;
            lHandY = -1.8 * s - cheer;
            rHandX = 22.5 * s;
            rHandY = -1.8 * s - cheer;
            lFootX = -8.2 * s;
            lFootY = 20.6 * s - cheer * 0.25;
            rFootX = 8.2 * s;
            rFootY = 20.6 * s + cheer * 0.2;
        } else if (em === 'curious') {
            const wave = Math.sin(rig.wavePhase) * 5.0 * s;
            if (rig.facing >= 0) {
                rHandX = 22.5 * s;
                rHandY = -4.5 * s + wave;
            } else {
                lHandX = -22.5 * s;
                lHandY = -4.5 * s + wave;
            }
        } else if (em === 'crouch') {
            lFootX = -11.5 * s;
            rFootX = 11.5 * s;
            lHandX = -23.5 * s;
            lHandY = 9.2 * s;
            rHandX = 23.5 * s;
            rHandY = 9.2 * s;
        } else if (em === 'dizzy') {
            lHandX = -21.8 * s;
            lHandY = 0.5 * s;
            rHandX = 21.8 * s;
            rHandY = 5.5 * s;
        }

        // 2. Warm Sakura-Peach Stubby Feet (matching Proposal A's cozy blush feet!)
        const drawFoot = (fx: number, fy: number) => {
            g.save();
            g.translate(drawX + fx, drawY + fy);
            g.scale(1.16, 0.86);
            g.drawCircle(0, 0, 5.2 * s, '#FBC5B8', ink, 2.25 * s);
            g.drawCircle(-1.2 * s, -1.2 * s, 1.8 * s, '#FFF5F0');
            g.restore();
        };
        drawFoot(lFootX, lFootY);
        drawFoot(rFootX, rFootY);

        // 3. Soft Pearl-Cream Marshmallow Hands
        const drawHand = (hx: number, hy: number) => {
            g.drawCircle(drawX + hx, drawY + hy, 5.2 * s, '#FFFBF0', ink, 2.15 * s);
            g.drawCircle(drawX + hx - 1.3 * s, drawY + hy - 1.3 * s, 1.7 * s, '#FFFFFF');
        };
        drawHand(lHandX, lHandY);
        drawHand(rHandX, rHandY);

        // 4. Build Silky 32-Point Chaikin-Subdivided Soft-Body Marshmallow Contour!
        const poly = this._buddyPolyBuf;
        const n = BUDDY_RIM_COUNT;
        const cxArr = rig.localContourX;
        const cyArr = rig.localContourY;
        let pIdx = 0;
        for (let i = 0; i < n; i++) {
            const ni = (i + 1) % n;
            const ax = drawX + cxArr[i] * s;
            const ay = drawY + cyArr[i] * s;
            const bx = drawX + cxArr[ni] * s;
            const by = drawY + cyArr[ni] * s;
            poly[pIdx++] = ax * 0.75 + bx * 0.25;
            poly[pIdx++] = ay * 0.75 + by * 0.25;
            poly[pIdx++] = ax * 0.25 + bx * 0.75;
            poly[pIdx++] = ay * 0.25 + by * 0.75;
        }

        // Subtle luminous celestial aura behind Star-Cloud Wizard
        const auraCol =
            em === 'victory' || this._model.getCollectedStarCount() >= 3
                ? '#FEF08A'
                : em === 'boost'
                  ? '#5EEAD4'
                  : em === 'bounce'
                    ? '#F9A8D4'
                    : '#E0E7FF';
        VfxDraw.withAlpha(g, em === 'boost' || em === 'victory' ? 0.34 : 0.2, () => {
            g.drawCircle(drawX, drawY, (ORBIT_BALL_RADIUS + 6.5) * s, auraCol);
        });

        // Main Soft-Body Warm Pearl-Cream Marshmallow Fill + Bold #4E4760 Storybook Outline!
        const bodyFill = em === 'boost' ? '#F5FFFD' : '#FFFBF0';
        g.drawPoly(0, 0, poly.slice(), bodyFill, ink, 2.75 * s);

        // Soft 3D Warm Peach-Lavender Lower Cel Shading inside contour
        VfxDraw.withAlpha(g, 0.52, () => {
            g.save();
            g.translate(drawX + 2.2 * s, drawY + 9.2 * s);
            g.rotate(rig.bodyTilt);
            g.scale(1.24, 0.64);
            g.drawCircle(0, 0, 14.2 * s, '#FDE2D2');
            g.restore();
        });
        VfxDraw.withAlpha(g, 0.28, () => {
            g.save();
            g.translate(drawX - 4.2 * s, drawY + 10.5 * s);
            g.rotate(rig.bodyTilt);
            g.scale(1.05, 0.52);
            g.drawCircle(0, 0, 11.5 * s, '#E9D5FF');
            g.restore();
        });

        // Glossy Marshmallow Specular Bubble on Upper Dome!
        VfxDraw.withAlpha(g, 0.92, () => {
            g.save();
            g.translate(drawX + rig.facing * 9.5 * s, drawY - 3.0 * s);
            g.rotate(rig.facing * 0.45);
            g.scale(1.45, 0.72);
            g.drawCircle(0, 0, 3.2 * s, '#FFFFFF');
            g.restore();
            g.drawCircle(drawX + rig.facing * 12.6 * s, drawY + 1.8 * s, 1.35 * s, '#FFFFFF');
        });

        // 5. Expressive 13-Emotion Proposal A Storybook Face!
        this._drawBuddyFace(g, drawX, drawY, rig, em, s);

        // 6. 4-Node Flexible Twilight-Indigo Starry Wizard Nightcap + Dangling Crescent-Star Bell!
        this._drawStarCloudWizardHat(g, drawX, drawY, rig, s, useLiveHat);

        // 7. Comical floating swirl scribble above cap on Dizzy Fail (exact Proposal A bottom-right charm!)
        if (em === 'dizzy') {
            const swX = drawX + 21 * s;
            const swY = drawY - 19 * s + Math.sin(this._time * 6) * 1.5 * s;
            const swPts: number[] = [];
            for (let k = 0; k <= 14; k++) {
                const f = k / 14;
                const a = f * Math.PI * 4.4;
                swPts.push(swX + Math.cos(a) * (2.5 + f * 4.2) * s, swY - f * 9.5 * s + Math.sin(a) * 1.8 * s);
            }
            g.drawLines(0, 0, swPts, ink, 1.7 * s);
        }
    }

    private _drawTripoBuddyHero(g: Laya.Graphics, alpha: number): void {
        const b = this._model.ball;
        if (!b.alive) return;
        let bx = b.prevX + (b.x - b.prevX) * alpha;
        let by = b.prevY + (b.y - b.prevY) * alpha;
        const speed = Math.hypot(b.vx, b.vy);
        const isAirborne = this._model.simulating || this._model.levelWon;

        // Mid-drag protected start-zone halo pulse (soft dotted guide when cursor nears Buddy, coral pulse on clamp!)
        if (!isAirborne) {
            const bs = this._model.spec.ballStart;
            const curNearBuddy =
                this._pointerInCanvas &&
                this._model.tool === 'draw' &&
                !this._isAnyModalOpen() &&
                !this._isShowingResult() &&
                Math.hypot(this._pointer.x - bs.x, this._pointer.y - bs.y) < ORBIT_BALL_RADIUS + 54;
            if (this._buddyStartClampFlash > 0.02 || curNearBuddy) {
                const rSafe = ORBIT_BALL_RADIUS + 10;
                const col = this._buddyStartClampFlash > 0.05 ? CERAMIC_CORAL : '#94A3B8';
                const a = this._buddyStartClampFlash > 0.05 ? this._buddyStartClampFlash * 0.72 : 0.34;
                VfxDraw.withAlpha(g, a, () => {
                    g.drawCircle(bs.x, bs.y, rSafe, undefined, col, this._buddyStartClampFlash > 0.05 ? 2.2 : 1.4);
                });
            }
        }

        // Soft elliptical ground contact shadow beneath Buddy when standing on start ramp or rolling!
        if (!this._model.levelWon && (!isAirborne || this._rollingBlend > 0.15)) {
            const shAlpha = isAirborne ? 0.22 * this._rollingBlend : 0.24;
            const shSlope = isAirborne ? this._rollingSlopeAngle : (this._model.spec.platforms[0]?.angle ?? 0);
            g.save();
            g.translate(bx, by + ORBIT_BALL_RADIUS + 1);
            g.rotate(shSlope);
            g.scale(1.42, 0.36);
            VfxDraw.withAlpha(g, shAlpha, () => {
                g.drawCircle(0, 0, 14, CERAMIC_INK);
            });
            g.restore();
        }

        // Ecstatic Victory Crown Hops while Buddy orbits the Sunny Goal Planet!
        if (this._model.levelWon) {
            const goal = this._model.spec.planets.find((p) => p.isGoal);
            const hopWave = Math.abs(Math.sin(this._time * 14));
            if (goal) {
                const radX = bx - goal.x;
                const radY = by - goal.y;
                const radD = Math.hypot(radX, radY) || 1;
                bx += (radX / radD) * hopWave * 11;
                by += (radY / radD) * hopWave * 11;
            } else {
                by -= hopWave * 10;
            }
        }

        // Silky luminous harmonic gravity tether while Buddy glides inside a planet's gravity well!
        if (this._model.simulating && !this._model.levelWon) {
            for (const pl of this._model.spec.planets) {
                const dx = pl.x - bx;
                const dy = pl.y - by;
                const dist = Math.hypot(dx, dy);
                if (dist < pl.gravityRadius && dist > pl.radius * 0.5) {
                    const pull = Math.max(0.16, Math.min(1, 1 - (dist - pl.radius) / Math.max(1, pl.gravityRadius - pl.radius)));
                    const col = pl.isGoal ? '#F59E0B' : pl.strength < 0 ? '#EC4899' : '#0284C7';
                    const softCol = pl.isGoal ? '#FEF08A' : pl.strength < 0 ? '#F9A8D4' : '#7DD3FC';
                    const ux = dx / dist;
                    const uy = dy / dist;
                    const nx = -uy;
                    const ny = ux;
                    const tx = pl.x - ux * (pl.radius + 4);
                    const ty = pl.y - uy * (pl.radius + 4);
                    const dir = pl.strength < 0 ? -1 : 1;
                    // Harmonic sine-curved energy filament
                    const tetherPts: number[] = [];
                    const segs = 12;
                    for (let i = 0; i <= segs; i++) {
                        const t = i / segs;
                        const env = Math.sin(t * Math.PI);
                        const wave = Math.sin(t * Math.PI * 2.4 - this._time * 8 * dir) * (4.2 + pull * 3.5) * env;
                        tetherPts.push(bx + (tx - bx) * t + nx * wave, by + (ty - by) * t + ny * wave);
                    }
                    VfxDraw.withAlpha(g, 0.22 + pull * 0.24, () => {
                        g.drawLines(0, 0, tetherPts, softCol, 4.4);
                        g.drawLines(0, 0, tetherPts, col, 1.6);
                    });
                    for (let k = 0; k < 6; k++) {
                        const t = (((this._time * 0.95 * dir + k / 6) % 1) + 1) % 1;
                        const env = Math.sin(t * Math.PI);
                        const wave = Math.sin(t * Math.PI * 2.4 - this._time * 8 * dir) * (4.2 + pull * 3.5) * env;
                        const px = bx + (tx - bx) * t + nx * wave;
                        const py = by + (ty - by) * t + ny * wave;
                        VfxDraw.withAlpha(g, 0.34 + pull * 0.48, () => {
                            g.drawCircle(px, py, 2.2 + pull * 1.1, col);
                            g.drawCircle(px, py, 1.1, '#FFFFFF');
                        });
                    }
                }
            }
        }

        // Smoothly RGB-lerped Pastel Rainbow Stardust Ribbon + Mechanic-Infused Leading 8 Segments + Stardust Sparkles!
        if (b.trail.length >= 2) {
            const tLen = b.trail.length;
            for (let i = 1; i < tLen; i++) {
                const p1 = b.trail[i - 1];
                const p2 = b.trail[i];
                if (Math.hypot(p2.x - p1.x, p2.y - p1.y) > 120) continue;
                const ratio = i / tLen;
                let col = this._model.levelWon ? this._lerpHex('#FDE047', '#FFFFFF', ratio * 0.35) : this._sampleRainbowHex(ratio);
                const distFromHead = tLen - 1 - i;
                if (!this._model.levelWon && distFromHead < 8) {
                    const headW = 1 - distFromHead / 8;
                    if (this._trailGoalWellTint > 0.02) {
                        col = this._lerpHex(col, '#FDE047', Math.min(0.72, this._trailGoalWellTint * headW * 0.72));
                    }
                    if (this._trailBoostTint > 0.02) {
                        col = this._lerpHex(col, '#2DD4BF', Math.min(0.76, this._trailBoostTint * headW * 0.76));
                    }
                    if (this._trailBounceTint > 0.02) {
                        col = this._lerpHex(col, '#FBC48E', Math.min(0.72, this._trailBounceTint * headW * 0.72));
                    }
                }
                VfxDraw.withAlpha(g, ratio * 0.72, () => {
                    g.drawLine(p1.x, p1.y, p2.x, p2.y, col, 2.6 + ratio * 10.6);
                });
                VfxDraw.withAlpha(g, ratio * 0.78, () => {
                    g.drawLine(p1.x, p1.y, p2.x, p2.y, '#FFFFFF', 1.1 + ratio * 3.2);
                });
                if (i % 5 === 0 && ratio > 0.25) {
                    const tw = 2.8 + ratio * 3.2 + Math.sin(this._time * 12 + i) * 1.1;
                    VfxDraw.withAlpha(g, ratio * 0.85, () => {
                        this._drawStarburst4(g, p2.x, p2.y, tw, tw * 0.32, '#FFFFFF', this._time * 2 + i);
                    });
                }
                // State-Reactive Secondary Trail Ribbons: Aqua Boost Slipstreams, Rosy Bounce Pearls, Golden Goal Comet!
                if (!this._model.levelWon && distFromHead < 10) {
                    const headW = 1 - distFromHead / 10;
                    const tdx = p2.x - p1.x;
                    const tdy = p2.y - p1.y;
                    const tDist = Math.hypot(tdx, tdy) || 1;
                    const pnx = -tdy / tDist;
                    const pny = tdx / tDist;
                    if (this._trailBoostTint > 0.12 || speed > 540) {
                        const slipA = Math.min(0.75, Math.max(this._trailBoostTint, (speed - 540) / 360) * headW * 0.75);
                        const sep = 9.5 + (1 - headW) * 5;
                        VfxDraw.withAlpha(g, slipA, () => {
                            g.drawLine(p1.x + pnx * sep, p1.y + pny * sep, p2.x + pnx * sep, p2.y + pny * sep, '#5EEAD4', 2.0 * headW + 0.8);
                            g.drawLine(p1.x - pnx * sep, p1.y - pny * sep, p2.x - pnx * sep, p2.y - pny * sep, '#CCFBF1', 2.0 * headW + 0.8);
                        });
                    }
                    if (this._trailBounceTint > 0.16 && i % 2 === 0) {
                        const side = i % 4 === 0 ? 1 : -1;
                        const pOff = 7 + (1 - headW) * 6;
                        VfxDraw.withAlpha(g, this._trailBounceTint * headW * 0.82, () => {
                            g.drawCircle(p2.x + pnx * side * pOff, p2.y + pny * side * pOff, 2.2 + headW * 1.4, '#F9A8D4', '#FFFFFF', 0.9);
                        });
                    }
                    if (this._trailGoalWellTint > 0.18 && i % 3 === 0) {
                        const gAng = this._time * 8 + i * 1.3;
                        const gx = p2.x + Math.cos(gAng) * 9 * headW;
                        const gy = p2.y + Math.sin(gAng) * 9 * headW;
                        VfxDraw.withAlpha(g, this._trailGoalWellTint * headW * 0.85, () => {
                            this._drawStarburst4(g, gx, gy, 3.8 * headW + 1.4, 1.3, '#FEF08A', gAng);
                        });
                    }
                }
            }
        }

        // Subtle high-velocity speed lines above 560 px/s
        if (this._model.simulating && !this._model.levelWon && speed > 560) {
            const intensity = Math.min(1, (speed - 560) / 360);
            const ux = b.vx / speed;
            const uy = b.vy / speed;
            const nx = -uy;
            const ny = ux;
            for (let k = 0; k < 4; k++) {
                const side = (k - 1.5) * 15;
                const ph = (this._time * 7.5 + k * 0.27) % 1;
                const back = 18 + ph * 28;
                const len = 24 + intensity * 26;
                const sx = bx - ux * back + nx * side;
                const sy = by - uy * back + ny * side;
                VfxDraw.withAlpha(g, (0.26 + intensity * 0.4) * (1 - ph * 0.65), () => {
                    g.drawLine(sx, sy, sx - ux * len, sy - uy * len, k % 2 === 0 ? '#FFFFFF' : '#5EEAD4', 2.2);
                });
            }
        }

        const crystalPanic = this._lastCrystalPanic;
        const panicFlinchX = crystalPanic > 0.05 ? Math.sin(this._time * 58) * 1.9 * crystalPanic : 0;
        const panicFlinchY = crystalPanic > 0.05 ? Math.cos(this._time * 47) * 1.4 * crystalPanic : 0;
        const previewExcited = !isAirborne && !this._launchWindupActive && this._previewData.willWin;
        const excitedHopY = previewExcited ? -Math.abs(Math.sin(this._time * 6.4)) * 5.5 : 0;
        const flipX = this._buddyRig.facing < 0;

        const drawX = bx + panicFlinchX;
        const drawY = by + excitedHopY + panicFlinchY;

        // Render our Masterpiece Soft-Body + Verlet-Scarf + Spring-Sprout Star-Sprout Buddy!
        this._drawStarSproutBuddy(g, drawX, drawY, this._buddyRig, 1.0, undefined, true);

        // Adorable confused `?` thought bubble when Buddy gets stalled!
        if (this._model.isStalled && !this._model.levelWon && !this._model.levelFailed) {
            const qBob = Math.sin(this._time * 6) * 3;
            const qx = drawX + 28;
            const qy = drawY - 32 + qBob;
            VfxDraw.withAlpha(g, 0.95, () => {
                g.drawCircle(qx, qy, 12, '#FFFBEB', CERAMIC_GOLD, 1.6);
                VfxDraw.drawText(g, '?', qx, qy - 7, 'bold 14px PingFang SC', '#D97706', 'transparent', 0);
            });
        }

        // Cute Anime Sweat-Drop Pop during Crystal Panic!
        if (crystalPanic > 0.08) {
            const side = flipX ? -1 : 1;
            const dropBob = Math.sin(this._time * 16) * 2.4;
            const dpx = drawX + side * 22;
            const dpy = drawY - 22 + dropBob;
            const ds = 0.8 + crystalPanic * 0.35;
            VfxDraw.withAlpha(g, Math.min(1, 0.55 + crystalPanic * 0.45), () => {
                const pts = [
                    dpx, dpy - 7.5 * ds,
                    dpx + 4.8 * ds, dpy + 1.5 * ds,
                    dpx + 3.2 * ds, dpy + 5.6 * ds,
                    dpx, dpy + 6.8 * ds,
                    dpx - 3.2 * ds, dpy + 5.6 * ds,
                    dpx - 4.8 * ds, dpy + 1.5 * ds,
                ];
                g.drawPoly(0, 0, pts, '#7DD3FC', CERAMIC_INK, 1.3);
                g.drawCircle(dpx - 1.2 * ds, dpy + 1.5 * ds, 1.3 * ds, '#FFFFFF');
            });
        }

        // Cheerful Golden Excitement Sparkle when Edit Preview predicts a Win!
        if (previewExcited) {
            const spkPhase = (this._time * 2.2) % 1;
            const spkSize = 5.5 + Math.sin(spkPhase * Math.PI) * 3.8;
            VfxDraw.withAlpha(g, 0.72 + Math.sin(this._time * 6.4) * 0.25, () => {
                this._drawStarburst4(g, drawX + 24, drawY - 24 - Math.sin(this._time * 6.4) * 3, spkSize, spkSize * 0.3, '#FDE047', this._time * 1.6);
                this._drawStarburst4(g, drawX - 22, drawY - 18, spkSize * 0.62, spkSize * 0.2, '#FFFFFF', -this._time * 2.0);
            });
        }

        // 3/3 Full-Star Mid-Flight Subtle Golden Sparkle Halo + Hovering Mini-Crown around Buddy!
        if (isAirborne && this._model.getCollectedStarCount() >= 3) {
            if (this._fullStarHaloTimer > 0) {
                const age = FULL_STAR_CELEB_DUR - this._fullStarHaloTimer;
                const pop = easeOutBack(Math.min(1, age / 0.22));
                const fade = Math.min(1, this._fullStarHaloTimer / 0.42);
                const haloR = ORBIT_BALL_RADIUS + 13 + pop * 4;
                const dashes = 12;
                const stepA = (Math.PI * 2) / dashes;
                const rot = this._time * 1.65;
                VfxDraw.withAlpha(g, 0.52 * fade, () => {
                    for (let i = 0; i < dashes; i++) {
                        const a0 = rot + i * stepA;
                        const a1 = a0 + stepA * 0.44;
                        g.drawLine(
                            drawX + Math.cos(a0) * haloR,
                            drawY + Math.sin(a0) * haloR,
                            drawX + Math.cos(a1) * haloR,
                            drawY + Math.sin(a1) * haloR,
                            i % 2 === 0 ? '#FACC15' : '#FEF08A',
                            1.8
                        );
                    }
                });
                for (let k = 0; k < 6; k++) {
                    const oa = -rot * 1.35 + (k * Math.PI * 2) / 6;
                    const orR = haloR + 3 + (k % 2) * 3;
                    const sxp = drawX + Math.cos(oa) * orR;
                    const syp = drawY + Math.sin(oa) * orR;
                    const tw = (4.2 + Math.sin(this._time * 14 + k * 1.3) * 1.4) * pop;
                    VfxDraw.withAlpha(g, 0.88 * fade, () => {
                        this._drawStarburst4(g, sxp, syp, tw, tw * 0.28, k % 2 === 0 ? '#FDE047' : '#FFFFFF', this._time * 3 + k);
                    });
                }
                const crownBob = Math.abs(Math.sin(this._time * 9.5)) * 3.2;
                VfxDraw.withAlpha(g, 0.96 * fade, () => {
                    this._drawMiniCrownPoly(g, drawX, drawY - 28 - crownBob, 7.6 * pop, Math.sin(this._time * 7) * 0.14, '#FACC15');
                });
            } else {
                // Whisper-soft lingering 3/3 golden starlight motes orbiting Buddy into the Goal Planet
                for (let k = 0; k < 3; k++) {
                    const oa = this._time * 2.2 + (k * Math.PI * 2) / 3;
                    const orR = ORBIT_BALL_RADIUS + 14;
                    const sxp = drawX + Math.cos(oa) * orR;
                    const syp = drawY + Math.sin(oa) * orR;
                    const tw = 3.6 + Math.sin(this._time * 10 + k * 2.1) * 1.1;
                    VfxDraw.withAlpha(g, 0.72, () => {
                        this._drawStarburst4(g, sxp, syp, tw, tw * 0.28, k === 0 ? '#FFFFFF' : '#FDE047', this._time * 2.4 + k);
                    });
                }
            }
        }
    }

    /** Screen-space projected Trick & Combo Callouts (Crystal Graze, Bounce Chain, Warp, Switch Unlock) — never clips under zoom! */
    private _drawTrickCallouts(g: Laya.Graphics, camX: number, camY: number, zoom: number): void {
        for (const tc of this._trickCallouts) {
            if (!tc.active || tc.life <= 0) continue;
            const age = tc.maxLife - tc.life;
            const inT = Math.min(1, age / 0.16);
            const outT = Math.min(1, tc.life / 0.3);
            const alpha = Math.min(inT, outT);
            if (alpha <= 0.01) continue;
            const sc = 0.72 + easeOutBack(inT) * 0.28;
            let charUnits = 0;
            for (let i = 0; i < tc.text.length; i++) charUnits += tc.text.charCodeAt(i) > 255 ? 1.0 : 0.6;
            const w = Math.max(76, Math.round(charUnits * 12.5 + 22)) * sc;
            const h = 23 * sc;
            const sx = Math.max(w * 0.5 + 14, Math.min(W - w * 0.5 - 14, W * 0.5 + (tc.x - camX) * zoom));
            const sy = Math.max(72, Math.min(H - 102, H * 0.5 + (tc.y - camY) * zoom));
            VfxDraw.withAlpha(g, alpha, () => {
                this._drawCeramicCapsule(g, sx - w * 0.5, sy - h * 0.5, w, h, {
                    fill: tc.fill,
                    alpha: 0.95,
                    border: tc.accent,
                    borderW: 1.5,
                    shadowY: 2.2,
                });
                VfxDraw.drawText(g, tc.text, sx, sy - 6.5 * sc, 'bold 12px PingFang SC', tc.textCol, 'transparent', 0);
            });
        }
    }

    /** Crisp frosted-gold "★ 3/3 满星!" floating badge projected cleanly into screen space! */
    private _drawFullStarBanner(g: Laya.Graphics, camX = W * 0.5, camY = H * 0.5, zoom = 1): void {
        const b = this._fullStarBanner;
        if (!b.active || b.life <= 0) return;
        const age = b.maxLife - b.life;
        const inT = Math.min(1, age / 0.2);
        const outT = Math.min(1, b.life / 0.34);
        const alpha = Math.min(inT, outT);
        if (alpha <= 0.01) return;
        const sc = 0.72 + easeOutBack(inT) * 0.28;
        const w = 104 * sc;
        const h = 25 * sc;
        const cx = Math.max(w * 0.5 + 16, Math.min(W - w * 0.5 - 16, W * 0.5 + (b.x - camX) * zoom));
        const cy = Math.max(74, Math.min(H - 104, H * 0.5 + (b.y - camY) * zoom));
        const x = cx - w * 0.5;
        const y = cy - h * 0.5;

        VfxDraw.withAlpha(g, alpha, () => {
            this._drawCeramicCapsule(g, x, y, w, h, {
                fill: '#FFFBEB',
                alpha: 0.95,
                border: '#F59E0B',
                borderW: 1.6,
                shadowY: 2.5,
            });
            const tw = (4.2 + Math.sin(this._time * 13) * 1.4) * sc;
            this._drawStarburst4(g, x - 4 * sc, cy - 2 * sc, tw, tw * 0.28, '#FACC15', this._time * 2.5);
            this._drawStarburst4(g, x + w + 4 * sc, cy + 1 * sc, tw * 0.85, tw * 0.24, '#FFFFFF', -this._time * 2.8);
            VfxDraw.drawText(
                g,
                '★ 3/3 满星!',
                cx,
                cy - 7 * sc,
                'bold 12px PingFang SC',
                '#B45309',
                'transparent',
                0
            );
        });
    }

    /** Minimalist diegetic canvas cursor: brush-distinct micro-motif + tiny ink micro-bar (dashed coral reticle for Eraser/Right-Erase!). */
    private _drawCanvasCursor(g: Laya.Graphics): void {
        const px = this._pointer.x;
        const py = this._pointer.y;
        const inkRatio = this._model.getRemainingInk() / Math.max(1, this._model.spec.inkBudget);

        if (this._model.tool === 'erase' || this._rightErasing) {
            const r = 28;
            const hitStroke = this._eraseHoverIdx >= 0;
            const rot = this._time * (hitStroke ? 2.6 : 1.1);
            const dashes = 12;
            const stepA = (Math.PI * 2) / dashes;
            const col = hitStroke ? '#E11D48' : CERAMIC_CORAL;
            VfxDraw.withAlpha(g, hitStroke ? 0.85 : 0.65, () => {
                for (let i = 0; i < dashes; i++) {
                    const a0 = rot + i * stepA;
                    const a1 = a0 + stepA * 0.52;
                    g.drawLine(px + Math.cos(a0) * r, py + Math.sin(a0) * r, px + Math.cos(a1) * r, py + Math.sin(a1) * r, col, 1.8);
                }
            });
            g.drawLine(px - 4, py - 4, px + 4, py + 4, col, 1.8);
            g.drawLine(px + 4, py - 4, px - 4, py + 4, col, 1.8);
            return;
        }

        const blocked = this._isPointBlockedFromDrawing(px, py);
        const col = blocked || inkRatio < 0.015 ? CERAMIC_CORAL : INK_COLORS[this._model.inkKind];
        const kind = this._model.inkKind;

        // Dual-End Magnetic Stroke-Endpoint Snap preview / live snap-lock ring!
        if (!this._activeStroke && !blocked && inkRatio >= 0.015) {
            const snapPt = this._findSnapEndpoint(px, py, kind);
            if (snapPt) {
                const snapR = 9.5 + Math.sin(this._time * 9) * 1.6;
                VfxDraw.withAlpha(g, 0.72, () => {
                    g.drawLine(px, py, snapPt.x, snapPt.y, col, 1.5);
                    g.drawCircle(snapPt.x, snapPt.y, snapR, undefined, col, 2.0);
                    g.drawCircle(snapPt.x, snapPt.y, 3.6, '#FFFFFF', col, 1.5);
                });
            }
        } else if (this._activeStroke && this._dragEndSnapPt) {
            const sp = this._dragEndSnapPt;
            const lockPulse = 0.5 + Math.sin(this._time * 12) * 0.5;
            const lockR = 9.5 + lockPulse * 2.8;
            VfxDraw.withAlpha(g, 0.85, () => {
                g.drawLine(px, py, sp.x, sp.y, col, 1.7);
                g.drawCircle(sp.x, sp.y, lockR + 2.8, undefined, '#FFFFFF', 2.4);
                g.drawCircle(sp.x, sp.y, lockR, undefined, col, 2.2);
                g.drawCircle(sp.x, sp.y, 4.0, '#FFFFFF', col, 1.6);
            });
        }

        // Live directional Boost chevrons projecting forward only while actively dragging Boost ink
        if (this._activeStroke?.kind === 'boost' && this._activeStroke.points.length >= 2) {
            const pts = this._activeStroke.points;
            const pA = pts[pts.length - 2];
            const pB = pts[pts.length - 1];
            const dx = pB.x - pA.x;
            const dy = pB.y - pA.y;
            const seg = Math.hypot(dx, dy);
            if (seg > 1) {
                const tx = dx / seg;
                const ty = dy / seg;
                const nx = -ty;
                const ny = tx;
                const pulse = (this._time * 2.6) % 1;
                for (let k = 0; k < 2; k++) {
                    const dist = 16 + k * 10 + pulse * 5;
                    const cx = px + tx * dist;
                    const cy = py + ty * dist;
                    VfxDraw.withAlpha(g, 0.85 - k * 0.28, () => {
                        g.drawLine(cx - tx * 4.5 + nx * 5, cy - ty * 4.5 + ny * 5, cx + tx * 4.5, cy + ty * 4.5, '#14B8A6', 2.2);
                        g.drawLine(cx - tx * 4.5 - nx * 5, cy - ty * 4.5 - ny * 5, cx + tx * 4.5, cy + ty * 4.5, '#14B8A6', 2.2);
                    });
                }
            }
        }

        // Brush-distinct micro-motif right on the cursor nib (+ gentle coral rim pulse when ink < 18%!)
        const nibR = this._activeStroke ? 6.0 : 5.0;
        const lowInk = inkRatio < 0.18 && !blocked;
        const lowPulse = lowInk ? 0.5 + Math.sin(this._time * 12) * 0.5 : 0;
        const nibRim = lowInk ? this._lerpHex(CERAMIC_INK, CERAMIC_CORAL, 0.35 + lowPulse * 0.65) : CERAMIC_INK;
        if (lowInk) {
            VfxDraw.withAlpha(g, 0.32 + lowPulse * 0.44, () => {
                g.drawCircle(px, py, nibR + 2.4 + lowPulse * 1.8, undefined, CERAMIC_CORAL, 1.5);
            });
        }
        if (kind === 'bounce') {
            // Pink Bounce: glossy pink nib flanked by twin bobbing lemon-cream jelly pips!
            const bob = Math.sin(this._time * 5.2) * 1.4;
            g.drawCircle(px, py, nibR, col, nibRim, lowInk ? 2.0 : 1.6);
            g.drawCircle(px - 1.3, py - 1.3, 1.5, CERAMIC_WHITE);
            g.drawCircle(px - 8.5, py - 3.5 + bob, 2.3, '#FEF08A', CERAMIC_INK, 1.0);
            g.drawCircle(px + 8.5, py - 3.5 - bob, 2.3, '#FEF08A', CERAMIC_INK, 1.0);
        } else if (kind === 'boost') {
            // Mint Boost: sleek mint nib + crisp forward speed chevron motif!
            g.drawCircle(px, py, nibR, col, nibRim, lowInk ? 2.0 : 1.6);
            g.drawCircle(px - 1.2, py - 1.2, 1.4, '#CCFBF1');
            if (!this._activeStroke) {
                const cx = px + 10.5 + Math.sin(this._time * 6) * 1.2;
                g.drawLines(0, 0, [cx - 3.2, py - 3.8, cx + 1.8, py, cx - 3.2, py + 3.8], CERAMIC_INK, 3.0);
                g.drawLines(0, 0, [cx - 3.2, py - 3.8, cx + 1.8, py, cx - 3.2, py + 3.8], '#5EEAD4', 1.7);
            }
        } else {
            // Indigo Bridge: glossy ceramic enamel dot with inner lavender sheen ring!
            g.drawCircle(px, py, nibR + 0.5, col, nibRim, lowInk ? 2.0 : 1.6);
            g.drawCircle(px, py, nibR * 0.56, undefined, '#E0E7FF', 1.0);
            g.drawCircle(px - 1.4, py - 1.4, 1.5, CERAMIC_WHITE);
        }

        // Live Shift-Ruler straight-line visual indicator while holding Shift + dragging!
        if (this._activeStroke && this._shiftHeld && this._rulerStartPt) {
            const r0 = this._rulerStartPt;
            VfxDraw.withAlpha(g, 0.78, () => {
                g.drawCircle(r0.x, r0.y, 6.5, '#FFFFFF', col, 1.8);
                g.drawCircle(px, py, 9.5, undefined, col, 1.5);
                g.drawLine(px - 13, py, px - 7, py, col, 1.5);
                g.drawLine(px + 7, py, px + 13, py, col, 1.5);
                g.drawLine(px, py - 13, px, py - 7, col, 1.5);
                g.drawLine(px, py + 7, px, py + 13, col, 1.5);
            });
        }

        // Tiny slim horizontal ink micro-bar + golden PAR notch tick beneath nib ONLY while actively drawing!
        if (this._activeStroke !== null) {
            const barW = 24;
            const barH = 3.8;
            const bx = px - barW * 0.5;
            const by = py + 11;
            const parRatio = this._model.getParInkRatio();
            VfxDraw.withAlpha(g, 0.88, () => {
                g.drawPath(bx, by, roundRectPath(barW, barH, 1.9), { fillStyle: '#EDE9FE' }, { strokeStyle: CERAMIC_BORDER, lineWidth: 0.8 });
                const fw = Math.max(2, barW * Math.max(0, Math.min(1, inkRatio)));
                g.drawPath(bx, by, roundRectPath(fw, barH, 1.9), { fillStyle: inkRatio < 0.18 ? CERAMIC_CORAL : col });
                if (parRatio > 0.05 && parRatio < 0.95) {
                    const parX = bx + barW * parRatio;
                    const atPar = inkRatio >= parRatio;
                    g.drawLine(parX, by - 1.8, parX, by + barH + 1.8, atPar ? '#F59E0B' : '#CBD5E1', 1.4);
                    if (atPar) {
                        g.drawCircle(parX, by - 2.3, 1.35, '#FACC15', '#B45309', 0.6);
                    }
                }
            });
        }
    }

    // ==================== Minimalist Ceramic / Airy Cloud-Puzzle UI Primitives ====================

    private _drawCeramicCapsule(
        g: Laya.Graphics,
        x: number,
        y: number,
        w: number,
        h: number,
        opts: { fill?: string; alpha?: number; border?: string; borderW?: number; shadowY?: number } = {}
    ): void {
        const r = h * 0.5;
        const fill = opts.fill ?? CERAMIC_WHITE;
        const alpha = opts.alpha ?? 0.86;
        const border = opts.border ?? CERAMIC_BORDER;
        const borderW = opts.borderW ?? 1.4;
        const shadowY = opts.shadowY ?? 3;
        if (shadowY > 0) {
            VfxDraw.withAlpha(g, 0.14, () => {
                g.drawPath(x, y + shadowY, roundRectPath(w, h, r), { fillStyle: CERAMIC_INK });
            });
        }
        VfxDraw.withAlpha(g, alpha, () => {
            g.drawPath(
                x,
                y,
                roundRectPath(w, h, r),
                { fillStyle: fill },
                borderW > 0 ? { strokeStyle: border, lineWidth: borderW } : undefined
            );
        });
        // Porcelain glass upper specular bevel gleam
        if (w > 34 && h >= 18) {
            const inset = Math.min(r * 0.72, 16);
            VfxDraw.withAlpha(g, alpha * 0.62, () => {
                g.drawLine(x + inset, y + 2.2, x + w - inset, y + 2.2, '#FFFFFF', 1.6);
            });
        }
    }

    private _drawCeramicCard(
        g: Laya.Graphics,
        x: number,
        y: number,
        w: number,
        h: number,
        r = 26,
        border = CERAMIC_BORDER
    ): void {
        VfxDraw.withAlpha(g, 0.14, () => {
            g.drawPath(x, y + 6, roundRectPath(w, h, r), { fillStyle: CERAMIC_INK });
        });
        VfxDraw.withAlpha(g, 0.94, () => {
            g.drawPath(x, y, roundRectPath(w, h, r), { fillStyle: CERAMIC_WHITE }, { strokeStyle: border, lineWidth: 1.5 });
        });
        VfxDraw.withAlpha(g, 0.72, () => {
            g.drawLine(x + r, y + 2.8, x + w - r, y + 2.8, '#FFFFFF', 2.0);
        });
    }

    /** Zero-friction floating Storybook Title Crest hovering cleanly in upper sky on first boot (dissolves on any action!). */
    private _drawStorybookTitleCrest(g: Laya.Graphics): void {
        const a = this._titleOverlayAlpha;
        const lift = (1 - a) * 18;
        const bob = Math.sin(this._time * 2.4) * 3.0;
        const cx = W * 0.5;
        const cy = 112 - lift + bob;
        const w = 316;
        const h = 68;
        const x = cx - w * 0.5;
        const y = cy - h * 0.5;

        VfxDraw.withAlpha(g, a, () => {
            // Soft sunlit pastel rainbow aura behind crest
            VfxDraw.withAlpha(g, 0.22, () => {
                g.drawPath(x - 6, y - 5, roundRectPath(w + 12, h + 10, 39), { fillStyle: '#FEF08A' });
            });
            this._drawCeramicCapsule(g, x, y, w, h, {
                fill: '#FFFFFF',
                alpha: 0.92,
                border: '#C4B5FD',
                borderW: 2.0,
                shadowY: 4,
            });
            // Tiny pastel rainbow accent arc crowning the top center of the crest
            const arcCols = ['#7DD3FC', '#C084FC', '#F9A8D4', '#FDE047'];
            for (let i = 0; i < arcCols.length; i++) {
                const aw = 78 - i * 12;
                g.drawLine(cx - aw * 0.5, y + 5 + i * 1.4, cx + aw * 0.5, y + 5 + i * 1.4, arcCols[i], 1.8);
            }
            // Flanking golden storybook stars
            const tw = 6.2 + Math.sin(this._time * 5.2) * 1.2;
            this._drawStarburst4(g, x + 28, cy - 4, tw, tw * 0.34, '#FACC15', this._time * 1.4);
            this._drawStarburst4(g, x + w - 28, cy - 4, tw, tw * 0.34, '#FACC15', -this._time * 1.4);
            g.drawCircle(x + 28, cy - 4, 2.0, '#FFFFFF');
            g.drawCircle(x + w - 28, cy - 4, 2.0, '#FFFFFF');

            // Title & cozy subtitle
            VfxDraw.drawText(g, '彩虹引力画线', cx, cy - 18, 'bold 23px PingFang SC', '#3B2D63', 'transparent', 0);
            VfxDraw.drawText(g, '画一道彩虹，带星云小云团回家', cx, cy + 12, '600 12px PingFang SC', '#7C6FA6', 'transparent', 0);
        });
    }

    private _drawCeramicCircleBtn(
        g: Laya.Graphics,
        o: {
            cx: number;
            cy: number;
            r: number;
            fill?: string;
            alpha?: number;
            border?: string;
            borderW?: number;
            active?: boolean;
            disabled?: boolean;
            breathe?: number;
            spring?: UiButtonSpring;
        }
    ): { cx: number; cy: number; scale: number } {
        const sp = o.spring ?? { hoverT: 0, pressT: 0, popT: 0, shakeT: 0 };
        const popBoost = Math.sin(sp.popT * Math.PI) * 0.1;
        const breatheBoost = (o.breathe ?? 0) * 0.032;
        const scale = 1 + sp.hoverT * 0.06 - sp.pressT * 0.07 + popBoost + breatheBoost;
        const liftY = (o.active ? -1.5 : 0) - sp.hoverT * 2.5 + sp.pressT * 2.0;
        const shakeX = Math.sin(sp.shakeT * 36) * 4.0 * sp.shakeT;
        const cx = o.cx + shakeX;
        const cy = o.cy + liftY;
        const r = o.r * scale;
        const fill = o.fill ?? CERAMIC_WHITE;
        const alpha = o.alpha ?? 0.9;
        const border = o.border ?? CERAMIC_BORDER;
        const borderW = o.borderW ?? (o.active ? 2.0 : 1.4);

        const drawBody = () => {
            VfxDraw.withAlpha(g, 0.14, () => {
                g.drawCircle(cx, cy + 3, r, CERAMIC_INK);
            });
            VfxDraw.withAlpha(g, alpha, () => {
                g.drawCircle(cx, cy, r, fill, border, borderW);
            });
        };
        if (o.disabled) VfxDraw.withAlpha(g, 0.42, drawBody);
        else drawBody();

        return { cx, cy, scale };
    }

    private _drawCeramicRectBtn(
        g: Laya.Graphics,
        o: {
            x: number;
            y: number;
            w: number;
            h: number;
            r: number;
            fill?: string;
            alpha?: number;
            border?: string;
            borderW?: number;
            active?: boolean;
            spring?: UiButtonSpring;
        }
    ): { cx: number; cy: number; x: number; y: number; w: number; h: number; scale: number } {
        const sp = o.spring ?? { hoverT: 0, pressT: 0, popT: 0, shakeT: 0 };
        const scale = 1 + sp.hoverT * 0.04 - sp.pressT * 0.045 + Math.sin(sp.popT * Math.PI) * 0.07;
        const liftY = (o.active ? -1.5 : 0) - sp.hoverT * 2.5 + sp.pressT * 2.0;
        const shakeX = Math.sin(sp.shakeT * 36) * 4.0 * sp.shakeT;
        const sw = o.w * scale;
        const sh = o.h * scale;
        const bx = o.x + (o.w - sw) * 0.5 + shakeX;
        const by = o.y + (o.h - sh) * 0.5 + liftY;
        const border = o.border ?? CERAMIC_BORDER;
        const borderW = o.borderW ?? (o.active ? 2.0 : 1.4);

        VfxDraw.withAlpha(g, 0.13, () => {
            g.drawPath(bx, by + 3, roundRectPath(sw, sh, o.r), { fillStyle: CERAMIC_INK });
        });
        VfxDraw.withAlpha(g, o.alpha ?? 0.92, () => {
            g.drawPath(bx, by, roundRectPath(sw, sh, o.r), { fillStyle: o.fill ?? CERAMIC_WHITE }, { strokeStyle: border, lineWidth: borderW });
        });
        return { cx: bx + sw * 0.5, cy: by + sh * 0.5, x: bx, y: by, w: sw, h: sh, scale };
    }

    private _drawCeramicKeycap(g: Laya.Graphics, cx: number, cy: number, label: string): void {
        const w = Math.max(15, label.length * 6.5 + 8);
        const h = 15;
        VfxDraw.withAlpha(g, 0.94, () => {
            g.drawPath(cx - w * 0.5, cy - h * 0.5, roundRectPath(w, h, h * 0.5), { fillStyle: '#F6F3FF' }, { strokeStyle: CERAMIC_BORDER, lineWidth: 1.0 });
        });
        VfxDraw.drawText(g, label, cx, cy - 5, 'bold 10px PingFang SC', CERAMIC_MUTED, 'transparent', 0);
    }

    private _drawCeramicTooltip(g: Laya.Graphics, cx: number, anchorY: number, label: string, placeBelow = false): void {
        let charUnits = 0;
        for (let i = 0; i < label.length; i++) {
            charUnits += label.charCodeAt(i) > 255 ? 1.0 : 0.6;
        }
        const w = Math.max(46, Math.round(charUnits * 14 + 22));
        const h = 26;
        const x = Math.max(10, Math.min(W - w - 10, cx - w * 0.5));
        const y = placeBelow ? anchorY + 6 : anchorY - h - 6;
        VfxDraw.withAlpha(g, 0.12, () => {
            g.drawPath(x, y + 2.5, roundRectPath(w, h, h * 0.5), { fillStyle: CERAMIC_INK });
        });
        VfxDraw.withAlpha(g, 0.96, () => {
            g.drawPath(x, y, roundRectPath(w, h, h * 0.5), { fillStyle: CERAMIC_WHITE }, { strokeStyle: CERAMIC_BORDER, lineWidth: 1.3 });
        });
        VfxDraw.drawText(g, label, x + w * 0.5, y + 6, 'bold 12px PingFang SC', CERAMIC_INK, 'transparent', 0);
    }

    private _drawWatercolorInkBar(
        g: Laya.Graphics,
        x: number,
        y: number,
        w: number,
        h: number,
        ratio: number,
        trailRatio: number,
        fillCol: string,
        parRatio: number,
        lowPulse: number,
        refundRatio = 0
    ): void {
        const r = h * 0.5;
        const val = Math.max(0, Math.min(1, ratio));
        const trail = Math.max(val, Math.min(1, trailRatio));
        const refund = Math.max(val, Math.min(1, refundRatio));

        VfxDraw.withAlpha(g, 0.85, () => {
            g.drawPath(x, y, roundRectPath(w, h, r), { fillStyle: '#EDE9FE' });
        });
        if (refund > val + 0.008) {
            const rw = Math.max(h * 0.75, w * refund);
            const rPulse = 0.55 + Math.sin(this._time * 10) * 0.25;
            VfxDraw.withAlpha(g, rPulse, () => {
                g.drawPath(x, y, roundRectPath(rw, h, r), { fillStyle: '#6EE7B7' });
            });
        }
        if (trail > 0.015) {
            const tw = Math.max(h * 0.75, w * trail);
            VfxDraw.withAlpha(g, 0.72, () => {
                g.drawPath(x, y, roundRectPath(tw, h, r), { fillStyle: '#FDE68A' });
            });
        }
        if (val > 0.015) {
            const fw = Math.max(h * 0.75, w * val);
            g.drawPath(x, y, roundRectPath(fw, h, r), { fillStyle: fillCol });
            VfxDraw.withAlpha(g, 0.36, () => {
                g.drawPath(x + 3, y + 1.5, roundRectPath(Math.max(4, fw - 6), Math.max(2, h * 0.32), r * 0.45), { fillStyle: CERAMIC_WHITE });
            });
        }
        if (lowPulse > 0.02) {
            VfxDraw.withAlpha(g, lowPulse * 0.36, () => {
                g.drawPath(x, y, roundRectPath(w, h, r), { fillStyle: CERAMIC_CORAL });
            });
        }
        g.drawPath(x, y, roundRectPath(w, h, r), undefined, { strokeStyle: CERAMIC_BORDER, lineWidth: 1.2 });

        // Delicate golden PAR tick mark + mini crown pip!
        if (parRatio > 0.05 && parRatio < 0.95) {
            const px = x + w * parRatio;
            const atPar = val >= parRatio;
            const tickCol = atPar ? '#D97706' : CERAMIC_BORDER;
            g.drawLine(px, y - 2, px, y + h + 2, tickCol, 1.8);
            // Crisp mini crown pip perched neatly on top of the PAR notch
            const cy = y - 5.5;
            const cw = 4.6;
            const ch = 3.2;
            const crownPts = [
                px - cw, cy + ch,
                px - cw * 1.08, cy - ch * 0.65,
                px - cw * 0.4, cy + ch * 0.15,
                px, cy - ch * 1.15,
                px + cw * 0.4, cy + ch * 0.15,
                px + cw * 1.08, cy - ch * 0.65,
                px + cw, cy + ch,
            ];
            VfxDraw.withAlpha(g, atPar ? 0.98 : 0.42, () => {
                g.drawPoly(0, 0, crownPts, atPar ? '#FACC15' : '#CBD5E1', atPar ? '#B45309' : CERAMIC_MUTED, 0.9);
            });
        }
    }

    /** Crisp vector Sun Emblem replacing raw Unicode '☀' across Daily HUD, Menu & Result modals! */
    private _drawSunEmblem(g: Laya.Graphics, cx: number, cy: number, r: number, done = false): void {
        const rayCol = done ? '#10B981' : '#F59E0B';
        const coreCol = done ? '#A7F3D0' : '#FDE047';
        const rimCol = done ? '#047857' : '#B45309';
        const rot = this._time * 0.35;
        for (let i = 0; i < 8; i++) {
            const a = rot + (i * Math.PI) / 4;
            g.drawLine(
                cx + Math.cos(a) * r * 0.78,
                cy + Math.sin(a) * r * 0.78,
                cx + Math.cos(a) * r * 1.18,
                cy + Math.sin(a) * r * 1.18,
                rayCol,
                Math.max(1.6, r * 0.22)
            );
        }
        g.drawCircle(cx, cy, r * 0.58, coreCol, rimCol, Math.max(1.2, r * 0.16));
        g.drawCircle(cx - r * 0.16, cy - r * 0.16, Math.max(1.0, r * 0.18), '#FFFFFF');
    }

    /** Crisp mini pastel gravity planet + orbital dashed ring badge for Level 5 tile! */
    private _drawMiniGravityIcon(g: Laya.Graphics, cx: number, cy: number, r: number): void {
        const orbitR = r * 1.12;
        const dashes = 6;
        const stepA = (Math.PI * 2) / dashes;
        VfxDraw.withAlpha(g, 0.72, () => {
            for (let i = 0; i < dashes; i++) {
                const a0 = i * stepA - 0.3;
                const a1 = a0 + stepA * 0.48;
                g.drawLine(
                    cx + Math.cos(a0) * orbitR,
                    cy + Math.sin(a0) * orbitR,
                    cx + Math.cos(a1) * orbitR,
                    cy + Math.sin(a1) * orbitR,
                    '#0284C7',
                    1.5
                );
            }
        });
        g.drawCircle(cx, cy, r * 0.66, '#A5F3FC', '#0284C7', 1.4);
        g.drawCircle(cx - r * 0.22, cy - r * 0.22, Math.max(1.2, r * 0.18), '#FFFFFF');
        g.drawCircle(cx + orbitR * 0.78, cy - orbitR * 0.56, 2.0, '#6366F1', '#FFFFFF', 0.8);
    }

    /** Crisp mini patrolling amethyst crystal + vertical coral rail badge for Level 9 tile! */
    private _drawMiniPatrolCrystalIcon(g: Laya.Graphics, cx: number, cy: number, r: number): void {
        const railH = r * 1.15;
        VfxDraw.withAlpha(g, 0.72, () => {
            g.drawLine(cx, cy - railH, cx, cy + railH, '#F43F5E', 1.6);
        });
        g.drawCircle(cx, cy - railH, 2.0, CERAMIC_CORAL, CERAMIC_INK, 0.8);
        g.drawCircle(cx, cy + railH, 2.0, CERAMIC_CORAL, CERAMIC_INK, 0.8);
        const cw = r * 0.64;
        const ch = r * 0.78;
        g.drawPoly(0, 0, [cx, cy - ch, cx + cw, cy, cx, cy + ch, cx - cw, cy], '#C084FC', CERAMIC_INK, 1.3);
        g.drawPoly(
            0,
            0,
            [cx, cy - ch * 0.55, cx + cw * 0.45, cy - ch * 0.05, cx, cy + ch * 0.12, cx - cw * 0.35, cy - ch * 0.05],
            '#F3E8FF'
        );
    }

    /** Feather-light frosted ceramic stage toast sliding smoothly below the Ink Capsule (offsets down if a top tooltip is hovered!). */
    private _drawStageToast(g: Laya.Graphics, yExtraOffset = 0): void {
        const toast = this._stageToast;
        if (!toast || toast.life <= 0) return;
        const age = toast.maxLife - toast.life;
        const inT = Math.min(1, age / 0.24);
        const outT = Math.min(1, toast.life / 0.38);
        const alpha = Math.min(inT, outT);
        if (alpha <= 0.01) return;

        const slideInY = -(1 - easeOutCubic(inT)) * 14;
        const floatOutY = -(1 - outT) * 7;
        const y = STAGE_TOAST_Y + yExtraOffset + slideInY + floatOutY;

        let charUnits = 0;
        for (let i = 0; i < toast.text.length; i++) {
            charUnits += toast.text.charCodeAt(i) > 255 ? 1.0 : 0.58;
        }
        const h = 30;
        const w = Math.max(152, Math.round(charUnits * 13.5 + 34));
        const x = W * 0.5 - w * 0.5;

        VfxDraw.withAlpha(g, alpha, () => {
            this._drawCeramicCapsule(g, x, y, w, h, {
                fill: toast.fill,
                alpha: 0.94,
                border: toast.accent,
                borderW: toast.isMaster ? 1.8 : 1.5,
                shadowY: 3,
            });
            VfxDraw.drawText(
                g,
                toast.text,
                W * 0.5,
                y + 8,
                'bold 13px PingFang SC',
                toast.isMaster ? '#B45309' : CERAMIC_INK,
                'transparent',
                0
            );
        });
    }

    private _drawActiveBrushIcon(g: Laya.Graphics, cx: number, cy: number, r: number): void {
        if (this._model.inkKind === 'bounce') UiIcons.drawBounceBrush(g, cx, cy, r, INK_COLORS.bounce);
        else if (this._model.inkKind === 'boost') UiIcons.drawBoostBrush(g, cx, cy, r, INK_COLORS.boost);
        else UiIcons.drawBridgeBrush(g, cx, cy, r, INK_COLORS.normal);
    }

    private _getStageLabel(): string {
        if (this._model.playMode === 'endless') return `∞${this._model.endlessStage}`;
        if (this._model.playMode === 'daily') return '每日';
        return `${this._model.spec.id}/${ORBIT_LEVELS.length}`;
    }

    private _drawHud(g: Laya.Graphics): void {
        const sp = this._model.spec;
        const rawCollected = this._model.getCollectedStarCount();
        // Sync 0-star Win HUD with Result Card (winning always guarantees >= 1 Clear Star!)
        const collected = this._model.levelWon ? Math.max(1, rawCollected) : rawCollected;
        const predictedStars = !this._model.simulating && !this._model.levelWon ? this._previewData.starHits.length : 0;
        const inkRatio = this._model.getRemainingInk() / Math.max(1, sp.inkBudget);
        const hoveredEraseStroke = this._eraseHoverIdx >= 0 ? this._model.strokes[this._eraseHoverIdx] : undefined;
        const refundRatio = hoveredEraseStroke
            ? Math.min(1, inkRatio + hoveredEraseStroke.cost / Math.max(1, sp.inkBudget))
            : 0;
        const parRatio = this._model.getParInkRatio();
        const brushColor = INK_COLORS[this._model.inkKind];
        const lowInkPulse = inkRatio < 0.18 ? 0.5 + Math.sin(this._time * 12) * 0.5 : 0;

        // ===== 1. Top-Left: Single Frosted-White Level + 3 Floating PNG Stars Capsule =====
        const gridSp = this._ui.getSpring('grid_btn');
        this._drawCeramicCapsule(g, TOP_LEFT_X, TOP_LEFT_Y, TOP_LEFT_W, TOP_LEFT_H, {
            border: gridSp.hoverT > 0.15 ? '#A78BFA' : CERAMIC_BORDER,
        });
        if (gridSp.hoverT > 0.05) {
            VfxDraw.withAlpha(g, 0.35 * gridSp.hoverT, () => {
                g.drawPath(TOP_LEFT_X + 3, TOP_LEFT_Y + 3, roundRectPath(TOP_GRID_HIT_W - 6, TOP_LEFT_H - 6, (TOP_LEFT_H - 6) * 0.5), {
                    fillStyle: '#EDE9FE',
                });
            });
        }
        const gridScale = 1 + gridSp.hoverT * 0.08 - gridSp.pressT * 0.08 + Math.sin(gridSp.popT * Math.PI) * 0.1;
        UiIcons.drawGrid(g, TOP_LEFT_X + 24, TOP_CY, 10.5 * gridScale, CERAMIC_INK);
        // Unified PAR Crown slot across Campaign, Endless & Daily!
        if (this._isStageParEarned()) {
            const crownPop = 1 + Math.sin(this._parCrownPop * Math.PI) * 0.44;
            UiIcons.drawCrown(g, TOP_LEFT_X + 54, TOP_CY, 9.5 * crownPop, '#FACC15', CERAMIC_INK);
        } else {
            // Subtle dimmed PAR crown silhouette (alpha: 0.25) when PAR mastery is unearned on this stage
            if (!UiIcons.drawIcon(g, 'crown', TOP_LEFT_X + 54, TOP_CY, 9.5 * 2.25, 0.25, 0, '#64748B')) {
                VfxDraw.withAlpha(g, 0.25, () => {
                    UiIcons.drawCrown(g, TOP_LEFT_X + 54, TOP_CY, 9.5, '#94A3B8', CERAMIC_INK);
                });
            }
        }
        if (this._model.playMode === 'daily') {
            const dailyDoneNow = this._model.isDailyCompleted(this._model.dailyDateKey || this._getCachedDailySeed().dateKey);
            this._drawSunEmblem(g, TOP_LEFT_X + 83, TOP_CY, 7.6, dailyDoneNow);
            VfxDraw.drawText(
                g,
                '每日',
                TOP_LEFT_X + 111,
                TOP_CY - 8,
                'bold 14px PingFang SC',
                dailyDoneNow ? '#059669' : '#B45309',
                'transparent',
                0
            );
        } else {
            VfxDraw.drawText(
                g,
                this._getStageLabel(),
                TOP_LEFT_X + 98,
                TOP_CY - 8,
                'bold 15px PingFang SC',
                this._model.playMode === 'endless' ? '#6D28D9' : CERAMIC_INK,
                'transparent',
                0
            );
        }
        // Delicate lavender separator
        VfxDraw.withAlpha(g, 0.65, () => {
            g.drawLine(TOP_LEFT_X + 134, TOP_LEFT_Y + 9, TOP_LEFT_X + 134, TOP_LEFT_Y + TOP_LEFT_H - 9, CERAMIC_BORDER, 1.2);
        });
        // 3 Floating PNG Star Icons (+ gentle emerald-gold preview ring sync while editing!)
        for (let i = 0; i < 3; i++) {
            const sx = TOP_LEFT_X + 162 + i * 34;
            const pop = 1 + Math.sin(this._starPopAnim[i] * Math.PI) * 0.36;
            if (i >= collected && i < predictedStars) {
                const pPulse = 0.52 + Math.sin(this._time * 6 + i * 0.9) * 0.26;
                VfxDraw.withAlpha(g, pPulse, () => {
                    g.drawCircle(sx, TOP_CY, 13.5, undefined, '#10B981', 1.7);
                });
            }
            UiIcons.drawStar(g, sx, TOP_CY, 11.5 * pop, i < collected, CERAMIC_INK, '#FDE047');
        }

        // ===== 1b. Clean Interactive Tier / Daily Difficulty Badge (Endless & Daily Modes!) =====
        const tierBadgeW = this._getTierBadgeWidth();
        if (tierBadgeW > 0 && this._activeDiff) {
            const accent = this._activeDiff.color;
            const isDaily = this._model.playMode === 'daily';
            const tbSp = this._ui.getSpring('tier_badge');
            const tbLiftY = -tbSp.hoverT * 1.8 + tbSp.pressT * 1.5;
            const tbY = TIER_BADGE_Y + tbLiftY;
            this._drawCeramicCapsule(g, TIER_BADGE_X, tbY, tierBadgeW, TIER_BADGE_H, {
                fill: isDaily ? '#FFFBEB' : this._activeDiff.isMasterTrial ? '#FEFCE8' : CERAMIC_WHITE,
                alpha: 0.9 + tbSp.hoverT * 0.08,
                border: accent,
                borderW: tbSp.hoverT > 0.15 ? 2.0 : 1.5,
                shadowY: 2.5,
            });
            const guideStatus = this._model.getGuideLineStatus();
            const guideShort = guideStatus.mode === 'full' ? '辅助' : guideStatus.mode === 'short' ? '短辅' : '无辅';
            const badgeText = isDaily
                ? `${this._activeDailyInfo?.weekdayLabel ?? '每日'}·无辅`
                : this._activeDiff.isMasterTrial
                  ? `T${this._activeDiff.tier}★·${guideShort}`
                  : `T${this._activeDiff.tier}·${guideShort}`;
            VfxDraw.drawText(
                g,
                badgeText,
                TIER_BADGE_X + tierBadgeW * 0.5,
                tbY + 8,
                'bold 12px PingFang SC',
                accent,
                'transparent',
                0
            );
        }

        // ===== 2. Top-Center: Slender Frosted-White Watercolor Ink Capsule (with gentle empty-ink wiggle!) =====
        const inkWiggleX = this._inkPillWiggle > 0 ? Math.sin(this._inkPillWiggle * 36) * 4.5 * this._inkPillWiggle : 0;
        const inkX = INK_PILL_X + inkWiggleX;
        this._drawCeramicCapsule(g, inkX, INK_PILL_Y, INK_PILL_W, INK_PILL_H, {
            border: this._inkPillWiggle > 0.1 || inkRatio < 0.18 ? CERAMIC_CORAL : CERAMIC_BORDER,
        });
        this._drawActiveBrushIcon(g, inkX + 24, TOP_CY, 11);
        this._drawWatercolorInkBar(
            g,
            inkX + 44,
            TOP_CY - 6,
            144,
            12,
            inkRatio,
            this._inkTrail,
            brushColor,
            parRatio,
            lowInkPulse,
            refundRatio
        );
        // Semantic Ink % Color: Gold >= parRatio, Calm Indigo 0.18..parRatio, Coral ONLY below 0.18 low-ink warning!
        const inkPctColor = inkRatio >= parRatio ? '#D97706' : inkRatio >= 0.18 ? CERAMIC_INK : CERAMIC_CORAL;
        VfxDraw.drawText(
            g,
            `${Math.round(inkRatio * 100)}%`,
            inkX + 216,
            TOP_CY - 7,
            'bold 13px PingFang SC',
            inkPctColor,
            'transparent',
            0
        );

        // ===== 3. Top-Right: Floating Circular Frosted Buttons (Hint, Endless/Daily Toggle, Sound) =====
        if (this._model.solutionHint !== null) {
            const lit = this._model.hintRevealed;
            const hintBtn = this._drawCeramicCircleBtn(g, {
                cx: HINT_BTN_X,
                cy: HINT_BTN_Y,
                r: HINT_BTN_R,
                fill: lit ? '#FEFCE8' : CERAMIC_WHITE,
                border: lit ? CERAMIC_GOLD : CERAMIC_BORDER,
                active: lit,
                breathe: lit ? 0.5 + Math.sin(this._time * 5) * 0.5 : 0,
                spring: this._ui.getSpring('hint_btn'),
            });
            UiIcons.drawBulb(g, hintBtn.cx, hintBtn.cy, 10.5 * hintBtn.scale, lit);
            this._drawCeramicKeycap(g, hintBtn.cx - 13, hintBtn.cy + 13, 'H');
        }

        // Compact Endless / Daily Mode Toggle Capsule
        const endlessActive = this._model.playMode === 'endless';
        const dailyActive = this._model.playMode === 'daily';
        const dailyDone = this._model.isDailyCompleted(this._getCachedDailySeed().dateKey);
        this._drawCeramicCapsule(g, MODE_PILL_X, MODE_PILL_Y, MODE_PILL_W, MODE_PILL_H, {
            border: endlessActive ? (this._activeDiff?.color ?? '#818CF8') : dailyActive ? CERAMIC_GOLD : CERAMIC_BORDER,
        });
        const endSp = this._ui.getSpring('mode_endless');
        const endCx = MODE_PILL_X + MODE_PILL_W * 0.25;
        if (endlessActive || endSp.hoverT > 0.1) {
            VfxDraw.withAlpha(g, endlessActive ? 0.9 : 0.45 * endSp.hoverT, () => {
                g.drawCircle(endCx, TOP_CY, 15, '#EDE9FE', endlessActive ? '#818CF8' : undefined, endlessActive ? 1.4 : 0);
            });
        }
        UiIcons.drawPortalIcon(g, endCx, TOP_CY, 10.5 * (1 + endSp.hoverT * 0.08), this._activeDiff?.color ?? '#8B5CF6');

        VfxDraw.withAlpha(g, 0.65, () => {
            g.drawLine(MODE_PILL_X + MODE_PILL_W * 0.5, MODE_PILL_Y + 8, MODE_PILL_X + MODE_PILL_W * 0.5, MODE_PILL_Y + MODE_PILL_H - 8, CERAMIC_BORDER, 1.1);
        });

        const daySp = this._ui.getSpring('mode_daily');
        const dayCx = MODE_PILL_X + MODE_PILL_W * 0.75;
        if (dailyActive || daySp.hoverT > 0.1) {
            VfxDraw.withAlpha(g, dailyActive ? 0.92 : 0.45 * daySp.hoverT, () => {
                g.drawCircle(dayCx, TOP_CY, 15, '#FEF9C3', dailyActive ? CERAMIC_GOLD : undefined, dailyActive ? 1.4 : 0);
            });
        }
        UiIcons.drawClock(g, dayCx, TOP_CY, 10.5 * (1 + daySp.hoverT * 0.08), CERAMIC_INK);
        if (dailyDone) {
            g.drawCircle(dayCx + 10, TOP_CY - 9, 3.6, CERAMIC_MINT, CERAMIC_WHITE, 1.2);
        }

        const sndBtn = this._drawCeramicCircleBtn(g, {
            cx: SOUND_BTN_X,
            cy: SOUND_BTN_Y,
            r: SOUND_BTN_R,
            spring: this._ui.getSpring('sound_btn'),
        });
        UiIcons.drawSound(g, sndBtn.cx, sndBtn.cy, 10.5 * sndBtn.scale, this._sfx.muted, CERAMIC_INK);

        // ===== 4. Ultra-Compact Stalled Pill ([Space] + Reset Icon, Zero Sentence!) =====
        if (this._model.isStalled && !this._isAnyModalOpen() && !this._isShowingResult()) {
            const pulse = 0.8 + Math.sin(this._time * 5.5) * 0.2;
            VfxDraw.withAlpha(g, pulse, () => {
                this._drawCeramicCapsule(g, STALL_PILL_X, STALL_PILL_Y, STALL_PILL_W, STALL_PILL_H, {
                    fill: '#FFFBEB',
                    alpha: 0.94,
                    border: CERAMIC_GOLD,
                });
                this._drawCeramicKeycap(g, STALL_PILL_X + 34, STALL_PILL_Y + STALL_PILL_H * 0.5, 'Space');
                UiIcons.drawReset(g, STALL_PILL_X + 82, STALL_PILL_Y + STALL_PILL_H * 0.5, 9.5, CERAMIC_INK);
            });
        }

        // ===== 4b. Auto-Fading 1-Line Ceramic Onboarding Hint Ribbon (disappears on first draw/launch!) =====
        if (
            (this._model.playMode === 'campaign' || (this._model.playMode === 'endless' && this._model.endlessStage <= 6)) &&
            !this._hintRibbonDismissed &&
            !this._isShowcaseMode &&
            !this._model.simulating &&
            !this._model.levelWon &&
            !this._model.levelFailed &&
            !this._isAnyModalOpen() &&
            this._model.strokes.length === 0 &&
            sp.hint
        ) {
            let hUnits = 0;
            for (let i = 0; i < sp.hint.length; i++) hUnits += sp.hint.charCodeAt(i) > 255 ? 1.0 : 0.56;
            const hw = Math.min(W - 80, Math.max(220, Math.round(hUnits * 12.2 + 34)));
            const hh = 28;
            const hx = W * 0.5 - hw * 0.5;
            const hy = DOCK_PILL_Y - 38;
            const hFloat = Math.sin(this._time * 2.4) * 1.5;
            VfxDraw.withAlpha(g, 0.92, () => {
                this._drawCeramicCapsule(g, hx, hy + hFloat, hw, hh, {
                    fill: '#FFFDF7',
                    alpha: 0.92,
                    border: '#C4B5FD',
                    borderW: 1.3,
                    shadowY: 2,
                });
                VfxDraw.drawText(g, sp.hint, W * 0.5, hy + hFloat + 7, 'bold 12px PingFang SC', CERAMIC_INK, 'transparent', 0);
            });
        }

        // ===== 5. Bottom-Center: Floating 7-Slot Artist Palette Pill + Clean Circular Play/Stop Button =====
        this._drawCeramicCapsule(g, DOCK_PILL_X, DOCK_PILL_Y, DOCK_PILL_W, DOCK_PILL_H, {
            alpha: 0.88,
            shadowY: 4,
        });

        const isDraw = this._model.tool === 'draw';
        const hasStrokes = this._model.strokes.length > 0;
        const canUndo = this._model.canUndo();
        const canRedo = this._model.canRedo();
        const tools = [
            {
                id: 'tool_0',
                key: '1',
                tip: '星桥 (按住Shift画直线)',
                fill: isDraw && this._model.inkKind === 'normal' ? '#EEF2FF' : CERAMIC_WHITE,
                border: isDraw && this._model.inkKind === 'normal' ? '#818CF8' : CERAMIC_BORDER,
                active: isDraw && this._model.inkKind === 'normal',
                disabled: false,
            },
            {
                id: 'tool_1',
                key: '2',
                tip: '弹力粉垫',
                fill: isDraw && this._model.inkKind === 'bounce' ? '#FDF2F8' : CERAMIC_WHITE,
                border: isDraw && this._model.inkKind === 'bounce' ? CERAMIC_CORAL : CERAMIC_BORDER,
                active: isDraw && this._model.inkKind === 'bounce',
                disabled: false,
            },
            {
                id: 'tool_2',
                key: '3',
                tip: '薄荷加速道',
                fill: isDraw && this._model.inkKind === 'boost' ? '#ECFDF5' : CERAMIC_WHITE,
                border: isDraw && this._model.inkKind === 'boost' ? CERAMIC_MINT : CERAMIC_BORDER,
                active: isDraw && this._model.inkKind === 'boost',
                disabled: false,
            },
            {
                id: 'tool_3',
                key: 'E',
                tip: '橡皮擦 (右键速擦)',
                fill: this._model.tool === 'erase' ? '#FFF1F2' : CERAMIC_WHITE,
                border: this._model.tool === 'erase' ? CERAMIC_CORAL : CERAMIC_BORDER,
                active: this._model.tool === 'erase',
                disabled: false,
            },
            {
                id: 'tool_4',
                key: 'Z',
                tip: '撤销',
                fill: CERAMIC_WHITE,
                border: CERAMIC_BORDER,
                active: false,
                disabled: !canUndo,
            },
            {
                id: 'tool_5',
                key: 'Y',
                tip: '重做',
                fill: CERAMIC_WHITE,
                border: CERAMIC_BORDER,
                active: false,
                disabled: !canRedo,
            },
            {
                id: 'tool_6',
                key: 'R',
                tip: '清空',
                fill: CERAMIC_WHITE,
                border: CERAMIC_BORDER,
                active: false,
                disabled: !(hasStrokes || this._model.simulating || this._model.ghostTrail.length > 0),
            },
        ];

        for (let i = 0; i < tools.length; i++) {
            const t = tools[i];
            const cx = DOCK_BTN_X0 + i * DOCK_BTN_STEP;
            const btn = this._drawCeramicCircleBtn(g, {
                cx,
                cy: DOCK_CY,
                r: DOCK_BTN_R,
                fill: t.fill,
                border: t.border,
                active: t.active,
                disabled: t.disabled,
                spring: this._ui.getSpring(t.id),
            });

            const ir = 13.0 * btn.scale;
            if (i === 0) UiIcons.drawBridgeBrush(g, btn.cx, btn.cy, ir, INK_COLORS.normal);
            else if (i === 1) UiIcons.drawBounceBrush(g, btn.cx, btn.cy, ir, INK_COLORS.bounce);
            else if (i === 2) UiIcons.drawBoostBrush(g, btn.cx, btn.cy, ir, INK_COLORS.boost);
            else if (i === 3) UiIcons.drawEraser(g, btn.cx, btn.cy, ir);
            else if (i === 4) UiIcons.drawUndo(g, btn.cx, btn.cy, ir * 0.9, CERAMIC_SKY);
            else if (i === 5) {
                g.save();
                g.translate(btn.cx, btn.cy);
                g.scale(-1, 1);
                UiIcons.drawUndo(g, 0, 0, ir * 0.9, CERAMIC_MINT);
                g.restore();
            } else UiIcons.drawTrash(g, btn.cx, btn.cy, ir * 0.9, CERAMIC_CORAL);

            this._drawCeramicKeycap(g, btn.cx - 14.5 * btn.scale, btn.cy - 14.5 * btn.scale, t.key);

            if (this._ui.hoverId === t.id && !this._isAnyModalOpen() && !this._isShowingResult()) {
                this._drawCeramicTooltip(g, btn.cx, DOCK_PILL_Y - 4, t.tip, false);
            }
        }

        // Clean Circular Play / Stop Button Beside Palette Pill
        const isActiveRun = this._model.simulating || this._launchWindupActive;
        const winReady = !isActiveRun && this._previewData.willWin;
        const playBtn = this._drawCeramicCircleBtn(g, {
            cx: PLAY_BTN_X,
            cy: PLAY_BTN_Y,
            r: PLAY_BTN_R,
            fill: isActiveRun ? '#FFF1F2' : winReady ? '#ECFDF5' : CERAMIC_WHITE,
            alpha: 0.94,
            border: isActiveRun ? CERAMIC_CORAL : CERAMIC_MINT,
            borderW: winReady ? 2.4 : 1.8,
            breathe: !isActiveRun ? 0.5 + Math.sin(this._time * (winReady ? 5.2 : 3.6)) * 0.5 : 0,
            spring: this._ui.getSpring('play_btn'),
        });
        if (isActiveRun) {
            UiIcons.drawStop(g, playBtn.cx, playBtn.cy, 15.5 * playBtn.scale, CERAMIC_CORAL);
        } else {
            UiIcons.drawPlay(g, playBtn.cx + 2, playBtn.cy, 16.5 * playBtn.scale, CERAMIC_MINT, CERAMIC_INK);
        }
        this._drawCeramicKeycap(g, playBtn.cx, playBtn.cy + PLAY_BTN_R * playBtn.scale - 1, 'Space');

        // Feather-light ceramic stage toast below the Ink Capsule (shifts cleanly below top-bar hover tooltips!)
        const topHovered =
            this._ui.hoverId === 'grid_btn' ||
            this._ui.hoverId === 'tier_badge' ||
            this._ui.hoverId === 'hint_btn' ||
            this._ui.hoverId === 'mode_endless' ||
            this._ui.hoverId === 'mode_daily' ||
            this._ui.hoverId === 'sound_btn';
        if (!this._isAnyModalOpen() && !this._isShowingResult()) {
            this._drawStageToast(g, topHovered ? 30 : 0);
        }

        // Hover-only ultra-short tooltips
        if (!this._isAnyModalOpen() && !this._isShowingResult()) {
            const topTipY = TOP_LEFT_Y + TOP_LEFT_H + 2;
            if (this._ui.hoverId === 'grid_btn') this._drawCeramicTooltip(g, TOP_LEFT_X + TOP_GRID_HIT_W * 0.5, topTipY, '菜单/退出', true);
            if (this._ui.hoverId === 'tier_badge' && this._activeDiff && tierBadgeW > 0) {
                const tbCx = TIER_BADGE_X + tierBadgeW * 0.5;
                if (this._model.playMode === 'daily') {
                    const dailyInfo = this._activeDailyInfo ?? this._getCachedDailySeed();
                    const done = this._model.isDailyCompleted(dailyInfo.dateKey);
                    this._drawCeramicTooltip(g, tbCx, topTipY, `${dailyInfo.dateKey} · 无辅助线 · ${done ? '已通关' : '待挑战'}`, true);
                } else {
                    const gInfo = this._model.getGuideLineStatus();
                    this._drawCeramicTooltip(
                        g,
                        tbCx,
                        topTipY,
                        `${this._activeDiff.label} · ${gInfo.label} · 最高 ∞${this._model.bestEndlessStage}`,
                        true
                    );
                }
            }
            if (this._ui.hoverId === 'hint_btn') this._drawCeramicTooltip(g, HINT_BTN_X, topTipY, '提示', true);
            if (this._ui.hoverId === 'mode_endless') this._drawCeramicTooltip(g, endCx, topTipY, endlessActive ? '存档/退出' : '无尽主线', true);
            if (this._ui.hoverId === 'mode_daily') this._drawCeramicTooltip(g, dayCx, topTipY, dailyActive ? '回无尽' : '每日神图', true);
            if (this._ui.hoverId === 'sound_btn') this._drawCeramicTooltip(g, SOUND_BTN_X, topTipY, this._sfx.muted ? '开音' : '静音', true);
            if (this._ui.hoverId === 'play_btn') this._drawCeramicTooltip(g, PLAY_BTN_X, DOCK_PILL_Y - 4, isActiveRun ? '停止' : '出发', false);
        }
    }

    /** Crisp mini padlock emblem for locked chapters & stages! */
    private _drawMiniPadlockIcon(g: Laya.Graphics, cx: number, cy: number, r: number, color = '#94A3B8'): void {
        const bw = r * 1.48;
        const bh = r * 1.15;
        // Shackle arch
        g.drawLines(
            0,
            0,
            [
                cx - bw * 0.3,
                cy - bh * 0.1,
                cx - bw * 0.3,
                cy - bh * 0.62,
                cx - bw * 0.18,
                cy - bh * 0.85,
                cx + bw * 0.18,
                cy - bh * 0.85,
                cx + bw * 0.3,
                cy - bh * 0.62,
                cx + bw * 0.3,
                cy - bh * 0.1,
            ],
            color,
            Math.max(1.8, r * 0.24)
        );
        // Lock body
        g.drawPath(cx - bw * 0.5, cy - bh * 0.15, roundRectPath(bw, bh, Math.max(2.5, r * 0.3)), {
            fillStyle: '#CBD5E1',
            strokeStyle: color,
            lineWidth: Math.max(1.3, r * 0.16),
        });
        g.drawCircle(cx, cy + bh * 0.32, Math.max(1.3, r * 0.18), '#64748B');
    }

    /** Extracts clean compact title for any of the 60 campaign levels! */
    private _getShortStageTitle(idx: number): string {
        if (idx < LEVEL_SHORT_TITLES.length) return LEVEL_SHORT_TITLES[idx];
        const raw = ORBIT_LEVELS[idx]?.name ?? '';
        const dotIdx = raw.indexOf('·');
        let title = dotIdx >= 0 ? raw.slice(dotIdx + 1).trim() : raw;
        title = title.replace(/^★\s*/, '');
        const secondDot = title.indexOf('·');
        if (secondDot >= 0) title = title.slice(secondDot + 1).trim();
        return title.length > 7 ? title.slice(0, 7) : title;
    }

    private _drawLevelMenu(g: Laya.Graphics): void {
        const s = easeOutBack(this._menuAnim);
        VfxDraw.withAlpha(g, 0.36 * Math.min(1, this._menuAnim * 2), () => g.drawRect(0, 0, W, H, '#2E265B'));

        g.save();
        g.translate(W * 0.5 * (1 - s), H * 0.5 * (1 - s));
        g.scale(s, s);

        const activeChapter = ORBIT_CHAPTERS[this._menuChapterTab] ?? ORBIT_CHAPTERS[0];
        const chStats = this._model.getChapterStars(activeChapter.id);

        // Single Feather-Light Frosted Ceramic Card
        this._drawCeramicCard(g, MENU_X, MENU_Y, MENU_W, MENU_H, 26);

        // ===== Header Row: [无尽主线] | [60关剧情] | Status/Stars | [每日神图] | [Close] =====
        const isEndlessView = this._menuView === 'endless';
        const endBtn = this._drawCeramicRectBtn(g, {
            x: MENU_ENDLESS_X,
            y: MENU_ENDLESS_Y,
            w: MENU_ENDLESS_W,
            h: MENU_ENDLESS_H,
            r: MENU_ENDLESS_H * 0.5,
            fill: isEndlessView ? '#EDE9FE' : '#F8F6FF',
            border: isEndlessView ? '#8B5CF6' : CERAMIC_BORDER,
            borderW: isEndlessView ? 2.0 : 1.3,
            active: isEndlessView,
            spring: this._ui.getSpring('menu_endless'),
        });
        UiIcons.drawPortalIcon(g, endBtn.x + 24, endBtn.cy, 10.5 * endBtn.scale, '#8B5CF6');
        VfxDraw.drawText(
            g,
            '无尽主线',
            endBtn.cx + 12,
            endBtn.cy - 8,
            'bold 14px PingFang SC',
            isEndlessView ? '#5B21B6' : CERAMIC_MUTED,
            'transparent',
            0
        );

        const campBtn = this._drawCeramicRectBtn(g, {
            x: MENU_CAMP_TAB_X,
            y: MENU_CAMP_TAB_Y,
            w: MENU_CAMP_TAB_W,
            h: MENU_CAMP_TAB_H,
            r: MENU_CAMP_TAB_H * 0.5,
            fill: !isEndlessView ? '#FEF9C3' : '#F8FAFC',
            border: !isEndlessView ? CERAMIC_GOLD : CERAMIC_BORDER,
            borderW: !isEndlessView ? 2.0 : 1.3,
            active: !isEndlessView,
            spring: this._ui.getSpring('menu_campaign_tab'),
        });
        UiIcons.drawStar(g, campBtn.x + 24, campBtn.cy, 9.5 * campBtn.scale, true, CERAMIC_INK, '#FACC15');
        VfxDraw.drawText(
            g,
            '60关剧情',
            campBtn.cx + 12,
            campBtn.cy - 8,
            'bold 14px PingFang SC',
            !isEndlessView ? '#B45309' : CERAMIC_MUTED,
            'transparent',
            0
        );

        const headerCy = MENU_ENDLESS_Y + MENU_ENDLESS_H * 0.5;
        const midInfoX = 684;
        if (isEndlessView) {
            this._drawCeramicCapsule(g, midInfoX - 118, MENU_ENDLESS_Y + 6, 236, 28, {
                fill: '#ECFDF5',
                alpha: 0.96,
                border: '#34D399',
                borderW: 1.3,
                shadowY: 1,
            });
            VfxDraw.drawText(
                g,
                '✓ 已自动存档 · 随时可安全退出',
                midInfoX,
                MENU_ENDLESS_Y + 13,
                'bold 12px PingFang SC',
                '#047857',
                'transparent',
                0
            );
        } else {
            const totalParCrowns = this._model.getTotalParCrowns();
            UiIcons.drawStar(g, midInfoX - 96, headerCy, 11.5, true, CERAMIC_INK, '#FACC15');
            VfxDraw.drawText(
                g,
                `${this._model.getTotalBestStars()}/${ORBIT_LEVELS.length * 3}`,
                midInfoX - 44,
                MENU_ENDLESS_Y + 11,
                'bold 16px PingFang SC',
                CERAMIC_INK,
                'transparent',
                0
            );
            VfxDraw.withAlpha(g, 0.55, () => {
                g.drawLine(midInfoX + 10, MENU_ENDLESS_Y + 10, midInfoX + 10, MENU_ENDLESS_Y + MENU_ENDLESS_H - 10, CERAMIC_BORDER, 1.3);
            });
            UiIcons.drawCrown(g, midInfoX + 34, headerCy, 10.8, '#F59E0B', CERAMIC_INK);
            VfxDraw.drawText(
                g,
                `${totalParCrowns}/${ORBIT_LEVELS.length}`,
                midInfoX + 76,
                MENU_ENDLESS_Y + 11,
                'bold 16px PingFang SC',
                totalParCrowns > 0 ? '#B45309' : CERAMIC_INK,
                'transparent',
                0
            );
        }

        const todayInfo = this._getCachedDailySeed();
        const dailyDone = this._model.isDailyCompleted(todayInfo.dateKey);
        const dailyActive = this._model.playMode === 'daily';
        const dailyBtn = this._drawCeramicRectBtn(g, {
            x: MENU_DAILY_X,
            y: MENU_DAILY_Y,
            w: MENU_DAILY_W,
            h: MENU_DAILY_H,
            r: MENU_DAILY_H * 0.5,
            fill: dailyDone ? '#ECFDF5' : dailyActive ? '#FEFCE8' : '#FFFDF5',
            border: dailyDone ? CERAMIC_MINT : dailyActive ? CERAMIC_GOLD : CERAMIC_BORDER,
            active: dailyActive,
            spring: this._ui.getSpring('menu_daily'),
        });
        this._drawSunEmblem(g, dailyBtn.x + 24 * dailyBtn.scale, dailyBtn.cy, 8.6 * dailyBtn.scale, dailyDone);
        VfxDraw.drawText(
            g,
            todayInfo.weekdayLabel,
            dailyDone ? dailyBtn.x + 62 * dailyBtn.scale : dailyBtn.cx + 12 * dailyBtn.scale,
            dailyBtn.cy - 8,
            'bold 15px PingFang SC',
            dailyDone ? '#047857' : '#B45309',
            'transparent',
            0
        );
        if (dailyDone) {
            const ckX = dailyBtn.x + dailyBtn.w - 22 * dailyBtn.scale;
            const ckY = dailyBtn.cy;
            const ckR = 8.5 * dailyBtn.scale;
            g.drawCircle(ckX, ckY, ckR, '#10B981', '#FFFFFF', 1.4);
            g.drawLines(
                0,
                0,
                [
                    ckX - 3.6 * dailyBtn.scale,
                    ckY + 0.3 * dailyBtn.scale,
                    ckX - 1.0 * dailyBtn.scale,
                    ckY + 3.0 * dailyBtn.scale,
                    ckX + 4.0 * dailyBtn.scale,
                    ckY - 2.8 * dailyBtn.scale,
                ],
                '#FFFFFF',
                2.1
            );
        }

        const closeBtn = this._drawCeramicCircleBtn(g, {
            cx: MENU_CLOSE_X,
            cy: MENU_CLOSE_Y,
            r: MENU_CLOSE_R,
            fill: '#FFF1F2',
            border: CERAMIC_CORAL,
            spring: this._ui.getSpring('menu_close'),
        });
        UiIcons.drawClose(g, closeBtn.cx, closeBtn.cy, 9.5 * closeBtn.scale, CERAMIC_CORAL);

        if (isEndlessView) {
            const curStage = Math.max(1, this._model.currentEndlessStage);
            const curDiff = computeOrbitDifficulty(curStage);
            const curGuide =
                curStage <= 3 ? '完整辅助线' : curStage <= 5 ? '短程辅助线' : '无辅助线（纯物理直觉）';

            // ===== Endless Main Journey Hero Card =====
            g.drawPath(HUB_HERO_X, HUB_HERO_Y, roundRectPath(HUB_HERO_W, HUB_HERO_H, 22), {
                fillStyle: '#F5F3FF',
                strokeStyle: '#C4B5FD',
                lineWidth: 1.6,
            });
            // Live Animated 星云小云团 Portrait
            const portCx = HUB_HERO_X + 68;
            const portCy = HUB_HERO_Y + HUB_HERO_H * 0.5;
            g.drawCircle(portCx, portCy, 44, '#FFFFFF', '#A78BFA', 2.0);
            this._drawStarSproutBuddy(
                g,
                portCx,
                portCy + 4 + Math.sin(this._time * 3.0) * 3.0,
                this._buddyRig,
                1.12,
                'excited_preview',
                false
            );

            // Center Journey Title & Sightline Rule
            const infoCx = HUB_HERO_X + 312;
            VfxDraw.drawText(
                g,
                `无尽星途 · 当前第 ∞${curStage} 关`,
                infoCx,
                HUB_HERO_Y + 24,
                'bold 22px PingFang SC',
                '#4C1D95',
                'transparent',
                0
            );
            VfxDraw.drawText(
                g,
                `T${curDiff.tier} ${TIER_NAMES[curDiff.tier]}  ·  ${curGuide}`,
                infoCx,
                HUB_HERO_Y + 60,
                'bold 13px PingFang SC',
                curStage >= 6 ? '#7C3AED' : '#0284C7',
                'transparent',
                0
            );
            VfxDraw.drawText(
                g,
                '前 5 关带辅助线上手 · 第 6 关起彻底关闭辅助线 · 无限全新关卡',
                infoCx,
                HUB_HERO_Y + 90,
                'bold 12px PingFang SC',
                CERAMIC_MUTED,
                'transparent',
                0
            );

            // Right 3 Lifetime Career Stat Pills
            const statCards = [
                { label: '最高纪录', val: `∞${Math.max(this._model.bestEndlessStage, curStage - 1)}`, col: '#6D28D9', fill: '#FFFFFF' },
                { label: '累计星数', val: `${this._model.endlessTotalStars}`, col: '#D97706', fill: '#FFFBEB' },
                { label: '精墨皇冠', val: `${this._model.endlessTotalCrowns}`, col: '#B45309', fill: '#FEFCE8' },
            ];
            for (let sc = 0; sc < statCards.length; sc++) {
                const sw = 88;
                const sh = 86;
                const sx = HUB_HERO_X + HUB_HERO_W - 22 - (3 - sc) * sw - (2 - sc) * 10;
                const sy = HUB_HERO_Y + 24;
                g.drawPath(sx, sy, roundRectPath(sw, sh, 16), {
                    fillStyle: statCards[sc].fill,
                    strokeStyle: CERAMIC_BORDER,
                    lineWidth: 1.3,
                });
                if (sc === 0) UiIcons.drawPortalIcon(g, sx + sw * 0.5, sy + 20, 8.5, '#8B5CF6');
                else if (sc === 1) UiIcons.drawStar(g, sx + sw * 0.5, sy + 20, 9.5, true, CERAMIC_INK, '#FACC15');
                else UiIcons.drawCrown(g, sx + sw * 0.5, sy + 20, 9.0, '#F59E0B', CERAMIC_INK);
                VfxDraw.drawText(g, statCards[sc].val, sx + sw * 0.5, sy + 36, 'bold 18px PingFang SC', statCards[sc].col, 'transparent', 0);
                VfxDraw.drawText(g, statCards[sc].label, sx + sw * 0.5, sy + 64, 'bold 11px PingFang SC', CERAMIC_MUTED, 'transparent', 0);
            }

            // ===== 3 Primary Action Buttons (Resume | Fresh Seed Restart | Save & Exit Anytime) =====
            const resBtn = this._drawCeramicRectBtn(g, {
                x: HUB_RESUME_X,
                y: HUB_ACT_Y,
                w: HUB_RESUME_W,
                h: HUB_ACT_H,
                r: HUB_ACT_H * 0.5,
                fill: '#ECFDF5',
                border: CERAMIC_MINT,
                borderW: 2.2,
                active: true,
                spring: this._ui.getSpring('endless_resume'),
            });
            UiIcons.drawPlay(g, resBtn.x + 36, resBtn.cy, 11 * resBtn.scale, CERAMIC_MINT, CERAMIC_INK);
            VfxDraw.drawText(
                g,
                `继续挑战第 ∞${curStage} 关`,
                resBtn.cx + 12,
                resBtn.cy - 9,
                'bold 16px PingFang SC',
                '#047857',
                'transparent',
                0
            );

            const newBtn = this._drawCeramicRectBtn(g, {
                x: HUB_NEWRUN_X,
                y: HUB_ACT_Y,
                w: HUB_NEWRUN_W,
                h: HUB_ACT_H,
                r: HUB_ACT_H * 0.5,
                fill: '#EEF2FF',
                border: '#818CF8',
                borderW: 1.6,
                spring: this._ui.getSpring('endless_newrun'),
            });
            UiIcons.drawReset(g, newBtn.x + 32, newBtn.cy, 10.5 * newBtn.scale, '#4F46E5');
            VfxDraw.drawText(
                g,
                '换新星图从 #1 重开',
                newBtn.cx + 12,
                newBtn.cy - 8,
                'bold 14px PingFang SC',
                '#4338CA',
                'transparent',
                0
            );

            const exitBtn = this._drawCeramicRectBtn(g, {
                x: HUB_EXIT_X,
                y: HUB_ACT_Y,
                w: HUB_EXIT_W,
                h: HUB_ACT_H,
                r: HUB_ACT_H * 0.5,
                fill: '#FFF1F2',
                border: CERAMIC_CORAL,
                borderW: 1.8,
                spring: this._ui.getSpring('endless_exit'),
            });
            VfxDraw.drawText(
                g,
                '← 存档退出游戏',
                exitBtn.cx,
                exitBtn.cy - 8,
                'bold 15px PingFang SC',
                '#BE123C',
                'transparent',
                0
            );

            // ===== 4x2 Milestone Checkpoint Free-Jump Grid =====
            VfxDraw.drawText(
                g,
                '里程碑节点直达（随时跳回已解锁的任意起点）',
                W * 0.5,
                MENU_Y + 279,
                'bold 12px PingFang SC',
                CERAMIC_MUTED,
                'transparent',
                0
            );
            const maxReach = Math.max(1, this._model.bestEndlessStage + 1, curStage);
            for (let m = 0; m < HUB_MILESTONES.length; m++) {
                const ms = HUB_MILESTONES[m];
                const col = m % MENU_COLS;
                const row = Math.floor(m / MENU_COLS);
                const bx = MENU_GRID_X0 + col * (MENU_CARD_W + MENU_CARD_GAP_X);
                const by = HUB_MS_Y0 + row * (HUB_MS_H + MENU_CARD_GAP_Y);
                const unlocked = ms.stage <= maxReach;
                const isHere = this._model.playMode === 'endless' && this._model.endlessStage === ms.stage;
                const isNoGuide = ms.stage >= 6;
                const card = this._drawCeramicRectBtn(g, {
                    x: bx,
                    y: by,
                    w: MENU_CARD_W,
                    h: HUB_MS_H,
                    r: 18,
                    fill: !unlocked ? '#F1F5F9' : isHere ? '#FEFCE8' : isNoGuide ? '#F5F3FF' : '#F0FDFA',
                    border: !unlocked ? '#CBD5E1' : isHere ? CERAMIC_GOLD : isNoGuide ? '#A78BFA' : '#2DD4BF',
                    borderW: isHere ? 2.2 : 1.4,
                    active: isHere,
                    spring: this._ui.getSpring(`ms_${m}`),
                });
                VfxDraw.drawText(
                    g,
                    `∞${ms.stage}`,
                    card.cx,
                    card.y + 13,
                    'bold 22px PingFang SC',
                    unlocked ? (isNoGuide ? '#5B21B6' : '#0F766E') : '#94A3B8',
                    'transparent',
                    0
                );
                VfxDraw.drawText(
                    g,
                    ms.title,
                    card.cx,
                    card.y + 44,
                    'bold 12px PingFang SC',
                    unlocked ? CERAMIC_INK : '#94A3B8',
                    'transparent',
                    0
                );
                if (!unlocked) {
                    this._drawMiniPadlockIcon(g, card.cx - 32, card.y + 73, 5.8, '#94A3B8');
                    VfxDraw.drawText(g, `通 ∞${ms.stage - 1} 解锁`, card.cx + 12, card.y + 66, 'bold 11px PingFang SC', '#94A3B8', 'transparent', 0);
                } else {
                    VfxDraw.drawText(
                        g,
                        ms.sub,
                        card.cx,
                        card.y + 66,
                        'bold 11px PingFang SC',
                        isNoGuide ? '#7C3AED' : '#0D9488',
                        'transparent',
                        0
                    );
                }
            }
        } else {
        // ===== Row 2: 5 Illustrated Chapter Tabs =====
        for (let t = 0; t < ORBIT_CHAPTERS.length; t++) {
            const ch = ORBIT_CHAPTERS[t];
            const tx = MENU_TAB_X0 + t * (MENU_TAB_W + MENU_TAB_GAP);
            const isSel = t === this._menuChapterTab;
            const chUnlocked = this._model.isLevelUnlocked(ch.startIdx);
            const st = this._model.getChapterStars(t);
            const tabBtn = this._drawCeramicRectBtn(g, {
                x: tx,
                y: MENU_TAB_Y,
                w: MENU_TAB_W,
                h: MENU_TAB_H,
                r: 16,
                fill: isSel ? ch.bgTint : chUnlocked ? '#FFFFFF' : '#F1F5F9',
                border: isSel ? ch.accent : chUnlocked ? CERAMIC_BORDER : '#CBD5E1',
                borderW: isSel ? 2.2 : 1.3,
                active: isSel,
                spring: this._ui.getSpring(`tab_${t}`),
            });
            VfxDraw.drawText(
                g,
                ch.shortTab,
                tabBtn.cx,
                tabBtn.y + 6,
                'bold 14px PingFang SC',
                isSel ? ch.accent : chUnlocked ? CERAMIC_INK : '#94A3B8',
                'transparent',
                0
            );
            if (!chUnlocked) {
                this._drawMiniPadlockIcon(g, tabBtn.cx - 22, tabBtn.y + 30, 5.2, '#94A3B8');
                VfxDraw.drawText(g, '未解锁', tabBtn.cx + 10, tabBtn.y + 24, 'bold 11px PingFang SC', '#94A3B8', 'transparent', 0);
            } else {
                UiIcons.drawStar(g, tabBtn.cx - 22, tabBtn.y + 31, 6.2, st.earned > 0, CERAMIC_INK, '#FACC15');
                VfxDraw.drawText(
                    g,
                    `${st.earned}/${st.total}`,
                    tabBtn.cx + 8,
                    tabBtn.y + 24,
                    'bold 11px PingFang SC',
                    st.earned >= st.total ? '#D97706' : CERAMIC_MUTED,
                    'transparent',
                    0
                );
            }
        }

        // ===== Row 2b: Subtle Active Chapter Relic & Guide-Line Strip + Story Button =====
        const bannerY = MENU_Y + 120;
        const relicRecovered = (this._model.bestStars[activeChapter.endIdx] ?? 0) > 0;
        const guideNote = activeChapter.id === 0 ? '前6关带辅助线' : '无辅助线挑战';
        VfxDraw.drawText(
            g,
            `${activeChapter.name}   ·   圣物「${activeChapter.relicName}」${relicRecovered ? ' ✓' : ''}   ·   ${guideNote}   ·   已通 ${chStats.clearedCount}/12`,
            W * 0.5 - 42,
            bannerY + 4,
            'bold 12px PingFang SC',
            activeChapter.accent,
            'transparent',
            0
        );
        const storyBtn = this._drawCeramicRectBtn(g, {
            x: MENU_STORY_BTN_X,
            y: MENU_STORY_BTN_Y,
            w: MENU_STORY_BTN_W,
            h: MENU_STORY_BTN_H,
            r: 12,
            fill: activeChapter.bgTint,
            border: activeChapter.accent,
            borderW: 1.3,
            spring: this._ui.getSpring('menu_story'),
        });
        VfxDraw.drawText(g, '章节剧情', storyBtn.cx, storyBtn.y + 5, 'bold 11px PingFang SC', activeChapter.accent, 'transparent', 0);

        // ===== Row 3: Delicate Constellation Path connecting 12 Chapter Stages (4x3) =====
        for (let local = 0; local < 11; local++) {
            const globalIdx = activeChapter.startIdx + local;
            const c0 = local % MENU_COLS;
            const r0 = Math.floor(local / MENU_COLS);
            const c1 = (local + 1) % MENU_COLS;
            const r1 = Math.floor((local + 1) / MENU_COLS);
            const x0 = MENU_GRID_X0 + c0 * (MENU_CARD_W + MENU_CARD_GAP_X) + MENU_CARD_W * 0.5;
            const y0 = MENU_GRID_Y0 + r0 * (MENU_CARD_H + MENU_CARD_GAP_Y) + MENU_CARD_H * 0.5;
            const x1 = MENU_GRID_X0 + c1 * (MENU_CARD_W + MENU_CARD_GAP_X) + MENU_CARD_W * 0.5;
            const y1 = MENU_GRID_Y0 + r1 * (MENU_CARD_H + MENU_CARD_GAP_Y) + MENU_CARD_H * 0.5;
            const lit = (this._model.bestStars[globalIdx] ?? 0) > 0;
            VfxDraw.withAlpha(g, lit ? 0.65 : 0.28, () => {
                if (r0 === r1) {
                    g.drawLine(x0, y0, x1, y1, lit ? '#F59E0B' : CERAMIC_BORDER, lit ? 3.0 : 2.0);
                } else {
                    const steps = 12;
                    for (let k = 1; k < steps; k++) {
                        const f = k / steps;
                        g.drawCircle(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f, 2.0, lit ? '#F59E0B' : CERAMIC_BORDER);
                    }
                }
            });
        }

        // ===== 4x3 = 12 Frosted Ceramic Stage Cards =====
        for (let local = 0; local < 12; local++) {
            const i = activeChapter.startIdx + local;
            if (i >= ORBIT_LEVELS.length) break;
            const col = local % MENU_COLS;
            const row = Math.floor(local / MENU_COLS);
            const bx = MENU_GRID_X0 + col * (MENU_CARD_W + MENU_CARD_GAP_X);
            const by = MENU_GRID_Y0 + row * (MENU_CARD_H + MENU_CARD_GAP_Y);
            const unlocked = this._model.isLevelUnlocked(i);
            const isBoss = local === 11;
            const active = this._model.playMode === 'campaign' && i === this._model.levelIndex;
            const kbFocused = i === this._menuKeyIdx && !active;
            const cleared = (this._model.bestStars[i] ?? 0) > 0;
            const parWon = this._model.bestParMastery[i];
            const card = this._drawCeramicRectBtn(g, {
                x: bx,
                y: by,
                w: MENU_CARD_W,
                h: MENU_CARD_H,
                r: 18,
                fill: !unlocked
                    ? '#F1F5F9'
                    : active
                      ? '#FEFCE8'
                      : isBoss
                        ? '#FFFBEB'
                        : cleared
                          ? '#ECFDF5'
                          : '#F8F6FF',
                border: !unlocked
                    ? '#CBD5E1'
                    : active || isBoss
                      ? CERAMIC_GOLD
                      : kbFocused
                        ? activeChapter.accent
                        : cleared
                          ? CERAMIC_MINT
                          : CERAMIC_BORDER,
                borderW: active || kbFocused || (isBoss && unlocked) ? 2.2 : 1.4,
                active,
                spring: this._ui.getSpring(`lv_${i}`),
            });

            // Stage Number & Short Title
            VfxDraw.drawText(
                g,
                String(i + 1).padStart(2, '0'),
                card.cx,
                card.y + 12,
                'bold 23px PingFang SC',
                unlocked ? (isBoss ? '#B45309' : CERAMIC_INK) : '#94A3B8',
                'transparent',
                0
            );
            VfxDraw.drawText(
                g,
                this._getShortStageTitle(i),
                card.cx,
                card.y + 42,
                'bold 11px PingFang SC',
                !unlocked ? '#94A3B8' : isBoss || active ? '#B45309' : CERAMIC_MUTED,
                'transparent',
                0
            );

            // Top-Left: PAR Crown (when unlocked) or Boss Star Badge
            if (unlocked) {
                if (parWon) {
                    UiIcons.drawCrown(g, card.x + 22, card.y + 20, 8.0, '#F59E0B', CERAMIC_INK);
                } else if (!UiIcons.drawIcon(g, 'crown', card.x + 22, card.y + 20, 8.0 * 2.2, 0.18, 0, '#64748B')) {
                    VfxDraw.withAlpha(g, 0.18, () => {
                        UiIcons.drawCrown(g, card.x + 22, card.y + 20, 8.0, '#94A3B8', CERAMIC_INK);
                    });
                }
            }

            // Top-Right: Boss Trial Pill or Mechanic Emblem
            const lv = ORBIT_LEVELS[i];
            const mx = card.x + card.w - 22;
            const my = card.y + 20;
            if (isBoss) {
                this._drawCeramicCapsule(g, card.x + card.w - 44, card.y + 9, 36, 18, {
                    fill: unlocked ? '#FEF3C7' : '#E2E8F0',
                    alpha: 0.96,
                    border: unlocked ? '#F59E0B' : '#CBD5E1',
                    borderW: 1.2,
                    shadowY: 1,
                });
                VfxDraw.drawText(
                    g,
                    '试炼',
                    card.x + card.w - 26,
                    card.y + 12,
                    'bold 10px PingFang SC',
                    unlocked ? '#B45309' : '#64748B',
                    'transparent',
                    0
                );
            } else if (unlocked) {
                if (lv.portals && lv.portals.length >= 2) {
                    UiIcons.drawPortalIcon(g, mx - 4, my, 7.5, '#06B6D4');
                    UiIcons.drawPortalIcon(g, mx + 5, my + 2, 7.0, '#A855F7');
                } else if (lv.gates && lv.gates.length > 0) {
                    UiIcons.drawDiamondSwitch(g, mx, my, 8.2, false);
                } else if (lv.portals && lv.portals.length > 0) {
                    UiIcons.drawPortalIcon(g, mx, my, 8.5, '#A855F7');
                } else if (lv.winds && lv.winds.length > 0) {
                    UiIcons.drawWind(g, mx, my, 8.5, CERAMIC_SKY);
                } else if (lv.crystals.some((c) => Boolean(c.ampX || c.ampY))) {
                    this._drawMiniPatrolCrystalIcon(g, mx, my, 8.0);
                } else if (lv.planets.length >= 2) {
                    this._drawMiniGravityIcon(g, mx, my, 8.0);
                } else if (i === 2) {
                    UiIcons.drawBoostBrush(g, mx, my, 8.0, INK_COLORS.boost);
                } else if (i === 3) {
                    UiIcons.drawBounceBrush(g, mx, my, 8.0, INK_COLORS.bounce);
                } else if (i === 0) {
                    UiIcons.drawPlay(g, mx + 1, my, 7.2, CERAMIC_MINT, CERAMIC_INK);
                } else {
                    UiIcons.drawBridgeBrush(g, mx, my, 8.0, INK_COLORS.normal);
                }
            }

            // Bottom: 3 Stars if unlocked, else crisp Padlock
            if (!unlocked) {
                this._drawMiniPadlockIcon(g, card.cx, card.y + 79, 8.2, '#94A3B8');
            } else {
                for (let k = 0; k < 3; k++) {
                    UiIcons.drawStar(
                        g,
                        card.cx + (k - 1) * 28,
                        card.y + 78,
                        9.8,
                        k < (this._model.bestStars[i] ?? 0),
                        CERAMIC_INK,
                        '#FACC15'
                    );
                }
            }
        }
        }

        g.restore();

        // Crisp Hover Tooltips
        if (this._ui.hoverId === 'menu_endless') {
            this._drawCeramicTooltip(
                g,
                MENU_ENDLESS_X + MENU_ENDLESS_W * 0.5,
                MENU_ENDLESS_Y - 2,
                `无尽星途主线 · 当前 ∞${this._model.currentEndlessStage} · 自动存档`,
                false
            );
        }
        if (this._ui.hoverId === 'menu_campaign_tab') {
            this._drawCeramicTooltip(
                g,
                MENU_CAMP_TAB_X + MENU_CAMP_TAB_W * 0.5,
                MENU_CAMP_TAB_Y - 2,
                `60关剧情图鉴 · ★ ${this._model.getTotalBestStars()}/${ORBIT_LEVELS.length * 3}`,
                false
            );
        }
        if (this._ui.hoverId === 'menu_daily') {
            this._drawCeramicTooltip(
                g,
                MENU_DAILY_X + MENU_DAILY_W * 0.5,
                MENU_DAILY_Y - 2,
                `每日神图 · ${todayInfo.dateKey} · ${dailyDone ? '已完成' : '待挑战'}`,
                false
            );
        }
        if (this._ui.hoverId && this._ui.hoverId.startsWith('lv_')) {
            const hi = parseInt(this._ui.hoverId.slice(3), 10);
            const lvSpec = ORBIT_LEVELS[hi];
            const local = hi - activeChapter.startIdx;
            if (lvSpec && local >= 0 && local < 12) {
                const col = local % MENU_COLS;
                const row = Math.floor(local / MENU_COLS);
                const tcx = MENU_GRID_X0 + col * (MENU_CARD_W + MENU_CARD_GAP_X) + MENU_CARD_W * 0.5;
                const tby = MENU_GRID_Y0 + row * (MENU_CARD_H + MENU_CARD_GAP_Y);
                const lockNote = this._model.isLevelUnlocked(hi) ? lvSpec.name : `${lvSpec.name} (待解锁)`;
                this._drawCeramicTooltip(g, tcx, tby - 2, lockNote, false);
            }
        }
    }

    /** Illustrated Frosted-Ceramic Chapter Story Prologue & Relic Epilogue Modal starring 星云小云团! */
    private _drawStoryModal(g: Laya.Graphics): void {
        const modal = this._storyModal;
        if (!modal) return;
        const ch = ORBIT_CHAPTERS[modal.chapterIdx] ?? ORBIT_CHAPTERS[0];
        const isEpilogue = modal.mode === 'epilogue';
        const isGrandFinale = isEpilogue && ch.id === ORBIT_CHAPTERS.length - 1;
        const s = easeOutBack(this._storyAnim);

        VfxDraw.withAlpha(g, 0.44 * Math.min(1, this._storyAnim * 2), () => g.drawRect(0, 0, W, H, '#241D4B'));

        g.save();
        g.translate(W * 0.5 * (1 - s), H * 0.5 * (1 - s));
        g.scale(s, s);

        const accent = isEpilogue ? '#F59E0B' : ch.accent;
        const cardFillTint = isEpilogue ? '#FFFBEB' : ch.bgTint;
        this._drawCeramicCard(g, STORY_X, STORY_Y, STORY_W, STORY_H, 28, accent);

        // Soft upper pastel watercolor banner wash inside the story card
        VfxDraw.withAlpha(g, 0.72, () => {
            g.drawPath(STORY_X + 6, STORY_Y + 6, roundRectPath(STORY_W - 12, 168, 22), {
                fillStyle: cardFillTint,
            });
        });

        // Floating Header Pill at Top Edge
        const headerText = isGrandFinale
            ? '★ 60关主线全通关 · 彩虹归星 ★'
            : isEpilogue
              ? `★ 圣物寻回 · ${ch.relicName} ★`
              : ch.name;
        const hdrW = isGrandFinale ? 268 : isEpilogue ? 228 : 210;
        this._drawCeramicCapsule(g, W * 0.5 - hdrW * 0.5, STORY_Y - 17, hdrW, 34, {
            fill: isEpilogue ? '#FEF3C7' : '#FFFFFF',
            alpha: 0.99,
            border: accent,
            borderW: 2.0,
            shadowY: 3,
        });
        VfxDraw.drawText(
            g,
            headerText,
            W * 0.5,
            STORY_Y - 8,
            'bold 14px PingFang SC',
            isEpilogue ? '#B45309' : ch.accent,
            'transparent',
            0
        );

        // Centered Live Animated 星云小云团 Portrait Medallion
        const medY = STORY_Y + 96;
        const bob = Math.sin(this._time * 3.1) * 4.2;
        VfxDraw.withAlpha(g, 0.22, () => {
            g.drawCircle(W * 0.5, medY, 62, accent);
        });
        g.drawCircle(W * 0.5, medY, 50, '#FFFFFF', accent, 2.2);
        // Sparkling constellation accents around medallion
        const starPts = [
            { dx: -76, dy: -22, r: 7.5 },
            { dx: 78, dy: -16, r: 8.5 },
            { dx: -64, dy: 28, r: 5.5 },
            { dx: 66, dy: 26, r: 6.2 },
        ];
        for (let i = 0; i < starPts.length; i++) {
            const sp = starPts[i];
            const tw = 0.72 + Math.sin(this._time * 3.8 + i * 1.6) * 0.28;
            UiIcons.drawStar(g, W * 0.5 + sp.dx, medY + sp.dy, sp.r * tw, true, CERAMIC_INK, isEpilogue ? '#FACC15' : '#FDE047');
        }
        this._drawStarSproutBuddy(
            g,
            W * 0.5,
            medY + 5 + bob,
            this._buddyRig,
            1.3,
            isEpilogue ? 'victory' : 'excited_preview',
            false
        );

        // Relic + Sightline / Mastery Sub-Ribbon
        const subY = STORY_Y + 164;
        const sightPct = Math.round((ch.previewSteps / 320) * 100);
        const subText = isGrandFinale
            ? `总星数 ★ ${this._model.getTotalBestStars()}/${ORBIT_LEVELS.length * 3}   ·   皇冠 👑 ${this._model.getTotalParCrowns()}/${ORBIT_LEVELS.length}   ·   五件星光圣物集齐`
            : isEpilogue
              ? `已点亮第 ${ch.id + 1}/5 件星光圣物「${ch.relicName}」`
              : `第 ${ch.startIdx + 1}-${ch.endIdx + 1} 关   ·   圣物目标「${ch.relicName}」   ·   星轨视野 ${sightPct}%`;
        const subW = isGrandFinale ? 446 : isEpilogue ? 290 : 396;
        this._drawCeramicCapsule(g, W * 0.5 - subW * 0.5, subY, subW, 28, {
            fill: '#FFFFFF',
            alpha: 0.96,
            border: CERAMIC_BORDER,
            borderW: 1.4,
            shadowY: 2,
        });
        VfxDraw.drawText(
            g,
            subText,
            W * 0.5,
            subY + 7,
            'bold 12px PingFang SC',
            isEpilogue ? '#B45309' : CERAMIC_INK,
            'transparent',
            0
        );

        // Two Poetic Narrative Lines
        const lines = isEpilogue ? ch.epilogueLines : ch.prologueLines;
        VfxDraw.drawText(g, lines[0], W * 0.5, STORY_Y + 218, 'bold 15px PingFang SC', CERAMIC_INK, 'transparent', 0);
        VfxDraw.drawText(g, lines[1], W * 0.5, STORY_Y + 252, 'bold 14px PingFang SC', '#475569', 'transparent', 0);

        // Primary Ceramic Action Button
        const btnLabel = isGrandFinale ? '开启无限星途' : isEpilogue ? '踏入下一章' : '启程出发';
        const btn = this._drawCeramicRectBtn(g, {
            x: STORY_BTN_X,
            y: STORY_BTN_Y,
            w: STORY_BTN_W,
            h: STORY_BTN_H,
            r: STORY_BTN_H * 0.5,
            fill: isEpilogue ? '#FEF3C7' : '#ECFDF5',
            border: isEpilogue ? '#F59E0B' : CERAMIC_MINT,
            borderW: 2.2,
            active: true,
            spring: this._ui.getSpring('story_continue'),
        });
        UiIcons.drawPlay(g, btn.cx - 56, btn.cy, 10.5 * btn.scale, isEpilogue ? '#F59E0B' : CERAMIC_MINT, CERAMIC_INK);
        VfxDraw.drawText(
            g,
            btnLabel,
            btn.cx + 12,
            btn.cy - 9,
            'bold 16px PingFang SC',
            isEpilogue ? '#B45309' : '#047857',
            'transparent',
            0
        );

        g.restore();
    }

    private _drawResultCard(g: Laya.Graphics): void {
        const win = this._model.levelWon;
        const s = easeOutBack(Math.min(1, this._resultAnim * 1.4));
        VfxDraw.withAlpha(g, 0.34 * Math.min(1, this._resultAnim * 2), () => g.drawRect(0, 0, W, H, '#2E265B'));

        g.save();
        g.translate(W * 0.5 * (1 - s), H * 0.5 * (1 - s));
        g.scale(s, s);

        const isDaily = this._model.playMode === 'daily';
        const isEndless = this._model.playMode === 'endless';
        const isFinalCampaign = this._model.playMode === 'campaign' && this._model.levelIndex >= ORBIT_LEVELS.length - 1;
        const isChapterBossClear = this._model.playMode === 'campaign' && (this._model.levelIndex + 1) % 12 === 0;
        const earned = Math.max(1, this._model.getCollectedStarCount());
        const parWon = this._model.isParInkEarned();
        const isPerfect = win && earned === 3 && parWon;

        // Clean Single-Layer Frosted Ceramic Result Card
        this._drawCeramicCard(
            g,
            RES_X,
            RES_Y,
            RES_W,
            RES_H,
            26,
            isFinalCampaign || isChapterBossClear || isPerfect ? CERAMIC_GOLD : win ? CERAMIC_BORDER : '#FDA4AF'
        );

        const stageLabel = this._getStageLabel();
        if (win) {
            // Celebratory Header Pill perched cleanly at top of Result Card
            const hdrText = isFinalCampaign
                ? '★ 60关主线通关 · 彩虹归星! ★'
                : isChapterBossClear
                  ? '★ 章节试炼通关 · 寻回圣物! ★'
                  : isEndless && this._activeDiff?.isMasterTrial
                    ? '★ 大师试炼通关! ★'
                    : isPerfect
                      ? '★ 满星皇冠完美! ★'
                      : isDaily
                        ? '每日神图通关!'
                        : '星轨着陆成功!';
            const goldHeader = isFinalCampaign || isChapterBossClear || isPerfect || Boolean(this._activeDiff?.isMasterTrial);
            const hdrW = isFinalCampaign || isChapterBossClear ? 236 : goldHeader ? 186 : 144;
            this._drawCeramicCapsule(g, W * 0.5 - hdrW * 0.5, RES_Y - 15, hdrW, 30, {
                fill: goldHeader ? '#FEF9C3' : '#ECFDF5',
                alpha: 0.98,
                border: goldHeader ? CERAMIC_GOLD : CERAMIC_MINT,
                borderW: 1.8,
                shadowY: 2.5,
            });
            VfxDraw.drawText(
                g,
                hdrText,
                W * 0.5,
                RES_Y - 7,
                'bold 13px PingFang SC',
                goldHeader ? '#B45309' : '#047857',
                'transparent',
                0
            );

            // Sequential Animated 3 PNG Stars
            const thresholds = [0.22, 0.52, 0.82];
            for (let i = 0; i < 3; i++) {
                const sx = W * 0.5 + (i - 1) * 74;
                const sy = 258 - (i === 1 ? 14 : 0);
                const isEarned = i < earned;
                const tStar = Math.max(0, Math.min(1, (this._resultAnim - thresholds[i]) * 4));
                const sc = isEarned ? (tStar > 0 ? easeOutBack(tStar) : 0.35) : 0.9;
                UiIcons.drawStar(g, sx, sy, 28 * sc, isEarned && tStar > 0, CERAMIC_INK, '#FDE047');
            }

            // Inline Stat Row: Stage | Active Brush + Ink% + PAR Crown | Flight Time
            const inkPct = Math.round((this._model.getRemainingInk() / Math.max(1, this._model.spec.inkBudget)) * 100);
            const parTargetPct = Math.round(this._model.getParInkRatio() * 100);
            const rowY = 334;
            if (isDaily) {
                this._drawSunEmblem(g, W * 0.5 - 142, rowY, 8.6, true);
                VfxDraw.drawText(g, '每日', W * 0.5 - 110, rowY - 9, 'bold 17px PingFang SC', '#059669', 'transparent', 0);
            } else {
                VfxDraw.drawText(
                    g,
                    stageLabel,
                    W * 0.5 - 122,
                    rowY - 9,
                    'bold 18px PingFang SC',
                    isEndless ? '#6D28D9' : CERAMIC_INK,
                    'transparent',
                    0
                );
            }
            this._drawActiveBrushIcon(g, W * 0.5 - 52, rowY, 11.5);
            VfxDraw.drawText(
                g,
                `${inkPct}%`,
                W * 0.5 - 14,
                rowY - 9,
                'bold 18px PingFang SC',
                parWon ? '#D97706' : CERAMIC_INK,
                'transparent',
                0
            );
            if (parWon) {
                const tPar = Math.max(0, Math.min(1, (this._resultAnim - 1.04) * 4.2));
                if (tPar > 0) {
                    const crownSc = easeOutBack(tPar);
                    UiIcons.drawCrown(g, W * 0.5 + 32, rowY, 12.5 * crownSc, '#F59E0B', CERAMIC_INK);
                } else if (!UiIcons.drawIcon(g, 'crown', W * 0.5 + 32, rowY, 12.5 * 2.2, 0.22, 0, '#64748B')) {
                    VfxDraw.withAlpha(g, 0.22, () => {
                        UiIcons.drawCrown(g, W * 0.5 + 32, rowY, 11.5, '#94A3B8', CERAMIC_INK);
                    });
                }
            } else {
                if (!UiIcons.drawIcon(g, 'crown', W * 0.5 + 24, rowY - 1, 11 * 2.2, 0.28, 0, '#64748B')) {
                    VfxDraw.withAlpha(g, 0.28, () => {
                        UiIcons.drawCrown(g, W * 0.5 + 24, rowY - 1, 10, '#94A3B8', CERAMIC_INK);
                    });
                }
                VfxDraw.drawText(g, `≥${parTargetPct}%`, W * 0.5 + 56, rowY - 6, 'bold 11px PingFang SC', CERAMIC_MUTED, 'transparent', 0);
            }
            // Flight duration pill on right
            const flightSec = Math.max(0.1, this._runFlightTime).toFixed(1);
            VfxDraw.withAlpha(g, 0.5, () => {
                g.drawLine(W * 0.5 + 80, rowY - 9, W * 0.5 + 80, rowY + 9, CERAMIC_BORDER, 1.2);
            });
            VfxDraw.drawText(g, `${flightSec}s`, W * 0.5 + 116, rowY - 8, 'bold 15px PingFang SC', CERAMIC_MUTED, 'transparent', 0);

            // Earned Style / Trick Badges Row (up to 3 crisp colorful mini capsules!)
            const badges: { label: string; fill: string; border: string; col: string }[] = [];
            if (this._isNewEndlessBest) {
                badges.push({ label: '★ 新纪录!', fill: '#FEF08A', border: CERAMIC_GOLD, col: '#B45309' });
            }
            if (this._model.strokes.length === 0) {
                badges.push({ label: '零墨顺滑', fill: '#ECFDF5', border: CERAMIC_MINT, col: '#047857' });
            }
            if (this._runGrazes > 0) {
                badges.push({
                    label: this._runGrazes >= 2 ? `擦晶 ×${this._runGrazes}` : '擦晶高手',
                    fill: '#FFFBEB',
                    border: '#F59E0B',
                    col: '#B45309',
                });
            }
            if (this._runWarps > 0) {
                badges.push({ label: '星门穿梭', fill: '#F5F3FF', border: '#A855F7', col: '#6D28D9' });
            }
            if (this._runCloudBounces > 0) {
                badges.push({ label: '粉云腾跃', fill: '#FDF2F8', border: '#EC4899', col: '#BE185D' });
            } else if (this._runBounces >= 2) {
                badges.push({ label: `弹跳 ×${this._runBounces}`, fill: '#FDF2F8', border: '#EC4899', col: '#BE185D' });
            }
            if (badges.length === 0 && parWon) {
                badges.push({ label: '精省画师', fill: '#FEFCE8', border: CERAMIC_GOLD, col: '#B45309' });
            }
            const shownBadges = badges.slice(0, 3);
            if (shownBadges.length > 0) {
                const bw = 88;
                const gap = 10;
                const totalW = shownBadges.length * bw + (shownBadges.length - 1) * gap;
                let bx0 = W * 0.5 - totalW * 0.5;
                const by = 374;
                for (const bg of shownBadges) {
                    this._drawCeramicCapsule(g, bx0, by, bw, 24, {
                        fill: bg.fill,
                        alpha: 0.96,
                        border: bg.border,
                        borderW: 1.4,
                        shadowY: 1.5,
                    });
                    VfxDraw.drawText(g, bg.label, bx0 + bw * 0.5, by + 5, 'bold 11px PingFang SC', bg.col, 'transparent', 0);
                    bx0 += bw + gap;
                }
            }

            // 3 Clean Victory Action Buttons with Crisp Mini Labels Underneath
            const winPriX = W * 0.5 - 82;
            const winSecX = W * 0.5 + 10;
            const winGridX = W * 0.5 + 84;
            const nextLabel = isFinalCampaign ? '终章庆典' : isChapterBossClear ? '章节尾声' : isDaily ? '进入无限' : '下一关';

            const primaryBtn = this._drawCeramicCircleBtn(g, {
                cx: winPriX,
                cy: RES_BTN_Y,
                r: RES_PRI_R,
                fill: '#ECFDF5',
                alpha: 0.96,
                border: CERAMIC_MINT,
                borderW: 2.2,
                active: true,
                spring: this._ui.getSpring('res_primary'),
            });
            UiIcons.drawPlay(g, primaryBtn.cx + 2, primaryBtn.cy, 17 * primaryBtn.scale, CERAMIC_MINT, CERAMIC_INK);
            VfxDraw.drawText(g, nextLabel, winPriX, RES_BTN_Y + 37, 'bold 11px PingFang SC', '#047857', 'transparent', 0);

            const secBtn = this._drawCeramicCircleBtn(g, {
                cx: winSecX,
                cy: RES_BTN_Y,
                r: RES_SEC_R,
                fill: CERAMIC_WHITE,
                border: CERAMIC_BORDER,
                spring: this._ui.getSpring('res_secondary'),
            });
            UiIcons.drawReset(g, secBtn.cx, secBtn.cy, 13 * secBtn.scale, CERAMIC_INK);
            VfxDraw.drawText(g, '重玩', winSecX, RES_BTN_Y + 33, 'bold 11px PingFang SC', CERAMIC_MUTED, 'transparent', 0);

            const gridResBtn = this._drawCeramicCircleBtn(g, {
                cx: winGridX,
                cy: RES_BTN_Y,
                r: RES_GRID_R,
                spring: this._ui.getSpring('res_grid'),
            });
            UiIcons.drawGrid(g, gridResBtn.cx, gridResBtn.cy, 13 * gridResBtn.scale, CERAMIC_INK);
            VfxDraw.drawText(
                g,
                isEndless ? '存档/退出' : '选关',
                winGridX,
                RES_BTN_Y + 33,
                'bold 11px PingFang SC',
                CERAMIC_MUTED,
                'transparent',
                0
            );
        } else {
            // Contextual Fail Header Pill + Centered Buddy Illustration + Direct Undo Button!
            const isCrystalFail = this._lastCrashReason !== 'bounds';
            const failTitle = isCrystalFail ? '撞到紫晶石啦!' : '飞出彩虹云海啦!';
            this._drawCeramicCapsule(g, W * 0.5 - 78, RES_Y - 15, 156, 30, {
                fill: '#FFF1F2',
                alpha: 0.98,
                border: CERAMIC_CORAL,
                borderW: 1.8,
                shadowY: 2.5,
            });
            VfxDraw.drawText(g, failTitle, W * 0.5, RES_Y - 7, 'bold 13px PingFang SC', '#BE123C', 'transparent', 0);

            // Contextual Buddy Avatar Circle (exact cy=0.325 centering so Buddy sits right in the middle!)
            const avY = 264;
            g.drawCircle(W * 0.5, avY, 46, isCrystalFail ? '#FFF1F2' : '#F0F9FF', isCrystalFail ? '#FDA4AF' : '#7DD3FC', 1.8);
            if (isCrystalFail) {
                // Tiny amethyst crystal corner accent & dizzy star
                this._drawAmethystCrystalCluster(g, W * 0.5 + 32, avY + 24, 14, 0.35, 0.9, false, false);
            } else {
                // Fluffy pastel clouds inside bounds-fall circle
                VfxDraw.withAlpha(g, 0.85, () => {
                    g.drawCircle(W * 0.5 - 22, avY + 22, 12, '#FFFFFF');
                    g.drawCircle(W * 0.5 + 22, avY + 20, 11, '#FFFFFF');
                    g.drawCircle(W * 0.5, avY + 25, 13, '#FFFFFF');
                });
            }
            // Contextual Star-Sprout Buddy portrait right inside the Fail Avatar Circle!
            this._drawStarSproutBuddy(g, W * 0.5, avY + 4, this._buddyRig, 1.05, isCrystalFail ? 'dizzy' : 'panic', false);
            if (isCrystalFail) {
                // Spinning dizzy stars orbiting above Buddy's sprout!
                for (let k = 0; k < 2; k++) {
                    const a = this._time * 4.2 + k * Math.PI;
                    this._drawMiniStarPoly(g, W * 0.5 + Math.cos(a) * 18, avY - 28 + Math.sin(a) * 5, 5.5, this._time * 5, '#FDE047');
                }
            }

            // Stage Tag + Collected Stars Summary + Encouraging Hint
            const picked = this._model.getCollectedStarCount();
            if (isDaily) {
                this._drawSunEmblem(g, W * 0.5 - 66, 340, 8.2, false);
                VfxDraw.drawText(g, `每日 · ★ ${picked}/3`, W * 0.5 + 8, 331, 'bold 17px PingFang SC', CERAMIC_CORAL, 'transparent', 0);
            } else {
                VfxDraw.drawText(g, `${stageLabel} · ★ ${picked}/3`, W * 0.5, 331, 'bold 18px PingFang SC', CERAMIC_CORAL, 'transparent', 0);
            }
            VfxDraw.drawText(
                g,
                this._model.canUndo() ? '保留画线继续微调，或一键撤销上一笔' : '换个角度画线，再试一次吧！',
                W * 0.5,
                368,
                'bold 12px PingFang SC',
                CERAMIC_MUTED,
                'transparent',
                0
            );

            // 4 Clean Fail Action Buttons: Micro-Edit (Space) | Undo Last (Z) | Clear (R) | Grid
            const primaryBtn = this._drawCeramicCircleBtn(g, {
                cx: RES_PRI_X,
                cy: RES_BTN_Y,
                r: RES_PRI_R,
                fill: '#F0F9FF',
                alpha: 0.96,
                border: CERAMIC_SKY,
                borderW: 2.2,
                active: true,
                spring: this._ui.getSpring('res_primary'),
            });
            UiIcons.drawReset(g, primaryBtn.cx, primaryBtn.cy, 15.5 * primaryBtn.scale, CERAMIC_SKY);
            VfxDraw.drawText(g, '继续微调', RES_PRI_X, RES_BTN_Y + 37, 'bold 11px PingFang SC', '#0284C7', 'transparent', 0);

            const canUndoFail = this._model.canUndo();
            const undoBtn = this._drawCeramicCircleBtn(g, {
                cx: RES_SEC_X,
                cy: RES_BTN_Y,
                r: RES_SEC_R,
                fill: '#F5F3FF',
                border: '#818CF8',
                disabled: !canUndoFail,
                spring: this._ui.getSpring('res_undo'),
            });
            UiIcons.drawUndo(g, undoBtn.cx, undoBtn.cy, 13 * undoBtn.scale, '#6366F1');
            VfxDraw.drawText(g, '撤销 [Z]', RES_SEC_X, RES_BTN_Y + 33, 'bold 11px PingFang SC', CERAMIC_MUTED, 'transparent', 0);

            const clearBtn = this._drawCeramicCircleBtn(g, {
                cx: RES_TER_X,
                cy: RES_BTN_Y,
                r: RES_TER_R,
                fill: '#FFF1F2',
                border: CERAMIC_CORAL,
                spring: this._ui.getSpring('res_secondary'),
            });
            UiIcons.drawTrash(g, clearBtn.cx, clearBtn.cy, 13 * clearBtn.scale, CERAMIC_CORAL);
            VfxDraw.drawText(g, '清空 [R]', RES_TER_X, RES_BTN_Y + 33, 'bold 11px PingFang SC', CERAMIC_MUTED, 'transparent', 0);

            const gridResBtn = this._drawCeramicCircleBtn(g, {
                cx: RES_GRID_X,
                cy: RES_BTN_Y,
                r: RES_GRID_R,
                spring: this._ui.getSpring('res_grid'),
            });
            UiIcons.drawGrid(g, gridResBtn.cx, gridResBtn.cy, 13 * gridResBtn.scale, CERAMIC_INK);
            VfxDraw.drawText(g, '选关', RES_GRID_X, RES_BTN_Y + 33, 'bold 11px PingFang SC', CERAMIC_MUTED, 'transparent', 0);
        }

        g.restore();

        if (win) {
            const nextTip = isFinalCampaign || isDaily ? '进入无限' : '下一关';
            if (this._ui.hoverId === 'res_primary') this._drawCeramicTooltip(g, W * 0.5 - 82, RES_BTN_Y - RES_PRI_R - 4, nextTip, false);
            if (this._ui.hoverId === 'res_secondary') this._drawCeramicTooltip(g, W * 0.5 + 10, RES_BTN_Y - RES_SEC_R - 4, '重玩', false);
            if (this._ui.hoverId === 'res_grid') this._drawCeramicTooltip(g, W * 0.5 + 84, RES_BTN_Y - RES_GRID_R - 4, '选关', false);
        } else {
            if (this._ui.hoverId === 'res_primary') this._drawCeramicTooltip(g, RES_PRI_X, RES_BTN_Y - RES_PRI_R - 4, '继续微调 [Space]', false);
            if (this._ui.hoverId === 'res_undo') this._drawCeramicTooltip(g, RES_SEC_X, RES_BTN_Y - RES_SEC_R - 4, '撤销一笔 [Z]', false);
            if (this._ui.hoverId === 'res_secondary') this._drawCeramicTooltip(g, RES_TER_X, RES_BTN_Y - RES_TER_R - 4, '清空重画 [R]', false);
            if (this._ui.hoverId === 'res_grid') this._drawCeramicTooltip(g, RES_GRID_X, RES_BTN_Y - RES_GRID_R - 4, '选关', false);
        }
    }
}
