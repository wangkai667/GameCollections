/**
 * 《块块滑出去：Brick Out》 — Commercial Flagship 2.5D LEGO-Stud & Cozy Sunlit UI Renderer (v2.9).
 * Strictly implements top-tier mobile puzzle UI patterns (Royal Match / Clash Royale / Color Block Jam / Brawl Stars):
 * 1. Plump 3D Sculpted Cushion Cards, 3D Molded Dialog Shells & Sunken Enamel Slots (ZERO single-line wireframe boxes!)
 * 2. Floating 3D Winged Swallowtail Royal Ribbon Crown Banners & 3D Gold-Rimmed Heraldic Shield Moves Counter
 * 3. Strict Single-CTA Hierarchy (Plump 3D Emerald CTA with specular jelly bean & sheen vs tactile Slate-Sapphire secondary)
 * 4. <= 12% Gameplay HUD Screen Budget + WeChat Top-Right Capsule Safe Zone + Bottom-Left Portal Back Safe Alcove
 * 5. 3D Squircle Toy Booster Pedestals with Overlapping Circular Count Bubbles + Integrated 3D Bottom Tab Bar
 * 6. Zero-GC Sub-Pixel Exact UV Shredder Gate Clipping + Twin Stud-Aligned Laser Wakes + 3D Cubelet Confetti Spray
 */

import { VfxDraw } from '../framework/mvp/VfxDraw';
import { BrickOutArtCache, ParticleSpriteKind, resolveBrickFontFor, UiIconKind } from './BrickOutArtCache';
import {
    BOOSTER_CATALOG,
    BoosterKind,
    BRICK_COLORS,
    BRICK_FEEL,
    BRICK_PALETTE,
    BRICK_RULES,
    BrickColor,
    BrickDir,
    computeDailyPercentile,
    DESIGN_H,
    DESIGN_W,
    DIFFICULTY_META,
    DIR_VECTORS,
    GateSide,
    getProceduralChapterTitle,
    GridCoord,
    LAYOUT,
} from './BrickOutConfig';
import {
    BRICK_FINISHES,
    BrickFinishId,
    CODEX_ENTRIES,
    CODEX_MILESTONES,
    DAILY_ALL_QUEST_BONUS_COINS,
    DAILY_FREE_GIFT_COINS,
    DailyQuestId,
    getTodayDateKey,
    getUnlockedCodexCount,
    hasAnyClaimableMetaReward,
    WORKSHOP_THEME_MAP,
    WORKSHOP_THEMES,
    WorkshopThemeId,
    WorkshopThemeSpec,
} from './BrickOutMeta';
import { BoardLayoutMetrics, BrickOutModel, LiveBrick } from './BrickOutModel';

export type BrickOverlayModal = 'none' | 'workshop' | 'codex' | 'quests';
export type WorkshopTab = 'themes' | 'finishes';

export interface BrickHitRegion {
    id: string;
    x: number;
    y: number;
    w: number;
    h: number;
    onClick: () => void;
}

export interface BrickParticle {
    active: boolean;
    x: number;
    y: number;
    vx: number;
    vy: number;
    size: number;
    endScale: number;
    color: string;
    t: number;
    dur: number;
    gravity: number;
    drag: number;
    angle: number;
    spin: number;
    phase: number;
    kind: ParticleSpriteKind;
    additive: boolean;
}

export interface BrickFloatText {
    active: boolean;
    x: number;
    y: number;
    text: string;
    color: string;
    size: number;
    t: number;
    dur: number;
}

export interface GateFlareVfx {
    active: boolean;
    side: GateSide;
    cellIndex: number;
    color: BrickColor;
    t: number;
    dur: number;
}

export interface FlyingKeyVfx {
    active: boolean;
    sx: number;
    sy: number;
    tx: number;
    ty: number;
    t: number;
    dur: number;
}

export interface FlyingCoinVfx {
    active: boolean;
    sx: number;
    sy: number;
    cx: number;
    cy: number;
    tx: number;
    ty: number;
    delay: number;
    t: number;
    dur: number;
}

/** 3D Tumbling Plastic LEGO Cubelet ejected outward from the Color Shredder Gate! */
export interface ShredCubeVfx {
    active: boolean;
    x: number;
    y: number;
    vx: number;
    vy: number;
    size: number;
    angle: number;
    spin: number;
    faceHex: string;
    darkHex: string;
    lightHex: string;
    t: number;
    dur: number;
}

/** Persistent Stud-Aligned Twin Neon Comet Laser Beam across the dark baseplate! */
export interface LaserWakeVfx {
    active: boolean;
    color: BrickColor;
    dir: BrickDir;
    originCells: GridCoord[];
    gateIndices: number[];
    t: number;
    dur: number;
}

/** Twinkling micro-stardust glittering in the swept wake corridor! */
export interface WakeSparkVfx {
    active: boolean;
    x: number;
    y: number;
    vx: number;
    vy: number;
    size: number;
    color: string;
    phase: number;
    t: number;
    dur: number;
}

/** Bouncy Non-Blocking 3D Arcade Combo / Speed-Chain Pop Stamp (zero full-width horizontal banner!) */
export interface ComboStampVfx {
    active: boolean;
    x: number;
    y: number;
    text: string;
    subText: string;
    fillTop: string;
    fillBot: string;
    strokeHex: string;
    scaleMul: number;
    t: number;
    dur: number;
}

export interface BrickUiJuice {
    modalAnimT: number;
    displayCoins: number;
    coinPopT: number;
    movesPopT: number;
    trailFlowPct: number;
    comboBannerLabel: string;
    comboBannerColor: string;
    comboBannerT: number;
    comboBadgePopT: number;
    boardRimFlashT: number;
    boardRimColor: string;
    speedLinesT: number;
    speedLinesColor: string;
}

export interface BrickRenderContext {
    model: BrickOutModel;
    interpAlpha: number;
    isSteamPremium: boolean;
    qualityTier: 'high' | 'medium' | 'low';
    richVfxEnabled: boolean;
    activeModal: BrickOverlayModal;
    workshopTab: WorkshopTab;
    codexPage: number;
    time: number;
    safeTop: number;
    safeBottom: number;
    pressedId: string | null;
    uiJuice: BrickUiJuice;
    toastText: string;
    toastTimer: number;
    victoryRevealSec: number;
    particles: readonly BrickParticle[];
    floatTexts: readonly BrickFloatText[];
    gateFlares: readonly GateFlareVfx[];
    flyingKeys: readonly FlyingKeyVfx[];
    flyingCoins: readonly FlyingCoinVfx[];
    shredCubes: readonly ShredCubeVfx[];
    laserWakes: readonly LaserWakeVfx[];
    wakeSparks: readonly WakeSparkVfx[];
    comboStamps: readonly ComboStampVfx[];
    registerHit: (id: string, x: number, y: number, w: number, h: number, onClick: () => void) => void;
    onStartCampaign: (headstart: boolean) => void;
    onStartDaily: () => void;
    onOpenModal: (modal: BrickOverlayModal) => void;
    onSetWorkshopTab: (tab: WorkshopTab) => void;
    onSetCodexPage: (page: number) => void;
    onSelectTheme: (id: WorkshopThemeId) => void;
    onSelectFinish: (id: BrickFinishId) => void;
    onClaimCodexMilestone: (id: string) => void;
    onClaimDailyQuest: (id: DailyQuestId) => void;
    onClaimDailyAllBonus: () => void;
    onClaimDailyGift: () => void;
    onTogglePause: () => void;
    onUndoMove: () => void;
    onUseBooster: (kind: BoosterKind) => void;
    onToggleMute: () => void;
    onToggleBgm: () => void;
    onToggleHaptics: () => void;
    onCycleQuality: () => void;
    onRestartLevel: () => void;
    onReturnTitle: () => void;
    onNextLevel: () => void;
    onConfirmRevive: () => void;
    onDeclineRevive: () => void;
    onClaimDoubleCoins: () => void;
}

type ButtonVariant = 'primary' | 'amber' | 'accent' | 'ghost' | 'danger';

interface UiChromeTokens {
    modalTop: string;
    modalBot: string;
    cardTop: string;
    cardBot: string;
    cardLip: string;
    cardContour: string;
    subRimTop: string;
    subRimBot: string;
    wellBg: string;
    wellBot: string;
    wellBounce: string;
    pillBg: string;
    dockTop: string;
    dockBot: string;
    ghostTop: string;
    ghostMid: string;
    ghostBot: string;
    ghostLip: string;
    ghostBorder: string;
    ghostText: string;
    subText: string;
    mutedText: string;
    goldRim: string;
    goldBright: string;
    textStroke: string;
    textExtrude: string;
    hairline: string;
}

function resolveUiChrome(theme: WorkshopThemeSpec): UiChromeTokens {
    if (theme.id === 'lego_midnight') {
        return {
            modalTop: '#3688F5',
            modalBot: '#1B54C4',
            cardTop: '#266CE0',
            cardBot: '#1748AD',
            cardLip: '#0C286E',
            cardContour: '#071A4D',
            subRimTop: '#C9EBFF',
            subRimBot: '#54A6FA',
            wellBg: '#122E6E',
            wellBot: '#1B4296',
            wellBounce: 'rgba(176, 224, 255, 0.42)',
            pillBg: '#112B66',
            dockTop: '#2458C4',
            dockBot: '#143382',
            ghostTop: '#89A4CC',
            ghostMid: '#6883AD',
            ghostBot: '#4E668F',
            ghostLip: '#2F4266',
            ghostBorder: 'rgba(214, 236, 255, 0.55)',
            ghostText: '#FFFFFF',
            subText: '#E8F4FF',
            mutedText: '#A8C8F0',
            goldRim: '#FFB824',
            goldBright: '#FFF5B8',
            textStroke: '#0A1E56',
            textExtrude: '#061238',
            hairline: 'rgba(255, 255, 255, 0.28)',
        };
    }
    if (theme.id === 'obsidian_star') {
        return {
            modalTop: '#32436B',
            modalBot: '#1F2B47',
            cardTop: '#3B4F7D',
            cardBot: '#263459',
            cardLip: '#151E36',
            cardContour: '#0F1629',
            subRimTop: '#C4D4F5',
            subRimBot: '#6B82B3',
            wellBg: '#1D2847',
            wellBot: '#2B3A63',
            wellBounce: 'rgba(196, 214, 248, 0.30)',
            pillBg: '#1D2845',
            dockTop: '#2E3E66',
            dockBot: '#1A243D',
            ghostTop: '#475A85',
            ghostMid: '#37476B',
            ghostBot: '#283552',
            ghostLip: '#172033',
            ghostBorder: 'rgba(216, 228, 255, 0.36)',
            ghostText: '#F2F6FF',
            subText: '#DCE6FA',
            mutedText: '#9EB0D4',
            goldRim: '#D6A860',
            goldBright: '#FFF2D6',
            textStroke: '#17203B',
            textExtrude: '#0E1529',
            hairline: 'rgba(255, 240, 208, 0.24)',
        };
    }
    if (theme.id === 'emerald_atelier') {
        return {
            modalTop: '#31594B',
            modalBot: '#1E3B31',
            cardTop: '#396958',
            cardBot: '#24473B',
            cardLip: '#142B23',
            cardContour: '#0E201A',
            subRimTop: '#B5E8D5',
            subRimBot: '#4F8773',
            wellBg: '#1C382E',
            wellBot: '#294F41',
            wellBounce: 'rgba(182, 238, 218, 0.32)',
            pillBg: '#1B362C',
            dockTop: '#2B5244',
            dockBot: '#183027',
            ghostTop: '#3D6959',
            ghostMid: '#2E5245',
            ghostBot: '#213D33',
            ghostLip: '#13261F',
            ghostBorder: 'rgba(232, 206, 148, 0.44)',
            ghostText: '#EFFAF5',
            subText: '#D6F0E6',
            mutedText: '#99BFAF',
            goldRim: theme.brassAccent,
            goldBright: theme.brassLight,
            textStroke: '#143025',
            textExtrude: '#0C2018',
            hairline: 'rgba(252, 238, 202, 0.24)',
        };
    }
    if (theme.id === 'sakura_hinoki') {
        return {
            modalTop: '#754857',
            modalBot: '#4D2C37',
            cardTop: '#875465',
            cardBot: '#5E3643',
            cardLip: '#361B24',
            cardContour: '#261118',
            subRimTop: '#FAD2DE',
            subRimBot: '#AD7184',
            wellBg: '#42252F',
            wellBot: '#593440',
            wellBounce: 'rgba(255, 224, 234, 0.32)',
            pillBg: '#3D222B',
            dockTop: '#663D4B',
            dockBot: '#3D222B',
            ghostTop: '#7D4E5E',
            ghostMid: '#633C49',
            ghostBot: '#4A2B36',
            ghostLip: '#2E1820',
            ghostBorder: 'rgba(252, 212, 224, 0.45)',
            ghostText: '#FFF2F6',
            subText: '#FAE0E8',
            mutedText: '#D4B0BC',
            goldRim: '#E6AE95',
            goldBright: '#FFF0E6',
            textStroke: '#421C29',
            textExtrude: '#2B1019',
            hairline: 'rgba(255, 236, 226, 0.26)',
        };
    }
    // Default Cozy Sunlit Honey-Wood & Warm Latte Chrome (`lego_midnight`, `walnut_brass`, `nordic_oak`)!
    return {
        modalTop: theme.panelTop,
        modalBot: theme.panelBot,
        cardTop: '#785642',
        cardBot: '#573B2B',
        cardLip: '#362217',
        cardContour: '#26160E',
        subRimTop: '#F5D8B3',
        subRimBot: '#B3875D',
        wellBg: '#402B1F',
        wellBot: '#54392A',
        wellBounce: 'rgba(255, 234, 200, 0.34)',
        pillBg: '#3D281D',
        dockTop: '#664736',
        dockBot: '#422C20',
        ghostTop: '#735849',
        ghostMid: '#594236',
        ghostBot: '#423027',
        ghostLip: '#2B1E17',
        ghostBorder: 'rgba(246, 216, 174, 0.44)',
        ghostText: '#FAF0E4',
        subText: '#F2E0CC',
        mutedText: '#C9B199',
        goldRim: theme.brassAccent,
        goldBright: theme.brassLight,
        textStroke: '#402210',
        textExtrude: '#291408',
        hairline: 'rgba(255, 240, 212, 0.26)',
    };
}

function roundRectPath(w: number, h: number, r: number): unknown[][] {
    const rr = Math.min(r, w * 0.5, h * 0.5);
    return [
        ['moveTo', rr, 0],
        ['lineTo', w - rr, 0],
        ['arcTo', w, 0, w, rr, rr],
        ['lineTo', w, h - rr],
        ['arcTo', w, h, w - rr, h, rr],
        ['lineTo', rr, h],
        ['arcTo', 0, h, 0, h - rr, rr],
        ['lineTo', 0, rr],
        ['arcTo', 0, 0, rr, 0, rr],
        ['closePath'],
    ];
}

function easeOutBack(t: number): number {
    const x = Math.max(0, Math.min(1, t));
    const c1 = 1.32;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

export class BrickOutRenderer {
    public readonly art = new BrickOutArtCache();

    /** Pre-allocated Zero-GC Laya.Texture pool for sub-pixel exact UV Shredder Gate clipping! */
    private readonly _clippedTexPool: Laya.Texture[] = [];
    private _clippedTexCursor = 0;

    /** Pre-allocated Zero-GC Laya.Matrix pool for rotated GPU sprite particles (zero per-frame alloc!) */
    private readonly _mtxPool: Laya.Matrix[] = [];
    private _mtxCursor = 0;

    private _acquireMatrix(): Laya.Matrix {
        let m = this._mtxPool[this._mtxCursor];
        if (!m) {
            m = new Laya.Matrix();
            this._mtxPool[this._mtxCursor] = m;
        }
        this._mtxCursor++;
        return m;
    }

    public warmup(themeId: WorkshopThemeId): void {
        this.art.enqueueWarmup(themeId);
    }

    public stepWarmup(): void {
        this.art.stepWarmup();
    }

    public invalidateFonts(): void {
        this.art.invalidateFonts();
    }

    public render(g: Laya.Graphics, ctx: BrickRenderContext): void {
        g.clear();
        this._clippedTexCursor = 0;
        this._mtxCursor = 0;
        VfxDraw.ensureLayaTextMetricsFix();

        const { model, time } = ctx;
        const theme = WORKSHOP_THEME_MAP[model.profile.equippedTheme] ?? WORKSHOP_THEME_MAP.lego_midnight;
        const chrome = resolveUiChrome(theme);

        // 1. Royal Stage Backdrop
        const bgTex = this.art.getBackdrop(theme.id);
        if (bgTex) {
            g.drawTexture(bgTex, 0, 0, DESIGN_W, DESIGN_H);
        } else {
            g.drawRect(0, 0, DESIGN_W, DESIGN_H, theme.backdropTop);
        }

        if (model.phase === 'title') {
            this._renderTitleLobby(g, ctx, theme, chrome);
        } else {
            this._renderGameplayScene(g, ctx, theme, chrome);
        }

        // Modal Scrim & Spring-Animated Overlays
        const showModal =
            ctx.activeModal !== 'none' ||
            model.phase === 'paused' ||
            model.phase === 'revive' ||
            model.phase === 'deadlock' ||
            model.phase === 'victory' ||
            model.phase === 'fail';

        if (showModal) {
            const scrimA = 0.60 * Math.min(1, ctx.uiJuice.modalAnimT * 2.5);
            VfxDraw.withAlpha(g, scrimA, () => {
                g.drawRect(0, 0, DESIGN_W, DESIGN_H, '#1F120A');
            });

            if (ctx.activeModal === 'none' && model.phase === 'victory' && ctx.qualityTier !== 'low') {
                this._drawVictoryCelebrationSparks(g, time);
            }

            const scale = easeOutBack(ctx.uiJuice.modalAnimT);
            g.save();
            g.scale(scale, scale, DESIGN_W * 0.5, DESIGN_H * 0.5);

            if (ctx.activeModal === 'workshop') {
                this._renderWorkshopModal(g, ctx, theme, chrome);
            } else if (ctx.activeModal === 'codex') {
                this._renderCodexModal(g, ctx, theme, chrome);
            } else if (ctx.activeModal === 'quests') {
                this._renderQuestsModal(g, ctx, theme, chrome);
            } else if (model.phase === 'paused') {
                this._renderPauseModal(g, ctx, theme, chrome);
            } else if (model.phase === 'revive' || model.phase === 'deadlock') {
                this._renderReviveModal(g, ctx, theme, chrome);
            } else if (model.phase === 'victory') {
                this._renderVictoryModal(g, ctx, theme, chrome);
            } else if (model.phase === 'fail') {
                this._renderFailModal(g, ctx, theme, chrome);
            }
            g.restore();
        }
    }

    /**
     * Dedicated GPU WebGL Additive Shader Particle Pass (`blendMode = "lighter"` -> GL_SRC_ALPHA, GL_ONE!).
     * Renders velocity-aligned plasma streaks, 4-point diamond star flares, smooth Gaussian radial blooms,
     * and white-hot shredder mouth glows in a single hardware-blended WebGL layer — ZERO 2D circle rings!
     */
    public renderAdditiveVfx(gAdd: Laya.Graphics, ctx: BrickRenderContext): void {
        gAdd.clear();
        const { model, time } = ctx;
        const glowTex = this.art.getParticleSprite('glow');
        const sparkTex = this.art.getParticleSprite('spark');
        const streakTex = this.art.getParticleSprite('streak');
        const shardTex = this.art.getParticleSprite('shard');
        const puffTex = this.art.getParticleSprite('puff');

        // 1. Hardware Additive Particle System (`streak`, `spark`, `glow`, `shard`)
        for (let i = 0; i < ctx.particles.length; i++) {
            const p = ctx.particles[i];
            if (!p.active || !p.additive) continue;
            const u = Math.max(0, Math.min(1, p.t / p.dur));
            const fade = u < 0.12 ? u / 0.12 : Math.pow(1 - (u - 0.12) / 0.88, 1.45);
            if (fade <= 0.02) continue;

            const scale = 1 + (p.endScale - 1) * u;
            const sz = Math.max(3, p.size * scale);

            if (p.kind === 'streak' && streakTex) {
                const spd = Math.hypot(p.vx, p.vy);
                const rot = spd > 10 ? Math.atan2(p.vy, p.vx) : p.angle;
                const w = Math.max(sz * 2.2, Math.min(sz * 5.2, sz * (2.0 + spd * 0.0045)));
                const h = sz * 1.15;
                const mat = this._acquireMatrix();
                mat.identity();
                mat.translate(-w * 0.68, -h * 0.5);
                mat.rotate(rot);
                mat.translate(p.x, p.y);
                gAdd.drawTexture(streakTex, 0, 0, w, h, mat, Math.min(1, fade * 0.95), p.color);
            } else if (p.kind === 'spark' && sparkTex) {
                const twinkle = 0.65 + 0.35 * Math.sin(time * 26 + p.phase);
                const w = sz * 2.6;
                const mat = this._acquireMatrix();
                mat.identity();
                mat.translate(-w * 0.5, -w * 0.5);
                mat.rotate(p.angle);
                mat.translate(p.x, p.y);
                gAdd.drawTexture(sparkTex, 0, 0, w, w, mat, Math.min(1, fade * twinkle), p.color);
            } else if (p.kind === 'glow' && glowTex) {
                const w = sz * 2.4;
                gAdd.drawTexture(glowTex, p.x - w * 0.5, p.y - w * 0.5, w, w, null, Math.min(0.88, fade * 0.72), p.color);
            } else if (p.kind === 'shard' && shardTex) {
                const w = sz * 1.9;
                const h = sz * 2.2;
                const mat = this._acquireMatrix();
                mat.identity();
                mat.translate(-w * 0.5, -h * 0.5);
                mat.rotate(p.angle);
                mat.translate(p.x, p.y);
                gAdd.drawTexture(shardTex, 0, 0, w, h, mat, Math.min(1, fade * 0.92), p.color);
            } else if (puffTex) {
                const w = sz * 2.4;
                gAdd.drawTexture(puffTex, p.x - w * 0.5, p.y - w * 0.5, w, w, null, fade * 0.55, p.color);
            }
        }

        // 2. Smooth Volumetric GPU Additive Glow at Active Shredder Gate Mouths (replaces flat circles!)
        if (model.phase === 'play' && glowTex && model.exitingBricks.length > 0) {
            const bl = model.boardLayout;
            const cs = bl.cellSize;
            for (let i = 0; i < model.exitingBricks.length; i++) {
                const eb = model.exitingBricks[i];
                if (!eb.shredActive) continue;
                const pal = BRICK_PALETTE[eb.color];
                const pulse = 0.78 + 0.22 * Math.sin(time * 48 + i);
                for (let k = 0; k < eb.shredGateIndices.length; k++) {
                    const idx = eb.shredGateIndices[k];
                    let gx = 0;
                    let gy = 0;
                    if (eb.dir === 0) {
                        gx = bl.gridLeft + (idx + 0.5) * cs;
                        gy = bl.gridTop - 8;
                    } else if (eb.dir === 2) {
                        gx = bl.gridLeft + (idx + 0.5) * cs;
                        gy = bl.gridTop + bl.gridH + 8;
                    } else if (eb.dir === 3) {
                        gx = bl.gridLeft - 8;
                        gy = bl.gridTop + (idx + 0.5) * cs;
                    } else {
                        gx = bl.gridLeft + bl.gridW + 8;
                        gy = bl.gridTop + (idx + 0.5) * cs;
                    }
                    const gw = cs * 1.65;
                    gAdd.drawTexture(glowTex, gx - gw * 0.5, gy - gw * 0.5, gw, gw, null, 0.58 * pulse, pal.gateGlow);
                    if (sparkTex) {
                        const sw = cs * 0.92 * pulse;
                        gAdd.drawTexture(sparkTex, gx - sw * 0.5, gy - sw * 0.5, sw, sw, null, 0.72, '#FFFFFF');
                    }
                }
            }
        }

        // 3. Smooth Additive Star-Bloom on Active Combo Stamps & Flying Keys (ZERO hard circles!)
        if (model.phase === 'play' && glowTex) {
            for (let i = 0; i < ctx.comboStamps.length; i++) {
                const st = ctx.comboStamps[i];
                if (!st.active) continue;
                const u = Math.max(0, Math.min(1, st.t / st.dur));
                const fadeOut = u > 0.72 ? Math.max(0, 1 - (u - 0.72) / 0.28) : 1;
                const liftY = st.y - u * 26;
                const wingS = 78 * st.scaleMul;
                // Flanking wing additive gleams so the center 3D sticker typography stays 100% razor-sharp!
                gAdd.drawTexture(glowTex, st.x - 94 - wingS * 0.5, liftY - wingS * 0.5, wingS, wingS, null, 0.26 * fadeOut, st.fillBot);
                gAdd.drawTexture(glowTex, st.x + 94 - wingS * 0.5, liftY - wingS * 0.5, wingS, wingS, null, 0.26 * fadeOut, st.fillBot);
            }
            for (let i = 0; i < ctx.flyingKeys.length; i++) {
                const fk = ctx.flyingKeys[i];
                if (!fk.active) continue;
                const p = Math.max(0, Math.min(1, fk.t / fk.dur));
                const arcLift = Math.sin(p * Math.PI) * 56;
                const kx = fk.sx + (fk.tx - fk.sx) * p;
                const ky = fk.sy + (fk.ty - fk.sy) * p - arcLift;
                gAdd.drawTexture(glowTex, kx - 40, ky - 40, 80, 80, null, 0.52, '#FFE054');
            }
        }
    }

    // =========================================================================
    // TITLE LOBBY — PROVEN #1 TOP-GROSSING IAA CASUAL LAYOUT (Royal Match / Color Block Jam / Screw Jam!)
    // Top Resource Pills + Giant 3D Logo + Left/Right Floating IAA Side Badges + Center Diorama +
    // High-Contrast Cream Chapter Chest Bar + Giant Breathing Emerald Play CTA + Edge-to-Edge Royal Bottom Dock!
    // =========================================================================

    private _renderTitleLobby(
        g: Laya.Graphics,
        ctx: BrickRenderContext,
        theme: WorkshopThemeSpec,
        chrome: UiChromeTokens
    ): void {
        const { model, time, safeTop, safeBottom } = ctx;
        const p = model.profile;
        const claims = hasAnyClaimableMetaReward(p);
        const allowHits = ctx.activeModal === 'none';

        const isWeChatRuntime =
            typeof globalThis !== 'undefined' &&
            typeof (globalThis as { wx?: { getMenuButtonBoundingClientRect?: unknown } }).wx
                ?.getMenuButtonBoundingClientRect === 'function';

        // Helper for Left/Right Floating IAA Side-Rail Glossy 3D Toy Icon Badges!
        const drawSideBadge = (
            cx: number,
            topY: number,
            hitId: string,
            icon: UiIconKind,
            label: string,
            topC: string,
            botC: string,
            lipC: string,
            rimT: string,
            rimB: string,
            contourC: string,
            opts: {
                tagText?: string;
                tagBg?: string;
                tagStroke?: string;
                showDot?: boolean;
                dimmed?: boolean;
                bobAmp?: number;
                onClick?: () => void;
            }
        ): void => {
            const boxS = 94;
            const pressed = ctx.pressedId === hitId;
            const bob = opts.bobAmp && !pressed ? Math.sin(time * 4.2) * opts.bobAmp : 0;
            const bx = cx - boxS * 0.5;
            const by = topY + bob + (pressed ? 3 : 0);

            VfxDraw.withAlpha(g, opts.dimmed ? 0.62 : 1, () => {
                const tex = this.art.get3DCushionCardTex(
                    boxS,
                    boxS,
                    26,
                    topC,
                    botC,
                    lipC,
                    rimT,
                    rimB,
                    pressed ? 2 : 7,
                    3.2,
                    true,
                    contourC
                );
                if (tex) {
                    g.drawTexture(tex, bx, by, boxS, boxS + (pressed ? 2 : 7) + 6);
                }

                const icTex = this.art.getUiIcon(icon);
                if (icTex) {
                    g.drawTexture(icTex, cx - 30, by + 7, 60, 60);
                }

                // Crisp Bold Label overlapping bottom edge of the 3D squircle (Royal Match signature!)
                this._drawDisplayText(
                    g,
                    label,
                    cx,
                    by + boxS - 1,
                    22,
                    '#FFFFFF',
                    '#FFF9DB',
                    '#0A1D54',
                    '#051036',
                    5.2,
                    3.0
                );

                // Optional top-right value pill tag (e.g. `+60`, `+2步`)
                if (opts.tagText) {
                    const tw = Math.max(58, opts.tagText.length * 14 + 20);
                    const th = 28;
                    const tx = bx + boxS - tw + 12;
                    const ty = by - 10;
                    g.drawPath(tx, ty + 2, roundRectPath(tw, th, 14), { fillStyle: '#0A1D54' });
                    g.drawPath(
                        tx,
                        ty,
                        roundRectPath(tw, th, 14),
                        { fillStyle: opts.tagBg ?? '#FFCC29' },
                        { strokeStyle: '#FFFFFF', lineWidth: 2.0 }
                    );
                    this._drawDisplayText(
                        g,
                        opts.tagText,
                        tx + tw * 0.5,
                        ty + th * 0.5,
                        16,
                        '#FFFFFF',
                        '#FFFBEB',
                        opts.tagStroke ?? '#6E3200',
                        opts.tagStroke ?? '#4A2000',
                        3.6,
                        1.6
                    );
                }

                // Classic Bouncing Crimson Notification Dot (moves cleanly to top-left when tagText sits at top-right!)
                if (opts.showDot) {
                    const dcx = opts.tagText ? bx + 5 : bx + boxS - 4;
                    const dcy = by + 4;
                    const pulseR = 13 + Math.sin(time * 6) * 1.2;
                    g.drawCircle(dcx, dcy + 2, pulseR + 1.5, 'rgba(8, 20, 56, 0.45)');
                    g.drawCircle(dcx, dcy, pulseR, '#FF2E4D', '#FFFFFF', 2.6);
                    this._drawDisplayText(g, '!', dcx, dcy, 16, '#FFFFFF', '#FFFBEB', '#7A081A', '#4D0410', 2.4, 1.0);
                }
            });

            if (allowHits && opts.onClick) {
                ctx.registerHit(hitId, bx - 8, topY - 12, boxS + 16, boxS + 34, opts.onClick);
            }
        };

        // ---------------------------------------------------------------------
        // VERTICAL PROPORTIONAL LAYOUT (720 x 1280 — balanced & airy!)
        // ---------------------------------------------------------------------
        const railY = Math.max(28, safeTop + 14);
        const pillH = 56;
        const barH = 132;
        const barY = DESIGN_H - barH - Math.max(0, safeBottom);

        const crestY = railY + pillH + 14;
        const logoH = 170;
        const midTop = crestY + logoH + 14;
        const showH = 356;
        const journeyH = 122;
        const ctaH = 132;

        // Distribute remaining vertical space gracefully so Hero Play CTA is DEAD-CENTERED between Chapter Card & Bottom Dock!
        const dockVisualTop = barY - 22;
        const freeH = dockVisualTop - (midTop + showH + journeyH + ctaH);
        const gapShowToJourney = Math.max(22, Math.min(34, Math.round(freeH * 0.20)));
        const remForCta = Math.max(40, dockVisualTop - (midTop + showH + gapShowToJourney + journeyH + ctaH));
        const journeyY = midTop + showH + gapShowToJourney;
        const ctaY = journeyY + journeyH + Math.round(remForCta * 0.5);

        // ---------------------------------------------------------------------
        // ROW 1: COMPACT TOP RESOURCE BAR (Royal Match Style — Clear of WeChat Capsule!)
        // ---------------------------------------------------------------------
        // 1A. Coin Pill (Left: x = 28..236)
        const coinPillX = 30;
        const coinPillW = 206;
        const coinScale = 1 + ctx.uiJuice.coinPopT * 0.12;
        g.save();
        if (Math.abs(coinScale - 1) > 0.002) {
            g.scale(coinScale, coinScale, coinPillX + coinPillW * 0.5, railY + pillH * 0.5);
        }
        this._draw3DCushion(
            g,
            coinPillX,
            railY,
            coinPillW,
            pillH,
            28,
            '#183D8C',
            '#0F2966',
            '#081945',
            '#8AD0FF',
            '#3C8CEB',
            4,
            2.8,
            false
        );
        const coinTex = this.art.getCoinIcon();
        if (coinTex) {
            g.drawTexture(coinTex, coinPillX - 16, railY - 4, 64, 64);
        }
        this._drawDisplayText(
            g,
            `${Math.round(ctx.uiJuice.displayCoins)}`,
            coinPillX + coinPillW * 0.5 + 4,
            railY + pillH * 0.5,
            28,
            '#FFFFFF',
            '#FFF5C2',
            '#081B4D',
            '#041033',
            4.8,
            2.6
        );
        // Juicy Green `+` Medallion overlapping right edge of Coin Pill
        const plusCx = coinPillX + coinPillW - 4;
        const plusCy = railY + pillH * 0.5;
        g.drawCircle(plusCx, plusCy + 2.5, 20, '#074F19');
        g.drawCircle(plusCx, plusCy, 19, '#24CC47', '#FFFFFF', 2.8);
        this._drawDisplayText(g, '+', plusCx, plusCy - 1, 25, '#FFFFFF', '#E6FFEC', '#064715', '#03290B', 3.4, 1.4);
        g.restore();

        // 1B. Win-Streak Pill (`x = 264..404`)
        const streakX = 266;
        const streakW = 138;
        this._draw3DCushion(
            g,
            streakX,
            railY,
            streakW,
            pillH,
            28,
            '#183D8C',
            '#0F2966',
            '#081945',
            '#8AD0FF',
            '#3C8CEB',
            4,
            2.8,
            false
        );
        const flameTex = this.art.getUiIcon('flame');
        if (flameTex) {
            g.drawTexture(flameTex, streakX - 10, railY - 2, 58, 58);
        }
        this._drawDisplayText(
            g,
            `${p.winStreak}`,
            streakX + streakW * 0.5 + 14,
            railY + pillH * 0.5,
            28,
            '#FFFFFF',
            p.winStreak > 0 ? '#FFE054' : '#E2ECFF',
            '#081B4D',
            '#041033',
            4.8,
            2.6
        );

        // 1C. Compact Glossy Sky-Blue Round Audio Button (Clear of wx top-right capsule on WeChat!)
        const audSize = 60;
        const muteX = isWeChatRuntime ? 426 : DESIGN_W - audSize - 24;
        const audioPressed = ctx.pressedId === 'lobby_audio';
        const ay = railY - 2 + (audioPressed ? 3 : 0);
        const audTexBg = this.art.get3DCushionCardTex(
            audSize,
            audSize,
            20,
            '#54C8FF',
            '#1C7CF0',
            '#0D469E',
            '#D6F2FF',
            '#5EB8FF',
            audioPressed ? 2 : 6,
            2.8,
            true,
            '#082259'
        );
        if (audTexBg) {
            g.drawTexture(audTexBg, muteX, ay, audSize, audSize + (audioPressed ? 2 : 6) + 6);
        }
        const audioTex = this.art.getUiIcon(p.muted ? 'audio_off' : 'audio_on');
        if (audioTex) {
            VfxDraw.withAlpha(g, p.muted ? 0.65 : 1, () => {
                g.drawTexture(audioTex, muteX + 10, ay + 10, 40, 40);
            });
        }
        if (allowHits) {
            ctx.registerHit('lobby_audio', muteX - 8, railY - 8, audSize + 16, audSize + 18, () => {
                if (!p.muted && p.bgmEnabled) ctx.onToggleBgm();
                else if (!p.muted && !p.bgmEnabled) ctx.onToggleMute();
                else {
                    ctx.onToggleMute();
                    if (!p.bgmEnabled) ctx.onToggleBgm();
                }
            });
        }

        // ---------------------------------------------------------------------
        // ROW 2: GIANT 3D CANDY-TOY HERO GAME LOGO (`块块滑出去`)
        // ---------------------------------------------------------------------
        const logoTex = this.art.getHeroLogo();
        if (logoTex) {
            g.drawTexture(logoTex, (DESIGN_W - 650) * 0.5, crestY, 650, logoH);
        } else {
            this._drawDisplayText(g, '块块滑出去', DESIGN_W * 0.5, crestY + 84, 78, '#FFFFFF', '#FFB800', '#0D266B', '#061440', 10, 6);
        }

        // ---------------------------------------------------------------------
        // ROW 3: CENTER 3D DIORAMA BOARD + LEFT & RIGHT FLOATING IAA SIDE-RAIL BADGES!
        // ---------------------------------------------------------------------
        const showW = 436;
        const showX = Math.round((DESIGN_W - showW) * 0.5); // Exact 142..578!
        this._drawLobbyShowcaseBoard(g, showX, midTop, showW, showH, theme, chrome, time);

        const leftRailCx = 68;
        const rightRailCx = DESIGN_W - 68;
        const sideRow1Y = midTop + 26;
        const sideRow2Y = midTop + 194;

        // Left Rail 1: Daily Challenge (`每日挑战`)
        const dailyBest = p.dailyBestByDate[getTodayDateKey()] ?? 0;
        drawSideBadge(
            leftRailCx,
            sideRow1Y,
            'btn_daily',
            'calendar',
            '每日挑战',
            '#54C8FF',
            '#1B76EB',
            '#0C4299',
            '#D4F2FF',
            '#60B8FF',
            '#072259',
            {
                tagText: dailyBest > 0 ? '★已通' : '今日',
                tagBg: dailyBest > 0 ? '#20C742' : '#FF9F1C',
                tagStroke: dailyBest > 0 ? '#09591A' : '#7A3800',
                onClick: ctx.onStartDaily,
            }
        );

        // Left Rail 2: Daily Quests (`每日委托`)
        drawSideBadge(
            leftRailCx,
            sideRow2Y,
            'nav_quests',
            'quests',
            '每日委托',
            '#B980FF',
            '#7636E0',
            '#461799',
            '#EBD9FF',
            '#A66BFF',
            '#270A5C',
            {
                showDot: claims.quests,
                bobAmp: claims.quests ? 2.5 : 0,
                onClick: () => ctx.onOpenModal('quests'),
            }
        );

        // Right Rail 1: Daily Free Coins (`领金币`)
        const giftReady = claims.dailyGift;
        drawSideBadge(
            rightRailCx,
            sideRow1Y,
            'btn_daily_gift',
            'gift',
            giftReady ? '领金币' : '已领取',
            '#FF6B84',
            '#DE1D42',
            '#8C0A24',
            '#FFD9E0',
            '#FF7A92',
            '#520413',
            {
                tagText: giftReady ? `+${DAILY_FREE_GIFT_COINS}` : '✓',
                tagBg: giftReady ? '#FFC929' : '#64748B',
                tagStroke: giftReady ? '#783600' : '#1E293B',
                showDot: giftReady,
                dimmed: !giftReady,
                bobAmp: giftReady ? 3.2 : 0,
                onClick: giftReady ? ctx.onClaimDailyGift : undefined,
            }
        );

        // Right Rail 2: Headstart IAA Video Boost (`开局助力`, hidden on Steam Premium)
        if (!ctx.isSteamPremium) {
            drawSideBadge(
                rightRailCx,
                sideRow2Y,
                'btn_play_headstart',
                'video',
                '开局助力',
                '#FFD647',
                '#F08000',
                '#994800',
                '#FFF5C2',
                '#FFB629',
                '#5C2700',
                {
                    tagText: '+2步',
                    tagBg: '#22C944',
                    tagStroke: '#095C1B',
                    bobAmp: 2.0,
                    onClick: () => ctx.onStartCampaign(true),
                }
            );
        }

        // ---------------------------------------------------------------------
        // ROW 4: BRIGHT CREAM-WHITE CHAPTER CHEST PROGRESS BAR (High Contrast!)
        // ---------------------------------------------------------------------
        this._drawChapterJourneyRail(g, 36, journeyY, DESIGN_W - 72, journeyH, p.currentLevel, chrome, time);

        // ---------------------------------------------------------------------
        // ROW 5: GIANT HEARTBEAT-BREATHING EMERALD HERO PLAY CTA (`第 3 关`)!
        // ---------------------------------------------------------------------
        const ctaW = 496;
        const ctaX = Math.round((DESIGN_W - ctaW) * 0.5);
        const ctaPressed = ctx.pressedId === 'btn_play_main';
        const curBp = model.blueprint;
        const breathe = ctaPressed ? 1 : 1 + 0.018 * Math.sin(time * 3.0);

        g.save();
        if (Math.abs(breathe - 1) > 0.001) {
            g.scale(breathe, breathe, DESIGN_W * 0.5, ctaY + ctaH * 0.5);
        }
        this._drawCommercialButton(
            g,
            ctaX,
            ctaY,
            ctaW,
            ctaH,
            'primary',
            `第 ${p.currentLevel} 关`,
            undefined,
            ctaPressed,
            time,
            true,
            'play'
        );

        // Optional High-Difficulty Crown Tag perched cleanly on top-right of Hero CTA
        if (curBp.difficulty === 'HARD' || curBp.difficulty === 'SUPER_HARD') {
            const isSup = curBp.difficulty === 'SUPER_HARD';
            const tagW = 132;
            const tagH = 34;
            const tagX = ctaX + ctaW - tagW - 18;
            const tagY = ctaY - 16;
            this._draw3DCushion(
                g,
                tagX,
                tagY,
                tagW,
                tagH,
                17,
                isSup ? '#A855F7' : '#FF4769',
                isSup ? '#6D28D9' : '#C81034',
                isSup ? '#431291' : '#78081E',
                '#FFF5CC',
                '#FFB824',
                3,
                2.2,
                true
            );
            this._drawDisplayText(
                g,
                isSup ? '★ 宗师关' : '★ 困难关',
                tagX + tagW * 0.5,
                tagY + tagH * 0.5,
                18,
                '#FFFFFF',
                '#FFF6CC',
                '#2B0738',
                '#180321',
                3.6,
                1.6
            );
        }
        g.restore();

        if (allowHits) {
            ctx.registerHit('btn_play_main', ctaX - 8, ctaY - 6, ctaW + 16, ctaH + 18, () => ctx.onStartCampaign(false));
        }

        // ---------------------------------------------------------------------
        // ROW 6: FULL-WIDTH EDGE-TO-EDGE ROYAL BOTTOM TAB BAR (`工坊 | [主页] | 图鉴`)!
        // ---------------------------------------------------------------------
        // Full-bleed royal cobalt dock grounded to bottom edge of viewport
        g.drawRect(0, barY, DESIGN_W, DESIGN_H - barY, '#14358A');
        g.drawRect(0, barY, DESIGN_W, 46, '#2358C7');
        g.drawRect(0, barY, DESIGN_W, 5, '#80CEFF');
        g.drawRect(0, barY - 2, DESIGN_W, 2.5, '#091E54');

        const segW = DESIGN_W / 3; // Exact 240px per tab!

        // Subtle vertical separator seams
        for (const sx of [segW, segW * 2]) {
            VfxDraw.withAlpha(g, 0.35, () => {
                g.drawLine(sx, barY + 18, sx, barY + barH - 18, '#081845', 3);
                g.drawLine(sx + 2.5, barY + 18, sx + 2.5, barY + barH - 18, '#7DCBFF', 1.2);
            });
        }

        // Tab 0 (Left): Workshop (`工坊`)
        const wsPressed = ctx.pressedId === 'nav_workshop';
        const wsDot = p.coins >= 180 && p.unlockedThemes.length <= 2;
        const wsCx = segW * 0.5;
        const wsIc = this.art.getUiIcon('workshop');
        if (wsIc) {
            g.drawTexture(wsIc, wsCx - 29, barY + 16 + (wsPressed ? 3 : 0), 58, 58);
        }
        this._drawDisplayText(g, '工坊', wsCx, barY + 96 + (wsPressed ? 3 : 0), 25, '#FFFFFF', '#DCEEFF', '#081C52', '#041033', 4.4, 2.4);
        if (wsDot) {
            g.drawCircle(wsCx + 30, barY + 24, 12.5, '#FF2E4D', '#FFFFFF', 2.4);
            this._drawDisplayText(g, '!', wsCx + 30, barY + 24, 15, '#FFFFFF', '#FFFBEB', '#7A081A', '#4D0410', 2.2, 1.0);
        }
        if (allowHits) {
            ctx.registerHit('nav_workshop', 0, barY - 6, segW, barH + 10, () => ctx.onOpenModal('workshop'));
        }

        // Tab 1 (Center — ACTIVE RAISED POP-OUT HOME TAB!): `主页`
        const homeCx = DESIGN_W * 0.5;
        const activeTabW = segW - 14;
        const activeTabX = homeCx - activeTabW * 0.5;
        const activeTabY = barY - 22;
        const activeTabH = barH + 14;
        this._draw3DCushion(
            g,
            activeTabX,
            activeTabY,
            activeTabW,
            activeTabH,
            26,
            '#54C6FF',
            '#1D75EB',
            '#0C4199',
            '#FFF5C2',
            '#FFD24C',
            4,
            3.4,
            true
        );
        const homeIc = this.art.getUiIcon('home');
        if (homeIc) {
            g.drawTexture(homeIc, homeCx - 34, activeTabY + 14, 68, 68);
        }
        this._drawDisplayText(g, '主页', homeCx, activeTabY + 102, 27, '#FFFFFF', '#FFF7CC', '#092363', '#051440', 5.0, 2.8);

        // Tab 2 (Right): Codex (`图鉴`)
        const cdPressed = ctx.pressedId === 'nav_codex';
        const cdCx = segW * 2.5;
        const cdIc = this.art.getUiIcon('codex');
        if (cdIc) {
            g.drawTexture(cdIc, cdCx - 29, barY + 16 + (cdPressed ? 3 : 0), 58, 58);
        }
        this._drawDisplayText(g, '图鉴', cdCx, barY + 96 + (cdPressed ? 3 : 0), 25, '#FFFFFF', '#DCEEFF', '#081C52', '#041033', 4.4, 2.4);
        if (claims.codex) {
            g.drawCircle(cdCx + 30, barY + 24, 12.5, '#FF2E4D', '#FFFFFF', 2.4);
            this._drawDisplayText(g, '!', cdCx + 30, barY + 24, 15, '#FFFFFF', '#FFFBEB', '#7A081A', '#4D0410', 2.2, 1.0);
        }
        if (allowHits) {
            ctx.registerHit('nav_codex', segW * 2, barY - 6, segW, barH + 10, () => ctx.onOpenModal('codex'));
        }
    }

    private _drawLobbyShowcaseBoard(
        g: Laya.Graphics,
        x: number,
        y: number,
        w: number,
        h: number,
        theme: WorkshopThemeSpec,
        chrome: UiChromeTokens,
        time: number
    ): void {
        const shadowTex = this.art.getSoftShadow();
        if (shadowTex) {
            VfxDraw.withAlpha(g, 0.72, () => {
                g.drawTexture(shadowTex, x - 24, y + 18, w + 48, h + 32);
            });
        }

        // Bright Sunny Honey-Wood & Pure-Gold Rim 3D Toy Showcase Frame!
        const frameTex = this.art.get3DCushionCardTex(
            w,
            h,
            28,
            theme.boardFrameInner,
            theme.boardFrameOuter,
            '#7A4614',
            '#FFF9DB',
            '#FFCB52',
            9,
            4.2,
            false,
            '#0B235E'
        );
        if (frameTex) {
            g.drawTexture(frameTex, x, y, w, h + 15);
        }

        const padX = 22;
        const padY = 22;
        const wellX = x + padX;
        const wellY = y + padY;
        const wellW = w - padX * 2;
        const wellH = h - padY * 2;

        g.drawPath(wellX, wellY, roundRectPath(wellW, wellH, 16), { fillStyle: theme.boardWellBg }, {
            strokeStyle: 'rgba(10, 26, 74, 0.72)',
            lineWidth: 2.5,
        });

        const drawMiniGate = (gx: number, gy: number, gw: number, gh: number, col: BrickColor) => {
            const pal = BRICK_PALETTE[col];
            g.drawPath(gx, gy, roundRectPath(gw, gh, 6), { fillStyle: pal.lipDark });
            g.drawPath(gx + 1.5, gy + 1.5, roundRectPath(gw - 3, gh - 3, 4.5), { fillStyle: pal.gateGlow });
            VfxDraw.withAlpha(g, 0.45, () => {
                if (gw > gh) g.drawRect(gx + 8, gy + 2.2, gw - 16, 2.5, '#FFFFFF');
                else g.drawRect(gx + 2.2, gy + 8, 2.5, gh - 16, '#FFFFFF');
            });
        };

        // Crisp 6x4 Chunky 62px Toy Diorama Grid centered cleanly inside 436x356 frame!
        const cols = 6;
        const rows = 4;
        const cs = 60;
        const gridW = cols * cs; // 360
        const gridH = rows * cs; // 240
        const gx = Math.round(x + (w - gridW) * 0.5);
        const gy = Math.round(y + (h - gridH) * 0.5);

        // 4 Bright Color Shredder Gates centered on all 4 borders!
        drawMiniGate(gx + 60, y + 6, gridW - 120, 12, 'RED');
        drawMiniGate(gx + 60, y + h - 18, gridW - 120, 12, 'YELLOW');
        drawMiniGate(x + 6, gy + 36, 12, gridH - 72, 'GREEN');
        drawMiniGate(x + w - 18, gy + 36, 12, gridH - 72, 'BLUE');

        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const cx = gx + c * cs;
                const cy = gy + r * cs;
                g.drawPath(
                    cx + 2,
                    cy + 2,
                    roundRectPath(cs - 4, cs - 4, 8),
                    { fillStyle: (r + c) % 2 === 0 ? theme.cellEven : theme.cellOdd }
                );
                VfxDraw.withAlpha(g, 0.22, () => {
                    g.drawCircle(cx + cs * 0.5, cy + cs * 0.5, cs * 0.16, '#081433', chrome.wellBounce, 1.1);
                });
            }
        }

        const slidePulse = Math.max(0, Math.sin(time * 2.4)) * 9;
        const demoBricks: Array<{ color: BrickColor; dir: BrickDir; cells: GridCoord[]; ox: number; oy: number }> = [
            { color: 'RED', dir: 0, cells: [{ r: 0, c: 2 }, { r: 0, c: 3 }], ox: 0, oy: -slidePulse },
            {
                color: 'GREEN',
                dir: 3,
                cells: [{ r: 1, c: 0 }, { r: 1, c: 1 }, { r: 2, c: 1 }],
                ox: -slidePulse * 0.35,
                oy: 0,
            },
            {
                color: 'BLUE',
                dir: 1,
                cells: [{ r: 1, c: 4 }, { r: 1, c: 5 }, { r: 2, c: 4 }],
                ox: slidePulse * 0.35,
                oy: 0,
            },
            { color: 'YELLOW', dir: 2, cells: [{ r: 3, c: 1 }, { r: 3, c: 2 }, { r: 3, c: 3 }, { r: 3, c: 4 }], ox: 0, oy: 0 },
        ];

        const fakeLayout: BoardLayoutMetrics = {
            rows,
            cols,
            cellSize: cs,
            gridW,
            gridH,
            gridLeft: gx,
            gridTop: gy,
            frameLeft: x,
            frameTop: y,
            frameW: w,
            frameH: h,
        };

        for (const db of demoBricks) {
            this._drawPolyominoBody(g, fakeLayout, db.cells, db.color, db.dir, db.ox, db.oy, 'lego_stud', false, false);
        }

        const pillarTex = this.art.getStonePillar();
        if (pillarTex) {
            g.drawTexture(pillarTex, gx + 2 * cs + 2, gy + 1 * cs + 2, cs - 4, cs - 4);
            g.drawTexture(pillarTex, gx + 3 * cs + 2, gy + 2 * cs + 2, cs - 4, cs - 4);
        }
    }

    /** High-Contrast Warm Cream-White Royal Chapter Chest Bar (648 x 122 — Giant Legible Typography!) */
    private _drawChapterJourneyRail(
        g: Laya.Graphics,
        x: number,
        y: number,
        w: number,
        h: number,
        currentLevel: number,
        _chrome: UiChromeTokens,
        time: number
    ): void {
        const chapter = Math.floor((currentLevel - 1) / 10) + 1;
        const curPos = ((currentLevel - 1) % 10) + 1;
        const chName = getProceduralChapterTitle(chapter);
        const chLabel = `第 ${chapter} 章 · ${chName}`;

        const cardTex = this.art.get3DCushionCardTex(
            w,
            h,
            26,
            '#FFFFFF',
            '#FFF3DB',
            '#1444A6',
            '#FFFFFF',
            '#94D2FF',
            7,
            3.4,
            false,
            '#0B235E'
        );
        if (cardTex) {
            g.drawTexture(cardTex, x, y, w, h + 13);
        }

        // Top Header Row: Big Golden Crown + 24px Dark-Navy Title | 24px Warm-Gold Progress Ratio
        const crownTex = this.art.getUiIcon('crown');
        if (crownTex) {
            g.drawTexture(crownTex, x + 22, y + 11, 32, 32);
        }
        this._drawCreamText(g, chLabel, x + 60, y + 27, 23, '#102A66', 'left');

        this._drawCreamText(g, `${curPos} / 10`, x + w - 26, y + 27, 23, '#C2640A', 'right');

        // Symmetrical 10-Node Progress Track (Big Chunky Orbs + Bouncing Chest!)
        const railLeft = x + 42;
        const railRight = x + w - 42;
        const railY = y + 80;
        const stepX = (railRight - railLeft) / 9;

        this._drawCreamInsetWell(g, railLeft - 10, railY - 8, railRight - railLeft + 20, 16, 8);
        if (curPos > 1) {
            const fw = (curPos - 1) * stepX;
            g.drawPath(railLeft, railY - 5, roundRectPath(fw, 10, 5), { fillStyle: '#22C944' });
            g.drawPath(railLeft + 3, railY - 3.5, roundRectPath(Math.max(4, fw - 6), 3.5, 1.75), { fillStyle: '#C4FFD0' });
        }

        const chestTex = this.art.getUiIcon('chest');
        for (let pos = 1; pos <= 10; pos++) {
            const nx = railLeft + (pos - 1) * stepX;
            const done = pos < curPos;
            const active = pos === curPos;
            const isHard = pos === 5;
            const isSuper = pos === 9;
            const isReward = pos === 10;

            if (isReward && chestTex && !done) {
                const cs = active ? 52 + Math.sin(time * 5.2) * 2.5 : 46;
                if (active) {
                    VfxDraw.drawGlowCircle(g, nx, railY, 28, '#FFB800', 0.55);
                }
                g.drawTexture(chestTex, nx - cs * 0.5, railY - cs * 0.54, cs, cs);
                continue;
            }

            const r = active ? 21 : 16;
            if (active) {
                VfxDraw.drawGlowCircle(g, nx, railY, r + 9, '#FFB800', 0.52);
            }

            const lipCol = done
                ? '#0D6E25'
                : active
                  ? '#B35900'
                  : isSuper
                    ? '#5B21B6'
                    : isHard
                      ? '#9F1239'
                      : '#9E8560';
            const capCol = done
                ? '#24CC47'
                : active
                  ? '#FFC41C'
                  : isSuper
                    ? '#9333EA'
                    : isHard
                      ? '#F43F5E'
                      : '#E8D8BC';
            const rimCol = active ? '#FFFFFF' : done ? '#C4FFD0' : isHard || isSuper ? '#FFFFFF' : '#FFFFFF';

            g.drawCircle(nx, railY + 3.2, r + 1.4, '#0B235E');
            g.drawCircle(nx, railY + 2.8, r, lipCol);
            g.drawCircle(nx, railY, r, capCol, rimCol, active ? 3.0 : 2.0);

            const label = done ? '✓' : `${pos}`;
            if (active) {
                this._drawDisplayText(g, label, nx, railY, 22, '#FFFFFF', '#FFF8CC', '#783600', '#4A2000', 4.2, 2.0);
            } else if (done || isHard || isSuper) {
                this._drawDisplayText(
                    g,
                    label,
                    nx,
                    railY,
                    17,
                    '#FFFFFF',
                    '#FFFFFF',
                    done ? '#09591A' : isSuper ? '#3B0764' : '#780A20',
                    '#0A1D54',
                    3.0,
                    1.2
                );
            } else {
                this._drawCreamText(g, label, nx, railY, 16, '#5C4424', 'center');
            }
        }
    }

    // =========================================================================
    // IN-GAME PLAY SCENE (<= 12% HUD Budget + UV-Clipped Shredder Gates)
    // =========================================================================

    private _renderGameplayScene(
        g: Laya.Graphics,
        ctx: BrickRenderContext,
        theme: WorkshopThemeSpec,
        chrome: UiChromeTokens
    ): void {
        const { model, time, interpAlpha } = ctx;
        const bl = model.boardLayout;

        // 1. Compact Top Tactical HUD (y <= 92, strictly avoiding top-right WeChat capsule x > 512!)
        this._renderTopHud(g, ctx, chrome);

        // 2. Recessed Plasma Flow Gauge Strip (`流光槽`)
        this._renderFlowBar(g, ctx, chrome);

        // 3. Low-Moves Subtle Ambient Edge Glow (`movesLeft <= 2`, non-blocking!)
        if (model.phase === 'play' && model.movesLeft <= 2 && model.bricks.length > 1) {
            const pulse = 0.14 + 0.08 * Math.sin(time * 5.5);
            VfxDraw.withAlpha(g, pulse, () => {
                g.drawRect(0, LAYOUT.boardAreaTop, 8, LAYOUT.boardAreaBottom - LAYOUT.boardAreaTop, '#FB7185');
                g.drawRect(DESIGN_W - 8, LAYOUT.boardAreaTop, 8, LAYOUT.boardAreaBottom - LAYOUT.boardAreaTop, '#FB7185');
            });
        }

        // 4. Artisan Puzzle Box & 4-Sided Color Shredder Gates
        this._renderArtisanBoardAndGates(g, ctx, theme, chrome, bl);

        // 4b. Persistent Twin Stud-Aligned Neon Comet Laser Wakes & Twinkling Grid Stardust
        this._renderLaserWakesAndStardust(g, ctx, bl);

        // 5. Fixed 3D Yellow-and-Black Hazard Caution Pillars (`obstacles`)
        const pillarTex = this.art.getStonePillar();
        const shadowTex = this.art.getSoftShadow();
        for (let i = 0; i < model.obstacles.length; i++) {
            const ob = model.obstacles[i];
            const px = bl.gridLeft + ob.c * bl.cellSize;
            const py = bl.gridTop + ob.r * bl.cellSize;
            if (shadowTex && ctx.qualityTier !== 'low') {
                VfxDraw.withAlpha(g, 0.55, () => {
                    g.drawTexture(shadowTex, px - 4, py + 2, bl.cellSize + 8, bl.cellSize + 8);
                });
            }
            if (pillarTex) {
                g.drawTexture(pillarTex, px + 2, py + 2, bl.cellSize - 4, bl.cellSize - 4);
            } else {
                g.drawRect(px + 4, py + 4, bl.cellSize - 8, bl.cellSize - 8, '#334155', '#94A3B8', 2);
            }
        }

        // 6. Blocked Sweep Raycast Feedback
        if (model.blockedRay.active && model.blockedRay.ttlSec > 0) {
            this._renderBlockedSweepRay(g, model, bl);
        }

        // 7. Smart Hint Optimal Trajectory Preview
        if (model.hintBrickId !== null && model.hintTimerSec > 0) {
            const hb = model.getBrickById(model.hintBrickId);
            if (hb) this._renderHintTrajectory(g, hb, model.hintActionKind, bl, time);
        }

        // 8. Active Live Polyomino Bricks (+ Tactile Press Squish & Blocked Marching-Ants Silhouette!)
        const finishId = model.profile.equippedFinish;
        for (let i = 0; i < model.bricks.length; i++) {
            this._renderLiveBrick(g, ctx, model.bricks[i], bl, finishId, interpAlpha, false);
        }

        // 9. SUB-PIXEL EXACT ZERO-GC UV-CLIPPED SHREDDER GATE INGESTION!
        // Bricks NEVER protrude 1 pixel past the Shredder Gate mouth — progressively eaten stud-by-stud!
        if (model.exitingBricks.length > 0) {
            for (let i = 0; i < model.exitingBricks.length; i++) {
                this._renderExitingBrickClipped(g, model.exitingBricks[i], bl, finishId, interpAlpha);
            }
            // 9b. Blazing White-Hot Plasma Grinder Blade & Frothy Energy Bubbles right along active shredder mouths!
            this._renderShredderPlasmaMouths(g, model.exitingBricks, bl, time);
        }

        // 9c. 3D Tumbling LEGO Cubelet Confetti Fountain spraying OUTSIDE the Shredder Gates!
        this._renderShredCubeFountain(g, ctx.shredCubes);

        // 10. Flying Brass Keys (Key -> Padlock Arc)
        const keyTex = this.art.getKeyBadge();
        for (let i = 0; i < ctx.flyingKeys.length; i++) {
            const fk = ctx.flyingKeys[i];
            if (!fk.active) continue;
            const p = Math.max(0, Math.min(1, fk.t / fk.dur));
            const arcLift = Math.sin(p * Math.PI) * 56;
            const kx = fk.sx + (fk.tx - fk.sx) * p;
            const ky = fk.sy + (fk.ty - fk.sy) * p - arcLift;
            if (keyTex) {
                g.drawTexture(keyTex, kx - 24, ky - 24, 48, 48);
            }
        }

        // 11. Level 1 Animated Onboarding Prompt (Campaign Lv.1 ONLY!)
        if (
            model.phase === 'play' &&
            model.mode === 'campaign' &&
            model.levelConfig.levelId === 1 &&
            !model.profile.tutorialDone
        ) {
            this._renderTutorialPrompt(g, model, chrome, time);
        }

        // 12. Particles, Juicy Bouncy 3D Score Popups & Timed Combo Stamps
        this._renderParticlesAndFloats(g, ctx.particles, ctx.floatTexts, chrome);
        this._renderComboStamps(g, ctx.comboStamps, time);

        // 12b. Non-Blocking Outer-Margin Adrenaline Speed Lines on Rapid Chains (>= 3)!
        if (ctx.richVfxEnabled && ctx.uiJuice.speedLinesT > 0.01 && ctx.qualityTier !== 'low') {
            this._renderSpeedLines(g, ctx.uiJuice.speedLinesT, ctx.uiJuice.speedLinesColor, time);
        }

        // 14. Bottom Sculpted Tactical Booster Dock (safely above #hub-back!)
        this._renderBottomBoosterDock(g, ctx, chrome);

        // 15. Flying Reward Coins
        this._renderFlyingCoins(g, ctx.flyingCoins);
    }

    private _renderTopHud(g: Laya.Graphics, ctx: BrickRenderContext, chrome: UiChromeTokens): void {
        const { model, safeTop } = ctx;
        const p = model.profile;
        const allowHits = ctx.activeModal === 'none' && model.phase === 'play';
        const topY = Math.max(20, safeTop + 10);
        const isWeChatRuntime =
            typeof globalThis !== 'undefined' &&
            typeof (globalThis as { wx?: { getMenuButtonBoundingClientRect?: unknown } }).wx
                ?.getMenuButtonBoundingClientRect === 'function';

        // Color-Block-Jam / Royal-Match Top HUD:
        // Web/Hub: Mirror-Symmetric (24..696) with Giant Hero Moves Shield DEAD-CENTER at X = 360!
        // WeChat: Compact Left-Anchored Layout (18..500 <= 506) safely clear of wx top-right capsule!
        const pauseX = isWeChatRuntime ? 18 : 24;
        const pauseW = isWeChatRuntime ? 58 : 64;
        const levelX = isWeChatRuntime ? 86 : 102;
        const levelW = isWeChatRuntime ? 132 : 162;
        const shieldCx = isWeChatRuntime ? 304 : DESIGN_W * 0.5;
        const undoX = isWeChatRuntime ? 392 : 456;
        const undoW = isWeChatRuntime ? 104 : 162;
        const hudH = isWeChatRuntime ? 58 : 64;

        // 1. Left: Glossy Sky-Blue 3D Pause Square Button
        const pausePressed = ctx.pressedId === 'hud_pause';
        const py = topY + 2 + (pausePressed ? 3 : 0);
        const pTex = this.art.get3DCushionCardTex(
            pauseW,
            hudH,
            20,
            '#54C8FF',
            '#1C7CF0',
            '#0D469E',
            '#D6F2FF',
            '#5EB8FF',
            pausePressed ? 2 : 6,
            2.8,
            true,
            '#082259'
        );
        if (pTex) {
            g.drawTexture(pTex, pauseX, py, pauseW, hudH + (pausePressed ? 2 : 6) + 6);
        }
        const pMidX = pauseX + pauseW * 0.5;
        const pMidY = py + hudH * 0.5;
        g.drawPath(pMidX - 10, pMidY - 13, roundRectPath(7, 26, 3.5), { fillStyle: '#FFFFFF' });
        g.drawPath(pMidX + 3, pMidY - 13, roundRectPath(7, 26, 3.5), { fillStyle: '#FFFFFF' });
        if (allowHits) {
            ctx.registerHit('hud_pause', pauseX - 6, topY - 4, pauseW + 12, hudH + 14, ctx.onTogglePause);
        }

        // 2. Left-Center: Bold High-Contrast Level Plaque (`第 3 关` / `每日`)
        const lvTitle = model.mode === 'daily' ? '每日挑战' : `第 ${model.levelConfig.levelId} 关`;
        const lvFontSize = model.mode === 'daily' ? 21 : lvTitle.length >= 7 ? 21 : 25;
        const diffPal =
            model.difficulty === 'SUPER_HARD'
                ? { top: '#A855F7', bot: '#6D28D9', lip: '#3B0764', rTop: '#F3E8FF', rBot: '#C084FC', pips: 3, pipCol: '#FFF5CC' }
                : model.difficulty === 'HARD'
                  ? { top: '#FF546E', bot: '#C81034', lip: '#78081E', rTop: '#FFE4E8', rBot: '#FF8599', pips: 2, pipCol: '#FFF5CC' }
                  : model.difficulty === 'REWARD'
                    ? { top: '#FFD43B', bot: '#E07A00', lip: '#8C4400', rTop: '#FFFCE0', rBot: '#FFB824', pips: 3, pipCol: '#FFFFFF' }
                    : {
                          top: '#1D49A8',
                          bot: '#112E73',
                          lip: '#081945',
                          rTop: '#BCE6FF',
                          rBot: '#4A9DF8',
                          pips: 1,
                          pipCol: '#FFD647',
                      };

        this._draw3DCushion(
            g,
            levelX,
            topY + 2,
            levelW,
            hudH,
            20,
            diffPal.top,
            diffPal.bot,
            diffPal.lip,
            diffPal.rTop,
            diffPal.rBot,
            5,
            2.8,
            false
        );
        const lvMidX = levelX + levelW * 0.5;
        this._drawDisplayText(
            g,
            lvTitle,
            lvMidX,
            topY + 27,
            lvFontSize,
            '#FFFFFF',
            '#FFF9DB',
            '#081B4D',
            '#041033',
            4.2,
            2.2
        );
        const pipY = topY + hudH - 11;
        for (let pi = 0; pi < 3; pi++) {
            const px = lvMidX + (pi - 1) * 16;
            const lit = pi < diffPal.pips;
            VfxDraw.withAlpha(g, lit ? 1 : 0.25, () => {
                g.drawPoly(px, pipY, [0, -5, 5, 0, 0, 5, -5, 0], lit ? diffPal.pipCol : '#94B8E8');
            });
        }

        // 3. Center Hero: Royal-Match Giant High-Contrast Moves Shield (`步数` + GIANT 50px NUMERAL!)
        const lowMoves = model.movesLeft <= 3;
        const mScale = 1 + ctx.uiJuice.movesPopT * 0.16;
        const shieldTop = topY - 6;
        const shieldW = isWeChatRuntime ? 150 : 162;
        const shieldH = isWeChatRuntime ? 92 : 98;
        g.save();
        if (Math.abs(mScale - 1) > 0.002) {
            g.scale(mScale, mScale, shieldCx, shieldTop + 48);
        }
        const shieldTex = this.art.get3DShieldMedallionTex(
            shieldW,
            shieldH,
            lowMoves,
            '#FFFFFF',
            '#E8F2FF',
            '#FFF6CC',
            '#F5A623'
        );
        if (shieldTex) {
            g.drawTexture(shieldTex, shieldCx - shieldW * 0.5, shieldTop, shieldW, shieldH + 12);
        }
        this._drawDisplayText(
            g,
            '步数',
            shieldCx,
            shieldTop + 21,
            18,
            '#FFFFFF',
            '#E8F5FF',
            lowMoves ? '#5C0414' : '#0B286E',
            lowMoves ? '#38020B' : '#06194A',
            3.2,
            1.4
        );
        this._drawDisplayText(
            g,
            `${model.movesLeft}`,
            shieldCx,
            shieldTop + 66,
            52,
            lowMoves ? '#FFFFFF' : '#113075',
            lowMoves ? '#FFE4E8' : '#1E4DB8',
            lowMoves ? '#6E081C' : '#FFFFFF',
            lowMoves ? '#3D040E' : '#C7DCFF',
            lowMoves ? 6.2 : 3.4,
            lowMoves ? 3.2 : 2.0
        );
        g.restore();

        // 4. Right-Center: Glossy Sunny-Amber Undo Button (`撤回`)
        const canUndo = model.canUndo();
        const undoPressed = ctx.pressedId === 'hud_undo';
        VfxDraw.withAlpha(g, canUndo ? 1 : 0.48, () => {
            const uy = topY + 2 + (undoPressed ? 3 : 0);
            const uTex = this.art.get3DCushionCardTex(
                undoW,
                hudH,
                20,
                '#FFD647',
                '#F08000',
                '#964700',
                '#FFF6CC',
                '#FFB824',
                undoPressed ? 2 : 6,
                2.8,
                true,
                '#592400'
            );
            if (uTex) {
                g.drawTexture(uTex, undoX, uy, undoW, hudH + (undoPressed ? 2 : 6) + 6);
            }
            const undoTex = this.art.getUiIcon('undo');
            if (isWeChatRuntime) {
                if (undoTex) g.drawTexture(undoTex, undoX + (undoW - 36) * 0.5, uy + 11, 36, 36);
            } else {
                if (undoTex) g.drawTexture(undoTex, undoX + 24, uy + 14, 36, 36);
                this._drawDisplayText(g, '撤回', undoX + 100, uy + hudH * 0.5, 24, '#FFFFFF', '#FFF8D6', '#6E3200', '#4A2000', 4.4, 2.2);
            }
        });
        if (allowHits && canUndo) {
            ctx.registerHit('hud_undo', undoX - 4, topY - 2, undoW + 8, hudH + 12, ctx.onUndoMove);
        }

        // 5. Far-Right (Web/Hub only): Mirror-Symmetric Glossy Sky-Blue Audio Button
        if (!isWeChatRuntime) {
            const audX = DESIGN_W - 24 - 64;
            const audW = 64;
            const audPressed = ctx.pressedId === 'hud_audio';
            const ay = topY + 2 + (audPressed ? 3 : 0);
            const aTexBg = this.art.get3DCushionCardTex(
                audW,
                hudH,
                20,
                '#54C8FF',
                '#1C7CF0',
                '#0D469E',
                '#D6F2FF',
                '#5EB8FF',
                audPressed ? 2 : 6,
                2.8,
                true,
                '#082259'
            );
            if (aTexBg) {
                g.drawTexture(aTexBg, audX, ay, audW, hudH + (audPressed ? 2 : 6) + 6);
            }
            const audTex = this.art.getUiIcon(p.muted ? 'audio_off' : 'audio_on');
            if (audTex) {
                VfxDraw.withAlpha(g, p.muted ? 0.65 : 1, () => {
                    g.drawTexture(audTex, audX + 12, ay + 12, 40, 40);
                });
            }
            if (allowHits) {
                ctx.registerHit('hud_audio', audX - 6, topY - 4, audW + 12, hudH + 14, () => {
                    if (!p.muted && p.bgmEnabled) ctx.onToggleBgm();
                    else if (!p.muted && !p.bgmEnabled) ctx.onToggleMute();
                    else {
                        ctx.onToggleMute();
                        if (!p.bgmEnabled) ctx.onToggleBgm();
                    }
                });
            }
        }
        void chrome;
    }

    private _renderFlowBar(g: Laya.Graphics, ctx: BrickRenderContext, chrome: UiChromeTokens): void {
        const { model, safeTop } = ctx;
        const y = Math.max(LAYOUT.flowBarY + 6, safeTop + 122);
        const barX = 134;
        const barW = 472;
        const barH = 32;
        const ratio = Math.max(0, Math.min(1, model.flow / BRICK_RULES.flowMax));
        const trail = Math.max(ratio, Math.min(1, ctx.uiJuice.trailFlowPct / BRICK_RULES.flowMax));
        const flowActive = model.isFlowActive();

        // 1. High-Contrast Royal-Navy Crystal Energy Tube
        this._draw3DCushion(
            g,
            barX,
            y,
            barW,
            barH,
            16,
            '#183D8C',
            '#0E255E',
            '#07163D',
            flowActive ? '#FFF9CC' : '#94D4FF',
            flowActive ? '#FFB824' : '#3C8EF0',
            4,
            2.6,
            false
        );

        const inX = barX + 5;
        const inW = barW - 10;
        const inH = barH - 10;
        if (trail > 0.01) {
            const tw = Math.max(inH, inW * trail);
            VfxDraw.withAlpha(g, 0.45, () => {
                g.drawPath(inX, y + 5, roundRectPath(tw, inH, inH * 0.5), { fillStyle: '#FFFBEB' });
            });
        }
        if (ratio > 0.01) {
            const fw = Math.max(inH, inW * ratio);
            g.drawPath(inX, y + 5, roundRectPath(fw, inH, inH * 0.5), {
                fillStyle: flowActive ? '#FFC41C' : '#24CC47',
            });
            VfxDraw.withAlpha(g, 0.65, () => {
                g.drawPath(inX + 5, y + 6.5, roundRectPath(Math.max(6, fw - 10), inH * 0.38, 4), {
                    fillStyle: flowActive ? '#FFFCE0' : '#C4FFD0',
                });
            });
        }

        // Crisp Chunky Numeric Readout inside tube!
        const tagText = flowActive
            ? `2× 暴走 · ${model.flowTimerSec.toFixed(1)}s`
            : model.combo >= 2
              ? `×${model.combo} 连消 · ${Math.round(model.flow)}%`
              : `${Math.round(model.flow)}%`;
        this._drawDisplayText(
            g,
            tagText,
            barX + barW * 0.5 + 10,
            y + barH * 0.5,
            18,
            '#FFFFFF',
            flowActive ? '#FFF5B8' : '#EBF6FF',
            '#081B4D',
            '#041033',
            3.8,
            1.8
        );

        // 2. Overlapping Left Glossy Golden Bolt Medallion (`46x46`)
        this._draw3DCushion(
            g,
            barX - 24,
            y - 7,
            46,
            46,
            23,
            flowActive ? '#FFD84D' : '#4CC3FF',
            flowActive ? '#E87A00' : '#1B74E8',
            flowActive ? '#8C4300' : '#0B3E91',
            '#FFFFFF',
            '#FFD24C',
            4,
            2.6,
            true
        );
        const gaugeIcon = this.art.getUiIcon(flowActive ? 'bolt' : model.combo >= 2 ? 'flame' : 'bolt');
        if (gaugeIcon) {
            g.drawTexture(gaugeIcon, barX - 15, y + 2, 28, 28);
        }

        // 3. LIVE TIMED-COMBO COUNTDOWN FUSE BADGE on Right End of Flow Bar (balancing left medallion!)
        // Shows real-time shrinking 2.6s countdown ring + elastic-popping `×N` badge so timed rapid-sliding feels electric!
        if (model.combo >= 2 && model.comboTimerSec > 0) {
            const fuseFrac = Math.max(0, Math.min(1, model.comboTimerSec / BRICK_RULES.comboWindowSec));
            const bCx = barX + barW + 22;
            const bCy = y + barH * 0.5;
            const tierColor =
                model.combo >= 7
                    ? '#E879F9'
                    : model.combo >= 5
                      ? '#FF4769'
                      : model.combo >= 3
                        ? '#FF9F1C'
                        : '#FFE054';
            const tierBot =
                model.combo >= 7
                    ? '#9333EA'
                    : model.combo >= 5
                      ? '#C81034'
                      : model.combo >= 3
                        ? '#D96200'
                        : '#E09200';
            const urgentBlink = fuseFrac < 0.28 ? 0.68 + 0.32 * Math.sin(ctx.time * 24) : 1;
            const popScale = 1 + ctx.uiJuice.comboBadgePopT * 0.38;

            g.save();
            if (Math.abs(popScale - 1) > 0.002) {
                g.scale(popScale, popScale, bCx, bCy);
            }
            const glowTex = this.art.getParticleSprite('glow');
            if (glowTex) {
                g.drawTexture(glowTex, bCx - 44, bCy - 44, 88, 88, null, (0.45 + Math.min(0.35, model.combo * 0.04)) * urgentBlink, tierColor);
            }

            // Live circular countdown fuse track + active golden/coral arc!
            const ringR = 26.5;
            g.drawCircle(bCx, bCy, ringR + 2.5, '#081B4D');
            g.drawCircle(bCx, bCy, ringR, '#143178');
            const segs = 28;
            const litSegs = Math.max(1, Math.ceil(segs * fuseFrac));
            const arcPts: number[] = [];
            for (let s = 0; s <= litSegs; s++) {
                const a = -Math.PI * 0.5 + (s / segs) * Math.PI * 2;
                arcPts.push(bCx + Math.cos(a) * ringR, bCy + Math.sin(a) * ringR);
            }
            if (arcPts.length >= 4) {
                g.drawLines(0, 0, arcPts, '#FFFFFF', 6.2);
                g.drawLines(0, 0, arcPts, tierColor, 3.8);
            }

            // Inner glossy combo orb
            g.drawCircle(bCx, bCy, 21, tierBot, '#FFFFFF', 2.2);
            g.drawCircle(bCx, bCy - 2, 18, tierColor);
            this._drawDisplayText(
                g,
                `×${model.combo}`,
                bCx,
                bCy,
                model.combo >= 10 ? 18 : 21,
                '#FFFFFF',
                '#FFFBE0',
                '#4A0818',
                '#29030B',
                4.2,
                1.8
            );
            g.restore();
        }
        void chrome;
    }

    private _renderArtisanBoardAndGates(
        g: Laya.Graphics,
        ctx: BrickRenderContext,
        theme: WorkshopThemeSpec,
        chrome: UiChromeTokens,
        bl: BoardLayoutMetrics
    ): void {
        const { model, time } = ctx;
        const shadowTex = this.art.getSoftShadow();

        if (shadowTex && ctx.qualityTier !== 'low') {
            VfxDraw.withAlpha(g, 0.80, () => {
                g.drawTexture(shadowTex, bl.frameLeft - 24, bl.frameTop + 16, bl.frameW + 48, bl.frameH + 36);
            });
        }

        // Precision-Molded 3D Matte-Satin Toy Board Housing with Theme-Harmonious Bevel!
        const flowActive = model.isFlowActive();
        this._draw3DCushion(
            g,
            bl.frameLeft,
            bl.frameTop,
            bl.frameW,
            bl.frameH,
            30,
            theme.boardFrameInner,
            theme.boardFrameOuter,
            chrome.cardLip,
            flowActive ? '#FFF6C2' : chrome.subRimTop,
            flowActive ? '#D97706' : chrome.subRimBot,
            10,
            5.5,
            false
        );

        const wellPad = 8;
        g.drawPath(
            bl.gridLeft - wellPad,
            bl.gridTop - wellPad,
            roundRectPath(bl.gridW + wellPad * 2, bl.gridH + wellPad * 2, 14),
            { fillStyle: theme.boardWellBg },
            { strokeStyle: 'rgba(2, 4, 14, 0.90)', lineWidth: 3 }
        );

        // Tactile Injection-Molded LEGO Baseplate Cells with Recessed Circular Stud Sockets!
        const cs = bl.cellSize;
        for (let r = 0; r < bl.rows; r++) {
            for (let c = 0; c < bl.cols; c++) {
                const activeCell = !model.mask || model.mask[r]?.[c] !== 0;
                const tx = bl.gridLeft + c * cs;
                const ty = bl.gridTop + r * cs;
                if (activeCell) {
                    const fill = (r + c) % 2 === 0 ? theme.cellEven : theme.cellOdd;
                    g.drawPath(tx + 2, ty + 2, roundRectPath(cs - 4, cs - 4, 8), { fillStyle: fill });
                    // Subtle top tile bevel highlight
                    VfxDraw.withAlpha(g, 0.10, () => {
                        g.drawRect(tx + 7, ty + 3, cs - 14, 1.5, '#FFFFFF');
                    });
                    // Soft recessed circular baseplate socket matching active warm theme
                    const sockR = Math.max(7, cs * 0.175);
                    VfxDraw.withAlpha(g, 0.22, () => {
                        g.drawCircle(
                            tx + cs * 0.5,
                            ty + cs * 0.5,
                            sockR,
                            chrome.cardContour,
                            chrome.wellBounce,
                            1.2
                        );
                    });
                } else {
                    VfxDraw.withAlpha(g, 0.16, () => {
                        g.drawCircle(tx + cs * 0.5, ty + cs * 0.5, 3.2, chrome.subRimTop);
                    });
                }
            }
        }

        this._drawBorderGateTrack(g, ctx, theme, chrome, bl, 'top', time);
        this._drawBorderGateTrack(g, ctx, theme, chrome, bl, 'right', time);
        this._drawBorderGateTrack(g, ctx, theme, chrome, bl, 'bottom', time);
        this._drawBorderGateTrack(g, ctx, theme, chrome, bl, 'left', time);
    }

    private _drawBorderGateTrack(
        g: Laya.Graphics,
        ctx: BrickRenderContext,
        theme: WorkshopThemeSpec,
        chrome: UiChromeTokens,
        bl: BoardLayoutMetrics,
        side: GateSide,
        time: number
    ): void {
        const spec = ctx.model.gates[side];
        const pal = BRICK_PALETTE[spec.color];
        const span = side === 'top' || side === 'bottom' ? bl.cols : bl.rows;
        const cs = bl.cellSize;
        const thick = 21;
        const gapFromGrid = 7;

        const activeShredSet = new Set<number>();
        for (let e = 0; e < ctx.model.exitingBricks.length; e++) {
            const eb = ctx.model.exitingBricks[e];
            const ebSide = eb.dir === 0 ? 'top' : eb.dir === 1 ? 'right' : eb.dir === 2 ? 'bottom' : 'left';
            if (ebSide === side && eb.shredActive) {
                for (let k = 0; k < eb.shredGateIndices.length; k++) {
                    activeShredSet.add(eb.shredGateIndices[k]);
                }
            }
        }

        for (let idx = 0; idx < span; idx++) {
            const isOpen = spec.openCells.includes(idx);
            const prevOpen = idx > 0 && spec.openCells.includes(idx - 1);
            const nextOpen = idx < span - 1 && spec.openCells.includes(idx + 1);
            const isShreddingNow = activeShredSet.has(idx);

            let flareAlpha = 0;
            for (let f = 0; f < ctx.gateFlares.length; f++) {
                const fl = ctx.gateFlares[f];
                if (fl.active && fl.side === side && fl.cellIndex === idx) {
                    flareAlpha = Math.max(flareAlpha, 1 - fl.t / fl.dur);
                }
            }

            const bulge = isShreddingNow ? 4.8 + Math.sin(time * 58 + idx) * 1.5 : flareAlpha * 3.0;
            let rx = 0;
            let ry = 0;
            let rw = 0;
            let rh = 0;

            const joinPadStart = isOpen && prevOpen ? 0 : 2.5;
            const joinPadEnd = isOpen && nextOpen ? 0 : 2.5;

            if (side === 'top') {
                rx = bl.gridLeft + idx * cs + joinPadStart;
                ry = bl.gridTop - gapFromGrid - thick - bulge;
                rw = cs - joinPadStart - joinPadEnd;
                rh = thick + bulge;
            } else if (side === 'bottom') {
                rx = bl.gridLeft + idx * cs + joinPadStart;
                ry = bl.gridTop + bl.gridH + gapFromGrid;
                rw = cs - joinPadStart - joinPadEnd;
                rh = thick + bulge;
            } else if (side === 'left') {
                rx = bl.gridLeft - gapFromGrid - thick - bulge;
                ry = bl.gridTop + idx * cs + joinPadStart;
                rw = thick + bulge;
                rh = cs - joinPadStart - joinPadEnd;
            } else {
                rx = bl.gridLeft + bl.gridW + gapFromGrid;
                ry = bl.gridTop + idx * cs + joinPadStart;
                rw = thick + bulge;
                rh = cs - joinPadStart - joinPadEnd;
            }

            if (isOpen) {
                const rad = prevOpen && nextOpen ? 0 : 6;
                g.drawPath(rx, ry, roundRectPath(rw + 0.6, rh + 0.6, rad), { fillStyle: pal.lipDark });
                const pulse = isShreddingNow ? 1.0 : 0.86 + 0.12 * Math.sin(time * 3.4 + idx * 0.5);
                VfxDraw.withAlpha(g, pulse, () => {
                    g.drawPath(
                        rx + (prevOpen ? 0 : 1.5),
                        ry + 1.5,
                        roundRectPath(
                            rw - (prevOpen ? 0 : 1.5) - (nextOpen ? 0 : 1.5) + 0.5,
                            rh - 3,
                            Math.max(0, rad - 1)
                        ),
                        { fillStyle: isShreddingNow ? pal.faceTop : pal.gateGlow }
                    );
                });
                VfxDraw.withAlpha(g, isShreddingNow ? 0.68 : 0.30, () => {
                    if (side === 'top' || side === 'bottom') {
                        g.drawRect(rx + 2, ry + 2.5, rw - 4, 3.5, '#FFFFFF');
                    } else {
                        g.drawRect(rx + 2.5, ry + 2, 3.5, rh - 4, '#FFFFFF');
                    }
                });

                const isRunCenter =
                    (!prevOpen && !nextOpen) ||
                    (!prevOpen && nextOpen && !spec.openCells.includes(idx + 2)) ||
                    (prevOpen && nextOpen && idx === Math.floor(span * 0.5));
                if (isRunCenter || idx % 2 === 1) {
                    this._drawTierText(
                        g,
                        pal.arrowGlyph,
                        rx + rw * 0.5,
                        ry + rh * 0.5,
                        10.5,
                        'T4',
                        '#FFFFFF',
                        'center'
                    );
                }

                if (flareAlpha > 0.05 || isShreddingNow) {
                    VfxDraw.withAlpha(g, isShreddingNow ? 0.52 : flareAlpha * 0.62, () => {
                        g.drawPath(rx - 1, ry - 1, roundRectPath(rw + 2, rh + 2, rad + 2), { fillStyle: '#FFFFFF' });
                    });
                }
            } else {
                // Smooth warm rounded wooden bumper cap on closed border segments
                g.drawPath(rx, ry + 1.5, roundRectPath(rw, rh, 8), { fillStyle: chrome.cardLip });
                g.drawPath(rx, ry, roundRectPath(rw, rh - 1, 8), { fillStyle: theme.boardFrameOuter });
                VfxDraw.withAlpha(g, 0.26, () => {
                    g.drawPath(rx + 3, ry + 1.5, roundRectPath(Math.max(4, rw - 6), Math.max(3, rh * 0.35), 4), {
                        fillStyle: chrome.subRimTop,
                    });
                });
                const c1x = side === 'top' || side === 'bottom' ? rx + 10 : rx + rw * 0.5;
                const c1y = side === 'top' || side === 'bottom' ? ry + rh * 0.5 : ry + 10;
                const c2x = side === 'top' || side === 'bottom' ? rx + rw - 10 : rx + rw * 0.5;
                const c2y = side === 'top' || side === 'bottom' ? ry + rh * 0.5 : ry + rh - 10;
                g.drawCircle(c1x, c1y + 1, 2.4, chrome.cardLip);
                g.drawCircle(c1x, c1y, 2.2, chrome.goldBright);
                g.drawCircle(c2x, c2y + 1, 2.4, chrome.cardLip);
                g.drawCircle(c2x, c2y, 2.2, chrome.goldBright);
            }
        }
    }

    // =========================================================================
    // CONNECTED 2.5D POLYOMINO BRICK & SUB-PIXEL UV SHREDDER CLIPPER
    // =========================================================================

    /**
     * Sub-pixel exact Zero-GC UV-Clipped Exiting Brick Renderer!
     * Clips both the laser comet tail AND the 2x-Retina baked 3D LEGO polyomino right at the
     * inner mouth of the Shredder Gate `[bl.gridLeft, bl.gridTop, bl.gridLeft + bl.gridW, bl.gridTop + bl.gridH]`.
     * Zero dependence on `g.clipRect` or matrix stacks — 100% immune to viewport scale/shake shifts!
     */
    private _renderExitingBrickClipped(
        g: Laya.Graphics,
        eb: LiveBrick,
        bl: BoardLayoutMetrics,
        finishId: BrickFinishId,
        alpha: number
    ): void {
        const ox = eb.prevOffsetX + (eb.offsetX - eb.prevOffsetX) * alpha;
        const oy = eb.prevOffsetY + (eb.offsetY - eb.prevOffsetY) * alpha;

        const clipMinX = bl.gridLeft - 2;
        const clipMinY = bl.gridTop - 2;
        const clipMaxX = bl.gridLeft + bl.gridW + 2;
        const clipMaxY = bl.gridTop + bl.gridH + 2;

        // 1. Clamped Neon Comet Tail inside board bounds
        this._renderExitingBrickTrailClamped(g, eb, bl, ox, oy, clipMinX, clipMinY, clipMaxX, clipMaxY);

        // 2. Sub-pixel UV-Sliced 3D Polyomino Texture!
        const cs = bl.cellSize;
        const baked = this.art.getConnectedPolyominoSprite(
            eb.cells,
            cs,
            eb.color,
            eb.dir,
            finishId,
            eb.slideStop,
            false
        );
        if (!baked) return;

        const rawDx = bl.gridLeft + baked.minC * cs + ox;
        const rawDy = bl.gridTop + baked.minR * cs + oy;
        const rawDw = baked.spanW;
        const rawDh = baked.spanH + 4;

        // Subtle velocity stretch computed purely in screen coordinates (zero matrix bug!)
        let sx = 1;
        let sy = 1;
        if (eb.stretchScale !== 1) {
            if (eb.dir === 1 || eb.dir === 3) {
                sx = eb.stretchScale;
                sy = 1 / Math.sqrt(eb.stretchScale);
            } else {
                sy = eb.stretchScale;
                sx = 1 / Math.sqrt(eb.stretchScale);
            }
        }
        const cx = rawDx + rawDw * 0.5;
        const cy = rawDy + rawDh * 0.5;
        const dw = rawDw * sx;
        const dh = rawDh * sy;
        const dx = cx - dw * 0.5;
        const dy = cy - dh * 0.5;

        const visX0 = Math.max(dx, clipMinX);
        const visY0 = Math.max(dy, clipMinY);
        const visX1 = Math.min(dx + dw, clipMaxX);
        const visY1 = Math.min(dy + dh, clipMaxY);

        if (visX1 <= visX0 + 0.5 || visY1 <= visY0 + 0.5) {
            return; // 100% eaten by the Shredder Gate!
        }

        const u0 = Math.max(0, Math.min(1, (visX0 - dx) / dw));
        const v0 = Math.max(0, Math.min(1, (visY0 - dy) / dh));
        const u1 = Math.max(0, Math.min(1, (visX1 - dx) / dw));
        const v1 = Math.max(0, Math.min(1, (visY1 - dy) / dh));

        const slicedTex = this._acquireSlicedTexture(baked.tex, u0, v0, u1, v1);
        if (slicedTex) {
            g.drawTexture(slicedTex, visX0, visY0, visX1 - visX0, visY1 - visY0);
        }

        // 3. Draw directional chevron ONLY while the hub stud center hasn't entered the shredder blades yet!
        const hub = this._getPolyominoHubPixel(bl, eb.cells, ox, oy);
        if (
            hub.x >= clipMinX + 14 &&
            hub.x <= clipMaxX - 14 &&
            hub.y >= clipMinY + 14 &&
            hub.y <= clipMaxY - 14
        ) {
            const pal = BRICK_PALETTE[eb.color];
            const finish = BRICK_FINISHES.find((f) => f.id === finishId) ?? BRICK_FINISHES[0];
            const studOffsetY = finish.hasLegoStuds ? -cs * 0.045 : -2;
            this._drawDirectionalChevronInlay(
                g,
                hub.x,
                hub.y + studOffsetY,
                eb.dir,
                finish.giltInlay ? '#FEF08A' : pal.inlayLight,
                pal.inlayShadow,
                eb.slideStop,
                finish.hasLegoStuds ? 0.84 : 1.0
            );
        }
    }

    /** Zero-GC pooled UV sub-texture wrapper around an existing `Laya.Texture2D` bitmap */
    private _acquireSlicedTexture(
        baseTex: Laya.Texture,
        u0: number,
        v0: number,
        u1: number,
        v1: number
    ): Laya.Texture | null {
        if (!baseTex || !baseTex.bitmap) return null;
        if (u0 <= 0.001 && v0 <= 0.001 && u1 >= 0.999 && v1 >= 0.999) {
            return baseTex;
        }
        let slot = this._clippedTexPool[this._clippedTexCursor];
        if (!slot) {
            slot = new Laya.Texture(baseTex.bitmap, new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]));
            this._clippedTexPool[this._clippedTexCursor] = slot;
        }
        this._clippedTexCursor = (this._clippedTexCursor + 1) % 24;

        const bmp = baseTex.bitmap;
        slot.bitmap = bmp;
        let uv = slot.uv as Float32Array;
        if (!uv || uv.length < 8) {
            uv = new Float32Array(8);
            slot.uv = uv;
        }
        uv[0] = u0;
        uv[1] = v0;
        uv[2] = u1;
        uv[3] = v0;
        uv[4] = u1;
        uv[5] = v1;
        uv[6] = u0;
        uv[7] = v1;

        const sw = Math.max(1, (u1 - u0) * bmp.width);
        const sh = Math.max(1, (v1 - v0) * bmp.height);
        slot.width = sw;
        slot.height = sh;
        slot.sourceWidth = sw;
        slot.sourceHeight = sh;
        slot.offsetX = 0;
        slot.offsetY = 0;
        return slot;
    }

    private _renderLiveBrick(
        g: Laya.Graphics,
        ctx: BrickRenderContext,
        b: LiveBrick,
        bl: BoardLayoutMetrics,
        finishId: BrickFinishId,
        alpha: number,
        isExiting: boolean
    ): void {
        const pressSinkY = !isExiting && b.pressHeld ? BRICK_FEEL.PRESS_SINK_PX : 0;
        const ox = b.prevOffsetX + (b.offsetX - b.prevOffsetX) * alpha + (!isExiting ? b.dragPreviewX : 0);
        const oy = b.prevOffsetY + (b.offsetY - b.prevOffsetY) * alpha + (!isExiting ? b.dragPreviewY + pressSinkY : 0);

        const center = ctx.model.getBrickPixelCenter({ cells: b.cells, offsetX: ox, offsetY: oy });
        let sx = 1;
        let sy = 1;

        if (!isExiting && b.pressHeld) {
            sx = BRICK_FEEL.PRESS_SQUISH_SCALE;
            sy = BRICK_FEEL.PRESS_SQUISH_SCALE;
        } else if (b.squashTimer > 0) {
            const p = b.squashTimer / BRICK_FEEL.BLOCKER_SQUASH_SEC;
            const amp = (b.squashAmp ?? 1) * 0.14;
            const wave = Math.sin(p * Math.PI * 1.4) * amp;
            if (b.squashAxis === 'x') {
                sx = 1 - wave;
                sy = 1 + wave;
            } else {
                sy = 1 - wave;
                sx = 1 + wave;
            }
        } else if (b.awakeTimer > 0) {
            const p = 1 - b.awakeTimer / BRICK_FEEL.UNLOCK_AWAKE_SEC;
            const pop = Math.sin(p * Math.PI) * 0.065;
            sx = 1 + pop;
            sy = 1 + pop;
        }

        const isHovered = !isExiting && (ctx.model.hoveredBrickId === b.id || b.pressHeld);
        const isHinted = !isExiting && ctx.model.hintBrickId === b.id && ctx.model.hintTimerSec > 0;
        const needTransform = Math.abs(sx - 1) > 0.002 || Math.abs(sy - 1) > 0.002;

        if (needTransform) {
            g.save();
            // LayaAir 3.4 native pivot scale (avoids TranslateCmd + ScaleCmd coordinate shift!)
            g.scale(sx, sy, center.x, center.y);
        }

        this._drawPolyominoBody(
            g,
            bl,
            b.cells,
            b.color,
            b.dir,
            ox,
            oy,
            finishId,
            b.slideStop,
            isHovered || isHinted,
            b.flashTimer > 0,
            ctx.qualityTier !== 'low'
        );

        const hub = this._getPolyominoHubPixel(bl, b.cells, ox, oy);

        // Crystal-Clear Vector Frost Rim & Corner Ice Shards + Offset Counter K
        if (!isExiting && b.iceCount > 0) {
            const cs = bl.cellSize;
            const cellScale = Math.max(0.66, Math.min(1.0, cs / 76));
            const shardA = Math.round(14 * cellScale);
            const shardB = Math.round(13 * cellScale);
            for (let i = 0; i < b.cells.length; i++) {
                const cx = bl.gridLeft + b.cells[i].c * cs + ox + 2.5;
                const cy = bl.gridTop + b.cells[i].r * cs + oy + 2;
                const cw = cs - 5;
                const ch = cs - Math.max(6.5, cs * 0.11);
                const cr = Math.max(7, Math.min(10, cs * 0.14));
                VfxDraw.withAlpha(g, 0.16, () => {
                    g.drawPath(cx, cy, roundRectPath(cw, ch, cr), { fillStyle: '#0369A1' });
                });
                VfxDraw.withAlpha(g, 0.92, () => {
                    g.drawPath(cx + 1, cy + 1, roundRectPath(cw - 2, ch - 2, cr), undefined, {
                        strokeStyle: '#E0F2FE',
                        lineWidth: Math.max(2.2, 3.2 * cellScale),
                    });
                });
                VfxDraw.withAlpha(g, 0.65, () => {
                    g.drawPath(cx + 3, cy + 3, roundRectPath(cw - 6, ch - 6, Math.max(5, cr - 2)), undefined, {
                        strokeStyle: '#38BDF8',
                        lineWidth: 1.4,
                    });
                    g.drawPoly(cx + 2, cy + 2, [0, 0, shardA, 0, 0, shardA], '#F0F9FF');
                    g.drawPoly(cx + cw - 2, cy + ch - 2, [0, 0, -shardB, 0, 0, -shardB], '#BAE6FD');
                });
            }
            this._drawDirectionalChevronInlay(
                g,
                hub.x,
                hub.y - 2 * cellScale,
                b.dir,
                '#F0F9FF',
                '#083344',
                b.slideStop,
                0.9 * cellScale
            );

            const badgeX = hub.x + cs * 0.24;
            const badgeY = hub.y + cs * 0.23;
            const iceR = Math.max(10.5, Math.min(14.5, cs * 0.205));
            const isTwoDigit = b.iceCount >= 10;
            const iceFont = Math.max(10.0, Math.min(14.5, cs * (isTwoDigit ? 0.175 : 0.21)));
            g.drawCircle(badgeX, badgeY, iceR, '#083344', '#E0F2FE', Math.max(1.8, 2.2 * cellScale));
            this._drawTierText(g, `${b.iceCount}`, badgeX, badgeY, iceFont, 'T2', '#F0F9FF', 'center');
        }

        // 3D Golden Skeleton Key Medallion (Zero Emoji! Scales cleanly on dense 10x10..12x11 boards!)
        if (!isExiting && b.keyForLockId !== null) {
            const cs = bl.cellSize;
            const keySize = Math.round(Math.max(30, Math.min(46, cs * 0.60)));
            const keyTex = this.art.getKeyBadge();
            const bob = Math.sin(ctx.time * 4.5 + b.id) * 1.8;
            const kx = b.iceCount > 0 ? hub.x + cs * 0.22 : hub.x;
            const ky = (b.iceCount > 0 ? hub.y - cs * 0.20 : hub.y) + bob;
            if (keyTex) {
                g.drawTexture(keyTex, kx - keySize * 0.5, ky - keySize * 0.5, keySize, keySize);
            } else {
                g.drawCircle(kx, ky, keySize * 0.28, '#FACC15', '#78350F', 2);
            }
        }

        // Obsidian & Brushed-Brass Precision Cross-Straps + Boutique Vault Padlock Overlay
        const isLocked = b.lockId !== null && !ctx.model.unlockedLockIds.has(b.lockId);
        if (!isExiting && isLocked) {
            const cs = bl.cellSize;
            const cellScale = Math.max(0.66, Math.min(1.0, cs / 76));
            const span = cs * 0.34;
            VfxDraw.withAlpha(g, 0.90, () => {
                g.drawLine(hub.x - span, hub.y - span, hub.x + span, hub.y + span, '#4A2F20', 6.2 * cellScale);
                g.drawLine(hub.x + span, hub.y - span, hub.x - span, hub.y + span, '#4A2F20', 6.2 * cellScale);
                g.drawLine(hub.x - span, hub.y - span, hub.x + span, hub.y + span, '#F5D8A8', Math.max(1.5, 2.0 * cellScale));
                g.drawLine(hub.x + span, hub.y - span, hub.x - span, hub.y + span, '#F5D8A8', Math.max(1.5, 2.0 * cellScale));
                const rivetR = Math.max(2.0, 2.8 * cellScale);
                for (const [rx, ry] of [
                    [hub.x - span, hub.y - span],
                    [hub.x + span, hub.y - span],
                    [hub.x - span, hub.y + span],
                    [hub.x + span, hub.y + span],
                ]) {
                    g.drawCircle(rx, ry, rivetR, '#FCECC4', '#141824', 1.0);
                }
            });
            const lockSize = Math.round(Math.max(32, Math.min(48, cs * 0.62)));
            const lockTex = this.art.getLockBadge();
            if (lockTex) {
                g.drawTexture(lockTex, hub.x - lockSize * 0.5, hub.y - lockSize * 0.52, lockSize, lockSize);
            } else {
                g.drawCircle(hub.x, hub.y, lockSize * 0.31, '#D4A552', '#141824', 1.5);
            }
        }

        // Blocked Marching-Ants True-Perimeter Silhouette Outline
        if (!isExiting && b.marchingAntsTimer > 0) {
            const maAlpha = Math.min(1, (b.marchingAntsTimer / BRICK_FEEL.MARCHING_ANTS_SEC) * 1.6);
            VfxDraw.withAlpha(g, maAlpha, () => {
                this._drawPolyominoMarchingAnts(g, bl, b.cells, ox, oy, ctx.time);
            });
        }

        // Smart Hint Pulsing Corner Brackets
        if (isHinted) {
            const pulse = 0.72 + 0.28 * Math.sin(ctx.time * 8);
            VfxDraw.withAlpha(g, pulse, () => {
                this._drawHintBracketsOnBrick(g, bl, b.cells, ox, oy);
            });
        }

        if (needTransform) {
            g.restore();
        }
    }

    private _drawPolyominoBody(
        g: Laya.Graphics,
        bl: BoardLayoutMetrics,
        cells: readonly GridCoord[],
        color: BrickColor,
        dir: BrickDir,
        ox: number,
        oy: number,
        finishId: BrickFinishId,
        isSlideStop: boolean,
        highlighted: boolean,
        hitFlashed = false,
        drawShadow = true
    ): void {
        const pal = BRICK_PALETTE[color];
        const finish = BRICK_FINISHES.find((f) => f.id === finishId) ?? BRICK_FINISHES[0];
        const cs = bl.cellSize;

        const shadowTex = this.art.getSoftShadow();
        if (drawShadow && shadowTex) {
            VfxDraw.withAlpha(g, 0.45, () => {
                for (let i = 0; i < cells.length; i++) {
                    const cx = bl.gridLeft + cells[i].c * cs + ox;
                    const cy = bl.gridTop + cells[i].r * cs + oy;
                    g.drawTexture(shadowTex, cx - 3, cy + 4, cs + 6, cs + 8);
                }
            });
        }

        const baked = this.art.getConnectedPolyominoSprite(
            cells,
            cs,
            color,
            dir,
            finishId,
            isSlideStop,
            highlighted
        );
        if (baked) {
            const dx = bl.gridLeft + baked.minC * cs + ox;
            const dy = bl.gridTop + baked.minR * cs + oy;
            g.drawTexture(baked.tex, dx, dy, baked.spanW, baked.spanH + 4);
            if (hitFlashed) {
                VfxDraw.withAlpha(g, 0.72, () => {
                    for (let i = 0; i < cells.length; i++) {
                        g.drawPath(
                            bl.gridLeft + cells[i].c * cs + ox + 3,
                            bl.gridTop + cells[i].r * cs + oy + 2,
                            roundRectPath(cs - 6, cs - 8, 10),
                            { fillStyle: '#FFFBEB' }
                        );
                    }
                });
            }
        } else {
            for (let i = 0; i < cells.length; i++) {
                g.drawPath(
                    bl.gridLeft + cells[i].c * cs + ox + 3,
                    bl.gridTop + cells[i].r * cs + oy + 2,
                    roundRectPath(cs - 6, cs - 6, 10),
                    { fillStyle: hitFlashed ? '#FFFBEB' : pal.faceTop }
                );
            }
        }

        const hub = this._getPolyominoHubPixel(bl, cells, ox, oy);
        const studOffsetY = finish.hasLegoStuds ? -cs * 0.045 : -2;
        const cellScale = Math.max(0.68, Math.min(1.0, cs / 76));
        this._drawDirectionalChevronInlay(
            g,
            hub.x,
            hub.y + studOffsetY,
            dir,
            finish.giltInlay ? '#FEF08A' : pal.inlayLight,
            pal.inlayShadow,
            isSlideStop,
            (finish.hasLegoStuds ? 0.84 : 1.0) * cellScale
        );
    }

    private _getPolyominoHubPixel(
        bl: BoardLayoutMetrics,
        cells: readonly GridCoord[],
        ox: number,
        oy: number
    ): { x: number; y: number } {
        const cs = bl.cellSize;
        if (cells.length >= 3) {
            let bestIdx = -1;
            let bestDeg = -1;
            for (let i = 0; i < cells.length; i++) {
                const a = cells[i];
                let deg = 0;
                for (let j = 0; j < cells.length; j++) {
                    if (i === j) continue;
                    if (Math.abs(a.r - cells[j].r) + Math.abs(a.c - cells[j].c) === 1) deg++;
                }
                if (deg > bestDeg) {
                    bestDeg = deg;
                    bestIdx = i;
                }
            }
            if (bestIdx >= 0 && (cells.length !== 4 || bestDeg >= 2)) {
                const is2x2 =
                    cells.length === 4 &&
                    cells.every((a) => {
                        let d = 0;
                        for (const b of cells) {
                            if (Math.abs(a.r - b.r) + Math.abs(a.c - b.c) === 1) d++;
                        }
                        return d === 2;
                    });
                if (!is2x2) {
                    return {
                        x: bl.gridLeft + (cells[bestIdx].c + 0.5) * cs + ox,
                        y: bl.gridTop + (cells[bestIdx].r + 0.5) * cs + oy,
                    };
                }
            }
        }
        let sr = 0;
        let sc = 0;
        for (let i = 0; i < cells.length; i++) {
            sr += cells[i].r;
            sc += cells[i].c;
        }
        return {
            x: bl.gridLeft + (sc / cells.length + 0.5) * cs + ox,
            y: bl.gridTop + (sr / cells.length + 0.5) * cs + oy,
        };
    }

    private _drawDirectionalChevronInlay(
        g: Laya.Graphics,
        cx: number,
        cy: number,
        dir: BrickDir,
        fillHex: string,
        shadowHex: string,
        doubleChevron: boolean,
        chevronScale = 1.0
    ): void {
        const rot = dir === 0 ? 0 : dir === 1 ? Math.PI * 0.5 : dir === 2 ? Math.PI : -Math.PI * 0.5;
        const cos = Math.cos(rot) * chevronScale;
        const sin = Math.sin(rot) * chevronScale;

        // Transform polygon points directly in JS (zero g.translate/g.scale mismatch!)
        const rawPts = [0, -12, 11, 4, 5, 4, 5, 11, -5, 11, -5, 4, -11, 4];
        const pts: number[] = new Array(rawPts.length);
        for (let i = 0; i < rawPts.length; i += 2) {
            const px = rawPts[i];
            const py = rawPts[i + 1];
            pts[i] = px * cos - py * sin;
            pts[i + 1] = px * sin + py * cos;
        }

        VfxDraw.withAlpha(g, 0.45, () => {
            g.drawPoly(cx, cy + 2.2, pts, shadowHex);
        });
        VfxDraw.withAlpha(g, 0.96, () => {
            g.drawPoly(cx, cy, pts, fillHex, shadowHex, 1.5);
        });

        if (doubleChevron) {
            const rRaw = [-9, -17, 9, -17, 9, -14, -9, -14];
            const rPts: number[] = new Array(8);
            for (let i = 0; i < 8; i += 2) {
                const px = rRaw[i];
                const py = rRaw[i + 1];
                rPts[i] = px * cos - py * sin;
                rPts[i + 1] = px * sin + py * cos;
            }
            g.drawPoly(cx, cy, rPts, '#FEF08A');
        }
    }

    private _renderBlockedSweepRay(g: Laya.Graphics, model: BrickOutModel, bl: BoardLayoutMetrics): void {
        const ray = model.blockedRay;
        const alpha = Math.max(0, Math.min(1, ray.ttlSec / ray.maxTtlSec));
        const cs = bl.cellSize;
        const { dr, dc } = DIR_VECTORS[ray.dir];

        VfxDraw.withAlpha(g, alpha * 0.42, () => {
            for (let i = 0; i < ray.originCells.length; i++) {
                const st = ray.originCells[i];
                for (let step = 1; step <= ray.maxAdvanceSteps + 1; step++) {
                    const nr = st.r + dr * step;
                    const nc = st.c + dc * step;
                    if (nr < 0 || nr >= bl.rows || nc < 0 || nc >= bl.cols) break;
                    g.drawRect(bl.gridLeft + nc * cs + 8, bl.gridTop + nr * cs + 8, cs - 16, cs - 16, '#FB7185');
                }
            }
        });

        VfxDraw.withAlpha(g, alpha * 0.95, () => {
            for (let i = 0; i < ray.blockingCells.length; i++) {
                const bc = ray.blockingCells[i];
                const bx = bl.gridLeft + bc.c * cs + 3;
                const by = bl.gridTop + bc.r * cs + 3;
                g.drawPath(bx, by, roundRectPath(cs - 6, cs - 6, 10), undefined, {
                    strokeStyle: '#FFE4E6',
                    lineWidth: 3.2,
                });
            }
        });
    }

    private _renderHintTrajectory(
        g: Laya.Graphics,
        brick: LiveBrick,
        actionKind: 'exit' | 'slide',
        bl: BoardLayoutMetrics,
        time: number
    ): void {
        const center = this._getPolyominoHubPixel(bl, brick.cells, brick.offsetX, brick.offsetY);
        const { dr, dc } = DIR_VECTORS[brick.dir];
        const len = actionKind === 'exit' ? bl.cellSize * 2.4 : bl.cellSize * 1.4;
        const pulse = 0.65 + 0.3 * Math.sin(time * 7);
        VfxDraw.withAlpha(g, pulse, () => {
            VfxDraw.drawArrow(
                g,
                center.x,
                center.y,
                center.x + dc * len,
                center.y + dr * len,
                '#FACC15',
                9,
                22,
                '#422006'
            );
        });
    }

    private _drawHintBracketsOnBrick(
        g: Laya.Graphics,
        bl: BoardLayoutMetrics,
        cells: readonly GridCoord[],
        ox: number,
        oy: number
    ): void {
        let minR = Infinity;
        let maxR = -Infinity;
        let minC = Infinity;
        let maxC = -Infinity;
        for (const c of cells) {
            if (c.r < minR) minR = c.r;
            if (c.r > maxR) maxR = c.r;
            if (c.c < minC) minC = c.c;
            if (c.c > maxC) maxC = c.c;
        }
        const x0 = bl.gridLeft + minC * bl.cellSize + ox - 2;
        const y0 = bl.gridTop + minR * bl.cellSize + oy - 2;
        const x1 = bl.gridLeft + (maxC + 1) * bl.cellSize + ox + 2;
        const y1 = bl.gridTop + (maxR + 1) * bl.cellSize + oy + 2;
        const arm = 15;
        const col = '#FEF08A';
        const lw = 3.5;
        g.drawLines(0, 0, [x0, y0 + arm, x0, y0, x0 + arm, y0], col, lw);
        g.drawLines(0, 0, [x1 - arm, y0, x1, y0, x1, y0 + arm], col, lw);
        g.drawLines(0, 0, [x0, y1 - arm, x0, y1, x0 + arm, y1], col, lw);
        g.drawLines(0, 0, [x1 - arm, y1, x1, y1, x1, y1 - arm], col, lw);
    }

    private _renderExitingBrickTrailClamped(
        g: Laya.Graphics,
        eb: LiveBrick,
        bl: BoardLayoutMetrics,
        iox: number,
        ioy: number,
        minX: number,
        minY: number,
        maxX: number,
        maxY: number
    ): void {
        if (eb.animTimer <= BRICK_FEEL.SLIDE_ANTICIPATE_SEC) return;
        const { dr, dc } = DIR_VECTORS[eb.dir];
        const pal = BRICK_PALETTE[eb.color];
        const cs = bl.cellSize;
        const studOff = cs * 0.21;
        const clampX = (v: number) => Math.max(minX, Math.min(maxX, v));
        const clampY = (v: number) => Math.max(minY, Math.min(maxY, v));

        for (let i = 0; i < eb.cells.length; i++) {
            const rawX0 = bl.gridLeft + (eb.cells[i].c + 0.5) * cs + iox;
            const rawY0 = bl.gridTop + (eb.cells[i].r + 0.5) * cs + ioy;
            const tailLen = Math.min(cs * 2.8, Math.hypot(iox, ioy) + 26);
            const rawX1 = rawX0 - dc * tailLen;
            const rawY1 = rawY0 - dr * tailLen;

            const x0 = clampX(rawX0);
            const y0 = clampY(rawY0);
            const x1 = clampX(rawX1);
            const y1 = clampY(rawY1);
            if (Math.hypot(x1 - x0, y1 - y0) < 2) continue;

            VfxDraw.withAlpha(g, 0.24, () => {
                g.drawLine(x0, y0, x1, y1, pal.gateGlow, cs * 0.56);
            });
            const px = -dr * studOff;
            const py = dc * studOff;
            VfxDraw.withAlpha(g, 0.86, () => {
                g.drawLine(clampX(x0 + px), clampY(y0 + py), clampX(x1 + px), clampY(y1 + py), pal.cubeLight, 4.2);
                g.drawLine(clampX(x0 - px), clampY(y0 - py), clampX(x1 - px), clampY(y1 - py), pal.cubeLight, 4.2);
                g.drawLine(clampX(x0 + px), clampY(y0 + py), clampX(x1 + px), clampY(y1 + py), '#FFFFFF', 2.0);
                g.drawLine(clampX(x0 - px), clampY(y0 - py), clampX(x1 - px), clampY(y1 - py), '#FFFFFF', 2.0);
            });
        }
    }

    /** Persistent Twin Stud-Aligned Neon Laser Wake + Twinkling Grid Stardust across swept dark baseplate */
    private _renderLaserWakesAndStardust(
        g: Laya.Graphics,
        ctx: BrickRenderContext,
        bl: BoardLayoutMetrics
    ): void {
        const cs = bl.cellSize;
        const studOff = cs * 0.21;

        for (let i = 0; i < ctx.laserWakes.length; i++) {
            const wk = ctx.laserWakes[i];
            if (!wk.active) continue;
            const fade = Math.max(0, 1 - wk.t / wk.dur);
            if (fade <= 0.02) continue;
            const pal = BRICK_PALETTE[wk.color];

            for (let k = 0; k < wk.gateIndices.length; k++) {
                const lane = wk.gateIndices[k];
                let x1 = 0;
                let y1 = 0;
                let x2 = 0;
                let y2 = 0;

                if (wk.dir === 0) {
                    let maxR = 0;
                    for (const c of wk.originCells) if (c.c === lane && c.r > maxR) maxR = c.r;
                    x1 = bl.gridLeft + (lane + 0.5) * cs;
                    y1 = bl.gridTop + (maxR + 0.65) * cs;
                    x2 = x1;
                    y2 = bl.gridTop - 2;
                } else if (wk.dir === 2) {
                    let minR = bl.rows - 1;
                    for (const c of wk.originCells) if (c.c === lane && c.r < minR) minR = c.r;
                    x1 = bl.gridLeft + (lane + 0.5) * cs;
                    y1 = bl.gridTop + (minR + 0.35) * cs;
                    x2 = x1;
                    y2 = bl.gridTop + bl.gridH + 2;
                } else if (wk.dir === 1) {
                    let minC = bl.cols - 1;
                    for (const c of wk.originCells) if (c.r === lane && c.c < minC) minC = c.c;
                    x1 = bl.gridLeft + (minC + 0.35) * cs;
                    y1 = bl.gridTop + (lane + 0.5) * cs;
                    x2 = bl.gridLeft + bl.gridW + 2;
                    y2 = y1;
                } else {
                    let maxC = 0;
                    for (const c of wk.originCells) if (c.r === lane && c.c > maxC) maxC = c.c;
                    x1 = bl.gridLeft + (maxC + 0.65) * cs;
                    y1 = bl.gridTop + (lane + 0.5) * cs;
                    x2 = bl.gridLeft - 2;
                    y2 = y1;
                }

                VfxDraw.withAlpha(g, fade * 0.20, () => {
                    g.drawLine(x1, y1, x2, y2, pal.gateGlow, cs * 0.68);
                });

                const isVert = wk.dir === 0 || wk.dir === 2;
                const ox = isVert ? studOff : 0;
                const oy = isVert ? 0 : studOff;
                VfxDraw.withAlpha(g, fade * 0.68, () => {
                    g.drawLine(x1 - ox, y1 - oy, x2 - ox, y2 - oy, pal.particleHex, 4.6);
                    g.drawLine(x1 + ox, y1 + oy, x2 + ox, y2 + oy, pal.particleHex, 4.6);
                });
                VfxDraw.withAlpha(g, fade * 0.92, () => {
                    g.drawLine(x1 - ox, y1 - oy, x2 - ox, y2 - oy, '#FFFFFF', 2.0);
                    g.drawLine(x1 + ox, y1 + oy, x2 + ox, y2 + oy, '#FFFFFF', 2.0);
                });
            }
        }

        for (let i = 0; i < ctx.wakeSparks.length; i++) {
            const sp = ctx.wakeSparks[i];
            if (!sp.active) continue;
            const life = Math.max(0, 1 - sp.t / sp.dur);
            const twinkle = 0.5 + 0.5 * Math.sin(ctx.time * 28 + sp.phase);
            const a = life * twinkle;
            if (a <= 0.04) continue;
            VfxDraw.withAlpha(g, a, () => {
                const r = sp.size * (0.6 + life * 0.5);
                g.drawPoly(
                    sp.x,
                    sp.y,
                    [
                        0, -r * 1.4,
                        r * 0.4, -r * 0.4,
                        r * 1.4, 0,
                        r * 0.4, r * 0.4,
                        0, r * 1.4,
                        -r * 0.4, r * 0.4,
                        -r * 1.4, 0,
                        -r * 0.4, -r * 0.4,
                    ],
                    sp.color
                );
            });
        }
    }

    /** White-Hot Plasma Grinder Slit + Frothy Energy Bubbles right along active Shredder Gate Mouths! */
    private _renderShredderPlasmaMouths(
        g: Laya.Graphics,
        exiting: readonly LiveBrick[],
        bl: BoardLayoutMetrics,
        time: number
    ): void {
        const cs = bl.cellSize;
        for (let i = 0; i < exiting.length; i++) {
            const eb = exiting[i];
            if (!eb.shredActive) continue;
            const pal = BRICK_PALETTE[eb.color];

            for (let k = 0; k < eb.shredGateIndices.length; k++) {
                const idx = eb.shredGateIndices[k];
                let x1 = 0;
                let y1 = 0;
                let x2 = 0;
                let y2 = 0;

                if (eb.dir === 0) {
                    x1 = bl.gridLeft + idx * cs + 2;
                    x2 = x1 + cs - 4;
                    y1 = y2 = bl.gridTop - 3;
                } else if (eb.dir === 2) {
                    x1 = bl.gridLeft + idx * cs + 2;
                    x2 = x1 + cs - 4;
                    y1 = y2 = bl.gridTop + bl.gridH + 3;
                } else if (eb.dir === 3) {
                    y1 = bl.gridTop + idx * cs + 2;
                    y2 = y1 + cs - 4;
                    x1 = x2 = bl.gridLeft - 3;
                } else {
                    y1 = bl.gridTop + idx * cs + 2;
                    y2 = y1 + cs - 4;
                    x1 = x2 = bl.gridLeft + bl.gridW + 3;
                }

                VfxDraw.withAlpha(g, 0.78, () => {
                    g.drawLine(x1, y1, x2, y2, pal.gateGlow, 15);
                });
                g.drawLine(x1, y1, x2, y2, '#FFFFFF', 6);

                for (let bIdx = 0; bIdx < 5; bIdx++) {
                    const u = (bIdx + 0.5) / 5 + Math.sin(time * 42 + bIdx * 2.1 + idx) * 0.08;
                    const bx = x1 + (x2 - x1) * u + Math.cos(time * 55 + bIdx * 3.7) * 2.5;
                    const by = y1 + (y2 - y1) * u + Math.sin(time * 55 + bIdx * 2.9) * 2.5;
                    const br = 3.4 + ((bIdx + Math.floor(time * 30)) % 3) * 1.5;
                    g.drawCircle(bx, by, br, bIdx % 2 === 0 ? '#FFFFFF' : pal.cubeLight);
                }
            }
        }
    }

    /** 3D Tumbling LEGO Cubelet Confetti Fountain spraying outside the Shredder Gates! */
    private _renderShredCubeFountain(g: Laya.Graphics, cubes: readonly ShredCubeVfx[]): void {
        for (let i = 0; i < cubes.length; i++) {
            const c = cubes[i];
            if (!c.active) continue;
            const life = Math.max(0, 1 - c.t / c.dur);
            if (life <= 0.02) continue;

            const s = c.size * (0.58 + life * 0.55);
            const alpha = life > 0.25 ? 1 : life / 0.25;
            const cos = Math.cos(c.angle);
            const sin = Math.sin(c.angle);
            const hs = s * 0.5;

            // Rotated 2.5D extruded plastic cubelet computed in pure coords (fast batching, zero matrix bug!)
            const quad = (ox: number, oy: number, qw: number, qh: number): number[] => {
                const x0 = -hs + ox;
                const y0 = -hs + oy;
                const x1 = x0 + qw;
                const y1 = y0 + qh;
                return [
                    x0 * cos - y0 * sin, x0 * sin + y0 * cos,
                    x1 * cos - y0 * sin, x1 * sin + y0 * cos,
                    x1 * cos - y1 * sin, x1 * sin + y1 * cos,
                    x0 * cos - y1 * sin, x0 * sin + y1 * cos,
                ];
            };

            VfxDraw.withAlpha(g, alpha, () => {
                g.drawPoly(c.x + 1.5, c.y + 2.0, quad(0, 0, s, s), c.darkHex);
                g.drawPoly(c.x, c.y, quad(0, 0, s, s), c.faceHex);
                g.drawPoly(c.x, c.y, quad(0, 0, s * 0.86, Math.max(1.6, s * 0.3)), c.lightHex);
            });
        }
    }

    private _drawPolyominoMarchingAnts(
        g: Laya.Graphics,
        bl: BoardLayoutMetrics,
        cells: readonly GridCoord[],
        ox: number,
        oy: number,
        time: number
    ): void {
        const cs = bl.cellSize;
        const hasCell = (r: number, c: number): boolean => {
            for (let i = 0; i < cells.length; i++) {
                if (cells[i].r === r && cells[i].c === c) return true;
            }
            return false;
        };

        const dashPeriod = 16;
        const dashOn = 9;
        const phase = (time * 68) % dashPeriod;

        const drawDashedSegment = (x1: number, y1: number, x2: number, y2: number): void => {
            const dx = x2 - x1;
            const dy = y2 - y1;
            const len = Math.hypot(dx, dy);
            if (len < 2) return;
            const ux = dx / len;
            const uy = dy / len;
            let dist = -phase;
            while (dist < len) {
                const s0 = Math.max(0, dist);
                const s1 = Math.min(len, dist + dashOn);
                if (s1 > s0 + 0.5) {
                    g.drawLine(x1 + ux * s0, y1 + uy * s0, x1 + ux * s1, y1 + uy * s1, '#FFFBEB', 3.4);
                }
                const g0 = Math.max(0, dist + dashOn);
                const g1 = Math.min(len, dist + dashPeriod);
                if (g1 > g0 + 0.5) {
                    g.drawLine(x1 + ux * g0, y1 + uy * g0, x1 + ux * g1, y1 + uy * g1, '#FACC15', 2.4);
                }
                dist += dashPeriod;
            }
        };

        const pad = 2;
        for (let i = 0; i < cells.length; i++) {
            const { r, c } = cells[i];
            const x0 = bl.gridLeft + c * cs + ox + pad;
            const x1 = bl.gridLeft + (c + 1) * cs + ox - pad;
            const y0 = bl.gridTop + r * cs + oy + pad;
            const y1 = bl.gridTop + (r + 1) * cs + oy - pad;

            if (!hasCell(r - 1, c)) drawDashedSegment(x0, y0, x1, y0);
            if (!hasCell(r, c + 1)) drawDashedSegment(x1, y0, x1, y1);
            if (!hasCell(r + 1, c)) drawDashedSegment(x1, y1, x0, y1);
            if (!hasCell(r, c - 1)) drawDashedSegment(x0, y1, x0, y0);
        }
    }

    /** Pure Animated Visual Gesture Guide on Lv.1 — ZERO instructional text wall! */
    private _renderTutorialPrompt(
        g: Laya.Graphics,
        model: BrickOutModel,
        _chrome: UiChromeTokens,
        time: number
    ): void {
        const target = model.getTutorialTargetBrick();
        if (!target) return;
        const bl = model.boardLayout;
        const hub = this._getPolyominoHubPixel(bl, target.cells, 0, 0);
        const { dr, dc } = DIR_VECTORS[target.dir];
        const cs = bl.cellSize;

        // 1. Pulsing champagne-gold selection brackets on the exact target brick
        const brPulse = 0.72 + 0.28 * Math.sin(time * 6.5);
        VfxDraw.withAlpha(g, brPulse, () => {
            this._drawHintBracketsOnBrick(g, bl, target.cells, 0, 0);
        });

        // 2. Compute slide corridor distance straight toward the matching color gate
        const maxDist = Math.min(cs * 1.85, 138);
        const rot = target.dir === 0 ? 0 : target.dir === 1 ? Math.PI * 0.5 : target.dir === 2 ? Math.PI : -Math.PI * 0.5;
        const cos = Math.cos(rot);
        const sin = Math.sin(rot);

        // 3. Cascading luminous golden directional chevrons pointing toward matching gate
        const chevRaw = [-10, 5, 0, -6, 10, 5];
        for (let k = 0; k < 3; k++) {
            const dist = cs * 0.48 + k * 28;
            const cx = hub.x + dc * dist;
            const cy = hub.y + dr * dist;
            const wave = 0.25 + 0.75 * Math.pow(Math.max(0, Math.sin(time * 4.8 - k * 0.85)), 1.6);
            const pts: number[] = [];
            for (let p = 0; p < chevRaw.length; p += 2) {
                pts.push(cx + chevRaw[p] * cos - chevRaw[p + 1] * sin);
                pts.push(cy + chevRaw[p] * sin + chevRaw[p + 1] * cos);
            }
            VfxDraw.withAlpha(g, wave, () => {
                g.drawLines(0, 0, pts, '#1C1003', 6.5);
                g.drawLines(0, 0, pts, '#FFF3B0', 3.4);
            });
        }

        // 4. Smoothly Gliding Luminous Touch-Bead + Concentric Tap-Down Ripple
        const cycle = (time * 0.82) % 1;
        const tapPhase = Math.min(1, cycle / 0.25);
        const slideT = cycle < 0.22 ? 0 : Math.min(1, (cycle - 0.22) / 0.58);
        const easeSlide = 1 - Math.pow(1 - slideT, 2.4);
        const fadeOut = cycle > 0.82 ? Math.max(0, 1 - (cycle - 0.82) / 0.18) : Math.min(1, cycle / 0.12);

        // Soft star-glint accent at brick hub (ZERO expanding circle ring!)
        const sparkTex = this.art.getParticleSprite('spark');
        if (sparkTex && cycle < 0.45) {
            const ripU = cycle / 0.45;
            const spS = 38 * Math.sin(ripU * Math.PI);
            if (spS > 4) {
                g.drawTexture(sparkTex, hub.x - spS * 0.5, hub.y - spS * 0.5, spS, spS, null, (1 - ripU) * 0.85, '#FFF3B0');
            }
        }

        const fx = hub.x + dc * maxDist * easeSlide;
        const fy = hub.y + dr * maxDist * easeSlide;
        VfxDraw.withAlpha(g, fadeOut, () => {
            // Soft golden glide wake behind fingertip bead
            if (easeSlide > 0.05) {
                VfxDraw.withAlpha(g, 0.35, () => {
                    g.drawLine(hub.x, hub.y, fx, fy, '#FDE047', 12);
                });
            }
            // Sculpted champagne-gold touch medallion bead
            const r = 16 - tapPhase * 2.5 + easeSlide * 2;
            VfxDraw.drawGlowCircle(g, fx, fy, r + 10, '#FACC15', 0.42);
            g.drawCircle(fx, fy + 2.5, r, 'rgba(6, 10, 22, 0.48)');
            g.drawCircle(fx, fy, r, '#FFFDF5', '#D4A552', 2.8);
            g.drawCircle(fx, fy, r * 0.45, '#F59E0B');
        });
    }

    // =========================================================================
    // BOTTOM 3D SQUIRCLE BOOSTER PEDESTAL DOCK (Royal Match / Color Block Jam Style!)
    // =========================================================================

    private _renderBottomBoosterDock(g: Laya.Graphics, ctx: BrickRenderContext, chrome: UiChromeTokens): void {
        const { model, safeBottom } = ctx;
        const allowHits = ctx.activeModal === 'none' && model.phase === 'play';
        const dockY = Math.min(LAYOUT.dockY - 12, DESIGN_H - 160 - safeBottom);
        const kinds: readonly BoosterKind[] = ['hint', 'hammer', 'sweep'];
        const labelsZh: Record<BoosterKind, string> = { hint: '提示', hammer: '敲碎', sweep: '清场' };
        const pedW = 148;
        const pedH = 116;
        const gap = 36;
        const totalRowW = pedW * 3 + gap * 2; // 516
        const startX = (DESIGN_W - totalRowW) * 0.5;

        // Grounded Translucent Royal-Navy Booster Tray Shelf (Color Block Jam / Screw Jam Style!)
        const trayX = startX - 30;
        const trayW = totalRowW + 60;
        const trayY = dockY - 12;
        const trayH = pedH + 34;
        VfxDraw.withAlpha(g, 0.52, () => {
            g.drawPath(trayX, trayY, roundRectPath(trayW, trayH, 34), { fillStyle: '#0D2461' }, {
                strokeStyle: '#7CC6FF',
                lineWidth: 2.5,
            });
        });

        for (let i = 0; i < kinds.length; i++) {
            const kind = kinds[i];
            const spec = BOOSTER_CATALOG[kind];
            const count = model.profile.boosters[kind];
            const locked =
                model.profile.highestLevelCleared + 1 < spec.unlockLevel &&
                model.levelConfig.levelId < spec.unlockLevel;
            const armed = kind === 'hammer' && model.hammerArmed;
            const hitId = `booster_${kind}`;
            const pressed = ctx.pressedId === hitId;
            const bx = startX + i * (pedW + gap);
            const by = dockY + (pressed ? 3.5 : 0);

            // 1. Bright Glossy Cream-White 3D Candy Toy Pedestal
            const pedTex = this.art.get3DBoosterPedestalTex(pedW, pedH, armed, locked);
            if (pedTex) {
                g.drawTexture(pedTex, bx, by, pedW, pedH + 14);
            }

            // 2. Oversized Vibrant Sculpted Booster Icon
            const icTex = this.art.getUiIcon(kind);
            if (icTex) {
                VfxDraw.withAlpha(g, locked ? 0.42 : 1, () => {
                    g.drawTexture(icTex, bx + (pedW - 68) * 0.5, by + 8, 68, 68);
                });
            }

            // 3. Big Bold Bottom Label (`提示` / `敲碎` / `清场` or `Lv.4` or `× 取消`)
            if (locked) {
                const lockIc = this.art.getUiIcon('lock');
                if (lockIc) g.drawTexture(lockIc, bx + 26, by + pedH - 36, 26, 26);
                this._drawDisplayText(g, `Lv.${spec.unlockLevel}`, bx + pedW * 0.5 + 14, by + pedH - 22, 19, '#FFFFFF', '#DCEEFF', '#1B2D52', '#0D1933', 3.4, 1.4);
            } else if (armed) {
                this._drawDisplayText(g, '× 取消', bx + pedW * 0.5, by + pedH - 22, 21, '#FFFFFF', '#FFE4E8', '#5C0414', '#38020B', 4.0, 1.8);
            } else {
                this._drawCreamText(g, labelsZh[kind], bx + pedW * 0.5, by + pedH - 21, 21, '#123175', 'center');
            }

            // 4. Oversized Juicy Candy-Green (or Sunny-Gold `+`) Count Bubble on Top-Right Corner
            if (!locked) {
                const bcx = bx + pedW - 6;
                const bcy = by + 8;
                const hasStock = count > 0;
                const bR = hasStock || !ctx.isSteamPremium ? 20 : 22;
                g.drawCircle(bcx, bcy + 2.5, bR + 1.5, '#091E54');
                g.drawCircle(bcx, bcy, bR, hasStock ? '#22C944' : '#FFA812', '#FFFFFF', 2.8);
                const bubbleLabel = hasStock
                    ? `${count}`
                    : ctx.isSteamPremium
                      ? `${BRICK_RULES.boosterCoinCost[kind]}`
                      : '+';
                this._drawDisplayText(
                    g,
                    bubbleLabel,
                    bcx,
                    bcy - (bubbleLabel === '+' ? 1 : 0),
                    bubbleLabel === '+' ? 26 : bubbleLabel.length >= 3 ? 15 : 21,
                    '#FFFFFF',
                    '#FFFCE0',
                    hasStock ? '#075417' : '#783600',
                    hasStock ? '#04330D' : '#4A2000',
                    3.6,
                    1.6
                );
            }

            if (allowHits && !locked) {
                ctx.registerHit(hitId, bx - 10, dockY - 6, pedW + 20, pedH + 26, () => ctx.onUseBooster(kind));
            }
        }
        void chrome;
    }

    // =========================================================================
    // 3D ROYAL MOLDED MODALS (Royal Match Cobalt + Gold Collar + Warm Cream-White Sheet!)
    // =========================================================================

    private _drawRoyalModalShell(
        g: Laya.Graphics,
        ctx: BrickRenderContext,
        mx: number,
        my: number,
        mw: number,
        mh: number,
        title: string,
        ribbonVariant: 'crimson' | 'gold' | 'azure',
        onClose?: () => void
    ): void {
        const casing =
            ribbonVariant === 'crimson'
                ? { top: '#E83354', bot: '#B51635', lip: '#6E081C' }
                : { top: '#3B8DF8', bot: '#1C56C7', lip: '#0E3180' };

        const shellTex = this.art.get3DModalShellTex(
            mw,
            mh,
            casing.top,
            casing.bot,
            casing.lip,
            '#FFFDF8',
            '#FFF3DB'
        );
        if (shellTex) {
            g.drawTexture(shellTex, mx, my, mw, mh + 20);
        }

        // Plump Glossy 3D Candy Header Ribbon Plaque
        const ribbonW = onClose ? Math.min(mw - 124, 428) : Math.min(mw - 68, 452);
        const ribbonH = 64;
        const ribTex = this.art.get3DRibbonBannerTex(ribbonW, ribbonH, ribbonVariant);
        if (ribTex) {
            g.drawTexture(ribTex, (DESIGN_W - ribbonW) * 0.5, my - 28, ribbonW, ribbonH + 14);
        }
        const titleSize = title.length >= 10 ? 25 : 30;
        this._drawDisplayText(
            g,
            title,
            DESIGN_W * 0.5,
            my + 3,
            titleSize,
            '#FFFFFF',
            '#FFF9DB',
            ribbonVariant === 'crimson' ? '#630719' : ribbonVariant === 'gold' ? '#783600' : '#092363',
            '#061238',
            5.0,
            2.8
        );

        // Big Juicy Glossy Red `×` Close Button on upper-right corner
        if (onClose) {
            const cx = mx + mw - 44;
            const cy = my - 18;
            this._drawCommercialButton(g, cx, cy, 56, 54, 'danger', '×', undefined, ctx.pressedId === 'modal_close', ctx.time, false);
            ctx.registerHit('modal_close', cx - 10, cy - 10, 76, 74, onClose);
        }
    }

    /** Crisp High-Contrast Warm Ivory-White / Mint / Gold Card inside Royal Modal Sheet */
    private _drawCreamCard(
        g: Laya.Graphics,
        x: number,
        y: number,
        w: number,
        h: number,
        radius: number,
        tone: 'cream' | 'mint' | 'gold' = 'cream'
    ): void {
        const p =
            tone === 'mint'
                ? { top: '#F0FFF6', bot: '#D2F7E2', lip: '#3DA669', rTop: '#A4EDBE', rBot: '#46B875', contour: '#1A6638' }
                : tone === 'gold'
                  ? { top: '#FFFDF2', bot: '#FFE8A8', lip: '#C48216', rTop: '#FFF5CC', rBot: '#E8A525', contour: '#754604' }
                  : { top: '#FFFFFF', bot: '#F7EFE0', lip: '#C4A87E', rTop: '#FFFFFF', rBot: '#DEC49C', contour: '#85653B' };

        const tex = this.art.get3DCushionCardTex(
            w,
            h,
            radius,
            p.top,
            p.bot,
            p.lip,
            p.rTop,
            p.rBot,
            4,
            2.6,
            false,
            p.contour
        );
        if (tex) {
            g.drawTexture(tex, x, y, Math.round(w), Math.round(h) + 10);
        }
    }

    /** Warm Caramel Recessed Well / Track inside Ivory-Cream Modal Sheet */
    private _drawCreamInsetWell(
        g: Laya.Graphics,
        x: number,
        y: number,
        w: number,
        h: number,
        radius: number
    ): void {
        const tex = this.art.get3DSunkenSlotTex(
            w,
            h,
            radius,
            '#DFCBA8',
            '#EFE0C2',
            'rgba(255, 255, 255, 0.95)',
            'rgba(110, 68, 20, 0.25)'
        );
        if (tex) {
            g.drawTexture(tex, x, y, Math.round(w), Math.round(h) + 3);
        }
    }

    /** Crisp Heavy Rounded Casual Typography on Warm Ivory-Cream Cards */
    private _drawCreamText(
        g: Laya.Graphics,
        text: string,
        x: number,
        cy: number,
        size: number,
        color: string,
        align: 'left' | 'center' | 'right'
    ): void {
        const px = Math.max(12, Math.round(size));
        const ty = cy - px * 0.54;
        const font = `900 ${px}px ${resolveBrickFontFor(text)}`;
        VfxDraw.withAlpha(g, 0.65, () => {
            g.fillText(text, x, ty + 1.2, font, '#FFFFFF', align);
        });
        g.fillText(text, x, ty, font, color, align);
    }

    private _renderWorkshopModal(
        g: Laya.Graphics,
        ctx: BrickRenderContext,
        _theme: WorkshopThemeSpec,
        _chrome: UiChromeTokens
    ): void {
        const mw = 648;
        const mh = 946;
        const mx = (DESIGN_W - mw) * 0.5;
        const my = (DESIGN_H - mh) * 0.5;
        const p = ctx.model.profile;
        const coinTex = this.art.getCoinIcon();
        const boltTex = this.art.getUiIcon('bolt');

        this._drawRoyalModalShell(g, ctx, mx, my, mw, mh, '工坊', 'gold', () =>
            ctx.onOpenModal('none')
        );

        // Warm Caramel Segmented Sub-Tab Tray: [🎨] 棋匣 | [🧱] 材质
        const tabY = my + 54;
        const isThemes = ctx.workshopTab === 'themes';
        this._drawCreamInsetWell(g, mx + 36, tabY - 6, mw - 72, 62, 22);
        this._drawCommercialButton(
            g,
            mx + 44,
            tabY,
            272,
            48,
            isThemes ? 'amber' : 'ghost',
            '棋匣',
            undefined,
            false,
            ctx.time,
            false,
            'workshop'
        );
        this._drawCommercialButton(
            g,
            mx + 332,
            tabY,
            272,
            48,
            !isThemes ? 'amber' : 'ghost',
            '材质',
            undefined,
            false,
            ctx.time,
            false,
            'cube'
        );
        ctx.registerHit('ws_tab_themes', mx + 44, tabY, 272, 52, () => ctx.onSetWorkshopTab('themes'));
        ctx.registerHit('ws_tab_finishes', mx + 332, tabY, 272, 52, () => ctx.onSetWorkshopTab('finishes'));

        const listY = tabY + 68;
        if (isThemes) {
            for (let i = 0; i < WORKSHOP_THEMES.length; i++) {
                const sp = WORKSHOP_THEMES[i];
                const ry = listY + i * 115;
                const unlocked = p.unlockedThemes.includes(sp.id);
                const equipped = p.equippedTheme === sp.id;

                this._drawCreamCard(g, mx + 32, ry, mw - 64, 100, 20, equipped ? 'mint' : 'cream');

                // Miniature 3D Rounded Toy Board & Mini LEGO Brick Swatch
                const swX = mx + 48;
                const swY = ry + 12;
                this._drawCreamInsetWell(g, swX - 2, swY - 2, 80, 80, 18);
                g.drawPath(swX + 2, swY + 2, roundRectPath(72, 72, 14), { fillStyle: sp.boardFrameInner });
                g.drawPath(swX + 8, swY + 8, roundRectPath(60, 60, 9), { fillStyle: sp.boardWellBg });
                g.drawPath(swX + 12, swY + 12, roundRectPath(25, 25, 4), { fillStyle: sp.cellEven });
                g.drawPath(swX + 39, swY + 12, roundRectPath(25, 25, 4), { fillStyle: sp.cellOdd });
                g.drawPath(swX + 12, swY + 39, roundRectPath(25, 25, 4), { fillStyle: sp.cellOdd });
                g.drawPath(swX + 39, swY + 39, roundRectPath(25, 25, 4), { fillStyle: sp.cellEven });
                const miniCol = BRICK_COLORS[i % 4];
                g.drawPath(swX + 16, swY + 2.5, roundRectPath(44, 4.5, 2), { fillStyle: BRICK_PALETTE[miniCol].gateGlow });
                g.drawPath(swX + 23, swY + 23, roundRectPath(30, 30, 7), { fillStyle: BRICK_PALETTE[miniCol].faceTop });
                g.drawCircle(swX + 38, swY + 37, 7.5, BRICK_PALETTE[miniCol].studTop, 'rgba(255,255,255,0.6)', 1.2);

                // Clean Bold Title + Pure Icon Perk Chips
                this._drawCreamText(g, sp.nameZh, mx + 144, ry + 32, 22, '#102A66', 'left');
                let chipX = mx + 144;
                const chipY = ry + 56;
                if (sp.bonusStartFlow > 0) {
                    g.drawPath(chipX, chipY, roundRectPath(96, 28, 14), { fillStyle: '#D1FAE5' }, { strokeStyle: '#34D399', lineWidth: 1.5 });
                    if (boltTex) g.drawTexture(boltTex, chipX + 7, chipY + 4, 20, 20);
                    this._drawCreamText(g, `+${sp.bonusStartFlow}%`, chipX + 58, chipY + 14, 15, '#065F46', 'center');
                    chipX += 104;
                }
                if (sp.bonusCoinPct > 0) {
                    g.drawPath(chipX, chipY, roundRectPath(96, 28, 14), { fillStyle: '#FEF3C7' }, { strokeStyle: '#F59E0B', lineWidth: 1.5 });
                    if (coinTex) g.drawTexture(coinTex, chipX + 7, chipY + 4, 20, 20);
                    this._drawCreamText(g, `+${sp.bonusCoinPct}%`, chipX + 58, chipY + 14, 15, '#92400E', 'center');
                    chipX += 104;
                }
                if (sp.bonusStartFlow === 0 && sp.bonusCoinPct === 0) {
                    g.drawPath(chipX, chipY, roundRectPath(90, 28, 14), { fillStyle: '#E0F2FE' }, { strokeStyle: '#38BDF8', lineWidth: 1.5 });
                    this._drawCreamText(g, '★ 经典', chipX + 45, chipY + 14, 15, '#0369A1', 'center');
                }

                const btnX = mx + mw - 170;
                const variant: ButtonVariant = equipped
                    ? 'primary'
                    : unlocked
                      ? 'accent'
                      : p.coins >= sp.priceCoins
                        ? 'amber'
                        : 'ghost';
                const btnLabel = equipped ? '✓' : unlocked ? '装备' : `${sp.priceCoins}`;
                this._drawCommercialButton(
                    g,
                    btnX,
                    ry + 23,
                    118,
                    50,
                    variant,
                    btnLabel,
                    undefined,
                    false,
                    ctx.time,
                    false,
                    !equipped && !unlocked ? 'coin' : undefined
                );
                ctx.registerHit(`theme_${sp.id}`, btnX, ry + 18, 118, 60, () => ctx.onSelectTheme(sp.id));
            }
        } else {
            for (let i = 0; i < BRICK_FINISHES.length; i++) {
                const fp = BRICK_FINISHES[i];
                const ry = listY + i * 134;
                const unlocked = p.unlockedFinishes.includes(fp.id);
                const equipped = p.equippedFinish === fp.id;

                this._drawCreamCard(g, mx + 32, ry, mw - 64, 118, 22, equipped ? 'mint' : 'cream');

                this._draw3DSunkenSlot(g, mx + 48, ry + 17, 84, 84, 20, '#1D49A8', '#123175', 'rgba(255,255,255,0.9)');
                const sampleBl: BoardLayoutMetrics = {
                    rows: 1,
                    cols: 1,
                    cellSize: 68,
                    gridW: 68,
                    gridH: 68,
                    gridLeft: mx + 56,
                    gridTop: ry + 25,
                    frameLeft: 0,
                    frameTop: 0,
                    frameW: 0,
                    frameH: 0,
                };
                this._drawPolyominoBody(
                    g,
                    sampleBl,
                    [{ r: 0, c: 0 }],
                    BRICK_COLORS[i % 4],
                    (i % 4) as BrickDir,
                    0,
                    0,
                    fp.id,
                    false,
                    false,
                    false,
                    false
                );

                this._drawCreamText(g, fp.nameZh, mx + 150, ry + 39, 22, '#102A66', 'left');
                // Pure Visual Material Feature Chips (ZERO prose descriptions!)
                const tags: Array<{ text: string; bg: string; stroke: string; col: string }> = [];
                if (fp.hasLegoStuds) tags.push({ text: '● 凸粒', bg: '#E0F2FE', stroke: '#7DD3FC', col: '#0369A1' });
                if (fp.woodGrainAlpha > 0) tags.push({ text: '◆ 木纹', bg: '#FEF3C7', stroke: '#FCD34D', col: '#92400E' });
                if (fp.giltInlay) tags.push({ text: '★ 鎏金', bg: '#FEF3C7', stroke: '#F59E0B', col: '#92400E' });
                if (fp.glossAlpha >= 0.4) tags.push({ text: '◆ 高透', bg: '#EDE9FE', stroke: '#C4B5FD', col: '#5B21B6' });
                let tx = mx + 150;
                for (const tg of tags.slice(0, 3)) {
                    g.drawPath(tx, ry + 64, roundRectPath(74, 26, 13), { fillStyle: tg.bg }, { strokeStyle: tg.stroke, lineWidth: 1 });
                    this._drawCreamText(g, tg.text, tx + 37, ry + 77, 12, tg.col, 'center');
                    tx += 82;
                }

                const btnX = mx + mw - 170;
                const variant: ButtonVariant = equipped
                    ? 'primary'
                    : unlocked
                      ? 'accent'
                      : p.coins >= fp.priceCoins
                        ? 'amber'
                        : 'ghost';
                const btnLabel = equipped ? '✓' : unlocked ? '装备' : `${fp.priceCoins}`;
                this._drawCommercialButton(
                    g,
                    btnX,
                    ry + 32,
                    118,
                    52,
                    variant,
                    btnLabel,
                    undefined,
                    false,
                    ctx.time,
                    false,
                    !equipped && !unlocked ? 'coin' : undefined
                );
                ctx.registerHit(`finish_${fp.id}`, btnX, ry + 26, 118, 64, () => ctx.onSelectFinish(fp.id));
            }
        }

        // Compact Wallet Footer Pill: [🪙] 217
        const footW = 178;
        const footX = DESIGN_W * 0.5 - footW * 0.5;
        const footY = my + mh - 70;
        this._drawCreamInsetWell(g, footX, footY, footW, 44, 22);
        if (coinTex) g.drawTexture(coinTex, footX - 6, footY - 3, 50, 50);
        this._drawCreamText(g, `${p.coins}`, footX + footW * 0.5 + 16, footY + 22, 23, '#4A2806', 'center');
    }

    private _renderCodexModal(
        g: Laya.Graphics,
        ctx: BrickRenderContext,
        _theme: WorkshopThemeSpec,
        chrome: UiChromeTokens
    ): void {
        const mw = 648;
        const mh = 876;
        const mx = (DESIGN_W - mw) * 0.5;
        const my = (DESIGN_H - mh) * 0.5;
        const p = ctx.model.profile;
        const unlockedCount = getUnlockedCodexCount(p);
        const coinTex = this.art.getCoinIcon();
        const lockTex = this.art.getUiIcon('lock');

        this._drawRoyalModalShell(
            g,
            ctx,
            mx,
            my,
            mw,
            mh,
            `图鉴  ${unlockedCount}/${CODEX_ENTRIES.length}`,
            'azure',
            () => ctx.onOpenModal('none')
        );

        // 3 Compact Icon-First Milestone Chest Cards (584 = 3*186 + 2*13!)
        const msY = my + 56;
        const msW = 186;
        const chestTex = this.art.getUiIcon('chest');
        for (let i = 0; i < CODEX_MILESTONES.length; i++) {
            const ms = CODEX_MILESTONES[i];
            const bx = mx + 32 + i * (msW + 13);
            const claimed = p.claimedCodexMilestones.includes(ms.id);
            const claimable = !claimed && unlockedCount >= ms.requiredCount;
            this._drawCreamCard(g, bx, msY, msW, 82, 18, claimable ? 'gold' : claimed ? 'mint' : 'cream');
            if (chestTex) {
                VfxDraw.withAlpha(g, claimed ? 0.65 : 1, () => {
                    g.drawTexture(chestTex, bx + 12, msY + 18, 44, 44);
                });
            }
            this._drawCreamText(g, `${ms.requiredCount} / ${CODEX_ENTRIES.length}`, bx + 64, msY + 28, 15, '#2C1806', 'left');
            if (claimed) {
                this._drawCreamText(g, '✓', bx + 66, msY + 55, 16, '#0D7A49', 'left');
            } else {
                if (coinTex) g.drawTexture(coinTex, bx + 62, msY + 44, 20, 20);
                this._drawCreamText(
                    g,
                    `+${ms.rewardCoins}`,
                    bx + 86,
                    msY + 54,
                    14,
                    claimable ? '#B45309' : '#6E4E2E',
                    'left'
                );
            }
            if (claimable) {
                ctx.registerHit(`ms_${ms.id}`, bx, msY, msW, 84, () => ctx.onClaimCodexMilestone(ms.id));
            }
        }

        // 2 + 2 + 1 Visual Museum Specimen Gallery (ZERO 25-character prose essays!)
        const page = ctx.codexPage === 1 ? 1 : 0;
        const slice = CODEX_ENTRIES.slice(page * 5, page * 5 + 5);
        const startY = msY + 100;
        const cellW = 284;
        const cellH = 186;

        for (let i = 0; i < slice.length; i++) {
            const entry = slice[i];
            const count = p.codexCounts[entry.id] ?? 0;
            const seen = count > 0;
            const isSpotlight = i === 4;

            if (!isSpotlight) {
                const col = i % 2;
                const row = Math.floor(i / 2);
                const cx = mx + 32 + col * (cellW + 16);
                const cy = startY + row * (cellH + 16);
                this._drawCreamCard(g, cx, cy, cellW, cellH, 22, seen ? 'cream' : 'cream');

                const wellS = 90;
                const wellX = cx + (cellW - wellS) * 0.5;
                const wellY = cy + 26;
                if (seen) {
                    this._draw3DSunkenSlot(g, wellX, wellY, wellS, wellS, 22, '#1D49A8', '#123175', 'rgba(255,255,255,0.9)');
                    this._drawCodexEntryIcon(g, entry.id, wellX + wellS * 0.5, wellY + wellS * 0.5, entry.accentHex);
                    g.drawPath(cx + cellW - 76, cy + 14, roundRectPath(62, 26, 13), { fillStyle: '#D1FAE5' });
                    this._drawCreamText(g, `×${count}`, cx + cellW - 45, cy + 27, 15, '#065F46', 'center');
                } else {
                    this._drawCreamInsetWell(g, wellX, wellY, wellS, wellS, 22);
                    if (lockTex) {
                        VfxDraw.withAlpha(g, 0.45, () => {
                            g.drawTexture(lockTex, wellX + 21, wellY + 21, 48, 48);
                        });
                    }
                }
                this._drawCreamText(
                    g,
                    seen ? entry.nameZh : '???',
                    cx + cellW * 0.5,
                    cy + 148,
                    20,
                    seen ? '#102A66' : '#94A3B8',
                    'center'
                );
            } else {
                // 5th Entry: Full-Width Flagship Museum Spotlight Card
                const sx = mx + 32;
                const sy = startY + 2 * (cellH + 16);
                const sw = mw - 64;
                const sh = 148;
                this._drawCreamCard(g, sx, sy, sw, sh, 22, seen ? 'gold' : 'cream');

                const wellS = 96;
                const wellX = sx + 26;
                const wellY = sy + (sh - wellS) * 0.5;
                if (seen) {
                    this._draw3DSunkenSlot(g, wellX, wellY, wellS, wellS, 24, '#1D49A8', '#123175', 'rgba(255,255,255,0.9)');
                    this._drawCodexEntryIcon(g, entry.id, wellX + wellS * 0.5, wellY + wellS * 0.5, entry.accentHex);
                    g.drawPath(sx + sw - 96, sy + (sh - 34) * 0.5, roundRectPath(74, 34, 17), { fillStyle: '#D1FAE5' });
                    this._drawCreamText(g, `×${count}`, sx + sw - 59, sy + sh * 0.5, 17, '#065F46', 'center');
                } else {
                    this._drawCreamInsetWell(g, wellX, wellY, wellS, wellS, 22);
                    if (lockTex) {
                        VfxDraw.withAlpha(g, 0.45, () => {
                            g.drawTexture(lockTex, wellX + 24, wellY + 24, 48, 48);
                        });
                    }
                }
                this._drawCreamText(
                    g,
                    seen ? entry.nameZh : '???',
                    sx + 148,
                    sy + sh * 0.5,
                    24,
                    seen ? '#102A66' : '#94A3B8',
                    'left'
                );
            }
        }

        const pgY = my + mh - 80;
        this._drawCommercialButton(
            g,
            mx + 92,
            pgY,
            216,
            50,
            page === 0 ? 'amber' : 'ghost',
            '积木',
            undefined,
            false,
            ctx.time,
            false,
            'cube'
        );
        this._drawCommercialButton(
            g,
            mx + 340,
            pgY,
            216,
            50,
            page === 1 ? 'amber' : 'ghost',
            '机关',
            undefined,
            false,
            ctx.time,
            false,
            'settings'
        );
        ctx.registerHit('codex_p0', mx + 92, pgY, 216, 54, () => ctx.onSetCodexPage(0));
        ctx.registerHit('codex_p1', mx + 340, pgY, 216, 54, () => ctx.onSetCodexPage(1));
    }

    private _drawCodexEntryIcon(g: Laya.Graphics, id: string, cx: number, cy: number, accent: string): void {
        if (id === 'stone_pillar') {
            const tex = this.art.getStonePillar();
            if (tex) g.drawTexture(tex, cx - 22, cy - 22, 44, 44);
            return;
        }
        if (id === 'brass_key_lock') {
            const tex = this.art.getKeyBadge();
            if (tex) g.drawTexture(tex, cx - 22, cy - 22, 44, 44);
            return;
        }
        if (id === 'ice_crystal') {
            g.drawPath(cx - 19, cy - 19, roundRectPath(38, 38, 9), { fillStyle: '#0284C7' }, {
                strokeStyle: '#E0F2FE',
                lineWidth: 2.5,
            });
            g.drawCircle(cx, cy, 8, '#BAE6FD', '#FFFFFF', 1.2);
            return;
        }
        if (id === 'segmented_gate') {
            g.drawPath(cx - 22, cy - 7, roundRectPath(20, 14, 4), { fillStyle: '#FF2B4E' });
            g.drawPath(cx + 2, cy - 7, roundRectPath(20, 14, 4), { fillStyle: '#3B4B8E' });
            return;
        }

        // Miniature 3D LEGO-studded polyomino shape icon!
        const drawStudCell = (x: number, y: number, s: number, col: string) => {
            g.drawPath(x, y, roundRectPath(s, s, Math.max(3, s * 0.24)), { fillStyle: col }, {
                strokeStyle: 'rgba(255,255,255,0.65)',
                lineWidth: 1,
            });
            g.drawCircle(x + s * 0.5, y + s * 0.48, s * 0.25, '#FFFFFF');
        };
        if (id === 'cube_1x1') {
            drawStudCell(cx - 15, cy - 15, 30, accent);
        } else if (id === 'bar_1x2' || id === 'slide_rail') {
            drawStudCell(cx - 22, cy - 11, 21, accent);
            drawStudCell(cx + 1, cy - 11, 21, accent);
            if (id === 'slide_rail') {
                g.drawLine(cx - 19, cy - 5, cx + 19, cy - 5, '#FEF08A', 2);
                g.drawLine(cx - 19, cy + 5, cx + 19, cy + 5, '#FEF08A', 2);
            }
        } else if (id === 'beam_1x3') {
            drawStudCell(cx - 24, cy - 8, 15, accent);
            drawStudCell(cx - 7.5, cy - 8, 15, accent);
            drawStudCell(cx + 9, cy - 8, 15, accent);
        } else if (id === 'corner_l3') {
            drawStudCell(cx - 18, cy - 18, 17, accent);
            drawStudCell(cx - 18, cy + 1, 17, accent);
            drawStudCell(cx + 1, cy + 1, 17, accent);
        } else {
            drawStudCell(cx - 18, cy - 18, 17, accent);
            drawStudCell(cx + 1, cy - 18, 17, accent);
            drawStudCell(cx - 18, cy + 1, 17, accent);
            drawStudCell(cx + 1, cy + 1, 17, accent);
        }
    }

    private _renderQuestsModal(
        g: Laya.Graphics,
        ctx: BrickRenderContext,
        _theme: WorkshopThemeSpec,
        chrome: UiChromeTokens
    ): void {
        const mw = 632;
        const mh = 622;
        const mx = (DESIGN_W - mw) * 0.5;
        const my = (DESIGN_H - mh) * 0.5;
        const p = ctx.model.profile;

        this._drawRoyalModalShell(g, ctx, mx, my, mw, mh, '委托', 'gold', () => ctx.onOpenModal('none'));

        const coinTex = this.art.getCoinIcon();
        const startY = my + 58;
        const questMeta: Record<DailyQuestId, { icon: UiIconKind; shortZh: string }> = {
            clear_bricks: { icon: 'cube', shortZh: '消块' },
            chokepoint_bursts: { icon: 'bolt', shortZh: '破局' },
            win_levels: { icon: 'trophy', shortZh: '通关' },
        };

        for (let i = 0; i < p.dailyQuests.length; i++) {
            const q = p.dailyQuests[i];
            const ry = startY + i * 132;
            const ratio = Math.min(1, q.progress / Math.max(1, q.target));
            const ready = !q.claimed && q.progress >= q.target;
            const qm = questMeta[q.id] ?? { icon: 'cube', shortZh: '委托' };

            this._drawCreamCard(g, mx + 32, ry, mw - 64, 114, 22, ready ? 'mint' : 'cream');

            // Left Royal-Cobalt Jewel Action Cushion
            this._draw3DSunkenSlot(g, mx + 48, ry + 25, 64, 64, 18, '#1D49A8', '#123175', 'rgba(255,255,255,0.9)');
            const qIcon = this.art.getUiIcon(qm.icon);
            if (qIcon) g.drawTexture(qIcon, mx + 57, ry + 34, 46, 46);

            // Center: Bold Tag + Ratio + Glossy Progress Tube + Inline Coin Chip
            this._drawCreamText(g, qm.shortZh, mx + 128, ry + 32, 22, '#102A66', 'left');
            this._drawCreamText(g, `${q.progress} / ${q.target}`, mx + 414, ry + 32, 19, '#1E4DB8', 'right');
            this._drawCreamProgressBar(g, mx + 128, ry + 51, 286, 18, ratio, '#22C944', '#C4FFD0');

            g.drawPath(mx + 128, ry + 76, roundRectPath(92, 26, 13), { fillStyle: '#FEF3C7' }, { strokeStyle: '#F59E0B', lineWidth: 1.5 });
            if (coinTex) g.drawTexture(coinTex, mx + 134, ry + 79, 20, 20);
            this._drawCreamText(g, `+${q.rewardCoins}`, mx + 184, ry + 89, 16, '#92400E', 'center');

            const btnX = mx + mw - 170;
            const variant: ButtonVariant = q.claimed ? 'ghost' : ready ? 'primary' : 'ghost';
            const lbl = q.claimed ? '✓' : ready ? '领取' : `${Math.round(ratio * 100)}%`;
            this._drawCommercialButton(g, btnX, ry + 31, 118, 52, variant, lbl, undefined, false, ctx.time, ready);
            if (ready) {
                ctx.registerHit(`quest_${q.id}`, btnX, ry + 24, 118, 64, () => ctx.onClaimDailyQuest(q.id));
            }
        }

        // All-Complete Featured Golden Treasure Chest Card (3 visual progress dots + coin chip!)
        const claimedCount = p.dailyQuests.filter((q) => q.claimed).length;
        const allClaimed = claimedCount === p.dailyQuests.length;
        const bonusReady = allClaimed && !p.dailyAllBonusClaimed;
        const by = startY + 3 * 132 + 8;
        this._drawCreamCard(g, mx + 32, by, mw - 64, 102, 22, 'gold');
        this._drawCreamInsetWell(g, mx + 46, by + 18, 66, 66, 18);
        const chestTex = this.art.getUiIcon('chest');
        if (chestTex) g.drawTexture(chestTex, mx + 50, by + 22, 58, 58);

        // 3 Completion Orbs + Cinzel `0 / 3` + Reward Coin Chip
        for (let k = 0; k < 3; k++) {
            const lit = k < claimedCount;
            g.drawCircle(mx + 140 + k * 24, by + 35, 8, lit ? '#16A34A' : '#E2CCA4', lit ? '#BBF7D0' : '#B89458', 1.6);
        }
        this._drawCreamText(g, `${claimedCount} / 3`, mx + 226, by + 35, 16, '#4A2404', 'left');
        if (coinTex) g.drawTexture(coinTex, mx + 128, by + 56, 26, 26);
        this._drawCreamText(
            g,
            p.dailyAllBonusClaimed ? '✓' : `+${DAILY_ALL_QUEST_BONUS_COINS}`,
            mx + 162,
            by + 69,
            17,
            p.dailyAllBonusClaimed ? '#0D7A49' : '#92400E',
            'left'
        );

        if (bonusReady) {
            this._drawCommercialButton(
                g,
                mx + mw - 170,
                by + 24,
                118,
                54,
                'amber',
                '开启',
                undefined,
                false,
                ctx.time,
                true
            );
            ctx.registerHit('quest_all_bonus', mx + mw - 170, by + 18, 118, 66, ctx.onClaimDailyAllBonus);
        }
    }

    private _renderPauseModal(
        g: Laya.Graphics,
        ctx: BrickRenderContext,
        _theme: WorkshopThemeSpec,
        chrome: UiChromeTokens
    ): void {
        const mw = 564;
        const mh = 556;
        const mx = (DESIGN_W - mw) * 0.5;
        const my = (DESIGN_H - mh) * 0.5;
        const p = ctx.model.profile;

        this._drawRoyalModalShell(g, ctx, mx, my, mw, mh, '设置', 'azure', ctx.onTogglePause);

        // 2x2 Visual Icon Toggle Card Grid (Replaces 4 verbose text lines!)
        const toggles: Array<{ id: string; icon: UiIconKind; label: string; on: boolean; state: string; fn: () => void }> = [
            { id: 'p_sfx', icon: p.muted ? 'audio_off' : 'audio_on', label: '音效', on: !p.muted, state: p.muted ? 'OFF' : 'ON', fn: ctx.onToggleMute },
            { id: 'p_bgm', icon: 'music', label: '音乐', on: p.bgmEnabled, state: p.bgmEnabled ? 'ON' : 'OFF', fn: ctx.onToggleBgm },
            { id: 'p_vfx', icon: 'bolt', label: '特效', on: ctx.richVfxEnabled, state: ctx.richVfxEnabled ? '强效' : '简约', fn: ctx.onToggleHaptics },
            {
                id: 'p_qlt',
                icon: 'quality',
                label: '画质',
                on: ctx.qualityTier !== 'low',
                state: ctx.qualityTier === 'high' ? '高' : ctx.qualityTier === 'medium' ? '中' : '低',
                fn: ctx.onCycleQuality,
            },
        ];

        const cardW = 236;
        const cardH = 118;
        for (let i = 0; i < toggles.length; i++) {
            const t = toggles[i];
            const col = i % 2;
            const row = Math.floor(i / 2);
            const cx = mx + 38 + col * (cardW + 16);
            const cy = my + 60 + row * (cardH + 16);

            this._drawCreamCard(g, cx, cy, cardW, cardH, 24, t.on ? 'mint' : 'cream');
            this._draw3DSunkenSlot(g, cx + 18, cy + 25, 68, 68, 20, '#1D49A8', '#123175', 'rgba(255,255,255,0.9)');
            const icTex = this.art.getUiIcon(t.icon);
            if (icTex) {
                VfxDraw.withAlpha(g, t.on ? 1 : 0.45, () => {
                    g.drawTexture(icTex, cx + 28, cy + 35, 48, 48);
                });
            }

            this._drawCreamText(g, t.label, cx + 154, cy + 38, 22, '#102A66', 'center');
            const swX = cx + 106;
            const swY = cy + 62;
            const swW = 96;
            const swH = 38;
            const swBtn = this.art.getGlossyButtonTex(
                swW,
                swH,
                t.on ? '#50EC6A' : '#8EA6CC',
                t.on ? '#22C944' : '#6B84AD',
                t.on ? '#109E2D' : '#50678F',
                t.on ? '#096B1D' : '#314366',
                0.35,
                false
            );
            if (swBtn) {
                g.drawTexture(swBtn, swX, swY, swW, swH + 12);
            }
            this._drawDisplayText(
                g,
                t.state,
                swX + swW * 0.5,
                swY + swH * 0.5,
                18,
                '#FFFFFF',
                '#FFFCE0',
                t.on ? '#075417' : '#1E2D4D',
                t.on ? '#04330E' : '#101A33',
                3.6,
                1.6
            );
            ctx.registerHit(t.id, cx, cy, cardW, cardH + 4, t.fn);
        }

        const btnY = my + 344;
        this._drawCommercialButton(
            g,
            mx + 42,
            btnY,
            mw - 84,
            76,
            'primary',
            '继续',
            undefined,
            ctx.pressedId === 'p_resume',
            ctx.time,
            true,
            'play'
        );
        ctx.registerHit('p_resume', mx + 42, btnY, mw - 84, 80, ctx.onTogglePause);

        const subY = btnY + 92;
        const halfW = (mw - 100) * 0.5;
        this._drawCommercialButton(g, mx + 42, subY, halfW, 58, 'ghost', '重开', undefined, false, ctx.time, false, 'undo');
        this._drawCommercialButton(g, mx + 58 + halfW, subY, halfW, 58, 'ghost', '大厅', undefined, false, ctx.time, false, 'home');
        ctx.registerHit('p_restart', mx + 42, subY, halfW, 62, ctx.onRestartLevel);
        ctx.registerHit('p_home', mx + 58 + halfW, subY, halfW, 62, ctx.onReturnTitle);
    }

    private _renderReviveModal(
        g: Laya.Graphics,
        ctx: BrickRenderContext,
        _theme: WorkshopThemeSpec,
        _chrome: UiChromeTokens
    ): void {
        const { model } = ctx;
        const isDeadlock = model.phase === 'deadlock';
        const mw = 564;
        const mh = 424;
        const mx = (DESIGN_W - mw) * 0.5;
        const my = (DESIGN_H - mh) * 0.5;

        this._drawRoyalModalShell(
            g,
            ctx,
            mx,
            my,
            mw,
            mh,
            isDeadlock ? '解锁救援' : '续步救援',
            'crimson'
        );

        // Icon-First Remaining Count + Visual Reward Formula Card (ZERO prose essay!)
        this._drawCreamCard(g, mx + 40, my + 58, mw - 80, 146, 22, 'gold');
        const cubeTex = this.art.getUiIcon('cube');
        if (cubeTex) g.drawTexture(cubeTex, DESIGN_W * 0.5 - 64, my + 74, 48, 48);
        this._drawCreamText(g, `×${model.bricks.length}`, DESIGN_W * 0.5 + 22, my + 98, 32, '#6E1228', 'center');

        this._drawCreamInsetWell(g, mx + 82, my + 140, mw - 164, 44, 22);
        const stepsTex = this.art.getUiIcon('steps');
        const auxTex = this.art.getUiIcon(isDeadlock ? 'undo' : 'ice');
        if (stepsTex) g.drawTexture(stepsTex, DESIGN_W * 0.5 - 108, my + 148, 28, 28);
        this._drawCreamText(g, `+${BRICK_RULES.reviveBonusMoves}`, DESIGN_W * 0.5 - 54, my + 162, 18, '#5C2D06', 'center');
        this._drawCreamText(g, '·', DESIGN_W * 0.5, my + 162, 18, '#A67C46', 'center');
        if (auxTex) g.drawTexture(auxTex, DESIGN_W * 0.5 + 28, my + 148, 28, 28);
        this._drawCreamText(g, isDeadlock ? '复位' : '-1', DESIGN_W * 0.5 + 84, my + 162, isDeadlock ? 15 : 18, '#0369A1', 'center');

        const ctaY = my + 226;
        const steamPaid = ctx.isSteamPremium && model.profile.coins >= BRICK_RULES.steamContinueCoinCost;
        const ctaTitle = `+${BRICK_RULES.reviveBonusMoves} 步`;
        const ctaSub = steamPaid ? `${BRICK_RULES.steamContinueCoinCost}` : undefined;

        this._drawCommercialButton(
            g,
            mx + 46,
            ctaY,
            mw - 92,
            80,
            'primary',
            ctaTitle,
            ctaSub,
            ctx.pressedId === 'rev_confirm',
            ctx.time,
            true,
            ctx.isSteamPremium ? 'bolt' : 'video'
        );
        ctx.registerHit('rev_confirm', mx + 46, ctaY, mw - 92, 84, ctx.onConfirmRevive);

        const secY = ctaY + 96;
        if (isDeadlock && model.canUndo()) {
            const hw = (mw - 108) * 0.5;
            this._drawCommercialButton(g, mx + 46, secY, hw, 54, 'ghost', '撤回', undefined, false, ctx.time, false, 'undo');
            this._drawCommercialButton(g, mx + 62 + hw, secY, hw, 54, 'ghost', '放弃', undefined, false, ctx.time, false);
            ctx.registerHit('rev_undo', mx + 46, secY, hw, 58, ctx.onUndoMove);
            ctx.registerHit('rev_decline', mx + 62 + hw, secY, hw, 58, ctx.onDeclineRevive);
        } else {
            this._drawCommercialButton(g, mx + 150, secY, mw - 300, 54, 'ghost', '放弃', undefined, false, ctx.time, false);
            ctx.registerHit('rev_decline', mx + 150, secY, mw - 300, 58, ctx.onDeclineRevive);
        }
    }

    private _renderVictoryModal(
        g: Laya.Graphics,
        ctx: BrickRenderContext,
        _theme: WorkshopThemeSpec,
        chrome: UiChromeTokens
    ): void {
        const { model } = ctx;
        const mw = 608;
        const mh = 626;
        const mx = (DESIGN_W - mw) * 0.5;
        const my = (DESIGN_H - mh) * 0.5;

        const title = model.mode === 'daily' ? '每日棋局' : `Lv.${model.levelConfig.levelId}`;
        this._drawRoyalModalShell(g, ctx, mx, my, mw, mh, title, 'gold');

        // Boutique Satin Velvet Star Showcase Tray matching active theme!
        this._draw3DCushion(
            g,
            mx + 42,
            my + 56,
            mw - 84,
            114,
            20,
            chrome.cardBot,
            chrome.wellBg,
            chrome.cardLip,
            chrome.goldBright,
            chrome.goldRim,
            2.5,
            2.0,
            false
        );

        // Brushed Champagne-Gold Rating Medallion (SS / S / A in sculpted Cinzel!)
        const grade =
            model.mode === 'daily'
                ? computeDailyPercentile(model.score, model.movesLeft, model.maxCombo).grade
                : model.lastStars === 3
                  ? 'SS'
                  : model.lastStars === 2
                    ? 'S'
                    : 'A';
        const sealX = mx + mw - 78;
        const sealY = my + 113;
        g.drawCircle(sealX, sealY + 2, 27, 'rgba(0, 0, 0, 0.45)');
        g.drawCircle(sealX, sealY, 26, '#C89238', '#FCECC4', 1.8);
        g.drawCircle(sealX, sealY, 20.5, '#9E6D20', '#F5DFA4', 1.0);
        this._drawDisplayText(g, grade, sealX, sealY, 19, '#FFFFFF', '#FFF6DC', '#3D2406', '#241402', 1.2, 1.2);

        // 3 Animated 10-Facet Beveled 3D Gold Stars
        const starGold = this.art.getStarIcon(true);
        const starEmpty = this.art.getStarIcon(false);
        for (let s = 0; s < 3; s++) {
            const earned = s < model.lastStars;
            const revealT = Math.max(0, Math.min(1, (ctx.victoryRevealSec - (0.1 + s * 0.16)) / 0.22));
            const pop = earned ? easeOutBack(revealT) : 1;
            const sx = DESIGN_W * 0.5 - 24 + (s - 1) * 90;
            const sy = my + 113 + (s === 1 ? -10 : 4);
            const size = (s === 1 ? 86 : 72) * pop;
            const tex = earned && revealT > 0.05 ? starGold : starEmpty;
            if (tex && size > 2) {
                g.drawTexture(tex, sx - size * 0.5, sy - size * 0.5, size, size);
            }
        }

        // 2x2 Pure Icon + Cinzel Number Stat Tiles (ZERO verbose label bloat!)
        const statY = my + 184;
        const stats: Array<{ icon: UiIconKind; value: string; accent: string }> = [
            { icon: 'trophy', value: `${model.score}`, accent: '#2C1806' },
            { icon: 'steps', value: `${model.movesUsed} / ${model.moveLimit}`, accent: '#2C1806' },
            { icon: 'bolt', value: `×${model.maxCombo}`, accent: '#0D7A49' },
            { icon: 'flame', value: `${model.profile.winStreak}`, accent: '#9A3412' },
        ];
        const tileW = (mw - 98) * 0.5;
        for (let i = 0; i < stats.length; i++) {
            const st = stats[i];
            const col = i % 2;
            const row = Math.floor(i / 2);
            const tx = mx + 42 + col * (tileW + 14);
            const ty = statY + row * 74;
            this._drawCreamCard(g, tx, ty, tileW, 62, 20, i === 3 ? 'gold' : 'cream');
            this._draw3DSunkenSlot(g, tx + 12, ty + 11, 40, 40, 14, '#1D49A8', '#123175', 'rgba(255,255,255,0.9)');
            const ic = this.art.getUiIcon(st.icon);
            if (ic) g.drawTexture(ic, tx + 17, ty + 16, 30, 30);
            this._drawCreamText(g, st.value, tx + tileW * 0.5 + 22, ty + 31, 25, st.accent, 'center');
        }

        // Compact Iconic Coin Payout Banner: [🪙] +52  (+ [🔥] +12 streak bonus if active)
        const coinY = statY + 158;
        this._drawCreamCard(g, mx + 42, coinY, mw - 84, 54, 22, 'mint');
        const coinTex = this.art.getCoinIcon();
        const flameTex = this.art.getUiIcon('flame');
        if (model.lastStreakBonusCoins > 0) {
            if (coinTex) g.drawTexture(coinTex, DESIGN_W * 0.5 - 126, coinY + 7, 40, 40);
            this._drawCreamText(g, `+${model.lastBaseCoinsEarned}`, DESIGN_W * 0.5 - 52, coinY + 27, 21, '#065F46', 'center');
            if (flameTex) g.drawTexture(flameTex, DESIGN_W * 0.5 + 14, coinY + 11, 32, 32);
            this._drawCreamText(g, `+${model.lastStreakBonusCoins}`, DESIGN_W * 0.5 + 76, coinY + 27, 19, '#9A3412', 'center');
        } else {
            if (coinTex) g.drawTexture(coinTex, DESIGN_W * 0.5 - 58, coinY + 7, 40, 40);
            this._drawCreamText(g, `+${model.lastTotalCoinsEarned}`, DESIGN_W * 0.5 + 22, coinY + 27, 22, '#065F46', 'center');
        }
        if (model.doubleCoinsClaimedThisRun) {
            g.drawPath(mx + mw - 112, coinY + 14, roundRectPath(56, 26, 13), { fillStyle: '#16A34A' });
            this._drawDisplayText(g, '×2', mx + mw - 84, coinY + 27, 13, '#FFFFFF', '#ECFDF5', '#064E25', '#042F16', 1.0, 1.0);
        }

        // Bottom CTAs (Clean Single-Line Iconic Buttons — ZERO subtitle prose!)
        const ctaY = coinY + 72;
        const canDouble = !ctx.isSteamPremium && !model.doubleCoinsClaimedThisRun;
        if (canDouble) {
            this._drawCommercialButton(
                g,
                mx + 42,
                ctaY,
                210,
                78,
                'amber',
                `×2`,
                `+${model.lastTotalCoinsEarned}`,
                ctx.pressedId === 'vic_double',
                ctx.time,
                false,
                'video'
            );
            ctx.registerHit('vic_double', mx + 42, ctaY, 210, 82, ctx.onClaimDoubleCoins);

            this._drawCommercialButton(
                g,
                mx + 266,
                ctaY,
                mw - 308,
                78,
                'primary',
                model.mode === 'daily' ? '完成' : `Lv.${model.levelConfig.levelId + 1}`,
                undefined,
                ctx.pressedId === 'vic_next',
                ctx.time,
                true,
                'play'
            );
            ctx.registerHit('vic_next', mx + 266, ctaY, mw - 308, 82, ctx.onNextLevel);
        } else {
            this._drawCommercialButton(
                g,
                mx + 42,
                ctaY,
                mw - 84,
                78,
                'primary',
                model.mode === 'daily' ? '大厅' : `Lv.${model.levelConfig.levelId + 1}`,
                undefined,
                ctx.pressedId === 'vic_next',
                ctx.time,
                true,
                'play'
            );
            ctx.registerHit('vic_next', mx + 42, ctaY, mw - 84, 82, ctx.onNextLevel);
        }

        this._drawCommercialButton(
            g,
            mx + 184,
            ctaY + 94,
            mw - 368,
            50,
            'ghost',
            '大厅',
            undefined,
            false,
            ctx.time,
            false,
            'home'
        );
        ctx.registerHit('vic_home', mx + 184, ctaY + 94, mw - 368, 54, ctx.onReturnTitle);
    }

    private _renderFailModal(
        g: Laya.Graphics,
        ctx: BrickRenderContext,
        _theme: WorkshopThemeSpec,
        _chrome: UiChromeTokens
    ): void {
        const { model } = ctx;
        const mw = 544;
        const mh = 414;
        const mx = (DESIGN_W - mw) * 0.5;
        const my = (DESIGN_H - mh) * 0.5;

        this._drawRoyalModalShell(g, ctx, mx, my, mw, mh, '步数耗尽', 'crimson');

        const pct = Math.round(model.getClearProgress() * 100);
        this._drawCreamCard(g, mx + 38, my + 58, mw - 76, 132, 22, 'cream');
        this._drawCreamText(g, `${pct}%`, DESIGN_W * 0.5, my + 100, 36, '#6E1228', 'center');
        this._drawCreamProgressBar(g, mx + 74, my + 142, mw - 148, 22, pct / 100, '#EE224A', '#FECDD3');

        this._drawCommercialButton(
            g,
            mx + 46,
            my + 214,
            mw - 92,
            78,
            'primary',
            '重试',
            undefined,
            ctx.pressedId === 'fail_retry',
            ctx.time,
            true,
            'play'
        );
        ctx.registerHit('fail_retry', mx + 46, my + 214, mw - 92, 82, ctx.onRestartLevel);

        this._drawCommercialButton(
            g,
            mx + 162,
            my + 310,
            mw - 324,
            52,
            'ghost',
            '大厅',
            undefined,
            false,
            ctx.time,
            false,
            'home'
        );
        ctx.registerHit('fail_home', mx + 162, my + 310, mw - 324, 56, ctx.onReturnTitle);
    }

    // =========================================================================
    // VFX PASSES & 6 COMMERCIAL ARCHITECTURAL UI PRIMITIVES
    // =========================================================================

    private _renderParticlesAndFloats(
        g: Laya.Graphics,
        particles: readonly BrickParticle[],
        floats: readonly BrickFloatText[],
        chrome: UiChromeTokens
    ): void {
        const shardTex = this.art.getParticleSprite('shard');
        const puffTex = this.art.getParticleSprite('puff');
        const sparkTex = this.art.getParticleSprite('spark');

        // 1. Alpha-Blended Textured Particles (3D confetti shards, billowing dust puffs — additive sparks render in GPU additive layer!)
        for (let i = 0; i < particles.length; i++) {
            const p = particles[i];
            if (!p.active || p.additive) continue;
            const u = Math.max(0, Math.min(1, p.t / p.dur));
            const alpha = u < 0.12 ? u / 0.12 : Math.pow(1 - (u - 0.12) / 0.88, 1.3);
            if (alpha <= 0.02) continue;

            const scale = 1 + (p.endScale - 1) * u;
            const sz = Math.max(3, p.size * scale);

            if (p.kind === 'puff' && puffTex) {
                const w = sz * 2.8;
                g.drawTexture(puffTex, p.x - w * 0.5, p.y - w * 0.5, w, w, null, alpha * 0.42, p.color);
            } else if (p.kind === 'shard' && shardTex) {
                const w = sz * 1.8;
                const h = sz * 2.1;
                const mat = this._acquireMatrix();
                mat.identity();
                mat.translate(-w * 0.5, -h * 0.5);
                mat.rotate(p.angle);
                mat.translate(p.x, p.y);
                g.drawTexture(shardTex, 0, 0, w, h, mat, alpha * 0.94, p.color);
            } else if (sparkTex) {
                const w = sz * 2.2;
                g.drawTexture(sparkTex, p.x - w * 0.5, p.y - w * 0.5, w, w, null, alpha * 0.9, p.color);
            }
        }

        // 2. Juicy Bouncy 3D Sticker Score Popups (elastic scale pop + crisp dark outline!)
        for (let i = 0; i < floats.length; i++) {
            const f = floats[i];
            if (!f.active) continue;
            const p = f.t / f.dur;
            const alpha = p > 0.62 ? Math.max(0, 1 - (p - 0.62) / 0.38) : 1;
            if (alpha <= 0.01) continue;
            const popIn = p < 0.18 ? easeOutBack(p / 0.18) : 1;
            const sc = Math.max(0.4, popIn * (1 + (p < 0.18 ? 0.16 : 0)));
            const isHot = f.size >= 24;
            g.save();
            if (Math.abs(sc - 1) > 0.01) {
                g.scale(sc, sc, f.x, f.y);
            }
            VfxDraw.withAlpha(g, alpha, () => {
                this._drawDisplayText(
                    g,
                    f.text,
                    f.x,
                    f.y,
                    Math.max(20, Math.min(34, f.size)),
                    '#FFFFFF',
                    f.color,
                    isHot ? '#6E1400' : '#0A1E56',
                    isHot ? '#420A00' : '#051036',
                    isHot ? 5.8 : 4.6,
                    isHot ? 3.2 : 2.4
                );
            });
            g.restore();
        }
        void chrome;
    }

    /** Non-Blocking Bouncy 3D Comic Combo / Rapid-Chain Pop Stamps (`连消 ×3`, `极速 ×4`, `暴走 ×7`!) */
    private _renderComboStamps(g: Laya.Graphics, stamps: readonly ComboStampVfx[], time: number): void {
        const sparkTex = this.art.getParticleSprite('spark');
        for (let i = 0; i < stamps.length; i++) {
            const st = stamps[i];
            if (!st.active) continue;
            const u = Math.max(0, Math.min(1, st.t / st.dur));
            const popIn = u < 0.2 ? easeOutBack(u / 0.2) : 1;
            const fadeOut = u > 0.72 ? Math.max(0, 1 - (u - 0.72) / 0.28) : 1;
            if (fadeOut <= 0.02) continue;
            const liftY = st.y - u * 26;
            const sc = Math.max(0.25, popIn * st.scaleMul);

            g.save();
            g.scale(sc, sc, st.x, liftY);
            VfxDraw.withAlpha(g, fadeOut, () => {
                // Soft textured 4-point star flares flanking stamp (ZERO circle aura!)
                if (sparkTex) {
                    const spS = 24 + Math.sin(time * 22 + i) * 5;
                    for (const [ox, oy] of [
                        [-96, -16],
                        [96, -12],
                        [-78, 20],
                        [82, 18],
                    ]) {
                        g.drawTexture(sparkTex, st.x + ox - spS * 0.5, liftY + oy - spS * 0.5, spS, spS, null, 0.92, '#FFFCE0');
                    }
                }

                this._drawDisplayText(
                    g,
                    st.text,
                    st.x,
                    liftY,
                    38,
                    st.fillTop,
                    st.fillBot,
                    st.strokeHex,
                    '#091536',
                    7.5,
                    4.4
                );
                if (st.subText) {
                    this._drawDisplayText(
                        g,
                        st.subText,
                        st.x,
                        liftY + 32,
                        20,
                        '#FFFFFF',
                        '#FFF6CC',
                        st.strokeHex,
                        '#091536',
                        4.4,
                        2.2
                    );
                }
            });
            g.restore();
        }
    }

    /** Outer-Margin Luminous Speed Lines flashing softly on Rapid-Slide Chains (ZERO board obstruction!) */
    private _renderSpeedLines(g: Laya.Graphics, timer: number, color: string, time: number): void {
        const u = Math.max(0, Math.min(1, timer / BRICK_FEEL.SPEED_LINES_SEC));
        const alpha = u * 0.42;
        if (alpha <= 0.02) return;
        const streakYs = [220, 320, 440, 560, 680, 800, 920, 1010];
        for (let i = 0; i < streakYs.length; i++) {
            const sy = streakYs[i] + Math.sin(time * 36 + i * 2.1) * 14;
            const len = 34 + ((i * 19) % 28);
            const thick = 3.2 + (i % 3) * 1.4;
            VfxDraw.withAlpha(g, alpha * (0.55 + (i % 2) * 0.4), () => {
                g.drawLine(0, sy, len, sy + (sy - 640) * 0.04, color, thick);
                g.drawLine(0, sy, len * 0.65, sy + (sy - 640) * 0.025, '#FFFFFF', thick * 0.5);
                g.drawLine(DESIGN_W, sy, DESIGN_W - len, sy + (sy - 640) * 0.04, color, thick);
                g.drawLine(DESIGN_W, sy, DESIGN_W - len * 0.65, sy + (sy - 640) * 0.025, '#FFFFFF', thick * 0.5);
            });
        }
    }

    private _renderFlyingCoins(g: Laya.Graphics, coins: readonly FlyingCoinVfx[]): void {
        const coinTex = this.art.getCoinIcon();
        for (let i = 0; i < coins.length; i++) {
            const c = coins[i];
            if (!c.active || c.t < c.delay) continue;
            const u = Math.max(0, Math.min(1, (c.t - c.delay) / c.dur));
            const inv = 1 - u;
            const x = inv * inv * c.sx + 2 * inv * u * c.cx + u * u * c.tx;
            const y = inv * inv * c.sy + 2 * inv * u * c.cy + u * u * c.ty;
            if (coinTex) {
                g.drawTexture(coinTex, x - 15, y - 15, 30, 30);
            } else {
                g.drawCircle(x, y, 11, '#FACC15', '#78350F', 2);
            }
        }
    }

    private _drawVictoryCelebrationSparks(g: Laya.Graphics, time: number): void {
        const colors = ['#FACC15', '#34D399', '#38BDF8', '#FB7185', '#F3E8FF'];
        for (let i = 0; i < 24; i++) {
            const seed = i * 37.7;
            const u = (time * 0.35 + i * 0.09) % 1;
            const x = 60 + (Math.sin(seed) * 0.5 + 0.5) * (DESIGN_W - 120) + Math.sin(time * 2.5 + i) * 18;
            const y = 140 + u * 920;
            const r = 4.5 + (i % 3) * 1.8;
            VfxDraw.withAlpha(g, Math.sin(u * Math.PI) * 0.75, () => {
                g.drawPoly(x, y, [0, -r, r * 0.8, 0, 0, r, -r * 0.8, 0], colors[i % colors.length]);
            });
        }
    }

    /** Primitive 1: Plump 3D Sculpted Cushion Card / Toy Bezel (Royal Match / Brawl Stars tactile volume — ZERO wireframe!) */
    private _draw3DCushion(
        g: Laya.Graphics,
        x: number,
        y: number,
        w: number,
        h: number,
        radius: number,
        topHex: string,
        botHex: string,
        lipHex: string,
        rimTopHex: string,
        rimBotHex: string,
        lipH = 5,
        rimW = 3.5,
        withJellyBean = false
    ): void {
        const tex = this.art.get3DCushionCardTex(
            w,
            h,
            radius,
            topHex,
            botHex,
            lipHex,
            rimTopHex,
            rimBotHex,
            lipH,
            rimW,
            withJellyBean
        );
        if (tex) {
            g.drawTexture(tex, x, y, Math.round(w), Math.round(h) + lipH + 4);
        } else {
            g.drawPath(x, y + lipH, roundRectPath(w, h, radius), { fillStyle: lipHex });
            g.drawPath(x, y, roundRectPath(w, h, radius), { fillStyle: topHex });
        }
    }

    /** Primitive 1B: 3D Carved Sunken Enamel Slot / Recessed Resource Well (top cast shadow + bottom rim bounce — ZERO wireframe!) */
    private _draw3DSunkenSlot(
        g: Laya.Graphics,
        x: number,
        y: number,
        w: number,
        h: number,
        radius: number,
        fillTop = '#070D24',
        fillBot = '#101D45',
        rimBounceHex = 'rgba(130, 174, 255, 0.36)'
    ): void {
        const tex = this.art.get3DSunkenSlotTex(w, h, radius, fillTop, fillBot, rimBounceHex);
        if (tex) {
            g.drawTexture(tex, x, y, Math.round(w), Math.round(h) + 3);
        } else {
            g.drawPath(x, y, roundRectPath(w, h, radius), { fillStyle: fillTop });
        }
    }

    /** Primitive 2: Single-Pass 2x-Retina 3D Candy Toy CTA Button + 3D Extruded Game Sticker Typography! */
    private _drawCommercialButton(
        g: Laya.Graphics,
        x: number,
        y: number,
        w: number,
        h: number,
        variant: ButtonVariant,
        label: string,
        subLabel: string | undefined,
        pressed: boolean,
        time: number,
        sheenEnabled: boolean,
        iconKind?: UiIconKind | 'coin'
    ): void {
        const styles: Record<
            ButtonVariant,
            {
                top: string;
                mid: string;
                bot: string;
                lip: string;
                contour: string;
                textBot: string;
                textStroke: string;
                textExtrude: string;
                sub: string;
                gloss: number;
            }
        > = {
            primary: {
                top: '#52EE6C',
                mid: '#22C944',
                bot: '#109E2D',
                lip: '#096B1D',
                contour: '#063D10',
                textBot: '#F2FFF5',
                textStroke: '#075417',
                textExtrude: '#04330E',
                sub: '#E6FFEC',
                gloss: 0.40,
            },
            amber: {
                top: '#FFD84D',
                mid: '#FFA714',
                bot: '#E57A00',
                lip: '#994800',
                contour: '#592500',
                textBot: '#FFFBE6',
                textStroke: '#783600',
                textExtrude: '#4A2000',
                sub: '#FFF4CC',
                gloss: 0.40,
            },
            accent: {
                top: '#54C8FF',
                mid: '#228EF5',
                bot: '#1262CC',
                lip: '#0A3A85',
                contour: '#062254',
                textBot: '#F0F8FF',
                textStroke: '#0A2E75',
                textExtrude: '#061B4A',
                sub: '#E0F2FF',
                gloss: 0.38,
            },
            danger: {
                top: '#FF6B81',
                mid: '#EB2646',
                bot: '#BF1330',
                lip: '#78081C',
                contour: '#4A0410',
                textBot: '#FFF2F4',
                textStroke: '#6E081B',
                textExtrude: '#450410',
                sub: '#FFE0E6',
                gloss: 0.36,
            },
            ghost: {
                top: '#8EA6CC',
                mid: '#6B84AD',
                bot: '#50678F',
                lip: '#314366',
                contour: '#1C2945',
                textBot: '#F4F8FF',
                textStroke: '#223252',
                textExtrude: '#141E36',
                sub: '#E2ECFF',
                gloss: 0.28,
            },
        };

        const st = styles[variant];
        const maxLip = w >= 220 && h >= 84 ? 10 : w >= 120 && h >= 54 ? 6.5 : 4.5;
        const yPush = pressed ? maxLip - 2.0 : 0;

        // 1. Unified Single-Pass 2x-Retina 3D Candy Toy Button (shadow + contour + thick 3D lip + cap + glossy dome!)
        const btnTex = this.art.getGlossyButtonTex(
            w,
            h,
            st.top,
            st.mid,
            st.bot,
            st.lip,
            st.gloss,
            pressed,
            st.contour
        );
        if (btnTex) {
            g.drawTexture(btnTex, x, y, Math.round(w), Math.round(h) + maxLip + 8);
        } else {
            g.drawPath(x, y + yPush, roundRectPath(w, h, Math.min(30, h * 0.4)), { fillStyle: st.mid });
        }

        // 2. Periodic Diagonal Glint Sheen on Hero Primary CTA
        if (sheenEnabled && !pressed) {
            const phase = time % BRICK_FEEL.SHEEN_PERIOD_SEC;
            if (phase < BRICK_FEEL.SHEEN_PASS_SEC) {
                const u = phase / BRICK_FEEL.SHEEN_PASS_SEC;
                const sx = x + 32 + u * Math.max(24, w - 90);
                VfxDraw.withAlpha(g, Math.sin(u * Math.PI) * 0.36, () => {
                    g.drawPoly(sx, y + 6, [0, 0, 34, 0, 12, h - 12, -22, h - 12], '#FFFFFF');
                });
            }
        }

        const iconTex = iconKind
            ? iconKind === 'coin'
                ? this.art.getCoinIcon()
                : this.art.getUiIcon(iconKind)
            : null;
        const measureBtnTextW = (str: string, sz: number): number => {
            let tw = 0;
            for (let i = 0; i < str.length; i++) {
                tw += str.charCodeAt(i) > 255 ? sz * 1.02 : sz * 0.62;
            }
            return tw;
        };

        if (subLabel) {
            const mainSize = h >= 86 ? (w < 210 ? 22 : 28) : h >= 72 ? (w < 210 ? 21 : 25) : 19;
            const strokePx = mainSize >= 24 ? 5.2 : 4.2;
            const extrudePx = mainSize >= 24 ? 2.8 : 2.2;
            const labelTex = this.art.getDisplayLabelTex(
                label,
                mainSize,
                '#FFFFFF',
                st.textBot,
                st.textStroke,
                st.textExtrude,
                strokePx,
                extrudePx
            );
            const padCompensation = Math.ceil(strokePx + 8) * 2;
            const textW = labelTex ? Math.max(18, labelTex.w - padCompensation) : measureBtnTextW(label, mainSize);
            const iconSize = Math.max(24, Math.round(mainSize * 1.32));
            const gap = 10;
            const totalW = iconTex ? iconSize + gap + textW : textW;
            const startLeft = x + (w - totalW) * 0.5;
            const mainCy = y + yPush + h * 0.36;
            if (iconTex) {
                g.drawTexture(iconTex, startLeft, mainCy - iconSize * 0.5, iconSize, iconSize);
            }
            const textCx = iconTex ? startLeft + iconSize + gap + textW * 0.5 : x + w * 0.5;
            this._drawDisplayText(
                g,
                label,
                textCx,
                mainCy,
                mainSize,
                '#FFFFFF',
                st.textBot,
                st.textStroke,
                st.textExtrude,
                strokePx,
                extrudePx
            );
            this._drawDisplayText(
                g,
                subLabel,
                x + w * 0.5,
                y + yPush + h * 0.74,
                16,
                st.sub,
                '#FFFFFF',
                st.textStroke,
                st.textExtrude,
                3.4,
                1.6
            );
        } else {
            const mainSize = h >= 110 ? 50 : h >= 82 ? 32 : h >= 66 ? 27 : h >= 50 ? 23 : 20;
            const strokePx = mainSize >= 44 ? 8.0 : mainSize >= 26 ? 5.2 : 4.2;
            const extrudePx = mainSize >= 44 ? 4.6 : mainSize >= 26 ? 2.8 : 2.2;
            const labelTex = this.art.getDisplayLabelTex(
                label,
                mainSize,
                '#FFFFFF',
                st.textBot,
                st.textStroke,
                st.textExtrude,
                strokePx,
                extrudePx
            );
            const padCompensation = Math.ceil(strokePx + 8) * 2;
            const textW = labelTex ? Math.max(18, labelTex.w - padCompensation) : measureBtnTextW(label, mainSize);
            const iconSize = Math.max(24, Math.round(mainSize * 1.15));
            const gap = mainSize >= 36 ? 14 : 9;
            const totalW = iconTex ? iconSize + gap + textW : textW;
            const startLeft = x + (w - totalW) * 0.5;
            const mainCy = y + yPush + h * 0.5;
            if (iconTex) {
                g.drawTexture(iconTex, startLeft, mainCy - iconSize * 0.5, iconSize, iconSize);
            }
            const textCx = iconTex ? startLeft + iconSize + gap + textW * 0.5 : x + w * 0.5;
            this._drawDisplayText(
                g,
                label,
                textCx,
                mainCy,
                mainSize,
                '#FFFFFF',
                st.textBot,
                st.textStroke,
                st.textExtrude,
                strokePx,
                extrudePx
            );
        }
    }

    /** Warm Caramel Progress Tube for Ivory-Cream Modals (Quests & Fail Summary) */
    private _drawCreamProgressBar(
        g: Laya.Graphics,
        x: number,
        y: number,
        w: number,
        h: number,
        ratio: number,
        fillHex: string,
        glowHex: string
    ): void {
        const r = h * 0.5;
        this._drawCreamInsetWell(g, x, y, w, h, r);
        const mr = Math.max(0, Math.min(1, ratio));
        if (mr > 0.01) {
            const fw = Math.max(h - 4, (w - 6) * mr);
            g.drawPath(x + 3, y + 3, roundRectPath(fw, h - 6, Math.max(3, r - 3)), { fillStyle: fillHex });
            VfxDraw.withAlpha(g, 0.62, () => {
                g.drawPath(
                    x + 6,
                    y + 4,
                    roundRectPath(Math.max(4, fw - 6), Math.max(2.5, (h - 6) * 0.4), 2.5),
                    { fillStyle: glowHex }
                );
            });
        }
    }

    /**
     * Primitive 5: 2x-Retina Heavy 3D Extruded Game Sticker Typography (`cy` is exact vertical center!).
     */
    private _drawDisplayText(
        g: Laya.Graphics,
        text: string,
        x: number,
        cy: number,
        size: number,
        fillTop = '#FFFFFF',
        fillBot = '#FFF3C4',
        strokeHex = '#0B1536',
        extrudeHex = '#060B1F',
        strokeW = 3.8,
        extrudeY = 2.2,
        align: 'left' | 'center' | 'right' = 'center'
    ): void {
        const baked = this.art.getDisplayLabelTex(
            text,
            size,
            fillTop,
            fillBot,
            strokeHex,
            extrudeHex,
            strokeW,
            extrudeY
        );
        if (baked) {
            const dx = align === 'center' ? x - baked.w * 0.5 : align === 'right' ? x - baked.w + 8 : x - 8;
            const dy = cy - (baked.h - extrudeY) * 0.5;
            g.drawTexture(baked.tex, dx, dy, baked.w, baked.h);
            return;
        }
        this._drawTierText(g, text, x, cy, size, 'T1', fillTop, align);
    }

    /**
     * Primitive 6: Commercial 4-Tier Crisp Typography (`cy` is ALWAYS exact vertical center!).
     * T1/T2 (>=18px) get crisp dark structural outline; T3/T4 (<=14px) use razor-sharp 1px drop shadow (ZERO muddy thick outline!).
     */
    private _drawTierText(
        g: Laya.Graphics,
        text: string,
        x: number,
        cy: number,
        size: number,
        tier: 'T1' | 'T2' | 'T3' | 'T4',
        color: string,
        align: 'left' | 'center' | 'right'
    ): void {
        const px = Math.max(11, Math.round(size));
        const ty = cy - px * 0.54;
        const font = `900 ${px}px ${resolveBrickFontFor(text)}`;
        if (tier === 'T1' || (tier === 'T2' && px >= 16)) {
            VfxDraw.drawText(g, text, x, ty, font, color, '#081B4D', 2.8, align);
        } else {
            VfxDraw.drawCrispText(g, text, x, ty, font, color, align, 0.85);
        }
    }
}
