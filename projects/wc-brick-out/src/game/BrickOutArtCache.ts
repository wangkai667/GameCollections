/**
 * 《块块滑出去：Brick Out》 — Offscreen 2x-Retina Canvas2D Commercial Art & UI Baker (v2.9 Cozy Sunlit Edition).
 * Pre-bakes with true sRGB WebGL2D fidelity (`sRGB = true, premultiplyAlpha = true`):
 * - Seamless 2x-Retina Connected Polyomino 3D LEGO-Studded & Artisan Toy Block Sprites
 * - Cozy Sunlit Handcrafted Hero Title Logo (`块块滑出去`)
 * - 4-Layer Architectural Multi-Stop Gradient Panels & Glossy Dome 3D Tactile Buttons
 * - 15 Bespoke 2x-Retina 3D Sculpted Game UI Icons (100% Zero System Emojis!)
 * - 10-Facet Beveled 3D Victory Stars, Milled Gold Star-Coins, Skeleton Keys, Forged Padlocks & Caution Pillars
 */

import { BRICK_PALETTE, BrickColor, BrickDir, DESIGN_H, DESIGN_W, GridCoord } from './BrickOutConfig';
import {
    BRICK_FINISHES,
    BrickFinishId,
    WORKSHOP_THEME_MAP,
    WORKSHOP_THEMES,
    WorkshopThemeId,
} from './BrickOutMeta';

export type UiIconKind =
    | 'flame'
    | 'audio_on'
    | 'audio_off'
    | 'calendar'
    | 'gift'
    | 'chest'
    | 'bolt'
    | 'workshop'
    | 'codex'
    | 'quests'
    | 'hint'
    | 'hammer'
    | 'sweep'
    | 'undo'
    | 'home'
    | 'play'
    | 'video'
    | 'crown'
    | 'settings'
    | 'music'
    | 'vibrate'
    | 'quality'
    | 'trophy'
    | 'steps'
    | 'cube'
    | 'lock'
    | 'ice';

/**
 * Resolves the bundled SIL-OFL Heavy Rounded Casual Display Font (`BrickOutSerif`, Noto Sans SC Black 900)
 * across both Web (`@font-face`) and WeChat Mini-Game (`wx.loadFont`).
 */
export function resolveBrickSerifFont(): string {
    const wxFont =
        typeof globalThis !== 'undefined'
            ? (globalThis as { __BRICK_OUT_FONT_SERIF__?: string }).__BRICK_OUT_FONT_SERIF__
            : undefined;
    if (wxFont) return `"${wxFont}", "BrickOutSerif", "PingFang SC", "Microsoft YaHei", sans-serif`;
    return '"BrickOutSerif", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
}

/**
 * Resolves the bundled SIL-OFL Chunky Rounded Game Numeral Font (`BrickOutCinzel`, Fredoka Bold 700)
 * with seamless fallback into `BrickOutSerif` for symbols/punctuation.
 */
export function resolveBrickNumFont(): string {
    const wxNum =
        typeof globalThis !== 'undefined'
            ? (globalThis as { __BRICK_OUT_FONT_NUM__?: string }).__BRICK_OUT_FONT_NUM__
            : undefined;
    if (wxNum) return `"${wxNum}", ${resolveBrickSerifFont()}`;
    return `"BrickOutCinzel", "Fredoka", "Arial Rounded MT Bold", ${resolveBrickSerifFont()}`;
}

/** Auto-routes pure numeric/Latin horology strings to `BrickOutCinzel` and CJK strings to `BrickOutSerif`. */
export function resolveBrickFontFor(text: string): string {
    const hasCjk = /[\u3400-\u9FFF\uF900-\uFAFF]/.test(text);
    const hasLatinOrDigit = /[0-9A-Za-z]/.test(text);
    if (!hasCjk && hasLatinOrDigit) {
        return resolveBrickNumFont();
    }
    return resolveBrickSerifFont();
}

function bakeCanvasToLayaTexture(
    width: number,
    height: number,
    paint: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): Laya.Texture | null {
    if (typeof document === 'undefined' || typeof Laya === 'undefined' || !Laya.Texture2D) {
        return null;
    }
    try {
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(2, Math.round(width));
        canvas.height = Math.max(2, Math.round(height));
        const ctx = canvas.getContext('2d');
        if (!ctx) return null;
        paint(ctx, canvas.width, canvas.height);

        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imgData.data;
        for (let i = 0; i < data.length; i += 4) {
            const a = data[i + 3];
            if (a < 255) {
                data[i] = ((data[i] * a + 127) / 255) | 0;
                data[i + 1] = ((data[i + 1] * a + 127) / 255) | 0;
                data[i + 2] = ((data[i + 2] * a + 127) / 255) | 0;
            }
        }

        // CRITICAL LayaAir 3.4 WebGL 2D Color Pipeline:
        // Pass sRGB = true (6th arg) AND premultiplyAlpha = true (7th arg) so Laya sets
        // gammaCorrection = 2.2 (GAMMATEXTURE) matching stage GAMMASPACE -> exact 1:1 sRGB identity!
        const tex2d = new Laya.Texture2D(
            canvas.width,
            canvas.height,
            Laya.TextureFormat.R8G8B8A8,
            false,
            false,
            true,
            true
        );
        tex2d.setPixelsData(data, false, false);
        tex2d.wrapModeU = Laya.WrapMode.Clamp;
        tex2d.wrapModeV = Laya.WrapMode.Clamp;
        tex2d.filterMode = Laya.FilterMode.Bilinear;
        return new Laya.Texture(tex2d);
    } catch {
        return null;
    }
}

function roundRectPath2D(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
): void {
    const rr = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
}

function chamferPath2D(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    c: number
): void {
    const ch = Math.max(0, Math.min(c, w * 0.25, h * 0.25));
    ctx.beginPath();
    ctx.moveTo(x + ch, y);
    ctx.lineTo(x + w - ch, y);
    ctx.lineTo(x + w, y + ch);
    ctx.lineTo(x + w, y + h - ch);
    ctx.lineTo(x + w - ch, y + h);
    ctx.lineTo(x + ch, y + h);
    ctx.lineTo(x, y + h - ch);
    ctx.lineTo(x, y + ch);
    ctx.closePath();
}

/** Appends a selective-radius rounded rectangle subpath WITHOUT resetting the active path (for seamless union fills!) */
function appendSelectiveRoundRectSubpath(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    rTL: number,
    rTR: number,
    rBR: number,
    rBL: number
): void {
    ctx.moveTo(x + rTL, y);
    ctx.lineTo(x + w - rTR, y);
    if (rTR > 0) ctx.arcTo(x + w, y, x + w, y + rTR, rTR);
    else ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + h - rBR);
    if (rBR > 0) ctx.arcTo(x + w, y + h, x + w - rBR, y + h, rBR);
    else ctx.lineTo(x + w, y + h);
    ctx.lineTo(x + rBL, y + h);
    if (rBL > 0) ctx.arcTo(x, y + h, x, y + h - rBL, rBL);
    else ctx.lineTo(x, y + h);
    ctx.lineTo(x, y + rTL);
    if (rTL > 0) ctx.arcTo(x, y, x + rTL, y, rTL);
    else ctx.lineTo(x, y);
    ctx.closePath();
}

/** Draws a rounded rectangle with selective per-corner radii [topLeft, topRight, bottomRight, bottomLeft] */
function selectiveRoundRectPath2D(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    rTL: number,
    rTR: number,
    rBR: number,
    rBL: number
): void {
    ctx.beginPath();
    appendSelectiveRoundRectSubpath(ctx, x, y, w, h, rTL, rTR, rBR, rBL);
}

export interface BakedPolyominoSprite {
    tex: Laya.Texture;
    minR: number;
    minC: number;
    spanW: number;
    spanH: number;
    padBottom: number;
}

export interface BakedDisplayLabel {
    tex: Laya.Texture;
    w: number;
    h: number;
}

export type ParticleSpriteKind = 'spark' | 'streak' | 'shard';
export type RobotFaceExpr = 'happy' | 'blink' | 'wink' | 'curious' | 'excited';

export class BrickOutArtCache {
    private readonly _backdrops = new Map<WorkshopThemeId, Laya.Texture>();
    private readonly _chamferSurfaces = new Map<string, Laya.Texture>();
    private readonly _cushionCards = new Map<string, Laya.Texture>();
    private readonly _modalShells = new Map<string, Laya.Texture>();
    private readonly _ribbonBanners = new Map<string, Laya.Texture>();
    private readonly _sunkenSlots = new Map<string, Laya.Texture>();
    private readonly _shieldTexes = new Map<string, Laya.Texture>();
    private readonly _pedestalTexes = new Map<string, Laya.Texture>();
    private readonly _glossyButtons = new Map<string, Laya.Texture>();
    private readonly _displayLabels = new Map<string, BakedDisplayLabel>();
    private readonly _polySprites = new Map<string, BakedPolyominoSprite>();
    private readonly _uiIcons = new Map<UiIconKind, Laya.Texture>();
    private readonly _particleSprites = new Map<ParticleSpriteKind, Laya.Texture>();
    private readonly _toyBoardFrames = new Map<string, { tex: Laya.Texture; pad: number }>();
    private readonly _toyGateBumpers = new Map<string, Laya.Texture>();
    private readonly _toyCollectorTrays = new Map<string, { tex: Laya.Texture; pad: number; w: number; h: number }>();
    private readonly _toyMiniBricks = new Map<string, Laya.Texture>();
    private readonly _toyCircleButtons = new Map<number, { tex: Laya.Texture; pad: number }>();
    private readonly _robotFaces = new Map<RobotFaceExpr, Laya.Texture>();
    private _robotVisorGlassTex: Laya.Texture | null = null;
    private _heroLogoTex: Laya.Texture | null = null;
    private _wakeRibbonTex: Laya.Texture | null = null;
    private _softShadowTex: Laya.Texture | null = null;
    private _stonePillarTex: Laya.Texture | null = null;
    private _iceOverlayTex: Laya.Texture | null = null;
    private _keyBadgeTex: Laya.Texture | null = null;
    private _lockBadgeTex: Laya.Texture | null = null;
    private _coinTex: Laya.Texture | null = null;
    private _starGoldTex: Laya.Texture | null = null;
    private _starEmptyTex: Laya.Texture | null = null;

    private readonly _warmupTasks: Array<() => void> = [];
    private _warmupQueued = false;

    public enqueueWarmup(activeTheme: WorkshopThemeId): void {
        if (this._warmupQueued) return;
        this._warmupQueued = true;

        this.getBackdrop(activeTheme);
        this.getSoftShadow();
        this.getCoinIcon();
        this.getWakeRibbonTex();
        this.getParticleSprite('spark');
        this.getParticleSprite('streak');
        this.getParticleSprite('shard');

        const icons: UiIconKind[] = [
            'flame',
            'audio_on',
            'calendar',
            'gift',
            'chest',
            'bolt',
            'workshop',
            'codex',
            'quests',
            'hint',
            'hammer',
            'sweep',
            'undo',
            'play',
            'crown',
            'settings',
        ];
        for (const ic of icons) {
            this._warmupTasks.push(() => this.getUiIcon(ic));
        }

        this._warmupTasks.push(
            () => this.getStonePillar(),
            () => this.getIceOverlay(),
            () => this.getKeyBadge(),
            () => this.getLockBadge(),
            () => this.getStarIcon(true),
            () => this.getStarIcon(false)
        );
        for (const t of WORKSHOP_THEMES) {
            if (t.id !== activeTheme) {
                this._warmupTasks.push(() => this.getBackdrop(t.id));
            }
        }
    }

    public stepWarmup(): void {
        const job = this._warmupTasks.shift();
        if (job) job();
    }

    /** Clears all cached baked typography textures so late-loaded custom fonts re-bake immediately. */
    public invalidateFonts(): void {
        this._displayLabels.clear();
        this._heroLogoTex = null;
    }

    /**
     * 2x-Retina Top-Grossing IAA Casual 3D Sticker Typography (Royal Match / Color Block Jam grade!).
     * Chunky rounded outer stroke + tactile 3D bottom extrusion + glossy bright vertical face gradient.
     */
    public getDisplayLabelTex(
        text: string,
        fontSize: number,
        fillTop = '#FFFFFF',
        fillBot = '#FFF8D6',
        strokeHex = '#0D2663',
        extrudeHex = '#071742',
        strokeW = 4.2,
        extrudeY = 2.6
    ): BakedDisplayLabel | null {
        if (!text) return null;
        const qSize = Math.max(12, Math.round(fontSize * 2) / 2);
        const effStroke = Math.max(2.0, Math.min(9.0, strokeW));
        const effExt = Math.max(1.2, Math.min(6.0, extrudeY));
        const key = `v4_iaa|${text}|${qSize}|${fillTop}|${fillBot}|${strokeHex}|${extrudeHex}|${effStroke}|${effExt}`;
        const hit = this._displayLabels.get(key);
        if (hit) return hit;
        if (this._displayLabels.size > 200) {
            this._displayLabels.clear();
        }
        if (typeof document === 'undefined') return null;

        const fontFamily = resolveBrickFontFor(text);
        const font = `900 ${qSize}px ${fontFamily}`;
        const probe = document.createElement('canvas').getContext('2d');
        if (!probe) return null;
        probe.font = font;
        const measuredW = Math.ceil(probe.measureText(text).width);

        const padX = Math.ceil(effStroke + 8);
        const padY = Math.ceil(effStroke * 0.6 + effExt + 6);
        const logicalW = Math.max(20, measuredW + padX * 2);
        const logicalH = Math.max(20, Math.ceil(qSize * 1.24) + padY * 2);
        const scale = 2;

        const tex = bakeCanvasToLayaTexture(logicalW * scale, logicalH * scale, (ctx) => {
            ctx.scale(scale, scale);
            ctx.font = font;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.lineJoin = 'round';
            ctx.lineCap = 'round';
            ctx.miterLimit = 2;

            const cx = logicalW * 0.5;
            const cy = logicalH * 0.5 - effExt * 0.45;

            // 1. Soft ambient drop shadow beneath extrusion
            ctx.save();
            ctx.shadowColor = 'rgba(5, 16, 48, 0.48)';
            ctx.shadowBlur = qSize >= 28 ? 6 : 3.5;
            ctx.shadowOffsetY = effExt + 1.5;
            ctx.lineWidth = effStroke;
            ctx.strokeStyle = extrudeHex;
            ctx.strokeText(text, cx, cy + effExt);
            ctx.restore();

            // 2. Solid 3D bottom extrusion layers (crisp tactile casual-game depth!)
            const steps = Math.max(1, Math.ceil(effExt));
            ctx.lineWidth = effStroke;
            ctx.strokeStyle = extrudeHex;
            ctx.fillStyle = extrudeHex;
            for (let s = steps; s >= 1; s--) {
                const dy = (s / steps) * effExt;
                ctx.strokeText(text, cx, cy + dy);
                ctx.fillText(text, cx, cy + dy);
            }

            // 3. Crisp rounded outer contour stroke
            ctx.lineWidth = effStroke;
            ctx.strokeStyle = strokeHex;
            ctx.strokeText(text, cx, cy);

            // 4. Glossy vibrant vertical gradient face
            const fg = ctx.createLinearGradient(0, cy - qSize * 0.48, 0, cy + qSize * 0.48);
            fg.addColorStop(0, fillTop);
            fg.addColorStop(0.58, fillTop);
            fg.addColorStop(1, fillBot);
            ctx.fillStyle = fg;
            ctx.fillText(text, cx, cy);
        });

        if (!tex) return null;
        const res: BakedDisplayLabel = { tex, w: logicalW, h: logicalH };
        this._displayLabels.set(key, res);
        return res;
    }

    /**
     * Plump 3D Glossy Toy Cushion Card / Royal-Match Bezel!
     * Real tactile bottom extrusion lip + crisp dark contour + luminous rim + subtle candy sheen!
     */
    public get3DCushionCardTex(
        w: number,
        h: number,
        radius: number,
        topHex: string,
        botHex: string,
        lipHex: string,
        rimTopHex: string,
        rimBotHex: string,
        lipH = 6,
        rimW = 3.0,
        withJellyGloss = false,
        contourHex = '#0D2461'
    ): Laya.Texture | null {
        const qw = Math.max(24, Math.round(w));
        const qh = Math.max(24, Math.round(h));
        const qr = Math.max(8, Math.round(radius));
        const key = `v4_iaa|${qw}x${qh}|${qr}|${topHex}|${botHex}|${lipHex}|${rimTopHex}|${rimBotHex}|${lipH}|${rimW}|${withJellyGloss ? 1 : 0}|${contourHex}`;
        const cached = this._cushionCards.get(key);
        if (cached) return cached;
        if (this._cushionCards.size > 140) this._cushionCards.clear();

        const scale = 2;
        const effLip = Math.max(0, Math.min(10, lipH));
        const totalH = qh + effLip + 6;
        const c1 = topHex.charAt(1).toUpperCase();
        const isLightCard = c1 === 'F' || c1 === 'E';
        const effRim = Math.max(1.8, Math.min(4.2, rimW));

        const tex = bakeCanvasToLayaTexture(qw * scale, totalH * scale, (ctx) => {
            ctx.scale(scale, scale);
            const pad = 3.0;
            const iw = qw - pad * 2;
            const ih = qh - pad * 2;
            const rr = Math.min(qr, iw * 0.48, ih * 0.48);

            // 1. Grounded soft ambient drop shadow
            ctx.save();
            ctx.shadowColor = isLightCard ? 'rgba(14, 38, 96, 0.28)' : 'rgba(8, 22, 64, 0.44)';
            ctx.shadowBlur = isLightCard ? 9 : 12;
            ctx.shadowOffsetY = effLip + 3.0;
            roundRectPath2D(ctx, pad, pad, iw, ih, rr);
            ctx.fillStyle = lipHex;
            ctx.fill();
            ctx.restore();

            // 2. Crisp outer contour around extruded base
            if (effLip > 0.5) {
                roundRectPath2D(ctx, pad - 1.2, pad + effLip - 0.5, iw + 2.4, ih + 1.8, rr + 1.2);
                ctx.fillStyle = contourHex;
                ctx.fill();

                roundRectPath2D(ctx, pad, pad + effLip, iw, ih, rr);
                ctx.fillStyle = lipHex;
                ctx.fill();
            }

            // 3. Outer dark contour around face cap (gives clean separation on vibrant sky!)
            roundRectPath2D(ctx, pad - 1.2, pad - 1.0, iw + 2.4, ih + 2.0, rr + 1.2);
            ctx.fillStyle = contourHex;
            ctx.fill();

            // 4. Glossy Bevel Rim
            roundRectPath2D(ctx, pad, pad, iw, ih, rr);
            const rimGrad = ctx.createLinearGradient(0, pad, 0, pad + ih);
            rimGrad.addColorStop(0, rimTopHex);
            rimGrad.addColorStop(0.55, rimBotHex);
            rimGrad.addColorStop(1, rimTopHex);
            ctx.fillStyle = rimGrad;
            ctx.fill();

            // 5. Plush Tactile Face Fill
            const inX = pad + effRim;
            const inY = pad + effRim;
            const inW = Math.max(8, iw - effRim * 2);
            const inH = Math.max(8, ih - effRim * 2);
            const inR = Math.max(6, rr - effRim * 0.85);

            ctx.save();
            roundRectPath2D(ctx, inX, inY, inW, inH, inR);
            const faceG = ctx.createLinearGradient(0, inY, 0, inY + inH);
            faceG.addColorStop(0, topHex);
            faceG.addColorStop(1, botHex);
            ctx.fillStyle = faceG;
            ctx.fill();
            ctx.clip();

            // Glossy upper candy dome sheen (classic Royal Match / Color Block Jam!)
            if (withJellyGloss) {
                const glossG = ctx.createLinearGradient(0, inY, 0, inY + inH * 0.52);
                glossG.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
                glossG.addColorStop(0.85, 'rgba(255, 255, 255, 0.12)');
                glossG.addColorStop(1, 'rgba(255, 255, 255, 0)');
                ctx.fillStyle = glossG;
                ctx.beginPath();
                ctx.ellipse(inX + inW * 0.5, inY + inH * 0.08, inW * 0.62, inH * 0.42, 0, 0, Math.PI * 2);
                ctx.fill();
            } else {
                const topSheen = ctx.createLinearGradient(0, inY, 0, inY + Math.min(28, inH * 0.45));
                topSheen.addColorStop(0, isLightCard ? 'rgba(255, 255, 255, 0.92)' : 'rgba(255, 255, 255, 0.22)');
                topSheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
                ctx.fillStyle = topSheen;
                ctx.fillRect(inX, inY, inW, Math.min(28, inH * 0.45));
            }

            // Crisp specular catchlight bar on top edge
            ctx.fillStyle = isLightCard ? 'rgba(255, 255, 255, 0.95)' : 'rgba(255, 255, 255, 0.45)';
            roundRectPath2D(ctx, inX + inR * 0.45, inY + 1.5, Math.max(8, inW - inR * 0.9), 2.5, 1.25);
            ctx.fill();
            ctx.restore();
        });

        if (tex) this._cushionCards.set(key, tex);
        return tex;
    }

    /**
     * Royal-Match Signature Glossy Cobalt/Theme Molded Dialog Shell + Golden Collar + Warm Cream-White Sheet!
     */
    public get3DModalShellTex(
        w: number,
        h: number,
        casingTop: string,
        casingBot: string,
        casingLip: string,
        wellTop: string,
        wellBot: string
    ): Laya.Texture | null {
        const qw = Math.max(120, Math.round(w));
        const qh = Math.max(120, Math.round(h));
        const key = `v4_iaa|${qw}x${qh}|${casingTop}|${casingBot}|${wellTop}|${wellBot}`;
        const cached = this._modalShells.get(key);
        if (cached) return cached;
        if (this._modalShells.size > 16) this._modalShells.clear();

        const scale = 2;
        const lipH = 10;
        const rr = 36;
        const tex = bakeCanvasToLayaTexture(qw * scale, (qh + lipH + 10) * scale, (ctx) => {
            ctx.scale(scale, scale);
            const pad = 4;
            const iw = qw - pad * 2;
            const ih = qh - pad * 2;

            // 1. Deep ambient shadow
            ctx.save();
            ctx.shadowColor = 'rgba(6, 18, 52, 0.56)';
            ctx.shadowBlur = 22;
            ctx.shadowOffsetY = 12;
            roundRectPath2D(ctx, pad, pad + lipH, iw, ih, rr);
            ctx.fillStyle = casingLip;
            ctx.fill();
            ctx.restore();

            // 2. Solid 3D bottom lip + crisp dark contour
            roundRectPath2D(ctx, pad - 1.5, pad + lipH - 1, iw + 3, ih + 2.5, rr + 1.5);
            ctx.fillStyle = '#091A4A';
            ctx.fill();
            roundRectPath2D(ctx, pad, pad + lipH, iw, ih, rr);
            ctx.fillStyle = casingLip;
            ctx.fill();

            // 3. Glossy Sky-Highlight Outer Rim
            roundRectPath2D(ctx, pad - 1.5, pad - 1.5, iw + 3, ih + 3, rr + 1.5);
            ctx.fillStyle = '#091A4A';
            ctx.fill();
            roundRectPath2D(ctx, pad, pad, iw, ih, rr);
            const outerRim = ctx.createLinearGradient(0, pad, 0, pad + ih);
            outerRim.addColorStop(0, '#BCE6FF');
            outerRim.addColorStop(0.5, '#59B0FF');
            outerRim.addColorStop(1, '#2265D4');
            ctx.fillStyle = outerRim;
            ctx.fill();

            // 4. Vibrant Glossy Outer Casing
            const cIn = 3.2;
            roundRectPath2D(ctx, pad + cIn, pad + cIn, iw - cIn * 2, ih - cIn * 2, rr - cIn);
            const cg = ctx.createLinearGradient(0, pad, 0, pad + ih);
            cg.addColorStop(0, casingTop);
            cg.addColorStop(1, casingBot);
            ctx.fillStyle = cg;
            ctx.fill();

            // 5. Golden Trim Collar framing the Inner Cream Sheet
            const goldIn = 13;
            const gx = pad + goldIn;
            const gy = pad + goldIn + 2;
            const gw = iw - goldIn * 2;
            const gh = ih - goldIn * 2 - 4;
            const gr = rr - 10;

            roundRectPath2D(ctx, gx, gy, gw, gh, gr);
            const goldG = ctx.createLinearGradient(0, gy, 0, gy + gh);
            goldG.addColorStop(0, '#FFF5CC');
            goldG.addColorStop(0.5, '#FFCA45');
            goldG.addColorStop(1, '#D48A18');
            ctx.fillStyle = goldG;
            ctx.fill();

            // 6. Bright Warm Cream-White Inner Content Sheet
            const wx = gx + 3.0;
            const wy = gy + 3.0;
            const ww = gw - 6.0;
            const wh = gh - 6.0;
            const wr = Math.max(16, gr - 3);

            ctx.save();
            roundRectPath2D(ctx, wx, wy, ww, wh, wr);
            const wg = ctx.createLinearGradient(0, wy, 0, wy + wh);
            wg.addColorStop(0, wellTop);
            wg.addColorStop(1, wellBot);
            ctx.fillStyle = wg;
            ctx.fill();
            ctx.clip();

            const topSh = ctx.createLinearGradient(0, wy, 0, wy + 18);
            topSh.addColorStop(0, 'rgba(30, 64, 140, 0.08)');
            topSh.addColorStop(1, 'rgba(30, 64, 140, 0)');
            ctx.fillStyle = topSh;
            ctx.fillRect(wx, wy, ww, 18);
            ctx.restore();
        });

        if (tex) this._modalShells.set(key, tex);
        return tex;
    }

    /**
     * Royal-Match Plump 3D Glossy Header Ribbon Plaque (vivid Ruby / Sunny-Gold / Sky-Azure!).
     */
    public get3DRibbonBannerTex(
        w: number,
        h: number,
        variant: 'crimson' | 'gold' | 'azure'
    ): Laya.Texture | null {
        const qw = Math.max(180, Math.round(w));
        const qh = Math.max(52, Math.round(h));
        const key = `v5_iaa|${qw}x${qh}|${variant}`;
        const cached = this._ribbonBanners.get(key);
        if (cached) return cached;

        const palettes = {
            crimson: {
                top: '#FF667C',
                mid: '#EB2848',
                bot: '#BA1231',
                lip: '#78081C',
                goldTop: '#FFF6D6',
                goldBot: '#FFBF3B',
            },
            gold: {
                top: '#FFE066',
                mid: '#FFAC1C',
                bot: '#E07B00',
                lip: '#8F4600',
                goldTop: '#FFFFFF',
                goldBot: '#FFE08A',
            },
            azure: {
                top: '#5CC8FF',
                mid: '#238AF5',
                bot: '#135CC4',
                lip: '#0B357A',
                goldTop: '#EBF8FF',
                goldBot: '#7CC6FF',
            },
        };
        const p = palettes[variant];
        const scale = 2;
        const tex = bakeCanvasToLayaTexture(qw * scale, (qh + 14) * scale, (ctx) => {
            ctx.scale(scale, scale);

            const bx = 14;
            const bw = qw - 28;
            const by = 4;
            const bh = qh - 4;
            const pillR = bh * 0.5;

            // Soft drop shadow
            ctx.save();
            ctx.shadowColor = 'rgba(8, 22, 64, 0.42)';
            ctx.shadowBlur = 12;
            ctx.shadowOffsetY = 7;
            roundRectPath2D(ctx, bx, by + 5, bw, bh, pillR);
            ctx.fillStyle = p.lip;
            ctx.fill();
            ctx.restore();

            // Dark contour + 3D bottom lip
            roundRectPath2D(ctx, bx - 1.5, by + 4, bw + 3, bh + 2, pillR + 1.5);
            ctx.fillStyle = '#0A1C4C';
            ctx.fill();
            roundRectPath2D(ctx, bx, by + 5, bw, bh, pillR);
            ctx.fillStyle = p.lip;
            ctx.fill();

            // Outer bright bezel
            roundRectPath2D(ctx, bx - 1.5, by - 1.5, bw + 3, bh + 3, pillR + 1.5);
            ctx.fillStyle = '#0A1C4C';
            ctx.fill();
            roundRectPath2D(ctx, bx, by, bw, bh, pillR);
            const gg = ctx.createLinearGradient(0, by, 0, by + bh);
            gg.addColorStop(0, p.goldTop);
            gg.addColorStop(0.55, p.goldBot);
            gg.addColorStop(1, p.goldTop);
            ctx.fillStyle = gg;
            ctx.fill();

            // Glossy candy fill
            const inPad = 3.0;
            ctx.save();
            roundRectPath2D(ctx, bx + inPad, by + inPad, bw - inPad * 2, bh - inPad * 2, Math.max(10, pillR - inPad));
            const bg = ctx.createLinearGradient(0, by + inPad, 0, by + bh - inPad);
            bg.addColorStop(0, p.top);
            bg.addColorStop(0.52, p.mid);
            bg.addColorStop(1, p.bot);
            ctx.fillStyle = bg;
            ctx.fill();
            ctx.clip();

            // Top glossy candy shine arc
            const shine = ctx.createLinearGradient(0, by + inPad, 0, by + bh * 0.55);
            shine.addColorStop(0, 'rgba(255, 255, 255, 0.52)');
            shine.addColorStop(1, 'rgba(255, 255, 255, 0)');
            ctx.fillStyle = shine;
            ctx.fillRect(bx, by + inPad, bw, bh * 0.48);
            ctx.restore();
        });

        if (tex) this._ribbonBanners.set(key, tex);
        return tex;
    }

    /**
     * Royal-Match High-Contrast Hero Moves Shield (Crisp Cream-White Body + Cobalt/Crimson Header + Gold Rim!)
     */
    public get3DShieldMedallionTex(
        w: number,
        h: number,
        danger: boolean,
        _faceTopHex = '#FFFFFF',
        _faceBotHex = '#EEF5FF',
        goldTopHex = '#FFF6CC',
        goldBotHex = '#F5A623'
    ): Laya.Texture | null {
        const qw = Math.max(96, Math.round(w));
        const qh = Math.max(76, Math.round(h));
        const key = `v4_iaa|${qw}x${qh}|${danger ? 1 : 0}|${goldTopHex}`;
        const cached = this._shieldTexes.get(key);
        if (cached) return cached;
        if (this._shieldTexes.size > 24) this._shieldTexes.clear();

        const scale = 2;
        const tex = bakeCanvasToLayaTexture(qw * scale, (qh + 12) * scale, (ctx) => {
            ctx.scale(scale, scale);
            const traceBadge = (ox: number, oy: number, inset: number) => {
                const l = 6 + inset + ox;
                const r = qw - 6 - inset + ox;
                const t = 4 + inset + oy;
                const b = qh - 4 - inset + oy;
                const bw = r - l;
                const bh = b - t;
                const topR = Math.max(10, 22 - inset * 0.6);
                const botR = Math.max(16, 36 - inset * 0.7);
                selectiveRoundRectPath2D(ctx, l, t, bw, bh, topR, topR, botR, botR);
            };

            // Shadow + 3D bottom lip
            ctx.save();
            ctx.shadowColor = 'rgba(8, 22, 64, 0.45)';
            ctx.shadowBlur = 12;
            ctx.shadowOffsetY = 7;
            traceBadge(0, 5, 0);
            ctx.fillStyle = danger ? '#7D0B21' : '#8F5008';
            ctx.fill();
            ctx.restore();

            traceBadge(0, 5, -1.2);
            ctx.fillStyle = '#0A1C4C';
            ctx.fill();
            traceBadge(0, 5, 0);
            ctx.fillStyle = danger ? '#9E122C' : '#B86A0B';
            ctx.fill();

            // Outer contour + Sunny-Gold Bezel
            traceBadge(0, 0, -1.2);
            ctx.fillStyle = '#0A1C4C';
            ctx.fill();
            traceBadge(0, 0, 0);
            const rimG = ctx.createLinearGradient(0, 4, 0, qh);
            rimG.addColorStop(0, goldTopHex);
            rimG.addColorStop(0.5, goldBotHex);
            rimG.addColorStop(1, '#FFF3B0');
            ctx.fillStyle = rimG;
            ctx.fill();

            // Crisp Cream-White (or Pulsing Coral-Red) Shield Face
            ctx.save();
            traceBadge(0, 0, 3.6);
            const faceG = ctx.createLinearGradient(0, 8, 0, qh - 4);
            if (danger) {
                faceG.addColorStop(0, '#FF5C73');
                faceG.addColorStop(1, '#CC1432');
            } else {
                faceG.addColorStop(0, '#FFFFFF');
                faceG.addColorStop(1, '#E8F2FF');
            }
            ctx.fillStyle = faceG;
            ctx.fill();
            ctx.clip();

            // Vibrant Top Header Band (`步数`)
            const hdrG = ctx.createLinearGradient(0, 6, 0, 34);
            if (danger) {
                hdrG.addColorStop(0, '#B80E2B');
                hdrG.addColorStop(1, '#85081E');
            } else {
                hdrG.addColorStop(0, '#389BFF');
                hdrG.addColorStop(1, '#1962D6');
            }
            ctx.fillStyle = hdrG;
            ctx.fillRect(0, 0, qw, 34);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
            ctx.fillRect(14, 9, qw - 28, 3);
            ctx.restore();
        });

        if (tex) this._shieldTexes.set(key, tex);
        return tex;
    }

    /**
     * 3D Carved Sunken Enamel Slot / Resource Pill (Deep top inner shadow + bottom rim bounce — ZERO wireframe line!).
     */
    public get3DSunkenSlotTex(
        w: number,
        h: number,
        radius: number,
        fillTop: string,
        fillBot: string,
        rimBounceHex = 'rgba(130, 172, 255, 0.38)',
        topShadowRgba = 'rgba(2, 4, 14, 0.70)'
    ): Laya.Texture | null {
        const qw = Math.max(20, Math.round(w));
        const qh = Math.max(16, Math.round(h));
        const qr = Math.max(6, Math.round(radius));
        const key = `${qw}x${qh}|${qr}|${fillTop}|${fillBot}|${rimBounceHex}|${topShadowRgba}`;
        const cached = this._sunkenSlots.get(key);
        if (cached) return cached;
        if (this._sunkenSlots.size > 64) this._sunkenSlots.clear();

        const scale = 2;
        const tex = bakeCanvasToLayaTexture(qw * scale, (qh + 3) * scale, (ctx) => {
            ctx.scale(scale, scale);
            const pad = 1.5;
            const iw = qw - pad * 2;
            const ih = qh - pad * 2;
            const rr = Math.min(qr, iw * 0.5, ih * 0.5);

            // Bottom rim light lip (gives carved-into-surface optical illusion!)
            roundRectPath2D(ctx, pad, pad + 1.4, iw, ih, rr);
            ctx.fillStyle = rimBounceHex;
            ctx.fill();

            ctx.save();
            roundRectPath2D(ctx, pad, pad, iw, ih, rr);
            const fg = ctx.createLinearGradient(0, pad, 0, pad + ih);
            fg.addColorStop(0, fillTop);
            fg.addColorStop(1, fillBot);
            ctx.fillStyle = fg;
            ctx.fill();
            ctx.clip();

            // Top inner cast shadow (dark navy on dark slots, warm honey-caramel on cream slots!)
            const shH = Math.min(10, ih * 0.42);
            const sh = ctx.createLinearGradient(0, pad, 0, pad + shH);
            sh.addColorStop(0, topShadowRgba);
            sh.addColorStop(1, 'rgba(0, 0, 0, 0)');
            ctx.fillStyle = sh;
            ctx.fillRect(pad, pad, iw, shH);
            ctx.restore();
        });

        if (tex) this._sunkenSlots.set(key, tex);
        return tex;
    }

    /**
     * Color-Block-Jam / Royal-Match Glossy Cream-White 3D Booster Toy Pedestal!
     */
    public get3DBoosterPedestalTex(
        w: number,
        h: number,
        armed: boolean,
        locked: boolean,
        _topHex = '#FFFFFF',
        _botHex = '#E5F1FF',
        _lipHex = '#1B4EA8',
        _goldTop = '#B8E0FF',
        _goldBot = '#59A6FF'
    ): Laya.Texture | null {
        const qw = Math.max(48, Math.round(w));
        const qh = Math.max(48, Math.round(h));
        const key = `v4_iaa|${qw}x${qh}|${armed ? 1 : 0}|${locked ? 1 : 0}`;
        const cached = this._pedestalTexes.get(key);
        if (cached) return cached;
        if (this._pedestalTexes.size > 32) this._pedestalTexes.clear();

        if (armed) {
            return this.get3DCushionCardTex(
                qw,
                qh,
                26,
                '#FF6B7F',
                '#E02042',
                '#8F0D24',
                '#FFD6DC',
                '#FF8FA3',
                7,
                3.2,
                true,
                '#590615'
            );
        }
        if (locked) {
            return this.get3DCushionCardTex(
                qw,
                qh,
                26,
                '#7290BA',
                '#506C94',
                '#2D4266',
                '#A6C1E3',
                '#6F8EB8',
                5,
                2.6,
                false,
                '#1B2C4A'
            );
        }
        const tex = this.get3DCushionCardTex(
            qw,
            qh,
            26,
            '#FFFFFF',
            '#E3F0FF',
            '#1D4FA8',
            '#FFFFFF',
            '#82C4FF',
            8,
            3.2,
            true,
            '#0D2866'
        );
        if (tex) this._pedestalTexes.set(key, tex);
        return tex;
    }

    /**
     * Bakes an exact-clipped 8-vertex 45° chamfered architectural surface with rich 3-stop luster & inner glass sheen.
     */
    public getChamferedSurfaceTex(
        w: number,
        h: number,
        chamfer: number,
        topHex: string,
        botHex: string,
        borderHex: string,
        borderWidth = 2.2
    ): Laya.Texture | null {
        const qw = Math.max(16, Math.round(w));
        const qh = Math.max(16, Math.round(h));
        const qc = Math.round(chamfer);
        const key = `${qw}x${qh}|${qc}|${topHex}|${botHex}|${borderHex}|${borderWidth}`;
        const cached = this._chamferSurfaces.get(key);
        if (cached) return cached;

        if (this._chamferSurfaces.size > 96) {
            this._chamferSurfaces.clear();
        }

        const scale = 2;
        const tex = bakeCanvasToLayaTexture(qw * scale, qh * scale, (ctx) => {
            ctx.scale(scale, scale);
            const pad = 1.2;
            const iw = qw - pad * 2;
            const ih = qh - pad * 2;

            ctx.save();
            chamferPath2D(ctx, pad, pad, iw, ih, qc);
            const g = ctx.createLinearGradient(0, pad, 0, pad + ih);
            g.addColorStop(0, topHex);
            g.addColorStop(1, botHex);
            ctx.fillStyle = g;
            ctx.fill();
            ctx.clip();

            // Subtle upper ambient luster dome so cards never look flat
            const sheen = ctx.createLinearGradient(0, pad, 0, pad + Math.min(48, ih * 0.45));
            sheen.addColorStop(0, 'rgba(255, 255, 255, 0.10)');
            sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
            ctx.fillStyle = sheen;
            ctx.fillRect(pad, pad, iw, Math.min(48, ih * 0.45));
            ctx.restore();

            if (borderWidth > 0.05) {
                chamferPath2D(ctx, pad, pad, iw, ih, qc);
                ctx.lineWidth = borderWidth;
                ctx.strokeStyle = borderHex;
                ctx.stroke();
            }
        });

        if (tex) this._chamferSurfaces.set(key, tex);
        return tex;
    }

    /**
     * Signature Top-Grossing IAA 3D Glossy Candy CTA Button (Royal Match / Color Block Jam / Screw Jam!)
     * Thick chunky 3D bottom lip + dark crisp contour + juicy glossy dome highlight + upper-left jelly bean glint!
     */
    public getGlossyButtonTex(
        w: number,
        h: number,
        topHex: string,
        midHex: string,
        botHex: string,
        lipHex: string,
        glossAlpha = 0.35,
        pressed = false,
        contourHex = '#091A4A'
    ): Laya.Texture | null {
        const qw = Math.max(24, Math.round(w));
        const qh = Math.max(24, Math.round(h));
        const key = `v4_iaa|${qw}x${qh}|${topHex}|${midHex}|${botHex}|${lipHex}|${glossAlpha}|${pressed ? 1 : 0}|${contourHex}`;
        const cached = this._glossyButtons.get(key);
        if (cached) return cached;

        if (this._glossyButtons.size > 84) {
            this._glossyButtons.clear();
        }

        const scale = 2;
        const maxLip = qw >= 220 && qh >= 84 ? 10 : qw >= 120 && qh >= 54 ? 6.5 : 4.5;
        const lipH = pressed ? 2.0 : maxLip;
        const yShift = pressed ? maxLip - 2.0 : 0;
        const totalH = qh + maxLip + 8;
        const radius = Math.min(34, qh * 0.44);

        const tex = bakeCanvasToLayaTexture(qw * scale, totalH * scale, (ctx) => {
            ctx.scale(scale, scale);
            const pad = 3.0;
            const iw = qw - pad * 2;
            const ih = qh - pad * 2;
            const rr = Math.min(radius, iw * 0.48, ih * 0.48);
            const cy = pad + yShift;

            // 1. Grounded drop shadow
            if (!pressed) {
                ctx.save();
                ctx.shadowColor = 'rgba(6, 18, 52, 0.44)';
                ctx.shadowBlur = 14;
                ctx.shadowOffsetY = lipH + 3.5;
                roundRectPath2D(ctx, pad, cy, iw, ih, rr);
                ctx.fillStyle = lipHex;
                ctx.fill();
                ctx.restore();
            }

            // 2. Dark crisp outer contour + thick 3D bottom extrusion lip
            roundRectPath2D(ctx, pad - 1.5, cy + lipH - 1.0, iw + 3.0, ih + 2.5, rr + 1.5);
            ctx.fillStyle = contourHex;
            ctx.fill();
            roundRectPath2D(ctx, pad, cy + lipH, iw, ih, rr);
            ctx.fillStyle = lipHex;
            ctx.fill();

            // 3. Dark contour + luminous top-bright bezel rim
            roundRectPath2D(ctx, pad - 1.5, cy - 1.5, iw + 3.0, ih + 3.0, rr + 1.5);
            ctx.fillStyle = contourHex;
            ctx.fill();
            roundRectPath2D(ctx, pad, cy, iw, ih, rr);
            const bezelG = ctx.createLinearGradient(0, cy, 0, cy + ih);
            bezelG.addColorStop(0, '#FFFFFF');
            bezelG.addColorStop(0.5, topHex);
            bezelG.addColorStop(1, botHex);
            ctx.fillStyle = bezelG;
            ctx.fill();

            // 4. Juicy Candy Face Fill
            const bIn = 2.6;
            const inX = pad + bIn;
            const inY = cy + bIn;
            const inW = iw - bIn * 2;
            const inH = ih - bIn * 2;
            const inR = Math.max(8, rr - bIn * 0.8);

            ctx.save();
            roundRectPath2D(ctx, inX, inY, inW, inH, inR);
            const grad = ctx.createLinearGradient(0, inY, 0, inY + inH);
            grad.addColorStop(0, topHex);
            grad.addColorStop(0.55, midHex);
            grad.addColorStop(1, botHex);
            ctx.fillStyle = grad;
            ctx.fill();
            ctx.clip();

            // 5. Classic Glossy Candy Dome Reflection across upper 46%
            if (glossAlpha > 0.02) {
                const domeG = ctx.createLinearGradient(0, inY, 0, inY + inH * 0.5);
                domeG.addColorStop(0, `rgba(255, 255, 255, ${Math.min(0.46, glossAlpha * 1.2).toFixed(2)})`);
                domeG.addColorStop(0.82, `rgba(255, 255, 255, ${Math.min(0.16, glossAlpha * 0.45).toFixed(2)})`);
                domeG.addColorStop(1, 'rgba(255, 255, 255, 0)');
                ctx.fillStyle = domeG;
                roundRectPath2D(ctx, inX + 4, inY + 2, inW - 8, inH * 0.44, Math.max(6, inR * 0.72));
                ctx.fill();

                // Crisp upper-left jelly bean specular glint
                if (inW >= 80 && inH >= 38) {
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
                    ctx.beginPath();
                    ctx.ellipse(inX + Math.min(26, inR * 0.9), inY + 9, 10, 3.6, -0.22, 0, Math.PI * 2);
                    ctx.fill();
                }
            }

            // Soft bottom bounce reflection
            ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
            roundRectPath2D(ctx, inX + inR * 0.5, inY + inH - 5, Math.max(8, inW - inR), 3.2, 1.6);
            ctx.fill();
            ctx.restore();
        });

        if (tex) this._glossyButtons.set(key, tex);
        return tex;
    }

    /**
     * Showstopping Giant 3D Candy-Toy Hero Logo (`块块滑出去`, 660x172)
     * 4 playful tilted 3D LEGO mini-blocks + HUGE 82px Black Rounded 3D lettering + white sticker rim + golden candy glow!
     */
    public getHeroLogo(): Laya.Texture | null {
        if (this._heroLogoTex) return this._heroLogoTex;
        const lw = 660;
        const lh = 172;
        const scale = 2;
        this._heroLogoTex = bakeCanvasToLayaTexture(lw * scale, lh * scale, (ctx) => {
            ctx.scale(scale, scale);
            const cx = lw * 0.5;
            const ty = 86;

            // 1. 4 Playful Tilted 3D LEGO Mini-Bricks peeking behind the logo corners (ZERO blurry aura!)
            const drawMiniBlock = (
                bx: number,
                by: number,
                sz: number,
                rot: number,
                topC: string,
                botC: string,
                lipC: string
            ) => {
                ctx.save();
                ctx.translate(bx, by);
                ctx.rotate(rot);
                ctx.shadowColor = 'rgba(8, 24, 72, 0.42)';
                ctx.shadowBlur = 8;
                ctx.shadowOffsetY = 5;

                // 3D base + contour
                roundRectPath2D(ctx, -sz * 0.5 - 1.5, -sz * 0.5 + 4, sz + 3, sz + 2, 11);
                ctx.fillStyle = '#0A1D52';
                ctx.fill();
                roundRectPath2D(ctx, -sz * 0.5, -sz * 0.5 + 4.5, sz, sz, 10);
                ctx.fillStyle = lipC;
                ctx.fill();

                ctx.shadowColor = 'transparent';
                roundRectPath2D(ctx, -sz * 0.5 - 1.5, -sz * 0.5 - 1.5, sz + 3, sz + 3, 11);
                ctx.fillStyle = '#0A1D52';
                ctx.fill();
                roundRectPath2D(ctx, -sz * 0.5, -sz * 0.5, sz, sz, 10);
                const bg = ctx.createLinearGradient(0, -sz * 0.5, 0, sz * 0.5);
                bg.addColorStop(0, topC);
                bg.addColorStop(1, botC);
                ctx.fillStyle = bg;
                ctx.fill();

                // Glossy LEGO circular stud in center
                const sr = sz * 0.27;
                ctx.beginPath();
                ctx.arc(0, 2.2, sr, 0, Math.PI * 2);
                ctx.fillStyle = lipC;
                ctx.fill();
                ctx.beginPath();
                ctx.arc(0, -0.5, sr, 0, Math.PI * 2);
                ctx.fillStyle = topC;
                ctx.fill();
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
                ctx.lineWidth = 1.6;
                ctx.stroke();

                ctx.beginPath();
                ctx.arc(-sr * 0.28, -sr * 0.35, sr * 0.32, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
                ctx.fill();
                ctx.restore();
            };

            drawMiniBlock(56, 56, 42, -0.24, '#FF6677', '#E01E38', '#8F0C1E');
            drawMiniBlock(94, 120, 34, 0.18, '#52E87A', '#1BB848', '#0D752A');
            drawMiniBlock(lw - 56, 56, 42, 0.24, '#5CD0FF', '#1986F0', '#0D4B9C');
            drawMiniBlock(lw - 94, 120, 34, -0.2, '#FFE054', '#F5A300', '#9E5C00');

            // 3. GIANT 82px Chunky 3D Sticker Master Title: `块块滑出去`
            const title = '块块滑出去';
            const font = `900 84px ${resolveBrickSerifFont()}`;
            ctx.font = font;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.lineJoin = 'round';
            ctx.lineCap = 'round';
            ctx.miterLimit = 2;

            // Grounded ambient drop shadow
            ctx.save();
            ctx.shadowColor = 'rgba(6, 20, 64, 0.56)';
            ctx.shadowBlur = 18;
            ctx.shadowOffsetY = 12;
            ctx.lineWidth = 17;
            ctx.strokeStyle = '#0A1E56';
            ctx.strokeText(title, cx, ty + 8);
            ctx.restore();

            // Thick 3D deep-cobalt/caramel bottom extrusion block (9 steps!)
            ctx.lineWidth = 17;
            for (let d = 9; d >= 1; d--) {
                ctx.strokeStyle = d >= 6 ? '#0A1F5C' : '#14388F';
                ctx.fillStyle = d >= 6 ? '#0A1F5C' : '#14388F';
                ctx.strokeText(title, cx, ty + d);
                ctx.fillText(title, cx, ty + d);
            }

            // Crisp dark-navy outer contour
            ctx.lineWidth = 17;
            ctx.strokeStyle = '#0D266B';
            ctx.strokeText(title, cx, ty);

            // Signature bright pure-white sticker rim inside dark contour!
            ctx.lineWidth = 7.5;
            ctx.strokeStyle = '#FFFFFF';
            ctx.strokeText(title, cx, ty);

            // Vivid Sunshine-Gold Candy Gradient Face!
            const faceGrad = ctx.createLinearGradient(0, ty - 42, 0, ty + 38);
            faceGrad.addColorStop(0, '#FFFDF0');
            faceGrad.addColorStop(0.32, '#FFEE85');
            faceGrad.addColorStop(0.72, '#FFC21C');
            faceGrad.addColorStop(1, '#FF8C00');
            ctx.fillStyle = faceGrad;
            ctx.fillText(title, cx, ty);

            // Crisp 4-point toy sparkles twinkling around title
            const drawSparkle = (sx: number, sy: number, r: number) => {
                ctx.fillStyle = '#FFFFFF';
                ctx.beginPath();
                ctx.moveTo(sx, sy - r);
                ctx.quadraticCurveTo(sx + r * 0.18, sy - r * 0.18, sx + r, sy);
                ctx.quadraticCurveTo(sx + r * 0.18, sy + r * 0.18, sx, sy + r);
                ctx.quadraticCurveTo(sx - r * 0.18, sy + r * 0.18, sx - r, sy);
                ctx.quadraticCurveTo(sx - r * 0.18, sy - r * 0.18, sx, sy - r);
                ctx.closePath();
                ctx.fill();
            };
            drawSparkle(118, 34, 11);
            drawSparkle(lw - 114, 30, 12);
            drawSparkle(156, 134, 7.5);
            drawSparkle(lw - 148, 132, 8.5);
        });
        return this._heroLogoTex;
    }

    /**
     * 19 Bespoke 128x128 Boutique Brushed Champagne-Gold & Jewel-Enamel UI Icons!
     * Zero black comic-book outlines; unified luxury horology & enamel craft across all screens.
     */
    public getUiIcon(kind: UiIconKind): Laya.Texture | null {
        const cached = this._uiIcons.get(kind);
        if (cached) return cached;

        const tex = bakeCanvasToLayaTexture(128, 128, (ctx) => {
            ctx.scale(1.6, 1.6);
            const cx = 40;
            const cy = 40;
            ctx.lineJoin = 'round';
            ctx.lineCap = 'round';
            ctx.shadowColor = 'rgba(0, 0, 0, 0.42)';
            ctx.shadowBlur = 5;
            ctx.shadowOffsetY = 2.5;

            const goldGrad = (y0 = 14, y1 = 66) => {
                const g = ctx.createLinearGradient(18, y0, 62, y1);
                g.addColorStop(0, '#FFF8E2');
                g.addColorStop(0.45, '#E7C175');
                g.addColorStop(1, '#9E712B');
                return g;
            };

            if (kind === 'flame') {
                // Faceted Amber-Gold & Ruby Jewel Flame
                const outer = ctx.createLinearGradient(0, 11, 0, 68);
                outer.addColorStop(0, '#FFF6CC');
                outer.addColorStop(0.42, '#F59E0B');
                outer.addColorStop(1, '#BE123C');
                ctx.beginPath();
                ctx.moveTo(cx + 1, 11);
                ctx.bezierCurveTo(cx + 20, 26, cx + 23, 48, cx + 12, 62);
                ctx.bezierCurveTo(cx + 5, 69, cx - 7, 69, cx - 14, 61);
                ctx.bezierCurveTo(cx - 24, 50, cx - 20, 31, cx - 9, 23);
                ctx.bezierCurveTo(cx - 10, 31, cx - 5, 34, cx - 2, 27);
                ctx.bezierCurveTo(cx - 3, 19, cx - 2, 15, cx + 1, 11);
                ctx.closePath();
                ctx.fillStyle = outer;
                ctx.fill();
                ctx.lineWidth = 1.2;
                ctx.strokeStyle = '#FCECC4';
                ctx.stroke();

                ctx.shadowColor = 'transparent';
                ctx.beginPath();
                ctx.moveTo(cx, 31);
                ctx.bezierCurveTo(cx + 9, 41, cx + 9, 55, cx, 62);
                ctx.bezierCurveTo(cx - 9, 55, cx - 8, 42, cx, 31);
                ctx.closePath();
                ctx.fillStyle = '#FFFBEB';
                ctx.fill();
            } else if (kind === 'audio_on' || kind === 'audio_off') {
                ctx.fillStyle = kind === 'audio_off' ? '#94A3B8' : goldGrad(18, 62);
                ctx.strokeStyle = kind === 'audio_off' ? '#CBD5E1' : '#FFF8E2';
                ctx.lineWidth = 1.0;

                ctx.beginPath();
                ctx.moveTo(18, 33);
                ctx.lineTo(28, 33);
                ctx.lineTo(42, 20);
                ctx.lineTo(42, 60);
                ctx.lineTo(28, 47);
                ctx.lineTo(18, 47);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();

                ctx.shadowColor = 'transparent';
                if (kind === 'audio_on') {
                    ctx.strokeStyle = '#F7DC9C';
                    ctx.lineWidth = 2.6;
                    ctx.beginPath();
                    ctx.arc(44, 40, 10.5, -0.62, 0.62);
                    ctx.stroke();
                    ctx.strokeStyle = 'rgba(247, 220, 156, 0.65)';
                    ctx.lineWidth = 2.2;
                    ctx.beginPath();
                    ctx.arc(44, 40, 18, -0.68, 0.68);
                    ctx.stroke();
                } else {
                    ctx.strokeStyle = '#F43F5E';
                    ctx.lineWidth = 3.2;
                    ctx.beginPath();
                    ctx.moveTo(50, 32);
                    ctx.lineTo(62, 48);
                    ctx.moveTo(62, 32);
                    ctx.lineTo(50, 48);
                    ctx.stroke();
                }
            } else if (kind === 'calendar') {
                // Sleek Brushed-Gold & Deep-Sapphire Enamel Daily Plaque
                roundRectPath2D(ctx, 14, 15, 52, 50, 10);
                ctx.fillStyle = goldGrad(15, 65);
                ctx.fill();

                ctx.shadowColor = 'transparent';
                roundRectPath2D(ctx, 16.2, 17.2, 47.6, 45.6, 8.2);
                const en = ctx.createLinearGradient(0, 17, 0, 63);
                en.addColorStop(0, '#1E3A6E');
                en.addColorStop(1, '#0E1C3A');
                ctx.fillStyle = en;
                ctx.fill();

                // Champagne top header band
                selectiveRoundRectPath2D(ctx, 16.2, 17.2, 47.6, 13.5, 8.2, 8.2, 0, 0);
                ctx.fillStyle = goldGrad(15, 32);
                ctx.fill();

                // Binding pins
                ctx.fillStyle = '#FFF9E6';
                roundRectPath2D(ctx, 25, 11, 4.5, 9, 2.2);
                ctx.fill();
                roundRectPath2D(ctx, 50.5, 11, 4.5, 9, 2.2);
                ctx.fill();

                // Precision 4-point astrolabe star inside sapphire field
                ctx.fillStyle = '#FCECC4';
                ctx.beginPath();
                ctx.moveTo(cx, 35);
                ctx.lineTo(cx + 4, 43);
                ctx.lineTo(cx + 12, 47);
                ctx.lineTo(cx + 4, 51);
                ctx.lineTo(cx, 59);
                ctx.lineTo(cx - 4, 51);
                ctx.lineTo(cx - 12, 47);
                ctx.lineTo(cx - 4, 43);
                ctx.closePath();
                ctx.fill();
            } else if (kind === 'gift') {
                // Boutique Velvet-Ruby & Satin Champagne-Gold Coffret
                roundRectPath2D(ctx, 16, 32, 48, 33, 7);
                const boxG = ctx.createLinearGradient(0, 32, 0, 65);
                boxG.addColorStop(0, '#B81D3D');
                boxG.addColorStop(1, '#6E0D22');
                ctx.fillStyle = boxG;
                ctx.fill();
                ctx.lineWidth = 1.3;
                ctx.strokeStyle = '#F5D896';
                ctx.stroke();

                ctx.shadowColor = 'transparent';
                ctx.fillStyle = goldGrad(32, 65);
                ctx.fillRect(cx - 4, 32.5, 8, 32);

                roundRectPath2D(ctx, 13.5, 24, 53, 11, 4.5);
                const lidG = ctx.createLinearGradient(0, 24, 0, 35);
                lidG.addColorStop(0, '#D9264B');
                lidG.addColorStop(1, '#8F122D');
                ctx.fillStyle = lidG;
                ctx.fill();
                ctx.stroke();

                ctx.fillStyle = '#FCECC4';
                ctx.fillRect(cx - 4.5, 24.5, 9, 10);

                // Satin gold ribbon bow
                ctx.lineWidth = 2.8;
                ctx.strokeStyle = '#F7DC9C';
                ctx.beginPath();
                ctx.ellipse(cx - 8.5, 19.5, 8, 4.5, -0.3, 0, Math.PI * 2);
                ctx.stroke();
                ctx.beginPath();
                ctx.ellipse(cx + 8.5, 19.5, 8, 4.5, 0.3, 0, Math.PI * 2);
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(cx, 22, 3.4, 0, Math.PI * 2);
                ctx.fillStyle = '#FFFBEB';
                ctx.fill();
            } else if (kind === 'chest') {
                // Museum Reliquary Mahogany & Brushed-Gold Treasure Coffer
                roundRectPath2D(ctx, 13, 33, 54, 31, 7);
                const baseG = ctx.createLinearGradient(0, 33, 0, 64);
                baseG.addColorStop(0, '#5C341E');
                baseG.addColorStop(1, '#2D170C');
                ctx.fillStyle = baseG;
                ctx.fill();
                ctx.lineWidth = 1.5;
                ctx.strokeStyle = '#E8C378';
                ctx.stroke();

                ctx.shadowColor = 'transparent';
                selectiveRoundRectPath2D(ctx, 12.5, 19, 55, 17, 10, 10, 2, 2);
                const lidG = ctx.createLinearGradient(0, 19, 0, 36);
                lidG.addColorStop(0, '#7D482A');
                lidG.addColorStop(1, '#472614');
                ctx.fillStyle = lidG;
                ctx.fill();
                ctx.stroke();

                // Brushed gold straps
                ctx.fillStyle = goldGrad(19, 64);
                ctx.fillRect(22, 19.5, 4.5, 44);
                ctx.fillRect(53.5, 19.5, 4.5, 44);
                ctx.fillRect(13, 34, 54, 3.5);

                // Faceted ruby clasp in gold setting
                roundRectPath2D(ctx, cx - 6, 30, 12, 13, 3.5);
                ctx.fillStyle = '#FCECC4';
                ctx.fill();
                ctx.beginPath();
                ctx.arc(cx, 36.5, 3.4, 0, Math.PI * 2);
                ctx.fillStyle = '#E11D48';
                ctx.fill();
            } else if (kind === 'bolt') {
                const g = goldGrad(10, 70);
                ctx.beginPath();
                ctx.moveTo(45, 11);
                ctx.lineTo(22, 42);
                ctx.lineTo(38, 42);
                ctx.lineTo(32, 69);
                ctx.lineTo(58, 35);
                ctx.lineTo(42, 35);
                ctx.closePath();
                ctx.fillStyle = g;
                ctx.fill();
                ctx.lineWidth = 1.1;
                ctx.strokeStyle = '#FFFDF5';
                ctx.stroke();
            } else if (kind === 'workshop') {
                // Boutique 4-Jewel Diamond Swatch Crest in Brushed-Gold Frame (goodbye brown cookie!)
                ctx.save();
                ctx.translate(cx, cy);
                ctx.rotate(Math.PI * 0.25);
                roundRectPath2D(ctx, -21, -21, 42, 42, 8);
                ctx.fillStyle = goldGrad(-21, 21);
                ctx.fill();

                ctx.shadowColor = 'transparent';
                roundRectPath2D(ctx, -18.5, -18.5, 37, 37, 6.5);
                ctx.fillStyle = '#151926';
                ctx.fill();

                const quads: Array<[number, number, string, string]> = [
                    [-15, -15, '#FF647C', '#B8142E'],
                    [1.5, -15, '#54C6FF', '#0D6EC7'],
                    [-15, 1.5, '#42E695', '#0B874B'],
                    [1.5, 1.5, '#FFE066', '#C77A06'],
                ];
                for (const [qx, qy, cT, cB] of quads) {
                    roundRectPath2D(ctx, qx, qy, 13.5, 13.5, 3.2);
                    const qg = ctx.createLinearGradient(qx, qy, qx + 13.5, qy + 13.5);
                    qg.addColorStop(0, cT);
                    qg.addColorStop(1, cB);
                    ctx.fillStyle = qg;
                    ctx.fill();
                }
                ctx.restore();
            } else if (kind === 'codex') {
                // Illuminated Obsidian-Sapphire & Gold-Filigree Astrolabe Tome
                roundRectPath2D(ctx, 17, 13, 46, 54, 7);
                const covG = ctx.createLinearGradient(17, 13, 63, 67);
                covG.addColorStop(0, '#223A6E');
                covG.addColorStop(1, '#0F1B38');
                ctx.fillStyle = covG;
                ctx.fill();
                ctx.lineWidth = 1.6;
                ctx.strokeStyle = '#E8C378';
                ctx.stroke();

                ctx.shadowColor = 'transparent';
                ctx.fillStyle = goldGrad(13, 67);
                ctx.fillRect(17.5, 14, 5.5, 52);

                roundRectPath2D(ctx, 26, 18, 32, 44, 4);
                ctx.lineWidth = 0.8;
                ctx.strokeStyle = 'rgba(248, 224, 172, 0.42)';
                ctx.stroke();

                // Compass diamond & ring
                ctx.beginPath();
                ctx.arc(42, 40, 10.5, 0, Math.PI * 2);
                ctx.lineWidth = 1.1;
                ctx.strokeStyle = '#F7DC9C';
                ctx.stroke();

                ctx.fillStyle = '#FCECC4';
                ctx.beginPath();
                ctx.moveTo(42, 27);
                ctx.lineTo(46, 36);
                ctx.lineTo(55, 40);
                ctx.lineTo(46, 44);
                ctx.lineTo(42, 53);
                ctx.lineTo(38, 44);
                ctx.lineTo(29, 40);
                ctx.lineTo(38, 36);
                ctx.closePath();
                ctx.fill();
            } else if (kind === 'quests') {
                // Archival Ivory Vellum Scroll with Brushed-Gold Rollers & Crimson Wax Seal
                roundRectPath2D(ctx, 19, 15, 42, 50, 5);
                const pg = ctx.createLinearGradient(0, 15, 0, 65);
                pg.addColorStop(0, '#FFFDF7');
                pg.addColorStop(1, '#E6D4B1');
                ctx.fillStyle = pg;
                ctx.fill();
                ctx.lineWidth = 1.2;
                ctx.strokeStyle = '#C89D54';
                ctx.stroke();

                ctx.shadowColor = 'transparent';
                roundRectPath2D(ctx, 14, 13, 52, 7.5, 3.8);
                ctx.fillStyle = goldGrad(12, 22);
                ctx.fill();
                roundRectPath2D(ctx, 14, 59.5, 52, 7.5, 3.8);
                ctx.fillStyle = goldGrad(58, 68);
                ctx.fill();

                ctx.strokeStyle = 'rgba(120, 84, 36, 0.58)';
                ctx.lineWidth = 1.8;
                ctx.beginPath();
                ctx.moveTo(26, 29);
                ctx.lineTo(53, 29);
                ctx.moveTo(26, 37);
                ctx.lineTo(48, 37);
                ctx.moveTo(26, 45);
                ctx.lineTo(41, 45);
                ctx.stroke();

                ctx.beginPath();
                ctx.arc(49, 49, 7.5, 0, Math.PI * 2);
                ctx.fillStyle = '#B81D3D';
                ctx.fill();
                ctx.lineWidth = 1.3;
                ctx.strokeStyle = '#FCECC4';
                ctx.stroke();
            } else if (kind === 'hint') {
                // Crisp Glossy Toy Lightbulb with Sharp Golden Rays (ZERO fuzzy radial glow!)
                ctx.strokeStyle = '#F59E0B';
                ctx.lineWidth = 3.0;
                ctx.lineCap = 'round';
                for (const ang of [-Math.PI * 0.82, -Math.PI * 0.5, -Math.PI * 0.18, Math.PI * 0.05, Math.PI * 0.95]) {
                    const r0 = 21;
                    const r1 = 27;
                    ctx.beginPath();
                    ctx.moveTo(cx + Math.cos(ang) * r0, 32 + Math.sin(ang) * r0);
                    ctx.lineTo(cx + Math.cos(ang) * r1, 32 + Math.sin(ang) * r1);
                    ctx.stroke();
                }

                ctx.beginPath();
                ctx.arc(cx, 32, 15.5, Math.PI * 0.78, Math.PI * 0.22, false);
                ctx.lineTo(cx + 7.5, 51);
                ctx.lineTo(cx - 7.5, 51);
                ctx.closePath();
                const bulb = ctx.createLinearGradient(0, 16, 0, 51);
                bulb.addColorStop(0, '#FFFBEB');
                bulb.addColorStop(0.55, '#7DD3FC');
                bulb.addColorStop(1, '#0284C7');
                ctx.fillStyle = bulb;
                ctx.fill();
                ctx.lineWidth = 2.0;
                ctx.strokeStyle = '#0B357A';
                ctx.stroke();

                ctx.shadowColor = 'transparent';
                roundRectPath2D(ctx, cx - 8, 51, 16, 11, 3.5);
                ctx.fillStyle = goldGrad(50, 63);
                ctx.fill();

                ctx.fillStyle = '#FFFBEB';
                ctx.beginPath();
                ctx.moveTo(cx, 22);
                ctx.lineTo(cx + 2.8, 29.5);
                ctx.lineTo(cx + 10, 32);
                ctx.lineTo(cx + 2.8, 34.5);
                ctx.lineTo(cx, 42);
                ctx.lineTo(cx - 2.8, 34.5);
                ctx.lineTo(cx - 10, 32);
                ctx.lineTo(cx - 2.8, 29.5);
                ctx.closePath();
                ctx.fill();
            } else if (kind === 'hammer') {
                // Artisan Walnut & Brushed-Brass Jeweler's Mallet
                ctx.save();
                ctx.translate(cx + 1, cy + 2);
                ctx.rotate(-0.6);

                roundRectPath2D(ctx, -4.5, -2, 9, 35, 4.2);
                const hdl = ctx.createLinearGradient(-4.5, 0, 4.5, 0);
                hdl.addColorStop(0, '#8C583A');
                hdl.addColorStop(0.5, '#59341F');
                hdl.addColorStop(1, '#331B0E');
                ctx.fillStyle = hdl;
                ctx.fill();
                ctx.lineWidth = 1.1;
                ctx.strokeStyle = '#E5C17A';
                ctx.stroke();

                ctx.shadowColor = 'transparent';
                roundRectPath2D(ctx, -6, 27, 12, 6, 3);
                ctx.fillStyle = goldGrad(24, 34);
                ctx.fill();

                roundRectPath2D(ctx, -22, -22, 44, 22, 6);
                const hd = ctx.createLinearGradient(0, -22, 0, 0);
                hd.addColorStop(0, '#B81D3D');
                hd.addColorStop(1, '#5E0B1D');
                ctx.fillStyle = hd;
                ctx.fill();
                ctx.lineWidth = 1.3;
                ctx.strokeStyle = '#F7DC9C';
                ctx.stroke();

                ctx.fillStyle = goldGrad(-23, 1);
                ctx.fillRect(-5, -21.5, 10, 21);
                roundRectPath2D(ctx, -24, -23, 8, 24, 3.5);
                ctx.fill();
                roundRectPath2D(ctx, 16, -23, 8, 24, 3.5);
                ctx.fill();
                ctx.restore();
            } else if (kind === 'sweep') {
                // Precision 4-Wing Emerald-Turquoise & Brushed-Gold Turbine Star
                ctx.save();
                ctx.translate(cx, cy);
                for (let arm = 0; arm < 4; arm++) {
                    ctx.save();
                    ctx.rotate((arm * Math.PI) / 2);
                    const g = ctx.createLinearGradient(0, -26, 20, 5);
                    g.addColorStop(0, '#ECFDF5');
                    g.addColorStop(0.45, '#34D399');
                    g.addColorStop(1, '#047857');
                    ctx.beginPath();
                    ctx.moveTo(0, -4);
                    ctx.bezierCurveTo(13, -27, 28, -13, 19, 6);
                    ctx.bezierCurveTo(16, -2, 9, -7, 0, -4);
                    ctx.closePath();
                    ctx.fillStyle = g;
                    ctx.fill();
                    ctx.lineWidth = 1.0;
                    ctx.strokeStyle = '#FCECC4';
                    ctx.stroke();
                    ctx.restore();
                }
                ctx.shadowColor = 'transparent';
                ctx.beginPath();
                ctx.arc(0, 0, 8, 0, Math.PI * 2);
                ctx.fillStyle = goldGrad(-8, 8);
                ctx.fill();
                ctx.restore();
            } else if (kind === 'undo') {
                // Clean Brushed Champagne-Gold Rewind Arc
                ctx.save();
                ctx.strokeStyle = goldGrad(16, 62);
                ctx.lineWidth = 5.5;
                ctx.beginPath();
                ctx.arc(cx + 2, cy + 3, 15.5, -Math.PI * 0.76, Math.PI * 0.42, false);
                ctx.stroke();

                ctx.fillStyle = '#FFF8E2';
                ctx.beginPath();
                ctx.moveTo(15, 27);
                ctx.lineTo(33, 16);
                ctx.lineTo(31, 37);
                ctx.closePath();
                ctx.fill();
                ctx.restore();
            } else if (kind === 'crown') {
                const cg = goldGrad(18, 60);
                ctx.beginPath();
                ctx.moveTo(15, 56);
                ctx.lineTo(12, 27);
                ctx.lineTo(27, 39);
                ctx.lineTo(cx, 19);
                ctx.lineTo(53, 39);
                ctx.lineTo(68, 27);
                ctx.lineTo(65, 56);
                ctx.closePath();
                ctx.fillStyle = cg;
                ctx.fill();
                ctx.lineWidth = 1.2;
                ctx.strokeStyle = '#FFFDF5';
                ctx.stroke();

                ctx.shadowColor = 'transparent';
                roundRectPath2D(ctx, 14, 52, 52, 7.5, 3.5);
                ctx.fillStyle = '#B88635';
                ctx.fill();

                ctx.beginPath();
                ctx.arc(cx, 43, 4.2, 0, Math.PI * 2);
                ctx.fillStyle = '#E11D48';
                ctx.fill();
            } else if (kind === 'settings') {
                ctx.save();
                ctx.translate(cx, cy);
                ctx.fillStyle = goldGrad(-24, 24);
                ctx.strokeStyle = '#FFF8E2';
                ctx.lineWidth = 1.0;
                ctx.beginPath();
                const teeth = 8;
                for (let i = 0; i < teeth * 2; i++) {
                    const r = i % 2 === 0 ? 24 : 18.5;
                    const a1 = (i * Math.PI) / teeth - 0.13;
                    const a2 = (i * Math.PI) / teeth + 0.13;
                    ctx.lineTo(Math.cos(a1) * r, Math.sin(a1) * r);
                    ctx.lineTo(Math.cos(a2) * r, Math.sin(a2) * r);
                }
                ctx.closePath();
                ctx.fill();
                ctx.stroke();

                ctx.shadowColor = 'transparent';
                ctx.beginPath();
                ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
                ctx.fillStyle = '#141926';
                ctx.fill();
                ctx.lineWidth = 1.6;
                ctx.strokeStyle = '#FCECC4';
                ctx.stroke();
                ctx.restore();
            } else if (kind === 'home') {
                ctx.fillStyle = goldGrad(16, 63);
                ctx.strokeStyle = '#FFF8E2';
                ctx.lineWidth = 1.0;
                ctx.beginPath();
                ctx.moveTo(cx, 16);
                ctx.lineTo(63, 38);
                ctx.lineTo(55, 38);
                ctx.lineTo(55, 62);
                ctx.lineTo(25, 62);
                ctx.lineTo(25, 38);
                ctx.lineTo(17, 38);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
                ctx.shadowColor = 'transparent';
                roundRectPath2D(ctx, cx - 5.5, 44, 11, 18, 3);
                ctx.fillStyle = '#24180B';
                ctx.fill();
            } else if (kind === 'play') {
                const g = ctx.createLinearGradient(22, 18, 60, 62);
                g.addColorStop(0, '#FFFFFF');
                g.addColorStop(1, '#F5E6C4');
                ctx.beginPath();
                ctx.moveTo(25, 18);
                ctx.lineTo(60, 40);
                ctx.lineTo(25, 62);
                ctx.closePath();
                ctx.fillStyle = g;
                ctx.fill();
            } else if (kind === 'video') {
                roundRectPath2D(ctx, 13, 23, 39, 34, 7);
                ctx.fillStyle = goldGrad(22, 58);
                ctx.fill();
                ctx.beginPath();
                ctx.moveTo(52, 33);
                ctx.lineTo(66, 25);
                ctx.lineTo(66, 55);
                ctx.lineTo(52, 47);
                ctx.closePath();
                ctx.fill();
                ctx.shadowColor = 'transparent';
                ctx.fillStyle = '#261808';
                ctx.beginPath();
                ctx.moveTo(28, 32);
                ctx.lineTo(41, 40);
                ctx.lineTo(28, 48);
                ctx.closePath();
                ctx.fill();
            } else if (kind === 'music') {
                // Brushed Champagne-Gold Beamed Eighth Notes
                ctx.fillStyle = goldGrad(14, 66);
                ctx.strokeStyle = '#FFF8E2';
                ctx.lineWidth = 1.0;
                ctx.beginPath();
                ctx.moveTo(30, 52);
                ctx.lineTo(30, 21);
                ctx.lineTo(59, 15);
                ctx.lineTo(59, 46);
                ctx.lineTo(53.5, 46);
                ctx.lineTo(53.5, 22.5);
                ctx.lineTo(35.5, 26.2);
                ctx.lineTo(35.5, 52);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();

                ctx.beginPath();
                ctx.ellipse(26.5, 54, 9, 6.8, -0.3, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                ctx.beginPath();
                ctx.ellipse(50, 48, 9, 6.8, -0.3, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
            } else if (kind === 'vibrate') {
                // Luxury Brushed-Gold Phone Silhouette with Tactile Pulse Waves
                roundRectPath2D(ctx, 27, 16, 26, 48, 5.5);
                ctx.fillStyle = goldGrad(16, 64);
                ctx.fill();
                ctx.lineWidth = 1.1;
                ctx.strokeStyle = '#FFF8E2';
                ctx.stroke();
                ctx.shadowColor = 'transparent';
                roundRectPath2D(ctx, 31, 22, 18, 32, 2.5);
                ctx.fillStyle = '#141926';
                ctx.fill();
                ctx.fillStyle = '#FCECC4';
                ctx.beginPath();
                ctx.arc(cx, 58.5, 2.2, 0, Math.PI * 2);
                ctx.fill();

                ctx.strokeStyle = '#F7DC9C';
                ctx.lineWidth = 2.6;
                for (const sgn of [-1, 1]) {
                    ctx.beginPath();
                    ctx.moveTo(cx + sgn * 19, 27);
                    ctx.lineTo(cx + sgn * 23, 33.5);
                    ctx.lineTo(cx + sgn * 19, 40);
                    ctx.lineTo(cx + sgn * 23, 46.5);
                    ctx.lineTo(cx + sgn * 19, 53);
                    ctx.stroke();
                }
            } else if (kind === 'quality') {
                // Faceted Diamond Horology Sparkle Gem
                const g = ctx.createLinearGradient(16, 12, 64, 68);
                g.addColorStop(0, '#FFFFFF');
                g.addColorStop(0.45, '#7DD3FC');
                g.addColorStop(1, '#1D4ED8');
                ctx.beginPath();
                ctx.moveTo(cx, 11);
                ctx.lineTo(48, 32);
                ctx.lineTo(69, cy);
                ctx.lineTo(48, 48);
                ctx.lineTo(cx, 69);
                ctx.lineTo(32, 48);
                ctx.lineTo(11, cy);
                ctx.lineTo(32, 32);
                ctx.closePath();
                ctx.fillStyle = g;
                ctx.fill();
                ctx.lineWidth = 1.3;
                ctx.strokeStyle = '#FCECC4';
                ctx.stroke();
                ctx.shadowColor = 'transparent';
                ctx.fillStyle = '#FFFDF5';
                ctx.beginPath();
                ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
                ctx.fill();
            } else if (kind === 'trophy') {
                // Sculpted Royal Champagne-Gold Chalice Trophy
                ctx.strokeStyle = goldGrad(16, 52);
                ctx.lineWidth = 4.2;
                ctx.beginPath();
                ctx.arc(22, 31, 9, Math.PI * 0.55, Math.PI * 1.45);
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(58, 31, 9, -Math.PI * 0.45, Math.PI * 0.45);
                ctx.stroke();

                ctx.fillStyle = goldGrad(14, 62);
                ctx.strokeStyle = '#FFF8E2';
                ctx.lineWidth = 1.1;
                ctx.beginPath();
                ctx.moveTo(22, 16);
                ctx.lineTo(58, 16);
                ctx.lineTo(54, 38);
                ctx.quadraticCurveTo(52, 50, cx, 50);
                ctx.quadraticCurveTo(28, 50, 26, 38);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();

                ctx.shadowColor = 'transparent';
                ctx.fillRect(cx - 4, 49, 8, 10);
                roundRectPath2D(ctx, 25, 58, 30, 7, 3.2);
                ctx.fill();
                ctx.stroke();
            } else if (kind === 'steps') {
                // Twin Precision Sliding Chevron Emblem (represents moves/strides!)
                ctx.fillStyle = goldGrad(14, 66);
                ctx.strokeStyle = '#FFF8E2';
                ctx.lineWidth = 1.1;
                for (const dx of [-10, 8]) {
                    ctx.beginPath();
                    ctx.moveTo(cx + dx - 8, 20);
                    ctx.lineTo(cx + dx + 2, 20);
                    ctx.lineTo(cx + dx + 14, cy);
                    ctx.lineTo(cx + dx + 2, 60);
                    ctx.lineTo(cx + dx - 8, 60);
                    ctx.lineTo(cx + dx + 4, cy);
                    ctx.closePath();
                    ctx.fill();
                    ctx.stroke();
                }
            } else if (kind === 'cube') {
                // Miniature 3D Studded Jewel Toy Brick
                roundRectPath2D(ctx, 16, 20, 48, 44, 10);
                const bg = ctx.createLinearGradient(16, 20, 64, 64);
                bg.addColorStop(0, '#FF6B7E');
                bg.addColorStop(0.55, '#E11D48');
                bg.addColorStop(1, '#881337');
                ctx.fillStyle = bg;
                ctx.fill();
                ctx.lineWidth = 1.5;
                ctx.strokeStyle = '#FCECC4';
                ctx.stroke();

                ctx.shadowColor = 'transparent';
                for (const [sx, sy] of [
                    [31, 34],
                    [49, 34],
                    [31, 50],
                    [49, 50],
                ]) {
                    ctx.beginPath();
                    ctx.arc(sx, sy + 1.5, 6.2, 0, Math.PI * 2);
                    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
                    ctx.fill();
                    ctx.beginPath();
                    ctx.arc(sx, sy, 5.8, 0, Math.PI * 2);
                    ctx.fillStyle = '#FDA4AF';
                    ctx.fill();
                    ctx.lineWidth = 0.9;
                    ctx.strokeStyle = '#FFF1F2';
                    ctx.stroke();
                }
            } else if (kind === 'lock') {
                // Miniature Brushed-Gold Vault Lock Icon
                ctx.strokeStyle = '#E6ECF8';
                ctx.lineWidth = 5;
                ctx.beginPath();
                ctx.arc(cx, 30, 11, Math.PI, 0);
                ctx.stroke();

                roundRectPath2D(ctx, 21, 31, 38, 30, 7);
                ctx.fillStyle = goldGrad(30, 62);
                ctx.fill();
                ctx.lineWidth = 1.1;
                ctx.strokeStyle = '#FFF8E2';
                ctx.stroke();
                ctx.shadowColor = 'transparent';
                ctx.fillStyle = '#24180B';
                ctx.beginPath();
                ctx.arc(cx, 44, 4, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillRect(cx - 2, 46, 4, 8);
            } else if (kind === 'ice') {
                // Faceted Sapphire Frost Crystal
                const cg = ctx.createLinearGradient(18, 12, 62, 68);
                cg.addColorStop(0, '#F0F9FF');
                cg.addColorStop(0.45, '#38BDF8');
                cg.addColorStop(1, '#0369A1');
                ctx.beginPath();
                ctx.moveTo(cx, 12);
                ctx.lineTo(59, 26);
                ctx.lineTo(59, 54);
                ctx.lineTo(cx, 68);
                ctx.lineTo(21, 54);
                ctx.lineTo(21, 26);
                ctx.closePath();
                ctx.fillStyle = cg;
                ctx.fill();
                ctx.lineWidth = 1.5;
                ctx.strokeStyle = '#E0F2FE';
                ctx.stroke();

                ctx.shadowColor = 'transparent';
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
                ctx.lineWidth = 2.2;
                ctx.beginPath();
                ctx.moveTo(cx, 20);
                ctx.lineTo(cx, 60);
                ctx.moveTo(27, 31);
                ctx.lineTo(53, 49);
                ctx.moveTo(53, 31);
                ctx.lineTo(27, 49);
                ctx.stroke();
            }
        });

        if (tex) this._uiIcons.set(kind, tex);
        return tex;
    }

    /**
     * Bakes a seamless, connected 2.5D polyomino block sprite at 2x Retina resolution!
     */
    public getConnectedPolyominoSprite(
        cells: readonly GridCoord[],
        cellSize: number,
        color: BrickColor,
        dir: BrickDir,
        finishId: BrickFinishId,
        isSlideStop: boolean,
        highlighted: boolean
    ): BakedPolyominoSprite | null {
        if (cells.length === 0) return null;

        let minR = cells[0].r;
        let maxR = cells[0].r;
        let minC = cells[0].c;
        let maxC = cells[0].c;
        for (let i = 1; i < cells.length; i++) {
            if (cells[i].r < minR) minR = cells[i].r;
            if (cells[i].r > maxR) maxR = cells[i].r;
            if (cells[i].c < minC) minC = cells[i].c;
            if (cells[i].c > maxC) maxC = cells[i].c;
        }

        const localCells = cells
            .map((c) => ({ r: c.r - minR, c: c.c - minC }))
            .sort((a, b) => (a.r !== b.r ? a.r - b.r : a.c - b.c));
        const sig = localCells.map((c) => `${c.r},${c.c}`).join(';');
        const qCs = Math.max(24, Math.round(cellSize));
        const key = `${sig}|${qCs}|${color}|${dir}|${finishId}|${isSlideStop ? 1 : 0}|${highlighted ? 1 : 0}`;

        const hit = this._polySprites.get(key);
        const spanCols = maxC - minC + 1;
        const spanRows = maxR - minR + 1;
        const spanW = spanCols * cellSize;
        const spanH = spanRows * cellSize;
        if (hit) {
            return { tex: hit.tex, minR, minC, spanW, spanH, padBottom: hit.padBottom };
        }

        if (this._polySprites.size > 128) {
            this._polySprites.clear();
        }

        const pal = BRICK_PALETTE[color];
        const finish = BRICK_FINISHES.find((f) => f.id === finishId) ?? BRICK_FINISHES[0];
        const hasCell = (r: number, c: number): boolean => {
            for (let i = 0; i < localCells.length; i++) {
                if (localCells[i].r === r && localCells[i].c === c) return true;
            }
            return false;
        };

        const isSoftToy = finishId === 'lego_stud';
        const scale = 2;
        const padBottom = isSoftToy ? 10 : 4;
        const tex = bakeCanvasToLayaTexture(
            Math.round(spanW * scale),
            Math.round((spanH + padBottom) * scale),
            (ctx) => {
                ctx.scale(scale, scale);

                const gap = isSoftToy
                    ? Math.max(2.0, Math.min(3.2, cellSize * 0.042))
                    : Math.max(1.7, Math.min(2.6, cellSize * 0.036));
                const lipH = isSoftToy
                    ? Math.max(6.2, Math.min(12.2, cellSize * 0.145))
                    : Math.max(4.4, Math.min(8.5, cellSize * 0.1));
                const outerR = isSoftToy
                    ? Math.max(9.5, Math.min(26, cellSize * 0.275))
                    : Math.max(7.5, Math.min(24, cellSize * 0.22));

                const traceUnion = (yOffset: number, inset: number): void => {
                    ctx.beginPath();
                    for (let i = 0; i < localCells.length; i++) {
                        const { r, c } = localCells[i];
                        const nbT = hasCell(r - 1, c);
                        const nbB = hasCell(r + 1, c);
                        const nbL = hasCell(r, c - 1);
                        const nbR = hasCell(r, c + 1);

                        const x0 = c * cellSize + (nbL ? -0.6 : gap + inset);
                        const x1 = (c + 1) * cellSize - (nbR ? -0.6 : gap + inset);
                        const y0 = r * cellSize + (nbT ? -0.6 : gap + inset) + yOffset;
                        const y1 = (r + 1) * cellSize - (nbB ? -0.6 : gap + lipH + inset) + yOffset;

                        const rad = Math.max(3, outerR - inset * 0.72);
                        const rTL = !nbT && !nbL ? rad : 0;
                        const rTR = !nbT && !nbR ? rad : 0;
                        const rBR = !nbB && !nbR ? rad : 0;
                        const rBL = !nbB && !nbL ? rad : 0;

                        appendSelectiveRoundRectSubpath(
                            ctx,
                            x0,
                            y0,
                            Math.max(2, x1 - x0),
                            Math.max(2, y1 - y0),
                            rTL,
                            rTR,
                            rBR,
                            rBL
                        );
                    }
                    ctx.fill();
                };

                if (isSoftToy) {
                    // 1. Grounded Soft Contact Shadow seated inside recessed teal pocket
                    ctx.save();
                    ctx.shadowColor = 'rgba(3, 22, 31, 0.48)';
                    ctx.shadowBlur = 5.5;
                    ctx.shadowOffsetX = 0.8;
                    ctx.shadowOffsetY = 2.8;
                    ctx.fillStyle = pal.lipDark;
                    traceUnion(lipH, 0.2);
                    ctx.restore();

                    // 2. Sculpted 3D Rounded Silicone/ABS Sidewall Thickness
                    const sideGrad = ctx.createLinearGradient(0, gap + lipH, 0, spanH);
                    sideGrad.addColorStop(0, pal.lipDark);
                    sideGrad.addColorStop(0.75, pal.lipDark);
                    sideGrad.addColorStop(1, pal.inlayShadow);
                    ctx.fillStyle = sideGrad;
                    traceUnion(lipH, 0);

                    // Subtle matte tabletop bounce along lower-front plastic chamfer
                    const bounceGrad = ctx.createLinearGradient(0, spanH - lipH - 2, 0, spanH);
                    bounceGrad.addColorStop(0, 'rgba(255, 252, 244, 0)');
                    bounceGrad.addColorStop(0.78, 'rgba(255, 252, 244, 0.09)');
                    bounceGrad.addColorStop(1, 'rgba(0, 0, 0, 0.12)');
                    ctx.fillStyle = bounceGrad;
                    traceUnion(lipH, 0.6);

                    // 3. Full Pillowy Matte-Satin Top Face (ZERO harsh wireframe outer stroke!)
                    const faceGrad = ctx.createLinearGradient(gap, gap, spanW - gap, spanH - lipH);
                    faceGrad.addColorStop(0, pal.faceTop);
                    faceGrad.addColorStop(0.58, pal.faceBot);
                    faceGrad.addColorStop(1, pal.faceBot);
                    ctx.fillStyle = faceGrad;
                    traceUnion(0, 0);

                    // 4. Unified Top-Left Studio Softbox Diffusion & Rounded Shoulder Falloff
                    const softbox = ctx.createLinearGradient(gap, gap, spanW * 0.78, spanH - lipH);
                    softbox.addColorStop(0, highlighted ? 'rgba(255, 253, 242, 0.34)' : 'rgba(255, 253, 246, 0.24)');
                    softbox.addColorStop(0.36, highlighted ? 'rgba(255, 253, 242, 0.14)' : 'rgba(255, 253, 246, 0.06)');
                    softbox.addColorStop(0.72, 'rgba(255, 253, 246, 0)');
                    softbox.addColorStop(1, 'rgba(8, 28, 38, 0.12)');
                    ctx.fillStyle = softbox;
                    traceUnion(0, 0);

                    // Soft curved vertical cushion wrap (smooth dome shoulder, zero abrupt top stripe!)
                    const pillowInset = Math.max(2.0, Math.min(3.8, cellSize * 0.048));
                    const cushion = ctx.createLinearGradient(0, gap, 0, spanH - lipH - gap);
                    cushion.addColorStop(0, 'rgba(255, 253, 246, 0.18)');
                    cushion.addColorStop(0.24, 'rgba(255, 253, 246, 0.04)');
                    cushion.addColorStop(0.76, 'rgba(10, 30, 42, 0.02)');
                    cushion.addColorStop(1, 'rgba(10, 30, 42, 0.18)');
                    ctx.fillStyle = cushion;
                    traceUnion(0.3, pillowInset);

                    // Whisper-soft top-edge satin catchlight on true top-exposed cells
                    const sheenA = highlighted ? 0.36 : 0.22;
                    for (let i = 0; i < localCells.length; i++) {
                        const { r, c } = localCells[i];
                        if (!hasCell(r - 1, c)) {
                            const nbL = hasCell(r, c - 1);
                            const nbR = hasCell(r, c + 1);
                            const x0 = c * cellSize + (nbL ? 0 : gap + Math.max(6, outerR * 0.45));
                            const x1 = (c + 1) * cellSize - (nbR ? 0 : gap + Math.max(6, outerR * 0.45));
                            const y0 = r * cellSize + gap + 2.4;
                            const hStrip = Math.max(2.2, Math.min(3.6, cellSize * 0.044));
                            const stripG = ctx.createLinearGradient(0, y0, 0, y0 + hStrip);
                            stripG.addColorStop(0, `rgba(255, 253, 246, ${sheenA.toFixed(2)})`);
                            stripG.addColorStop(1, 'rgba(255, 253, 246, 0)');
                            ctx.fillStyle = stripG;
                            roundRectPath2D(ctx, x0, y0, Math.max(4, x1 - x0), hStrip, hStrip * 0.5);
                            ctx.fill();
                        }
                    }

                    // Gentle warm cream contour lift only when actively hovered/hinted
                    if (highlighted) {
                        ctx.fillStyle = 'rgba(255, 251, 232, 0.14)';
                        traceUnion(0, 0);
                    }
                } else {
                    // 1. Solid 3D Extruded Bottom Lip (`lipDark`)
                    ctx.fillStyle = pal.lipDark;
                    traceUnion(lipH, 0);

                    // 2. Outer Rim Base (`rimLight` or bright gold highlight when hovered/hinted)
                    ctx.fillStyle = highlighted ? '#FFFBEB' : pal.rimLight;
                    traceUnion(0, 0);

                    // 3. Continuous Full-Polyomino Satin Top Face Gradient
                    const grad = ctx.createLinearGradient(0, gap, 0, spanH - gap);
                    grad.addColorStop(0, pal.faceTop);
                    grad.addColorStop(1, pal.faceBot);
                    ctx.fillStyle = grad;
                    traceUnion(0.6, 1.6);

                    // 4. Tactile Top Specular Gloss Strip on True Top-Exposed Cell Edges
                    ctx.fillStyle = `rgba(255, 255, 255, ${(finish.glossAlpha + (highlighted ? 0.14 : 0)).toFixed(2)})`;
                    for (let i = 0; i < localCells.length; i++) {
                        const { r, c } = localCells[i];
                        if (!hasCell(r - 1, c)) {
                            const nbL = hasCell(r, c - 1);
                            const nbR = hasCell(r, c + 1);
                            const x0 = c * cellSize + (nbL ? 0 : gap + 6);
                            const x1 = (c + 1) * cellSize - (nbR ? 0 : gap + 6);
                            const y0 = r * cellSize + gap + 2.2;
                            roundRectPath2D(ctx, x0, y0, Math.max(4, x1 - x0), 4.5, 2.25);
                            ctx.fill();
                        }
                    }
                }

                // 5A. Plump 3D Injection-Molded LEGO Cylindrical Studs on EVERY Cell!
                if (finish.hasLegoStuds) {
                    const studR = Math.max(7.5, cellSize * 0.242);
                    const skirtDrop = Math.max(2.0, cellSize * 0.046);
                    for (let i = 0; i < localCells.length; i++) {
                        const { r, c } = localCells[i];
                        const scx = (c + 0.5) * cellSize;
                        const scy = (r + 0.455) * cellSize;

                        ctx.beginPath();
                        ctx.arc(scx + 1.2, scy + skirtDrop + 2.2, studR + 1.2, 0, Math.PI * 2);
                        ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
                        ctx.fill();

                        ctx.beginPath();
                        ctx.arc(scx, scy + skirtDrop, studR, 0, Math.PI * 2);
                        ctx.fillStyle = pal.studSide;
                        ctx.fill();

                        const studGrad = ctx.createLinearGradient(scx - studR, scy - studR, scx + studR * 0.6, scy + studR);
                        studGrad.addColorStop(0, pal.studTop);
                        studGrad.addColorStop(0.65, pal.faceTop);
                        studGrad.addColorStop(1, pal.faceBot);
                        ctx.beginPath();
                        ctx.arc(scx, scy, studR, 0, Math.PI * 2);
                        ctx.fillStyle = studGrad;
                        ctx.fill();

                        ctx.lineWidth = 1.2;
                        ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
                        ctx.stroke();

                        ctx.beginPath();
                        ctx.arc(scx, scy, studR * 0.74, Math.PI * 1.12, Math.PI * 1.72);
                        ctx.lineWidth = 2.4;
                        ctx.lineCap = 'round';
                        ctx.strokeStyle = 'rgba(255, 255, 255, 0.58)';
                        ctx.stroke();
                    }
                }

                // 5B. Delicate Woodgrain Fibers (for Satin Wood / Royal Gilt finishes)
                if (finish.woodGrainAlpha > 0.01) {
                    ctx.strokeStyle = `rgba(255, 250, 240, ${finish.woodGrainAlpha.toFixed(2)})`;
                    ctx.lineWidth = 1.1;
                    for (let i = 0; i < localCells.length; i++) {
                        const { r, c } = localCells[i];
                        const cx = c * cellSize + cellSize * 0.5;
                        const cy = r * cellSize + cellSize * 0.46;
                        ctx.beginPath();
                        ctx.moveTo(cx - cellSize * 0.26, cy - 8);
                        ctx.quadraticCurveTo(cx, cy - 11, cx + cellSize * 0.26, cy - 8);
                        ctx.moveTo(cx - cellSize * 0.24, cy + 10);
                        ctx.quadraticCurveTo(cx, cy + 13, cx + cellSize * 0.24, cy + 10);
                        ctx.stroke();
                    }
                }

                // Subtle molded bevel contour between connected cells
                if (localCells.length >= 2 && finishId !== 'lego_stud') {
                    for (let i = 0; i < localCells.length; i++) {
                        const { r, c } = localCells[i];
                        if (hasCell(r, c + 1)) {
                            const seamX = (c + 1) * cellSize;
                            const y0 = r * cellSize + gap + 7;
                            const y1 = (r + 1) * cellSize - gap - lipH - 5;
                            ctx.strokeStyle = 'rgba(0, 0, 0, 0.08)';
                            ctx.lineWidth = 1;
                            ctx.beginPath();
                            ctx.moveTo(seamX - 0.5, y0);
                            ctx.lineTo(seamX - 0.5, y1);
                            ctx.stroke();
                            ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
                            ctx.beginPath();
                            ctx.moveTo(seamX + 0.5, y0);
                            ctx.lineTo(seamX + 0.5, y1);
                            ctx.stroke();
                        }
                        if (hasCell(r + 1, c)) {
                            const seamY = (r + 1) * cellSize - lipH * 0.45;
                            const x0 = c * cellSize + gap + 7;
                            const x1 = (c + 1) * cellSize - gap - 7;
                            ctx.strokeStyle = 'rgba(0, 0, 0, 0.08)';
                            ctx.lineWidth = 1;
                            ctx.beginPath();
                            ctx.moveTo(x0, seamY - 0.5);
                            ctx.lineTo(x1, seamY - 0.5);
                            ctx.stroke();
                            ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
                            ctx.beginPath();
                            ctx.moveTo(x0, seamY + 0.5);
                            ctx.lineTo(x1, seamY + 0.5);
                            ctx.stroke();
                        }
                    }
                }

                // 6. Slide-Stop Soft Molded Cream-Ivory Guide Grooves
                if (isSlideStop) {
                    const railThick = Math.max(3.2, Math.min(4.6, cellSize * 0.056));
                    for (let i = 0; i < localCells.length; i++) {
                        const { r, c } = localCells[i];
                        const x0 = c * cellSize + (hasCell(r, c - 1) ? 0 : gap + 8);
                        const x1 = (c + 1) * cellSize - (hasCell(r, c + 1) ? 0 : gap + 8);
                        const y0 = r * cellSize + (hasCell(r - 1, c) ? 0 : gap + 8);
                        const y1 = (r + 1) * cellSize - (hasCell(r + 1, c) ? 0 : gap + lipH + 6);
                        const drawGroove = (gx: number, gy: number, gw: number, gh: number) => {
                            ctx.fillStyle = 'rgba(8, 34, 44, 0.24)';
                            roundRectPath2D(ctx, gx, gy + 1.1, gw, gh, railThick * 0.5);
                            ctx.fill();
                            ctx.fillStyle = isSoftToy ? 'rgba(255, 250, 236, 0.64)' : 'rgba(254, 240, 138, 0.78)';
                            roundRectPath2D(ctx, gx, gy, gw, gh, railThick * 0.5);
                            ctx.fill();
                        };
                        if (dir === 1 || dir === 3) {
                            const ry1 = r * cellSize + cellSize * 0.18;
                            const ry2 = r * cellSize + cellSize * 0.68;
                            drawGroove(x0, ry1, Math.max(4, x1 - x0), railThick);
                            drawGroove(x0, ry2, Math.max(4, x1 - x0), railThick);
                        } else {
                            const rx1 = c * cellSize + cellSize * 0.18;
                            const rx2 = c * cellSize + cellSize * 0.68;
                            drawGroove(rx1, y0, railThick, Math.max(4, y1 - y0));
                            drawGroove(rx2, y0, railThick, Math.max(4, y1 - y0));
                        }
                    }
                }
            }
        );

        if (!tex) return null;
        const entry: BakedPolyominoSprite = { tex, minR, minC, spanW, spanH, padBottom };
        this._polySprites.set(key, entry);
        return entry;
    }

    private readonly arrows = new Map<number, Laya.Texture>();

    public getToyArrow(dir: number): Laya.Texture | null {
        const cached = this.arrows.get(dir);
        if (cached) return cached;
        const tex = bakeCanvasToLayaTexture(96, 96, (ctx) => {
            ctx.save();
            ctx.translate(48, 46);
            ctx.rotate((dir * Math.PI) / 2);

            // Soft recessed warm-teal shadow under raised creamy silicone arrow
            ctx.beginPath();
            ctx.moveTo(-24, 1);
            ctx.lineTo(0, -24);
            ctx.lineTo(24, 1);
            ctx.moveTo(0, -21);
            ctx.lineTo(0, 26);
            ctx.strokeStyle = '#FCF7EC';
            ctx.lineWidth = 17.5;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.shadowColor = 'rgba(10, 42, 54, 0.34)';
            ctx.shadowBlur = 4.5;
            ctx.shadowOffsetX = 0.8;
            ctx.shadowOffsetY = 3.8;
            ctx.stroke();

            // Subtle creamy top highlight so arrow looks molded & tactile
            ctx.shadowColor = 'transparent';
            ctx.beginPath();
            ctx.moveTo(-22, 0);
            ctx.lineTo(0, -22);
            ctx.lineTo(22, 0);
            ctx.moveTo(0, -19);
            ctx.lineTo(0, 24);
            ctx.strokeStyle = '#FFFDF8';
            ctx.lineWidth = 12.5;
            ctx.stroke();
            ctx.restore();
        });
        if (tex) this.arrows.set(dir, tex);
        return tex;
    }

    public getBackdrop(themeId: WorkshopThemeId): Laya.Texture | null {
        const cached = this._backdrops.get(themeId);
        if (cached) return cached;
        const spec = WORKSHOP_THEME_MAP[themeId] ?? WORKSHOP_THEME_MAP.lego_midnight;
        const isSky = themeId === 'lego_midnight';
        const tex = bakeCanvasToLayaTexture(720, 1280, (ctx, w, h) => {
            // 1. Unified Top-Left Studio Light Sweep (Baby-Blue Toy Studio for default theme)
            const lin = isSky
                ? ctx.createLinearGradient(0, 0, w * 0.45, h)
                : ctx.createLinearGradient(0, 0, 0, h);
            lin.addColorStop(0, isSky ? '#BCE0F2' : spec.backdropTop);
            lin.addColorStop(0.52, isSky ? '#AED6EC' : spec.panelTop);
            lin.addColorStop(1, isSky ? '#9CC9E5' : spec.backdropBot);
            ctx.fillStyle = lin;
            ctx.fillRect(0, 0, w, h);

            if (isSky) return;
            // 2. Signature Top-Grossing IAA 16-Ray Soft Radial Sunburst (Royal Match / Color Block Jam!)
            const cx = w * 0.5;
            const cy = h * 0.36;
            const rayR = Math.hypot(w, h);
            ctx.save();
            const rayMask = ctx.createRadialGradient(cx, cy, 40, cx, cy, rayR * 0.78);
            rayMask.addColorStop(0, isSky ? 'rgba(255, 255, 255, 0.14)' : 'rgba(255, 244, 214, 0.09)');
            rayMask.addColorStop(0.55, isSky ? 'rgba(220, 244, 255, 0.065)' : 'rgba(255, 236, 200, 0.04)');
            rayMask.addColorStop(1, 'rgba(255, 255, 255, 0)');
            ctx.fillStyle = rayMask;
            const rayCount = 16;
            for (let i = 0; i < rayCount; i++) {
                const a0 = (i * 2 * Math.PI) / rayCount;
                const a1 = a0 + Math.PI / rayCount;
                ctx.beginPath();
                ctx.moveTo(cx, cy);
                ctx.arc(cx, cy, rayR, a0, a1);
                ctx.closePath();
                ctx.fill();
            }
            ctx.restore();

            // 3. Clean Vertical Depth Framing (ZERO blurry halo blobs or fuzzy bokeh circles!)
            const depthShade = ctx.createLinearGradient(0, 0, 0, h);
            depthShade.addColorStop(0, isSky ? 'rgba(255, 255, 255, 0.06)' : 'rgba(255, 245, 220, 0.04)');
            depthShade.addColorStop(0.65, 'rgba(0, 0, 0, 0)');
            depthShade.addColorStop(1, isSky ? 'rgba(8, 28, 86, 0.22)' : 'rgba(14, 6, 3, 0.26)');
            ctx.fillStyle = depthShade;
            ctx.fillRect(0, 0, w, h);
        });
        if (tex) this._backdrops.set(themeId, tex);
        return tex;
    }

    /**
     * 3 Razor-Sharp Hard-Edged Toy/Vector Particle Textures (`streak`, `spark`, `shard`).
     * ZERO blurry Gaussian halos, ZERO soft glow orbs, ZERO smoky puffs — pure crisp commercial craft!
     */
    public getParticleSprite(kind: ParticleSpriteKind): Laya.Texture | null {
        const cached = this._particleSprites.get(kind);
        if (cached) return cached;

        const tex =
            kind === 'streak'
                ? bakeCanvasToLayaTexture(128, 36, (ctx, w, h) => {
                      const cy = h * 0.5;
                      // Crisp tapered glossy anime/casual speed blade (hard silhouette, zero blurry halo!)
                      const bodyG = ctx.createLinearGradient(6, cy, w - 6, cy);
                      bodyG.addColorStop(0, 'rgba(255, 255, 255, 0)');
                      bodyG.addColorStop(0.28, 'rgba(255, 255, 255, 0.65)');
                      bodyG.addColorStop(0.75, 'rgba(255, 255, 255, 0.98)');
                      bodyG.addColorStop(1, 'rgba(255, 255, 255, 1)');

                      ctx.beginPath();
                      ctx.moveTo(6, cy);
                      ctx.lineTo(w - 22, cy - h * 0.34);
                      ctx.lineTo(w - 4, cy);
                      ctx.lineTo(w - 22, cy + h * 0.34);
                      ctx.closePath();
                      ctx.fillStyle = bodyG;
                      ctx.fill();

                      // Crisp inner specular ridge
                      ctx.beginPath();
                      ctx.moveTo(28, cy);
                      ctx.lineTo(w - 20, cy - h * 0.14);
                      ctx.lineTo(w - 7, cy);
                      ctx.lineTo(w - 20, cy + h * 0.14);
                      ctx.closePath();
                      ctx.fillStyle = '#FFFFFF';
                      ctx.fill();
                  })
                : bakeCanvasToLayaTexture(96, 96, (ctx, w, h) => {
                      const cx = w * 0.5;
                      const cy = h * 0.5;
                      if (kind === 'spark') {
                          // Razor-sharp faceted 4-point diamond star (ZERO blurry radial halo!)
                          ctx.beginPath();
                          ctx.moveTo(cx, 6);
                          ctx.lineTo(cx + 10, cy - 10);
                          ctx.lineTo(w - 6, cy);
                          ctx.lineTo(cx + 10, cy + 10);
                          ctx.lineTo(cx, h - 6);
                          ctx.lineTo(cx - 10, cy + 10);
                          ctx.lineTo(6, cy);
                          ctx.lineTo(cx - 10, cy - 10);
                          ctx.closePath();
                          ctx.fillStyle = '#FFFFFF';
                          ctx.fill();
                          ctx.lineWidth = 3.0;
                          ctx.lineJoin = 'round';
                          ctx.strokeStyle = 'rgba(12, 32, 82, 0.36)';
                          ctx.stroke();

                          // Crisp top-left / bottom-right faceted crystal bevel
                          ctx.beginPath();
                          ctx.moveTo(cx, 12);
                          ctx.lineTo(cx + 7, cy - 7);
                          ctx.lineTo(cx, cy);
                          ctx.lineTo(cx - 7, cy - 7);
                          ctx.closePath();
                          ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
                          ctx.fill();
                          ctx.beginPath();
                          ctx.moveTo(cx, h - 12);
                          ctx.lineTo(cx + 7, cy + 7);
                          ctx.lineTo(cx, cy);
                          ctx.lineTo(cx - 7, cy + 7);
                          ctx.closePath();
                          ctx.fillStyle = 'rgba(205, 224, 255, 0.52)';
                          ctx.fill();
                      } else {
                          // Crisp faceted 3D diamond/confetti shard with sharp specular edge
                          ctx.save();
                          ctx.translate(cx, cy);
                          ctx.beginPath();
                          ctx.moveTo(0, -34);
                          ctx.lineTo(24, -4);
                          ctx.lineTo(0, 34);
                          ctx.lineTo(-24, -4);
                          ctx.closePath();
                          const fg = ctx.createLinearGradient(-20, -30, 20, 30);
                          fg.addColorStop(0, '#FFFFFF');
                          fg.addColorStop(0.55, '#EEF6FF');
                          fg.addColorStop(1, '#BDD8FF');
                          ctx.fillStyle = fg;
                          ctx.fill();
                          ctx.lineWidth = 3.2;
                          ctx.lineJoin = 'round';
                          ctx.strokeStyle = 'rgba(10, 26, 72, 0.38)';
                          ctx.stroke();

                          // Bright upper specular facet
                          ctx.beginPath();
                          ctx.moveTo(0, -30);
                          ctx.lineTo(18, -5);
                          ctx.lineTo(0, 4);
                          ctx.lineTo(-18, -5);
                          ctx.closePath();
                          ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
                          ctx.fill();
                          ctx.restore();
                      }
                  });

        if (tex) this._particleSprites.set(kind, tex);
        return tex;
    }

    /**
     * Pre-baked 1:1 Original Silky Directional Tapered Wake Ribbon (`160x64` horizontal linear fade).
     * Tail (`x=0`) smoothly tapers to 0% opacity; head (`x=160`) carries saturated luminous curtain +
     * twin crisp stud-aligned white specular streamers — ZERO hard stick cuts & ZERO circular glow blobs!
     */
    public getWakeRibbonTex(): Laya.Texture | null {
        if (this._wakeRibbonTex) return this._wakeRibbonTex;
        this._wakeRibbonTex = bakeCanvasToLayaTexture(160, 64, (ctx, w, h) => {
            // 1. Directional linear-gradient light-curtain (transparent tail -> silky bright head)
            const bodyGrad = ctx.createLinearGradient(0, 0, w, 0);
            bodyGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
            bodyGrad.addColorStop(0.28, 'rgba(255, 255, 255, 0.14)');
            bodyGrad.addColorStop(0.72, 'rgba(255, 255, 255, 0.42)');
            bodyGrad.addColorStop(0.94, 'rgba(255, 255, 255, 0.62)');
            bodyGrad.addColorStop(1, 'rgba(255, 255, 255, 0.72)');

            // Soft top/bottom lane edge fade via vertical clip mask so neighboring lanes blend seamlessly
            ctx.save();
            ctx.fillStyle = bodyGrad;
            ctx.fillRect(0, 6, w, h - 12);

            // Fade top & bottom 8px edges smoothly to avoid harsh rectangular strips
            ctx.globalCompositeOperation = 'destination-in';
            const edgeMask = ctx.createLinearGradient(0, 0, 0, h);
            edgeMask.addColorStop(0, 'rgba(255, 255, 255, 0)');
            edgeMask.addColorStop(0.16, 'rgba(255, 255, 255, 1)');
            edgeMask.addColorStop(0.84, 'rgba(255, 255, 255, 1)');
            edgeMask.addColorStop(1, 'rgba(255, 255, 255, 0)');
            ctx.fillStyle = edgeMask;
            ctx.fillRect(0, 0, w, h);
            ctx.restore();

            // 2. Signature Twin Stud-Aligned Tapered Specular Core Filaments (exact 1:1 original look!)
            const filGrad = ctx.createLinearGradient(0, 0, w, 0);
            filGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
            filGrad.addColorStop(0.22, 'rgba(255, 255, 255, 0.25)');
            filGrad.addColorStop(0.75, 'rgba(255, 255, 255, 0.86)');
            filGrad.addColorStop(1, 'rgba(255, 255, 255, 1)');
            ctx.fillStyle = filGrad;

            const drawTaperFilament = (cy: number, halfH: number): void => {
                ctx.beginPath();
                ctx.moveTo(4, cy);
                ctx.lineTo(w, cy - halfH);
                ctx.lineTo(w, cy + halfH);
                ctx.closePath();
                ctx.fill();
            };
            // Primary center-stud twin tracks + subtle ultra-fine center glint
            drawTaperFilament(h * 0.30, 2.4);
            drawTaperFilament(h * 0.70, 2.4);
            drawTaperFilament(h * 0.50, 1.5);
        });
        return this._wakeRibbonTex;
    }

    private readonly keyShadows = new Map<number, Laya.Texture>();
    public getLobbyShadow(width: number, height: number): Laya.Texture | null {
        const existing = this.keyShadows.get(width);
        if (existing) return existing;
        const texture = bakeCanvasToLayaTexture(width+64, height+64, ctx => {
            ctx.fillStyle = '#1A5168';
            ctx.shadowColor = 'rgba(13,52,75,0.65)';
            ctx.shadowBlur = 18;
            ctx.shadowOffsetY = 14;
            roundRectPath2D(ctx, 34, 34, width-4, height-4, height/2-2);
            ctx.fill();
        });
        if (texture) this.keyShadows.set(width, texture);
        return texture;
    }

    private placeholder?: Laya.Texture | null;
    public getLobbyPlaceholder(): Laya.Texture | null {
        if (this.placeholder !== undefined) return this.placeholder;
        this.placeholder = bakeCanvasToLayaTexture(512,512,ctx => {
            const box = (x:number, y:number, w:number, h:number, r:number, color:string) => {
                ctx.fillStyle = color;
                roundRectPath2D(ctx,x,y,w,h,r);
                ctx.fill();
            };
            ctx.translate(256,256);
            ctx.rotate(0.15);
            box(-207,-194,414,422,42,'#BCAB94');
            box(-207,-212,414,422,42,'#FFF4E2');
            box(-178,-183,356,364,24,'#114858');
            ['#46D893','#FF5A55','#FFBD24','#329BF5'].forEach((color,i)=>{
                const x = (i%2)*173 - 167, y = Math.floor(i/2)*176 - 168;
                box(x,y,161,159,26,color);
                ctx.font = 'bold 100px sans-serif';
                ctx.textAlign = 'center';
                ctx.fillStyle = '#FFFFFF';
                ctx.fillText('←↑↓→'[i],x+80,y+109);
            });
        });
        return this.placeholder;
    }

    private trayShadow?: Laya.Texture | null;

    public getTrayShadow(): Laya.Texture | null {
        if (this.trayShadow !== undefined) return this.trayShadow;
        this.trayShadow = bakeCanvasToLayaTexture(400, 400, ctx => {
            ctx.fillStyle = '#1D4D62';
            ctx.shadowColor = 'rgba(12,60,80,0.48)';
            ctx.shadowBlur = 16;
            ctx.shadowOffsetY = 8;
            roundRectPath2D(ctx, 34, 34, 332, 332, 18);
            ctx.fill();
        });
        return this.trayShadow;
    }

    public getSoftShadow(): Laya.Texture | null {
        if (this._softShadowTex) return this._softShadowTex;
        this._softShadowTex = bakeCanvasToLayaTexture(96, 96, (ctx, w, h) => {
            const g = ctx.createRadialGradient(w * 0.5, h * 0.5, 8, w * 0.5, h * 0.5, w * 0.48);
            g.addColorStop(0, 'rgba(36, 18, 8, 0.52)');
            g.addColorStop(0.55, 'rgba(36, 18, 8, 0.24)');
            g.addColorStop(1, 'rgba(36, 18, 8, 0)');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, w, h);
        });
        return this._softShadowTex;
    }

    /**
     * Sculpted Cream-Ivory & Ocean-Teal Molded Toy Bumper Stopper (Unified with toy.jpg aesthetic!)
     */
    public getStonePillar(): Laya.Texture | null {
        if (this._stonePillarTex) return this._stonePillarTex;
        this._stonePillarTex = bakeCanvasToLayaTexture(144, 144, (ctx, w, h) => {
            const pad = 7;
            const bw = w - pad * 2;
            const lipH = 14;
            const bh = h - pad * 2 - lipH;

            // Grounded ambient occlusion shadow inside recessed teal grid pocket
            ctx.save();
            ctx.shadowColor = 'rgba(3, 22, 31, 0.48)';
            ctx.shadowBlur = 10;
            ctx.shadowOffsetX = 1;
            ctx.shadowOffsetY = 5;
            roundRectPath2D(ctx, pad, pad + lipH, bw, bh, 28);
            ctx.fillStyle = '#B7A086';
            ctx.fill();
            ctx.restore();

            // Thick cream-ivory 3D molded sidewall
            const sideG = ctx.createLinearGradient(0, pad + lipH, 0, pad + lipH + bh);
            sideG.addColorStop(0, '#C7B196');
            sideG.addColorStop(1, '#AC967B');
            roundRectPath2D(ctx, pad, pad + lipH, bw, bh, 28);
            ctx.fillStyle = sideG;
            ctx.fill();

            // Pillowy matte cream-ivory top face (unified top-left studio light!)
            roundRectPath2D(ctx, pad, pad, bw, bh, 28);
            const bodyG = ctx.createLinearGradient(pad, pad, pad + bw, pad + bh);
            bodyG.addColorStop(0, '#FFFDF7');
            bodyG.addColorStop(0.52, '#F2E5D2');
            bodyG.addColorStop(1, '#DFCBB2');
            ctx.fillStyle = bodyG;
            ctx.fill();

            // Subtle top-left pillow highlight
            roundRectPath2D(ctx, pad + 18, pad + 6, bw - 36, 7, 3.5);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.56)';
            ctx.fill();

            // Carved Ocean-Teal Recessed Circular Socket
            const mcx = w * 0.5;
            const mcy = pad + bh * 0.5;
            ctx.beginPath();
            ctx.arc(mcx, mcy, 36, 0, Math.PI * 2);
            const bezelG = ctx.createLinearGradient(mcx - 28, mcy - 28, mcx + 28, mcy + 28);
            bezelG.addColorStop(0, '#BCA68B');
            bezelG.addColorStop(1, '#FFFBF3');
            ctx.fillStyle = bezelG;
            ctx.fill();

            ctx.beginPath();
            ctx.arc(mcx, mcy, 31.5, 0, Math.PI * 2);
            const wellG = ctx.createLinearGradient(mcx - 24, mcy - 24, mcx + 24, mcy + 24);
            wellG.addColorStop(0, '#0A3744');
            wellG.addColorStop(0.55, '#125364');
            wellG.addColorStop(1, '#1B687C');
            ctx.fillStyle = wellG;
            ctx.fill();

            // Plump Molded Cream-Ivory Cross-Bumper Peg (unmistakable fixed obstacle cue!)
            ctx.save();
            ctx.translate(mcx, mcy);
            ctx.rotate(Math.PI / 4);
            ctx.shadowColor = 'rgba(4, 24, 34, 0.45)';
            ctx.shadowBlur = 5;
            ctx.shadowOffsetY = 3;
            ctx.fillStyle = '#F7EFE0';
            roundRectPath2D(ctx, -20, -6.5, 40, 13, 6.5);
            ctx.fill();
            roundRectPath2D(ctx, -6.5, -20, 13, 40, 6.5);
            ctx.fill();
            ctx.restore();

            // Center soft dimple
            ctx.beginPath();
            ctx.arc(mcx, mcy, 5.2, 0, Math.PI * 2);
            ctx.fillStyle = '#D5C0A6';
            ctx.fill();
        });
        return this._stonePillarTex;
    }

    /**
     * 2x-Retina Physical Molded Cream-Ivory Toy Board Shell with Recessed Inner Cavity & Contact Shadow!
     */
    public getToyBoardFrameTex(
        frameW: number,
        frameH: number,
        wellX: number,
        wellY: number,
        wellW: number,
        wellH: number
    ): { tex: Laya.Texture; pad: number } | null {
        const key = `${Math.round(frameW)}|${Math.round(frameH)}|${Math.round(wellX)}|${Math.round(wellY)}|${Math.round(wellW)}|${Math.round(wellH)}`;
        const hit = this._toyBoardFrames.get(key);
        if (hit) return hit;
        if (this._toyBoardFrames.size > 12) this._toyBoardFrames.clear();

        const pad = 38;
        const scale = 2;
        const cw = Math.round((frameW + pad * 2) * scale);
        const ch = Math.round((frameH + pad * 2 + 12) * scale);
        const tex = bakeCanvasToLayaTexture(cw, ch, (ctx) => {
            ctx.scale(scale, scale);
            const fx = pad;
            const fy = pad;
            const outerR = 36;
            const skirtH = 12;

            // 1. Wide Ambient Tabletop Shadow + Grounded Contact Shadow
            ctx.save();
            ctx.shadowColor = 'rgba(15, 62, 88, 0.25)';
            ctx.shadowBlur = 28;
            ctx.shadowOffsetX = 3;
            ctx.shadowOffsetY = 18;
            roundRectPath2D(ctx, fx + 3, fy + skirtH + 1, frameW - 6, frameH - 4, outerR);
            ctx.fillStyle = '#B8A286';
            ctx.fill();
            ctx.restore();

            ctx.save();
            ctx.shadowColor = 'rgba(10, 48, 70, 0.34)';
            ctx.shadowBlur = 9;
            ctx.shadowOffsetX = 1;
            ctx.shadowOffsetY = 6;
            roundRectPath2D(ctx, fx + 1, fy + skirtH, frameW - 2, frameH - 2, outerR);
            ctx.fillStyle = '#B8A286';
            ctx.fill();
            ctx.restore();

            // 2. Thick Sculpted Cream-Ivory Plastic Underside Skirt
            const skirtG = ctx.createLinearGradient(fx, fy + frameH - 16, fx, fy + frameH + skirtH);
            skirtG.addColorStop(0, '#D2BD9F');
            skirtG.addColorStop(0.65, '#C0A98C');
            skirtG.addColorStop(1, '#AE967A');
            roundRectPath2D(ctx, fx, fy + skirtH, frameW, frameH, outerR);
            ctx.fillStyle = skirtG;
            ctx.fill();

            // 3. Main Matte Cream-Ivory Molded Housing (Unified Top-Left Studio Light!)
            const bodyG = ctx.createLinearGradient(fx, fy, fx + frameW, fy + frameH);
            bodyG.addColorStop(0, '#FFFDF8');
            bodyG.addColorStop(0.38, '#F6ECDC');
            bodyG.addColorStop(0.76, '#ECE0CE');
            bodyG.addColorStop(1, '#E2D0B7');
            roundRectPath2D(ctx, fx, fy, frameW, frameH, outerR);
            ctx.fillStyle = bodyG;
            ctx.fill();

            // Soft sculpted outer rim catchlight (top-left) & gentle bottom-right bevel shade
            ctx.save();
            roundRectPath2D(ctx, fx, fy, frameW, frameH, outerR);
            ctx.clip();
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
            ctx.lineWidth = 4;
            roundRectPath2D(ctx, fx + 2, fy + 2, frameW - 4, frameH - 4, outerR - 2);
            ctx.stroke();

            const botRimG = ctx.createLinearGradient(0, fy + frameH - 22, 0, fy + frameH);
            botRimG.addColorStop(0, 'rgba(156, 130, 98, 0)');
            botRimG.addColorStop(1, 'rgba(145, 118, 86, 0.24)');
            ctx.fillStyle = botRimG;
            ctx.fillRect(fx, fy + frameH - 22, frameW, 22);
            ctx.restore();

            // 4. Genuine Carved Inner Recess Bevel (`内凹结构`) sloping down into the teal well!
            const wx = fx + wellX;
            const wy = fy + wellY;
            const bevelW = 6.5;
            const outerWellR = 21;
            const innerWellR = 16;

            // Sloped inward-facing cream wall bevel (top-left in shade, bottom-right catching soft studio light!)
            const slopeG = ctx.createLinearGradient(wx - bevelW, wy - bevelW, wx + wellW + bevelW, wy + wellH + bevelW);
            slopeG.addColorStop(0, '#BBA489');
            slopeG.addColorStop(0.45, '#D4C0A6');
            slopeG.addColorStop(0.55, '#EFE2CE');
            slopeG.addColorStop(1, '#FFFDF8');
            roundRectPath2D(ctx, wx - bevelW, wy - bevelW, wellW + bevelW * 2, wellH + bevelW * 2, outerWellR);
            ctx.fillStyle = slopeG;
            ctx.fill();

            // Subtle shadow lip just before the deep cavity drop-off
            roundRectPath2D(ctx, wx - 1.5, wy - 1.5, wellW + 3, wellH + 3, innerWellR + 1);
            ctx.fillStyle = '#08323F';
            ctx.fill();

            // 5. Recessed Deep Ocean-Teal Cavity Baseplate + Feathered Interior Wall AO Shadow!
            ctx.save();
            roundRectPath2D(ctx, wx, wy, wellW, wellH, innerWellR);
            const wellBg = ctx.createLinearGradient(wx, wy, wx + wellW, wy + wellH);
            wellBg.addColorStop(0, '#0B3F4E');
            wellBg.addColorStop(0.5, '#0F4D5D');
            wellBg.addColorStop(1, '#125668');
            ctx.fillStyle = wellBg;
            ctx.fill();
            ctx.clip();

            // Deep interior shadow cast by top cream overhang onto teal well
            const topAo = ctx.createLinearGradient(0, wy, 0, wy + 20);
            topAo.addColorStop(0, 'rgba(2, 20, 28, 0.56)');
            topAo.addColorStop(0.45, 'rgba(2, 20, 28, 0.22)');
            topAo.addColorStop(1, 'rgba(2, 20, 28, 0)');
            ctx.fillStyle = topAo;
            ctx.fillRect(wx, wy, wellW, 20);

            // Interior shadow cast by left cream overhang
            const leftAo = ctx.createLinearGradient(wx, 0, wx + 15, 0);
            leftAo.addColorStop(0, 'rgba(2, 20, 28, 0.42)');
            leftAo.addColorStop(0.5, 'rgba(2, 20, 28, 0.14)');
            leftAo.addColorStop(1, 'rgba(2, 20, 28, 0)');
            ctx.fillStyle = leftAo;
            ctx.fillRect(wx, wy, 15, wellH);

            // Subtle reflected bottom-right rim highlight inside the well wall
            const botBounce = ctx.createLinearGradient(0, wy + wellH - 10, 0, wy + wellH);
            botBounce.addColorStop(0, 'rgba(130, 210, 224, 0)');
            botBounce.addColorStop(1, 'rgba(130, 210, 224, 0.12)');
            ctx.fillStyle = botBounce;
            ctx.fillRect(wx, wy + wellH - 10, wellW, 10);
            ctx.restore();
        });
        if (!tex) return null;
        const result = { tex, pad };
        this._toyBoardFrames.set(key, result);
        return result;
    }

    /**
     * Flush Molded Toy Gate Bumper nestled inside carved cream frame notch (matching toy.jpg!)
     */
    public getToyGateBumperTex(
        w: number,
        h: number,
        topHex: string,
        botHex: string,
        lipHex: string,
        horizontal: boolean
    ): Laya.Texture | null {
        const qw = Math.max(16, Math.round(w));
        const qh = Math.max(16, Math.round(h));
        const key = `${qw}|${qh}|${topHex}|${botHex}|${lipHex}|${horizontal ? 1 : 0}`;
        const hit = this._toyGateBumpers.get(key);
        if (hit) return hit;
        if (this._toyGateBumpers.size > 48) this._toyGateBumpers.clear();

        const scale = 2;
        const pad = 4;
        const tex = bakeCanvasToLayaTexture((qw + pad * 2) * scale, (qh + pad * 2) * scale, (ctx) => {
            ctx.scale(scale, scale);
            const r = Math.min(11, Math.min(qw, qh) * 0.36);

            // Carved cream frame notch recess shadow
            roundRectPath2D(ctx, pad - 2.2, pad - 2.2, qw + 4.4, qh + 4.4, r + 2.5);
            ctx.fillStyle = 'rgba(132, 110, 84, 0.52)';
            ctx.fill();

            // Molded 3D candy gate bumper thickness
            roundRectPath2D(ctx, pad, pad + 2.6, qw, qh - 1.4, r);
            ctx.fillStyle = lipHex;
            ctx.fill();

            // Matte pillowed candy top dome
            roundRectPath2D(ctx, pad, pad, qw, qh - 2.8, r);
            const g = horizontal
                ? ctx.createLinearGradient(pad, pad, pad, pad + qh - 2.8)
                : ctx.createLinearGradient(pad, pad, pad + qw, pad);
            g.addColorStop(0, topHex);
            g.addColorStop(1, botHex);
            ctx.fillStyle = g;
            ctx.fill();

            // Soft studio pillow diffusion (zero sharp wireframe!)
            const sheen = horizontal
                ? ctx.createLinearGradient(0, pad, 0, pad + qh - 2.8)
                : ctx.createLinearGradient(pad, 0, pad + qw, 0);
            sheen.addColorStop(0, 'rgba(255, 253, 246, 0.28)');
            sheen.addColorStop(0.35, 'rgba(255, 253, 246, 0.05)');
            sheen.addColorStop(0.75, 'rgba(8, 28, 38, 0)');
            sheen.addColorStop(1, 'rgba(8, 28, 38, 0.16)');
            ctx.fillStyle = sheen;
            roundRectPath2D(ctx, pad + 1.5, pad + 1.2, qw - 3, qh - 5.2, Math.max(4, r - 1.5));
            ctx.fill();
        });
        if (tex) this._toyGateBumpers.set(key, tex);
        return tex;
    }

    /**
     * 2x-Retina Physical Molded Cream-Ivory 7-Slot Toy Collector Tray (unified with the board housing!)
     */
    public getToyCollectorTrayTex(
        slots: number,
        slotSize: number,
        slotGap: number,
        padX: number,
        padY: number
    ): { tex: Laya.Texture; pad: number; w: number; h: number } | null {
        const key = `${slots}|${slotSize}|${slotGap}|${padX}|${padY}`;
        const hit = this._toyCollectorTrays.get(key);
        if (hit) return hit;

        const w = slots * slotSize + (slots - 1) * slotGap + padX * 2;
        const h = slotSize + padY * 2;
        const pad = 26;
        const skirtH = 9;
        const scale = 2;

        const tex = bakeCanvasToLayaTexture(
            Math.round((w + pad * 2) * scale),
            Math.round((h + pad * 2 + skirtH) * scale),
            (ctx) => {
                ctx.scale(scale, scale);
                const fx = pad;
                const fy = pad;
                const outerR = 24;

                // 1. Soft Tabletop Studio Shadow + Grounded Contact Shadow
                ctx.save();
                ctx.shadowColor = 'rgba(14, 58, 82, 0.24)';
                ctx.shadowBlur = 18;
                ctx.shadowOffsetX = 2;
                ctx.shadowOffsetY = 12;
                roundRectPath2D(ctx, fx + 2, fy + skirtH, w - 4, h - 2, outerR);
                ctx.fillStyle = '#B9A388';
                ctx.fill();
                ctx.restore();

                ctx.save();
                ctx.shadowColor = 'rgba(10, 46, 66, 0.30)';
                ctx.shadowBlur = 6;
                ctx.shadowOffsetY = 4;
                roundRectPath2D(ctx, fx, fy + skirtH, w, h, outerR);
                ctx.fillStyle = '#C0A98D';
                ctx.fill();
                ctx.restore();

                // 2. Molded Cream-Ivory Thick Plastic Underside
                const skirtG = ctx.createLinearGradient(0, fy + h - 10, 0, fy + h + skirtH);
                skirtG.addColorStop(0, '#D4BFA3');
                skirtG.addColorStop(1, '#AE967A');
                roundRectPath2D(ctx, fx, fy + skirtH, w, h, outerR);
                ctx.fillStyle = skirtG;
                ctx.fill();

                // 3. Cream-Ivory Top Shell
                const bodyG = ctx.createLinearGradient(fx, fy, fx + w, fy + h);
                bodyG.addColorStop(0, '#FFFDF8');
                bodyG.addColorStop(0.5, '#F4E8D6');
                bodyG.addColorStop(1, '#E3D1B8');
                roundRectPath2D(ctx, fx, fy, w, h, outerR);
                ctx.fillStyle = bodyG;
                ctx.fill();

                ctx.save();
                roundRectPath2D(ctx, fx, fy, w, h, outerR);
                ctx.clip();
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
                ctx.lineWidth = 3;
                roundRectPath2D(ctx, fx + 1.5, fy + 1.5, w - 3, h - 3, outerR - 1.5);
                ctx.stroke();
                ctx.restore();

                // 4. Seven Individually Recessed Ocean-Teal Toy Sockets!
                for (let i = 0; i < slots; i++) {
                    const sx = fx + padX + i * (slotSize + slotGap);
                    const sy = fy + padY;
                    const sr = 14;

                    // Outer carved bevel rim sloping downward
                    const rimG = ctx.createLinearGradient(sx - 2.5, sy - 2.5, sx + slotSize + 2.5, sy + slotSize + 2.5);
                    rimG.addColorStop(0, '#B9A389');
                    rimG.addColorStop(0.48, '#D7C4AA');
                    rimG.addColorStop(1, '#FFFDF8');
                    roundRectPath2D(ctx, sx - 2.5, sy - 2.5, slotSize + 5, slotSize + 5, sr + 2);
                    ctx.fillStyle = rimG;
                    ctx.fill();

                    // Recessed deep teal socket pocket + interior top-left AO shadow
                    ctx.save();
                    roundRectPath2D(ctx, sx, sy, slotSize, slotSize, sr);
                    const sockG = ctx.createLinearGradient(sx, sy, sx + slotSize, sy + slotSize);
                    sockG.addColorStop(0, '#0B3E4D');
                    sockG.addColorStop(0.55, '#104E5F');
                    sockG.addColorStop(1, '#155C6F');
                    ctx.fillStyle = sockG;
                    ctx.fill();
                    ctx.clip();

                    const topAo = ctx.createLinearGradient(0, sy, 0, sy + 12);
                    topAo.addColorStop(0, 'rgba(2, 20, 28, 0.54)');
                    topAo.addColorStop(1, 'rgba(2, 20, 28, 0)');
                    ctx.fillStyle = topAo;
                    ctx.fillRect(sx, sy, slotSize, 12);

                    const leftAo = ctx.createLinearGradient(sx, 0, sx + 9, 0);
                    leftAo.addColorStop(0, 'rgba(2, 20, 28, 0.36)');
                    leftAo.addColorStop(1, 'rgba(2, 20, 28, 0)');
                    ctx.fillStyle = leftAo;
                    ctx.fillRect(sx, sy, 9, slotSize);

                    // Subtle molded center dimple inside empty socket
                    ctx.beginPath();
                    ctx.arc(sx + slotSize * 0.5, sy + slotSize * 0.52, slotSize * 0.14, 0, Math.PI * 2);
                    ctx.fillStyle = 'rgba(5, 29, 38, 0.36)';
                    ctx.fill();
                    ctx.restore();
                }
            }
        );

        if (!tex) return null;
        const result = { tex, pad, w, h };
        this._toyCollectorTrays.set(key, result);
        return result;
    }

    /**
     * 2x-Retina Soft-Touch Matte Candy Mini-Brick for Daily 7-Slot Toy Collector Tray!
     */
    public getToyMiniBrickTex(color: BrickColor, size: number): Laya.Texture | null {
        const q = Math.max(24, Math.round(size));
        const key = `${color}|${q}`;
        const hit = this._toyMiniBricks.get(key);
        if (hit) return hit;

        const pal = BRICK_PALETTE[color];
        const scale = 2;
        const pad = 4;
        const tex = bakeCanvasToLayaTexture((q + pad * 2) * scale, (q + pad * 2) * scale, (ctx) => {
            ctx.scale(scale, scale);
            const lipH = Math.max(5.5, q * 0.13);
            const bodyH = q - lipH;
            const r = Math.max(8, q * 0.24);

            // Grounded shadow inside socket
            ctx.save();
            ctx.shadowColor = 'rgba(3, 22, 31, 0.45)';
            ctx.shadowBlur = 4;
            ctx.shadowOffsetY = 2;
            roundRectPath2D(ctx, pad, pad + lipH, q, bodyH, r);
            ctx.fillStyle = pal.lipDark;
            ctx.fill();
            ctx.restore();

            // Thick 3D sidewall
            roundRectPath2D(ctx, pad, pad + lipH, q, bodyH, r);
            ctx.fillStyle = pal.lipDark;
            ctx.fill();

            // Pillowy matte top face
            roundRectPath2D(ctx, pad, pad, q, bodyH, r);
            const g = ctx.createLinearGradient(pad, pad, pad + q, pad + bodyH);
            g.addColorStop(0, pal.faceTop);
            g.addColorStop(1, pal.faceBot);
            ctx.fillStyle = g;
            ctx.fill();

            // Soft top-left studio diffusion
            const diff = ctx.createLinearGradient(pad, pad, pad + q * 0.78, pad + bodyH);
            diff.addColorStop(0, 'rgba(255, 253, 246, 0.28)');
            diff.addColorStop(0.4, 'rgba(255, 253, 246, 0.06)');
            diff.addColorStop(0.75, 'rgba(10, 28, 38, 0)');
            diff.addColorStop(1, 'rgba(10, 28, 38, 0.16)');
            ctx.fillStyle = diff;
            roundRectPath2D(ctx, pad + 1.5, pad + 1.5, q - 3, bodyH - 3, Math.max(4, r - 1.5));
            ctx.fill();

            // Gentle sculpted center dimple emblem (cohesive soft toy detail!)
            const cx = pad + q * 0.5;
            const cy = pad + bodyH * 0.5;
            const dotR = Math.max(4.5, q * 0.13);
            ctx.beginPath();
            ctx.arc(cx, cy + 1.2, dotR, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(8, 34, 44, 0.22)';
            ctx.fill();
            ctx.beginPath();
            ctx.arc(cx, cy, dotR, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255, 252, 244, 0.88)';
            ctx.fill();
        });
        if (tex) this._toyMiniBricks.set(key, tex);
        return tex;
    }

    /**
     * Sculpted Cream-Ivory Circular Toy Button (Pause / Action Disc matching toy.jpg!)
     */
    public getToyCircleButtonTex(diameter: number): { tex: Laya.Texture; pad: number } | null {
        const d = Math.max(36, Math.round(diameter));
        const hit = this._toyCircleButtons.get(d);
        if (hit) return hit;

        const pad = 18;
        const skirtH = Math.max(5, Math.round(d * 0.085));
        const scale = 2;
        const tex = bakeCanvasToLayaTexture((d + pad * 2) * scale, (d + pad * 2 + skirtH) * scale, (ctx) => {
            ctx.scale(scale, scale);
            const r = d * 0.5;
            const cx = pad + r;
            const cy = pad + r;

            // Tabletop contact shadow
            ctx.save();
            ctx.shadowColor = 'rgba(14, 58, 82, 0.28)';
            ctx.shadowBlur = 12;
            ctx.shadowOffsetX = 1;
            ctx.shadowOffsetY = 7;
            ctx.beginPath();
            ctx.arc(cx, cy + skirtH, r - 0.5, 0, Math.PI * 2);
            ctx.fillStyle = '#BDA78B';
            ctx.fill();
            ctx.restore();

            // Thick cream plastic skirt
            const skirtG = ctx.createLinearGradient(cx, cy, cx, cy + r + skirtH);
            skirtG.addColorStop(0, '#D4BFA4');
            skirtG.addColorStop(1, '#B39B7E');
            ctx.beginPath();
            ctx.arc(cx, cy + skirtH, r, 0, Math.PI * 2);
            ctx.fillStyle = skirtG;
            ctx.fill();

            // Soft cream pillowed face (NO sharp harsh outline!)
            const faceG = ctx.createLinearGradient(cx - r * 0.7, cy - r * 0.8, cx + r * 0.7, cy + r * 0.85);
            faceG.addColorStop(0, '#FFFDF8');
            faceG.addColorStop(0.55, '#F4E8D6');
            faceG.addColorStop(1, '#E2CEB4');
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.fillStyle = faceG;
            ctx.fill();

            // Soft upper-left pillow rim sheen
            ctx.save();
            ctx.beginPath();
            ctx.arc(cx, cy, r - 1.5, 0, Math.PI * 2);
            ctx.clip();
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.arc(cx, cy, r - 1.8, Math.PI * 0.95, Math.PI * 1.95);
            ctx.stroke();
            ctx.restore();
        });
        if (!tex) return null;
        const result = { tex, pad };
        this._toyCircleButtons.set(d, result);
        return result;
    }

    /**
     * Seamless Feathered Dark-Teal Glass Visor Mask for the Lobby Robot's Live Animated Face!
     * Matches toy.jpg's sampled visor interior gradient with smooth radial edge feathering (zero seam!).
     */
    public getRobotVisorGlassTex(): Laya.Texture | null {
        if (this._robotVisorGlassTex) return this._robotVisorGlassTex;
        this._robotVisorGlassTex = bakeCanvasToLayaTexture(240, 150, (ctx, w, h) => {
            const cx = w * 0.5;
            const cy = h * 0.5;

            // 1. Sampled dark-teal curved glass body
            ctx.save();
            ctx.beginPath();
            ctx.ellipse(cx, cy, w * 0.44, h * 0.41, 0, 0, Math.PI * 2);
            const glassG = ctx.createLinearGradient(cx - 20, cy - h * 0.42, cx + 20, cy + h * 0.42);
            glassG.addColorStop(0, '#185463');
            glassG.addColorStop(0.42, '#0D4654');
            glassG.addColorStop(0.82, '#093440');
            glassG.addColorStop(1, '#072A34');
            ctx.fillStyle = glassG;
            ctx.fill();

            // 2. Soft curved studio glass reflection crescent across upper-left visor
            ctx.clip();
            const glossG = ctx.createLinearGradient(cx, cy - h * 0.44, cx, cy - 2);
            glossG.addColorStop(0, 'rgba(155, 224, 236, 0.24)');
            glossG.addColorStop(0.55, 'rgba(120, 200, 214, 0.08)');
            glossG.addColorStop(1, 'rgba(120, 200, 214, 0)');
            ctx.beginPath();
            ctx.ellipse(cx - 4, cy - h * 0.22, w * 0.36, h * 0.22, -0.05, 0, Math.PI * 2);
            ctx.fillStyle = glossG;
            ctx.fill();
            ctx.restore();

            // 3. Smooth radial alpha feather on outer 14px so edges dissolve invisibly into toy.jpg's visor!
            ctx.save();
            ctx.globalCompositeOperation = 'destination-in';
            ctx.translate(cx, cy);
            ctx.scale(1, (h * 0.42) / (w * 0.45));
            const maskG = ctx.createRadialGradient(0, 0, w * 0.32, 0, 0, w * 0.45);
            maskG.addColorStop(0, 'rgba(255, 255, 255, 1)');
            maskG.addColorStop(0.76, 'rgba(255, 255, 255, 1)');
            maskG.addColorStop(1, 'rgba(255, 255, 255, 0)');
            ctx.fillStyle = maskG;
            ctx.beginPath();
            ctx.arc(0, 0, w * 0.46, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        });
        return this._robotVisorGlassTex;
    }

    /**
     * 2x-Retina Seamless Animated Robot LED Face Expression (`happy`, `blink`, `wink`, `curious`, `excited`).
     * Drawn in the exact 3/4 tilted visor coordinate frame with smooth feathered dark-teal glass edges!
     */
    public getRobotFaceTex(expr: RobotFaceExpr): Laya.Texture | null {
        const hit = this._robotFaces.get(expr);
        if (hit) return hit;

        const tex = bakeCanvasToLayaTexture(240, 150, (ctx, w, h) => {
            const cx = w * 0.5;
            const cy = h * 0.5;

            // 1. Seamless Dark-Teal Glass Base matching toy.jpg's sampled visor interior
            ctx.save();
            ctx.beginPath();
            ctx.ellipse(cx, cy, w * 0.44, h * 0.41, 0, 0, Math.PI * 2);
            const glassG = ctx.createLinearGradient(cx - 18, cy - h * 0.42, cx + 18, cy + h * 0.42);
            glassG.addColorStop(0, '#185463');
            glassG.addColorStop(0.45, '#0D4553');
            glassG.addColorStop(0.84, '#08333F');
            glassG.addColorStop(1, '#062933');
            ctx.fillStyle = glassG;
            ctx.fill();
            ctx.clip();

            // Soft curved upper glass reflection crescent
            const glossG = ctx.createLinearGradient(cx, cy - h * 0.44, cx, cy);
            glossG.addColorStop(0, 'rgba(165, 232, 242, 0.24)');
            glossG.addColorStop(0.55, 'rgba(130, 206, 220, 0.06)');
            glossG.addColorStop(1, 'rgba(130, 206, 220, 0)');
            ctx.beginPath();
            ctx.ellipse(cx - 4, cy - h * 0.22, w * 0.36, h * 0.21, -0.04, 0, Math.PI * 2);
            ctx.fillStyle = glossG;
            ctx.fill();

            // 2. Expressive Crisp LED Eyes & Soft Rosy Cheeks (exact 3/4 perspective!)
            const lx = 80;
            const rx = 176;
            const ey = 77;

            // Cute subtle rosy coral blush dots below outer eyes
            const blushAlpha = expr === 'excited' ? 0.56 : expr === 'wink' ? 0.44 : 0.30;
            ctx.fillStyle = `rgba(255, 134, 126, ${blushAlpha})`;
            ctx.beginPath();
            ctx.ellipse(lx - 14, ey + 21, 13, 7.5, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.ellipse(rx + 14, ey + 20, 12, 7.0, 0, 0, Math.PI * 2);
            ctx.fill();

            const drawLedArc = (x: number, y: number, radX: number, radY: number, up: boolean) => {
                ctx.save();
                ctx.lineCap = 'round';
                ctx.lineJoin = 'round';
                // Subtle cyan phosphor backing (tight crisp 5px blur, ZERO fuzzy halo!)
                ctx.shadowColor = 'rgba(130, 248, 255, 0.65)';
                ctx.shadowBlur = 6;
                ctx.strokeStyle = '#E8FFFF';
                ctx.lineWidth = 10.5;
                ctx.beginPath();
                if (up) {
                    ctx.ellipse(x, y + radY * 0.35, radX, radY, 0, Math.PI * 1.12, Math.PI * 1.88);
                } else {
                    ctx.ellipse(x, y - radY * 0.35, radX, radY, 0, Math.PI * 0.14, Math.PI * 0.86);
                }
                ctx.stroke();
                ctx.shadowColor = 'transparent';
                ctx.strokeStyle = '#FFFFFF';
                ctx.lineWidth = 6.2;
                ctx.stroke();
                ctx.restore();
            };

            if (expr === 'happy') {
                drawLedArc(lx, ey, 22, 19, true);
                drawLedArc(rx, ey - 1, 20, 18, true);
            } else if (expr === 'blink') {
                // Crisp gentle closed eyelids
                ctx.save();
                ctx.lineCap = 'round';
                ctx.shadowColor = 'rgba(130, 248, 255, 0.55)';
                ctx.shadowBlur = 5;
                ctx.strokeStyle = '#E4FFFF';
                ctx.lineWidth = 9.5;
                ctx.beginPath();
                ctx.moveTo(lx - 19, ey + 2);
                ctx.quadraticCurveTo(lx, ey + 7, lx + 19, ey + 2);
                ctx.moveTo(rx - 18, ey + 1);
                ctx.quadraticCurveTo(rx, ey + 6, rx + 18, ey + 1);
                ctx.stroke();
                ctx.restore();
            } else if (expr === 'wink') {
                // Left eye happy arc, right eye playful wink `<` + tiny cute smile!
                drawLedArc(lx, ey, 22, 19, true);
                ctx.save();
                ctx.lineCap = 'round';
                ctx.lineJoin = 'round';
                ctx.shadowColor = 'rgba(130, 248, 255, 0.65)';
                ctx.shadowBlur = 6;
                ctx.strokeStyle = '#F0FFFF';
                ctx.lineWidth = 9.8;
                ctx.beginPath();
                ctx.moveTo(rx + 15, ey - 10);
                ctx.lineTo(rx - 11, ey + 1);
                ctx.lineTo(rx + 15, ey + 11);
                ctx.stroke();
                // Cute micro-smile in center
                ctx.lineWidth = 6.2;
                ctx.beginPath();
                ctx.arc((lx + rx) * 0.5 + 3, ey + 12, 10, Math.PI * 0.18, Math.PI * 0.82);
                ctx.stroke();
                ctx.restore();
            } else if (expr === 'curious') {
                // Glossy wide cute cyan-white oval eyes looking slightly right toward the popping red brick!
                const drawOrbEye = (x: number, y: number, rX: number, rY: number) => {
                    ctx.save();
                    ctx.shadowColor = 'rgba(120, 244, 255, 0.55)';
                    ctx.shadowBlur = 6;
                    ctx.fillStyle = '#DDFEFF';
                    ctx.beginPath();
                    ctx.ellipse(x + 4, y - 1, rX, rY, 0, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.shadowColor = 'transparent';
                    // Deep teal cute pupil glancing toward brick
                    ctx.fillStyle = '#0B3E4C';
                    ctx.beginPath();
                    ctx.ellipse(x + 8, y - 2, rX * 0.46, rY * 0.52, 0, 0, Math.PI * 2);
                    ctx.fill();
                    // Crisp white sparkle catchlight
                    ctx.fillStyle = '#FFFFFF';
                    ctx.beginPath();
                    ctx.arc(x + 4.5, y - 7, 4.2, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.restore();
                };
                drawOrbEye(lx, ey, 16.5, 19.5);
                drawOrbEye(rx, ey - 1, 15.5, 18.5);
            } else {
                // 'excited': extra-bright joyful high arcs + delighted little grin!
                drawLedArc(lx, ey - 3, 23, 21, true);
                drawLedArc(rx, ey - 4, 21, 20, true);
                ctx.save();
                ctx.lineCap = 'round';
                ctx.shadowColor = 'rgba(130, 248, 255, 0.65)';
                ctx.shadowBlur = 5;
                ctx.strokeStyle = '#F2FFFF';
                ctx.lineWidth = 7.0;
                ctx.beginPath();
                ctx.arc((lx + rx) * 0.5 + 2, ey + 11, 12.5, Math.PI * 0.14, Math.PI * 0.86);
                ctx.stroke();
                ctx.restore();
            }
            ctx.restore();

            // 3. Smooth radial alpha feather on outer 15px so edges dissolve invisibly into toy.jpg's dark teal visor!
            ctx.save();
            ctx.globalCompositeOperation = 'destination-in';
            ctx.translate(cx, cy);
            ctx.scale(1, (h * 0.42) / (w * 0.45));
            const maskG = ctx.createRadialGradient(0, 0, w * 0.31, 0, 0, w * 0.44);
            maskG.addColorStop(0, 'rgba(255, 255, 255, 1)');
            maskG.addColorStop(0.75, 'rgba(255, 255, 255, 1)');
            maskG.addColorStop(1, 'rgba(255, 255, 255, 0)');
            ctx.fillStyle = maskG;
            ctx.beginPath();
            ctx.arc(0, 0, w * 0.46, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        });
        if (tex) this._robotFaces.set(expr, tex);
        return tex;
    }

    public getIceOverlay(): Laya.Texture | null {
        if (this._iceOverlayTex) return this._iceOverlayTex;
        this._iceOverlayTex = bakeCanvasToLayaTexture(128, 128, (ctx, w, h) => {
            roundRectPath2D(ctx, 4, 4, w - 8, h - 8, 15);
            const g = ctx.createRadialGradient(w * 0.5, h * 0.5, 18, w * 0.5, h * 0.5, w * 0.68);
            g.addColorStop(0, 'rgba(14, 116, 144, 0.12)');
            g.addColorStop(0.66, 'rgba(56, 189, 248, 0.26)');
            g.addColorStop(1, 'rgba(224, 247, 255, 0.72)');
            ctx.fillStyle = g;
            ctx.fill();

            ctx.lineWidth = 4.5;
            ctx.strokeStyle = 'rgba(224, 248, 255, 0.92)';
            ctx.stroke();

            ctx.fillStyle = 'rgba(224, 247, 255, 0.68)';
            const corners = [
                [6, 6, 1, 1],
                [w - 6, 6, -1, 1],
                [6, h - 6, 1, -1],
                [w - 6, h - 6, -1, -1],
            ];
            for (const [cx, cy, sx, sy] of corners) {
                ctx.beginPath();
                ctx.moveTo(cx, cy);
                ctx.lineTo(cx + sx * 22, cy);
                ctx.lineTo(cx + sx * 9, cy + sy * 9);
                ctx.lineTo(cx, cy + sy * 22);
                ctx.closePath();
                ctx.fill();
            }
        });
        return this._iceOverlayTex;
    }

    /** Plump Matte-Satin Honey-Gold Silicone Toy Key (Unified with toy.jpg aesthetic!) */
    public getKeyBadge(): Laya.Texture | null {
        if (this._keyBadgeTex) return this._keyBadgeTex;
        this._keyBadgeTex = bakeCanvasToLayaTexture(96, 96, (ctx, w, h) => {
            ctx.save();
            ctx.translate(w * 0.5, h * 0.5);
            ctx.rotate(-Math.PI / 5);

            // Soft warm-teal drop shadow + sculpted honey-gold body
            ctx.save();
            ctx.shadowColor = 'rgba(8, 38, 48, 0.42)';
            ctx.shadowBlur = 6;
            ctx.shadowOffsetY = 3.5;

            const gold = ctx.createLinearGradient(-28, -18, 28, 18);
            gold.addColorStop(0, '#FFF1A6');
            gold.addColorStop(0.45, '#FFC542');
            gold.addColorStop(1, '#DF8B14');
            ctx.fillStyle = gold;

            // Plump circular bow
            ctx.beginPath();
            ctx.arc(-15, 0, 16.5, 0, Math.PI * 2);
            ctx.fill();

            // Chubby rounded shaft & two toy teeth
            roundRectPath2D(ctx, -3, -5.5, 32, 11, 5.5);
            ctx.fill();
            roundRectPath2D(ctx, 13, 3.5, 6.5, 10, 3.2);
            ctx.fill();
            roundRectPath2D(ctx, 22, 3.5, 6.5, 12, 3.2);
            ctx.fill();
            ctx.restore();

            // Soft cream rim sheen on upper bow
            ctx.strokeStyle = 'rgba(255, 253, 245, 0.72)';
            ctx.lineWidth = 2.0;
            ctx.beginPath();
            ctx.arc(-15, 0, 14.5, Math.PI * 0.9, Math.PI * 1.9);
            ctx.stroke();

            // Recessed ocean-teal bow eyelet (matches toy board well!)
            ctx.beginPath();
            ctx.arc(-15, 0, 6.2, 0, Math.PI * 2);
            ctx.fillStyle = '#0F4E5F';
            ctx.fill();
            ctx.lineWidth = 1.6;
            ctx.strokeStyle = '#FFF7DC';
            ctx.stroke();
            ctx.restore();
        });
        return this._keyBadgeTex;
    }

    /** Molded Cream-Ivory & Ocean-Teal Soft Toy Padlock (Unified with toy.jpg aesthetic!) */
    public getLockBadge(): Laya.Texture | null {
        if (this._lockBadgeTex) return this._lockBadgeTex;
        this._lockBadgeTex = bakeCanvasToLayaTexture(96, 96, (ctx, w, h) => {
            const cx = w * 0.5;
            const cy = h * 0.56;

            // Thick Matte Cream-Ivory Rounded Shackle
            ctx.save();
            ctx.shadowColor = 'rgba(8, 38, 48, 0.36)';
            ctx.shadowBlur = 5;
            ctx.shadowOffsetY = 3;
            ctx.lineWidth = 8.5;
            ctx.lineCap = 'round';
            ctx.strokeStyle = '#DEC9AE';
            ctx.beginPath();
            ctx.arc(cx, cy - 13, 13.5, Math.PI, 0);
            ctx.stroke();
            ctx.restore();

            ctx.lineWidth = 5.2;
            ctx.lineCap = 'round';
            ctx.strokeStyle = '#FFFDF7';
            ctx.beginPath();
            ctx.arc(cx, cy - 13.5, 13.5, Math.PI * 1.06, Math.PI * 1.94);
            ctx.stroke();

            // Plump Molded Cream-Ivory Outer Padlock Housing
            ctx.save();
            ctx.shadowColor = 'rgba(8, 38, 48, 0.44)';
            ctx.shadowBlur = 7;
            ctx.shadowOffsetY = 4;
            roundRectPath2D(ctx, cx - 23, cy - 11, 46, 36, 12);
            const outerG = ctx.createLinearGradient(cx - 22, cy - 11, cx + 22, cy + 25);
            outerG.addColorStop(0, '#FFFDF7');
            outerG.addColorStop(0.58, '#F2E5D2');
            outerG.addColorStop(1, '#D6C1A6');
            ctx.fillStyle = outerG;
            ctx.fill();
            ctx.restore();

            // Recessed Ocean-Teal Faceplate
            roundRectPath2D(ctx, cx - 18.5, cy - 6.5, 37, 27, 8.5);
            const coreG = ctx.createLinearGradient(cx, cy - 6.5, cx, cy + 20.5);
            coreG.addColorStop(0, '#186174');
            coreG.addColorStop(1, '#0C3E4C');
            ctx.fillStyle = coreG;
            ctx.fill();

            // Warm Buttercup-Cream Keyhole
            ctx.fillStyle = '#FFE488';
            ctx.beginPath();
            ctx.arc(cx, cy + 4, 4.6, 0, Math.PI * 2);
            ctx.moveTo(cx - 2.4, cy + 5);
            ctx.lineTo(cx - 3.6, cy + 14.5);
            ctx.lineTo(cx + 3.6, cy + 14.5);
            ctx.lineTo(cx + 2.4, cy + 5);
            ctx.fill();
        });
        return this._lockBadgeTex;
    }

    /** Fine-Minted Brushed Champagne-Gold Medallion Coin */
    public getCoinIcon(): Laya.Texture | null {
        if (this._coinTex) return this._coinTex;
        this._coinTex = bakeCanvasToLayaTexture(80, 80, (ctx, w, h) => {
            const cx = w * 0.5;
            const cy = h * 0.5;

            ctx.save();
            ctx.shadowColor = 'rgba(0, 0, 0, 0.44)';
            ctx.shadowBlur = 5;
            ctx.shadowOffsetY = 2.5;
            ctx.beginPath();
            ctx.arc(cx, cy, 29, 0, Math.PI * 2);
            const g = ctx.createLinearGradient(cx - 22, cy - 26, cx + 22, cy + 26);
            g.addColorStop(0, '#FFFDF2');
            g.addColorStop(0.38, '#F4D388');
            g.addColorStop(0.75, '#C8953D');
            g.addColorStop(1, '#8C601E');
            ctx.fillStyle = g;
            ctx.fill();
            ctx.restore();

            ctx.beginPath();
            ctx.arc(cx, cy, 22, 0, Math.PI * 2);
            const inG = ctx.createLinearGradient(cx, cy - 22, cx, cy + 22);
            inG.addColorStop(0, '#AD7E31');
            inG.addColorStop(1, '#E6BE6E');
            ctx.fillStyle = inG;
            ctx.fill();
            ctx.lineWidth = 1.2;
            ctx.strokeStyle = '#FFF8E2';
            ctx.stroke();

            // Faceted 4-point horology star emblem
            ctx.beginPath();
            for (let i = 0; i < 8; i++) {
                const r = i % 2 === 0 ? 13.5 : 4.8;
                const a = -Math.PI * 0.5 + (i * Math.PI) / 4;
                const px = cx + Math.cos(a) * r;
                const py = cy + Math.sin(a) * r;
                if (i === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.fillStyle = '#FFFDF5';
            ctx.fill();
        });
        return this._coinTex;
    }

    /** 10-Facet Beveled 3D Royal Gold Star (Earned vs Recessed Socket) */
    public getStarIcon(filled: boolean): Laya.Texture | null {
        if (filled && this._starGoldTex) return this._starGoldTex;
        if (!filled && this._starEmptyTex) return this._starEmptyTex;
        const tex = bakeCanvasToLayaTexture(112, 112, (ctx, w, h) => {
            const cx = w * 0.5;
            const cy = h * 0.52;
            const outerR = 45;
            const innerR = 20.5;

            const pts: Array<[number, number]> = [];
            for (let i = 0; i < 10; i++) {
                const r = i % 2 === 0 ? outerR : innerR;
                const a = -Math.PI * 0.5 + (i * Math.PI) / 5;
                pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
            }

            if (filled) {
                // Drop elevation shadow
                ctx.beginPath();
                for (let i = 0; i < 10; i++) {
                    if (i === 0) ctx.moveTo(pts[i][0], pts[i][1] + 5);
                    else ctx.lineTo(pts[i][0], pts[i][1] + 5);
                }
                ctx.closePath();
                ctx.fillStyle = 'rgba(12, 8, 24, 0.55)';
                ctx.fill();

                // 10 beveled triangular facets radiating from center!
                const facetColors = [
                    '#FFFBEB', '#D97706',
                    '#FDE047', '#B45309',
                    '#FACC15', '#92400E',
                    '#EAB308', '#B45309',
                    '#FEF9C3', '#F59E0B',
                ];
                for (let i = 0; i < 10; i++) {
                    const p1 = pts[i];
                    const p2 = pts[(i + 1) % 10];
                    ctx.beginPath();
                    ctx.moveTo(cx, cy);
                    ctx.lineTo(p1[0], p1[1]);
                    ctx.lineTo(p2[0], p2[1]);
                    ctx.closePath();
                    ctx.fillStyle = facetColors[i];
                    ctx.fill();
                }

                // Crisp outer gold contour
                ctx.beginPath();
                for (let i = 0; i < 10; i++) {
                    if (i === 0) ctx.moveTo(pts[i][0], pts[i][1]);
                    else ctx.lineTo(pts[i][0], pts[i][1]);
                }
                ctx.closePath();
                ctx.lineWidth = 3;
                ctx.strokeStyle = '#78350F';
                ctx.stroke();
            } else {
                ctx.beginPath();
                for (let i = 0; i < 10; i++) {
                    if (i === 0) ctx.moveTo(pts[i][0], pts[i][1]);
                    else ctx.lineTo(pts[i][0], pts[i][1]);
                }
                ctx.closePath();
                ctx.fillStyle = 'rgba(8, 12, 28, 0.62)';
                ctx.fill();
                ctx.lineWidth = 2.5;
                ctx.strokeStyle = 'rgba(218, 182, 110, 0.34)';
                ctx.stroke();
            }
        });
        if (filled) this._starGoldTex = tex;
        else this._starEmptyTex = tex;
        return tex;
    }

    public getCanvasSize(): { w: number; h: number } {
        return { w: DESIGN_W, h: DESIGN_H };
    }
}
