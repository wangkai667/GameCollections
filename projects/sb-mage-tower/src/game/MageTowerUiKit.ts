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
    obsidianTop: '#1B2640',
    obsidianMid: '#121B30',
    obsidianBot: '#0A101E',
    wellBg: '#080D18',
    goldFrame: '#D4AF6A',
    goldBright: '#F6E0A6',
    goldMuted: '#7E6B46',
    ivoryText: '#FAF4E6',
    mutedText: '#B6C3DA',
    subtleText: '#7F90AD',
    ctaPrimaryFill: '#10B981',
    ctaPrimaryLip: '#047857',
    ctaGoldFill: '#EAB308',
    ctaGoldLip: '#A16207',
    ctaIaaFill: '#F59E0B',
    ctaIaaLip: '#9A3412',
    ctaSecondaryFill: '#24314B',
    ctaSecondaryLip: '#121A2C',
    ctaDisabledFill: '#1D2537',
    ctaDisabledLip: '#101522',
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
    /** Architectural multi-layer obsidian panel with 45° chamfers, inner gold hairline, filigree brackets & corner rivets. */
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
        const borderW = opts?.borderW ?? 1.6;
        const alpha = opts?.alpha ?? 0.96;

        // Layer 1: Grounded drop shadow
        VfxDraw.withAlpha(g, 0.56 * alpha, () => {
            g.drawPath(x, y + 5, chamferPath(w, h, cut), { fillStyle: '#04070F' });
        });

        // Layer 2: Smooth multi-band vertical obsidian depth (no harsh midpoint seam)
        VfxDraw.withAlpha(g, alpha, () => {
            g.drawPath(x, y, chamferPath(w, h, cut), { fillStyle: fillBot });
            const cIn = Math.max(2, cut - 1);
            const band76 = Math.max(8, h * 0.76);
            const band50 = Math.max(6, h * 0.50);
            const band24 = Math.max(4, h * 0.24);
            VfxDraw.withAlpha(g, 0.42, () => {
                g.drawPath(x + 1, y + 1, chamferPath(w - 2, band76, cIn, cIn, 0, 0), { fillStyle: fillTop });
            });
            VfxDraw.withAlpha(g, 0.58, () => {
                g.drawPath(x + 1, y + 1, chamferPath(w - 2, band50, cIn, cIn, 0, 0), { fillStyle: fillTop });
            });
            VfxDraw.withAlpha(g, 0.08, () => {
                g.drawPath(x + 1, y + 1, chamferPath(w - 2, band24, cIn, cIn, 0, 0), { fillStyle: '#E2E8F0' });
            });
        });

        // Layer 3: Outer border + inner hairline bevel + 1px warm top rim specular
        if (borderW > 0) {
            g.drawPath(x, y, chamferPath(w, h, cut), undefined, { strokeStyle: border, lineWidth: borderW });
        }
        if (w >= 48 && h >= 36) {
            VfxDraw.withAlpha(g, 0.24, () => {
                g.drawPath(x + 4, y + 4, chamferPath(w - 8, h - 8, Math.max(2, cut - 3)), undefined, {
                    strokeStyle: MT_THEME.goldBright,
                    lineWidth: 1,
                });
            });
            VfxDraw.withAlpha(g, 0.34, () => {
                g.drawLine(x + cut + 4, y + 1.5, x + w - cut - 4, y + 1.5, '#FFF8E6', 1.3);
            });
        }

        // Layer 4: Filigree L-brackets on large modals (Interface In Game Hades/Diablo polish)
        if ((opts?.filigree || opts?.rivets) && w >= 120 && h >= 72) {
            const bl = Math.min(18, cut + 6);
            VfxDraw.withAlpha(g, 0.72, () => {
                // Top-left & Top-right gold filigree notches
                g.drawLine(x + cut + 2, y + 5, x + cut + bl, y + 5, MT_THEME.goldBright, 1.4);
                g.drawLine(x + w - cut - bl, y + 5, x + w - cut - 2, y + 5, MT_THEME.goldBright, 1.4);
                g.drawLine(x + cut + 2, y + h - 5, x + cut + bl, y + h - 5, MT_THEME.goldMuted, 1.2);
                g.drawLine(x + w - cut - bl, y + h - 5, x + w - cut - 2, y + h - 5, MT_THEME.goldMuted, 1.2);
            });
        }

        // Layer 5: Corner diamond rivets
        if (opts?.rivets && w >= 90 && h >= 60) {
            const inset = Math.max(8, cut * 0.85);
            const pts: Array<[number, number]> = [
                [x + inset, y + inset],
                [x + w - inset, y + inset],
                [x + inset, y + h - inset],
                [x + w - inset, y + h - inset],
            ];
            for (const [rx, ry] of pts) {
                g.drawPoly(rx, ry, [0, -2.6, 2.6, 0, 0, 2.6, -2.6, 0], MT_THEME.goldBright, '#0B101E', 0.8);
            }
        }
    }

    /** Commercial bevel CTA button enforcing strict primary vs secondary hierarchy + press/pop/wiggle micro-springs. */
    public static drawButton(
        g: Laya.Graphics,
        x: number,
        y: number,
        w: number,
        h: number,
        label: string,
        opts?: {
            subLabel?: string;
            variant?: 'primary' | 'gold' | 'iaa' | 'secondary' | 'danger';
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
        }
    ): void {
        const variant = opts?.variant ?? 'secondary';
        const disabled = Boolean(opts?.disabled);
        const hovered = Boolean(opts?.hovered) && !disabled;
        const pressed = Boolean(opts?.pressed) && !disabled;
        const pop = opts?.pop ?? 0;
        const cut = opts?.cut ?? 8;

        const liftY = pressed ? 2.2 : hovered ? -1.8 : -pop * 2.0;
        const lipH = pressed ? 1.4 : 3.6;
        const bx = x + (opts?.wiggleX ?? 0);
        const by = y + liftY;

        let fill: string = MT_THEME.ctaSecondaryFill;
        let lip: string = MT_THEME.ctaSecondaryLip;
        let border: string = hovered ? MT_THEME.goldBright : MT_THEME.goldMuted;
        let textCol: string = MT_THEME.ivoryText;

        if (disabled) {
            fill = MT_THEME.ctaDisabledFill;
            lip = MT_THEME.ctaDisabledLip;
            border = '#2D3A52';
            textCol = '#6A7B99';
        } else if (variant === 'primary') {
            fill = hovered ? '#14C98C' : MT_THEME.ctaPrimaryFill;
            lip = MT_THEME.ctaPrimaryLip;
            border = '#A7F3D0';
            textCol = '#062019';
        } else if (variant === 'gold') {
            fill = hovered ? '#F5C419' : MT_THEME.ctaGoldFill;
            lip = MT_THEME.ctaGoldLip;
            border = '#FEF08A';
            textCol = '#1D1204';
        } else if (variant === 'iaa') {
            fill = hovered ? '#FBAD19' : MT_THEME.ctaIaaFill;
            lip = MT_THEME.ctaIaaLip;
            border = '#FDE68A';
            textCol = '#1E1103';
        } else if (variant === 'danger') {
            fill = hovered ? '#EF4444' : '#DC2626';
            lip = '#7F1D1D';
            border = '#FCA5A5';
            textCol = '#FFF7F7';
        } else if (hovered) {
            fill = '#2D3E5E';
        }

        // Bottom 3D lip
        g.drawPath(bx, by + lipH, chamferPath(w, h, cut), { fillStyle: lip });
        // Main bevel surface
        g.drawPath(bx, by, chamferPath(w, h, cut), { fillStyle: fill }, { strokeStyle: border, lineWidth: variant === 'secondary' ? 1.35 : 1.85 });

        // Purchase / click celebratory white-gold bloom flash
        if (pop > 0.05) {
            VfxDraw.withAlpha(g, pop * 0.42, () => {
                g.drawPath(bx - 1, by - 1, chamferPath(w + 2, h + 2, cut), { fillStyle: '#FEF08A' });
            });
        }

        // Top gloss band on active CTA
        if (!disabled && variant !== 'secondary') {
            VfxDraw.withAlpha(g, hovered ? 0.32 : 0.20, () => {
                g.drawPath(bx + 4, by + 2, chamferPath(Math.max(4, w - 8), Math.max(4, h * 0.34), Math.max(2, cut - 2), Math.max(2, cut - 2), 0, 0), {
                    fillStyle: '#FFFFFF',
                });
            });
            // Tilted diagonal sheen sweep for primary/iaa/gold CTA buttons
            if ((variant === 'primary' || variant === 'iaa' || variant === 'gold') && opts?.time !== undefined) {
                const phase = (opts.time * 0.55) % 2.4;
                if (phase < 1.0) {
                    const skew = Math.min(18, h * 0.38);
                    const bandW = Math.min(26, Math.max(14, w * 0.14));
                    const rawX = bx - skew + (w + skew * 2 - bandW) * phase;
                    const xTopL = Math.max(bx + cut, Math.min(bx + w - cut, rawX + skew * 0.5));
                    const xTopR = Math.max(xTopL, Math.min(bx + w - cut, rawX + skew * 0.5 + bandW));
                    const xBotL = Math.max(bx + cut, Math.min(bx + w - cut, rawX - skew * 0.5));
                    const xBotR = Math.max(xBotL, Math.min(bx + w - cut, rawX - skew * 0.5 + bandW));
                    if (xTopR - xTopL > 2 || xBotR - xBotL > 2) {
                        VfxDraw.withAlpha(g, 0.26 * Math.sin(phase * Math.PI), () => {
                            g.drawPoly(0, 0, [xTopL, by + 2, xTopR, by + 2, xBotR, by + h - 2, xBotL, by + h - 2], '#FFFFFF');
                        });
                    }
                }
            }
        }

        const fSize = opts?.fontSize ?? (h >= 46 ? 17 : 13.5);
        const hasSub = Boolean(opts?.subLabel);
        const mainY = hasSub ? by + h * 0.5 - fSize * 0.92 : by + (h - fSize) * 0.5 - 1;
        const textCenterX = opts?.icon ? bx + w * 0.5 + 10 : bx + w * 0.5;

        if (opts?.icon) {
            const icx = bx + Math.min(26, w * 0.2);
            const icy = by + h * 0.5;
            MtIcons.draw(g, opts.icon, icx, icy, Math.min(11, h * 0.26), opts.iconColor ?? (disabled ? '#64748B' : MT_THEME.goldBright), '#FFF8E6');
        }

        VfxDraw.drawText(
            g,
            label,
            textCenterX,
            mainY,
            `bold ${fSize}px`,
            textCol,
            variant === 'secondary' || variant === 'danger' ? '#070B14' : 'transparent',
            variant === 'secondary' || variant === 'danger' ? 1.2 : 0,
            'center'
        );

        if (opts?.subLabel) {
            VfxDraw.drawText(
                g,
                opts.subLabel,
                textCenterX,
                by + h * 0.5 + 3,
                'bold 11px',
                disabled ? '#5B6B86' : variant === 'secondary' ? MT_THEME.mutedText : textCol,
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
            VfxDraw.withAlpha(g, 0.84, () => {
                g.drawPath(x + 2, y + 2, roundRectPath(Math.max(4, sw), Math.max(3, (h - 4) * 0.45), 2), {
                    fillStyle: '#67E8F9',
                });
            });
        }

        if (opts?.phaseMarker50) {
            const mx = x + w * 0.5;
            g.drawLine(mx, y + 1, mx, y + h - 1, '#FEF08A', 1.4);
            g.drawPoly(mx, y, [0, -4.5, 4.5, 0, 0, 4.5, -4.5, 0], '#FACC15', '#1C1408', 1);
        }

        if (opts?.label) {
            VfxDraw.drawCrispText(g, opts.label, x + w * 0.5, y + (h - 12) * 0.5 - 1, 'bold 11.5px', '#FFFFFF', 'center', 0.82);
        }
    }

    /** R41: Diablo IV / Hades Winged Boss Health Bar with Phase-2 aura & live status micro-badges. */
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
        const frameCol = opts.phase2 ? '#F43F5E' : '#F59E0B';

        // Left & right winged diamond ornamental finials
        g.drawPoly(x - 10, y + h * 0.5, [-14, 0, 0, -10, 8, 0, 0, 10], '#161F33', frameCol, 1.5);
        g.drawPoly(x + w + 10, y + h * 0.5, [14, 0, 0, -10, -8, 0, 0, 10], '#161F33', frameCol, 1.5);

        this.drawOrnatePanel(g, x, y, w, h, {
            cut: 10,
            border: frameCol,
            borderW: opts.phase2 ? 2.1 : 1.6,
            fillTop: opts.phase2 ? '#34111E' : '#241522',
            fillBot: '#100B16',
        });
        if (opts.phase2) {
            VfxDraw.withAlpha(g, 0.16 + pulse * 0.16, () => {
                g.drawPath(x + 2, y + 2, chamferPath(w - 4, h - 4, 8), { fillStyle: '#F43F5E' });
            });
        }

        // Boss Crown icon + Title + Live Status Micro-Badges
        MtIcons.draw(g, 'crown', x + 22, y + 13, 7.5, '#FACC15', '#FEF08A');
        VfxDraw.drawText(g, title, cx, y + 5, 'bold 12.5px', opts.phase2 ? '#FDA4AF' : '#FEF08A', '#070B14', 1.4, 'center');

        let badgeX = x + w - 12;
        const drawBadge = (txt: string, bg: string, fg: string): void => {
            const bw = 38;
            badgeX -= bw + 4;
            g.drawPath(badgeX, y + 5, roundRectPath(bw, 15, 4), { fillStyle: bg }, { strokeStyle: fg, lineWidth: 0.9 });
            VfxDraw.drawText(g, txt, badgeX + bw * 0.5, y + 6.5, 'bold 9.5px', fg, 'transparent', 0, 'center');
        };
        if (opts.phase2) drawBadge('狂暴', '#4C0519', '#FDA4AF');
        if (opts.chilled) drawBadge('寒霜', '#083344', '#67E8F9');
        if (opts.burning) drawBadge('灼烧', '#431407', '#FDBA74');

        this.drawMetallicBar(g, x + 16, y + 24, w - 32, 16, hpRatio, trailRatio, opts.phase2 ? '#F43F5E' : '#EF4444', '#FDA4AF', {
            border: '#FDE047',
            phaseMarker50: true,
            label: hpLabel,
        });
    }

    /** Boss Slam Counterplay Cast Bar docked 8px below Winged Boss Bar when bossSlamWindup > 0. */
    public static drawBossSlamBar(
        g: Laya.Graphics,
        cx: number,
        y: number,
        w: number,
        castRatio: number,
        smiteHits: number,
        time: number
    ): void {
        const x = cx - w * 0.5;
        const h = 24;
        const clamped = Math.max(0, Math.min(1, castRatio));
        const pulse = 0.5 + 0.5 * Math.sin(time * 16);

        g.drawPath(
            x,
            y,
            chamferPath(w, h, 6),
            { fillStyle: '#2A0A14' },
            { strokeStyle: pulse > 0.5 ? '#FDE047' : '#F43F5E', lineWidth: 1.6 }
        );
        const fillW = Math.max(4, (w - 6) * clamped);
        g.drawPath(x + 3, y + 3, chamferPath(fillW, h - 6, 4), { fillStyle: '#E11D48' });
        VfxDraw.withAlpha(g, 0.35 + pulse * 0.25, () => {
            g.drawRect(x + 5, y + 3.5, Math.max(2, fillW - 4), 4, '#FDE047');
        });

        // Two Tap-Smite guard-break diamond pips on right
        for (let i = 0; i < 2; i++) {
            const px = x + w - 28 + i * 14;
            const py = y + h * 0.5;
            const cracked = i < smiteHits;
            g.drawPoly(px, py, [0, -5, 5, 0, 0, 5, -5, 0], cracked ? '#38BDF8' : '#0F172A', '#FDE047', 1.2);
        }

        const label = `⚠ 重锤蓄力! [E]冰盾打断 · 点击首领破招 (${Math.min(2, smiteHits)}/2)`;
        VfxDraw.drawCrispText(g, label, cx - 16, y + 5, 'bold 11px', '#FEF08A', 'center', 0.85);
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
