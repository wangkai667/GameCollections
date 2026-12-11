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
    BoulderState,
    BubbleLift,
    computeBoostSlopeEfficiency,
    CrystalHazard,
    findSculptTargetForBrush,
    getCrystalPos,
    getCrystalPosInto,
    GravityFlipRing,
    GravityPlanet,
    INK_COLORS,
    INK_COST_MULT,
    InkKind,
    InkStroke,
    NoDrawZone,
    ORBIT_BALL_RADIUS,
    ORBIT_CHAPTERS,
    ORBIT_FIXED_DT,
    ORBIT_LEVELS,
    OrbitLevelSpec,
    ORBIT_MAX_FRAME_DT,
    getOrbitChapterForLevel,
    PhysicsSeesaw,
    PinballBumper,
    PlatformBlock,
    pointToSegmentDistance,
    PreviewData,
    PrismSplitter,
    RainbowOrbitAudio,
    RainbowOrbitModel,
    RollingBoulder,
    SeesawState,
    StarBomb,
    StarCannon,
    StarSpinner,
    SwitchGate,
    TwinBuddyState,
    Vec2,
    WindZone,
    WormholePair,
} from './RainbowOrbitModel';
import {
    decodeStrokesBlueprint,
    decodeWorkshopLevel,
    encodeStrokesBlueprint,
    encodeWorkshopLevel,
} from './OrbitBlueprintCodec';
import {
    computeOrbitDifficulty,
    DailySeedInfo,
    generateSolvedOrbitLevel,
    getCampaignHintStroke,
    getCampaignHintStrokes,
    getOrbitArchetypeLabel,
    getTodayDailySeed,
    OrbitDifficultyProfile,
} from './OrbitLevelGenerator';
import { BUDDY_CAPE_NODES, BUDDY_HAT_NODES, BUDDY_RIM_COUNT, BuddyEmotion, BuddyRig } from './BuddyRig';
import { ORBIT_AD_CONFIG, OrbitAdManager } from './OrbitAdManager';
import {
    BUDDY_THEMES,
    BuddyThemeId,
    BuddyThemeSpec,
    computeOfflineInkPercentile,
    computeOrbitStyleGrade,
    EffectiveQuality,
    getBuddyTheme,
    isBuddyThemeUnlocked,
    OfflineCustomLevelSlot,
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
const SCULPT_END_HIT_TOUCH_PX = 20;
const SCULPT_END_HIT_MOUSE_PX = 15;
const SCULPT_MID_HIT_TOUCH_PX = 14;
const SCULPT_MID_HIT_MOUSE_PX = 10;
const SNAP_SAME_BRUSH_TOUCH_PX = 24;
const SNAP_SAME_BRUSH_MOUSE_PX = 20;
const SNAP_CROSS_BRUSH_TOUCH_PX = 16;
const SNAP_CROSS_BRUSH_MOUSE_PX = 13;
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
const DOCK_PILL_X = 189;
const DOCK_PILL_Y = DOCK_CY - DOCK_PILL_H * 0.5;
const DOCK_BTN_X0 = DOCK_PILL_X + 54;

const PLAY_BTN_X = 955;
const PLAY_BTN_Y = DOCK_CY;
const PLAY_BTN_R = 50;
const SPEED_BTN_X = 1056;
const SPEED_BTN_Y = DOCK_CY;
const SPEED_BTN_R = 35;
const HERO_BUDDY_VISUAL_SCALE = 1.24;

// Compact Stalled Prompt Pill (lifted cleanly above enlarged dock!)
const STALL_PILL_W = 148;
const STALL_PILL_H = 48;
const STALL_PILL_X = W * 0.5 - STALL_PILL_W * 0.5;
const STALL_PILL_Y = DOCK_PILL_Y - 62;

// Level Select, Endless Hub & Wardrobe/Achievements Modal (Flagship Mobile-Enlarged Proportions!)
// Mobile-First Enlarged 4-Tab Journey Menu Geometry (1120x636 fills phone safe-area with >=10pt real phone typography!)
const MENU_W = 1120;
const MENU_H = 636;
const MENU_X = W * 0.5 - MENU_W * 0.5;
const MENU_Y = 42;
const MENU_ENDLESS_X = MENU_X + 24;
const MENU_ENDLESS_Y = MENU_Y + 12;
const MENU_ENDLESS_W = 148;
const MENU_ENDLESS_H = 56;
const MENU_CAMP_TAB_X = MENU_ENDLESS_X + MENU_ENDLESS_W + 12;
const MENU_CAMP_TAB_Y = MENU_ENDLESS_Y;
const MENU_CAMP_TAB_W = 148;
const MENU_CAMP_TAB_H = 56;
const MENU_WARD_TAB_X = MENU_CAMP_TAB_X + MENU_CAMP_TAB_W + 12;
const MENU_WARD_TAB_Y = MENU_ENDLESS_Y;
const MENU_WARD_TAB_W = 148;
const MENU_WARD_TAB_H = 56;
const MENU_REC_TAB_X = MENU_WARD_TAB_X + MENU_WARD_TAB_W + 12;
const MENU_REC_TAB_Y = MENU_ENDLESS_Y;
const MENU_REC_TAB_W = 148;
const MENU_REC_TAB_H = 56;
const MENU_CLOSE_X = MENU_X + MENU_W - 44;
const MENU_CLOSE_Y = MENU_Y + 40;
const MENU_CLOSE_R = 28;
const MENU_DAILY_W = 148;
const MENU_DAILY_H = 54;
const MENU_DAILY_X = MENU_CLOSE_X - MENU_CLOSE_R - 16 - MENU_DAILY_W;
const MENU_DAILY_Y = MENU_Y + 13;

type WorkshopToolId = 'start' | 'goal' | 'attract' | 'repel' | 'star' | 'crystal' | 'platform' | 'seesaw' | 'boulder' | 'erase';
interface MutableWorkshopSpec {
    id: number;
    name: string;
    hint: string;
    ballStart: Vec2;
    inkBudget: number;
    parInkRatio: number;
    planets: GravityPlanet[];
    stars: Vec2[];
    crystals: CrystalHazard[];
    platforms: PlatformBlock[];
    seesaws: PhysicsSeesaw[];
    boulders: RollingBoulder[];
}
const WS_TOOLS: readonly { id: WorkshopToolId; labelZh: string; labelEn: string; accent: string }[] = [
    { id: 'start', labelZh: '起点', labelEn: 'Start', accent: '#6366F1' },
    { id: 'goal', labelZh: '太阳', labelEn: 'Goal', accent: '#F59E0B' },
    { id: 'attract', labelZh: '引力', labelEn: 'Pull', accent: '#0EA5E9' },
    { id: 'repel', labelZh: '斥力', labelEn: 'Push', accent: '#F43F5E' },
    { id: 'star', labelZh: '星星', labelEn: 'Star', accent: '#EAB308' },
    { id: 'crystal', labelZh: '水晶', labelEn: 'Gem', accent: '#9333EA' },
    { id: 'platform', labelZh: '木台', labelEn: 'Plat', accent: '#8B5CF6' },
    { id: 'seesaw', labelZh: '跷板', labelEn: 'Lever', accent: '#D97706' },
    { id: 'boulder', labelZh: '滚石', labelEn: 'Rock', accent: '#64748B' },
    { id: 'erase', labelZh: '删除', labelEn: 'Del', accent: '#EF4444' },
];

// Wardrobe Live Dressing Stage (Left) + Spacious 2x2 Theme Picker (Right)
const WARD_STAGE_X = MENU_X + 28;
const WARD_STAGE_Y = MENU_Y + 86;
const WARD_STAGE_W = 424;
const WARD_STAGE_H = 524;
const WARD_GRID_X0 = WARD_STAGE_X + WARD_STAGE_W + 22;
const WARD_GRID_Y0 = WARD_STAGE_Y;
const WARD_CARD_W = 298;
const WARD_CARD_H = 250;
const WARD_CARD_GAP = 22;

// Mobile-First 2-Column Tactile Settings Modal (Generous 48pt+ phone touch cards!)
const SET_W = 860;
const SET_H = 584;
const SET_X = W * 0.5 - SET_W * 0.5;
const SET_Y = H * 0.5 - SET_H * 0.5;
const SET_CLOSE_X = SET_X + SET_W - 44;
const SET_CLOSE_Y = SET_Y + 40;
const SET_CLOSE_R = 27;
const SET_COL_GAP = 24;
const SET_PAD_X = 32;
const SET_CARD_W = (SET_W - SET_PAD_X * 2 - SET_COL_GAP) * 0.5;
const SET_L_X = SET_X + SET_PAD_X;
const SET_R_X = SET_L_X + SET_CARD_W + SET_COL_GAP;
const SET_ROW0_Y = SET_Y + 88;
const SET_ROW0_H = 122;
const SET_ROW1_Y = SET_ROW0_Y + SET_ROW0_H + 18;
const SET_ROW1_H = 96;
const SET_ROW2_Y = SET_ROW1_Y + SET_ROW1_H + 18;
const SET_ROW2_H = 114;
const SET_RESET_W = 296;
const SET_RESET_H = 56;
const SET_RESET_X = W * 0.5 - SET_RESET_W * 0.5;
const SET_RESET_Y = SET_Y + SET_H - 74;
const QUALITY_ORDER: readonly QualitySetting[] = ['auto', 'high', 'medium', 'low'];

// Mobile-First Endless Hub Layout (2 Clean Zones: Big Buddy Hero Stage + 1-Row 4-Medallion Fast Travel)
const HUB_HERO_X = MENU_X + 28;
const HUB_HERO_Y = MENU_Y + 86;
const HUB_HERO_W = MENU_W - 56;
const HUB_HERO_H = 256;
const HUB_CTA_X = HUB_HERO_X + 258;
const HUB_CTA_Y = HUB_HERO_Y + 158;
const HUB_CTA_W = 356;
const HUB_CTA_H = 72;
const HUB_UTIL_Y = HUB_HERO_Y + 172;
const HUB_UTIL_H = 50;
const HUB_NEWRUN_W = 144;
const HUB_EXIT_W = 128;
const HUB_EXIT_X = HUB_HERO_X + HUB_HERO_W - 24 - HUB_EXIT_W;
const HUB_NEWRUN_X = HUB_EXIT_X - 14 - HUB_NEWRUN_W;
const HUB_ROAD_X = HUB_HERO_X;
const HUB_ROAD_Y = HUB_HERO_Y + HUB_HERO_H + 18;
const HUB_ROAD_W = HUB_HERO_W;
const HUB_ROAD_H = MENU_Y + MENU_H - 22 - HUB_ROAD_Y;
const HUB_MILESTONES: readonly { stage: number; title: string; titleEn: string; sub: string; subEn: string }[] = [
    { stage: 1, title: '新手启程', titleEn: 'Start', sub: '完整辅助', subEn: 'Full Guide' },
    { stage: 4, title: '视野收束', titleEn: 'Short', sub: '短程辅助', subEn: 'Short Guide' },
    { stage: 6, title: '硬核门槛', titleEn: 'Hard', sub: '无辅·禁画', subEn: 'No Guide' },
    { stage: 10, title: '进阶试炼', titleEn: 'Trial', sub: 'T4 禁救场', subEn: 'T4 Trial' },
    { stage: 15, title: '星渊试炼', titleEn: 'Abyss', sub: 'T4 巡逻', subEn: 'T4 Abyss' },
    { stage: 20, title: '宗师之路', titleEn: 'Master', sub: 'T5 精墨', subEn: 'T5 Master' },
    { stage: 30, title: '银河深空', titleEn: 'Galaxy', sub: '全机关', subEn: 'All Toys' },
    { stage: 50, title: '终极星穹', titleEn: 'Vault', sub: '传奇无尽', subEn: 'Legend' },
];

// Spacious Single-Bar Chapter Switcher (Replaces 8 Tiny Cramped Chapter Tabs!)
const MENU_CH_BAR_Y = MENU_Y + 86;
const MENU_CH_BAR_H = 66;
const MENU_CH_ARROW_R = 29;
const MENU_CH_PREV_X = MENU_X + 62;
const MENU_CH_NEXT_X = MENU_X + MENU_W - 62;
const MENU_CH_CY = MENU_CH_BAR_Y + MENU_CH_BAR_H * 0.5;
const MENU_STORY_BTN_W = 104;
const MENU_STORY_BTN_H = 44;
const MENU_STORY_BTN_X = MENU_CH_NEXT_X - MENU_CH_ARROW_R - 22 - MENU_STORY_BTN_W;
const MENU_STORY_BTN_Y = MENU_CH_CY - MENU_STORY_BTN_H * 0.5;

// HUGE 4x3 = 12 Stage Cards per Chapter (+35% larger area & 30px numbers!)
const MENU_COLS = 4;
const MENU_CARD_W = 248;
const MENU_CARD_H = 132;
const MENU_CARD_GAP_X = 18;
const MENU_CARD_GAP_Y = 16;
const MENU_GRID_X0 = W * 0.5 - (MENU_COLS * MENU_CARD_W + (MENU_COLS - 1) * MENU_CARD_GAP_X) * 0.5;
const MENU_GRID_Y0 = MENU_Y + 178;

// Enlarged Chapter Story Prologue / Epilogue Card (760x504 for comfortable mobile reading!)
const STORY_W = 760;
const STORY_H = 504;
const STORY_X = W * 0.5 - STORY_W * 0.5;
const STORY_Y = H * 0.5 - STORY_H * 0.5;
const STORY_BTN_W = 276;
const STORY_BTN_H = 62;
const STORY_BTN_X = W * 0.5 - STORY_BTN_W * 0.5;
const STORY_BTN_Y = STORY_Y + STORY_H - 82;

// Enlarged Result Modal (680x504 — Big Stars, Big Buddy, Big Touch Targets!)
const RES_W = 680;
const RES_H = 504;
const RES_X = W * 0.5 - RES_W * 0.5;
const RES_Y = 106;
const RES_BTN_Y = 502;
const RES_PRI_X = W * 0.5 - 186;
const RES_PRI_R = 50;
const RES_SEC_X = W * 0.5 - 38;
const RES_SEC_R = 40;
const RES_TER_X = W * 0.5 + 82;
const RES_TER_R = 40;
const RES_GRID_X = W * 0.5 + 202;
const RES_GRID_R = 40;

/**
 * Airy Cloud-Puzzle Physics Game 《彩虹引力画线》:
 * - Minimalist ceramic frosted-white HUD, studio PNG icon atlas (`UiIconAtlas`), and distraction-free sky canvas
 * - Chaikin-smoothed tactile material inks, live trajectory prediction, wormholes, wind corridors & diamond switch gates
 */
export class RainbowOrbitGameEntry extends BaseGameEntry {
    private _vp!: StageViewport;
    private _skyBgLayer!: Laya.Sprite;
    private _skyLayer!: Laya.Sprite;
    private _worldLayer!: Laya.Sprite;
    private _layer!: Laya.Sprite;
    private readonly _model = new RainbowOrbitModel();
    private readonly _sfx = new RainbowOrbitAudio();
    private readonly _ui = new UiFeedbackState();
    private readonly _uiSfx = new UiMicroAudio();
    private readonly _buddyRig = new BuddyRig();
    private readonly _meta = new OrbitMetaStore();
    private readonly _qualityGuard = new OrbitQualityGuard();
    private _adPausedMuteBefore = false;
    private readonly _ads: OrbitAdManager = new OrbitAdManager(ORBIT_AD_CONFIG, {
        onPauseAudio: () => {
            this._adPausedMuteBefore = this._sfx.muted;
            this._sfx.muted = true;
            this._uiSfx.muted = true;
            this._sfx.setBgmState('muted');
        },
        onResumeAudio: () => {
            this._sfx.muted = this._adPausedMuteBefore;
            this._uiSfx.muted = this._adPausedMuteBefore;
            if (!this._sfx.muted) {
                this._unlockAudio();
            }
        },
    });
    private _effectiveQuality: EffectiveQuality = 'high';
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
        ruleX: TIER_BADGE_X,
        ruleY: TIER_BADGE_Y,
        ruleW: 0,
        ruleH: TIER_BADGE_H,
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
    private _parCrossPulse = 0;
    private _prevAtParInk = true;
    private _lastRunOverspeed = false;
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
    private _wxShowHandler?: (res?: { query?: Record<string, string> }) => void;
    private _wxAudioIntBeginHandler?: () => void;
    private _wxAudioIntEndHandler?: () => void;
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
    private _menuView: 'endless' | 'campaign' | 'wardrobe' | 'records' | 'workshop' = 'endless';
    private _workshopEditing = false;
    private _workshopTesting = false;
    private _workshopDraft: MutableWorkshopSpec | null = null;
    private _workshopSlotId: string | null = null;
    private _workshopTool: WorkshopToolId = 'star';
    private _workshopDragRef: { kind: string; idx: number } | null = null;
    private _topMenuOpen = false;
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
    private _keyUpHandler!: (e: KeyboardEvent) => void;
    // Responsive World Camera Rig (safe-framed enlarged Edit view + smooth Flight/Victory follow, zero screen shake)
    private _camX = W * 0.5;
    private _camY = H * 0.5;
    private _camZoom = 1.0;
    private _lastRenderCamX = W * 0.5;
    private _lastRenderCamY = H * 0.5;
    private _lastRenderZoom = 1.0;
    private readonly _baseFrame = { x: W * 0.5, y: H * 0.5, zoom: 1.0 };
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
    private _lastVictoryEfficiency: {
        inkUsedPct: number;
        percentile: number;
        newBestInk: boolean;
        oneStroke: boolean;
        stageKey: string;
    } | null = null;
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
    private _noDrawZoneFlash: number[] = [];
    private _noDrawFeedbackCooldown = 0;
    private _ruleBadgePulse = 0;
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
    private _nudgeEnd: 'start' | 'end' | 'mid' | null = null;
    private _nudgeAnchorU = 0.5;
    private _nudgeAnchorPt: Vec2 = { x: 0, y: 0 };
    private _nudgeBasePts: Vec2[] = [];
    private _nudgeBaseCost = 0;
    private _nudgeGrabOffset: Vec2 = { x: 0, y: 0 };
    private _lastSculptSfxPt: Vec2 = { x: 0, y: 0 };
    private _eraseUndoPushedThisDrag = false;
    private _quickShapeStillTimer = 0;
    private _quickShapeAnchorX = 0;
    private _quickShapeAnchorY = 0;
    private _quickShapeSnapped: 'line' | 'arc' | null = null;
    private _quickShapeBulgeRatio = 0;
    private _dockRecedeT = 0;
    private _selectedAchIdx: number | null = null;
    private _wardrobePreviewIdx: number | null = null;
    private _endlessMsPage = 0;
    private _recordsSubTab: 'awards' | 'daily' = 'awards';
    private _awardsPage = 0;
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

        this._skyLayer = new Laya.Sprite();
        this._skyLayer.size(W, H);
        this._vp.content.addChild(this._skyLayer);

        this._worldLayer = new Laya.Sprite();
        this._worldLayer.size(W, H);
        this._vp.content.addChild(this._worldLayer);

        this._layer = new Laya.Sprite();
        this._layer.size(W, H);
        this._vp.content.addChild(this._layer);

        for (let i = 0; i < 10; i++) {
            this._eraseRibbon.push({ x: 0, y: 0, life: 0 });
        }
        for (let i = 0; i < 12; i++) {
            this._crystalGraze.push({ minDist: Infinity, awarded: false });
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
                if (!this._sfx.muted) this._unlockAudio();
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
                    onAudioInterruptionBegin?: (cb: () => void) => void;
                    onAudioInterruptionEnd?: (cb: () => void) => void;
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
            this._wxShowHandler = (res?: { query?: Record<string, string> }) => {
                this._accum = 0;
                if (!this._sfx.muted) this._unlockAudio();
                this._syncBgmState();
                if (res?.query) this._handleWeChatQuery(res.query);
            };
            this._wxAudioIntBeginHandler = () => {
                this._sfx.setBgmState('muted');
            };
            this._wxAudioIntEndHandler = () => {
                if (!this._sfx.muted) this._unlockAudio();
                this._syncBgmState();
            };
            wxGlobal.onHide?.(this._wxHideHandler);
            wxGlobal.onShow?.(this._wxShowHandler);
            wxGlobal.onAudioInterruptionBegin?.(this._wxAudioIntBeginHandler);
            wxGlobal.onAudioInterruptionEnd?.(this._wxAudioIntEndHandler);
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
            this._endlessMsPage = 1;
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
        } else if (mode === 'constrained') {
            this._model.highestUnlockedLevel = 84;
            this._loadLevelClean(84, false, false); // Lv 85: allowedInks = ['normal'] (纯彩虹桥)
        } else if (mode === 'constrained_t3') {
            this._model.bestEndlessStage = 14;
            this._model.highestUnlockedLevel = 84;
            this._loadEndlessClean(12, false);
            // Guarantee constrained badge is visible even if seed didn't pick one, for layout stress check
            if (!this._model.spec.allowedInks) {
                this._model.loadCustomSpec(
                    { ...this._model.spec, allowedInks: ['normal', 'bounce'] },
                    this._model.solutionHint,
                    'endless',
                    12
                );
                this._model.inkKind = 'normal';
            }
        } else if (mode === 'boost_steep') {
            this._model.highestUnlockedLevel = 84;
            this._loadLevelClean(2, false, false); // Lv 3 Mint Boost
            this._model.setBrush('boost');
            // Draw a Boost stroke that starts flat (bright mint chevrons) then climbs steeply at 48° (slate zero-boost!)
            const st = this._model.startStroke(310, 505, 'boost');
            if (st) {
                for (let k = 1; k <= 8; k++) this._model.extendStroke(st, 310 + k * 24, 505 - k * 2);
                for (let k = 1; k <= 10; k++) this._model.extendStroke(st, 502 + k * 16, 489 - k * 22);
                this._activeStroke = st; // show live "坡度过陡 · 无助推" micro-pill + non-overlapping cursor ink pill!
                const tip = st.points[st.points.length - 1];
                const sp = this._worldToVirtual(tip.x, tip.y);
                this._pointer.x = sp.x;
                this._pointer.y = sp.y;
                this._pointerInCanvas = true;
            }
            this._previewDirty = true;
        } else if (mode === 'fail_overspeed') {
            this._loadLevelClean(2, false, false);
            this._lastRunOverspeed = true;
            this._lastCrashReason = 'bounds';
            this._model.levelFailed = true;
            this._failRevealTimer = 0;
            this._wasShowingResult = true;
            this._resultAnim = 1.6;
        } else if (mode === 'settings_modal') {
            this._loadLevelClean(1, false, false);
            this._settingsOpen = true;
            this._settingsAnim = 1.0;
        } else if (mode === 'quick_menu') {
            this._loadLevelClean(84, false, false);
            this._topMenuOpen = true;
        } else if (mode === 'win_pure') {
            this._model.highestUnlockedLevel = 84;
            this._loadLevelClean(84, false, false);
            const h = this._model.solutionHint;
            if (h) this._model.strokes = [{ ...h, points: h.points.map((p) => ({ ...p })) }];
            for (const st of this._model.stars) st.collected = true;
            this._runFlightTime = 2.65;
            this._lastVictoryGrade = computeOrbitStyleGrade({
                stars: 3,
                parEarned: true,
                flightSec: 2.65,
                grazes: 0,
                bounces: 1,
                warps: 0,
                zeroInk: false,
            });
            this._lastVictoryEfficiency = {
                inkUsedPct: 28,
                percentile: 91,
                oneStroke: true,
                newBestInk: true,
                stageKey: 'c_84',
            };
            this._model.levelWon = true;
            this._model.victoryTimer = 0;
            this._wasShowingResult = true;
            this._resultAnim = 1.6;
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
        } else if (mode === 'ch8_seesaw') {
            this._loadLevelClean(84, false, false);
        } else if (mode === 'ch8_boulder') {
            this._loadLevelClean(89, false, false);
        } else if (mode === 'ch8_twin') {
            this._loadLevelClean(95, false, false);
        } else if (mode === 'records' || mode === 'records_daily') {
            this._model.bestStars = ORBIT_LEVELS.map((_, i) => (i < 16 ? 3 : 0));
            this._model.bestParMastery = ORBIT_LEVELS.map((_, i) => i < 10);
            this._model.bestEndlessStage = 12;
            this._meta.unlockedAchievements.add('first_flight');
            this._meta.unlockedAchievements.add('perfect_three');
            this._meta.unlockedAchievements.add('par_artist');
            this._meta.recordOfflineVictory({
                stageKey: 'c_84',
                stars: 3,
                inkUsedPct: 26,
                parInkRatio: 0.42,
                oneStroke: true,
                blueprintCode: 'RO1-demo',
                dailyDateKey: '2026-12-08',
            });
            this._meta.recordOfflineVictory({
                stageKey: 'c_85',
                stars: 3,
                inkUsedPct: 34,
                parInkRatio: 0.45,
                oneStroke: false,
                blueprintCode: 'RO1-demo2',
                dailyDateKey: '2026-12-07',
            });
            this._menuView = 'records';
            this._recordsSubTab = mode === 'records_daily' ? 'daily' : 'awards';
            this._levelMenuOpen = true;
            this._menuAnim = 1;
        } else if (mode === 'workshop') {
            this._openWorkshopEditor(null);
        } else if (mode === 'stalled') {
            this._loadEndlessClean(1, false);
            this._model.simulating = true;
            this._model.stallTimer = 2.5;
            this._model.ball.vx = 0;
            this._model.ball.vy = 0;
        } else if (mode === 'workshop_tab') {
            this._menuView = 'workshop';
            this._levelMenuOpen = true;
            this._menuAnim = 1;
        } else if (mode === 'quickmenu') {
            this._loadEndlessClean(1, false);
            this._topMenuOpen = true;
        } else if (mode === 'en_hub') {
            this._meta.settings.language = 'en';
            this._model.bestEndlessStage = 14;
            this._model.currentEndlessStage = 15;
            this._model.endlessTotalStars = 39;
            this._model.endlessTotalCrowns = 8;
            this._model.endlessClearedStages = 14;
            this._loadEndlessClean(15, false);
            this._menuView = 'endless';
            this._endlessMsPage = 1;
            this._levelMenuOpen = true;
            this._menuAnim = 1;
        } else if (mode === 'cross_snap') {
            this._model.highestUnlockedLevel = 84;
            this._loadLevelClean(2, false, false); // Lv 3 unlocks Rainbow Bridge + Pink Bounce + Mint Boost
            this._model.setBrush('normal');
            const st1 = this._model.startStroke(310, 500, 'normal');
            if (st1) {
                for (let k = 1; k <= 8; k++) {
                    const t = k / 8;
                    this._model.extendStroke(st1, 310 + t * 215, 500 - t * 24 + Math.sin(t * Math.PI) * 18);
                }
                this._model.smoothStroke(st1);
            }
            const weldPt = st1 ? st1.points[st1.points.length - 1] : { x: 525, y: 476 };
            this._model.setBrush('bounce');
            const st2 = this._model.startStroke(weldPt.x, weldPt.y, 'bounce');
            if (st2) {
                for (let k = 1; k <= 6; k++) {
                    const t = k / 6;
                    this._model.extendStroke(st2, weldPt.x + t * 155, weldPt.y - t * 44);
                }
                this._model.smoothStroke(st2);
                // Show active sculpting handle + live ink-delta micro-pill
                this._nudgeStroke = st2;
                this._nudgeEnd = 'mid';
                this._nudgeAnchorU = 0.5;
                this._nudgeBaseCost = Math.max(0, st2.cost - this._model.spec.inkBudget * 0.04);
                const midPt = st2.points[Math.floor(st2.points.length * 0.5)];
                this._nudgeAnchorPt = { x: midPt.x, y: midPt.y };
                this._nudgeBasePts = st2.points.map((p) => ({ x: p.x, y: p.y }));
                const sp = this._worldToVirtual(midPt.x, midPt.y);
                this._pointer.x = sp.x;
                this._pointer.y = sp.y;
                this._pointerInCanvas = true;
            }
            this._previewDirty = true;
        } else if (mode === 'quickshape_charge') {
            this._loadLevelClean(1, false, false);
            this._model.setBrush('normal');
            const st = this._model.startStroke(405, 378, 'normal');
            if (st) {
                for (let k = 1; k <= 10; k++) {
                    const t = k / 10;
                    this._model.extendStroke(st, 405 + t * 290, 378 + Math.sin(t * Math.PI) * 24 + t * 16);
                }
                this._activeStroke = st;
                this._quickShapeStillTimer = 0.22;
                const tip = st.points[st.points.length - 1];
                const sp = this._worldToVirtual(tip.x, tip.y);
                this._pointer.x = sp.x;
                this._pointer.y = sp.y;
                this._quickShapeAnchorX = sp.x;
                this._quickShapeAnchorY = sp.y;
                this._pointerInCanvas = true;
            }
            this._previewDirty = true;
        } else if (mode === 'ad_hint') {
            this._ads.setRuntimeOverride({ enabled: true });
            this._model.highestUnlockedLevel = 84;
            this._loadLevelClean(2, false, false);
            this._stageFailStreak = 2;
        } else if (mode === 'ad_fail') {
            this._ads.setRuntimeOverride({ enabled: true });
            this._model.highestUnlockedLevel = 84;
            this._loadLevelClean(2, false, false);
            this._stageFailStreak = 2;
            this._lastCrashReason = 'crystal';
            this._model.levelFailed = true;
            this._failRevealTimer = 0;
            this._wasShowingResult = true;
            this._resultAnim = 1.6;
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
                    offShow?: (cb: (res?: { query?: Record<string, string> }) => void) => void;
                    offAudioInterruptionBegin?: (cb: () => void) => void;
                    offAudioInterruptionEnd?: (cb: () => void) => void;
                };
            }
        ).wx;
        if (wxGlobal) {
            if (this._wxHideHandler) wxGlobal.offHide?.(this._wxHideHandler);
            if (this._wxShowHandler) wxGlobal.offShow?.(this._wxShowHandler);
            if (this._wxAudioIntBeginHandler) wxGlobal.offAudioInterruptionBegin?.(this._wxAudioIntBeginHandler);
            if (this._wxAudioIntEndHandler) wxGlobal.offAudioInterruptionEnd?.(this._wxAudioIntEndHandler);
        }
        this._ads.dispose();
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

    private _worldToVirtual(
        wx: number,
        wy: number,
        camX = this._lastRenderCamX,
        camY = this._lastRenderCamY,
        zoom = this._lastRenderZoom
    ): Vec2 {
        const z = Math.max(0.5, zoom);
        return {
            x: W * 0.5 + (wx - camX) * z,
            y: H * 0.5 + (wy - camY) * z,
        };
    }

    private _virtualToWorld(
        vx: number,
        vy: number,
        camX = this._lastRenderCamX,
        camY = this._lastRenderCamY,
        zoom = this._lastRenderZoom
    ): Vec2 {
        const z = Math.max(0.5, zoom);
        return {
            x: (vx - W * 0.5) / z + camX,
            y: (vy - H * 0.5) / z + camY,
        };
    }

    /**
     * Computes a responsive, zero-clipping world camera frame so Buddy and the entire puzzle stage
     * appear noticeably larger and nicely centered in the playable safe band between top HUD & bottom dock.
     */
    private _computeBaseWorldFrame(): { x: number; y: number; zoom: number } {
        this._syncHudLayout();
        const sp = this._model.spec;
        const vb = this._vp
            ? this._vp.virtualBounds
            : { minX: 0, minY: 0, maxX: W, maxY: H, width: W, height: H };
        const h = this._hud;

        let minX = sp.ballStart.x - 48;
        let maxX = sp.ballStart.x + 48;
        let minY = sp.ballStart.y - 54;
        let maxY = sp.ballStart.y + 44;
        const enc = (x: number, y: number, rX = 24, rY = rX): void => {
            if (!Number.isFinite(x) || !Number.isFinite(y)) return;
            if (x - rX < minX) minX = x - rX;
            if (x + rX > maxX) maxX = x + rX;
            if (y - rY < minY) minY = y - rY;
            if (y + rY > maxY) maxY = y + rY;
        };

        for (const pl of sp.planets) {
            const topPad = pl.isGoal ? pl.radius + 42 : pl.radius + 22;
            enc(pl.x, pl.y, pl.radius + 24, pl.radius + 22);
            if (pl.y - topPad < minY) minY = pl.y - topPad;
        }
        for (const st of sp.stars) enc(st.x, st.y, 28, 28);
        for (const cr of sp.crystals) {
            const padX = cr.radius + Math.abs(cr.ampX ?? 0) + 18;
            const padY = cr.radius + Math.abs(cr.ampY ?? 0) + 18;
            enc(cr.x, cr.y, padX, padY);
        }
        for (const plat of sp.platforms) {
            const ang = plat.angle ?? 0;
            const cosA = Math.abs(Math.cos(ang));
            const sinA = Math.abs(Math.sin(ang));
            const hw = cosA * plat.w * 0.5 + sinA * plat.h * 0.5 + 16;
            const hh = sinA * plat.w * 0.5 + cosA * plat.h * 0.5 + 16;
            enc(plat.x, plat.y, hw, hh);
        }
        if (sp.portals) {
            for (const pr of sp.portals) {
                enc(pr.a.x, pr.a.y, pr.radius + 18, pr.radius + 18);
                enc(pr.b.x, pr.b.y, pr.radius + 18, pr.radius + 18);
            }
        }
        if (sp.gates) {
            for (const gt of sp.gates) {
                enc(gt.switchPos.x, gt.switchPos.y, gt.switchRadius + 16, gt.switchRadius + 16);
                enc(gt.gateA.x, gt.gateA.y, 16, 16);
                enc(gt.gateB.x, gt.gateB.y, 16, 16);
            }
        }
        if (sp.bumpers) {
            for (const bp of sp.bumpers) enc(bp.x, bp.y, bp.radius + 18, bp.radius + 18);
        }
        if (sp.boostRings) {
            for (const br of sp.boostRings) enc(br.x, br.y, br.radius + 18, br.radius + 18);
        }
        if (sp.gravFlips) {
            for (const gf of sp.gravFlips) enc(gf.x, gf.y, gf.radius + 18, gf.radius + 18);
        }
        if (sp.cannons) {
            for (const cn of sp.cannons) enc(cn.x, cn.y, cn.radius + 18, cn.radius + 18);
        }
        if (sp.splitters) {
            for (const sl of sp.splitters) enc(sl.x, sl.y, sl.radius + 18, sl.radius + 18);
        }
        if (sp.bombs) {
            for (const bm of sp.bombs) enc(bm.x, bm.y, bm.radius + 18, bm.radius + 18);
        }
        if (sp.bubbles) {
            for (const bub of sp.bubbles) {
                enc(bub.x, bub.y, bub.radius + 20, bub.radius + 20);
                if (bub.burstY !== undefined) enc(bub.x, bub.burstY, bub.radius + 16, 22);
            }
        }
        if (sp.spinners) {
            for (const sn of sp.spinners) {
                enc(sn.x, sn.y, sn.radius + 18, sn.radius + 18);
            }
        }
        if (sp.winds) {
            for (const wz of sp.winds) {
                enc(wz.x, wz.y, 12, 12);
                enc(wz.x + wz.w, wz.y + wz.h, 12, 12);
            }
        }
        if (sp.seesaws) {
            for (const sw of sp.seesaws) {
                const hw = sw.w * 0.5 + 18;
                enc(sw.x, sw.y, hw, 48);
            }
        }
        if (sp.boulders) {
            for (const bd of sp.boulders) {
                enc(bd.x, bd.y, bd.radius + 20, bd.radius + 20);
            }
        }
        if (sp.twin) {
            enc(sp.twin.x, sp.twin.y, 44, 48);
        }
        const frameHints =
            this._model.solutionHintStrokes.length > 0
                ? this._model.solutionHintStrokes
                : this._model.solutionHint
                  ? [this._model.solutionHint]
                  : [];
        for (const hSt of frameHints) {
            const hPts = hSt.points;
            for (let i = 0; i < hPts.length; i += 2) {
                const hp = hPts[i];
                enc(Math.max(24, Math.min(W - 24, hp.x)), Math.max(40, Math.min(H - 40, hp.y)), 18, 18);
            }
        }

        minX = Math.max(0, minX);
        maxX = Math.min(W, maxX);
        minY = Math.max(0, minY);
        maxY = Math.min(H, maxY);

        const safeLeft = vb.minX + 32;
        const safeRight = vb.maxX - 32;
        const safeTop = h.topY + h.topLeftH + 14;
        const safeBottom = h.dockPillY - 14;
        const safeW = Math.max(640, safeRight - safeLeft);
        const safeH = Math.max(360, safeBottom - safeTop);
        const safeCx = (safeLeft + safeRight) * 0.5;
        const safeCy = (safeTop + safeBottom) * 0.5;

        const spanX = Math.max(340, maxX - minX + 36);
        const spanY = Math.max(240, maxY - minY + 28);
        const isWide = vb.width > W + 80;
        const maxZoom = isWide ? 1.3 : 1.22;
        const fitZoom = Math.min(safeW / spanX, safeH / spanY);
        const zoom = Math.max(1.0, Math.min(maxZoom, fitZoom));

        const boxCx = (minX + maxX) * 0.5;
        const boxCy = (minY + maxY) * 0.5;
        this._baseFrame.zoom = zoom;
        this._baseFrame.x = boxCx - (safeCx - W * 0.5) / zoom;
        this._baseFrame.y = boxCy - (safeCy - H * 0.5) / zoom;
        return this._baseFrame;
    }

    private _snapCameraToEdit(): void {
        const base = this._computeBaseWorldFrame();
        this._camX = base.x;
        this._camY = base.y;
        this._camZoom = base.zoom;
        this._prevCamX = base.x;
        this._prevCamY = base.y;
        this._prevCamZoom = base.zoom;
        this._lastRenderCamX = base.x;
        this._lastRenderCamY = base.y;
        this._lastRenderZoom = base.zoom;
        this._camZoomPunch = 0;
        this._camZoomPunchV = 0;
        this._camShakeX = 0;
        this._camShakeY = 0;
        this._camShakeVx = 0;
        this._camShakeVy = 0;
    }

    private _punchCameraZoom(_amount: number): void {
        // Screen shake & camera zoom jolt intentionally disabled for a calm, razor-steady puzzle canvas.
    }

    private _punchCamera(_nx: number, _ny: number, _strength: number): void {
        // Screen shake intentionally disabled for a calm, razor-steady puzzle canvas.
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
        this._resetCrystalGraze();
    }

    private _spawnTrickCallout(
        _text: string,
        _x: number,
        _y: number,
        _accent: string,
        _fill: string,
        _textCol: string,
        _dur = 1.15
    ): void {
        // Pure visual clarity: arcade floating callouts intentionally disabled.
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
                const ep =
                    this._nudgeEnd === 'start'
                        ? st.points[0]
                        : this._nudgeEnd === 'mid'
                          ? st.points[Math.floor(st.points.length * this._nudgeAnchorU)] ?? st.points[0]
                          : st.points[st.points.length - 1];
                const pan = this._panFromX(ep.x);
                st.bounceFlash = 0.34;
                st.dryTimer = 0.36;
                this._lastStrokeGlowRef = st;
                this._lastStrokeGlowTimer = 0.56;
                this._sfx.playStrokeFinish(st.kind, pan);
            }
            this._strokeRenderCache.delete(st);
            this._nudgeStroke = null;
            this._nudgeEnd = null;
            this._nudgeBasePts = [];
            this._nudgeBaseCost = 0;
            this._nudgeGrabOffset = { x: 0, y: 0 };
            this._previewDirty = true;
            this._previewThrottleAccum = 1;
        }
        const pendingEndSnap = this._dragEndSnapPt;
        this._dragEndSnapPt = null;
        this._rulerStartPt = null;
        this._wasAboveParOnDrag = false;
        const wasQuickShaped = this._quickShapeSnapped !== null;
        this._quickShapeStillTimer = 0;
        this._quickShapeSnapped = null;
        this._quickShapeBulgeRatio = 0;
        if (this._activeStroke) {
            const stroke = this._activeStroke;
            if (stroke.points.length < 2) {
                this._model.abortStroke(stroke);
            } else {
                let snappedEnd: Vec2 | null = null;
                if (playFinishJuice) {
                    const tip = stroke.points[stroke.points.length - 1];
                    const endSnap =
                        pendingEndSnap ??
                        this._findSnapEndpoint(tip.x, tip.y, stroke.kind, 22 / Math.max(1.0, this._lastRenderZoom), true);
                    if (endSnap) {
                        const bs = this._model.spec.ballStart;
                        const safeR = ORBIT_BALL_RADIUS + 10;
                        const segHit = pointToSegmentDistance(bs.x, bs.y, tip.x, tip.y, endSnap.x, endSnap.y);
                        const snapDist = Math.hypot(endSnap.x - tip.x, endSnap.y - tip.y);
                        const snapCost = snapDist * INK_COST_MULT[stroke.kind];
                        const maxStrokeCost = stroke.cost + this._model.getRemainingInk();
                        if (segHit.dist >= safeR - 1.5 && snapDist <= 34 && this._model.getRemainingInk() + 1.0 >= snapCost) {
                            if (snapDist >= 2.5) {
                                stroke.points.push({ x: endSnap.x, y: endSnap.y });
                            } else {
                                tip.x = endSnap.x;
                                tip.y = endSnap.y;
                            }
                            let len = 0;
                            for (let i = 0; i < stroke.points.length - 1; i++) {
                                len += Math.hypot(
                                    stroke.points[i + 1].x - stroke.points[i].x,
                                    stroke.points[i + 1].y - stroke.points[i].y
                                );
                            }
                            stroke.length = len;
                            stroke.cost = Math.min(maxStrokeCost, len * INK_COST_MULT[stroke.kind]);
                            snappedEnd = endSnap;
                        }
                    }
                }
                if (!wasQuickShaped) {
                    this._model.smoothStroke(stroke);
                }
                this._strokeRenderCache.delete(stroke);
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
                    } else {
                        this._sfx.playStrokeFinish(stroke.kind, pan);
                    }
                }
            }
            this._activeStroke = null;
            this._previewDirty = true;
            this._previewThrottleAccum = 1;
        }
        this._erasing = false;
        this._eraseUndoPushedThisDrag = false;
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
        this._workshopEditing = false;
        this._workshopTesting = false;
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
        this._model.setSolutionHints(getCampaignHintStrokes(this._model.levelIndex));
        this._noDrawZoneFlash = (this._model.spec.noDrawZones ?? []).map(() => 0);
        this._ruleBadgePulse = 0;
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

    private _openJourneyMenu(viewOverride?: 'endless' | 'campaign' | 'wardrobe' | 'records' | 'workshop'): void {
        this._cancelActiveDrag();
        this._cancelLaunchWindup();
        this._workshopEditing = false;
        this._settingsOpen = false;
        this._selectedAchIdx = null;
        this._uiSfx.playClickPop(1.05);
        this._sfx.setVolumes(this._meta.settings.bgmVolume, this._meta.settings.sfxVolume);
        this._refreshCachedDailySeed();
        this._menuKeyIdx = this._model.levelIndex;
        this._menuChapterTab = Math.floor(this._model.levelIndex / 12);
        this._endlessMsPage = this._model.currentEndlessStage >= 15 ? 1 : 0;
        this._wardrobePreviewIdx = Math.max(0, BUDDY_THEMES.findIndex((b) => b.id === this._meta.themeId));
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
        this._workshopEditing = false;
        this._workshopTesting = false;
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
        this._model.loadCustomSpec(gen.spec, gen.solutionStrokes, 'endless', safeStage);
        this._noDrawZoneFlash = (this._model.spec.noDrawZones ?? []).map(() => 0);
        this._ruleBadgePulse = 0;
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
        if (safeStage === 6) {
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
            const guideTag = safeStage <= 3 ? L.guideFull : safeStage <= 5 ? L.guideShort : L.guideOff;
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
        this._workshopEditing = false;
        this._workshopTesting = false;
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
        this._model.loadCustomSpec(dailySpec, gen.solutionStrokes, 'daily', 1, daily.dateKey);
        this._noDrawZoneFlash = (this._model.spec.noDrawZones ?? []).map(() => 0);
        this._ruleBadgePulse = 0;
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
        this._ads.maybeShowWinInterstitial();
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

    private _applyHintToggleImmediate(): void {
        if (!this._model.solutionHint) return;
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

    private async _requestRewardedHintUnlock(stageKey: string): Promise<void> {
        const L = this._L();
        const outcome = await this._ads.showRewardedVideo('rewardedHint');
        if (outcome.status === 'busy') return;
        if (!outcome.rewarded) {
            this._showStageToast(
                outcome.status === 'cancelled' ? L.adCancelledToast : L.adUnavailableToast,
                CERAMIC_CORAL,
                '#FFFFFF',
                false
            );
            return;
        }
        this._ads.markHintUnlocked(stageKey);
        if (this._getCurrentStageKey() !== stageKey || !this._model.solutionHint) return;
        if (!this._model.hintRevealed) {
            this._applyHintToggleImmediate();
        }
        this._showStageToast(L.adHintUnlockedToast, CERAMIC_GOLD, '#78350F', false);
    }

    private _getFailCardAdButtons(): {
        showInk: boolean;
        showSkip: boolean;
        inkRect: { x: number; y: number; w: number; h: number };
        skipRect: { x: number; y: number; w: number; h: number };
    } {
        const stageKey = this._getCurrentStageKey();
        const showInk =
            this._ads.isSlotActive('rewardedBonusInk') &&
            !this._ads.hasClaimedBonusInk(stageKey) &&
            !this._workshopTesting;
        const canSkip =
            !this._workshopTesting &&
            this._model.playMode !== 'daily' &&
            (this._model.playMode === 'endless' || this._model.levelIndex < ORBIT_LEVELS.length - 1);
        const showSkip = this._ads.isSlotActive('rewardedSkipStage') && this._stageFailStreak >= 2 && canSkip;
        const y = 388;
        const h = 46;
        if (showInk && showSkip) {
            const w = 282;
            const gap = 20;
            const x0 = W * 0.5 - (w * 2 + gap) * 0.5;
            return {
                showInk,
                showSkip,
                inkRect: { x: x0, y, w, h },
                skipRect: { x: x0 + w + gap, y, w, h },
            };
        }
        const singleW = 310;
        const singleX = W * 0.5 - singleW * 0.5;
        return {
            showInk,
            showSkip,
            inkRect: { x: singleX, y, w: singleW, h },
            skipRect: { x: singleX, y, w: singleW, h },
        };
    }

    private async _requestRewardedBonusInk(): Promise<void> {
        const L = this._L();
        const stageKey = this._getCurrentStageKey();
        const outcome = await this._ads.showRewardedVideo('rewardedBonusInk');
        if (outcome.status === 'busy') return;
        if (!outcome.rewarded) {
            this._showStageToast(
                outcome.status === 'cancelled' ? L.adCancelledToast : L.adUnavailableToast,
                CERAMIC_CORAL,
                '#FFFFFF',
                false
            );
            return;
        }
        if (this._getCurrentStageKey() !== stageKey) return;
        this._ads.markBonusInkClaimed(stageKey);
        this._model.grantAdBonusInk(0.35);
        this._dismissFailToEdit();
        this._inkRefillFlash = 1.0;
        this._inkPctPop = 1.0;
        this._sfx.playChime(880, 0.12, 0.14);
        this._showStageToast(L.adBonusInkToast, CERAMIC_GOLD, '#78350F', false);
    }

    private async _requestRewardedSkipStage(): Promise<void> {
        const L = this._L();
        const stageKey = this._getCurrentStageKey();
        const outcome = await this._ads.showRewardedVideo('rewardedSkipStage');
        if (outcome.status === 'busy') return;
        if (!outcome.rewarded) {
            this._showStageToast(
                outcome.status === 'cancelled' ? L.adCancelledToast : L.adUnavailableToast,
                CERAMIC_CORAL,
                '#FFFFFF',
                false
            );
            return;
        }
        if (this._getCurrentStageKey() !== stageKey) return;
        if (this._model.playMode === 'campaign' && this._model.levelIndex < ORBIT_LEVELS.length - 1) {
            const nextIdx = this._model.levelIndex + 1;
            this._model.unlockCampaignLevelForSkip(nextIdx);
            this._loadLevelClean(nextIdx, false);
        } else if (this._model.playMode === 'endless') {
            this._loadEndlessClean(this._model.endlessStage + 1);
        }
        this._sfx.playChime(780, 0.12, 0.12);
        this._showStageToast(L.adStageSkippedToast, '#6366F1', '#FFFFFF', false);
    }

    private _toggleHintAction(): void {
        this._cancelActiveDrag();
        this._cancelLaunchWindup();
        if (!this._model.solutionHint) {
            this._ui.triggerReject('hint_btn');
            this._sfx.playSoftReject();
            return;
        }
        const stageKey = this._getCurrentStageKey();
        if (!this._model.hintRevealed && this._ads.requiresHintAd(stageKey)) {
            if (this._ads.isBusy()) return;
            this._ui.triggerPop('hint_btn', this._hud.hintX, this._hud.hintY, CERAMIC_GOLD, 34);
            void this._requestRewardedHintUnlock(stageKey);
            return;
        }
        this._applyHintToggleImmediate();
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
        const sp = this._worldToVirtual(x, y);
        this._inkEmptyToastX = sp.x;
        this._inkEmptyToastY = sp.y;
        this._sfx.playDryNib();
        this._vibrate('light');
    }

    private _spawnStrokeDissolvePuffs(_stroke: InkStroke): void {
        // Pure visual clarity: dissolve particle puffs disabled.
    }

    private _selectBrush(kind: InkKind, slotIdx: number, pitch: number): void {
        if (!this._model.isInkAllowed(kind)) {
            this._ui.triggerReject(`tool_${slotIdx}`);
            this._sfx.playSoftReject();
            this._vibrate('light');
            const isEn = this._meta.settings.language === 'en';
            this._showStageToast(
                isEn ? 'Brush locked on this stage — try pure physics!' : '本关禁用此画笔，试试纯物理路线！',
                '#BE185D',
                '#FDF2F8',
                false
            );
            return;
        }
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
        this._sfx.playBrushSelect(kind);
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
        this._sfx.playBrushSelect('erase');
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

    /** Pops the active Cloud Bubble mid-flight on player tap for crisp Cut-the-Rope release control! */
    private _triggerBubblePopAction(): void {
        const popped = this._model.popActiveBubble(true);
        if (!popped) return;
        this._onBubblePoppedJuice(popped);
    }

    private _onBubblePoppedJuice(popped: { idx: number; x: number; y: number; color: string; manual?: boolean }): void {
        this._vibrate('light');
        this._sfx.playBubblePop(this._panFromX(popped.x));
        this._setBuddyScale(1.24, 0.82, 0);
        this._buddyRig.applyImpact(0, -1, 0.52, 0.08);
        this._spawnBurstRing(popped.x, popped.y, popped.color, 52, 0.26);
        this._spawnBurstRing(popped.x, popped.y, '#FFFFFF', 36, 0.18);
        this._spawnSparks(popped.x, popped.y, '#BAE6FD', 10);
        this._spawnSparks(popped.x, popped.y, '#FBCFE8', 6);
        const isEn = this._meta.settings.language === 'en';
        this._spawnTrickCallout(
            popped.manual ? (isEn ? 'POP!' : '指尖破泡!') : isEn ? 'BUBBLE LIFT!' : '云泡破空!',
            popped.x,
            popped.y - 34,
            popped.color,
            '#F0F9FF',
            '#0369A1'
        );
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
        this._lastRunOverspeed = false;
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
    private _getVisibleDockSlots(): readonly number[] {
        if (this._workshopEditing || this._workshopTesting || this._model.playMode === 'daily') {
            return [0, 1, 2, 3, 4, 5, 6, 7];
        }
        if (this._model.playMode === 'campaign') {
            if (this._model.levelIndex >= 60 || this._model.highestUnlockedLevel >= 3) {
                return [0, 1, 2, 3, 4, 5, 6, 7];
            }
            if (this._model.levelIndex === 0) return [0, 4, 5, 7];
            if (this._model.levelIndex === 1) return [0, 1, 4, 5, 7];
            if (this._model.levelIndex === 2) return [0, 1, 2, 4, 5, 7];
            return [0, 1, 2, 3, 4, 5, 6, 7];
        }
        // Endless mode progressive first-3-stage onboarding dock
        if (this._model.bestEndlessStage >= 3 || this._model.endlessStage >= 4) {
            return [0, 1, 2, 3, 4, 5, 6, 7];
        }
        if (this._model.endlessStage <= 1) return [0, 4, 5, 7];
        if (this._model.endlessStage === 2) return [0, 1, 4, 5, 7];
        return [0, 1, 2, 4, 5, 7];
    }

    private _getQuickMenuRect(): { x: number; y: number; w: number; h: number; rowH: number } {
        const h = this._hud;
        const w = 236;
        const rowH = 52;
        const pad = 10;
        const rows = 5;
        const totalH = pad * 2 + rows * rowH;
        const x = Math.max(h.hudLeft, Math.min(h.hudRight - w, h.settingsX + h.settingsR - w));
        const y = h.topY + h.topLeftH + 10;
        return { x, y, w, h: totalH, rowH };
    }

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

        const ruleBadge = this._model.getConstraintBadge();
        const isEnRule = this._meta.settings.language === 'en';
        const rawRuleW = ruleBadge
            ? isEnRule
                ? Math.min(156, Math.max(108, ruleBadge.en.length * 8.6 + 34))
                : ruleBadge.zh.length <= 4
                  ? 104
                  : ruleBadge.zh.length <= 7
                    ? 132
                    : 152
            : 0;
        h.ruleW = rawRuleW * s;
        h.ruleH = TIER_BADGE_H * s;
        h.ruleX = (h.tierW > 0 ? h.tierX + h.tierW : h.topLeftX + h.topLeftW) + gap;
        h.ruleY = topCy - h.ruleH * 0.5;

        h.settingsR = SETTINGS_BTN_R * s;
        h.settingsX = hudRight - h.settingsR;
        h.settingsY = topCy;

        h.soundR = SOUND_BTN_R * s;
        h.soundX = h.settingsX;
        h.soundY = topCy;

        h.modeW = 0;
        h.modeH = MODE_PILL_H * s;
        h.modeX = h.settingsX - h.settingsR;
        h.modeY = topCy - h.modeH * 0.5;

        h.hintR = HINT_BTN_R * s;
        h.hintX = h.settingsX - h.settingsR - gap - h.hintR;
        h.hintY = topCy;

        h.inkW = INK_PILL_W * s;
        h.inkH = INK_PILL_H * s;
        h.inkY = topCy - h.inkH * 0.5;
        const leftClusterEnd = h.ruleW > 0 ? h.ruleX + h.ruleW : h.tierW > 0 ? h.tierX + h.tierW : h.topLeftX + h.topLeftW;
        const leftBound = leftClusterEnd + 10 * s;
        const rightBound = (this._model.solutionHint !== null ? h.hintX - h.hintR : h.settingsX - h.settingsR) - 10 * s;
        const idealInkX = W * 0.5 - h.inkW * 0.5;
        if (idealInkX >= leftBound && idealInkX + h.inkW <= rightBound) {
            h.inkX = idealInkX;
        } else if (rightBound - leftBound >= h.inkW) {
            h.inkX = Math.max(leftBound, Math.min(rightBound - h.inkW, idealInkX));
        } else {
            h.inkX = (leftBound + rightBound - h.inkW) * 0.5;
        }

        // Bottom Dock Cluster: Progressive slot count & strictly horizontally centered on BOTH 16:9 & 20:9 screens!
        const visCount = this._getVisibleDockSlots().length;
        const dockCy = DOCK_CY - dockBottomLift;
        h.dockCy = dockCy;
        h.dockBtnStep = DOCK_BTN_STEP;
        h.dockBtnR = DOCK_BTN_R;
        h.dockPillW = (visCount - 1) * h.dockBtnStep + 108;
        h.dockPillH = DOCK_PILL_H;
        h.dockPillY = dockCy - DOCK_PILL_H * 0.5;
        h.playR = PLAY_BTN_R;
        h.playY = dockCy;
        h.speedR = SPEED_BTN_R;
        h.speedY = dockCy;
        h.starHopW = 142;
        h.starHopH = 58;
        h.starHopY = dockCy;

        const centerX = (vb.minX + vb.maxX) * 0.5;
        const gapPlay = 20;
        const gapSpeed = 16;
        const groupW = h.dockPillW + gapPlay + h.playR * 2 + gapSpeed + h.speedR * 2;
        const minGroupLeft = Math.max(vb.minX + 16, hudLeft);
        const maxGroupLeft = Math.max(minGroupLeft, vb.maxX - 16 - groupW);
        const groupLeft = Math.max(minGroupLeft, Math.min(maxGroupLeft, centerX - groupW * 0.5));

        h.dockPillX = groupLeft;
        h.dockBtnX0 = h.dockPillX + 54;
        h.playX = h.dockPillX + h.dockPillW + gapPlay + h.playR;
        h.speedX = h.playX + h.playR + gapSpeed + h.speedR;
        h.starHopX = Math.min(vb.maxX - h.starHopW * 0.5 - 16, h.speedX + h.speedR + 18 + h.starHopW * 0.5);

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

    /** Clamp a raw virtual-screen pointer coordinate into safe playable drawing space, then project accurately into world coordinates! */
    private _clampDrawPoint(ptX: number, ptY: number): Vec2 {
        this._syncHudLayout();
        const h = this._hud;
        const vb = this._vp
            ? this._vp.virtualBounds
            : { minX: 0, minY: 0, maxX: W, maxY: H, width: W, height: H };
        const screenX = Math.max(vb.minX + 10, Math.min(vb.maxX - 10, ptX));
        const inDockLane = screenX >= h.dockPillX - 10 && screenX <= h.speedX + h.speedR + 10;
        const minDrawY = h.topY + h.topLeftH + 6;
        const maxDrawY = inDockLane ? h.dockPillY - 8 : vb.maxY - 14;
        // R8: Adaptive touch lift — tapers smoothly near top & bottom borders so edge strokes never feel offset!
        let lift = 0;
        if (this._isTouchPointer) {
            const topFade = Math.max(0, Math.min(1, (ptY - minDrawY) / 48));
            const botFade = Math.max(0.35, Math.min(1, (maxDrawY - ptY) / 54));
            lift = TOUCH_DRAW_LIFT_PX * topFade * botFade;
        }
        const screenY = Math.max(minDrawY, Math.min(maxDrawY, ptY - lift));
        const wpt = this._virtualToWorld(screenX, screenY);
        return this._clampWorldDrawPoint(wpt.x, wpt.y);
    }

    /** Clamp an already-world-space drawing coordinate into valid physics playfield bounds. */
    private _clampWorldDrawPoint(wx: number, wy: number): Vec2 {
        return {
            x: Math.max(12, Math.min(W - 12, wx)),
            y: Math.max(12, Math.min(H - 12, wy)),
        };
    }

    private _getEraserRadius(): number {
        return this._isTouchPointer ? 36 : 28;
    }

    private _getEraserWorldRadius(): number {
        return this._getEraserRadius() / Math.max(1.0, this._lastRenderZoom);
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
        const trLeft = (this._model.solutionHint !== null ? h.hintX - h.hintR : h.settingsX - h.settingsR) - 6;
        const trRight = h.settingsX + h.settingsR + 6;
        if (VfxDraw.hitRect(px, py, trLeft, h.topY - 4, trRight - trLeft, h.topLeftH + 8)) {
            return true;
        }
        if (this._topMenuOpen) {
            const qm = this._getQuickMenuRect();
            if (VfxDraw.hitRect(px, py, qm.x - 4, qm.y - 4, qm.w + 8, qm.h + 8)) return true;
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
        const vb = this._vp
            ? this._vp.virtualBounds
            : { minX: 0, minY: 0, maxX: W, maxY: H, width: W, height: H };
        if (this._pointer.x < vb.minX + 4 || this._pointer.x > vb.maxX - 4 || this._pointer.y < vb.minY + 4 || this._pointer.y > vb.maxY - 4) return false;
        if (this._isAnyModalOpen() || this._isShowingResult() || (this._model.levelFailed && this._failRevealTimer > 0)) return false;
        if (this._model.simulating || this._launchWindupActive || this._model.levelWon) return false;
        if (!this._activeStroke && !this._nudgeStroke && !this._erasing && !this._rightErasing) {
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

    private _isOverBuddyStart(wx: number, wy: number): boolean {
        const bs = this._model.spec.ballStart;
        return Math.hypot(wx - bs.x, wy - bs.y) < ORBIT_BALL_RADIUS + 14;
    }

    /** Prevent starting strokes behind sleek ceramic HUD pills or directly over Buddy's start circle (screen coords)! */
    private _isPointBlockedFromDrawing(px: number, py: number): boolean {
        const vb = this._vp
            ? this._vp.virtualBounds
            : { minX: 0, minY: 0, maxX: W, maxY: H, width: W, height: H };
        if (px < vb.minX + 8 || px > vb.maxX - 8 || py < vb.minY + 8 || py > vb.maxY - 8) return true;
        if (this._isOverAnyHudElement(px, py)) return true;
        const wpt = this._virtualToWorld(px, py);
        if (wpt.x < 8 || wpt.x > W - 8 || wpt.y < 8 || wpt.y > H - 8) return true;
        if (this._isOverBuddyStart(wpt.x, wpt.y)) return true;
        return false;
    }

    /** World-space counterpart for snapping endpoints cleanly without HUD or Buddy overlap! */
    private _isWorldPointBlockedFromDrawing(wx: number, wy: number): boolean {
        if (wx < 8 || wx > W - 8 || wy < 8 || wy > H - 8) return true;
        if (this._isOverBuddyStart(wx, wy)) return true;
        const spt = this._worldToVirtual(wx, wy);
        if (this._isOverAnyHudElement(spt.x, spt.y)) return true;
        return false;
    }

    /**
     * Universal Magnetic Snap — docks smoothly onto nearby stroke endpoints (any brush, same-brush priority),
     * non-bouncy ramp exit lips, OR Chapter 8 seesaw beam tips so seamless multi-ink bridges weld effortlessly!
     */
    private _findSnapEndpoint(px: number, py: number, kind: InkKind, maxRadius = 24, includePlatformLips = false): Vec2 | null {
        const zoomNow = Math.max(1.0, this._lastRenderZoom);
        const crossMaxR = Math.min(
            maxRadius,
            (this._isTouchPointer ? SNAP_CROSS_BRUSH_TOUCH_PX : SNAP_CROSS_BRUSH_MOUSE_PX) / zoomNow
        );
        let bestScore = maxRadius + 4;
        let bestPt: Vec2 | null = null;
        for (const st of this._model.strokes) {
            if (st === this._activeStroke || st.points.length < 2) continue;
            const sameKind = st.kind === kind;
            const effectiveR = sameKind ? maxRadius : crossMaxR;
            const kindPenalty = sameKind ? 0 : 4;
            const ends = [st.points[0], st.points[st.points.length - 1]];
            for (const ep of ends) {
                const d = Math.hypot(px - ep.x, py - ep.y);
                const score = d + kindPenalty;
                if (d < effectiveR && score < bestScore && !this._isWorldPointBlockedFromDrawing(ep.x, ep.y)) {
                    bestScore = score;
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
                    if (d < lipBest && !this._isWorldPointBlockedFromDrawing(wx, wy)) {
                        lipBest = d;
                        bestPt = { x: wx, y: wy };
                    }
                }
            }
            if (this._model.spec.seesaws) {
                for (let si = 0; si < this._model.spec.seesaws.length; si++) {
                    const sw = this._model.spec.seesaws[si];
                    const st = this._model.seesawStates[si];
                    const ang = st ? st.angle : (sw.initialAngle ?? 0);
                    const cosA = Math.cos(ang);
                    const sinA = Math.sin(ang);
                    const hw = sw.w * 0.5 + 2;
                    const topY = -(sw.h ?? 20) * 0.5 + 4;
                    for (const dir of [-1, 1]) {
                        const lx = dir * hw;
                        const wx = sw.x + lx * cosA - topY * sinA;
                        const wy = sw.y + lx * sinA + topY * cosA;
                        const d = Math.hypot(px - wx, py - wy);
                        if (d < lipBest && !this._isWorldPointBlockedFromDrawing(wx, wy)) {
                            lipBest = d;
                            bestPt = { x: wx, y: wy };
                        }
                    }
                }
            }
        }
        return bestPt;
    }

    private _hitTestUi(px: number, py: number): string | null {
        if (this._settingsOpen) {
            if (Math.hypot(px - SET_CLOSE_X, py - SET_CLOSE_Y) <= SET_CLOSE_R + 10) return 'set_close';
            // Row 0: Side-by-side Music (left) & SFX (right) big audio cards
            const volCy = SET_ROW0_Y + 78;
            const lDnX = SET_L_X + 38;
            const lUpX = SET_L_X + SET_CARD_W - 38;
            if (Math.hypot(px - lDnX, py - volCy) <= 28) return 'set_bgm_dn';
            if (Math.hypot(px - lUpX, py - volCy) <= 28) return 'set_bgm_up';
            if (VfxDraw.hitRect(px, py, lDnX + 28, volCy - 24, lUpX - lDnX - 56, 48)) return 'set_bgm_bar';
            const rDnX = SET_R_X + 38;
            const rUpX = SET_R_X + SET_CARD_W - 38;
            if (Math.hypot(px - rDnX, py - volCy) <= 28) return 'set_sfx_dn';
            if (Math.hypot(px - rUpX, py - volCy) <= 28) return 'set_sfx_up';
            if (VfxDraw.hitRect(px, py, rDnX + 28, volCy - 24, rUpX - rDnX - 56, 48)) return 'set_sfx_bar';
            // Row 1: Side-by-side QuickShape & Haptics switch cards (entire right half or whole card taps cleanly!)
            if (VfxDraw.hitRect(px, py, SET_L_X, SET_ROW1_Y, SET_CARD_W, SET_ROW1_H)) return 'set_shake';
            if (VfxDraw.hitRect(px, py, SET_R_X, SET_ROW1_Y, SET_CARD_W, SET_ROW1_H)) return 'set_haptics';
            // Row 2: Quality (4 pills inside left card) & Language (2 pills inside right card)
            const qBtnW = (SET_CARD_W - 36 - 24) / 4;
            for (let q = 0; q < 4; q++) {
                const qx = SET_L_X + 18 + q * (qBtnW + 8);
                if (VfxDraw.hitRect(px, py, qx, SET_ROW2_Y + 50, qBtnW, 48)) return `set_qual_${q}`;
            }
            const langW = (SET_CARD_W - 36 - 14) * 0.5;
            if (VfxDraw.hitRect(px, py, SET_R_X + 18, SET_ROW2_Y + 50, langW, 48)) return 'set_lang_zh';
            if (VfxDraw.hitRect(px, py, SET_R_X + 18 + langW + 14, SET_ROW2_Y + 50, langW, 48)) return 'set_lang_en';
            if (VfxDraw.hitRect(px, py, SET_RESET_X - 4, SET_RESET_Y - 4, SET_RESET_W + 8, SET_RESET_H + 8)) return 'set_reset';
            return null;
        }
        if (this._storyModal) {
            if (VfxDraw.hitRect(px, py, STORY_BTN_X - 6, STORY_BTN_Y - 6, STORY_BTN_W + 12, STORY_BTN_H + 12)) return 'story_continue';
            return null;
        }
        if (this._levelMenuOpen) {
            if (Math.hypot(px - MENU_CLOSE_X, py - MENU_CLOSE_Y) <= MENU_CLOSE_R + 10) return 'menu_close';
            if (VfxDraw.hitRect(px, py, MENU_ENDLESS_X, MENU_ENDLESS_Y, MENU_ENDLESS_W, MENU_ENDLESS_H)) return 'menu_endless';
            if (VfxDraw.hitRect(px, py, MENU_CAMP_TAB_X, MENU_CAMP_TAB_Y, MENU_CAMP_TAB_W, MENU_CAMP_TAB_H)) return 'menu_campaign_tab';
            if (VfxDraw.hitRect(px, py, MENU_WARD_TAB_X, MENU_WARD_TAB_Y, MENU_WARD_TAB_W, MENU_WARD_TAB_H)) return 'menu_wardrobe_tab';
            if (VfxDraw.hitRect(px, py, MENU_REC_TAB_X, MENU_REC_TAB_Y, MENU_REC_TAB_W, MENU_REC_TAB_H)) return 'menu_records_tab';
            if (VfxDraw.hitRect(px, py, MENU_DAILY_X, MENU_DAILY_Y, MENU_DAILY_W, MENU_DAILY_H)) return 'menu_daily';
            if (this._menuView === 'records') {
                const lx = MENU_X + 28;
                const ly = MENU_Y + 86;
                const lw = 396;
                const by = ly + 524 - 62;
                const bw = (lw - 32 - 16) / 3;
                if (VfxDraw.hitRect(px, py, lx + 16, by, bw, 46)) return 'rec_replay_best';
                if (VfxDraw.hitRect(px, py, lx + 16 + bw + 8, by, bw, 46)) return 'rec_copy_bp';
                if (VfxDraw.hitRect(px, py, lx + 16 + (bw + 8) * 2, by, bw, 46)) return 'rec_import_bp';
                // Right sub-tabs: Awards | Daily
                const rx = lx + lw + 20;
                const rw = MENU_W - 56 - lw - 20;
                const subW = (rw - 44 - 14) * 0.5;
                if (VfxDraw.hitRect(px, py, rx + 22, ly + 18, subW, 50)) return 'rec_sub_ach';
                if (VfxDraw.hitRect(px, py, rx + 22 + subW + 14, ly + 18, subW, 50)) return 'rec_sub_daily';
                if (this._recordsSubTab === 'awards') {
                    const pgY = ly + 524 - 56;
                    if (Math.hypot(px - (rx + rw * 0.5 - 88), py - (pgY + 20)) <= 26) return 'ach_prev';
                    if (Math.hypot(px - (rx + rw * 0.5 + 88), py - (pgY + 20)) <= 26) return 'ach_next';
                }
                return null;
            }
            if (this._menuView === 'workshop') {
                if (VfxDraw.hitRect(px, py, MENU_X + 36, MENU_Y + 94, 210, 50)) return 'work_new';
                if (VfxDraw.hitRect(px, py, MENU_X + 264, MENU_Y + 94, 210, 50)) return 'work_import';
                const slots = this._meta.customLevels;
                if (slots.length === 0 && VfxDraw.hitRect(px, py, W * 0.5 - 126, MENU_Y + 174 + 292, 252, 54)) {
                    return 'work_new';
                }
                for (let i = 0; i < Math.min(12, slots.length); i++) {
                    const col = i % 3;
                    const row = Math.floor(i / 3);
                    const cw = 336;
                    const ch = 98;
                    const cx = MENU_X + 34 + col * (cw + 22);
                    const cy = MENU_Y + 168 + row * (ch + 12);
                    if (VfxDraw.hitRect(px, py, cx + 10, cy + 52, 76, 38)) return `work_play_${i}`;
                    if (VfxDraw.hitRect(px, py, cx + 94, cy + 52, 76, 38)) return `work_edit_${i}`;
                    if (VfxDraw.hitRect(px, py, cx + 178, cy + 52, 76, 38)) return `work_copy_${i}`;
                    if (VfxDraw.hitRect(px, py, cx + 262, cy + 52, 64, 38)) return `work_del_${i}`;
                }
                return null;
            }
            if (this._menuView === 'wardrobe') {
                // Big Equip CTA inside Left Showcase Stage
                const ctaX = WARD_STAGE_X + (WARD_STAGE_W - 276) * 0.5;
                const ctaY = WARD_STAGE_Y + WARD_STAGE_H - 82;
                if (VfxDraw.hitRect(px, py, ctaX, ctaY, 276, 60)) return 'ward_equip_cta';
                // Right 2x2 Large Theme Cards
                for (let t = 0; t < BUDDY_THEMES.length; t++) {
                    const col = t % 2;
                    const row = Math.floor(t / 2);
                    const bx = WARD_GRID_X0 + col * (WARD_CARD_W + WARD_CARD_GAP);
                    const by = WARD_GRID_Y0 + row * (WARD_CARD_H + WARD_CARD_GAP);
                    if (VfxDraw.hitRect(px, py, bx, by, WARD_CARD_W, WARD_CARD_H)) return `theme_${t}`;
                }
                return null;
            }
            if (this._menuView === 'endless') {
                if (VfxDraw.hitRect(px, py, HUB_CTA_X, HUB_CTA_Y, HUB_CTA_W, HUB_CTA_H)) return 'endless_resume';
                if (VfxDraw.hitRect(px, py, HUB_NEWRUN_X, HUB_UTIL_Y, HUB_NEWRUN_W, HUB_UTIL_H)) return 'endless_newrun';
                if (VfxDraw.hitRect(px, py, HUB_EXIT_X, HUB_UTIL_Y, HUB_EXIT_W, HUB_UTIL_H)) return 'endless_exit';
                const msCy = HUB_ROAD_Y + 114;
                if (Math.hypot(px - (HUB_ROAD_X + 46), py - msCy) <= 34) return 'ms_prev';
                if (Math.hypot(px - (HUB_ROAD_X + HUB_ROAD_W - 46), py - msCy) <= 34) return 'ms_next';
                const startIdx = this._endlessMsPage * 4;
                const spanW = HUB_ROAD_W - 180;
                const cellW = spanW / 4;
                for (let k = 0; k < 4; k++) {
                    const mi = startIdx + k;
                    if (mi >= HUB_MILESTONES.length) break;
                    const cx = HUB_ROAD_X + 90 + cellW * (k + 0.5);
                    if (VfxDraw.hitRect(px, py, cx - 86, HUB_ROAD_Y + 52, 172, 160)) return `ms_${mi}`;
                }
                return null;
            }
            // Campaign Tab: Big Left/Right Chapter Arrows + Story Pill + Huge 4x3 Stage Grid
            if (Math.hypot(px - MENU_CH_PREV_X, py - MENU_CH_CY) <= MENU_CH_ARROW_R + 10) return 'ch_prev';
            if (Math.hypot(px - MENU_CH_NEXT_X, py - MENU_CH_CY) <= MENU_CH_ARROW_R + 10) return 'ch_next';
            if (VfxDraw.hitRect(px, py, MENU_STORY_BTN_X, MENU_STORY_BTN_Y, MENU_STORY_BTN_W, MENU_STORY_BTN_H)) return 'menu_story';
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
                if (VfxDraw.hitRect(px, py, RES_X + 20, RES_Y + 18, 120, 38)) return 'res_copy_bp';
                if (this._workshopTesting && VfxDraw.hitRect(px, py, RES_X + 20, RES_Y + 66, 120, 36)) return 'res_ws_edit';
                const hasReplay = this._replayLen >= 4;
                if (hasReplay) {
                    if (Math.hypot(px - RES_PRI_X, py - RES_BTN_Y) <= RES_PRI_R + 10) return 'res_primary';
                    if (Math.hypot(px - RES_SEC_X, py - RES_BTN_Y) <= RES_SEC_R + 10) return 'res_replay';
                    if (Math.hypot(px - RES_TER_X, py - RES_BTN_Y) <= RES_TER_R + 10) return 'res_secondary';
                    if (Math.hypot(px - RES_GRID_X, py - RES_BTN_Y) <= RES_GRID_R + 10) return 'res_grid';
                } else {
                    if (Math.hypot(px - (W * 0.5 - 140), py - RES_BTN_Y) <= RES_PRI_R + 10) return 'res_primary';
                    if (Math.hypot(px - (W * 0.5 + 20), py - RES_BTN_Y) <= RES_SEC_R + 10) return 'res_secondary';
                    if (Math.hypot(px - (W * 0.5 + 148), py - RES_BTN_Y) <= RES_GRID_R + 10) return 'res_grid';
                }
            } else {
                const adBtns = this._getFailCardAdButtons();
                if (adBtns.showInk && VfxDraw.hitRect(px, py, adBtns.inkRect.x, adBtns.inkRect.y, adBtns.inkRect.w, adBtns.inkRect.h)) {
                    return 'res_ad_ink';
                }
                if (adBtns.showSkip && VfxDraw.hitRect(px, py, adBtns.skipRect.x, adBtns.skipRect.y, adBtns.skipRect.w, adBtns.skipRect.h)) {
                    return 'res_ad_skip';
                }
                if (Math.hypot(px - RES_PRI_X, py - RES_BTN_Y) <= RES_PRI_R + 10) return 'res_primary';
                if (Math.hypot(px - RES_SEC_X, py - RES_BTN_Y) <= RES_SEC_R + 10) return 'res_undo';
                if (Math.hypot(px - RES_TER_X, py - RES_BTN_Y) <= RES_TER_R + 10) return 'res_secondary';
                if (Math.hypot(px - RES_GRID_X, py - RES_BTN_Y) <= RES_GRID_R + 10) return 'res_grid';
            }
            return null;
        }

        if (this._model.levelWon || (this._model.levelFailed && this._failRevealTimer > 0)) return null;

        if (this._workshopEditing) {
            return this._hitTestWorkshopHud(px, py);
        }

        // Top Bar Controls (clean minimalist 4-pill bar + sleek top-right quick-menu popover!)
        this._syncHudLayout();
        const h = this._hud;
        if (this._topMenuOpen) {
            const qm = this._getQuickMenuRect();
            for (let r = 0; r < 5; r++) {
                const ry = qm.y + 10 + r * qm.rowH;
                if (VfxDraw.hitRect(px, py, qm.x + 8, ry, qm.w - 16, qm.rowH - 4)) {
                    return `qm_${r}`;
                }
            }
            if (Math.hypot(px - h.settingsX, py - h.settingsY) <= h.settingsR + 8) return 'settings_btn';
            return 'qm_outside';
        }
        if (VfxDraw.hitRect(px, py, h.topLeftX - 6, h.topY - 6, h.gridHitW + 12, h.topLeftH + 12)) return 'grid_btn';
        if (h.tierW > 0 && VfxDraw.hitRect(px, py, h.tierX - 4, h.tierY - 6, h.tierW + 8, h.tierH + 12)) return 'tier_badge';
        if (this._model.solutionHint !== null && Math.hypot(px - h.hintX, py - h.hintY) <= h.hintR + 8) return 'hint_btn';
        if (Math.hypot(px - h.settingsX, py - h.settingsY) <= h.settingsR + 8) return 'settings_btn';

        // Stalled quick reset pill
        if (this._model.isStalled && VfxDraw.hitRect(px, py, STALL_PILL_X - 6, h.dockPillY - 62 - 6, STALL_PILL_W + 12, STALL_PILL_H + 12)) {
            return 'stalled_btn';
        }

        // Dedicated Star-Hop pill hit area during flight (disabled on pure hand-drawn stages)
        if (this._model.isMidFlightAssistAllowed() && this._model.simulating && !this._liveBulletTime && this._model.activeCannonIdx < 0) {
            if (VfxDraw.hitRect(px, py, h.starHopX - h.starHopW * 0.5 - 4, h.starHopY - h.starHopH * 0.5 - 6, h.starHopW + 8, h.starHopH + 12)) return 'star_hop_btn';
        }

        // Bottom Progressive Floating Artist Palette (recedes smoothly during Flight!)
        if (Math.hypot(px - h.playX, py - h.playY) <= h.playR + 10) return 'play_btn';
        if (Math.hypot(px - h.speedX, py - h.speedY) <= h.speedR + 10) return 'speed_btn';
        if (
            (!this._model.simulating || this._liveBulletTime) &&
            py >= h.dockPillY - 8 &&
            py <= h.dockPillY + h.dockPillH + 12 &&
            px >= h.dockPillX - 6 &&
            px <= h.dockPillX + h.dockPillW + 6
        ) {
            const vis = this._getVisibleDockSlots();
            const visIdx = Math.max(0, Math.min(vis.length - 1, Math.round((px - h.dockBtnX0) / h.dockBtnStep)));
            return `tool_${vis[visIdx]}`;
        }
        return null;
    }

    private _eraseStrokeAtWithJuice(x: number, y: number): boolean {
        const rad = this._getEraserWorldRadius();
        const wasPar = this._model.isParInkEarned();
        if (!this._model.eraseSegmentNear(x, y, rad, !this._eraseUndoPushedThisDrag)) return false;
        this._eraseUndoPushedThisDrag = true;
        this._inkRefundGlint = 1.0;
        this._inkPctPop = 1.0;
        this._previewDirty = true;
        this._eraseHoverIdx = this._model.findStrokeIndexNear(x, y, rad);
        this._sfx.playEraseSwoosh();
        if (!wasPar && this._model.isParInkEarned()) {
            this._parCrownPop = 0.85;
            this._sfx.playParRecover();
        }
        this._vibrate('light');
        return true;
    }

    private _onRightDown(e?: Laya.Event): void {
        this._unlockAudio();
        if (!this._titleDismissed) this._titleDismissed = true;
        const pt = this._getEventVirtual(e);
        const vb = this._vp.virtualBounds;
        this._pointer.x = pt.x;
        this._pointer.y = pt.y;
        this._pointerInCanvas = pt.x >= vb.minX && pt.x <= vb.maxX && pt.y >= vb.minY && pt.y <= vb.maxY;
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
        this._eraseUndoPushedThisDrag = false;
        const wpt = this._virtualToWorld(pt.x, pt.y);
        this._pushEraseRibbonPoint(wpt.x, wpt.y);
        this._eraseHoverIdx = this._model.findStrokeIndexNear(wpt.x, wpt.y, this._getEraserWorldRadius());
        this._eraseStrokeAtWithJuice(wpt.x, wpt.y);
        this._syncCursorStyle();
    }

    private _onRightUp(): void {
        if (!this._rightErasing) return;
        this._rightErasing = false;
        this._eraseUndoPushedThisDrag = false;
        const wpt = this._virtualToWorld(this._pointer.x, this._pointer.y);
        this._eraseHoverIdx =
            this._model.tool === 'erase' && !this._isAnyModalOpen() && !this._isShowingResult()
                ? this._model.findStrokeIndexNear(wpt.x, wpt.y, this._getEraserWorldRadius())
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
                    const barX = SET_L_X + 66;
                    const barW = SET_CARD_W - 132;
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
                    const barX = SET_R_X + 66;
                    const barW = SET_CARD_W - 132;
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
                this._meta.settings.quickShape = !this._meta.settings.quickShape;
                this._meta.settings.screenShake = false;
                this._meta.save();
                this._ui.triggerPop(hit, pt.x, pt.y, CERAMIC_SKY, 34);
                this._uiSfx.playClickPop(this._meta.settings.quickShape ? 1.16 : 0.9);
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
                this._endlessMsPage = this._model.currentEndlessStage >= 15 ? 1 : 0;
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
                const curThemeIdx = Math.max(0, BUDDY_THEMES.findIndex((b) => b.id === this._meta.themeId));
                this._wardrobePreviewIdx = curThemeIdx;
                this._selectedAchIdx = null;
                return;
            }
            if (hit === 'menu_records_tab') {
                this._ui.triggerPop('menu_records_tab', pt.x, pt.y, '#0EA5E9', 48);
                this._uiSfx.playClickPop(1.16);
                if (this._menuView !== 'records') this._menuTabAnim = 0;
                this._menuView = 'records';
                this._selectedAchIdx = null;
                return;
            }
            if (this._menuView === 'records') {
                if (hit === 'rec_sub_ach') {
                    this._recordsSubTab = 'awards';
                    this._uiSfx.playClickPop(1.12);
                    return;
                }
                if (hit === 'rec_sub_daily') {
                    this._recordsSubTab = 'daily';
                    this._uiSfx.playClickPop(1.12);
                    return;
                }
                if (hit === 'ach_prev') {
                    this._awardsPage = (this._awardsPage + 1) % 2;
                    this._uiSfx.playClickPop(1.06);
                    return;
                }
                if (hit === 'ach_next') {
                    this._awardsPage = (this._awardsPage + 1) % 2;
                    this._uiSfx.playClickPop(1.12);
                    return;
                }
                if (hit === 'rec_replay_best') {
                    this._levelMenuOpen = false;
                    this._syncCursorStyle();
                    this._replaySavedBlueprintAction();
                    return;
                }
                if (hit === 'rec_copy_bp') {
                    this._copyCurrentBlueprintAction();
                    return;
                }
                if (hit === 'rec_import_bp') {
                    this._levelMenuOpen = false;
                    this._syncCursorStyle();
                    this._importBlueprintAction();
                    return;
                }
            }
            if (this._menuView === 'workshop') {
                if (hit === 'work_new') {
                    this._uiSfx.playClickPop(1.18);
                    this._levelMenuOpen = false;
                    this._openWorkshopEditor(null);
                    return;
                }
                if (hit === 'work_import') {
                    this._uiSfx.playClickPop(1.14);
                    this._importWorkshopCodeAction();
                    return;
                }
                if (hit && hit.startsWith('work_play_')) {
                    const idx = parseInt(hit.slice(10), 10);
                    const slot = this._meta.customLevels[idx];
                    if (slot) {
                        this._levelMenuOpen = false;
                        this._playWorkshopSlot(slot, false);
                    }
                    return;
                }
                if (hit && hit.startsWith('work_edit_')) {
                    const idx = parseInt(hit.slice(10), 10);
                    const slot = this._meta.customLevels[idx];
                    if (slot) {
                        this._levelMenuOpen = false;
                        this._openWorkshopEditor(slot);
                    }
                    return;
                }
                if (hit && hit.startsWith('work_copy_')) {
                    const idx = parseInt(hit.slice(10), 10);
                    const slot = this._meta.customLevels[idx];
                    if (slot) {
                        this._copyOfflineText(slot.code, `已复制「${slot.name}」离线关卡码!`);
                    }
                    return;
                }
                if (hit && hit.startsWith('work_del_')) {
                    const idx = parseInt(hit.slice(9), 10);
                    const slot = this._meta.customLevels[idx];
                    if (slot) {
                        this._meta.deleteCustomLevel(slot.id);
                        this._uiSfx.playClickPop(0.86);
                        this._showStageToast(`已删除工坊关卡「${slot.name}」`, '#94A3B8', '#F8FAFC', false);
                    }
                    return;
                }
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
                const equipThemeByIdx = (ti: number, popId: string) => {
                    const spec = BUDDY_THEMES[ti];
                    if (!spec) return;
                    this._wardrobePreviewIdx = ti;
                    const prog = this._getLifetimeProgress();
                    if (!isBuddyThemeUnlocked(spec, prog.totalStars, prog.totalCrowns)) {
                        this._ui.triggerPop(popId, pt.x, pt.y, '#94A3B8', 36);
                        this._uiSfx.playClickPop(0.96);
                        const hintMsg = this._meta.settings.language === 'en' ? spec.unlockHintEn : spec.unlockHintZh;
                        this._showStageToast(hintMsg, '#64748B', '#F8FAFC', false);
                        return;
                    }
                    this._meta.setTheme(spec.id, prog.totalStars, prog.totalCrowns);
                    this._rainbowLut.length = 0;
                    this._ui.triggerPop(popId, pt.x, pt.y, spec.hatHighlight, 54);
                    this._sfx.playChime(820, 0.12, 0.14);
                    this._vibrate('light');
                    this._spawnMiniStarConfetti(pt.x, pt.y, 14, 175, true);
                };
                if (hit === 'ward_equip_cta') {
                    const curIdx = this._wardrobePreviewIdx ?? Math.max(0, BUDDY_THEMES.findIndex((b) => b.id === this._meta.themeId));
                    equipThemeByIdx(curIdx, 'ward_equip_cta');
                    return;
                }
                if (hit && hit.startsWith('theme_')) {
                    const ti = parseInt(hit.slice(6), 10);
                    equipThemeByIdx(ti, hit);
                    return;
                }
            }
            if (this._menuView === 'endless') {
                if (hit === 'ms_prev') {
                    this._endlessMsPage = (this._endlessMsPage + 1) % 2;
                    this._uiSfx.playClickPop(1.06);
                    return;
                }
                if (hit === 'ms_next') {
                    this._endlessMsPage = (this._endlessMsPage + 1) % 2;
                    this._uiSfx.playClickPop(1.12);
                    return;
                }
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
            if (hit === 'ch_prev' || hit === 'ch_next') {
                const delta = hit === 'ch_next' ? 1 : -1;
                const nextTab = (this._menuChapterTab + delta + ORBIT_CHAPTERS.length) % ORBIT_CHAPTERS.length;
                this._menuTabAnim = 0;
                this._menuChapterTab = nextTab;
                this._menuKeyIdx = ORBIT_CHAPTERS[nextTab].startIdx;
                this._ui.triggerPop(hit, pt.x, pt.y, ORBIT_CHAPTERS[nextTab].accent, 44);
                this._uiSfx.playClickPop(hit === 'ch_next' ? 1.12 : 1.04);
                return;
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
            if (hit === 'res_copy_bp') {
                this._copyCurrentBlueprintAction();
                return;
            }
            if (hit === 'res_ws_edit' && this._workshopDraft) {
                this._model.levelWon = false;
                this._workshopTesting = false;
                this._workshopEditing = true;
                this._syncWorkshopPreview();
                this._syncCursorStyle();
                return;
            }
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
            if (hit === 'res_ad_ink') {
                const adBtns = this._getFailCardAdButtons();
                this._ui.triggerPop('res_ad_ink', adBtns.inkRect.x + adBtns.inkRect.w * 0.5, adBtns.inkRect.y + adBtns.inkRect.h * 0.5, CERAMIC_GOLD, 38);
                this._uiSfx.playClickPop(1.1);
                void this._requestRewardedBonusInk();
                return;
            }
            if (hit === 'res_ad_skip') {
                const adBtns = this._getFailCardAdButtons();
                this._ui.triggerPop('res_ad_skip', adBtns.skipRect.x + adBtns.skipRect.w * 0.5, adBtns.skipRect.y + adBtns.skipRect.h * 0.5, '#818CF8', 38);
                this._uiSfx.playClickPop(1.05);
                void this._requestRewardedSkipStage();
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

        if (this._workshopEditing) {
            if (hit && this._handleWorkshopHudClick(hit)) return;
            this._handleWorkshopCanvasDown(pt.x, pt.y, tid);
            return;
        }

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
        if (hit === 'qm_outside') {
            this._topMenuOpen = false;
            this._uiSfx.playClickPop(0.86);
            return;
        }
        if (hit === 'qm_0') {
            this._topMenuOpen = false;
            this._sfx.muted = !this._sfx.muted;
            this._uiSfx.muted = this._sfx.muted;
            if (this._sfx.muted) {
                this._sfx.setBgmState('muted');
            } else {
                this._unlockAudio();
                this._syncBgmState();
                this._uiSfx.playClickPop(1.15);
            }
            return;
        }
        if (hit === 'qm_1') {
            this._topMenuOpen = false;
            this._cancelActiveDrag();
            this._uiSfx.playClickPop(1.16);
            if (this._model.playMode === 'daily') {
                this._loadEndlessClean(Math.max(1, this._model.currentEndlessStage));
            } else {
                this._loadDailyClean();
            }
            return;
        }
        if (hit === 'qm_2') {
            this._topMenuOpen = false;
            if (this._meta.bestBlueprints[this._getCurrentStageKey()]) {
                this._replaySavedBlueprintAction();
            } else {
                this._copyCurrentBlueprintAction();
            }
            return;
        }
        if (hit === 'qm_3') {
            this._topMenuOpen = false;
            if (this._workshopTesting && this._workshopDraft) {
                this._workshopTesting = false;
                this._workshopEditing = true;
                this._syncWorkshopPreview();
                this._syncCursorStyle();
            } else {
                this._openJourneyMenu('workshop');
            }
            return;
        }
        if (hit === 'qm_4') {
            this._topMenuOpen = false;
            this._openSettingsModal();
            return;
        }
        if (hit === 'settings_btn') {
            this._ui.triggerPop('settings_btn', h.settingsX, h.settingsY, '#A78BFA', 36);
            this._uiSfx.playClickPop(this._topMenuOpen ? 0.9 : 1.12);
            this._topMenuOpen = !this._topMenuOpen;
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

        // Mid-Flight Interactive Magic + Zero-Swallow Launch Windup Cancel:
        // 0) If touching canvas during the 110ms launch anticipation crouch -> cancel windup seamlessly and fall through to draw/sculpt!
        if (this._launchWindupActive && !this._model.simulating) {
            if (!this._isOverAnyHudElement(pt.x, pt.y)) {
                this._cancelLaunchWindup();
                this._setBuddyScale(1, 1);
            } else {
                return;
            }
        }
        // 1) If Buddy is loaded inside an Aimed Star Cannon -> TAP ANYWHERE TO BLAST IMMEDIATELY!
        // 2) If Buddy is stalled -> one-tap empty canvas resets cleanly back to Edit mode!
        // 3) If Buddy is airborne with Draw tool & ink left -> ENGAGE LIVE BULLET-TIME RESCUE DRAWING!
        // 4) Otherwise -> instant zero-friction reset back to Edit mode!
        if (this._model.simulating) {
            if (!this._isOverAnyHudElement(pt.x, pt.y)) {
                if (this._model.activeCannonIdx >= 0) {
                    this._triggerCannonFireAction();
                    return;
                }
                if (this._model.activeBubbleIdx >= 0 && !this._model.levelWon && !this._model.levelFailed) {
                    this._triggerBubblePopAction();
                    return;
                }
                if (this._model.isStalled && !this._model.levelWon && !this._model.levelFailed) {
                    this._resetFlightToEdit();
                    return;
                }
                if (!this._model.levelWon && !this._model.levelFailed) {
                    this._flightTapPending = true;
                    this._flightTapStartTime = this._time;
                    this._flightTapStartX = pt.x;
                    this._flightTapStartY = pt.y;
                    this._flightTapMoved = false;
                    // Defer Bullet-Time & live rescue stroke until drag >= 10px OR hold >= 140ms so Quick-Tap Star-Hop has ZERO flicker!
                    if (
                        this._model.isMidFlightAssistAllowed() &&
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
                    if (this._model.isMidFlightAssistAllowed() && this._model.starHopCharges > 0) {
                        this._flightTapPending = false;
                        const wTap = this._virtualToWorld(pt.x, pt.y);
                        this._triggerStarHopAction(wTap.x, wTap.y);
                        return;
                    }
                }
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
            const wpt = this._virtualToWorld(pt.x, pt.y);
            const clamped = this._clampDrawPoint(pt.x, pt.y);
            // Only sculpt strokes whose brush kind matches the currently selected brush!
            // Switching brush (e.g. Normal -> Bounce) lets players draw right alongside previous strokes without dragging them.
            const zoomNow = Math.max(1.0, this._lastRenderZoom);
            const endHitR = (this._isTouchPointer ? SCULPT_END_HIT_TOUCH_PX : SCULPT_END_HIT_MOUSE_PX) / zoomNow;
            const midHitR = (this._isTouchPointer ? SCULPT_MID_HIT_TOUCH_PX : SCULPT_MID_HIT_MOUSE_PX) / zoomNow;
            const bestNudge = findSculptTargetForBrush(this._model.strokes, this._model.inkKind, wpt.x, wpt.y, endHitR, midHitR);
            if (bestNudge) {
                this._model.pushUndoSnapshot();
                this._nudgeStroke = bestNudge.stroke;
                this._nudgeEnd = bestNudge.mode;
                this._nudgeAnchorU = bestNudge.u;
                this._nudgeAnchorPt = { x: bestNudge.pt.x, y: bestNudge.pt.y };
                this._nudgeBasePts = bestNudge.stroke.points.map((p) => ({ x: p.x, y: p.y }));
                this._nudgeBaseCost = bestNudge.stroke.cost;
                // Preserve grab offset so touch-lifted drag starts with zero jump from the handle anchor
                this._nudgeGrabOffset = { x: bestNudge.pt.x - clamped.x, y: bestNudge.pt.y - clamped.y };
                this._lastSculptSfxPt = { x: bestNudge.pt.x, y: bestNudge.pt.y };
                this._activeTouchId = tid;
                this._hintRibbonDismissed = true;
                this._sfx.playSnapLock(this._panFromX(bestNudge.pt.x));
                this._vibrate('light');
                return;
            }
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
                const proj = this._clampWorldDrawPoint(bs.x + dx * safeR, bs.y + dy * safeR);
                rawX = proj.x;
                rawY = proj.y;
                this._buddyStartClampFlash = Math.max(this._buddyStartClampFlash, 0.45);
            }
            const snapPt = this._findSnapEndpoint(
                rawX,
                rawY,
                this._model.inkKind,
                (this._isTouchPointer ? SNAP_SAME_BRUSH_TOUCH_PX : SNAP_SAME_BRUSH_MOUSE_PX) / zoomNow,
                true
            );
            const startX = snapPt ? snapPt.x : rawX;
            const startY = snapPt ? snapPt.y : rawY;
            this._inkEmptyFeedbackFired = false;
            this._dragEndSnapPt = null;
            this._wasAboveParOnDrag = this._model.isParInkEarned();
            this._quickShapeStillTimer = 0;
            this._quickShapeSnapped = null;
            this._quickShapeBulgeRatio = 0;
            this._quickShapeAnchorX = pt.x;
            this._quickShapeAnchorY = pt.y;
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
                } else {
                    this._sfx.playDrawTick(this._activeStroke.kind, 180, 0, pan);
                }
            } else {
                this._wasAboveParOnDrag = false;
                const reason = this._model.lastDrawBlockReason;
                const isEn = this._meta.settings.language === 'en';
                if (reason === 'nodraw') {
                    this._triggerNoDrawFeedback(startX, startY, this._model.lastBlockedZoneIdx);
                } else if (reason === 'stroke_limit') {
                    this._ruleBadgePulse = 1.0;
                    this._sfx.playSoftReject();
                    this._vibrate('light');
                    const maxSt = this._model.getMaxStrokes() ?? 1;
                    this._showStageToast(
                        isEn ? `Max ${maxSt} stroke(s) — Undo or Erase first` : `已达限笔上限（限 ${maxSt} 笔，请先撤销或擦除）`,
                        '#DC2626',
                        '#FEF2F2',
                        false
                    );
                } else if (reason === 'midflight_locked') {
                    this._ruleBadgePulse = 1.0;
                    this._sfx.playSoftReject();
                    this._showStageToast(
                        isEn ? 'Pure Hand-Drawn Stage — Mid-Air Rescue Locked' : '纯手绘关：禁用空中补笔救场',
                        '#DC2626',
                        '#FEF2F2',
                        false
                    );
                } else {
                    this._inkEmptyFeedbackFired = true;
                    this._triggerInkEmptyFeedback(rawX, rawY);
                }
            }
        } else {
            if (this._isOverAnyHudElement(pt.x, pt.y)) {
                return;
            }
            this._erasing = true;
            this._eraseUndoPushedThisDrag = false;
            this._activeTouchId = tid;
            const wpt = this._virtualToWorld(pt.x, pt.y);
            this._pushEraseRibbonPoint(wpt.x, wpt.y);
            this._eraseStrokeAtWithJuice(wpt.x, wpt.y);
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

        // Live End-of-Stroke Magnetic Snap detection (cross-brush endpoints + platform/seesaw lips, excluding _activeStroke!)
        let nextEndSnap: Vec2 | null = null;
        if (this._activeStroke.points.length >= 2) {
            const cand = this._findSnapEndpoint(
                drawX,
                drawY,
                this._activeStroke.kind,
                (this._isTouchPointer ? 26 : 22) / Math.max(1.0, this._lastRenderZoom),
                true
            );
            if (cand) {
                const snapSeg = pointToSegmentDistance(bs.x, bs.y, lastPt.x, lastPt.y, cand.x, cand.y);
                if (snapSeg.dist >= safeR - 1.5) {
                    nextEndSnap = cand;
                }
            }
        }
        this._dragEndSnapPt = nextEndSnap;

        // Precision Shift-Ruler OR Active QuickShape Pivot-Aim Mode (Procreate-style live straight/arc drag after hold-snap!)
        let extended = false;
        const dx = drawX - this._lastDrawPt.x;
        const dy = drawY - this._lastDrawPt.y;
        const moveDist = Math.hypot(dx, dy);
        if ((this._shiftHeld || this._quickShapeSnapped !== null) && this._rulerStartPt) {
            const r0 = this._rulerStartPt;
            const rdx = drawX - r0.x;
            const rdy = drawY - r0.y;
            const rTotal = Math.hypot(rdx, rdy);
            if (rTotal >= 8) {
                const mult = INK_COST_MULT[this._activeStroke.kind];
                const budgetWithoutThis = Math.max(0, this._model.getRemainingInk() + this._activeStroke.cost);
                const shapeKind: 'line' | 'arc' = this._shiftHeld ? 'line' : (this._quickShapeSnapped ?? 'line');
                const maxChord = budgetWithoutThis / mult;
                const useChord = Math.min(rTotal, maxChord);
                const tx = r0.x + (rdx / rTotal) * useChord;
                const ty = r0.y + (rdy / rTotal) * useChord;
                const bulge = shapeKind === 'arc' ? this._quickShapeBulgeRatio * useChord : 0;
                const built = this._model.buildQuickShapePoints(r0, { x: tx, y: ty }, shapeKind, bulge);
                let safeOk = built.length * mult <= budgetWithoutThis + 0.8;
                if (safeOk) {
                    const ndzHit = this._model.doesPolylineTouchNoDrawZone(built.points, 3);
                    if (ndzHit >= 0) {
                        safeOk = false;
                        this._triggerNoDrawFeedback(tx, ty, ndzHit);
                    }
                }
                if (safeOk) {
                    for (let i = 1; i < built.points.length; i++) {
                        if (pointToSegmentDistance(bs.x, bs.y, built.points[i - 1].x, built.points[i - 1].y, built.points[i].x, built.points[i].y).dist < safeR - 1.5) {
                            safeOk = false;
                            break;
                        }
                    }
                }
                if (safeOk) {
                    this._activeStroke.points = built.points;
                    this._activeStroke.length = built.length;
                    this._activeStroke.cost = Math.min(budgetWithoutThis, built.length * mult);
                    this._strokeRenderCache.delete(this._activeStroke);
                    extended = moveDist >= 3;
                }
            }
        } else {
            if (Math.hypot(ptX - this._quickShapeAnchorX, ptY - this._quickShapeAnchorY) > 6) {
                this._quickShapeAnchorX = ptX;
                this._quickShapeAnchorY = ptY;
                this._quickShapeStillTimer = 0;
            }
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
            const invD = moveDist > 0.5 ? 1 / moveDist : 0;
            const dirX = invD > 0 ? dx * invD : 1;
            const dirY = invD > 0 ? dy * invD : 0;
            const steepBoostStall = this._activeStroke.kind === 'boost' && invD > 0 && computeBoostSlopeEfficiency(dirY) <= 0.08;
            this._sfx.playDrawTick(this._activeStroke.kind, drawSpeed, prog, panNow, steepBoostStall);
            if (!steepBoostStall) {
                this._sfx.playDrawNote(drawY / H, this._activeStroke.kind, Math.min(1, drawSpeed / 900), panNow);
            }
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
        } else if (this._model.lastDrawBlockReason === 'nodraw') {
            this._triggerNoDrawFeedback(drawX, drawY, this._model.lastBlockedZoneIdx);
        } else if (moveDist >= 8 && this._model.getRemainingInk() < 2.0 && !this._inkEmptyFeedbackFired) {
            this._inkEmptyFeedbackFired = true;
            this._triggerInkEmptyFeedback(drawX, drawY);
        }
    }

    private _triggerNoDrawFeedback(wx: number, wy: number, zoneIdx: number): void {
        const zones = this._model.spec.noDrawZones;
        if (zones && zones.length > 0) {
            if (this._noDrawZoneFlash.length !== zones.length) {
                this._noDrawZoneFlash = zones.map(() => 0);
            }
            if (zoneIdx >= 0 && zoneIdx < this._noDrawZoneFlash.length) {
                this._noDrawZoneFlash[zoneIdx] = 1.0;
            }
        }
        if (this._noDrawFeedbackCooldown <= 0) {
            this._noDrawFeedbackCooldown = 0.42;
            this._ruleBadgePulse = Math.max(this._ruleBadgePulse, 0.75);
            this._spawnBurstRing(wx, wy, '#F43F5E', 24, 0.24);
            this._sfx.playSoftReject();
            this._vibrate('light');
            const isEn = this._meta.settings.language === 'en';
            this._showStageToast(isEn ? 'No-Draw Storm Zone!' : '禁画雷云区：无法落笔穿过', '#7C3AED', '#F5F3FF', false);
        }
    }

    /** Engages deferred mid-flight Bullet-Time & live rescue stroke once drag >= 10px OR hold >= 140ms! */
    private _engageDeferredLiveDraw(curX: number, curY: number): boolean {
        if (!this._flightLiveDrawArmed) return false;
        const tid = this._flightLiveDrawTouchId;
        this._flightLiveDrawArmed = false;
        this._flightLiveDrawTouchId = null;
        if (
            !this._model.isMidFlightAssistAllowed() ||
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
        const clampedTarget = this._clampWorldDrawPoint(
            clamped.x + this._nudgeGrabOffset.x,
            clamped.y + this._nudgeGrabOffset.y
        );
        let tx = clampedTarget.x;
        let ty = clampedTarget.y;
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
        const anchorBase = end === 'start' ? base[0] : end === 'mid' ? this._nudgeAnchorPt : base[n - 1];
        const rawDx = tx - anchorBase.x;
        const rawDy = ty - anchorBase.y;
        const uCenter = this._nudgeAnchorU;
        const midNorm = Math.max(0.2, Math.pow(Math.sin(Math.max(0.05, Math.min(0.95, uCenter)) * Math.PI), 0.72));
        const mult = INK_COST_MULT[st.kind];
        const budgetWithoutThis = Math.max(st.cost, this._model.getRemainingInk() + st.cost);
        const buildPts = (scale: number): { pts: Vec2[]; len: number; cost: number; clipsBuddy: boolean; ndzHit: number } => {
            const pts: Vec2[] = new Array(n);
            const dx = rawDx * scale;
            const dy = rawDy * scale;
            for (let i = 0; i < n; i++) {
                const u = n === 2 ? i : cumLen[i] / totalBaseLen;
                let w = 0;
                if (end === 'end') {
                    if (u >= 0.6) {
                        const t = Math.min(1, (u - 0.6) / 0.4);
                        w = t * t * (3 - 2 * t);
                    }
                } else if (end === 'start') {
                    if (u <= 0.4) {
                        const t = Math.min(1, (0.4 - u) / 0.4);
                        w = t * t * (3 - 2 * t);
                    }
                } else {
                    // Smooth bell-curve mid-stroke bridge sculpting (keeps ramp-lip anchors pinned cleanly!)
                    const env = Math.pow(Math.sin(Math.max(0, Math.min(1, u)) * Math.PI), 0.72);
                    const gauss = Math.exp(-Math.pow((u - uCenter) / 0.34, 2));
                    w = Math.min(1, (env * gauss) / midNorm);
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
            const ndzHit = this._model.doesPolylineTouchNoDrawZone(pts, 3);
            return { pts, len, cost: len * mult, clipsBuddy, ndzHit };
        };
        let cand = buildPts(1.0);
        if (cand.cost > budgetWithoutThis || cand.clipsBuddy || cand.ndzHit >= 0) {
            if (cand.ndzHit >= 0) {
                this._triggerNoDrawFeedback(tx, ty, cand.ndzHit);
            }
            let lo = 0;
            let hi = 1;
            let best = buildPts(0);
            for (let iter = 0; iter < 8; iter++) {
                const mid = (lo + hi) * 0.5;
                const probe = buildPts(mid);
                if (probe.cost <= budgetWithoutThis + 0.5 && !probe.clipsBuddy && probe.ndzHit < 0) {
                    best = probe;
                    lo = mid;
                } else {
                    hi = mid;
                }
            }
            cand = best;
        }
        const wasParBeforeSculpt = this._model.isParInkEarned();
        st.points = cand.pts;
        st.length = cand.len;
        st.cost = Math.min(budgetWithoutThis, cand.cost);
        st.bounceFlash = 0.16;
        const isParAfterSculpt = this._model.isParInkEarned();
        if (!wasParBeforeSculpt && isParAfterSculpt) {
            this._parCrownPop = 0.85;
            this._sfx.playParRecover();
            this._vibrate('light');
        } else if (wasParBeforeSculpt && !isParAfterSculpt) {
            this._sfx.playParDip();
        }
        if (Math.hypot(tx - this._lastSculptSfxPt.x, ty - this._lastSculptSfxPt.y) >= 14) {
            this._lastSculptSfxPt.x = tx;
            this._lastSculptSfxPt.y = ty;
            this._sfx.playSculptTick(ty / H, this._panFromX(tx));
        }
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

        // Workshop Editor live element drag
        if (this._workshopEditing && this._workshopDragRef) {
            this._handleWorkshopCanvasMove(pt.x, pt.y);
            return;
        }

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

        // R10: Smooth Touch-Slide Brush Selection across the Progressive Bottom Artist Dock!
        if (this._dockSliding) {
            this._syncHudLayout();
            const h = this._hud;
            const vis = this._getVisibleDockSlots();
            const brushCount = vis.filter((idx) => idx <= 4).length;
            if (pt.y >= h.dockPillY - 18 && pt.y <= h.dockPillY + h.dockPillH + 16 && pt.x >= h.dockPillX - 8 && pt.x <= h.dockBtnX0 + (brushCount - 0.5) * h.dockBtnStep) {
                const visIdx = Math.max(0, Math.min(brushCount - 1, Math.round((pt.x - h.dockBtnX0) / h.dockBtnStep)));
                const slotIdx = vis[visIdx];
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
            const wpt = this._virtualToWorld(pt.x, pt.y);
            this._eraseHoverIdx = this._model.findStrokeIndexNear(wpt.x, wpt.y, this._getEraserWorldRadius());
        } else {
            this._eraseHoverIdx = -1;
        }

        if (this._flightTapPending && Math.hypot(pt.x - this._flightTapStartX, pt.y - this._flightTapStartY) >= 10) {
            this._flightTapMoved = true;
        }
        if (this._activeStroke) {
            this._extendActiveStrokeTo(pt.x, pt.y);
        } else if (this._erasing || this._rightErasing) {
            const wpt = this._virtualToWorld(pt.x, pt.y);
            this._pushEraseRibbonPoint(wpt.x, wpt.y);
            this._eraseStrokeAtWithJuice(wpt.x, wpt.y);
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
        if (this._workshopDragRef) {
            this._workshopDragRef = null;
            this._activeTouchId = null;
            return;
        }

        // Quick-Tap during Flight while Bullet-Time draw was still deferred (< 140ms & < 10px):
        // Fire Star-Hop if charged, otherwise INSTANT zero-friction rewind back to Edit mode!
        if (this._flightLiveDrawArmed) {
            const tapX = this._flightTapStartX;
            const tapY = this._flightTapStartY;
            this._flightLiveDrawArmed = false;
            this._flightLiveDrawTouchId = null;
            this._flightTapPending = false;
            this._activeTouchId = null;
            if (this._model.simulating && !this._model.levelWon && !this._model.levelFailed) {
                if (this._model.starHopCharges > 0) {
                    const wTap = this._virtualToWorld(tapX, tapY);
                    this._triggerStarHopAction(wTap.x, wTap.y);
                } else {
                    this._resetFlightToEdit();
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
            if (this._model.starHopCharges > 0) {
                const wTap = this._virtualToWorld(tapX, tapY);
                this._triggerStarHopAction(wTap.x, wTap.y);
            } else {
                this._resetFlightToEdit();
            }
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
        // Round 43: tick 3-tier FPS auto-quality monitor on raw frame delta (adjusts particle/sky detail only, NEVER blurs native Retina DPR!)
        this._effectiveQuality = this._qualityGuard.tick(rawDt, this._meta.settings.quality);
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
        // R33: Smooth exponential-damped active brush selection slide in progressive bottom dock!
        const canonicalSlotIdx =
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
        const visDock = this._getVisibleDockSlots();
        const visPosIdx = Math.max(0, visDock.indexOf(canonicalSlotIdx));
        const targetSlideX = this._hud.dockBtnX0 + visPosIdx * this._hud.dockBtnStep;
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
        // Upgrade 1: QuickShape hold-to-snap (respects user Settings -> quickShape toggle; hold still 0.30s -> snaps to crisp line or arc!)
        if (
            !this._isShowcaseMode &&
            this._meta.settings.quickShape &&
            this._activeStroke &&
            !this._shiftHeld &&
            this._quickShapeSnapped === null
        ) {
            const movedPx = Math.hypot(this._pointer.x - this._quickShapeAnchorX, this._pointer.y - this._quickShapeAnchorY);
            if (movedPx <= 6) {
                this._quickShapeStillTimer += dt;
                if (this._quickShapeStillTimer >= 0.3) {
                    const bs = this._liveBulletTime ? this._model.ball : this._model.spec.ballStart;
                    const snapped = this._model.trySnapStrokeQuickShape(this._activeStroke, bs, ORBIT_BALL_RADIUS + 10);
                    if (snapped) {
                        this._quickShapeSnapped = snapped.kind;
                        const p0 = this._activeStroke.points[0];
                        const pEnd = this._activeStroke.points[this._activeStroke.points.length - 1];
                        const chord = Math.max(1, Math.hypot(pEnd.x - p0.x, pEnd.y - p0.y));
                        this._quickShapeBulgeRatio = snapped.kind === 'arc' ? snapped.signedBulge / chord : 0;
                        this._rulerStartPt = { x: p0.x, y: p0.y };
                        this._strokeRenderCache.delete(this._activeStroke);
                        this._previewDirty = true;
                        this._previewThrottleAccum = 1;
                        this._sfx.playQuickShapeSnap(this._panFromX(pEnd.x));
                        this._vibrate('light');
                        const isEn = this._meta.settings.language === 'en';
                        this._showStageToast(
                            snapped.kind === 'line'
                                ? isEn ? 'Straight Bridge Snapped' : '直线已校直'
                                : isEn ? 'Smooth Arc Snapped' : '弧线已校直',
                            this._activeStroke.color,
                            '#FFFFFF',
                            false
                        );
                    } else {
                        this._quickShapeStillTimer = 0;
                    }
                }
            } else {
                this._quickShapeAnchorX = this._pointer.x;
                this._quickShapeAnchorY = this._pointer.y;
                this._quickShapeStillTimer = 0;
            }
        }
        // Round 4: Idle pondering micro-life timer in Edit mode (reset on any stroke, click, launch, or modal)
        if (!this._model.simulating && !this._model.levelWon && !this._model.levelFailed && !this._activeStroke && !this._isAnyModalOpen()) {
            this._idleThinkTimer = Math.min(30, this._idleThinkTimer + dt);
        } else {
            this._idleThinkTimer = 0;
        }
        const atParNow = this._model.isParInkEarned();
        this._ads.syncBannerVisibility(this._levelMenuOpen && !this._isShowcaseMode && !this._settingsOpen && !this._storyModal);
        if (atParNow !== this._prevAtParInk) {
            this._prevAtParInk = atParNow;
            if (!this._model.simulating && !this._isAnyModalOpen()) {
                this._parCrossPulse = 1.0;
                this._sfx.playChime(atParNow ? 880 : 440, 0.06, 0.08);
            }
        }
        if (this._parCrossPulse > 0) {
            this._parCrossPulse = Math.max(0, this._parCrossPulse - dt * 2.4);
        }
        if (this._winLockPulse > 0) {
            this._winLockPulse = Math.max(0, this._winLockPulse - dt * 1.9);
        }
        for (let gi = 0; gi < this._gateUnlockWave.length; gi++) {
            if (this._gateUnlockWave[gi] > 0) {
                this._gateUnlockWave[gi] = Math.max(0, this._gateUnlockWave[gi] - dt * 2.1);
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

        // Pure uninterrupted gameplay physics: disable automatic hitstop freezes & cinematic slow-mo pauses
        this._hitstop = 0;
        this._slowMoTimer = 0;
        const inSlowMo = this._liveBulletTime;
        this._sfx.setSlowMoFilter(inSlowMo);
        if (this._liveBulletTime) {
            this._bulletTimeSand = Math.max(0, this._bulletTimeSand - dt);
            if (this._bulletTimeSand <= 0) {
                this._cancelActiveDrag(true, false);
            }
        }
        this._bulletTimeAlpha += ((this._liveBulletTime ? 1 : 0) - this._bulletTimeAlpha) * Math.min(1, dt * 16);
        if (this._inkRefillFlash > 0) this._inkRefillFlash = Math.max(0, this._inkRefillFlash - dt * 2.6);
        if (this._noDrawFeedbackCooldown > 0) this._noDrawFeedbackCooldown = Math.max(0, this._noDrawFeedbackCooldown - dt);
        if (this._ruleBadgePulse > 0) this._ruleBadgePulse = Math.max(0, this._ruleBadgePulse - dt * 2.4);
        for (let zi = 0; zi < this._noDrawZoneFlash.length; zi++) {
            if (this._noDrawZoneFlash[zi] > 0) {
                this._noDrawZoneFlash[zi] = Math.max(0, this._noDrawZoneFlash[zi] - dt * 2.8);
            }
        }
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

        // Pure-flow uninterrupted physics: zero artificial hitstop freezes & zero forced slow-mo (player-held Bullet-Time remains 100% responsive!)
        this._hitstop = 0;
        this._slowMoTimer = 0;
        if (this._bufferedActionTimer > 0) {
            this._bufferedActionTimer = Math.max(0, this._bufferedActionTimer - dt);
            if (this._bufferedActionTimer <= 0) this._bufferedAction = null;
        }
        if (this._bufferedAction) {
            const act = this._bufferedAction;
            this._bufferedAction = null;
            this._bufferedActionTimer = 0;
            if (act === 'play') this._togglePlayAction();
            else if (act === 'undo') this._undoAction();
            return;
        }

        const simDt = this._liveBulletTime ? dt * BULLET_TIME_SCALE : dt;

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

            if (ev.goalOverspeed) {
                this._lastRunOverspeed = true;
                this._sfx.playOverspeedSkim(panNow);
                this._spawnSparks(this._model.ball.x, this._model.ball.y, '#FDE047', 10);
                this._vibrate('medium');
                const isEnSpd = this._meta.settings.language === 'en';
                this._showStageToast(
                    isEnSpd ? 'Too fast · Shorten Boost!' : '入轨太快 · 缩短加速带！',
                    '#D97706',
                    '#FFFBEB',
                    false
                );
            }

            if (ev.seesawCreak) {
                this._sfx.playSeesawCreak(this._panFromX(ev.seesawCreak.x), ev.seesawCreak.intensity);
                if (ev.seesawCreak.intensity >= 0.55) this._vibrate('light');
            }
            if (ev.boulderImpact) {
                const bImp = ev.boulderImpact;
                const bNorm = Math.max(0.25, Math.min(1, bImp.speed / 360));
                this._sfx.playBoulderTap(this._panFromX(bImp.x), bNorm);
                this._spawnCloudPoofs(bImp.x, bImp.y, 0, -1, '#CBD5E1', bImp.hitBuddy ? 6 : 4);
                if (bImp.hitBuddy) {
                    this._vibrate('medium');
                } else if (bNorm >= 0.6) {
                    this._vibrate('light');
                }
            }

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
            if (ev.bubbleCaptured) {
                const bc = ev.bubbleCaptured;
                this._sfx.playBubbleCapture(this._panFromX(bc.x));
                this._vibrate('light');
                this._setBuddyScale(0.86, 1.18, 0);
                this._spawnBurstRing(bc.x, bc.y, bc.color, 54, 0.28);
                this._spawnSparks(bc.x, bc.y, '#E0F2FE', 8);
                this._spawnTrickCallout(isEn ? 'BUBBLE FLOAT ↑' : '云泡浮升 ↑', bc.x, bc.y - 34, bc.color, '#ECFEFF', '#0E7490');
            }
            if (ev.bubblePopped) {
                this._onBubblePoppedJuice(ev.bubblePopped);
            }
            if (ev.spinnerHit) {
                const sh = ev.spinnerHit;
                this._sfx.playSpinnerBat(this._panFromX(sh.x), sh.bouncy);
                this._vibrate(sh.bouncy ? 'medium' : 'light');
                this._punchCamera(0, -1, sh.bouncy ? 5.6 : 3.2);
                this._spawnBurstRing(sh.x, sh.y, sh.color, sh.bouncy ? 52 : 36, 0.24);
                this._spawnSparks(sh.x, sh.y, sh.color, sh.bouncy ? 11 : 6);
                this._spawnTrickCallout(
                    sh.bouncy ? (isEn ? 'PINWHEEL LAUNCH!' : '弹力风车!') : isEn ? 'WINDMILL SCOOP!' : '风车抛射!',
                    sh.x,
                    sh.y - 34,
                    sh.color,
                    sh.bouncy ? '#FDF2F8' : '#F0F9FF',
                    sh.bouncy ? '#BE185D' : '#0369A1'
                );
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
                this._ads.recordWin();
                const stageKey = this._getCurrentStageKey();
                const inkUsedPct = this._model.getInkUsedPct();
                const oneStroke = this._model.isOneStrokeClear();
                const blueprintCode = encodeStrokesBlueprint(this._model.strokes);
                const effRes = this._meta.recordOfflineVictory({
                    stageKey,
                    stars: Math.max(1, this._model.getCollectedStarCount()),
                    inkUsedPct,
                    parInkRatio: this._model.getParInkRatio(),
                    oneStroke,
                    blueprintCode,
                    dailyDateKey: this._model.playMode === 'daily' ? this._model.dailyDateKey : undefined,
                });
                this._lastVictoryEfficiency = {
                    inkUsedPct,
                    percentile: effRes.percentile,
                    newBestInk: effRes.isNewBestInk,
                    oneStroke,
                    stageKey,
                };
                if (this._workshopTesting && this._workshopDraft && this._workshopSlotId) {
                    const code = encodeWorkshopLevel(this._workshopDraft);
                    this._meta.saveCustomLevel({
                        id: this._workshopSlotId,
                        name: this._workshopDraft.name,
                        code,
                        verified: true,
                        createdAt: Date.now(),
                    });
                }
                this._hitstop = 0;
                this._slowMoTimer = 0;
                this._sfx.playVictory();
                this._vibrate('heavy');
                this._setBuddyScale(1.18, 0.86, 0);
                this._buddyRig.applyImpact(0, -1, 0.75, 0);
                if (!parBefore && this._isStageParEarned()) {
                    this._parCrownPop = 1.0;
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

        // 2. Responsive larger camera framing target per state (centered in playable HUD-safe band)
        const base = this._computeBaseWorldFrame();
        let targetX = base.x;
        let targetY = base.y;
        let targetZoom = base.zoom;
        let posRate = 7.0;
        let zoomRate = 5.5;

        if (this._model.levelWon && !this._isShowcaseMode) {
            const goalPl = this._model.spec.planets.find((p) => p.isGoal);
            targetZoom = Math.min(1.42, base.zoom + 0.1);
            targetX = goalPl ? base.x + (goalPl.x - base.x) * 0.55 : base.x;
            targetY = goalPl ? base.y + (goalPl.y - base.y) * 0.55 : base.y;
            posRate = 3.2;
            zoomRate = 3.8;
        } else if (this._model.levelFailed && !this._isShowcaseMode) {
            // Gently frame & hold onto Buddy's crash spot during the dramatic 0.38s Fail Reveal beat!
            const cp = this._model.lastCrashPos ?? { x: this._model.ball.x, y: this._model.ball.y };
            targetZoom = Math.min(1.36, base.zoom + 0.05);
            targetX = base.x + (Math.max(80, Math.min(W - 80, cp.x)) - base.x) * 0.36;
            targetY = base.y + (Math.max(80, Math.min(H - 80, cp.y)) - base.y) * 0.36;
            posRate = 5.4;
            zoomRate = 4.6;
        } else if (this._model.simulating && !this._model.levelFailed && !this._isShowcaseMode) {
            const b = this._model.ball;
            const speed = Math.hypot(b.vx, b.vy);
            const bounceLeadY = this._trailBounceTint * Math.min(0, b.vy * 0.08);
            const leadX = Math.max(0, Math.min(W, b.x + b.vx * 0.145));
            const leadY = Math.max(0, Math.min(H, b.y + b.vy * 0.145 + bounceLeadY));
            targetX = base.x + (leadX - base.x) * 0.16;
            targetY = base.y + (leadY - base.y) * 0.16;

            // Silky anticipatory camera framing blend toward Sunny Goal Planet when entering its gravity well!
            const goalPlLead = this._model.spec.planets.find((p) => p.isGoal);
            if (goalPlLead && this._trailGoalWellTint > 0.06) {
                const gw = Math.min(0.24, this._trailGoalWellTint * 0.24);
                targetX += (goalPlLead.x - targetX) * gw;
                targetY += (goalPlLead.y - targetY) * gw;
            }

            // Subtle slingshot/boost speed zoom-bias + Goal-Well anticipation zoom atop enlarged base framing!
            const speedZoom = Math.min(0.045, Math.max(0, (speed - 280) / 560) * 0.045);
            const goalWellZoom = this._trailGoalWellTint * 0.04;
            const desiredZoom = Math.min(1.38, base.zoom + Math.max(speedZoom, goalWellZoom));

            // Comfort-frame check across Buddy, uncollected stars, and Goal Planet using full safe viewport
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
            const vb = this._vp
                ? this._vp.virtualBounds
                : { minX: 0, minY: 0, maxX: W, maxY: H, width: W, height: H };
            const safeW = Math.max(640, vb.width - 64);
            const safeH = Math.max(360, this._hud.dockPillY - (this._hud.topY + this._hud.topLeftH) - 24);
            const spanX = Math.max(1, maxX - minX + 150);
            const spanY = Math.max(1, maxY - minY + 135);
            const maxSafeZoom = Math.max(1.0, Math.min(safeW / spanX, safeH / spanY));
            targetZoom = Math.max(Math.min(base.zoom, maxSafeZoom), Math.min(desiredZoom, maxSafeZoom));
            posRate = 4.6;
            zoomRate = 3.8;
        } else if (!this._model.levelFailed) {
            // Edit mode locks directly to responsive enlarged safe framing for zero-drift drawing accuracy!
            this._camX = base.x;
            this._camY = base.y;
            this._camZoom = base.zoom;
        }

        if (this._model.simulating || this._model.levelWon || this._model.levelFailed) {
            this._camZoom += (targetZoom - this._camZoom) * Math.min(1, dt * zoomRate);
            this._camZoom = Math.max(1.0, this._camZoom);
            const clampedTargetX = Math.max(140, Math.min(W - 140, targetX));
            const clampedTargetY = Math.max(120, Math.min(H - 120, targetY));
            this._camX += (clampedTargetX - this._camX) * Math.min(1, dt * posRate);
            this._camY += (clampedTargetY - this._camY) * Math.min(1, dt * posRate);
            this._camX = Math.max(140, Math.min(W - 140, this._camX));
            this._camY = Math.max(120, Math.min(H - 120, this._camY));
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

    private _spawnBurstRing(_x: number, _y: number, _color: string, _maxR: number, _dur = 0.24): void {}
    private _spawnPortalPrismArc(_fx: number, _fy: number, _tx: number, _ty: number, _c: string): void {}
    private _spawnStarMagnetPop(_x: number, _y: number): void {}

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
        // Button 4/5 (LB/RB): Cycle allowed brushes (normal / bounce / boost / magnet)
        if ((pressed & ((1 << 4) | (1 << 5))) && !this._isAnyModalOpen() && !this._isShowingResult()) {
            const order: readonly InkKind[] = ['normal', 'bounce', 'boost', 'magnet'];
            const idx = Math.max(0, order.indexOf(this._model.inkKind));
            const dir = pressed & (1 << 5) ? 1 : -1;
            for (let step = 1; step <= order.length; step++) {
                const nextIdx = (idx + dir * step + order.length) % order.length;
                if (this._model.isInkAllowed(order[nextIdx])) {
                    this._selectBrush(order[nextIdx], nextIdx, 1.0 + nextIdx * 0.14);
                    break;
                }
            }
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

    private _spawnSparks(_x: number, _y: number, _color: string, _count: number): void {}
    private _spawnCrystalShards(_x: number, _y: number, _count: number): void {}
    private _spawnGatePrismShards(_ax: number, _ay: number, _bx: number, _by: number): void {}
    private _spawnCloudPoofs(_x: number, _y: number, _dx: number, _dy: number, _c: string, _n: number): void {}
    private _spawnBoostStreaks(_x: number, _y: number, _vx: number, _vy: number): void {}
    private _spawnVictoryFountain(_x: number, _y: number, _count: number): void {}
    private _spawnRollingContactMote(_x: number, _y: number, _vx: number, _vy: number, _nx: number, _ny: number, _k?: string): void {}
    private _spawnPaintDroplets(_x: number, _y: number, _dx: number, _dy: number, _s: number, _c: string, _n: number): void {}
    private _spawnMiniStarConfetti(_x: number, _y: number, _count: number, _maxS = 240, _ss = false): void {}
    private _spawnGoldenSparkleBurst(_x: number, _y: number, _count: number, _ss = false): void {}
    private _spawnGoldenMiniCrownBurst(_x: number, _y: number, _count = 8): void {}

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

        // 1. Clean Serene Sky Layer (screen space over static _skyBgLayer — edges never expose!)
        const skyG = this._skyLayer.graphics;
        skyG.clear();
        this._drawRainbowSkyEffects(skyG);

        // 2. Dedicated World Camera Sprite (native Laya Sprite pivot/pos/scale guarantees 100% locked nested transforms & pixel-exact drawing!)
        const interpCamX = this._prevCamX + (this._camX - this._prevCamX) * alpha;
        const interpCamY = this._prevCamY + (this._camY - this._prevCamY) * alpha;
        const interpCamZoom = this._prevCamZoom + (this._camZoom - this._prevCamZoom) * alpha;
        const renderZoom = Math.max(1.0, interpCamZoom);
        const renderCamX = Math.max(140, Math.min(W - 140, interpCamX));
        const renderCamY = Math.max(120, Math.min(H - 120, interpCamY));
        this._lastRenderCamX = renderCamX;
        this._lastRenderCamY = renderCamY;
        this._lastRenderZoom = renderZoom;

        this._worldLayer.pivot(renderCamX, renderCamY);
        this._worldLayer.pos(W * 0.5, H * 0.5);
        this._worldLayer.scale(renderZoom, renderZoom);

        const wg = this._worldLayer.graphics;
        wg.clear();

        // Interpolated Buddy world position shared across planet eye-tracking & world reactions
        const bInterp = this._model.ball;
        const buddyX = bInterp.prevX + (bInterp.x - bInterp.prevX) * alpha;
        const buddyY = bInterp.prevY + (bInterp.y - bInterp.prevY) * alpha;

        // 2a. Cosmic Wind Gust Corridors
        if (this._model.spec.winds) {
            for (const wz of this._model.spec.winds) {
                this._drawWindZone(wg, wz, buddyX, buddyY);
            }
        }

        // 2b. Forbidden No-Draw Storm Zones (禁画雷云区)
        if (this._model.spec.noDrawZones) {
            for (let zi = 0; zi < this._model.spec.noDrawZones.length; zi++) {
                this._drawNoDrawZone(wg, this._model.spec.noDrawZones[zi], zi);
            }
        }

        // 3. Clean Cel-Shaded Gravity Planets
        for (const pl of this._model.spec.planets) {
            this._drawPlanet(wg, pl, buddyX, buddyY);
        }

        // 4. Wormhole Portals
        if (this._model.spec.portals) {
            for (let pi = 0; pi < this._model.spec.portals.length; pi++) {
                this._drawPortalPair(wg, this._model.spec.portals[pi], pi);
            }
        }

        // 5. Orbital Diamond Switches & Laser Gates
        if (this._model.spec.gates) {
            const predSwitches = !this._model.simulating ? this._previewData.switchHits : [];
            for (let gi = 0; gi < this._model.spec.gates.length; gi++) {
                this._drawSwitchGate(
                    wg,
                    this._model.spec.gates[gi],
                    this._model.gateUnlocked[gi] === true,
                    predSwitches.includes(gi),
                    gi
                );
            }
        }

        // 5b. Interactive Physics Mechanics (Gravity Flips, Boost Rings, Bumpers, Cannons, Splitters, Bombs)
        if (this._model.spec.gravFlips) {
            for (let fi = 0; fi < this._model.spec.gravFlips.length; fi++) {
                this._drawGravityFlipRing(wg, this._model.spec.gravFlips[fi], fi);
            }
        }
        if (this._model.spec.boostRings) {
            for (let ri = 0; ri < this._model.spec.boostRings.length; ri++) {
                this._drawBoostRing(wg, this._model.spec.boostRings[ri], ri);
            }
        }
        if (this._model.spec.bumpers) {
            for (let bi = 0; bi < this._model.spec.bumpers.length; bi++) {
                this._drawPinballBumper(wg, this._model.spec.bumpers[bi], bi);
            }
        }
        if (this._model.spec.cannons) {
            for (let ci = 0; ci < this._model.spec.cannons.length; ci++) {
                this._drawStarCannon(wg, this._model.spec.cannons[ci], ci);
            }
        }
        if (this._model.spec.splitters) {
            for (let si = 0; si < this._model.spec.splitters.length; si++) {
                this._drawPrismSplitter(wg, this._model.spec.splitters[si], si);
            }
        }
        if (this._model.spec.bombs) {
            for (let bi = 0; bi < this._model.spec.bombs.length; bi++) {
                this._drawStarBomb(wg, this._model.spec.bombs[bi], bi);
            }
        }
        if (this._model.spec.bubbles) {
            for (let bi = 0; bi < this._model.spec.bubbles.length; bi++) {
                this._drawBubbleLift(wg, this._model.spec.bubbles[bi], bi);
            }
        }
        if (this._model.spec.spinners) {
            for (let si = 0; si < this._model.spec.spinners.length; si++) {
                this._drawStarSpinner(wg, this._model.spec.spinners[si], si, alpha);
            }
        }

        // 6. Platforms, Bouncy Clouds & Pure Physics Seesaws / Boulders
        for (let pi = 0; pi < this._model.spec.platforms.length; pi++) {
            this._drawPlatform(wg, this._model.spec.platforms[pi], pi);
        }
        if (this._model.spec.seesaws) {
            for (let si = 0; si < this._model.spec.seesaws.length; si++) {
                const st = this._model.seesawStates[si];
                if (st) this._drawSeesaw(wg, this._model.spec.seesaws[si], st, alpha);
            }
        }
        for (let bi = 0; bi < this._model.boulderStates.length; bi++) {
            this._drawBoulder(wg, this._model.boulderStates[bi], alpha);
        }

        // 7. Amethyst Crystals & Clean Collectible Stars
        for (let ci = 0; ci < this._model.spec.crystals.length; ci++) {
            this._drawCrystal(wg, this._model.spec.crystals[ci], ci, buddyX, buddyY);
        }
        const previewHits = !this._model.simulating ? this._previewData.starHits : [];
        for (let i = 0; i < this._model.stars.length; i++) {
            const st = this._model.stars[i];
            if (!st.collected) this._drawStar(wg, st.x, st.y, 21, previewHits.includes(i));
        }

        // 8. Clean Edit-Mode Ghost Trail + Trajectory Guide + Solver Hint Blueprint (supports multi-stroke!)
        if (!this._model.simulating && !this._model.levelWon && !this._model.levelFailed) {
            this._drawGhostAndPreview(wg);
            if (this._model.hintRevealed) {
                const hints =
                    this._model.solutionHintStrokes.length > 0
                        ? this._model.solutionHintStrokes
                        : this._model.solutionHint
                          ? [this._model.solutionHint]
                          : [];
                for (let hi = 0; hi < hints.length; hi++) {
                    this._drawHintStroke(wg, hints[hi], hi + 1, hints.length);
                }
            }
        } else if (this._liveBulletTime && this._livePreviewData) {
            this._drawLiveBulletTimePreview(wg, this._livePreviewData);
        }

        // 9. Crisp Pastel Ink Strokes & Seamless Snap Joints (+ subtle clean sculpt handle when dragging)
        for (let i = 0; i < this._model.strokes.length; i++) {
            this._drawInkStroke(wg, this._model.strokes[i], i === this._eraseHoverIdx);
        }
        this._drawStrokeJointBeads(wg);
        if (this._nudgeStroke && this._nudgeStroke.points.length >= 2) {
            const pts = this._nudgeStroke.points;
            const hp =
                this._nudgeEnd === 'start'
                    ? pts[0]
                    : this._nudgeEnd === 'end'
                      ? pts[pts.length - 1]
                      : pts[Math.max(0, Math.min(pts.length - 1, Math.round((pts.length - 1) * this._nudgeAnchorU)))];
            wg.drawCircle(hp.x, hp.y, 7.2, '#FFFFFF', this._nudgeStroke.color, 2.6);
            wg.drawCircle(hp.x, hp.y, 2.6, this._nudgeStroke.color);
        }

        // 9b. Clean Eraser Sweep Ribbon
        if (!this._model.simulating && !this._model.levelWon && this._eraseRibbonCount >= 2) {
            this._drawEraseSweepRibbon(wg);
        }

        // 10. Hero Buddy, Twin Buddy & Clones (or Highlight Replay)
        if (this._replayActive) {
            this._drawReplayActors(wg);
        } else {
            this._drawCloneBuddies(wg, alpha);
            if (this._model.twinState) {
                this._drawTwinBuddy(wg, this._model.twinState, alpha);
            }
            this._drawTripoBuddyHero(wg, alpha);
            if (this._model.activeBubbleIdx >= 0 && !this._model.levelWon && !this._model.levelFailed) {
                this._drawActiveBuddyBubble(wg, buddyX, buddyY);
            }
        }

        // 11. Rock-Steady Screen-Space UI Layer (HUD, cursor, modals — zero atmospheric rim glare or arcade callouts!)
        const g = this._layer.graphics;
        g.clear();

        this._drawBulletTimeAndGravityOverlay(g);
        this._drawHud(g);
        this._drawLiveComboAndHopHud(g);
        if (this._replayActive) {
            this._drawReplayBanner(g);
        }

        // Feather-Light Floating Title Crest on First Boot
        if (this._titleOverlayAlpha > 0.01 && !this._isAnyModalOpen() && !this._isShowingResult()) {
            this._drawStorybookTitleCrest(g);
        }

        // Clean Canvas Brush / Eraser Cursor + Out-of-Ink Micro-Pill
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

        if (this._achBanner) {
            this._drawAchievementBanner(g);
        }

        if (this._stageTransitionTimer > 0) {
            const biome = SKY_BIOMES[Math.max(0, Math.min(SKY_BIOMES.length - 1, this._activeBiomeIdx < 0 ? 0 : this._activeBiomeIdx))];
            const vb = this._vp.virtualBounds;
            const ft = Math.max(0, Math.min(1, this._stageTransitionTimer / STAGE_TRANSITION_DUR));
            const ease = ft * ft;
            VfxDraw.withAlpha(g, ease * 0.42, () => {
                g.drawRect(vb.minX - 4, vb.minY - 4, vb.width + 8, vb.height + 8, biome.horizonTint);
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
        const ink = '#4E4760';

        // Clean Upper-Left Storybook Celestial Body (Pastel Saturn / Crescent Moon) — zero skybeams, aurora veils, or noisy silhouettes!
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

    /** Pure Serene Sky: clean pastel cel Saturn/Moon, subtle horizon cloud bank & soft drifting clouds (zero clutter VFX!). */
    private _drawRainbowSkyEffects(g: Laya.Graphics): void {
        const px = this._skyParallaxX;
        const py = this._skyParallaxY;
        const biomeIdx = Math.max(0, Math.min(SKY_BIOMES.length - 1, this._activeBiomeIdx < 0 ? 0 : this._activeBiomeIdx));
        const biome = SKY_BIOMES[biomeIdx];
        const farX = px * 0.18;
        const farY = py * 0.18;

        this._drawBackgroundCelestialVista(g, biomeIdx, px, py);

        const vb = this._vp.virtualBounds;
        const skySpanW = vb.width + 220;
        const skyMinX = vb.minX - 110;

        // Clean continuous rolling horizon cloud-bank spanning edge-to-edge across 20:9 phones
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
        VfxDraw.withAlpha(g, 0.15, () => {
            g.drawPoly(0, 0, ridgePts, biome.horizonTint);
        });

        // Clean soft rounded-puff drifting clouds (batched & viewport-culled)
        const midX = px * 0.42;
        const midY = py * 0.42;
        let visClouds = 0;
        const visMinX = vb.minX - 96;
        const visMaxX = vb.maxX + 96;
        for (let i = 0; i < SKY_CLOUDS.length; i++) {
            const c = SKY_CLOUDS[i];
            const cx = ((((c.x - skyMinX + this._time * (5.2 + (i % 5) * 1.1)) % skySpanW) + skySpanW) % skySpanW) + skyMinX + midX;
            if (cx < visMinX || cx > visMaxX) continue;
            this._cloudX[visClouds] = cx;
            this._cloudY[visClouds] = c.y + Math.sin(this._time * 0.75 + i * 1.7) * 2.4 + midY;
            this._cloudS[visClouds] = c.s;
            visClouds++;
        }
        if (visClouds > 0) {
            g.save();
            g.alpha(0.3);
            for (let i = 0; i < visClouds; i++) {
                const cx = this._cloudX[i], cy = this._cloudY[i], s = this._cloudS[i];
                g.drawCircle(cx, cy + 7 * s, 26 * s, biome.cloudShadow);
                g.drawCircle(cx - 24 * s, cy + 12 * s, 19 * s, biome.cloudShadow);
                g.drawCircle(cx + 25 * s, cy + 12 * s, 21 * s, biome.cloudShadow);
                g.drawPath(cx - 34 * s, cy + 8 * s, roundRectPath(68 * s, 21 * s, 10.5 * s), { fillStyle: biome.cloudShadow });
            }
            g.restore();
            g.save();
            g.alpha(0.88);
            for (let i = 0; i < visClouds; i++) {
                const cx = this._cloudX[i], cy = this._cloudY[i], s = this._cloudS[i];
                g.drawCircle(cx - 24 * s, cy + 7 * s, 19 * s, '#FFFFFF');
                g.drawCircle(cx + 25 * s, cy + 7 * s, 21 * s, '#FFFFFF');
                g.drawCircle(cx - 8 * s, cy - 1 * s, 24 * s, '#FFFFFF');
                g.drawCircle(cx + 9 * s, cy + 2 * s, 22 * s, '#FFFFFF');
                g.drawPath(cx - 36 * s, cy + 5 * s, roundRectPath(72 * s, 20 * s, 10 * s), { fillStyle: '#FFFFFF' });
            }
            g.restore();
        }
    }

    /** Storybook cel-art No-Draw Storm Zone (禁画雷云区): soft plum tint, subtle diagonal hatch, animated marching border & crossed-pen chip. */
    private _drawNoDrawZone(g: Laya.Graphics, z: NoDrawZone, idx: number): void {
        const flash = this._noDrawZoneFlash[idx] ?? 0;
        const r = Math.min(22, z.w * 0.16, z.h * 0.16);
        const fillCol = flash > 0.05 ? '#F43F5E' : '#7C3AED';
        const lineCol = flash > 0.05 ? '#E11D48' : '#7C3AED';
        const baseAlpha = 0.095 + flash * 0.15;

        // 1. Soft tinted storm wash
        VfxDraw.withAlpha(g, baseAlpha, () => {
            g.drawPath(z.x, z.y, roundRectPath(z.w, z.h, r), { fillStyle: fillCol });
        });

        // 2. Clean 45° diagonal hatch clipped strictly inside the box bounds
        const spacing = 26;
        const inset = 6;
        const xMin = z.x + inset;
        const xMax = z.x + z.w - inset;
        const yMin = z.y + inset;
        const yMax = z.y + z.h - inset;
        const spanW = xMax - xMin;
        const spanH = yMax - yMin;
        if (spanW > 12 && spanH > 12) {
            VfxDraw.withAlpha(g, 0.11 + flash * 0.16, () => {
                for (let d = -spanH; d < spanW; d += spacing) {
                    const lx0 = Math.max(xMin, xMin + d);
                    const ly0 = yMin + (lx0 - (xMin + d));
                    const lx1 = Math.min(xMax, xMin + d + spanH);
                    const ly1 = yMin + (lx1 - (xMin + d));
                    if (lx1 - lx0 > 4 && ly0 <= yMax && ly1 >= yMin) {
                        g.drawLine(lx0, Math.min(yMax, Math.max(yMin, ly0)), lx1, Math.min(yMax, Math.max(yMin, ly1)), lineCol, 1.8);
                    }
                }
            });
        }

        // 3. Animated marching dashed perimeter border
        const dash = 12;
        const gap = 9;
        const period = dash + gap;
        const phase = (this._time * 22) % period;
        const drawDashedSeg = (ax: number, ay: number, bx: number, by: number): void => {
            const dx = bx - ax;
            const dy = by - ay;
            const len = Math.hypot(dx, dy);
            if (len < 2) return;
            const ux = dx / len;
            const uy = dy / len;
            for (let pos = -phase; pos < len; pos += period) {
                const s0 = Math.max(0, pos);
                const s1 = Math.min(len, pos + dash);
                if (s1 - s0 > 1.5) {
                    g.drawLine(ax + ux * s0, ay + uy * s0, ax + ux * s1, ay + uy * s1, lineCol, 2.4 + flash * 1.1);
                }
            }
        };
        VfxDraw.withAlpha(g, 0.62 + flash * 0.34, () => {
            drawDashedSeg(z.x + r, z.y, z.x + z.w - r, z.y);
            drawDashedSeg(z.x + z.w, z.y + r, z.x + z.w, z.y + z.h - r);
            drawDashedSeg(z.x + z.w - r, z.y + z.h, z.x + r, z.y + z.h);
            drawDashedSeg(z.x, z.y + z.h - r, z.x, z.y + r);
        });

        // 4. Compact storybook badge pill inside the zone (crossed-circle + "禁画区"),
        // choosing the cleanest anchor so crystals/stars never cover the label.
        if (z.w >= 110 && z.h >= 60) {
            const isEn = this._meta.settings.language === 'en';
            const chipW = isEn ? 88 : 74;
            const chipH = 24;
            const halfW = chipW * 0.5;
            const padX = Math.min(z.w * 0.5, halfW + 12);
            const candidates: readonly [number, number][] = [
                [z.x + z.w * 0.5, z.y + 18],
                [z.x + padX, z.y + 18],
                [z.x + z.w - padX, z.y + 18],
                [z.x + z.w * 0.5, z.y + z.h - 18],
                [z.x + padX, z.y + z.h - 18],
            ];
            let cx = candidates[0][0];
            let cy = candidates[0][1];
            let bestClear = -1e9;
            const spec = this._model.spec;
            for (let ci = 0; ci < candidates.length; ci++) {
                const px = candidates[ci][0];
                const py = candidates[ci][1];
                let minClear = 1e9;
                for (let k = 0; k < spec.crystals.length; k++) {
                    const c = spec.crystals[k];
                    const clear = Math.hypot(px - c.x, py - c.y) - (c.radius + 22);
                    if (clear < minClear) minClear = clear;
                }
                for (let k = 0; k < spec.stars.length; k++) {
                    const s = spec.stars[k];
                    const clear = Math.hypot(px - s.x, py - s.y) - 34;
                    if (clear < minClear) minClear = clear;
                }
                for (let k = 0; k < spec.planets.length; k++) {
                    const p = spec.planets[k];
                    const clear = Math.hypot(px - p.x, py - p.y) - (p.radius + 22);
                    if (clear < minClear) minClear = clear;
                }
                if (spec.bumpers) {
                    for (let k = 0; k < spec.bumpers.length; k++) {
                        const b = spec.bumpers[k];
                        const clear = Math.hypot(px - b.x, py - b.y) - (b.radius + 22);
                        if (clear < minClear) minClear = clear;
                    }
                }
                if (spec.gates) {
                    for (let k = 0; k < spec.gates.length; k++) {
                        const sw = spec.gates[k].switchPos;
                        const clear = Math.hypot(px - sw.x, py - sw.y) - 34;
                        if (clear < minClear) minClear = clear;
                    }
                }
                if (minClear >= 24) {
                    cx = px;
                    cy = py;
                    break;
                }
                if (minClear > bestClear) {
                    bestClear = minClear;
                    cx = px;
                    cy = py;
                }
            }
            VfxDraw.withAlpha(g, 0.88 + flash * 0.12, () => {
                g.drawPath(cx - chipW * 0.5, cy - chipH * 0.5, roundRectPath(chipW, chipH, 12), {
                    fillStyle: flash > 0.05 ? '#FFF1F2' : '#FAF5FF',
                });
                g.drawPath(
                    cx - chipW * 0.5,
                    cy - chipH * 0.5,
                    roundRectPath(chipW, chipH, 12),
                    undefined,
                    { strokeStyle: lineCol, lineWidth: 1.6 }
                );
                // Miniature "no-entry" circle glyph on left of chip
                const icx = cx - chipW * 0.5 + 13;
                g.drawCircle(icx, cy, 5.5, undefined, lineCol, 1.7);
                g.drawLine(icx - 3.6, cy - 3.6, icx + 3.6, cy + 3.6, lineCol, 1.7);
                VfxDraw.drawText(
                    g,
                    z.label ?? (isEn ? 'NO DRAW' : '禁画区'),
                    cx + 7,
                    cy - 7,
                    'bold 12px PingFang SC',
                    lineCol,
                    'transparent',
                    0
                );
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

        // Single clean translucent gravity field indicator (pure gameplay readability, zero swirling VFX!)
        g.save();
        g.alpha(winPreview || buddyInside ? 0.09 : 0.055);
        g.drawCircle(pl.x, pl.y, pl.gravityRadius, auraCol);
        g.restore();

        // Crisp legible dashed gravity boundary circle
        const dashCount = Math.max(18, Math.round(pl.gravityRadius * 0.11));
        const stepA = (Math.PI * 2) / dashCount;
        const dashArc = stepA * 0.5;
        const rotSpeed = buddyInside ? 0.14 : 0.05;
        const rotPhase = this._time * (isRepel ? -rotSpeed : rotSpeed);
        const ringAlpha = winPreview ? 0.42 : buddyInside ? 0.44 : 0.25;
        g.save();
        g.alpha(ringAlpha);
        const dashLw = winPreview || buddyInside ? 2.0 : 1.5;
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

        const rock = Math.sin(this._time * 0.9 + pl.x) * 0.03;
        this._drawCelPlanetBody(g, pl, winPreview, buddyInside, bx, by, rock);

        if (pl.isGoal) {
            const bob = Math.sin(this._time * 3.6) * 2.5;
            UiIcons.drawCrown(g, pl.x, pl.y - pl.radius - 17 + bob, 15.5, '#FDE047', CERAMIC_INK);
        } else {
            // 4 crisp minimal inward/outward pull chevrons indicating attract vs repel gravity
            const sign = pl.strength < 0 ? 1 : -1;
            const chevCol = pl.strength < 0 ? '#EC4899' : '#0284C7';
            const chevAmp = buddyInside ? 4.2 : 2.0;
            VfxDraw.withAlpha(g, buddyInside ? 0.9 : 0.68, () => {
                for (let i = 0; i < 4; i++) {
                    const a = (i * Math.PI) / 2 + Math.PI * 0.25;
                    const rMid = pl.radius + 15 + Math.sin(this._time * 4.0) * chevAmp * sign;
                    const cx = pl.x + Math.cos(a) * rMid;
                    const cy = pl.y + Math.sin(a) * rMid;
                    const ux = Math.cos(a) * sign;
                    const uy = Math.sin(a) * sign;
                    const nx = -uy;
                    const ny = ux;
                    g.drawLines(
                        0,
                        0,
                        [
                            cx - ux * 4.5 + nx * 5.0,
                            cy - uy * 4.5 + ny * 5.0,
                            cx + ux * 4.5,
                            cy + uy * 4.5,
                            cx - ux * 4.5 - nx * 5.0,
                            cy - uy * 4.5 - ny * 5.0,
                        ],
                        chevCol,
                        2.2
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
            const cs = 1.2;
            const r = ORBIT_BALL_RADIUS * 0.9 * cs;
            // Pastel glowing aura halo
            VfxDraw.withAlpha(g, 0.34, () => {
                g.drawCircle(cx, cy, r + 7 * cs, c.hueColor);
            });
            // Adorable translucent Mini-Buddy sphere
            g.drawCircle(cx, cy, r, '#FFFFFF', c.hueColor, 3.0 * cs);
            VfxDraw.withAlpha(g, 0.32, () => {
                g.drawCircle(cx, cy, r - 2.5 * cs, c.hueColor);
            });
            // Joyful starry eyes + rosy cheeks
            const lookX = Math.max(-3, Math.min(3, c.vx * 0.008)) * cs;
            const lookY = Math.max(-2.5, Math.min(2.5, c.vy * 0.008)) * cs;
            g.drawCircle(cx - 5.2 * cs + lookX, cy - 1.5 * cs + lookY, 2.7 * cs, '#3B2D63');
            g.drawCircle(cx + 5.2 * cs + lookX, cy - 1.5 * cs + lookY, 2.7 * cs, '#3B2D63');
            g.drawCircle(cx - 6.0 * cs + lookX, cy - 2.5 * cs + lookY, 1.0 * cs, '#FFFFFF');
            g.drawCircle(cx + 4.4 * cs + lookX, cy - 2.5 * cs + lookY, 1.0 * cs, '#FFFFFF');
            VfxDraw.withAlpha(g, 0.55, () => {
                g.drawCircle(cx - 8.5 * cs + lookX, cy + 3 * cs + lookY, 2.4 * cs, '#FB7185');
                g.drawCircle(cx + 8.5 * cs + lookX, cy + 3 * cs + lookY, 2.4 * cs, '#FB7185');
            });
            // Cute mini crown pip marking Prism Clone
            UiIcons.drawStar(g, cx, cy - r - 6 * cs, 5.5 * cs, true, '#4E4760', '#FDE047');
        }
    }

    /** Stable offline stage key for local personal-best ink, One-Stroke medals & stroke blueprints. */
    private _getCurrentStageKey(): string {
        if (this._workshopSlotId && (this._workshopEditing || this._workshopTesting)) return `w_${this._workshopSlotId}`;
        if (this._model.playMode === 'daily') return `d_${this._model.dailyDateKey}`;
        if (this._model.playMode === 'endless') return `e_${this._model.endlessStage}`;
        return `c_${this._model.levelIndex}`;
    }

    /** 100% offline clipboard copy (local OS clipboard only — zero network / zero cloud API). */
    private _copyOfflineText(text: string, okToast: string): void {
        try {
            const wxGlobal = (
                globalThis as {
                    wx?: { setClipboardData?: (opts: { data: string; success?: () => void }) => void };
                }
            ).wx;
            if (wxGlobal?.setClipboardData) {
                wxGlobal.setClipboardData({
                    data: text,
                    success: () => this._showStageToast(okToast, '#10B981', '#ECFDF5', false),
                });
                return;
            }
            if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
                navigator.clipboard.writeText(text).then(
                    () => this._showStageToast(okToast, '#10B981', '#ECFDF5', false),
                    () => {
                        if (typeof window !== 'undefined' && typeof window.prompt === 'function') {
                            window.prompt(okToast, text);
                        }
                    }
                );
                return;
            }
            if (typeof window !== 'undefined' && typeof window.prompt === 'function') {
                window.prompt(okToast, text);
            }
            this._showStageToast(okToast, '#10B981', '#ECFDF5', false);
        } catch {
            this._showStageToast(okToast, '#6366F1', '#EEF2FF', false);
        }
    }

    /** 100% offline code paste/import (local clipboard on WeChat or prompt on web — zero network). */
    private _promptOfflineImport(title: string, onCode: (code: string) => void): void {
        try {
            const wxGlobal = (
                globalThis as {
                    wx?: { getClipboardData?: (opts: { success?: (res: { data?: string }) => void }) => void };
                }
            ).wx;
            if (wxGlobal?.getClipboardData) {
                wxGlobal.getClipboardData({
                    success: (res) => {
                        const raw = String(res?.data || '').trim();
                        if (raw) onCode(raw);
                        else this._showStageToast('剪贴板为空，请先复制离线码!', '#F59E0B', '#FFFBEB', false);
                    },
                });
                return;
            }
            if (typeof window !== 'undefined' && typeof window.prompt === 'function') {
                const raw = window.prompt(title, '');
                if (raw && raw.trim()) onCode(raw.trim());
            }
        } catch {
            // Silent ignore if prompt blocked
        }
    }

    private _copyCurrentBlueprintAction(): void {
        const stageKey = this._getCurrentStageKey();
        const code =
            this._model.strokes.length > 0
                ? encodeStrokesBlueprint(this._model.strokes)
                : this._meta.bestBlueprints[stageKey] ?? '';
        if (!code) {
            this._sfx.playSoftReject();
            this._showStageToast('当前画布还没有线条或最佳画法记录!', '#F59E0B', '#FFFBEB', false);
            return;
        }
        this._uiSfx.playClickPop(1.16);
        this._copyOfflineText(code, '已复制离线画法码 (RO1)!');
    }

    private _replaySavedBlueprintAction(): void {
        const stageKey = this._getCurrentStageKey();
        const saved = this._meta.bestBlueprints[stageKey];
        if (!saved) {
            this._sfx.playSoftReject();
            this._showStageToast('本关尚未保存最佳画法，先过关一次即可自动收藏!', '#94A3B8', '#F8FAFC', false);
            return;
        }
        const strokes = decodeStrokesBlueprint(saved);
        if (!strokes || strokes.length === 0) {
            this._sfx.playSoftReject();
            return;
        }
        this._cancelActiveDrag();
        this._model.resetBall(false);
        this._model.pushUndoSnapshot();
        this._model.strokes = strokes;
        this._previewDirty = true;
        this._previewThrottleAccum = 1;
        this._uiSfx.playClickPop(1.2);
        this._showStageToast('已载入本关个人最佳画法，起飞!', '#6366F1', '#EEF2FF', false);
        this._togglePlayAction();
    }

    private _importBlueprintAction(): void {
        this._promptOfflineImport('粘贴离线画法码 (RO1-...)', (code) => {
            const strokes = decodeStrokesBlueprint(code);
            if (!strokes || strokes.length === 0) {
                this._sfx.playSoftReject();
                this._showStageToast('画法码格式无效或已损坏，请检查 RO1- 开头!', '#EF4444', '#FEF2F2', false);
                return;
            }
            const forbidden = strokes.find((st) => !this._model.isInkAllowed(st.kind));
            if (forbidden) {
                this._sfx.playSoftReject();
                this._showStageToast('本关禁用该画法码中的画笔，试试纯物理路线！', '#BE185D', '#FDF2F8', false);
                return;
            }
            this._cancelActiveDrag();
            this._model.resetBall(false);
            this._model.pushUndoSnapshot();
            this._model.strokes = strokes;
            this._previewDirty = true;
            this._previewThrottleAccum = 1;
            this._uiSfx.playClickPop(1.2);
            this._showStageToast(`成功导入 ${strokes.length} 条离线画法!`, '#10B981', '#ECFDF5', false);
        });
    }

    private _makeBlankWorkshopSpec(num: number): MutableWorkshopSpec {
        return {
            id: 900 + num,
            name: `离线工坊 #${num}`,
            hint: '单机离线工坊自制关 — 画一条彩虹路带小云团回家！',
            ballStart: { x: 195, y: 260 },
            inkBudget: 1000,
            parInkRatio: 0.35,
            platforms: [
                { x: 195, y: 320, w: 190, h: 46, angle: 0.14, color: '#8A7BFF', sideColor: '#6957E5' },
            ],
            planets: [
                {
                    x: 1030,
                    y: 355,
                    radius: 60,
                    gravityRadius: 245,
                    strength: 16800000,
                    isGoal: true,
                    bodyColor: '#FFE169',
                    patchColorA: '#FDA4AF',
                    patchColorB: '#93C5FD',
                },
            ],
            crystals: [],
            stars: [
                { x: 460, y: 360 },
                { x: 660, y: 360 },
                { x: 840, y: 360 },
            ],
            seesaws: [],
            boulders: [],
        };
    }

    private _toMutableWorkshopSpec(spec: OrbitLevelSpec): MutableWorkshopSpec {
        return {
            id: spec.id,
            name: spec.name,
            hint: spec.hint,
            ballStart: { x: spec.ballStart.x, y: spec.ballStart.y },
            inkBudget: spec.inkBudget,
            parInkRatio: spec.parInkRatio ?? 0.35,
            planets: spec.planets.map((p) => ({ ...p })),
            stars: spec.stars.map((s) => ({ ...s })),
            crystals: spec.crystals.map((c) => ({ ...c })),
            platforms: spec.platforms.map((p) => ({ ...p })),
            seesaws: (spec.seesaws ?? []).map((s) => ({ ...s })),
            boulders: (spec.boulders ?? []).map((b) => ({ ...b })),
        };
    }

    private _openWorkshopEditor(slot: OfflineCustomLevelSlot | null): void {
        this._cancelActiveDrag();
        this._cancelLaunchWindup();
        if (slot) {
            const decoded = decodeWorkshopLevel(slot.code);
            this._workshopDraft = decoded
                ? this._toMutableWorkshopSpec({ ...decoded, name: slot.name })
                : this._makeBlankWorkshopSpec(this._meta.customLevels.length + 1);
            this._workshopSlotId = slot.id;
        } else {
            const num = this._meta.customLevels.length + 1;
            this._workshopDraft = this._makeBlankWorkshopSpec(num);
            this._workshopSlotId = `ws_${Date.now().toString(36)}`;
        }
        this._workshopEditing = true;
        this._workshopTesting = false;
        this._workshopTool = 'star';
        this._workshopDragRef = null;
        this._syncWorkshopPreview();
        this._showStageToast('离线工坊：点击空白放置，直接拖动调整位置!', '#10B981', '#ECFDF5', false);
        this._syncCursorStyle();
    }

    private _syncWorkshopPreview(): void {
        if (!this._workshopDraft) return;
        this._activeDiff = null;
        this._activeDailyInfo = null;
        this._activeArchetypeLabel = '';
        this._hintRibbonDismissed = true;
        this._model.loadCustomSpec(this._workshopDraft, null, 'endless', 1, '');
        this._syncSkyBiome();
        this._resetUiAnimState();
    }

    private _saveWorkshopDraft(verified = false): string {
        if (!this._workshopDraft) return '';
        if (!this._workshopSlotId) this._workshopSlotId = `ws_${Date.now().toString(36)}`;
        const code = encodeWorkshopLevel(this._workshopDraft);
        const existing = this._meta.customLevels.find((c) => c.id === this._workshopSlotId);
        this._meta.saveCustomLevel({
            id: this._workshopSlotId,
            name: this._workshopDraft.name,
            code,
            verified: verified || Boolean(existing?.verified),
            createdAt: existing?.createdAt ?? Date.now(),
        });
        return code;
    }

    private _playWorkshopSlot(slot: OfflineCustomLevelSlot, asTest: boolean): void {
        const decoded = decodeWorkshopLevel(slot.code);
        if (!decoded) {
            this._sfx.playSoftReject();
            this._showStageToast('关卡数据损坏，无法载入!', '#EF4444', '#FEF2F2', false);
            return;
        }
        this._cancelActiveDrag();
        this._workshopDraft = this._toMutableWorkshopSpec(decoded);
        this._workshopSlotId = slot.id;
        this._workshopEditing = false;
        this._workshopTesting = asTest;
        this._syncWorkshopPreview();
        this._showStageToast(`开始游玩「${decoded.name}」`, '#6366F1', '#EEF2FF', false);
        this._syncCursorStyle();
    }

    private _importWorkshopCodeAction(): void {
        this._promptOfflineImport('粘贴离线关卡码 (ROL1-...)', (code) => {
            const decoded = decodeWorkshopLevel(code);
            if (!decoded) {
                this._sfx.playSoftReject();
                this._showStageToast('关卡码格式无效，请检查 ROL1- 开头!', '#EF4444', '#FEF2F2', false);
                return;
            }
            const id = `ws_${Date.now().toString(36)}`;
            const cleanCode = encodeWorkshopLevel(decoded);
            this._meta.saveCustomLevel({
                id,
                name: decoded.name,
                code: cleanCode,
                verified: false,
                createdAt: Date.now(),
            });
            this._uiSfx.playClickPop(1.2);
            this._showStageToast(`已导入离线关卡「${decoded.name}」!`, '#10B981', '#ECFDF5', false);
        });
    }

    private _getWorkshopToolLayout(): { x0: number; y: number; w: number; h: number; step: number; dockX: number; dockW: number } {
        const itemW = 82;
        const gap = 8;
        const step = itemW + gap;
        const count = WS_TOOLS.length;
        const totalItemsW = count * itemW + (count - 1) * gap;
        const dockW = totalItemsW + 24;
        const dockX = W * 0.5 - dockW * 0.5;
        const y = this._hud.dockCy - 28;
        return { x0: dockX + 12, y, w: itemW, h: 56, step, dockX, dockW };
    }

    private _hitTestWorkshopHud(px: number, py: number): string | null {
        const topY = this._hud.topY;
        const topH = 54;
        if (VfxDraw.hitRect(px, py, this._hud.hudLeft, topY, 122, topH)) return 'ws_exit';
        const rx = this._hud.hudRight;
        if (VfxDraw.hitRect(px, py, rx - 128, topY, 128, topH)) return 'ws_test';
        if (VfxDraw.hitRect(px, py, rx - 234, topY, 96, topH)) return 'ws_save';
        if (VfxDraw.hitRect(px, py, rx - 340, topY, 96, topH)) return 'ws_export';
        const lay = this._getWorkshopToolLayout();
        for (let i = 0; i < WS_TOOLS.length; i++) {
            const tx = lay.x0 + i * lay.step;
            if (VfxDraw.hitRect(px, py, tx, lay.y, lay.w, lay.h)) return `ws_tool_${i}`;
        }
        return null;
    }

    private _handleWorkshopHudClick(hit: string): boolean {
        if (hit === 'ws_exit') {
            this._workshopEditing = false;
            this._workshopTesting = false;
            this._openJourneyMenu('workshop');
            return true;
        }
        if (hit === 'ws_save') {
            this._saveWorkshopDraft(false);
            this._uiSfx.playClickPop(1.16);
            this._showStageToast('已保存到本地离线工坊!', '#10B981', '#ECFDF5', false);
            return true;
        }
        if (hit === 'ws_export') {
            const code = this._saveWorkshopDraft(false);
            if (code) this._copyOfflineText(code, '已复制离线关卡码 (ROL1)!');
            return true;
        }
        if (hit === 'ws_test') {
            if (!this._workshopDraft) return true;
            this._saveWorkshopDraft(false);
            this._workshopEditing = false;
            this._workshopTesting = true;
            this._syncWorkshopPreview();
            this._uiSfx.playClickPop(1.22);
            this._showStageToast('进入试玩验证：通关即可点亮「已认证 ✓」!', '#10B981', '#ECFDF5', false);
            this._syncCursorStyle();
            return true;
        }
        if (hit.startsWith('ws_tool_')) {
            const idx = parseInt(hit.slice(8), 10);
            if (WS_TOOLS[idx]) {
                this._workshopTool = WS_TOOLS[idx].id;
                this._uiSfx.playClickPop(1.08 + idx * 0.02);
            }
            return true;
        }
        return false;
    }

    private _findWorkshopEntityNear(wx: number, wy: number): { kind: string; idx: number } | null {
        const sp = this._workshopDraft;
        if (!sp) return null;
        if (Math.hypot(wx - sp.ballStart.x, wy - sp.ballStart.y) <= 34) return { kind: 'start', idx: 0 };
        for (let i = sp.stars.length - 1; i >= 0; i--) {
            if (Math.hypot(wx - sp.stars[i].x, wy - sp.stars[i].y) <= 28) return { kind: 'star', idx: i };
        }
        for (let i = sp.planets.length - 1; i >= 0; i--) {
            if (Math.hypot(wx - sp.planets[i].x, wy - sp.planets[i].y) <= sp.planets[i].radius + 14) return { kind: 'planet', idx: i };
        }
        for (let i = sp.crystals.length - 1; i >= 0; i--) {
            if (Math.hypot(wx - sp.crystals[i].x, wy - sp.crystals[i].y) <= sp.crystals[i].radius + 12) return { kind: 'crystal', idx: i };
        }
        if (sp.boulders) {
            for (let i = sp.boulders.length - 1; i >= 0; i--) {
                if (Math.hypot(wx - sp.boulders[i].x, wy - sp.boulders[i].y) <= sp.boulders[i].radius + 14) return { kind: 'boulder', idx: i };
            }
        }
        if (sp.seesaws) {
            for (let i = sp.seesaws.length - 1; i >= 0; i--) {
                const sw = sp.seesaws[i];
                if (Math.abs(wx - sw.x) <= sw.w * 0.5 + 10 && Math.abs(wy - sw.y) <= 28) return { kind: 'seesaw', idx: i };
            }
        }
        for (let i = sp.platforms.length - 1; i >= 0; i--) {
            const pl = sp.platforms[i];
            if (Math.abs(wx - pl.x) <= pl.w * 0.5 + 10 && Math.abs(wy - pl.y) <= pl.h * 0.5 + 14) return { kind: 'platform', idx: i };
        }
        return null;
    }

    private _handleWorkshopCanvasDown(vx: number, vy: number, tid: number | null): void {
        const sp = this._workshopDraft;
        if (!sp) return;
        const lay = this._getWorkshopToolLayout();
        if (vy < this._hud.topY + 62 || vy > lay.y - 12) return;
        const wpt = this._virtualToWorld(vx, vy);
        const cx = Math.max(95, Math.min(W - 95, Math.round(wpt.x)));
        const cy = Math.max(115, Math.min(H - 125, Math.round(wpt.y)));
        const found = this._findWorkshopEntityNear(cx, cy);

        if (this._workshopTool === 'erase') {
            if (!found) return;
            if (found.kind === 'start') {
                this._showStageToast('起点云团不可删除，可直接拖动位置!', '#F59E0B', '#FFFBEB', false);
                return;
            }
            if (found.kind === 'planet') {
                if (sp.planets[found.idx]?.isGoal) {
                    this._showStageToast('太阳终点不可删除，可直接拖动位置!', '#F59E0B', '#FFFBEB', false);
                    return;
                }
                sp.planets.splice(found.idx, 1);
            } else if (found.kind === 'star' && sp.stars.length > 1) {
                sp.stars.splice(found.idx, 1);
            } else if (found.kind === 'crystal') {
                sp.crystals.splice(found.idx, 1);
            } else if (found.kind === 'platform') {
                sp.platforms.splice(found.idx, 1);
            } else if (found.kind === 'seesaw' && sp.seesaws) {
                sp.seesaws.splice(found.idx, 1);
            } else if (found.kind === 'boulder' && sp.boulders) {
                sp.boulders.splice(found.idx, 1);
            }
            this._uiSfx.playClickPop(0.84);
            this._syncWorkshopPreview();
            return;
        }

        if (found) {
            this._workshopDragRef = found;
            this._activeTouchId = tid;
            this._uiSfx.playClickPop(1.06);
            return;
        }

        // Place new element according to selected Workshop tool
        if (this._workshopTool === 'start') {
            sp.ballStart.x = cx;
            sp.ballStart.y = cy;
            this._workshopDragRef = { kind: 'start', idx: 0 };
        } else if (this._workshopTool === 'goal') {
            const gIdx = sp.planets.findIndex((p) => p.isGoal);
            if (gIdx >= 0) {
                sp.planets[gIdx].x = cx;
                sp.planets[gIdx].y = cy;
                this._workshopDragRef = { kind: 'planet', idx: gIdx };
            }
        } else if (this._workshopTool === 'attract' || this._workshopTool === 'repel') {
            if (sp.planets.length >= 4) {
                this._showStageToast('最多放置 4 颗星球!', '#F59E0B', '#FFFBEB', false);
                return;
            }
            const repel = this._workshopTool === 'repel';
            sp.planets.push({
                x: cx,
                y: cy,
                radius: 44,
                gravityRadius: 205,
                strength: repel ? -12500000 : 13000000,
                isGoal: false,
                bodyColor: repel ? '#FDA4AF' : '#A5F3FC',
                patchColorA: repel ? '#FED7AA' : '#C4B5FD',
                patchColorB: '#FFFFFF',
            });
            this._workshopDragRef = { kind: 'planet', idx: sp.planets.length - 1 };
        } else if (this._workshopTool === 'star') {
            if (sp.stars.length >= 3) {
                sp.stars[sp.stars.length - 1] = { x: cx, y: cy };
                this._workshopDragRef = { kind: 'star', idx: sp.stars.length - 1 };
            } else {
                sp.stars.push({ x: cx, y: cy });
                this._workshopDragRef = { kind: 'star', idx: sp.stars.length - 1 };
            }
        } else if (this._workshopTool === 'crystal') {
            if (sp.crystals.length >= 8) {
                this._showStageToast('最多放置 8 枚水晶!', '#F59E0B', '#FFFBEB', false);
                return;
            }
            sp.crystals.push({ x: cx, y: cy, radius: 32, breakable: false });
            this._workshopDragRef = { kind: 'crystal', idx: sp.crystals.length - 1 };
        } else if (this._workshopTool === 'platform') {
            if (sp.platforms.length >= 8) {
                this._showStageToast('最多放置 8 块平台!', '#F59E0B', '#FFFBEB', false);
                return;
            }
            sp.platforms.push({ x: cx, y: cy, w: 175, h: 40, angle: 0.12, color: '#8A7BFF', sideColor: '#6957E5' });
            this._workshopDragRef = { kind: 'platform', idx: sp.platforms.length - 1 };
        } else if (this._workshopTool === 'seesaw') {
            if (!sp.seesaws) sp.seesaws = [];
            if (sp.seesaws.length >= 4) {
                this._showStageToast('最多放置 4 个跷跷板!', '#F59E0B', '#FFFBEB', false);
                return;
            }
            sp.seesaws.push({ x: cx, y: cy, w: 250, h: 22, initialAngle: 0.08, maxAngle: 0.45, restoring: 0.35, color: '#F59E0B' });
            this._workshopDragRef = { kind: 'seesaw', idx: sp.seesaws.length - 1 };
        } else if (this._workshopTool === 'boulder') {
            if (!sp.boulders) sp.boulders = [];
            if (sp.boulders.length >= 3) {
                this._showStageToast('最多放置 3 颗滚石!', '#F59E0B', '#FFFBEB', false);
                return;
            }
            sp.boulders.push({ x: cx, y: cy, radius: 22, vx: 45, mass: 2.0, color: '#64748B' });
            this._workshopDragRef = { kind: 'boulder', idx: sp.boulders.length - 1 };
        }
        this._activeTouchId = tid;
        this._uiSfx.playClickPop(1.15);
        this._syncWorkshopPreview();
    }

    private _handleWorkshopCanvasMove(vx: number, vy: number): void {
        const sp = this._workshopDraft;
        const ref = this._workshopDragRef;
        if (!sp || !ref) return;
        const wpt = this._virtualToWorld(vx, vy);
        const cx = Math.max(95, Math.min(W - 95, Math.round(wpt.x)));
        const cy = Math.max(115, Math.min(H - 125, Math.round(wpt.y)));
        if (ref.kind === 'start') {
            sp.ballStart.x = cx;
            sp.ballStart.y = cy;
        } else if (ref.kind === 'planet' && sp.planets[ref.idx]) {
            sp.planets[ref.idx].x = cx;
            sp.planets[ref.idx].y = cy;
        } else if (ref.kind === 'star' && sp.stars[ref.idx]) {
            sp.stars[ref.idx].x = cx;
            sp.stars[ref.idx].y = cy;
        } else if (ref.kind === 'crystal' && sp.crystals[ref.idx]) {
            sp.crystals[ref.idx].x = cx;
            sp.crystals[ref.idx].y = cy;
        } else if (ref.kind === 'platform' && sp.platforms[ref.idx]) {
            sp.platforms[ref.idx].x = cx;
            sp.platforms[ref.idx].y = cy;
        } else if (ref.kind === 'seesaw' && sp.seesaws?.[ref.idx]) {
            sp.seesaws[ref.idx].x = cx;
            sp.seesaws[ref.idx].y = cy;
        } else if (ref.kind === 'boulder' && sp.boulders?.[ref.idx]) {
            sp.boulders[ref.idx].x = cx;
            sp.boulders[ref.idx].y = cy;
        }
        this._model.resetBall(false);
        this._previewDirty = true;
        this._previewThrottleAccum = 1;
    }

    /** Clean mobile-first Frosted-Ceramic HUD for the Offline Level Workshop Editor. */
    private _drawWorkshopHud(g: Laya.Graphics): void {
        const isEn = this._meta.settings.language === 'en';
        const topY = this._hud.topY;
        const topH = 54;
        const rx = this._hud.hudRight;

        // Top-left Exit pill
        this._drawCeramicRectBtn(g, {
            x: this._hud.hudLeft,
            y: topY,
            w: 122,
            h: topH,
            r: 27,
            fill: '#FFFDF9',
            border: CERAMIC_BORDER,
            spring: this._ui.getSpring('ws_exit'),
        });
        VfxDraw.drawText(g, isEn ? '← Back' : '← 返回', this._hud.hudLeft + 61, topY + 17.5, 'bold 17px PingFang SC', CERAMIC_INK, 'transparent', 0);

        // Adaptive Center Title Pill (auto-avoids WeChat capsule & right action bar)
        const gapLeft = this._hud.hudLeft + 134;
        const gapRight = rx - 352;
        const availW = gapRight - gapLeft;
        if (availW >= 180) {
            const titleW = Math.min(310, availW);
            const titleCx = Math.min(gapRight - titleW * 0.5, Math.max(gapLeft + titleW * 0.5, W * 0.5));
            const titleX = titleCx - titleW * 0.5;
            this._drawCeramicCapsule(g, titleX, topY + 5, titleW, 44, {
                fill: '#FFFDF9',
                border: '#10B981',
                borderW: 2.0,
            });
            VfxDraw.drawText(
                g,
                `${this._workshopDraft?.name ?? '离线工坊'} · ${isEn ? 'Tap / Drag' : '点放 · 拖动'}`,
                titleCx,
                topY + 18,
                'bold 16px PingFang SC',
                '#047857',
                'transparent',
                0
            );
        }

        // Top-right actions: [分享] [保存] [▶ 试玩]
        this._drawCeramicRectBtn(g, {
            x: rx - 340,
            y: topY,
            w: 96,
            h: topH,
            r: 27,
            fill: '#EEF2FF',
            border: '#818CF8',
            spring: this._ui.getSpring('ws_export'),
        });
        VfxDraw.drawText(g, isEn ? 'Share' : '分享', rx - 292, topY + 17.5, 'bold 16.5px PingFang SC', '#4338CA', 'transparent', 0);

        this._drawCeramicRectBtn(g, {
            x: rx - 234,
            y: topY,
            w: 96,
            h: topH,
            r: 27,
            fill: '#FFFBEB',
            border: '#F59E0B',
            spring: this._ui.getSpring('ws_save'),
        });
        VfxDraw.drawText(g, isEn ? 'Save' : '保存', rx - 186, topY + 17.5, 'bold 16.5px PingFang SC', '#B45309', 'transparent', 0);

        this._drawCeramicRectBtn(g, {
            x: rx - 128,
            y: topY,
            w: 128,
            h: topH,
            r: 27,
            fill: '#10B981',
            border: '#059669',
            primary: true,
            spring: this._ui.getSpring('ws_test'),
        });
        VfxDraw.drawText(g, isEn ? '▶ Test' : '▶ 试玩', rx - 64, topY + 17, 'bold 17.5px PingFang SC', '#FFFFFF', 'transparent', 0);

        // Bottom strictly centered Mobile-Enlarged Workshop Element Palette
        const lay = this._getWorkshopToolLayout();
        this._drawCeramicCapsule(g, lay.dockX, lay.y - 8, lay.dockW, lay.h + 16, {
            fill: '#FFFDF9',
            alpha: 0.96,
            border: CERAMIC_BORDER,
            borderW: 2.0,
        });
        for (let i = 0; i < WS_TOOLS.length; i++) {
            const t = WS_TOOLS[i];
            const active = this._workshopTool === t.id;
            const tx = lay.x0 + i * lay.step;
            this._drawCeramicRectBtn(g, {
                x: tx,
                y: lay.y,
                w: lay.w,
                h: lay.h,
                r: 20,
                fill: active ? '#EEF2FF' : '#FFFDF9',
                border: active ? t.accent : CERAMIC_BORDER,
                borderW: active ? 2.6 : 1.4,
                active,
                spring: this._ui.getSpring(`ws_tool_${i}`),
            });
            g.drawCircle(tx + 17, lay.y + lay.h * 0.5, 5.8, t.accent);
            VfxDraw.drawText(
                g,
                isEn ? t.labelEn : t.labelZh,
                tx + lay.w * 0.5 + 8,
                lay.y + 19,
                'bold 16px PingFang SC',
                active ? CERAMIC_INK : CERAMIC_MUTED,
                'transparent',
                0
            );
        }
    }

    /** Clean storybook cel-art renderer for Dynamic Pivot Seesaws (120Hz interpolated angle, zero flashy VFX). */
    private _drawBubbleLift(g: Laya.Graphics, bub: BubbleLift, idx: number): void {
        if (this._model.bubbleUsed[idx]) return;
        const bob = Math.sin(this._time * 2.6 + idx * 1.9) * 5.0;
        const x = bub.x;
        const y = bub.y + bob;
        const r = bub.radius;
        const col = bub.color ?? '#38BDF8';
        const ink = '#4E4760';

        // Subtle dashed ascent guide up to auto-burst ceiling (only in Edit mode so the puzzle reads clearly!)
        if (!this._model.simulating && bub.burstY !== undefined && bub.burstY < y - r - 18) {
            const topY = bub.burstY;
            VfxDraw.withAlpha(g, 0.34, () => {
                for (let yy = y - r - 8; yy > topY + 6; yy -= 18) {
                    const yNext = Math.max(topY + 4, yy - 8);
                    g.drawLine(x, yy, x, yNext, col, 2.0);
                }
                // Tiny upward chevron cap at burstY
                g.drawLines(0, 0, [x - 8, topY + 8, x, topY, x + 8, topY + 8], col, 2.2);
            });
        }

        // Translucent iridescent pastel soap orb
        VfxDraw.withAlpha(g, 0.24, () => {
            g.drawCircle(x, y, r, col);
        });
        VfxDraw.withAlpha(g, 0.2, () => {
            g.drawCircle(x + r * 0.16, y + r * 0.18, r * 0.72, '#FBCFE8');
        });
        // Crisp storybook rim + inner pearlescent sheen ring
        g.drawCircle(x, y, r, undefined, col, 3.0);
        VfxDraw.withAlpha(g, 0.72, () => {
            g.drawCircle(x, y, r - 3.0, undefined, '#FFFFFF', 1.8);
        });
        // Glossy top-left soap bubble crescent highlights
        g.drawCircle(x - r * 0.34, y - r * 0.34, Math.max(4.5, r * 0.19), '#FFFFFF');
        g.drawCircle(x - r * 0.12, y - r * 0.54, Math.max(2.5, r * 0.08), '#FFFFFF');
        // Upward buoyancy micro-arrows inside orb so affordance is instant!
        const arrowShift = ((this._time * 24) % 14) - 7;
        VfxDraw.withAlpha(g, 0.72, () => {
            const ay = y + 2 - arrowShift * 0.5;
            g.drawLines(0, 0, [x - 7, ay + 4, x, ay - 4, x + 7, ay + 4], ink, 2.4);
            g.drawLines(0, 0, [x - 7, ay + 4, x, ay - 4, x + 7, ay + 4], '#FFFFFF', 1.4);
        });
    }

    /** Renders the shimmering buoyant soap bubble wrapping Buddy mid-flight (+ crisp Tap-to-Pop cue)! */
    private _drawActiveBuddyBubble(g: Laya.Graphics, bx: number, by: number): void {
        const bi = this._model.activeBubbleIdx;
        const bub = this._model.spec.bubbles?.[bi];
        const col = bub?.color ?? '#38BDF8';
        const r = ORBIT_BALL_RADIUS + 14 + Math.sin(this._time * 8) * 1.6;
        VfxDraw.withAlpha(g, 0.26, () => {
            g.drawCircle(bx, by, r, col);
        });
        VfxDraw.withAlpha(g, 0.18, () => {
            g.drawCircle(bx + 6, by + 6, r * 0.7, '#FBCFE8');
        });
        g.drawCircle(bx, by, r, undefined, col, 3.0);
        VfxDraw.withAlpha(g, 0.82, () => {
            g.drawCircle(bx, by, r - 2.6, undefined, '#FFFFFF', 1.7);
        });
        g.drawCircle(bx - r * 0.34, by - r * 0.34, 6.2, '#FFFFFF');
        g.drawCircle(bx - r * 0.12, by - r * 0.54, 2.8, '#FFFFFF');
        // Compact non-intrusive Tap-to-Pop pill above Buddy
        const isEn = this._meta.settings.language === 'en';
        const py = Math.max(88, by - r - 24);
        VfxDraw.withAlpha(g, 0.92, () => {
            this._drawCeramicCapsule(g, bx - 44, py - 12, 88, 24, {
                fill: '#F0F9FF',
                border: col,
                borderW: 1.6,
                shadowY: 1.5,
            });
            VfxDraw.drawText(
                g,
                isEn ? 'TAP POP' : '点屏戳破',
                bx,
                py - 7,
                'bold 12.5px PingFang SC',
                '#0369A1',
                'transparent',
                0
            );
        });
    }

    /** Clean storybook cel-art renderer for Rotating Star Spinners / Windmills (120Hz interpolated angle!). */
    private _drawStarSpinner(g: Laya.Graphics, sn: StarSpinner, idx: number, alpha = 1): void {
        const ink = '#4E4760';
        const bladeCount = sn.bladeCount ?? 4;
        const hw = (sn.bladeWidth ?? 18) * 0.5;
        const flash = this._model.spinnerFlash[idx] ?? 0;
        const isBouncy = Boolean(sn.bouncy);
        const bodyCol = sn.color ?? (isBouncy ? '#F472B6' : '#38BDF8');
        const hiCol = isBouncy ? '#FCE7F3' : '#E0F2FE';

        // 120Hz interpolated rotation angle (gentle preview spin in Edit mode so spin direction is unmistakable!)
        const curA = this._model.spinnerAngles[idx] ?? sn.initialAngle ?? 0;
        const prevA = this._model.spinnerPrevAngles[idx] ?? curA;
        const drawAngle = this._model.simulating
            ? prevA + (curA - prevA) * alpha
            : (sn.initialAngle ?? 0) + Math.sin(this._time * 2.2) * 0.08 * Math.sign(sn.angularSpeed || 1);

        // Subtle rotation direction sweep guide arc outside tips so player immediately reads CW vs CCW spin!
        const dirSign = sn.angularSpeed >= 0 ? 1 : -1;
        const guideR = sn.radius + 11;
        VfxDraw.withAlpha(g, 0.34 + flash * 0.25, () => {
            for (let arcIdx = 0; arcIdx < 2; arcIdx++) {
                const baseA = (this._model.simulating ? drawAngle : this._time * sn.angularSpeed * 0.6) + arcIdx * Math.PI;
                const span = 0.62 * dirSign;
                const pts: number[] = [];
                for (let s = 0; s <= 6; s++) {
                    const a = baseA + (s / 6) * span;
                    pts.push(sn.x + Math.cos(a) * guideR, sn.y + Math.sin(a) * guideR);
                }
                g.drawLines(0, 0, pts, bodyCol, 2.2);
                const tipA = baseA + span;
                const tx = sn.x + Math.cos(tipA) * guideR;
                const ty = sn.y + Math.sin(tipA) * guideR;
                const tanX = -Math.sin(tipA) * dirSign;
                const tanY = Math.cos(tipA) * dirSign;
                const radX = Math.cos(tipA);
                const radY = Math.sin(tipA);
                g.drawLines(
                    0,
                    0,
                    [tx - tanX * 6 + radX * 4, ty - tanY * 6 + radY * 4, tx, ty, tx - tanX * 6 - radX * 4, ty - tanY * 6 - radY * 4],
                    bodyCol,
                    2.2
                );
            }
        });

        // Draw each rounded pastel paddle blade in world space
        const stepAng = (Math.PI * 2) / bladeCount;
        for (let k = 0; k < bladeCount; k++) {
            const a = drawAngle + k * stepAng;
            const cos = Math.cos(a);
            const sin = Math.sin(a);
            const nx = -sin;
            const ny = cos;
            const rInner = 10;
            const rOuter = sn.radius;
            const p0x = sn.x + cos * rInner + nx * hw;
            const p0y = sn.y + sin * rInner + ny * hw;
            const p1x = sn.x + cos * rOuter + nx * (hw * 0.92);
            const p1y = sn.y + sin * rOuter + ny * (hw * 0.92);
            const p2x = sn.x + cos * rOuter - nx * (hw * 0.92);
            const p2y = sn.y + sin * rOuter - ny * (hw * 0.92);
            const p3x = sn.x + cos * rInner - nx * hw;
            const p3y = sn.y + sin * rInner - ny * hw;
            const tipX = sn.x + cos * rOuter;
            const tipY = sn.y + sin * rOuter;

            g.drawPoly(0, 0, [p0x, p0y, p1x, p1y, p2x, p2y, p3x, p3y], flash > 0.2 ? '#FEF08A' : bodyCol, ink, 2.8);
            g.drawCircle(tipX, tipY, hw * 0.94, flash > 0.2 ? '#FEF08A' : bodyCol, ink, 2.6);
            // Glossy inner bevel stripe
            VfxDraw.withAlpha(g, 0.55, () => {
                g.drawLine(
                    sn.x + cos * (rInner + 8) + nx * (hw * 0.35),
                    sn.y + sin * (rInner + 8) + ny * (hw * 0.35),
                    sn.x + cos * (rOuter - 6) + nx * (hw * 0.35),
                    sn.y + sin * (rOuter - 6) + ny * (hw * 0.35),
                    hiCol,
                    3.2
                );
            });
            if (isBouncy) {
                g.drawCircle(tipX - cos * 4, tipY - sin * 4, 3.2, '#FEF08A');
            }
        }

        // Golden ceramic center hub with rotating 4-point star bolt
        g.drawCircle(sn.x, sn.y, 15.5, '#FEF3C7', ink, 2.8);
        g.drawCircle(sn.x, sn.y, 9.5, '#F59E0B', ink, 1.8);
        this._drawStarburst4(g, sn.x, sn.y, 6.5, 2.4, '#FFFFFF', drawAngle);
    }

    /** Clean storybook cel-art renderer for Dynamic Pivot Seesaws (120Hz interpolated angle, zero flashy VFX). */
    private _drawSeesaw(g: Laya.Graphics, sw: PhysicsSeesaw, st: SeesawState, alpha = 1): void {
        const ink = '#4E4760';
        const hw = sw.w * 0.5;
        const hh = (sw.h ?? 20) * 0.5;
        const drawAngle = st.prevAngle + (st.angle - st.prevAngle) * alpha;
        const cos = Math.cos(drawAngle);
        const sin = Math.sin(drawAngle);
        const pt = (lx: number, ly: number): [number, number] => [
            sw.x + lx * cos - ly * sin,
            sw.y + lx * sin + ly * cos,
        ];

        // Triangular wooden/brass fulcrum stand anchored beneath pivot
        const standTopY = sw.y + 4;
        const standBaseY = sw.y + 30;
        g.drawPoly(
            0,
            0,
            [sw.x, standTopY, sw.x - 18, standBaseY, sw.x + 18, standBaseY],
            '#CBD5E1',
            ink,
            2.6
        );
        g.drawPoly(
            0,
            0,
            [sw.x, standTopY + 5, sw.x - 9, standBaseY - 3, sw.x + 9, standBaseY - 3],
            '#94A3B8'
        );

        // Tilted plank body (quad polygon in world coordinates — zero nested save/scale drift)
        const [x0, y0] = pt(-hw, -hh);
        const [x1, y1] = pt(hw, -hh);
        const [x2, y2] = pt(hw, hh);
        const [x3, y3] = pt(-hw, hh);
        const bodyCol = sw.color ?? '#F59E0B';
        g.drawPoly(0, 0, [x0, y0, x1, y1, x2, y2, x3, y3], bodyCol, ink, 3.0);

        // Soft upper bevel highlight strip
        const [hx0, hy0] = pt(-hw + 6, -hh + 3);
        const [hx1, hy1] = pt(hw - 6, -hh + 3);
        VfxDraw.withAlpha(g, 0.45, () => {
            g.drawLine(hx0, hy0, hx1, hy1, '#FFFBEB', 4.5);
        });

        // Grip tick marks near left & right tips so lever balance is instantly readable
        for (const side of [-1, 1]) {
            for (let k = 0; k < 2; k++) {
                const lx = side * (hw - 20 - k * 14);
                const [tx0, ty0] = pt(lx, -hh + 3);
                const [tx1, ty1] = pt(lx, hh - 3);
                VfxDraw.withAlpha(g, 0.38, () => {
                    g.drawLine(tx0, ty0, tx1, ty1, ink, 2.2);
                });
            }
        }

        // Center brass pivot bolt
        g.drawCircle(sw.x, sw.y, 10.5, '#FEF3C7', ink, 2.6);
        g.drawCircle(sw.x, sw.y, 4.2, '#D97706');
    }

    /** Clean storybook cel-art renderer for Heavy Rolling Boulders (smooth interpolation + rock facets). */
    private _drawBoulder(g: Laya.Graphics, bd: BoulderState, alpha: number): void {
        if (!bd.alive) return;
        const bx = bd.prevX + (bd.x - bd.prevX) * alpha;
        const by = bd.prevY + (bd.y - bd.prevY) * alpha;
        const r = bd.radius;
        const ink = '#4E4760';

        // Outer solid boulder silhouette
        g.drawCircle(bx, by, r, bd.color || '#64748B', ink, 3.0);
        // Lighter sunlit upper-left rock cap
        g.drawCircle(bx - r * 0.16, by - r * 0.16, r * 0.68, '#94A3B8');
        // Rotating stone facets & carved rune notches so rolling spin is unmistakably crisp
        for (let k = 0; k < 3; k++) {
            const a = bd.rot + (k * Math.PI * 2) / 3;
            const fx = bx + Math.cos(a) * r * 0.48;
            const fy = by + Math.sin(a) * r * 0.48;
            g.drawCircle(fx, fy, r * 0.19, '#475569');
        }
        // Subtle specular pebble glint
        VfxDraw.withAlpha(g, 0.72, () => {
            g.drawCircle(bx - r * 0.34, by - r * 0.34, r * 0.18, '#F1F5F9');
        });
    }

    /** Clean storybook cel-art renderer for Peach Twin Buddy ("一桥两用" dual-escort companion). */
    private _drawTwinBuddy(g: Laya.Graphics, tw: TwinBuddyState, alpha: number): void {
        if (!tw.alive) return;
        const tx = tw.spawned ? tw.prevX + (tw.x - tw.prevX) * alpha : tw.x;
        const ty = tw.spawned ? tw.prevY + (tw.y - tw.prevY) * alpha : tw.y;
        const cs = 1.18;
        const r = ORBIT_BALL_RADIUS * 0.94 * cs;
        const ink = '#4E4760';
        const tint = tw.color || '#F472B6';

        // Soft peach-pink ribbon trail when gliding
        if (tw.spawned && tw.trail.length >= 2) {
            for (let i = 1; i < tw.trail.length; i++) {
                const frac = i / tw.trail.length;
                VfxDraw.withAlpha(g, frac * 0.46, () => {
                    g.drawLine(tw.trail[i - 1].x, tw.trail[i - 1].y, tw.trail[i].x, tw.trail[i].y, tint, 2.6 + frac * 8.5);
                });
            }
        }

        // Wait-state slight transparency before staggered departure
        const bodyAlpha = !tw.spawned && this._model.simulating ? 0.68 : 1.0;
        VfxDraw.withAlpha(g, bodyAlpha, () => {
            // Fluffy peach cloud silhouette
            g.drawCircle(tx, ty, r, '#FFF1F2', ink, 2.8);
            g.drawCircle(tx - r * 0.34, ty + r * 0.08, r * 0.56, '#FFE4E6');
            g.drawCircle(tx + r * 0.34, ty + r * 0.08, r * 0.56, '#FFE4E6');
            g.drawCircle(tx, ty - r * 0.08, r * 0.72, '#FFF1F2');
            // Cute pink bow on top so players instantly tell Twin Buddy apart from Hero Buddy
            g.drawPoly(0, 0, [tx - 1, ty - r + 1, tx - 11, ty - r - 6, tx - 10, ty - r + 5], tint, ink, 1.8);
            g.drawPoly(0, 0, [tx + 1, ty - r + 1, tx + 11, ty - r - 6, tx + 10, ty - r + 5], tint, ink, 1.8);
            g.drawCircle(tx, ty - r + 1, 3.2, '#FDE047', ink, 1.5);
            // Expressive eyes & rosy cheeks
            const lx = Math.max(-3, Math.min(3, tw.vx * 0.008)) * cs;
            const ly = Math.max(-2.5, Math.min(2.5, tw.vy * 0.008)) * cs;
            g.drawCircle(tx - 5.2 * cs + lx, ty - 1.2 * cs + ly, 2.8 * cs, '#3B2D63');
            g.drawCircle(tx + 5.2 * cs + lx, ty - 1.2 * cs + ly, 2.8 * cs, '#3B2D63');
            g.drawCircle(tx - 6.0 * cs + lx, ty - 2.2 * cs + ly, 1.0 * cs, '#FFFFFF');
            g.drawCircle(tx + 4.4 * cs + lx, ty - 2.2 * cs + ly, 1.0 * cs, '#FFFFFF');
            VfxDraw.withAlpha(g, 0.58, () => {
                g.drawCircle(tx - 8.6 * cs + lx, ty + 3.2 * cs + ly, 2.4 * cs, '#FB7185');
                g.drawCircle(tx + 8.6 * cs + lx, ty + 3.2 * cs + ly, 2.4 * cs, '#FB7185');
            });
            // Cheerful smile
            g.drawLines(0, 0, [tx - 3.2 + lx, ty + 3.6 + ly, tx + lx, ty + 5.5 + ly, tx + 3.2 + lx, ty + 3.6 + ly], '#3B2D63', 1.8);
        });

        // Clean countdown micro-pill above Twin Buddy before launch, or "等待伙伴" above Goal when Hero arrived first!
        if (!tw.spawned && this._model.simulating) {
            const label = `${Math.max(0.1, tw.delayLeft).toFixed(1)}s`;
            this._drawCeramicCapsule(g, tx - 24, ty - r - 30, 48, 20, {
                fill: '#FFF1F2',
                border: tint,
                borderW: 1.5,
                shadowY: 1,
            });
            VfxDraw.drawText(g, label, tx, ty - r - 27, 'bold 12px PingFang SC', '#BE185D', 'transparent', 0);
        } else if (!this._model.simulating) {
            const isEn = this._meta.settings.language === 'en';
            const sameSpot = Math.hypot(tw.x - this._model.spec.ballStart.x, tw.y - this._model.spec.ballStart.y) < 18;
            const pillX = sameSpot ? tx - 48 : tx - 38;
            const pillY = sameSpot ? ty - r - 44 : ty - r - 30;
            const pillW = sameSpot ? 96 : 76;
            this._drawCeramicCapsule(g, pillX, pillY, pillW, 20, {
                fill: '#FFF1F2',
                border: tint,
                borderW: 1.4,
                shadowY: 1,
            });
            VfxDraw.drawText(
                g,
                isEn ? `Twin +${tw.delayLeft.toFixed(1)}s` : `双云团 +${tw.delayLeft.toFixed(1)}s`,
                pillX + pillW * 0.5,
                pillY + 3,
                'bold 11.5px PingFang SC',
                '#BE185D',
                'transparent',
                0
            );
        }
        if (this._model.heroWaitingForTwin && this._model.simulating && !this._model.levelWon) {
            const goalPl = this._model.spec.planets.find((p) => p.isGoal);
            if (goalPl) {
                const isEn = this._meta.settings.language === 'en';
                const wW = 92;
                const wx = goalPl.x - wW * 0.5;
                const wy = goalPl.y - goalPl.radius - 42;
                this._drawCeramicCapsule(g, wx, wy, wW, 22, {
                    fill: '#FFF1F2',
                    border: tint,
                    borderW: 1.5,
                    shadowY: 1,
                });
                VfxDraw.drawText(
                    g,
                    isEn ? 'Wait Twin...' : '等待伙伴...',
                    goalPl.x,
                    wy + 4,
                    'bold 12px PingFang SC',
                    '#BE185D',
                    'transparent',
                    0
                );
            }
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
            const cs = 1.2;
            VfxDraw.withAlpha(g, 0.35, () => g.drawCircle(rx, ry, (ORBIT_BALL_RADIUS + 4) * cs, col));
            g.drawCircle(rx, ry, ORBIT_BALL_RADIUS * 0.9 * cs, '#FFFFFF', col, 3.0 * cs);
            g.drawCircle(rx - 4.5 * cs, ry - 1.5 * cs, 2.4 * cs, '#3B2D63');
            g.drawCircle(rx + 4.5 * cs, ry - 1.5 * cs, 2.4 * cs, '#3B2D63');
        };
        drawMini(f0.c0a, f0.c0x, f0.c0y, f1.c0a ? f1.c0x : f0.c0x, f1.c0a ? f1.c0y : f0.c0y, '#38BDF8');
        drawMini(f0.c1a, f0.c1x, f0.c1y, f1.c1a ? f1.c1x : f0.c1x, f1.c1a ? f1.c1y : f0.c1y, '#FB7185');
        // Hero Buddy highlight orb
        const overGlow = f0.over > 0.4;
        const hs = HERO_BUDDY_VISUAL_SCALE;
        VfxDraw.withAlpha(g, overGlow ? 0.45 : 0.25, () => {
            g.drawCircle(bx, by, (ORBIT_BALL_RADIUS + (overGlow ? 12 : 6)) * hs, overGlow ? '#FDE047' : '#818CF8');
        });
        g.drawCircle(bx, by, ORBIT_BALL_RADIUS * hs, '#FFFFFF', '#4E4760', 3.2 * hs);
        g.drawCircle(bx - 5.5 * hs, by - 2 * hs, 3.0 * hs, '#3B2D63');
        g.drawCircle(bx + 5.5 * hs, by - 2 * hs, 3.0 * hs, '#3B2D63');
        g.drawCircle(bx - 6.3 * hs, by - 3 * hs, 1.1 * hs, '#FFFFFF');
        g.drawCircle(bx + 4.7 * hs, by - 3 * hs, 1.1 * hs, '#FFFFFF');
        g.drawCircle(bx - 9 * hs, by + 3 * hs, 2.6 * hs, '#FDA4AF');
        g.drawCircle(bx + 9 * hs, by + 3 * hs, 2.6 * hs, '#FDA4AF');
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

    /** Clean minimalist mid-flight Star-Hop pill only (hidden on pure hand-drawn stages where assist is locked!). */
    private _drawLiveComboAndHopHud(g: Laya.Graphics): void {
        if (
            !this._model.isMidFlightAssistAllowed() ||
            !this._model.simulating ||
            this._model.levelWon ||
            this._model.levelFailed ||
            this._isAnyModalOpen()
        ) {
            return;
        }
        const isEn = this._meta.settings.language === 'en';
        const h = this._hud;

        if (!this._liveBulletTime && this._model.activeCannonIdx < 0) {
            const charges = this._model.starHopCharges;
            const hx = h.starHopX;
            const hy = h.starHopY;
            const pw = h.starHopW;
            const ph = h.starHopH;
            const ready = charges > 0;
            const hopSp = this._ui.getSpring('star_hop_btn');
            const hs = 1 + hopSp.hoverT * 0.05 - hopSp.pressT * 0.07;
            VfxDraw.withAlpha(g, ready ? 0.96 : 0.48, () => {
                g.save();
                g.translate(hx * (1 - hs), hy * (1 - hs));
                g.scale(hs, hs);
                this._drawCeramicCapsule(g, hx - pw * 0.5, hy - ph * 0.5, pw, ph, {
                    fill: ready ? '#F0F9FF' : '#F8FAFC',
                    border: ready ? '#0EA5E9' : CERAMIC_BORDER,
                    borderW: ready ? 2.0 : 1.4,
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

    /** Clean minimalist mid-flight draw timer bar + subtle inverted-gravity edge cue (zero screen dim/ring clutter). */
    private _drawBulletTimeAndGravityOverlay(g: Laya.Graphics): void {
        const vb = this._vp.virtualBounds;
        if (this._bulletTimeAlpha > 0.02) {
            const a = this._bulletTimeAlpha;
            const isEn = this._meta.settings.language === 'en';
            const sandRatio = Math.max(0, Math.min(1, this._bulletTimeSand / Math.max(0.1, this._bulletTimeSandMax)));
            const secTxt = this._bulletTimeSand.toFixed(1);
            const pillTxt = isEn ? `⏱ BULLET-TIME ${secTxt}s` : `⏱ 补笔时间 ${secTxt}s`;
            const pw = isEn ? 236 : 210;
            const py = this._hud.dockPillY - 50;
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
            VfxDraw.withAlpha(g, 0.35, () => {
                g.drawRect(vb.minX, vb.minY, vb.width, 5, '#06B6D4');
                g.drawRect(vb.minX, vb.maxY - 5, vb.width, 5, '#67E8F9');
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

        const bob = isMoving ? 0 : Math.sin(this._time * 2.4 + cr.x) * 3.0;
        const drawX = posX;
        const drawY = posY + bob;
        const rot = Math.sin(this._time * 1.15 + cr.x * 0.02) * 0.08;

        if (cr.breakable) {
            this._drawFragileCrystalCluster(g, drawX, drawY, cr.radius, rot);
        } else {
            this._drawAmethystCrystalCluster(g, drawX, drawY, cr.radius, rot, 1, false, false);
        }
    }

    private _drawStar(g: Laya.Graphics, x: number, y: number, r: number, predictedHit: boolean): void {
        const bob = Math.sin(this._time * 3.6 + x * 0.02) * 3.5;
        let sx = x;
        let cy = y + bob;
        let scale = predictedHit ? 1.12 : 1.0;

        // Subtle magnetic lean right before Buddy collects the star
        if (this._model.simulating && !this._model.levelWon && this._model.ball.alive) {
            const dx = this._model.ball.x - sx;
            const dy = this._model.ball.y - cy;
            const dist = Math.hypot(dx, dy);
            if (dist < 95 && dist > 1) {
                const pull = Math.pow(1 - dist / 95, 1.5);
                sx += (dx / dist) * pull * 9;
                cy += (dy / dist) * pull * 9;
                scale *= 1 + pull * 0.18;
            }
        }
        UiIcons.drawStar(g, sx, cy, r * scale, true, CERAMIC_INK, '#FDE047');
    }

    private _drawGhostAndPreview(g: Laya.Graphics): void {
        // Subtle dashed previous-run Ghost Trail + Crash X Marker
        const ghost = this._model.ghostTrail;
        if (ghost.length >= 4) {
            VfxDraw.withAlpha(g, 0.3, () => {
                for (let i = 0; i < ghost.length; i += 2) {
                    const pt = ghost[i];
                    g.drawCircle(pt.x, pt.y, 3.4, '#FB7185', '#FFFFFF', 1.0);
                }
            });
            if (this._model.lastCrashPos) {
                const cp = this._model.lastCrashPos;
                VfxDraw.withAlpha(g, 0.7, () => {
                    g.drawLine(cp.x - 6, cp.y - 6, cp.x + 6, cp.y + 6, '#E11D48', 2.4);
                    g.drawLine(cp.x + 6, cp.y - 6, cp.x - 6, cp.y + 6, '#E11D48', 2.4);
                });
            }
        }

        const prev = this._previewData.points;
        const winReady = this._previewData.willWin;
        const willCrash = this._previewData.willCrash;
        const dockTopW = this._virtualToWorld(W * 0.5, this._hud.dockPillY - 14).y;
        const dockLeftW = this._virtualToWorld(this._hud.dockPillX - 20, this._hud.dockPillY).x;
        const dockRightW = this._virtualToWorld(this._hud.speedX + this._hud.speedR + 20, this._hud.dockPillY).x;

        // Clean uniform pearl trajectory guide dots (batched, zero shimmer waves or bounce diamonds!)
        const pearlStep = 22;
        const maxBeads = this._effectiveQuality === 'low' ? 28 : 44;
        const phaseOffset = (this._time * 36) % pearlStep;
        let segAcc = 0;
        let nextMark = phaseOffset;
        let drawn = 0;
        let beadCount = 0;
        for (let i = 1; i < prev.length; i++) {
            const p1 = prev[i - 1];
            const p2 = prev[i];
            const seg = Math.hypot(p2.x - p1.x, p2.y - p1.y);
            if (seg > 120) {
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
                const inDockLane = px >= dockLeftW && px <= dockRightW;
                const dockFade = inDockLane && py > dockTopW ? Math.max(0, 1 - (py - dockTopW) / 22) : 1;
                if (dockFade <= 0.04) {
                    nextMark += pearlStep;
                    continue;
                }
                const nearCrash = willCrash && i > prev.length - 26;
                const rimCol = winReady ? '#059669' : nearCrash ? '#E11D48' : '#4F46E5';
                const coreCol = winReady ? '#ECFDF5' : nearCrash ? '#FFF1F2' : '#FFFFFF';
                const rad = 3.0 + fade * 1.5;
                const effAlpha = Math.min(0.92, fade * 0.85) * dockFade;
                const bIdx = beadCount++;
                this._beadX[bIdx] = px;
                this._beadY[bIdx] = py;
                this._beadR[bIdx] = rad;
                this._beadCore[bIdx] = coreCol;
                this._beadRim[bIdx] = rimCol;
                this._beadBucket[bIdx] = effAlpha >= 0.72 ? 0 : effAlpha >= 0.45 ? 1 : 2;
                nextMark += pearlStep;
            }
            segAcc += seg;
        }
        if (beadCount > 0) {
            const bucketAlphas = [0.88, 0.6, 0.34];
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
                    g.drawCircle(px, py, rad, this._beadCore[b], this._beadRim[b], 1.4);
                }
                g.restore();
            }
        }

        // Crisp clean X at predicted crash point (no pulsing circle aura!)
        if (willCrash && this._previewData.crashPos) {
            const cx = Math.max(28, Math.min(W - 28, this._previewData.crashPos.x));
            const maxSafeY = cx >= dockLeftW && cx <= dockRightW ? dockTopW - 6 : H - 28;
            const cy = Math.max(84, Math.min(maxSafeY, this._previewData.crashPos.y));
            const arm = 7.5;
            VfxDraw.withAlpha(g, 0.92, () => {
                g.drawLine(cx - arm, cy - arm, cx + arm, cy + arm, '#FFFFFF', 4.4);
                g.drawLine(cx + arm, cy - arm, cx - arm, cy + arm, '#FFFFFF', 4.4);
                g.drawLine(cx - arm, cy - arm, cx + arm, cy + arm, '#E11D48', 2.5);
                g.drawLine(cx + arm, cy - arm, cx - arm, cy + arm, '#E11D48', 2.5);
            });
        } else if (this._previewData.willStall && prev.length >= 2) {
            const endPt = prev[prev.length - 1];
            const sx = Math.max(28, Math.min(W - 28, endPt.x));
            const maxSafeY = sx >= dockLeftW && sx <= dockRightW ? dockTopW - 6 : H - 28;
            const sy = Math.max(84, Math.min(maxSafeY, endPt.y));
            VfxDraw.withAlpha(g, 0.9, () => {
                g.drawCircle(sx, sy, 9.0, '#FFFBEB', CERAMIC_GOLD, 1.8);
                g.drawLine(sx - 2.5, sy - 3.4, sx - 2.5, sy + 3.4, '#D97706', 2.0);
                g.drawLine(sx + 2.5, sy - 3.4, sx + 2.5, sy + 3.4, '#D97706', 2.0);
            });
        }
    }

    private _drawHintStroke(g: Laya.Graphics, hint: InkStroke, stepNum = 1, totalCount = 1): void {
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

        // Minimal Start & End anchor dots (+ crisp numbered step badge ①②③ on multi-stroke puzzles!)
        const pStart = pts[0];
        const pEnd = pts[pts.length - 1];
        VfxDraw.withAlpha(g, winReady ? 0.38 : 0.96, () => {
            if (totalCount > 1) {
                g.drawCircle(pStart.x, pStart.y, 11.5, '#FEF08A', CERAMIC_INK, 2.0);
                VfxDraw.drawText(
                    g,
                    String(stepNum),
                    pStart.x,
                    pStart.y - 8,
                    'bold 14px PingFang SC',
                    CERAMIC_INK,
                    'transparent',
                    0
                );
            } else {
                g.drawCircle(pStart.x, pStart.y, 5.2, '#FEF08A', CERAMIC_INK, 1.6);
            }
            g.drawCircle(pEnd.x, pEnd.y, 6.0, hint.color, '#FFFFFF', 1.8);
        });

        const pMid = sampleByArc(totalLen * 0.5);
        const badgeX = Math.max(46, Math.min(W - 46, pMid.x));
        const badgeY = Math.max(82, Math.min(H - 114, pMid.y - 28));
        if (winReady) {
            const checkPulse = 1 + Math.sin(this._time * 5.2) * 0.08;
            const br = 11 * checkPulse;
            g.drawCircle(badgeX, badgeY, br, '#ECFDF5', CERAMIC_MINT, 2.0);
            g.drawLines(
                0,
                0,
                [badgeX - 4.6, badgeY + 0.4, badgeX - 1.2, badgeY + 3.8, badgeX + 5.0, badgeY - 3.8],
                '#059669',
                2.4
            );
            const spkR = 4.2 + Math.sin(this._time * 7.2) * 1.4;
            VfxDraw.withAlpha(g, 0.85, () => {
                this._drawStarburst4(g, badgeX + 13, badgeY - 9, spkR, spkR * 0.3, '#34D399', this._time * 2.2);
                this._drawStarburst4(g, badgeX - 12, badgeY - 7, spkR * 0.65, spkR * 0.22, '#FFFFFF', -this._time * 2.6);
            });
        } else {
            // Self-evident cel-art Brush Medallion visible on BOTH mobile touch & desktop (replaces hidden keycap!)
            g.drawCircle(badgeX, badgeY + 2, 16, hint.color);
            g.drawCircle(badgeX, badgeY, 16, '#FFFDF8', CERAMIC_INK, 2.0);
            if (hint.kind === 'bounce') UiIcons.drawBounceBrush(g, badgeX, badgeY, 10.5, INK_COLORS.bounce);
            else if (hint.kind === 'boost') UiIcons.drawBoostBrush(g, badgeX, badgeY, 10.5, INK_COLORS.boost);
            else if (hint.kind === 'magnet') UiIcons.drawMagnetBrush(g, badgeX, badgeY, 10.5, INK_COLORS.magnet);
            else UiIcons.drawBridgeBrush(g, badgeX, badgeY, 10.5, INK_COLORS.normal);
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
            // Mint Boost with Real-Time Uphill Slope Intuition (Scheme B):
            // Flat/downhill segments glow bright mint with crisp chevrons; moderate climbs taper; steep >=34° climbs dim to slate with zero chevrons!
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
            let tailSlopeEff = 1.0;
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
                const slopeEff = computeBoostSlopeEfficiency(ty);
                if (i >= renderPts.length - 4) tailSlopeEff = slopeEff;
                if (slopeEff <= 0.08) {
                    // Steep >=34° uphill stall zone: clearly dim to slate-grey so player feels zero-thrust physics instantly!
                    g.drawLine(p1.x, p1.y, p2.x, p2.y, '#94A3B8', innerW);
                    VfxDraw.withAlpha(g, 0.52, () => {
                        g.drawLine(p1.x, p1.y, p2.x, p2.y, '#CBD5E1', 2.2);
                    });
                    distAcc = (distAcc + seg) % spacing;
                    continue;
                }
                const effVis = 0.42 + 0.58 * slopeEff;
                if (slopeEff < 0.55) {
                    VfxDraw.withAlpha(g, (0.55 - slopeEff) * 0.75, () => {
                        g.drawLine(p1.x, p1.y, p2.x, p2.y, '#94A3B8', innerW);
                    });
                }
                let cur = spacing - distAcc;
                while (cur <= seg) {
                    const t = cur / seg;
                    const cx = p1.x + dx * t;
                    const cy = p1.y + dy * t;
                    const tipX = cx + tx * ((5.8 + flash * 1.5) * effVis);
                    const tipY = cy + ty * ((5.8 + flash * 1.5) * effVis);
                    const backX = cx - tx * (4.2 * effVis);
                    const backY = cy - ty * (4.2 * effVis);
                    const wing = (4.7 + flash * 0.85) * effVis;
                    VfxDraw.withAlpha(g, (0.48 + flash * 0.45) * effVis, () => {
                        g.drawLine(backX + nx * wing, backY + ny * wing, tipX, tipY, '#99F6E4', (4.4 + flash * 1.4) * effVis);
                        g.drawLine(backX - nx * wing, backY - ny * wing, tipX, tipY, '#99F6E4', (4.4 + flash * 1.4) * effVis);
                        if (slopeEff >= 0.55) {
                            const gBackX = backX - tx * 5.2;
                            const gBackY = backY - ty * 5.2;
                            const gTipX = tipX - tx * 5.2;
                            const gTipY = tipY - ty * 5.2;
                            g.drawLine(gBackX + nx * 3.4, gBackY + ny * 3.4, gTipX, gTipY, '#CCFBF1', 1.7);
                            g.drawLine(gBackX - nx * 3.4, gBackY - ny * 3.4, gTipX, gTipY, '#CCFBF1', 1.7);
                        }
                    });
                    VfxDraw.withAlpha(g, effVis, () => {
                        g.drawLine(backX + nx * wing, backY + ny * wing, tipX, tipY, '#FFFFFF', 2.2 + flash * 0.6);
                        g.drawLine(backX - nx * wing, backY - ny * wing, tipX, tipY, '#FFFFFF', 2.2 + flash * 0.6);
                    });
                    cur += spacing;
                }
                distAcc = (distAcc + seg) % spacing;
            }
            // Live active-stroke steep-slope micro-badge near brush tip so players immediately learn the 34° climb cap!
            if (st === this._activeStroke && !eraseTarget && tailSlopeEff <= 0.08 && totalArcLen >= 28) {
                const isEnTip = this._meta.settings.language === 'en';
                const lbl = isEnTip ? 'Too steep · 0 Boost' : '坡度过陡 · 无助推';
                const pw = isEnTip ? 148 : 138;
                const px = Math.max(82, Math.min(W - 82, pEnd.x));
                const py = Math.max(92, pEnd.y - (this._isTouchPointer ? 44 : 36));
                this._drawCeramicCapsule(g, px - pw * 0.5, py - 14, pw, 28, {
                    fill: '#F8FAFC',
                    alpha: 0.97,
                    border: '#64748B',
                    borderW: 1.7,
                    shadowY: 1.8,
                });
                VfxDraw.drawText(g, lbl, px, py - 8, 'bold 14px PingFang SC', '#334155', 'transparent', 0);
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
                if (b.points.length < 2) continue;
                const bEnds = [b.points[0], b.points[b.points.length - 1]];
                for (let ei = 0; ei < 2; ei++) {
                    for (let ej = 0; ej < 2; ej++) {
                        const pa = aEnds[ei];
                        const pb = bEnds[ej];
                        if (Math.hypot(pa.x - pb.x, pa.y - pb.y) <= 5.5) {
                            const jx = (pa.x + pb.x) * 0.5;
                            const jy = (pa.y + pb.y) * 0.5;
                            if (a.kind === b.kind) {
                                g.drawCircle(jx, jy, 6.2, a.color);
                                g.drawCircle(jx, jy, 3.6, '#FFFFFF');
                                g.drawCircle(jx, jy, 2.0, a.color);
                            } else {
                                // Dual-tone ceramic coupler bead when two distinct ink brushes weld seamlessly!
                                g.drawCircle(jx, jy, 7.0, '#FFFDF9', '#4E4760', 1.8);
                                g.drawCircle(jx - 2.1, jy, 3.3, a.color);
                                g.drawCircle(jx + 2.1, jy, 3.3, b.color);
                                g.drawCircle(jx, jy, 1.9, '#FFFFFF');
                            }
                        }
                    }
                }
            }
        }
        // Crisp ceramic pearl Endpoint & Mid-Bridge Sculpting handles across ALL strokes in Edit mode (zero pulsing halo rings!)
        if (
            strokes.length > 0 &&
            !this._model.simulating &&
            !this._launchWindupActive &&
            this._model.tool === 'draw' &&
            !this._activeStroke &&
            !this._isAnyModalOpen() &&
            !this._isShowingResult()
        ) {
            const wPtr = this._virtualToWorld(this._pointer.x, this._pointer.y);
            const zoomNow = Math.max(1.0, this._lastRenderZoom);
            const endHoverR = (this._isTouchPointer ? SCULPT_END_HIT_TOUCH_PX : SCULPT_END_HIT_MOUSE_PX) / zoomNow;
            const midHoverR = (this._isTouchPointer ? SCULPT_MID_HIT_TOUCH_PX : SCULPT_MID_HIT_MOUSE_PX) / zoomNow;
            const activeBrush = this._model.inkKind;
            let lastMatchIdx = -1;
            for (let si = strokes.length - 1; si >= 0; si--) {
                if (strokes[si].kind === activeBrush && strokes[si].points.length >= 2) {
                    lastMatchIdx = si;
                    break;
                }
            }
            const touchScale = this._isTouchPointer ? 1.18 : 1.0;
            for (let si = 0; si < strokes.length; si++) {
                const st = strokes[si];
                // Hide sculpt handles on strokes whose brush differs from the active brush (matches _onDown rule 1:1)
                if (st.points.length < 2 || st.kind !== activeBrush) continue;
                const isLatest = si === lastMatchIdx;
                const isSculpted = this._nudgeStroke === st;
                const ends: Array<{ kind: 'start' | 'end'; pt: Vec2 }> = [
                    { kind: 'start', pt: st.points[0] },
                    { kind: 'end', pt: st.points[st.points.length - 1] },
                ];
                for (const item of ends) {
                    const active = isSculpted && this._nudgeEnd === item.kind;
                    const hovered =
                        !this._nudgeStroke &&
                        this._pointerInCanvas &&
                        Math.hypot(wPtr.x - item.pt.x, wPtr.y - item.pt.y) <= endHoverR;
                    if (active || hovered) {
                        const hr = (active ? 9.2 : 8.0) * touchScale;
                        g.drawCircle(item.pt.x, item.pt.y, hr, active ? '#FEF08A' : '#FFFFFF', '#4E4760', 2.4);
                        g.drawCircle(item.pt.x, item.pt.y, hr * 0.4, active ? '#D97706' : st.color);
                    } else if (isLatest) {
                        const ir = 5.2 * touchScale;
                        VfxDraw.withAlpha(g, 0.88, () => {
                            g.drawCircle(item.pt.x, item.pt.y, ir, '#FFFDF8', '#4E4760', 1.7);
                            g.drawCircle(item.pt.x, item.pt.y, ir * 0.44, st.color);
                        });
                    } else {
                        VfxDraw.withAlpha(g, 0.62, () => {
                            g.drawCircle(item.pt.x, item.pt.y, 4.0 * touchScale, '#FFFDF8', st.color, 1.5);
                        });
                    }
                }
                // Discoverable Mid-Bridge Sculpting Diamond Pearl Handle (visible on every long stroke >= 64px!)
                if (st.length >= 64 && st.points.length >= 3) {
                    const midIdx = isSculpted && this._nudgeEnd === 'mid'
                        ? Math.max(1, Math.min(st.points.length - 2, Math.round((st.points.length - 1) * this._nudgeAnchorU)))
                        : Math.floor(st.points.length * 0.5);
                    const midPt = st.points[midIdx];
                    const midActive = isSculpted && this._nudgeEnd === 'mid';
                    const midHovered =
                        !this._nudgeStroke &&
                        this._pointerInCanvas &&
                        Math.hypot(wPtr.x - midPt.x, wPtr.y - midPt.y) <= midHoverR;
                    const mr = (midActive ? 8.8 : midHovered ? 7.6 : isLatest ? 5.6 : 4.4) * touchScale;
                    const col = midActive ? '#D97706' : st.color;
                    VfxDraw.withAlpha(g, midActive || midHovered ? 0.98 : isLatest ? 0.86 : 0.58, () => {
                        g.drawCircle(
                            midPt.x,
                            midPt.y,
                            mr,
                            midActive ? '#FEF08A' : '#FFFDF8',
                            midActive || midHovered ? '#4E4760' : col,
                            midActive || midHovered ? 2.3 : 1.7
                        );
                        const dr = mr * 0.44;
                        g.drawPoly(0, 0, [midPt.x, midPt.y - dr, midPt.x + dr, midPt.y, midPt.x, midPt.y + dr, midPt.x - dr, midPt.y], col);
                    });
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
        const ballX = this._model.ball.x;
        const ballY = this._model.ball.y;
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
            const sx = drawX + (rig.scarfX[i] - ballX) * s;
            const sy = drawY + (rig.scarfY[i] - ballY) * s;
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
            const mx = drawX + (rig.scarfX[ni] - ballX) * s;
            const my = drawY + (rig.scarfY[ni] - ballY) * s;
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
            const ballX = this._model.ball.x;
            const ballY = this._model.ball.y;
            for (let i = 0; i < BUDDY_HAT_NODES; i++) {
                hx.push(drawX + (rig.hatX[i] - ballX) * s);
                hy.push(drawY + (rig.hatY[i] - ballY) * s);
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

        // Delicate cord & crisp Golden Crescent Moon charm (no hazy halo circle)
        g.drawLine(tipX, tipY, bellX, bellY - 2.0 * s, ink, 1.8 * s);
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

        // Main Soft-Body Marshmallow Fill + Bold #4E4760 Storybook Outline (crisp silhouette without aura glow!)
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
        const isAirborne = this._model.simulating || this._model.levelWon;

        // Soft elliptical ground contact shadow beneath Buddy when standing on start ramp or rolling
        if (!this._model.levelWon && (!isAirborne || this._rollingBlend > 0.15)) {
            const shAlpha = isAirborne ? 0.2 * this._rollingBlend : 0.22;
            const shSlope = isAirborne ? this._rollingSlopeAngle : (this._model.spec.platforms[0]?.angle ?? 0);
            g.save();
            g.translate(bx, by + ORBIT_BALL_RADIUS + 1);
            g.rotate(shSlope);
            g.scale(1.5, 0.36);
            VfxDraw.withAlpha(g, shAlpha, () => {
                g.drawCircle(0, 0, 15, CERAMIC_INK);
            });
            g.restore();
        }

        // Joyful little victory hop while Buddy orbits the Sunny Goal Planet
        if (this._model.levelWon) {
            const goal = this._model.spec.planets.find((p) => p.isGoal);
            const hopWave = Math.abs(Math.sin(this._time * 12));
            if (goal) {
                const radX = bx - goal.x;
                const radY = by - goal.y;
                const radD = Math.hypot(radX, radY) || 1;
                bx += (radX / radD) * hopWave * 9;
                by += (radY / radD) * hopWave * 9;
            } else {
                by -= hopWave * 8;
            }
        }

        // Single clean pastel rainbow flight trail ribbon (zero slipstreams, sparkles, or speed lines!)
        if (b.trail.length >= 2) {
            const tLen = b.trail.length;
            for (let i = 1; i < tLen; i++) {
                const p1 = b.trail[i - 1];
                const p2 = b.trail[i];
                if (Math.hypot(p2.x - p1.x, p2.y - p1.y) > 120) continue;
                const ratio = i / tLen;
                const col = this._model.levelWon ? '#FDE047' : this._sampleRainbowHex(ratio);
                VfxDraw.withAlpha(g, ratio * 0.62, () => {
                    g.drawLine(p1.x, p1.y, p2.x, p2.y, col, 2.2 + ratio * 8.4);
                });
                VfxDraw.withAlpha(g, ratio * 0.66, () => {
                    g.drawLine(p1.x, p1.y, p2.x, p2.y, '#FFFFFF', 1.0 + ratio * 2.4);
                });
            }
        }

        const bsScale = HERO_BUDDY_VISUAL_SCALE;
        const extraBodyR = ORBIT_BALL_RADIUS * (bsScale - 1);
        const seatLiftY = !isAirborne ? -extraBodyR : -this._rollingBlend * extraBodyR * 0.45;
        const drawX = bx;
        const drawY = by + seatLiftY;

        // Render our crisp enlarged Star-Cloud Buddy (soft body + flowing rainbow cape + wizard nightcap)
        this._drawStarSproutBuddy(g, drawX, drawY, this._buddyRig, bsScale, undefined, true);

        // Minimalist `?` cue only when Buddy is stalled
        if (this._model.isStalled && !this._model.levelWon && !this._model.levelFailed) {
            const qBob = Math.sin(this._time * 5) * 2.5;
            const qx = drawX + 28 * bsScale;
            const qy = drawY - 32 * bsScale + qBob;
            VfxDraw.withAlpha(g, 0.95, () => {
                g.drawCircle(qx, qy, 12, '#FFFBEB', CERAMIC_GOLD, 1.6);
                VfxDraw.drawText(g, '?', qx, qy - 7, 'bold 14px PingFang SC', '#D97706', 'transparent', 0);
            });
        }
    }

    /** Minimalist diegetic canvas cursor: brush-distinct micro-motif + live ink-cost delta + Shift-Ruler protractor + Touch lift stem! */
    private _drawCanvasCursor(g: Laya.Graphics): void {
        const rawPx = this._pointer.x;
        const rawPy = this._pointer.y;
        const touchLifted = this._isTouchPointer && this._model.tool === 'draw' && !this._rightErasing;
        let px = rawPx;
        let py = touchLifted ? Math.max(TOP_LEFT_Y + TOP_LEFT_H + 6, rawPy - TOUCH_DRAW_LIFT_PX) : rawPy;
        if (this._isShowcaseMode && this._activeStroke && this._activeStroke.points.length >= 2) {
            const tip = this._activeStroke.points[this._activeStroke.points.length - 1];
            const sp = this._worldToVirtual(tip.x, tip.y);
            px = sp.x;
            py = sp.y;
        }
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
                    const tx = Math.min(W - 44, px + 42);
                    const ty = Math.max(72, py - (this._isTouchPointer ? 34 : 22));
                    this._drawCeramicCapsule(g, tx - 30, ty - 14, 60, 28, {
                        fill: '#ECFDF5',
                        alpha: 0.96,
                        border: CERAMIC_MINT,
                        borderW: 1.7,
                        shadowY: 1.8,
                    });
                    VfxDraw.drawText(g, `+${refundPct}%`, tx, ty - 8, 'bold 14px PingFang SC', '#047857', 'transparent', 0);
                }
            }
            return;
        }

        const blocked = this._isPointBlockedFromDrawing(px, py);
        const col = blocked || inkRatio < 0.015 ? CERAMIC_CORAL : INK_COLORS[this._model.inkKind];
        const kind = this._model.inkKind;

        // Clean endpoint snap indicator dot (only when NOT hovering a same-brush sculpt handle, zero pulsing halo rings!)
        if (!this._activeStroke && !this._nudgeStroke && !blocked && inkRatio >= 0.015) {
            const wCursor = this._virtualToWorld(px, py);
            const zoomNow = Math.max(1.0, this._lastRenderZoom);
            const hoverSculpt = findSculptTargetForBrush(
                this._model.strokes,
                kind,
                wCursor.x,
                wCursor.y,
                (this._isTouchPointer ? SCULPT_END_HIT_TOUCH_PX : SCULPT_END_HIT_MOUSE_PX) / zoomNow,
                (this._isTouchPointer ? SCULPT_MID_HIT_TOUCH_PX : SCULPT_MID_HIT_MOUSE_PX) / zoomNow
            );
            const snapPt = hoverSculpt
                ? null
                : this._findSnapEndpoint(
                      wCursor.x,
                      wCursor.y,
                      kind,
                      (this._isTouchPointer ? SNAP_SAME_BRUSH_TOUCH_PX : SNAP_SAME_BRUSH_MOUSE_PX) / zoomNow,
                      true
                  );
            if (snapPt) {
                const snapScreen = this._worldToVirtual(snapPt.x, snapPt.y);
                VfxDraw.withAlpha(g, 0.78, () => {
                    g.drawLine(px, py, snapScreen.x, snapScreen.y, col, 1.4);
                    g.drawCircle(snapScreen.x, snapScreen.y, 4.2, '#FFFFFF', col, 1.8);
                });
            }
        } else if (this._activeStroke && this._dragEndSnapPt) {
            const sp = this._worldToVirtual(this._dragEndSnapPt.x, this._dragEndSnapPt.y);
            VfxDraw.withAlpha(g, 0.85, () => {
                g.drawLine(px, py, sp.x, sp.y, col, 1.5);
                g.drawCircle(sp.x, sp.y, 4.6, '#FFFFFF', col, 1.8);
            });
        }

        // Live directional Boost chevrons projecting forward only while actively dragging Boost ink (slope-honest with 34° climb cap!)
        let steepBoostTip = false;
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
                const slopeEff = computeBoostSlopeEfficiency(ty);
                steepBoostTip = slopeEff <= 0.08;
                if (slopeEff > 0.05) {
                    const nx = -ty;
                    const ny = tx;
                    const pulse = (this._time * 2.6) % 1;
                    const chevCol = slopeEff >= 0.72 ? '#14B8A6' : '#2DD4BF';
                    const chevCount = slopeEff >= 0.45 ? 2 : 1;
                    for (let k = 0; k < chevCount; k++) {
                        const dist = 16 + k * 10 + pulse * 5;
                        const cx = px + tx * dist;
                        const cy = py + ty * dist;
                        VfxDraw.withAlpha(g, (0.85 - k * 0.28) * Math.max(0.35, slopeEff), () => {
                            g.drawLine(cx - tx * 4.5 + nx * 5, cy - ty * 4.5 + ny * 5, cx + tx * 4.5, cy + ty * 4.5, chevCol, 2.2);
                            g.drawLine(cx - tx * 4.5 - nx * 5, cy - ty * 4.5 - ny * 5, cx + tx * 4.5, cy + ty * 4.5, chevCol, 2.2);
                        });
                    }
                }
            }
        }

        // Procreate-style crisp non-expanding QuickShape drafting charge arc around the nib (0.06s..0.30s hold)
        if (
            this._meta.settings.quickShape &&
            this._activeStroke &&
            !this._shiftHeld &&
            this._quickShapeSnapped === null &&
            this._activeStroke.length >= 42 &&
            this._quickShapeStillTimer > 0.06
        ) {
            const charge = Math.max(0, Math.min(1, (this._quickShapeStillTimer - 0.06) / 0.24));
            const arcR = 12.4;
            const segs = Math.max(3, Math.ceil(charge * 20));
            const arcPts: number[] = [];
            const startA = -Math.PI * 0.5;
            const spanA = charge * Math.PI * 2;
            for (let s = 0; s <= segs; s++) {
                const a = startA + (s / segs) * spanA;
                arcPts.push(px + Math.cos(a) * arcR, py + Math.sin(a) * arcR);
            }
            const endA = startA + spanA;
            VfxDraw.withAlpha(g, 0.96, () => {
                g.drawLines(0, 0, arcPts, '#FFFFFF', 4.4);
                g.drawLines(0, 0, arcPts, '#4E4760', 3.0);
                g.drawLines(0, 0, arcPts, col, 2.0);
                g.drawCircle(px + Math.cos(endA) * arcR, py + Math.sin(endA) * arcR, 2.3, '#FFFFFF', '#4E4760', 1.1);
            });
        }

        const nibR = this._activeStroke ? 5.6 : 4.8;
        const lowInk = inkRatio < 0.18 && !blocked;
        const nibRim = lowInk ? CERAMIC_CORAL : CERAMIC_INK;
        if (!this._nudgeStroke) {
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
                // R21: Golden Magnet Coaster nib (clean without pulsing outer halo ring)
                g.drawCircle(px, py, nibR + 0.5, col, nibRim, lowInk ? 2.0 : 1.6);
                g.drawCircle(px - 1.3, py - 1.3, 1.5, '#FEF9C3');
            } else {
                // Indigo Bridge: glossy ceramic enamel dot with inner lavender sheen ring!
                g.drawCircle(px, py, nibR + 0.5, col, nibRim, lowInk ? 2.0 : 1.6);
                g.drawCircle(px, py, nibR * 0.56, undefined, '#E0E7FF', 1.0);
                g.drawCircle(px - 1.4, py - 1.4, 1.5, CERAMIC_WHITE);
            }
        }

        // R17: Live Floating Ink-Cost Delta Micro-Pill above active brush tip while dragging (crisp 14px mobile legibility!)
        if (this._activeStroke && this._activeStroke.cost > 4 && !this._shiftHeld) {
            const budget = Math.max(1, this._model.spec.inkBudget);
            const usedPct = Math.max(1, Math.round((this._activeStroke.cost / budget) * 100));
            const parOk = this._model.isParInkEarned();
            const pillW = parOk ? 82 : 66;
            const pillH = 28;
            const lx = Math.max(pillW * 0.5 + 12, Math.min(W - pillW * 0.5 - 12, px));
            const ly = steepBoostTip
                ? Math.min(H - 122, py + 34)
                : Math.max(TOP_LEFT_Y + TOP_LEFT_H + 18, py - (this._isTouchPointer ? 56 : 38));
            VfxDraw.withAlpha(g, 0.96, () => {
                this._drawCeramicCapsule(g, lx - pillW * 0.5, ly - pillH * 0.5, pillW, pillH, {
                    fill: lowInk ? '#FFF1F2' : '#FFFDF9',
                    border: lowInk ? CERAMIC_CORAL : parOk ? CERAMIC_GOLD : col,
                    borderW: 1.7,
                    shadowY: 1.8,
                });
                VfxDraw.drawText(
                    g,
                    `-${usedPct}%`,
                    parOk ? lx - 9 : lx,
                    ly - 8,
                    'bold 14px PingFang SC',
                    lowInk ? '#BE123C' : parOk ? '#B45309' : CERAMIC_INK,
                    'transparent',
                    0
                );
                if (parOk) {
                    this._drawMiniCrownPoly(g, lx + 24, ly, 5.4, 0, '#F59E0B');
                }
            });
        } else if (this._nudgeStroke && this._nudgeStroke.points.length >= 2) {
            // Live Bridge Sculpting Ink-Delta Micro-Pill anchored cleanly above the sculpted handle!
            const nPts = this._nudgeStroke.points;
            const hp =
                this._nudgeEnd === 'start'
                    ? nPts[0]
                    : this._nudgeEnd === 'end'
                      ? nPts[nPts.length - 1]
                      : nPts[Math.max(0, Math.min(nPts.length - 1, Math.round((nPts.length - 1) * this._nudgeAnchorU)))];
            const hScreen = this._worldToVirtual(hp.x, hp.y);
            const budget = Math.max(1, this._model.spec.inkBudget);
            const deltaPct = Math.round(((this._nudgeStroke.cost - this._nudgeBaseCost) / budget) * 100);
            const deltaStr = deltaPct > 0 ? `+${deltaPct}%` : deltaPct < 0 ? `${deltaPct}%` : '0%';
            const parOk = this._model.isParInkEarned();
            const pillW = parOk ? 82 : 66;
            const pillH = 28;
            const lx = Math.max(pillW * 0.5 + 12, Math.min(W - pillW * 0.5 - 12, hScreen.x));
            const ly = Math.max(TOP_LEFT_Y + TOP_LEFT_H + 18, hScreen.y - (this._isTouchPointer ? 52 : 34));
            const sculptCol = this._nudgeStroke.color;
            VfxDraw.withAlpha(g, 0.96, () => {
                this._drawCeramicCapsule(g, lx - pillW * 0.5, ly - pillH * 0.5, pillW, pillH, {
                    fill: lowInk ? '#FFF1F2' : deltaPct < 0 ? '#ECFDF5' : '#FFFDF9',
                    border: lowInk ? CERAMIC_CORAL : deltaPct < 0 ? CERAMIC_MINT : parOk ? CERAMIC_GOLD : sculptCol,
                    borderW: 1.7,
                    shadowY: 1.8,
                });
                VfxDraw.drawText(
                    g,
                    deltaStr,
                    parOk ? lx - 9 : lx,
                    ly - 8,
                    'bold 14px PingFang SC',
                    lowInk ? '#BE123C' : deltaPct < 0 ? '#047857' : parOk ? '#B45309' : CERAMIC_INK,
                    'transparent',
                    0
                );
                if (parOk) {
                    this._drawMiniCrownPoly(g, lx + 24, ly, 5.4, 0, '#F59E0B');
                }
            });
        }

        // Round 8: Live Shift-Ruler straight-line visual protractor (angle & length readout!) while holding Shift + dragging!
        if (this._activeStroke && this._shiftHeld && this._rulerStartPt) {
            const r0 = this._worldToVirtual(this._rulerStartPt.x, this._rulerStartPt.y);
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

    /** Crisp vector Padlock Emblem for brush-constraint top-bar pill & locked dock slots! */
    private _drawMiniPadlock(g: Laya.Graphics, cx: number, cy: number, r: number, color: string): void {
        const bw = r * 1.95;
        const bh = r * 1.48;
        const shR = r * 0.62;
        const sw = Math.max(1.4, r * 0.34);
        // Shackle arch
        g.drawLines(
            0,
            0,
            [
                cx - shR,
                cy - bh * 0.08,
                cx - shR,
                cy - bh * 0.56,
                cx - shR * 0.65,
                cy - bh * 0.94,
                cx,
                cy - bh * 1.06,
                cx + shR * 0.65,
                cy - bh * 0.94,
                cx + shR,
                cy - bh * 0.56,
                cx + shR,
                cy - bh * 0.08,
            ],
            color,
            sw
        );
        // Rounded body
        g.drawPath(cx - bw * 0.5, cy - bh * 0.14, roundRectPath(bw, bh, Math.max(1.6, r * 0.36)), { fillStyle: color });
        // Tiny keyhole dot
        g.drawCircle(cx, cy + bh * 0.34, Math.max(0.9, r * 0.2), '#FFFFFF');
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

    /** Signature Mobile-First Storybook Cel-Art Title Crest (matches #4E4760 UI language, touch-aware gesture cue!) */
    private _drawStorybookTitleCrest(g: Laya.Graphics): void {
        const L = this._L();
        const a = this._titleOverlayAlpha;
        const lift = (1 - a) * 18;
        const bob = Math.sin(this._time * 2.4) * 2.4;
        const cx = W * 0.5;
        const cy = 140 - lift + bob;
        const w = 446;
        const h = 108;
        const x = cx - w * 0.5;
        const y = cy - h * 0.5;
        const ink = '#4E4760';
        const isEn = this._meta.settings.language === 'en';
        const isTouch = this._isWeChatMiniGame || this._isTouchPointer;

        VfxDraw.withAlpha(g, a, () => {
            // Soft contact shadow + 3D cel-art lip + porcelain body (consistent with all modals!)
            VfxDraw.withAlpha(g, 0.16, () => {
                g.drawPath(x, y + 9, roundRectPath(w, h, 30), { fillStyle: '#2A2152' });
            });
            g.drawPath(x, y + 5, roundRectPath(w, h, 30), { fillStyle: '#A69BD6' }, { strokeStyle: ink, lineWidth: 2.5 });
            g.drawPath(x, y, roundRectPath(w, h, 30), { fillStyle: '#FFFDF8' }, { strokeStyle: ink, lineWidth: 2.5 });
            // Subtle sky tint band along top half
            g.drawPath(x + 3, y + 3, roundRectPath(w - 6, 48, 26), { fillStyle: '#F1F7FF' });
            // Crisp flanking miniature gold star accents
            UiIcons.drawStar(g, x + 36, y + 32, 9.5, true, ink, '#FDE047');
            UiIcons.drawStar(g, x + w - 36, y + 32, 9.5, true, ink, '#FDE047');

            VfxDraw.drawText(g, L.gameTitle, cx, y + 14, 'bold 34px PingFang SC', '#3B2D63', 'transparent', 0);

            // Recessed single-line device-aware gesture cue pill (huge >=9.5pt mobile readability!)
            const cueW = isEn ? 364 : 332;
            const cueX = cx - cueW * 0.5;
            const cueY = y + 60;
            g.drawPath(cueX, cueY, roundRectPath(cueW, 34, 17), { fillStyle: '#F3EEFF' }, { strokeStyle: '#C4B5FD', lineWidth: 1.5 });
            const gestureHint = isTouch
                ? isEn
                    ? 'Drag sky to draw · Tap ▶ to go'
                    : '拖动画彩虹桥 · 点 ▶ 出发'
                : isEn
                  ? 'Drag sky to draw · Space to go'
                  : '拖动画彩虹桥 · 空格出发';
            VfxDraw.drawText(g, gestureHint, cx, cueY + 7.5, 'bold 16.5px PingFang SC', '#6D28D9', 'transparent', 0);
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

    // ==================== Commercial Casual Storybook UI Primitives (Interface In Game Standard) ====================

    /** Cute puffy storybook micro-cloud accent used inside sky-diorama headers & alcoves. */
    private _drawUiMiniCloud(g: Laya.Graphics, cx: number, cy: number, s = 1, alpha = 0.78): void {
        VfxDraw.withAlpha(g, alpha, () => {
            g.drawCircle(cx - 12 * s, cy + 3 * s, 9 * s, '#FFFFFF');
            g.drawCircle(cx + 12 * s, cy + 3 * s, 8.5 * s, '#FFFFFF');
            g.drawCircle(cx, cy - 2 * s, 12.5 * s, '#FFFFFF');
            g.drawPath(cx - 16 * s, cy + 1 * s, roundRectPath(32 * s, 11 * s, 5.5 * s), { fillStyle: '#FFFFFF' });
        });
    }

    /**
     * Tactile 3D Storybook Modal Shell:
     * Extruded clay-lavender outer frame + bold #4E4760 storybook ink contour + pastel sky header + warm cream canvas.
     */
    private _drawStorybookModalShell(
        g: Laya.Graphics,
        x: number,
        y: number,
        w: number,
        h: number,
        headerH = 74
    ): void {
        const ink = '#4E4760';
        const r = 28;
        // Ground contact drop shadow
        VfxDraw.withAlpha(g, 0.22, () => {
            g.drawPath(x - 3, y + 12, roundRectPath(w + 6, h + 4, r + 3), { fillStyle: '#2A2152' });
        });
        // Extruded 3D bottom clay lip matching game's lavender platforms!
        g.drawPath(x, y + 7, roundRectPath(w, h, r), { fillStyle: '#A69BD6' }, { strokeStyle: ink, lineWidth: 2.8 });
        // Outer lavender-porcelain structural frame
        g.drawPath(x, y, roundRectPath(w, h, r), { fillStyle: '#E9E4FA' }, { strokeStyle: ink, lineWidth: 2.8 });
        // Top highlight rim along outer lavender frame
        VfxDraw.withAlpha(g, 0.85, () => {
            g.drawLine(x + r, y + 3, x + w - r, y + 3, '#FFFFFF', 2.4);
        });

        // Inner recessed sunlit cream content canvas
        const pad = 7;
        const ix = x + pad;
        const iy = y + pad;
        const iw = w - pad * 2;
        const ih = h - pad * 2;
        const ir = r - 6;
        g.drawPath(ix, iy, roundRectPath(iw, ih, ir), { fillStyle: '#FFFDF8' }, { strokeStyle: '#C9BFE8', lineWidth: 1.5 });
        // Soft warm pastel sunset depth wash near bottom of interior
        VfxDraw.withAlpha(g, 0.55, () => {
            g.drawPath(ix + 2, iy + ih - 120, roundRectPath(iw - 4, 118, ir - 2), { fillStyle: '#F6F1FF' });
        });

        // Illustrated Pastel Sky Header Band (tucked cleanly inside top of modal!)
        const hh = headerH - pad;
        g.drawPath(ix + 1, iy + 1, roundRectPath(iw - 2, hh, ir - 1), { fillStyle: '#DFF2FF' });
        VfxDraw.withAlpha(g, 0.65, () => {
            g.drawRect(ix + 1, iy + hh * 0.45, iw - 2, hh * 0.55, '#EFEAFF');
        });
        // Soft storybook micro-clouds peeking in header sky
        this._drawUiMiniCloud(g, ix + 150, iy + 22, 0.72, 0.55);
        this._drawUiMiniCloud(g, ix + iw - 245, iy + 20, 0.78, 0.55);
        this._drawUiMiniCloud(g, ix + iw * 0.54, iy + 18, 0.62, 0.45);

        // Architectural molding beam separating sky header & content page
        g.drawLine(ix, y + headerH, ix + iw, y + headerH, ink, 2.2);
        VfxDraw.withAlpha(g, 0.75, () => {
            g.drawLine(ix + 6, y + headerH + 2.2, ix + iw - 6, y + headerH + 2.2, '#FFFFFF', 1.8);
        });

        // 4 subtle platform-style storybook corner pin rivets
        const riv = 16;
        for (const [rx, ry] of [
            [x + riv, y + h - riv],
            [x + w - riv, y + h - riv],
        ]) {
            g.drawCircle(rx, ry, 3.6, '#FEF08A', ink, 1.4);
        }
    }

    /**
     * Tactile Attached Storybook Bookmark Tab (perched flush on the modal's header molding beam!).
     * Enforces Unified Chrome Discipline: inactive tabs share calm frosted lavender; active tab rises seamlessly into page.
     */
    private _drawStorybookBookmarkTab(
        g: Laya.Graphics,
        o: {
            x: number;
            y: number;
            w: number;
            h: number;
            active: boolean;
            accent: string;
            spring?: UiButtonSpring;
        }
    ): { cx: number; cy: number; x: number; y: number; w: number; h: number; scale: number } {
        const ink = '#4E4760';
        const sp = o.spring ?? { hoverT: 0, pressT: 0, popT: 0, shakeT: 0 };
        const lift = o.active ? -3 : -sp.hoverT * 2.5 + sp.pressT * 2;
        const bx = o.x;
        const by = o.y + lift;
        const bw = o.w;
        const bh = o.h + (o.active ? 9 : 4);
        const r = 15;

        if (o.active) {
            // Soft outer elevation behind active folder tab
            VfxDraw.withAlpha(g, 0.14, () => {
                g.drawPath(bx - 1, by + 2, roundRectPath(bw + 2, bh, r), { fillStyle: ink });
            });
            // Warm cream page-merged body with bold storybook ink outline
            g.drawPath(bx, by, roundRectPath(bw, bh, r), { fillStyle: '#FFFDF8' }, { strokeStyle: ink, lineWidth: 2.3 });
            // Colored jewel ribbon cap along top of active tab
            g.drawPath(bx + 12, by + 2, roundRectPath(bw - 24, 5.5, 2.8), { fillStyle: o.accent });
            // Seamless cream bridge hiding the header molding line beneath the active tab!
            g.drawRect(bx + 1.4, o.y + o.h, bw - 2.8, 12, '#FFFDF8');
        } else {
            // Unified calm frosted lavender-stone inactive folder tab (zero rainbow border clutter!)
            g.drawPath(bx, by + 3, roundRectPath(bw, bh - 2, r - 1), { fillStyle: '#CBC3E8' });
            g.drawPath(
                bx,
                by,
                roundRectPath(bw, bh - 2, r - 1),
                { fillStyle: sp.hoverT > 0.1 ? '#F7F4FF' : '#ECE7FA' },
                { strokeStyle: sp.hoverT > 0.1 ? ink : '#8F86B5', lineWidth: 1.7 }
            );
            VfxDraw.withAlpha(g, 0.72, () => {
                g.drawLine(bx + 14, by + 2.4, bx + bw - 14, by + 2.4, '#FFFFFF', 1.6);
            });
        }
        return {
            cx: bx + bw * 0.5,
            cy: by + o.h * 0.5 + (o.active ? 2 : 0),
            x: bx,
            y: by,
            w: bw,
            h: o.h,
            scale: 1 + sp.hoverT * 0.05 - sp.pressT * 0.05 + Math.sin(sp.popT * Math.PI) * 0.06,
        };
    }

    /**
     * Commercial Casual Tactile 3D Pill / Card Button (Brawl Stars / Kirby / Toy Blast feel in #4E4760 Storybook Ink!).
     */
    private _drawTactilePillBtn(
        g: Laya.Graphics,
        o: {
            x: number;
            y: number;
            w: number;
            h: number;
            r?: number;
            variant: 'primary' | 'gold' | 'indigo' | 'secondary' | 'danger' | 'locked';
            spring?: UiButtonSpring;
        }
    ): { cx: number; cy: number; x: number; y: number; w: number; h: number; scale: number } {
        const ink = '#4E4760';
        const sp = o.spring ?? { hoverT: 0, pressT: 0, popT: 0, shakeT: 0 };
        const scale = 1 + sp.hoverT * 0.03 - sp.pressT * 0.04 + Math.sin(sp.popT * Math.PI) * 0.06;
        const sw = o.w * scale;
        const sh = o.h * scale;
        const bx = o.x + (o.w - sw) * 0.5 + Math.sin(sp.shakeT * 36) * 4 * sp.shakeT;
        const by = o.y + (o.h - sh) * 0.5 - sp.hoverT * 2 + sp.pressT * 3;
        const r = o.r ?? Math.min(sh * 0.5, 22);

        const pal =
            o.variant === 'primary'
                ? { fill: '#10B981', top: '#34D399', lip: '#047857', bd: ink, bw: 2.5, drop: 4.8 }
                : o.variant === 'gold'
                  ? { fill: '#F59E0B', top: '#FCD34D', lip: '#B45309', bd: ink, bw: 2.4, drop: 4.5 }
                  : o.variant === 'indigo'
                    ? { fill: '#6366F1', top: '#818CF8', lip: '#4338CA', bd: ink, bw: 2.3, drop: 4.2 }
                    : o.variant === 'danger'
                      ? { fill: '#FFF1F2', top: '#FFFFFF', lip: '#FDA4AF', bd: '#BE123C', bw: 1.9, drop: 3.4 }
                      : o.variant === 'locked'
                        ? { fill: '#EEF2F6', top: '#F8FAFC', lip: '#CBD5E1', bd: '#94A3B8', bw: 1.5, drop: 2.5 }
                        : { fill: '#F6F3FF', top: '#FFFFFF', lip: '#C5BCE6', bd: '#6E648F', bw: 1.9, drop: 3.6 };

        const drop = Math.max(1.2, pal.drop - sp.pressT * 2.6);
        // Contact shadow
        VfxDraw.withAlpha(g, 0.16, () => {
            g.drawPath(bx, by + drop + 2.2, roundRectPath(sw, sh, r), { fillStyle: '#2E265B' });
        });
        // Solid 3D extruded lip
        g.drawPath(bx, by + drop, roundRectPath(sw, sh, r), { fillStyle: pal.lip }, { strokeStyle: pal.bd, lineWidth: pal.bw });
        // Main face
        g.drawPath(bx, by, roundRectPath(sw, sh, r), { fillStyle: pal.fill }, { strokeStyle: pal.bd, lineWidth: pal.bw });
        // Upper glossy candy-porcelain highlight band
        if (sh >= 24 && sw >= 38) {
            VfxDraw.withAlpha(g, o.variant === 'primary' || o.variant === 'gold' || o.variant === 'indigo' ? 0.34 : 0.7, () => {
                g.drawPath(bx + 4, by + 2.5, roundRectPath(sw - 8, sh * 0.42, Math.max(6, r - 4)), { fillStyle: pal.top });
            });
            VfxDraw.withAlpha(g, 0.65, () => {
                const glX = bx + Math.min(r * 0.9, 18);
                g.drawLine(glX, by + 4.5, bx + sw - Math.min(r * 0.9, 18), by + 4.5, '#FFFFFF', 1.7);
            });
        }
        return { cx: bx + sw * 0.5, cy: by + sh * 0.5, x: bx, y: by, w: sw, h: sh, scale };
    }

    /** Recessed storybook tray/well with inner top shadow rim (gives depth instead of flat white stacking!). */
    private _drawStorybookTray(
        g: Laya.Graphics,
        x: number,
        y: number,
        w: number,
        h: number,
        r = 20,
        fill = '#F4F0FE',
        border = '#CEC5EC'
    ): void {
        g.drawPath(x, y, roundRectPath(w, h, r), { fillStyle: fill }, { strokeStyle: border, lineWidth: 1.6 });
        // Inner recessed top shadow strip
        VfxDraw.withAlpha(g, 0.08, () => {
            g.drawPath(x + 2, y + 2, roundRectPath(w - 4, Math.min(18, h * 0.25), Math.max(6, r - 2)), { fillStyle: '#3B2D63' });
        });
        // Crisp bottom white bounce rim
        VfxDraw.withAlpha(g, 0.85, () => {
            g.drawLine(x + r, y + h - 1.5, x + w - r, y + h - 1.5, '#FFFFFF', 1.6);
        });
    }

    /** Recessed glossy progress bar with dark-ink border and specular top highlight. */
    private _drawStorybookProgressBar(
        g: Laya.Graphics,
        x: number,
        y: number,
        w: number,
        h: number,
        ratio: number,
        fillCol = '#10B981',
        sheenCol = '#6EE7B7'
    ): void {
        const r = h * 0.5;
        const clamped = Math.max(0, Math.min(1, ratio));
        g.drawPath(x, y, roundRectPath(w, h, r), { fillStyle: '#E4DFF5' }, { strokeStyle: '#6D638E', lineWidth: 1.3 });
        if (clamped > 0.01) {
            const fw = Math.max(h, w * clamped);
            g.drawPath(x + 1, y + 1, roundRectPath(fw - 2, h - 2, Math.max(2, r - 1)), { fillStyle: fillCol });
            VfxDraw.withAlpha(g, 0.55, () => {
                g.drawLine(x + r, y + 2.6, x + fw - r, y + 2.6, sheenCol, Math.max(1.4, h * 0.24));
            });
        }
    }

    private _drawCeramicKeycap(g: Laya.Graphics, cx: number, cy: number, label: string): void {
        if (this._isWeChatMiniGame || this._isTouchPointer) return;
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

        // Delicate golden PAR tick mark + mini crown pip (pulses crisply on PAR crossing!)
        if (parRatio > 0.05 && parRatio < 0.95) {
            const px = x + w * parRatio;
            const atPar = val >= parRatio;
            const tickCol = atPar ? '#D97706' : CERAMIC_BORDER;
            g.drawLine(px, y - 2, px, y + h + 2, tickCol, 1.8);
            const crossSc = 1 + Math.sin(this._parCrossPulse * Math.PI) * 0.46;
            const cy = y - 5.5;
            const cw = 4.6 * crossSc;
            const ch = 3.2 * crossSc;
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
        if (this._workshopEditing) {
            this._drawWorkshopHud(g);
            return;
        }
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

        // ===== 1c. Constraint Rule Badge (Brush Lock / Stroke Limit / Pure Hand-Drawn / No-Draw) =====
        const ruleBadge = this._model.getConstraintBadge();
        if (ruleBadge && h.ruleW > 0) {
            const isEnRule = this._meta.settings.language === 'en';
            const rp = this._ruleBadgePulse;
            const rShake = rp > 0.05 ? Math.sin(rp * 32) * 3.5 * rp : 0;
            this._drawCeramicCapsule(g, h.ruleX + rShake, h.ruleY, h.ruleW, h.ruleH, {
                fill: rp > 0.15 ? '#FEF2F2' : ruleBadge.bg,
                alpha: 0.96,
                border: rp > 0.15 ? '#DC2626' : ruleBadge.accent,
                borderW: rp > 0.15 ? 2.4 : 1.8,
                shadowY: 3,
            });
            this._drawMiniPadlock(g, h.ruleX + rShake + 16 * s, topCy, 5.4 * s, rp > 0.15 ? '#DC2626' : ruleBadge.accent);
            VfxDraw.drawText(
                g,
                isEnRule ? ruleBadge.en : ruleBadge.zh,
                h.ruleX + rShake + 26 * s + (h.ruleW - 28 * s) * 0.5,
                h.ruleY + h.ruleH * 0.5 - 9 * s,
                `bold ${Math.round(15 * s)}px PingFang SC`,
                rp > 0.15 ? '#DC2626' : ruleBadge.accent,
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
            Math.min(1, inkRatio),
            Math.min(1, this._inkTrail),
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

        // ===== 3. Minimalist Top-Right: Crisp Hint Bulb + Single Quick-Menu Gear (Wide WeChat Capsule Clearance!) =====
        const hintBtnX = h.hintX;
        const settingsBtnX = h.settingsX;
        if (this._model.solutionHint !== null) {
            const lit = this._model.hintRevealed;
            const hintNeedsAd = !lit && this._ads.requiresHintAd(this._getCurrentStageKey());
            const ddaBeacon = !lit && this._stageFailStreak >= 2;
            const hintBtn = this._drawCeramicCircleBtn(g, {
                cx: hintBtnX,
                cy: h.hintY,
                r: h.hintR,
                fill: lit || ddaBeacon ? '#FEFCE8' : CERAMIC_WHITE,
                border: lit || ddaBeacon ? CERAMIC_GOLD : CERAMIC_BORDER,
                borderW: 1.8,
                active: lit,
                breathe: 0,
                spring: this._ui.getSpring('hint_btn'),
            });
            UiIcons.drawBulb(g, hintBtn.cx, hintBtn.cy, 17.5 * s * hintBtn.scale, lit);
            // Crisp Storybook Video-Play corner badge shown ONLY when Traffic Master Ad Gate is ON & stage hint is not yet unlocked!
            if (hintNeedsAd) {
                const bw = 22 * s;
                const bh = 15 * s;
                const bx = hintBtn.cx + h.hintR * 0.56 - bw * 0.5;
                const by = hintBtn.cy - h.hintR * 0.62 - bh * 0.5;
                g.drawPath(bx, by, roundRectPath(bw, bh, 5 * s), { fillStyle: '#F59E0B' }, { strokeStyle: '#4E4760', lineWidth: 1.6 });
                const tCx = bx + bw * 0.5 + 0.6 * s;
                const tCy = by + bh * 0.5;
                const tr = 3.5 * s;
                g.drawPoly(0, 0, [tCx - tr * 0.72, tCy - tr, tCx + tr * 0.96, tCy, tCx - tr * 0.72, tCy + tr], '#FFFFFF');
            }
            if (ddaBeacon) {
                const badgeW = hintNeedsAd ? (this._meta.settings.language === 'en' ? 62 * s : 58 * s) : 42 * s;
                this._drawCeramicCapsule(g, hintBtn.cx - badgeW * 0.5, hintBtn.cy + h.hintR - 4, badgeW, 19 * s, {
                    fill: '#FEF08A',
                    border: CERAMIC_GOLD,
                    borderW: 1.3,
                    shadowY: 1,
                });
                VfxDraw.drawText(
                    g,
                    hintNeedsAd ? this._L().adHintBadge : this._meta.settings.language === 'en' ? 'HINT' : '提示',
                    hintBtn.cx,
                    hintBtn.cy + h.hintR - 1,
                    `bold ${Math.round(10.5 * s)}px PingFang SC`,
                    '#B45309',
                    'transparent',
                    0
                );
            }
            this._drawCeramicKeycap(g, hintBtn.cx - 20 * s, hintBtn.cy + 20 * s, 'H');
        }

        // Single Clean Quick-Menu / Settings Gear Button (folds Mute, Daily, Blueprint, Workshop & Full Settings!)
        const setBtn = this._drawCeramicCircleBtn(g, {
            cx: settingsBtnX,
            cy: h.settingsY,
            r: h.settingsR,
            fill: this._topMenuOpen || this._settingsOpen ? '#EDE9FE' : '#FFFDF9',
            border: this._topMenuOpen || this._settingsOpen ? '#8B5CF6' : CERAMIC_BORDER,
            borderW: 1.8,
            active: this._topMenuOpen || this._settingsOpen,
            spring: this._ui.getSpring('settings_btn'),
        });
        this._drawGearIcon(g, setBtn.cx, setBtn.cy, 16 * s * setBtn.scale, this._topMenuOpen || this._settingsOpen ? '#6D28D9' : CERAMIC_INK);
        if (this._sfx.muted) {
            g.drawCircle(setBtn.cx + 15 * s, setBtn.cy - 15 * s, 5 * s, CERAMIC_CORAL, CERAMIC_WHITE, 1.5);
        }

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
                if (this._isWeChatMiniGame || this._isTouchPointer) {
                    UiIcons.drawReset(g, STALL_PILL_X + 42, stallY + STALL_PILL_H * 0.5, 14.5, CERAMIC_INK);
                    VfxDraw.drawText(
                        g,
                        this._meta.settings.language === 'en' ? 'Retry' : '重来',
                        STALL_PILL_X + 94,
                        stallY + STALL_PILL_H * 0.5 - 9.5,
                        'bold 17.5px PingFang SC',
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
        const lockNormal = !this._model.isInkAllowed('normal');
        const lockBounce = !this._model.isInkAllowed('bounce');
        const lockBoost = !this._model.isInkAllowed('boost');
        const lockMagnet = !this._model.isInkAllowed('magnet');
        const tools = [
            {
                id: 'tool_0',
                key: '1',
                tip: L.tipBridge,
                fill: isDraw && this._model.inkKind === 'normal' ? '#EEF2FF' : CERAMIC_WHITE,
                border: isDraw && this._model.inkKind === 'normal' ? '#818CF8' : CERAMIC_BORDER,
                active: isDraw && this._model.inkKind === 'normal',
                disabled: lockNormal,
                locked: lockNormal,
            },
            {
                id: 'tool_1',
                key: '2',
                tip: L.tipBounce,
                fill: isDraw && this._model.inkKind === 'bounce' ? '#FDF2F8' : CERAMIC_WHITE,
                border: isDraw && this._model.inkKind === 'bounce' ? CERAMIC_CORAL : CERAMIC_BORDER,
                active: isDraw && this._model.inkKind === 'bounce',
                disabled: lockBounce,
                locked: lockBounce,
            },
            {
                id: 'tool_2',
                key: '3',
                tip: L.tipBoost,
                fill: isDraw && this._model.inkKind === 'boost' ? '#ECFDF5' : CERAMIC_WHITE,
                border: isDraw && this._model.inkKind === 'boost' ? CERAMIC_MINT : CERAMIC_BORDER,
                active: isDraw && this._model.inkKind === 'boost',
                disabled: lockBoost,
                locked: lockBoost,
            },
            {
                id: 'tool_3',
                key: '4',
                tip: L.tipMagnet,
                fill: isDraw && this._model.inkKind === 'magnet' ? '#FFFBEB' : CERAMIC_WHITE,
                border: isDraw && this._model.inkKind === 'magnet' ? CERAMIC_GOLD : CERAMIC_BORDER,
                active: isDraw && this._model.inkKind === 'magnet',
                disabled: lockMagnet,
                locked: lockMagnet,
            },
            {
                id: 'tool_4',
                key: 'E',
                tip: L.tipErase,
                fill: this._model.tool === 'erase' ? '#FFF1F2' : CERAMIC_WHITE,
                border: this._model.tool === 'erase' ? CERAMIC_CORAL : CERAMIC_BORDER,
                active: this._model.tool === 'erase',
                disabled: false,
                locked: false,
            },
            {
                id: 'tool_5',
                key: 'Z',
                tip: L.tipUndo,
                fill: CERAMIC_WHITE,
                border: CERAMIC_BORDER,
                active: false,
                disabled: !canUndo,
                locked: false,
            },
            {
                id: 'tool_6',
                key: 'Y',
                tip: L.tipRedo,
                fill: CERAMIC_WHITE,
                border: CERAMIC_BORDER,
                active: false,
                disabled: !canRedo,
                locked: false,
            },
            {
                id: 'tool_7',
                key: 'R',
                tip: L.tipClear,
                fill: CERAMIC_WHITE,
                border: CERAMIC_BORDER,
                active: false,
                disabled: !(hasStrokes || this._model.simulating || this._model.ghostTrail.length > 0),
                locked: false,
            },
        ];

        const visSlots = this._getVisibleDockSlots();
        for (let vi = 0; vi < visSlots.length; vi++) {
            const i = visSlots[vi];
            const t = tools[i];
            const cx = h.dockBtnX0 + vi * h.dockBtnStep;
            const btn = this._drawCeramicCircleBtn(g, {
                cx,
                cy: dockCy,
                r: h.dockBtnR,
                fill: t.locked ? '#F8FAFC' : t.fill,
                border: t.locked ? '#CBD5E1' : t.border,
                borderW: t.active ? 2.4 : 1.7,
                active: t.active,
                disabled: t.disabled,
                spring: this._ui.getSpring(t.id),
            });

            const ir = 22.5 * btn.scale;
            const drawToolIcon = () => {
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
            };
            if (t.locked) {
                VfxDraw.withAlpha(g, 0.34, drawToolIcon);
                // Crisp storybook padlock badge on top-right corner of restricted brush!
                const lx = btn.cx + 18 * btn.scale;
                const ly = btn.cy - 18 * btn.scale;
                g.drawCircle(lx, ly, 10.5 * btn.scale, '#FDF2F8', '#BE185D', 1.6);
                this._drawMiniPadlock(g, lx, ly + 0.5 * btn.scale, 4.6 * btn.scale, '#BE185D');
            } else {
                drawToolIcon();
                // Compact premium-ink multiplier badge on Boost (2.5×) & Magnet (2.3×) so ink economy is clear at a glance!
                if (i === 2 || i === 3) {
                    const tagTxt = i === 2 ? '2.5×' : '2.3×';
                    const tagBg = i === 2 ? '#CCFBF1' : '#FEF3C7';
                    const tagBd = i === 2 ? '#0D9488' : '#D97706';
                    const tagCol = i === 2 ? '#0F766E' : '#B45309';
                    const tw = 28 * btn.scale;
                    const th = 14 * btn.scale;
                    const tx = btn.cx + 15 * btn.scale - tw * 0.5;
                    const ty = btn.cy + 19 * btn.scale - th * 0.5;
                    g.drawPath(tx, ty, roundRectPath(tw, th, th * 0.5), { fillStyle: tagBg }, { strokeStyle: tagBd, lineWidth: 1.2 });
                    VfxDraw.drawText(g, tagTxt, tx + tw * 0.5, ty + 1.5 * btn.scale, `bold ${Math.round(9.5 * btn.scale)}px PingFang SC`, tagCol, 'transparent', 0);
                }
            }

            this._drawCeramicKeycap(g, btn.cx - 25 * btn.scale, btn.cy - 25 * btn.scale, t.key);

            if (this._dockRecedeT < 0.2 && this._ui.hoverId === t.id && !this._isAnyModalOpen() && !this._isShowingResult()) {
                this._drawCeramicTooltip(g, btn.cx, dockPillY - 4, t.tip, false);
            }
        }
        });

        // Clean Porcelain Play / Stop CTA (zero pulsing outer halo rings or diagonal sheen wipes)
        const isActiveRun = this._model.simulating || this._launchWindupActive;
        const winReady = !isActiveRun && this._previewData.willWin;
        const playBtn = this._drawCeramicCircleBtn(g, {
            cx: h.playX,
            cy: h.playY,
            r: h.playR,
            fill: isActiveRun ? '#FFF1F2' : winReady ? '#10B981' : CERAMIC_WHITE,
            alpha: 0.97,
            border: isActiveRun ? CERAMIC_CORAL : winReady ? '#059669' : CERAMIC_MINT,
            borderW: winReady ? 3.0 : 2.5,
            primary: winReady,
            lipColor: '#047857',
            breathe: 0,
            spring: this._ui.getSpring('play_btn'),
        });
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
            if (this._ui.hoverId === 'hint_btn') {
                const hintTip =
                    !this._model.hintRevealed && this._ads.requiresHintAd(this._getCurrentStageKey())
                        ? `${L.tipHint} · ${L.adHintBadge}`
                        : L.tipHint;
                this._drawCeramicTooltip(g, hintBtnX, topTipY, hintTip, true);
            }
            if (this._ui.hoverId === 'settings_btn') this._drawCeramicTooltip(g, settingsBtnX, topTipY, isEn ? 'Quick Menu' : '快捷菜单', true);
            if (this._ui.hoverId === 'play_btn') this._drawCeramicTooltip(g, h.playX, h.dockPillY - 4, isActiveRun ? L.tipStop : L.tipPlay, false);
        }

        // Storybook Tactile Top-Right Quick-Menu Popover (folds Mute, Daily, Blueprint, Workshop, Settings!)
        if (this._topMenuOpen && !this._isAnyModalOpen() && !this._isShowingResult()) {
            const qm = this._getQuickMenuRect();
            const isEn = this._meta.settings.language === 'en';
            const hasBestBp = Boolean(this._meta.bestBlueprints[this._getCurrentStageKey()]);
            const ink = '#4E4760';
            VfxDraw.withAlpha(g, 0.2, () => {
                g.drawPath(qm.x - 2, qm.y + 8, roundRectPath(qm.w + 4, qm.h + 2, 22), { fillStyle: '#2A2152' });
            });
            g.drawPath(qm.x, qm.y + 5, roundRectPath(qm.w, qm.h, 20), { fillStyle: '#A69BD6' }, { strokeStyle: ink, lineWidth: 2.2 });
            g.drawPath(qm.x, qm.y, roundRectPath(qm.w, qm.h, 20), { fillStyle: '#E9E4FA' }, { strokeStyle: ink, lineWidth: 2.2 });
            g.drawPath(qm.x + 5, qm.y + 5, roundRectPath(qm.w - 10, qm.h - 10, 15), { fillStyle: '#FFFDF8' }, { strokeStyle: '#C9BFE8', lineWidth: 1.3 });
            const rows: { label: string; col: string; bg: string; dot: string }[] = [
                {
                    label: this._sfx.muted ? (isEn ? 'Sound: OFF' : '声音：关') : isEn ? 'Sound: ON' : '声音：开',
                    col: this._sfx.muted ? '#BE123C' : '#047857',
                    bg: this._sfx.muted ? '#FFF1F2' : '#ECFDF5',
                    dot: this._sfx.muted ? '#F43F5E' : '#10B981',
                },
                {
                    label: this._model.playMode === 'daily' ? (isEn ? 'Endless' : '返回无尽') : isEn ? 'Daily' : '每日挑战',
                    col: '#B45309',
                    bg: '#FFFBEB',
                    dot: '#F59E0B',
                },
                {
                    label: hasBestBp ? (isEn ? 'Replay Best' : '回放最佳') : isEn ? 'Copy Path' : '复制画法',
                    col: '#4338CA',
                    bg: '#EEF2FF',
                    dot: '#6366F1',
                },
                {
                    label: this._workshopTesting ? (isEn ? 'Edit Level' : '返回编辑') : isEn ? 'Workshop' : '关卡工坊',
                    col: '#047857',
                    bg: '#ECFDF5',
                    dot: '#14B8A6',
                },
                {
                    label: isEn ? 'Settings' : '更多设置',
                    col: ink,
                    bg: '#F4F1FE',
                    dot: '#8B5CF6',
                },
            ];
            for (let r = 0; r < rows.length; r++) {
                const ry = qm.y + 10 + r * qm.rowH;
                const hov = this._ui.hoverId === `qm_${r}`;
                this._drawStorybookTray(
                    g,
                    qm.x + 11,
                    ry,
                    qm.w - 22,
                    qm.rowH - 6,
                    15,
                    hov ? rows[r].bg : '#F8F6FF',
                    hov ? ink : '#D4CCEE'
                );
                g.drawCircle(qm.x + 31, ry + (qm.rowH - 6) * 0.5, 5.0, rows[r].dot, ink, 1.2);
                VfxDraw.drawText(
                    g,
                    rows[r].label,
                    qm.x + qm.w * 0.5 + 10,
                    ry + 13.5,
                    'bold 17px PingFang SC',
                    rows[r].col,
                    'transparent',
                    0
                );
            }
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

        // Tactile 3D Storybook Modal Shell (Mobile-First 1120x636 Spacious Layout!)
        this._drawStorybookModalShell(g, MENU_X, MENU_Y, MENU_W, MENU_H, 76);

        // ===== Header Row: 4 BIG Airy Storybook Tabs + Daily Ticket + Coral Close Seal =====
        const isEndlessView = this._menuView === 'endless';
        const isCampaignView = this._menuView === 'campaign';
        const isWardrobeView = this._menuView === 'wardrobe';
        const isRecordsView = this._menuView === 'records';
        const isWorkshopView = this._menuView === 'workshop';

        const endBtn = this._drawStorybookBookmarkTab(g, {
            x: MENU_ENDLESS_X,
            y: MENU_ENDLESS_Y + 6,
            w: MENU_ENDLESS_W,
            h: MENU_ENDLESS_H - 2,
            active: isEndlessView,
            accent: '#8B5CF6',
            spring: this._ui.getSpring('menu_endless'),
        });
        UiIcons.drawPortalIcon(g, endBtn.x + 30, endBtn.cy, 12.2 * endBtn.scale, '#7C3AED');
        VfxDraw.drawText(
            g,
            isEn ? 'Endless' : '无尽',
            endBtn.cx + 14,
            endBtn.cy - 11,
            'bold 19px PingFang SC',
            isEndlessView ? '#3B2D63' : '#6A618A',
            'transparent',
            0
        );

        const campBtn = this._drawStorybookBookmarkTab(g, {
            x: MENU_CAMP_TAB_X,
            y: MENU_CAMP_TAB_Y + 6,
            w: MENU_CAMP_TAB_W,
            h: MENU_CAMP_TAB_H - 2,
            active: isCampaignView,
            accent: '#F59E0B',
            spring: this._ui.getSpring('menu_campaign_tab'),
        });
        UiIcons.drawStar(g, campBtn.x + 30, campBtn.cy, 12.0 * campBtn.scale, true, '#4E4760', '#FACC15');
        VfxDraw.drawText(
            g,
            isEn ? 'Levels' : '96关',
            campBtn.cx + 14,
            campBtn.cy - 11,
            'bold 19px PingFang SC',
            isCampaignView ? '#3B2D63' : '#6A618A',
            'transparent',
            0
        );

        const wardBtn = this._drawStorybookBookmarkTab(g, {
            x: MENU_WARD_TAB_X,
            y: MENU_WARD_TAB_Y + 6,
            w: MENU_WARD_TAB_W,
            h: MENU_WARD_TAB_H - 2,
            active: isWardrobeView,
            accent: '#EC4899',
            spring: this._ui.getSpring('menu_wardrobe_tab'),
        });
        UiIcons.drawCrown(g, wardBtn.x + 30, wardBtn.cy, 11.4 * wardBtn.scale, '#F472B6', '#4E4760');
        VfxDraw.drawText(
            g,
            isEn ? 'Style' : '装扮',
            wardBtn.cx + 14,
            wardBtn.cy - 11,
            'bold 19px PingFang SC',
            isWardrobeView ? '#3B2D63' : '#6A618A',
            'transparent',
            0
        );

        const recBtn = this._drawStorybookBookmarkTab(g, {
            x: MENU_REC_TAB_X,
            y: MENU_REC_TAB_Y + 6,
            w: MENU_REC_TAB_W,
            h: MENU_REC_TAB_H - 2,
            active: isRecordsView,
            accent: '#0EA5E9',
            spring: this._ui.getSpring('menu_records_tab'),
        });
        g.drawCircle(recBtn.x + 30, recBtn.cy, 9.8 * recBtn.scale, '#FEF08A', '#4E4760', 1.9);
        g.drawCircle(recBtn.x + 30, recBtn.cy, 4.2 * recBtn.scale, '#0EA5E9');
        VfxDraw.drawText(
            g,
            isEn ? 'Awards' : '荣誉',
            recBtn.cx + 14,
            recBtn.cy - 11,
            'bold 19px PingFang SC',
            isRecordsView ? '#3B2D63' : '#6A618A',
            'transparent',
            0
        );

        // Tactile Sunny Daily Ticket Button (spacious header — zero redundant counter clutter!)
        const todayInfo = this._getCachedDailySeed();
        const dailyDone = this._model.isDailyCompleted(todayInfo.dateKey);
        const dailyActive = this._model.playMode === 'daily';
        const dailyBtn = this._drawTactilePillBtn(g, {
            x: MENU_DAILY_X,
            y: MENU_DAILY_Y + 2,
            w: MENU_DAILY_W,
            h: MENU_DAILY_H - 4,
            r: 25,
            variant: dailyDone ? 'primary' : dailyActive ? 'gold' : 'secondary',
            spring: this._ui.getSpring('menu_daily'),
        });
        this._drawSunEmblem(g, dailyBtn.x + 28 * dailyBtn.scale, dailyBtn.cy, 11.2 * dailyBtn.scale, dailyDone);
        VfxDraw.drawText(
            g,
            isEn ? L.modeDaily : todayInfo.weekdayLabel,
            dailyDone ? dailyBtn.x + 76 * dailyBtn.scale : dailyBtn.cx + 14 * dailyBtn.scale,
            dailyBtn.cy - 10.5,
            'bold 18px PingFang SC',
            dailyDone || dailyActive ? '#FFFFFF' : '#4E4760',
            'transparent',
            0
        );
        if (dailyDone) {
            const ckX = dailyBtn.x + dailyBtn.w - 25 * dailyBtn.scale;
            const ckY = dailyBtn.cy;
            g.drawCircle(ckX, ckY, 10.2 * dailyBtn.scale, '#FFFFFF', '#047857', 1.8);
            g.drawLines(0, 0, [ckX - 4.2, ckY + 0.4, ckX - 1.0, ckY + 3.6, ckX + 4.6, ckY - 3.2], '#047857', 2.5);
        }

        // Chunky 3D Coral Storybook Close Seal
        const closeBtn = this._drawCeramicCircleBtn(g, {
            cx: MENU_CLOSE_X,
            cy: MENU_CLOSE_Y,
            r: MENU_CLOSE_R - 1,
            fill: '#FB7185',
            border: '#4E4760',
            borderW: 2.5,
            primary: true,
            lipColor: '#BE123C',
            spring: this._ui.getSpring('menu_close'),
        });
        UiIcons.drawClose(g, closeBtn.cx, closeBtn.cy, 12.8 * closeBtn.scale, '#FFFFFF');

        // Silky 160ms tab page slide transition!
        const tabT = easeOutCubic(Math.max(0, Math.min(1, this._menuTabAnim)));
        const tabSlideY = (1 - tabT) * 10;
        g.save();
        if (tabSlideY > 0.1) g.translate(0, tabSlideY);
        VfxDraw.withAlpha(g, 0.5 + tabT * 0.5, () => {
        if (isRecordsView) {
            this._drawRecordsTab(g, isEn);
        } else if (isWorkshopView) {
            this._drawWorkshopTab(g, isEn);
        } else if (isWardrobeView) {
            // ===== Tab 3 (Wardrobe): GIANT Live Dressing Stage (Left) + Spacious 2x2 Theme Picker (Right)! =====
            const prog = this._getLifetimeProgress();
            const ink = '#4E4760';
            const equippedIdx = Math.max(0, BUDDY_THEMES.findIndex((b) => b.id === this._meta.themeId));
            const previewIdx = this._wardrobePreviewIdx !== null && BUDDY_THEMES[this._wardrobePreviewIdx] ? this._wardrobePreviewIdx : equippedIdx;
            const prevSpec = BUDDY_THEMES[previewIdx];
            const prevUnlocked = isBuddyThemeUnlocked(prevSpec, prog.totalStars, prog.totalCrowns);
            const prevEquipped = this._meta.themeId === prevSpec.id;

            // Left: GIANT Storybook Live Dressing Room Stage
            VfxDraw.withAlpha(g, 0.14, () => {
                g.drawPath(WARD_STAGE_X, WARD_STAGE_Y + 7, roundRectPath(WARD_STAGE_W, WARD_STAGE_H, 28), { fillStyle: '#2E265B' });
            });
            g.drawPath(WARD_STAGE_X, WARD_STAGE_Y + 4.5, roundRectPath(WARD_STAGE_W, WARD_STAGE_H, 28), { fillStyle: prevEquipped ? '#D97706' : '#9B90C9' }, { strokeStyle: ink, lineWidth: 2.4 });
            g.drawPath(WARD_STAGE_X, WARD_STAGE_Y, roundRectPath(WARD_STAGE_W, WARD_STAGE_H, 28), { fillStyle: '#FFFDF9' }, { strokeStyle: ink, lineWidth: 2.4 });

            // Pastel Sky Stage Alcove
            const alcX = WARD_STAGE_X + 18;
            const alcY = WARD_STAGE_Y + 18;
            const alcW = WARD_STAGE_W - 36;
            const alcH = 332;
            g.drawPath(alcX, alcY, roundRectPath(alcW, alcH, 22), { fillStyle: '#D9F1FF' }, { strokeStyle: '#B7DCF5', lineWidth: 1.8 });
            VfxDraw.withAlpha(g, 0.72, () => {
                g.drawPath(alcX + 2, alcY + alcH * 0.5, roundRectPath(alcW - 4, alcH * 0.48, 20), { fillStyle: '#FFF5E0' });
            });
            VfxDraw.withAlpha(g, 0.5, () => {
                g.drawPath(alcX + 2, alcY + alcH * 0.74, roundRectPath(alcW - 4, alcH * 0.24, 20), { fillStyle: '#FFE6F2' });
            });
            this._drawUiMiniCloud(g, alcX + 76, alcY + 56, 0.92, 0.75);
            this._drawUiMiniCloud(g, alcX + alcW - 72, alcY + 78, 0.82, 0.68);
            // Rainbow halo arc behind giant Buddy
            VfxDraw.withAlpha(g, 0.32, () => {
                g.drawCircle(WARD_STAGE_X + WARD_STAGE_W * 0.5, alcY + 178, 108, prevSpec.auraCol);
            });
            // Chunky Lavender Stage Pedestal
            const stageCx = WARD_STAGE_X + WARD_STAGE_W * 0.5;
            g.drawPath(stageCx - 86, alcY + alcH - 54, roundRectPath(172, 30, 15), { fillStyle: '#6957E5' }, { strokeStyle: ink, lineWidth: 2.2 });
            g.drawPath(stageCx - 86, alcY + alcH - 60, roundRectPath(172, 28, 14), { fillStyle: prevEquipped ? '#FDE047' : '#9B8CFF' }, { strokeStyle: ink, lineWidth: 2.2 });
            // GIANT Live Animated Buddy (2.35x scale so hat, cape & expressions truly shine on mobile!)
            this._drawStarSproutBuddy(
                g,
                stageCx,
                alcY + 178 + Math.sin(this._time * 2.8) * 5.0,
                this._buddyRig,
                2.35,
                prevEquipped ? 'victory' : 'excited_preview',
                false,
                prevSpec
            );
            // Top-right corner preview tag when previewing a locked theme
            if (!prevUnlocked) {
                this._drawCeramicCapsule(g, alcX + alcW - 102, alcY + 14, 88, 30, { fill: '#FFFDF8', border: '#94A3B8', borderW: 1.5, shadowY: 0 });
                VfxDraw.drawText(g, isEn ? 'Preview' : '试穿预览', alcX + alcW - 58, alcY + 21, 'bold 14.5px PingFang SC', '#64748B', 'transparent', 0);
            }

            // Big Theme Title + ONE GIANT Tactile Equip/Unlock CTA
            VfxDraw.drawText(
                g,
                isEn ? prevSpec.nameEn : prevSpec.nameZh,
                stageCx,
                WARD_STAGE_Y + 372,
                'bold 28px PingFang SC',
                '#3B2D63',
                'transparent',
                0
            );
            const ctaX = stageCx - 138;
            const ctaY = WARD_STAGE_Y + WARD_STAGE_H - 82;
            if (prevEquipped) {
                this._drawTactilePillBtn(g, { x: ctaX, y: ctaY, w: 276, h: 60, r: 30, variant: 'primary', spring: this._ui.getSpring('ward_equip_cta') });
                VfxDraw.drawText(g, `✓ ${L.equippedTag}`, stageCx, ctaY + 18, 'bold 21px PingFang SC', '#FFFFFF', 'transparent', 0);
            } else if (prevUnlocked) {
                this._drawTactilePillBtn(g, { x: ctaX, y: ctaY, w: 276, h: 60, r: 30, variant: 'indigo', spring: this._ui.getSpring('ward_equip_cta') });
                VfxDraw.drawText(g, isEn ? 'Equip Theme' : '换上这套', stageCx, ctaY + 18, 'bold 21px PingFang SC', '#FFFFFF', 'transparent', 0);
            } else {
                this._drawStorybookTray(g, ctaX, ctaY + 2, 276, 56, 28, '#E2E8F0', '#94A3B8');
                this._drawMiniPadlockIcon(g, ctaX + 44, ctaY + 30, 8.5, '#64748B');
                VfxDraw.drawText(g, isEn ? prevSpec.unlockHintEn : prevSpec.unlockHintZh, stageCx + 14, ctaY + 19, 'bold 18px PingFang SC', '#475569', 'transparent', 0);
            }

            // Right: Spacious 2x2 Large Theme Picker Cards (each 298x250!)
            for (let t = 0; t < BUDDY_THEMES.length; t++) {
                const spec = BUDDY_THEMES[t];
                const col = t % 2;
                const row = Math.floor(t / 2);
                const bx = WARD_GRID_X0 + col * (WARD_CARD_W + WARD_CARD_GAP);
                const by = WARD_GRID_Y0 + row * (WARD_CARD_H + WARD_CARD_GAP);
                const unlocked = isBuddyThemeUnlocked(spec, prog.totalStars, prog.totalCrowns);
                const equipped = this._meta.themeId === spec.id;
                const selected = t === previewIdx;
                const sp = this._ui.getSpring(`theme_${t}`);
                const scale = 1 + sp.hoverT * 0.03 - sp.pressT * 0.04 + Math.sin(sp.popT * Math.PI) * 0.05;
                const sw = WARD_CARD_W * scale;
                const sh = WARD_CARD_H * scale;
                const cx0 = bx + (WARD_CARD_W - sw) * 0.5;
                const cy0 = by + (WARD_CARD_H - sh) * 0.5 - sp.hoverT * 2 + sp.pressT * 2;
                const card = { x: cx0, y: cy0, w: sw, h: sh, cx: cx0 + sw * 0.5, cy: cy0 + sh * 0.5, scale };

                const lipCol = equipped ? '#D97706' : selected ? '#6366F1' : unlocked ? '#9B90C9' : '#CBD5E1';
                const bdCol = equipped || selected ? ink : unlocked ? ink : '#B0BCCB';
                VfxDraw.withAlpha(g, 0.14, () => {
                    g.drawPath(card.x, card.y + 6.5, roundRectPath(card.w, card.h, 24), { fillStyle: '#2E265B' });
                });
                g.drawPath(card.x, card.y + 4.5, roundRectPath(card.w, card.h, 24), { fillStyle: lipCol }, { strokeStyle: bdCol, lineWidth: selected || equipped ? 2.6 : 2.0 });
                g.drawPath(
                    card.x,
                    card.y,
                    roundRectPath(card.w, card.h, 24),
                    { fillStyle: equipped ? '#FFFBEB' : selected ? '#F5F3FF' : unlocked ? '#FFFDF9' : '#EFF3F8' },
                    { strokeStyle: bdCol, lineWidth: selected || equipped ? 2.6 : 2.0 }
                );

                // Big Sky Alcove Window inside Card
                const winX = card.x + 14;
                const winY = card.y + 12;
                const winW = card.w - 28;
                const winH = 134;
                g.drawPath(winX, winY, roundRectPath(winW, winH, 18), { fillStyle: unlocked ? '#DFF2FF' : '#E2E8F0' }, { strokeStyle: unlocked ? '#B9DDF5' : '#CBD5E1', lineWidth: 1.5 });
                if (unlocked) {
                    VfxDraw.withAlpha(g, 0.62, () => {
                        g.drawPath(winX + 2, winY + winH * 0.56, roundRectPath(winW - 4, winH * 0.42, 16), { fillStyle: '#FFF4DF' });
                    });
                }
                g.drawPath(card.cx - 46, winY + winH - 22, roundRectPath(92, 14, 7), { fillStyle: equipped ? '#FDE047' : unlocked ? '#A78BFA' : '#CBD5E1' }, { strokeStyle: unlocked ? ink : '#94A3B8', lineWidth: 1.6 });
                VfxDraw.withAlpha(g, unlocked ? 1.0 : 0.56, () => {
                    this._drawStarSproutBuddy(
                        g,
                        card.cx,
                        winY + 72 + Math.sin(this._time * 2.8 + t * 1.4) * 2.8,
                        this._buddyRig,
                        1.36,
                        equipped ? 'victory' : 'excited_preview',
                        false,
                        spec
                    );
                });
                if (equipped) {
                    g.drawCircle(card.x + card.w - 26, card.y + 26, 15, '#FEF08A', ink, 1.8);
                    UiIcons.drawCrown(g, card.x + card.w - 26, card.y + 26, 8.2, '#F59E0B', ink);
                } else if (!unlocked) {
                    g.drawCircle(card.x + card.w - 26, card.y + 26, 15, '#FFFFFF', '#94A3B8', 1.7);
                    this._drawMiniPadlockIcon(g, card.x + card.w - 26, card.y + 26, 7.2, '#64748B');
                }

                VfxDraw.drawText(
                    g,
                    isEn ? spec.nameEn : spec.nameZh,
                    card.cx,
                    card.y + 158,
                    'bold 20px PingFang SC',
                    unlocked ? '#3B2D63' : '#64748B',
                    'transparent',
                    0
                );
                const pillW = 196;
                const pillH = 38;
                const pillX = card.cx - pillW * 0.5;
                const pillY = card.y + 194;
                if (equipped) {
                    this._drawTactilePillBtn(g, { x: pillX, y: pillY, w: pillW, h: pillH, r: 19, variant: 'primary' });
                    VfxDraw.drawText(g, `✓ ${L.equippedTag}`, card.cx, pillY + 9, 'bold 16px PingFang SC', '#FFFFFF', 'transparent', 0);
                } else if (unlocked) {
                    this._drawTactilePillBtn(g, { x: pillX, y: pillY, w: pillW, h: pillH, r: 19, variant: 'indigo' });
                    VfxDraw.drawText(g, L.equipBtn, card.cx, pillY + 9, 'bold 16px PingFang SC', '#FFFFFF', 'transparent', 0);
                } else {
                    this._drawStorybookTray(g, pillX, pillY + 2, pillW, pillH - 4, 17, '#E2E8F0', '#CBD5E1');
                    VfxDraw.drawText(g, isEn ? spec.unlockHintEn : spec.unlockHintZh, card.cx, pillY + 10, 'bold 15.5px PingFang SC', '#64748B', 'transparent', 0);
                }
            }
        } else if (isEndlessView) {
            // ===== Tab 1 (Endless): 2 Clean Mobile Zones — GIANT Hero Stage + 1-Row 4-Medallion Fast Travel! =====
            const curStage = Math.max(1, this._model.currentEndlessStage);
            const curDiff = computeOrbitDifficulty(curStage);
            const curTierName = L.tierNames[Math.max(0, Math.min(4, curDiff.tier - 1))] ?? TIER_NAMES[curDiff.tier];
            const ink = '#4E4760';

            // 1. GIANT Sky-Diorama Hero Stage (256px tall!)
            g.drawPath(HUB_HERO_X, HUB_HERO_Y + 5, roundRectPath(HUB_HERO_W, HUB_HERO_H, 28), { fillStyle: '#C4BBE8' });
            g.drawPath(HUB_HERO_X, HUB_HERO_Y, roundRectPath(HUB_HERO_W, HUB_HERO_H, 28), { fillStyle: '#DBF1FF' }, { strokeStyle: ink, lineWidth: 2.5 });
            VfxDraw.withAlpha(g, 0.72, () => {
                g.drawPath(HUB_HERO_X + 2, HUB_HERO_Y + HUB_HERO_H * 0.45, roundRectPath(HUB_HERO_W - 4, HUB_HERO_H * 0.53, 26), { fillStyle: '#FFF7E0' });
            });
            VfxDraw.withAlpha(g, 0.48, () => {
                g.drawPath(HUB_HERO_X + 2, HUB_HERO_Y + HUB_HERO_H * 0.72, roundRectPath(HUB_HERO_W - 4, HUB_HERO_H * 0.26, 26), { fillStyle: '#FFE5F0' });
            });
            this._drawUiMiniCloud(g, HUB_HERO_X + 220, HUB_HERO_Y + 42, 0.88, 0.75);
            this._drawUiMiniCloud(g, HUB_HERO_X + 610, HUB_HERO_Y + 46, 0.8, 0.65);

            // GIANT Live Hero Buddy on chunky lavender storybook ramp
            const portCx = HUB_HERO_X + 124;
            const portCy = HUB_HERO_Y + 126;
            g.drawPath(portCx - 72, portCy + 54, roundRectPath(144, 28, 14), { fillStyle: '#6957E5' }, { strokeStyle: ink, lineWidth: 2.2 });
            g.drawPath(portCx - 72, portCy + 48, roundRectPath(144, 26, 13), { fillStyle: '#9B8CFF' }, { strokeStyle: ink, lineWidth: 2.2 });
            this._drawStarSproutBuddy(
                g,
                portCx,
                portCy + Math.sin(this._time * 3.0) * 4.5,
                this._buddyRig,
                1.86,
                'excited_preview',
                false
            );

            // Center: BIG Title (34px!) + Tier Pill + ONE GIANT Emerald Primary CTA (356x72!)
            const infoCx = HUB_CTA_X + HUB_CTA_W * 0.5;
            VfxDraw.drawText(
                g,
                L.endlessHeroTitle(curStage),
                infoCx,
                HUB_HERO_Y + 34,
                'bold 34px PingFang SC',
                '#3B2D63',
                'transparent',
                0
            );
            const sealCol = curStage >= 10 ? '#7C3AED' : curStage >= 7 ? '#D97706' : '#0284C7';
            const sealBg = curStage >= 10 ? '#F3E8FF' : curStage >= 7 ? '#FEF3C7' : '#E0F2FE';
            this._drawCeramicCapsule(g, infoCx - 96, HUB_HERO_Y + 94, 192, 38, {
                fill: sealBg,
                border: sealCol,
                borderW: 1.8,
                shadowY: 1,
            });
            VfxDraw.drawText(
                g,
                `T${curDiff.tier} · ${curTierName}`,
                infoCx,
                HUB_HERO_Y + 103,
                'bold 18px PingFang SC',
                sealCol,
                'transparent',
                0
            );

            const resBtn = this._drawTactilePillBtn(g, {
                x: HUB_CTA_X,
                y: HUB_CTA_Y,
                w: HUB_CTA_W,
                h: HUB_CTA_H,
                r: HUB_CTA_H * 0.5,
                variant: 'primary',
                spring: this._ui.getSpring('endless_resume'),
            });
            UiIcons.drawPlay(g, resBtn.x + 48, resBtn.cy, 15.5 * resBtn.scale, '#FFFFFF', '#047857');
            VfxDraw.drawText(
                g,
                L.continueEndless(curStage),
                resBtn.cx + 16,
                resBtn.cy - 13,
                'bold 24px PingFang SC',
                '#FFFFFF',
                'transparent',
                0
            );

            // Right: Clean 3-Stat Medallion Shelf + 2 Calm Secondary Utility Buttons below
            const shelfW = HUB_EXIT_X + HUB_EXIT_W - HUB_NEWRUN_X;
            const shelfH = 122;
            const shelfX = HUB_NEWRUN_X;
            const shelfY = HUB_HERO_Y + 26;
            this._drawStorybookTray(g, shelfX, shelfY, shelfW, shelfH, 22, 'rgba(255,253,248,0.92)', '#B8AEDB');
            const statCards = [
                { label: L.statBestRecord, val: `∞${Math.max(this._model.bestEndlessStage, curStage - 1)}`, col: '#6D28D9', bg: '#F3E8FF' },
                { label: L.statTotalStars, val: `${this._model.endlessTotalStars}`, col: '#D97706', bg: '#FEF3C7' },
                { label: L.statParCrowns, val: `${this._model.endlessTotalCrowns}`, col: '#B45309', bg: '#FEF9C3' },
            ];
            for (let sc = 0; sc < statCards.length; sc++) {
                const cellW = shelfW / 3;
                const cx = shelfX + cellW * (sc + 0.5);
                if (sc > 0) {
                    VfxDraw.withAlpha(g, 0.35, () => {
                        g.drawLine(shelfX + cellW * sc, shelfY + 18, shelfX + cellW * sc, shelfY + shelfH - 18, '#9B91C2', 1.5);
                    });
                }
                g.drawCircle(cx, shelfY + 30, 17, statCards[sc].bg, ink, 1.7);
                if (sc === 0) UiIcons.drawPortalIcon(g, cx, shelfY + 30, 10.0, '#7C3AED');
                else if (sc === 1) UiIcons.drawStar(g, cx, shelfY + 30, 10.6, true, ink, '#FACC15');
                else UiIcons.drawCrown(g, cx, shelfY + 30, 10.2, '#F59E0B', ink);
                VfxDraw.drawText(g, statCards[sc].val, cx, shelfY + 54, 'bold 24px PingFang SC', statCards[sc].col, 'transparent', 0);
                VfxDraw.drawText(g, statCards[sc].label, cx, shelfY + 88, 'bold 15.5px PingFang SC', '#6E648F', 'transparent', 0);
            }

            const newBtn = this._drawTactilePillBtn(g, {
                x: HUB_NEWRUN_X,
                y: HUB_UTIL_Y,
                w: HUB_NEWRUN_W,
                h: HUB_UTIL_H,
                r: HUB_UTIL_H * 0.5,
                variant: 'secondary',
                spring: this._ui.getSpring('endless_newrun'),
            });
            VfxDraw.drawText(g, isEn ? 'Restart' : '重开', newBtn.cx, newBtn.cy - 10, 'bold 17.5px PingFang SC', '#4338CA', 'transparent', 0);

            const exitBtn = this._drawTactilePillBtn(g, {
                x: HUB_EXIT_X,
                y: HUB_UTIL_Y,
                w: HUB_EXIT_W,
                h: HUB_UTIL_H,
                r: HUB_UTIL_H * 0.5,
                variant: 'danger',
                spring: this._ui.getSpring('endless_exit'),
            });
            VfxDraw.drawText(g, L.saveExit, exitBtn.cx, exitBtn.cy - 10, 'bold 17.5px PingFang SC', '#BE123C', 'transparent', 0);

            // 2. Bottom Spacious Single-Row 4-Medallion Fast-Travel Dock (with Big ‹ › Page Arrows!)
            this._drawStorybookTray(g, HUB_ROAD_X, HUB_ROAD_Y, HUB_ROAD_W, HUB_ROAD_H, 26, '#F4F1FE', '#C7BFE6');
            VfxDraw.withAlpha(g, 0.45, () => {
                g.drawPath(HUB_ROAD_X + 3, HUB_ROAD_Y + 3, roundRectPath(HUB_ROAD_W - 6, HUB_ROAD_H * 0.48, 22), { fillStyle: '#E8F4FF' });
            });
            this._drawHeaderDivider(g, W * 0.5, HUB_ROAD_Y + 26, 460, '#B5ABD8');
            this._drawCeramicCapsule(g, W * 0.5 - 104, HUB_ROAD_Y + 10, 208, 32, {
                fill: '#FFFDF8',
                border: '#B5ABD8',
                borderW: 1.5,
                shadowY: 0,
            });
            VfxDraw.drawText(
                g,
                `${L.milestoneHeading}  ${this._endlessMsPage + 1}/2`,
                W * 0.5,
                HUB_ROAD_Y + 17,
                'bold 16.5px PingFang SC',
                '#5B4E84',
                'transparent',
                0
            );

            const msCy = HUB_ROAD_Y + 114;
            const prevArrow = this._drawCeramicCircleBtn(g, {
                cx: HUB_ROAD_X + 46,
                cy: msCy,
                r: 28,
                fill: '#FFFDF9',
                border: ink,
                borderW: 2.0,
                spring: this._ui.getSpring('ms_prev'),
            });
            VfxDraw.drawText(g, '‹', prevArrow.cx - 1, prevArrow.cy - 16, 'bold 28px PingFang SC', ink, 'transparent', 0);

            const nextArrow = this._drawCeramicCircleBtn(g, {
                cx: HUB_ROAD_X + HUB_ROAD_W - 46,
                cy: msCy,
                r: 28,
                fill: '#FFFDF9',
                border: ink,
                borderW: 2.0,
                spring: this._ui.getSpring('ms_next'),
            });
            VfxDraw.drawText(g, '›', nextArrow.cx + 1, nextArrow.cy - 16, 'bold 28px PingFang SC', ink, 'transparent', 0);

            const maxReach = Math.max(1, this._model.bestEndlessStage + 1, curStage);
            const startIdx = this._endlessMsPage * 4;
            const spanW = HUB_ROAD_W - 180;
            const cellW = spanW / 4;
            const nodeX: number[] = [];
            for (let k = 0; k < 4; k++) nodeX.push(HUB_ROAD_X + 90 + cellW * (k + 0.5));

            // Glowing Star-Path Ribbon connecting the 4 BIG medallions
            for (let k = 0; k < 3; k++) {
                const nextMs = HUB_MILESTONES[startIdx + k + 1];
                if (!nextMs) break;
                const lit = nextMs.stage <= maxReach;
                g.drawLine(nodeX[k], msCy, nodeX[k + 1], msCy, lit ? '#FDE68A' : '#E2DCF5', 14);
                g.drawLine(nodeX[k], msCy, nodeX[k + 1], msCy, lit ? '#F59E0B' : '#B8AEDB', 5.5);
            }

            for (let k = 0; k < 4; k++) {
                const m = startIdx + k;
                const ms = HUB_MILESTONES[m];
                if (!ms) break;
                const px = nodeX[k];
                const unlocked = ms.stage <= maxReach;
                const isHere = this._model.playMode === 'endless' && this._model.endlessStage === ms.stage;
                const isNoGuide = ms.stage >= 6;
                const sp = this._ui.getSpring(`ms_${m}`);
                const sc = 1 + sp.hoverT * 0.08 - sp.pressT * 0.08 + Math.sin(sp.popT * Math.PI) * 0.1;
                const ny = msCy - sp.hoverT * 3 + sp.pressT * 3;
                const rad = (isHere ? 46 : 41) * sc;

                const rimCol = !unlocked ? '#94A3B8' : ink;
                const lipCol = !unlocked ? '#CBD5E1' : isHere ? '#B45309' : isNoGuide ? '#5B21B6' : '#0F766E';
                const faceCol = !unlocked ? '#ECEFF5' : isHere ? '#FEF08A' : isNoGuide ? '#EDE9FE' : '#CCFBF1';
                const innerCol = !unlocked ? '#E2E8F0' : isHere ? '#FACC15' : isNoGuide ? '#8B5CF6' : '#14B8A6';

                VfxDraw.withAlpha(g, 0.16, () => {
                    g.drawCircle(px, ny + 7.5, rad, '#2E265B');
                });
                g.drawCircle(px, ny + 5.0, rad, lipCol, rimCol, 2.4);
                g.drawCircle(px, ny, rad, faceCol, rimCol, 2.5);
                g.drawCircle(px, ny, rad - 7.0, innerCol, unlocked ? '#FFFFFF' : '#CBD5E1', 1.6);
                VfxDraw.withAlpha(g, unlocked ? 0.36 : 0.45, () => {
                    g.drawCircle(px - rad * 0.16, ny - rad * 0.3, rad * 0.36, '#FFFFFF');
                });

                VfxDraw.drawText(
                    g,
                    `∞${ms.stage}`,
                    px,
                    ny - 13,
                    `bold ${Math.round((isHere ? 26 : 23) * sc)}px PingFang SC`,
                    unlocked ? '#FFFFFF' : '#64748B',
                    'transparent',
                    0
                );

                if (isHere) {
                    UiIcons.drawCrown(g, px, ny - rad - 7, 13.5, '#F59E0B', ink);
                } else if (!unlocked) {
                    g.drawCircle(px + rad * 0.68, ny - rad * 0.62, 13.5, '#FFFFFF', '#94A3B8', 1.8);
                    this._drawMiniPadlockIcon(g, px + rad * 0.68, ny - rad * 0.62, 7.2, '#64748B');
                } else {
                    g.drawCircle(px + rad * 0.72, ny - rad * 0.62, 12.5, '#FEF08A', ink, 1.7);
                    UiIcons.drawStar(g, px + rad * 0.72, ny - rad * 0.62, 7.0, true, ink, '#F59E0B');
                }

                // ONE BIG Legible 18px Capsule Label beneath each medallion!
                const capY = ny + rad + 12;
                const capTxt = !unlocked ? L.unlockAfterEndless(ms.stage - 1) : isEn ? ms.titleEn : ms.title;
                this._drawCeramicCapsule(g, px - 78, capY, 156, 36, {
                    fill: isHere ? '#FEF9C3' : unlocked ? '#FFFFFF' : '#F1F5F9',
                    border: isHere ? '#F59E0B' : unlocked ? '#C5BCE6' : '#CBD5E1',
                    borderW: 1.6,
                    shadowY: 1.5,
                });
                VfxDraw.drawText(
                    g,
                    capTxt,
                    px,
                    capY + 9,
                    'bold 17px PingFang SC',
                    unlocked ? '#3B2D63' : '#94A3B8',
                    'transparent',
                    0
                );
            }
        } else {
        // ===== Tab 2 (96-Level Atlas): Single Spacious Chapter Switcher Bar + HUGE 4x3 Stage Cards! =====
        const ink = '#4E4760';
        const chUnlocked = this._model.isLevelUnlocked(activeChapter.startIdx);
        const relicRecovered = (this._model.bestStars[activeChapter.endIdx] ?? 0) > 0;

        // Big Left/Right Chapter Arrow Buttons (replaces 8 cramped tiny tabs!)
        const chPrevBtn = this._drawCeramicCircleBtn(g, {
            cx: MENU_CH_PREV_X,
            cy: MENU_CH_CY,
            r: MENU_CH_ARROW_R,
            fill: '#FFFDF9',
            border: ink,
            borderW: 2.2,
            spring: this._ui.getSpring('ch_prev'),
        });
        VfxDraw.drawText(g, '‹', chPrevBtn.cx - 1, chPrevBtn.cy - 17, 'bold 30px PingFang SC', ink, 'transparent', 0);

        const chNextBtn = this._drawCeramicCircleBtn(g, {
            cx: MENU_CH_NEXT_X,
            cy: MENU_CH_CY,
            r: MENU_CH_ARROW_R,
            fill: '#FFFDF9',
            border: ink,
            borderW: 2.2,
            spring: this._ui.getSpring('ch_next'),
        });
        VfxDraw.drawText(g, '›', chNextBtn.cx + 1, chNextBtn.cy - 17, 'bold 30px PingFang SC', ink, 'transparent', 0);

        // Center Grand Chapter Pill (Big Chapter Title + Golden Star Ratio + Story Pill)
        const pillX = MENU_CH_PREV_X + MENU_CH_ARROW_R + 18;
        const pillW = MENU_STORY_BTN_X - 14 - pillX;
        this._drawStorybookTray(g, pillX, MENU_CH_BAR_Y + 4, pillW, MENU_CH_BAR_H - 8, 28, activeChapter.bgTint, activeChapter.accent);
        VfxDraw.drawText(
            g,
            `${activeChapter.name}${relicRecovered ? ' ✓' : ''}`,
            pillX + pillW * 0.5 - 86,
            MENU_CH_CY - 13,
            'bold 24px PingFang SC',
            '#3B2D63',
            'transparent',
            0
        );
        // Right-aligned Star Progress Pill inside Chapter Banner
        const progX = pillX + pillW - 146;
        this._drawCeramicCapsule(g, progX, MENU_CH_CY - 17, 130, 34, {
            fill: '#FFFDF8',
            border: chUnlocked ? '#F59E0B' : '#CBD5E1',
            borderW: 1.6,
            shadowY: 0,
        });
        if (chUnlocked) {
            UiIcons.drawStar(g, progX + 24, MENU_CH_CY, 10.5, true, ink, '#FACC15');
            VfxDraw.drawText(g, `${chStats.earned}/${chStats.total}`, progX + 78, MENU_CH_CY - 10, 'bold 17.5px PingFang SC', '#B45309', 'transparent', 0);
        } else {
            this._drawMiniPadlockIcon(g, progX + 34, MENU_CH_CY, 7.5, '#94A3B8');
            VfxDraw.drawText(g, L.lockedText, progX + 82, MENU_CH_CY - 10, 'bold 16px PingFang SC', '#94A3B8', 'transparent', 0);
        }

        const storyBtn = this._drawTactilePillBtn(g, {
            x: MENU_STORY_BTN_X,
            y: MENU_STORY_BTN_Y,
            w: MENU_STORY_BTN_W,
            h: MENU_STORY_BTN_H,
            r: 22,
            variant: 'secondary',
            spring: this._ui.getSpring('menu_story'),
        });
        VfxDraw.drawText(g, L.chapterStoryBtn, storyBtn.cx, storyBtn.cy - 10, 'bold 17px PingFang SC', '#4E4760', 'transparent', 0);

        // 8 Crisp Chapter Indicator Dots centered cleanly between Chapter Bar & Stage Grid
        const dotY = MENU_CH_BAR_Y + MENU_CH_BAR_H + 10;
        const dotStep = 24;
        const dotX0 = W * 0.5 - ((ORBIT_CHAPTERS.length - 1) * dotStep) * 0.5;
        for (let t = 0; t < ORBIT_CHAPTERS.length; t++) {
            const dx = dotX0 + t * dotStep;
            const isSel = t === this._menuChapterTab;
            const cUnl = this._model.isLevelUnlocked(ORBIT_CHAPTERS[t].startIdx);
            if (isSel) {
                g.drawPath(dx - 11, dotY - 4.5, roundRectPath(22, 9, 4.5), { fillStyle: ORBIT_CHAPTERS[t].accent }, { strokeStyle: ink, lineWidth: 1.3 });
            } else {
                g.drawCircle(dx, dotY, 4.5, cUnl ? '#C4B5FD' : '#CBD5E1', cUnl ? '#8B5CF6' : '#94A3B8', 1.1);
            }
        }

        // ===== Row 3: Recessed Sky Atlas Stage Tray + HUGE 4x3 Stage Cards (248x132!) =====
        this._drawStorybookTray(g, MENU_GRID_X0 - 12, MENU_GRID_Y0 - 10, MENU_W - 44, 3 * MENU_CARD_H + 2 * MENU_CARD_GAP_Y + 20, 24, '#F4F1FE', '#CEC5EC');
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
            VfxDraw.withAlpha(g, lit ? 0.85 : 0.36, () => {
                if (r0 === r1) {
                    g.drawLine(x0, y0, x1, y1, lit ? '#FDE68A' : '#DED7F4', 9);
                    g.drawLine(x0, y0, x1, y1, lit ? '#F59E0B' : '#B5ABD8', 3.6);
                } else {
                    const steps = 12;
                    for (let k = 1; k < steps; k++) {
                        const f = k / steps;
                        g.drawCircle(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f, lit ? 3.0 : 2.2, lit ? '#F59E0B' : '#B5ABD8');
                    }
                }
            });
        }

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
            const sp = this._ui.getSpring(`lv_${i}`);
            const scale = 1 + sp.hoverT * 0.03 - sp.pressT * 0.04 + Math.sin(sp.popT * Math.PI) * 0.05;
            const sw = MENU_CARD_W * scale;
            const sh = MENU_CARD_H * scale;
            const cx0 = bx + (MENU_CARD_W - sw) * 0.5;
            const cy0 = by + (MENU_CARD_H - sh) * 0.5 - sp.hoverT * 2 + sp.pressT * 2.5;
            const card = { x: cx0, y: cy0, w: sw, h: sh, cx: cx0 + sw * 0.5, cy: cy0 + sh * 0.5, scale };

            const tileFill = !unlocked ? '#EEF2F6' : active ? '#FFFBEB' : isBoss ? '#FFFDF2' : '#FFFDF9';
            const tileLip = !unlocked ? '#CBD5E1' : active || isBoss ? '#D97706' : cleared ? '#10B981' : '#8B81B8';
            const tileBd = !unlocked ? '#B4BFCE' : active || kbFocused || isBoss ? ink : ink;
            const hdrCol = !unlocked ? '#E2E8F0' : active || isBoss ? '#FEF08A' : cleared ? '#D1FAE5' : '#EDE9FE';

            VfxDraw.withAlpha(g, 0.14, () => {
                g.drawPath(card.x, card.y + 7, roundRectPath(card.w, card.h, 22), { fillStyle: '#2E265B' });
            });
            g.drawPath(card.x, card.y + 4.6, roundRectPath(card.w, card.h, 22), { fillStyle: tileLip }, { strokeStyle: tileBd, lineWidth: unlocked ? 2.2 : 1.6 });
            g.drawPath(card.x, card.y, roundRectPath(card.w, card.h, 22), { fillStyle: tileFill }, { strokeStyle: tileBd, lineWidth: unlocked ? 2.2 : 1.6 });
            g.drawPath(card.x + 2, card.y + 2, roundRectPath(card.w - 4, 42, 18), { fillStyle: hdrCol });

            // HUGE Stage Number (29px!) + Crisp 17.5px Short Title!
            VfxDraw.drawText(
                g,
                String(i + 1).padStart(2, '0'),
                card.cx,
                card.y + 9,
                'bold 28px PingFang SC',
                unlocked ? (isBoss ? '#92400E' : '#3B2D63') : '#94A3B8',
                'transparent',
                0
            );
            VfxDraw.drawText(
                g,
                this._getShortStageTitle(i),
                card.cx,
                card.y + 50,
                'bold 17px PingFang SC',
                !unlocked ? '#94A3B8' : isBoss || active ? '#B45309' : '#4E4760',
                'transparent',
                0
            );

            // Top-Left: PAR Crown
            if (unlocked) {
                if (parWon) {
                    UiIcons.drawCrown(g, card.x + 28, card.y + 23, 10.6, '#F59E0B', ink);
                } else if (!UiIcons.drawIcon(g, 'crown', card.x + 28, card.y + 23, 10.6 * 2.2, 0.2, 0, '#64748B')) {
                    VfxDraw.withAlpha(g, 0.2, () => {
                        UiIcons.drawCrown(g, card.x + 28, card.y + 23, 10.6, '#94A3B8', ink);
                    });
                }
            }

            // Top-Right: Boss Trial Pill or Mechanic Emblem
            const lv = ORBIT_LEVELS[i];
            const mx = card.x + card.w - 28;
            const my = card.y + 23;
            if (isBoss) {
                this._drawCeramicCapsule(g, card.x + card.w - 58, card.y + 10, 48, 24, {
                    fill: unlocked ? '#F59E0B' : '#CBD5E1',
                    alpha: 1,
                    border: ink,
                    borderW: 1.5,
                    shadowY: 0,
                });
                VfxDraw.drawText(
                    g,
                    L.trialPill,
                    card.x + card.w - 34,
                    card.y + 15,
                    'bold 13.5px PingFang SC',
                    '#FFFFFF',
                    'transparent',
                    0
                );
            } else if (unlocked) {
                if (lv.seesaws && lv.seesaws.length > 0) {
                    g.drawLine(mx - 9, my + 2, mx + 9, my - 2, '#F59E0B', 4.5);
                    g.drawPoly(0, 0, [mx, my + 1, mx - 5.5, my + 9, mx + 5.5, my + 9], '#94A3B8', ink, 1.4);
                } else if (lv.boulders && lv.boulders.length > 0) {
                    g.drawCircle(mx, my, 9.2, '#64748B', ink, 1.6);
                    g.drawCircle(mx - 2.8, my - 2.8, 2.8, '#CBD5E1');
                } else if (lv.twin) {
                    g.drawCircle(mx - 4.5, my + 1, 7.0, '#FFF1F2', '#EC4899', 1.6);
                    g.drawCircle(mx + 4.5, my - 1, 7.0, '#FFFFFF', '#6366F1', 1.6);
                } else if (lv.cannons && lv.cannons.length > 0) {
                    g.drawCircle(mx, my, 9.5, '#F59E0B', ink, 1.6);
                    g.drawCircle(mx, my, 3.8, '#FEF08A');
                } else if (lv.gravFlips && lv.gravFlips.length > 0) {
                    g.drawPoly(0, 0, [mx, my - 10, mx + 9, my, mx, my + 10, mx - 9, my], '#06B6D4', ink, 1.6);
                } else if (lv.bumpers && lv.bumpers.length > 0) {
                    g.drawCircle(mx, my, 9.6, '#FB7185', ink, 1.6);
                    g.drawCircle(mx, my, 4.2, '#FEF08A');
                } else if (lv.boostRings && lv.boostRings.length > 0) {
                    g.drawCircle(mx, my, 9.5, undefined, '#14B8A6', 3.0);
                } else if (i === 62) {
                    UiIcons.drawMagnetBrush(g, mx, my, 10.2, INK_COLORS.magnet);
                } else if (lv.portals && lv.portals.length >= 2) {
                    UiIcons.drawPortalIcon(g, mx - 5, my, 9.0, '#06B6D4');
                    UiIcons.drawPortalIcon(g, mx + 6, my + 2, 8.4, '#A855F7');
                } else if (lv.gates && lv.gates.length > 0) {
                    UiIcons.drawDiamondSwitch(g, mx, my, 10.2, false);
                } else if (lv.portals && lv.portals.length > 0) {
                    UiIcons.drawPortalIcon(g, mx, my, 10.5, '#A855F7');
                } else if (lv.winds && lv.winds.length > 0) {
                    UiIcons.drawWind(g, mx, my, 10.5, CERAMIC_SKY);
                } else if (lv.crystals.some((c) => Boolean(c.ampX || c.ampY))) {
                    this._drawMiniPatrolCrystalIcon(g, mx, my, 10.0);
                } else if (lv.planets.length >= 2) {
                    this._drawMiniGravityIcon(g, mx, my, 10.0);
                } else if (i === 2) {
                    UiIcons.drawBoostBrush(g, mx, my, 10.2, INK_COLORS.boost);
                } else if (i === 3) {
                    UiIcons.drawBounceBrush(g, mx, my, 10.2, INK_COLORS.bounce);
                } else if (i === 0) {
                    UiIcons.drawPlay(g, mx + 1, my, 9.2, CERAMIC_MINT, ink);
                } else {
                    UiIcons.drawBridgeBrush(g, mx, my, 10.2, INK_COLORS.normal);
                }
            }

            // Bottom Recessed Star Trough (3 BIG Gleaming Stars!)
            const trW = card.w - 32;
            const trX = card.cx - trW * 0.5;
            const trY = card.y + 80;
            this._drawStorybookTray(g, trX, trY, trW, 40, 20, unlocked ? '#F5F1FE' : '#E2E8F0', unlocked ? '#D7CFF0' : '#CBD5E1');
            if (!unlocked) {
                this._drawMiniPadlockIcon(g, card.cx, trY + 20, 10.5, '#94A3B8');
            } else {
                for (let k = 0; k < 3; k++) {
                    const scx = card.cx + (k - 1) * 42;
                    const scy = trY + 20;
                    const gotS = k < (this._model.bestStars[i] ?? 0);
                    g.drawCircle(scx, scy, 14.5, gotS ? '#FEF08A' : '#E9E4F7', gotS ? '#F59E0B' : '#D5CEEB', 1.3);
                    UiIcons.drawStar(g, scx, scy, 12.6, gotS, ink, '#FACC15');
                }
            }
        }
        }
        });
        g.restore();

        g.restore();

        // Crisp Desktop Hover Tooltips (suppressed on mobile touch!)
        if (!this._isTouchPointer && !this._isWeChatMiniGame) {
            if (this._ui.hoverId === 'menu_endless') {
                this._drawCeramicTooltip(g, MENU_ENDLESS_X + MENU_ENDLESS_W * 0.5, MENU_ENDLESS_Y - 2, L.menuEndlessTip(this._model.currentEndlessStage), false);
            }
            if (this._ui.hoverId === 'menu_campaign_tab') {
                this._drawCeramicTooltip(g, MENU_CAMP_TAB_X + MENU_CAMP_TAB_W * 0.5, MENU_CAMP_TAB_Y - 2, L.menuCampaignTip(this._model.getTotalBestStars(), ORBIT_LEVELS.length * 3), false);
            }
            if (this._ui.hoverId === 'menu_daily') {
                this._drawCeramicTooltip(g, MENU_DAILY_X + MENU_DAILY_W * 0.5, MENU_DAILY_Y - 2, L.menuDailyTip(todayInfo.dateKey, dailyDone), false);
            }
        }
    }

    /** Tab 4 (Awards & Records): Clean Grand Trophy Profile (Left) + 2-View Sub-Tab (6 Big Achievements / Daily Ledger) on Right! */
    private _drawRecordsTab(g: Laya.Graphics, isEn: boolean): void {
        const ink = '#4E4760';
        const prog = this._getLifetimeProgress();
        const oneStrokeCount = this._meta.oneStrokeStages.size;
        const blueprintCount = Object.keys(this._meta.bestBlueprints).length;
        const bestEndless = this._model.bestEndlessStage;

        const score = prog.totalStars + oneStrokeCount * 4 + prog.totalCrowns * 3 + bestEndless * 2;
        const rank =
            score >= 220
                ? { zh: '一笔宗师', en: 'Grandmaster', col: '#92400E', bg: '#FEF3C7', bd: '#F59E0B', lip: '#D97706' }
                : score >= 120
                  ? { zh: '轨道大师', en: 'Orbit Master', col: '#5B21B6', bg: '#EDE9FE', bd: '#8B5CF6', lip: '#6D28D9' }
                  : score >= 55
                    ? { zh: '引力匠人', en: 'Gravity Artisan', col: '#0369A1', bg: '#E0F2FE', bd: '#0EA5E9', lip: '#0284C7' }
                    : score >= 20
                      ? { zh: '彩虹画师', en: 'Rainbow Painter', col: '#047857', bg: '#D1FAE5', bd: '#10B981', lip: '#059669' }
                      : { zh: '星辰学徒', en: 'Star Apprentice', col: '#475569', bg: '#F1F5F9', bd: '#94A3B8', lip: '#64748B' };

        // ===== Left Panel: Grand Rank Crest + 3 BIG Stat Rows + Clean Blueprint Bar =====
        const lx = MENU_X + 28;
        const ly = MENU_Y + 86;
        const lw = 396;
        const lh = 524;
        this._drawStorybookTray(g, lx, ly, lw, lh, 26, '#F5F2FE', '#C9BFE8');

        // Grand Rank Crest Card
        g.drawPath(lx + 18, ly + 22, roundRectPath(lw - 36, 92, 22), { fillStyle: rank.lip }, { strokeStyle: ink, lineWidth: 2.3 });
        g.drawPath(lx + 18, ly + 17, roundRectPath(lw - 36, 92, 22), { fillStyle: rank.bg }, { strokeStyle: ink, lineWidth: 2.3 });
        g.drawCircle(lx + 68, ly + 63, 28, '#FFFFFF', ink, 2.2);
        UiIcons.drawCrown(g, lx + 68, ly + 63, 16, rank.bd, ink);
        VfxDraw.drawText(g, isEn ? rank.en : rank.zh, lx + lw * 0.5 + 24, ly + 48, 'bold 26px PingFang SC', rank.col, 'transparent', 0);

        // 3 BIG Spacious Stat Rows (Zero cramped 2x2 boxes!)
        const kpis = [
            { label: isEn ? 'Stars' : '总星数', val: `${prog.totalStars}`, col: '#D97706', bg: '#FEF9C3', lip: '#E5B23E', icon: 'star' },
            { label: isEn ? 'Crowns' : '精墨皇冠', val: `${prog.totalCrowns}`, col: '#B45309', bg: '#FEF3C7', lip: '#D97706', icon: 'crown' },
            { label: isEn ? 'Best Endless' : '无尽最高', val: `∞${bestEndless}`, col: '#0369A1', bg: '#E0F2FE', lip: '#0EA5E9', icon: 'portal' },
        ];
        for (let i = 0; i < kpis.length; i++) {
            const ky = ly + 128 + i * 94;
            const kw = lw - 36;
            const kh = 78;
            g.drawPath(lx + 18, ky + 4, roundRectPath(kw, kh, 20), { fillStyle: kpis[i].lip }, { strokeStyle: ink, lineWidth: 2.0 });
            g.drawPath(lx + 18, ky, roundRectPath(kw, kh, 20), { fillStyle: '#FFFDF9' }, { strokeStyle: ink, lineWidth: 2.0 });
            const icx = lx + 58;
            const icy = ky + kh * 0.5;
            g.drawCircle(icx, icy, 24, kpis[i].bg, ink, 1.8);
            if (kpis[i].icon === 'star') UiIcons.drawStar(g, icx, icy, 13, true, ink, '#FACC15');
            else if (kpis[i].icon === 'crown') UiIcons.drawCrown(g, icx, icy, 12, '#F59E0B', ink);
            else UiIcons.drawPortalIcon(g, icx, icy, 12.2, '#0284C7');
            VfxDraw.drawText(g, kpis[i].label, lx + 100, icy - 10, 'bold 19px PingFang SC', '#5B527A', 'transparent', 0, 'left');
            VfxDraw.drawText(g, kpis[i].val, lx + 18 + kw - 24, icy - 14, 'bold 28px PingFang SC', kpis[i].col, 'transparent', 0, 'right');
        }

        // Bottom Compact Blueprint Action Row
        VfxDraw.drawText(
            g,
            isEn ? `Saved Paths (${blueprintCount})` : `画法收藏 · ${blueprintCount} 关`,
            lx + lw * 0.5,
            ly + lh - 96,
            'bold 16px PingFang SC',
            '#6E648F',
            'transparent',
            0
        );
        const by = ly + lh - 62;
        const bw = (lw - 32 - 16) / 3;
        const hasBest = Boolean(this._meta.bestBlueprints[this._getCurrentStageKey()]);
        this._drawTactilePillBtn(g, { x: lx + 16, y: by, w: bw, h: 46, r: 23, variant: hasBest ? 'primary' : 'locked', spring: this._ui.getSpring('rec_replay_best') });
        VfxDraw.drawText(g, isEn ? 'Replay' : '回放', lx + 16 + bw * 0.5, by + 13, 'bold 16.5px PingFang SC', hasBest ? '#FFFFFF' : '#94A3B8', 'transparent', 0);

        this._drawTactilePillBtn(g, { x: lx + 16 + bw + 8, y: by, w: bw, h: 46, r: 23, variant: 'indigo', spring: this._ui.getSpring('rec_copy_bp') });
        VfxDraw.drawText(g, isEn ? 'Copy' : '复制', lx + 16 + bw + 8 + bw * 0.5, by + 13, 'bold 16.5px PingFang SC', '#FFFFFF', 'transparent', 0);

        this._drawTactilePillBtn(g, { x: lx + 16 + (bw + 8) * 2, y: by, w: bw, h: 46, r: 23, variant: 'gold', spring: this._ui.getSpring('rec_import_bp') });
        VfxDraw.drawText(g, isEn ? 'Import' : '导入', lx + 16 + (bw + 8) * 2 + bw * 0.5, by + 13, 'bold 16.5px PingFang SC', '#FFFFFF', 'transparent', 0);

        // ===== Right Panel: Clean 2-Option Sub-Switch (Awards 6-per-page | Daily Records) =====
        const rx = lx + lw + 20;
        const rw = MENU_W - 56 - lw - 20;
        this._drawStorybookTray(g, rx, ly, rw, lh, 26, '#FFFDF8', '#C9BFE8');

        const achEarnedN = this._meta.unlockedAchievements.size;
        const achTotN = ORBIT_ACHIEVEMENTS.length;
        const subW = (rw - 44 - 14) * 0.5;
        const isAchSub = this._recordsSubTab === 'awards';

        const subAchBtn = this._drawTactilePillBtn(g, {
            x: rx + 22,
            y: ly + 18,
            w: subW,
            h: 50,
            r: 25,
            variant: isAchSub ? 'gold' : 'secondary',
            spring: this._ui.getSpring('rec_sub_ach'),
        });
        VfxDraw.drawText(
            g,
            isEn ? `Awards  ${achEarnedN}/${achTotN}` : `成就勋章  ${achEarnedN}/${achTotN}`,
            subAchBtn.cx,
            subAchBtn.cy - 10,
            'bold 18.5px PingFang SC',
            isAchSub ? '#FFFFFF' : '#5B527A',
            'transparent',
            0
        );

        const subDailyBtn = this._drawTactilePillBtn(g, {
            x: rx + 22 + subW + 14,
            y: ly + 18,
            w: subW,
            h: 50,
            r: 25,
            variant: !isAchSub ? 'indigo' : 'secondary',
            spring: this._ui.getSpring('rec_sub_daily'),
        });
        VfxDraw.drawText(
            g,
            isEn ? 'Daily Records' : '每日记录',
            subDailyBtn.cx,
            subDailyBtn.cy - 10,
            'bold 18.5px PingFang SC',
            !isAchSub ? '#FFFFFF' : '#5B527A',
            'transparent',
            0
        );

        if (isAchSub) {
            // 2x3 = 6 HUGE Untruncated Achievement Cards per page (Zero "..." truncation!)
            const pageStart = this._awardsPage * 6;
            const cw = (rw - 44 - 16) * 0.5;
            const ch = 112;
            for (let k = 0; k < 6; k++) {
                const a = pageStart + k;
                const ach = ORBIT_ACHIEVEMENTS[a];
                if (!ach) break;
                const col = k % 2;
                const row = Math.floor(k / 2);
                const ax = rx + 22 + col * (cw + 16);
                const ay = ly + 86 + row * (ch + 14);
                const earned = this._meta.unlockedAchievements.has(ach.id);
                const lip = earned ? '#E5A93C' : '#CBD5E1';
                const bd = earned ? ink : '#BFC8D7';
                g.drawPath(ax, ay + 4, roundRectPath(cw, ch, 20), { fillStyle: lip }, { strokeStyle: bd, lineWidth: earned ? 2.1 : 1.5 });
                g.drawPath(ax, ay, roundRectPath(cw, ch, 20), { fillStyle: earned ? '#FFFDF5' : '#F4F7FB' }, { strokeStyle: bd, lineWidth: earned ? 2.1 : 1.5 });

                // Big Left Enamel Medallion (r = 26)
                const icx = ax + 42;
                const icy = ay + ch * 0.5;
                g.drawCircle(icx, icy + 2.5, 26, earned ? '#B45309' : '#CBD5E1');
                g.drawCircle(icx, icy, 26, earned ? '#FEF08A' : '#E2E8F0', earned ? ink : '#94A3B8', 2.0);
                g.drawCircle(icx, icy, 20, earned ? '#FFFBEB' : '#EDF2F7', earned ? ach.accent : '#CBD5E1', 1.4);
                if (earned) {
                    if (ach.icon === 'crown') UiIcons.drawCrown(g, icx, icy, 12, '#F59E0B', ink);
                    else if (ach.icon === 'portal') UiIcons.drawPortalIcon(g, icx, icy, 12.2, ach.accent);
                    else if (ach.icon === 'bounce') UiIcons.drawBounceBrush(g, icx, icy, 12, ach.accent);
                    else if (ach.icon === 'boost') UiIcons.drawBoostBrush(g, icx, icy, 12, ach.accent);
                    else if (ach.icon === 'sun') this._drawSunEmblem(g, icx, icy, 10.5, false);
                    else UiIcons.drawStar(g, icx, icy, 12.2, true, ink, '#FACC15');
                } else {
                    this._drawMiniPadlockIcon(g, icx, icy, 8.6, '#94A3B8');
                }

                // Big Title + Clean 2-Line Untruncated Condition Text!
                const tx = ax + 82;
                const titleStr = isEn ? ach.nameEn : ach.nameZh;
                const descStr = isEn ? ach.descEn : ach.descZh;
                VfxDraw.drawText(g, titleStr, tx, ay + 18, 'bold 19px PingFang SC', earned ? '#3B2D63' : '#64748B', 'transparent', 0, 'left');
                const maxLine = isEn ? 23 : 11;
                if (descStr.length <= maxLine) {
                    VfxDraw.drawText(g, descStr, tx, ay + 54, '600 15px PingFang SC', earned ? '#5B527A' : '#94A3B8', 'transparent', 0, 'left');
                } else {
                    let cut = maxLine;
                    if (isEn) {
                        const spIdx = descStr.lastIndexOf(' ', maxLine);
                        if (spIdx > 10) cut = spIdx;
                    }
                    VfxDraw.drawText(g, descStr.slice(0, cut).trim(), tx, ay + 48, '600 14.5px PingFang SC', earned ? '#5B527A' : '#94A3B8', 'transparent', 0, 'left');
                    VfxDraw.drawText(g, descStr.slice(cut).trim(), tx, ay + 71, '600 14.5px PingFang SC', earned ? '#5B527A' : '#94A3B8', 'transparent', 0, 'left');
                }
            }

            // Bottom Clean Page Controls (‹ 1 / 2 ›)
            const pgY = ly + lh - 56;
            const pL = this._drawCeramicCircleBtn(g, { cx: rx + rw * 0.5 - 88, cy: pgY + 20, r: 22, fill: '#FFFDF9', border: ink, borderW: 1.9, spring: this._ui.getSpring('ach_prev') });
            VfxDraw.drawText(g, '‹', pL.cx - 1, pL.cy - 13, 'bold 24px PingFang SC', ink, 'transparent', 0);
            VfxDraw.drawText(g, `${this._awardsPage + 1} / 2`, rx + rw * 0.5, pgY + 10, 'bold 18px PingFang SC', '#5B4E84', 'transparent', 0);
            const pR = this._drawCeramicCircleBtn(g, { cx: rx + rw * 0.5 + 88, cy: pgY + 20, r: 22, fill: '#FFFDF9', border: ink, borderW: 1.9, spring: this._ui.getSpring('ach_next') });
            VfxDraw.drawText(g, '›', pR.cx + 1, pR.cy - 13, 'bold 24px PingFang SC', ink, 'transparent', 0);
        } else {
            // Clean Spacious Daily Challenge Podium List
            const hist = this._meta.dailyHistory.slice(0, 5);
            if (hist.length === 0) {
                this._drawStorybookTray(g, rx + 42, ly + 148, rw - 84, 196, 24, '#F6F3FE', '#D4CCEE');
                UiIcons.drawCrown(g, rx + rw * 0.5, ly + 208, 22, '#F59E0B', ink);
                VfxDraw.drawText(
                    g,
                    isEn ? 'Clear Daily Challenge to appear here' : '完成右上角「每日挑战」即可上榜',
                    rx + rw * 0.5,
                    ly + 258,
                    'bold 20px PingFang SC',
                    '#4E4760',
                    'transparent',
                    0
                );
            } else {
                for (let i = 0; i < hist.length; i++) {
                    const rec = hist[i];
                    const ry = ly + 94 + i * 78;
                    const isTop = i === 0;
                    const medalFill = i === 0 ? '#FACC15' : i === 1 ? '#CBD5E1' : i === 2 ? '#FDBA74' : '#E9E4F7';
                    g.drawPath(rx + 24, ry + 4, roundRectPath(rw - 48, 64, 20), { fillStyle: isTop ? '#E5B23E' : '#D5CEEB' });
                    g.drawPath(rx + 24, ry, roundRectPath(rw - 48, 64, 20), { fillStyle: isTop ? '#FFFBEB' : '#FFFDF9' }, { strokeStyle: isTop ? ink : '#B8AEDB', lineWidth: isTop ? 2.1 : 1.5 });
                    g.drawCircle(rx + 60, ry + 32, 18, medalFill, ink, 1.8);
                    VfxDraw.drawText(g, `${i + 1}`, rx + 60, ry + 22, 'bold 18px PingFang SC', ink, 'transparent', 0);
                    VfxDraw.drawText(g, rec.dateKey, rx + 162, ry + 22, 'bold 18.5px PingFang SC', '#3B2D63', 'transparent', 0);
                    for (let st = 0; st < 3; st++) {
                        UiIcons.drawStar(g, rx + 286 + st * 28, ry + 32, 11.2, st < rec.stars, ink, '#FACC15');
                    }
                    this._drawCeramicCapsule(g, rx + 388, ry + 16, 86, 32, { fill: '#ECFDF5', border: '#10B981', borderW: 1.5, shadowY: 0 });
                    VfxDraw.drawText(g, `${rec.inkUsedPct}%墨`, rx + 431, ry + 23, 'bold 16px PingFang SC', '#047857', 'transparent', 0);
                    if (rec.oneStroke) {
                        this._drawCeramicCapsule(g, rx + 486, ry + 16, 94, 32, { fill: '#EDE9FE', border: '#8B5CF6', borderW: 1.5, shadowY: 0 });
                        VfxDraw.drawText(g, isEn ? '1-STR' : '一笔通', rx + 533, ry + 23, 'bold 15.5px PingFang SC', '#6D28D9', 'transparent', 0);
                    }
                }
            }
        }
    }

    /** Workshop Gallery (accessible from Top-Right Quick Menu -> 关卡工坊): Big Airy Drafting Cards! */
    private _drawWorkshopTab(g: Laya.Graphics, isEn: boolean): void {
        const ink = '#4E4760';
        const slots = this._meta.customLevels;

        this._drawStorybookTray(g, MENU_X + 28, MENU_Y + 86, MENU_W - 56, 66, 22, '#EAF4FF', '#A7CBF0');
        this._drawTactilePillBtn(g, {
            x: MENU_X + 36,
            y: MENU_Y + 94,
            w: 210,
            h: 50,
            r: 25,
            variant: 'primary',
            spring: this._ui.getSpring('work_new'),
        });
        VfxDraw.drawText(g, isEn ? '+ New Level' : '+ 新建关卡', MENU_X + 141, MENU_Y + 109, 'bold 18px PingFang SC', '#FFFFFF', 'transparent', 0);

        this._drawTactilePillBtn(g, {
            x: MENU_X + 264,
            y: MENU_Y + 94,
            w: 210,
            h: 50,
            r: 25,
            variant: 'indigo',
            spring: this._ui.getSpring('work_import'),
        });
        VfxDraw.drawText(g, isEn ? 'Import Level' : '导入关卡', MENU_X + 369, MENU_Y + 109, 'bold 18px PingFang SC', '#FFFFFF', 'transparent', 0);

        this._drawCeramicCapsule(g, MENU_X + MENU_W - 154, MENU_Y + 99, 114, 40, {
            fill: '#FFFDF8',
            border: '#93C5FD',
            borderW: 1.6,
            shadowY: 1,
        });
        VfxDraw.drawText(g, `${slots.length} / 12`, MENU_X + MENU_W - 97, MENU_Y + 109, 'bold 18px PingFang SC', '#1E3A8A', 'transparent', 0);

        if (slots.length === 0) {
            const ex = MENU_X + 76;
            const ey = MENU_Y + 174;
            const ew = MENU_W - 152;
            const eh = 408;
            g.drawPath(ex, ey + 5, roundRectPath(ew, eh, 28), { fillStyle: '#93C5FD' }, { strokeStyle: ink, lineWidth: 2.4 });
            g.drawPath(ex, ey, roundRectPath(ew, eh, 28), { fillStyle: '#F0F9FF' }, { strokeStyle: ink, lineWidth: 2.4 });
            VfxDraw.withAlpha(g, 0.22, () => {
                for (let gx = ex + 28; gx < ex + ew - 16; gx += 36) g.drawLine(gx, ey + 10, gx, ey + eh - 10, '#60A5FA', 1);
                for (let gy = ey + 28; gy < ey + eh - 16; gy += 36) g.drawLine(ex + 10, gy, ex + ew - 10, gy, '#60A5FA', 1);
            });
            const illusY = ey + 110;
            this._drawStarSproutBuddy(g, ex + 200, illusY, this._buddyRig, 1.25, 'excited_preview', false);
            g.drawLine(ex + 266, illusY + 14, ex + 402, illusY - 6, '#6366F1', 8.0);
            UiIcons.drawStar(g, ex + 334, illusY - 26, 12.5, true, ink, '#FACC15');
            g.drawLine(ex + 450, illusY + 8, ex + 580, illusY - 2, '#F59E0B', 11.0);
            g.drawPoly(0, 0, [ex + 515, illusY + 4, ex + 500, illusY + 28, ex + 530, illusY + 28], '#CBD5E1', ink, 2.2);
            UiIcons.drawStar(g, ex + 515, illusY - 28, 12.5, true, ink, '#FACC15');
            g.drawCircle(ex + 644, illusY - 6, 21, '#64748B', ink, 2.4);
            g.drawCircle(ex + 762, illusY, 32, '#FFE169', ink, 2.6);
            g.drawLine(ex + 716, illusY + 9, ex + 808, illusY - 9, '#FDE68A', 5.0);
            g.drawCircle(ex + 753, illusY - 2, 3.6, ink);
            g.drawCircle(ex + 771, illusY - 2, 3.6, ink);
            UiIcons.drawCrown(g, ex + 762, illusY - 42, 13, '#F59E0B', ink);

            VfxDraw.drawText(g, isEn ? 'Build Your Own Stage' : '自制你的物理关卡', W * 0.5, ey + 186, 'bold 28px PingFang SC', '#1E3A8A', 'transparent', 0);
            VfxDraw.drawText(
                g,
                isEn ? 'Place parts, test-play & share with friends' : '摆放机关并试玩通关，即可保存分享',
                W * 0.5,
                ey + 232,
                '600 18px PingFang SC',
                '#475569',
                'transparent',
                0
            );
            const ctaBtn = this._drawTactilePillBtn(g, {
                x: W * 0.5 - 126,
                y: ey + 292,
                w: 252,
                h: 54,
                r: 27,
                variant: 'primary',
                spring: this._ui.getSpring('work_new'),
            });
            VfxDraw.drawText(g, isEn ? '+ Start Building' : '+ 开始创作', ctaBtn.cx, ctaBtn.cy - 10, 'bold 20px PingFang SC', '#FFFFFF', 'transparent', 0);
            return;
        }

        this._drawStorybookTray(g, MENU_X + 28, MENU_Y + 158, MENU_W - 56, MENU_H - 180, 22, '#F4F1FE', '#C9BFE8');
        for (let i = 0; i < Math.min(12, slots.length); i++) {
            const slot = slots[i];
            const col = i % 3;
            const row = Math.floor(i / 3);
            const cw = 336;
            const ch = 98;
            const cx = MENU_X + 34 + col * (cw + 22);
            const cy = MENU_Y + 168 + row * (ch + 12);
            const lip = slot.verified ? '#10B981' : '#94A3B8';
            g.drawPath(cx, cy + 4, roundRectPath(cw, ch, 20), { fillStyle: lip }, { strokeStyle: ink, lineWidth: 2.0 });
            g.drawPath(cx, cy, roundRectPath(cw, ch, 20), { fillStyle: '#FFFDF9' }, { strokeStyle: ink, lineWidth: 2.0 });
            g.drawPath(cx + 2, cy + 2, roundRectPath(cw - 4, 42, 17), { fillStyle: slot.verified ? '#ECFDF5' : '#EFF6FF' });
            VfxDraw.drawText(g, slot.name.slice(0, 10), cx + 114, cy + 12, 'bold 17.5px PingFang SC', '#3B2D63', 'transparent', 0);
            this._drawCeramicCapsule(g, cx + cw - 96, cy + 9, 84, 28, { fill: slot.verified ? '#10B981' : '#F59E0B', border: ink, borderW: 1.4, shadowY: 0 });
            VfxDraw.drawText(g, slot.verified ? (isEn ? 'OK ✓' : '已验证') : isEn ? 'Draft' : '待试玩', cx + cw - 54, cy + 15, 'bold 13.5px PingFang SC', '#FFFFFF', 'transparent', 0);

            this._drawTactilePillBtn(g, { x: cx + 10, y: cy + 52, w: 76, h: 38, r: 19, variant: 'primary', spring: this._ui.getSpring(`work_play_${i}`) });
            VfxDraw.drawText(g, isEn ? 'Play' : '游玩', cx + 48, cy + 62, 'bold 15px PingFang SC', '#FFFFFF', 'transparent', 0);
            this._drawTactilePillBtn(g, { x: cx + 94, y: cy + 52, w: 76, h: 38, r: 19, variant: 'indigo', spring: this._ui.getSpring(`work_edit_${i}`) });
            VfxDraw.drawText(g, isEn ? 'Edit' : '编辑', cx + 132, cy + 62, 'bold 15px PingFang SC', '#FFFFFF', 'transparent', 0);
            this._drawTactilePillBtn(g, { x: cx + 178, y: cy + 52, w: 76, h: 38, r: 19, variant: 'gold', spring: this._ui.getSpring(`work_copy_${i}`) });
            VfxDraw.drawText(g, isEn ? 'Code' : '分享', cx + 216, cy + 62, 'bold 15px PingFang SC', '#FFFFFF', 'transparent', 0);
            this._drawTactilePillBtn(g, { x: cx + 262, y: cy + 52, w: 64, h: 38, r: 19, variant: 'danger', spring: this._ui.getSpring(`work_del_${i}`) });
            VfxDraw.drawText(g, isEn ? 'Del' : '删', cx + 294, cy + 62, 'bold 15px PingFang SC', '#BE123C', 'transparent', 0);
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
        const ink = '#4E4760';
        this._drawStorybookModalShell(g, STORY_X, STORY_Y, STORY_W, STORY_H, 52);

        // Storybook Ribbon Header perched flush at top of card
        const L = this._L();
        const headerText = isGrandFinale
            ? L.storyGrandFinaleHeader
            : isEpilogue
              ? L.storyRelicHeader(ch.relicName)
              : ch.name;
        const hdrW = isGrandFinale ? 404 : isEpilogue ? 336 : 292;
        g.drawPath(W * 0.5 - hdrW * 0.5, STORY_Y - 19, roundRectPath(hdrW, 48, 24), { fillStyle: isEpilogue ? '#D97706' : '#A69BD6' }, { strokeStyle: ink, lineWidth: 2.4 });
        g.drawPath(W * 0.5 - hdrW * 0.5, STORY_Y - 24, roundRectPath(hdrW, 48, 24), { fillStyle: isEpilogue ? '#FEF3C7' : '#FFFDF8' }, { strokeStyle: ink, lineWidth: 2.4 });
        VfxDraw.drawText(
            g,
            headerText,
            W * 0.5,
            STORY_Y - 10,
            'bold 19.5px PingFang SC',
            isEpilogue ? '#B45309' : ch.accent,
            'transparent',
            0
        );

        // Centered Enlarged Live Animated 星云小云团 Portrait Medallion
        const medY = STORY_Y + 124;
        const bob = Math.sin(this._time * 3.1) * 4.5;
        VfxDraw.withAlpha(g, 0.2, () => {
            g.drawCircle(W * 0.5, medY, 72, accent);
        });
        g.drawCircle(W * 0.5, medY, 58, '#FFFFFF', ink, 2.6);
        // Sparkling constellation accents around medallion
        const starPts = [
            { dx: -98, dy: -24, r: 9.5 },
            { dx: 100, dy: -18, r: 10.5 },
            { dx: -84, dy: 30, r: 7.2 },
            { dx: 86, dy: 28, r: 8.0 },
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
            1.54,
            isEpilogue ? 'victory' : 'excited_preview',
            false
        );

        // Sightline / Mastery Sub-Ribbon + Spacious Recessed Narrative Tray
        const subY = STORY_Y + 196;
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
        const subW = isGrandFinale ? 440 : isEpilogue ? 340 : 410;
        this._drawStorybookTray(g, W * 0.5 - subW * 0.5, subY, subW, 40, 20, '#F4F1FE', '#C9BFE8');
        VfxDraw.drawText(
            g,
            subText,
            W * 0.5,
            subY + 11,
            'bold 16.5px PingFang SC',
            isEpilogue ? '#B45309' : ink,
            'transparent',
            0
        );

        // Spacious recessed cream-lavender narrative box for comfortable phone reading
        this._drawStorybookTray(g, STORY_X + 36, STORY_Y + 250, STORY_W - 72, 138, 22, '#F8F6FF', '#D4CCEE');
        const lines = isEpilogue ? ch.epilogueLines : ch.prologueLines;
        VfxDraw.drawText(g, lines[0], W * 0.5, STORY_Y + 280, 'bold 21px PingFang SC', ink, 'transparent', 0);
        VfxDraw.drawText(g, lines[1], W * 0.5, STORY_Y + 328, 'bold 18.5px PingFang SC', '#575072', 'transparent', 0);

        // Tactile 3D Storybook Primary CTA Button
        const btnLabel = isGrandFinale ? L.storyBtnEndless : isEpilogue ? L.storyBtnNext : L.storyBtnStart;
        const btn = this._drawTactilePillBtn(g, {
            x: STORY_BTN_X,
            y: STORY_BTN_Y,
            w: STORY_BTN_W,
            h: STORY_BTN_H,
            r: STORY_BTN_H * 0.5,
            variant: isEpilogue ? 'gold' : 'primary',
            spring: this._ui.getSpring('story_continue'),
        });
        UiIcons.drawPlay(g, btn.cx - 72, btn.cy, 14.5 * btn.scale, '#FFFFFF', isEpilogue ? '#92400E' : '#047857');
        VfxDraw.drawText(
            g,
            btnLabel,
            btn.cx + 14,
            btn.cy - 11.5,
            'bold 21px PingFang SC',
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

        // Unified Tactile 3D Storybook Result Card Shell (matches our 5-Tab Menu craft!)
        const ink = '#4E4760';
        this._drawStorybookModalShell(g, RES_X, RES_Y, RES_W, RES_H, 58);

        const L = this._L();
        const stageLabel = this._getStageLabel();
        if (win) {
            // Soft sunlit rays behind the giant 3-Star showcase
            const rayCx = W * 0.5;
            const rayCy = 238;
            const rayRot = this._time * 0.24;
            VfxDraw.withAlpha(g, 0.16, () => {
                for (let ri = 0; ri < 10; ri++) {
                    const a0 = rayRot + (ri * Math.PI * 2) / 10;
                    const a1 = a0 + 0.16;
                    g.drawPoly(0, 0, [rayCx, rayCy, rayCx + Math.cos(a0) * 136, rayCy + Math.sin(a0) * 80, rayCx + Math.cos(a1) * 136, rayCy + Math.sin(a1) * 80], '#FDE047');
                }
            });

            // Celebratory Storybook Ribbon Header perched cleanly at top of card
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
            const hdrW = isFinalCampaign || isChapterBossClear ? 348 : goldHeader ? 296 : 262;
            g.drawPath(W * 0.5 - hdrW * 0.5, RES_Y - 17, roundRectPath(hdrW, 46, 23), { fillStyle: goldHeader ? '#D97706' : '#059669' }, { strokeStyle: ink, lineWidth: 2.4 });
            g.drawPath(W * 0.5 - hdrW * 0.5, RES_Y - 22, roundRectPath(hdrW, 46, 23), { fillStyle: goldHeader ? '#FEF9C3' : '#ECFDF5' }, { strokeStyle: ink, lineWidth: 2.4 });
            VfxDraw.drawText(
                g,
                hdrText,
                W * 0.5,
                RES_Y - 9,
                'bold 19px PingFang SC',
                goldHeader ? '#B45309' : '#047857',
                'transparent',
                0
            );

            // Top-left offline Copy Blueprint Code pill tucked neatly inside sky header (+ Return to Workshop when testing)
            this._drawTactilePillBtn(g, {
                x: RES_X + 20,
                y: RES_Y + 18,
                w: 120,
                h: 38,
                r: 19,
                variant: 'secondary',
                spring: this._ui.getSpring('res_copy_bp'),
            });
            VfxDraw.drawText(
                g,
                this._meta.settings.language === 'en' ? 'Copy Path' : '复制画法',
                RES_X + 80,
                RES_Y + 29,
                'bold 15px PingFang SC',
                '#4338CA',
                'transparent',
                0
            );
            if (this._workshopTesting) {
                this._drawTactilePillBtn(g, {
                    x: RES_X + 20,
                    y: RES_Y + 66,
                    w: 120,
                    h: 36,
                    r: 18,
                    variant: 'primary',
                    spring: this._ui.getSpring('res_ws_edit'),
                });
                VfxDraw.drawText(
                    g,
                    this._meta.settings.language === 'en' ? 'Edit Level' : '返回工坊',
                    RES_X + 80,
                    RES_Y + 76,
                    'bold 14.5px PingFang SC',
                    '#FFFFFF',
                    'transparent',
                    0
                );
            }

            // Ceramic Wax-Seal Style Grade Stamp (S+ / S / A / B) stamped at top-right of card!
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
                const stampX = RES_X + RES_W - 64;
                const stampY = RES_Y + 114;
                this._drawWaxSealGrade(g, stampX, stampY, grade, easeOutBack(tStamp) * 1.24);
                if (tStamp >= 0.9 && (grade.grade === 'S+' || grade.grade === 'S')) {
                    for (let sk = 0; sk < 2; sk++) {
                        const sa = this._time * 2.6 + sk * Math.PI;
                        this._drawStarburst4(g, stampX + Math.cos(sa) * 38, stampY + Math.sin(sa) * 38, 5.6, 1.8, '#FACC15', this._time * 4 + sk);
                    }
                }
            }

            // Sequential Animated 3 Giant Mobile-Hero PNG Stars
            const thresholds = [0.22, 0.52, 0.82];
            for (let i = 0; i < 3; i++) {
                const sx = W * 0.5 + (i - 1) * 106;
                const sy = 238 - (i === 1 ? 18 : 0);
                const isEarned = i < earned;
                const tStar = Math.max(0, Math.min(1, (this._resultAnim - thresholds[i]) * 4));
                const sc = isEarned ? (tStar > 0 ? easeOutBack(tStar) : 0.35) : 0.9;
                UiIcons.drawStar(g, sx, sy, 40 * sc, isEarned && tStar > 0, CERAMIC_INK, '#FDE047');
            }

            // Recessed Storybook Stat Tray: Stage | Active Brush + Ink% + PAR Crown | Flight Time
            const countT = easeOutCubic(Math.min(1, this._resultAnim * 1.15));
            const inkPct = Math.round((this._model.getRemainingInk() / Math.max(1, this._model.spec.inkBudget)) * 100 * countT);
            const parTargetPct = Math.round(this._model.getParInkRatio() * 100);
            const rowY = 330;
            this._drawStorybookTray(g, RES_X + 34, rowY - 27, RES_W - 68, 54, 27, '#F4F1FE', '#CEC5EC');
            if (isDaily) {
                this._drawSunEmblem(g, W * 0.5 - 196, rowY, 12, true);
                VfxDraw.drawText(g, L.modeDaily, W * 0.5 - 144, rowY - 12, 'bold 21px PingFang SC', '#059669', 'transparent', 0);
            } else {
                VfxDraw.drawText(
                    g,
                    stageLabel,
                    W * 0.5 - 168,
                    rowY - 13,
                    'bold 24px PingFang SC',
                    isEndless ? '#6D28D9' : CERAMIC_INK,
                    'transparent',
                    0
                );
            }
            this._drawActiveBrushIcon(g, W * 0.5 - 68, rowY, 16);
            VfxDraw.drawText(
                g,
                `${inkPct}%`,
                W * 0.5 - 14,
                rowY - 13.5,
                'bold 25px PingFang SC',
                parWon ? '#D97706' : CERAMIC_INK,
                'transparent',
                0
            );
            if (parWon) {
                const tPar = Math.max(0, Math.min(1, (this._resultAnim - 1.04) * 4.2));
                if (tPar > 0) {
                    const crownSc = easeOutBack(tPar);
                    UiIcons.drawCrown(g, W * 0.5 + 48, rowY, 17.5 * crownSc, '#F59E0B', CERAMIC_INK);
                } else if (!UiIcons.drawIcon(g, 'crown', W * 0.5 + 48, rowY, 17 * 2.2, 0.22, 0, '#64748B')) {
                    VfxDraw.withAlpha(g, 0.22, () => {
                        UiIcons.drawCrown(g, W * 0.5 + 48, rowY, 16, '#94A3B8', CERAMIC_INK);
                    });
                }
            } else {
                if (!UiIcons.drawIcon(g, 'crown', W * 0.5 + 36, rowY - 1, 15 * 2.2, 0.28, 0, '#64748B')) {
                    VfxDraw.withAlpha(g, 0.28, () => {
                        UiIcons.drawCrown(g, W * 0.5 + 36, rowY - 1, 14, '#94A3B8', CERAMIC_INK);
                    });
                }
                VfxDraw.drawText(g, `≥${parTargetPct}%`, W * 0.5 + 80, rowY - 8.5, 'bold 15.5px PingFang SC', CERAMIC_MUTED, 'transparent', 0);
            }
            // Flight duration pill on right (smooth count-up!)
            const flightSec = Math.max(0.1, this._runFlightTime * countT).toFixed(1);
            VfxDraw.withAlpha(g, 0.5, () => {
                g.drawLine(W * 0.5 + 116, rowY - 13, W * 0.5 + 116, rowY + 13, CERAMIC_BORDER, 1.6);
            });
            VfxDraw.drawText(g, `${flightSec}s`, W * 0.5 + 172, rowY - 11.5, 'bold 21px PingFang SC', CERAMIC_MUTED, 'transparent', 0);

            // Earned Style / Offline Mastery Badges Row (up to 3 crisp colorful mini capsules!)
            const badges: { label: string; fill: string; border: string; col: string }[] = [];
            const isEnCard = this._meta.settings.language === 'en';
            const eff = this._lastVictoryEfficiency;
            if (eff && eff.oneStroke) {
                badges.push({
                    label: isEnCard ? '1-STROKE' : '一笔大师',
                    fill: '#FEF3C7',
                    border: '#F59E0B',
                    col: '#B45309',
                });
            }
            if (this._model.isPurePhysicsClear() && this._model.strokes.length > 0) {
                badges.push({
                    label: isEnCard ? 'PURE PHYSICS' : '纯物理巧解',
                    fill: '#EEF2FF',
                    border: '#6366F1',
                    col: '#4338CA',
                });
            }
            if (eff && eff.newBestInk && eff.inkUsedPct > 0) {
                badges.push({
                    label: isEnCard ? `BEST ${eff.inkUsedPct}% INK` : `新省墨 ${eff.inkUsedPct}%`,
                    fill: '#ECFDF5',
                    border: '#10B981',
                    col: '#047857',
                });
            }
            if (this._isNewEndlessBest) {
                badges.push({ label: L.badgeNewBest, fill: '#FEF08A', border: CERAMIC_GOLD, col: '#B45309' });
            }
            if (this._model.strokes.length === 0) {
                badges.push({ label: L.badgeZeroInk, fill: '#ECFDF5', border: CERAMIC_MINT, col: '#047857' });
            }
            if (eff && badges.length < 3) {
                badges.push({
                    label: isEnCard ? `TOP ${Math.max(1, 100 - eff.percentile)}%` : `超越 ${eff.percentile}% 路线`,
                    fill: '#EEF2FF',
                    border: '#818CF8',
                    col: '#4338CA',
                });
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
                const bw = 148;
                const gap = 14;
                const totalW = shownBadges.length * bw + (shownBadges.length - 1) * gap;
                let bx0 = W * 0.5 - totalW * 0.5;
                const by = 374;
                for (const bg of shownBadges) {
                    this._drawCeramicCapsule(g, bx0, by, bw, 36, {
                        fill: bg.fill,
                        alpha: 0.96,
                        border: bg.border,
                        borderW: 1.7,
                        shadowY: 1.8,
                    });
                    VfxDraw.drawText(g, bg.label, bx0 + bw * 0.5, by + 9.5, 'bold 15px PingFang SC', bg.col, 'transparent', 0);
                    bx0 += bw + gap;
                }
            }

            // 1 Primary Emerald CTA + Optional Highlight Replay + 2 Calm Secondary Ceramic!
            const hasReplay = this._replayLen >= 4;
            const winPriX = hasReplay ? RES_PRI_X : W * 0.5 - 140;
            const winReplayX = RES_SEC_X;
            const winSecX = hasReplay ? RES_TER_X : W * 0.5 + 20;
            const winGridX = hasReplay ? RES_GRID_X : W * 0.5 + 148;
            const nextLabel = isFinalCampaign ? L.btnFinale : isChapterBossClear ? L.btnEpilogue : isDaily ? L.btnEnterEndless : L.btnNext;

            const primaryBtn = this._drawCeramicCircleBtn(g, {
                cx: winPriX,
                cy: RES_BTN_Y,
                r: RES_PRI_R,
                fill: '#10B981',
                alpha: 0.98,
                border: ink,
                borderW: 2.8,
                primary: true,
                lipColor: '#047857',
                breathe: 0,
                spring: this._ui.getSpring('res_primary'),
            });
            UiIcons.drawPlay(g, primaryBtn.cx + 3, primaryBtn.cy, 28 * primaryBtn.scale, '#FFFFFF', '#047857');
            VfxDraw.drawText(g, nextLabel, winPriX, RES_BTN_Y + 60, 'bold 17px PingFang SC', '#047857', 'transparent', 0);

            if (hasReplay) {
                const repBtn = this._drawCeramicCircleBtn(g, {
                    cx: winReplayX,
                    cy: RES_BTN_Y,
                    r: RES_SEC_R,
                    fill: '#EEF2FF',
                    border: '#818CF8',
                    borderW: 2.2,
                    spring: this._ui.getSpring('res_replay'),
                });
                UiIcons.drawPlay(g, repBtn.cx + 2, repBtn.cy, 19.5 * repBtn.scale, '#6366F1', '#4338CA');
                VfxDraw.drawText(g, isEnCard ? 'Replay' : '回放高光', winReplayX, RES_BTN_Y + 47, 'bold 16px PingFang SC', '#4338CA', 'transparent', 0);
            }

            const secBtn = this._drawCeramicCircleBtn(g, {
                cx: winSecX,
                cy: RES_BTN_Y,
                r: RES_SEC_R,
                fill: '#FFFDF9',
                border: CERAMIC_BORDER,
                borderW: 2.0,
                spring: this._ui.getSpring('res_secondary'),
            });
            UiIcons.drawReset(g, secBtn.cx, secBtn.cy, 21 * secBtn.scale, CERAMIC_INK);
            VfxDraw.drawText(g, L.btnReplay, winSecX, RES_BTN_Y + 47, 'bold 16px PingFang SC', CERAMIC_MUTED, 'transparent', 0);

            const gridResBtn = this._drawCeramicCircleBtn(g, {
                cx: winGridX,
                cy: RES_BTN_Y,
                r: RES_GRID_R,
                borderW: 2.0,
                spring: this._ui.getSpring('res_grid'),
            });
            UiIcons.drawGrid(g, gridResBtn.cx, gridResBtn.cy, 21 * gridResBtn.scale, CERAMIC_INK);
            VfxDraw.drawText(
                g,
                isEndless ? L.btnSaveMenu : L.btnLevels,
                winGridX,
                RES_BTN_Y + 47,
                'bold 16px PingFang SC',
                CERAMIC_MUTED,
                'transparent',
                0
            );
        } else {
            // Contextual Fail Storybook Ribbon + Centered Buddy Illustration + Smart Coaching Tray!
            const isCrystalFail = this._lastCrashReason !== 'bounds';
            const isEnFail = this._meta.settings.language === 'en';
            const failTitle = this._lastRunOverspeed
                ? isEnFail ? 'Skimmed Goal Too Fast!' : '入轨太快擦边飞过啦!'
                : isCrystalFail
                  ? L.failTitleCrystal
                  : L.failTitleBounds;
            const failW = isEnFail ? 320 : 272;
            g.drawPath(W * 0.5 - failW * 0.5, RES_Y - 17, roundRectPath(failW, 46, 23), { fillStyle: '#E11D48' }, { strokeStyle: ink, lineWidth: 2.4 });
            g.drawPath(W * 0.5 - failW * 0.5, RES_Y - 22, roundRectPath(failW, 46, 23), { fillStyle: '#FFF1F2' }, { strokeStyle: ink, lineWidth: 2.4 });
            VfxDraw.drawText(g, failTitle, W * 0.5, RES_Y - 9, 'bold 19px PingFang SC', '#BE123C', 'transparent', 0);

            // Contextual Buddy Avatar Circle (shifts cleanly when optional Traffic Master Reward Strip is active!)
            const adBtns = this._getFailCardAdButtons();
            const hasFailAdStrip = adBtns.showInk || adBtns.showSkip;
            const avY = hasFailAdStrip ? 224 : 250;
            const avR = hasFailAdStrip ? 48 : 58;
            g.drawCircle(W * 0.5, avY, avR, isCrystalFail ? '#FFF1F2' : '#F0F9FF', ink, 2.5);
            if (isCrystalFail) {
                this._drawAmethystCrystalCluster(g, W * 0.5 + (hasFailAdStrip ? 35 : 42), avY + (hasFailAdStrip ? 24 : 30), hasFailAdStrip ? 15 : 18, 0.35, 0.9, false, false);
            } else {
                VfxDraw.withAlpha(g, 0.85, () => {
                    g.drawCircle(W * 0.5 - 28, avY + 26, 14, '#FFFFFF');
                    g.drawCircle(W * 0.5 + 28, avY + 24, 13, '#FFFFFF');
                    g.drawCircle(W * 0.5, avY + 30, 15, '#FFFFFF');
                });
            }
            this._drawStarSproutBuddy(g, W * 0.5, avY + 5, this._buddyRig, hasFailAdStrip ? 1.2 : 1.42, isCrystalFail ? 'dizzy' : 'panic', false);
            if (isCrystalFail) {
                for (let k = 0; k < 2; k++) {
                    const a = this._time * 4.2 + k * Math.PI;
                    this._drawMiniStarPoly(g, W * 0.5 + Math.cos(a) * 22, avY - (hasFailAdStrip ? 32 : 38) + Math.sin(a) * 5, 6.8, this._time * 5, '#FDE047');
                }
            }

            // Stage Tag + Collected Stars Summary + Recessed Context-Aware Coaching Tray
            const picked = this._model.getCollectedStarCount();
            const stageTagY = hasFailAdStrip ? 286 : 326;
            if (isDaily) {
                this._drawSunEmblem(g, W * 0.5 - 88, stageTagY + 12, 11, false);
                VfxDraw.drawText(g, `${L.modeDaily} · ★ ${picked}/3`, W * 0.5 + 12, stageTagY, 'bold 22px PingFang SC', CERAMIC_CORAL, 'transparent', 0);
            } else {
                VfxDraw.drawText(g, `${stageLabel} · ★ ${picked}/3`, W * 0.5, stageTagY, hasFailAdStrip ? 'bold 22px PingFang SC' : 'bold 24px PingFang SC', CERAMIC_CORAL, 'transparent', 0);
            }
            const isConstrained = Boolean(this._model.getConstraintBadge());
            const coachTip = this._lastRunOverspeed
                ? isEnFail
                    ? 'Shorten Boost strip to slow into orbit'
                    : '缩短加速带，借弧线减速入轨'
                : isConstrained
                  ? isEnFail
                      ? 'Drag any bridge midpoint to sculpt its arc'
                      : '按住桥梁中段可直接拉弯微调'
                  : isCrystalFail
                    ? isEnFail
                        ? 'Bounce over crystals or drag handles to tweak'
                        : '用粉红弹垫越过紫晶，或拉点微调'
                    : isEnFail
                      ? 'Draw a catch bridge below — tap outside to edit'
                      : '在坠落处画桥接住，点空白处微调';
            const coachY = hasFailAdStrip ? 322 : 368;
            const coachH = hasFailAdStrip ? 50 : 56;
            this._drawStorybookTray(g, RES_X + 34, coachY, RES_W - 68, coachH, 18, '#FFF5F7', '#FECDD3');
            VfxDraw.drawText(
                g,
                coachTip,
                W * 0.5,
                coachY + (hasFailAdStrip ? 15 : 17),
                hasFailAdStrip ? 'bold 16.5px PingFang SC' : 'bold 18px PingFang SC',
                '#6E5668',
                'transparent',
                0
            );

            // Optional Traffic Master Rewarded Ad Strip (ONLY rendered when ORBIT_AD_CONFIG.enabled === true!)
            if (hasFailAdStrip) {
                const drawAdPlayBadge = (bx: number, by: number, accent: string): void => {
                    g.drawPath(bx - 12, by - 8.5, roundRectPath(24, 17, 5.5), { fillStyle: '#FFFFFF' }, { strokeStyle: ink, lineWidth: 1.6 });
                    g.drawPoly(0, 0, [bx - 3.0, by - 4.5, bx + 5.0, by, bx - 3.0, by + 4.5], accent);
                };
                if (adBtns.showInk) {
                    const r = adBtns.inkRect;
                    const pill = this._drawTactilePillBtn(g, {
                        x: r.x,
                        y: r.y,
                        w: r.w,
                        h: r.h,
                        r: 20,
                        variant: 'gold',
                        spring: this._ui.getSpring('res_ad_ink'),
                    });
                    drawAdPlayBadge(pill.x + 28, pill.cy, '#D97706');
                    VfxDraw.drawText(g, L.adBonusInkBtn, pill.cx + 12, pill.cy - 9.5, 'bold 16px PingFang SC', '#78350F', 'transparent', 0);
                }
                if (adBtns.showSkip) {
                    const r = adBtns.skipRect;
                    const pill = this._drawTactilePillBtn(g, {
                        x: r.x,
                        y: r.y,
                        w: r.w,
                        h: r.h,
                        r: 20,
                        variant: 'indigo',
                        spring: this._ui.getSpring('res_ad_skip'),
                    });
                    drawAdPlayBadge(pill.x + 28, pill.cy, '#4F46E5');
                    VfxDraw.drawText(g, L.adSkipStageBtn, pill.cx + 12, pill.cy - 9.5, 'bold 16px PingFang SC', '#FFFFFF', 'transparent', 0);
                }
            }

            // 4 Clean Fail Action Buttons — 1 Primary Filled Sky CTA + 3 Calm Secondary Ceramic!
            const primaryBtn = this._drawCeramicCircleBtn(g, {
                cx: RES_PRI_X,
                cy: RES_BTN_Y,
                r: RES_PRI_R,
                fill: '#0EA5E9',
                alpha: 0.98,
                border: ink,
                borderW: 2.8,
                primary: true,
                lipColor: '#0369A1',
                spring: this._ui.getSpring('res_primary'),
            });
            UiIcons.drawReset(g, primaryBtn.cx, primaryBtn.cy, 27 * primaryBtn.scale, '#FFFFFF');
            VfxDraw.drawText(g, L.btnMicroEdit, RES_PRI_X, RES_BTN_Y + 60, 'bold 17px PingFang SC', '#0369A1', 'transparent', 0);

            const canUndoFail = this._model.canUndo();
            const undoBtn = this._drawCeramicCircleBtn(g, {
                cx: RES_SEC_X,
                cy: RES_BTN_Y,
                r: RES_SEC_R,
                fill: '#FFFDF9',
                border: CERAMIC_BORDER,
                borderW: 2.0,
                disabled: !canUndoFail,
                spring: this._ui.getSpring('res_undo'),
            });
            UiIcons.drawUndo(g, undoBtn.cx, undoBtn.cy, 21 * undoBtn.scale, '#6366F1');
            VfxDraw.drawText(g, L.btnUndoKey, RES_SEC_X, RES_BTN_Y + 47, 'bold 16px PingFang SC', CERAMIC_MUTED, 'transparent', 0);

            const clearBtn = this._drawCeramicCircleBtn(g, {
                cx: RES_TER_X,
                cy: RES_BTN_Y,
                r: RES_TER_R,
                fill: '#FFFDF9',
                border: '#FECDD3',
                borderW: 2.0,
                spring: this._ui.getSpring('res_secondary'),
            });
            UiIcons.drawTrash(g, clearBtn.cx, clearBtn.cy, 21 * clearBtn.scale, CERAMIC_CORAL);
            VfxDraw.drawText(g, L.btnClearKey, RES_TER_X, RES_BTN_Y + 47, 'bold 16px PingFang SC', CERAMIC_MUTED, 'transparent', 0);

            const gridResBtn = this._drawCeramicCircleBtn(g, {
                cx: RES_GRID_X,
                cy: RES_BTN_Y,
                r: RES_GRID_R,
                borderW: 2.0,
                spring: this._ui.getSpring('res_grid'),
            });
            UiIcons.drawGrid(g, gridResBtn.cx, gridResBtn.cy, 21 * gridResBtn.scale, CERAMIC_INK);
            VfxDraw.drawText(g, L.btnLevels, RES_GRID_X, RES_BTN_Y + 47, 'bold 16px PingFang SC', CERAMIC_MUTED, 'transparent', 0);
        }

        g.restore();

        if (win) {
            const hasReplay = this._replayLen >= 4;
            const winPriX = hasReplay ? RES_PRI_X : W * 0.5 - 140;
            const winSecX = hasReplay ? RES_TER_X : W * 0.5 + 20;
            const winGridX = hasReplay ? RES_GRID_X : W * 0.5 + 148;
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

    /** Mobile-First 2-Column Tactile Card Grid Settings Modal (48pt+ phone touch cards, crisp >=11pt typography!). */
    private _drawSettingsModal(g: Laya.Graphics): void {
        const L = this._L();
        const s = easeOutBack(Math.min(1, this._settingsAnim));
        this._drawFullBleedDim(g, 0.4 * Math.min(1, this._settingsAnim * 2), '#2E265B');

        g.save();
        g.translate(W * 0.5 * (1 - s), H * 0.5 * (1 - s));
        g.scale(s, s);

        const ink = '#4E4760';
        this._drawStorybookModalShell(g, SET_X, SET_Y, SET_W, SET_H, 74);

        // Centered Title inside Sky Header Band + Tactile Close Button
        VfxDraw.drawText(g, L.settingsTitle, W * 0.5, SET_Y + 25, 'bold 24px PingFang SC', ink, 'transparent', 0);

        const closeBtn = this._drawCeramicCircleBtn(g, {
            cx: SET_CLOSE_X,
            cy: SET_CLOSE_Y,
            r: SET_CLOSE_R,
            fill: '#FFF1F2',
            border: ink,
            borderW: 2.3,
            spring: this._ui.getSpring('set_close'),
        });
        UiIcons.drawClose(g, closeBtn.cx, closeBtn.cy, 13 * closeBtn.scale, '#E11D48');

        // Row 0: Side-by-Side Music (Left) & SFX (Right) Big Audio Cards
        const drawVolCard = (cx: number, label: string, val: number, idPrefix: string, barCol: string) => {
            this._drawStorybookTray(g, cx, SET_ROW0_Y, SET_CARD_W, SET_ROW0_H, 20, '#FFFFFF', '#CFC6EC');
            VfxDraw.drawText(g, label, cx + 22, SET_ROW0_Y + 18, 'bold 20px PingFang SC', ink, 'transparent', 0, 'left');
            VfxDraw.drawText(g, `${Math.round(val * 100)}%`, cx + SET_CARD_W - 22, SET_ROW0_Y + 18, 'bold 20px PingFang SC', barCol, 'transparent', 0, 'right');

            const volCy = SET_ROW0_Y + 78;
            const dnX = cx + 38;
            const upX = cx + SET_CARD_W - 38;
            const dnBtn = this._drawCeramicCircleBtn(g, { cx: dnX, cy: volCy, r: 24, borderW: 2.0, spring: this._ui.getSpring(`${idPrefix}_dn`) });
            VfxDraw.drawText(g, '−', dnBtn.cx, dnBtn.cy - 13.5, 'bold 26px PingFang SC', CERAMIC_INK, 'transparent', 0);
            const upBtn = this._drawCeramicCircleBtn(g, { cx: upX, cy: volCy, r: 24, borderW: 2.0, spring: this._ui.getSpring(`${idPrefix}_up`) });
            VfxDraw.drawText(g, '+', upBtn.cx, upBtn.cy - 13.5, 'bold 26px PingFang SC', CERAMIC_INK, 'transparent', 0);

            const barX = cx + 68;
            const barW = SET_CARD_W - 136;
            g.drawPath(barX, volCy - 8, roundRectPath(barW, 16, 8), { fillStyle: '#EDE9FE' }, { strokeStyle: CERAMIC_BORDER, lineWidth: 1.4 });
            if (val > 0.01) {
                g.drawPath(barX, volCy - 8, roundRectPath(Math.max(14, barW * val), 16, 8), { fillStyle: barCol });
            }
            const knobX = barX + Math.max(8, Math.min(barW - 8, barW * val));
            g.drawCircle(knobX, volCy, 12, '#FFFFFF', barCol, 2.8);
        };
        drawVolCard(SET_L_X, L.settingsBgm, this._meta.settings.bgmVolume, 'set_bgm', '#8B5CF6');
        drawVolCard(SET_R_X, L.settingsSfx, this._meta.settings.sfxVolume, 'set_sfx', '#10B981');

        // Row 1: Side-by-Side QuickShape & Haptics Chunky Switch Cards
        const drawSwitchCard = (cx: number, label: string, isOn: boolean, springId: string) => {
            this._drawStorybookTray(g, cx, SET_ROW1_Y, SET_CARD_W, SET_ROW1_H, 20, '#FFFFFF', '#CFC6EC');
            VfxDraw.drawText(g, label, cx + 22, SET_ROW1_Y + 37, 'bold 20px PingFang SC', ink, 'transparent', 0, 'left');
            const swBtn = this._drawTactilePillBtn(g, {
                x: cx + SET_CARD_W - 146,
                y: SET_ROW1_Y + 22,
                w: 126,
                h: 52,
                r: 26,
                variant: isOn ? 'primary' : 'secondary',
                spring: this._ui.getSpring(springId),
            });
            g.drawCircle(isOn ? swBtn.x + swBtn.w - 26 : swBtn.x + 26, swBtn.cy, 15.5 * swBtn.scale, '#FFFFFF', isOn ? '#047857' : '#94A3B8', 1.8);
            VfxDraw.drawText(
                g,
                isOn ? L.settingsOn : L.settingsOff,
                swBtn.cx + (isOn ? -14 : 14),
                swBtn.cy - 10,
                'bold 18px PingFang SC',
                isOn ? '#FFFFFF' : '#64748B',
                'transparent',
                0
            );
        };
        drawSwitchCard(SET_L_X, L.settingsQuickShape, this._meta.settings.quickShape, 'set_shake');
        drawSwitchCard(SET_R_X, L.settingsHaptics, this._meta.settings.haptics, 'set_haptics');

        // Row 2 Left: Quality Mode (4 Chunky Pills)
        this._drawStorybookTray(g, SET_L_X, SET_ROW2_Y, SET_CARD_W, SET_ROW2_H, 20, '#FFFFFF', '#CFC6EC');
        VfxDraw.drawText(g, L.settingsQuality, SET_L_X + 22, SET_ROW2_Y + 14, 'bold 19px PingFang SC', ink, 'transparent', 0, 'left');
        const qLabels = [L.qualityAuto, L.qualityHigh, L.qualityMedium, L.qualityLow];
        const qBtnW = (SET_CARD_W - 36 - 24) / 4;
        for (let q = 0; q < 4; q++) {
            const qx = SET_L_X + 18 + q * (qBtnW + 8);
            const active = this._meta.settings.quality === QUALITY_ORDER[q];
            const qBtn = this._drawTactilePillBtn(g, {
                x: qx,
                y: SET_ROW2_Y + 50,
                w: qBtnW,
                h: 48,
                r: 18,
                variant: active ? 'indigo' : 'secondary',
                spring: this._ui.getSpring(`set_qual_${q}`),
            });
            VfxDraw.drawText(g, qLabels[q], qBtn.cx, qBtn.cy - 9.5, 'bold 17px PingFang SC', active ? '#FFFFFF' : CERAMIC_MUTED, 'transparent', 0);
        }

        // Row 2 Right: Language (中文 / English)
        this._drawStorybookTray(g, SET_R_X, SET_ROW2_Y, SET_CARD_W, SET_ROW2_H, 20, '#FFFFFF', '#CFC6EC');
        VfxDraw.drawText(g, L.settingsLanguage, SET_R_X + 22, SET_ROW2_Y + 14, 'bold 19px PingFang SC', ink, 'transparent', 0, 'left');
        const isZh = this._meta.settings.language === 'zh';
        const langW = (SET_CARD_W - 36 - 14) * 0.5;
        const zhBtn = this._drawTactilePillBtn(g, {
            x: SET_R_X + 18,
            y: SET_ROW2_Y + 50,
            w: langW,
            h: 48,
            r: 22,
            variant: isZh ? 'gold' : 'secondary',
            spring: this._ui.getSpring('set_lang_zh'),
        });
        VfxDraw.drawText(g, '中文', zhBtn.cx, zhBtn.cy - 10, 'bold 18px PingFang SC', isZh ? '#FFFFFF' : CERAMIC_MUTED, 'transparent', 0);

        const enBtn = this._drawTactilePillBtn(g, {
            x: SET_R_X + 18 + langW + 14,
            y: SET_ROW2_Y + 50,
            w: langW,
            h: 48,
            r: 22,
            variant: !isZh ? 'gold' : 'secondary',
            spring: this._ui.getSpring('set_lang_en'),
        });
        VfxDraw.drawText(g, 'English', enBtn.cx, enBtn.cy - 10, 'bold 18px PingFang SC', !isZh ? '#FFFFFF' : CERAMIC_MUTED, 'transparent', 0);

        // Bottom: 2-Click Confirmed Reset Save Button
        const confirming = this._resetConfirmTimer > 0;
        const rstBtn = confirming
            ? this._drawCeramicRectBtn(g, {
                  x: SET_RESET_X,
                  y: SET_RESET_Y,
                  w: SET_RESET_W,
                  h: SET_RESET_H,
                  r: 28,
                  fill: '#E11D48',
                  border: ink,
                  borderW: 2.4,
                  primary: true,
                  lipColor: '#9F1239',
                  spring: this._ui.getSpring('set_reset'),
              })
            : this._drawTactilePillBtn(g, {
                  x: SET_RESET_X,
                  y: SET_RESET_Y,
                  w: SET_RESET_W,
                  h: SET_RESET_H,
                  r: 28,
                  variant: 'danger',
                  spring: this._ui.getSpring('set_reset'),
              });
        VfxDraw.drawText(
            g,
            confirming ? L.settingsResetConfirm : L.settingsReset,
            rstBtn.cx,
            rstBtn.cy - 10.5,
            'bold 19px PingFang SC',
            confirming ? '#FFFFFF' : '#BE123C',
            'transparent',
            0
        );

        g.restore();
    }
}
