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
    BOARD_FORMATION_MAP,
    CATEGORIES,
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
        const themeId = model.getActiveThemeId();
        const themeSpec = ROOM_THEME_MAP[themeId];

        // 1. Studio AI Room Desk Background (single crisp drawTexture call!)
        const deskTex = this._art.getDeskTexture(themeId);
        if (deskTex) {
            g.drawTexture(deskTex, 0, LAYOUT.playTop - 4, DESIGN_W, LAYOUT.playBottom - LAYOUT.playTop + 8);
        } else {
            g.drawRect(0, 0, DESIGN_W, DESIGN_H, themeSpec.woodBase);
        }

        // Subtle cozy recessed playmat bevel frame
        VfxDraw.withAlpha(g, 0.22, () => {
            drawRoundedBox(
                g,
                LAYOUT.deskLeft - 4,
                LAYOUT.deskTop - 4,
                DESIGN_W - (LAYOUT.deskLeft - 4) * 2,
                LAYOUT.deskBottom - LAYOUT.deskTop + 8,
                22,
                undefined,
                '#3C2210',
                3.5
            );
        });

        // 2. Room-Specific Ambient Atmosphere (Sakura petals / Attic stars / Sunlit dust!) + Cozy Desk Companion
        this._drawAmbientAtmosphere(g, themeSpec.ambientMood, time);
        this._drawDeskCompanion(g, model.profile.equippedCompanion, time, model.companionHappyTimer, model.companionEmote);

        // 3. Top 2 Rotating Active Order Boxes + Right Upcoming Queue Preview Card
        this._drawTopOrderBoxes(g, model, time);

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
            const isHovered = !it.occluded && it.id === model.hoveredItemId && model.phase === 'play' && !model.isFeverActive();
            this._drawItem(g, it, false, model.xrayTimerSec > 0, time, isHovered, !model.isFeverActive() && it.occluded);
        }

        // 6. Clothespins on top of hanging socks
        this._drawClotheslinePins(g, model);

        // 6b. Dedicated Top Tactile Overlays Pass (Masking Tape, Frost Crystals, Tray cues & X-Ray Tags!)
        this._drawItemOverlaysPass(g, model, time);

        // 6c. Golden Lucky Piggy Event Patrol (cruising playfully across desk!)
        if (model.goldenPiggy.active && !model.goldenPiggy.caught && model.phase === 'play') {
            this._drawGoldenPiggy(g, model, time);
        }

        // 6d. Bottom 6-Slot Hold Bar (暂存槽 — drawn beneath flying items so arcs glide cleanly in/out!)
        this._drawHoldBar(g, model, time);

        // 7. Parabolic Flying Items zooming into Top Boxes or Hold Bar
        for (let i = 0; i < model.flyingItems.length; i++) {
            const f = model.flyingItems[i];
            this._drawItem(g, f.item, f.popTriggered, false, time, false, false);
        }

        // 8. Flying Curling Tape Rip VFX
        this._drawTapeRips(g, input.tapeRips);

        // 9. Level 1 Tap Onboarding Prompt (clean pill + arrow, zero ring/halo VFX!)
        if (
            model.phase === 'play' &&
            model.level === 1 &&
            !model.profile.tutorialDone &&
            !model.isFeverActive()
        ) {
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

        // 13. Fever Vacuum Vortex Nozzle & Golden Aura OR Time-Freeze Frost Edge Aura
        if (model.isFeverActive()) {
            this._drawFeverAtmosphere(g, model, time);
        } else if (model.isFreezeActive()) {
            this._drawFreezeAtmosphere(g, model, time);
        }

        // 14. Particles, Floating Score Popups, Combo Tier Escalation & Level Intro Ribbon
        this._drawParticlesAndFloats(g, input.particles, input.floatTexts);
        this._drawComboBanner(g, input.comboBanner);
        if (model.phase === 'play' && model.levelIntroTimer > 0 && input.activeModal === 'none') {
            this._drawLevelIntroBanner(g, model);
        }

        // 15. Top HUD Bar & Bottom One-Handed Prop Dock
        this._drawTopHud(g, input, themeSpec.hudBg);
        this._drawBottomPropDock(g, input, themeSpec.hudBg);

        // 16. Subtle Non-Blocking Toast Banner
        if (input.toastTimer > 0 && input.toastText) {
            const a = Math.min(1, input.toastTimer * 2.5);
            VfxDraw.withAlpha(g, a, () => {
                const tw = 420;
                const tx = (DESIGN_W - tw) * 0.5;
                const ty = LAYOUT.deskTop + 14;
                drawRoundedBox(g, tx, ty, tw, 44, 22, 'rgba(43,27,18,0.92)', '#FACC15', 2);
                VfxDraw.drawText(g, input.toastText, DESIGN_W * 0.5, ty + 11, 'bold 17px', '#FEF08A', 'transparent', 0, 'center');
            });
        }

        // 17. Phase Overlays & Meta Modals
        if (input.activeModal === 'codex') {
            this._drawCodexModal(g, input);
        } else if (input.activeModal === 'room') {
            this._drawRoomModal(g, input);
        } else if (input.activeModal === 'quests') {
            this._drawQuestsModal(g, input);
        } else if (model.phase === 'title') {
            this._drawTitleOverlay(g, input);
        } else if (model.phase === 'paused') {
            this._drawPauseModal(g, input);
        } else if (model.phase === 'revive') {
            this._drawClutchReviveModal(g, input);
        } else if (model.phase === 'victory') {
            this._drawVictoryModal(g, input);
        } else if (model.phase === 'fail') {
            this._drawFailModal(g, input);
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
        happyEmote: '♥' | '★' | '♪'
    ): void {
        if (compId === 'none') return;
        const cx = DESIGN_W - 68;
        const cy = LAYOUT.deskBottom - 54;
        const happy = happyTimer > 0;
        const breathe = happy ? 1 + Math.sin(time * 16) * 0.07 : 1 + Math.sin(time * 2.4) * 0.032;
        const hopY = happy ? -Math.abs(Math.sin(time * 12)) * 10 : 0;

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
        const pillW = 220;
        const pillH = 30;
        const px = Math.max(LAYOUT.deskLeft + pillW * 0.5 + 8, Math.min(LAYOUT.deskRight - pillW * 0.5 - 8, anchor.x));
        const py = Math.max(LAYOUT.deskTop + 12, anchor.y - anchor.radius - 46 + bob);

        drawRoundedBox(g, px - pillW * 0.5, py, pillW, pillH, 15, 'rgba(43,27,18,0.92)', '#FACC15', 2.2);
        VfxDraw.drawText(g, '点关键件，整串直飞箱子!', px, py + 7, 'bold 13.5px', '#FEF08A', 'transparent', 0, 'center');
        const arrowX = Math.max(px - pillW * 0.35, Math.min(px + pillW * 0.35, anchor.x));
        g.drawPoly(arrowX, py + pillH + 1, [-7, 0, 7, 0, 0, 10], '#FACC15', INK, 1.6);
    }

    /** Top 2 Active Rotating Order Boxes + Right Upcoming Queue Preview Card (v8.0 Strategic Core). */
    private _drawTopOrderBoxes(g: Laya.Graphics, model: ChainTidyModel, time: number): void {
        for (let s = 0; s < 2; s++) {
            const slotIdx = s as 0 | 1;
            const rect = model.getActiveBoxRect(slotIdx);
            const box = model.activeBoxes[slotIdx];
            if (box) {
                this._drawActiveOrderBox(g, box, rect, time, model.phase === 'play' && model.rushOrderActive);
            } else {
                // Completed slot tidy shelf state
                VfxDraw.withAlpha(g, 0.32, () => {
                    drawRoundedBox(g, rect.x + 2, rect.y + 4, rect.w - 4, rect.h - 6, 20, '#24140A', '#8D6949', 2);
                });
                drawRoundedBox(g, rect.centerX - 58, rect.centerY - 16, 116, 32, 16, '#15803D', '#FEF08A', 2);
                VfxDraw.drawText(g, '✓ 已全装箱', rect.centerX, rect.centerY - 8, 'bold 14.5px', '#FEF08A', 'transparent', 0, 'center');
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
        const sc = (0.86 + 0.14 * slideEase) * (1 + box.bounce * 0.16);
        const slideOffsetY = (1 - slideEase) * -18;

        g.save();
        g.translate(rect.centerX, rect.centerY + slideOffsetY);
        g.scale(sc, sc);
        const lx = -rect.w * 0.5;
        const ly = -rect.h * 0.5;
        const done = box.landedCount >= box.capacity;

        // Recessed shelf tray pad behind active box
        VfxDraw.withAlpha(g, 0.26, () => {
            drawRoundedBox(g, lx + 2, ly + 4, rect.w - 4, rect.h - 4, 20, '#24140A');
        });

        const binTex = this._art.getBinTexture(box.category);
        if (binTex) {
            const sh = this._art.getSoftShadowTexture();
            if (sh) g.drawTexture(sh, -98, -38, 196, 102);
            g.drawTexture(binTex, -104, -78, 208, 134);

            // Live peek-stack preview inside basket cavity
            const rec = box.recentItems;
            const peekSlots: readonly [number, number][] = [
                [-34, -34],
                [22, -36],
                [-6, -26],
                [32, -24],
            ];
            for (let i = 0; i < rec.length; i++) {
                const itTex = this._art.getItemTexture(rec[i].type, rec[i].colorPrimary);
                if (!itTex) continue;
                const [px, py] = peekSlots[i % peekSlots.length];
                g.drawTexture(itTex, px - 22, py - 22, 44, 44);
            }

            // Crisp Bottom Label + Segmented Slot Pips Strip
            const barY = ly + rect.h - 36;
            const barBg = done ? '#15803D' : 'rgba(38,22,12,0.92)';
            const barStroke = done ? '#FEF08A' : spec.primaryHex;
            drawRoundedBox(g, lx + 4, barY, rect.w - 8, 34, 15, barBg, barStroke, 2.4);

            VfxDraw.drawText(g, `${spec.shortZh}箱`, lx + 46, barY + 4, 'bold 17.5px', '#FFFFFF', INK, 2, 'center');

            // Segmented fill pips showing exact slots filled vs remaining!
            const cap = Math.max(1, box.capacity);
            const pipAreaX = lx + 86;
            const pipAreaW = rect.w - 148;
            const pipGap = 4;
            const pipW = Math.max(8, (pipAreaW - pipGap * (cap - 1)) / cap);
            for (let p = 0; p < cap; p++) {
                const filled = p < box.landedCount;
                const px = pipAreaX + p * (pipW + pipGap);
                drawRoundedBox(
                    g,
                    px,
                    barY + 11,
                    pipW,
                    12,
                    5,
                    filled ? spec.accentHex : 'rgba(255,248,235,0.16)',
                    filled ? '#FFFBEB' : spec.primaryHex,
                    1.2
                );
            }

            // Right numeric count badge
            const badgeText = done ? '✓满' : `${box.landedCount}/${box.capacity}`;
            drawRoundedBox(
                g,
                lx + rect.w - 58,
                barY + 5,
                48,
                24,
                11,
                done ? '#FACC15' : 'rgba(255,248,235,0.16)',
                done ? INK : spec.accentHex,
                1.4
            );
            VfxDraw.drawText(
                g,
                badgeText,
                lx + rect.w - 34,
                barY + 9,
                'bold 13px',
                done ? INK : '#FFFBEB',
                'transparent',
                0,
                'center'
            );
        } else {
            drawRoundedBox(g, lx, ly, rect.w, rect.h, 18, spec.primaryHex, INK, 3.5);
            drawRoundedBox(g, lx + 9, ly + 10, rect.w - 18, rect.h - 46, 13, spec.lightHex, spec.darkHex, 2);
            this._drawCategoryIcon(g, box.category, 0, ly + 47, 24, spec.darkHex, spec.primaryHex);
            VfxDraw.drawText(g, `${spec.shortZh}箱 ${box.landedCount}/${box.capacity}`, 0, ly + rect.h - 29, 'bold 18px', '#FFFFFF', INK, 2, 'center');
        }

        // Priority Rush Order Crown Badge
        if (box.isRushOrder && rushActive && !done) {
            const bob = Math.sin(time * 7.5) * 2.5;
            drawRoundedBox(g, -54, ly - 12 + bob, 108, 24, 12, '#DC2626', '#FEF08A', 2.2);
            VfxDraw.drawText(g, '急单 +5s!', 0, ly - 8 + bob, 'bold 12.5px', '#FEF08A', INK, 1.5, 'center');
        }

        g.restore();
    }

    /** Right-Side Upcoming Box Preview & Remaining Queue Counter Card. */
    private _drawUpcomingQueueCard(g: Laya.Graphics, model: ChainTidyModel): void {
        const rect = model.getQueueBoxRect();
        const nextBox = model.getNextQueuedBox();
        const qCount = model.boxQueue.length;

        drawRoundedBox(g, rect.x, rect.y + 4, rect.w, rect.h - 4, 20, 'rgba(24,14,8,0.45)');
        const borderCol = nextBox ? CATEGORY_MAP[nextBox.category].primaryHex : '#34D399';
        drawRoundedBox(g, rect.x, rect.y + 2, rect.w, rect.h - 6, 18, 'rgba(42,25,15,0.92)', borderCol, 2.4);

        // Top mini header strip
        VfxDraw.drawText(g, '下一箱', rect.x + 14, rect.y + 11, 'bold 13px', '#E7C89C', 'transparent', 0, 'left');
        const qPillBg = qCount > 0 ? '#5C3B24' : '#065F46';
        drawRoundedBox(g, rect.x + rect.w - 72, rect.y + 8, 62, 22, 11, qPillBg, qCount > 0 ? '#D4A373' : '#34D399', 1.4);
        VfxDraw.drawText(g, qCount > 0 ? `余 ${qCount} 箱` : '已清空', rect.x + rect.w - 41, rect.y + 12, 'bold 11.5px', '#FEF3C7', 'transparent', 0, 'center');

        if (nextBox) {
            const spec = CATEGORY_MAP[nextBox.category];
            const binTex = this._art.getBinTexture(nextBox.category);
            if (binTex) {
                g.drawTexture(binTex, rect.centerX - 50, rect.y + 30, 100, 70);
            } else {
                this._drawCategoryIcon(g, nextBox.category, rect.centerX, rect.y + 64, 20, spec.darkHex, spec.primaryHex);
            }
            drawRoundedBox(g, rect.x + 12, rect.y + rect.h - 34, rect.w - 24, 24, 12, spec.darkHex, spec.accentHex, 1.6);
            VfxDraw.drawText(g, `${spec.shortZh}箱 · ${nextBox.capacity}件`, rect.centerX, rect.y + rect.h - 29, 'bold 12.5px', '#FFFFFF', 'transparent', 0, 'center');
        } else {
            VfxDraw.drawText(g, '✓', rect.centerX, rect.y + 44, 'bold 34px', '#34D399', INK, 2, 'center');
            VfxDraw.drawText(g, '最后收尾!', rect.centerX, rect.y + rect.h - 34, 'bold 14px', '#A7F3D0', 'transparent', 0, 'center');
        }
    }

    /** Bottom 6-Slot Hold Bar (暂存槽) — creates crisp slot tension without any circular ring/halo VFX! */
    private _drawHoldBar(g: Laya.Graphics, model: ChainTidyModel, time: number): void {
        const barX = LAYOUT.holdBarPadX;
        const barY = LAYOUT.holdBarY;
        const barW = DESIGN_W - LAYOUT.holdBarPadX * 2;
        const barH = LAYOUT.holdBarH;
        const count = model.holdSlots.length;
        const max = model.holdMaxSlots;
        const isFull = count >= max;
        const isDanger = !model.isFeverActive() && count >= max - 1;
        const isCaution = !model.isFeverActive() && count === max - 2;

        const dangerBlink = isDanger && Math.sin(time * 12) > 0;
        const frameBg = isDanger ? '#3F1414' : '#2A190F';
        const frameBorder = isDanger
            ? dangerBlink
                ? '#FCA5A5'
                : '#EF4444'
            : isCaution
              ? '#F59E0B'
              : '#B48354';

        drawRoundedBox(g, barX, barY + 3, barW, barH, 20, 'rgba(18,10,5,0.45)');
        drawRoundedBox(g, barX, barY, barW, barH, 20, frameBg, frameBorder, isDanger ? 3.4 : 2.4);

        for (let i = 0; i < max; i++) {
            const sRect = model.getHoldSlotRect(i);
            const slot = model.holdSlots[i];
            const isLastEmptyDanger = isDanger && !isFull && i === max - 1;

            if (slot && slot.arrived) {
                const spec = CATEGORY_MAP[slot.category];
                const popSc = 1 + slot.popAnim * 0.35;
                drawRoundedBox(g, sRect.x, sRect.y, sRect.w, sRect.h, 14, '#3E2719', spec.primaryHex, 2.2);
                // Bottom category color indicator strip inside slot
                drawRoundedBox(g, sRect.x + 10, sRect.y + sRect.h - 9, sRect.w - 20, 5, 2.5, spec.accentHex);

                const tex = this._art.getItemTexture(slot.item.type, slot.item.colorPrimary);
                if (tex) {
                    const sz = 58 * popSc;
                    g.drawTexture(tex, sRect.centerX - sz * 0.5, sRect.centerY - sz * 0.5 - 3, sz, sz);
                } else {
                    drawRoundedBox(g, sRect.centerX - 18, sRect.centerY - 18, 36, 36, 10, slot.item.colorPrimary, INK, 2);
                }
            } else {
                drawRoundedBox(
                    g,
                    sRect.x,
                    sRect.y,
                    sRect.w,
                    sRect.h,
                    14,
                    isLastEmptyDanger ? '#4C1616' : '#1C1009',
                    isLastEmptyDanger ? '#EF4444' : '#5E3E26',
                    isLastEmptyDanger ? 2.2 : 1.6
                );
                if (isLastEmptyDanger) {
                    VfxDraw.drawText(g, '危', sRect.centerX, sRect.centerY - 10, 'bold 18px', '#FCA5A5', 'transparent', 0, 'center');
                }
            }
        }

        // Top compact status pill perched neatly on the Hold Bar rim
        const pillText = model.isFeverActive()
            ? '狂热清槽免占格!'
            : isFull
              ? '暂存槽已满!'
              : isDanger
                ? '仅剩 1 格! 小心爆槽!'
                : `暂存槽 ${count}/${max} · 满格失败`;
        const pillW = isDanger || isFull ? 196 : 188;
        const pillX = (DESIGN_W - pillW) * 0.5;
        const pillY = barY - 13;
        const pillBg = model.isFeverActive() ? '#92400E' : isDanger ? '#DC2626' : '#3B2517';
        const pillBorder = model.isFeverActive() ? '#FEF08A' : isDanger ? '#FEF08A' : '#C89B6E';
        drawRoundedBox(g, pillX, pillY, pillW, 22, 11, pillBg, pillBorder, 1.8);
        VfxDraw.drawText(g, pillText, DESIGN_W * 0.5, pillY + 3.5, 'bold 11.5px', isDanger ? '#FFFFFF' : '#FEF3C7', 'transparent', 0, 'center');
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
        isOccluded = false
    ): void {
        const isTray = item.type === 'wooden_tray';
        const drawW = isTray ? item.radius * 3.15 : item.radius * 2.48;
        const drawH = isTray ? item.radius * 2.45 : item.radius * 2.48;
        const liftOff = isLifted ? 20 : isHovered ? 9 : 5;
        const shakeX = item.blockedShake > 0 ? Math.sin(time * 78) * 6.5 * (item.blockedShake / 0.28) : 0;

        const ix = item.x + shakeX;
        const iy = item.y;

        // 1. Soft Feathered Contact Drop-Shadow (flatter when buried underneath!)
        const shadowTex = this._art.getSoftShadowTexture();
        const shW = drawW * item.scale * (isLifted ? 1.12 : isHovered ? 1.0 : 0.94);
        const shH = drawH * item.scale * (isLifted ? 1.02 : isHovered ? 0.92 : 0.86);
        if (shadowTex) {
            VfxDraw.withAlpha(g, isOccluded ? 0.42 : isLifted ? 0.78 : 1.0, () => {
                g.drawTexture(shadowTex, ix + liftOff * 0.48 - shW * 0.5, iy + liftOff * 0.92 - shH * 0.46, shW, shH);
            });
        }

        // 2. Delicate Warm Golden Corner Twinkle Star on Unblocked Chain Anchors (zero circular rings/halos!)
        if (item.isAnchor && !isTray && !isLifted && !isOccluded) {
            const tw = 0.55 + 0.45 * Math.sin(time * 5.2 + item.id * 1.7);
            const sr = 6.5 + tw * 3.5;
            const sx = ix + item.radius * 0.78;
            const sy = iy - item.radius * 0.72;
            VfxDraw.withAlpha(g, 0.45 + tw * 0.5, () => {
                g.drawPoly(sx, sy, [0, -sr, sr * 0.32, -sr * 0.32, sr, 0, sr * 0.32, sr * 0.32, 0, sr, -sr * 0.32, sr * 0.32, -sr, 0, -sr * 0.32, -sr * 0.32], '#FEF08A', '#B45309', 1.2);
            });
        }

        // 3. Studio AI Cutout Sprite Texture (visibly dimmed when occluded underneath higher clutter!)
        const tex = this._art.getItemTexture(item.type, item.colorPrimary);
        const xrayPulse = xrayActive && item.isAnchor ? 1 + Math.sin(time * 9 + item.id) * 0.06 : 1.0;
        const popScale = item.scale * (1 + item.popFlash * 0.30) * (isHovered ? 1.06 : 1.0) * xrayPulse;
        const itemAlpha = isOccluded ? 0.54 : 1.0;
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
    }

    /** Renders Masking Tape Seals, Wooden Tray tap prompts, Idle Hint tags & X-Ray tags cleanly ABOVE all desk clutter! */
    private _drawItemOverlaysPass(g: Laya.Graphics, model: ChainTidyModel, time: number): void {
        const xrayActive = model.xrayTimerSec > 0;
        for (let i = 0; i < this._sortedItemsScratch.length; i++) {
            const item = this._sortedItemsScratch[i];

            if (item.type === 'wooden_tray' && item.chainId !== null) {
                const ch = model.getChainById(item.chainId);
                if (ch && !ch.trayDumped && ch.childIds.length > 0) {
                    const wob = Math.sin(time * 5.2) * 3.5;
                    drawRoundedBox(g, item.x - 56, item.y + item.radius * 0.88 + wob, 112, 24, 12, 'rgba(120,53,15,0.95)', '#FDE68A', 2);
                    VfxDraw.drawText(g, '点击抽走托盘', item.x, item.y + item.radius * 0.88 + 4 + wob, 'bold 12.5px', '#FEF3C7', 'transparent', 0, 'center');
                }
            }

            const seal = model.getTapeForItem(item.id);
            if (seal && !seal.ripped) {
                this._drawTapeSealOverlay(g, item.x, item.y, item.radius, seal, time);
            }

            const frost = model.getFrostForItem(item.id);
            if (frost && !frost.shattered) {
                this._drawFrostSealOverlay(g, item.x, item.y, item.radius, frost, time);
            }

            // Twin-Bell Alarm Clock Event Spotlight Tag (+8s Bonus Time!)
            if (item.type === 'alarm_clock') {
                const bob = Math.sin(time * 7.5 + item.id) * 3.5;
                const ty = item.y - item.radius - 24 + bob;
                drawRoundedBox(g, item.x - 42, ty, 84, 22, 11, '#9F1239', '#FEF08A', 2);
                VfxDraw.drawText(g, '+8秒加时!', item.x, ty + 3.5, 'bold 12px', '#FEF08A', 'transparent', 0, 'center');
            }

            if (xrayActive && item.isAnchor) {
                const bob = Math.sin(time * 8 + item.id) * 4;
                const tagY = item.y - item.radius - 30 + bob;
                const baseLbl =
                    item.type === 'magnet'
                        ? '磁吸关键件'
                        : item.type === 'power_strip'
                          ? '连线关键件'
                          : item.type === 'wooden_tray'
                            ? '抽底托盘'
                            : item.type === 'ribbon_bundle'
                              ? '丝带礼束'
                              : '整串关键件';
                const lbl = item.occluded ? `${baseLbl}·压住` : baseLbl;
                const tw = item.occluded ? 132 : 104;
                drawRoundedBox(g, item.x - tw * 0.5, tagY, tw, 24, 12, item.occluded ? '#451A03' : '#78350F', '#FEF08A', 2);
                VfxDraw.drawText(g, lbl, item.x, tagY + 4, 'bold 12.5px', '#FEF08A', 'transparent', 0, 'center');
            } else if (
                item.id === model.idleHintItemId &&
                model.phase === 'play' &&
                !model.isFeverActive() &&
                !(model.level === 1 && !model.profile.tutorialDone)
            ) {
                const bob = Math.sin(time * 7.2) * 4;
                const tagY = Math.max(LAYOUT.deskTop + 6, item.y - item.radius - 30 + bob);
                drawRoundedBox(g, item.x - 36, tagY, 72, 22, 11, '#0C4A6E', '#7DD3FC', 2);
                VfxDraw.drawText(g, '点这里!', item.x, tagY + 3.5, 'bold 12px', '#E0F2FE', 'transparent', 0, 'center');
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
        VfxDraw.withAlpha(g, frost.hp < frost.maxHp ? 0.72 : 0.86, () => {
            if (iceTex) {
                g.drawTexture(iceTex, x + wob - sz * 0.5, y - sz * 0.5, sz, sz);
            } else {
                drawRoundedBox(g, x + wob - sz * 0.44, y - sz * 0.44, sz * 0.88, sz * 0.88, 16, '#BAE6FD', '#0284C7', 3);
            }
        });
        drawRoundedBox(g, x - 44, y + radius * 0.62, 88, 22, 11, 'rgba(12,74,110,0.92)', '#7DD3FC', 1.8);
        VfxDraw.drawText(g, frost.hp < frost.maxHp ? '再点碎冰!' : '点击破冰', x, y + radius * 0.62 + 4, 'bold 12px', '#E0F2FE', 'transparent', 0, 'center');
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

        drawRoundedBox(g, p.x - 52, p.y - 68 - hop * 0.5, 104, 24, 12, 'rgba(120,53,15,0.95)', '#FEF08A', 2);
        VfxDraw.drawText(g, '点抓 +50金!', p.x, p.y - 64 - hop * 0.5, 'bold 12.5px', '#FEF08A', 'transparent', 0, 'center');
    }

    private _drawFreezeAtmosphere(g: Laya.Graphics, model: ChainTidyModel, time: number): void {
        const pulse = 0.34 + Math.sin(time * 6) * 0.12;
        const rim = 14;
        VfxDraw.withAlpha(g, pulse, () => {
            g.drawRect(0, LAYOUT.playTop, DESIGN_W, rim, '#7DD3FC');
            g.drawRect(0, LAYOUT.playBottom - rim, DESIGN_W, rim, '#7DD3FC');
            g.drawRect(0, LAYOUT.playTop, rim, LAYOUT.playBottom - LAYOUT.playTop, '#7DD3FC');
            g.drawRect(DESIGN_W - rim, LAYOUT.playTop, rim, LAYOUT.playBottom - LAYOUT.playTop, '#7DD3FC');
        });
        drawRoundedBox(g, DESIGN_W * 0.5 - 98, LAYOUT.deskTop + 8, 196, 30, 15, 'rgba(12,74,110,0.90)', '#7DD3FC', 2);
        VfxDraw.drawText(g, `时间冻结中 ${model.freezeTimerSec.toFixed(1)}s`, DESIGN_W * 0.5, LAYOUT.deskTop + 14, 'bold 14.5px', '#E0F2FE', 'transparent', 0, 'center');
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
        const th = 32;
        const pulse = seal.hp < seal.maxHp ? Math.sin(time * 24) * 3 : 0;

        // Elite X-Cross Heavy Tape (hp=3): draws a bold intersecting crimson-amber 2nd strip while hp >= 2!
        if (seal.isCross && seal.hp >= 2) {
            g.save();
            g.translate(x - pulse * 0.5, y);
            g.rotate(seal.angle + 1.08);
            VfxDraw.withAlpha(g, 0.92, () => {
                drawRoundedBox(g, -tw * 0.52, -th * 0.48, tw * 1.04, th * 0.96, 4, '#FDBA74', '#B91C1C', 2.6);
            });
            VfxDraw.withAlpha(g, 0.42, () => {
                for (let sx = -tw * 0.42; sx <= tw * 0.36; sx += 22) {
                    g.drawLine(sx, -th * 0.4, sx + 12, th * 0.4, '#DC2626', 4.5);
                }
            });
            g.restore();
        }

        g.save();
        g.translate(x + pulse, y);
        g.rotate(seal.angle);

        // Translucent crinkly kraft masking tape strip (crimson-amber trim for Elite X-Cross!)
        const stripFill = seal.isCross ? '#FDE047' : '#FDE68A';
        const stripBorder = seal.isCross ? '#DC2626' : '#B45309';
        VfxDraw.withAlpha(g, 0.92, () => {
            drawRoundedBox(g, -tw * 0.5, -th * 0.5, tw, th, 4, stripFill, stripBorder, 2.5);
        });
        // Subtle hazard stripes
        VfxDraw.withAlpha(g, 0.35, () => {
            for (let sx = -tw * 0.42; sx <= tw * 0.36; sx += 22) {
                g.drawLine(sx, -th * 0.42, sx + 12, th * 0.42, seal.isCross ? '#DC2626' : '#D97706', 4.5);
            }
        });
        // Torn-edge notch if damaged
        if (seal.hp < seal.maxHp) {
            g.drawLine(-4, -th * 0.5, 6, th * 0.25, '#FFFBEB', 3);
        }
        const lbl = seal.isCross
            ? seal.hp >= 3
                ? '连点重胶带'
                : '再点撕开!'
            : seal.hp < seal.maxHp
              ? '再点撕开!'
              : '点撕胶带';
        VfxDraw.drawText(g, lbl, 0, -9, 'bold 13.5px', seal.isCross ? '#991B1B' : '#78350F', '#FFFBEB', 1.8, 'center');
        g.restore();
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

    private _drawFeverAtmosphere(g: Laya.Graphics, model: ChainTidyModel, time: number): void {
        const pulse = 0.42 + Math.sin(time * 11) * 0.22;
        const rim = 16;
        VfxDraw.withAlpha(g, pulse * 0.55, () => {
            g.drawRect(0, LAYOUT.playTop, DESIGN_W, rim, '#FACC15');
            g.drawRect(0, LAYOUT.playBottom - rim, DESIGN_W, rim, '#FACC15');
            g.drawRect(0, LAYOUT.playTop, rim, LAYOUT.playBottom - LAYOUT.playTop, '#FACC15');
            g.drawRect(DESIGN_W - rim, LAYOUT.playTop, rim, LAYOUT.playBottom - LAYOUT.playTop, '#FACC15');
        });
        VfxDraw.withAlpha(g, pulse, () => {
            g.drawRect(4, LAYOUT.playTop + 4, DESIGN_W - 8, LAYOUT.playBottom - LAYOUT.playTop - 8, undefined, '#FEF08A', 4);
        });

        const nx = model.pointerX;
        const ny = model.pointerY;
        const activePull = model.pointerDown;

        const vacTex = this._art.getExtraTexture('vacuum_nozzle');
        if (vacTex) {
            g.save();
            g.translate(nx, ny);
            g.rotate(activePull ? Math.sin(time * 16) * 0.14 : 0);
            g.drawTexture(vacTex, -46, -46, 92, 92);
            g.restore();
        } else {
            drawRoundedBox(g, nx - 22, ny - 22, 44, 44, 12, '#1E293B', '#FACC15', 3);
            drawRoundedBox(g, nx - 10, ny - 10, 20, 20, 6, '#38BDF8', '#FEF08A', 2);
        }

        if (!activePull) {
            drawRoundedBox(g, nx - 92, ny - 64, 184, 30, 15, 'rgba(43,27,18,0.9)', '#FACC15', 2);
            VfxDraw.drawText(g, '点击或滑动，狂热吸尘!', nx, ny - 57, 'bold 14.5px', '#FEF08A', 'transparent', 0, 'center');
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
        const u = cb.t / cb.dur;
        const alpha = u < 0.15 ? u / 0.15 : u > 0.75 ? Math.max(0, (1 - u) / 0.25) : 1;
        const pop = u < 0.22 ? 0.8 + Math.sin((u / 0.22) * Math.PI * 0.5) * 0.28 : 1;
        const y = LAYOUT.deskTop + 34 - u * 16;
        VfxDraw.withAlpha(g, alpha, () => {
            g.save();
            g.translate(DESIGN_W * 0.5, y);
            g.scale(pop, pop);
            drawRoundedBox(g, -138, -22, 276, 44, 22, 'rgba(43,27,18,0.92)', cb.color, 3);
            VfxDraw.drawText(g, `${cb.label} ×${cb.combo}`, 0, -13, 'bold 22px', cb.color, INK, 2.4, 'center');
            g.restore();
        });
    }

    /** Sleek non-blocking Level Intro Slide Ribbon (first 2.15s of a level). */
    private _drawLevelIntroBanner(g: Laya.Graphics, model: ChainTidyModel): void {
        const total = 2.15;
        const elapsed = total - model.levelIntroTimer;
        const enter = Math.min(1, elapsed / 0.26);
        const exit = Math.min(1, model.levelIntroTimer / 0.36);
        const alpha = Math.min(enter, exit);
        const slideY = LAYOUT.deskTop + 16 - (1 - enter) * 28;
        const info = getLevelIntroInfo(
            model.level,
            model.mode,
            model.blueprint.eventKind,
            model.blueprint.difficultyTier,
            model.blueprint.formation
        );
        const bw = 516;
        const bx = (DESIGN_W - bw) * 0.5;
        const crownTex = model.blueprint.eventKind !== 'none' ? this._art.getExtraTexture('event_crown') : null;

        VfxDraw.withAlpha(g, alpha, () => {
            drawRoundedBox(g, bx, slideY + 5, bw, 72, 22, 'rgba(18,10,5,0.45)');
            drawRoundedBox(g, bx, slideY, bw, 72, 22, 'rgba(43,27,18,0.94)', info.accent, 2.8);
            if (crownTex) {
                g.drawTexture(crownTex, bx + 14, slideY + 13, 46, 46);
            }
            const tagW = 92;
            drawRoundedBox(g, bx + bw - tagW - 14, slideY + 10, tagW, 24, 12, info.accent, INK, 1.6);
            VfxDraw.drawText(g, info.tag, bx + bw - tagW * 0.5 - 14, slideY + 14, 'bold 12px', INK, 'transparent', 0, 'center');

            const textCx = DESIGN_W * 0.5 - 24 + (crownTex ? 16 : 0);
            VfxDraw.drawText(g, info.title, textCx, slideY + 10, 'bold 20.5px', info.accent, INK, 2, 'center');
            VfxDraw.drawText(g, info.subtitle, DESIGN_W * 0.5 + (crownTex ? 12 : 0), slideY + 42, 'bold 13.5px', '#FFF8EB', 'transparent', 0, 'center');
        });
    }

    private _drawTopHud(g: Laya.Graphics, input: TidyRenderInput, hudBg: string): void {
        const { model, time, safeTop, registerHit } = input;
        const topOff = Math.min(28, safeTop * 0.4);

        g.drawRect(0, 0, DESIGN_W, LAYOUT.hudHeight, hudBg);
        g.drawLine(0, LAYOUT.hudHeight - 2, DESIGN_W, LAYOUT.hudHeight - 2, '#B48354', 3);

        const row1Y = 14 + topOff * 0.5;
        registerHit('btn_pause', 16, row1Y, 54, 54, input.onTogglePause);
        const pausePressed = input.pressedId === 'btn_pause';
        drawRoundedBox(g, 16, row1Y + (pausePressed ? 2 : 0), 54, 54, 16, '#5C3B24', '#D4A373', 2.4);
        g.drawRect(33, row1Y + 15 + (pausePressed ? 2 : 0), 7, 24, '#FFF8EB');
        g.drawRect(46, row1Y + 15 + (pausePressed ? 2 : 0), 7, 24, '#FFF8EB');

        registerHit('btn_mute', 80, row1Y, 54, 54, input.onToggleMute);
        const mutePressed = input.pressedId === 'btn_mute';
        drawRoundedBox(g, 80, row1Y + (mutePressed ? 2 : 0), 54, 54, 16, '#5C3B24', '#D4A373', 2.4);
        this._drawSpeakerIcon(g, 107, row1Y + 27 + (mutePressed ? 2 : 0), model.profile.muted);

        // Level / Daily / Special Event / Difficulty Tier Badge
        const isDaily = model.mode === 'daily';
        const evKind = model.blueprint.eventKind;
        const evSpec = LEVEL_EVENT_MAP[evKind];
        const tierSpec = DIFFICULTY_TIER_MAP[model.blueprint.difficultyTier];
        const isHardOrElite = !isDaily && (model.blueprint.difficultyTier === 'hard' || model.blueprint.difficultyTier === 'elite');
        const lvBg = isDaily ? '#1E3A8A' : isHardOrElite ? tierSpec.bgHex : evKind !== 'none' ? evSpec.bgHex : '#2A190F';
        const lvBorder = isDaily ? '#38BDF8' : isHardOrElite ? tierSpec.accentHex : evKind !== 'none' ? evSpec.accentHex : '#C89B6E';
        drawRoundedBox(g, 142, row1Y + 4, 144, 46, 15, lvBg, lvBorder, 2.2);
        const lvText = isDaily
            ? '每日挑战'
            : evSpec.badgeZh
              ? `${evSpec.badgeZh}·${model.level}`
              : isHardOrElite
                ? `${tierSpec.shortTagZh}·第${model.level}关`
                : `第 ${model.level} 关`;
        const crownTex = !isDaily && (evKind !== 'none' || isHardOrElite) ? this._art.getExtraTexture('event_crown') : null;
        if (crownTex) {
            g.drawTexture(crownTex, 148, row1Y + 12, 26, 26);
            VfxDraw.drawText(g, lvText, 228, row1Y + 16, 'bold 15px', '#FEF3C7', 'transparent', 0, 'center');
        } else {
            VfxDraw.drawText(g, lvText, 214, row1Y + 15, 'bold 17.5px', isDaily ? '#BAE6FD' : '#FEF3C7', 'transparent', 0, 'center');
        }

        // Countdown Timer Pill (turns icy blue when Time Freeze booster active! + Live 3★/2★ Pace Bar!)
        const frozen = model.isFreezeActive();
        const urgent = !frozen && model.timeLeftSec <= TIDY_RULES.urgentThresholdSec && model.phase === 'play';
        const urgentPulse = urgent ? 0.5 + 0.5 * Math.sin(time * 14) : 0;
        const timerBg = frozen ? '#0C4A6E' : urgent ? (urgentPulse > 0.5 ? '#DC2626' : '#991B1B') : '#2A190F';
        const timerBorder = frozen ? '#7DD3FC' : urgent ? '#FCA5A5' : '#FACC15';
        const timerW = 140;
        const timerX = 294;
        drawRoundedBox(g, timerX, row1Y + 2, timerW, 50, 16, timerBg, timerBorder, urgent || frozen ? 3 : 2.2);
        g.drawCircle(timerX + 27, row1Y + 24, 11.5, undefined, frozen ? '#BAE6FD' : urgent ? '#FEF08A' : '#FACC15', 2.4);
        g.drawLine(timerX + 27, row1Y + 24, timerX + 27, row1Y + 17, '#FFFFFF', 2);
        g.drawLine(timerX + 27, row1Y + 24, timerX + 33, row1Y + 26, '#FFFFFF', 2);
        VfxDraw.drawText(g, `${Math.ceil(model.timeLeftSec)}s`, timerX + 89, row1Y + 9, 'bold 24px', frozen ? '#BAE6FD' : urgent ? '#FFFFFF' : '#FEF08A', INK, 2, 'center');

        // Micro Live 3★ / 2★ Pace Strip along bottom inside edge of Timer Pill!
        const tRatio = Math.max(0, Math.min(1, model.timeLeftSec / Math.max(1, model.maxTimeSec)));
        const trackX = timerX + 14;
        const trackW = timerW - 28;
        const trackY = row1Y + 42;
        drawRoundedBox(g, trackX, trackY, trackW, 5, 2.5, 'rgba(255,255,255,0.16)');
        if (tRatio > 0.01) {
            const paceCol =
                tRatio > model.blueprint.star3Ratio
                    ? '#34D399'
                    : tRatio > model.blueprint.star2Ratio
                      ? '#FACC15'
                      : '#FB7185';
            drawRoundedBox(g, trackX, trackY, Math.max(6, trackW * tRatio), 5, 2.5, paceCol);
        }
        // Crisp tiny tick notches showing exact tier-calibrated 2★ and 3★ thresholds!
        const tick3X = trackX + trackW * model.blueprint.star3Ratio;
        const tick2X = trackX + trackW * model.blueprint.star2Ratio;
        g.drawRect(tick3X - 1, trackY - 1, 2, 7, '#FEF08A');
        g.drawRect(tick2X - 1, trackY - 1, 2, 7, '#FDE68A');

        // Score + Remaining Count Pill (pulses golden-mint on final <= 5 items!)
        const remCount = model.getRemainingCount();
        const sprintRem = model.phase === 'play' && remCount > 0 && remCount <= 5;
        drawRoundedBox(g, 444, row1Y + 4, 136, 46, 15, sprintRem ? '#065F46' : '#2A190F', sprintRem ? '#34D399' : '#D4A373', 2);
        VfxDraw.drawText(g, `${model.score}`, 512, row1Y + 9, 'bold 20px', '#FFFFFF', 'transparent', 0, 'center');
        VfxDraw.drawText(
            g,
            sprintRem ? `最后 ${remCount} 件!` : `剩 ${remCount} 件`,
            512,
            row1Y + 31,
            'bold 11.5px',
            sprintRem ? '#A7F3D0' : '#FDE68A',
            'transparent',
            0,
            'center'
        );

        // Coin Pill with Studio AI Gold Coin Stack Sprite!
        drawRoundedBox(g, 590, row1Y + 4, 114, 46, 15, '#2A190F', '#FACC15', 2);
        const coinTex = this._art.getExtraTexture('coin_stack');
        if (coinTex) {
            g.drawTexture(coinTex, 596, row1Y + 11, 32, 32);
        } else {
            g.drawCircle(612, row1Y + 27, 11, '#FACC15', '#92400E', 2);
        }
        VfxDraw.drawText(g, `${model.profile.coins}`, 664, row1Y + 15, 'bold 18px', '#FEF08A', 'transparent', 0, 'center');

        // Row 2: Fever Vacuum Bar + Dynamic Combo Pill
        const row2Y = 86 + topOff * 0.35;
        const showCombo = model.combo >= 2;
        const feverBarW = showCombo ? 488 : DESIGN_W - 36;
        const feverX = 18;
        const feverH = 44;

        const isFever = model.isFeverActive();
        const feverRatio = Math.max(0, Math.min(1, model.fever / TIDY_RULES.feverMax));
        drawRoundedBox(g, feverX, row2Y, feverBarW, feverH, 22, '#22140C', isFever ? '#FEF08A' : '#A97A4F', isFever ? 3 : 2);

        if (feverRatio > 0.01) {
            const fillW = Math.max(24, (feverBarW - 8) * feverRatio);
            const fillCol = isFever ? (Math.sin(time * 16) > 0 ? '#FACC15' : '#FB923C') : '#F59E0B';
            drawRoundedBox(g, feverX + 4, row2Y + 4, fillW, feverH - 8, 18, fillCol);
            VfxDraw.withAlpha(g, 0.35, () => {
                drawRoundedBox(g, feverX + 8, row2Y + 6, Math.max(12, fillW - 8), 11, 6, '#FFFFFF');
            });
        }

        g.drawCircle(feverX + 24, row2Y + feverH * 0.5, 13, isFever ? '#FFFFFF' : '#FDE68A', '#78350F', 2);
        g.drawCircle(feverX + 24, row2Y + feverH * 0.5, 5, '#F59E0B');

        const feverLabel = isFever
            ? `狂热吸尘中！点击/滑动极速清空 (${model.feverTimerSec.toFixed(1)}s)`
            : `狂热吸尘槽 ${Math.round(model.fever)}% · 点关键件极速蓄满`;
        VfxDraw.drawText(
            g,
            feverLabel,
            feverX + feverBarW * 0.5 + 10,
            row2Y + 12,
            'bold 16.5px',
            isFever ? '#FFFFFF' : '#FFFBEB',
            INK,
            2.2,
            'center'
        );

        if (showCombo) {
            const cx = feverX + feverBarW + 12;
            const cw = DESIGN_W - cx - 18;
            const cRatio = Math.max(0, Math.min(1, model.comboTimerSec / TIDY_RULES.comboDecaySec));
            drawRoundedBox(g, cx, row2Y, cw, feverH, 16, '#991B1B', '#FACC15', 2.4);
            drawRoundedBox(g, cx + 6, row2Y + feverH - 8, Math.max(4, (cw - 12) * cRatio), 4, 2, '#FEF08A');
            VfxDraw.drawText(g, `连击 ×${model.combo}`, cx + cw * 0.5, row2Y + 9, 'bold 19px', '#FEF08A', INK, 2, 'center');
        }
    }

    private _drawBottomPropDock(g: Laya.Graphics, input: TidyRenderInput, hudBg: string): void {
        const { model, time, safeBottom, registerHit } = input;
        const dockY = LAYOUT.dockTop;

        g.drawRect(0, dockY, DESIGN_W, DESIGN_H - dockY, hudBg);
        g.drawLine(0, dockY, DESIGN_W, dockY, '#B48354', 3);

        const loadout = model.profile.propLoadout ?? ['xray', 'vacuum', 'scatter'];
        const propsSpec = loadout.map((kind) => {
            const spec = PROP_CATALOG[kind];
            const active =
                (kind === 'xray' && model.xrayTimerSec > 0) ||
                (kind === 'vacuum' && model.isFeverActive()) ||
                (kind === 'freeze' && model.isFreezeActive());
            const sub =
                kind === 'xray' && model.xrayTimerSec > 0
                    ? `${model.xrayTimerSec.toFixed(1)}s`
                    : kind === 'vacuum' && model.isFeverActive()
                      ? '割草中'
                      : kind === 'freeze' && model.isFreezeActive()
                        ? `${model.freezeTimerSec.toFixed(1)}s`
                        : spec.shortSubZh;
            return { kind, label: spec.labelZh, sub, accent: spec.accentHex, active };
        });

        const padX = 24;
        const gap = 18;
        const btnW = (DESIGN_W - padX * 2 - gap * 2) / 3;
        const btnH = 96;
        const btnY = dockY + Math.max(12, Math.min(20, 18 - safeBottom * 0.25));

        for (let i = 0; i < propsSpec.length; i++) {
            const p = propsSpec[i];
            const bx = padX + i * (btnW + gap);
            const count = model.props[p.kind];
            const hitId = `prop_${p.kind}`;
            const pressed = input.pressedId === hitId;
            const disabled = p.kind === 'vacuum' && model.isFeverActive() && count > 0;

            registerHit(hitId, bx, btnY, btnW, btnH, () => input.onUseProp(p.kind));

            const py = btnY + (pressed ? 3 : 0);
            drawRoundedBox(g, bx, py + 6, btnW, btnH - 2, 22, '#22140C');
            const cardFill = p.active ? '#78350F' : disabled ? '#47362A' : '#5C3C24';
            const cardBorder = p.active ? '#FEF08A' : count > 0 ? p.accent : '#F59E0B';
            drawRoundedBox(g, bx, py, btnW, btnH - 4, 22, cardFill, cardBorder, p.active ? 3.5 : 2.6);

            VfxDraw.withAlpha(g, 0.14, () => {
                drawRoundedBox(g, bx + 8, py + 5, btnW - 16, 20, 10, '#FFF8EB');
            });

            this._drawPropIcon(g, p.kind, bx + 46, py + 45, p.accent, time, p.active);

            VfxDraw.drawText(g, p.label, bx + 132, py + 19, 'bold 22px', '#FFFBEB', INK, 2, 'center');
            VfxDraw.drawText(g, p.sub, bx + 132, py + 52, 'bold 13px', p.active ? '#FEF08A' : '#E7C89C', 'transparent', 0, 'center');

            if (count > 0) {
                g.drawCircle(bx + btnW - 14, py + 12, 18, p.accent, '#FFFBEB', 2.4);
                VfxDraw.drawText(g, `${count}`, bx + btnW - 14, py + 1, 'bold 19px', '#FFFFFF', INK, 1.8, 'center');
            } else {
                drawRoundedBox(g, bx + btnW - 64, py - 8, 70, 28, 14, '#F59E0B', '#FFFBEB', 2.2);
                g.drawPoly(bx + btnW - 49, py + 6, [-4, -5, 6, 0, -4, 5], '#FFFFFF');
                VfxDraw.drawText(g, '+1', bx + btnW - 22, py - 2, 'bold 15px', '#FFFFFF', INK, 1.6, 'center');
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
        g.drawCircle(cx, cy, 27, '#2A190F', accent, 2.2);
        const tex = this._art.getBoosterTexture(kind);
        if (tex) {
            const sc = active ? 1 + Math.sin(time * 10) * 0.08 : 1;
            g.save();
            g.translate(cx, cy);
            if (kind === 'vacuum' && active) g.rotate(time * 5);
            g.scale(sc, sc);
            g.drawTexture(tex, -24, -24, 48, 48);
            g.restore();
            return;
        }
        if (kind === 'xray') {
            g.drawPoly(cx, cy, [-18, 0, -8, -11, 8, -11, 18, 0, 8, 11, -8, 11], '#FEF3C7', INK, 2);
            g.drawCircle(cx, cy, 7, accent, INK, 1.8);
            g.drawCircle(cx - 2, cy - 2, 2.5, '#FFFFFF');
        } else if (kind === 'vacuum') {
            const rot = active ? time * 8 : 0;
            g.drawCircle(cx, cy, 14, undefined, '#38BDF8', 3.5);
            g.drawCircle(cx, cy, 6, '#FEF08A');
            for (let k = 0; k < 3; k++) {
                const a = rot + (k * Math.PI * 2) / 3;
                g.drawLine(cx + Math.cos(a) * 6, cy + Math.sin(a) * 6, cx + Math.cos(a + 0.7) * 16, cy + Math.sin(a + 0.7) * 16, '#E0F2FE', 2.6);
            }
        } else {
            g.drawCircle(cx, cy, 6, '#FEF08A', INK, 1.8);
            for (let k = 0; k < 4; k++) {
                const a = (k * Math.PI) / 2 + Math.PI / 4;
                const x1 = cx + Math.cos(a) * 17;
                const y1 = cy + Math.sin(a) * 17;
                g.drawLine(cx + Math.cos(a) * 7, cy + Math.sin(a) * 7, x1, y1, accent, 3.2);
                g.drawCircle(x1, y1, 3.5, '#FFF1F2');
            }
        }
    }

    private _drawSpeakerIcon(g: Laya.Graphics, cx: number, cy: number, muted: boolean): void {
        g.drawPoly(cx - 4, cy, [-10, -6, -3, -6, 4, -12, 4, 12, -3, 6, -10, 6], muted ? '#94A3B8' : '#FEF3C7');
        if (muted) {
            g.drawLine(cx + 4, cy - 7, cx + 14, cy + 7, '#F87171', 3);
            g.drawLine(cx + 14, cy - 7, cx + 4, cy + 7, '#F87171', 3);
        } else {
            g.drawCurves(0, 0, [cx + 7, cy - 7, cx + 12, cy, cx + 7, cy + 7], '#FACC15', 2.6);
            g.drawCurves(0, 0, [cx + 11, cy - 11, cx + 18, cy, cx + 11, cy + 11], '#FACC15', 2.4);
        }
    }

    private _drawTitleOverlay(g: Laya.Graphics, input: TidyRenderInput): void {
        const { model, time, registerHit } = input;
        const profile = model.profile;
        VfxDraw.withAlpha(g, 0.58, () => g.drawRect(0, 0, DESIGN_W, DESIGN_H, '#1B1009'));

        const cardW = 656;
        const cardH = 776;
        const cx = (DESIGN_W - cardW) * 0.5;
        const cy = (DESIGN_H - cardH) * 0.5 + 8;

        drawRoundedBox(g, cx, cy + 10, cardW, cardH, 34, 'rgba(18,10,5,0.55)');
        drawRoundedBox(g, cx, cy, cardW, cardH, 34, '#FFF8EB', '#925B34', 5);
        drawRoundedBox(g, cx + 12, cy + 12, cardW - 24, cardH - 24, 26, undefined, '#E7C89C', 2.4);

        // Floating Hero Title Ribbon
        const bob = Math.sin(time * 3.0) * 3;
        drawRoundedBox(g, DESIGN_W * 0.5 - 244, cy - 30 + bob, 488, 68, 34, '#F59E0B', INK, 4);
        VfxDraw.drawText(g, '一抽带一串 · 连锁收杂物', DESIGN_W * 0.5, cy - 14 + bob, 'bold 31px', '#FFFFFF', INK, 3.2, 'center');

        VfxDraw.drawText(g, '顶部轮换箱 × 6格暂存槽 × 一抽清槽超解压', DESIGN_W * 0.5, cy + 56, 'bold 16.5px', '#92400E', 'transparent', 0, 'center');

        // 4 AI-Illustrated Chain Anchor Showcase Cards (2×2 clean cozy grid!)
        const features: Array<{
            type: 'power_strip' | 'clothesline' | 'magnet' | 'wooden_tray';
            title: string;
            desc: string;
            bg: string;
            border: string;
        }> = [
            { type: 'power_strip', title: '排插连线', desc: '一点飞走整串数据线', bg: '#EFF6FF', border: '#3B82F6' },
            { type: 'clothesline', title: '晾衣绳轴', desc: '点击整串袜子飞入筐', bg: '#FFF1F2', border: '#F43F5E' },
            { type: 'magnet', title: '蹄形磁铁', desc: '一点吸附周边金属飞入', bg: '#FFFBEB', border: '#F59E0B' },
            { type: 'wooden_tray', title: '抽底木托盘', desc: '点击抽走底座杂物散开', bg: '#ECFDF5', border: '#10B981' },
        ];
        const fw = 286;
        const fh = 114;
        const gapX = 16;
        const gapY = 14;
        const fx0 = DESIGN_W * 0.5 - fw - gapX * 0.5;
        const fy0 = cy + 96;

        for (let i = 0; i < features.length; i++) {
            const ft = features[i];
            const fx = fx0 + (i % 2) * (fw + gapX);
            const fy = fy0 + Math.floor(i / 2) * (fh + gapY);
            drawRoundedBox(g, fx, fy, fw, fh, 20, ft.bg, ft.border, 2.8);
            const tex = this._art.getItemTexture(ft.type, ft.border);
            if (tex) {
                g.drawTexture(tex, fx + 12, fy + 11, 92, 92);
            }
            VfxDraw.drawText(g, ft.title, fx + 114, fy + 26, 'bold 21px', INK, 'transparent', 0, 'left');
            VfxDraw.drawText(g, ft.desc, fx + 114, fy + 62, 'bold 13.5px', '#6B4E3D', 'transparent', 0, 'left');
        }

        // Progress, Mastery Rank & Current Theme Strip
        const curTheme = ROOM_THEME_MAP[model.getActiveThemeId()];
        const rank = getMasteryRank(profile.totalStars);
        const statY = fy0 + fh * 2 + gapY + 20;
        drawRoundedBox(g, cx + 32, statY, cardW - 64, 64, 18, '#FEF3C7', '#D4A373', 2.2);
        VfxDraw.drawText(
            g,
            `[${rank.titleZh}]  ${curTheme.nameZh}  ·  星数 ★${profile.totalStars}  ·  连击 ×${profile.bestCombo}`,
            DESIGN_W * 0.5,
            statY + 12,
            'bold 14.5px',
            '#78350F',
            'transparent',
            0,
            'center'
        );
        const streakStr = profile.winStreak >= 2 ? `  ·  连胜 ×${profile.winStreak}` : '';
        VfxDraw.drawText(
            g,
            `图鉴 ${getUniqueCodexCount(profile)}/${CODEX_ITEM_ORDER.length} 种  ·  金币 ${profile.coins}${streakStr}`,
            DESIGN_W * 0.5,
            statY + 38,
            'bold 14px',
            '#B45309',
            'transparent',
            0,
            'center'
        );

        // Primary Dynamic-Tier Campaign CTA (color-coded by difficulty tier + crisp floating Tier/Coin tag!)
        const nextBp = computeLevelBlueprint(profile.currentLevel, 'campaign');
        const nextTier = DIFFICULTY_TIER_MAP[nextBp.difficultyTier];
        const nextForm = BOARD_FORMATION_MAP[nextBp.formation];
        const ctaY = statY + 84;
        const btnW = 476;
        const bx = (DESIGN_W - btnW) * 0.5;
        registerHit('btn_title_play', bx, ctaY, btnW, 84, () => input.onStartCampaign(false));

        const ctaBg =
            nextBp.difficultyTier === 'elite'
                ? '#E11D48'
                : nextBp.difficultyTier === 'hard'
                  ? '#EA580C'
                  : '#10B981';
        const ctaEdge =
            nextBp.difficultyTier === 'elite'
                ? '#9F1239'
                : nextBp.difficultyTier === 'hard'
                  ? '#9A3412'
                  : '#047857';
        const ctaText = nextBp.isFiesta
            ? `超级杂物节 · 第 ${profile.currentLevel} 关`
            : nextBp.difficultyTier === 'elite'
              ? `高能精英关 · 第 ${profile.currentLevel} 关`
              : nextBp.difficultyTier === 'hard'
                ? `策略困难关 · 第 ${profile.currentLevel} 关`
                : `开始整理 · 第 ${profile.currentLevel} 关`;
        this._drawJuicyButton(
            g,
            bx,
            ctaY,
            btnW,
            84,
            ctaText,
            ctaBg,
            ctaEdge,
            input.pressedId === 'btn_title_play',
            26
        );

        // Sleek Floating Difficulty / Formation / Coin-Bonus Badge resting on upper-right lip of Start CTA!
        const badgeLbl =
            nextTier.coinMult > 1
                ? `${nextForm.shortNameZh} · ${nextTier.coinMult}×金币`
                : `${nextTier.shortTagZh} · ${nextForm.shortNameZh}`;
        drawRoundedBox(g, bx + btnW - 156, ctaY - 14, 148, 26, 13, '#FFFBEB', nextTier.accentHex, 2.2);
        VfxDraw.drawText(g, badgeLbl, bx + btnW - 82, ctaY - 9, 'bold 12px', '#78350F', 'transparent', 0, 'center');

        // Optional High-Value IAA Headstart Buff Pill (Lv 2+: start with 60% Fever!)
        const hsY = ctaY + 98;
        registerHit('btn_title_headstart', bx + 38, hsY, btnW - 76, 56, () => input.onStartCampaign(true));
        this._drawJuicyButton(
            g,
            bx + 38,
            hsY,
            btnW - 76,
            56,
            '开局 60% 狂热冲刺',
            '#F59E0B',
            '#B45309',
            input.pressedId === 'btn_title_headstart',
            19,
            true
        );

        // Bottom 4-Tab Meta Hub inside Title Card (每日挑战 / 每日任务 / 杂物图鉴 / 小窝装扮)
        const hubY = cy + cardH - 132;
        const hubW = 140;
        const hubGap = 11;
        const hx0 = DESIGN_W * 0.5 - (hubW * 4 + hubGap * 3) * 0.5;

        const today = getTodayKey();
        const dailyReady = profile.dailyDateKey !== today || !profile.dailyCleared;
        const questReady = hasClaimableDailyQuest(profile, today);
        const codexClaimable = CODEX_MILESTONES.some(
            (ms) => getUniqueCodexCount(profile) >= ms.requiredUnique && !profile.claimedMilestones.includes(ms.id)
        );
        const dailyGiftReady = profile.dailyGiftClaimedDate !== today;

        const hubs: Array<{ id: string; title: string; sub: string; bg: string; border: string; dot: boolean; onClick: () => void }> = [
            {
                id: 'hub_daily',
                title: '每日挑战',
                sub: profile.dailyDateKey === today && profile.dailyCleared ? `${profile.dailyBestScore}分` : '全服同图',
                bg: '#EFF6FF',
                border: '#3B82F6',
                dot: dailyReady,
                onClick: input.onStartDaily,
            },
            {
                id: 'hub_quests',
                title: '每日任务',
                sub: questReady ? '可领宝箱!' : '日常赏金',
                bg: '#ECFDF5',
                border: '#10B981',
                dot: questReady,
                onClick: () => input.onOpenModal('quests'),
            },
            {
                id: 'hub_codex',
                title: '杂物图鉴',
                sub: `${getUniqueCodexCount(profile)}/${CODEX_ITEM_ORDER.length} 种`,
                bg: '#FEF3C7',
                border: '#F59E0B',
                dot: codexClaimable,
                onClick: () => input.onOpenModal('codex'),
            },
            {
                id: 'hub_room',
                title: '小窝装扮',
                sub: '8房·8宠·道具',
                bg: '#FFF1F2',
                border: '#F43F5E',
                dot: dailyGiftReady,
                onClick: () => input.onOpenModal('room'),
            },
        ];

        for (let i = 0; i < hubs.length; i++) {
            const h = hubs[i];
            const hx = hx0 + i * (hubW + hubGap);
            const pressed = input.pressedId === h.id;
            registerHit(h.id, hx, hubY, hubW, 96, h.onClick);
            drawRoundedBox(g, hx, hubY + 5, hubW, 94, 18, '#D4B896');
            drawRoundedBox(g, hx, hubY + (pressed ? 3 : 0), hubW, 92, 18, h.bg, h.border, 2.8);
            VfxDraw.drawText(g, h.title, hx + hubW * 0.5, hubY + 22 + (pressed ? 3 : 0), 'bold 19px', INK, 'transparent', 0, 'center');
            VfxDraw.drawText(g, h.sub, hx + hubW * 0.5, hubY + 56 + (pressed ? 3 : 0), 'bold 12.5px', '#7C5332', 'transparent', 0, 'center');
            if (h.dot) {
                g.drawCircle(hx + hubW - 13, hubY + 12, 8, '#EF4444', '#FEF08A', 2);
            }
        }
    }

    /** 2-Page Clutter Codex Modal (30 Studio Illustrated Items + 6 Milestone Chests!). */
    private _drawCodexModal(g: Laya.Graphics, input: TidyRenderInput): void {
        const { model, registerHit } = input;
        const profile = model.profile;
        VfxDraw.withAlpha(g, 0.64, () => g.drawRect(0, 0, DESIGN_W, DESIGN_H, '#160D08'));

        const mw = 656;
        const mh = 826;
        const mx = (DESIGN_W - mw) * 0.5;
        const my = (DESIGN_H - mh) * 0.5;

        drawRoundedBox(g, mx, my + 10, mw, mh, 32, 'rgba(0,0,0,0.48)');
        drawRoundedBox(g, mx, my, mw, mh, 32, '#FFF8EB', '#F59E0B', 5);

        const uniqueN = getUniqueCodexCount(profile);
        VfxDraw.drawText(g, `杂物收集图鉴 (${uniqueN}/${CODEX_ITEM_ORDER.length})`, mx + 32, my + 24, 'bold 25px', INK, 'transparent', 0, 'left');

        // Clean 2-Page Switcher (Page 1: 1-15, Page 2: 16-30)
        const page = input.codexPage % 2;
        registerHit('codex_p0', mx + 344, my + 22, 108, 40, () => input.onSetCodexPage(0));
        drawRoundedBox(g, mx + 344, my + 22, 108, 40, 14, page === 0 ? '#F59E0B' : '#EFE5D5', page === 0 ? INK : '#C8B094', 2);
        VfxDraw.drawText(g, '第1页 1-15', mx + 398, my + 34, 'bold 13.5px', page === 0 ? '#FFFFFF' : '#7C5332', 'transparent', 0, 'center');

        registerHit('codex_p1', mx + 460, my + 22, 108, 40, () => input.onSetCodexPage(1));
        drawRoundedBox(g, mx + 460, my + 22, 108, 40, 14, page === 1 ? '#F59E0B' : '#EFE5D5', page === 1 ? INK : '#C8B094', 2);
        VfxDraw.drawText(g, '第2页 16-30', mx + 514, my + 34, 'bold 13.5px', page === 1 ? '#FFFFFF' : '#7C5332', 'transparent', 0, 'center');

        registerHit('modal_close', mx + mw - 72, my + 18, 52, 52, () => input.onOpenModal('none'));
        drawRoundedBox(g, mx + mw - 72, my + 18, 52, 52, 16, '#FEE2E2', '#EF4444', 2.4);
        g.drawLine(mx + mw - 56, my + 34, mx + mw - 36, my + 54, '#B91C1C', 4);
        g.drawLine(mx + mw - 36, my + 34, mx + mw - 56, my + 54, '#B91C1C', 4);

        // Spacious 5-col × 3-row Grid (15 crystal-clear illustrated items per page!)
        const cols = 5;
        const cellW = 112;
        const cellH = 152;
        const gapX = 10;
        const gapY = 14;
        const gx0 = mx + (mw - (cols * cellW + (cols - 1) * gapX)) * 0.5;
        const gy0 = my + 90;

        const slice = CODEX_ITEM_ORDER.slice(page * 15, page * 15 + 15);
        for (let i = 0; i < slice.length; i++) {
            const type = slice[i];
            const spec = ITEM_CATALOG[type];
            const count = profile.codexCounts[type] ?? 0;
            const unlocked = count > 0;
            const gx = gx0 + (i % cols) * (cellW + gapX);
            const gy = gy0 + Math.floor(i / cols) * (cellH + gapY);

            const catCol = CATEGORY_MAP[spec.category].primaryHex;
            drawRoundedBox(g, gx, gy, cellW, cellH, 16, unlocked ? '#FFFFFF' : '#EFE5D5', unlocked ? catCol : '#C9B8A3', unlocked ? 2.4 : 1.6);

            const tex = this._art.getItemTexture(type, spec.defaultColor);
            if (tex) {
                VfxDraw.withAlpha(g, unlocked ? 1 : 0.24, () => {
                    g.drawTexture(tex, gx + cellW * 0.5 - 38, gy + 12, 76, 76);
                });
            }
            if (spec.isAnchor) {
                drawRoundedBox(g, gx + cellW - 38, gy + 6, 32, 18, 9, '#FEF3C7', '#F59E0B', 1.4);
                VfxDraw.drawText(g, '关键', gx + cellW - 22, gy + 9, 'bold 10px', '#B45309', 'transparent', 0, 'center');
            }
            VfxDraw.drawText(g, spec.nameZh, gx + cellW * 0.5, gy + 96, 'bold 13.5px', unlocked ? INK : '#9C8A78', 'transparent', 0, 'center');
            VfxDraw.drawText(
                g,
                unlocked ? `已收 ×${count}` : '未发现',
                gx + cellW * 0.5,
                gy + 122,
                'bold 12px',
                unlocked ? '#B45309' : '#B5A492',
                'transparent',
                0,
                'center'
            );
        }

        // Bottom Milestone Coin Reward Bar (shows next 4 active/claimable milestones out of 6!)
        const msY = my + mh - 208;
        drawRoundedBox(g, mx + 26, msY, mw - 52, 182, 20, '#FEF3C7', '#D4A373', 2.4);
        const giftTex = this._art.getExtraTexture('gift_box');
        if (giftTex) {
            g.drawTexture(giftTex, mx + 40, msY + 7, 34, 34);
            VfxDraw.drawText(g, '图鉴里程碑金币宝箱 (6档大奖)', mx + 82, msY + 14, 'bold 18px', '#92400E', 'transparent', 0, 'left');
        } else {
            VfxDraw.drawText(g, '图鉴里程碑金币宝箱', mx + 44, msY + 14, 'bold 18px', '#92400E', 'transparent', 0, 'left');
        }

        // Slide window to always display the earliest unclaimed milestones first
        let firstUnclaimed = CODEX_MILESTONES.findIndex((m) => !profile.claimedMilestones.includes(m.id));
        if (firstUnclaimed < 0) firstUnclaimed = CODEX_MILESTONES.length - 4;
        const startIdx = Math.max(0, Math.min(CODEX_MILESTONES.length - 4, firstUnclaimed));
        const visibleMs = CODEX_MILESTONES.slice(startIdx, startIdx + 4);

        const mGap = 10;
        const mW = (mw - 52 - 36 - mGap * 3) / 4;
        for (let i = 0; i < visibleMs.length; i++) {
            const ms = visibleMs[i];
            const bx = mx + 44 + i * (mW + mGap);
            const by = msY + 48;
            const claimed = profile.claimedMilestones.includes(ms.id);
            const ready = !claimed && uniqueN >= ms.requiredUnique;
            registerHit(`ms_${ms.id}`, bx, by, mW, 114, () => input.onClaimMilestone(ms.id));
            drawRoundedBox(
                g,
                bx,
                by,
                mW,
                114,
                16,
                claimed ? '#E7E5E4' : ready ? '#DCFCE7' : '#FFFBEB',
                claimed ? '#A8A29E' : ready ? '#10B981' : '#D4A373',
                ready ? 3 : 2
            );
            VfxDraw.drawText(g, `${ms.requiredUnique} 种`, bx + mW * 0.5, by + 12, 'bold 18px', INK, 'transparent', 0, 'center');
            VfxDraw.drawText(g, `+${ms.rewardCoins} 金币`, bx + mW * 0.5, by + 44, 'bold 15px', '#B45309', 'transparent', 0, 'center');
            drawRoundedBox(g, bx + 12, by + 74, mW - 24, 28, 14, claimed ? '#94A3B8' : ready ? '#10B981' : '#D4B896');
            VfxDraw.drawText(
                g,
                claimed ? '已领取' : ready ? '领取!' : `${uniqueN}/${ms.requiredUnique}`,
                bx + mW * 0.5,
                by + 80,
                'bold 13px',
                '#FFFFFF',
                'transparent',
                0,
                'center'
            );
        }
    }

    /** Daily Mini-Missions & Golden Treasure Chest Modal (v4.0 Addictive Daily Loop!). */
    private _drawQuestsModal(g: Laya.Graphics, input: TidyRenderInput): void {
        const { model, registerHit } = input;
        const profile = model.profile;
        const quests = ensureDailyQuests(profile);
        VfxDraw.withAlpha(g, 0.64, () => g.drawRect(0, 0, DESIGN_W, DESIGN_H, '#160D08'));

        const mw = 640;
        const mh = 760;
        const mx = (DESIGN_W - mw) * 0.5;
        const my = (DESIGN_H - mh) * 0.5;

        drawRoundedBox(g, mx, my + 10, mw, mh, 32, 'rgba(0,0,0,0.48)');
        drawRoundedBox(g, mx, my, mw, mh, 32, '#FFF8EB', '#10B981', 5);

        VfxDraw.drawText(g, '每日整理任务', mx + 32, my + 24, 'bold 26px', INK, 'transparent', 0, 'left');
        drawRoundedBox(g, mx + 220, my + 20, 128, 42, 21, '#FEF3C7', '#F59E0B', 2.2);
        const coinTex = this._art.getExtraTexture('coin_stack');
        if (coinTex) g.drawTexture(coinTex, mx + 228, my + 25, 32, 32);
        VfxDraw.drawText(g, `${profile.coins}`, mx + 300, my + 30, 'bold 18px', '#92400E', 'transparent', 0, 'center');

        registerHit('modal_close', mx + mw - 72, my + 18, 52, 52, () => input.onOpenModal('none'));
        drawRoundedBox(g, mx + mw - 72, my + 18, 52, 52, 16, '#FEE2E2', '#EF4444', 2.4);
        g.drawLine(mx + mw - 56, my + 34, mx + mw - 36, my + 54, '#B91C1C', 4);
        g.drawLine(mx + mw - 36, my + 34, mx + mw - 56, my + 54, '#B91C1C', 4);

        // Hero All-Complete Golden Treasure Chest Banner
        const doneCount = quests.filter((q) => q.claimed).length;
        const allClaimedReady = doneCount === 3 && !profile.dailyQuestBonusClaimed;
        const heroY = my + 86;
        drawRoundedBox(
            g,
            mx + 28,
            heroY,
            mw - 56,
            136,
            22,
            allClaimedReady ? '#DCFCE7' : '#FEF3C7',
            allClaimedReady ? '#10B981' : '#F59E0B',
            3
        );
        const chestTex = this._art.getExtraTexture('quest_chest');
        if (chestTex) g.drawTexture(chestTex, mx + 44, heroY + 14, 108, 108);
        VfxDraw.drawText(g, '全任务黄金大宝箱', mx + 166, heroY + 22, 'bold 22px', '#78350F', 'transparent', 0, 'left');
        VfxDraw.drawText(
            g,
            `完成全部 3 项日常再赠 +${DAILY_ALL_QUEST_BONUS_COINS} 金币 (${doneCount}/3)`,
            mx + 166,
            heroY + 56,
            'bold 14.5px',
            '#B45309',
            'transparent',
            0,
            'left'
        );
        registerHit('btn_quest_all_chest', mx + 166, heroY + 84, 210, 38, input.onClaimDailyAllBonus);
        drawRoundedBox(
            g,
            mx + 166,
            heroY + 84,
            210,
            38,
            14,
            profile.dailyQuestBonusClaimed ? '#94A3B8' : allClaimedReady ? '#10B981' : '#D97706',
            INK,
            2
        );
        VfxDraw.drawText(
            g,
            profile.dailyQuestBonusClaimed ? '今日大宝箱已领 ✓' : allClaimedReady ? `立刻开启 +${DAILY_ALL_QUEST_BONUS_COINS}金!` : `进度 ${doneCount}/3 进行中`,
            mx + 271,
            heroY + 94,
            'bold 14.5px',
            '#FFFFFF',
            INK,
            1.4,
            'center'
        );

        // 3 Daily Quest Cards
        const qy0 = heroY + 158;
        const qh = 140;
        const qGap = 16;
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
                22,
                '#FFFFFF',
                q.claimed ? '#CBD5E1' : ready ? '#10B981' : '#D4A373',
                ready ? 3.5 : 2.2
            );
            VfxDraw.drawText(g, q.titleZh, mx + 52, qy + 20, 'bold 19px', INK, 'transparent', 0, 'left');
            VfxDraw.drawText(g, `奖励：+${q.rewardCoins} 金币`, mx + 52, qy + 52, 'bold 15px', '#B45309', 'transparent', 0, 'left');

            // Progress Bar
            const pbW = 330;
            const ratio = Math.min(1, q.progress / Math.max(1, q.target));
            drawRoundedBox(g, mx + 52, qy + 90, pbW, 24, 12, '#EFE5D5', '#C8B094', 1.6);
            if (ratio > 0) {
                drawRoundedBox(g, mx + 54, qy + 92, Math.max(20, (pbW - 4) * ratio), 20, 10, ready || q.claimed ? '#10B981' : '#F59E0B');
            }
            VfxDraw.drawText(g, `${q.progress} / ${q.target}`, mx + 52 + pbW * 0.5, qy + 95, 'bold 13px', INK, '#FFFBEB', 1.4, 'center');

            // Claim CTA
            const btnX = mx + mw - 188;
            registerHit(`quest_${q.id}`, btnX, qy + 42, 138, 56, () => input.onClaimDailyQuest(q.id));
            drawRoundedBox(
                g,
                btnX,
                qy + 42,
                138,
                56,
                16,
                q.claimed ? '#94A3B8' : ready ? '#10B981' : '#E2D5C3',
                ready ? INK : '#A89680',
                2.2
            );
            VfxDraw.drawText(
                g,
                q.claimed ? '已领取 ✓' : ready ? '领取!' : '未完成',
                btnX + 69,
                qy + 61,
                'bold 16.5px',
                q.claimed || ready ? '#FFFFFF' : '#7C5332',
                ready ? INK : 'transparent',
                ready ? 1.5 : 0,
                'center'
            );
        }
    }

    /** 3-Tab Cozy Room, 8 Desk Pets & 6-Booster Loadout Modal (v4.0 Luxury Tabbed Shop!). */
    private _drawRoomModal(g: Laya.Graphics, input: TidyRenderInput): void {
        const { model, registerHit } = input;
        const profile = model.profile;
        VfxDraw.withAlpha(g, 0.64, () => g.drawRect(0, 0, DESIGN_W, DESIGN_H, '#160D08'));

        const mw = 656;
        const mh = 900;
        const mx = (DESIGN_W - mw) * 0.5;
        const my = (DESIGN_H - mh) * 0.5;

        drawRoundedBox(g, mx, my + 10, mw, mh, 32, 'rgba(0,0,0,0.48)');
        drawRoundedBox(g, mx, my, mw, mh, 32, '#FFF8EB', '#F43F5E', 5);

        VfxDraw.drawText(g, '极简小窝工坊', mx + 32, my + 24, 'bold 26px', INK, 'transparent', 0, 'left');
        // Coin Pill + Daily Free Gift (AI Sprites!) + Close X
        drawRoundedBox(g, mx + 226, my + 20, 128, 42, 21, '#FEF3C7', '#F59E0B', 2.2);
        const coinTex = this._art.getExtraTexture('coin_stack');
        if (coinTex) {
            g.drawTexture(coinTex, mx + 234, my + 25, 32, 32);
        } else {
            g.drawCircle(mx + 250, my + 41, 10, '#FACC15', '#92400E', 1.8);
        }
        VfxDraw.drawText(g, `${profile.coins}`, mx + 306, my + 30, 'bold 18px', '#92400E', 'transparent', 0, 'center');

        const giftReady = profile.dailyGiftClaimedDate !== getTodayKey();
        if (giftReady) {
            registerHit('btn_daily_gift', mx + 364, my + 20, 210, 42, input.onClaimDailyGift);
            drawRoundedBox(g, mx + 364, my + 20, 210, 42, 21, '#10B981', INK, 2.2);
            const giftTex = this._art.getExtraTexture('gift_box');
            if (giftTex) {
                g.drawTexture(giftTex, mx + 374, my + 24, 34, 34);
                VfxDraw.drawText(g, '每日免费 +60金', mx + 490, my + 32, 'bold 14.5px', '#FFFFFF', 'transparent', 0, 'center');
            } else {
                VfxDraw.drawText(g, '每日免费 +60金', mx + 469, my + 31, 'bold 15.5px', '#FFFFFF', 'transparent', 0, 'center');
            }
        }

        registerHit('modal_close', mx + mw - 72, my + 18, 52, 52, () => input.onOpenModal('none'));
        drawRoundedBox(g, mx + mw - 72, my + 18, 52, 52, 16, '#FEE2E2', '#EF4444', 2.4);
        g.drawLine(mx + mw - 56, my + 34, mx + mw - 36, my + 54, '#B91C1C', 4);
        g.drawLine(mx + mw - 36, my + 34, mx + mw - 56, my + 54, '#B91C1C', 4);

        // 3 Clean Category Tabs (房间主题 8 / 治愈桌宠 8 / 道具配置 6选3)
        const tabs: Array<{ id: RoomShopTab; label: string; accent: string }> = [
            { id: 'themes', label: `房间主题 (${profile.unlockedThemes.length}/${ROOM_THEMES.length})`, accent: '#F43F5E' },
            { id: 'companions', label: `治愈桌宠 (${profile.unlockedCompanions.length}/${DESK_COMPANIONS.length})`, accent: '#F59E0B' },
            { id: 'loadout', label: '道具配置 (6选3)', accent: '#3B82F6' },
        ];
        const tabY = my + 78;
        const tabW = 192;
        const tabGap = 10;
        const tabX0 = mx + 30;
        for (let i = 0; i < tabs.length; i++) {
            const tb = tabs[i];
            const tx = tabX0 + i * (tabW + tabGap);
            const active = input.roomTab === tb.id;
            registerHit(`room_tab_${tb.id}`, tx, tabY, tabW, 46, () => input.onSetRoomTab(tb.id));
            drawRoundedBox(g, tx, tabY, tabW, 46, 16, active ? tb.accent : '#EFE5D5', active ? INK : '#C8B094', active ? 2.6 : 1.8);
            VfxDraw.drawText(g, tb.label, tx + tabW * 0.5, tabY + 14, 'bold 15px', active ? '#FFFFFF' : '#7C5332', active ? INK : 'transparent', active ? 1.4 : 0, 'center');
        }

        const contentY = tabY + 62;
        const tw = 288;

        if (input.roomTab === 'themes') {
            const page = input.roomPage % 2;
            VfxDraw.drawText(g, page === 0 ? '经典居家系列 (1/2)' : '精选氛围新房 (2/2)', mx + 32, contentY + 4, 'bold 18px', '#7C5332', 'transparent', 0, 'left');
            registerHit('btn_auto_rot', mx + mw - 216, contentY - 2, 184, 34, input.onToggleAutoRotate);
            drawRoundedBox(g, mx + mw - 216, contentY - 2, 184, 34, 17, profile.autoRotateThemes ? '#DCFCE7' : '#EFE5D5', profile.autoRotateThemes ? '#10B981' : '#C8B094', 2);
            VfxDraw.drawText(g, profile.autoRotateThemes ? '每3关轮换: 开' : '每3关轮换: 关', mx + mw - 124, contentY + 7, 'bold 13.5px', profile.autoRotateThemes ? '#047857' : '#7C5332', 'transparent', 0, 'center');

            const slice = ROOM_THEMES.slice(page * 4, page * 4 + 4);
            const th = 266;
            const tx0 = mx + 32;
            const ty0 = contentY + 46;
            for (let i = 0; i < slice.length; i++) {
                const tm = slice[i];
                const tx = tx0 + (i % 2) * (tw + 16);
                const ty = ty0 + Math.floor(i / 2) * (th + 18);
                const owned = profile.unlockedThemes.includes(tm.id);
                const equipped = !profile.autoRotateThemes && profile.equippedTheme === tm.id;
                registerHit(`theme_${tm.id}`, tx, ty, tw, th, () => input.onSelectTheme(tm.id));

                drawRoundedBox(g, tx, ty, tw, th, 22, '#FFFFFF', equipped ? '#10B981' : tm.accentHex, equipped ? 3.8 : 2.4);
                const dTex = this._art.getDeskTexture(tm.id);
                if (dTex) g.drawTexture(dTex, tx + 14, ty + 14, 118, 166);
                else drawRoundedBox(g, tx + 14, ty + 14, 118, 166, 12, tm.woodBase);
                drawRoundedBox(g, tx + 14, ty + 14, 118, 166, 10, undefined, INK, 2);

                VfxDraw.drawText(g, tm.nameZh, tx + 144, ty + 28, 'bold 21px', INK, 'transparent', 0, 'left');
                VfxDraw.drawText(g, tm.subtitleZh.slice(0, 7), tx + 144, ty + 66, 'bold 13px', '#7C5332', 'transparent', 0, 'left');
                VfxDraw.drawText(g, tm.subtitleZh.slice(7), tx + 144, ty + 88, 'bold 13px', '#7C5332', 'transparent', 0, 'left');
                const moodLbl = tm.ambientMood === 'sakura' ? '飘落樱花特效' : tm.ambientMood === 'stars' ? '星尘微光特效' : '暖阳微尘光感';
                drawRoundedBox(g, tx + 144, ty + 124, 126, 28, 12, '#FEF3C7', '#E7C89C', 1.6);
                VfxDraw.drawText(g, moodLbl, tx + 207, ty + 131, 'bold 12px', '#B45309', 'transparent', 0, 'center');

                const btnCol = equipped ? '#10B981' : owned ? '#3B82F6' : profile.coins >= tm.costCoins ? '#F59E0B' : '#94A3B8';
                drawRoundedBox(g, tx + 20, ty + 200, tw - 40, 48, 16, btnCol, INK, 2.2);
                const btnLbl = equipped ? '使用中 ✓' : owned ? '点击铺上此桌面' : `${tm.costCoins} 金币解锁`;
                VfxDraw.drawText(g, btnLbl, tx + tw * 0.5, ty + 214, 'bold 16.5px', '#FFFFFF', INK, 1.5, 'center');
            }

            // Bottom Page Switcher Bar
            this._drawRoomPager(g, mx, my + mh - 74, mw, page, input);
        } else if (input.roomTab === 'companions') {
            const page = input.roomPage % 2;
            VfxDraw.drawText(
                g,
                page === 0 ? '初代治愈桌宠 (1/2 · 附永久增益)' : '新星治愈桌宠 (2/2 · 附强力增益)',
                mx + 32,
                contentY + 4,
                'bold 17.5px',
                '#7C5332',
                'transparent',
                0,
                'left'
            );

            const slice = DESK_COMPANIONS.slice(page * 4, page * 4 + 4);
            const ch = 266;
            const tx0 = mx + 32;
            const ty0 = contentY + 46;
            for (let i = 0; i < slice.length; i++) {
                const cp = slice[i];
                const cx = tx0 + (i % 2) * (tw + 16);
                const cy = ty0 + Math.floor(i / 2) * (ch + 18);
                const owned = profile.unlockedCompanions.includes(cp.id);
                const equipped = profile.equippedCompanion === cp.id;
                registerHit(`comp_${cp.id}`, cx, cy, tw, ch, () => input.onSelectCompanion(cp.id));

                drawRoundedBox(g, cx, cy, tw, ch, 22, '#FFFFFF', equipped ? '#10B981' : '#D4A373', equipped ? 3.8 : 2.4);
                drawRoundedBox(g, cx + tw * 0.5 - 56, cy + 16, 112, 112, 22, '#FEF3C7', '#E7C89C', 2);
                const cTex = this._art.getCompanionTexture(cp.id);
                if (cTex) g.drawTexture(cTex, cx + tw * 0.5 - 50, cy + 22, 100, 100);

                VfxDraw.drawText(g, cp.nameZh, cx + tw * 0.5, cy + 138, 'bold 19px', INK, 'transparent', 0, 'center');
                VfxDraw.drawText(g, cp.perkZh, cx + tw * 0.5, cy + 168, 'bold 13px', '#B45309', 'transparent', 0, 'center');

                const btnCol = equipped ? '#10B981' : owned ? '#3B82F6' : profile.coins >= cp.costCoins ? '#F59E0B' : '#94A3B8';
                drawRoundedBox(g, cx + 24, cy + 202, tw - 48, 46, 15, btnCol, INK, 2.2);
                const btnLbl = equipped ? '已放置桌面 ✓' : owned ? '点击放上桌面' : `${cp.costCoins} 金币领养`;
                VfxDraw.drawText(g, btnLbl, cx + tw * 0.5, cy + 215, 'bold 16px', '#FFFFFF', INK, 1.5, 'center');
            }

            this._drawRoomPager(g, mx, my + mh - 74, mw, page, input);
        } else {
            // Tab 3: Tactical 6-Booster Loadout Customizer!
            VfxDraw.drawText(g, '当前局内 3 格道具栏（先选槽位，再点下方道具替换）', mx + 32, contentY + 2, 'bold 16.5px', '#7C5332', 'transparent', 0, 'left');

            const slotW = 186;
            const slotGap = 16;
            const sx0 = mx + 32;
            const sy0 = contentY + 38;
            for (let s = 0; s < 3; s++) {
                const slot = s as 0 | 1 | 2;
                const kind = profile.propLoadout[slot];
                const spec = PROP_CATALOG[kind];
                const sx = sx0 + s * (slotW + slotGap);
                const selected = input.selectedLoadoutSlot === slot;
                registerHit(`loadout_slot_${slot}`, sx, sy0, slotW, 118, () => input.onSelectLoadoutSlot(slot));
                drawRoundedBox(g, sx, sy0, slotW, 118, 20, selected ? '#EFF6FF' : '#FFFFFF', selected ? '#2563EB' : spec.accentHex, selected ? 4 : 2.4);
                const bTex = this._art.getBoosterTexture(kind);
                if (bTex) g.drawTexture(bTex, sx + slotW * 0.5 - 32, sy0 + 10, 64, 64);
                VfxDraw.drawText(g, `槽位${s + 1} · ${spec.labelZh}`, sx + slotW * 0.5, sy0 + 82, 'bold 16px', INK, 'transparent', 0, 'center');
            }

            VfxDraw.drawText(g, '全部 6 种战术道具库（全部免费解锁，随心搭配）', mx + 32, sy0 + 140, 'bold 17px', '#7C5332', 'transparent', 0, 'left');

            const gridY = sy0 + 176;
            const gh = 148;
            const gGap = 16;
            for (let i = 0; i < ALL_PROP_KINDS.length; i++) {
                const pk = ALL_PROP_KINDS[i];
                const spec = PROP_CATALOG[pk];
                const gx = mx + 32 + (i % 2) * (tw + 16);
                const gy = gridY + Math.floor(i / 2) * (gh + gGap);
                const equippedSlot = profile.propLoadout.indexOf(pk);
                registerHit(`loadout_pick_${pk}`, gx, gy, tw, gh, () => input.onEquipLoadoutProp(pk));

                drawRoundedBox(g, gx, gy, tw, gh, 20, '#FFFFFF', equippedSlot >= 0 ? '#10B981' : spec.accentHex, equippedSlot >= 0 ? 3.5 : 2.2);
                drawRoundedBox(g, gx + 14, gy + 24, 84, 84, 18, '#FEF3C7', '#E7C89C', 1.8);
                const bTex = this._art.getBoosterTexture(pk);
                if (bTex) g.drawTexture(bTex, gx + 20, gy + 30, 72, 72);

                const [line1, line2] = spec.descZh.split('|');
                VfxDraw.drawText(g, spec.labelZh, gx + 112, gy + 20, 'bold 20px', INK, 'transparent', 0, 'left');
                VfxDraw.drawText(g, line1 ?? '', gx + 112, gy + 52, 'bold 12.5px', '#7C5332', 'transparent', 0, 'left');
                VfxDraw.drawText(g, line2 ?? '', gx + 112, gy + 72, 'bold 12.5px', '#7C5332', 'transparent', 0, 'left');

                drawRoundedBox(g, gx + 112, gy + 100, 156, 34, 12, equippedSlot >= 0 ? '#10B981' : '#3B82F6', INK, 1.8);
                VfxDraw.drawText(
                    g,
                    equippedSlot >= 0 ? `已装备于槽位${equippedSlot + 1}` : `装备至槽位${input.selectedLoadoutSlot + 1}`,
                    gx + 190,
                    gy + 109,
                    'bold 13.5px',
                    '#FFFFFF',
                    INK,
                    1.2,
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
        const bw = 188;
        const bx0 = mx + (mw - (bw * 2 + 24)) * 0.5;
        input.registerHit('room_page_0', bx0, py, bw, 46, () => input.onSetRoomPage(0));
        drawRoundedBox(g, bx0, py, bw, 46, 16, page === 0 ? '#F43F5E' : '#EFE5D5', page === 0 ? INK : '#C8B094', 2.2);
        VfxDraw.drawText(g, '◀ 第 1 页', bx0 + bw * 0.5, py + 13, 'bold 16px', page === 0 ? '#FFFFFF' : '#7C5332', 'transparent', 0, 'center');

        input.registerHit('room_page_1', bx0 + bw + 24, py, bw, 46, () => input.onSetRoomPage(1));
        drawRoundedBox(g, bx0 + bw + 24, py, bw, 46, 16, page === 1 ? '#F43F5E' : '#EFE5D5', page === 1 ? INK : '#C8B094', 2.2);
        VfxDraw.drawText(g, '第 2 页 ▶', bx0 + bw + 24 + bw * 0.5, py + 13, 'bold 16px', page === 1 ? '#FFFFFF' : '#7C5332', 'transparent', 0, 'center');
    }

    private _drawPauseModal(g: Laya.Graphics, input: TidyRenderInput): void {
        VfxDraw.withAlpha(g, 0.58, () => g.drawRect(0, 0, DESIGN_W, DESIGN_H, '#160D08'));
        const mw = 520;
        const mh = 510;
        const mx = (DESIGN_W - mw) * 0.5;
        const my = (DESIGN_H - mh) * 0.5;

        drawRoundedBox(g, mx, my + 8, mw, mh, 28, 'rgba(0,0,0,0.45)');
        drawRoundedBox(g, mx, my, mw, mh, 28, '#FFF8EB', '#925B34', 4.5);
        VfxDraw.drawText(g, '游戏暂停', DESIGN_W * 0.5, my + 30, 'bold 30px', INK, 'transparent', 0, 'center');

        const bw = 384;
        const bx = (DESIGN_W - bw) * 0.5;
        input.registerHit('btn_resume', bx, my + 98, bw, 66, input.onTogglePause);
        this._drawJuicyButton(g, bx, my + 98, bw, 66, '继续整理', '#10B981', '#047857', input.pressedId === 'btn_resume', 23);

        input.registerHit('btn_pause_restart', bx, my + 180, bw, 66, input.onRestartLevel);
        this._drawJuicyButton(g, bx, my + 180, bw, 66, '重玩本关', '#F59E0B', '#B45309', input.pressedId === 'btn_pause_restart', 22);

        // Triple Tactile Settings Row (SFX + Cozy Lo-Fi BGM + Haptics!)
        const thirdW = (bw - 20) / 3;
        input.registerHit('btn_pause_mute', bx, my + 264, thirdW, 62, input.onToggleMute);
        this._drawJuicyButton(
            g,
            bx,
            my + 264,
            thirdW,
            62,
            input.model.profile.muted ? '音效:关' : '音效:开',
            input.model.profile.muted ? '#64748B' : '#3B82F6',
            input.model.profile.muted ? '#334155' : '#1D4ED8',
            input.pressedId === 'btn_pause_mute',
            16
        );

        input.registerHit('btn_pause_bgm', bx + thirdW + 10, my + 264, thirdW, 62, input.onToggleBgm);
        this._drawJuicyButton(
            g,
            bx + thirdW + 10,
            my + 264,
            thirdW,
            62,
            input.model.profile.bgmEnabled ? '音乐:开' : '音乐:关',
            input.model.profile.bgmEnabled ? '#3B82F6' : '#64748B',
            input.model.profile.bgmEnabled ? '#1D4ED8' : '#334155',
            input.pressedId === 'btn_pause_bgm',
            16
        );

        input.registerHit('btn_pause_haptics', bx + (thirdW + 10) * 2, my + 264, thirdW, 62, input.onToggleHaptics);
        this._drawJuicyButton(
            g,
            bx + (thirdW + 10) * 2,
            my + 264,
            thirdW,
            62,
            input.model.profile.hapticsEnabled ? '震动:开' : '震动:关',
            input.model.profile.hapticsEnabled ? '#10B981' : '#64748B',
            input.model.profile.hapticsEnabled ? '#047857' : '#334155',
            input.pressedId === 'btn_pause_haptics',
            16
        );

        input.registerHit('btn_pause_loadout', bx, my + 346, bw, 58, () => {
            input.onSetRoomTab('loadout');
            input.onOpenModal('room');
        });
        this._drawJuicyButton(g, bx, my + 346, bw, 58, '配置战术道具组 (6选3)', '#8B5CF6', '#5B21B6', input.pressedId === 'btn_pause_loadout', 18.5);

        input.registerHit('btn_pause_home', bx, my + 418, bw, 58, input.onReturnTitle);
        this._drawJuicyButton(g, bx, my + 418, bw, 58, '返回主界面 / 小窝工坊', '#94A3B8', '#475569', input.pressedId === 'btn_pause_home', 18.5);
    }

    private _drawClutchReviveModal(g: Laya.Graphics, input: TidyRenderInput): void {
        const { model, registerHit } = input;
        const isHoldFull = model.failReason === 'hold_full';
        VfxDraw.withAlpha(g, 0.64, () => g.drawRect(0, 0, DESIGN_W, DESIGN_H, '#160D08'));
        const mw = 570;
        const mh = 430;
        const mx = (DESIGN_W - mw) * 0.5;
        const my = (DESIGN_H - mh) * 0.5;

        drawRoundedBox(g, mx, my + 10, mw, mh, 30, 'rgba(0,0,0,0.5)');
        drawRoundedBox(g, mx, my, mw, mh, 30, '#FFF8EB', '#F59E0B', 5);

        drawRoundedBox(g, DESIGN_W * 0.5 - 205, my - 26, 410, 56, 28, '#EF4444', INK, 3.5);
        const topTitle = isHoldFull ? '暂存槽满啦！差一点翻盘！' : `只差最后 ${model.getRemainingCount()} 件！`;
        VfxDraw.drawText(g, topTitle, DESIGN_W * 0.5, my - 12, 'bold 25px', '#FFFFFF', INK, 2.6, 'center');

        drawRoundedBox(g, mx + 36, my + 56, mw - 72, 134, 20, '#FEF3C7', '#F59E0B', 2.5);
        VfxDraw.drawText(g, isHoldFull ? '一键清槽救援礼包' : '压哨救援大礼包', DESIGN_W * 0.5, my + 74, 'bold 22px', '#92400E', 'transparent', 0, 'center');
        VfxDraw.drawText(
            g,
            isHoldFull ? '清空全部暂存槽  &  立刻赠送 4.5s 狂热吸尘！' : '+ 15 秒倒计时  &  立刻赠送 4.5s 狂热吸尘！',
            DESIGN_W * 0.5,
            my + 112,
            'bold 17.5px',
            '#B45309',
            'transparent',
            0,
            'center'
        );
        VfxDraw.drawText(g, '绝境清槽，稳拿三星通关！', DESIGN_W * 0.5, my + 148, 'bold 15px', '#78350F', 'transparent', 0, 'center');

        const bw = 446;
        const bx = (DESIGN_W - bw) * 0.5;
        registerHit('btn_revive_ad', bx, my + 216, bw, 80, input.onWatchReviveAd);
        this._drawJuicyButton(
            g,
            bx,
            my + 216,
            bw,
            80,
            isHoldFull ? '清空暂存槽 + 狂热吸尘' : '加时15秒 + 狂热吸尘',
            '#F59E0B',
            '#B45309',
            input.pressedId === 'btn_revive_ad',
            22.5,
            true
        );

        registerHit('btn_revive_decline', bx + 44, my + 320, bw - 88, 60, input.onDeclineRevive);
        this._drawJuicyButton(g, bx + 44, my + 320, bw - 88, 60, '放弃并重新挑战', '#94A3B8', '#475569', input.pressedId === 'btn_revive_decline', 18);
    }

    private _drawVictoryModal(g: Laya.Graphics, input: TidyRenderInput): void {
        const { model, victoryRevealSec, registerHit } = input;
        VfxDraw.withAlpha(g, 0.60, () => g.drawRect(0, 0, DESIGN_W, DESIGN_H, '#160D08'));
        const mw = 590;
        const mh = 636;
        const mx = (DESIGN_W - mw) * 0.5;
        const my = (DESIGN_H - mh) * 0.5;

        drawRoundedBox(g, mx, my + 10, mw, mh, 32, 'rgba(0,0,0,0.48)');
        drawRoundedBox(g, mx, my, mw, mh, 32, '#FFF8EB', '#10B981', 5);

        const titleLbl = model.mode === 'daily' ? '每日挑战 完美清空！' : `第 ${model.level} 关 完美清空！`;
        drawRoundedBox(g, DESIGN_W * 0.5 - 204, my - 28, 408, 60, 30, '#10B981', INK, 4);
        VfxDraw.drawText(g, titleLbl, DESIGN_W * 0.5, my - 13, 'bold 27px', '#FFFFFF', INK, 2.8, 'center');

        const starY = my + 96;
        const rosetteTex = this._art.getExtraTexture('trophy_rosette');
        if (rosetteTex && model.lastStars === 3) {
            const pop = Math.min(1, victoryRevealSec * 3.5);
            const rsz = 132 * (0.7 + 0.3 * pop);
            g.drawTexture(rosetteTex, DESIGN_W * 0.5 - rsz * 0.5, starY - rsz * 0.5 - 2, rsz, rsz);
        } else {
            for (let s = 0; s < 3; s++) {
                const sx = DESIGN_W * 0.5 + (s - 1) * 106;
                const sy = starY + (s === 1 ? -14 : 4);
                const lit = s < model.lastStars && victoryRevealSec >= s * 0.16;
                const pop = lit ? 1 + Math.max(0, 1 - (victoryRevealSec - s * 0.16) * 5) * 0.35 : 0.92;
                this._drawStar(g, sx, sy, 40 * pop, lit ? '#FACC15' : '#E2D5C3', lit ? '#92400E' : '#A89680');
            }
        }

        drawRoundedBox(g, mx + 36, my + 166, mw - 72, 146, 20, '#FEF3C7', '#D4A373', 2.4);
        const ratioPct = Math.round((model.timeLeftSec / Math.max(1, model.maxTimeSec)) * 100);
        const s3Sec = Math.ceil(model.maxTimeSec * model.blueprint.star3Ratio);
        const starGapStr =
            model.lastStars < 3
                ? ` · 距3★差 ${Math.max(1, s3Sec - Math.floor(model.timeLeftSec))}s`
                : ' · 完美3★!';
        VfxDraw.drawText(g, `本关得分：${model.score}`, DESIGN_W * 0.5, my + 182, 'bold 23px', INK, 'transparent', 0, 'center');
        VfxDraw.drawText(
            g,
            `最高连击 ×${model.maxComboRun}  ·  余 ${Math.ceil(model.timeLeftSec)}s (${ratioPct}%)${starGapStr}`,
            DESIGN_W * 0.5,
            my + 216,
            'bold 14.5px',
            '#7C5332',
            'transparent',
            0,
            'center'
        );
        const coinLine = `获得金币：+${model.lastCoinsEarned}${model.doubleClaimedThisLevel ? ' (已翻倍!)' : ''}`;
        VfxDraw.drawText(g, coinLine, DESIGN_W * 0.5, my + 247, 'bold 19px', '#B45309', 'transparent', 0, 'center');

        if (model.mode === 'daily') {
            const rank = computeDailyPercentile(model.score, model.timeLeftSec / Math.max(1, model.maxTimeSec));
            VfxDraw.drawText(
                g,
                `今日 ${rank.grade} 级收纳大师 · 超越全服 ${rank.pct}% 玩家!`,
                DESIGN_W * 0.5,
                my + 279,
                'bold 14.5px',
                '#1D4ED8',
                'transparent',
                0,
                'center'
            );
        } else if (model.lastStreakBonusCoins > 0) {
            VfxDraw.drawText(
                g,
                `连胜 ×${model.profile.winStreak} 火焰加成：已额外赠 +${model.lastStreakBonusCoins} 金币!`,
                DESIGN_W * 0.5,
                my + 279,
                'bold 14.5px',
                '#DC2626',
                'transparent',
                0,
                'center'
            );
        } else {
            VfxDraw.drawText(
                g,
                `连胜进度：已连胜 ${Math.max(1, model.profile.winStreak)} 关（2连胜起赠额外金币）`,
                DESIGN_W * 0.5,
                my + 279,
                'bold 13.5px',
                '#92400E',
                'transparent',
                0,
                'center'
            );
        }

        const bw = 446;
        const bx = (DESIGN_W - bw) * 0.5;
        if (!model.doubleClaimedThisLevel) {
            registerHit('btn_double_coins', bx, my + 328, bw, 72, input.onClaimDoubleCoins);
            this._drawJuicyButton(
                g,
                bx,
                my + 328,
                bw,
                72,
                `双倍金币领取 (+${model.lastCoinsEarned})`,
                '#F59E0B',
                '#B45309',
                input.pressedId === 'btn_double_coins',
                21,
                true
            );
        }

        const nextY = model.doubleClaimedThisLevel ? my + 344 : my + 418;
        registerHit('btn_next_level', bx, nextY, bw, 80, model.mode === 'daily' ? input.onReturnTitle : input.onNextLevel);
        const upBp = model.mode === 'daily' ? null : computeLevelBlueprint(model.level + 1, 'campaign');
        const upTier = upBp ? DIFFICULTY_TIER_MAP[upBp.difficultyTier] : null;
        const upForm = upBp ? BOARD_FORMATION_MAP[upBp.formation] : null;
        const nextBtnFill =
            upBp?.difficultyTier === 'elite'
                ? '#E11D48'
                : upBp?.difficultyTier === 'hard'
                  ? '#EA580C'
                  : upBp?.isFiesta
                    ? '#D97706'
                    : '#10B981';
        const nextBtnLip =
            upBp?.difficultyTier === 'elite'
                ? '#9F1239'
                : upBp?.difficultyTier === 'hard'
                  ? '#9A3412'
                  : upBp?.isFiesta
                    ? '#92400E'
                    : '#047857';
        const nextBtnLabel =
            model.mode === 'daily'
                ? '返回主界面'
                : upBp?.isFiesta
                  ? `进入第 ${model.level + 1} 关 · 杂物节`
                  : upBp?.difficultyTier === 'elite'
                    ? `挑战第 ${model.level + 1} 关 · 精英`
                    : upBp?.difficultyTier === 'hard'
                      ? `挑战第 ${model.level + 1} 关 · 困难`
                      : `挑战第 ${model.level + 1} 关`;
        this._drawJuicyButton(
            g,
            bx,
            nextY,
            bw,
            80,
            nextBtnLabel,
            nextBtnFill,
            nextBtnLip,
            input.pressedId === 'btn_next_level',
            24
        );
        if (upBp && upTier && upForm) {
            const upTag =
                upTier.coinMult > 1
                    ? `${upForm.shortNameZh} · ${upTier.coinMult}×金币`
                    : `${upTier.shortTagZh} · ${upForm.shortNameZh}`;
            drawRoundedBox(g, bx + bw - 148, nextY - 12, 140, 24, 12, '#FFFBEB', upTier.accentHex, 2.2);
            VfxDraw.drawText(g, upTag, bx + bw - 78, nextY - 8, 'bold 11.5px', '#78350F', 'transparent', 0, 'center');
        }

        // Subtle secondary quick link + Next Fiesta / Rank motivation teaser!
        const nextFiestaIn = 5 - (model.level % 5);
        const rankInfo = getMasteryRank(model.profile.totalStars);
        const goalHint = rankInfo.nextTitleZh
            ? `距「${rankInfo.nextTitleZh}」差 ★${rankInfo.starsToNext}  ·  距超级杂物节 ${nextFiestaIn} 关`
            : `已达最高段位「${rankInfo.titleZh}」 · 距超级杂物节 ${nextFiestaIn} 关`;
        VfxDraw.drawText(g, goalHint, DESIGN_W * 0.5, my + mh - 96, 'bold 13.5px', '#92400E', 'transparent', 0, 'center');

        registerHit('btn_win_room', bx + 76, my + mh - 66, bw - 152, 44, () => {
            input.onReturnTitle();
            input.onOpenModal('room');
        });
        drawRoundedBox(g, bx + 76, my + mh - 66, bw - 152, 44, 22, '#FFF1F2', '#F43F5E', 2);
        VfxDraw.drawText(g, '前往小窝工坊解锁新房间 →', DESIGN_W * 0.5, my + mh - 53, 'bold 15.5px', '#BE123C', 'transparent', 0, 'center');
    }

    private _drawFailModal(g: Laya.Graphics, input: TidyRenderInput): void {
        const { model, registerHit } = input;
        VfxDraw.withAlpha(g, 0.62, () => g.drawRect(0, 0, DESIGN_W, DESIGN_H, '#160D08'));
        const mw = 556;
        const mh = 492;
        const mx = (DESIGN_W - mw) * 0.5;
        const my = (DESIGN_H - mh) * 0.5;

        drawRoundedBox(g, mx, my + 10, mw, mh, 30, 'rgba(0,0,0,0.48)');
        drawRoundedBox(g, mx, my, mw, mh, 30, '#FFF8EB', '#EF4444', 5);

        drawRoundedBox(g, DESIGN_W * 0.5 - 170, my - 26, 340, 56, 28, '#EF4444', INK, 3.5);
        const failTitle = model.failReason === 'hold_full' ? '暂存槽已满！就差一点！' : '时间到！就差一点！';
        VfxDraw.drawText(g, failTitle, DESIGN_W * 0.5, my - 12, 'bold 24px', '#FFFFFF', INK, 2.6, 'center');

        // Crisp Visual Progress Bar showing how close the player got!
        const pct = Math.round(model.getCompletionRatio() * 100);
        const rem = model.getRemainingCount();
        VfxDraw.drawText(g, `已整理 ${pct}%  ·  仅剩 ${rem} 件杂物`, DESIGN_W * 0.5, my + 56, 'bold 21px', INK, 'transparent', 0, 'center');
        const pbW = mw - 96;
        const pbX = mx + 48;
        const pbY = my + 92;
        drawRoundedBox(g, pbX, pbY, pbW, 20, 10, '#E7E5E4', '#C8B094', 2);
        if (pct > 0) {
            const fillW = Math.max(20, (pbW - 4) * (pct / 100));
            drawRoundedBox(g, pbX + 2, pbY + 2, fillW, 16, 8, pct >= 80 ? '#10B981' : '#F59E0B');
        }

        // Context-Aware Diagnostic Tactical Coaching Card
        drawRoundedBox(g, mx + 36, my + 126, mw - 72, 94, 18, '#FEF3C7', '#D4A373', 2.2);
        VfxDraw.drawText(g, `本局得分 ${model.score} · 最高连击 ×${model.maxComboRun}`, DESIGN_W * 0.5, my + 138, 'bold 16px', '#7C5332', 'transparent', 0, 'center');
        VfxDraw.drawText(g, model.getFailDiagnosticTip(), DESIGN_W * 0.5, my + 168, 'bold 14px', '#B45309', 'transparent', 0, 'center');

        // Encouraging DDA Next-Try Mercy Preview on Campaign retries!
        if (model.mode === 'campaign') {
            const nextFails = model.profile.lastFailedLevel === model.level ? (model.profile.consecutiveFailsOnLevel ?? 0) : 0;
            const ddaMsg =
                nextFails >= 2
                    ? '下局触发暖心护航：自动赠 +6s + 15%狂热 + 破重胶带!'
                    : '下局触发暖心护航：自动赠 +3s + 关键件上浮!';
            VfxDraw.drawText(g, ddaMsg, DESIGN_W * 0.5, my + 195, 'bold 13px', '#047857', 'transparent', 0, 'center');
        }

        const bw = 420;
        const bx = (DESIGN_W - bw) * 0.5;
        registerHit('btn_fail_retry', bx, my + 244, bw, 82, input.onRestartLevel);
        this._drawJuicyButton(g, bx, my + 244, bw, 82, '带着护航再来一局', '#10B981', '#047857', input.pressedId === 'btn_fail_retry', 24);

        registerHit('btn_fail_loadout', bx + 24, my + 344, bw - 48, 54, () => {
            input.onSetRoomTab('loadout');
            input.onOpenModal('room');
        });
        this._drawJuicyButton(g, bx + 24, my + 344, bw - 48, 54, '调整道具组 (震散/冻时/风暴)', '#8B5CF6', '#5B21B6', input.pressedId === 'btn_fail_loadout', 17.5);

        registerHit('btn_fail_home', bx + 64, my + 414, bw - 128, 52, input.onReturnTitle);
        this._drawJuicyButton(g, bx + 64, my + 414, bw - 128, 52, '返回主界面', '#94A3B8', '#475569', input.pressedId === 'btn_fail_home', 17.5);
    }

    private _drawStar(g: Laya.Graphics, cx: number, cy: number, r: number, fill: string, stroke: string): void {
        const pts: number[] = [];
        for (let i = 0; i < 10; i++) {
            const a = (i * Math.PI) / 5 - Math.PI * 0.5;
            const rad = i % 2 === 0 ? r : r * 0.45;
            pts.push(Math.cos(a) * rad, Math.sin(a) * rad);
        }
        g.drawPoly(cx, cy, pts, fill, stroke, 3.2);
    }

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
        withPlayBadge = false
    ): void {
        const dy = pressed ? 4 : 0;
        drawRoundedBox(g, x, y + 6, w, h - 2, 22, lipHex, INK, 3);
        drawRoundedBox(g, x, y + dy, w, h - 6, 22, fillHex, INK, 3);
        VfxDraw.withAlpha(g, 0.25, () => {
            drawRoundedBox(g, x + 14, y + dy + 6, w - 28, Math.max(12, h * 0.26), 10, '#FFFFFF');
        });
        if (withPlayBadge) {
            const bx = x + 38;
            const by = y + dy + (h - 6) * 0.5;
            g.drawCircle(bx, by, 16, '#FFFBEB', INK, 2.4);
            g.drawPoly(bx + 2, by, [-5, -7, 8, 0, -5, 7], '#D97706');
            VfxDraw.drawText(g, label, x + w * 0.5 + 14, y + dy + (h - 6 - fontSize) * 0.5 - 2, `bold ${fontSize}px`, '#FFFFFF', INK, 2.4, 'center');
        } else {
            VfxDraw.drawText(g, label, x + w * 0.5, y + dy + (h - 6 - fontSize) * 0.5 - 2, `bold ${fontSize}px`, '#FFFFFF', INK, 2.4, 'center');
        }
    }

    public dispose(): void {
        this._art.dispose();
    }
}
