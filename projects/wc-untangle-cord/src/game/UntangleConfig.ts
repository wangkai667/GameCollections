/**
 * 《解开耳机线》 (Tangle Master 2.5D × Audio Patchbay v2.0) — Design Tokens, Soft-Body Physics & Level Progression.
 * Pure TypeScript (zero Laya dependency) so physics, BFS shortest-path solver & generator run headlessly in Node.
 */

export const DESIGN_W = 750;
export const DESIGN_H = 1334;

/** Vertical safe layout bands (9:16 750x1334, top-right x > 520, y < 112 reserved for WeChat capsule) */
export const LAYOUT = {
    topBarY: 54,
    statusStripY: 132,
    boardX: 38,
    boardY: 204,
    boardW: 674,
    boardH: 866,
    boardCenterX: 375,
    boardCenterY: 637,
    dockY: 1122,
} as const;

/** Named Soft-Body Physics & Game-Feel Constants (no magic numbers!) */
export const ROPE_FEEL = {
    /** Number of Verlet mass nodes per standard 2-end elastic rope */
    VERLET_NODES: 20,
    /** Number of Verlet mass nodes per branch of a 3-end Y-Earphone cable */
    Y_BRANCH_NODES: 10,
    /** Physics substeps per frame for rock-solid zero-jitter stability */
    VERLET_SUBSTEPS: 2,
    /** Distance constraint relaxation passes per substep */
    CONSTRAINT_ITERS: 6,
    /** Gentle downward sag gravity (px/s^2) when rope rests slack */
    ROPE_GRAVITY: 460,
    /** Velocity retention per 60Hz step (bouncy yet settles smoothly) */
    ROPE_DAMPING: 0.9,
    /** Slight extra slack ratio so resting ropes drape organically like real silicone cords */
    ROPE_SLACK_RATIO: 1.055,
    /** Extra pull-out slack during active dragging so rope swings smoothly behind finger */
    DRAG_SLACK_RATIO: 1.03,
    /** Soft node-to-node separation between crossing ropes so ropes visibly drape over each other */
    ROPE_REPEL_DIST: 20,
    ROPE_REPEL_STRENGTH: 0.14,
    /** 2.5D cylindrical rope thicknesses */
    ROPE_OUTLINE_W: 28,
    ROPE_BODY_W: 20,
    ROPE_HIGHLIGHT_W: 5.2,
    /** Chunky finger-friendly plug & socket geometry (player-favored generous touch hitboxes!) */
    SOCKET_RADIUS: 27,
    PLUG_RADIUS: 27,
    PLUG_PICK_RADIUS: 56,
    SOCKET_SNAP_RADIUS: 68,
    /** Gentle thumb-clear upward lift (px) when holding a plug so finger never hides the 3.5mm pin */
    DRAG_LIFT_OFFSET_Y: -22,
    /** Short coiled cable default physical max-reach (px) */
    SHORT_CORD_MAX_REACH: 390,
    /** Visual over-stretch elastic cap beyond maxStretch when player pulls hard */
    SHORT_CORD_OVERPULL_PX: 26,
    /** Center DJ Turntable Rotary Inner Dial geometry & spring spin feel */
    DIAL_RADIUS: 42,
    DIAL_HIT_RADIUS: 54,
    DIAL_SPIN_SEC: 0.28,
    /** Seamless one-handed Tap-to-Select thresholds alongside full Drag-and-Drop */
    TAP_SELECT_MAX_MS: 220,
    TAP_SELECT_MAX_DIST: 18,
    /** Smooth parabolic plug hop flight duration & peak lift for Tap-Select & Free Undo */
    PLUG_FLIGHT_SEC: 0.14,
    PLUG_FLIGHT_ARC_PX: 42,
    /** Live procedural multi-track Lo-Fi synth groove tempo */
    SYNTH_BPM: 112,
    /** Celebratory board-clear beat before Victory Modal glides in + star stagger */
    VICTORY_DELAY_SEC: 0.36,
    STAR_STAGGER_SEC: 0.15,
    /** Coupled Brass Ring shatter half-arc shard lifetime */
    RING_SHARD_DUR_SEC: 0.54,
    /** Brief settle delay after dropping a plug before checking clears */
    SETTLE_CHECK_SEC: 0.14,
    /** Micro-hitstop peak tension freeze on single snap vs cascade/ring burst (tactile snap punch!) */
    HITSTOP_SNAP_SEC: 0.032,
    HITSTOP_CASCADE_SEC: 0.052,
    /** Electric taut snap anticipation before untangled rope zips off */
    CLEAR_SNAP_SEC: 0.16,
    /** Slingshot zip-off animation duration */
    CLEAR_ZIP_SEC: 0.34,
    /** Domino stagger between cascading multi-rope clears */
    CASCADE_STAGGER_SEC: 0.16,
    /** Drop plug squash-and-stretch impact animation */
    PLUG_SQUASH_SEC: 0.24,
    /** Metallic bolted anchor rattle duration when tapped */
    PIN_SHAKE_SEC: 0.22,
    /** Socket click-in ripple ring expansion duration */
    RIPPLE_DUR_SEC: 0.28,
    /** Smooth board entrance settle duration */
    LEVEL_POP_SEC: 0.22,
    /** Fixed 60Hz simulation step & max accumulator substeps (identical physics on 60Hz / 120Hz / 144Hz!) */
    FIXED_DT_SEC: 1 / 60,
    MAX_FIXED_SUBSTEPS: 4,
    /** Clamped max frame dt (prevents spiral of death on tab resume) */
    MAX_DT_SEC: 0.05,
    /** Haptic & live-uncross/cord-brush audio throttles */
    HAPTIC_THROTTLE_MS: 110,
    UNCROSS_AUDIO_THROTTLE_MS: 75,
    CORD_BRUSH_THROTTLE_MS: 95,
    DRAG_MATERIAL_SPARK_MS: 68,
    TENSION_HEARTBEAT_SEC: 1.25,
    /** Extra moves granted on Revive & mid-game +3 lifeline */
    REVIVE_BONUS_MOVES: 5,
    ADD_MOVES_BONUS: 3,
    /** Silent DDA mercy: after 2 consecutive fails on the SAME level, add +1 grace move (max +2) */
    DDA_FAIL_THRESHOLD: 2,
    DDA_MAX_BONUS_MOVES: 2,
    /** Pre-allocated zero-GC VFX pool caps */
    MAX_PARTICLES: 140,
    MAX_FLOAT_TEXTS: 16,
    MAX_RIPPLES: 12,
    MAX_RING_SHARDS: 12,
} as const;

export type RopeColorId = 'coral' | 'cobalt' | 'sun' | 'mint' | 'tangerine' | 'violet' | 'sky' | 'berry';

export type PlugStyle = 'earbud' | 'jack35' | 'typec' | 'usba';

export type RopeKind = 'standard' | 'y_earphone';

export type RopeEndId = 'A' | 'B' | 'C';

export type BoardShape = 'dual_rail' | 'studio_grid' | 'circle_ring' | 'double_ring' | 'hex_frame';

export type SkinThemeId = 'toy' | 'denim' | 'wood' | 'powerstrip' | 'djdeck';

export type SkinPreference = 'auto' | SkinThemeId;

export const SKIN_CYCLE_ORDER: readonly SkinPreference[] = ['auto', 'toy', 'denim', 'wood', 'powerstrip', 'djdeck'];

export const SKIN_PREF_LABELS: Record<SkinPreference, string> = {
    auto: '自动',
    toy: '陶瓷',
    denim: '牛仔',
    wood: '原木',
    powerstrip: '排插',
    djdeck: '打碟',
};

export interface RopeColorDef {
    readonly id: RopeColorId;
    readonly nameZh: string;
    readonly base: string;
    readonly shade: string;
    readonly highlight: string;
    readonly rib: string;
    readonly capTop: string;
    readonly capLip: string;
}

/** 8 juicy tactile silicone-cord hues with rich cylindrical shading */
export const ROPE_COLORS: readonly RopeColorDef[] = [
    {
        id: 'coral',
        nameZh: '朱砂红',
        base: '#EF4444',
        shade: '#B91C1C',
        highlight: '#FCA5A5',
        rib: '#DC2626',
        capTop: '#F87171',
        capLip: '#991B1B',
    },
    {
        id: 'cobalt',
        nameZh: '电光蓝',
        base: '#2563EB',
        shade: '#1D4ED8',
        highlight: '#93C5FD',
        rib: '#1E40AF',
        capTop: '#60A5FA',
        capLip: '#1E3A8A',
    },
    {
        id: 'sun',
        nameZh: '明柠黄',
        base: '#FACC15',
        shade: '#CA8A04',
        highlight: '#FEF9C3',
        rib: '#EAB308',
        capTop: '#FDE047',
        capLip: '#A16207',
    },
    {
        id: 'mint',
        nameZh: '薄荷绿',
        base: '#10B981',
        shade: '#047857',
        highlight: '#A7F3D0',
        rib: '#059669',
        capTop: '#34D399',
        capLip: '#065F46',
    },
    {
        id: 'tangerine',
        nameZh: '活力橙',
        base: '#F97316',
        shade: '#C2410C',
        highlight: '#FED7AA',
        rib: '#EA580C',
        capTop: '#FB923C',
        capLip: '#9A3412',
    },
    {
        id: 'violet',
        nameZh: '葡萄紫',
        base: '#8B5CF6',
        shade: '#6D28D9',
        highlight: '#DDD6FE',
        rib: '#7C3AED',
        capTop: '#A78BFA',
        capLip: '#5B21B6',
    },
    {
        id: 'sky',
        nameZh: '晴空青',
        base: '#06B6D4',
        shade: '#0E7490',
        highlight: '#A5F3FC',
        rib: '#0891B2',
        capTop: '#22D3EE',
        capLip: '#155E75',
    },
    {
        id: 'berry',
        nameZh: '霓虹洋红',
        base: '#D946EF',
        shade: '#A21CAF',
        highlight: '#F5D0FE',
        rib: '#C026D3',
        capTop: '#E879F9',
        capLip: '#86198F',
    },
];

export const ROPE_COLOR_MAP: Record<RopeColorId, RopeColorDef> = ROPE_COLORS.reduce(
    (acc, c) => {
        acc[c.id] = c;
        return acc;
    },
    {} as Record<RopeColorId, RopeColorDef>
);

/** Colorblind-accessible channel index (1..8) paired 1-to-1 with each RopeColorId */
export const ROPE_COLOR_CHANNEL: Record<RopeColorId, number> = {
    coral: 1,
    cobalt: 2,
    sun: 3,
    mint: 4,
    tangerine: 5,
    violet: 6,
    sky: 7,
    berry: 8,
};

export interface SceneThemeUnlockDef {
    readonly id: SkinThemeId;
    readonly unlockLv: number;
    readonly earlyCostCoins: number;
    readonly tierTagZh: string;
}

/** Progressive Scene Theme Unlock Schedule (auto-unlocked by Big Tier OR early-unlockable with Coins!) */
export const SCENE_THEME_UNLOCKS: readonly SceneThemeUnlockDef[] = [
    { id: 'toy', unlockLv: 1, earlyCostCoins: 0, tierTagZh: '初始' },
    { id: 'denim', unlockLv: 10, earlyCostCoins: 180, tierTagZh: 'T2·Lv10' },
    { id: 'wood', unlockLv: 15, earlyCostCoins: 260, tierTagZh: 'T3·Lv15' },
    { id: 'powerstrip', unlockLv: 20, earlyCostCoins: 340, tierTagZh: 'T4·Lv20' },
    { id: 'djdeck', unlockLv: 25, earlyCostCoins: 420, tierTagZh: 'T5·Lv25' },
];

export const PLUG_STYLES: readonly PlugStyle[] = ['earbud', 'jack35', 'typec', 'usba'];

export const BOARD_SHAPE_LABELS: Record<BoardShape, string> = {
    dual_rail: '经典双排板',
    studio_grid: '调音矩阵板',
    circle_ring: '圆形转盘板',
    double_ring: '内外双环盘',
    hex_frame: '六角蜂巢板',
};

export interface ThemePalette {
    readonly id: SkinThemeId;
    readonly nameZh: string;
    readonly shortZh: string;
    readonly isDark: boolean;
    readonly bgTop: string;
    readonly bgDot: string;
    readonly boardTop: string;
    readonly boardLip: string;
    readonly boardInner: string;
    readonly boardGroove: string;
    readonly socketWell: string;
    readonly socketRim: string;
    readonly ink: string;
    readonly dockText: string;
    readonly panelTop: string;
    readonly panelLip: string;
    readonly accent: string;
}

export const THEME_PALETTES: Record<SkinThemeId, ThemePalette> = {
    toy: {
        id: 'toy',
        nameZh: '陶瓷洞洞板',
        shortZh: '陶瓷',
        isDark: false,
        bgTop: '#EEF4F9',
        bgDot: '#D3E1EC',
        boardTop: '#FFFFFF',
        boardLip: '#B8C9DA',
        boardInner: '#F4F8FC',
        boardGroove: '#DDE7F1',
        socketWell: '#C4D4E4',
        socketRim: '#8FA4BC',
        ink: '#1E293B',
        dockText: '#1E293B',
        panelTop: '#FFFFFF',
        panelLip: '#BDCCE0',
        accent: '#2563EB',
    },
    denim: {
        id: 'denim',
        nameZh: '牛仔裤兜',
        shortZh: '牛仔',
        isDark: true,
        bgTop: '#1A2D4A',
        bgDot: '#263F66',
        boardTop: '#2B4973',
        boardLip: '#152742',
        boardInner: '#243E63',
        boardGroove: '#1B3150',
        socketWell: '#14253D',
        socketRim: '#5A7CA8',
        ink: '#0F172A',
        dockText: '#F1F5F9',
        panelTop: '#F8FAFC',
        panelLip: '#94A3B8',
        accent: '#F59E0B',
    },
    wood: {
        id: 'wood',
        nameZh: '原木录音台',
        shortZh: '原木',
        isDark: false,
        bgTop: '#F6F0E4',
        bgDot: '#E2D6C1',
        boardTop: '#F1DEC2',
        boardLip: '#B79263',
        boardInner: '#E7CFA9',
        boardGroove: '#D6B98D',
        socketWell: '#9F7A4D',
        socketRim: '#7D5C36',
        ink: '#2E2318',
        dockText: '#2E2318',
        panelTop: '#FFFDF8',
        panelLip: '#C7B69B',
        accent: '#D97706',
    },
    powerstrip: {
        id: 'powerstrip',
        nameZh: '桌底排插',
        shortZh: '排插',
        isDark: false,
        bgTop: '#E4E7EC',
        bgDot: '#CBD2DC',
        boardTop: '#F8FAFC',
        boardLip: '#94A3B8',
        boardInner: '#E2E8F0',
        boardGroove: '#CBD5E1',
        socketWell: '#475569',
        socketRim: '#334155',
        ink: '#0F172A',
        dockText: '#0F172A',
        panelTop: '#FFFFFF',
        panelLip: '#94A3B8',
        accent: '#EF4444',
    },
    djdeck: {
        id: 'djdeck',
        nameZh: '黑金打碟台',
        shortZh: '打碟',
        isDark: true,
        bgTop: '#0B1120',
        bgDot: '#1E293B',
        boardTop: '#1E293B',
        boardLip: '#090D16',
        boardInner: '#131C2E',
        boardGroove: '#0F172A',
        socketWell: '#090E1A',
        socketRim: '#B45309',
        ink: '#090E1A',
        dockText: '#F8FAFC',
        panelTop: '#F8FAFC',
        panelLip: '#B45309',
        accent: '#F59E0B',
    },
};

/** Resolves effective scene theme from preference ('auto' evolves across Big Tiers & Daily Knot!) */
export function resolveEffectiveSkin(pref: SkinPreference, tier: number, isDaily: boolean): SkinThemeId {
    if (pref !== 'auto') return pref;
    if (isDaily) return 'djdeck';
    if (tier <= 1) return 'toy';
    if (tier === 2) return 'denim';
    if (tier === 3) return 'wood';
    if (tier === 4) return 'powerstrip';
    return 'djdeck';
}

/** Preview copy for the upcoming Big Tier & real-life scene unlock shown on Victory Modal! */
export function getNextTierPreview(currentTier: number): { nameZh: string; sceneZh: string } {
    if (currentTier <= 0) return { nameZh: 'T1 🎧三叉 + 🔄旋盘', sceneZh: '陶瓷洞洞板' };
    if (currentTier === 1) return { nameZh: 'T2 🔌卷曲短线', sceneZh: '牛仔裤兜' };
    if (currentTier === 2) return { nameZh: 'T3 💍金属束线环', sceneZh: '原木录音台' };
    if (currentTier === 3) return { nameZh: 'T4 🎛四维合流', sceneZh: '桌底排插' };
    if (currentTier === 4) return { nameZh: 'T5 🔩单孔极限', sceneZh: '黑金打碟台' };
    if (currentTier === 5) return { nameZh: 'T6 🔥双环宗师', sceneZh: '黑金打碟台' };
    if (currentTier === 6) return { nameZh: 'T7 🔐防尘盖宗师', sceneZh: '黑金打碟台' };
    return { nameZh: `T${currentTier + 1} ∞防尘无尽`, sceneZh: '黑金打碟台' };
}

// ============================================================================
// Offline Master Sticker Achievements & Milestone Quick-Jump Nodes
// ============================================================================

export type AchievementId =
    | 'first_clear'
    | 'combo_3'
    | 'dial_wizard'
    | 'ring_breaker'
    | 'streak_5'
    | 'star_collector'
    | 'tier_denim'
    | 'daily_master';

export interface AchievementDef {
    readonly id: AchievementId;
    readonly icon: string;
    readonly titleZh: string;
    readonly descZh: string;
    readonly color: string;
    /** Claimable offline Gold Coin bounty earned in the Hall of Honor (total pool: 680 coins!) */
    readonly rewardCoins: number;
}

export const ACHIEVEMENTS: readonly AchievementDef[] = [
    { id: 'first_clear', icon: '✨', titleZh: '初露锋芒', descZh: '丝滑解开第 1 关', color: '#10B981', rewardCoins: 40 },
    { id: 'combo_3', icon: '🔥', titleZh: '多米诺大师', descZh: '单步连环弹走 ×3', color: '#F97316', rewardCoins: 60 },
    { id: 'dial_wizard', icon: '🔄', titleZh: '搓盘魔术师', descZh: '旋盘单次弹走 2+ 线', color: '#2563EB', rewardCoins: 60 },
    { id: 'ring_breaker', icon: '💍', titleZh: '破环专家', descZh: '触发束线环同步双爆', color: '#F59E0B', rewardCoins: 80 },
    { id: 'streak_5', icon: '⚡', titleZh: '五连胜手感', descZh: '连续 5 关一次通关', color: '#8B5CF6', rewardCoins: 100 },
    { id: 'star_collector', icon: '⭐', titleZh: '三星收藏家', descZh: '累计获得 5 次三星', color: '#EAB308', rewardCoins: 100 },
    { id: 'tier_denim', icon: '👖', titleZh: '裤兜奇兵', descZh: '解锁 T2 牛仔裤兜', color: '#0284C7', rewardCoins: 120 },
    { id: 'daily_master', icon: '📅', titleZh: '每日宗师', descZh: '通关任意今日一结', color: '#EC4899', rewardCoins: 120 },
];

export interface TierMilestoneDef {
    readonly level: number;
    readonly tagZh: string;
    readonly titleZh: string;
    readonly subZh: string;
    readonly accent: string;
    /** Matching real-life tabletop material preview shown on Tier Quick-Jump cards */
    readonly sceneId: SkinThemeId;
}

export const TIER_MILESTONES: readonly TierMilestoneDef[] = [
    { level: 1, tagZh: 'Lv 1', titleZh: '新手启程', subZh: '软绳连爆 · 陶瓷板', accent: '#10B981', sceneId: 'toy' },
    { level: 5, tagZh: 'Lv 5', titleZh: 'T1 三叉耳机', subZh: 'Y型三端联动', accent: '#3B82F6', sceneId: 'toy' },
    { level: 7, tagZh: 'Lv 7', titleZh: 'T1 DJ 旋盘', subZh: '中央旋钮转内盘', accent: '#2563EB', sceneId: 'toy' },
    { level: 10, tagZh: 'Lv 10', titleZh: 'T2 牛仔裤兜', subZh: '弹簧短卷线接力', accent: '#0284C7', sceneId: 'denim' },
    { level: 15, tagZh: 'Lv 15', titleZh: 'T3 原木束线', subZh: '金属束线环双爆', accent: '#D97706', sceneId: 'wood' },
    { level: 20, tagZh: 'Lv 20', titleZh: 'T4 桌底排插', subZh: '四大机制合流', accent: '#EF4444', sceneId: 'powerstrip' },
    { level: 25, tagZh: 'Lv 25', titleZh: 'T5 黑金打碟', subZh: '单空孔极限腾挪', accent: '#8B5CF6', sceneId: 'djdeck' },
    { level: 30, tagZh: 'Lv 30', titleZh: 'T6 双环宗师', subZh: '金银双环 · Lv35防尘盖', accent: '#F59E0B', sceneId: 'djdeck' },
];

/** Commercial WeChat Traffic-Owner IAA Ad Placement Identifiers (Pass-Level First!) */
export type UntangleRewardSlot =
    | 'hint_refill'
    | 'snip_refill'
    | 'revive_moves'
    | 'extra_socket'
    | 'add_moves'
    | 'skip_level'
    | 'victory_double_coins'
    | 'skin_unlock'
    | 'skin_trial'
    | 'checkin_double';

export interface UntangleAdConfig {
    /**
     * Master IAA Ad Switch:
     * - false (default): 100% offline-playable mode (zero network/wx ad calls, zero AD clutter, instant helpers)
     * - true: activates real WeChat wx.createRewardedVideoAd / Interstitial / Banner / CustomAd flows!
     */
    enabled: boolean;
    /** Granular per-format toggles (only active when master `enabled === true`) */
    rewardedEnabled: boolean;
    interstitialEnabled: boolean;
    bannerEnabled: boolean;
    customAdEnabled: boolean;
    /** Anti-churn Interstitial pacing (never before Lv 4, >= 90s cooldown, every 3 clears) */
    interstitialMinLevel: number;
    interstitialCooldownSec: number;
    interstitialEveryNLevels: number;
    /** Default shared Rewarded Video unit ID (used unless a per-slot override is filled) */
    rewardedVideoUnitId: string;
    /** Optional per-placement Rewarded Video unit IDs for granular eCPM reporting in WeChat MP */
    rewardedSlotUnitIds: Partial<Record<UntangleRewardSlot, string>>;
    interstitialUnitId: string;
    bannerUnitId: string;
    customAdUnitId: string;
}

/**
 * Offline-Safe WeChat IAA Ad Configuration.
 * Once WeChat Traffic-Owner (流量主) is approved:
 *   1. Set `enabled: true`
 *   2. Fill `rewardedVideoUnitId` / `interstitialUnitId` / `bannerUnitId` from WeChat MP Console.
 */
export const UNTANGLE_AD_CONFIG: UntangleAdConfig = {
    enabled: false,
    rewardedEnabled: true,
    interstitialEnabled: true,
    bannerEnabled: false,
    customAdEnabled: false,
    interstitialMinLevel: 4,
    interstitialCooldownSec: 90,
    interstitialEveryNLevels: 3,
    rewardedVideoUnitId: '',
    rewardedSlotUnitIds: {},
    interstitialUnitId: '',
    bannerUnitId: '',
    customAdUnitId: '',
};

/** Soft-Currency Economy & IAA Refill Balance Tokens */
export const ECONOMY_CONFIG = {
    START_COINS: 80,
    START_HINTS: 2,
    START_SNIPS: 1,
    BOSS_CHEST_HINTS: 1,
    BOSS_EVEN_CHEST_SNIPS: 1,
    COIN_BASE_WIN: 20,
    COIN_PER_STAR: 10,
    COIN_PER_COMBO: 5,
    COIN_BOSS_BONUS: 25,
    COIN_DAILY_BONUS: 60,
    HINT_REFILL_COINS: 60,
    SNIP_REFILL_COINS: 80,
    EXTRA_SOCKET_COINS: 90,
    ADD_MOVES_COINS: 60,
    HINT_REFILL_AMOUNT: 2,
    SNIP_REFILL_AMOUNT: 1,
} as const;

/** Dynamic 2×~5× Victory Multiplier Gauge helper (shared identically by Renderer & Controller!) */
export function getVictoryMultiplierForPos(pos01: number): 2 | 3 | 5 {
    const p = Math.max(0, Math.min(1, pos01));
    if (p >= 0.4 && p <= 0.6) return 5;
    if (p >= 0.22 && p <= 0.78) return 3;
    return 2;
}

/** Smooth 0..1 sine-glide needle position at elapsed time `t` */
export function sampleVictoryGaugePos(timeSec: number): number {
    return 0.5 + 0.46 * Math.sin(timeSec * 3.1);
}

export type CordSkinId = 'silicone' | 'braided' | 'neon' | 'pearl' | 'metallic' | 'rainbow';

export type RarityTier = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export interface CordSkinDef {
    readonly id: CordSkinId;
    readonly nameZh: string;
    readonly descZh: string;
    readonly costCoins: number;
    readonly rarity: RarityTier;
    readonly accent: string;
    readonly adUnlockable: boolean;
    /** Cumulative rewarded video views required to permanently unlock without coins */
    readonly adUnlockSteps: number;
}

/** 6 Pure-Procedural Tactile Cord Material Skins (0 KB external images!) */
export const CORD_SKINS: readonly CordSkinDef[] = [
    {
        id: 'silicone',
        nameZh: '液态硅胶',
        descZh: '经典Q弹柔滑质感',
        costCoins: 0,
        rarity: 'common',
        accent: '#64748B',
        adUnlockable: false,
        adUnlockSteps: 0,
    },
    {
        id: 'braided',
        nameZh: '发烧编织',
        descZh: 'Hi-Fi人字尼龙纹',
        costCoins: 150,
        rarity: 'uncommon',
        accent: '#10B981',
        adUnlockable: true,
        adUnlockSteps: 2,
    },
    {
        id: 'neon',
        nameZh: '霓虹光缆',
        descZh: '赛博透光脉动芯',
        costCoins: 260,
        rarity: 'rare',
        accent: '#06B6D4',
        adUnlockable: true,
        adUnlockSteps: 2,
    },
    {
        id: 'pearl',
        nameZh: '糖果串珠',
        descZh: '高光弹珠串链感',
        costCoins: 380,
        rarity: 'epic',
        accent: '#D946EF',
        adUnlockable: true,
        adUnlockSteps: 3,
    },
    {
        id: 'metallic',
        nameZh: '钛金软管',
        descZh: '工业拉丝金属波纹',
        costCoins: 520,
        rarity: 'epic',
        accent: '#94A3B8',
        adUnlockable: true,
        adUnlockSteps: 3,
    },
    {
        id: 'rainbow',
        nameZh: '极光流光',
        descZh: '全息幻彩流光高光',
        costCoins: 680,
        rarity: 'legendary',
        accent: '#F59E0B',
        adUnlockable: true,
        adUnlockSteps: 4,
    },
];

export interface CheckInRewardDef {
    readonly day: number;
    readonly labelZh: string;
    readonly icon: string;
    readonly coins: number;
    readonly bonusHints?: number;
    readonly bonusSnips?: number;
    readonly unlockSkin?: CordSkinId;
}

/** 7-Day 100% Offline Daily Check-In Retention Ladder (Pass-Level Helper Supplies!) */
export const DAILY_CHECKIN_REWARDS: readonly CheckInRewardDef[] = [
    { day: 1, labelZh: '提示 +1', icon: '💡', coins: 40, bonusHints: 1 },
    { day: 2, labelZh: '剪刀 +1', icon: '✂', coins: 40, bonusSnips: 1 },
    { day: 3, labelZh: '提示 +2', icon: '💡', coins: 40, bonusHints: 2 },
    { day: 4, labelZh: '提示 +1 剪刀 +1', icon: '🎁', coins: 60, bonusHints: 1, bonusSnips: 1 },
    { day: 5, labelZh: '剪刀 +1', icon: '✂', coins: 60, bonusSnips: 1 },
    { day: 6, labelZh: '发烧编织线', icon: '🧶', coins: 80, bonusHints: 1, unlockSkin: 'braided' },
    { day: 7, labelZh: '极光流光限定', icon: '🌈', coins: 200, bonusHints: 2, bonusSnips: 1, unlockSkin: 'rainbow' },
];

export interface HelperLimits {
    readonly hint: number;
    readonly snip: number;
}

export const HELPER_LIMITS: HelperLimits = {
    hint: 2,
    snip: 1,
};

export interface TangleLevelConfig {
    readonly level: number;
    readonly seed: number;
    /** Big Tier index: 0 = Onboarding (Lv 1–4); T1 = Lv 5–9, T2 = Lv 10–14, T3 = Lv 15–19 ... T∞! */
    readonly tier: number;
    /** Micro-step index inside the current tier (1..4 in T0; 1..5 in T1..T∞, strictly ascending!) */
    readonly subStep: number;
    readonly shape: BoardShape;
    readonly badgeZh: string;
    /** True on the peak climax level (subStep 5) of every 5-level tier (Lv 9, 14, 19, 24, 29...) */
    readonly isBoss: boolean;
    /** True when the center DJ Turntable Rotary Inner Dial (🔄) is active on this double_ring board! */
    readonly hasRotaryDial: boolean;
    /** True when launched as the deterministic offline Daily Master Knot (📅 每日一结) */
    readonly isDaily?: boolean;
    readonly dailyDateKey?: string;
    /** Brief non-blocking mechanic cue shown on debut levels (disappears after 1st move) */
    readonly mechanicTipZh: string | null;
    readonly socketCount: number;
    /** Total cables (standard 2-end + y_earphone 3-end) */
    readonly ropeCount: number;
    /** Number of 3-end Y-Splitter Earphones (🎧) */
    readonly yCableCount: number;
    /** Number of cables that require plugging into a matching Colored Audio Jack (⚡) */
    readonly targetJackCount: number;
    /** Number of Coiled Short Cables with physical max-reach limit (🔌) */
    readonly shortCordCount: number;
    /** Max physical reach (px) for short coiled cords */
    readonly shortMaxReach: number;
    /** Number of Coupled Brass Ring pairs (💍: 1 or 2 pairs, each pair clasps 2 ropes to clear together!) */
    readonly ringPairCount: number;
    /** Number of bolted metal anchor ends (🔩) */
    readonly pinnedEnds: number;
    /** Number of Dust-Cap Locked Sockets (🔐: initially capped, auto-flips open after 1 rope clears!) */
    readonly cappedSocketCount?: number;
    /** Reverse scramble depth used during generation */
    readonly scrambleMoves: number;
    /** Guaranteed BFS-verified minimum move depth (anti-cheese floor!) */
    readonly minMoves: number;
    /** Target upper bound for solver verification */
    readonly maxMoves: number;
    /** Calibrated error margin above verifiedMinMoves */
    readonly moveSlack: number;
    /** Minimum initial crossings required */
    readonly minCrossings: number;
}

/**
 * Infinite Staircase Level Generator (Lv 1 .. ∞):
 * - Lv 1–4 (T0 Onboarding): Hand-crafted 1-move hook -> warmup -> ⚡ open jack -> ⚡ Huarongdao swap
 * - Starting at Lv 5, EVERY 5 LEVELS climbs 1 BIG TIER (T1, T2, T3 ... T∞):
 *   - T1 (Lv 5–9):   🎧 Y-Earphone Splitter Staircase
 *   - T2 (Lv 10–14): 🔌 Coiled Short Cable Staircase
 *   - T3 (Lv 15–19): 💍 Coupled Brass Ring Staircase
 *   - T4 (Lv 20–24): 🎛 All-4-Mechanics Fusion Staircase
 *   - T5 (Lv 25–29): 🔩 1-Empty-Socket Tight Pressure Staircase
 *   - T6 (Lv 30–34): 🔥 Dual Brass Rings + 6-Rope Master Staircase
 *   - T7+ (Lv 35..∞): Endless Escalating Master Tiers (unique deterministic seed for every level to ∞!)
 * - Within EVERY 5-level tier, sub-steps 1 -> 2 -> 3 -> 4 -> 5 strictly climb 1 MICRO-STEP per level!
 */
export function buildLevelConfig(level: number, customSeed?: number): TangleLevelConfig {
    const lv = Math.max(1, Math.floor(level));
    // Strong 32-bit Weyl/FNV avalanche mix so Lv 1..1,000,000+ all generate rich unique seeds!
    const seed = customSeed ?? (Math.imul(lv ^ (lv >>> 16), 0x9e3779b1) ^ 0x85ebca6b) >>> 0;

    // ── T0: Onboarding (Lv 1–4, all hand-crafted) ────────────────────────────
    if (lv === 1) {
        return {
            level: 1,
            seed,
            tier: 0,
            subStep: 1,
            shape: 'dual_rail',
            badgeZh: '拖动插头解交叉',
            isBoss: false,
            hasRotaryDial: false,
            mechanicTipZh: null,
            socketCount: 8,
            ropeCount: 3,
            yCableCount: 0,
            targetJackCount: 0,
            shortCordCount: 0,
            shortMaxReach: ROPE_FEEL.SHORT_CORD_MAX_REACH,
            ringPairCount: 0,
            pinnedEnds: 0,
            scrambleMoves: 1,
            minMoves: 1,
            maxMoves: 2,
            moveSlack: 3,
            minCrossings: 2,
        };
    }
    if (lv === 2) {
        return {
            level: 2,
            seed,
            tier: 0,
            subStep: 2,
            shape: 'dual_rail',
            badgeZh: '双排软绳热身',
            isBoss: false,
            hasRotaryDial: false,
            mechanicTipZh: null,
            socketCount: 10,
            ropeCount: 4,
            yCableCount: 0,
            targetJackCount: 0,
            shortCordCount: 0,
            shortMaxReach: ROPE_FEEL.SHORT_CORD_MAX_REACH,
            ringPairCount: 0,
            pinnedEnds: 0,
            scrambleMoves: 4,
            minMoves: 2,
            maxMoves: 4,
            moveSlack: 3,
            minCrossings: 3,
        };
    }
    if (lv === 3) {
        return {
            level: 3,
            seed,
            tier: 0,
            subStep: 3,
            shape: 'studio_grid',
            badgeZh: '⚡ 声道色孔初体验',
            isBoss: false,
            hasRotaryDial: false,
            mechanicTipZh: '⚡ 带闪电的线需 0 交叉并插进同色方块底座才会通电弹走',
            socketCount: 8,
            ropeCount: 3,
            yCableCount: 0,
            targetJackCount: 2,
            shortCordCount: 0,
            shortMaxReach: ROPE_FEEL.SHORT_CORD_MAX_REACH,
            ringPairCount: 0,
            pinnedEnds: 0,
            scrambleMoves: 4,
            minMoves: 2,
            maxMoves: 4,
            moveSlack: 3,
            minCrossings: 2,
        };
    }
    if (lv === 4) {
        return {
            level: 4,
            seed,
            tier: 0,
            subStep: 4,
            shape: 'studio_grid',
            badgeZh: '⚡ 灰孔借位换座',
            isBoss: false,
            hasRotaryDial: false,
            mechanicTipZh: '💡 两个色孔互相占坑！先借中间灰孔腾出位置',
            socketCount: 8,
            ropeCount: 3,
            yCableCount: 0,
            targetJackCount: 2,
            shortCordCount: 0,
            shortMaxReach: ROPE_FEEL.SHORT_CORD_MAX_REACH,
            ringPairCount: 0,
            pinnedEnds: 0,
            scrambleMoves: 5,
            minMoves: 3,
            maxMoves: 5,
            moveSlack: 3,
            minCrossings: 2,
        };
    }

    // ── Infinite 5-Level Staircase starting strictly at Lv 5! ────────────────
    const tier = Math.floor((lv - 5) / 5) + 1; // T1 = Lv 5..9, T2 = Lv 10..14, T3 = Lv 15..19 ... T∞
    const sub = (lv - 5) % 5; // 0..4 -> subStep 1..5
    const subStep = sub + 1;
    const isBoss = sub === 4;
    const tag = `T${tier}·${subStep}/5`;

    // ── T1 (Lv 5–9): 🎧 Y-Earphone Splitter Staircase ────────────────────────
    if (tier === 1) {
        if (sub === 0) {
            return {
                level: lv,
                seed,
                tier,
                subStep,
                shape: 'double_ring',
                badgeZh: `${tag} 🎧三叉初见`,
                isBoss: false,
                hasRotaryDial: false,
                mechanicTipZh: '🎧 Y型耳机三端联动，理顺全部三叉并归位才弹走',
                socketCount: 9,
                ropeCount: 3,
                yCableCount: 1,
                targetJackCount: 1,
                shortCordCount: 0,
                shortMaxReach: ROPE_FEEL.SHORT_CORD_MAX_REACH,
                ringPairCount: 0,
                pinnedEnds: 1,
                scrambleMoves: 5,
                minMoves: 3,
                maxMoves: 5,
                moveSlack: 3,
                minCrossings: 3,
            };
        }
        if (sub === 2) {
            return {
                level: lv,
                seed,
                tier,
                subStep,
                shape: 'double_ring',
                badgeZh: `${tag} 🔄旋钮初见`,
                isBoss: false,
                hasRotaryDial: true,
                mechanicTipZh: '🔄 点击中央 DJ 旋钮顺时针转动内盘，一键旋开乱麻！',
                socketCount: 10,
                ropeCount: 4,
                yCableCount: 0,
                targetJackCount: 1,
                shortCordCount: 0,
                shortMaxReach: ROPE_FEEL.SHORT_CORD_MAX_REACH,
                ringPairCount: 0,
                pinnedEnds: 2,
                scrambleMoves: 5,
                minMoves: 3,
                maxMoves: 5,
                moveSlack: 3,
                minCrossings: 3,
            };
        }
        const shapes: readonly BoardShape[] = ['double_ring', 'studio_grid', 'double_ring', 'studio_grid', 'hex_frame'];
        const yCount = sub === 4 ? 2 : 1;
        const ropeCount = 4;
        const occ = (ropeCount - yCount) * 2 + yCount * 3;
        return {
            level: lv,
            seed,
            tier,
            subStep,
            shape: shapes[sub],
            badgeZh: isBoss ? `🏆 ${tag} 双三叉阶顶` : `${tag} 🎧三叉进阶`,
            isBoss,
            hasRotaryDial: shapes[sub] === 'double_ring',
            mechanicTipZh: null,
            socketCount: shapes[sub] === 'hex_frame' ? Math.max(12, occ + 2) : occ + 2,
            ropeCount,
            yCableCount: yCount,
            targetJackCount: [1, 1, 2, 3, 3][sub],
            shortCordCount: 0,
            shortMaxReach: ROPE_FEEL.SHORT_CORD_MAX_REACH,
            ringPairCount: 0,
            pinnedEnds: 1,
            scrambleMoves: 6 + sub * 2,
            minMoves: [3, 3, 4, 4, 5][sub],
            maxMoves: [5, 6, 6, 7, 8][sub],
            moveSlack: sub >= 3 ? 2 : 3,
            minCrossings: 3 + sub,
        };
    }

    // ── T2 (Lv 10–14): 🔌 Coiled Short Cable Staircase ───────────────────────
    if (tier === 2) {
        if (sub === 0) {
            return {
                level: lv,
                seed,
                tier,
                subStep,
                shape: 'studio_grid',
                badgeZh: `${tag} 🔌卷线初见`,
                isBoss: false,
                hasRotaryDial: false,
                mechanicTipZh: '🔌 卷曲短线跨屏够不着！先挪中间孔再接力归位',
                socketCount: 10,
                ropeCount: 3,
                yCableCount: 0,
                targetJackCount: 1,
                shortCordCount: 1,
                shortMaxReach: 375,
                ringPairCount: 0,
                pinnedEnds: 0,
                scrambleMoves: 6,
                minMoves: 3,
                maxMoves: 5,
                moveSlack: 3,
                minCrossings: 1,
            };
        }
        const shapes: readonly BoardShape[] = ['studio_grid', 'studio_grid', 'studio_grid', 'double_ring', 'double_ring'];
        const ropeCount = sub >= 3 ? 5 : 4;
        const yCount = sub === 2 ? 1 : 0;
        const occ = (ropeCount - yCount) * 2 + yCount * 3;
        return {
            level: lv,
            seed,
            tier,
            subStep,
            shape: shapes[sub],
            badgeZh: isBoss ? `🏆 ${tag} 卷线阶顶` : `${tag} 🔌卷线接力`,
            isBoss,
            hasRotaryDial: shapes[sub] === 'double_ring',
            mechanicTipZh: null,
            socketCount: shapes[sub] === 'hex_frame' ? Math.max(12, occ + 2) : occ + 2,
            ropeCount,
            yCableCount: yCount,
            targetJackCount: [1, 2, 2, 3, 4][sub],
            shortCordCount: 2,
            shortMaxReach: 390 - sub * 5,
            ringPairCount: 0,
            pinnedEnds: sub >= 2 ? 1 : 0,
            scrambleMoves: 8 + sub * 2,
            minMoves: [3, 4, 4, 5, 6][sub],
            maxMoves: [5, 6, 7, 8, 9][sub],
            moveSlack: sub >= 3 ? 2 : 3,
            minCrossings: 3 + sub,
        };
    }

    // ── T3 (Lv 15–19): 💍 Coupled Brass Ring Staircase ───────────────────────
    if (tier === 3) {
        if (sub === 0) {
            return {
                level: lv,
                seed,
                tier,
                subStep,
                shape: 'double_ring',
                badgeZh: `${tag} 💍束线初见`,
                isBoss: false,
                hasRotaryDial: false,
                mechanicTipZh: '💍 金环套住两根线，单解一根不消，需两根同时理顺爆开',
                socketCount: 10,
                ropeCount: 3,
                yCableCount: 0,
                targetJackCount: 2,
                shortCordCount: 0,
                shortMaxReach: ROPE_FEEL.SHORT_CORD_MAX_REACH,
                ringPairCount: 1,
                pinnedEnds: 0,
                scrambleMoves: 6,
                minMoves: 3,
                maxMoves: 5,
                moveSlack: 3,
                minCrossings: 3,
            };
        }
        const shapes: readonly BoardShape[] = ['double_ring', 'studio_grid', 'hex_frame', 'double_ring', 'studio_grid'];
        const ropeCount = sub >= 3 ? 5 : 4;
        const yCount = sub === 2 ? 1 : 0;
        const occ = (ropeCount - yCount) * 2 + yCount * 3;
        return {
            level: lv,
            seed,
            tier,
            subStep,
            shape: shapes[sub],
            badgeZh: isBoss ? `🏆 ${tag} 束线阶顶` : `${tag} 💍束线双爆`,
            isBoss,
            hasRotaryDial: shapes[sub] === 'double_ring',
            mechanicTipZh: null,
            socketCount: shapes[sub] === 'hex_frame' ? Math.max(12, occ + 2) : occ + 2,
            ropeCount,
            yCableCount: yCount,
            targetJackCount: [2, 2, 2, 3, 4][sub],
            shortCordCount: sub >= 3 ? sub - 2 : 0,
            shortMaxReach: 388,
            ringPairCount: 1,
            pinnedEnds: sub >= 4 ? 2 : 1,
            scrambleMoves: 9 + sub * 2,
            minMoves: [3, 4, 5, 5, 6][sub],
            maxMoves: [5, 6, 7, 8, 9][sub],
            moveSlack: sub >= 3 ? 2 : 3,
            minCrossings: 4 + sub,
        };
    }

    // ── T4 (Lv 20–24): 🎛 All-4-Mechanics Fusion Staircase ───────────────────
    if (tier === 4) {
        const shapes: readonly BoardShape[] = ['studio_grid', 'double_ring', 'hex_frame', 'circle_ring', 'double_ring'];
        const ropeCount = sub >= 1 ? 5 : 4;
        const yCount = sub === 1 ? 0 : 1;
        const occ = (ropeCount - yCount) * 2 + yCount * 3;
        const empty = sub === 4 ? 1 : 2; // Final sub-step introduces 1-empty-socket pressure!
        return {
            level: lv,
            seed,
            tier,
            subStep,
            shape: shapes[sub],
            badgeZh: isBoss ? `🏆 ${tag} 四维合流阶顶` : `${tag} 🎛四维合流`,
            isBoss,
            hasRotaryDial: shapes[sub] === 'double_ring',
            mechanicTipZh: null,
            socketCount: Math.min(13, occ + empty),
            ropeCount,
            yCableCount: yCount,
            targetJackCount: [2, 3, 3, 4, 4][sub],
            shortCordCount: [1, 2, 1, 1, 2][sub],
            shortMaxReach: 392 - sub * 4,
            ringPairCount: 1,
            pinnedEnds: sub >= 3 ? 2 : 1,
            scrambleMoves: 10 + sub * 2,
            minMoves: [4, 5, 5, 6, 6][sub],
            maxMoves: [7, 8, 8, 9, 9][sub],
            moveSlack: sub >= 2 ? 2 : 3,
            minCrossings: 4 + sub,
        };
    }

    // ── T5 (Lv 25–29): 🔩 1-Empty-Socket High-Pressure Staircase ─────────────
    if (tier === 5) {
        const shapes: readonly BoardShape[] = ['studio_grid', 'double_ring', 'circle_ring', 'studio_grid', 'double_ring'];
        const ropeCount = sub === 0 ? 4 : 5;
        const yCount = sub === 1 ? 0 : sub === 4 ? 2 : 1;
        const occ = (ropeCount - yCount) * 2 + yCount * 3;
        return {
            level: lv,
            seed,
            tier,
            subStep,
            shape: shapes[sub],
            badgeZh: isBoss ? `🏆 ${tag} 单孔极限阶顶` : `${tag} 🔩单孔高压`,
            isBoss,
            hasRotaryDial: shapes[sub] === 'double_ring',
            mechanicTipZh: sub === 0 ? '🔩 本阶起全员单空孔极限腾挪，步步精算！' : null,
            socketCount: Math.min(13, occ + 1), // Strictly 1 single empty socket all tier!
            ropeCount,
            yCableCount: yCount,
            targetJackCount: [3, 3, 3, 4, 4][sub],
            shortCordCount: [1, 2, 1, 2, 1][sub],
            shortMaxReach: 390 - sub * 5,
            ringPairCount: 1,
            pinnedEnds: sub >= 2 ? 2 : 1,
            scrambleMoves: 11 + sub * 2,
            minMoves: [5, 5, 6, 6, 7][sub],
            maxMoves: [8, 8, 9, 9, 10][sub],
            moveSlack: sub >= 2 ? 2 : 3,
            minCrossings: 5 + Math.floor(sub * 0.8),
        };
    }

    // ── T6+ (Lv 30 .. ∞): 🔥 Endless Master Staircase (Dual Rings, Dust-Cap Sockets T7+, All 5 Shapes!) ──
    const endlessIdx = tier - 6; // 0 for T6, 1 for T7, 2 for T8 ...
    const allShapes: readonly BoardShape[] =
        tier >= 7
            ? ['studio_grid', 'double_ring', 'hex_frame', 'circle_ring', 'dual_rail']
            : ['studio_grid', 'double_ring', 'hex_frame', 'circle_ring'];
    const shape = allShapes[(tier * 3 + sub) % allShapes.length];

    // T7+ (Lv 35+) debuts Dust-Cap Locked Sockets (🔐: 1 socket stays capped until 1st rope clears!)
    const cappedSocketCount = tier >= 7 ? 1 : 0;

    // Macro-step scaling across infinite tiers (caps safely inside touchable 13–14 socket board geometry!)
    const useSixRopes = (sub >= 2 || endlessIdx >= 2) && !(cappedSocketCount > 0 && shape === 'dual_rail' && sub === 4);
    const ropeCount = useSixRopes ? 6 : 5;
    // With cappedSocketCount=1 we guarantee >= 2 empty sockets (1 open + 1 dust-capped) inside 14 sockets!
    const yCableCount =
        ropeCount === 6
            ? cappedSocketCount > 0
                ? 0
                : sub >= 4 && endlessIdx >= 1
                  ? 1
                  : 0
            : sub >= 3 && cappedSocketCount === 0
              ? 2
              : 1;
    const occ = (ropeCount - yCableCount) * 2 + yCableCount * 3;
    const minEmpty = cappedSocketCount > 0 ? 2 : sub === 0 && endlessIdx === 0 ? 2 : 1;
    let socketCount = Math.min(14, occ + minEmpty);
    if (shape === 'dual_rail' && socketCount % 2 === 1) {
        socketCount = Math.min(14, socketCount + 1);
    }
    if (shape === 'hex_frame' && socketCount < 12) {
        socketCount = 12;
    }

    // Dual Coupled Brass Rings (💍×2: Gold + Platinum!) kick in from T6 sub>=2 and all of T7+!
    const ringPairCount = sub >= 2 || endlessIdx >= 1 ? 2 : 1;
    const shortCordCount =
        shape === 'dual_rail' ? 0 : shape === 'studio_grid' || shape === 'double_ring' ? 2 : 1;
    const shortMaxReach = Math.max(365, 392 - Math.min(3, endlessIdx) * 6 - sub * 4);
    const maxTargetJacks = yCableCount >= 1 && ringPairCount >= 2 ? 4 : Math.min(5, ropeCount);
    const targetJackCount = Math.min(maxTargetJacks, 3 + Math.floor((sub + Math.min(2, endlessIdx)) / 2));
    const pinnedEnds = Math.min(3, 1 + Math.floor((sub + 1 + Math.min(2, endlessIdx)) / 2));

    // Strictly monotonic minMoves per sub-step (1->2->3->4->5) + macro climb across infinite tiers!
    const tierBaseMin = Math.min(7, 5 + Math.floor((endlessIdx + 1) / 2));
    const minOffsets = [0, 1, 2, 2, 3];
    const minMoves = Math.min(8, tierBaseMin + minOffsets[sub]);
    const maxMoves = Math.min(11, minMoves + (sub <= 1 ? 2 : 3));
    // Sub 0 gets +3 margin; sub 1..3 get +2; high-tier Boss climax (T8+ sub 4) tightens to +1 or +2!
    const moveSlack = sub === 0 ? 3 : isBoss && endlessIdx >= 3 ? 1 : 2;
    const tierTitle = tier === 6 ? '🔥双环宗师' : tier === 7 ? '🔐防尘盖宗师' : `∞ 无尽T${tier}`;

    return {
        level: lv,
        seed,
        tier,
        subStep,
        shape,
        badgeZh: isBoss ? `🏆 ${tag} 阶顶突破` : `${tag} ${tierTitle}`,
        isBoss,
        hasRotaryDial: shape === 'double_ring',
        mechanicTipZh:
            tier === 6 && sub === 2
                ? '💍×2 双金属束线环！金环与银环各自同步双爆'
                : tier === 7 && sub === 0
                  ? '🔐 灰孔防尘盖：先解开 1 根线，防尘盖自动弹开释放空孔！'
                  : null,
        socketCount,
        ropeCount,
        yCableCount,
        targetJackCount,
        shortCordCount,
        shortMaxReach,
        ringPairCount,
        pinnedEnds,
        cappedSocketCount,
        scrambleMoves: 12 + Math.min(4, endlessIdx) + sub * 2,
        minMoves,
        maxMoves,
        moveSlack,
        minCrossings: Math.min(9, 5 + sub),
    };
}

export type StreakFlameTier = 0 | 1 | 2 | 3;

/** Progressive 3-Tier In-Game Win-Streak Flame Atmosphere & Musical Escalation Tokens */
export const STREAK_ATMOSPHERE = {
    TIER1_MIN: 2, // Warm Amber Flame (2..3 streak)
    TIER2_MIN: 4, // Blazing Coral-Gold Flame + Side-Rail Embers (4..6 streak)
    TIER3_MIN: 7, // Mythic Cyan-Gold Plasma Flame + Full Fever Groove (7+ streak)
    BPM_BASE: 112,
    BPM_TIER2: 116,
    BPM_TIER3: 120,
    SIDE_EMBER_COUNT: 10,
} as const;

export function getStreakFlameTier(winStreak: number): StreakFlameTier {
    if (winStreak >= STREAK_ATMOSPHERE.TIER3_MIN) return 3;
    if (winStreak >= STREAK_ATMOSPHERE.TIER2_MIN) return 2;
    if (winStreak >= STREAK_ATMOSPHERE.TIER1_MIN) return 1;
    return 0;
}

export function getStreakBpm(winStreak: number): number {
    const tier = getStreakFlameTier(winStreak);
    if (tier >= 3) return STREAK_ATMOSPHERE.BPM_TIER3;
    if (tier >= 2) return STREAK_ATMOSPHERE.BPM_TIER2;
    return STREAK_ATMOSPHERE.BPM_BASE;
}

// ============================================================================
// Offline Deterministic Daily Master Knot (📅 每日一结 — Zero Network Required!)
// ============================================================================

export function getTodayDateKey(date: Date = new Date()): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}${m}${d}`;
}

export function formatDailyDateShort(dateKey: string): string {
    if (dateKey.length !== 8) return dateKey;
    return `${dateKey.slice(4, 6)}.${dateKey.slice(6, 8)}`;
}

export function formatDailyDateFull(dateKey: string): string {
    if (dateKey.length !== 8) return dateKey;
    return `${dateKey.slice(0, 4)}.${dateKey.slice(4, 6)}.${dateKey.slice(6, 8)}`;
}

/**
 * Generates a 100% deterministic offline Daily Master Knot from YYYYMMDD so every player gets the
 * exact same tactical brain-teaser on the same calendar day without any server!
 */
export function buildDailyKnotConfig(dateKey: string = getTodayDateKey()): TangleLevelConfig {
    let hash = 2166136261 >>> 0;
    for (let i = 0; i < dateKey.length; i++) {
        hash ^= dateKey.charCodeAt(i);
        hash = Math.imul(hash, 16777619) >>> 0;
    }
    const seed = (hash ^ 0x5bd1e995) >>> 0;
    const useRotaryDeck = (seed & 1) === 0;
    const shape: BoardShape = useRotaryDeck ? 'double_ring' : 'studio_grid';
    const shortDate = formatDailyDateShort(dateKey);

    return {
        level: 0,
        seed,
        tier: 5,
        subStep: 5,
        shape,
        badgeZh: useRotaryDeck ? `📅 每日转盘 · ${shortDate}` : `📅 每日一结 · ${shortDate}`,
        isBoss: true,
        hasRotaryDial: useRotaryDeck,
        isDaily: true,
        dailyDateKey: dateKey,
        mechanicTipZh: useRotaryDeck
            ? '📅 今日限定 DJ 旋转大师结！巧用中央旋钮 + 色孔归位通关'
            : '📅 今日限定全机制大师结！挑战最少步数刷新纪录',
        socketCount: 12,
        ropeCount: 5,
        yCableCount: 1,
        targetJackCount: 3,
        shortCordCount: useRotaryDeck ? 1 : 2,
        shortMaxReach: 388,
        ringPairCount: 1,
        pinnedEnds: 1,
        scrambleMoves: 12,
        minMoves: 5,
        maxMoves: 9,
        moveSlack: 3,
        minCrossings: 5,
    };
}
