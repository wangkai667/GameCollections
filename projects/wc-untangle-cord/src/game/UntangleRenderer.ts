/**
 * 《解开耳机线》 (Tangle Master 2.5D × Audio Patchbay v2.0) — Tactile 2.5D Pegboard & Soft-Body Rope Renderer.
 * Renders:
 * - 5 architectural pegboard decks (Dual Rail, Studio Patchbay Grid, Circle Ring, Double Ring, Hex Frame)
 * - Ceramic Toy / Warm Woodshop dual themes
 * - Colored Target Audio Jacks (⚡) vs Neutral Gray Staging Holes + Short-Cord Max-Reach Arcs
 * - 5-pass cylindrical 2.5D Verlet ropes, True 3-End Y-Splitter Earphones (Main + L + R + floating Y-Hub),
 *   dynamic Spring-Coiled Short Cables (physically unwind as stretched!), Coupled Brass Rings (💍),
 *   Bolted Metal Anchors (🔩), live crossing sparks, animated Hint arc & crisp Title/Win/Fail modals.
 */
import {
    AchievementId,
    ACHIEVEMENTS,
    CORD_SKINS,
    CordSkinId,
    DAILY_CHECKIN_REWARDS,
    DESIGN_H,
    DESIGN_W,
    ECONOMY_CONFIG,
    getNextTierPreview,
    getStreakFlameTier,
    LAYOUT,
    PlugStyle,
    RarityTier,
    ROPE_COLOR_CHANNEL,
    ROPE_COLOR_MAP,
    ROPE_FEEL,
    RopeColorId,
    SCENE_THEME_UNLOCKS,
    SKIN_PREF_LABELS,
    SkinPreference,
    SkinThemeId,
    STREAK_ATMOSPHERE,
    StreakFlameTier,
    THEME_PALETTES,
    ThemePalette,
    TIER_MILESTONES,
} from './UntangleConfig';
import { RingRenderState, RopeEntity, SocketSlot, UntangleModel, VerletNode } from './UntangleModel';

export interface ParticleVfx {
    active: boolean;
    x: number;
    y: number;
    vx: number;
    vy: number;
    r: number;
    color: string;
    t: number;
    dur: number;
    isStar: boolean;
}

export interface FloatBubbleVfx {
    active: boolean;
    x: number;
    y: number;
    text: string;
    bg: string;
    fg: string;
    t: number;
    dur: number;
}

export interface SocketRippleVfx {
    active: boolean;
    x: number;
    y: number;
    color: string;
    t: number;
    dur: number;
}

/** Metallic half-arc shard flying outward when a Coupled Brass Ring (💍) shatters! */
export interface RingShardVfx {
    active: boolean;
    x: number;
    y: number;
    vx: number;
    vy: number;
    angle: number;
    vAngle: number;
    platinum: boolean;
    t: number;
    dur: number;
}

export interface ComboBannerState {
    active: boolean;
    combo: number;
    text: string;
    t: number;
    dur: number;
}

export interface BadgeToastState {
    active: boolean;
    icon: string;
    titleZh: string;
    color: string;
    t: number;
    dur: number;
}

export interface CareerStatsSnapshot {
    totalClears: number;
    total3Stars: number;
    maxCombo: number;
    maxStreak: number;
}

export type DrawerTab = 'none' | 'workshop' | 'badges' | 'tiers';

export interface UiHitRect {
    id: string;
    x: number;
    y: number;
    w: number;
    h: number;
}

export interface RenderContextState {
    time: number;
    skin: SkinThemeId;
    skinPref: SkinPreference;
    unlockedSceneThemes: ReadonlySet<SkinThemeId>;
    cordSkin: CordSkinId;
    ownedCordSkins: ReadonlySet<CordSkinId>;
    skinAdProgress: Readonly<Partial<Record<CordSkinId, number>>>;
    trialCordSkin: CordSkinId | null;
    coins: number;
    lastVictoryCoins: number;
    victoryDoubleClaimed: boolean;
    victoryMultiplier: number;
    adsEnabled: boolean;
    sfxEnabled: boolean;
    musicEnabled: boolean;
    hapticsEnabled: boolean;
    showTitle: boolean;
    showSettings: boolean;
    showCheckIn: boolean;
    canCheckInToday: boolean;
    checkInCount: number;
    titleAlpha: number;
    modalAlpha: number;
    /** Smooth 0..1 level pop-in settle progress */
    levelPop: number;
    bestLevel: number;
    winStreak: number;
    /** Saved win streak at risk on the Fail Modal (rescued cleanly when player revives!) */
    streakAtRisk: number;
    /** Gentle non-blocking lifeline pulse when player is idle >= 14s, undoing repeatedly, or low on moves */
    stuckPulse: boolean;
    /** Elapsed seconds since Victory Modal opened (drives sequential 1->2->3 Star pop-in!) */
    victoryRevealSec: number;
    /** Live crossings delta while actively dragging (negative = reducing tangles!) */
    dragCrossingDelta: number;
    pressId: string | null;
    /** Live 6-stem multi-track EQ visualizer levels (0..1) */
    eqLevels: readonly number[];
    stemMask: readonly boolean[];
    stemColors: readonly (RopeColorId | null)[];
    /** Offline Daily Knot status */
    dailyDateKey: string;
    dailyDoneToday: boolean;
    dailyBestMoves: number | null;
    /** Offline Master Badges, Cord Workshop & Tier Jump Drawer */
    drawerTab: DrawerTab;
    unlockedBadges: ReadonlySet<AchievementId>;
    claimedBadges: ReadonlySet<AchievementId>;
    unclaimedBadgeCount: number;
    careerStats: Readonly<CareerStatsSnapshot>;
    badgeToast: Readonly<BadgeToastState>;
    comboBanner: Readonly<ComboBannerState>;
    particles: readonly ParticleVfx[];
    floatBubbles: readonly FloatBubbleVfx[];
    ripples: readonly SocketRippleVfx[];
    ringShards: readonly RingShardVfx[];
    hitRects: UiHitRect[];
    /** Dynamic WeChat hardware safe-area & capsule right boundary in 750x1334 design coordinates */
    safeTopOffset: number;
    capsuleSafeRight: number;
    /** Full-viewport overscan rectangle in 750x1334 design coordinates (prevents 20:9 letterbox scrim gaps!) */
    overscanX: number;
    overscanY: number;
    overscanW: number;
    overscanH: number;
    /** True when bottom Banner Ad format is enabled so Title nav shifts up safely above Banner */
    bannerSafeBottom: boolean;
    /** Damped micro screen-shake offset (px) for tactile ring-shatter / 3x+ combo / snip punch */
    shakeX: number;
    shakeY: number;
    restartConfirmArmed: boolean;
    /** True when player is down to <= 2 moves and hasn't used the 1x mid-game +3 moves lifeline */
    canAddMoves: boolean;
    /** True on Fail Modal when skipping a hard-stuck level is offered (after revive used or >=2 fails) */
    canSkipLevel: boolean;
    /** Live tangle distortion ratio (0 = crystal clear / repaired, 1 = heavily tangled / noisy fault) */
    tangleRatio: number;
    /** Clear-board beat-drop radial shockwave timer (0.45 -> 0) */
    dropPulseTimer: number;
}

// ============================================================================
// Pure Laya.Graphics Helpers
// ============================================================================

const RAINBOW_PRISM: readonly string[] = ['#FEF08A', '#67E8F9', '#F0ABFC', '#86EFAC', '#FDBA74'];
const SWATCH_RAINBOW_PRISM: readonly string[] = ['#EF4444', '#F59E0B', '#10B981', '#06B6D4', '#8B5CF6', '#EC4899'];
const POLY_PLAY_SM = [0, -5, 8, 0, 0, 5];
const POLY_UNDO_ARROW = [0, 0, 9, -7, 9, 7];
const POLY_CREATOR_PLAY = [-9, -12, 13, 0, -9, 12];
const POLY_CREATOR_SHARE = [-13, -1, 13, -12, 5, 12, 0, 3];
const POLY_RELOAD_HEAD = [4, -4, -6, -1, 1, 6];
const POLY_DIAMOND_6 = [0, -6, 6, 0, 0, 6, -6, 0];

function drawRoundedRect(
    g: Laya.Graphics,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    fill?: string,
    stroke?: string,
    strokeW = 0
): void {
    const cr = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
    const hasStroke = Boolean(stroke && strokeW > 0);
    g.drawRoundRect(
        x,
        y,
        w,
        h,
        cr,
        cr,
        cr,
        cr,
        fill ?? null,
        hasStroke ? stroke : null,
        hasStroke ? strokeW : 0
    );
}

function drawAlpha(g: Laya.Graphics, alpha: number, fn: () => void): void {
    if (alpha <= 0.005) return;
    if (alpha >= 0.995) {
        fn();
        return;
    }
    g.save();
    g.alpha(alpha);
    fn();
    g.restore();
}

function drawCenteredText(g: Laya.Graphics, text: string, cx: number, y: number, font: string, color: string): void {
    g.fillText(text, cx, y, font, color, 'center');
}

/** Laya-safe pooled polygon vertex arrays (eliminates per-frame `pts = []` GC while preserving drawPoly references!) */
const _polyPool: number[][] = [];
let _polyPoolCursor = 0;

function resetPolyPool(): void {
    _polyPoolCursor = 0;
}

function allocPolyBuf(len: number): number[] {
    let buf = _polyPool[_polyPoolCursor++];
    if (!buf) {
        buf = new Array<number>(len);
        _polyPool[_polyPoolCursor - 1] = buf;
    } else {
        buf.length = len;
    }
    return buf;
}

function drawStarPolygon(
    g: Laya.Graphics,
    cx: number,
    cy: number,
    r: number,
    fill: string,
    stroke?: string,
    strokeW = 2.4
): void {
    const pts = allocPolyBuf(20);
    for (let i = 0; i < 10; i++) {
        const ang = -Math.PI * 0.5 + (i * Math.PI) / 5;
        const rad = i % 2 === 0 ? r : r * 0.46;
        pts[i * 2] = Math.cos(ang) * rad;
        pts[i * 2 + 1] = Math.sin(ang) * rad;
    }
    g.drawPoly(cx, cy, pts, fill, stroke, strokeW);
}

function drawLightningGlyph(g: Laya.Graphics, cx: number, cy: number, scale: number, fill: string, stroke?: string): void {
    const pts = allocPolyBuf(12);
    pts[0] = 2 * scale;
    pts[1] = -11 * scale;
    pts[2] = -7 * scale;
    pts[3] = 1 * scale;
    pts[4] = 0;
    pts[5] = 1 * scale;
    pts[6] = -3 * scale;
    pts[7] = 11 * scale;
    pts[8] = 7 * scale;
    pts[9] = -1 * scale;
    pts[10] = 0;
    pts[11] = -1 * scale;
    g.drawPoly(cx, cy, pts, fill, stroke, stroke ? 1.8 : 0);
}

/** Pure-Vector Lightbulb Icon for Check-In Hint Supply Cards (replaces inconsistent system emoji!) */
function drawHintBulbIcon(g: Laya.Graphics, cx: number, cy: number, s = 1): void {
    g.drawCircle(cx, cy - 4 * s, 11 * s, '#FACC15', '#0F172A', 1.8 * s);
    g.drawCircle(cx - 3.2 * s, cy - 7.5 * s, 3.2 * s, '#FEF9C3');
    drawRoundedRect(g, cx - 5.5 * s, cy + 5.5 * s, 11 * s, 5.5 * s, 2.2 * s, '#94A3B8', '#0F172A', 1.5 * s);
    g.drawLine(cx - 3.5 * s, cy + 12.5 * s, cx + 3.5 * s, cy + 12.5 * s, '#475569', 2.2 * s);
}

/** Pure-Vector Scissors Icon for Check-In Snip Supply Cards (replaces inconsistent system emoji!) */
function drawScissorBadgeIcon(g: Laya.Graphics, cx: number, cy: number, s = 1): void {
    g.drawLine(cx - 8 * s, cy + 6 * s, cx + 10 * s, cy - 10 * s, '#475569', 3.4 * s);
    g.drawLine(cx - 8 * s, cy - 6 * s, cx + 10 * s, cy + 10 * s, '#94A3B8', 3.4 * s);
    g.drawCircle(cx, cy, 2.4 * s, '#0F172A');
    g.drawCircle(cx - 9 * s, cy - 7 * s, 5 * s, '#FEF3C7', '#D97706', 2.2 * s);
    g.drawCircle(cx - 9 * s, cy + 7 * s, 5 * s, '#FEF3C7', '#D97706', 2.2 * s);
}

function drawDashedCircle(
    g: Laya.Graphics,
    cx: number,
    cy: number,
    radius: number,
    color: string,
    lineW: number,
    dashes = 36
): void {
    const step = (Math.PI * 2) / dashes;
    for (let i = 0; i < dashes; i += 2) {
        const a0 = i * step;
        const a1 = (i + 1.15) * step;
        g.drawLine(
            cx + Math.cos(a0) * radius,
            cy + Math.sin(a0) * radius,
            cx + Math.cos(a1) * radius,
            cy + Math.sin(a1) * radius,
            color,
            lineW
        );
    }
}

function easeOutBack(t: number): number {
    const u = Math.max(0, Math.min(1, t));
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2);
}

/** Pure-Vector Gleaming 2.5D Gold Coin Icon (identical vivid gold across iOS/Android/WeChat/Chrome!) */
function drawGoldCoinIcon(g: Laya.Graphics, cx: number, cy: number, r: number): void {
    g.drawCircle(cx, cy + Math.max(1.5, r * 0.14), r, '#B45309', '#0F172A', Math.max(1.6, r * 0.14));
    g.drawCircle(cx, cy, r, '#F59E0B', '#0F172A', Math.max(1.6, r * 0.14));
    g.drawCircle(cx, cy, r * 0.74, '#FDE047', '#D97706', Math.max(1.2, r * 0.1));
    g.drawCircle(cx - r * 0.24, cy - r * 0.24, r * 0.24, '#FEF9C3');
    // Subtle embossed center diamond facet
    const d = r * 0.32;
    const pts = allocPolyBuf(8);
    pts[0] = 0;
    pts[1] = -d;
    pts[2] = d * 0.75;
    pts[3] = 0;
    pts[4] = 0;
    pts[5] = d;
    pts[6] = -d * 0.75;
    pts[7] = 0;
    g.drawPoly(cx, cy, pts, '#D97706');
}

/** Pure-Vector Vibrant Emerald Claimed Checkmark Badge (replaces muddy system emoji!) */
function drawCheckBadgeIcon(g: Laya.Graphics, cx: number, cy: number, r: number): void {
    g.drawCircle(cx, cy + 2, r, '#047857', '#0F172A', 2.2);
    g.drawCircle(cx, cy, r, '#10B981', '#0F172A', 2.2);
    g.save();
    g.alpha(0.35);
    g.drawCircle(cx - r * 0.24, cy - r * 0.28, r * 0.3, '#FFFFFF');
    g.restore();
    g.drawLine(cx - r * 0.38, cy + r * 0.02, cx - r * 0.08, cy + r * 0.34, '#FFFFFF', Math.max(3, r * 0.2));
    g.drawLine(cx - r * 0.08, cy + r * 0.34, cx + r * 0.44, cy - r * 0.3, '#FFFFFF', Math.max(3, r * 0.2));
}

/** Full-viewport atmospheric scrim covering 20:9 / ultra-tall / iPad overscan seamlessly */
function drawFullscreenScrim(g: Laya.Graphics, ctx: RenderContextState, alpha: number, color: string): void {
    if (alpha <= 0.005) return;
    g.save();
    g.alpha(alpha);
    g.drawRect(ctx.overscanX, ctx.overscanY, ctx.overscanW, ctx.overscanH, color);
    g.restore();
}

/** Pure-Vector CADPA 8+ Age Rating Badge (WeChat Mini-Game submission compliance!) */
function drawCadpaAgeBadge(g: Laya.Graphics, x: number, y: number): void {
    const w = 60;
    const h = 72;
    drawRoundedRect(g, x, y, w, h, 10, '#FFFFFF', '#94A3B8', 1.6);
    drawRoundedRect(g, x + 3, y + 3, w - 6, 44, 7, '#16A34A');
    drawCenteredText(g, '8+', x + w * 0.5, y + 10, 'bold 26px PingFang SC', '#FFFFFF');
    drawCenteredText(g, 'CADPA', x + w * 0.5, y + 48, 'bold 9px PingFang SC', '#475569');
    drawCenteredText(g, '适龄提示', x + w * 0.5, y + 58, 'bold 10px PingFang SC', '#1E293B');
}

/** Crisp T1/T2 Display Text with Clean Vertical Drop-Shadow (zero dirty thick black strokes!) */
function drawShadowText(
    g: Laya.Graphics,
    text: string,
    cx: number,
    y: number,
    font: string,
    color: string,
    shadowColor = '#0F172A',
    shadowAlpha = 0.32,
    dy = 2
): void {
    if (shadowAlpha > 0.005) {
        g.save();
        g.alpha(shadowAlpha);
        g.fillText(text, cx, y + dy, font, shadowColor, 'center');
        g.restore();
    }
    g.fillText(text, cx, y, font, color, 'center');
}

/** Ornamental `━━ ◆ ━━` Section Divider for Commercial Lobby & Modals */
function drawHeaderDivider(g: Laya.Graphics, cx: number, y: number, halfW: number, color = '#CBD5E1', diamondCol = '#F59E0B'): void {
    g.drawLine(cx - halfW, y, cx - 14, y, color, 2);
    g.drawLine(cx + 14, y, cx + halfW, y, color, 2);
    g.drawPoly(cx, y, POLY_DIAMOND_6, diamondCol, '#0F172A', 1.4);
}

/** Pure-Vector Wrapped Gift Box Icon (replaces inconsistent system emoji!) */
function drawGiftBoxIcon(g: Laya.Graphics, cx: number, cy: number, s = 1): void {
    const bw = 20 * s;
    const bh = 15 * s;
    drawRoundedRect(g, cx - bw * 0.5, cy - bh * 0.25, bw, bh, 3 * s, '#EF4444', '#0F172A', 1.8 * s);
    drawRoundedRect(g, cx - bw * 0.58, cy - bh * 0.65, bw * 1.16, 6.5 * s, 2.5 * s, '#F87171', '#0F172A', 1.8 * s);
    g.drawRect(cx - 2.4 * s, cy - bh * 0.65, 4.8 * s, bh * 1.4, '#FDE047');
    g.drawCircle(cx - 4.2 * s, cy - bh * 0.85, 3.6 * s, '#FDE047', '#0F172A', 1.4 * s);
    g.drawCircle(cx + 4.2 * s, cy - bh * 0.85, 3.6 * s, '#FDE047', '#0F172A', 1.4 * s);
}

/** Pure-Vector Crisp Rewarded Video Play Slate Badge (replaces 🎬 emoji everywhere!) */
function drawVideoPlayIcon(g: Laya.Graphics, cx: number, cy: number, s = 1): void {
    const w = 22 * s;
    const h = 16 * s;
    drawRoundedRect(g, cx - w * 0.5, cy - h * 0.5, w, h, 4.5 * s, '#0F172A', '#FEF08A', 1.6 * s);
    const pts = allocPolyBuf(6);
    pts[0] = 0;
    pts[1] = -4.5 * s;
    pts[2] = 7.5 * s;
    pts[3] = 0;
    pts[4] = 0;
    pts[5] = 4.5 * s;
    g.drawPoly(cx - 2.2 * s, cy, pts, '#FEF08A');
}

/** Pure-Vector Mini Calendar Tile Icon (for Daily Master Knot!) */
function drawCalendarIcon(g: Laya.Graphics, cx: number, cy: number, s = 1): void {
    const w = 20 * s;
    const h = 20 * s;
    drawRoundedRect(g, cx - w * 0.5, cy - h * 0.45, w, h, 4 * s, '#FFFFFF', '#0F172A', 1.8 * s);
    drawRoundedRect(g, cx - w * 0.5, cy - h * 0.45, w, 6.5 * s, 3 * s, '#EF4444', '#0F172A', 1.4 * s);
    g.drawLine(cx - 5 * s, cy - h * 0.62, cx - 5 * s, cy - h * 0.25, '#0F172A', 2.2 * s);
    g.drawLine(cx + 5 * s, cy - h * 0.62, cx + 5 * s, cy - h * 0.25, '#0F172A', 2.2 * s);
    drawStarPolygon(g, cx, cy + 3.2 * s, 4.4 * s, '#F59E0B');
}

/** Pure-Vector 8-Tooth Machined Studio Gear Icon (for Settings!) */
function drawGearIcon(g: Laya.Graphics, cx: number, cy: number, r: number, fill: string, ink: string): void {
    for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        g.drawCircle(cx + Math.cos(a) * (r * 0.86), cy + Math.sin(a) * (r * 0.86), r * 0.28, fill, ink, 1.5);
    }
    g.drawCircle(cx, cy, r * 0.72, fill, ink, 1.8);
    g.drawCircle(cx, cy, r * 0.32, '#FFFFFF', ink, 1.6);
}

/** Pure-Vector Audiophile Cord Coil Icon (for Workshop Nav Tab!) */
function drawWorkshopIcon(g: Laya.Graphics, cx: number, cy: number, s = 1): void {
    g.drawCircle(cx, cy, 11 * s, undefined, '#0F172A', 5.2 * s);
    g.drawCircle(cx, cy, 11 * s, undefined, '#38BDF8', 2.8 * s);
    g.drawCircle(cx - 3.5 * s, cy - 3.5 * s, 4.5 * s, '#F43F5E', '#0F172A', 1.5 * s);
    g.drawCircle(cx + 5 * s, cy + 4 * s, 4.5 * s, '#FACC15', '#0F172A', 1.5 * s);
    g.drawCircle(cx + 5 * s, cy - 5 * s, 3.6 * s, '#10B981', '#0F172A', 1.4 * s);
}

/** Pure-Vector Rising 3-Step Staircase Icon (for Tier Milestones Nav Tab!) */
function drawLadderIcon(g: Laya.Graphics, cx: number, cy: number, s = 1): void {
    const bw = 6.5 * s;
    drawRoundedRect(g, cx - 12 * s, cy + 2 * s, bw, 9 * s, 2 * s, '#38BDF8', '#0F172A', 1.5 * s);
    drawRoundedRect(g, cx - 3.2 * s, cy - 4 * s, bw, 15 * s, 2 * s, '#3B82F6', '#0F172A', 1.5 * s);
    drawRoundedRect(g, cx + 5.6 * s, cy - 10 * s, bw, 21 * s, 2 * s, '#F59E0B', '#0F172A', 1.5 * s);
}

/** Pure-Vector Crisp Padlock Icon (for Board Extra Reserve Socket!) */
function drawPadlockIcon(g: Laya.Graphics, cx: number, cy: number, s = 1, col = '#FDE047'): void {
    g.drawCircle(cx, cy - 3.5 * s, 4.2 * s, undefined, col, 2.2 * s);
    drawRoundedRect(g, cx - 5.5 * s, cy - 2 * s, 11 * s, 8.5 * s, 2.2 * s, col, '#0F172A', 1.2 * s);
    g.drawCircle(cx, cy + 2 * s, 1.5 * s, '#0F172A');
}

/** Pure-Vector Circular Reload Arrow Icon (crisper than font glyph ↻!) */
function drawReloadIcon(g: Laya.Graphics, cx: number, cy: number, r: number, col: string): void {
    const segs = 12;
    const startA = -Math.PI * 0.25;
    const sweep = Math.PI * 1.55;
    for (let i = 0; i < segs; i++) {
        const a0 = startA + (i / segs) * sweep;
        const a1 = startA + ((i + 1) / segs) * sweep;
        g.drawLine(cx + Math.cos(a0) * r, cy + Math.sin(a0) * r, cx + Math.cos(a1) * r, cy + Math.sin(a1) * r, col, 3.0);
    }
    const endA = startA + sweep;
    const tx = cx + Math.cos(endA) * r;
    const ty = cy + Math.sin(endA) * r;
    g.drawPoly(tx, ty, POLY_RELOAD_HEAD, col);
}

/** Pure-Vector Intertwined Knot Loop Icon (for UGC "拧结出题" Creator Studio!) */
function drawKnotCreatorIcon(g: Laya.Graphics, cx: number, cy: number, s = 1): void {
    g.drawLine(cx - 11 * s, cy + 8 * s, cx + 11 * s, cy - 8 * s, '#38BDF8', 4.2 * s);
    g.drawLine(cx - 11 * s, cy - 8 * s, cx + 11 * s, cy + 8 * s, '#F59E0B', 4.2 * s);
    g.drawCircle(cx - 11 * s, cy + 8 * s, 3.6 * s, '#E0F2FE', '#0F172A', 1.4 * s);
    g.drawCircle(cx + 11 * s, cy - 8 * s, 3.6 * s, '#E0F2FE', '#0F172A', 1.4 * s);
    g.drawCircle(cx - 11 * s, cy - 8 * s, 3.6 * s, '#FEF08A', '#0F172A', 1.4 * s);
    g.drawCircle(cx + 11 * s, cy + 8 * s, 3.6 * s, '#FEF08A', '#0F172A', 1.4 * s);
    g.drawCircle(cx, cy, 3.8 * s, '#FFFFFF', '#0F172A', 1.4 * s);
}

/** Pure-Vector Zero-GC Gold Medallion Ribbon Icon (for Achievement Unlock Toast!) */
function drawMedalIcon(g: Laya.Graphics, cx: number, cy: number, s = 1): void {
    const rL = allocPolyBuf(8);
    rL[0] = -8 * s; rL[1] = -12 * s;
    rL[2] = -2 * s; rL[3] = -12 * s;
    rL[4] = 0; rL[5] = 2 * s;
    rL[6] = -6 * s; rL[7] = 2 * s;
    g.drawPoly(cx, cy - 2 * s, rL, '#EF4444', '#0F172A', 1.4 * s);

    const rR = allocPolyBuf(8);
    rR[0] = 8 * s; rR[1] = -12 * s;
    rR[2] = 2 * s; rR[3] = -12 * s;
    rR[4] = 0; rR[5] = 2 * s;
    rR[6] = 6 * s; rR[7] = 2 * s;
    g.drawPoly(cx, cy - 2 * s, rR, '#DC2626', '#0F172A', 1.4 * s);

    g.drawCircle(cx, cy + 4.5 * s, 9.5 * s, '#F59E0B', '#0F172A', 1.8 * s);
    g.drawCircle(cx, cy + 4.5 * s, 6.4 * s, '#FDE047');
    drawStarPolygon(g, cx, cy + 4.5 * s, 4.5 * s, '#D97706');
}

/** Pure-Vector Zero-GC Live Animated 3-Tier Win-Streak Flame Emblem (Amber -> Coral-Gold -> Mythic Cyan-Gold Plasma!) */
function drawStreakFlameIcon(
    g: Laya.Graphics,
    cx: number,
    cy: number,
    s = 1,
    time = 0,
    tier: StreakFlameTier = 1
): void {
    const sway = Math.sin(time * 9.5) * 1.8 * s;
    const flick = 1 + 0.08 * Math.sin(time * 13);
    const outerCol = tier >= 3 ? '#0EA5E9' : tier === 2 ? '#EF4444' : '#F59E0B';
    const midCol = tier >= 3 ? '#38BDF8' : tier === 2 ? '#F97316' : '#FBBF24';
    const coreCol = tier >= 3 ? '#FFFFFF' : '#FEF08A';
    const tipY = -12.5 * s * flick;

    const pOut = allocPolyBuf(18);
    pOut[0] = sway; pOut[1] = tipY;
    pOut[2] = 7.4 * s; pOut[3] = -2.4 * s;
    pOut[4] = 8.2 * s; pOut[5] = 4.2 * s;
    pOut[6] = 3.8 * s; pOut[7] = 9.2 * s;
    pOut[8] = 0; pOut[9] = 10.2 * s;
    pOut[10] = -4.2 * s; pOut[11] = 9.2 * s;
    pOut[12] = -8.2 * s; pOut[13] = 4.2 * s;
    pOut[14] = -7.0 * s; pOut[15] = -2.0 * s;
    pOut[16] = -3.0 * s; pOut[17] = -5.5 * s;
    g.drawPoly(cx, cy, pOut, outerCol, '#0F172A', 1.5 * s);

    const pMid = allocPolyBuf(12);
    pMid[0] = sway * 0.65; pMid[1] = -7.8 * s * flick;
    pMid[2] = 4.8 * s; pMid[3] = 0;
    pMid[4] = 4.5 * s; pMid[5] = 5.8 * s;
    pMid[6] = 0; pMid[7] = 7.6 * s;
    pMid[8] = -4.5 * s; pMid[9] = 5.8 * s;
    pMid[10] = -4.8 * s; pMid[11] = 0;
    g.drawPoly(cx, cy + 1.2 * s, pMid, midCol);

    const pCore = allocPolyBuf(8);
    pCore[0] = sway * 0.35; pCore[1] = -3.5 * s;
    pCore[2] = 2.7 * s; pCore[3] = 2.2 * s;
    pCore[4] = 0; pCore[5] = 5.4 * s;
    pCore[6] = -2.7 * s; pCore[7] = 2.2 * s;
    g.drawPoly(cx, cy + 2.8 * s, pCore, coreCol);

    if (tier >= 3) {
        g.drawCircle(cx + sway * 1.1, cy + tipY - 3.5 * s, 2.1 * s, '#FDE047');
    }
}

/** Commercial 5-Tier Rarity Visual Tokens (per game-ui-craft standard!) */
const RARITY_STYLES: Record<
    RarityTier,
    { labelZh: string; border: string; badgeBg: string; cardBg: string; cardWash: string; lip: string; hasShimmer: boolean }
> = {
    common: {
        labelZh: '普通',
        border: '#94A3B8',
        badgeBg: '#64748B',
        cardBg: '#FFFFFF',
        cardWash: '#F1F5F9',
        lip: '#CBD5E1',
        hasShimmer: false,
    },
    uncommon: {
        labelZh: '精良',
        border: '#10B981',
        badgeBg: '#059669',
        cardBg: '#F6FEF9',
        cardWash: '#DCFCE7',
        lip: '#86EFAC',
        hasShimmer: false,
    },
    rare: {
        labelZh: '稀有',
        border: '#06B6D4',
        badgeBg: '#0284C7',
        cardBg: '#F4FCFF',
        cardWash: '#E0F2FE',
        lip: '#7DD3FC',
        hasShimmer: true,
    },
    epic: {
        labelZh: '史诗',
        border: '#A855F7',
        badgeBg: '#7C3AED',
        cardBg: '#FAF5FF',
        cardWash: '#EDE9FE',
        lip: '#C4B5FD',
        hasShimmer: true,
    },
    legendary: {
        labelZh: '传说',
        border: '#F59E0B',
        badgeBg: '#D97706',
        cardBg: '#FFFDF2',
        cardWash: '#FEF3C7',
        lip: '#FCD34D',
        hasShimmer: true,
    },
};

/** Illuminated Dark-Glass Display Case Previewing Any of the 6 Procedural Cord Materials Live! */
function drawCordSwatchCase(
    g: Laya.Graphics,
    swX: number,
    swY: number,
    swW: number,
    swH: number,
    skinId: CordSkinId,
    accent: string,
    time: number
): void {
    // Deep recessed obsidian display window + metallic inner bezel + subtle studio glass streak
    drawRoundedRect(g, swX, swY, swW, swH, 14, '#0B1221', '#334155', 2.2);
    g.save();
    g.alpha(0.22);
    drawRoundedRect(g, swX + 3, swY + 3, swW - 6, swH * 0.42, 11, '#38BDF8');
    g.alpha(0.14);
    const streakPts = allocPolyBuf(8);
    streakPts[0] = 0;
    streakPts[1] = 0;
    streakPts[2] = 26;
    streakPts[3] = 0;
    streakPts[4] = 8;
    streakPts[5] = swH - 4;
    streakPts[6] = -18;
    streakPts[7] = swH - 4;
    g.drawPoly(swX + swW * 0.25, swY + 2, streakPts, '#FFFFFF');
    g.restore();

    const yMid = swY + swH * 0.5;
    const sx0 = swX + 24;
    const sx1 = swX + swW - 24;
    const span = sx1 - sx0;
    if (skinId === 'neon') {
        const pulse = 0.36 + 0.14 * Math.sin(time * 6);
        g.save();
        g.alpha(pulse);
        g.drawLine(sx0, yMid, sx1, yMid, '#22D3EE', 24);
        g.restore();
        g.drawLine(sx0, yMid, sx1, yMid, '#0E7490', 15);
        g.drawLine(sx0, yMid, sx1, yMid, '#A5F3FC', 7.5);
        g.drawLine(sx0, yMid, sx1, yMid, '#FFFFFF', 2.8);
        for (let c = 0; c < 2; c++) {
            const u = (time * 0.65 + c * 0.5) % 1;
            const ex = sx0 + u * span;
            g.save();
            g.alpha(0.55);
            g.drawCircle(ex, yMid, 9.5, '#67E8F9');
            g.restore();
            g.drawCircle(ex, yMid, 4.8, '#FFFFFF');
        }
    } else if (skinId === 'pearl') {
        g.drawLine(sx0, yMid, sx1, yMid, '#86198F', 11);
        const spotU = (time * 0.55) % 1;
        for (let k = 0; k <= 8; k++) {
            const frac = k / 8;
            const px = sx0 + frac * span;
            if (k > 0) {
                const mx = sx0 + ((k - 0.5) / 8) * span;
                g.drawLine(mx, yMid - 5.5, mx, yMid + 5.5, '#FDE047', 2.2);
            }
            const spot = Math.max(0, 1 - Math.abs(frac - spotU) * 4.5);
            g.drawCircle(px, yMid, 8.8 + spot * 1.1, '#D946EF', '#0F172A', 1.8);
            g.drawCircle(px, yMid - 1, 6.0, spot > 0.35 ? '#F5D0FE' : '#E879F9');
            g.drawCircle(px - 2.6, yMid - 2.6, 2.3 + spot * 1.2, '#FFFFFF');
        }
    } else if (skinId === 'metallic') {
        g.drawLine(sx0, yMid, sx1, yMid, '#475569', 16);
        const glintX = sx0 + ((time * 0.52) % 1) * span;
        for (let px = sx0 + 6; px < sx1 - 6; px += 10) {
            const nearGlint = Math.abs(px - glintX) < 18;
            g.drawLine(px, yMid - 6.5, px, yMid + 6.5, nearGlint ? '#FFFFFF' : '#E2E8F0', nearGlint ? 3.2 : 2.2);
        }
        g.drawLine(sx0, yMid - 3.8, sx1, yMid - 3.8, '#FFFFFF', 3.2);
    } else if (skinId === 'braided') {
        g.drawLine(sx0, yMid, sx1, yMid, '#059669', 16);
        const sheenX = sx0 + ((time * 0.42) % 1) * span;
        for (let px = sx0 + 8; px < sx1 - 8; px += 14) {
            const hot = Math.abs(px - sheenX) < 22;
            g.drawLine(px - 4, yMid - 5.5, px + 4, yMid + 5.5, hot ? '#FEF9C3' : '#FEF08A', hot ? 2.8 : 2.2);
            g.drawLine(px - 4, yMid + 5.5, px + 4, yMid - 5.5, '#A7F3D0', 2.0);
        }
    } else if (skinId === 'rainbow') {
        const segs = 12;
        const shift = Math.floor(time * 5);
        for (let k = 0; k < segs; k++) {
            const x0 = sx0 + (k / segs) * span;
            const x1 = sx0 + ((k + 1) / segs) * span;
            g.drawLine(x0, yMid, x1, yMid, SWATCH_RAINBOW_PRISM[(k + shift) % SWATCH_RAINBOW_PRISM.length], 15);
        }
        g.drawLine(sx0, yMid - 3.5, sx1, yMid - 3.5, '#FFFFFF', 2.8);
        for (let s = 0; s < 2; s++) {
            const u = (time * 0.48 + s * 0.5) % 1;
            const dx = sx0 + u * span;
            const dPts = allocPolyBuf(8);
            dPts[0] = 0; dPts[1] = -5.5;
            dPts[2] = 4; dPts[3] = 0;
            dPts[4] = 0; dPts[5] = 5.5;
            dPts[6] = -4; dPts[7] = 0;
            g.drawPoly(dx, yMid - 1, dPts, '#FFFFFF', '#FDE047', 1.2);
        }
    } else {
        g.drawLine(sx0, yMid, sx1, yMid, '#EF4444', 16);
        g.drawLine(sx0, yMid - 3.2, sx1, yMid - 3.2, '#FCA5A5', 4.2);
    }
    // Machined metallic audio plug caps on both ends
    g.drawCircle(sx0, yMid, 11, accent, '#FFFFFF', 2.2);
    g.drawCircle(sx0 - 2.5, yMid - 2.5, 2.8, '#FFFFFF');
    g.drawCircle(sx1, yMid, 11, accent, '#FFFFFF', 2.2);
    g.drawCircle(sx1 - 2.5, yMid - 2.5, 2.8, '#FFFFFF');
}

/** Modern Clean Casual Modal Card (Interface In Game style: soft elevation, crisp border, zero noisy rivets/heavy strokes) */
function drawArchitecturalPanel(
    g: Laya.Graphics,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    bodyFill: string,
    lipFill: string,
    _ink: string
): void {
    // 1. Soft wide ambient drop shadow + subtle tactile bottom edge
    g.save();
    g.alpha(0.16);
    drawRoundedRect(g, x, y + 16, w, h, r + 2, '#020617');
    g.alpha(0.08);
    drawRoundedRect(g, x - 4, y + 8, w + 8, h + 6, r + 4, '#020617');
    g.alpha(0.35);
    drawRoundedRect(g, x, y + 5, w, h, r, lipFill);
    g.restore();
    // 2. Pure clean card surface with delicate 1.6px tonal border
    drawRoundedRect(g, x, y, w, h, r, bodyFill, '#E2E8F0', 1.6);
    // 3. Subtle top edge catchlight
    g.save();
    g.alpha(0.9);
    drawRoundedRect(g, x + 28, y + 2, w - 56, 3, 1.5, '#FFFFFF');
    g.restore();
}

/** Clean Floating Header Pill (replaces bulky comic winged ribbons with sharp modern hierarchy) */
function drawWingedBanner(
    g: Laya.Graphics,
    cx: number,
    topY: number,
    w: number,
    h: number,
    fill: string,
    lip: string,
    _ink: string
): void {
    const x = cx - w * 0.5;
    const r = h * 0.5;
    g.save();
    g.alpha(0.16);
    drawRoundedRect(g, x, topY + 8, w, h, r, '#020617');
    g.restore();
    drawRoundedRect(g, x, topY + 4, w, h, r, lip);
    drawRoundedRect(g, x, topY, w, h, r, fill);
    g.save();
    g.alpha(0.18);
    drawRoundedRect(g, x + 14, topY + 3, w - 28, h * 0.42, r * 0.5, '#FFFFFF');
    g.restore();
}

/** Modern Flat-3D Tactile Primary CTA (zero heavy black outlines, soft lip, refined gloss & subtle shimmer) */
function drawCommercialCTA(
    g: Laya.Graphics,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    fill: string,
    lip: string,
    _ink: string,
    pressed: number,
    time: number,
    withShimmer = true
): void {
    // 1. Soft contact shadow
    g.save();
    g.alpha(0.16);
    drawRoundedRect(g, x + 1, y + 10, w, h, r, '#020617');
    g.restore();
    // 2. Clean darker bottom lip (depth without cartoon black ink!)
    drawRoundedRect(g, x, y + 5, w, h, r, lip);
    // 3. Vibrant main pill
    drawRoundedRect(g, x, y + pressed, w, h, r, fill);
    // 4. Delicate upper sheen
    g.save();
    g.alpha(0.16);
    drawRoundedRect(g, x + 10, y + 3 + pressed, w - 20, h * 0.42, Math.max(8, r - 6), '#FFFFFF');
    if (withShimmer) {
        const cycle = (time * 0.36) % 1;
        if (cycle < 0.28) {
            const p = cycle / 0.28;
            const sx = x + 32 + p * (w - 94);
            const shPts = allocPolyBuf(8);
            shPts[0] = 0;
            shPts[1] = 0;
            shPts[2] = 26;
            shPts[3] = 0;
            shPts[4] = 8;
            shPts[5] = h - 8;
            shPts[6] = -18;
            shPts[7] = h - 8;
            g.alpha(Math.sin(p * Math.PI) * 0.24);
            g.drawPoly(sx, y + 4 + pressed, shPts, '#FFFFFF');
        }
    }
    g.restore();
}

// ============================================================================
// Main 2.5D Soft-Body Audio Patchbay Renderer
// ============================================================================

export class UntangleRenderer {
    private _bgBuiltForSkin: SkinThemeId | null = null;
    private _boardCacheKey = '';
    private readonly _bgSprite: Laya.Sprite;
    private readonly _boardStaticSprite: Laya.Sprite;
    private readonly _boardSprite: Laya.Sprite;
    private readonly _ropeSprite: Laya.Sprite;
    private readonly _uiSprite: Laya.Sprite;
    /** Pre-allocated zero-GC scratch buffers avoiding per-frame allocations at 60/120Hz! */
    private readonly _visibleRopes: RopeEntity[] = [];
    private readonly _coilScratch: number[] = [];
    private readonly _tubeBufPool: number[][] = [];
    private _tubeBufCursor = 0;
    private readonly _flatScratchA: number[] = [];
    private readonly _flatScratchB: number[] = [];
    private readonly _flatScratchC: number[] = [];
    private readonly _scopeScratch: number[] = [];
    private readonly _rowYsScratch = new Set<number>();
    private readonly _waitingJackColorsScratch = new Set<RopeColorId>();
    private _lastBoardScale = -1;
    private _lastShakeX = 0;
    private _lastShakeY = 0;

    constructor(container: Laya.Sprite) {
        this._bgSprite = new Laya.Sprite();
        this._bgSprite.size(DESIGN_W, DESIGN_H);
        this._boardStaticSprite = new Laya.Sprite();
        this._boardStaticSprite.size(DESIGN_W, DESIGN_H);
        this._boardStaticSprite.pivot(LAYOUT.boardCenterX, LAYOUT.boardCenterY);
        this._boardStaticSprite.pos(LAYOUT.boardCenterX, LAYOUT.boardCenterY);
        this._boardSprite = new Laya.Sprite();
        this._boardSprite.pivot(LAYOUT.boardCenterX, LAYOUT.boardCenterY);
        this._boardSprite.pos(LAYOUT.boardCenterX, LAYOUT.boardCenterY);
        this._ropeSprite = new Laya.Sprite();
        this._ropeSprite.pivot(LAYOUT.boardCenterX, LAYOUT.boardCenterY);
        this._ropeSprite.pos(LAYOUT.boardCenterX, LAYOUT.boardCenterY);
        this._uiSprite = new Laya.Sprite();
        container.addChild(this._bgSprite);
        container.addChild(this._boardStaticSprite);
        container.addChild(this._boardSprite);
        container.addChild(this._ropeSprite);
        container.addChild(this._uiSprite);
    }

    /** WeChat wx.onMemoryWarning hook: trims pooled scratch buffers cleanly without thrashing GPU textures */
    public onMemoryWarning(): void {
        if (this._tubeBufPool.length > 32) this._tubeBufPool.length = 32;
        if (_polyPool.length > 32) _polyPool.length = 32;
    }

    public render(model: UntangleModel, ctx: RenderContextState): void {
        ctx.hitRects.length = 0;
        this._tubeBufCursor = 0;
        resetPolyPool();
        const theme = THEME_PALETTES[ctx.skin];

        if (this._bgBuiltForSkin !== ctx.skin) {
            this._bgBuiltForSkin = ctx.skin;
            this._buildBackdrop(theme);
        }

        // Rebuild bitmap-cached static pegboard chassis ONLY when scene/shape/row layout changes!
        let rowSig = '';
        if (model.config.shape === 'studio_grid') {
            this._rowYsScratch.clear();
            for (let i = 0; i < model.sockets.length; i++) {
                if (!model.sockets[i].isExtraSocket) this._rowYsScratch.add(model.sockets[i].y);
            }
            this._rowYsScratch.forEach((ry) => {
                rowSig += `${ry},`;
            });
        }
        const boardKey = `${ctx.skin}|${model.config.shape}|${model.hasRotaryDial ? 1 : 0}|${rowSig}`;
        if (this._boardCacheKey !== boardKey) {
            this._boardCacheKey = boardKey;
            this._buildStaticPegboard(model, theme);
        }

        // 1. 2.5D Pegboard Deck, Short-Cord Reach Arc, Recessed Audio Sockets & Click Ripples
        const popScale = ctx.levelPop < 0.999 ? 0.96 + 0.04 * easeOutBack(ctx.levelPop) : 1;
        if (popScale !== this._lastBoardScale) {
            this._lastBoardScale = popScale;
            this._boardStaticSprite.scale(popScale, popScale);
            this._boardSprite.scale(popScale, popScale);
            this._ropeSprite.scale(popScale, popScale);
        }
        if (ctx.shakeX !== this._lastShakeX || ctx.shakeY !== this._lastShakeY) {
            this._lastShakeX = ctx.shakeX;
            this._lastShakeY = ctx.shakeY;
            const bx = LAYOUT.boardCenterX + ctx.shakeX;
            const by = LAYOUT.boardCenterY + ctx.shakeY;
            this._boardStaticSprite.pos(bx, by);
            this._boardSprite.pos(bx, by);
            this._ropeSprite.pos(bx, by);
        }

        const bg = this._boardSprite.graphics;
        bg.clear();
        this._drawDynamicPegboard(bg, model, ctx, theme);
        this._drawShortCordReachRing(bg, model, ctx);
        this._drawSockets(bg, model, ctx, theme);
        if (model.hasRotaryDial) {
            this._drawCenterRotaryDial(bg, model, ctx, theme);
        }
        this._drawRipples(bg, ctx);
        if (ctx.dropPulseTimer > 0) {
            this._drawDropPulseWave(bg, ctx);
        }

        // 2. Soft-Body Elastic Ropes, Y-Earphones, Coiled Cords, Coupled Brass Rings & Sparks
        const rg = this._ropeSprite.graphics;
        rg.clear();
        this._drawMagneticDragTether(rg, model, ctx, theme);
        this._drawRopes(rg, model, ctx, theme);
        this._drawCoupledRings(rg, model, ctx, theme);
        this._drawRingShards(rg, ctx, theme);
        this._drawCrossingSparks(rg, model, ctx, theme);
        // Corner DJ Turntable button renders ABOVE ropes so droopy cords NEVER obscure the spin trigger!
        if (model.hasRotaryDial) {
            this._drawCornerRotaryDial(rg, model, ctx, theme);
        }
        if (model.status === 'playing' && !model.isCreatorMode && !ctx.showTitle && !model.activeHint) {
            this._drawWaitingJackGuides(rg, model, ctx, theme);
        }
        if (model.drag && !model.isCreatorMode && model.drag.hoverSocket !== null && model.drag.hoverClearCount >= 1) {
            this._drawHoverClearBadge(rg, model, ctx, theme);
        } else if (model.drag && !model.isCreatorMode && ctx.dragCrossingDelta < 0) {
            this._drawDragCrossingDeltaBadge(rg, model, ctx, theme);
        }
        if (model.activeHint && model.status === 'playing' && !ctx.showTitle && !model.drag) {
            this._drawHintArc(rg, model, ctx, theme);
        }
        this._drawParticles(rg, ctx, theme);

        // 3. Clean Minimal Gameplay HUD (hidden cleanly while in Commercial Title Lobby so no gameplay chrome leaks behind!)
        const ug = this._uiSprite.graphics;
        ug.clear();
        if (!ctx.showTitle || ctx.titleAlpha < 0.92) {
            this._drawTopBar(ug, model, ctx, theme);
            this._drawStatusStrip(ug, model, ctx, theme);
            this._drawBottomDock(ug, model, ctx, theme);
            this._drawSkinTrialRibbon(ug, model, ctx, theme);
        }

        if (model.snipMode && model.status === 'playing' && !ctx.showTitle) {
            this._drawSnipBanner(ug, ctx, theme);
        } else if (ctx.comboBanner.active && !ctx.showTitle && model.status === 'playing') {
            this._drawComboBanner(ug, ctx, theme);
        } else if (model.activeHint && model.status === 'playing' && !ctx.showTitle && !model.drag) {
            const hintCopy = model.getActiveHintCopyZh();
            if (hintCopy) this._drawHintGuidePill(ug, hintCopy, ctx, theme);
        } else if (
            model.config.mechanicTipZh &&
            model.movesUsed === 0 &&
            model.status === 'playing' &&
            !ctx.showTitle &&
            !model.drag &&
            !model.activeHint
        ) {
            this._drawMechanicTipPill(ug, model.config.mechanicTipZh, ctx, theme);
        }

        // Draw floating feedback bubbles strictly ABOVE banners/tips so zero text ever overlaps!
        this._drawFloatBubbles(ug, ctx, theme);

        // When opening modals/drawers FROM Title Lobby, keep the Lobby backdrop visible underneath for seamless continuity
        // Also let Title fade out smoothly after btn_start sets showTitle = false!
        if (ctx.titleAlpha > 0.01) {
            if (ctx.showTitle) ctx.hitRects.length = 0;
            this._drawTitleOverlay(ug, model, ctx, theme);
            if (!ctx.showTitle) {
                // Strip Title hitRects while fading out so gameplay is immediately responsive
                for (let i = ctx.hitRects.length - 1; i >= 0; i--) {
                    const id = ctx.hitRects[i].id;
                    if (
                        id === 'btn_start' ||
                        id === 'btn_daily' ||
                        id === 'btn_open_workshop_coin' ||
                        id === 'btn_open_badges_top' ||
                        id === 'btn_open_workshop' ||
                        id === 'btn_open_creator' ||
                        id === 'btn_open_checkin' ||
                        id === 'btn_open_tiers'
                    ) {
                        ctx.hitRects.splice(i, 1);
                    }
                }
            }
        }

        if (ctx.showSettings) {
            ctx.hitRects.length = 0;
            this._drawSettingsModal(ug, model, ctx, theme);
        } else if (ctx.showCheckIn) {
            ctx.hitRects.length = 0;
            this._drawCheckInModal(ug, ctx, theme);
        } else if (ctx.drawerTab !== 'none') {
            ctx.hitRects.length = 0;
            this._drawStudioDrawer(ug, model, ctx, theme);
        } else if (!ctx.showTitle && model.status !== 'playing' && ctx.modalAlpha > 0.01) {
            ctx.hitRects.length = 0;
            this._drawResultModal(ug, model, ctx, theme);
            // Suppress accidental clicks while modal is still popping in (stronger guard on Fail modal!)
            const lockThreshold = model.status === 'failed' ? 0.82 : 0.45;
            if (ctx.modalAlpha < lockThreshold) ctx.hitRects.length = 0;
        }

        // Sleek top Achievement Unlock Toast renders cleanly above gameplay & modals (non-blocking!)
        if (ctx.badgeToast.active) {
            this._drawBadgeToast(ug, ctx, theme);
        }
    }

    // ------------------------------------------------------------------------
    // Layer 1: 5 Procedural Real-Life Tabletop & Scene Backdrops (0 external images!)
    // ------------------------------------------------------------------------

    private _buildBackdrop(theme: ThemePalette): void {
        this._buildBackdropGraphics(theme);
        this._bgSprite.reCache();
    }

    private _buildBackdropGraphics(theme: ThemePalette): void {
        const g = this._bgSprite.graphics;
        g.clear();
        g.drawRect(0, 0, DESIGN_W, DESIGN_H, theme.bgTop);

        if (theme.id === 'denim') {
            // Subtle indigo denim diagonal twill weave + golden seam pocket lines (seamless edge transition on 20:9!)
            drawAlpha(g, 0.22, () => {
                for (let x = -DESIGN_H; x < DESIGN_W + 40; x += 26) {
                    g.drawLine(x, 0, x + DESIGN_H * 0.45, DESIGN_H, '#3B5E8F', 2);
                }
            });
            // Golden denim edge stitch lines inset cleanly from vertical edges
            drawAlpha(g, 0.55, () => {
                for (let y = 32; y < DESIGN_H - 32; y += 22) {
                    g.drawLine(14, y, 14, y + 11, '#F59E0B', 2.4);
                    g.drawLine(DESIGN_W - 14, y, DESIGN_W - 14, y + 11, '#F59E0B', 2.4);
                }
            });
            return;
        }

        if (theme.id === 'djdeck') {
            // Sleek obsidian night-studio deck with warm gold & cyan hairline studio grid
            drawAlpha(g, 0.24, () => {
                for (let x = 36; x < DESIGN_W; x += 62) {
                    g.drawLine(x, 24, x, DESIGN_H - 24, '#1E293B', 1.6);
                }
                for (let y = 36; y < DESIGN_H - 24; y += 62) {
                    g.drawLine(0, y, DESIGN_W, y, '#1E293B', 1.6);
                }
            });
            drawAlpha(g, 0.14, () => {
                g.drawCircle(DESIGN_W * 0.5, LAYOUT.boardCenterY, 370, undefined, '#F59E0B', 3);
                g.drawCircle(DESIGN_W * 0.5, LAYOUT.boardCenterY, 430, undefined, '#38BDF8', 2);
            });
            return;
        }

        if (theme.id === 'powerstrip') {
            // Crisp slate desk tiles underneath the surge protector power strip
            drawAlpha(g, 0.2, () => {
                for (let x = 0; x < DESIGN_W; x += 94) {
                    g.drawLine(x, 24, x, DESIGN_H - 24, '#94A3B8', 1.5);
                }
                for (let y = 48; y < DESIGN_H - 24; y += 94) {
                    g.drawLine(0, y, DESIGN_W, y, '#94A3B8', 1.5);
                }
            });
            return;
        }

        if (theme.id === 'wood') {
            // Warm studio oak woodgrain planks
            drawAlpha(g, 0.24, () => {
                for (let y = 26; y < DESIGN_H - 26; y += 28) {
                    g.drawLine(0, y, DESIGN_W, y + ((y % 56 === 26) ? 4 : -3), '#D4BFA0', 2);
                }
            });
            return;
        }

        // Default 'toy': bright ceramic tabletop polka dots (no hard top/bottom seam bars on 20:9!)
        const step = 30;
        for (let y = 28; y < DESIGN_H - 20; y += step) {
            for (let x = 22; x < DESIGN_W; x += step) {
                g.drawCircle(x, y, 2.0, theme.bgDot);
            }
        }
    }

    // ------------------------------------------------------------------------
    // Layer 2: 2.5D Extruded Pegboards (Bitmap-Cached Static Chassis + Live Dynamic Layer)
    // ------------------------------------------------------------------------

    private _buildStaticPegboard(model: UntangleModel, theme: ThemePalette): void {
        const g = this._boardStaticSprite.graphics;
        g.clear();
        const x = LAYOUT.boardX;
        const y = LAYOUT.boardY;
        const w = LAYOUT.boardW;
        const h = LAYOUT.boardH;
        const ink = theme.ink;
        const cx = LAYOUT.boardCenterX;
        const cy = LAYOUT.boardCenterY;

        g.save();
        g.alpha(theme.isDark ? 0.42 : 0.16);
        drawRoundedRect(g, x + 6, y + 20, w, h, 46, '#020617');
        g.restore();

        const outerBorderCol = theme.id === 'djdeck' ? '#D97706' : ink;
        drawRoundedRect(g, x, y + 12, w, h, 44, theme.boardLip, outerBorderCol, 3.2);
        drawRoundedRect(g, x, y, w, h, 44, theme.boardTop, outerBorderCol, 3.2);
        drawRoundedRect(g, x + 18, y + 18, w - 36, h - 36, 32, theme.boardInner, theme.boardGroove, 2.5);

        // Static scene-specific real-life tactile details (cached once into bitmap texture!)
        if (theme.id === 'denim') {
            const ix = x + 28;
            const iy = y + 28;
            const iw = w - 56;
            const ih = h - 56;
            g.save();
            g.alpha(0.85);
            for (let sx = ix + 16; sx < ix + iw - 16; sx += 22) {
                g.drawLine(sx, iy, sx + 11, iy, '#F59E0B', 2.6);
                g.drawLine(sx, iy + ih, sx + 11, iy + ih, '#F59E0B', 2.6);
            }
            for (let sy = iy + 16; sy < iy + ih - 16; sy += 22) {
                g.drawLine(ix, sy, ix, sy + 11, '#F59E0B', 2.6);
                g.drawLine(ix + iw, sy, ix + iw, sy + 11, '#F59E0B', 2.6);
            }
            g.restore();
            const corners: Array<[number, number]> = [
                [x + 42, y + 42],
                [x + w - 42, y + 42],
                [x + 42, y + h - 42],
                [x + w - 42, y + h - 42],
            ];
            for (let c = 0; c < corners.length; c++) {
                const [rx, ry] = corners[c];
                g.drawCircle(rx, ry, 10, '#B45309', '#0F172A', 2.2);
                g.drawCircle(rx, ry, 6, '#F59E0B', '#78350F', 1.6);
                g.drawCircle(rx - 2, ry - 2, 2, '#FEF08A');
            }
        } else if (theme.id === 'wood') {
            g.save();
            g.alpha(0.28);
            for (let wy = y + 54; wy < y + h - 40; wy += 46) {
                g.drawLine(x + 28, wy, x + w - 28, wy + ((wy % 92 === 0) ? 5 : -4), '#C69F6B', 2.4);
            }
            g.restore();
        } else if (theme.id === 'powerstrip') {
            g.save();
            g.alpha(0.55);
            for (let vy = y + 260; vy <= y + h - 260; vy += 24) {
                drawRoundedRect(g, x + 7, vy, 6, 12, 3, '#94A3B8');
                drawRoundedRect(g, x + w - 13, vy, 6, 12, 3, '#94A3B8');
            }
            g.restore();
            const swX = x + w - 98;
            const swY = y + 24;
            drawRoundedRect(g, swX, swY, 54, 24, 6, '#1E293B', '#0F172A', 2);
            g.drawCircle(swX + 42, swY + 12, 4, '#22C55E');
            g.save();
            g.alpha(0.42);
            g.fillText('220V · 2500W', x + 36, y + 29, 'bold 12px PingFang SC', '#64748B', 'left');
            g.restore();
        } else if (theme.id === 'djdeck') {
            g.save();
            g.alpha(0.24);
            for (let r = 80; r <= 290; r += 26) {
                g.drawCircle(cx, cy, r, undefined, '#334155', 1.4);
            }
            g.drawCircle(cx, cy, 296, undefined, '#D97706', 2.0);
            g.restore();
        }

        const shape = model.config.shape;
        if (shape === 'dual_rail') {
            const topY = y + 118;
            const botY = y + h - 118;
            drawRoundedRect(g, x + 44, topY - 40, w - 88, 80, 40, theme.boardGroove);
            drawRoundedRect(g, x + 44, botY - 40, w - 88, 80, 40, theme.boardGroove);
            g.save();
            g.alpha(0.45);
            g.drawCircle(cx, cy, 130, undefined, theme.boardGroove, 3);
            g.drawCircle(cx, cy, 52, undefined, theme.boardGroove, 2);
            g.restore();
        } else if (shape === 'studio_grid') {
            const rowYs = this._rowYsScratch;
            rowYs.clear();
            for (let i = 0; i < model.sockets.length; i++) {
                if (!model.sockets[i].isExtraSocket) rowYs.add(model.sockets[i].y);
            }
            rowYs.forEach((ry) => {
                drawRoundedRect(g, x + 48, ry - 38, w - 96, 76, 38, theme.boardGroove);
            });
            g.save();
            g.alpha(0.45);
            g.drawLine(cx - 165, y + 72, cx - 165, y + h - 72, theme.boardGroove, 3);
            g.drawLine(cx + 165, y + 72, cx + 165, y + h - 72, theme.boardGroove, 3);
            g.restore();
        } else if (shape === 'double_ring') {
            g.save();
            g.alpha(0.65);
            this._drawEllipsePoly(g, cx, cy, 262, 324, 48, theme.boardGroove, 42);
            g.restore();
            if (model.hasRotaryDial) {
                const platterFill = theme.id === 'djdeck' ? '#1E293B' : theme.isDark ? '#1B3457' : '#E2ECF5';
                const platterRim = theme.id === 'djdeck' ? '#F59E0B' : theme.accent;
                g.save();
                g.alpha(0.88);
                this._drawFilledEllipsePoly(g, cx, cy, 148, 170, 44, platterFill, platterRim, 3.2);
                g.restore();
                g.save();
                g.alpha(0.65);
                this._drawEllipsePoly(g, cx, cy, 114, 136, 36, theme.boardGroove, 32);
                g.restore();
            } else {
                g.save();
                g.alpha(0.65);
                this._drawEllipsePoly(g, cx, cy, 114, 136, 36, theme.boardGroove, 34);
                g.restore();
                g.save();
                g.alpha(0.45);
                g.drawCircle(cx, cy, 38, theme.boardGroove);
                g.drawCircle(cx, cy, 14, theme.boardLip);
                g.restore();
            }
        } else if (shape === 'circle_ring') {
            g.save();
            g.alpha(0.65);
            this._drawEllipsePoly(g, cx, cy, 258, 318, 48, theme.boardGroove, 42);
            g.drawCircle(cx, cy, 128, undefined, theme.boardGroove, 2.5);
            g.restore();
        } else {
            const pts: number[] = [];
            for (let v = 0; v < 6; v++) {
                const ang = -Math.PI * 0.5 + (v * Math.PI) / 3;
                pts.push(Math.cos(ang) * 266, Math.sin(ang) * 328);
            }
            g.drawPoly(cx, cy, pts, undefined, theme.boardGroove, 44);
            g.save();
            g.alpha(0.45);
            g.drawCircle(cx, cy, 118, undefined, theme.boardGroove, 2.5);
            g.restore();
        }

        this._boardStaticSprite.reCache();
    }

    /** Only draws live-animated pegboard overlays (LED pulses, DJ turntable spokes/streaks, snip frame!) */
    private _drawDynamicPegboard(
        g: Laya.Graphics,
        model: UntangleModel,
        ctx: RenderContextState,
        theme: ThemePalette
    ): void {
        const x = LAYOUT.boardX;
        const y = LAYOUT.boardY;
        const w = LAYOUT.boardW;
        const h = LAYOUT.boardH;
        const cx = LAYOUT.boardCenterX;
        const cy = LAYOUT.boardCenterY;

        if (theme.id === 'powerstrip') {
            const swX = x + w - 98;
            const swY = y + 24;
            const ledPulse = 0.78 + 0.22 * Math.sin(ctx.time * 5);
            g.save();
            g.alpha(ledPulse);
            drawRoundedRect(g, swX + 4, swY + 4, 28, 16, 4, '#EF4444');
            drawRoundedRect(g, swX + 8, swY + 6, 12, 5, 2, '#FCA5A5');
            g.restore();
        } else if (theme.id === 'djdeck') {
            g.save();
            g.alpha(0.08);
            const sa = ctx.time * 0.45;
            const beamPts = allocPolyBuf(6);
            beamPts[0] = 0;
            beamPts[1] = 0;
            beamPts[2] = Math.cos(sa) * 290;
            beamPts[3] = Math.sin(sa) * 290;
            beamPts[4] = Math.cos(sa + 0.35) * 290;
            beamPts[5] = Math.sin(sa + 0.35) * 290;
            g.drawPoly(cx, cy, beamPts, '#FEF08A');
            g.restore();
            for (let i = 0; i < 6; i++) {
                const ly = cy - 110 + i * 44;
                const active = ctx.stemMask[i];
                const lv = ctx.eqLevels[i] ?? 0;
                const ledCol = active ? (lv > 0.35 ? '#FACC15' : '#10B981') : '#334155';
                g.drawCircle(x + 10, ly, active ? 3.8 + lv * 1.4 : 2.8, ledCol);
                g.drawCircle(x + w - 10, ly, active ? 3.8 + lv * 1.4 : 2.8, ledCol);
            }
        }

        if (model.config.shape === 'double_ring' && model.hasRotaryDial) {
            const platterRim = theme.id === 'djdeck' ? '#F59E0B' : theme.accent;
            const stepAng = (Math.PI * 2) / Math.max(1, model.innerSocketCount);
            const spinVisual = model.dialTotalTurns * stepAng + model.dialAngleOffset;
            g.save();
            g.alpha(0.34);
            for (let k = 0; k < 6; k++) {
                const a = spinVisual + (k * Math.PI) / 3;
                g.drawLine(
                    cx + Math.cos(a) * 44,
                    cy + Math.sin(a) * 44,
                    cx + Math.cos(a) * 140,
                    cy + Math.sin(a) * 160,
                    platterRim,
                    2.4
                );
            }
            g.restore();

            if (Math.abs(model.dialAngleOffset) > 0.015) {
                const spinAlpha = Math.min(0.85, Math.abs(model.dialAngleOffset) * 0.75);
                g.save();
                g.alpha(spinAlpha);
                for (let s = 0; s < 3; s++) {
                    const baseA = spinVisual + (s * Math.PI * 2) / 3;
                    for (let k = 0; k < 5; k++) {
                        const a0 = baseA - k * 0.09;
                        const a1 = a0 - 0.085;
                        g.drawLine(
                            cx + Math.cos(a0) * 149,
                            cy + Math.sin(a0) * 171,
                            cx + Math.cos(a1) * 149,
                            cy + Math.sin(a1) * 171,
                            theme.id === 'djdeck' ? '#FEF08A' : '#38BDF8',
                            Math.max(1.5, 5.2 - k * 0.85)
                        );
                    }
                }
                g.restore();
            }
        }

        if (model.snipMode) {
            const pulse = 0.55 + 0.35 * Math.sin(ctx.time * 8);
            g.save();
            g.alpha(pulse);
            drawRoundedRect(g, x + 4, y + 4, w - 8, h - 8, 42, undefined, '#F59E0B', 6);
            g.restore();
        } else if (
            !model.isDailyMode &&
            !model.isCreatorMode &&
            !ctx.showTitle &&
            ctx.winStreak >= STREAK_ATMOSPHERE.TIER1_MIN
        ) {
            // Progressive 3-Tier In-Game Win-Streak Flame Atmosphere (non-intrusive outer rail rim & rising embers!)
            const sTier = getStreakFlameTier(ctx.winStreak);
            const breathe = 0.5 + 0.5 * Math.sin(ctx.time * (sTier >= 3 ? 6.5 : 4.5));
            const outerAuraCol = sTier >= 3 ? '#38BDF8' : sTier === 2 ? '#F97316' : '#F59E0B';
            const innerRimCol = sTier >= 3 ? '#FDE047' : sTier === 2 ? '#FACC15' : '#FEF08A';
            const auraAlpha = (sTier >= 3 ? 0.24 : sTier === 2 ? 0.2 : 0.14) + breathe * 0.12;
            g.save();
            g.alpha(auraAlpha);
            drawRoundedRect(g, x - 3, y - 3, w + 6, h + 6, 47, undefined, outerAuraCol, sTier >= 2 ? 9 : 6);
            g.alpha(0.36 + breathe * 0.24);
            drawRoundedRect(g, x + 2, y + 2, w - 4, h - 4, 42, undefined, innerRimCol, sTier >= 3 ? 3.2 : 2.4);
            g.restore();

            if (sTier >= 2) {
                const count = STREAK_ATMOSPHERE.SIDE_EMBER_COUNT;
                for (let i = 0; i < count; i++) {
                    const speed = 0.24 + (i % 3) * 0.08 + (sTier >= 3 ? 0.06 : 0);
                    const u = (ctx.time * speed + i * 0.173) % 1;
                    const fade = Math.sin(u * Math.PI);
                    const ey = y + h - 46 - u * (h - 92);
                    const baseRailX = i % 2 === 0 ? x + 10 : x + w - 10;
                    const ex = baseRailX + Math.sin(ctx.time * 4.2 + i * 2.1) * 4.2;
                    const er = (2.4 + (i % 3) * 0.9) * (0.65 + fade * 0.55);
                    const eCol =
                        sTier >= 3
                            ? i % 3 === 0
                                ? '#67E8F9'
                                : i % 3 === 1
                                  ? '#FDE047'
                                  : '#FFFFFF'
                            : i % 3 === 0
                              ? '#FDE047'
                              : i % 3 === 1
                                ? '#FB923C'
                                : '#F87171';
                    g.save();
                    g.alpha(fade * (sTier >= 3 ? 0.82 : 0.72));
                    g.drawCircle(ex, ey, er + 2.2, outerAuraCol);
                    g.drawCircle(ex, ey, er, eCol);
                    g.restore();
                }
            }
        }
    }

    private _drawFilledEllipsePoly(
        g: Laya.Graphics,
        cx: number,
        cy: number,
        rx: number,
        ry: number,
        segs: number,
        fill: string,
        stroke: string,
        lineW: number
    ): void {
        const pts: number[] = [];
        for (let i = 0; i < segs; i++) {
            const a = (i / segs) * Math.PI * 2;
            pts.push(Math.cos(a) * rx, Math.sin(a) * ry);
        }
        g.drawPoly(cx, cy, pts, fill, stroke, lineW);
    }

    /** Tactile 2.5D Knurled Center DJ Turntable Rotary Inner Dial (🔄) */
    private _drawCenterRotaryDial(
        g: Laya.Graphics,
        model: UntangleModel,
        ctx: RenderContextState,
        theme: ThemePalette
    ): void {
        const cx = LAYOUT.boardCenterX;
        const cy = LAYOUT.boardCenterY;
        const r = ROPE_FEEL.DIAL_RADIUS;
        const ink = theme.ink;
        const isHinted = model.activeHint?.kind === 'rotate_dial' && !model.drag;
        const isDebutCue = model.config.level === 7 && model.movesUsed === 0 && !model.drag && !ctx.showTitle;
        const pressed = ctx.pressId === 'btn_rotate_dial' ? 3 : 0;
        const shakeX =
            model.dialBlockedShake > 0
                ? Math.sin(model.dialBlockedShake * Math.PI * 6) * model.dialBlockedShake * 6
                : 0;
        const bounce = model.dialBounce > 0 ? Math.sin(model.dialBounce * Math.PI) * 0.12 : 0;
        const sc = (ctx.pressId === 'btn_rotate_dial' ? 0.94 : 1) + bounce;

        // Pulsing invitation halo when hinted OR on Lv 7 debut before first twist!
        if (isHinted || isDebutCue) {
            const pulse = 0.5 + 0.5 * Math.sin(ctx.time * 7.5);
            const glowCol = isHinted ? '#10B981' : '#F59E0B';
            g.save();
            g.alpha(0.25 + pulse * 0.35);
            g.drawCircle(cx + shakeX, cy, r + 15 + pulse * 6, glowCol);
            g.restore();
            g.drawCircle(cx + shakeX, cy, r + 10 + pulse * 3, undefined, glowCol, 3.8);
        }

        const stepAng = (Math.PI * 2) / Math.max(1, model.innerSocketCount);
        const dialAngle = model.dialTotalTurns * stepAng + model.dialAngleOffset;

        g.save();
        g.translate(cx + shakeX, cy);
        g.scale(sc, sc);

        // Cast ground shadow
        g.save();
        g.alpha(0.3);
        g.drawCircle(2, 9, r + 3, '#020617');
        g.restore();

        // 2.5D Metallic DJ Jog-Wheel Chassis
        const skirtCol = theme.id === 'djdeck' ? '#B45309' : '#334155';
        const bodyCol = theme.id === 'djdeck' ? '#F59E0B' : '#1E293B';
        const capCol = theme.id === 'djdeck' ? '#FEF08A' : '#3B82F6';
        const fgCol = theme.id === 'djdeck' ? '#0F172A' : '#FFFFFF';

        g.drawCircle(0, 6, r, skirtCol, ink, 3.2);
        g.drawCircle(0, pressed, r, bodyCol, ink, 3.2);

        // 12 rotating knurl grip ticks around the outer jog-wheel rim!
        for (let i = 0; i < 12; i++) {
            const a = dialAngle + (i * Math.PI * 2) / 12;
            const x0 = Math.cos(a) * (r - 9);
            const y0 = Math.sin(a) * (r - 9) + pressed;
            const x1 = Math.cos(a) * (r - 2.5);
            const y1 = Math.sin(a) * (r - 2.5) + pressed;
            g.drawLine(x0, y0, x1, y1, theme.id === 'djdeck' ? '#78350F' : '#94A3B8', i % 3 === 0 ? 3.2 : 2.0);
        }

        // Gleaming inner center button disc + crisp clockwise ↻ emblem
        g.drawCircle(0, pressed, r * 0.68, capCol, ink, 2.4);
        g.save();
        g.alpha(0.35);
        g.drawCircle(-7, -9 + pressed, 8, '#FFFFFF');
        g.restore();
        drawCenteredText(g, '↻', 0, -21 + pressed, 'bold 25px PingFang SC', fgCol);
        drawCenteredText(g, '旋盘', 0, 6 + pressed, 'bold 12px PingFang SC', fgCol);

        g.restore();

        // Register touchable center hitbox when playable
        if (!ctx.showTitle && model.status === 'playing' && !model.snipMode) {
            const hr = ROPE_FEEL.DIAL_HIT_RADIUS;
            ctx.hitRects.push({
                id: 'btn_rotate_dial',
                x: cx - hr,
                y: cy - hr,
                w: hr * 2,
                h: hr * 2,
            });
        }
    }

    /** Dedicated unobstructed Corner DJ Turntable Spin Button rendered ABOVE ropes on _ropeSprite! */
    private _drawCornerRotaryDial(
        g: Laya.Graphics,
        model: UntangleModel,
        ctx: RenderContextState,
        theme: ThemePalette
    ): void {
        const ink = theme.ink;
        const isHinted = model.activeHint?.kind === 'rotate_dial' && !ctx.showTitle && model.status === 'playing';
        const isDebutCue = model.config.level === 7 && model.movesUsed === 0 && !ctx.showTitle && model.status === 'playing';
        const skirtCol = theme.id === 'djdeck' ? '#B45309' : '#334155';
        const bodyCol = theme.id === 'djdeck' ? '#F59E0B' : '#1E293B';
        const capCol = theme.id === 'djdeck' ? '#FEF08A' : '#3B82F6';
        const fgCol = theme.id === 'djdeck' ? '#0F172A' : '#FFFFFF';
        const bx = LAYOUT.boardX + LAYOUT.boardW - 66;
        const by = LAYOUT.boardY + LAYOUT.boardH - 66;
        const br = 38;
        const cPressed = ctx.pressId === 'btn_rotate_dial_corner' ? 3 : 0;

        if (isHinted || isDebutCue) {
            const pulse = 0.5 + 0.5 * Math.sin(ctx.time * 7.5);
            const glowCol = isHinted ? '#10B981' : '#F59E0B';
            g.save();
            g.alpha(0.25 + pulse * 0.35);
            g.drawCircle(bx, by, br + 12 + pulse * 5, glowCol);
            g.restore();
        }
        g.save();
        g.alpha(0.26);
        g.drawCircle(bx + 2, by + 9, br + 1, '#020617');
        g.restore();
        g.drawCircle(bx, by + 6, br, skirtCol, ink, 3);
        g.drawCircle(bx, by + cPressed, br, bodyCol, ink, 3);
        g.drawCircle(bx, by + cPressed, br * 0.76, capCol, ink, 2.2);
        g.save();
        g.alpha(0.35);
        g.drawCircle(bx - 8, by - 10 + cPressed, 7.5, '#FFFFFF');
        g.restore();
        drawCenteredText(g, '↻', bx, by - 20 + cPressed, 'bold 25px PingFang SC', fgCol);
        drawCenteredText(g, '转内盘', bx, by + 6 + cPressed, 'bold 12px PingFang SC', fgCol);

        if (!ctx.showTitle && model.status === 'playing' && !model.snipMode) {
            ctx.hitRects.push({
                id: 'btn_rotate_dial_corner',
                x: bx - 48,
                y: by - 48,
                w: 96,
                h: 96,
            });
        }
    }

    private _drawEllipsePoly(
        g: Laya.Graphics,
        cx: number,
        cy: number,
        rx: number,
        ry: number,
        segs: number,
        stroke: string,
        lineW: number
    ): void {
        const pts: number[] = [];
        for (let i = 0; i < segs; i++) {
            const a = (i / segs) * Math.PI * 2;
            pts.push(Math.cos(a) * rx, Math.sin(a) * ry);
        }
        g.drawPoly(cx, cy, pts, undefined, stroke, lineW);
    }

    /** Shows crisp dashed physical max-reach boundary while dragging OR tap-selecting a Coiled Short Cable! */
    private _drawShortCordReachRing(g: Laya.Graphics, model: UntangleModel, ctx: RenderContextState): void {
        const anchor = model.drag?.stretchAnchor ?? model.selectedPlug?.stretchAnchor ?? null;
        const max = model.drag?.stretchMax ?? model.selectedPlug?.stretchMax ?? null;
        if (!anchor || max === null) return;
        const over = Boolean(model.drag?.overstretched);
        const col = over ? '#EF4444' : '#3B82F6';
        const alpha = over ? 0.65 + 0.25 * Math.sin(ctx.time * 18) : 0.44;
        g.save();
        g.alpha(alpha);
        drawDashedCircle(g, anchor.x, anchor.y, max, col, 3.6, 40);
        g.restore();
    }

    private _drawSockets(
        g: Laya.Graphics,
        model: UntangleModel,
        ctx: RenderContextState,
        theme: ThemePalette
    ): void {
        const ink = theme.ink;
        const r = ROPE_FEEL.SOCKET_RADIUS;
        const isDragging = model.drag !== null;
        const isPlugActive = isDragging || model.selectedPlug !== null;
        const activeRopeId = model.drag?.ropeId ?? model.selectedPlug?.ropeId ?? null;
        const draggedRope = activeRopeId !== null ? model.getRopeById(activeRopeId) : undefined;
        const hoverId = model.drag?.hoverSocket ?? null;

        // Track colors of uncrossed ropes currently waiting to reach their matching colored Audio Jack!
        const waitingJackColors = this._waitingJackColorsScratch;
        waitingJackColors.clear();
        for (let i = 0; i < model.ropes.length; i++) {
            const rope = model.ropes[i];
            if (rope.state === 'active' && rope.requiresTargetJack && rope.crossingCount === 0 && !rope.jackSatisfied) {
                waitingJackColors.add(rope.color);
            }
        }

        for (let i = 0; i < model.sockets.length; i++) {
            const s: SocketSlot = model.sockets[i];
            const vp = model.getSocketVisualPos(s.id);
            const sx = vp.x;
            const sy = vp.y;
            const isEmpty = s.occupantRopeId === null;
            const isHover = hoverId === s.id;
            const isHintDest =
                model.activeHint !== null &&
                model.activeHint.kind === 'move' &&
                model.activeHint.toSocket === s.id &&
                !isDragging;
            const tc = s.targetColor;
            const tDef = tc ? ROPE_COLOR_MAP[tc] : null;
            const occupant = s.occupantRopeId !== null ? model.getRopeById(s.occupantRopeId) : undefined;
            const isMatchingPlugSeated = Boolean(tDef && occupant && occupant.color === tc);

            // Outer bezel collar: Bold 2.5D Square Colored Audio Jack Faceplate (⚡) vs clean round neutral gray hole!
            if (tDef) {
                const isWrongPlug = Boolean(occupant && occupant.color !== tc);
                const wantsHighlight =
                    (draggedRope && draggedRope.color === tc && draggedRope.requiresTargetJack) ||
                    waitingJackColors.has(tc!);
                const plateW = 78;
                const plateH = 78;
                const px = sx - plateW * 0.5;
                const py = sy - plateH * 0.5;

                if (wantsHighlight || isMatchingPlugSeated || isEmpty) {
                    const pulse = 0.5 + 0.5 * Math.sin(ctx.time * 6.5);
                    const auraPad = wantsHighlight ? 9 + pulse * 5 : 5;
                    g.save();
                    g.alpha(isMatchingPlugSeated ? 0.34 : wantsHighlight ? 0.28 + pulse * 0.25 : 0.16);
                    drawRoundedRect(
                        g,
                        px - auraPad,
                        py - auraPad,
                        plateW + auraPad * 2,
                        plateH + auraPad * 2,
                        24,
                        isMatchingPlugSeated ? '#10B981' : tDef.base
                    );
                    g.restore();
                }
                // Expanding concentric sonic beacon ONLY for the matching colored jack of the held/selected cord!
                if (draggedRope && draggedRope.color === tc && draggedRope.requiresTargetJack && !isMatchingPlugSeated) {
                    const bWave = (ctx.time * 1.45) % 1;
                    const bRad = 44 + bWave * 28;
                    g.save();
                    g.alpha((1 - bWave) * 0.72);
                    g.drawCircle(sx, sy, bRad, undefined, tDef.capTop, 4.0 * (1 - bWave * 0.5));
                    g.restore();
                }

                // Extruded 3D colored square audio-jack chassis plate (remains clearly visible even under wrong plugs!)
                drawRoundedRect(g, px, py + 5, plateW, plateH, 20, tDef.capLip, ink, 2.8);
                drawRoundedRect(g, px, py, plateW, plateH, 20, tDef.base, ink, 2.8);
                drawRoundedRect(g, px + 5, py + 5, plateW - 10, plateH - 10, 15, tDef.highlight);
                drawRoundedRect(g, px + 8, py + 8, plateW - 16, plateH - 16, 12, tDef.base);

                // 4 tiny corner faceplate rivets so it unmistakably reads as a Hi-Fi Audio Jack Plate!
                const rv = 29;
                g.drawCircle(sx - rv, sy - rv, 2.6, '#FFFFFF');
                g.drawCircle(sx + rv, sy - rv, 2.6, '#FFFFFF');
                g.drawCircle(sx - rv, sy + rv, 2.6, '#FFFFFF');
                g.drawCircle(sx + rv, sy + rv, 2.6, '#FFFFFF');

                // Protruding status tab badge (side-mounted at top-center ring apex so it never grazes debut tip pill!)
                const tabBelow = sy > LAYOUT.boardY + LAYOUT.boardH - 170;
                const tabRightApex = !tabBelow && sy < LAYOUT.boardY + 125 && Math.abs(sx - LAYOUT.boardCenterX) < 60;
                const tabW = 46;
                const tabH = 21;
                const tabX = tabRightApex ? sx + plateW * 0.5 - 4 : sx - tabW * 0.5;
                const tabY = tabRightApex
                    ? sy - tabH * 0.5
                    : tabBelow
                      ? sy + plateH * 0.5 - 3
                      : sy - plateH * 0.5 - tabH + 4;
                const tabTextCx = tabX + tabW * 0.5;
                drawRoundedRect(
                    g,
                    tabX,
                    tabY,
                    tabW,
                    tabH,
                    10,
                    isMatchingPlugSeated ? '#10B981' : tDef.base,
                    ink,
                    2.4
                );
                if (isMatchingPlugSeated && occupant) {
                    // Live dancing miniature EQ bars right inside the powered jack's green tab (zero per-frame alloc!)
                    const stemLv = ctx.eqLevels[(occupant.id - 1) % ctx.eqLevels.length] ?? 0.5;
                    const wave = 0.5 + 0.5 * Math.sin(ctx.time * 12 + occupant.id);
                    const b0 = 5 + (stemLv * 0.7 + wave * 0.3) * 9;
                    const b1 = 6 + (stemLv * 0.85 + (1 - wave) * 0.15) * 10;
                    const b2 = 4 + (stemLv * 0.65 + wave * 0.35) * 8;
                    const bx0 = tabX + 8;
                    const baseY = tabY + tabH - 4;
                    drawRoundedRect(g, bx0, baseY - b0, 4, b0, 2, '#FEF08A');
                    drawRoundedRect(g, bx0 + 6, baseY - b1, 4, b1, 2, '#FEF08A');
                    drawRoundedRect(g, bx0 + 12, baseY - b2, 4, b2, 2, '#FEF08A');
                    drawCenteredText(g, '⚡', tabX + tabW - 10, tabY + 3, 'bold 12px PingFang SC', '#FFFFFF');
                } else if (isWrongPlug) {
                    drawCenteredText(g, '⚡空出', tabTextCx, tabY + 3, 'bold 11px PingFang SC', '#FEF08A');
                } else {
                    const chNum = ROPE_COLOR_CHANNEL[tDef.id];
                    drawCenteredText(g, `⚡${chNum}`, tabTextCx, tabY + 3, 'bold 12px PingFang SC', '#FFFFFF');
                }
            } else if (s.isExtraSocket) {
                // Unlocked VIP Extra Reserve Socket with gleaming gold collar!
                g.drawCircle(sx, sy + 3, r + 6, '#B45309');
                g.drawCircle(sx, sy, r + 6, '#FEF3C7', '#D97706', 3.0);
            } else {
                const wellRim = theme.id === 'djdeck' ? '#D97706' : ink;
                g.drawCircle(sx, sy + 3, r + 5, theme.boardLip);
                g.drawCircle(sx, sy, r + 5, theme.boardTop, wellRim, 2.6);
            }

            // Recessed 3D cylindrical socket well
            g.drawCircle(sx, sy, r - 2, theme.socketWell, theme.socketRim, 2.5);
            g.save();
            g.alpha(0.28);
            g.drawCircle(sx, sy - 3, r - 6, '#0F172A');
            g.restore();
            g.drawCircle(sx, sy + 3, r - 9, theme.socketWell);

            if (tDef) {
                // Crisp ⚡ Audio Jack emblem inside the colored jack well!
                drawLightningGlyph(g, sx, sy + 1, 1.05, tDef.capTop, ink);
            } else {
                g.drawCircle(sx, sy + 1, 5.5, theme.socketRim);
            }

            // Dust-Cap Locked Socket (🔐): translucent protective flip-cover with tactile tap rattle!
            const capRem = model.getSocketCapRemaining(s.id);
            if (capRem > 0) {
                const capShakeX =
                    s.capShake && s.capShake > 0 ? Math.sin(s.capShake * Math.PI * 6) * s.capShake * 5.2 : 0;
                const cxCap = sx + capShakeX;
                const shaking = Boolean(s.capShake && s.capShake > 0.05);
                drawRoundedRect(g, cxCap - 10, sy - r - 6, 20, 8, 4, '#64748B', ink, 1.8);
                g.save();
                g.alpha(0.86);
                g.drawCircle(cxCap, sy, r + 1, shaking ? '#FEF3C7' : '#CBD5E1', shaking ? '#F59E0B' : '#475569', 2.6);
                g.restore();
                g.save();
                g.alpha(0.45);
                g.drawLine(cxCap - 12, sy - 10, cxCap + 8, sy - 14, '#FFFFFF', 4.0);
                g.restore();
                drawPadlockIcon(g, cxCap, sy - 2, 1.0, shaking ? '#B45309' : '#1E293B');
                drawRoundedRect(g, cxCap - 28, sy + r - 3, 56, 20, 10, '#0F172A', shaking ? '#F59E0B' : '#38BDF8', 1.6);
                drawCenteredText(g, `解${capRem}线开`, cxCap, sy + r + 1, 'bold 11px PingFang SC', shaking ? '#FEF08A' : '#7DD3FC');
                continue;
            }
            if (s.capPopAnim && s.capPopAnim > 0) {
                const popP = 1 - s.capPopAnim;
                g.save();
                g.alpha(Math.max(0, s.capPopAnim * 0.85));
                g.drawCircle(sx, sy, r + 6 + popP * 26, undefined, '#38BDF8', 4.0 * s.capPopAnim);
                g.drawCircle(sx, sy - popP * 28, (r - 2) * (1 - popP * 0.25), '#E2E8F0', '#38BDF8', 2.2);
                g.restore();
            }

            // Drag & Tap-Select invitation / reachability / hover snap rings
            if (isPlugActive && isEmpty) {
                const reachable = model.isSocketReachableForCurrentDrag(s.id);
                if (!reachable) {
                    // Out of physical reach for current coiled short cord!
                    g.save();
                    g.alpha(0.45);
                    g.drawLine(sx - 9, sy - 9, sx + 9, sy + 9, '#EF4444', 3.2);
                    g.drawLine(sx + 9, sy - 9, sx - 9, sy + 9, '#EF4444', 3.2);
                    g.restore();
                } else if (isHover) {
                    const willClear = (model.drag?.hoverClearCount ?? 0) >= 1;
                    const ringCol =
                        willClear || (tDef && draggedRope && draggedRope.color === tc) ? '#FACC15' : '#10B981';
                    const pulse = 0.5 + 0.5 * Math.sin(ctx.time * 12);
                    g.save();
                    g.alpha(willClear ? 0.42 : 0.32);
                    g.drawCircle(sx, sy, r + 20 + pulse * 4, ringCol);
                    g.restore();
                    g.drawCircle(sx, sy, r + 11, undefined, ringCol, 4.8);
                    if (willClear) {
                        g.drawCircle(sx, sy, r + 17 + pulse * 3, undefined, '#10B981', 3.0);
                    }
                } else {
                    const pulse = 0.55 + 0.35 * Math.sin(ctx.time * 8 + i * 0.7);
                    g.save();
                    g.alpha(pulse * 0.65);
                    g.drawCircle(sx, sy, r + 10, undefined, '#34D399', 3.0);
                    g.restore();
                }
            } else if (isHintDest) {
                const pulse = 0.5 + 0.5 * Math.sin(ctx.time * 6);
                g.save();
                g.alpha(0.25 + pulse * 0.3);
                g.drawCircle(sx, sy, r + 13 + pulse * 4, '#10B981');
                g.restore();
                g.drawCircle(sx, sy, r + 9, undefined, '#10B981', 3.8);
            }
        }

        // Locked Board-Edge Reserve Extra Socket (🔓 +1 空孔) — disabled during snipMode so snipping never misclicks it!
        if (model.canUnlockExtraSocket() && model.extraSocketPos && !ctx.showTitle && !model.snipMode) {
            const ex = model.extraSocketPos.x;
            const ey = model.extraSocketPos.y;
            const pressed = ctx.pressId === 'btn_unlock_extra_socket' ? 3 : 0;
            const pulse = 0.5 + 0.5 * Math.sin(ctx.time * (ctx.stuckPulse ? 7.2 : 4.5));

            g.save();
            g.alpha((ctx.stuckPulse ? 0.24 : 0.14) + pulse * (ctx.stuckPulse ? 0.24 : 0.14));
            g.drawCircle(ex, ey + pressed, r + 11 + pulse * (ctx.stuckPulse ? 6 : 3), '#F59E0B');
            g.restore();
            drawDashedCircle(g, ex, ey + pressed, r + 5, '#D97706', 2.6, 20);
            g.save();
            g.alpha(0.9);
            g.drawCircle(ex, ey + pressed, r - 2, '#FFFBEB', '#F59E0B', 2.4);
            g.restore();
            // Crisp Plus + Padlock motif
            g.drawLine(ex - 9, ey + pressed, ex + 9, ey + pressed, '#D97706', 4.0);
            g.drawLine(ex, ey - 9 + pressed, ex, ey + 9 + pressed, '#D97706', 4.0);
            // Tiny golden lock / video play badge on top-right corner (100% pure-vector!)
            g.drawCircle(ex + 22, ey - 20 + pressed, 13, '#0F172A', '#FDE047', 1.8);
            if (ctx.adsEnabled) {
                g.drawPoly(ex + 19.5, ey - 20 + pressed, POLY_PLAY_SM, '#FDE047');
            } else {
                drawPadlockIcon(g, ex + 22, ey - 19 + pressed, 0.9, '#FDE047');
            }

            // Compact high-contrast pill tag right underneath
            const tagW = 86;
            const tagH = 22;
            const tagY = ey + r + 8 + pressed;
            drawRoundedRect(g, ex - tagW * 0.5, tagY, tagW, tagH, 11, '#0F172A', '#F59E0B', 1.6);
            drawCenteredText(
                g,
                ctx.adsEnabled ? '+1 空孔' : `${ECONOMY_CONFIG.EXTRA_SOCKET_COINS}币+1孔`,
                ex,
                tagY + 4,
                'bold 12px PingFang SC',
                '#FDE047'
            );
            ctx.hitRects.push({
                id: 'btn_unlock_extra_socket',
                x: ex - 44,
                y: ey - 38,
                w: 88,
                h: 98,
            });
        }
    }

    /** Crisp tactile click-in socket ripple rings (pre-allocated zero-GC pool!) */
    private _drawRipples(g: Laya.Graphics, ctx: RenderContextState): void {
        for (let i = 0; i < ctx.ripples.length; i++) {
            const rp = ctx.ripples[i];
            if (!rp.active) continue;
            const p = Math.min(1, rp.t / Math.max(0.01, rp.dur));
            const ease = 1 - (1 - p) * (1 - p);
            const rad = ROPE_FEEL.SOCKET_RADIUS + 4 + ease * 26;
            const alpha = Math.max(0, (1 - p) * 0.78);
            if (alpha > 0.005) {
                g.save();
                g.alpha(alpha);
                g.drawCircle(rp.x, rp.y, rad, undefined, rp.color, 4.4 * (1 - p * 0.55));
                g.restore();
            }
        }
    }

    /** Floating live-preview badge right above hovered drop socket when dropping will pop 1+ ropes! */
    private _drawHoverClearBadge(
        g: Laya.Graphics,
        model: UntangleModel,
        ctx: RenderContextState,
        theme: (typeof THEME_PALETTES)['toy']
    ): void {
        const d = model.drag;
        if (!d || d.hoverSocket === null || d.hoverClearCount < 1) return;
        const s = model.sockets[d.hoverSocket];
        if (!s) return;
        const sp = model.getSocketVisualPos(s.id);

        const willWinAll = d.hoverClearCount >= model.getActiveRopeCount();
        const text = willWinAll
            ? '🏆 一插清屏通关!'
            : d.hoverRingBreak
              ? `💍 束线双爆 ×${d.hoverClearCount}!`
              : d.hoverClearCount >= 2
                ? `🔥 连环弹走 ×${d.hoverClearCount}!`
                : '✨ 松手解开!';
        const bw = willWinAll || d.hoverClearCount >= 2 || d.hoverRingBreak ? 178 : 132;
        const bh = 36;
        const bob = Math.sin(ctx.time * 10) * 2.5;
        const bx = Math.max(LAYOUT.boardX + 12, Math.min(LAYOUT.boardX + LAYOUT.boardW - bw - 12, sp.x - bw * 0.5));
        const by = sp.y < LAYOUT.boardY + 140 ? sp.y + 46 + bob : sp.y - 78 + bob;

        drawRoundedRect(g, bx, by + 3, bw, bh, 18, theme.ink);
        drawRoundedRect(
            g,
            bx,
            by,
            bw,
            bh,
            18,
            willWinAll || d.hoverClearCount >= 2 || d.hoverRingBreak ? '#FEF08A' : '#ECFDF5',
            willWinAll ? '#F59E0B' : d.hoverClearCount >= 2 || d.hoverRingBreak ? '#CA8A04' : '#10B981',
            willWinAll ? 3.2 : 2.6
        );
        drawCenteredText(g, text, bx + bw * 0.5, by + 9, 'bold 17px PingFang SC', theme.ink);
    }

    /** Crisp magnetic dotted snap tether between lifted plug and hovered empty socket! */
    private _drawMagneticDragTether(
        g: Laya.Graphics,
        model: UntangleModel,
        ctx: RenderContextState,
        theme: ThemePalette
    ): void {
        const d = model.drag;
        if (!d || d.hoverSocket === null) return;
        const s = model.sockets[d.hoverSocket];
        if (!s) return;
        const sp = model.getSocketVisualPos(s.id);
        const sx = d.x;
        const sy = d.y + ROPE_FEEL.DRAG_LIFT_OFFSET_Y;
        const dist = Math.hypot(sp.x - sx, sp.y - sy);
        if (dist < 14) return;
        const col = d.hoverClearCount >= 1 ? '#FACC15' : '#34D399';
        const steps = 6;
        g.save();
        g.alpha(0.82);
        for (let i = 0; i < steps; i++) {
            const t = ((i + (ctx.time * 4.5) % 1) / steps);
            const px = sx + (sp.x - sx) * t;
            const py = sy + (sp.y - sy) * t;
            g.drawCircle(px, py, 3.6, col, theme.ink, 1.4);
        }
        g.restore();
    }

    /** Live crossing-delta chip ('-2 交叉!') floating subtly above dragged plug when sweeping untangles knots! */
    private _drawDragCrossingDeltaBadge(
        g: Laya.Graphics,
        model: UntangleModel,
        _ctx: RenderContextState,
        theme: ThemePalette
    ): void {
        const d = model.drag;
        if (!d || _ctx.dragCrossingDelta >= 0) return;
        const reduced = -_ctx.dragCrossingDelta;
        const text = `✨ -${reduced} 交叉`;
        const bw = 104;
        const bh = 30;
        const bx = Math.max(LAYOUT.boardX + 12, Math.min(LAYOUT.boardX + LAYOUT.boardW - bw - 12, d.x - bw * 0.5));
        const by = Math.max(LAYOUT.boardY + 12, d.y - 76);
        drawRoundedRect(g, bx, by + 2, bw, bh, 15, theme.ink);
        drawRoundedRect(g, bx, by, bw, bh, 15, '#ECFDF5', '#10B981', 2.2);
        drawCenteredText(g, text, bx + bw * 0.5, by + 7, 'bold 15px PingFang SC', '#047857');
    }

    /** Clear-board radial beat-drop energy shockwave synced with Audio Drop Climax! */
    private _drawDropPulseWave(g: Laya.Graphics, ctx: RenderContextState): void {
        const p = 1 - Math.max(0, Math.min(1, ctx.dropPulseTimer / 0.45));
        const eased = 1 - (1 - p) * (1 - p);
        const cx = LAYOUT.boardCenterX;
        const cy = LAYOUT.boardCenterY;

        g.save();
        g.alpha((1 - p) * 0.14);
        drawRoundedRect(
            g,
            LAYOUT.boardX + 18,
            LAYOUT.boardY + 18,
            LAYOUT.boardW - 36,
            LAYOUT.boardH - 36,
            32,
            '#34D399'
        );
        g.alpha((1 - p) * 0.56);
        g.drawCircle(cx, cy, 56 + eased * 310, undefined, '#34D399', Math.max(2, 11 * (1 - p * 0.6)));
        g.alpha((1 - p) * 0.44);
        g.drawCircle(cx, cy, 24 + eased * 225, undefined, '#FACC15', Math.max(1.5, 6.5 * (1 - p * 0.55)));
        g.restore();
    }

    /** Flying metallic half-ring arcs bursting outward when a Coupled Brass Ring (💍) shatters! */
    private _drawRingShards(g: Laya.Graphics, ctx: RenderContextState, theme: ThemePalette): void {
        for (let i = 0; i < ctx.ringShards.length; i++) {
            const sh = ctx.ringShards[i];
            if (!sh.active) continue;
            const p = Math.min(1, sh.t / Math.max(0.01, sh.dur));
            const alpha = Math.max(0, 1 - p * p);
            if (alpha <= 0.005) continue;
            const bandCol = sh.platinum ? '#38BDF8' : '#F59E0B';
            const hiCol = sh.platinum ? '#E0F2FE' : '#FEF08A';
            const rad = 24;
            const segs = 7;
            const pts = allocPolyBuf((segs + 1) * 2);
            for (let k = 0; k <= segs; k++) {
                const a = sh.angle - 1.15 + (k / segs) * 2.3;
                pts[k * 2] = sh.x + Math.cos(a) * rad;
                pts[k * 2 + 1] = sh.y + Math.sin(a) * rad;
            }
            g.save();
            g.alpha(alpha);
            g.drawLines(0, 0, pts, theme.ink, 11 * (1 - p * 0.35));
            g.drawLines(0, 0, pts, bandCol, 7 * (1 - p * 0.35));
            g.drawLines(0, -1, pts, hiCol, 2.5 * (1 - p * 0.35));
            g.restore();
        }
    }

    /** Non-blocking Domino Cascade Combo Celebration Banner tucked neatly at top of board! */
    private _drawComboBanner(g: Laya.Graphics, ctx: RenderContextState, theme: ThemePalette): void {
        const cb = ctx.comboBanner;
        if (!cb.active) return;
        const p = Math.min(1, cb.t / Math.max(0.01, cb.dur));
        const sc = p < 0.22 ? easeOutBack(p / 0.22) : 1;
        const alpha = p < 0.72 ? 1 : Math.max(0, 1 - (p - 0.72) / 0.28);
        const bw = cb.combo >= 3 ? 340 : 284;
        const bh = 46;
        const cy = LAYOUT.boardY + 34;

        drawAlpha(g, alpha, () => {
            g.save();
            g.translate(DESIGN_W * 0.5, cy);
            g.scale(sc, sc);
            const fill = cb.combo >= 3 ? '#F59E0B' : '#FEF08A';
            const fg = cb.combo >= 3 ? '#FFFFFF' : theme.ink;
            drawRoundedRect(g, -bw * 0.5, -bh * 0.5 + 4, bw, bh, 23, '#B45309', theme.ink, 2.8);
            drawRoundedRect(g, -bw * 0.5, -bh * 0.5, bw, bh, 23, fill, theme.ink, 2.8);
            drawCenteredText(g, cb.text, 0, -11, 'bold 21px PingFang SC', fg);
            g.restore();
        });
    }

    // ------------------------------------------------------------------------
    // Layer 3: Soft-Body Ropes, Y-Earphones, Coiled Cords & Coupled Brass Rings
    // ------------------------------------------------------------------------

    private _drawRopes(
        g: Laya.Graphics,
        model: UntangleModel,
        ctx: RenderContextState,
        theme: (typeof THEME_PALETTES)['toy']
    ): void {
        this._visibleRopes.length = 0;
        for (let i = 0; i < model.ropes.length; i++) {
            const r = model.ropes[i];
            if (r.state !== 'cleared') this._visibleRopes.push(r);
        }
        this._visibleRopes.sort((a, b) => a.zOrder - b.zOrder);

        for (let i = 0; i < this._visibleRopes.length; i++) {
            const rope = this._visibleRopes[i];
            if (rope.state === 'zipping') {
                this._drawZippingRope(g, rope, theme, ctx.cordSkin);
            } else if (rope.kind === 'y_earphone') {
                this._drawYEarphoneRope(g, rope, model, ctx, theme);
            } else {
                this._drawStandardSoftRope(g, rope, model, ctx, theme);
            }
        }
    }

    private _drawStandardSoftRope(
        g: Laya.Graphics,
        rope: RopeEntity,
        model: UntangleModel,
        ctx: RenderContextState,
        theme: (typeof THEME_PALETTES)['toy']
    ): void {
        const nodes = rope.nodes;
        const n = nodes.length;
        if (n < 2) return;

        const isDragged = model.drag !== null && model.drag.ropeId === rope.id;
        const overstretched = Boolean(isDragged && model.drag!.overstretched);
        const flat = this._buildLiftedFlat(
            nodes,
            rope.lift,
            isDragged ? model.drag!.end : null,
            overstretched,
            ctx.time,
            this._flatScratchA
        );

        if (rope.maxStretch !== null) {
            // Dynamic Spring-Coiled Short Cable! Unwinds realistically as you stretch it toward maxStretch!
            const span = Math.hypot(
                flat[(n - 1) * 2] - flat[0],
                flat[(n - 1) * 2 + 1] - flat[1]
            );
            const stretchRatio = Math.min(1.08, span / Math.max(1, rope.maxStretch));
            const coiled = this._buildCoiledPolyline(flat, n, stretchRatio);
            this._render5PassTube(g, coiled, coiled.length / 2, rope, overstretched, ctx.time, theme, true, ctx.cordSkin);
        } else {
            this._render5PassTube(g, flat, n, rope, false, ctx.time, theme, false, ctx.cordSkin);
        }

        const isDraggingA = isDragged && model.drag!.end === 'A';
        const isDraggingB = isDragged && model.drag!.end === 'B';
        const isFlyingA = model.plugFlight !== null && model.plugFlight.ropeId === rope.id && model.plugFlight.end === 'A';
        const isFlyingB = model.plugFlight !== null && model.plugFlight.ropeId === rope.id && model.plugFlight.end === 'B';
        const isSelA = model.selectedPlug !== null && model.selectedPlug.ropeId === rope.id && model.selectedPlug.end === 'A';
        const isSelB = model.selectedPlug !== null && model.selectedPlug.ropeId === rope.id && model.selectedPlug.end === 'B';
        const isHintSrcA =
            model.activeHint !== null &&
            model.activeHint.kind === 'move' &&
            model.activeHint.ropeId === rope.id &&
            model.activeHint.end === 'A';
        const isHintSrcB =
            model.activeHint !== null &&
            model.activeHint.kind === 'move' &&
            model.activeHint.ropeId === rope.id &&
            model.activeHint.end === 'B';
        const badgeA = rope.requiresTargetJack ? '⚡' : rope.maxStretch !== null ? 'coil' : null;
        const badgeB = rope.requiresTargetJack ? '⚡' : rope.maxStretch !== null ? 'coil' : null;
        const tAx = flat[2] - flat[0];
        const tAy = flat[3] - flat[1];
        const tBx = flat[(n - 2) * 2] - flat[(n - 1) * 2];
        const tBy = flat[(n - 2) * 2 + 1] - flat[(n - 1) * 2 + 1];

        this._drawPlugCap(
            g,
            flat[0],
            flat[1],
            tAx,
            tAy,
            rope.color,
            rope.plugStyleA,
            rope.pinnedA,
            isDraggingA || isSelA || isFlyingA ? rope.lift : 0,
            rope.squashA,
            rope.pinShakeA,
            isHintSrcA || isSelA,
            badgeA,
            rope.jackSatisfied && rope.requiresTargetJack && model.sockets[rope.socketA]?.targetColor === rope.color,
            ctx.time,
            theme
        );
        this._drawPlugCap(
            g,
            flat[(n - 1) * 2],
            flat[(n - 1) * 2 + 1],
            tBx,
            tBy,
            rope.color,
            rope.plugStyleB,
            rope.pinnedB,
            isDraggingB || isSelB || isFlyingB ? rope.lift : 0,
            rope.squashB,
            rope.pinShakeB,
            isHintSrcB || isSelB,
            badgeB,
            rope.jackSatisfied && rope.requiresTargetJack && model.sockets[rope.socketB]?.targetColor === rope.color,
            ctx.time,
            theme
        );
    }

    /** Renders a true 3-end Y-Splitter Earphone (Main Trunk A->Hub + L Branch Hub->B + R Branch Hub->C + Floating Hub!) */
    private _drawYEarphoneRope(
        g: Laya.Graphics,
        rope: RopeEntity,
        model: UntangleModel,
        ctx: RenderContextState,
        theme: (typeof THEME_PALETTES)['toy']
    ): void {
        if (rope.nodes.length < 2 || rope.branchB.length < 2 || rope.branchC.length < 2) return;
        const isDragged = model.drag !== null && model.drag.ropeId === rope.id;
        const dragEnd = isDragged ? model.drag!.end : null;

        const flatA = this._buildLiftedFlat(rope.nodes, rope.lift, dragEnd === 'A' ? 'A' : null, false, ctx.time, this._flatScratchA);
        const flatB = this._buildLiftedFlat(rope.branchB, rope.lift, dragEnd === 'B' ? 'B' : null, false, ctx.time, this._flatScratchB);
        const flatC = this._buildLiftedFlat(rope.branchC, rope.lift, dragEnd === 'C' ? 'B' : null, false, ctx.time, this._flatScratchC);

        this._render5PassTube(g, flatA, rope.nodes.length, rope, false, ctx.time, theme, false, ctx.cordSkin);
        this._render5PassTube(g, flatB, rope.branchB.length, rope, false, ctx.time, theme, false, ctx.cordSkin);
        this._render5PassTube(g, flatC, rope.branchC.length, rope, false, ctx.time, theme, false, ctx.cordSkin);

        // Floating 2.5D Y-Splitter Collar Bead at Hub!
        const hx = flatA[(rope.nodes.length - 1) * 2];
        const hy = flatA[(rope.nodes.length - 1) * 2 + 1];
        const cDef = ROPE_COLOR_MAP[rope.color];
        const ink = theme.ink;
        g.save();
        g.alpha(0.24);
        g.drawCircle(hx + 4, hy + 10 + rope.lift * 12, 20, '#0F172A');
        g.restore();
        g.drawCircle(hx, hy + 4, 19, cDef.capLip, ink, 3);
        g.drawCircle(hx, hy, 19, cDef.base, ink, 3);
        g.drawCircle(hx, hy, 12, '#F8FAFC', ink, 2.2);
        // Clean "Y" audio splitter glyph right on the hub!
        g.drawLine(hx - 4.5, hy - 4.5, hx, hy + 0.5, ink, 2.6);
        g.drawLine(hx + 4.5, hy - 4.5, hx, hy + 0.5, ink, 2.6);
        g.drawLine(hx, hy + 0.5, hx, hy + 6, ink, 2.6);

        // 3 Chunky Caps: A = Main Jack (⚡/Jack), B = L Earbud, C = R Earbud!
        const selEnd = model.selectedPlug !== null && model.selectedPlug.ropeId === rope.id ? model.selectedPlug.end : null;
        const flyEnd = model.plugFlight !== null && model.plugFlight.ropeId === rope.id ? model.plugFlight.end : null;
        const isHintSrcA =
            model.activeHint !== null &&
            model.activeHint.kind === 'move' &&
            model.activeHint.ropeId === rope.id &&
            model.activeHint.end === 'A';
        const isHintSrcB =
            model.activeHint !== null &&
            model.activeHint.kind === 'move' &&
            model.activeHint.ropeId === rope.id &&
            model.activeHint.end === 'B';
        const isHintSrcC =
            model.activeHint !== null &&
            model.activeHint.kind === 'move' &&
            model.activeHint.ropeId === rope.id &&
            model.activeHint.end === 'C';

        const nB = rope.branchB.length;
        const nC = rope.branchC.length;
        this._drawPlugCap(
            g,
            flatA[0],
            flatA[1],
            flatA[2] - flatA[0],
            flatA[3] - flatA[1],
            rope.color,
            'jack35',
            rope.pinnedA,
            dragEnd === 'A' || selEnd === 'A' || flyEnd === 'A' ? rope.lift : 0,
            rope.squashA,
            rope.pinShakeA,
            isHintSrcA || selEnd === 'A',
            rope.requiresTargetJack ? '⚡' : 'Y',
            rope.jackSatisfied && rope.requiresTargetJack && model.sockets[rope.socketA]?.targetColor === rope.color,
            ctx.time,
            theme
        );
        this._drawPlugCap(
            g,
            flatB[(nB - 1) * 2],
            flatB[(nB - 1) * 2 + 1],
            flatB[(nB - 2) * 2] - flatB[(nB - 1) * 2],
            flatB[(nB - 2) * 2 + 1] - flatB[(nB - 1) * 2 + 1],
            rope.color,
            'earbud',
            rope.pinnedB,
            dragEnd === 'B' || selEnd === 'B' || flyEnd === 'B' ? rope.lift : 0,
            rope.squashB,
            rope.pinShakeB,
            isHintSrcB || selEnd === 'B',
            'L',
            rope.jackSatisfied && rope.requiresTargetJack && model.sockets[rope.socketB]?.targetColor === rope.color,
            ctx.time,
            theme
        );
        this._drawPlugCap(
            g,
            flatC[(nC - 1) * 2],
            flatC[(nC - 1) * 2 + 1],
            flatC[(nC - 2) * 2] - flatC[(nC - 1) * 2],
            flatC[(nC - 2) * 2 + 1] - flatC[(nC - 1) * 2 + 1],
            rope.color,
            'earbud',
            rope.pinnedC,
            dragEnd === 'C' || selEnd === 'C' || flyEnd === 'C' ? rope.lift : 0,
            rope.squashC,
            rope.pinShakeC,
            isHintSrcC || selEnd === 'C',
            'R',
            Boolean(
                rope.jackSatisfied &&
                    rope.requiresTargetJack &&
                    rope.socketC !== null &&
                    model.sockets[rope.socketC]?.targetColor === rope.color
            ),
            ctx.time,
            theme
        );
    }

    private _buildLiftedFlat(
        nodes: readonly VerletNode[],
        lift: number,
        dragEndBias: 'A' | 'B' | 'C' | null,
        overstretched: boolean,
        time: number,
        scratch: number[]
    ): number[] {
        const n = nodes.length;
        scratch.length = n * 2;
        const liftOffsetY = lift * ROPE_FEEL.DRAG_LIFT_OFFSET_Y;
        for (let i = 0; i < n; i++) {
            const t = i / Math.max(1, n - 1);
            const endBoost = dragEndBias === 'A' ? 1 - t : dragEndBias === 'B' ? t : 0.45;
            const vib = overstretched && i > 0 && i < n - 1 ? Math.sin(time * 55 + i * 2.1) * 2.2 : 0;
            scratch[i * 2] = nodes[i].x + vib;
            scratch[i * 2 + 1] = nodes[i].y + liftOffsetY * (0.28 + 0.72 * endBoost) + vib;
        }
        return scratch;
    }

    /** Generates a tactile coiled spiral headphone wave along the Verlet spine (zero-GC scratch buffer!) */
    private _buildCoiledPolyline(flat: readonly number[], n: number, stretchRatio: number): number[] {
        const out = this._coilScratch;
        out.length = 0;
        const samples = 44;
        // Coil amplitude decreases dynamically as player pulls the short cord taut!
        const amp = Math.max(2.2, 10.2 * (1 - Math.min(1, stretchRatio) * 0.72));
        const turns = 11.5;

        for (let s = 0; s <= samples; s++) {
            const u = s / samples;
            const fIdx = u * (n - 1);
            const i0 = Math.min(n - 2, Math.floor(fIdx));
            const frac = fIdx - i0;
            const x0 = flat[i0 * 2];
            const y0 = flat[i0 * 2 + 1];
            const x1 = flat[(i0 + 1) * 2];
            const y1 = flat[(i0 + 1) * 2 + 1];
            const px = x0 + (x1 - x0) * frac;
            const py = y0 + (y1 - y0) * frac;
            const dx = x1 - x0;
            const dy = y1 - y0;
            const len = Math.hypot(dx, dy) || 1;
            const nx = -dy / len;
            const ny = dx / len;
            // Taper smoothly to 0 near both plug boots
            const env = Math.sin(Math.min(1, Math.max(0, u)) * Math.PI);
            const smoothEnv = Math.min(1, env * 3.2);
            const wave = Math.sin(u * Math.PI * 2 * turns) * amp * smoothEnv;
            out.push(px + nx * wave, py + ny * wave);
        }
        return out;
    }

    private _render5PassTube(
        g: Laya.Graphics,
        flat: readonly number[],
        n: number,
        rope: RopeEntity,
        overstretched: boolean,
        time: number,
        theme: ThemePalette,
        isCoiled: boolean,
        cordSkin: CordSkinId = 'silicone'
    ): void {
        const cDef = ROPE_COLOR_MAP[rope.color];
        const ink = theme.ink;
        const lift = rope.lift;
        const isSnapping = rope.state === 'snapping' && rope.clearDelay <= 0;
        const snapFlash = isSnapping
            ? 0.5 + 0.5 * Math.sin((rope.animTimer / ROPE_FEEL.CLEAR_SNAP_SEC) * Math.PI * 3)
            : 0;
        const waitingGold =
            rope.state === 'active' &&
            (rope.waitingOnRingPartner || (rope.crossingCount === 0 && rope.requiresTargetJack && !rope.jackSatisfied));
        const previewClear = rope.state === 'active' && rope.willClearPreview;

        const outW = isCoiled ? ROPE_FEEL.ROPE_OUTLINE_W - 6 : ROPE_FEEL.ROPE_OUTLINE_W;
        const bodyW = isCoiled ? ROPE_FEEL.ROPE_BODY_W - 5 : ROPE_FEEL.ROPE_BODY_W;
        const hiW = isCoiled ? 3.5 : ROPE_FEEL.ROPE_HIGHLIGHT_W;

        // Pass 1: Dynamic Height-Aware Cast Shadow (boosted depth contrast on dark Denim / DJ Deck boards!)
        const shDx = 3 + lift * 6;
        const shDy = 8 + lift * 20;
        const baseShAlpha = theme.isDark ? 0.44 : 0.23;
        g.save();
        g.alpha(Math.max(0.05, baseShAlpha - lift * 0.08));
        this._strokeTube(g, flat, n, shDx, shDy, outW + lift * 3 + (theme.isDark ? 2 : 0), '#020617', isCoiled ? 3 : 2);
        g.restore();

        // Neon Optical Cord & Rainbow Aurora outer luminescent bloom!
        if ((cordSkin === 'neon' || cordSkin === 'rainbow') && !isSnapping && !overstretched) {
            const bloomPulse = (cordSkin === 'neon' ? 0.24 : 0.16) + 0.11 * Math.sin(time * 5.2 + rope.id);
            const bloomCol = cordSkin === 'rainbow' ? '#FDE047' : cDef.capTop;
            g.save();
            g.alpha(bloomPulse);
            this._strokeTube(g, flat, n, 0, 0, outW + (cordSkin === 'neon' ? 12 : 8), bloomCol, isCoiled ? 3 : 2);
            g.restore();
        }

        // Subtle emerald-gold anticipation halo when hovering a drop socket that WILL CLEAR this rope!
        if (previewClear) {
            const pGlow = 0.28 + 0.2 * Math.sin(time * 12);
            g.save();
            g.alpha(pGlow);
            this._strokeTube(g, flat, n, 0, 0, outW + 10, '#34D399', isCoiled ? 3 : 2);
            g.restore();
        }

        // Pass 2: Outline (flashes gold when snapping, emerald on clear preview, crimson when overstretched!)
        const waitPulse = waitingGold ? 0.5 + 0.5 * Math.sin(time * 7) : 0;
        const outlineCol = overstretched
            ? '#EF4444'
            : isSnapping && snapFlash > 0.35
              ? '#FEF08A'
              : previewClear
                ? '#10B981'
                : waitingGold && waitPulse > 0.55
                  ? '#F59E0B'
                  : ink;
        this._strokeTube(
            g,
            flat,
            n,
            0,
            0,
            isSnapping || overstretched || previewClear ? outW + 3.5 : outW,
            outlineCol,
            isCoiled ? 2 : 1
        );

        // Pass 3: Shaded Lower Cylinder Rim
        const shadeCol = overstretched ? '#B91C1C' : cordSkin === 'metallic' ? '#334155' : cDef.shade;
        this._strokeTube(g, flat, n, 0, 2, bodyW, shadeCol, isCoiled ? 3 : 2);

        // Pass 4: Vibrant Core + Material Finish (Silicone / Braided Nylon / Neon / Pearl Beads / Metallic / Rainbow!)
        const coreCol = isSnapping
            ? '#FFFFFF'
            : overstretched
              ? '#F87171'
              : cordSkin === 'neon'
                ? cDef.shade
                : cDef.base;
        this._strokeTube(g, flat, n, 0, -0.5, bodyW - 2.4, coreCol, isCoiled ? 2 : 1);

        if (!isSnapping) {
            const kStep = isCoiled ? 2 : 1;
            const ribScale = isCoiled ? 0.72 : 1.0;
            if (cordSkin === 'braided') {
                // Hi-Fi Nylon Chevron Braided Weave + Sweeping Warm Gold-Thread Acoustic Sheen (works on coiled too!)
                const sheenWave = ((time * 5.5 + rope.id * 2.1) % (n + 5)) - 2.5;
                g.save();
                g.alpha(0.62);
                for (let k = 1; k < n - 1; k += kStep) {
                    const x0 = flat[(k - 1) * 2];
                    const y0 = flat[(k - 1) * 2 + 1];
                    const x1 = flat[(k + 1) * 2];
                    const y1 = flat[(k + 1) * 2 + 1];
                    const dx = x1 - x0;
                    const dy = y1 - y0;
                    const len = Math.hypot(dx, dy) || 1;
                    const tx = (dx / len) * 5.2 * ribScale;
                    const ty = (dy / len) * 5.2 * ribScale;
                    const nx = (-dy / len) * 6.8 * ribScale;
                    const ny = (dx / len) * 6.8 * ribScale;
                    const cx = flat[k * 2];
                    const cy = flat[k * 2 + 1];
                    const hot = Math.abs(k - sheenWave) < 2.2;
                    g.drawLine(
                        cx - nx - tx,
                        cy - ny - ty,
                        cx + nx + tx,
                        cy + ny + ty,
                        hot ? '#FEF9C3' : k % 2 === 0 ? cDef.highlight : '#FEF08A',
                        (hot ? 3.0 : 2.2) * ribScale
                    );
                    g.drawLine(cx - nx + tx, cy - ny + ty, cx + nx - tx, cy + ny - ty, cDef.shade, 2.0 * ribScale);
                }
                g.restore();
            } else if (cordSkin === 'pearl') {
                // Glossy Candy Pearl Beads + Champagne-Gold Micro-Clasps + Studio Spotlight Ripple!
                const stride = Math.max(1, Math.floor(n / (isCoiled ? 13 : 11)));
                const pr = isCoiled ? 7.8 : 10.5;
                const spotK = ((time * 7.2 + rope.id * 3.0) % (n + 4)) - 2;
                for (let k = 1; k < n - 1; k += stride) {
                    const bx = flat[k * 2];
                    const by = flat[k * 2 + 1];
                    if (!isCoiled && k + stride < n - 1) {
                        const mx = (bx + flat[(k + stride) * 2]) * 0.5;
                        const my = (by + flat[(k + stride) * 2 + 1]) * 0.5;
                        g.drawCircle(mx, my, 3.6, '#FDE047', '#92400E', 1.2);
                    }
                    const spot = Math.max(0, 1 - Math.abs(k - spotK) * 0.36);
                    g.drawCircle(bx, by, pr + spot * 1.0, cDef.base, ink, isCoiled ? 1.8 : 2.2);
                    g.drawCircle(bx, by - 1, pr * 0.72, spot > 0.45 ? cDef.highlight : cDef.capTop);
                    g.drawCircle(bx - pr * 0.3, by - pr * 0.34, pr * 0.27 + spot * 1.3, '#FFFFFF');
                }
            } else if (cordSkin === 'metallic') {
                // Brushed Industrial Titanium Corrugated Hose Ribs + Sweeping Chrome Specular Band!
                const glintK = ((time * 8.2 + rope.id * 2.7) % (n + 6)) - 3;
                g.save();
                g.alpha(0.78);
                for (let k = 1; k < n - 1; k += kStep) {
                    const x0 = flat[(k - 1) * 2];
                    const y0 = flat[(k - 1) * 2 + 1];
                    const x1 = flat[(k + 1) * 2];
                    const y1 = flat[(k + 1) * 2 + 1];
                    const dx = x1 - x0;
                    const dy = y1 - y0;
                    const len = Math.hypot(dx, dy) || 1;
                    const nx = (-dy / len) * 7.6 * ribScale;
                    const ny = (dx / len) * 7.6 * ribScale;
                    const cx = flat[k * 2];
                    const cy = flat[k * 2 + 1];
                    const isGlint = Math.abs(k - glintK) < 1.8;
                    g.drawLine(
                        cx - nx,
                        cy - ny,
                        cx + nx,
                        cy + ny,
                        isGlint ? '#FFFFFF' : k % 2 === 0 ? '#E2E8F0' : '#1E293B',
                        (isGlint ? 3.8 : 2.4) * ribScale
                    );
                }
                g.restore();
            } else if (cordSkin === 'rainbow') {
                // Continuous Flowing Prismatic Aurora Glaze + Gliding 4-Point Holographic Starlight Diamonds!
                const shift = Math.floor(time * 6.5);
                const rW = isCoiled ? 8.2 : 11.5;
                for (let k = 0; k < n - 1; k += kStep) {
                    const kNext = Math.min(n - 1, k + kStep);
                    const col = SWATCH_RAINBOW_PRISM[(k + shift) % SWATCH_RAINBOW_PRISM.length];
                    g.drawLine(flat[k * 2], flat[k * 2 + 1] - 0.5, flat[kNext * 2], flat[kNext * 2 + 1] - 0.5, col, rW);
                }
                if (!isCoiled) {
                    for (let s = 0; s < 2; s++) {
                        const fIdx = (((time * 0.55 + s * 0.5 + rope.id * 0.19) % 1) * (n - 2)) + 0.5;
                        const idx0 = Math.max(0, Math.min(n - 2, Math.floor(fIdx)));
                        const frac = fIdx - idx0;
                        const sx = flat[idx0 * 2] + (flat[(idx0 + 1) * 2] - flat[idx0 * 2]) * frac;
                        const sy = flat[idx0 * 2 + 1] + (flat[(idx0 + 1) * 2 + 1] - flat[idx0 * 2 + 1]) * frac - 2;
                        const dPts = allocPolyBuf(8);
                        dPts[0] = 0; dPts[1] = -7.5;
                        dPts[2] = 5.2; dPts[3] = 0;
                        dPts[4] = 0; dPts[5] = 7.5;
                        dPts[6] = -5.2; dPts[7] = 0;
                        g.drawPoly(sx, sy, dPts, '#FFFFFF', '#FDE047', 1.4);
                    }
                }
            } else if (cordSkin === 'neon') {
                // Glowing Luminous Fiber Core + Twin Traveling Electric Plasma Comet Pulses!
                this._strokeTube(g, flat, n, 0, -0.5, isCoiled ? 6.4 : 8.8, cDef.highlight, isCoiled ? 2 : 1);
                this._strokeTube(g, flat, n, 0, -0.5, isCoiled ? 2.6 : 3.6, '#FFFFFF', isCoiled ? 3 : 2);
                const pulseSpd = rope.lift > 0.2 ? 1.15 : 0.68;
                for (let p = 0; p < 2; p++) {
                    const fIdx = (((time * pulseSpd + p * 0.5 + rope.id * 0.23) % 1) * (n - 2)) + 0.5;
                    const idx0 = Math.max(0, Math.min(n - 2, Math.floor(fIdx)));
                    const frac = fIdx - idx0;
                    const px = flat[idx0 * 2] + (flat[(idx0 + 1) * 2] - flat[idx0 * 2]) * frac;
                    const py = flat[idx0 * 2 + 1] + (flat[(idx0 + 1) * 2 + 1] - flat[idx0 * 2 + 1]) * frac - 0.5;
                    g.save();
                    g.alpha(0.55);
                    g.drawCircle(px, py, isCoiled ? 8.2 : 10.5, cDef.capTop);
                    g.restore();
                    g.drawCircle(px, py, isCoiled ? 4.2 : 5.4, '#FFFFFF');
                }
            } else if (!isCoiled) {
                // Classic Liquid Silicone Braided Ribs
                g.save();
                g.alpha(0.26);
                for (let k = 1; k < n - 1; k++) {
                    const x0 = flat[(k - 1) * 2];
                    const y0 = flat[(k - 1) * 2 + 1];
                    const x1 = flat[(k + 1) * 2];
                    const y1 = flat[(k + 1) * 2 + 1];
                    const dx = x1 - x0;
                    const dy = y1 - y0;
                    const len = Math.hypot(dx, dy) || 1;
                    const nx = (-dy / len) * 6.2;
                    const ny = (dx / len) * 6.2;
                    const cx = flat[k * 2];
                    const cy = flat[k * 2 + 1];
                    g.drawLine(cx - nx, cy - ny, cx + nx, cy + ny, cDef.rib, 2.1);
                }
                g.restore();
            }
        }

        // Pass 5: Glossy Top Specular Tube Highlight
        if (cordSkin !== 'pearl' && cordSkin !== 'neon') {
            g.save();
            g.alpha(isSnapping ? 0.95 : cordSkin === 'metallic' ? 0.88 : 0.7);
            this._strokeTube(
                g,
                flat,
                n,
                -1.4,
                -3.5,
                hiW,
                isSnapping || cordSkin === 'metallic' ? '#FFFFFF' : cDef.highlight,
                isCoiled ? 3 : 2
            );
            g.restore();
        }
    }

    private _strokeTube(
        g: Laya.Graphics,
        flat: readonly number[],
        n: number,
        ox: number,
        oy: number,
        width: number,
        color: string,
        jointStride = 1
    ): void {
        const len = n * 2;
        let copy = this._tubeBufPool[this._tubeBufCursor++];
        if (!copy) {
            copy = new Array<number>(len);
            this._tubeBufPool.push(copy);
        }
        copy.length = len;
        for (let i = 0; i < len; i++) copy[i] = flat[i];
        const r = width * 0.5;
        g.drawLines(ox, oy, copy, color, width);
        for (let i = 0; i < n; i += jointStride) {
            g.drawCircle(copy[i * 2] + ox, copy[i * 2 + 1] + oy, r, color);
        }
        if ((n - 1) % jointStride !== 0) {
            g.drawCircle(copy[(n - 1) * 2] + ox, copy[(n - 1) * 2 + 1] + oy, r, color);
        }
    }

    /** Chunky 2.5D Toy Plug Head + Distinct Connector Silhouettes + Directional Strain-Relief Boot! */
    private _drawPlugCap(
        g: Laya.Graphics,
        x: number,
        y: number,
        dirX: number,
        dirY: number,
        color: RopeColorId,
        plugStyle: PlugStyle,
        pinned: boolean,
        lift: number,
        squash: number,
        pinShake: number,
        hintPulse: boolean,
        badge: '⚡' | 'L' | 'R' | 'Y' | 'coil' | null,
        poweredInJack: boolean,
        time: number,
        theme: ThemePalette
    ): void {
        const cDef = ROPE_COLOR_MAP[color];
        const ink = theme.ink;
        const r = ROPE_FEEL.PLUG_RADIUS;

        const rattleX = pinShake > 0 ? Math.sin(pinShake * Math.PI * 6) * pinShake * 5.5 : 0;
        const px = x + rattleX;
        const sqWave = squash > 0 ? Math.sin(squash * Math.PI * 2) * squash * 0.18 : 0;
        const scX = (1 + lift * 0.18) * (1 + sqWave);
        const scY = (1 + lift * 0.18) * (1 - sqWave * 0.75);

        if (hintPulse && lift < 0.1) {
            const p = 0.5 + 0.5 * Math.sin(time * 6.5);
            g.save();
            g.alpha(0.3 + p * 0.4);
            g.drawCircle(px, y, r + 10 + p * 7, undefined, '#10B981', 4.5);
            g.restore();
        }

        // Directional molded rubber strain-relief collar gripping the exiting cord (real Hi-Fi audio cable craft!)
        const dLen = Math.hypot(dirX, dirY);
        if (dLen > 0.5) {
            const ux = dirX / dLen;
            const uy = dirY / dLen;
            const bx0 = px + ux * (r * 0.58);
            const by0 = y + uy * (r * 0.58);
            const bx1 = px + ux * (r + 12);
            const by1 = y + uy * (r + 12);
            g.drawLine(bx0, by0, bx1, by1, ink, 22);
            g.drawLine(bx0, by0, bx1, by1, cDef.capLip, 15.5);
            // Tiny strain-relief grip notch rings
            const nx = -uy * 6;
            const ny = ux * 6;
            const mx = px + ux * (r + 5);
            const my = y + uy * (r + 5);
            g.drawLine(mx - nx, my - ny, mx + nx, my + ny, ink, 2.2);
        }

        g.save();
        g.alpha(Math.max(0.05, 0.28 - lift * 0.1));
        g.drawCircle(px + lift * 5, y + 6 + lift * 22, r * (1.02 + lift * 0.12), '#0F172A');
        g.restore();

        g.save();
        g.translate(px, y);
        g.scale(scX, scY);

        // Distinct physical connector peeks out underneath when lifted (3.5mm TRS / Type-C / USB-A / Earbud!)
        if (lift > 0.18 && !pinned) {
            const pinLen = 18 * lift;
            if (plugStyle === 'typec') {
                drawRoundedRect(g, -7.5, r - 6, 15, pinLen + 7, 6, '#CBD5E1', ink, 2.2);
                drawRoundedRect(g, -3.5, r + pinLen * 0.35, 7, 4, 2, '#475569');
            } else if (plugStyle === 'usba') {
                drawRoundedRect(g, -8.5, r - 6, 17, pinLen + 8, 2.5, '#E2E8F0', ink, 2.2);
                g.drawRect(-5, r + pinLen * 0.35, 3.5, 4, '#334155');
                g.drawRect(1.5, r + pinLen * 0.35, 3.5, 4, '#334155');
            } else if (plugStyle === 'earbud') {
                drawRoundedRect(g, -6.5, r - 5, 13, pinLen + 6, 6, '#F8FAFC', ink, 2.2);
                g.drawCircle(0, r + pinLen * 0.55, 2.5, '#64748B');
            } else {
                drawRoundedRect(g, -5.5, r - 6, 11, pinLen + 8, 5, '#FBBF24', ink, 2.4);
                g.drawLine(-4.5, r + pinLen * 0.35, 4.5, r + pinLen * 0.35, ink, 2.0);
                g.drawLine(-4.5, r + pinLen * 0.65, 4.5, r + pinLen * 0.65, ink, 2.0);
            }
        }

        if (pinned) {
            const hexPts = allocPolyBuf(12);
            for (let k = 0; k < 6; k++) {
                const a = (k * Math.PI) / 3 + Math.PI / 6;
                hexPts[k * 2] = Math.cos(a) * (r + 1);
                hexPts[k * 2 + 1] = Math.sin(a) * (r + 1);
            }
            g.drawPoly(0, 4, hexPts, '#475569', ink, 3);
            g.drawPoly(0, 0, hexPts, '#CBD5E1', ink, 3);
            g.drawCircle(0, 0, r * 0.62, cDef.base, ink, 2.6);
            g.drawCircle(0, 0, r * 0.36, '#E2E8F0', ink, 2.2);
            g.drawLine(-7, -3, 7, 3, '#475569', 3.2);
        } else {
            const rimCol = poweredInJack ? '#FACC15' : ink;
            g.drawCircle(0, 6, r, cDef.capLip, rimCol, poweredInJack ? 3.8 : 3.1);
            g.drawCircle(0, 0, r, cDef.base, rimCol, poweredInJack ? 3.8 : 3.1);
            g.drawCircle(0, -1, r * 0.74, cDef.capTop, cDef.shade, 2.0);

            if (badge === '⚡') {
                drawLightningGlyph(g, -4, -1, 0.82, '#FEF08A', ink);
                // Colorblind-accessible channel digit matching the target square jack's `⚡N` label!
                g.drawCircle(11, -10, 7.5, '#0F172A', '#FEF08A', 1.4);
                drawCenteredText(g, `${ROPE_COLOR_CHANNEL[color]}`, 11, -16, 'bold 11px PingFang SC', '#FEF08A');
            } else if (badge === 'L' || badge === 'R') {
                g.drawCircle(0, -1, 12.5, '#FFFFFF', ink, 2.2);
                drawCenteredText(g, badge, 0, -9, 'bold 17px PingFang SC', ink);
            } else if (badge === 'Y') {
                g.drawCircle(0, -1, 10, '#FFFFFF', ink, 2.2);
                g.drawCircle(0, -1, 4.2, '#FBBF24', ink, 1.5);
            } else if (badge === 'coil') {
                // Crisp double coil arc mark on short coiled cord plugs
                g.drawCircle(0, -1, 10.5, '#FFFFFF', ink, 2.0);
                g.drawLine(-5, -4, 5, -4, cDef.shade, 2.6);
                g.drawLine(-5, 0, 5, 0, cDef.shade, 2.6);
                g.drawLine(-5, 4, 5, 4, cDef.shade, 2.6);
            } else {
                g.drawCircle(0, -1, 6.2, '#FFFFFF', ink, 2.0);
            }

            g.save();
            g.alpha(0.72);
            g.drawCircle(-9, -11, 4.8, '#FFFFFF');
            g.restore();
        }
        g.restore();
    }

    /** Gleaming 2.5D Metallic Brass Ring (💍) clasping two coupled ropes together! */
    private _drawCoupledRings(
        g: Laya.Graphics,
        model: UntangleModel,
        ctx: RenderContextState,
        theme: (typeof THEME_PALETTES)['toy']
    ): void {
        const rings: RingRenderState[] = model.getActiveRings();
        if (rings.length === 0) return;
        const ink = theme.ink;

        for (let i = 0; i < rings.length; i++) {
            const rg = rings[i];
            const cA = ROPE_COLOR_MAP[rg.colorA];
            const cB = ROPE_COLOR_MAP[rg.colorB];
            const bob = Math.sin(ctx.time * 5 + i) * 1.5;
            const cx = rg.x;
            const cy = rg.y + bob;
            const rad = 26;

            const draggedRingGroup =
                model.drag !== null ? (model.getRopeById(model.drag.ropeId)?.ringGroupId ?? null) : null;
            const isDraggingMember = draggedRingGroup === rg.groupId;

            const isPlatinum = rg.groupId >= 2;
            const auraCol = isPlatinum ? '#38BDF8' : '#FACC15';
            const lipCol = isPlatinum ? '#0369A1' : '#B45309';
            const bandCol = isPlatinum ? '#0EA5E9' : '#F59E0B';
            const hiCol = isPlatinum ? '#E0F2FE' : '#FEF08A';

            if (rg.oneReady || isDraggingMember) {
                const pulse = 0.5 + 0.5 * Math.sin(ctx.time * 9);
                g.save();
                g.alpha(0.26 + pulse * 0.36);
                g.drawCircle(cx, cy, rad + 13 + pulse * 4, auraCol);
                g.restore();
            }

            // Ground shadow
            g.save();
            g.alpha(0.26);
            g.drawCircle(cx + 3, cy + 8, rad + 3, undefined, '#0F172A', 10);
            g.restore();
            // Extruded metallic gold (Ring #1) or platinum-cyan (Ring #2) ring
            g.drawCircle(cx, cy + 3, rad, undefined, ink, 14);
            g.drawCircle(cx, cy + 3, rad, undefined, lipCol, 9.5);
            g.drawCircle(cx, cy, rad, undefined, ink, 13.5);
            g.drawCircle(cx, cy, rad, undefined, bandCol, 9);
            g.drawCircle(cx, cy - 1, rad, undefined, hiCol, 3.5);

            // Twin colored gem clasps showing which 2 ropes are linked!
            g.drawCircle(cx - rad, cy, 9.2, cA.base, ink, 2.6);
            g.drawCircle(cx + rad, cy, 9.2, cB.base, ink, 2.6);
        }
    }

    /** Slingshot zip-off branch helper (zero per-frame closure, material-matched trail!) */
    private _drawZipBranch(
        g: Laya.Graphics,
        rope: RopeEntity,
        fromX: number,
        fromY: number,
        toX: number,
        toY: number,
        p: number,
        eased: number,
        alpha: number,
        theme: ThemePalette,
        cordSkin: CordSkinId = 'silicone'
    ): void {
        const cDef = ROPE_COLOR_MAP[rope.color];
        const trailCol =
            cordSkin === 'rainbow'
                ? '#FDE047'
                : cordSkin === 'neon'
                  ? '#67E8F9'
                  : cordSkin === 'metallic'
                    ? '#E2E8F0'
                    : cordSkin === 'pearl'
                      ? '#F0ABFC'
                      : cDef.highlight;
        const trailP = Math.max(0, p - 0.14);
        const trailEased = trailP * trailP * (3 - 2 * trailP);
        if (p > 0.08) {
            const tax = fromX + (rope.zipTarget.x - fromX) * trailEased;
            const tay = fromY + (rope.zipTarget.y - fromY) * trailEased;
            const tbx = toX + (rope.zipTarget.x - toX) * Math.min(1, trailEased * 1.16);
            const tby = toY + (rope.zipTarget.y - toY) * Math.min(1, trailEased * 1.16);
            g.save();
            g.alpha((cordSkin === 'neon' || cordSkin === 'rainbow' ? 0.52 : 0.34) * alpha);
            g.drawLine(tax, tay, tbx, tby, trailCol, ROPE_FEEL.ROPE_BODY_W * (1 - p * 0.45));
            g.restore();
        }

        const ax = fromX + (rope.zipTarget.x - fromX) * eased;
        const ay = fromY + (rope.zipTarget.y - fromY) * eased;
        const bx = toX + (rope.zipTarget.x - toX) * Math.min(1, eased * 1.16);
        const by = toY + (rope.zipTarget.y - toY) * Math.min(1, eased * 1.16);
        const mx = (ax + bx) * 0.5;
        const my = (ay + by) * 0.5 - Math.sin(p * Math.PI) * 58;
        const steps = 8;
        const pts = allocPolyBuf((steps + 1) * 2);
        for (let k = 0; k <= steps; k++) {
            const t = k / steps;
            const inv = 1 - t;
            pts[k * 2] = inv * inv * ax + 2 * inv * t * mx + t * t * bx;
            pts[k * 2 + 1] = inv * inv * ay + 2 * inv * t * my + t * t * by;
        }
        this._strokeTube(g, pts, steps + 1, 0, 0, ROPE_FEEL.ROPE_OUTLINE_W * (1 - p * 0.35), theme.ink);
        this._strokeTube(g, pts, steps + 1, 0, 0, ROPE_FEEL.ROPE_BODY_W * (1 - p * 0.35), cDef.base);
        this._strokeTube(g, pts, steps + 1, -1, -3, ROPE_FEEL.ROPE_HIGHLIGHT_W, '#FFFFFF');
    }

    /** Slingshot zip-off animation supporting both 2-end cords and 3-end Y-Earphones! */
    private _drawZippingRope(
        g: Laya.Graphics,
        rope: RopeEntity,
        theme: ThemePalette,
        cordSkin: CordSkinId = 'silicone'
    ): void {
        const p = Math.min(1, rope.animTimer / ROPE_FEEL.CLEAR_ZIP_SEC);
        const eased = p * p * (3 - 2 * p);
        const alpha = Math.max(0, 1 - Math.max(0, (p - 0.55) / 0.45));
        if (alpha <= 0.005) return;

        g.save();
        g.alpha(alpha);
        if (rope.kind === 'y_earphone' && rope.zipStartHub && rope.zipStartC) {
            this._drawZipBranch(g, rope, rope.zipStartA.x, rope.zipStartA.y, rope.zipStartHub.x, rope.zipStartHub.y, p, eased, alpha, theme, cordSkin);
            this._drawZipBranch(g, rope, rope.zipStartHub.x, rope.zipStartHub.y, rope.zipStartB.x, rope.zipStartB.y, p, eased, alpha, theme, cordSkin);
            this._drawZipBranch(g, rope, rope.zipStartHub.x, rope.zipStartHub.y, rope.zipStartC.x, rope.zipStartC.y, p, eased, alpha, theme, cordSkin);
        } else {
            this._drawZipBranch(g, rope, rope.zipStartA.x, rope.zipStartA.y, rope.zipStartB.x, rope.zipStartB.y, p, eased, alpha, theme, cordSkin);
        }
        g.restore();
    }

    private _drawCrossingSparks(
        g: Laya.Graphics,
        model: UntangleModel,
        ctx: RenderContextState,
        theme: (typeof THEME_PALETTES)['toy']
    ): void {
        if (model.crossings.length === 0) return;
        const pulse = 0.5 + 0.5 * Math.sin(ctx.time * 7);
        const dragId = model.drag ? model.drag.ropeId : null;

        for (let i = 0; i < model.crossings.length; i++) {
            const cp = model.crossings[i];
            const isDraggedCross = dragId !== null && (cp.ropeA === dragId || cp.ropeB === dragId);
            const dimBg = dragId !== null && !isDraggedCross;
            const ringScale = isDraggedCross ? 1.18 : 1.0;
            const baseA = dimBg ? 0.32 : 1.0;
            const haloA = Math.min(1, baseA * (0.24 + pulse * 0.26) * (isDraggedCross ? 1.25 : 1));

            g.save();
            g.alpha(haloA);
            g.drawCircle(cp.x, cp.y, (15 + pulse * 4.5) * ringScale, '#FB7185');
            g.restore();

            if (dimBg) {
                g.save();
                g.alpha(baseA);
                g.drawCircle(cp.x, cp.y, 8 * ringScale, '#FFF1F2', theme.ink, 2.2);
                g.drawCircle(cp.x, cp.y, 4 * ringScale, '#F43F5E');
                g.restore();
            } else {
                g.drawCircle(cp.x, cp.y, 8 * ringScale, '#FFF1F2', theme.ink, 2.2);
                g.drawCircle(cp.x, cp.y, 4 * ringScale, '#F43F5E');
            }
        }
    }

    /** Gentle animated dotted guide from any 0-crossing colored rope straight to its matching Target Audio Jack! */
    private _drawWaitingJackGuides(
        g: Laya.Graphics,
        model: UntangleModel,
        ctx: RenderContextState,
        theme: (typeof THEME_PALETTES)['toy']
    ): void {
        for (let i = 0; i < model.ropes.length; i++) {
            const r = model.ropes[i];
            if (r.state !== 'active' || !r.requiresTargetJack || r.jackSatisfied || r.crossingCount > 0) continue;
            if (model.drag && model.drag.ropeId === r.id) continue;

            let dstSlot: SocketSlot | null = null;
            for (let s = 0; s < model.sockets.length; s++) {
                if (model.sockets[s].targetColor === r.color) {
                    dstSlot = model.sockets[s];
                    break;
                }
            }
            if (!dstSlot) continue;
            const dst = model.getSocketVisualPos(dstSlot.id);
            // Pick closest movable end of this rope to its matching colored jack (zero per-frame array alloc!)
            let bestSrcX = 0;
            let bestSrcY = 0;
            let bestD = Infinity;
            if (!r.pinnedA) {
                const pA = model.getSocketVisualPos(r.socketA);
                bestD = Math.hypot(pA.x - dst.x, pA.y - dst.y);
                bestSrcX = pA.x;
                bestSrcY = pA.y;
            }
            if (!r.pinnedB) {
                const pB = model.getSocketVisualPos(r.socketB);
                const dB = Math.hypot(pB.x - dst.x, pB.y - dst.y);
                if (dB < bestD) {
                    bestD = dB;
                    bestSrcX = pB.x;
                    bestSrcY = pB.y;
                }
            }
            if (r.kind === 'y_earphone' && r.socketC !== null && !r.pinnedC) {
                const pC = model.getSocketVisualPos(r.socketC);
                const dC = Math.hypot(pC.x - dst.x, pC.y - dst.y);
                if (dC < bestD) {
                    bestD = dC;
                    bestSrcX = pC.x;
                    bestSrcY = pC.y;
                }
            }
            if (bestD === Infinity) continue;

            const cDef = ROPE_COLOR_MAP[r.color];
            const mx = (bestSrcX + dst.x) * 0.5;
            const my = (bestSrcY + dst.y) * 0.5 - 48;
            g.save();
            g.alpha(0.85);
            const segs = 12;
            for (let s = 0; s < segs; s += 2) {
                const t0 = s / segs;
                const t1 = Math.min(1, (s + 1.05) / segs);
                const p0x = (1 - t0) * (1 - t0) * bestSrcX + 2 * (1 - t0) * t0 * mx + t0 * t0 * dst.x;
                const p0y = (1 - t0) * (1 - t0) * bestSrcY + 2 * (1 - t0) * t0 * my + t0 * t0 * dst.y;
                const p1x = (1 - t1) * (1 - t1) * bestSrcX + 2 * (1 - t1) * t1 * mx + t1 * t1 * dst.x;
                const p1y = (1 - t1) * (1 - t1) * bestSrcY + 2 * (1 - t1) * t1 * my + t1 * t1 * dst.y;
                g.drawLine(p0x, p0y, p1x, p1y, theme.ink, 6.5);
                g.drawLine(p0x, p0y, p1x, p1y, cDef.capTop, 3.6);
            }
            const u = (ctx.time * 0.85 + i * 0.3) % 1;
            const inv = 1 - u;
            const bx = inv * inv * bestSrcX + 2 * inv * u * mx + u * u * dst.x;
            const by = inv * inv * bestSrcY + 2 * inv * u * my + u * u * dst.y;
            g.drawCircle(bx, by, 10, '#FEF08A', theme.ink, 2.4);
            g.restore();
        }
    }

    private _drawHintArc(
        g: Laya.Graphics,
        model: UntangleModel,
        ctx: RenderContextState,
        theme: ThemePalette
    ): void {
        const h = model.activeHint!;
        if (h.kind === 'rotate_dial') {
            // Crisp emerald curved hint arrow orbiting the center DJ Rotary Knob!
            const cx = LAYOUT.boardCenterX;
            const cy = LAYOUT.boardCenterY;
            const rad = ROPE_FEEL.DIAL_RADIUS + 20;
            const startA = -Math.PI * 0.72 + ((ctx.time * 1.6) % (Math.PI * 2));
            const steps = 10;
            for (let i = 0; i < steps; i++) {
                const a0 = startA + (i / steps) * 1.6;
                const a1 = startA + ((i + 1) / steps) * 1.6;
                g.drawLine(
                    cx + Math.cos(a0) * rad,
                    cy + Math.sin(a0) * rad,
                    cx + Math.cos(a1) * rad,
                    cy + Math.sin(a1) * rad,
                    theme.ink,
                    8
                );
                g.drawLine(
                    cx + Math.cos(a0) * rad,
                    cy + Math.sin(a0) * rad,
                    cx + Math.cos(a1) * rad,
                    cy + Math.sin(a1) * rad,
                    '#34D399',
                    4.6
                );
            }
            const endA = startA + 1.6;
            const tipX = cx + Math.cos(endA) * rad;
            const tipY = cy + Math.sin(endA) * rad;
            g.drawCircle(tipX, tipY, 8.5, '#10B981', theme.ink, 2.4);
            return;
        }

        if (!model.sockets[h.fromSocket] || !model.sockets[h.toSocket]) return;
        const sFrom = model.getSocketVisualPos(h.fromSocket);
        const sTo = model.getSocketVisualPos(h.toSocket);

        const mx = (sFrom.x + sTo.x) * 0.5;
        const my = (sFrom.y + sTo.y) * 0.5 - 66;
        const segs = 14;
        for (let i = 0; i < segs; i += 2) {
            const t0 = i / segs;
            const t1 = Math.min(1, (i + 1.1) / segs);
            const p0x = (1 - t0) * (1 - t0) * sFrom.x + 2 * (1 - t0) * t0 * mx + t0 * t0 * sTo.x;
            const p0y = (1 - t0) * (1 - t0) * sFrom.y + 2 * (1 - t0) * t0 * my + t0 * t0 * sTo.y;
            const p1x = (1 - t1) * (1 - t1) * sFrom.x + 2 * (1 - t1) * t1 * mx + t1 * t1 * sTo.x;
            const p1y = (1 - t1) * (1 - t1) * sFrom.y + 2 * (1 - t1) * t1 * my + t1 * t1 * sTo.y;
            g.drawLine(p0x, p0y, p1x, p1y, theme.ink, 8);
            g.drawLine(p0x, p0y, p1x, p1y, '#34D399', 4.5);
        }

        const u = (ctx.time * 0.9) % 1;
        const inv = 1 - u;
        const bx = inv * inv * sFrom.x + 2 * inv * u * mx + u * u * sTo.x;
        const by = inv * inv * sFrom.y + 2 * inv * u * my + u * u * sTo.y;
        const orbA = Math.sin(u * Math.PI);
        if (orbA > 0.005) {
            g.save();
            g.alpha(orbA);
            g.drawCircle(bx, by, 17, '#FFFFFF', theme.ink, 3);
            g.drawCircle(bx, by, 8, '#10B981');
            g.restore();
        }
    }

    private _drawParticles(g: Laya.Graphics, ctx: RenderContextState, theme: (typeof THEME_PALETTES)['toy']): void {
        for (let i = 0; i < ctx.particles.length; i++) {
            const pt = ctx.particles[i];
            if (!pt.active) continue;
            const p = pt.t / Math.max(0.01, pt.dur);
            const alpha = Math.max(0, 1 - p * p);
            if (alpha <= 0.005) continue;
            const r = pt.r * (1 - p * 0.45);
            g.save();
            g.alpha(alpha);
            if (pt.isStar) {
                drawStarPolygon(g, pt.x, pt.y, r * 1.45, pt.color, theme.ink, 1.8);
            } else {
                g.drawCircle(pt.x, pt.y, r, pt.color, theme.ink, 1.6);
            }
            g.restore();
        }
    }

    // ------------------------------------------------------------------------
    // Layer 4: Minimal Clean HUD (WeChat Capsule Safe x < 518) + 3-Button Dock
    // ------------------------------------------------------------------------

    private _drawTopBar(
        g: Laya.Graphics,
        model: UntangleModel,
        ctx: RenderContextState,
        theme: ThemePalette
    ): void {
        const y = LAYOUT.topBarY + ctx.safeTopOffset;
        const isDark = theme.isDark;
        const surface = isDark ? '#1E293B' : '#FFFFFF';
        const border = isDark ? '#334155' : '#CBD5E1';
        const textMain = isDark ? '#F8FAFC' : '#0F172A';
        const remMoves = model.getRemainingMoves();
        const isCreator = model.isCreatorMode;
        const isCustom = model.isCustomKnotMode;
        const lowMoves = !isCreator && remMoves <= 2 && model.status === 'playing';
        const lastMove = !isCreator && remMoves <= 1 && model.status === 'playing';

        // Compute right utility buttons FIRST so the left pill dynamically never overlaps on narrow WeChat capsules!
        const rightEdge = Math.min(512, ctx.capsuleSafeRight);
        const setCx = rightEdge - 24;
        const rstCx = setCx - 62;
        const maxLeftPillW = Math.max(256, rstCx - 34 - 38);

        // 1. Clean Minimal Level + Moves Pill (aligned to board left edge x = 38, guaranteed >= 10px gap to Restart!)
        const pillX = 38;
        const showAddMoves = !isCreator && ctx.canAddMoves && !ctx.showTitle;
        const pillW = Math.min(maxLeftPillW, showAddMoves ? 338 : 286);
        const compactAdd = showAddMoves && pillW < 326;
        const badgeW = compactAdd ? 98 : 114;
        const pillH = 52;
        g.save();
        g.alpha(isDark ? 0.28 : 0.1);
        drawRoundedRect(g, pillX, y + 5, pillW, pillH, 26, '#020617');
        g.restore();
        drawRoundedRect(
            g,
            pillX,
            y,
            pillW,
            pillH,
            26,
            lastMove ? '#FEF2F2' : surface,
            lastMove ? '#EF4444' : border,
            lastMove ? 2.2 : 1.5
        );

        const isBoss = model.config.isBoss;
        const lvNum = model.config.level;
        const isDaily = model.isDailyMode;
        const badgeFill = isCreator || isCustom ? '#7C3AED' : isDaily || isBoss ? '#F59E0B' : '#2563EB';
        drawRoundedRect(g, pillX + 6, y + 6, badgeW, 40, 20, badgeFill);
        const lvLabel = isCreator
            ? '← 退出'
            : isCustom
              ? model.customKnotKind === 'help'
                  ? '← 求助局'
                  : '← 好友结'
              : isDaily
                ? '← 今日结'
                : isBoss
                  ? `第 ${lvNum} 关 ★`
                  : `第 ${lvNum} 关`;
        drawCenteredText(
            g,
            lvLabel,
            pillX + 6 + badgeW * 0.5,
            y + 16,
            compactAdd ? 'bold 16px PingFang SC' : 'bold 18px PingFang SC',
            '#FFFFFF'
        );
        if (!ctx.showTitle) {
            if (isCreator) {
                ctx.hitRects.push({ id: 'btn_exit_creator', x: pillX, y: y - 2, w: badgeW + 10, h: 56 });
            } else if (isCustom) {
                ctx.hitRects.push({ id: 'btn_exit_custom', x: pillX, y: y - 2, w: badgeW + 10, h: 56 });
            } else if (isDaily) {
                ctx.hitRects.push({ id: 'btn_exit_daily', x: pillX, y: y - 2, w: badgeW + 10, h: 56 });
            }
        }

        const aw = compactAdd ? 74 : 82;
        const ax = pillX + pillW - aw - 8;

        // Bold scannable Moves readout (or Creator title) right inside the unified pill
        if (isCreator) {
            drawCenteredText(g, '亲手拧结出题', pillX + badgeW + (pillW - badgeW) * 0.5, y + 16, 'bold 19px PingFang SC', textMain);
        } else {
            const moveCol = lowMoves ? '#EF4444' : textMain;
            const pulseScale = lastMove ? 1 + 0.06 * Math.sin(ctx.time * 9) : 1;
            const moveLeft = pillX + 6 + badgeW;
            const moveRight = showAddMoves ? ax - 4 : pillX + pillW - 10;
            g.save();
            g.translate((moveLeft + moveRight) * 0.5, y + 26);
            g.scale(pulseScale, pulseScale);
            drawCenteredText(
                g,
                compactAdd ? `剩${remMoves}步` : `剩余 ${remMoves} 步`,
                0,
                -10,
                compactAdd ? 'bold 18px PingFang SC' : 'bold 20px PingFang SC',
                moveCol
            );
            g.restore();
        }

        // Low-Move Lifeline: compact pulsing `+3` pill appears ONLY when <= 2 moves remain (explicit coin cost when ads off!)
        if (showAddMoves) {
            const ay = y + 8;
            const ah = 36;
            const aOff = ctx.pressId === 'btn_add_moves' ? 2 : 0;
            const pulse = 0.5 + 0.5 * Math.sin(ctx.time * 7);
            g.save();
            g.alpha(0.22 + pulse * 0.2);
            drawRoundedRect(g, ax - 3, ay - 3, aw + 6, ah + 6, 20, '#10B981');
            g.restore();
            drawRoundedRect(g, ax, ay + aOff, aw, ah, 18, '#10B981');
            if (ctx.adsEnabled) {
                g.drawPoly(ax + 13, ay + 18 + aOff, POLY_PLAY_SM, '#FFFFFF');
                drawCenteredText(g, '+3步', ax + aw * 0.5 + 9, ay + 10 + aOff, 'bold 14px PingFang SC', '#FFFFFF');
            } else {
                drawCenteredText(
                    g,
                    `${ECONOMY_CONFIG.ADD_MOVES_COINS}币+3`,
                    ax + aw * 0.5,
                    ay + 10 + aOff,
                    'bold 13px PingFang SC',
                    '#FFFFFF'
                );
            }
            ctx.hitRects.push({ id: 'btn_add_moves', x: ax - 4, y: y - 2, w: aw + 6, h: 56 });
        }

        // 2. Only 2 Minimal Circular Utility Buttons (Restart + Settings) inside dynamic WeChat capsule safe zone!
        const iconInk = isDark ? '#E2E8F0' : '#334155';

        const rstPressed = ctx.pressId === 'btn_quick_restart' ? 2 : 0;
        const rstArmed = ctx.restartConfirmArmed;
        if (rstArmed) {
            const rPulse = 0.5 + 0.5 * Math.sin(ctx.time * 12);
            g.save();
            g.alpha(0.3 + rPulse * 0.25);
            g.drawCircle(rstCx, y + 26, 28 + rPulse * 3, '#F59E0B');
            g.restore();
        }
        g.save();
        g.alpha(isDark ? 0.28 : 0.1);
        g.drawCircle(rstCx, y + 30, 24, '#020617');
        g.drawCircle(setCx, y + 30, 24, '#020617');
        g.restore();
        g.drawCircle(rstCx, y + 26 + rstPressed, 24, rstArmed ? '#FEF08A' : surface, rstArmed ? '#D97706' : border, rstArmed ? 2.2 : 1.5);
        drawReloadIcon(g, rstCx, y + 26 + rstPressed, 9.5, rstArmed ? '#92400E' : iconInk);
        ctx.hitRects.push({ id: 'btn_quick_restart', x: rstCx - 28, y: y - 5, w: 56, h: 62 });

        const setPressed = ctx.pressId === 'btn_settings' ? 2 : 0;
        g.drawCircle(setCx, y + 26 + setPressed, 24, surface, border, 1.5);
        drawGearIcon(g, setCx, y + 26 + setPressed, 10.5, isDark ? '#94A3B8' : '#64748B', iconInk);
        ctx.hitRects.push({ id: 'btn_settings', x: setCx - 28, y: y - 5, w: 56, h: 62 });
    }

    /**
     * 5-Scene Diegetic Device Repair & Power-On Window (zero text bloat!):
     * Left recessed glass display morphs live from tangled static/fault (0%) -> clean repaired power-on (100%)!
     * Right concise status pill shows only actionable crossing / target-jack / creator readiness state.
     */
    private _drawStatusStrip(
        g: Laya.Graphics,
        model: UntangleModel,
        ctx: RenderContextState,
        theme: ThemePalette
    ): void {
        const y = LAYOUT.statusStripY + 3 + Math.min(20, Math.round(ctx.safeTopOffset * 0.72));
        const isDark = theme.isDark;
        const remRopes = model.getActiveRopeCount();
        const cross = model.crossings.length;
        const unsatJacks = model.getUnsatisfiedJackCount();
        const allClear = !model.isCreatorMode && (remRopes === 0 || (cross === 0 && unsatJacks === 0));
        const onlyNeedsJack = !model.isCreatorMode && !allClear && cross === 0 && unsatJacks > 0;
        const tangle = allClear ? 0 : Math.max(0, Math.min(1, ctx.tangleRatio));
        const repair01 = 1 - tangle;

        let avgEq = 0;
        for (let i = 0; i < ctx.eqLevels.length; i++) avgEq += ctx.eqLevels[i] ?? 0;
        avgEq = ctx.eqLevels.length > 0 ? avgEq / ctx.eqLevels.length : 0;

        // 1. Left Diegetic Theme Device Monitor (212x36 recessed display bezel)
        const mx = 42;
        const my = y + 2;
        const mw = 212;
        const mh = 36;
        const bezelBorder = allClear ? '#10B981' : theme.id === 'djdeck' ? '#D97706' : isDark ? '#334155' : '#475569';
        drawRoundedRect(g, mx, my, mw, mh, 14, '#0B1221', bezelBorder, allClear ? 2.0 : 1.5);
        if (allClear) {
            g.save();
            g.alpha(0.14);
            drawRoundedRect(g, mx + 2, my + 2, mw - 4, mh - 4, 12, '#10B981');
            g.restore();
        }

        if (theme.id === 'denim') {
            // Pocket Retro MP3 / Walkman Mini LCD: twin spinning reels + EQ + signal bars!
            drawRoundedRect(g, mx + 4, my + 4, mw - 8, mh - 8, 10, '#0D222B');
            const spinRate = 1.4 + repair01 * 5.2;
            const stutter = tangle > 0.25 ? Math.sin(ctx.time * 24) * tangle * 0.45 : 0;
            const ang = ctx.time * spinRate + stutter;
            const drawReel = (rcx: number) => {
                const rcy = my + 18;
                g.drawCircle(rcx, rcy, 9.5, '#07151C', repair01 > 0.7 ? '#34D399' : '#38BDF8', 1.6);
                for (let k = 0; k < 3; k++) {
                    const a = ang + (k * Math.PI * 2) / 3;
                    g.drawLine(rcx, rcy, rcx + Math.cos(a) * 7.2, rcy + Math.sin(a) * 7.2, '#E0F2FE', 1.5);
                }
                g.drawCircle(rcx, rcy, 2.4, '#F59E0B');
            };
            drawReel(mx + 24);
            drawReel(mx + 56);

            // Mini 7-bar digital EQ
            for (let b = 0; b < 7; b++) {
                const lv = ctx.eqLevels[b % Math.max(1, ctx.eqLevels.length)] ?? 0;
                const jitter = tangle * Math.abs(Math.sin(ctx.time * 29 + b * 3.7)) * 0.45;
                const hNorm = Math.min(1, 0.18 + lv * 0.72 + repair01 * 0.22 * Math.abs(Math.sin(ctx.time * 6 + b)) + jitter);
                const bh = Math.max(3, hNorm * 18);
                const col = allClear ? '#34D399' : tangle > 0.55 ? '#F59E0B' : '#38BDF8';
                drawRoundedRect(g, mx + 78 + b * 10, my + 27 - bh, 6, bh, 2, col);
            }

            // 4-step signal strength meter on far right
            const litBars = allClear ? 4 : Math.max(1, Math.round(repair01 * 4));
            for (let s = 0; s < 4; s++) {
                const sh = 5 + s * 4;
                const lit = s < litBars;
                drawRoundedRect(
                    g,
                    mx + 160 + s * 10,
                    my + 27 - sh,
                    6,
                    sh,
                    1.8,
                    lit ? (allClear ? '#22C55E' : '#38BDF8') : '#1E293B'
                );
            }
        } else if (theme.id === 'wood') {
            // Analog Recording Studio VU Needle Meter: warm amber dial + live clipping/sweet-spot needle!
            drawRoundedRect(g, mx + 4, my + 4, mw - 8, mh - 8, 10, '#23180E');
            drawAlpha(g, 0.22 + repair01 * 0.14, () => {
                drawRoundedRect(g, mx + 8, my + 6, mw - 16, mh - 12, 8, '#FEF3C7');
            });
            const nCx = mx + mw * 0.5;
            const nCy = my + mh - 3;
            // Graduated scale ticks (-0.95 .. +0.95 rad from vertical up)
            for (let t = -4; t <= 4; t++) {
                const ta = -Math.PI * 0.5 + t * 0.22;
                const col = t >= 2 ? '#EF4444' : '#F59E0B';
                g.drawLine(
                    nCx + Math.cos(ta) * 23,
                    nCy + Math.sin(ta) * 23,
                    nCx + Math.cos(ta) * 29,
                    nCy + Math.sin(ta) * 29,
                    col,
                    t === 0 ? 2.2 : 1.6
                );
            }
            // Live VU Needle: rattles into red clip zone when tangled -> glides smoothly in golden sweet spot when repaired!
            const faultAngle = 0.52 + tangle * 0.32 + Math.sin(ctx.time * 34) * tangle * 0.16;
            const musicAngle = -0.35 + (avgEq * 0.65 + 0.16 * Math.sin(ctx.time * 5.2)) * 0.9;
            const needleAng = -Math.PI * 0.5 + (faultAngle * tangle + musicAngle * repair01);
            g.drawLine(
                nCx,
                nCy,
                nCx + Math.cos(needleAng) * 27,
                nCy + Math.sin(needleAng) * 27,
                allClear ? '#34D399' : tangle > 0.5 ? '#FCA5A5' : '#FEF08A',
                2.2
            );
            g.drawCircle(nCx, nCy - 1, 4.5, '#D97706', '#FEF08A', 1.2);
            // Warm studio power lamp left + peak LED right
            g.drawCircle(mx + 18, my + 18, 4.2, allClear ? '#22C55E' : '#F59E0B');
            g.drawCircle(mx + mw - 18, my + 18, 4.2, tangle > 0.45 ? '#EF4444' : '#334155');
        } else if (theme.id === 'powerstrip') {
            // Surge Strip Smart Circuit LEDs: dim flickering amber/red fault -> crisp green/cyan power-on per cord!
            const count = Math.min(6, Math.max(3, model.totalRopes));
            const ledW = Math.min(24, Math.floor((mw - 52) / count) - 5);
            const startX = mx + 16;
            for (let b = 0; b < count; b++) {
                const active = allClear || (ctx.stemMask[b] ?? false);
                const flicker = !active && Math.sin(ctx.time * 22 + b * 4.1) > 0.25;
                const lx = startX + b * (ledW + 6);
                const ly = my + 11;
                const cId = ctx.stemColors[b];
                const litCol = allClear ? '#22C55E' : cId ? ROPE_COLOR_MAP[cId].capTop : '#38BDF8';
                if (active) {
                    drawAlpha(g, 0.28, () => drawRoundedRect(g, lx - 2, ly - 2, ledW + 4, 18, 6, litCol));
                }
                drawRoundedRect(
                    g,
                    lx,
                    ly,
                    ledW,
                    14,
                    4.5,
                    active ? litCol : flicker ? '#991B1B' : '#1E293B',
                    active ? '#FFFFFF' : '#334155',
                    1.1
                );
            }
            // Master power breaker dot on right
            const pDotCol = allClear ? '#22C55E' : tangle > 0.5 ? '#EF4444' : '#F59E0B';
            g.drawCircle(mx + mw - 16, my + 18, 5.5, pDotCol);
            if (allClear) {
                drawAlpha(g, 0.35, () => g.drawCircle(mx + mw - 16, my + 18, 9.5, '#22C55E'));
            }
        } else if (theme.id === 'djdeck') {
            // Club Turntable Symmetrical Mirror Spectrum + Twin BPM Strobe Pips!
            const bars = 11;
            const centerIdx = 5;
            const specStartX = mx + 34;
            for (let b = 0; b < bars; b++) {
                const distFromMid = Math.abs(b - centerIdx);
                const stemLv = ctx.eqLevels[distFromMid % Math.max(1, ctx.eqLevels.length)] ?? 0;
                const staticNoise = tangle * Math.abs(Math.sin(ctx.time * 38 + b * 5.1)) * 0.55;
                const smoothPulse = repair01 * (0.25 + 0.65 * stemLv + 0.18 * Math.sin(ctx.time * 9 - distFromMid * 0.7));
                const bh = Math.max(4, Math.min(22, (smoothPulse + staticNoise) * 22));
                const col =
                    allClear
                        ? distFromMid <= 1
                            ? '#FACC15'
                            : distFromMid <= 3
                              ? '#38BDF8'
                              : '#A855F7'
                        : tangle > 0.55
                          ? '#F97316'
                          : distFromMid <= 2
                            ? '#FACC15'
                            : '#38BDF8';
                drawRoundedRect(g, specStartX + b * 13, my + 28 - bh, 8, bh, 2.5, col);
            }
            // Twin flanking BPM strobe LEDs
            const beatGlow = 0.55 + 0.45 * Math.sin(ctx.time * (allClear ? 10 : 18));
            const strobeCol = allClear ? '#34D399' : '#F59E0B';
            drawAlpha(g, beatGlow, () => {
                g.drawCircle(mx + 16, my + 18, 5, strobeCol);
                g.drawCircle(mx + mw - 16, my + 18, 5, strobeCol);
            });
        } else {
            // Default 'toy' (Ceramic Patchbay): Phosphor Lab Oscilloscope!
            // Jagged coral/amber static jitter when tangled -> silky glowing emerald sine wave when repaired!
            const midY = my + mh * 0.5;
            g.save();
            g.alpha(0.25);
            g.drawLine(mx + 16, midY, mx + mw - 12, midY, '#334155', 1.2);
            g.restore();
            const pts = this._scopeScratch;
            const samples = 26;
            pts.length = (samples + 1) * 2;
            const sx0 = mx + 22;
            const sxW = mw - 34;
            const waveAmp = 4.2 + (0.45 + avgEq * 0.9) * 6.4;
            for (let i = 0; i <= samples; i++) {
                const u = i / samples;
                const env = Math.sin(u * Math.PI);
                const cleanWave = Math.sin(u * Math.PI * 4 - ctx.time * 8.5) * waveAmp * env;
                const staticSpike =
                    (Math.sin(ctx.time * 41 + i * 7.3) * 0.65 + Math.cos(ctx.time * 27 - i * 11.1) * 0.35) *
                    tangle *
                    10.5 *
                    (0.35 + 0.65 * env);
                pts[i * 2] = sx0 + u * sxW;
                pts[i * 2 + 1] = midY + cleanWave * (0.35 + 0.65 * repair01) + staticSpike;
            }
            const traceCol = allClear ? '#34D399' : tangle > 0.48 ? '#FB923C' : '#38BDF8';
            g.save();
            g.alpha(0.28);
            g.drawLines(0, 0, pts, traceCol, 5.2);
            g.restore();
            g.drawLines(0, 0, pts, allClear ? '#A7F3D0' : traceCol, 2.2);
            // Tiny phosphor power indicator dot on left
            g.drawCircle(mx + 12, midY, 3.8, allClear ? '#22C55E' : tangle > 0.5 ? '#F43F5E' : '#F59E0B');
        }

        // 2. Right Concise Status Pill + Live Animated Win-Streak Flame Pill tucked cleanly in open center channel!
        let rightEdgeX = DESIGN_W - 42;
        if (model.isCreatorMode) {
            let allTangled = cross >= 2;
            if (allTangled) {
                for (let i = 0; i < model.ropes.length; i++) {
                    const r = model.ropes[i];
                    if (r.state === 'active' && r.crossingCount === 0 && r.jackSatisfied) {
                        allTangled = false;
                        break;
                    }
                }
            }
            const chipText = allTangled ? `✓ 已拧 ${cross} 处 · 可出题` : `已拧 ${cross} 处交叉`;
            const chipW = allTangled ? 198 : 138;
            const chipX = DESIGN_W - 42 - chipW;
            rightEdgeX = chipX;
            drawRoundedRect(
                g,
                chipX,
                my + 3,
                chipW,
                30,
                15,
                allTangled ? '#ECFDF5' : isDark ? '#1E293B' : '#FFFFFF',
                allTangled ? '#10B981' : isDark ? '#334155' : '#CBD5E1',
                1.5
            );
            drawCenteredText(
                g,
                chipText,
                chipX + chipW * 0.5,
                my + 10,
                'bold 14px PingFang SC',
                allTangled ? '#047857' : isDark ? '#CBD5E1' : '#475569'
            );
        } else if (allClear) {
            const okText =
                theme.id === 'powerstrip'
                    ? '✓ 通电恢复'
                    : theme.id === 'djdeck' || theme.id === 'wood'
                      ? '✓ 音轨满格'
                      : '✓ 信号满格';
            const chipW = 122;
            const chipX = DESIGN_W - 42 - chipW;
            rightEdgeX = chipX;
            drawRoundedRect(g, chipX, my + 3, chipW, 30, 15, '#ECFDF5', '#10B981', 1.6);
            drawCenteredText(g, okText, chipX + chipW * 0.5, my + 10, 'bold 14px PingFang SC', '#047857');
        } else {
            const chipText = onlyNeedsJack ? `⚡ ${unsatJacks} 根待插同色孔` : `${cross} 处交叉`;
            const chipW = onlyNeedsJack ? 186 : 112;
            const chipX = DESIGN_W - 42 - chipW;
            rightEdgeX = chipX;
            const chipBg = onlyNeedsJack ? '#FEF3C7' : isDark ? '#1E293B' : '#FFFFFF';
            const chipBd = onlyNeedsJack ? '#F59E0B' : isDark ? '#334155' : '#CBD5E1';
            const chipFg = onlyNeedsJack ? '#B45309' : isDark ? '#CBD5E1' : '#475569';
            drawRoundedRect(g, chipX, my + 3, chipW, 30, 15, chipBg, chipBd, 1.4);
            drawCenteredText(g, chipText, chipX + chipW * 0.5, my + 10, 'bold 14px PingFang SC', chipFg);
        }

        // Live 3-Tier Animated Win-Streak Flame Pill sitting cleanly between the Diegetic Monitor & Right Status Chip!
        const streakTier = !model.isDailyMode && !model.isCreatorMode ? getStreakFlameTier(ctx.winStreak) : 0;
        if (streakTier > 0) {
            const spW = 78;
            const spH = 30;
            const spX = Math.max(mx + mw + 10, rightEdgeX - spW - 10);
            const spY = my + 3;
            const spBg = streakTier >= 3 ? '#0F172A' : streakTier === 2 ? '#1C1917' : '#FEF3C7';
            const spBd = streakTier >= 3 ? '#38BDF8' : streakTier === 2 ? '#F97316' : '#F59E0B';
            const spFg = streakTier >= 3 ? '#E0F2FE' : streakTier === 2 ? '#FDE047' : '#B45309';
            drawRoundedRect(g, spX, spY, spW, spH, 15, spBg, spBd, 1.8);
            drawStreakFlameIcon(g, spX + 17, spY + 15, 0.82, ctx.time, streakTier);
            drawCenteredText(g, `${ctx.winStreak}连`, spX + 49, spY + 7, 'bold 14px PingFang SC', spFg);
        }
    }

    /** Sleek non-blocking 1-line cue shown only on debut levels before the 1st move */
    private _drawMechanicTipPill(
        g: Laya.Graphics,
        tip: string,
        ctx: RenderContextState,
        _theme: ThemePalette
    ): void {
        const bw = 540;
        const bh = 38;
        const bx = (DESIGN_W - bw) * 0.5;
        const by = LAYOUT.boardY + 14;
        const bob = Math.sin(ctx.time * 4.2) * 1.4;
        drawAlpha(g, 0.14, () => drawRoundedRect(g, bx, by + 5 + bob, bw, bh, 19, '#020617'));
        drawRoundedRect(g, bx, by + bob, bw, bh, 19, '#FFFBEB', '#F59E0B', 1.8);
        drawCenteredText(g, tip, DESIGN_W * 0.5, by + 10 + bob, 'bold 15px PingFang SC', '#92400E');
    }

    /** Crystal-clear 1-line Smart Hint guidance banner when Hint is active */
    private _drawHintGuidePill(
        g: Laya.Graphics,
        copy: string,
        ctx: RenderContextState,
        _theme: ThemePalette
    ): void {
        const bw = 440;
        const bh = 38;
        const bx = (DESIGN_W - bw) * 0.5;
        const by = LAYOUT.boardY + 14;
        const bob = Math.sin(ctx.time * 5.0) * 1.4;
        drawAlpha(g, 0.14, () => drawRoundedRect(g, bx, by + 5 + bob, bw, bh, 19, '#020617'));
        drawRoundedRect(g, bx, by + bob, bw, bh, 19, '#ECFDF5', '#10B981', 1.8);
        drawCenteredText(g, copy, DESIGN_W * 0.5, by + 10 + bob, 'bold 16px PingFang SC', '#065F46');
    }

    private _drawBottomDock(
        g: Laya.Graphics,
        model: UntangleModel,
        ctx: RenderContextState,
        theme: ThemePalette
    ): void {
        const cy = LAYOUT.dockY + 48;
        const r = 36;
        const isDarkTheme = theme.isDark;

        if (model.isCreatorMode) {
            const cross = model.crossings.length;
            let ready = cross >= 2;
            if (ready) {
                for (let i = 0; i < model.ropes.length; i++) {
                    const rp = model.ropes[i];
                    if (rp.state === 'active' && rp.crossingCount === 0 && rp.jackSatisfied) {
                        ready = false;
                        break;
                    }
                }
            }
            const canCreatorUndo = model.canUndo();
            const offFill = isDarkTheme ? '#334155' : '#CBD5E1';
            const offLip = isDarkTheme ? '#1E293B' : '#94A3B8';
            const cDefs = [
                { id: 'btn_undo', label: '撤销', accent: '#64748B', lip: '#475569', icon: 'undo' as const, enabled: canCreatorUndo },
                { id: 'btn_creator_shape', label: '换盘', accent: '#3B82F6', lip: '#2563EB', icon: 'shape' as const, enabled: true },
                { id: 'btn_creator_play', label: '试玩', accent: '#10B981', lip: '#059669', icon: 'play' as const, enabled: true },
                { id: 'btn_creator_share', label: '发好友', accent: '#F59E0B', lip: '#D97706', icon: 'share' as const, enabled: true },
            ];
            const xs = [132, 294, 456, 618];
            const cr = 34;
            for (let i = 0; i < cDefs.length; i++) {
                const d = cDefs[i];
                const cx = xs[i];
                const pressed = d.enabled && ctx.pressId === d.id ? 3 : 0;
                const fill = d.enabled ? d.accent : offFill;
                const lip = d.enabled ? d.lip : offLip;
                if (ready && d.icon === 'share') {
                    const pulse = 0.4 + 0.3 * Math.sin(ctx.time * 6.5);
                    g.save();
                    g.alpha(pulse);
                    g.drawCircle(cx, cy, cr + 9, '#F59E0B');
                    g.restore();
                }
                g.save();
                g.alpha(isDarkTheme ? 0.32 : 0.14);
                g.drawCircle(cx, cy + 8, cr, '#020617');
                g.restore();
                g.drawCircle(cx, cy + 4, cr, lip);
                g.drawCircle(cx, cy + pressed, cr, fill);
                if (d.enabled) {
                    g.save();
                    g.alpha(0.18);
                    g.drawCircle(cx, cy - 8 + pressed, cr * 0.68, '#FFFFFF');
                    g.restore();
                }

                if (d.icon === 'undo') {
                    g.drawLine(cx - 10, cy - 4 + pressed, cx + 8, cy - 4 + pressed, '#FFFFFF', 3.6);
                    g.drawLine(cx + 8, cy - 4 + pressed, cx + 8, cy + 10 + pressed, '#FFFFFF', 3.6);
                    g.drawLine(cx + 8, cy + 10 + pressed, cx - 7, cy + 10 + pressed, '#FFFFFF', 3.6);
                    g.drawPoly(cx - 14, cy - 4 + pressed, POLY_UNDO_ARROW, '#FFFFFF');
                } else if (d.icon === 'shape') {
                    // Clean 2x2 pegboard switch glyph
                    drawRoundedRect(g, cx - 12, cy - 12 + pressed, 10, 10, 3, '#FFFFFF');
                    drawRoundedRect(g, cx + 2, cy - 12 + pressed, 10, 10, 3, '#FFFFFF');
                    drawRoundedRect(g, cx - 12, cy + 2 + pressed, 10, 10, 3, '#FFFFFF');
                    drawRoundedRect(g, cx + 2, cy + 2 + pressed, 10, 10, 3, '#FFFFFF');
                } else if (d.icon === 'play') {
                    g.drawPoly(cx + 2, cy + pressed, POLY_CREATOR_PLAY, '#FFFFFF');
                } else {
                    // Clean paper-plane share arrow
                    g.drawPoly(cx, cy + pressed, POLY_CREATOR_SHARE, '#FFFFFF');
                    g.drawLine(cx + 12, cy - 11 + pressed, cx - 1, cy + 2 + pressed, '#D97706', 2.2);
                }

                drawCenteredText(
                    g,
                    d.label,
                    cx,
                    cy + cr + 12,
                    'bold 15px PingFang SC',
                    d.enabled ? theme.dockText : '#94A3B8'
                );
                ctx.hitRects.push({ id: d.id, x: cx - 50, y: cy - 44, w: 100, h: 104 });
            }
            return;
        }

        const hintLeft = model.helpersRemaining.hint;
        const snipLeft = model.helpersRemaining.snip;
        const lastMoveUndoCue = model.getRemainingMoves() <= 1 && model.canUndo() && model.status === 'playing';
        const hintNeedsRefill = hintLeft <= 0 && !model.activeHint && model.status === 'playing';
        const snipNeedsRefill = snipLeft <= 0 && !model.snipMode && model.status === 'playing';

        const defs = [
            {
                id: 'btn_undo',
                label: '撤销',
                accent: '#10B981',
                lip: '#059669',
                badge: null as string | null,
                enabled: model.canUndo(),
                active: lastMoveUndoCue,
                refillTag: null as string | null,
                icon: 'undo' as const,
            },
            {
                id: 'btn_hint',
                label: hintNeedsRefill ? (ctx.adsEnabled ? '补充' : `${ECONOMY_CONFIG.HINT_REFILL_COINS}币`) : '提示',
                accent: '#3B82F6',
                lip: '#2563EB',
                badge: hintNeedsRefill ? '+' : `${hintLeft}`,
                enabled: (hintLeft > 0 || hintNeedsRefill) && model.status === 'playing' && !model.activeHint,
                active: model.activeHint !== null,
                refillTag: hintNeedsRefill && ctx.adsEnabled ? '▶' : null,
                icon: 'hint' as const,
            },
            {
                id: 'btn_snip',
                label: snipNeedsRefill ? (ctx.adsEnabled ? '补充' : `${ECONOMY_CONFIG.SNIP_REFILL_COINS}币`) : '剪断',
                accent: '#F59E0B',
                lip: '#D97706',
                badge: snipNeedsRefill ? '+' : `${snipLeft}`,
                enabled: (snipLeft > 0 || snipNeedsRefill) && model.status === 'playing',
                active: model.snipMode,
                refillTag: snipNeedsRefill && ctx.adsEnabled ? '▶' : null,
                icon: 'snip' as const,
            },
        ];

        const xs = [195, 375, 555];
        for (let i = 0; i < defs.length; i++) {
            const d = defs[i];
            const cx = xs[i];
            const pressed = ctx.pressId === d.id ? 3 : 0;
            const offFill = isDarkTheme ? '#334155' : '#CBD5E1';
            const offLip = isDarkTheme ? '#1E293B' : '#94A3B8';
            const fill = !d.enabled && !d.active ? offFill : d.active && d.icon !== 'undo' ? '#FEF08A' : d.accent;
            const lip = !d.enabled && !d.active ? offLip : d.active && d.icon !== 'undo' ? '#CA8A04' : d.lip;

            if (d.active) {
                const pulse = 0.4 + 0.3 * Math.sin(ctx.time * 8);
                g.save();
                g.alpha(pulse);
                g.drawCircle(cx, cy, r + 8, d.icon === 'undo' ? '#10B981' : '#F59E0B');
                g.restore();
            } else if (ctx.stuckPulse && d.icon === 'hint' && d.enabled && !ctx.showTitle) {
                const pulse = 0.5 + 0.5 * Math.sin(ctx.time * 5.2);
                g.save();
                g.alpha(0.22 + pulse * 0.28);
                g.drawCircle(cx, cy, r + 7 + pulse * 5, '#3B82F6');
                g.restore();
            }

            // Clean borderless flat-3D tactile circle (zero harsh black ring!)
            g.save();
            g.alpha(isDarkTheme ? 0.32 : 0.14);
            g.drawCircle(cx, cy + 8, r, '#020617');
            g.restore();
            g.drawCircle(cx, cy + 4, r, lip);
            g.drawCircle(cx, cy + pressed, r, fill);
            if (d.enabled || d.active) {
                g.save();
                g.alpha(0.18);
                g.drawCircle(cx, cy - 8 + pressed, r * 0.68, '#FFFFFF');
                g.restore();
            }

            const fg = d.active && d.icon !== 'undo' ? '#0F172A' : '#FFFFFF';
            if (d.icon === 'undo') {
                g.drawLine(cx - 10, cy - 4 + pressed, cx + 8, cy - 4 + pressed, fg, 3.8);
                g.drawLine(cx + 8, cy - 4 + pressed, cx + 8, cy + 10 + pressed, fg, 3.8);
                g.drawLine(cx + 8, cy + 10 + pressed, cx - 7, cy + 10 + pressed, fg, 3.8);
                g.drawPoly(cx - 14, cy - 4 + pressed, POLY_UNDO_ARROW, fg);
            } else if (d.icon === 'hint') {
                g.drawCircle(cx, cy - 4 + pressed, 11.5, undefined, fg, 3.4);
                g.drawLine(cx - 5, cy + 11 + pressed, cx + 5, cy + 11 + pressed, fg, 3.4);
                g.drawLine(cx - 3.5, cy + 15 + pressed, cx + 3.5, cy + 15 + pressed, fg, 3.0);
                g.drawCircle(cx, cy - 4 + pressed, 4, fg);
            } else {
                g.drawLine(cx - 10, cy + 9 + pressed, cx + 11, cy - 10 + pressed, fg, 3.8);
                g.drawLine(cx - 10, cy - 9 + pressed, cx + 11, cy + 10 + pressed, fg, 3.8);
                g.drawCircle(cx - 11, cy - 10 + pressed, 5.5, undefined, fg, 3.0);
                g.drawCircle(cx - 11, cy + 10 + pressed, 5.5, undefined, fg, 3.0);
            }

            // Minimal crisp badge pill (hidden on unlimited Undo; clean count or + on Hint/Snip)
            if (d.badge !== null) {
                const bgBadge = d.refillTag ? '#F59E0B' : '#FFFFFF';
                const fgBadge = d.refillTag ? '#FFFFFF' : '#0F172A';
                g.drawCircle(cx + 25, cy - 24 + pressed, 12.5, bgBadge, '#E2E8F0', 1.5);
                drawCenteredText(
                    g,
                    d.refillTag ?? d.badge,
                    cx + 25,
                    cy - 32 + pressed,
                    'bold 14px PingFang SC',
                    fgBadge
                );
            }

            drawCenteredText(
                g,
                d.label,
                cx,
                cy + r + 12,
                'bold 15px PingFang SC',
                d.enabled || d.active ? theme.dockText : '#94A3B8'
            );
            ctx.hitRects.push({ id: d.id, x: cx - 54, y: cy - 44, w: 108, h: 106 });
        }
    }

    /** Non-Blocking 1-Level Premium Cord Skin Trial Ribbon placed cleanly in board-to-dock gap (zero socket overlap!) */
    private _drawSkinTrialRibbon(
        g: Laya.Graphics,
        model: UntangleModel,
        ctx: RenderContextState,
        theme: ThemePalette
    ): void {
        if (ctx.showTitle || ctx.showSettings || ctx.showCheckIn || ctx.drawerTab !== 'none' || model.status !== 'playing') {
            return;
        }
        const ry = 1076;
        const rh = 38;
        const ink = theme.ink;

        if (ctx.trialCordSkin) {
            const sk = CORD_SKINS.find((s) => s.id === ctx.trialCordSkin);
            if (!sk) return;
            const rw = 224;
            const rx = (DESIGN_W - rw) * 0.5;
            const pOff = ctx.pressId === 'btn_open_workshop' ? 2 : 0;
            drawRoundedRect(g, rx, ry + 3, rw, rh, 19, '#0F172A');
            drawRoundedRect(g, rx, ry + pOff, rw, rh, 19, '#1E293B', sk.accent, 2.2);
            g.drawCircle(rx + 22, ry + 19 + pOff, 7.5, sk.accent, '#FFFFFF', 1.5);
            g.fillText(`试玩中 · ${sk.nameZh}`, rx + 38, ry + 10 + pOff, 'bold 15px PingFang SC', '#FEF08A', 'left');
            ctx.hitRects.push({ id: 'btn_open_workshop', x: rx, y: ry, w: rw, h: rh + 4 });
            return;
        }
        void ink;
    }

    private _drawSnipBanner(g: Laya.Graphics, ctx: RenderContextState, theme: (typeof THEME_PALETTES)['toy']): void {
        const bw = 390;
        const bh = 46;
        const bx = (DESIGN_W - bw) * 0.5;
        const by = LAYOUT.boardY + 18;
        const bob = Math.sin(ctx.time * 6) * 2.5;
        drawRoundedRect(g, bx, by + 4 + bob, bw, bh, 23, '#B45309', theme.ink, 2.8);
        drawRoundedRect(g, bx, by + bob, bw, bh, 23, '#FEF08A', theme.ink, 2.8);
        drawCenteredText(g, '✂ 点击任意一根软绳直接剪断！', DESIGN_W * 0.5, by + 13 + bob, 'bold 20px PingFang SC', theme.ink);
    }

    private _drawFloatBubbles(g: Laya.Graphics, ctx: RenderContextState, _theme: (typeof THEME_PALETTES)['toy']): void {
        for (let i = 0; i < ctx.floatBubbles.length; i++) {
            const b = ctx.floatBubbles[i];
            if (!b.active) continue;
            const p = b.t / Math.max(0.01, b.dur);
            const alpha = p < 0.7 ? 1 : Math.max(0, 1 - (p - 0.7) / 0.3);
            if (alpha <= 0.005) continue;
            const sc = p < 0.22 ? easeOutBack(p / 0.22) : 1;
            const y = b.y - p * 48;
            let visualW = 0;
            for (let ci = 0; ci < b.text.length; ci++) {
                visualW += b.text.charCodeAt(ci) > 127 ? 20 : 11;
            }
            const bw = Math.min(680, Math.max(146, visualW + 44));
            const bh = 44;
            // Clamp bubble strictly inside screen edges so outer-column socket feedback never clips off-screen!
            const clampedX = Math.max(bw * 0.5 + 16, Math.min(DESIGN_W - bw * 0.5 - 16, b.x));

            g.save();
            g.alpha(alpha);
            g.translate(clampedX, y);
            g.scale(sc, sc);
            g.save();
            g.alpha(0.14);
            drawRoundedRect(g, -bw * 0.5, -bh * 0.5 + 5, bw, bh, 22, '#020617');
            g.restore();
            drawRoundedRect(g, -bw * 0.5, -bh * 0.5, bw, bh, 22, b.bg, '#E2E8F0', 1.5);
            drawCenteredText(g, b.text, 0, -10, 'bold 18px PingFang SC', b.fg);
            g.restore();
        }
    }

    // ------------------------------------------------------------------------
    // Crisp Title Overlay + Victory / Out-of-Moves Modals
    // ------------------------------------------------------------------------

    /** Airy Minimalist Title Screen (Interface In Game style: single hero CTA, clean floating emblem, zero dashboard clutter) */
    private _drawTitleOverlay(
        g: Laya.Graphics,
        model: UntangleModel,
        ctx: RenderContextState,
        theme: ThemePalette
    ): void {
        const ink = theme.ink;
        drawAlpha(g, ctx.titleAlpha, () => {
            // 1. Edge-to-edge atmospheric scrim (covers 20:9 / ultra-tall overscan with zero bright bars!)
            drawFullscreenScrim(g, ctx, 0.74, '#0B1221');
            drawAlpha(g, 0.05, () => g.drawCircle(DESIGN_W * 0.5, 310, 310, '#38BDF8'));
            drawAlpha(g, 0.055, () => g.drawCircle(DESIGN_W * 0.5, 290, 175, '#FACC15'));

            // 2. Minimal Top Row (Coin pill + Badge collection pill left + Settings gear right, strictly inside WeChat capsule safe zone!)
            const topY = 44 + ctx.safeTopOffset;
            const coinW = 138;
            const coinH = 46;
            const coinOff = ctx.pressId === 'btn_open_workshop_coin' ? 2 : 0;
            drawRoundedRect(g, 38, topY + coinOff, coinW, coinH, 23, '#1E293B', '#334155', 1.5);
            drawGoldCoinIcon(g, 64, topY + 23 + coinOff, 11.5);
            g.fillText(`${ctx.coins}`, 84, topY + 13 + coinOff, 'bold 19px PingFang SC', '#FEF08A', 'left');
            ctx.hitRects.push({ id: 'btn_open_workshop_coin', x: 32, y: topY - 6, w: coinW + 10, h: coinH + 12 });

            // Direct Home Shortcut to Master Badges Collection (`★ N/8` + pulsing bounty dot when rewards ready!)
            const bdgX = 186;
            const bdgW = 100;
            const bdgOff = ctx.pressId === 'btn_open_badges_top' ? 2 : 0;
            const hasBounty = ctx.unclaimedBadgeCount > 0;
            drawRoundedRect(g, bdgX, topY + bdgOff, bdgW, coinH, 23, '#1E293B', hasBounty ? '#F59E0B' : '#334155', hasBounty ? 2.0 : 1.5);
            drawStarPolygon(g, bdgX + 24, topY + 23 + bdgOff, 10.5, '#F59E0B', '#FEF08A', 1.4);
            g.fillText(
                `${ctx.unlockedBadges.size}/${ACHIEVEMENTS.length}`,
                bdgX + 42,
                topY + 13 + bdgOff,
                'bold 18px PingFang SC',
                hasBounty ? '#FEF08A' : '#E2E8F0',
                'left'
            );
            if (hasBounty) {
                const dotPulse = 0.75 + 0.25 * Math.sin(ctx.time * 6.5);
                g.drawCircle(bdgX + bdgW - 8, topY + 7 + bdgOff, 6.5 * dotPulse, '#EF4444', '#FEF08A', 1.8);
            }
            ctx.hitRects.push({ id: 'btn_open_badges_top', x: bdgX - 4, y: topY - 6, w: bdgW + 8, h: coinH + 12 });

            const setCx = Math.min(512, ctx.capsuleSafeRight) - 24;
            const setCy = topY + 23;
            const setOff = ctx.pressId === 'btn_settings' ? 2 : 0;
            g.drawCircle(setCx, setCy + setOff, 23, '#1E293B', '#334155', 1.5);
            drawGearIcon(g, setCx, setCy + setOff, 10.5, '#CBD5E1', '#0F172A');
            ctx.hitRects.push({ id: 'btn_settings', x: setCx - 32, y: setCy - 32, w: 64, h: 64 });

            // Mandatory CADPA 8+ compliance badge tucked cleanly on left edge below Coin Pill
            drawCadpaAgeBadge(g, 38, topY + 62);

            // 3. Floating Minimal Emblem + Crisp Display Title
            const bob = Math.sin(ctx.time * 2.1) * 4;
            const cy0 = 286 + bob;
            drawAlpha(g, 0.18, () => g.drawCircle(DESIGN_W * 0.5, cy0, 74, '#1E293B', '#38BDF8', 1.8));

            const drawCrestCord = (x0: number, y0: number, x1: number, y1: number, col: RopeColorId) => {
                const cd = ROPE_COLOR_MAP[col];
                drawAlpha(g, 0.28, () => g.drawLine(x0, y0 + 6, x1, y1 + 6, '#020617', 20));
                g.drawLine(x0, y0, x1, y1, '#020617', 22);
                g.drawLine(x0, y0, x1, y1, cd.base, 15);
                g.drawLine(x0, y0 - 2.5, x1, y1 - 2.5, cd.highlight, 4);
                g.drawCircle(x0, y0, 14, cd.capTop, '#020617', 2.4);
                g.drawCircle(x0 - 3, y0 - 3, 3.6, '#FFFFFF');
                g.drawCircle(x1, y1, 14, cd.capTop, '#020617', 2.4);
                g.drawCircle(x1 - 3, y1 - 3, 3.6, '#FFFFFF');
            };
            drawCrestCord(200, cy0 + 24, 550, cy0 - 16, 'cobalt');
            drawCrestCord(218, cy0 - 22, 532, cy0 + 26, 'coral');
            drawCrestCord(282, cy0 + 30, 468, cy0 - 28, 'sun');

            drawShadowText(g, '解开耳机线', DESIGN_W * 0.5, 376, 'bold 58px PingFang SC', '#FFFFFF', '#020617', 0.5, 4);
            drawCenteredText(g, '拖动插头 · 解开缠绕', DESIGN_W * 0.5, 456, 'bold 18px PingFang SC', '#94A3B8');

            // 4. Clean Floating Action Stack (no heavy dashboard card!)
            const curLv = Math.max(1, model.config.level);
            const bw = 420;
            const bh = 82;
            const bx = (DESIGN_W - bw) * 0.5;
            const by = 608;
            const pOff = ctx.pressId === 'btn_start' ? 4 : 0;
            drawCommercialCTA(g, bx, by, bw, bh, 41, '#10B981', '#059669', ink, pOff, ctx.time, true);
            const startLabel = ctx.bestLevel > 1 ? `▶  继续 第 ${curLv} 关` : '▶  开始游戏';
            drawCenteredText(g, startLabel, DESIGN_W * 0.5, by + 26 + pOff, 'bold 28px PingFang SC', '#FFFFFF');
            ctx.hitRects.push({ id: 'btn_start', x: bx, y: by, w: bw, h: bh + 8 });

            // Sleek Secondary Pill: Daily Master Knot
            const dw = 300;
            const dh = 54;
            const dx = (DESIGN_W - dw) * 0.5;
            const dy = 720;
            const dOff = ctx.pressId === 'btn_daily' ? 2 : 0;
            drawRoundedRect(
                g,
                dx,
                dy + dOff,
                dw,
                dh,
                27,
                ctx.dailyDoneToday ? '#1E293B' : '#292524',
                ctx.dailyDoneToday ? '#334155' : '#F59E0B',
                1.8
            );
            drawCalendarIcon(g, dx + 44, dy + 27 + dOff, 0.95);
            const dailyLabel = ctx.dailyDoneToday ? '今日一结 · 已完成' : '今日一结';
            drawCenteredText(
                g,
                dailyLabel,
                DESIGN_W * 0.5 + 14,
                dy + 17 + dOff,
                'bold 18px PingFang SC',
                ctx.dailyDoneToday ? '#94A3B8' : '#FEF08A'
            );
            ctx.hitRects.push({ id: 'btn_daily', x: dx, y: dy, w: dw, h: dh + 6 });

            // 5. Minimal Bottom Icon Row (4 airy circular icon actions, zero bulky cards!)
            let canBuyNewSkin = false;
            for (let i = 0; i < CORD_SKINS.length; i++) {
                const sk = CORD_SKINS[i];
                if (!ctx.ownedCordSkins.has(sk.id) && ctx.coins >= sk.costCoins) {
                    canBuyNewSkin = true;
                    break;
                }
            }

            const navItems: Array<{
                id: string;
                label: string;
                kind: 'workshop' | 'creator' | 'checkin' | 'tiers';
                alertRed?: boolean;
                alertGold?: boolean;
            }> = [
                { id: 'btn_open_workshop', label: '工坊', kind: 'workshop', alertGold: canBuyNewSkin },
                { id: 'btn_open_creator', label: '拧结', kind: 'creator' },
                { id: 'btn_open_checkin', label: '签到', kind: 'checkin', alertRed: ctx.canCheckInToday },
                { id: 'btn_open_tiers', label: '选关', kind: 'tiers' },
            ];

            const navSpacing = 148;
            const navStartCx = DESIGN_W * 0.5 - navSpacing * 1.5;
            const navCy = ctx.bannerSafeBottom ? 1044 : 1148;

            for (let i = 0; i < navItems.length; i++) {
                const item = navItems[i];
                const icx = navStartCx + i * navSpacing;
                const yOff = ctx.pressId === item.id ? 2 : 0;

                g.drawCircle(
                    icx,
                    navCy + yOff,
                    32,
                    item.alertRed ? '#272016' : '#1E293B',
                    item.alertRed ? '#F59E0B' : '#334155',
                    item.alertRed ? 2.0 : 1.5
                );
                if (item.kind === 'workshop') drawWorkshopIcon(g, icx, navCy + yOff, 1.0);
                else if (item.kind === 'creator') drawKnotCreatorIcon(g, icx, navCy + yOff, 1.05);
                else if (item.kind === 'checkin') drawGiftBoxIcon(g, icx, navCy + 1 + yOff, 1.0);
                else drawLadderIcon(g, icx, navCy + yOff, 0.96);

                drawCenteredText(
                    g,
                    item.label,
                    icx,
                    navCy + 42,
                    'bold 15px PingFang SC',
                    item.alertRed ? '#FEF08A' : '#CBD5E1'
                );

                if (item.alertRed) {
                    const dp = 6.5 + 1.2 * Math.sin(ctx.time * 7);
                    g.drawCircle(icx + 22, navCy - 22 + yOff, dp, '#EF4444', '#FEF08A', 1.8);
                } else if (item.alertGold) {
                    g.drawCircle(icx + 22, navCy - 22 + yOff, 6, '#F59E0B', '#FFFFFF', 1.6);
                }

                ctx.hitRects.push({ id: item.id, x: icx - 44, y: navCy - 38, w: 88, h: 100 });
            }
        });
    }

    /** Clean Commercial 3-Tab Studio Drawer: 🎨 Cord Workshop | 🏅 Master Badges | 🎯 Big-Tier Milestones */
    private _drawStudioDrawer(g: Laya.Graphics, model: UntangleModel, ctx: RenderContextState, theme: ThemePalette): void {
        const ink = theme.ink;
        drawFullscreenScrim(g, ctx, 0.56, '#0F172A');

        const cw = 636;
        const ch = ctx.drawerTab === 'workshop' ? 916 : ctx.drawerTab === 'badges' && ctx.unclaimedBadgeCount > 0 ? 842 : 810;
        const cx = (DESIGN_W - cw) * 0.5;
        const cy = ctx.drawerTab === 'workshop' ? 196 : ctx.drawerTab === 'badges' && ctx.unclaimedBadgeCount > 0 ? 224 : 240;

        // Native mobile tap-outside-card to dismiss drawer!
        ctx.hitRects.push({ id: 'btn_scrim_close', x: ctx.overscanX, y: ctx.overscanY, w: ctx.overscanW, h: ctx.overscanH });
        ctx.hitRects.push({ id: 'btn_modal_noop', x: cx, y: cy, w: cw, h: ch });

        drawArchitecturalPanel(g, cx, cy, cw, ch, 36, theme.panelTop, theme.panelLip, ink);

        // Unified Recessed Top Segment Tab Bar + Crisp Machined Close Button
        const tabY = cy + 24;
        const tabW = 166;
        const tabH = 48;
        drawRoundedRect(g, cx + 20, tabY - 4, tabW * 3 + 28, tabH + 8, 28, '#E2E8F0', '#CBD5E1', 2);
        const tabs: Array<{ key: DrawerTab; id: string; label: string }> = [
            { key: 'workshop', id: 'btn_tab_workshop', label: '线材工坊' },
            { key: 'badges', id: 'btn_tab_badges', label: `勋章 ${ctx.unlockedBadges.size}/${ACHIEVEMENTS.length}` },
            { key: 'tiers', id: 'btn_tab_tiers', label: '阶梯直达' },
        ];
        for (let i = 0; i < tabs.length; i++) {
            const tb = tabs[i];
            const tx = cx + 24 + i * (tabW + 10);
            const active = ctx.drawerTab === tb.key;
            if (active) {
                drawRoundedRect(g, tx, tabY + 3, tabW, tabH, 24, '#1D4ED8', ink, 2.4);
                drawRoundedRect(g, tx, tabY, tabW, tabH, 24, '#2563EB', ink, 2.4);
                drawAlpha(g, 0.25, () => drawRoundedRect(g, tx + 14, tabY + 4, tabW - 28, 12, 6, '#FFFFFF'));
            } else {
                drawRoundedRect(g, tx, tabY, tabW, tabH, 24, '#F8FAFC', '#CBD5E1', 1.8);
            }
            drawCenteredText(g, tb.label, tx + tabW * 0.5, tabY + 14, 'bold 18px PingFang SC', active ? '#FFFFFF' : '#475569');
            if (tb.key === 'badges' && ctx.unclaimedBadgeCount > 0) {
                g.drawCircle(tx + tabW - 14, tabY + 10, 6.5, '#EF4444', '#FEF08A', 1.8);
            }
            ctx.hitRects.push({ id: tb.id, x: tx, y: tabY, w: tabW, h: tabH });
        }

        const clX = cx + cw - 44;
        const clY = tabY + 24;
        g.drawCircle(clX, clY + 3, 22, '#DC2626', ink, 2.4);
        g.drawCircle(clX, clY, 22, '#FEE2E2', '#EF4444', 2.4);
        drawCenteredText(g, '✕', clX, clY - 12, 'bold 21px PingFang SC', '#B91C1C');
        ctx.hitRects.push({ id: 'btn_close_drawer', x: clX - 32, y: clY - 32, w: 64, h: 64 });

        if (ctx.drawerTab === 'workshop') {
            // Unified Dark-Obsidian Coin Balance Strip (left-anchored icon avoids collision with 4-5 digit balances!)
            drawRoundedRect(g, cx + 28, cy + 92, cw - 56, 48, 24, '#0F172A', '#D97706', 2.2);
            drawGoldCoinIcon(g, cx + 62, cy + 116, 12);
            g.fillText(
                `当前金币：${ctx.coins}  ·  已收集 ${ctx.ownedCordSkins.size}/${CORD_SKINS.length} 款发烧线材`,
                cx + 84,
                cy + 106,
                'bold 18px PingFang SC',
                '#FEF08A',
                'left'
            );

            // 2x3 Commercial 5-Tier Rarity Cord Showcase Cards!
            const cardW = 280;
            const cardH = 186;
            const startY = cy + 150;
            for (let i = 0; i < CORD_SKINS.length; i++) {
                const sk = CORD_SKINS[i];
                const rar = RARITY_STYLES[sk.rarity];
                const col = i % 2;
                const row = Math.floor(i / 2);
                const bx = cx + 28 + col * (cardW + 20);
                const by = startY + row * (cardH + 12);
                const owned = ctx.ownedCordSkins.has(sk.id);
                const equipped = owned && ctx.cordSkin === sk.id;
                const canAfford = ctx.coins >= sk.costCoins;
                const hitId = `btn_cord_skin_${sk.id}`;
                const pOff = ctx.pressId === hitId ? 3 : 0;

                // Rarity-tiered 3D card chassis + tonal bottom enamel wash
                drawRoundedRect(
                    g,
                    bx,
                    by + 6,
                    cardW,
                    cardH,
                    24,
                    equipped ? '#047857' : rar.lip,
                    equipped ? ink : rar.border,
                    2.6
                );
                drawRoundedRect(
                    g,
                    bx,
                    by + pOff,
                    cardW,
                    cardH,
                    24,
                    equipped ? '#ECFDF5' : rar.cardBg,
                    equipped ? '#10B981' : rar.border,
                    equipped || sk.rarity === 'legendary' ? 3.2 : 2.4
                );
                drawAlpha(g, 0.55, () =>
                    drawRoundedRect(g, bx + 4, by + cardH * 0.56 + pOff, cardW - 8, cardH * 0.44 - 4, 20, equipped ? '#D1FAE5' : rar.cardWash)
                );
                // Periodic golden/holographic sheen on Rare / Epic / Legendary cards!
                if (rar.hasShimmer) {
                    const cyc = (ctx.time * 0.36 + i * 0.19) % 1;
                    if (cyc < 0.28) {
                        const sp = cyc / 0.28;
                        const shX = bx + 18 + sp * (cardW - 56);
                        const shPts = allocPolyBuf(8);
                        shPts[0] = 0;
                        shPts[1] = 0;
                        shPts[2] = 22;
                        shPts[3] = 0;
                        shPts[4] = 4;
                        shPts[5] = cardH - 12;
                        shPts[6] = -18;
                        shPts[7] = cardH - 12;
                        g.save();
                        g.alpha(Math.sin(sp * Math.PI) * 0.22);
                        g.drawPoly(shX, by + 6 + pOff, shPts, '#FFFFFF');
                        g.restore();
                    }
                }

                // Illuminated dark-glass swatch display case!
                const swX = bx + 16;
                const swY = by + 14 + pOff;
                const swW = cardW - 32;
                drawCordSwatchCase(g, swX, swY, swW, 56, sk.id, sk.accent, ctx.time);

                // Skin Name + Crisp Commercial 5-Tier Rarity Pill Badge
                g.fillText(sk.nameZh, bx + 18, by + 82 + pOff, 'bold 21px PingFang SC', ink, 'left');
                drawRoundedRect(g, bx + cardW - 68, by + 81 + pOff, 50, 22, 11, rar.badgeBg);
                drawCenteredText(g, rar.labelZh, bx + cardW - 43, by + 85 + pOff, 'bold 12px PingFang SC', '#FFFFFF');
                g.fillText(sk.descZh, bx + 18, by + 112 + pOff, 'bold 14px PingFang SC', '#475569', 'left');

                // Coin Unlock Pill (plus optional sleek cumulative Video Unlock pill ONLY when adsEnabled === true!)
                const abX = bx + 16;
                const abY = by + 136 + pOff;
                const abW = cardW - 32;
                const abH = 38;

                if (equipped && owned) {
                    drawRoundedRect(g, abX, abY, abW, abH, 19, '#10B981');
                    drawCenteredText(g, '✓ 已装备', abX + abW * 0.5, abY + 10, 'bold 15px PingFang SC', '#FFFFFF');
                    ctx.hitRects.push({ id: hitId, x: bx, y: by, w: cardW, h: cardH + 6 });
                } else if (owned) {
                    drawRoundedRect(g, abX, abY, abW, abH, 19, '#2563EB');
                    drawCenteredText(g, '点击装备', abX + abW * 0.5, abY + 10, 'bold 15px PingFang SC', '#FFFFFF');
                    ctx.hitRects.push({ id: hitId, x: bx, y: by, w: cardW, h: cardH + 6 });
                } else if (ctx.adsEnabled && sk.adUnlockable) {
                    const coinBtnW = 114;
                    const adBtnW = abW - coinBtnW - 8;
                    const adBtnX = abX + coinBtnW + 8;
                    const prog = ctx.skinAdProgress[sk.id] ?? 0;
                    const adHitId = `btn_cord_skin_ad_${sk.id}`;
                    drawRoundedRect(
                        g,
                        abX,
                        abY,
                        coinBtnW,
                        abH,
                        19,
                        canAfford ? '#F59E0B' : '#E2E8F0',
                        canAfford ? undefined : '#CBD5E1',
                        canAfford ? 0 : 1.4
                    );
                    drawGoldCoinIcon(g, abX + 24, abY + 19, 8.5);
                    drawCenteredText(
                        g,
                        `${sk.costCoins}`,
                        abX + 68,
                        abY + 10,
                        'bold 15px PingFang SC',
                        canAfford ? '#FFFFFF' : '#475569'
                    );
                    drawRoundedRect(g, adBtnX, abY, adBtnW, abH, 19, '#0F172A', '#38BDF8', 1.6);
                    g.drawPoly(adBtnX + 18, abY + 19, POLY_PLAY_SM, '#38BDF8');
                    drawCenteredText(
                        g,
                        `${prog}/${sk.adUnlockSteps} 免费`,
                        adBtnX + adBtnW * 0.5 + 10,
                        abY + 10,
                        'bold 13px PingFang SC',
                        '#E0F2FE'
                    );
                    ctx.hitRects.push({ id: hitId, x: abX - 4, y: abY - 4, w: coinBtnW + 6, h: abH + 10 });
                    ctx.hitRects.push({ id: adHitId, x: adBtnX - 2, y: abY - 4, w: adBtnW + 6, h: abH + 10 });
                } else if (canAfford) {
                    drawRoundedRect(g, abX, abY, abW, abH, 19, '#F59E0B');
                    drawGoldCoinIcon(g, abX + 58, abY + 19, 9.5);
                    drawCenteredText(g, `${sk.costCoins} 解锁`, abX + abW * 0.5 + 12, abY + 10, 'bold 15px PingFang SC', '#FFFFFF');
                    ctx.hitRects.push({ id: hitId, x: bx, y: by, w: cardW, h: cardH + 6 });
                } else {
                    drawRoundedRect(g, abX, abY, abW, abH, 19, '#E2E8F0', '#CBD5E1', 1.4);
                    drawGoldCoinIcon(g, abX + 56, abY + 19, 9.5);
                    drawCenteredText(g, `${sk.costCoins} 金币`, abX + abW * 0.5 + 12, abY + 10, 'bold 15px PingFang SC', '#475569');
                    ctx.hitRects.push({ id: hitId, x: bx, y: by, w: cardW, h: cardH + 6 });
                }
            }

            // 5 Real-Life Tabletop Scene Theme Unlock Strip (Free by Big Tier OR Early-Unlock with Coins!)
            const scY = cy + 756;
            drawHeaderDivider(g, DESIGN_W * 0.5, scY - 8, (cw - 56) * 0.5, '#CBD5E1');
            g.fillText('实景桌面主题（闯关免费解 · 金币抢先体验）', cx + 30, scY + 2, 'bold 15px PingFang SC', '#475569', 'left');
            const tileW = 108;
            const tileH = 98;
            const tileGap = 10;
            const tileStartX = cx + 28;
            const tileY = scY + 30;
            for (let ti = 0; ti < SCENE_THEME_UNLOCKS.length; ti++) {
                const u = SCENE_THEME_UNLOCKS[ti];
                const pal = THEME_PALETTES[u.id];
                const tx = tileStartX + ti * (tileW + tileGap);
                const unlocked = ctx.unlockedSceneThemes.has(u.id) || ctx.bestLevel >= u.unlockLv;
                const active = ctx.skinPref === u.id || (ctx.skinPref === 'auto' && ctx.skin === u.id);
                const thHitId = `btn_scene_theme_${u.id}`;
                const tOff = ctx.pressId === thHitId ? 2 : 0;

                drawRoundedRect(
                    g,
                    tx,
                    tileY + 4,
                    tileW,
                    tileH,
                    16,
                    active ? '#047857' : unlocked ? '#94A3B8' : '#CBD5E1',
                    active ? '#10B981' : '#94A3B8',
                    2
                );
                drawRoundedRect(
                    g,
                    tx,
                    tileY + tOff,
                    tileW,
                    tileH,
                    16,
                    active ? '#ECFDF5' : '#FFFFFF',
                    active ? '#10B981' : '#CBD5E1',
                    active ? 2.8 : 2
                );
                // Miniature tabletop swatch preview
                drawRoundedRect(g, tx + 10, tileY + 10 + tOff, tileW - 20, 34, 10, pal.boardTop, pal.boardLip, 2);
                g.drawCircle(tx + tileW * 0.5, tileY + 27 + tOff, 7, pal.accent, '#FFFFFF', 1.4);
                drawCenteredText(g, pal.shortZh, tx + tileW * 0.5, tileY + 50 + tOff, 'bold 15px PingFang SC', ink);

                if (unlocked) {
                    const pillCol = active ? '#10B981' : '#2563EB';
                    drawRoundedRect(g, tx + 10, tileY + 72 + tOff, tileW - 20, 20, 10, pillCol);
                    drawCenteredText(g, active ? '✓ 使用中' : '切换', tx + tileW * 0.5, tileY + 75 + tOff, 'bold 11px PingFang SC', '#FFFFFF');
                } else {
                    const canBuyTheme = ctx.coins >= u.earlyCostCoins;
                    drawRoundedRect(g, tx + 8, tileY + 72 + tOff, tileW - 16, 20, 10, canBuyTheme ? '#F59E0B' : '#E2E8F0');
                    drawCenteredText(
                        g,
                        canBuyTheme ? `${u.earlyCostCoins}币解` : u.tierTagZh,
                        tx + tileW * 0.5,
                        tileY + 75 + tOff,
                        'bold 11px PingFang SC',
                        canBuyTheme ? '#FFFFFF' : '#64748B'
                    );
                }
                ctx.hitRects.push({ id: thHitId, x: tx, y: tileY, w: tileW, h: tileH + 4 });
            }
            return;
        }

        if (ctx.drawerTab === 'badges') {
            // Career Summary 4-Stat Strip with top color rails
            const stY = cy + 92;
            const stW = 136;
            const stH = 74;
            const stats = [
                { val: `${ctx.careerStats.totalClears}`, label: '总通关卡', col: '#2563EB' },
                { val: `${ctx.careerStats.total3Stars}`, label: '三星通关', col: '#D97706' },
                { val: `×${Math.max(1, ctx.careerStats.maxCombo)}`, label: '最高连爆', col: '#EF4444' },
                { val: `${ctx.careerStats.maxStreak}`, label: '最长连胜', col: '#10B981' },
            ];
            for (let i = 0; i < stats.length; i++) {
                const sx = cx + 26 + i * (stW + 13);
                drawRoundedRect(g, sx, stY + 3, stW, stH, 18, '#CBD5E1');
                drawRoundedRect(g, sx, stY, stW, stH, 18, '#FFFFFF', '#CBD5E1', 2);
                drawRoundedRect(g, sx + 22, stY + 2, stW - 44, 4, 2, stats[i].col);
                drawCenteredText(g, stats[i].val, sx + stW * 0.5, stY + 14, 'bold 26px PingFang SC', stats[i].col);
                drawCenteredText(g, stats[i].label, sx + stW * 0.5, stY + 47, 'bold 14px PingFang SC', '#64748B');
            }

            // Optional 1-Click Claim-All Bounty Bar when >= 1 unlocked badge has unclaimed coins!
            let gridStartY = cy + 186;
            if (ctx.unclaimedBadgeCount > 0) {
                let claimableTotal = 0;
                for (let i = 0; i < ACHIEVEMENTS.length; i++) {
                    const a = ACHIEVEMENTS[i];
                    if (ctx.unlockedBadges.has(a.id) && !ctx.claimedBadges.has(a.id)) claimableTotal += a.rewardCoins;
                }
                const barY = cy + 180;
                const pOff = ctx.pressId === 'btn_claim_all_badges' ? 2 : 0;
                drawCommercialCTA(g, cx + 26, barY, cw - 52, 46, 23, '#F59E0B', '#B45309', ink, pOff, ctx.time, true);
                drawGoldCoinIcon(g, cx + 162, barY + 23 + pOff, 11);
                drawShadowText(
                    g,
                    `一键领取 ${ctx.unclaimedBadgeCount} 枚勋章赏金 (+${claimableTotal} 金币)`,
                    DESIGN_W * 0.5 + 16,
                    barY + 12 + pOff,
                    'bold 18px PingFang SC',
                    '#FFFFFF',
                    '#78350F',
                    0.45,
                    1.5
                );
                ctx.hitRects.push({ id: 'btn_claim_all_badges', x: cx + 26, y: barY, w: cw - 52, h: 52 });
                gridStartY = cy + 242;
            }

            // 2x4 Commercial Sculpted Medallion Achievement Grid (with live Gold Coin Bounty Claim!)
            const cardW = 282;
            const cardH = ctx.unclaimedBadgeCount > 0 ? 124 : 136;
            const gapY = ctx.unclaimedBadgeCount > 0 ? 14 : 16;
            for (let i = 0; i < ACHIEVEMENTS.length; i++) {
                const a = ACHIEVEMENTS[i];
                const col = i % 2;
                const row = Math.floor(i / 2);
                const bx = cx + 26 + col * (cardW + 20);
                const by = gridStartY + row * (cardH + gapY);
                const unlocked = ctx.unlockedBadges.has(a.id);
                const claimed = ctx.claimedBadges.has(a.id);
                const canClaim = unlocked && !claimed;
                const hitId = `btn_claim_badge_${a.id}`;
                const pOff = ctx.pressId === hitId ? 3 : 0;

                drawRoundedRect(
                    g,
                    bx,
                    by + 5,
                    cardW,
                    cardH,
                    22,
                    canClaim ? '#B45309' : unlocked ? '#CBD5E1' : '#E2E8F0',
                    canClaim ? ink : '#CBD5E1',
                    canClaim ? 2.4 : 1.8
                );
                drawRoundedRect(
                    g,
                    bx,
                    by + pOff,
                    cardW,
                    cardH,
                    22,
                    canClaim ? '#FFFDF2' : unlocked ? '#FFFFFF' : '#F1F5F9',
                    canClaim ? '#F59E0B' : unlocked ? a.color : '#CBD5E1',
                    canClaim ? 3.2 : unlocked ? 2.6 : 2.0
                );
                if (canClaim) {
                    drawAlpha(g, 0.5, () =>
                        drawRoundedRect(g, bx + 4, by + cardH * 0.54 + pOff, cardW - 8, cardH * 0.46 - 4, 18, '#FEF3C7')
                    );
                }

                // Double-ringed Studio Medallion Well
                const mcX = bx + 44;
                const mcY = by + cardH * 0.5 + pOff;
                g.drawCircle(mcX, mcY + 2, 29, unlocked ? '#0F172A' : '#CBD5E1');
                g.drawCircle(mcX, mcY, 28, unlocked ? a.color : '#CBD5E1', ink, unlocked ? 2.4 : 1.6);
                g.drawCircle(mcX, mcY, 22, undefined, '#FFFFFF', 1.4);
                if (unlocked) {
                    drawCenteredText(g, a.icon, mcX, mcY - 13, 'bold 23px PingFang SC', '#FFFFFF');
                } else {
                    drawPadlockIcon(g, mcX, mcY + 1, 1.35, '#64748B');
                }

                g.fillText(a.titleZh, bx + 84, by + 20 + pOff, 'bold 19px PingFang SC', unlocked ? ink : '#64748B', 'left');
                g.fillText(a.descZh, bx + 84, by + 48 + pOff, 'bold 14px PingFang SC', unlocked ? '#475569' : '#94A3B8', 'left');

                const bY = by + cardH - 38 + pOff;
                if (canClaim) {
                    drawRoundedRect(g, bx + 84, bY, 180, 28, 14, '#F59E0B', ink, 2);
                    drawGoldCoinIcon(g, bx + 112, bY + 14, 8.5);
                    drawCenteredText(g, `点击领取 +${a.rewardCoins}`, bx + 188, bY + 6, 'bold 14px PingFang SC', '#FFFFFF');
                    ctx.hitRects.push({ id: hitId, x: bx, y: by, w: cardW, h: cardH + 6 });
                } else if (claimed) {
                    drawCheckBadgeIcon(g, bx + cardW - 26, by + 24 + pOff, 13);
                    drawRoundedRect(g, bx + 84, bY, 130, 26, 13, '#ECFDF5', '#10B981', 1.5);
                    drawCenteredText(g, `已领 +${a.rewardCoins} 币`, bx + 149, bY + 5, 'bold 13px PingFang SC', '#047857');
                } else {
                    drawRoundedRect(g, bx + 84, bY, 128, 26, 13, '#E2E8F0', '#CBD5E1', 1.4);
                    drawGoldCoinIcon(g, bx + 101, bY + 13, 7.5);
                    drawCenteredText(g, `赏金 +${a.rewardCoins}`, bx + 154, bY + 5, 'bold 13px PingFang SC', '#64748B');
                }
            }
            return;
        }

        // Tab 3: Big-Tier Real-Life Scene Milestone Quick-Jump Grid + 1-Tap Return to Exact Frontier Level!
        let currentMilestoneIdx = 0;
        for (let i = 0; i < TIER_MILESTONES.length; i++) {
            if (model.config.level >= TIER_MILESTONES[i].level) currentMilestoneIdx = i;
        }
        if (ctx.bestLevel > 1) {
            const bestHitId = `btn_jump_lv_${ctx.bestLevel}`;
            const bOff = ctx.pressId === bestHitId ? 2 : 0;
            const pillW = 432;
            const pillH = 38;
            const pillX = (DESIGN_W - pillW) * 0.5;
            const pillY = cy + 94;
            drawRoundedRect(g, pillX, pillY + 3, pillW, pillH, 19, '#059669');
            drawRoundedRect(g, pillX, pillY + bOff, pillW, pillH, 19, '#ECFDF5', '#10B981', 2.0);
            drawCenteredText(
                g,
                `▶ 当前最高进度：第 ${ctx.bestLevel} 关 · 一键直达`,
                DESIGN_W * 0.5,
                pillY + 10 + bOff,
                'bold 16px PingFang SC',
                '#047857'
            );
            ctx.hitRects.push({ id: bestHitId, x: pillX - 6, y: pillY - 4, w: pillW + 12, h: pillH + 10 });
        } else {
            drawCenteredText(
                g,
                '当前最高解锁：第 1 关（通关即可解锁更多大阶！）',
                DESIGN_W * 0.5,
                cy + 102,
                'bold 17px PingFang SC',
                '#475569'
            );
        }

        const cardW = 282;
        const cardH = 136;
        const startY = cy + 148;
        for (let i = 0; i < TIER_MILESTONES.length; i++) {
            const m = TIER_MILESTONES[i];
            const col = i % 2;
            const row = Math.floor(i / 2);
            const bx = cx + 26 + col * (cardW + 20);
            const by = startY + row * (cardH + 16);
            const unlocked = m.level <= ctx.bestLevel;
            const isCurrent = unlocked && i === currentMilestoneIdx;
            const scTheme = THEME_PALETTES[m.sceneId];
            const hitId = `btn_jump_lv_${m.level}`;
            const pOff = ctx.pressId === hitId ? 3 : 0;

            drawRoundedRect(
                g,
                bx,
                by + 5,
                cardW,
                cardH,
                22,
                isCurrent ? '#047857' : unlocked ? '#CBD5E1' : '#E2E8F0',
                unlocked ? ink : '#CBD5E1',
                2.4
            );
            drawRoundedRect(
                g,
                bx,
                by + pOff,
                cardW,
                cardH,
                22,
                isCurrent ? '#ECFDF5' : unlocked ? '#FFFFFF' : '#F1F5F9',
                isCurrent ? '#10B981' : unlocked ? m.accent : '#CBD5E1',
                isCurrent ? 3.2 : unlocked ? 2.6 : 2.0
            );
            // Miniature Real-Life Tabletop Scene Material Preview Strip along Card Top!
            drawRoundedRect(g, bx + 14, by + 12 + pOff, cardW - 28, 36, 12, scTheme.bgTop, scTheme.boardLip, 1.8);
            drawRoundedRect(g, bx + 20, by + 17 + pOff, 68, 26, 13, unlocked ? m.accent : '#64748B', ink, 1.6);
            drawCenteredText(g, m.tagZh, bx + 54, by + 23 + pOff, 'bold 14px PingFang SC', '#FFFFFF');
            g.fillText(
                scTheme.nameZh,
                bx + 98,
                by + 22 + pOff,
                'bold 14px PingFang SC',
                scTheme.isDark ? '#F8FAFC' : '#1E293B',
                'left'
            );
            if (isCurrent) {
                drawRoundedRect(g, bx + cardW - 72, by + 19 + pOff, 50, 22, 11, '#10B981');
                drawCenteredText(g, '当前', bx + cardW - 47, by + 23 + pOff, 'bold 12px PingFang SC', '#FFFFFF');
            } else if (!unlocked) {
                drawPadlockIcon(g, bx + cardW - 34, by + 30 + pOff, 0.95, '#94A3B8');
            }

            g.fillText(m.titleZh, bx + 18, by + 58 + pOff, 'bold 20px PingFang SC', unlocked ? ink : '#94A3B8', 'left');
            g.fillText(
                unlocked ? m.subZh : `通关第 ${m.level - 1} 关解锁`,
                bx + 18,
                by + 88 + pOff,
                'bold 14px PingFang SC',
                unlocked ? '#475569' : '#94A3B8',
                'left'
            );
            if (unlocked) {
                drawRoundedRect(g, bx + cardW - 98, by + 94 + pOff, 82, 28, 14, m.accent, ink, 1.8);
                drawCenteredText(g, '▶ 直达', bx + cardW - 57, by + 100 + pOff, 'bold 14px PingFang SC', '#FFFFFF');
                ctx.hitRects.push({ id: hitId, x: bx, y: by, w: cardW, h: cardH + 6 });
            }
        }
    }

    /** Commercial 7-Day Offline Daily Check-In Modal (3 + 3 + Wide Day-7 Grand Prize!) */
    private _drawCheckInModal(g: Laya.Graphics, ctx: RenderContextState, theme: ThemePalette): void {
        const ink = theme.ink;
        drawFullscreenScrim(g, ctx, 0.58, '#0F172A');

        const cw = 610;
        const ch = 706;
        const cx = (DESIGN_W - cw) * 0.5;
        const cy = 280;

        ctx.hitRects.push({ id: 'btn_scrim_close', x: ctx.overscanX, y: ctx.overscanY, w: ctx.overscanW, h: ctx.overscanH });
        ctx.hitRects.push({ id: 'btn_modal_noop', x: cx, y: cy, w: cw, h: ch });

        drawArchitecturalPanel(g, cx, cy, cw, ch, 36, theme.panelTop, '#B45309', ink);
        drawWingedBanner(g, DESIGN_W * 0.5, cy - 32, 346, 64, '#F59E0B', '#B45309', ink);
        drawGiftBoxIcon(g, DESIGN_W * 0.5 - 108, cy, 1.0);
        drawShadowText(g, '七日签到好礼', DESIGN_W * 0.5 + 14, cy - 14, 'bold 28px PingFang SC', '#FFFFFF', '#78350F', 0.45, 2);

        const clX = cx + cw - 42;
        const clY = cy + 38;
        g.drawCircle(clX, clY + 3, 21, '#DC2626', ink, 2.4);
        g.drawCircle(clX, clY, 21, '#FEE2E2', '#EF4444', 2.4);
        drawCenteredText(g, '✕', clX, clY - 11, 'bold 20px PingFang SC', '#B91C1C');
        ctx.hitRects.push({ id: 'btn_close_checkin', x: clX - 32, y: clY - 32, w: 64, h: 64 });

        drawCenteredText(g, '100% 离线日历累计 · 第 6/7 天送限定发烧线材！', DESIGN_W * 0.5, cy + 52, 'bold 17px PingFang SC', '#64748B');

        const nextIdx = ctx.checkInCount >= 7 ? 0 : ctx.checkInCount;
        // When Week 1 is complete (7/7) and Day 8 arrives (`canCheckInToday === true`), reset displayed checkmarks cleanly for Week 2!
        const weekClaimedCount = ctx.checkInCount >= 7 && ctx.canCheckInToday ? 0 : ctx.checkInCount;
        // Days 1..6 (3x2 grid)
        const cardW = 174;
        const cardH = 140;
        for (let i = 0; i < 6; i++) {
            const rw = DAILY_CHECKIN_REWARDS[i];
            const col = i % 3;
            const row = Math.floor(i / 3);
            const bx = cx + 28 + col * (cardW + 16);
            const by = cy + 92 + row * (cardH + 16);
            const claimed = i < weekClaimedCount;
            const isToday = ctx.canCheckInToday && i === nextIdx;

            drawRoundedRect(
                g,
                bx,
                by,
                cardW,
                cardH,
                22,
                claimed ? '#ECFDF5' : isToday ? '#FFFBEB' : '#F8FAFC',
                claimed ? '#10B981' : isToday ? '#F59E0B' : '#CBD5E1',
                isToday ? 3.2 : 2.2
            );
            drawRoundedRect(g, bx + 44, by + 12, 86, 24, 12, claimed ? '#10B981' : isToday ? '#F59E0B' : '#94A3B8');
            drawCenteredText(g, `第 ${rw.day} 天`, bx + cardW * 0.5, by + 16, 'bold 14px PingFang SC', '#FFFFFF');
            if (claimed) {
                drawCheckBadgeIcon(g, bx + cardW * 0.5, by + 64, 20);
            } else if (rw.unlockSkin) {
                drawCordSwatchCase(g, bx + 20, by + 44, cardW - 40, 42, rw.unlockSkin, '#10B981', ctx.time);
            } else if (rw.bonusHints && rw.bonusSnips) {
                drawGiftBoxIcon(g, bx + cardW * 0.5, by + 66, 1.45);
            } else if (rw.bonusSnips) {
                drawScissorBadgeIcon(g, bx + cardW * 0.5, by + 65, 1.35);
            } else if (rw.bonusHints) {
                drawHintBulbIcon(g, bx + cardW * 0.5, by + 66, 1.35);
            } else {
                drawGoldCoinIcon(g, bx + cardW * 0.5, by + 64, 18);
            }
            drawCenteredText(g, rw.labelZh, bx + cardW * 0.5, by + 95, 'bold 15px PingFang SC', claimed ? '#047857' : ink);
            drawCenteredText(
                g,
                `+${rw.coins} 金币`,
                bx + cardW * 0.5,
                by + 116,
                'bold 12px PingFang SC',
                claimed ? '#10B981' : '#B45309'
            );
        }

        // Day 7 Wide Legendary Banner Card with Live Animated Rainbow Cord Preview!
        const d7 = DAILY_CHECKIN_REWARDS[6];
        const d7Y = cy + 404;
        const d7Claimed = weekClaimedCount >= 7;
        const d7Today = ctx.canCheckInToday && nextIdx === 6;
        drawRoundedRect(g, cx + 28, d7Y + 4, cw - 56, 114, 24, '#D97706', ink, 2.4);
        drawRoundedRect(
            g,
            cx + 28,
            d7Y,
            cw - 56,
            114,
            24,
            d7Claimed ? '#ECFDF5' : '#FFFDF2',
            '#F59E0B',
            d7Today ? 3.4 : 2.8
        );
        drawAlpha(g, 0.55, () => drawRoundedRect(g, cx + 32, d7Y + 56, cw - 64, 54, 20, '#FEF3C7'));
        drawRoundedRect(g, cx + 44, d7Y + 12, 96, 24, 12, '#D97706');
        drawCenteredText(g, '第 7 天大奖', cx + 92, d7Y + 16, 'bold 13px PingFang SC', '#FFFFFF');
        drawRoundedRect(g, cx + 148, d7Y + 12, 48, 24, 12, '#F59E0B');
        drawCenteredText(g, '传说', cx + 172, d7Y + 16, 'bold 12px PingFang SC', '#FFFFFF');
        if (d7Claimed) {
            drawCheckBadgeIcon(g, cx + 92, d7Y + 74, 21);
        } else {
            drawCordSwatchCase(g, cx + 44, d7Y + 46, 142, 52, 'rainbow', '#F59E0B', ctx.time);
        }
        g.fillText(`${d7.labelZh} + ${d7.coins} 金币`, cx + 204, d7Y + 34, 'bold 21px PingFang SC', '#92400E', 'left');
        const d7Sub = `全息幻彩永久收藏 · 提示+${d7.bonusHints ?? 0} 剪刀+${d7.bonusSnips ?? 0}`;
        g.fillText(d7Sub, cx + 204, d7Y + 68, 'bold 15px PingFang SC', '#64748B', 'left');

        // Bottom Claim CTA: Single Clean 1-Tap Supply Claim (Zero coin-double ad clutter!)
        const bw = 380;
        const bh = 68;
        const bx = (DESIGN_W - bw) * 0.5;
        const by = cy + 564;
        if (ctx.canCheckInToday) {
            const pStd = ctx.pressId === 'btn_claim_checkin' ? 3 : 0;
            drawCommercialCTA(g, bx, by, bw, bh, 34, '#10B981', '#059669', ink, pStd, ctx.time, true);
            drawCenteredText(g, '领取今日通关补给', DESIGN_W * 0.5, by + 21 + pStd, 'bold 23px PingFang SC', '#FFFFFF');
            ctx.hitRects.push({ id: 'btn_claim_checkin', x: bx, y: by, w: bw, h: bh + 6 });
        } else {
            drawRoundedRect(g, bx, by, bw, bh, 34, '#F1F5F9', '#E2E8F0', 1.6);
            drawCenteredText(g, '✓ 今日已签到，明天继续', DESIGN_W * 0.5, by + 22, 'bold 21px PingFang SC', '#64748B');
        }
    }

    /** Clean Minimal Pause / Settings Sheet (concise single-line toggles + theme switch + Workshop shortcut) */
    private _drawSettingsModal(
        g: Laya.Graphics,
        model: UntangleModel,
        ctx: RenderContextState,
        theme: ThemePalette
    ): void {
        const ink = theme.ink;
        drawFullscreenScrim(g, ctx, 0.48, '#0F172A');

        const cw = 508;
        const ch = 532;
        const cx = (DESIGN_W - cw) * 0.5;
        const cy = 382;

        ctx.hitRects.push({ id: 'btn_scrim_close', x: ctx.overscanX, y: ctx.overscanY, w: ctx.overscanW, h: ctx.overscanH });
        ctx.hitRects.push({ id: 'btn_modal_noop', x: cx, y: cy, w: cw, h: ch });

        drawArchitecturalPanel(g, cx, cy, cw, ch, 32, '#FFFFFF', '#CBD5E1', ink);
        drawCenteredText(g, '设置', DESIGN_W * 0.5, cy + 28, 'bold 26px PingFang SC', '#0F172A');

        // Crisp top-right close button (generous 64x64 touch zone & independent pressId!)
        const clX = cx + cw - 36;
        const clY = cy + 38;
        const xOff = ctx.pressId === 'btn_close_settings' ? 2 : 0;
        g.drawCircle(clX, clY + xOff, 18, '#F1F5F9', '#E2E8F0', 1.4);
        drawCenteredText(g, '✕', clX, clY - 10 + xOff, 'bold 17px PingFang SC', '#64748B');
        ctx.hitRects.push({ id: 'btn_close_settings', x: clX - 32, y: clY - 32, w: 64, h: 64 });

        // 3 Clean Single-Line Toggle Rows (SFX / Music / Haptics)
        const toggles = [
            { id: 'btn_toggle_sfx', label: '音效', on: ctx.sfxEnabled },
            { id: 'btn_toggle_music', label: '音乐', on: ctx.musicEnabled },
            { id: 'btn_toggle_haptics', label: '震动', on: ctx.hapticsEnabled },
        ];
        for (let i = 0; i < toggles.length; i++) {
            const tg = toggles[i];
            const ry = cy + 78 + i * 62;
            drawRoundedRect(g, cx + 30, ry, cw - 60, 52, 16, '#F8FAFC', '#E2E8F0', 1.4);
            g.fillText(tg.label, cx + 52, ry + 16, 'bold 19px PingFang SC', '#0F172A', 'left');
            const swX = cx + cw - 114;
            const swY = ry + 10;
            drawRoundedRect(g, swX, swY, 64, 32, 16, tg.on ? '#10B981' : '#CBD5E1');
            const thumbX = tg.on ? swX + 47 : swX + 17;
            g.drawCircle(thumbX, swY + 16, 12.5, '#FFFFFF');
            ctx.hitRects.push({ id: tg.id, x: cx + 30, y: ry, w: cw - 60, h: 52 });
        }

        // Quick Tabletop Theme & Workshop Row (2 sleek half-width chips!)
        const rowY = cy + 272;
        const halfW = (cw - 72) * 0.5;
        drawRoundedRect(g, cx + 30, rowY, halfW, 50, 16, '#F8FAFC', '#E2E8F0', 1.4);
        drawCenteredText(g, `桌面：${SKIN_PREF_LABELS[ctx.skinPref]}`, cx + 30 + halfW * 0.5, rowY + 15, 'bold 16px PingFang SC', '#334155');
        ctx.hitRects.push({ id: 'btn_skin', x: cx + 30, y: rowY, w: halfW, h: 50 });

        const rightChipX = cx + 42 + halfW;
        drawRoundedRect(g, rightChipX, rowY, halfW, 50, 16, '#FFFBEB', '#FDE68A', 1.5);
        drawCenteredText(g, '线材工坊 ›', rightChipX + halfW * 0.5, rowY + 15, 'bold 16px PingFang SC', '#B45309');
        ctx.hitRects.push({ id: 'btn_settings_workshop', x: rightChipX, y: rowY, w: halfW, h: 50 });

        // Primary CTA: Resume (distinct pressId so tapping top-right X never depresses CTA)
        const bw = 356;
        const bh = 66;
        const bx = (DESIGN_W - bw) * 0.5;
        const by = cy + 354;
        const pOff = ctx.pressId === 'btn_resume_settings' ? 3 : 0;
        drawCommercialCTA(g, bx, by, bw, bh, 33, '#10B981', '#059669', ink, pOff, ctx.time, false);
        drawCenteredText(g, '继续游戏', DESIGN_W * 0.5, by + 20 + pOff, 'bold 23px PingFang SC', '#FFFFFF');
        ctx.hitRects.push({ id: 'btn_resume_settings', x: bx, y: by, w: bw, h: bh + 6 });

        // Quiet Secondary Row: Return to Title (+ 1-tap Friend Help Share while in active level!)
        const canHelpShare = !ctx.showTitle && !model.isCreatorMode && model.status === 'playing';
        if (canHelpShare) {
            const b2Off = ctx.pressId === 'btn_back_title' ? 2 : 0;
            drawRoundedRect(g, DESIGN_W * 0.5 - 178, cy + 448 + b2Off, 168, 44, 22, '#F1F5F9', '#E2E8F0', 1.4);
            drawCenteredText(g, '返回首页', DESIGN_W * 0.5 - 94, cy + 460 + b2Off, 'bold 15px PingFang SC', '#64748B');
            ctx.hitRects.push({ id: 'btn_back_title', x: DESIGN_W * 0.5 - 178, y: cy + 448, w: 168, h: 48 });

            const b3Off = ctx.pressId === 'btn_share_help' ? 2 : 0;
            drawRoundedRect(g, DESIGN_W * 0.5 + 10, cy + 448 + b3Off, 168, 44, 22, '#F5F3FF', '#DDD6FE', 1.5);
            drawCenteredText(g, '🤝 喊好友帮解', DESIGN_W * 0.5 + 94, cy + 460 + b3Off, 'bold 15px PingFang SC', '#6D28D9');
            ctx.hitRects.push({ id: 'btn_share_help', x: DESIGN_W * 0.5 + 10, y: cy + 448, w: 168, h: 48 });
        } else {
            const b2Off = ctx.pressId === 'btn_back_title' ? 2 : 0;
            drawRoundedRect(g, DESIGN_W * 0.5 - 96, cy + 448 + b2Off, 192, 44, 22, '#F1F5F9', '#E2E8F0', 1.4);
            drawCenteredText(g, '返回首页', DESIGN_W * 0.5, cy + 460 + b2Off, 'bold 16px PingFang SC', '#64748B');
            ctx.hitRects.push({ id: 'btn_back_title', x: DESIGN_W * 0.5 - 96, y: cy + 448, w: 192, h: 48 });
        }
    }

    /** Crisp Non-Blocking Top Achievement Unlock Toast (pure-vector medal + bounty cue!) */
    private _drawBadgeToast(g: Laya.Graphics, ctx: RenderContextState, _theme: ThemePalette): void {
        const bt = ctx.badgeToast;
        if (!bt.active) return;
        const p = Math.min(1, bt.t / Math.max(0.01, bt.dur));
        const inEase = p < 0.16 ? easeOutBack(p / 0.16) : 1;
        const alpha = p < 0.8 ? 1 : Math.max(0, 1 - (p - 0.8) / 0.2);
        const bw = 486;
        const bh = 46;
        const bx = (DESIGN_W - bw) * 0.5;
        const by = LAYOUT.statusStripY + Math.min(20, Math.round(ctx.safeTopOffset * 0.72)) + (1 - inEase) * -16;

        drawAlpha(g, alpha, () => {
            drawAlpha(g, 0.16, () => drawRoundedRect(g, bx, by + 6, bw, bh, 23, '#020617'));
            drawRoundedRect(g, bx, by, bw, bh, 23, '#FFFBEB', '#F59E0B', 2.0);
            drawMedalIcon(g, bx + 34, by + 23, 0.92);
            drawCenteredText(
                g,
                `成就解锁 · ${bt.titleZh}（勋章馆可领赏金）`,
                DESIGN_W * 0.5 + 14,
                by + 13,
                'bold 16.5px PingFang SC',
                '#0F172A'
            );
        });
    }

    /**
     * Redesigned Clean Casual Result Modal (Interface In Game aesthetic):
     * Airy whitespace, 4 scannable focal zones, zero redundant copy or comic clutter.
     */
    private _drawResultModal(
        g: Laya.Graphics,
        model: UntangleModel,
        ctx: RenderContextState,
        theme: ThemePalette
    ): void {
        const ink = theme.ink;
        const isWin = model.status === 'won';
        const isDaily = model.isDailyMode;
        const isCustom = model.isCustomKnotMode;
        const pop = easeOutBack(Math.min(1, ctx.modalAlpha * 1.15));

        drawAlpha(g, Math.min(1, ctx.modalAlpha), () => {
            drawFullscreenScrim(g, ctx, 0.44, '#0F172A');

            g.save();
            g.translate(DESIGN_W * 0.5, DESIGN_H * 0.5);
            g.scale(0.88 + 0.12 * pop, 0.88 + 0.12 * pop);

            if (isWin) {
                // Ultra-Clean Victory Modal with crisp earned-coin feedback closing the economy loop!
                const stars = model.getStarsEarned();
                const tierMax = model.config.tier === 0 ? 4 : 5;
                const unlockedNewTierNow = !isDaily && !isCustom && model.config.subStep >= tierMax;
                const hasSubTag = isDaily || isCustom || unlockedNewTierNow;
                const showCoins = ctx.lastVictoryCoins > 0;
                const cw = 488;
                const ch = (hasSubTag ? 388 : 352) + (showCoins ? 28 : 0);
                const x = -cw * 0.5;
                const y = -ch * 0.5;

                drawArchitecturalPanel(
                    g,
                    x,
                    y,
                    cw,
                    ch,
                    32,
                    '#FFFFFF',
                    isCustom ? '#DDD6FE' : isDaily ? '#FDE68A' : '#CBD5E1',
                    ink
                );

                // Zone 1: Clean Minimal Header
                const titleText = isCustom
                    ? model.customKnotKind === 'help'
                        ? '帮好友解开啦！'
                        : '好友死结已破解'
                    : isDaily
                      ? '今日一结通关'
                      : `第 ${model.config.level} 关 通关`;
                drawCenteredText(g, titleText, 0, y + 32, 'bold 26px PingFang SC', '#0F172A');

                if (!isDaily && !isCustom && ctx.winStreak >= 2) {
                    const stTier = getStreakFlameTier(ctx.winStreak);
                    const spBg = stTier >= 3 ? '#0F172A' : stTier === 2 ? '#1C1917' : '#FEF3C7';
                    const spBd = stTier >= 3 ? '#38BDF8' : stTier === 2 ? '#F97316' : '#FDE68A';
                    const spFg = stTier >= 3 ? '#E0F2FE' : stTier === 2 ? '#FDE047' : '#B45309';
                    drawRoundedRect(g, x + cw - 98, y + 25, 76, 30, 15, spBg, spBd, 1.6);
                    drawStreakFlameIcon(g, x + cw - 81, y + 40, 0.8, ctx.time, stTier);
                    drawCenteredText(g, `${ctx.winStreak}连`, x + cw - 48, y + 32, 'bold 14px PingFang SC', spFg);
                }

                // Zone 2: Hero 3-Star Centerpiece
                const starBaseY = y + 124;
                if (stars >= 2) {
                    g.save();
                    g.alpha(0.12);
                    for (let ri = 0; ri < 10; ri++) {
                        const a0 = ctx.time * 0.4 + (ri * Math.PI * 2) / 10;
                        const a1 = a0 + 0.13;
                        const rayPts = allocPolyBuf(6);
                        rayPts[0] = 0;
                        rayPts[1] = 0;
                        rayPts[2] = Math.cos(a0) * 102;
                        rayPts[3] = Math.sin(a0) * 66;
                        rayPts[4] = Math.cos(a1) * 102;
                        rayPts[5] = Math.sin(a1) * 66;
                        g.drawPoly(0, starBaseY - 4, rayPts, '#FACC15');
                    }
                    g.restore();
                }
                for (let s = 0; s < 3; s++) {
                    const sx = (s - 1) * 86;
                    const sy = starBaseY + (s === 1 ? -10 : 6);
                    const sr = s === 1 ? 38 : 30;
                    const earned = s < stars;
                    drawStarPolygon(g, sx, sy, sr, '#E2E8F0', '#CBD5E1', 2.0);
                    if (earned) {
                        const localT = (ctx.victoryRevealSec - s * ROPE_FEEL.STAR_STAGGER_SEC) / 0.24;
                        if (localT > 0) {
                            const starSc = localT >= 1 ? 1 : easeOutBack(localT);
                            if (localT < 0.9) {
                                drawAlpha(g, (1 - localT) * 0.45, () => {
                                    g.drawCircle(sx, sy, sr * (1.08 + localT * 0.65), undefined, '#FACC15', 3.5);
                                });
                            }
                            drawStarPolygon(g, sx, sy, Math.max(2, sr * starSc), '#F59E0B', '#D97706', 2.0);
                            drawStarPolygon(g, sx, sy - 1.5, Math.max(1.5, sr * starSc * 0.7), '#FEF08A');
                        }
                    }
                }

                let btnY = y + 196;
                if (showCoins) {
                    const multTag = ctx.victoryDoubleClaimed && ctx.victoryMultiplier > 1;
                    const displayCoins = multTag ? ctx.lastVictoryCoins * ctx.victoryMultiplier : ctx.lastVictoryCoins;
                    const coinPillW = multTag ? 186 : 150;
                    drawRoundedRect(
                        g,
                        -coinPillW * 0.5,
                        y + 174,
                        coinPillW,
                        30,
                        15,
                        multTag ? '#FEF3C7' : '#FFFBEB',
                        multTag ? '#F59E0B' : '#FDE68A',
                        1.6
                    );
                    drawGoldCoinIcon(g, -coinPillW * 0.5 + 22, y + 189, 9.5);
                    drawCenteredText(
                        g,
                        multTag ? `+${displayCoins} 金币 (×${ctx.victoryMultiplier})` : `+${displayCoins} 金币`,
                        12,
                        y + 181,
                        'bold 15px PingFang SC',
                        '#B45309'
                    );
                    btnY += 32;
                }
                if (isCustom) {
                    drawCenteredText(
                        g,
                        `用时 ${model.movesUsed} 步 · 最优 ${model.verifiedMinMoves} 步`,
                        0,
                        btnY - 12,
                        'bold 15px PingFang SC',
                        '#64748B'
                    );
                    btnY += 28;
                } else if (isDaily) {
                    const bestMoves = ctx.dailyBestMoves !== null ? Math.min(ctx.dailyBestMoves, model.movesUsed) : model.movesUsed;
                    drawCenteredText(
                        g,
                        `本局 ${model.movesUsed} 步 · 今日最佳 ${bestMoves} 步`,
                        0,
                        btnY - 12,
                        'bold 15px PingFang SC',
                        '#64748B'
                    );
                    btnY += 28;
                } else if (unlockedNewTierNow) {
                    const nextTierInfo = getNextTierPreview(model.config.tier);
                    drawRoundedRect(g, -168, btnY - 16, 336, 32, 16, '#EFF6FF', '#BFDBFE', 1.4);
                    drawCenteredText(g, `解锁新机制 · ${nextTierInfo.nameZh}`, 0, btnY - 8, 'bold 14px PingFang SC', '#1D4ED8');
                    btnY += 34;
                }

                // Zone 3: Single Dominant Next-Level CTA + Quiet Replay (or Viral "我也拧一题"!)
                const bw = 356;
                const bh = 68;
                const primaryId = isCustom ? 'btn_exit_custom' : isDaily ? 'btn_exit_daily' : 'btn_next';
                const pOff = ctx.pressId === primaryId ? 3 : 0;
                drawCommercialCTA(g, -bw * 0.5, btnY, bw, bh, 34, '#10B981', '#059669', ink, pOff, ctx.time, true);
                const nextLabel =
                    isCustom || isDaily ? `返回闯关 · 第 ${ctx.bestLevel} 关` : '下一关';
                drawCenteredText(g, nextLabel, 0, btnY + 21 + pOff, 'bold 25px PingFang SC', '#FFFFFF');

                const secY = btnY + 84;
                const offerDoubleCoins = ctx.adsEnabled && !ctx.victoryDoubleClaimed && ctx.lastVictoryCoins > 0 && !isCustom;
                if (isCustom) {
                    const p2Off = ctx.pressId === 'btn_retry' ? 2 : 0;
                    drawRoundedRect(g, -178, secY + p2Off, 166, 46, 23, '#F1F5F9', '#E2E8F0', 1.4);
                    drawCenteredText(g, '↻ 再刷步数', -95, secY + 13 + p2Off, 'bold 15px PingFang SC', '#64748B');

                    const p3Off = ctx.pressId === 'btn_open_creator' ? 2 : 0;
                    drawRoundedRect(g, 12, secY + p3Off, 166, 46, 23, '#F5F3FF', '#DDD6FE', 1.5);
                    drawCenteredText(g, '拧一题回敬', 95, secY + 13 + p3Off, 'bold 15px PingFang SC', '#6D28D9');
                    g.restore();

                    ctx.hitRects.push({ id: primaryId, x: DESIGN_W * 0.5 - bw * 0.5, y: DESIGN_H * 0.5 + btnY, w: bw, h: bh + 6 });
                    ctx.hitRects.push({ id: 'btn_retry', x: DESIGN_W * 0.5 - 178, y: DESIGN_H * 0.5 + secY - 3, w: 166, h: 52 });
                    ctx.hitRects.push({ id: 'btn_open_creator', x: DESIGN_W * 0.5 + 12, y: DESIGN_H * 0.5 + secY - 3, w: 166, h: 52 });
                } else if (offerDoubleCoins) {
                    const p2Off = ctx.pressId === 'btn_retry' ? 2 : 0;
                    drawRoundedRect(g, -178, secY + p2Off, 156, 46, 23, '#F1F5F9', '#E2E8F0', 1.4);
                    drawCenteredText(g, '↻ 重玩本关', -100, secY + 13 + p2Off, 'bold 15px PingFang SC', '#64748B');

                    const p3Off = ctx.pressId === 'btn_double_coins' ? 2 : 0;
                    drawRoundedRect(g, -10, secY + p3Off, 188, 46, 23, '#FFFBEB', '#F59E0B', 1.8);
                    drawVideoPlayIcon(g, 16, secY + 23 + p3Off, 0.78);
                    drawCenteredText(g, `领双倍 +${ctx.lastVictoryCoins}`, 100, secY + 13 + p3Off, 'bold 15px PingFang SC', '#B45309');
                    g.restore();

                    ctx.hitRects.push({ id: primaryId, x: DESIGN_W * 0.5 - bw * 0.5, y: DESIGN_H * 0.5 + btnY, w: bw, h: bh + 6 });
                    ctx.hitRects.push({ id: 'btn_retry', x: DESIGN_W * 0.5 - 178, y: DESIGN_H * 0.5 + secY - 3, w: 156, h: 52 });
                    ctx.hitRects.push({ id: 'btn_double_coins', x: DESIGN_W * 0.5 - 10, y: DESIGN_H * 0.5 + secY - 3, w: 188, h: 52 });
                } else {
                    const p2Off = ctx.pressId === 'btn_retry' ? 2 : 0;
                    drawRoundedRect(g, -96, secY + p2Off, 192, 46, 23, '#F1F5F9', '#E2E8F0', 1.4);
                    drawCenteredText(g, '↻ 重玩本关', 0, secY + 13 + p2Off, 'bold 16px PingFang SC', '#64748B');
                    g.restore();

                    ctx.hitRects.push({ id: primaryId, x: DESIGN_W * 0.5 - bw * 0.5, y: DESIGN_H * 0.5 + btnY, w: bw, h: bh + 6 });
                    ctx.hitRects.push({ id: 'btn_retry', x: DESIGN_W * 0.5 - 96, y: DESIGN_H * 0.5 + secY - 3, w: 192, h: 52 });
                }
            } else {
                // Pass-Level-First Out-of-Moves Modal: Revive (+5 Moves + Hint) + Hard-Stuck Skip Level + Friend Rescue Share!
                const remRopes = model.getActiveRopeCount();
                const hasStreakAtRisk = !isCustom && ctx.streakAtRisk >= 2;
                const canRev = model.canRevive();
                const canSkip = ctx.canSkipLevel && !isDaily && !isCustom;
                const cw = 488;
                const ch = canRev ? (canSkip ? 430 : 388) : canSkip ? 378 : 352;
                const x = -cw * 0.5;
                const y = -ch * 0.5;
                const worldTop = DESIGN_H * 0.5 + y;

                drawArchitecturalPanel(g, x, y, cw, ch, 32, '#FFFFFF', '#FECACA', ink);

                // Minimal soft emblem + clear title + concise 1-line status
                g.drawCircle(0, y + 62, 28, '#FEE2E2');
                drawCenteredText(g, '!', 0, y + 44, 'bold 34px PingFang SC', '#EF4444');
                drawCenteredText(g, '步数已用完', 0, y + 104, 'bold 26px PingFang SC', '#0F172A');

                const subText = hasStreakAtRisk
                    ? `还差 ${remRopes} 根 · 保留 ${ctx.streakAtRisk} 连胜`
                    : `仅差 ${remRopes} 根即可通关`;
                drawCenteredText(g, subText, 0, y + 144, 'bold 16px PingFang SC', hasStreakAtRisk ? '#D97706' : '#64748B');

                const bw = 356;
                const bh = 68;
                if (canRev) {
                    const pOff = ctx.pressId === 'btn_revive' ? 3 : 0;
                    drawCommercialCTA(g, -bw * 0.5, y + 194, bw, bh, 34, '#F59E0B', '#D97706', ink, pOff, ctx.time, true);
                    if (ctx.adsEnabled) {
                        drawVideoPlayIcon(g, -bw * 0.5 + 48, y + 228 + pOff, 1.05);
                        drawCenteredText(g, '+5 步继续', 12, y + 215 + pOff, 'bold 24px PingFang SC', '#FFFFFF');
                    } else if (ctx.coins >= ECONOMY_CONFIG.ADD_MOVES_COINS) {
                        drawGoldCoinIcon(g, -bw * 0.5 + 48, y + 228 + pOff, 11.5);
                        drawCenteredText(
                            g,
                            `${ECONOMY_CONFIG.ADD_MOVES_COINS}币 · +5 步继续`,
                            14,
                            y + 216 + pOff,
                            'bold 22px PingFang SC',
                            '#FFFFFF'
                        );
                    } else {
                        drawCenteredText(g, '免费保底 · +5 步继续', 0, y + 216 + pOff, 'bold 22px PingFang SC', '#FFFFFF');
                    }
                    drawCenteredText(g, '附赠 1 次免费提示', 0, y + 274, 'bold 13px PingFang SC', '#94A3B8');

                    if (canSkip) {
                        const p2Off = ctx.pressId === 'btn_retry' ? 2 : 0;
                        drawRoundedRect(g, -178, y + 308 + p2Off, 166, 46, 23, '#F1F5F9', '#E2E8F0', 1.4);
                        drawCenteredText(g, '↻ 重开本关', -95, y + 321 + p2Off, 'bold 15px PingFang SC', '#64748B');

                        const p3Off = ctx.pressId === 'btn_skip_level' ? 2 : 0;
                        drawRoundedRect(g, 12, y + 308 + p3Off, 166, 46, 23, '#EFF6FF', '#93C5FD', 1.6);
                        drawCenteredText(
                            g,
                            ctx.adsEnabled ? '▶ 跳过本关' : '⏭ 跳过本关',
                            95,
                            y + 321 + p3Off,
                            'bold 15px PingFang SC',
                            '#1D4ED8'
                        );

                        const p4Off = ctx.pressId === 'btn_share_help' ? 2 : 0;
                        drawRoundedRect(g, -116, y + 366 + p4Off, 232, 44, 22, '#F5F3FF', '#DDD6FE', 1.5);
                        drawCenteredText(g, '🤝 喊好友帮解残局', 0, y + 378 + p4Off, 'bold 14px PingFang SC', '#6D28D9');
                        g.restore();

                        ctx.hitRects.push({ id: 'btn_revive', x: DESIGN_W * 0.5 - bw * 0.5, y: worldTop + 194, w: bw, h: bh + 6 });
                        ctx.hitRects.push({ id: 'btn_retry', x: DESIGN_W * 0.5 - 178, y: worldTop + 305, w: 166, h: 52 });
                        ctx.hitRects.push({ id: 'btn_skip_level', x: DESIGN_W * 0.5 + 12, y: worldTop + 305, w: 166, h: 52 });
                        ctx.hitRects.push({ id: 'btn_share_help', x: DESIGN_W * 0.5 - 116, y: worldTop + 363, w: 232, h: 50 });
                    } else {
                        const p2Off = ctx.pressId === 'btn_retry' ? 2 : 0;
                        drawRoundedRect(g, -178, y + 312 + p2Off, 166, 46, 23, '#F1F5F9', '#E2E8F0', 1.4);
                        drawCenteredText(g, '↻ 重开本关', -95, y + 325 + p2Off, 'bold 15px PingFang SC', '#64748B');

                        const p4Off = ctx.pressId === 'btn_share_help' ? 2 : 0;
                        drawRoundedRect(g, 12, y + 312 + p4Off, 166, 46, 23, '#F5F3FF', '#DDD6FE', 1.5);
                        drawCenteredText(g, '🤝 喊好友帮解', 95, y + 325 + p4Off, 'bold 15px PingFang SC', '#6D28D9');
                        g.restore();

                        ctx.hitRects.push({ id: 'btn_revive', x: DESIGN_W * 0.5 - bw * 0.5, y: worldTop + 194, w: bw, h: bh + 6 });
                        ctx.hitRects.push({ id: 'btn_retry', x: DESIGN_W * 0.5 - 178, y: worldTop + 309, w: 166, h: 52 });
                        ctx.hitRects.push({ id: 'btn_share_help', x: DESIGN_W * 0.5 + 12, y: worldTop + 309, w: 166, h: 52 });
                    }
                } else if (canSkip) {
                    // Already revived once and still out of moves -> Offer direct Skip Level as primary pass-level rescue!
                    const pOff = ctx.pressId === 'btn_skip_level' ? 3 : 0;
                    drawCommercialCTA(g, -bw * 0.5, y + 196, bw, bh, 34, '#2563EB', '#1D4ED8', ink, pOff, ctx.time, true);
                    if (ctx.adsEnabled) {
                        drawVideoPlayIcon(g, -bw * 0.5 + 48, y + 230 + pOff, 1.05);
                    }
                    drawCenteredText(
                        g,
                        '跳过本关 · 直通下关',
                        ctx.adsEnabled ? 14 : 0,
                        y + 217 + pOff,
                        'bold 22px PingFang SC',
                        '#FFFFFF'
                    );

                    const p2Off = ctx.pressId === 'btn_retry' ? 2 : 0;
                    drawRoundedRect(g, -178, y + 298 + p2Off, 166, 42, 21, '#F1F5F9', '#E2E8F0', 1.4);
                    drawCenteredText(g, '↻ 再试一次', -95, y + 309 + p2Off, 'bold 15px PingFang SC', '#64748B');

                    const p4Off = ctx.pressId === 'btn_share_help' ? 2 : 0;
                    drawRoundedRect(g, 12, y + 298 + p4Off, 166, 42, 21, '#F5F3FF', '#DDD6FE', 1.5);
                    drawCenteredText(g, '🤝 喊好友帮解', 95, y + 309 + p4Off, 'bold 15px PingFang SC', '#6D28D9');
                    g.restore();

                    ctx.hitRects.push({ id: 'btn_skip_level', x: DESIGN_W * 0.5 - bw * 0.5, y: worldTop + 196, w: bw, h: bh + 6 });
                    ctx.hitRects.push({ id: 'btn_retry', x: DESIGN_W * 0.5 - 178, y: worldTop + 298, w: 166, h: 46 });
                    ctx.hitRects.push({ id: 'btn_share_help', x: DESIGN_W * 0.5 + 12, y: worldTop + 298, w: 166, h: 46 });
                } else {
                    const pOff = ctx.pressId === 'btn_retry' ? 3 : 0;
                    drawCommercialCTA(g, -bw * 0.5, y + 198, bw, bh, 34, '#10B981', '#059669', ink, pOff, ctx.time, true);
                    drawCenteredText(g, '↻ 再试一次', 0, y + 219 + pOff, 'bold 24px PingFang SC', '#FFFFFF');

                    const p4Off = ctx.pressId === 'btn_share_help' ? 2 : 0;
                    drawRoundedRect(g, -110, y + 286 + p4Off, 220, 40, 20, '#F5F3FF', '#DDD6FE', 1.5);
                    drawCenteredText(g, '🤝 喊好友帮解残局', 0, y + 297 + p4Off, 'bold 14px PingFang SC', '#6D28D9');
                    g.restore();

                    ctx.hitRects.push({ id: 'btn_retry', x: DESIGN_W * 0.5 - bw * 0.5, y: worldTop + 198, w: bw, h: bh + 6 });
                    ctx.hitRects.push({ id: 'btn_share_help', x: DESIGN_W * 0.5 - 110, y: worldTop + 286, w: 220, h: 44 });
                }
            }
        });
    }
}
