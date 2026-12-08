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
import {
    BoostRing,
    CrystalHazard,
    getCrystalPos,
    getCrystalPosInto,
    GravityFlipRing,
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
    PinballBumper,
    PlatformBlock,
    pointToSegmentDistance,
    PreviewData,
    PrismSplitter,
    RainbowOrbitAudio,
    RainbowOrbitModel,
    StarBomb,
    StarCannon,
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
import { BUDDY_CAPE_NODES, BUDDY_HAT_NODES, BUDDY_RIM_COUNT, BuddyEmotion, BuddyRig } from './BuddyRig';
import {
    BUDDY_THEMES,
    BuddyThemeId,
    BuddyThemeSpec,
    computeOrbitStyleGrade,
    EffectiveQuality,
    getBuddyTheme,
    isBuddyThemeUnlocked,
    ORBIT_ACHIEVEMENTS,
    OrbitAchievementId,
    OrbitAchievementSpec,
    OrbitMetaStore,
    OrbitQualityGuard,
    OrbitStyleGradeResult,
    QualitySetting,
} from './OrbitCosmetics';
import { getOrbitStrings, OrbitLocaleStrings } from './OrbitLocale';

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
    { x: -135, y: H - 12, rx: 195, ry: 34, col: '#FFFFFF' },
    { x: 165, y: H - 14, rx: 195, ry: 34, col: '#FFFFFF' },
    { x: 540, y: H - 4, rx: 245, ry: 38, col: '#FCE7F3' },
    { x: 965, y: H - 16, rx: 215, ry: 32, col: '#FFFFFF' },
    { x: 1210, y: H + 4, rx: 185, ry: 30, col: '#E0E7FF' },
    { x: 1435, y: H - 10, rx: 195, ry: 34, col: '#FFFFFF' },
] as const;

const SKY_METEORS = [
    { period: 4.4, phaseOff: 0.1, x0: 140, y0: 62, dx: 460, dy: 120, col: '#FEF08A' },
    { period: 6.2, phaseOff: 0.55, x0: 1120, y0: 54, dx: -400, dy: 135, col: '#BAE6FD' },
    { period: 7.8, phaseOff: 0.82, x0: 520, y0: 44, dx: 360, dy: 155, col: '#FBCFE8' },
] as const;

const SKY_CLOUDS = [
    { x: -95, y: 220, s: 0.96 },
    { x: 315, y: 162, s: 0.94 },
    { x: 645, y: 108, s: 0.84 },
    { x: 1085, y: 132, s: 1.12 },
    { x: 1385, y: 242, s: 0.96 },
    { x: -70, y: 500, s: 0.88 },
    { x: 175, y: 560, s: 0.88 },
    { x: 960, y: 585, s: 0.92 },
    { x: 1370, y: 515, s: 0.9 },
] as const;

const SKY_MOTE_COLS = ['#FFFFFF', '#FEF08A', '#FBCFE8', '#BAE6FD'] as const;

const STAGE_TOAST_DUR = 2.0;
const STAGE_TOAST_Y = 86;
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
const INPUT_BUFFER_SEC = 0.14;
const TOUCH_DRAW_LIFT_PX = 10;
const HITSTOP_BOUNCE_SEC = 0.042;
const HITSTOP_SWITCH_SEC = 0.042;
const HITSTOP_WARP_SEC = 0.046;
const HITSTOP_CRASH_SEC = 0.056;
const HITSTOP_VICTORY_SEC = 0.062;
const CELEBRATION_SLOWMO_DUR = 0.22;
const CELEBRATION_SLOWMO_SCALE = 0.42;
const BULLET_TIME_SCALE = 0.14;
const FAIL_REVEAL_DUR = 0.38;
const CONFETTI_PALETTE = ['#FDE047', '#F472B6', '#38BDF8', '#34D399', '#A78BFA', '#FB923C'] as const;
const CRYSTAL_SHARD_PALETTE = ['#C084FC', '#A855F7', '#E9D5FF', '#F472B6', '#FFFFFF'] as const;

// Minimalist Ceramic / Airy Cloud-Puzzle Palette (Monument Valley × Kirby × Alto's Odyssey)
const CERAMIC_WHITE = '#FFFFFF';
const CERAMIC_INK = '#4C3B78';
const CERAMIC_BORDER = '#D2C4F0';
const CERAMIC_MUTED = '#7C6BA6';
const CERAMIC_CORAL = '#FB7185';
const CERAMIC_MINT = '#34D399';
const CERAMIC_SKY = '#38BDF8';
const CERAMIC_GOLD = '#F59E0B';

// Top Bar (Flagship Edge-to-Edge Mobile Ceramic Row: y = 10..78 — bold ~37-44pt touch targets!)
const TOP_CY = 44;
const TOP_LEFT_X = 16;
const TOP_LEFT_Y = 10;
const TOP_LEFT_W = 356;
const TOP_LEFT_H = 68;
const TOP_GRID_HIT_W = 190;
const TIER_BADGE_X = TOP_LEFT_X + TOP_LEFT_W + 10;
const TIER_BADGE_Y = 17;
const TIER_BADGE_H = 54;

const INK_PILL_W = 336;
const INK_PILL_H = 64;
const INK_PILL_X = W * 0.5 - INK_PILL_W * 0.5;
const INK_PILL_Y = 12;

const HINT_BTN_X = W - 344;
const HINT_BTN_Y = TOP_CY;
const HINT_BTN_R = 32;

const MODE_PILL_X = W - 302;
const MODE_PILL_Y = 12;
const MODE_PILL_W = 144;
const MODE_PILL_H = 64;

const SETTINGS_BTN_X = W - 116;
const SETTINGS_BTN_Y = TOP_CY;
const SETTINGS_BTN_R = 32;

const SOUND_BTN_X = W - 44;
const SOUND_BTN_Y = TOP_CY;
const SOUND_BTN_R = 32;

// Bottom Edge-Spreading Thumb-Zone 8-Slot Artist Palette + Flagship 54pt Play/Stop CTA + 38pt Speed Toggle!
const DOCK_CY = H - 56;
const DOCK_BTN_R = 37;
const DOCK_BTN_STEP = 84;
const DOCK_SLOT_COUNT = 8;
const DOCK_PILL_W = 696;
const DOCK_PILL_H = 98;
const DOCK_PILL_X = 178;
const DOCK_PILL_Y = DOCK_CY - DOCK_PILL_H * 0.5;
const DOCK_BTN_X0 = DOCK_PILL_X + 54;

const PLAY_BTN_X = 950;
const PLAY_BTN_Y = DOCK_CY;
const PLAY_BTN_R = 50;
const SPEED_BTN_X = 1052;
const SPEED_BTN_Y = DOCK_CY;
const SPEED_BTN_R = 35;

// Compact Stalled Prompt Pill (lifted cleanly above enlarged dock!)
const STALL_PILL_W = 148;
const STALL_PILL_H = 48;
const STALL_PILL_X = W * 0.5 - STALL_PILL_W * 0.5;
const STALL_PILL_Y = DOCK_PILL_Y - 62;

// Level Select, Endless Hub & Wardrobe/Achievements Modal (Flagship Mobile-Enlarged Proportions!)
const MENU_W = 1024;
const MENU_H = 584;
const MENU_X = W * 0.5 - MENU_W * 0.5;
const MENU_Y = 68;
const MENU_ENDLESS_X = MENU_X + 22;
const MENU_ENDLESS_Y = MENU_Y + 14;
const MENU_ENDLESS_W = 136;
const MENU_ENDLESS_H = 50;
const MENU_CAMP_TAB_X = MENU_ENDLESS_X + MENU_ENDLESS_W + 10;
const MENU_CAMP_TAB_Y = MENU_ENDLESS_Y;
const MENU_CAMP_TAB_W = 136;
const MENU_CAMP_TAB_H = 50;
const MENU_WARD_TAB_X = MENU_CAMP_TAB_X + MENU_CAMP_TAB_W + 10;
const MENU_WARD_TAB_Y = MENU_ENDLESS_Y;
const MENU_WARD_TAB_W = 158;
const MENU_WARD_TAB_H = 50;
const MENU_CLOSE_X = MENU_X + MENU_W - 44;
const MENU_CLOSE_Y = MENU_Y + 39;
const MENU_CLOSE_R = 26;
const MENU_DAILY_W = 142;
const MENU_DAILY_H = 50;
const MENU_DAILY_X = MENU_CLOSE_X - MENU_CLOSE_R - 12 - MENU_DAILY_W;
const MENU_DAILY_Y = MENU_Y + 14;

// Wardrobe (4 Theme Cards) & 12 Achievement Medals Grid inside Journey Menu
const WARD_CARD_Y = MENU_Y + 102;
const WARD_CARD_H = 186;
const ACH_GRID_Y0 = MENU_Y + 326;
const ACH_CARD_H = 74;
const ACH_GAP_Y = 12;

// Round 39 + Mobile Flagship Polish: Commercial Frosted-Ceramic Settings Modal (Chunky 44pt+ Controls + Tap-to-Seek Volume!)
const SET_W = 680;
const SET_H = 552;
const SET_X = W * 0.5 - SET_W * 0.5;
const SET_Y = H * 0.5 - SET_H * 0.5;
const SET_CLOSE_X = SET_X + SET_W - 40;
const SET_CLOSE_Y = SET_Y + 40;
const SET_CLOSE_R = 25;
const SET_ROW_X = SET_X + 32;
const SET_ROW_W = SET_W - 64;
const SET_ROW_Y0 = SET_Y + 80;
const SET_ROW_STEP = 61;
const SET_RESET_W = 280;
const SET_RESET_H = 50;
const SET_RESET_X = W * 0.5 - SET_RESET_W * 0.5;
const SET_RESET_Y = SET_Y + SET_H - 68;
const QUALITY_ORDER: readonly QualitySetting[] = ['auto', 'high', 'medium', 'low'];

// Endless Main Journey Hub Layout (Actions + 4x2 Milestone Checkpoints)
const HUB_HERO_X = MENU_X + 32;
const HUB_HERO_Y = MENU_Y + 80;
const HUB_HERO_W = MENU_W - 64;
const HUB_HERO_H = 148;
const HUB_ACT_Y = MENU_Y + 240;
const HUB_ACT_H = 56;
const HUB_RESUME_X = HUB_HERO_X;
const HUB_RESUME_W = 340;
const HUB_NEWRUN_X = HUB_RESUME_X + HUB_RESUME_W + 16;
const HUB_NEWRUN_W = 304;
const HUB_EXIT_X = HUB_NEWRUN_X + HUB_NEWRUN_W + 16;
const HUB_EXIT_W = HUB_HERO_X + HUB_HERO_W - HUB_EXIT_X;
const HUB_MS_Y0 = MENU_Y + 332;
const HUB_MS_H = 110;
const HUB_MILESTONES: readonly { stage: number; title: string; titleEn: string; sub: string; subEn: string }[] = [
    { stage: 1, title: '新手启程', titleEn: 'First Launch', sub: '完整辅助线', subEn: 'Full Sightline' },
    { stage: 5, title: '机关漫游', titleEn: 'Toy Discovery', sub: '弹球·加速环', subEn: 'Toys Unlock' },
    { stage: 7, title: '视野收束', titleEn: 'Short Guide', sub: '半程辅助过渡', subEn: 'Half Sightline' },
    { stage: 10, title: '进阶门槛', titleEn: 'Real Challenge', sub: '无辅·难度飙升!', subEn: 'Hard Mode On!' },
    { stage: 15, title: '星渊试炼', titleEn: 'Abyss Trial', sub: 'T4 高速巡逻', subEn: 'T4 Fast Patrols' },
    { stage: 20, title: '宗师之路', titleEn: 'Master Path', sub: 'T5 极限精墨', subEn: 'T5 Tight Ink' },
    { stage: 30, title: '银河深空', titleEn: 'Deep Galaxy', sub: '全机关混搭', subEn: 'All Mechanics' },
    { stage: 50, title: '终极星穹', titleEn: 'Star Vault', sub: '传奇无尽', subEn: 'Legend Tier' },
];

// 7 Chapter Tabs inside Level Select (Ch 1..5 Story + Ch 6-7 Always-Unlocked Toy-Box Playground & Carnival!)
const MENU_TAB_COUNT = 7;
const MENU_TAB_W = 130;
const MENU_TAB_H = 50;
const MENU_TAB_GAP = 8;
const MENU_TAB_X0 = W * 0.5 - (MENU_TAB_COUNT * MENU_TAB_W + (MENU_TAB_COUNT - 1) * MENU_TAB_GAP) * 0.5;
const MENU_TAB_Y = MENU_Y + 78;
const MENU_STORY_BTN_W = 120;
const MENU_STORY_BTN_H = 34;
const MENU_STORY_BTN_X = MENU_X + MENU_W - 32 - MENU_STORY_BTN_W;
const MENU_STORY_BTN_Y = MENU_Y + 134;

// 4x3 = 12 Stage Constellation Cards per Chapter
const MENU_COLS = 4;
const MENU_CARD_W = 226;
const MENU_CARD_H = 116;
const MENU_CARD_GAP_X = 18;
const MENU_CARD_GAP_Y = 14;
const MENU_GRID_X0 = W * 0.5 - (MENU_COLS * MENU_CARD_W + (MENU_COLS - 1) * MENU_CARD_GAP_X) * 0.5;
const MENU_GRID_Y0 = MENU_Y + 174;

// Illustrated Chapter Story Prologue / Epilogue Card
const STORY_W = 708;
const STORY_H = 436;
const STORY_X = W * 0.5 - STORY_W * 0.5;
const STORY_Y = H * 0.5 - STORY_H * 0.5;
const STORY_BTN_W = 240;
const STORY_BTN_H = 54;
const STORY_BTN_X = W * 0.5 - STORY_BTN_W * 0.5;
const STORY_BTN_Y = STORY_Y + STORY_H - 72;

// Result Modal (Flagship Frosted Ceramic Card with Generous 48pt Primary & 37pt Secondary Tap Targets!)
const RES_W = 560;
const RES_H = 436;
const RES_X = W * 0.5 - RES_W * 0.5;
const RES_Y = 140;
const RES_BTN_Y = 478;
const RES_PRI_X = W * 0.5 - 154;
const RES_PRI_R = 44;
const RES_SEC_X = W * 0.5 - 28;
const RES_SEC_R = 34;
const RES_TER_X = W * 0.5 + 72;
const RES_TER_R = 34;
const RES_GRID_X = W * 0.5 + 172;
const RES_GRID_R = 34;

/**
 * Airy Cloud-Puzzle Physics Game 《彩虹引力画线》:
 * - Minimalist ceramic frosted-white HUD, studio PNG icon atlas (`UiIconAtlas`), and distraction-free sky canvas
 * - Chaikin-smoothed tactile material inks, live trajectory prediction, wormholes, wind corridors & diamond switch gates
 */
export class RainbowOrbitGameEntry extends BaseGameEntry {
    private _vp!: StageViewport;
    private _skyBgLayer!: Laya.Sprite;
    private _layer!: Laya.Sprite;
    private readonly _model = new RainbowOrbitModel();
    private readonly _sfx = new RainbowOrbitAudio();
    private readonly _ui = new UiFeedbackState();
    private readonly _uiSfx = new UiMicroAudio();
    private readonly _buddyRig = new BuddyRig();
    private readonly _meta = new OrbitMetaStore();
    private readonly _qualityGuard = new OrbitQualityGuard();
    private _effectiveQuality: EffectiveQuality = 'high';
    private _appliedDprCap = 2.0;
    /** Pre-allocated scratch buffers for batched preview pearl beads (eliminates ~78 withAlpha closures/frame!). */
    private readonly _beadX = new Float32Array(64);
    private readonly _beadY = new Float32Array(64);
    private readonly _beadR = new Float32Array(64);
    private readonly _beadGlowR = new Float32Array(64);
    private readonly _beadBucket = new Uint8Array(64);
    private readonly _beadCore: string[] = new Array(64);
    private readonly _beadRim: string[] = new Array(64);
    /** Pre-allocated scratch buffers for batched sky cloud passes (3 passes instead of 27!). */
    private readonly _cloudX = new Float32Array(12);
    private readonly _cloudY = new Float32Array(12);
    private readonly _cloudS = new Float32Array(12);
    private _activeThemeId = '';
    private _idleThinkTimer = 0;
    private _bufferedAction: 'play' | 'undo' | null = null;
    private _bufferedActionTimer = 0;
    private readonly _isWeChatMiniGame: boolean = typeof (globalThis as { wx?: unknown }).wx !== 'undefined';
    private _isTouchPointer =
        typeof (globalThis as { wx?: unknown }).wx !== 'undefined' ||
        (typeof navigator !== 'undefined' && typeof navigator.maxTouchPoints === 'number' && navigator.maxTouchPoints > 0);
    private _activeTouchId: number | null = null;
    private _dockSliding = false;
    private _dockActiveSlideX = DOCK_BTN_X0;
    private _hudInited = false;
    /** Zero-GC responsive edge-to-edge HUD geometry synced from StageViewport.virtualBounds & WeChat safe areas! */
    private readonly _hud = {
        hudLeft: TOP_LEFT_X,
        hudRight: W - 16,
        topScale: 1,
        topCy: TOP_CY,
        topY: TOP_LEFT_Y,
        topLeftX: TOP_LEFT_X,
        topLeftW: TOP_LEFT_W,
        topLeftH: TOP_LEFT_H,
        gridHitW: TOP_GRID_HIT_W,
        tierX: TIER_BADGE_X,
        tierY: TIER_BADGE_Y,
        tierW: 0,
        tierH: TIER_BADGE_H,
        inkX: INK_PILL_X,
        inkY: INK_PILL_Y,
        inkW: INK_PILL_W,
        inkH: INK_PILL_H,
        hintX: HINT_BTN_X,
        hintY: HINT_BTN_Y,
        hintR: HINT_BTN_R,
        modeX: MODE_PILL_X,
        modeY: MODE_PILL_Y,
        modeW: MODE_PILL_W,
        modeH: MODE_PILL_H,
        settingsX: SETTINGS_BTN_X,
        settingsY: SETTINGS_BTN_Y,
        settingsR: SETTINGS_BTN_R,
        soundX: SOUND_BTN_X,
        soundY: SOUND_BTN_Y,
        soundR: SOUND_BTN_R,
        dockCy: DOCK_CY,
        dockPillX: DOCK_PILL_X,
        dockPillY: DOCK_PILL_Y,
        dockPillW: DOCK_PILL_W,
        dockPillH: DOCK_PILL_H,
        dockBtnX0: DOCK_BTN_X0,
        dockBtnStep: DOCK_BTN_STEP,
        dockBtnR: DOCK_BTN_R,
        playX: PLAY_BTN_X,
        playY: PLAY_BTN_Y,
        playR: PLAY_BTN_R,
        speedX: SPEED_BTN_X,
        speedY: SPEED_BTN_Y,
        speedR: SPEED_BTN_R,
        starHopX: SPEED_BTN_X + 124,
        starHopY: DOCK_CY,
        starHopW: 142,
        starHopH: 58,
    };
    private _brushIconPop = 0;
    private _menuTabAnim = 1;
    private _hintRibbonAlpha = 1;
    private _lastStrokeGlowTimer = 0;
    private _lastStrokeGlowRef: InkStroke | null = null;
    private _inkEmptyToastTimer = 0;
    private _inkEmptyToastX = 0;
    private _inkEmptyToastY = 0;
    private _filteredDrawX = 0;
    private _filteredDrawY = 0;
    private _filteredDrawInit = false;
    private _inkPctPop = 0;
    private _prevCamX = W * 0.5;
    private _prevCamY = H * 0.5;
    private _prevCamZoom = 1.0;
    private _gutsFlashTimer = 0;
    private _cloneRelayBeamTimer = 0;
    private _cloneRelayFromX = 0;
    private _cloneRelayFromY = 0;
    private _cloneRelayToX = 0;
    private _cloneRelayToY = 0;
    private _redoFlashStroke: InkStroke | null = null;
    private _redoFlashTimer = 0;
    private _pointerTypeHandler!: (e: PointerEvent) => void;
    private _touchStartHandler!: () => void;
    private _visChangeHandler!: () => void;
    private _wxHideHandler?: () => void;
    private _wxShowHandler?: () => void;
    private _gpPrevMask = 0;
    private readonly _capeNx: Float32Array = new Float32Array(BUDDY_CAPE_NODES);
    private readonly _capeNy: Float32Array = new Float32Array(BUDDY_CAPE_NODES);
    // Round 42: Frame-indexed Zero-GC & Zero-Aliasing Poly/Line Buffer Pool (safe across LayaAir Graphics retained cmds!)
    private readonly _polyPool: number[][] = [];
    private _polyPoolCursor = 0;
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
    private _nearestCrystalDirX = 0;
    private _nearestCrystalDirY = 0;
    private _wasRidingBoost = false;
    private _victoryFireworkStage = 0;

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
    private _menuView: 'endless' | 'campaign' | 'wardrobe' = 'endless';
    private _settingsOpen = false;
    private _settingsAnim = 0;
    private _resetConfirmTimer = 0;
    private _achBanner: { spec: OrbitAchievementSpec; life: number; maxLife: number } | null = null;
    private readonly _achBannerQueue: OrbitAchievementSpec[] = [];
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
    private _camZoomPunch = 0;
    private _camZoomPunchV = 0;
    private _camShakeX = 0;
    private _camShakeY = 0;
    private _camShakeVx = 0;
    private _camShakeVy = 0;
    private _stageFailStreak = 0;
    private _ddaHintNudged = false;
    private _inkRefundGlint = 0;
    private _lastVictoryGrade: OrbitStyleGradeResult | null = null;
    private _skyParallaxX = 0;
    private _skyParallaxY = 0;
    private _buddyScaleX = 1;
    private _buddyScaleY = 1;
    private _buddyScaleVx = 0;
    private _buddyScaleVy = 0;
    private _buddySquashAngle = 0;
    private _buddyStartClampFlash = 0;
    private _liveBulletTime = false;
    private _bulletTimeAlpha = 0;
    private _bulletTimeSand = 3.0;
    private _bulletTimeSandMax = 3.0;
    private _livePreviewData: PreviewData | null = null;
    private _inkRefillFlash = 0;
    private _feverTriggeredThisRun = false;
    private _gravityFlipFlash = 0;
    private _comboPop = 0;
    private _lastComboShown = 0;
    private _lastTrickFeed = '';
    private _lastTrickFeedTimer = 0;
    private _flightTapPending = false;
    private _flightTapStartTime = 0;
    private _flightTapStartX = 0;
    private _flightTapStartY = 0;
    private _flightTapMoved = false;
    private _flightLiveDrawArmed = false;
    private _flightLiveDrawTouchId: number | null = null;
    private _nudgeStroke: InkStroke | null = null;
    private _nudgeEnd: 'start' | 'end' | null = null;
    private _nudgeBasePts: Vec2[] = [];
    private _dockRecedeT = 0;
    private _selectedAchIdx: number | null = null;
    private _replayActive = false;
    private _replayLen = 0;
    private _replayPlayhead = 0;
    private _replayTickSkip = 0;
    private _replayClimaxTimer = 0;
    private readonly _replayEvents: Array<{
        frameIdx: number;
        kind: 'star' | 'bomb' | 'shatter' | 'bumper' | 'split';
        x: number;
        y: number;
        color: string;
        fired: boolean;
    }> = [];
    private readonly _replayFrames: {
        bx: number;
        by: number;
        rot: number;
        over: number;
        c0a: boolean;
        c0x: number;
        c0y: number;
        c1a: boolean;
        c1x: number;
        c1y: number;
    }[] = Array.from({ length: 340 }, () => ({
        bx: 0,
        by: 0,
        rot: 0,
        over: 0,
        c0a: false,
        c0x: 0,
        c0y: 0,
        c1a: false,
        c1x: 0,
        c1y: 0,
    }));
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
        this._buildStaticSkyCache();
        this._vp.content.addChild(this._skyBgLayer);

        this._layer = new Laya.Sprite();
        this._layer.size(W, H);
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

        this._sfx.setVolumes(this._meta.settings.bgmVolume, this._meta.settings.sfxVolume);
        this._refreshCachedDailySeed();
        this._loadEndlessClean(this._model.currentEndlessStage, false);
        // Round 41: Removed dead 17-PNG 3D atlas preload (~980 KB savings!); only load active Studio UI icon sheets!
        void UiIconAtlas.preload(['core', 'craft']);
        this._applyUrlShowcaseIfRequested();
        this._applyWeChatLaunchQuery();
        this._syncWeChatShareContext(false);

        Laya.stage.on(Laya.Event.MOUSE_DOWN, this, this._onDown);
        Laya.stage.on(Laya.Event.MOUSE_MOVE, this, this._onMove);
        Laya.stage.on(Laya.Event.MOUSE_UP, this, this._onUp);
        if (!this._isWeChatMiniGame) {
            Laya.stage.on(Laya.Event.MOUSE_OUT, this, this._onOut);
        }
        Laya.stage.on(Laya.Event.RIGHT_MOUSE_DOWN, this, this._onRightDown);
        Laya.stage.on(Laya.Event.RIGHT_MOUSE_UP, this, this._onRightUp);

        this._ctxMenuHandler = (e: MouseEvent) => e.preventDefault();
        this._blurHandler = () => {
            this._shiftHeld = false;
            this._onPointerExit();
        };
        this._docLeaveHandler = () => this._onPointerExit();
        this._audioGestureHandler = () => this._unlockAudio();
        this._pointerTypeHandler = (e: PointerEvent) => {
            this._isTouchPointer = e.pointerType === 'touch';
            this._unlockAudio();
        };
        this._touchStartHandler = () => {
            this._isTouchPointer = true;
            this._unlockAudio();
        };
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
            if (this._settingsOpen) {
                if (e.code === 'Escape') {
                    e.preventDefault();
                    this._settingsOpen = false;
                    this._resetConfirmTimer = 0;
                    this._uiSfx.playClickPop(0.85);
                    this._syncCursorStyle();
                }
                return;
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
                // Round 45: Full Keyboard Tab Switching inside Journey Menu (1=Endless, 2=Story, 3=Wardrobe, Tab=Cycle)
                if (e.code === 'Digit1') {
                    this._menuView = 'endless';
                    this._uiSfx.playClickPop(1.08);
                    return;
                }
                if (e.code === 'Digit2') {
                    this._menuView = 'campaign';
                    this._uiSfx.playClickPop(1.08);
                    return;
                }
                if (e.code === 'Digit3') {
                    this._menuView = 'wardrobe';
                    this._uiSfx.playClickPop(1.08);
                    return;
                }
                if (e.code === 'Tab') {
                    e.preventDefault();
                    this._menuView =
                        this._menuView === 'endless' ? 'campaign' : this._menuView === 'campaign' ? 'wardrobe' : 'endless';
                    this._uiSfx.playHoverTick();
                    return;
                }
                if (this._menuView === 'endless') {
                    if (e.code === 'Enter' || e.code === 'Space') {
                        e.preventDefault();
                        const targetStage = Math.max(1, this._model.currentEndlessStage);
                        if (this._model.playMode !== 'endless' || this._model.endlessStage !== targetStage || this._model.levelWon) {
                            this._loadEndlessClean(targetStage);
                        }
                        this._levelMenuOpen = false;
                        this._uiSfx.playClickPop(1.18);
                        this._syncCursorStyle();
                    }
                    return;
                }
                if (this._menuView === 'wardrobe') {
                    if (e.code === 'ArrowRight' || e.code === 'KeyD' || e.code === 'ArrowLeft' || e.code === 'KeyA') {
                        e.preventDefault();
                        const prog = this._getLifetimeProgress();
                        const unlockedThemes = BUDDY_THEMES.filter((t) => isBuddyThemeUnlocked(t, prog.totalStars, prog.totalCrowns));
                        if (unlockedThemes.length > 1) {
                            const curIdx = Math.max(0, unlockedThemes.findIndex((t) => t.id === this._meta.themeId));
                            const dir = e.code === 'ArrowRight' || e.code === 'KeyD' ? 1 : -1;
                            const nextTheme = unlockedThemes[(curIdx + dir + unlockedThemes.length) % unlockedThemes.length];
                            this._meta.setTheme(nextTheme.id, prog.totalStars, prog.totalCrowns);
                            this._rainbowLut.length = 0;
                            this._sfx.playChime(780, 0.1, 0.12);
                        }
                    }
                    return;
                }
                if (e.code === 'KeyQ' || e.code === 'BracketLeft') {
                    e.preventDefault();
                    this._menuChapterTab = (this._menuChapterTab + ORBIT_CHAPTERS.length - 1) % ORBIT_CHAPTERS.length;
                    this._menuKeyIdx = ORBIT_CHAPTERS[this._menuChapterTab].startIdx;
                    this._uiSfx.playHoverTick();
                    return;
                }
                if (e.code === 'KeyE' || e.code === 'BracketRight') {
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
            if (this._replayActive) {
                if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') {
                    e.preventDefault();
                    this._replayActive = false;
                    this._uiSfx.playClickPop(0.95);
                }
                return;
            }
            if (this._model.levelWon) return;

            if (e.code === 'Escape') {
                e.preventDefault();
                this._openJourneyMenu();
                return;
            }
            if (e.code === 'KeyW' || e.code === 'ArrowUp') {
                if (this._model.simulating && !this._model.levelWon && !this._model.levelFailed) {
                    e.preventDefault();
                    this._unlockAudio();
                    if (this._model.activeCannonIdx >= 0) this._triggerCannonFireAction();
                    else this._triggerStarHopAction();
                    return;
                }
            }
            if (e.code === 'Space') {
                e.preventDefault();
                this._unlockAudio();
                // Instant 1-tap launch / mid-flight retry to Edit for razor-sharp puzzle muscle memory!
                // (W / Up / Canvas Quick-Tap / Star-Hop HUD pill remain dedicated to Star-Hop & Cannon fire.)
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
            } else if (e.code === 'Digit4') {
                this._unlockAudio();
                this._selectBrush('magnet', 3, 1.42);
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
            } else if (e.code === 'KeyF') {
                this._unlockAudio();
                this._toggleFastForwardAction();
            } else if (e.code === 'Comma') {
                this._unlockAudio();
                this._openSettingsModal();
            }
        };
        // Round 44: Clean visibilitychange auto-pause & smooth BGM mute/resume when browser tab backgrounds!
        this._visChangeHandler = () => {
            if (typeof document === 'undefined') return;
            if (document.hidden) {
                this._shiftHeld = false;
                this._accum = 0;
                this._cancelActiveDrag(true);
                this._sfx.setBgmState('muted');
            } else {
                this._accum = 0;
                this._syncBgmState();
            }
        };
        const isWx = typeof (globalThis as { wx?: unknown }).wx !== 'undefined';
        if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
            if (isWx) {
                window.addEventListener('touchstart', this._touchStartHandler);
            } else {
                window.addEventListener('pointerdown', this._pointerTypeHandler, { capture: true, passive: true });
                window.addEventListener('mousedown', this._audioGestureHandler, { capture: true, passive: true });
                window.addEventListener('touchstart', this._touchStartHandler, { capture: true, passive: true });
                window.addEventListener('keydown', this._audioGestureHandler, { capture: true, passive: true });
                window.addEventListener('keydown', this._keyDownHandler);
                window.addEventListener('keyup', this._keyUpHandler);
                window.addEventListener('contextmenu', this._ctxMenuHandler);
                window.addEventListener('blur', this._blurHandler);
            }
        }
        if (typeof document !== 'undefined' && typeof document.addEventListener === 'function' && !isWx) {
            document.addEventListener('mouseleave', this._docLeaveHandler);
            document.addEventListener('visibilitychange', this._visChangeHandler);
        }
        const wxGlobal = (
            globalThis as {
                wx?: {
                    onHide?: (cb: () => void) => void;
                    onShow?: (cb: (res?: { query?: Record<string, string> }) => void) => void;
                    getLaunchOptionsSync?: () => { query?: Record<string, string> };
                };
            }
        ).wx;
        if (wxGlobal) {
            this._wxHideHandler = () => {
                this._shiftHeld = false;
                this._accum = 0;
                this._cancelActiveDrag(true);
                this._sfx.setBgmState('muted');
            };
            this._wxShowHandler = () => {
                this._accum = 0;
                this._syncBgmState();
            };
            wxGlobal.onHide?.(this._wxHideHandler);
            wxGlobal.onShow?.((res) => {
                this._wxShowHandler?.();
                if (res?.query) this._handleWeChatQuery(res.query);
            });
        }

        this.loop.register({ update: (dt: number) => this._onFrame(dt) });
    }

    private _applyUrlShowcaseIfRequested(): void {
        if (
            typeof window === 'undefined' ||
            typeof URLSearchParams === 'undefined' ||
            typeof window.location?.search !== 'string' ||
            !window.location.search
        ) {
            return;
        }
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
        } else if (mode === 'pg_pinball') {
            this._loadLevelClean(60, false, false);
        } else if (mode === 'pg_antigrav') {
            this._loadLevelClean(61, false, false);
            this._model.setBrush('magnet');
            const h = this._model.solutionHint;
            if (h) this._model.strokes = [{ ...h, points: h.points.map((p) => ({ ...p })) }];
            this._previewDirty = true;
        } else if (mode === 'pg_finale') {
            this._loadLevelClean(71, false, false);
        } else if (mode === 'cv_splitter') {
            this._loadLevelClean(72, false, false);
            const h = this._model.solutionHint;
            if (h) this._model.strokes = [{ ...h, points: h.points.map((p) => ({ ...p })) }];
            this._previewDirty = true;
        } else if (mode === 'cv_domino') {
            this._loadLevelClean(75, false, false);
            const h = this._model.solutionHint;
            if (h) this._model.strokes = [{ ...h, points: h.points.map((p) => ({ ...p })) }];
            this._previewDirty = true;
        } else if (mode === 'cv_finale') {
            this._loadLevelClean(83, false, false);
            const h = this._model.solutionHint;
            if (h) this._model.strokes = [{ ...h, points: h.points.map((p) => ({ ...p })) }];
            this._previewDirty = true;
        } else if (mode === 'cv_live_combo') {
            this._loadLevelClean(72, false, false);
            const h = this._model.solutionHint;
            if (h) this._model.strokes = [{ ...h, points: h.points.map((p) => ({ ...p })) }];
            this._executeImmediateLaunch();
            for (let s = 0; s < 68; s++) {
                const ev = this._model.stepPhysics(ORBIT_FIXED_DT);
                if (ev.won || ev.crashed) break;
            }
            this._model.comboCount = 6;
            this._model.maxCombo = 6;
            this._model.comboTimer = 3.2;
            this._model.trickScore = 1680;
            this._model.starHopCharges = 2;
            this._comboPop = 0.6;
            this._lastTrickFeed = '彩虹分身 + 摘星连击';
            this._lastTrickFeedTimer = 3.0;
        } else if (mode === 'cv_victory_replay') {
            this._loadLevelClean(83, false, false);
            const h = this._model.solutionHint;
            if (h) this._model.strokes = [{ ...h, points: h.points.map((p) => ({ ...p })) }];
            this._executeImmediateLaunch();
            for (let s = 0; s < 220; s++) {
                const ev = this._model.stepPhysics(ORBIT_FIXED_DT);
                if (s % 2 === 0 && this._replayLen < this._replayFrames.length) {
                    const rf = this._replayFrames[this._replayLen++];
                    rf.bx = this._model.ball.x;
                    rf.by = this._model.ball.y;
                }
                if (ev.won) break;
            }
            this._model.victoryTimer = 0;
            this._model.maxCombo = 7;
            this._model.trickScore = 2480;
            this._wasShowingResult = true;
            this._resultAnim = 1.5;
            this._runFlightTime = 2.9;
        } else if (mode === 'menu_ch7') {
            this._loadLevelClean(72, false, false);
            this._menuView = 'campaign';
            this._menuChapterTab = 6;
            this._menuKeyIdx = 72;
            this._levelMenuOpen = true;
            this._menuAnim = 1;
        } else if (mode === 'pg_menu') {
            this._menuView = 'campaign';
            this._menuChapterTab = 5;
            this._menuKeyIdx = 60;
            this._levelMenuOpen = true;
            this._menuAnim = 1;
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
            this._lastVictoryGrade = computeOrbitStyleGrade({
                stars: 3,
                parEarned: true,
                flightSec: 2.35,
                grazes: 1,
                bounces: 2,
                warps: 0,
                zeroInk: true,
            });
            this._model.levelWon = true;
            this._model.victoryTimer = 0;
            this._wasShowingResult = true;
            this._resultAnim = 1.4;
            this._resultStarChimed = 3;
            this._resultParChimed = true;
        } else if (mode === 'wardrobe') {
            this._model.bestStars = ORBIT_LEVELS.map((_, i) => (i < 12 ? 3 : 0));
            this._model.bestParMastery = ORBIT_LEVELS.map((_, i) => i < 6);
            this._model.endlessTotalStars = 15;
            this._model.endlessTotalCrowns = 4;
            this._meta.unlockedAchievements.add('first_flight');
            this._meta.unlockedAchievements.add('perfect_three');
            this._meta.unlockedAchievements.add('par_artist');
            this._meta.unlockedAchievements.add('graze_master');
            this._meta.unlockedAchievements.add('portal_hopper');
            this._menuView = 'wardrobe';
            this._levelMenuOpen = true;
            this._menuAnim = 1;
        } else if (mode === 'settings') {
            this._loadLevelClean(1, false, false);
            this._settingsOpen = true;
            this._settingsAnim = 1;
        } else if (mode === 'en_hub') {
            this._meta.settings.language = 'en';
            this._model.bestEndlessStage = 14;
            this._model.currentEndlessStage = 15;
            this._model.endlessTotalStars = 39;
            this._model.endlessTotalCrowns = 8;
            this._model.endlessClearedStages = 14;
            this._loadEndlessClean(15, false);
            this._menuView = 'endless';
            this._levelMenuOpen = true;
            this._menuAnim = 1;
        }
    }

    private _syncWeChatShareContext(won = false): void {
        const mode = this._model.playMode;
        const stage = mode === 'campaign' ? this._model.levelIndex + 1 : this._model.endlessStage;
        const isPlayground = mode === 'campaign' && this._model.levelIndex >= 60;
        const isHard = mode === 'endless' ? this._model.endlessStage >= 10 : this._model.levelIndex >= 9;
        (
            globalThis as {
                __ORBIT_SHARE_CONTEXT__?: {
                    mode: string;
                    stage: number;
                    levelName: string;
                    stars: number;
                    bestEndless: number;
                    isHard: boolean;
                    isPlayground: boolean;
                    won: boolean;
                };
            }
        ).__ORBIT_SHARE_CONTEXT__ = {
            mode,
            stage,
            levelName: this._model.spec?.name || '',
            stars: this._model.getCollectedStarCount(),
            bestEndless: this._model.bestEndlessStage,
            isHard,
            isPlayground,
            won,
        };
    }

    private _applyWeChatLaunchQuery(): void {
        try {
            const wxGlobal = (
                globalThis as {
                    wx?: { getLaunchOptionsSync?: () => { query?: Record<string, string> } };
                }
            ).wx;
            const query = wxGlobal?.getLaunchOptionsSync?.()?.query;
            if (query) this._handleWeChatQuery(query);
        } catch {
            // Non-WeChat or restricted sandbox
        }
    }

    private _handleWeChatQuery(query: Record<string, string>): void {
        if (this._isShowcaseMode || !query) return;
        const mode = query.mode;
        const rawStage = Number(query.stage);
        if (mode === 'daily') {
            this._loadDailyClean();
            return;
        }
        if (mode === 'campaign' && Number.isFinite(rawStage) && rawStage >= 1) {
            const targetIdx = Math.min(ORBIT_LEVELS.length - 1, Math.max(0, Math.floor(rawStage) - 1));
            if (this._model.isLevelUnlocked(targetIdx)) {
                this._loadLevelClean(targetIdx, false, false);
                return;
            }
        }
        if (mode === 'endless' && Number.isFinite(rawStage) && rawStage >= 2) {
            const sharedStage = Math.floor(rawStage);
            if (sharedStage <= Math.max(1, this._model.bestEndlessStage + 1)) {
                this._loadEndlessClean(sharedStage, false);
            } else {
                this._showStageToast(
                    `好友向你发起第 ∞${sharedStage} 关一笔画挑战！`,
                    '#8B5CF6',
                    '#F5F3FF',
                    false
                );
            }
        }
    }

    protected override onStart(): void {
        // Round 44: Pre-warm Rainbow LUT cache at startup for zero first-flight hitch!
        this._sampleRainbowHex(0.5);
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
        const isWx = typeof (globalThis as { wx?: unknown }).wx !== 'undefined';
        if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
            if (isWx) {
                window.removeEventListener('touchstart', this._touchStartHandler);
            } else {
                window.removeEventListener('pointerdown', this._pointerTypeHandler, true);
                window.removeEventListener('mousedown', this._audioGestureHandler, true);
                window.removeEventListener('touchstart', this._touchStartHandler, true);
                window.removeEventListener('keydown', this._audioGestureHandler, true);
                window.removeEventListener('keydown', this._keyDownHandler);
                window.removeEventListener('keyup', this._keyUpHandler);
                window.removeEventListener('contextmenu', this._ctxMenuHandler);
                window.removeEventListener('blur', this._blurHandler);
            }
        }
        if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function' && !isWx) {
            document.removeEventListener('mouseleave', this._docLeaveHandler);
            document.removeEventListener('visibilitychange', this._visChangeHandler);
            if (document.body?.style) document.body.style.cursor = 'default';
        }
        const wxGlobal = (
            globalThis as {
                wx?: {
                    offHide?: (cb: () => void) => void;
                    offShow?: (cb: () => void) => void;
                };
            }
        ).wx;
        if (wxGlobal) {
            if (this._wxHideHandler) wxGlobal.offHide?.(this._wxHideHandler);
            if (this._wxShowHandler) wxGlobal.offShow?.(this._wxShowHandler);
        }
        this._uiSfx.dispose();
        this._sfx.dispose();
        this._vp?.dispose();
    }

    private _unlockAudio(): void {
        if (this._sfx.muted) return;
        this._sfx.setVolumes(this._meta.settings.bgmVolume, this._meta.settings.sfxVolume);
        this._sfx.unlock();
        const sharedCtx = this._sfx.getContext();
        if (sharedCtx) {
            this._uiSfx.attachContext(sharedCtx);
        } else {
            this._uiSfx.unlock();
        }
        this._syncBgmState();
    }

    /** Round 20: Multi-Platform Haptics Engine (WeChat / TapTap Capacitor / Mobile Web / Gamepad dual-rumble)! */
    private _vibrate(style: 'light' | 'medium' | 'heavy'): void {
        if (!this._meta.settings.haptics || this._isShowcaseMode) return;
        try {
            if (this.platform?.adapter?.supportsHaptics) {
                this.platform.vibrate(style);
            } else if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
                navigator.vibrate(style === 'heavy' ? 32 : style === 'medium' ? 18 : 9);
            }
            if (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') {
                const pads = navigator.getGamepads();
                for (let i = 0; i < pads.length; i++) {
                    const gp = pads[i] as (Gamepad & { vibrationActuator?: { playEffect?: (t: string, p: Record<string, number>) => void } }) | null;
                    if (gp?.vibrationActuator?.playEffect) {
                        gp.vibrationActuator.playEffect('dual-rumble', {
                            duration: style === 'heavy' ? 95 : style === 'medium' ? 52 : 24,
                            strongMagnitude: style === 'heavy' ? 0.6 : style === 'medium' ? 0.3 : 0.12,
                            weakMagnitude: style === 'heavy' ? 0.5 : style === 'medium' ? 0.35 : 0.2,
                        });
                        break;
                    }
                }
            }
        } catch {
            // ignore unsupported haptics environments
        }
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
        this._camZoomPunch = 0;
        this._camZoomPunchV = 0;
        this._camShakeX = 0;
        this._camShakeY = 0;
        this._camShakeVx = 0;
        this._camShakeVy = 0;
    }

    private _punchCameraZoom(amount: number): void {
        if (!this._meta.settings.screenShake) return;
        this._camZoomPunch = Math.min(0.08, Math.max(this._camZoomPunch, amount));
        this._camZoomPunchV = Math.max(this._camZoomPunchV, amount * 2.2);
    }

    private _punchCamera(nx: number, ny: number, strength: number): void {
        if (!this._meta.settings.screenShake) return;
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
        this._nearestCrystalDirX = 0;
        this._nearestCrystalDirY = 0;
        this._wasRidingBoost = false;
        this._victoryFireworkStage = 0;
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
        this._flightLiveDrawArmed = false;
        this._flightLiveDrawTouchId = null;
        this._flightTapPending = false;
        this._sfx.resetHarmonicPhrase();
        const clearedLive = this._model.clearLiveRescueStrokes();
        for (const st of clearedLive) {
            this._strokeRenderCache.delete(st);
            this._spawnStrokeDissolvePuffs(st);
        }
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
        this._syncHudLayout();
        const cx = this._hud.dockBtnX0 + 5 * this._hud.dockBtnStep;
        const prevStrokes = this._model.strokes.slice();
        if (this._model.undoStroke()) {
            for (const st of prevStrokes) {
                if (!this._model.strokes.includes(st)) {
                    this._spawnStrokeDissolvePuffs(st);
                }
            }
            this._previewDirty = true;
            this._previewThrottleAccum = 1;
            this._ui.triggerPop('tool_5', cx, this._hud.dockCy, CERAMIC_SKY, 38);
            this._sfx.playUndoPop(false);
        } else {
            this._uiSfx.playClickPop(1.05);
        }
    }

    private _cancelActiveDrag(playFinishJuice = false, clearRightErase = true): void {
        this._flightLiveDrawArmed = false;
        this._flightLiveDrawTouchId = null;
        const wasBulletTime = this._liveBulletTime;
        this._liveBulletTime = false;
        this._livePreviewData = null;
        if (wasBulletTime) {
            this._sfx.playTimeWarp(false);
        }
        if (this._nudgeStroke) {
            const st = this._nudgeStroke;
            if (playFinishJuice && st.points.length >= 2) {
                const ep = this._nudgeEnd === 'start' ? st.points[0] : st.points[st.points.length - 1];
                const pan = this._panFromX(ep.x);
                st.bounceFlash = 0.34;
                st.dryTimer = 0.36;
                this._lastStrokeGlowRef = st;
                this._lastStrokeGlowTimer = 0.56;
                this._sfx.playStrokeFinish(st.kind, pan);
                this._ui.spawnRipple(ep.x, ep.y, st.color, 22);
            }
            this._strokeRenderCache.delete(st);
            this._nudgeStroke = null;
            this._nudgeEnd = null;
            this._nudgeBasePts = [];
            this._previewDirty = true;
            this._previewThrottleAccum = 1;
        }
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
                    stroke.dryTimer = 0.48;
                    stroke.wobbleAmp = 2.6;
                    stroke.wobblePhase = 0.25;
                    stroke.wobbleNx = -dy / len;
                    stroke.wobbleNy = dx / len;
                    stroke.wobbleCenterT = 0.5;
                    this._lastStrokeGlowRef = stroke;
                    this._lastStrokeGlowTimer = 0.68;
                    if (snappedEnd) {
                        this._sfx.playSnapLock(pan);
                        this._vibrate('light');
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
        this._dockSliding = false;
        this._activeTouchId = null;
        this._filteredDrawInit = false;
        if (clearRightErase) this._rightErasing = false;
        this._inkEmptyFeedbackFired = false;
    }

    private _isAnyModalOpen(): boolean {
        return this._levelMenuOpen || this._storyModal !== null || this._settingsOpen;
    }

    private _getLifetimeProgress(): { totalStars: number; totalCrowns: number } {
        return {
            totalStars: this._model.getTotalBestStars() + this._model.endlessTotalStars,
            totalCrowns: this._model.getTotalParCrowns() + this._model.endlessTotalCrowns,
        };
    }

    /** Round 36: Evaluates all 12 launch achievements on clear & pushes unlocks to Steam/TapTap Platform SDK + Banner Queue! */
    private _checkAndUnlockAchievements(): void {
        const earned = Math.max(1, this._model.getCollectedStarCount());
        const parWon = this._model.isParInkEarned();
        const candidates: OrbitAchievementId[] = ['first_flight'];
        if (earned >= 3) candidates.push('perfect_three');
        if (parWon) candidates.push('par_artist');
        if (this._runGrazes >= 1) candidates.push('graze_master');
        if (this._runWarps >= 1) candidates.push('portal_hopper');
        if (this._runBounces >= 2) candidates.push('cloud_acrobat');
        if (this._model.strokes.length === 0) candidates.push('zero_ink_zen');
        if (earned >= 3 && this._runFlightTime > 0 && this._runFlightTime <= 2.6) candidates.push('speed_comet');
        if (this._model.getChapterStars(0).clearedCount >= 12) candidates.push('chapter_one');
        if (this._model.bestEndlessStage >= 10) candidates.push('endless_10');
        if (this._model.bestEndlessStage >= 25) candidates.push('endless_25');
        if (this._model.playMode === 'daily') candidates.push('daily_hero');

        for (let i = 0; i < candidates.length; i++) {
            const unlocked = this._meta.unlockAchievement(candidates[i]);
            if (unlocked) {
                this._achBannerQueue.push(unlocked);
                this.platform?.unlockAchievement(unlocked.id);
            }
        }
    }

    private _openSettingsModal(): void {
        this._cancelActiveDrag();
        this._cancelLaunchWindup();
        this._levelMenuOpen = false;
        this._settingsOpen = true;
        this._settingsAnim = 0;
        this._resetConfirmTimer = 0;
        this._uiSfx.playClickPop(1.08);
        this._syncBgmState();
        this._syncCursorStyle();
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
        this._stageFailStreak = 0;
        this._ddaHintNudged = false;
        this._stageToast = null;
        this._hintRibbonDismissed = false;
        this._model.loadLevel(idx, keepStrokes);
        this._menuKeyIdx = this._model.levelIndex;
        this._menuChapterTab = Math.floor(this._model.levelIndex / 12);
        this._model.solutionHint = getCampaignHintStroke(this._model.levelIndex);
        this._syncSkyBiome();
        this._resetUiAnimState();
        this._syncWeChatShareContext(false);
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

    private _openJourneyMenu(viewOverride?: 'endless' | 'campaign' | 'wardrobe'): void {
        this._cancelActiveDrag();
        this._cancelLaunchWindup();
        this._settingsOpen = false;
        this._selectedAchIdx = null;
        this._uiSfx.playClickPop(1.05);
        this._sfx.setVolumes(this._meta.settings.bgmVolume, this._meta.settings.sfxVolume);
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
            this._L().menuExitSavedToast(this._model.currentEndlessStage),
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
        this._stageFailStreak = 0;
        this._ddaHintNudged = false;
        this._hintRibbonDismissed = safeStage > 6;
        this._model.loadCustomSpec(gen.spec, gen.solution, 'endless', safeStage);
        this._syncSkyBiome();
        this._resetUiAnimState();
        this._syncWeChatShareContext(false);
        if (showFeedback && !this._isShowcaseMode) {
            this._stageTransitionTimer = STAGE_TRANSITION_DUR;
        }
        this._lastEndlessTier = gen.difficulty.tier;
        if (!showFeedback) return;
        const L = this._L();
        const tierName = L.tierNames[Math.max(0, Math.min(4, gen.difficulty.tier - 1))] ?? TIER_NAMES[gen.difficulty.tier];
        if (safeStage === 10) {
            this._showStageToast(L.endlessStage10Toast, '#8B5CF6', '#F5F3FF', true);
            if (!this._isShowcaseMode) {
                this._sfx.playTierFanfare(true);
            }
        } else if (gen.difficulty.isMasterTrial) {
            this._showStageToast(
                L.endlessMasterToast(safeStage, gen.difficulty.tier, tierName, archLabel),
                '#F59E0B',
                '#FEFCE8',
                true
            );
            if (!this._isShowcaseMode) {
                this._sfx.playTierFanfare(true);
            }
        } else if (prevTier > 0 && gen.difficulty.tier > prevTier) {
            this._showStageToast(
                L.endlessTierUpToast(safeStage, gen.difficulty.tier, tierName, archLabel),
                gen.difficulty.color,
                '#F8F6FF',
                false
            );
            if (!this._isShowcaseMode) {
                this._sfx.playTierFanfare(false);
            }
        } else {
            const guideTag = safeStage <= 6 ? L.guideFull : safeStage <= 8 ? L.guideHalf : safeStage === 9 ? L.guideShort : L.guideOff;
            this._showStageToast(
                L.endlessNormalToast(safeStage, gen.difficulty.tier, tierName, archLabel, guideTag),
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
        this._stageFailStreak = 0;
        this._ddaHintNudged = false;
        this._lastEndlessTier = 0;
        this._hintRibbonDismissed = true;
        const L = this._L();
        const dailySpec = { ...gen.spec, name: `${L.modeDaily} · ${daily.dateKey}` };
        this._model.loadCustomSpec(dailySpec, gen.solution, 'daily', 1, daily.dateKey);
        this._syncSkyBiome();
        this._resetUiAnimState();
        this._syncWeChatShareContext(false);
        if (!this._isShowcaseMode) {
            this._stageTransitionTimer = STAGE_TRANSITION_DUR;
        }
        const tierName = L.tierNames[Math.max(0, Math.min(4, gen.difficulty.tier - 1))] ?? TIER_NAMES[gen.difficulty.tier];
        this._showStageToast(
            L.dailyToast(daily.weekdayLabel, gen.difficulty.tier, tierName, archLabel),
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
            this._stageFailStreak = 0;
            this._ddaHintNudged = false;
        }
        this._syncHudLayout();
        this._ui.triggerPop('hint_btn', this._hud.hintX, this._hud.hintY, revealed ? '#FDE047' : CERAMIC_BORDER, 36);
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
        this._inkEmptyToastTimer = 1.15;
        this._inkEmptyToastX = x;
        this._inkEmptyToastY = y;
        this._sfx.playDryNib();
        this._vibrate('light');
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
        const keepSlide = this._dockSliding;
        const keepTid = this._activeTouchId;
        // Switching brush mid-flight keeps the run alive so players can pick Bounce/Boost/Magnet before a Bullet-Time rescue!
        if (!this._model.simulating) {
            this._cancelActiveDrag();
            this._cancelLaunchWindup();
            this._setBuddyScale(1, 1);
        }
        if (keepSlide) {
            this._dockSliding = true;
            this._activeTouchId = keepTid;
        }
        this._model.setBrush(kind);
        this._eraseHoverIdx = -1;
        this._brushIconPop = 1.0;
        this._syncHudLayout();
        const cx = this._hud.dockBtnX0 + slotIdx * this._hud.dockBtnStep;
        this._ui.triggerPop(`tool_${slotIdx}`, cx, this._hud.dockCy, INK_COLORS[kind], 44);
        this._spawnSparks(cx, this._hud.dockCy - 10, INK_COLORS[kind], 4);
        this._uiSfx.playClickPop(pitch);
        this._vibrate('light');
        this._syncCursorStyle();
    }

    private _selectEraseAction(): void {
        const keepSlide = this._dockSliding;
        const keepTid = this._activeTouchId;
        this._cancelActiveDrag();
        this._cancelLaunchWindup();
        if (keepSlide) {
            this._dockSliding = true;
            this._activeTouchId = keepTid;
        }
        if (this._model.simulating) this._model.resetBall(true);
        this._setBuddyScale(1, 1);
        this._model.tool = 'erase';
        this._brushIconPop = 0.85;
        this._syncHudLayout();
        const cx = this._hud.dockBtnX0 + 4 * this._hud.dockBtnStep;
        this._ui.triggerPop('tool_4', cx, this._hud.dockCy, CERAMIC_CORAL, 44);
        this._uiSfx.playClickPop(0.92);
        this._vibrate('light');
        this._syncCursorStyle();
    }

    private _undoAction(): void {
        if (this._hitstop > 0) {
            this._bufferedAction = 'undo';
            this._bufferedActionTimer = INPUT_BUFFER_SEC;
            return;
        }
        this._cancelActiveDrag();
        this._cancelLaunchWindup();
        if (this._model.simulating) {
            this._model.resetBall(true);
            this._snapCameraToEdit();
        }
        this._setBuddyScale(1, 1);
        this._syncHudLayout();
        const cx = this._hud.dockBtnX0 + 5 * this._hud.dockBtnStep;
        const prevStrokes = this._model.strokes.slice();
        if (this._model.undoStroke()) {
            for (const st of prevStrokes) {
                if (!this._model.strokes.includes(st)) {
                    this._spawnStrokeDissolvePuffs(st);
                }
            }
            this._previewDirty = true;
            this._previewThrottleAccum = 1;
            this._inkRefundGlint = 1.0;
            this._inkPctPop = 1.0;
            this._ui.triggerPop('tool_5', cx, this._hud.dockCy, CERAMIC_SKY, 44);
            this._sfx.playUndoPop(false);
            this._vibrate('light');
        } else {
            this._ui.triggerReject('tool_5');
            this._sfx.playSoftReject();
            this._vibrate('light');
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
        this._syncHudLayout();
        const cx = this._hud.dockBtnX0 + 6 * this._hud.dockBtnStep;
        if (this._model.redoStroke()) {
            const restored = this._model.strokes[this._model.strokes.length - 1] ?? null;
            if (restored) {
                restored.bounceFlash = 0.36;
                restored.dryTimer = 0.42;
                this._redoFlashStroke = restored;
                this._redoFlashTimer = 0.48;
                const rp0 = restored.points[0];
                if (rp0) this._ui.spawnRipple(rp0.x, rp0.y, restored.color, 34);
            }
            this._previewDirty = true;
            this._previewThrottleAccum = 1;
            this._inkPctPop = 1.0;
            this._ui.triggerPop('tool_6', cx, this._hud.dockCy, CERAMIC_MINT, 44);
            this._sfx.playUndoPop(true);
            this._vibrate('light');
        } else {
            this._ui.triggerReject('tool_6');
            this._sfx.playSoftReject();
            this._vibrate('light');
        }
    }

    private _resetAction(): void {
        this._cancelActiveDrag();
        this._cancelLaunchWindup();
        this._syncHudLayout();
        const cx = this._hud.dockBtnX0 + 7 * this._hud.dockBtnStep;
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
            this._ui.triggerPop('tool_7', cx, this._hud.dockCy, CERAMIC_GOLD, 42);
            this._uiSfx.playClickPop(0.8);
        } else {
            this._ui.triggerReject('tool_7');
            this._sfx.playSoftReject();
        }
    }

    private _triggerCannonFireAction(): void {
        const fired = this._model.fireActiveCannon();
        if (!fired) return;
        this._onCannonFiredJuice(fired);
    }

    private _onCannonFiredJuice(fired: { idx: number; x: number; y: number; angle: number; color: string }): void {
        const dirX = Math.cos(fired.angle);
        const dirY = Math.sin(fired.angle);
        this._punchCamera(-dirX, -dirY, 7.5);
        this._punchCameraZoom(0.04);
        this._hitstop = 0.044;
        this._vibrate('heavy');
        this._sfx.playCannonBlast(this._panFromX(fired.x));
        this._setBuddyScale(1.36, 0.7, fired.angle);
        this._spawnBurstRing(fired.x + dirX * 32, fired.y + dirY * 32, fired.color, 54, 0.28);
        this._spawnMiniStarConfetti(fired.x + dirX * 34, fired.y + dirY * 34, 12, 230, false);
        this._spawnBoostStreaks(fired.x + dirX * 26, fired.y + dirY * 26, dirX * 720, dirY * 720);
        const isEn = this._meta.settings.language === 'en';
        this._spawnTrickCallout(isEn ? 'STAR BLAST!' : '星炮轰鸣!', fired.x, fired.y - 36, fired.color, '#FFFBEB', '#B45309');
    }

    /** Active Mid-Flight Skill: Quick-tap Star-Hop (星闪微跃) — crisp joyful air-puff dodge/star-snag! */
    private _triggerStarHopAction(tapX?: number, tapY?: number): boolean {
        const hopped = this._model.tryTriggerStarHop(tapX, tapY);
        if (!hopped) return false;
        const pan = this._panFromX(hopped.x);
        this._sfx.playStarHop(pan);
        this._vibrate('medium');
        this._hitstop = Math.max(this._hitstop, 0.032);
        this._punchCamera(0, -1, 3.6);
        this._punchCameraZoom(0.022);
        this._setBuddyScale(0.76, 1.32, Math.atan2(hopped.vy, hopped.vx));
        this._buddyRig.applyImpact(0, -1, 0.72, 0.06);
        this._spawnBurstRing(hopped.x, hopped.y, '#38BDF8', 48, 0.26);
        this._spawnBurstRing(hopped.x, hopped.y, '#FDE047', 34, 0.2);
        this._spawnMiniStarConfetti(hopped.x, hopped.y + 8, 10, 210, false);
        const isEn = this._meta.settings.language === 'en';
        this._spawnTrickCallout(isEn ? '⚡ STAR HOP!' : '⚡ 星闪微跃!', hopped.x, hopped.y - 36, '#0EA5E9', '#F0F9FF', '#0369A1');
        if (this._model.comboCount >= 2) {
            this._comboPop = 1.0;
            this._lastComboShown = this._model.comboCount;
            this._lastTrickFeed = isEn ? 'Star Hop' : '星闪微跃';
            this._lastTrickFeedTimer = 2.4;
            this._sfx.playComboTick(this._model.comboCount, pan);
        }
        return true;
    }

    /** Plays back the winning flight from our zero-GC trajectory ring buffer with celebratory event bursts & climax slow-mo! */
    private _startHighlightReplay(): void {
        if (this._replayLen < 4) return;
        this._replayActive = true;
        this._replayPlayhead = 0;
        this._replayClimaxTimer = 0;
        for (const rev of this._replayEvents) rev.fired = false;
        this._uiSfx.playClickPop(1.16);
        this._syncCursorStyle();
    }

    private _executeImmediateLaunch(): void {
        this._cancelLaunchWindup();
        this._sfx.resetHarmonicPhrase();
        this._isNewEndlessBest = false;
        this._resultBestChimed = false;
        this._feverTriggeredThisRun = false;
        this._liveBulletTime = false;
        this._flightLiveDrawArmed = false;
        this._flightLiveDrawTouchId = null;
        this._livePreviewData = null;
        this._bulletTimeSandMax = this._model.getBulletTimeBudgetSec() + (this._stageFailStreak >= 3 ? 0.35 : 0);
        this._bulletTimeSand = this._bulletTimeSandMax;
        this._replayActive = false;
        this._replayLen = 0;
        this._replayPlayhead = 0;
        this._replayTickSkip = 0;
        this._replayClimaxTimer = 0;
        this._replayEvents.length = 0;
        this._comboPop = 0;
        this._lastComboShown = 0;
        this._lastTrickFeed = '';
        this._lastTrickFeedTimer = 0;
        this._flightTapPending = false;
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
        this._cancelActiveDrag(false);
        this._cancelLaunchWindup();
        this._sfx.resetHarmonicPhrase();
        const clearedLive = this._model.clearLiveRescueStrokes();
        for (const st of clearedLive) {
            this._strokeRenderCache.delete(st);
            this._spawnStrokeDissolvePuffs(st);
        }
        this._liveBulletTime = false;
        this._flightLiveDrawArmed = false;
        this._flightLiveDrawTouchId = null;
        this._livePreviewData = null;
        this._replayActive = false;
        this._replayPlayhead = 0;
        this._replayClimaxTimer = 0;
        this._flightTapPending = false;
        this._bulletTimeSandMax = this._model.getBulletTimeBudgetSec() + (this._stageFailStreak >= 3 ? 0.35 : 0);
        this._bulletTimeSand = this._bulletTimeSandMax;
        this._feverTriggeredThisRun = false;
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
        this._syncHudLayout();
        this._ui.triggerPop('play_btn', this._hud.playX, this._hud.playY, CERAMIC_MINT, 54);
        this._sfx.playChime(340, 0.14, 0.14);
        this._syncCursorStyle();
    }

    private _toggleFastForwardAction(): void {
        const next: 1 | 2 = this._meta.settings.fastForward === 2 ? 1 : 2;
        this._meta.settings.fastForward = next;
        this._meta.save();
        this._syncHudLayout();
        this._ui.triggerPop('speed_btn', this._hud.speedX, this._hud.speedY, next === 2 ? CERAMIC_GOLD : CERAMIC_SKY, 38);
        this._uiSfx.playClickPop(next === 2 ? 1.24 : 0.94);
        this._showStageToast(
            next === 2
                ? this._meta.settings.language === 'en'
                    ? 'Flight Speed: 2× Turbo'
                    : '飞行倍速：2× 疾速模式'
                : this._meta.settings.language === 'en'
                  ? 'Flight Speed: 1× Standard'
                  : '飞行倍速：1× 标准模式',
            next === 2 ? CERAMIC_GOLD : CERAMIC_SKY,
            next === 2 ? '#FFFBEB' : '#F0F9FF',
            false
        );
    }

    private _togglePlayAction(): void {
        if (this._hitstop > 0) {
            this._bufferedAction = 'play';
            this._bufferedActionTimer = INPUT_BUFFER_SEC;
            return;
        }
        this._cancelActiveDrag();
        this._hitstop = 0;
        this._slowMoTimer = 0;
        if (this._model.simulating) {
            this._resetFlightToEdit();
            return;
        }
        this._syncHudLayout();
        if (this._launchWindupActive) {
            this._cancelLaunchWindup();
            this._setBuddyScale(1, 1);
            this._snapCameraToEdit();
            this._ui.triggerPop('play_btn', this._hud.playX, this._hud.playY, CERAMIC_MINT, 46);
            this._sfx.playChime(340, 0.1, 0.1);
            this._syncCursorStyle();
            return;
        }
        this._starPopAnim = [0, 0, 0];
        this._eraseHoverIdx = -1;
        this._ui.triggerPop('play_btn', this._hud.playX, this._hud.playY, CERAMIC_CORAL, 54);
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
        if (!forceImmediate && this._activeStroke && this._previewThrottleAccum < 0.018) return;
        this._previewDirty = false;
        this._previewThrottleAccum = 0;
        const wasWin = this._prevWillWin;
        const previewSteps = this._model.getCampaignPreviewSteps();
        this._previewData = this._model.computePreviewData(previewSteps, this._activeStroke);
        this._prevWillWin = this._previewData.willWin;
        // R80: Delightful Win-Lock shimmer + Goal Planet golden pulse + Play CTA emerald burst the instant sketch solves the level!
        if (!wasWin && this._previewData.willWin && !this._isShowcaseMode && this._model.strokes.length > 0) {
            this._winLockPulse = 1.0;
            this._sfx.playWinLockShimmer();
            this._vibrate('light');
            this._syncHudLayout();
            this._ui.triggerPop('play_btn', this._hud.playX, this._hud.playY, '#34D399', 56);
            const goalPl = this._model.spec.planets.find((p) => p.isGoal);
            if (goalPl) {
                this._spawnBurstRing(goalPl.x, goalPl.y, '#34D399', goalPl.radius + 42, 0.34);
                this._spawnGoldenSparkleBurst(goalPl.x, goalPl.y - goalPl.radius * 0.4, 8, false);
            }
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
            return this._activeDiff.isMasterTrial ? 132 : 120;
        }
        if (this._model.playMode === 'daily' && this._activeDiff) {
            return 132;
        }
        return 0;
    }

    /** Zero-GC edge-to-edge HUD layout engine: stretches cleanly to 20:9 physical edges & WeChat safe areas while scaling gracefully on narrow 16:9 screens! */
    private _syncHudLayout(): void {
        const vb = this._vp
            ? this._vp.virtualBounds
            : { minX: 0, minY: 0, maxX: W, maxY: H, width: W, height: H };
        let hudLeft = vb.minX + 16;
        let hudRight = vb.maxX - 16;
        let dockBottomLift = 0;

        if (this._isWeChatMiniGame) {
            let resolvedRight = false;
            try {
                const wxGlobal = (
                    globalThis as {
                        wx?: {
                            getMenuButtonBoundingClientRect?: () => { left?: number; width?: number };
                            getWindowInfo?: () => { windowWidth?: number; windowHeight?: number; safeArea?: { left?: number; right?: number; bottom?: number } };
                            getSystemInfoSync?: () => { windowWidth?: number; windowHeight?: number; safeArea?: { left?: number; right?: number; bottom?: number } };
                        };
                    }
                ).wx;
                const rect = wxGlobal?.getMenuButtonBoundingClientRect?.();
                const win = wxGlobal?.getWindowInfo?.() ?? wxGlobal?.getSystemInfoSync?.();
                const winW = win?.windowWidth ?? 0;
                const winH = win?.windowHeight ?? 0;
                const stageW = Laya.stage?.width || 0;
                if (winW > 0 && stageW > 0 && this._vp) {
                    const safeCssLeft = win?.safeArea?.left ?? 0;
                    if (safeCssLeft > 4) {
                        const safeStageLeft = (safeCssLeft / winW) * stageW;
                        const safeLeftV = this._vp.stageToVirtual(safeStageLeft, 0).x;
                        hudLeft = Math.max(hudLeft, safeLeftV + 10);
                    }
                    if (rect && typeof rect.left === 'number' && rect.left > 0) {
                        // Reserve 50 CSS px left of WeChat capsule to clear BOTH native capsule AND floating WeChat GameClub/Gamepad button!
                        const safeCssRight = Math.max(0, rect.left - 50);
                        const safeStageRight = (safeCssRight / winW) * stageW;
                        const safeRightV = this._vp.stageToVirtual(safeStageRight, 0).x;
                        hudRight = Math.min(hudRight, safeRightV);
                        resolvedRight = true;
                    }
                    if (winH > 0 && win?.safeArea && typeof win.safeArea.bottom === 'number' && win.safeArea.bottom > 0 && win.safeArea.bottom < winH - 2) {
                        const insetCss = winH - win.safeArea.bottom;
                        dockBottomLift = Math.min(18, (insetCss / winH) * H * 0.62);
                    }
                }
            } catch {
                // fallback below
            }
            if (!resolvedRight) {
                hudRight = Math.min(hudRight, W - 200);
            }
        }

        const availW = Math.max(760, hudRight - hudLeft);
        const s = Math.max(0.76, Math.min(1.0, availW / 1224));
        const h = this._hud;
        const topCy = TOP_CY;
        const gap = 10 * s;

        h.hudLeft = hudLeft;
        h.hudRight = hudRight;
        h.topScale = s;
        h.topCy = topCy;

        h.topLeftW = TOP_LEFT_W * s;
        h.topLeftH = TOP_LEFT_H * s;
        h.topY = topCy - h.topLeftH * 0.5;
        h.topLeftX = hudLeft;
        h.gridHitW = TOP_GRID_HIT_W * s;

        const rawTierW = this._getTierBadgeWidth();
        h.tierW = rawTierW * s;
        h.tierH = TIER_BADGE_H * s;
        h.tierX = h.topLeftX + h.topLeftW + gap;
        h.tierY = topCy - h.tierH * 0.5;

        h.soundR = SOUND_BTN_R * s;
        h.soundX = hudRight - h.soundR;
        h.soundY = topCy;

        h.settingsR = SETTINGS_BTN_R * s;
        h.settingsX = h.soundX - h.soundR - gap - h.settingsR;
        h.settingsY = topCy;

        h.modeW = MODE_PILL_W * s;
        h.modeH = MODE_PILL_H * s;
        h.modeX = h.settingsX - h.settingsR - gap - h.modeW;
        h.modeY = topCy - h.modeH * 0.5;

        h.hintR = HINT_BTN_R * s;
        h.hintX = h.modeX - gap - h.hintR;
        h.hintY = topCy;

        h.inkW = INK_PILL_W * s;
        h.inkH = INK_PILL_H * s;
        h.inkY = topCy - h.inkH * 0.5;
        const leftBound = (h.tierW > 0 ? h.tierX + h.tierW : h.topLeftX + h.topLeftW) + 10 * s;
        const rightBound = (this._model.solutionHint !== null ? h.hintX - h.hintR : h.modeX) - 10 * s;
        const idealInkX = W * 0.5 - h.inkW * 0.5;
        if (idealInkX >= leftBound && idealInkX + h.inkW <= rightBound) {
            h.inkX = idealInkX;
        } else if (rightBound - leftBound >= h.inkW) {
            h.inkX = Math.max(leftBound, Math.min(rightBound - h.inkW, idealInkX));
        } else {
            h.inkX = (leftBound + rightBound - h.inkW) * 0.5;
        }

        // Bottom Dock: Centered on 16:9, ergonomic left/right thumb-zone spread across full 20:9 width (lifts cleanly above iOS Home Bar)!
        const extraWing = Math.max(0, vb.width - W);
        const dockCy = DOCK_CY - dockBottomLift;
        h.dockCy = dockCy;
        h.dockPillW = DOCK_PILL_W;
        h.dockPillH = DOCK_PILL_H;
        h.dockPillY = dockCy - DOCK_PILL_H * 0.5;
        h.dockBtnStep = DOCK_BTN_STEP;
        h.dockBtnR = DOCK_BTN_R;
        h.playR = PLAY_BTN_R;
        h.playY = dockCy;
        h.speedR = SPEED_BTN_R;
        h.speedY = dockCy;
        h.starHopW = 142;
        h.starHopH = 58;
        h.starHopY = dockCy;

        const minDockX = Math.max(vb.minX + 20, hudLeft + 6);
        h.dockPillX = extraWing > 16 ? Math.max(minDockX, DOCK_PILL_X - extraWing * 0.62) : DOCK_PILL_X;
        h.dockBtnX0 = h.dockPillX + 54;

        const rightPlayCap = vb.maxX - 310;
        const minPlayX = h.dockPillX + h.dockPillW + 24 + h.playR;
        const rawPlayX = extraWing > 16 ? Math.min(rightPlayCap, PLAY_BTN_X + extraWing * 0.55) : PLAY_BTN_X;
        h.playX = Math.max(minPlayX, rawPlayX);
        h.speedX = h.playX + 102;
        h.starHopX = h.speedX + 124;

        if (!this._hudInited) {
            this._dockActiveSlideX = h.dockBtnX0;
            this._hudInited = true;
        }
    }

    private _getEventVirtual(e?: Laya.Event): Vec2 {
        if (e && typeof e.stageX === 'number' && typeof e.stageY === 'number' && Number.isFinite(e.stageX) && Number.isFinite(e.stageY)) {
            return this._vp.stageToVirtual(e.stageX, e.stageY);
        }
        return this._vp.getPointerVirtual();
    }

    private _getEventTouchId(e?: Laya.Event): number | null {
        const tid = (e as { touchId?: number } | undefined)?.touchId;
        return typeof tid === 'number' && Number.isFinite(tid) ? tid : null;
    }

    /** Clamp a raw pointer coordinate into safe playable drawing space with smooth adaptive touch lift! */
    private _clampDrawPoint(ptX: number, ptY: number): Vec2 {
        this._syncHudLayout();
        const h = this._hud;
        const drawX = Math.max(12, Math.min(W - 12, ptX));
        const inDockLane = drawX >= h.dockPillX - 10 && drawX <= h.speedX + h.speedR + 10;
        const minDrawY = h.topY + h.topLeftH + 6;
        const maxDrawY = inDockLane ? h.dockPillY - 8 : H - 14;
        // R8: Adaptive touch lift — tapers smoothly near top & bottom borders so edge strokes never feel offset!
        let lift = 0;
        if (this._isTouchPointer) {
            const topFade = Math.max(0, Math.min(1, (ptY - minDrawY) / 48));
            const botFade = Math.max(0.35, Math.min(1, (maxDrawY - ptY) / 54));
            lift = TOUCH_DRAW_LIFT_PX * topFade * botFade;
        }
        const drawY = Math.max(minDrawY, Math.min(maxDrawY, ptY - lift));
        return { x: drawX, y: drawY };
    }

    private _getEraserRadius(): number {
        return this._isTouchPointer ? 36 : 28;
    }

    /** Full-bleed modal dim curtain covering 100% of 20:9 phones with a feathered soft ambient glow (R5 + R59). */
    private _drawFullBleedDim(g: Laya.Graphics, alpha: number, color = '#2E265B'): void {
        const vb = this._vp.virtualBounds;
        VfxDraw.withAlpha(g, alpha, () => {
            g.drawRect(vb.minX - 4, vb.minY - 4, vb.width + 8, vb.height + 8, color);
        });
        VfxDraw.withAlpha(g, alpha * 0.07, () => {
            g.drawCircle(W * 0.5, H * 0.49, 490, '#FFFFFF');
            g.drawCircle(W * 0.5, H * 0.49, 340, '#FFFFFF');
        });
    }

    private _isOverAnyHudElement(px: number, py: number): boolean {
        this._syncHudLayout();
        const h = this._hud;
        if (VfxDraw.hitRect(px, py, h.topLeftX - 4, h.topY - 4, h.topLeftW + 8, h.topLeftH + 8)) return true;
        if (h.tierW > 0 && VfxDraw.hitRect(px, py, h.tierX - 4, h.tierY - 4, h.tierW + 8, h.tierH + 8)) return true;
        if (VfxDraw.hitRect(px, py, h.inkX - 4, h.inkY - 4, h.inkW + 8, h.inkH + 8)) return true;
        const trLeft = (this._model.solutionHint !== null ? h.hintX - h.hintR : h.modeX) - 6;
        const trRight = h.soundX + h.soundR + 6;
        if (VfxDraw.hitRect(px, py, trLeft, h.topY - 4, trRight - trLeft, h.topLeftH + 8)) {
            return true;
        }
        const dockReceded = this._model.simulating && !this._liveBulletTime;
        if (!dockReceded && VfxDraw.hitRect(px, py, h.dockPillX - 6, h.dockPillY - 4, h.dockPillW + 12, h.dockPillH + 10)) return true;
        if (Math.hypot(px - h.playX, py - h.playY) <= h.playR + 10) return true;
        if (Math.hypot(px - h.speedX, py - h.speedY) <= h.speedR + 10) return true;
        if (this._model.simulating && !this._liveBulletTime && this._model.activeCannonIdx < 0) {
            if (VfxDraw.hitRect(px, py, h.starHopX - h.starHopW * 0.5 - 4, h.starHopY - h.starHopH * 0.5 - 4, h.starHopW + 8, h.starHopH + 8)) return true;
        }
        if (this._model.isStalled && VfxDraw.hitRect(px, py, STALL_PILL_X - 4, h.dockPillY - 62 - 4, STALL_PILL_W + 8, STALL_PILL_H + 8)) {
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
        if (typeof document === 'undefined' || !document.body?.style) return;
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

    /**
     * Round 7: Dual Magnetic Snap — docks smoothly onto nearby same-brush stroke endpoints (24px)
     * OR non-bouncy ramp exit lips (22px) so seamless bridges lock effortlessly!
     */
    private _findSnapEndpoint(px: number, py: number, kind: InkKind, maxRadius = 24, includePlatformLips = false): Vec2 | null {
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
        if (includePlatformLips && !bestPt) {
            let lipBest = Math.min(maxRadius, 22);
            for (const plat of this._model.spec.platforms) {
                if (plat.bouncy) continue;
                const cosA = Math.cos(plat.angle);
                const sinA = Math.sin(plat.angle);
                const hw = plat.w * 0.5 + 2;
                const topY = -plat.h * 0.5 + 4;
                for (const dir of [-1, 1]) {
                    const lx = dir * hw;
                    const wx = plat.x + lx * cosA - topY * sinA;
                    const wy = plat.y + lx * sinA + topY * cosA;
                    const d = Math.hypot(px - wx, py - wy);
                    if (d < lipBest && !this._isPointBlockedFromDrawing(wx, wy)) {
                        lipBest = d;
                        bestPt = { x: wx, y: wy };
                    }
                }
            }
        }
        return bestPt;
    }

    private _hitTestUi(px: number, py: number): string | null {
        if (this._settingsOpen) {
            if (Math.hypot(px - SET_CLOSE_X, py - SET_CLOSE_Y) <= SET_CLOSE_R + 8) return 'set_close';
            const dnX = SET_ROW_X + SET_ROW_W - 236;
            const upX = SET_ROW_X + SET_ROW_W - 26;
            const r0y = SET_ROW_Y0;
            if (Math.hypot(px - dnX, py - (r0y + 26)) <= 26) return 'set_bgm_dn';
            if (Math.hypot(px - upX, py - (r0y + 26)) <= 26) return 'set_bgm_up';
            if (VfxDraw.hitRect(px, py, dnX + 24, r0y + 4, upX - dnX - 48, 44)) return 'set_bgm_bar';
            const r1y = SET_ROW_Y0 + SET_ROW_STEP;
            if (Math.hypot(px - dnX, py - (r1y + 26)) <= 26) return 'set_sfx_dn';
            if (Math.hypot(px - upX, py - (r1y + 26)) <= 26) return 'set_sfx_up';
            if (VfxDraw.hitRect(px, py, dnX + 24, r1y + 4, upX - dnX - 48, 44)) return 'set_sfx_bar';
            const r2y = SET_ROW_Y0 + SET_ROW_STEP * 2;
            if (VfxDraw.hitRect(px, py, SET_ROW_X + SET_ROW_W - 152, r2y + 4, 148, 44)) return 'set_shake';
            const r3y = SET_ROW_Y0 + SET_ROW_STEP * 3;
            if (VfxDraw.hitRect(px, py, SET_ROW_X + SET_ROW_W - 152, r3y + 4, 148, 44)) return 'set_haptics';
            const r4y = SET_ROW_Y0 + SET_ROW_STEP * 4;
            for (let q = 0; q < 4; q++) {
                const qx = SET_ROW_X + SET_ROW_W - 304 + q * 77;
                if (VfxDraw.hitRect(px, py, qx, r4y + 4, 72, 44)) return `set_qual_${q}`;
            }
            const r5y = SET_ROW_Y0 + SET_ROW_STEP * 5;
            if (VfxDraw.hitRect(px, py, SET_ROW_X + SET_ROW_W - 236, r5y + 4, 112, 44)) return 'set_lang_zh';
            if (VfxDraw.hitRect(px, py, SET_ROW_X + SET_ROW_W - 116, r5y + 4, 112, 44)) return 'set_lang_en';
            if (VfxDraw.hitRect(px, py, SET_RESET_X - 4, SET_RESET_Y - 4, SET_RESET_W + 8, SET_RESET_H + 8)) return 'set_reset';
            return null;
        }
        if (this._storyModal) {
            if (VfxDraw.hitRect(px, py, STORY_BTN_X - 6, STORY_BTN_Y - 6, STORY_BTN_W + 12, STORY_BTN_H + 12)) return 'story_continue';
            return null;
        }
        if (this._levelMenuOpen) {
            if (Math.hypot(px - MENU_CLOSE_X, py - MENU_CLOSE_Y) <= MENU_CLOSE_R + 8) return 'menu_close';
            if (VfxDraw.hitRect(px, py, MENU_ENDLESS_X, MENU_ENDLESS_Y, MENU_ENDLESS_W, MENU_ENDLESS_H)) return 'menu_endless';
            if (VfxDraw.hitRect(px, py, MENU_CAMP_TAB_X, MENU_CAMP_TAB_Y, MENU_CAMP_TAB_W, MENU_CAMP_TAB_H)) return 'menu_campaign_tab';
            if (VfxDraw.hitRect(px, py, MENU_WARD_TAB_X, MENU_WARD_TAB_Y, MENU_WARD_TAB_W, MENU_WARD_TAB_H)) return 'menu_wardrobe_tab';
            if (VfxDraw.hitRect(px, py, MENU_DAILY_X, MENU_DAILY_Y, MENU_DAILY_W, MENU_DAILY_H)) return 'menu_daily';
            if (this._menuView === 'wardrobe') {
                for (let t = 0; t < BUDDY_THEMES.length; t++) {
                    const bx = MENU_GRID_X0 + t * (MENU_CARD_W + MENU_CARD_GAP_X);
                    if (VfxDraw.hitRect(px, py, bx, WARD_CARD_Y, MENU_CARD_W, WARD_CARD_H)) return `theme_${t}`;
                }
                for (let a = 0; a < ORBIT_ACHIEVEMENTS.length; a++) {
                    const col = a % MENU_COLS;
                    const row = Math.floor(a / MENU_COLS);
                    const ax = MENU_GRID_X0 + col * (MENU_CARD_W + MENU_CARD_GAP_X);
                    const ay = ACH_GRID_Y0 + row * (ACH_CARD_H + ACH_GAP_Y);
                    if (VfxDraw.hitRect(px, py, ax, ay, MENU_CARD_W, ACH_CARD_H)) return `ach_${a}`;
                }
                return null;
            }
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
                const hasReplay = this._replayLen >= 4;
                if (hasReplay) {
                    if (Math.hypot(px - RES_PRI_X, py - RES_BTN_Y) <= RES_PRI_R + 10) return 'res_primary';
                    if (Math.hypot(px - RES_SEC_X, py - RES_BTN_Y) <= RES_SEC_R + 10) return 'res_replay';
                    if (Math.hypot(px - RES_TER_X, py - RES_BTN_Y) <= RES_TER_R + 10) return 'res_secondary';
                    if (Math.hypot(px - RES_GRID_X, py - RES_BTN_Y) <= RES_GRID_R + 10) return 'res_grid';
                } else {
                    if (Math.hypot(px - (W * 0.5 - 116), py - RES_BTN_Y) <= RES_PRI_R + 10) return 'res_primary';
                    if (Math.hypot(px - (W * 0.5 + 16), py - RES_BTN_Y) <= RES_SEC_R + 10) return 'res_secondary';
                    if (Math.hypot(px - (W * 0.5 + 122), py - RES_BTN_Y) <= RES_GRID_R + 10) return 'res_grid';
                }
            } else {
                if (Math.hypot(px - RES_PRI_X, py - RES_BTN_Y) <= RES_PRI_R + 10) return 'res_primary';
                if (Math.hypot(px - RES_SEC_X, py - RES_BTN_Y) <= RES_SEC_R + 10) return 'res_undo';
                if (Math.hypot(px - RES_TER_X, py - RES_BTN_Y) <= RES_TER_R + 10) return 'res_secondary';
                if (Math.hypot(px - RES_GRID_X, py - RES_BTN_Y) <= RES_GRID_R + 10) return 'res_grid';
            }
            return null;
        }

        if (this._model.levelWon || (this._model.levelFailed && this._failRevealTimer > 0)) return null;

        // Top Bar Controls (edge-to-edge thumb-friendly padding, zero dead gaps!)
        this._syncHudLayout();
        const h = this._hud;
        if (VfxDraw.hitRect(px, py, h.topLeftX - 6, h.topY - 6, h.gridHitW + 12, h.topLeftH + 12)) return 'grid_btn';
        if (h.tierW > 0 && VfxDraw.hitRect(px, py, h.tierX - 4, h.tierY - 6, h.tierW + 8, h.tierH + 12)) return 'tier_badge';
        if (this._model.solutionHint !== null && Math.hypot(px - h.hintX, py - h.hintY) <= h.hintR + 8) return 'hint_btn';
        if (VfxDraw.hitRect(px, py, h.modeX - 2, h.modeY - 6, h.modeW * 0.5 + 2, h.modeH + 12)) return 'mode_endless';
        if (VfxDraw.hitRect(px, py, h.modeX + h.modeW * 0.5, h.modeY - 6, h.modeW * 0.5 + 2, h.modeH + 12)) return 'mode_daily';
        if (Math.hypot(px - h.settingsX, py - h.settingsY) <= h.settingsR + 8) return 'settings_btn';
        if (Math.hypot(px - h.soundX, py - h.soundY) <= h.soundR + 8) return 'sound_btn';

        // Stalled quick reset pill
        if (this._model.isStalled && VfxDraw.hitRect(px, py, STALL_PILL_X - 6, h.dockPillY - 62 - 6, STALL_PILL_W + 12, STALL_PILL_H + 12)) {
            return 'stalled_btn';
        }

        // Dedicated Star-Hop pill hit area during flight
        if (this._model.simulating && !this._liveBulletTime && this._model.activeCannonIdx < 0) {
            if (VfxDraw.hitRect(px, py, h.starHopX - h.starHopW * 0.5 - 4, h.starHopY - h.starHopH * 0.5 - 6, h.starHopW + 8, h.starHopH + 12)) return 'star_hop_btn';
        }

        // Bottom Floating 8-Slot Artist Palette (recedes & becomes non-interactive during Flight to free >15% playfield!)
        if (Math.hypot(px - h.playX, py - h.playY) <= h.playR + 10) return 'play_btn';
        if (Math.hypot(px - h.speedX, py - h.speedY) <= h.speedR + 10) return 'speed_btn';
        if (
            (!this._model.simulating || this._liveBulletTime) &&
            py >= h.dockPillY - 8 &&
            py <= h.dockPillY + h.dockPillH + 12 &&
            px >= h.dockPillX - 6 &&
            px <= h.dockPillX + h.dockPillW + 6
        ) {
            const slotIdx = Math.max(0, Math.min(DOCK_SLOT_COUNT - 1, Math.round((px - h.dockBtnX0) / h.dockBtnStep)));
            return `tool_${slotIdx}`;
        }
        return null;
    }

    private _eraseStrokeAtWithJuice(x: number, y: number): boolean {
        const rad = this._getEraserRadius();
        const idx = this._model.findStrokeIndexNear(x, y, rad);
        if (idx < 0) return false;
        const removed = this._model.strokes[idx];
        if (!this._model.eraseNear(x, y, rad)) return false;
        if (removed) {
            this._spawnStrokeDissolvePuffs(removed);
            this._inkRefundGlint = 1.0;
            this._inkPctPop = 1.0;
        }
        this._previewDirty = true;
        this._eraseHoverIdx = this._model.findStrokeIndexNear(x, y, rad);
        this._sfx.playEraseSwoosh();
        this._vibrate('light');
        this._spawnSparks(x, y, '#FDA4AF', 5);
        return true;
    }

    private _onRightDown(e?: Laya.Event): void {
        this._unlockAudio();
        if (!this._titleDismissed) this._titleDismissed = true;
        const pt = this._getEventVirtual(e);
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
        this._eraseHoverIdx = this._model.findStrokeIndexNear(pt.x, pt.y, this._getEraserRadius());
        this._eraseStrokeAtWithJuice(pt.x, pt.y);
        this._syncCursorStyle();
    }

    private _onRightUp(): void {
        if (!this._rightErasing) return;
        this._rightErasing = false;
        this._eraseHoverIdx =
            this._model.tool === 'erase' && !this._isAnyModalOpen() && !this._isShowingResult()
                ? this._model.findStrokeIndexNear(this._pointer.x, this._pointer.y, this._getEraserRadius())
                : -1;
        this._ui.setHover(this._hitTestUi(this._pointer.x, this._pointer.y));
        this._syncCursorStyle();
    }

    private _onDown(e?: Laya.Event): void {
        if ((e?.nativeEvent as MouseEvent | undefined)?.button === 2) {
            this._onRightDown(e);
            return;
        }
        const tid = this._getEventTouchId(e);
        // Protect active drawing/erasing finger from secondary resting palm or stray multi-touch taps!
        if ((this._activeStroke || this._erasing) && this._activeTouchId !== null && tid !== null && tid !== this._activeTouchId) {
            return;
        }
        this._unlockAudio();
        if (!this._titleDismissed) this._titleDismissed = true;
        const pt = this._getEventVirtual(e);
        const vb = this._vp.virtualBounds;
        // Ignore accidental curved-bezel palm touches strictly outside the visible physical viewport
        if (pt.x < vb.minX - 12 || pt.x > vb.maxX + 12 || pt.y < vb.minY - 12 || pt.y > vb.maxY + 12) {
            return;
        }
        this._pointer.x = pt.x;
        this._pointer.y = pt.y;
        this._pointerInCanvas = pt.x >= vb.minX && pt.x <= vb.maxX && pt.y >= vb.minY && pt.y <= vb.maxY;

        // Instantly skip 0.38s Fail-Beat reveal delay on click!
        if (this._model.levelFailed && this._failRevealTimer > 0) {
            this._failRevealTimer = 0;
            this._resultAnim = 0.28;
            this._syncCursorStyle();
            return;
        }

        const hit = this._hitTestUi(pt.x, pt.y);
        this._ui.setPressed(hit);

        if (this._settingsOpen) {
            if (hit === 'set_close' || !VfxDraw.hitRect(pt.x, pt.y, SET_X, SET_Y, SET_W, SET_H)) {
                this._settingsOpen = false;
                this._resetConfirmTimer = 0;
                this._uiSfx.playClickPop(0.86);
                this._syncCursorStyle();
                return;
            }
            if (hit === 'set_bgm_dn' || hit === 'set_bgm_up' || hit === 'set_bgm_bar') {
                if (hit === 'set_bgm_bar') {
                    const barX = SET_ROW_X + SET_ROW_W - 236 + 28;
                    const barW = 236 - 26 - 56;
                    const frac = Math.max(0, Math.min(1, (pt.x - barX) / Math.max(1, barW)));
                    this._meta.settings.bgmVolume = Math.round(frac * 10) / 10;
                } else {
                    const delta = hit === 'set_bgm_up' ? 0.1 : -0.1;
                    this._meta.settings.bgmVolume = Math.round(Math.max(0, Math.min(1, this._meta.settings.bgmVolume + delta)) * 10) / 10;
                }
                this._meta.save();
                this._sfx.setVolumes(this._meta.settings.bgmVolume, this._meta.settings.sfxVolume);
                this._ui.triggerPop(hit, pt.x, pt.y, '#818CF8', 28);
                this._uiSfx.playClickPop(hit === 'set_bgm_dn' ? 0.92 : 1.15);
                this._vibrate('light');
                return;
            }
            if (hit === 'set_sfx_dn' || hit === 'set_sfx_up' || hit === 'set_sfx_bar') {
                if (hit === 'set_sfx_bar') {
                    const barX = SET_ROW_X + SET_ROW_W - 236 + 28;
                    const barW = 236 - 26 - 56;
                    const frac = Math.max(0, Math.min(1, (pt.x - barX) / Math.max(1, barW)));
                    this._meta.settings.sfxVolume = Math.round(frac * 10) / 10;
                } else {
                    const delta = hit === 'set_sfx_up' ? 0.1 : -0.1;
                    this._meta.settings.sfxVolume = Math.round(Math.max(0, Math.min(1, this._meta.settings.sfxVolume + delta)) * 10) / 10;
                }
                this._meta.save();
                this._sfx.setVolumes(this._meta.settings.bgmVolume, this._meta.settings.sfxVolume);
                this._ui.triggerPop(hit, pt.x, pt.y, CERAMIC_MINT, 26);
                this._sfx.playChime(hit === 'set_sfx_dn' ? 520 : 740, 0.08, 0.11);
                this._vibrate('light');
                return;
            }
            if (hit === 'set_shake') {
                this._meta.settings.screenShake = !this._meta.settings.screenShake;
                this._meta.save();
                this._ui.triggerPop(hit, pt.x, pt.y, CERAMIC_SKY, 34);
                this._uiSfx.playClickPop(this._meta.settings.screenShake ? 1.16 : 0.9);
                return;
            }
            if (hit === 'set_haptics') {
                this._meta.settings.haptics = !this._meta.settings.haptics;
                this._meta.save();
                if (this._meta.settings.haptics) this._vibrate('light');
                this._ui.triggerPop(hit, pt.x, pt.y, CERAMIC_SKY, 34);
                this._uiSfx.playClickPop(this._meta.settings.haptics ? 1.16 : 0.9);
                return;
            }
            if (hit && hit.startsWith('set_qual_')) {
                const qi = parseInt(hit.slice(9), 10);
                const qVal = QUALITY_ORDER[qi];
                if (qVal) {
                    this._meta.settings.quality = qVal;
                    this._meta.save();
                    this._effectiveQuality = this._qualityGuard.getEffective(qVal);
                    this._ui.triggerPop(hit, pt.x, pt.y, '#A78BFA', 30);
                    this._uiSfx.playClickPop(1.08 + qi * 0.05);
                }
                return;
            }
            if (hit === 'set_lang_zh' || hit === 'set_lang_en') {
                this._meta.settings.language = hit === 'set_lang_en' ? 'en' : 'zh';
                this._meta.save();
                this._ui.triggerPop(hit, pt.x, pt.y, CERAMIC_GOLD, 34);
                this._uiSfx.playClickPop(1.18);
                return;
            }
            if (hit === 'set_reset') {
                if (this._resetConfirmTimer > 0) {
                    this._resetConfirmTimer = 0;
                    const langKeep = this._meta.settings.language;
                    this._model.resetAllProgress();
                    this._meta.resetAll();
                    this._meta.settings.language = langKeep;
                    this._meta.save();
                    this._rainbowLut.length = 0;
                    this._sfx.setVolumes(this._meta.settings.bgmVolume, this._meta.settings.sfxVolume);
                    this._loadEndlessClean(1, false);
                    this._settingsOpen = false;
                    this._uiSfx.playClickPop(0.8);
                    this._showStageToast(
                        langKeep === 'en' ? 'Local save data reset cleanly.' : '本地存档已重置完毕',
                        CERAMIC_CORAL,
                        '#FFF1F2',
                        false
                    );
                    this._syncCursorStyle();
                } else {
                    this._resetConfirmTimer = 3.5;
                    this._ui.triggerReject('set_reset');
                    this._sfx.playSoftReject();
                }
                return;
            }
            return;
        }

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
                if (this._menuView !== 'endless') this._menuTabAnim = 0;
                this._menuView = 'endless';
                this._selectedAchIdx = null;
                return;
            }
            if (hit === 'menu_campaign_tab') {
                this._ui.triggerPop('menu_campaign_tab', pt.x, pt.y, '#F59E0B', 48);
                this._uiSfx.playClickPop(1.12);
                if (this._menuView !== 'campaign') this._menuTabAnim = 0;
                this._menuView = 'campaign';
                this._selectedAchIdx = null;
                return;
            }
            if (hit === 'menu_wardrobe_tab') {
                this._ui.triggerPop('menu_wardrobe_tab', pt.x, pt.y, '#EC4899', 48);
                this._uiSfx.playClickPop(1.16);
                if (this._menuView !== 'wardrobe') this._menuTabAnim = 0;
                this._menuView = 'wardrobe';
                this._selectedAchIdx = null;
                return;
            }
            if (hit === 'menu_daily') {
                this._ui.triggerPop('menu_daily', pt.x, pt.y, '#FDE047', 54);
                this._uiSfx.playClickPop(1.22);
                this._loadDailyClean();
                this._levelMenuOpen = false;
                this._selectedAchIdx = null;
                this._syncCursorStyle();
                return;
            }
            if (this._menuView === 'wardrobe') {
                if (hit && hit.startsWith('theme_')) {
                    this._selectedAchIdx = null;
                    const ti = parseInt(hit.slice(6), 10);
                    const spec = BUDDY_THEMES[ti];
                    if (spec) {
                        const prog = this._getLifetimeProgress();
                        if (!isBuddyThemeUnlocked(spec, prog.totalStars, prog.totalCrowns)) {
                            this._ui.triggerReject(hit);
                            this._sfx.playSoftReject();
                            const hintMsg = this._meta.settings.language === 'en' ? spec.unlockHintEn : spec.unlockHintZh;
                            this._showStageToast(hintMsg, '#94A3B8', '#F8FAFC', false);
                            return;
                        }
                        this._meta.setTheme(spec.id, prog.totalStars, prog.totalCrowns);
                        this._rainbowLut.length = 0;
                        this._ui.triggerPop(hit, pt.x, pt.y, spec.hatHighlight, 54);
                        this._sfx.playChime(820, 0.12, 0.14);
                        this._vibrate('light');
                        this._spawnMiniStarConfetti(pt.x, pt.y, 14, 175, true);
                    }
                    return;
                }
                if (hit && hit.startsWith('ach_')) {
                    const ai = parseInt(hit.slice(4), 10);
                    if (ai >= 0 && ai < ORBIT_ACHIEVEMENTS.length) {
                        this._selectedAchIdx = this._selectedAchIdx === ai ? null : ai;
                        this._uiSfx.playClickPop(this._selectedAchIdx !== null ? 1.16 : 0.92);
                    }
                    return;
                }
                this._selectedAchIdx = null;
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
                            this._showStageToast(this._L().menuMilestoneLockedToast(ms.stage - 1), '#94A3B8', '#F8FAFC', false);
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
                    if (this._menuChapterTab !== tabIdx) this._menuTabAnim = 0;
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
                    this._showStageToast(this._L().menuLevelLockedToast(idx), '#94A3B8', '#F8FAFC', false);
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
                this._selectedAchIdx = null;
                this._syncCursorStyle();
            }
            return;
        }

        if (this._replayActive) {
            this._replayActive = false;
            this._uiSfx.playClickPop(0.95);
            this._syncCursorStyle();
            return;
        }

        if (this._isShowingResult()) {
            if (hit === 'res_primary') {
                const priX = this._model.levelWon ? (this._replayLen >= 4 ? RES_PRI_X : W * 0.5 - 116) : RES_PRI_X;
                this._ui.triggerPop('res_primary', priX, RES_BTN_Y, CERAMIC_MINT, 54);
                this._uiSfx.playClickPop(1.2);
                if (this._model.levelWon) {
                    this._advanceNextStageAction();
                } else {
                    this._dismissFailToEdit();
                }
                return;
            }
            if (hit === 'res_replay') {
                this._ui.triggerPop('res_replay', RES_SEC_X, RES_BTN_Y, '#818CF8', 46);
                this._startHighlightReplay();
                return;
            }
            if (hit === 'res_undo') {
                this._ui.triggerPop('res_undo', RES_SEC_X, RES_BTN_Y, CERAMIC_SKY, 46);
                this._dismissFailAndUndo();
                return;
            }
            if (hit === 'res_secondary') {
                const secX = this._model.levelWon ? (this._replayLen >= 4 ? RES_TER_X : W * 0.5 + 16) : RES_TER_X;
                this._ui.triggerPop('res_secondary', secX, RES_BTN_Y, CERAMIC_GOLD, 46);
                this._uiSfx.playClickPop(0.9);
                this._resetCurrentSpecClean();
                return;
            }
            if (hit === 'res_grid') {
                const gX = this._model.levelWon ? (this._replayLen >= 4 ? RES_GRID_X : W * 0.5 + 122) : RES_GRID_X;
                this._ui.triggerPop('res_grid', gX, RES_BTN_Y, CERAMIC_SKY, 46);
                this._openJourneyMenu();
                return;
            }
            // R15: Tapping outside the Fail Card smoothly returns to Micro-Edit immediately!
            if (!this._model.levelWon && !VfxDraw.hitRect(pt.x, pt.y, RES_X - 8, RES_Y - 8, RES_W + 16, RES_H + 16)) {
                this._uiSfx.playClickPop(1.08);
                this._dismissFailToEdit();
            }
            return;
        }

        if (this._model.levelWon) return;

        const h = this._hud;
        if (hit === 'grid_btn') {
            this._ui.triggerPop('grid_btn', h.topLeftX + 48 * h.topScale, h.topCy, CERAMIC_BORDER, 38);
            this._openJourneyMenu();
            return;
        }
        if (hit === 'tier_badge' && this._activeDiff) {
            this._ui.triggerPop('tier_badge', h.tierX + h.tierW * 0.5, h.topCy, this._activeDiff.color, 34);
            this._uiSfx.playClickPop(1.12);
            const L = this._L();
            const tierName = L.tierNames[Math.max(0, Math.min(4, this._activeDiff.tier - 1))] ?? TIER_NAMES[this._activeDiff.tier];
            if (this._model.playMode === 'daily') {
                const dailyInfo = this._activeDailyInfo ?? this._getCachedDailySeed();
                this._showStageToast(
                    L.dailyToast(dailyInfo.weekdayLabel, this._activeDiff.tier, tierName, this._activeArchetypeLabel),
                    this._activeDiff.color,
                    '#FFFBEB',
                    false
                );
            } else {
                const toastLabel = this._activeDiff.isMasterTrial
                    ? L.endlessMasterToast(this._model.endlessStage, this._activeDiff.tier, tierName, this._activeArchetypeLabel)
                    : L.endlessNormalToast(
                          this._model.endlessStage,
                          this._activeDiff.tier,
                          tierName,
                          this._activeArchetypeLabel,
                          this._model.endlessStage <= 6
                              ? L.guideFull
                              : this._model.endlessStage <= 8
                                ? L.guideHalf
                                : this._model.endlessStage === 9
                                  ? L.guideShort
                                  : L.guideOff
                      );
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
            this._ui.triggerPop('mode_endless', h.modeX + h.modeW * 0.25, h.topCy, '#818CF8', 38);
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
            this._ui.triggerPop('mode_daily', h.modeX + h.modeW * 0.75, h.topCy, CERAMIC_GOLD, 38);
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
        if (hit === 'settings_btn') {
            this._ui.triggerPop('settings_btn', h.settingsX, h.settingsY, '#A78BFA', 36);
            this._openSettingsModal();
            return;
        }
        if (hit === 'sound_btn') {
            this._sfx.muted = !this._sfx.muted;
            this._uiSfx.muted = this._sfx.muted;
            this._ui.triggerPop('sound_btn', h.soundX, h.soundY, CERAMIC_SKY, 36);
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
        if (hit === 'speed_btn') {
            this._toggleFastForwardAction();
            return;
        }
        if (hit === 'star_hop_btn') {
            if (this._model.simulating && !this._model.levelWon && !this._model.levelFailed && this._model.starHopCharges > 0) {
                this._ui.triggerPop('star_hop_btn', h.starHopX, h.starHopY, '#38BDF8', 46);
                this._triggerStarHopAction();
            }
            return;
        }
        if (hit === 'hint_btn') {
            this._toggleHintAction();
            return;
        }
        if (hit === 'tool_0') {
            this._dockSliding = true;
            this._activeTouchId = tid;
            this._selectBrush('normal', 0, 1.0);
            return;
        }
        if (hit === 'tool_1') {
            this._dockSliding = true;
            this._activeTouchId = tid;
            this._selectBrush('bounce', 1, 1.15);
            return;
        }
        if (hit === 'tool_2') {
            this._dockSliding = true;
            this._activeTouchId = tid;
            this._selectBrush('boost', 2, 1.3);
            return;
        }
        if (hit === 'tool_3') {
            this._dockSliding = true;
            this._activeTouchId = tid;
            this._selectBrush('magnet', 3, 1.42);
            return;
        }
        if (hit === 'tool_4') {
            this._dockSliding = true;
            this._activeTouchId = tid;
            this._selectEraseAction();
            return;
        }
        if (hit === 'tool_5') {
            this._undoAction();
            return;
        }
        if (hit === 'tool_6') {
            this._redoAction();
            return;
        }
        if (hit === 'tool_7') {
            this._resetAction();
            return;
        }

        // Mid-Flight Interactive Magic:
        // 1) If Buddy is loaded inside an Aimed Star Cannon -> TAP ANYWHERE TO BLAST IMMEDIATELY!
        // 2) If Buddy is airborne with Draw tool & ink left -> ENGAGE LIVE BULLET-TIME RESCUE DRAWING!
        // 3) Otherwise -> instant zero-friction reset back to Edit mode!
        if (this._model.simulating || this._launchWindupActive) {
            if (!this._isOverAnyHudElement(pt.x, pt.y)) {
                if (this._model.simulating && this._model.activeCannonIdx >= 0) {
                    this._ui.spawnRipple(pt.x, pt.y, '#F59E0B', 42);
                    this._triggerCannonFireAction();
                    return;
                }
                if (
                    this._model.simulating &&
                    !this._model.levelWon &&
                    !this._model.levelFailed
                ) {
                    this._flightTapPending = true;
                    this._flightTapStartTime = this._time;
                    this._flightTapStartX = pt.x;
                    this._flightTapStartY = pt.y;
                    this._flightTapMoved = false;
                    // Defer Bullet-Time & live rescue stroke until drag >= 10px OR hold >= 140ms so Quick-Tap Star-Hop has ZERO flicker!
                    if (
                        this._model.tool === 'draw' &&
                        this._model.getRemainingInk() >= 12 &&
                        this._bulletTimeSand >= 0.08
                    ) {
                        this._flightLiveDrawArmed = true;
                        this._flightLiveDrawTouchId = tid;
                        this._activeTouchId = tid;
                        return;
                    }
                    // If Star-Hop charge is available (even when out of ink/sand!), fire Star-Hop on quick tap!
                    if (this._model.starHopCharges > 0) {
                        this._flightTapPending = false;
                        this._ui.spawnRipple(pt.x, pt.y, '#38BDF8', 32);
                        this._triggerStarHopAction(pt.x, pt.y);
                        return;
                    }
                }
                this._ui.spawnRipple(pt.x, pt.y, CERAMIC_MINT, 34);
                this._resetFlightToEdit();
            }
            return;
        }

        this._snapCameraToEdit();
        if (this._model.tool === 'draw') {
            // Only ignore touches directly on non-interactive HUD chrome; never silently drop near edges or Buddy!
            if (this._isOverAnyHudElement(pt.x, pt.y)) {
                return;
            }
            // Edit-Mode Endpoint Drag-Nudge: grabbing within 16px of the most recent stroke's start or end smoothly bends/re-aims its tail 35%!
            const lastSt = this._model.strokes[this._model.strokes.length - 1];
            if (lastSt && lastSt.points.length >= 2) {
                const pStart = lastSt.points[0];
                const pEnd = lastSt.points[lastSt.points.length - 1];
                const dStart = Math.hypot(pt.x - pStart.x, pt.y - pStart.y);
                const dEnd = Math.hypot(pt.x - pEnd.x, pt.y - pEnd.y);
                if (Math.min(dStart, dEnd) <= 16) {
                    const nudgeEnd: 'start' | 'end' = dStart <= dEnd ? 'start' : 'end';
                    const ep = nudgeEnd === 'start' ? pStart : pEnd;
                    this._model.pushUndoSnapshot();
                    this._nudgeStroke = lastSt;
                    this._nudgeEnd = nudgeEnd;
                    this._nudgeBasePts = lastSt.points.map((p) => ({ x: p.x, y: p.y }));
                    this._activeTouchId = tid;
                    this._hintRibbonDismissed = true;
                    const pan = this._panFromX(ep.x);
                    this._sfx.playSnapLock(pan);
                    this._vibrate('light');
                    this._spawnBurstRing(ep.x, ep.y, lastSt.color, 26, 0.2);
                    return;
                }
            }
            const clamped = this._clampDrawPoint(pt.x, pt.y);
            let rawX = clamped.x;
            let rawY = clamped.y;
            if (this._isOverBuddyStart(rawX, rawY)) {
                // Smoothly project start point to Buddy's outer safe ring so drawing near Buddy NEVER drops!
                const bs = this._model.spec.ballStart;
                const safeR = ORBIT_BALL_RADIUS + 15;
                let dx = rawX - bs.x;
                let dy = rawY - bs.y;
                const d = Math.hypot(dx, dy);
                if (d < 0.5) {
                    dx = 0.7;
                    dy = 0.71;
                } else {
                    dx /= d;
                    dy /= d;
                }
                const proj = this._clampDrawPoint(bs.x + dx * safeR, bs.y + dy * safeR + (this._isTouchPointer ? TOUCH_DRAW_LIFT_PX : 0));
                rawX = proj.x;
                rawY = proj.y;
                this._buddyStartClampFlash = Math.max(this._buddyStartClampFlash, 0.45);
            }
            const snapPt = this._findSnapEndpoint(rawX, rawY, this._model.inkKind, 24, true);
            const startX = snapPt ? snapPt.x : rawX;
            const startY = snapPt ? snapPt.y : rawY;
            this._inkEmptyFeedbackFired = false;
            this._dragEndSnapPt = null;
            this._wasAboveParOnDrag = this._model.isParInkEarned();
            this._activeStroke = this._model.startStroke(startX, startY);
            if (this._activeStroke) {
                this._activeTouchId = tid;
                this._hintRibbonDismissed = true;
                this._rulerStartPt = { x: startX, y: startY };
                this._lastDrawPt.x = startX;
                this._lastDrawPt.y = startY;
                this._lastDrawTime = this._time;
                const pan = this._panFromX(startX);
                if (snapPt) {
                    this._sfx.playSnapLock(pan);
                    this._vibrate('light');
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
            if (this._isOverAnyHudElement(pt.x, pt.y)) {
                return;
            }
            this._erasing = true;
            this._activeTouchId = tid;
            this._pushEraseRibbonPoint(pt.x, pt.y);
            this._eraseStrokeAtWithJuice(pt.x, pt.y);
        }
    }

    /** Shared stroke-extension core called on BOTH move AND finger-release so fast short flicks NEVER get silently dropped! */
    private _extendActiveStrokeTo(ptX: number, ptY: number): void {
        if (!this._activeStroke) return;
        if (!this._sfx.muted && (!this._sfx.getContext() || this._sfx.getContext()?.state !== 'running')) {
            this._unlockAudio();
        }
        const clamped = this._clampDrawPoint(ptX, ptY);
        // R20: Adaptive 1-Euro-inspired finger smoothing — removes slow micro-tremble while keeping 0-lag raw fast swipes!
        let drawX = clamped.x;
        let drawY = clamped.y;
        if (!this._filteredDrawInit) {
            this._filteredDrawX = drawX;
            this._filteredDrawY = drawY;
            this._filteredDrawInit = true;
        } else if (this._isTouchPointer) {
            const rawStep = Math.hypot(drawX - this._filteredDrawX, drawY - this._filteredDrawY);
            const smoothAlpha = rawStep >= 22 ? 1.0 : Math.max(0.58, 0.58 + (rawStep / 22) * 0.42);
            this._filteredDrawX += (drawX - this._filteredDrawX) * smoothAlpha;
            this._filteredDrawY += (drawY - this._filteredDrawY) * smoothAlpha;
            drawX = this._filteredDrawX;
            drawY = this._filteredDrawY;
        }

        // Protect Buddy's live center in Bullet-Time OR ballStart in Edit mode so strokes never clip Buddy's body!
        const bs = this._liveBulletTime ? this._model.ball : this._model.spec.ballStart;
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
            if (rTotal >= 6) {
                const mult = INK_COST_MULT[this._activeStroke.kind];
                const budgetWithoutThis = Math.max(0, this._model.getRemainingInk() + this._activeStroke.cost);
                const maxLen = budgetWithoutThis / mult;
                const useLen = Math.min(rTotal, maxLen);
                const tx = r0.x + (rdx / rTotal) * useLen;
                const ty = r0.y + (rdy / rTotal) * useLen;
                if (pointToSegmentDistance(bs.x, bs.y, r0.x, r0.y, tx, ty).dist >= safeR - 1.5) {
                    const subSteps = Math.max(2, Math.ceil(useLen / 16));
                    const pts: Vec2[] = [];
                    for (let s = 0; s <= subSteps; s++) {
                        const f = s / subSteps;
                        pts.push({ x: r0.x + (tx - r0.x) * f, y: r0.y + (ty - r0.y) * f });
                    }
                    this._activeStroke.points = pts;
                    this._activeStroke.length = useLen;
                    this._activeStroke.cost = useLen < rTotal ? budgetWithoutThis : useLen * mult;
                    extended = moveDist >= 4;
                }
            }
        } else {
            extended = this._model.extendStroke(this._activeStroke, drawX, drawY);
        }

        if (extended) {
            this._previewDirty = true;
            if (this._liveBulletTime) {
                this._livePreviewData = this._model.computeMidFlightPreviewData(105, this._activeStroke);
            }
            const elapsed = Math.max(0.012, this._time - this._lastDrawTime);
            const drawSpeed = moveDist / elapsed;
            const prog = Math.min(1, this._activeStroke.length / Math.max(260, this._model.spec.inkBudget * 0.45));
            const panNow = this._panFromX(drawX);
            this._sfx.playDrawTick(this._activeStroke.kind, drawSpeed, prog, panNow);
            this._sfx.playDrawNote(drawY / H, this._activeStroke.kind, Math.min(1, drawSpeed / 900), panNow);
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
        } else if (moveDist >= 8 && this._model.getRemainingInk() < 2.0 && !this._inkEmptyFeedbackFired) {
            this._inkEmptyFeedbackFired = true;
            this._triggerInkEmptyFeedback(drawX, drawY);
        }
    }

    /** Engages deferred mid-flight Bullet-Time & live rescue stroke once drag >= 10px OR hold >= 140ms! */
    private _engageDeferredLiveDraw(curX: number, curY: number): boolean {
        if (!this._flightLiveDrawArmed) return false;
        const tid = this._flightLiveDrawTouchId;
        this._flightLiveDrawArmed = false;
        this._flightLiveDrawTouchId = null;
        if (
            !this._model.simulating ||
            this._model.levelWon ||
            this._model.levelFailed ||
            this._model.tool !== 'draw' ||
            this._model.getRemainingInk() < 12 ||
            this._bulletTimeSand < 0.08
        ) {
            return false;
        }
        const clamped = this._clampDrawPoint(this._flightTapStartX, this._flightTapStartY);
        const rawX = clamped.x;
        const rawY = clamped.y;
        const liveStroke = this._model.startStroke(rawX, rawY, undefined, true);
        if (!liveStroke) return false;
        this._liveBulletTime = true;
        this._activeStroke = liveStroke;
        this._activeTouchId = tid;
        this._hintRibbonDismissed = true;
        this._rulerStartPt = { x: rawX, y: rawY };
        this._lastDrawPt.x = rawX;
        this._lastDrawPt.y = rawY;
        this._lastDrawTime = this._time;
        this._inkEmptyFeedbackFired = false;
        this._dragEndSnapPt = null;
        this._sfx.playTimeWarp(true);
        this._ui.spawnRipple(rawX, rawY, liveStroke.color, 30);
        this._livePreviewData = this._model.computeMidFlightPreviewData(105, liveStroke);
        if (Math.hypot(curX - this._flightTapStartX, curY - this._flightTapStartY) >= 4) {
            this._extendActiveStrokeTo(curX, curY);
        }
        return true;
    }

    /** Smoothly bends/re-aims the last 35% of the most recent stroke in real time with live sightline preview! */
    private _applyEndpointNudge(ptX: number, ptY: number): void {
        const st = this._nudgeStroke;
        const end = this._nudgeEnd;
        const base = this._nudgeBasePts;
        if (!st || !end || base.length < 2) return;
        const clamped = this._clampDrawPoint(ptX, ptY);
        let tx = clamped.x;
        let ty = clamped.y;
        const bs = this._model.spec.ballStart;
        const safeR = ORBIT_BALL_RADIUS + 12;
        const dBuddy = Math.hypot(tx - bs.x, ty - bs.y);
        if (dBuddy < safeR) {
            const nx = dBuddy > 0.01 ? (tx - bs.x) / dBuddy : 1;
            const ny = dBuddy > 0.01 ? (ty - bs.y) / dBuddy : 0;
            tx = bs.x + nx * safeR;
            ty = bs.y + ny * safeR;
            this._buddyStartClampFlash = Math.max(this._buddyStartClampFlash, 0.45);
        }
        const n = base.length;
        const cumLen: number[] = new Array(n);
        cumLen[0] = 0;
        for (let i = 1; i < n; i++) {
            cumLen[i] = cumLen[i - 1] + Math.hypot(base[i].x - base[i - 1].x, base[i].y - base[i - 1].y);
        }
        const totalBaseLen = Math.max(1e-3, cumLen[n - 1]);
        const anchorBase = end === 'start' ? base[0] : base[n - 1];
        const rawDx = tx - anchorBase.x;
        const rawDy = ty - anchorBase.y;
        const mult = INK_COST_MULT[st.kind];
        const budgetWithoutThis = Math.max(st.cost, this._model.getRemainingInk() + st.cost);
        const buildPts = (scale: number): { pts: Vec2[]; len: number; cost: number; clipsBuddy: boolean } => {
            const pts: Vec2[] = new Array(n);
            const dx = rawDx * scale;
            const dy = rawDy * scale;
            for (let i = 0; i < n; i++) {
                const u = n === 2 ? i : cumLen[i] / totalBaseLen;
                let w = 0;
                if (end === 'end') {
                    if (u >= 0.65) {
                        const t = Math.min(1, (u - 0.65) / 0.35);
                        w = t * t * (3 - 2 * t);
                    }
                } else {
                    if (u <= 0.35) {
                        const t = Math.min(1, (0.35 - u) / 0.35);
                        w = t * t * (3 - 2 * t);
                    }
                }
                pts[i] = { x: base[i].x + dx * w, y: base[i].y + dy * w };
            }
            let len = 0;
            let clipsBuddy = false;
            for (let i = 1; i < n; i++) {
                len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
                if (pointToSegmentDistance(bs.x, bs.y, pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y).dist < safeR - 2) {
                    clipsBuddy = true;
                }
            }
            return { pts, len, cost: len * mult, clipsBuddy };
        };
        let cand = buildPts(1.0);
        if (cand.cost > budgetWithoutThis || cand.clipsBuddy) {
            let lo = 0;
            let hi = 1;
            let best = buildPts(0);
            for (let iter = 0; iter < 8; iter++) {
                const mid = (lo + hi) * 0.5;
                const probe = buildPts(mid);
                if (probe.cost <= budgetWithoutThis + 0.5 && !probe.clipsBuddy) {
                    best = probe;
                    lo = mid;
                } else {
                    hi = mid;
                }
            }
            cand = best;
        }
        st.points = cand.pts;
        st.length = cand.len;
        st.cost = Math.min(budgetWithoutThis, cand.cost);
        st.bounceFlash = 0.16;
        this._strokeRenderCache.delete(st);
        this._previewDirty = true;
        this._previewThrottleAccum = 1;
    }

    private _onMove(e?: Laya.Event): void {
        const tid = this._getEventTouchId(e);
        if (
            (this._activeStroke || this._erasing || this._dockSliding || this._nudgeStroke || this._flightLiveDrawArmed) &&
            this._activeTouchId !== null &&
            tid !== null &&
            tid !== this._activeTouchId
        ) {
            return;
        }
        const pt = this._getEventVirtual(e);
        const vb = this._vp.virtualBounds;
        this._pointer.x = pt.x;
        this._pointer.y = pt.y;
        this._pointerInCanvas = pt.x >= vb.minX && pt.x <= vb.maxX && pt.y >= vb.minY && pt.y <= vb.maxY;

        // Edit-Mode Endpoint Drag-Nudge live update!
        if (this._nudgeStroke) {
            this._applyEndpointNudge(pt.x, pt.y);
            return;
        }

        // Deferred mid-flight Bullet-Time trigger once pointer drags >= 10px!
        if (this._flightLiveDrawArmed) {
            if (Math.hypot(pt.x - this._flightTapStartX, pt.y - this._flightTapStartY) >= 10) {
                this._flightTapMoved = true;
                this._engageDeferredLiveDraw(pt.x, pt.y);
            }
            return;
        }

        // R10: Smooth Touch-Slide Brush Selection across the Bottom Artist Dock!
        if (this._dockSliding) {
            this._syncHudLayout();
            const h = this._hud;
            if (pt.y >= h.dockPillY - 18 && pt.y <= h.dockPillY + h.dockPillH + 16 && pt.x >= h.dockPillX - 8 && pt.x <= h.dockBtnX0 + 4.5 * h.dockBtnStep) {
                const slotIdx = Math.max(0, Math.min(4, Math.round((pt.x - h.dockBtnX0) / h.dockBtnStep)));
                if (slotIdx === 0 && (this._model.tool !== 'draw' || this._model.inkKind !== 'normal')) this._selectBrush('normal', 0, 1.0);
                else if (slotIdx === 1 && (this._model.tool !== 'draw' || this._model.inkKind !== 'bounce')) this._selectBrush('bounce', 1, 1.15);
                else if (slotIdx === 2 && (this._model.tool !== 'draw' || this._model.inkKind !== 'boost')) this._selectBrush('boost', 2, 1.3);
                else if (slotIdx === 3 && (this._model.tool !== 'draw' || this._model.inkKind !== 'magnet')) this._selectBrush('magnet', 3, 1.42);
                else if (slotIdx === 4 && this._model.tool !== 'erase') this._selectEraseAction();
            }
            return;
        }

        if (!this._activeStroke && !this._erasing && !this._rightErasing) {
            const hit = this._hitTestUi(pt.x, pt.y);
            if (this._ui.setHover(hit)) {
                this._uiSfx.playHoverTick();
            }
            this._syncCursorStyle();
        }
        if ((this._model.simulating || this._launchWindupActive) && !this._liveBulletTime) {
            this._eraseHoverIdx = -1;
            return;
        }
        if ((this._model.tool === 'erase' || this._rightErasing) && !this._isAnyModalOpen() && !this._isShowingResult()) {
            this._eraseHoverIdx = this._model.findStrokeIndexNear(pt.x, pt.y, this._getEraserRadius());
        } else {
            this._eraseHoverIdx = -1;
        }

        if (this._flightTapPending && Math.hypot(pt.x - this._flightTapStartX, pt.y - this._flightTapStartY) >= 10) {
            this._flightTapMoved = true;
        }
        if (this._activeStroke) {
            this._extendActiveStrokeTo(pt.x, pt.y);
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
        const tid = this._getEventTouchId(e);
        // Never let a lifting resting palm abort the active drawing finger's stroke!
        if (
            (this._activeStroke || this._erasing || this._nudgeStroke || this._flightLiveDrawArmed) &&
            this._activeTouchId !== null &&
            tid !== null &&
            tid !== this._activeTouchId
        ) {
            return;
        }
        const pt = this._getEventVirtual(e);
        this._pointer.x = pt.x;
        this._pointer.y = pt.y;
        this._ui.setPressed(null);

        // Quick-Tap during Flight while Bullet-Time draw was still deferred (< 140ms & < 10px): clean Star-Hop with ZERO flash!
        if (this._flightLiveDrawArmed) {
            const tapX = this._flightTapStartX;
            const tapY = this._flightTapStartY;
            this._flightLiveDrawArmed = false;
            this._flightLiveDrawTouchId = null;
            this._flightTapPending = false;
            this._activeTouchId = null;
            if (this._model.simulating && !this._model.levelWon && !this._model.levelFailed) {
                if (this._model.starHopCharges > 0) {
                    this._ui.spawnRipple(tapX, tapY, '#38BDF8', 32);
                    this._triggerStarHopAction(tapX, tapY);
                }
            }
            if (this._pointerInCanvas) {
                this._ui.setHover(this._hitTestUi(this._pointer.x, this._pointer.y));
            }
            this._syncCursorStyle();
            return;
        }

        // Quick-Tap fallback if bullet-time engaged right at edge of release with tiny stub stroke
        const releaseDistFromFlightTap = Math.hypot(pt.x - this._flightTapStartX, pt.y - this._flightTapStartY);
        const wasQuickFlightTap =
            this._flightTapPending &&
            !this._flightTapMoved &&
            releaseDistFromFlightTap < 10 &&
            this._time - this._flightTapStartTime <= 0.14 &&
            this._model.simulating &&
            !this._model.levelWon &&
            !this._model.levelFailed &&
            (!this._activeStroke || this._activeStroke.points.length <= 2);
        const tapX = this._flightTapStartX;
        const tapY = this._flightTapStartY;
        this._flightTapPending = false;
        if (wasQuickFlightTap && this._activeStroke) {
            this._model.abortStroke(this._activeStroke);
            this._activeStroke = null;
        } else if (this._activeStroke) {
            // Flush final release point BEFORE committing so fast 1-frame flicks NEVER abort with points.length < 2!
            this._extendActiveStrokeTo(pt.x, pt.y);
        }
        // Preserve active right-click erase if user releases LMB while holding RMB!
        this._cancelActiveDrag(true, false);
        if (wasQuickFlightTap) {
            this._triggerStarHopAction(tapX, tapY);
        }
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
        // On touch devices, Laya fires synthetic MOUSE_OUT during touch roll-over; never abort an active touch drag!
        if (this._isTouchPointer && (this._activeStroke || this._erasing)) return;
        this._onPointerExit();
    }

    private _onFrame(rawDt: number): void {
        // Round 44: Skip physics accumulation when tab is backgrounded (prevents catch-up spikes!)
        if (typeof document !== 'undefined' && document.hidden) {
            this._accum = 0;
            return;
        }
        // Round 43: tick 3-tier FPS auto-quality monitor on raw frame delta + sync adaptive DPR cap!
        const nextQual = this._qualityGuard.tick(rawDt, this._meta.settings.quality);
        if (nextQual !== this._effectiveQuality) {
            this._effectiveQuality = nextQual;
            this._syncQualityDprCap();
        }
        const dt = Math.min(ORBIT_MAX_FRAME_DT, Math.max(0, rawDt));
        // Round 10: Deterministic 2x Flight Turbo (executes exact fixed 60Hz steps, zero physics drift!)
        const turboActive =
            this._meta.settings.fastForward === 2 &&
            this._model.simulating &&
            !this._model.levelWon &&
            !this._model.levelFailed &&
            !this._launchWindupActive &&
            this._slowMoTimer <= 0 &&
            this._hitstop <= 0;
        this._accum += turboActive ? dt * 2 : dt;
        const maxSteps = turboActive ? 8 : 4;
        let steps = 0;
        while (this._accum >= ORBIT_FIXED_DT && steps < maxSteps) {
            this._stepFixed(ORBIT_FIXED_DT);
            this._accum -= ORBIT_FIXED_DT;
            steps++;
        }
        if (steps === maxSteps && this._accum > ORBIT_FIXED_DT) this._accum = 0;
        if (!this._model.simulating) this._refreshPreviewIfNeeded();
        this._render(this._accum / ORBIT_FIXED_DT);
    }

    /** Dynamically adjusts Retina DPR cap (2.0 High / 1.5 Medium / 1.0 Low) when QualityGuard shifts tiers. */
    private _syncQualityDprCap(): void {
        const targetCap = this._effectiveQuality === 'low' ? 1.0 : this._effectiveQuality === 'medium' ? 1.5 : 2.0;
        if (Math.abs(targetCap - this._appliedDprCap) < 0.05) return;
        this._appliedDprCap = targetCap;
        const g = globalThis as { __ORBIT_DPR_CAP__?: number };
        g.__ORBIT_DPR_CAP__ = targetCap;
        try {
            if (Laya.stage && Laya.Browser && typeof Laya.stage.setScreenSize === 'function') {
                Laya.stage.setScreenSize(Laya.Browser.width, Laya.Browser.height);
                this._vp?.resize();
            }
        } catch {
            // ignore headless test env
        }
    }

    private _stepFixed(dt: number): void {
        this._prevCamX = this._camX;
        this._prevCamY = this._camY;
        this._prevCamZoom = this._camZoom;
        this._time += dt;
        this._previewThrottleAccum += dt;
        if (this._brushIconPop > 0) this._brushIconPop = Math.max(0, this._brushIconPop - dt * 4.5);
        if (this._inkPctPop > 0) this._inkPctPop = Math.max(0, this._inkPctPop - dt * 4.2);
        if (this._menuTabAnim < 1) this._menuTabAnim = Math.min(1, this._menuTabAnim + dt * 6.2);
        if (this._lastStrokeGlowTimer > 0) this._lastStrokeGlowTimer = Math.max(0, this._lastStrokeGlowTimer - dt);
        if (this._inkEmptyToastTimer > 0) this._inkEmptyToastTimer = Math.max(0, this._inkEmptyToastTimer - dt);
        if (this._gutsFlashTimer > 0) this._gutsFlashTimer = Math.max(0, this._gutsFlashTimer - dt);
        if (this._cloneRelayBeamTimer > 0) this._cloneRelayBeamTimer = Math.max(0, this._cloneRelayBeamTimer - dt);
        if (this._redoFlashTimer > 0) {
            this._redoFlashTimer = Math.max(0, this._redoFlashTimer - dt);
            if (this._redoFlashTimer <= 0) this._redoFlashStroke = null;
        }
        // R33: Smooth exponential-damped active brush selection slide in bottom dock!
        const activeSlotIdx =
            this._model.tool === 'erase'
                ? 4
                : this._model.inkKind === 'bounce'
                  ? 1
                  : this._model.inkKind === 'boost'
                    ? 2
                    : this._model.inkKind === 'magnet'
                      ? 3
                      : 0;
        this._syncHudLayout();
        const targetSlideX = this._hud.dockBtnX0 + activeSlotIdx * this._hud.dockBtnStep;
        this._dockActiveSlideX += (targetSlideX - this._dockActiveSlideX) * (1 - Math.exp(-dt / 0.055));
        // R43: Smooth fade-out on bottom onboarding hint ribbon!
        const wantRibbon =
            (this._model.playMode === 'campaign' || (this._model.playMode === 'endless' && this._model.endlessStage <= 10)) &&
            !this._hintRibbonDismissed &&
            !this._isShowcaseMode &&
            !this._model.simulating &&
            !this._model.levelWon &&
            !this._model.levelFailed &&
            !this._isAnyModalOpen() &&
            this._model.strokes.length === 0 &&
            Boolean(this._model.spec.hint);
        this._hintRibbonAlpha += ((wantRibbon ? 1 : 0) - this._hintRibbonAlpha) * Math.min(1, dt * 8.5);
        if (this._stageTransitionTimer > 0) {
            this._stageTransitionTimer = Math.max(0, this._stageTransitionTimer - dt);
        }
        if (this._titleDismissed && this._titleOverlayAlpha > 0) {
            this._titleOverlayAlpha = Math.max(0, this._titleOverlayAlpha - dt * 3.8);
        }
        // Round 4: Idle pondering micro-life timer in Edit mode (reset on any stroke, click, launch, or modal)
        if (!this._model.simulating && !this._model.levelWon && !this._model.levelFailed && !this._activeStroke && !this._isAnyModalOpen()) {
            this._idleThinkTimer = Math.min(30, this._idleThinkTimer + dt);
        } else {
            this._idleThinkTimer = 0;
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
        this._pollGamepad();

        this._dailySeedRefreshAccum += dt;
        if (this._dailySeedRefreshAccum >= 60) {
            this._sfx.setVolumes(this._meta.settings.bgmVolume, this._meta.settings.sfxVolume);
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
        if (this._inkRefundGlint > 0) {
            this._inkRefundGlint = Math.max(0, this._inkRefundGlint - dt * 2.4);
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

        // Deferred Bullet-Time engagement after 140ms hold during Flight (zero flicker on quick tap!)
        if (this._flightLiveDrawArmed) {
            if (!this._model.simulating || this._model.levelWon || this._model.levelFailed) {
                this._flightLiveDrawArmed = false;
                this._flightLiveDrawTouchId = null;
            } else if (this._time - this._flightTapStartTime >= 0.14) {
                this._flightTapMoved = true;
                this._engageDeferredLiveDraw(this._pointer.x, this._pointer.y);
            }
        }
        // Smooth Cinematic Flight HUD Auto-Recede for the Edit-only Brush Dock (frees >15% playfield!)
        const wantDockRecede = this._model.simulating && !this._liveBulletTime && !this._isShowingResult() ? 1 : 0;
        this._dockRecedeT += (wantDockRecede - this._dockRecedeT) * Math.min(1, dt * 8.5);

        const inSlowMo = this._slowMoTimer > 0 || this._liveBulletTime;
        this._sfx.setSlowMoFilter(inSlowMo);
        if (this._slowMoTimer > 0) {
            this._slowMoTimer = Math.max(0, this._slowMoTimer - dt);
        }
        if (this._liveBulletTime) {
            this._bulletTimeSand = Math.max(0, this._bulletTimeSand - dt);
            if (this._bulletTimeSand <= 0) {
                this._cancelActiveDrag(true, false);
            }
        }
        this._bulletTimeAlpha += ((this._liveBulletTime ? 1 : 0) - this._bulletTimeAlpha) * Math.min(1, dt * 16);
        if (this._inkRefillFlash > 0) this._inkRefillFlash = Math.max(0, this._inkRefillFlash - dt * 2.6);
        if (this._gravityFlipFlash > 0) this._gravityFlipFlash = Math.max(0, this._gravityFlipFlash - dt * 2.4);
        if (this._comboPop > 0) this._comboPop = Math.max(0, this._comboPop - dt * 3.2);
        if (this._lastTrickFeedTimer > 0) this._lastTrickFeedTimer = Math.max(0, this._lastTrickFeedTimer - dt);
        if (this._replayActive) {
            if (this._replayClimaxTimer > 0) {
                this._replayClimaxTimer = Math.max(0, this._replayClimaxTimer - dt);
            }
            const nearEnd = this._replayLen > 16 && this._replayPlayhead >= this._replayLen - 16;
            const rate = nearEnd || this._replayClimaxTimer > 0 ? 36 * 0.45 : 36;
            this._replayPlayhead += dt * rate;
            // Celebratory highlight replay bursts + subtle 0.45x climax slow-mo on key moments!
            for (const rev of this._replayEvents) {
                if (!rev.fired && this._replayPlayhead >= rev.frameIdx) {
                    rev.fired = true;
                    if (rev.kind === 'bomb') {
                        this._replayClimaxTimer = Math.max(this._replayClimaxTimer, 0.34);
                        this._spawnBurstRing(rev.x, rev.y, rev.color, 96, 0.42);
                        this._spawnBurstRing(rev.x, rev.y, '#FDE047', 64, 0.3);
                        this._spawnMiniStarConfetti(rev.x, rev.y, 18, 280, false);
                        this._sfx.playChime(880, 0.08, 0.14);
                    } else if (rev.kind === 'shatter') {
                        this._replayClimaxTimer = Math.max(this._replayClimaxTimer, 0.28);
                        this._spawnBurstRing(rev.x, rev.y, rev.color, 72, 0.34);
                        this._spawnCrystalShards(rev.x, rev.y, 14);
                        this._sfx.playChime(1046, 0.07, 0.12);
                    } else if (rev.kind === 'split') {
                        this._replayClimaxTimer = Math.max(this._replayClimaxTimer, 0.26);
                        this._spawnBurstRing(rev.x, rev.y, rev.color, 70, 0.32);
                        this._spawnMiniStarConfetti(rev.x, rev.y, 12, 220, false);
                        this._sfx.playChime(988, 0.07, 0.12);
                    } else if (rev.kind === 'star') {
                        this._replayClimaxTimer = Math.max(this._replayClimaxTimer, 0.16);
                        this._spawnBurstRing(rev.x, rev.y, '#FACC15', 52, 0.3);
                        this._spawnMiniStarConfetti(rev.x, rev.y, 12, 180, false);
                        this._sfx.playChime(1174, 0.06, 0.1);
                    } else if (rev.kind === 'bumper') {
                        this._spawnBurstRing(rev.x, rev.y, rev.color, 58, 0.28);
                        this._spawnSparks(rev.x, rev.y, rev.color, 8);
                    }
                }
            }
            if (this._replayPlayhead >= this._replayLen - 1) {
                this._replayActive = false;
                this._replayPlayhead = 0;
                this._replayClimaxTimer = 0;
            }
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
        if (this._settingsOpen) {
            this._settingsAnim = Math.min(1, this._settingsAnim + dt * 4.2);
            if (this._resetConfirmTimer > 0) {
                this._resetConfirmTimer = Math.max(0, this._resetConfirmTimer - dt);
            }
        }
        if (this._storyModal) {
            this._storyAnim = Math.min(1, this._storyAnim + dt * 3.6);
        }
        // Round 37: Non-blocking Achievement Unlock Corner Banner queue tick
        if (this._achBanner) {
            this._achBanner.life -= dt;
            if (this._achBanner.life <= 0) this._achBanner = null;
        }
        if (!this._achBanner && this._achBannerQueue.length > 0 && !this._isShowcaseMode) {
            const nextAch = this._achBannerQueue.shift();
            if (nextAch) {
                this._achBanner = { spec: nextAch, life: 2.8, maxLife: 2.8 };
                this._sfx.playAchievementChime();
                this._vibrate('light');
            }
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

        // Round 6: Graded micro-hitstop + zero-swallow Input Buffer consumption on exact recovery frame!
        if (this._bufferedActionTimer > 0) {
            this._bufferedActionTimer = Math.max(0, this._bufferedActionTimer - dt);
            if (this._bufferedActionTimer <= 0) this._bufferedAction = null;
        }
        if (this._hitstop > 0) {
            this._hitstop = Math.max(0, this._hitstop - dt);
            return;
        }
        if (this._bufferedAction) {
            const act = this._bufferedAction;
            this._bufferedAction = null;
            this._bufferedActionTimer = 0;
            if (act === 'play') this._togglePlayAction();
            else if (act === 'undo') this._undoAction();
            return;
        }

        const simDt = this._liveBulletTime ? dt * BULLET_TIME_SCALE : inSlowMo ? dt * CELEBRATION_SLOWMO_SCALE : dt;

        if (this._model.levelWon) {
            this._model.stepStrokeSprings(dt);
            if (this._model.victoryTimer > 0) {
                this._model.stepVictoryOrbit(simDt);
                if (Math.random() < 0.62) {
                    this._spawnMiniStarConfetti(this._model.ball.x, this._model.ball.y, 2, 145, false);
                }
                // Round 25: Staggered Victory Pastel Firework Bursts around Goal Planet during 0.55s celebration!
                const goalPl = this._model.spec.planets.find((p) => p.isGoal);
                if (goalPl) {
                    if (this._victoryFireworkStage === 0 && this._model.victoryTimer <= 0.38) {
                        this._victoryFireworkStage = 1;
                        this._spawnMiniStarConfetti(goalPl.x - goalPl.radius * 1.15, goalPl.y - goalPl.radius * 0.95, 14, 210, false);
                        this._spawnBurstRing(goalPl.x - goalPl.radius * 1.15, goalPl.y - goalPl.radius * 0.95, '#F472B6', 44, 0.32);
                    } else if (this._victoryFireworkStage === 1 && this._model.victoryTimer <= 0.18) {
                        this._victoryFireworkStage = 2;
                        this._spawnMiniStarConfetti(goalPl.x + goalPl.radius * 1.15, goalPl.y - goalPl.radius * 0.85, 16, 225, false);
                        this._spawnGoldenSparkleBurst(goalPl.x, goalPl.y - goalPl.radius - 18, 12, false);
                        this._spawnBurstRing(goalPl.x + goalPl.radius * 1.15, goalPl.y - goalPl.radius * 0.85, '#38BDF8', 48, 0.32);
                    }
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
                this._hitstop = HITSTOP_BOUNCE_SEC;
                this._punchCamera(bn ? bn.x : 0, bn ? bn.y : -1, 6.8);
                this._punchCameraZoom(0.032);
                this._vibrate('medium');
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
                if ((ev.bounceSpeed ?? 0) > 190) this._vibrate('light');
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
                this._wasRidingBoost = true;
                const spdNow = Math.hypot(this._model.ball.vx, this._model.ball.vy);
                this._sfx.playBoostZip(spdNow, panNow);
                this._spawnBoostStreaks(this._model.ball.x, this._model.ball.y, this._model.ball.vx, this._model.ball.vy);
            } else if (this._wasRidingBoost) {
                // Round 21: Aqua Turbo Exit Burst when Buddy launches off a Mint Boost stroke!
                this._wasRidingBoost = false;
                this._spawnBoostStreaks(this._model.ball.x, this._model.ball.y, this._model.ball.vx, this._model.ball.vy);
                this._spawnBoostStreaks(this._model.ball.x, this._model.ball.y, this._model.ball.vx, this._model.ball.vy);
                this._spawnBurstRing(this._model.ball.x, this._model.ball.y, '#5EEAD4', 36, 0.22);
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
                if (ev.inGravityWell === 'goal') {
                    this._sfx.playGoalHaloHum(ev.gravityIntensity ?? 0.5, panNow);
                }
            }
            // Round 17 & 19: Dynamic flight star-streak harmonic layer + proximity crystal hum!
            const liveStars = this._model.getCollectedStarCount();
            if (liveStars > 0) {
                this._sfx.playFlightHarmonyStep(liveStars, panNow);
            }
            if (this._lastCrystalPanic > 0.35) {
                this._sfx.playCrystalHum(this._lastCrystalPanic, panNow);
            }

            // ===== Toy-Box Contraption & High-Adrenaline Stunt Feedback! =====
            const isEn = this._meta.settings.language === 'en';
            if (ev.bumperHit) {
                const bh = ev.bumperHit;
                this._punchCamera(bn ? bn.x : 0, bn ? bn.y : -1, 6.4);
                this._punchCameraZoom(0.032);
                this._hitstop = 0.036;
                this._vibrate('medium');
                this._sfx.playPinballBumper(bh.chain, this._panFromX(bh.x));
                this._spawnBurstRing(bh.x, bh.y, bh.color, 64, 0.3);
                this._spawnSparks(bh.x, bh.y, bh.color, 10);
                if (this._replayEvents.length < 48) {
                    this._replayEvents.push({ frameIdx: this._replayLen, kind: 'bumper', x: bh.x, y: bh.y, color: bh.color, fired: false });
                }
                this._spawnTrickCallout(
                    bh.chain >= 2
                        ? isEn
                            ? `PINBALL ×${bh.chain}!`
                            : `弹球连击 ×${bh.chain}!`
                        : isEn
                          ? 'PINBALL POP!'
                          : '霓虹弹射!',
                    bh.x,
                    bh.y - 34,
                    bh.color,
                    '#FFF1F2',
                    '#BE123C'
                );
            }
            if (ev.ringHit) {
                const rh = ev.ringHit;
                this._trailBoostTint = 1.0;
                this._punchCamera(Math.cos(rh.angle), Math.sin(rh.angle), 5.5);
                this._punchCameraZoom(0.036);
                this._hitstop = 0.028;
                this._vibrate('medium');
                this._sfx.playBoostRing(this._panFromX(rh.x));
                this._spawnBurstRing(rh.x, rh.y, rh.color, 68, 0.32);
                this._spawnBoostStreaks(rh.x, rh.y, Math.cos(rh.angle) * 760, Math.sin(rh.angle) * 760);
                this._spawnTrickCallout(isEn ? 'TURBO RING!' : '彩虹加速环!', rh.x, rh.y - 34, rh.color, '#ECFDF5', '#0F766E');
            }
            if (ev.gravityFlipped) {
                const gf = ev.gravityFlipped;
                this._gravityFlipFlash = 1.0;
                this._punchCamera(0, gf.sign, 5.2);
                this._hitstop = 0.032;
                this._vibrate('medium');
                this._sfx.playGravityFlip(gf.sign, this._panFromX(gf.x));
                this._spawnBurstRing(gf.x, gf.y, gf.sign < 0 ? '#06B6D4' : '#EC4899', 72, 0.36);
                this._spawnSparks(gf.x, gf.y, gf.sign < 0 ? '#67E8F9' : '#F9A8D4', 12);
                this._spawnTrickCallout(
                    gf.sign < 0 ? (isEn ? 'ANTI-GRAVITY ↑' : '重力反转 ↑!') : isEn ? 'GRAVITY ↓' : '重力归位 ↓',
                    gf.x,
                    gf.y - 32,
                    gf.sign < 0 ? '#06B6D4' : '#EC4899',
                    gf.sign < 0 ? '#ECFEFF' : '#FDF2F8',
                    gf.sign < 0 ? '#0E7490' : '#BE185D'
                );
            }
            if (ev.cannonLoaded) {
                const cl = ev.cannonLoaded;
                this._sfx.playChime(660, 0.1, 0.14);
                this._vibrate('light');
                this._spawnBurstRing(cl.x, cl.y, '#F59E0B', 48, 0.24);
            }
            if (ev.cannonFired) {
                this._onCannonFiredJuice(ev.cannonFired);
            }
            if (ev.crystalShattered) {
                const cs = ev.crystalShattered;
                this._punchCamera(0, -1, cs.wasNormal ? 9.2 : 6.8);
                this._punchCameraZoom(cs.wasNormal ? 0.052 : 0.036);
                this._hitstop = cs.wasNormal ? 0.058 : 0.044;
                this._vibrate('heavy');
                this._sfx.playCrystalShatter(cs.wasNormal, this._panFromX(cs.x));
                this._crystalFlashPos.x = cs.x;
                this._crystalFlashPos.y = cs.y;
                this._crystalFlashTimer = 0.16;
                this._spawnBurstRing(cs.x, cs.y, cs.wasNormal ? '#C084FC' : '#F59E0B', 74, 0.34);
                this._spawnCrystalShards(cs.x, cs.y, 18);
                if (this._replayEvents.length < 48) {
                    this._replayEvents.push({
                        frameIdx: this._replayLen,
                        kind: 'shatter',
                        x: cs.x,
                        y: cs.y,
                        color: cs.wasNormal ? '#C084FC' : '#F59E0B',
                        fired: false,
                    });
                }
                this._spawnTrickCallout(
                    cs.wasNormal ? (isEn ? 'SUPERNOVA SMASH!' : '彗星碎晶!!') : isEn ? 'CRUSH!' : '破晶冲锋!',
                    cs.x,
                    cs.y - 34,
                    cs.wasNormal ? '#A855F7' : '#F59E0B',
                    cs.wasNormal ? '#FAF5FF' : '#FFFBEB',
                    cs.wasNormal ? '#7E22CE' : '#B45309'
                );
            }
            if (ev.splitterHit) {
                const sh = ev.splitterHit;
                this._hitstop = Math.max(this._hitstop, 0.048);
                this._punchCameraZoom(0.032);
                this._vibrate('medium');
                this._sfx.playPrismSplit(this._panFromX(sh.x));
                this._spawnBurstRing(sh.x, sh.y, sh.color, 72, 0.34);
                this._spawnBurstRing(sh.x, sh.y, '#38BDF8', 48, 0.24);
                this._spawnMiniStarConfetti(sh.x, sh.y, 16, 260, false);
                if (this._replayEvents.length < 48) {
                    this._replayEvents.push({ frameIdx: this._replayLen, kind: 'split', x: sh.x, y: sh.y, color: sh.color, fired: false });
                }
                this._spawnTrickCallout(
                    sh.clonesSpawned >= 2 ? (isEn ? 'TRIPLE SPLIT ×3!' : '三重分身 ×3!') : isEn ? 'TWIN SPLIT ×2!' : '彩虹分身 ×2!',
                    sh.x,
                    sh.y - 40,
                    sh.color,
                    '#FAF5FF',
                    '#6D28D9'
                );
            }
            if (ev.bombDetonated) {
                const bd = ev.bombDetonated;
                this._hitstop = Math.max(this._hitstop, 0.068);
                this._punchCamera(0, -1, 10.5);
                this._punchCameraZoom(0.048);
                this._vibrate('heavy');
                this._sfx.playStarBombBlast(bd.chain, this._panFromX(bd.x));
                this._crystalFlashPos.x = bd.x;
                this._crystalFlashPos.y = bd.y;
                this._crystalFlashTimer = 0.2;
                this._spawnBurstRing(bd.x, bd.y, bd.color, bd.radius * 0.95, 0.42);
                this._spawnBurstRing(bd.x, bd.y, '#FDE047', bd.radius * 0.65, 0.3);
                this._spawnMiniStarConfetti(bd.x, bd.y, 24, 340, false);
                if (bd.shatteredCount > 0) this._spawnCrystalShards(bd.x, bd.y, 16);
                if (this._replayEvents.length < 48) {
                    this._replayEvents.push({ frameIdx: this._replayLen, kind: 'bomb', x: bd.x, y: bd.y, color: bd.color, fired: false });
                }
                this._spawnTrickCallout(
                    bd.chain >= 2
                        ? isEn
                            ? `DOMINO BLAST ×${bd.chain}!`
                            : `多米诺连爆 ×${bd.chain}!`
                        : isEn
                          ? 'STAR BOMB!'
                          : '星辰爆弹!!',
                    bd.x,
                    bd.y - 44,
                    bd.color,
                    '#FFF1F2',
                    '#BE123C'
                );
            }
            if (ev.cloneRelay) {
                const cr = ev.cloneRelay;
                this._hitstop = Math.max(this._hitstop, 0.044);
                this._vibrate('medium');
                this._sfx.playPrismSplit(this._panFromX(cr.x));
                // R87: Rainbow Clone Relay dramatic rescue tether beam from edge toward promoted clone!
                this._cloneRelayFromX = Math.max(18, Math.min(W - 18, this._model.ball.prevX));
                this._cloneRelayFromY = Math.max(76, Math.min(H - 96, this._model.ball.prevY));
                this._cloneRelayToX = cr.x;
                this._cloneRelayToY = cr.y;
                this._cloneRelayBeamTimer = 0.42;
                this._spawnBurstRing(cr.x, cr.y, '#38BDF8', 64, 0.32);
                this._spawnMiniStarConfetti(cr.x, cr.y, 12, 220, false);
                this._spawnTrickCallout(isEn ? 'CLONE RELAY!' : '✨ 分身接力!', cr.x, cr.y - 38, '#0EA5E9', '#F0F9FF', '#0369A1');
            }
            // Full Prism Clone Audio + VFX Parity (Bumpers, Boost Rings, Wormhole Portals, Gravity Prisms, Star Cannons!)
            if (ev.cloneBumperHit) {
                const cbh = ev.cloneBumperHit;
                this._sfx.playPinballBumper(cbh.chain, this._panFromX(cbh.x));
                this._spawnBurstRing(cbh.x, cbh.y, cbh.color, 56, 0.28);
                this._spawnSparks(cbh.x, cbh.y, cbh.color, 8);
                if (this._replayEvents.length < 48) {
                    this._replayEvents.push({ frameIdx: this._replayLen, kind: 'bumper', x: cbh.x, y: cbh.y, color: cbh.color, fired: false });
                }
            }
            if (ev.cloneBoostRing) {
                const cbr = ev.cloneBoostRing;
                this._sfx.playBoostRing(this._panFromX(cbr.x));
                this._spawnBurstRing(cbr.x, cbr.y, cbr.color, 60, 0.28);
                this._spawnBoostStreaks(cbr.x, cbr.y, Math.cos(cbr.angle) * 680, Math.sin(cbr.angle) * 680);
            }
            if (ev.clonePortal) {
                const cp = ev.clonePortal;
                this._sfx.playWarp(this._panFromX(cp.to.x));
                this._spawnPortalPrismArc(cp.from.x, cp.from.y, cp.to.x, cp.to.y, cp.color);
                this._spawnSparks(cp.from.x, cp.from.y, cp.color, 10);
                this._spawnBurstRing(cp.from.x, cp.from.y, cp.color, 38, 0.24);
                this._spawnSparks(cp.to.x, cp.to.y, '#FFFFFF', 10);
                this._spawnBurstRing(cp.to.x, cp.to.y, cp.color, 52, 0.28);
            }
            if (ev.cloneGravityFlipped) {
                const cgf = ev.cloneGravityFlipped;
                this._sfx.playGravityFlip(cgf.sign, this._panFromX(cgf.x));
                this._spawnBurstRing(cgf.x, cgf.y, cgf.sign < 0 ? '#06B6D4' : '#EC4899', 58, 0.3);
                this._spawnSparks(cgf.x, cgf.y, cgf.sign < 0 ? '#67E8F9' : '#F9A8D4', 8);
            }
            if (ev.cloneCannonFired) {
                this._onCannonFiredJuice(ev.cloneCannonFired);
            }
            if (ev.magnetLoop) {
                const ml = ev.magnetLoop;
                this._hitstop = Math.max(this._hitstop, 0.042);
                this._punchCameraZoom(0.03);
                this._vibrate('medium');
                this._sfx.playComboTick(Math.max(5, this._model.comboCount), this._panFromX(ml.x));
                this._spawnBurstRing(ml.x, ml.y, '#F59E0B', 68, 0.36);
                this._spawnMiniStarConfetti(ml.x, ml.y, 14, 240, false);
                this._spawnTrickCallout(
                    ml.isFullLoop ? (isEn ? '360° COASTER LOOP!' : '360° 过山车!!') : isEn ? 'CEILING RIDE!' : '倒挂飞驰!',
                    ml.x,
                    ml.y - 40,
                    '#F59E0B',
                    '#FFFBEB',
                    '#B45309'
                );
            }
            if (ev.gutsSaved) {
                const gs = ev.gutsSaved;
                this._hitstop = Math.max(this._hitstop, 0.092);
                this._gutsFlashTimer = 0.55;
                this._punchCamera(0, -1, 7.2);
                this._punchCameraZoom(0.042);
                this._vibrate('heavy');
                this._sfx.playGutsDeflect(this._panFromX(gs.x));
                this._spawnBurstRing(gs.x, gs.y, '#FFFFFF', 74, 0.34);
                this._spawnBurstRing(gs.x, gs.y, '#FDE047', 52, 0.26);
                this._spawnGoldenSparkleBurst(gs.x, gs.y, 14, false);
                this._spawnTrickCallout(isEn ? 'LAST-STAND DEFLECT!' : '✨ 丝血弹开!!', gs.x, gs.y - 42, '#F59E0B', '#FEFCE8', '#92400E');
            }
            if (ev.comboCount && ev.comboCount >= 2 && ev.trickLabel) {
                this._comboPop = 1.0;
                this._lastComboShown = ev.comboCount;
                this._lastTrickFeed = ev.trickLabel;
                this._lastTrickFeedTimer = 2.8;
                this._sfx.playComboTick(ev.comboCount, this._panFromX(this._model.ball.x));
                // R77: Celebratory rainbow micro-burst on Combo milestones (×3, ×5, ×8)!
                if (ev.comboCount === 3 || ev.comboCount === 5 || ev.comboCount === 8) {
                    this._spawnMiniStarConfetti(this._model.ball.x, this._model.ball.y, ev.comboCount >= 8 ? 14 : 8, 220, false);
                    this._spawnBurstRing(this._model.ball.x, this._model.ball.y, ev.comboCount >= 8 ? '#EC4899' : '#F59E0B', 54, 0.28);
                }
            }
            // Zero-GC Highlight Replay sampler (every 2nd 60Hz physics step = up to 11.3s of crisp flight!)
            this._replayTickSkip++;
            if (this._replayTickSkip >= 2 || ev.won) {
                this._replayTickSkip = 0;
                if (this._replayLen < this._replayFrames.length) {
                    const rf = this._replayFrames[this._replayLen++];
                    const mb = this._model.ball;
                    const c0 = this._model.clones[0];
                    const c1 = this._model.clones[1];
                    rf.bx = mb.x;
                    rf.by = mb.y;
                    rf.rot = mb.rot;
                    rf.over = mb.overdrive;
                    rf.c0a = c0.active;
                    rf.c0x = c0.x;
                    rf.c0y = c0.y;
                    rf.c1a = c1.active;
                    rf.c1x = c1.x;
                    rf.c1y = c1.y;
                }
            }
            if (ev.closeCallPos) {
                this._runGrazes++;
                this._sfx.playChime(1120, 0.08, 0.09);
                this._spawnSparks(ev.closeCallPos.x, ev.closeCallPos.y, '#FDE047', 6);
                this._spawnTrickCallout(isEn ? 'CLOSE CALL!' : '极限擦晶!', ev.closeCallPos.x, ev.closeCallPos.y - 26, '#F59E0B', '#FFFBEB', '#B45309');
            }
            if (ev.clutchSave) {
                this._hitstop = Math.max(this._hitstop, 0.038);
                this._vibrate('medium');
                this._sfx.playChime(988, 0.14, 0.14);
                this._spawnGoldenSparkleBurst(this._model.ball.x, this._model.ball.y, 10, false);
                this._spawnTrickCallout(isEn ? 'CLUTCH SAVE!' : '空中神救!', this._model.ball.x, this._model.ball.y - 40, '#F59E0B', '#FEF9C3', '#92400E');
            }
            if (ev.starInkRefilled) {
                this._inkRefillFlash = 1.0;
                this._inkRefundGlint = 1.0;
                this._inkPctPop = 1.0;
            }
            if (ev.magnetRide && Math.random() < 0.35) {
                this._spawnSparks(this._model.ball.x, this._model.ball.y, '#FDE047', 1);
            }

            // Peggle-Style Extreme Fever Photo-Finish (0.24s golden suspense slow-mo when approaching Goal with 3/3 Stars!)
            if (!this._feverTriggeredThisRun && liveStars >= 3 && !this._liveBulletTime) {
                const goalPl = this._model.spec.planets.find((p) => p.isGoal);
                if (goalPl) {
                    const gdx = goalPl.x - this._model.ball.x;
                    const gdy = goalPl.y - this._model.ball.y;
                    const gd = Math.hypot(gdx, gdy);
                    if (gd < goalPl.radius + 95 && gd > goalPl.radius + ORBIT_BALL_RADIUS + 14) {
                        const dot = gdx * this._model.ball.vx + gdy * this._model.ball.vy;
                        if (dot > 0) {
                            this._feverTriggeredThisRun = true;
                            this._slowMoTimer = Math.max(this._slowMoTimer, 0.24);
                            this._punchCameraZoom(0.032);
                            this._spawnBurstRing(goalPl.x, goalPl.y, '#FDE047', goalPl.radius + 54, 0.34);
                        }
                    }
                }
            }
            if (ev.switchTriggered) {
                this._punchCamera(0, -1, 5.5);
                this._punchCameraZoom(0.034);
                this._hitstop = HITSTOP_SWITCH_SEC;
                this._vibrate('medium');
                this._sfx.playSwitchUnlock(panNow);
                for (let gi = 0; gi < this._model.gateUnlocked.length; gi++) {
                    if (!prevGates[gi] && this._model.gateUnlocked[gi]) {
                        this._gateUnlockWave[gi] = 1.0;
                        // Round 23: Golden-Mint Prism Barrier Shatter Shards + Prism Energy Bolt from Switch -> Gate!
                        const gt = this._model.spec.gates?.[gi];
                        if (gt) {
                            this._spawnGatePrismShards(gt.gateA.x, gt.gateA.y, gt.gateB.x, gt.gateB.y);
                            const gmx = (gt.gateA.x + gt.gateB.x) * 0.5;
                            const gmy = (gt.gateA.y + gt.gateB.y) * 0.5;
                            this._spawnPortalPrismArc(gt.switchPos.x, gt.switchPos.y, gmx, gmy, '#FDE047');
                            this._spawnBurstRing(gmx, gmy, '#34D399', 58, 0.34);
                            this._spawnBurstRing(gt.gateA.x, gt.gateA.y, '#FEF08A', 28, 0.24);
                            this._spawnBurstRing(gt.gateB.x, gt.gateB.y, '#FEF08A', 28, 0.24);
                        }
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
                this._punchCameraZoom(0.038);
                this._hitstop = HITSTOP_WARP_SEC;
                this._vibrate('medium');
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
                    this._spawnBurstRing(ev.warpTo.x, ev.warpTo.y, col, 62, 0.3);
                    // Round 24: Bright Dual-Color Exit Comet Burst shooting out of Portal B!
                    this._spawnBoostStreaks(ev.warpTo.x, ev.warpTo.y, this._model.ball.vx, this._model.ball.vy);
                    this._spawnBoostStreaks(ev.warpTo.x, ev.warpTo.y, this._model.ball.vx, this._model.ball.vy);
                    this._spawnGoldenSparkleBurst(ev.warpTo.x, ev.warpTo.y, 8, false);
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
                this._vibrate(hitFullStars ? 'medium' : 'light');
                this._setBuddyScale(hitFullStars ? 1.24 : 1.16, hitFullStars ? 0.8 : 0.86, 0);
                let burstAny = false;
                for (let i = 0; i < this._model.stars.length; i++) {
                    if ((uncollectedMask & (1 << i)) !== 0 && this._model.stars[i].collected) {
                        const st = this._model.stars[i];
                        this._spawnStarMagnetPop(st.x, st.y);
                        this._spawnMiniStarConfetti(st.x, st.y, hitFullStars ? 28 : 14, hitFullStars ? 275 : 185, false);
                        if (this._replayEvents.length < 48) {
                            this._replayEvents.push({ frameIdx: this._replayLen, kind: 'star', x: st.x, y: st.y, color: '#FACC15', fired: false });
                        }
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
                    this._sfx.duckBgm(0.48, 0.16);
                    this._slowMoTimer = CELEBRATION_SLOWMO_DUR;
                    this._punchCamera(0, -1, 3.8);
                }
            }
            if (ev.won) {
                this._stageFailStreak = 0;
                this._ddaHintNudged = false;
                this._isNewEndlessBest =
                    this._model.playMode === 'endless' && this._model.bestEndlessStage > bestEndlessBefore;
                this._lastVictoryGrade = computeOrbitStyleGrade({
                    stars: Math.max(1, this._model.getCollectedStarCount()),
                    parEarned: this._model.isParInkEarned(),
                    flightSec: this._runFlightTime,
                    grazes: this._runGrazes,
                    bounces: this._runBounces,
                    warps: this._runWarps,
                    zeroInk: this._model.strokes.length === 0,
                    trickScore: this._model.trickScore,
                    maxCombo: this._model.maxCombo,
                    usedHint: this._model.hintRevealed,
                });
                this._model.recordCampaignMastery(this._lastVictoryGrade.grade, this._model.trickScore);
                this._hitstop = HITSTOP_VICTORY_SEC;
                this._slowMoTimer = CELEBRATION_SLOWMO_DUR;
                this._sfx.playVictory();
                this._vibrate('heavy');
                this._setBuddyScale(1.24, 0.82, 0);
                this._buddyRig.applyImpact(0, -1, 0.9, 0);
                this._punchCamera(0, -1, 5.2);
                this._punchCameraZoom(0.056);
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
                    this._spawnMiniStarConfetti(this._hud.topLeftX + 78 * this._hud.topScale, this._hud.topCy, 12, 165, true);
                }
                this._checkAndUnlockAchievements();
                this._syncWeChatShareContext(true);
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
                this._stageFailStreak++;
                if (this._stageFailStreak >= 3 && !this._ddaHintNudged && this._model.solutionHint && !this._model.hintRevealed) {
                    this._ddaHintNudged = true;
                    this._showStageToast(this._L().ddaHintNudge, CERAMIC_GOLD, '#FFFBEB', false);
                }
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
                    this._hitstop = HITSTOP_CRASH_SEC;
                    this._sfx.playCrash(panNow);
                    this._vibrate('heavy');
                    this._punchCamera(bn ? bn.x : -this._model.ball.vx, bn ? bn.y : -this._model.ball.vy, 9.6);
                    this._punchCameraZoom(0.048);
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
        if (crystalPanic > 0.05) {
            const cdx = nearestCrystalX - b.x;
            const cdy = nearestCrystalY - b.y;
            const cdLen = Math.hypot(cdx, cdy) || 1;
            this._nearestCrystalDirX = cdx / cdLen;
            this._nearestCrystalDirY = cdy / cdLen;
        } else {
            this._nearestCrystalDirX *= Math.max(0, 1 - dt * 8);
            this._nearestCrystalDirY *= Math.max(0, 1 - dt * 8);
        }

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

        // 1b. Elastic spring decay for camera micro zoom-punch!
        if (Math.abs(this._camZoomPunch) > 0.0005 || Math.abs(this._camZoomPunchV) > 0.005) {
            this._camZoomPunchV += (-this._camZoomPunch * 240 - this._camZoomPunchV * 18) * dt;
            this._camZoomPunch = Math.max(0, Math.min(0.085, this._camZoomPunch + this._camZoomPunchV * dt));
        } else {
            this._camZoomPunch = 0;
            this._camZoomPunchV = 0;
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

    /** Round 45: Zero-GC Gamepad Action Polling (Steam Deck / Xbox / DualSense support across gameplay & modals!) */
    private _pollGamepad(): void {
        if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return;
        let pad: Gamepad | null = null;
        try {
            const pads = navigator.getGamepads();
            for (let i = 0; i < pads.length; i++) {
                if (pads[i]?.connected) {
                    pad = pads[i];
                    break;
                }
            }
        } catch {
            return;
        }
        if (!pad) {
            this._gpPrevMask = 0;
            return;
        }
        let mask = 0;
        const btns = pad.buttons;
        for (let b = 0; b < Math.min(16, btns.length); b++) {
            if (btns[b]?.pressed) mask |= 1 << b;
        }
        const pressed = mask & ~this._gpPrevMask;
        this._gpPrevMask = mask;
        if (pressed === 0) return;
        this._unlockAudio();
        if (!this._titleDismissed) this._titleDismissed = true;
        // Button 0 (A / Cross): Confirm / Play / Next
        if (pressed & (1 << 0)) {
            if (this._storyModal) this._dismissStoryModal();
            else if (this._settingsOpen) {
                this._settingsOpen = false;
                this._syncCursorStyle();
            } else if (this._isShowingResult()) {
                if (this._model.levelWon) this._advanceNextStageAction();
                else this._dismissFailToEdit();
            } else if (!this._levelMenuOpen) {
                this._togglePlayAction();
            }
        }
        // Button 1 (B / Circle): Undo / Close Modal
        if (pressed & (1 << 1)) {
            if (this._settingsOpen) {
                this._settingsOpen = false;
                this._syncCursorStyle();
            } else if (this._levelMenuOpen) {
                this._levelMenuOpen = false;
                this._syncCursorStyle();
            } else if (!this._isShowingResult()) {
                this._undoAction();
            }
        }
        // Button 2 (X / Square): 1x / 2x Speed Toggle
        if ((pressed & (1 << 2)) && !this._isAnyModalOpen() && !this._isShowingResult()) {
            this._toggleFastForwardAction();
        }
        // Button 3 (Y / Triangle): Hint Toggle
        if ((pressed & (1 << 3)) && !this._isAnyModalOpen() && !this._isShowingResult()) {
            this._toggleHintAction();
        }
        // Button 4/5 (LB/RB): Cycle Brush (normal / bounce / boost / magnet)
        if ((pressed & ((1 << 4) | (1 << 5))) && !this._isAnyModalOpen() && !this._isShowingResult()) {
            const order: readonly InkKind[] = ['normal', 'bounce', 'boost', 'magnet'];
            const idx = Math.max(0, order.indexOf(this._model.inkKind));
            const dir = pressed & (1 << 5) ? 1 : -1;
            const nextIdx = (idx + dir + order.length) % order.length;
            this._selectBrush(order[nextIdx], nextIdx, 1.0 + nextIdx * 0.14);
        }
        // Button 9 (Start): Toggle Journey Menu
        if (pressed & (1 << 9)) {
            if (this._levelMenuOpen) {
                this._levelMenuOpen = false;
                this._syncCursorStyle();
            } else {
                this._openJourneyMenu();
            }
        }
    }

    /** Round 43: Scales non-critical particle counts smoothly with 3-Tier Quality Guard (preserves core feel!) */
    private _scaleParticleCount(base: number): number {
        const sc = this._qualityGuard.getParticleBudgetScale(this._meta.settings.quality);
        return Math.max(2, Math.round(base * sc));
    }

    private _spawnSparks(x: number, y: number, color: string, count: number): void {
        const n = this._scaleParticleCount(count);
        for (let i = 0; i < n; i++) {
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
        const n = this._scaleParticleCount(count);
        for (let i = 0; i < n; i++) {
            const p = this._sparks[this._sparkCursor];
            this._sparkCursor = (this._sparkCursor + 1) % this._sparks.length;
            const a = (i / n) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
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

    /** Round 23: 18 tumbling golden-mint prism glass shards shattering along an unlocked Switch Gate laser beam! */
    private _spawnGatePrismShards(ax: number, ay: number, bx: number, by: number): void {
        const palette = ['#FDE047', '#34D399', '#FEF08A', '#6EE7B7', '#FFFFFF'] as const;
        const dx = bx - ax;
        const dy = by - ay;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;
        for (let i = 0; i < 18; i++) {
            const p = this._sparks[this._sparkCursor];
            this._sparkCursor = (this._sparkCursor + 1) % this._sparks.length;
            const t = (i + 0.5) / 18;
            const side = i % 2 === 0 ? 1 : -1;
            const outSpd = 85 + Math.random() * 145;
            const tanSpd = (Math.random() - 0.5) * 90;
            p.active = true;
            p.kind = 'shard';
            p.screenSpace = false;
            p.x = ax + dx * t + (Math.random() - 0.5) * 6;
            p.y = ay + dy * t + (Math.random() - 0.5) * 6;
            p.vx = nx * side * outSpd + (dx / len) * tanSpd;
            p.vy = ny * side * outSpd + (dy / len) * tanSpd - 30;
            p.gravity = 210;
            p.drag = 1.8;
            p.rot = Math.random() * Math.PI * 2;
            p.vRot = side * (9 + Math.random() * 12);
            p.color = palette[i % palette.length];
            p.size = 5.4 + Math.random() * 4.4;
            p.maxLife = 0.38 + Math.random() * 0.26;
            p.life = p.maxLife;
        }
    }

    /** Fluffy pastel cloud poofs for bounds falls & bouncy pink cloud spring launches! */
    private _spawnCloudPoofs(x: number, y: number, dirX: number, dirY: number, color: string, count: number): void {
        const n = this._scaleParticleCount(count);
        for (let i = 0; i < n; i++) {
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
        const n = this._scaleParticleCount(count);
        for (let i = 0; i < n; i++) {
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
        const n = this._scaleParticleCount(count);
        for (let i = 0; i < n; i++) {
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
        const n = this._scaleParticleCount(count);
        for (let i = 0; i < n; i++) {
            const p = this._sparks[this._sparkCursor];
            this._sparkCursor = (this._sparkCursor + 1) % this._sparks.length;
            const a = (i / Math.max(1, n)) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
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
        const pts = this._allocBuf(16);
        for (let i = 0; i < 8; i++) {
            const a = rot + (i * Math.PI) / 4;
            const rad = i % 2 === 0 ? outerR : innerR;
            pts[i * 2] = cx + Math.cos(a) * rad;
            pts[i * 2 + 1] = cy + Math.sin(a) * rad;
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
            const pts = this._allocBuf((segs + 1) * 2);
            for (let i = 0; i <= segs; i++) {
                const t = i / segs;
                const u = 1 - t;
                pts[i * 2] = u * u * arc.fromX + 2 * u * t * mx + t * t * arc.toX;
                pts[i * 2 + 1] = u * u * arc.fromY + 2 * u * t * my + t * t * arc.toY;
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

    private _allocBuf(len: number): number[] {
        if (this._polyPoolCursor >= this._polyPool.length) {
            this._polyPool.push(new Array(len).fill(0));
        }
        const buf = this._polyPool[this._polyPoolCursor++];
        if (buf.length !== len) buf.length = len;
        return buf;
    }

    private _render(alpha: number): void {
        this._matCursor = 0;
        this._polyPoolCursor = 0;
        this._syncHudLayout();
        const g = this._layer.graphics;
        g.clear();

        // 1. Living 3-Layer Parallax Sky (screen space over static _skyBgLayer — edges never expose!)
        this._drawRainbowSkyEffects(g);

        // Clamped World Camera Rig with R94 120Hz sub-frame interpolation (HUD, cursor & modals stay 100% rock-steady!)
        const interpCamX = this._prevCamX + (this._camX - this._prevCamX) * alpha;
        const interpCamY = this._prevCamY + (this._camY - this._prevCamY) * alpha;
        const interpCamZoom = this._prevCamZoom + (this._camZoom - this._prevCamZoom) * alpha;
        const shakeMag = Math.hypot(this._camShakeX, this._camShakeY);
        const minZoomForShake =
            shakeMag > 0.05
                ? Math.max(1 + (Math.abs(this._camShakeX) * 2 + 2) / W, 1 + (Math.abs(this._camShakeY) * 2 + 2) / H)
                : 1.0;
        const renderZoom = Math.max(1.0, interpCamZoom + this._camZoomPunch, minZoomForShake);
        const halfW = W / (2 * renderZoom);
        const halfH = H / (2 * renderZoom);
        const renderCamX = Math.max(halfW, Math.min(W - halfW, interpCamX + this._camShakeX));
        const renderCamY = Math.max(halfH, Math.min(H - halfH, interpCamY + this._camShakeY));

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

        // 5b. Toy-Box Physics Contraptions: Gravity Flip Prisms, Rainbow Boost Rings, Cosmic Pinball Bumpers & Star Cannons!
        if (this._model.spec.gravFlips) {
            for (let fi = 0; fi < this._model.spec.gravFlips.length; fi++) {
                this._drawGravityFlipRing(g, this._model.spec.gravFlips[fi], fi);
            }
        }
        if (this._model.spec.boostRings) {
            for (let ri = 0; ri < this._model.spec.boostRings.length; ri++) {
                this._drawBoostRing(g, this._model.spec.boostRings[ri], ri);
            }
        }
        if (this._model.spec.bumpers) {
            for (let bi = 0; bi < this._model.spec.bumpers.length; bi++) {
                this._drawPinballBumper(g, this._model.spec.bumpers[bi], bi);
            }
        }
        if (this._model.spec.cannons) {
            for (let ci = 0; ci < this._model.spec.cannons.length; ci++) {
                this._drawStarCannon(g, this._model.spec.cannons[ci], ci);
            }
        }
        if (this._model.spec.splitters) {
            for (let si = 0; si < this._model.spec.splitters.length; si++) {
                this._drawPrismSplitter(g, this._model.spec.splitters[si], si);
            }
        }
        if (this._model.spec.bombs) {
            for (let bi = 0; bi < this._model.spec.bombs.length; bi++) {
                this._drawStarBomb(g, this._model.spec.bombs[bi], bi);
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
        } else if (this._liveBulletTime && this._livePreviewData) {
            this._drawLiveBulletTimePreview(g, this._livePreviewData);
        }

        // 9. Tactile Chaikin Watercolor Ink Strokes (clean 4-pass layering, ZERO endcap interior rings!) + Seamless Snap Joints
        for (let i = 0; i < this._model.strokes.length; i++) {
            this._drawInkStroke(g, this._model.strokes[i], i === this._eraseHoverIdx);
        }
        this._drawStrokeJointBeads(g);

        // R22: Subtle endpoint magnetic-guide shimmer on the most recently drawn stroke for effortless chaining!
        if (!this._model.simulating && !this._activeStroke && this._lastStrokeGlowTimer > 0 && this._lastStrokeGlowRef) {
            const st = this._lastStrokeGlowRef;
            if (this._model.strokes.includes(st) && st.points.length >= 2) {
                const gt = this._lastStrokeGlowTimer / 0.68;
                const ends = [st.points[0], st.points[st.points.length - 1]];
                VfxDraw.withAlpha(g, gt * 0.72, () => {
                    for (const ep of ends) {
                        g.drawCircle(ep.x, ep.y, 8 + (1 - gt) * 10, undefined, st.color, 2.0 * gt + 0.6);
                        g.drawCircle(ep.x, ep.y, 3.2, '#FFFFFF', st.color, 1.2);
                    }
                });
            }
        }

        // R87: Rainbow Clone Relay dramatic rescue tether beam!
        if (this._cloneRelayBeamTimer > 0) {
            const rt = this._cloneRelayBeamTimer / 0.42;
            const rCol = this._sampleRainbowHex((this._time * 1.2) % 1);
            VfxDraw.withAlpha(g, rt * 0.45, () => {
                g.drawLine(this._cloneRelayFromX, this._cloneRelayFromY, this._cloneRelayToX, this._cloneRelayToY, rCol, 12 * rt + 2);
            });
            VfxDraw.withAlpha(g, rt * 0.92, () => {
                g.drawLine(this._cloneRelayFromX, this._cloneRelayFromY, this._cloneRelayToX, this._cloneRelayToY, '#FFFFFF', 4.0 * rt + 1);
                this._drawStarburst4(g, this._cloneRelayToX, this._cloneRelayToY, 26 * rt, 7 * rt, '#FEF08A', this._time * 6);
            });
        }

        // 9b. Soft Tapering Coral-Cream Eraser Sweep Ribbon
        if (!this._model.simulating && !this._model.levelWon && this._eraseRibbonCount >= 2) {
            this._drawEraseSweepRibbon(g);
        }

        // 10. Expressive 3D Blue Buddy + Rainbow Prism Clones + Highlight Replay Ghost!
        if (this._replayActive) {
            this._drawReplayActors(g);
        } else {
            this._drawCloneBuddies(g, alpha);
            this._drawTripoBuddyHero(g, alpha);
        }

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
            const a = p * 0.42;
            if (a > 0.005) {
                g.save();
                g.alpha(a);
                g.drawCircle(r.x, r.y, r.r, undefined, r.color, 2.2 * p + 0.7);
                g.restore();
            }
        }
        for (const p of this._sparks) {
            if (!p.active || p.screenSpace) continue;
            this._drawSparkParticle(g, p);
        }

        g.restore();

        // 11a. Dynamic Atmospheric Rim Lighting (3/3 Sunlit Gold Bloom, Boost Aqua Speed-Frame, Crystal Peril Pulse!)
        this._drawAtmosphericRimLight(g);
        this._drawBulletTimeAndGravityOverlay(g);

        // 11b. Screen-space Trick & 3/3 Full-Star Floating Callouts (projected cleanly so they NEVER clip under zoom!)
        this._drawTrickCallouts(g, renderCamX, renderCamY, renderZoom);
        this._drawFullStarBanner(g, renderCamX, renderCamY, renderZoom);

        // 12. Minimalist Ceramic Airy Cloud-Puzzle HUD (100% rock-steady in screen space!)
        this._drawHud(g);
        this._drawLiveComboAndHopHud(g);
        if (this._replayActive) {
            this._drawReplayBanner(g);
        }

        // 12a. Feather-Light Zero-Friction Storybook Floating Title Crest on First Boot!
        if (this._titleOverlayAlpha > 0.01 && !this._isAnyModalOpen() && !this._isShowingResult()) {
            this._drawStorybookTitleCrest(g);
        }

        // 12b. Diegetic Canvas Brush / Eraser Cursor + R23 Floating Out-of-Ink Micro-Pill!
        if (this._isCanvasCursorActive()) {
            this._drawCanvasCursor(g);
        }
        if (this._inkEmptyToastTimer > 0 && !this._isAnyModalOpen() && !this._isShowingResult()) {
            const et = Math.min(1, this._inkEmptyToastTimer / 0.35);
            const isEn = this._meta.settings.language === 'en';
            const lbl = isEn ? 'NO INK!' : '墨水用尽!';
            const lx = Math.max(54, Math.min(W - 54, this._inkEmptyToastX));
            const ly = Math.max(TOP_LEFT_Y + TOP_LEFT_H + 22, this._inkEmptyToastY - 38 - (1.15 - this._inkEmptyToastTimer) * 18);
            VfxDraw.withAlpha(g, et * 0.95, () => {
                this._drawCeramicCapsule(g, lx - 42, ly - 12, 84, 24, {
                    fill: '#FFF1F2',
                    border: CERAMIC_CORAL,
                    borderW: 1.6,
                    shadowY: 2,
                });
                VfxDraw.drawText(g, lbl, lx, ly - 6.5, 'bold 12px PingFang SC', '#BE123C', 'transparent', 0);
            });
        }

        if (this._settingsOpen) {
            this._drawSettingsModal(g);
        } else if (this._storyModal) {
            this._drawStoryModal(g);
        } else if (this._levelMenuOpen) {
            this._drawLevelMenu(g);
        } else if (this._isShowingResult() && !this._replayActive) {
            this._drawResultCard(g);
        }

        // Round 37: Non-blocking Frosted-Gold Achievement Unlock Corner Banner (always visible above modals, never steals control!)
        if (this._achBanner) {
            this._drawAchievementBanner(g);
        }

        // 13. Global Touch Ripple Layer + Screen-Space UI Confetti + Soft Pastel Stage Bloom Transition!
        this._ui.drawRipples(g);
        for (const p of this._sparks) {
            if (!p.active || !p.screenSpace) continue;
            this._drawSparkParticle(g, p);
        }
        if (this._stageTransitionTimer > 0) {
            // Round 30 + R6 Full-Bleed: Biome-tinted airy pastel stage transition wipe covering 100% of 20:9 viewport!
            const biome = SKY_BIOMES[Math.max(0, Math.min(SKY_BIOMES.length - 1, this._activeBiomeIdx < 0 ? 0 : this._activeBiomeIdx))];
            const vb = this._vp.virtualBounds;
            const ft = Math.max(0, Math.min(1, this._stageTransitionTimer / STAGE_TRANSITION_DUR));
            const ease = ft * ft;
            VfxDraw.withAlpha(g, ease * 0.64, () => {
                g.drawRect(vb.minX - 4, vb.minY - 4, vb.width + 8, vb.height + 8, biome.horizonTint);
            });
            // Expanding airy biome-pastel iris ring
            const irisR = 140 + (1 - ft) * 760;
            VfxDraw.withAlpha(g, ease * 0.52, () => {
                g.drawCircle(W * 0.5, H * 0.5, irisR, undefined, '#FFFFFF', 26 * ft + 4);
                g.drawCircle(W * 0.5, H * 0.5, irisR * 0.92, undefined, biome.cloudShadow, 10 * ft + 2);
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

    /** Pre-renders full-bleed 20:9 biome sky gradient on StageViewport root + translucent aurora/rainbow arc on bitmap-cached sky Sprite! */
    private _buildStaticSkyCache(): void {
        const biome = SKY_BIOMES[Math.max(0, Math.min(SKY_BIOMES.length - 1, this._activeBiomeIdx < 0 ? 0 : this._activeBiomeIdx))];
        // R1–R4: Paint seamless edge-to-edge 40-strip sky gradient across entire physical screen (zero 20:9 letterbox seams!)
        this._vp?.setSkyGradient(biome.stops);
        this._skyBgLayer.cacheAs = 'none';
        const g = this._skyBgLayer.graphics;
        g.clear();

        // Soft upper-sky Aurora Mint / Celestial Nebula silk bands extending edge-to-edge on ultra-wide 20:9 phones
        if (biome.aurora) {
            VfxDraw.withAlpha(g, 0.16, () => {
                const bandA: number[] = [];
                const bandB: number[] = [];
                for (let i = 0; i <= 28; i++) {
                    const u = i / 28;
                    const x = -320 + u * (W + 640);
                    bandA.push(x, 128 + Math.sin(u * Math.PI * 2.6 + 0.5) * 44);
                    bandB.push(x, 186 + Math.cos(u * Math.PI * 2.2 - 0.3) * 38);
                }
                g.drawLines(0, 0, bandA, '#5EEAD4', 36);
                g.drawLines(0, 0, bandB, '#F0ABFC', 26);
            });
        }

        // Whisper-soft panoramic pastel rainbow sky arc reaching smoothly into 20:9 side wings!
        VfxDraw.withAlpha(g, biome.rainbowAlpha, () => {
            g.drawCircle(W * 0.52, H + 365, 760, undefined, '#FFFFFF', 24);
            g.drawCircle(W * 0.52, H + 365, 732, undefined, '#FEF08A', 18);
            g.drawCircle(W * 0.52, H + 365, 708, undefined, '#FBCFE8', 18);
            g.drawCircle(W * 0.52, H + 365, 686, undefined, '#BAE6FD', 14);
        });
        if (biome.doubleRainbow) {
            VfxDraw.withAlpha(g, 0.1, () => {
                g.drawCircle(W * 0.52, H + 365, 834, undefined, '#FEF08A', 13);
                g.drawCircle(W * 0.52, H + 365, 816, undefined, '#A5F3FC', 11);
            });
        }
    }

    /** Storybook Cel-Art Background Celestial Vista: Pastel Saturn / Twilight Crescent Moon / Aurora Curtains / Far Cloud Spires! */
    private _drawBackgroundCelestialVista(g: Laya.Graphics, biomeIdx: number, px: number, py: number): void {
        const vb = this._vp.virtualBounds;
        const extraWing = Math.max(0, vb.width - W);
        const farX = px * 0.16;
        const farY = py * 0.16;
        const ink = '#4E4760';

        // 1. Biome-distinct Atmospheric Sky Phenomenon (Morning/Sunset sunlit rays OR Aurora live silk curtains across full 20:9 width!)
        if (biomeIdx === 0 || biomeIdx === 1) {
            // Whisper-soft warm diagonal sunlit skybeams batched in 1 alpha pass (eliminates 5 state blocks/frame!)
            const rayCol = biomeIdx === 0 ? '#FFFBEB' : '#FEF08A';
            const rayBaseA = biomeIdx === 0 ? 0.08 : 0.1;
            const rayCount = this._effectiveQuality === 'low' ? 2 : extraWing > 40 ? 4 : 3;
            g.save();
            g.alpha(rayBaseA);
            for (let i = 0; i < rayCount; i++) {
                const sway = Math.sin(this._time * 0.45 + i * 1.6) * 14;
                const x0 = (extraWing > 40 ? -155 : 60) + i * 275 + farX * 0.6 + sway;
                const wTop = 44 + (i % 3) * 16;
                const wBot = 128 + (i % 3) * 28;
                const skew = 220 + (i % 3) * 35;
                const poly = this._allocBuf(8);
                poly[0] = x0; poly[1] = -20;
                poly[2] = x0 + wTop; poly[3] = -20;
                poly[4] = x0 + skew + wBot; poly[5] = H + 20;
                poly[6] = x0 + skew; poly[7] = H + 20;
                g.drawPoly(0, 0, poly, rayCol);
            }
            g.restore();
        } else if (biomeIdx === 3 || biomeIdx === 4) {
            // Round 42 & 43: Zero-GC, Zero-Aliasing Aurora silk veil curtains spanning full physical viewport!
            const ribbonCols = biomeIdx === 3 ? ['#5EEAD4', '#A5F3FC', '#C4B5FD'] : ['#C4B5FD', '#F9A8D4', '#FEF08A'];
            const ribCount = this._effectiveQuality === 'low' ? 1 : 2;
            for (let r = 0; r < ribCount; r++) {
                const pts = this._allocBuf(42);
                const yBase = 104 + r * 52 + farY * 0.7;
                for (let k = 0; k <= 20; k++) {
                    const u = k / 20;
                    pts[k * 2] = vb.minX - 40 + u * (vb.width + 80);
                    pts[k * 2 + 1] =
                        yBase +
                        Math.sin(u * Math.PI * 2.5 + this._time * (0.55 + r * 0.22) + r * 2.1) * 26 +
                        Math.cos(u * Math.PI * 5.2 - this._time * 0.35) * 9;
                }
                VfxDraw.withAlpha(g, 0.14 + Math.sin(this._time * 1.2 + r) * 0.03, () => {
                    g.drawLines(0, 0, pts, ribbonCols[r], 32 - r * 8);
                });
                VfxDraw.withAlpha(g, 0.2, () => {
                    g.drawLines(0, 0, pts, '#FFFFFF', 6);
                });
            }
        }

        // 2. Round 26: 5 Biome-Distinct Monument-Valley Distant Horizon Silhouettes (framed edge-to-edge on 20:9!)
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
        const spireX = Math.min(vb.maxX - 110, W - 210 + extraWing * 0.42) + farX;
        VfxDraw.withAlpha(g, biomeIdx >= 2 ? 0.3 : 0.22, () => {
            if (biomeIdx === 0) {
                // Morning Rainbow: Classic Domed Sky Observatory + Twin Minarets
                g.drawPath(spireX - 18, spireBaseY - 74, roundRectPath(36, 92, 6), { fillStyle: spireTint });
                g.drawCircle(spireX, spireBaseY - 74, 18, spireTint);
                g.drawPoly(0, 0, [spireX - 5, spireBaseY - 90, spireX, spireBaseY - 114, spireX + 5, spireBaseY - 90], spireTint);
                g.drawPath(spireX - 56, spireBaseY - 48, roundRectPath(22, 68, 4), { fillStyle: spireTint });
                g.drawPoly(0, 0, [spireX - 56, spireBaseY - 46, spireX - 45, spireBaseY - 72, spireX - 34, spireBaseY - 46], spireTint);
                g.drawPath(spireX + 34, spireBaseY - 56, roundRectPath(24, 74, 4), { fillStyle: spireTint });
                g.drawPoly(0, 0, [spireX + 34, spireBaseY - 54, spireX + 46, spireBaseY - 82, spireX + 58, spireBaseY - 54], spireTint);
                g.drawCircle(spireX, spireBaseY - 54, 4.2, '#FFFBEB');
                g.drawCircle(spireX - 45, spireBaseY - 30, 2.8, '#FFFBEB');
                g.drawCircle(spireX + 46, spireBaseY - 36, 3.0, '#FFFBEB');
            } else if (biomeIdx === 1) {
                // Sunset Peach: Floating Storybook Windmill Isles with slowly spinning 4-blade sails!
                g.drawPoly(0, 0, [spireX - 18, spireBaseY + 18, spireX - 11, spireBaseY - 62, spireX + 11, spireBaseY - 62, spireX + 18, spireBaseY + 18], spireTint);
                g.drawCircle(spireX, spireBaseY - 62, 12, spireTint);
                const hubX = spireX;
                const hubY = spireBaseY - 60;
                const sailRot = this._time * 0.42;
                for (let b = 0; b < 4; b++) {
                    const a = sailRot + (b * Math.PI) * 0.5;
                    const ex = hubX + Math.cos(a) * 34;
                    const ey = hubY + Math.sin(a) * 34;
                    const nx = -Math.sin(a);
                    const ny = Math.cos(a);
                    g.drawLine(hubX, hubY, ex, ey, spireTint, 3.0);
                    g.drawPoly(
                        0,
                        0,
                        [
                            hubX + Math.cos(a) * 10,
                            hubY + Math.sin(a) * 10,
                            ex,
                            ey,
                            ex + nx * 7,
                            ey + ny * 7,
                            hubX + Math.cos(a) * 12 + nx * 5,
                            hubY + Math.sin(a) * 12 + ny * 5,
                        ],
                        '#FFFBEB'
                    );
                }
                g.drawPath(spireX - 66, spireBaseY - 36, roundRectPath(24, 52, 6), { fillStyle: spireTint });
                g.drawCircle(spireX, spireBaseY - 34, 3.6, '#FEF08A');
                g.drawCircle(spireX - 54, spireBaseY - 18, 2.8, '#FEF08A');
            } else if (biomeIdx === 2) {
                // Lavender Twilight: Slender Gothic Crescent Moon Spire + Hanging Starlight Lanterns
                g.drawPath(spireX - 14, spireBaseY - 82, roundRectPath(28, 98, 5), { fillStyle: spireTint });
                g.drawPoly(0, 0, [spireX - 14, spireBaseY - 80, spireX, spireBaseY - 126, spireX + 14, spireBaseY - 80], spireTint);
                g.drawCircle(spireX, spireBaseY - 132, 7.5, '#FEF08A');
                g.drawCircle(spireX + 3, spireBaseY - 134, 5.8, '#C4B5FD');
                g.drawPath(spireX - 52, spireBaseY - 46, roundRectPath(18, 62, 4), { fillStyle: spireTint });
                g.drawPoly(0, 0, [spireX - 52, spireBaseY - 44, spireX - 43, spireBaseY - 76, spireX - 34, spireBaseY - 44], spireTint);
                g.drawCircle(spireX, spireBaseY - 58, 4.0, '#FEF08A');
                g.drawCircle(spireX - 43, spireBaseY - 26, 2.8, '#FEF08A');
            } else if (biomeIdx === 3) {
                // Aurora Mint: Luminous Faceted Ice-Crystal Archway & Twin Aurora Pillars
                g.drawPoly(0, 0, [spireX - 58, spireBaseY + 18, spireX - 44, spireBaseY - 84, spireX - 28, spireBaseY + 18], spireTint);
                g.drawPoly(0, 0, [spireX + 26, spireBaseY + 18, spireX + 42, spireBaseY - 94, spireX + 58, spireBaseY + 18], spireTint);
                g.drawPoly(0, 0, [spireX - 14, spireBaseY + 18, spireX, spireBaseY - 116, spireX + 16, spireBaseY + 18], '#A5F3FC');
                g.drawCircle(spireX, spireBaseY - 58, 30, undefined, '#FFFFFF', 4.5);
                g.drawCircle(spireX, spireBaseY - 72, 4.0, '#FFFFFF');
            } else {
                // Celestial Finale: Grand Golden Armillary Orrery Dome
                g.drawPath(spireX - 26, spireBaseY - 68, roundRectPath(52, 86, 8), { fillStyle: spireTint });
                g.drawCircle(spireX, spireBaseY - 68, 26, spireTint);
                const armA = this._time * 0.38;
                g.save();
                g.translate(spireX, spireBaseY - 98);
                g.rotate(armA);
                g.drawCircle(0, 0, 22, undefined, '#FEF08A', 2.4);
                g.scale(1.0, 0.38);
                g.drawCircle(0, 0, 22, undefined, '#FFFFFF', 2.4);
                g.restore();
                g.drawCircle(spireX, spireBaseY - 98, 4.6, '#FEF08A');
                g.drawCircle(spireX - 10, spireBaseY - 46, 3.2, '#FFFBEB');
                g.drawCircle(spireX + 10, spireBaseY - 46, 3.2, '#FFFBEB');
            }
        });

        // 3. Upper-Left Hero Celestial Body (extends gracefully into left 20:9 wing so wide screens feel lush!)
        const cx = (biomeIdx === 2 ? 106 : 98) - Math.min(96, extraWing * 0.34) + px * 0.24;
        const cy = (biomeIdx === 2 ? 132 : 138) + py * 0.24 + Math.sin(this._time * 0.7) * 3.2;
        if (biomeIdx === 2) {
            // Round 26 Fix: Mathematically Exact Non-Self-Intersecting Storybook Golden Crescent Moon!
            const mr = 48;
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
            // Trace inner arc from upper cusp (baseA + PI + betaIn) back to lower cusp (baseA + PI - betaIn) — ZERO bowtie chord!
            const inStart = baseA + Math.PI + betaIn;
            const inEnd = baseA + Math.PI - betaIn;
            for (let i = 1; i < steps; i++) {
                const a = inStart + (i / steps) * (inEnd - inStart);
                cPts.push(cx + cutDx + Math.cos(a) * cutR, cy + cutDy + Math.sin(a) * cutR);
            }
            VfxDraw.withAlpha(g, 0.96, () => {
                g.drawPoly(0, 0, cPts, '#FEF08A', ink, 2.3);
            });
            // Tiny hanging star charm swaying softly from the exact upper-right crescent cusp, unobstructed!
            const sway = Math.sin(this._time * 2.2) * 3.2;
            const tipX = cx + Math.cos(outEnd) * mr;
            const tipY = cy + Math.sin(outEnd) * mr;
            VfxDraw.withAlpha(g, 0.82, () => {
                g.drawLine(tipX, tipY + 2, tipX + sway, tipY + 25, '#FFFBEB', 1.5);
            });
            this._drawStarburst4(g, tipX + sway, tipY + 29, 7.6, 3.0, '#FDE047', this._time * 1.4);
            g.drawCircle(tipX + sway, tipY + 29, 2.3, '#FFFFFF');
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

    /**
     * Round 22: Premium Soft-Layered Atmospheric Rim Lighting + Directional Crystal Peril Glow +
     * Boost High-Speed Corner Speed-Lines (never boxy flat red rectangles!).
     */
    private _drawAtmosphericRimLight(g: Laya.Graphics): void {
        const speed = this._model.simulating ? Math.hypot(this._model.ball.vx, this._model.ball.vy) : 0;
        const boostAlpha = this._model.simulating && !this._model.levelWon
            ? Math.max(this._trailBoostTint * 0.16, speed > 560 ? Math.min(0.18, ((speed - 560) / 380) * 0.18) : 0)
            : 0;
        const perilAlpha =
            this._model.simulating && !this._model.levelWon && this._lastCrystalPanic > 0.22
                ? Math.min(0.24, (this._lastCrystalPanic - 0.22) * 0.32) * (0.78 + Math.sin(this._time * 16) * 0.22)
                : 0;
        const goldAlpha =
            this._model.levelWon
                ? 0.14
                : this._fullStarHaloTimer > 0
                  ? (this._fullStarHaloTimer / FULL_STAR_CELEB_DUR) * 0.18
                  : this._model.simulating && this._model.getCollectedStarCount() >= 3
                    ? 0.09
                    : 0;

        const vb = this._vp.virtualBounds;
        const vx0 = vb.minX;
        const vy0 = vb.minY;
        const vw = vb.width;
        const vh = vb.height;
        const vx1 = vb.maxX;
        const vy1 = vb.maxY;

        if (goldAlpha > 0.01) {
            // Soft 2-layer feathered sunlit gold halo along outer physical frame
            VfxDraw.withAlpha(g, goldAlpha * 0.5, () => {
                g.drawRect(vx0, vy0, vw, 30, '#FEF08A');
                g.drawRect(vx0, vy1 - 30, vw, 30, '#FEF08A');
                g.drawRect(vx0, vy0, 32, vh, '#FEF08A');
                g.drawRect(vx1 - 32, vy0, 32, vh, '#FEF08A');
            });
            VfxDraw.withAlpha(g, goldAlpha * 0.75, () => {
                g.drawRect(vx0, vy0, vw, 10, '#FDE047');
                g.drawRect(vx0, vy1 - 10, vw, 10, '#FDE047');
                g.drawRect(vx0, vy0, 12, vh, '#FDE047');
                g.drawRect(vx1 - 12, vy0, 12, vh, '#FDE047');
            });
        }
        if (boostAlpha > 0.01) {
            VfxDraw.withAlpha(g, boostAlpha * 0.55, () => {
                g.drawRect(vx0, vy0, 34, vh, '#5EEAD4');
                g.drawRect(vx1 - 34, vy0, 34, vh, '#5EEAD4');
            });
            VfxDraw.withAlpha(g, boostAlpha * 0.78, () => {
                g.drawRect(vx0, vy0, 11, vh, '#A5F3FC');
                g.drawRect(vx1 - 11, vy0, 11, vh, '#A5F3FC');
            });
            // Crisp diagonal corner speed-lines streaming inward during Boost / high-velocity flight!
            const lineA = Math.min(0.42, boostAlpha * 2.2);
            const corners: readonly [number, number, number, number][] = [
                [vx0, vy0, 1, 0.55],
                [vx1, vy0, -1, 0.55],
                [vx0, vy1, 1, -0.55],
                [vx1, vy1, -1, -0.55],
            ];
            for (let c = 0; c < corners.length; c++) {
                const [cx0, cy0, dx, dy] = corners[c];
                for (let k = 0; k < 2; k++) {
                    const ph = (this._time * 6.4 + c * 0.23 + k * 0.5) % 1;
                    const off = k * 34 + 14;
                    const startX = cx0 + (dx > 0 ? off * 0.45 : -off * 0.45);
                    const startY = cy0 + (dy > 0 ? off * 0.85 : -off * 0.85);
                    const segStart = ph * 38;
                    const segLen = 54 + boostAlpha * 160;
                    VfxDraw.withAlpha(g, lineA * Math.sin(ph * Math.PI), () => {
                        g.drawLine(
                            startX + dx * segStart,
                            startY + dy * segStart,
                            startX + dx * (segStart + segLen),
                            startY + dy * (segStart + segLen),
                            k === 0 ? '#FFFFFF' : '#5EEAD4',
                            k === 0 ? 2.2 : 1.5
                        );
                    });
                }
            }
        }
        if (perilAlpha > 0.01) {
            // Directional soft layered edge glow strictly pointing toward the nearest threatening crystal!
            const dx = this._nearestCrystalDirX;
            const dy = this._nearestCrystalDirY;
            const leftW = Math.max(0.12, -dx);
            const rightW = Math.max(0.12, dx);
            const topW = Math.max(0.12, -dy);
            const botW = Math.max(0.12, dy);
            const drawSoftEdge = (side: 'l' | 'r' | 't' | 'b', weight: number) => {
                if (weight <= 0.14) return;
                const a = perilAlpha * weight;
                const bands: readonly [number, string, number][] = [
                    [40, '#C084FC', a * 0.34],
                    [22, '#F43F5E', a * 0.48],
                    [9, '#FDA4AF', a * 0.68],
                ];
                for (let bi = 0; bi < bands.length; bi++) {
                    const [thick, col, ba] = bands[bi];
                    VfxDraw.withAlpha(g, ba, () => {
                        if (side === 'l') g.drawRect(vx0, vy0, thick, vh, col);
                        else if (side === 'r') g.drawRect(vx1 - thick, vy0, thick, vh, col);
                        else if (side === 't') g.drawRect(vx0, vy0, vw, thick, col);
                        else g.drawRect(vx0, vy1 - thick, vw, thick, col);
                    });
                }
            };
            drawSoftEdge('l', leftW);
            drawSoftEdge('r', rightW);
            drawSoftEdge('t', topW);
            drawSoftEdge('b', botW);
        }
        // High-Combo Rainbow Fever Rim Glow (game-feel-polish §3.2: activates smoothly at Combo >= 6!)
        if (this._model.simulating && !this._model.levelWon && this._model.comboCount >= 6) {
            const feverCol = this._model.comboCount >= 8 ? this._sampleRainbowHex((this._time * 0.45) % 1) : '#F59E0B';
            const fa = Math.min(0.24, 0.1 + (this._model.comboCount - 5) * 0.03) * (0.8 + Math.sin(this._time * 10) * 0.2);
            VfxDraw.withAlpha(g, fa, () => {
                g.drawRect(vx0, vy0, vw, 14, feverCol);
                g.drawRect(vx0, vy1 - 14, vw, 14, feverCol);
                g.drawRect(vx0, vy0, 16, vh, feverCol);
                g.drawRect(vx1 - 16, vy0, 16, vh, feverCol);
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

        const vb = this._vp.virtualBounds;
        const skySpanW = vb.width + 220;
        const skyMinX = vb.minX - 110;

        // Round 28: Living background sky details — distant pastel hot-air star-balloons / glowing sky lanterns + soft bokeh across full 20:9 width!
        if (this._effectiveQuality !== 'low') {
            const isLanternBiome = biomeIdx >= 2;
            const airX = px * 0.28;
            const airY = py * 0.28;
            const balloonCount = vb.width > 1360 ? 3 : 2;
            for (let b = 0; b < balloonCount; b++) {
                const startX = b === 0 ? 430 : b === 1 ? 940 : -40;
                const bx = ((((startX - skyMinX + this._time * (b === 0 ? 4.4 : b === 1 ? 3.2 : 3.8)) % skySpanW) + skySpanW) % skySpanW) + skyMinX + airX;
                const by = (b === 0 ? 226 : b === 1 ? 186 : 310) + Math.sin(this._time * (0.75 + b * 0.28) + b * 2.4) * 8 + airY;
                const sc = b === 0 ? 0.92 : b === 1 ? 0.74 : 0.82;
                if (isLanternBiome) {
                    // Warm softly glowing floating sky-lantern!
                    VfxDraw.withAlpha(g, 0.22, () => {
                        g.drawCircle(bx, by, 14 * sc, '#FEF08A');
                    });
                    VfxDraw.withAlpha(g, 0.56, () => {
                        g.drawPath(bx - 6.5 * sc, by - 9 * sc, roundRectPath(13 * sc, 16 * sc, 5 * sc), { fillStyle: '#FDE68A' });
                        g.drawCircle(bx, by + 1 * sc, 3.2 * sc, '#FFFFFF');
                        g.drawLine(bx - 3 * sc, by + 7 * sc, bx + 3 * sc, by + 7 * sc, '#F59E0B', 1.4);
                    });
                } else {
                    // Airy pastel storybook hot-air balloon drifting peacefully!
                    const bCol = b === 0 ? '#F9A8D4' : b === 1 ? '#7DD3FC' : '#C4B5FD';
                    VfxDraw.withAlpha(g, 0.44, () => {
                        g.drawCircle(bx, by - 2 * sc, 11 * sc, bCol);
                        g.drawCircle(bx - 3 * sc, by - 5 * sc, 5 * sc, '#FFFBEB');
                        g.drawLine(bx - 4 * sc, by + 8 * sc, bx - 2.5 * sc, by + 15 * sc, '#94A3B8', 1.0);
                        g.drawLine(bx + 4 * sc, by + 8 * sc, bx + 2.5 * sc, by + 15 * sc, '#94A3B8', 1.0);
                        g.drawPath(bx - 3.5 * sc, by + 14.5 * sc, roundRectPath(7 * sc, 4.8 * sc, 1.5), { fillStyle: '#FDBA74' });
                    });
                }
            }
            // Subtle sunlit atmospheric bokeh orbs batched in 1 alpha pass
            const bokehSpan = vb.width + 120;
            g.save();
            g.alpha(0.085);
            for (let k = 0; k < 5; k++) {
                const kx = ((((k * 267 + 120 + this._time * (2.5 + k * 0.6)) % bokehSpan) + bokehSpan) % bokehSpan) + (vb.minX - 60) + airX;
                const ky = 150 + ((k * 103) % 340) + Math.sin(this._time * 0.6 + k) * 10 + airY;
                g.drawCircle(kx, ky, 14 + (k % 3) * 8, k % 2 === 0 ? '#FFFFFF' : '#FEF08A');
            }
            g.restore();
        }

        // Round 42: Zero-GC continuous rolling horizon cloud-bank spanning edge-to-edge across 20:9 phones!
        const ridgePts = this._allocBuf(62);
        const rMinX = vb.minX - 64;
        const rMaxX = vb.maxX + 64;
        ridgePts[0] = rMinX;
        ridgePts[1] = H + 52;
        const ridgeSteps = 28;
        for (let i = 0; i <= ridgeSteps; i++) {
            const u = i / ridgeSteps;
            const rx = rMinX + u * (rMaxX - rMinX) + farX;
            const wave =
                Math.sin(u * Math.PI * 2.55 + 0.4 + this._time * 0.08) * 18 +
                Math.cos(u * Math.PI * 5.1 - 0.8) * 9 +
                Math.sin(u * Math.PI * 7.6 + 1.9) * 4;
            const ry = H - 22 - Math.max(-10, wave) + farY;
            ridgePts[2 + i * 2] = rx;
            ridgePts[3 + i * 2] = ry;
        }
        ridgePts[60] = rMaxX;
        ridgePts[61] = H + 52;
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

        // ===== Depth Plane 2 (Mid, 0.48x parallax): Organic rounded-puff clouds batched into 3 alpha passes + viewport culled! =====
        const midX = px * 0.48;
        const midY = py * 0.48;
        let visClouds = 0;
        const visMinX = vb.minX - 96;
        const visMaxX = vb.maxX + 96;
        for (let i = 0; i < SKY_CLOUDS.length; i++) {
            const c = SKY_CLOUDS[i];
            const cx = ((((c.x - skyMinX + this._time * (6.2 + (i % 5) * 1.4)) % skySpanW) + skySpanW) % skySpanW) + skyMinX + midX;
            if (cx < visMinX || cx > visMaxX) continue;
            this._cloudX[visClouds] = cx;
            this._cloudY[visClouds] = c.y + Math.sin(this._time * 0.85 + i * 1.7) * 3.0 + midY;
            this._cloudS[visClouds] = c.s;
            visClouds++;
        }
        if (visClouds > 0) {
            g.save();
            g.alpha(0.34);
            for (let i = 0; i < visClouds; i++) {
                const cx = this._cloudX[i], cy = this._cloudY[i], s = this._cloudS[i];
                g.drawCircle(cx, cy + 7 * s, 26 * s, biome.cloudShadow);
                g.drawCircle(cx - 24 * s, cy + 12 * s, 19 * s, biome.cloudShadow);
                g.drawCircle(cx + 25 * s, cy + 12 * s, 21 * s, biome.cloudShadow);
                g.drawPath(cx - 34 * s, cy + 8 * s, roundRectPath(68 * s, 21 * s, 10.5 * s), { fillStyle: biome.cloudShadow });
            }
            g.restore();
            g.save();
            g.alpha(0.9);
            for (let i = 0; i < visClouds; i++) {
                const cx = this._cloudX[i], cy = this._cloudY[i], s = this._cloudS[i];
                g.drawCircle(cx - 24 * s, cy + 7 * s, 19 * s, '#FFFFFF');
                g.drawCircle(cx + 25 * s, cy + 7 * s, 21 * s, '#FFFFFF');
                g.drawCircle(cx - 8 * s, cy - 1 * s, 24 * s, '#FFFFFF');
                g.drawCircle(cx + 9 * s, cy + 2 * s, 22 * s, '#FFFFFF');
                g.drawPath(cx - 36 * s, cy + 5 * s, roundRectPath(72 * s, 20 * s, 10 * s), { fillStyle: '#FFFFFF' });
            }
            g.restore();
            if (this._effectiveQuality !== 'low') {
                g.save();
                g.alpha(0.62);
                for (let i = 0; i < visClouds; i++) {
                    const cx = this._cloudX[i], cy = this._cloudY[i], s = this._cloudS[i];
                    g.drawCircle(cx - 12 * s, cy - 9 * s, 12 * s, '#FFFBEB');
                    g.drawCircle(cx + 7 * s, cy - 6 * s, 10 * s, '#FFFBEB');
                }
                g.restore();
            }
        }

        // ===== Depth Plane 3 (Near sky, 0.78x parallax): Quality-scaled starlight twinkles & batched pastel motes =====
        const nearX = px * 0.78;
        const nearY = py * 0.78;
        const starCount = this._effectiveQuality === 'low' ? 5 : this._effectiveQuality === 'medium' ? 10 : 15;
        const moteCount = this._effectiveQuality === 'low' ? 5 : this._effectiveQuality === 'medium' ? 10 : 15;
        const starSpanW = Math.max(W - 60, vb.width - 40);
        g.save();
        g.alpha(0.78);
        for (let i = 0; i < starCount; i++) {
            const sx = ((i * 113 + 46) % starSpanW) + (vb.minX + 20) + nearX * 0.55;
            const sy = ((i * 59 + 72) % (H - 160)) + 60 + nearY * 0.55;
            const tw = 2.8 + Math.sin(this._time * 3.8 + i) * 2.1;
            g.drawLine(sx - tw, sy, sx + tw, sy, '#FFFFFF', 1.8);
            g.drawLine(sx, sy - tw, sx, sy + tw, '#FFFFFF', 1.8);
            g.drawCircle(sx, sy, 1.6, '#FEF08A');
        }
        g.restore();
        const moteSpanW = vb.width + 60;
        // Batch drifting motes into 2 alpha passes instead of 22 individual save/alpha/restore closures!
        for (let pass = 0; pass < 2; pass++) {
            g.save();
            g.alpha(pass === 0 ? 0.36 : 0.6);
            for (let i = pass; i < moteCount; i += 2) {
                const mx = ((((i * 113 + 35 + this._time * (5.5 + (i % 4) * 2.2)) % moteSpanW) + moteSpanW) % moteSpanW) + (vb.minX - 30) + nearX;
                const my = (((i * 73 + 90 - this._time * (3.2 + (i % 3) * 1.4)) % (H + 40) + (H + 40)) % (H + 40) - 20) + nearY;
                const sway = Math.sin(this._time * 1.9 + i * 1.3) * 4.5;
                const mr = 1.6 + (i % 3) * 0.85;
                g.drawCircle(mx + sway, my, mr, SKY_MOTE_COLS[i % SKY_MOTE_COLS.length]);
            }
            g.restore();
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

        // Round 27: Airy Feathered Storybook Breeze Corridor (soft nested washes + directional intake/exit cloud-tuft borders!)
        VfxDraw.withAlpha(g, buddyInWind ? 0.2 : 0.11, () => {
            g.drawPath(wz.x - 6, wz.y - 6, roundRectPath(wz.w + 12, wz.h + 12, 34), { fillStyle: auraFill });
        });
        VfxDraw.withAlpha(g, buddyInWind ? 0.18 : 0.1, () => {
            g.drawPath(wz.x + 2, wz.y + 2, roundRectPath(Math.max(12, wz.w - 4), Math.max(12, wz.h - 4), 26), { fillStyle: wz.color });
        });
        // Soft directional breeze bands sweeping smoothly inside the corridor (replaces boxy solid border!)
        const mag = Math.hypot(wz.fx, wz.fy) || 1;
        const dx = wz.fx / mag;
        const dy = wz.fy / mag;
        const nx = -dy;
        const ny = dx;
        const cx = wz.x + wz.w * 0.5;
        const cy = wz.y + wz.h * 0.5;
        const isVert = Math.abs(dy) >= Math.abs(dx);
        const bandCount = 3;
        for (let b = 0; b < bandCount; b++) {
            const frac = (b + 0.5) / bandCount;
            const pulse = 0.75 + Math.sin(this._time * 3.2 + b * 1.7) * 0.25;
            VfxDraw.withAlpha(g, (buddyInWind ? 0.2 : 0.11) * pulse, () => {
                if (isVert) {
                    const bx0 = wz.x + frac * wz.w - 11;
                    g.drawPath(bx0, wz.y + 8, roundRectPath(22, Math.max(12, wz.h - 16), 11), { fillStyle: '#FFFFFF' });
                } else {
                    const by0 = wz.y + frac * wz.h - 11;
                    g.drawPath(wz.x + 8, by0, roundRectPath(Math.max(12, wz.w - 16), 22, 11), { fillStyle: '#FFFFFF' });
                }
            });
        }
        // Subtle dashed side-guides along the corridor perimeter (never harsh rectangle box!)
        VfxDraw.withAlpha(g, buddyInWind ? 0.62 : 0.32, () => {
            g.drawPath(wz.x, wz.y, roundRectPath(wz.w, wz.h, 28), undefined, {
                strokeStyle: '#FFFFFF',
                lineWidth: buddyInWind ? 2.2 : 1.3,
            });
        });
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
            const pts = this._allocBuf(22);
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
                pts[i * 2] = px;
                pts[i * 2 + 1] = py;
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
        // Round 27: Lush Storybook Cloud-Tuft Borders hugging intake & exit wind edges!
        VfxDraw.withAlpha(g, buddyInWind ? 0.72 : 0.52, () => {
            const tufts = 4;
            for (let t = 0; t < tufts; t++) {
                const u = (t + 0.5) / tufts;
                const puffR = (t % 2 === 0 ? 10.5 : 8.2) + Math.sin(this._time * 2.8 + t * 1.4) * 1.1;
                if (isVert) {
                    const tx = wz.x + 14 + u * Math.max(12, wz.w - 28);
                    g.drawCircle(tx, wz.y + wz.h - 4, puffR, '#FFFFFF');
                    g.drawCircle(tx, wz.y + 4, puffR * 0.82, '#FFFFFF');
                } else {
                    const ty = wz.y + 14 + u * Math.max(12, wz.h - 28);
                    g.drawCircle(wz.x + 4, ty, puffR, '#FFFFFF');
                    g.drawCircle(wz.x + wz.w - 4, ty, puffR * 0.82, '#FFFFFF');
                }
            }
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
        } else if (unlockWave > 0.02) {
            // Round 23: Evaporating Golden-Mint Prism Barrier Flash right as laser beam shatters!
            VfxDraw.withAlpha(g, unlockWave * 0.65, () => {
                g.drawLine(gt.gateA.x, gt.gateA.y, gt.gateB.x, gt.gateB.y, '#34D399', 14 * unlockWave + 2);
                g.drawLine(gt.gateA.x, gt.gateA.y, gt.gateB.x, gt.gateB.y, '#FFFFFF', 4.5 * unlockWave + 1);
            });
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
        // Round 5: Lift planet face slightly upward so tilted planetary ring NEVER clips mouth or cheeks!
        const r = pl.radius;
        const s = Math.max(0.68, Math.min(1.18, r / 58));
        const fcx = 0;
        const fcy = -r * 0.17;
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
        const tilt = pl.isGoal ? -0.2 : isRepel ? 0.24 : -0.26;
        const ringRx = r * (pl.isGoal ? 1.48 : 1.54);
        const ringRy = r * (pl.isGoal ? 0.34 : 0.37);
        const ringCenterY = pl.y + r * 0.14;
        const ringFill = pl.isGoal ? (winPreview ? '#BBF7D0' : '#FDE68A') : isRepel ? '#F9A8D4' : '#7DD3FC';
        const ringHi = pl.isGoal ? '#FFFBEB' : isRepel ? '#FCE7F3' : '#E0F2FE';
        const ringW = Math.max(4.5, r * 0.115);

        // Orbiting pastel mini-moonlet position (drawn behind planet when sin(oa) < 0, in front when >= 0!)
        const moonPhase = this._time * (isRepel ? -0.85 : 0.72) + pl.x * 0.015;
        const moonBack = Math.sin(moonPhase) < 0;
        const moonLocalX = Math.cos(moonPhase) * ringRx;
        const moonLocalY = Math.sin(moonPhase) * ringRy;
        const cosT = Math.cos(tilt);
        const sinT = Math.sin(tilt);
        const moonX = pl.x + moonLocalX * cosT - moonLocalY * sinT;
        const moonY = ringCenterY + moonLocalX * sinT + moonLocalY * cosT;
        const drawMiniMoon = () => {
            if (pl.isGoal) return;
            const mr = Math.max(4.4, r * 0.13);
            const mFill = isRepel ? '#FDE047' : '#FFFBEB';
            g.drawCircle(moonX, moonY, mr, mFill, ink, 1.8);
            g.drawCircle(moonX - mr * 0.28, moonY - mr * 0.28, mr * 0.34, '#FFFFFF');
        };

        // 1. Back half of tilted 3D pastel planetary ring (+ moonlet if currently behind!)
        this._drawPlanetRingHalf(g, pl.x, ringCenterY, ringRx, ringRy, tilt, true, ringFill, ringHi, ringW, pl.isGoal ? 0.74 : 0.9);
        if (moonBack) drawMiniMoon();

        // 2. Main Storybook Cel-Shaded Planet Sphere (with joyful rhythmic victory bounce on Goal Planet!)
        const winHopScale = pl.isGoal && this._model.levelWon ? 1 + Math.abs(Math.sin(this._time * 9.5)) * 0.055 : 1;
        g.save();
        g.translate(pl.x, pl.y);
        g.rotate(rock);
        if (winHopScale > 1.001) g.scale(winHopScale, 2 - winHopScale);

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

        // Specular highlight bubbles (zero triple-nested save/restore so outer transform NEVER pops early!)
        VfxDraw.withAlpha(g, 0.84, () => {
            g.drawCircle(-r * 0.44, -r * 0.44, r * 0.17, '#FFFFFF');
            g.drawCircle(-r * 0.6, -r * 0.2, r * 0.075, '#FFFFFF');
        });
        g.restore();

        // Crisp Storybook Cel-Art Outer Planet Rim drawn cleanly in world space (ZERO stray (0,0) leak!)
        g.save();
        g.translate(pl.x, pl.y);
        if (winHopScale > 1.001) g.scale(winHopScale, 2 - winHopScale);
        g.drawCircle(0, 0, r, undefined, ink, Math.max(2.5, Math.min(3.2, r * 0.058)));
        g.restore();

        // 3. Crisp Kirby-style Planet Expression over the open pastel center!
        this._drawPlanetFace(g, pl, winPreview, buddyInside, bx, by, rock);

        // 4. Front half of tilted 3D pastel planetary ring (+ moonlet when crossing in front!)
        this._drawPlanetRingHalf(g, pl.x, ringCenterY, ringRx, ringRy, tilt, false, ringFill, ringHi, ringW, pl.isGoal ? 0.78 : 0.94);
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

        // Soft airy atmospheric radial haze inside gravity well (1 batched alpha pass!)
        g.save();
        g.alpha(winPreview || buddyInside ? 0.13 : 0.08);
        g.drawCircle(pl.x, pl.y, pl.gravityRadius, auraCol);
        g.drawCircle(pl.x, pl.y, pl.radius + (pl.gravityRadius - pl.radius) * 0.52, auraCol);
        g.restore();

        // Delicate Swirling Curved Gravitational Flow Streamlines batched in 1 alpha pass (zero-GC pooled buffer)!
        const streamCount = this._effectiveQuality === 'low' ? 2 : this._effectiveQuality === 'medium' ? 3 : 4;
        const streamSpeed = buddyInside ? 0.78 : 0.34;
        const streamBaseA = buddyInside ? 0.3 : winPreview ? 0.22 : 0.16;
        g.save();
        g.alpha(streamBaseA);
        for (let i = 0; i < streamCount; i++) {
            const pts = this._allocBuf(14);
            const baseA = (i * Math.PI * 2) / streamCount + this._time * (isRepel ? -0.18 : 0.22);
            const ph = (this._time * streamSpeed + i * (1 / streamCount)) % 1;
            const rOuter = pl.gravityRadius - 6;
            const rInner = pl.radius + 14;
            const segs = 6;
            const arcSpan = 0.42;
            for (let k = 0; k <= segs; k++) {
                const u = k / segs;
                const progress = isRepel ? ph * 0.58 + u * 0.42 : 1 - (ph * 0.58 + u * 0.42);
                const r = rInner + (rOuter - rInner) * Math.max(0, Math.min(1, progress));
                const swirl = (1 - progress) * (isRepel ? -0.45 : 0.55);
                const a = baseA + swirl + u * (isRepel ? -arcSpan * 0.25 : arcSpan * 0.25);
                pts[k * 2] = pl.x + Math.cos(a) * r;
                pts[k * 2 + 1] = pl.y + Math.sin(a) * r;
            }
            g.drawLines(0, 0, pts, rimCol, buddyInside ? 2.1 : 1.5);
            g.drawCircle(pts[pts.length - 2], pts[pts.length - 1], buddyInside ? 2.4 : 1.7, '#FFFFFF');
        }
        g.restore();

        // R64 & R65: Animated inward-pull / outward-push harmonic wave rings + Goal Planet Sanctuary Orbital Sparkles!
        const waveCount = this._effectiveQuality === 'low' ? 1 : 2;
        for (let w = 0; w < waveCount; w++) {
            const waveCycle = (this._time * (buddyInside ? 0.85 : 0.36) + (pl.x * 0.003) + w * 0.5) % 1;
            const waveFrac = isRepel ? waveCycle : 1 - waveCycle;
            const waveR = pl.radius + 10 + waveFrac * (pl.gravityRadius - pl.radius - 10);
            const waveA = Math.sin(waveCycle * Math.PI) * (buddyInside ? 0.34 : winPreview ? 0.24 : 0.14);
            if (waveA > 0.01) {
                g.save();
                g.alpha(waveA);
                g.drawCircle(pl.x, pl.y, waveR, undefined, rimCol, buddyInside ? 2.0 : 1.35);
                g.restore();
            }
        }
        if (pl.isGoal && this._effectiveQuality !== 'low') {
            // R64: Gentle rotating golden orbital sparkles batched in 1 alpha pass!
            g.save();
            g.alpha(winPreview ? 0.88 : 0.56);
            const gsSize = winPreview ? 5.6 : 4.2;
            const gsCol = winPreview ? '#10B981' : '#FDE047';
            for (let sk = 0; sk < 3; sk++) {
                const ga = this._time * 0.68 + (sk * Math.PI * 2) / 3;
                const gr = pl.radius + 26 + Math.sin(this._time * 2.4 + sk) * 4;
                this._drawStarburst4(g, pl.x + Math.cos(ga) * gr, pl.y + Math.sin(ga) * gr, gsSize, gsSize * 0.3, gsCol, this._time * 2 + sk);
            }
            g.restore();
        }

        // Crisp legible dashed gravity boundary ring (optimized dash count for 60 FPS mobile!)
        const dashCount = Math.max(18, Math.round(pl.gravityRadius * 0.11));
        const stepA = (Math.PI * 2) / dashCount;
        const dashArc = stepA * 0.5;
        const rotSpeed = buddyInside ? 0.18 : 0.06;
        const rotPhase = this._time * (isRepel ? -rotSpeed : rotSpeed);
        const ringAlpha = winPreview ? 0.44 : buddyInside ? 0.48 : 0.28;
        g.save();
        g.alpha(ringAlpha);
        const dashLw = winPreview || buddyInside ? 2.2 : 1.6;
        for (let i = 0; i < dashCount; i++) {
            const a0 = rotPhase + i * stepA;
            const a1 = a0 + dashArc;
            g.drawLine(
                pl.x + Math.cos(a0) * pl.gravityRadius,
                pl.y + Math.sin(a0) * pl.gravityRadius,
                pl.x + Math.cos(a1) * pl.gravityRadius,
                pl.y + Math.sin(a1) * pl.gravityRadius,
                rimCol,
                dashLw
            );
        }
        g.restore();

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

        // Delicate orbiting dust motes batched in 1 alpha pass (eliminates 4 closures/planet!)
        const moteCount = pl.isGoal ? 4 : 3;
        const moteColor = pl.isGoal ? '#FEF08A' : pl.strength < 0 ? '#F9A8D4' : '#BAE6FD';
        g.save();
        g.alpha(0.74);
        for (let i = 0; i < moteCount; i++) {
            const oa = this._time * (pl.strength < 0 ? -0.95 : 0.85) + (i * Math.PI * 2) / moteCount + pl.x * 0.01;
            const orbitR = pl.radius + 13 + (i % 2) * 8;
            const mx = pl.x + Math.cos(oa) * orbitR;
            const my = pl.y + Math.sin(oa) * orbitR * 0.86;
            g.drawCircle(mx, my, 2.2 + (i % 2) * 0.8, i === 0 ? '#FFFFFF' : moteColor);
        }
        g.restore();

        if (pl.isGoal) {
            const bob = Math.sin(this._time * 4.2) * 3.5;
            const crownR = winPreview ? 16.5 * (1 + Math.sin(this._time * 6) * 0.08) : 15.5;
            // Round 25: Victory Capture Spectacle — twin orbiting pastel rainbow ribbons & pulsing golden crown halo!
            if (this._model.levelWon) {
                for (let rib = 0; rib < 2; rib++) {
                    const ribR = pl.radius * (1.38 + rib * 0.18);
                    const ribSpin = this._time * (rib === 0 ? 3.2 : -2.6) + rib * Math.PI;
                    const ribCol = rib === 0 ? '#F472B6' : '#38BDF8';
                    const ribPts: number[] = [];
                    for (let k = 0; k <= 10; k++) {
                        const a = ribSpin + (k / 10) * 1.65;
                        ribPts.push(pl.x + Math.cos(a) * ribR, pl.y + Math.sin(a) * ribR * 0.88);
                    }
                    VfxDraw.withAlpha(g, 0.72, () => {
                        g.drawLines(0, 0, ribPts, ribCol, 4.4);
                        g.drawLines(0, 0, ribPts, '#FFFFFF', 1.6);
                    });
                    const headX = ribPts[ribPts.length - 2];
                    const headY = ribPts[ribPts.length - 1];
                    this._drawStarburst4(g, headX, headY, 6.2, 2.2, '#FEF08A', this._time * 5 * (rib === 0 ? 1 : -1));
                }
                const haloWave = (this._time * 2.2) % 1;
                VfxDraw.withAlpha(g, (1 - haloWave) * 0.75, () => {
                    g.drawCircle(pl.x, pl.y - pl.radius - 17 + bob, 14 + haloWave * 22, undefined, '#FDE047', 2.4 * (1 - haloWave) + 0.8);
                });
            }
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

        // Round 24: Concentric rippling event-horizon lensing rings & spiraling intake star-motes!
        if (!onCooldown) {
            for (let lr = 0; lr < 2; lr++) {
                const lp = (this._time * (0.75 + suctionProx * 1.1) + lr * 0.5) % 1;
                const lensR = radius * (1.42 - lp * 0.42);
                const lensA = Math.sin(lp * Math.PI) * (0.22 + suctionProx * 0.36);
                VfxDraw.withAlpha(g, lensA, () => {
                    g.drawCircle(pos.x, pos.y, lensR, undefined, lr === 0 ? '#A5F3FC' : color, 1.4 + suctionProx * 1.1);
                });
            }
        }
        // 3 Inward-pulling spiral intake arcs + intake star-motes when Buddy approaches within radius + 95px (portalCooldown <= 0)!
        if (suctionProx > 0.04 && !onCooldown) {
            const intakeFlow = this._time * (2.2 + suctionProx * 1.8);
            for (let arm = 0; arm < 3; arm++) {
                const arcPts = this._allocBuf(14);
                const phase = (intakeFlow + arm / 3) % 1;
                const arcSegs = 6;
                const rOuter = radius + 24 + suctionProx * 14;
                const rInner = radius * 0.84;
                for (let k = 0; k <= arcSegs; k++) {
                    const u = k / arcSegs;
                    const frac = Math.min(1, phase * 0.65 + u * 0.55);
                    const r = rOuter + (rInner - rOuter) * frac;
                    const a = spinAngle * 1.15 + (arm * Math.PI * 2) / 3 - frac * 1.35;
                    arcPts[k * 2] = pos.x + Math.cos(a) * r;
                    arcPts[k * 2 + 1] = pos.y + Math.sin(a) * r;
                }
                const arcAlpha = Math.sin(phase * Math.PI) * (0.35 + suctionProx * 0.55);
                VfxDraw.withAlpha(g, arcAlpha, () => {
                    g.drawLines(0, 0, arcPts, color, 2.6 + suctionProx * 1.2);
                    g.drawLines(0, 0, arcPts, '#FFFFFF', 1.2);
                });
                // Spiraling intake star-motes rushing into the vortex
                if (suctionProx > 0.1) {
                    const mFrac = (phase + 0.32) % 1;
                    const mr = rOuter + (rInner * 0.65 - rOuter) * mFrac;
                    const ma = spinAngle * 1.3 + (arm * Math.PI * 2) / 3 - mFrac * 1.8;
                    VfxDraw.withAlpha(g, Math.sin(mFrac * Math.PI) * (0.55 + suctionProx * 0.4), () => {
                        this._drawStarburst4(g, pos.x + Math.cos(ma) * mr, pos.y + Math.sin(ma) * mr, 4.2 + suctionProx * 1.8, 1.4, '#FEF08A', ma);
                    });
                }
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
            // 3 Luminous pastel galaxy spiral arms swirling smoothly into the core (zero-GC pooled buffer!)
            const armCols = [color, '#67E8F9', '#F0ABFC'];
            for (let arm = 0; arm < 3; arm++) {
                const spiralPts = this._allocBuf(22);
                for (let k = 0; k <= 10; k++) {
                    const frac = k / 10;
                    const a = spinAngle * 1.45 + (arm * Math.PI * 2) / 3 + frac * 2.85;
                    const r = (0.14 + frac * 0.72) * radius;
                    spiralPts[k * 2] = pos.x + Math.cos(a) * r;
                    spiralPts[k * 2 + 1] = pos.y + Math.sin(a) * r;
                }
                VfxDraw.withAlpha(g, 0.75, () => g.drawLines(0, 0, spiralPts, armCols[arm], 3.8));
                VfxDraw.withAlpha(g, 0.92, () => g.drawLines(0, 0, spiralPts, '#FFFFFF', 1.45));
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

    /** Radiant Amber-Coral Cracked Fragile Crystal (clearly smashable with Overdrive / high speed!). */
    private _drawFragileCrystalCluster(g: Laya.Graphics, cx: number, cy: number, r: number, rot: number): void {
        const outline = '#7C2D12';
        const deepFill = '#EA580C';
        const midFill = '#FB923C';
        const lightFill = '#FED7AA';
        const coreHi = '#FEF3C7';
        g.save();
        g.translate(cx, cy);
        g.rotate(rot);
        const hex: number[] = [];
        for (let i = 0; i < 6; i++) {
            const a = -Math.PI * 0.5 + (i * Math.PI) / 3;
            const rr = i % 2 === 0 ? r * 1.04 : r * 0.88;
            hex.push(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        g.drawPoly(0, 0, hex, midFill, outline, 2.8);
        g.drawPoly(0, 0, [0, 0, hex[0], hex[1], hex[10], hex[11], hex[8], hex[9]], lightFill);
        g.drawPoly(0, 0, [0, 0, hex[2], hex[3], hex[4], hex[5], hex[6], hex[7]], deepFill);
        g.drawPoly(0, 0, hexPoly(0, 0, r * 0.44), coreHi, '#F59E0B', 1.4);
        // Bright glowing white-gold fracture lightning cracks signaling "SMASH ME!"
        const crack1 = [-r * 0.58, -r * 0.24, -r * 0.14, -r * 0.04, r * 0.12, -r * 0.22, r * 0.56, r * 0.16];
        const crack2 = [-r * 0.12, r * 0.62, 0, r * 0.14, r * 0.34, -r * 0.44];
        g.drawLines(0, 0, crack1, '#FFFBEB', 2.8);
        g.drawLines(0, 0, crack2, '#FEF08A', 2.2);
        g.drawCircle(-r * 0.16, -r * 0.2, Math.max(2.4, r * 0.11), '#FFFFFF');
        g.restore();
    }

    /** Toy-Box Contraption #1: Glossy Neon-Pastel Cosmic Pinball Bumper with spring pop & concentric shock ring! */
    private _drawPinballBumper(g: Laya.Graphics, bm: PinballBumper, idx: number): void {
        const col = bm.color ?? '#FB7185';
        const flash = this._model.bumperFlash[idx] ?? 0;
        const popScale = 1 + Math.sin(flash * Math.PI) * 0.24;
        const r = bm.radius * popScale;
        const idlePulse = 0.5 + Math.sin(this._time * 4.4 + idx * 1.5) * 0.5;

        // Soft ambient pinball halo ring
        VfxDraw.withAlpha(g, 0.22 + flash * 0.48 + idlePulse * 0.1, () => {
            g.drawCircle(bm.x, bm.y, r + 9 + flash * 16, col);
        });
        // Outer white ceramic rim + bold toon outline
        g.drawCircle(bm.x, bm.y, r, '#FFFFFF', '#4E4760', 3.0);
        // Vibrant pastel mushroom cap
        g.drawCircle(bm.x, bm.y, r * 0.78, flash > 0.25 ? '#FEF08A' : col, '#4E4760', 2.0);
        // Inner bright pinball ring + sunlit specular dome
        g.drawCircle(bm.x, bm.y, r * 0.52, '#FFFBEB', col, 1.8);
        g.drawCircle(bm.x - r * 0.24, bm.y - r * 0.26, r * 0.18, '#FFFFFF');
        // Spinning 4-point center starburst emblem
        this._drawStarburst4(g, bm.x, bm.y, r * 0.38, r * 0.14, flash > 0.2 ? '#F59E0B' : col, this._time * 1.6 + idx);
    }

    /** Toy-Box Contraption #2: Floating Directional Rainbow Boost Ring Hoop with animated turbo chevrons! */
    private _drawBoostRing(g: Laya.Graphics, rg: BoostRing, idx: number): void {
        const col = rg.color ?? '#14B8A6';
        const flash = this._model.ringFlash[idx] ?? 0;
        const r = rg.radius * (1 + flash * 0.18);
        const dirX = Math.cos(rg.angle);
        const dirY = Math.sin(rg.angle);
        const nx = -dirY;
        const ny = dirX;

        // Soft glowing turbo field behind the hoop
        VfxDraw.withAlpha(g, 0.2 + flash * 0.45, () => {
            g.drawCircle(rg.x, rg.y, r + 10 + flash * 12, col);
        });
        // Tilted 3D perspective ellipse hoop drawn cleanly as world-space polyline!
        const ringPts = this._allocBuf(42);
        const rx = r * 0.38;
        const ry = r;
        for (let i = 0; i <= 20; i++) {
            const a = (i / 20) * Math.PI * 2;
            const lx = Math.cos(a) * rx;
            const ly = Math.sin(a) * ry;
            ringPts[i * 2] = rg.x + dirX * lx + nx * ly;
            ringPts[i * 2 + 1] = rg.y + dirY * lx + ny * ly;
        }
        g.drawLines(0, 0, ringPts, '#4E4760', 9.5);
        g.drawLines(0, 0, ringPts, flash > 0.2 ? '#FEF08A' : col, 5.8);
        g.drawLines(0, 0, ringPts, '#FFFFFF', 2.0);

        // Twin animated directional turbo chevrons streaming through the hoop!
        const anim = (this._time * 2.6 + idx * 0.4) % 1;
        for (let k = 0; k < 2; k++) {
            const u = (anim + k * 0.5) % 1;
            const distOff = -r * 0.45 + u * r * 1.25;
            const cx = rg.x + dirX * distOff;
            const cy = rg.y + dirY * distOff;
            const w = r * 0.34 * (1 - u * 0.25);
            const chev = [
                cx - dirX * 7 + nx * w,
                cy - dirY * 7 + ny * w,
                cx + dirX * 8,
                cy + dirY * 8,
                cx - dirX * 7 - nx * w,
                cy - dirY * 7 - ny * w,
            ];
            const alpha = Math.sin(u * Math.PI) * 0.92;
            VfxDraw.withAlpha(g, alpha, () => {
                g.drawLines(0, 0, chev, '#4E4760', 5.2);
                g.drawLines(0, 0, chev, '#FEF08A', 2.6);
            });
        }
    }

    /** Toy-Box Contraption #3: Luminous Cyan/Magenta Gravity Flip Prism with animated ↑/↓ inversion arrows! */
    private _drawGravityFlipRing(g: Laya.Graphics, gf: GravityFlipRing, idx: number): void {
        const sign = gf.targetSign ?? (this._model.gravitySign === 1 ? -1 : 1);
        const col = gf.color ?? (sign < 0 ? '#06B6D4' : '#EC4899');
        const soft = sign < 0 ? '#CFFAFE' : '#FCE7F3';
        const flash = this._model.flipFlash[idx] ?? 0;
        const r = gf.radius * (1 + flash * 0.2);

        VfxDraw.withAlpha(g, 0.24 + flash * 0.44, () => {
            g.drawCircle(gf.x, gf.y, r + 10 + flash * 14, col);
        });
        const diamond = [gf.x, gf.y - r, gf.x + r * 0.92, gf.y, gf.x, gf.y + r, gf.x - r * 0.92, gf.y];
        g.drawPoly(0, 0, diamond, soft, '#4E4760', 3.0);
        g.drawPoly(0, 0, [gf.x, gf.y - r * 0.72, gf.x + r * 0.66, gf.y, gf.x, gf.y + r * 0.72, gf.x - r * 0.66, gf.y], '#FFFFFF', col, 2.2);

        // Animated bobbing double arrows pointing in the target gravity direction!
        const dirY = sign < 0 ? -1 : 1;
        const shift = ((this._time * 28) % 14) * dirY - 7 * dirY;
        for (const offX of [-8, 8]) {
            const ax = gf.x + offX;
            const ay = gf.y + shift * 0.65;
            const arr = [ax - 6, ay - dirY * 2, ax, ay + dirY * 8, ax + 6, ay - dirY * 2];
            g.drawLines(0, 0, arr, '#4E4760', 4.6);
            g.drawLines(0, 0, arr, col, 2.4);
        }
    }

    /** Toy-Box Contraption #4: Donkey-Kong Style Rotating Pastel Star Cannon with Sightline & TAP-TO-FIRE cue! */
    private _drawStarCannon(g: Laya.Graphics, cn: StarCannon, idx: number): void {
        const col = cn.color ?? '#F59E0B';
        const isLoaded = this._model.simulating && this._model.activeCannonIdx === idx;
        const flash = this._model.cannonFlash[idx] ?? 0;
        const aimAng = isLoaded
            ? this._model.cannonAngle
            : this._model.getCannonAimAngle(idx, this._model.simulating ? this._model.simTime : 0);
        const dirX = Math.cos(aimAng);
        const dirY = Math.sin(aimAng);
        const nx = -dirY;
        const ny = dirX;
        const r = cn.radius;
        const recoil = flash * 10;

        // Animated golden aiming dotted beam showing exact cannon launch trajectory!
        const beamLen = isLoaded ? 185 : 115;
        const step = 18;
        const phase = (this._time * 48) % step;
        VfxDraw.withAlpha(g, isLoaded ? 0.88 : 0.46, () => {
            for (let d = r + 10 + phase; d < beamLen; d += step) {
                const px = cn.x + dirX * d;
                const py = cn.y + dirY * d;
                const dotR = isLoaded ? 4.2 : 3.0;
                g.drawCircle(px, py, dotR, '#FEF08A', col, 1.2);
            }
        });

        // Pulsing halo ring when Buddy is loaded inside the cannon!
        if (isLoaded) {
            const pulse = 0.5 + Math.sin(this._time * 16) * 0.5;
            VfxDraw.withAlpha(g, 0.35 + pulse * 0.45, () => {
                g.drawCircle(cn.x, cn.y, r + 14 + pulse * 8, undefined, '#FDE047', 3.4);
            });
        }

        // Cannon barrel body (oriented along aimAng with crisp recoil!)
        const bx0 = cn.x - dirX * (r * 0.55 + recoil);
        const by0 = cn.y - dirY * (r * 0.55 + recoil);
        const bx1 = cn.x + dirX * (r * 0.96 - recoil);
        const by1 = cn.y + dirY * (r * 0.96 - recoil);
        const backHalf = r * 0.74;
        const frontHalf = r * 0.58;
        const barrel = [
            bx0 + nx * backHalf, by0 + ny * backHalf,
            bx1 + nx * frontHalf, by1 + ny * frontHalf,
            bx1 - nx * frontHalf, by1 - ny * frontHalf,
            bx0 - nx * backHalf, by0 - ny * backHalf,
        ];
        g.drawPoly(0, 0, barrel, isLoaded ? '#FEF08A' : '#FFFBEB', '#4E4760', 3.2);
        // Colored decorative band around barrel center
        const mx = cn.x - dirX * recoil;
        const my = cn.y - dirY * recoil;
        g.drawLine(mx + nx * (r * 0.66), my + ny * (r * 0.66), mx - nx * (r * 0.66), my - ny * (r * 0.66), col, 9.5);
        // Muzzle rim lip
        g.drawLine(bx1 + nx * (frontHalf + 3), by1 + ny * (frontHalf + 3), bx1 - nx * (frontHalf + 3), by1 - ny * (frontHalf + 3), '#4E4760', 8.0);
        g.drawLine(bx1 + nx * (frontHalf + 2), by1 + ny * (frontHalf + 2), bx1 - nx * (frontHalf + 2), by1 - ny * (frontHalf + 2), col, 4.4);
        // Star emblem on turret center
        UiIcons.drawStar(g, mx, my, r * 0.34, true, '#4E4760', isLoaded ? '#FB7185' : '#FDE047');

        // R27: Crisp pulsing golden "TAP TO BLAST!" / "点击即刻开炮!" prompt + radar ring right above loaded cannon!
        if (isLoaded) {
            const isEn = this._meta.settings.language === 'en';
            const lbl = isEn ? '⚡ TAP TO BLAST!' : '⚡ 点击即刻开炮!';
            const pw = isEn ? 136 : 128;
            const py = cn.y - r - 46 + Math.sin(this._time * 10) * 2.5;
            this._drawCeramicCapsule(g, cn.x - pw * 0.5, py, pw, 32, {
                fill: '#FEF9C3',
                border: '#F59E0B',
                borderW: 2.2,
                shadowY: 3,
            });
            VfxDraw.drawText(g, lbl, cn.x, py + 7.5, 'bold 13.5px PingFang SC', '#B45309', 'transparent', 0);
        }
    }

    /** Carnival Toy #5: Rotating Faceted Rainbow Prism Splitter (duplicates Buddy into 2 or 3 clones!) */
    private _drawPrismSplitter(g: Laya.Graphics, ps: PrismSplitter, idx: number): void {
        const used = this._model.splitterUsed[idx] ?? false;
        const flash = this._model.splitterFlash[idx] ?? 0;
        const col = ps.color ?? '#C084FC';
        const r = ps.radius * (1 + flash * 0.24);
        const total = (ps.extraClones ?? 1) + 1;
        const pulse = 0.5 + Math.sin(this._time * 5.2 + idx) * 0.5;
        const rot = this._time * 0.95 + idx * 0.7;

        VfxDraw.withAlpha(g, used ? 0.3 : 1.0, () => {
            // Soft outer prismatic halo
            VfxDraw.withAlpha(g, used ? 0.14 : 0.24 + pulse * 0.14, () => {
                g.drawCircle(ps.x, ps.y, r + 10 + pulse * 4, col);
            });
            // Orbiting clone-preview jewel pips (2 or 3 mini satellites circling the prism!)
            for (let k = 0; k < total; k++) {
                const a = rot + (k * Math.PI * 2) / total;
                const ox = ps.x + Math.cos(a) * (r + 5);
                const oy = ps.y + Math.sin(a) * (r + 5);
                const pipCol = k === 0 ? '#6366F1' : k === 1 ? '#38BDF8' : '#FB7185';
                g.drawCircle(ox, oy, 5.5, pipCol, '#FFFFFF', 1.8);
            }
            // Faceted crystal diamond body
            const pts = [
                ps.x, ps.y - r * 0.92,
                ps.x + r * 0.78, ps.y,
                ps.x, ps.y + r * 0.92,
                ps.x - r * 0.78, ps.y,
            ];
            g.drawPoly(0, 0, pts, flash > 0.2 ? '#FFFFFF' : '#FAF5FF', '#4E4760', 3.0);
            const inner = [
                ps.x, ps.y - r * 0.62,
                ps.x + r * 0.5, ps.y,
                ps.x, ps.y + r * 0.62,
                ps.x - r * 0.5, ps.y,
            ];
            g.drawPoly(0, 0, inner, col, '#FFFFFF', 1.8);
            VfxDraw.drawText(
                g,
                `×${total}`,
                ps.x,
                ps.y - 8,
                'bold 15px PingFang SC',
                '#FFFFFF',
                '#4E4760',
                3.2
            );
        });
    }

    /** Carnival Toy #6: Domino StarBomb — explosive shockwave orb with subtle blast-radius dashed preview! */
    private _drawStarBomb(g: Laya.Graphics, bm: StarBomb, idx: number): void {
        const detonated = this._model.bombDetonated[idx] ?? false;
        const flash = this._model.bombFlash[idx] ?? 0;
        const fuse = this._model.bombFuseTimer[idx] ?? 0;
        const col = bm.color ?? '#F43F5E';
        const blastR = bm.blastRadius ?? 185;

        if (detonated) {
            if (flash > 0.02) {
                const expR = bm.radius + (1 - flash) * blastR;
                VfxDraw.withAlpha(g, flash * 0.55, () => {
                    g.drawCircle(bm.x, bm.y, expR, undefined, col, 6 * flash + 1.5);
                    g.drawCircle(bm.x, bm.y, expR * 0.72, undefined, '#FDE047', 4 * flash + 1);
                });
            }
            return;
        }

        const fastPulse = fuse > 0 ? 0.5 + Math.sin(this._time * 36) * 0.5 : 0.5 + Math.sin(this._time * 6 + idx) * 0.5;
        const r = bm.radius * (fuse > 0 ? 1.06 + fastPulse * 0.14 : 1 + fastPulse * 0.05);

        // Subtle dashed blast-radius preview halo so players immediately see which crystals & stars it clears!
        const dashCount = 22;
        const rotOff = this._time * 0.35;
        VfxDraw.withAlpha(g, fuse > 0 ? 0.52 : 0.2, () => {
            for (let d = 0; d < dashCount; d++) {
                const a0 = rotOff + (d * Math.PI * 2) / dashCount;
                const a1 = a0 + (Math.PI * 2) / (dashCount * 2.1);
                g.drawLine(
                    bm.x + Math.cos(a0) * blastR,
                    bm.y + Math.sin(a0) * blastR,
                    bm.x + Math.cos(a1) * blastR,
                    bm.y + Math.sin(a1) * blastR,
                    fuse > 0 ? '#FDE047' : col,
                    fuse > 0 ? 2.6 : 1.5
                );
            }
        });

        // Glowing warm aura
        VfxDraw.withAlpha(g, 0.25 + fastPulse * 0.18, () => {
            g.drawCircle(bm.x, bm.y, r + 9 + fastPulse * 4, col);
        });
        // Crisp cartoon glossy StarBomb sphere
        g.drawCircle(bm.x, bm.y, r, fuse > 0 && fastPulse > 0.5 ? '#FEF08A' : col, '#4E4760', 3.2);
        VfxDraw.withAlpha(g, 0.45, () => {
            g.drawCircle(bm.x - r * 0.26, bm.y - r * 0.28, r * 0.4, '#FFFFFF');
        });
        // Glowing 4-point starburst emblem inside orb
        this._drawStarburst4(g, bm.x, bm.y, r * 0.62, r * 0.22, '#FEF08A', this._time * 1.4 + idx);
        this._drawStarburst4(g, bm.x, bm.y, r * 0.36, r * 0.13, '#FFFFFF', this._time * 1.4 + idx);
    }

    /** Renders active Rainbow Prism Clone Buddies with luminous pastel comet trails & joyful expressions! */
    private _drawCloneBuddies(g: Laya.Graphics, alpha: number): void {
        for (const c of this._model.clones) {
            if (!c.active) continue;
            const cx = c.prevX + (c.x - c.prevX) * alpha;
            const cy = c.prevY + (c.y - c.prevY) * alpha;
            const tr = c.trail;
            if (tr.length >= 2) {
                for (let i = 1; i < tr.length; i++) {
                    const frac = i / tr.length;
                    VfxDraw.withAlpha(g, frac * 0.55, () => {
                        g.drawLine(tr[i - 1].x, tr[i - 1].y, tr[i].x, tr[i].y, c.hueColor, 3 + frac * 11);
                        g.drawLine(tr[i - 1].x, tr[i - 1].y, tr[i].x, tr[i].y, '#FFFFFF', 1.2 + frac * 4);
                    });
                }
            }
            const r = ORBIT_BALL_RADIUS * 0.9;
            // Pastel glowing aura halo
            VfxDraw.withAlpha(g, 0.34, () => {
                g.drawCircle(cx, cy, r + 7, c.hueColor);
            });
            // Adorable translucent Mini-Buddy sphere
            g.drawCircle(cx, cy, r, '#FFFFFF', c.hueColor, 3.0);
            VfxDraw.withAlpha(g, 0.32, () => {
                g.drawCircle(cx, cy, r - 2.5, c.hueColor);
            });
            // Joyful starry eyes + rosy cheeks
            const lookX = Math.max(-3, Math.min(3, c.vx * 0.008));
            const lookY = Math.max(-2.5, Math.min(2.5, c.vy * 0.008));
            g.drawCircle(cx - 5.2 + lookX, cy - 1.5 + lookY, 2.7, '#3B2D63');
            g.drawCircle(cx + 5.2 + lookX, cy - 1.5 + lookY, 2.7, '#3B2D63');
            g.drawCircle(cx - 6.0 + lookX, cy - 2.5 + lookY, 1.0, '#FFFFFF');
            g.drawCircle(cx + 4.4 + lookX, cy - 2.5 + lookY, 1.0, '#FFFFFF');
            VfxDraw.withAlpha(g, 0.55, () => {
                g.drawCircle(cx - 8.5 + lookX, cy + 3 + lookY, 2.4, '#FB7185');
                g.drawCircle(cx + 8.5 + lookX, cy + 3 + lookY, 2.4, '#FB7185');
            });
            // Cute mini crown pip marking Prism Clone
            UiIcons.drawStar(g, cx, cy - r - 6, 5.5, true, '#4E4760', '#FDE047');
        }
    }

    /** Renders Buddy & Prism Clones gliding along the recorded winning Highlight Replay buffer! */
    private _drawReplayActors(g: Laya.Graphics): void {
        if (this._replayLen < 2) return;
        const idx = Math.max(0, Math.min(this._replayLen - 1, Math.floor(this._replayPlayhead)));
        const frac = Math.max(0, Math.min(1, this._replayPlayhead - idx));
        const f0 = this._replayFrames[idx];
        const f1 = this._replayFrames[Math.min(this._replayLen - 1, idx + 1)];
        const bx = f0.bx + (f1.bx - f0.bx) * frac;
        const by = f0.by + (f1.by - f0.by) * frac;
        // Luminous rainbow replay ribbon up to current playhead
        const startI = Math.max(1, idx - 28);
        for (let i = startI; i <= idx; i++) {
            const p0 = this._replayFrames[i - 1];
            const p1 = this._replayFrames[i];
            const u = (i - startI) / Math.max(1, idx - startI + 1);
            const col = this._sampleRainbowHex((i * 0.04) % 1);
            VfxDraw.withAlpha(g, u * 0.72, () => {
                g.drawLine(p0.bx, p0.by, p1.bx, p1.by, col, 3 + u * 13);
            });
        }
        // Replay clones
        const drawMini = (a: boolean, x0: number, y0: number, x1: number, y1: number, col: string) => {
            if (!a) return;
            const rx = x0 + (x1 - x0) * frac;
            const ry = y0 + (y1 - y0) * frac;
            VfxDraw.withAlpha(g, 0.35, () => g.drawCircle(rx, ry, ORBIT_BALL_RADIUS + 4, col));
            g.drawCircle(rx, ry, ORBIT_BALL_RADIUS * 0.9, '#FFFFFF', col, 3.0);
            g.drawCircle(rx - 4.5, ry - 1.5, 2.4, '#3B2D63');
            g.drawCircle(rx + 4.5, ry - 1.5, 2.4, '#3B2D63');
        };
        drawMini(f0.c0a, f0.c0x, f0.c0y, f1.c0a ? f1.c0x : f0.c0x, f1.c0a ? f1.c0y : f0.c0y, '#38BDF8');
        drawMini(f0.c1a, f0.c1x, f0.c1y, f1.c1a ? f1.c1x : f0.c1x, f1.c1a ? f1.c1y : f0.c1y, '#FB7185');
        // Hero Buddy highlight orb
        const overGlow = f0.over > 0.4;
        VfxDraw.withAlpha(g, overGlow ? 0.45 : 0.25, () => {
            g.drawCircle(bx, by, ORBIT_BALL_RADIUS + (overGlow ? 12 : 6), overGlow ? '#FDE047' : '#818CF8');
        });
        g.drawCircle(bx, by, ORBIT_BALL_RADIUS, '#FFFFFF', '#4E4760', 3.2);
        g.drawCircle(bx - 5.5, by - 2, 3.0, '#3B2D63');
        g.drawCircle(bx + 5.5, by - 2, 3.0, '#3B2D63');
        g.drawCircle(bx - 6.3, by - 3, 1.1, '#FFFFFF');
        g.drawCircle(bx + 4.7, by - 3, 1.1, '#FFFFFF');
        g.drawCircle(bx - 9, by + 3, 2.6, '#FDA4AF');
        g.drawCircle(bx + 9, by + 3, 2.6, '#FDA4AF');
    }

    /** Floating top ceramic pill during Highlight Replay (never blocks playfield, tap anywhere to exit!) */
    private _drawReplayBanner(g: Laya.Graphics): void {
        const isEn = this._meta.settings.language === 'en';
        const prog = Math.min(1, this._replayPlayhead / Math.max(1, this._replayLen - 1));
        const pw = isEn ? 236 : 216;
        // R89: Subtle pastel cinema top/bottom framing + clean tappable Replay Banner!
        const vb = this._vp.virtualBounds;
        VfxDraw.withAlpha(g, 0.22, () => {
            g.drawRect(vb.minX - 4, vb.minY - 4, vb.width + 8, 12, '#312E81');
            g.drawRect(vb.minX - 4, vb.maxY - 8, vb.width + 8, 12, '#312E81');
        });
        const px = W * 0.5 - pw * 0.5;
        const py = TOP_LEFT_Y + TOP_LEFT_H + 12;
        this._drawCeramicCapsule(g, px, py, pw, 36, {
            fill: '#EEF2FF',
            border: '#6366F1',
            borderW: 2.0,
        });
        VfxDraw.drawText(
            g,
            isEn ? '▶ HIGHLIGHT REPLAY · TAP SKIP' : '▶ 高光神操作回放 · 轻点跳过',
            W * 0.5,
            py + 6,
            'bold 12.5px PingFang SC',
            '#4338CA',
            'transparent',
            0
        );
        const bw = pw - 36;
        g.drawPath(W * 0.5 - bw * 0.5, py + 26, roundRectPath(bw, 4.5, 2.2), { fillStyle: '#C7D2FE' });
        g.drawPath(W * 0.5 - bw * 0.5, py + 26, roundRectPath(Math.max(4, bw * prog), 4.5, 2.2), { fillStyle: '#6366F1' });
    }

    /**
     * Commercial-Grade Live Flight HUD Additions (<= 2% extra screen budget, unified ceramic chrome):
     * 1) Escalating Trick Combo Pill (×2 Indigo -> ×4 Gold -> ×6 Magenta -> ×8+ Rainbow FEVER!)
     * 2) Thumb-Friendly Star-Hop Charge Pill with Glowing Charge Pips (⚡微跃 ●●)
     */
    private _drawLiveComboAndHopHud(g: Laya.Graphics): void {
        if (!this._model.simulating || this._model.levelWon || this._model.levelFailed || this._isAnyModalOpen()) return;
        const isEn = this._meta.settings.language === 'en';

        const h = this._hud;
        // R38: Live Escalating Combo Multiplier Pill (anchored cleanly below edge-to-edge Stage Capsule!)
        const combo = this._model.comboCount;
        if (combo >= 2) {
            const popS = 1 + easeOutBack(this._comboPop) * 0.16;
            const isFever = combo >= 8;
            const isHot = combo >= 6;
            const isWarm = combo >= 4;
            const accent = isFever
                ? this._sampleRainbowHex((this._time * 0.65) % 1)
                : isHot
                  ? '#EC4899'
                  : isWarm
                    ? '#F59E0B'
                    : '#6366F1';
            const fill = isFever ? '#FEFCE8' : isHot ? '#FDF2F8' : isWarm ? '#FFFBEB' : '#EEF2FF';
            const pw = 204;
            const ph = 54;
            const x0 = h.topLeftX;
            const y0 = h.topY + h.topLeftH + 10;
            const cx = x0 + pw * 0.5;
            const cy = y0 + ph * 0.5;
            g.save();
            g.translate(cx * (1 - popS), cy * (1 - popS));
            g.scale(popS, popS);
            if (isHot || isFever) {
                VfxDraw.withAlpha(g, 0.24 + Math.sin(this._time * 12) * 0.08, () => {
                    g.drawPath(x0 - 4, y0 - 3, roundRectPath(pw + 8, ph + 6, (ph + 6) * 0.5), { fillStyle: accent });
                });
            }
            this._drawCeramicCapsule(g, x0, y0, pw, ph, {
                fill,
                border: accent,
                borderW: isFever ? 2.6 : 2.0,
            });
            if (isHot || isFever) {
                this._drawStarburst4(g, x0 + 20, y0 + 20, 7.6, 2.6, accent, this._time * 3.5);
            }
            const tag = isFever ? `×${combo} FEVER!` : `×${combo} ${isEn ? 'COMBO' : '连击'}`;
            VfxDraw.drawText(g, tag, x0 + (isHot || isFever ? 80 : 68), y0 + 7, 'bold 16.5px PingFang SC', accent, 'transparent', 0);
            VfxDraw.drawText(
                g,
                `${this._model.trickScore}`,
                x0 + pw - 36,
                y0 + 8.5,
                'bold 14px PingFang SC',
                CERAMIC_MUTED,
                'transparent',
                0
            );
            // Trick label + smooth draining combo timer bar
            const sub = this._lastTrickFeed || (isEn ? 'CHAIN!' : '连击升温');
            VfxDraw.drawText(g, sub, x0 + 66, y0 + 30, 'bold 12px PingFang SC', CERAMIC_MUTED, 'transparent', 0);
            const timerFrac = Math.max(0, Math.min(1, this._model.comboTimer / 3.6));
            const barW = 72;
            const barX = x0 + pw - barW - 14;
            const barY = y0 + 34;
            g.drawPath(barX, barY, roundRectPath(barW, 5.5, 2.75), { fillStyle: '#E2E8F0' });
            if (timerFrac > 0.02) {
                g.drawPath(barX, barY, roundRectPath(Math.max(5.5, barW * timerFrac), 5.5, 2.75), { fillStyle: accent });
            }
            g.restore();
        }

        // R39: Large Thumb-Friendly Star-Hop Charge Pill with Glowing Charge Pips right beside Speed Button during flight!
        if (!this._liveBulletTime && this._model.activeCannonIdx < 0) {
            const charges = this._model.starHopCharges;
            const hx = h.starHopX;
            const hy = h.starHopY;
            const pw = h.starHopW;
            const ph = h.starHopH;
            const ready = charges > 0;
            const pulse = ready ? 0.5 + Math.sin(this._time * 6.5) * 0.5 : 0;
            const hopSp = this._ui.getSpring('star_hop_btn');
            const hs = 1 + hopSp.hoverT * 0.06 - hopSp.pressT * 0.08 + Math.sin(hopSp.popT * Math.PI) * 0.12;
            VfxDraw.withAlpha(g, ready ? 0.96 : 0.48, () => {
                g.save();
                g.translate(hx * (1 - hs), hy * (1 - hs));
                g.scale(hs, hs);
                if (ready) {
                    VfxDraw.withAlpha(g, 0.18 + pulse * 0.14, () => {
                        g.drawPath(hx - pw * 0.5 - 3, hy - ph * 0.5 - 3, roundRectPath(pw + 6, ph + 6, (ph + 6) * 0.5), { fillStyle: '#38BDF8' });
                    });
                }
                this._drawCeramicCapsule(g, hx - pw * 0.5, hy - ph * 0.5, pw, ph, {
                    fill: ready ? '#F0F9FF' : '#F8FAFC',
                    border: ready ? '#0EA5E9' : CERAMIC_BORDER,
                    borderW: ready ? 2.2 + pulse * 0.5 : 1.4,
                });
                VfxDraw.drawText(
                    g,
                    ready ? (isEn ? '⚡ HOP' : '⚡ 微跃') : isEn ? '⚡ 0' : '⚡ 充能',
                    ready ? hx - 16 : hx,
                    hy - 9.5,
                    'bold 16.5px PingFang SC',
                    ready ? '#0369A1' : '#94A3B8',
                    'transparent',
                    0
                );
                if (ready) {
                    const maxPips = Math.max(2, charges);
                    for (let p = 0; p < maxPips; p++) {
                        const pipX = hx + 32 + p * 14;
                        const lit = p < charges;
                        g.drawCircle(pipX, hy, 5.2, lit ? '#0EA5E9' : '#E2E8F0', lit ? '#0369A1' : '#CBD5E1', 1.3);
                        if (lit) g.drawCircle(pipX - 1.3, hy - 1.3, 1.5, '#FFFFFF');
                    }
                }
                g.restore();
            });
        }
    }

    /** Real-Time Bullet-Time Mid-Air Trajectory Preview drawn while rescuing Buddy in slow-mo! */
    private _drawLiveBulletTimePreview(g: Laya.Graphics, data: PreviewData): void {
        const pts = data.points;
        if (pts.length < 2) return;
        const col = data.willWin ? '#34D399' : data.willCrash ? '#FB7185' : '#F59E0B';
        const flat = this._allocBuf(pts.length * 2);
        for (let i = 0; i < pts.length; i++) {
            flat[i * 2] = pts[i].x;
            flat[i * 2 + 1] = pts[i].y;
        }
        VfxDraw.withAlpha(g, 0.35, () => {
            g.drawLines(0, 0, flat, col, 6.0);
        });
        for (let i = 2; i < pts.length; i += 4) {
            const fade = Math.max(0.22, 1 - i / pts.length);
            VfxDraw.withAlpha(g, fade * 0.92, () => {
                g.drawCircle(pts[i].x, pts[i].y, 3.8, '#FFFFFF', col, 1.8);
            });
        }
    }

    /** Screen-Space Full-Bleed Bullet-Time Chrono Aura + Radial Sand Ring + Inverted Gravity Sky Indicator! */
    private _drawBulletTimeAndGravityOverlay(g: Laya.Graphics): void {
        const vb = this._vp.virtualBounds;
        if (this._bulletTimeAlpha > 0.02) {
            const a = this._bulletTimeAlpha;
            VfxDraw.withAlpha(g, a * 0.16, () => {
                g.drawRect(vb.minX - 4, vb.minY - 4, vb.width + 8, vb.height + 8, '#312E81');
            });
            VfxDraw.withAlpha(g, a * 0.65, () => {
                g.drawRect(vb.minX + 3, vb.minY + 3, vb.width - 6, vb.height - 6, undefined, '#818CF8', 6);
            });
            const isEn = this._meta.settings.language === 'en';
            const sandRatio = Math.max(0, Math.min(1, this._bulletTimeSand / Math.max(0.1, this._bulletTimeSandMax)));
            // R24: Glowing circular Chrono Sand Ring around Buddy so players never look away during Bullet-Time rescue!
            const bx = this._model.ball.x;
            const by = this._model.ball.y;
            VfxDraw.withAlpha(g, a * 0.85, () => {
                g.drawCircle(bx, by, 34, undefined, '#C7D2FE', 2.2);
                const segs = 16;
                const litSegs = Math.ceil(segs * sandRatio);
                const ringCol = sandRatio < 0.28 ? CERAMIC_CORAL : '#F59E0B';
                for (let k = 0; k < litSegs; k++) {
                    const a0 = -Math.PI * 0.5 + (k / segs) * Math.PI * 2;
                    const a1 = -Math.PI * 0.5 + ((k + 0.72) / segs) * Math.PI * 2;
                    g.drawLine(bx + Math.cos(a0) * 34, by + Math.sin(a0) * 34, bx + Math.cos(a1) * 34, by + Math.sin(a1) * 34, ringCol, 3.4);
                }
            });
            const secTxt = this._bulletTimeSand.toFixed(1);
            const pillTxt = isEn ? `⏱ BULLET-TIME ${secTxt}s` : `⏱ 子弹时间补笔 ${secTxt}s`;
            const pw = isEn ? 246 : 226;
            const py = DOCK_PILL_Y - 50;
            VfxDraw.withAlpha(g, a * 0.96, () => {
                this._drawCeramicCapsule(g, W * 0.5 - pw * 0.5, py, pw, 38, {
                    fill: '#EEF2FF',
                    border: sandRatio < 0.28 ? CERAMIC_CORAL : '#6366F1',
                    borderW: 2.0,
                });
                VfxDraw.drawText(
                    g,
                    pillTxt,
                    W * 0.5,
                    py + 6,
                    'bold 13px PingFang SC',
                    sandRatio < 0.28 ? '#BE123C' : '#4338CA',
                    'transparent',
                    0
                );
                // Live Chrono Hourglass Sand Bar
                const barW = pw - 36;
                const barX = W * 0.5 - barW * 0.5;
                const barY = py + 26;
                g.drawPath(barX, barY, roundRectPath(barW, 5.5, 2.7), { fillStyle: '#C7D2FE' });
                if (sandRatio > 0.01) {
                    g.drawPath(barX, barY, roundRectPath(Math.max(5, barW * sandRatio), 5.5, 2.7), {
                        fillStyle: sandRatio < 0.28 ? CERAMIC_CORAL : '#F59E0B',
                    });
                }
            });
        }
        if (this._model.simulating && this._model.gravitySign < 0) {
            const pulse = 0.2 + 0.12 * Math.sin(this._time * 6) + this._gravityFlipFlash * 0.3;
            VfxDraw.withAlpha(g, Math.min(0.6, pulse), () => {
                g.drawRect(vb.minX, vb.minY, vb.width, 8, '#06B6D4');
                g.drawRect(vb.minX, vb.maxY - 6, vb.width, 6, '#67E8F9');
            });
        }
    }

    private _drawCrystal(g: Laya.Graphics, cr: CrystalHazard, idx: number, bx: number, by: number): void {
        if (this._model.brokenCrystals[idx]) return;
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

        if (cr.breakable) {
            // R66: When Buddy is Overdrive-charged (>= 0.42), telegraph "SMASHABLE!" with a pulsing golden-amber aura around fragile crystals!
            if (this._model.simulating && !this._model.levelWon && this._model.ball.overdrive >= 0.42) {
                const sp = 0.5 + Math.sin(this._time * 14 + idx) * 0.5;
                VfxDraw.withAlpha(g, 0.28 + sp * 0.34, () => {
                    g.drawCircle(drawX, drawY, cr.radius + 8 + sp * 5, undefined, '#F59E0B', 2.4);
                });
            }
            this._drawFragileCrystalCluster(g, drawX, drawY, cr.radius, rot);
        } else {
            this._drawAmethystCrystalCluster(g, drawX, drawY, cr.radius, rot, 1, false, false);
        }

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

        // R67: Soft sunlit golden star halo + subtle ambient rotating glint!
        if (this._effectiveQuality !== 'low') {
            const amb = 0.5 + Math.sin(this._time * 4.4 + x * 0.05) * 0.5;
            VfxDraw.withAlpha(g, 0.16 + amb * 0.12, () => {
                g.drawCircle(sx, cy, r * (1.26 + amb * 0.14), '#FEF08A');
            });
        }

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
                const cpPulse = 0.5 + Math.sin(this._time * 5.2) * 0.5;
                VfxDraw.withAlpha(g, 0.25 + cpPulse * 0.2, () => {
                    g.drawCircle(cp.x, cp.y, 13 + cpPulse * 5, undefined, '#FB7185', 2.0);
                });
                VfxDraw.withAlpha(g, 0.72, () => {
                    g.drawLine(cp.x - 6.5, cp.y - 6.5, cp.x + 6.5, cp.y + 6.5, '#E11D48', 2.6);
                    g.drawLine(cp.x + 6.5, cp.y - 6.5, cp.x - 6.5, cp.y + 6.5, '#E11D48', 2.6);
                });
                if (this._stageFailStreak >= 1) {
                    const isEn = this._meta.settings.language === 'en';
                    const lbl = isEn ? 'SO CLOSE!' : '差一点!';
                    const ly = cp.y > 105 ? cp.y - 30 : cp.y + 16;
                    VfxDraw.withAlpha(g, 0.84, () => {
                        this._drawCeramicCapsule(g, cp.x - 32, ly, 64, 20, {
                            fill: '#FFF1F2',
                            border: '#FDA4AF',
                            borderW: 1.2,
                            shadowY: 1,
                        });
                        VfxDraw.drawText(g, lbl, cp.x, ly + 4, 'bold 10px PingFang SC', '#BE123C', 'transparent', 0);
                    });
                }
            }
        }

        // R91 Zero-GC Silky Continuous Starlight Filament Thread beneath the Pearl Preview Beads!
        const prev = this._previewData.points;
        const winReady = this._previewData.willWin;
        const willCrash = this._previewData.willCrash;
        if (prev.length >= 2) {
            const silkCol = winReady ? '#34D399' : willCrash ? '#FB7185' : '#818CF8';
            let segStart = 0;
            const flushRange = (startIdx: number, endIdx: number) => {
                const count = endIdx - startIdx + 1;
                if (count < 2) return;
                const buf = this._allocBuf(count * 2);
                for (let k = 0; k < count; k++) {
                    const p = prev[startIdx + k];
                    buf[k * 2] = p.x;
                    buf[k * 2 + 1] = p.y;
                }
                VfxDraw.withAlpha(g, winReady ? 0.3 : 0.2, () => {
                    g.drawLines(0, 0, buf, silkCol, 4.2);
                });
                VfxDraw.withAlpha(g, winReady ? 0.56 : 0.36, () => {
                    g.drawLines(0, 0, buf, '#FFFFFF', 1.5);
                });
            };
            const hDock = this._hud;
            let insideRun = true;
            for (let i = 1; i < prev.length; i++) {
                const p1 = prev[i - 1];
                const p2 = prev[i];
                const inDock =
                    p2.x >= hDock.dockPillX - 24 &&
                    p2.x <= hDock.speedX + hDock.speedR + 24 &&
                    p2.y > hDock.dockPillY - 12;
                const warped = Math.hypot(p2.x - p1.x, p2.y - p1.y) > 120;
                if (inDock || warped) {
                    if (insideRun) flushRange(segStart, i - 1);
                    insideRun = !inDock;
                    segStart = i;
                } else if (!insideRun) {
                    insideRun = true;
                    segStart = i - 1;
                }
            }
            if (insideRun) flushRange(segStart, prev.length - 1);
        }

        // Silky Arc-Length-Uniform Luminous Pearl Preview Beads batched into 3 alpha passes (eliminates ~230 state cmds + 78 closures/frame!)
        const pearlStep = 22;
        const maxBeads = this._effectiveQuality === 'low' ? 28 : this._effectiveQuality === 'medium' ? 38 : 50;
        const phaseOffset = (this._time * 42) % pearlStep;
        let segAcc = 0;
        let nextMark = phaseOffset;
        let drawn = 0;
        let beadCount = 0;
        const wavePhase = (this._time * 18) % 24;
        for (let i = 1; i < prev.length; i++) {
            const p1 = prev[i - 1];
            const p2 = prev[i];
            const seg = Math.hypot(p2.x - p1.x, p2.y - p1.y);
            if (seg > 120) {
                // Predicted Wormhole Warp Bridge linking entry -> exit cleanly!
                const mx = (p1.x + p2.x) * 0.5;
                const my = (p1.y + p2.y) * 0.5 - 38;
                g.save();
                g.alpha(0.52);
                for (let k = 1; k < 8; k++) {
                    const t = k / 8;
                    const u = 1 - t;
                    const wx = u * u * p1.x + 2 * u * t * mx + t * t * p2.x;
                    const wy = u * u * p1.y + 2 * u * t * my + t * t * p2.y;
                    g.drawCircle(wx, wy, 2.8, '#C084FC', '#FFFFFF', 1.0);
                }
                g.restore();
                segAcc = 0;
                nextMark = phaseOffset;
                continue;
            }
            if (seg < 0.5) continue;
            while (nextMark <= segAcc + seg && drawn < maxBeads) {
                const frac = Math.max(0, Math.min(1, (nextMark - segAcc) / seg));
                const px = p1.x + (p2.x - p1.x) * frac;
                const py = p1.y + (p2.y - p1.y) * frac;
                drawn++;
                const fade = Math.max(0.24, 1 - drawn / (maxBeads * 0.96));
                const inDockLane = px >= this._hud.dockPillX - 24 && px <= this._hud.speedX + this._hud.speedR + 24;
                const dockFade = inDockLane && py > this._hud.dockPillY - 14 ? Math.max(0, 1 - (py - (this._hud.dockPillY - 14)) / 24) : 1;
                if (dockFade <= 0.04) {
                    nextMark += pearlStep;
                    continue;
                }
                const nearCrash = willCrash && i > prev.length - 26;
                const dWave = Math.min(Math.abs((drawn % 24) - wavePhase), 24 - Math.abs((drawn % 24) - wavePhase));
                const waveBoost = dWave < 3.2 ? Math.cos((dWave / 3.2) * Math.PI * 0.5) : 0;
                const rimCol = winReady ? '#059669' : nearCrash ? '#E11D48' : '#4F46E5';
                const coreCol = winReady
                    ? waveBoost > 0.35 ? '#FEF08A' : '#ECFDF5'
                    : nearCrash
                      ? waveBoost > 0.35 ? '#FDA4AF' : '#FFF1F2'
                      : waveBoost > 0.35 ? '#BAE6FD' : '#FFFFFF';
                const rad = 3.2 + fade * 1.75 + waveBoost * 1.85;
                const effAlpha = Math.min(0.96, fade * 0.86 + waveBoost * 0.14) * dockFade;
                const bIdx = beadCount++;
                this._beadX[bIdx] = px;
                this._beadY[bIdx] = py;
                this._beadR[bIdx] = rad;
                this._beadGlowR[bIdx] = waveBoost > 0.3 ? rad + 3.2 : 0;
                this._beadCore[bIdx] = coreCol;
                this._beadRim[bIdx] = rimCol;
                this._beadBucket[bIdx] = effAlpha >= 0.72 ? 0 : effAlpha >= 0.45 ? 1 : 2;
                nextMark += pearlStep;
            }
            segAcc += seg;
        }
        if (beadCount > 0) {
            // Optional soft wave glow pass (single save/alpha/restore)
            g.save();
            g.alpha(0.22);
            for (let b = 0; b < beadCount; b++) {
                const gr = this._beadGlowR[b];
                if (gr > 0) g.drawCircle(this._beadX[b], this._beadY[b], gr, this._beadRim[b]);
            }
            g.restore();
            // 3 batched alpha passes for crisp luminous beads (instead of 78 individual withAlpha calls!)
            const bucketAlphas = [0.9, 0.62, 0.36];
            for (let pass = 0; pass < 3; pass++) {
                let any = false;
                for (let b = 0; b < beadCount; b++) {
                    if (this._beadBucket[b] === pass) { any = true; break; }
                }
                if (!any) continue;
                g.save();
                g.alpha(bucketAlphas[pass]);
                for (let b = 0; b < beadCount; b++) {
                    if (this._beadBucket[b] !== pass) continue;
                    const px = this._beadX[b], py = this._beadY[b], rad = this._beadR[b];
                    g.drawCircle(px, py, rad, this._beadCore[b], this._beadRim[b], 1.45);
                    if (pass === 0 && rad > 4.6) {
                        g.drawCircle(px - 1.1, py - 1.1, 1.15, '#FFFFFF');
                    }
                }
                g.restore();
            }
        }

        // R75: Crisp breathing Impact Bounce Diamonds + sparkling win-ready glints along predicted path!
        const diaSc = 1 + Math.sin(this._time * 7.5) * 0.14;
        const dPoly = this._allocBuf(8);
        dPoly[0] = 0; dPoly[1] = -7 * diaSc; dPoly[2] = 7 * diaSc; dPoly[3] = 0;
        dPoly[4] = 0; dPoly[5] = 7 * diaSc; dPoly[6] = -7 * diaSc; dPoly[7] = 0;
        for (const bp of this._previewData.bouncePoints) {
            VfxDraw.withAlpha(g, 0.92, () => {
                g.drawPoly(bp.x, bp.y, dPoly, '#FDE047', CERAMIC_INK, 1.5);
                g.drawCircle(bp.x, bp.y, 2.0, '#FFFFFF');
            });
        }
        if (winReady && prev.length >= 16 && this._effectiveQuality !== 'low') {
            for (let k = 0; k < 2; k++) {
                const u = ((this._time * 0.42 + k * 0.5) % 1);
                const idxG = Math.min(prev.length - 1, Math.floor(u * (prev.length - 1)));
                const gp = prev[idxG];
                if (gp && gp.y < DOCK_PILL_Y - 16) {
                    VfxDraw.withAlpha(g, 0.88, () => {
                        this._drawStarburst4(g, gp.x, gp.y, 6.2, 2.0, '#FDE047', this._time * 4 + k);
                    });
                }
            }
        }

        // Round 29: Crisp Tactile Coral Starburst + X at predicted crash point, clamped cleanly above the bottom Artist Palette Dock!
        if (willCrash && this._previewData.crashPos) {
            const cx = Math.max(28, Math.min(W - 28, this._previewData.crashPos.x));
            const maxSafeY = cx >= this._hud.dockPillX - 24 && cx <= this._hud.speedX + this._hud.speedR + 24 ? this._hud.dockPillY - 20 : H - 28;
            const cy = Math.max(84, Math.min(maxSafeY, this._previewData.crashPos.y));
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
            const maxSafeY = sx >= this._hud.dockPillX - 24 && sx <= this._hud.speedX + this._hud.speedR + 24 ? this._hud.dockPillY - 20 : H - 28;
            const sy = Math.max(84, Math.min(maxSafeY, endPt.y));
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
        if (st.points.length === 0) return;
        if (st.points.length === 1) {
            // Instant 0ms touch-down ink bead so players immediately see their brush catch the canvas!
            const p0 = st.points[0];
            VfxDraw.withAlpha(g, 0.28, () => {
                g.drawCircle(p0.x, p0.y, 11, st.color);
            });
            g.drawCircle(p0.x, p0.y, 6.8, st.color, CERAMIC_INK, 2.0);
            VfxDraw.withAlpha(g, 0.85, () => {
                g.drawCircle(p0.x - 1.8, p0.y - 1.8, 2.3, '#FFFFFF');
            });
            return;
        }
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

        // R61/R62/R63/R29: Fresh wet-ink / Redo-materialize / active impact luminous outer watercolor aura glow!
        const isRedoFlash = st === this._redoFlashStroke && this._redoFlashTimer > 0.02;
        const wetDryT = st.dryTimer ?? 0;
        if (!eraseTarget && (flash > 0.03 || amp > 0.25 || isRedoFlash || wetDryT > 0.04)) {
            const redoBoost = isRedoFlash ? (this._redoFlashTimer / 0.48) * 0.36 : 0;
            const dryBoost = wetDryT > 0.04 ? (wetDryT / 0.48) * 0.24 : 0;
            const glowA = Math.min(0.46, flash * 0.48 + Math.min(0.24, amp * 0.03) + redoBoost + dryBoost);
            const glowCol = isRedoFlash
                ? '#34D399'
                : st.kind === 'bounce'
                  ? '#F9A8D4'
                  : st.kind === 'boost'
                    ? '#5EEAD4'
                    : st.kind === 'magnet'
                      ? '#FDE047'
                      : '#A5B4FC';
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
            // Round 21: Spring-coil compression pips underneath Bounce ink when plucked/bounced!
            if (!eraseTarget && (flash > 0.06 || amp > 0.45)) {
                const cT = st.wobbleCenterT ?? 0.5;
                const targetD = cT * totalArcLen;
                let segI = 0;
                while (segI < cumLen.length - 2 && cumLen[segI + 1] < targetD) segI++;
                const segSpan = Math.max(0.001, cumLen[segI + 1] - cumLen[segI]);
                const frac = Math.max(0, Math.min(1, (targetD - cumLen[segI]) / segSpan));
                const sp1 = renderPts[segI];
                const sp2 = renderPts[segI + 1];
                const sx = sp1.x + (sp2.x - sp1.x) * frac;
                const sy = sp1.y + (sp2.y - sp1.y) * frac;
                const sdx = sp2.x - sp1.x;
                const sdy = sp2.y - sp1.y;
                const sLen = Math.hypot(sdx, sdy) || 1;
                const stx = sdx / sLen;
                const sty = sdy / sLen;
                const snx = st.wobbleNx ?? -sty;
                const sny = st.wobbleNy ?? stx;
                const coilDepth = 8 + Math.min(10, amp * 1.4 + flash * 8);
                const coilA = Math.min(0.9, flash * 1.1 + amp * 0.14);
                VfxDraw.withAlpha(g, coilA, () => {
                    const coilPts = [
                        sx + snx * 5 - stx * 5, sy + sny * 5 - sty * 5,
                        sx + snx * (5 + coilDepth * 0.35) + stx * 5, sy + sny * (5 + coilDepth * 0.35) + sty * 5,
                        sx + snx * (5 + coilDepth * 0.7) - stx * 4.5, sy + sny * (5 + coilDepth * 0.7) - sty * 4.5,
                        sx + snx * (5 + coilDepth) + stx * 3.5, sy + sny * (5 + coilDepth) + sty * 3.5,
                    ];
                    g.drawLines(0, 0, coilPts, '#FCE7F3', 3.4);
                    g.drawLines(0, 0, coilPts, '#F472B6', 1.6);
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
        } else if (st.kind === 'magnet') {
            // 4th Brush: Amber Solar Magnet Coaster Rail with glowing magnetic flux arcs & electric coaster beads!
            VfxDraw.withAlpha(g, 0.24 + flash * 0.3, () => {
                g.drawLines(0, 0, flat, '#FDE047', outerW + 8.5);
            });
            VfxDraw.withAlpha(g, 0.85, () => {
                g.drawLines(0, 0, specFlat, '#FEF9C3', 3.2 + flash * 0.8);
            });
            const beadSpace = 28;
            const bPhase = (this._time * 62) % beadSpace;
            let bAcc = bPhase;
            for (let i = 0; i < renderPts.length - 1; i++) {
                const p1 = renderPts[i];
                const p2 = renderPts[i + 1];
                const dx = p2.x - p1.x;
                const dy = p2.y - p1.y;
                const seg = Math.hypot(dx, dy);
                if (seg < 1) continue;
                const nx = -dy / seg;
                const ny = dx / seg;
                let cur = beadSpace - bAcc;
                while (cur <= seg) {
                    const t = cur / seg;
                    const cx = p1.x + dx * t;
                    const cy = p1.y + dy * t;
                    const pulse = 0.6 + 0.4 * Math.sin(this._time * 8 + cur * 0.12);
                    VfxDraw.withAlpha(g, 0.72 * pulse, () => {
                        g.drawLine(cx + nx * 8.5, cy + ny * 8.5, cx + nx * 13.5, cy + ny * 13.5, '#FDE047', 1.8);
                        g.drawLine(cx - nx * 8.5, cy - ny * 8.5, cx - nx * 13.5, cy - ny * 13.5, '#FDE047', 1.8);
                    });
                    g.drawCircle(cx, cy, 3.0 + flash * 1.1, '#FFFBEB', '#D97706', 1.2);
                    cur += beadSpace;
                }
                bAcc = (bAcc + seg) % beadSpace;
            }
        }

        // Round 21: Wet-Ink Drying Glaze Shimmer sweeping cleanly along newly drawn strokes!
        const dryT = st.dryTimer ?? 0;
        if (!eraseTarget && dryT > 0.01 && totalArcLen > 12) {
            const prog = 1 - Math.min(1, dryT / 0.48);
            const bandHalf = 0.15;
            const glazePts: number[] = [];
            let frontX = p0.x;
            let frontY = p0.y;
            for (let i = 0; i < renderPts.length; i++) {
                const u = cumLen[i] / totalArcLen;
                if (u >= prog - bandHalf && u <= prog + bandHalf) {
                    glazePts.push(specFlat[i * 2], specFlat[i * 2 + 1]);
                    frontX = specFlat[i * 2];
                    frontY = specFlat[i * 2 + 1];
                }
            }
            const gAlpha = Math.sin(prog * Math.PI) * 0.92;
            if (glazePts.length >= 4 && gAlpha > 0.04) {
                VfxDraw.withAlpha(g, gAlpha * 0.65, () => {
                    g.drawLines(0, 0, glazePts, '#FFFFFF', 5.2);
                });
                VfxDraw.withAlpha(g, gAlpha, () => {
                    this._drawStarburst4(g, frontX, frontY, 5.2, 1.8, '#FFFFFF', prog * 4);
                });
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

    /** Seamless ceramic pearl joint beads + tactile Endpoint Drag-Nudge handles on the latest stroke in Edit mode! */
    private _drawStrokeJointBeads(g: Laya.Graphics): void {
        const strokes = this._model.strokes;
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
        // Subtle tactile Endpoint Drag-Nudge handles on the most recent stroke in Edit + Brush mode
        if (
            strokes.length > 0 &&
            !this._model.simulating &&
            !this._launchWindupActive &&
            this._model.tool === 'draw' &&
            !this._activeStroke &&
            !this._isAnyModalOpen() &&
            !this._isShowingResult()
        ) {
            const lastSt = strokes[strokes.length - 1];
            if (lastSt.points.length >= 2) {
                const ends: Array<{ kind: 'start' | 'end'; pt: Vec2 }> = [
                    { kind: 'start', pt: lastSt.points[0] },
                    { kind: 'end', pt: lastSt.points[lastSt.points.length - 1] },
                ];
                const pulse = 0.5 + Math.sin(this._time * 4.6) * 0.5;
                for (const item of ends) {
                    const active = this._nudgeStroke === lastSt && this._nudgeEnd === item.kind;
                    const hovered =
                        !this._nudgeStroke &&
                        this._pointerInCanvas &&
                        Math.hypot(this._pointer.x - item.pt.x, this._pointer.y - item.pt.y) <= 16;
                    if (active || hovered) {
                        VfxDraw.withAlpha(g, active ? 0.34 : 0.24, () => {
                            g.drawCircle(item.pt.x, item.pt.y, active ? 17 : 15, active ? '#FDE047' : lastSt.color);
                        });
                        g.drawCircle(item.pt.x, item.pt.y, active ? 9.5 : 8.4, '#FFFFFF', active ? '#F59E0B' : lastSt.color, 2.4);
                        g.drawCircle(item.pt.x, item.pt.y, 3.2, active ? '#F59E0B' : lastSt.color);
                    } else {
                        VfxDraw.withAlpha(g, 0.38 + pulse * 0.24, () => {
                            g.drawCircle(item.pt.x, item.pt.y, 6.2 + pulse * 1.4, undefined, '#FFFFFF', 1.6);
                            g.drawCircle(item.pt.x, item.pt.y, 4.4, '#FFFFFF', lastSt.color, 1.5);
                        });
                    }
                }
            }
        }
    }

    private _getActiveTheme(): BuddyThemeSpec {
        return getBuddyTheme(this._meta.themeId);
    }

    private _L(): OrbitLocaleStrings {
        return getOrbitStrings(this._meta.settings.language);
    }

    private _getTotalCareerStars(): number {
        return this._model.getTotalBestStars() + this._model.endlessTotalStars;
    }

    private _getTotalCareerCrowns(): number {
        return this._model.getTotalParCrowns() + this._model.endlessTotalCrowns;
    }

    private _sampleRainbowHex(t: number): string {
        const theme = this._getActiveTheme();
        if (this._rainbowLut.length === 0 || this._activeThemeId !== theme.id) {
            this._rainbowLut.length = 0;
            this._activeThemeId = theme.id;
            const stops = theme.trailStops;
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
     * Round 1: Renders Buddy's 11-Node Verlet Cloth Billowing Rainbow Wizard Cape behind the soft-body!
     * Zero-GC preallocated polygon & stripe buffers, bold #4E4760 storybook outline, golden hem trim & twinkling stars.
     */
    private _drawStarCloudCape(
        g: Laya.Graphics,
        drawX: number,
        drawY: number,
        rig: BuddyRig,
        scale: number,
        theme: BuddyThemeSpec,
        useLivePhysics: boolean
    ): void {
        const s = scale;
        const ink = '#4E4760';
        const bands = theme.capeBands;

        if (!useLivePhysics || !rig.scarfInitialized) {
            // Cozy flared mini shoulder drape for static portraits (Hub / Story / Fail cards)
            const sway = Math.sin(this._time * 3.2) * 2.4 * s;
            const drapePoly = [
                drawX - 13 * s, drawY + 6 * s,
                drawX + 13 * s, drawY + 6 * s,
                drawX + 22 * s + sway * 0.4, drawY + 22 * s,
                drawX + 11 * s + sway * 0.5, drawY + 25 * s,
                drawX - 11 * s + sway * 0.5, drawY + 25 * s,
                drawX - 22 * s + sway * 0.4, drawY + 22 * s,
            ];
            g.drawPoly(0, 0, drapePoly, bands[1], ink, 2.1 * s);
            VfxDraw.withAlpha(g, 0.85, () => {
                g.drawLine(
                    drawX - 16 * s + sway * 0.35,
                    drawY + 20 * s,
                    drawX + 16 * s + sway * 0.35,
                    drawY + 20 * s,
                    theme.capeTrim,
                    2.2 * s
                );
            });
            return;
        }

        const count = BUDDY_CAPE_NODES;
        const offX = drawX - this._model.ball.x;
        const offY = drawY - this._model.ball.y;
        const billow = rig.capeBillow;

        // Compute smooth perpendicular normals along the 11-node Verlet cloth spine (zero allocation)
        for (let i = 0; i < count; i++) {
            const p0 = Math.max(0, i - 1);
            const p1 = Math.min(count - 1, i + 1);
            const dx = rig.scarfX[p1] - rig.scarfX[p0];
            const dy = rig.scarfY[p1] - rig.scarfY[p0];
            const len = Math.hypot(dx, dy) || 1;
            this._capeNx[i] = -dy / len;
            this._capeNy[i] = dx / len;
        }

        // Build closed ribbon polygon: upper edge 0..count-1 then lower edge count-1..0
        const poly = this._allocBuf(BUDDY_CAPE_NODES * 4);
        const midLine = this._allocBuf(BUDDY_CAPE_NODES * 2);
        const botLine = this._allocBuf(BUDDY_CAPE_NODES * 2);
        for (let i = 0; i < count; i++) {
            const frac = i / (count - 1);
            const sx = rig.scarfX[i] + offX;
            const sy = rig.scarfY[i] + offY;
            const nx = this._capeNx[i];
            const ny = this._capeNy[i];
            // Graceful flared wizard mantle: slim collar (5.2px) widening smoothly to billowing hem (13..17px)
            const halfW = (5.2 + Math.sin(frac * Math.PI * 0.72) * (7.2 + billow * 4.8) + frac * 2.2) * s;
            const topIdx = i * 2;
            const botIdx = (count * 2 - 1 - i) * 2;
            poly[topIdx] = sx + nx * halfW;
            poly[topIdx + 1] = sy + ny * halfW;
            poly[botIdx] = sx - nx * halfW;
            poly[botIdx + 1] = sy - ny * halfW;
            midLine[topIdx] = sx;
            midLine[topIdx + 1] = sy;
            botLine[topIdx] = sx - nx * halfW * 0.46;
            botLine[topIdx + 1] = sy - ny * halfW * 0.46;
        }

        // Pass 1: Soft translucent pastel magic glow beneath cape during high-speed flight
        if (billow > 0.45) {
            VfxDraw.withAlpha(g, Math.min(0.28, (billow - 0.35) * 0.36), () => {
                g.drawLines(0, 0, midLine, bands[0], 18 * s);
            });
        }

        // Pass 2: Main Rainbow Cape Silk Body with bold storybook outline
        g.drawPoly(0, 0, poly, bands[1], ink, 2.35 * s);

        // Pass 3: Luminous 3-band rainbow longitudinal silk stripes along cape flow
        VfxDraw.withAlpha(g, 0.88, () => {
            g.drawLines(0, 0, midLine, bands[0], 4.8 * s);
            g.drawLines(0, 0, botLine, bands[2], 4.4 * s);
        });

        // Pass 4: Golden scalloped hem trim at cape tail + twinkling celestial flecks!
        const tailIdx = count - 1;
        const txA = poly[tailIdx * 2];
        const tyA = poly[tailIdx * 2 + 1];
        const txB = poly[count * 2];
        const tyB = poly[count * 2 + 1];
        g.drawLine(txA, tyA, txB, tyB, theme.capeTrim, 3.0 * s);
        VfxDraw.withAlpha(g, 0.9, () => {
            g.drawLine(txA, tyA, txB, tyB, '#FFFFFF', 1.2 * s);
        });

        // 3 twinkling stardust motes woven into the flowing cape!
        const starNodes = [3, 6, 9];
        for (let k = 0; k < starNodes.length; k++) {
            const ni = starNodes[k];
            const mx = rig.scarfX[ni] + offX;
            const my = rig.scarfY[ni] + offY;
            const tw = 0.65 + Math.sin(this._time * 6.2 + k * 2.1) * 0.35;
            const sr = (k === 2 ? 3.2 : 2.3) * s * tw;
            VfxDraw.withAlpha(g, tw * 0.95, () => {
                this._drawStarburst4(g, mx, my, sr, sr * 0.36, k === 2 ? theme.capeTrim : '#FFFFFF', this._time * 2.4 + k);
            });
        }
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
        useLivePhysics: boolean,
        themeOverride?: BuddyThemeSpec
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

        // 1. Main Theme-Styled Starry Wizard Cone!
        const theme = themeOverride ?? this._getActiveTheme();
        g.drawPoly(0, 0, conePoly, theme.hatFill, ink, 2.45 * s);

        // Sunlit upper crest highlight & deep underside fold shadow
        const hiPts: number[] = [];
        for (let i = 0; i < smoothTop.length - 1; i++) {
            hiPts.push(smoothTop[i].x * 0.78 + smoothBot[i].x * 0.22, smoothTop[i].y * 0.78 + smoothBot[i].y * 0.22);
        }
        VfxDraw.withAlpha(g, 0.58, () => {
            g.drawLines(0, 0, hiPts, theme.hatHighlight, 3.4 * s);
        });
        const shPts: number[] = [];
        for (let i = 0; i < smoothBot.length - 1; i++) {
            shPts.push(smoothBot[i].x * 0.8 + smoothTop[i].x * 0.2, smoothBot[i].y * 0.8 + smoothTop[i].y * 0.2);
        }
        VfxDraw.withAlpha(g, 0.36, () => {
            g.drawLines(0, 0, shPts, theme.hatShadow, 3.0 * s);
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
                    this._drawStarburst4(g, sxp, syp, sp.r * s, sp.r * 0.42 * s, theme.hatStarCol, 0.25 + k);
                } else {
                    g.drawCircle(sxp, syp, sp.r * s, k % 2 === 0 ? '#FEF08A' : '#FFFFFF');
                }
            });
        }

        // 3. Cozy Rolled Wizard Brim Cuff hugging Buddy's forehead (zero-GC pooled 28-slot buffer!)
        const capBuf = this._allocBuf(28);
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
        g.drawPoly(0, 0, capBuf, theme.hatBrimFill, ink, 2.35 * s);
        // Sunlit brim fold sheen
        VfxDraw.withAlpha(g, 0.62, () => {
            const b10x = drawX + cxArr[10] * s * 0.9;
            const b10y = drawY + cyArr[10] * s * 0.9;
            const b12x = drawX + cxArr[12] * s * 0.88;
            const b12y = drawY + cyArr[12] * s * 0.88;
            const b14x = drawX + cxArr[14] * s * 0.9;
            const b14y = drawY + cyArr[14] * s * 0.9;
            g.drawLines(0, 0, [b10x, b10y, b12x, b12y, b14x, b14y], theme.hatHighlight, 2.4 * s);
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
        useLiveHat = true,
        themeOverride?: BuddyThemeSpec
    ): void {
        const em = emotionOverride ?? rig.emotion;
        const s = scale;
        const ink = '#4E4760';
        const theme = themeOverride ?? this._getActiveTheme();

        // 1. Billowing 11-Node Verlet Cloth Rainbow Wizard Cape draped behind Buddy!
        this._drawStarCloudCape(g, drawX, drawY, rig, s, theme, useLiveHat);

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

        // 2. Theme-Tinted Stubby Feet
        const drawFoot = (fx: number, fy: number) => {
            g.save();
            g.translate(drawX + fx, drawY + fy);
            g.scale(1.16, 0.86);
            g.drawCircle(0, 0, 5.2 * s, theme.footFill, ink, 2.25 * s);
            g.drawCircle(-1.2 * s, -1.2 * s, 1.8 * s, '#FFF5F0');
            g.restore();
        };
        drawFoot(lFootX, lFootY);
        drawFoot(rFootX, rFootY);

        // 3. Soft Marshmallow Hands
        const drawHand = (hx: number, hy: number) => {
            g.drawCircle(drawX + hx, drawY + hy, 5.2 * s, theme.bodyFill, ink, 2.15 * s);
            g.drawCircle(drawX + hx - 1.3 * s, drawY + hy - 1.3 * s, 1.7 * s, '#FFFFFF');
        };
        drawHand(lHandX, lHandY);
        drawHand(rHandX, rHandY);

        // 4. Build Silky 32-Point Chaikin-Subdivided Soft-Body Marshmallow Contour (Zero-GC!)
        const poly = this._allocBuf(BUDDY_RIM_COUNT * 4);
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
                    : theme.auraCol;
        VfxDraw.withAlpha(g, em === 'boost' || em === 'victory' ? 0.36 : 0.22, () => {
            g.drawCircle(drawX, drawY, (ORBIT_BALL_RADIUS + 6.5) * s, auraCol);
        });

        // Main Soft-Body Marshmallow Fill + Bold #4E4760 Storybook Outline (Zero poly.slice() allocation!)
        const bodyFill = em === 'boost' ? '#F5FFFD' : theme.bodyFill;
        g.drawPoly(0, 0, poly, bodyFill, ink, 2.75 * s);

        // Soft 3D Lower Cel Shading + Ambient Sky Rim Light inside contour
        VfxDraw.withAlpha(g, 0.52, () => {
            g.save();
            g.translate(drawX + 2.2 * s, drawY + 9.2 * s);
            g.rotate(rig.bodyTilt);
            g.scale(1.24, 0.64);
            g.drawCircle(0, 0, 14.2 * s, theme.bodyShadeA);
            g.restore();
        });
        VfxDraw.withAlpha(g, 0.3, () => {
            g.save();
            g.translate(drawX - 4.2 * s, drawY + 10.5 * s);
            g.rotate(rig.bodyTilt);
            g.scale(1.05, 0.52);
            g.drawCircle(0, 0, 11.5 * s, theme.bodyShadeB);
            g.restore();
        });
        // Sunlit top-left bounce rim sheen
        VfxDraw.withAlpha(g, 0.55, () => {
            g.drawCircle(drawX - 6.5 * s, drawY - 7.5 * s, 6.2 * s, '#FFFFFF');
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
        this._drawStarCloudWizardHat(g, drawX, drawY, rig, s, useLiveHat, theme);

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
        if (!b.alive || this._model.activeCannonIdx >= 0) return;
        let bx = b.prevX + (b.x - b.prevX) * alpha;
        let by = b.prevY + (b.y - b.prevY) * alpha;
        const speed = Math.hypot(b.vx, b.vy);
        const isAirborne = this._model.simulating || this._model.levelWon;

        // Rainbow Comet Overdrive Aura + Inverted Anti-Gravity Halo + Magnet Latch Spark Ring!
        if (isAirborne && !this._model.levelWon) {
            if (b.overdrive >= 0.38) {
                const od = Math.min(1, (b.overdrive - 0.38) / 0.62);
                const superNow = b.overdrive >= 0.72;
                const pulseR = ORBIT_BALL_RADIUS + 8 + od * 11 + Math.sin(this._time * 22) * 2.5;
                VfxDraw.withAlpha(g, 0.28 + od * 0.44, () => {
                    g.drawCircle(bx, by, pulseR + 5, superNow ? '#FEF08A' : '#FDE68A');
                    g.drawCircle(bx, by, pulseR, undefined, superNow ? '#F472B6' : '#F59E0B', 2.8 + od * 1.6);
                });
                if (superNow) {
                    const ang = Math.atan2(b.vy, b.vx);
                    const backX = bx - Math.cos(ang) * (ORBIT_BALL_RADIUS + 20);
                    const backY = by - Math.sin(ang) * (ORBIT_BALL_RADIUS + 20);
                    VfxDraw.withAlpha(g, 0.68, () => {
                        g.drawLine(bx, by, backX, backY, '#FDE047', 12);
                        g.drawLine(bx, by, backX, backY, '#F472B6', 6);
                        g.drawLine(bx, by, backX, backY, '#FFFFFF', 2.5);
                    });
                }
            }
            if (b.magnetAttached) {
                VfxDraw.withAlpha(g, 0.75, () => {
                    g.drawCircle(bx, by, ORBIT_BALL_RADIUS + 6 + Math.sin(this._time * 28) * 2, undefined, '#F59E0B', 2.4);
                });
            }
            if (this._model.gravitySign < 0) {
                VfxDraw.withAlpha(g, 0.65, () => {
                    g.drawCircle(bx, by, ORBIT_BALL_RADIUS + 9, undefined, '#06B6D4', 2.0);
                });
            }
        }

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

        // Cheerful Golden Excitement Sparkle + Floating Music Note when Edit Preview predicts a Win!
        if (previewExcited) {
            const spkPhase = (this._time * 2.2) % 1;
            const spkSize = 5.5 + Math.sin(spkPhase * Math.PI) * 3.8;
            VfxDraw.withAlpha(g, 0.72 + Math.sin(this._time * 6.4) * 0.25, () => {
                this._drawStarburst4(g, drawX + 24, drawY - 24 - Math.sin(this._time * 6.4) * 3, spkSize, spkSize * 0.3, '#FDE047', this._time * 1.6);
                this._drawStarburst4(g, drawX - 22, drawY - 18, spkSize * 0.62, spkSize * 0.2, '#FFFFFF', -this._time * 2.0);
            });
            // Tiny joyful floating music eighth-note!
            const noteY = drawY - 30 - ((this._time * 14) % 14);
            const noteX = drawX + 18 + Math.sin(this._time * 5.2) * 3;
            const noteA = Math.sin((((this._time * 14) % 14) / 14) * Math.PI) * 0.9;
            if (noteA > 0.05) {
                VfxDraw.withAlpha(g, noteA, () => {
                    g.drawCircle(noteX, noteY, 3.0, '#F59E0B', CERAMIC_INK, 1.0);
                    g.drawLine(noteX + 2.5, noteY, noteX + 2.5, noteY - 9, CERAMIC_INK, 1.6);
                    g.drawLine(noteX + 2.5, noteY - 9, noteX + 7.5, noteY - 7, CERAMIC_INK, 1.8);
                });
            }
        } else if (!isAirborne && !this._launchWindupActive && !this._isAnyModalOpen() && !this._isShowingResult() && this._idleThinkTimer > 12) {
            // Cute gentle daydreaming cloud-bubble dots if player ponders > 12s!
            const p = (this._time * 1.2) % 1;
            const bA = Math.sin(p * Math.PI) * 0.72;
            VfxDraw.withAlpha(g, bA, () => {
                g.drawCircle(drawX + 20, drawY - 22 - p * 4, 2.6, '#FFFFFF', '#C4B5FD', 1.1);
                g.drawCircle(drawX + 26, drawY - 30 - p * 7, 4.0, '#FFFFFF', '#C4B5FD', 1.1);
            });
        }

        // R25: Subtle pulsing Star-Hop micro-chevron beneath Buddy during descent/peril when Star-Hop is ready!
        if (
            isAirborne &&
            !this._liveBulletTime &&
            this._model.activeCannonIdx < 0 &&
            this._model.starHopCharges > 0 &&
            (this._model.ball.vy * this._model.gravitySign > 95 || this._lastCrystalPanic > 0.25)
        ) {
            const hopPulse = 0.5 + Math.sin(this._time * 12) * 0.5;
            const cyOff = this._model.gravitySign > 0 ? ORBIT_BALL_RADIUS + 14 + hopPulse * 4 : -(ORBIT_BALL_RADIUS + 14 + hopPulse * 4);
            const dir = -this._model.gravitySign;
            VfxDraw.withAlpha(g, 0.55 + hopPulse * 0.35, () => {
                g.drawLines(0, 0, [drawX - 7, drawY + cyOff - dir * 4, drawX, drawY + cyOff + dir * 3, drawX + 7, drawY + cyOff - dir * 4], '#0EA5E9', 2.4);
                g.drawLines(0, 0, [drawX - 4.5, drawY + cyOff - dir * 9, drawX, drawY + cyOff - dir * 3, drawX + 4.5, drawY + cyOff - dir * 9], '#7DD3FC', 1.7);
            });
        }

        // R82: Protective golden Guts Shield dome flash right around Buddy on lethal crystal deflection!
        if (this._gutsFlashTimer > 0) {
            const gt = this._gutsFlashTimer / 0.55;
            const domeR = ORBIT_BALL_RADIUS + 12 + (1 - gt) * 18;
            VfxDraw.withAlpha(g, gt * 0.36, () => {
                g.drawCircle(drawX, drawY, domeR, '#FEF08A');
            });
            VfxDraw.withAlpha(g, gt * 0.92, () => {
                g.drawCircle(drawX, drawY, domeR, undefined, '#F59E0B', 3.4 * gt + 1.0);
                g.drawCircle(drawX, drawY, domeR * 0.78, undefined, '#FFFFFF', 1.8 * gt);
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

    /** Minimalist diegetic canvas cursor: brush-distinct micro-motif + live ink-cost delta + Shift-Ruler protractor + Touch lift stem! */
    private _drawCanvasCursor(g: Laya.Graphics): void {
        const rawPx = this._pointer.x;
        const rawPy = this._pointer.y;
        const touchLifted = this._isTouchPointer && this._model.tool === 'draw' && !this._rightErasing;
        const px = rawPx;
        const py = touchLifted ? Math.max(TOP_LEFT_Y + TOP_LEFT_H + 6, rawPy - TOUCH_DRAW_LIFT_PX) : rawPy;
        const inkRatio = this._model.getRemainingInk() / Math.max(1, this._model.spec.inkBudget);

        // Round 9: Subtle fingertip tether stem on touch devices so finger never obscures nib!
        if (touchLifted && this._activeStroke !== null) {
            VfxDraw.withAlpha(g, 0.52, () => {
                g.drawLine(rawPx, rawPy, px, py + 7, INK_COLORS[this._model.inkKind], 1.8);
                g.drawCircle(rawPx, rawPy, 4.5, '#FFFFFF', INK_COLORS[this._model.inkKind], 1.5);
            });
        }

        if (this._model.tool === 'erase' || this._rightErasing) {
            const r = this._getEraserRadius();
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
            // Round 15: Crisp +XX% ink refund preview tag beside eraser when hovering a stroke!
            if (hitStroke) {
                const st = this._model.strokes[this._eraseHoverIdx];
                if (st) {
                    const refundPct = Math.max(1, Math.round((st.cost / Math.max(1, this._model.spec.inkBudget)) * 100));
                    const tx = Math.min(W - 36, px + 36);
                    const ty = Math.max(68, py - 20);
                    this._drawCeramicCapsule(g, tx - 22, ty - 10, 44, 20, {
                        fill: '#ECFDF5',
                        alpha: 0.95,
                        border: CERAMIC_MINT,
                        borderW: 1.4,
                        shadowY: 1.5,
                    });
                    VfxDraw.drawText(g, `+${refundPct}%`, tx, ty - 6, 'bold 11px PingFang SC', '#047857', 'transparent', 0);
                }
            }
            return;
        }

        const blocked = this._isPointBlockedFromDrawing(px, py);
        const col = blocked || inkRatio < 0.015 ? CERAMIC_CORAL : INK_COLORS[this._model.inkKind];
        const kind = this._model.inkKind;

        // Dual-End Magnetic Stroke-Endpoint & Ramp-Lip Snap preview / live snap-lock ring!
        if (!this._activeStroke && !blocked && inkRatio >= 0.015) {
            const snapPt = this._findSnapEndpoint(px, py, kind, 24, true);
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
        } else if (kind === 'magnet') {
            // R21: Golden Magnet Coaster nib with pulsing golden magnetic arc!
            const mPulse = 0.5 + Math.sin(this._time * 7) * 0.5;
            VfxDraw.withAlpha(g, 0.32 + mPulse * 0.35, () => {
                g.drawCircle(px, py, nibR + 5 + mPulse * 2.5, undefined, '#F59E0B', 1.8);
            });
            g.drawCircle(px, py, nibR + 0.5, col, nibRim, lowInk ? 2.0 : 1.6);
            g.drawCircle(px - 1.3, py - 1.3, 1.5, '#FEF9C3');
        } else {
            // Indigo Bridge: glossy ceramic enamel dot with inner lavender sheen ring!
            g.drawCircle(px, py, nibR + 0.5, col, nibRim, lowInk ? 2.0 : 1.6);
            g.drawCircle(px, py, nibR * 0.56, undefined, '#E0E7FF', 1.0);
            g.drawCircle(px - 1.4, py - 1.4, 1.5, CERAMIC_WHITE);
        }

        // R17: Live Floating Ink-Cost Delta Micro-Pill above active brush tip while dragging!
        if (this._activeStroke && this._activeStroke.cost > 4 && !this._shiftHeld) {
            const budget = Math.max(1, this._model.spec.inkBudget);
            const usedPct = Math.max(1, Math.round((this._activeStroke.cost / budget) * 100));
            const parOk = this._model.isParInkEarned();
            const pillW = parOk ? 64 : 52;
            const pillH = 22;
            const lx = Math.max(pillW * 0.5 + 12, Math.min(W - pillW * 0.5 - 12, px));
            const ly = Math.max(TOP_LEFT_Y + TOP_LEFT_H + 14, py - (this._isTouchPointer ? 48 : 34));
            VfxDraw.withAlpha(g, 0.94, () => {
                this._drawCeramicCapsule(g, lx - pillW * 0.5, ly - pillH * 0.5, pillW, pillH, {
                    fill: lowInk ? '#FFF1F2' : '#FFFDF9',
                    border: lowInk ? CERAMIC_CORAL : parOk ? CERAMIC_GOLD : col,
                    borderW: 1.4,
                    shadowY: 1.5,
                });
                VfxDraw.drawText(
                    g,
                    `-${usedPct}%`,
                    parOk ? lx - 7 : lx,
                    ly - 6.5,
                    'bold 11.5px PingFang SC',
                    lowInk ? '#BE123C' : parOk ? '#B45309' : CERAMIC_INK,
                    'transparent',
                    0
                );
                if (parOk) {
                    this._drawMiniCrownPoly(g, lx + 19, ly, 4.6, 0, '#F59E0B');
                }
            });
        }

        // Round 8: Live Shift-Ruler straight-line visual protractor (angle & length readout!) while holding Shift + dragging!
        if (this._activeStroke && this._shiftHeld && this._rulerStartPt) {
            const r0 = this._rulerStartPt;
            const rdx = px - r0.x;
            const rdy = py - r0.y;
            const rDist = Math.hypot(rdx, rdy);
            const deg = Math.round((-Math.atan2(rdy, rdx) * 180) / Math.PI);
            VfxDraw.withAlpha(g, 0.82, () => {
                // Dotted horizontal horizon reference line from start anchor
                for (let k = 1; k <= 4; k++) {
                    g.drawCircle(r0.x + (rdx >= 0 ? 1 : -1) * k * 10, r0.y, 1.3, col);
                }
                g.drawCircle(r0.x, r0.y, 6.5, '#FFFFFF', col, 1.8);
                g.drawCircle(px, py, 9.5, undefined, col, 1.5);
                g.drawLine(px - 13, py, px - 7, py, col, 1.5);
                g.drawLine(px + 7, py, px + 13, py, col, 1.5);
                g.drawLine(px, py - 13, px, py - 7, col, 1.5);
                g.drawLine(px, py + 7, px, py + 13, col, 1.5);
            });
            if (rDist >= 16) {
                const mx = Math.max(46, Math.min(W - 46, (r0.x + px) * 0.5));
                const my = Math.max(76, Math.min(H - 110, (r0.y + py) * 0.5 - 24));
                const degStr = `${deg > 0 ? '+' : ''}${deg}°`;
                this._drawCeramicCapsule(g, mx - 24, my - 10, 48, 20, {
                    fill: '#FFFFFF',
                    alpha: 0.94,
                    border: col,
                    borderW: 1.3,
                    shadowY: 1.5,
                });
                VfxDraw.drawText(g, degStr, mx, my - 6, 'bold 11px PingFang SC', CERAMIC_INK, 'transparent', 0);
            }
        }

        // Round 8: Tiny slim horizontal ink micro-bar + golden PAR notch beneath the nib while actively drawing!
        if (this._activeStroke !== null) {
            const barW = 28;
            const barH = 4.0;
            const bx = px - barW * 0.5;
            const by = py + 11;
            const parRatio = this._model.getParInkRatio();
            VfxDraw.withAlpha(g, 0.9, () => {
                g.drawPath(bx, by, roundRectPath(barW, barH, 2.0), { fillStyle: '#EDE9FE' }, { strokeStyle: CERAMIC_BORDER, lineWidth: 0.8 });
                const fw = Math.max(2, barW * Math.max(0, Math.min(1, inkRatio)));
                g.drawPath(bx, by, roundRectPath(fw, barH, 2.0), { fillStyle: inkRatio < 0.18 ? CERAMIC_CORAL : col });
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

    // ==================== Commercial Architectural Porcelain UI Primitives (Rounds 31-35) ====================

    private _drawCeramicCapsule(
        g: Laya.Graphics,
        x: number,
        y: number,
        w: number,
        h: number,
        opts: { fill?: string; alpha?: number; border?: string; borderW?: number; shadowY?: number } = {}
    ): void {
        const r = h * 0.5;
        const fill = opts.fill ?? '#FFFDF9';
        const alpha = opts.alpha ?? 0.9;
        const border = opts.border ?? CERAMIC_BORDER;
        const borderW = opts.borderW ?? 1.45;
        const shadowY = opts.shadowY ?? 3;
        const rPath = roundRectPath(w, h, r);
        if (shadowY > 0) {
            g.drawPath(x, y + shadowY, rPath, { fillStyle: 'rgba(49,46,129,0.14)' });
        }
        if (alpha >= 0.98) {
            g.drawPath(x, y, rPath, { fillStyle: fill }, borderW > 0 ? { strokeStyle: border, lineWidth: borderW } : undefined);
        } else {
            g.save();
            g.alpha(alpha);
            g.drawPath(x, y, rPath, { fillStyle: fill }, borderW > 0 ? { strokeStyle: border, lineWidth: borderW } : undefined);
            g.restore();
        }
        // Subtle lower warm-lavender porcelain depth band (zero save/alpha/restore!)
        if (w > 40 && h >= 22 && (fill === CERAMIC_WHITE || fill === '#FFFDF9')) {
            g.drawPath(x + 2, y + h * 0.54, roundRectPath(w - 4, h * 0.42, Math.max(4, h * 0.21)), {
                fillStyle: `rgba(243,239,255,${(alpha * 0.36).toFixed(2)})`,
            });
        }
        // Porcelain glass upper specular bevel gleam (zero save/alpha/restore!)
        if (w > 34 && h >= 18) {
            const inset = Math.min(r * 0.72, 16);
            g.drawLine(x + inset, y + 2.2, x + w - inset, y + 2.2, `rgba(255,255,255,${(alpha * 0.76).toFixed(2)})`, 1.65);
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
        // Layered elevation shadow (tight contact + diffused soft halo)
        VfxDraw.withAlpha(g, 0.11, () => {
            g.drawPath(x - 2, y + 9, roundRectPath(w + 4, h + 2, r + 2), { fillStyle: '#312E81' });
        });
        VfxDraw.withAlpha(g, 0.16, () => {
            g.drawPath(x, y + 5, roundRectPath(w, h, r), { fillStyle: CERAMIC_INK });
        });
        // Architectural Porcelain Ivory Base
        VfxDraw.withAlpha(g, 0.96, () => {
            g.drawPath(x, y, roundRectPath(w, h, r), { fillStyle: '#FFFDF9' }, { strokeStyle: border, lineWidth: 1.8 });
        });
        // Soft vertical bottom lavender-ivory depth band (replaces flat white!)
        VfxDraw.withAlpha(g, 0.48, () => {
            const bandH = Math.min(130, h * 0.32);
            g.drawPath(x + 3, y + h - bandH - 3, roundRectPath(w - 6, bandH, Math.max(10, r - 4)), { fillStyle: '#F4F0FF' });
        });
        // Crisp 1px inner porcelain inset hairline bevel + top specular highlight
        VfxDraw.withAlpha(g, 0.78, () => {
            g.drawPath(x + 4.5, y + 4.5, roundRectPath(w - 9, h - 9, Math.max(8, r - 4)), undefined, {
                strokeStyle: '#FFFFFF',
                lineWidth: 1.2,
            });
        });
        VfxDraw.withAlpha(g, 0.88, () => {
            g.drawLine(x + r, y + 2.6, x + w - r, y + 2.6, '#FFFFFF', 2.2);
        });
        // R31 + R92: Zero-GC 4 Subtle Celestial Corner Star-Diamond Rivets (game-ui-craft framing detail)
        const inset = 15;
        VfxDraw.withAlpha(g, 0.56, () => {
            const dPts = this._allocBuf(8);
            dPts[0] = 0; dPts[1] = -3.4; dPts[2] = 3.4; dPts[3] = 0; dPts[4] = 0; dPts[5] = 3.4; dPts[6] = -3.4; dPts[7] = 0;
            g.drawPoly(x + inset, y + inset, dPts, border);
            g.drawPoly(x + w - inset, y + inset, dPts, border);
            g.drawPoly(x + inset, y + h - inset, dPts, border);
            g.drawPoly(x + w - inset, y + h - inset, dPts, border);
        });
    }

    /** R46: Architectural ornamental `━━ ◆ ━━` header divider primitive (game-ui-craft §2). */
    private _drawHeaderDivider(g: Laya.Graphics, cx: number, y: number, width: number, accent = CERAMIC_BORDER): void {
        const half = width * 0.5;
        VfxDraw.withAlpha(g, 0.5, () => {
            g.drawLine(cx - half, y, cx - 10, y, accent, 1.2);
            g.drawLine(cx + 10, y, cx + half, y, accent, 1.2);
        });
        VfxDraw.withAlpha(g, 0.85, () => {
            const d = this._allocBuf(8);
            d[0] = 0; d[1] = -3.5; d[2] = 3.5; d[3] = 0; d[4] = 0; d[5] = 3.5; d[6] = -3.5; d[7] = 0;
            g.drawPoly(cx, y, d, accent);
        });
    }

    /** Crisp vector Gear Emblem for Top-Right Settings button! */
    private _drawGearIcon(g: Laya.Graphics, cx: number, cy: number, r: number, color: string): void {
        const teeth = 8;
        const rot = this._time * 0.16;
        for (let i = 0; i < teeth; i++) {
            const a = rot + (i * Math.PI * 2) / teeth;
            g.drawLine(
                cx + Math.cos(a) * r * 0.58,
                cy + Math.sin(a) * r * 0.58,
                cx + Math.cos(a) * r * 1.02,
                cy + Math.sin(a) * r * 1.02,
                color,
                Math.max(2.0, r * 0.28)
            );
        }
        g.drawCircle(cx, cy, r * 0.62, '#FFFDF9', color, Math.max(1.8, r * 0.24));
        g.drawCircle(cx, cy, r * 0.24, color);
    }

    /** Round 34: Ceramic Wax-Seal Style Grade Stamp (S+ / S / A / B) perched inside Win Result Card! */
    private _drawWaxSealGrade(g: Laya.Graphics, cx: number, cy: number, grade: OrbitStyleGradeResult, popScale: number): void {
        if (popScale <= 0.02) return;
        const r = 24 * popScale;
        g.save();
        g.translate(cx, cy);
        g.rotate(-0.16);
        // Twin tiny festive ribbon tails hanging beneath wax seal
        g.drawPoly(0, 0, [-11 * popScale, 14 * popScale, -16 * popScale, 32 * popScale, -7 * popScale, 26 * popScale, -3 * popScale, 31 * popScale, -2 * popScale, 14 * popScale], grade.rim);
        g.drawPoly(0, 0, [2 * popScale, 14 * popScale, 3 * popScale, 31 * popScale, 7 * popScale, 26 * popScale, 16 * popScale, 32 * popScale, 11 * popScale, 14 * popScale], grade.rim);
        // Scalloped 12-petal wax seal medallion silhouette (R92 Zero-GC + R47 Holographic Sheen!)
        const pts = this._allocBuf(48);
        for (let i = 0; i < 24; i++) {
            const a = (i * Math.PI) / 12;
            const rad = i % 2 === 0 ? r * 1.08 : r * 0.92;
            pts[i * 2] = Math.cos(a) * rad;
            pts[i * 2 + 1] = Math.sin(a) * rad;
        }
        VfxDraw.withAlpha(g, 0.16, () => {
            g.drawCircle(0, 3 * popScale, r * 1.02, CERAMIC_INK);
        });
        g.drawPoly(0, 0, pts, grade.fill, grade.rim, 2.0 * popScale);
        g.drawCircle(0, 0, r * 0.74, undefined, grade.rim, 1.2 * popScale);
        // R47: Periodic diagonal holographic sheen on S+ / S wax seal!
        if (grade.grade === 'S+' || grade.grade === 'S') {
            const shPh = (this._time * 0.55) % 1;
            if (shPh < 0.34) {
                const st = shPh / 0.34;
                const sx = -r * 0.7 + st * r * 1.4;
                VfxDraw.withAlpha(g, Math.sin(st * Math.PI) * 0.42, () => {
                    g.drawLine(sx - 6, r * 0.55, sx + 6, -r * 0.55, '#FFFFFF', 7 * popScale);
                });
            }
        }
        VfxDraw.drawText(
            g,
            grade.grade,
            0,
            -9.5 * popScale,
            `bold ${Math.round((grade.grade === 'S+' ? 18 : 20) * popScale)}px PingFang SC`,
            grade.accent,
            'transparent',
            0
        );
        g.restore();
    }

    /** Round 35 + R42: Elevated Storybook Floating Title Crest with crisp 20:9 mobile typography & porcelain sheen! */
    private _drawStorybookTitleCrest(g: Laya.Graphics): void {
        const L = this._L();
        const a = this._titleOverlayAlpha;
        const lift = (1 - a) * 18;
        const bob = Math.sin(this._time * 2.4) * 2.8;
        const cx = W * 0.5;
        const cy = 144 - lift + bob;
        const w = 468;
        const h = 110;
        const x = cx - w * 0.5;
        const y = cy - h * 0.5;

        VfxDraw.withAlpha(g, a, () => {
            // Soft sunlit pastel rainbow aura behind crest
            VfxDraw.withAlpha(g, 0.24, () => {
                g.drawPath(x - 8, y - 6, roundRectPath(w + 16, h + 12, 56), { fillStyle: '#FEF08A' });
            });
            this._drawCeramicCapsule(g, x, y, w, h, {
                fill: '#FFFDF9',
                alpha: 0.95,
                border: '#C4B5FD',
                borderW: 2.4,
                shadowY: 5,
            });
            // Periodic diagonal porcelain sheen gliding across crest
            const sheenPh = (this._time * 0.36) % 1;
            if (sheenPh < 0.28) {
                const st = sheenPh / 0.28;
                const sx = x + 40 + st * (w - 80);
                VfxDraw.withAlpha(g, Math.sin(st * Math.PI) * 0.36, () => {
                    g.drawLine(sx - 20, y + h - 8, sx + 18, y + 8, '#FFFFFF', 16);
                });
            }
            // Ornamental `━━ ◆ ━━` golden rainbow divider crowning the crest
            const arcCols = ['#7DD3FC', '#C084FC', '#F9A8D4', '#FDE047'];
            for (let i = 0; i < arcCols.length; i++) {
                const aw = 116 - i * 16;
                g.drawLine(cx - aw * 0.5, y + 6 + i * 1.6, cx + aw * 0.5, y + 6 + i * 1.6, arcCols[i], 2.0);
            }
            VfxDraw.withAlpha(g, 0.55, () => {
                g.drawLine(x + 48, y + 12, cx - 72, y + 12, '#C4B5FD', 1.3);
                g.drawLine(cx + 72, y + 12, x + w - 48, y + 12, '#C4B5FD', 1.3);
            });
            g.drawPoly(cx - 70, y + 12, [0, -3.6, 3.6, 0, 0, 3.6, -3.6, 0], '#FACC15');
            g.drawPoly(cx + 70, y + 12, [0, -3.6, 3.6, 0, 0, 3.6, -3.6, 0], '#FACC15');

            // Flanking golden storybook stars
            const tw = 8.0 + Math.sin(this._time * 5.2) * 1.5;
            this._drawStarburst4(g, x + 36, cy - 6, tw, tw * 0.34, '#FACC15', this._time * 1.4);
            this._drawStarburst4(g, x + w - 36, cy - 6, tw, tw * 0.34, '#FACC15', -this._time * 1.4);
            g.drawCircle(x + 36, cy - 6, 2.5, '#FFFFFF');
            g.drawCircle(x + w - 36, cy - 6, 2.5, '#FFFFFF');

            // Title, cozy subtitle & crisp mobile interactive gesture cue
            VfxDraw.drawText(g, L.gameTitle, cx, cy - 33, 'bold 31px PingFang SC', '#3B2D63', 'transparent', 0);
            VfxDraw.drawText(g, L.gameSubtitle, cx, cy + 5, '600 15px PingFang SC', '#6D5C9B', 'transparent', 0);
            const gestureHint = this._isWeChatMiniGame
                ? this._meta.settings.language === 'en'
                    ? 'Drag sky to draw · Tap ▶ to launch'
                    : '单指拖动画彩虹桥 · 点击 ▶ 出发'
                : L.titleGestureHint;
            VfxDraw.withAlpha(g, 0.9, () => {
                VfxDraw.drawText(g, gestureHint, cx, cy + 29, 'bold 13.5px PingFang SC', '#7C3AED', 'transparent', 0);
            });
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
            primary?: boolean;
            lipColor?: string;
            spring?: UiButtonSpring;
        }
    ): { cx: number; cy: number; scale: number } {
        const sp = o.spring ?? { hoverT: 0, pressT: 0, popT: 0, shakeT: 0 };
        const popBoost = Math.sin(sp.popT * Math.PI) * 0.1;
        const breatheBoost = (o.breathe ?? 0) * 0.032;
        const scale = 1 + sp.hoverT * 0.06 - sp.pressT * 0.07 + popBoost + breatheBoost;
        const liftY = (o.active ? -2.6 : 0) - sp.hoverT * 2.5 + sp.pressT * 2.4;
        const shakeX = Math.sin(sp.shakeT * 36) * 4.0 * sp.shakeT;
        const cx = o.cx + shakeX;
        const cy = o.cy + liftY;
        const r = o.r * scale;
        const fill = o.fill ?? '#FFFDF9';
        const alpha = o.alpha ?? 0.94;
        const border = o.border ?? CERAMIC_BORDER;
        const borderW = o.borderW ?? (o.active || o.primary ? 2.2 : 1.4);

        const lipDrop = o.primary ? Math.max(1.2, 4.0 - sp.pressT * 2.2) : o.active ? Math.max(1.2, 3.2 - sp.pressT * 1.6) : 2.6;
        if (o.disabled) {
            g.save();
            g.alpha(0.42);
        }
        if (o.active && !o.primary) {
            g.save();
            g.alpha(0.22);
            g.drawCircle(cx, cy, r + 4.5, border);
            g.restore();
        }
        g.drawCircle(cx, cy + lipDrop + 1.5, r, o.primary ? 'rgba(46,38,91,0.22)' : 'rgba(46,38,91,0.14)');
        if (o.primary || o.active) {
            g.drawCircle(cx, cy + lipDrop, r, o.lipColor ?? border);
        }
        if (alpha >= 0.98) {
            g.drawCircle(cx, cy, r, fill, border, borderW);
        } else {
            g.save();
            g.alpha(alpha);
            g.drawCircle(cx, cy, r, fill, border, borderW);
            g.restore();
        }
        // Crisp upper porcelain specular crescent highlight (zero save/alpha/restore!)
        g.drawCircle(cx - r * 0.16, cy - r * 0.34, r * 0.42, o.primary ? 'rgba(255,255,255,0.34)' : 'rgba(255,255,255,0.65)');
        // R32: Crisp bottom active indicator pip on selected circular tool buttons!
        if (o.active && !o.primary && r >= 22) {
            g.drawCircle(cx, cy + r - 3.5, 2.8, border, '#FFFFFF', 1.0);
        }
        if (o.disabled) {
            g.restore();
        }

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
            primary?: boolean;
            lipColor?: string;
            spring?: UiButtonSpring;
        }
    ): { cx: number; cy: number; x: number; y: number; w: number; h: number; scale: number } {
        const sp = o.spring ?? { hoverT: 0, pressT: 0, popT: 0, shakeT: 0 };
        const scale = 1 + sp.hoverT * 0.035 - sp.pressT * 0.045 + Math.sin(sp.popT * Math.PI) * 0.065;
        const liftY = (o.active ? -1.5 : 0) - sp.hoverT * 2.4 + sp.pressT * 2.4;
        const shakeX = Math.sin(sp.shakeT * 36) * 4.0 * sp.shakeT;
        const sw = o.w * scale;
        const sh = o.h * scale;
        const bx = o.x + (o.w - sw) * 0.5 + shakeX;
        const by = o.y + (o.h - sh) * 0.5 + liftY;
        const border = o.border ?? CERAMIC_BORDER;
        const borderW = o.borderW ?? (o.active || o.primary ? 2.0 : 1.4);

        const lipDrop = o.primary ? Math.max(1.2, 3.8 - sp.pressT * 2.4) : 2.6;
        VfxDraw.withAlpha(g, o.primary ? 0.2 : 0.13, () => {
            g.drawPath(bx, by + lipDrop + 1.5, roundRectPath(sw, sh, o.r), { fillStyle: CERAMIC_INK });
        });
        if (o.primary) {
            // Tactile 3D dimensional extruded bottom lip on Primary CTA!
            g.drawPath(bx, by + lipDrop, roundRectPath(sw, sh, o.r), { fillStyle: o.lipColor ?? '#047857' });
        }
        VfxDraw.withAlpha(g, o.alpha ?? 0.95, () => {
            g.drawPath(bx, by, roundRectPath(sw, sh, o.r), { fillStyle: o.fill ?? '#FFFDF9' }, { strokeStyle: border, lineWidth: borderW });
        });
        // Crisp inner top specular highlight + periodic diagonal sheen sweep on Primary CTA!
        const inset = Math.min(o.r * 0.72, 16);
        VfxDraw.withAlpha(g, o.primary ? 0.42 : 0.68, () => {
            g.drawLine(bx + inset, by + 2.4, bx + sw - inset, by + 2.4, '#FFFFFF', 1.7);
        });
        if (o.primary && sw > 80) {
            const ph = (this._time * 0.34) % 1;
            if (ph < 0.28) {
                const st = ph / 0.28;
                const sx = bx + 20 + st * (sw - 40);
                VfxDraw.withAlpha(g, Math.sin(st * Math.PI) * 0.28, () => {
                    g.drawLine(sx - 12, by + sh - 5, sx + 12, by + 5, '#FFFFFF', 12);
                });
            }
        }
        return { cx: bx + sw * 0.5, cy: by + sh * 0.5, x: bx, y: by, w: sw, h: sh, scale };
    }

    private _drawCeramicKeycap(g: Laya.Graphics, cx: number, cy: number, label: string): void {
        if (this._isWeChatMiniGame) return;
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
            // R35: Subtle deeper lower rim band + brighter top porcelain specular strip!
            VfxDraw.withAlpha(g, 0.16, () => {
                g.drawPath(x + 2, y + h * 0.56, roundRectPath(Math.max(4, fw - 4), h * 0.38, r * 0.45), { fillStyle: CERAMIC_INK });
            });
            VfxDraw.withAlpha(g, 0.44, () => {
                g.drawPath(x + 3, y + 1.6, roundRectPath(Math.max(4, fw - 6), Math.max(2.5, h * 0.32), r * 0.45), { fillStyle: CERAMIC_WHITE });
            });
            // Round 15/33/35: Narrow luminous glint sweep gliding rightward across ink bar upon refund or star refill!
            if (this._inkRefundGlint > 0.02) {
                const gx = x + (1 - this._inkRefundGlint) * fw;
                const gw = Math.min(34, fw * 0.38);
                VfxDraw.withAlpha(g, this._inkRefundGlint * 0.85, () => {
                    g.drawPath(Math.max(x, gx - gw * 0.5), y + 1, roundRectPath(Math.min(gw, Math.max(2, x + fw - Math.max(x, gx - gw * 0.5))), h - 2, r * 0.5), {
                        fillStyle: '#FFFFFF',
                    });
                });
            }
        }
        // R35: Architectural 25% / 50% / 75% subtle inner calibration tick notches!
        VfxDraw.withAlpha(g, 0.24, () => {
            for (let t = 1; t <= 3; t++) {
                const tx = x + w * (t * 0.25);
                g.drawLine(tx, y + 2, tx, y + h - 2, '#FFFFFF', 1.1);
            }
        });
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
        const h = 36;
        const w = Math.max(182, Math.round(charUnits * 15.5 + 42));
        const x = W * 0.5 - w * 0.5;

        VfxDraw.withAlpha(g, alpha, () => {
            this._drawCeramicCapsule(g, x, y, w, h, {
                fill: toast.fill,
                alpha: 0.95,
                border: toast.accent,
                borderW: toast.isMaster ? 2.0 : 1.6,
                shadowY: 3.5,
            });
            VfxDraw.drawText(
                g,
                toast.text,
                W * 0.5,
                y + 9,
                'bold 15.5px PingFang SC',
                toast.isMaster ? '#B45309' : CERAMIC_INK,
                'transparent',
                0
            );
        });
    }

    private _drawActiveBrushIcon(g: Laya.Graphics, cx: number, cy: number, r: number): void {
        if (this._model.inkKind === 'bounce') UiIcons.drawBounceBrush(g, cx, cy, r, INK_COLORS.bounce);
        else if (this._model.inkKind === 'boost') UiIcons.drawBoostBrush(g, cx, cy, r, INK_COLORS.boost);
        else if (this._model.inkKind === 'magnet') UiIcons.drawMagnetBrush(g, cx, cy, r, INK_COLORS.magnet);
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

        const h = this._hud;
        const s = h.topScale;
        const topCy = h.topCy;

        // ===== 1. Top-Left: Edge-Anchored Frosted-White Level + 3 Floating PNG Stars Capsule =====
        const gridSp = this._ui.getSpring('grid_btn');
        this._drawCeramicCapsule(g, h.topLeftX, h.topY, h.topLeftW, h.topLeftH, {
            border: gridSp.hoverT > 0.15 ? '#A78BFA' : CERAMIC_BORDER,
            borderW: 1.8,
        });
        if (gridSp.hoverT > 0.05) {
            VfxDraw.withAlpha(g, 0.35 * gridSp.hoverT, () => {
                g.drawPath(h.topLeftX + 3, h.topY + 3, roundRectPath(h.gridHitW - 6, h.topLeftH - 6, (h.topLeftH - 6) * 0.5), {
                    fillStyle: '#EDE9FE',
                });
            });
        }
        const gridScale = 1 + gridSp.hoverT * 0.08 - gridSp.pressT * 0.08 + Math.sin(gridSp.popT * Math.PI) * 0.1;
        UiIcons.drawGrid(g, h.topLeftX + 34 * s, topCy, 16.5 * s * gridScale, CERAMIC_INK);
        // Unified PAR Crown slot across Campaign, Endless & Daily!
        if (this._isStageParEarned()) {
            const crownPop = 1 + Math.sin(this._parCrownPop * Math.PI) * 0.44;
            UiIcons.drawCrown(g, h.topLeftX + 78 * s, topCy, 15 * s * crownPop, '#FACC15', CERAMIC_INK);
        } else {
            // Subtle dimmed PAR crown silhouette (alpha: 0.25) when PAR mastery is unearned on this stage
            if (!UiIcons.drawIcon(g, 'crown', h.topLeftX + 78 * s, topCy, 15 * s * 2.25, 0.25, 0, '#64748B')) {
                VfxDraw.withAlpha(g, 0.25, () => {
                    UiIcons.drawCrown(g, h.topLeftX + 78 * s, topCy, 15 * s, '#94A3B8', CERAMIC_INK);
                });
            }
        }
        if (this._model.playMode === 'daily') {
            const dailyDoneNow = this._model.isDailyCompleted(this._model.dailyDateKey || this._getCachedDailySeed().dateKey);
            this._drawSunEmblem(g, h.topLeftX + 112 * s, topCy, 11 * s, dailyDoneNow);
            VfxDraw.drawText(
                g,
                '每日',
                h.topLeftX + 150 * s,
                topCy - 10.5 * s,
                `bold ${Math.round(19 * s)}px PingFang SC`,
                dailyDoneNow ? '#059669' : '#B45309',
                'transparent',
                0
            );
        } else {
            VfxDraw.drawText(
                g,
                this._getStageLabel(),
                h.topLeftX + 138 * s,
                topCy - 11.5 * s,
                `bold ${Math.round(21 * s)}px PingFang SC`,
                this._model.playMode === 'endless' ? '#6D28D9' : CERAMIC_INK,
                'transparent',
                0
            );
        }
        // Delicate lavender separator
        VfxDraw.withAlpha(g, 0.65, () => {
            g.drawLine(h.topLeftX + 188 * s, h.topY + 11 * s, h.topLeftX + 188 * s, h.topY + h.topLeftH - 11 * s, CERAMIC_BORDER, 1.4);
        });
        // R37: 3 Floating PNG Star Icons inside Recessed Ceramic Wells (+ sunlit gold halo when collected, emerald preview ring when predicted!)
        for (let i = 0; i < 3; i++) {
            const sx = h.topLeftX + (222 + i * 46) * s;
            const pop = 1 + Math.sin(this._starPopAnim[i] * Math.PI) * 0.36;
            const got = i < collected;
            VfxDraw.withAlpha(g, got ? 0.34 : 0.72, () => {
                g.drawCircle(sx, topCy, 19.5 * s, got ? '#FEF08A' : '#F3EFFF', got ? '#FACC15' : '#E5DEFA', 1.2);
            });
            if (!got && i < predictedStars) {
                const pPulse = 0.52 + Math.sin(this._time * 6 + i * 0.9) * 0.26;
                VfxDraw.withAlpha(g, pPulse, () => {
                    g.drawCircle(sx, topCy, 22 * s, undefined, '#10B981', 2.2);
                });
            }
            UiIcons.drawStar(g, sx, topCy, 17.5 * s * pop, got, CERAMIC_INK, '#FDE047');
        }

        // ===== 1b. Clean Interactive Tier / Daily Difficulty Badge (Endless & Daily Modes!) =====
        const tierBadgeW = h.tierW;
        if (tierBadgeW > 0 && this._activeDiff) {
            const accent = this._activeDiff.color;
            const isDaily = this._model.playMode === 'daily';
            const tbSp = this._ui.getSpring('tier_badge');
            const tbLiftY = -tbSp.hoverT * 1.8 + tbSp.pressT * 1.5;
            const tbY = h.tierY + tbLiftY;
            this._drawCeramicCapsule(g, h.tierX, tbY, tierBadgeW, h.tierH, {
                fill: isDaily ? '#FFFBEB' : this._activeDiff.isMasterTrial ? '#FEFCE8' : CERAMIC_WHITE,
                alpha: 0.92 + tbSp.hoverT * 0.06,
                border: accent,
                borderW: tbSp.hoverT > 0.15 ? 2.2 : 1.8,
                shadowY: 3,
            });
            const guideStatus = this._model.getGuideLineStatus();
            const L = this._L();
            const guideShort = guideStatus.mode === 'full' ? L.guideShortFull : guideStatus.mode === 'short' ? L.guideShortMid : L.guideShortOff;
            const badgeText = isDaily
                ? this._meta.settings.language === 'en'
                    ? 'Daily·NoAid'
                    : `${this._activeDailyInfo?.weekdayLabel ?? '每日'}·无辅`
                : this._activeDiff.isMasterTrial
                  ? `T${this._activeDiff.tier}★·${guideShort}`
                  : `T${this._activeDiff.tier}·${guideShort}`;
            VfxDraw.drawText(
                g,
                badgeText,
                h.tierX + tierBadgeW * 0.5,
                tbY + h.tierH * 0.5 - 9.5 * s,
                `bold ${Math.round(16 * s)}px PingFang SC`,
                accent,
                'transparent',
                0
            );
        }

        // ===== 2. Top-Center: Generous Frosted-White Watercolor Ink Capsule (with gentle empty-ink wiggle!) =====
        const inkWiggleX = this._inkPillWiggle > 0 ? Math.sin(this._inkPillWiggle * 36) * 4.5 * this._inkPillWiggle : 0;
        const inkX = h.inkX + inkWiggleX;
        this._drawCeramicCapsule(g, inkX, h.inkY, h.inkW, h.inkH, {
            fill: this._inkRefillFlash > 0.05 ? '#FEFCE8' : CERAMIC_WHITE,
            border:
                this._inkRefillFlash > 0.05
                    ? CERAMIC_GOLD
                    : this._inkPillWiggle > 0.1 || inkRatio < 0.18
                      ? CERAMIC_CORAL
                      : CERAMIC_BORDER,
            borderW: this._inkRefillFlash > 0.05 ? 2.6 : 1.8,
        });
        // R36: Brush-tinted ceramic medallion backdrop + elastic scale pop on brush switch!
        const bPop = 1 + Math.sin(this._brushIconPop * Math.PI) * 0.24;
        VfxDraw.withAlpha(g, 0.2, () => {
            g.drawCircle(inkX + 34 * s, topCy, 22 * s * bPop, brushColor);
        });
        this._drawActiveBrushIcon(g, inkX + 34 * s, topCy, 17.5 * s * bPop);
        this._drawWatercolorInkBar(
            g,
            inkX + 64 * s,
            topCy - 9.5 * s,
            186 * s,
            19 * s,
            inkRatio,
            this._inkTrail,
            brushColor,
            parRatio,
            lowInkPulse,
            refundRatio
        );
        // Semantic Ink % Color + elastic pop on refund/refill!
        const inkPctColor = inkRatio >= parRatio ? '#D97706' : inkRatio >= 0.18 ? CERAMIC_INK : CERAMIC_CORAL;
        const pctScale = 1 + Math.sin(this._inkPctPop * Math.PI) * 0.16;
        const pctCx = inkX + 292 * s;
        g.save();
        g.translate(pctCx * (1 - pctScale), topCy * (1 - pctScale));
        g.scale(pctScale, pctScale);
        VfxDraw.drawText(
            g,
            `${Math.round(inkRatio * 100)}%`,
            pctCx,
            topCy - 10.5 * s,
            `bold ${Math.round(19 * s)}px PingFang SC`,
            inkPctColor,
            'transparent',
            0
        );
        g.restore();

        // ===== 3. Top-Right: Edge-Anchored Floating Circular Frosted Buttons (Hint, Endless/Daily Toggle, Settings, Sound) =====
        const hintBtnX = h.hintX;
        const modePillX = h.modeX;
        const settingsBtnX = h.settingsX;
        const soundBtnX = h.soundX;
        if (this._model.solutionHint !== null) {
            const lit = this._model.hintRevealed;
            // R41: Gentle DDA Hint Beacon activates after 2 fails with a warm gold pulse & subtle micro-badge!
            const ddaBeacon = !lit && this._stageFailStreak >= 2;
            if (ddaBeacon) {
                const bp = 0.5 + Math.sin(this._time * 5.6) * 0.5;
                VfxDraw.withAlpha(g, 0.25 + bp * 0.35, () => {
                    g.drawCircle(hintBtnX, h.hintY, h.hintR + 4 + bp * 5, undefined, CERAMIC_GOLD, 2.4);
                });
            }
            const hintBtn = this._drawCeramicCircleBtn(g, {
                cx: hintBtnX,
                cy: h.hintY,
                r: h.hintR,
                fill: lit || ddaBeacon ? '#FEFCE8' : CERAMIC_WHITE,
                border: lit || ddaBeacon ? CERAMIC_GOLD : CERAMIC_BORDER,
                borderW: 1.8,
                active: lit,
                breathe: lit || ddaBeacon ? 0.5 + Math.sin(this._time * 5) * 0.5 : 0,
                spring: this._ui.getSpring('hint_btn'),
            });
            UiIcons.drawBulb(g, hintBtn.cx, hintBtn.cy, 17.5 * s * hintBtn.scale, lit);
            if (ddaBeacon) {
                this._drawCeramicCapsule(g, hintBtn.cx - 21 * s, hintBtn.cy + h.hintR - 4, 42 * s, 19 * s, {
                    fill: '#FEF08A',
                    border: CERAMIC_GOLD,
                    borderW: 1.3,
                    shadowY: 1,
                });
                VfxDraw.drawText(
                    g,
                    this._meta.settings.language === 'en' ? 'HINT' : '提示',
                    hintBtn.cx,
                    hintBtn.cy + h.hintR - 1,
                    `bold ${Math.round(11 * s)}px PingFang SC`,
                    '#B45309',
                    'transparent',
                    0
                );
            }
            this._drawCeramicKeycap(g, hintBtn.cx - 20 * s, hintBtn.cy + 20 * s, 'H');
        }

        // Thumb-Friendly Endless / Daily Mode Toggle Capsule
        const endlessActive = this._model.playMode === 'endless';
        const dailyActive = this._model.playMode === 'daily';
        const dailyDone = this._model.isDailyCompleted(this._getCachedDailySeed().dateKey);
        this._drawCeramicCapsule(g, modePillX, h.modeY, h.modeW, h.modeH, {
            border: endlessActive ? (this._activeDiff?.color ?? '#818CF8') : dailyActive ? CERAMIC_GOLD : CERAMIC_BORDER,
            borderW: 1.8,
        });
        const endSp = this._ui.getSpring('mode_endless');
        const endCx = modePillX + h.modeW * 0.25;
        if (endlessActive || endSp.hoverT > 0.1) {
            VfxDraw.withAlpha(g, endlessActive ? 0.9 : 0.45 * endSp.hoverT, () => {
                g.drawCircle(endCx, topCy, 24 * s, '#EDE9FE', endlessActive ? '#818CF8' : undefined, endlessActive ? 1.8 : 0);
            });
        }
        UiIcons.drawPortalIcon(g, endCx, topCy, 17.5 * s * (1 + endSp.hoverT * 0.08), this._activeDiff?.color ?? '#8B5CF6');

        VfxDraw.withAlpha(g, 0.65, () => {
            g.drawLine(modePillX + h.modeW * 0.5, h.modeY + 10 * s, modePillX + h.modeW * 0.5, h.modeY + h.modeH - 10 * s, CERAMIC_BORDER, 1.4);
        });

        const daySp = this._ui.getSpring('mode_daily');
        const dayCx = modePillX + h.modeW * 0.75;
        if (dailyActive || daySp.hoverT > 0.1) {
            VfxDraw.withAlpha(g, dailyActive ? 0.92 : 0.45 * daySp.hoverT, () => {
                g.drawCircle(dayCx, topCy, 24 * s, '#FEF9C3', dailyActive ? CERAMIC_GOLD : undefined, dailyActive ? 1.8 : 0);
            });
        }
        UiIcons.drawClock(g, dayCx, topCy, 17.5 * s * (1 + daySp.hoverT * 0.08), CERAMIC_INK);
        if (dailyDone) {
            g.drawCircle(dayCx + 15 * s, topCy - 14 * s, 5.2 * s, CERAMIC_MINT, CERAMIC_WHITE, 1.5);
        } else if (!dailyActive) {
            // R40: Subtle pulsing golden unread pip inviting players to try today's Daily Challenge!
            const dPulse = 0.6 + Math.sin(this._time * 5.4) * 0.4;
            VfxDraw.withAlpha(g, dPulse, () => {
                g.drawCircle(dayCx + 15 * s, topCy - 14 * s, 4.8 * s, '#F59E0B', CERAMIC_WHITE, 1.4);
            });
        }

        // Round 39: Large Circular Settings Gear Button right beside Sound!
        const setBtn = this._drawCeramicCircleBtn(g, {
            cx: settingsBtnX,
            cy: h.settingsY,
            r: h.settingsR,
            fill: this._settingsOpen ? '#EDE9FE' : '#FFFDF9',
            border: this._settingsOpen ? '#8B5CF6' : CERAMIC_BORDER,
            borderW: 1.8,
            active: this._settingsOpen,
            spring: this._ui.getSpring('settings_btn'),
        });
        this._drawGearIcon(g, setBtn.cx, setBtn.cy, 16 * s * setBtn.scale, this._settingsOpen ? '#6D28D9' : CERAMIC_INK);

        const sndBtn = this._drawCeramicCircleBtn(g, {
            cx: soundBtnX,
            cy: h.soundY,
            r: h.soundR,
            borderW: 1.8,
            spring: this._ui.getSpring('sound_btn'),
        });
        UiIcons.drawSound(g, sndBtn.cx, sndBtn.cy, 17 * s * sndBtn.scale, this._sfx.muted, CERAMIC_INK);

        // ===== 4. Ultra-Compact Stalled Pill ([Space] + Reset Icon, Zero Sentence!) =====
        if (this._model.isStalled && !this._isAnyModalOpen() && !this._isShowingResult()) {
            const stallY = h.dockPillY - 62;
            const pulse = 0.8 + Math.sin(this._time * 5.5) * 0.2;
            VfxDraw.withAlpha(g, pulse, () => {
                this._drawCeramicCapsule(g, STALL_PILL_X, stallY, STALL_PILL_W, STALL_PILL_H, {
                    fill: '#FFFBEB',
                    alpha: 0.95,
                    border: CERAMIC_GOLD,
                    borderW: 2.0,
                });
                if (this._isWeChatMiniGame) {
                    UiIcons.drawReset(g, STALL_PILL_X + 42, stallY + STALL_PILL_H * 0.5, 13.5, CERAMIC_INK);
                    VfxDraw.drawText(
                        g,
                        this._meta.settings.language === 'en' ? 'Retry' : '重来',
                        STALL_PILL_X + 92,
                        stallY + STALL_PILL_H * 0.5 - 9,
                        'bold 16px PingFang SC',
                        CERAMIC_INK,
                        'transparent',
                        0
                    );
                } else {
                    this._drawCeramicKeycap(g, STALL_PILL_X + 44, stallY + STALL_PILL_H * 0.5, 'Space');
                    UiIcons.drawReset(g, STALL_PILL_X + 104, stallY + STALL_PILL_H * 0.5, 13.5, CERAMIC_INK);
                }
            });
        }

        // ===== 4b. R43: Smooth-Fading 1-Line Ceramic Onboarding Hint Ribbon (leading star glint + crisp mobile font!) =====
        if (this._hintRibbonAlpha > 0.03 && sp.hint) {
            let hUnits = 0;
            for (let i = 0; i < sp.hint.length; i++) hUnits += sp.hint.charCodeAt(i) > 255 ? 1.0 : 0.56;
            const hw = Math.min(W - 60, Math.max(296, Math.round(hUnits * 15.8 + 66)));
            const hh = 38;
            const hx = W * 0.5 - hw * 0.5;
            const hy = h.dockPillY - 48 + (1 - this._hintRibbonAlpha) * 8;
            const hFloat = Math.sin(this._time * 2.4) * 1.5;
            VfxDraw.withAlpha(g, 0.94 * this._hintRibbonAlpha, () => {
                this._drawCeramicCapsule(g, hx, hy + hFloat, hw, hh, {
                    fill: '#FFFDF7',
                    alpha: 0.95,
                    border: '#C4B5FD',
                    borderW: 1.6,
                    shadowY: 2.5,
                });
                this._drawStarburst4(g, hx + 20, hy + hFloat + hh * 0.5, 6.8, 2.4, '#F59E0B', this._time * 2.2);
                VfxDraw.drawText(g, sp.hint, W * 0.5 + 8, hy + hFloat + 9.5, 'bold 15.5px PingFang SC', CERAMIC_INK, 'transparent', 0);
            });
        }

        // ===== 5. Bottom Edge-Spreading Thumb-Zone 8-Slot Artist Palette Pill (auto-recedes smoothly during Flight!) =====
        const L = this._L();
        const dockOffsetY = this._dockRecedeT * 42;
        const dockAlpha = 1 - this._dockRecedeT * 0.84;
        const dockPillY = h.dockPillY + dockOffsetY;
        const dockCy = h.dockCy + dockOffsetY;
        VfxDraw.withAlpha(g, dockAlpha, () => {
        this._drawCeramicCapsule(g, h.dockPillX, dockPillY, h.dockPillW, h.dockPillH, {
            alpha: 0.92,
            borderW: 1.8,
            shadowY: 5,
        });
        // R33: Smooth spring-damped translucent selection aura gliding beneath active brush/eraser slot!
        const slideCol = this._model.tool === 'erase' ? CERAMIC_CORAL : INK_COLORS[this._model.inkKind];
        VfxDraw.withAlpha(g, 0.18, () => {
            g.drawCircle(this._dockActiveSlideX, dockCy, h.dockBtnR + 7, slideCol);
        });

        const isDraw = this._model.tool === 'draw';
        const hasStrokes = this._model.strokes.length > 0;
        const canUndo = this._model.canUndo();
        const canRedo = this._model.canRedo();
        const tools = [
            {
                id: 'tool_0',
                key: '1',
                tip: L.tipBridge,
                fill: isDraw && this._model.inkKind === 'normal' ? '#EEF2FF' : CERAMIC_WHITE,
                border: isDraw && this._model.inkKind === 'normal' ? '#818CF8' : CERAMIC_BORDER,
                active: isDraw && this._model.inkKind === 'normal',
                disabled: false,
            },
            {
                id: 'tool_1',
                key: '2',
                tip: L.tipBounce,
                fill: isDraw && this._model.inkKind === 'bounce' ? '#FDF2F8' : CERAMIC_WHITE,
                border: isDraw && this._model.inkKind === 'bounce' ? CERAMIC_CORAL : CERAMIC_BORDER,
                active: isDraw && this._model.inkKind === 'bounce',
                disabled: false,
            },
            {
                id: 'tool_2',
                key: '3',
                tip: L.tipBoost,
                fill: isDraw && this._model.inkKind === 'boost' ? '#ECFDF5' : CERAMIC_WHITE,
                border: isDraw && this._model.inkKind === 'boost' ? CERAMIC_MINT : CERAMIC_BORDER,
                active: isDraw && this._model.inkKind === 'boost',
                disabled: false,
            },
            {
                id: 'tool_3',
                key: '4',
                tip: L.tipMagnet,
                fill: isDraw && this._model.inkKind === 'magnet' ? '#FFFBEB' : CERAMIC_WHITE,
                border: isDraw && this._model.inkKind === 'magnet' ? CERAMIC_GOLD : CERAMIC_BORDER,
                active: isDraw && this._model.inkKind === 'magnet',
                disabled: false,
            },
            {
                id: 'tool_4',
                key: 'E',
                tip: L.tipErase,
                fill: this._model.tool === 'erase' ? '#FFF1F2' : CERAMIC_WHITE,
                border: this._model.tool === 'erase' ? CERAMIC_CORAL : CERAMIC_BORDER,
                active: this._model.tool === 'erase',
                disabled: false,
            },
            {
                id: 'tool_5',
                key: 'Z',
                tip: L.tipUndo,
                fill: CERAMIC_WHITE,
                border: CERAMIC_BORDER,
                active: false,
                disabled: !canUndo,
            },
            {
                id: 'tool_6',
                key: 'Y',
                tip: L.tipRedo,
                fill: CERAMIC_WHITE,
                border: CERAMIC_BORDER,
                active: false,
                disabled: !canRedo,
            },
            {
                id: 'tool_7',
                key: 'R',
                tip: L.tipClear,
                fill: CERAMIC_WHITE,
                border: CERAMIC_BORDER,
                active: false,
                disabled: !(hasStrokes || this._model.simulating || this._model.ghostTrail.length > 0),
            },
        ];

        for (let i = 0; i < tools.length; i++) {
            const t = tools[i];
            const cx = h.dockBtnX0 + i * h.dockBtnStep;
            const btn = this._drawCeramicCircleBtn(g, {
                cx,
                cy: dockCy,
                r: h.dockBtnR,
                fill: t.fill,
                border: t.border,
                borderW: t.active ? 2.4 : 1.7,
                active: t.active,
                disabled: t.disabled,
                spring: this._ui.getSpring(t.id),
            });

            const ir = 22.5 * btn.scale;
            if (i === 0) UiIcons.drawBridgeBrush(g, btn.cx, btn.cy, ir, INK_COLORS.normal);
            else if (i === 1) UiIcons.drawBounceBrush(g, btn.cx, btn.cy, ir, INK_COLORS.bounce);
            else if (i === 2) UiIcons.drawBoostBrush(g, btn.cx, btn.cy, ir, INK_COLORS.boost);
            else if (i === 3) UiIcons.drawMagnetBrush(g, btn.cx, btn.cy, ir, INK_COLORS.magnet);
            else if (i === 4) UiIcons.drawEraser(g, btn.cx, btn.cy, ir);
            else if (i === 5) UiIcons.drawUndo(g, btn.cx, btn.cy, ir * 0.9, CERAMIC_SKY);
            else if (i === 6) {
                g.save();
                g.translate(btn.cx, btn.cy);
                g.scale(-1, 1);
                UiIcons.drawUndo(g, 0, 0, ir * 0.9, CERAMIC_MINT);
                g.restore();
            } else UiIcons.drawTrash(g, btn.cx, btn.cy, ir * 0.9, CERAMIC_CORAL);

            this._drawCeramicKeycap(g, btn.cx - 25 * btn.scale, btn.cy - 25 * btn.scale, t.key);

            if (this._dockRecedeT < 0.2 && this._ui.hoverId === t.id && !this._isAnyModalOpen() && !this._isShowingResult()) {
                this._drawCeramicTooltip(g, btn.cx, dockPillY - 4, t.tip, false);
            }
        }
        });

        // R34: Flagship 54pt Circular Play / Stop CTA with Win-Ready Emerald-Gold Celebration Halo & Porcelain Sheen!
        const isActiveRun = this._model.simulating || this._launchWindupActive;
        const winReady = !isActiveRun && this._previewData.willWin;
        if (winReady) {
            const wp = 0.5 + Math.sin(this._time * 5.8) * 0.5;
            VfxDraw.withAlpha(g, 0.28 + wp * 0.34, () => {
                g.drawCircle(h.playX, h.playY, h.playR + 6 + wp * 6, undefined, '#10B981', 3.4);
            });
            VfxDraw.withAlpha(g, 0.22 + wp * 0.24, () => {
                g.drawCircle(h.playX, h.playY, h.playR + 13 + wp * 5, undefined, '#FDE047', 2.0);
            });
        }
        const playBtn = this._drawCeramicCircleBtn(g, {
            cx: h.playX,
            cy: h.playY,
            r: h.playR,
            fill: isActiveRun ? '#FFF1F2' : winReady ? '#10B981' : CERAMIC_WHITE,
            alpha: 0.97,
            border: isActiveRun ? CERAMIC_CORAL : winReady ? '#059669' : CERAMIC_MINT,
            borderW: winReady ? 3.2 : 2.6,
            primary: winReady,
            lipColor: '#047857',
            breathe: !isActiveRun ? 0.5 + Math.sin(this._time * (winReady ? 5.6 : 3.6)) * 0.5 : 0,
            spring: this._ui.getSpring('play_btn'),
        });
        if (winReady) {
            const shPh = (this._time * 0.52) % 1;
            if (shPh < 0.32) {
                const st = shPh / 0.32;
                const sx = playBtn.cx - 30 + st * 60;
                VfxDraw.withAlpha(g, Math.sin(st * Math.PI) * 0.42, () => {
                    g.drawLine(sx - 12, playBtn.cy + 28, sx + 12, playBtn.cy - 28, '#FFFFFF', 13);
                });
            }
        }
        if (isActiveRun) {
            UiIcons.drawStop(g, playBtn.cx, playBtn.cy, 25 * playBtn.scale, CERAMIC_CORAL);
        } else {
            UiIcons.drawPlay(
                g,
                playBtn.cx + 3,
                playBtn.cy,
                27 * playBtn.scale,
                winReady ? '#FFFFFF' : CERAMIC_MINT,
                winReady ? '#047857' : CERAMIC_INK
            );
        }
        this._drawCeramicKeycap(g, playBtn.cx, playBtn.cy + h.playR * playBtn.scale - 2, 'Space');

        // Round 10: Chunky 38pt Circular 1× / 2× Flight Speed Toggle Button right beside Play/Stop!
        const is2x = this._meta.settings.fastForward === 2;
        const spdBtn = this._drawCeramicCircleBtn(g, {
            cx: h.speedX,
            cy: h.speedY,
            r: h.speedR,
            fill: is2x ? '#FEF9C3' : CERAMIC_WHITE,
            alpha: isActiveRun || is2x ? 0.96 : 0.86,
            border: is2x ? CERAMIC_GOLD : CERAMIC_BORDER,
            borderW: is2x ? 2.4 : 1.8,
            active: is2x,
            breathe: is2x && isActiveRun ? 0.5 + Math.sin(this._time * 9) * 0.5 : 0,
            spring: this._ui.getSpring('speed_btn'),
        });
        VfxDraw.drawText(
            g,
            is2x ? '2×' : '1×',
            spdBtn.cx,
            spdBtn.cy - 10.5,
            'bold 20px PingFang SC',
            is2x ? '#B45309' : CERAMIC_MUTED,
            'transparent',
            0
        );
        this._drawCeramicKeycap(g, spdBtn.cx, spdBtn.cy + h.speedR * spdBtn.scale + 1, 'F');
        if (this._ui.hoverId === 'speed_btn' && !this._isAnyModalOpen() && !this._isShowingResult()) {
            this._drawCeramicTooltip(g, spdBtn.cx, h.speedY - h.speedR - 4, this._L().tipSpeed, false);
        }

        // Feather-light ceramic stage toast below the Ink Capsule (shifts cleanly below top-bar hover tooltips!)
        const topHovered =
            this._ui.hoverId === 'grid_btn' ||
            this._ui.hoverId === 'tier_badge' ||
            this._ui.hoverId === 'hint_btn' ||
            this._ui.hoverId === 'mode_endless' ||
            this._ui.hoverId === 'mode_daily' ||
            this._ui.hoverId === 'settings_btn' ||
            this._ui.hoverId === 'sound_btn';
        if (!this._isAnyModalOpen() && !this._isShowingResult()) {
            this._drawStageToast(g, topHovered ? 30 : 0);
        }

        // Hover-only ultra-short bilingual tooltips
        if (!this._isAnyModalOpen() && !this._isShowingResult()) {
            const topTipY = h.topY + h.topLeftH + 4;
            const isEn = this._meta.settings.language === 'en';
            if (this._ui.hoverId === 'grid_btn') this._drawCeramicTooltip(g, h.topLeftX + h.gridHitW * 0.5, topTipY, L.tipMenu, true);
            if (this._ui.hoverId === 'tier_badge' && this._activeDiff && tierBadgeW > 0) {
                const tbCx = h.tierX + tierBadgeW * 0.5;
                if (this._model.playMode === 'daily') {
                    const dailyInfo = this._activeDailyInfo ?? this._getCachedDailySeed();
                    const done = this._model.isDailyCompleted(dailyInfo.dateKey);
                    this._drawCeramicTooltip(
                        g,
                        tbCx,
                        topTipY,
                        isEn ? `${dailyInfo.dateKey} · ${done ? 'Cleared' : 'Daily'}` : `${dailyInfo.dateKey} · 无辅助线 · ${done ? '已通关' : '待挑战'}`,
                        true
                    );
                } else {
                    const gInfo = this._model.getGuideLineStatus();
                    this._drawCeramicTooltip(
                        g,
                        tbCx,
                        topTipY,
                        isEn ? `T${this._activeDiff.tier} · Best ∞${this._model.bestEndlessStage}` : `${this._activeDiff.label} · ${gInfo.label} · 最高 ∞${this._model.bestEndlessStage}`,
                        true
                    );
                }
            }
            if (this._ui.hoverId === 'hint_btn') this._drawCeramicTooltip(g, hintBtnX, topTipY, L.tipHint, true);
            if (this._ui.hoverId === 'mode_endless') this._drawCeramicTooltip(g, endCx, topTipY, endlessActive ? L.btnSaveMenu : L.modeEndless, true);
            if (this._ui.hoverId === 'mode_daily') this._drawCeramicTooltip(g, dayCx, topTipY, dailyActive ? L.modeEndless : L.modeDaily, true);
            if (this._ui.hoverId === 'settings_btn') this._drawCeramicTooltip(g, settingsBtnX, topTipY, L.tipSettings, true);
            if (this._ui.hoverId === 'sound_btn') this._drawCeramicTooltip(g, soundBtnX, topTipY, this._sfx.muted ? (isEn ? 'Unmute' : '开音') : isEn ? 'Mute' : '静音', true);
            if (this._ui.hoverId === 'play_btn') this._drawCeramicTooltip(g, h.playX, h.dockPillY - 4, isActiveRun ? L.tipStop : L.tipPlay, false);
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
        this._drawFullBleedDim(g, 0.38 * Math.min(1, this._menuAnim * 2), '#2E265B');

        g.save();
        g.translate(W * 0.5 * (1 - s), H * 0.5 * (1 - s));
        g.scale(s, s);

        const L = this._L();
        const isEn = this._meta.settings.language === 'en';
        const activeChapter = ORBIT_CHAPTERS[this._menuChapterTab] ?? ORBIT_CHAPTERS[0];
        const chStats = this._model.getChapterStars(activeChapter.id);

        // Single Architectural Porcelain Card
        this._drawCeramicCard(g, MENU_X, MENU_Y, MENU_W, MENU_H, 26);

        // ===== Header Row: [无尽主线] | [60关剧情] | [装扮·成就] | Status/Stars | [每日神图] | [Close] =====
        const isEndlessView = this._menuView === 'endless';
        const isCampaignView = this._menuView === 'campaign';
        const isWardrobeView = this._menuView === 'wardrobe';

        const endBtn = this._drawCeramicRectBtn(g, {
            x: MENU_ENDLESS_X,
            y: MENU_ENDLESS_Y,
            w: MENU_ENDLESS_W,
            h: MENU_ENDLESS_H,
            r: MENU_ENDLESS_H * 0.5,
            fill: isEndlessView ? '#EDE9FE' : '#FFFDF9',
            border: isEndlessView ? '#8B5CF6' : CERAMIC_BORDER,
            borderW: isEndlessView ? 2.0 : 1.3,
            active: isEndlessView,
            spring: this._ui.getSpring('menu_endless'),
        });
        UiIcons.drawPortalIcon(g, endBtn.x + 24, endBtn.cy, 11 * endBtn.scale, '#8B5CF6');
        VfxDraw.drawText(
            g,
            L.modeEndless,
            endBtn.cx + 12,
            endBtn.cy - 9,
            'bold 15px PingFang SC',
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
            fill: isCampaignView ? '#FEF9C3' : '#FFFDF9',
            border: isCampaignView ? CERAMIC_GOLD : CERAMIC_BORDER,
            borderW: isCampaignView ? 2.2 : 1.4,
            active: isCampaignView,
            spring: this._ui.getSpring('menu_campaign_tab'),
        });
        UiIcons.drawStar(g, campBtn.x + 24, campBtn.cy, 10.5 * campBtn.scale, true, CERAMIC_INK, '#FACC15');
        VfxDraw.drawText(
            g,
            L.modeCampaign,
            campBtn.cx + 12,
            campBtn.cy - 9,
            'bold 15px PingFang SC',
            isCampaignView ? '#B45309' : CERAMIC_MUTED,
            'transparent',
            0
        );

        const wardBtn = this._drawCeramicRectBtn(g, {
            x: MENU_WARD_TAB_X,
            y: MENU_WARD_TAB_Y,
            w: MENU_WARD_TAB_W,
            h: MENU_WARD_TAB_H,
            r: MENU_WARD_TAB_H * 0.5,
            fill: isWardrobeView ? '#FDF2F8' : '#FFFDF9',
            border: isWardrobeView ? '#EC4899' : CERAMIC_BORDER,
            borderW: isWardrobeView ? 2.2 : 1.4,
            active: isWardrobeView,
            spring: this._ui.getSpring('menu_wardrobe_tab'),
        });
        UiIcons.drawCrown(g, wardBtn.x + 24, wardBtn.cy, 9.8 * wardBtn.scale, '#F472B6', CERAMIC_INK);
        VfxDraw.drawText(
            g,
            L.modeWardrobe,
            wardBtn.cx + 13,
            wardBtn.cy - 9,
            'bold 14.5px PingFang SC',
            isWardrobeView ? '#BE185D' : CERAMIC_MUTED,
            'transparent',
            0
        );

        const headerCy = MENU_ENDLESS_Y + MENU_ENDLESS_H * 0.5;
        const midInfoX = (MENU_WARD_TAB_X + MENU_WARD_TAB_W + MENU_DAILY_X) * 0.5;
        if (isEndlessView) {
            this._drawCeramicCapsule(g, midInfoX - 128, headerCy - 16, 256, 32, {
                fill: '#ECFDF5',
                alpha: 0.96,
                border: '#34D399',
                borderW: 1.4,
                shadowY: 1,
            });
            VfxDraw.drawText(
                g,
                L.autoSavedBadge,
                midInfoX,
                headerCy - 8,
                'bold 13px PingFang SC',
                '#047857',
                'transparent',
                0
            );
        } else if (isWardrobeView) {
            const prog = this._getLifetimeProgress();
            const achCount = this._meta.unlockedAchievements.size;
            this._drawCeramicCapsule(g, midInfoX - 126, headerCy - 16, 252, 32, {
                fill: '#FFFBEB',
                alpha: 0.96,
                border: '#F59E0B',
                borderW: 1.4,
                shadowY: 1,
            });
            UiIcons.drawStar(g, midInfoX - 96, headerCy, 8.8, true, CERAMIC_INK, '#FACC15');
            VfxDraw.drawText(g, `${prog.totalStars}`, midInfoX - 68, headerCy - 8, 'bold 14px PingFang SC', '#B45309', 'transparent', 0);
            UiIcons.drawCrown(g, midInfoX - 24, headerCy, 8.8, '#F59E0B', CERAMIC_INK);
            VfxDraw.drawText(g, `${prog.totalCrowns}`, midInfoX + 4, headerCy - 8, 'bold 14px PingFang SC', '#B45309', 'transparent', 0);
            // Crisp vector gold medal icon for Achievements progress
            g.drawCircle(midInfoX + 46, headerCy, 8.2, '#FEF08A', '#D97706', 1.5);
            g.drawCircle(midInfoX + 46, headerCy, 3.6, '#F59E0B');
            VfxDraw.drawText(
                g,
                `${achCount}/${ORBIT_ACHIEVEMENTS.length}`,
                midInfoX + 82,
                headerCy - 8,
                'bold 14px PingFang SC',
                '#B45309',
                'transparent',
                0
            );
        } else {
            const totalParCrowns = this._model.getTotalParCrowns();
            UiIcons.drawStar(g, midInfoX - 96, headerCy, 12.5, true, CERAMIC_INK, '#FACC15');
            VfxDraw.drawText(
                g,
                `${this._model.getTotalBestStars()}/${ORBIT_LEVELS.length * 3}`,
                midInfoX - 42,
                headerCy - 10,
                'bold 17px PingFang SC',
                CERAMIC_INK,
                'transparent',
                0
            );
            VfxDraw.withAlpha(g, 0.55, () => {
                g.drawLine(midInfoX + 12, MENU_ENDLESS_Y + 11, midInfoX + 12, MENU_ENDLESS_Y + MENU_ENDLESS_H - 11, CERAMIC_BORDER, 1.4);
            });
            UiIcons.drawCrown(g, midInfoX + 36, headerCy, 11.5, '#F59E0B', CERAMIC_INK);
            VfxDraw.drawText(
                g,
                `${totalParCrowns}/${ORBIT_LEVELS.length}`,
                midInfoX + 82,
                headerCy - 10,
                'bold 17px PingFang SC',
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
        this._drawSunEmblem(g, dailyBtn.x + 26 * dailyBtn.scale, dailyBtn.cy, 9.8 * dailyBtn.scale, dailyDone);
        VfxDraw.drawText(
            g,
            isEn ? L.modeDaily : todayInfo.weekdayLabel,
            dailyDone ? dailyBtn.x + 70 * dailyBtn.scale : dailyBtn.cx + 12 * dailyBtn.scale,
            dailyBtn.cy - 9,
            'bold 16px PingFang SC',
            dailyDone ? '#047857' : '#B45309',
            'transparent',
            0
        );
        if (dailyDone) {
            const ckX = dailyBtn.x + dailyBtn.w - 24 * dailyBtn.scale;
            const ckY = dailyBtn.cy;
            const ckR = 9.5 * dailyBtn.scale;
            g.drawCircle(ckX, ckY, ckR, '#10B981', '#FFFFFF', 1.5);
            g.drawLines(
                0,
                0,
                [
                    ckX - 4.0 * dailyBtn.scale,
                    ckY + 0.3 * dailyBtn.scale,
                    ckX - 1.1 * dailyBtn.scale,
                    ckY + 3.4 * dailyBtn.scale,
                    ckX + 4.4 * dailyBtn.scale,
                    ckY - 3.2 * dailyBtn.scale,
                ],
                '#FFFFFF',
                2.3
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
        UiIcons.drawClose(g, closeBtn.cx, closeBtn.cy, 12.5 * closeBtn.scale, CERAMIC_CORAL);

        // R46: Architectural ornamental header divider + R58 silky 160ms tab content transition!
        this._drawHeaderDivider(g, W * 0.5, MENU_Y + 72, MENU_W - 64, CERAMIC_BORDER);
        const tabT = easeOutCubic(Math.max(0, Math.min(1, this._menuTabAnim)));
        const tabSlideY = (1 - tabT) * 10;
        g.save();
        if (tabSlideY > 0.1) g.translate(0, tabSlideY);
        VfxDraw.withAlpha(g, 0.5 + tabT * 0.5, () => {
        if (isWardrobeView) {
            // ===== Round 38 + R54/R55: Buddy Wardrobe (4 Unlockable Themes) + 12 Achievement Medals! =====
            const prog = this._getLifetimeProgress();
            VfxDraw.drawText(
                g,
                L.wardrobeHeading,
                W * 0.5,
                MENU_Y + 78,
                'bold 15px PingFang SC',
                '#6D28D9',
                'transparent',
                0
            );
            for (let t = 0; t < BUDDY_THEMES.length; t++) {
                const spec = BUDDY_THEMES[t];
                const bx = MENU_GRID_X0 + t * (MENU_CARD_W + MENU_CARD_GAP_X);
                const unlocked = isBuddyThemeUnlocked(spec, prog.totalStars, prog.totalCrowns);
                const equipped = this._meta.themeId === spec.id;
                const card = this._drawCeramicRectBtn(g, {
                    x: bx,
                    y: WARD_CARD_Y,
                    w: MENU_CARD_W,
                    h: WARD_CARD_H,
                    r: 22,
                    fill: equipped ? '#FEFCE8' : unlocked ? '#FFFDF9' : '#F1F5F9',
                    border: equipped ? CERAMIC_GOLD : unlocked ? spec.hatHighlight : '#CBD5E1',
                    borderW: equipped ? 2.6 : 1.6,
                    active: equipped,
                    spring: this._ui.getSpring(`theme_${t}`),
                });
                // Live Animated Buddy Preview wearing THIS exact theme (+ R54 sparkling halo on equipped skin!)
                const pcx = card.cx;
                const pcy = card.y + 68;
                if (equipped) {
                    for (let sk = 0; sk < 3; sk++) {
                        const sa = this._time * 2.1 + (sk * Math.PI * 2) / 3;
                        this._drawStarburst4(g, pcx + Math.cos(sa) * 50, pcy + Math.sin(sa) * 36, 5.2, 1.8, '#F59E0B', this._time * 3 + sk);
                    }
                }
                VfxDraw.withAlpha(g, unlocked ? 0.94 : 0.45, () => {
                    g.drawCircle(pcx, pcy, 43, spec.auraCol, unlocked ? spec.hatHighlight : '#CBD5E1', 1.8);
                    this._drawStarSproutBuddy(
                        g,
                        pcx,
                        pcy + 5 + Math.sin(this._time * 2.8 + t * 1.4) * 2.4,
                        this._buddyRig,
                        1.04,
                        equipped ? 'victory' : 'excited_preview',
                        false,
                        spec
                    );
                });
                if (!unlocked) {
                    this._drawMiniPadlockIcon(g, card.x + card.w - 22, card.y + 22, 7.0, '#64748B');
                }
                const themeName = isEn ? spec.nameEn : spec.nameZh;
                VfxDraw.drawText(
                    g,
                    themeName,
                    card.cx,
                    card.y + 120,
                    'bold 16px PingFang SC',
                    unlocked ? CERAMIC_INK : '#64748B',
                    'transparent',
                    0
                );
                // Status Pill (Equipped / Equip / Unlock Hint)
                const pillW = 160;
                const pillH = 28;
                const pillX = card.cx - pillW * 0.5;
                const pillY = card.y + 146;
                if (equipped) {
                    this._drawCeramicCapsule(g, pillX, pillY, pillW, pillH, {
                        fill: '#10B981',
                        alpha: 0.96,
                        border: '#059669',
                        borderW: 1.5,
                        shadowY: 1,
                    });
                    VfxDraw.drawText(g, `✓ ${L.equippedTag}`, card.cx, pillY + 6, 'bold 13px PingFang SC', '#FFFFFF', 'transparent', 0);
                } else if (unlocked) {
                    this._drawCeramicCapsule(g, pillX, pillY, pillW, pillH, {
                        fill: '#EEF2FF',
                        alpha: 0.96,
                        border: '#818CF8',
                        borderW: 1.4,
                        shadowY: 1,
                    });
                    VfxDraw.drawText(g, L.equipBtn, card.cx, pillY + 6, 'bold 13px PingFang SC', '#4338CA', 'transparent', 0);
                } else {
                    const hintTxt = isEn ? spec.unlockHintEn : spec.unlockHintZh;
                    VfxDraw.drawText(g, hintTxt, card.cx, pillY + 6, 'bold 12px PingFang SC', '#94A3B8', 'transparent', 0);
                }
            }

            // ===== Bottom Half: 4x3 = 12 Achievement Medals + R55 Progress Bar =====
            const achEarnedN = this._meta.unlockedAchievements.size;
            const achTotN = ORBIT_ACHIEVEMENTS.length;
            VfxDraw.drawText(
                g,
                `${L.achievementsHeading}  (${achEarnedN}/${achTotN})`,
                W * 0.5 - 64,
                MENU_Y + 298,
                'bold 14.5px PingFang SC',
                CERAMIC_MUTED,
                'transparent',
                0
            );
            const achBarX = W * 0.5 + 56;
            const achBarY = MENU_Y + 303;
            g.drawPath(achBarX, achBarY, roundRectPath(120, 8, 4), { fillStyle: '#EDE9FE' });
            if (achEarnedN > 0) {
                g.drawPath(achBarX, achBarY, roundRectPath(Math.max(9, (achEarnedN / Math.max(1, achTotN)) * 120), 8, 4), { fillStyle: '#F59E0B' });
            }
            for (let a = 0; a < ORBIT_ACHIEVEMENTS.length; a++) {
                const ach = ORBIT_ACHIEVEMENTS[a];
                const col = a % MENU_COLS;
                const row = Math.floor(a / MENU_COLS);
                const ax = MENU_GRID_X0 + col * (MENU_CARD_W + MENU_CARD_GAP_X);
                const ay = ACH_GRID_Y0 + row * (ACH_CARD_H + ACH_GAP_Y);
                const earned = this._meta.unlockedAchievements.has(ach.id);
                const achFocused = this._ui.hoverId === `ach_${a}` || this._selectedAchIdx === a;
                g.drawPath(ax, ay, roundRectPath(MENU_CARD_W, ACH_CARD_H, 16), {
                    fillStyle: achFocused ? (earned ? '#FEF3C7' : '#EFF6FF') : earned ? '#FFFBEB' : '#F8FAFC',
                    strokeStyle: achFocused ? ach.accent : earned ? ach.accent : '#E2E8F0',
                    lineWidth: achFocused ? 2.4 : earned ? 1.8 : 1.2,
                });
                // Left circular medal icon
                const icx = ax + 30;
                const icy = ay + ACH_CARD_H * 0.5;
                g.drawCircle(icx, icy, 20, earned ? '#FEF08A' : '#E2E8F0', earned ? ach.accent : '#CBD5E1', 1.5);
                if (earned) {
                    if (ach.icon === 'crown') UiIcons.drawCrown(g, icx, icy, 9.6, '#F59E0B', CERAMIC_INK);
                    else if (ach.icon === 'portal') UiIcons.drawPortalIcon(g, icx, icy, 10.0, ach.accent);
                    else if (ach.icon === 'bounce') UiIcons.drawBounceBrush(g, icx, icy, 9.6, ach.accent);
                    else if (ach.icon === 'boost') UiIcons.drawBoostBrush(g, icx, icy, 9.6, ach.accent);
                    else if (ach.icon === 'sun') this._drawSunEmblem(g, icx, icy, 8.4, false);
                    else UiIcons.drawStar(g, icx, icy, 10.0, true, CERAMIC_INK, '#FACC15');
                } else {
                    this._drawMiniPadlockIcon(g, icx, icy, 6.8, '#94A3B8');
                }
                const titleStr = isEn ? ach.nameEn : ach.nameZh;
                const descStr = isEn ? ach.descEn : ach.descZh;
                const shortDesc = descStr.length > (isEn ? 24 : 14) ? `${descStr.slice(0, isEn ? 23 : 13)}…` : descStr;
                VfxDraw.drawText(
                    g,
                    titleStr,
                    ax + 132,
                    ay + 14,
                    'bold 14px PingFang SC',
                    earned ? CERAMIC_INK : '#64748B',
                    'transparent',
                    0
                );
                VfxDraw.drawText(
                    g,
                    shortDesc,
                    ax + 132,
                    ay + 41,
                    '600 11.5px PingFang SC',
                    earned ? '#6D5C9B' : '#94A3B8',
                    'transparent',
                    0
                );
            }
        } else if (isEndlessView) {
            const curStage = Math.max(1, this._model.currentEndlessStage);
            const curDiff = computeOrbitDifficulty(curStage);
            const curGuide =
                curStage <= 6 ? L.guideFull : curStage <= 8 ? L.guideHalf : curStage === 9 ? L.guideShort : L.guideOff;
            const curTierName = L.tierNames[Math.max(0, Math.min(4, curDiff.tier - 1))] ?? TIER_NAMES[curDiff.tier];

            // ===== Endless Main Journey Hero Card =====
            g.drawPath(HUB_HERO_X, HUB_HERO_Y, roundRectPath(HUB_HERO_W, HUB_HERO_H, 24), {
                fillStyle: '#F5F3FF',
                strokeStyle: '#C4B5FD',
                lineWidth: 1.8,
            });
            // Live Animated 星云小云团 Portrait
            const portCx = HUB_HERO_X + 76;
            const portCy = HUB_HERO_Y + HUB_HERO_H * 0.5;
            g.drawCircle(portCx, portCy, 50, '#FFFFFF', '#A78BFA', 2.2);
            this._drawStarSproutBuddy(
                g,
                portCx,
                portCy + 5 + Math.sin(this._time * 3.0) * 3.2,
                this._buddyRig,
                1.24,
                'excited_preview',
                false
            );

            // Center Journey Title & Sightline Rule (100% truthful to getSightlinePreviewSteps: 1-6 full, 7-8 half, 9 short, 10+ off!)
            const infoCx = HUB_HERO_X + 356;
            VfxDraw.drawText(
                g,
                L.endlessHeroTitle(curStage),
                infoCx,
                HUB_HERO_Y + 24,
                'bold 25px PingFang SC',
                '#4C1D95',
                'transparent',
                0
            );
            VfxDraw.drawText(
                g,
                `T${curDiff.tier} ${curTierName}  ·  ${curGuide}`,
                infoCx,
                HUB_HERO_Y + 66,
                'bold 15px PingFang SC',
                curStage >= 10 ? '#7C3AED' : curStage >= 7 ? '#D97706' : '#0284C7',
                'transparent',
                0
            );
            VfxDraw.drawText(
                g,
                L.endlessGuideRule,
                infoCx,
                HUB_HERO_Y + 100,
                'bold 13.5px PingFang SC',
                CERAMIC_MUTED,
                'transparent',
                0
            );

            // Right 3 Lifetime Career Stat Pills
            const statCards = [
                { label: L.statBestRecord, val: `∞${Math.max(this._model.bestEndlessStage, curStage - 1)}`, col: '#6D28D9', fill: '#FFFFFF' },
                { label: L.statTotalStars, val: `${this._model.endlessTotalStars}`, col: '#D97706', fill: '#FFFBEB' },
                { label: L.statParCrowns, val: `${this._model.endlessTotalCrowns}`, col: '#B45309', fill: '#FEFCE8' },
            ];
            for (let sc = 0; sc < statCards.length; sc++) {
                const sw = 100;
                const sh = 98;
                const sx = HUB_HERO_X + HUB_HERO_W - 24 - (3 - sc) * sw - (2 - sc) * 12;
                const sy = HUB_HERO_Y + 25;
                g.drawPath(sx, sy, roundRectPath(sw, sh, 18), {
                    fillStyle: statCards[sc].fill,
                    strokeStyle: CERAMIC_BORDER,
                    lineWidth: 1.5,
                });
                if (sc === 0) UiIcons.drawPortalIcon(g, sx + sw * 0.5, sy + 23, 9.8, '#8B5CF6');
                else if (sc === 1) UiIcons.drawStar(g, sx + sw * 0.5, sy + 23, 11.0, true, CERAMIC_INK, '#FACC15');
                else UiIcons.drawCrown(g, sx + sw * 0.5, sy + 23, 10.5, '#F59E0B', CERAMIC_INK);
                VfxDraw.drawText(g, statCards[sc].val, sx + sw * 0.5, sy + 42, 'bold 21px PingFang SC', statCards[sc].col, 'transparent', 0);
                VfxDraw.drawText(g, statCards[sc].label, sx + sw * 0.5, sy + 72, 'bold 12.5px PingFang SC', CERAMIC_MUTED, 'transparent', 0);
            }

            // ===== 3 Action Buttons — Strict Commercial CTA Hierarchy (1 Primary Emerald CTA, 2 Calm Secondary Ceramic!) =====
            const resBtn = this._drawCeramicRectBtn(g, {
                x: HUB_RESUME_X,
                y: HUB_ACT_Y,
                w: HUB_RESUME_W,
                h: HUB_ACT_H,
                r: HUB_ACT_H * 0.5,
                fill: '#10B981',
                border: '#059669',
                borderW: 2.2,
                primary: true,
                lipColor: '#047857',
                spring: this._ui.getSpring('endless_resume'),
            });
            UiIcons.drawPlay(g, resBtn.x + 38, resBtn.cy, 12.5 * resBtn.scale, '#FFFFFF', '#047857');
            VfxDraw.drawText(
                g,
                L.continueEndless(curStage),
                resBtn.cx + 14,
                resBtn.cy - 10,
                'bold 18px PingFang SC',
                '#FFFFFF',
                'transparent',
                0
            );

            const newBtn = this._drawCeramicRectBtn(g, {
                x: HUB_NEWRUN_X,
                y: HUB_ACT_Y,
                w: HUB_NEWRUN_W,
                h: HUB_ACT_H,
                r: HUB_ACT_H * 0.5,
                fill: '#FFFDF9',
                border: '#C4B5FD',
                borderW: 1.7,
                spring: this._ui.getSpring('endless_newrun'),
            });
            UiIcons.drawReset(g, newBtn.x + 34, newBtn.cy, 12 * newBtn.scale, '#4F46E5');
            VfxDraw.drawText(
                g,
                L.newRunRestart,
                newBtn.cx + 14,
                newBtn.cy - 9.5,
                'bold 16px PingFang SC',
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
                fill: '#FFFDF9',
                border: '#FECDD3',
                borderW: 1.7,
                spring: this._ui.getSpring('endless_exit'),
            });
            VfxDraw.drawText(
                g,
                L.saveExit,
                exitBtn.cx,
                exitBtn.cy - 9.5,
                'bold 16px PingFang SC',
                '#BE123C',
                'transparent',
                0
            );

            // ===== 4x2 Milestone Checkpoint Free-Jump Grid =====
            VfxDraw.drawText(
                g,
                L.milestoneHeading,
                W * 0.5,
                MENU_Y + 307,
                'bold 14px PingFang SC',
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
                const isNoGuide = ms.stage >= 10;
                const card = this._drawCeramicRectBtn(g, {
                    x: bx,
                    y: by,
                    w: MENU_CARD_W,
                    h: HUB_MS_H,
                    r: 20,
                    fill: !unlocked ? '#F1F5F9' : isHere ? '#FEFCE8' : isNoGuide ? '#F5F3FF' : '#F0FDFA',
                    border: !unlocked ? '#CBD5E1' : isHere ? CERAMIC_GOLD : isNoGuide ? '#A78BFA' : '#2DD4BF',
                    borderW: isHere ? 2.4 : 1.6,
                    active: isHere,
                    spring: this._ui.getSpring(`ms_${m}`),
                });
                VfxDraw.drawText(
                    g,
                    `∞${ms.stage}`,
                    card.cx,
                    card.y + 14,
                    'bold 25px PingFang SC',
                    unlocked ? (isNoGuide ? '#5B21B6' : '#0F766E') : '#94A3B8',
                    'transparent',
                    0
                );
                VfxDraw.drawText(
                    g,
                    isEn ? ms.titleEn : ms.title,
                    card.cx,
                    card.y + 50,
                    'bold 14px PingFang SC',
                    unlocked ? CERAMIC_INK : '#94A3B8',
                    'transparent',
                    0
                );
                if (!unlocked) {
                    this._drawMiniPadlockIcon(g, card.cx - 42, card.y + 84, 6.8, '#94A3B8');
                    VfxDraw.drawText(g, L.unlockAfterEndless(ms.stage - 1), card.cx + 12, card.y + 76, 'bold 12.5px PingFang SC', '#94A3B8', 'transparent', 0);
                } else {
                    VfxDraw.drawText(
                        g,
                        isEn ? ms.subEn : ms.sub,
                        card.cx,
                        card.y + 76,
                        'bold 12.5px PingFang SC',
                        isNoGuide ? '#7C3AED' : '#0D9488',
                        'transparent',
                        0
                    );
                }
            }
        } else {
        // ===== Row 2: 7 Illustrated Chapter Tabs =====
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
                r: 18,
                fill: isSel ? ch.bgTint : chUnlocked ? '#FFFFFF' : '#F1F5F9',
                border: isSel ? ch.accent : chUnlocked ? CERAMIC_BORDER : '#CBD5E1',
                borderW: isSel ? 2.4 : 1.4,
                active: isSel,
                spring: this._ui.getSpring(`tab_${t}`),
            });
            VfxDraw.drawText(
                g,
                ch.shortTab,
                tabBtn.cx,
                tabBtn.y + 6,
                'bold 16px PingFang SC',
                isSel ? ch.accent : chUnlocked ? CERAMIC_INK : '#94A3B8',
                'transparent',
                0
            );
            if (!chUnlocked) {
                this._drawMiniPadlockIcon(g, tabBtn.cx - 26, tabBtn.y + 34, 6.0, '#94A3B8');
                VfxDraw.drawText(g, L.lockedText, tabBtn.cx + 12, tabBtn.y + 27, 'bold 12.5px PingFang SC', '#94A3B8', 'transparent', 0);
            } else {
                UiIcons.drawStar(g, tabBtn.cx - 26, tabBtn.y + 35, 7.2, st.earned > 0, CERAMIC_INK, '#FACC15');
                VfxDraw.drawText(
                    g,
                    `${st.earned}/${st.total}`,
                    tabBtn.cx + 10,
                    tabBtn.y + 27,
                    'bold 12.5px PingFang SC',
                    st.earned >= st.total ? '#D97706' : CERAMIC_MUTED,
                    'transparent',
                    0
                );
            }
        }

        // ===== Row 2b: Subtle Active Chapter Relic & Guide-Line Strip + Story Button =====
        const bannerY = MENU_Y + 136;
        const relicRecovered = (this._model.bestStars[activeChapter.endIdx] ?? 0) > 0;
        const guideNote = activeChapter.alwaysUnlocked
            ? L.chapterFreePlayNote
            : activeChapter.id === 0
              ? L.chapterIntroGuideNote
              : L.chapterHardModeNote;
        VfxDraw.drawText(
            g,
            L.chapterBannerLine(activeChapter.name, activeChapter.relicName, relicRecovered, guideNote, chStats.clearedCount),
            W * 0.5 - 52,
            bannerY + 6,
            'bold 14px PingFang SC',
            activeChapter.accent,
            'transparent',
            0
        );
        const storyBtn = this._drawCeramicRectBtn(g, {
            x: MENU_STORY_BTN_X,
            y: MENU_STORY_BTN_Y,
            w: MENU_STORY_BTN_W,
            h: MENU_STORY_BTN_H,
            r: 14,
            fill: activeChapter.bgTint,
            border: activeChapter.accent,
            borderW: 1.5,
            spring: this._ui.getSpring('menu_story'),
        });
        VfxDraw.drawText(g, L.chapterStoryBtn, storyBtn.cx, storyBtn.y + 7, 'bold 13px PingFang SC', activeChapter.accent, 'transparent', 0);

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
                card.y + 13,
                'bold 26px PingFang SC',
                unlocked ? (isBoss ? '#B45309' : CERAMIC_INK) : '#94A3B8',
                'transparent',
                0
            );
            VfxDraw.drawText(
                g,
                this._getShortStageTitle(i),
                card.cx,
                card.y + 47,
                'bold 13px PingFang SC',
                !unlocked ? '#94A3B8' : isBoss || active ? '#B45309' : CERAMIC_MUTED,
                'transparent',
                0
            );

            // Top-Left: PAR Crown + Persisted Style Grade Stamp (S/A/B/C) when cleared!
            if (unlocked) {
                if (parWon) {
                    UiIcons.drawCrown(g, card.x + 25, card.y + 23, 9.2, '#F59E0B', CERAMIC_INK);
                } else if (!UiIcons.drawIcon(g, 'crown', card.x + 25, card.y + 23, 9.2 * 2.2, 0.18, 0, '#64748B')) {
                    VfxDraw.withAlpha(g, 0.18, () => {
                        UiIcons.drawCrown(g, card.x + 25, card.y + 23, 9.2, '#94A3B8', CERAMIC_INK);
                    });
                }
                const savedGrade = this._model.bestGrades[i];
                if (cleared && savedGrade) {
                    const gCol =
                        savedGrade === 'S+'
                            ? '#B45309'
                            : savedGrade === 'S'
                              ? '#7C3AED'
                              : savedGrade === 'A'
                                ? '#047857'
                                : '#0369A1';
                    const gFill =
                        savedGrade === 'S+'
                            ? '#FEF08A'
                            : savedGrade === 'S'
                              ? '#EDE9FE'
                              : savedGrade === 'A'
                                ? '#D1FAE5'
                                : '#E0F2FE';
                    g.drawCircle(card.x + 25, card.y + 49, 10.8, gFill, gCol, 1.5);
                    VfxDraw.drawText(
                        g,
                        savedGrade,
                        card.x + 25,
                        card.y + (savedGrade === 'S+' ? 42.5 : 42),
                        savedGrade === 'S+' ? 'bold 10.5px PingFang SC' : 'bold 12px PingFang SC',
                        gCol,
                        'transparent',
                        0
                    );
                }
            }

            // Top-Right: Boss Trial Pill or Mechanic Emblem
            const lv = ORBIT_LEVELS[i];
            const mx = card.x + card.w - 25;
            const my = card.y + 23;
            if (isBoss) {
                this._drawCeramicCapsule(g, card.x + card.w - 50, card.y + 10, 42, 21, {
                    fill: unlocked ? '#FEF3C7' : '#E2E8F0',
                    alpha: 0.96,
                    border: unlocked ? '#F59E0B' : '#CBD5E1',
                    borderW: 1.3,
                    shadowY: 1,
                });
                VfxDraw.drawText(
                    g,
                    L.trialPill,
                    card.x + card.w - 29,
                    card.y + 13.5,
                    'bold 11.5px PingFang SC',
                    unlocked ? '#B45309' : '#64748B',
                    'transparent',
                    0
                );
            } else if (unlocked) {
                if (lv.cannons && lv.cannons.length > 0) {
                    g.drawCircle(mx, my, 8.6, '#F59E0B', CERAMIC_INK, 1.5);
                    g.drawCircle(mx, my, 3.4, '#FEF08A');
                } else if (lv.gravFlips && lv.gravFlips.length > 0) {
                    g.drawPoly(0, 0, [mx, my - 9, mx + 8, my, mx, my + 9, mx - 8, my], '#06B6D4', CERAMIC_INK, 1.5);
                } else if (lv.bumpers && lv.bumpers.length > 0) {
                    g.drawCircle(mx, my, 8.8, '#FB7185', CERAMIC_INK, 1.5);
                    g.drawCircle(mx, my, 3.8, '#FEF08A');
                } else if (lv.boostRings && lv.boostRings.length > 0) {
                    g.drawCircle(mx, my, 8.6, undefined, '#14B8A6', 2.8);
                } else if (i === 62) {
                    UiIcons.drawMagnetBrush(g, mx, my, 9.2, INK_COLORS.magnet);
                } else if (lv.portals && lv.portals.length >= 2) {
                    UiIcons.drawPortalIcon(g, mx - 5, my, 8.4, '#06B6D4');
                    UiIcons.drawPortalIcon(g, mx + 6, my + 2, 7.8, '#A855F7');
                } else if (lv.gates && lv.gates.length > 0) {
                    UiIcons.drawDiamondSwitch(g, mx, my, 9.2, false);
                } else if (lv.portals && lv.portals.length > 0) {
                    UiIcons.drawPortalIcon(g, mx, my, 9.6, '#A855F7');
                } else if (lv.winds && lv.winds.length > 0) {
                    UiIcons.drawWind(g, mx, my, 9.6, CERAMIC_SKY);
                } else if (lv.crystals.some((c) => Boolean(c.ampX || c.ampY))) {
                    this._drawMiniPatrolCrystalIcon(g, mx, my, 9.0);
                } else if (lv.planets.length >= 2) {
                    this._drawMiniGravityIcon(g, mx, my, 9.0);
                } else if (i === 2) {
                    UiIcons.drawBoostBrush(g, mx, my, 9.0, INK_COLORS.boost);
                } else if (i === 3) {
                    UiIcons.drawBounceBrush(g, mx, my, 9.0, INK_COLORS.bounce);
                } else if (i === 0) {
                    UiIcons.drawPlay(g, mx + 1, my, 8.2, CERAMIC_MINT, CERAMIC_INK);
                } else {
                    UiIcons.drawBridgeBrush(g, mx, my, 9.0, INK_COLORS.normal);
                }
            }

            // Bottom: R53 3 Stars inside recessed ceramic wells if unlocked, else crisp Padlock
            if (!unlocked) {
                this._drawMiniPadlockIcon(g, card.cx, card.y + 88, 9.5, '#94A3B8');
            } else {
                for (let k = 0; k < 3; k++) {
                    const scx = card.cx + (k - 1) * 33;
                    const scy = card.y + 88;
                    const gotS = k < (this._model.bestStars[i] ?? 0);
                    VfxDraw.withAlpha(g, gotS ? 0.32 : 0.72, () => {
                        g.drawCircle(scx, scy, 13.0, gotS ? '#FEF08A' : '#F3EFFF', gotS ? '#FACC15' : '#E5DEFA', 1.1);
                    });
                    UiIcons.drawStar(
                        g,
                        scx,
                        scy,
                        11.4,
                        gotS,
                        CERAMIC_INK,
                        '#FACC15'
                    );
                }
            }
        }
        }
        });
        g.restore();

        g.restore();

        // Crisp Hover Tooltips (100% bilingual via OrbitLocale!)
        if (this._ui.hoverId === 'menu_endless') {
            this._drawCeramicTooltip(
                g,
                MENU_ENDLESS_X + MENU_ENDLESS_W * 0.5,
                MENU_ENDLESS_Y - 2,
                L.menuEndlessTip(this._model.currentEndlessStage),
                false
            );
        }
        if (this._ui.hoverId === 'menu_campaign_tab') {
            this._drawCeramicTooltip(
                g,
                MENU_CAMP_TAB_X + MENU_CAMP_TAB_W * 0.5,
                MENU_CAMP_TAB_Y - 2,
                L.menuCampaignTip(this._model.getTotalBestStars(), ORBIT_LEVELS.length * 3),
                false
            );
        }
        if (this._ui.hoverId === 'menu_daily') {
            this._drawCeramicTooltip(
                g,
                MENU_DAILY_X + MENU_DAILY_W * 0.5,
                MENU_DAILY_Y - 2,
                L.menuDailyTip(todayInfo.dateKey, dailyDone),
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
                const bestTrick = this._model.bestTrickScores[hi] ?? 0;
                const lockNote = this._model.isLevelUnlocked(hi)
                    ? bestTrick > 0
                        ? `${lvSpec.name} · ${bestTrick}pt`
                        : lvSpec.name
                    : `${lvSpec.name} (${L.lockedText})`;
                this._drawCeramicTooltip(g, tcx, tby - 2, lockNote, false);
            }
        }
        // Full-Description Achievement Tooltip Card (hover OR tap on any of the 12 Achievement tiles!)
        if (isWardrobeView) {
            let achIdx: number | null = this._selectedAchIdx;
            if (this._ui.hoverId && this._ui.hoverId.startsWith('ach_')) {
                const hi = parseInt(this._ui.hoverId.slice(4), 10);
                if (hi >= 0 && hi < ORBIT_ACHIEVEMENTS.length) achIdx = hi;
            }
            if (achIdx !== null && ORBIT_ACHIEVEMENTS[achIdx]) {
                const ach = ORBIT_ACHIEVEMENTS[achIdx];
                const col = achIdx % MENU_COLS;
                const row = Math.floor(achIdx / MENU_COLS);
                const tileCx = MENU_GRID_X0 + col * (MENU_CARD_W + MENU_CARD_GAP_X) + MENU_CARD_W * 0.5;
                const tileTop = ACH_GRID_Y0 + row * (ACH_CARD_H + ACH_GAP_Y);
                const earned = this._meta.unlockedAchievements.has(ach.id);
                const titleStr = isEn ? ach.nameEn : ach.nameZh;
                const descStr = isEn ? ach.descEn : ach.descZh;
                const statusStr = earned ? `✓ ${L.achTooltipUnlocked}` : L.achTooltipLocked;
                const tipW = Math.max(280, Math.min(440, Math.max(titleStr.length * 14 + 100, descStr.length * (isEn ? 8.2 : 14.5) + 46)));
                const tipH = 74;
                const tipX = Math.max(MENU_X + 24, Math.min(MENU_X + MENU_W - 24 - tipW, tileCx - tipW * 0.5));
                const tipY = tileTop - tipH - 10;
                VfxDraw.withAlpha(g, 0.16, () => {
                    g.drawPath(tipX, tipY + 4, roundRectPath(tipW, tipH, 16), { fillStyle: '#312E81' });
                });
                g.drawPath(tipX, tipY, roundRectPath(tipW, tipH, 16), {
                    fillStyle: earned ? '#FFFDF5' : '#FFFFFF',
                    strokeStyle: earned ? ach.accent : '#94A3B8',
                    lineWidth: 2.0,
                });
                // Status pill top-right
                const stW = isEn ? 74 : 58;
                g.drawPath(tipX + tipW - stW - 12, tipY + 10, roundRectPath(stW, 22, 11), {
                    fillStyle: earned ? '#FEF3C7' : '#F1F5F9',
                    strokeStyle: earned ? ach.accent : '#CBD5E1',
                    lineWidth: 1.2,
                });
                VfxDraw.drawText(
                    g,
                    statusStr,
                    tipX + tipW - stW * 0.5 - 12,
                    tipY + 14,
                    'bold 11.5px PingFang SC',
                    earned ? '#B45309' : '#64748B',
                    'transparent',
                    0
                );
                // Untruncated Title & Full Unlock Condition Description
                VfxDraw.drawText(
                    g,
                    titleStr,
                    tipX + (tipW - stW - 12) * 0.5 + 4,
                    tipY + 13,
                    'bold 15px PingFang SC',
                    earned ? CERAMIC_INK : '#334155',
                    'transparent',
                    0
                );
                VfxDraw.drawText(
                    g,
                    descStr,
                    tipX + tipW * 0.5,
                    tipY + 43,
                    '600 13px PingFang SC',
                    earned ? '#5B4A8A' : '#475569',
                    'transparent',
                    0
                );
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

        this._drawFullBleedDim(g, 0.44 * Math.min(1, this._storyAnim * 2), '#241D4B');

        g.save();
        g.translate(W * 0.5 * (1 - s), H * 0.5 * (1 - s));
        g.scale(s, s);

        const accent = isEpilogue ? '#F59E0B' : ch.accent;
        const cardFillTint = isEpilogue ? '#FFFBEB' : ch.bgTint;
        this._drawCeramicCard(g, STORY_X, STORY_Y, STORY_W, STORY_H, 28, accent);

        // Soft upper pastel watercolor banner wash inside the story card
        VfxDraw.withAlpha(g, 0.72, () => {
            g.drawPath(STORY_X + 6, STORY_Y + 6, roundRectPath(STORY_W - 12, 184, 24), {
                fillStyle: cardFillTint,
            });
        });

        // Floating Header Pill at Top Edge (100% bilingual via OrbitLocale!)
        const L = this._L();
        const headerText = isGrandFinale
            ? L.storyGrandFinaleHeader
            : isEpilogue
              ? L.storyRelicHeader(ch.relicName)
              : ch.name;
        const hdrW = isGrandFinale ? 356 : isEpilogue ? 284 : 248;
        this._drawCeramicCapsule(g, W * 0.5 - hdrW * 0.5, STORY_Y - 20, hdrW, 40, {
            fill: isEpilogue ? '#FEF3C7' : '#FFFFFF',
            alpha: 0.99,
            border: accent,
            borderW: 2.2,
            shadowY: 3.5,
        });
        VfxDraw.drawText(
            g,
            headerText,
            W * 0.5,
            STORY_Y - 9,
            'bold 16.5px PingFang SC',
            isEpilogue ? '#B45309' : ch.accent,
            'transparent',
            0
        );

        // Centered Live Animated 星云小云团 Portrait Medallion
        const medY = STORY_Y + 106;
        const bob = Math.sin(this._time * 3.1) * 4.5;
        VfxDraw.withAlpha(g, 0.22, () => {
            g.drawCircle(W * 0.5, medY, 68, accent);
        });
        g.drawCircle(W * 0.5, medY, 55, '#FFFFFF', accent, 2.4);
        // Sparkling constellation accents around medallion
        const starPts = [
            { dx: -84, dy: -24, r: 8.5 },
            { dx: 86, dy: -18, r: 9.5 },
            { dx: -72, dy: 30, r: 6.2 },
            { dx: 74, dy: 28, r: 7.0 },
        ];
        for (let i = 0; i < starPts.length; i++) {
            const sp = starPts[i];
            const tw = 0.72 + Math.sin(this._time * 3.8 + i * 1.6) * 0.28;
            UiIcons.drawStar(g, W * 0.5 + sp.dx, medY + sp.dy, sp.r * tw, true, CERAMIC_INK, isEpilogue ? '#FACC15' : '#FDE047');
        }
        this._drawStarSproutBuddy(
            g,
            W * 0.5,
            medY + 6 + bob,
            this._buddyRig,
            1.42,
            isEpilogue ? 'victory' : 'excited_preview',
            false
        );

        // Sightline / Mastery Sub-Ribbon accurately reflecting getCampaignPreviewSteps() (1-6 Full, 7-8 Half, 9 Short, 10+ Off!)
        const subY = STORY_Y + 180;
        const sightNote = ch.id === 0 ? L.storySightCh1 : L.storySightHard;
        const subText = isGrandFinale
            ? L.storySubFinale(
                  this._model.getTotalBestStars(),
                  ORBIT_LEVELS.length * 3,
                  this._model.getTotalParCrowns(),
                  ORBIT_LEVELS.length
              )
            : isEpilogue
              ? L.storySubEpilogue(ch.id + 1, ch.relicName)
              : L.storySubPrologue(ch.startIdx + 1, ch.endIdx + 1, ch.relicName, sightNote);
        const subW = isGrandFinale ? 536 : isEpilogue ? 364 : 512;
        this._drawCeramicCapsule(g, W * 0.5 - subW * 0.5, subY, subW, 34, {
            fill: '#FFFFFF',
            alpha: 0.96,
            border: CERAMIC_BORDER,
            borderW: 1.5,
            shadowY: 2,
        });
        VfxDraw.drawText(
            g,
            subText,
            W * 0.5,
            subY + 8.5,
            'bold 14px PingFang SC',
            isEpilogue ? '#B45309' : CERAMIC_INK,
            'transparent',
            0
        );

        // Two Poetic Narrative Lines + R46 Ornamental Divider
        this._drawHeaderDivider(g, W * 0.5, STORY_Y + 228, 390, accent);
        const lines = isEpilogue ? ch.epilogueLines : ch.prologueLines;
        VfxDraw.drawText(g, lines[0], W * 0.5, STORY_Y + 246, 'bold 18px PingFang SC', CERAMIC_INK, 'transparent', 0);
        VfxDraw.drawText(g, lines[1], W * 0.5, STORY_Y + 286, 'bold 16px PingFang SC', '#475569', 'transparent', 0);

        // Round 32: Primary Filled CTA Button (strict visual focal hierarchy!)
        const btnLabel = isGrandFinale ? L.storyBtnEndless : isEpilogue ? L.storyBtnNext : L.storyBtnStart;
        const btn = this._drawCeramicRectBtn(g, {
            x: STORY_BTN_X,
            y: STORY_BTN_Y,
            w: STORY_BTN_W,
            h: STORY_BTN_H,
            r: STORY_BTN_H * 0.5,
            fill: isEpilogue ? '#F59E0B' : '#10B981',
            border: isEpilogue ? '#D97706' : '#059669',
            borderW: 2.2,
            primary: true,
            lipColor: isEpilogue ? '#B45309' : '#047857',
            spring: this._ui.getSpring('story_continue'),
        });
        UiIcons.drawPlay(g, btn.cx - 64, btn.cy, 12.5 * btn.scale, '#FFFFFF', isEpilogue ? '#92400E' : '#047857');
        VfxDraw.drawText(
            g,
            btnLabel,
            btn.cx + 14,
            btn.cy - 10,
            'bold 18.5px PingFang SC',
            '#FFFFFF',
            'transparent',
            0
        );

        g.restore();
    }

    private _drawResultCard(g: Laya.Graphics): void {
        const win = this._model.levelWon;
        const s = easeOutBack(Math.min(1, this._resultAnim * 1.4));
        this._drawFullBleedDim(g, 0.36 * Math.min(1, this._resultAnim * 2), '#2E265B');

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

        const L = this._L();
        const stageLabel = this._getStageLabel();
        if (win) {
            // Round 34: Rotating Sunlit Victory Rays radiating softly behind the 3-Star celebration cluster!
            const rayCx = W * 0.5;
            const rayCy = 244;
            const rayRot = this._time * 0.28;
            VfxDraw.withAlpha(g, 0.2, () => {
                for (let ri = 0; ri < 10; ri++) {
                    const a0 = rayRot + (ri * Math.PI * 2) / 10;
                    const a1 = a0 + 0.16;
                    g.drawPoly(0, 0, [rayCx, rayCy, rayCx + Math.cos(a0) * 114, rayCy + Math.sin(a0) * 70, rayCx + Math.cos(a1) * 114, rayCy + Math.sin(a1) * 70], '#FDE047');
                }
            });

            // Celebratory Header Pill perched cleanly at top of Result Card
            const hdrText = isFinalCampaign
                ? L.winHeaderFinal
                : isChapterBossClear
                  ? L.winHeaderChapter
                  : isEndless && this._activeDiff?.isMasterTrial
                    ? L.winHeaderMaster
                    : isPerfect
                      ? L.winHeaderPerfect
                      : isDaily
                        ? L.winHeaderDaily
                        : L.winHeaderNormal;
            const goldHeader = isFinalCampaign || isChapterBossClear || isPerfect || Boolean(this._activeDiff?.isMasterTrial);
            const hdrW = isFinalCampaign || isChapterBossClear ? 310 : goldHeader ? 256 : 226;
            this._drawCeramicCapsule(g, W * 0.5 - hdrW * 0.5, RES_Y - 19, hdrW, 38, {
                fill: goldHeader ? '#FEF9C3' : '#ECFDF5',
                alpha: 0.98,
                border: goldHeader ? CERAMIC_GOLD : CERAMIC_MINT,
                borderW: 2.0,
                shadowY: 3,
            });
            VfxDraw.drawText(
                g,
                hdrText,
                W * 0.5,
                RES_Y - 9,
                'bold 16px PingFang SC',
                goldHeader ? '#B45309' : '#047857',
                'transparent',
                0
            );

            // Round 34: Ceramic Wax-Seal Style Grade Stamp (S+ / S / A / B) stamped at top-right of card!
            const grade =
                this._lastVictoryGrade ??
                computeOrbitStyleGrade({
                    stars: earned,
                    parEarned: parWon,
                    flightSec: this._runFlightTime,
                    grazes: this._runGrazes,
                    bounces: this._runBounces,
                    warps: this._runWarps,
                    zeroInk: this._model.strokes.length === 0,
                });
            const tStamp = Math.max(0, Math.min(1, (this._resultAnim - 0.72) * 3.8));
            if (tStamp > 0) {
                const stampX = RES_X + RES_W - 52;
                const stampY = RES_Y + 54;
                this._drawWaxSealGrade(g, stampX, stampY, grade, easeOutBack(tStamp) * 1.15);
                // R48: Gentle orbiting gold celebration sparkles around S+ / S wax seal!
                if (tStamp >= 0.9 && (grade.grade === 'S+' || grade.grade === 'S')) {
                    for (let sk = 0; sk < 2; sk++) {
                        const sa = this._time * 2.6 + sk * Math.PI;
                        this._drawStarburst4(g, stampX + Math.cos(sa) * 35, stampY + Math.sin(sa) * 35, 5.2, 1.7, '#FACC15', this._time * 4 + sk);
                    }
                }
            }

            // Sequential Animated 3 PNG Stars
            const thresholds = [0.22, 0.52, 0.82];
            for (let i = 0; i < 3; i++) {
                const sx = W * 0.5 + (i - 1) * 90;
                const sy = 250 - (i === 1 ? 16 : 0);
                const isEarned = i < earned;
                const tStar = Math.max(0, Math.min(1, (this._resultAnim - thresholds[i]) * 4));
                const sc = isEarned ? (tStar > 0 ? easeOutBack(tStar) : 0.35) : 0.9;
                UiIcons.drawStar(g, sx, sy, 34 * sc, isEarned && tStar > 0, CERAMIC_INK, '#FDE047');
            }

            // Inline Stat Row with Smooth Count-Up Animation: Stage | Active Brush + Ink% + PAR Crown | Flight Time
            const countT = easeOutCubic(Math.min(1, this._resultAnim * 1.15));
            const inkPct = Math.round((this._model.getRemainingInk() / Math.max(1, this._model.spec.inkBudget)) * 100 * countT);
            const parTargetPct = Math.round(this._model.getParInkRatio() * 100);
            const rowY = 336;
            if (isDaily) {
                this._drawSunEmblem(g, W * 0.5 - 166, rowY, 10.2, true);
                VfxDraw.drawText(g, L.modeDaily, W * 0.5 - 124, rowY - 10.5, 'bold 19px PingFang SC', '#059669', 'transparent', 0);
            } else {
                VfxDraw.drawText(
                    g,
                    stageLabel,
                    W * 0.5 - 144,
                    rowY - 11,
                    'bold 22px PingFang SC',
                    isEndless ? '#6D28D9' : CERAMIC_INK,
                    'transparent',
                    0
                );
            }
            this._drawActiveBrushIcon(g, W * 0.5 - 60, rowY, 14);
            VfxDraw.drawText(
                g,
                `${inkPct}%`,
                W * 0.5 - 14,
                rowY - 11,
                'bold 22px PingFang SC',
                parWon ? '#D97706' : CERAMIC_INK,
                'transparent',
                0
            );
            if (parWon) {
                const tPar = Math.max(0, Math.min(1, (this._resultAnim - 1.04) * 4.2));
                if (tPar > 0) {
                    const crownSc = easeOutBack(tPar);
                    UiIcons.drawCrown(g, W * 0.5 + 40, rowY, 15 * crownSc, '#F59E0B', CERAMIC_INK);
                } else if (!UiIcons.drawIcon(g, 'crown', W * 0.5 + 40, rowY, 15 * 2.2, 0.22, 0, '#64748B')) {
                    VfxDraw.withAlpha(g, 0.22, () => {
                        UiIcons.drawCrown(g, W * 0.5 + 40, rowY, 14, '#94A3B8', CERAMIC_INK);
                    });
                }
            } else {
                if (!UiIcons.drawIcon(g, 'crown', W * 0.5 + 30, rowY - 1, 13 * 2.2, 0.28, 0, '#64748B')) {
                    VfxDraw.withAlpha(g, 0.28, () => {
                        UiIcons.drawCrown(g, W * 0.5 + 30, rowY - 1, 12, '#94A3B8', CERAMIC_INK);
                    });
                }
                VfxDraw.drawText(g, `≥${parTargetPct}%`, W * 0.5 + 68, rowY - 7, 'bold 13px PingFang SC', CERAMIC_MUTED, 'transparent', 0);
            }
            // Flight duration pill on right (smooth count-up!)
            const flightSec = Math.max(0.1, this._runFlightTime * countT).toFixed(1);
            VfxDraw.withAlpha(g, 0.5, () => {
                g.drawLine(W * 0.5 + 98, rowY - 11, W * 0.5 + 98, rowY + 11, CERAMIC_BORDER, 1.4);
            });
            VfxDraw.drawText(g, `${flightSec}s`, W * 0.5 + 140, rowY - 10, 'bold 18px PingFang SC', CERAMIC_MUTED, 'transparent', 0);

            // Earned Style / Trick Badges Row (up to 3 crisp colorful mini capsules!)
            const badges: { label: string; fill: string; border: string; col: string }[] = [];
            const isEnCard = this._meta.settings.language === 'en';
            if (this._isNewEndlessBest) {
                badges.push({ label: L.badgeNewBest, fill: '#FEF08A', border: CERAMIC_GOLD, col: '#B45309' });
            }
            if (this._model.maxCombo >= 3) {
                badges.push({
                    label: isEnCard ? `COMBO ×${this._model.maxCombo}` : `最高连击 ×${this._model.maxCombo}`,
                    fill: this._model.maxCombo >= 6 ? '#FDF2F8' : '#EEF2FF',
                    border: this._model.maxCombo >= 6 ? '#EC4899' : '#6366F1',
                    col: this._model.maxCombo >= 6 ? '#BE185D' : '#4338CA',
                });
            }
            if (this._model.trickScore >= 300) {
                badges.push({
                    label: isEnCard ? `PTS ${this._model.trickScore}` : `技巧 ${this._model.trickScore}`,
                    fill: '#FFFBEB',
                    border: '#F59E0B',
                    col: '#B45309',
                });
            }
            if (this._model.strokes.length === 0) {
                badges.push({ label: L.badgeZeroInk, fill: '#ECFDF5', border: CERAMIC_MINT, col: '#047857' });
            }
            if (this._runGrazes > 0) {
                badges.push({
                    label: this._runGrazes >= 2 ? `${L.badgeGraze} ×${this._runGrazes}` : L.badgeGraze,
                    fill: '#FFFBEB',
                    border: '#F59E0B',
                    col: '#B45309',
                });
            }
            if (this._runWarps > 0) {
                badges.push({ label: L.badgeWarp, fill: '#F5F3FF', border: '#A855F7', col: '#6D28D9' });
            }
            if (this._runCloudBounces > 0) {
                badges.push({ label: L.badgeCloud, fill: '#FDF2F8', border: '#EC4899', col: '#BE185D' });
            } else if (this._runBounces >= 2) {
                badges.push({ label: `${isEnCard ? 'Bounce' : '弹跳'} ×${this._runBounces}`, fill: '#FDF2F8', border: '#EC4899', col: '#BE185D' });
            }
            if (badges.length === 0 && parWon) {
                badges.push({ label: L.badgeParArtist, fill: '#FEFCE8', border: CERAMIC_GOLD, col: '#B45309' });
            }
            const shownBadges = badges.slice(0, 3);
            if (shownBadges.length > 0) {
                const bw = 118;
                const gap = 12;
                const totalW = shownBadges.length * bw + (shownBadges.length - 1) * gap;
                let bx0 = W * 0.5 - totalW * 0.5;
                const by = 382;
                for (const bg of shownBadges) {
                    this._drawCeramicCapsule(g, bx0, by, bw, 28, {
                        fill: bg.fill,
                        alpha: 0.96,
                        border: bg.border,
                        borderW: 1.5,
                        shadowY: 1.5,
                    });
                    VfxDraw.drawText(g, bg.label, bx0 + bw * 0.5, by + 6, 'bold 13px PingFang SC', bg.col, 'transparent', 0);
                    bx0 += bw + gap;
                }
            }

            // Round 32 + 100x Fun Upgrade: 1 Primary Emerald CTA + Optional Highlight Replay + 2 Calm Secondary Ceramic!
            const hasReplay = this._replayLen >= 4;
            const winPriX = hasReplay ? RES_PRI_X : W * 0.5 - 116;
            const winReplayX = RES_SEC_X;
            const winSecX = hasReplay ? RES_TER_X : W * 0.5 + 16;
            const winGridX = hasReplay ? RES_GRID_X : W * 0.5 + 122;
            const nextLabel = isFinalCampaign ? L.btnFinale : isChapterBossClear ? L.btnEpilogue : isDaily ? L.btnEnterEndless : L.btnNext;

            const primaryBtn = this._drawCeramicCircleBtn(g, {
                cx: winPriX,
                cy: RES_BTN_Y,
                r: RES_PRI_R,
                fill: '#10B981',
                alpha: 0.98,
                border: '#059669',
                borderW: 2.6,
                primary: true,
                lipColor: '#047857',
                breathe: 0.5 + Math.sin(this._time * 4.2) * 0.5,
                spring: this._ui.getSpring('res_primary'),
            });
            // R48: Periodic porcelain diagonal sheen sweep across Victory Primary CTA!
            const vSh = (this._time * 0.45) % 1;
            if (vSh < 0.3) {
                const vt = vSh / 0.3;
                const vx = primaryBtn.cx - 26 + vt * 52;
                VfxDraw.withAlpha(g, Math.sin(vt * Math.PI) * 0.38, () => {
                    g.drawLine(vx - 10, primaryBtn.cy + 24, vx + 10, primaryBtn.cy - 24, '#FFFFFF', 12);
                });
            }
            UiIcons.drawPlay(g, primaryBtn.cx + 3, primaryBtn.cy, 24 * primaryBtn.scale, '#FFFFFF', '#047857');
            VfxDraw.drawText(g, nextLabel, winPriX, RES_BTN_Y + 51, 'bold 15px PingFang SC', '#047857', 'transparent', 0);

            if (hasReplay) {
                const repBtn = this._drawCeramicCircleBtn(g, {
                    cx: winReplayX,
                    cy: RES_BTN_Y,
                    r: RES_SEC_R,
                    fill: '#EEF2FF',
                    border: '#818CF8',
                    borderW: 2.0,
                    spring: this._ui.getSpring('res_replay'),
                });
                UiIcons.drawPlay(g, repBtn.cx + 2, repBtn.cy, 17 * repBtn.scale, '#6366F1', '#4338CA');
                VfxDraw.drawText(g, isEnCard ? 'Replay' : '回放高光', winReplayX, RES_BTN_Y + 43, 'bold 14px PingFang SC', '#4338CA', 'transparent', 0);
            }

            const secBtn = this._drawCeramicCircleBtn(g, {
                cx: winSecX,
                cy: RES_BTN_Y,
                r: RES_SEC_R,
                fill: '#FFFDF9',
                border: CERAMIC_BORDER,
                borderW: 1.8,
                spring: this._ui.getSpring('res_secondary'),
            });
            UiIcons.drawReset(g, secBtn.cx, secBtn.cy, 18.5 * secBtn.scale, CERAMIC_INK);
            VfxDraw.drawText(g, L.btnReplay, winSecX, RES_BTN_Y + 43, 'bold 14px PingFang SC', CERAMIC_MUTED, 'transparent', 0);

            const gridResBtn = this._drawCeramicCircleBtn(g, {
                cx: winGridX,
                cy: RES_BTN_Y,
                r: RES_GRID_R,
                borderW: 1.8,
                spring: this._ui.getSpring('res_grid'),
            });
            UiIcons.drawGrid(g, gridResBtn.cx, gridResBtn.cy, 18.5 * gridResBtn.scale, CERAMIC_INK);
            VfxDraw.drawText(
                g,
                isEndless ? L.btnSaveMenu : L.btnLevels,
                winGridX,
                RES_BTN_Y + 43,
                'bold 14px PingFang SC',
                CERAMIC_MUTED,
                'transparent',
                0
            );
        } else {
            // Contextual Fail Header Pill + Centered Buddy Illustration + Strict Primary CTA Hierarchy!
            const isCrystalFail = this._lastCrashReason !== 'bounds';
            const failTitle = isCrystalFail ? L.failTitleCrystal : L.failTitleBounds;
            const failW = this._meta.settings.language === 'en' ? 260 : 204;
            this._drawCeramicCapsule(g, W * 0.5 - failW * 0.5, RES_Y - 19, failW, 38, {
                fill: '#FFF1F2',
                alpha: 0.98,
                border: CERAMIC_CORAL,
                borderW: 2.0,
                shadowY: 3,
            });
            VfxDraw.drawText(g, failTitle, W * 0.5, RES_Y - 9, 'bold 16px PingFang SC', '#BE123C', 'transparent', 0);

            // Contextual Buddy Avatar Circle (exact centering so Buddy sits right in the middle!)
            const avY = 256;
            g.drawCircle(W * 0.5, avY, 54, isCrystalFail ? '#FFF1F2' : '#F0F9FF', isCrystalFail ? '#FDA4AF' : '#7DD3FC', 2.0);
            if (isCrystalFail) {
                this._drawAmethystCrystalCluster(g, W * 0.5 + 38, avY + 28, 16, 0.35, 0.9, false, false);
            } else {
                VfxDraw.withAlpha(g, 0.85, () => {
                    g.drawCircle(W * 0.5 - 26, avY + 26, 14, '#FFFFFF');
                    g.drawCircle(W * 0.5 + 26, avY + 24, 13, '#FFFFFF');
                    g.drawCircle(W * 0.5, avY + 30, 15, '#FFFFFF');
                });
            }
            this._drawStarSproutBuddy(g, W * 0.5, avY + 5, this._buddyRig, 1.24, isCrystalFail ? 'dizzy' : 'panic', false);
            if (isCrystalFail) {
                for (let k = 0; k < 2; k++) {
                    const a = this._time * 4.2 + k * Math.PI;
                    this._drawMiniStarPoly(g, W * 0.5 + Math.cos(a) * 22, avY - 34 + Math.sin(a) * 6, 6.5, this._time * 5, '#FDE047');
                }
            }

            // Stage Tag + Collected Stars Summary + Encouraging Hint
            const picked = this._model.getCollectedStarCount();
            if (isDaily) {
                this._drawSunEmblem(g, W * 0.5 - 78, 344, 10, false);
                VfxDraw.drawText(g, `${L.modeDaily} · ★ ${picked}/3`, W * 0.5 + 10, 333, 'bold 20px PingFang SC', CERAMIC_CORAL, 'transparent', 0);
            } else {
                VfxDraw.drawText(g, `${stageLabel} · ★ ${picked}/3`, W * 0.5, 333, 'bold 22px PingFang SC', CERAMIC_CORAL, 'transparent', 0);
            }
            // R49: Contextual encouraging 1-line tactical coaching tip on Fail Card!
            const isEnFail = this._meta.settings.language === 'en';
            const coachTip = isCrystalFail
                ? isEnFail
                    ? 'Tip: Bounce pad arcs over crystals, or tap ⚡Hop to dodge!'
                    : '小贴士：用粉红弹垫越过尖晶，或飞行中点 ⚡微跃 闪避！'
                : isEnFail
                  ? 'Tip: Draw a catch bridge below the drop — tap outside to edit!'
                  : '小贴士：在坠落点下方画桥接住小云团，点空白处快速微调！';
            this._drawHeaderDivider(g, W * 0.5, 368, 340, '#FECDD3');
            VfxDraw.drawText(
                g,
                coachTip,
                W * 0.5,
                384,
                'bold 14.5px PingFang SC',
                CERAMIC_MUTED,
                'transparent',
                0
            );

            // Round 32: 4 Clean Fail Action Buttons — 1 Primary Filled Sky CTA + 3 Calm Secondary Ceramic!
            const primaryBtn = this._drawCeramicCircleBtn(g, {
                cx: RES_PRI_X,
                cy: RES_BTN_Y,
                r: RES_PRI_R,
                fill: '#0EA5E9',
                alpha: 0.98,
                border: '#0284C7',
                borderW: 2.6,
                primary: true,
                lipColor: '#0369A1',
                spring: this._ui.getSpring('res_primary'),
            });
            UiIcons.drawReset(g, primaryBtn.cx, primaryBtn.cy, 23 * primaryBtn.scale, '#FFFFFF');
            VfxDraw.drawText(g, L.btnMicroEdit, RES_PRI_X, RES_BTN_Y + 51, 'bold 15px PingFang SC', '#0369A1', 'transparent', 0);

            const canUndoFail = this._model.canUndo();
            const undoBtn = this._drawCeramicCircleBtn(g, {
                cx: RES_SEC_X,
                cy: RES_BTN_Y,
                r: RES_SEC_R,
                fill: '#FFFDF9',
                border: CERAMIC_BORDER,
                borderW: 1.8,
                disabled: !canUndoFail,
                spring: this._ui.getSpring('res_undo'),
            });
            UiIcons.drawUndo(g, undoBtn.cx, undoBtn.cy, 18.5 * undoBtn.scale, '#6366F1');
            VfxDraw.drawText(g, L.btnUndoKey, RES_SEC_X, RES_BTN_Y + 43, 'bold 14px PingFang SC', CERAMIC_MUTED, 'transparent', 0);

            const clearBtn = this._drawCeramicCircleBtn(g, {
                cx: RES_TER_X,
                cy: RES_BTN_Y,
                r: RES_TER_R,
                fill: '#FFFDF9',
                border: '#FECDD3',
                borderW: 1.8,
                spring: this._ui.getSpring('res_secondary'),
            });
            UiIcons.drawTrash(g, clearBtn.cx, clearBtn.cy, 18.5 * clearBtn.scale, CERAMIC_CORAL);
            VfxDraw.drawText(g, L.btnClearKey, RES_TER_X, RES_BTN_Y + 43, 'bold 14px PingFang SC', CERAMIC_MUTED, 'transparent', 0);

            const gridResBtn = this._drawCeramicCircleBtn(g, {
                cx: RES_GRID_X,
                cy: RES_BTN_Y,
                r: RES_GRID_R,
                borderW: 1.8,
                spring: this._ui.getSpring('res_grid'),
            });
            UiIcons.drawGrid(g, gridResBtn.cx, gridResBtn.cy, 18.5 * gridResBtn.scale, CERAMIC_INK);
            VfxDraw.drawText(g, L.btnLevels, RES_GRID_X, RES_BTN_Y + 43, 'bold 14px PingFang SC', CERAMIC_MUTED, 'transparent', 0);
        }

        g.restore();

        if (win) {
            const hasReplay = this._replayLen >= 4;
            const winPriX = hasReplay ? RES_PRI_X : W * 0.5 - 116;
            const winSecX = hasReplay ? RES_TER_X : W * 0.5 + 16;
            const winGridX = hasReplay ? RES_GRID_X : W * 0.5 + 122;
            const nextTip = isFinalCampaign || isDaily ? L.btnEnterEndless : L.btnNext;
            if (this._ui.hoverId === 'res_primary') this._drawCeramicTooltip(g, winPriX, RES_BTN_Y - RES_PRI_R - 4, nextTip, false);
            if (this._ui.hoverId === 'res_replay') this._drawCeramicTooltip(g, RES_SEC_X, RES_BTN_Y - RES_SEC_R - 4, this._meta.settings.language === 'en' ? 'Highlight Replay' : '回放高光', false);
            if (this._ui.hoverId === 'res_secondary') this._drawCeramicTooltip(g, winSecX, RES_BTN_Y - RES_SEC_R - 4, L.btnReplay, false);
            if (this._ui.hoverId === 'res_grid') this._drawCeramicTooltip(g, winGridX, RES_BTN_Y - RES_GRID_R - 4, L.btnLevels, false);
        } else {
            if (this._ui.hoverId === 'res_primary') this._drawCeramicTooltip(g, RES_PRI_X, RES_BTN_Y - RES_PRI_R - 4, `${L.btnMicroEdit} [Space]`, false);
            if (this._ui.hoverId === 'res_undo') this._drawCeramicTooltip(g, RES_SEC_X, RES_BTN_Y - RES_SEC_R - 4, L.btnUndoKey, false);
            if (this._ui.hoverId === 'res_secondary') this._drawCeramicTooltip(g, RES_TER_X, RES_BTN_Y - RES_TER_R - 4, L.btnClearKey, false);
            if (this._ui.hoverId === 'res_grid') this._drawCeramicTooltip(g, RES_GRID_X, RES_BTN_Y - RES_GRID_R - 4, L.btnLevels, false);
        }
    }

    /** Round 37: Non-blocking Frosted-Gold Achievement Unlock Corner Banner (slides cleanly at top-right below HUD!). */
    private _drawAchievementBanner(g: Laya.Graphics): void {
        const b = this._achBanner;
        if (!b || b.life <= 0) return;
        const L = this._L();
        const isEn = this._meta.settings.language === 'en';
        const age = b.maxLife - b.life;
        const inT = easeOutBack(Math.min(1, age / 0.3));
        const outT = Math.min(1, b.life / 0.35);
        const bw = 304;
        const bh = 62;
        const vb = this._vp.virtualBounds;
        const targetX = Math.min(this._hud.hudRight - bw, vb.maxX - bw - 18);
        const offRight = Math.max(150, vb.maxX - targetX + 24);
        const x = targetX + (1 - inT) * offRight + (1 - outT) * offRight;
        const y = this._hud.topY + this._hud.topLeftH + 10;

        VfxDraw.withAlpha(g, Math.min(1, age / 0.16, outT), () => {
            this._drawCeramicCapsule(g, x, y, bw, bh, {
                fill: '#FFFDF2',
                alpha: 0.97,
                border: '#F59E0B',
                borderW: 2.2,
                shadowY: 3.5,
            });
            // R45: Gentle diagonal golden sheen gliding across Achievement Banner!
            const achSh = (this._time * 0.5) % 1;
            if (achSh < 0.35) {
                const at = achSh / 0.35;
                const ax = x + 38 + at * (bw - 76);
                VfxDraw.withAlpha(g, Math.sin(at * Math.PI) * 0.34, () => {
                    g.drawLine(ax - 12, y + bh - 6, ax + 12, y + 6, '#FFFFFF', 13);
                });
            }
            const icx = x + 34;
            const icy = y + bh * 0.5;
            g.drawCircle(icx, icy, 20, '#FEF08A', '#F59E0B', 1.8);
            UiIcons.drawCrown(g, icx, icy, 10.5, '#F59E0B', CERAMIC_INK);
            this._drawStarburst4(g, icx + 15, icy - 14, 5.6, 1.9, '#FACC15', this._time * 3);
            VfxDraw.drawText(g, L.achievementUnlocked, x + 168, y + 11, 'bold 12px PingFang SC', '#D97706', 'transparent', 0);
            VfxDraw.drawText(
                g,
                isEn ? b.spec.nameEn : b.spec.nameZh,
                x + 168,
                y + 31,
                'bold 15.5px PingFang SC',
                CERAMIC_INK,
                'transparent',
                0
            );
        });
    }

    /** Round 39 + Mobile 100-Round Polish: Commercial Frosted-Ceramic Settings Modal (Thumb-Friendly Controls + Direct Tap-to-Seek Sliders!). */
    private _drawSettingsModal(g: Laya.Graphics): void {
        const L = this._L();
        const s = easeOutBack(Math.min(1, this._settingsAnim));
        this._drawFullBleedDim(g, 0.4 * Math.min(1, this._settingsAnim * 2), '#2E265B');

        g.save();
        g.translate(W * 0.5 * (1 - s), H * 0.5 * (1 - s));
        g.scale(s, s);

        this._drawCeramicCard(g, SET_X, SET_Y, SET_W, SET_H, 26, '#C4B5FD');

        // Header Pill + Close Button
        this._drawCeramicCapsule(g, W * 0.5 - 140, SET_Y - 21, 280, 42, {
            fill: '#FFFDF9',
            alpha: 0.99,
            border: '#8B5CF6',
            borderW: 2.2,
            shadowY: 3.5,
        });
        VfxDraw.drawText(g, L.settingsTitle, W * 0.5, SET_Y - 10, 'bold 18.5px PingFang SC', '#5B21B6', 'transparent', 0);

        const closeBtn = this._drawCeramicCircleBtn(g, {
            cx: SET_CLOSE_X,
            cy: SET_CLOSE_Y,
            r: SET_CLOSE_R,
            fill: '#FFF1F2',
            border: CERAMIC_CORAL,
            spring: this._ui.getSpring('set_close'),
        });
        UiIcons.drawClose(g, closeBtn.cx, closeBtn.cy, 12 * closeBtn.scale, CERAMIC_CORAL);

        const drawRowBg = (rowIdx: number, label: string) => {
            const ry = SET_ROW_Y0 + rowIdx * SET_ROW_STEP;
            VfxDraw.withAlpha(g, 0.78, () => {
                g.drawPath(SET_ROW_X, ry, roundRectPath(SET_ROW_W, 52, 17), {
                    fillStyle: rowIdx % 2 === 0 ? '#F8F6FF' : '#FFFDF9',
                    strokeStyle: '#E5DEFA',
                    lineWidth: 1.2,
                });
            });
            VfxDraw.drawText(g, label, SET_ROW_X + 20, ry + 16.5, 'bold 17.5px PingFang SC', CERAMIC_INK, 'transparent', 0, 'left');
            return ry;
        };

        const drawVolRow = (rowIdx: number, label: string, val: number, idPrefix: string, barCol: string) => {
            const ry = drawRowBg(rowIdx, label);
            const cy = ry + 26;
            const dnX = SET_ROW_X + SET_ROW_W - 236;
            const upX = SET_ROW_X + SET_ROW_W - 26;
            const dnBtn = this._drawCeramicCircleBtn(g, { cx: dnX, cy, r: 21, spring: this._ui.getSpring(`${idPrefix}_dn`) });
            VfxDraw.drawText(g, '−', dnBtn.cx, dnBtn.cy - 11.5, 'bold 22px PingFang SC', CERAMIC_INK, 'transparent', 0);
            const upBtn = this._drawCeramicCircleBtn(g, { cx: upX, cy, r: 21, spring: this._ui.getSpring(`${idPrefix}_up`) });
            VfxDraw.drawText(g, '+', upBtn.cx, upBtn.cy - 11.5, 'bold 22px PingFang SC', CERAMIC_INK, 'transparent', 0);

            const barX = dnX + 28;
            const barW = upX - dnX - 56;
            g.drawPath(barX, cy - 7, roundRectPath(barW, 14, 7), { fillStyle: '#EDE9FE' }, { strokeStyle: CERAMIC_BORDER, lineWidth: 1.2 });
            if (val > 0.01) {
                g.drawPath(barX, cy - 7, roundRectPath(Math.max(12, barW * val), 14, 7), { fillStyle: barCol });
            }
            // Crisp tactile ceramic slider thumb knob!
            const knobX = barX + Math.max(7, Math.min(barW - 7, barW * val));
            g.drawCircle(knobX, cy, 10, '#FFFFFF', barCol, 2.4);
            VfxDraw.drawText(g, `${Math.round(val * 100)}%`, (dnX + upX) * 0.5, cy - 23, 'bold 12.5px PingFang SC', CERAMIC_MUTED, 'transparent', 0);
        };

        // Row 0: BGM Volume | Row 1: SFX Volume
        drawVolRow(0, L.settingsBgm, this._meta.settings.bgmVolume, 'set_bgm', '#8B5CF6');
        drawVolRow(1, L.settingsSfx, this._meta.settings.sfxVolume, 'set_sfx', '#10B981');

        // Row 2: Screen Shake Toggle (sliding pill knob!)
        const r2y = drawRowBg(2, L.settingsShake);
        const shakeOn = this._meta.settings.screenShake;
        const shBtn = this._drawCeramicRectBtn(g, {
            x: SET_ROW_X + SET_ROW_W - 152,
            y: r2y + 4,
            w: 148,
            h: 44,
            r: 22,
            fill: shakeOn ? '#10B981' : '#F1F5F9',
            border: shakeOn ? '#059669' : '#CBD5E1',
            primary: shakeOn,
            lipColor: '#047857',
            spring: this._ui.getSpring('set_shake'),
        });
        g.drawCircle(shakeOn ? shBtn.x + shBtn.w - 22 : shBtn.x + 22, shBtn.cy, 13.5 * shBtn.scale, '#FFFFFF', shakeOn ? '#059669' : '#CBD5E1', 1.5);
        VfxDraw.drawText(g, shakeOn ? L.settingsOn : L.settingsOff, shBtn.cx + (shakeOn ? -11 : 11), shBtn.cy - 9, 'bold 16px PingFang SC', shakeOn ? '#FFFFFF' : '#64748B', 'transparent', 0);

        // Row 3: Haptics Toggle (sliding pill knob!)
        const r3y = drawRowBg(3, L.settingsHaptics);
        const hapOn = this._meta.settings.haptics;
        const hapBtn = this._drawCeramicRectBtn(g, {
            x: SET_ROW_X + SET_ROW_W - 152,
            y: r3y + 4,
            w: 148,
            h: 44,
            r: 22,
            fill: hapOn ? '#10B981' : '#F1F5F9',
            border: hapOn ? '#059669' : '#CBD5E1',
            primary: hapOn,
            lipColor: '#047857',
            spring: this._ui.getSpring('set_haptics'),
        });
        g.drawCircle(hapOn ? hapBtn.x + hapBtn.w - 22 : hapBtn.x + 22, hapBtn.cy, 13.5 * hapBtn.scale, '#FFFFFF', hapOn ? '#059669' : '#CBD5E1', 1.5);
        VfxDraw.drawText(g, hapOn ? L.settingsOn : L.settingsOff, hapBtn.cx + (hapOn ? -11 : 11), hapBtn.cy - 9, 'bold 16px PingFang SC', hapOn ? '#FFFFFF' : '#64748B', 'transparent', 0);

        // Row 4: Quality Mode (Auto / High / Med / Low)
        const r4y = drawRowBg(4, L.settingsQuality);
        const qLabels = [L.qualityAuto, L.qualityHigh, L.qualityMedium, L.qualityLow];
        for (let q = 0; q < 4; q++) {
            const qx = SET_ROW_X + SET_ROW_W - 304 + q * 77;
            const active = this._meta.settings.quality === QUALITY_ORDER[q];
            const qBtn = this._drawCeramicRectBtn(g, {
                x: qx,
                y: r4y + 4,
                w: 72,
                h: 44,
                r: 17,
                fill: active ? '#8B5CF6' : '#FFFDF9',
                border: active ? '#6D28D9' : CERAMIC_BORDER,
                primary: active,
                lipColor: '#5B21B6',
                spring: this._ui.getSpring(`set_qual_${q}`),
            });
            VfxDraw.drawText(g, qLabels[q], qBtn.cx, qBtn.cy - 8.5, 'bold 15px PingFang SC', active ? '#FFFFFF' : CERAMIC_MUTED, 'transparent', 0);
        }

        // Row 5: Language (中文 / English)
        const r5y = drawRowBg(5, L.settingsLanguage);
        const isZh = this._meta.settings.language === 'zh';
        const zhBtn = this._drawCeramicRectBtn(g, {
            x: SET_ROW_X + SET_ROW_W - 236,
            y: r5y + 4,
            w: 112,
            h: 44,
            r: 22,
            fill: isZh ? '#F59E0B' : '#FFFDF9',
            border: isZh ? '#D97706' : CERAMIC_BORDER,
            primary: isZh,
            lipColor: '#B45309',
            spring: this._ui.getSpring('set_lang_zh'),
        });
        VfxDraw.drawText(g, '中文', zhBtn.cx, zhBtn.cy - 9, 'bold 16px PingFang SC', isZh ? '#FFFFFF' : CERAMIC_MUTED, 'transparent', 0);

        const enBtn = this._drawCeramicRectBtn(g, {
            x: SET_ROW_X + SET_ROW_W - 116,
            y: r5y + 4,
            w: 112,
            h: 44,
            r: 22,
            fill: !isZh ? '#F59E0B' : '#FFFDF9',
            border: !isZh ? '#D97706' : CERAMIC_BORDER,
            primary: !isZh,
            lipColor: '#B45309',
            spring: this._ui.getSpring('set_lang_en'),
        });
        VfxDraw.drawText(g, 'English', enBtn.cx, enBtn.cy - 9, 'bold 16px PingFang SC', !isZh ? '#FFFFFF' : CERAMIC_MUTED, 'transparent', 0);

        // Bottom: 2-Click Confirmed Reset Save Button
        const confirming = this._resetConfirmTimer > 0;
        const rstBtn = this._drawCeramicRectBtn(g, {
            x: SET_RESET_X,
            y: SET_RESET_Y,
            w: SET_RESET_W,
            h: SET_RESET_H,
            r: 25,
            fill: confirming ? '#E11D48' : '#FFF1F2',
            border: confirming ? '#BE123C' : '#FDA4AF',
            primary: confirming,
            lipColor: '#9F1239',
            spring: this._ui.getSpring('set_reset'),
        });
        VfxDraw.drawText(
            g,
            confirming ? L.settingsResetConfirm : L.settingsReset,
            rstBtn.cx,
            rstBtn.cy - 9,
            'bold 16px PingFang SC',
            confirming ? '#FFFFFF' : '#BE123C',
            'transparent',
            0
        );

        g.restore();
    }
}
