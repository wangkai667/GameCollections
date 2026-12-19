/**
 * 《积木滑出局：Brick Out》 — Commercial v2.0 Pure Data Configuration, Tokens & Sawtooth Blueprints.
 * Strictly zero Laya runtime dependency so Solver, Generator & Model run headlessly in Node tests.
 */

export const DESIGN_W = 720;
export const DESIGN_H = 1280;

/** 9:16 Portrait Safe Layout Bands (Top-right x > 512, y < 108 kept clear for WeChat Mini-Game capsule) */
export const LAYOUT = {
    topHudY: 36,
    topHudH: 74,
    flowBarY: 120,
    flowBarH: 18,
    boardAreaTop: 158,
    boardAreaBottom: 1068,
    boardCenterX: 360,
    boardCenterY: 612,
    maxBoardOuterW: 680,
    maxBoardOuterH: 876,
    gateThickness: 26,
    framePadding: 14,
    dockY: 1100,
    dockH: 114,
} as const;

type ClassicColor = 'RED' | 'BLUE' | 'YELLOW' | 'GREEN';
export type BrickColor = ClassicColor | 'VIOLET' | 'ORANGE' | 'CYAN' | 'PINK' | 'INDIGO';
/** 0 = Top (RED), 1 = Right (BLUE), 2 = Bottom (YELLOW), 3 = Left (GREEN) */
export type BrickDir = 0 | 1 | 2 | 3;
export type GateSide = 'top' | 'right' | 'bottom' | 'left';

export type BrickShapeId =
    | '1x1'
    | '1x2'
    | '2x1'
    | '1x3'
    | '3x1'
    | 'L3_0'
    | 'L3_1'
    | 'L3_2'
    | 'L3_3'
    | '2x2'
    | 'T4_0'
    | 'T4_1'
    | 'T4_2'
    | 'T4_3'
    | 'L4_0'
    | 'L4_1';

export type DifficultyTier = 'EASY' | 'NORMAL' | 'HARD' | 'RELIEF' | 'SUPER_HARD' | 'REWARD';

export type BoardMaskKind =
    | 'RECT'
    | 'ROUNDED'
    | 'COURTYARD'
    | 'ARCHWAY'
    | 'CROSS_PLAZA'
    | 'TWIN_ALCOVE'
    | 'HOURGLASS_HALL'
    | 'OCTAGON_RING'
    | 'HEART'
    | 'CROWN'
    | 'STAR'
    | 'DIAMOND'
    | 'TROPHY'
    | 'SHIELD'
    | 'BUTTERFLY'
    | 'GEM_RING';

/** Bijective 32-bit SplitMix32 seed mixer supporting 1 .. 2,147,483,647 infinite procedural levels with zero float overflow */
export const MAX_INFINITE_LEVEL = 2147483647;

export function deriveLevelSeed32(levelId: number): number {
    let h = Math.max(1, Math.min(MAX_INFINITE_LEVEL, Math.floor(levelId))) | 0;
    h = (h + 0x9e3779b9) | 0;
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return ((h ^ (h >>> 16)) >>> 0) || 0x6d2b79f5;
}

const ONBOARD_CHAPTER_TITLES = ['初识榫卯', '警戒铁柱', '寒晶解冻', '飞钥断链', '鎏金分段', '导轨滑停'] as const;
const INFINITE_CHAPTER_PREFIXES = [
    '星璇', '曜石', '天工', '璇玑', '鎏金', '苍穹', '琉璃', '玄铁',
    '霜晶', '赤羽', '翠微', '琥珀', '紫宸', '凌霄', '万象', '宗师',
] as const;
const INFINITE_CHAPTER_NOUNS = [
    '奇局', '迷阵', '回廊', '星盘', '秘匣', '机关', '重门', '弈境',
    '天枢', '锁链', '长梁', '宝殿', '幻方', '轨阵', '神工', '巅峰',
] as const;

/** Infinite deterministic chapter title generator (Chapters 1..6 iconic onboarding; Chapters 7..∞ procedural combinations) */
export function getProceduralChapterTitle(chapter: number): string {
    const ch = Math.max(1, Math.floor(chapter));
    if (ch <= ONBOARD_CHAPTER_TITLES.length) {
        return ONBOARD_CHAPTER_TITLES[ch - 1];
    }
    const idx = ch - ONBOARD_CHAPTER_TITLES.length - 1;
    const pIdx = idx % INFINITE_CHAPTER_PREFIXES.length;
    const nIdx = (Math.floor(idx / INFINITE_CHAPTER_PREFIXES.length) * 7 + pIdx * 3 + 5) % INFINITE_CHAPTER_NOUNS.length;
    return `${INFINITE_CHAPTER_PREFIXES[pIdx]}${INFINITE_CHAPTER_NOUNS[nIdx]}`;
}

export type GameMode = 'campaign' | 'daily';
export type BoosterKind = 'hint' | 'hammer' | 'sweep';

export interface GridCoord {
    r: number;
    c: number;
}

export interface GateSegmentSpec {
    acceptsAnyColor?: boolean;
    color: BrickColor;
    /** Legacy inclusive [minIdx, maxIdx] range from v1.0 schema */
    range: [number, number];
    /** Exact list of open exit indices along that border (cols for top/bottom, rows for left/right) */
    openCells: number[];
}

export interface LevelGates {
    top: GateSegmentSpec;
    right: GateSegmentSpec;
    bottom: GateSegmentSpec;
    left: GateSegmentSpec;
}

export interface BrickConfig {
    /** Further layers share the footprint and exit direction of the visible piece. */
    layers?: readonly BrickColor[];
    concealed?: boolean;
    id: number;
    color: BrickColor;
    dir: BrickDir;
    shape: BrickShapeId;
    cells: GridCoord[];
    /** Ice layers remaining; decrements by 1 whenever ANY other brick slides out. 0 = unfrozen. */
    iceCount: number;
    /** If non-null, brick is chained by padlock `lockId` until matching `keyForLockId` brick clears. */
    lockId: number | null;
    /** If non-null, clearing this brick launches a brass key to unlock all bricks with `lockId === keyForLockId`. */
    keyForLockId: number | null;
    /** Dynamic Slide-Stop rail brick: when blocked at distance d >= 1, slides d cells forward and stops. */
    slideStop?: boolean;
}

export interface LevelMetrics {
    minMoves: number;
    initialFreeCount: number;
    criticalPathDepth: number;
    maxUnlockBurst: number;
    chokepointId: number | null;
    nearMissCount: number;
    seedUsed?: number;
    solverVerified?: boolean;
    solverTier?: 'DAG_KAHN' | 'BITMASK_DFS' | 'ZOBRIST_ASTAR';
    chapterArchetype?: string;
}

export interface LevelConfig {
    levelId: number;
    difficulty: DifficultyTier;
    shapeName: BoardMaskKind;
    grid: {
        rows: number;
        cols: number;
        /** Optional 2D mask (1 = playable cell, 0 = carved void outside custom contour) */
        mask?: number[][] | null;
    };
    moveLimit: number;
    gates: LevelGates;
    obstacles: GridCoord[];
    bricks: BrickConfig[];
    metrics: LevelMetrics;
}

export interface BrickPaletteSpec {
    color: BrickColor;
    dir: BrickDir;
    side: GateSide;
    labelZh: string;
    arrowGlyph: string;
    faceTop: string;
    faceBot: string;
    studTop: string;
    studSide: string;
    lipDark: string;
    rimLight: string;
    inlayLight: string;
    inlayShadow: string;
    gateGlow: string;
    particleHex: string;
    cubeLight: string;
    cubeMid: string;
    cubeDark: string;
}

export const BRICK_COLORS: readonly BrickColor[] = ['RED', 'BLUE', 'YELLOW', 'GREEN'] as const;

export const DAILY_COLORS: readonly BrickColor[] = [...BRICK_COLORS, 'VIOLET','ORANGE','CYAN','PINK','INDIGO'];
export const COLOR_TO_DIR: Record<ClassicColor, BrickDir> = {
    RED: 0,
    BLUE: 1,
    YELLOW: 2,
    GREEN: 3,
};

export const DIR_TO_COLOR: Record<BrickDir, BrickColor> = {
    0: 'RED',
    1: 'BLUE',
    2: 'YELLOW',
    3: 'GREEN',
};

export const DIR_TO_SIDE: Record<BrickDir, GateSide> = {
    0: 'top',
    1: 'right',
    2: 'bottom',
    3: 'left',
};

export const DIR_VECTORS: Record<BrickDir, { dr: number; dc: number }> = {
    0: { dr: -1, dc: 0 },
    1: { dr: 0, dc: 1 },
    2: { dr: 1, dc: 0 },
    3: { dr: 0, dc: -1 },
};

/** Soft-Touch Matte Creamy-Candy Toy Palettes unified with top-left studio lighting */
function dailyPalette(color: BrickColor, labelZh: string, light: string, mid: string, dark: string): BrickPaletteSpec {
    return {
        color,
        labelZh,
        dir: 0,
        side: 'top',
        arrowGlyph: '',
        faceTop: light,
        faceBot: mid,
        studTop: light,
        studSide: mid,
        lipDark: dark,
        rimLight: light,
        inlayLight: '#FFFDF7',
        inlayShadow: dark,
        gateGlow: light,
        particleHex: mid,
        cubeLight: light,
        cubeMid: mid,
        cubeDark: dark,
    };
}

export const BRICK_PALETTE: Record<BrickColor, BrickPaletteSpec> = {
    VIOLET: dailyPalette('VIOLET', '薰衣紫', '#B690EA', '#8C5ED3', '#5E389B'),
    ORANGE: dailyPalette('ORANGE', '蜜杏橙', '#FFA85C', '#EC7726', '#B04D0E'),
    CYAN: dailyPalette('CYAN', '薄荷青', '#69D8DC', '#2CAAB3', '#16727A'),
    PINK: dailyPalette('PINK', '樱桃粉', '#F89BC3', '#E05B98', '#A33469'),
    INDIGO: dailyPalette('INDIGO', '海雾蓝', '#567588', '#335265', '#1C3646'),
    RED: {
        color: 'RED',
        dir: 0,
        side: 'top',
        labelZh: '珊瑚上出',
        arrowGlyph: '▲',
        faceTop: '#F9726A',
        faceBot: '#E44844',
        studTop: '#FA7E77',
        studSide: '#BF2F2C',
        lipDark: '#A82825',
        rimLight: '#FFACA6',
        inlayLight: '#FFFDF7',
        inlayShadow: '#8F211E',
        gateGlow: '#F25852',
        particleHex: '#F9726A',
        cubeLight: '#FFA6A0',
        cubeMid: '#E64B46',
        cubeDark: '#A82825',
    },
    BLUE: {
        color: 'BLUE',
        dir: 1,
        side: 'right',
        labelZh: '晴蓝右出',
        arrowGlyph: '▶',
        faceTop: '#4EB4F7',
        faceBot: '#2188E0',
        studTop: '#64C2FA',
        studSide: '#1566B2',
        lipDark: '#125A9D',
        rimLight: '#9DD9FF',
        inlayLight: '#FFFDF7',
        inlayShadow: '#0E4B85',
        gateGlow: '#329BE8',
        particleHex: '#59BCFA',
        cubeLight: '#A2DDFE',
        cubeMid: '#248CE3',
        cubeDark: '#125A9D',
    },
    YELLOW: {
        color: 'YELLOW',
        dir: 2,
        side: 'bottom',
        labelZh: '奶黄下出',
        arrowGlyph: '▼',
        faceTop: '#FFDA5E',
        faceBot: '#F2B824',
        studTop: '#FFE378',
        studSide: '#C98C0E',
        lipDark: '#B87E0B',
        rimLight: '#FFEDA8',
        inlayLight: '#FFFDF7',
        inlayShadow: '#966608',
        gateGlow: '#F7C431',
        particleHex: '#FFD959',
        cubeLight: '#FFF0A8',
        cubeMid: '#F2BA26',
        cubeDark: '#B87E0B',
    },
    GREEN: {
        color: 'GREEN',
        dir: 3,
        side: 'left',
        labelZh: '青苹果左出',
        arrowGlyph: '◀',
        faceTop: '#5CD693',
        faceBot: '#34BC77',
        studTop: '#72E0A4',
        studSide: '#228F58',
        lipDark: '#1E804E',
        rimLight: '#AAECC6',
        inlayLight: '#FFFDF7',
        inlayShadow: '#16663D',
        gateGlow: '#43C983',
        particleHex: '#5ED895',
        cubeLight: '#A8F0C8',
        cubeMid: '#36BF7A',
        cubeDark: '#1E804E',
    },
};

export const DIFFICULTY_META: Record<
    DifficultyTier,
    { badgeZh: string; badgeBg: string; badgeBorder: string; badgeText: string; coinMult: number }
> = {
    EASY: {
        badgeZh: '轻松教学',
        badgeBg: '#16382C',
        badgeBorder: '#34D399',
        badgeText: '#A7F3D0',
        coinMult: 1.0,
    },
    NORMAL: {
        badgeZh: '匠心棋局',
        badgeBg: '#231A14',
        badgeBorder: '#D9AE62',
        badgeText: '#FAF0DC',
        coinMult: 1.05,
    },
    RELIEF: {
        badgeZh: '解压爽关',
        badgeBg: '#14333B',
        badgeBorder: '#38BDF8',
        badgeText: '#BAE6FD',
        coinMult: 1.15,
    },
    HARD: {
        badgeZh: '困难挑战',
        badgeBg: '#42161D',
        badgeBorder: '#FB7185',
        badgeText: '#FFE4E6',
        coinMult: 1.35,
    },
    SUPER_HARD: {
        badgeZh: '大师超难',
        badgeBg: '#32174D',
        badgeBorder: '#C084FC',
        badgeText: '#F3E8FF',
        coinMult: 1.55,
    },
    REWARD: {
        badgeZh: '异形宝匣',
        badgeBg: '#45280C',
        badgeBorder: '#FBBF24',
        badgeText: '#FEF08A',
        coinMult: 1.6,
    },
};

/** Quantized Game-Feel, Input Buffering, Hitstop & Pool Constants (zero magic numbers!) */
export const BRICK_FEEL = {
    DAILY_CHAIN_MOVES: 3,
    DAILY_FLIGHT_SEC: 0.28,
    DAILY_CHEER_SEC: 1.1,
    DAILY_WARNING_HZ: 1.4,
    FIXED_DT_SEC: 1 / 60,
    MAX_DT_SEC: 0.05,
    MAX_SUBSTEPS: 4,
    /** Input buffer window allowing rapid taps on bricks about to unlock / thaw */
    INPUT_BUFFER_SEC: 0.14,
    /** Player-favored touch edge forgiveness around bricks (px in 720x1280 space) */
    TOUCH_FORGIVE_PX: 14,
    /** EaseInBack micro-crouch squish before brick rockets into the color shredder gate */
    SLIDE_ANTICIPATE_SEC: 0.024,
    SLIDE_ANTICIPATE_PX: 3.5,
    SLIDE_INIT_SPEED_PX: 1120,
    SLIDE_ACCEL_PX: 5800,
    /** Tactile shredder-blade ingestion speed so every stud visibly slices into the white-hot gate */
    SHRED_FEED_SPEED_PX: 900,
    /** Tactile finger press-down squish & drag-flick thresholds */
    PRESS_SQUISH_SCALE: 0.92,
    PRESS_SINK_PX: 3.0,
    FLICK_TRIGGER_PX: 16,
    DRAG_PREVIEW_MAX_PX: 18,
    /** Dynamic Slide-Stop rail glide speed & snap settle */
    SLIDE_STOP_SPEED_PX: 1680,
    SLIDE_STOP_BOUNCE_SEC: 0.14,
    /** Blocked collision bump out, elastic wobble & marching-ants silhouette outline */
    BLOCKED_BUMP_SEC: 0.26,
    BLOCKED_BUMP_CELL_FRAC: 0.26,
    BLOCKER_SQUASH_SEC: 0.22,
    BLOCKER_FLASH_SEC: 0.095,
    BLOCKED_RAY_SEC: 0.42,
    MARCHING_ANTS_SEC: 0.95,
    /** Shredder gate silky stardust wake & abundant 3D cubelet confetti fountain */
    LASER_WAKE_SEC: 0.46,
    SHRED_EMIT_INTERVAL_SEC: 0.014,
    MAX_SHRED_CUBES: 420,
    MAX_LASER_WAKES: 16,
    MAX_WAKE_SPARKS: 240,
    /** Ice locked / Padlocked gentle rattle duration (zero move penalty) */
    LOCKED_RATTLE_SEC: 0.2,
    /** Micro-hitstop durations (world VFX pause only; NEVER freezes input or UI!) */
    HITSTOP_BURST_SEC: 0.032,
    HITSTOP_HAMMER_SEC: 0.055,
    HITSTOP_FINAL_SEC: 0.042,
    /** Chokepoint unlock threshold triggering breakthrough gleam & hitstop */
    CHOKEPOINT_BURST_MIN: 3,
    /** Newly unlocked brick subtle pop-awake pulse */
    UNLOCK_AWAKE_SEC: 0.28,
    /** Brass key flight duration from cleared key-brick to locked padlock-brick */
    KEY_FLIGHT_SEC: 0.24,
    /** Delay after last brick crosses exit gate before Victory Modal springs in */
    VICTORY_CELEBRATE_SEC: 0.32,
    /** Commercial UI micro-interaction timings */
    MODAL_SPRING_SEC: 0.24,
    COIN_ROLL_RATE: 12,
    SHEEN_PERIOD_SEC: 2.6,
    SHEEN_PASS_SEC: 0.65,
    /** Pre-allocated zero-GC GPU particle & VFX pool hard caps (ZERO circle rings!) */
    MAX_PARTICLES: 320,
    MAX_FLOAT_TEXTS: 24,
    MAX_GATE_FLARES: 16,
    MAX_FLYING_KEYS: 10,
    MAX_FLYING_COINS: 20,
    /** Timed rapid-slide chain feedback & kinetic pure-VFX constants (ZERO phone vibration!) */
    RAPID_CHAIN_WINDOW_SEC: 0.95,
    MAX_COMBO_STAMPS: 6,
    SPEED_LINES_SEC: 0.34,
    BOARD_KICK_DECAY: 18,
    BOARD_RIM_FLASH_SEC: 0.38,
} as const;

/** Core Gameplay, Economy, Flow Fever & Player-Favored DDA Rules */
export const BRICK_RULES = {
    comboWindowSec: 2.6,
    flowMax: 100,
    flowDurationSec: 6.0,
    flowBonusMoves: 1,
    flowScoreMult: 2,
    baseBrickScore: 50,
    comboStepScore: 15,
    maxComboBonusScore: 150,
    chokepointBonusScorePerBrick: 35,
    unusedMoveBonusScore: 80,
    baseClearCoins: 28,
    unusedMoveCoins: 3,
    maxUnusedMoveCoinBonus: 24,
    reviveBonusMoves: 3,
    headstartBonusMoves: 2,
    headstartInitFlow: 40,
    sweepMaxBricks: 2,
    boosterCoinCost: {
        hint: 60,
        hammer: 110,
        sweep: 90,
    } as Record<BoosterKind, number>,
    steamContinueCoinCost: 90,
    /** Silent DDA: after 2 consecutive fails on the same level, grant +1 grace move (max +2) */
    ddaFailThreshold: 2,
    ddaMaxBonusMoves: 2,
    /** Lv.1~Lv.2 first blocked tap per level teaches raycast without deducting a move */
    onboardingMercyMaxLevel: 2,
    /** State-space solver node cap for instant deadlock detection on Slide-Stop levels */
    deadlockCheckNodeCap: 2500,
    dailyAdCap: 18,
} as const;

export const BOOSTER_CATALOG: Record<
    BoosterKind,
    { id: BoosterKind; nameZh: string; shortDesc: string; hotkey: string; accent: string; unlockLevel: number }
> = {
    hint: {
        id: 'hint',
        nameZh: '破局提示',
        shortDesc: '智能锁定解锁量最大的咽喉砖',
        hotkey: 'H',
        accent: '#38BDF8',
        unlockLevel: 1,
    },
    hammer: {
        id: 'hammer',
        nameZh: '破障木槌',
        shortDesc: '免步数直接击碎任意挡路积木',
        hotkey: 'B',
        accent: '#FB7185',
        unlockLevel: 1,
    },
    sweep: {
        id: 'sweep',
        nameZh: '旋风连消',
        shortDesc: '免步数瞬发 2 块外围无遮挡砖',
        hotkey: 'S',
        accent: '#34D399',
        unlockLevel: 3,
    },
};

export interface LevelBlueprint {
    levelId: number;
    chapter: number;
    cyclePos: number; // 1..10
    chapterArchetype: string;
    rows: number;
    cols: number;
    maskKind: BoardMaskKind;
    difficulty: DifficultyTier;
    moveDelta: number;
    targetFreeMin: number;
    targetFreeMax: number;
    targetMinDepth: number;
    obstacleCount: number;
    iceBrickCount: number;
    maxIceLayers: number;
    keyLockPairs: number;
    segmentedGateSides: number;
    slideStopCount: number;
    longBarWeight: number;
    lShapeWeight: number;
    /** 0..1: Shifts tiling toward compact high-count bricks (1x1, 1x2, 2x1) on denser grids */
    smallBlockBias: number;
    /** 0..1: Controls how tightly segmented border gates pinch available exit lanes */
    gateTightness: number;
    startFlowPct: number;
    introMechanicTag: string | null;
    introMechanicDesc: string | null;
}

const REWARD_MASKS: readonly BoardMaskKind[] = [
    'HEART',
    'CROWN',
    'STAR',
    'DIAMOND',
    'TROPHY',
    'SHIELD',
    'BUTTERFLY',
    'GEM_RING',
] as const;

const INFINITE_ARCH_MASKS: readonly BoardMaskKind[] = [
    'RECT',
    'ROUNDED',
    'COURTYARD',
    'ARCHWAY',
    'CROSS_PLAZA',
    'TWIN_ALCOVE',
    'HOURGLASS_HALL',
    'OCTAGON_RING',
] as const;

export type InfiniteChapterArchetypeId =
    | 'ONBOARDING'
    | 'GRAND_POLYOMINO'
    | 'GLACIER_MATRIX'
    | 'TWIN_KEY_CHAIN'
    | 'PRECISION_GATES'
    | 'RAIL_TACTICIAN'
    | 'CAUTION_FORTRESS'
    | 'PLAZA_COURTYARD'
    | 'GRANDMASTER_SYMPHONY';

const INFINITE_ARCHETYPES: readonly { id: InfiniteChapterArchetypeId; labelZh: string }[] = [
    { id: 'GRAND_POLYOMINO', labelZh: '巨构咬合流派' },
    { id: 'GLACIER_MATRIX', labelZh: '寒晶阶梯流派' },
    { id: 'TWIN_KEY_CHAIN', labelZh: '飞钥连环流派' },
    { id: 'PRECISION_GATES', labelZh: '精密闸门流派' },
    { id: 'RAIL_TACTICIAN', labelZh: '滑停弈局流派' },
    { id: 'CAUTION_FORTRESS', labelZh: '警戒迷宫流派' },
    { id: 'PLAZA_COURTYARD', labelZh: '星盘回廊流派' },
    { id: 'GRANDMASTER_SYMPHONY', labelZh: '宗师全席流派' },
] as const;

/**
 * Deterministic Infinite 10-Level Sawtooth Flow Blueprint (`Lv.1 .. ∞`, up to 2,147,483,647!).
 * Every single level — from Lv.1 onboarding through Lv.10,000,000+ — is procedurally generated
 * and certified solvable by the unified multi-tier solver!
 */
export function computeLevelBlueprint(levelId: number, mode: GameMode = 'campaign'): LevelBlueprint {
    const lv = Math.max(1, Math.min(MAX_INFINITE_LEVEL, Math.floor(levelId)));
    const chapter = Math.floor((lv - 1) / 10) + 1;
    const cyclePos = ((lv - 1) % 10) + 1;

    if (mode === 'daily') {
        return {
            levelId: lv,
            chapter,
            cyclePos: 5,
            chapterArchetype: '每日粉碎机',
            rows: 8,
            cols: 8,
            maskKind: 'RECT',
            difficulty: 'HARD',
            moveDelta: 0,
            targetFreeMin: 1,
            targetFreeMax: 48,
            targetMinDepth: 0,
            obstacleCount: 0,
            iceBrickCount: 0,
            maxIceLayers: 0,
            keyLockPairs: 0,
            segmentedGateSides: 0,
            slideStopCount: 0,
            longBarWeight: 0,
            lShapeWeight: 0,
            smallBlockBias: 1,
            gateTightness: 0,
            startFlowPct: 15,
            introMechanicTag: '七格粉碎机',
            introMechanicDesc: '按箭头滑出，三块同色自动粉碎，七格全满则失败',
        };
    }

    // =========================================================================
    // PHASE 1 (Lv.1 ~ Lv.4): Pure Rule-Learning Runway (宽敞棋盘 · 零机关 · 高容错 · 快速懂规则)
    // =========================================================================
    if (lv === 1) {
        return {
            levelId: 1,
            chapter: 1,
            cyclePos: 1,
            chapterArchetype: '规则教学 · 四色出口',
            rows: 5,
            cols: 5,
            maskKind: 'RECT',
            difficulty: 'EASY',
            moveDelta: 6,
            targetFreeMin: 4,
            targetFreeMax: 6,
            targetMinDepth: 2,
            obstacleCount: 0,
            iceBrickCount: 0,
            maxIceLayers: 0,
            keyLockPairs: 0,
            segmentedGateSides: 0,
            slideStopCount: 0,
            longBarWeight: 0.08,
            lShapeWeight: 0,
            smallBlockBias: 0,
            gateTightness: 0,
            startFlowPct: 0,
            introMechanicTag: '规则教学 (1/4) · 四色粉碎门',
            introMechanicDesc: '轻点或轻扫积木，沿箭头方向滑入同色粉碎口',
        };
    }

    if (lv === 2) {
        return {
            levelId: 2,
            chapter: 1,
            cyclePos: 2,
            chapterArchetype: '规则教学 · 遮挡次序',
            rows: 5,
            cols: 5,
            maskKind: 'RECT',
            difficulty: 'EASY',
            moveDelta: 5,
            targetFreeMin: 4,
            targetFreeMax: 6,
            targetMinDepth: 3,
            obstacleCount: 0,
            iceBrickCount: 0,
            maxIceLayers: 0,
            keyLockPairs: 0,
            segmentedGateSides: 0,
            slideStopCount: 0,
            longBarWeight: 0.16,
            lShapeWeight: 0,
            smallBlockBias: 0,
            gateTightness: 0,
            startFlowPct: 0,
            introMechanicTag: '规则教学 (2/4) · 前后遮挡',
            introMechanicDesc: '先滑出外侧挡路积木，为内层积木腾出直线通道',
        };
    }

    if (lv === 3) {
        return {
            levelId: 3,
            chapter: 1,
            cyclePos: 3,
            chapterArchetype: '规则教学 · 拐角与流光',
            rows: 6,
            cols: 5,
            maskKind: 'RECT',
            difficulty: 'EASY',
            moveDelta: 5,
            targetFreeMin: 4,
            targetFreeMax: 5,
            targetMinDepth: 3,
            obstacleCount: 0,
            iceBrickCount: 0,
            maxIceLayers: 0,
            keyLockPairs: 0,
            segmentedGateSides: 0,
            slideStopCount: 0,
            longBarWeight: 0.18,
            lShapeWeight: 0.16,
            smallBlockBias: 0,
            gateTightness: 0,
            startFlowPct: 0,
            introMechanicTag: '规则教学 (3/4) · 拐角砖与连消',
            introMechanicDesc: 'L 型积木整块同步扫掠，连续消除可激活顶部流光槽',
        };
    }

    if (lv === 4) {
        return {
            levelId: 4,
            chapter: 1,
            cyclePos: 4,
            chapterArchetype: '规则教学 · 咽喉连锁',
            rows: 6,
            cols: 6,
            maskKind: 'ROUNDED',
            difficulty: 'EASY',
            moveDelta: 4,
            targetFreeMin: 3,
            targetFreeMax: 5,
            targetMinDepth: 4,
            obstacleCount: 0,
            iceBrickCount: 0,
            maxIceLayers: 0,
            keyLockPairs: 0,
            segmentedGateSides: 0,
            slideStopCount: 0,
            longBarWeight: 0.24,
            lShapeWeight: 0.18,
            smallBlockBias: 0,
            gateTightness: 0,
            startFlowPct: 0,
            introMechanicTag: '规则教学 (4/4) · 咽喉长砖',
            introMechanicDesc: '拔除横跨多列的咽喉长砖，下一关起正式进入高难挑战！',
        };
    }

    // =========================================================================
    // PHASE 2 (Lv.5 .. ∞): STEEP CLIFF AT Lv.5 + RELENTLESS CONTINUOUS ESCALATION!
    // Continuously expands grid (7x7 -> 8x8 -> 9x9 -> 10x10 -> 11x10 -> 12x10 -> 13x11),
    // shrinks average brick size, multiplies brick count (18 -> 32 -> 46 -> 60 -> 80+),
    // narrows opening bottlenecks to 1 brick, cuts move margin to 0, and stacks all 5 mechanics!
    // =========================================================================
    const archHash = deriveLevelSeed32(chapter * 131 + 17);
    const archEntry =
        chapter <= 2
            ? { id: 'GRANDMASTER_SYMPHONY' as InfiniteChapterArchetypeId, labelZh: getProceduralChapterTitle(chapter) }
            : INFINITE_ARCHETYPES[(chapter - 3 + (archHash % 3)) % INFINITE_ARCHETYPES.length];
    const archId = archEntry.id;

    // Continuous escalation progress `tierStep` (0 at Lv.5 -> 15 at Lv.20 -> 25 at Lv.30 -> 45+ at Lv.50+)
    const tierStep = lv - 5;

    let difficulty: DifficultyTier = 'HARD';
    let moveDelta = lv >= 15 ? 0 : 1;
    let targetFreeMin = 1;
    let targetFreeMax = lv >= 15 ? 1 : 2;
    let targetMinDepth = Math.min(34, Math.round(11 + tierStep * 0.62));
    let maskKind: BoardMaskKind =
        chapter === 1
            ? cyclePos === 8
                ? 'ARCHWAY'
                : cyclePos === 9
                  ? 'COURTYARD'
                  : 'RECT'
            : INFINITE_ARCH_MASKS[(chapter * 3 + cyclePos) % INFINITE_ARCH_MASKS.length];
    let startFlowPct = 0;

    if (cyclePos === 1 || cyclePos === 2) {
        difficulty = cyclePos === 1 ? 'NORMAL' : 'HARD';
        moveDelta = cyclePos === 1 ? (lv >= 31 ? 0 : 1) : lv >= 12 ? 0 : 1;
        targetFreeMin = 1;
        targetFreeMax = lv >= 12 && cyclePos === 2 ? 1 : lv >= 21 ? 1 : 2;
    } else if (cyclePos === 3 || cyclePos === 4) {
        difficulty = cyclePos === 4 ? 'HARD' : 'NORMAL';
        moveDelta = cyclePos === 4 ? (lv >= 14 ? 0 : 1) : lv >= 21 ? 0 : 1;
        targetFreeMin = 1;
        targetFreeMax = lv >= 14 && cyclePos === 4 ? 1 : lv >= 21 ? 1 : 2;
        targetMinDepth += 1;
    } else if (cyclePos === 5) {
        // Lv.5 First Steep Cliff (+1 margin) & every X5 Mid-Chapter Wall (0 margin from Lv.15+)!
        difficulty = 'HARD';
        moveDelta = lv === 5 ? 1 : 0;
        targetFreeMin = 1;
        targetFreeMax = lv === 5 ? 2 : 1;
        targetMinDepth += 2;
    } else if (cyclePos === 6) {
        // Brief tactical breather after X5 wall: keeps expanded high-density grid & small blocks, adds +2 margin & 40% flow!
        difficulty = 'RELIEF';
        moveDelta = 2;
        targetFreeMin = 2;
        targetFreeMax = 3;
        targetMinDepth = Math.max(9, targetMinDepth - 3);
        startFlowPct = 40;
    } else if (cyclePos === 7 || cyclePos === 8) {
        difficulty = 'HARD';
        moveDelta = lv <= 8 ? 1 : 0;
        targetFreeMin = 1;
        targetFreeMax = lv <= 8 ? 2 : 1;
        targetMinDepth += 2;
    } else if (cyclePos === 9) {
        // X9 Zero-Tolerance Grandmaster Peak: 0 extra moves, 0 Flow bonus moves, single opening brick!
        difficulty = 'SUPER_HARD';
        moveDelta = 0;
        targetFreeMin = 1;
        targetFreeMax = 1;
        targetMinDepth += 4;
    } else if (cyclePos === 10) {
        difficulty = 'REWARD';
        moveDelta = 2;
        targetFreeMin = 3;
        targetFreeMax = 4;
        targetMinDepth = Math.min(18, 8 + chapter * 2);
        maskKind = REWARD_MASKS[(chapter - 1) % REWARD_MASKS.length];
        startFlowPct = 35;
    }

    // Continuous Grid Escalation: 7x7 (Lv.5) -> 8x7 (Lv.7) -> 8x8 (Lv.9..12) -> 9x8 (Lv.13..14) ->
    // 9x9 (Lv.15..16) -> 10x9 (Lv.17..18) -> 10x10 (Lv.19..22) -> 11x10 (Lv.23..26) -> 12x10 (Lv.27..34) ->
    // 12x11 / 13x11 (Lv.35+ infinite grandmaster scale!)
    let baseRows = 7;
    let baseCols = 7;
    if (cyclePos === 10) {
        // Sculpted mosaic rewards also scale up from 7x7 (Ch.1) -> 9x9 (Ch.2) -> 10x10 (Ch.3+)!
        if (chapter === 1) {
            baseRows = 7;
            baseCols = 7;
        } else if (chapter === 2) {
            baseRows = 9;
            baseCols = 9;
        } else {
            baseRows = 10;
            baseCols = 10;
        }
    } else if (lv <= 6) {
        baseRows = 7;
        baseCols = 7;
    } else if (lv <= 8) {
        baseRows = 8;
        baseCols = 7;
    } else if (lv <= 12) {
        baseRows = 8;
        baseCols = 8;
    } else if (lv <= 14) {
        baseRows = 9;
        baseCols = 8;
    } else if (lv <= 16) {
        baseRows = cyclePos === 6 ? 9 : 9;
        baseCols = cyclePos === 6 ? 8 : 9;
    } else if (lv <= 18) {
        baseRows = 10;
        baseCols = 9;
    } else if (lv <= 22) {
        baseRows = 10;
        baseCols = 10;
    } else if (lv <= 26) {
        baseRows = cyclePos === 6 ? 10 : 11;
        baseCols = cyclePos === 6 ? 9 : 10;
    } else if (lv <= 39) {
        baseRows = cyclePos === 6 ? 11 : 12;
        baseCols = 10;
    } else {
        baseRows = cyclePos === 6 ? 11 : 12;
        baseCols = cyclePos === 5 || cyclePos === 8 || cyclePos === 9 ? 11 : 10;
    }

    // Small-Block Density Bias (0..1): Progressively shrinks average block size & skyrockets brick count
    // while preserving 15%..28% interlocking L3 / 1x3 hooks so outer edges stay tightly choked!
    let smallBlockBias = 0.20;
    if (lv === 5) {
        smallBlockBias = 0.20;
    } else if (lv === 6) {
        smallBlockBias = 0.34;
    } else if (lv <= 10) {
        smallBlockBias = Math.min(0.58, 0.36 + (lv - 6) * 0.055);
    } else if (lv <= 20) {
        smallBlockBias = Math.min(0.82, 0.58 + (lv - 10) * 0.024);
    } else if (lv <= 35) {
        smallBlockBias = Math.min(0.90, 0.82 + (lv - 20) * 0.0055);
    } else {
        smallBlockBias = 0.92;
    }
    if (cyclePos === 10) {
        smallBlockBias = Math.min(0.90, 0.55 + chapter * 0.12);
    }

    // Continuous Compounding Mechanic Pressure from Lv.5 -> Lv.20 -> Lv.30+!
    // Fixed Stone Pillars scale with board area (2 on 7x7 -> 4..6 on 10x10 -> 6..10 on 12x10/13x11)
    let obstacleCount =
        cyclePos === 10
            ? 0
            : lv === 5
              ? 2
              : cyclePos === 6
                ? Math.min(4, 1 + Math.floor(chapter * 0.8))
                : Math.min(10, 2 + Math.floor(tierStep / 4) + (cyclePos === 5 || cyclePos === 9 ? 1 : 0));
    if (archId === 'CAUTION_FORTRESS' && cyclePos !== 6 && cyclePos !== 10) {
        obstacleCount = Math.min(12, obstacleCount + 2);
    }

    // Multi-Layer Ice scales both brick count (2 -> 10) AND thaw depth proportionally to board size!
    let iceBrickCount =
        cyclePos === 10 || cyclePos === 6
            ? 0
            : lv >= 7
              ? Math.min(10, 2 + Math.floor((lv - 7) / 3) + (cyclePos === 9 ? 2 : cyclePos === 5 ? 1 : 0))
              : 0;
    if (archId === 'GLACIER_MATRIX' && lv >= 7 && cyclePos !== 6 && cyclePos !== 10) {
        iceBrickCount = Math.min(12, iceBrickCount + 2);
    }
    const estBricks = Math.round(baseRows * baseCols * (0.42 + smallBlockBias * 0.22));
    const maxIceLayers =
        iceBrickCount > 0
            ? Math.min(Math.max(8, Math.floor(estBricks * 0.58)), 6 + Math.floor((lv - 7) * 1.15))
            : 0;

    // Key & Lock Chained Pairs (1 at Lv.11 -> 2 at Lv.14 -> 3 at Lv.18 -> 4..5 at Lv.25+)
    let keyLockPairs =
        cyclePos === 10 || cyclePos === 6
            ? 0
            : lv >= 11
              ? Math.min(5, 1 + Math.floor((lv - 11) / 4) + (cyclePos === 5 || cyclePos === 9 ? 1 : 0))
              : 0;
    if ((archId === 'TWIN_KEY_CHAIN' || archId === 'GRANDMASTER_SYMPHONY') && lv >= 11 && cyclePos !== 6 && cyclePos !== 10) {
        keyLockPairs = Math.min(5, Math.max(keyLockPairs, lv >= 17 ? 3 : 2));
    }

    // Segmented Color Gates (narrower & more sides as levels climb!)
    let segmentedGateSides =
        cyclePos === 10 || cyclePos === 6
            ? 0
            : lv >= 8
              ? cyclePos === 9
                  ? lv >= 19
                      ? 4
                      : 3
                  : lv >= 18
                    ? 3
                    : lv >= 12 || cyclePos === 5 || lv === 8
                      ? 2
                      : 1
              : 0;
    if (archId === 'PRECISION_GATES' && lv >= 8 && cyclePos !== 6 && cyclePos !== 10) {
        segmentedGateSides = Math.min(4, Math.max(3, segmentedGateSides));
    }
    const gateTightness =
        segmentedGateSides === 0
            ? 0
            : Math.min(0.68, 0.26 + Math.max(0, lv - 8) * 0.022 + (cyclePos === 9 ? 0.1 : 0));

    // Slide-Stop Dynamic Rail Bricks (1 at Lv.12 -> 2 at Lv.15 -> 3 at Lv.19 -> 4..5 at Lv.25+)
    let slideStopCount =
        cyclePos === 10 || cyclePos === 6
            ? 0
            : lv >= 12
              ? lv === 12 ||
                lv === 25 ||
                cyclePos === 2 ||
                cyclePos === 4 ||
                cyclePos === 5 ||
                cyclePos === 7 ||
                cyclePos === 8 ||
                cyclePos === 9
                  ? Math.min(5, 1 + Math.floor((lv - 12) / 4) + (cyclePos === 9 ? 1 : 0))
                  : lv >= 21
                    ? 2
                    : 0
              : 0;
    if ((archId === 'RAIL_TACTICIAN' || archId === 'GRANDMASTER_SYMPHONY') && lv >= 12 && cyclePos !== 6 && cyclePos !== 10) {
        slideStopCount = Math.min(5, Math.max(slideStopCount, lv >= 18 ? 3 : 2));
    }

    const isHeavyTangle = difficulty === 'HARD' || difficulty === 'SUPER_HARD' || archId === 'GRAND_POLYOMINO';
    const shrinkFactor = 1 - smallBlockBias * 0.58;
    const longBarWeight = cyclePos === 10 ? 0.16 : (isHeavyTangle ? 0.42 : 0.32) * shrinkFactor;
    const lShapeWeight = cyclePos === 10 ? 0.16 : (isHeavyTangle ? 0.40 : 0.28) * (1 - smallBlockBias * 0.42);

    let introMechanicTag: string | null = null;
    let introMechanicDesc: string | null = null;
    if (lv === 5) {
        introMechanicTag = '高难开启 · 铁柱封锁阵';
        introMechanicDesc = '7×7 满铺异形咬合 + 双警戒铁柱 · 仅 1 步容错，审视唯一突破口！';
    } else if (lv === 7) {
        introMechanicTag = '新机关 · 深层寒晶';
        introMechanicDesc = '每粉碎 1 块其他积木冰层 -1，严密计算解冻先后次序';
    } else if (lv === 8) {
        introMechanicTag = '新机关 · 分段粉碎门';
        introMechanicDesc = '边界鎏金挡板封死侧翼，宽积木须 100% 对准开口色门';
    } else if (lv === 9) {
        introMechanicTag = '大师超难 · 零容错绝境';
        introMechanicDesc = '步数 0 容错！铁柱 + 深冰 + 分段门三重封锁，一步不可失误';
    } else if (lv === 10) {
        introMechanicTag = '异形宝匣奖励关';
        introMechanicDesc = '异形满钻棋盘 · 畅享连消泄洪与 1.6× 金币';
    } else if (lv === 11) {
        introMechanicTag = '新机关 · 铜钥与锁链';
        introMechanicDesc = '先粉碎镶嵌绿宝铜钥的积木，自动飞钥斩断挂锁';
    } else if (lv === 12) {
        introMechanicTag = '新机关 · 滑停导轨砖';
        introMechanicDesc = '带金属导轨纹的积木受阻时会滑行停靠，主动腾挪通道';
    } else if (cyclePos === 1 && chapter >= 3) {
        introMechanicTag = `第 ${chapter} 章 · ${getProceduralChapterTitle(chapter)}`;
        introMechanicDesc = `${archEntry.labelZh} · 程序实时解算高难棋局`;
    } else if (cyclePos === 10) {
        introMechanicTag = '章节异形奖励关';
        introMechanicDesc = '高密连消狂欢 · 1.6× 通关金币奖励';
    } else if (difficulty === 'SUPER_HARD') {
        introMechanicTag = '大师超难 · 零容错峰值';
        introMechanicDesc = '唯一突破口 · 零多余步数 · 精准拔除深层咽喉锁链';
    } else if (difficulty === 'HARD') {
        introMechanicTag = '高难咬合 · 审视微差';
        introMechanicDesc = '警惕 1 格边角微差拦截，找出深藏的破局线头';
    }

    return {
        levelId: lv,
        chapter,
        cyclePos,
        chapterArchetype: archEntry.labelZh,
        rows: baseRows,
        cols: baseCols,
        maskKind,
        difficulty,
        moveDelta,
        targetFreeMin,
        targetFreeMax,
        targetMinDepth,
        obstacleCount,
        iceBrickCount,
        maxIceLayers,
        keyLockPairs,
        segmentedGateSides,
        slideStopCount,
        longBarWeight,
        lShapeWeight,
        smallBlockBias,
        gateTightness,
        startFlowPct,
        introMechanicTag,
        introMechanicDesc,
    };
}

/** Deterministic Brick Clear Score Formula */
export function computeBrickClearScore(combo: number, unlockBurst: number, flowActive: boolean): number {
    const c = Math.max(1, Math.floor(combo));
    const base = BRICK_RULES.baseBrickScore + Math.min(BRICK_RULES.maxComboBonusScore, (c - 1) * BRICK_RULES.comboStepScore);
    const burstBonus =
        unlockBurst >= BRICK_FEEL.CHOKEPOINT_BURST_MIN
            ? unlockBurst * BRICK_RULES.chokepointBonusScorePerBrick
            : 0;
    const raw = base + burstBonus;
    return flowActive ? raw * BRICK_RULES.flowScoreMult : raw;
}

/** Flow Gauge Gain Formula (rewards quick combos & chokepoint breakthroughs!) */
export function computeFlowGain(combo: number, unlockBurst: number, cellCount: number): number {
    if (combo <= 0) return 0;
    const base = 7 + Math.min(10, (combo - 1) * 2) + Math.max(0, cellCount - 1) * 2;
    const burst = unlockBurst >= BRICK_FEEL.CHOKEPOINT_BURST_MIN ? 10 + unlockBurst * 3 : 0;
    return Math.min(36, base + burst);
}

/** 1~3 Star Rating based on move efficiency (blocked mistakes vs move margin) */
export function computeStarRating(movesUsed: number, minMoves: number, moveLimit: number): 1 | 2 | 3 {
    const extraUsed = Math.max(0, movesUsed - Math.max(1, minMoves));
    const budgetExtra = Math.max(1, moveLimit - minMoves);
    if (extraUsed === 0 || (budgetExtra >= 3 && extraUsed <= 1)) return 3;
    if (extraUsed <= Math.max(2, Math.ceil(budgetExtra * 0.75))) return 2;
    return 1;
}

/** Non-blocking Punchy Arcade Combo Milestone Stamp Spec */
export function getComboTierBanner(combo: number): { label: string; color: string } | null {
    if (combo === 3) return { label: '连消 ×3', color: '#FFE054' };
    if (combo === 5) return { label: '超爽 ×5', color: '#FF9F1C' };
    if (combo === 7) return { label: '暴走 ×7', color: '#FF4769' };
    if (combo === 10) return { label: '无双 ×10', color: '#C084FC' };
    if (combo >= 13 && (combo - 10) % 3 === 0) return { label: `神连 ×${combo}`, color: '#38BDF8' };
    return null;
}

/** Deterministic Daily Challenge Social Rank & Beat Percentile */
export function computeDailyPercentile(
    score: number,
    movesLeft: number,
    maxCombo: number
): { pct: number; grade: 'B' | 'A' | 'S' | 'SSS' } {
    const metric = score + movesLeft * 180 + maxCombo * 95;
    const pct = Math.max(58, Math.min(99, Math.round(56 + Math.min(43, metric / 115))));
    const grade = pct >= 95 ? 'SSS' : pct >= 86 ? 'S' : pct >= 74 ? 'A' : 'B';
    return { pct, grade };
}

/** WeChat Traffic-Master Ad Unit Configuration (offline-safe by default) */
export const BRICK_AD_CONFIG = {
    enabled: false,
    rewardedVideoUnitId: 'adunit-brick-out-reward-01',
    interstitialUnitId: 'adunit-brick-out-inter-01',
} as const;
