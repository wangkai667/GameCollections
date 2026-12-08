import { VfxDraw } from './VfxDraw';
import { SfxBank } from './SfxBank';

const _roundRectCache = new Map<string, unknown[][]>();
const _chamferCache = new Map<string, unknown[][]>();
const _skewCache = new Map<string, unknown[][]>();

export type UiRarityTier = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export const UI_RARITY_PALETTE: Record<
    UiRarityTier,
    { border: string; highlight: string; topBg: string; botBg: string; glintAlpha: number }
> = {
    common: { border: '#8E9EB3', highlight: '#CBD5E1', topBg: '#243044', botBg: '#141B29', glintAlpha: 0 },
    uncommon: { border: '#34D399', highlight: '#A7F3D0', topBg: '#16382C', botBg: '#0D201A', glintAlpha: 0.14 },
    rare: { border: '#38BDF8', highlight: '#BAE6FD', topBg: '#153252', botBg: '#0D1E34', glintAlpha: 0.2 },
    epic: { border: '#C084FC', highlight: '#F3E8FF', topBg: '#321B54', botBg: '#1A0E2E', glintAlpha: 0.25 },
    legendary: { border: '#F59E0B', highlight: '#FEF08A', topBg: '#4A2B0E', botBg: '#221206', glintAlpha: 0.3 },
};

/**
 * Commercial-Grade Tactile UI Engine & Vector Icon Library for LayaAir 3.4 2D.
 * Features:
 * - True rounded-rectangle cards, squircle 3D bevel buttons, stadium capsule gauges with trailing delta bars
 * - Per-button spring animation states (hover lift, press squash into 3D lip, pop overshoot, reject wiggle)
 * - Pooled touch ripple rings & hover-only compact tooltips
 * - Pure vector icon library replacing text clutter across HUDs and modals
 * - Crisp WebAudio micro-tactile UI sound feedback (hover tick, click pop, reject bonk, star chime)
 */

export function easeOutBack(t: number): number {
    const x = Math.max(0, Math.min(1, t));
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

export function easeOutCubic(t: number): number {
    const x = Math.max(0, Math.min(1, t));
    return 1 - Math.pow(1 - x, 3);
}

export function roundRectPath(w: number, h: number, radius: number): unknown[][] {
    const rw = Math.round(w * 2) * 0.5;
    const rh = Math.round(h * 2) * 0.5;
    const r = Math.round(Math.max(0, Math.min(radius, rw * 0.5, rh * 0.5)) * 2) * 0.5;
    const key = `${rw}|${rh}|${r}`;
    const cached = _roundRectCache.get(key);
    if (cached) return cached;
    const cmds: unknown[][] = [
        ['moveTo', r, 0],
        ['lineTo', rw - r, 0],
        ['arcTo', rw, 0, rw, r, r],
        ['lineTo', rw, rh - r],
        ['arcTo', rw, rh, rw - r, rh, r],
        ['lineTo', r, rh],
        ['arcTo', 0, rh, 0, rh - r, r],
        ['lineTo', 0, r],
        ['arcTo', 0, 0, r, 0, r],
        ['closePath'],
    ];
    if (_roundRectCache.size > 512) _roundRectCache.clear();
    _roundRectCache.set(key, cmds);
    return cmds;
}

/** Sharp 45-degree beveled AAA tactical plate path (cached for zero per-frame allocations). */
export function chamferPath(
    w: number,
    h: number,
    cutTL: number,
    cutTR = cutTL,
    cutBR = cutTL,
    cutBL = cutTL
): unknown[][] {
    const rw = Math.round(w * 2) * 0.5;
    const rh = Math.round(h * 2) * 0.5;
    const cTL = Math.round(Math.max(0, Math.min(cutTL, rw * 0.45, rh * 0.45)) * 2) * 0.5;
    const cTR = Math.round(Math.max(0, Math.min(cutTR, rw * 0.45, rh * 0.45)) * 2) * 0.5;
    const cBR = Math.round(Math.max(0, Math.min(cutBR, rw * 0.45, rh * 0.45)) * 2) * 0.5;
    const cBL = Math.round(Math.max(0, Math.min(cutBL, rw * 0.45, rh * 0.45)) * 2) * 0.5;
    const key = `${rw}|${rh}|${cTL}|${cTR}|${cBR}|${cBL}`;
    const cached = _chamferCache.get(key);
    if (cached) return cached;
    const cmds: unknown[][] = [
        ['moveTo', cTL, 0],
        ['lineTo', rw - cTR, 0],
        ['lineTo', rw, cTR],
        ['lineTo', rw, rh - cBR],
        ['lineTo', rw - cBR, rh],
        ['lineTo', cBL, rh],
        ['lineTo', 0, rh - cBL],
        ['lineTo', 0, cTL],
        ['closePath'],
    ];
    if (_chamferCache.size > 512) _chamferCache.clear();
    _chamferCache.set(key, cmds);
    return cmds;
}

/** Dynamic italic parallelogram path (cached for zero per-frame allocations). */
export function skewPlatePath(w: number, h: number, skewPx = 8): unknown[][] {
    const rw = Math.round(w * 2) * 0.5;
    const rh = Math.round(h * 2) * 0.5;
    const sk = Math.round(Math.max(-rw * 0.35, Math.min(rw * 0.35, skewPx)) * 2) * 0.5;
    const key = `${rw}|${rh}|${sk}`;
    const cached = _skewCache.get(key);
    if (cached) return cached;
    const cmds: unknown[][] =
        sk >= 0
            ? [
                  ['moveTo', sk, 0],
                  ['lineTo', rw, 0],
                  ['lineTo', rw - sk, rh],
                  ['lineTo', 0, rh],
                  ['closePath'],
              ]
            : [
                  ['moveTo', 0, 0],
                  ['lineTo', rw + sk, 0],
                  ['lineTo', rw, rh],
                  ['lineTo', -sk, rh],
                  ['closePath'],
              ];
    if (_skewCache.size > 512) _skewCache.clear();
    _skewCache.set(key, cmds);
    return cmds;
}

/** Regular octagonal tactical pod vertex array centered at (cx, cy). */
export function octaPoly(cx: number, cy: number, r: number): number[] {
    const c = r * 0.9239;
    const s = r * 0.3827;
    return [
        cx - s, cy - c,
        cx + s, cy - c,
        cx + c, cy - s,
        cx + c, cy + s,
        cx + s, cy + c,
        cx - s, cy + c,
        cx - c, cy + s,
        cx - c, cy - s,
    ];
}

/** Crisp pointy-top hexagonal ability pod vertex array centered at (cx, cy). */
export function hexPoly(cx: number, cy: number, r: number): number[] {
    const pts: number[] = [];
    for (let i = 0; i < 6; i++) {
        const a = -Math.PI * 0.5 + (i * Math.PI) / 3;
        pts.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    return pts;
}

export interface UiButtonSpring {
    hoverT: number;
    pressT: number;
    popT: number;
    shakeT: number;
}

interface UiRipple {
    active: boolean;
    x: number;
    y: number;
    r: number;
    maxR: number;
    color: string;
    life: number;
    maxLife: number;
}

export class UiFeedbackState {
    public hoverId: string | null = null;
    public pressedId: string | null = null;
    private readonly _springs = new Map<string, UiButtonSpring>();
    private readonly _ripples: UiRipple[] = [];
    private _rippleCursor = 0;

    constructor() {
        for (let i = 0; i < 20; i++) {
            this._ripples.push({ active: false, x: 0, y: 0, r: 6, maxR: 48, color: '#FFFFFF', life: 0, maxLife: 0.34 });
        }
    }

    public getSpring(id: string): UiButtonSpring {
        let s = this._springs.get(id);
        if (!s) {
            s = { hoverT: 0, pressT: 0, popT: 0, shakeT: 0 };
            this._springs.set(id, s);
        }
        return s;
    }

    /** Updates active hover button ID; returns true if pointer freshly entered a new interactive control. */
    public setHover(id: string | null): boolean {
        const changed = id !== this.hoverId;
        this.hoverId = id;
        if (typeof document !== 'undefined' && document.body?.style) {
            document.body.style.cursor = id ? 'pointer' : 'default';
        }
        return changed && id !== null;
    }

    public setPressed(id: string | null): void {
        this.pressedId = id;
    }

    public triggerPop(id: string, rippleX?: number, rippleY?: number, rippleColor = '#FFFFFF', maxR = 48): void {
        const s = this.getSpring(id);
        s.popT = 1.0;
        if (rippleX !== undefined && rippleY !== undefined) {
            this.spawnRipple(rippleX, rippleY, rippleColor, maxR);
        }
    }

    public triggerReject(id: string): void {
        const s = this.getSpring(id);
        s.shakeT = 1.0;
    }

    public spawnRipple(x: number, y: number, color = '#FFFFFF', maxR = 46): void {
        const rp = this._ripples[this._rippleCursor];
        this._rippleCursor = (this._rippleCursor + 1) % this._ripples.length;
        rp.active = true;
        rp.x = x;
        rp.y = y;
        rp.r = 8;
        rp.maxR = maxR;
        rp.color = color;
        rp.maxLife = 0.32;
        rp.life = rp.maxLife;
    }

    public update(dt: number): void {
        const kHover = Math.min(1, dt * 16);
        const kPress = Math.min(1, dt * 24);
        for (const [id, s] of this._springs) {
            const targetH = this.hoverId === id ? 1 : 0;
            const targetP = this.pressedId === id ? 1 : 0;
            s.hoverT += (targetH - s.hoverT) * kHover;
            s.pressT += (targetP - s.pressT) * kPress;
            if (s.popT > 0) s.popT = Math.max(0, s.popT - dt * 4.2);
            if (s.shakeT > 0) s.shakeT = Math.max(0, s.shakeT - dt * 3.4);
        }
        for (const rp of this._ripples) {
            if (!rp.active) continue;
            rp.life -= dt;
            if (rp.life <= 0) {
                rp.active = false;
                continue;
            }
            const t = 1 - rp.life / rp.maxLife;
            rp.r = 8 + (rp.maxR - 8) * easeOutCubic(t);
        }
    }

    public drawRipples(g: Laya.Graphics): void {
        for (const rp of this._ripples) {
            if (!rp.active) continue;
            const alpha = (rp.life / rp.maxLife) * 0.72;
            VfxDraw.withAlpha(g, alpha, () => {
                g.drawCircle(rp.x, rp.y, rp.r, undefined, rp.color, 3.2);
            });
        }
    }
}

type UiSfxKey = 'ui_hover' | 'ui_click' | 'ui_reject' | 'ui_star';

export class UiMicroAudio {
    public muted = false;
    private _ctx: AudioContext | null = null;
    private _ownsCtx = true;
    private _lastHoverMs = 0;
    private readonly _bank = new SfxBank<UiSfxKey>({
        ui_hover: './assets/audio/ui_hover.m4a',
        ui_click: './assets/audio/ui_click.m4a',
        ui_reject: './assets/audio/ui_reject.m4a',
        ui_star: './assets/audio/ui_star.m4a',
    });

    constructor() {
        this._bank.prefetch();
    }

    /** Optionally share an existing AudioContext so we never spawn duplicate hardware contexts. */
    public attachContext(ctx: AudioContext | null): void {
        if (!ctx) return;
        if (this._ctx && this._ctx !== ctx && this._ownsCtx) {
            try {
                const res = this._ctx.close() as unknown as Promise<void> | undefined;
                if (res && typeof res.catch === 'function') res.catch(() => {});
            } catch {
                // ignore
            }
        }
        this._ctx = ctx;
        this._ownsCtx = false;
        this._bank.decodeAll(ctx);
    }

    public unlock(): void {
        if (this.muted) return;
        const g = globalThis as {
            AudioContext?: typeof AudioContext;
            webkitAudioContext?: typeof AudioContext;
            wx?: { createWebAudioContext?: () => AudioContext };
        };
        const Ctx = g.AudioContext ?? g.webkitAudioContext;
        if (!this._ctx) {
            if (Ctx) {
                this._ctx = new Ctx();
                this._ownsCtx = true;
            } else if (g.wx?.createWebAudioContext) {
                this._ctx = g.wx.createWebAudioContext();
                this._ownsCtx = true;
            } else {
                return;
            }
        }
        if (this._ctx.state === 'suspended' && typeof this._ctx.resume === 'function') {
            try {
                const res = this._ctx.resume() as unknown as Promise<void> | undefined;
                if (res && typeof res.catch === 'function') res.catch(() => {});
            } catch {
                // ignore
            }
        }
        this._bank.decodeAll(this._ctx);
    }

    public dispose(): void {
        if (this._ctx && this._ownsCtx && typeof this._ctx.close === 'function') {
            try {
                const res = this._ctx.close() as unknown as Promise<void> | undefined;
                if (res && typeof res.catch === 'function') res.catch(() => {});
            } catch {
                // ignore
            }
        }
        this._ctx = null;
    }

    public playHoverTick(): void {
        if (this.muted || !this._ctx) return;
        const nowMs = Date.now();
        if (nowMs - this._lastHoverMs < 55) return;
        this._lastHoverMs = nowMs;
        if (this._bank.play(this._ctx, this._ctx.destination, 'ui_hover', 0.22, 1.0, 0.05)) return;
        const t = this._ctx.currentTime;
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1480, t);
        osc.frequency.exponentialRampToValueAtTime(2100, t + 0.022);
        g.gain.setValueAtTime(0.032, t);
        g.gain.exponentialRampToValueAtTime(0.0008, t + 0.026);
        osc.connect(g);
        g.connect(this._ctx.destination);
        osc.start(t);
        osc.stop(t + 0.03);
    }

    public playClickPop(pitch = 1.0): void {
        if (this.muted || !this._ctx) return;
        if (this._bank.play(this._ctx, this._ctx.destination, 'ui_click', 0.34, pitch, 0.04)) return;
        const t = this._ctx.currentTime;
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(480 * pitch, t);
        osc.frequency.exponentialRampToValueAtTime(790 * pitch, t + 0.048);
        g.gain.setValueAtTime(0.11, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
        osc.connect(g);
        g.connect(this._ctx.destination);
        osc.start(t);
        osc.stop(t + 0.068);
    }

    public playReject(): void {
        if (this.muted || !this._ctx) return;
        if (this._bank.play(this._ctx, this._ctx.destination, 'ui_reject', 0.32, 1.0, 0.03)) return;
        const t = this._ctx.currentTime;
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(190, t);
        osc.frequency.exponentialRampToValueAtTime(120, t + 0.09);
        g.gain.setValueAtTime(0.075, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
        osc.connect(g);
        g.connect(this._ctx.destination);
        osc.start(t);
        osc.stop(t + 0.11);
    }

    public playStarPop(index: number): void {
        if (this.muted || !this._ctx) return;
        const rates = [0.88, 1.0, 1.16, 1.32];
        const rate = rates[Math.min(rates.length - 1, Math.max(0, index))];
        if (this._bank.play(this._ctx, this._ctx.destination, 'ui_star', 0.42, rate, 0.02)) return;
        const freqs = [659.25, 880, 1174.66, 1318.5];
        const f = freqs[Math.min(freqs.length - 1, Math.max(0, index))];
        const t = this._ctx.currentTime;
        const osc = this._ctx.createOscillator();
        const g = this._ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, t);
        osc.frequency.exponentialRampToValueAtTime(f * 1.06, t + 0.18);
        g.gain.setValueAtTime(0.15, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        osc.connect(g);
        g.connect(this._ctx.destination);
        osc.start(t);
        osc.stop(t + 0.24);
    }
}

export interface SquircleButtonOpts {
    x: number;
    y: number;
    w: number;
    h: number;
    r?: number;
    fill: string;
    lipColor: string;
    border?: string;
    borderW?: number;
    activeGlow?: string | null;
    spring?: UiButtonSpring;
    active?: boolean;
    disabled?: boolean;
    glossAlpha?: number;
}

export interface CircleButtonOpts {
    cx: number;
    cy: number;
    r: number;
    fill: string;
    lipColor: string;
    border?: string;
    borderW?: number;
    activeGlow?: string | null;
    spring?: UiButtonSpring;
    active?: boolean;
    disabled?: boolean;
    cooldownRatio?: number;
    breathe?: number;
}

export class UiKit {
    /** Rounded card / capsule pill with soft comic shadow & glossy top rim. */
    public static drawRoundedCard(
        g: Laya.Graphics,
        x: number,
        y: number,
        w: number,
        h: number,
        r: number,
        fill: string,
        border = '#18181B',
        shadowColor = '#090B12',
        borderW = 3,
        shadowY = 5,
        glossAlpha = 0.16
    ): void {
        if (shadowY > 0) {
            VfxDraw.withAlpha(g, 0.42, () => {
                g.drawPath(x, y + shadowY, roundRectPath(w, h, r), { fillStyle: shadowColor });
            });
        }
        g.drawPath(
            x,
            y,
            roundRectPath(w, h, r),
            { fillStyle: fill },
            borderW > 0 ? { strokeStyle: border, lineWidth: borderW } : undefined
        );
        if (glossAlpha > 0 && h >= 18) {
            VfxDraw.withAlpha(g, glossAlpha, () => {
                g.drawPath(
                    x + 6,
                    y + 3,
                    roundRectPath(Math.max(4, w - 12), Math.max(4, Math.min(14, h * 0.26)), Math.max(2, r * 0.55)),
                    { fillStyle: '#FFFFFF' }
                );
            });
        }
    }

    /** Tactile 3D-bevel squircle button with hover lift, physical lip press, pop overshoot & reject wiggle. */
    public static drawSquircleButton(g: Laya.Graphics, o: SquircleButtonOpts): { cx: number; cy: number; scale: number } {
        const sp = o.spring ?? { hoverT: 0, pressT: 0, popT: 0, shakeT: 0 };
        const r = o.r ?? Math.min(18, o.h * 0.32);
        const popBoost = Math.sin(sp.popT * Math.PI) * 0.11;
        const scale = 1 + sp.hoverT * 0.055 - sp.pressT * 0.075 + popBoost;
        const activeLift = o.active ? -4 : 0;
        const liftY = activeLift - sp.hoverT * 3.5 + sp.pressT * 4.5;
        const shakeX = Math.sin(sp.shakeT * 36) * 5 * sp.shakeT;

        const sw = o.w * scale;
        const sh = o.h * scale;
        const bx = o.x + (o.w - sw) * 0.5 + shakeX;
        const by = o.y + (o.h - sh) * 0.5 + liftY;
        const lipDepth = Math.max(2, 6 - sp.pressT * 4);
        const border = o.border ?? '#18181B';
        const borderW = o.borderW ?? 3;

        const drawBody = () => {
            VfxDraw.withAlpha(g, 0.28, () => {
                g.drawPath(bx, by + lipDepth + 2.5, roundRectPath(sw, sh, r), { fillStyle: '#090B12' });
            });
            g.drawPath(
                bx,
                by + lipDepth,
                roundRectPath(sw, sh, r),
                { fillStyle: o.lipColor },
                { strokeStyle: border, lineWidth: borderW }
            );
            const activeBorder = o.active && o.activeGlow ? o.activeGlow : border;
            g.drawPath(
                bx,
                by,
                roundRectPath(sw, sh, r),
                { fillStyle: o.fill },
                { strokeStyle: activeBorder, lineWidth: o.active ? borderW + 0.5 : borderW }
            );
            const gloss = (o.glossAlpha ?? 0.2) + sp.hoverT * 0.08;
            if (sh >= 22) {
                VfxDraw.withAlpha(g, gloss, () => {
                    g.drawPath(
                        bx + 6,
                        by + 3.5,
                        roundRectPath(Math.max(4, sw - 12), Math.max(4, Math.min(10, sh * 0.22)), Math.max(2, r * 0.55)),
                        { fillStyle: '#FFFFFF' }
                    );
                });
            }
        };

        if (o.disabled) {
            VfxDraw.withAlpha(g, 0.45, drawBody);
        } else {
            drawBody();
        }
        return { cx: bx + sw * 0.5, cy: by + sh * 0.5, scale };
    }

    /** Tactile 3D circular button (Play/Stop, Pause, Sound, Grid, Clap) with radial cooldown arc. */
    public static drawCircleButton(g: Laya.Graphics, o: CircleButtonOpts): { cx: number; cy: number; scale: number } {
        const sp = o.spring ?? { hoverT: 0, pressT: 0, popT: 0, shakeT: 0 };
        const popBoost = Math.sin(sp.popT * Math.PI) * 0.12;
        const breatheBoost = (o.breathe ?? 0) * 0.045;
        const scale = 1 + sp.hoverT * 0.075 - sp.pressT * 0.09 + popBoost + breatheBoost;
        const liftY = -sp.hoverT * 3 + sp.pressT * 4.5;
        const shakeX = Math.sin(sp.shakeT * 36) * 5 * sp.shakeT;

        const r = o.r * scale;
        const cx = o.cx + shakeX;
        const cy = o.cy + liftY;
        const lipDepth = Math.max(2, 6 - sp.pressT * 4);
        const border = o.border ?? '#18181B';
        const borderW = o.borderW ?? 3.5;

        const drawBody = () => {
            VfxDraw.withAlpha(g, 0.26, () => {
                g.drawCircle(cx, cy + lipDepth + 2.5, r, '#090B12');
            });
            g.drawCircle(cx, cy + lipDepth, r, o.lipColor, border, borderW);
            const activeBorder = o.active && o.activeGlow ? o.activeGlow : border;
            g.drawCircle(cx, cy, r, o.fill, activeBorder, borderW);
            VfxDraw.withAlpha(g, 0.22 + sp.hoverT * 0.08, () => {
                g.drawCircle(cx - r * 0.16, cy - r * 0.3, r * 0.32, '#FFFFFF');
            });
            if (o.cooldownRatio && o.cooldownRatio > 0.01) {
                const endDeg = -90 + 360 * Math.min(1, o.cooldownRatio);
                VfxDraw.withAlpha(g, 0.58, () => {
                    g.drawPie(cx, cy, r - 2, -90, endDeg, '#090B12');
                });
            }
        };

        if (o.disabled) {
            VfxDraw.withAlpha(g, 0.48, drawBody);
        } else {
            drawBody();
        }
        return { cx, cy, scale };
    }

    /** Commercial rounded capsule gauge with animated trailing delta bar & danger pulse. */
    public static drawCapsuleGauge(
        g: Laya.Graphics,
        x: number,
        y: number,
        w: number,
        h: number,
        ratio: number,
        trailRatio: number,
        fillColor: string,
        trailColor = '#FFFFFF',
        bgColor = '#18181B',
        borderColor = '#090B12',
        dangerPulse = 0
    ): void {
        const r = h * 0.5;
        const val = Math.max(0, Math.min(1, ratio));
        const tr = Math.max(val, Math.min(1, trailRatio));

        if (dangerPulse > 0.01) {
            VfxDraw.withAlpha(g, dangerPulse * 0.55, () => {
                g.drawPath(x - 3, y - 3, roundRectPath(w + 6, h + 6, r + 3), { fillStyle: '#EF4444' });
            });
        }

        g.drawPath(x, y, roundRectPath(w, h, r), { fillStyle: bgColor }, { strokeStyle: borderColor, lineWidth: 2.5 });

        if (tr > 0.015) {
            const tw = Math.max(h * 0.7, (w - 4) * tr);
            VfxDraw.withAlpha(g, 0.65, () => {
                g.drawPath(x + 2, y + 2, roundRectPath(tw, h - 4, (h - 4) * 0.5), { fillStyle: trailColor });
            });
        }

        if (val > 0.015) {
            const fw = Math.max(h * 0.7, (w - 4) * val);
            g.drawPath(x + 2, y + 2, roundRectPath(fw, h - 4, (h - 4) * 0.5), { fillStyle: fillColor });
            VfxDraw.withAlpha(g, 0.34, () => {
                g.drawPath(x + 5, y + 3, roundRectPath(Math.max(4, fw - 6), Math.max(2, (h - 4) * 0.34), 3), { fillStyle: '#FFFFFF' });
            });
        }
    }

    /** Crisp hover-only tooltip pill with automatic horizontal clamping & top-edge auto-flip below. */
    public static drawTooltip(
        g: Laya.Graphics,
        cx: number,
        anchorY: number,
        label: string,
        dark = true,
        opts?: { maxW?: number; placeBelow?: boolean }
    ): void {
        const maxW = opts?.maxW ?? 1280;
        let charUnits = 0;
        for (let i = 0; i < label.length; i++) {
            charUnits += label.charCodeAt(i) > 255 ? 1.0 : 0.62;
        }
        const w = Math.max(58, Math.round(charUnits * 15 + 26));
        const h = 28;
        const x = Math.max(10, Math.min(maxW - w - 10, cx - w * 0.5));
        const below = opts?.placeBelow ?? anchorY < h + 16;
        const y = below ? anchorY + 7 : anchorY - h - 7;
        const tipX = Math.max(x + 12, Math.min(x + w - 12, cx));
        const bg = dark ? '#0F172A' : '#18181B';
        const fg = '#FFFFFF';
        const bd = dark ? '#FACC15' : '#FFFFFF';
        g.drawPath(x, y, roundRectPath(w, h, 10), { fillStyle: bg }, { strokeStyle: bd, lineWidth: 2 });
        if (below) {
            g.drawPoly(0, 0, [tipX - 5, y + 1, tipX + 5, y + 1, tipX, y - 5], bg);
        } else {
            g.drawPoly(0, 0, [tipX - 5, y + h - 1, tipX + 5, y + h - 1, tipX, y + h + 5], bg);
        }
        VfxDraw.drawText(g, label, x + w * 0.5, y + 6, 'bold 13px PingFang SC', fg, 'transparent', 0);
    }

    /** Crisp miniature keycap corner badge (e.g. "1", "2", "E"). */
    public static drawKeycapBadge(g: Laya.Graphics, cx: number, cy: number, keyLabel: string, dark = true): void {
        const w = keyLabel.length > 1 ? 26 : 18;
        const h = 18;
        g.drawPath(
            cx - w * 0.5,
            cy - h * 0.5,
            roundRectPath(w, h, 5),
            { fillStyle: dark ? '#0F172A' : '#F1F5F9' },
            { strokeStyle: dark ? '#64748B' : '#18181B', lineWidth: 1.5 }
        );
        VfxDraw.drawText(g, keyLabel, cx, cy - 6, 'bold 11px PingFang SC', dark ? '#E2E8F0' : '#18181B', 'transparent', 0);
    }

    // ==================== AAA Interface-In-Game Tactical UI Primitives ====================

    /** Precision corner L-brackets (Titanfall 2 / Valorant / Cyberpunk tactical framing). */
    public static drawCornerBrackets(
        g: Laya.Graphics,
        x: number,
        y: number,
        w: number,
        h: number,
        len = 10,
        color = '#38BDF8',
        lineW = 1.6
    ): void {
        const l = Math.min(len, w * 0.35, h * 0.35);
        g.drawLines(0, 0, [x, y + l, x, y, x + l, y], color, lineW);
        g.drawLines(0, 0, [x + w - l, y, x + w, y, x + w, y + l], color, lineW);
        g.drawLines(0, 0, [x + w, y + h - l, x + w, y + h, x + w - l, y + h], color, lineW);
        g.drawLines(0, 0, [x + l, y + h, x, y + h, x, y + h - l], color, lineW);
    }

    /** 45-degree beveled translucent dark-glass AAA tactical HUD/Modal plate. */
    public static drawChamferPlate(
        g: Laya.Graphics,
        x: number,
        y: number,
        w: number,
        h: number,
        opts: {
            cutTL?: number;
            cutTR?: number;
            cutBR?: number;
            cutBL?: number;
            fill?: string;
            fillAlpha?: number;
            border?: string;
            borderW?: number;
            accentCol?: string;
            accentEdge?: 'left' | 'top' | 'bottom' | 'none';
            brackets?: boolean;
            bracketColor?: string;
        } = {}
    ): void {
        const cTL = opts.cutTL ?? 10;
        const cTR = opts.cutTR ?? 0;
        const cBR = opts.cutBR ?? cTL;
        const cBL = opts.cutBL ?? 0;
        const fill = opts.fill ?? '#080E1C';
        const fillAlpha = opts.fillAlpha ?? 0.82;
        const border = opts.border ?? '#334155';
        const borderW = opts.borderW ?? 1.25;
        const path = chamferPath(w, h, cTL, cTR, cBR, cBL);

        VfxDraw.withAlpha(g, fillAlpha, () => {
            g.drawPath(x, y, path, { fillStyle: fill });
        });
        if (borderW > 0) {
            VfxDraw.withAlpha(g, Math.min(1, fillAlpha + 0.14), () => {
                g.drawPath(x, y, path, undefined, { strokeStyle: border, lineWidth: borderW });
            });
        }
        // Subtle 1px upper specular rim highlight + inner hairline bevel
        VfxDraw.withAlpha(g, 0.18, () => {
            g.drawLine(x + cTL + 2, y + 1, x + w - cTR - 2, y + 1, '#FFFFFF', 1);
        });
        if (w > 24 && h > 18) {
            VfxDraw.withAlpha(g, 0.14, () => {
                g.drawPath(
                    x + 3,
                    y + 3,
                    chamferPath(w - 6, h - 6, Math.max(0, cTL - 2), Math.max(0, cTR - 2), Math.max(0, cBR - 2), Math.max(0, cBL - 2)),
                    undefined,
                    { strokeStyle: '#FFFFFF', lineWidth: 0.8 }
                );
            });
        }
        if (opts.accentCol && opts.accentEdge && opts.accentEdge !== 'none') {
            if (opts.accentEdge === 'left') {
                g.drawRect(x, y + cTL + 2, 3, Math.max(4, h - cTL - cBL - 4), opts.accentCol);
            } else if (opts.accentEdge === 'top') {
                g.drawRect(x + cTL + 2, y, Math.max(4, w - cTL - cTR - 4), 2.5, opts.accentCol);
            } else if (opts.accentEdge === 'bottom') {
                g.drawRect(x + cBL + 2, y + h - 2.5, Math.max(4, w - cBL - cBR - 4), 2.5, opts.accentCol);
            }
        }
        if (opts.brackets) {
            this.drawCornerBrackets(g, x - 1, y - 1, w + 2, h + 2, Math.min(11, h * 0.28), opts.bracketColor ?? opts.accentCol ?? border, 1.5);
        }
    }

    /** Tactile AAA chamfered/angled button with hover glow, left/bottom slash, and spring lift. */
    public static drawChamferButton(
        g: Laya.Graphics,
        o: {
            x: number;
            y: number;
            w: number;
            h: number;
            cut?: number;
            fill: string;
            border: string;
            accentCol?: string;
            glowCol?: string;
            active?: boolean;
            disabled?: boolean;
            spring?: UiButtonSpring;
        }
    ): { cx: number; cy: number; scale: number } {
        const sp = o.spring ?? { hoverT: 0, pressT: 0, popT: 0, shakeT: 0 };
        const scale = 1 + sp.hoverT * 0.04 - sp.pressT * 0.05 + Math.sin(sp.popT * Math.PI) * 0.08;
        const liftY = (o.active ? -3 : 0) - sp.hoverT * 2.5 + sp.pressT * 2.5;
        const shakeX = Math.sin(sp.shakeT * 36) * 4.5 * sp.shakeT;
        const sw = o.w * scale;
        const sh = o.h * scale;
        const bx = o.x + (o.w - sw) * 0.5 + shakeX;
        const by = o.y + (o.h - sh) * 0.5 + liftY;
        const cut = o.cut ?? Math.min(12, sh * 0.28);
        const path = chamferPath(sw, sh, cut, 0, cut, 0);

        const draw = () => {
            const strokeCol = o.active || sp.hoverT > 0.2 ? (o.accentCol ?? o.border) : o.border;
            if (o.glowCol && (o.active || sp.hoverT > 0.1)) {
                VfxDraw.withAlpha(g, 0.24 * Math.max(o.active ? 0.85 : 0, sp.hoverT), () => {
                    g.drawPath(bx - 2, by - 2, chamferPath(sw + 4, sh + 4, cut + 1, 0, cut + 1, 0), { fillStyle: o.glowCol });
                });
            }
            VfxDraw.withAlpha(g, 0.38, () => {
                g.drawPath(bx, by + 3, path, { fillStyle: '#03060E' });
            });
            VfxDraw.withAlpha(g, 0.9, () => {
                g.drawPath(bx, by, path, { fillStyle: o.fill }, { strokeStyle: strokeCol, lineWidth: o.active ? 2.0 : 1.4 });
            });
            VfxDraw.withAlpha(g, 0.18, () => {
                g.drawLine(bx + cut + 2, by + 1.2, bx + sw - 3, by + 1.2, '#FFFFFF', 1);
            });
            if (o.accentCol) {
                g.drawRect(bx + 2, by + sh - 3, Math.max(4, sw - cut - 4), 3, o.accentCol);
            }
        };
        if (o.disabled) VfxDraw.withAlpha(g, 0.45, draw);
        else draw();

        return { cx: bx + sw * 0.5, cy: by + sh * 0.5, scale };
    }

    /** Apex Legends / Overwatch 2 style angled multi-segment Shield & HP gauge with delayed damage trail. */
    public static drawSegmentedBar(
        g: Laya.Graphics,
        x: number,
        y: number,
        w: number,
        h: number,
        ratio: number,
        trailRatio: number,
        segments: number,
        skewPx: number,
        fillCol: string,
        trailCol = '#FFFFFF',
        bgCol = '#0F172A'
    ): void {
        const clamped = Math.max(0, Math.min(1, ratio));
        const trail = Math.max(clamped, Math.min(1, trailRatio));
        const gap = 3;
        const cellW = (w - gap * (segments - 1)) / segments;
        for (let i = 0; i < segments; i++) {
            const cx = x + i * (cellW + gap);
            const segStart = i / segments;
            const segEnd = (i + 1) / segments;
            VfxDraw.withAlpha(g, 0.72, () => {
                g.drawPath(cx, y, skewPlatePath(cellW, h, skewPx), { fillStyle: bgCol }, { strokeStyle: '#334155', lineWidth: 0.9 });
            });
            if (trail > segStart) {
                const tFrac = Math.min(1, (trail - segStart) / (segEnd - segStart));
                VfxDraw.withAlpha(g, 0.85, () => {
                    g.drawPath(cx, y, skewPlatePath(Math.max(2, cellW * tFrac), h, skewPx * tFrac), { fillStyle: trailCol });
                });
            }
            if (clamped > segStart) {
                const fFrac = Math.min(1, (clamped - segStart) / (segEnd - segStart));
                g.drawPath(cx, y, skewPlatePath(Math.max(2, cellW * fFrac), h, skewPx * fFrac), { fillStyle: fillCol });
                VfxDraw.withAlpha(g, 0.28, () => {
                    g.drawPath(cx + 1, y + 1, skewPlatePath(Math.max(2, cellW * fFrac - 2), h * 0.34, skewPx * fFrac * 0.34), {
                        fillStyle: '#FFFFFF',
                    });
                });
            }
        }
    }

    /** Returnal / Titanfall 2 style curved diegetic peripheral arc meter hugging the crosshair. */
    public static drawArcMeter(
        g: Laya.Graphics,
        cx: number,
        cy: number,
        r: number,
        startDeg: number,
        endDeg: number,
        ratio: number,
        fillCol: string,
        bgCol = '#0F172A',
        thickness = 3.2
    ): void {
        const segs = 14;
        const sRad = (startDeg * Math.PI) / 180;
        const eRad = (endDeg * Math.PI) / 180;
        const bgPts: number[] = [];
        for (let i = 0; i <= segs; i++) {
            const a = sRad + (eRad - sRad) * (i / segs);
            bgPts.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        }
        VfxDraw.withAlpha(g, 0.42, () => {
            g.drawLines(0, 0, bgPts, bgCol, thickness + 1.5);
        });
        const clamped = Math.max(0, Math.min(1, ratio));
        if (clamped > 0.02) {
            const fillSegs = Math.max(2, Math.round(segs * clamped));
            const fPts: number[] = [];
            for (let i = 0; i <= fillSegs; i++) {
                const a = sRad + (eRad - sRad) * (clamped * (i / fillSegs));
                fPts.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
            }
            VfxDraw.withAlpha(g, 0.9, () => {
                g.drawLines(0, 0, fPts, fillCol, thickness);
            });
        }
    }

    /** Sharp chamfered tactical keycap badge (Valorant / Apex). */
    public static drawTacticalKeycap(g: Laya.Graphics, cx: number, cy: number, keyLabel: string, accentCol = '#64748B'): void {
        const w = Math.max(20, keyLabel.length * 7.5 + 9);
        const h = 16;
        g.drawPath(
            cx - w * 0.5,
            cy - h * 0.5,
            chamferPath(w, h, 4, 0, 4, 0),
            { fillStyle: '#090F1E' },
            { strokeStyle: accentCol, lineWidth: 1.2 }
        );
        VfxDraw.drawText(g, keyLabel, cx, cy - 5.5, 'bold 10px PingFang SC', '#F8FAFC', 'transparent', 0);
    }

    /** Octagonal / Hexagonal AAA Tactical Ability Pod (Overwatch 2 / Cyberpunk 2077 / Helldivers 2). */
    public static drawTacticalPod(
        g: Laya.Graphics,
        o: {
            cx: number;
            cy: number;
            r: number;
            shape?: 'hex' | 'octa';
            fill: string;
            accentCol: string;
            ready: boolean;
            chargeRatio: number; // 0..1 (1 = ready)
            keyLabel: string;
            pulseTime?: number;
        }
    ): void {
        const poly = o.shape === 'hex' ? hexPoly(o.cx, o.cy, o.r) : octaPoly(o.cx, o.cy, o.r);
        VfxDraw.withAlpha(g, o.ready ? 0.88 : 0.62, () => {
            g.drawPoly(0, 0, poly, o.ready ? o.fill : '#0B1120', o.ready ? o.accentCol : '#334155', o.ready ? 2.0 : 1.2);
        });
        const cr = Math.max(0, Math.min(1, o.chargeRatio));
        if (cr < 0.99) {
            const bw = o.r * 1.15;
            g.drawRect(o.cx - bw * 0.5, o.cy + o.r * 0.44, bw, 3.2, '#0F172A');
            if (cr > 0.02) g.drawRect(o.cx - bw * 0.5, o.cy + o.r * 0.44, bw * cr, 3.2, o.accentCol);
        }
        this.drawTacticalKeycap(g, o.cx + o.r * 0.68, o.cy + o.r * 0.68, o.keyLabel, o.ready ? o.accentCol : '#475569');
    }

    /** Monumental AAA Boss Health Bar (Destiny 2 / Doom Eternal / Hades) with trailing damage drain & diamond phase notches. */
    public static drawBossBar(
        g: Laya.Graphics,
        o: {
            cx: number;
            y: number;
            w: number;
            title: string;
            hpRatio: number;
            trailRatio?: number;
            phaseNotch?: number; // e.g. 0.55 or 0.50
            phaseNotches?: number[];
            shielded?: boolean;
            stunned?: boolean;
            accentCol?: string;
        }
    ): void {
        const bx = o.cx - o.w * 0.5;
        const bh = 16;
        const barY = o.y + 18;
        const col = o.shielded ? '#38BDF8' : o.stunned ? '#FACC15' : (o.accentCol ?? '#EF4444');
        const ratio = Math.max(0, Math.min(1, o.hpRatio));
        const trail = Math.max(ratio, Math.min(1, o.trailRatio ?? ratio));

        // Crisp Boss title plate without muddy thick stroke
        VfxDraw.drawCrispText(g, o.title, o.cx, o.y, 'bold 12.5px PingFang SC', o.stunned ? '#FEF08A' : '#F8FAFC', 'center', 0.85);

        // Chamfered dark armor backing + thin flanking wing lines
        VfxDraw.withAlpha(g, 0.88, () => {
            g.drawPath(bx, barY, chamferPath(o.w, bh, 7, 7, 7, 7), { fillStyle: '#090D18' }, { strokeStyle: col, lineWidth: 1.5 });
        });
        // Diamond end-caps flanking the Boss bar
        g.drawPoly(bx - 9, barY + bh * 0.5, [0, -5, 5, 0, 0, 5, -5, 0], col);
        g.drawPoly(bx + o.w + 9, barY + bh * 0.5, [0, -5, 5, 0, 0, 5, -5, 0], col);

        // Trailing damage white-gold drain bar
        const trailW = (o.w - 8) * trail;
        if (trailW > 2 && trail > ratio + 0.004) {
            VfxDraw.withAlpha(g, 0.85, () => {
                g.drawPath(bx + 4, barY + 3, chamferPath(trailW, bh - 6, 4, 4, 4, 4), { fillStyle: '#FEF3C7' });
            });
        }

        // HP fill bar
        const innerW = (o.w - 8) * ratio;
        if (innerW > 2) {
            g.drawPath(bx + 4, barY + 3, chamferPath(innerW, bh - 6, 4, 4, 4, 4), { fillStyle: col });
            VfxDraw.withAlpha(g, 0.32, () => {
                g.drawRect(bx + 6, barY + 3.5, Math.max(2, innerW - 4), 2.5, '#FFFFFF');
            });
        }
        // Phase transition diamond notch markers!
        const notches = o.phaseNotches ?? (o.phaseNotch ? [o.phaseNotch] : []);
        for (let i = 0; i < notches.length; i++) {
            const p = notches[i];
            if (p > 0.05 && p < 0.95) {
                const nx = bx + 4 + (o.w - 8) * p;
                g.drawLine(nx, barY - 1, nx, barY + bh + 1, '#FEF08A', 1.8);
                g.drawPoly(nx, barY - 4, [0, -3.5, 3.5, 0, 0, 3.5, -3.5, 0], '#FDE047', '#090D18', 1);
            }
        }
    }

    /** Commercial metallic progress/health bar with recessed trough, trailing damage drain & gold diamond notches. */
    public static drawMetallicBar(
        g: Laya.Graphics,
        x: number,
        y: number,
        w: number,
        h: number,
        ratio: number,
        trailRatio: number,
        opts: {
            fillCol?: string;
            trailCol?: string;
            bgCol?: string;
            borderCol?: string;
            phaseNotches?: number[];
            cut?: number;
        } = {}
    ): void {
        const clamped = Math.max(0, Math.min(1, ratio));
        const trail = Math.max(clamped, Math.min(1, trailRatio));
        const cut = opts.cut ?? Math.min(5, h * 0.35);
        const bgCol = opts.bgCol ?? '#090E1A';
        const borderCol = opts.borderCol ?? '#475569';
        const fillCol = opts.fillCol ?? '#EF4444';
        const trailCol = opts.trailCol ?? '#FEF3C7';

        g.drawPath(x, y, chamferPath(w, h, cut, cut, cut, cut), { fillStyle: bgCol }, { strokeStyle: borderCol, lineWidth: 1.2 });
        const pad = 2;
        const innerMax = Math.max(0, w - pad * 2);
        const innerH = Math.max(2, h - pad * 2);
        const innerCut = Math.max(1, cut - 1);

        if (trail > clamped + 0.004 && innerMax * trail > 2) {
            VfxDraw.withAlpha(g, 0.86, () => {
                g.drawPath(x + pad, y + pad, chamferPath(innerMax * trail, innerH, innerCut, innerCut, innerCut, innerCut), {
                    fillStyle: trailCol,
                });
            });
        }
        if (clamped > 0.004 && innerMax * clamped > 2) {
            const fw = innerMax * clamped;
            g.drawPath(x + pad, y + pad, chamferPath(fw, innerH, innerCut, innerCut, innerCut, innerCut), { fillStyle: fillCol });
            VfxDraw.withAlpha(g, 0.28, () => {
                g.drawRect(x + pad + 2, y + pad + 0.5, Math.max(1, fw - 4), Math.max(1.5, innerH * 0.32), '#FFFFFF');
            });
        }
        if (opts.phaseNotches) {
            for (let i = 0; i < opts.phaseNotches.length; i++) {
                const p = opts.phaseNotches[i];
                if (p > 0.05 && p < 0.95) {
                    const nx = x + pad + innerMax * p;
                    g.drawLine(nx, y - 1, nx, y + h + 1, '#FDE047', 1.6);
                    g.drawPoly(nx, y - 3.5, [0, -3.2, 3.2, 0, 0, 3.2, -3.2, 0], '#FDE047', '#090E1A', 0.9);
                }
            }
        }
    }

    /** Commercial 5-tier rarity card/slot frame with dual-band interior depth and subtle holographic diagonal glint. */
    public static drawRarityFrame(
        g: Laya.Graphics,
        x: number,
        y: number,
        w: number,
        h: number,
        rarity: UiRarityTier,
        timeSec = 0,
        opts: { cut?: number; selected?: boolean; fillAlpha?: number } = {}
    ): void {
        const pal = UI_RARITY_PALETTE[rarity];
        const cut = opts.cut ?? 10;
        const fillAlpha = opts.fillAlpha ?? 0.94;
        const path = chamferPath(w, h, cut, cut, cut, cut);

        // Elevation shadow
        VfxDraw.withAlpha(g, 0.45, () => {
            g.drawPath(x, y + 4, path, { fillStyle: '#03060E' });
        });
        // Dual-band interior depth (darker lower half, richer upper half)
        VfxDraw.withAlpha(g, fillAlpha, () => {
            g.drawPath(x, y, path, { fillStyle: pal.botBg });
            g.drawPath(x + 2, y + 2, chamferPath(w - 4, h * 0.54, Math.max(1, cut - 1), Math.max(1, cut - 1), 0, 0), {
                fillStyle: pal.topBg,
            });
        });
        // Animated subtle diagonal holographic glint sweep (every 2.6s)
        if (pal.glintAlpha > 0 && timeSec >= 0) {
            const phase = (timeSec % 2.6) / 0.65;
            if (phase >= 0 && phase <= 1) {
                const gx = x - w * 0.15 + (w * 1.3) * phase;
                const bandW = Math.min(36, w * 0.22);
                const x1 = Math.max(x + cut, gx);
                const x2 = Math.min(x + w - cut, gx + bandW);
                if (x2 > x1 + 2) {
                    VfxDraw.withAlpha(g, pal.glintAlpha * Math.sin(phase * Math.PI), () => {
                        g.drawPoly(
                            0,
                            0,
                            [x1, y + 3, x2, y + 3, Math.max(x + 4, x2 - 22), y + h - 3, Math.max(x + 4, x1 - 22), y + h - 3],
                            pal.highlight
                        );
                    });
                }
            }
        }
        // Outer rarity contour + recessed hairline + upper 1px highlight
        g.drawPath(x, y, path, undefined, { strokeStyle: opts.selected ? pal.highlight : pal.border, lineWidth: opts.selected ? 2.4 : 1.7 });
        VfxDraw.withAlpha(g, 0.26, () => {
            g.drawLine(x + cut + 2, y + 1.5, x + w - cut - 2, y + 1.5, pal.highlight, 1.2);
        });
        if (opts.selected) {
            this.drawCornerBrackets(g, x - 3, y - 3, w + 6, h + 6, 12, pal.highlight, 1.8);
        }
    }

    /**
     * Directional screen-edge crimson/amber threat glow (replaces cheap full-4-edge red border flash).
     * Combines directional incoming hit arcs with a subtle breathing peripheral heartbeat vignette when HP < 28%.
     */
    public static drawEdgeThreatGlow(
        g: Laya.Graphics,
        W: number,
        H: number,
        arcs: ReadonlyArray<{ angleRad: number; life: number; maxLife: number; intensity?: number }>,
        lowHpRatio = 1,
        timeSec = 0
    ): void {
        let topI = 0;
        let botI = 0;
        let leftI = 0;
        let rightI = 0;
        for (let i = 0; i < arcs.length; i++) {
            const a = arcs[i];
            if (a.life <= 0 || a.maxLife <= 0) continue;
            const w = Math.min(1, a.life / a.maxLife) * (a.intensity ?? 1);
            const dx = Math.cos(a.angleRad);
            const dy = Math.sin(a.angleRad);
            if (dx > 0.15) rightI = Math.max(rightI, dx * w);
            if (dx < -0.15) leftI = Math.max(leftI, -dx * w);
            if (dy > 0.15) botI = Math.max(botI, dy * w);
            if (dy < -0.15) topI = Math.max(topI, -dy * w);
        }
        const drawBand = (edge: 'top' | 'bot' | 'left' | 'right', strength: number, col: string) => {
            if (strength <= 0.02) return;
            const layers = 3;
            for (let k = 0; k < layers; k++) {
                const thick = 14 + k * 18;
                const alpha = Math.min(0.42, strength * (0.28 - k * 0.075));
                if (alpha <= 0.01) continue;
                g.save();
                g.alpha(alpha);
                if (edge === 'top') g.drawRect(0, 0, W, thick, col);
                else if (edge === 'bot') g.drawRect(0, H - thick, W, thick, col);
                else if (edge === 'left') g.drawRect(0, 0, thick, H, col);
                else g.drawRect(W - thick, 0, thick, H, col);
                g.restore();
            }
        };
        drawBand('top', topI, '#EF4444');
        drawBand('bot', botI, '#EF4444');
        drawBand('left', leftI, '#EF4444');
        drawBand('right', rightI, '#EF4444');

        // Subtle low-HP heartbeat peripheral corner vignette (never blocks center vision)
        if (lowHpRatio > 0 && lowHpRatio < 0.28) {
            const urgency = (0.28 - lowHpRatio) / 0.28;
            const beat = 0.55 + 0.45 * Math.pow(Math.max(0, Math.sin(timeSec * (5.2 + urgency * 3.0))), 3);
            const a = urgency * beat * 0.24;
            g.save();
            g.alpha(a);
            const strip = 22;
            g.drawRect(0, 0, W, strip, '#991B1B');
            g.drawRect(0, H - strip, W, strip, '#991B1B');
            g.drawRect(0, strip, strip, H - strip * 2, '#991B1B');
            g.drawRect(W - strip, strip, strip, H - strip * 2, '#991B1B');
            g.restore();
        }
    }

    /**
     * 4-Layer Architectural Celestial / Storybook Panel (Monument Valley × Genshin × Brawl Stars):
     * Soft colored elevation shadow + layered top-to-bottom depth tint + deep indigo/brass outer frame
     * + recessed hairline inner bevel + optional 4-corner diamond rivets.
     */
    public static drawCelestialPanel(
        g: Laya.Graphics,
        x: number,
        y: number,
        w: number,
        h: number,
        r: number,
        opts: {
            topFill?: string;
            botFill?: string;
            border?: string;
            innerHairline?: string;
            shadowCol?: string;
            borderW?: number;
            shadowY?: number;
            fillAlpha?: number;
            rivets?: boolean;
            rivetCol?: string;
        } = {}
    ): void {
        const topFill = opts.topFill ?? '#FFFDF9';
        const border = opts.border ?? '#2E265B';
        const shadowCol = opts.shadowCol ?? '#2E265B';
        const borderW = opts.borderW ?? 2.2;
        const shadowY = opts.shadowY ?? 5;
        const alpha = opts.fillAlpha ?? 0.96;

        if (shadowY > 0) {
            VfxDraw.withAlpha(g, 0.2, () => {
                g.drawPath(x, y + shadowY, roundRectPath(w, h, r), { fillStyle: shadowCol });
            });
        }
        VfxDraw.withAlpha(g, alpha, () => {
            g.drawPath(
                x,
                y,
                roundRectPath(w, h, r),
                { fillStyle: opts.botFill ?? topFill },
                borderW > 0 ? { strokeStyle: border, lineWidth: borderW } : undefined
            );
            if (opts.botFill && opts.botFill !== topFill) {
                g.drawPath(x + 2, y + 2, roundRectPath(w - 4, h * 0.52, Math.max(2, r - 2)), { fillStyle: topFill });
            }
        });
        if (opts.innerHairline && w > 20 && h > 16) {
            VfxDraw.withAlpha(g, 0.42, () => {
                g.drawPath(x + 4, y + 4, roundRectPath(w - 8, h - 8, Math.max(2, r - 3)), undefined, {
                    strokeStyle: opts.innerHairline,
                    lineWidth: 1,
                });
            });
        }
        if (opts.rivets && w > 36 && h > 28) {
            const rc = opts.rivetCol ?? '#D4AF6A';
            const pad = Math.min(11, r * 0.65 + 4);
            const pts = [
                [x + pad, y + pad],
                [x + w - pad, y + pad],
                [x + w - pad, y + h - pad],
                [x + pad, y + h - pad],
            ];
            for (let i = 0; i < pts.length; i++) {
                g.drawPoly(pts[i][0], pts[i][1], [0, -2.6, 2.6, 0, 0, 2.6, -2.6, 0], rc);
            }
        }
    }

    /**
     * Commercial Tactile Celestial Button: spring hover lift, colored elevation lip, deep-indigo contour,
     * upper specular rim & glowing under-accent bar when active.
     */
    public static drawCelestialButton(
        g: Laya.Graphics,
        o: {
            x: number;
            y: number;
            w: number;
            h: number;
            r?: number;
            topFill: string;
            botFill?: string;
            lipColor: string;
            border?: string;
            borderW?: number;
            activeGlow?: string | null;
            accentCol?: string;
            spring?: UiButtonSpring;
            active?: boolean;
            disabled?: boolean;
        }
    ): { cx: number; cy: number; scale: number } {
        const sp = o.spring ?? { hoverT: 0, pressT: 0, popT: 0, shakeT: 0 };
        const r = o.r ?? Math.min(20, o.h * 0.34);
        const popBoost = Math.sin(sp.popT * Math.PI) * 0.1;
        const scale = 1 + sp.hoverT * 0.05 - sp.pressT * 0.065 + popBoost;
        const activeLift = o.active ? -3.5 : 0;
        const liftY = activeLift - sp.hoverT * 3 + sp.pressT * 4;
        const shakeX = Math.sin(sp.shakeT * 36) * 4.5 * sp.shakeT;

        const sw = o.w * scale;
        const sh = o.h * scale;
        const bx = o.x + (o.w - sw) * 0.5 + shakeX;
        const by = o.y + (o.h - sh) * 0.5 + liftY;
        const lipDepth = Math.max(1.8, 5.2 - sp.pressT * 3.4);
        const border = o.border ?? '#2E265B';
        const borderW = o.borderW ?? (o.active ? 2.4 : 1.8);

        const drawBody = () => {
            if (o.activeGlow && (o.active || sp.hoverT > 0.15)) {
                VfxDraw.withAlpha(g, 0.28 * Math.max(o.active ? 0.9 : 0, sp.hoverT), () => {
                    g.drawPath(bx - 3, by - 3, roundRectPath(sw + 6, sh + 6, r + 2), { fillStyle: o.activeGlow! });
                });
            }
            VfxDraw.withAlpha(g, 0.18, () => {
                g.drawPath(bx, by + lipDepth + 2.5, roundRectPath(sw, sh, r), { fillStyle: '#2E265B' });
            });
            g.drawPath(
                bx,
                by + lipDepth,
                roundRectPath(sw, sh, r),
                { fillStyle: o.lipColor },
                { strokeStyle: border, lineWidth: borderW }
            );
            const activeBorder = o.active && o.accentCol ? o.accentCol : border;
            g.drawPath(
                bx,
                by,
                roundRectPath(sw, sh, r),
                { fillStyle: o.botFill ?? o.topFill },
                { strokeStyle: activeBorder, lineWidth: borderW }
            );
            if (o.botFill && o.botFill !== o.topFill) {
                g.drawPath(bx + 2, by + 2, roundRectPath(sw - 4, sh * 0.5, Math.max(2, r - 2)), { fillStyle: o.topFill });
            }
            // Subtle upper specular rim highlight
            VfxDraw.withAlpha(g, 0.34, () => {
                g.drawPath(bx + Math.max(6, r * 0.45), by + 2.2, roundRectPath(Math.max(8, sw - Math.max(12, r * 0.9)), Math.max(2.5, sh * 0.16), 2), {
                    fillStyle: '#FFFFFF',
                });
            });
            if (o.active && o.accentCol) {
                g.drawPath(
                    bx + sw * 0.22,
                    by + sh - 5,
                    roundRectPath(sw * 0.56, 3.4, 1.7),
                    { fillStyle: o.accentCol }
                );
            }
        };

        if (o.disabled) VfxDraw.withAlpha(g, 0.44, drawBody);
        else drawBody();

        return { cx: bx + sw * 0.5, cy: by + sh * 0.5, scale };
    }

    /** Ornamental ceremonial divider `━━━ ◆ ━━━` for commercial modal titles. */
    public static drawHeaderDivider(g: Laya.Graphics, cx: number, y: number, halfW: number, color = '#D4AF6A'): void {
        VfxDraw.withAlpha(g, 0.72, () => {
            g.drawLine(cx - halfW, y, cx - 10, y, color, 1.3);
            g.drawLine(cx + 10, y, cx + halfW, y, color, 1.3);
        });
        g.drawPoly(cx, y, [0, -4.5, 4.5, 0, 0, 4.5, -4.5, 0], color);
        g.drawCircle(cx - halfW - 3, y, 2.2, color);
        g.drawCircle(cx + halfW + 3, y, 2.2, color);
    }

    /** Sculpted liquid crystal gauge with recessed track, trailing drain, subtle wave sheen & optional PAR crown notch. */
    public static drawLiquidGauge(
        g: Laya.Graphics,
        x: number,
        y: number,
        w: number,
        h: number,
        ratio: number,
        trailRatio: number,
        fillCol: string,
        opts: {
            trailCol?: string;
            bgCol?: string;
            borderCol?: string;
            parRatio?: number;
            pulseAlpha?: number;
            time?: number;
        } = {}
    ): void {
        const r = h * 0.5;
        const clamped = Math.max(0, Math.min(1, ratio));
        const trail = Math.max(clamped, Math.min(1, trailRatio));
        const bgCol = opts.bgCol ?? '#DDD6FE';
        const borderCol = opts.borderCol ?? '#2E265B';
        const trailCol = opts.trailCol ?? '#FDE047';

        g.drawPath(x, y, roundRectPath(w, h, r), { fillStyle: bgCol });
        if (trail > 0.015) {
            const tw = Math.max(h * 0.7, w * trail);
            VfxDraw.withAlpha(g, 0.85, () => {
                g.drawPath(x, y, roundRectPath(tw, h, r), { fillStyle: trailCol });
            });
        }
        if (clamped > 0.015) {
            const fw = Math.max(h * 0.7, w * clamped);
            g.drawPath(x, y, roundRectPath(fw, h, r), { fillStyle: fillCol });
            // Animated liquid specular shimmer
            const waveShift = opts.time ? Math.sin(opts.time * 4.2) * 1.5 : 0;
            VfxDraw.withAlpha(g, 0.44, () => {
                g.drawPath(
                    x + 4,
                    y + 2 + waveShift * 0.25,
                    roundRectPath(Math.max(4, fw - 8), Math.max(3, h * 0.34), Math.max(1.5, r * 0.45)),
                    { fillStyle: '#FFFFFF' }
                );
            });
        }
        if (opts.pulseAlpha && opts.pulseAlpha > 0.02) {
            VfxDraw.withAlpha(g, opts.pulseAlpha * 0.5, () => {
                g.drawPath(x, y, roundRectPath(w, h, r), { fillStyle: '#FB7185' });
            });
        }
        g.drawPath(x, y, roundRectPath(w, h, r), undefined, { strokeStyle: borderCol, lineWidth: 1.8 });

        // Golden PAR mastery notch marker!
        if (opts.parRatio !== undefined && opts.parRatio > 0.05 && opts.parRatio < 0.95) {
            const px = x + w * opts.parRatio;
            g.drawLine(px, y - 2, px, y + h + 2, '#F59E0B', 2.0);
            g.drawPoly(px, y - 4, [0, -3.5, 3.5, 0, 0, 3.5, -3.5, 0], '#FDE047', borderCol, 1.0);
        }
    }
}

export type UiIconSheetId = 'core' | 'combat' | 'craft';

export type UiIconId =
    // ui_icons_core.png (4x4)
    | 'play'
    | 'pause'
    | 'stop'
    | 'reset'
    | 'sound_on'
    | 'sound_off'
    | 'home'
    | 'close'
    | 'grid'
    | 'wrench'
    | 'lock'
    | 'star'
    | 'crown'
    | 'coin'
    | 'clock'
    | 'flag'
    // ui_icons_combat.png (4x4)
    | 'shield'
    | 'bolt'
    | 'flame'
    | 'drop'
    | 'crosshair'
    | 'target'
    | 'grapple'
    | 'hourglass'
    | 'warning'
    | 'fist'
    | 'grenade'
    | 'turret'
    | 'cryo'
    | 'wingman'
    | 'dual_guns'
    | 'clap_burst'
    // ui_icons_craft.png (4x4)
    | 'moon'
    | 'eye_focus'
    | 'bulb_on'
    | 'bulb_off'
    | 'coil'
    | 'fan'
    | 'wave_bars'
    | 'bridge_brush'
    | 'bounce_brush'
    | 'boost_brush'
    | 'eraser'
    | 'undo'
    | 'trash'
    | 'portal'
    | 'wind'
    | 'diamond_switch';

const ICON_SHEET_LAYOUT: Record<UiIconSheetId, readonly UiIconId[]> = {
    core: [
        'play', 'pause', 'stop', 'reset',
        'sound_on', 'sound_off', 'home', 'close',
        'grid', 'wrench', 'lock', 'star',
        'crown', 'coin', 'clock', 'flag',
    ],
    combat: [
        'shield', 'bolt', 'flame', 'drop',
        'crosshair', 'target', 'grapple', 'hourglass',
        'warning', 'fist', 'grenade', 'turret',
        'cryo', 'wingman', 'dual_guns', 'clap_burst',
    ],
    craft: [
        'moon', 'eye_focus', 'bulb_on', 'bulb_off',
        'coil', 'fan', 'wave_bars', 'bridge_brush',
        'bounce_brush', 'boost_brush', 'eraser', 'undo',
        'trash', 'portal', 'wind', 'diamond_switch',
    ],
};

/**
 * Shared Sprite-Sheet UI Icon Atlas:
 * Loads transparent 4x4 PNG icon sheets (`assets/textures/ui_icons_<sheet>.png`) and slices all 48 crafted icons
 * via `Laya.Texture.createFromTexture` (zero extra draw-call texture switches, zero procedural fallbacks at runtime).
 */
export class UiIconAtlas {
    private static readonly _icons = new Map<UiIconId, Laya.Texture>();
    private static readonly _loadedSheets = new Set<UiIconSheetId>();

    public static async preload(
        sheets: readonly UiIconSheetId[] = ['core', 'combat', 'craft'],
        baseUrl = 'assets/textures'
    ): Promise<void> {
        if (typeof Laya === 'undefined' || !Laya.loader || typeof Laya.loader.load !== 'function') return;
        const pending = sheets.filter((s) => !this._loadedSheets.has(s));
        if (pending.length === 0) return;
        const urls = pending.map((s) => `${baseUrl}/ui_icons_${s}.png`);
        await Promise.allSettled(urls.map((u) => Laya.loader.load(u)));
        for (let i = 0; i < pending.length; i++) {
            const sheet = pending[i];
            const url = urls[i];
            const res = Laya.loader.getRes(url) as Laya.Texture | Laya.Texture2D | null;
            if (!res) continue;
            const baseTex = res instanceof Laya.Texture ? res : typeof Laya.Texture === 'function' ? new Laya.Texture(res) : null;
            if (!baseTex) continue;
            const bw = baseTex.width || baseTex.sourceWidth || 384;
            const bh = baseTex.height || baseTex.sourceHeight || 384;
            const cw = Math.round(bw / 4);
            const ch = Math.round(bh / 4);
            const ids = ICON_SHEET_LAYOUT[sheet];
            for (let idx = 0; idx < ids.length; idx++) {
                const col = idx % 4;
                const row = Math.floor(idx / 4);
                const sub = Laya.Texture.createFromTexture(baseTex, col * cw, row * ch, cw, ch);
                this._icons.set(ids[idx], sub);
            }
            this._loadedSheets.add(sheet);
        }
    }

    public static has(id: UiIconId): boolean {
        return this._icons.has(id);
    }

    public static draw(
        g: Laya.Graphics,
        id: UiIconId,
        cx: number,
        cy: number,
        size: number,
        alpha = 1,
        rotation = 0,
        tint?: string | null
    ): boolean {
        const tex = this._icons.get(id);
        if (!tex) return false;
        const s = Math.max(4, size);
        if (Math.abs(rotation) > 0.001) {
            const m = new Laya.Matrix();
            m.translate(-s * 0.5, -s * 0.5);
            m.rotate(rotation);
            m.translate(cx, cy);
            g.drawTexture(tex, 0, 0, s, s, m, alpha, tint ?? null, null);
        } else {
            g.drawTexture(tex, cx - s * 0.5, cy - s * 0.5, s, s, null, alpha, tint ?? null, null);
        }
        return true;
    }
}

/**
 * Image-Backed Commercial Icon Set — renders crafted PNG sprites from `UiIconAtlas` with safe vector fallback in headless tests.
 */
export class UiIcons {
    public static drawIcon(
        g: Laya.Graphics,
        id: UiIconId,
        cx: number,
        cy: number,
        size: number,
        alpha = 1,
        rotation = 0,
        tint?: string | null
    ): boolean {
        return UiIconAtlas.draw(g, id, cx, cy, size, alpha, rotation, tint);
    }

    public static drawFist(g: Laya.Graphics, cx: number, cy: number, r: number, alpha = 1): void {
        if (UiIconAtlas.draw(g, 'fist', cx, cy, r * 2.25, alpha)) return;
        g.drawCircle(cx, cy, r * 0.68, '#38BDF8', '#0F172A', 1.8);
    }

    public static drawGrenade(g: Laya.Graphics, cx: number, cy: number, r: number, alpha = 1): void {
        if (UiIconAtlas.draw(g, 'grenade', cx, cy, r * 2.25, alpha)) return;
        g.drawCircle(cx, cy, r * 0.65, '#4ADE80', '#0F172A', 1.8);
    }

    public static drawTurret(g: Laya.Graphics, cx: number, cy: number, r: number, alpha = 1): void {
        if (UiIconAtlas.draw(g, 'turret', cx, cy, r * 2.25, alpha)) return;
        g.drawRect(cx - r * 0.6, cy - r * 0.45, r * 1.2, r * 0.9, '#38BDF8', '#0F172A', 1.6);
    }

    public static drawCryo(g: Laya.Graphics, cx: number, cy: number, r: number, alpha = 1): void {
        if (UiIconAtlas.draw(g, 'cryo', cx, cy, r * 2.25, alpha)) return;
        g.drawCircle(cx, cy, r * 0.62, '#67E8F9', '#0F172A', 1.6);
    }

    public static drawWingman(g: Laya.Graphics, cx: number, cy: number, r: number, alpha = 1): void {
        if (UiIconAtlas.draw(g, 'wingman', cx, cy, r * 2.25, alpha)) return;
        g.drawPoly(cx, cy, [0, -r * 0.7, r * 0.7, r * 0.4, -r * 0.7, r * 0.4], '#A855F7', '#0F172A', 1.6);
    }

    public static drawDualGuns(g: Laya.Graphics, cx: number, cy: number, r: number, alpha = 1): void {
        if (UiIconAtlas.draw(g, 'dual_guns', cx, cy, r * 2.3, alpha)) return;
        g.drawRect(cx - r * 0.65, cy - r * 0.25, r * 1.3, r * 0.5, '#E2E8F0', '#0F172A', 1.6);
    }

    public static drawStar(
        g: Laya.Graphics,
        cx: number,
        cy: number,
        r: number,
        filled: boolean,
        outline = '#18181B',
        fill = '#FDE047'
    ): void {
        if (UiIconAtlas.draw(g, 'star', cx, cy, r * 2.2, filled ? 1 : 0.26, 0, filled ? null : '#64748B')) return;
        const pts: number[] = [];
        for (let i = 0; i < 10; i++) {
            const a = -Math.PI * 0.5 + (i * Math.PI) / 5;
            const rad = i % 2 === 0 ? r : r * 0.46;
            pts.push(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
        }
        g.drawPoly(0, 0, pts, filled ? fill : '#CBD5E1', outline, Math.max(1.8, r * 0.14));
        if (filled) {
            VfxDraw.withAlpha(g, 0.5, () => {
                g.drawCircle(cx - r * 0.16, cy - r * 0.2, r * 0.22, '#FFFFFF');
            });
        }
    }

    public static drawPlay(g: Laya.Graphics, cx: number, cy: number, r: number, fill = '#18181B', outline = '#18181B'): void {
        if (UiIconAtlas.draw(g, 'play', cx + r * 0.06, cy, r * 2.15)) return;
        const pts = [
            cx - r * 0.58, cy - r * 0.78,
            cx + r * 0.88, cy,
            cx - r * 0.58, cy + r * 0.78,
        ];
        g.drawPoly(0, 0, pts, fill, outline, 2.2);
    }

    public static drawStop(g: Laya.Graphics, cx: number, cy: number, r: number, fill = '#18181B'): void {
        if (UiIconAtlas.draw(g, 'stop', cx, cy, r * 2.05)) return;
        const s = r * 1.25;
        g.drawPath(cx - s * 0.5, cy - s * 0.5, roundRectPath(s, s, Math.max(3, r * 0.25)), { fillStyle: fill });
    }

    public static drawPause(g: Laya.Graphics, cx: number, cy: number, r: number, fill = '#F8FAFC'): void {
        if (UiIconAtlas.draw(g, 'pause', cx, cy, r * 2.05)) return;
        const bw = Math.max(4, r * 0.42);
        const bh = r * 1.35;
        const gap = r * 0.28;
        g.drawPath(cx - gap - bw, cy - bh * 0.5, roundRectPath(bw, bh, bw * 0.45), { fillStyle: fill });
        g.drawPath(cx + gap, cy - bh * 0.5, roundRectPath(bw, bh, bw * 0.45), { fillStyle: fill });
    }

    public static drawSound(g: Laya.Graphics, cx: number, cy: number, r: number, muted: boolean, color = '#18181B'): void {
        if (UiIconAtlas.draw(g, muted ? 'sound_off' : 'sound_on', cx, cy, r * 2.2)) return;
        const pts = [
            cx - r * 0.78, cy - r * 0.34,
            cx - r * 0.32, cy - r * 0.34,
            cx + r * 0.15, cy - r * 0.76,
            cx + r * 0.15, cy + r * 0.76,
            cx - r * 0.32, cy + r * 0.34,
            cx - r * 0.78, cy + r * 0.34,
        ];
        g.drawPoly(0, 0, pts, color);
        if (muted) {
            g.drawLine(cx + r * 0.32, cy - r * 0.36, cx + r * 0.88, cy + r * 0.36, '#EF4444', 3.2);
            g.drawLine(cx + r * 0.88, cy - r * 0.36, cx + r * 0.32, cy + r * 0.36, '#EF4444', 3.2);
        } else {
            for (const rad of [r * 0.45, r * 0.78]) {
                const arc: number[] = [];
                for (let i = -3; i <= 3; i++) {
                    const a = (i / 3) * 0.78;
                    arc.push(cx + r * 0.15 + Math.cos(a) * rad, cy + Math.sin(a) * rad);
                }
                g.drawLines(0, 0, arc, color, 2.4);
            }
        }
    }

    public static drawGrid(g: Laya.Graphics, cx: number, cy: number, r: number, color = '#18181B'): void {
        if (UiIconAtlas.draw(g, 'grid', cx, cy, r * 2.1)) return;
        const cell = r * 0.44;
        const step = r * 0.66;
        for (let row = -1; row <= 1; row++) {
            for (let col = -1; col <= 1; col++) {
                const x = cx + col * step - cell * 0.5;
                const y = cy + row * step - cell * 0.5;
                g.drawPath(x, y, roundRectPath(cell, cell, cell * 0.32), { fillStyle: color });
            }
        }
    }

    public static drawUndo(g: Laya.Graphics, cx: number, cy: number, r: number, color = '#18181B'): void {
        if (UiIconAtlas.draw(g, 'undo', cx, cy, r * 2.15)) return;
        const pts: number[] = [];
        for (let i = 0; i <= 10; i++) {
            const a = -Math.PI * 0.75 + (i / 10) * Math.PI * 1.25;
            pts.push(cx + Math.cos(a) * r * 0.65, cy + r * 0.08 + Math.sin(a) * r * 0.58);
        }
        g.drawLines(0, 0, pts, color, 3.6);
        const ax = pts[0];
        const ay = pts[1];
        g.drawPoly(0, 0, [ax - r * 0.32, ay - r * 0.04, ax + r * 0.2, ay - r * 0.36, ax + r * 0.12, ay + r * 0.28], color);
    }

    public static drawReset(g: Laya.Graphics, cx: number, cy: number, r: number, color = '#18181B'): void {
        if (UiIconAtlas.draw(g, 'reset', cx, cy, r * 2.15)) return;
        const pts: number[] = [];
        for (let i = 0; i <= 14; i++) {
            const a = -Math.PI * 0.35 + (i / 14) * Math.PI * 1.62;
            pts.push(cx + Math.cos(a) * r * 0.66, cy + Math.sin(a) * r * 0.66);
        }
        g.drawLines(0, 0, pts, color, 3.6);
        const ex = pts[pts.length - 2];
        const ey = pts[pts.length - 1];
        g.drawPoly(0, 0, [ex + r * 0.32, ey - r * 0.1, ex - r * 0.24, ey - r * 0.3, ex - r * 0.05, ey + r * 0.3], color);
    }

    public static drawTrash(g: Laya.Graphics, cx: number, cy: number, r: number, color = '#475569'): void {
        if (UiIconAtlas.draw(g, 'trash', cx, cy, r * 2.15)) return;
        g.drawLine(cx - r * 0.68, cy - r * 0.45, cx + r * 0.68, cy - r * 0.45, color, 3);
        g.drawPath(cx - r * 0.26, cy - r * 0.72, roundRectPath(r * 0.52, r * 0.28, 3), { fillStyle: color });
        g.drawPath(cx - r * 0.52, cy - r * 0.35, roundRectPath(r * 1.04, r * 1.08, 4), undefined, { strokeStyle: color, lineWidth: 2.8 });
        g.drawLine(cx - r * 0.18, cy - r * 0.1, cx - r * 0.18, cy + r * 0.46, color, 2.2);
        g.drawLine(cx + r * 0.18, cy - r * 0.1, cx + r * 0.18, cy + r * 0.46, color, 2.2);
    }

    public static drawClose(g: Laya.Graphics, cx: number, cy: number, r: number, color = '#18181B'): void {
        if (UiIconAtlas.draw(g, 'close', cx, cy, r * 2.0)) return;
        const d = r * 0.56;
        g.drawLine(cx - d, cy - d, cx + d, cy + d, color, 3.6);
        g.drawLine(cx + d, cy - d, cx - d, cy + d, color, 3.6);
    }

    public static drawLock(g: Laya.Graphics, cx: number, cy: number, r: number, color = '#94A3B8'): void {
        if (UiIconAtlas.draw(g, 'lock', cx, cy, r * 2.15)) return;
        const arc: number[] = [];
        for (let i = 0; i <= 8; i++) {
            const a = Math.PI + (i / 8) * Math.PI;
            arc.push(cx + Math.cos(a) * r * 0.38, cy - r * 0.18 + Math.sin(a) * r * 0.45);
        }
        g.drawLines(0, 0, arc, color, 3);
        g.drawPath(cx - r * 0.56, cy - r * 0.12, roundRectPath(r * 1.12, r * 0.88, 5), { fillStyle: color }, { strokeStyle: '#0F172A', lineWidth: 2 });
        g.drawCircle(cx, cy + r * 0.28, r * 0.14, '#0F172A');
    }

    public static drawMoon(g: Laya.Graphics, cx: number, cy: number, r: number, color = '#FDE047', bgMask = '#181C2E'): void {
        if (UiIconAtlas.draw(g, 'moon', cx, cy, r * 2.15)) return;
        g.drawCircle(cx, cy, r * 0.78, color);
        g.drawCircle(cx + r * 0.36, cy - r * 0.22, r * 0.65, bgMask);
    }

    public static drawEyeFocus(g: Laya.Graphics, cx: number, cy: number, r: number, color = '#38BDF8', active = false): void {
        if (UiIconAtlas.draw(g, 'eye_focus', cx, cy, r * 2.25, active ? 1 : 0.86)) return;
        const top: number[] = [];
        const bot: number[] = [];
        for (let i = 0; i <= 8; i++) {
            const t = i / 8;
            const x = cx - r * 0.9 + t * r * 1.8;
            const curve = Math.sin(t * Math.PI) * r * 0.56;
            top.push(x, cy - curve);
            bot.push(x, cy + curve);
        }
        g.drawLines(0, 0, top, color, 2.6);
        g.drawLines(0, 0, bot, color, 2.6);
        g.drawCircle(cx, cy, r * 0.34, active ? '#FFFFFF' : color, '#090B12', 1.6);
        g.drawCircle(cx, cy, r * 0.15, '#090B12');
    }

    public static drawBulb(g: Laya.Graphics, cx: number, cy: number, r: number, lit: boolean): void {
        if (UiIconAtlas.draw(g, lit ? 'bulb_on' : 'bulb_off', cx, cy, r * 2.25)) return;
        if (lit) {
            for (let i = 0; i < 6; i++) {
                const a = -Math.PI * 0.85 + (i / 5) * Math.PI * 1.1;
                g.drawLine(cx + Math.cos(a) * r * 0.78, cy - r * 0.12 + Math.sin(a) * r * 0.78, cx + Math.cos(a) * r * 1.12, cy - r * 0.12 + Math.sin(a) * r * 1.12, '#FDE047', 2.2);
            }
        }
        g.drawCircle(cx, cy - r * 0.14, r * 0.56, lit ? '#FEF08A' : '#475569', '#14110F', 2.2);
        g.drawPath(cx - r * 0.26, cy + r * 0.38, roundRectPath(r * 0.52, r * 0.34, 3), { fillStyle: '#94A3B8' }, { strokeStyle: '#14110F', lineWidth: 1.8 });
    }

    public static drawCoil(g: Laya.Graphics, cx: number, cy: number, r: number, active: boolean): void {
        if (UiIconAtlas.draw(g, 'coil', cx, cy, r * 2.2, active ? 1 : 0.78)) return;
        const pts: number[] = [];
        const turns = 2.4;
        const steps = 26;
        for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const a = t * Math.PI * 2 * turns;
            const rad = t * r * 0.82;
            pts.push(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
        }
        g.drawLines(0, 0, pts, active ? '#4ADE80' : '#22C55E', 3.4);
        const ex = pts[pts.length - 2];
        const ey = pts[pts.length - 1];
        g.drawCircle(ex, ey, 3.6, active ? '#F97316' : '#FACC15');
    }

    public static drawFlame(g: Laya.Graphics, cx: number, cy: number, r: number, color = '#FB923C'): void {
        if (UiIconAtlas.draw(g, 'flame', cx, cy, r * 2.2)) return;
        const pts = [
            cx, cy - r * 0.95,
            cx + r * 0.58, cy - r * 0.05,
            cx + r * 0.42, cy + r * 0.72,
            cx, cy + r * 0.9,
            cx - r * 0.46, cy + r * 0.68,
            cx - r * 0.6, cy - r * 0.08,
        ];
        g.drawPoly(0, 0, pts, color, '#14110F', 2);
        g.drawCircle(cx, cy + r * 0.25, r * 0.28, '#FEF08A');
    }

    public static drawShield(g: Laya.Graphics, cx: number, cy: number, r: number, fill = '#38BDF8', outline = '#0F172A'): void {
        if (UiIconAtlas.draw(g, 'shield', cx, cy, r * 2.2)) return;
        const pts = [
            cx, cy - r * 0.85,
            cx + r * 0.72, cy - r * 0.48,
            cx + r * 0.58, cy + r * 0.28,
            cx, cy + r * 0.92,
            cx - r * 0.58, cy + r * 0.28,
            cx - r * 0.72, cy - r * 0.48,
        ];
        g.drawPoly(0, 0, pts, fill, outline, 2.2);
    }

    public static drawCrown(g: Laya.Graphics, cx: number, cy: number, r: number, fill = '#FACC15', outline = '#18181B'): void {
        if (UiIconAtlas.draw(g, 'crown', cx, cy, r * 2.25)) return;
        const pts = [
            cx - r * 0.82, cy + r * 0.52,
            cx - r * 0.92, cy - r * 0.38,
            cx - r * 0.36, cy + r * 0.02,
            cx, cy - r * 0.68,
            cx + r * 0.36, cy + r * 0.02,
            cx + r * 0.92, cy - r * 0.38,
            cx + r * 0.82, cy + r * 0.52,
        ];
        g.drawPoly(0, 0, pts, fill, outline, 2.2);
    }

    public static drawDrop(g: Laya.Graphics, cx: number, cy: number, r: number, fill = '#EF4444', outline = '#14110F'): void {
        if (UiIconAtlas.draw(g, 'drop', cx, cy, r * 2.15)) return;
        const pts = [
            cx, cy - r * 0.9,
            cx + r * 0.62, cy + r * 0.16,
            cx + r * 0.42, cy + r * 0.72,
            cx, cy + r * 0.88,
            cx - r * 0.42, cy + r * 0.72,
            cx - r * 0.62, cy + r * 0.16,
        ];
        g.drawPoly(0, 0, pts, fill, outline, 2);
        VfxDraw.withAlpha(g, 0.55, () => g.drawCircle(cx - r * 0.18, cy + r * 0.18, r * 0.16, '#FFFFFF'));
    }

    public static drawClapBurst(g: Laya.Graphics, cx: number, cy: number, r: number, color = '#FEF08A'): void {
        if (UiIconAtlas.draw(g, 'clap_burst', cx, cy, r * 2.25)) return;
        for (let i = 0; i < 8; i++) {
            const a = (i * Math.PI) / 4;
            g.drawLine(cx + Math.cos(a) * r * 0.38, cy + Math.sin(a) * r * 0.38, cx + Math.cos(a) * r * 0.92, cy + Math.sin(a) * r * 0.92, color, 3);
        }
        g.drawCircle(cx, cy, r * 0.28, '#FFFFFF', '#14110F', 2);
    }

    public static drawCrosshair(g: Laya.Graphics, cx: number, cy: number, r: number, color = '#FACC15'): void {
        if (UiIconAtlas.draw(g, 'crosshair', cx, cy, r * 2.2)) return;
        g.drawCircle(cx, cy, r * 0.62, undefined, color, 2.5);
        g.drawLine(cx - r * 0.92, cy, cx - r * 0.34, cy, color, 2.4);
        g.drawLine(cx + r * 0.34, cy, cx + r * 0.92, cy, color, 2.4);
        g.drawLine(cx, cy - r * 0.92, cx, cy - r * 0.34, color, 2.4);
        g.drawLine(cx, cy + r * 0.34, cx, cy + r * 0.92, color, 2.4);
    }

    public static drawWaveBars(g: Laya.Graphics, cx: number, cy: number, r: number, level: number, color = '#38BDF8'): void {
        if (UiIconAtlas.draw(g, 'wave_bars', cx, cy, r * 2.15, 0.5 + Math.min(1, level) * 0.5)) return;
        const heights = [0.45, 0.95, 0.68, 0.35];
        for (let i = 0; i < 4; i++) {
            const bx = cx - r * 0.72 + i * r * 0.48;
            const h = r * 1.2 * heights[i] * (0.45 + 0.55 * level);
            g.drawPath(bx - 2, cy - h * 0.5, roundRectPath(4.5, Math.max(4, h), 2.2), { fillStyle: color });
        }
    }

    /** Indigo curved rainbow bridge ribbon icon. */
    public static drawBridgeBrush(g: Laya.Graphics, cx: number, cy: number, r: number, color = '#6366F1'): void {
        if (UiIconAtlas.draw(g, 'bridge_brush', cx, cy, r * 2.25)) return;
        const pts: number[] = [];
        for (let i = 0; i <= 10; i++) {
            const t = i / 10;
            const x = cx - r * 0.85 + t * r * 1.7;
            const y = cy + r * 0.28 - Math.sin(t * Math.PI) * r * 0.72;
            pts.push(x, y);
        }
        g.drawLines(0, 0, pts, '#18181B', 9.5);
        g.drawLines(0, 0, pts, color, 5.5);
        VfxDraw.withAlpha(g, 0.65, () => g.drawLines(0, -1.5, pts, '#FFFFFF', 1.8));
    }

    /** Pink trampoline curve with upward jump arc & yellow bounce beads. */
    public static drawBounceBrush(g: Laya.Graphics, cx: number, cy: number, r: number, color = '#EC4899'): void {
        if (UiIconAtlas.draw(g, 'bounce_brush', cx, cy, r * 2.25)) return;
        const pad = [cx - r * 0.82, cy + r * 0.42, cx, cy + r * 0.64, cx + r * 0.82, cy + r * 0.42];
        g.drawLines(0, 0, pad, '#18181B', 9);
        g.drawLines(0, 0, pad, color, 5.2);
        VfxDraw.drawArrow(g, cx, cy + r * 0.22, cx, cy - r * 0.82, '#FDE047', 4.5, 9, '#18181B');
        g.drawCircle(cx - r * 0.55, cy + r * 0.48, 2.8, '#FEF08A');
        g.drawCircle(cx + r * 0.55, cy + r * 0.48, 2.8, '#FEF08A');
    }

    /** Mint directional speed boost chevrons (>>>). */
    public static drawBoostBrush(g: Laya.Graphics, cx: number, cy: number, r: number, color = '#14B8A6'): void {
        if (UiIconAtlas.draw(g, 'boost_brush', cx, cy, r * 2.25)) return;
        const offsets = [-r * 0.52, 0, r * 0.52];
        for (const ox of offsets) {
            const pts = [
                cx + ox - r * 0.24, cy - r * 0.54,
                cx + ox + r * 0.24, cy,
                cx + ox - r * 0.24, cy + r * 0.54,
            ];
            g.drawLines(0, 0, pts, '#18181B', 7.5);
            g.drawLines(0, 0, pts, color, 4.0);
        }
    }

    /** Amber solar horseshoe magnet coaster icon with crackling flux arcs! */
    public static drawMagnetBrush(g: Laya.Graphics, cx: number, cy: number, r: number, color = '#F59E0B'): void {
        const uPts: number[] = [];
        for (let i = 0; i <= 10; i++) {
            const a = Math.PI + (i / 10) * Math.PI;
            uPts.push(cx + Math.cos(a) * r * 0.58, cy - r * 0.08 + Math.sin(a) * r * 0.58);
        }
        const full = [
            cx - r * 0.58, cy + r * 0.54,
            ...uPts,
            cx + r * 0.58, cy + r * 0.54,
        ];
        g.drawLines(0, 0, full, '#18181B', 8.8);
        g.drawLines(0, 0, full, color, 5.2);
        // Silver-white magnetic tips at bottom ends
        g.drawLine(cx - r * 0.58, cy + r * 0.28, cx - r * 0.58, cy + r * 0.56, '#FFFFFF', 4.6);
        g.drawLine(cx + r * 0.58, cy + r * 0.28, cx + r * 0.58, cy + r * 0.56, '#FFFFFF', 4.6);
        // Little golden spark wave between poles
        g.drawLines(
            0,
            0,
            [
                cx - r * 0.3, cy + r * 0.44,
                cx - r * 0.1, cy + r * 0.28,
                cx + r * 0.1, cy + r * 0.54,
                cx + r * 0.3, cy + r * 0.38,
            ],
            '#FEF08A',
            2.1
        );
    }

    /** Tilted pink-and-white cartoon eraser block. */
    public static drawEraser(g: Laya.Graphics, cx: number, cy: number, r: number): void {
        if (UiIconAtlas.draw(g, 'eraser', cx, cy, r * 2.2)) return;
        const pink = [
            cx - r * 0.72, cy + r * 0.12,
            cx - r * 0.06, cy - r * 0.62,
            cx + r * 0.46, cy - r * 0.14,
            cx - r * 0.2, cy + r * 0.6,
        ];
        const white = [
            cx - r * 0.2, cy + r * 0.6,
            cx + r * 0.46, cy - r * 0.14,
            cx + r * 0.78, cy + r * 0.16,
            cx + r * 0.12, cy + r * 0.78,
        ];
        g.drawPoly(0, 0, pink, '#FB7185', '#18181B', 2.2);
        g.drawPoly(0, 0, white, '#F8FAFC', '#18181B', 2.2);
        g.drawLine(cx - r * 0.78, cy + r * 0.74, cx + r * 0.68, cy + r * 0.74, '#94A3B8', 2.5);
    }

    /** Mini wormhole portal icon for level badges & hints. */
    public static drawPortalIcon(g: Laya.Graphics, cx: number, cy: number, r: number, color = '#A855F7'): void {
        if (UiIconAtlas.draw(g, 'portal', cx, cy, r * 2.2)) return;
        g.drawCircle(cx, cy, r * 0.78, '#1E1B4B', '#18181B', 2);
        g.drawCircle(cx, cy, r * 0.52, color, '#FFFFFF', 1.6);
        g.drawCircle(cx, cy, r * 0.22, '#FFFFFF');
    }

    /** Crisp gold coin / chip emblem replacing "芯片/金币" text. */
    public static drawCoin(g: Laya.Graphics, cx: number, cy: number, r: number, fill = '#FACC15', rim = '#92400E'): void {
        if (UiIconAtlas.draw(g, 'coin', cx, cy, r * 2.2)) return;
        g.drawCircle(cx, cy, r * 0.88, fill, rim, Math.max(1.5, r * 0.16));
        g.drawCircle(cx, cy, r * 0.56, undefined, '#FEF08A', Math.max(1.1, r * 0.12));
        g.drawPoly(cx, cy, [0, -r * 0.34, r * 0.26, 0, 0, r * 0.34, -r * 0.26, 0], '#FEF9C3');
    }

    /** Minimalist clock icon replacing "用时/倒计时" text. */
    public static drawClock(g: Laya.Graphics, cx: number, cy: number, r: number, color = '#E2E8F0'): void {
        if (UiIconAtlas.draw(g, 'clock', cx, cy, r * 2.2)) return;
        g.drawCircle(cx, cy, r * 0.84, undefined, color, Math.max(1.8, r * 0.18));
        g.drawLine(cx, cy, cx, cy - r * 0.48, color, Math.max(1.8, r * 0.18));
        g.drawLine(cx, cy, cx + r * 0.36, cy + r * 0.18, color, Math.max(1.8, r * 0.18));
        g.drawCircle(cx, cy, Math.max(1.3, r * 0.12), color);
    }

    /** Clean bullseye target icon replacing "击杀/红靶" text. */
    public static drawTarget(g: Laya.Graphics, cx: number, cy: number, r: number, color = '#F87171'): void {
        if (UiIconAtlas.draw(g, 'target', cx, cy, r * 2.2)) return;
        g.drawCircle(cx, cy, r * 0.82, undefined, color, Math.max(1.8, r * 0.18));
        g.drawCircle(cx, cy, r * 0.36, color);
    }

    /** Crisp stage / room progress flag icon replacing "肉鸽/街区" text. */
    public static drawFlag(g: Laya.Graphics, cx: number, cy: number, r: number, color = '#38BDF8'): void {
        if (UiIconAtlas.draw(g, 'flag', cx, cy, r * 2.2)) return;
        const px = cx - r * 0.44;
        g.drawLine(px, cy - r * 0.82, px, cy + r * 0.82, '#E2E8F0', Math.max(2.0, r * 0.2));
        g.drawPoly(0, 0, [px + 1, cy - r * 0.78, cx + r * 0.76, cy - r * 0.38, px + 1, cy + r * 0.08], color);
    }

    /** Clean Armory / Upgrade wrench icon for the toggleable upgrade drawer button. */
    public static drawWrench(g: Laya.Graphics, cx: number, cy: number, r: number, color = '#FACC15'): void {
        if (UiIconAtlas.draw(g, 'wrench', cx, cy, r * 2.2)) return;
        const lw = Math.max(2.6, r * 0.32);
        g.drawLine(cx - r * 0.56, cy + r * 0.56, cx + r * 0.32, cy - r * 0.32, color, lw);
        g.drawCircle(cx + r * 0.42, cy - r * 0.42, r * 0.38, undefined, color, Math.max(2.0, r * 0.2));
        g.drawCircle(cx - r * 0.56, cy + r * 0.56, r * 0.18, color);
        g.drawLine(cx + r * 0.42, cy - r * 0.42, cx + r * 0.76, cy - r * 0.76, '#0F172A', Math.max(2.2, r * 0.24));
    }

    /** Crisp Home / Safehouse icon replacing "回基地" text. */
    public static drawHome(g: Laya.Graphics, cx: number, cy: number, r: number, color = '#F8FAFC'): void {
        if (UiIconAtlas.draw(g, 'home', cx, cy, r * 2.2)) return;
        const roof = [cx - r * 0.84, cy - r * 0.05, cx, cy - r * 0.82, cx + r * 0.84, cy - r * 0.05];
        g.drawLines(0, 0, roof, color, Math.max(2.2, r * 0.22));
        g.drawPath(
            cx - r * 0.54,
            cy - r * 0.04,
            roundRectPath(r * 1.08, r * 0.82, 2.5),
            { fillStyle: color }
        );
        g.drawPath(cx - r * 0.18, cy + r * 0.24, roundRectPath(r * 0.36, r * 0.54, 1.5), { fillStyle: '#0F172A' });
    }

    /** Sharp kinetic lightning bolt icon replacing "风格/连击/速度" text. */
    public static drawBolt(g: Laya.Graphics, cx: number, cy: number, r: number, color = '#FACC15'): void {
        if (UiIconAtlas.draw(g, 'bolt', cx, cy, r * 2.2)) return;
        g.drawPoly(
            cx,
            cy,
            [
                r * 0.18, -r * 0.92,
                -r * 0.54, r * 0.06,
                r * 0.05, r * 0.06,
                -r * 0.2, r * 0.92,
                r * 0.56, -r * 0.08,
                -r * 0.04, -r * 0.08,
            ],
            color
        );
    }

    /** Clean grapple hook emblem replacing "钩索" text. */
    public static drawGrappleHook(g: Laya.Graphics, cx: number, cy: number, r: number, color = '#38BDF8'): void {
        if (UiIconAtlas.draw(g, 'grapple', cx, cy, r * 2.25)) return;
        g.drawPoly(cx, cy, [0, -r * 0.92, r * 0.72, r * 0.14, 0, -r * 0.16, -r * 0.72, r * 0.14], color);
        g.drawLine(cx, cy - r * 0.1, cx, cy + r * 0.86, color, Math.max(2.2, r * 0.24));
        g.drawCircle(cx, cy - r * 0.18, Math.max(2.2, r * 0.22), '#FFFFFF');
    }

    /** Minimalist hourglass icon replacing "滞空慢动作" text. */
    public static drawHourglass(g: Laya.Graphics, cx: number, cy: number, r: number, color = '#7DD3FC'): void {
        if (UiIconAtlas.draw(g, 'hourglass', cx, cy, r * 2.2)) return;
        const lw = Math.max(1.8, r * 0.18);
        g.drawLine(cx - r * 0.58, cy - r * 0.78, cx + r * 0.58, cy - r * 0.78, color, lw);
        g.drawLine(cx - r * 0.58, cy + r * 0.78, cx + r * 0.58, cy + r * 0.78, color, lw);
        g.drawPoly(0, 0, [cx - r * 0.48, cy - r * 0.72, cx + r * 0.48, cy - r * 0.72, cx, cy], color);
        g.drawPoly(0, 0, [cx, cy, cx + r * 0.48, cy + r * 0.72, cx - r * 0.48, cy + r * 0.72], undefined, color, lw);
    }

    /** Crisp warning triangle icon replacing "误伤/风险" text. */
    public static drawWarningTri(g: Laya.Graphics, cx: number, cy: number, r: number, color = '#F59E0B'): void {
        if (UiIconAtlas.draw(g, 'warning', cx, cy, r * 2.2)) return;
        g.drawPoly(0, 0, [cx, cy - r * 0.85, cx + r * 0.86, cy + r * 0.72, cx - r * 0.86, cy + r * 0.72], undefined, color, Math.max(1.9, r * 0.18));
        g.drawLine(cx, cy - r * 0.3, cx, cy + r * 0.22, color, Math.max(1.9, r * 0.18));
        g.drawCircle(cx, cy + r * 0.46, Math.max(1.4, r * 0.13), color);
    }

    /** Rotating 3-blade ceiling fan icon for Mosquito Slap wind-lane mechanic. */
    public static drawFan(g: Laya.Graphics, cx: number, cy: number, r: number, rotRad: number, active: boolean): void {
        if (UiIconAtlas.draw(g, 'fan', cx, cy, r * 2.25, active ? 1 : 0.62, rotRad)) return;
        const col = active ? '#67E8F9' : '#94A3B8';
        for (let i = 0; i < 3; i++) {
            const a = rotRad + (i * Math.PI * 2) / 3;
            const bx = cx + Math.cos(a) * r * 0.78;
            const by = cy + Math.sin(a) * r * 0.78;
            const nx = -Math.sin(a) * r * 0.28;
            const ny = Math.cos(a) * r * 0.28;
            g.drawPoly(0, 0, [cx, cy, bx + nx, by + ny, bx - nx, by - ny], col, '#0F172A', 1.1);
        }
        g.drawCircle(cx, cy, r * 0.24, active ? '#FEF08A' : '#CBD5E1', '#0F172A', 1.2);
    }

    /** Flowing pastel wind gust streaks icon for Rainbow Orbit wind zones. */
    public static drawWind(g: Laya.Graphics, cx: number, cy: number, r: number, color = '#38BDF8'): void {
        if (UiIconAtlas.draw(g, 'wind', cx, cy, r * 2.2)) return;
        const lw = Math.max(2, r * 0.22);
        g.drawLine(cx - r * 0.75, cy - r * 0.36, cx + r * 0.42, cy - r * 0.36, color, lw);
        g.drawLine(cx - r * 0.85, cy, cx + r * 0.75, cy, color, lw);
        g.drawLine(cx - r * 0.45, cy + r * 0.38, cx + r * 0.55, cy + r * 0.38, color, lw);
    }

    /** Prismatic diamond switch icon for Rainbow Orbit laser gate switches. */
    public static drawDiamondSwitch(g: Laya.Graphics, cx: number, cy: number, r: number, active: boolean): void {
        if (UiIconAtlas.draw(g, 'diamond_switch', cx, cy, r * 2.2, active ? 1 : 0.72)) return;
        const col = active ? '#4ADE80' : '#F59E0B';
        g.drawPoly(cx, cy, [0, -r * 0.9, r * 0.75, 0, 0, r * 0.9, -r * 0.75, 0], col, '#2E265B', 1.8);
        g.drawPoly(cx, cy, [0, -r * 0.42, r * 0.35, 0, 0, r * 0.42, -r * 0.35, 0], '#FFFFFF');
    }
}
