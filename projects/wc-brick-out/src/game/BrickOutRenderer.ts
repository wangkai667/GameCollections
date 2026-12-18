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
import { BrickOutArtCache, resolveBrickFontFor, UiIconKind } from './BrickOutArtCache';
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
    color: string;
    t: number;
    dur: number;
    gravity: number;
    diamond: boolean;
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

export interface TapRippleVfx {
    active: boolean;
    x: number;
    y: number;
    color: string;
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

export interface BrickUiJuice {
    modalAnimT: number;
    displayCoins: number;
    coinPopT: number;
    movesPopT: number;
    trailFlowPct: number;
    comboBannerLabel: string;
    comboBannerColor: string;
    comboBannerT: number;
}

export interface BrickRenderContext {
    model: BrickOutModel;
    interpAlpha: number;
    isSteamPremium: boolean;
    qualityTier: 'high' | 'medium' | 'low';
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
    tapRipples: readonly TapRippleVfx[];
    shredCubes: readonly ShredCubeVfx[];
    laserWakes: readonly LaserWakeVfx[];
    wakeSparks: readonly WakeSparkVfx[];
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

        // Button press & tap diamond sparks rendered cleanly on top
        this._drawTapRipples(g, ctx.tapRipples);
    }

    // =========================================================================
    // TITLE LOBBY — STRICT 60..660 (W=600, CX=360) SYMMETRIC MASTER GRID & UNIFIED THEME HARMONY!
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

        // Master 12-Column Grid Guides: EVERY zone aligns strictly to LEFT=60, RIGHT=660, W=600, CENTER=360!
        const GRID_X = 60;
        const GRID_W = 600;
        const GRID_R = GRID_X + GRID_W; // 660
        const GUTTER = 16;

        const isWeChatRuntime =
            typeof globalThis !== 'undefined' &&
            typeof (globalThis as { wx?: { getMenuButtonBoundingClientRect?: unknown } }).wx
                ?.getMenuButtonBoundingClientRect === 'function';

        // Helper for drawing a theme-harmonious 3D sculpted container using active chrome tokens
        const drawChromeCard = (
            cx: number,
            cy: number,
            cw: number,
            ch: number,
            rad: number,
            goldHighlight = false,
            lip = 5,
            rim = 3.0
        ): void => {
            const tex = this.art.get3DCushionCardTex(
                cw,
                ch,
                rad,
                chrome.cardTop,
                chrome.cardBot,
                chrome.cardLip,
                goldHighlight ? chrome.goldBright : chrome.subRimTop,
                goldHighlight ? chrome.goldRim : chrome.subRimBot,
                lip,
                rim,
                false,
                chrome.cardContour
            );
            if (tex) {
                g.drawTexture(tex, cx, cy, Math.round(cw), Math.round(ch) + lip + 4);
            }
        };

        // ---------------------------------------------------------------------
        // PROPORTIONAL VERTICAL RHYTHM (Balances full 1280px height with zero dead bottom void!)
        // ---------------------------------------------------------------------
        const railY = Math.max(28, safeTop + 14);
        const pillH = 48;
        const barH = 88;
        const barY = DESIGN_H - barH - Math.max(26, safeBottom + 8);

        const logoH = 136;
        const showH = 384;
        const journeyH = 98;
        const cardH = 88;
        const ctaH = 94;
        const hasHeadstart = !ctx.isSteamPremium;
        const hsH = hasHeadstart ? 44 : 0;

        const contentTotalH = logoH + showH + journeyH + cardH + ctaH + hsH;
        const availMidH = barY - (railY + pillH);
        const weightSum = hasHeadstart ? 6.8 : 6.05;
        const gapUnit = Math.max(15, Math.min(30, (availMidH - contentTotalH) / weightSum));

        const g1 = Math.round(gapUnit * 0.82); // Top Bar -> Logo
        const g2 = Math.round(gapUnit * 0.68); // Logo -> Showcase Board
        const g3 = Math.round(gapUnit * 1.02); // Showcase Board -> Chapter Card
        const g4 = Math.round(gapUnit * 0.94); // Chapter Card -> Twin Feature Cards
        const g5 = Math.round(gapUnit * 0.98); // Twin Feature Cards -> Hero Play CTA
        const g6 = hasHeadstart ? Math.round(gapUnit * 0.76) : 0; // Hero Play CTA -> Headstart Pill

        // ---------------------------------------------------------------------
        // ROW 1: TOP STATUS BAR (Uniform h = 48, strictly x = 60 .. 660)
        // Web/Hub: 3 identical 190x48 Gold-Rimmed Capsules (60..250 | 265..455 | 470..660, center = 360!)
        // WeChat Runtime: Compact left grouping safely clear of wx.getMenuButtonBoundingClientRect!
        // ---------------------------------------------------------------------
        const topGutter = isWeChatRuntime ? 12 : 15;
        const pillW = isWeChatRuntime ? 156 : 190;

        // 1A. Coin Capsule
        const coinScale = 1 + ctx.uiJuice.coinPopT * 0.1;
        g.save();
        if (Math.abs(coinScale - 1) > 0.002) {
            g.scale(coinScale, coinScale, GRID_X + pillW * 0.5, railY + pillH * 0.5);
        }
        drawChromeCard(GRID_X, railY, pillW, pillH, 24, true, 4, 2.8);
        const coinTex = this.art.getCoinIcon();
        if (coinTex) {
            g.drawTexture(coinTex, GRID_X + 8, railY + 6, 36, 36);
        }
        this._drawDisplayText(
            g,
            `${Math.round(ctx.uiJuice.displayCoins)}`,
            GRID_X + pillW * 0.5 + 4,
            railY + pillH * 0.5,
            18.5,
            '#FFFFFF',
            '#FFF3C4',
            chrome.textStroke,
            chrome.textExtrude,
            3.4,
            1.8
        );
        const plusCx = GRID_X + pillW - 23;
        g.drawCircle(plusCx, railY + pillH * 0.5, 11.5, '#157A4F', '#D8F3E5', 1.2);
        this._drawDisplayText(g, '+', plusCx, railY + pillH * 0.5 - 0.5, 14.5, '#FFFFFF', '#E6FFFA', '#064E25', '#042F16', 1.0, 1.0);
        g.restore();

        // 1B. Win-Streak Capsule (Dead-centered at x = 360 on Web/Hub — pure icon + Cinzel numeral!)
        const streakX = GRID_X + pillW + topGutter;
        drawChromeCard(streakX, railY, pillW, pillH, 24, true, 4, 2.8);
        const flameTex = this.art.getUiIcon('flame');
        if (flameTex) {
            g.drawTexture(flameTex, streakX + pillW * 0.5 - 36, railY + 7, 34, 34);
        }
        this._drawDisplayText(
            g,
            `${p.winStreak}`,
            streakX + pillW * 0.5 + 14,
            railY + pillH * 0.5,
            20,
            '#FFFFFF',
            p.winStreak > 0 ? '#FDE047' : '#F1F5F9',
            chrome.textStroke,
            chrome.textExtrude,
            3.2,
            1.8
        );

        // 1C. Audio Status Capsule (Twin Pure Icon + Jewel Status Dots — ZERO verbose audio prose!)
        const audioW = isWeChatRuntime ? 48 : pillW;
        const muteX = streakX + pillW + topGutter;
        const audioPressed = ctx.pressedId === 'lobby_audio';
        const ay = railY + (audioPressed ? 2 : 0);
        drawChromeCard(muteX, ay, audioW, pillH, 24, true, audioPressed ? 2 : 4, 2.8);
        const audioTex = this.art.getUiIcon(p.muted ? 'audio_off' : 'audio_on');
        const musicTex = this.art.getUiIcon('music');
        if (isWeChatRuntime) {
            if (audioTex) {
                VfxDraw.withAlpha(g, p.muted ? 0.65 : 1, () => {
                    g.drawTexture(audioTex, muteX + 10, ay + 10, 28, 28);
                });
            }
        } else {
            const sfxActive = !p.muted;
            const bgmActive = !p.muted && p.bgmEnabled;
            if (audioTex) {
                VfxDraw.withAlpha(g, sfxActive ? 1 : 0.45, () => {
                    g.drawTexture(audioTex, muteX + 26, ay + 9, 30, 30);
                });
            }
            g.drawCircle(
                muteX + 68,
                ay + pillH * 0.5,
                4.5,
                sfxActive ? '#34D399' : '#64748B',
                sfxActive ? '#D1FAE5' : '#94A3B8',
                1.2
            );
            VfxDraw.withAlpha(g, 0.25, () => {
                g.drawLine(muteX + audioW * 0.5, ay + 12, muteX + audioW * 0.5, ay + pillH - 12, chrome.goldBright, 1);
            });
            if (musicTex) {
                VfxDraw.withAlpha(g, bgmActive ? 1 : 0.36, () => {
                    g.drawTexture(musicTex, muteX + 108, ay + 9, 30, 30);
                });
            }
            g.drawCircle(
                muteX + 150,
                ay + pillH * 0.5,
                4.5,
                bgmActive ? '#34D399' : '#64748B',
                bgmActive ? '#D1FAE5' : '#94A3B8',
                1.2
            );
        }
        if (allowHits) {
            ctx.registerHit('lobby_audio', muteX - 4, railY - 4, audioW + 8, pillH + 10, () => {
                if (!p.muted && p.bgmEnabled) ctx.onToggleBgm();
                else if (!p.muted && !p.bgmEnabled) ctx.onToggleMute();
                else {
                    ctx.onToggleMute();
                    if (!p.bgmEnabled) ctx.onToggleBgm();
                }
            });
        }

        // ---------------------------------------------------------------------
        // ROW 2: HERO GAME LOGO (Centered at x = 360)
        // ---------------------------------------------------------------------
        const crestY = railY + pillH + g1;
        const logoTex = this.art.getHeroLogo();
        if (logoTex) {
            g.drawTexture(logoTex, (DESIGN_W - 552) * 0.5, crestY, 552, logoH);
        } else {
            this._drawDisplayText(g, '块块滑出去', DESIGN_W * 0.5, crestY + 56, 48, '#FFFFFF', '#FFB800', '#2B1002', '#5C2403', 6, 4);
        }

        // ---------------------------------------------------------------------
        // ROW 3: SHOWCASE TOY BOARD (x = 60 .. 660, w = 600, h = 396 — equal 45px 4-side margin!)
        // ---------------------------------------------------------------------
        const showY = crestY + logoH + g2;
        this._drawLobbyShowcaseBoard(g, GRID_X, showY, GRID_W, showH, theme, chrome, time);

        // ---------------------------------------------------------------------
        // ROW 4: CHAPTER PROGRESS CARD (x = 60 .. 660, w = 600, h = 100 — 100% theme-cohesive & symmetric!)
        // ---------------------------------------------------------------------
        const journeyY = showY + showH + g3;
        this._drawChapterJourneyRail(g, GRID_X, journeyY, GRID_W, journeyH, p.currentLevel, chrome, time);

        // ---------------------------------------------------------------------
        // ROW 5: TWIN EQUAL SECONDARY FEATURE CARDS (x = 60..352 | 368..660, 292 x 88 each!)
        // ---------------------------------------------------------------------
        const stripY = journeyY + journeyH + g4;
        const cardW = (GRID_W - GUTTER) * 0.5; // Exact 292px!

        // 5A. Left Card: Daily Puzzle (`每日棋局`, x = 60 .. 352 — icon-first trophy/star readout!)
        const dailyX = GRID_X;
        const dailyBest = p.dailyBestByDate[getTodayDateKey()] ?? 0;
        const dailyPressed = ctx.pressedId === 'btn_daily';
        const dy = stripY + (dailyPressed ? 2.5 : 0);
        drawChromeCard(dailyX, dy, cardW, cardH, 22, false, dailyPressed ? 2.5 : 5, 3.0);
        this._draw3DSunkenSlot(g, dailyX + 17, dy + 17, 54, 54, 15, chrome.wellBg, chrome.wellBot, chrome.wellBounce);
        const calTex = this.art.getUiIcon('calendar');
        if (calTex) {
            g.drawTexture(calTex, dailyX + 22, dy + 22, 44, 44);
        }
        this._drawDisplayText(
            g,
            '每日棋局',
            dailyX + 86,
            dy + 30,
            18.5,
            '#FFFFFF',
            '#FFF8E7',
            chrome.textStroke,
            chrome.textExtrude,
            3.4,
            1.8,
            'left'
        );
        const trophyTex = this.art.getUiIcon('trophy');
        if (trophyTex) {
            g.drawTexture(trophyTex, dailyX + 84, dy + 47, 22, 22);
        }
        this._drawDisplayText(
            g,
            dailyBest > 0 ? `${dailyBest}` : '★ ★ ★',
            dailyX + 111,
            dy + 58,
            dailyBest > 0 ? 15 : 13,
            '#FFFFFF',
            chrome.goldBright,
            chrome.textStroke,
            chrome.textExtrude,
            2.2,
            1.2,
            'left'
        );
        const dArrowX = dailyX + cardW - 28;
        g.drawCircle(dArrowX, dy + cardH * 0.5, 13, chrome.wellBg, chrome.subRimTop, 1.3);
        this._drawTierText(g, '▶', dArrowX + 1, dy + cardH * 0.5, 11, 'T2', '#F8E8C4', 'center');
        if (allowHits) {
            ctx.registerHit('btn_daily', dailyX, stripY, cardW, cardH + 8, ctx.onStartDaily);
        }

        // 5B. Right Card: Daily Treasure Gift (`每日宝匣`, x = 368 .. 660 — pure coin chip!)
        const giftX = GRID_X + cardW + GUTTER;
        const giftReady = claims.dailyGift;
        const giftPressed = ctx.pressedId === 'btn_daily_gift';
        const gy = stripY + (giftPressed ? 2.5 : 0);
        drawChromeCard(giftX, gy, cardW, cardH, 22, giftReady, giftPressed ? 2.5 : 5, 3.0);
        this._draw3DSunkenSlot(g, giftX + 17, gy + 17, 54, 54, 15, chrome.wellBg, chrome.wellBot, chrome.wellBounce);
        const giftTex = this.art.getUiIcon('gift');
        if (giftTex) {
            const bob = giftReady ? Math.sin(time * 4.4) * 1.8 : 0;
            g.drawTexture(giftTex, giftX + 22, gy + 22 + bob, 44, 44);
        }
        this._drawDisplayText(
            g,
            '每日宝匣',
            giftX + 86,
            gy + 30,
            18.5,
            '#FFFFFF',
            giftReady ? '#FEF08A' : '#CBD5E1',
            chrome.textStroke,
            chrome.textExtrude,
            3.4,
            1.8,
            'left'
        );
        if (giftReady) {
            if (coinTex) {
                g.drawTexture(coinTex, giftX + 84, gy + 47, 22, 22);
            }
            this._drawDisplayText(
                g,
                `+${DAILY_FREE_GIFT_COINS}`,
                giftX + 111,
                gy + 58,
                15.5,
                '#FFFFFF',
                chrome.goldBright,
                chrome.textStroke,
                chrome.textExtrude,
                2.2,
                1.2,
                'left'
            );
        } else {
            this._drawTierText(g, '✓', giftX + 94, gy + 58, 15, 'T2', chrome.mutedText, 'left');
        }
        const gBadgeX = giftX + cardW - 28;
        if (giftReady) {
            g.drawCircle(gBadgeX, gy + cardH * 0.5, 13, '#157A4F', '#FCECC4', 1.3);
            this._drawDisplayText(g, '+', gBadgeX, gy + cardH * 0.5 - 0.5, 14, '#FFFFFF', '#E6FFFA', '#064E25', '#042F16', 1.0, 1.0);
        } else {
            g.drawCircle(gBadgeX, gy + cardH * 0.5, 13, chrome.wellBg, chrome.subRimBot, 1.1);
            this._drawTierText(g, '✓', gBadgeX, gy + cardH * 0.5, 12, 'T2', chrome.mutedText, 'center');
        }
        if (allowHits && giftReady) {
            ctx.registerHit('btn_daily_gift', giftX, stripY, cardW, cardH + 8, ctx.onClaimDailyGift);
        }

        // ---------------------------------------------------------------------
        // ROW 6: SINGLE FULL-WIDTH HERO PLAY CTA (x = 60 .. 660 — clean sculpted lockup, zero sub-prose!)
        // ---------------------------------------------------------------------
        const ctaY = stripY + cardH + g5;
        const curBp = model.blueprint;
        const diffSpec = DIFFICULTY_META[curBp.difficulty];
        this._drawCommercialButton(
            g,
            GRID_X,
            ctaY,
            GRID_W,
            ctaH,
            'primary',
            `第 ${p.currentLevel} 关`,
            undefined,
            ctx.pressedId === 'btn_play_main',
            time,
            true,
            'play'
        );
        if (curBp.difficulty === 'HARD' || curBp.difficulty === 'SUPER_HARD') {
            const isSup = curBp.difficulty === 'SUPER_HARD';
            const tagW = 92;
            const tagX = DESIGN_W * 0.5 - tagW * 0.5;
            this._draw3DCushion(
                g,
                tagX,
                ctaY - 13,
                tagW,
                25,
                12.5,
                isSup ? '#58298A' : '#8C1D3B',
                isSup ? '#311354' : '#520C1F',
                isSup ? '#1A0830' : '#2B040E',
                '#FCECC4',
                '#B5853A',
                2.5,
                1.8,
                false
            );
            this._drawDisplayText(
                g,
                isSup ? '★ 宗师' : '★ 困难',
                DESIGN_W * 0.5,
                ctaY - 0.5,
                11.5,
                '#FFFFFF',
                '#F8E8C4',
                '#1E0510',
                '#1E0510',
                1.0,
                1.0
            );
            void diffSpec;
        }
        if (allowHits) {
            ctx.registerHit('btn_play_main', GRID_X, ctaY, GRID_W, ctaH + 6, () => ctx.onStartCampaign(false));
        }

        // Subordinate Centered Stream Headstart Pill (Pure Iconic Formula: [🎬] | [⚡]+40% · [»»]+2)
        if (hasHeadstart) {
            const hsW = 286;
            const hsX = (DESIGN_W - hsW) * 0.5;
            const hsY = ctaY + ctaH + g6;
            const hsPressed = ctx.pressedId === 'btn_play_headstart';
            const hy = hsY + (hsPressed ? 2 : 0);
            drawChromeCard(hsX, hy, hsW, hsH, 22, true, hsPressed ? 2 : 4, 2.5);
            const vidTex = this.art.getUiIcon('video');
            const boltTex = this.art.getUiIcon('bolt');
            const stepsTex = this.art.getUiIcon('steps');
            if (vidTex) g.drawTexture(vidTex, hsX + 24, hy + 10, 24, 24);
            VfxDraw.withAlpha(g, 0.3, () => {
                g.drawLine(hsX + 60, hy + 11, hsX + 60, hy + hsH - 11, chrome.goldBright, 1);
            });
            if (boltTex) g.drawTexture(boltTex, hsX + 74, hy + 10, 24, 24);
            this._drawDisplayText(g, '+40%', hsX + 126, hy + hsH * 0.5, 14.5, '#FFFFFF', chrome.goldBright, chrome.textStroke, chrome.textExtrude, 1.8, 1.0);
            if (stepsTex) g.drawTexture(stepsTex, hsX + 178, hy + 10, 24, 24);
            this._drawDisplayText(g, '+2', hsX + 224, hy + hsH * 0.5, 14.5, '#FFFFFF', '#A7F3D0', chrome.textStroke, chrome.textExtrude, 1.8, 1.0);
            if (allowHits) {
                ctx.registerHit('btn_play_headstart', hsX, hsY, hsW, hsH + 6, () => ctx.onStartCampaign(true));
            }
        }

        // ---------------------------------------------------------------------
        // ROW 7: SYMMETRIC 3-COLUMN BOTTOM NAVIGATION DOCK (Bigger Icons + Ultra-Crisp 2-Char Labels!)
        // ---------------------------------------------------------------------
        drawChromeCard(GRID_X, barY, GRID_W, barH, 24, true, 6, 3.4);

        const navItems: Array<{
            id: BrickOverlayModal;
            icon: UiIconKind;
            title: string;
            dot: boolean;
        }> = [
            {
                id: 'workshop',
                icon: 'workshop',
                title: '工坊',
                dot: p.coins >= 180 && p.unlockedThemes.length <= 2,
            },
            {
                id: 'codex',
                icon: 'codex',
                title: '图鉴',
                dot: claims.codex,
            },
            {
                id: 'quests',
                icon: 'quests',
                title: '委托',
                dot: claims.quests,
            },
        ];

        const segW = GRID_W / 3; // Exact 200px per column (centers at 160, 360, 560)!
        for (let i = 0; i < navItems.length; i++) {
            const it = navItems[i];
            const sx = GRID_X + i * segW;
            const tabCx = sx + segW * 0.5;
            const hitId = `nav_${it.id}`;
            const pressed = ctx.pressedId === hitId;
            const yPush = pressed ? 2.5 : 0;

            if (i > 0) {
                VfxDraw.withAlpha(g, 0.36, () => {
                    g.drawLine(sx, barY + 15, sx, barY + barH - 15, chrome.cardLip, 2.2);
                    g.drawLine(sx + 2, barY + 15, sx + 2, barY + barH - 15, chrome.subRimTop, 1.0);
                });
            }

        // Uniform 44x44 3D Icon cleanly seated inside identical bounding box + aligned 14.5px label!
            const icTex = this.art.getUiIcon(it.icon);
            if (icTex) {
                g.drawTexture(icTex, tabCx - 22, barY + 8 + yPush, 44, 44);
            }

            this._drawDisplayText(
                g,
                it.title,
                tabCx,
                barY + 67 + yPush,
                14.5,
                '#FFFFFF',
                '#F8FAFC',
                chrome.textStroke,
                chrome.textExtrude,
                3.2,
                1.6
            );

            if (it.dot) {
                const dcx = tabCx + 22;
                const dcy = barY + 14 + yPush;
                g.drawCircle(dcx, dcy + 1.0, 8.8, 'rgba(0, 0, 0, 0.45)');
                g.drawCircle(dcx, dcy, 8.2, '#B81D3D', '#FCECC4', 1.3);
                this._drawDisplayText(g, '!', dcx, dcy, 10, '#FFFFFF', '#FFFBEB', '#4A0818', '#24030B', 0.8, 0.8);
            }
            if (allowHits) {
                ctx.registerHit(hitId, sx, barY - 4, segW, barH + 10, () => ctx.onOpenModal(it.id));
            }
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
                g.drawTexture(shadowTex, x - 22, y + 14, w + 44, h + 30);
            });
        }

        // Gold-Trimmed 3D Toy Showcase Frame spanning exact 600px Master Grid (x = 60 .. 660)!
        const frameTex = this.art.get3DCushionCardTex(
            w,
            h,
            26,
            theme.boardFrameInner,
            theme.boardFrameOuter,
            chrome.cardLip,
            chrome.goldBright,
            chrome.goldRim,
            8,
            4.8,
            false,
            chrome.cardContour
        );
        if (frameTex) {
            g.drawTexture(frameTex, x, y, w, h + 12);
        }

        const padX = 24;
        const padY = 24;
        const wellX = x + padX;
        const wellY = y + padY;
        const wellW = w - padX * 2;
        const wellH = h - padY * 2;

        g.drawPath(wellX, wellY, roundRectPath(wellW, wellH, 16), { fillStyle: theme.boardWellBg }, {
            strokeStyle: 'rgba(244, 214, 158, 0.16)',
            lineWidth: 1.2,
        });

        const drawMiniGate = (gx: number, gy: number, gw: number, gh: number, col: BrickColor) => {
            const pal = BRICK_PALETTE[col];
            g.drawPath(gx, gy, roundRectPath(gw, gh, 5), { fillStyle: pal.lipDark });
            g.drawPath(gx + 1, gy + 1, roundRectPath(gw - 2, gh - 2, 4), { fillStyle: pal.gateGlow });
            VfxDraw.withAlpha(g, 0.36, () => {
                if (gw > gh) g.drawRect(gx + 8, gy + 1.8, gw - 16, 2, '#FFFFFF');
                else g.drawRect(gx + 1.8, gy + 8, 2, gh - 16, '#FFFFFF');
            });
        };

        // 7x4 Boutique Precision 72px Diorama Grid: exact 48px inset (24px frame + 24px velvet tray) on ALL 4 SIDES!
        const cols = 7;
        const rows = 4;
        const cs = 72;
        const gridW = cols * cs; // 504
        const gridH = rows * cs; // 288
        const gx = Math.round(x + (w - gridW) * 0.5); // x + 48
        const gy = Math.round(y + (h - gridH) * 0.5); // y + 48

        // 4 Shredder Gates symmetrically centered on all 4 frame borders!
        drawMiniGate(gx + 96, y + 6, gridW - 192, 11, 'RED');
        drawMiniGate(gx + 96, y + h - 17, gridW - 192, 11, 'YELLOW');
        drawMiniGate(x + 6, gy + 48, 11, gridH - 96, 'GREEN');
        drawMiniGate(x + w - 17, gy + 48, 11, gridH - 96, 'BLUE');

        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const cx = gx + c * cs;
                const cy = gy + r * cs;
                g.drawPath(
                    cx + 2.5,
                    cy + 2.5,
                    roundRectPath(cs - 5, cs - 5, 8),
                    { fillStyle: (r + c) % 2 === 0 ? theme.cellEven : theme.cellOdd }
                );
                VfxDraw.withAlpha(g, 0.24, () => {
                    g.drawCircle(cx + cs * 0.5, cy + cs * 0.5, cs * 0.16, '#050816', chrome.wellBounce, 1.1);
                });
            }
        }

        const slidePulse = Math.max(0, Math.sin(time * 2.2)) * 8;
        const demoBricks: Array<{ color: BrickColor; dir: BrickDir; cells: GridCoord[]; ox: number; oy: number }> = [
            { color: 'RED', dir: 0, cells: [{ r: 0, c: 2 }, { r: 0, c: 3 }, { r: 0, c: 4 }], ox: 0, oy: -slidePulse },
            {
                color: 'GREEN',
                dir: 3,
                cells: [{ r: 1, c: 0 }, { r: 1, c: 1 }, { r: 2, c: 1 }, { r: 2, c: 2 }],
                ox: -slidePulse * 0.32,
                oy: 0,
            },
            {
                color: 'BLUE',
                dir: 1,
                cells: [{ r: 1, c: 5 }, { r: 1, c: 6 }, { r: 2, c: 4 }, { r: 2, c: 5 }],
                ox: slidePulse * 0.32,
                oy: 0,
            },
            { color: 'YELLOW', dir: 2, cells: [{ r: 3, c: 2 }, { r: 3, c: 3 }, { r: 3, c: 4 }], ox: 0, oy: 0 },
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

        // Twin Symmetrical Obsidian & Brushed-Brass Locksmith Anchors along the x = 360 center spine!
        const pillarTex = this.art.getStonePillar();
        if (pillarTex) {
            g.drawTexture(pillarTex, gx + 3 * cs + 3, gy + 1 * cs + 3, cs - 6, cs - 6);
            g.drawTexture(pillarTex, gx + 3 * cs + 3, gy + 2 * cs + 3, cs - 6, cs - 6);
        }
    }

    /** Theme-Cohesive & Symmetrical 600px Chapter Progress Card (x = 60 .. 660, zero lopsided protruding ribbon!) */
    private _drawChapterJourneyRail(
        g: Laya.Graphics,
        x: number,
        y: number,
        w: number,
        h: number,
        currentLevel: number,
        chrome: UiChromeTokens,
        time: number
    ): void {
        const chapter = Math.floor((currentLevel - 1) / 10) + 1;
        const curPos = ((currentLevel - 1) % 10) + 1;
        const chName = getProceduralChapterTitle(chapter);
        const chLabel = `第 ${chapter} 章  ·  ${chName}`;

        const cardTex = this.art.get3DCushionCardTex(
            w,
            h,
            22,
            chrome.cardTop,
            chrome.cardBot,
            chrome.cardLip,
            chrome.subRimTop,
            chrome.subRimBot,
            5,
            3.0,
            false,
            chrome.cardContour
        );
        if (cardTex) {
            g.drawTexture(cardTex, x, y, w, h + 9);
        }

        // Symmetrical Top Header Row: Left = Crown + Chapter (x + 22), Right = Mini Chest + Cinzel Ratio (x + w - 22)
        const crownTex = this.art.getUiIcon('crown');
        if (crownTex) {
            g.drawTexture(crownTex, x + 22, y + 11, 24, 24);
        }
        this._drawDisplayText(
            g,
            chLabel,
            x + 54,
            y + 23,
            15.5,
            '#FFFFFF',
            '#FFF3C4',
            chrome.textStroke,
            chrome.textExtrude,
            3.2,
            1.6,
            'left'
        );
        const miniChest = this.art.getUiIcon('chest');
        if (miniChest) {
            g.drawTexture(miniChest, x + w - 98, y + 11, 24, 24);
        }
        this._drawDisplayText(
            g,
            `${curPos} / 10`,
            x + w - 24,
            y + 23,
            14,
            '#FFFFFF',
            chrome.goldBright,
            chrome.textStroke,
            chrome.textExtrude,
            2.2,
            1.2,
            'right'
        );

        // Symmetrical 10-Node Track (38px left inset = 38px right inset, exact center = 360!)
        const railLeft = x + 38;
        const railRight = x + w - 38;
        const railY = y + 64;
        const stepX = (railRight - railLeft) / 9;

        this._draw3DSunkenSlot(
            g,
            railLeft - 6,
            railY - 5.5,
            railRight - railLeft + 12,
            11,
            5.5,
            chrome.wellBg,
            chrome.wellBot,
            chrome.wellBounce
        );
        if (curPos > 1) {
            g.drawPath(railLeft, railY - 3.5, roundRectPath((curPos - 1) * stepX, 7, 3.5), { fillStyle: '#1AC867' });
            g.drawPath(railLeft + 2, railY - 2.5, roundRectPath(Math.max(4, (curPos - 1) * stepX - 4), 2.5, 1.2), {
                fillStyle: '#BBF7D0',
            });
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
                const cs = active ? 40 + Math.sin(time * 5) * 1.8 : 36;
                if (active) {
                    VfxDraw.drawGlowCircle(g, nx, railY, 22, '#F59E0B', 0.45);
                }
                g.drawTexture(chestTex, nx - cs * 0.5, railY - cs * 0.52, cs, cs);
                continue;
            }

            const r = active ? 14.5 : 12.5;
            if (active) {
                VfxDraw.drawGlowCircle(g, nx, railY, r + 7, '#FFB800', 0.42);
            }

            const lipCol = done
                ? '#076630'
                : active
                  ? '#9E4B00'
                  : isSuper
                    ? '#4C1D95'
                    : isHard
                      ? '#881337'
                      : chrome.cardLip;
            const capCol = done
                ? '#1AC867'
                : active
                  ? '#FFB302'
                  : isSuper
                    ? '#9333EA'
                    : isHard
                      ? '#E11D48'
                      : chrome.wellBot;
            const rimCol = active
                ? '#FFFBEB'
                : done
                  ? '#BBF7D0'
                  : isSuper
                    ? '#E9D5FF'
                    : isHard
                      ? '#FECDD3'
                      : chrome.subRimTop;

            g.drawCircle(nx, railY + 2.2, r + 1.4, chrome.cardContour);
            g.drawCircle(nx, railY + 2.2, r, lipCol);
            g.drawCircle(nx, railY, r, capCol, rimCol, active ? 2.2 : 1.5);

            const label = done ? '✓' : `${pos}`;
            if (active) {
                this._drawDisplayText(g, label, nx, railY, 13, '#FFFFFF', '#FFF7CC', '#5C2402', '#3B1501', 2.6, 1.2);
            } else {
                this._drawTierText(
                    g,
                    label,
                    nx,
                    railY,
                    11,
                    'T2',
                    done || isHard || isSuper ? '#FFFFFF' : chrome.subText,
                    'center'
                );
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
            VfxDraw.drawGlowCircle(g, kx, ky, 26, '#FACC15', 0.45);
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

        // 12. Particles & Clean Numeric Floating Score Popups (ZERO horizontal text banners over the board!)
        this._renderParticlesAndFloats(g, ctx.particles, ctx.floatTexts, chrome);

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

        // On Web/Hub: Mirror-Symmetric 48..672 Top HUD with Hero Moves Shield DEAD-CENTER at X = 360!
        // On WeChat Mini-Game: Compact Left-Anchored Layout (22..500 <= 506) safely clear of wx capsule!
        const pauseX = isWeChatRuntime ? 22 : 48;
        const pauseW = isWeChatRuntime ? 54 : 50;
        const levelX = isWeChatRuntime ? 86 : 110;
        const levelW = isWeChatRuntime ? 142 : 158;
        const shieldCx = isWeChatRuntime ? 316 : DESIGN_W * 0.5; // Exact 360.0 on Web!
        const undoX = isWeChatRuntime ? 402 : 452;
        const undoW = isWeChatRuntime ? 98 : 158;

        // 1. Left: Theme-Harmonious Boutique Satin Pause Button (>= 48pt touch rule!)
        const pausePressed = ctx.pressedId === 'hud_pause';
        const py = topY + 2 + (pausePressed ? 2 : 0);
        this._draw3DCushion(
            g,
            pauseX,
            py,
            pauseW,
            50,
            16,
            chrome.cardTop,
            chrome.cardBot,
            chrome.cardLip,
            chrome.goldBright,
            chrome.goldRim,
            pausePressed ? 1.5 : 3.5,
            2.4,
            false
        );
        const pMidX = pauseX + pauseW * 0.5;
        g.drawPath(pMidX - 7.5, py + 15, roundRectPath(4.5, 20, 2.2), { fillStyle: '#FCECC4' });
        g.drawPath(pMidX + 3.0, py + 15, roundRectPath(4.5, 20, 2.2), { fillStyle: '#FCECC4' });
        if (allowHits) {
            ctx.registerHit('hud_pause', pauseX - 6, topY - 4, pauseW + 12, 64, ctx.onTogglePause);
        }

        // 2. Left-Center: Theme-Harmonious Cinzel Level Plaque + Difficulty Diamond Pips (ZERO verbose subtitle!)
        const lvTitle = model.mode === 'daily' ? '每日' : `Lv.${model.levelConfig.levelId}`;
        const lvFontSize = model.mode === 'daily' ? 17 : lvTitle.length >= 6 ? 16.5 : 19;
        const diffPal =
            model.difficulty === 'SUPER_HARD'
                ? { top: '#4D227A', bot: '#2A1047', lip: '#160629', rTop: '#E9D5FF', rBot: '#9333EA', pips: 3, pipCol: '#E9D5FF' }
                : model.difficulty === 'HARD'
                  ? { top: '#7D1B35', bot: '#4A0D1E', lip: '#24040C', rTop: '#FECDD3', rBot: '#BE123C', pips: 2, pipCol: '#FDA4AF' }
                  : model.difficulty === 'REWARD'
                    ? { top: '#784A12', bot: '#452807', lip: '#211202', rTop: '#FEF08A', rBot: '#CA8A04', pips: 3, pipCol: '#FDE047' }
                    : {
                          top: chrome.cardTop,
                          bot: chrome.cardBot,
                          lip: chrome.cardLip,
                          rTop: chrome.subRimTop,
                          rBot: chrome.subRimBot,
                          pips: 1,
                          pipCol: chrome.goldBright,
                      };

        this._draw3DCushion(
            g,
            levelX,
            topY + 2,
            levelW,
            50,
            16,
            diffPal.top,
            diffPal.bot,
            diffPal.lip,
            diffPal.rTop,
            diffPal.rBot,
            3.5,
            2.4,
            false
        );
        const lvMidX = levelX + levelW * 0.5;
        this._drawDisplayText(
            g,
            lvTitle,
            lvMidX,
            topY + 21,
            lvFontSize,
            '#FFFFFF',
            '#F5E8C8',
            chrome.textStroke,
            chrome.textExtrude,
            1.4,
            1.2
        );
        // 3 Precision Difficulty Diamond Pips cleanly indicating tier at a glance!
        const pipY = topY + 41;
        for (let pi = 0; pi < 3; pi++) {
            const px = lvMidX + (pi - 1) * 14;
            const lit = pi < diffPal.pips;
            VfxDraw.withAlpha(g, lit ? 0.96 : 0.25, () => {
                g.drawPoly(px, pipY, [0, -4, 4, 0, 0, 4, -4, 0], lit ? diffPal.pipCol : chrome.mutedText);
            });
        }

        // 3. Center Hero: Theme-Harmonious Boutique Horology Crest Moves Shield (Icon + Giant Cinzel Numeral!)
        const lowMoves = model.movesLeft <= 3;
        const mScale = 1 + ctx.uiJuice.movesPopT * 0.14;
        const shieldTop = topY - 6;
        const shieldW = 148;
        const shieldH = 86;
        g.save();
        if (Math.abs(mScale - 1) > 0.002) {
            g.scale(mScale, mScale, shieldCx, shieldTop + 42);
        }
        const shieldTex = this.art.get3DShieldMedallionTex(
            shieldW,
            shieldH,
            lowMoves,
            chrome.cardTop,
            chrome.cardBot,
            chrome.goldBright,
            chrome.goldRim
        );
        if (shieldTex) {
            g.drawTexture(shieldTex, shieldCx - shieldW * 0.5, shieldTop, shieldW, shieldH + 10);
        }
        const stepsIcon = this.art.getUiIcon('steps');
        if (stepsIcon) {
            g.drawTexture(stepsIcon, shieldCx - 11, shieldTop + 8, 22, 22);
        }
        this._drawDisplayText(
            g,
            `${model.movesLeft}`,
            shieldCx,
            shieldTop + 53,
            36,
            '#FFFFFF',
            lowMoves ? '#FFE4E6' : '#F8E8C4',
            lowMoves ? '#4A0818' : chrome.textStroke,
            lowMoves ? '#2B030C' : chrome.textExtrude,
            2.4,
            1.8
        );
        g.restore();

        // 4. Right-Center: Theme-Harmonious Boutique Undo Button (mirrors Level Plaque width on Web!)
        const canUndo = model.canUndo();
        const undoPressed = ctx.pressedId === 'hud_undo';
        VfxDraw.withAlpha(g, canUndo ? 1 : 0.45, () => {
            const uy = topY + 2 + (undoPressed ? 2 : 0);
            this._draw3DCushion(
                g,
                undoX,
                uy,
                undoW,
                50,
                16,
                chrome.cardTop,
                chrome.cardBot,
                chrome.cardLip,
                chrome.goldBright,
                chrome.goldRim,
                undoPressed ? 1.5 : 3.5,
                2.4,
                false
            );
            const undoTex = this.art.getUiIcon('undo');
            if (isWeChatRuntime) {
                if (undoTex) g.drawTexture(undoTex, undoX + (undoW - 28) * 0.5, uy + 11, 28, 28);
            } else {
                if (undoTex) g.drawTexture(undoTex, undoX + 42, uy + 11, 28, 28);
                this._drawDisplayText(g, '撤回', undoX + 94, uy + 25, 16, '#FFFFFF', '#F5E8C8', chrome.textStroke, chrome.textExtrude, 1.2, 1.2);
            }
        });
        if (allowHits && canUndo) {
            ctx.registerHit('hud_undo', undoX - 4, topY - 2, undoW + 8, 62, ctx.onUndoMove);
        }

        // 5. Far-Right (Web/Hub only): Mirror-Symmetric Quick-Audio Button (622..672, mirrors 48..98 Pause!)
        if (!isWeChatRuntime) {
            const audX = 622;
            const audW = 50;
            const audPressed = ctx.pressedId === 'hud_audio';
            const ay = topY + 2 + (audPressed ? 2 : 0);
            this._draw3DCushion(
                g,
                audX,
                ay,
                audW,
                50,
                16,
                chrome.cardTop,
                chrome.cardBot,
                chrome.cardLip,
                chrome.goldBright,
                chrome.goldRim,
                audPressed ? 1.5 : 3.5,
                2.4,
                false
            );
            const audTex = this.art.getUiIcon(p.muted ? 'audio_off' : 'audio_on');
            if (audTex) {
                VfxDraw.withAlpha(g, p.muted ? 0.65 : 1, () => {
                    g.drawTexture(audTex, audX + 11, ay + 11, 28, 28);
                });
            }
            if (allowHits) {
                ctx.registerHit('hud_audio', audX - 6, topY - 4, audW + 12, 64, () => {
                    if (!p.muted && p.bgmEnabled) ctx.onToggleBgm();
                    else if (!p.muted && !p.bgmEnabled) ctx.onToggleMute();
                    else {
                        ctx.onToggleMute();
                        if (!p.bgmEnabled) ctx.onToggleBgm();
                    }
                });
            }
        }
    }

    private _renderFlowBar(g: Laya.Graphics, ctx: BrickRenderContext, chrome: UiChromeTokens): void {
        const { model, safeTop } = ctx;
        const y = Math.max(LAYOUT.flowBarY + 2, safeTop + 114);
        const barX = 146;
        const barW = 448;
        const barH = 26;
        const ratio = Math.max(0, Math.min(1, model.flow / BRICK_RULES.flowMax));
        const trail = Math.max(ratio, Math.min(1, ctx.uiJuice.trailFlowPct / BRICK_RULES.flowMax));
        const flowActive = model.isFlowActive();

        // 1. Sleek Dead-Centered Gold-Collared Theme-Harmonious Energy Tube (combined left=126 .. right=594 -> center=360!)
        this._draw3DCushion(
            g,
            barX,
            y,
            barW,
            barH,
            13,
            chrome.cardBot,
            chrome.wellBg,
            chrome.cardLip,
            flowActive ? '#FFFBEB' : chrome.goldBright,
            flowActive ? '#F59E0B' : chrome.goldRim,
            3.5,
            2.4,
            false
        );

        const inX = barX + 4;
        const inW = barW - 8;
        const inH = barH - 8;
        if (trail > 0.01) {
            const tw = Math.max(inH, inW * trail);
            VfxDraw.withAlpha(g, 0.42, () => {
                g.drawPath(inX, y + 4, roundRectPath(tw, inH, inH * 0.5), { fillStyle: '#FFFBEB' });
            });
        }
        if (ratio > 0.01) {
            const fw = Math.max(inH, inW * ratio);
            g.drawPath(inX, y + 4, roundRectPath(fw, inH, inH * 0.5), {
                fillStyle: flowActive ? '#FFB800' : '#1AC867',
            });
            VfxDraw.withAlpha(g, 0.58, () => {
                g.drawPath(inX + 4, y + 5.5, roundRectPath(Math.max(4, fw - 8), inH * 0.38, 3), {
                    fillStyle: flowActive ? '#FFFBEB' : '#BBF7D0',
                });
            });
        }

        // Pure Horology Cinzel numeric readout inside the crystal tube (ZERO prose!)
        const tagText = flowActive
            ? `2×  ·  ${model.flowTimerSec.toFixed(1)}s`
            : model.combo >= 2
              ? `×${model.combo}  ·  ${Math.round(model.flow)}%`
              : `${Math.round(model.flow)}%`;
        this._drawDisplayText(
            g,
            tagText,
            barX + barW * 0.5 + 8,
            y + barH * 0.5,
            13,
            '#FFFFFF',
            flowActive ? '#FEF08A' : '#F8E8C4',
            '#07143B',
            '#040B24',
            2.4,
            1.2
        );

        // 2. Overlapping Left Boutique Medallion with Brushed-Gold Bolt/Flame Icon
        this._draw3DCushion(
            g,
            barX - 20,
            y - 6,
            38,
            38,
            19,
            flowActive ? '#B8791A' : chrome.cardTop,
            flowActive ? '#784708' : chrome.cardBot,
            chrome.cardLip,
            chrome.goldBright,
            chrome.goldRim,
            3,
            2.2,
            false
        );
        const gaugeIcon = this.art.getUiIcon(flowActive ? 'bolt' : model.combo >= 2 ? 'flame' : 'bolt');
        if (gaugeIcon) {
            g.drawTexture(gaugeIcon, barX - 13, y + 1, 24, 24);
        }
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
            for (let i = 0; i < b.cells.length; i++) {
                const cx = bl.gridLeft + b.cells[i].c * cs + ox + 3;
                const cy = bl.gridTop + b.cells[i].r * cs + oy + 2;
                const cw = cs - 6;
                const ch = cs - 9;
                VfxDraw.withAlpha(g, 0.16, () => {
                    g.drawPath(cx, cy, roundRectPath(cw, ch, 10), { fillStyle: '#0369A1' });
                });
                VfxDraw.withAlpha(g, 0.92, () => {
                    g.drawPath(cx + 1, cy + 1, roundRectPath(cw - 2, ch - 2, 10), undefined, {
                        strokeStyle: '#E0F2FE',
                        lineWidth: 3.2,
                    });
                });
                VfxDraw.withAlpha(g, 0.65, () => {
                    g.drawPath(cx + 3.5, cy + 3.5, roundRectPath(cw - 7, ch - 7, 8), undefined, {
                        strokeStyle: '#38BDF8',
                        lineWidth: 1.5,
                    });
                    g.drawPoly(cx + 2, cy + 2, [0, 0, 14, 0, 0, 14], '#F0F9FF');
                    g.drawPoly(cx + cw - 2, cy + ch - 2, [0, 0, -13, 0, 0, -13], '#BAE6FD');
                });
            }
            this._drawDirectionalChevronInlay(g, hub.x, hub.y - 2, b.dir, '#F0F9FF', '#083344', b.slideStop);

            const badgeX = hub.x + cs * 0.24;
            const badgeY = hub.y + cs * 0.23;
            g.drawCircle(badgeX, badgeY, 14.5, '#083344', '#E0F2FE', 2.2);
            this._drawTierText(g, `${b.iceCount}`, badgeX, badgeY, 14.5, 'T2', '#F0F9FF', 'center');
        }

        // 3D Golden Skeleton Key Medallion (Zero Emoji!)
        if (!isExiting && b.keyForLockId !== null) {
            const keyTex = this.art.getKeyBadge();
            const bob = Math.sin(ctx.time * 4.5 + b.id) * 2;
            const kx = b.iceCount > 0 ? hub.x + 18 : hub.x;
            const ky = (b.iceCount > 0 ? hub.y - 16 : hub.y) + bob;
            if (keyTex) {
                g.drawTexture(keyTex, kx - 23, ky - 23, 46, 46);
            } else {
                g.drawCircle(kx, ky, 13, '#FACC15', '#78350F', 2);
            }
        }

        // Obsidian & Brushed-Brass Precision Cross-Straps + Boutique Vault Padlock Overlay
        const isLocked = b.lockId !== null && !ctx.model.unlockedLockIds.has(b.lockId);
        if (!isExiting && isLocked) {
            const cs = bl.cellSize;
            const span = cs * 0.35;
            VfxDraw.withAlpha(g, 0.90, () => {
                g.drawLine(hub.x - span, hub.y - span, hub.x + span, hub.y + span, '#4A2F20', 6.5);
                g.drawLine(hub.x + span, hub.y - span, hub.x - span, hub.y + span, '#4A2F20', 6.5);
                g.drawLine(hub.x - span, hub.y - span, hub.x + span, hub.y + span, '#F5D8A8', 2.0);
                g.drawLine(hub.x + span, hub.y - span, hub.x - span, hub.y + span, '#F5D8A8', 2.0);
                for (const [rx, ry] of [
                    [hub.x - span, hub.y - span],
                    [hub.x + span, hub.y - span],
                    [hub.x - span, hub.y + span],
                    [hub.x + span, hub.y + span],
                ]) {
                    g.drawCircle(rx, ry, 2.8, '#FCECC4', '#141824', 1.1);
                }
            });
            const lockTex = this.art.getLockBadge();
            if (lockTex) {
                g.drawTexture(lockTex, hub.x - 24, hub.y - 25, 48, 48);
            } else {
                g.drawCircle(hub.x, hub.y, 15, '#D4A552', '#141824', 1.5);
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
        this._drawDirectionalChevronInlay(
            g,
            hub.x,
            hub.y + studOffsetY,
            dir,
            finish.giltInlay ? '#FEF08A' : pal.inlayLight,
            pal.inlayShadow,
            isSlideStop,
            finish.hasLegoStuds ? 0.84 : 1.0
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

        // Concentric tap ripple at brick hub
        if (cycle < 0.45) {
            const ripU = cycle / 0.45;
            VfxDraw.withAlpha(g, (1 - ripU) * 0.75, () => {
                g.drawCircle(hub.x, hub.y, 12 + ripU * 26, undefined, '#FFF3B0', 2.6);
            });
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
        const dockY = Math.min(LAYOUT.dockY - 12, DESIGN_H - 154 - safeBottom);
        const kinds: readonly BoosterKind[] = ['hint', 'hammer', 'sweep'];
        const pedW = 108;
        const pedH = 92;
        const gap = 54;
        const startX = (DESIGN_W - (pedW * 3 + gap * 2)) * 0.5;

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
            const by = dockY + (pressed ? 2.5 : 0);

            // 1. Theme-Harmonious Boutique Satin Pedestal (`r = 22`)
            const pedTex = this.art.get3DBoosterPedestalTex(
                pedW,
                pedH,
                armed,
                locked,
                chrome.cardTop,
                chrome.cardBot,
                chrome.cardLip,
                chrome.goldBright,
                chrome.goldRim
            );
            if (pedTex) {
                g.drawTexture(pedTex, bx, by, pedW, pedH + 8);
            }

            // 2. Subtle Sunken Icon Socket + Large Sculpted Jewel Booster Icon (Clean Icon-Pure Pedestal!)
            VfxDraw.withAlpha(g, locked ? 0.24 : 0.44, () => {
                g.drawCircle(bx + pedW * 0.5, by + pedH * 0.5, 31, armed ? '#3B0613' : chrome.wellBg);
            });
            const icTex = this.art.getUiIcon(kind);
            if (icTex) {
                VfxDraw.withAlpha(g, locked ? 0.36 : 1, () => {
                    g.drawTexture(icTex, bx + (pedW - 64) * 0.5, by + (pedH - 64) * 0.5, 64, 64);
                });
            }

            // 3. Refined Jewel Count / `+` Medallion on Top-Right Corner
            if (!locked) {
                const bcx = bx + pedW - 6;
                const bcy = by + 9;
                const hasStock = count > 0;
                const bR = hasStock || !ctx.isSteamPremium ? 15.5 : 18;
                g.drawCircle(bcx, bcy + 1.2, bR + 1, 'rgba(0, 0, 0, 0.45)');
                g.drawCircle(
                    bcx,
                    bcy,
                    bR,
                    hasStock ? '#157A4F' : '#AD7216',
                    '#FCECC4',
                    1.4
                );
                const bubbleLabel = hasStock
                    ? `${count}`
                    : ctx.isSteamPremium
                      ? `${BRICK_RULES.boosterCoinCost[kind]}`
                      : '+';
                this._drawDisplayText(
                    g,
                    bubbleLabel,
                    bcx,
                    bcy,
                    bubbleLabel === '+' ? 17 : bubbleLabel.length >= 3 ? 10.5 : 13.5,
                    '#FFFFFF',
                    '#FFFBEB',
                    '#062E1B',
                    '#041F12',
                    1.0,
                    1.0
                );
            }

            // 4. Minimalist Status Chip ONLY when Locked (`[🔒] Lv.N`) or Armed (`✕ 取消`) — ZERO idle text clutter!
            if (locked || armed) {
                const pillW = 86;
                const pillX = bx + (pedW - pillW) * 0.5;
                const pillY = by + pedH - 13;
                this._draw3DCushion(
                    g,
                    pillX,
                    pillY,
                    pillW,
                    24,
                    12,
                    armed ? '#BA4B5C' : '#594439',
                    armed ? '#7D2837' : '#3E2E26',
                    chrome.cardLip,
                    armed ? '#FFE0E6' : '#B89E8B',
                    armed ? '#A8384A' : '#7D6759',
                    2.0,
                    1.6,
                    false
                );
                if (locked) {
                    const lockIc = this.art.getUiIcon('lock');
                    if (lockIc) g.drawTexture(lockIc, pillX + 10, pillY + 3, 18, 18);
                    this._drawDisplayText(
                        g,
                        `Lv.${spec.unlockLevel}`,
                        pillX + pillW * 0.5 + 9,
                        pillY + 12,
                        11.5,
                        '#CBD5E1',
                        '#94A3B8',
                        chrome.textStroke,
                        chrome.textExtrude,
                        1.0,
                        1.0
                    );
                } else {
                    this._drawDisplayText(
                        g,
                        '× 取消',
                        bx + pedW * 0.5,
                        pillY + 12,
                        11.5,
                        '#FFFFFF',
                        '#FFE4E6',
                        '#420715',
                        '#24030B',
                        1.0,
                        1.0
                    );
                }
            }

            if (allowHits && !locked) {
                ctx.registerHit(hitId, bx - 14, dockY - 4, pedW + 28, pedH + 30, () => ctx.onUseBooster(kind));
            }
        }
    }

    // =========================================================================
    // 3D ROYAL MOLDED MODALS (Royal Match / Clash Royale Cobalt + Gold Collar + Warm Ivory-Cream Sheet!)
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
        const themeSpec = WORKSHOP_THEME_MAP[ctx.model.profile.equippedTheme] ?? WORKSHOP_THEME_MAP.lego_midnight;
        const casing =
            ribbonVariant === 'crimson'
                ? { top: '#8C3B48', bot: '#61232E', lip: '#381219' }
                : { top: themeSpec.boardFrameInner, bot: themeSpec.boardFrameOuter, lip: '#2E1C12' };

        // Cozy Warm Sunlit Wood Frame + Soft Honey-Cream Trim + Milk-Linen Inner Sheet!
        const shellTex = this.art.get3DModalShellTex(
            mw,
            mh,
            casing.top,
            casing.bot,
            casing.lip,
            '#FFFBF2',
            '#F5E8D3'
        );
        if (shellTex) {
            g.drawTexture(shellTex, mx, my, mw, mh + 14);
        }

        // Boutique Chamfered Horology Crest Header Plaque
        const ribbonW = onClose ? Math.min(mw - 120, 432) : Math.min(mw - 72, 444);
        const ribbonH = 54;
        const ribTex = this.art.get3DRibbonBannerTex(ribbonW, ribbonH, ribbonVariant);
        if (ribTex) {
            g.drawTexture(ribTex, (DESIGN_W - ribbonW) * 0.5, my - 21, ribbonW, ribbonH + 12);
        }
        const titleSize = title.length >= 13 ? 18.5 : 20.5;
        this._drawDisplayText(
            g,
            title,
            DESIGN_W * 0.5,
            my + 7,
            titleSize,
            '#FFFFFF',
            '#F8E5BE',
            '#140E08',
            '#0B0704',
            1.4,
            1.2
        );

        // Sleek Boutique Close Button on upper-right corner
        if (onClose) {
            const cx = mx + mw - 40;
            const cy = my - 11;
            this._drawCommercialButton(g, cx, cy, 46, 44, 'danger', '×', undefined, ctx.pressedId === 'modal_close', ctx.time, false);
            ctx.registerHit('modal_close', cx - 8, cy - 8, 62, 60, onClose);
        }
    }

    /** Archival Vellum / Celadon-Jade / Warm Champagne-Parchment Card inside Boutique Modal Sheet! */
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
                ? { top: '#F4FCF7', bot: '#D5EFE0', lip: '#5FA882', rTop: '#9CD9B9', rBot: '#5CA680', contour: '#246644' }
                : tone === 'gold'
                  ? { top: '#FFFDF7', bot: '#F3DFB0', lip: '#B89048', rTop: '#E8C986', rBot: '#BA9044', contour: '#6B4816' }
                  : { top: '#FFFFFF', bot: '#F7EFE0', lip: '#C4AB82', rTop: '#DFCBA8', rBot: '#BFA274', contour: '#7A5B32' };

        const tex = this.art.get3DCushionCardTex(
            w,
            h,
            radius,
            p.top,
            p.bot,
            p.lip,
            p.rTop,
            p.rBot,
            3,
            2.4,
            false,
            p.contour
        );
        if (tex) {
            g.drawTexture(tex, x, y, Math.round(w), Math.round(h) + 7);
        }
    }

    /** Warm Caramel Recessed Well / Track inside Ivory-Cream Modal Sheet (Soft warm honey top shadow — ZERO black smudge!) */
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
            '#E6D2AC',
            '#F2E3C4',
            'rgba(255, 255, 255, 0.92)',
            'rgba(135, 82, 20, 0.22)'
        );
        if (tex) {
            g.drawTexture(tex, x, y, Math.round(w), Math.round(h) + 3);
        }
    }

    /** Crisp Espresso / Umber / Jade Luxury Serif Typography on Warm Ivory-Cream Cards (Zero System Font!) */
    private _drawCreamText(
        g: Laya.Graphics,
        text: string,
        x: number,
        cy: number,
        size: number,
        color: string,
        align: 'left' | 'center' | 'right'
    ): void {
        const px = Math.max(10, Math.round(size));
        const ty = cy - px * 0.54;
        const font = `700 ${px}px ${resolveBrickFontFor(text)}`;
        VfxDraw.withAlpha(g, 0.55, () => {
            g.fillText(text, x, ty + 1, font, '#FFFFFF', align);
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

                // Clean Editorial Title + Pure Icon Perk Chips (ZERO 2-line marketing copy!)
                this._drawCreamText(g, sp.nameZh, mx + 144, ry + 32, 18.5, '#2C1806', 'left');
                let chipX = mx + 144;
                const chipY = ry + 56;
                if (sp.bonusStartFlow > 0) {
                    g.drawPath(chipX, chipY, roundRectPath(86, 26, 13), { fillStyle: '#D1FAE5' }, { strokeStyle: '#6EE7B7', lineWidth: 1 });
                    if (boltTex) g.drawTexture(boltTex, chipX + 7, chipY + 4, 18, 18);
                    this._drawCreamText(g, `+${sp.bonusStartFlow}%`, chipX + 54, chipY + 13, 12.5, '#065F46', 'center');
                    chipX += 94;
                }
                if (sp.bonusCoinPct > 0) {
                    g.drawPath(chipX, chipY, roundRectPath(86, 26, 13), { fillStyle: '#FEF3C7' }, { strokeStyle: '#FCD34D', lineWidth: 1 });
                    if (coinTex) g.drawTexture(coinTex, chipX + 7, chipY + 4, 18, 18);
                    this._drawCreamText(g, `+${sp.bonusCoinPct}%`, chipX + 54, chipY + 13, 12.5, '#92400E', 'center');
                    chipX += 94;
                }
                if (sp.bonusStartFlow === 0 && sp.bonusCoinPct === 0) {
                    g.drawPath(chipX, chipY, roundRectPath(78, 26, 13), { fillStyle: '#EFE4CE' }, { strokeStyle: '#D4B88A', lineWidth: 1 });
                    this._drawCreamText(g, '★ 典藏', chipX + 39, chipY + 13, 12, '#6E4E2E', 'center');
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

                this._draw3DSunkenSlot(g, mx + 48, ry + 17, 84, 84, 20, '#5E4030', '#4A3123', 'rgba(255,248,236,0.85)');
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

                this._drawCreamText(g, fp.nameZh, mx + 150, ry + 39, 18.5, '#2C1806', 'left');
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

        // Compact Wallet Footer Pill: [🪙] 217 (ZERO "持有金币：" label!)
        const footW = 162;
        const footX = DESIGN_W * 0.5 - footW * 0.5;
        const footY = my + mh - 68;
        this._drawCreamInsetWell(g, footX, footY, footW, 40, 20);
        if (coinTex) g.drawTexture(coinTex, footX - 6, footY - 3, 46, 46);
        this._drawCreamText(g, `${p.coins}`, footX + footW * 0.5 + 14, footY + 20, 18, '#4A2806', 'center');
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
                    this._draw3DSunkenSlot(g, wellX, wellY, wellS, wellS, 22, '#634433', '#4D3325', 'rgba(255,248,236,0.85)');
                    this._drawCodexEntryIcon(g, entry.id, wellX + wellS * 0.5, wellY + wellS * 0.5, entry.accentHex);
                    g.drawPath(cx + cellW - 72, cy + 14, roundRectPath(58, 24, 12), { fillStyle: '#D1FAE5' });
                    this._drawCreamText(g, `×${count}`, cx + cellW - 43, cy + 26, 12.5, '#065F46', 'center');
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
                    16.5,
                    seen ? '#2C1806' : '#9C7E54',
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
                    this._draw3DSunkenSlot(g, wellX, wellY, wellS, wellS, 24, '#634433', '#4D3325', 'rgba(255,248,236,0.85)');
                    this._drawCodexEntryIcon(g, entry.id, wellX + wellS * 0.5, wellY + wellS * 0.5, entry.accentHex);
                    g.drawPath(sx + sw - 92, sy + (sh - 32) * 0.5, roundRectPath(70, 32, 16), { fillStyle: '#D1FAE5' });
                    this._drawCreamText(g, `×${count}`, sx + sw - 57, sy + sh * 0.5, 14.5, '#065F46', 'center');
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
                    20,
                    seen ? '#2C1806' : '#9C7E54',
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

            // Left Warm Cocoa Jewel Action Cushion (soft & harmonious on cream!)
            this._draw3DSunkenSlot(g, mx + 48, ry + 25, 64, 64, 18, '#664736', '#4F3526', 'rgba(255,248,236,0.85)');
            const qIcon = this.art.getUiIcon(qm.icon);
            if (qIcon) g.drawTexture(qIcon, mx + 57, ry + 34, 46, 46);

            // Center: Minimalist Tag + Cinzel Ratio + Sleek Progress Tube + Inline Coin Chip
            this._drawCreamText(g, qm.shortZh, mx + 128, ry + 32, 16.5, '#2C1806', 'left');
            this._drawCreamText(g, `${q.progress} / ${q.target}`, mx + 414, ry + 32, 15, '#5C3A14', 'right');
            this._drawCreamProgressBar(g, mx + 128, ry + 51, 286, 16, ratio, '#1AC867', '#BBF7D0');

            g.drawPath(mx + 128, ry + 76, roundRectPath(82, 24, 12), { fillStyle: '#FEF3C7' }, { strokeStyle: '#F59E0B', lineWidth: 1 });
            if (coinTex) g.drawTexture(coinTex, mx + 134, ry + 79, 18, 18);
            this._drawCreamText(g, `+${q.rewardCoins}`, mx + 178, ry + 88, 13, '#92400E', 'center');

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
            { id: 'p_vib', icon: 'vibrate', label: '震动', on: p.hapticsEnabled, state: p.hapticsEnabled ? 'ON' : 'OFF', fn: ctx.onToggleHaptics },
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
            this._draw3DSunkenSlot(g, cx + 18, cy + 25, 68, 68, 20, '#664736', '#4F3526', 'rgba(255,248,236,0.85)');
            const icTex = this.art.getUiIcon(t.icon);
            if (icTex) {
                VfxDraw.withAlpha(g, t.on ? 1 : 0.45, () => {
                    g.drawTexture(icTex, cx + 28, cy + 35, 48, 48);
                });
            }

            this._drawCreamText(g, t.label, cx + 154, cy + 38, 18, '#42281A', 'center');
            const swX = cx + 106;
            const swY = cy + 62;
            const swW = 96;
            const swH = 34;
            const swBtn = this.art.getGlossyButtonTex(
                swW,
                swH,
                t.on ? '#39B883' : '#8C7466',
                t.on ? '#259668' : '#735D50',
                t.on ? '#197550' : '#5C493E',
                t.on ? '#0F4D34' : '#3D2F27',
                0.18,
                false
            );
            if (swBtn) {
                g.drawTexture(swBtn, swX, swY, swW, swH + 8);
            }
            this._drawDisplayText(
                g,
                t.state,
                swX + swW * 0.5,
                swY + swH * 0.5,
                13.5,
                '#FFFFFF',
                '#F8EED6',
                '#082418',
                '#051810',
                1.2,
                1.0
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
            this._draw3DSunkenSlot(g, tx + 12, ty + 11, 40, 40, 14, '#664736', '#4F3526', 'rgba(255,248,236,0.85)');
            const ic = this.art.getUiIcon(st.icon);
            if (ic) g.drawTexture(ic, tx + 17, ty + 16, 30, 30);
            this._drawCreamText(g, st.value, tx + tileW * 0.5 + 22, ty + 31, 22, st.accent, 'center');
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
        for (let i = 0; i < particles.length; i++) {
            const p = particles[i];
            if (!p.active) continue;
            const ratio = Math.max(0, 1 - p.t / p.dur);
            if (ratio <= 0.01) continue;
            VfxDraw.withAlpha(g, ratio, () => {
                const r = Math.max(1.8, p.size * ratio);
                if (p.diamond) {
                    g.drawPoly(p.x, p.y, [0, -r * 1.3, r, 0, 0, r * 1.3, -r, 0], p.color);
                } else {
                    g.drawCircle(p.x, p.y, r, p.color);
                }
            });
        }

        // Sleek High-Contrast Obsidian Pill Callouts so floating text NEVER washes out over bright bricks!
        for (let i = 0; i < floats.length; i++) {
            const f = floats[i];
            if (!f.active) continue;
            const p = f.t / f.dur;
            const alpha = p > 0.65 ? Math.max(0, 1 - (p - 0.65) / 0.35) : 1;
            if (alpha <= 0.01) continue;
            VfxDraw.withAlpha(g, alpha, () => {
                const pw = Math.max(76, f.text.length * (f.size * 0.78) + 26);
                const ph = Math.max(28, f.size + 12);
                const px = Math.max(16, Math.min(DESIGN_W - pw - 16, f.x - pw * 0.5));
                const py = f.y - ph * 0.5;
                g.drawPath(px, py, roundRectPath(pw, ph, ph * 0.5), { fillStyle: 'rgba(62, 38, 25, 0.90)' }, {
                    strokeStyle: f.color,
                    lineWidth: 1.5,
                });
                this._drawTierText(g, f.text, px + pw * 0.5, f.y, Math.min(16, f.size), 'T2', f.color, 'center');
            });
        }
        void chrome;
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

    private _drawTapRipples(g: Laya.Graphics, ripples: readonly TapRippleVfx[]): void {
        for (let i = 0; i < ripples.length; i++) {
            const rp = ripples[i];
            if (!rp.active) continue;
            const u = Math.max(0, Math.min(1, rp.t / rp.dur));
            const r = 8 + u * 28;
            VfxDraw.withAlpha(g, (1 - u) * 0.55, () => {
                g.drawPoly(
                    rp.x,
                    rp.y,
                    [
                        0, -r,
                        r * 0.25, -r * 0.25,
                        r, 0,
                        r * 0.25, r * 0.25,
                        0, r,
                        -r * 0.25, r * 0.25,
                        -r, 0,
                        -r * 0.25, -r * 0.25,
                    ],
                    undefined,
                    rp.color,
                    1.8
                );
            });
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
                top: '#3BB884',
                mid: '#26996A',
                bot: '#1A7A53',
                lip: '#105237',
                contour: '#0B3B27',
                textBot: '#F2FFF9',
                textStroke: '#104D33',
                textExtrude: '#0A3623',
                sub: '#DFFAEF',
                gloss: 0.24,
            },
            amber: {
                top: '#F0AE52',
                mid: '#D98C2B',
                bot: '#B86E18',
                lip: '#7D470C',
                contour: '#542D06',
                textBot: '#FFF9EC',
                textStroke: '#663808',
                textExtrude: '#472504',
                sub: '#FFF1D4',
                gloss: 0.24,
            },
            accent: {
                top: '#5C91CC',
                mid: '#4275B0',
                bot: '#2F598C',
                lip: '#1E3C63',
                contour: '#142A47',
                textBot: '#F0F6FF',
                textStroke: '#1E3C63',
                textExtrude: '#142A47',
                sub: '#E0EDFF',
                gloss: 0.22,
            },
            danger: {
                top: '#D4576B',
                mid: '#B53D51',
                bot: '#91293B',
                lip: '#611825',
                contour: '#450F18',
                textBot: '#FFF2F4',
                textStroke: '#5E1824',
                textExtrude: '#420F18',
                sub: '#FFE0E6',
                gloss: 0.20,
            },
            ghost: {
                top: '#785F51',
                mid: '#5E483C',
                bot: '#47352C',
                lip: '#2E211A',
                contour: '#211712',
                textBot: '#FAF0E6',
                textStroke: '#33231A',
                textExtrude: '#211610',
                sub: '#EBD9C8',
                gloss: 0.16,
            },
        };

        const st = styles[variant];
        const maxLip = w >= 180 && h >= 68 ? 4.2 : 3.0;
        const yPush = pressed ? maxLip - 1.2 : 0;

        // 1. Unified Single-Pass 2x-Retina 3D Candy Toy Button (shadow + contour + 3D lip + cap + horizon gloss!)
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
            g.drawTexture(btnTex, x, y, Math.round(w), Math.round(h) + maxLip + 5);
        } else {
            g.drawPath(x, y + yPush, roundRectPath(w, h, Math.min(24, h * 0.36)), { fillStyle: st.mid });
        }

        // 2. Periodic Diagonal Glint Sheen on Hero Primary CTA
        if (sheenEnabled && !pressed) {
            const phase = time % BRICK_FEEL.SHEEN_PERIOD_SEC;
            if (phase < BRICK_FEEL.SHEEN_PASS_SEC) {
                const u = phase / BRICK_FEEL.SHEEN_PASS_SEC;
                const sx = x + 26 + u * Math.max(20, w - 76);
                VfxDraw.withAlpha(g, Math.sin(u * Math.PI) * 0.28, () => {
                    g.drawPoly(sx, y + 6, [0, 0, 26, 0, 10, h - 12, -16, h - 12], '#FFFFFF');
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
                tw += str.charCodeAt(i) > 255 ? sz * 1.02 : sz * 0.6;
            }
            return tw;
        };

        if (subLabel) {
            const mainSize = h >= 86 ? (w < 210 ? 18.5 : 23.5) : h >= 76 ? (w < 210 ? 18 : 21) : 17.5;
            const strokePx = mainSize >= 20 ? 4.2 : 3.5;
            const extrudePx = mainSize >= 20 ? 2.4 : 1.8;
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
            const padCompensation = Math.ceil(strokePx + 6) * 2;
            const textW = labelTex ? Math.max(18, labelTex.w - padCompensation) : measureBtnTextW(label, mainSize);
            const iconSize = Math.max(22, Math.round(mainSize * 1.32));
            const gap = 8;
            const totalW = iconTex ? iconSize + gap + textW : textW;
            const startLeft = x + (w - totalW) * 0.5;
            const mainCy = y + yPush + h * 0.38;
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
                13,
                st.sub,
                '#FFFFFF',
                st.textStroke,
                st.textExtrude,
                2.6,
                1.2
            );
        } else {
            const mainSize = h >= 86 ? 25.5 : h >= 70 ? 22 : h >= 52 ? 17 : 15.5;
            const strokePx = mainSize >= 19 ? 4.0 : 3.3;
            const extrudePx = mainSize >= 19 ? 2.2 : 1.7;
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
            const padCompensation = Math.ceil(strokePx + 6) * 2;
            const textW = labelTex ? Math.max(18, labelTex.w - padCompensation) : measureBtnTextW(label, mainSize);
            const iconSize = Math.max(22, Math.round(mainSize * 1.32));
            const gap = 8;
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
        const px = Math.max(10, Math.round(size));
        const ty = cy - px * 0.54;
        const font = `700 ${px}px ${resolveBrickFontFor(text)}`;
        if (tier === 'T1' || (tier === 'T2' && px >= 18)) {
            VfxDraw.drawText(g, text, x, ty, font, color, '#060919', 2.2, align);
        } else {
            VfxDraw.drawCrispText(g, text, x, ty, font, color, align, 0.78);
        }
    }
}
