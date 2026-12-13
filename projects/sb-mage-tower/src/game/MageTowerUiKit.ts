/**
 * Fantasy Astrolabe Commercial UI Primitives & Tactile Spring System for 《星穹魔塔 / Arcane Spire》.
 * (Phase 4 R36–R55 & Phase 5 R56–R60)
 *
 * Benchmarks Interface In Game (Hades, Genshin Impact, AFK Journey, Diablo IV):
 * - Motif A: Obsidian + Antique Gold hairlines, 45° architectural chamfers, filigree brackets
 * - Crisp multi-layer vector game icons (`MtIcons`) replacing bare character placeholders
 * - Single-CTA visual hierarchy, unified resource rail with rolling counter pop
 * - Winged Diablo/Hades Boss HP bar with 50% phase split & live status badges
 * - `UiFeedbackState` tactile press squash, pop springs, unaffordable wiggle & touch ripples
 */

import { chamferPath, octaPoly, roundRectPath } from '../framework/mvp/UiKit';
import { VfxDraw } from '../framework/mvp/VfxDraw';
import { MtRarity } from './MageTowerConfig';
import { MtIconKind, MtIcons } from './MageTowerIcons';

export const MT_THEME = {
    obsidianTop: '#162038',
    obsidianMid: '#0F172A',
    obsidianBot: '#090F1E',
    glassCard: '#111A2E',
    glassCardHover: '#192642',
    wellBg: '#070C17',
    goldFrame: '#D6B672',
    goldBright: '#F6E2AC',
    goldMuted: '#6E5E3E',
    ivoryText: '#F8F4EA',
    mutedText: '#B4C2D8',
    subtleText: '#7A8BA8',
    ctaPrimaryFill: '#059669',
    ctaPrimaryHover: '#10B981',
    ctaPrimaryLip: '#064E3B',
    ctaGoldFill: '#CA8A04',
    ctaGoldHover: '#EAB308',
    ctaGoldLip: '#713F12',
    ctaIaaFill: '#D97706',
    ctaIaaHover: '#F59E0B',
    ctaIaaLip: '#7C2D12',
    ctaSecondaryFill: '#1C2840',
    ctaSecondaryLip: '#0D1424',
    ctaCostFill: '#192236',
    ctaCostLip: '#0B101D',
    ctaDisabledFill: '#141B2B',
    ctaDisabledLip: '#0A0F1A',
    dangerRed: '#EF4444',
    shieldBlue: '#38BDF8',
    soulPurple: '#C084FC',
    gemGreen: '#34D399',
    goldCoin: '#FACC15',
} as const;

export const RARITY_STYLE: Record<MtRarity, { border: string; topBg: string; botBg: string; labelZh: string }> = {
    common: { border: '#94A3B8', topBg: '#243146', botBg: '#141B29', labelZh: '普通' },
    rare: { border: '#C084FC', topBg: '#321B54', botBg: '#190E2D', labelZh: '稀有' },
    epic: { border: '#F59E0B', topBg: '#4A2C0F', botBg: '#221307', labelZh: '史诗' },
};

export interface UiHitRegion {
    id: string;
    x: number;
    y: number;
    w: number;
    h: number;
    onClick: () => void;
    onHold?: () => void;
    tooltip?: string;
}

export interface UiTouchRipple {
    x: number;
    y: number;
    life: number;
    maxLife: number;
    color: string;
}

/** Zero-GC Tactile Micro-Interaction & Spring Controller (Phase 5 R56–R60). */
export class UiFeedbackState {
    public pressedId: string | null = null;
    public hoveredId: string | null = null;
    public tabIndicatorX = 0;
    public tabIndicatorInit = false;

    // Rolling animated counters with pop bounce
    public dispGold = 0;
    public dispSouls = 0;
    public dispGems = 0;
    public goldPop = 0;
    public soulPop = 0;
    public gemPop = 0;
    private _lastGold = -1;
    private _lastSouls = -1;
    private _lastGems = -1;

    private readonly _pops = new Map<string, number>();
    private readonly _wiggles = new Map<string, number>();
    private readonly _hoverT = new Map<string, number>();
    private readonly _pressT = new Map<string, number>();
    public readonly ripples: UiTouchRipple[] = [];

    constructor() {
        for (let i = 0; i < 12; i++) {
            this.ripples.push({ x: 0, y: 0, life: 0, maxLife: 0.34, color: '#F6E0A6' });
        }
    }

    public triggerPop(id: string): void {
        this._pops.set(id, 1.0);
    }

    public triggerWiggle(id: string): void {
        this._wiggles.set(id, 1.0);
    }

    public spawnRipple(x: number, y: number, color = '#F6E0A6'): void {
        for (let i = 0; i < this.ripples.length; i++) {
            if (this.ripples[i].life <= 0) {
                const r = this.ripples[i];
                r.x = x;
                r.y = y;
                r.maxLife = 0.34;
                r.life = r.maxLife;
                r.color = color;
                return;
            }
        }
        const r = this.ripples[0];
        r.x = x;
        r.y = y;
        r.maxLife = 0.34;
        r.life = r.maxLife;
        r.color = color;
    }

    public getPop(id: string): number {
        return this._pops.get(id) ?? 0;
    }

    public getWiggleX(id: string): number {
        const w = this._wiggles.get(id) ?? 0;
        if (w <= 0) return 0;
        return Math.sin(w * Math.PI * 6) * w * 5.5;
    }

    public getHoverT(id: string): number {
        return this._hoverT.get(id) ?? (this.hoveredId === id ? 1 : 0);
    }

    public getPressT(id: string): number {
        return this._pressT.get(id) ?? (this.pressedId === id ? 1 : 0);
    }

    public update(dt: number, targetGold: number, targetSouls: number, targetGems: number): void {
        if (this._lastGold < 0) {
            this.dispGold = targetGold;
            this.dispSouls = targetSouls;
            this.dispGems = targetGems;
            this._lastGold = targetGold;
            this._lastSouls = targetSouls;
            this._lastGems = targetGems;
        }
        if (targetGold > this._lastGold) this.goldPop = 1;
        if (targetSouls > this._lastSouls) this.soulPop = 1;
        if (targetGems > this._lastGems) this.gemPop = 1;
        this._lastGold = targetGold;
        this._lastSouls = targetSouls;
        this._lastGems = targetGems;

        const lerp = Math.min(1, dt * 11);
        this.dispGold += (targetGold - this.dispGold) * lerp;
        this.dispSouls += (targetSouls - this.dispSouls) * lerp;
        this.dispGems += (targetGems - this.dispGems) * lerp;
        if (Math.abs(targetGold - this.dispGold) < 0.6) this.dispGold = targetGold;
        if (Math.abs(targetSouls - this.dispSouls) < 0.6) this.dispSouls = targetSouls;
        if (Math.abs(targetGems - this.dispGems) < 0.6) this.dispGems = targetGems;

        if (this.goldPop > 0) this.goldPop = Math.max(0, this.goldPop - dt * 4.5);
        if (this.soulPop > 0) this.soulPop = Math.max(0, this.soulPop - dt * 4.5);
        if (this.gemPop > 0) this.gemPop = Math.max(0, this.gemPop - dt * 4.5);

        for (const [k, v] of this._pops.entries()) {
            const nv = v - dt * 4.2;
            if (nv <= 0) this._pops.delete(k);
            else this._pops.set(k, nv);
        }
        for (const [k, v] of this._wiggles.entries()) {
            const nv = v - dt * 3.8;
            if (nv <= 0) this._wiggles.delete(k);
            else this._wiggles.set(k, nv);
        }
        // Smooth hover/press spring interpolation (R56 polish)
        const springStep = Math.min(1, dt * 15);
        if (this.hoveredId && !this._hoverT.has(this.hoveredId)) this._hoverT.set(this.hoveredId, 0);
        for (const [k, v] of this._hoverT.entries()) {
            const target = this.hoveredId === k ? 1 : 0;
            const nv = v + (target - v) * springStep;
            if (target === 0 && nv < 0.015) this._hoverT.delete(k);
            else this._hoverT.set(k, nv);
        }
        if (this.pressedId && !this._pressT.has(this.pressedId)) this._pressT.set(this.pressedId, 0);
        for (const [k, v] of this._pressT.entries()) {
            const target = this.pressedId === k ? 1 : 0;
            const nv = v + (target - v) * Math.min(1, dt * 22);
            if (target === 0 && nv < 0.015) this._pressT.delete(k);
            else this._pressT.set(k, nv);
        }
        for (let i = 0; i < this.ripples.length; i++) {
            if (this.ripples[i].life > 0) {
                this.ripples[i].life = Math.max(0, this.ripples[i].life - dt);
            }
        }
    }

    public renderRipples(g: Laya.Graphics): void {
        for (let i = 0; i < this.ripples.length; i++) {
            const r = this.ripples[i];
            if (r.life <= 0) continue;
            const t = 1 - r.life / r.maxLife;
            const rad = 8 + t * 32;
            VfxDraw.withAlpha(g, (1 - t) * 0.65, () => {
                g.drawCircle(r.x, r.y, rad, undefined, r.color, 2.2 * (1 - t * 0.5));
            });
        }
    }
}

export class MtUiDraw {
    private static _measureCtx: CanvasRenderingContext2D | null = null;
    private static readonly _wrapCache = new Map<string, string[]>();

    /** Accurate pixel width measurement using OS-matched canvas font (falls back cleanly in Node). */
    public static measureTextWidth(text: string, font: string): number {
        if (!text) return 0;
        const sizeMatch = font.match(/(\d+(?:\.\d+)?)px/i);
        const size = sizeMatch ? Math.max(9, parseFloat(sizeMatch[1])) : 14;
        const bold = /\b(bold|600|700|800|900)\b/i.test(font);
        if (typeof document !== 'undefined') {
            if (!this._measureCtx) {
                const c = document.createElement('canvas');
                c.width = 4;
                c.height = 4;
                this._measureCtx = c.getContext('2d');
            }
            if (this._measureCtx) {
                this._measureCtx.font = `${bold ? 'bold ' : ''}${size}px ${VfxDraw.getSystemFontFamily()}`;
                return this._measureCtx.measureText(text).width;
            }
        }
        let w = 0;
        for (let i = 0; i < text.length; i++) {
            const code = text.charCodeAt(i);
            w += code > 255 ? size * 1.02 : size * 0.58;
        }
        return w;
    }

    /**
     * Pixel-accurate CJK + numeric-token safe line wrapper.
     * Never splits atomic numeric/unit runs like `+40%`, `15%`, `2.5s`, `×5`, `Lv.3` across lines!
     */
    public static wrapTextLines(text: string, maxPx: number, font: string, maxLines = 4): string[] {
        const key = `${maxPx}|${font}|${maxLines}|${text}`;
        const hit = this._wrapCache.get(key);
        if (hit) return hit;

        // Split into atomic tokens: numeric/ASCII runs stay intact; CJK chars break individually
        const tokens = text.match(/[+-×x]?\d+(?:\.\d+)?[%s级层秒倍次]?|[A-Za-z0-9._+/×-]+|./gu) ?? [text];
        const lines: string[] = [];
        let cur = '';
        for (let i = 0; i < tokens.length; i++) {
            const tok = tokens[i];
            if (tok === '\n') {
                lines.push(cur.trim());
                cur = '';
                continue;
            }
            const next = cur + tok;
            if (cur.length > 0 && this.measureTextWidth(next, font) > maxPx) {
                lines.push(cur.trim());
                cur = tok === ' ' ? '' : tok;
                if (lines.length >= maxLines) break;
            } else {
                cur = next;
            }
        }
        if (cur.trim().length > 0 && lines.length < maxLines) {
            lines.push(cur.trim());
        }
        if (this._wrapCache.size > 512) this._wrapCache.clear();
        this._wrapCache.set(key, lines);
        return lines;
    }

    /** Sleek quiet obsidian-glass inner card for upgrades, boon panels & modal rows (no Russian-doll double borders!). */
    public static drawGlassCard(
        g: Laya.Graphics,
        x: number,
        y: number,
        w: number,
        h: number,
        opts?: {
            cut?: number;
            fill?: string;
            border?: string;
            borderW?: number;
            accentLeft?: string;
            alpha?: number;
            shadow?: boolean;
            glowTint?: string;
        }
    ): void {
        const cut = opts?.cut ?? 8;
        const fill = opts?.fill ?? MT_THEME.glassCard;
        const border = opts?.border ?? 'rgba(214,182,114,0.30)';
        const borderW = opts?.borderW ?? 1.1;
        const alpha = opts?.alpha ?? 0.90;

        if (opts?.shadow !== false) {
            VfxDraw.withAlpha(g, 0.36 * alpha, () => {
                g.drawPath(x, y + 3, chamferPath(w, h, cut), { fillStyle: '#03060D' });
            });
        }
        VfxDraw.withAlpha(g, alpha, () => {
            g.drawPath(x, y, chamferPath(w, h, cut), { fillStyle: fill });
            // Single subtle upper glass sheen (zero stairstep stripes!)
            VfxDraw.withAlpha(g, 0.048, () => {
                g.drawPath(x + 1, y + 1, chamferPath(w - 2, Math.min(26, h * 0.35), Math.max(2, cut - 1), Math.max(2, cut - 1), 0, 0), {
                    fillStyle: '#FFFFFF',
                });
            });
            if (opts?.glowTint) {
                VfxDraw.withAlpha(g, 0.10, () => {
                    g.drawPath(x + 1, y + 1, chamferPath(w - 2, Math.min(34, h * 0.42), Math.max(2, cut - 1), Math.max(2, cut - 1), 0, 0), {
                        fillStyle: opts.glowTint!,
                    });
                });
            }
        });
        if (opts?.accentLeft) {
            g.drawRect(x + 1.5, y + Math.max(4, cut * 0.7), 3, Math.max(6, h - Math.max(8, cut * 1.4)), opts.accentLeft);
        }
        if (borderW > 0) {
            g.drawPath(x, y, chamferPath(w, h, cut), undefined, { strokeStyle: border, lineWidth: borderW });
        }
        if (w >= 48) {
            VfxDraw.withAlpha(g, 0.24, () => {
                g.drawLine(x + cut + 3, y + 1.1, x + w - cut - 3, y + 1.1, '#FFF8E6', 1.0);
            });
        }
    }

    /** Sleek rounded rarity / archetype / status pill tag. */
    public static drawTagPill(
        g: Laya.Graphics,
        x: number,
        y: number,
        w: number,
        h: number,
        label: string,
        bg: string,
        border: string,
        fg: string,
        fontSize = 10
    ): void {
        g.drawPath(x, y, roundRectPath(w, h, h * 0.48), { fillStyle: bg }, { strokeStyle: border, lineWidth: 1.0 });
        VfxDraw.drawText(g, label, x + w * 0.5, y + (h - fontSize) * 0.5 - 1, `bold ${fontSize}px`, fg, 'transparent', 0, 'center');
    }

    /** Architectural obsidian-glass panel with clean smooth surface, gold rim & optional top-level modal filigree. */
    public static drawOrnatePanel(
        g: Laya.Graphics,
        x: number,
        y: number,
        w: number,
        h: number,
        opts?: {
            cut?: number;
            fillTop?: string;
            fillBot?: string;
            border?: string;
            borderW?: number;
            rivets?: boolean;
            filigree?: boolean;
            alpha?: number;
        }
    ): void {
        const cut = opts?.cut ?? 10;
        const fillTop = opts?.fillTop ?? MT_THEME.obsidianTop;
        const fillBot = opts?.fillBot ?? MT_THEME.obsidianBot;
        const border = opts?.border ?? MT_THEME.goldFrame;
        const borderW = opts?.borderW ?? 1.4;
        const alpha = opts?.alpha ?? 0.94;

        // Layer 1: Soft grounded drop shadow
        VfxDraw.withAlpha(g, 0.50 * alpha, () => {
            g.drawPath(x, y + 4, chamferPath(w, h, cut), { fillStyle: '#03060E' });
        });

        // Layer 2: Clean obsidian-glass surface with subtle upper tint (eliminates 3-band hard stripes!)
        VfxDraw.withAlpha(g, alpha, () => {
            g.drawPath(x, y, chamferPath(w, h, cut), { fillStyle: fillBot });
            const cIn = Math.max(2, cut - 1);
            // Smooth top header ambient glaze (subtle, never creates stairstep bands)
            VfxDraw.withAlpha(g, 0.55, () => {
                g.drawPath(x + 1, y + 1, chamferPath(w - 2, Math.min(48, h * 0.42), cIn, cIn, 0, 0), { fillStyle: fillTop });
            });
            VfxDraw.withAlpha(g, 0.055, () => {
                g.drawPath(x + 1, y + 1, chamferPath(w - 2, Math.min(22, h * 0.22), cIn, cIn, 0, 0), { fillStyle: '#E2E8F0' });
            });
        });

        // Layer 3: Crisp outer border + warm 1px top specular catchlight
        if (borderW > 0) {
            g.drawPath(x, y, chamferPath(w, h, cut), undefined, { strokeStyle: border, lineWidth: borderW });
        }
        if (w >= 48 && h >= 28) {
            VfxDraw.withAlpha(g, 0.34, () => {
                g.drawLine(x + cut + 4, y + 1.2, x + w - cut - 4, y + 1.2, '#FFF8E6', 1.15);
            });
        }

        // Layer 4: Inner hairline + Filigree L-brackets ONLY on ceremonial top-level frames (`filigree` or `rivets`)
        if ((opts?.filigree || opts?.rivets) && w >= 120 && h >= 72) {
            VfxDraw.withAlpha(g, 0.18, () => {
                g.drawPath(x + 4, y + 4, chamferPath(w - 8, h - 8, Math.max(2, cut - 3)), undefined, {
                    strokeStyle: MT_THEME.goldBright,
                    lineWidth: 0.9,
                });
            });
            const bl = Math.min(20, cut + 8);
            VfxDraw.withAlpha(g, 0.72, () => {
                g.drawLine(x + cut + 2, y + 5, x + cut + bl, y + 5, MT_THEME.goldBright, 1.3);
                g.drawLine(x + w - cut - bl, y + 5, x + w - cut - 2, y + 5, MT_THEME.goldBright, 1.3);
                g.drawLine(x + cut + 2, y + h - 5, x + cut + bl, y + h - 5, MT_THEME.goldMuted, 1.1);
                g.drawLine(x + w - cut - bl, y + h - 5, x + w - cut - 2, y + h - 5, MT_THEME.goldMuted, 1.1);
            });
        }

        // Layer 5: Corner diamond rivets (only on top-level frames)
        if (opts?.rivets && w >= 90 && h >= 60) {
            const inset = Math.max(9, cut * 0.85);
            const pts: Array<[number, number]> = [
                [x + inset, y + inset],
                [x + w - inset, y + inset],
                [x + inset, y + h - inset],
                [x + w - inset, y + h - inset],
            ];
            for (const [rx, ry] of pts) {
                g.drawPoly(rx, ry, [0, -2.4, 2.4, 0, 0, 2.4, -2.4, 0], MT_THEME.goldBright, '#0B101E', 0.8);
            }
        }
    }

    /** Commercial satin-bevel CTA button with strict visual hierarchy, measured icon+text centering & spring feel. */
    public static drawButton(
        g: Laya.Graphics,
        x: number,
        y: number,
        w: number,
        h: number,
        label: string,
        opts?: {
            subLabel?: string;
            variant?: 'primary' | 'gold' | 'iaa' | 'secondary' | 'danger' | 'cost';
            disabled?: boolean;
            hovered?: boolean;
            pressed?: boolean;
            pop?: number;
            wiggleX?: number;
            icon?: MtIconKind;
            iconColor?: string;
            cut?: number;
            fontSize?: number;
            time?: number;
            sheenOffset?: number;
        }
    ): void {
        const variant = opts?.variant ?? 'secondary';
        const disabled = Boolean(opts?.disabled);
        const hovered = Boolean(opts?.hovered) && !disabled;
        const pressed = Boolean(opts?.pressed) && !disabled;
        const pop = opts?.pop ?? 0;
        const cut = opts?.cut ?? 8;

        const liftY = pressed ? 1.8 : hovered ? -1.4 : -pop * 1.8;
        const lipH = pressed ? 1.0 : variant === 'cost' || variant === 'secondary' ? 2.0 : 2.8;
        const bx = x + (opts?.wiggleX ?? 0);
        const by = y + liftY;

        let fill: string = MT_THEME.ctaSecondaryFill;
        let lip: string = MT_THEME.ctaSecondaryLip;
        let border: string = hovered ? MT_THEME.goldBright : 'rgba(214,182,114,0.45)';
        let textCol: string = MT_THEME.ivoryText;
        let shadowCol = '#050812';

        if (disabled) {
            fill = MT_THEME.ctaDisabledFill;
            lip = MT_THEME.ctaDisabledLip;
            border = '#263147';
            textCol = '#5F708D';
            shadowCol = 'transparent';
        } else if (variant === 'primary') {
            fill = hovered ? MT_THEME.ctaPrimaryHover : MT_THEME.ctaPrimaryFill;
            lip = MT_THEME.ctaPrimaryLip;
            border = '#6EE7B7';
            textCol = '#FFFFFF';
            shadowCol = '#042F2E';
        } else if (variant === 'gold') {
            fill = hovered ? MT_THEME.ctaGoldHover : MT_THEME.ctaGoldFill;
            lip = MT_THEME.ctaGoldLip;
            border = '#FEF08A';
            textCol = '#FFFBEB';
            shadowCol = '#422006';
        } else if (variant === 'iaa') {
            fill = hovered ? MT_THEME.ctaIaaHover : MT_THEME.ctaIaaFill;
            lip = MT_THEME.ctaIaaLip;
            border = '#FDE68A';
            textCol = '#FFFBEB';
            shadowCol = '#451A03';
        } else if (variant === 'cost') {
            fill = hovered ? '#24314D' : MT_THEME.ctaCostFill;
            lip = MT_THEME.ctaCostLip;
            border = hovered ? '#FEF08A' : MT_THEME.goldFrame;
            textCol = '#FEF08A';
            shadowCol = '#050812';
        } else if (variant === 'danger') {
            fill = hovered ? '#EF4444' : '#DC2626';
            lip = '#7F1D1D';
            border = '#FCA5A5';
            textCol = '#FFF7F7';
            shadowCol = '#450A0A';
        } else if (hovered) {
            fill = '#253554';
        }

        // Bottom 3D lip
        g.drawPath(bx, by + lipH, chamferPath(w, h, cut), { fillStyle: lip });
        // Main satin surface
        g.drawPath(bx, by, chamferPath(w, h, cut), { fillStyle: fill }, { strokeStyle: border, lineWidth: variant === 'secondary' || variant === 'cost' ? 1.2 : 1.5 });

        // Purchase / click celebratory warm bloom
        if (pop > 0.05) {
            VfxDraw.withAlpha(g, pop * 0.36, () => {
                g.drawPath(bx - 1, by - 1, chamferPath(w + 2, h + 2, cut), { fillStyle: '#FEF08A' });
            });
        }

        // Refined crisp 1px satin top rim catchlight (replaces harsh 34% solid white plastic bar!)
        if (!disabled) {
            VfxDraw.withAlpha(g, hovered ? 0.16 : 0.09, () => {
                g.drawPath(bx + 2, by + 1.5, chamferPath(Math.max(4, w - 4), Math.min(12, h * 0.28), Math.max(2, cut - 1), Math.max(2, cut - 1), 0, 0), {
                    fillStyle: '#FFFFFF',
                });
            });
            VfxDraw.withAlpha(g, variant === 'secondary' ? 0.24 : 0.44, () => {
                g.drawLine(bx + cut + 3, by + 1.3, bx + w - cut - 3, by + 1.3, '#FFFBEB', 1.15);
            });
            // Subtle diagonal sheen sweep ONLY on Primary & IAA buttons (with optional phase offset)
            if ((variant === 'primary' || variant === 'iaa') && opts?.time !== undefined) {
                const phase = ((opts.time + (opts.sheenOffset ?? 0)) * 0.48) % 3.2;
                if (phase < 0.9) {
                    const p = phase / 0.9;
                    const skew = Math.min(16, h * 0.36);
                    const bandW = Math.min(24, Math.max(12, w * 0.12));
                    const rawX = bx - skew + (w + skew * 2 - bandW) * p;
                    const xTopL = Math.max(bx + cut, Math.min(bx + w - cut, rawX + skew * 0.5));
                    const xTopR = Math.max(xTopL, Math.min(bx + w - cut, rawX + skew * 0.5 + bandW));
                    const xBotL = Math.max(bx + cut, Math.min(bx + w - cut, rawX - skew * 0.5));
                    const xBotR = Math.max(xBotL, Math.min(bx + w - cut, rawX - skew * 0.5 + bandW));
                    if (xTopR - xTopL > 2 || xBotR - xBotL > 2) {
                        VfxDraw.withAlpha(g, 0.22 * Math.sin(p * Math.PI), () => {
                            g.drawPoly(0, 0, [xTopL, by + 2, xTopR, by + 2, xBotR, by + h - 2, xBotL, by + h - 2], '#FFFFFF');
                        });
                    }
                }
            }
        }

        const fSize = opts?.fontSize ?? (h >= 46 ? 16.5 : 13);
        const fontStr = `bold ${fSize}px`;
        const hasSub = Boolean(opts?.subLabel);
        const mainY = hasSub ? by + h * 0.5 - fSize * 0.92 : by + (h - fSize) * 0.5 - 1;

        // Measured icon + text centering (fixes both 80px wide-button canyons & narrow-button collisions!)
        let textX = bx + w * 0.5;
        let textAlign: 'left' | 'center' = 'center';
        if (opts?.icon) {
            const iconR = Math.min(9.5, h * 0.25);
            const gap = label ? 6 : 0;
            const textW = label ? this.measureTextWidth(label, fontStr) : 0;
            const clusterW = iconR * 2 + gap + textW;
            const startX = bx + Math.max(6, (w - clusterW) * 0.5);
            const icx = startX + iconR;
            const icy = hasSub ? mainY + fSize * 0.55 : by + h * 0.5;
            MtIcons.draw(
                g,
                opts.icon,
                icx,
                icy,
                iconR,
                opts.iconColor ?? (disabled ? '#5F708D' : variant === 'primary' ? '#ECFDF5' : MT_THEME.goldBright),
                '#FFFBEB'
            );
            if (label) {
                textX = startX + iconR * 2 + gap;
                textAlign = 'left';
            }
        }

        if (label) {
            if (shadowCol !== 'transparent') {
                VfxDraw.drawCrispText(g, label, textX, mainY, fontStr, textCol, textAlign, 0.72);
            } else {
                VfxDraw.drawText(g, label, textX, mainY, fontStr, textCol, 'transparent', 0, textAlign);
            }
        }

        if (opts?.subLabel) {
            VfxDraw.drawText(
                g,
                opts.subLabel,
                bx + w * 0.5,
                by + h * 0.5 + 3,
                'bold 10.5px',
                disabled ? '#5B6B86' : variant === 'secondary' || variant === 'cost' ? MT_THEME.mutedText : '#FFFBEB',
                'transparent',
                0,
                'center'
            );
        }
    }

    /** Ceremonial astrolabe title divider: ━━ ◆ TITLE ◆ ━━ */
    public static drawHeaderDivider(g: Laya.Graphics, cx: number, y: number, halfSpan: number, title: string): void {
        const lineY = y + 11;
        const gapHalf = Math.min(halfSpan - 18, Math.max(88, title.length * 10 + 18));
        VfxDraw.withAlpha(g, 0.58, () => {
            g.drawLine(cx - halfSpan, lineY, cx - gapHalf - 8, lineY, MT_THEME.goldFrame, 1.4);
            g.drawLine(cx + gapHalf + 8, lineY, cx + halfSpan, lineY, MT_THEME.goldFrame, 1.4);
        });
        g.drawPoly(cx - gapHalf, lineY, [0, -4.5, 4.5, 0, 0, 4.5, -4.5, 0], MT_THEME.goldBright);
        g.drawPoly(cx + gapHalf, lineY, [0, -4.5, 4.5, 0, 0, 4.5, -4.5, 0], MT_THEME.goldBright);
        VfxDraw.drawText(g, title, cx, y, 'bold 19px', MT_THEME.ivoryText, '#070B14', 2, 'center');
    }

    /** Metallic recessed HP / Progress bar with lagging white-gold damage-drain trail & optional phase markers. */
    public static drawMetallicBar(
        g: Laya.Graphics,
        x: number,
        y: number,
        w: number,
        h: number,
        ratio: number,
        trailRatio: number,
        fillMain: string,
        fillGlow: string,
        opts?: { border?: string; shieldRatio?: number; phaseMarker50?: boolean; label?: string }
    ): void {
        const r = Math.max(0, Math.min(1, ratio));
        const tr = Math.max(r, Math.min(1, trailRatio));
        const border = opts?.border ?? MT_THEME.goldFrame;

        g.drawPath(x, y, roundRectPath(w, h, h * 0.36), { fillStyle: '#090D18' }, { strokeStyle: border, lineWidth: 1.5 });

        if (tr > r + 0.004) {
            g.drawPath(x + 2, y + 2, roundRectPath(Math.max(4, (w - 4) * tr), h - 4, (h - 4) * 0.32), {
                fillStyle: '#FDE68A',
            });
        }

        if (r > 0.002) {
            const fw = Math.max(4, (w - 4) * r);
            g.drawPath(x + 2, y + 2, roundRectPath(fw, h - 4, (h - 4) * 0.32), { fillStyle: fillMain });
            VfxDraw.withAlpha(g, 0.34, () => {
                g.drawPath(x + 3, y + 2.5, roundRectPath(Math.max(2, fw - 2), Math.max(2, (h - 4) * 0.36), 2), {
                    fillStyle: fillGlow,
                });
            });
        }

        if (opts?.shieldRatio && opts.shieldRatio > 0.005) {
            const sw = Math.min(w - 4, (w - 4) * opts.shieldRatio);
            // Crisp crystalline cyan rim strip on top & bottom edge — NEVER washes out centered HP text!
            VfxDraw.withAlpha(g, 0.92, () => {
                g.drawPath(x + 2, y + 1.5, roundRectPath(Math.max(4, sw), 2.8, 1.4), { fillStyle: '#67E8F9' });
                g.drawPath(x + 2, y + h - 4.3, roundRectPath(Math.max(4, sw), 2.4, 1.2), { fillStyle: '#38BDF8' });
            });
        }

        if (opts?.phaseMarker50) {
            // Subtle top-rim diamond notch — does NOT slice across centered HP digits!
            const mx = x + w * 0.5;
            g.drawLine(mx, y, mx, y + 4, '#FEF08A', 1.4);
            g.drawLine(mx, y + h - 4, mx, y + h, '#FEF08A', 1.4);
            g.drawPoly(mx, y, [0, -4, 4, 0, 0, 4, -4, 0], '#FACC15', '#1C1408', 1);
        }

        if (opts?.label) {
            VfxDraw.drawCrispText(g, opts.label, x + w * 0.5, y + (h - 12) * 0.5 - 1, 'bold 11.5px', '#FFFFFF', 'center', 0.85);
        }
    }

    /** R41: Diablo IV / Hades Winged Boss Health Bar with Phase-2 aura & non-colliding live status badges. */
    public static drawWingedBossBar(
        g: Laya.Graphics,
        cx: number,
        y: number,
        w: number,
        title: string,
        hpRatio: number,
        trailRatio: number,
        hpLabel: string,
        opts: { phase2: boolean; chilled: boolean; burning: boolean; time: number }
    ): void {
        const x = cx - w * 0.5;
        const h = 48;
        const pulse = opts.phase2 ? 0.5 + 0.5 * Math.sin(opts.time * 8) : 0;
        const frameCol = opts.phase2 ? '#F43F5E' : '#EAB308';

        // Left & right winged diamond ornamental finials
        g.drawPoly(x - 10, y + h * 0.5, [-13, 0, 0, -9, 7, 0, 0, 9], '#121A2C', frameCol, 1.4);
        g.drawPoly(x + w + 10, y + h * 0.5, [13, 0, 0, -9, -7, 0, 0, 9], '#121A2C', frameCol, 1.4);

        this.drawOrnatePanel(g, x, y, w, h, {
            cut: 10,
            border: frameCol,
            borderW: opts.phase2 ? 2.0 : 1.5,
            fillTop: opts.phase2 ? '#31101C' : '#211421',
            fillBot: '#0D0914',
        });
        if (opts.phase2) {
            VfxDraw.withAlpha(g, 0.14 + pulse * 0.14, () => {
                g.drawPath(x + 2, y + 2, chamferPath(w - 4, h - 4, 8), { fillStyle: '#F43F5E' });
            });
        }

        // Boss Crown icon + smart title alignment (left-align when badges active so zero overlap!)
        const badgeCount = (opts.phase2 ? 1 : 0) + (opts.chilled ? 1 : 0) + (opts.burning ? 1 : 0);
        MtIcons.draw(g, 'crown', x + 21, y + 13, 7.2, '#FACC15', '#FEF08A');
        const alignLeft = badgeCount > 0 || w < 380;
        VfxDraw.drawCrispText(
            g,
            title,
            alignLeft ? x + 34 : cx,
            y + 5.5,
            'bold 12px',
            opts.phase2 ? '#FDA4AF' : '#FEF08A',
            alignLeft ? 'left' : 'center',
            0.85
        );

        let badgeX = x + w - 10;
        const drawBadge = (txt: string, bg: string, fg: string): void => {
            const bw = 36;
            badgeX -= bw + 4;
            this.drawTagPill(g, badgeX, y + 5, bw, 15, txt, bg, fg, fg, 9.5);
        };
        if (opts.phase2) drawBadge('狂暴', '#4C0519', '#FDA4AF');
        if (opts.chilled) drawBadge('寒霜', '#083344', '#67E8F9');
        if (opts.burning) drawBadge('灼烧', '#431407', '#FDBA74');

        this.drawMetallicBar(g, x + 14, y + 24, w - 28, 16, hpRatio, trailRatio, opts.phase2 ? '#F43F5E' : '#EF4444', '#FDA4AF', {
            border: '#FDE047',
            phaseMarker50: true,
            label: hpLabel,
        });
    }

    /** Boss Slam Counterplay Cast Bar docked cleanly below Winged Boss Bar when bossSlamWindup > 0. */
    public static drawBossSlamBar(
        g: Laya.Graphics,
        cx: number,
        y: number,
        w: number,
        castRatio: number,
        smiteHits: number,
        time: number,
        isPortrait = false
    ): void {
        const x = cx - w * 0.5;
        const h = 24;
        const clamped = Math.max(0, Math.min(1, castRatio));
        const pulse = 0.5 + 0.5 * Math.sin(time * 16);

        g.drawPath(
            x,
            y,
            chamferPath(w, h, 6),
            { fillStyle: '#280A14' },
            { strokeStyle: pulse > 0.5 ? '#FDE047' : '#F43F5E', lineWidth: 1.5 }
        );
        const fillW = Math.max(4, (w - 6) * clamped);
        g.drawPath(x + 3, y + 3, chamferPath(fillW, h - 6, 4), { fillStyle: '#E11D48' });
        VfxDraw.withAlpha(g, 0.30 + pulse * 0.22, () => {
            g.drawRect(x + 5, y + 3.5, Math.max(2, fillW - 4), 3, '#FDE047');
        });

        // Vector warning icon on left
        MtIcons.draw(g, 'warning', x + 16, y + h * 0.5, 6.5, '#FDE047', '#FFFFFF');

        // Two Tap-Smite guard-break diamond pips on right
        for (let i = 0; i < 2; i++) {
            const px = x + w - 28 + i * 14;
            const py = y + h * 0.5;
            const cracked = i < smiteHits;
            g.drawPoly(px, py, [0, -5, 5, 0, 0, 5, -5, 0], cracked ? '#38BDF8' : '#0F172A', '#FDE047', 1.2);
        }

        const label = isPortrait
            ? `重锤蓄力! 冰盾打断 · 点首领破招 (${Math.min(2, smiteHits)}/2)`
            : `重锤蓄力! [E]冰盾打断 · 点击首领破招 (${Math.min(2, smiteHits)}/2)`;
        VfxDraw.drawCrispText(g, label, cx - 6, y + 5.5, 'bold 10.5px', '#FEF08A', 'center', 0.85);
    }

    /** Unified Obsidian-Gold Resource Pill with rolling counter pop bounce (R38). */
    public static drawResourcePill(
        g: Laya.Graphics,
        x: number,
        y: number,
        w: number,
        h: number,
        icon: 'gold' | 'soul' | 'gem' | 'boss',
        valueText: string,
        pop = 0
    ): void {
        const border = pop > 0.1 ? MT_THEME.goldBright : 'rgba(212,175,106,0.52)';
        const by = y - pop * 2.0;
        g.drawPath(x, by, chamferPath(w, h, 7), { fillStyle: '#11192C' }, { strokeStyle: border, lineWidth: pop > 0.1 ? 1.8 : 1.25 });
        if (pop > 0.1) {
            VfxDraw.withAlpha(g, pop * 0.22, () => {
                g.drawPath(x + 1, by + 1, chamferPath(w - 2, h - 2, 6), { fillStyle: '#FEF08A' });
            });
        }
        const icx = x + 16;
        const icy = by + h * 0.5;
        this.drawCurrencyIcon(g, icx, icy, 8.5 + pop * 1.4, icon);
        VfxDraw.drawText(g, valueText, x + w - 10, by + (h - 14) * 0.5 - 1, 'bold 13.5px', pop > 0.1 ? '#FEF08A' : MT_THEME.ivoryText, 'transparent', 0, 'right');
    }

    /** Crisp pure-vector currency icons. */
    public static drawCurrencyIcon(g: Laya.Graphics, cx: number, cy: number, r: number, icon: 'gold' | 'soul' | 'gem' | 'boss'): void {
        if (icon === 'gold') {
            MtIcons.draw(g, 'coin', cx, cy, r * 1.05, '#FACC15', '#FEF08A');
        } else if (icon === 'soul') {
            MtIcons.draw(g, 'soul', cx, cy, r * 1.05, '#C084FC', '#F5D0FE');
        } else if (icon === 'gem') {
            MtIcons.draw(g, 'gem', cx, cy, r * 1.05, '#34D399', '#A7F3D0');
        } else {
            MtIcons.draw(g, 'crown', cx, cy, r * 1.05, '#F43F5E', '#FDA4AF');
        }
    }

    /** Geometric Rune Emblem with crisp vector icon + optional Epic holographic sheen (R45). */
    public static drawRuneEmblem(
        g: Laya.Graphics,
        cx: number,
        cy: number,
        r: number,
        rarity: MtRarity,
        icon: MtIconKind,
        time = 0
    ): void {
        if (rarity === 'common') {
            g.drawPath(cx - r, cy - r, roundRectPath(r * 2, r * 2, 7), { fillStyle: '#273852' }, { strokeStyle: '#94A3B8', lineWidth: 2 });
        } else if (rarity === 'rare') {
            g.drawPoly(cx, cy, octaPoly(0, 0, r * 1.05), '#4C1D95', '#E879F9', 2);
        } else {
            g.drawPoly(cx, cy, octaPoly(0, 0, r * 1.08), '#78350F', '#FDE047', 2.2);
            // Animated holographic sheen sweep on Epic runes
            const p = (time * 0.9) % 2.2;
            if (p < 1.0) {
                VfxDraw.withAlpha(g, 0.28 * Math.sin(p * Math.PI), () => {
                    g.drawLine(cx - r * 0.7 + p * r * 1.4, cy - r * 0.7, cx - r * 0.2 + p * r * 1.4, cy + r * 0.7, '#FEF9C3', 4);
                });
            }
        }
        const col = rarity === 'epic' ? '#FDE047' : rarity === 'rare' ? '#E879F9' : '#CBD5E1';
        MtIcons.draw(g, icon, cx, cy, r * 0.62, col, '#FFFFFF');
    }

    /** Radial cooldown wedge mask / progress ring (R40 & R49). */
    public static drawRadialArc(
        g: Laya.Graphics,
        cx: number,
        cy: number,
        radius: number,
        ratio: number,
        color: string,
        lineWidth = 4
    ): void {
        const clamped = Math.max(0, Math.min(1, ratio));
        if (clamped <= 0.005) return;
        const steps = Math.max(6, Math.ceil(clamped * 32));
        const pts: number[] = [];
        for (let i = 0; i <= steps; i++) {
            const a = -Math.PI * 0.5 + (i / steps) * clamped * Math.PI * 2;
            pts.push(Math.cos(a) * radius, Math.sin(a) * radius);
        }
        g.drawLines(cx, cy, pts, color, lineWidth);
    }

    /** Compact obsidian-gold hover tooltip clamped cleanly inside 1280×720 stage (R53). */
    public static drawTooltip(g: Laya.Graphics, px: number, py: number, text: string, stageW = 1280, stageH = 720): void {
        if (!text) return;
        const lines = text.split('\n');
        let maxLen = 0;
        for (const l of lines) if (l.length > maxLen) maxLen = l.length;
        const tw = Math.min(340, Math.max(150, maxLen * 11 + 26));
        const th = lines.length * 18 + 16;
        let tx = px + 14;
        let ty = py - th - 10;
        if (tx + tw > stageW - 12) tx = stageW - tw - 12;
        if (ty < 12) ty = py + 18;
        if (ty + th > stageH - 12) ty = stageH - th - 12;

        this.drawOrnatePanel(g, tx, ty, tw, th, { cut: 6, border: MT_THEME.goldFrame, borderW: 1.3, alpha: 0.96 });
        for (let i = 0; i < lines.length; i++) {
            VfxDraw.drawText(
                g,
                lines[i],
                tx + 12,
                ty + 8 + i * 18,
                i === 0 ? 'bold 12px' : '11px',
                i === 0 ? MT_THEME.goldBright : MT_THEME.ivoryText,
                'transparent',
                0,
                'left'
            );
        }
    }
}
