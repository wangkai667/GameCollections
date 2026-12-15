/**
 * 《一抽带一串：连锁收杂物》 (Chain Tidy) — Commercial v2.0 Cozy Studio 2D Renderer.
 * Renders:
 * - 4 Nano Banana AI Room Desk Backgrounds + 23 cutout 2.5D studio item sprites + Cozy Desk Companions
 * - Premultiplied-alpha soft Gaussian contact drop shadows & warm sunlit tabletop atmosphere
 * - Elastic Bézier cables, sagging hemp clotheslines with clothespins, magnetic field + tremble + arcs,
 *   Pull-Out Wooden Tray handle cues, Masking Tape Seals + curling tape-rip animation
 * - Animated Level 1 tutorial hand-coach, Combo Tier banners, Fever Vacuum Vortex, HUD & Prop Dock
 * - Flagship Title Hub, Clutter Codex Modal, Cozy Room Decor Modal, Pause, Clutch Revive, Victory & Fail!
 */

import { VfxDraw } from '../framework/mvp/VfxDraw';
import { ChainTidyArtCache } from './ChainTidyArtCache';
import {
    ALL_PROP_KINDS,
    BoardFormation,
    CATEGORY_MAP,
    CODEX_ITEM_ORDER,
    computeDailyPercentile,
    computeLevelBlueprint,
    DESIGN_H,
    DESIGN_W,
    DIFFICULTY_TIER_MAP,
    getLevelIntroInfo,
    getMasteryRank,
    ITEM_CATALOG,
    LAYOUT,
    LEVEL_EVENT_MAP,
    PROP_CATALOG,
    PropKind,
    TIDY_RULES,
    TidyCategory,
} from './ChainTidyConfig';
import {
    CODEX_MILESTONES,
    DAILY_ALL_QUEST_BONUS_COINS,
    DESK_COMPANIONS,
    DeskCompanionId,
    DeskThemeId,
    ensureDailyQuests,
    getTodayKey,
    getUniqueCodexCount,
    hasClaimableDailyQuest,
    ROOM_THEME_MAP,
    ROOM_THEMES,
    RoomAmbientMood,
} from './ChainTidyMeta';
import { ChainTidyModel, FrostSeal, OrderBox, TapeSeal, TidyItem } from './ChainTidyModel';

export type TidyOverlayModal = 'none' | 'codex' | 'room' | 'quests';
export type RoomShopTab = 'themes' | 'companions' | 'loadout';

export interface TidyHitRect {
    id: string;
    x: number;
    y: number;
    w: number;
    h: number;
    onClick: () => void;
}

export interface TidyParticle {
    active: boolean;
    x: number;
    y: number;
    vx: number;
    vy: number;
    r: number;
    color: string;
    t: number;
    dur: number;
    star: boolean;
}

export interface TidyFloatText {
    active: boolean;
    x: number;
    y: number;
    text: string;
    color: string;
    stroke: string;
    size: number;
    t: number;
    dur: number;
}

export interface MagnetArcVfx {
    active: boolean;
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    t: number;
    dur: number;
    seed: number;
}

export interface TapeRipVfx {
    active: boolean;
    x: number;
    y: number;
    angle: number;
    t: number;
    dur: number;
}

export interface ComboBannerVfx {
    active: boolean;
    label: string;
    color: string;
    combo: number;
    t: number;
    dur: number;
}

/** Crisp non-ring tap impact burst (sharp directional ticks + 4-point sparkles — ZERO circular ring/halo VFX!). */
export interface TapBurstVfx {
    active: boolean;
    x: number;
    y: number;
    color: string;
    t: number;
    dur: number;
    kind: 'normal' | 'anchor' | 'blocked';
    seed: number;
}

/** Gleaming golden coin flying smoothly into the HUD Coin Pill on box seal / piggy / reward! */
export interface FlyingCoinVfx {
    active: boolean;
    sx: number;
    sy: number;
    cx: number;
    cy: number;
    tx: number;
    ty: number;
    t: number;
    dur: number;
    delay: number;
    index: number;
}

/** Crisp 3-stage parcel seal-and-ship VFX (Flap Fold -> Tape Zip -> ✓ 满封 Stamp -> Launch Off — ZERO rings!). */
export interface BoxSealVfx {
    active: boolean;
    x: number;
    y: number;
    category: TidyCategory;
    color: string;
    t: number;
    dur: number;
}

/** Smooth spring & counter animation state for commercial-grade UI liveliness (zero-GC plain object). */
export interface TidyUiJuice {
    modalAnimT: number;
    displayCoins: number;
    coinPopAnim: number;
    remPopAnim: number;
    displayFever: number;
    feverFlashAnim: number;
    comboPopAnim: number;
}

export interface TidyRenderInput {
    model: ChainTidyModel;
    activeModal: TidyOverlayModal;
    roomTab: RoomShopTab;
    roomPage: number;
    codexPage: number;
    selectedLoadoutSlot: 0 | 1 | 2;
    time: number;
    safeTop: number;
    safeBottom: number;
    particles: readonly TidyParticle[];
    floatTexts: readonly TidyFloatText[];
    magnetArcs: readonly MagnetArcVfx[];
    tapeRips: readonly TapeRipVfx[];
    tapBursts: readonly TapBurstVfx[];
    flyingCoins: readonly FlyingCoinVfx[];
    boxSeals: readonly BoxSealVfx[];
    uiJuice: TidyUiJuice;
    comboBanner: ComboBannerVfx;
    toastText: string;
    toastTimer: number;
    victoryRevealSec: number;
    pressedId: string | null;
    registerHit: (id: string, x: number, y: number, w: number, h: number, onClick: () => void) => void;
    onStartCampaign: (withHeadstart: boolean) => void;
    onStartDaily: () => void;
    onOpenModal: (m: TidyOverlayModal) => void;
    onSetRoomTab: (tab: RoomShopTab) => void;
    onSetRoomPage: (page: number) => void;
    onSetCodexPage: (page: number) => void;
    onSelectLoadoutSlot: (slot: 0 | 1 | 2) => void;
    onEquipLoadoutProp: (prop: PropKind) => void;
    onReturnTitle: () => void;
    onTogglePause: () => void;
    onToggleMute: () => void;
    onToggleBgm: () => void;
    onToggleHaptics: () => void;
    onRestartLevel: () => void;
    onNextLevel: () => void;
    onUseProp: (kind: PropKind) => void;
    onWatchReviveAd: () => void;
    onDeclineRevive: () => void;
    onClaimDoubleCoins: () => void;
    onSelectTheme: (id: DeskThemeId) => void;
    onToggleAutoRotate: () => void;
    onSelectCompanion: (id: Exclude<DeskCompanionId, 'none'>) => void;
    onClaimMilestone: (id: string) => void;
    onClaimDailyGift: () => void;
    onClaimDailyQuest: (questId: string) => void;
    onClaimDailyAllBonus: () => void;
}

const INK = '#2B1B12';

/** Unified Cozy Sunlit Honey-Cream & Pastel UI Palette (Joyful, bright, tactile — zero dark gloomy slabs!). */
const UI = {
    creamTile: '#FFFDFA',
    creamLip: '#E3C49D',
    creamTint: '#FFF6E8',
    creamInset: '#F1DFC4',
    creamBorder: '#DFBD91',
    creamBorderSoft: '#EAD3B3',
    chromeGold: '#F4A62A',
    paperBg: '#FFFDFA',
    paperTint: '#FFF5E5',
    paperInset: '#F5E7D2',
    paperBorder: '#DFAF78',
    paperInner: '#F3E3CA',
    cardBorder: '#E9D3B4',
    ink: '#4A2C18',
    inkSub: '#866246',
    inkMuted: '#AE9279',
    ghostBg: '#F9EFE0',
    ghostBorder: '#E0C4A0',
    ghostInk: '#6B462B',
    activePill: '#F59E0B',
    activePillDark: '#D97706',
    dangerBg: '#FFF1F2',
    dangerBorder: '#F43F5E',
    emeraldTop: '#1EC288',
    emeraldLip: '#0E9162',
    goldTop: '#FBA424',
    goldLip: '#CC740B',
    coralTop: '#FF5D7A',
    coralLip: '#CC3250',
    amberTop: '#F97C36',
    amberLip: '#C65112',
    scrimColor: '#4A2E1A',
} as const;

function roundRectCmds(w: number, h: number, r: number): Array<unknown> {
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

function drawRoundedBox(
    g: Laya.Graphics,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    fill?: string,
    stroke?: string,
    lineWidth = 2
): void {
    g.drawPath(
        x,
        y,
        roundRectCmds(w, h, r),
        fill ? { fillStyle: fill } : undefined,
        stroke ? { strokeStyle: stroke, lineWidth } : undefined
    );
}

/** Tactile milky-cream porcelain pill with soft warm caramel 3D lip & crisp pastel rim. */
function drawChromePill(
    g: Laya.Graphics,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    fill: string = UI.creamTile,
    border: string = UI.creamBorder,
    borderW = 1.6
): void {
    VfxDraw.withAlpha(g, 0.22, () => {
        drawRoundedBox(g, x, y + 3, w, h, r, '#9E6E3E');
    });
    drawRoundedBox(g, x, y, w, h, r, fill, border, borderW);
    VfxDraw.withAlpha(g, 0.65, () => {
        g.drawLine(x + r, y + 1.5, x + w - r, y + 1.5, '#FFFFFF', 1.4);
    });
}

/** Airy sunlit cream modal frame: soft warm caramel shadow + snow-cream surface + honey rim + warm header band. */
function drawParchmentModal(g: Laya.Graphics, x: number, y: number, w: number, h: number, headerH = 0): void {
    VfxDraw.withAlpha(g, 0.26, () => {
        drawRoundedBox(g, x, y + 12, w, h, 32, '#5C3718');
    });
    drawRoundedBox(g, x, y + 4, w, h, 32, UI.creamLip);
    drawRoundedBox(g, x, y, w, h, 32, UI.paperBg, UI.paperBorder, 2.8);
    if (headerH > 0) {
        drawRoundedBox(g, x + 4, y + 4, w - 8, headerH, 28, UI.paperTint);
        g.drawLine(x + 26, y + headerH + 4, x + w - 26, y + headerH + 4, UI.paperInner, 1.5);
    }
    drawRoundedBox(g, x + 10, y + 10, w - 20, h - 20, 24, undefined, UI.paperInner, 1.3);
}

/** Calm, consistent modal close button (warm sand surface + espresso X — zero loud crimson warning square). */
function drawModalCloseBtn(g: Laya.Graphics, x: number, y: number, size = 44, pressed = false): void {
    const dy = pressed ? 2 : 0;
    drawRoundedBox(g, x, y + dy, size, size, 14, UI.ghostBg, UI.ghostBorder, 1.8);
    const pad = Math.round(size * 0.31);
    g.drawLine(x + pad, y + dy + pad, x + size - pad, y + dy + size - pad, UI.ghostInk, 3.0);
    g.drawLine(x + size - pad, y + dy + pad, x + pad, y + dy + size - pad, UI.ghostInk, 3.0);
}

/** Delicate bronze ornament divider (`━━━ ◆ ━━━`) for commercial modal & lobby typography framing. */
function drawDividerOrnament(g: Laya.Graphics, cx: number, y: number, halfW: number, color: string = UI.paperBorder): void {
    VfxDraw.withAlpha(g, 0.65, () => {
        g.drawLine(cx - halfW, y, cx - 12, y, color, 1.6);
        g.drawLine(cx + 12, y, cx + halfW, y, color, 1.6);
    });
    g.drawPoly(cx, y, [0, -5, 5, 0, 0, 5, -5, 0], color);
}

/** Elastic overshoot spring curve (`0 -> 1.032 -> 1.0`) for snappy commercial modal entrances! */
function springModalScale(t: number): number {
    const u = Math.max(0, Math.min(1, t));
    if (u >= 1) return 1;
    const c1 = 1.70158;
    const c3 = c1 + 1;
    const inv = u - 1;
    return 0.86 + 0.14 * (1 + c3 * inv * inv * inv + c1 * inv * inv);
}

/** Transforms canvas cleanly around screen center for modal spring pop-in & smooth alpha fade. */
function withModalSpring(g: Laya.Graphics, animT: number, fn: () => void): void {
    const u = Math.max(0, Math.min(1, animT));
    if (u >= 0.999) {
        fn();
        return;
    }
    const sc = springModalScale(u);
    const alpha = Math.min(1, u * 2.2);
    VfxDraw.withAlpha(g, alpha, () => {
        g.save();
        g.translate(DESIGN_W * 0.5, DESIGN_H * 0.5);
        g.scale(sc, sc);
        g.translate(-DESIGN_W * 0.5, -DESIGN_H * 0.5);
        fn();
        g.restore();
    });
}

/** Calm low-contrast secondary/cancel ghost button (keeps strict 1-dominant-CTA hierarchy per screen). */
function drawGhostButton(
    g: Laya.Graphics,
    x: number,
    y: number,
    w: number,
    h: number,
    label: string,
    pressed: boolean,
    fontSize = 17,
    opts?: { accentFill?: string; accentBorder?: string; accentInk?: string; withPlayIcon?: boolean }
): void {
    const dy = pressed ? 2 : 0;
    const fill = opts?.accentFill ?? UI.ghostBg;
    const border = opts?.accentBorder ?? UI.ghostBorder;
    const ink = opts?.accentInk ?? UI.ghostInk;
    drawRoundedBox(g, x, y + dy, w, h, Math.min(18, h * 0.42), fill, border, 1.8);
    if (opts?.withPlayIcon) {
        const ix = x + 28;
        const iy = y + dy + h * 0.5;
        g.drawCircle(ix, iy, 11, '#F59E0B');
        g.drawPoly(ix + 1, iy, [-3.5, -5, 5.5, 0, -3.5, 5], '#FFFFFF');
        VfxDraw.drawText(g, label, x + w * 0.5 + 10, y + dy + (h - fontSize) * 0.5 - 2, `bold ${fontSize}px`, ink, 'transparent', 0, 'center');
    } else {
        VfxDraw.drawText(g, label, x + w * 0.5, y + dy + (h - fontSize) * 0.5 - 2, `bold ${fontSize}px`, ink, 'transparent', 0, 'center');
    }
}

export class ChainTidyRenderer {
    private readonly _art = new ChainTidyArtCache();
    private readonly _sortedItemsScratch: TidyItem[] = [];

    public preloadAssets(): void {
        this._art.preloadStudioAssetsAsync();
    }

    public render(g: Laya.Graphics, input: TidyRenderInput): void {
        VfxDraw.ensureLayaTextMetricsFix();
        g.clear();

        const { model, time } = input;
        const isTitleScreen = model.phase === 'title';
        const themeId = model.getActiveThemeId();
        const themeSpec = ROOM_THEME_MAP[themeId];

        // 1. Studio AI Room Desk Background (edge-to-edge on Title Lobby, play-zone during gameplay!)
        const deskTex = this._art.getDeskTexture(themeId);
        if (deskTex) {
            if (isTitleScreen) {
                g.drawTexture(deskTex, 0, 0, DESIGN_W, DESIGN_H);
            } else {
                g.drawTexture(deskTex, 0, LAYOUT.playTop - 4, DESIGN_W, LAYOUT.playBottom - LAYOUT.playTop + 8);
            }
        } else {
            g.drawRect(0, 0, DESIGN_W, DESIGN_H, themeSpec.woodBase);
        }

        // Warm morning sunlight lift & soft diagonal window sunbeams for bright cozy storybook appeal!
        VfxDraw.withAlpha(g, 0.11, () => {
            g.drawRect(0, isTitleScreen ? 0 : LAYOUT.playTop, DESIGN_W, isTitleScreen ? DESIGN_H : LAYOUT.playBottom - LAYOUT.playTop, '#FFF6E3');
        });
        VfxDraw.withAlpha(g, 0.10, () => {
            g.drawPoly(0, 0, [0, 80, 290, 80, 120, 620, 0, 620], '#FFFDF5');
            g.drawPoly(0, 0, [340, 80, 520, 80, 290, 740, 180, 740], '#FFFDF5');
        });

        // Subtle warm recessed playmat frame + art-directed formation wood-inlay accents (gameplay only, zero rings!)
        if (!isTitleScreen) {
            VfxDraw.withAlpha(g, 0.20, () => {
                drawRoundedBox(
                    g,
                    LAYOUT.deskLeft - 4,
                    LAYOUT.deskTop - 4,
                    DESIGN_W - (LAYOUT.deskLeft - 4) * 2,
                    LAYOUT.deskBottom - LAYOUT.deskTop + 8,
                    22,
                    undefined,
                    '#FFF8EC',
                    2.4
                );
            });
            this._drawFormationMatAccent(g, model.blueprint.formation);
        }

        // 2. Room-Specific Ambient Atmosphere (Sakura petals / Attic stars / Sunlit dust!) + Cozy Desk Companion
        this._drawAmbientAtmosphere(g, themeSpec.ambientMood, time);
        this._drawDeskCompanion(
            g,
            model.profile.equippedCompanion,
            time,
            model.companionHappyTimer,
            model.companionEmote,
            model.phase === 'play' ? model.combo : 0
        );

        // 3. Top 2 Rotating Active Order Boxes + Right Upcoming Queue Preview Card (gameplay only — never bleeds behind Title!)
        if (!isTitleScreen) {
            this._drawTopOrderBoxes(g, model, time);
        }

        // 4. Chain Cables & Hemp Clothesline Twine (beneath items)
        this._drawChainsBack(g, model, time);

        // 5. All Desk Items sorted strictly by Z-index (dimmed if occluded, zero ring/halo VFX)
        this._sortedItemsScratch.length = 0;
        for (let i = 0; i < model.items.length; i++) {
            this._sortedItemsScratch.push(model.items[i]);
        }
        this._sortedItemsScratch.sort((a, b) => a.z - b.z);

        for (let i = 0; i < this._sortedItemsScratch.length; i++) {
            const it = this._sortedItemsScratch[i];
            const isHovered = !it.occluded && it.id === model.hoveredItemId && model.phase === 'play';
            const isActiveMatch =
                !it.occluded &&
                it.isAnchor &&
                model.phase === 'play' &&
                model.findActiveBoxSlotForCategory(it.category) >= 0;
            this._drawItem(g, it, false, model.xrayTimerSec > 0, time, isHovered, it.occluded, isActiveMatch);
        }

        // 6. Clothespins on top of hanging socks
        this._drawClotheslinePins(g, model);

        // 6b. Dedicated Top Tactile Overlays Pass (Masking Tape, Frost Crystals, Tray cues & X-Ray Tags!)
        this._drawItemOverlaysPass(g, model, time);

        // 6c. Golden Lucky Piggy Event Patrol (cruising playfully across desk!)
        if (model.goldenPiggy.active && !model.goldenPiggy.caught && model.phase === 'play') {
            this._drawGoldenPiggy(g, model, time);
        }

        // 6d. Bottom 6-Slot Hold Bar + Subtle Directional Bottom-Edge Danger Pulse (gameplay only!)
        if (!isTitleScreen) {
            if (model.phase === 'play' && model.isHoldBarDanger()) {
                this._drawHoldDangerEdgeCue(g, time);
            }
            this._drawHoldBar(g, model, time);
        }

        // 7. Silky Parabolic Comet Trails + Flying Items zooming into Top Boxes or Hold Bar
        this._drawFlyingItemTrails(g, model, time);
        for (let i = 0; i < model.flyingItems.length; i++) {
            const f = model.flyingItems[i];
            this._drawItem(g, f.item, f.popTriggered, false, time, false, false);
        }

        // 7b. Crisp Non-Ring Tap Impact Spark Bursts & Box Seal Stamps!
        this._drawTapBursts(g, input.tapBursts);
        this._drawBoxSeals(g, input.boxSeals);

        // 8. Flying Curling Tape Rip VFX
        this._drawTapeRips(g, input.tapeRips);

        // 9. Level 1 Tap Onboarding Prompt (clean pill + arrow, zero ring/halo VFX!)
        if (model.phase === 'play' && model.level === 1 && !model.profile.tutorialDone) {
            this._drawTutorialHandGuide(g, model, time);
        }

        // 12. Crackling Yellow Magnet Electric Arcs
        for (let i = 0; i < input.magnetArcs.length; i++) {
            const arc = input.magnetArcs[i];
            if (!arc.active) continue;
            const alpha = Math.max(0, 1 - arc.t / arc.dur);
            VfxDraw.withAlpha(g, alpha, () => {
                VfxDraw.drawLightning(
                    g,
                    arc.x1,
                    arc.y1,
                    arc.x2,
                    arc.y2,
                    '#FACC15',
                    '#FFFFFF',
                    5,
                    16,
                    arc.seed + Math.floor(time * 36),
                    4.5
                );
            });
        }

        // 13. Golden Flow Sunlit Edge Gleam OR Time-Freeze Frost Edge Aura OR High-Combo Rhythm Side Sparkles!
        if (model.isFeverActive()) {
            this._drawFeverAtmosphere(g, model, time);
        } else if (model.isFreezeActive()) {
            this._drawFreezeAtmosphere(g, model, time);
        } else if (model.phase === 'play' && model.combo >= 6) {
            this._drawComboEdgeRhythm(g, model.combo, time);
        }

        // 14. Particles, Floating Score Popups, Combo Tier Escalation & Level Intro Ribbon
        this._drawParticlesAndFloats(g, input.particles, input.floatTexts);
        this._drawComboBanner(g, input.comboBanner);
        if (model.phase === 'play' && model.levelIntroTimer > 0 && input.activeModal === 'none') {
            this._drawLevelIntroBanner(g, model);
        }

        // 15. Top HUD Bar & Bottom One-Handed Prop Dock (gameplay only — keeps Title Lobby 100% clean & spacious!)
        if (!isTitleScreen) {
            this._drawTopHud(g, input, themeSpec.hudBg);
            this._drawBottomPropDock(g, input, themeSpec.hudBg);
        }

        // 15b. Gleaming Coins Arcing Into HUD Coin Pill (drawn above HUD so coins land right on the icon!)
        this._drawFlyingCoins(g, input.flyingCoins, time);

        // 16. Subtle Non-Blocking Toast Banner
        if (input.toastTimer > 0 && input.toastText) {
            const a = Math.min(1, input.toastTimer * 2.5);
            VfxDraw.withAlpha(g, a, () => {
                const tw = Math.min(480, Math.max(240, input.toastText.length * 18 + 56));
                const tx = (DESIGN_W - tw) * 0.5;
                const ty = LAYOUT.deskTop + 12;
                drawChromePill(g, tx, ty, tw, 40, 20, UI.creamTile, UI.chromeGold, 1.8);
                VfxDraw.drawText(g, input.toastText, DESIGN_W * 0.5, ty + 10, 'bold 15.5px', UI.ink, 'transparent', 0, 'center');
            });
        }

        // 17. Phase Overlays & Meta Modals (smooth scrim fade + celebratory confetti + elastic commercial spring!)
        const hasOverlay =
            input.activeModal !== 'none' ||
            model.phase === 'paused' ||
            model.phase === 'revive' ||
            model.phase === 'victory' ||
            model.phase === 'fail';
        if (hasOverlay) {
            const scrimAlpha = 0.38 * Math.min(1, input.uiJuice.modalAnimT * 2.4);
            VfxDraw.withAlpha(g, scrimAlpha, () => g.drawRect(0, 0, DESIGN_W, DESIGN_H, UI.scrimColor));
            if (input.activeModal === 'none' && model.phase === 'victory') {
                this._drawVictoryConfetti(g, time);
            }
            withModalSpring(g, input.uiJuice.modalAnimT, () => {
                if (input.activeModal === 'codex') {
                    this._drawCodexModal(g, input);
                } else if (input.activeModal === 'room') {
                    this._drawRoomModal(g, input);
                } else if (input.activeModal === 'quests') {
                    this._drawQuestsModal(g, input);
                } else if (model.phase === 'paused') {
                    this._drawPauseModal(g, input);
                } else if (model.phase === 'revive') {
                    this._drawClutchReviveModal(g, input);
                } else if (model.phase === 'victory') {
                    this._drawVictoryModal(g, input);
                } else if (model.phase === 'fail') {
                    this._drawFailModal(g, input);
                }
            });
        } else if (model.phase === 'title') {
            this._drawTitleOverlay(g, input);
        }
    }

    /** Zero-GC parabolic pastel comet sparkle trails behind every flying item (scales with combo tier, zero rings!). */
    private _drawFlyingItemTrails(g: Laya.Graphics, model: ChainTidyModel, time: number): void {
        const highCombo = model.combo >= 10 || model.isFeverActive();
        const midCombo = model.combo >= 6;
        const steps = highCombo ? 6 : midCombo ? 5 : 4;
        const baseW = highCombo ? 12.0 : midCombo ? 10.2 : 8.5;

        for (let i = 0; i < model.flyingItems.length; i++) {
            const f = model.flyingItems[i];
            if (f.delaySec > 0 || f.elapsedSec <= 0.015) continue;
            const curT = Math.min(1, f.elapsedSec / Math.max(0.01, f.durSec));
            const lift = f.dest === 'hold' ? TIDY_RULES.flyLiftHeight * 0.45 : TIDY_RULES.flyLiftHeight;
            const col = f.dest === 'hold' ? '#E8B86B' : CATEGORY_MAP[f.category].accentHex;
            let prevX = f.item.x;
            let prevY = f.item.y;
            for (let s = 1; s <= steps; s++) {
                const sampleT = Math.max(0, curT - s * 0.058);
                const ease = 1 - Math.pow(1 - sampleT, 3);
                const px = f.startX + (f.targetX - f.startX) * ease;
                const py = f.startY + (f.targetY - f.startY) * ease - Math.sin(ease * Math.PI) * lift;
                const a = (1 - s / (steps + 1)) * (highCombo ? 0.72 : 0.58);
                const w = (1 - s / (steps + 1)) * baseW;
                VfxDraw.withAlpha(g, a, () => {
                    g.drawLine(prevX, prevY, px, py, col, w);
                    // Luminous champagne-gold inner core ribbon on Combo >= 6 / Fever!
                    if (midCombo && f.dest !== 'hold') {
                        g.drawLine(prevX, prevY, px, py, '#FEF08A', Math.max(2, w * 0.42));
                    }
                });
                // Crisp trailing 4-point diamond sparkles (richer cadence at high combos — strictly zero rings!)
                if (s === 2 || s === 3 || (highCombo && s === 5)) {
                    const sr = (highCombo ? 5.8 : 4.5) - s * 0.45;
                    const tw = 0.85 + 0.25 * Math.sin(time * 24 + i * 3 + s);
                    const rad = Math.max(2.2, sr * tw);
                    const starCol = highCombo && s === 3 ? '#FDE047' : '#FFFDF5';
                    VfxDraw.withAlpha(g, a * 1.15, () => {
                        g.drawPoly(px, py, [0, -rad, rad * 0.35, -rad * 0.35, rad, 0, rad * 0.35, rad * 0.35, 0, rad, -rad * 0.35, rad * 0.35, -rad, 0, -rad * 0.35, -rad * 0.35], starCol);
                    });
                }
                prevX = px;
                prevY = py;
            }
        }
    }

    /** Delicate diegetic wood-inlay desk mat guide silhouettes highlighting High-Level Spatial Formations (zero rings!). */
    private _drawFormationMatAccent(g: Laya.Graphics, formation: BoardFormation): void {
        const dl = LAYOUT.deskLeft + 26;
        const dr = LAYOUT.deskRight - 26;
        const dt = LAYOUT.deskTop + 26;
        const db = LAYOUT.deskBottom - 26;
        const dw = dr - dl;
        const dh = db - dt;
        const cx = (dl + dr) * 0.5;
        const cy = (dt + db) * 0.5;
        // Subtle caramel-oak inlay tone that reads cleanly on BOTH rich walnut and bright cream desks!
        const inlayFill = '#B6854C';
        const inlayEdge = '#8F6030';

        if (formation === 'crossroads_plaza') {
            VfxDraw.withAlpha(g, 0.085, () => {
                drawRoundedBox(g, dl, cy - 88, dw, 176, 26, inlayFill, inlayEdge, 2.0);
                drawRoundedBox(g, cx - 92, dt, 184, dh, 26, inlayFill, inlayEdge, 2.0);
            });
            VfxDraw.withAlpha(g, 0.16, () => {
                drawRoundedBox(g, cx - 54, cy - 54, 108, 108, 22, undefined, '#FEF08A', 2.0);
            });
        } else if (formation === 'hourglass_vault') {
            VfxDraw.withAlpha(g, 0.085, () => {
                g.drawPoly(
                    0,
                    0,
                    [
                        dl + 10, dt + 6,
                        dr - 10, dt + 6,
                        cx + 88, cy,
                        dr - 10, db - 6,
                        dl + 10, db - 6,
                        cx - 88, cy,
                    ],
                    inlayFill,
                    inlayEdge,
                    2.2
                );
            });
        } else if (formation === 'triple_terraces') {
            const bandH = 148;
            const ys = [dt + dh * 0.17 - bandH * 0.5, cy - bandH * 0.5, db - dh * 0.17 - bandH * 0.5];
            VfxDraw.withAlpha(g, 0.085, () => {
                for (let r = 0; r < 3; r++) {
                    drawRoundedBox(g, dl + 4, ys[r], dw - 8, bandH, 22, inlayFill, inlayEdge, 1.8);
                }
            });
        } else if (formation === 'twin_islands') {
            const islandW = dw * 0.41;
            VfxDraw.withAlpha(g, 0.08, () => {
                drawRoundedBox(g, dl + 2, dt + 10, islandW, dh - 20, 26, inlayFill, inlayEdge, 1.8);
                drawRoundedBox(g, dr - islandW - 2, dt + 10, islandW, dh - 20, 26, inlayFill, inlayEdge, 1.8);
            });
        } else if (formation === 'diagonal_cascade') {
            VfxDraw.withAlpha(g, 0.08, () => {
                g.drawPoly(
                    0,
                    0,
                    [dl + 20, dt + 8, dl + 190, dt + 8, dr - 20, db - 8, dr - 190, db - 8],
                    inlayFill,
                    inlayEdge,
                    1.8
                );
            });
        }
    }

    /** Tasteful high-combo side-edge drifting 4-point rhythm sparkles (zero full-screen flash, zero ring VFX!). */
    private _drawComboEdgeRhythm(g: Laya.Graphics, combo: number, time: number): void {
        const high = combo >= 10;
        const ultra = combo >= 15;
        const count = ultra ? 10 : high ? 8 : 4;
        const laneH = LAYOUT.deskBottom - LAYOUT.deskTop - 44;
        for (let i = 0; i < count; i++) {
            const side = i % 2 === 0 ? 16 : DESIGN_W - 16;
            const prog = (time * (ultra ? 0.28 : high ? 0.22 : 0.16) + i * (1 / count)) % 1;
            const sy = LAYOUT.deskBottom - 22 - prog * laneH;
            const sx = side + Math.sin(time * 3.4 + i * 1.7) * 5;
            const tw = Math.sin(prog * Math.PI) * (0.45 + 0.55 * Math.abs(Math.sin(time * 5.2 + i)));
            const r = (ultra ? 6.2 : high ? 5.2 : 4.2) + (i % 2) * 1.5;
            const col = ultra
                ? i % 2 === 0
                    ? '#F43F5E'
                    : '#FDE047'
                : high
                  ? '#FDE047'
                  : '#7DD3FC';
            VfxDraw.withAlpha(g, tw * (ultra ? 0.78 : high ? 0.68 : 0.50), () => {
                g.drawPoly(
                    sx,
                    sy,
                    [0, -r, r * 0.34, -r * 0.34, r, 0, r * 0.34, r * 0.34, 0, r, -r * 0.34, r * 0.34, -r, 0, -r * 0.34, -r * 0.34],
                    col
                );
            });
        }
    }

    /** Crisp Non-Ring Tap Impact Spark Bursts (radial speed ticks + 4-point sparkles — ZERO circular rings/halos!). */
    private _drawTapBursts(g: Laya.Graphics, bursts: readonly TapBurstVfx[]): void {
        for (let i = 0; i < bursts.length; i++) {
            const b = bursts[i];
            if (!b.active) continue;
            const u = Math.max(0, Math.min(1, b.t / Math.max(0.01, b.dur)));
            const ease = 1 - Math.pow(1 - u, 3);
            const alpha = u < 0.2 ? 1 : Math.max(0, 1 - (u - 0.2) / 0.8);

            if (b.kind === 'blocked') {
                // Crisp little coral cross puff for occluded item feedback
                const sz = 9 + ease * 7;
                VfxDraw.withAlpha(g, alpha * 0.9, () => {
                    g.drawLine(b.x - sz, b.y - sz, b.x + sz, b.y + sz, '#F43F5E', 3.4);
                    g.drawLine(b.x + sz, b.y - sz, b.x - sz, b.y + sz, '#F43F5E', 3.4);
                });
                continue;
            }

            const rays = b.kind === 'anchor' ? 8 : 5;
            const rInner = (b.kind === 'anchor' ? 14 : 10) + ease * (b.kind === 'anchor' ? 38 : 24);
            const tickLen = (b.kind === 'anchor' ? 16 : 11) * (1 - u * 0.72);
            VfxDraw.withAlpha(g, alpha, () => {
                for (let k = 0; k < rays; k++) {
                    const ang = b.seed + (k * Math.PI * 2) / rays;
                    const c = Math.cos(ang);
                    const s = Math.sin(ang);
                    g.drawLine(
                        b.x + c * rInner,
                        b.y + s * rInner,
                        b.x + c * (rInner + tickLen),
                        b.y + s * (rInner + tickLen),
                        k % 2 === 0 ? b.color : '#FFFDF5',
                        b.kind === 'anchor' ? 3.2 : 2.5
                    );
                }
                const starCount = b.kind === 'anchor' ? 3 : 2;
                for (let j = 0; j < starCount; j++) {
                    const ang = b.seed + 0.4 + (j * Math.PI * 2) / starCount;
                    const dist = (b.kind === 'anchor' ? 22 : 16) + ease * (b.kind === 'anchor' ? 42 : 26);
                    const sx = b.x + Math.cos(ang) * dist;
                    const sy = b.y + Math.sin(ang) * dist;
                    const sr = (b.kind === 'anchor' ? 8 : 5.5) * (1 - u * 0.65);
                    g.drawPoly(sx, sy, [0, -sr, sr * 0.34, -sr * 0.34, sr, 0, sr * 0.34, sr * 0.34, 0, sr, -sr * 0.34, sr * 0.34, -sr, 0, -sr * 0.34, -sr * 0.34], '#FACC15', '#B45309', 1.0);
                }
            });
        }
    }

    /** True 3-Stage Parcel Sealing & Shipping Animation (Flaps Fold -> Tape Zip -> ✓ 满封 Stamp -> Launch Off, ZERO rings!). */
    private _drawBoxSeals(g: Laya.Graphics, seals: readonly BoxSealVfx[]): void {
        for (let i = 0; i < seals.length; i++) {
            const s = seals[i];
            if (!s.active) continue;
            const u = Math.max(0, Math.min(1, s.t / Math.max(0.01, s.dur)));
            const isShipping = u >= 0.44;
            const shipU = isShipping ? (u - 0.44) / 0.56 : 0;
            const alpha = isShipping ? Math.max(0, 1 - Math.pow(shipU, 1.7)) : 1;
            const liftY = isShipping ? -Math.pow(shipU, 1.5) * 96 : Math.sin(Math.min(1, u / 0.44) * Math.PI) * -6;
            const driftX = isShipping ? -Math.pow(shipU, 1.4) * 32 : 0;
            const sc = isShipping
                ? 1.04 - shipU * 0.28
                : u < 0.14
                  ? 1 + Math.sin((u / 0.14) * Math.PI) * 0.08
                  : 1.02;
            const tilt = isShipping ? -shipU * 0.14 : 0;
            const boxW = 196;
            const boxH = 84;

            // Single flat g.save()..g.restore() block for 100% LayaAir 3.4 Graphics stack safety!
            g.save();
            g.alpha(alpha);
            g.translate(s.x + driftX, s.y - 10 + liftY);
            g.rotate(tilt);
            g.scale(sc, sc);

            // Warm kraft shipping parcel silhouette over the basket
            drawRoundedBox(g, -boxW * 0.5, -boxH * 0.5 + 4, boxW, boxH, 16, '#C89B62');
            drawRoundedBox(g, -boxW * 0.5, -boxH * 0.5, boxW, boxH, 16, '#F4DBB5', '#A97842', 2.4);

            // Stage 1 (u: 0..0.22): Two cardboard flaps fold smoothly inward to meet at the center seam!
            const flapP = Math.min(1, u / 0.22);
            const flapW = (boxW * 0.5 - 4) * flapP;
            if (flapW > 2) {
                drawRoundedBox(g, -boxW * 0.5 + 3, -boxH * 0.5 + 3, flapW, boxH - 6, 12, '#FAE7C8', '#B8874E', 1.8);
                drawRoundedBox(g, boxW * 0.5 - 3 - flapW, -boxH * 0.5 + 3, flapW, boxH - 6, 12, '#FAE7C8', '#B8874E', 1.8);
            }

            // Stage 2 (u: 0.16..0.38): Glossy honey-gold packing tape zips swiftly left-to-right across seam!
            if (u >= 0.16) {
                const tapeP = Math.min(1, (u - 0.16) / 0.20);
                const tapeW = (boxW + 10) * tapeP;
                drawRoundedBox(g, -boxW * 0.5 - 5, -10, tapeW, 20, 4, '#FDE047', '#CA8A04', 1.6);
                if (tapeW > 14) {
                    drawRoundedBox(g, -boxW * 0.5 - 2, -7, tapeW - 6, 5, 2, '#FEF9C3');
                }
            }

            // Stage 3 (u >= 0.28): Crisp emerald "✓ 满封" stamp slams cleanly onto the sealed parcel!
            if (u >= 0.28) {
                drawRoundedBox(g, -44, -15, 88, 32, 16, '#0F8E60');
                drawChromePill(g, -44, -17, 88, 32, 16, UI.emeraldTop, '#FFFFFF', 2.0);
                VfxDraw.drawText(g, '✓ 满封', 0, -9, 'bold 15px', '#FFFFFF', 'transparent', 0, 'center');
                const sr = 7 * (1 - shipU * 0.45);
                g.drawPoly(-58, -14, [0, -sr, sr * 0.34, -sr * 0.34, sr, 0, sr * 0.34, sr * 0.34, 0, sr, -sr * 0.34, sr * 0.34, -sr, 0, -sr * 0.34, -sr * 0.34], '#FACC15');
                g.drawPoly(58, 12, [0, -sr, sr * 0.34, -sr * 0.34, sr, 0, sr * 0.34, sr * 0.34, 0, sr, -sr * 0.34, sr * 0.34, -sr, 0, -sr * 0.34, -sr * 0.34], s.color);
            }

            g.restore();
        }
    }

    /** Gleaming Golden Coins arcing gracefully into the Top-Right HUD Coin Pill! */
    private _drawFlyingCoins(g: Laya.Graphics, coins: readonly FlyingCoinVfx[], time: number): void {
        const coinTex = this._art.getExtraTexture('coin_stack');
        for (let i = 0; i < coins.length; i++) {
            const c = coins[i];
            if (!c.active || c.delay > 0) continue;
            const u = Math.max(0, Math.min(1, c.t / Math.max(0.01, c.dur)));
            const e = 1 - Math.pow(1 - u, 2.2);
            const inv = 1 - e;
            const x = inv * inv * c.sx + 2 * inv * e * c.cx + e * e * c.tx;
            const y = inv * inv * c.sy + 2 * inv * e * c.cy + e * e * c.ty;
            const sc = 0.72 + Math.sin(u * Math.PI) * 0.38;
            const spinX = Math.max(0.35, Math.abs(Math.cos(time * 14 + c.index)));

            g.save();
            g.translate(x, y);
            g.scale(sc * spinX, sc);
            if (coinTex) {
                g.drawTexture(coinTex, -16, -16, 32, 32);
            } else {
                g.drawCircle(0, 0, 12, '#FACC15', '#B45309', 2);
                g.drawCircle(0, 0, 5, '#FEF08A');
            }
            g.restore();
        }
    }

    /** Refined soft bottom-edge warm coral caution glow at 5/6 Hold Bar (replaces harsh full-screen red!). */
    private _drawHoldDangerEdgeCue(g: Laya.Graphics, time: number): void {
        const pulse = 0.14 + 0.12 * Math.sin(time * 7.5);
        VfxDraw.withAlpha(g, pulse, () => {
            g.drawRect(0, LAYOUT.holdBarY - 26, DESIGN_W, 28, '#FDA4AF');
        });
        VfxDraw.withAlpha(g, pulse * 0.45, () => {
            g.drawRect(0, LAYOUT.holdBarY - 54, DESIGN_W, 28, '#FECDD3');
        });
    }

    /** Joyful zero-GC pastel paper confetti ribbon shower floating behind the Victory modal! */
    private _drawVictoryConfetti(g: Laya.Graphics, time: number): void {
        const palette = ['#FF6B81', '#FBA424', '#1EC288', '#38BDF8', '#A78BFA', '#FDE047'];
        for (let i = 0; i < 24; i++) {
            const spd = 0.14 + (i % 5) * 0.03;
            const ph = (time * spd + i * 0.137) % 1;
            const x = ((i * 97 + Math.sin(time * 2.1 + i * 1.7) * 44) % (DESIGN_W - 40)) + 20;
            const y = -30 + ph * (DESIGN_H + 60);
            const rot = time * (2.2 + (i % 3)) + i;
            const alpha = Math.sin(ph * Math.PI) * 0.85;
            VfxDraw.withAlpha(g, alpha, () => {
                g.save();
                g.translate(x, y);
                g.rotate(rot);
                drawRoundedBox(g, -7, -4, 14, 8, 3, palette[i % palette.length]);
                g.restore();
            });
        }
    }

    /** Zero-GC room-themed subtle floating atmosphere (Sakura petals, Attic stars, Sunlit motes). */
    private _drawAmbientAtmosphere(g: Laya.Graphics, mood: RoomAmbientMood, time: number): void {
        if (mood === 'sakura') {
            for (let i = 0; i < 8; i++) {
                const ph = (time * (0.065 + (i % 3) * 0.014) + i * 0.137) % 1;
                const px = ((i * 117 + ph * 340 + Math.sin(time * 1.4 + i) * 32) % (DESIGN_W - 40)) + 20;
                const py = LAYOUT.deskTop + ph * (LAYOUT.deskBottom - LAYOUT.deskTop);
                const rot = time * 1.1 + i * 1.3;
                VfxDraw.withAlpha(g, Math.sin(ph * Math.PI) * 0.55, () => {
                    g.save();
                    g.translate(px, py);
                    g.rotate(rot);
                    g.drawPoly(0, 0, [-6, 0, -2, -4, 6, 0, -2, 4], '#FDA4AF');
                    g.restore();
                });
            }
        } else if (mood === 'stars') {
            for (let i = 0; i < 10; i++) {
                const sx = i % 2 === 0 ? 18 + (i * 13) % 36 : DESIGN_W - 18 - ((i * 17) % 36);
                const sy = LAYOUT.deskTop + 40 + ((i * 89) % (LAYOUT.deskBottom - LAYOUT.deskTop - 80));
                const tw = 0.25 + 0.65 * Math.abs(Math.sin(time * 2.2 + i * 1.4));
                const r = 3.5 + tw * 3.5;
                VfxDraw.withAlpha(g, tw, () => {
                    g.drawPoly(sx, sy, [0, -r, r * 0.3, -r * 0.3, r, 0, r * 0.3, r * 0.3, 0, r, -r * 0.3, r * 0.3, -r, 0, -r * 0.3, -r * 0.3], '#FDE68A');
                });
            }
        } else if (mood === 'dust') {
            for (let i = 0; i < 8; i++) {
                const ph = (time * 0.04 + i * 0.14) % 1;
                const px = 60 + ((i * 93 + Math.sin(time * 0.8 + i) * 28) % (DESIGN_W - 120));
                const py = LAYOUT.deskTop + 30 + ph * (LAYOUT.deskBottom - LAYOUT.deskTop - 60);
                VfxDraw.withAlpha(g, Math.sin(ph * Math.PI) * 0.30, () => {
                    g.drawCircle(px, py, 3 + (i % 3), '#FEF3C7');
                });
            }
        }
    }

    private _drawDeskCompanion(
        g: Laya.Graphics,
        compId: DeskCompanionId,
        time: number,
        happyTimer: number,
        happyEmote: '♥' | '★' | '♪',
        combo = 0
    ): void {
        if (compId === 'none') return;
        const cx = DESIGN_W - 68;
        const cy = LAYOUT.deskBottom - 54;
        const happy = happyTimer > 0;
        const vibing = !happy && combo >= 6;
        const breathe = happy
            ? 1 + Math.sin(time * 16) * 0.07
            : vibing
              ? 1 + Math.sin(time * 9.5) * 0.048
              : 1 + Math.sin(time * 2.4) * 0.032;
        const hopY = happy
            ? -Math.abs(Math.sin(time * 12)) * 10
            : vibing
              ? -Math.abs(Math.sin(time * 6.5)) * 4.5
              : 0;

        const sh = this._art.getSoftShadowTexture();
        if (sh) g.drawTexture(sh, cx - 56, cy - 44, 112, 98);

        const tex = this._art.getCompanionTexture(compId);
        if (tex) {
            g.save();
            g.translate(cx, cy + hopY);
            g.scale(breathe, 2 - breathe);
            g.drawTexture(tex, -48, -48, 96, 96);
            g.restore();

            if (happy) {
                const a = Math.min(1, happyTimer * 2.2);
                VfxDraw.withAlpha(g, a, () => {
                    drawRoundedBox(g, cx - 22, cy - 82 + hopY * 0.4, 44, 30, 15, '#FFFBEB', '#F59E0B', 2.2);
                    const col = happyEmote === '♥' ? '#F43F5E' : happyEmote === '♪' ? '#3B82F6' : '#F59E0B';
                    VfxDraw.drawText(g, happyEmote, cx, cy - 77 + hopY * 0.4, 'bold 18px', col, 'transparent', 0, 'center');
                });
            } else if (compId === 'desk_cat' || compId === 'desk_shiba') {
                const zPhase = (time * 0.7) % 1;
                VfxDraw.withAlpha(g, Math.sin(zPhase * Math.PI) * 0.75, () => {
                    VfxDraw.drawText(g, 'z', cx + 24 + zPhase * 12, cy - 30 - zPhase * 24, 'bold 15px', '#FFF8EB', INK, 1.5, 'center');
                });
            }
            return;
        }

        // Fallback
        g.drawCircle(cx, cy, 26, '#FACC15', INK, 3);
    }

    private _drawTutorialHandGuide(g: Laya.Graphics, model: ChainTidyModel, time: number): void {
        const anchor =
            model.items.find(
                (it) =>
                    it.isAnchor &&
                    !it.occluded &&
                    !model.getTapeForItem(it.id) &&
                    model.findActiveBoxSlotForCategory(it.category) >= 0
            ) ?? model.items.find((it) => it.isAnchor && !it.occluded && !model.getTapeForItem(it.id));
        if (!anchor) return;
        const bob = Math.sin(time * 6.5) * 5;
        const pillW = 176;
        const pillH = 28;
        const px = Math.max(LAYOUT.deskLeft + pillW * 0.5 + 8, Math.min(LAYOUT.deskRight - pillW * 0.5 - 8, anchor.x));
        const py = Math.max(LAYOUT.deskTop + 10, anchor.y - anchor.radius - 44 + bob);

        drawChromePill(g, px - pillW * 0.5, py, pillW, pillH, 14, UI.creamTile, UI.chromeGold, 2.0);
        VfxDraw.drawText(g, '点关键件 · 一抽满箱', px, py + 6, 'bold 13px', UI.ink, 'transparent', 0, 'center');
        const arrowX = Math.max(px - pillW * 0.35, Math.min(px + pillW * 0.35, anchor.x));
        g.drawPoly(arrowX, py + pillH + 1, [-6.5, 0, 6.5, 0, 0, 9], '#FBA424', '#8A4F0B', 1.4);
    }

    /** Top 2 Active Rotating Order Boxes + Right Upcoming Queue Preview Card (Bright Frosted Cream Cozy Style). */
    private _drawTopOrderBoxes(g: Laya.Graphics, model: ChainTidyModel, time: number): void {
        for (let s = 0; s < 2; s++) {
            const slotIdx = s as 0 | 1;
            const rect = model.getActiveBoxRect(slotIdx);
            const box = model.activeBoxes[slotIdx];
            if (box) {
                this._drawActiveOrderBox(g, box, rect, time, model.phase === 'play' && model.rushOrderActive);
            } else {
                VfxDraw.withAlpha(g, 0.52, () => {
                    drawRoundedBox(g, rect.x + 2, rect.y + 4, rect.w - 4, rect.h - 6, 18, '#FFFDF8', '#FFFFFF', 1.6);
                });
                drawChromePill(g, rect.centerX - 44, rect.centerY - 15, 88, 30, 15, '#ECFDF5', UI.emeraldTop, 1.6);
                VfxDraw.drawText(g, '✓ 已清空', rect.centerX, rect.centerY - 8, 'bold 13.5px', '#0B7A52', 'transparent', 0, 'center');
            }
        }
        this._drawUpcomingQueueCard(g, model);
    }

    private _drawActiveOrderBox(
        g: Laya.Graphics,
        box: OrderBox,
        rect: { x: number; y: number; w: number; h: number; centerX: number; centerY: number },
        time: number,
        rushActive: boolean
    ): void {
        const spec = CATEGORY_MAP[box.category];
        const slideEase = 1 - Math.pow(1 - Math.max(0, Math.min(1, box.slideInAnim)), 3);
        const baseSc = 0.88 + 0.12 * slideEase;
        // True Disney squash-and-stretch elastic basket bounce + silky conveyor-belt slide-in from Queue!
        const bPulse = Math.max(0, box.bounce);
        const scX = baseSc * (1 + bPulse * 0.24);
        const scY = baseSc * (1 - bPulse * 0.14);
        const slideOffsetX = (1 - slideEase) * 86;
        const slideOffsetY = Math.sin(slideEase * Math.PI) * -10 + bPulse * 5;

        g.save();
        g.translate(rect.centerX + slideOffsetX, rect.centerY + slideOffsetY);
        g.scale(scX, scY);
        const lx = -rect.w * 0.5;
        const ly = -rect.h * 0.5;
        const done = box.landedCount >= box.capacity;

        // Airy frosted cream-glass shelf pad softly tinted with category color for instant 0.1s recognition!
        VfxDraw.withAlpha(g, 0.58, () => {
            drawRoundedBox(g, lx + 2, ly + 2, rect.w - 4, rect.h - 4, 20, '#FFFBF4', spec.primaryHex, 2.0);
        });

        const binTex = this._art.getBinTexture(box.category);
        if (binTex) {
            const sh = this._art.getSoftShadowTexture();
            if (sh) {
                VfxDraw.withAlpha(g, 0.65, () => {
                    g.drawTexture(sh, -96, -38, 192, 98);
                });
            }
            g.drawTexture(binTex, -102, -74, 204, 130);

            // Live 6-slot nestled peek-stack preview inside basket cavity (no nested g.save() — Laya 3.4 Graphics stack safety!)
            const rec = box.recentItems;
            const peekSlots: readonly [number, number][] = [
                [-40, -32],
                [0, -35],
                [38, -31],
                [-22, -22],
                [22, -22],
                [0, -19],
            ];
            for (let i = 0; i < rec.length; i++) {
                const itTex = this._art.getItemTexture(rec[i].type, rec[i].colorPrimary);
                if (!itTex) continue;
                const [px, py] = peekSlots[i % peekSlots.length];
                const isLast = i === rec.length - 1 && box.bounce > 0.03;
                const sz = isLast ? 42 * (1 + box.bounce * 0.5) : 40;
                g.drawTexture(itTex, px - sz * 0.5, py - sz * 0.5, sz, sz);
            }

            // Crisp Snow-Cream Info Strip with miniature representative sample item + candy-colored progress pips!
            const barY = ly + rect.h - 32;
            const barBg = done ? '#ECFDF5' : 'rgba(255,253,249,0.97)';
            const barStroke = done ? UI.emeraldTop : spec.primaryHex;
            drawChromePill(g, lx + 4, barY, rect.w - 8, 30, 14, barBg, barStroke, 1.6);

            const sampleTex = this._art.getItemTexture(spec.sampleItem, ITEM_CATALOG[spec.sampleItem].defaultColor);
            if (sampleTex) {
                g.drawCircle(lx + 19, barY + 15, 11, spec.lightHex, spec.primaryHex, 1.2);
                g.drawTexture(sampleTex, lx + 10, barY + 6, 18, 18);
            } else {
                g.drawCircle(lx + 18, barY + 15, 4.8, spec.primaryHex);
            }
            VfxDraw.drawText(g, spec.shortZh, lx + 50, barY + 6.5, 'bold 14.5px', UI.ink, 'transparent', 0, 'center');

            // Segmented fill pips showing exact slots filled vs remaining (+ warm gold pulse when 1 item away from sealing!)
            const cap = Math.max(1, box.capacity);
            const almostFull = !done && box.landedCount === cap - 1;
            const pipAreaX = lx + 76;
            const pipAreaW = rect.w - 128;
            const pipGap = 4;
            const pipW = Math.max(8, (pipAreaW - pipGap * (cap - 1)) / cap);
            const finalPulse = almostFull ? 0.5 + 0.5 * Math.sin(time * 9.5) : 0;
            for (let p = 0; p < cap; p++) {
                const filled = p < box.landedCount;
                const isNewest = filled && p === box.landedCount - 1 && box.bounce > 0.04;
                const isFinalNeeded = almostFull && p === cap - 1;
                const px = pipAreaX + p * (pipW + pipGap);
                const extraH = isNewest ? 4 * (box.bounce / 0.30) : isFinalNeeded ? finalPulse * 2.5 : 0;
                drawRoundedBox(
                    g,
                    px,
                    barY + 10 - extraH * 0.5,
                    pipW,
                    10 + extraH,
                    4.5,
                    filled
                        ? isNewest
                            ? '#FFFFFF'
                            : spec.primaryHex
                        : isFinalNeeded
                          ? '#FEF3C7'
                          : '#EFE0C9',
                    filled
                        ? isNewest
                            ? spec.primaryHex
                            : undefined
                        : isFinalNeeded
                          ? '#F59E0B'
                          : '#E3CCA9',
                    isNewest || isFinalNeeded ? 1.8 : 1
                );
            }

            const badgeText = done ? '✓' : `${box.landedCount}/${box.capacity}`;
            VfxDraw.drawText(
                g,
                badgeText,
                lx + rect.w - 28,
                barY + 7,
                'bold 14px',
                done ? '#0B7A52' : UI.inkSub,
                'transparent',
                0,
                'center'
            );
        } else {
            drawRoundedBox(g, lx, ly, rect.w, rect.h, 18, spec.primaryHex, INK, 3);
            drawRoundedBox(g, lx + 9, ly + 10, rect.w - 18, rect.h - 46, 13, spec.lightHex, spec.darkHex, 2);
            this._drawCategoryIcon(g, box.category, 0, ly + 47, 24, spec.darkHex, spec.primaryHex);
            VfxDraw.drawText(g, `${spec.shortZh} ${box.landedCount}/${box.capacity}`, 0, ly + rect.h - 28, 'bold 17px', '#FFFFFF', INK, 1.8, 'center');
        }

        // Cheerful Coral-Pink Priority Rush Badge (+5s)
        if (box.isRushOrder && rushActive && !done) {
            const bob = Math.sin(time * 7.5) * 2;
            drawChromePill(g, lx + rect.w - 64, ly - 8 + bob, 58, 22, 11, UI.coralTop, '#FFFFFF', 1.8);
            VfxDraw.drawText(g, '+5s', lx + rect.w - 35, ly - 4 + bob, 'bold 12.5px', '#FFFFFF', 'transparent', 0, 'center');
        }

        g.restore();
    }

    /** Right-Side Upcoming Box Preview Card (warm frosted cream card + soft pastel category chip). */
    private _drawUpcomingQueueCard(g: Laya.Graphics, model: ChainTidyModel): void {
        const rect = model.getQueueBoxRect();
        const nextBox = model.getNextQueuedBox();
        const qCount = model.boxQueue.length;

        drawChromePill(g, rect.x, rect.y + 2, rect.w, rect.h - 4, 20, 'rgba(255,253,248,0.92)', UI.creamBorder, 1.6);

        if (nextBox) {
            const spec = CATEGORY_MAP[nextBox.category];
            const binTex = this._art.getBinTexture(nextBox.category);
            if (binTex) {
                g.drawTexture(binTex, rect.centerX - 48, rect.y + 20, 96, 68);
            } else {
                this._drawCategoryIcon(g, nextBox.category, rect.centerX, rect.y + 54, 19, spec.darkHex, spec.primaryHex);
            }
            // Cute honey-cream remaining queue chip
            drawRoundedBox(g, rect.x + rect.w - 44, rect.y + 8, 36, 20, 10, '#FEF0D4', '#EAC384', 1.2);
            VfxDraw.drawText(g, `×${qCount}`, rect.x + rect.w - 26, rect.y + 11, 'bold 11.5px', '#A65B0A', 'transparent', 0, 'center');

            // Strategic "清N槽" preview badge when 2+ parked Hold Bar tiles are poised to auto-flush into this upcoming box!
            let readyHoldCount = 0;
            for (let h = 0; h < model.holdSlots.length; h++) {
                if (model.holdSlots[h].arrived && model.holdSlots[h].category === nextBox.category) readyHoldCount++;
            }
            if (readyHoldCount >= 2) {
                drawRoundedBox(g, rect.x + 8, rect.y + 8, 50, 20, 10, spec.primaryHex, '#FFFFFF', 1.4);
                VfxDraw.drawText(g, `清${readyHoldCount}槽`, rect.x + 33, rect.y + 11, 'bold 11px', '#FFFFFF', 'transparent', 0, 'center');
            }

            // Soft pastel category bottom chip (supports all 5 vibrant color-coded categories!)
            const chipBg = spec.lightHex;
            drawRoundedBox(g, rect.x + 10, rect.y + rect.h - 32, rect.w - 20, 24, 12, chipBg, spec.primaryHex, 1.2);
            const nextSampleTex = this._art.getItemTexture(spec.sampleItem, ITEM_CATALOG[spec.sampleItem].defaultColor);
            if (nextSampleTex) {
                g.drawTexture(nextSampleTex, rect.x + 17, rect.y + rect.h - 29, 18, 18);
            } else {
                g.drawCircle(rect.x + 26, rect.y + rect.h - 20, 4.2, spec.primaryHex);
            }
            VfxDraw.drawText(g, `${spec.shortZh} · ${nextBox.capacity}`, rect.centerX + 8, rect.y + rect.h - 27, 'bold 13px', UI.ink, 'transparent', 0, 'center');
        } else {
            VfxDraw.drawText(g, '✓', rect.centerX, rect.y + 36, 'bold 34px', UI.emeraldTop, 'transparent', 0, 'center');
            VfxDraw.drawText(g, '收尾', rect.centerX, rect.y + rect.h - 32, 'bold 13.5px', '#0B7A52', 'transparent', 0, 'center');
        }
    }

    /** Bottom 6-Slot Hold Bar (Warm Creamy Honey-Wood Stationery Tray — soft blush coral ONLY at 5/6 danger, zero ring VFX). */
    private _drawHoldBar(g: Laya.Graphics, model: ChainTidyModel, time: number): void {
        const barX = LAYOUT.holdBarPadX;
        const barY = LAYOUT.holdBarY;
        const barW = DESIGN_W - LAYOUT.holdBarPadX * 2;
        const barH = LAYOUT.holdBarH;
        const count = model.holdSlots.length;
        const max = model.holdMaxSlots;
        const isFull = count >= max;
        const isDanger = count >= max - 1;
        const isCaution = count === max - 2;

        const dangerBlink = isDanger && Math.sin(time * 12) > 0;
        const frameBg = isDanger ? UI.dangerBg : UI.creamTint;
        const frameBorder = isDanger
            ? dangerBlink
                ? '#FB7185'
                : UI.dangerBorder
            : isCaution
              ? UI.chromeGold
              : UI.creamBorder;

        // Soft 3D honey-wood bottom tray rim
        drawRoundedBox(g, barX, barY + 4, barW, barH, 22, isDanger ? '#F8B4BD' : UI.creamLip);
        drawChromePill(g, barX, barY, barW, barH, 22, frameBg, frameBorder, isDanger ? 2.6 : 1.8);

        const nextQueuedCat = model.getNextQueuedBox()?.category ?? null;
        // Pass 1: Draw all recessed empty slot sockets cleanly first (so gliding grouped tiles slide smoothly over sockets!)
        for (let i = 0; i < max; i++) {
            const sRect = model.getHoldSlotRect(i);
            const isLastEmptyDanger = isDanger && !isFull && i === max - 1;
            drawRoundedBox(
                g,
                sRect.x,
                sRect.y,
                sRect.w,
                sRect.h,
                15,
                isLastEmptyDanger ? '#FFE4E8' : UI.creamInset,
                isLastEmptyDanger ? '#F43F5E' : '#E3C8A4',
                isLastEmptyDanger ? 2.0 : 1.3
            );
            if (isLastEmptyDanger && (!model.holdSlots[i] || !model.holdSlots[i].arrived)) {
                VfxDraw.drawText(g, '!', sRect.centerX, sRect.centerY - 12, 'bold 22px', '#E11D48', 'transparent', 0, 'center');
            }
        }

        // Pass 2: Draw arrived Hold Bar tiles at smoothly gliding displayX positions!
        for (let i = 0; i < model.holdSlots.length && i < max; i++) {
            const slot = model.holdSlots[i];
            if (!slot || !slot.arrived) continue;
            const sRect = model.getHoldSlotRect(i);
            const tileCx = slot.displayX ?? sRect.centerX;
            const tileX = tileCx - sRect.w * 0.5;
            const spec = CATEGORY_MAP[slot.category];
            const popSc = 1 + slot.popAnim * 0.32;
            const readyForNext = nextQueuedCat !== null && slot.category === nextQueuedCat;

            // Crisp lifted porcelain sticker tile + cheerful pastel category bar
            VfxDraw.withAlpha(g, 0.16, () => {
                drawRoundedBox(g, tileX, sRect.y + 3, sRect.w, sRect.h, 15, '#9E6E3E');
            });
            drawRoundedBox(
                g,
                tileX,
                sRect.y,
                sRect.w,
                sRect.h,
                15,
                '#FFFFFF',
                readyForNext ? spec.primaryHex : UI.creamBorder,
                readyForNext ? 2.0 : 1.5
            );
            drawRoundedBox(g, tileX + 14, sRect.y + sRect.h - 8, sRect.w - 28, 4.5, 2.2, spec.primaryHex);

            const tex = this._art.getItemTexture(slot.item.type, slot.item.colorPrimary);
            if (tex) {
                const baseTileSz = max >= 7 ? 50 : 56;
                const sz = baseTileSz * popSc;
                g.drawTexture(tex, tileCx - sz * 0.5, sRect.centerY - sz * 0.5 - 3, sz, sz);
            } else {
                drawRoundedBox(g, tileCx - 16, sRect.centerY - 16, 32, 32, 9, slot.item.colorPrimary, INK, 2);
            }

            // Subtle bouncing upward chevron when this parked tile matches the upcoming Next Box!
            if (readyForNext && !isFull) {
                const bob = Math.sin(time * 7.5 + i * 0.7) * 2.5;
                g.drawPoly(
                    tileCx,
                    sRect.y - 4 + bob,
                    [-6, 4, 6, 4, 0, -4],
                    spec.primaryHex,
                    '#FFFFFF',
                    1.4
                );
            }
        }

        // Contextual status badge ONLY when critical (5/6 danger, 6/6 full) — completely clean when safe!
        if (isDanger || isFull) {
            const pillText = isFull ? '暂存已满' : '仅剩 1 格';
            const pillW = 104;
            const pillX = (DESIGN_W - pillW) * 0.5;
            const pillY = barY - 12;
            const pillBg = UI.coralTop;
            drawChromePill(g, pillX, pillY, pillW, 22, 11, pillBg, '#FFFFFF', 1.8);
            VfxDraw.drawText(g, pillText, DESIGN_W * 0.5, pillY + 3.5, 'bold 12px', '#FFFFFF', 'transparent', 0, 'center');
        }
    }

    private _drawCategoryIcon(
        g: Laya.Graphics,
        cat: TidyCategory,
        cx: number,
        cy: number,
        r: number,
        darkHex: string,
        fillHex: string
    ): void {
        if (cat === 'tech') {
            g.drawPoly(cx, cy, [4, -r, -r * 0.55, 2, 1, 2, -4, r, r * 0.58, -3, -1, -3], fillHex, INK, 2.5);
        } else if (cat === 'clothing') {
            g.drawPoly(
                cx,
                cy,
                [
                    -r * 0.45, -r * 0.78, -r * 0.98, -r * 0.32, -r * 0.72, 0, -r * 0.48, -r * 0.16,
                    -r * 0.48, r * 0.82, r * 0.48, r * 0.82, r * 0.48, -r * 0.16, r * 0.72, 0,
                    r * 0.98, -r * 0.32, r * 0.45, -r * 0.78,
                ],
                fillHex,
                INK,
                2.5
            );
        } else if (cat === 'snack') {
            g.drawCircle(cx, cy, r * 0.72, fillHex, INK, 2.4);
            g.drawCircle(cx, cy, r * 0.28, '#ECFDF5', darkHex, 1.8);
        } else if (cat === 'study') {
            drawRoundedBox(g, cx - r * 0.62, cy - r * 0.72, r * 1.24, r * 1.44, 5, fillHex, INK, 2.4);
            g.drawLine(cx - r * 0.3, cy - r * 0.2, cx + r * 0.3, cy - r * 0.2, '#FFFFFF', 2.2);
            g.drawLine(cx - r * 0.3, cy + r * 0.2, cx + r * 0.3, cy + r * 0.2, '#FFFFFF', 2.2);
        } else {
            g.drawCircle(cx, cy - 2, r * 0.78, fillHex, INK, 2.5);
            g.drawCircle(cx, cy - 2, r * 0.36, '#FEF3C7', darkHex, 2);
            g.drawRect(cx - r * 0.78, cy - 2, r * 0.42, r * 0.74, '#E2E8F0', INK, 2);
            g.drawRect(cx + r * 0.36, cy - 2, r * 0.42, r * 0.74, '#E2E8F0', INK, 2);
        }
    }

    private _drawChainsBack(g: Laya.Graphics, model: ChainTidyModel, time: number): void {
        for (let ci = 0; ci < model.chains.length; ci++) {
            const ch = model.chains[ci];
            const anchor = model.getItemById(ch.anchorId);
            if (!anchor) continue;

            if (ch.type === 'power_strip') {
                for (let k = 0; k < ch.childIds.length; k++) {
                    const child = model.getItemById(ch.childIds[k]);
                    if (!child) continue;
                    const socketLocalX = (-14 + (k % 3) * 24) * anchor.scale;
                    const cos = Math.cos(anchor.rot);
                    const sin = Math.sin(anchor.rot);
                    const sx = anchor.x + socketLocalX * cos;
                    const sy = anchor.y + socketLocalX * sin;
                    const dist = Math.hypot(child.x - sx, child.y - sy);
                    const sag = Math.max(6, 26 - dist * 0.08);
                    const mx = (sx + child.x) * 0.5 + Math.sin(k * 1.9 + time * 2) * 10;
                    const my = (sy + child.y) * 0.5 + sag;

                    VfxDraw.withAlpha(g, 0.20, () => {
                        g.drawCurves(0, 0, [sx + 3, sy + 7, mx + 3, my + 8, child.x + 3, child.y + 7], '#1C1008', 11);
                    });
                    g.drawCurves(0, 0, [sx, sy, mx, my, child.x, child.y], INK, 11.5);
                    g.drawCurves(0, 0, [sx, sy, mx, my, child.x, child.y], ch.cordColor, 6.8);
                    VfxDraw.withAlpha(g, 0.55, () => {
                        g.drawCurves(0, 0, [sx - 1, sy - 1, mx - 1, my - 1, child.x - 1, child.y - 1], '#FFFFFF', 2);
                    });
                }
            } else if (ch.type === 'clothesline') {
                const pts: Array<{ x: number; y: number }> = [{ x: anchor.x, y: anchor.y }];
                for (let k = 0; k < ch.childIds.length; k++) {
                    const sock = model.getItemById(ch.childIds[k]);
                    if (sock) pts.push({ x: sock.x, y: sock.y - 26 * sock.scale });
                }
                for (let p = 0; p < pts.length - 1; p++) {
                    const a = pts[p];
                    const b = pts[p + 1];
                    const mx = (a.x + b.x) * 0.5;
                    const my = (a.y + b.y) * 0.5 + 18;
                    VfxDraw.withAlpha(g, 0.20, () => {
                        g.drawCurves(0, 0, [a.x + 2, a.y + 6, mx + 2, my + 7, b.x + 2, b.y + 6], '#1C1008', 9);
                    });
                    g.drawCurves(0, 0, [a.x, a.y, mx, my, b.x, b.y], INK, 9.5);
                    g.drawCurves(0, 0, [a.x, a.y, mx, my, b.x, b.y], '#E7C89C', 5.5);
                    VfxDraw.withAlpha(g, 0.45, () => {
                        g.drawCurves(0, 0, [a.x, a.y - 1, mx, my - 1, b.x, b.y - 1], '#FFF8EB', 1.8);
                    });
                }
            } else if (ch.type === 'magnet') {
                for (let k = 0; k < ch.childIds.length; k++) {
                    const child = model.getItemById(ch.childIds[k]);
                    if (!child) continue;
                    const pulse = 0.28 + Math.sin(time * 10 + k) * 0.14;
                    VfxDraw.withAlpha(g, pulse, () => {
                        g.drawLine(anchor.x, anchor.y, child.x, child.y, '#FACC15', 3.2);
                    });
                }
            } else if (ch.type === 'ribbon_bundle') {
                // Luxurious crimson & champagne-gold gift ribbons tying the bouquet together!
                for (let k = 0; k < ch.childIds.length; k++) {
                    const child = model.getItemById(ch.childIds[k]);
                    if (!child) continue;
                    const mx = (anchor.x + child.x) * 0.5 + Math.sin(time * 2.5 + k * 2) * 8;
                    const my = (anchor.y + child.y) * 0.5 + 10;
                    g.drawCurves(0, 0, [anchor.x, anchor.y, mx, my, child.x, child.y], INK, 11);
                    g.drawCurves(0, 0, [anchor.x, anchor.y, mx, my, child.x, child.y], '#E11D48', 7);
                    g.drawCurves(0, 0, [anchor.x, anchor.y, mx, my, child.x, child.y], '#FDE047', 2.2);
                }
            }
        }
    }

    private _drawClotheslinePins(g: Laya.Graphics, model: ChainTidyModel): void {
        for (let ci = 0; ci < model.chains.length; ci++) {
            const ch = model.chains[ci];
            if (ch.type !== 'clothesline') continue;
            for (let k = 0; k < ch.childIds.length; k++) {
                const sock = model.getItemById(ch.childIds[k]);
                if (!sock) continue;
                g.save();
                g.translate(sock.x, sock.y - 27 * sock.scale);
                g.rotate(sock.rot * 0.5);
                drawRoundedBox(g, -6, -12, 12, 22, 4, '#E0A458', INK, 2.4);
                g.drawLine(-5, -1, 5, -1, '#94A3B8', 2.2);
                g.restore();
            }
        }
    }

    private _drawItem(
        g: Laya.Graphics,
        item: TidyItem,
        isLifted: boolean,
        xrayActive: boolean,
        time: number,
        isHovered = false,
        isOccluded = false,
        isActiveMatch = false
    ): void {
        const isTray = item.type === 'wooden_tray';
        const drawW = isTray ? item.radius * 3.15 : item.radius * 2.48;
        const drawH = isTray ? item.radius * 2.45 : item.radius * 2.48;
        const liftOff = isLifted ? 20 : isOccluded ? 1.5 : isHovered ? 10 : 6;
        const shakeX = item.blockedShake > 0 ? Math.sin(time * 78) * 6.5 * (item.blockedShake / 0.28) : 0;

        const ix = item.x + shakeX;
        const iy = item.y - (isOccluded ? 0 : isLifted ? 0 : 1.5);

        // 1. Soft Feathered Contact Drop-Shadow (flatter & softer when buried underneath for unmistakable 3D elevation!)
        const shadowTex = this._art.getSoftShadowTexture();
        const shW = drawW * item.scale * (isLifted ? 1.12 : isHovered ? 1.02 : isOccluded ? 0.88 : 0.96);
        const shH = drawH * item.scale * (isLifted ? 1.02 : isHovered ? 0.94 : isOccluded ? 0.80 : 0.88);
        if (shadowTex) {
            VfxDraw.withAlpha(g, isOccluded ? 0.24 : isLifted ? 0.78 : 1.0, () => {
                g.drawTexture(shadowTex, ix + liftOff * 0.48 - shW * 0.5, iy + liftOff * 0.92 - shH * 0.46, shW, shH);
            });
        }

        // 2. Delicate Warm Golden Corner Twinkle Star on Unblocked Chain Anchors (brighter when matching an Active Box, ZERO rings!)
        if (item.isAnchor && !isTray && !isLifted && !isOccluded) {
            const tw = 0.55 + 0.45 * Math.sin(time * (isActiveMatch ? 6.2 : 4.8) + item.id * 1.7);
            const sr = (isActiveMatch ? 7.5 : 6.0) + tw * (isActiveMatch ? 4.0 : 3.0);
            const sx = ix + item.radius * 0.78;
            const sy = iy - item.radius * 0.72;
            VfxDraw.withAlpha(g, (isActiveMatch ? 0.62 : 0.40) + tw * 0.38, () => {
                g.drawPoly(sx, sy, [0, -sr, sr * 0.32, -sr * 0.32, sr, 0, sr * 0.32, sr * 0.32, 0, sr, -sr * 0.32, sr * 0.32, -sr, 0, -sr * 0.32, -sr * 0.32], '#FEF08A', '#B45309', 1.2);
            });
        }

        // 3. Studio AI Cutout Sprite Texture (visibly dimmed when occluded underneath higher clutter!)
        const tex = this._art.getItemTexture(item.type, item.colorPrimary);
        const xrayPulse = xrayActive && item.isAnchor ? 1 + Math.sin(time * 9 + item.id) * 0.06 : 1.0;
        const matchBreathe =
            isActiveMatch && !isTray && !isLifted ? 1 + Math.sin(time * 4.2 + item.id) * 0.025 : 1.0;
        const popScale = item.scale * (1 + item.popFlash * 0.30) * (isHovered ? 1.06 : 1.0) * xrayPulse * matchBreathe;
        const itemAlpha = isOccluded ? 0.48 : 1.0;
        VfxDraw.withAlpha(g, itemAlpha, () => {
            g.save();
            g.translate(ix, iy);
            g.rotate(item.rot);
            g.scale(popScale, popScale);
            if (tex) {
                g.drawTexture(tex, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
            } else {
                g.drawCircle(0, 0, item.radius, item.colorPrimary, INK, 3);
            }
            g.restore();
        });

        // 4. Tiny Tasteful Category Color-Tag Sticker ONLY on cross-hue items (zero guessing on mug/notebook/tape/magnet/clothesline!)
        if (
            !isOccluded &&
            !isLifted &&
            (item.type === 'magnet' ||
                item.type === 'clothesline' ||
                item.type === 'wooden_tray' ||
                item.type === 'mug' ||
                item.type === 'notebook' ||
                item.type === 'tape' ||
                item.type === 'comb' ||
                item.type === 'sunglasses')
        ) {
            const catCol = CATEGORY_MAP[item.category].primaryHex;
            const bx = ix + item.radius * 0.58;
            const by = iy + item.radius * 0.50;
            g.drawCircle(bx, by, 7.5, catCol, '#FFFFFF', 2.0);
            g.drawCircle(bx - 2.0, by - 2.0, 2.0, '#FFFFFF');
        }
    }

    /** Renders minimal tactile overlays cleanly above desk clutter (zero verbose text pills!). */
    private _drawItemOverlaysPass(g: Laya.Graphics, model: ChainTidyModel, time: number): void {
        const xrayActive = model.xrayTimerSec > 0;
        for (let i = 0; i < this._sortedItemsScratch.length; i++) {
            const item = this._sortedItemsScratch[i];

            const seal = model.getTapeForItem(item.id);
            if (seal && !seal.ripped) {
                this._drawTapeSealOverlay(g, item.x, item.y, item.radius, seal, time);
            }

            const frost = model.getFrostForItem(item.id);
            if (frost && !frost.shattered) {
                this._drawFrostSealOverlay(g, item.x, item.y, item.radius, frost, time);
            }

            // Compact Alarm Clock Bonus Chip (+8s)
            if (item.type === 'alarm_clock') {
                const bob = Math.sin(time * 7.5 + item.id) * 3;
                const ty = item.y - item.radius - 22 + bob;
                drawChromePill(g, item.x - 24, ty, 48, 20, 10, '#9F1239', '#FEF08A', 1.6);
                VfxDraw.drawText(g, '+8s', item.x, ty + 3, 'bold 11.5px', '#FEF08A', 'transparent', 0, 'center');
            }

            if (xrayActive && item.isAnchor) {
                const bob = Math.sin(time * 8 + item.id) * 3.5;
                const tagY = item.y - item.radius - 26 + bob;
                const lbl =
                    item.type === 'magnet'
                        ? '磁吸'
                        : item.type === 'power_strip'
                          ? '连线'
                          : item.type === 'wooden_tray'
                            ? '托盘'
                            : item.type === 'ribbon_bundle'
                              ? '礼束'
                              : '衣绳';
                drawChromePill(g, item.x - 26, tagY, 52, 20, 10, item.occluded ? 'rgba(55,28,12,0.84)' : '#78350F', '#FEF08A', 1.4);
                VfxDraw.drawText(g, lbl, item.x, tagY + 3, 'bold 11.5px', item.occluded ? '#D6B88D' : '#FEF08A', 'transparent', 0, 'center');
            } else if (
                item.id === model.idleHintItemId &&
                model.phase === 'play' &&
                !(model.level === 1 && !model.profile.tutorialDone)
            ) {
                // Pure diegetic golden downward pointer chevron (zero text, zero ring/halo VFX!)
                const bob = Math.sin(time * 7.2) * 4.5;
                const ay = Math.max(LAYOUT.deskTop + 14, item.y - item.radius - 18 + bob);
                g.drawPoly(item.x, ay, [-9, -11, 9, -11, 0, 2], '#FACC15', INK, 2);
            }
        }
    }

    private _drawFrostSealOverlay(
        g: Laya.Graphics,
        x: number,
        y: number,
        radius: number,
        frost: FrostSeal,
        time: number
    ): void {
        const wob = frost.hp < frost.maxHp ? Math.sin(time * 26) * 2.5 : 0;
        const sz = radius * 2.45;
        const iceTex = this._art.getExtraTexture('frost_cube');
        VfxDraw.withAlpha(g, frost.hp < frost.maxHp ? 0.72 : 0.88, () => {
            if (iceTex) {
                g.drawTexture(iceTex, x + wob - sz * 0.5, y - sz * 0.5, sz, sz);
            } else {
                drawRoundedBox(g, x + wob - sz * 0.44, y - sz * 0.44, sz * 0.88, sz * 0.88, 16, '#BAE6FD', '#0284C7', 2.6);
            }
        });
        if (frost.hp < frost.maxHp) {
            g.drawLine(x - radius * 0.45, y - radius * 0.25, x + radius * 0.1, y + radius * 0.05, '#FFFFFF', 2.4);
            g.drawLine(x + radius * 0.1, y + radius * 0.05, x + radius * 0.45, y - radius * 0.3, '#E0F2FE', 2.0);
        }
    }

    private _drawGoldenPiggy(g: Laya.Graphics, model: ChainTidyModel, time: number): void {
        const p = model.goldenPiggy;
        const hop = Math.abs(Math.sin(time * 9)) * 7;
        const tilt = Math.sin(time * 9) * 0.10;

        const sh = this._art.getSoftShadowTexture();
        if (sh) g.drawTexture(sh, p.x - 46, p.y - 26, 92, 68);

        const tex = this._art.getExtraTexture('golden_piggy');
        g.save();
        g.translate(p.x, p.y - hop);
        g.rotate(tilt);
        if (tex) {
            g.drawTexture(tex, -46, -46, 92, 92);
        } else {
            g.drawCircle(0, 0, 34, '#FACC15', INK, 3);
        }
        g.restore();

        drawChromePill(g, p.x - 26, p.y - 64 - hop * 0.5, 52, 20, 10, '#78350F', '#FEF08A', 1.6);
        VfxDraw.drawText(g, '+50', p.x, p.y - 61 - hop * 0.5, 'bold 12px', '#FEF08A', 'transparent', 0, 'center');
    }

    private _drawFreezeAtmosphere(g: Laya.Graphics, _model: ChainTidyModel, time: number): void {
        const pulse = 0.30 + Math.sin(time * 6) * 0.10;
        const rim = 12;
        VfxDraw.withAlpha(g, pulse, () => {
            g.drawRect(0, LAYOUT.playTop, DESIGN_W, rim, '#7DD3FC');
            g.drawRect(0, LAYOUT.playBottom - rim, DESIGN_W, rim, '#7DD3FC');
            g.drawRect(0, LAYOUT.playTop, rim, LAYOUT.playBottom - LAYOUT.playTop, '#7DD3FC');
            g.drawRect(DESIGN_W - rim, LAYOUT.playTop, rim, LAYOUT.playBottom - LAYOUT.playTop, '#7DD3FC');
        });
    }

    private _drawTapeSealOverlay(
        g: Laya.Graphics,
        x: number,
        y: number,
        radius: number,
        seal: TapeSeal,
        time: number
    ): void {
        const tw = radius * 2.55;
        const th = 28;
        const pulse = seal.hp < seal.maxHp ? Math.sin(time * 24) * 3 : 0;

        // Elite X-Cross Heavy Tape (hp=3): draws intersecting 2nd strip while hp >= 2
        if (seal.isCross && seal.hp >= 2) {
            g.save();
            g.translate(x - pulse * 0.5, y);
            g.rotate(seal.angle + 1.08);
            VfxDraw.withAlpha(g, 0.92, () => {
                drawRoundedBox(g, -tw * 0.52, -th * 0.48, tw * 1.04, th * 0.96, 4, '#FDBA74', '#B91C1C', 2.4);
            });
            VfxDraw.withAlpha(g, 0.42, () => {
                for (let sx = -tw * 0.42; sx <= tw * 0.36; sx += 22) {
                    g.drawLine(sx, -th * 0.4, sx + 12, th * 0.4, '#DC2626', 4.2);
                }
            });
            g.restore();
        }

        g.save();
        g.translate(x + pulse, y);
        g.rotate(seal.angle);

        const stripFill = seal.isCross ? '#FDE047' : '#FDE68A';
        const stripBorder = seal.isCross ? '#DC2626' : '#B45309';
        VfxDraw.withAlpha(g, 0.92, () => {
            drawRoundedBox(g, -tw * 0.5, -th * 0.5, tw, th, 4, stripFill, stripBorder, 2.2);
        });
        VfxDraw.withAlpha(g, 0.35, () => {
            for (let sx = -tw * 0.42; sx <= tw * 0.36; sx += 22) {
                g.drawLine(sx, -th * 0.42, sx + 12, th * 0.42, seal.isCross ? '#DC2626' : '#D97706', 4.2);
            }
        });
        // Crisp torn notch when partially damaged (diegetic feedback — zero text!)
        if (seal.hp < seal.maxHp) {
            g.drawLine(-4, -th * 0.5, 6, th * 0.25, '#FFFBEB', 3);
        }
        g.restore();

        // Compact numeric HP pill ONLY on multi-layer X-Cross Heavy Tape (hp >= 2)
        if (seal.isCross && seal.hp >= 2) {
            drawRoundedBox(g, x - 14, y - 10, 28, 20, 10, '#991B1B', '#FEF08A', 1.6);
            VfxDraw.drawText(g, `×${seal.hp}`, x, y - 7, 'bold 11.5px', '#FEF08A', 'transparent', 0, 'center');
        }
    }

    private _drawTapeRips(g: Laya.Graphics, rips: readonly TapeRipVfx[]): void {
        for (let i = 0; i < rips.length; i++) {
            const r = rips[i];
            if (!r.active) continue;
            const u = r.t / r.dur;
            const alpha = Math.max(0, 1 - u);
            VfxDraw.withAlpha(g, alpha, () => {
                g.save();
                g.translate(r.x + Math.cos(r.angle) * u * 90, r.y + Math.sin(r.angle) * u * 90 - u * 40);
                g.rotate(r.angle + u * 2.2);
                g.scale(1 - u * 0.35, 1);
                drawRoundedBox(g, -56, -14, 112, 28, 4, '#FDE68A', '#B45309', 2);
                g.restore();
            });
        }
    }

    private _drawFeverAtmosphere(g: Laya.Graphics, _model: ChainTidyModel, time: number): void {
        // Gentle golden sunlit edge gleam + drifting 4-point sparkles (zero vacuum nozzle, zero ring VFX!)
        const pulse = 0.28 + Math.sin(time * 7.5) * 0.12;
        const rim = 12;
        VfxDraw.withAlpha(g, pulse * 0.55, () => {
            g.drawRect(0, LAYOUT.playTop, DESIGN_W, rim, '#FDE047');
            g.drawRect(0, LAYOUT.playBottom - rim, DESIGN_W, rim, '#FDE047');
            g.drawRect(0, LAYOUT.playTop, rim, LAYOUT.playBottom - LAYOUT.playTop, '#FDE047');
            g.drawRect(DESIGN_W - rim, LAYOUT.playTop, rim, LAYOUT.playBottom - LAYOUT.playTop, '#FDE047');
        });
        VfxDraw.withAlpha(g, pulse * 0.9, () => {
            g.drawRect(3, LAYOUT.playTop + 3, DESIGN_W - 6, LAYOUT.playBottom - LAYOUT.playTop - 6, undefined, '#FEF08A', 3);
        });

        for (let i = 0; i < 8; i++) {
            const side = i % 2 === 0 ? 18 : DESIGN_W - 18;
            const laneH = LAYOUT.deskBottom - LAYOUT.deskTop - 40;
            const prog = ((time * 0.16 + i * 0.17) % 1);
            const sy = LAYOUT.deskBottom - 20 - prog * laneH;
            const sx = side + Math.sin(time * 2.6 + i * 1.4) * 6;
            const tw = 0.35 + 0.65 * Math.abs(Math.sin(time * 4.2 + i * 1.1));
            const r = 4.5 + (i % 3) * 1.8;
            VfxDraw.withAlpha(g, tw * 0.78, () => {
                g.drawPoly(sx, sy, [0, -r, r * 0.32, -r * 0.32, r, 0, r * 0.32, r * 0.32, 0, r, -r * 0.32, r * 0.32, -r, 0, -r * 0.32, -r * 0.32], '#FEF08A', '#F59E0B', 1);
            });
        }
    }

    private _drawParticlesAndFloats(
        g: Laya.Graphics,
        particles: readonly TidyParticle[],
        floatTexts: readonly TidyFloatText[]
    ): void {
        for (let i = 0; i < particles.length; i++) {
            const p = particles[i];
            if (!p.active) continue;
            const ratio = Math.max(0, 1 - p.t / p.dur);
            VfxDraw.withAlpha(g, ratio, () => {
                if (p.star) {
                    const r = p.r * (0.5 + ratio * 0.7);
                    g.drawPoly(p.x, p.y, [0, -r, r * 0.35, -r * 0.35, r, 0, r * 0.35, r * 0.35, 0, r, -r * 0.35, r * 0.35, -r, 0, -r * 0.35, -r * 0.35], p.color);
                } else {
                    g.drawCircle(p.x, p.y, p.r * ratio, p.color);
                }
            });
        }

        for (let i = 0; i < floatTexts.length; i++) {
            const f = floatTexts[i];
            if (!f.active) continue;
            const u = f.t / f.dur;
            const alpha = u < 0.7 ? 1 : Math.max(0, 1 - (u - 0.7) / 0.3);
            const pop = u < 0.18 ? 1 + Math.sin((u / 0.18) * Math.PI) * 0.28 : 1;
            const sz = Math.round(f.size * pop);
            VfxDraw.withAlpha(g, alpha, () => {
                VfxDraw.drawText(g, f.text, f.x, f.y - u * 46, `bold ${sz}px`, f.color, f.stroke, 2.8, 'center');
            });
        }
    }

    private _drawComboBanner(g: Laya.Graphics, cb: ComboBannerVfx): void {
        if (!cb.active) return;
        const u = Math.max(0, Math.min(1, cb.t / Math.max(0.01, cb.dur)));
        const alpha = u < 0.14 ? u / 0.14 : u > 0.74 ? Math.max(0, (1 - u) / 0.26) : 1;
        const high = cb.combo >= 10;
        const ultra = cb.combo >= 15;
        const popBase = ultra ? 1.12 : high ? 1.06 : 1.0;
        const pop =
            u < 0.22 ? popBase * (0.78 + Math.sin((u / 0.22) * Math.PI * 0.5) * 0.32) : popBase;
        const y = LAYOUT.deskTop + 34 - u * 18;
        const pillW = high ? 298 : 276;
        const pillH = high ? 48 : 44;
        const halfW = pillW * 0.5;
        const halfH = pillH * 0.5;

        // Flat single g.save()..g.restore() block for 100% LayaAir 3.4 Graphics stack safety!
        g.save();
        g.alpha(alpha);
        g.translate(DESIGN_W * 0.5, y);
        g.scale(pop, pop);

        drawRoundedBox(g, -halfW, -halfH + 4, pillW, pillH, halfH, ultra ? '#FECDD3' : UI.creamLip);
        drawChromePill(
            g,
            -halfW,
            -halfH,
            pillW,
            pillH,
            halfH,
            ultra ? '#FFF1F2' : high ? '#FFFBEB' : UI.creamTile,
            cb.color,
            ultra ? 3.2 : 2.6
        );

        // Sweeping diagonal champagne shine across the pill on Combo >= 6!
        if (cb.combo >= 6 && u < 0.7) {
            const sweepX = -halfW + 24 + (u / 0.7) * (pillW - 48);
            g.drawPoly(sweepX, 0, [-14, -halfH + 4, 2, -halfH + 4, -8, halfH - 4, -24, halfH - 4], '#FFFFFF');
        }

        // Left 4-point sparkle accent (+ right outer sparkle on Combo >= 10!)
        const sr = ultra ? 10 : 8;
        g.drawPoly(-halfW + 26, 0, [0, -sr, sr * 0.34, -sr * 0.34, sr, 0, sr * 0.34, sr * 0.34, 0, sr, -sr * 0.34, sr * 0.34, -sr, 0, -sr * 0.34, -sr * 0.34], cb.color);
        if (high) {
            const sr2 = 7.5;
            g.drawPoly(halfW + 14, -10, [0, -sr2, sr2 * 0.34, -sr2 * 0.34, sr2, 0, sr2 * 0.34, sr2 * 0.34, 0, sr2, -sr2 * 0.34, sr2 * 0.34, -sr2, 0, -sr2 * 0.34, -sr2 * 0.34], '#FACC15');
            g.drawPoly(-halfW - 14, 10, [0, -sr2, sr2 * 0.34, -sr2 * 0.34, sr2, 0, sr2 * 0.34, sr2 * 0.34, 0, sr2, -sr2 * 0.34, sr2 * 0.34, -sr2, 0, -sr2 * 0.34, -sr2 * 0.34], cb.color);
        }

        VfxDraw.drawText(
            g,
            cb.label,
            -26,
            ultra ? -12.5 : -11.5,
            ultra ? 'bold 21.5px' : 'bold 20px',
            ultra ? '#9F1239' : UI.ink,
            'transparent',
            0,
            'center'
        );
        drawRoundedBox(g, halfW - 92, -14, 78, 28, 14, cb.color);
        VfxDraw.drawText(g, `×${cb.combo}`, halfW - 53, -9, 'bold 16.5px', '#FFFFFF', 'rgba(74,48,31,0.55)', 2, 'center');
        g.restore();
    }

    /** Sleek compact single-line Level Intro Ribbon (first 2.15s — minimal copy, never blocks board). */
    private _drawLevelIntroBanner(g: Laya.Graphics, model: ChainTidyModel): void {
        const total = 2.15;
        const elapsed = total - model.levelIntroTimer;
        const enter = Math.min(1, elapsed / 0.26);
        const exit = Math.min(1, model.levelIntroTimer / 0.36);
        const alpha = Math.min(enter, exit);
        const slideY = LAYOUT.deskTop + 14 - (1 - enter) * 22;
        const info = getLevelIntroInfo(
            model.level,
            model.mode,
            model.blueprint.eventKind,
            model.blueprint.difficultyTier,
            model.blueprint.formation
        );
        const bw = 420;
        const bx = (DESIGN_W - bw) * 0.5;

        VfxDraw.withAlpha(g, alpha, () => {
            drawChromePill(g, bx, slideY, bw, 46, 23, UI.creamTile, info.accent, 2.2);
            VfxDraw.drawText(g, info.title, bx + bw * 0.5 - 38, slideY + 12, 'bold 18px', UI.ink, 'transparent', 0, 'center');
            drawRoundedBox(g, bx + bw - 94, slideY + 11, 80, 24, 12, info.accent);
            VfxDraw.drawText(g, info.tag, bx + bw - 54, slideY + 16, 'bold 11.5px', '#FFFFFF', 'transparent', 0, 'center');
        });
    }

    /** Sunny Cream-Porcelain Top HUD (114px tall — airy, bright, cheerful, zero dark gloomy blocks). */
    private _drawTopHud(g: Laya.Graphics, input: TidyRenderInput, hudBg: string): void {
        const { model, time, safeTop, registerHit } = input;
        const topOff = Math.min(18, safeTop * 0.3);

        g.drawRect(0, 0, DESIGN_W, LAYOUT.hudHeight, hudBg);
        g.drawLine(0, LAYOUT.hudHeight - 1.5, DESIGN_W, LAYOUT.hudHeight - 1.5, UI.creamBorder, 2.0);
        VfxDraw.withAlpha(g, 0.08, () => {
            g.drawRect(0, LAYOUT.hudHeight, DESIGN_W, 5, '#7A4A1F');
        });

        const row1Y = 12 + topOff * 0.35;

        // Left Cluster: Pause (46×46 porcelain squircle) + Stage Pill
        registerHit('btn_pause', 18, row1Y, 46, 46, input.onTogglePause);
        const pausePressed = input.pressedId === 'btn_pause';
        drawChromePill(g, 18, row1Y + (pausePressed ? 2 : 0), 46, 46, 15, UI.creamTile, UI.creamBorder, 1.6);
        drawRoundedBox(g, 33, row1Y + 13 + (pausePressed ? 2 : 0), 5.5, 20, 2.5, '#7A5134');
        drawRoundedBox(g, 43.5, row1Y + 13 + (pausePressed ? 2 : 0), 5.5, 20, 2.5, '#7A5134');

        const isDaily = model.mode === 'daily';
        const tierSpec = DIFFICULTY_TIER_MAP[model.blueprint.difficultyTier];
        const stageDot = isDaily ? '#38BDF8' : tierSpec.accentHex;
        const stageLbl = isDaily ? '每日挑战' : `第 ${model.level} 关`;
        drawChromePill(g, 74, row1Y + 1, 134, 44, 16, UI.creamTile, UI.creamBorder, 1.5);
        g.drawCircle(92, row1Y + 23, 5, stageDot);
        VfxDraw.drawText(g, stageLbl, 148, row1Y + 13, 'bold 17.5px', UI.ink, 'transparent', 0, 'center');

        // Center Hero Focus: Sunny Timer Pill + Inlaid 3★/2★ Pace Bar (gentle urgent heartbeat pulse under 10s!)
        const frozen = model.isFreezeActive();
        const urgent = !frozen && model.timeLeftSec <= TIDY_RULES.urgentThresholdSec && model.phase === 'play';
        const urgentPulse = urgent ? 0.5 + 0.5 * Math.sin(time * 14) : 0;
        const timerSc = urgent ? 1 + Math.abs(Math.sin(time * 7.5)) * 0.042 : 1.0;
        const timerBg = frozen ? '#E0F2FE' : urgent ? (urgentPulse > 0.5 ? '#FFE4E6' : '#FFF1F2') : '#FFFDF8';
        const timerBorder = frozen ? '#38BDF8' : urgent ? '#F43F5E' : UI.chromeGold;
        const timerW = 166;
        const timerX = (DESIGN_W - timerW) * 0.5;
        g.save();
        g.translate(DESIGN_W * 0.5, row1Y + 24);
        g.scale(timerSc, timerSc);
        g.translate(-DESIGN_W * 0.5, -(row1Y + 24));
        drawChromePill(g, timerX, row1Y, timerW, 48, 17, timerBg, timerBorder, urgent || frozen ? 2.4 : 2.0);

        const clockCol = frozen ? '#0284C7' : urgent ? '#E11D48' : '#E89316';
        g.drawCircle(timerX + 34, row1Y + 21, 9.5, undefined, clockCol, 2.2);
        g.drawLine(timerX + 34, row1Y + 21, timerX + 34, row1Y + 15.5, clockCol, 2.0);
        g.drawLine(timerX + 34, row1Y + 21, timerX + 39, row1Y + 23, clockCol, 2.0);
        VfxDraw.drawText(
            g,
            `${Math.ceil(model.timeLeftSec)}s`,
            timerX + 102,
            row1Y + 8,
            'bold 23px',
            frozen ? '#0369A1' : urgent ? '#E11D48' : UI.ink,
            'transparent',
            0,
            'center'
        );

        // Micro 3★ / 2★ Pace Strip along bottom inside edge of Timer Pill
        const tRatio = Math.max(0, Math.min(1, model.timeLeftSec / Math.max(1, model.maxTimeSec)));
        const trackX = timerX + 16;
        const trackW = timerW - 32;
        const trackY = row1Y + 39;
        drawRoundedBox(g, trackX, trackY, trackW, 4.5, 2.2, '#EFE1CB');
        if (tRatio > 0.01) {
            const paceCol =
                tRatio > model.blueprint.star3Ratio
                    ? UI.emeraldTop
                    : tRatio > model.blueprint.star2Ratio
                      ? UI.goldTop
                      : UI.coralTop;
            drawRoundedBox(g, trackX, trackY, Math.max(5, trackW * tRatio), 4.5, 2.2, paceCol);
        }
        g.drawRect(trackX + trackW * model.blueprint.star3Ratio - 0.8, trackY - 1, 1.6, 6.5, '#D97706');
        g.drawRect(trackX + trackW * model.blueprint.star2Ratio - 0.8, trackY - 1, 1.6, 6.5, '#D97706');
        g.restore();

        // Right Cluster: Remaining Count Pill (micro-bounce on collect) + Rolling Coin Pill (golden pop on coin arrival!)
        const { uiJuice } = input;
        const remCount = model.getRemainingCount();
        const sprintRem = model.phase === 'play' && remCount > 0 && remCount <= 5;
        const remSc = 1 + uiJuice.remPopAnim * 0.14;
        g.save();
        g.translate(541, row1Y + 23);
        g.scale(remSc, remSc);
        drawChromePill(
            g,
            -47,
            -22,
            94,
            44,
            16,
            sprintRem ? '#ECFDF5' : UI.creamTile,
            sprintRem ? UI.emeraldTop : UI.creamBorder,
            1.6
        );
        VfxDraw.drawText(g, `剩 ${remCount}`, 0, -10, 'bold 17px', sprintRem ? '#0B7A52' : UI.ink, 'transparent', 0, 'center');
        g.restore();

        const coinSc = 1 + uiJuice.coinPopAnim * 0.16;
        g.save();
        g.translate(650, row1Y + 23);
        g.scale(coinSc, coinSc);
        drawChromePill(
            g,
            -52,
            -22,
            104,
            44,
            16,
            uiJuice.coinPopAnim > 0.1 ? '#FFF8E0' : UI.creamTile,
            uiJuice.coinPopAnim > 0.1 ? UI.goldTop : UI.creamBorder,
            1.6
        );
        const coinTex = this._art.getExtraTexture('coin_stack');
        if (coinTex) {
            g.drawTexture(coinTex, -46, -15, 28, 28);
        } else {
            g.drawCircle(-32, -1, 9, '#FACC15', '#92400E', 1.8);
        }
        VfxDraw.drawText(g, `${Math.round(uiJuice.displayCoins)}`, 14, -10, 'bold 17px', '#B86209', 'transparent', 0, 'center');
        g.restore();

        // Row 2: Smooth-Easing Honey-Mango Fever Gauge + Leading Surge Flash + Dopamine-Tier Elastic Combo Pill
        const row2Y = 74 + topOff * 0.25;
        const showCombo = model.combo >= 2;
        const feverBarW = showCombo ? 574 : DESIGN_W - 36;
        const feverX = 18;
        const feverH = 24;

        const isFever = model.isFeverActive();
        const smoothFever = isFever ? model.fever : uiJuice.displayFever;
        const feverRatio = Math.max(0, Math.min(1, smoothFever / TIDY_RULES.feverMax));
        drawRoundedBox(g, feverX, row2Y, feverBarW, feverH, 12, UI.creamInset, isFever ? UI.goldTop : UI.creamBorder, isFever ? 2.0 : 1.4);

        if (feverRatio > 0.01) {
            const fillW = Math.max(18, (feverBarW - 6) * feverRatio);
            const fillCol = isFever ? (Math.sin(time * 16) > 0 ? '#FFB726' : '#FF7849') : '#FFA726';
            drawRoundedBox(g, feverX + 3, row2Y + 3, fillW, feverH - 6, 9, fillCol);
            VfxDraw.withAlpha(g, 0.44, () => {
                drawRoundedBox(g, feverX + 6, row2Y + 4, Math.max(8, fillW - 6), 6, 3, '#FFF8D6');
            });
            // Bright leading surge highlight flash right when fever jumps!
            if (uiJuice.feverFlashAnim > 0.02) {
                VfxDraw.withAlpha(g, uiJuice.feverFlashAnim * 0.72, () => {
                    const fx = Math.max(feverX + 6, feverX + 3 + fillW - 26);
                    drawRoundedBox(g, fx, row2Y + 3, Math.min(26, fillW), feverH - 6, 9, '#FFFBEB');
                });
            }
        }

        g.drawPoly(feverX + 16, row2Y + feverH * 0.5, [2, -6, -4, 1, 0, 1, -2, 6, 4, -1, 0, -1], isFever ? '#FFFFFF' : '#E0820A');
        const feverReadout = isFever ? `黄金 ${model.feverTimerSec.toFixed(1)}s` : `${Math.round(smoothFever)}%`;
        VfxDraw.drawText(g, feverReadout, feverX + feverBarW - 14, row2Y + 4.5, 'bold 13px', isFever ? '#B45309' : UI.inkSub, 'transparent', 0, 'right');

        if (showCombo) {
            const cx = feverX + feverBarW + 10;
            const cw = DESIGN_W - cx - 18;
            const cRatio = Math.max(0, Math.min(1, model.comboTimerSec / TIDY_RULES.comboDecaySec));
            const ultra = model.combo >= 15;
            const goldTier = model.combo >= 10;
            const midTier = model.combo >= 6;
            const pulse = ultra ? Math.sin(time * 12) * 0.045 : goldTier ? Math.sin(time * 9) * 0.03 : 0;
            const cSc = 1 + uiJuice.comboPopAnim * (ultra ? 0.26 : 0.20) + pulse;
            // 4-Tier Dopamine Color Ladder (coral -> vibrant ruby -> golden sunburst -> royal radiant violet-gold!)
            const comboFill = ultra ? '#9333EA' : goldTier ? '#F59E0B' : midTier ? '#E11D48' : UI.coralTop;
            const comboRim = ultra ? '#FDE047' : '#FFFFFF';
            g.save();
            g.translate(cx + cw * 0.5, row2Y + feverH * 0.5);
            g.scale(cSc, cSc);
            drawChromePill(g, -cw * 0.5, -(feverH + 2) * 0.5, cw, feverH + 2, 13, comboFill, comboRim, ultra ? 2.2 : 1.6);
            drawRoundedBox(g, -cw * 0.5 + 8, feverH * 0.5 - 4, Math.max(4, (cw - 16) * cRatio), 3, 1.5, '#FEF3C7');
            if (midTier) {
                const sr = ultra ? 5.5 : 4.5;
                g.drawPoly(-cw * 0.5 + 14, -1, [0, -sr, sr * 0.35, -sr * 0.35, sr, 0, sr * 0.35, sr * 0.35, 0, sr, -sr * 0.35, sr * 0.35, -sr, 0, -sr * 0.35, -sr * 0.35], '#FEF08A');
            }
            if (goldTier) {
                const sr = ultra ? 5.5 : 4.5;
                g.drawPoly(cw * 0.5 - 14, -1, [0, -sr, sr * 0.35, -sr * 0.35, sr, 0, sr * 0.35, sr * 0.35, 0, sr, -sr * 0.35, sr * 0.35, -sr, 0, -sr * 0.35, -sr * 0.35], '#FEF08A');
            }
            VfxDraw.drawText(
                g,
                `×${model.combo}`,
                midTier && !goldTier ? 5 : 0,
                -9.5,
                ultra ? 'bold 16px' : 'bold 15px',
                ultra ? '#FEF08A' : '#FFFFFF',
                'transparent',
                0,
                'center'
            );
            g.restore();
        }
    }

    /** Sunny Tactile Bottom Prop Dock (126px tall — lifted porcelain cushions + pastel icon badges + glossy honey count). */
    private _drawBottomPropDock(g: Laya.Graphics, input: TidyRenderInput, hudBg: string): void {
        const { model, time, safeBottom, registerHit } = input;
        const dockY = LAYOUT.dockTop;

        g.drawRect(0, dockY, DESIGN_W, DESIGN_H - dockY, hudBg);
        g.drawLine(0, dockY, DESIGN_W, dockY, UI.creamBorder, 2.0);

        const loadout = model.profile.propLoadout ?? ['xray', 'hold_clear', 'scatter'];
        const propsSpec = loadout.map((kind) => {
            const spec = PROP_CATALOG[kind];
            const active =
                (kind === 'xray' && model.xrayTimerSec > 0) ||
                (kind === 'freeze' && model.isFreezeActive());
            const displayLabel =
                kind === 'xray' && model.xrayTimerSec > 0
                    ? `${model.xrayTimerSec.toFixed(1)}s`
                    : kind === 'freeze' && model.isFreezeActive()
                      ? `${model.freezeTimerSec.toFixed(1)}s`
                      : spec.labelZh;
            return { kind, label: displayLabel, accent: spec.accentHex, active };
        });

        const padX = 26;
        const gap = 18;
        const btnW = (DESIGN_W - padX * 2 - gap * 2) / 3;
        const btnH = 78;
        const btnY = dockY + Math.max(14, Math.min(22, 20 - safeBottom * 0.25));

        for (let i = 0; i < propsSpec.length; i++) {
            const p = propsSpec[i];
            const bx = padX + i * (btnW + gap);
            const count = model.props[p.kind];
            const hitId = `prop_${p.kind}`;
            const pressed = input.pressedId === hitId;

            registerHit(hitId, bx, btnY, btnW, btnH, () => input.onUseProp(p.kind));

            const py = btnY + (pressed ? 2 : 0);
            // Soft warm 3D porcelain cushion
            drawRoundedBox(g, bx, py + 4, btnW, btnH - 1, 20, p.active ? '#E8A236' : UI.creamLip);
            const cardFill = p.active ? '#FFF7DF' : UI.creamTile;
            const cardBorder = p.active ? UI.goldTop : UI.creamBorder;
            drawChromePill(g, bx, py, btnW, btnH - 2, 20, cardFill, cardBorder, p.active ? 2.2 : 1.6);

            this._drawPropIcon(g, p.kind, bx + 42, py + (btnH - 2) * 0.5, p.accent, time, p.active);

            VfxDraw.drawText(
                g,
                p.label,
                bx + 128,
                py + (btnH - 2) * 0.5 - 11,
                'bold 20px',
                p.active ? '#C4680A' : UI.ink,
                'transparent',
                0,
                'center'
            );

            // Glossy honey-amber count badge (or sunny +1 play badge when empty)
            if (count > 0) {
                drawRoundedBox(g, bx + btnW - 28, py - 8, 32, 24, 12, UI.goldTop, '#FFFFFF', 2.0);
                VfxDraw.drawText(g, `${count}`, bx + btnW - 12, py - 3.5, 'bold 13.5px', '#FFFFFF', 'transparent', 0, 'center');
            } else {
                drawRoundedBox(g, bx + btnW - 50, py - 8, 54, 24, 12, UI.coralTop, '#FFFFFF', 2.0);
                g.drawPoly(bx + btnW - 38, py + 4, [-3, -4, 5, 0, -3, 4], '#FFFFFF');
                VfxDraw.drawText(g, '+1', bx + btnW - 15, py - 3.5, 'bold 13px', '#FFFFFF', 'transparent', 0, 'center');
            }
        }
    }

    private _drawPropIcon(
        g: Laya.Graphics,
        kind: PropKind,
        cx: number,
        cy: number,
        accent: string,
        time: number,
        active: boolean
    ): void {
        const badgeBg =
            kind === 'xray' || kind === 'magnet_surge'
                ? '#FFF5DA'
                : kind === 'hold_clear'
                  ? '#E6FBF3'
                  : kind === 'freeze'
                    ? '#E8F6FF'
                    : kind === 'sort_storm'
                      ? '#F4ECFF'
                      : '#FFEBF0';
        drawRoundedBox(g, cx - 25, cy - 25, 50, 50, 15, badgeBg, UI.creamBorderSoft, 1.4);
        const tex = this._art.getBoosterTexture(kind);
        if (tex) {
            const sc = active ? 1 + Math.sin(time * 10) * 0.08 : 1;
            g.save();
            g.translate(cx, cy);
            g.scale(sc, sc);
            g.drawTexture(tex, -22, -22, 44, 44);
            g.restore();
            return;
        }
        this._drawPropGlyph(g, kind, cx, cy, 1.0, accent);
    }

    /** Crisp pastel vector icon for props without a raster cutout (notably hold_clear tidy tray!). */
    private _drawPropGlyph(
        g: Laya.Graphics,
        kind: PropKind,
        cx: number,
        cy: number,
        sc: number,
        accent: string
    ): void {
        g.save();
        g.translate(cx, cy);
        g.scale(sc, sc);
        if (kind === 'hold_clear') {
            // Cute pastel-mint organizer tray + 3 rising colorful clutter tiles + golden upward arrow!
            drawRoundedBox(g, -16, 4, 32, 13, 5, '#34D399', '#059669', 1.8);
            drawRoundedBox(g, -12, 7.5, 24, 5, 2.5, '#ECFDF5');
            // Three mini pastel tiles lifting out cleanly
            drawRoundedBox(g, -14, -4, 9, 9, 3, '#FB7185', INK, 1.4);
            drawRoundedBox(g, -4.5, -7, 9, 9, 3, '#38BDF8', INK, 1.4);
            drawRoundedBox(g, 5, -4, 9, 9, 3, '#FBBF24', INK, 1.4);
            // Golden upward tidy arrow
            g.drawPoly(0, 0, [0, -20, 7.5, -12.5, 2.8, -12.5, 2.8, -8, -2.8, -8, -2.8, -12.5, -7.5, -12.5], '#FACC15', '#78350F', 1.4);
            // Tiny golden sparkle on upper right
            g.drawPoly(13.5, -13.5, [0, -4, 1.3, -1.3, 4, 0, 1.3, 1.3, 0, 4, -1.3, 1.3, -4, 0, -1.3, -1.3], '#F59E0B');
        } else if (kind === 'xray') {
            g.drawPoly(0, 0, [-16, 0, -7, -10, 7, -10, 16, 0, 7, 10, -7, 10], '#FEF3C7', INK, 1.8);
            g.drawCircle(0, 0, 6, accent, INK, 1.6);
            g.drawCircle(-2, -2, 2, '#FFFFFF');
        } else {
            g.drawCircle(0, 0, 5.5, '#FEF08A', INK, 1.6);
            for (let k = 0; k < 4; k++) {
                const a = (k * Math.PI) / 2 + Math.PI / 4;
                const x1 = Math.cos(a) * 15;
                const y1 = Math.sin(a) * 15;
                g.drawLine(Math.cos(a) * 6, Math.sin(a) * 6, x1, y1, accent, 2.8);
                g.drawCircle(x1, y1, 3, '#FFF1F2');
            }
        }
        g.restore();
    }

    /** Sunny Cozy Title Lobby (Bright sunlit desk behind, zero HUD bleed, candy-cookie emblem, pastel medallions & milky bottom nav dock). */
    private _drawTitleOverlay(g: Laya.Graphics, input: TidyRenderInput): void {
        const { model, time, safeTop, safeBottom, registerHit } = input;
        const profile = model.profile;
        // Soft sunlit honey-cream atmosphere veil (bright & inviting — never dark/gloomy!)
        VfxDraw.withAlpha(g, 0.36, () => g.drawRect(0, 0, DESIGN_W, DESIGN_H, '#FFF3DE'));

        // 1. Top Minimal Porcelain Resource Rail (Mastery Rank left · Stars & Coins right)
        const topY = 22 + Math.min(20, safeTop * 0.35);
        const rank = getMasteryRank(profile.totalStars);
        drawChromePill(g, 20, topY, 152, 42, 21, UI.creamTile, UI.creamBorder, 1.6);
        g.drawCircle(38, topY + 21, 5.2, rank.colorHex);
        VfxDraw.drawText(g, rank.titleZh, 102, topY + 12, 'bold 15.5px', UI.ink, 'transparent', 0, 'center');

        drawChromePill(g, DESIGN_W - 240, topY, 100, 42, 21, UI.creamTile, UI.creamBorder, 1.6);
        this._drawStar(g, DESIGN_W - 216, topY + 21, 10, '#FACC15', '#B45309');
        VfxDraw.drawText(g, `${profile.totalStars}`, DESIGN_W - 174, topY + 12, 'bold 16.5px', UI.ink, 'transparent', 0, 'center');

        drawChromePill(g, DESIGN_W - 130, topY, 110, 42, 21, UI.creamTile, UI.creamBorder, 1.6);
        const coinTex = this._art.getExtraTexture('coin_stack');
        if (coinTex) {
            g.drawTexture(coinTex, DESIGN_W - 122, topY + 7, 28, 28);
        } else {
            g.drawCircle(DESIGN_W - 108, topY + 21, 9, '#FACC15', '#92400E', 1.6);
        }
        VfxDraw.drawText(g, `${profile.coins}`, DESIGN_W - 58, topY + 12, 'bold 16.5px', '#B86209', 'transparent', 0, 'center');

        // 2. Playful Sculpted Candy-Cream Title Emblem + Twinkling Sparkles + Coral-Peach Pill Tag
        const bob = Math.sin(time * 2.6) * 3;
        const titleY = 148 + bob;
        VfxDraw.withAlpha(g, 0.72, () => {
            drawRoundedBox(g, DESIGN_W * 0.5 - 196, titleY - 12, 392, 86, 43, '#FFFBF3', '#F3D4A4', 2.2);
        });
        VfxDraw.drawText(g, '一抽带一串', DESIGN_W * 0.5, titleY + 5, 'bold 54px', '#B86A28', '#B86A28', 6, 'center');
        VfxDraw.drawText(g, '一抽带一串', DESIGN_W * 0.5, titleY, 'bold 54px', '#FFFDF8', '#7A421B', 5, 'center');

        const sp1 = 7 + Math.sin(time * 4.2) * 2.5;
        const sp2 = 6 + Math.cos(time * 3.8) * 2.2;
        const drawSpark = (sx: number, sy: number, r: number, col: string) => {
            g.drawPoly(sx, sy, [0, -r, r * 0.32, -r * 0.32, r, 0, r * 0.32, r * 0.32, 0, r, -r * 0.32, r * 0.32, -r, 0, -r * 0.32, -r * 0.32], col);
        };
        drawSpark(DESIGN_W * 0.5 - 186, titleY + 6, sp1, '#FBA424');
        drawSpark(DESIGN_W * 0.5 + 188, titleY + 12, sp2, '#FF6B81');
        drawSpark(DESIGN_W * 0.5 + 168, titleY + 56, sp1 * 0.75, '#FBA424');

        drawChromePill(g, DESIGN_W * 0.5 - 64, titleY + 86, 128, 32, 16, UI.coralTop, '#FFFFFF', 2.0);
        VfxDraw.drawText(g, '连锁收纳', DESIGN_W * 0.5, titleY + 93, 'bold 16px', '#FFFFFF', 'transparent', 0, 'center');

        // 3. Airy Center Stage Card (bright snow-cream + 3 pastel medallions + glossy primary CTA)
        const cardW = 556;
        const cardH = 446;
        const cx = (DESIGN_W - cardW) * 0.5;
        const cy = 336;
        drawParchmentModal(g, cx, cy, cardW, cardH);

        const heroTypes: ReadonlyArray<{ type: 'power_strip' | 'clothesline' | 'magnet'; accent: string; bg: string; rim: string }> = [
            { type: 'power_strip', accent: '#3B82F6', bg: '#EAF5FF', rim: '#BCDCF8' },
            { type: 'clothesline', accent: '#F43F5E', bg: '#FFF0F4', rim: '#F7C4D0' },
            { type: 'magnet', accent: '#F59E0B', bg: '#FFF7DF', rim: '#F3D696' },
        ];
        const medSz = 114;
        const medGap = 28;
        const medX0 = DESIGN_W * 0.5 - (medSz * 3 + medGap * 2) * 0.5;
        const medY = cy + 36;
        for (let i = 0; i < heroTypes.length; i++) {
            const ht = heroTypes[i];
            const mx = medX0 + i * (medSz + medGap);
            // Gentle living staggered float on the 3 hero art medallions!
            const floatY = Math.sin(time * 2.2 + i * 1.15) * 3.5;
            const my = medY + (i === 1 ? -6 : 4) + floatY;
            drawRoundedBox(g, mx, my + 3, medSz, medSz, 28, ht.rim);
            drawRoundedBox(g, mx, my, medSz, medSz, 28, ht.bg, ht.rim, 1.8);
            const tex = this._art.getItemTexture(ht.type, ht.accent);
            if (tex) g.drawTexture(tex, mx + 12, my + 12, medSz - 24, medSz - 24);
        }

        drawDividerOrnament(g, DESIGN_W * 0.5, cy + 178, 176, UI.paperBorder);

        const nextBp = computeLevelBlueprint(profile.currentLevel, 'campaign');
        const nextTier = DIFFICULTY_TIER_MAP[nextBp.difficultyTier];
        const evSpec = LEVEL_EVENT_MAP[nextBp.eventKind];
        const curTheme = ROOM_THEME_MAP[model.getActiveThemeId()];
        VfxDraw.drawText(g, `第 ${profile.currentLevel} 关`, DESIGN_W * 0.5, cy + 196, 'bold 34px', UI.ink, 'transparent', 0, 'center');

        const chipLabel = nextBp.isFiesta
            ? '杂物节 · 1.5×金币'
            : nextBp.difficultyTier === 'elite'
              ? '精英战 · 1.4×金币'
              : nextBp.difficultyTier === 'hard'
                ? '策略关 · 1.25×金币'
                : evSpec.badgeZh
                  ? `${evSpec.badgeZh} · ${curTheme.nameZh}`
                  : curTheme.nameZh;
        const chipW = Math.min(220, Math.max(126, chipLabel.length * 14 + 34));
        drawRoundedBox(g, DESIGN_W * 0.5 - chipW * 0.5, cy + 242, chipW, 28, 14, '#FFF2DA', '#ECD0A3', 1.4);
        VfxDraw.drawText(g, chipLabel, DESIGN_W * 0.5, cy + 248, 'bold 13.5px', '#9C5E1A', 'transparent', 0, 'center');

        const ctaW = 424;
        const ctaH = 76;
        const ctaX = (DESIGN_W - ctaW) * 0.5;
        const ctaY = cy + 288;
        registerHit('btn_title_play', ctaX, ctaY, ctaW, ctaH, () => input.onStartCampaign(false));
        const ctaTop =
            nextBp.difficultyTier === 'elite'
                ? UI.coralTop
                : nextBp.difficultyTier === 'hard'
                  ? UI.amberTop
                  : nextBp.isFiesta
                    ? UI.goldTop
                    : UI.emeraldTop;
        const ctaLip =
            nextBp.difficultyTier === 'elite'
                ? UI.coralLip
                : nextBp.difficultyTier === 'hard'
                  ? UI.amberLip
                  : nextBp.isFiesta
                    ? UI.goldLip
                    : UI.emeraldLip;
        this._drawJuicyButton(
            g,
            ctaX,
            ctaY,
            ctaW,
            ctaH,
            '开始整理',
            ctaTop,
            ctaLip,
            input.pressedId === 'btn_title_play',
            26,
            false,
            time
        );

        const hsW = 246;
        const hsX = (DESIGN_W - hsW) * 0.5;
        const hsY = ctaY + 92;
        registerHit('btn_title_headstart', hsX, hsY, hsW, 44, () => input.onStartCampaign(true));
        drawGhostButton(g, hsX, hsY, hsW, 44, '+8秒 轻松开局', input.pressedId === 'btn_title_headstart', 15, {
            accentFill: '#FFF6E3',
            accentBorder: nextTier.coinMult > 1 ? UI.chromeGold : UI.ghostBorder,
            accentInk: '#9C5B12',
            withPlayIcon: true,
        });

        // 4. Floating Milky-Cream Bottom Navigation Dock
        const dockH = 104;
        const dockY = DESIGN_H - dockH - Math.max(20, safeBottom * 0.5 + 16);
        const dockX = 24;
        const dockW = DESIGN_W - 48;
        drawRoundedBox(g, dockX, dockY + 5, dockW, dockH, 28, UI.creamLip);
        drawChromePill(g, dockX, dockY, dockW, dockH, 28, UI.creamTile, UI.creamBorder, 1.8);

        const today = getTodayKey();
        const dailyReady = profile.dailyDateKey !== today || !profile.dailyCleared;
        const questReady = hasClaimableDailyQuest(profile, today);
        const codexClaimable = CODEX_MILESTONES.some(
            (ms) => getUniqueCodexCount(profile) >= ms.requiredUnique && !profile.claimedMilestones.includes(ms.id)
        );
        const dailyGiftReady = profile.dailyGiftClaimedDate !== today;

        const tabs: Array<{ id: string; label: string; kind: 'daily' | 'quests' | 'codex' | 'room'; pad: string; dot: boolean; onClick: () => void }> = [
            { id: 'hub_daily', label: '每日', kind: 'daily', pad: '#FFF4D9', dot: dailyReady, onClick: input.onStartDaily },
            { id: 'hub_quests', label: '任务', kind: 'quests', pad: '#E9FAF2', dot: questReady, onClick: () => input.onOpenModal('quests') },
            { id: 'hub_codex', label: '图鉴', kind: 'codex', pad: '#EBF5FF', dot: codexClaimable, onClick: () => input.onOpenModal('codex') },
            { id: 'hub_room', label: '小窝', kind: 'room', pad: '#FFF0F3', dot: dailyGiftReady, onClick: () => input.onOpenModal('room') },
        ];

        const tabW = dockW / 4;
        for (let i = 0; i < tabs.length; i++) {
            const tb = tabs[i];
            const tx = dockX + i * tabW;
            const pressed = input.pressedId === tb.id;
            registerHit(tb.id, tx + 6, dockY + 6, tabW - 12, dockH - 12, tb.onClick);

            if (i > 0) {
                g.drawLine(tx, dockY + 26, tx, dockY + dockH - 26, UI.paperInner, 1.4);
            }

            const tcx = tx + tabW * 0.5;
            const dy = pressed ? 2 : 0;
            const iconY = dockY + 37 + dy;
            drawRoundedBox(g, tcx - 26, iconY - 26, 52, 52, 18, tb.pad);

            if (tb.kind === 'daily') {
                const crown = this._art.getExtraTexture('event_crown');
                if (crown) g.drawTexture(crown, tcx - 21, iconY - 21, 42, 42);
                else this._drawStar(g, tcx, iconY, 15, '#FACC15', '#92400E');
            } else if (tb.kind === 'quests') {
                const chest = this._art.getExtraTexture('quest_chest');
                if (chest) g.drawTexture(chest, tcx - 21, iconY - 21, 42, 42);
                else drawRoundedBox(g, tcx - 15, iconY - 12, 30, 24, 6, '#F59E0B', '#FEF3C7', 2);
            } else if (tb.kind === 'codex') {
                const cam = this._art.getItemTexture('camera_mini', '#BAE6FD');
                if (cam) g.drawTexture(cam, tcx - 21, iconY - 21, 42, 42);
                else drawRoundedBox(g, tcx - 14, iconY - 14, 28, 28, 6, '#38BDF8', '#FEF3C7', 2);
            } else {
                const cat = this._art.getCompanionTexture(profile.equippedCompanion !== 'none' ? profile.equippedCompanion : 'desk_cat');
                if (cat) g.drawTexture(cat, tcx - 22, iconY - 22, 44, 44);
                else g.drawCircle(tcx, iconY, 16, '#FDA4AF', '#FEF3C7', 2);
            }

            VfxDraw.drawText(g, tb.label, tcx, dockY + 71 + dy, 'bold 15px', UI.ink, 'transparent', 0, 'center');

            if (tb.dot) {
                g.drawCircle(tcx + 22, dockY + 16 + dy, 6.5, UI.coralTop, '#FFFFFF', 2.0);
            }
        }
    }

    /** 2-Page Clutter Codex Modal (Unified Sunlit Cream Chrome, subtle category dots, clean milestone strip). */
    private _drawCodexModal(g: Laya.Graphics, input: TidyRenderInput): void {
        const { model, registerHit } = input;
        const profile = model.profile;

        const mw = 648;
        const mh = 796;
        const mx = (DESIGN_W - mw) * 0.5;
        const my = (DESIGN_H - mh) * 0.5;

        drawParchmentModal(g, mx, my, mw, mh, 74);

        const uniqueN = getUniqueCodexCount(profile);
        VfxDraw.drawText(g, `图鉴  ${uniqueN}/${CODEX_ITEM_ORDER.length}`, mx + 30, my + 24, 'bold 25px', UI.ink, 'transparent', 0, 'left');

        const totalPages = Math.max(2, Math.ceil(CODEX_ITEM_ORDER.length / 15));
        const page = input.codexPage % totalPages;
        const segW = totalPages >= 3 ? 216 : 178;
        const segX = mx + mw - 78 - segW;
        const segY = my + 20;
        drawRoundedBox(g, segX, segY, segW, 40, 14, UI.paperInset, UI.cardBorder, 1.4);
        const tabW = (segW - 6) / totalPages;
        for (let p = 0; p < totalPages; p++) {
            const tx = segX + 3 + p * tabW;
            const startN = p * 15 + 1;
            const endN = Math.min(CODEX_ITEM_ORDER.length, (p + 1) * 15);
            registerHit(`codex_p${p}`, tx, segY + 3, tabW, 34, () => input.onSetCodexPage(p));
            if (page === p) drawRoundedBox(g, tx, segY + 3, tabW, 34, 11, UI.activePill);
            VfxDraw.drawText(
                g,
                `${startN}-${endN}`,
                tx + tabW * 0.5,
                segY + 11,
                'bold 13.5px',
                page === p ? '#FFFFFF' : UI.inkSub,
                'transparent',
                0,
                'center'
            );
        }

        registerHit('modal_close', mx + mw - 66, my + 18, 44, 44, () => input.onOpenModal('none'));
        drawModalCloseBtn(g, mx + mw - 66, my + 18, 44, input.pressedId === 'modal_close');

        // Clean 5-col × 3-row Grid (unified warm bronze card frames + tiny category indicator dot)
        const cols = 5;
        const cellW = 110;
        const cellH = 144;
        const gapX = 11;
        const gapY = 12;
        const gx0 = mx + (mw - (cols * cellW + (cols - 1) * gapX)) * 0.5;
        const gy0 = my + 96;

        const slice = CODEX_ITEM_ORDER.slice(page * 15, page * 15 + 15);
        for (let i = 0; i < slice.length; i++) {
            const type = slice[i];
            const spec = ITEM_CATALOG[type];
            const count = profile.codexCounts[type] ?? 0;
            const unlocked = count > 0;
            const gx = gx0 + (i % cols) * (cellW + gapX);
            const gy = gy0 + Math.floor(i / cols) * (cellH + gapY);

            const catCol = CATEGORY_MAP[spec.category].primaryHex;
            drawRoundedBox(g, gx, gy, cellW, cellH, 16, unlocked ? '#FFFFFF' : UI.paperInset, unlocked ? UI.cardBorder : '#E3D3BC', 1.6);

            // Tiny category dot in top-left corner (replaces loud multi-colored borders!)
            g.drawCircle(gx + 13, gy + 13, 4, unlocked ? catCol : '#C9B8A3');

            if (spec.isAnchor) {
                this._drawStar(g, gx + cellW - 14, gy + 13, 6.5, '#F59E0B', '#92400E');
            }

            const tex = this._art.getItemTexture(type, spec.defaultColor);
            if (tex) {
                VfxDraw.withAlpha(g, unlocked ? 1 : 0.22, () => {
                    g.drawTexture(tex, gx + cellW * 0.5 - 36, gy + 14, 72, 72);
                });
            }

            VfxDraw.drawText(g, spec.nameZh, gx + cellW * 0.5, gy + 94, 'bold 13px', unlocked ? UI.ink : UI.inkMuted, 'transparent', 0, 'center');
            VfxDraw.drawText(
                g,
                unlocked ? `×${count}` : '—',
                gx + cellW * 0.5,
                gy + 118,
                'bold 12px',
                unlocked ? '#B45309' : UI.inkMuted,
                'transparent',
                0,
                'center'
            );
        }

        // Bottom Milestone Reward Strip
        const msY = my + mh - 186;
        drawRoundedBox(g, mx + 26, msY, mw - 52, 162, 20, UI.paperTint, UI.cardBorder, 1.6);
        VfxDraw.drawText(g, '收集里程碑', mx + 44, msY + 14, 'bold 16.5px', UI.inkSub, 'transparent', 0, 'left');

        let firstUnclaimed = CODEX_MILESTONES.findIndex((m) => !profile.claimedMilestones.includes(m.id));
        if (firstUnclaimed < 0) firstUnclaimed = CODEX_MILESTONES.length - 4;
        const startIdx = Math.max(0, Math.min(CODEX_MILESTONES.length - 4, firstUnclaimed));
        const visibleMs = CODEX_MILESTONES.slice(startIdx, startIdx + 4);

        const mGap = 10;
        const mW = (mw - 52 - 36 - mGap * 3) / 4;
        for (let i = 0; i < visibleMs.length; i++) {
            const ms = visibleMs[i];
            const bx = mx + 44 + i * (mW + mGap);
            const by = msY + 46;
            const claimed = profile.claimedMilestones.includes(ms.id);
            const ready = !claimed && uniqueN >= ms.requiredUnique;
            registerHit(`ms_${ms.id}`, bx, by, mW, 100, () => input.onClaimMilestone(ms.id));
            drawRoundedBox(
                g,
                bx,
                by,
                mW,
                100,
                15,
                claimed ? '#ECE4D8' : ready ? '#ECFDF5' : '#FFFFFF',
                ready ? UI.emeraldTop : UI.cardBorder,
                ready ? 2.4 : 1.5
            );
            VfxDraw.drawText(g, `${ms.requiredUnique} 种`, bx + mW * 0.5, by + 11, 'bold 16.5px', UI.ink, 'transparent', 0, 'center');
            VfxDraw.drawText(g, `+${ms.rewardCoins}`, bx + mW * 0.5, by + 38, 'bold 14.5px', '#B45309', 'transparent', 0, 'center');
            drawRoundedBox(g, bx + 14, by + 64, mW - 28, 26, 13, claimed ? '#B6A898' : ready ? UI.emeraldTop : UI.paperInset);
            VfxDraw.drawText(
                g,
                claimed ? '已领' : ready ? '领取' : `${uniqueN}/${ms.requiredUnique}`,
                bx + mW * 0.5,
                by + 69.5,
                'bold 12.5px',
                claimed || ready ? '#FFFFFF' : UI.inkSub,
                'transparent',
                0,
                'center'
            );
        }
    }

    /** Daily Missions Modal (Unified Parchment Chrome, airy cards, concise copy). */
    private _drawQuestsModal(g: Laya.Graphics, input: TidyRenderInput): void {
        const { model, registerHit } = input;
        const profile = model.profile;
        const quests = ensureDailyQuests(profile);

        const mw = 616;
        const mh = 688;
        const mx = (DESIGN_W - mw) * 0.5;
        const my = (DESIGN_H - mh) * 0.5;

        drawParchmentModal(g, mx, my, mw, mh, 74);

        VfxDraw.drawText(g, '每日任务', mx + 30, my + 24, 'bold 25px', UI.ink, 'transparent', 0, 'left');

        drawRoundedBox(g, mx + mw - 196, my + 21, 114, 38, 19, UI.paperInset, UI.cardBorder, 1.5);
        const coinTex = this._art.getExtraTexture('coin_stack');
        if (coinTex) g.drawTexture(coinTex, mx + mw - 188, my + 26, 28, 28);
        VfxDraw.drawText(g, `${profile.coins}`, mx + mw - 124, my + 30, 'bold 16.5px', '#92400E', 'transparent', 0, 'center');

        registerHit('modal_close', mx + mw - 66, my + 18, 44, 44, () => input.onOpenModal('none'));
        drawModalCloseBtn(g, mx + mw - 66, my + 18, 44, input.pressedId === 'modal_close');

        // Compact All-Complete Chest Banner
        const doneCount = quests.filter((q) => q.claimed).length;
        const allClaimedReady = doneCount === 3 && !profile.dailyQuestBonusClaimed;
        const heroY = my + 96;
        drawRoundedBox(
            g,
            mx + 28,
            heroY,
            mw - 56,
            106,
            20,
            allClaimedReady ? '#ECFDF5' : UI.paperTint,
            allClaimedReady ? UI.emeraldTop : UI.cardBorder,
            allClaimedReady ? 2.4 : 1.6
        );
        const chestTex = this._art.getExtraTexture('quest_chest');
        if (chestTex) g.drawTexture(chestTex, mx + 44, heroY + 12, 82, 82);
        VfxDraw.drawText(g, '全完成宝箱', mx + 142, heroY + 24, 'bold 20px', UI.ink, 'transparent', 0, 'left');
        VfxDraw.drawText(g, `+${DAILY_ALL_QUEST_BONUS_COINS} 金币`, mx + 142, heroY + 56, 'bold 16px', '#B45309', 'transparent', 0, 'left');

        registerHit('btn_quest_all_chest', mx + mw - 172, heroY + 30, 124, 46, input.onClaimDailyAllBonus);
        if (allClaimedReady) {
            this._drawJuicyButton(g, mx + mw - 172, heroY + 30, 124, 46, '开启', UI.emeraldTop, UI.emeraldLip, input.pressedId === 'btn_quest_all_chest', 16.5);
        } else {
            drawRoundedBox(g, mx + mw - 172, heroY + 30, 124, 46, 15, profile.dailyQuestBonusClaimed ? '#B6A898' : UI.paperInset, UI.cardBorder, 1.5);
            VfxDraw.drawText(
                g,
                profile.dailyQuestBonusClaimed ? '已开启' : `${doneCount} / 3`,
                mx + mw - 110,
                heroY + 44,
                'bold 15.5px',
                profile.dailyQuestBonusClaimed ? '#FFFFFF' : UI.inkSub,
                'transparent',
                0,
                'center'
            );
        }

        // 3 Spacious Quest Cards
        const qy0 = heroY + 126;
        const qh = 132;
        const qGap = 14;
        for (let i = 0; i < quests.length; i++) {
            const q = quests[i];
            const qy = qy0 + i * (qh + qGap);
            const ready = !q.claimed && q.progress >= q.target;
            drawRoundedBox(
                g,
                mx + 28,
                qy,
                mw - 56,
                qh,
                20,
                '#FFFFFF',
                ready ? UI.emeraldTop : UI.cardBorder,
                ready ? 2.4 : 1.6
            );

            VfxDraw.drawText(g, q.titleZh, mx + 48, qy + 22, 'bold 18.5px', UI.ink, 'transparent', 0, 'left');
            drawRoundedBox(g, mx + 48, qy + 54, 86, 24, 12, '#FEF3C7', '#E7C89C', 1.2);
            g.drawCircle(mx + 63, qy + 66, 6.5, '#FACC15', '#B45309', 1.3);
            g.drawCircle(mx + 63, qy + 66, 2.2, '#FFFBEB');
            VfxDraw.drawText(g, `+${q.rewardCoins}`, mx + 98, qy + 58, 'bold 13.5px', '#B45309', 'transparent', 0, 'center');

            const pbW = 310;
            const ratio = Math.min(1, q.progress / Math.max(1, q.target));
            drawRoundedBox(g, mx + 48, qy + 92, pbW, 18, 9, UI.paperInset, UI.cardBorder, 1.2);
            if (ratio > 0) {
                drawRoundedBox(g, mx + 50, qy + 94, Math.max(16, (pbW - 4) * ratio), 14, 7, ready || q.claimed ? UI.emeraldTop : UI.goldTop);
            }
            VfxDraw.drawText(g, `${q.progress}/${q.target}`, mx + 368, qy + 93, 'bold 13px', UI.inkSub, 'transparent', 0, 'left');

            const btnX = mx + mw - 166;
            registerHit(`quest_${q.id}`, btnX, qy + 42, 118, 48, () => input.onClaimDailyQuest(q.id));
            if (ready) {
                this._drawJuicyButton(g, btnX, qy + 42, 118, 48, '领取', UI.emeraldTop, UI.emeraldLip, input.pressedId === `quest_${q.id}`, 16.5, false, input.time);
            } else {
                drawRoundedBox(g, btnX, qy + 42, 118, 48, 15, q.claimed ? '#B6A898' : UI.paperInset, UI.cardBorder, 1.5);
                VfxDraw.drawText(
                    g,
                    q.claimed ? '已领' : '进行中',
                    btnX + 59,
                    qy + 57,
                    'bold 15px',
                    q.claimed ? '#FFFFFF' : UI.inkMuted,
                    'transparent',
                    0,
                    'center'
                );
            }
        }
    }

    /** 3-Tab Cozy Room Workshop Modal (Unified Parchment Chrome + Segmented Control + Concise Cards). */
    private _drawRoomModal(g: Laya.Graphics, input: TidyRenderInput): void {
        const { model, registerHit } = input;
        const profile = model.profile;

        const mw = 648;
        const mh = 860;
        const mx = (DESIGN_W - mw) * 0.5;
        const my = (DESIGN_H - mh) * 0.5;

        drawParchmentModal(g, mx, my, mw, mh, 74);

        VfxDraw.drawText(g, '小窝工坊', mx + 30, my + 24, 'bold 25px', UI.ink, 'transparent', 0, 'left');

        // Coin Pill
        drawRoundedBox(g, mx + 206, my + 21, 114, 38, 19, UI.paperInset, UI.cardBorder, 1.5);
        const coinTex = this._art.getExtraTexture('coin_stack');
        if (coinTex) g.drawTexture(coinTex, mx + 214, my + 26, 28, 28);
        VfxDraw.drawText(g, `${profile.coins}`, mx + 276, my + 30, 'bold 16.5px', '#92400E', 'transparent', 0, 'center');

        // Compact Daily Gift Chip (if unclaimed)
        const giftReady = profile.dailyGiftClaimedDate !== getTodayKey();
        if (giftReady) {
            registerHit('btn_daily_gift', mx + 334, my + 21, 148, 38, input.onClaimDailyGift);
            drawRoundedBox(g, mx + 334, my + 21, 148, 38, 19, UI.emeraldTop, UI.emeraldLip, 1.8);
            const giftTex = this._art.getExtraTexture('gift_box');
            if (giftTex) g.drawTexture(giftTex, mx + 342, my + 24, 30, 30);
            VfxDraw.drawText(g, '免费 +60', mx + 422, my + 31, 'bold 14.5px', '#FFFFFF', 'transparent', 0, 'center');
        }

        registerHit('modal_close', mx + mw - 66, my + 18, 44, 44, () => input.onOpenModal('none'));
        drawModalCloseBtn(g, mx + mw - 66, my + 18, 44, input.pressedId === 'modal_close');

        // Unified Segmented Control (主题 | 桌宠 | 道具)
        const tabs: Array<{ id: RoomShopTab; label: string }> = [
            { id: 'themes', label: '房间主题' },
            { id: 'companions', label: '治愈桌宠' },
            { id: 'loadout', label: '战术道具' },
        ];
        const segX = mx + 28;
        const segY = my + 90;
        const segW = mw - 56;
        const segH = 46;
        drawRoundedBox(g, segX, segY, segW, segH, 16, UI.paperInset, UI.cardBorder, 1.5);
        const tabW = (segW - 8) / 3;
        for (let i = 0; i < tabs.length; i++) {
            const tb = tabs[i];
            const tx = segX + 4 + i * tabW;
            const active = input.roomTab === tb.id;
            registerHit(`room_tab_${tb.id}`, tx, segY + 4, tabW, segH - 8, () => input.onSetRoomTab(tb.id));
            if (active) {
                drawRoundedBox(g, tx, segY + 4, tabW, segH - 8, 12, UI.activePill);
            }
            VfxDraw.drawText(g, tb.label, tx + tabW * 0.5, segY + 14, 'bold 16px', active ? '#FFFFFF' : UI.inkSub, 'transparent', 0, 'center');
        }

        const contentY = segY + 60;
        const tw = 286;

        if (input.roomTab === 'themes') {
            const page = input.roomPage % 2;
            VfxDraw.drawText(g, `${profile.unlockedThemes.length}/${ROOM_THEMES.length} 已解锁`, mx + 32, contentY + 6, 'bold 15px', UI.inkSub, 'transparent', 0, 'left');
            registerHit('btn_auto_rot', mx + mw - 186, contentY, 156, 32, input.onToggleAutoRotate);
            drawRoundedBox(g, mx + mw - 186, contentY, 156, 32, 16, profile.autoRotateThemes ? '#ECFDF5' : UI.paperInset, profile.autoRotateThemes ? UI.emeraldTop : UI.cardBorder, 1.6);
            VfxDraw.drawText(g, profile.autoRotateThemes ? '自动轮换 · 开' : '自动轮换 · 关', mx + mw - 108, contentY + 8, 'bold 13px', profile.autoRotateThemes ? '#047857' : UI.inkSub, 'transparent', 0, 'center');

            const slice = ROOM_THEMES.slice(page * 4, page * 4 + 4);
            const th = 258;
            const tx0 = mx + 30;
            const ty0 = contentY + 44;
            for (let i = 0; i < slice.length; i++) {
                const tm = slice[i];
                const tx = tx0 + (i % 2) * (tw + 16);
                const ty = ty0 + Math.floor(i / 2) * (th + 16);
                const owned = profile.unlockedThemes.includes(tm.id);
                const equipped = !profile.autoRotateThemes && profile.equippedTheme === tm.id;
                registerHit(`theme_${tm.id}`, tx, ty, tw, th, () => input.onSelectTheme(tm.id));

                drawRoundedBox(g, tx, ty, tw, th, 20, '#FFFFFF', equipped ? UI.emeraldTop : UI.cardBorder, equipped ? 2.8 : 1.6);
                const dTex = this._art.getDeskTexture(tm.id);
                if (dTex) g.drawTexture(dTex, tx + 14, ty + 14, 114, 158);
                else drawRoundedBox(g, tx + 14, ty + 14, 114, 158, 12, tm.woodBase);
                drawRoundedBox(g, tx + 14, ty + 14, 114, 158, 10, undefined, UI.cardBorder, 1.6);

                VfxDraw.drawText(g, tm.nameZh, tx + 142, ty + 32, 'bold 20px', UI.ink, 'transparent', 0, 'left');
                const moodMap: Record<DeskThemeId, string> = {
                    warm_oak: '暖阳',
                    nordic: '晨风',
                    kitchen: '烘焙',
                    vanity: '粉雾',
                    sakura: '飘樱',
                    cafe: '醇香',
                    studio: '素净',
                    attic: '星尘',
                };
                const moodLbl = moodMap[tm.id] ?? '暖阳';
                drawRoundedBox(g, tx + 142, ty + 72, 62, 24, 12, UI.paperTint, UI.cardBorder, 1.2);
                VfxDraw.drawText(g, moodLbl, tx + 173, ty + 76, 'bold 12px', UI.inkSub, 'transparent', 0, 'center');

                const btnFill = equipped ? UI.emeraldTop : owned ? UI.activePill : profile.coins >= tm.costCoins ? UI.coralTop : '#C7B8A8';
                drawRoundedBox(g, tx + 16, ty + 194, tw - 32, 46, 15, btnFill);
                const btnLbl = equipped ? '使用中' : owned ? '使用' : `${tm.costCoins} 金币`;
                VfxDraw.drawText(g, btnLbl, tx + tw * 0.5, ty + 208, 'bold 16px', '#FFFFFF', 'transparent', 0, 'center');
            }

            this._drawRoomPager(g, mx, my + mh - 68, mw, page, input);
        } else if (input.roomTab === 'companions') {
            const page = input.roomPage % 2;
            VfxDraw.drawText(g, `${profile.unlockedCompanions.length}/${DESK_COMPANIONS.length} 已入住`, mx + 32, contentY + 6, 'bold 15px', UI.inkSub, 'transparent', 0, 'left');

            const slice = DESK_COMPANIONS.slice(page * 4, page * 4 + 4);
            const ch = 258;
            const tx0 = mx + 30;
            const ty0 = contentY + 44;
            for (let i = 0; i < slice.length; i++) {
                const cp = slice[i];
                const cx = tx0 + (i % 2) * (tw + 16);
                const cy = ty0 + Math.floor(i / 2) * (ch + 16);
                const owned = profile.unlockedCompanions.includes(cp.id);
                const equipped = profile.equippedCompanion === cp.id;
                registerHit(`comp_${cp.id}`, cx, cy, tw, ch, () => input.onSelectCompanion(cp.id));

                drawRoundedBox(g, cx, cy, tw, ch, 20, '#FFFFFF', equipped ? UI.emeraldTop : UI.cardBorder, equipped ? 2.8 : 1.6);
                drawRoundedBox(g, cx + tw * 0.5 - 52, cy + 16, 104, 104, 22, UI.paperTint, UI.cardBorder, 1.4);
                const cTex = this._art.getCompanionTexture(cp.id);
                if (cTex) g.drawTexture(cTex, cx + tw * 0.5 - 46, cy + 22, 92, 92);

                VfxDraw.drawText(g, cp.nameZh, cx + tw * 0.5, cy + 130, 'bold 18.5px', UI.ink, 'transparent', 0, 'center');
                VfxDraw.drawText(g, cp.perkZh, cx + tw * 0.5, cy + 160, 'bold 13px', '#B45309', 'transparent', 0, 'center');

                const btnFill = equipped ? UI.emeraldTop : owned ? UI.activePill : profile.coins >= cp.costCoins ? UI.coralTop : '#C7B8A8';
                drawRoundedBox(g, cx + 22, cy + 194, tw - 44, 46, 15, btnFill);
                const btnLbl = equipped ? '已放置' : owned ? '放置桌面' : `${cp.costCoins} 金币`;
                VfxDraw.drawText(g, btnLbl, cx + tw * 0.5, cy + 208, 'bold 16px', '#FFFFFF', 'transparent', 0, 'center');
            }

            this._drawRoomPager(g, mx, my + mh - 68, mw, page, input);
        } else {
            // Tab 3: Clean 3-Slot Tactical Loadout
            VfxDraw.drawText(g, '点击槽位，再选下方道具替换', mx + 32, contentY + 4, 'bold 15px', UI.inkSub, 'transparent', 0, 'left');

            const slotW = 186;
            const slotGap = 15;
            const sx0 = mx + 30;
            const sy0 = contentY + 36;
            for (let s = 0; s < 3; s++) {
                const slot = s as 0 | 1 | 2;
                const kind = profile.propLoadout[slot];
                const spec = PROP_CATALOG[kind];
                const sx = sx0 + s * (slotW + slotGap);
                const selected = input.selectedLoadoutSlot === slot;
                registerHit(`loadout_slot_${slot}`, sx, sy0, slotW, 108, () => input.onSelectLoadoutSlot(slot));
                drawRoundedBox(g, sx, sy0, slotW, 108, 18, selected ? '#FEF9EC' : '#FFFFFF', selected ? UI.goldTop : UI.cardBorder, selected ? 2.8 : 1.6);
                const bTex = this._art.getBoosterTexture(kind);
                if (bTex) {
                    g.drawTexture(bTex, sx + slotW * 0.5 - 28, sy0 + 10, 56, 56);
                } else {
                    this._drawPropGlyph(g, kind, sx + slotW * 0.5, sy0 + 38, 1.25, spec.accentHex);
                }
                VfxDraw.drawText(g, `${s + 1} · ${spec.labelZh}`, sx + slotW * 0.5, sy0 + 74, 'bold 15.5px', UI.ink, 'transparent', 0, 'center');
            }

            const gridY = sy0 + 132;
            const gh = 148;
            const gGap = 14;
            for (let i = 0; i < ALL_PROP_KINDS.length; i++) {
                const pk = ALL_PROP_KINDS[i];
                const spec = PROP_CATALOG[pk];
                const gx = mx + 30 + (i % 2) * (tw + 16);
                const gy = gridY + Math.floor(i / 2) * (gh + gGap);
                const equippedSlot = profile.propLoadout.indexOf(pk);
                registerHit(`loadout_pick_${pk}`, gx, gy, tw, gh, () => input.onEquipLoadoutProp(pk));

                drawRoundedBox(g, gx, gy, tw, gh, 18, '#FFFFFF', equippedSlot >= 0 ? UI.emeraldTop : UI.cardBorder, equippedSlot >= 0 ? 2.4 : 1.6);
                drawRoundedBox(g, gx + 14, gy + 32, 80, 80, 16, UI.paperTint, UI.cardBorder, 1.4);
                const bTex = this._art.getBoosterTexture(pk);
                if (bTex) {
                    g.drawTexture(bTex, gx + 20, gy + 38, 68, 68);
                } else {
                    this._drawPropGlyph(g, pk, gx + 54, gy + 72, 1.45, spec.accentHex);
                }

                VfxDraw.drawText(g, spec.labelZh, gx + 110, gy + 26, 'bold 19px', UI.ink, 'transparent', 0, 'left');
                VfxDraw.drawText(g, spec.shortSubZh, gx + 110, gy + 58, 'bold 13.5px', UI.inkSub, 'transparent', 0, 'left');

                drawRoundedBox(g, gx + 110, gy + 94, 152, 36, 12, equippedSlot >= 0 ? UI.emeraldTop : UI.activePill);
                VfxDraw.drawText(
                    g,
                    equippedSlot >= 0 ? `槽位 ${equippedSlot + 1}` : `装备至槽位 ${input.selectedLoadoutSlot + 1}`,
                    gx + 186,
                    gy + 104,
                    'bold 13.5px',
                    '#FFFFFF',
                    'transparent',
                    0,
                    'center'
                );
            }
        }
    }

    private _drawRoomPager(
        g: Laya.Graphics,
        mx: number,
        py: number,
        mw: number,
        page: number,
        input: TidyRenderInput
    ): void {
        const segW = 240;
        const sx = mx + (mw - segW) * 0.5;
        drawRoundedBox(g, sx, py, segW, 42, 16, UI.paperInset, UI.cardBorder, 1.5);
        input.registerHit('room_page_0', sx + 4, py + 4, 114, 34, () => input.onSetRoomPage(0));
        if (page === 0) drawRoundedBox(g, sx + 4, py + 4, 114, 34, 12, UI.activePill);
        VfxDraw.drawText(g, '第 1 页', sx + 61, py + 12, 'bold 14.5px', page === 0 ? '#FFFFFF' : UI.inkSub, 'transparent', 0, 'center');

        input.registerHit('room_page_1', sx + 122, py + 4, 114, 34, () => input.onSetRoomPage(1));
        if (page === 1) drawRoundedBox(g, sx + 122, py + 4, 114, 34, 12, UI.activePill);
        VfxDraw.drawText(g, '第 2 页', sx + 179, py + 12, 'bold 14.5px', page === 1 ? '#FFFFFF' : UI.inkSub, 'transparent', 0, 'center');
    }

    /** Clean Compact Pause Modal (3 unified toggles + 1 dominant emerald CTA + calm 3-pill footer row). */
    private _drawPauseModal(g: Laya.Graphics, input: TidyRenderInput): void {
        const mw = 486;
        const mh = 398;
        const mx = (DESIGN_W - mw) * 0.5;
        const my = (DESIGN_H - mh) * 0.5;

        drawParchmentModal(g, mx, my, mw, mh);
        VfxDraw.drawText(g, '暂停', DESIGN_W * 0.5, my + 28, 'bold 28px', UI.ink, 'transparent', 0, 'center');
        drawDividerOrnament(g, DESIGN_W * 0.5, my + 74, 148, UI.paperBorder);

        const bw = 406;
        const bx = (DESIGN_W - bw) * 0.5;

        // 3 Clean Unified Settings Toggle Tiles (音效 / 音乐 / 震动 — crisp vector icons!)
        const toggleW = (bw - 24) / 3;
        const toggleY = my + 98;
        const toggles: Array<{ id: string; kind: 'sfx' | 'bgm' | 'vib'; label: string; on: boolean; onClick: () => void }> = [
            { id: 'btn_pause_mute', kind: 'sfx', label: '音效', on: !input.model.profile.muted, onClick: input.onToggleMute },
            { id: 'btn_pause_bgm', kind: 'bgm', label: '音乐', on: input.model.profile.bgmEnabled, onClick: input.onToggleBgm },
            { id: 'btn_pause_haptics', kind: 'vib', label: '震动', on: input.model.profile.hapticsEnabled, onClick: input.onToggleHaptics },
        ];
        for (let i = 0; i < toggles.length; i++) {
            const tg = toggles[i];
            const tx = bx + i * (toggleW + 12);
            const pressed = input.pressedId === tg.id;
            const py = toggleY + (pressed ? 2 : 0);
            input.registerHit(tg.id, tx, toggleY, toggleW, 68, tg.onClick);
            drawRoundedBox(
                g,
                tx,
                py,
                toggleW,
                68,
                16,
                tg.on ? '#FFFFFF' : UI.paperInset,
                tg.on ? UI.emeraldTop : UI.cardBorder,
                tg.on ? 2.2 : 1.5
            );
            const icx = tx + toggleW * 0.5;
            const icy = py + 23;
            const icol = tg.on ? UI.emeraldTop : '#B6A898';
            if (tg.kind === 'sfx') {
                // Crisp minimalist speaker + sound waves
                g.drawPoly(icx - 8, icy, [-5, -4, -1, -4, 4, -9, 4, 9, -1, 4, -5, 4], icol);
                if (tg.on) {
                    g.drawLine(icx + 2, icy - 4, icx + 5, icy, icol, 2);
                    g.drawLine(icx + 5, icy, icx + 2, icy + 4, icol, 2);
                    g.drawLine(icx + 7, icy - 7, icx + 11, icy, icol, 2);
                    g.drawLine(icx + 11, icy, icx + 7, icy + 7, icol, 2);
                } else {
                    g.drawLine(icx + 2, icy - 5, icx + 11, icy + 5, '#B6A898', 2.2);
                    g.drawLine(icx + 11, icy - 5, icx + 2, icy + 5, '#B6A898', 2.2);
                }
            } else if (tg.kind === 'bgm') {
                // Crisp beamed eighth music note
                g.drawLine(icx - 5, icy + 6, icx - 5, icy - 8, icol, 2.3);
                g.drawLine(icx + 6, icy + 4, icx + 6, icy - 10, icol, 2.3);
                g.drawLine(icx - 5, icy - 8, icx + 6, icy - 10, icol, 2.8);
                g.drawCircle(icx - 8, icy + 6, 3.6, icol);
                g.drawCircle(icx + 3, icy + 4, 3.6, icol);
                if (!tg.on) g.drawLine(icx - 10, icy - 8, icx + 10, icy + 8, '#9A8B7A', 2.2);
            } else {
                // Minimalist vibrating phone emblem
                drawRoundedBox(g, icx - 5.5, icy - 9, 11, 18, 3, undefined, icol, 2.1);
                g.drawCircle(icx, icy + 5.2, 1.4, icol);
                if (tg.on) {
                    g.drawLine(icx - 10, icy - 5, icx - 12, icy, icol, 1.8);
                    g.drawLine(icx - 12, icy, icx - 10, icy + 5, icol, 1.8);
                    g.drawLine(icx + 10, icy - 5, icx + 12, icy, icol, 1.8);
                    g.drawLine(icx + 12, icy, icx + 10, icy + 5, icol, 1.8);
                } else {
                    g.drawLine(icx - 10, icy - 8, icx + 10, icy + 8, '#9A8B7A', 2.2);
                }
            }
            VfxDraw.drawText(
                g,
                tg.label,
                tx + toggleW * 0.5,
                py + 40,
                'bold 15.5px',
                tg.on ? UI.ink : UI.inkMuted,
                'transparent',
                0,
                'center'
            );
        }

        // 1 Dominant Emerald Primary CTA
        input.registerHit('btn_resume', bx, my + 190, bw, 74, input.onTogglePause);
        this._drawJuicyButton(g, bx, my + 190, bw, 74, '继续游戏', UI.emeraldTop, UI.emeraldLip, input.pressedId === 'btn_resume', 24, false, input.time);

        // Calm 3-Button Secondary Row (重玩 | 道具 | 主页)
        const footY = my + 292;
        const footW = (bw - 24) / 3;
        input.registerHit('btn_pause_restart', bx, footY, footW, 56, input.onRestartLevel);
        drawGhostButton(g, bx, footY, footW, 56, '重玩', input.pressedId === 'btn_pause_restart', 16.5);

        input.registerHit('btn_pause_loadout', bx + footW + 12, footY, footW, 56, () => {
            input.onSetRoomTab('loadout');
            input.onOpenModal('room');
        });
        drawGhostButton(g, bx + footW + 12, footY, footW, 56, '道具', input.pressedId === 'btn_pause_loadout', 16.5);

        input.registerHit('btn_pause_home', bx + (footW + 12) * 2, footY, footW, 56, input.onReturnTitle);
        drawGhostButton(g, bx + (footW + 12) * 2, footY, footW, 56, '主页', input.pressedId === 'btn_pause_home', 16.5);
    }

    /** Crisp Focused Clutch Revive Modal (2 clean reward chips + 1 dominant gold CTA + calm cancel). */
    private _drawClutchReviveModal(g: Laya.Graphics, input: TidyRenderInput): void {
        const { model, registerHit } = input;
        const isHoldFull = model.failReason === 'hold_full';
        const mw = 520;
        const mh = 382;
        const mx = (DESIGN_W - mw) * 0.5;
        const my = (DESIGN_H - mh) * 0.5;

        drawParchmentModal(g, mx, my, mw, mh);
        // Subtle crimson top accent bar signaling urgency cleanly
        drawRoundedBox(g, DESIGN_W * 0.5 - 56, my + 16, 112, 6, 3, '#DC2626');

        const topTitle = isHoldFull ? '暂存槽已满' : `仅剩 ${model.getRemainingCount()} 件`;
        VfxDraw.drawText(g, topTitle, DESIGN_W * 0.5, my + 36, 'bold 30px', UI.ink, 'transparent', 0, 'center');
        drawDividerOrnament(g, DESIGN_W * 0.5, my + 82, 160, UI.paperBorder);

        // 2 Crisp Reward Chips Side-by-Side
        const chipW = 204;
        const chipY = my + 104;
        const c1x = DESIGN_W * 0.5 - chipW - 10;
        const c2x = DESIGN_W * 0.5 + 10;
        drawRoundedBox(g, c1x, chipY, chipW, 68, 18, UI.paperTint, UI.cardBorder, 1.6);
        VfxDraw.drawText(g, isHoldFull ? '清空暂存槽' : '+15 秒', c1x + chipW * 0.5, chipY + 22, 'bold 20px', '#92400E', 'transparent', 0, 'center');

        drawRoundedBox(g, c2x, chipY, chipW, 68, 18, UI.paperTint, UI.cardBorder, 1.6);
        VfxDraw.drawText(g, isHoldFull ? '+10 秒' : '破除封锁', c2x + chipW * 0.5, chipY + 22, 'bold 20px', '#92400E', 'transparent', 0, 'center');

        const bw = 428;
        const bx = (DESIGN_W - bw) * 0.5;
        registerHit('btn_revive_ad', bx, my + 200, bw, 76, input.onWatchReviveAd);
        this._drawJuicyButton(
            g,
            bx,
            my + 200,
            bw,
            76,
            isHoldFull ? '一键清槽复活' : '加时破障复活',
            UI.goldTop,
            UI.goldLip,
            input.pressedId === 'btn_revive_ad',
            23,
            true,
            input.time
        );

        registerHit('btn_revive_decline', bx + 74, my + 298, bw - 148, 52, input.onDeclineRevive);
        drawGhostButton(g, bx + 74, my + 298, bw - 148, 52, '放弃重来', input.pressedId === 'btn_revive_decline', 16.5);
    }

    /** Airy Celebratory Victory Modal (Rosette/Stars + 3 Clean Metric Chips + 1 Dominant Emerald CTA + Calm Footer). */
    private _drawVictoryModal(g: Laya.Graphics, input: TidyRenderInput): void {
        const { model, victoryRevealSec, registerHit } = input;
        const mw = 540;
        const mh = 540;
        const mx = (DESIGN_W - mw) * 0.5;
        const my = (DESIGN_H - mh) * 0.5;

        drawParchmentModal(g, mx, my, mw, mh);

        const titleLbl = model.mode === 'daily' ? '每日挑战 通关' : `第 ${model.level} 关 通关`;
        VfxDraw.drawText(g, titleLbl, DESIGN_W * 0.5, my + 28, 'bold 28px', UI.ink, 'transparent', 0, 'center');
        drawDividerOrnament(g, DESIGN_W * 0.5, my + 72, 168, UI.paperBorder);

        // Celebratory Animated 3-Star Pop Ribbon (+ Golden Sparkle Crest on 3★ + Win-Streak Pill!)
        const starY = my + 138;
        for (let s = 0; s < 3; s++) {
            const sx = DESIGN_W * 0.5 + (s - 1) * 102;
            const sy = starY + (s === 1 ? -14 : 6);
            const starDelay = 0.14 + s * 0.18;
            const lit = s < model.lastStars && victoryRevealSec >= starDelay;
            const dtStar = Math.max(0, victoryRevealSec - starDelay);
            const pop = lit ? 1 + Math.max(0, 1 - dtStar * 4.5) * 0.36 : 0.88;
            const baseR = s === 1 ? 42 : 34;
            this._drawStar(g, sx, sy, baseR * pop, lit ? '#FACC15' : '#EFE3D1', lit ? '#92400E' : '#C8B49B');
            if (lit) {
                const spTw = 0.5 + 0.5 * Math.sin(input.time * 6 + s * 1.9);
                const spR = 5.5 + spTw * 3.5;
                VfxDraw.withAlpha(g, 0.55 + spTw * 0.45, () => {
                    g.drawPoly(
                        sx + baseR * 0.72,
                        sy - baseR * 0.62,
                        [0, -spR, spR * 0.32, -spR * 0.32, spR, 0, spR * 0.32, spR * 0.32, 0, spR, -spR * 0.32, spR * 0.32, -spR, 0, -spR * 0.32, -spR * 0.32],
                        '#FFFBEB',
                        '#F59E0B',
                        1
                    );
                });
            }
        }
        if (model.mode === 'campaign' && model.profile.winStreak >= 2) {
            const pillW = 112;
            drawChromePill(g, DESIGN_W * 0.5 - pillW * 0.5, my + 178, pillW, 24, 12, '#FFF1F2', UI.coralTop, 1.5);
            VfxDraw.drawText(g, `★ ${model.profile.winStreak} 连胜`, DESIGN_W * 0.5, my + 182.5, 'bold 12.5px', '#E11D48', 'transparent', 0, 'center');
        }

        // Single Clean 3-Metric Row with Smooth 0.52s Ease-Out Count-Up (得分 | 连击 | 金币)
        const countT = Math.min(1, Math.max(0, victoryRevealSec / 0.52));
        const countEase = 1 - Math.pow(1 - countT, 3);
        const animScore = Math.round(model.score * countEase);
        const animCoins = Math.round(model.lastCoinsEarned * countEase);
        const statY = my + 214;
        const statW = 146;
        const statGap = 14;
        const statX0 = DESIGN_W * 0.5 - (statW * 3 + statGap * 2) * 0.5;
        const dailyRank =
            model.mode === 'daily'
                ? computeDailyPercentile(model.score, model.timeLeftSec / Math.max(1, model.maxTimeSec))
                : null;
        const metrics: Array<{ label: string; value: string; valColor: string }> = [
            { label: dailyRank ? `评级 ${dailyRank.grade}` : '得分', value: `${animScore}`, valColor: UI.ink },
            { label: '连击', value: `×${model.maxComboRun}`, valColor: UI.ink },
            {
                label: model.doubleClaimedThisLevel ? '已翻倍' : '金币',
                value: `+${animCoins}`,
                valColor: '#B45309',
            },
        ];
        for (let i = 0; i < metrics.length; i++) {
            const m = metrics[i];
            const sx = statX0 + i * (statW + statGap);
            drawRoundedBox(g, sx, statY, statW, 84, 18, UI.paperTint, UI.cardBorder, 1.5);
            VfxDraw.drawText(g, m.label, sx + statW * 0.5, statY + 14, 'bold 13.5px', UI.inkSub, 'transparent', 0, 'center');
            VfxDraw.drawText(g, m.value, sx + statW * 0.5, statY + 42, 'bold 24px', m.valColor, 'transparent', 0, 'center');
        }

        // 1 Dominant Primary CTA (下一关)
        const bw = 446;
        const bx = (DESIGN_W - bw) * 0.5;
        const nextY = my + 324;
        registerHit('btn_next_level', bx, nextY, bw, 76, model.mode === 'daily' ? input.onReturnTitle : input.onNextLevel);
        const upBp = model.mode === 'daily' ? null : computeLevelBlueprint(model.level + 1, 'campaign');
        const nextBtnTop =
            upBp?.difficultyTier === 'elite'
                ? UI.coralTop
                : upBp?.difficultyTier === 'hard'
                  ? UI.amberTop
                  : upBp?.isFiesta
                    ? UI.goldTop
                    : UI.emeraldTop;
        const nextBtnLip =
            upBp?.difficultyTier === 'elite'
                ? UI.coralLip
                : upBp?.difficultyTier === 'hard'
                  ? UI.amberLip
                  : upBp?.isFiesta
                    ? UI.goldLip
                    : UI.emeraldLip;
        const nextBtnLabel = model.mode === 'daily' ? '返回主页' : `下一关 · 第 ${model.level + 1} 关`;
        this._drawJuicyButton(
            g,
            bx,
            nextY,
            bw,
            76,
            nextBtnLabel,
            nextBtnTop,
            nextBtnLip,
            input.pressedId === 'btn_next_level',
            24,
            false,
            input.time
        );

        // Calm Secondary Footer Row (双倍金币 + 小窝)
        const footY = my + 424;
        if (!model.doubleClaimedThisLevel) {
            const doubleW = 264;
            registerHit('btn_double_coins', bx, footY, doubleW, 56, input.onClaimDoubleCoins);
            drawGhostButton(g, bx, footY, doubleW, 56, `双倍金币 +${model.lastCoinsEarned}`, input.pressedId === 'btn_double_coins', 16, {
                accentFill: '#FDF4E1',
                accentBorder: UI.chromeGold,
                accentInk: '#8A5618',
                withPlayIcon: true,
            });

            const roomW = bw - doubleW - 14;
            registerHit('btn_win_room', bx + doubleW + 14, footY, roomW, 56, () => {
                input.onReturnTitle();
                input.onOpenModal('room');
            });
            drawGhostButton(g, bx + doubleW + 14, footY, roomW, 56, '小窝 →', input.pressedId === 'btn_win_room', 16);
        } else {
            registerHit('btn_win_room', bx + 80, footY, bw - 160, 56, () => {
                input.onReturnTitle();
                input.onOpenModal('room');
            });
            drawGhostButton(g, bx + 80, footY, bw - 160, 56, '前往小窝 →', input.pressedId === 'btn_win_room', 16.5);
        }
    }

    /** Crisp Focused Fail Modal (Clean progress bar + 1 short cue + 1 dominant Emerald CTA + calm 2-button footer). */
    private _drawFailModal(g: Laya.Graphics, input: TidyRenderInput): void {
        const { model, registerHit } = input;
        const mw = 516;
        const mh = 420;
        const mx = (DESIGN_W - mw) * 0.5;
        const my = (DESIGN_H - mh) * 0.5;

        drawParchmentModal(g, mx, my, mw, mh);
        drawRoundedBox(g, DESIGN_W * 0.5 - 56, my + 16, 112, 6, 3, '#DC2626');

        const failTitle = model.failReason === 'hold_full' ? '暂存槽已满' : '时间到';
        VfxDraw.drawText(g, failTitle, DESIGN_W * 0.5, my + 36, 'bold 30px', UI.ink, 'transparent', 0, 'center');
        drawDividerOrnament(g, DESIGN_W * 0.5, my + 82, 160, UI.paperBorder);

        // Clean Progress Readout + Bar
        const pct = Math.round(model.getCompletionRatio() * 100);
        const rem = model.getRemainingCount();
        VfxDraw.drawText(g, `已整理 ${pct}%  ·  剩 ${rem} 件`, DESIGN_W * 0.5, my + 104, 'bold 19px', UI.ink, 'transparent', 0, 'center');

        const pbW = mw - 96;
        const pbX = mx + 48;
        const pbY = my + 140;
        drawRoundedBox(g, pbX, pbY, pbW, 18, 9, UI.paperInset, UI.cardBorder, 1.4);
        if (pct > 0) {
            const fillW = Math.max(18, (pbW - 4) * (pct / 100));
            drawRoundedBox(g, pbX + 2, pbY + 2, fillW, 14, 7, pct >= 80 ? UI.emeraldTop : UI.goldTop);
        }

        // Single Short Context Cue
        const nextFails = model.profile.lastFailedLevel === model.level ? (model.profile.consecutiveFailsOnLevel ?? 0) : 0;
        const cueLine =
            model.mode === 'campaign'
                ? nextFails >= 2
                    ? '下局护航：+6s 与 +15% 蓄力'
                    : '下局护航：+3s 与关键件上浮'
                : `得分 ${model.score}  ·  最高连击 ×${model.maxComboRun}`;
        VfxDraw.drawText(g, cueLine, DESIGN_W * 0.5, my + 178, 'bold 14.5px', '#047857', 'transparent', 0, 'center');

        // 1 Dominant Emerald Retry CTA
        const bw = 420;
        const bx = (DESIGN_W - bw) * 0.5;
        registerHit('btn_fail_retry', bx, my + 224, bw, 76, input.onRestartLevel);
        this._drawJuicyButton(g, bx, my + 224, bw, 76, '再来一局', UI.emeraldTop, UI.emeraldLip, input.pressedId === 'btn_fail_retry', 24, false, input.time);

        // Calm 2-Button Footer Row (换道具 | 主界面)
        const footY = my + 322;
        const halfW = (bw - 14) * 0.5;
        registerHit('btn_fail_loadout', bx, footY, halfW, 56, () => {
            input.onSetRoomTab('loadout');
            input.onOpenModal('room');
        });
        drawGhostButton(g, bx, footY, halfW, 56, '更换道具', input.pressedId === 'btn_fail_loadout', 16.5);

        registerHit('btn_fail_home', bx + halfW + 14, footY, halfW, 56, input.onReturnTitle);
        drawGhostButton(g, bx + halfW + 14, footY, halfW, 56, '返回主页', input.pressedId === 'btn_fail_home', 16.5);
    }

    private _drawStar(g: Laya.Graphics, cx: number, cy: number, r: number, fill: string, stroke: string): void {
        const pts: number[] = [];
        for (let i = 0; i < 10; i++) {
            const a = (i * Math.PI) / 5 - Math.PI * 0.5;
            const rad = i % 2 === 0 ? r : r * 0.45;
            pts.push(Math.cos(a) * rad, Math.sin(a) * rad);
        }
        g.drawPoly(cx, cy, pts, fill, stroke, 2.4);
    }

    /** Commercial Sculpted Primary CTA Button (tactile press squash-stretch + animated diagonal specular sheen!). */
    private _drawJuicyButton(
        g: Laya.Graphics,
        x: number,
        y: number,
        w: number,
        h: number,
        label: string,
        fillHex: string,
        lipHex: string,
        pressed: boolean,
        fontSize: number,
        withPlayBadge = false,
        sheenTime = -1
    ): void {
        const cx = x + w * 0.5;
        const cy = y + h * 0.5;
        const r = Math.min(22, h * 0.34);

        g.save();
        g.translate(cx, cy + (pressed ? 2.5 : 0));
        if (pressed) g.scale(0.972, 0.945);
        const lx = -w * 0.5;
        const ly = -h * 0.5;

        // Grounded warm drop shadow + 3D bottom lip
        VfxDraw.withAlpha(g, 0.20, () => {
            drawRoundedBox(g, lx, ly + 7, w, h - 2, r, '#5C3718');
        });
        drawRoundedBox(g, lx, ly + 4, w, h - 4, r, lipHex);
        // Sculpted main cap
        drawRoundedBox(g, lx, ly, w, h - 5, r, fillHex, lipHex, 1.4);
        // Subtle top specular highlight capsule
        VfxDraw.withAlpha(g, 0.24, () => {
            drawRoundedBox(g, lx + 12, ly + 4, w - 24, Math.max(10, (h - 5) * 0.28), r * 0.5, '#FFFFFF');
        });

        // Subtle periodic diagonal sheen sweep across dominant CTAs (every 3.4s)
        if (sheenTime >= 0) {
            const cycle = (sheenTime % 3.4) / 0.72;
            if (cycle >= 0 && cycle <= 1) {
                const sx = lx + 16 + (w - 64) * cycle;
                const shAlpha = Math.sin(cycle * Math.PI) * 0.28;
                VfxDraw.withAlpha(g, shAlpha, () => {
                    g.drawPoly(sx, ly + 4, [0, 0, 26, 0, 12, h - 13, -14, h - 13], '#FFFFFF');
                });
            }
        }

        const textY = ly + (h - 5 - fontSize) * 0.5 - 2;
        if (withPlayBadge) {
            const bx = lx + 36;
            const by = ly + (h - 5) * 0.5;
            g.drawCircle(bx, by, 14, 'rgba(255,255,255,0.26)');
            g.drawPoly(bx + 1.5, by, [-4.5, -6, 7, 0, -4.5, 6], '#FFFFFF');
            VfxDraw.drawText(g, label, 12, textY, `bold ${fontSize}px`, '#FFFFFF', lipHex, 1.4, 'center');
        } else {
            VfxDraw.drawText(g, label, 0, textY, `bold ${fontSize}px`, '#FFFFFF', lipHex, 1.4, 'center');
        }
        g.restore();
    }

    public dispose(): void {
        this._art.dispose();
    }
}
