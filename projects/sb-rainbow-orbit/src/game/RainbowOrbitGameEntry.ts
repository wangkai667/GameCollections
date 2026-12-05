import { BaseGameEntry } from '../framework/core/BaseGameEntry';
import { IPlatformAdapter } from '../framework/interfaces/IPlatformAdapter';
import { StageViewport } from '../framework/mvp/StageViewport';
import {
    easeOutBack,
    hexPoly,
    roundRectPath,
    UiButtonSpring,
    UiFeedbackState,
    UiIconAtlas,
    UiIcons,
    UiMicroAudio,
} from '../framework/mvp/UiKit';
import { VfxDraw } from '../framework/mvp/VfxDraw';
import { TextureAtlasManager } from '../framework/resource/TextureAtlasManager';
import {
    CrystalHazard,
    getCrystalPos,
    GravityPlanet,
    INK_COLORS,
    InkKind,
    InkStroke,
    ORBIT_BALL_RADIUS,
    ORBIT_FIXED_DT,
    ORBIT_LEVELS,
    ORBIT_MAX_FRAME_DT,
    PlatformBlock,
    PreviewData,
    RainbowOrbitAudio,
    RainbowOrbitModel,
    SwitchGate,
    Vec2,
    WindZone,
    WormholePair,
} from './RainbowOrbitModel';
import {
    generateSolvedOrbitLevel,
    getCampaignHintStroke,
    getTodayDailySeed,
    OrbitDifficultyProfile,
} from './OrbitLevelGenerator';

const W = StageViewport.WIDTH;
const H = StageViewport.HEIGHT;

interface PastelSpark {
    active: boolean;
    kind: 'dot' | 'droplet' | 'star';
    x: number;
    y: number;
    vx: number;
    vy: number;
    gravity: number;
    drag: number;
    rot: number;
    vRot: number;
    color: string;
    size: number;
    life: number;
    maxLife: number;
}

interface StarMagnetPop {
    active: boolean;
    startX: number;
    startY: number;
    x: number;
    y: number;
    life: number;
    maxLife: number;
}

interface BurstRing {
    active: boolean;
    x: number;
    y: number;
    r: number;
    maxR: number;
    color: string;
    life: number;
    maxLife: number;
}

const LAUNCH_ANTICIPATION_DUR = 0.11;
const CELEBRATION_SLOWMO_DUR = 0.22;
const CELEBRATION_SLOWMO_SCALE = 0.42;
const CONFETTI_PALETTE = ['#FDE047', '#F472B6', '#38BDF8', '#34D399', '#A78BFA', '#FB923C'] as const;

const RAINBOW_MANIFEST: Record<string, string> = {
    saturn_bg: './assets/textures/saturn_bg_3d.png',
    purple_plat: './assets/textures/purple_platform_3d.png',
    pink_cloud: './assets/textures/pink_cloud_3d.png',
    sunny_planet: './assets/textures/sunny_planet_3d.png',
    gravity_planet: './assets/textures/gravity_planet_3d.png',
    repel_planet: './assets/textures/repel_planet_3d.png',
    crystal: './assets/textures/crystal_3d.png',
    buddy_idle_0: './assets/textures/buddy_idle_f0.png',
    buddy_idle_1: './assets/textures/buddy_idle_f1.png',
    buddy_idle_2: './assets/textures/buddy_idle_f2.png',
    buddy_idle_3: './assets/textures/buddy_idle_f3.png',
    buddy_jump_0: './assets/textures/buddy_jump_f0.png',
    buddy_jump_1: './assets/textures/buddy_jump_f1.png',
    buddy_jump_2: './assets/textures/buddy_jump_f2.png',
    buddy_jump_3: './assets/textures/buddy_jump_f3.png',
    buddy_jump_4: './assets/textures/buddy_jump_f4.png',
    buddy_jump_5: './assets/textures/buddy_jump_f5.png',
};

// Minimalist Ceramic / Airy Cloud-Puzzle Palette (Monument Valley × Kirby × Alto's Odyssey)
const CERAMIC_WHITE = '#FFFFFF';
const CERAMIC_INK = '#4C3B78';
const CERAMIC_BORDER = '#D2C4F0';
const CERAMIC_MUTED = '#7C6BA6';
const CERAMIC_CORAL = '#FB7185';
const CERAMIC_MINT = '#34D399';
const CERAMIC_SKY = '#38BDF8';
const CERAMIC_GOLD = '#F59E0B';

// Top Bar (Single Clean Airy Row: y = 14..54)
const TOP_CY = 34;
const TOP_LEFT_X = 18;
const TOP_LEFT_Y = 14;
const TOP_LEFT_W = 256;
const TOP_LEFT_H = 40;
const TOP_GRID_HIT_W = 136;

const INK_PILL_W = 244;
const INK_PILL_H = 38;
const INK_PILL_X = W * 0.5 - INK_PILL_W * 0.5;
const INK_PILL_Y = 15;

const HINT_BTN_X = W - 208;
const HINT_BTN_Y = TOP_CY;
const HINT_BTN_R = 19;

const MODE_PILL_X = W - 174;
const MODE_PILL_Y = 15;
const MODE_PILL_W = 96;
const MODE_PILL_H = 38;

const SOUND_BTN_X = W - 38;
const SOUND_BTN_Y = TOP_CY;
const SOUND_BTN_R = 19;

// Bottom-Center: Floating Artist Palette Pill + Clean Circular Play/Stop Button Beside It
const DOCK_CY = H - 46;
const DOCK_BTN_R = 22;
const DOCK_BTN_STEP = 56;
const DOCK_PILL_W = 356;
const DOCK_PILL_H = 64;
const DOCK_PILL_X = 424;
const DOCK_PILL_Y = DOCK_CY - DOCK_PILL_H * 0.5;
const DOCK_BTN_X0 = DOCK_PILL_X + 38;

const PLAY_BTN_X = 825;
const PLAY_BTN_Y = DOCK_CY;
const PLAY_BTN_R = 31;

// Ultra-Compact Stalled Prompt Pill ([Space] + Reset Icon)
const STALL_PILL_W = 104;
const STALL_PILL_H = 32;
const STALL_PILL_X = W * 0.5 - STALL_PILL_W * 0.5;
const STALL_PILL_Y = DOCK_PILL_Y - 44;

// Level Select Modal (Feather-Light Single Frosted Ceramic Card)
const MENU_W = 832;
const MENU_H = 356;
const MENU_X = W * 0.5 - MENU_W * 0.5;
const MENU_Y = 164;
const MENU_CARD_W = 144;
const MENU_CARD_H = 116;
const MENU_CARD_GAP_X = 14;
const MENU_CARD_GAP_Y = 16;
const MENU_GRID_X0 = W * 0.5 - (5 * MENU_CARD_W + 4 * MENU_CARD_GAP_X) * 0.5;
const MENU_GRID_Y0 = MENU_Y + 78;
const MENU_ENDLESS_X = MENU_X + 28;
const MENU_ENDLESS_Y = MENU_Y + 18;
const MENU_ENDLESS_W = 116;
const MENU_ENDLESS_H = 40;
const MENU_CLOSE_X = MENU_X + MENU_W - 48;
const MENU_CLOSE_Y = MENU_Y + 38;
const MENU_CLOSE_R = 20;
const MENU_DAILY_X = MENU_CLOSE_X - MENU_CLOSE_R - 14 - 104;
const MENU_DAILY_Y = MENU_Y + 18;
const MENU_DAILY_W = 104;
const MENU_DAILY_H = 40;

// Result Modal (Feather-Light Single Frosted Ceramic Card)
const RES_W = 372;
const RES_H = 316;
const RES_X = W * 0.5 - RES_W * 0.5;
const RES_Y = 196;
const RES_BTN_Y = 442;
const RES_PRI_X = W * 0.5 - 76;
const RES_PRI_R = 32;
const RES_SEC_X = W * 0.5 + 14;
const RES_SEC_R = 26;
const RES_GRID_X = W * 0.5 + 84;
const RES_GRID_R = 26;

/**
 * Airy Cloud-Puzzle Physics Game 《彩虹引力画线》:
 * - Minimalist ceramic frosted-white HUD, studio PNG icon atlas (`UiIconAtlas`), and distraction-free sky canvas
 * - Chaikin-smoothed tactile material inks, live trajectory prediction, wormholes, wind corridors & diamond switch gates
 */
export class RainbowOrbitGameEntry extends BaseGameEntry {
    private _vp!: StageViewport;
    private _skyBgLayer!: Laya.Sprite;
    private _layer!: Laya.Sprite;
    private readonly _atlas = new TextureAtlasManager();
    private readonly _model = new RainbowOrbitModel();
    private readonly _sfx = new RainbowOrbitAudio();
    private readonly _ui = new UiFeedbackState();
    private readonly _uiSfx = new UiMicroAudio();

    private _time = 0;
    private _accum = 0;
    private _hitstop = 0;
    private _slowMoTimer = 0;
    private _launchWindupActive = false;
    private _launchWindupTimer = 0;
    private _isShowcaseMode = false;
    private _activeStroke: InkStroke | null = null;
    private _erasing = false;
    private _levelMenuOpen = false;
    private _shake = 0;
    private _buddyScaleX = 1;
    private _buddyScaleY = 1;
    private _buddyScaleVx = 0;
    private _buddyScaleVy = 0;
    private _parCrownPop = 0;
    private _inkTrail = 1.0;
    private _starPopAnim = [0, 0, 0];
    private _menuAnim = 0;
    private _resultAnim = 0;
    private _resultStarChimed = 0;
    private _wasShowingResult = false;
    private _pointer: Vec2 = { x: -999, y: -999 };
    private _pointerInCanvas = false;
    private _lastDrawPt: Vec2 = { x: 0, y: 0 };
    private _lastDrawTime = 0;
    private _eraseHoverIdx = -1;
    private _previewData: PreviewData = { points: [], bouncePoints: [], starHits: [], willWin: false, willCrash: false };
    private _previewDirty = true;
    private _activeDiff: OrbitDifficultyProfile | null = null;
    private readonly _sparks: PastelSpark[] = [];
    private _sparkCursor = 0;
    private readonly _starMagnetPops: StarMagnetPop[] = [];
    private readonly _burstRings: BurstRing[] = [];
    private _ringCursor = 0;
    private _keyDownHandler!: (e: KeyboardEvent) => void;

    constructor(root: Laya.Sprite, platform: IPlatformAdapter) {
        super(root, platform);
    }

    protected override onInit(): void {
        this._vp = new StageViewport(this.root, '#BFE3FF');
        this._skyBgLayer = new Laya.Sprite();
        this._skyBgLayer.size(W, H);
        this._skyBgLayer.scrollRect = new Laya.Rectangle(0, 0, W, H);
        this._buildStaticSkyCache();
        this._vp.content.addChild(this._skyBgLayer);

        this._layer = new Laya.Sprite();
        this._layer.size(W, H);
        this._layer.scrollRect = new Laya.Rectangle(0, 0, W, H);
        this._vp.content.addChild(this._layer);

        for (let i = 0; i < 220; i++) {
            this._sparks.push({
                active: false,
                kind: 'dot',
                x: 0,
                y: 0,
                vx: 0,
                vy: 0,
                gravity: 0,
                drag: 0,
                rot: 0,
                vRot: 0,
                color: '#FEF08A',
                size: 6,
                life: 0,
                maxLife: 0.45,
            });
        }
        for (let i = 0; i < 6; i++) {
            this._starMagnetPops.push({ active: false, startX: 0, startY: 0, x: 0, y: 0, life: 0, maxLife: 0.17 });
        }
        for (let i = 0; i < 14; i++) {
            this._burstRings.push({ active: false, x: 0, y: 0, r: 8, maxR: 72, color: '#FDE047', life: 0, maxLife: 0.36 });
        }

        this._loadLevelClean(0, false);
        void this._atlas.preload(RAINBOW_MANIFEST);
        void UiIconAtlas.preload(['core', 'craft']);
        this._applyUrlShowcaseIfRequested();

        Laya.stage.on(Laya.Event.MOUSE_DOWN, this, this._onDown);
        Laya.stage.on(Laya.Event.MOUSE_MOVE, this, this._onMove);
        Laya.stage.on(Laya.Event.MOUSE_UP, this, this._onUp);
        Laya.stage.on(Laya.Event.MOUSE_OUT, this, this._onOut);

        this._keyDownHandler = (e: KeyboardEvent) => {
            if (e.code === 'Escape' && this._levelMenuOpen) {
                this._unlockAudio();
                this._levelMenuOpen = false;
                this._uiSfx.playClickPop(0.85);
                this._syncCursorStyle();
                return;
            }
            // Gate all shortcuts cleanly while Star-Chart Menu is open or during Victory Orbit celebration!
            if (this._levelMenuOpen) return;
            if (this._isShowingResult()) {
                if (e.code === 'Space' || e.code === 'Enter') {
                    e.preventDefault();
                    this._unlockAudio();
                    this._uiSfx.playClickPop(1.2);
                    if (this._model.levelWon) {
                        this._advanceNextStageAction();
                    } else {
                        this._cancelLaunchWindup();
                        this._slowMoTimer = 0;
                        this._setBuddyScale(1, 1);
                        this._model.resetBall(true);
                        this._previewDirty = true;
                        this._wasShowingResult = false;
                        this._resultAnim = 0;
                        this._syncCursorStyle();
                    }
                } else if (e.code === 'KeyR') {
                    this._unlockAudio();
                    this._resetCurrentSpecClean();
                    this._uiSfx.playClickPop(0.85);
                }
                return;
            }
            if (this._model.levelWon) return;

            if (e.code === 'Space') {
                e.preventDefault();
                this._unlockAudio();
                this._togglePlayAction();
                return;
            }
            if (e.code === 'Digit1') {
                this._unlockAudio();
                this._selectBrush('normal', 0, 1.0);
            } else if (e.code === 'Digit2') {
                this._unlockAudio();
                this._selectBrush('bounce', 1, 1.15);
            } else if (e.code === 'Digit3') {
                this._unlockAudio();
                this._selectBrush('boost', 2, 1.3);
            } else if (e.code === 'KeyE') {
                this._unlockAudio();
                this._selectEraseAction();
            } else if (e.code === 'KeyZ') {
                this._unlockAudio();
                if (e.shiftKey) this._redoAction();
                else this._undoAction();
            } else if (e.code === 'KeyY') {
                this._unlockAudio();
                this._redoAction();
            } else if (e.code === 'KeyR') {
                this._unlockAudio();
                this._resetAction();
            } else if (e.code === 'KeyH') {
                this._unlockAudio();
                this._toggleHintAction();
            }
        };
        if (typeof window !== 'undefined') window.addEventListener('keydown', this._keyDownHandler);

        this.loop.register({ update: (dt: number) => this._onFrame(dt) });
    }

    private _applyUrlShowcaseIfRequested(): void {
        if (typeof window === 'undefined' || !window.location?.search) return;
        const params = new URLSearchParams(window.location.search);
        const mode = params.get('showcase');
        if (!mode) return;
        this._isShowcaseMode = true;
        if (mode === 'l2_draw') {
            this._loadLevelClean(1);
            this._model.setBrush('normal');
            const st = this._model.startStroke(395, 372);
            if (st) {
                for (let k = 1; k <= 14; k++) {
                    const t = k / 14;
                    this._model.extendStroke(st, 395 + t * 430, 372 + Math.sin(t * Math.PI) * 58 + t * 28);
                }
                this._model.smoothStroke(st);
            }
            this._previewDirty = true;
        } else if (mode === 'l6_wind') {
            this._loadLevelClean(5);
            this._model.setBrush('bounce');
            const st = this._model.startStroke(350, 445);
            if (st) {
                for (let k = 1; k <= 6; k++) this._model.extendStroke(st, 350 + k * 28, 445 + k * 5);
                this._model.smoothStroke(st);
            }
            this._previewDirty = true;
        } else if (mode === 'l7_gate') {
            this._loadLevelClean(6);
            this._model.setBrush('boost');
            const st = this._model.startStroke(370, 385);
            if (st) {
                for (let k = 1; k <= 10; k++) {
                    const t = k / 10;
                    this._model.extendStroke(st, 370 + t * 290, 385 + t * 155);
                }
                this._model.smoothStroke(st);
            }
            this._previewDirty = true;
        } else if (mode === 'l8_portal') {
            this._loadLevelClean(7);
        } else if (mode === 'menu') {
            this._model.bestStars = [3, 3, 2, 3, 2, 3, 1, 0, 0, 0];
            this._model.bestParMastery = [true, true, false, true, false, true, false, false, false, false];
            this._model.bestEndlessStage = 7;
            this._levelMenuOpen = true;
            this._menuAnim = 1;
        } else if (mode === 'endless') {
            this._loadEndlessClean(1);
        } else if (mode === 'endless_t5') {
            this._loadEndlessClean(25);
        } else if (mode === 'hint') {
            this._loadEndlessClean(2);
            this._toggleHintAction();
        } else if (mode === 'daily') {
            this._loadDailyClean();
        } else if (mode === 'win') {
            this._loadLevelClean(0);
            for (const st of this._model.stars) st.collected = true;
            this._model.levelWon = true;
            this._model.victoryTimer = 0;
            this._wasShowingResult = true;
            this._resultAnim = 1.4;
            this._resultStarChimed = 3;
        }
    }

    protected override onStart(): void {
        this._refreshPreviewIfNeeded();
        this._render(1);
    }

    protected override onDispose(): void {
        Laya.stage.off(Laya.Event.MOUSE_DOWN, this, this._onDown);
        Laya.stage.off(Laya.Event.MOUSE_MOVE, this, this._onMove);
        Laya.stage.off(Laya.Event.MOUSE_UP, this, this._onUp);
        Laya.stage.off(Laya.Event.MOUSE_OUT, this, this._onOut);
        if (typeof window !== 'undefined') window.removeEventListener('keydown', this._keyDownHandler);
        if (typeof document !== 'undefined' && document.body) document.body.style.cursor = 'default';
        this._uiSfx.dispose();
        this._sfx.dispose();
        this._vp?.dispose();
    }

    private _unlockAudio(): void {
        this._sfx.unlock();
        const sharedCtx = this._sfx.getContext();
        if (sharedCtx) {
            this._uiSfx.attachContext(sharedCtx);
        } else {
            this._uiSfx.unlock();
        }
    }

    private _cancelLaunchWindup(): void {
        this._launchWindupActive = false;
        this._launchWindupTimer = 0;
    }

    private _setBuddyScale(sx: number, sy: number): void {
        this._buddyScaleX = sx;
        this._buddyScaleY = sy;
        this._buddyScaleVx = 0;
        this._buddyScaleVy = 0;
    }

    private _isStageParEarned(): boolean {
        if (this._model.playMode === 'campaign') {
            return (
                this._model.bestParMastery[this._model.levelIndex] === true ||
                (this._model.levelWon && this._model.isParInkEarned())
            );
        }
        if (this._model.playMode === 'daily') {
            return this._model.levelWon && this._model.isParInkEarned();
        }
        return false;
    }

    private _cancelActiveDrag(playFinishJuice = false): void {
        if (this._activeStroke) {
            const stroke = this._activeStroke;
            if (stroke.points.length < 2) {
                this._model.strokes.pop();
            } else {
                this._model.smoothStroke(stroke);
                if (playFinishJuice) {
                    const p0 = stroke.points[0];
                    const pEnd = stroke.points[stroke.points.length - 1];
                    const dx = pEnd.x - p0.x;
                    const dy = pEnd.y - p0.y;
                    const len = Math.hypot(dx, dy) || 1;
                    stroke.bounceFlash = 0.32;
                    stroke.wobbleAmp = 2.6;
                    stroke.wobblePhase = 0.25;
                    stroke.wobbleNx = -dy / len;
                    stroke.wobbleNy = dx / len;
                    stroke.wobbleCenterT = 0.5;
                    this._sfx.playStrokeFinish(stroke.kind);
                    this._ui.spawnRipple(pEnd.x, pEnd.y, stroke.color, 20);
                    this._spawnPaintDroplets(pEnd.x, pEnd.y, dx / len, dy / len, 260, stroke.color, 5);
                }
            }
            this._activeStroke = null;
            this._previewDirty = true;
        }
        this._erasing = false;
    }

    private _loadLevelClean(idx: number, keepStrokes = false): void {
        this._cancelActiveDrag();
        this._activeDiff = null;
        this._model.loadLevel(idx, keepStrokes);
        this._model.solutionHint = getCampaignHintStroke(this._model.levelIndex);
        this._resetUiAnimState();
    }

    private _loadEndlessClean(stageNum: number): void {
        this._cancelActiveDrag();
        const safeStage = Math.max(1, Math.floor(stageNum));
        const seed = Math.imul(safeStage, 2654435761) >>> 0;
        const gen = generateSolvedOrbitLevel(seed, safeStage);
        this._activeDiff = gen.difficulty;
        this._model.loadCustomSpec(gen.spec, gen.solution, 'endless', safeStage);
        this._resetUiAnimState();
    }

    private _loadDailyClean(): void {
        this._cancelActiveDrag();
        const { dateKey, seed } = getTodayDailySeed();
        const gen = generateSolvedOrbitLevel(seed, 99, undefined, 11);
        this._activeDiff = gen.difficulty;
        const dailySpec = { ...gen.spec, name: `每日神图 · ${dateKey}` };
        this._model.loadCustomSpec(dailySpec, gen.solution, 'daily', 1, dateKey);
        this._resetUiAnimState();
    }

    private _resetCurrentSpecClean(): void {
        this._cancelActiveDrag();
        if (this._model.playMode === 'campaign') {
            this._loadLevelClean(this._model.levelIndex, false);
            return;
        }
        this._model.clearStrokes();
        this._model.ghostTrail = [];
        this._model.lastCrashPos = null;
        this._model.resetBall(false);
        this._resetUiAnimState();
    }

    private _advanceNextStageAction(): void {
        if (this._model.playMode === 'endless') {
            this._loadEndlessClean(this._model.endlessStage + 1);
        } else if (this._model.playMode === 'daily') {
            this._loadEndlessClean(Math.max(1, this._model.bestEndlessStage + 1));
        } else if (this._model.levelIndex >= ORBIT_LEVELS.length - 1) {
            this._loadEndlessClean(1);
        } else {
            this._loadLevelClean(this._model.levelIndex + 1, false);
        }
    }

    private _toggleHintAction(): void {
        this._cancelActiveDrag();
        this._cancelLaunchWindup();
        if (!this._model.solutionHint) {
            this._ui.triggerReject('hint_btn');
            this._uiSfx.playReject();
            return;
        }
        if (this._model.simulating) this._model.resetBall(true);
        const revealed = this._model.toggleHint();
        if (revealed) {
            this._model.setBrush(this._model.solutionHint.kind);
        }
        this._ui.triggerPop('hint_btn', HINT_BTN_X, HINT_BTN_Y, revealed ? '#FDE047' : CERAMIC_BORDER, 32);
        this._sfx.playChime(revealed ? 780 : 420, 0.1, 0.1);
    }

    private _resetUiAnimState(): void {
        this._cancelLaunchWindup();
        this._hitstop = 0;
        this._slowMoTimer = 0;
        this._parCrownPop = 0;
        this._setBuddyScale(1, 1);
        for (const sp of this._starMagnetPops) sp.active = false;
        this._inkTrail = this._model.getRemainingInk() / Math.max(1, this._model.spec.inkBudget);
        this._starPopAnim = [0, 0, 0];
        this._previewDirty = true;
        this._wasShowingResult = false;
        this._resultAnim = 0;
        this._resultStarChimed = 0;
        this._eraseHoverIdx = -1;
        this._syncCursorStyle();
    }

    private _selectBrush(kind: InkKind, slotIdx: number, pitch: number): void {
        this._cancelActiveDrag();
        this._cancelLaunchWindup();
        if (this._model.simulating) this._model.resetBall(true);
        this._setBuddyScale(1, 1);
        this._model.setBrush(kind);
        this._eraseHoverIdx = -1;
        const cx = DOCK_BTN_X0 + slotIdx * DOCK_BTN_STEP;
        this._ui.triggerPop(`tool_${slotIdx}`, cx, DOCK_CY, INK_COLORS[kind], 34);
        this._uiSfx.playClickPop(pitch);
        this._syncCursorStyle();
    }

    private _selectEraseAction(): void {
        this._cancelActiveDrag();
        this._cancelLaunchWindup();
        if (this._model.simulating) this._model.resetBall(true);
        this._setBuddyScale(1, 1);
        this._model.tool = 'erase';
        const cx = DOCK_BTN_X0 + 3 * DOCK_BTN_STEP;
        this._ui.triggerPop('tool_3', cx, DOCK_CY, CERAMIC_CORAL, 34);
        this._uiSfx.playClickPop(0.92);
        this._syncCursorStyle();
    }

    private _undoAction(): void {
        this._cancelActiveDrag();
        this._cancelLaunchWindup();
        if (this._model.simulating) this._model.resetBall(true);
        this._setBuddyScale(1, 1);
        const cx = DOCK_BTN_X0 + 4 * DOCK_BTN_STEP;
        if (this._model.undoStroke()) {
            this._previewDirty = true;
            this._ui.triggerPop('tool_4', cx, DOCK_CY, CERAMIC_SKY, 34);
            this._uiSfx.playClickPop(0.88);
        } else {
            this._ui.triggerReject('tool_4');
            this._uiSfx.playReject();
        }
    }

    private _redoAction(): void {
        this._cancelActiveDrag();
        this._cancelLaunchWindup();
        if (this._model.simulating) this._model.resetBall(true);
        this._setBuddyScale(1, 1);
        const cx = DOCK_BTN_X0 + 4 * DOCK_BTN_STEP;
        if (this._model.redoStroke()) {
            this._previewDirty = true;
            this._ui.triggerPop('tool_4', cx, DOCK_CY, CERAMIC_MINT, 34);
            this._uiSfx.playClickPop(1.08);
        } else {
            this._ui.triggerReject('tool_4');
            this._uiSfx.playReject();
        }
    }

    private _resetAction(): void {
        this._cancelActiveDrag();
        this._cancelLaunchWindup();
        const cx = DOCK_BTN_X0 + 5 * DOCK_BTN_STEP;
        if (this._model.strokes.length > 0 || this._model.simulating || this._model.ghostTrail.length > 0 || this._model.canRedo()) {
            this._resetCurrentSpecClean();
            this._ui.triggerPop('tool_5', cx, DOCK_CY, CERAMIC_GOLD, 34);
            this._uiSfx.playClickPop(0.8);
        } else {
            this._ui.triggerReject('tool_5');
            this._uiSfx.playReject();
        }
    }

    private _executeImmediateLaunch(): void {
        this._cancelLaunchWindup();
        this._model.launch();
        this._setBuddyScale(0.82, 1.22);
        this._sfx.playLaunchPop();
        const bs = this._model.spec.ballStart;
        this._spawnPaintDroplets(bs.x - 10, bs.y + 8, -1, 0.25, 220, '#93C5FD', 6);
        this._syncCursorStyle();
    }

    private _togglePlayAction(): void {
        this._cancelActiveDrag();
        this._hitstop = 0;
        this._slowMoTimer = 0;
        if (this._model.simulating) {
            this._cancelLaunchWindup();
            this._model.resetBall(true);
            this._setBuddyScale(1, 1);
            this._starPopAnim = [0, 0, 0];
            this._eraseHoverIdx = -1;
            this._ui.triggerPop('play_btn', PLAY_BTN_X, PLAY_BTN_Y, CERAMIC_MINT, 46);
            this._sfx.playChime(340, 0.14, 0.14);
            this._syncCursorStyle();
            return;
        }
        if (this._launchWindupActive) {
            this._cancelLaunchWindup();
            this._setBuddyScale(1, 1);
            this._ui.triggerPop('play_btn', PLAY_BTN_X, PLAY_BTN_Y, CERAMIC_MINT, 38);
            this._sfx.playChime(340, 0.1, 0.1);
            this._syncCursorStyle();
            return;
        }
        this._starPopAnim = [0, 0, 0];
        this._eraseHoverIdx = -1;
        this._ui.triggerPop('play_btn', PLAY_BTN_X, PLAY_BTN_Y, CERAMIC_CORAL, 46);
        if (this._isShowcaseMode) {
            this._executeImmediateLaunch();
            return;
        }
        // Snappy 110ms adorable squash-crouch anticipation before popping forward into flight!
        this._launchWindupActive = true;
        this._launchWindupTimer = 0;
        this._sfx.playLaunchWindup();
        const bs = this._model.spec.ballStart;
        this._spawnPaintDroplets(bs.x, bs.y + ORBIT_BALL_RADIUS * 0.8, 0, -1, 120, '#FFFFFF', 4);
        this._syncCursorStyle();
    }

    private _refreshPreviewIfNeeded(): void {
        if (!this._previewDirty) return;
        this._previewDirty = false;
        this._previewData = this._model.computePreviewData(320);
    }

    private _isShowingResult(): boolean {
        return (this._model.levelWon && this._model.victoryTimer <= 0) || this._model.levelFailed;
    }

    private _isCanvasCursorActive(): boolean {
        return (
            this._pointerInCanvas &&
            !this._levelMenuOpen &&
            !this._isShowingResult() &&
            !this._model.simulating &&
            !this._launchWindupActive &&
            !this._model.levelWon &&
            !this._ui.hoverId
        );
    }

    private _syncCursorStyle(): void {
        if (typeof document === 'undefined' || !document.body) return;
        if (this._ui.hoverId) {
            document.body.style.cursor = 'pointer';
        } else if (this._isCanvasCursorActive()) {
            document.body.style.cursor = 'none';
        } else {
            document.body.style.cursor = 'default';
        }
    }

    private _isOverBuddyStart(px: number, py: number): boolean {
        const bs = this._model.spec.ballStart;
        return Math.hypot(px - bs.x, py - bs.y) < ORBIT_BALL_RADIUS + 14;
    }

    /** Prevent starting strokes behind sleek ceramic HUD pills or directly over Buddy's start circle! */
    private _isPointBlockedFromDrawing(px: number, py: number): boolean {
        if (px < 8 || px > W - 8 || py < 8 || py > H - 8) return true;
        // Top Bar (Single Clean Airy Strip)
        if (VfxDraw.hitRect(px, py, TOP_LEFT_X - 4, TOP_LEFT_Y - 4, TOP_LEFT_W + 8, TOP_LEFT_H + 8)) return true;
        if (VfxDraw.hitRect(px, py, INK_PILL_X - 4, INK_PILL_Y - 4, INK_PILL_W + 8, INK_PILL_H + 8)) return true;
        if (VfxDraw.hitRect(px, py, HINT_BTN_X - HINT_BTN_R - 6, TOP_LEFT_Y - 4, W - (HINT_BTN_X - HINT_BTN_R - 6) - 10, TOP_LEFT_H + 8)) {
            return true;
        }
        // Bottom-Center Floating Artist Palette Pill + Play/Stop Circle
        if (VfxDraw.hitRect(px, py, DOCK_PILL_X - 6, DOCK_PILL_Y - 6, DOCK_PILL_W + 12, DOCK_PILL_H + 12)) return true;
        if (Math.hypot(px - PLAY_BTN_X, py - PLAY_BTN_Y) <= PLAY_BTN_R + 6) return true;
        if (this._model.isStalled && VfxDraw.hitRect(px, py, STALL_PILL_X - 4, STALL_PILL_Y - 4, STALL_PILL_W + 8, STALL_PILL_H + 8)) {
            return true;
        }
        // Buddy's start circle
        if (this._isOverBuddyStart(px, py)) return true;
        return false;
    }

    private _hitTestUi(px: number, py: number): string | null {
        if (this._levelMenuOpen) {
            if (Math.hypot(px - MENU_CLOSE_X, py - MENU_CLOSE_Y) <= MENU_CLOSE_R + 4) return 'menu_close';
            if (VfxDraw.hitRect(px, py, MENU_ENDLESS_X, MENU_ENDLESS_Y, MENU_ENDLESS_W, MENU_ENDLESS_H)) return 'menu_endless';
            if (VfxDraw.hitRect(px, py, MENU_DAILY_X, MENU_DAILY_Y, MENU_DAILY_W, MENU_DAILY_H)) return 'menu_daily';
            for (let i = 0; i < ORBIT_LEVELS.length; i++) {
                const col = i % 5;
                const row = Math.floor(i / 5);
                const bx = MENU_GRID_X0 + col * (MENU_CARD_W + MENU_CARD_GAP_X);
                const by = MENU_GRID_Y0 + row * (MENU_CARD_H + MENU_CARD_GAP_Y);
                if (VfxDraw.hitRect(px, py, bx, by, MENU_CARD_W, MENU_CARD_H)) return `lv_${i}`;
            }
            return null;
        }

        if (this._isShowingResult()) {
            if (Math.hypot(px - RES_PRI_X, py - RES_BTN_Y) <= RES_PRI_R + 4) return 'res_primary';
            if (Math.hypot(px - RES_SEC_X, py - RES_BTN_Y) <= RES_SEC_R + 4) return 'res_secondary';
            if (Math.hypot(px - RES_GRID_X, py - RES_BTN_Y) <= RES_GRID_R + 4) return 'res_grid';
            return null;
        }

        if (this._model.levelWon) return null;

        // Top Bar Controls
        if (VfxDraw.hitRect(px, py, TOP_LEFT_X, TOP_LEFT_Y, TOP_GRID_HIT_W, TOP_LEFT_H)) return 'grid_btn';
        if (this._model.solutionHint !== null && Math.hypot(px - HINT_BTN_X, py - HINT_BTN_Y) <= HINT_BTN_R + 4) return 'hint_btn';
        if (VfxDraw.hitRect(px, py, MODE_PILL_X, MODE_PILL_Y, MODE_PILL_W * 0.5, MODE_PILL_H)) return 'mode_endless';
        if (VfxDraw.hitRect(px, py, MODE_PILL_X + MODE_PILL_W * 0.5, MODE_PILL_Y, MODE_PILL_W * 0.5, MODE_PILL_H)) return 'mode_daily';
        if (Math.hypot(px - SOUND_BTN_X, py - SOUND_BTN_Y) <= SOUND_BTN_R + 4) return 'sound_btn';

        // Stalled quick reset pill
        if (this._model.isStalled && VfxDraw.hitRect(px, py, STALL_PILL_X, STALL_PILL_Y, STALL_PILL_W, STALL_PILL_H)) {
            return 'stalled_btn';
        }

        // Bottom Floating Artist Palette + Play/Stop Circle
        if (Math.hypot(px - PLAY_BTN_X, py - PLAY_BTN_Y) <= PLAY_BTN_R + 4) return 'play_btn';
        for (let i = 0; i < 6; i++) {
            const cx = DOCK_BTN_X0 + i * DOCK_BTN_STEP;
            if (Math.hypot(px - cx, py - DOCK_CY) <= DOCK_BTN_R + 4) return `tool_${i}`;
        }
        return null;
    }

    private _onDown(): void {
        this._unlockAudio();
        const pt = this._vp.getPointerVirtual();
        this._pointer.x = pt.x;
        this._pointer.y = pt.y;
        this._pointerInCanvas = pt.x >= 0 && pt.x <= W && pt.y >= 0 && pt.y <= H;
        const hit = this._hitTestUi(pt.x, pt.y);
        this._ui.setPressed(hit);

        if (this._levelMenuOpen) {
            if (hit === 'menu_endless') {
                this._ui.triggerPop('menu_endless', pt.x, pt.y, '#A78BFA', 54);
                this._uiSfx.playClickPop(1.25);
                this._loadEndlessClean(Math.max(1, this._model.bestEndlessStage + 1));
                this._levelMenuOpen = false;
                this._syncCursorStyle();
                return;
            }
            if (hit === 'menu_daily') {
                this._ui.triggerPop('menu_daily', pt.x, pt.y, '#FDE047', 54);
                this._uiSfx.playClickPop(1.22);
                this._loadDailyClean();
                this._levelMenuOpen = false;
                this._syncCursorStyle();
                return;
            }
            if (hit && hit.startsWith('lv_')) {
                const idx = parseInt(hit.slice(3), 10);
                this._ui.triggerPop(hit, pt.x, pt.y, '#FDE047', 52);
                this._uiSfx.playClickPop(1.15);
                this._loadLevelClean(idx, false);
                this._levelMenuOpen = false;
                this._syncCursorStyle();
                return;
            }
            if (hit === 'menu_close' || !VfxDraw.hitRect(pt.x, pt.y, MENU_X, MENU_Y, MENU_W, MENU_H)) {
                this._uiSfx.playClickPop(0.85);
                this._levelMenuOpen = false;
                this._syncCursorStyle();
            }
            return;
        }

        if (this._isShowingResult()) {
            if (hit === 'res_primary') {
                this._ui.triggerPop('res_primary', RES_PRI_X, RES_BTN_Y, CERAMIC_MINT, 44);
                this._uiSfx.playClickPop(1.2);
                if (this._model.levelWon) {
                    this._advanceNextStageAction();
                } else {
                    this._cancelLaunchWindup();
                    this._slowMoTimer = 0;
                    this._setBuddyScale(1, 1);
                    this._model.resetBall(true);
                    this._previewDirty = true;
                    this._wasShowingResult = false;
                    this._resultAnim = 0;
                    this._syncCursorStyle();
                }
                return;
            }
            if (hit === 'res_secondary') {
                this._ui.triggerPop('res_secondary', RES_SEC_X, RES_BTN_Y, CERAMIC_GOLD, 38);
                this._uiSfx.playClickPop(0.9);
                this._resetCurrentSpecClean();
                return;
            }
            if (hit === 'res_grid') {
                this._ui.triggerPop('res_grid', RES_GRID_X, RES_BTN_Y, CERAMIC_SKY, 38);
                this._uiSfx.playClickPop(1.0);
                this._levelMenuOpen = true;
                this._menuAnim = 0;
                this._syncCursorStyle();
                return;
            }
            return;
        }

        if (this._model.levelWon) return;

        if (hit === 'grid_btn') {
            this._cancelActiveDrag();
            this._cancelLaunchWindup();
            this._ui.triggerPop('grid_btn', TOP_LEFT_X + 42, TOP_CY, CERAMIC_BORDER, 34);
            this._uiSfx.playClickPop(1.05);
            this._levelMenuOpen = true;
            this._menuAnim = 0;
            this._syncCursorStyle();
            return;
        }
        if (hit === 'mode_endless') {
            this._cancelActiveDrag();
            this._ui.triggerPop('mode_endless', MODE_PILL_X + MODE_PILL_W * 0.25, TOP_CY, '#818CF8', 34);
            this._uiSfx.playClickPop(1.18);
            if (this._model.playMode === 'endless') {
                this._loadLevelClean(this._model.levelIndex, false);
            } else {
                this._loadEndlessClean(Math.max(1, this._model.bestEndlessStage + 1));
            }
            return;
        }
        if (hit === 'mode_daily') {
            this._cancelActiveDrag();
            this._ui.triggerPop('mode_daily', MODE_PILL_X + MODE_PILL_W * 0.75, TOP_CY, CERAMIC_GOLD, 34);
            this._uiSfx.playClickPop(1.18);
            if (this._model.playMode === 'daily') {
                this._loadLevelClean(this._model.levelIndex, false);
            } else {
                this._loadDailyClean();
            }
            return;
        }
        if (hit === 'stalled_btn') {
            this._togglePlayAction();
            return;
        }
        if (hit === 'sound_btn') {
            this._sfx.muted = !this._sfx.muted;
            this._uiSfx.muted = this._sfx.muted;
            this._ui.triggerPop('sound_btn', SOUND_BTN_X, SOUND_BTN_Y, CERAMIC_SKY, 32);
            if (!this._sfx.muted) {
                this._unlockAudio();
                this._uiSfx.playClickPop(1.15);
            }
            return;
        }
        if (hit === 'play_btn') {
            this._togglePlayAction();
            return;
        }
        if (hit === 'hint_btn') {
            this._toggleHintAction();
            return;
        }
        if (hit === 'tool_0') {
            this._selectBrush('normal', 0, 1.0);
            return;
        }
        if (hit === 'tool_1') {
            this._selectBrush('bounce', 1, 1.15);
            return;
        }
        if (hit === 'tool_2') {
            this._selectBrush('boost', 2, 1.3);
            return;
        }
        if (hit === 'tool_3') {
            this._selectEraseAction();
            return;
        }
        if (hit === 'tool_4') {
            this._undoAction();
            return;
        }
        if (hit === 'tool_5') {
            this._resetAction();
            return;
        }

        if (this._model.simulating || this._launchWindupActive) return;
        if (this._model.tool === 'draw') {
            if (this._isPointBlockedFromDrawing(pt.x, pt.y)) {
                if (this._isOverBuddyStart(pt.x, pt.y)) {
                    this._ui.spawnRipple(pt.x, pt.y, '#FB7185', 28);
                    this._uiSfx.playReject();
                }
                return;
            }
            this._activeStroke = this._model.startStroke(pt.x, pt.y);
            if (this._activeStroke) {
                this._lastDrawPt.x = pt.x;
                this._lastDrawPt.y = pt.y;
                this._lastDrawTime = this._time;
                this._sfx.playDrawTick(this._activeStroke.kind, 180, 0);
                this._ui.spawnRipple(pt.x, pt.y, this._activeStroke.color, 26);
                this._spawnPaintDroplets(pt.x, pt.y, 0, -1, 180, this._activeStroke.color, 3);
            } else {
                this._uiSfx.playReject();
            }
        } else {
            this._erasing = true;
            if (this._model.eraseNear(pt.x, pt.y)) {
                this._previewDirty = true;
                this._eraseHoverIdx = this._model.findStrokeIndexNear(pt.x, pt.y, 28);
                this._sfx.playEraseSwoosh();
                this._spawnSparks(pt.x, pt.y, '#FDA4AF', 7);
            }
        }
    }

    private _onMove(): void {
        const pt = this._vp.getPointerVirtual();
        this._pointer.x = pt.x;
        this._pointer.y = pt.y;
        this._pointerInCanvas = pt.x >= 0 && pt.x <= W && pt.y >= 0 && pt.y <= H;

        if (!this._activeStroke && !this._erasing) {
            const hit = this._hitTestUi(pt.x, pt.y);
            if (this._ui.setHover(hit)) {
                this._uiSfx.playHoverTick();
            }
            this._syncCursorStyle();
        }
        if (this._model.simulating || this._launchWindupActive) {
            this._eraseHoverIdx = -1;
            return;
        }
        if (this._model.tool === 'erase' && !this._levelMenuOpen && !this._isShowingResult()) {
            this._eraseHoverIdx = this._model.findStrokeIndexNear(pt.x, pt.y, 28);
        } else {
            this._eraseHoverIdx = -1;
        }

        if (this._activeStroke) {
            const dx = pt.x - this._lastDrawPt.x;
            const dy = pt.y - this._lastDrawPt.y;
            const moveDist = Math.hypot(dx, dy);
            if (this._model.extendStroke(this._activeStroke, pt.x, pt.y)) {
                this._previewDirty = true;
                const elapsed = Math.max(0.012, this._time - this._lastDrawTime);
                const drawSpeed = moveDist / elapsed;
                const prog = Math.min(1, this._activeStroke.length / Math.max(260, this._model.spec.inkBudget * 0.45));
                this._sfx.playDrawTick(this._activeStroke.kind, drawSpeed, prog);
                const invD = moveDist > 0.5 ? 1 / moveDist : 0;
                const dirX = invD > 0 ? dx * invD : 1;
                const dirY = invD > 0 ? dy * invD : 0;
                const dropCount = drawSpeed > 520 ? 3 : 2;
                this._spawnPaintDroplets(pt.x, pt.y, dirX, dirY, drawSpeed, this._activeStroke.color, dropCount);
                this._lastDrawPt.x = pt.x;
                this._lastDrawPt.y = pt.y;
                this._lastDrawTime = this._time;
            }
        } else if (this._erasing) {
            if (this._model.eraseNear(pt.x, pt.y)) {
                this._previewDirty = true;
                this._eraseHoverIdx = this._model.findStrokeIndexNear(pt.x, pt.y, 28);
                this._sfx.playEraseSwoosh();
                this._spawnSparks(pt.x, pt.y, '#FDA4AF', 6);
            }
        }
    }

    private _onUp(): void {
        this._ui.setPressed(null);
        this._cancelActiveDrag(true);
        this._syncCursorStyle();
    }

    private _onOut(): void {
        this._pointerInCanvas = false;
        this._eraseHoverIdx = -1;
        this._onUp();
    }

    private _onFrame(rawDt: number): void {
        const dt = Math.min(ORBIT_MAX_FRAME_DT, Math.max(0, rawDt));
        this._accum += dt;
        let steps = 0;
        while (this._accum >= ORBIT_FIXED_DT && steps < 4) {
            this._stepFixed(ORBIT_FIXED_DT);
            this._accum -= ORBIT_FIXED_DT;
            steps++;
        }
        if (steps === 4 && this._accum > ORBIT_FIXED_DT) this._accum = 0;
        if (!this._model.simulating) this._refreshPreviewIfNeeded();
        this._render(this._accum / ORBIT_FIXED_DT);
    }

    private _stepFixed(dt: number): void {
        this._time += dt;
        this._sfx.tick(dt);
        this._ui.update(dt);

        // 2D elastic spring restoring Buddy's squash-and-stretch (holds peak impact/portal pose across 38ms hitstop!)
        if (!this._launchWindupActive && this._hitstop <= 0) {
            const stiffness = 195;
            const damping = 16.5;
            const ax = (1 - this._buddyScaleX) * stiffness - this._buddyScaleVx * damping;
            const ay = (1 - this._buddyScaleY) * stiffness - this._buddyScaleVy * damping;
            this._buddyScaleVx += ax * dt;
            this._buddyScaleVy += ay * dt;
            this._buddyScaleX = Math.max(0.42, Math.min(1.55, this._buddyScaleX + this._buddyScaleVx * dt));
            this._buddyScaleY = Math.max(0.62, Math.min(1.55, this._buddyScaleY + this._buddyScaleVy * dt));
        }

        if (this._parCrownPop > 0) {
            this._parCrownPop = Math.max(0, this._parCrownPop - dt * 2.1);
        }

        const inSlowMo = this._slowMoTimer > 0;
        if (this._slowMoTimer > 0) {
            this._slowMoTimer = Math.max(0, this._slowMoTimer - dt);
        }

        // Smooth liquid ink trailing delta gauge
        const inkRatio = this._model.getRemainingInk() / Math.max(1, this._model.spec.inkBudget);
        this._inkTrail += (inkRatio - this._inkTrail) * Math.min(1, dt * 5.5);

        for (let i = 0; i < 3; i++) {
            if (this._starPopAnim[i] > 0) this._starPopAnim[i] = Math.max(0, this._starPopAnim[i] - dt * 2.6);
        }

        if (this._levelMenuOpen) {
            this._menuAnim = Math.min(1, this._menuAnim + dt * 3.8);
        }

        const showingRes = this._isShowingResult();
        if (!showingRes) {
            if (this._wasShowingResult) {
                this._wasShowingResult = false;
                this._syncCursorStyle();
            }
        } else if (!this._wasShowingResult) {
            this._wasShowingResult = true;
            this._resultAnim = 0;
            this._resultStarChimed = 0;
            this._syncCursorStyle();
        }
        if (showingRes) {
            this._resultAnim = Math.min(1.4, this._resultAnim + dt * 2.4);
            if (this._model.levelWon) {
                const earned = Math.max(1, this._model.getCollectedStarCount());
                const thresholds = [0.22, 0.52, 0.82];
                for (let i = 0; i < earned; i++) {
                    if (this._resultAnim >= thresholds[i] && this._resultStarChimed <= i) {
                        this._resultStarChimed = i + 1;
                        this._uiSfx.playStarPop(i);
                        this._spawnMiniStarConfetti(W * 0.5 + (i - 1) * 74, 248 - (i === 1 ? 14 : 0), 12, 190);
                    }
                }
            }
        }

        if (this._shake > 0.1) {
            this._shake = Math.max(0, this._shake - dt * 38);
            this._vp.setShake((Math.random() - 0.5) * this._shake, (Math.random() - 0.5) * this._shake);
        } else {
            this._vp.setShake(0, 0);
        }

        // Update elastic star magnet pops zipping smoothly toward Buddy
        const bNow = this._model.ball;
        for (const sp of this._starMagnetPops) {
            if (!sp.active) continue;
            sp.life -= dt;
            if (sp.life <= 0) {
                sp.active = false;
                continue;
            }
            const prog = 1 - sp.life / sp.maxLife;
            const pullT = Math.min(1, prog * 1.45);
            const ease = pullT * pullT;
            sp.x = sp.startX + (bNow.x - sp.startX) * ease;
            sp.y = sp.startY + (bNow.y - sp.startY) * ease;
        }

        const partDt = inSlowMo ? dt * 0.56 : dt;
        for (const p of this._sparks) {
            if (!p.active) continue;
            if (p.drag > 0) {
                const damp = Math.exp(-p.drag * partDt);
                p.vx *= damp;
                p.vy *= damp;
            }
            p.vy += p.gravity * partDt;
            p.x += p.vx * partDt;
            p.y += p.vy * partDt;
            p.rot += p.vRot * partDt;
            p.life -= partDt;
            if (p.life <= 0) p.active = false;
        }
        for (const r of this._burstRings) {
            if (!r.active) continue;
            r.life -= dt;
            if (r.life <= 0) r.active = false;
            else r.r = 10 + (r.maxR - 10) * (1 - r.life / r.maxLife);
        }

        // 110ms Launch Anticipation Crouch (purely presentation-side before deterministic model.launch())
        if (this._launchWindupActive) {
            this._launchWindupTimer += dt;
            const p = Math.min(1, this._launchWindupTimer / LAUNCH_ANTICIPATION_DUR);
            const crouchT = Math.sin(p * Math.PI * 0.5);
            this._buddyScaleX = 1 + 0.24 * crouchT;
            this._buddyScaleY = 1 - 0.24 * crouchT;
            if (this._launchWindupTimer >= LAUNCH_ANTICIPATION_DUR) {
                this._executeImmediateLaunch();
            }
            this._model.stepStrokeSprings(dt);
            return;
        }

        // Crisp 38ms kinesthetic micro-hitstop on Trampoline Launch / Wormhole Warp / Switch Unlock / Crash!
        if (this._hitstop > 0) {
            this._hitstop = Math.max(0, this._hitstop - dt);
            return;
        }

        const simDt = inSlowMo ? dt * CELEBRATION_SLOWMO_SCALE : dt;

        if (this._model.levelWon && this._model.victoryTimer > 0) {
            this._model.stepStrokeSprings(dt);
            this._model.stepVictoryOrbit(simDt);
            if (Math.random() < 0.58) {
                this._spawnMiniStarConfetti(this._model.ball.x, this._model.ball.y, 2, 130);
            }
            return;
        }

        if (this._model.simulating && !this._model.levelWon && !this._model.levelFailed) {
            const uncollectedBefore = this._model.stars.map((s) => !s.collected);
            const starsBefore = this._model.getCollectedStarCount();
            const parBefore = this._isStageParEarned();
            const ev = this._model.stepPhysics(simDt);
            if (ev.bounceStrong) {
                this._setBuddyScale(1.36, 0.72);
                this._hitstop = 0.038;
                this._sfx.playBoing(ev.bounceSpeed ?? 320);
                this._spawnSparks(this._model.ball.x, this._model.ball.y, '#F472B6', 12);
                this._spawnBurstRing(this._model.ball.x, this._model.ball.y, '#F472B6', 42);
            } else if (ev.bounced) {
                this._setBuddyScale(1.22, 0.82);
                this._sfx.playBounce(ev.bounceSpeed ?? 240);
                this._spawnSparks(this._model.ball.x, this._model.ball.y, '#FFFFFF', 6);
            }
            if (ev.boosted) {
                this._sfx.playBoostZip();
                this._spawnSparks(this._model.ball.x, this._model.ball.y, '#5EEAD4', 3);
            }
            if (ev.inWind) {
                this._sfx.playWindWhoosh();
                if (Math.random() < 0.35) this._spawnSparks(this._model.ball.x, this._model.ball.y, '#BAE6FD', 2);
            }
            if (ev.inGravityWell && (ev.gravityIntensity ?? 0) > 0.32) {
                this._sfx.playGravityShimmer(ev.inGravityWell === 'repel', ev.gravityIntensity ?? 0.5);
            }
            if (ev.switchTriggered) {
                this._shake = 6;
                this._hitstop = 0.038;
                this._sfx.playSwitchUnlock();
                if (ev.switchPos) {
                    this._spawnSparks(ev.switchPos.x, ev.switchPos.y, '#FDE047', 18);
                    this._spawnBurstRing(ev.switchPos.x, ev.switchPos.y, CERAMIC_MINT, 52);
                }
            }
            if (ev.warped) {
                // Playful Portal Squeeze pinch on exit (scaleX: 0.5, scaleY: 1.45) + crisp whoop-pop!
                this._setBuddyScale(0.5, 1.45);
                this._shake = 5;
                this._hitstop = 0.038;
                this._sfx.playWarp();
                const col = ev.warpColor ?? '#C084FC';
                if (ev.warpFrom) {
                    this._spawnSparks(ev.warpFrom.x, ev.warpFrom.y, col, 14);
                    this._spawnBurstRing(ev.warpFrom.x, ev.warpFrom.y, col, 46);
                }
                if (ev.warpTo) {
                    this._spawnSparks(ev.warpTo.x, ev.warpTo.y, '#FFFFFF', 14);
                    this._spawnBurstRing(ev.warpTo.x, ev.warpTo.y, '#FFFFFF', 46);
                }
            }
            if (ev.starPicked) {
                const collectedNow = this._model.getCollectedStarCount();
                const isThirdStar = collectedNow >= 3;
                for (let k = starsBefore; k < Math.min(3, collectedNow); k++) {
                    this._starPopAnim[k] = 1.0;
                }
                this._sfx.playStarPickup(collectedNow);
                this._setBuddyScale(1.16, 0.86);
                let burstAny = false;
                for (let i = 0; i < this._model.stars.length; i++) {
                    if (uncollectedBefore[i] && this._model.stars[i].collected) {
                        const st = this._model.stars[i];
                        this._spawnStarMagnetPop(st.x, st.y);
                        this._spawnMiniStarConfetti(st.x, st.y, isThirdStar ? 28 : 14, isThirdStar ? 275 : 185);
                        burstAny = true;
                    }
                }
                if (!burstAny) {
                    this._spawnMiniStarConfetti(this._model.ball.x, this._model.ball.y, isThirdStar ? 26 : 14, isThirdStar ? 260 : 180);
                }
                if (isThirdStar) {
                    this._slowMoTimer = CELEBRATION_SLOWMO_DUR;
                    this._shake = Math.max(this._shake, 4.5);
                }
            }
            if (ev.won) {
                this._slowMoTimer = CELEBRATION_SLOWMO_DUR;
                this._sfx.playVictory();
                this._setBuddyScale(1.22, 0.84);
                this._shake = 7;
                this._spawnMiniStarConfetti(this._model.ball.x, this._model.ball.y, 34, 310);
                const goalPl = this._model.spec.planets.find((p) => p.isGoal);
                if (goalPl) {
                    this._spawnMiniStarConfetti(goalPl.x, goalPl.y - goalPl.radius * 0.5, 18, 280);
                }
                if (!parBefore && this._isStageParEarned()) {
                    this._parCrownPop = 1.0;
                    this._spawnMiniStarConfetti(TOP_LEFT_X + 54, TOP_CY, 12, 165);
                }
            }
            if (ev.crashed) {
                this._hitstop = 0.038;
                this._sfx.playCrash();
                this._shake = 8;
                this._spawnSparks(this._model.ball.x, this._model.ball.y, '#FDA4AF', 18);
                this._spawnBurstRing(this._model.ball.x, this._model.ball.y, CERAMIC_CORAL, 46);
            }
        } else {
            this._model.stepStrokeSprings(dt);
        }
    }

    private _spawnBurstRing(x: number, y: number, color: string, maxR: number): void {
        const r = this._burstRings[this._ringCursor];
        this._ringCursor = (this._ringCursor + 1) % this._burstRings.length;
        r.active = true;
        r.x = x;
        r.y = y;
        r.r = 10;
        r.maxR = maxR;
        r.color = color;
        r.maxLife = 0.24;
        r.life = 0.24;
    }

    private _spawnStarMagnetPop(x: number, y: number): void {
        const slot = this._starMagnetPops.find((s) => !s.active) ?? this._starMagnetPops[0];
        slot.active = true;
        slot.startX = x;
        slot.startY = y;
        slot.x = x;
        slot.y = y;
        slot.maxLife = 0.17;
        slot.life = 0.17;
    }

    private _spawnSparks(x: number, y: number, color: string, count: number): void {
        for (let i = 0; i < count; i++) {
            const p = this._sparks[this._sparkCursor];
            this._sparkCursor = (this._sparkCursor + 1) % this._sparks.length;
            const a = Math.random() * Math.PI * 2;
            const spd = 60 + Math.random() * 195;
            p.active = true;
            p.kind = 'dot';
            p.x = x;
            p.y = y;
            p.vx = Math.cos(a) * spd;
            p.vy = Math.sin(a) * spd;
            p.gravity = 0;
            p.drag = 0;
            p.rot = 0;
            p.vRot = 0;
            p.color = color;
            p.size = 4 + Math.random() * 5.5;
            p.maxLife = 0.35 + Math.random() * 0.25;
            p.life = p.maxLife;
        }
    }

    /** Crisp tiny colored pastel paint droplets flinging softly off the moving brush nib! */
    private _spawnPaintDroplets(
        x: number,
        y: number,
        dirX: number,
        dirY: number,
        speed: number,
        color: string,
        count: number
    ): void {
        const nx = -dirY;
        const ny = dirX;
        const spdBoost = Math.min(1.5, 0.55 + speed / 680);
        for (let i = 0; i < count; i++) {
            const p = this._sparks[this._sparkCursor];
            this._sparkCursor = (this._sparkCursor + 1) % this._sparks.length;
            const side = (Math.random() < 0.5 ? -1 : 1) * (36 + Math.random() * 72);
            const back = -(16 + Math.random() * 44);
            p.active = true;
            p.kind = 'droplet';
            p.x = x + (Math.random() - 0.5) * 6;
            p.y = y + (Math.random() - 0.5) * 6;
            p.vx = (dirX * back + nx * side) * spdBoost;
            p.vy = (dirY * back + ny * side - 24) * spdBoost;
            p.gravity = 240;
            p.drag = 3.2;
            p.rot = 0;
            p.vRot = 0;
            p.color = i === 0 ? color : this._lerpHex(color, '#FFFFFF', 0.34);
            p.size = 2.2 + Math.random() * 2.0;
            p.maxLife = 0.24 + Math.random() * 0.16;
            p.life = p.maxLife;
        }
    }

    /** Crisp colorful 5-point mini-star confetti bursting across the sky (ZERO glow halo rings!). */
    private _spawnMiniStarConfetti(x: number, y: number, count: number, maxSpeed = 240): void {
        for (let i = 0; i < count; i++) {
            const p = this._sparks[this._sparkCursor];
            this._sparkCursor = (this._sparkCursor + 1) % this._sparks.length;
            const a = Math.random() * Math.PI * 2;
            const spd = 70 + Math.random() * maxSpeed;
            p.active = true;
            p.kind = 'star';
            p.x = x + (Math.random() - 0.5) * 14;
            p.y = y + (Math.random() - 0.5) * 14;
            p.vx = Math.cos(a) * spd;
            p.vy = Math.sin(a) * spd - 45;
            p.gravity = 210;
            p.drag = 1.65;
            p.rot = Math.random() * Math.PI * 2;
            p.vRot = (Math.random() - 0.5) * 12;
            p.color = CONFETTI_PALETTE[Math.floor(Math.random() * CONFETTI_PALETTE.length)];
            p.size = 5.0 + Math.random() * 4.5;
            p.maxLife = 0.52 + Math.random() * 0.36;
            p.life = p.maxLife;
        }
    }

    private _drawMiniStarPoly(g: Laya.Graphics, x: number, y: number, r: number, rot: number, color: string): void {
        const pts: number[] = [];
        for (let i = 0; i < 10; i++) {
            const a = rot - Math.PI * 0.5 + (i * Math.PI) / 5;
            const rad = i % 2 === 0 ? r : r * 0.45;
            pts.push(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
        }
        g.drawPoly(0, 0, pts, color, CERAMIC_INK, 0.9);
    }

    // ==================== Dreamy Celestial Pastel World + Storybook Glass Commercial UI ====================

    private _render(alpha: number): void {
        const g = this._layer.graphics;
        g.clear();

        // 1. Dynamic Celestial Sky Effects (static 40-strip aurora gradient & nebula cached on _skyBgLayer!)
        this._drawRainbowSkyEffects(g);

        // 2. Cosmic Wind Gust Corridors
        if (this._model.spec.winds) {
            for (const wz of this._model.spec.winds) {
                this._drawWindZone(g, wz);
            }
        }

        // 3. Radiant Gravity Planets (with Live Win-Prediction Halo on Sunny Goal!)
        for (const pl of this._model.spec.planets) {
            this._drawPlanet(g, pl);
        }

        // 4. Swirling Spiral Wormhole Portals
        if (this._model.spec.portals) {
            for (const portal of this._model.spec.portals) {
                this._drawPortalPair(g, portal);
            }
        }

        // 5. Orbital Diamond Switches & Prismatic Laser Gates
        if (this._model.spec.gates) {
            for (let gi = 0; gi < this._model.spec.gates.length; gi++) {
                this._drawSwitchGate(g, this._model.spec.gates[gi], this._model.gateUnlocked[gi] === true);
            }
        }

        // 6. Platforms & Clouds
        for (const plat of this._model.spec.platforms) {
            this._drawPlatform(g, plat);
        }

        // 7. Vivid Amethyst Crystals (with Impact-Time Ghosts for Moving Hazards!) & Radiant Floating Stars
        for (const cr of this._model.spec.crystals) {
            this._drawCrystal(g, cr);
        }
        const previewHits = !this._model.simulating ? this._previewData.starHits : [];
        for (let i = 0; i < this._model.stars.length; i++) {
            const st = this._model.stars[i];
            if (!st.collected) this._drawStar(g, st.x, st.y, 19, previewHits.includes(i));
        }

        // 8. Edit-Mode Ghost Breadcrumbs + Full-Horizon 320-Step Live Preview + Solver Hint Blueprint
        if (!this._model.simulating && !this._model.levelWon) {
            this._drawGhostAndPreview(g);
            if (this._model.hintRevealed && this._model.solutionHint) {
                this._drawHintStroke(g, this._model.solutionHint);
            }
        }

        // 9. Tactile Material Ink Strokes (highlighting targeted stroke when Eraser hovers over it!)
        for (let i = 0; i < this._model.strokes.length; i++) {
            this._drawInkStroke(g, this._model.strokes[i], i === this._eraseHoverIdx);
        }

        // 10. Expressive 3D Blue Buddy + Gravity Tether + Speed Lines + Silky Rainbow Stardust Ribbon
        this._drawTripoBuddyHero(g, alpha);

        // 10b. Elastic Star Magnet Pop Transitions
        for (const sp of this._starMagnetPops) {
            if (!sp.active) continue;
            const prog = 1 - sp.life / sp.maxLife;
            const popScale = prog < 0.45 ? 1 + (prog / 0.45) * 0.48 : Math.max(0, (1 - (prog - 0.45) / 0.55) * 1.48);
            const popAlpha = Math.max(0, 1 - Math.max(0, prog - 0.35) / 0.65);
            if (popScale > 0.05 && popAlpha > 0.02) {
                VfxDraw.withAlpha(g, popAlpha, () => {
                    UiIcons.drawStar(g, sp.x, sp.y, 19 * popScale, true, CERAMIC_INK, '#FDE047');
                });
            }
        }

        // 11. Subtle Impact Rings, Crisp Paint Droplets, Mini-Star Confetti & Pastel Sparks
        for (const r of this._burstRings) {
            if (!r.active) continue;
            const p = r.life / r.maxLife;
            VfxDraw.withAlpha(g, p * 0.36, () => {
                g.drawCircle(r.x, r.y, r.r, undefined, r.color, 1.8 * p + 0.6);
            });
        }
        for (const p of this._sparks) {
            if (!p.active) continue;
            const ratio = Math.max(0, p.life / p.maxLife);
            VfxDraw.withAlpha(g, ratio, () => {
                if (p.kind === 'star') {
                    this._drawMiniStarPoly(g, p.x, p.y, p.size * (0.65 + ratio * 0.45), p.rot, p.color);
                } else if (p.kind === 'droplet') {
                    const dr = p.size * (0.55 + ratio * 0.45);
                    g.drawCircle(p.x, p.y, dr, p.color, CERAMIC_INK, 0.75);
                    g.drawCircle(p.x - dr * 0.28, p.y - dr * 0.28, Math.max(0.7, dr * 0.28), CERAMIC_WHITE);
                } else {
                    g.drawCircle(p.x, p.y, p.size, p.color, CERAMIC_INK, 0.9);
                }
            });
        }

        // 12. Minimalist Ceramic Airy Cloud-Puzzle HUD
        this._drawHud(g);

        // 12b. Diegetic Canvas Brush / Eraser Cursor
        if (this._isCanvasCursorActive()) {
            this._drawCanvasCursor(g);
        }

        if (this._levelMenuOpen) {
            this._drawLevelMenu(g);
        } else if (this._isShowingResult()) {
            this._drawResultCard(g);
        }

        // 13. Global Touch Ripple Layer
        this._ui.drawRipples(g);
    }

    private _lerpHex(a: string, b: string, t: number): string {
        const ar = parseInt(a.slice(1, 3), 16);
        const ag = parseInt(a.slice(3, 5), 16);
        const ab = parseInt(a.slice(5, 7), 16);
        const br = parseInt(b.slice(1, 3), 16);
        const bg = parseInt(b.slice(3, 5), 16);
        const bb = parseInt(b.slice(5, 7), 16);
        const r = Math.round(ar + (br - ar) * t);
        const gg = Math.round(ag + (bg - ag) * t);
        const bl = Math.round(ab + (bb - ab) * t);
        return `#${r.toString(16).padStart(2, '0')}${gg.toString(16).padStart(2, '0')}${bl.toString(16).padStart(2, '0')}`;
    }

    /** Pre-renders static 40-strip aurora sky, rainbow arc & nebula washes once into a bitmap-cached background Sprite! */
    private _buildStaticSkyCache(): void {
        const g = this._skyBgLayer.graphics;
        g.clear();
        const stops = ['#9BE9FF', '#C4F7E6', '#F8F6CC', '#FFD9E3', '#E4D5FF', '#BFE3FF'];
        const strips = 40;
        const sh = H / strips;
        for (let i = 0; i < strips; i++) {
            const u = (i / (strips - 1)) * (stops.length - 1);
            const idx = Math.min(stops.length - 2, Math.floor(u));
            const col = this._lerpHex(stops[idx], stops[idx + 1], u - idx);
            g.drawRect(0, i * sh, W, sh + 1.5, col);
        }

        // Whisper-soft pastel rainbow sky arc (airy, zero heavy glow blobs)
        VfxDraw.withAlpha(g, 0.14, () => {
            g.drawCircle(W * 0.54, H + 210, 580, undefined, '#FFFFFF', 22);
            g.drawCircle(W * 0.54, H + 210, 556, undefined, '#FEF08A', 16);
            g.drawCircle(W * 0.54, H + 210, 536, undefined, '#FBCFE8', 16);
        });
        this._skyBgLayer.cacheAs = 'bitmap';
    }

    private _drawRainbowSkyEffects(g: Laya.Graphics): void {
        // Occasional gentle shooting star across upper sky
        const shootPh = (this._time * 0.24) % 1;
        if (shootPh < 0.28) {
            const st = shootPh / 0.28;
            const sx = 280 + st * 440;
            const sy = 76 + st * 125;
            VfxDraw.withAlpha(g, Math.sin(st * Math.PI) * 0.78, () => {
                g.drawLine(sx - 56, sy - 16, sx, sy, '#FFFFFF', 2.6);
                g.drawCircle(sx, sy, 3.5, '#FEF08A');
            });
        }

        VfxDraw.drawSpriteFit(g, this._atlas, 'saturn_bg', 92, 132, 290, 290, Math.sin(this._time * 0.6) * 0.04, 0.9);

        // Soft layered parallax storybook clouds (with lavender underside shading!)
        const clouds = [
            { x: 245, y: 122, s: 1.0 },
            { x: 645, y: 108, s: 0.84 },
            { x: 1085, y: 132, s: 1.12 },
            { x: 175, y: 560, s: 0.88 },
        ];
        for (let i = 0; i < clouds.length; i++) {
            const c = clouds[i];
            const cx = ((c.x + this._time * (7 + i * 1.8)) % (W + 180)) - 90;
            const s = c.s;
            VfxDraw.withAlpha(g, 0.42, () => {
                g.drawCircle(cx, c.y + 6 * s, 26 * s, '#C4B5FD');
                g.drawCircle(cx - 24 * s, c.y + 12 * s, 20 * s, '#C4B5FD');
                g.drawCircle(cx + 26 * s, c.y + 12 * s, 22 * s, '#C4B5FD');
            });
            VfxDraw.withAlpha(g, 0.9, () => {
                g.drawCircle(cx, c.y, 26 * s, '#FFFFFF');
                g.drawCircle(cx - 24 * s, c.y + 8 * s, 20 * s, '#FFFFFF');
                g.drawCircle(cx + 26 * s, c.y + 8 * s, 22 * s, '#FFFFFF');
                g.drawRect(cx - 26 * s, c.y + 6 * s, 52 * s, 22 * s, '#FFFFFF');
            });
        }

        // Sparkling 4-point celestial starlight twinkles
        for (let i = 0; i < 20; i++) {
            const sx = (i * 89 + 46) % (W - 60) + 30;
            const sy = (i * 59 + 72) % (H - 160) + 60;
            const tw = 3.2 + Math.sin(this._time * 3.8 + i) * 2.4;
            VfxDraw.withAlpha(g, 0.82, () => {
                g.drawLine(sx - tw, sy, sx + tw, sy, '#FFFFFF', 2);
                g.drawLine(sx, sy - tw, sx, sy + tw, '#FFFFFF', 2);
                g.drawCircle(sx, sy, 1.8, '#FEF08A');
            });
        }
    }

    private _drawWindZone(g: Laya.Graphics, wz: WindZone): void {
        VfxDraw.withAlpha(g, 0.16, () => {
            g.drawPath(wz.x, wz.y, roundRectPath(wz.w, wz.h, 24), { fillStyle: wz.color });
        });
        VfxDraw.withAlpha(g, 0.42, () => {
            g.drawPath(wz.x, wz.y, roundRectPath(wz.w, wz.h, 24), undefined, { strokeStyle: '#FFFFFF', lineWidth: 2.0 });
        });
        const mag = Math.hypot(wz.fx, wz.fy) || 1;
        const dx = wz.fx / mag;
        const dy = wz.fy / mag;
        const nx = -dy;
        const ny = dx;
        const cx = wz.x + wz.w * 0.5;
        const cy = wz.y + wz.h * 0.5;
        const padX = Math.max(12, Math.min(22, wz.w * 0.16));
        const padY = Math.max(12, Math.min(22, wz.h * 0.16));
        const halfW = Math.max(10, wz.w * 0.5 - padX);
        const halfH = Math.max(10, wz.h * 0.5 - padY);
        const crossSpan = Math.abs(nx) * halfW + Math.abs(ny) * halfH;
        const headCol = wz.color === '#F472B6' ? '#BE185D' : '#0284C7';

        // Animate every gust streak strictly along the normalized (wz.fx, wz.fy) flow vector clipped cleanly to the corridor!
        for (let k = 0; k < 6; k++) {
            const ph = (this._time * 1.15 + k * 0.1667) % 1;
            const lane = (((k * 0.6180339887) % 1) - 0.5) * 1.75;
            const ox = cx + nx * lane * crossSpan * 0.72;
            const oy = cy + ny * lane * crossSpan * 0.72;
            const rx = ox - cx;
            const ry = oy - cy;
            let tMin = -1e6;
            let tMax = 1e6;
            if (Math.abs(dx) > 0.001) {
                const t1 = (-halfW - rx) / dx;
                const t2 = (halfW - rx) / dx;
                tMin = Math.max(tMin, Math.min(t1, t2));
                tMax = Math.min(tMax, Math.max(t1, t2));
            }
            if (Math.abs(dy) > 0.001) {
                const t1 = (-halfH - ry) / dy;
                const t2 = (halfH - ry) / dy;
                tMin = Math.max(tMin, Math.min(t1, t2));
                tMax = Math.min(tMax, Math.max(t1, t2));
            }
            if (tMax <= tMin + 12) continue;
            const distAlong = tMin + ph * (tMax - tMin);
            const sx = ox + dx * distAlong;
            const sy = oy + dy * distAlong;
            const a = Math.sin(ph * Math.PI) * 0.88;
            const len = Math.min(22, (tMax - tMin) * 0.24);
            VfxDraw.withAlpha(g, a, () => {
                g.drawLine(sx - dx * len, sy - dy * len, sx + dx * len, sy + dy * len, '#FFFFFF', 3.0);
                const tipX = sx + dx * len;
                const tipY = sy + dy * len;
                g.drawLine(tipX - dx * 7 + nx * 6, tipY - dy * 7 + ny * 6, tipX, tipY, headCol, 2.4);
                g.drawLine(tipX - dx * 7 - nx * 6, tipY - dy * 7 - ny * 6, tipX, tipY, headCol, 2.4);
            });
        }
    }

    private _drawSwitchGate(g: Laya.Graphics, gt: SwitchGate, unlocked: boolean): void {
        // Dotted energy tether linking Switch Orb to Prismatic Gate
        const mx = (gt.gateA.x + gt.gateB.x) * 0.5;
        const my = (gt.gateA.y + gt.gateB.y) * 0.5;
        for (let i = 1; i < 10; i++) {
            const t = i / 10;
            const px = gt.switchPos.x + (mx - gt.switchPos.x) * t;
            const py = gt.switchPos.y + (my - gt.switchPos.y) * t;
            VfxDraw.withAlpha(g, unlocked ? 0.22 : 0.45, () => {
                g.drawCircle(px, py, 2.8, unlocked ? '#4ADE80' : gt.color);
            });
        }

        // Prismatic Gate Pylons + Crisp Laser Beam (dissolves cleanly when unlocked!)
        g.drawPoly(0, 0, hexPoly(gt.gateA.x, gt.gateA.y, 11), unlocked ? '#ECFDF5' : '#FFFBEB', unlocked ? CERAMIC_MINT : CERAMIC_GOLD, 1.8);
        g.drawPoly(0, 0, hexPoly(gt.gateB.x, gt.gateB.y, 11), unlocked ? '#ECFDF5' : '#FFFBEB', unlocked ? CERAMIC_MINT : CERAMIC_GOLD, 1.8);
        if (!unlocked) {
            VfxDraw.withAlpha(g, 0.88, () => g.drawLine(gt.gateA.x, gt.gateA.y, gt.gateB.x, gt.gateB.y, '#F59E0B', 6));
            g.drawLine(gt.gateA.x, gt.gateA.y, gt.gateB.x, gt.gateB.y, '#FFFFFF', 2.2);
        }

        // Floating Orbital Diamond Switch (clean PNG icon, zero glow aura!)
        const bob = Math.sin(this._time * 4.2) * 3.5;
        const sx = gt.switchPos.x;
        const sy = gt.switchPos.y + bob;
        UiIcons.drawDiamondSwitch(g, sx, sy, gt.switchRadius * 0.78, unlocked);
    }

    private _drawPlanet(g: Laya.Graphics, pl: GravityPlanet): void {
        const winPreview = pl.isGoal && !this._model.simulating && this._previewData.willWin;
        const rimCol = winPreview ? '#16A34A' : pl.isGoal ? '#F59E0B' : pl.strength < 0 ? '#EC4899' : '#0284C7';

        // ONE ultra-airy thin dashed gravity boundary ring (0.11 normal, 0.28 on win preview) — uncluttered pastel sky!
        const dashCount = Math.max(24, Math.round(pl.gravityRadius * 0.15));
        const stepA = (Math.PI * 2) / dashCount;
        const dashArc = stepA * 0.42;
        const rotPhase = this._time * (pl.strength < 0 ? -0.05 : 0.05);
        VfxDraw.withAlpha(g, winPreview ? 0.28 : 0.11, () => {
            for (let i = 0; i < dashCount; i++) {
                const a0 = rotPhase + i * stepA;
                const a1 = a0 + dashArc;
                g.drawLine(
                    pl.x + Math.cos(a0) * pl.gravityRadius,
                    pl.y + Math.sin(a0) * pl.gravityRadius,
                    pl.x + Math.cos(a1) * pl.gravityRadius,
                    pl.y + Math.sin(a1) * pl.gravityRadius,
                    rimCol,
                    winPreview ? 1.7 : 1.25
                );
            }
        });

        const key = pl.isGoal ? 'sunny_planet' : pl.strength < 0 ? 'repel_planet' : 'gravity_planet';
        const d = pl.radius * 2.42;
        const drew = VfxDraw.drawSpriteFit(g, this._atlas, key, pl.x, pl.y, d, d, Math.sin(this._time * 0.9 + pl.x) * 0.04);
        if (!drew) {
            g.drawCircle(pl.x, pl.y, pl.radius, pl.bodyColor, CERAMIC_INK, 2.2);
        }

        if (pl.isGoal) {
            const bob = Math.sin(this._time * 4.2) * 3.5;
            const crownR = winPreview ? 16 * (1 + Math.sin(this._time * 6) * 0.08) : 15;
            UiIcons.drawCrown(g, pl.x, pl.y - pl.radius - 16 + bob, crownR, '#FDE047', CERAMIC_INK);
        } else {
            // 4 crisp minimal inward/outward pull chevrons near planet body
            const sign = pl.strength < 0 ? 1 : -1;
            const chevCol = pl.strength < 0 ? '#EC4899' : '#0284C7';
            VfxDraw.withAlpha(g, 0.72, () => {
                for (let i = 0; i < 4; i++) {
                    const a = (i * Math.PI) / 2 + Math.PI * 0.25;
                    const rMid = pl.radius + 14 + Math.sin(this._time * 4) * 2.5 * sign;
                    const cx = pl.x + Math.cos(a) * rMid;
                    const cy = pl.y + Math.sin(a) * rMid;
                    const ux = Math.cos(a) * sign;
                    const uy = Math.sin(a) * sign;
                    const nx = -uy;
                    const ny = ux;
                    g.drawLines(
                        0,
                        0,
                        [cx - ux * 4.5 + nx * 5.2, cy - uy * 4.5 + ny * 5.2, cx + ux * 4.5, cy + uy * 4.5, cx - ux * 4.5 - nx * 5.2, cy - uy * 4.5 - ny * 5.2],
                        chevCol,
                        2.2
                    );
                }
            });
        }
    }

    private _drawPortalPair(g: Laya.Graphics, portal: WormholePair): void {
        // Subtle sparse dotted tether connecting Portal A -> Portal B
        const steps = 8;
        for (let i = 1; i < steps; i++) {
            const t = i / steps + ((this._time * 0.28) % (1 / steps));
            if (t >= 0.96) continue;
            const px = portal.a.x + (portal.b.x - portal.a.x) * t;
            const py = portal.a.y + (portal.b.y - portal.a.y) * t - Math.sin(t * Math.PI) * 32;
            VfxDraw.withAlpha(g, 0.28, () => {
                g.drawCircle(px, py, 2.5, portal.color);
            });
        }
        this._drawPortalNode(g, portal.a, portal.radius, portal.color, portal.exitAngleA);
        this._drawPortalNode(g, portal.b, portal.radius, portal.color, portal.exitAngleB);
    }

    private _drawPortalNode(g: Laya.Graphics, pos: Vec2, radius: number, color: string, exitAngle?: number): void {
        // Crisp compact swirling portal core + single clean minimal rim (zero stacked neon rings!)
        if (!UiIcons.drawIcon(g, 'portal', pos.x, pos.y, radius * 1.96, 0.98, this._time * 2.2)) {
            g.drawCircle(pos.x, pos.y, radius * 0.94, '#1E1B4B');
            for (let arm = 0; arm < 2; arm++) {
                const pts: number[] = [];
                for (let k = 0; k <= 8; k++) {
                    const frac = k / 8;
                    const a = this._time * 4.5 + arm * Math.PI + frac * 3.4;
                    const r = frac * radius * 0.72;
                    pts.push(pos.x + Math.cos(a) * r, pos.y + Math.sin(a) * r);
                }
                VfxDraw.withAlpha(g, 0.85, () => g.drawLines(0, 0, pts, '#FFFFFF', 2.0));
            }
            g.drawCircle(pos.x, pos.y, radius * 0.22, '#FFFFFF');
        }
        VfxDraw.withAlpha(g, 0.72, () => {
            g.drawCircle(pos.x, pos.y, radius, undefined, color, 2.0);
        });

        if (exitAngle !== undefined) {
            const ex = pos.x + Math.cos(exitAngle) * (radius + 26);
            const ey = pos.y + Math.sin(exitAngle) * (radius + 26);
            VfxDraw.drawArrow(g, pos.x + Math.cos(exitAngle) * (radius + 4), pos.y + Math.sin(exitAngle) * (radius + 4), ex, ey, '#FFFFFF', 3.4, 8.5, CERAMIC_INK);
        }
    }

    private _drawPlatform(g: Laya.Graphics, plat: PlatformBlock): void {
        const key = plat.bouncy ? 'pink_cloud' : 'purple_plat';
        const drew = VfxDraw.drawSpriteFit(
            g,
            this._atlas,
            key,
            plat.x,
            plat.y - (plat.bouncy ? 2 : 8),
            plat.w * 1.24,
            plat.h * 2.45,
            plat.angle
        );
        if (!drew) {
            g.save();
            g.translate(plat.x, plat.y);
            g.rotate(plat.angle);
            g.drawPath(
                -plat.w * 0.5,
                -plat.h * 0.5 + 4,
                roundRectPath(plat.w, plat.h, 12),
                { fillStyle: plat.sideColor },
                { strokeStyle: CERAMIC_INK, lineWidth: 2.0 }
            );
            g.drawPath(
                -plat.w * 0.5,
                -plat.h * 0.5,
                roundRectPath(plat.w, plat.h, 12),
                { fillStyle: plat.color },
                { strokeStyle: CERAMIC_INK, lineWidth: 2.0 }
            );
            g.restore();
        }
    }

    private _drawCrystal(g: Laya.Graphics, cr: CrystalHazard): void {
        const isMoving = Boolean(cr.ampX || cr.ampY);
        if (isMoving) {
            const x1 = cr.x - (cr.ampX ?? 0);
            const y1 = cr.y - (cr.ampY ?? 0);
            const x2 = cr.x + (cr.ampX ?? 0);
            const y2 = cr.y + (cr.ampY ?? 0);
            VfxDraw.withAlpha(g, 0.5, () => {
                g.drawLine(x1, y1, x2, y2, '#FFFFFF', 3.6);
                g.drawLine(x1, y1, x2, y2, '#F43F5E', 1.4);
            });
            g.drawPoly(0, 0, hexPoly(x1, y1, 5.5), CERAMIC_CORAL, CERAMIC_INK, 1.2);
            g.drawPoly(0, 0, hexPoly(x2, y2, 5.5), CERAMIC_CORAL, CERAMIC_INK, 1.2);
        }

        const pos = getCrystalPos(cr, this._model.simulating ? this._model.simTime : 0);

        // Clean impact-time ghost of moving crystals at preview crashTime (no glow halos!)
        if (!this._model.simulating && isMoving && this._previewData.willCrash && this._previewData.crashTime !== undefined) {
            const ghostPos = getCrystalPos(cr, this._previewData.crashTime);
            const cp = this._previewData.crashPos;
            const isCulprit =
                cp !== undefined &&
                Math.hypot(ghostPos.x - cp.x, ghostPos.y - cp.y) < cr.radius + ORBIT_BALL_RADIUS + 26;
            if (isCulprit) {
                VfxDraw.withAlpha(g, 0.42, () => {
                    g.drawLine(pos.x, pos.y, ghostPos.x, ghostPos.y, CERAMIC_CORAL, 2.4);
                });
            }
            const drewGhost = VfxDraw.drawSpriteFit(
                g,
                this._atlas,
                'crystal',
                ghostPos.x,
                ghostPos.y,
                cr.radius * 2.35,
                cr.radius * 2.35,
                0,
                isCulprit ? 0.44 : 0.24
            );
            if (!drewGhost) {
                VfxDraw.withAlpha(g, isCulprit ? 0.36 : 0.22, () => {
                    g.drawCircle(ghostPos.x, ghostPos.y, cr.radius, '#FDA4AF', '#E11D48', 1.6);
                });
            }
        }

        const bob = isMoving ? 0 : Math.sin(this._time * 2.5 + cr.x) * 3.5;
        const drew = VfxDraw.drawSpriteFit(
            g,
            this._atlas,
            'crystal',
            pos.x,
            pos.y + bob,
            cr.radius * 2.55,
            cr.radius * 2.55,
            Math.sin(this._time + cr.x) * 0.07
        );
        if (!drew) {
            g.drawCircle(pos.x, pos.y + bob, cr.radius, '#E0E7FF', CERAMIC_INK, 2.2);
        }
    }

    private _drawStar(g: Laya.Graphics, x: number, y: number, r: number, predictedHit: boolean): void {
        const bob = Math.sin(this._time * 4 + x * 0.02) * 4.5;
        let sx = x;
        let cy = y + bob;
        let scale = predictedHit ? 1.1 + Math.sin(this._time * 8) * 0.08 : 1.0;

        // Playful elastic magnetic lean when Buddy swoops close to grab the star!
        if (this._model.simulating && !this._model.levelWon && this._model.ball.alive) {
            const dx = this._model.ball.x - sx;
            const dy = this._model.ball.y - cy;
            const dist = Math.hypot(dx, dy);
            if (dist < 105 && dist > 1) {
                const pull = Math.pow(1 - dist / 105, 1.5);
                sx += (dx / dist) * pull * 10;
                cy += (dy / dist) * pull * 10;
                scale *= 1 + pull * 0.24;
            }
        }
        UiIcons.drawStar(g, sx, cy, r * scale, true, CERAMIC_INK, '#FDE047');
    }

    private _drawGhostAndPreview(g: Laya.Graphics): void {
        // Dashed previous-run Ghost Trail + Crash X Marker
        const ghost = this._model.ghostTrail;
        if (ghost.length >= 4) {
            for (let i = 0; i < ghost.length; i += 2) {
                const pt = ghost[i];
                VfxDraw.withAlpha(g, 0.36, () => {
                    g.drawCircle(pt.x, pt.y, 4.0, '#FB7185', '#FFFFFF', 1.1);
                });
            }
            if (this._model.lastCrashPos) {
                const cp = this._model.lastCrashPos;
                VfxDraw.withAlpha(g, 0.62, () => {
                    g.drawLine(cp.x - 7, cp.y - 7, cp.x + 7, cp.y + 7, '#E11D48', 2.6);
                    g.drawLine(cp.x + 7, cp.y - 7, cp.x - 7, cp.y + 7, '#E11D48', 2.6);
                });
            }
        }

        // Full-Horizon 320-Step Live Launch Preview with animated marching pearl phase (breaks cleanly across wormholes!)
        const prev = this._previewData.points;
        const winReady = this._previewData.willWin;
        const willCrash = this._previewData.willCrash;
        const pearlStep = 19;
        const phaseOffset = (this._time * 38) % pearlStep;
        let segAcc = 0;
        let nextMark = phaseOffset;
        let drawn = 0;
        for (let i = 1; i < prev.length; i++) {
            const p1 = prev[i - 1];
            const p2 = prev[i];
            const seg = Math.hypot(p2.x - p1.x, p2.y - p1.y);
            if (seg > 120) {
                // Clean break across wormhole teleport!
                segAcc = 0;
                nextMark = phaseOffset;
                continue;
            }
            if (seg < 0.5) continue;
            while (nextMark <= segAcc + seg && drawn < 76) {
                const frac = Math.max(0, Math.min(1, (nextMark - segAcc) / seg));
                const px = p1.x + (p2.x - p1.x) * frac;
                const py = p1.y + (p2.y - p1.y) * frac;
                drawn++;
                const fade = Math.max(0.22, 1 - drawn / 68);
                const nearCrash = willCrash && i > prev.length - 28;
                const fillCol = winReady ? '#FEF08A' : nearCrash ? '#FFE4E6' : '#FFFFFF';
                const strokeCol = winReady ? '#059669' : nearCrash ? '#E11D48' : CERAMIC_INK;
                VfxDraw.withAlpha(g, fade * 0.92, () => {
                    g.drawCircle(px, py, 3.6 + fade * 2.2, fillCol, strokeCol, 1.35);
                });
                nextMark += pearlStep;
            }
            segAcc += seg;
        }

        // Crisp Impact Bounce Diamonds along predicted path!
        for (const bp of this._previewData.bouncePoints) {
            VfxDraw.withAlpha(g, 0.88, () => {
                g.drawPoly(bp.x, bp.y, [0, -6.5, 6.5, 0, 0, 6.5, -6.5, 0], '#FDE047', CERAMIC_INK, 1.4);
            });
        }

        // Clean Compact Rose X at predicted crash point (zero glow aura!)
        if (willCrash && this._previewData.crashPos) {
            const cx = Math.max(28, Math.min(W - 28, this._previewData.crashPos.x));
            const cy = Math.max(28, Math.min(H - 28, this._previewData.crashPos.y));
            const arm = 8.5;
            VfxDraw.withAlpha(g, 0.9, () => {
                g.drawLine(cx - arm, cy - arm, cx + arm, cy + arm, '#FFFFFF', 4.6);
                g.drawLine(cx + arm, cy - arm, cx - arm, cy + arm, '#FFFFFF', 4.6);
                g.drawLine(cx - arm, cy - arm, cx + arm, cy + arm, '#E11D48', 2.6);
                g.drawLine(cx + arm, cy - arm, cx - arm, cy + arm, '#E11D48', 2.6);
            });
        }
    }

    private _drawHintStroke(g: Laya.Graphics, hint: InkStroke): void {
        const pts = hint.points;
        if (pts.length < 2) return;
        const pulse = 0.56 + Math.sin(this._time * 4.5) * 0.18;

        // Uniform arc-length dashed hint curve
        const dashLen = 14;
        const gapLen = 10;
        const period = dashLen + gapLen;
        let acc = 0;
        for (let i = 0; i < pts.length - 1; i++) {
            const p1 = pts[i];
            const p2 = pts[i + 1];
            const dx = p2.x - p1.x;
            const dy = p2.y - p1.y;
            const seg = Math.hypot(dx, dy);
            if (seg < 1) continue;
            let pos = 0;
            while (pos < seg) {
                const mod = (acc + pos) % period;
                if (mod < dashLen) {
                    const step = Math.min(dashLen - mod, seg - pos);
                    const t0 = pos / seg;
                    const t1 = (pos + step) / seg;
                    const ax = p1.x + dx * t0;
                    const ay = p1.y + dy * t0;
                    const bx0 = p1.x + dx * t1;
                    const by0 = p1.y + dy * t1;
                    VfxDraw.withAlpha(g, 0.82 * pulse, () => {
                        g.drawLine(ax, ay, bx0, by0, hint.color, 6.0);
                        g.drawLine(ax, ay, bx0, by0, '#FFFFFF', 2.0);
                    });
                    pos += step;
                } else {
                    pos += Math.min(period - mod, seg - pos);
                }
            }
            acc += seg;
        }

        // Animated flowing bead tracing the hint from start -> end
        const prog = (this._time * 0.62) % 1;
        const fIdx = prog * (pts.length - 1);
        const i0 = Math.min(pts.length - 2, Math.floor(fIdx));
        const frac = fIdx - i0;
        const bx = pts[i0].x + (pts[i0 + 1].x - pts[i0].x) * frac;
        const by = pts[i0].y + (pts[i0 + 1].y - pts[i0].y) * frac;
        g.drawCircle(bx, by, 5.5, '#FEF08A', CERAMIC_INK, 1.5);

        // Minimal Start & End anchor dots + Ceramic Keycap above midpoint
        const pStart = pts[0];
        const pEnd = pts[pts.length - 1];
        g.drawCircle(pStart.x, pStart.y, 4.5, '#FEF08A', CERAMIC_INK, 1.4);
        g.drawCircle(pEnd.x, pEnd.y, 5.5, hint.color, '#FFFFFF', 1.6);
        const pMid = pts[Math.floor(pts.length * 0.5)];
        const keyTxt = hint.kind === 'normal' ? '1' : hint.kind === 'bounce' ? '2' : '3';
        this._drawCeramicKeycap(g, pMid.x, pMid.y - 22, keyTxt);
    }

    private _drawInkStroke(g: Laya.Graphics, st: InkStroke, eraseTarget = false): void {
        if (st.points.length < 2) return;
        const amp = st.wobbleAmp ?? 0;
        let renderPts: Vec2[] = st.points;
        if (amp > 0.05) {
            // Subdivide very short strokes visually so even 2–4 point trampoline pads bow like plucked strings!
            let basePts = st.points;
            if (basePts.length < 6) {
                const sub: Vec2[] = [];
                const totalSamples = 7;
                const lastIdx = basePts.length - 1;
                for (let s = 0; s <= totalSamples; s++) {
                    const u = (s / totalSamples) * lastIdx;
                    const i0 = Math.min(lastIdx - 1, Math.floor(u));
                    const f = u - i0;
                    sub.push({
                        x: basePts[i0].x + (basePts[i0 + 1].x - basePts[i0].x) * f,
                        y: basePts[i0].y + (basePts[i0 + 1].y - basePts[i0].y) * f,
                    });
                }
                basePts = sub;
            }
            const first = basePts[0];
            const last = basePts[basePts.length - 1];
            const chordDx = last.x - first.x;
            const chordDy = last.y - first.y;
            const chordLen = Math.hypot(chordDx, chordDy) || 1;
            const wnx = st.wobbleNx ?? -chordDy / chordLen;
            const wny = st.wobbleNy ?? chordDx / chordLen;
            const phase = st.wobblePhase ?? 0;
            const centerT = st.wobbleCenterT ?? 0.5;
            const isBoost = st.kind === 'boost';
            const n = basePts.length;
            renderPts = [];
            for (let i = 0; i < n; i++) {
                const p = basePts[i];
                const t = i / (n - 1);
                const anchorEnv = Math.sin(t * Math.PI);
                const localEnv = 0.45 + 0.55 * Math.exp(-Math.pow((t - centerT) * 2.5, 2));
                const wave = isBoost ? Math.sin(phase - t * 6.5) : Math.sin(phase);
                const disp = wave * amp * anchorEnv * localEnv;
                renderPts.push({ x: p.x + wnx * disp, y: p.y + wny * disp });
            }
        }

        const flat: number[] = [];
        const shadowFlat: number[] = [];
        for (const p of renderPts) {
            flat.push(p.x, p.y);
            shadowFlat.push(p.x, p.y + 4);
        }
        const flash = st.bounceFlash ?? 0;

        // Eraser hover pre-selection highlight so player sees exact targeted stroke before click/sweep
        if (eraseTarget) {
            const ePulse = 0.65 + Math.sin(this._time * 12) * 0.35;
            VfxDraw.withAlpha(g, 0.34 * ePulse, () => {
                g.drawLines(0, 0, flat, CERAMIC_CORAL, 24);
            });
        }

        // Layer 1: Feather-light elevation drop shadow
        VfxDraw.withAlpha(g, 0.14, () => {
            g.drawLines(0, 0, shadowFlat, CERAMIC_INK, 15);
        });
        // Layer 2: Soft lavender-ink contour + vibrant colored core
        g.drawLines(0, 0, flat, eraseTarget ? '#E11D48' : CERAMIC_INK, 15 + flash * 4.5);
        g.drawLines(0, 0, flat, eraseTarget ? '#FDA4AF' : st.color, 11 + flash * 3.5);
        // Rounded end-caps
        const p0 = renderPts[0];
        const pEnd = renderPts[renderPts.length - 1];
        g.drawCircle(p0.x, p0.y, 7 + flash * 1.8, eraseTarget ? '#FDA4AF' : st.color, eraseTarget ? '#E11D48' : CERAMIC_INK, 2.0);
        g.drawCircle(pEnd.x, pEnd.y, 7 + flash * 1.8, eraseTarget ? '#FDA4AF' : st.color, eraseTarget ? '#E11D48' : CERAMIC_INK, 2.0);

        if (st.kind === 'normal') {
            VfxDraw.withAlpha(g, 0.58, () => {
                g.drawLines(0, -2.5, flat, '#FFFFFF', 3.0);
            });
        } else if (st.kind === 'bounce') {
            VfxDraw.withAlpha(g, 0.45 + flash * 0.45, () => {
                g.drawLines(0, -2, flat, '#FCE7F3', 3.4);
            });
            let distAcc = (this._time * 24) % 24;
            for (let i = 0; i < renderPts.length - 1; i++) {
                const p1 = renderPts[i];
                const p2 = renderPts[i + 1];
                const seg = Math.hypot(p2.x - p1.x, p2.y - p1.y);
                if (seg < 1) continue;
                let cur = 24 - distAcc;
                while (cur <= seg) {
                    const t = cur / seg;
                    const cx = p1.x + (p2.x - p1.x) * t;
                    const cy = p1.y + (p2.y - p1.y) * t;
                    g.drawCircle(cx, cy, 3.6 + flash * 1.4, '#FEF08A', CERAMIC_INK, 1.0);
                    cur += 24;
                }
                distAcc = (distAcc + seg) % 24;
            }
        } else if (st.kind === 'boost') {
            const phase = (this._time * 82) % 26;
            let distAcc = phase;
            for (let i = 0; i < renderPts.length - 1; i++) {
                const p1 = renderPts[i];
                const p2 = renderPts[i + 1];
                const dx = p2.x - p1.x;
                const dy = p2.y - p1.y;
                const seg = Math.hypot(dx, dy);
                if (seg < 1) continue;
                const tx = dx / seg;
                const ty = dy / seg;
                const nx = -ty;
                const ny = tx;
                let cur = 26 - distAcc;
                while (cur <= seg) {
                    const t = cur / seg;
                    const cx = p1.x + dx * t;
                    const cy = p1.y + dy * t;
                    const tipX = cx + tx * 5.5;
                    const tipY = cy + ty * 5.5;
                    const backX = cx - tx * 4;
                    const backY = cy - ty * 4;
                    g.drawLine(backX + nx * 4.5, backY + ny * 4.5, tipX, tipY, '#FFFFFF', 2.4);
                    g.drawLine(backX - nx * 4.5, backY - ny * 4.5, tipX, tipY, '#FFFFFF', 2.4);
                    cur += 26;
                }
                distAcc = (distAcc + seg) % 26;
            }
        }
    }

    private _drawTripoBuddyHero(g: Laya.Graphics, alpha: number): void {
        const b = this._model.ball;
        if (!b.alive) return;
        const bx = b.prevX + (b.x - b.prevX) * alpha;
        const by = b.prevY + (b.y - b.prevY) * alpha;
        const speed = Math.hypot(b.vx, b.vy);

        // Subtle single clean thin dotted pull-line while Buddy is inside a planet's gravity well (zero halo rings!)
        if (this._model.simulating && !this._model.levelWon) {
            for (const pl of this._model.spec.planets) {
                const dx = pl.x - bx;
                const dy = pl.y - by;
                const dist = Math.hypot(dx, dy);
                if (dist < pl.gravityRadius && dist > pl.radius * 0.5) {
                    const pull = Math.max(0.16, Math.min(1, 1 - (dist - pl.radius) / Math.max(1, pl.gravityRadius - pl.radius)));
                    const col = pl.isGoal ? '#F59E0B' : pl.strength < 0 ? '#EC4899' : '#0284C7';
                    const ux = dx / dist;
                    const uy = dy / dist;
                    const tx = pl.x - ux * (pl.radius + 4);
                    const ty = pl.y - uy * (pl.radius + 4);
                    const dir = pl.strength < 0 ? -1 : 1;
                    for (let k = 0; k < 6; k++) {
                        const t = (((this._time * 0.9 * dir + k / 6) % 1) + 1) % 1;
                        const px = bx + (tx - bx) * t;
                        const py = by + (ty - by) * t;
                        VfxDraw.withAlpha(g, 0.22 + pull * 0.34, () => {
                            g.drawCircle(px, py, 2.2, col);
                        });
                    }
                }
            }
        }

        // Silky Multi-Hue Pastel Rainbow Stardust Ribbon Trail (clean break across wormhole teleports > 120px!)
        if (b.trail.length >= 2) {
            const rainbow = ['#7DD3FC', '#A5B4FC', '#F9A8D4', '#FDE047'];
            for (let i = 1; i < b.trail.length; i++) {
                const p1 = b.trail[i - 1];
                const p2 = b.trail[i];
                if (Math.hypot(p2.x - p1.x, p2.y - p1.y) > 120) continue;
                const ratio = i / b.trail.length;
                const col = this._model.levelWon ? '#FDE047' : rainbow[Math.floor(ratio * rainbow.length) % rainbow.length];
                VfxDraw.withAlpha(g, ratio * 0.68, () => {
                    g.drawLine(p1.x, p1.y, p2.x, p2.y, col, 2.8 + ratio * 10);
                });
            }
        }

        // Subtle high-velocity speed lines above 600 px/s
        if (this._model.simulating && !this._model.levelWon && speed > 600) {
            const intensity = Math.min(1, (speed - 600) / 360);
            const ux = b.vx / speed;
            const uy = b.vy / speed;
            const nx = -uy;
            const ny = ux;
            for (let k = 0; k < 4; k++) {
                const side = (k - 1.5) * 14;
                const ph = (this._time * 7.5 + k * 0.27) % 1;
                const back = 18 + ph * 26;
                const len = 22 + intensity * 24;
                const sx = bx - ux * back + nx * side;
                const sy = by - uy * back + ny * side;
                VfxDraw.withAlpha(g, (0.24 + intensity * 0.38) * (1 - ph * 0.65), () => {
                    g.drawLine(sx, sy, sx - ux * len, sy - uy * len, k % 2 === 0 ? '#FFFFFF' : '#7DD3FC', 2.0);
                });
            }
        }

        const isAirborne = this._model.simulating || this._model.levelWon;
        const key = isAirborne
            ? `buddy_jump_${Math.floor(this._time * 10) % 6}`
            : `buddy_idle_${Math.floor(this._time * 5.5) % 4}`;
        const flipX = b.vx < -25;
        const spin = isAirborne && !this._model.levelWon ? Math.sin(b.rot * 0.65) * 0.16 : 0;
        const tilt = this._model.levelWon
            ? Math.sin(this._time * 14) * 0.28
            : isAirborne
              ? Math.max(-0.42, Math.min(0.42, b.vy * 0.00105)) * (flipX ? -1 : 1) + spin
              : Math.sin(this._time * 3.5) * 0.06;

        // Expressive elastic squash-and-stretch (110ms launch crouch, launch pop, bounce, portal squeeze + flight stretch)
        const springActive =
            this._launchWindupActive ||
            Math.abs(this._buddyScaleX - 1) > 0.015 ||
            Math.abs(this._buddyScaleY - 1) > 0.015;
        let sx = this._buddyScaleX;
        let sy = this._buddyScaleY;
        const crouchDropY = this._launchWindupActive
            ? 6.5 * Math.sin(Math.min(1, this._launchWindupTimer / LAUNCH_ANTICIPATION_DUR) * Math.PI * 0.5)
            : 0;
        let flightStretch = 1.0;
        let stretchAngle = 0;
        if (!springActive) {
            if (isAirborne && !this._model.levelWon && speed > 110) {
                flightStretch = 1 + Math.min(0.22, ((speed - 110) / 820) * 0.22);
                stretchAngle = Math.atan2(b.vy, b.vx);
            } else if (!isAirborne) {
                const idleBreath = 1 + Math.sin(this._time * 3.5) * 0.025;
                sx = idleBreath;
                sy = 1 / idleBreath;
            }
        }

        const baseSize = ORBIT_BALL_RADIUS * 3.85;
        const tex = this._atlas.get(key);
        if (tex) {
            const tw = Math.max(1, tex.width || tex.sourceWidth || 100);
            const th = Math.max(1, tex.height || tex.sourceHeight || 100);
            const fit = Math.min(baseSize / tw, baseSize / th);
            const w = tw * fit;
            const h = th * fit;
            const m = new Laya.Matrix();
            m.translate(-w * 0.5, -h * 0.5);
            if (flipX) m.scale(-1, 1);
            if (Math.abs(sx - 1) > 0.004 || Math.abs(sy - 1) > 0.004) {
                m.scale(sx, sy);
            }
            if (Math.abs(tilt) > 0.001) m.rotate(tilt);
            if (Math.abs(flightStretch - 1) > 0.004) {
                m.rotate(-stretchAngle);
                m.scale(flightStretch, 1 / flightStretch);
                m.rotate(stretchAngle);
            }
            m.translate(bx, by - 6 + crouchDropY);
            g.drawTexture(tex, 0, 0, w, h, m, 1, null, null);
        } else {
            g.drawCircle(bx, by + crouchDropY, ORBIT_BALL_RADIUS, '#78B7FF', CERAMIC_INK, 2.2);
        }
    }

    /** Minimalist diegetic canvas cursor: clean nib + tiny ink micro-bar (minimal dashed ring ONLY for Eraser!). */
    private _drawCanvasCursor(g: Laya.Graphics): void {
        const px = this._pointer.x;
        const py = this._pointer.y;
        const inkRatio = this._model.getRemainingInk() / Math.max(1, this._model.spec.inkBudget);

        if (this._model.tool === 'erase') {
            const r = 28;
            const hitStroke = this._eraseHoverIdx >= 0;
            const rot = this._time * (hitStroke ? 2.6 : 1.1);
            const dashes = 12;
            const stepA = (Math.PI * 2) / dashes;
            const col = hitStroke ? '#E11D48' : CERAMIC_CORAL;
            VfxDraw.withAlpha(g, hitStroke ? 0.85 : 0.65, () => {
                for (let i = 0; i < dashes; i++) {
                    const a0 = rot + i * stepA;
                    const a1 = a0 + stepA * 0.52;
                    g.drawLine(px + Math.cos(a0) * r, py + Math.sin(a0) * r, px + Math.cos(a1) * r, py + Math.sin(a1) * r, col, 1.8);
                }
            });
            g.drawLine(px - 4, py - 4, px + 4, py + 4, col, 1.8);
            g.drawLine(px + 4, py - 4, px - 4, py + 4, col, 1.8);
            return;
        }

        const blocked = this._isPointBlockedFromDrawing(px, py);
        const col = blocked || inkRatio < 0.015 ? CERAMIC_CORAL : INK_COLORS[this._model.inkKind];

        // Live directional Boost chevrons projecting forward only while actively dragging Boost ink
        if (this._activeStroke?.kind === 'boost' && this._activeStroke.points.length >= 2) {
            const pts = this._activeStroke.points;
            const pA = pts[pts.length - 2];
            const pB = pts[pts.length - 1];
            const dx = pB.x - pA.x;
            const dy = pB.y - pA.y;
            const seg = Math.hypot(dx, dy);
            if (seg > 1) {
                const tx = dx / seg;
                const ty = dy / seg;
                const nx = -ty;
                const ny = tx;
                const pulse = (this._time * 2.6) % 1;
                for (let k = 0; k < 2; k++) {
                    const dist = 16 + k * 10 + pulse * 5;
                    const cx = px + tx * dist;
                    const cy = py + ty * dist;
                    VfxDraw.withAlpha(g, 0.85 - k * 0.28, () => {
                        g.drawLine(cx - tx * 4.5 + nx * 5, cy - ty * 4.5 + ny * 5, cx + tx * 4.5, cy + ty * 4.5, '#14B8A6', 2.2);
                        g.drawLine(cx - tx * 4.5 - nx * 5, cy - ty * 4.5 - ny * 5, cx + tx * 4.5, cy + ty * 4.5, '#14B8A6', 2.2);
                    });
                }
            }
        }

        // Clean colored nib dot (zero surrounding circular ring!)
        const nibR = this._activeStroke ? 6.0 : 4.8;
        g.drawCircle(px, py, nibR, col, CERAMIC_INK, 1.6);
        g.drawCircle(px - 1.2, py - 1.2, 1.5, CERAMIC_WHITE);

        // Tiny slim horizontal ink micro-bar right beneath nib
        const barW = 22;
        const barH = 3.5;
        const bx = px - barW * 0.5;
        const by = py + 11;
        VfxDraw.withAlpha(g, 0.85, () => {
            g.drawPath(bx, by, roundRectPath(barW, barH, 1.8), { fillStyle: '#EDE9FE' }, { strokeStyle: CERAMIC_BORDER, lineWidth: 0.8 });
            const fw = Math.max(2, barW * Math.max(0, Math.min(1, inkRatio)));
            g.drawPath(bx, by, roundRectPath(fw, barH, 1.8), { fillStyle: inkRatio < 0.15 ? CERAMIC_CORAL : col });
        });
    }

    // ==================== Minimalist Ceramic / Airy Cloud-Puzzle UI Primitives ====================

    private _drawCeramicCapsule(
        g: Laya.Graphics,
        x: number,
        y: number,
        w: number,
        h: number,
        opts: { fill?: string; alpha?: number; border?: string; borderW?: number; shadowY?: number } = {}
    ): void {
        const r = h * 0.5;
        const fill = opts.fill ?? CERAMIC_WHITE;
        const alpha = opts.alpha ?? 0.86;
        const border = opts.border ?? CERAMIC_BORDER;
        const borderW = opts.borderW ?? 1.4;
        const shadowY = opts.shadowY ?? 3;
        if (shadowY > 0) {
            VfxDraw.withAlpha(g, 0.14, () => {
                g.drawPath(x, y + shadowY, roundRectPath(w, h, r), { fillStyle: CERAMIC_INK });
            });
        }
        VfxDraw.withAlpha(g, alpha, () => {
            g.drawPath(
                x,
                y,
                roundRectPath(w, h, r),
                { fillStyle: fill },
                borderW > 0 ? { strokeStyle: border, lineWidth: borderW } : undefined
            );
        });
    }

    private _drawCeramicCard(
        g: Laya.Graphics,
        x: number,
        y: number,
        w: number,
        h: number,
        r = 26,
        border = CERAMIC_BORDER
    ): void {
        VfxDraw.withAlpha(g, 0.14, () => {
            g.drawPath(x, y + 6, roundRectPath(w, h, r), { fillStyle: CERAMIC_INK });
        });
        VfxDraw.withAlpha(g, 0.94, () => {
            g.drawPath(x, y, roundRectPath(w, h, r), { fillStyle: CERAMIC_WHITE }, { strokeStyle: border, lineWidth: 1.5 });
        });
    }

    private _drawCeramicCircleBtn(
        g: Laya.Graphics,
        o: {
            cx: number;
            cy: number;
            r: number;
            fill?: string;
            alpha?: number;
            border?: string;
            borderW?: number;
            active?: boolean;
            disabled?: boolean;
            breathe?: number;
            spring?: UiButtonSpring;
        }
    ): { cx: number; cy: number; scale: number } {
        const sp = o.spring ?? { hoverT: 0, pressT: 0, popT: 0, shakeT: 0 };
        const popBoost = Math.sin(sp.popT * Math.PI) * 0.1;
        const breatheBoost = (o.breathe ?? 0) * 0.032;
        const scale = 1 + sp.hoverT * 0.06 - sp.pressT * 0.07 + popBoost + breatheBoost;
        const liftY = (o.active ? -1.5 : 0) - sp.hoverT * 2.5 + sp.pressT * 2.0;
        const shakeX = Math.sin(sp.shakeT * 36) * 4.0 * sp.shakeT;
        const cx = o.cx + shakeX;
        const cy = o.cy + liftY;
        const r = o.r * scale;
        const fill = o.fill ?? CERAMIC_WHITE;
        const alpha = o.alpha ?? 0.9;
        const border = o.border ?? CERAMIC_BORDER;
        const borderW = o.borderW ?? (o.active ? 2.0 : 1.4);

        const drawBody = () => {
            VfxDraw.withAlpha(g, 0.14, () => {
                g.drawCircle(cx, cy + 3, r, CERAMIC_INK);
            });
            VfxDraw.withAlpha(g, alpha, () => {
                g.drawCircle(cx, cy, r, fill, border, borderW);
            });
        };
        if (o.disabled) VfxDraw.withAlpha(g, 0.42, drawBody);
        else drawBody();

        return { cx, cy, scale };
    }

    private _drawCeramicRectBtn(
        g: Laya.Graphics,
        o: {
            x: number;
            y: number;
            w: number;
            h: number;
            r: number;
            fill?: string;
            alpha?: number;
            border?: string;
            borderW?: number;
            active?: boolean;
            spring?: UiButtonSpring;
        }
    ): { cx: number; cy: number; x: number; y: number; w: number; h: number; scale: number } {
        const sp = o.spring ?? { hoverT: 0, pressT: 0, popT: 0, shakeT: 0 };
        const scale = 1 + sp.hoverT * 0.04 - sp.pressT * 0.045 + Math.sin(sp.popT * Math.PI) * 0.07;
        const liftY = (o.active ? -1.5 : 0) - sp.hoverT * 2.5 + sp.pressT * 2.0;
        const shakeX = Math.sin(sp.shakeT * 36) * 4.0 * sp.shakeT;
        const sw = o.w * scale;
        const sh = o.h * scale;
        const bx = o.x + (o.w - sw) * 0.5 + shakeX;
        const by = o.y + (o.h - sh) * 0.5 + liftY;
        const border = o.border ?? CERAMIC_BORDER;
        const borderW = o.borderW ?? (o.active ? 2.0 : 1.4);

        VfxDraw.withAlpha(g, 0.13, () => {
            g.drawPath(bx, by + 3, roundRectPath(sw, sh, o.r), { fillStyle: CERAMIC_INK });
        });
        VfxDraw.withAlpha(g, o.alpha ?? 0.92, () => {
            g.drawPath(bx, by, roundRectPath(sw, sh, o.r), { fillStyle: o.fill ?? CERAMIC_WHITE }, { strokeStyle: border, lineWidth: borderW });
        });
        return { cx: bx + sw * 0.5, cy: by + sh * 0.5, x: bx, y: by, w: sw, h: sh, scale };
    }

    private _drawCeramicKeycap(g: Laya.Graphics, cx: number, cy: number, label: string): void {
        const w = Math.max(15, label.length * 6.5 + 8);
        const h = 15;
        VfxDraw.withAlpha(g, 0.94, () => {
            g.drawPath(cx - w * 0.5, cy - h * 0.5, roundRectPath(w, h, h * 0.5), { fillStyle: '#F6F3FF' }, { strokeStyle: CERAMIC_BORDER, lineWidth: 1.0 });
        });
        VfxDraw.drawText(g, label, cx, cy - 5, 'bold 10px PingFang SC', CERAMIC_MUTED, 'transparent', 0);
    }

    private _drawCeramicTooltip(g: Laya.Graphics, cx: number, anchorY: number, label: string, placeBelow = false): void {
        let charUnits = 0;
        for (let i = 0; i < label.length; i++) {
            charUnits += label.charCodeAt(i) > 255 ? 1.0 : 0.6;
        }
        const w = Math.max(46, Math.round(charUnits * 14 + 22));
        const h = 26;
        const x = Math.max(10, Math.min(W - w - 10, cx - w * 0.5));
        const y = placeBelow ? anchorY + 6 : anchorY - h - 6;
        VfxDraw.withAlpha(g, 0.12, () => {
            g.drawPath(x, y + 2.5, roundRectPath(w, h, h * 0.5), { fillStyle: CERAMIC_INK });
        });
        VfxDraw.withAlpha(g, 0.96, () => {
            g.drawPath(x, y, roundRectPath(w, h, h * 0.5), { fillStyle: CERAMIC_WHITE }, { strokeStyle: CERAMIC_BORDER, lineWidth: 1.3 });
        });
        VfxDraw.drawText(g, label, x + w * 0.5, y + 6, 'bold 12px PingFang SC', CERAMIC_INK, 'transparent', 0);
    }

    private _drawWatercolorInkBar(
        g: Laya.Graphics,
        x: number,
        y: number,
        w: number,
        h: number,
        ratio: number,
        trailRatio: number,
        fillCol: string,
        parRatio: number,
        lowPulse: number
    ): void {
        const r = h * 0.5;
        const val = Math.max(0, Math.min(1, ratio));
        const trail = Math.max(val, Math.min(1, trailRatio));

        VfxDraw.withAlpha(g, 0.85, () => {
            g.drawPath(x, y, roundRectPath(w, h, r), { fillStyle: '#EDE9FE' });
        });
        if (trail > 0.015) {
            const tw = Math.max(h * 0.75, w * trail);
            VfxDraw.withAlpha(g, 0.72, () => {
                g.drawPath(x, y, roundRectPath(tw, h, r), { fillStyle: '#FDE68A' });
            });
        }
        if (val > 0.015) {
            const fw = Math.max(h * 0.75, w * val);
            g.drawPath(x, y, roundRectPath(fw, h, r), { fillStyle: fillCol });
            VfxDraw.withAlpha(g, 0.36, () => {
                g.drawPath(x + 3, y + 1.5, roundRectPath(Math.max(4, fw - 6), Math.max(2, h * 0.32), r * 0.45), { fillStyle: CERAMIC_WHITE });
            });
        }
        if (lowPulse > 0.02) {
            VfxDraw.withAlpha(g, lowPulse * 0.36, () => {
                g.drawPath(x, y, roundRectPath(w, h, r), { fillStyle: CERAMIC_CORAL });
            });
        }
        g.drawPath(x, y, roundRectPath(w, h, r), undefined, { strokeStyle: CERAMIC_BORDER, lineWidth: 1.2 });

        // Delicate golden PAR tick mark
        if (parRatio > 0.05 && parRatio < 0.95) {
            const px = x + w * parRatio;
            g.drawLine(px, y - 2, px, y + h + 2, CERAMIC_GOLD, 1.8);
            g.drawCircle(px, y - 3.5, 2.2, '#FDE047', CERAMIC_GOLD, 0.8);
        }
    }

    private _drawActiveBrushIcon(g: Laya.Graphics, cx: number, cy: number, r: number): void {
        if (this._model.inkKind === 'bounce') UiIcons.drawBounceBrush(g, cx, cy, r, INK_COLORS.bounce);
        else if (this._model.inkKind === 'boost') UiIcons.drawBoostBrush(g, cx, cy, r, INK_COLORS.boost);
        else UiIcons.drawBridgeBrush(g, cx, cy, r, INK_COLORS.normal);
    }

    private _getStageLabel(): string {
        if (this._model.playMode === 'endless') return `∞${this._model.endlessStage}`;
        if (this._model.playMode === 'daily') return '☀';
        return `${this._model.spec.id}/${ORBIT_LEVELS.length}`;
    }

    private _drawHud(g: Laya.Graphics): void {
        const sp = this._model.spec;
        const collected = this._model.getCollectedStarCount();
        const inkRatio = this._model.getRemainingInk() / Math.max(1, sp.inkBudget);
        const parRatio = this._model.getParInkRatio();
        const brushColor = INK_COLORS[this._model.inkKind];
        const lowInkPulse = inkRatio < 0.18 ? 0.5 + Math.sin(this._time * 12) * 0.5 : 0;

        // ===== 1. Top-Left: Single Frosted-White Level + 3 Floating PNG Stars Capsule =====
        const gridSp = this._ui.getSpring('grid_btn');
        this._drawCeramicCapsule(g, TOP_LEFT_X, TOP_LEFT_Y, TOP_LEFT_W, TOP_LEFT_H, {
            border: gridSp.hoverT > 0.15 ? '#A78BFA' : CERAMIC_BORDER,
        });
        if (gridSp.hoverT > 0.05) {
            VfxDraw.withAlpha(g, 0.35 * gridSp.hoverT, () => {
                g.drawPath(TOP_LEFT_X + 3, TOP_LEFT_Y + 3, roundRectPath(TOP_GRID_HIT_W - 6, TOP_LEFT_H - 6, (TOP_LEFT_H - 6) * 0.5), {
                    fillStyle: '#EDE9FE',
                });
            });
        }
        const gridScale = 1 + gridSp.hoverT * 0.08 - gridSp.pressT * 0.08 + Math.sin(gridSp.popT * Math.PI) * 0.1;
        UiIcons.drawGrid(g, TOP_LEFT_X + 24, TOP_CY, 10.5 * gridScale, CERAMIC_INK);
        if (this._model.playMode === 'endless') {
            UiIcons.drawPortalIcon(g, TOP_LEFT_X + 54, TOP_CY, 9.5, this._activeDiff?.color ?? '#8B5CF6');
        } else if (this._isStageParEarned()) {
            const crownPop = 1 + Math.sin(this._parCrownPop * Math.PI) * 0.44;
            UiIcons.drawCrown(g, TOP_LEFT_X + 54, TOP_CY, 9.5 * crownPop, '#FACC15', CERAMIC_INK);
        } else {
            // Subtle dimmed PAR crown silhouette (alpha: 0.25) when PAR mastery is unearned on this stage
            if (!UiIcons.drawIcon(g, 'crown', TOP_LEFT_X + 54, TOP_CY, 9.5 * 2.25, 0.25, 0, '#64748B')) {
                VfxDraw.withAlpha(g, 0.25, () => {
                    UiIcons.drawCrown(g, TOP_LEFT_X + 54, TOP_CY, 9.5, '#94A3B8', CERAMIC_INK);
                });
            }
        }
        VfxDraw.drawText(
            g,
            this._getStageLabel(),
            TOP_LEFT_X + 98,
            TOP_CY - 8,
            'bold 15px PingFang SC',
            this._model.playMode === 'endless' ? '#6D28D9' : CERAMIC_INK,
            'transparent',
            0
        );
        // Delicate lavender separator
        VfxDraw.withAlpha(g, 0.65, () => {
            g.drawLine(TOP_LEFT_X + 134, TOP_LEFT_Y + 9, TOP_LEFT_X + 134, TOP_LEFT_Y + TOP_LEFT_H - 9, CERAMIC_BORDER, 1.2);
        });
        // 3 Floating PNG Star Icons
        for (let i = 0; i < 3; i++) {
            const sx = TOP_LEFT_X + 162 + i * 34;
            const pop = 1 + Math.sin(this._starPopAnim[i] * Math.PI) * 0.36;
            UiIcons.drawStar(g, sx, TOP_CY, 11.5 * pop, i < collected, CERAMIC_INK, '#FDE047');
        }

        // ===== 2. Top-Center: Slender Frosted-White Watercolor Ink Capsule (Zero Second Row!) =====
        this._drawCeramicCapsule(g, INK_PILL_X, INK_PILL_Y, INK_PILL_W, INK_PILL_H);
        this._drawActiveBrushIcon(g, INK_PILL_X + 24, TOP_CY, 11);
        this._drawWatercolorInkBar(
            g,
            INK_PILL_X + 44,
            TOP_CY - 6,
            144,
            12,
            inkRatio,
            this._inkTrail,
            brushColor,
            parRatio,
            lowInkPulse
        );
        VfxDraw.drawText(
            g,
            `${Math.round(inkRatio * 100)}%`,
            INK_PILL_X + 216,
            TOP_CY - 7,
            'bold 13px PingFang SC',
            inkRatio >= parRatio ? CERAMIC_INK : CERAMIC_CORAL,
            'transparent',
            0
        );

        // ===== 3. Top-Right: Floating Circular Frosted Buttons (Hint, Endless/Daily Toggle, Sound) =====
        if (this._model.solutionHint !== null) {
            const lit = this._model.hintRevealed;
            const hintBtn = this._drawCeramicCircleBtn(g, {
                cx: HINT_BTN_X,
                cy: HINT_BTN_Y,
                r: HINT_BTN_R,
                fill: lit ? '#FEFCE8' : CERAMIC_WHITE,
                border: lit ? CERAMIC_GOLD : CERAMIC_BORDER,
                active: lit,
                breathe: lit ? 0.5 + Math.sin(this._time * 5) * 0.5 : 0,
                spring: this._ui.getSpring('hint_btn'),
            });
            UiIcons.drawBulb(g, hintBtn.cx, hintBtn.cy, 10.5 * hintBtn.scale, lit);
            this._drawCeramicKeycap(g, hintBtn.cx - 13, hintBtn.cy + 13, 'H');
        }

        // Compact Endless / Daily Mode Toggle Capsule
        const endlessActive = this._model.playMode === 'endless';
        const dailyActive = this._model.playMode === 'daily';
        const dailyDone = this._model.isDailyCompleted(getTodayDailySeed().dateKey);
        this._drawCeramicCapsule(g, MODE_PILL_X, MODE_PILL_Y, MODE_PILL_W, MODE_PILL_H, {
            border: endlessActive ? (this._activeDiff?.color ?? '#818CF8') : dailyActive ? CERAMIC_GOLD : CERAMIC_BORDER,
        });
        const endSp = this._ui.getSpring('mode_endless');
        const endCx = MODE_PILL_X + MODE_PILL_W * 0.25;
        if (endlessActive || endSp.hoverT > 0.1) {
            VfxDraw.withAlpha(g, endlessActive ? 0.9 : 0.45 * endSp.hoverT, () => {
                g.drawCircle(endCx, TOP_CY, 15, '#EDE9FE', endlessActive ? '#818CF8' : undefined, endlessActive ? 1.4 : 0);
            });
        }
        UiIcons.drawPortalIcon(g, endCx, TOP_CY, 10.5 * (1 + endSp.hoverT * 0.08), this._activeDiff?.color ?? '#8B5CF6');

        VfxDraw.withAlpha(g, 0.65, () => {
            g.drawLine(MODE_PILL_X + MODE_PILL_W * 0.5, MODE_PILL_Y + 8, MODE_PILL_X + MODE_PILL_W * 0.5, MODE_PILL_Y + MODE_PILL_H - 8, CERAMIC_BORDER, 1.1);
        });

        const daySp = this._ui.getSpring('mode_daily');
        const dayCx = MODE_PILL_X + MODE_PILL_W * 0.75;
        if (dailyActive || daySp.hoverT > 0.1) {
            VfxDraw.withAlpha(g, dailyActive ? 0.92 : 0.45 * daySp.hoverT, () => {
                g.drawCircle(dayCx, TOP_CY, 15, '#FEF9C3', dailyActive ? CERAMIC_GOLD : undefined, dailyActive ? 1.4 : 0);
            });
        }
        UiIcons.drawClock(g, dayCx, TOP_CY, 10.5 * (1 + daySp.hoverT * 0.08), CERAMIC_INK);
        if (dailyDone) {
            g.drawCircle(dayCx + 10, TOP_CY - 9, 3.6, CERAMIC_MINT, CERAMIC_WHITE, 1.2);
        }

        const sndBtn = this._drawCeramicCircleBtn(g, {
            cx: SOUND_BTN_X,
            cy: SOUND_BTN_Y,
            r: SOUND_BTN_R,
            spring: this._ui.getSpring('sound_btn'),
        });
        UiIcons.drawSound(g, sndBtn.cx, sndBtn.cy, 10.5 * sndBtn.scale, this._sfx.muted, CERAMIC_INK);

        // ===== 4. Ultra-Compact Stalled Pill ([Space] + Reset Icon, Zero Sentence!) =====
        if (this._model.isStalled && !this._levelMenuOpen && !this._isShowingResult()) {
            const pulse = 0.8 + Math.sin(this._time * 5.5) * 0.2;
            VfxDraw.withAlpha(g, pulse, () => {
                this._drawCeramicCapsule(g, STALL_PILL_X, STALL_PILL_Y, STALL_PILL_W, STALL_PILL_H, {
                    fill: '#FFFBEB',
                    alpha: 0.94,
                    border: CERAMIC_GOLD,
                });
                this._drawCeramicKeycap(g, STALL_PILL_X + 34, STALL_PILL_Y + STALL_PILL_H * 0.5, 'Space');
                UiIcons.drawReset(g, STALL_PILL_X + 82, STALL_PILL_Y + STALL_PILL_H * 0.5, 9.5, CERAMIC_INK);
            });
        }

        // ===== 5. Bottom-Center: Floating Artist Palette Pill + Clean Circular Play/Stop Button =====
        this._drawCeramicCapsule(g, DOCK_PILL_X, DOCK_PILL_Y, DOCK_PILL_W, DOCK_PILL_H, {
            alpha: 0.86,
            shadowY: 4,
        });

        const isDraw = this._model.tool === 'draw';
        const hasStrokes = this._model.strokes.length > 0;
        const tools = [
            {
                id: 'tool_0',
                key: '1',
                tip: '星桥',
                fill: isDraw && this._model.inkKind === 'normal' ? '#EEF2FF' : CERAMIC_WHITE,
                border: isDraw && this._model.inkKind === 'normal' ? '#818CF8' : CERAMIC_BORDER,
                active: isDraw && this._model.inkKind === 'normal',
                disabled: false,
            },
            {
                id: 'tool_1',
                key: '2',
                tip: '弹垫',
                fill: isDraw && this._model.inkKind === 'bounce' ? '#FDF2F8' : CERAMIC_WHITE,
                border: isDraw && this._model.inkKind === 'bounce' ? CERAMIC_CORAL : CERAMIC_BORDER,
                active: isDraw && this._model.inkKind === 'bounce',
                disabled: false,
            },
            {
                id: 'tool_2',
                key: '3',
                tip: '加速',
                fill: isDraw && this._model.inkKind === 'boost' ? '#ECFDF5' : CERAMIC_WHITE,
                border: isDraw && this._model.inkKind === 'boost' ? CERAMIC_MINT : CERAMIC_BORDER,
                active: isDraw && this._model.inkKind === 'boost',
                disabled: false,
            },
            {
                id: 'tool_3',
                key: 'E',
                tip: '橡皮',
                fill: this._model.tool === 'erase' ? '#FFF1F2' : CERAMIC_WHITE,
                border: this._model.tool === 'erase' ? CERAMIC_CORAL : CERAMIC_BORDER,
                active: this._model.tool === 'erase',
                disabled: false,
            },
            {
                id: 'tool_4',
                key: 'Z',
                tip: '撤销',
                fill: CERAMIC_WHITE,
                border: CERAMIC_BORDER,
                active: false,
                disabled: !hasStrokes,
            },
            {
                id: 'tool_5',
                key: 'R',
                tip: '清空',
                fill: CERAMIC_WHITE,
                border: CERAMIC_BORDER,
                active: false,
                disabled: !hasStrokes && this._model.ghostTrail.length === 0,
            },
        ];

        for (let i = 0; i < tools.length; i++) {
            const t = tools[i];
            const cx = DOCK_BTN_X0 + i * DOCK_BTN_STEP;
            const btn = this._drawCeramicCircleBtn(g, {
                cx,
                cy: DOCK_CY,
                r: DOCK_BTN_R,
                fill: t.fill,
                border: t.border,
                active: t.active,
                disabled: t.disabled,
                spring: this._ui.getSpring(t.id),
            });

            const ir = 13.5 * btn.scale;
            if (i === 0) UiIcons.drawBridgeBrush(g, btn.cx, btn.cy, ir, INK_COLORS.normal);
            else if (i === 1) UiIcons.drawBounceBrush(g, btn.cx, btn.cy, ir, INK_COLORS.bounce);
            else if (i === 2) UiIcons.drawBoostBrush(g, btn.cx, btn.cy, ir, INK_COLORS.boost);
            else if (i === 3) UiIcons.drawEraser(g, btn.cx, btn.cy, ir);
            else if (i === 4) UiIcons.drawUndo(g, btn.cx, btn.cy, ir * 0.92, CERAMIC_SKY);
            else UiIcons.drawTrash(g, btn.cx, btn.cy, ir * 0.92, CERAMIC_CORAL);

            this._drawCeramicKeycap(g, btn.cx - 15 * btn.scale, btn.cy - 15 * btn.scale, t.key);

            if (this._ui.hoverId === t.id && !this._levelMenuOpen && !this._isShowingResult()) {
                this._drawCeramicTooltip(g, btn.cx, DOCK_PILL_Y - 4, t.tip, false);
            }
        }

        // Clean Circular Play / Stop Button Beside Palette Pill (Zero Outer Glow Rings!)
        const isActiveRun = this._model.simulating || this._launchWindupActive;
        const winReady = !isActiveRun && this._previewData.willWin;
        const playBtn = this._drawCeramicCircleBtn(g, {
            cx: PLAY_BTN_X,
            cy: PLAY_BTN_Y,
            r: PLAY_BTN_R,
            fill: isActiveRun ? '#FFF1F2' : winReady ? '#ECFDF5' : CERAMIC_WHITE,
            alpha: 0.94,
            border: isActiveRun ? CERAMIC_CORAL : CERAMIC_MINT,
            borderW: winReady ? 2.2 : 1.8,
            breathe: !isActiveRun ? 0.5 + Math.sin(this._time * 3.6) * 0.5 : 0,
            spring: this._ui.getSpring('play_btn'),
        });
        if (isActiveRun) {
            UiIcons.drawStop(g, playBtn.cx, playBtn.cy, 15.5 * playBtn.scale, CERAMIC_CORAL);
        } else {
            UiIcons.drawPlay(g, playBtn.cx + 2, playBtn.cy, 16.5 * playBtn.scale, CERAMIC_MINT, CERAMIC_INK);
        }

        // Hover-only ultra-short tooltips (2-3 chars!)
        if (!this._levelMenuOpen && !this._isShowingResult()) {
            const topTipY = TOP_LEFT_Y + TOP_LEFT_H + 2;
            if (this._ui.hoverId === 'grid_btn') this._drawCeramicTooltip(g, TOP_LEFT_X + TOP_GRID_HIT_W * 0.5, topTipY, '选关', true);
            if (this._ui.hoverId === 'hint_btn') this._drawCeramicTooltip(g, HINT_BTN_X, topTipY, '提示', true);
            if (this._ui.hoverId === 'mode_endless') this._drawCeramicTooltip(g, endCx, topTipY, endlessActive ? '返回' : '无限', true);
            if (this._ui.hoverId === 'mode_daily') this._drawCeramicTooltip(g, dayCx, topTipY, dailyActive ? '返回' : '每日', true);
            if (this._ui.hoverId === 'sound_btn') this._drawCeramicTooltip(g, SOUND_BTN_X, topTipY, this._sfx.muted ? '开音' : '静音', true);
            if (this._ui.hoverId === 'play_btn') this._drawCeramicTooltip(g, PLAY_BTN_X, DOCK_PILL_Y - 4, isActiveRun ? '停止' : '出发', false);
        }
    }

    private _drawLevelMenu(g: Laya.Graphics): void {
        const s = easeOutBack(this._menuAnim);
        VfxDraw.withAlpha(g, 0.34 * Math.min(1, this._menuAnim * 2), () => g.drawRect(0, 0, W, H, '#2E265B'));

        g.save();
        g.translate(W * 0.5 * (1 - s), H * 0.5 * (1 - s));
        g.scale(s, s);

        // Single Feather-Light Frosted Ceramic Card (zero rivets, zero header divider!)
        this._drawCeramicCard(g, MENU_X, MENU_Y, MENU_W, MENU_H, 26);

        // Header Row: Endless Capsule | Floating Star Total | Daily Capsule | Close Circle
        const endlessActive = this._model.playMode === 'endless';
        const endBtn = this._drawCeramicRectBtn(g, {
            x: MENU_ENDLESS_X,
            y: MENU_ENDLESS_Y,
            w: MENU_ENDLESS_W,
            h: MENU_ENDLESS_H,
            r: MENU_ENDLESS_H * 0.5,
            fill: endlessActive ? '#EDE9FE' : '#F8F6FF',
            border: endlessActive ? '#818CF8' : CERAMIC_BORDER,
            active: endlessActive,
            spring: this._ui.getSpring('menu_endless'),
        });
        UiIcons.drawPortalIcon(g, endBtn.x + 26, endBtn.cy, 11 * endBtn.scale, '#8B5CF6');
        VfxDraw.drawText(
            g,
            this._model.bestEndlessStage > 0 ? `∞${this._model.bestEndlessStage}` : '∞',
            endBtn.cx + 14,
            endBtn.cy - 8,
            'bold 16px PingFang SC',
            '#5B21B6',
            'transparent',
            0
        );

        // Clean Floating Star Progress (no stacked inner box!)
        UiIcons.drawStar(g, W * 0.5 - 38, MENU_ENDLESS_Y + MENU_ENDLESS_H * 0.5, 13, true, CERAMIC_INK, '#FACC15');
        VfxDraw.drawText(
            g,
            `${this._model.getTotalBestStars()}/${ORBIT_LEVELS.length * 3}`,
            W * 0.5 + 14,
            MENU_ENDLESS_Y + 11,
            'bold 19px PingFang SC',
            CERAMIC_INK,
            'transparent',
            0
        );

        const todayInfo = getTodayDailySeed();
        const dailyDone = this._model.isDailyCompleted(todayInfo.dateKey);
        const dailyActive = this._model.playMode === 'daily';
        const dailyBtn = this._drawCeramicRectBtn(g, {
            x: MENU_DAILY_X,
            y: MENU_DAILY_Y,
            w: MENU_DAILY_W,
            h: MENU_DAILY_H,
            r: MENU_DAILY_H * 0.5,
            fill: dailyDone ? '#ECFDF5' : dailyActive ? '#FEFCE8' : '#FFFDF5',
            border: dailyDone ? CERAMIC_MINT : dailyActive ? CERAMIC_GOLD : CERAMIC_BORDER,
            active: dailyActive,
            spring: this._ui.getSpring('menu_daily'),
        });
        UiIcons.drawClock(g, dailyBtn.x + 28, dailyBtn.cy, 11 * dailyBtn.scale, CERAMIC_INK);
        VfxDraw.drawText(g, '☀', dailyBtn.cx + 16, dailyBtn.cy - 9, 'bold 17px PingFang SC', dailyDone ? '#059669' : '#B45309', 'transparent', 0);
        if (dailyDone) {
            g.drawCircle(dailyBtn.x + dailyBtn.w - 11, dailyBtn.y + 10, 4, CERAMIC_MINT, CERAMIC_WHITE, 1.2);
        }

        const closeBtn = this._drawCeramicCircleBtn(g, {
            cx: MENU_CLOSE_X,
            cy: MENU_CLOSE_Y,
            r: MENU_CLOSE_R,
            fill: '#FFF1F2',
            border: CERAMIC_CORAL,
            spring: this._ui.getSpring('menu_close'),
        });
        UiIcons.drawClose(g, closeBtn.cx, closeBtn.cy, 9.5 * closeBtn.scale, CERAMIC_CORAL);

        // 5x2 Frosted Ceramic Level Tiles
        for (let i = 0; i < ORBIT_LEVELS.length; i++) {
            const col = i % 5;
            const row = Math.floor(i / 5);
            const bx = MENU_GRID_X0 + col * (MENU_CARD_W + MENU_CARD_GAP_X);
            const by = MENU_GRID_Y0 + row * (MENU_CARD_H + MENU_CARD_GAP_Y);
            const active = this._model.playMode === 'campaign' && i === this._model.levelIndex;
            const cleared = this._model.bestStars[i] > 0;
            const parWon = this._model.bestParMastery[i];
            const card = this._drawCeramicRectBtn(g, {
                x: bx,
                y: by,
                w: MENU_CARD_W,
                h: MENU_CARD_H,
                r: 20,
                fill: active ? '#FEFCE8' : cleared ? '#ECFDF5' : '#F8F6FF',
                border: active ? CERAMIC_GOLD : cleared ? CERAMIC_MINT : CERAMIC_BORDER,
                active,
                spring: this._ui.getSpring(`lv_${i}`),
            });

            VfxDraw.drawText(g, String(i + 1).padStart(2, '0'), card.cx, card.cy - 30, 'bold 28px PingFang SC', CERAMIC_INK, 'transparent', 0);

            if (parWon) {
                UiIcons.drawCrown(g, card.x + 22, card.y + 20, 8.5, '#F59E0B', CERAMIC_INK);
            }

            const lv = ORBIT_LEVELS[i];
            const mx = card.x + card.w - 22;
            const my = card.y + 20;
            if (i === 9) {
                UiIcons.drawCrown(g, mx, my, 9, '#FACC15', CERAMIC_INK);
            } else if (lv.gates && lv.gates.length > 0) {
                UiIcons.drawDiamondSwitch(g, mx, my, 9, false);
            } else if (lv.portals && lv.portals.length > 0) {
                UiIcons.drawPortalIcon(g, mx, my, 9, '#A855F7');
            } else if (lv.winds && lv.winds.length > 0) {
                UiIcons.drawWind(g, mx, my, 9, CERAMIC_SKY);
            } else if (i === 2) {
                UiIcons.drawBoostBrush(g, mx, my, 8.5, INK_COLORS.boost);
            } else if (i === 3) {
                UiIcons.drawBounceBrush(g, mx, my, 8.5, INK_COLORS.bounce);
            }

            for (let k = 0; k < 3; k++) {
                UiIcons.drawStar(g, card.cx + (k - 1) * 28, card.cy + 28, 11, k < this._model.bestStars[i], CERAMIC_INK, '#FACC15');
            }
        }

        g.restore();

        if (this._ui.hoverId === 'menu_endless') this._drawCeramicTooltip(g, MENU_ENDLESS_X + MENU_ENDLESS_W * 0.5, MENU_ENDLESS_Y - 2, '无限', false);
        if (this._ui.hoverId === 'menu_daily') this._drawCeramicTooltip(g, MENU_DAILY_X + MENU_DAILY_W * 0.5, MENU_DAILY_Y - 2, '每日', false);
    }

    private _drawResultCard(g: Laya.Graphics): void {
        const win = this._model.levelWon;
        const s = easeOutBack(Math.min(1, this._resultAnim * 1.4));
        VfxDraw.withAlpha(g, 0.34 * Math.min(1, this._resultAnim * 2), () => g.drawRect(0, 0, W, H, '#2E265B'));

        g.save();
        g.translate(W * 0.5 * (1 - s), H * 0.5 * (1 - s));
        g.scale(s, s);

        // Clean Single-Layer Frosted Ceramic Result Card (zero rivets, zero dividers, zero stacked frames!)
        this._drawCeramicCard(g, RES_X, RES_Y, RES_W, RES_H, 26, win ? CERAMIC_BORDER : '#FDA4AF');

        const stageLabel = this._getStageLabel();
        if (win) {
            // Sequential Animated 3 PNG Stars (zero glow circles!)
            const earned = Math.max(1, this._model.getCollectedStarCount());
            const thresholds = [0.22, 0.52, 0.82];
            for (let i = 0; i < 3; i++) {
                const sx = W * 0.5 + (i - 1) * 74;
                const sy = 264 - (i === 1 ? 14 : 0);
                const isEarned = i < earned;
                const tStar = Math.max(0, Math.min(1, (this._resultAnim - thresholds[i]) * 4));
                const sc = isEarned ? (tStar > 0 ? easeOutBack(tStar) : 0.35) : 0.9;
                UiIcons.drawStar(g, sx, sy, 28 * sc, isEarned && tStar > 0, CERAMIC_INK, '#FDE047');
            }

            // Clean Inline Stat Row directly on card (stage + active brush PNG + ink% + optional PAR Crown)
            const inkPct = Math.round((this._model.getRemainingInk() / Math.max(1, this._model.spec.inkBudget)) * 100);
            const parWon = this._model.isParInkEarned();
            const rowY = 348;
            VfxDraw.drawText(
                g,
                stageLabel,
                W * 0.5 - (parWon ? 86 : 62),
                rowY - 10,
                'bold 20px PingFang SC',
                this._model.playMode === 'endless' ? '#6D28D9' : CERAMIC_INK,
                'transparent',
                0
            );
            this._drawActiveBrushIcon(g, W * 0.5 - (parWon ? 18 : 0), rowY, 12);
            VfxDraw.drawText(g, `${inkPct}%`, W * 0.5 + (parWon ? 28 : 46), rowY - 10, 'bold 19px PingFang SC', CERAMIC_INK, 'transparent', 0);
            if (parWon) {
                UiIcons.drawCrown(g, W * 0.5 + 88, rowY, 13, '#F59E0B', CERAMIC_INK);
            }
        } else {
            // Crisp Buddy Avatar Circle (zero glow halo!) + Short Stage Tag
            g.drawCircle(W * 0.5, 266, 44, '#FFF1F2', '#FDA4AF', 1.6);
            VfxDraw.drawSpriteFit(g, this._atlas, 'buddy_jump_0', W * 0.5, 266, 78, 78, 0.32);
            VfxDraw.drawText(g, stageLabel, W * 0.5, 338, 'bold 21px PingFang SC', CERAMIC_CORAL, 'transparent', 0);
        }

        // Clean Circular Ceramic Action Buttons
        const primaryBtn = this._drawCeramicCircleBtn(g, {
            cx: RES_PRI_X,
            cy: RES_BTN_Y,
            r: RES_PRI_R,
            fill: win ? '#ECFDF5' : '#F0F9FF',
            alpha: 0.96,
            border: win ? CERAMIC_MINT : CERAMIC_SKY,
            borderW: 2.2,
            active: true,
            spring: this._ui.getSpring('res_primary'),
        });
        if (win) {
            UiIcons.drawPlay(g, primaryBtn.cx + 2, primaryBtn.cy, 17 * primaryBtn.scale, CERAMIC_MINT, CERAMIC_INK);
        } else {
            UiIcons.drawReset(g, primaryBtn.cx, primaryBtn.cy, 16 * primaryBtn.scale, CERAMIC_SKY);
        }

        const secBtn = this._drawCeramicCircleBtn(g, {
            cx: RES_SEC_X,
            cy: RES_BTN_Y,
            r: RES_SEC_R,
            fill: win ? CERAMIC_WHITE : '#FFF1F2',
            border: win ? CERAMIC_BORDER : CERAMIC_CORAL,
            spring: this._ui.getSpring('res_secondary'),
        });
        if (win) UiIcons.drawReset(g, secBtn.cx, secBtn.cy, 13 * secBtn.scale, CERAMIC_INK);
        else UiIcons.drawTrash(g, secBtn.cx, secBtn.cy, 13 * secBtn.scale, CERAMIC_CORAL);

        const gridResBtn = this._drawCeramicCircleBtn(g, {
            cx: RES_GRID_X,
            cy: RES_BTN_Y,
            r: RES_GRID_R,
            spring: this._ui.getSpring('res_grid'),
        });
        UiIcons.drawGrid(g, gridResBtn.cx, gridResBtn.cy, 13 * gridResBtn.scale, CERAMIC_INK);

        g.restore();

        if (this._ui.hoverId === 'res_primary') this._drawCeramicTooltip(g, RES_PRI_X, RES_BTN_Y - RES_PRI_R - 4, win ? '下一关' : '重来', false);
        if (this._ui.hoverId === 'res_secondary') this._drawCeramicTooltip(g, RES_SEC_X, RES_BTN_Y - RES_SEC_R - 4, win ? '重玩' : '清空', false);
        if (this._ui.hoverId === 'res_grid') this._drawCeramicTooltip(g, RES_GRID_X, RES_BTN_Y - RES_GRID_R - 4, '选关', false);
    }
}
