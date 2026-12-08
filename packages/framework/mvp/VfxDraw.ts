import { TextureAtlasManager } from '../resource/TextureAtlasManager';

export interface VfxParticle {
    x: number;
    y: number;
    vx: number;
    vy: number;
    life: number;
    maxLife: number;
    size: number;
    color: string;
    gravity: number;
    glow?: boolean;
}

export interface FloatNumber {
    x: number;
    y: number;
    vy: number;
    text: string;
    color: string;
    size: number;
    life: number;
    maxLife: number;
}

/**
 * Shared high-craft 2D LayaAir 3.4 Graphics VFX & Comic HUD renderer matching the 6 concept art styles.
 * Note: Uses `g.save()/g.alpha()/g.restore()` safely because Laya 3.4 `Graphics.alpha()` is multiplicative,
 * and wraps `fillBorderText(text, x, y, font, fillColor, textAlign, lineWidth, borderColor)` accurately.
 */
export class VfxDraw {
    private static _systemFontFamily: string | null = null;
    private static _textMetricsPatched = false;

    /**
     * Resolve a single OS-installed sans-serif/CJK font family.
     * LayaAir 3.4 `FillTextCmd` strips comma-separated fallback lists down to the first family,
     * so passing macOS-only `PingFang SC` on Windows triggers mismatched locale font fallbacks
     * between detached `Browser.context` and DOM-attached `TextRender.ctx`, clipping right edges.
     */
    public static getSystemFontFamily(): string {
        if (this._systemFontFamily !== null) return this._systemFontFamily;
        const ua = typeof navigator !== 'undefined' && navigator.userAgent ? navigator.userAgent : '';
        if (/Windows/i.test(ua)) {
            this._systemFontFamily = 'Microsoft YaHei';
        } else if (/(Macintosh|Mac OS|iPhone|iPad|iPod)/i.test(ua)) {
            this._systemFontFamily = 'PingFang SC';
        } else {
            this._systemFontFamily = 'sans-serif';
        }
        return this._systemFontFamily;
    }

    /**
     * One-time idempotent guard fixing LayaAir 3.4's `FillTextCmd.getTextWidth()` vs `TextRender.draw()`
     * font-measurement mismatch (detached `Browser.canvas` ignores `<html lang="zh-CN">`, while
     * DOM-attached `TextRender.canvas` inherits it, causing `drawOffscreen` to slice off trailing digits).
     */
    public static ensureLayaTextMetricsFix(): void {
        if (this._textMetricsPatched) return;
        this._textMetricsPatched = true;
        if (typeof Laya === 'undefined' || !Laya) return;
        const layaAny = Laya as unknown as {
            Browser?: { canvas?: { source?: HTMLCanvasElement }; context?: CanvasRenderingContext2D };
            Config?: { defaultFont?: string };
            FillTextCmd?: { prototype?: Record<string, unknown> };
            Render2DProcessor?: { runner?: { _textRender?: { ctx?: CanvasRenderingContext2D } } };
        };

        // 1. Sync `<html lang>` onto detached `Browser.canvas.source` so `Laya.Text` & `Browser.context` match DOM fallback.
        try {
            const docLang = typeof document !== 'undefined' ? document.documentElement?.lang : '';
            const src = layaAny.Browser?.canvas?.source;
            if (src && docLang && src.lang !== docLang) {
                src.lang = docLang;
            }
        } catch {
            // Headless / non-DOM runtimes (e.g. WeChat Mini Game)
        }

        // 2. Patch `FillTextCmd.prototype.getTextWidth` to measure on `TextRender.ctx` using the exact font string `TextRender.draw` paints with.
        const proto = layaAny.FillTextCmd?.prototype as
            | ({
                  __vfxMetricsPatched?: boolean;
                  getTextWidth?: () => number;
              } & Record<string, unknown>)
            | undefined;
        if (proto && !proto.__vfxMetricsPatched && typeof proto.getTextWidth === 'function') {
            proto.__vfxMetricsPatched = true;
            const origGetTextWidth = proto.getTextWidth;
            const fallbackFont = this.getSystemFontFamily();
            proto.getTextWidth = function (this: {
                _preMeasuredWidth?: number | null;
                text?: string | null;
                bold?: boolean;
                fontSize?: number;
                fontFamily?: string | null;
                font?: string;
            }): number {
                if (this._preMeasuredWidth != null) return this._preMeasuredWidth;
                if (!this.text) return 0;
                const ctx =
                    layaAny.Render2DProcessor?.runner?._textRender?.ctx || layaAny.Browser?.context;
                if (!ctx) return origGetTextWidth.call(this);
                const fam = this.fontFamily || layaAny.Config?.defaultFont || fallbackFont;
                const size = this.fontSize || 20;
                if (ctx.textAlign && ctx.textAlign !== 'start') ctx.textAlign = 'start';
                ctx.font = `${this.bold ? 'bold ' : ''}${size}px ${fam}`;
                const m = ctx.measureText(this.text);
                const rightExtent =
                    typeof m.actualBoundingBoxRight === 'number' && Number.isFinite(m.actualBoundingBoxRight)
                        ? m.actualBoundingBoxRight
                        : 0;
                return Math.max(m.width, rightExtent);
            };
        }
    }

    /** Safely apply translucent alpha without leaking multiplicative globalAlpha in Laya 3.4. */
    public static withAlpha(g: Laya.Graphics, alpha: number, draw: () => void): void {
        const a = Math.max(0, Math.min(1, alpha));
        if (a <= 0.001) return;
        g.save();
        g.alpha(a);
        draw();
        g.restore();
    }

    private static readonly _fontCache = new Map<string, { font: string; size: number }>();
    private static readonly MAX_ACTIVE_PARTICLES = 220;

    /** Normalize CSS font strings so LayaAir 3.4 FillTextCmd reliably enables bold + crisp OS-native font. */
    private static _normalizeFont(font: string): { font: string; size: number } {
        const cached = this._fontCache.get(font);
        if (cached) return cached;
        const sizeMatch = font.match(/(\d+(?:\.\d+)?)px/i);
        const size = sizeMatch ? Math.max(9, Math.round(parseFloat(sizeMatch[1]))) : 20;
        const isBold = /\b(bold|600|700|800|900)\b/i.test(font);
        const isItalic = /\bitalic\b/i.test(font);
        const prefix = `${isItalic ? 'italic ' : ''}${isBold ? 'bold ' : ''}`;
        const result = {
            font: `${prefix}${size}px ${this.getSystemFontFamily()}`,
            size,
        };
        if (this._fontCache.size > 256) this._fontCache.clear();
        this._fontCache.set(font, result);
        return result;
    }

    /**
     * Commercial 4-tier typography renderer (T1-T4):
     * - For small UI copy (<= 13px) avoids muddy black outlines, using a crisp 1px drop shadow instead.
     * - For bold headers / core numbers (> 13px) uses tight outline or crisp elevation shadow.
     */
    public static drawCrispText(
        g: Laya.Graphics,
        text: string,
        x: number,
        y: number,
        font: string,
        fillColor: string,
        align: 'left' | 'center' | 'right' = 'center',
        shadowAlpha = 0.72
    ): void {
        this.ensureLayaTextMetricsFix();
        const norm = this._normalizeFont(font);
        if (shadowAlpha > 0.02) {
            g.save();
            g.alpha(shadowAlpha);
            g.fillText(text, x, y + 1.2, norm.font, '#050812', align);
            g.restore();
        }
        g.fillText(text, x, y, norm.font, fillColor, align);
    }

    /** Exact LayaAir 3.4 text wrapper with Retina-safe bold parsing and proportional stroke clamping. */
    public static drawText(
        g: Laya.Graphics,
        text: string,
        x: number,
        y: number,
        font: string,
        fillColor: string,
        borderColor = '#0A0D14',
        lineWidth = 3,
        align: 'left' | 'center' | 'right' = 'center'
    ): void {
        this.ensureLayaTextMetricsFix();
        const norm = this._normalizeFont(font);
        if (lineWidth <= 0 || !borderColor || borderColor === 'transparent') {
            g.fillText(text, x, y, norm.font, fillColor, align);
            return;
        }
        // Keep stroke subtle on small Chinese text so dark outlines never swallow thin strokes
        const maxStroke = norm.size <= 22 ? 1.8 : norm.size <= 30 ? 2.6 : Math.max(3, norm.size * 0.11);
        const safeStroke = Math.min(lineWidth, maxStroke);
        g.fillBorderText(text, x, y, norm.font, fillColor, align, safeStroke, borderColor);
    }

    /** Draw aspect-ratio-preserving sprite centered at (cx, cy) inside a max box. */
    public static drawSpriteFit(
        g: Laya.Graphics,
        atlas: TextureAtlasManager,
        key: string,
        cx: number,
        cy: number,
        maxW: number,
        maxH: number,
        rotation = 0,
        alpha = 1,
        flipX = false,
        color?: string | null,
        blendMode?: string | null
    ): boolean {
        const tex = atlas.get(key);
        if (!tex) return false;
        const tw = Math.max(1, tex.width || tex.sourceWidth || 100);
        const th = Math.max(1, tex.height || tex.sourceHeight || 100);
        const scale = Math.min(maxW / tw, maxH / th);
        const w = tw * scale;
        const h = th * scale;
        if (Math.abs(rotation) > 0.001 || flipX) {
            const m = new Laya.Matrix();
            m.translate(-w * 0.5, -h * 0.5);
            if (flipX) m.scale(-1, 1);
            if (Math.abs(rotation) > 0.001) m.rotate(rotation);
            m.translate(cx, cy);
            g.drawTexture(tex, 0, 0, w, h, m, alpha, color ?? null, blendMode ?? null);
        } else {
            g.drawTexture(tex, cx - w * 0.5, cy - h * 0.5, w, h, null, alpha, color ?? null, blendMode ?? null);
        }
        return true;
    }

    /** Crisp comic-outlined HP bar matching the concept art (green for player, crimson for enemy). */
    public static drawHpBar(
        g: Laya.Graphics,
        cx: number,
        cy: number,
        w: number,
        h: number,
        ratio: number,
        fillColor: string,
        bgColor = '#1C2230',
        borderColor = '#0A0D14'
    ): void {
        const r = Math.max(0, Math.min(1, ratio));
        const x = cx - w * 0.5;
        const y = cy - h * 0.5;
        g.drawRect(x - 2, y - 2, w + 4, h + 4, borderColor);
        g.drawRect(x, y, w, h, bgColor);
        if (r > 0.001) {
            const fw = Math.max(2, w * r);
            g.drawRect(x, y, fw, h, fillColor);
            this.withAlpha(g, 0.32, () => {
                g.drawRect(x, y, fw, Math.max(2, h * 0.3), '#FFFFFF');
            });
        }
    }

    /** Jagged multi-pass lightning bolt between two points (outer glow + bright core). */
    public static drawLightning(
        g: Laya.Graphics,
        x1: number,
        y1: number,
        x2: number,
        y2: number,
        outerColor: string,
        innerColor = '#FFFFFF',
        segments = 7,
        jitter = 16,
        seed = 0,
        thickness = 4
    ): void {
        const pts: number[] = [x1, y1];
        const dx = x2 - x1;
        const dy = y2 - y1;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;
        for (let i = 1; i < segments; i++) {
            const t = i / segments;
            const n = Math.sin(seed * 13.7 + i * 7.31) * Math.cos(seed * 5.1 + i * 11.9);
            const off = n * jitter;
            pts.push(x1 + dx * t + nx * off, y1 + dy * t + ny * off);
        }
        pts.push(x2, y2);
        this.withAlpha(g, 0.45, () => {
            g.drawLines(0, 0, pts, outerColor, thickness * 2.4);
        });
        g.drawLines(0, 0, pts, outerColor, thickness * 1.15);
        g.drawLines(0, 0, pts, innerColor, Math.max(1.5, thickness * 0.65));
    }

    /** Glowing radial halo using concentric translucent circles. */
    public static drawGlowCircle(
        g: Laya.Graphics,
        x: number,
        y: number,
        radius: number,
        color: string,
        alpha = 0.35
    ): void {
        this.withAlpha(g, alpha * 0.32, () => {
            g.drawCircle(x, y, radius, color);
        });
        this.withAlpha(g, alpha * 0.55, () => {
            g.drawCircle(x, y, radius * 0.62, color);
        });
        this.withAlpha(g, alpha * 0.85, () => {
            g.drawCircle(x, y, radius * 0.3, '#FFFFFF');
        });
    }

    /** Curved glowing slash crescent arc (for Hero Knight / Katana). */
    public static drawSlashArc(
        g: Laya.Graphics,
        cx: number,
        cy: number,
        radius: number,
        startAngle: number,
        endAngle: number,
        outerColor: string,
        coreColor = '#FFFFFF',
        steps = 18,
        thickness = 22
    ): void {
        const poly: number[] = [];
        for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const a = startAngle + (endAngle - startAngle) * t;
            const taper = Math.sin(t * Math.PI);
            const rOut = radius + thickness * 0.65 * taper;
            poly.push(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut);
        }
        for (let i = steps; i >= 0; i--) {
            const t = i / steps;
            const a = startAngle + (endAngle - startAngle) * t;
            const taper = Math.sin(t * Math.PI);
            const rIn = radius - thickness * 0.55 * taper;
            poly.push(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
        }
        this.withAlpha(g, 0.5, () => {
            g.drawPoly(0, 0, poly, outerColor);
        });
        const core: number[] = [];
        for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const a = startAngle + (endAngle - startAngle) * t;
            const taper = Math.sin(t * Math.PI);
            const rOut = radius + thickness * 0.28 * taper;
            core.push(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut);
        }
        for (let i = steps; i >= 0; i--) {
            const t = i / steps;
            const a = startAngle + (endAngle - startAngle) * t;
            const taper = Math.sin(t * Math.PI);
            const rIn = radius - thickness * 0.18 * taper;
            core.push(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
        }
        this.withAlpha(g, 0.94, () => {
            g.drawPoly(0, 0, core, coreColor);
        });
    }

    /** Bold directional arrow with comic outline (for tactics push / enemy warning telegraphs). */
    public static drawArrow(
        g: Laya.Graphics,
        x1: number,
        y1: number,
        x2: number,
        y2: number,
        color: string,
        width = 8,
        headLen = 22,
        outlineColor = '#0A0D14'
    ): void {
        const dx = x2 - x1;
        const dy = y2 - y1;
        const len = Math.hypot(dx, dy);
        if (len < 6) return;
        const ux = dx / len;
        const uy = dy / len;
        const nx = -uy;
        const ny = ux;
        const shaftEnd = Math.max(0, len - headLen);
        const sx = x1 + ux * shaftEnd;
        const sy = y1 + uy * shaftEnd;
        const hw = width * 0.5;
        const hhw = headLen * 0.62;
        const poly = [
            x1 + nx * hw, y1 + ny * hw,
            sx + nx * hw, sy + ny * hw,
            sx + nx * hhw, sy + ny * hhw,
            x2, y2,
            sx - nx * hhw, sy - ny * hhw,
            sx - nx * hw, sy - ny * hw,
            x1 - nx * hw, y1 - ny * hw,
        ];
        g.drawPoly(0, 0, poly, color, outlineColor, 2.5);
    }

    /** Update & draw a particle list in one clean low-GC pass (swap-pop eviction, zero closure alloc). */
    public static updateAndDrawParticles(g: Laya.Graphics, list: VfxParticle[], dt: number): void {
        for (let i = list.length - 1; i >= 0; i--) {
            const p = list[i];
            p.life -= dt;
            if (p.life <= 0) {
                const last = list.length - 1;
                if (i !== last) list[i] = list[last];
                list.pop();
                continue;
            }
            p.vy += p.gravity * dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            const ratio = Math.max(0, Math.min(1, p.life / p.maxLife));
            if (ratio <= 0.005) continue;
            g.save();
            g.alpha(ratio);
            if (p.glow) {
                g.drawCircle(p.x, p.y, p.size * (0.6 + ratio * 1.0), p.color);
                g.drawCircle(p.x, p.y, p.size * 0.45 * ratio, '#FFFFFF');
            } else {
                g.drawCircle(p.x, p.y, Math.max(1.5, p.size * ratio), p.color);
            }
            g.restore();
        }
    }

    /** Spawn burst of stylized sparks/debris with hard cap recycle to prevent mobile GC spikes. */
    public static spawnBurst(
        list: VfxParticle[],
        x: number,
        y: number,
        count: number,
        color: string,
        speed = 200,
        size = 6,
        gravity = 220,
        glow = true
    ): void {
        for (let i = 0; i < count; i++) {
            const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.6;
            const sp = speed * (0.45 + Math.random() * 0.85);
            const life = 0.25 + Math.random() * 0.35;
            if (list.length >= this.MAX_ACTIVE_PARTICLES) {
                // Recycle the particle with shortest remaining life instead of unbounded allocation
                let minIdx = 0;
                for (let j = 1; j < list.length; j++) {
                    if (list[j].life < list[minIdx].life) minIdx = j;
                }
                const p = list[minIdx];
                p.x = x;
                p.y = y;
                p.vx = Math.cos(a) * sp;
                p.vy = Math.sin(a) * sp;
                p.life = life;
                p.maxLife = life;
                p.size = size * (0.7 + Math.random() * 0.6);
                p.color = color;
                p.gravity = gravity;
                p.glow = glow;
            } else {
                list.push({
                    x,
                    y,
                    vx: Math.cos(a) * sp,
                    vy: Math.sin(a) * sp,
                    life,
                    maxLife: life,
                    size: size * (0.7 + Math.random() * 0.6),
                    color,
                    gravity,
                    glow,
                });
            }
        }
    }

    /** Draw floating damage numbers with frame-rate-independent damping and zero hot-loop closures. */
    public static updateAndDrawFloats(g: Laya.Graphics, list: FloatNumber[], dt: number): void {
        const damp = Math.pow(0.025, Math.min(0.05, Math.max(0, dt)));
        for (let i = list.length - 1; i >= 0; i--) {
            const f = list[i];
            f.life -= dt;
            if (f.life <= 0) {
                const last = list.length - 1;
                if (i !== last) list[i] = list[last];
                list.pop();
                continue;
            }
            f.y += f.vy * dt;
            f.vy *= damp;
            const alpha = Math.min(1, (f.life / f.maxLife) * 1.6);
            if (alpha <= 0.005) continue;
            g.save();
            g.alpha(alpha);
            this.drawText(
                g,
                f.text,
                f.x,
                f.y,
                `900 ${Math.round(f.size)}px system-ui, -apple-system, sans-serif`,
                f.color,
                '#0A0D14',
                5,
                'center'
            );
            g.restore();
        }
    }

    /** Draw a crisp comic rounded button. */
    public static drawButton(
        g: Laya.Graphics,
        x: number,
        y: number,
        w: number,
        h: number,
        label: string,
        fillColor: string,
        borderColor = '#FDE68A',
        textColor = '#FFFFFF',
        fontSize = 18
    ): void {
        const r = Math.min(14, h * 0.35);
        this.withAlpha(g, 0.45, () => {
            g.drawPath(x, y + 4, this._roundRectPath(w, h, r), { fillStyle: '#000000' });
        });
        g.drawPath(
            x,
            y,
            this._roundRectPath(w, h, r),
            { fillStyle: fillColor },
            { strokeStyle: borderColor, lineWidth: 2.5 }
        );
        this.withAlpha(g, 0.2, () => {
            g.drawRect(x + 8, y + 4, w - 16, Math.max(4, h * 0.28), '#FFFFFF');
        });
        if (label) {
            this.ensureLayaTextMetricsFix();
            const normFont = `bold ${fontSize}px ${this.getSystemFontFamily()}`;
            const tx = x + w * 0.5;
            const ty = y + h * 0.5 - fontSize * 0.54;
            if (this._isDarkHex(textColor)) {
                // Crisp dark text on light buttons/pills — no dark outline or drop shadow!
                g.fillText(label, tx, ty, normFont, textColor, 'center');
            } else {
                // Crisp light text with soft drop shadow instead of muddy thick outline
                this.withAlpha(g, 0.34, () => {
                    g.fillText(label, tx, ty + 2, normFont, '#0A0D14', 'center');
                });
                g.fillText(label, tx, ty, normFont, textColor, 'center');
            }
        }
    }

    private static _isDarkHex(hex: string): boolean {
        const clean = hex.trim().replace('#', '');
        if (clean.length !== 6) return false;
        const r = parseInt(clean.slice(0, 2), 16);
        const g = parseInt(clean.slice(2, 4), 16);
        const b = parseInt(clean.slice(4, 6), 16);
        if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return false;
        return 0.299 * r + 0.587 * g + 0.114 * b < 155;
    }

    private static _roundRectPath(w: number, h: number, r: number): unknown[][] {
        return [
            ['moveTo', r, 0],
            ['lineTo', w - r, 0],
            ['arcTo', w, 0, w, r, r],
            ['lineTo', w, h - r],
            ['arcTo', w, h, w - r, h, r],
            ['lineTo', r, h],
            ['arcTo', 0, h, 0, h - r, r],
            ['lineTo', 0, r],
            ['arcTo', 0, 0, r, 0, r],
            ['closePath'],
        ];
    }

    public static hitRect(px: number, py: number, x: number, y: number, w: number, h: number): boolean {
        return px >= x && px <= x + w && py >= y && py <= y + h;
    }
}
