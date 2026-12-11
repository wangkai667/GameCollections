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
    CordSkinDef,
    CordSkinId,
    DAILY_CHECKIN_REWARDS,
    DESIGN_H,
    DESIGN_W,
    ECONOMY_CONFIG,
    formatDailyDateFull,
    formatDailyDateShort,
    getNextTierPreview,
    LAYOUT,
    PlugStyle,
    RarityTier,
    ROPE_COLOR_MAP,
    ROPE_FEEL,
    RopeColorId,
    SKIN_PREF_LABELS,
    SkinPreference,
    SkinThemeId,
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
    cordSkin: CordSkinId;
    ownedCordSkins: ReadonlySet<CordSkinId>;
    skinAdProgress: Readonly<Partial<Record<CordSkinId, number>>>;
    trialCordSkin: CordSkinId | null;
    suggestedTrialSkin: CordSkinDef | null;
    coins: number;
    lastVictoryCoins: number;
    victoryDoubleClaimed: boolean;
    victoryMultiplier: number;
    victoryGaugePos: number;
    victoryGaugeMult: 2 | 3 | 5;
    adsEnabled: boolean;
    muted: boolean;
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
    careerStats: Readonly<CareerStatsSnapshot>;
    badgeToast: Readonly<BadgeToastState>;
    comboBanner: Readonly<ComboBannerState>;
    particles: readonly ParticleVfx[];
    floatBubbles: readonly FloatBubbleVfx[];
    ripples: readonly SocketRippleVfx[];
    ringShards: readonly RingShardVfx[];
    hitRects: UiHitRect[];
}

// ============================================================================
// Pure Laya.Graphics Helpers
// ============================================================================

function roundRectPath(w: number, h: number, r: number): any[] {
    const cr = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
    return [
        ['moveTo', cr, 0],
        ['lineTo', w - cr, 0],
        ['arcTo', w, 0, w, cr, cr],
        ['lineTo', w, h - cr],
        ['arcTo', w, h, w - cr, h, cr],
        ['lineTo', cr, h],
        ['arcTo', 0, h, 0, h - cr, cr],
        ['lineTo', 0, cr],
        ['arcTo', 0, 0, cr, 0, cr],
        ['closePath'],
    ];
}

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
    g.drawPath(
        x,
        y,
        roundRectPath(w, h, r),
        fill ? { fillStyle: fill } : undefined,
        stroke && strokeW > 0 ? { strokeStyle: stroke, lineWidth: strokeW } : undefined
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

function drawStarPolygon(
    g: Laya.Graphics,
    cx: number,
    cy: number,
    r: number,
    fill: string,
    stroke?: string,
    strokeW = 2.4
): void {
    const pts: number[] = [];
    for (let i = 0; i < 10; i++) {
        const ang = -Math.PI * 0.5 + (i * Math.PI) / 5;
        const rad = i % 2 === 0 ? r : r * 0.46;
        pts.push(Math.cos(ang) * rad, Math.sin(ang) * rad);
    }
    g.drawPoly(cx, cy, pts, fill, stroke, strokeW);
}

function drawLightningGlyph(g: Laya.Graphics, cx: number, cy: number, scale: number, fill: string, stroke?: string): void {
    const pts = [
        2 * scale,
        -11 * scale,
        -7 * scale,
        1 * scale,
        0 * scale,
        1 * scale,
        -3 * scale,
        11 * scale,
        7 * scale,
        -1 * scale,
        0 * scale,
        -1 * scale,
    ];
    g.drawPoly(cx, cy, pts, fill, stroke, stroke ? 1.8 : 0);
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
    g.drawPoly(cx, cy, [0, -d, d * 0.75, 0, 0, d, -d * 0.75, 0], '#D97706');
}

/** Pure-Vector Vibrant Emerald Claimed Checkmark Badge (replaces muddy system emoji!) */
function drawCheckBadgeIcon(g: Laya.Graphics, cx: number, cy: number, r: number): void {
    g.drawCircle(cx, cy + 2, r, '#047857', '#0F172A', 2.2);
    g.drawCircle(cx, cy, r, '#10B981', '#0F172A', 2.2);
    drawAlpha(g, 0.35, () => g.drawCircle(cx - r * 0.24, cy - r * 0.28, r * 0.3, '#FFFFFF'));
    g.drawLine(cx - r * 0.38, cy + r * 0.02, cx - r * 0.08, cy + r * 0.34, '#FFFFFF', Math.max(3, r * 0.2));
    g.drawLine(cx - r * 0.08, cy + r * 0.34, cx + r * 0.44, cy - r * 0.3, '#FFFFFF', Math.max(3, r * 0.2));
}

/** Commercial Arcade 2×~5× Victory Multiplier Gauge Bar with Gliding Pointer Needle! */
function drawVictoryMultiplierGauge(
    g: Laya.Graphics,
    topY: number,
    gw: number,
    pos01: number,
    activeMult: 2 | 3 | 5,
    ink: string
): void {
    const gh = 26;
    const gx = -gw * 0.5;
    // Outer chassis frame
    drawRoundedRect(g, gx - 3, topY - 3, gw + 6, gh + 6, 15, '#1E293B', ink, 2.4);

    // 5 contiguous color-coded multiplier zones: 2x | 3x | 5x | 3x | 2x
    const zones: Array<{ start: number; end: number; label: string; fill: string; mult: 2 | 3 | 5 }> = [
        { start: 0.0, end: 0.22, label: '2×', fill: '#F59E0B', mult: 2 },
        { start: 0.22, end: 0.4, label: '3×', fill: '#F97316', mult: 3 },
        { start: 0.4, end: 0.6, label: '5×', fill: '#EF4444', mult: 5 },
        { start: 0.6, end: 0.78, label: '3×', fill: '#F97316', mult: 3 },
        { start: 0.78, end: 1.0, label: '2×', fill: '#F59E0B', mult: 2 },
    ];
    for (let i = 0; i < zones.length; i++) {
        const z = zones[i];
        const sx = gx + z.start * gw;
        const sw = (z.end - z.start) * gw;
        const isHit = pos01 >= z.start && pos01 <= z.end;
        const rad = i === 0 || i === zones.length - 1 ? 11 : 0;
        if (rad > 0) {
            drawRoundedRect(g, sx, topY, sw, gh, rad, z.fill);
        } else {
            g.drawRect(sx, topY, sw, gh, z.fill);
        }
        if (isHit) {
            drawAlpha(g, 0.28, () => g.drawRect(sx, topY, sw, gh, '#FFFFFF'));
        }
        if (i > 0) {
            g.drawLine(sx, topY, sx, topY + gh, '#FFFFFF', 1.8);
        }
        drawCenteredText(
            g,
            z.label,
            sx + sw * 0.5,
            topY + 5,
            z.mult === 5 ? 'bold 16px PingFang SC' : 'bold 14px PingFang SC',
            '#FFFFFF'
        );
    }

    // Gliding top + bottom pinch pointer triangles (frames the active multiplier cleanly without crossing the digits!)
    const nx = gx + Math.max(0.03, Math.min(0.97, pos01)) * gw;
    const ptrCol = activeMult === 5 ? '#FDE047' : '#FFFFFF';
    g.drawPoly(nx, topY - 10, [0, 11, -9, -1, 9, -1], ptrCol, ink, 2.2);
    g.drawPoly(nx, topY + gh + 10, [0, -11, -8, 1, 8, 1], ptrCol, ink, 2.2);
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
    drawAlpha(g, shadowAlpha, () => {
        g.fillText(text, cx, y + dy, font, shadowColor, 'center');
    });
    g.fillText(text, cx, y, font, color, 'center');
}

/** Ornamental `━━ ◆ ━━` Section Divider for Commercial Lobby & Modals */
function drawHeaderDivider(g: Laya.Graphics, cx: number, y: number, halfW: number, color = '#CBD5E1', diamondCol = '#F59E0B'): void {
    g.drawLine(cx - halfW, y, cx - 14, y, color, 2);
    g.drawLine(cx + 14, y, cx + halfW, y, color, 2);
    g.drawPoly(cx, y, [0, -6, 6, 0, 0, 6, -6, 0], diamondCol, '#0F172A', 1.4);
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
    g.drawPoly(cx - 2.2 * s, cy, [0, -4.5 * s, 7.5 * s, 0, 0, 4.5 * s], '#FEF08A');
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

/** Pure-Vector Gold Medallion Ribbon Icon (for Badges Nav Tab!) */
function drawMedalIcon(g: Laya.Graphics, cx: number, cy: number, s = 1): void {
    g.drawPoly(cx, cy - 2 * s, [-8 * s, -12 * s, -2 * s, -12 * s, 0, 2 * s, -6 * s, 2 * s], '#EF4444', '#0F172A', 1.4 * s);
    g.drawPoly(cx, cy - 2 * s, [8 * s, -12 * s, 2 * s, -12 * s, 0, 2 * s, 6 * s, 2 * s], '#DC2626', '#0F172A', 1.4 * s);
    g.drawCircle(cx, cy + 4.5 * s, 9.5 * s, '#F59E0B', '#0F172A', 1.8 * s);
    g.drawCircle(cx, cy + 4.5 * s, 6.4 * s, '#FDE047');
    drawStarPolygon(g, cx, cy + 4.5 * s, 4.5 * s, '#D97706');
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
    g.drawPoly(tx, ty, [4, -4, -6, -1, 1, 6], col);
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
    drawAlpha(g, 0.22, () => drawRoundedRect(g, swX + 3, swY + 3, swW - 6, swH * 0.42, 11, '#38BDF8'));
    drawAlpha(g, 0.14, () => {
        g.drawPoly(swX + swW * 0.25, swY + 2, [0, 0, 26, 0, 8, swH - 4, -18, swH - 4], '#FFFFFF');
    });

    const yMid = swY + swH * 0.5;
    const sx0 = swX + 24;
    const sx1 = swX + swW - 24;
    if (skinId === 'neon') {
        drawAlpha(g, 0.4, () => g.drawLine(sx0, yMid, sx1, yMid, '#22D3EE', 24));
        g.drawLine(sx0, yMid, sx1, yMid, '#0E7490', 15);
        g.drawLine(sx0, yMid, sx1, yMid, '#A5F3FC', 7.5);
        g.drawLine(sx0, yMid, sx1, yMid, '#FFFFFF', 2.8);
    } else if (skinId === 'pearl') {
        g.drawLine(sx0, yMid, sx1, yMid, '#86198F', 11);
        for (let k = 0; k <= 8; k++) {
            const px = sx0 + (k / 8) * (sx1 - sx0);
            g.drawCircle(px, yMid, 8.8, '#D946EF', '#0F172A', 1.8);
            g.drawCircle(px - 2.6, yMid - 2.6, 2.3, '#FFFFFF');
        }
    } else if (skinId === 'metallic') {
        g.drawLine(sx0, yMid, sx1, yMid, '#475569', 16);
        for (let px = sx0 + 6; px < sx1 - 6; px += 10) {
            g.drawLine(px, yMid - 6.5, px, yMid + 6.5, '#E2E8F0', 2.2);
        }
        g.drawLine(sx0, yMid - 3.8, sx1, yMid - 3.8, '#FFFFFF', 3.2);
    } else if (skinId === 'braided') {
        g.drawLine(sx0, yMid, sx1, yMid, '#059669', 16);
        for (let px = sx0 + 8; px < sx1 - 8; px += 14) {
            g.drawLine(px - 4, yMid - 5.5, px + 4, yMid + 5.5, '#FEF08A', 2.2);
            g.drawLine(px - 4, yMid + 5.5, px + 4, yMid - 5.5, '#A7F3D0', 2.0);
        }
    } else if (skinId === 'rainbow') {
        g.drawLine(sx0, yMid, sx1, yMid, '#1E293B', 16);
        const prism = ['#EF4444', '#F59E0B', '#10B981', '#06B6D4', '#8B5CF6', '#EC4899'];
        for (let k = 0; k < 10; k++) {
            const px = sx0 + (k / 9) * (sx1 - sx0);
            g.drawCircle(px, yMid, 6.8, prism[(k + Math.floor(time * 5)) % prism.length]);
        }
        g.drawLine(sx0, yMid - 3, sx1, yMid - 3, '#FFFFFF', 2.4);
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

/** Commercial Architectural Modal Panel (Drop Shadow + 3D Lip + Sculpted Enamel Wash + Inner Hairline + 4 Corner Rivets) */
function drawArchitecturalPanel(
    g: Laya.Graphics,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    bodyFill: string,
    lipFill: string,
    ink: string
): void {
    // 1. Deep grounded ambient shadow
    drawAlpha(g, 0.28, () => drawRoundedRect(g, x + 4, y + 20, w, h, r + 2, '#020617'));
    // 2. Extruded 3D structural bottom lip
    drawRoundedRect(g, x, y + 11, w, h, r, lipFill, ink, 3.8);
    // 3. Main studio enamel chassis
    drawRoundedRect(g, x, y, w, h, r, bodyFill, ink, 3.8);
    // 4. Subtle lower enamel surface tonal wash (eliminates flat single-color box look!)
    drawAlpha(g, 0.36, () => drawRoundedRect(g, x + 5, y + h * 0.62, w - 10, h * 0.38 - 5, Math.max(8, r - 4), '#E2E8F0'));
    // 5. Recessed inner hairline bevel + top glossy catchlight bar
    drawAlpha(g, 0.68, () => drawRoundedRect(g, x + 8, y + 8, w - 16, h - 16, Math.max(8, r - 6), undefined, '#CBD5E1', 1.6));
    drawAlpha(g, 0.85, () => drawRoundedRect(g, x + 28, y + 5, w - 56, 5, 2.5, '#FFFFFF'));
    // 6. Four precision-machined studio corner rivets
    const inset = 22;
    const rivets: Array<[number, number]> = [
        [x + inset, y + inset],
        [x + w - inset, y + inset],
        [x + inset, y + h - inset],
        [x + w - inset, y + h - inset],
    ];
    for (let i = 0; i < rivets.length; i++) {
        const [rx, ry] = rivets[i];
        g.drawCircle(rx, ry, 4.2, '#CBD5E1', '#64748B', 1.2);
        g.drawCircle(rx - 1.1, ry - 1.1, 1.4, '#FFFFFF');
    }
}

/** Ceremonial 3D Winged Header Ribbon Banner (Victory / Fail / Check-In / Settings!) */
function drawWingedBanner(
    g: Laya.Graphics,
    cx: number,
    topY: number,
    w: number,
    h: number,
    fill: string,
    lip: string,
    ink: string
): void {
    const x = cx - w * 0.5;
    const r = h * 0.5;
    // Left & Right folded metallic ribbon tails tucked behind main crest
    g.drawPoly(x - 16, topY + 12, [0, 0, 26, 0, 26, h - 12, 0, h - 12, 10, (h - 12) * 0.5], lip, ink, 2.8);
    g.drawPoly(x + w - 10, topY + 12, [0, 0, 26, 0, 16, (h - 12) * 0.5, 26, h - 12, 0, h - 12], lip, ink, 2.8);
    // Main sculpted 3D header crest
    drawAlpha(g, 0.24, () => drawRoundedRect(g, x + 2, topY + 10, w, h, r, '#020617'));
    drawRoundedRect(g, x, topY + 5, w, h, r, lip, ink, 3.4);
    drawRoundedRect(g, x, topY, w, h, r, fill, ink, 3.4);
    // Upper specular glass band + symmetric flanking gold studs
    drawAlpha(g, 0.28, () => drawRoundedRect(g, x + 16, topY + 4, w - 32, h * 0.42, r * 0.55, '#FFFFFF'));
    drawAlpha(g, 0.65, () => drawRoundedRect(g, x + 28, topY + 4, w - 56, 3.5, 1.75, '#FFFFFF'));
    g.drawPoly(x + 22, topY + h * 0.5, [0, -5, 5, 0, 0, 5, -5, 0], '#FEF08A', ink, 1.4);
    g.drawPoly(x + w - 22, topY + h * 0.5, [0, -5, 5, 0, 0, 5, -5, 0], '#FEF08A', ink, 1.4);
}

/** Commercial High-Contrast Glossy 3D Primary CTA with Multi-Band Specular + Diagonal Shimmer Sweep! */
function drawCommercialCTA(
    g: Laya.Graphics,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    fill: string,
    lip: string,
    ink: string,
    pressed: number,
    time: number,
    withShimmer = true
): void {
    // 1. Contact shadow
    drawAlpha(g, 0.26, () => drawRoundedRect(g, x + 2, y + 13, w, h, r, '#020617'));
    // 2. Sculpted 3D bottom lip
    drawRoundedRect(g, x, y + 7, w, h, r, lip, ink, 3.4);
    // 3. Vibrant main dome
    drawRoundedRect(g, x, y + pressed, w, h, r, fill, ink, 3.4);
    // 4. Upper 44% glossy dome specular wash + top catchlight rim
    drawAlpha(g, 0.2, () => drawRoundedRect(g, x + 8, y + 4 + pressed, w - 16, h * 0.44, Math.max(8, r - 6), '#FFFFFF'));
    drawAlpha(g, 0.46, () => drawRoundedRect(g, x + 24, y + 6 + pressed, w - 48, Math.min(10, h * 0.14), 5, '#FFFFFF'));
    // 5. Subtle lower inner bounce rim
    drawAlpha(g, 0.16, () => drawRoundedRect(g, x + 20, y + h - 9 + pressed, w - 40, 4, 2, '#FEF08A'));
    if (withShimmer) {
        const cycle = (time * 0.42) % 1;
        if (cycle < 0.34) {
            const p = cycle / 0.34;
            const sx = x + 32 + p * (w - 94);
            drawAlpha(g, Math.sin(p * Math.PI) * 0.32, () => {
                g.drawPoly(sx, y + 5 + pressed, [0, 0, 28, 0, 8, h - 10, -20, h - 10], '#FFFFFF');
            });
        }
    }
}

// ============================================================================
// Main 2.5D Soft-Body Audio Patchbay Renderer
// ============================================================================

export class UntangleRenderer {
    private _bgBuiltForSkin: SkinThemeId | null = null;
    private readonly _bgSprite: Laya.Sprite;
    private readonly _boardSprite: Laya.Sprite;
    private readonly _ropeSprite: Laya.Sprite;
    private readonly _uiSprite: Laya.Sprite;
    /** Pre-allocated zero-GC scratch buffers avoiding per-frame allocations at 60/120Hz! */
    private readonly _visibleRopes: RopeEntity[] = [];
    private readonly _coilScratch: number[] = [];
    private readonly _tubeScratch: number[] = [];
    private readonly _flatScratchA: number[] = [];
    private readonly _flatScratchB: number[] = [];
    private readonly _flatScratchC: number[] = [];

    constructor(container: Laya.Sprite) {
        this._bgSprite = new Laya.Sprite();
        this._boardSprite = new Laya.Sprite();
        this._ropeSprite = new Laya.Sprite();
        this._uiSprite = new Laya.Sprite();
        container.addChild(this._bgSprite);
        container.addChild(this._boardSprite);
        container.addChild(this._ropeSprite);
        container.addChild(this._uiSprite);
    }

    public render(model: UntangleModel, ctx: RenderContextState): void {
        ctx.hitRects.length = 0;
        const theme = THEME_PALETTES[ctx.skin];

        if (this._bgBuiltForSkin !== ctx.skin) {
            this._bgBuiltForSkin = ctx.skin;
            this._buildBackdrop(theme);
        }

        // 1. 2.5D Pegboard Deck, Short-Cord Reach Arc, Recessed Audio Sockets & Click Ripples
        const popScale = ctx.levelPop < 0.999 ? 0.96 + 0.04 * easeOutBack(ctx.levelPop) : 1;
        this._boardSprite.pivot(LAYOUT.boardCenterX, LAYOUT.boardCenterY);
        this._boardSprite.pos(LAYOUT.boardCenterX, LAYOUT.boardCenterY);
        this._boardSprite.scale(popScale, popScale);
        this._ropeSprite.pivot(LAYOUT.boardCenterX, LAYOUT.boardCenterY);
        this._ropeSprite.pos(LAYOUT.boardCenterX, LAYOUT.boardCenterY);
        this._ropeSprite.scale(popScale, popScale);

        const bg = this._boardSprite.graphics;
        bg.clear();
        this._drawPegboard(bg, model, ctx, theme);
        this._drawShortCordReachRing(bg, model, ctx);
        this._drawSockets(bg, model, ctx, theme);
        if (model.hasRotaryDial) {
            this._drawRotaryDial(bg, model, ctx, theme);
        }
        this._drawRipples(bg, ctx);

        // 2. Soft-Body Elastic Ropes, Y-Earphones, Coiled Cords, Coupled Brass Rings & Sparks
        const rg = this._ropeSprite.graphics;
        rg.clear();
        this._drawMagneticDragTether(rg, model, ctx, theme);
        this._drawRopes(rg, model, ctx, theme);
        this._drawCoupledRings(rg, model, ctx, theme);
        this._drawRingShards(rg, ctx, theme);
        this._drawCrossingSparks(rg, model, ctx, theme);
        if (model.status === 'playing' && !ctx.showTitle && !model.activeHint) {
            this._drawWaitingJackGuides(rg, model, ctx, theme);
        }
        if (model.drag && model.drag.hoverSocket !== null && model.drag.hoverClearCount >= 1) {
            this._drawHoverClearBadge(rg, model, ctx, theme);
        } else if (model.drag && ctx.dragCrossingDelta < 0) {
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
        if (ctx.showTitle && ctx.titleAlpha > 0.01) {
            ctx.hitRects.length = 0;
            this._drawTitleOverlay(ug, model, ctx, theme);
        }

        if (ctx.showSettings) {
            ctx.hitRects.length = 0;
            this._drawSettingsModal(ug, ctx, theme);
        } else if (ctx.showCheckIn) {
            ctx.hitRects.length = 0;
            this._drawCheckInModal(ug, ctx, theme);
        } else if (ctx.drawerTab !== 'none') {
            ctx.hitRects.length = 0;
            this._drawStudioDrawer(ug, ctx, theme);
        } else if (!ctx.showTitle && model.status !== 'playing' && ctx.modalAlpha > 0.01) {
            ctx.hitRects.length = 0;
            this._drawResultModal(ug, model, ctx, theme);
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
        const g = this._bgSprite.graphics;
        g.clear();
        g.drawRect(0, 0, DESIGN_W, DESIGN_H, theme.bgTop);

        if (theme.id === 'denim') {
            // Subtle indigo denim diagonal twill weave + golden seam pocket lines
            drawAlpha(g, 0.24, () => {
                for (let x = -DESIGN_H; x < DESIGN_W + 40; x += 26) {
                    g.drawLine(x, 0, x + DESIGN_H * 0.45, DESIGN_H, '#3B5E8F', 2);
                }
            });
            drawAlpha(g, 0.35, () => {
                g.drawRect(0, 0, DESIGN_W, 128, '#101D33');
                g.drawRect(0, DESIGN_H - 210, DESIGN_W, 210, '#101D33');
            });
            // Golden denim edge stitch lines
            drawAlpha(g, 0.55, () => {
                for (let y = 16; y < DESIGN_H - 16; y += 22) {
                    g.drawLine(14, y, 14, y + 11, '#F59E0B', 2.4);
                    g.drawLine(DESIGN_W - 14, y, DESIGN_W - 14, y + 11, '#F59E0B', 2.4);
                }
            });
            return;
        }

        if (theme.id === 'djdeck') {
            // Sleek obsidian night-studio deck with warm gold & cyan hairline studio grid
            drawAlpha(g, 0.26, () => {
                for (let x = 36; x < DESIGN_W; x += 62) {
                    g.drawLine(x, 0, x, DESIGN_H, '#1E293B', 1.6);
                }
                for (let y = 36; y < DESIGN_H; y += 62) {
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
            drawAlpha(g, 0.22, () => {
                for (let x = 0; x < DESIGN_W; x += 94) {
                    g.drawLine(x, 0, x, DESIGN_H, '#94A3B8', 1.5);
                }
                for (let y = 0; y < DESIGN_H; y += 94) {
                    g.drawLine(0, y, DESIGN_W, y, '#94A3B8', 1.5);
                }
            });
            drawAlpha(g, 0.35, () => {
                g.drawRect(0, 0, DESIGN_W, 128, '#FFFFFF');
                g.drawRect(0, DESIGN_H - 210, DESIGN_W, 210, '#CBD5E1');
            });
            return;
        }

        if (theme.id === 'wood') {
            // Warm studio oak woodgrain planks
            drawAlpha(g, 0.25, () => {
                for (let y = 18; y < DESIGN_H; y += 28) {
                    g.drawLine(0, y, DESIGN_W, y + ((y % 56 === 18) ? 4 : -3), '#D4BFA0', 2);
                }
            });
            drawAlpha(g, 0.32, () => {
                g.drawRect(0, 0, DESIGN_W, 128, '#FFFDF8');
                g.drawRect(0, DESIGN_H - 210, DESIGN_W, 210, '#D6C3A5');
            });
            return;
        }

        // Default 'toy': bright ceramic tabletop polka dots
        drawAlpha(g, 0.35, () => {
            g.drawRect(0, 0, DESIGN_W, 128, '#FFFFFF');
            g.drawRect(0, DESIGN_H - 210, DESIGN_W, 210, theme.boardLip);
        });

        const step = 30;
        for (let y = 24; y < DESIGN_H; y += step) {
            for (let x = 22; x < DESIGN_W; x += step) {
                g.drawCircle(x, y, 2.0, theme.bgDot);
            }
        }
    }

    // ------------------------------------------------------------------------
    // Layer 2: 2.5D Extruded Pegboards, 5 Scene Props, DJ Dial & Audio Sockets
    // ------------------------------------------------------------------------

    private _drawPegboard(
        g: Laya.Graphics,
        model: UntangleModel,
        ctx: RenderContextState,
        theme: ThemePalette
    ): void {
        const x = LAYOUT.boardX;
        const y = LAYOUT.boardY;
        const w = LAYOUT.boardW;
        const h = LAYOUT.boardH;
        const ink = theme.ink;
        const cx = LAYOUT.boardCenterX;
        const cy = LAYOUT.boardCenterY;

        drawAlpha(g, theme.isDark ? 0.42 : 0.16, () => {
            drawRoundedRect(g, x + 6, y + 20, w, h, 46, '#020617');
        });
        const outerBorderCol = theme.id === 'djdeck' ? '#D97706' : ink;
        drawRoundedRect(g, x, y + 12, w, h, 44, theme.boardLip, outerBorderCol, 3.2);
        drawRoundedRect(g, x, y, w, h, 44, theme.boardTop, outerBorderCol, 3.2);
        drawRoundedRect(g, x + 18, y + 18, w - 36, h - 36, 32, theme.boardInner, theme.boardGroove, 2.5);

        // Scene-specific real-life tactile details!
        if (theme.id === 'denim') {
            // Iconic golden double top-stitching around the denim jeans pocket & 4 copper brass rivets!
            const ix = x + 28;
            const iy = y + 28;
            const iw = w - 56;
            const ih = h - 56;
            drawAlpha(g, 0.85, () => {
                for (let sx = ix + 16; sx < ix + iw - 16; sx += 22) {
                    g.drawLine(sx, iy, sx + 11, iy, '#F59E0B', 2.6);
                    g.drawLine(sx, iy + ih, sx + 11, iy + ih, '#F59E0B', 2.6);
                }
                for (let sy = iy + 16; sy < iy + ih - 16; sy += 22) {
                    g.drawLine(ix, sy, ix, sy + 11, '#F59E0B', 2.6);
                    g.drawLine(ix + iw, sy, ix + iw, sy + 11, '#F59E0B', 2.6);
                }
            });
            // 4 brushed copper jean pocket rivets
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
            // Subtle warm woodgrain bands inside the recording studio board
            drawAlpha(g, 0.28, () => {
                for (let wy = y + 54; wy < y + h - 40; wy += 46) {
                    g.drawLine(x + 28, wy, x + w - 28, wy + ((wy % 92 === 0) ? 5 : -4), '#C69F6B', 2.4);
                }
            });
        } else if (theme.id === 'powerstrip') {
            // Iconic matte-white surge-protector strip vents + glowing red rocker power switch (ON)!
            drawAlpha(g, 0.55, () => {
                for (let vy = y + 260; vy <= y + h - 260; vy += 24) {
                    drawRoundedRect(g, x + 7, vy, 6, 12, 3, '#94A3B8');
                    drawRoundedRect(g, x + w - 13, vy, 6, 12, 3, '#94A3B8');
                }
            });
            // Glowing red rocker switch tucked neatly on top-right powerstrip bevel (never touches sockets!)
            const swX = x + w - 98;
            const swY = y + 24;
            drawRoundedRect(g, swX, swY, 54, 24, 6, '#1E293B', '#0F172A', 2);
            const ledPulse = 0.78 + 0.22 * Math.sin(ctx.time * 5);
            drawAlpha(g, ledPulse, () => {
                drawRoundedRect(g, swX + 4, swY + 4, 28, 16, 4, '#EF4444');
                drawRoundedRect(g, swX + 8, swY + 6, 12, 5, 2, '#FCA5A5');
            });
            g.drawCircle(swX + 42, swY + 12, 4, '#22C55E');
            drawAlpha(g, 0.42, () => {
                g.fillText('220V · 2500W', x + 36, y + 29, 'bold 12px PingFang SC', '#64748B', 'left');
            });
        } else if (theme.id === 'djdeck') {
            // Matte black-gold DJ turntable vinyl sheen rings + subtle sweeping platter light + VU LED strips!
            drawAlpha(g, 0.24, () => {
                for (let r = 80; r <= 290; r += 26) {
                    g.drawCircle(cx, cy, r, undefined, '#334155', 1.4);
                }
                g.drawCircle(cx, cy, 296, undefined, '#D97706', 2.0);
            });
            drawAlpha(g, 0.08, () => {
                const sa = ctx.time * 0.45;
                g.drawPoly(cx, cy, [0, 0, Math.cos(sa) * 290, Math.sin(sa) * 290, Math.cos(sa + 0.35) * 290, Math.sin(sa + 0.35) * 290], '#FEF08A');
            });
            // 6 miniature LED meter dots along left & right bevels pulsing with live multi-track stems!
            for (let i = 0; i < 6; i++) {
                const ly = cy - 110 + i * 44;
                const active = ctx.stemMask[i];
                const lv = ctx.eqLevels[i] ?? 0;
                const ledCol = active ? (lv > 0.35 ? '#FACC15' : '#10B981') : '#334155';
                g.drawCircle(x + 10, ly, active ? 3.8 + lv * 1.4 : 2.8, ledCol);
                g.drawCircle(x + w - 10, ly, active ? 3.8 + lv * 1.4 : 2.8, ledCol);
            }
        }

        const shape = model.config.shape;
        if (shape === 'dual_rail') {
            const topY = y + 118;
            const botY = y + h - 118;
            drawRoundedRect(g, x + 44, topY - 40, w - 88, 80, 40, theme.boardGroove);
            drawRoundedRect(g, x + 44, botY - 40, w - 88, 80, 40, theme.boardGroove);
            drawAlpha(g, 0.45, () => {
                g.drawCircle(cx, cy, 130, undefined, theme.boardGroove, 3);
                g.drawCircle(cx, cy, 52, undefined, theme.boardGroove, 2);
            });
        } else if (shape === 'studio_grid') {
            // Hi-Fi Audio Patchbay recessed horizontal channel strips grouped by socket rows!
            const rowYs = new Set<number>();
            for (const s of model.sockets) rowYs.add(s.y);
            rowYs.forEach((ry) => {
                drawRoundedRect(g, x + 48, ry - 38, w - 96, 76, 38, theme.boardGroove);
            });
            // Subtle vertical patchbay guide rails
            drawAlpha(g, 0.45, () => {
                g.drawLine(cx - 165, y + 72, cx - 165, y + h - 72, theme.boardGroove, 3);
                g.drawLine(cx + 165, y + 72, cx + 165, y + h - 72, theme.boardGroove, 3);
            });
        } else if (shape === 'double_ring') {
            // Dual-Ring Hi-Fi Audio Turntable Deck (outer + rotating inner platter track!)
            drawAlpha(g, 0.65, () => {
                this._drawEllipsePoly(g, cx, cy, 262, 324, 48, theme.boardGroove, 42);
            });
            if (model.hasRotaryDial) {
                // Distinct elevated spinning turntable platter disc under inner sockets!
                const platterFill = theme.id === 'djdeck' ? '#1E293B' : theme.isDark ? '#1B3457' : '#E2ECF5';
                const platterRim = theme.id === 'djdeck' ? '#F59E0B' : theme.accent;
                drawAlpha(g, 0.88, () => {
                    this._drawFilledEllipsePoly(g, cx, cy, 148, 170, 44, platterFill, platterRim, 3.2);
                });
                // Rotating platter spoke lines visually connecting the center DJ knob to inner sockets!
                const stepAng = (Math.PI * 2) / Math.max(1, model.innerSocketCount);
                const spinVisual = model.dialTotalTurns * stepAng + model.dialAngleOffset;
                drawAlpha(g, 0.34, () => {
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
                });
                drawAlpha(g, 0.65, () => {
                    this._drawEllipsePoly(g, cx, cy, 114, 136, 36, theme.boardGroove, 32);
                });
                // Swift curved clockwise motion streaks while the turntable platter is actively spinning!
                if (Math.abs(model.dialAngleOffset) > 0.015) {
                    const spinAlpha = Math.min(0.85, Math.abs(model.dialAngleOffset) * 0.75);
                    drawAlpha(g, spinAlpha, () => {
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
                    });
                }
            } else {
                drawAlpha(g, 0.65, () => {
                    this._drawEllipsePoly(g, cx, cy, 114, 136, 36, theme.boardGroove, 34);
                });
                drawAlpha(g, 0.45, () => {
                    g.drawCircle(cx, cy, 38, theme.boardGroove);
                    g.drawCircle(cx, cy, 14, theme.boardLip);
                });
            }
        } else if (shape === 'circle_ring') {
            drawAlpha(g, 0.65, () => {
                this._drawEllipsePoly(g, cx, cy, 258, 318, 48, theme.boardGroove, 42);
                g.drawCircle(cx, cy, 128, undefined, theme.boardGroove, 2.5);
            });
        } else {
            const pts: number[] = [];
            for (let v = 0; v < 6; v++) {
                const ang = -Math.PI * 0.5 + (v * Math.PI) / 3;
                pts.push(Math.cos(ang) * 266, Math.sin(ang) * 328);
            }
            g.drawPoly(cx, cy, pts, undefined, theme.boardGroove, 44);
            drawAlpha(g, 0.45, () => {
                g.drawCircle(cx, cy, 118, undefined, theme.boardGroove, 2.5);
            });
        }

        if (model.snipMode) {
            const pulse = 0.55 + 0.35 * Math.sin(ctx.time * 8);
            drawAlpha(g, pulse, () => {
                drawRoundedRect(g, x + 4, y + 4, w - 8, h - 8, 42, undefined, '#F59E0B', 6);
            });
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
    private _drawRotaryDial(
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
            drawAlpha(g, 0.25 + pulse * 0.35, () => {
                g.drawCircle(cx + shakeX, cy, r + 15 + pulse * 6, glowCol);
            });
            g.drawCircle(cx + shakeX, cy, r + 10 + pulse * 3, undefined, glowCol, 3.8);
        }

        const stepAng = (Math.PI * 2) / Math.max(1, model.innerSocketCount);
        const dialAngle = model.dialTotalTurns * stepAng + model.dialAngleOffset;

        g.save();
        g.translate(cx + shakeX, cy);
        g.scale(sc, sc);

        // Cast ground shadow
        drawAlpha(g, 0.3, () => {
            g.drawCircle(2, 9, r + 3, '#020617');
        });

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
        drawAlpha(g, 0.35, () => {
            g.drawCircle(-7, -9 + pressed, 8, '#FFFFFF');
        });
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

        // Dedicated unobstructed Corner DJ Turntable Spin Button (bottom-right of double_ring deck!)
        // Guarantees 100% visibility & easy thumb tapping even when 5-6 tangled cords cross over the center hub!
        const bx = LAYOUT.boardX + LAYOUT.boardW - 66;
        const by = LAYOUT.boardY + LAYOUT.boardH - 66;
        const br = 38;
        const cPressed = ctx.pressId === 'btn_rotate_dial_corner' ? 3 : 0;

        if (isHinted || isDebutCue) {
            const pulse = 0.5 + 0.5 * Math.sin(ctx.time * 7.5);
            const glowCol = isHinted ? '#10B981' : '#F59E0B';
            drawAlpha(g, 0.25 + pulse * 0.35, () => {
                g.drawCircle(bx, by, br + 12 + pulse * 5, glowCol);
            });
        }
        drawAlpha(g, 0.26, () => g.drawCircle(bx + 2, by + 9, br + 1, '#020617'));
        g.drawCircle(bx, by + 6, br, skirtCol, ink, 3);
        g.drawCircle(bx, by + cPressed, br, bodyCol, ink, 3);
        g.drawCircle(bx, by + cPressed, br * 0.76, capCol, ink, 2.2);
        drawAlpha(g, 0.35, () => g.drawCircle(bx - 8, by - 10 + cPressed, 7.5, '#FFFFFF'));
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
        drawAlpha(g, alpha, () => {
            drawDashedCircle(g, anchor.x, anchor.y, max, col, 3.6, 40);
        });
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
        const waitingJackColors = new Set<RopeColorId>();
        for (const rope of model.ropes) {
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
                    drawAlpha(g, isMatchingPlugSeated ? 0.34 : wantsHighlight ? 0.28 + pulse * 0.25 : 0.16, () => {
                        drawRoundedRect(
                            g,
                            px - auraPad,
                            py - auraPad,
                            plateW + auraPad * 2,
                            plateH + auraPad * 2,
                            24,
                            isMatchingPlugSeated ? '#10B981' : tDef.base
                        );
                    });
                }
                // Expanding concentric sonic beacon ONLY for the matching colored jack of the held/selected cord!
                if (draggedRope && draggedRope.color === tc && draggedRope.requiresTargetJack && !isMatchingPlugSeated) {
                    const bWave = (ctx.time * 1.45) % 1;
                    const bRad = 44 + bWave * 28;
                    drawAlpha(g, (1 - bWave) * 0.72, () => {
                        g.drawCircle(sx, sy, bRad, undefined, tDef.capTop, 4.0 * (1 - bWave * 0.5));
                    });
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
                    // Live dancing miniature EQ bars right inside the powered jack's green tab!
                    const stemLv = ctx.eqLevels[(occupant.id - 1) % ctx.eqLevels.length] ?? 0.5;
                    const wave = 0.5 + 0.5 * Math.sin(ctx.time * 12 + occupant.id);
                    const bars = [
                        5 + (stemLv * 0.7 + wave * 0.3) * 9,
                        6 + (stemLv * 0.85 + (1 - wave) * 0.15) * 10,
                        4 + (stemLv * 0.65 + wave * 0.35) * 8,
                    ];
                    const bx0 = tabX + 8;
                    const baseY = tabY + tabH - 4;
                    for (let b = 0; b < 3; b++) {
                        drawRoundedRect(g, bx0 + b * 6, baseY - bars[b], 4, bars[b], 2, '#FEF08A');
                    }
                    drawCenteredText(g, '⚡', tabX + tabW - 10, tabY + 3, 'bold 12px PingFang SC', '#FFFFFF');
                } else if (isWrongPlug) {
                    drawCenteredText(g, '⚡空出', tabTextCx, tabY + 3, 'bold 11px PingFang SC', '#FEF08A');
                } else {
                    drawCenteredText(g, '⚡孔', tabTextCx, tabY + 3, 'bold 12px PingFang SC', '#FFFFFF');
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
            drawAlpha(g, 0.28, () => {
                g.drawCircle(sx, sy - 3, r - 6, '#0F172A');
            });
            g.drawCircle(sx, sy + 3, r - 9, theme.socketWell);

            if (tDef) {
                // Crisp ⚡ Audio Jack emblem inside the colored jack well!
                drawLightningGlyph(g, sx, sy + 1, 1.05, tDef.capTop, ink);
            } else {
                g.drawCircle(sx, sy + 1, 5.5, theme.socketRim);
            }

            // Drag & Tap-Select invitation / reachability / hover snap rings
            if (isPlugActive && isEmpty) {
                const reachable = model.isSocketReachableForCurrentDrag(s.id);
                if (!reachable) {
                    // Out of physical reach for current coiled short cord!
                    drawAlpha(g, 0.45, () => {
                        g.drawLine(sx - 9, sy - 9, sx + 9, sy + 9, '#EF4444', 3.2);
                        g.drawLine(sx + 9, sy - 9, sx - 9, sy + 9, '#EF4444', 3.2);
                    });
                } else if (isHover) {
                    const willClear = (model.drag?.hoverClearCount ?? 0) >= 1;
                    const ringCol =
                        willClear || (tDef && draggedRope && draggedRope.color === tc) ? '#FACC15' : '#10B981';
                    const pulse = 0.5 + 0.5 * Math.sin(ctx.time * 12);
                    drawAlpha(g, willClear ? 0.42 : 0.32, () => g.drawCircle(sx, sy, r + 20 + pulse * 4, ringCol));
                    g.drawCircle(sx, sy, r + 11, undefined, ringCol, 4.8);
                    if (willClear) {
                        g.drawCircle(sx, sy, r + 17 + pulse * 3, undefined, '#10B981', 3.0);
                    }
                } else {
                    const pulse = 0.55 + 0.35 * Math.sin(ctx.time * 8 + i * 0.7);
                    drawAlpha(g, pulse * 0.65, () => {
                        g.drawCircle(sx, sy, r + 10, undefined, '#34D399', 3.0);
                    });
                }
            } else if (isHintDest) {
                const pulse = 0.5 + 0.5 * Math.sin(ctx.time * 6);
                drawAlpha(g, 0.25 + pulse * 0.3, () => {
                    g.drawCircle(sx, sy, r + 13 + pulse * 4, '#10B981');
                });
                g.drawCircle(sx, sy, r + 9, undefined, '#10B981', 3.8);
            }
        }

        // Locked Board-Edge Reserve Extra Socket (🔓 +1 空孔) — high-conversion relief slot on Lv 3+!
        if (model.canUnlockExtraSocket() && model.extraSocketPos && !ctx.showTitle) {
            const ex = model.extraSocketPos.x;
            const ey = model.extraSocketPos.y;
            const pressed = ctx.pressId === 'btn_unlock_extra_socket' ? 3 : 0;
            const pulse = 0.5 + 0.5 * Math.sin(ctx.time * (ctx.stuckPulse ? 7.2 : 4.5));

            drawAlpha(g, (ctx.stuckPulse ? 0.24 : 0.14) + pulse * (ctx.stuckPulse ? 0.24 : 0.14), () => {
                g.drawCircle(ex, ey + pressed, r + 11 + pulse * (ctx.stuckPulse ? 6 : 3), '#F59E0B');
            });
            drawDashedCircle(g, ex, ey + pressed, r + 5, '#D97706', 2.6, 20);
            drawAlpha(g, 0.9, () => {
                g.drawCircle(ex, ey + pressed, r - 2, '#FFFBEB', '#F59E0B', 2.4);
            });
            // Crisp Plus + Padlock motif
            g.drawLine(ex - 9, ey + pressed, ex + 9, ey + pressed, '#D97706', 4.0);
            g.drawLine(ex, ey - 9 + pressed, ex, ey + 9 + pressed, '#D97706', 4.0);
            // Tiny golden lock / video play badge on top-right corner (100% pure-vector!)
            g.drawCircle(ex + 22, ey - 20 + pressed, 13, '#0F172A', '#FDE047', 1.8);
            if (ctx.adsEnabled) {
                g.drawPoly(ex + 19.5, ey - 20 + pressed, [0, -5, 8, 0, 0, 5], '#FDE047');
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
            drawAlpha(g, alpha, () => {
                g.drawCircle(rp.x, rp.y, rad, undefined, rp.color, 4.4 * (1 - p * 0.55));
            });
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
        const bx = Math.max(LAYOUT.boardX + 12, Math.min(LAYOUT.boardX + LAYOUT.boardW - bw - 12, s.x - bw * 0.5));
        const by = s.y < LAYOUT.boardY + 140 ? s.y + 46 + bob : s.y - 78 + bob;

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
        const sx = d.x;
        const sy = d.y + ROPE_FEEL.DRAG_LIFT_OFFSET_Y;
        const dist = Math.hypot(s.x - sx, s.y - sy);
        if (dist < 14) return;
        const col = d.hoverClearCount >= 1 ? '#FACC15' : '#34D399';
        const steps = 6;
        drawAlpha(g, 0.82, () => {
            for (let i = 0; i < steps; i++) {
                const t = ((i + (ctx.time * 4.5) % 1) / steps);
                const px = sx + (s.x - sx) * t;
                const py = sy + (s.y - sy) * t;
                g.drawCircle(px, py, 3.6, col, theme.ink, 1.4);
            }
        });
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

    /** Flying metallic half-ring arcs bursting outward when a Coupled Brass Ring (💍) shatters! */
    private _drawRingShards(g: Laya.Graphics, ctx: RenderContextState, theme: ThemePalette): void {
        for (let i = 0; i < ctx.ringShards.length; i++) {
            const sh = ctx.ringShards[i];
            if (!sh.active) continue;
            const p = Math.min(1, sh.t / Math.max(0.01, sh.dur));
            const alpha = Math.max(0, 1 - p * p);
            const bandCol = sh.platinum ? '#38BDF8' : '#F59E0B';
            const hiCol = sh.platinum ? '#E0F2FE' : '#FEF08A';
            const rad = 24;
            const segs = 7;
            const pts: number[] = [];
            for (let k = 0; k <= segs; k++) {
                const a = sh.angle - 1.15 + (k / segs) * 2.3;
                pts.push(sh.x + Math.cos(a) * rad, sh.y + Math.sin(a) * rad);
            }
            drawAlpha(g, alpha, () => {
                g.drawLines(0, 0, pts, theme.ink, 11 * (1 - p * 0.35));
                g.drawLines(0, 0, pts, bandCol, 7 * (1 - p * 0.35));
                g.drawLines(0, -1, pts, hiCol, 2.5 * (1 - p * 0.35));
            });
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
                this._drawZippingRope(g, rope, theme);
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
        drawAlpha(g, 0.24, () => g.drawCircle(hx + 4, hy + 10 + rope.lift * 12, 20, '#0F172A'));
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

        // Pass 1: Dynamic Height-Aware Cast Shadow
        const shDx = 3 + lift * 6;
        const shDy = 8 + lift * 20;
        drawAlpha(g, 0.23 - lift * 0.08, () => {
            this._strokeTube(g, flat, n, shDx, shDy, outW + lift * 3, '#0F172A', isCoiled ? 2 : 1);
        });

        // Neon Optical Cord outer luminescent aura!
        if (cordSkin === 'neon' && !isSnapping && !overstretched) {
            const neonPulse = 0.2 + 0.1 * Math.sin(time * 5 + rope.id);
            drawAlpha(g, neonPulse, () => {
                this._strokeTube(g, flat, n, 0, 0, outW + 10, cDef.capTop, isCoiled ? 3 : 2);
            });
        }

        // Subtle emerald-gold anticipation halo when hovering a drop socket that WILL CLEAR this rope!
        if (previewClear) {
            const pGlow = 0.28 + 0.2 * Math.sin(time * 12);
            drawAlpha(g, pGlow, () => {
                this._strokeTube(g, flat, n, 0, 0, outW + 10, '#34D399', isCoiled ? 3 : 2);
            });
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
        this._strokeTube(g, flat, n, 0, 2, bodyW, shadeCol, isCoiled ? 2 : 1);

        // Pass 4: Vibrant Core + Material Finish (Silicone / Braided Nylon / Neon / Pearl Beads / Metallic / Rainbow!)
        const coreCol = isSnapping
            ? '#FFFFFF'
            : overstretched
              ? '#F87171'
              : cordSkin === 'neon'
                ? cDef.shade
                : cDef.base;
        this._strokeTube(g, flat, n, 0, -0.5, bodyW - 2.4, coreCol, isCoiled ? 2 : 1);

        if (!isSnapping && !isCoiled) {
            if (cordSkin === 'braided') {
                // Hi-Fi Nylon Chevron Braided Weave + Subtle Gold Thread Flecks!
                drawAlpha(g, 0.52, () => {
                    for (let k = 1; k < n - 1; k++) {
                        const x0 = flat[(k - 1) * 2];
                        const y0 = flat[(k - 1) * 2 + 1];
                        const x1 = flat[(k + 1) * 2];
                        const y1 = flat[(k + 1) * 2 + 1];
                        const dx = x1 - x0;
                        const dy = y1 - y0;
                        const len = Math.hypot(dx, dy) || 1;
                        const tx = (dx / len) * 5.2;
                        const ty = (dy / len) * 5.2;
                        const nx = (-dy / len) * 6.8;
                        const ny = (dx / len) * 6.8;
                        const cx = flat[k * 2];
                        const cy = flat[k * 2 + 1];
                        g.drawLine(cx - nx - tx, cy - ny - ty, cx + nx + tx, cy + ny + ty, k % 2 === 0 ? cDef.highlight : '#FEF08A', 2.2);
                        g.drawLine(cx - nx + tx, cy - ny + ty, cx + nx - tx, cy + ny - ty, cDef.shade, 2.0);
                    }
                });
            } else if (cordSkin === 'pearl') {
                // Glossy Candy Pearl Beads along Verlet Spine!
                const stride = Math.max(1, Math.floor(n / 11));
                for (let k = 1; k < n - 1; k += stride) {
                    const bx = flat[k * 2];
                    const by = flat[k * 2 + 1];
                    g.drawCircle(bx, by, 10.5, cDef.base, ink, 2.2);
                    g.drawCircle(bx, by - 1, 7.6, cDef.capTop);
                    g.drawCircle(bx - 3.2, by - 3.6, 2.8, '#FFFFFF');
                }
            } else if (cordSkin === 'metallic') {
                // Brushed Industrial Titanium Corrugated Hose Ribs!
                drawAlpha(g, 0.65, () => {
                    for (let k = 1; k < n - 1; k++) {
                        const x0 = flat[(k - 1) * 2];
                        const y0 = flat[(k - 1) * 2 + 1];
                        const x1 = flat[(k + 1) * 2];
                        const y1 = flat[(k + 1) * 2 + 1];
                        const dx = x1 - x0;
                        const dy = y1 - y0;
                        const len = Math.hypot(dx, dy) || 1;
                        const nx = (-dy / len) * 7.5;
                        const ny = (dx / len) * 7.5;
                        const cx = flat[k * 2];
                        const cy = flat[k * 2 + 1];
                        g.drawLine(cx - nx, cy - ny, cx + nx, cy + ny, k % 2 === 0 ? '#E2E8F0' : '#1E293B', 2.4);
                    }
                });
            } else if (cordSkin === 'rainbow') {
                // Dynamic Iridescent Aurora Shimmer Dots gliding along the cord!
                const prism = ['#FEF08A', '#67E8F9', '#F0ABFC', '#86EFAC', '#FDBA74'];
                const shift = Math.floor(time * 6);
                drawAlpha(g, 0.85, () => {
                    for (let k = 1; k < n - 1; k++) {
                        const col = prism[(k + shift) % prism.length];
                        g.drawCircle(flat[k * 2] - 1, flat[k * 2 + 1] - 2.5, 4.4, col);
                    }
                });
            } else if (cordSkin === 'neon') {
                // Glowing Luminous Fiber Core!
                this._strokeTube(g, flat, n, 0, -0.5, 8.5, cDef.highlight, 1);
                this._strokeTube(g, flat, n, 0, -0.5, 3.6, '#FFFFFF', 2);
            } else {
                // Classic Liquid Silicone Braided Ribs
                drawAlpha(g, 0.26, () => {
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
                });
            }
        }

        // Pass 5: Glossy Top Specular Tube Highlight
        if (cordSkin !== 'pearl' && cordSkin !== 'neon') {
            drawAlpha(g, isSnapping ? 0.95 : cordSkin === 'metallic' ? 0.88 : 0.7, () => {
                this._strokeTube(
                    g,
                    flat,
                    n,
                    -1.4,
                    -3.5,
                    hiW,
                    isSnapping || cordSkin === 'metallic' ? '#FFFFFF' : cDef.highlight,
                    isCoiled ? 3 : 1
                );
            });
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
        const copy = this._tubeScratch;
        copy.length = len;
        for (let i = 0; i < len; i++) copy[i] = flat[i];
        const r = width * 0.5;
        g.drawLines(ox, oy, copy.slice(), color, width);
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
            drawAlpha(g, 0.3 + p * 0.4, () => {
                g.drawCircle(px, y, r + 10 + p * 7, undefined, '#10B981', 4.5);
            });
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

        drawAlpha(g, 0.28 - lift * 0.1, () => {
            g.drawCircle(px + lift * 5, y + 6 + lift * 22, r * (1.02 + lift * 0.12), '#0F172A');
        });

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
            const hexPts: number[] = [];
            for (let k = 0; k < 6; k++) {
                const a = (k * Math.PI) / 3 + Math.PI / 6;
                hexPts.push(Math.cos(a) * (r + 1), Math.sin(a) * (r + 1));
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
                drawLightningGlyph(g, 0, -1, 0.95, '#FEF08A', ink);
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

            drawAlpha(g, 0.72, () => {
                g.drawCircle(-9, -11, 4.8, '#FFFFFF');
            });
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
                drawAlpha(g, 0.26 + pulse * 0.36, () => {
                    g.drawCircle(cx, cy, rad + 13 + pulse * 4, auraCol);
                });
            }

            // Ground shadow
            drawAlpha(g, 0.26, () => {
                g.drawCircle(cx + 3, cy + 8, rad + 3, undefined, '#0F172A', 10);
            });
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

    /** Slingshot zip-off animation supporting both 2-end cords and 3-end Y-Earphones! */
    private _drawZippingRope(g: Laya.Graphics, rope: RopeEntity, theme: (typeof THEME_PALETTES)['toy']): void {
        const p = Math.min(1, rope.animTimer / ROPE_FEEL.CLEAR_ZIP_SEC);
        const eased = p * p * (3 - 2 * p);
        const alpha = Math.max(0, 1 - Math.max(0, (p - 0.55) / 0.45));
        const cDef = ROPE_COLOR_MAP[rope.color];

        const drawZipBranch = (from: { x: number; y: number }, to: { x: number; y: number }) => {
            // Luminous silicone slingshot afterimage ribbon trailing 14% behind the flying cord!
            const trailP = Math.max(0, p - 0.14);
            const trailEased = trailP * trailP * (3 - 2 * trailP);
            if (p > 0.08) {
                const tax = from.x + (rope.zipTarget.x - from.x) * trailEased;
                const tay = from.y + (rope.zipTarget.y - from.y) * trailEased;
                const tbx = to.x + (rope.zipTarget.x - to.x) * Math.min(1, trailEased * 1.16);
                const tby = to.y + (rope.zipTarget.y - to.y) * Math.min(1, trailEased * 1.16);
                drawAlpha(g, 0.34 * alpha, () => {
                    g.drawLine(tax, tay, tbx, tby, cDef.highlight, ROPE_FEEL.ROPE_BODY_W * (1 - p * 0.45));
                });
            }

            const ax = from.x + (rope.zipTarget.x - from.x) * eased;
            const ay = from.y + (rope.zipTarget.y - from.y) * eased;
            const bx = to.x + (rope.zipTarget.x - to.x) * Math.min(1, eased * 1.16);
            const by = to.y + (rope.zipTarget.y - to.y) * Math.min(1, eased * 1.16);
            const mx = (ax + bx) * 0.5;
            const my = (ay + by) * 0.5 - Math.sin(p * Math.PI) * 58;
            const pts: number[] = [];
            const steps = 8;
            for (let k = 0; k <= steps; k++) {
                const t = k / steps;
                const inv = 1 - t;
                pts.push(
                    inv * inv * ax + 2 * inv * t * mx + t * t * bx,
                    inv * inv * ay + 2 * inv * t * my + t * t * by
                );
            }
            this._strokeTube(g, pts, steps + 1, 0, 0, ROPE_FEEL.ROPE_OUTLINE_W * (1 - p * 0.35), theme.ink);
            this._strokeTube(g, pts, steps + 1, 0, 0, ROPE_FEEL.ROPE_BODY_W * (1 - p * 0.35), cDef.base);
            this._strokeTube(g, pts, steps + 1, -1, -3, ROPE_FEEL.ROPE_HIGHLIGHT_W, '#FFFFFF');
        };

        drawAlpha(g, alpha, () => {
            if (rope.kind === 'y_earphone' && rope.zipStartHub && rope.zipStartC) {
                drawZipBranch(rope.zipStartA, rope.zipStartHub);
                drawZipBranch(rope.zipStartHub, rope.zipStartB);
                drawZipBranch(rope.zipStartHub, rope.zipStartC);
            } else {
                drawZipBranch(rope.zipStartA, rope.zipStartB);
            }
        });
    }

    private _drawCrossingSparks(
        g: Laya.Graphics,
        model: UntangleModel,
        ctx: RenderContextState,
        theme: (typeof THEME_PALETTES)['toy']
    ): void {
        if (model.crossings.length === 0) return;
        const pulse = 0.5 + 0.5 * Math.sin(ctx.time * 7);

        for (let i = 0; i < model.crossings.length; i++) {
            const cp = model.crossings[i];
            drawAlpha(g, 0.24 + pulse * 0.26, () => {
                g.drawCircle(cp.x, cp.y, 15 + pulse * 4.5, '#FB7185');
            });
            g.drawCircle(cp.x, cp.y, 8, '#FFF1F2', theme.ink, 2.2);
            g.drawCircle(cp.x, cp.y, 4, '#F43F5E');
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

            const dst = model.sockets.find((s) => s.targetColor === r.color);
            if (!dst) continue;
            // Pick closest movable end of this rope to its matching colored jack
            const candIds: number[] = [];
            if (!r.pinnedA) candIds.push(r.socketA);
            if (!r.pinnedB) candIds.push(r.socketB);
            if (r.kind === 'y_earphone' && r.socketC !== null && !r.pinnedC) candIds.push(r.socketC);
            if (candIds.length === 0) continue;

            let src = model.sockets[candIds[0]];
            let bestD = Math.hypot(src.x - dst.x, src.y - dst.y);
            for (let k = 1; k < candIds.length; k++) {
                const sc = model.sockets[candIds[k]];
                const d = Math.hypot(sc.x - dst.x, sc.y - dst.y);
                if (d < bestD) {
                    bestD = d;
                    src = sc;
                }
            }

            const cDef = ROPE_COLOR_MAP[r.color];
            const mx = (src.x + dst.x) * 0.5;
            const my = (src.y + dst.y) * 0.5 - 48;
            drawAlpha(g, 0.85, () => {
                const segs = 12;
                for (let s = 0; s < segs; s += 2) {
                    const t0 = s / segs;
                    const t1 = Math.min(1, (s + 1.05) / segs);
                    const p0x = (1 - t0) * (1 - t0) * src.x + 2 * (1 - t0) * t0 * mx + t0 * t0 * dst.x;
                    const p0y = (1 - t0) * (1 - t0) * src.y + 2 * (1 - t0) * t0 * my + t0 * t0 * dst.y;
                    const p1x = (1 - t1) * (1 - t1) * src.x + 2 * (1 - t1) * t1 * mx + t1 * t1 * dst.x;
                    const p1y = (1 - t1) * (1 - t1) * src.y + 2 * (1 - t1) * t1 * my + t1 * t1 * dst.y;
                    g.drawLine(p0x, p0y, p1x, p1y, theme.ink, 6.5);
                    g.drawLine(p0x, p0y, p1x, p1y, cDef.capTop, 3.6);
                }
                const u = (ctx.time * 0.85 + i * 0.3) % 1;
                const inv = 1 - u;
                const bx = inv * inv * src.x + 2 * inv * u * mx + u * u * dst.x;
                const by = inv * inv * src.y + 2 * inv * u * my + u * u * dst.y;
                g.drawCircle(bx, by, 10, '#FEF08A', theme.ink, 2.4);
            });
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

        const sFrom = model.sockets[h.fromSocket];
        const sTo = model.sockets[h.toSocket];
        if (!sFrom || !sTo) return;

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
        drawAlpha(g, Math.sin(u * Math.PI), () => {
            g.drawCircle(bx, by, 17, '#FFFFFF', theme.ink, 3);
            g.drawCircle(bx, by, 8, '#10B981');
        });
    }

    private _drawParticles(g: Laya.Graphics, ctx: RenderContextState, theme: (typeof THEME_PALETTES)['toy']): void {
        for (let i = 0; i < ctx.particles.length; i++) {
            const pt = ctx.particles[i];
            if (!pt.active) continue;
            const p = pt.t / Math.max(0.01, pt.dur);
            const alpha = Math.max(0, 1 - p * p);
            const r = pt.r * (1 - p * 0.45);
            drawAlpha(g, alpha, () => {
                if (pt.isStar) {
                    drawStarPolygon(g, pt.x, pt.y, r * 1.45, pt.color, theme.ink, 1.8);
                } else {
                    g.drawCircle(pt.x, pt.y, r, pt.color, theme.ink, 1.6);
                }
            });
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
        const y = LAYOUT.topBarY;
        const ink = theme.ink;
        const remMoves = model.getRemainingMoves();
        const lowMoves = remMoves <= 2 && model.status === 'playing';
        const lastMove = remMoves <= 1 && model.status === 'playing';

        // Left unified Level + Remaining Moves hardware pill (x=22..284, crisp studio chrome!)
        drawAlpha(g, 0.16, () => drawRoundedRect(g, 22, y + 8, 262, 56, 28, '#020617'));
        drawRoundedRect(g, 22, y + 4, 262, 56, 28, theme.panelLip, ink, 2.8);
        drawRoundedRect(
            g,
            22,
            y,
            262,
            56,
            28,
            lastMove ? '#FEF2F2' : theme.panelTop,
            lastMove ? '#EF4444' : ink,
            lastMove ? 3.2 : 2.8
        );
        drawAlpha(g, 0.65, () => drawRoundedRect(g, 38, y + 4, 230, 5, 2.5, '#FFFFFF'));

        const isBoss = model.config.isBoss;
        const lvNum = model.config.level;
        const isDaily = model.isDailyMode;
        const badgeFill = isDaily || isBoss ? '#D97706' : '#2563EB';
        drawRoundedRect(g, 28, y + 7, 108, 42, 21, badgeFill, ink, 2.4);
        drawAlpha(g, 0.28, () => drawRoundedRect(g, 36, y + 10, 92, 14, 7, '#FFFFFF'));
        const lvLabel = isDaily
            ? '← 今日结'
            : isBoss
              ? `🏆第${lvNum}关`
              : lvNum >= 100
                ? `第${lvNum}关`
                : `第 ${lvNum} 关`;
        const lvFont = isDaily || lvNum >= 100 || isBoss ? 'bold 17px PingFang SC' : 'bold 20px PingFang SC';
        drawShadowText(g, lvLabel, 82, y + 18, lvFont, '#FFFFFF', '#0F172A', 0.35, 1.5);
        if (isDaily && !ctx.showTitle) {
            ctx.hitRects.push({ id: 'btn_exit_daily', x: 24, y: y + 2, w: 116, h: 52 });
        }

        const moveCol = lowMoves ? '#EF4444' : '#0F172A';
        const pulseScale = lastMove ? 1 + 0.06 * Math.sin(ctx.time * 9) : 1;
        g.save();
        g.translate(208, y + 28);
        g.scale(pulseScale, pulseScale);
        drawCenteredText(g, `剩余 ${remMoves} 步`, 0, -11, 'bold 21px PingFang SC', moveCol);
        g.restore();

        // Compact unified-chrome hardware utility buttons strictly inside WeChat capsule safe zone (x <= 514 < 520!)
        const skinPressed = ctx.pressId === 'btn_skin' ? 2 : 0;
        drawRoundedRect(g, 292, y + 4, 58, 52, 26, theme.panelLip, ink, 2.5);
        drawRoundedRect(g, 292, y + skinPressed, 58, 52, 26, theme.panelTop, ink, 2.5);
        drawAlpha(g, 0.55, () => drawRoundedRect(g, 304, y + 4 + skinPressed, 34, 4, 2, '#FFFFFF'));
        g.drawCircle(321, y + 12 + skinPressed, 3.4, theme.accent);
        drawCenteredText(g, SKIN_PREF_LABELS[ctx.skinPref], 321, y + 21 + skinPressed, 'bold 16px PingFang SC', ink);
        ctx.hitRects.push({ id: 'btn_skin', x: 290, y: y - 4, w: 62, h: 62 });

        const rstPressed = ctx.pressId === 'btn_quick_restart' ? 2 : 0;
        g.drawCircle(380, y + 30, 23, theme.panelLip, ink, 2.5);
        g.drawCircle(380, y + 26 + rstPressed, 23, theme.panelTop, ink, 2.5);
        drawAlpha(g, 0.5, () => g.drawCircle(375, y + 17 + rstPressed, 7, '#FFFFFF'));
        drawReloadIcon(g, 380, y + 26 + rstPressed, 9.5, ink);
        ctx.hitRects.push({ id: 'btn_quick_restart', x: 355, y: y - 4, w: 50, h: 62 });

        const mutePressed = ctx.pressId === 'btn_mute' ? 2 : 0;
        g.drawCircle(434, y + 30, 23, theme.panelLip, ink, 2.5);
        g.drawCircle(434, y + 26 + mutePressed, 23, ctx.muted ? '#E2E8F0' : theme.panelTop, ink, 2.5);
        drawAlpha(g, 0.45, () => g.drawCircle(429, y + 17 + mutePressed, 7, '#FFFFFF'));
        this._drawSpeakerGlyph(g, 434, y + 26 + mutePressed, ctx.muted, ink);
        ctx.hitRects.push({ id: 'btn_mute', x: 409, y: y - 4, w: 50, h: 62 });

        const setPressed = ctx.pressId === 'btn_settings' ? 2 : 0;
        g.drawCircle(488, y + 30, 23, theme.panelLip, ink, 2.5);
        g.drawCircle(488, y + 26 + setPressed, 23, theme.panelTop, ink, 2.5);
        drawAlpha(g, 0.45, () => g.drawCircle(483, y + 17 + setPressed, 7, '#FFFFFF'));
        drawGearIcon(g, 488, y + 26 + setPressed, 10.5, '#64748B', ink);
        ctx.hitRects.push({ id: 'btn_settings', x: 463, y: y - 4, w: 52, h: 62 });
    }

    private _drawSpeakerGlyph(g: Laya.Graphics, cx: number, cy: number, muted: boolean, ink: string): void {
        g.drawPoly(cx - 8, cy, [0, -5, 6, -5, 12, -11, 12, 11, 6, 5, 0, 5], ink);
        if (muted) {
            g.drawLine(cx + 8, cy - 6, cx + 16, cy + 6, '#EF4444', 3.2);
            g.drawLine(cx + 16, cy - 6, cx + 8, cy + 6, '#EF4444', 3.2);
        } else {
            g.drawLine(cx + 9, cy - 5, cx + 13, cy - 8, '#10B981', 2.8);
            g.drawLine(cx + 10, cy, cx + 15, cy, '#10B981', 2.8);
            g.drawLine(cx + 9, cy + 5, cx + 13, cy + 8, '#10B981', 2.8);
        }
    }

    private _drawStatusStrip(
        g: Laya.Graphics,
        model: UntangleModel,
        ctx: RenderContextState,
        theme: ThemePalette
    ): void {
        const ink = theme.ink;
        const y = LAYOUT.statusStripY;
        const remRopes = model.getActiveRopeCount();
        const cross = model.crossings.length;
        const unsatJacks = model.getUnsatisfiedJackCount();
        const allClear = remRopes === 0 || (cross === 0 && unsatJacks === 0);
        const onlyNeedsJack = !allClear && cross === 0 && unsatJacks > 0;

        const isBoss = model.config.isBoss;
        const w = 592;
        const h = 48;
        const x = (DESIGN_W - w) * 0.5;
        drawRoundedRect(g, x, y + 4, w, h, 24, isBoss && !allClear ? '#B45309' : theme.panelLip, ink, 2.4);
        drawRoundedRect(
            g,
            x,
            y,
            w,
            h,
            24,
            allClear ? '#ECFDF5' : onlyNeedsJack || isBoss ? '#FFFBEB' : theme.panelTop,
            allClear ? '#10B981' : onlyNeedsJack || isBoss ? '#F59E0B' : ink,
            2.4
        );

        // Recessed Dark-OLED 6-Track Live EQ Visualizer Housing on Left of Status Strip!
        const barCount = Math.min(6, Math.max(3, model.totalRopes));
        const eqBoxW = barCount * 7 + 14;
        const eqBoxX = x + 12;
        const eqBoxY = y + 9;
        drawRoundedRect(g, eqBoxX, eqBoxY, eqBoxW, 30, 12, '#0F172A', '#334155', 1.6);
        const eqX = eqBoxX + 8;
        const eqBaseY = eqBoxY + 25;
        for (let b = 0; b < barCount; b++) {
            const active = ctx.stemMask[b] ?? false;
            const lv = ctx.eqLevels[b] ?? 0;
            const idleWave = active ? 0.28 + 0.22 * Math.sin(ctx.time * 8 + b * 1.1) : 0;
            const bh = active ? 6 + Math.min(1, lv * 0.85 + idleWave) * 15 : 4;
            const cId = ctx.stemColors[b];
            const barCol = active ? (cId ? ROPE_COLOR_MAP[cId].capTop : '#34D399') : '#334155';
            drawRoundedRect(g, eqX + b * 7, eqBaseY - bh, 5, bh, 2.2, barCol);
        }

        let label: string;
        if (allClear) {
            label = '🎵 全轨通电合奏！正在弹走...';
        } else if (onlyNeedsJack) {
            label = '⚡ 已无交叉！将带⚡插头拖进同色底座';
        } else if (unsatJacks > 0) {
            label = `${model.config.badgeZh} · ${cross} 交叉 · ${unsatJacks} 待归位⚡`;
        } else {
            label = `${model.config.badgeZh} · 剩 ${remRopes} 线 · ${cross} 处交叉`;
        }
        const textCenterX = x + 68 + (w - 80) * 0.5;
        drawCenteredText(
            g,
            label,
            textCenterX,
            y + 13,
            'bold 18px PingFang SC',
            allClear ? '#047857' : onlyNeedsJack ? '#B45309' : ink
        );
    }

    /** Sleek non-blocking 1-line cue shown only on debut levels before the 1st move */
    private _drawMechanicTipPill(
        g: Laya.Graphics,
        tip: string,
        ctx: RenderContextState,
        theme: ThemePalette
    ): void {
        const bw = 556;
        const bh = 40;
        const bx = (DESIGN_W - bw) * 0.5;
        const by = LAYOUT.boardY + 14;
        const bob = Math.sin(ctx.time * 4.5) * 1.6;
        drawRoundedRect(g, bx, by + 3 + bob, bw, bh, 20, '#1E293B');
        drawRoundedRect(g, bx, by + bob, bw, bh, 20, '#FFFBEB', '#F59E0B', 2.4);
        drawCenteredText(g, tip, DESIGN_W * 0.5, by + 11 + bob, 'bold 16px PingFang SC', theme.ink);
    }

    /** Crystal-clear 1-line Smart Hint guidance banner when Hint is active */
    private _drawHintGuidePill(
        g: Laya.Graphics,
        copy: string,
        ctx: RenderContextState,
        theme: ThemePalette
    ): void {
        const bw = 472;
        const bh = 40;
        const bx = (DESIGN_W - bw) * 0.5;
        const by = LAYOUT.boardY + 14;
        const bob = Math.sin(ctx.time * 5.5) * 1.6;
        drawRoundedRect(g, bx, by + 3 + bob, bw, bh, 20, '#047857');
        drawRoundedRect(g, bx, by + bob, bw, bh, 20, '#ECFDF5', '#10B981', 2.4);
        drawCenteredText(g, copy, DESIGN_W * 0.5, by + 11 + bob, 'bold 17px PingFang SC', '#065F46');
        void theme;
    }

    private _drawBottomDock(
        g: Laya.Graphics,
        model: UntangleModel,
        ctx: RenderContextState,
        theme: ThemePalette
    ): void {
        const ink = theme.ink;
        const cy = LAYOUT.dockY + 46;
        const r = 42;
        const trayY = LAYOUT.dockY - 20;

        // Sculpted Architectural Studio Control Console Tray along bottom edge
        const isDarkTheme = theme.id === 'djdeck' || theme.id === 'denim';
        drawAlpha(g, isDarkTheme ? 0.92 : 0.88, () => {
            g.drawRect(0, trayY, DESIGN_W, DESIGN_H - trayY, isDarkTheme ? '#0B1221' : '#DCE6F1');
        });
        g.drawLine(0, trayY, DESIGN_W, trayY, isDarkTheme ? '#475569' : '#94A3B8', 2.4);
        drawAlpha(g, isDarkTheme ? 0.25 : 0.78, () => g.drawLine(0, trayY + 2.5, DESIGN_W, trayY + 2.5, '#FFFFFF', 1.4));

        const hintLeft = model.helpersRemaining.hint;
        const snipLeft = model.helpersRemaining.snip;
        const lastMoveUndoCue = model.getRemainingMoves() <= 1 && model.canUndo() && model.status === 'playing';
        const hintNeedsRefill = hintLeft <= 0 && !model.activeHint && model.status === 'playing';
        const snipNeedsRefill = snipLeft <= 0 && !model.snipMode && model.status === 'playing';

        const defs = [
            {
                id: 'btn_undo',
                label: '撤销一步',
                accent: '#10B981',
                lip: '#047857',
                badge: '∞',
                enabled: model.canUndo(),
                active: lastMoveUndoCue,
                refillTag: null as string | null,
                icon: 'undo' as const,
            },
            {
                id: 'btn_hint',
                label: hintNeedsRefill ? (ctx.adsEnabled ? '看视频+2' : `${ECONOMY_CONFIG.HINT_REFILL_COINS}币补2`) : '智能提示',
                accent: '#3B82F6',
                lip: '#1D4ED8',
                badge: hintNeedsRefill ? '+' : `${hintLeft}`,
                enabled: (hintLeft > 0 || hintNeedsRefill) && model.status === 'playing' && !model.activeHint,
                active: model.activeHint !== null,
                refillTag: hintNeedsRefill ? (ctx.adsEnabled ? '🎬 +2' : `${ECONOMY_CONFIG.HINT_REFILL_COINS}币`) : null,
                icon: 'hint' as const,
            },
            {
                id: 'btn_snip',
                label: snipNeedsRefill ? (ctx.adsEnabled ? '看视频+1' : `${ECONOMY_CONFIG.SNIP_REFILL_COINS}币补1`) : '剪断一根',
                accent: '#F59E0B',
                lip: '#B45309',
                badge: snipNeedsRefill ? '+' : `${snipLeft}`,
                enabled: (snipLeft > 0 || snipNeedsRefill) && model.status === 'playing',
                active: model.snipMode,
                refillTag: snipNeedsRefill ? (ctx.adsEnabled ? '🎬 +1' : `${ECONOMY_CONFIG.SNIP_REFILL_COINS}币`) : null,
                icon: 'snip' as const,
            },
        ];

        const xs = [185, 375, 565];
        for (let i = 0; i < defs.length; i++) {
            const d = defs[i];
            const cx = xs[i];
            const pressed = ctx.pressId === d.id ? 4 : 0;
            const fill = !d.enabled && !d.active ? '#CBD5E1' : d.active && d.icon !== 'undo' ? '#FEF08A' : d.accent;
            const lip = !d.enabled && !d.active ? '#94A3B8' : d.active && d.icon !== 'undo' ? '#CA8A04' : d.lip;

            if (d.active) {
                const pulse = 0.45 + 0.35 * Math.sin(ctx.time * 8);
                drawAlpha(g, pulse, () => g.drawCircle(cx, cy, r + 9, d.icon === 'undo' ? '#10B981' : '#F59E0B'));
            } else if (ctx.stuckPulse && d.icon === 'hint' && d.enabled && !ctx.showTitle) {
                // Non-blocking gentle lifeline halo when player pauses/hesitates (never interrupts control!)
                const pulse = 0.5 + 0.5 * Math.sin(ctx.time * 5.2);
                drawAlpha(g, 0.26 + pulse * 0.34, () => g.drawCircle(cx, cy, r + 8 + pulse * 6, '#3B82F6'));
            }

            // Recessed circular hardware button well in the console tray
            drawAlpha(g, isDarkTheme ? 0.55 : 0.32, () => g.drawCircle(cx, cy + 4, r + 8, '#0F172A'));
            g.drawCircle(cx, cy + 5, r, lip, ink, 3.2);
            g.drawCircle(cx, cy + pressed, r, fill, ink, 3.2);
            if (d.enabled || d.active) {
                // Multi-band glossy arcade dome specular + catchlight
                drawAlpha(g, 0.22, () => g.drawCircle(cx, cy - 10 + pressed, r * 0.72, '#FFFFFF'));
                drawAlpha(g, 0.42, () => g.drawCircle(cx - 12, cy - 17 + pressed, 10, '#FFFFFF'));
            }

            const fg = d.active && d.icon !== 'undo' ? ink : '#FFFFFF';
            if (d.icon === 'undo') {
                g.drawLine(cx - 12, cy - 5 + pressed, cx + 9, cy - 5 + pressed, fg, 4.2);
                g.drawLine(cx + 9, cy - 5 + pressed, cx + 9, cy + 11 + pressed, fg, 4.2);
                g.drawLine(cx + 9, cy + 11 + pressed, cx - 8, cy + 11 + pressed, fg, 4.2);
                g.drawPoly(cx - 15, cy - 5 + pressed, [0, 0, 10, -8, 10, 8], fg);
            } else if (d.icon === 'hint') {
                g.drawCircle(cx, cy - 5 + pressed, 13, undefined, fg, 3.8);
                g.drawLine(cx - 6, cy + 12 + pressed, cx + 6, cy + 12 + pressed, fg, 3.8);
                g.drawLine(cx - 4, cy + 17 + pressed, cx + 4, cy + 17 + pressed, fg, 3.4);
                g.drawCircle(cx, cy - 5 + pressed, 4.5, fg);
            } else {
                g.drawLine(cx - 11, cy + 10 + pressed, cx + 13, cy - 12 + pressed, fg, 4.2);
                g.drawLine(cx - 11, cy - 10 + pressed, cx + 13, cy + 12 + pressed, fg, 4.2);
                g.drawCircle(cx - 12, cy - 11 + pressed, 6.5, undefined, fg, 3.2);
                g.drawCircle(cx - 12, cy + 11 + pressed, 6.5, undefined, fg, 3.2);
            }

            g.drawCircle(cx + 29, cy - 29 + pressed, 14.5, d.refillTag ? '#FEF08A' : '#FFFFFF', ink, 2.4);
            drawCenteredText(g, d.badge, cx + 29, cy - 38 + pressed, 'bold 16px PingFang SC', ink);

            if (d.refillTag) {
                drawRoundedRect(g, cx - 34, cy - 64 + pressed, 68, 22, 11, '#0F172A', '#FDE047', 1.4);
                drawCenteredText(g, d.refillTag, cx, cy - 60 + pressed, 'bold 12px PingFang SC', '#FDE047');
            } else if (ctx.adsEnabled && d.icon !== 'undo' && d.enabled) {
                drawRoundedRect(g, cx - 22, cy - 60 + pressed, 44, 19, 9.5, '#18181B', '#FDE047', 1.2);
                drawCenteredText(g, 'AD', cx, cy - 57 + pressed, 'bold 11px PingFang SC', '#FDE047');
            }

            drawCenteredText(
                g,
                d.label,
                cx,
                cy + r + 15,
                'bold 17px PingFang SC',
                d.enabled || d.active ? theme.dockText : '#94A3B8'
            );
        ctx.hitRects.push({ id: d.id, x: cx - 60, y: cy - 48, w: 120, h: 118 });
        }
    }

    /** Non-Blocking Bottom-Left 1-Level Premium Cord Skin Trial Ribbon (zero popup interruption!) */
    private _drawSkinTrialRibbon(
        g: Laya.Graphics,
        model: UntangleModel,
        ctx: RenderContextState,
        theme: ThemePalette
    ): void {
        if (ctx.showTitle || ctx.showSettings || ctx.showCheckIn || ctx.drawerTab !== 'none' || model.status !== 'playing') {
            return;
        }
        const rx = 50;
        const ry = 974;
        const rh = 42;
        const ink = theme.ink;

        if (ctx.trialCordSkin) {
            const sk = CORD_SKINS.find((s) => s.id === ctx.trialCordSkin);
            if (!sk) return;
            const rw = 216;
            const pOff = ctx.pressId === 'btn_open_workshop' ? 2 : 0;
            drawRoundedRect(g, rx, ry + 3, rw, rh, 21, '#0F172A');
            drawRoundedRect(g, rx, ry + pOff, rw, rh, 21, '#1E293B', sk.accent, 2.2);
            g.drawCircle(rx + 22, ry + 21 + pOff, 8, sk.accent, '#FFFFFF', 1.6);
            g.fillText(`试玩中 · ${sk.nameZh}`, rx + 38, ry + 12 + pOff, 'bold 15px PingFang SC', '#FEF08A', 'left');
            ctx.hitRects.push({ id: 'btn_open_workshop', x: rx, y: ry, w: rw, h: rh + 4 });
            return;
        }

        const sug = ctx.suggestedTrialSkin;
        if (!sug || model.movesUsed > 0) return;

        const rw = 244;
        const pOff = ctx.pressId === 'btn_start_skin_trial' ? 2 : 0;
        const pulse = 0.5 + 0.5 * Math.sin(ctx.time * 5);
        drawAlpha(g, 0.2 + pulse * 0.16, () => drawRoundedRect(g, rx - 3, ry - 3, rw + 6, rh + 6, 24, sug.accent));
        drawRoundedRect(g, rx, ry + 3, rw, rh, 21, '#0F172A');
        drawRoundedRect(g, rx, ry + pOff, rw, rh, 21, '#1E293B', sug.accent, 2.2);
        g.drawCircle(rx + 20, ry + 21 + pOff, 8, sug.accent, '#FFFFFF', 1.6);
        const lbl = ctx.adsEnabled ? `🎬 试玩「${sug.nameZh}」` : `✨ 免费试玩「${sug.nameZh}」`;
        g.fillText(lbl, rx + 34, ry + 12 + pOff, 'bold 15px PingFang SC', '#FFFFFF', 'left');
        ctx.hitRects.push({ id: 'btn_start_skin_trial', x: rx, y: ry, w: rw - 34, h: rh + 4 });

        // Crisp subtle dismiss × button on right end
        const dx = rx + rw - 19;
        const dy = ry + 21 + pOff;
        g.drawCircle(dx, dy, 12, '#334155', '#64748B', 1.4);
        drawCenteredText(g, '✕', dx, dy - 7, 'bold 12px PingFang SC', '#CBD5E1');
        ctx.hitRects.push({ id: 'btn_dismiss_skin_trial', x: dx - 18, y: dy - 18, w: 36, h: 36 });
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

    private _drawFloatBubbles(g: Laya.Graphics, ctx: RenderContextState, theme: (typeof THEME_PALETTES)['toy']): void {
        for (let i = 0; i < ctx.floatBubbles.length; i++) {
            const b = ctx.floatBubbles[i];
            if (!b.active) continue;
            const p = b.t / Math.max(0.01, b.dur);
            const alpha = p < 0.7 ? 1 : Math.max(0, 1 - (p - 0.7) / 0.3);
            const sc = p < 0.22 ? easeOutBack(p / 0.22) : 1;
            const y = b.y - p * 48;
            const bw = Math.max(146, b.text.length * 22 + 44);
            const bh = 44;

            drawAlpha(g, alpha, () => {
                g.save();
                g.translate(b.x, y);
                g.scale(sc, sc);
                drawRoundedRect(g, -bw * 0.5, -bh * 0.5 + 3, bw, bh, 22, theme.ink);
                drawRoundedRect(g, -bw * 0.5, -bh * 0.5, bw, bh, 22, b.bg, theme.ink, 2.6);
                drawCenteredText(g, b.text, 0, -10, 'bold 19px PingFang SC', b.fg);
                g.restore();
            });
        }
    }

    // ------------------------------------------------------------------------
    // Crisp Title Overlay + Victory / Out-of-Moves Modals
    // ------------------------------------------------------------------------

    private _drawTitleOverlay(
        g: Laya.Graphics,
        model: UntangleModel,
        ctx: RenderContextState,
        theme: ThemePalette
    ): void {
        const ink = theme.ink;
        drawAlpha(g, ctx.titleAlpha, () => {
            // 1. Deep Atmospheric Studio Backdrop (lets subtle pegboard silhouette breathe while framing hero!)
            drawAlpha(g, 0.78, () => g.drawRect(0, 0, DESIGN_W, DESIGN_H, '#0B1221'));
            // Soft multi-ring ambient hero radial glow behind crest (silky feathering, zero hard rim!)
            drawAlpha(g, 0.04, () => g.drawCircle(DESIGN_W * 0.5, 212, 340, '#38BDF8'));
            drawAlpha(g, 0.05, () => g.drawCircle(DESIGN_W * 0.5, 212, 240, '#38BDF8'));
            drawAlpha(g, 0.055, () => g.drawCircle(DESIGN_W * 0.5, 200, 155, '#FACC15'));

            // 2. Unified Top Lobby Resource Rail (WeChat Capsule Safe x = 22..512 < 520! Unified Chrome, Colored Signals!)
            const railY = 34;
            const railX = 22;
            const railW = 426;
            const railH = 52;
            drawAlpha(g, 0.32, () => drawRoundedRect(g, railX, railY + 5, railW, railH, 26, '#020617'));
            drawRoundedRect(g, railX, railY, railW, railH, 26, '#1E293B', '#475569', 2.2);
            drawAlpha(g, 0.22, () => drawRoundedRect(g, railX + 12, railY + 3, railW - 24, 14, 7, '#FFFFFF'));

            // Coin Resource (only the pure-vector icon carries gold hue — shared rail chrome!)
            drawGoldCoinIcon(g, railX + 32, railY + 26, 12.5);
            g.fillText(`${ctx.coins}`, railX + 54, railY + 15, 'bold 21px PingFang SC', '#FEF08A', 'left');

            // Hairline divider 1
            g.drawLine(railX + 152, railY + 12, railX + 152, railY + 40, '#334155', 1.8);

            // 3-Star Mastery Resource
            drawStarPolygon(g, railX + 180, railY + 26, 12.5, '#FACC15', '#0F172A', 1.8);
            g.fillText(`${ctx.careerStats.total3Stars}`, railX + 201, railY + 15, 'bold 21px PingFang SC', '#F8FAFC', 'left');

            // Hairline divider 2
            g.drawLine(railX + 278, railY + 12, railX + 278, railY + 40, '#334155', 1.8);

            // Highest Level Tag
            drawCenteredText(g, `最高 第 ${ctx.bestLevel} 关`, railX + 352, railY + 16, 'bold 18px PingFang SC', '#93C5FD');

            // Machined Circular Lobby Settings Button (x = 460..512, strictly < 520 capsule zone!)
            const setCx = 486;
            const setCy = railY + 26;
            const setOff = ctx.pressId === 'btn_settings' ? 2 : 0;
            g.drawCircle(setCx, setCy + 4, 25, '#020617');
            g.drawCircle(setCx, setCy + setOff, 25, '#1E293B', '#475569', 2.2);
            drawGearIcon(g, setCx, setCy + setOff, 11.5, '#CBD5E1', '#0F172A');
            ctx.hitRects.push({ id: 'btn_settings', x: setCx - 28, y: setCy - 28, w: 56, h: 56 });

            // 3. Majestic Floating Hero Crest + Sculpted T1 Display Title (above the card!)
            const bob = Math.sin(ctx.time * 2.2) * 4;
            const cy0 = 172 + bob;
            // Illuminated studio turntable ring halo behind tangled crest
            drawAlpha(g, 0.25, () => g.drawCircle(DESIGN_W * 0.5, cy0, 82, '#1E293B', '#38BDF8', 2.2));
            drawAlpha(g, 0.35, () => g.drawCircle(DESIGN_W * 0.5, cy0, 56, undefined, '#F59E0B', 2));

            const drawCrestCord = (x0: number, y0: number, x1: number, y1: number, col: RopeColorId) => {
                const cd = ROPE_COLOR_MAP[col];
                drawAlpha(g, 0.34, () => g.drawLine(x0, y0 + 7, x1, y1 + 7, '#020617', 22));
                g.drawLine(x0, y0, x1, y1, '#020617', 24);
                g.drawLine(x0, y0, x1, y1, cd.base, 16);
                g.drawLine(x0, y0 - 3, x1, y1 - 3, cd.highlight, 4.5);
                g.drawCircle(x0, y0, 15.5, cd.capTop, '#020617', 2.8);
                g.drawCircle(x0 - 3.5, y0 - 3.5, 4, '#FFFFFF');
                g.drawCircle(x1, y1, 15.5, cd.capTop, '#020617', 2.8);
                g.drawCircle(x1 - 3.5, y1 - 3.5, 4, '#FFFFFF');
            };
            drawCrestCord(186, cy0 + 26, 564, cy0 - 18, 'cobalt');
            drawCrestCord(206, cy0 - 24, 544, cy0 + 28, 'coral');
            drawCrestCord(272, cy0 + 34, 478, cy0 - 30, 'sun');

            // Sculpted T1 Hero Title with crisp drop shadow & ornamental studio divider
            drawShadowText(g, '解开耳机线', DESIGN_W * 0.5, 250, 'bold 62px PingFang SC', '#FFFFFF', '#020617', 0.65, 5);
            drawHeaderDivider(g, DESIGN_W * 0.5, 336, 232, '#475569', '#F59E0B');
            drawCenteredText(g, '物理软绳 · DJ 旋盘 · 通电多轨编曲', DESIGN_W * 0.5, 352, 'bold 19px PingFang SC', '#CBD5E1');

            // 4. Sculpted Architectural Lobby Command Deck (y = 404..1026, clean zero-bloat hierarchy!)
            const cw = 636;
            const ch = 626;
            const cx = (DESIGN_W - cw) * 0.5;
            const cy = 404;
            drawArchitecturalPanel(g, cx, cy, cw, ch, 36, '#FFFFFF', '#94A3B8', ink);

            // Top Active Stage & Scene Header Strip inside card
            const curLv = Math.max(1, model.config.level);
            const curTheme = THEME_PALETTES[ctx.skin];
            drawRoundedRect(g, cx + 26, cy + 24, cw - 52, 54, 20, '#F1F5F9', '#CBD5E1', 2);
            drawRoundedRect(g, cx + 36, cy + 32, 118, 38, 19, '#2563EB', ink, 2.2);
            drawCenteredText(g, `第 ${curLv} 关`, cx + 95, cy + 41, 'bold 19px PingFang SC', '#FFFFFF');
            g.fillText(`实景盘面：${curTheme.nameZh}`, cx + 170, cy + 41, 'bold 19px PingFang SC', '#1E293B', 'left');
            // 3 tiny crisp status icons on right side of strip
            drawRoundedRect(g, cx + cw - 156, cy + 35, 118, 32, 16, '#E0F2FE', '#7DD3FC', 1.6);
            drawCenteredText(g, '60fps 物理', cx + cw - 97, cy + 43, 'bold 14px PingFang SC', '#0369A1');

            // Live Equipped Cord Material Showcase Window (tap directly to open Workshop!)
            const eqSkin = CORD_SKINS.find((s) => s.id === ctx.cordSkin) ?? CORD_SKINS[0];
            const rarStyle = RARITY_STYLES[eqSkin.rarity];
            const showY = cy + 96;
            const showOff = ctx.pressId === 'btn_open_workshop' ? 2 : 0;
            drawRoundedRect(g, cx + 26, showY + showOff, cw - 52, 108, 22, rarStyle.cardBg, rarStyle.border, 2.4);
            g.fillText('当前装备线材', cx + 44, showY + 14 + showOff, 'bold 14px PingFang SC', '#64748B', 'left');
            drawRoundedRect(g, cx + 146, showY + 11 + showOff, 46, 22, 11, rarStyle.badgeBg);
            drawCenteredText(g, rarStyle.labelZh, cx + 169, showY + 15 + showOff, 'bold 12px PingFang SC', '#FFFFFF');
            g.fillText(eqSkin.nameZh, cx + 202, showY + 12 + showOff, 'bold 18px PingFang SC', ink, 'left');
            drawRoundedRect(g, cx + cw - 128, showY + 11 + showOff, 86, 26, 13, '#0F172A');
            drawCenteredText(g, '换肤 ›', cx + cw - 85, showY + 16 + showOff, 'bold 13px PingFang SC', '#FEF08A');
            drawCordSwatchCase(g, cx + 42, showY + 44 + showOff, cw - 84, 50, eqSkin.id, eqSkin.accent, ctx.time);
            ctx.hitRects.push({ id: 'btn_open_workshop', x: cx + 26, y: showY, w: cw - 52, h: 108 });

            // Single Supreme Shimmer Primary CTA: Start / Continue Infinite Staircase!
            const bw = 496;
            const bh = 88;
            const bx = (DESIGN_W - bw) * 0.5;
            const by = cy + 232;
            const pOff = ctx.pressId === 'btn_start' ? 4 : 0;
            drawCommercialCTA(g, bx, by, bw, bh, 44, '#10B981', '#047857', ink, pOff, ctx.time, true);
            const startLabel = ctx.bestLevel > 1 ? `▶  继续第 ${curLv} 关` : '▶  马上动手解绳';
            drawShadowText(g, startLabel, DESIGN_W * 0.5, by + 27 + pOff, 'bold 31px PingFang SC', '#FFFFFF', '#064E3B', 0.55, 2.5);
            ctx.hitRects.push({ id: 'btn_start', x: bx, y: by, w: bw, h: bh + 10 });

            // Secondary Architectural CTA: 100% Offline Daily Master Knot!
            const dw = 496;
            const dh = 70;
            const dx = (DESIGN_W - dw) * 0.5;
            const dy = cy + 346;
            const dOff = ctx.pressId === 'btn_daily' ? 3 : 0;
            const dFill = ctx.dailyDoneToday ? '#FEF3C7' : '#F59E0B';
            const dLip = ctx.dailyDoneToday ? '#D97706' : '#B45309';
            const dFg = ctx.dailyDoneToday ? '#92400E' : '#FFFFFF';
            drawCommercialCTA(g, dx, dy, dw, dh, 35, dFill, dLip, ink, dOff, ctx.time, false);
            drawCalendarIcon(g, dx + 56, dy + 35 + dOff, 1.15);
            const shortDate = formatDailyDateShort(ctx.dailyDateKey);
            const dailyLabel =
                ctx.dailyDoneToday && ctx.dailyBestMoves !== null
                    ? `今日一结 (${shortDate}) · 最佳 ${ctx.dailyBestMoves} 步`
                    : `今日一结 · ${shortDate} 限定大师局`;
            if (ctx.dailyDoneToday) {
                drawCenteredText(g, dailyLabel, DESIGN_W * 0.5 + 16, dy + 23 + dOff, 'bold 21px PingFang SC', dFg);
            } else {
                drawShadowText(g, dailyLabel, DESIGN_W * 0.5 + 16, dy + 23 + dOff, 'bold 22px PingFang SC', dFg, '#78350F', 0.45, 2);
            }
            ctx.hitRects.push({ id: 'btn_daily', x: dx, y: dy, w: dw, h: dh + 8 });

            // Compact 3-Tile Career Mastery Strip inside card footer
            const stY = cy + 446;
            const stW = 176;
            const stH = 74;
            const stGap = 16;
            const stStartX = DESIGN_W * 0.5 - (stW * 3 + stGap * 2) * 0.5;
            const quickStats = [
                { val: `${ctx.careerStats.totalClears}`, label: '累计通关', col: '#2563EB' },
                { val: `${ctx.careerStats.total3Stars}`, label: '三星 mastery', col: '#D97706' },
                { val: `×${Math.max(1, ctx.careerStats.maxCombo)}`, label: '最高连爆', col: '#EF4444' },
            ];
            for (let i = 0; i < quickStats.length; i++) {
                const sx = stStartX + i * (stW + stGap);
                drawRoundedRect(g, sx, stY, stW, stH, 20, '#F8FAFC', '#CBD5E1', 2);
                drawCenteredText(g, quickStats[i].val, sx + stW * 0.5, stY + 12, 'bold 26px PingFang SC', quickStats[i].col);
                drawCenteredText(
                    g,
                    i === 1 ? '三星通关' : quickStats[i].label,
                    sx + stW * 0.5,
                    stY + 46,
                    'bold 14px PingFang SC',
                    '#64748B'
                );
            }

            // Quiet footer tagline inside panel
            drawCenteredText(
                g,
                '纯物理软绳解结 · 100% 离线畅玩 · 无尽大阶挑战',
                DESIGN_W * 0.5,
                cy + 558,
                'bold 15px PingFang SC',
                '#94A3B8'
            );

            // 5. Commercial Architectural Bottom Navigation Dock (y = 1178..1334, Brawl Stars / Royal Match Console!)
            const dockY = 1178;
            const dockH = DESIGN_H - dockY;
            g.drawRect(0, dockY, DESIGN_W, dockH, '#0F172A');
            g.drawRect(0, dockY, DESIGN_W, 44, '#1E293B');
            g.drawLine(0, dockY, DESIGN_W, dockY, '#64748B', 2.4);
            drawAlpha(g, 0.5, () => g.drawLine(0, dockY + 2.5, DESIGN_W, dockY + 2.5, '#CBD5E1', 1.2));

            // Check if player can afford any unowned cord skin (subtle gold alert pip on Workshop!)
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
                sub: string;
                kind: 'workshop' | 'checkin' | 'badges' | 'tiers';
                alertRed?: boolean;
                alertGold?: boolean;
            }> = [
                {
                    id: 'btn_open_workshop',
                    label: '线材工坊',
                    sub: `${ctx.ownedCordSkins.size}/${CORD_SKINS.length}`,
                    kind: 'workshop',
                    alertGold: canBuyNewSkin,
                },
                {
                    id: 'btn_open_checkin',
                    label: '每日签到',
                    sub: ctx.canCheckInToday ? '可领奖' : `${ctx.checkInCount}/7天`,
                    kind: 'checkin',
                    alertRed: ctx.canCheckInToday,
                },
                {
                    id: 'btn_open_badges',
                    label: '勋章馆',
                    sub: `${ctx.unlockedBadges.size}/${ACHIEVEMENTS.length}`,
                    kind: 'badges',
                },
                {
                    id: 'btn_open_tiers',
                    label: '阶梯直达',
                    sub: `第${ctx.bestLevel}关`,
                    kind: 'tiers',
                },
            ];

            const navW = 166;
            const navH = 112;
            const navGap = 14;
            const navStartX = (DESIGN_W - (navW * 4 + navGap * 3)) * 0.5;
            const navY = dockY + 20;

            for (let i = 0; i < navItems.length; i++) {
                const item = navItems[i];
                const nx = navStartX + i * (navW + navGap);
                const pressed = ctx.pressId === item.id;
                const yOff = pressed ? 3 : item.alertRed ? -3 : 0;

                // Machined dark card tile with shared slate chrome (gold top bar only when alertRed!)
                drawRoundedRect(
                    g,
                    nx,
                    navY + 5,
                    navW,
                    navH,
                    22,
                    '#020617',
                    '#020617',
                    1
                );
                drawRoundedRect(
                    g,
                    nx,
                    navY + yOff,
                    navW,
                    navH,
                    22,
                    item.alertRed ? '#272016' : '#1E293B',
                    item.alertRed ? '#F59E0B' : '#475569',
                    item.alertRed ? 2.4 : 1.8
                );
                if (item.alertRed) {
                    drawRoundedRect(g, nx + 34, navY + yOff, navW - 68, 4, 2, '#FDE047');
                }

                // Pure-Vector Icon centered in upper well
                const icx = nx + navW * 0.5;
                const icy = navY + 38 + yOff;
                g.drawCircle(icx, icy, 23, '#0F172A', '#334155', 1.6);
                if (item.kind === 'workshop') drawWorkshopIcon(g, icx, icy, 1.05);
                else if (item.kind === 'checkin') drawGiftBoxIcon(g, icx, icy + 1, 1.05);
                else if (item.kind === 'badges') drawMedalIcon(g, icx, icy, 1.05);
                else drawLadderIcon(g, icx, icy, 1.0);

                // Clean T2 label + T4 sub-badge
                drawCenteredText(g, item.label, icx, navY + 69 + yOff, 'bold 17px PingFang SC', '#F8FAFC');
                drawCenteredText(
                    g,
                    item.sub,
                    icx,
                    navY + 91 + yOff,
                    'bold 12px PingFang SC',
                    item.alertRed ? '#FDE047' : '#94A3B8'
                );

                // Crisp gold-ringed notification pip
                if (item.alertRed) {
                    const dp = 7 + 1.4 * Math.sin(ctx.time * 7);
                    g.drawCircle(nx + navW - 18, navY + 14 + yOff, dp, '#EF4444', '#FEF08A', 2.2);
                } else if (item.alertGold) {
                    g.drawCircle(nx + navW - 18, navY + 14 + yOff, 6.5, '#F59E0B', '#FFFFFF', 2);
                }

                ctx.hitRects.push({ id: item.id, x: nx, y: navY - 4, w: navW, h: navH + 10 });
            }
        });
    }

    /** Clean Commercial 3-Tab Studio Drawer: 🎨 Cord Workshop | 🏅 Master Badges | 🎯 Big-Tier Milestones */
    private _drawStudioDrawer(g: Laya.Graphics, ctx: RenderContextState, theme: ThemePalette): void {
        const ink = theme.ink;
        drawAlpha(g, 0.56, () => g.drawRect(0, 0, DESIGN_W, DESIGN_H, '#0F172A'));

        const cw = 636;
        const ch = 810;
        const cx = (DESIGN_W - cw) * 0.5;
        const cy = 240;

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
            ctx.hitRects.push({ id: tb.id, x: tx, y: tabY, w: tabW, h: tabH });
        }

        const clX = cx + cw - 44;
        const clY = tabY + 24;
        g.drawCircle(clX, clY + 3, 22, '#DC2626', ink, 2.4);
        g.drawCircle(clX, clY, 22, '#FEE2E2', '#EF4444', 2.4);
        drawCenteredText(g, '✕', clX, clY - 12, 'bold 21px PingFang SC', '#B91C1C');
        ctx.hitRects.push({ id: 'btn_close_drawer', x: clX - 28, y: clY - 28, w: 56, h: 56 });

        if (ctx.drawerTab === 'workshop') {
            // Unified Dark-Obsidian Coin Balance Strip
            drawRoundedRect(g, cx + 28, cy + 92, cw - 56, 48, 24, '#0F172A', '#D97706', 2.2);
            drawGoldCoinIcon(g, cx + 108, cy + 116, 12);
            drawCenteredText(
                g,
                `当前金币：${ctx.coins}  ·  已收集 ${ctx.ownedCordSkins.size}/${CORD_SKINS.length} 款发烧线材`,
                DESIGN_W * 0.5 + 14,
                cy + 106,
                'bold 18px PingFang SC',
                '#FEF08A'
            );

            // 2x3 Commercial 5-Tier Rarity Cord Showcase Cards!
            const cardW = 280;
            const cardH = 196;
            const startY = cy + 158;
            for (let i = 0; i < CORD_SKINS.length; i++) {
                const sk = CORD_SKINS[i];
                const rar = RARITY_STYLES[sk.rarity];
                const col = i % 2;
                const row = Math.floor(i / 2);
                const bx = cx + 28 + col * (cardW + 20);
                const by = startY + row * (cardH + 16);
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
                        drawAlpha(g, Math.sin(sp * Math.PI) * 0.22, () => {
                            g.drawPoly(shX, by + 6 + pOff, [0, 0, 22, 0, 4, cardH - 12, -18, cardH - 12], '#FFFFFF');
                        });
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

                // Action Pill Button(s) at Card Bottom: Supports Coin Unlock + Cumulative Video Progress (`k/N`)!
                const abX = bx + 16;
                const abY = by + 143 + pOff;
                const abW = cardW - 32;
                const abH = 40;
                const adProg = ctx.skinAdProgress[sk.id] ?? 0;
                const adReq = Math.max(1, sk.adUnlockSteps);
                const isTrialing = ctx.trialCordSkin === sk.id && !owned;

                if (equipped && owned) {
                    drawRoundedRect(g, abX, abY, abW, abH, 20, '#10B981', ink, 2.2);
                    drawAlpha(g, 0.22, () => drawRoundedRect(g, abX + 12, abY + 4, abW - 24, 10, 5, '#FFFFFF'));
                    drawCenteredText(g, '✓ 已装备', abX + abW * 0.5, abY + 11, 'bold 16px PingFang SC', '#FFFFFF');
                    ctx.hitRects.push({ id: hitId, x: bx, y: by, w: cardW, h: cardH + 6 });
                } else if (owned) {
                    drawRoundedRect(g, abX, abY, abW, abH, 20, '#2563EB', ink, 2.2);
                    drawAlpha(g, 0.22, () => drawRoundedRect(g, abX + 12, abY + 4, abW - 24, 10, 5, '#FFFFFF'));
                    drawCenteredText(g, '点击装备', abX + abW * 0.5, abY + 11, 'bold 16px PingFang SC', '#FFFFFF');
                    ctx.hitRects.push({ id: hitId, x: bx, y: by, w: cardW, h: cardH + 6 });
                } else if (ctx.adsEnabled && sk.adUnlockable && canAfford) {
                    // Dual-Path Choice: Left Coin Buy | Right Cumulative Video Unlock (`k/N`)!
                    const halfW = (abW - 8) * 0.5;
                    drawRoundedRect(g, abX, abY, halfW, abH, 20, '#F59E0B', ink, 2.2);
                    drawGoldCoinIcon(g, abX + 24, abY + 20, 8.5);
                    drawCenteredText(g, `${sk.costCoins}`, abX + halfW * 0.5 + 10, abY + 11, 'bold 15px PingFang SC', '#FFFFFF');
                    ctx.hitRects.push({ id: hitId, x: abX - 4, y: abY - 4, w: halfW + 6, h: abH + 8 });

                    const rx2 = abX + halfW + 8;
                    drawRoundedRect(g, rx2, abY, halfW, abH, 20, '#7C3AED', ink, 2.2);
                    drawVideoPlayIcon(g, rx2 + 27, abY + 20, 0.82);
                    drawCenteredText(g, `${adProg}/${adReq}`, rx2 + halfW * 0.5 + 12, abY + 11, 'bold 15px PingFang SC', '#FFFFFF');
                    ctx.hitRects.push({ id: `btn_cord_skin_ad_${sk.id}`, x: rx2 - 2, y: abY - 4, w: halfW + 6, h: abH + 8 });
                } else if (ctx.adsEnabled && sk.adUnlockable) {
                    // Cumulative Video Progress Bar Pill
                    drawRoundedRect(g, abX, abY, abW, abH, 20, '#4C1D95', ink, 2.2);
                    if (adProg > 0) {
                        const fillW = Math.max(26, (adProg / adReq) * abW);
                        drawRoundedRect(g, abX, abY, fillW, abH, 20, '#8B5CF6');
                    }
                    drawVideoPlayIcon(g, abX + 24, abY + 20, 0.85);
                    const vLabel = isTrialing
                        ? `试玩中 · 再看 (${adProg}/${adReq})`
                        : `看视频解锁 (${adProg}/${adReq})`;
                    drawCenteredText(g, vLabel, abX + abW * 0.5 + 12, abY + 11, 'bold 14px PingFang SC', '#FFFFFF');
                    ctx.hitRects.push({ id: `btn_cord_skin_ad_${sk.id}`, x: bx, y: by, w: cardW, h: cardH + 6 });
                } else if (canAfford) {
                    drawRoundedRect(g, abX, abY, abW, abH, 20, '#F59E0B', ink, 2.2);
                    drawAlpha(g, 0.22, () => drawRoundedRect(g, abX + 12, abY + 4, abW - 24, 10, 5, '#FFFFFF'));
                    drawGoldCoinIcon(g, abX + 58, abY + 20, 9.5);
                    drawCenteredText(g, `${sk.costCoins} 解锁`, abX + abW * 0.5 + 12, abY + 11, 'bold 16px PingFang SC', '#FFFFFF');
                    ctx.hitRects.push({ id: hitId, x: bx, y: by, w: cardW, h: cardH + 6 });
                } else {
                    drawRoundedRect(g, abX, abY, abW, abH, 20, '#E2E8F0', '#CBD5E1', 2);
                    drawGoldCoinIcon(g, abX + 56, abY + 20, 9.5);
                    drawCenteredText(g, `${sk.costCoins} 金币`, abX + abW * 0.5 + 12, abY + 11, 'bold 15px PingFang SC', '#475569');
                    ctx.hitRects.push({ id: hitId, x: bx, y: by, w: cardW, h: cardH + 6 });
                }
            }
            return;
        }

        if (ctx.drawerTab === 'badges') {
            // Career Summary 4-Stat Strip
            const stY = cy + 96;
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
                drawRoundedRect(g, sx, stY, stW, stH, 18, '#F8FAFC', '#CBD5E1', 2);
                drawCenteredText(g, stats[i].val, sx + stW * 0.5, stY + 13, 'bold 26px PingFang SC', stats[i].col);
                drawCenteredText(g, stats[i].label, sx + stW * 0.5, stY + 46, 'bold 14px PingFang SC', '#64748B');
            }

            // 2x4 Master Sticker Badge Grid
            const cardW = 282;
            const cardH = 118;
            const startY = cy + 194;
            for (let i = 0; i < ACHIEVEMENTS.length; i++) {
                const a = ACHIEVEMENTS[i];
                const col = i % 2;
                const row = Math.floor(i / 2);
                const bx = cx + 26 + col * (cardW + 20);
                const by = startY + row * (cardH + 16);
                const unlocked = ctx.unlockedBadges.has(a.id);

                drawRoundedRect(
                    g,
                    bx,
                    by,
                    cardW,
                    cardH,
                    22,
                    unlocked ? '#FFFDF5' : '#F1F5F9',
                    unlocked ? a.color : '#CBD5E1',
                    unlocked ? 2.8 : 2.0
                );
                g.drawCircle(bx + 44, by + 59, 28, unlocked ? a.color : '#CBD5E1', ink, unlocked ? 2.4 : 1.6);
                drawCenteredText(g, unlocked ? a.icon : '🔒', bx + 44, by + 46, 'bold 24px PingFang SC', '#FFFFFF');

                g.fillText(a.titleZh, bx + 84, by + 32, 'bold 20px PingFang SC', unlocked ? ink : '#64748B', 'left');
                g.fillText(a.descZh, bx + 84, by + 64, 'bold 15px PingFang SC', unlocked ? '#475569' : '#94A3B8', 'left');
                if (unlocked) {
                    drawRoundedRect(g, bx + cardW - 50, by + 12, 38, 22, 11, '#10B981');
                    drawCenteredText(g, '✓', bx + cardW - 31, by + 15, 'bold 14px PingFang SC', '#FFFFFF');
                }
            }
            return;
        }

        // Tab 3: Big-Tier Milestone Quick-Jump Grid
        drawCenteredText(
            g,
            `当前最高解锁：第 ${ctx.bestLevel} 关（点击已解锁大阶随时畅玩！）`,
            DESIGN_W * 0.5,
            cy + 102,
            'bold 17px PingFang SC',
            '#475569'
        );

        const cardW = 282;
        const cardH = 132;
        const startY = cy + 148;
        for (let i = 0; i < TIER_MILESTONES.length; i++) {
            const m = TIER_MILESTONES[i];
            const col = i % 2;
            const row = Math.floor(i / 2);
            const bx = cx + 26 + col * (cardW + 20);
            const by = startY + row * (cardH + 18);
            const unlocked = m.level <= ctx.bestLevel;
            const hitId = `btn_jump_lv_${m.level}`;
            const pOff = ctx.pressId === hitId ? 3 : 0;

            drawRoundedRect(
                g,
                bx,
                by + 5,
                cardW,
                cardH,
                24,
                unlocked ? '#CBD5E1' : '#E2E8F0',
                unlocked ? ink : '#CBD5E1',
                2.4
            );
            drawRoundedRect(
                g,
                bx,
                by + pOff,
                cardW,
                cardH,
                24,
                unlocked ? '#FFFFFF' : '#F1F5F9',
                unlocked ? m.accent : '#CBD5E1',
                unlocked ? 2.8 : 2.0
            );
            drawRoundedRect(g, bx + 16, by + 16 + pOff, 76, 30, 15, unlocked ? m.accent : '#94A3B8');
            drawCenteredText(g, m.tagZh, bx + 54, by + 22 + pOff, 'bold 16px PingFang SC', '#FFFFFF');

            g.fillText(
                m.titleZh,
                bx + 104,
                by + 20 + pOff,
                'bold 20px PingFang SC',
                unlocked ? ink : '#94A3B8',
                'left'
            );
            g.fillText(
                unlocked ? m.subZh : `🔒 通第 ${m.level - 1} 关解锁`,
                bx + 18,
                by + 68 + pOff,
                'bold 16px PingFang SC',
                unlocked ? '#475569' : '#94A3B8',
                'left'
            );
            if (unlocked) {
                drawCenteredText(g, '▶ 点击直达', bx + cardW - 58, by + 96 + pOff, 'bold 14px PingFang SC', m.accent);
                ctx.hitRects.push({ id: hitId, x: bx, y: by, w: cardW, h: cardH + 6 });
            }
        }
    }

    /** Commercial 7-Day Offline Daily Check-In Modal (3 + 3 + Wide Day-7 Grand Prize!) */
    private _drawCheckInModal(g: Laya.Graphics, ctx: RenderContextState, theme: ThemePalette): void {
        const ink = theme.ink;
        drawAlpha(g, 0.58, () => g.drawRect(0, 0, DESIGN_W, DESIGN_H, '#0F172A'));

        const cw = 610;
        const ch = 706;
        const cx = (DESIGN_W - cw) * 0.5;
        const cy = 280;

        drawArchitecturalPanel(g, cx, cy, cw, ch, 36, theme.panelTop, '#B45309', ink);
        drawWingedBanner(g, DESIGN_W * 0.5, cy - 32, 346, 64, '#F59E0B', '#B45309', ink);
        drawGiftBoxIcon(g, DESIGN_W * 0.5 - 108, cy, 1.0);
        drawShadowText(g, '七日签到好礼', DESIGN_W * 0.5 + 14, cy - 14, 'bold 28px PingFang SC', '#FFFFFF', '#78350F', 0.45, 2);

        const clX = cx + cw - 42;
        const clY = cy + 38;
        g.drawCircle(clX, clY + 3, 21, '#DC2626', ink, 2.4);
        g.drawCircle(clX, clY, 21, '#FEE2E2', '#EF4444', 2.4);
        drawCenteredText(g, '✕', clX, clY - 11, 'bold 20px PingFang SC', '#B91C1C');
        ctx.hitRects.push({ id: 'btn_close_checkin', x: clX - 28, y: clY - 28, w: 56, h: 56 });

        drawCenteredText(g, '100% 离线日历累计 · 第 6/7 天送限定发烧线材！', DESIGN_W * 0.5, cy + 52, 'bold 17px PingFang SC', '#64748B');

        const nextIdx = ctx.checkInCount >= 7 ? 0 : ctx.checkInCount;
        // Days 1..6 (3x2 grid)
        const cardW = 174;
        const cardH = 140;
        for (let i = 0; i < 6; i++) {
            const rw = DAILY_CHECKIN_REWARDS[i];
            const col = i % 3;
            const row = Math.floor(i / 3);
            const bx = cx + 28 + col * (cardW + 16);
            const by = cy + 92 + row * (cardH + 16);
            const claimed = i < ctx.checkInCount;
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
                drawCheckBadgeIcon(g, bx + cardW * 0.5, by + 68, 21);
            } else if (rw.icon === '🪙') {
                drawGoldCoinIcon(g, bx + cardW * 0.5, by + 68, 20);
            } else {
                drawCenteredText(g, rw.icon, bx + cardW * 0.5, by + 50, 'bold 34px PingFang SC', ink);
            }
            drawCenteredText(g, rw.labelZh, bx + cardW * 0.5, by + 102, 'bold 16px PingFang SC', claimed ? '#047857' : ink);
        }

        // Day 7 Wide Legendary Banner Card with Live Animated Rainbow Cord Preview!
        const d7 = DAILY_CHECKIN_REWARDS[6];
        const d7Y = cy + 404;
        const d7Claimed = ctx.checkInCount >= 7;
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
        g.fillText('极光流光限定线材 + 200 金币', cx + 204, d7Y + 34, 'bold 21px PingFang SC', '#92400E', 'left');
        g.fillText('全息幻彩动态高光 · 永久收藏装备', cx + 204, d7Y + 68, 'bold 15px PingFang SC', '#64748B', 'left');

        // Bottom Claim CTA: Optional High-Value 2× Double Check-In + Quiet 1× Standard Claim!
        const bw = 424;
        const bh = 68;
        const bx = (DESIGN_W - bw) * 0.5;
        const by = cy + 544;
        if (ctx.canCheckInToday) {
            const pDbl = ctx.pressId === 'btn_claim_checkin_double' ? 4 : 0;
            drawCommercialCTA(g, bx, by, bw, bh, 34, '#F59E0B', '#B45309', ink, pDbl, ctx.time, true);
            if (ctx.adsEnabled) {
                drawVideoPlayIcon(g, bx + 54, by + 34 + pDbl, 1.15);
                drawShadowText(g, '看视频双倍领今日签到礼', DESIGN_W * 0.5 + 16, by + 20 + pDbl, 'bold 23px PingFang SC', '#FFFFFF', '#78350F', 0.45, 2);
            } else {
                drawShadowText(g, '✨ 双倍领取今日签到礼', DESIGN_W * 0.5, by + 20 + pDbl, 'bold 23px PingFang SC', '#FFFFFF', '#78350F', 0.45, 2);
            }
            ctx.hitRects.push({ id: 'btn_claim_checkin_double', x: bx, y: by, w: bw, h: bh + 8 });

            const s2W = 244;
            const s2H = 44;
            const s2X = (DESIGN_W - s2W) * 0.5;
            const s2Y = cy + 634;
            const pStd = ctx.pressId === 'btn_claim_checkin' ? 3 : 0;
            drawRoundedRect(g, s2X, s2Y + pStd, s2W, s2H, 22, '#E2E8F0', '#CBD5E1', 2);
            drawCenteredText(g, '普通领取（1×）', DESIGN_W * 0.5, s2Y + 12 + pStd, 'bold 18px PingFang SC', '#475569');
            ctx.hitRects.push({ id: 'btn_claim_checkin', x: s2X, y: s2Y, w: s2W, h: s2H + 6 });
        } else {
            drawRoundedRect(g, bx, by + 24, bw, bh, 34, '#E2E8F0', '#CBD5E1', 2.4);
            drawCenteredText(g, '✓ 今日已签到，明天继续', DESIGN_W * 0.5, by + 44, 'bold 23px PingFang SC', '#64748B');
        }
        void d7;
    }

    /** Compact In-Game Pause / Settings Sheet (Independent SFX / Music / Haptics + Return to Lobby!) */
    private _drawSettingsModal(g: Laya.Graphics, ctx: RenderContextState, theme: ThemePalette): void {
        const ink = theme.ink;
        drawAlpha(g, 0.56, () => g.drawRect(0, 0, DESIGN_W, DESIGN_H, '#0F172A'));

        const cw = 560;
        const ch = 576;
        const cx = (DESIGN_W - cw) * 0.5;
        const cy = 356;

        drawArchitecturalPanel(g, cx, cy, cw, ch, 36, theme.panelTop, theme.panelLip, ink);
        drawWingedBanner(g, DESIGN_W * 0.5, cy - 30, 286, 60, '#2563EB', '#1D4ED8', ink);
        drawGearIcon(g, DESIGN_W * 0.5 - 78, cy, 11, '#E0F2FE', '#0F172A');
        drawShadowText(g, '游戏设置', DESIGN_W * 0.5 + 16, cy - 14, 'bold 27px PingFang SC', '#FFFFFF', '#1E3A8A', 0.45, 2);

        // 3 Independent Tactile 3D Pill Switch Rows
        const toggles = [
            { id: 'btn_toggle_sfx', label: '物理拟声与音效', sub: '拔插 / 弹绳 / 机械触感', on: ctx.sfxEnabled },
            { id: 'btn_toggle_music', label: '通电多轨编曲音乐', sub: '6 轨实时 EQ 律动合奏', on: ctx.musicEnabled },
            { id: 'btn_toggle_haptics', label: '拔插与连爆震动反馈', sub: '移动端微触觉马达', on: ctx.hapticsEnabled },
        ];
        for (let i = 0; i < toggles.length; i++) {
            const tg = toggles[i];
            const ry = cy + 60 + i * 74;
            drawRoundedRect(g, cx + 34, ry, cw - 68, 60, 20, '#F8FAFC', '#CBD5E1', 2.2);
            g.fillText(tg.label, cx + 54, ry + 11, 'bold 19px PingFang SC', ink, 'left');
            g.fillText(tg.sub, cx + 54, ry + 36, 'bold 12px PingFang SC', '#64748B', 'left');
            // Tactile 3D Glossy Pill Switch
            const swX = cx + cw - 126;
            const swY = ry + 12;
            drawRoundedRect(g, swX, swY, 74, 36, 18, tg.on ? '#10B981' : '#94A3B8', ink, 2.2);
            drawAlpha(g, 0.22, () => drawRoundedRect(g, swX + 6, swY + 4, 62, 11, 5.5, '#FFFFFF'));
            const thumbX = tg.on ? swX + 55 : swX + 19;
            g.drawCircle(thumbX, swY + 19, 13.5, '#CBD5E1');
            g.drawCircle(thumbX, swY + 18, 13.5, '#FFFFFF', ink, 2.2);
            g.drawCircle(thumbX - 3, swY + 14, 3.5, '#FFFFFF');
            ctx.hitRects.push({ id: tg.id, x: cx + 34, y: ry, w: cw - 68, h: 60 });
        }

        // Quick Cord Workshop Shortcut + Current Coin Readout
        const shopY = cy + 294;
        drawRoundedRect(g, cx + 34, shopY, cw - 68, 58, 20, '#FFFBEB', '#F59E0B', 2.2);
        drawGoldCoinIcon(g, cx + 66, shopY + 29, 12);
        g.fillText(`${ctx.coins} 金币 · 线材工坊 (${ctx.ownedCordSkins.size}/${CORD_SKINS.length})`, cx + 88, shopY + 18, 'bold 19px PingFang SC', '#92400E', 'left');
        drawRoundedRect(g, cx + cw - 134, shopY + 11, 86, 36, 18, '#F59E0B', ink, 2);
        drawCenteredText(g, '去换肤', cx + cw - 91, shopY + 20, 'bold 16px PingFang SC', '#FFFFFF');
        ctx.hitRects.push({ id: 'btn_settings_workshop', x: cx + 34, y: shopY, w: cw - 68, h: 58 });

        // Primary CTA: Resume
        const bw = 380;
        const bh = 74;
        const bx = (DESIGN_W - bw) * 0.5;
        const by = cy + 382;
        const pOff = ctx.pressId === 'btn_close_settings' ? 4 : 0;
        drawCommercialCTA(g, bx, by, bw, bh, 37, '#10B981', '#047857', ink, pOff, ctx.time, true);
        drawShadowText(g, '▶  继续解绳', DESIGN_W * 0.5, by + 23 + pOff, 'bold 26px PingFang SC', '#FFFFFF', '#064E3B', 0.5, 2);
        ctx.hitRects.push({ id: 'btn_close_settings', x: bx, y: by, w: bw, h: bh + 8 });

        // Secondary Quiet CTA: Return to Title Lobby
        const b2Off = ctx.pressId === 'btn_back_title' ? 3 : 0;
        drawRoundedRect(g, DESIGN_W * 0.5 - 125, cy + 486 + b2Off, 250, 50, 25, '#E2E8F0', '#CBD5E1', 2);
        drawCenteredText(g, '🏠 返回主界面', DESIGN_W * 0.5, cy + 501 + b2Off, 'bold 19px PingFang SC', '#475569');
        ctx.hitRects.push({ id: 'btn_back_title', x: DESIGN_W * 0.5 - 125, y: cy + 486, w: 250, h: 54 });
    }

    /** Crisp Non-Blocking Top Achievement Unlock Toast (slides gently down without obstructing board!) */
    private _drawBadgeToast(g: Laya.Graphics, ctx: RenderContextState, theme: ThemePalette): void {
        const bt = ctx.badgeToast;
        if (!bt.active) return;
        const p = Math.min(1, bt.t / Math.max(0.01, bt.dur));
        const inEase = p < 0.16 ? easeOutBack(p / 0.16) : 1;
        const alpha = p < 0.8 ? 1 : Math.max(0, 1 - (p - 0.8) / 0.2);
        const bw = 592;
        const bh = 52;
        const bx = (DESIGN_W - bw) * 0.5;
        const by = LAYOUT.statusStripY - 2 + (1 - inEase) * -18;

        drawAlpha(g, alpha, () => {
            drawRoundedRect(g, bx, by + 4, bw, bh, 26, '#B45309', theme.ink, 3);
            drawRoundedRect(g, bx, by, bw, bh, 26, '#FFFBEB', '#F59E0B', 3);
            g.drawCircle(bx + 32, by + 26, 18, bt.color, theme.ink, 2.2);
            drawCenteredText(g, bt.icon, bx + 32, by + 17, 'bold 17px PingFang SC', '#FFFFFF');
            drawCenteredText(
                g,
                `🏅 成就解锁 · ${bt.titleZh}`,
                DESIGN_W * 0.5 + 10,
                by + 15,
                'bold 21px PingFang SC',
                theme.ink
            );
        });
    }

    private _drawResultModal(
        g: Laya.Graphics,
        model: UntangleModel,
        ctx: RenderContextState,
        theme: ThemePalette
    ): void {
        const ink = theme.ink;
        const isWin = model.status === 'won';
        const isDaily = model.isDailyMode;
        const pop = easeOutBack(Math.min(1, ctx.modalAlpha * 1.15));

        drawAlpha(g, Math.min(1, ctx.modalAlpha), () => {
            drawAlpha(g, 0.48, () => g.drawRect(0, 0, DESIGN_W, DESIGN_H, '#0F172A'));

            g.save();
            g.translate(DESIGN_W * 0.5, DESIGN_H * 0.5);
            g.scale(0.86 + 0.14 * pop, 0.86 + 0.14 * pop);

            const cw = 588;
            const showDoubleBtn = isWin && !ctx.victoryDoubleClaimed && ctx.lastVictoryCoins > 0;
            const ch = isWin ? (isDaily ? (showDoubleBtn ? 640 : 526) : showDoubleBtn ? 672 : 556) : 510;
            const x = -cw * 0.5;
            const y = -ch * 0.5;

            const rimCol = isWin ? (isDaily ? '#B45309' : '#047857') : '#B91C1C';
            drawArchitecturalPanel(g, x, y, cw, ch, 36, theme.panelTop, rimCol, ink);

            const ribW = isDaily && isWin ? 372 : 324;
            const ribFill = isWin ? (isDaily ? '#F59E0B' : '#10B981') : '#EF4444';
            drawWingedBanner(g, 0, y - 34, ribW, 66, ribFill, rimCol, ink);
            const ribTitle = isWin ? (isDaily ? '今日一结通关！' : '丝滑解开！') : '步数用完啦！';
            drawShadowText(g, ribTitle, 0, y - 16, 'bold 29px PingFang SC', '#FFFFFF', '#0F172A', 0.45, 2.5);

            // Subtle Win Streak flame pill on top-right of Victory card when >= 2 consecutive wins!
            if (isWin && !isDaily && ctx.winStreak >= 2) {
                drawRoundedRect(g, x + cw - 126, y + 14, 106, 30, 15, '#FEF3C7', '#F59E0B', 2.2);
                drawCenteredText(g, `🔥 ${ctx.winStreak} 连胜`, x + cw - 73, y + 21, 'bold 15px PingFang SC', '#B45309');
            }

            if (isWin) {
                const stars = model.getStarsEarned();
                // Radiant rotating golden sunburst aura behind Victory stars!
                if (stars >= 2) {
                    const rayCx = 0;
                    const rayCy = y + 102;
                    drawAlpha(g, 0.14, () => {
                        for (let ri = 0; ri < 10; ri++) {
                            const a0 = ctx.time * 0.45 + (ri * Math.PI * 2) / 10;
                            const a1 = a0 + 0.14;
                            g.drawPoly(
                                rayCx,
                                rayCy,
                                [0, 0, Math.cos(a0) * 110, Math.sin(a0) * 72, Math.cos(a1) * 110, Math.sin(a1) * 72],
                                '#FACC15'
                            );
                        }
                    });
                }
                for (let s = 0; s < 3; s++) {
                    const sx = (s - 1) * 86;
                    const sy = y + 106 + (s === 1 ? -10 : 6);
                    const sr = s === 1 ? 38 : 30;
                    const earned = s < stars;
                    // Draw subtle empty star socket first, then spring-pop earned stars sequentially!
                    drawStarPolygon(g, sx, sy, sr, '#E2E8F0', ink, 3.0);
                    if (earned) {
                        const localT = (ctx.victoryRevealSec - s * ROPE_FEEL.STAR_STAGGER_SEC) / 0.24;
                        if (localT > 0) {
                            const starSc = localT >= 1 ? 1 : easeOutBack(localT);
                            if (localT < 0.9) {
                                drawAlpha(g, (1 - localT) * 0.55, () => {
                                    g.drawCircle(sx, sy, sr * (1.1 + localT * 0.75), undefined, '#FACC15', 4.5);
                                });
                            }
                            drawStarPolygon(g, sx, sy, Math.max(2, sr * starSc), '#F59E0B', ink, 3.2);
                            drawStarPolygon(g, sx, sy - 1.5, Math.max(1.5, sr * starSc * 0.72), '#FEF08A');
                        }
                    }
                }

                if (isDaily) {
                    const rank = stars === 3 ? '🏆 神级调音师' : stars === 2 ? '🎧 金牌解绳师' : '✨ 稳健通关';
                    const fullDate = formatDailyDateFull(model.dailyDateKey ?? ctx.dailyDateKey);
                    drawCenteredText(g, `${fullDate} · ${rank}`, 0, y + 178, 'bold 23px PingFang SC', '#B45309');

                    // Offline Daily Knot Record Card (clean shareable summary layout!)
                    drawRoundedRect(g, x + 44, y + 220, cw - 88, 92, 22, '#FFFBEB', '#F59E0B', 2.4);
                    const bestMoves = ctx.dailyBestMoves !== null ? Math.min(ctx.dailyBestMoves, model.movesUsed) : model.movesUsed;
                    drawCenteredText(
                        g,
                        `本局 ${model.movesUsed} 步 · 最高连爆 ×${Math.max(1, model.maxCascadeCombo)}`,
                        0,
                        y + 239,
                        'bold 21px PingFang SC',
                        ink
                    );
                    drawCenteredText(
                        g,
                        `今日最佳纪录：${bestMoves} 步 · 获得 +${ctx.lastVictoryCoins * Math.max(1, ctx.victoryMultiplier)} 金币`,
                        0,
                        y + 274,
                        'bold 17px PingFang SC',
                        '#64748B'
                    );

                    let curBtnY = y + 332;
                    if (showDoubleBtn) {
                        const dw = 410;
                        const dh = 54;
                        drawVictoryMultiplierGauge(g, curBtnY + 12, dw - 14, ctx.victoryGaugePos, ctx.victoryGaugeMult, ink);
                        curBtnY += 52;
                        const dOff = ctx.pressId === 'btn_double_coins' ? 3 : 0;
                        drawRoundedRect(g, -dw * 0.5, curBtnY + 5, dw, dh, 27, '#B45309', ink, 3);
                        drawRoundedRect(g, -dw * 0.5, curBtnY + dOff, dw, dh, 27, '#F59E0B', ink, 3);
                        const totalMultCoins = ctx.lastVictoryCoins * ctx.victoryGaugeMult;
                        const dblLabel = ctx.adsEnabled
                            ? `🎬 看视频 ${ctx.victoryGaugeMult}× 领 ${totalMultCoins} 金币`
                            : `✨ 免费 ${ctx.victoryGaugeMult}× 领 ${totalMultCoins} 金币`;
                        drawCenteredText(g, dblLabel, 0, curBtnY + 16 + dOff, 'bold 20px PingFang SC', '#FFFFFF');
                        ctx.hitRects.push({
                            id: 'btn_double_coins',
                            x: DESIGN_W * 0.5 - dw * 0.5,
                            y: DESIGN_H * 0.5 + curBtnY,
                            w: dw,
                            h: dh + 6,
                        });
                        curBtnY += 72;
                    }

                    const bw = 410;
                    const bh = 76;
                    const pOff = ctx.pressId === 'btn_exit_daily' ? 4 : 0;
                    drawCommercialCTA(g, -bw * 0.5, curBtnY, bw, bh, 38, '#10B981', '#047857', ink, pOff, ctx.time, true);
                    drawCenteredText(
                        g,
                        `▶ 返回无限闯关 (第 ${ctx.bestLevel} 关)`,
                        0,
                        curBtnY + 24 + pOff,
                        'bold 25px PingFang SC',
                        '#FFFFFF'
                    );

                    const secY = curBtnY + 96;
                    const p2Off = ctx.pressId === 'btn_retry' ? 3 : 0;
                    drawRoundedRect(g, -135, secY + p2Off, 270, 46, 23, '#E2E8F0', '#CBD5E1', 2);
                    drawCenteredText(g, '↻ 再刷更少步数', 0, secY + 13 + p2Off, 'bold 19px PingFang SC', '#475569');
                    g.restore();

                    ctx.hitRects.push({
                        id: 'btn_exit_daily',
                        x: DESIGN_W * 0.5 - bw * 0.5,
                        y: DESIGN_H * 0.5 + curBtnY,
                        w: bw,
                        h: bh + 8,
                    });
                    ctx.hitRects.push({
                        id: 'btn_retry',
                        x: DESIGN_W * 0.5 - 135,
                        y: DESIGN_H * 0.5 + secY,
                        w: 270,
                        h: 50,
                    });
                } else {
                    const sub =
                        model.maxCascadeCombo >= 2
                            ? `最高连环弹走 ×${model.maxCascadeCombo} · 太解压了！`
                            : `干净利落解开全部 ${model.totalRopes} 组耳机线！`;
                    drawCenteredText(g, sub, 0, y + 174, 'bold 22px PingFang SC', '#334155');

                    const shownCoins = ctx.lastVictoryCoins * Math.max(1, ctx.victoryMultiplier);
                    drawRoundedRect(g, x + 48, y + 214, cw - 96, 54, 18, '#F1F5F9', '#CBD5E1', 2);
                    drawCenteredText(
                        g,
                        `用时 ${model.movesUsed} 步（≤${model.parMoves}三星）· +${shownCoins} 金币`,
                        0,
                        y + 232,
                        'bold 19px PingFang SC',
                        ink
                    );

                    // Clean Big-Tier & Real-Life Scene Unlock Progress Strip ("just one more level!" momentum!)
                    const tierMax = model.config.tier === 0 ? 4 : 5;
                    const stepDone = Math.min(tierMax, model.config.subStep);
                    const nextTierInfo = getNextTierPreview(model.config.tier);
                    const pBoxY = y + 280;
                    drawRoundedRect(g, x + 48, pBoxY, cw - 96, 60, 18, '#EEF6FF', '#93C5FD', 2);
                    const tierHead =
                        stepDone >= tierMax
                            ? `🎉 已突破大阶！下关解锁：${nextTierInfo.nameZh}（${nextTierInfo.sceneZh}）`
                            : `大阶进度 ${stepDone}/${tierMax} · 冲刺解锁 ${nextTierInfo.nameZh}（${nextTierInfo.sceneZh}）`;
                    drawCenteredText(g, tierHead, 0, pBoxY + 10, 'bold 14px PingFang SC', '#1D4ED8');
                    const barW = cw - 148;
                    const barX = -barW * 0.5;
                    const barY = pBoxY + 36;
                    drawRoundedRect(g, barX, barY, barW, 12, 6, '#DBEAFE', '#93C5FD', 1.4);
                    const fillRatio = Math.max(0.08, stepDone / tierMax);
                    drawRoundedRect(
                        g,
                        barX,
                        barY,
                        barW * fillRatio,
                        12,
                        6,
                        stepDone >= tierMax ? '#F59E0B' : '#2563EB'
                    );

                    let btnY = y + 360;
                    if (showDoubleBtn) {
                        const dw = 400;
                        const dh = 54;
                        drawVictoryMultiplierGauge(g, btnY + 12, dw - 14, ctx.victoryGaugePos, ctx.victoryGaugeMult, ink);
                        btnY += 52;
                        const dOff = ctx.pressId === 'btn_double_coins' ? 3 : 0;
                        drawCommercialCTA(g, -dw * 0.5, btnY, dw, dh, 27, '#F59E0B', '#B45309', ink, dOff, ctx.time, false);
                        const totalMultCoins = ctx.lastVictoryCoins * ctx.victoryGaugeMult;
                        if (ctx.adsEnabled) {
                            drawVideoPlayIcon(g, -dw * 0.5 + 52, btnY + 27 + dOff, 1.05);
                            drawShadowText(
                                g,
                                `看视频 ${ctx.victoryGaugeMult}× 领 ${totalMultCoins} 金币`,
                                14,
                                btnY + 16 + dOff,
                                'bold 20px PingFang SC',
                                '#FFFFFF',
                                '#78350F',
                                0.45,
                                1.8
                            );
                        } else {
                            drawShadowText(
                                g,
                                `✨ 免费 ${ctx.victoryGaugeMult}× 领 ${totalMultCoins} 金币`,
                                0,
                                btnY + 16 + dOff,
                                'bold 20px PingFang SC',
                                '#FFFFFF',
                                '#78350F',
                                0.45,
                                1.8
                            );
                        }
                        ctx.hitRects.push({
                            id: 'btn_double_coins',
                            x: DESIGN_W * 0.5 - dw * 0.5,
                            y: DESIGN_H * 0.5 + btnY,
                            w: dw,
                            h: dh + 6,
                        });
                        btnY += 72;
                    }

                    const bw = 400;
                    const bh = 76;
                    const pOff = ctx.pressId === 'btn_next' ? 4 : 0;
                    drawCommercialCTA(g, -bw * 0.5, btnY, bw, bh, 38, '#10B981', '#047857', ink, pOff, ctx.time, true);
                    drawCenteredText(
                        g,
                        `▶ 挑战第 ${model.config.level + 1} 关`,
                        0,
                        btnY + 23 + pOff,
                        'bold 28px PingFang SC',
                        '#FFFFFF'
                    );

                    const secY = btnY + 96;
                    const trialDef = ctx.trialCordSkin ? CORD_SKINS.find((s) => s.id === ctx.trialCordSkin) ?? null : null;
                    if (trialDef) {
                        // Post-Trial High-Conversion Upsell: 1-tap jump into Workshop right after winning with a trial cord!
                        const p2Off = ctx.pressId === 'btn_retry' ? 3 : 0;
                        drawRoundedRect(g, -214, secY + p2Off, 174, 46, 23, '#E2E8F0', '#CBD5E1', 2);
                        drawCenteredText(g, '重玩本关', -127, secY + 13 + p2Off, 'bold 18px PingFang SC', '#475569');

                        const p3Off = ctx.pressId === 'btn_victory_workshop' ? 3 : 0;
                        drawRoundedRect(g, -24, secY + p3Off, 238, 46, 23, '#EDE9FE', '#7C3AED', 2.4);
                        drawCenteredText(
                            g,
                            `🎨 收藏「${trialDef.nameZh}」`,
                            95,
                            secY + 13 + p3Off,
                            'bold 17px PingFang SC',
                            '#6D28D9'
                        );
                        g.restore();

                        ctx.hitRects.push({
                            id: 'btn_next',
                            x: DESIGN_W * 0.5 - bw * 0.5,
                            y: DESIGN_H * 0.5 + btnY,
                            w: bw,
                            h: bh + 8,
                        });
                        ctx.hitRects.push({
                            id: 'btn_retry',
                            x: DESIGN_W * 0.5 - 214,
                            y: DESIGN_H * 0.5 + secY,
                            w: 174,
                            h: 50,
                        });
                        ctx.hitRects.push({
                            id: 'btn_victory_workshop',
                            x: DESIGN_W * 0.5 - 24,
                            y: DESIGN_H * 0.5 + secY,
                            w: 238,
                            h: 50,
                        });
                    } else if (!ctx.dailyDoneToday) {
                        const p2Off = ctx.pressId === 'btn_retry' ? 3 : 0;
                        drawRoundedRect(g, -214, secY + p2Off, 198, 46, 23, '#E2E8F0', '#CBD5E1', 2);
                        drawCenteredText(g, '重玩本关', -115, secY + 13 + p2Off, 'bold 18px PingFang SC', '#475569');

                        const p3Off = ctx.pressId === 'btn_daily' ? 3 : 0;
                        drawRoundedRect(g, 16, secY + p3Off, 198, 46, 23, '#FEF3C7', '#F59E0B', 2.2);
                        drawCenteredText(g, '📅 今日一结', 115, secY + 13 + p3Off, 'bold 18px PingFang SC', '#B45309');
                        g.restore();

                        ctx.hitRects.push({
                            id: 'btn_next',
                            x: DESIGN_W * 0.5 - bw * 0.5,
                            y: DESIGN_H * 0.5 + btnY,
                            w: bw,
                            h: bh + 8,
                        });
                        ctx.hitRects.push({
                            id: 'btn_retry',
                            x: DESIGN_W * 0.5 - 214,
                            y: DESIGN_H * 0.5 + secY,
                            w: 198,
                            h: 50,
                        });
                        ctx.hitRects.push({
                            id: 'btn_daily',
                            x: DESIGN_W * 0.5 + 16,
                            y: DESIGN_H * 0.5 + secY,
                            w: 198,
                            h: 50,
                        });
                    } else {
                        const p2Off = ctx.pressId === 'btn_retry' ? 3 : 0;
                        drawRoundedRect(g, -110, secY + p2Off, 220, 46, 23, '#E2E8F0', '#CBD5E1', 2);
                        drawCenteredText(g, '重玩本关', 0, secY + 13 + p2Off, 'bold 19px PingFang SC', '#475569');
                        g.restore();

                        ctx.hitRects.push({
                            id: 'btn_next',
                            x: DESIGN_W * 0.5 - bw * 0.5,
                            y: DESIGN_H * 0.5 + btnY,
                            w: bw,
                            h: bh + 8,
                        });
                        ctx.hitRects.push({
                            id: 'btn_retry',
                            x: DESIGN_W * 0.5 - 110,
                            y: DESIGN_H * 0.5 + secY,
                            w: 220,
                            h: 50,
                        });
                    }
                }
            } else {
                const remRopes = model.getActiveRopeCount();
                const remCross = model.crossings.length;
                const unsat = model.getUnsatisfiedJackCount();
                const hasStreakAtRisk = ctx.streakAtRisk >= 2;
                const almostWon = remRopes <= 2 || (remCross <= 1 && unsat <= 1);

                if (hasStreakAtRisk) {
                    drawRoundedRect(g, x + cw - 154, y + 36, 134, 30, 15, '#FEF3C7', '#F59E0B', 2.2);
                    drawCenteredText(
                        g,
                        `🔥 ${ctx.streakAtRisk}连胜待救`,
                        x + cw - 87,
                        y + 43,
                        'bold 14px PingFang SC',
                        '#B45309'
                    );
                }

                const headline = almostWon
                    ? '🔥 只差最后临门一脚！'
                    : remCross > 0
                      ? `仅剩 ${remCross} 处交叉！`
                      : `仅差 ${unsat} 根归位⚡！`;
                drawCenteredText(g, headline, 0, y + 88, 'bold 33px PingFang SC', '#EF4444');
                drawRoundedRect(g, x + 44, y + 146, cw - 88, 76, 22, '#FEF2F2', '#FCA5A5', 2.4);
                const subLine1 = hasStreakAtRisk
                    ? `还差 ${remRopes} 组线！立即复活保住 ${ctx.streakAtRisk} 连胜`
                    : `还差 ${remRopes} 组耳机线就能彻底解开啦！`;
                drawCenteredText(g, subLine1, 0, y + 162, 'bold 21px PingFang SC', '#B91C1C');
                drawCenteredText(g, '🎁 复活附赠 +1 次免费智能提示，直接指路！', 0, y + 193, 'bold 15px PingFang SC', '#991B1B');

                const canRev = model.canRevive();
                const bw = 432;
                const bh = 80;
                const worldTop = DESIGN_H * 0.5 + y;

                if (canRev) {
                    const pOff = ctx.pressId === 'btn_revive' ? 4 : 0;
                    drawCommercialCTA(g, -bw * 0.5, y + 264, bw, bh, 40, '#F59E0B', '#B45309', ink, pOff, ctx.time, true);
                    if (ctx.adsEnabled) {
                        drawVideoPlayIcon(g, -bw * 0.5 + 48, y + 304 + pOff, 1.15);
                        const revText = hasStreakAtRisk
                            ? `保${ctx.streakAtRisk}连胜 · +5步+1提示`
                            : '看视频 +5步 · 送1次提示';
                        drawShadowText(g, revText, 16, y + 291 + pOff, 'bold 24px PingFang SC', '#FFFFFF', '#78350F', 0.5, 2);
                    } else {
                        const revText = hasStreakAtRisk
                            ? `✨ 保${ctx.streakAtRisk}连胜 · +5步+1提示`
                            : '✨ +5步继续 · 送1次提示';
                        drawShadowText(g, revText, 0, y + 291 + pOff, 'bold 24px PingFang SC', '#FFFFFF', '#78350F', 0.5, 2);
                    }

                    const p2Off = ctx.pressId === 'btn_retry' ? 3 : 0;
                    drawRoundedRect(g, -135, y + 382 + p2Off, 270, 52, 26, '#E2E8F0', '#CBD5E1', 2.2);
                    drawCenteredText(
                        g,
                        hasStreakAtRisk ? '放弃连胜 · 重来本关' : '重新开始本关',
                        0,
                        y + 397 + p2Off,
                        'bold 18px PingFang SC',
                        '#475569'
                    );
                    g.restore();

                    ctx.hitRects.push({ id: 'btn_revive', x: DESIGN_W * 0.5 - bw * 0.5, y: worldTop + 264, w: bw, h: bh + 8 });
                    ctx.hitRects.push({ id: 'btn_retry', x: DESIGN_W * 0.5 - 130, y: worldTop + 382, w: 260, h: 56 });
                } else {
                    const pOff = ctx.pressId === 'btn_retry' ? 4 : 0;
                    drawCommercialCTA(g, -bw * 0.5, y + 292, bw, bh, 40, '#10B981', '#047857', ink, pOff, ctx.time, true);
                    drawCenteredText(g, '↻ 再来一局', 0, y + 318 + pOff, 'bold 28px PingFang SC', '#FFFFFF');
                    g.restore();

                    ctx.hitRects.push({ id: 'btn_retry', x: DESIGN_W * 0.5 - bw * 0.5, y: worldTop + 292, w: bw, h: bh + 8 });
                }
            }
        });
    }
}
