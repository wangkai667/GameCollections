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
    pointToSegmentDistance,
    PreviewData,
    RainbowOrbitAudio,
    RainbowOrbitModel,
    SwitchGate,
    Vec2,
    WindZone,
    WormholePair,
} from './RainbowOrbitModel';
import {
    DailySeedInfo,
    generateSolvedOrbitLevel,
    getCampaignHintStroke,
    getTodayDailySeed,
    OrbitDifficultyProfile,
} from './OrbitLevelGenerator';

const W = StageViewport.WIDTH;
const H = StageViewport.HEIGHT;

interface PastelSpark {
    active: boolean;
    kind: 'dot' | 'droplet' | 'star' | 'shard' | 'poof' | 'streak';
    screenSpace: boolean;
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

interface PortalPrismArc {
    active: boolean;
    fromX: number;
    fromY: number;
    toX: number;
    toY: number;
    color: string;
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
const FAIL_REVEAL_DUR = 0.38;
const CONFETTI_PALETTE = ['#FDE047', '#F472B6', '#38BDF8', '#34D399', '#A78BFA', '#FB923C'] as const;
const CRYSTAL_SHARD_PALETTE = ['#C084FC', '#A855F7', '#E9D5FF', '#F472B6', '#FFFFFF'] as const;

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
const TIER_BADGE_X = TOP_LEFT_X + TOP_LEFT_W + 10;
const TIER_BADGE_Y = 19;
const TIER_BADGE_H = 30;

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

// Ultra-Compact Stalled Prompt Pill ([Space] + Reset Icon — lifted cleanly above dock tooltips!)
const STALL_PILL_W = 104;
const STALL_PILL_H = 32;
const STALL_PILL_X = W * 0.5 - STALL_PILL_W * 0.5;
const STALL_PILL_Y = DOCK_PILL_Y - 68;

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
    private _rightErasing = false;
    private _levelMenuOpen = false;
    // Clamped World Camera Rig (Edit 1:1 + sky cursor parallax, Flight follow + speed zoom, Victory zoom & world-only directional shake)
    private _camX = W * 0.5;
    private _camY = H * 0.5;
    private _camZoom = 1.0;
    private _camShakeX = 0;
    private _camShakeY = 0;
    private _camShakeVx = 0;
    private _camShakeVy = 0;
    private _skyParallaxX = 0;
    private _skyParallaxY = 0;
    private _buddyScaleX = 1;
    private _buddyScaleY = 1;
    private _buddyScaleVx = 0;
    private _buddyScaleVy = 0;
    private _buddySquashAngle = 0;
    private _buddyStartClampFlash = 0;
    private _parCrownPop = 0;
    private _inkPillWiggle = 0;
    private _inkEmptyFeedbackFired = false;
    private _failRevealTimer = 0;
    private _lastCrashReason: 'crystal' | 'bounds' | null = null;
    private _crystalFlashTimer = 0;
    private _crystalFlashPos: Vec2 = { x: 0, y: 0 };
    private _platSquash: { amp: number; phase: number }[] = [];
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
    private _previewData: PreviewData = {
        points: [],
        bouncePoints: [],
        starHits: [],
        switchHits: [],
        willWin: false,
        willCrash: false,
        willStall: false,
    };
    private _previewDirty = true;
    private _activeDiff: OrbitDifficultyProfile | null = null;
    private _activeDailyInfo: DailySeedInfo | null = null;
    private readonly _sparks: PastelSpark[] = [];
    private _sparkCursor = 0;
    private readonly _starMagnetPops: StarMagnetPop[] = [];
    private readonly _burstRings: BurstRing[] = [];
    private _ringCursor = 0;
    private readonly _portalArcs: PortalPrismArc[] = [];
    private _keyDownHandler!: (e: KeyboardEvent) => void;
    private _ctxMenuHandler!: (e: MouseEvent) => void;
    private _blurHandler!: () => void;
    private _docLeaveHandler!: () => void;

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

        for (let i = 0; i < 240; i++) {
            this._sparks.push({
                active: false,
                kind: 'dot',
                screenSpace: false,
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
            this._starMagnetPops.push({ active: false, startX: 0, startY: 0, x: 0, y: 0, life: 0, maxLife: 0.24 });
        }
        for (let i = 0; i < 16; i++) {
            this._burstRings.push({ active: false, x: 0, y: 0, r: 8, maxR: 72, color: '#FDE047', life: 0, maxLife: 0.36 });
        }
        for (let i = 0; i < 4; i++) {
            this._portalArcs.push({ active: false, fromX: 0, fromY: 0, toX: 0, toY: 0, color: '#A855F7', life: 0, maxLife: 0.24 });
        }

        this._loadLevelClean(0, false);
        void this._atlas.preload(RAINBOW_MANIFEST);
        void UiIconAtlas.preload(['core', 'craft']);
        this._applyUrlShowcaseIfRequested();

        Laya.stage.on(Laya.Event.MOUSE_DOWN, this, this._onDown);
        Laya.stage.on(Laya.Event.MOUSE_MOVE, this, this._onMove);
        Laya.stage.on(Laya.Event.MOUSE_UP, this, this._onUp);
        Laya.stage.on(Laya.Event.MOUSE_OUT, this, this._onOut);
        Laya.stage.on(Laya.Event.RIGHT_MOUSE_DOWN, this, this._onRightDown);
        Laya.stage.on(Laya.Event.RIGHT_MOUSE_UP, this, this._onRightUp);

        this._ctxMenuHandler = (e: MouseEvent) => e.preventDefault();
        this._blurHandler = () => this._onPointerExit();
        this._docLeaveHandler = () => this._onPointerExit();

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

            // Allow instant skip / quick undo during the 0.38s Fail-Beat reveal delay!
            if (this._model.levelFailed && this._failRevealTimer > 0) {
                if (e.code === 'Space' || e.code === 'Enter') {
                    e.preventDefault();
                    this._unlockAudio();
                    this._failRevealTimer = 0;
                    this._resultAnim = 0.28;
                    this._syncCursorStyle();
                    return;
                }
                if (e.code === 'KeyZ') {
                    e.preventDefault();
                    this._unlockAudio();
                    this._dismissFailAndUndo();
                    return;
                }
                if (e.code === 'KeyR') {
                    this._unlockAudio();
                    this._resetCurrentSpecClean();
                    this._uiSfx.playClickPop(0.85);
                    return;
                }
                return;
            }

            if (this._isShowingResult()) {
                if (e.code === 'Space' || e.code === 'Enter') {
                    e.preventDefault();
                    this._unlockAudio();
                    this._uiSfx.playClickPop(1.2);
                    if (this._model.levelWon) {
                        this._advanceNextStageAction();
                    } else {
                        this._dismissFailToEdit();
                    }
                } else if (!this._model.levelWon && e.code === 'KeyZ') {
                    e.preventDefault();
                    this._unlockAudio();
                    this._dismissFailAndUndo();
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
        if (typeof window !== 'undefined') {
            window.addEventListener('keydown', this._keyDownHandler);
            window.addEventListener('contextmenu', this._ctxMenuHandler);
            window.addEventListener('blur', this._blurHandler);
        }
        if (typeof document !== 'undefined') {
            document.addEventListener('mouseleave', this._docLeaveHandler);
        }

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
        Laya.stage.off(Laya.Event.RIGHT_MOUSE_DOWN, this, this._onRightDown);
        Laya.stage.off(Laya.Event.RIGHT_MOUSE_UP, this, this._onRightUp);
        if (typeof window !== 'undefined') {
            window.removeEventListener('keydown', this._keyDownHandler);
            window.removeEventListener('contextmenu', this._ctxMenuHandler);
            window.removeEventListener('blur', this._blurHandler);
        }
        if (typeof document !== 'undefined') {
            document.removeEventListener('mouseleave', this._docLeaveHandler);
            if (document.body) document.body.style.cursor = 'default';
        }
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

    private _setBuddyScale(sx: number, sy: number, squashAngle = 0): void {
        this._buddyScaleX = sx;
        this._buddyScaleY = sy;
        this._buddyScaleVx = 0;
        this._buddyScaleVy = 0;
        this._buddySquashAngle = squashAngle;
    }

    private _snapCameraToEdit(): void {
        this._camX = W * 0.5;
        this._camY = H * 0.5;
        this._camZoom = 1.0;
        this._camShakeX = 0;
        this._camShakeY = 0;
        this._camShakeVx = 0;
        this._camShakeVy = 0;
    }

    private _punchCamera(nx: number, ny: number, strength: number): void {
        const len = Math.hypot(nx, ny);
        const dx = len > 0.001 ? nx / len : 0;
        const dy = len > 0.001 ? ny / len : -1;
        this._camShakeX += dx * strength * 0.42;
        this._camShakeY += dy * strength * 0.42;
        this._camShakeVx += dx * strength * 24;
        this._camShakeVy += dy * strength * 24;
    }

    private _isStageParEarned(): boolean {
        if (this._model.playMode === 'campaign') {
            return (
                this._model.bestParMastery[this._model.levelIndex] === true ||
                (this._model.levelWon && this._model.isParInkEarned())
            );
        }
        // Unified PAR evaluation for both Endless & Daily!
        return this._model.levelWon && this._model.isParInkEarned();
    }

    private _dismissFailToEdit(): void {
        this._cancelLaunchWindup();
        this._failRevealTimer = 0;
        this._lastCrashReason = null;
        this._crystalFlashTimer = 0;
        this._slowMoTimer = 0;
        this._setBuddyScale(1, 1);
        this._snapCameraToEdit();
        this._model.resetBall(true);
        this._platSquash = this._model.spec.platforms.map(() => ({ amp: 0, phase: 0 }));
        this._previewDirty = true;
        this._wasShowingResult = false;
        this._resultAnim = 0;
        this._syncCursorStyle();
    }

    private _dismissFailAndUndo(): void {
        this._dismissFailToEdit();
        const cx = DOCK_BTN_X0 + 4 * DOCK_BTN_STEP;
        const removed = this._model.strokes.length > 0 ? this._model.strokes[this._model.strokes.length - 1] : null;
        if (this._model.undoStroke()) {
            if (removed) this._spawnStrokeDissolvePuffs(removed);
            this._previewDirty = true;
            this._ui.triggerPop('tool_4', cx, DOCK_CY, CERAMIC_SKY, 34);
            this._uiSfx.playClickPop(0.88);
        } else {
            this._uiSfx.playClickPop(1.05);
        }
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
        this._rightErasing = false;
        this._inkEmptyFeedbackFired = false;
    }

    private _loadLevelClean(idx: number, keepStrokes = false): void {
        this._cancelActiveDrag();
        this._activeDiff = null;
        this._activeDailyInfo = null;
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
        this._activeDailyInfo = null;
        this._model.loadCustomSpec(gen.spec, gen.solution, 'endless', safeStage);
        this._resetUiAnimState();
    }

    private _loadDailyClean(): void {
        this._cancelActiveDrag();
        const daily = getTodayDailySeed();
        const gen = generateSolvedOrbitLevel(daily.seed, 99, undefined, daily.difficultyStage);
        this._activeDiff = gen.difficulty;
        this._activeDailyInfo = daily;
        const dailySpec = { ...gen.spec, name: `每日神图 · ${daily.dateKey}` };
        this._model.loadCustomSpec(dailySpec, gen.solution, 'daily', 1, daily.dateKey);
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
        this._inkPillWiggle = 0;
        this._inkEmptyFeedbackFired = false;
        this._failRevealTimer = 0;
        this._lastCrashReason = null;
        this._crystalFlashTimer = 0;
        this._buddyStartClampFlash = 0;
        this._setBuddyScale(1, 1);
        this._snapCameraToEdit();
        this._platSquash = this._model.spec.platforms.map(() => ({ amp: 0, phase: 0 }));
        for (const sp of this._starMagnetPops) sp.active = false;
        for (const arc of this._portalArcs) arc.active = false;
        this._inkTrail = this._model.getRemainingInk() / Math.max(1, this._model.spec.inkBudget);
        this._starPopAnim = [0, 0, 0];
        this._previewDirty = true;
        this._wasShowingResult = false;
        this._resultAnim = 0;
        this._resultStarChimed = 0;
        this._eraseHoverIdx = -1;
        this._syncCursorStyle();
    }

    private _triggerInkEmptyFeedback(x: number, y: number): void {
        this._inkPillWiggle = 1.0;
        this._sfx.playDryNib();
        for (let i = 0; i < 6; i++) {
            const p = this._sparks[this._sparkCursor];
            this._sparkCursor = (this._sparkCursor + 1) % this._sparks.length;
            const a = (i / 6) * Math.PI * 2 + Math.random() * 0.5;
            const spd = 28 + Math.random() * 44;
            p.active = true;
            p.kind = 'poof';
            p.screenSpace = false;
            p.x = x + (Math.random() - 0.5) * 4;
            p.y = y + (Math.random() - 0.5) * 4;
            p.vx = Math.cos(a) * spd;
            p.vy = Math.sin(a) * spd - 14;
            p.gravity = -18;
            p.drag = 4.5;
            p.rot = 0;
            p.vRot = 0;
            p.color = i % 2 === 0 ? '#DDD6FE' : '#FFFFFF';
            p.size = 3.2 + Math.random() * 2.6;
            p.maxLife = 0.28 + Math.random() * 0.14;
            p.life = p.maxLife;
        }
    }

    /** Distributes delicate pastel ink-bead dissolve puffs along removed stroke vertices on Erase, Undo & Clear! */
    private _spawnStrokeDissolvePuffs(stroke: InkStroke): void {
        const pts = stroke.points;
        if (pts.length === 0) return;
        const maxSamples = Math.min(12, Math.max(3, pts.length));
        for (let s = 0; s < maxSamples; s++) {
            const idx = maxSamples === 1 ? 0 : Math.min(pts.length - 1, Math.round((s / (maxSamples - 1)) * (pts.length - 1)));
            const pt = pts[idx];
            for (let k = 0; k < 2; k++) {
                const p = this._sparks[this._sparkCursor];
                this._sparkCursor = (this._sparkCursor + 1) % this._sparks.length;
                const a = Math.random() * Math.PI * 2;
                const spd = 26 + Math.random() * 64;
                p.active = true;
                p.kind = k === 0 ? 'droplet' : 'poof';
                p.screenSpace = false;
                p.x = pt.x + (Math.random() - 0.5) * 8;
                p.y = pt.y + (Math.random() - 0.5) * 8;
                p.vx = Math.cos(a) * spd;
                p.vy = Math.sin(a) * spd - 24;
                p.gravity = k === 0 ? 110 : -24;
                p.drag = 3.6;
                p.rot = 0;
                p.vRot = 0;
                p.color = k === 0 ? stroke.color : this._lerpHex(stroke.color, '#FFFFFF', 0.62);
                p.size = k === 0 ? 2.8 + Math.random() * 2.2 : 4.2 + Math.random() * 3.0;
                p.maxLife = 0.3 + Math.random() * 0.18;
                p.life = p.maxLife;
            }
        }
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
        if (this._model.simulating) {
            this._model.resetBall(true);
            this._snapCameraToEdit();
        }
        this._setBuddyScale(1, 1);
        const cx = DOCK_BTN_X0 + 4 * DOCK_BTN_STEP;
        const removed = this._model.strokes.length > 0 ? this._model.strokes[this._model.strokes.length - 1] : null;
        if (this._model.undoStroke()) {
            if (removed) this._spawnStrokeDissolvePuffs(removed);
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
        if (this._model.simulating) {
            this._model.resetBall(true);
            this._snapCameraToEdit();
        }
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
            for (const st of this._model.strokes) {
                this._spawnStrokeDissolvePuffs(st);
            }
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
        this._platSquash = this._model.spec.platforms.map(() => ({ amp: 0, phase: 0 }));
        this._setBuddyScale(0.82, 1.22, 0);
        this._sfx.playLaunchPop();
        const bs = this._model.spec.ballStart;
        this._spawnPaintDroplets(bs.x - 10, bs.y + 8, -1, 0.25, 220, '#93C5FD', 6);
        this._syncCursorStyle();
    }

    private _resetFlightToEdit(): void {
        this._cancelLaunchWindup();
        this._hitstop = 0;
        this._slowMoTimer = 0;
        this._failRevealTimer = 0;
        this._model.resetBall(true);
        this._platSquash = this._model.spec.platforms.map(() => ({ amp: 0, phase: 0 }));
        this._setBuddyScale(1, 1);
        this._snapCameraToEdit();
        this._starPopAnim = [0, 0, 0];
        this._eraseHoverIdx = -1;
        this._previewDirty = true;
        this._ui.triggerPop('play_btn', PLAY_BTN_X, PLAY_BTN_Y, CERAMIC_MINT, 46);
        this._sfx.playChime(340, 0.14, 0.14);
        this._syncCursorStyle();
    }

    private _togglePlayAction(): void {
        this._cancelActiveDrag();
        this._hitstop = 0;
        this._slowMoTimer = 0;
        if (this._model.simulating) {
            this._resetFlightToEdit();
            return;
        }
        if (this._launchWindupActive) {
            this._cancelLaunchWindup();
            this._setBuddyScale(1, 1);
            this._snapCameraToEdit();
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
        this._previewData = this._model.computePreviewData(320, this._activeStroke);
    }

    private _isShowingResult(): boolean {
        return (
            (this._model.levelWon && this._model.victoryTimer <= 0) ||
            (this._model.levelFailed && this._failRevealTimer <= 0)
        );
    }

    private _getTierBadgeWidth(): number {
        if (this._model.playMode === 'endless' && this._activeDiff) {
            return this._activeDiff.isMasterTrial ? 68 : 54;
        }
        if (this._model.playMode === 'daily' && this._activeDiff) {
            return 84;
        }
        return 0;
    }

    private _isOverAnyHudElement(px: number, py: number): boolean {
        if (VfxDraw.hitRect(px, py, TOP_LEFT_X - 4, TOP_LEFT_Y - 4, TOP_LEFT_W + 8, TOP_LEFT_H + 8)) return true;
        const tbw = this._getTierBadgeWidth();
        if (tbw > 0 && VfxDraw.hitRect(px, py, TIER_BADGE_X - 4, TIER_BADGE_Y - 4, tbw + 8, TIER_BADGE_H + 8)) return true;
        if (VfxDraw.hitRect(px, py, INK_PILL_X - 4, INK_PILL_Y - 4, INK_PILL_W + 8, INK_PILL_H + 8)) return true;
        if (VfxDraw.hitRect(px, py, HINT_BTN_X - HINT_BTN_R - 6, TOP_LEFT_Y - 4, W - (HINT_BTN_X - HINT_BTN_R - 6) - 10, TOP_LEFT_H + 8)) {
            return true;
        }
        if (VfxDraw.hitRect(px, py, DOCK_PILL_X - 6, DOCK_PILL_Y - 6, DOCK_PILL_W + 12, DOCK_PILL_H + 12)) return true;
        if (Math.hypot(px - PLAY_BTN_X, py - PLAY_BTN_Y) <= PLAY_BTN_R + 8) return true;
        if (this._model.isStalled && VfxDraw.hitRect(px, py, STALL_PILL_X - 4, STALL_PILL_Y - 4, STALL_PILL_W + 8, STALL_PILL_H + 8)) {
            return true;
        }
        return false;
    }

    private _isCanvasCursorActive(): boolean {
        if (!this._pointerInCanvas) return false;
        if (this._pointer.x < 4 || this._pointer.x > W - 4 || this._pointer.y < 4 || this._pointer.y > H - 4) return false;
        if (this._levelMenuOpen || this._isShowingResult() || (this._model.levelFailed && this._failRevealTimer > 0)) return false;
        if (this._model.simulating || this._launchWindupActive || this._model.levelWon) return false;
        if (!this._activeStroke && !this._erasing && !this._rightErasing) {
            if (this._ui.hoverId || this._isOverAnyHudElement(this._pointer.x, this._pointer.y)) return false;
        }
        return true;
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
        if (this._isOverAnyHudElement(px, py)) return true;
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

    private _eraseStrokeAtWithJuice(x: number, y: number): boolean {
        const idx = this._model.findStrokeIndexNear(x, y, 28);
        if (idx < 0) return false;
        const removed = this._model.strokes[idx];
        if (!this._model.eraseNear(x, y, 28)) return false;
        if (removed) this._spawnStrokeDissolvePuffs(removed);
        this._previewDirty = true;
        this._eraseHoverIdx = this._model.findStrokeIndexNear(x, y, 28);
        this._sfx.playEraseSwoosh();
        this._spawnSparks(x, y, '#FDA4AF', 5);
        return true;
    }

    private _onRightDown(): void {
        this._unlockAudio();
        const pt = this._vp.getPointerVirtual();
        this._pointer.x = pt.x;
        this._pointer.y = pt.y;
        this._pointerInCanvas = pt.x >= 0 && pt.x <= W && pt.y >= 0 && pt.y <= H;
        if (this._rightErasing) return;
        if (
            this._levelMenuOpen ||
            this._isShowingResult() ||
            (this._model.levelFailed && this._failRevealTimer > 0) ||
            this._model.simulating ||
            this._launchWindupActive ||
            this._model.levelWon
        ) {
            return;
        }
        if (this._activeStroke) this._cancelActiveDrag(false);
        this._rightErasing = true;
        this._eraseHoverIdx = this._model.findStrokeIndexNear(pt.x, pt.y, 28);
        this._eraseStrokeAtWithJuice(pt.x, pt.y);
        this._syncCursorStyle();
    }

    private _onRightUp(): void {
        if (!this._rightErasing) return;
        this._rightErasing = false;
        this._eraseHoverIdx =
            this._model.tool === 'erase' && !this._levelMenuOpen && !this._isShowingResult()
                ? this._model.findStrokeIndexNear(this._pointer.x, this._pointer.y, 28)
                : -1;
        this._ui.setHover(this._hitTestUi(this._pointer.x, this._pointer.y));
        this._syncCursorStyle();
    }

    private _onDown(e?: Laya.Event): void {
        if ((e?.nativeEvent as MouseEvent | undefined)?.button === 2) {
            this._onRightDown();
            return;
        }
        this._unlockAudio();
        const pt = this._vp.getPointerVirtual();
        this._pointer.x = pt.x;
        this._pointer.y = pt.y;
        this._pointerInCanvas = pt.x >= 0 && pt.x <= W && pt.y >= 0 && pt.y <= H;

        // Instantly skip 0.38s Fail-Beat reveal delay on click!
        if (this._model.levelFailed && this._failRevealTimer > 0) {
            this._failRevealTimer = 0;
            this._resultAnim = 0.28;
            this._syncCursorStyle();
            return;
        }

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
                    this._dismissFailToEdit();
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

        // Instant retry loop: clicking the empty canvas mid-flight immediately resets Buddy (preserving ghost trail) back to edit mode!
        if (this._model.simulating || this._launchWindupActive) {
            if (!this._isOverAnyHudElement(pt.x, pt.y)) {
                this._ui.spawnRipple(pt.x, pt.y, CERAMIC_MINT, 34);
                this._resetFlightToEdit();
            }
            return;
        }

        this._snapCameraToEdit();
        if (this._model.tool === 'draw') {
            if (this._isPointBlockedFromDrawing(pt.x, pt.y)) {
                if (this._isOverBuddyStart(pt.x, pt.y)) {
                    this._buddyStartClampFlash = 0.7;
                    this._ui.spawnRipple(pt.x, pt.y, '#FB7185', 28);
                    this._uiSfx.playReject();
                }
                return;
            }
            this._inkEmptyFeedbackFired = false;
            this._activeStroke = this._model.startStroke(pt.x, pt.y);
            if (this._activeStroke) {
                this._lastDrawPt.x = pt.x;
                this._lastDrawPt.y = pt.y;
                this._lastDrawTime = this._time;
                this._sfx.playDrawTick(this._activeStroke.kind, 180, 0);
                this._ui.spawnRipple(pt.x, pt.y, this._activeStroke.color, 26);
                this._spawnPaintDroplets(pt.x, pt.y, 0, -1, 180, this._activeStroke.color, 3);
            } else {
                this._inkEmptyFeedbackFired = true;
                this._triggerInkEmptyFeedback(pt.x, pt.y);
            }
        } else {
            this._erasing = true;
            this._eraseStrokeAtWithJuice(pt.x, pt.y);
        }
    }

    private _onMove(): void {
        const pt = this._vp.getPointerVirtual();
        this._pointer.x = pt.x;
        this._pointer.y = pt.y;
        this._pointerInCanvas = pt.x >= 0 && pt.x <= W && pt.y >= 0 && pt.y <= H;

        if (!this._activeStroke && !this._erasing && !this._rightErasing) {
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
        if ((this._model.tool === 'erase' || this._rightErasing) && !this._levelMenuOpen && !this._isShowingResult()) {
            this._eraseHoverIdx = this._model.findStrokeIndexNear(pt.x, pt.y, 28);
        } else {
            this._eraseHoverIdx = -1;
        }

        if (this._activeStroke) {
            // Mid-Drag Buddy Protection: clamp/block points entering Buddy's ORBIT_BALL_RADIUS + 10 start zone!
            const bs = this._model.spec.ballStart;
            const safeR = ORBIT_BALL_RADIUS + 10;
            const lastPt = this._activeStroke.points[this._activeStroke.points.length - 1];
            let drawX = pt.x;
            let drawY = pt.y;
            const distToBuddy = Math.hypot(drawX - bs.x, drawY - bs.y);
            if (distToBuddy < safeR) {
                let nx = distToBuddy > 0.01 ? (drawX - bs.x) / distToBuddy : lastPt.x - bs.x;
                let ny = distToBuddy > 0.01 ? (drawY - bs.y) / distToBuddy : lastPt.y - bs.y;
                const nLen = Math.hypot(nx, ny) || 1;
                nx /= nLen;
                ny /= nLen;
                drawX = bs.x + nx * safeR;
                drawY = bs.y + ny * safeR;
                this._buddyStartClampFlash = Math.max(this._buddyStartClampFlash, 0.55);
            }
            const segHit = pointToSegmentDistance(bs.x, bs.y, lastPt.x, lastPt.y, drawX, drawY);
            if (segHit.dist < safeR - 1.5) {
                this._buddyStartClampFlash = Math.max(this._buddyStartClampFlash, 0.6);
                return;
            }

            const dx = drawX - this._lastDrawPt.x;
            const dy = drawY - this._lastDrawPt.y;
            const moveDist = Math.hypot(dx, dy);
            const extended = this._model.extendStroke(this._activeStroke, drawX, drawY);
            if (extended) {
                this._previewDirty = true;
                const elapsed = Math.max(0.012, this._time - this._lastDrawTime);
                const drawSpeed = moveDist / elapsed;
                const prog = Math.min(1, this._activeStroke.length / Math.max(260, this._model.spec.inkBudget * 0.45));
                this._sfx.playDrawTick(this._activeStroke.kind, drawSpeed, prog);
                const invD = moveDist > 0.5 ? 1 / moveDist : 0;
                const dirX = invD > 0 ? dx * invD : 1;
                const dirY = invD > 0 ? dy * invD : 0;
                const dropCount = drawSpeed > 520 ? 3 : 2;
                this._spawnPaintDroplets(drawX, drawY, dirX, dirY, drawSpeed, this._activeStroke.color, dropCount);
                this._lastDrawPt.x = drawX;
                this._lastDrawPt.y = drawY;
                this._lastDrawTime = this._time;
                if (this._model.getRemainingInk() < 1.5 && !this._inkEmptyFeedbackFired) {
                    this._inkEmptyFeedbackFired = true;
                    this._triggerInkEmptyFeedback(drawX, drawY);
                }
            } else if (moveDist >= 10 && this._model.getRemainingInk() < 2.0 && !this._inkEmptyFeedbackFired) {
                this._inkEmptyFeedbackFired = true;
                this._triggerInkEmptyFeedback(drawX, drawY);
            }
        } else if (this._erasing || this._rightErasing) {
            this._eraseStrokeAtWithJuice(pt.x, pt.y);
        }
    }

    private _onUp(e?: Laya.Event): void {
        if ((e?.nativeEvent as MouseEvent | undefined)?.button === 2) {
            this._onRightUp();
            return;
        }
        this._ui.setPressed(null);
        this._cancelActiveDrag(true);
        if (this._pointerInCanvas) {
            this._ui.setHover(this._hitTestUi(this._pointer.x, this._pointer.y));
        }
        this._syncCursorStyle();
    }

    private _onPointerExit(): void {
        this._pointerInCanvas = false;
        this._eraseHoverIdx = -1;
        this._rightErasing = false;
        this._ui.setHover(null);
        this._ui.setPressed(null);
        this._cancelActiveDrag(true);
        this._syncCursorStyle();
    }

    private _onOut(): void {
        this._onPointerExit();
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
        if (this._inkPillWiggle > 0) {
            this._inkPillWiggle = Math.max(0, this._inkPillWiggle - dt * 3.6);
        }
        if (this._crystalFlashTimer > 0) {
            this._crystalFlashTimer = Math.max(0, this._crystalFlashTimer - dt);
        }
        if (this._buddyStartClampFlash > 0) {
            this._buddyStartClampFlash = Math.max(0, this._buddyStartClampFlash - dt * 2.6);
        }
        if (this._model.levelFailed && this._failRevealTimer > 0) {
            this._failRevealTimer = Math.max(0, this._failRevealTimer - dt);
        }

        // Advance per-platform spring squash (bouncy pink clouds + hard taps)
        for (const ps of this._platSquash) {
            if (ps.amp > 0.005) {
                ps.phase += dt * 30;
                ps.amp *= Math.exp(-7.5 * dt);
                if (ps.amp < 0.005) ps.amp = 0;
            }
        }

        // Advance 240ms luminous portal prism arcs
        for (const arc of this._portalArcs) {
            if (!arc.active) continue;
            arc.life -= dt;
            if (arc.life <= 0) arc.active = false;
        }

        // Clamped World Camera Rig + Damped World-Only Directional Shake + Sky Parallax
        this._stepCameraRig(dt);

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
            this._resultAnim = Math.max(this._resultAnim, 0);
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
                        this._spawnMiniStarConfetti(W * 0.5 + (i - 1) * 74, 248 - (i === 1 ? 14 : 0), 12, 190, true);
                    }
                }
            }
        }

        // Update elastic star magnet pops (starburst flare at origin -> magnetic zip to Buddy!)
        const bNow = this._model.ball;
        for (const sp of this._starMagnetPops) {
            if (!sp.active) continue;
            sp.life -= dt;
            if (sp.life <= 0) {
                sp.active = false;
                continue;
            }
            const prog = 1 - sp.life / sp.maxLife;
            // Brief 20% starburst bloom beat at origin, then snappy magnetic zip into Buddy
            const pullT = Math.max(0, Math.min(1, (prog - 0.16) / 0.72));
            const ease = pullT * pullT;
            sp.x = sp.startX + (bNow.x - sp.startX) * ease;
            sp.y = sp.startY + (bNow.y - sp.startY) * ease;
        }

        const partDt = inSlowMo ? dt * 0.56 : dt;
        for (const p of this._sparks) {
            if (!p.active) continue;
            const pdt = p.screenSpace ? dt : partDt;
            if (p.drag > 0) {
                const damp = Math.exp(-p.drag * pdt);
                p.vx *= damp;
                p.vy *= damp;
            }
            p.vy += p.gravity * pdt;
            p.x += p.vx * pdt;
            p.y += p.vy * pdt;
            p.rot += p.vRot * pdt;
            p.life -= pdt;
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
            this._buddySquashAngle = 0;
            if (this._launchWindupTimer >= LAUNCH_ANTICIPATION_DUR) {
                this._executeImmediateLaunch();
            }
            this._model.stepStrokeSprings(dt);
            return;
        }

        // Crisp 38ms kinesthetic micro-hitstop on Trampoline Launch / Wormhole Warp / Switch Unlock / Crystal Crash!
        if (this._hitstop > 0) {
            this._hitstop = Math.max(0, this._hitstop - dt);
            return;
        }

        const simDt = inSlowMo ? dt * CELEBRATION_SLOWMO_SCALE : dt;

        if (this._model.levelWon && this._model.victoryTimer > 0) {
            this._model.stepStrokeSprings(dt);
            this._model.stepVictoryOrbit(simDt);
            if (Math.random() < 0.62) {
                this._spawnMiniStarConfetti(this._model.ball.x, this._model.ball.y, 2, 145, false);
            }
            return;
        }

        if (this._model.simulating && !this._model.levelWon && !this._model.levelFailed) {
            const uncollectedBefore = this._model.stars.map((s) => !s.collected);
            const starsBefore = this._model.getCollectedStarCount();
            const parBefore = this._isStageParEarned();
            const ev = this._model.stepPhysics(simDt);
            const bn = ev.bounceNormal;
            const squashAng = bn ? Math.atan2(bn.y, bn.x) + Math.PI * 0.5 : 0;

            if (ev.bouncedPlatIdx !== undefined && this._platSquash[ev.bouncedPlatIdx]) {
                const plat = this._model.spec.platforms[ev.bouncedPlatIdx];
                if (plat?.bouncy) {
                    this._platSquash[ev.bouncedPlatIdx].amp = 1.0;
                    this._platSquash[ev.bouncedPlatIdx].phase = 0;
                    this._spawnCloudPoofs(
                        this._model.ball.x,
                        this._model.ball.y + 10,
                        bn ? bn.x : 0,
                        bn ? bn.y : -1,
                        '#FCE7F3',
                        9
                    );
                } else if ((ev.bounceSpeed ?? 0) > 195) {
                    this._platSquash[ev.bouncedPlatIdx].amp = Math.max(this._platSquash[ev.bouncedPlatIdx].amp, 0.24);
                    this._platSquash[ev.bouncedPlatIdx].phase = 0;
                }
            }

            if (ev.bounceStrong) {
                this._setBuddyScale(1.36, 0.72, squashAng);
                this._hitstop = 0.038;
                this._punchCamera(bn ? bn.x : 0, bn ? bn.y : -1, 6.8);
                this._sfx.playBoing(ev.bounceSpeed ?? 320);
                this._spawnSparks(this._model.ball.x, this._model.ball.y, '#F472B6', 12);
                this._spawnBurstRing(this._model.ball.x, this._model.ball.y, '#F472B6', 44);
            } else if (ev.bounced) {
                this._setBuddyScale(1.22, 0.82, squashAng);
                this._sfx.playBounce(ev.bounceSpeed ?? 240);
                this._spawnSparks(this._model.ball.x, this._model.ball.y, '#FFFFFF', 6);
            }
            if (ev.boosted) {
                const spdNow = Math.hypot(this._model.ball.vx, this._model.ball.vy);
                this._sfx.playBoostZip(spdNow);
                this._spawnBoostStreaks(this._model.ball.x, this._model.ball.y, this._model.ball.vx, this._model.ball.vy);
            }
            if (ev.inWind) {
                this._sfx.playWindWhoosh();
                if (Math.random() < 0.35) this._spawnSparks(this._model.ball.x, this._model.ball.y, '#BAE6FD', 2);
            }
            if (ev.inGravityWell && (ev.gravityIntensity ?? 0) > 0.32) {
                this._sfx.playGravityShimmer(ev.inGravityWell === 'repel', ev.gravityIntensity ?? 0.5);
            }
            if (ev.switchTriggered) {
                this._punchCamera(0, -1, 5.5);
                this._hitstop = 0.038;
                this._sfx.playSwitchUnlock();
                if (ev.switchPos) {
                    this._spawnSparks(ev.switchPos.x, ev.switchPos.y, '#FDE047', 18);
                    this._spawnBurstRing(ev.switchPos.x, ev.switchPos.y, CERAMIC_MINT, 54);
                }
            }
            if (ev.warped) {
                // Playful Portal Squeeze pinch aligned to exit velocity + 240ms luminous prism arc!
                const exitAng = Math.atan2(this._model.ball.vy, this._model.ball.vx);
                this._setBuddyScale(1.42, 0.54, exitAng);
                this._punchCamera(this._model.ball.vx, this._model.ball.vy, 5.8);
                this._hitstop = 0.038;
                this._sfx.playWarp();
                const col = ev.warpColor ?? '#C084FC';
                if (ev.warpFrom && ev.warpTo) {
                    this._spawnPortalPrismArc(ev.warpFrom.x, ev.warpFrom.y, ev.warpTo.x, ev.warpTo.y, col);
                }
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
                this._setBuddyScale(1.16, 0.86, 0);
                let burstAny = false;
                for (let i = 0; i < this._model.stars.length; i++) {
                    if (uncollectedBefore[i] && this._model.stars[i].collected) {
                        const st = this._model.stars[i];
                        this._spawnStarMagnetPop(st.x, st.y);
                        this._spawnMiniStarConfetti(st.x, st.y, isThirdStar ? 28 : 14, isThirdStar ? 275 : 185, false);
                        burstAny = true;
                    }
                }
                if (!burstAny) {
                    this._spawnMiniStarConfetti(this._model.ball.x, this._model.ball.y, isThirdStar ? 26 : 14, isThirdStar ? 260 : 180, false);
                }
                if (isThirdStar) {
                    this._slowMoTimer = CELEBRATION_SLOWMO_DUR;
                    this._punchCamera(0, -1, 3.8);
                }
            }
            if (ev.won) {
                this._slowMoTimer = CELEBRATION_SLOWMO_DUR;
                this._sfx.playVictory();
                this._setBuddyScale(1.24, 0.82, 0);
                this._punchCamera(0, -1, 5.2);
                this._spawnMiniStarConfetti(this._model.ball.x, this._model.ball.y, 26, 280, false);
                const goalPl = this._model.spec.planets.find((p) => p.isGoal);
                if (goalPl) {
                    // Upward Confetti Fountain + Sunlit Triumph Wave Ring from Goal Planet!
                    this._spawnVictoryFountain(goalPl.x, goalPl.y - goalPl.radius * 0.55, 32);
                    this._spawnBurstRing(goalPl.x, goalPl.y, '#FDE047', goalPl.radius * 2.75, 0.48);
                    this._spawnBurstRing(goalPl.x, goalPl.y, '#FFFFFF', goalPl.radius * 2.1, 0.34);
                }
                if (!parBefore && this._isStageParEarned()) {
                    this._parCrownPop = 1.0;
                    this._spawnMiniStarConfetti(TOP_LEFT_X + 54, TOP_CY, 12, 165, true);
                }
            }
            if (ev.crashed) {
                this._lastCrashReason = ev.crashReason ?? 'crystal';
                this._failRevealTimer = this._isShowcaseMode ? 0 : FAIL_REVEAL_DUR;
                if (this._lastCrashReason === 'bounds') {
                    // Soft downward cartoon whistle + pastel cloud poof at clamped exit edge!
                    this._sfx.playBoundsFall();
                    const ex = Math.max(24, Math.min(W - 24, this._model.ball.x));
                    const ey = Math.max(24, Math.min(H - 24, this._model.ball.y));
                    const inNx = ex <= 30 ? 1 : ex >= W - 30 ? -1 : 0;
                    const inNy = ey <= 30 ? 1 : ey >= H - 30 ? -1 : -0.6;
                    this._punchCamera(inNx, inNy, 4.6);
                    this._spawnCloudPoofs(ex, ey, inNx, inNy, '#FFFFFF', 14);
                    this._spawnBurstRing(ex, ey, '#BAE6FD', 54, 0.3);
                } else {
                    // Crisp Crystal Shatter: faceted amethyst shards + white crystal flash + glass shatter SFX!
                    this._hitstop = 0.042;
                    this._sfx.playCrash();
                    this._punchCamera(bn ? bn.x : -this._model.ball.vx, bn ? bn.y : -this._model.ball.vy, 9.6);
                    this._crystalFlashTimer = 0.16;
                    this._crystalFlashPos.x = this._model.ball.x;
                    this._crystalFlashPos.y = this._model.ball.y;
                    this._spawnCrystalShards(this._model.ball.x, this._model.ball.y, 16);
                    this._spawnBurstRing(this._model.ball.x, this._model.ball.y, '#C084FC', 58, 0.28);
                    this._spawnBurstRing(this._model.ball.x, this._model.ball.y, '#FFFFFF', 38, 0.2);
                }
            }
        } else {
            this._model.stepStrokeSprings(dt);
        }
    }

    private _stepCameraRig(dt: number): void {
        // 1. Damped directional world-only camera spring shake (HUD stays 100% rock-steady!)
        const skStiff = 360;
        const skDamp = 22;
        this._camShakeVx += (-this._camShakeX * skStiff - this._camShakeVx * skDamp) * dt;
        this._camShakeVy += (-this._camShakeY * skStiff - this._camShakeVy * skDamp) * dt;
        this._camShakeX += this._camShakeVx * dt;
        this._camShakeY += this._camShakeVy * dt;
        if (Math.abs(this._camShakeX) < 0.03 && Math.abs(this._camShakeVx) < 0.4) {
            this._camShakeX = 0;
            this._camShakeVx = 0;
        }
        if (Math.abs(this._camShakeY) < 0.03 && Math.abs(this._camShakeVy) < 0.4) {
            this._camShakeY = 0;
            this._camShakeVy = 0;
        }

        // 2. Camera framing target per state
        let targetX = W * 0.5;
        let targetY = H * 0.5;
        let targetZoom = 1.0;
        let posRate = 7.0;
        let zoomRate = 5.5;

        if (this._model.levelWon && !this._isShowcaseMode) {
            const goalPl = this._model.spec.planets.find((p) => p.isGoal);
            targetZoom = 1.12;
            targetX = goalPl ? W * 0.5 + (goalPl.x - W * 0.5) * 0.65 : W * 0.5;
            targetY = goalPl ? H * 0.5 + (goalPl.y - H * 0.5) * 0.65 : H * 0.5;
            posRate = 3.2;
            zoomRate = 2.8;
        } else if (this._model.simulating && !this._model.levelFailed && !this._isShowcaseMode) {
            const b = this._model.ball;
            const speed = Math.hypot(b.vx, b.vy);
            const leadX = Math.max(0, Math.min(W, b.x + b.vx * 0.14));
            const leadY = Math.max(0, Math.min(H, b.y + b.vy * 0.14));
            targetX = W * 0.5 + (leadX - W * 0.5) * 0.2;
            targetY = H * 0.5 + (leadY - H * 0.5) * 0.2;

            // Subtle slingshot / boost speed zoom-bias (1.00 -> 1.05x), bounded so Buddy, uncollected stars & Goal stay comfortably framed!
            const speedZoom = Math.min(0.05, Math.max(0, (speed - 280) / 580) * 0.05);
            let desiredZoom = 1.0 + speedZoom;

            // Comfort-frame check across Buddy, uncollected stars, and Goal Planet
            let minX = Math.max(0, Math.min(W, b.x));
            let maxX = minX;
            let minY = Math.max(0, Math.min(H, b.y));
            let maxY = minY;
            for (const st of this._model.stars) {
                if (st.collected) continue;
                if (st.x < minX) minX = st.x;
                if (st.x > maxX) maxX = st.x;
                if (st.y < minY) minY = st.y;
                if (st.y > maxY) maxY = st.y;
            }
            const goalPl = this._model.spec.planets.find((p) => p.isGoal);
            if (goalPl) {
                minX = Math.min(minX, goalPl.x - goalPl.radius);
                maxX = Math.max(maxX, goalPl.x + goalPl.radius);
                minY = Math.min(minY, goalPl.y - goalPl.radius);
                maxY = Math.max(maxY, goalPl.y + goalPl.radius);
            }
            const spanX = Math.max(1, maxX - minX + 160);
            const spanY = Math.max(1, maxY - minY + 150);
            const maxSafeZoom = Math.max(1.0, Math.min(W / spanX, H / spanY));
            targetZoom = Math.max(1.0, Math.min(desiredZoom, maxSafeZoom));
            posRate = 4.6;
            zoomRate = 3.8;
        } else if (!this._model.levelFailed) {
            // Edit mode stays strictly 1:1 for exact drawing accuracy!
            this._camX = W * 0.5;
            this._camY = H * 0.5;
            this._camZoom = 1.0;
        }

        if (this._model.simulating || this._model.levelWon || this._model.levelFailed) {
            this._camZoom += (targetZoom - this._camZoom) * Math.min(1, dt * zoomRate);
            this._camZoom = Math.max(1.0, this._camZoom);
            const halfW = W / (2 * this._camZoom);
            const halfH = H / (2 * this._camZoom);
            const clampedTargetX = Math.max(halfW, Math.min(W - halfW, targetX));
            const clampedTargetY = Math.max(halfH, Math.min(H - halfH, targetY));
            this._camX += (clampedTargetX - this._camX) * Math.min(1, dt * posRate);
            this._camY += (clampedTargetY - this._camY) * Math.min(1, dt * posRate);
            this._camX = Math.max(halfW, Math.min(W - halfW, this._camX));
            this._camY = Math.max(halfH, Math.min(H - halfH, this._camY));
        }

        // 3. Subtle Sky Parallax (±6px cursor parallax + breath in Edit Mode, camera offset in Flight/Victory)
        let skyTx = Math.sin(this._time * 0.55) * 2.5;
        let skyTy = Math.cos(this._time * 0.42) * 1.8;
        if (!this._model.simulating && !this._model.levelWon && this._pointerInCanvas) {
            skyTx += Math.max(-6, Math.min(6, (0.5 - this._pointer.x / W) * 12));
            skyTy += Math.max(-6, Math.min(6, (0.5 - this._pointer.y / H) * 12));
        } else {
            skyTx += (W * 0.5 - this._camX) * 0.25;
            skyTy += (H * 0.5 - this._camY) * 0.25;
        }
        this._skyParallaxX += (skyTx - this._skyParallaxX) * Math.min(1, dt * 4.5);
        this._skyParallaxY += (skyTy - this._skyParallaxY) * Math.min(1, dt * 4.5);
    }

    private _spawnBurstRing(x: number, y: number, color: string, maxR: number, dur = 0.24): void {
        const r = this._burstRings[this._ringCursor];
        this._ringCursor = (this._ringCursor + 1) % this._burstRings.length;
        r.active = true;
        r.x = x;
        r.y = y;
        r.r = 10;
        r.maxR = maxR;
        r.color = color;
        r.maxLife = dur;
        r.life = dur;
    }

    private _spawnPortalPrismArc(fromX: number, fromY: number, toX: number, toY: number, color: string): void {
        const slot = this._portalArcs.find((a) => !a.active) ?? this._portalArcs[0];
        slot.active = true;
        slot.fromX = fromX;
        slot.fromY = fromY;
        slot.toX = toX;
        slot.toY = toY;
        slot.color = color;
        slot.maxLife = 0.24;
        slot.life = 0.24;
    }

    private _spawnStarMagnetPop(x: number, y: number): void {
        const slot = this._starMagnetPops.find((s) => !s.active) ?? this._starMagnetPops[0];
        slot.active = true;
        slot.startX = x;
        slot.startY = y;
        slot.x = x;
        slot.y = y;
        slot.maxLife = 0.24;
        slot.life = 0.24;
    }

    private _spawnSparks(x: number, y: number, color: string, count: number): void {
        for (let i = 0; i < count; i++) {
            const p = this._sparks[this._sparkCursor];
            this._sparkCursor = (this._sparkCursor + 1) % this._sparks.length;
            const a = Math.random() * Math.PI * 2;
            const spd = 60 + Math.random() * 195;
            p.active = true;
            p.kind = 'dot';
            p.screenSpace = false;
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

    /** Spinning faceted amethyst triangle shards for crisp crystal shatter crashes! */
    private _spawnCrystalShards(x: number, y: number, count: number): void {
        for (let i = 0; i < count; i++) {
            const p = this._sparks[this._sparkCursor];
            this._sparkCursor = (this._sparkCursor + 1) % this._sparks.length;
            const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
            const spd = 120 + Math.random() * 240;
            p.active = true;
            p.kind = 'shard';
            p.screenSpace = false;
            p.x = x + (Math.random() - 0.5) * 10;
            p.y = y + (Math.random() - 0.5) * 10;
            p.vx = Math.cos(a) * spd;
            p.vy = Math.sin(a) * spd - 55;
            p.gravity = 320;
            p.drag = 1.4;
            p.rot = Math.random() * Math.PI * 2;
            p.vRot = (Math.random() < 0.5 ? -1 : 1) * (8 + Math.random() * 11);
            p.color = CRYSTAL_SHARD_PALETTE[i % CRYSTAL_SHARD_PALETTE.length];
            p.size = 6.5 + Math.random() * 5.5;
            p.maxLife = 0.42 + Math.random() * 0.26;
            p.life = p.maxLife;
        }
    }

    /** Fluffy pastel cloud poofs for bounds falls & bouncy pink cloud spring launches! */
    private _spawnCloudPoofs(x: number, y: number, dirX: number, dirY: number, color: string, count: number): void {
        for (let i = 0; i < count; i++) {
            const p = this._sparks[this._sparkCursor];
            this._sparkCursor = (this._sparkCursor + 1) % this._sparks.length;
            const a = Math.random() * Math.PI * 2;
            const spread = 35 + Math.random() * 95;
            p.active = true;
            p.kind = 'poof';
            p.screenSpace = false;
            p.x = x + (Math.random() - 0.5) * 18;
            p.y = y + (Math.random() - 0.5) * 14;
            p.vx = dirX * (45 + Math.random() * 70) + Math.cos(a) * spread;
            p.vy = dirY * (45 + Math.random() * 70) + Math.sin(a) * spread;
            p.gravity = -35;
            p.drag = 3.2;
            p.rot = 0;
            p.vRot = 0;
            p.color = i % 3 === 0 ? '#FFFFFF' : color;
            p.size = 6.5 + Math.random() * 7.5;
            p.maxLife = 0.36 + Math.random() * 0.24;
            p.life = p.maxLife;
        }
    }

    /** Immediate mint directional speed-streaks emitting behind Buddy when riding Mint Boost ink! */
    private _spawnBoostStreaks(x: number, y: number, vx: number, vy: number): void {
        const spd = Math.hypot(vx, vy) || 1;
        const ux = vx / spd;
        const uy = vy / spd;
        const nx = -uy;
        const ny = ux;
        for (let i = 0; i < 3; i++) {
            const p = this._sparks[this._sparkCursor];
            this._sparkCursor = (this._sparkCursor + 1) % this._sparks.length;
            const side = (Math.random() - 0.5) * 24;
            p.active = true;
            p.kind = 'streak';
            p.screenSpace = false;
            p.x = x - ux * 10 + nx * side;
            p.y = y - uy * 10 + ny * side;
            p.vx = -ux * (140 + Math.random() * 140) + nx * side * 1.4;
            p.vy = -uy * (140 + Math.random() * 140) + ny * side * 1.4;
            p.gravity = 0;
            p.drag = 4.2;
            p.rot = Math.atan2(uy, ux);
            p.vRot = 0;
            p.color = i === 0 ? '#FFFFFF' : i === 1 ? '#5EEAD4' : '#99F6E4';
            p.size = 14 + Math.random() * 14;
            p.maxLife = 0.16 + Math.random() * 0.08;
            p.life = p.maxLife;
        }
    }

    /** Joyful upward confetti fountain erupting from the Sunny Goal Planet on victory! */
    private _spawnVictoryFountain(x: number, y: number, count: number): void {
        for (let i = 0; i < count; i++) {
            const p = this._sparks[this._sparkCursor];
            this._sparkCursor = (this._sparkCursor + 1) % this._sparks.length;
            const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.15;
            const spd = 230 + Math.random() * 240;
            p.active = true;
            p.kind = 'star';
            p.screenSpace = false;
            p.x = x + (Math.random() - 0.5) * 26;
            p.y = y + (Math.random() - 0.5) * 12;
            p.vx = Math.cos(ang) * spd;
            p.vy = Math.sin(ang) * spd;
            p.gravity = 340;
            p.drag = 1.25;
            p.rot = Math.random() * Math.PI * 2;
            p.vRot = (Math.random() - 0.5) * 14;
            p.color = CONFETTI_PALETTE[i % CONFETTI_PALETTE.length];
            p.size = 5.5 + Math.random() * 4.8;
            p.maxLife = 0.65 + Math.random() * 0.42;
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
            p.screenSpace = false;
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
    private _spawnMiniStarConfetti(x: number, y: number, count: number, maxSpeed = 240, screenSpace = false): void {
        for (let i = 0; i < count; i++) {
            const p = this._sparks[this._sparkCursor];
            this._sparkCursor = (this._sparkCursor + 1) % this._sparks.length;
            const a = Math.random() * Math.PI * 2;
            const spd = 70 + Math.random() * maxSpeed;
            p.active = true;
            p.kind = 'star';
            p.screenSpace = screenSpace;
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

    private _drawSparkParticle(g: Laya.Graphics, p: PastelSpark): void {
        const ratio = Math.max(0, p.life / p.maxLife);
        VfxDraw.withAlpha(g, ratio, () => {
            if (p.kind === 'star') {
                this._drawMiniStarPoly(g, p.x, p.y, p.size * (0.65 + ratio * 0.45), p.rot, p.color);
            } else if (p.kind === 'shard') {
                // Spinning faceted amethyst triangle shard with crisp sunlit highlight facet!
                const r = p.size * (0.55 + ratio * 0.5);
                const c = Math.cos(p.rot);
                const s = Math.sin(p.rot);
                const pts = [
                    p.x + c * r * 1.15,
                    p.y + s * r * 1.15,
                    p.x + (-c * 0.72 - s * 0.68) * r,
                    p.y + (-s * 0.72 + c * 0.68) * r,
                    p.x + (-c * 0.55 + s * 0.78) * r,
                    p.y + (-s * 0.55 - c * 0.78) * r,
                ];
                g.drawPoly(0, 0, pts, p.color, CERAMIC_INK, 1.0);
                // Crisp inner facet highlight line
                VfxDraw.withAlpha(g, 0.72, () => {
                    g.drawLine(p.x, p.y, pts[0], pts[1], '#FFFFFF', 1.2);
                });
            } else if (p.kind === 'poof') {
                // Soft expanding pastel cloud puff
                const pr = p.size * (0.75 + (1 - ratio) * 0.65);
                g.drawCircle(p.x, p.y, pr, p.color);
                VfxDraw.withAlpha(g, 0.55, () => {
                    g.drawCircle(p.x - pr * 0.22, p.y - pr * 0.22, pr * 0.45, '#FFFFFF');
                });
            } else if (p.kind === 'streak') {
                // Crisp tapered directional mint speed-streak
                const ux = Math.cos(p.rot);
                const uy = Math.sin(p.rot);
                const len = p.size * (0.45 + ratio * 0.85);
                g.drawLine(p.x, p.y, p.x - ux * len, p.y - uy * len, p.color, 1.6 + ratio * 2.2);
            } else if (p.kind === 'droplet') {
                const dr = p.size * (0.55 + ratio * 0.45);
                g.drawCircle(p.x, p.y, dr, p.color, CERAMIC_INK, 0.75);
                g.drawCircle(p.x - dr * 0.28, p.y - dr * 0.28, Math.max(0.7, dr * 0.28), CERAMIC_WHITE);
            } else {
                g.drawCircle(p.x, p.y, p.size, p.color, CERAMIC_INK, 0.9);
            }
        });
    }

    private _drawStarburst4(g: Laya.Graphics, cx: number, cy: number, outerR: number, innerR: number, color: string, rot = 0): void {
        const pts: number[] = [];
        for (let i = 0; i < 8; i++) {
            const a = rot + (i * Math.PI) / 4;
            const rad = i % 2 === 0 ? outerR : innerR;
            pts.push(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
        }
        g.drawPoly(0, 0, pts, color);
    }

    private _drawPortalPrismArcs(g: Laya.Graphics): void {
        for (const arc of this._portalArcs) {
            if (!arc.active) continue;
            const ratio = Math.max(0, arc.life / arc.maxLife);
            const prog = 1 - ratio;
            const mx = (arc.fromX + arc.toX) * 0.5;
            const my = (arc.fromY + arc.toY) * 0.5 - 42;
            const segs = 14;
            const pts: number[] = [];
            for (let i = 0; i <= segs; i++) {
                const t = i / segs;
                const u = 1 - t;
                pts.push(
                    u * u * arc.fromX + 2 * u * t * mx + t * t * arc.toX,
                    u * u * arc.fromY + 2 * u * t * my + t * t * arc.toY
                );
            }
            // Luminous 3-band pastel prism ribbon
            VfxDraw.withAlpha(g, ratio * 0.42, () => {
                g.drawLines(0, 0, pts, arc.color, 10 * ratio + 2);
            });
            VfxDraw.withAlpha(g, ratio * 0.72, () => {
                g.drawLines(0, 0, pts, '#67E8F9', 5.2 * ratio + 1.2);
            });
            VfxDraw.withAlpha(g, ratio * 0.95, () => {
                g.drawLines(0, 0, pts, '#FFFFFF', 2.4 * ratio + 0.8);
            });
            // Crisp iris flares at both warpFrom & warpTo
            const flareR = 14 + prog * 26;
            const flareInner = Math.max(2, flareR * 0.22);
            VfxDraw.withAlpha(g, ratio * 0.88, () => {
                this._drawStarburst4(g, arc.fromX, arc.fromY, flareR * 0.85, flareInner * 0.85, arc.color, prog * 0.9);
                this._drawStarburst4(g, arc.fromX, arc.fromY, flareR * 0.55, flareInner * 0.5, '#FFFFFF', prog * 0.9);
                this._drawStarburst4(g, arc.toX, arc.toY, flareR, flareInner, '#67E8F9', -prog * 1.1);
                this._drawStarburst4(g, arc.toX, arc.toY, flareR * 0.65, flareInner * 0.55, '#FFFFFF', -prog * 1.1);
            });
        }
    }

    // ==================== Dreamy Celestial Pastel World + Storybook Glass Commercial UI ====================

    private _render(alpha: number): void {
        const g = this._layer.graphics;
        g.clear();

        // 1. Living 3-Layer Parallax Sky (screen space over static _skyBgLayer — edges never expose!)
        this._drawRainbowSkyEffects(g);

        // Clamped World Camera Rig wrapping Steps 2–11 (HUD, cursor & modals stay 100% rock-steady!)
        const shakeMag = Math.hypot(this._camShakeX, this._camShakeY);
        const minZoomForShake =
            shakeMag > 0.05
                ? Math.max(1 + (Math.abs(this._camShakeX) * 2 + 2) / W, 1 + (Math.abs(this._camShakeY) * 2 + 2) / H)
                : 1.0;
        const renderZoom = Math.max(1.0, this._camZoom, minZoomForShake);
        const halfW = W / (2 * renderZoom);
        const halfH = H / (2 * renderZoom);
        const renderCamX = Math.max(halfW, Math.min(W - halfW, this._camX + this._camShakeX));
        const renderCamY = Math.max(halfH, Math.min(H - halfH, this._camY + this._camShakeY));

        g.save();
        if (renderZoom > 1.0001 || Math.abs(renderCamX - W * 0.5) > 0.05 || Math.abs(renderCamY - H * 0.5) > 0.05) {
            g.translate(W * 0.5, H * 0.5);
            g.scale(renderZoom, renderZoom);
            g.translate(-renderCamX, -renderCamY);
        }

        // 2. Cosmic Wind Gust Corridors
        if (this._model.spec.winds) {
            for (const wz of this._model.spec.winds) {
                this._drawWindZone(g, wz);
            }
        }

        // 3. Reactive Gravity Planets (sunlit crescent rims, orbiting dust motes, rotating Goal sunbeam pills & lively chevrons!)
        for (const pl of this._model.spec.planets) {
            this._drawPlanet(g, pl);
        }

        // 4. Swirling Spiral Wormhole Portals + 240ms Luminous Prism Warp Arcs
        if (this._model.spec.portals) {
            for (const portal of this._model.spec.portals) {
                this._drawPortalPair(g, portal);
            }
        }
        this._drawPortalPrismArcs(g);

        // 5. Orbital Diamond Switches & Prismatic Laser Gates (with preview predicted-unlock telegraph!)
        if (this._model.spec.gates) {
            const predSwitches = !this._model.simulating ? this._previewData.switchHits : [];
            for (let gi = 0; gi < this._model.spec.gates.length; gi++) {
                this._drawSwitchGate(
                    g,
                    this._model.spec.gates[gi],
                    this._model.gateUnlocked[gi] === true,
                    predSwitches.includes(gi)
                );
            }
        }

        // 6. Platforms & Spring-Squashing Bouncy Clouds
        for (let pi = 0; pi < this._model.spec.platforms.length; pi++) {
            this._drawPlatform(g, this._model.spec.platforms[pi], pi);
        }

        // 7. Vivid Amethyst Crystals (patrol direction chevron + arrival-time ghosts!) & Radiant Floating Stars
        for (let ci = 0; ci < this._model.spec.crystals.length; ci++) {
            this._drawCrystal(g, this._model.spec.crystals[ci], ci);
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

        // 9. Tactile Chaikin Watercolor Ink Strokes (clean 4-pass layering, ZERO endcap interior rings!)
        for (let i = 0; i < this._model.strokes.length; i++) {
            this._drawInkStroke(g, this._model.strokes[i], i === this._eraseHoverIdx);
        }

        // 10. Expressive 3D Blue Buddy + Gravity Tether + Smooth RGB Rainbow Ribbon + Emotions
        this._drawTripoBuddyHero(g, alpha);

        // 10b. Expanding Golden 4-Point Starburst Flares + Elastic Star Magnet Pop Transitions
        for (const sp of this._starMagnetPops) {
            if (!sp.active) continue;
            const prog = 1 - sp.life / sp.maxLife;
            // Expanding golden 4-point starburst flare right at the collected star's origin!
            if (prog < 0.78) {
                const fT = prog / 0.78;
                const flareR = 10 + Math.sin(fT * Math.PI * 0.75) * 30;
                const flareAlpha = (1 - fT) * 0.92;
                VfxDraw.withAlpha(g, flareAlpha, () => {
                    this._drawStarburst4(g, sp.startX, sp.startY, flareR, flareR * 0.24, '#FDE047', fT * 0.65);
                    this._drawStarburst4(g, sp.startX, sp.startY, flareR * 0.58, flareR * 0.14, '#FFFFFF', fT * 0.65);
                });
            }
            const popScale = prog < 0.45 ? 1 + (prog / 0.45) * 0.48 : Math.max(0, (1 - (prog - 0.45) / 0.55) * 1.48);
            const popAlpha = Math.max(0, 1 - Math.max(0, prog - 0.35) / 0.65);
            if (popScale > 0.05 && popAlpha > 0.02) {
                VfxDraw.withAlpha(g, popAlpha, () => {
                    UiIcons.drawStar(g, sp.x, sp.y, 19 * popScale, true, CERAMIC_INK, '#FDE047');
                });
            }
        }

        // 10c. Crisp White Crystal Shatter Flash
        if (this._crystalFlashTimer > 0) {
            const ft = this._crystalFlashTimer / 0.16;
            const fr = 16 + (1 - ft) * 44;
            VfxDraw.withAlpha(g, ft * 0.92, () => {
                this._drawStarburst4(g, this._crystalFlashPos.x, this._crystalFlashPos.y, fr, fr * 0.28, '#FFFFFF', (1 - ft) * 0.5);
                g.drawCircle(this._crystalFlashPos.x, this._crystalFlashPos.y, fr * 0.45, '#FFFFFF');
            });
        }

        // 11. Subtle Impact Rings, Crisp Paint Droplets, Shards, Cloud Poofs, Speed Streaks & World Confetti
        for (const r of this._burstRings) {
            if (!r.active) continue;
            const p = r.life / r.maxLife;
            VfxDraw.withAlpha(g, p * 0.42, () => {
                g.drawCircle(r.x, r.y, r.r, undefined, r.color, 2.2 * p + 0.7);
            });
        }
        for (const p of this._sparks) {
            if (!p.active || p.screenSpace) continue;
            this._drawSparkParticle(g, p);
        }

        g.restore();

        // 12. Minimalist Ceramic Airy Cloud-Puzzle HUD (100% rock-steady in screen space!)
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

        // 13. Global Touch Ripple Layer + Screen-Space UI Confetti (Result stars & PAR crown pop!)
        this._ui.drawRipples(g);
        for (const p of this._sparks) {
            if (!p.active || !p.screenSpace) continue;
            this._drawSparkParticle(g, p);
        }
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

    /** Living 3-Layer Parallax Sky: far pastel cloud-banks (0.18x), mid sunlit puff clouds (0.48x), shooting stars & dust motes (0.78x). */
    private _drawRainbowSkyEffects(g: Laya.Graphics): void {
        const px = this._skyParallaxX;
        const py = this._skyParallaxY;

        // ===== Depth Plane 1 (Far, 0.18x parallax): Painterly Monument Valley × Kirby pastel cloud-horizon + elongated wisps =====
        const farX = px * 0.18;
        const farY = py * 0.18;
        // Soft continuous rolling horizon cloud-bank (organic multi-harmonic contour, zero repeating uniform circles!)
        const ridgePts: number[] = [-48, H + 48];
        const ridgeSteps = 28;
        for (let i = 0; i <= ridgeSteps; i++) {
            const u = i / ridgeSteps;
            const rx = -48 + u * (W + 96) + farX;
            const wave =
                Math.sin(u * Math.PI * 2.35 + 0.4 + this._time * 0.08) * 18 +
                Math.cos(u * Math.PI * 4.7 - 0.8) * 9 +
                Math.sin(u * Math.PI * 7.1 + 1.9) * 4;
            const ry = H - 22 - Math.max(-10, wave) + farY;
            ridgePts.push(rx, ry);
        }
        ridgePts.push(W + 48, H + 48);
        VfxDraw.withAlpha(g, 0.14, () => {
            g.drawPoly(0, 0, ridgePts, '#EEF2FF');
        });

        // Subtle varied elongated horizontal pastel cloud wisps along the lower sky
        const farWisps = [
            { x: 165, y: H - 14, rx: 195, ry: 34, col: '#FFFFFF' },
            { x: 540, y: H - 4, rx: 245, ry: 38, col: '#FCE7F3' },
            { x: 965, y: H - 16, rx: 215, ry: 32, col: '#FFFFFF' },
            { x: 1210, y: H + 4, rx: 165, ry: 30, col: '#E0E7FF' },
        ];
        VfxDraw.withAlpha(g, 0.14, () => {
            for (let i = 0; i < farWisps.length; i++) {
                const w = farWisps[i];
                const drift = Math.sin(this._time * 0.24 + i * 1.45) * 6;
                g.save();
                g.translate(w.x + farX + drift, w.y + farY);
                g.scale(w.rx / 40, w.ry / 40);
                g.drawCircle(0, 0, 40, w.col);
                g.restore();
            }
        });

        VfxDraw.drawSpriteFit(
            g,
            this._atlas,
            'saturn_bg',
            92 + px * 0.24,
            132 + py * 0.24 + Math.sin(this._time * 0.7) * 3.2,
            290,
            290,
            Math.sin(this._time * 0.6) * 0.04,
            0.9
        );

        // Varied multi-arc shooting stars with tapered tails
        const meteors = [
            { period: 4.4, phaseOff: 0.1, x0: 210, y0: 62, dx: 420, dy: 120, col: '#FEF08A' },
            { period: 6.2, phaseOff: 0.55, x0: 980, y0: 54, dx: -360, dy: 135, col: '#BAE6FD' },
            { period: 7.8, phaseOff: 0.82, x0: 520, y0: 44, dx: 340, dy: 155, col: '#FBCFE8' },
        ];
        for (const m of meteors) {
            const ph = ((this._time / m.period) + m.phaseOff) % 1;
            if (ph >= 0.22) continue;
            const st = ph / 0.22;
            const alpha = Math.sin(st * Math.PI) * 0.82;
            const sx = m.x0 + m.dx * st + px * 0.35;
            const sy = m.y0 + m.dy * st + py * 0.35;
            const mag = Math.hypot(m.dx, m.dy) || 1;
            const ux = m.dx / mag;
            const uy = m.dy / mag;
            const tailLen = 64 * (0.65 + Math.sin(st * Math.PI) * 0.5);
            // Smooth 3-segment tapered tail
            for (let seg = 0; seg < 3; seg++) {
                const t0 = seg / 3;
                const t1 = (seg + 1) / 3;
                VfxDraw.withAlpha(g, alpha * (0.28 + t1 * 0.68), () => {
                    g.drawLine(
                        sx - ux * tailLen * (1 - t0),
                        sy - uy * tailLen * (1 - t0),
                        sx - ux * tailLen * (1 - t1),
                        sy - uy * tailLen * (1 - t1),
                        seg === 2 ? '#FFFFFF' : m.col,
                        1.0 + seg * 0.95
                    );
                });
            }
            VfxDraw.withAlpha(g, alpha, () => {
                this._drawStarburst4(g, sx, sy, 5.2, 1.8, '#FFFFFF', this._time * 4);
                g.drawCircle(sx, sy, 2.4, m.col);
            });
        }

        // ===== Depth Plane 2 (Mid, 0.48x parallax): Organic rounded-puff clouds with soft sunlight rims (ZERO square drawRect bottoms!) =====
        const midX = px * 0.48;
        const midY = py * 0.48;
        const clouds = [
            { x: 245, y: 122, s: 1.0 },
            { x: 645, y: 108, s: 0.84 },
            { x: 1085, y: 132, s: 1.12 },
            { x: 175, y: 560, s: 0.88 },
            { x: 960, y: 585, s: 0.92 },
        ];
        for (let i = 0; i < clouds.length; i++) {
            const c = clouds[i];
            const cx = ((c.x + this._time * (6.5 + i * 1.5)) % (W + 200)) - 100 + midX;
            const cy = c.y + Math.sin(this._time * 0.85 + i * 1.7) * 3.0 + midY;
            const s = c.s;
            // Soft lavender underside shading
            VfxDraw.withAlpha(g, 0.36, () => {
                g.drawCircle(cx, cy + 7 * s, 26 * s, '#C4B5FD');
                g.drawCircle(cx - 24 * s, cy + 12 * s, 19 * s, '#C4B5FD');
                g.drawCircle(cx + 25 * s, cy + 12 * s, 21 * s, '#C4B5FD');
                g.drawPath(cx - 34 * s, cy + 8 * s, roundRectPath(68 * s, 21 * s, 10.5 * s), { fillStyle: '#C4B5FD' });
            });
            // Plump organic white cloud puffs + rounded pill belly (no sharp corners!)
            VfxDraw.withAlpha(g, 0.9, () => {
                g.drawCircle(cx - 24 * s, cy + 7 * s, 19 * s, '#FFFFFF');
                g.drawCircle(cx + 25 * s, cy + 7 * s, 21 * s, '#FFFFFF');
                g.drawCircle(cx - 8 * s, cy - 1 * s, 24 * s, '#FFFFFF');
                g.drawCircle(cx + 9 * s, cy + 2 * s, 22 * s, '#FFFFFF');
                g.drawPath(cx - 36 * s, cy + 5 * s, roundRectPath(72 * s, 20 * s, 10 * s), { fillStyle: '#FFFFFF' });
            });
            // Warm creamy sunlight top-rim highlight
            VfxDraw.withAlpha(g, 0.62, () => {
                g.drawCircle(cx - 12 * s, cy - 9 * s, 12 * s, '#FFFBEB');
                g.drawCircle(cx + 7 * s, cy - 6 * s, 10 * s, '#FFFBEB');
            });
        }

        // ===== Depth Plane 3 (Near sky, 0.78x parallax): Sparkling starlight twinkles & drifting pastel dust motes =====
        const nearX = px * 0.78;
        const nearY = py * 0.78;
        for (let i = 0; i < 18; i++) {
            const sx = ((i * 89 + 46) % (W - 60)) + 30 + nearX * 0.55;
            const sy = ((i * 59 + 72) % (H - 160)) + 60 + nearY * 0.55;
            const tw = 2.8 + Math.sin(this._time * 3.8 + i) * 2.1;
            VfxDraw.withAlpha(g, 0.78, () => {
                g.drawLine(sx - tw, sy, sx + tw, sy, '#FFFFFF', 1.8);
                g.drawLine(sx, sy - tw, sx, sy + tw, '#FFFFFF', 1.8);
                g.drawCircle(sx, sy, 1.6, '#FEF08A');
            });
        }
        const moteCols = ['#FFFFFF', '#FEF08A', '#FBCFE8', '#BAE6FD'];
        for (let i = 0; i < 18; i++) {
            const mx = (((i * 113 + 35 + this._time * (5.5 + (i % 4) * 2.2)) % (W + 40)) - 20) + nearX;
            const my = (((i * 73 + 90 - this._time * (3.2 + (i % 3) * 1.4)) % (H + 40) + (H + 40)) % (H + 40) - 20) + nearY;
            const sway = Math.sin(this._time * 1.9 + i * 1.3) * 4.5;
            const ma = 0.28 + (0.5 + Math.sin(this._time * 2.6 + i) * 0.5) * 0.36;
            const mr = 1.6 + (i % 3) * 0.85;
            VfxDraw.withAlpha(g, ma, () => {
                g.drawCircle(mx + sway, my, mr, moteCols[i % moteCols.length]);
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

    private _drawSwitchGate(g: Laya.Graphics, gt: SwitchGate, unlocked: boolean, predictedUnlock = false): void {
        // Dotted energy tether linking Switch Orb to Prismatic Gate
        const mx = (gt.gateA.x + gt.gateB.x) * 0.5;
        const my = (gt.gateA.y + gt.gateB.y) * 0.5;
        for (let i = 1; i < 10; i++) {
            const t = i / 10;
            const px = gt.switchPos.x + (mx - gt.switchPos.x) * t;
            const py = gt.switchPos.y + (my - gt.switchPos.y) * t;
            VfxDraw.withAlpha(g, unlocked ? 0.22 : predictedUnlock ? 0.62 : 0.45, () => {
                g.drawCircle(px, py, predictedUnlock ? 3.2 : 2.8, unlocked || predictedUnlock ? '#34D399' : gt.color);
            });
        }

        // Prismatic Gate Pylons + Crisp Laser Beam (dashed ghosted beam when preview predicts unlock!)
        const pylonBorder = unlocked || predictedUnlock ? CERAMIC_MINT : CERAMIC_GOLD;
        const pylonFill = unlocked ? '#ECFDF5' : predictedUnlock ? '#F0FDF4' : '#FFFBEB';
        g.drawPoly(0, 0, hexPoly(gt.gateA.x, gt.gateA.y, 11), pylonFill, pylonBorder, 1.8);
        g.drawPoly(0, 0, hexPoly(gt.gateB.x, gt.gateB.y, 11), pylonFill, pylonBorder, 1.8);
        if (!unlocked) {
            if (predictedUnlock) {
                // Dashed ghosted laser beam showing the gate WILL unlock on this trajectory!
                const dx = gt.gateB.x - gt.gateA.x;
                const dy = gt.gateB.y - gt.gateA.y;
                const len = Math.hypot(dx, dy) || 1;
                const dash = 12;
                const gap = 12;
                const period = dash + gap;
                const shift = (this._time * 28) % period;
                for (let d = -shift; d < len; d += period) {
                    const s0 = Math.max(0, d);
                    const s1 = Math.min(len, d + dash);
                    if (s1 <= s0 + 1) continue;
                    const ax = gt.gateA.x + (dx / len) * s0;
                    const ay = gt.gateA.y + (dy / len) * s0;
                    const bx = gt.gateA.x + (dx / len) * s1;
                    const by = gt.gateA.y + (dy / len) * s1;
                    VfxDraw.withAlpha(g, 0.46, () => {
                        g.drawLine(ax, ay, bx, by, CERAMIC_MINT, 5.2);
                        g.drawLine(ax, ay, bx, by, '#FFFFFF', 1.8);
                    });
                }
            } else {
                VfxDraw.withAlpha(g, 0.88, () => g.drawLine(gt.gateA.x, gt.gateA.y, gt.gateB.x, gt.gateB.y, '#F59E0B', 6));
                g.drawLine(gt.gateA.x, gt.gateA.y, gt.gateB.x, gt.gateB.y, '#FFFFFF', 2.2);
            }
        }

        // Floating Orbital Diamond Switch (crisp predicted-unlock mint ring when preview hits switch!)
        const bob = Math.sin(this._time * 4.2) * 3.5;
        const sx = gt.switchPos.x;
        const sy = gt.switchPos.y + bob;
        if (!unlocked && predictedUnlock) {
            const ringR = gt.switchRadius * (0.98 + Math.sin(this._time * 7) * 0.08);
            VfxDraw.withAlpha(g, 0.78, () => {
                g.drawCircle(sx, sy, ringR, undefined, CERAMIC_MINT, 2.2);
            });
        }
        UiIcons.drawDiamondSwitch(g, sx, sy, gt.switchRadius * 0.78, unlocked || predictedUnlock);
    }

    private _drawPlanet(g: Laya.Graphics, pl: GravityPlanet): void {
        const winPreview = pl.isGoal && !this._model.simulating && this._previewData.willWin;
        const buddyInside =
            this._model.simulating &&
            !this._model.levelWon &&
            this._model.ball.alive &&
            Math.hypot(this._model.ball.x - pl.x, this._model.ball.y - pl.y) < pl.gravityRadius;
        const rimCol = winPreview ? '#16A34A' : pl.isGoal ? '#F59E0B' : pl.strength < 0 ? '#EC4899' : '#0284C7';

        // ONE ultra-airy thin dashed gravity boundary ring (brightens cleanly on win preview or when Buddy enters well!)
        const dashCount = Math.max(24, Math.round(pl.gravityRadius * 0.15));
        const stepA = (Math.PI * 2) / dashCount;
        const dashArc = stepA * 0.42;
        const rotSpeed = buddyInside ? 0.16 : 0.05;
        const rotPhase = this._time * (pl.strength < 0 ? -rotSpeed : rotSpeed);
        const ringAlpha = winPreview ? 0.3 : buddyInside ? 0.32 : 0.12;
        VfxDraw.withAlpha(g, ringAlpha, () => {
            for (let i = 0; i < dashCount; i++) {
                const a0 = rotPhase + i * stepA;
                const a1 = a0 + dashArc;
                g.drawLine(
                    pl.x + Math.cos(a0) * pl.gravityRadius,
                    pl.y + Math.sin(a0) * pl.gravityRadius,
                    pl.x + Math.cos(a1) * pl.gravityRadius,
                    pl.y + Math.sin(a1) * pl.gravityRadius,
                    rimCol,
                    winPreview || buddyInside ? 1.8 : 1.25
                );
            }
        });

        // Goal Planet: crisp minimal rotating sunbeam pills outside rim (ZERO ugly blurred glow circles!)
        if (pl.isGoal) {
            const rayCount = 8;
            const rayRot = this._time * (winPreview || this._model.levelWon ? 0.55 : 0.24);
            const rayAlpha = winPreview || this._model.levelWon ? 0.82 : 0.56;
            const rIn = pl.radius + 7;
            const rOut = pl.radius + (winPreview || this._model.levelWon ? 18 : 14);
            VfxDraw.withAlpha(g, rayAlpha, () => {
                for (let i = 0; i < rayCount; i++) {
                    const a = rayRot + (i * Math.PI * 2) / rayCount;
                    const pulse = Math.sin(this._time * 4.5 + i * 1.2) * 1.8;
                    g.drawLine(
                        pl.x + Math.cos(a) * rIn,
                        pl.y + Math.sin(a) * rIn,
                        pl.x + Math.cos(a) * (rOut + pulse),
                        pl.y + Math.sin(a) * (rOut + pulse),
                        i % 2 === 0 ? '#FDE047' : '#FFFBEB',
                        3.0
                    );
                }
            });
        }

        const key = pl.isGoal ? 'sunny_planet' : pl.strength < 0 ? 'repel_planet' : 'gravity_planet';
        const d = pl.radius * 2.42;
        const drew = VfxDraw.drawSpriteFit(g, this._atlas, key, pl.x, pl.y, d, d, Math.sin(this._time * 0.9 + pl.x) * 0.04);
        if (!drew) {
            g.drawCircle(pl.x, pl.y, pl.radius, pl.bodyColor, CERAMIC_INK, 2.2);
        }

        // Crisp sunlit atmosphere crescent rim on upper-left limb of every planet!
        const crescentCol = pl.isGoal ? '#FFFBEB' : pl.strength < 0 ? '#FCE7F3' : '#E0F2FE';
        const cPts: number[] = [];
        for (let i = 0; i <= 10; i++) {
            const a = -2.62 + (i / 10) * 1.48;
            cPts.push(pl.x + Math.cos(a) * (pl.radius * 0.95), pl.y + Math.sin(a) * (pl.radius * 0.95));
        }
        VfxDraw.withAlpha(g, 0.72, () => {
            g.drawLines(0, 0, cPts, crescentCol, 2.6);
        });

        // Delicate orbiting dust motes gently circling each planet
        const moteCount = pl.isGoal ? 4 : 3;
        const moteColor = pl.isGoal ? '#FEF08A' : pl.strength < 0 ? '#F9A8D4' : '#BAE6FD';
        for (let i = 0; i < moteCount; i++) {
            const oa = this._time * (pl.strength < 0 ? -0.95 : 0.85) + (i * Math.PI * 2) / moteCount + pl.x * 0.01;
            const orbitR = pl.radius + 12 + (i % 2) * 7;
            const mx = pl.x + Math.cos(oa) * orbitR;
            const my = pl.y + Math.sin(oa) * orbitR * 0.86;
            VfxDraw.withAlpha(g, 0.68, () => {
                g.drawCircle(mx, my, 2.1 + (i % 2) * 0.8, i === 0 ? '#FFFFFF' : moteColor);
            });
        }

        if (pl.isGoal) {
            const bob = Math.sin(this._time * 4.2) * 3.5;
            const crownR = winPreview ? 16 * (1 + Math.sin(this._time * 6) * 0.08) : 15;
            UiIcons.drawCrown(g, pl.x, pl.y - pl.radius - 16 + bob, crownR, '#FDE047', CERAMIC_INK);
        } else {
            // 4 crisp minimal inward/outward pull chevrons — pulse lively when Buddy enters this gravity field!
            const sign = pl.strength < 0 ? 1 : -1;
            const chevCol = pl.strength < 0 ? '#EC4899' : '#0284C7';
            const chevSpeed = buddyInside ? 11.5 : 4.0;
            const chevAmp = buddyInside ? 5.8 : 2.5;
            VfxDraw.withAlpha(g, buddyInside ? 0.96 : 0.72, () => {
                for (let i = 0; i < 4; i++) {
                    const a = (i * Math.PI) / 2 + Math.PI * 0.25;
                    const rMid = pl.radius + 14 + Math.sin(this._time * chevSpeed + (buddyInside ? i * 0.4 : 0)) * chevAmp * sign;
                    const cx = pl.x + Math.cos(a) * rMid;
                    const cy = pl.y + Math.sin(a) * rMid;
                    const ux = Math.cos(a) * sign;
                    const uy = Math.sin(a) * sign;
                    const nx = -uy;
                    const ny = ux;
                    const s = buddyInside ? 1.18 : 1.0;
                    g.drawLines(
                        0,
                        0,
                        [
                            cx - ux * 4.5 * s + nx * 5.2 * s,
                            cy - uy * 4.5 * s + ny * 5.2 * s,
                            cx + ux * 4.5 * s,
                            cy + uy * 4.5 * s,
                            cx - ux * 4.5 * s - nx * 5.2 * s,
                            cy - uy * 4.5 * s - ny * 5.2 * s,
                        ],
                        chevCol,
                        buddyInside ? 2.7 : 2.2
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

    private _drawPlatform(g: Laya.Graphics, plat: PlatformBlock, idx: number): void {
        const key = plat.bouncy ? 'pink_cloud' : 'purple_plat';
        const sq = this._platSquash[idx];
        const wave = sq && sq.amp > 0.005 ? Math.sin(sq.phase) * sq.amp : 0;
        const sx = 1 + wave * (plat.bouncy ? 0.16 : 0.05);
        const sy = 1 - wave * (plat.bouncy ? 0.22 : 0.08);
        const yOff = plat.bouncy ? -2 : -8;

        const tex = this._atlas.get(key);
        if (tex) {
            const tw = Math.max(1, tex.width || tex.sourceWidth || 100);
            const th = Math.max(1, tex.height || tex.sourceHeight || 100);
            const maxW = plat.w * 1.24;
            const maxH = plat.h * 2.45;
            const fit = Math.min(maxW / tw, maxH / th);
            const w = tw * fit;
            const h = th * fit;
            const m = new Laya.Matrix();
            m.translate(-w * 0.5, -h * 0.5);
            if (Math.abs(sx - 1) > 0.002 || Math.abs(sy - 1) > 0.002) {
                m.scale(sx, sy);
            }
            if (Math.abs(plat.angle) > 0.001) m.rotate(plat.angle);
            m.translate(plat.x, plat.y + yOff);
            g.drawTexture(tex, 0, 0, w, h, m, 1, null, null);
        } else {
            g.save();
            g.translate(plat.x, plat.y);
            g.rotate(plat.angle);
            if (Math.abs(sx - 1) > 0.002 || Math.abs(sy - 1) > 0.002) g.scale(sx, sy);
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

    private _drawCrystal(g: Laya.Graphics, cr: CrystalHazard, idx: number): void {
        const isMoving = Boolean(cr.ampX || cr.ampY);
        const pos = getCrystalPos(cr, this._model.simulating ? this._model.simTime : 0);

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

            // Crisp initial patrol direction chevron on moving crystal rails (cos(phase) * speed) in Edit Mode!
            if (!this._model.simulating) {
                const ph0 = cr.phase ?? 0;
                const spd = cr.speed ?? 0;
                let dirMag = Math.cos(ph0) * spd;
                if (Math.abs(dirMag) < 0.05) {
                    // Near turning point at t=0 -> sample slightly ahead so chevron points back along rail
                    dirMag = Math.cos(ph0 + 0.08 * spd) * spd;
                }
                const vx0 = (cr.ampX ?? 0) * dirMag;
                const vy0 = (cr.ampY ?? 0) * dirMag;
                const vLen = Math.hypot(vx0, vy0);
                if (vLen > 0.001) {
                    const ux = vx0 / vLen;
                    const uy = vy0 / vLen;
                    const nx = -uy;
                    const ny = ux;
                    const pulse = Math.sin(this._time * 4.5 + idx) * 2.5;
                    const chevDist = cr.radius + 14 + pulse;
                    const cx = pos.x + ux * chevDist;
                    const cy = pos.y + uy * chevDist;
                    VfxDraw.withAlpha(g, 0.88, () => {
                        g.drawLines(
                            0,
                            0,
                            [
                                cx - ux * 5.5 + nx * 6.2,
                                cy - uy * 5.5 + ny * 6.2,
                                cx + ux * 5.5,
                                cy + uy * 5.5,
                                cx - ux * 5.5 - nx * 6.2,
                                cy - uy * 5.5 - ny * 6.2,
                            ],
                            '#FFFFFF',
                            4.2
                        );
                        g.drawLines(
                            0,
                            0,
                            [
                                cx - ux * 5.5 + nx * 6.2,
                                cy - uy * 5.5 + ny * 6.2,
                                cx + ux * 5.5,
                                cy + uy * 5.5,
                                cx - ux * 5.5 - nx * 6.2,
                                cy - uy * 5.5 - ny * 6.2,
                            ],
                            '#E11D48',
                            2.2
                        );
                    });
                }
            }
        }

        // Clean arrival-time / impact-time ghost of moving crystals whenever preview crashes OR passes close to a patrol rail!
        if (!this._model.simulating && isMoving) {
            const crashT = this._previewData.willCrash ? this._previewData.crashTime : undefined;
            const nearT = this._previewData.nearCrystalTimes?.[idx];
            const ghostT = crashT !== undefined ? crashT : nearT;
            if (ghostT !== undefined) {
                const ghostPos = getCrystalPos(cr, ghostT);
                const cp = this._previewData.crashPos;
                const isCulprit =
                    crashT !== undefined &&
                    cp !== undefined &&
                    Math.hypot(ghostPos.x - cp.x, ghostPos.y - cp.y) < cr.radius + ORBIT_BALL_RADIUS + 26;
                const isNearRail = !isCulprit && nearT !== undefined;
                if (isCulprit || isNearRail) {
                    VfxDraw.withAlpha(g, isCulprit ? 0.44 : 0.28, () => {
                        g.drawLine(pos.x, pos.y, ghostPos.x, ghostPos.y, isCulprit ? CERAMIC_CORAL : '#818CF8', isCulprit ? 2.4 : 1.8);
                    });
                }
                const ghostAlpha = isCulprit ? 0.46 : isNearRail ? 0.34 : 0.24;
                const drewGhost = VfxDraw.drawSpriteFit(
                    g,
                    this._atlas,
                    'crystal',
                    ghostPos.x,
                    ghostPos.y,
                    cr.radius * 2.35,
                    cr.radius * 2.35,
                    0,
                    ghostAlpha
                );
                if (!drewGhost) {
                    VfxDraw.withAlpha(g, ghostAlpha, () => {
                        g.drawCircle(
                            ghostPos.x,
                            ghostPos.y,
                            cr.radius,
                            isCulprit ? '#FDA4AF' : '#E0E7FF',
                            isCulprit ? '#E11D48' : '#6366F1',
                            1.6
                        );
                    });
                }
                if (isNearRail) {
                    VfxDraw.withAlpha(g, 0.55, () => {
                        g.drawCircle(ghostPos.x, ghostPos.y, cr.radius * 0.88, undefined, '#6366F1', 1.4);
                    });
                }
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
        } else if (this._previewData.willStall && prev.length >= 2) {
            // Subtle amber stall pause-badge if predicted trajectory would get trapped / stall
            const endPt = prev[prev.length - 1];
            const sx = Math.max(28, Math.min(W - 28, endPt.x));
            const sy = Math.max(28, Math.min(H - 28, endPt.y));
            VfxDraw.withAlpha(g, 0.88, () => {
                g.drawCircle(sx, sy, 9, '#FFFBEB', CERAMIC_GOLD, 1.8);
                g.drawLine(sx - 2.6, sy - 3.6, sx - 2.6, sy + 3.6, '#D97706', 2.0);
                g.drawLine(sx + 2.6, sy - 3.6, sx + 2.6, sy + 3.6, '#D97706', 2.0);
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

    /** Purely visual 1-pass Chaikin corner-cutting for silky watercolor brush curves (zero collision mutation!). */
    private _chaikinSubdivide(pts: Vec2[]): Vec2[] {
        if (pts.length < 3) return pts;
        const out: Vec2[] = [pts[0]];
        for (let i = 0; i < pts.length - 1; i++) {
            const a = pts[i];
            const b = pts[i + 1];
            out.push(
                { x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 },
                { x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 }
            );
        }
        out.push(pts[pts.length - 1]);
        return out;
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

        // Apply 1-pass purely visual Chaikin corner-cutting for buttery watercolor stroke silhouettes!
        renderPts = this._chaikinSubdivide(renderPts);

        const flat: number[] = [];
        const shadowFlat: number[] = [];
        const cumLen: number[] = [0];
        for (let i = 0; i < renderPts.length; i++) {
            const p = renderPts[i];
            flat.push(p.x, p.y);
            shadowFlat.push(p.x, p.y + 4);
            if (i > 0) {
                cumLen.push(cumLen[i - 1] + Math.hypot(p.x - renderPts[i - 1].x, p.y - renderPts[i - 1].y));
            }
        }
        const totalArcLen = cumLen[cumLen.length - 1] || 1;
        const flash = st.bounceFlash ?? 0;
        const outerW = 15 + flash * 4.5;
        const innerW = 11 + flash * 3.5;
        const inkCol = eraseTarget ? '#E11D48' : CERAMIC_INK;
        const fillCol = eraseTarget ? '#FDA4AF' : st.color;
        const p0 = renderPts[0];
        const pEnd = renderPts[renderPts.length - 1];

        // Eraser hover pre-selection highlight so player sees exact targeted stroke before click/sweep
        if (eraseTarget) {
            const ePulse = 0.65 + Math.sin(this._time * 12) * 0.35;
            VfxDraw.withAlpha(g, 0.34 * ePulse, () => {
                g.drawLines(0, 0, flat, CERAMIC_CORAL, 24);
                g.drawCircle(p0.x, p0.y, 12, CERAMIC_CORAL);
                g.drawCircle(pEnd.x, pEnd.y, 12, CERAMIC_CORAL);
            });
        }

        // Pass 1: Soft elevation drop shadow (line + rounded endcaps together!)
        VfxDraw.withAlpha(g, 0.14, () => {
            g.drawLines(0, 0, shadowFlat, CERAMIC_INK, 15);
            g.drawCircle(p0.x, p0.y + 4, 7.5, CERAMIC_INK);
            g.drawCircle(pEnd.x, pEnd.y + 4, 7.5, CERAMIC_INK);
        });

        // Pass 2: Outer CERAMIC_INK contour (line + solid endcaps — ZERO dark ring across stroke interior!)
        g.drawLines(0, 0, flat, inkCol, outerW);
        g.drawCircle(p0.x, p0.y, outerW * 0.5, inkCol);
        g.drawCircle(pEnd.x, pEnd.y, outerW * 0.5, inkCol);

        // Pass 3: Vibrant watercolor core fill (line + solid endcaps seamlessly blended!)
        g.drawLines(0, 0, flat, fillCol, innerW);
        g.drawCircle(p0.x, p0.y, innerW * 0.5, fillCol);
        g.drawCircle(pEnd.x, pEnd.y, innerW * 0.5, fillCol);

        // Pass 4: Perpendicular-normal inset glossy specular ribbon across ALL 3 brushes!
        // Compute continuous per-vertex unit normals and pick consistent upper-lit orientation
        const normals: Vec2[] = [];
        let sumNy = 0;
        for (let i = 0; i < renderPts.length; i++) {
            const prev = renderPts[Math.max(0, i - 1)];
            const next = renderPts[Math.min(renderPts.length - 1, i + 1)];
            const dx = next.x - prev.x;
            const dy = next.y - prev.y;
            const len = Math.hypot(dx, dy) || 1;
            const nx = -dy / len;
            const ny = dx / len;
            normals.push({ x: nx, y: ny });
            sumNy += ny;
        }
        const nSign = sumNy > 0 ? -1 : 1;
        const specInset = 2.6 + flash * 0.5;
        const specFlat: number[] = [];
        for (let i = 0; i < renderPts.length; i++) {
            specFlat.push(
                renderPts[i].x + normals[i].x * nSign * specInset,
                renderPts[i].y + normals[i].y * nSign * specInset
            );
        }

        if (st.kind === 'normal') {
            // Indigo Bridge: glossy top-lit specular ribbon + travelling pearlescent sheen!
            VfxDraw.withAlpha(g, 0.52, () => {
                g.drawLines(0, 0, specFlat, '#FFFFFF', 2.7);
            });
            const seedOff = ((p0.x * 0.013 + p0.y * 0.019) % 1 + 1) % 1;
            const sheenCenter = (this._time * 0.36 + seedOff) % 1.35 - 0.15;
            const sheenHalf = 0.16;
            const sheenPts: number[] = [];
            for (let i = 0; i < renderPts.length; i++) {
                const u = cumLen[i] / totalArcLen;
                if (u >= sheenCenter - sheenHalf && u <= sheenCenter + sheenHalf) {
                    sheenPts.push(specFlat[i * 2], specFlat[i * 2 + 1]);
                }
            }
            if (sheenPts.length >= 4) {
                VfxDraw.withAlpha(g, 0.62, () => {
                    g.drawLines(0, 0, sheenPts, '#E0E7FF', 4.6);
                });
                VfxDraw.withAlpha(g, 0.88, () => {
                    g.drawLines(0, 0, sheenPts, '#FFFFFF', 2.2);
                });
            }
        } else if (st.kind === 'bounce') {
            // Pink Bounce: glossy blush specular edge + stationary breathing elastic cushion scallops stretching under wobbleAmp!
            VfxDraw.withAlpha(g, 0.54 + flash * 0.36, () => {
                g.drawLines(0, 0, specFlat, '#FCE7F3', 3.0);
            });
            const scallopCount = Math.max(2, Math.floor(totalArcLen / 22));
            const stretchScale = 1 + Math.min(0.45, amp * 0.035) + flash * 0.28;
            for (let k = 0; k < scallopCount; k++) {
                const targetD = ((k + 0.5) / scallopCount) * totalArcLen;
                let segI = 0;
                while (segI < cumLen.length - 2 && cumLen[segI + 1] < targetD) segI++;
                const segSpan = Math.max(0.001, cumLen[segI + 1] - cumLen[segI]);
                const frac = Math.max(0, Math.min(1, (targetD - cumLen[segI]) / segSpan));
                const p1 = renderPts[segI];
                const p2 = renderPts[segI + 1];
                const cx = p1.x + (p2.x - p1.x) * frac;
                const cy = p1.y + (p2.y - p1.y) * frac;
                const dx = p2.x - p1.x;
                const dy = p2.y - p1.y;
                const segL = Math.hypot(dx, dy) || 1;
                const tx = dx / segL;
                const ty = dy / segL;
                const breathe = 1 + Math.sin(this._time * 3.4 + k * 0.75) * 0.1;
                const halfW = (4.2 + flash * 1.4) * breathe * stretchScale;
                const puffW = (3.4 + flash * 1.3) * breathe;
                // Stationary elastic jelly cushion pill nestled inside the trampoline ribbon
                g.drawLine(cx - tx * halfW, cy - ty * halfW, cx + tx * halfW, cy + ty * halfW, '#FEF08A', puffW + 1.8);
                VfxDraw.withAlpha(g, 0.85, () => {
                    g.drawLine(cx - tx * halfW * 0.65, cy - ty * halfW * 0.65, cx + tx * halfW * 0.65, cy + ty * halfW * 0.65, '#FFFFFF', Math.max(1.4, puffW * 0.55));
                });
            }
        } else if (st.kind === 'boost') {
            // Mint Boost: crisp pale-mint specular edge + double-layered animated speed chevrons surging brighter when ridden!
            VfxDraw.withAlpha(g, 0.68 + flash * 0.3, () => {
                g.drawLines(0, 0, specFlat, '#CCFBF1', 2.6 + flash * 0.9);
            });
            const chevronSpeed = 88 + flash * 75;
            const spacing = 26;
            const phase = (this._time * chevronSpeed) % spacing;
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
                let cur = spacing - distAcc;
                while (cur <= seg) {
                    const t = cur / seg;
                    const cx = p1.x + dx * t;
                    const cy = p1.y + dy * t;
                    const tipX = cx + tx * (5.6 + flash * 1.4);
                    const tipY = cy + ty * (5.6 + flash * 1.4);
                    const backX = cx - tx * 4.2;
                    const backY = cy - ty * 4.2;
                    const wing = 4.6 + flash * 0.8;
                    // Outer luminous pale-mint surge chevron + trailing secondary ghost chevron
                    VfxDraw.withAlpha(g, 0.45 + flash * 0.45, () => {
                        g.drawLine(backX + nx * wing, backY + ny * wing, tipX, tipY, '#99F6E4', 4.2 + flash * 1.4);
                        g.drawLine(backX - nx * wing, backY - ny * wing, tipX, tipY, '#99F6E4', 4.2 + flash * 1.4);
                        const gBackX = backX - tx * 5.2;
                        const gBackY = backY - ty * 5.2;
                        const gTipX = tipX - tx * 5.2;
                        const gTipY = tipY - ty * 5.2;
                        g.drawLine(gBackX + nx * 3.4, gBackY + ny * 3.4, gTipX, gTipY, '#CCFBF1', 1.6);
                        g.drawLine(gBackX - nx * 3.4, gBackY - ny * 3.4, gTipX, gTipY, '#CCFBF1', 1.6);
                    });
                    // Crisp bright white inner chevron
                    g.drawLine(backX + nx * wing, backY + ny * wing, tipX, tipY, '#FFFFFF', 2.1 + flash * 0.6);
                    g.drawLine(backX - nx * wing, backY - ny * wing, tipX, tipY, '#FFFFFF', 2.1 + flash * 0.6);
                    cur += spacing;
                }
                distAcc = (distAcc + seg) % spacing;
            }
        }
    }

    private _sampleRainbowHex(t: number): string {
        const stops = ['#7DD3FC', '#A5B4FC', '#F9A8D4', '#FDE047'];
        const u = Math.max(0, Math.min(1, t)) * (stops.length - 1);
        const idx = Math.min(stops.length - 2, Math.floor(u));
        return this._lerpHex(stops[idx], stops[idx + 1], u - idx);
    }

    private _drawTripoBuddyHero(g: Laya.Graphics, alpha: number): void {
        const b = this._model.ball;
        if (!b.alive) return;
        let bx = b.prevX + (b.x - b.prevX) * alpha;
        let by = b.prevY + (b.y - b.prevY) * alpha;
        const speed = Math.hypot(b.vx, b.vy);
        const isAirborne = this._model.simulating || this._model.levelWon;

        // Mid-drag protected start-zone halo pulse when user clamps around Buddy
        if (!isAirborne && this._buddyStartClampFlash > 0.02) {
            VfxDraw.withAlpha(g, this._buddyStartClampFlash * 0.62, () => {
                g.drawCircle(
                    this._model.spec.ballStart.x,
                    this._model.spec.ballStart.y,
                    ORBIT_BALL_RADIUS + 10,
                    undefined,
                    CERAMIC_CORAL,
                    2.0
                );
            });
        }

        // Ecstatic Victory Crown Hops while Buddy orbits the Sunny Goal Planet!
        let victoryHopScaleX = 1;
        let victoryHopScaleY = 1;
        if (this._model.levelWon) {
            const goal = this._model.spec.planets.find((p) => p.isGoal);
            const hopWave = Math.abs(Math.sin(this._time * 14));
            if (goal) {
                const radX = bx - goal.x;
                const radY = by - goal.y;
                const radD = Math.hypot(radX, radY) || 1;
                bx += (radX / radD) * hopWave * 11;
                by += (radY / radD) * hopWave * 11;
            } else {
                by -= hopWave * 10;
            }
            victoryHopScaleX = 1 - hopWave * 0.1 + (1 - hopWave) * 0.08;
            victoryHopScaleY = 1 + hopWave * 0.12 - (1 - hopWave) * 0.08;
        }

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

        // Smoothly RGB-lerped Pastel Rainbow Stardust Ribbon + Slender White Core + 4-Point Stardust Sparkles!
        if (b.trail.length >= 2) {
            for (let i = 1; i < b.trail.length; i++) {
                const p1 = b.trail[i - 1];
                const p2 = b.trail[i];
                if (Math.hypot(p2.x - p1.x, p2.y - p1.y) > 120) continue;
                const ratio = i / b.trail.length;
                const col = this._model.levelWon ? this._lerpHex('#FDE047', '#FFFFFF', ratio * 0.35) : this._sampleRainbowHex(ratio);
                VfxDraw.withAlpha(g, ratio * 0.72, () => {
                    g.drawLine(p1.x, p1.y, p2.x, p2.y, col, 2.6 + ratio * 10.2);
                });
                VfxDraw.withAlpha(g, ratio * 0.76, () => {
                    g.drawLine(p1.x, p1.y, p2.x, p2.y, '#FFFFFF', 1.1 + ratio * 3.1);
                });
                if (i % 5 === 0 && ratio > 0.25) {
                    const tw = 2.8 + ratio * 3.2 + Math.sin(this._time * 12 + i) * 1.1;
                    VfxDraw.withAlpha(g, ratio * 0.85, () => {
                        this._drawStarburst4(g, p2.x, p2.y, tw, tw * 0.32, '#FFFFFF', this._time * 2 + i);
                    });
                }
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

        // Crystal Panic Emotion (cute micro-flinch + sweat-drop pop when flying within cr.radius + 88px of any crystal!)
        let crystalPanic = 0;
        if (this._model.simulating && !this._model.levelWon) {
            for (const cr of this._model.spec.crystals) {
                const cp = getCrystalPos(cr, this._model.simTime);
                const d = Math.hypot(bx - cp.x, by - cp.y);
                const warnR = cr.radius + 88;
                if (d < warnR) {
                    const pNorm = Math.max(0, Math.min(1, 1 - d / warnR));
                    if (pNorm > crystalPanic) crystalPanic = pNorm;
                }
            }
        }
        const panicFlinchX = crystalPanic > 0.05 ? Math.sin(this._time * 58) * 1.9 * crystalPanic : 0;
        const panicFlinchY = crystalPanic > 0.05 ? Math.cos(this._time * 47) * 1.4 * crystalPanic : 0;

        // Preview Excitement Emotion (cheerful rhythmic hop-breath + sparkle when edit preview predicts win!)
        const previewExcited = !isAirborne && !this._launchWindupActive && this._previewData.willWin;
        const excitedHopY = previewExcited ? -Math.abs(Math.sin(this._time * 6.4)) * 5.5 : 0;

        const key = isAirborne
            ? `buddy_jump_${Math.floor(this._time * 10) % 6}`
            : `buddy_idle_${Math.floor(this._time * 5.5) % 4}`;
        const flipX = b.vx < -25;
        const spin = isAirborne && !this._model.levelWon ? Math.sin(b.rot * 0.65) * 0.16 : 0;
        const tilt = this._model.levelWon
            ? Math.sin(this._time * 14) * 0.28
            : isAirborne
              ? Math.max(-0.42, Math.min(0.42, b.vy * 0.00105)) * (flipX ? -1 : 1) + spin
              : previewExcited
                ? Math.sin(this._time * 6.4) * 0.12
                : Math.sin(this._time * 3.5) * 0.06;

        // Expressive elastic squash-and-stretch (110ms launch crouch, bounce-normal aligned impact squash, portal squeeze + flight stretch)
        const springActive =
            this._launchWindupActive ||
            Math.abs(this._buddyScaleX - 1) > 0.015 ||
            Math.abs(this._buddyScaleY - 1) > 0.015;
        let sx = this._buddyScaleX * victoryHopScaleX;
        let sy = this._buddyScaleY * victoryHopScaleY;
        const crouchDropY = this._launchWindupActive
            ? 6.5 * Math.sin(Math.min(1, this._launchWindupTimer / LAUNCH_ANTICIPATION_DUR) * Math.PI * 0.5)
            : 0;
        let flightStretch = 1.0;
        let stretchAngle = 0;
        if (!springActive && !this._model.levelWon) {
            if (isAirborne && speed > 110) {
                flightStretch = 1 + Math.min(0.22, ((speed - 110) / 820) * 0.22);
                stretchAngle = Math.atan2(b.vy, b.vx);
            } else if (!isAirborne) {
                const breathFreq = previewExcited ? 6.4 : 3.5;
                const breathAmp = previewExcited ? 0.055 : 0.025;
                const idleBreath = 1 + Math.sin(this._time * breathFreq) * breathAmp;
                sx = idleBreath;
                sy = 1 / idleBreath;
            }
        }
        if (crystalPanic > 0.1 && !springActive) {
            sx *= 1 - crystalPanic * 0.06;
            sy *= 1 + crystalPanic * 0.06;
        }

        const drawX = bx + panicFlinchX;
        const drawY = by + crouchDropY + excitedHopY + panicFlinchY;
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
            if (Math.abs(tilt) > 0.001) m.rotate(tilt);
            // Align impact squash rotation cleanly to bounceNormal (or local axis when angle == 0)!
            if (Math.abs(sx - 1) > 0.004 || Math.abs(sy - 1) > 0.004) {
                const sqA = springActive ? this._buddySquashAngle : 0;
                if (Math.abs(sqA) > 0.001) m.rotate(-sqA);
                m.scale(sx, sy);
                if (Math.abs(sqA) > 0.001) m.rotate(sqA);
            }
            if (Math.abs(flightStretch - 1) > 0.004) {
                m.rotate(-stretchAngle);
                m.scale(flightStretch, 1 / flightStretch);
                m.rotate(stretchAngle);
            }
            m.translate(drawX, drawY - 6);
            g.drawTexture(tex, 0, 0, w, h, m, 1, null, null);
        } else {
            g.drawCircle(drawX, drawY, ORBIT_BALL_RADIUS, '#78B7FF', CERAMIC_INK, 2.2);
        }

        // Cute Anime Sweat-Drop Pop during Crystal Panic!
        if (crystalPanic > 0.08) {
            const side = flipX ? -1 : 1;
            const dropBob = Math.sin(this._time * 16) * 2.4;
            const dpx = drawX + side * 22;
            const dpy = drawY - 22 + dropBob;
            const ds = 0.8 + crystalPanic * 0.35;
            VfxDraw.withAlpha(g, Math.min(1, 0.55 + crystalPanic * 0.45), () => {
                const pts = [
                    dpx, dpy - 7.5 * ds,
                    dpx + 4.8 * ds, dpy + 1.5 * ds,
                    dpx + 3.2 * ds, dpy + 5.6 * ds,
                    dpx, dpy + 6.8 * ds,
                    dpx - 3.2 * ds, dpy + 5.6 * ds,
                    dpx - 4.8 * ds, dpy + 1.5 * ds,
                ];
                g.drawPoly(0, 0, pts, '#7DD3FC', CERAMIC_INK, 1.3);
                g.drawCircle(dpx - 1.2 * ds, dpy + 1.5 * ds, 1.3 * ds, '#FFFFFF');
            });
        }

        // Cheerful Golden Excitement Sparkle when Edit Preview predicts a Win!
        if (previewExcited) {
            const spkPhase = (this._time * 2.2) % 1;
            const spkSize = 5.5 + Math.sin(spkPhase * Math.PI) * 3.8;
            VfxDraw.withAlpha(g, 0.72 + Math.sin(this._time * 6.4) * 0.25, () => {
                this._drawStarburst4(g, drawX + 24, drawY - 24 - Math.sin(this._time * 6.4) * 3, spkSize, spkSize * 0.3, '#FDE047', this._time * 1.6);
                this._drawStarburst4(g, drawX - 22, drawY - 18, spkSize * 0.62, spkSize * 0.2, '#FFFFFF', -this._time * 2.0);
            });
        }
    }

    /** Minimalist diegetic canvas cursor: brush-distinct micro-motif + tiny ink micro-bar (dashed coral reticle for Eraser/Right-Erase!). */
    private _drawCanvasCursor(g: Laya.Graphics): void {
        const px = this._pointer.x;
        const py = this._pointer.y;
        const inkRatio = this._model.getRemainingInk() / Math.max(1, this._model.spec.inkBudget);

        if (this._model.tool === 'erase' || this._rightErasing) {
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
        const kind = this._model.inkKind;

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

        // Brush-distinct micro-motif right on the cursor nib!
        const nibR = this._activeStroke ? 6.0 : 5.0;
        if (kind === 'bounce') {
            // Pink Bounce: glossy pink nib flanked by twin bobbing lemon-cream jelly pips!
            const bob = Math.sin(this._time * 5.2) * 1.4;
            g.drawCircle(px, py, nibR, col, CERAMIC_INK, 1.6);
            g.drawCircle(px - 1.3, py - 1.3, 1.5, CERAMIC_WHITE);
            g.drawCircle(px - 8.5, py - 3.5 + bob, 2.3, '#FEF08A', CERAMIC_INK, 1.0);
            g.drawCircle(px + 8.5, py - 3.5 - bob, 2.3, '#FEF08A', CERAMIC_INK, 1.0);
        } else if (kind === 'boost') {
            // Mint Boost: sleek mint nib + crisp forward speed chevron motif!
            g.drawCircle(px, py, nibR, col, CERAMIC_INK, 1.6);
            g.drawCircle(px - 1.2, py - 1.2, 1.4, '#CCFBF1');
            if (!this._activeStroke) {
                const cx = px + 10.5 + Math.sin(this._time * 6) * 1.2;
                g.drawLines(0, 0, [cx - 3.2, py - 3.8, cx + 1.8, py, cx - 3.2, py + 3.8], CERAMIC_INK, 3.0);
                g.drawLines(0, 0, [cx - 3.2, py - 3.8, cx + 1.8, py, cx - 3.2, py + 3.8], '#5EEAD4', 1.7);
            }
        } else {
            // Indigo Bridge: glossy ceramic enamel dot with inner lavender sheen ring!
            g.drawCircle(px, py, nibR + 0.5, col, CERAMIC_INK, 1.6);
            g.drawCircle(px, py, nibR * 0.56, undefined, '#E0E7FF', 1.0);
            g.drawCircle(px - 1.4, py - 1.4, 1.5, CERAMIC_WHITE);
        }

        // Tiny slim horizontal ink micro-bar right beneath nib ONLY while actively drawing (clean idle nib!)
        if (this._activeStroke !== null) {
            const barW = 22;
            const barH = 3.5;
            const bx = px - barW * 0.5;
            const by = py + 11;
            VfxDraw.withAlpha(g, 0.85, () => {
                g.drawPath(bx, by, roundRectPath(barW, barH, 1.8), { fillStyle: '#EDE9FE' }, { strokeStyle: CERAMIC_BORDER, lineWidth: 0.8 });
                const fw = Math.max(2, barW * Math.max(0, Math.min(1, inkRatio)));
                g.drawPath(bx, by, roundRectPath(fw, barH, 1.8), { fillStyle: inkRatio < 0.18 ? CERAMIC_CORAL : col });
            });
        }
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

        // Delicate golden PAR tick mark + mini crown pip!
        if (parRatio > 0.05 && parRatio < 0.95) {
            const px = x + w * parRatio;
            const atPar = val >= parRatio;
            const tickCol = atPar ? '#D97706' : CERAMIC_BORDER;
            g.drawLine(px, y - 2, px, y + h + 2, tickCol, 1.8);
            // Crisp mini crown pip perched neatly on top of the PAR notch
            const cy = y - 5.5;
            const cw = 4.6;
            const ch = 3.2;
            const crownPts = [
                px - cw, cy + ch,
                px - cw * 1.08, cy - ch * 0.65,
                px - cw * 0.4, cy + ch * 0.15,
                px, cy - ch * 1.15,
                px + cw * 0.4, cy + ch * 0.15,
                px + cw * 1.08, cy - ch * 0.65,
                px + cw, cy + ch,
            ];
            VfxDraw.withAlpha(g, atPar ? 0.98 : 0.42, () => {
                g.drawPoly(0, 0, crownPts, atPar ? '#FACC15' : '#CBD5E1', atPar ? '#B45309' : CERAMIC_MUTED, 0.9);
            });
        }
    }

    /** Crisp vector Sun Emblem replacing raw Unicode '☀' across Daily HUD, Menu & Result modals! */
    private _drawSunEmblem(g: Laya.Graphics, cx: number, cy: number, r: number, done = false): void {
        const rayCol = done ? '#10B981' : '#F59E0B';
        const coreCol = done ? '#A7F3D0' : '#FDE047';
        const rimCol = done ? '#047857' : '#B45309';
        const rot = this._time * 0.35;
        for (let i = 0; i < 8; i++) {
            const a = rot + (i * Math.PI) / 4;
            g.drawLine(
                cx + Math.cos(a) * r * 0.78,
                cy + Math.sin(a) * r * 0.78,
                cx + Math.cos(a) * r * 1.18,
                cy + Math.sin(a) * r * 1.18,
                rayCol,
                Math.max(1.6, r * 0.22)
            );
        }
        g.drawCircle(cx, cy, r * 0.58, coreCol, rimCol, Math.max(1.2, r * 0.16));
        g.drawCircle(cx - r * 0.16, cy - r * 0.16, Math.max(1.0, r * 0.18), '#FFFFFF');
    }

    private _drawActiveBrushIcon(g: Laya.Graphics, cx: number, cy: number, r: number): void {
        if (this._model.inkKind === 'bounce') UiIcons.drawBounceBrush(g, cx, cy, r, INK_COLORS.bounce);
        else if (this._model.inkKind === 'boost') UiIcons.drawBoostBrush(g, cx, cy, r, INK_COLORS.boost);
        else UiIcons.drawBridgeBrush(g, cx, cy, r, INK_COLORS.normal);
    }

    private _getStageLabel(): string {
        if (this._model.playMode === 'endless') return `∞${this._model.endlessStage}`;
        if (this._model.playMode === 'daily') return '每日';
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
        // Unified PAR Crown slot across Campaign, Endless & Daily!
        if (this._isStageParEarned()) {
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
        if (this._model.playMode === 'daily') {
            const dailyDoneNow = this._model.isDailyCompleted(this._model.dailyDateKey || getTodayDailySeed().dateKey);
            this._drawSunEmblem(g, TOP_LEFT_X + 83, TOP_CY, 7.6, dailyDoneNow);
            VfxDraw.drawText(
                g,
                '每日',
                TOP_LEFT_X + 111,
                TOP_CY - 8,
                'bold 14px PingFang SC',
                dailyDoneNow ? '#059669' : '#B45309',
                'transparent',
                0
            );
        } else {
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
        }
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

        // ===== 1b. Clean Compact Tier / Daily Difficulty Badge (Endless & Daily Modes!) =====
        const tierBadgeW = this._getTierBadgeWidth();
        if (tierBadgeW > 0 && this._activeDiff) {
            const accent = this._activeDiff.color;
            const isDaily = this._model.playMode === 'daily';
            this._drawCeramicCapsule(g, TIER_BADGE_X, TIER_BADGE_Y, tierBadgeW, TIER_BADGE_H, {
                fill: isDaily ? '#FFFBEB' : this._activeDiff.isMasterTrial ? '#FEFCE8' : CERAMIC_WHITE,
                alpha: 0.9,
                border: accent,
                borderW: 1.5,
                shadowY: 2.5,
            });
            const badgeText = isDaily
                ? `${this._activeDailyInfo?.weekdayLabel ?? '每日'}·T${this._activeDiff.tier}`
                : this._activeDiff.isMasterTrial
                  ? `T${this._activeDiff.tier}★`
                  : `T${this._activeDiff.tier}`;
            VfxDraw.drawText(
                g,
                badgeText,
                TIER_BADGE_X + tierBadgeW * 0.5,
                TIER_BADGE_Y + 8,
                'bold 12px PingFang SC',
                accent,
                'transparent',
                0
            );
        }

        // ===== 2. Top-Center: Slender Frosted-White Watercolor Ink Capsule (with gentle empty-ink wiggle!) =====
        const inkWiggleX = this._inkPillWiggle > 0 ? Math.sin(this._inkPillWiggle * 36) * 4.5 * this._inkPillWiggle : 0;
        const inkX = INK_PILL_X + inkWiggleX;
        this._drawCeramicCapsule(g, inkX, INK_PILL_Y, INK_PILL_W, INK_PILL_H, {
            border: this._inkPillWiggle > 0.1 || inkRatio < 0.18 ? CERAMIC_CORAL : CERAMIC_BORDER,
        });
        this._drawActiveBrushIcon(g, inkX + 24, TOP_CY, 11);
        this._drawWatercolorInkBar(
            g,
            inkX + 44,
            TOP_CY - 6,
            144,
            12,
            inkRatio,
            this._inkTrail,
            brushColor,
            parRatio,
            lowInkPulse
        );
        // Semantic Ink % Color: Gold >= parRatio, Calm Indigo 0.18..parRatio, Coral ONLY below 0.18 low-ink warning!
        const inkPctColor = inkRatio >= parRatio ? '#D97706' : inkRatio >= 0.18 ? CERAMIC_INK : CERAMIC_CORAL;
        VfxDraw.drawText(
            g,
            `${Math.round(inkRatio * 100)}%`,
            inkX + 216,
            TOP_CY - 7,
            'bold 13px PingFang SC',
            inkPctColor,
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
                disabled: !(hasStrokes || this._model.simulating || this._model.ghostTrail.length > 0 || this._model.canRedo()),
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
        // Clean mini Space keycap perched neatly along Play/Stop button lower rim
        this._drawCeramicKeycap(g, playBtn.cx, playBtn.cy + PLAY_BTN_R * playBtn.scale - 1, 'Space');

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
        this._drawSunEmblem(g, dailyBtn.cx + 16, dailyBtn.cy, 9.2 * dailyBtn.scale, dailyDone);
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
                UiIcons.drawPortalIcon(g, mx, my, 9, '#14B8A6');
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
        const isDaily = this._model.playMode === 'daily';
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

            // Clean Inline Stat Row directly on card (stage + active brush PNG + ink% + PAR Crown / dimmed target%)
            const inkPct = Math.round((this._model.getRemainingInk() / Math.max(1, this._model.spec.inkBudget)) * 100);
            const parTargetPct = Math.round(this._model.getParInkRatio() * 100);
            const parWon = this._model.isParInkEarned();
            const rowY = 348;
            if (isDaily) {
                this._drawSunEmblem(g, W * 0.5 - 102, rowY, 9.0, true);
                VfxDraw.drawText(g, '每日', W * 0.5 - 70, rowY - 10, 'bold 18px PingFang SC', '#059669', 'transparent', 0);
            } else {
                VfxDraw.drawText(
                    g,
                    stageLabel,
                    W * 0.5 - 92,
                    rowY - 10,
                    'bold 20px PingFang SC',
                    this._model.playMode === 'endless' ? '#6D28D9' : CERAMIC_INK,
                    'transparent',
                    0
                );
            }
            this._drawActiveBrushIcon(g, W * 0.5 - 24, rowY, 12);
            VfxDraw.drawText(
                g,
                `${inkPct}%`,
                W * 0.5 + 18,
                rowY - 10,
                'bold 19px PingFang SC',
                parWon ? '#D97706' : CERAMIC_INK,
                'transparent',
                0
            );
            if (parWon) {
                UiIcons.drawCrown(g, W * 0.5 + 84, rowY, 13, '#F59E0B', CERAMIC_INK);
            } else {
                // Dimmed PAR crown + crisp target % hint when PAR mastery was missed!
                if (!UiIcons.drawIcon(g, 'crown', W * 0.5 + 74, rowY - 2, 12 * 2.2, 0.28, 0, '#64748B')) {
                    VfxDraw.withAlpha(g, 0.28, () => {
                        UiIcons.drawCrown(g, W * 0.5 + 74, rowY - 2, 11, '#94A3B8', CERAMIC_INK);
                    });
                }
                VfxDraw.drawText(
                    g,
                    `≥${parTargetPct}%`,
                    W * 0.5 + 109,
                    rowY - 6,
                    'bold 11px PingFang SC',
                    CERAMIC_MUTED,
                    'transparent',
                    0
                );
            }
        } else {
            // Crisp Buddy Avatar Circle (zero glow halo!) + Short Stage Tag
            g.drawCircle(W * 0.5, 266, 44, '#FFF1F2', '#FDA4AF', 1.6);
            VfxDraw.drawSpriteFit(g, this._atlas, 'buddy_jump_0', W * 0.5, 266, 78, 78, 0.32);
            if (isDaily) {
                this._drawSunEmblem(g, W * 0.5 - 26, 348, 8.8, false);
                VfxDraw.drawText(g, '每日', W * 0.5 + 12, 338, 'bold 20px PingFang SC', CERAMIC_CORAL, 'transparent', 0);
            } else {
                VfxDraw.drawText(g, stageLabel, W * 0.5, 338, 'bold 21px PingFang SC', CERAMIC_CORAL, 'transparent', 0);
            }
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
