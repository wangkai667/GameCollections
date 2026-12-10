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
    DESIGN_H,
    DESIGN_W,
    formatDailyDateFull,
    formatDailyDateShort,
    LAYOUT,
    ROPE_COLOR_MAP,
    ROPE_FEEL,
    RopeColorId,
    SKIN_PREF_LABELS,
    SkinPreference,
    SkinThemeId,
    THEME_PALETTES,
    ThemePalette,
    UNTANGLE_AD_CONFIG,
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
    muted: boolean;
    showTitle: boolean;
    titleAlpha: number;
    modalAlpha: number;
    /** Smooth 0..1 level pop-in settle progress */
    levelPop: number;
    bestLevel: number;
    pressId: string | null;
    /** Live 6-stem multi-track EQ visualizer levels (0..1) */
    eqLevels: readonly number[];
    stemMask: readonly boolean[];
    stemColors: readonly (RopeColorId | null)[];
    /** Offline Daily Knot status */
    dailyDateKey: string;
    dailyDoneToday: boolean;
    dailyBestMoves: number | null;
    particles: readonly ParticleVfx[];
    floatBubbles: readonly FloatBubbleVfx[];
    ripples: readonly SocketRippleVfx[];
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

// ============================================================================
// Main 2.5D Soft-Body Audio Patchbay Renderer
// ============================================================================

export class UntangleRenderer {
    private _bgBuiltForSkin: SkinThemeId | null = null;
    private readonly _bgSprite: Laya.Sprite;
    private readonly _boardSprite: Laya.Sprite;
    private readonly _ropeSprite: Laya.Sprite;
    private readonly _uiSprite: Laya.Sprite;
    /** Pre-allocated scratch list avoiding per-frame filter allocations */
    private readonly _visibleRopes: RopeEntity[] = [];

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
        this._drawRopes(rg, model, ctx, theme);
        this._drawCoupledRings(rg, model, ctx, theme);
        this._drawCrossingSparks(rg, model, ctx, theme);
        if (model.status === 'playing' && !ctx.showTitle && !model.activeHint) {
            this._drawWaitingJackGuides(rg, model, ctx, theme);
        }
        if (model.drag && model.drag.hoverSocket !== null && model.drag.hoverClearCount >= 1) {
            this._drawHoverClearBadge(rg, model, ctx, theme);
        }
        if (model.activeHint && model.status === 'playing' && !ctx.showTitle && !model.drag) {
            this._drawHintArc(rg, model, ctx, theme);
        }
        this._drawParticles(rg, ctx, theme);

        // 3. Clean Minimal HUD, Mechanic Debut Tip, 3-Button Dock & Modals
        const ug = this._uiSprite.graphics;
        ug.clear();
        this._drawTopBar(ug, model, ctx, theme);
        this._drawStatusStrip(ug, model, ctx, theme);
        this._drawBottomDock(ug, model, ctx, theme);

        if (model.snipMode && model.status === 'playing' && !ctx.showTitle) {
            this._drawSnipBanner(ug, ctx, theme);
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

        if (ctx.showTitle && ctx.titleAlpha > 0.01) {
            this._drawTitleOverlay(ug, model, ctx, theme);
        } else if (model.status !== 'playing' && ctx.modalAlpha > 0.01) {
            this._drawResultModal(ug, model, ctx, theme);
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
        } else if (theme.id === 'djdeck') {
            // Matte black-gold DJ turntable vinyl sheen rings + live beat-reactive side VU LED strips!
            drawAlpha(g, 0.24, () => {
                for (let r = 80; r <= 290; r += 26) {
                    g.drawCircle(cx, cy, r, undefined, '#334155', 1.4);
                }
                g.drawCircle(cx, cy, 296, undefined, '#D97706', 2.0);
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

    /** Shows crisp dashed physical max-reach boundary while dragging a Coiled Short Cable! */
    private _drawShortCordReachRing(g: Laya.Graphics, model: UntangleModel, ctx: RenderContextState): void {
        const d = model.drag;
        if (!d || !d.stretchAnchor || d.stretchMax === null) return;
        const col = d.overstretched ? '#EF4444' : '#3B82F6';
        const alpha = d.overstretched ? 0.65 + 0.25 * Math.sin(ctx.time * 18) : 0.42;
        drawAlpha(g, alpha, () => {
            drawDashedCircle(g, d.stretchAnchor!.x, d.stretchAnchor!.y, d.stretchMax!, col, 3.6, 40);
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
        const draggedRope = isDragging ? model.getRopeById(model.drag!.ropeId) : undefined;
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

            // Drag invitation / reachability / hover snap rings
            if (isDragging && isEmpty) {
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

        const text = d.hoverRingBreak
            ? `💍 束线双爆 ×${d.hoverClearCount}!`
            : d.hoverClearCount >= 2
              ? `🔥 连环弹走 ×${d.hoverClearCount}!`
              : '✨ 松手解开!';
        const bw = d.hoverClearCount >= 2 || d.hoverRingBreak ? 174 : 132;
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
            d.hoverClearCount >= 2 || d.hoverRingBreak ? '#FEF08A' : '#ECFDF5',
            d.hoverClearCount >= 2 || d.hoverRingBreak ? '#CA8A04' : '#10B981',
            2.6
        );
        drawCenteredText(g, text, bx + bw * 0.5, by + 9, 'bold 17px PingFang SC', theme.ink);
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
        const flat = this._buildLiftedFlat(nodes, rope.lift, isDragged ? model.drag!.end : null, overstretched, ctx.time);

        if (rope.maxStretch !== null) {
            // Dynamic Spring-Coiled Short Cable! Unwinds realistically as you stretch it toward maxStretch!
            const span = Math.hypot(
                flat[(n - 1) * 2] - flat[0],
                flat[(n - 1) * 2 + 1] - flat[1]
            );
            const stretchRatio = Math.min(1.08, span / Math.max(1, rope.maxStretch));
            const coiled = this._buildCoiledPolyline(flat, n, stretchRatio);
            this._render5PassTube(g, coiled, coiled.length / 2, rope, overstretched, ctx.time, theme, true);
        } else {
            this._render5PassTube(g, flat, n, rope, false, ctx.time, theme, false);
        }

        const isDraggingA = isDragged && model.drag!.end === 'A';
        const isDraggingB = isDragged && model.drag!.end === 'B';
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
            rope.pinnedA,
            isDraggingA ? rope.lift : 0,
            rope.squashA,
            rope.pinShakeA,
            isHintSrcA,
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
            rope.pinnedB,
            isDraggingB ? rope.lift : 0,
            rope.squashB,
            rope.pinShakeB,
            isHintSrcB,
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

        const flatA = this._buildLiftedFlat(rope.nodes, rope.lift, dragEnd === 'A' ? 'A' : null, false, ctx.time);
        const flatB = this._buildLiftedFlat(rope.branchB, rope.lift, dragEnd === 'B' ? 'B' : null, false, ctx.time);
        const flatC = this._buildLiftedFlat(rope.branchC, rope.lift, dragEnd === 'C' ? 'B' : null, false, ctx.time);

        this._render5PassTube(g, flatA, rope.nodes.length, rope, false, ctx.time, theme, false);
        this._render5PassTube(g, flatB, rope.branchB.length, rope, false, ctx.time, theme, false);
        this._render5PassTube(g, flatC, rope.branchC.length, rope, false, ctx.time, theme, false);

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
            rope.pinnedA,
            dragEnd === 'A' ? rope.lift : 0,
            rope.squashA,
            rope.pinShakeA,
            isHintSrcA,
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
            rope.pinnedB,
            dragEnd === 'B' ? rope.lift : 0,
            rope.squashB,
            rope.pinShakeB,
            isHintSrcB,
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
            rope.pinnedC,
            dragEnd === 'C' ? rope.lift : 0,
            rope.squashC,
            rope.pinShakeC,
            isHintSrcC,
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
        time: number
    ): number[] {
        const n = nodes.length;
        const flat: number[] = new Array(n * 2);
        const liftOffsetY = lift * ROPE_FEEL.DRAG_LIFT_OFFSET_Y;
        for (let i = 0; i < n; i++) {
            const t = i / Math.max(1, n - 1);
            const endBoost = dragEndBias === 'A' ? 1 - t : dragEndBias === 'B' ? t : 0.45;
            const vib = overstretched && i > 0 && i < n - 1 ? Math.sin(time * 55 + i * 2.1) * 2.2 : 0;
            flat[i * 2] = nodes[i].x + vib;
            flat[i * 2 + 1] = nodes[i].y + liftOffsetY * (0.28 + 0.72 * endBoost) + vib;
        }
        return flat;
    }

    /** Generates a tactile coiled spiral headphone wave along the Verlet spine that unwinds as stretched! */
    private _buildCoiledPolyline(flat: readonly number[], n: number, stretchRatio: number): number[] {
        const out: number[] = [];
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
        theme: (typeof THEME_PALETTES)['toy'],
        isCoiled: boolean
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
        this._strokeTube(g, flat, n, 0, 2, bodyW, overstretched ? '#B91C1C' : cDef.shade, isCoiled ? 2 : 1);

        // Pass 4: Vibrant Silicone Core + Braided Ribs
        const coreCol = isSnapping ? '#FFFFFF' : overstretched ? '#F87171' : cDef.base;
        this._strokeTube(g, flat, n, 0, -0.5, bodyW - 2.4, coreCol, isCoiled ? 2 : 1);
        if (!isSnapping && !isCoiled) {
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

        // Pass 5: Glossy Top Specular Tube Highlight
        drawAlpha(g, isSnapping ? 0.95 : 0.7, () => {
            this._strokeTube(g, flat, n, -1.4, -3.5, hiW, isSnapping ? '#FFFFFF' : cDef.highlight, isCoiled ? 3 : 1);
        });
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
        const copy = flat.slice(0, n * 2);
        const r = width * 0.5;
        g.drawLines(ox, oy, copy, color, width);
        for (let i = 0; i < n; i += jointStride) {
            g.drawCircle(copy[i * 2] + ox, copy[i * 2 + 1] + oy, r, color);
        }
        if ((n - 1) % jointStride !== 0) {
            g.drawCircle(copy[(n - 1) * 2] + ox, copy[(n - 1) * 2 + 1] + oy, r, color);
        }
    }

    /** Chunky 2.5D Toy Plug Head + Directional Strain-Relief Boot + Bolted Anchor Rattle! */
    private _drawPlugCap(
        g: Laya.Graphics,
        x: number,
        y: number,
        dirX: number,
        dirY: number,
        color: RopeColorId,
        pinned: boolean,
        lift: number,
        squash: number,
        pinShake: number,
        hintPulse: boolean,
        badge: '⚡' | 'L' | 'R' | 'Y' | 'coil' | null,
        poweredInJack: boolean,
        time: number,
        theme: (typeof THEME_PALETTES)['toy']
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

        // Golden 3.5mm audio pin peeks out underneath when lifted!
        if (lift > 0.18 && !pinned) {
            const pinLen = 18 * lift;
            drawRoundedRect(g, -5.5, r - 6, 11, pinLen + 8, 5, '#FBBF24', ink, 2.4);
            g.drawLine(-4.5, r + pinLen * 0.45, 4.5, r + pinLen * 0.45, ink, 2.2);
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
        theme: (typeof THEME_PALETTES)['toy']
    ): void {
        const y = LAYOUT.topBarY;
        const ink = theme.ink;
        const remMoves = model.getRemainingMoves();
        const lowMoves = remMoves <= 2 && model.status === 'playing';
        const lastMove = remMoves <= 1 && model.status === 'playing';

        drawRoundedRect(g, 22, y + 4, 304, 58, 29, theme.panelLip, ink, 2.8);
        drawRoundedRect(
            g,
            22,
            y,
            304,
            58,
            29,
            lastMove ? '#FEF2F2' : theme.panelTop,
            lastMove ? '#EF4444' : ink,
            lastMove ? 3.2 : 2.8
        );

        const isBoss = model.config.isBoss;
        const lvNum = model.config.level;
        const isDaily = model.isDailyMode;
        drawRoundedRect(g, 30, y + 8, 118, 42, 21, isDaily ? '#D97706' : isBoss ? '#D97706' : '#2563EB', ink, 2.4);
        const lvLabel = isDaily
            ? '← 今日结'
            : isBoss
              ? `🏆第${lvNum}关`
              : lvNum >= 100
                ? `第${lvNum}关`
                : `第 ${lvNum} 关`;
        const lvFont = isDaily || lvNum >= 100 || isBoss ? 'bold 18px PingFang SC' : 'bold 21px PingFang SC';
        drawCenteredText(g, lvLabel, 89, y + (isDaily || lvNum >= 100 || isBoss ? 19 : 18), lvFont, '#FFFFFF');
        if (isDaily && !ctx.showTitle) {
            ctx.hitRects.push({ id: 'btn_exit_daily', x: 26, y: y + 2, w: 126, h: 52 });
        }

        const moveCol = lowMoves ? '#EF4444' : '#0F172A';
        const pulseScale = lastMove ? 1 + 0.06 * Math.sin(ctx.time * 9) : 1;
        g.save();
        g.translate(230, y + 29);
        g.scale(pulseScale, pulseScale);
        drawCenteredText(g, `剩余 ${remMoves} 步`, 0, -11, 'bold 22px PingFang SC', moveCol);
        g.restore();

        const skinPressed = ctx.pressId === 'btn_skin' ? 2 : 0;
        drawRoundedRect(g, 334, y + 4, 64, 54, 27, theme.panelLip, ink, 2.5);
        drawRoundedRect(g, 334, y + skinPressed, 64, 54, 27, theme.panelTop, ink, 2.5);
        // Tiny theme-swatch indicator dot + concise 2-char label (自动/陶瓷/牛仔/原木/排插/打碟)
        g.drawCircle(366, y + 11 + skinPressed, 3.6, theme.accent);
        drawCenteredText(g, SKIN_PREF_LABELS[ctx.skinPref], 366, y + 20 + skinPressed, 'bold 17px PingFang SC', ink);
        ctx.hitRects.push({ id: 'btn_skin', x: 332, y: y - 4, w: 68, h: 64 });

        const rstPressed = ctx.pressId === 'btn_quick_restart' ? 2 : 0;
        g.drawCircle(431, y + 31, 25, theme.panelLip, ink, 2.5);
        g.drawCircle(431, y + 27 + rstPressed, 25, theme.panelTop, ink, 2.5);
        drawCenteredText(g, '↻', 431, y + 14 + rstPressed, 'bold 24px PingFang SC', ink);
        ctx.hitRects.push({ id: 'btn_quick_restart', x: 404, y: y - 4, w: 54, h: 64 });

        const mutePressed = ctx.pressId === 'btn_mute' ? 2 : 0;
        g.drawCircle(488, y + 31, 25, theme.panelLip, ink, 2.5);
        g.drawCircle(488, y + 27 + mutePressed, 25, ctx.muted ? '#E2E8F0' : theme.panelTop, ink, 2.5);
        this._drawSpeakerGlyph(g, 488, y + 27 + mutePressed, ctx.muted, ink);
        ctx.hitRects.push({ id: 'btn_mute', x: 461, y: y - 4, w: 56, h: 64 });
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

        // Live 6-Track Multi-Stem Mini EQ Visualizer pill tucked neatly on the left of the status strip!
        const eqX = x + 18;
        const eqBaseY = y + h - 13;
        const barCount = Math.min(6, Math.max(3, model.totalRopes));
        for (let b = 0; b < barCount; b++) {
            const active = ctx.stemMask[b] ?? false;
            const lv = ctx.eqLevels[b] ?? 0;
            const idleWave = active ? 0.25 + 0.2 * Math.sin(ctx.time * 8 + b * 1.1) : 0;
            const bh = active ? 6 + Math.min(1, lv * 0.85 + idleWave) * 16 : 5;
            const cId = ctx.stemColors[b];
            const barCol = active ? (cId ? ROPE_COLOR_MAP[cId].base : '#10B981') : '#CBD5E1';
            drawRoundedRect(g, eqX + b * 7, eqBaseY - bh, 5, bh, 2.5, barCol);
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
        theme: (typeof THEME_PALETTES)['toy']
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

    private _drawBottomDock(
        g: Laya.Graphics,
        model: UntangleModel,
        ctx: RenderContextState,
        theme: (typeof THEME_PALETTES)['toy']
    ): void {
        const ink = theme.ink;
        const cy = LAYOUT.dockY + 46;
        const r = 42;
        const defs = [
            {
                id: 'btn_undo',
                label: '撤销一步',
                accent: '#10B981',
                lip: '#047857',
                badge: '∞',
                enabled: model.canUndo(),
                active: false,
                icon: 'undo' as const,
            },
            {
                id: 'btn_hint',
                label: '智能提示',
                accent: '#3B82F6',
                lip: '#1D4ED8',
                badge: `${model.helpersRemaining.hint}`,
                enabled: model.helpersRemaining.hint > 0 && model.status === 'playing' && !model.activeHint,
                active: model.activeHint !== null,
                icon: 'hint' as const,
            },
            {
                id: 'btn_snip',
                label: '剪断一根',
                accent: '#F59E0B',
                lip: '#B45309',
                badge: `${model.helpersRemaining.snip}`,
                enabled: model.helpersRemaining.snip > 0 && model.status === 'playing',
                active: model.snipMode,
                icon: 'snip' as const,
            },
        ];

        const xs = [185, 375, 565];
        for (let i = 0; i < defs.length; i++) {
            const d = defs[i];
            const cx = xs[i];
            const pressed = ctx.pressId === d.id ? 4 : 0;
            const fill = !d.enabled && !d.active ? '#CBD5E1' : d.active ? '#FEF08A' : d.accent;
            const lip = !d.enabled && !d.active ? '#94A3B8' : d.active ? '#CA8A04' : d.lip;

            if (d.active) {
                const pulse = 0.55 + 0.35 * Math.sin(ctx.time * 8);
                drawAlpha(g, pulse, () => g.drawCircle(cx, cy, r + 9, '#F59E0B'));
            }

            drawAlpha(g, 0.16, () => g.drawCircle(cx, cy + 10, r, '#0F172A'));
            g.drawCircle(cx, cy + 5, r, lip, ink, 3);
            g.drawCircle(cx, cy + pressed, r, fill, ink, 3);
            if (d.enabled || d.active) {
                drawAlpha(g, 0.34, () => g.drawCircle(cx - 11, cy - 16 + pressed, 12, '#FFFFFF'));
            }

            const fg = d.active ? ink : '#FFFFFF';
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

            g.drawCircle(cx + 29, cy - 29 + pressed, 14.5, '#FFFFFF', ink, 2.4);
            drawCenteredText(g, d.badge, cx + 29, cy - 38 + pressed, 'bold 16px PingFang SC', ink);

            if (UNTANGLE_AD_CONFIG.enabled && d.icon !== 'undo' && d.enabled) {
                drawRoundedRect(g, cx - 22, cy - 52 + pressed, 44, 18, 9, '#18181B');
                drawCenteredText(g, 'AD', cx, cy - 50 + pressed, 'bold 11px PingFang SC', '#FDE047');
            }

            drawCenteredText(
                g,
                d.label,
                cx,
                cy + r + 15,
                'bold 18px PingFang SC',
                d.enabled || d.active ? theme.dockText : '#94A3B8'
            );
            ctx.hitRects.push({ id: d.id, x: cx - 60, y: cy - 48, w: 120, h: 118 });
        }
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
            drawAlpha(g, 0.48, () => g.drawRect(0, 0, DESIGN_W, DESIGN_H, '#0F172A'));

            const cw = 606;
            const ch = 642;
            const cx = (DESIGN_W - cw) * 0.5;
            const cy = 310;

            drawRoundedRect(g, cx, cy + 10, cw, ch, 38, theme.panelLip, ink, 4);
            drawRoundedRect(g, cx, cy, cw, ch, 38, theme.panelTop, ink, 4);
            drawRoundedRect(g, cx + 6, cy + 6, cw - 12, 198, 32, '#EEF6FF');

            const cy0 = cy + 76;
            const drawCrestCord = (x0: number, y0: number, x1: number, y1: number, col: RopeColorId) => {
                const cd = ROPE_COLOR_MAP[col];
                g.drawLine(x0, y0, x1, y1, ink, 22);
                g.drawLine(x0, y0, x1, y1, cd.base, 15);
                g.drawLine(x0, y0 - 2.5, x1, y1 - 2.5, cd.highlight, 4);
                g.drawCircle(x0, y0, 15, cd.capTop, ink, 2.8);
                g.drawCircle(x1, y1, 15, cd.capTop, ink, 2.8);
            };
            drawCrestCord(cx + 128, cy0 + 22, cx + 478, cy0 - 16, 'cobalt');
            drawCrestCord(cx + 148, cy0 - 22, cx + 458, cy0 + 24, 'coral');
            drawCrestCord(cx + 212, cy0 + 30, cx + 394, cy0 - 26, 'sun');

            drawCenteredText(g, '解开耳机线', DESIGN_W * 0.5, cy + 132, 'bold 54px PingFang SC', ink);
            drawCenteredText(g, '物理软绳 · DJ 旋盘 · 通电多轨编曲', DESIGN_W * 0.5, cy + 220, 'bold 21px PingFang SC', '#64748B');

            const chips = [
                { icon: '🔄', txt: 'DJ 旋转内盘 · 轻点旋钮一键旋开乱麻', col: '#2563EB' },
                { icon: '🎵', txt: '通电多轨编曲 · 声道色孔点亮实时 EQ 律动', col: '#F43F5E' },
                { icon: '🎒', txt: '五大实景盘面 · 牛仔裤兜 / 排插 / 打碟台', col: '#F59E0B' },
            ];
            for (let i = 0; i < chips.length; i++) {
                const ry = cy + 266 + i * 52;
                drawRoundedRect(g, cx + 44, ry, cw - 88, 42, 21, '#F1F5F9', '#CBD5E1', 2);
                g.drawCircle(cx + 70, ry + 21, 15, chips[i].col, ink, 2);
                drawCenteredText(g, chips[i].icon, cx + 70, ry + 12, 'bold 14px PingFang SC', '#FFFFFF');
                g.fillText(chips[i].txt, cx + 96, ry + 11, 'bold 18px PingFang SC', '#334155', 'left');
            }

            // Primary CTA: Start / Continue Infinite Staircase
            const bw = 410;
            const bh = 78;
            const bx = (DESIGN_W - bw) * 0.5;
            const by = cy + 442;
            const pOff = ctx.pressId === 'btn_start' ? 4 : 0;
            drawRoundedRect(g, bx, by + 7, bw, bh, 39, '#047857', ink, 3.6);
            drawRoundedRect(g, bx, by + pOff, bw, bh, 39, '#10B981', ink, 3.6);
            drawAlpha(g, 0.34, () => drawRoundedRect(g, bx + 22, by + 10 + pOff, bw - 44, 14, 7, '#FFFFFF'));
            const startLabel = ctx.bestLevel > 1 ? `▶ 继续第 ${Math.max(1, model.config.level)} 关` : '▶ 马上动手解绳';
            drawCenteredText(g, startLabel, DESIGN_W * 0.5, by + 24 + pOff, 'bold 28px PingFang SC', '#FFFFFF');
            ctx.hitRects.push({ id: 'btn_start', x: bx, y: by, w: bw, h: bh + 8 });

            // Secondary CTA: 100% Offline Deterministic Daily Master Knot (📅 今日一结)
            const dw = 410;
            const dh = 64;
            const dx = (DESIGN_W - dw) * 0.5;
            const dy = cy + 542;
            const dOff = ctx.pressId === 'btn_daily' ? 3 : 0;
            const dFill = ctx.dailyDoneToday ? '#FEF3C7' : '#F59E0B';
            const dLip = ctx.dailyDoneToday ? '#D97706' : '#B45309';
            const dFg = ctx.dailyDoneToday ? '#92400E' : '#FFFFFF';
            drawRoundedRect(g, dx, dy + 6, dw, dh, 32, dLip, ink, 3.2);
            drawRoundedRect(g, dx, dy + dOff, dw, dh, 32, dFill, ink, 3.2);
            const shortDate = formatDailyDateShort(ctx.dailyDateKey);
            const dailyLabel =
                ctx.dailyDoneToday && ctx.dailyBestMoves !== null
                    ? `📅 今日一结 (${shortDate}) ✓ 最佳 ${ctx.dailyBestMoves} 步`
                    : `📅 今日一结 · ${shortDate} 限定大师局`;
            drawCenteredText(g, dailyLabel, DESIGN_W * 0.5, dy + 20 + dOff, 'bold 21px PingFang SC', dFg);
            ctx.hitRects.push({ id: 'btn_daily', x: dx, y: dy, w: dw, h: dh + 8 });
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

            const cw = 584;
            const ch = isWin ? (isDaily ? 526 : 504) : 510;
            const x = -cw * 0.5;
            const y = -ch * 0.5;

            const rimCol = isWin ? (isDaily ? '#B45309' : '#047857') : '#B91C1C';
            drawRoundedRect(g, x, y + 10, cw, ch, 36, rimCol, ink, 4);
            drawRoundedRect(g, x, y, cw, ch, 36, theme.panelTop, ink, 4);

            const ribW = isDaily && isWin ? 356 : 300;
            drawRoundedRect(
                g,
                -ribW * 0.5,
                y - 32,
                ribW,
                64,
                32,
                isWin ? (isDaily ? '#F59E0B' : '#10B981') : '#EF4444',
                ink,
                3.6
            );
            const ribTitle = isWin ? (isDaily ? '📅 今日一结通关！' : '丝滑解开！') : '步数用完啦！';
            drawCenteredText(g, ribTitle, 0, y - 14, 'bold 28px PingFang SC', '#FFFFFF');

            if (isWin) {
                const stars = model.getStarsEarned();
                for (let s = 0; s < 3; s++) {
                    const sx = (s - 1) * 86;
                    const sy = y + 106 + (s === 1 ? -10 : 6);
                    const sr = s === 1 ? 38 : 30;
                    drawStarPolygon(g, sx, sy, sr, s < stars ? '#FACC15' : '#E2E8F0', ink, 3.2);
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
                        `今日最佳纪录：${bestMoves} 步（三星标准 ≤ ${model.parMoves} 步）`,
                        0,
                        y + 274,
                        'bold 17px PingFang SC',
                        '#64748B'
                    );

                    const bw = 410;
                    const bh = 78;
                    const pOff = ctx.pressId === 'btn_exit_daily' ? 4 : 0;
                    drawRoundedRect(g, -bw * 0.5, y + 344 + 6, bw, bh, 39, '#047857', ink, 3.4);
                    drawRoundedRect(g, -bw * 0.5, y + 344 + pOff, bw, bh, 39, '#10B981', ink, 3.4);
                    drawCenteredText(
                        g,
                        `▶ 返回无限闯关 (第 ${ctx.bestLevel} 关)`,
                        0,
                        y + 368 + pOff,
                        'bold 25px PingFang SC',
                        '#FFFFFF'
                    );

                    const p2Off = ctx.pressId === 'btn_retry' ? 3 : 0;
                    drawRoundedRect(g, -135, y + 444 + p2Off, 270, 48, 24, '#E2E8F0', '#CBD5E1', 2);
                    drawCenteredText(g, '↻ 再刷更少步数', 0, y + 458 + p2Off, 'bold 19px PingFang SC', '#475569');
                    g.restore();

                    const worldTop = DESIGN_H * 0.5 + y;
                    ctx.hitRects.push({
                        id: 'btn_exit_daily',
                        x: DESIGN_W * 0.5 - bw * 0.5,
                        y: worldTop + 344,
                        w: bw,
                        h: bh + 8,
                    });
                    ctx.hitRects.push({
                        id: 'btn_retry',
                        x: DESIGN_W * 0.5 - 135,
                        y: worldTop + 444,
                        w: 270,
                        h: 52,
                    });
                } else {
                    const sub =
                        model.maxCascadeCombo >= 2
                            ? `最高连环弹走 ×${model.maxCascadeCombo} · 太解压了！`
                            : `干净利落解开全部 ${model.totalRopes} 组耳机线！`;
                    drawCenteredText(g, sub, 0, y + 186, 'bold 22px PingFang SC', '#334155');

                    drawRoundedRect(g, x + 52, y + 234, cw - 104, 62, 20, '#F1F5F9', '#CBD5E1', 2);
                    drawCenteredText(
                        g,
                        `用时 ${model.movesUsed} 步（三星标准 ≤ ${model.parMoves} 步）`,
                        0,
                        y + 255,
                        'bold 20px PingFang SC',
                        ink
                    );

                    const bw = 390;
                    const bh = 78;
                    const pOff = ctx.pressId === 'btn_next' ? 4 : 0;
                    drawRoundedRect(g, -bw * 0.5, y + 328 + 6, bw, bh, 39, '#047857', ink, 3.4);
                    drawRoundedRect(g, -bw * 0.5, y + 328 + pOff, bw, bh, 39, '#10B981', ink, 3.4);
                    drawCenteredText(
                        g,
                        `▶ 挑战第 ${model.config.level + 1} 关`,
                        0,
                        y + 352 + pOff,
                        'bold 28px PingFang SC',
                        '#FFFFFF'
                    );

                    const worldTop = DESIGN_H * 0.5 + y;
                    if (!ctx.dailyDoneToday) {
                        const p2Off = ctx.pressId === 'btn_retry' ? 3 : 0;
                        drawRoundedRect(g, -214, y + 428 + p2Off, 198, 46, 23, '#E2E8F0', '#CBD5E1', 2);
                        drawCenteredText(g, '重玩本关', -115, y + 441 + p2Off, 'bold 18px PingFang SC', '#475569');

                        const p3Off = ctx.pressId === 'btn_daily' ? 3 : 0;
                        drawRoundedRect(g, 16, y + 428 + p3Off, 198, 46, 23, '#FEF3C7', '#F59E0B', 2.2);
                        drawCenteredText(g, '📅 今日一结', 115, y + 441 + p3Off, 'bold 18px PingFang SC', '#B45309');
                        g.restore();

                        ctx.hitRects.push({
                            id: 'btn_next',
                            x: DESIGN_W * 0.5 - bw * 0.5,
                            y: worldTop + 328,
                            w: bw,
                            h: bh + 8,
                        });
                        ctx.hitRects.push({
                            id: 'btn_retry',
                            x: DESIGN_W * 0.5 - 214,
                            y: worldTop + 428,
                            w: 198,
                            h: 50,
                        });
                        ctx.hitRects.push({
                            id: 'btn_daily',
                            x: DESIGN_W * 0.5 + 16,
                            y: worldTop + 428,
                            w: 198,
                            h: 50,
                        });
                    } else {
                        const p2Off = ctx.pressId === 'btn_retry' ? 3 : 0;
                        drawRoundedRect(g, -110, y + 428 + p2Off, 220, 46, 23, '#E2E8F0', '#CBD5E1', 2);
                        drawCenteredText(g, '重玩本关', 0, y + 441 + p2Off, 'bold 19px PingFang SC', '#475569');
                        g.restore();

                        ctx.hitRects.push({
                            id: 'btn_next',
                            x: DESIGN_W * 0.5 - bw * 0.5,
                            y: worldTop + 328,
                            w: bw,
                            h: bh + 8,
                        });
                        ctx.hitRects.push({
                            id: 'btn_retry',
                            x: DESIGN_W * 0.5 - 110,
                            y: worldTop + 428,
                            w: 220,
                            h: 50,
                        });
                    }
                }
            } else {
                const remRopes = model.getActiveRopeCount();
                const remCross = model.crossings.length;
                const unsat = model.getUnsatisfiedJackCount();
                const headline = remCross > 0 ? `仅剩 ${remCross} 处交叉！` : `仅差 ${unsat} 根归位⚡！`;
                drawCenteredText(g, headline, 0, y + 92, 'bold 34px PingFang SC', '#EF4444');
                drawRoundedRect(g, x + 52, y + 152, cw - 104, 68, 22, '#FEF2F2', '#FCA5A5', 2.4);
                drawCenteredText(
                    g,
                    `还差 ${remRopes} 组耳机线就能彻底解开啦！`,
                    0,
                    y + 175,
                    'bold 23px PingFang SC',
                    '#B91C1C'
                );

                const canRev = model.canRevive();
                const bw = 410;
                const bh = 80;
                const worldTop = DESIGN_H * 0.5 + y;

                if (canRev) {
                    const pOff = ctx.pressId === 'btn_revive' ? 4 : 0;
                    drawRoundedRect(g, -bw * 0.5, y + 266 + 6, bw, bh, 40, '#B45309', ink, 3.4);
                    drawRoundedRect(g, -bw * 0.5, y + 266 + pOff, bw, bh, 40, '#F59E0B', ink, 3.4);
                    const revText = UNTANGLE_AD_CONFIG.enabled ? '▶ 看视频 +5 步继续解绳' : '✨ +5 步继续解开';
                    drawCenteredText(g, revText, 0, y + 292 + pOff, 'bold 26px PingFang SC', '#FFFFFF');

                    const p2Off = ctx.pressId === 'btn_retry' ? 3 : 0;
                    drawRoundedRect(g, -130, y + 382 + p2Off, 260, 52, 26, '#E2E8F0', '#CBD5E1', 2.2);
                    drawCenteredText(g, '重新开始本关', 0, y + 397 + p2Off, 'bold 20px PingFang SC', '#475569');
                    g.restore();

                    ctx.hitRects.push({ id: 'btn_revive', x: DESIGN_W * 0.5 - bw * 0.5, y: worldTop + 266, w: bw, h: bh + 8 });
                    ctx.hitRects.push({ id: 'btn_retry', x: DESIGN_W * 0.5 - 130, y: worldTop + 382, w: 260, h: 56 });
                } else {
                    const pOff = ctx.pressId === 'btn_retry' ? 4 : 0;
                    drawRoundedRect(g, -bw * 0.5, y + 292 + 6, bw, bh, 40, '#047857', ink, 3.4);
                    drawRoundedRect(g, -bw * 0.5, y + 292 + pOff, bw, bh, 40, '#10B981', ink, 3.4);
                    drawCenteredText(g, '↻ 再来一局', 0, y + 318 + pOff, 'bold 28px PingFang SC', '#FFFFFF');
                    g.restore();

                    ctx.hitRects.push({ id: 'btn_retry', x: DESIGN_W * 0.5 - bw * 0.5, y: worldTop + 292, w: bw, h: bh + 8 });
                }
            }
        });
    }
}
