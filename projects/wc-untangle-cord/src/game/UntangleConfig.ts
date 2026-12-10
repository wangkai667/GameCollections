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
    /** Live procedural multi-track Lo-Fi synth groove tempo */
    SYNTH_BPM: 112,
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
    /** Haptic & live-uncross audio throttles */
    HAPTIC_THROTTLE_MS: 110,
    UNCROSS_AUDIO_THROTTLE_MS: 75,
    /** Extra moves granted on Revive */
    REVIVE_BONUS_MOVES: 5,
    /** Silent DDA mercy: after 2 consecutive fails on the SAME level, add +1 grace move (max +2) */
    DDA_FAIL_THRESHOLD: 2,
    DDA_MAX_BONUS_MOVES: 2,
    /** Pre-allocated zero-GC VFX pool caps */
    MAX_PARTICLES: 140,
    MAX_FLOAT_TEXTS: 16,
    MAX_RIPPLES: 12,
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

/** Offline-safe IAA Ad Reservation Switch (set enabled=true once WeChat traffic-owner ads are approved) */
export const UNTANGLE_AD_CONFIG = {
    enabled: false,
    rewardedVideoUnitId: '',
    interstitialUnitId: '',
    bannerUnitId: '',
};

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
            socketCount: occ + 2,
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
            socketCount: occ + 2,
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
            socketCount: occ + 2,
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

    // ── T6+ (Lv 30 .. ∞): 🔥 Endless Master Staircase (Dual Rings, 6 Ropes, T6..T∞!) ──
    const endlessIdx = tier - 6; // 0 for T6, 1 for T7, 2 for T8 ...
    const allShapes: readonly BoardShape[] = ['studio_grid', 'double_ring', 'hex_frame', 'circle_ring'];
    const shape = allShapes[(tier * 3 + sub) % allShapes.length];

    // Macro-step scaling across infinite tiers (caps safely inside touchable 13–14 socket board geometry!)
    const useSixRopes = sub >= 2 || endlessIdx >= 2;
    const ropeCount = useSixRopes ? 6 : 5;
    // With 6 ropes (12 sockets) + 1 empty = 13 sockets; with 5 ropes + 1 Y (11) + 1 empty = 12 sockets!
    const yCableCount = ropeCount === 6 ? (sub >= 4 && endlessIdx >= 1 ? 1 : 0) : sub >= 3 ? 2 : 1;
    const occ = (ropeCount - yCableCount) * 2 + yCableCount * 3;
    const emptySockets = sub === 0 && endlessIdx === 0 ? 2 : 1;
    const socketCount = Math.min(14, occ + emptySockets);

    // Dual Coupled Brass Rings (💍×2: Gold + Platinum!) kick in from T6 sub>=2 and all of T7+!
    const ringPairCount = sub >= 2 || endlessIdx >= 1 ? 2 : 1;
    const shortCordCount = shape === 'studio_grid' || shape === 'double_ring' ? 2 : 1;
    const shortMaxReach = Math.max(365, 392 - Math.min(3, endlessIdx) * 6 - sub * 4);
    const targetJackCount = Math.min(ropeCount, 3 + Math.floor((sub + Math.min(2, endlessIdx)) / 2));
    const pinnedEnds = Math.min(3, 1 + Math.floor((sub + 1 + Math.min(2, endlessIdx)) / 2));

    // Strictly monotonic minMoves per sub-step (1->2->3->4->5) + macro climb across infinite tiers!
    const tierBaseMin = Math.min(7, 5 + Math.floor((endlessIdx + 1) / 2));
    const minOffsets = [0, 1, 2, 2, 3];
    const minMoves = Math.min(8, tierBaseMin + minOffsets[sub]);
    const maxMoves = Math.min(11, minMoves + (sub <= 1 ? 2 : 3));
    // Sub 0 gets +3 margin; sub 1..3 get +2; high-tier Boss climax (T8+ sub 4) tightens to +1 or +2!
    const moveSlack = sub === 0 ? 3 : isBoss && endlessIdx >= 3 ? 1 : 2;
    const tierTitle = tier === 6 ? '🔥双环宗师' : `∞ 无尽T${tier}`;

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
            tier === 6 && sub === 2 ? '💍×2 双金属束线环！金环与银环各自同步双爆' : null,
        socketCount,
        ropeCount,
        yCableCount,
        targetJackCount,
        shortCordCount,
        shortMaxReach,
        ringPairCount,
        pinnedEnds,
        scrambleMoves: 12 + Math.min(4, endlessIdx) + sub * 2,
        minMoves,
        maxMoves,
        moveSlack,
        minCrossings: Math.min(9, 5 + sub),
    };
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
