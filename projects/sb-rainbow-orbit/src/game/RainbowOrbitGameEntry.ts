import { BaseGameEntry } from '../framework/core/BaseGameEntry';
import { IPlatformAdapter } from '../framework/interfaces/IPlatformAdapter';
import { StageViewport } from '../framework/mvp/StageViewport';
import {
    easeOutBack,
    hexPoly,
    roundRectPath,
    UiFeedbackState,
    UiIcons,
    UiKit,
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
    ORBIT_PAR_INK_RATIO,
    PlatformBlock,
    PreviewData,
    RainbowOrbitAudio,
    RainbowOrbitModel,
    SwitchGate,
    Vec2,
    WindZone,
    WormholePair,
} from './RainbowOrbitModel';
import { generateSolvedOrbitLevel, getTodayDailySeed, OrbitDifficultyProfile } from './OrbitLevelGenerator';

const W = StageViewport.WIDTH;
const H = StageViewport.HEIGHT;

interface PastelSpark {
    active: boolean;
    x: number;
    y: number;
    vx: number;
    vy: number;
    color: string;
    size: number;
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

const DOCK_BTN_W = 72;
const DOCK_BTN_H = 66;
const DOCK_GAP = 12;
const DOCK_X0 = 230;
const DOCK_Y = H - 84;
const PLAY_BTN_X = W - 196;
const PLAY_BTN_Y = H - 56;
const HINT_BTN_X = PLAY_BTN_X - 84;
const HINT_BTN_Y = PLAY_BTN_Y + 6;
const GRID_BTN_X = W - 108;
const GRID_BTN_Y = 40;
const SOUND_BTN_X = W - 46;
const SOUND_BTN_Y = 40;

// Celestial Storybook Glass & Warm Gold-Indigo unified chrome tokens (game-ui-craft Motif A/D)
const CEL_INK = '#2E265B';
const CEL_GOLD = '#D4AF6A';

/**
 * Commercial-Grade Celestial Storybook 2D Physics Puzzle 《彩虹引力画线》:
 * - Silky 40-strip aurora cosmos sky, parallax clouds, glowing gravity rings, swirling wormholes, wind gusts & diamond switch gates
 * - Chaikin-smoothed tactile material inks, 72-step live trajectory prediction with bounce diamonds & star-hit glow, silky rainbow ribbon
 * - Unified Celestial Glass & Warm Gold-Indigo commercial UI (liquid ink vial w/ PAR crown notch, Star-Chart Atlas & 3-Star Fanfare)
 */
export class RainbowOrbitGameEntry extends BaseGameEntry {
    private _vp!: StageViewport;
    private _layer!: Laya.Sprite;
    private readonly _atlas = new TextureAtlasManager();
    private readonly _model = new RainbowOrbitModel();
    private readonly _sfx = new RainbowOrbitAudio();
    private readonly _ui = new UiFeedbackState();
    private readonly _uiSfx = new UiMicroAudio();

    private _time = 0;
    private _accum = 0;
    private _activeStroke: InkStroke | null = null;
    private _erasing = false;
    private _levelMenuOpen = false;
    private _shake = 0;
    private _bounceSquash = 1;
    private _inkTrail = 1.0;
    private _starPopAnim = [0, 0, 0];
    private _menuAnim = 0;
    private _resultAnim = 0;
    private _resultStarChimed = 0;
    private _wasShowingResult = false;
    private _previewData: PreviewData = { points: [], bouncePoints: [], starHits: [], willWin: false, willCrash: false };
    private _previewDirty = true;
    private _activeDiff: OrbitDifficultyProfile | null = null;
    private readonly _sparks: PastelSpark[] = [];
    private _sparkCursor = 0;
    private readonly _burstRings: BurstRing[] = [];
    private _ringCursor = 0;
    private _keyDownHandler!: (e: KeyboardEvent) => void;

    constructor(root: Laya.Sprite, platform: IPlatformAdapter) {
        super(root, platform);
    }

    protected override onInit(): void {
        this._vp = new StageViewport(this.root, '#A5F3FC');
        this._layer = new Laya.Sprite();
        this._layer.size(W, H);
        this._layer.scrollRect = new Laya.Rectangle(0, 0, W, H);
        this._vp.content.addChild(this._layer);

        for (let i = 0; i < 140; i++) {
            this._sparks.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, color: '#FEF08A', size: 6, life: 0, maxLife: 0.45 });
        }
        for (let i = 0; i < 14; i++) {
            this._burstRings.push({ active: false, x: 0, y: 0, r: 8, maxR: 72, color: '#FDE047', life: 0, maxLife: 0.36 });
        }

        this._model.loadLevel(0);
        this._previewDirty = true;
        void this._atlas.preload(RAINBOW_MANIFEST);
        this._applyUrlShowcaseIfRequested();

        Laya.stage.on(Laya.Event.MOUSE_DOWN, this, this._onDown);
        Laya.stage.on(Laya.Event.MOUSE_MOVE, this, this._onMove);
        Laya.stage.on(Laya.Event.MOUSE_UP, this, this._onUp);
        Laya.stage.on(Laya.Event.MOUSE_OUT, this, this._onUp);

        this._keyDownHandler = (e: KeyboardEvent) => {
            if (e.code === 'Space') {
                e.preventDefault();
                this._unlockAudio();
                if (this._model.levelWon && this._model.victoryTimer <= 0) {
                    this._uiSfx.playClickPop(1.2);
                    this._advanceNextStageAction();
                } else if (!this._model.levelWon) {
                    this._togglePlayAction();
                }
            }
            if (e.code === 'Digit1') this._selectBrush('normal', 0, 1.0);
            if (e.code === 'Digit2') this._selectBrush('bounce', 1, 1.15);
            if (e.code === 'Digit3') this._selectBrush('boost', 2, 1.3);
            if (e.code === 'KeyE') this._selectEraseAction();
            if (e.code === 'KeyZ') this._undoAction();
            if (e.code === 'KeyR') this._resetAction();
            if (e.code === 'KeyH') this._toggleHintAction();
            if (e.code === 'Escape' && this._levelMenuOpen) {
                this._levelMenuOpen = false;
                this._uiSfx.playClickPop(0.85);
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
        Laya.stage.off(Laya.Event.MOUSE_OUT, this, this._onUp);
        if (typeof window !== 'undefined') window.removeEventListener('keydown', this._keyDownHandler);
        if (typeof document !== 'undefined' && document.body) document.body.style.cursor = 'default';
        this._vp?.dispose();
    }

    private _unlockAudio(): void {
        this._sfx.unlock();
        this._uiSfx.unlock();
    }

    private _loadLevelClean(idx: number, keepStrokes = false): void {
        this._activeDiff = null;
        this._model.loadLevel(idx, keepStrokes);
        this._resetUiAnimState();
    }

    private _loadEndlessClean(stageNum: number): void {
        const safeStage = Math.max(1, Math.floor(stageNum));
        const seed = Math.imul(safeStage, 2654435761) >>> 0;
        const gen = generateSolvedOrbitLevel(seed, safeStage);
        this._activeDiff = gen.difficulty;
        this._model.loadCustomSpec(gen.spec, gen.solution, 'endless', safeStage);
        this._resetUiAnimState();
    }

    private _loadDailyClean(): void {
        const { dateKey, seed } = getTodayDailySeed();
        const gen = generateSolvedOrbitLevel(seed, 99, undefined, 11);
        this._activeDiff = gen.difficulty;
        const dailySpec = { ...gen.spec, name: `每日神图 · ${dateKey}` };
        this._model.loadCustomSpec(dailySpec, gen.solution, 'daily', 1, dateKey);
        this._resetUiAnimState();
    }

    private _resetCurrentSpecClean(): void {
        if (this._model.playMode === 'campaign') {
            this._loadLevelClean(this._model.levelIndex, false);
            return;
        }
        this._model.strokes = [];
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
        this._ui.triggerPop('hint_btn', HINT_BTN_X, HINT_BTN_Y, revealed ? '#FDE047' : '#C4B5FD', 42);
        this._sfx.playChime(revealed ? 780 : 420, 0.1, 0.1);
    }

    private _resetUiAnimState(): void {
        this._inkTrail = this._model.getRemainingInk() / Math.max(1, this._model.spec.inkBudget);
        this._starPopAnim = [0, 0, 0];
        this._previewDirty = true;
        this._wasShowingResult = false;
        this._resultAnim = 0;
        this._resultStarChimed = 0;
    }

    private _selectBrush(kind: InkKind, slotIdx: number, pitch: number): void {
        if (this._model.simulating) this._model.resetBall(true);
        this._model.setBrush(kind);
        const cx = DOCK_X0 + slotIdx * (DOCK_BTN_W + DOCK_GAP) + DOCK_BTN_W * 0.5;
        this._ui.triggerPop(`tool_${slotIdx}`, cx, DOCK_Y + DOCK_BTN_H * 0.5, INK_COLORS[kind], 44);
        this._uiSfx.playClickPop(pitch);
    }

    private _selectEraseAction(): void {
        if (this._model.simulating) this._model.resetBall(true);
        this._model.tool = 'erase';
        const cx = DOCK_X0 + 3 * (DOCK_BTN_W + DOCK_GAP) + DOCK_BTN_W * 0.5;
        this._ui.triggerPop('tool_3', cx, DOCK_Y + DOCK_BTN_H * 0.5, '#FB7185', 44);
        this._uiSfx.playClickPop(0.92);
    }

    private _undoAction(): void {
        if (this._model.simulating) this._model.resetBall(true);
        const cx = DOCK_X0 + 4 * (DOCK_BTN_W + DOCK_GAP) + DOCK_BTN_W * 0.5;
        if (this._model.undoStroke()) {
            this._previewDirty = true;
            this._ui.triggerPop('tool_4', cx, DOCK_Y + DOCK_BTN_H * 0.5, '#38BDF8', 42);
            this._uiSfx.playClickPop(0.88);
        } else {
            this._ui.triggerReject('tool_4');
            this._uiSfx.playReject();
        }
    }

    private _resetAction(): void {
        const cx = DOCK_X0 + 5 * (DOCK_BTN_W + DOCK_GAP) + DOCK_BTN_W * 0.5;
        if (this._model.strokes.length > 0 || this._model.simulating || this._model.ghostTrail.length > 0) {
            this._resetCurrentSpecClean();
            this._ui.triggerPop('tool_5', cx, DOCK_Y + DOCK_BTN_H * 0.5, '#F59E0B', 46);
            this._uiSfx.playClickPop(0.8);
        } else {
            this._ui.triggerReject('tool_5');
            this._uiSfx.playReject();
        }
    }

    private _togglePlayAction(): void {
        const playing = this._model.togglePlay();
        this._starPopAnim = [0, 0, 0];
        this._ui.triggerPop('play_btn', PLAY_BTN_X, PLAY_BTN_Y, playing ? '#F9A8D4' : '#FDA4AF', 68);
        this._sfx.playChime(playing ? 620 : 340, 0.14, 0.14);
    }

    private _refreshPreviewIfNeeded(): void {
        if (!this._previewDirty) return;
        this._previewDirty = false;
        this._previewData = this._model.computePreviewData(180);
    }

    private _isShowingResult(): boolean {
        return (this._model.levelWon && this._model.victoryTimer <= 0) || this._model.levelFailed;
    }

    private _hitTestUi(px: number, py: number): string | null {
        if (this._levelMenuOpen) {
            if (Math.hypot(px - (W * 0.5 + 422), py - 156) <= 24) return 'menu_close';
            if (VfxDraw.hitRect(px, py, W * 0.5 - 428, 136, 232, 46)) return 'menu_endless';
            if (VfxDraw.hitRect(px, py, W * 0.5 + 156, 136, 224, 46)) return 'menu_daily';
            for (let i = 0; i < ORBIT_LEVELS.length; i++) {
                const col = i % 5;
                const row = Math.floor(i / 5);
                const bx = W * 0.5 - 418 + col * 170;
                const by = 226 + row * 144;
                if (VfxDraw.hitRect(px, py, bx, by, 156, 122)) return `lv_${i}`;
            }
            return null;
        }

        if (this._isShowingResult()) {
            if (VfxDraw.hitRect(px, py, W * 0.5 - 154, 434, 174, 70)) return 'res_primary';
            if (Math.hypot(px - (W * 0.5 + 66), py - 469) <= 34) return 'res_secondary';
            if (Math.hypot(px - (W * 0.5 + 144), py - 469) <= 34) return 'res_grid';
            return null;
        }

        if (this._model.levelWon) return null;

        if (Math.hypot(px - GRID_BTN_X, py - GRID_BTN_Y) <= 24) return 'grid_btn';
        if (Math.hypot(px - SOUND_BTN_X, py - SOUND_BTN_Y) <= 24) return 'sound_btn';
        if (Math.hypot(px - PLAY_BTN_X, py - PLAY_BTN_Y) <= 48) return 'play_btn';
        if (this._model.solutionHint !== null && Math.hypot(px - HINT_BTN_X, py - HINT_BTN_Y) <= 26) return 'hint_btn';

        for (let i = 0; i < 6; i++) {
            const bx = DOCK_X0 + i * (DOCK_BTN_W + DOCK_GAP);
            if (VfxDraw.hitRect(px, py, bx, DOCK_Y, DOCK_BTN_W, DOCK_BTN_H)) return `tool_${i}`;
        }
        return null;
    }

    private _onDown(): void {
        this._unlockAudio();
        const pt = this._vp.getPointerVirtual();
        const hit = this._hitTestUi(pt.x, pt.y);
        this._ui.setPressed(hit);

        if (this._levelMenuOpen) {
            if (hit === 'menu_endless') {
                this._ui.triggerPop('menu_endless', pt.x, pt.y, '#A78BFA', 54);
                this._uiSfx.playClickPop(1.25);
                this._loadEndlessClean(Math.max(1, this._model.bestEndlessStage + 1));
                this._levelMenuOpen = false;
                return;
            }
            if (hit === 'menu_daily') {
                this._ui.triggerPop('menu_daily', pt.x, pt.y, '#FDE047', 54);
                this._uiSfx.playClickPop(1.22);
                this._loadDailyClean();
                this._levelMenuOpen = false;
                return;
            }
            if (hit && hit.startsWith('lv_')) {
                const idx = parseInt(hit.slice(3), 10);
                this._ui.triggerPop(hit, pt.x, pt.y, '#FDE047', 52);
                this._uiSfx.playClickPop(1.15);
                this._loadLevelClean(idx, false);
                this._levelMenuOpen = false;
                return;
            }
            if (hit === 'menu_close' || !VfxDraw.hitRect(pt.x, pt.y, W * 0.5 - 455, 118, 910, 434)) {
                this._uiSfx.playClickPop(0.85);
                this._levelMenuOpen = false;
            }
            return;
        }

        if (this._isShowingResult()) {
            if (hit === 'res_primary') {
                this._ui.triggerPop('res_primary', pt.x, pt.y, '#86EFAC', 56);
                this._uiSfx.playClickPop(1.2);
                if (this._model.levelWon) {
                    this._advanceNextStageAction();
                } else {
                    this._model.resetBall(true);
                    this._previewDirty = true;
                    this._wasShowingResult = false;
                }
                return;
            }
            if (hit === 'res_secondary') {
                this._ui.triggerPop('res_secondary', pt.x, pt.y, '#FDE047', 46);
                this._uiSfx.playClickPop(0.9);
                this._resetCurrentSpecClean();
                return;
            }
            if (hit === 'res_grid') {
                this._ui.triggerPop('res_grid', pt.x, pt.y, '#38BDF8', 46);
                this._uiSfx.playClickPop(1.0);
                this._levelMenuOpen = true;
                this._menuAnim = 0;
                return;
            }
            return;
        }

        if (this._model.levelWon) return;

        if (hit === 'grid_btn') {
            this._ui.triggerPop('grid_btn', GRID_BTN_X, GRID_BTN_Y, '#FDE047', 38);
            this._uiSfx.playClickPop(1.05);
            this._levelMenuOpen = true;
            this._menuAnim = 0;
            return;
        }
        if (hit === 'sound_btn') {
            this._sfx.muted = !this._sfx.muted;
            this._uiSfx.muted = this._sfx.muted;
            this._ui.triggerPop('sound_btn', SOUND_BTN_X, SOUND_BTN_Y, '#38BDF8', 38);
            if (!this._sfx.muted) this._uiSfx.playClickPop(1.15);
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

        if (this._model.simulating) return;
        if (this._model.tool === 'draw') {
            this._activeStroke = this._model.startStroke(pt.x, pt.y);
            if (this._activeStroke) {
                this._sfx.playChime(660, 0.05, 0.06);
                this._ui.spawnRipple(pt.x, pt.y, this._activeStroke.color, 26);
            } else {
                this._uiSfx.playReject();
            }
        } else {
            this._erasing = true;
            if (this._model.eraseNear(pt.x, pt.y)) {
                this._previewDirty = true;
                this._sfx.playChime(300, 0.06, 0.08);
            }
        }
    }

    private _onMove(): void {
        const pt = this._vp.getPointerVirtual();
        if (!this._activeStroke && !this._erasing) {
            const hit = this._hitTestUi(pt.x, pt.y);
            if (this._ui.setHover(hit)) {
                this._uiSfx.playHoverTick();
            }
        }
        if (this._model.simulating) return;
        if (this._activeStroke) {
            if (this._model.extendStroke(this._activeStroke, pt.x, pt.y)) {
                this._previewDirty = true;
                this._sfx.playStrokeNote(this._activeStroke.kind, this._activeStroke.points.length);
                this._spawnSparks(pt.x, pt.y, this._activeStroke.color, 2);
            }
        } else if (this._erasing) {
            if (this._model.eraseNear(pt.x, pt.y)) {
                this._previewDirty = true;
                this._spawnSparks(pt.x, pt.y, '#FDA4AF', 6);
            }
        }
    }

    private _onUp(): void {
        this._ui.setPressed(null);
        if (this._activeStroke) {
            if (this._activeStroke.points.length < 2) {
                this._model.strokes.pop();
            } else {
                this._model.smoothStroke(this._activeStroke);
            }
        }
        this._activeStroke = null;
        this._erasing = false;
        this._previewDirty = true;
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
        this._bounceSquash += (1 - this._bounceSquash) * Math.min(1, dt * 11);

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
        if (showingRes && !this._wasShowingResult) {
            this._wasShowingResult = true;
            this._resultAnim = 0;
            this._resultStarChimed = 0;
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
                        this._spawnSparks(W * 0.5 + (i - 1) * 74, 248 - (i === 1 ? 14 : 0), '#FDE047', 12);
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

        for (const p of this._sparks) {
            if (!p.active) continue;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.life -= dt;
            if (p.life <= 0) p.active = false;
        }
        for (const r of this._burstRings) {
            if (!r.active) continue;
            r.life -= dt;
            if (r.life <= 0) r.active = false;
            else r.r = 10 + (r.maxR - 10) * (1 - r.life / r.maxLife);
        }

        if (this._model.levelWon && this._model.victoryTimer > 0) {
            this._model.stepVictoryOrbit(dt);
            if (Math.random() < 0.72) {
                const cols = ['#FDE047', '#F9A8D4', '#67E8F9', '#86EFAC'];
                this._spawnSparks(this._model.ball.x, this._model.ball.y, cols[Math.floor(Math.random() * cols.length)], 3);
            }
            return;
        }

        if (this._model.simulating && !this._model.levelWon && !this._model.levelFailed) {
            const starsBefore = this._model.getCollectedStarCount();
            const ev = this._model.stepPhysics(dt);
            if (ev.bounceStrong) {
                this._bounceSquash = 1.42;
                this._sfx.playBoing();
                this._spawnSparks(this._model.ball.x, this._model.ball.y, '#F472B6', 14);
                this._spawnBurstRing(this._model.ball.x, this._model.ball.y, '#F472B6', 76);
            } else if (ev.bounced) {
                this._bounceSquash = 1.24;
                this._sfx.playChime(440 + Math.random() * 90, 0.09, 0.11);
                this._spawnSparks(this._model.ball.x, this._model.ball.y, '#FFFFFF', 7);
            }
            if (ev.boosted) {
                this._sfx.playBoostZip();
                this._spawnSparks(this._model.ball.x, this._model.ball.y, '#5EEAD4', 3);
            }
            if (ev.inWind) {
                this._sfx.playWindWhoosh();
                if (Math.random() < 0.35) this._spawnSparks(this._model.ball.x, this._model.ball.y, '#BAE6FD', 2);
            }
            if (ev.switchTriggered) {
                this._shake = 6;
                this._sfx.playSwitchUnlock();
                if (ev.switchPos) {
                    this._spawnSparks(ev.switchPos.x, ev.switchPos.y, '#FDE047', 24);
                    this._spawnBurstRing(ev.switchPos.x, ev.switchPos.y, '#4ADE80', 98);
                }
            }
            if (ev.warped) {
                this._bounceSquash = 1.38;
                this._shake = 5;
                this._sfx.playWarp();
                const col = ev.warpColor ?? '#C084FC';
                if (ev.warpFrom) {
                    this._spawnSparks(ev.warpFrom.x, ev.warpFrom.y, col, 18);
                    this._spawnBurstRing(ev.warpFrom.x, ev.warpFrom.y, col, 84);
                }
                if (ev.warpTo) {
                    this._spawnSparks(ev.warpTo.x, ev.warpTo.y, '#FFFFFF', 18);
                    this._spawnBurstRing(ev.warpTo.x, ev.warpTo.y, '#FFFFFF', 84);
                }
            }
            if (ev.starPicked) {
                const idx = Math.min(2, starsBefore);
                this._starPopAnim[idx] = 1.0;
                this._sfx.playStarPickup(this._model.getCollectedStarCount());
                this._spawnSparks(this._model.ball.x, this._model.ball.y, '#FACC15', 18);
                this._spawnBurstRing(this._model.ball.x, this._model.ball.y, '#FDE047', 74);
            }
            if (ev.won) {
                this._sfx.playVictory();
                this._shake = 7;
                this._spawnSparks(this._model.ball.x, this._model.ball.y, '#FDE047', 36);
                this._spawnBurstRing(this._model.ball.x, this._model.ball.y, '#FEF08A', 125);
            }
            if (ev.crashed) {
                this._sfx.playChime(180, 0.22, 0.18);
                this._shake = 8;
                this._spawnSparks(this._model.ball.x, this._model.ball.y, '#FDA4AF', 22);
                this._spawnBurstRing(this._model.ball.x, this._model.ball.y, '#FB7185', 86);
            }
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
        r.maxLife = 0.36;
        r.life = 0.36;
    }

    private _spawnSparks(x: number, y: number, color: string, count: number): void {
        for (let i = 0; i < count; i++) {
            const p = this._sparks[this._sparkCursor];
            this._sparkCursor = (this._sparkCursor + 1) % this._sparks.length;
            const a = Math.random() * Math.PI * 2;
            const spd = 60 + Math.random() * 195;
            p.active = true;
            p.x = x;
            p.y = y;
            p.vx = Math.cos(a) * spd;
            p.vy = Math.sin(a) * spd;
            p.color = color;
            p.size = 4 + Math.random() * 5.5;
            p.maxLife = 0.35 + Math.random() * 0.25;
            p.life = p.maxLife;
        }
    }

    // ==================== Dreamy Celestial Pastel World + Storybook Glass Commercial UI ====================

    private _render(alpha: number): void {
        const g = this._layer.graphics;
        g.clear();

        // 1. Silky 40-Strip Aurora Pastel Cosmos Sky + Soft Nebula Clouds & Shooting Stars
        this._drawRainbowSky(g);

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

        // 7. Vivid Amethyst Crystals & Radiant Floating Stars (with Live Star-Hit Prediction Glow!)
        for (const cr of this._model.spec.crystals) {
            this._drawCrystal(g, cr);
        }
        const previewHits = !this._model.simulating ? this._previewData.starHits : [];
        for (let i = 0; i < this._model.stars.length; i++) {
            const st = this._model.stars[i];
            if (!st.collected) this._drawStar(g, st.x, st.y, 19, previewHits.includes(i));
        }

        // 8. Edit-Mode Ghost Breadcrumbs + Intelligent Live Trajectory Preview + Optional Solver Hint Blueprint
        if (!this._model.simulating && !this._model.levelWon) {
            this._drawGhostAndPreview(g);
            if (this._model.hintRevealed && this._model.solutionHint) {
                this._drawHintStroke(g, this._model.solutionHint);
            }
        }

        // 9. Tactile Material Ink Strokes (Starlight Bridge / Jelly Trampoline / Plasma Boost)
        for (const st of this._model.strokes) {
            this._drawInkStroke(g, st);
        }

        // 10. Expressive 3D Blue Buddy + Silky Multi-Hue Rainbow Stardust Ribbon
        this._drawTripoBuddyHero(g, alpha);

        // 11. Expanding Shockwave Rings & Pastel Sparks
        for (const r of this._burstRings) {
            if (!r.active) continue;
            const p = r.life / r.maxLife;
            VfxDraw.withAlpha(g, p * 0.78, () => {
                g.drawCircle(r.x, r.y, r.r, undefined, r.color, 3.6 * p + 1);
            });
        }
        for (const p of this._sparks) {
            if (!p.active) continue;
            VfxDraw.withAlpha(g, p.life / p.maxLife, () => {
                g.drawCircle(p.x, p.y, p.size, p.color, CEL_INK, 1.0);
            });
        }

        // 12. Commercial Celestial Storybook Glass HUD
        this._drawHud(g);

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

    private _drawRainbowSky(g: Laya.Graphics): void {
        // Silky 40-strip interpolated pastel aurora cosmos sky (eliminates harsh 12-stripe MS-Paint banding!)
        const stops = ['#9BE9FF', '#C4F7E6', '#F8F6CC', '#FFD9E3', '#E4D5FF', '#BFE3FF'];
        const strips = 40;
        const sh = H / strips;
        for (let i = 0; i < strips; i++) {
            const u = (i / (strips - 1)) * (stops.length - 1);
            const idx = Math.min(stops.length - 2, Math.floor(u));
            const col = this._lerpHex(stops[idx], stops[idx + 1], u - idx);
            g.drawRect(0, i * sh, W, sh + 1.5, col);
        }

        // Soft glowing rainbow arc bridge & ethereal pastel nebula washes
        VfxDraw.withAlpha(g, 0.24, () => {
            g.drawCircle(W * 0.54, H + 210, 585, undefined, '#FFFFFF', 26);
            g.drawCircle(W * 0.54, H + 210, 558, undefined, '#FEF08A', 20);
            g.drawCircle(W * 0.54, H + 210, 534, undefined, '#FBCFE8', 20);
            g.drawCircle(W * 0.54, H + 210, 512, undefined, '#C4B5FD', 16);
        });
        VfxDraw.drawGlowCircle(g, W * 0.22, 165, 190, '#E0F2FE', 0.28);
        VfxDraw.drawGlowCircle(g, W * 0.84, 520, 210, '#FBCFE8', 0.22);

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
        for (let k = 0; k < 5; k++) {
            const ph = ((this._time * 1.15 + k * 0.2) % 1);
            const sx = wz.x + wz.w * (0.2 + ((k * 0.19) % 0.6)) + dx * (ph - 0.5) * wz.w * 0.55;
            const sy = wz.y + wz.h * (0.78 - ph * 0.56);
            const a = Math.sin(ph * Math.PI) * 0.85;
            VfxDraw.withAlpha(g, a, () => {
                const len = 24;
                g.drawLine(sx - dx * len, sy - dy * len, sx + dx * len, sy + dy * len, '#FFFFFF', 3.0);
                // Crisp wind chevron head
                const tipX = sx + dx * len;
                const tipY = sy + dy * len;
                g.drawLine(tipX - dx * 7 + nx * 6, tipY - dy * 7 + ny * 6, tipX, tipY, '#0284C7', 2.4);
                g.drawLine(tipX - dx * 7 - nx * 6, tipY - dy * 7 - ny * 6, tipX, tipY, '#0284C7', 2.4);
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

        // Prismatic Gate Pylons + Shimmering Forcefield Beam (dissolves cleanly when unlocked!)
        g.drawPoly(0, 0, hexPoly(gt.gateA.x, gt.gateA.y, 12), unlocked ? '#064E3B' : '#451A03', unlocked ? '#4ADE80' : '#FDE047', 2.0);
        g.drawPoly(0, 0, hexPoly(gt.gateB.x, gt.gateB.y, 12), unlocked ? '#064E3B' : '#451A03', unlocked ? '#4ADE80' : '#FDE047', 2.0);
        if (!unlocked) {
            const pulse = 0.72 + Math.sin(this._time * 8) * 0.22;
            VfxDraw.withAlpha(g, 0.32 * pulse, () => g.drawLine(gt.gateA.x, gt.gateA.y, gt.gateB.x, gt.gateB.y, gt.color, 18));
            VfxDraw.withAlpha(g, 0.92, () => g.drawLine(gt.gateA.x, gt.gateA.y, gt.gateB.x, gt.gateB.y, '#FDE047', 7));
            g.drawLine(gt.gateA.x, gt.gateA.y, gt.gateB.x, gt.gateB.y, '#FFFFFF', 2.5);
        }

        // Floating Orbital Diamond Switch Orb
        const bob = Math.sin(this._time * 4.2) * 4;
        const sx = gt.switchPos.x;
        const sy = gt.switchPos.y + bob;
        VfxDraw.drawGlowCircle(g, sx, sy, gt.switchRadius * 1.45, unlocked ? '#4ADE80' : '#FACC15', unlocked ? 0.22 : 0.42);
        UiIcons.drawDiamondSwitch(g, sx, sy, gt.switchRadius * 0.72, unlocked);
    }

    private _drawPlanet(g: Laya.Graphics, pl: GravityPlanet): void {
        const pulse = 1 + Math.sin(this._time * 2.8) * 0.025;
        const rHalo = pl.gravityRadius * pulse;
        const winPreview = pl.isGoal && !this._model.simulating && this._previewData.willWin;
        const haloCol = pl.isGoal ? '#FDE047' : pl.strength < 0 ? '#F472B6' : '#38BDF8';

        // Multi-ring radiant orbital gravity aura (crisp & luminous instead of muddy flat fill!)
        VfxDraw.withAlpha(g, pl.isGoal ? 0.14 : 0.11, () => {
            g.drawCircle(pl.x, pl.y, rHalo, haloCol);
        });
        VfxDraw.withAlpha(g, pl.isGoal ? 0.14 : 0.1, () => {
            g.drawCircle(pl.x, pl.y, pl.radius + (rHalo - pl.radius) * 0.55, haloCol);
        });
        VfxDraw.withAlpha(g, winPreview ? 0.92 : 0.58, () => {
            g.drawCircle(pl.x, pl.y, rHalo, undefined, winPreview ? '#4ADE80' : '#FFFFFF', winPreview ? 3.5 : 2.2);
        });
        // Subtle rotating orbital tick marks along outer gravity ring
        for (let k = 0; k < 12; k++) {
            const a = this._time * (pl.strength < 0 ? -0.35 : 0.35) + (k * Math.PI) / 6;
            VfxDraw.withAlpha(g, 0.55, () => {
                g.drawLine(
                    pl.x + Math.cos(a) * (rHalo - 6),
                    pl.y + Math.sin(a) * (rHalo - 6),
                    pl.x + Math.cos(a) * (rHalo + 4),
                    pl.y + Math.sin(a) * (rHalo + 4),
                    '#FFFFFF',
                    2
                );
            });
        }
        // Animated inward/outward stardust pull motes
        const span = Math.max(20, pl.gravityRadius - pl.radius - 26);
        for (let m = 0; m < 8; m++) {
            const ang = this._time * (pl.strength < 0 ? -0.85 : 1.05) + (m * Math.PI) / 4;
            const orbitR = pl.radius + 22 + (((this._time * (pl.strength < 0 ? 40 : -40) + m * 24) % span) + span) % span;
            VfxDraw.withAlpha(g, 0.78, () => {
                g.drawCircle(pl.x + Math.cos(ang) * orbitR, pl.y + Math.sin(ang) * orbitR, 3.6, '#FFFFFF');
            });
        }

        const key = pl.isGoal ? 'sunny_planet' : pl.strength < 0 ? 'repel_planet' : 'gravity_planet';
        const d = pl.radius * 2.42;
        const drew = VfxDraw.drawSpriteFit(g, this._atlas, key, pl.x, pl.y, d, d, Math.sin(this._time * 0.9 + pl.x) * 0.05);
        if (!drew) {
            g.drawCircle(pl.x, pl.y, pl.radius, pl.bodyColor, CEL_INK, 3);
        }

        if (pl.isGoal) {
            const bob = Math.sin(this._time * 4.2) * 4;
            if (winPreview) {
                VfxDraw.drawGlowCircle(g, pl.x, pl.y - pl.radius - 16 + bob, 24, '#4ADE80', 0.55);
            }
            UiIcons.drawCrown(g, pl.x, pl.y - pl.radius - 16 + bob, 16, '#FDE047', CEL_INK);
        } else {
            const sign = pl.strength < 0 ? 1 : -1;
            for (let i = 0; i < 4; i++) {
                const a = (i * Math.PI) / 2 + Math.PI * 0.25;
                const rMid = pl.radius + 15 + Math.sin(this._time * 4) * 3 * sign;
                const cx = pl.x + Math.cos(a) * rMid;
                const cy = pl.y + Math.sin(a) * rMid;
                const ux = Math.cos(a) * sign;
                const uy = Math.sin(a) * sign;
                const nx = -uy;
                const ny = ux;
                g.drawLines(
                    0,
                    0,
                    [cx - ux * 5 + nx * 6, cy - uy * 5 + ny * 6, cx + ux * 5, cy + uy * 5, cx - ux * 5 - nx * 6, cy - uy * 5 - ny * 6],
                    pl.strength < 0 ? '#EC4899' : '#0284C7',
                    3
                );
            }
        }
    }

    private _drawPortalPair(g: Laya.Graphics, portal: WormholePair): void {
        // Animated flowing energy stream connecting Portal A -> Portal B!
        const steps = 16;
        for (let i = 1; i < steps; i++) {
            const t = (i / steps + (this._time * 0.35) % (1 / steps));
            if (t >= 0.98) continue;
            const px = portal.a.x + (portal.b.x - portal.a.x) * t;
            const py = portal.a.y + (portal.b.y - portal.a.y) * t - Math.sin(t * Math.PI) * 38;
            VfxDraw.withAlpha(g, 0.52, () => {
                g.drawCircle(px, py, 3.6, portal.color, '#FFFFFF', 0.9);
            });
        }
        this._drawPortalNode(g, portal.a, portal.radius, portal.color, portal.exitAngleA);
        this._drawPortalNode(g, portal.b, portal.radius, portal.color, portal.exitAngleB);
    }

    private _drawPortalNode(g: Laya.Graphics, pos: Vec2, radius: number, color: string, exitAngle?: number): void {
        const pulse = 1 + Math.sin(this._time * 4.5) * 0.06;
        VfxDraw.drawGlowCircle(g, pos.x, pos.y, radius * 1.75 * pulse, color, 0.38);
        g.drawCircle(pos.x, pos.y, radius * pulse, '#1E1B4B', CEL_INK, 3.0);
        g.drawCircle(pos.x, pos.y, radius * 0.8 * pulse, color, '#FFFFFF', 2.2);

        // Swirling dual-arm cosmic vortex spiral!
        for (let arm = 0; arm < 2; arm++) {
            const pts: number[] = [];
            for (let k = 0; k <= 10; k++) {
                const frac = k / 10;
                const a = this._time * 5.2 + arm * Math.PI + frac * 3.8;
                const r = frac * radius * 0.72 * pulse;
                pts.push(pos.x + Math.cos(a) * r, pos.y + Math.sin(a) * r);
            }
            VfxDraw.withAlpha(g, 0.85, () => g.drawLines(0, 0, pts, '#FFFFFF', 2.4));
        }
        g.drawCircle(pos.x, pos.y, radius * 0.28, '#FFFFFF');

        for (let i = 0; i < 4; i++) {
            const a = this._time * 3.4 + (i * Math.PI) / 2;
            g.drawCircle(pos.x + Math.cos(a) * (radius + 7), pos.y + Math.sin(a) * (radius + 7), 4.2, '#FEF08A', CEL_INK, 1.2);
        }

        if (exitAngle !== undefined) {
            const ex = pos.x + Math.cos(exitAngle) * (radius + 32);
            const ey = pos.y + Math.sin(exitAngle) * (radius + 32);
            VfxDraw.drawArrow(g, pos.x + Math.cos(exitAngle) * (radius + 5), pos.y + Math.sin(exitAngle) * (radius + 5), ex, ey, '#FFFFFF', 4.2, 10, CEL_INK);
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
            g.drawRect(plat.x - plat.w * 0.5, plat.y - plat.h * 0.5, plat.w, plat.h, plat.color, CEL_INK, 2.8);
        }
    }

    private _drawCrystal(g: Laya.Graphics, cr: CrystalHazard): void {
        const isMoving = Boolean(cr.ampX || cr.ampY);
        if (isMoving) {
            const x1 = cr.x - (cr.ampX ?? 0);
            const y1 = cr.y - (cr.ampY ?? 0);
            const x2 = cr.x + (cr.ampX ?? 0);
            const y2 = cr.y + (cr.ampY ?? 0);
            VfxDraw.withAlpha(g, 0.55, () => {
                g.drawLine(x1, y1, x2, y2, '#FFFFFF', 4.5);
                g.drawLine(x1, y1, x2, y2, '#F43F5E', 1.6);
            });
            g.drawPoly(0, 0, hexPoly(x1, y1, 6.5), '#FB7185', CEL_INK, 1.4);
            g.drawPoly(0, 0, hexPoly(x2, y2, 6.5), '#FB7185', CEL_INK, 1.4);
        }

        const pos = getCrystalPos(cr, this._model.simulating ? this._model.simTime : 0);
        const bob = isMoving ? 0 : Math.sin(this._time * 2.5 + cr.x) * 4;
        // Vivid rose-amethyst danger aura so crystals pop crisply off pastel cosmos!
        const auraR = cr.radius * (1.18 + Math.sin(this._time * 4.5 + cr.x) * 0.06);
        VfxDraw.drawGlowCircle(g, pos.x, pos.y + bob, auraR, '#F43F5E', 0.28);
        VfxDraw.withAlpha(g, 0.48, () => {
            g.drawCircle(pos.x, pos.y + bob, cr.radius * 0.92, undefined, '#FB7185', 2.0);
        });
        const drew = VfxDraw.drawSpriteFit(
            g,
            this._atlas,
            'crystal',
            pos.x,
            pos.y + bob,
            cr.radius * 2.55,
            cr.radius * 2.55,
            Math.sin(this._time + cr.x) * 0.08
        );
        if (!drew) {
            g.drawCircle(pos.x, pos.y + bob, cr.radius, '#E0E7FF', CEL_INK, 2.8);
        }
    }

    private _drawStar(g: Laya.Graphics, x: number, y: number, r: number, predictedHit: boolean): void {
        const bob = Math.sin(this._time * 4 + x * 0.02) * 5;
        const cy = y + bob;
        if (predictedHit) {
            const p = 1 + Math.sin(this._time * 8) * 0.14;
            VfxDraw.drawGlowCircle(g, x, cy, r * 2.1 * p, '#4ADE80', 0.42);
            VfxDraw.withAlpha(g, 0.82, () => g.drawCircle(x, cy, r * 1.45 * p, undefined, '#FFFFFF', 2.2));
        } else {
            VfxDraw.drawGlowCircle(g, x, cy, r * 1.65, '#FEF08A', 0.42);
        }
        UiIcons.drawStar(g, x, cy, r, true, CEL_INK, '#FDE047');
    }

    private _drawGhostAndPreview(g: Laya.Graphics): void {
        // Dashed previous-run Ghost Trail + Crash X Marker
        const ghost = this._model.ghostTrail;
        if (ghost.length >= 4) {
            for (let i = 0; i < ghost.length; i += 2) {
                const pt = ghost[i];
                VfxDraw.withAlpha(g, 0.42, () => {
                    g.drawCircle(pt.x, pt.y, 4.2, '#FB7185', '#FFFFFF', 1.2);
                });
            }
            if (this._model.lastCrashPos) {
                const cp = this._model.lastCrashPos;
                VfxDraw.withAlpha(g, 0.78, () => {
                    g.drawLine(cp.x - 8, cp.y - 8, cp.x + 8, cp.y + 8, '#E11D48', 3.2);
                    g.drawLine(cp.x + 8, cp.y - 8, cp.x - 8, cp.y + 8, '#E11D48', 3.2);
                });
            }
        }

        // Intelligent 72-Step Live Launch Preview (pearls turn emerald-gold when current bridge WINS!)
        const prev = this._previewData.points;
        const winReady = this._previewData.willWin;
        let lastX = this._model.ball.x;
        let lastY = this._model.ball.y;
        let drawn = 0;
        for (let i = 1; i < prev.length; i++) {
            const pt = prev[i];
            if (Math.hypot(pt.x - lastX, pt.y - lastY) < 17) continue;
            lastX = pt.x;
            lastY = pt.y;
            drawn++;
            const fade = Math.max(0.18, 1 - drawn / 30);
            VfxDraw.withAlpha(g, fade * 0.9, () => {
                g.drawCircle(pt.x, pt.y, 3.8 + fade * 2.2, winReady ? '#FEF08A' : '#FFFFFF', winReady ? '#059669' : CEL_INK, 1.4);
            });
        }

        // Crisp Impact Bounce Diamonds along predicted path!
        for (const bp of this._previewData.bouncePoints) {
            VfxDraw.withAlpha(g, 0.88, () => {
                g.drawPoly(bp.x, bp.y, [0, -7, 7, 0, 0, 7, -7, 0], '#FDE047', CEL_INK, 1.5);
            });
        }
    }

    private _drawHintStroke(g: Laya.Graphics, hint: InkStroke): void {
        const pts = hint.points;
        if (pts.length < 2) return;
        const pulse = 0.52 + Math.sin(this._time * 4.5) * 0.22;

        // Uniform arc-length glowing dashes along solver-verified reference curve (works crisply on 3-point & curved strokes alike!)
        const dashLen = 15;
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
            VfxDraw.withAlpha(g, 0.2 * pulse, () => {
                g.drawLine(p1.x, p1.y, p2.x, p2.y, hint.color, 18);
            });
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
                    VfxDraw.withAlpha(g, 0.84 * pulse, () => {
                        g.drawLine(ax, ay, bx0, by0, hint.color, 7.2);
                        g.drawLine(ax, ay, bx0, by0, '#FFFFFF', 2.4);
                    });
                    pos += step;
                } else {
                    pos += Math.min(period - mod, seg - pos);
                }
            }
            acc += seg;
        }

        // Animated flowing bead tracing the hint from start -> end so draw direction (especially Boost!) is 100% clear
        const prog = (this._time * 0.62) % 1;
        const fIdx = prog * (pts.length - 1);
        const i0 = Math.min(pts.length - 2, Math.floor(fIdx));
        const frac = fIdx - i0;
        const bx = pts[i0].x + (pts[i0 + 1].x - pts[i0].x) * frac;
        const by = pts[i0].y + (pts[i0 + 1].y - pts[i0].y) * frac;
        VfxDraw.drawGlowCircle(g, bx, by, 16, '#FDE047', 0.55);
        g.drawCircle(bx, by, 6.5, '#FEF08A', CEL_INK, 1.8);

        // Start & End anchor rings + Brush Keycap pill above midpoint
        const pStart = pts[0];
        const pEnd = pts[pts.length - 1];
        VfxDraw.withAlpha(g, 0.85, () => {
            g.drawCircle(pStart.x, pStart.y, 10 + Math.sin(this._time * 5) * 2, undefined, hint.color, 2.8);
            g.drawCircle(pStart.x, pStart.y, 5, '#FEF08A', CEL_INK, 1.6);
            g.drawCircle(pEnd.x, pEnd.y, 7, hint.color, '#FFFFFF', 2.0);
        });
        const pMid = pts[Math.floor(pts.length * 0.5)];
        const keyTxt = hint.kind === 'normal' ? '1' : hint.kind === 'bounce' ? '2' : '3';
        UiKit.drawTacticalKeycap(g, pMid.x, pMid.y - 24, keyTxt, hint.color);
    }

    private _drawInkStroke(g: Laya.Graphics, st: InkStroke): void {
        if (st.points.length < 2) return;
        const flat: number[] = [];
        const shadowFlat: number[] = [];
        for (const p of st.points) {
            flat.push(p.x, p.y);
            shadowFlat.push(p.x, p.y + 5);
        }
        const flash = st.bounceFlash ?? 0;

        // Layer 1: Soft floating elevation drop shadow
        VfxDraw.withAlpha(g, 0.2, () => {
            g.drawLines(0, 0, shadowFlat, CEL_INK, 16);
        });
        // Layer 2: Crisp deep-indigo contour + vibrant colored core (expands gently on Jelly bounce!)
        g.drawLines(0, 0, flat, CEL_INK, 16 + flash * 5);
        g.drawLines(0, 0, flat, st.color, 11 + flash * 4);
        // Rounded end-caps for sculpted tactile finish
        const p0 = st.points[0];
        const pEnd = st.points[st.points.length - 1];
        g.drawCircle(p0.x, p0.y, 7.5 + flash * 2, st.color, CEL_INK, 2.4);
        g.drawCircle(pEnd.x, pEnd.y, 7.5 + flash * 2, st.color, CEL_INK, 2.4);

        if (st.kind === 'normal') {
            // Starlight top glass sheen
            VfxDraw.withAlpha(g, 0.62, () => {
                g.drawLines(0, -2.5, flat, '#FFFFFF', 3.2);
            });
        } else if (st.kind === 'bounce') {
            // Elastic pink jelly coils + golden trampoline beads
            VfxDraw.withAlpha(g, 0.45 + flash * 0.45, () => {
                g.drawLines(0, -2, flat, '#FCE7F3', 3.6);
            });
            let distAcc = (this._time * 24) % 24;
            for (let i = 0; i < st.points.length - 1; i++) {
                const p1 = st.points[i];
                const p2 = st.points[i + 1];
                const seg = Math.hypot(p2.x - p1.x, p2.y - p1.y);
                if (seg < 1) continue;
                let cur = 24 - distAcc;
                while (cur <= seg) {
                    const t = cur / seg;
                    const cx = p1.x + (p2.x - p1.x) * t;
                    const cy = p1.y + (p2.y - p1.y) * t;
                    g.drawCircle(cx, cy, 3.8 + flash * 1.5, '#FEF08A', CEL_INK, 1.1);
                    cur += 24;
                }
                distAcc = (distAcc + seg) % 24;
            }
        } else if (st.kind === 'boost') {
            // Mint accelerator rail with flowing luminous chevrons
            const phase = (this._time * 82) % 26;
            let distAcc = phase;
            for (let i = 0; i < st.points.length - 1; i++) {
                const p1 = st.points[i];
                const p2 = st.points[i + 1];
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
                    g.drawLine(backX + nx * 4.5, backY + ny * 4.5, tipX, tipY, '#FFFFFF', 2.5);
                    g.drawLine(backX - nx * 4.5, backY - ny * 4.5, tipX, tipY, '#FFFFFF', 2.5);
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

        // Silky Multi-Hue Pastel Rainbow Stardust Ribbon Trail!
        if (b.trail.length >= 2) {
            const rainbow = ['#7DD3FC', '#A5B4FC', '#F9A8D4', '#FDE047'];
            for (let i = 1; i < b.trail.length; i++) {
                const p1 = b.trail[i - 1];
                const p2 = b.trail[i];
                const ratio = i / b.trail.length;
                const col = this._model.levelWon ? '#FDE047' : rainbow[Math.floor(ratio * rainbow.length) % rainbow.length];
                VfxDraw.withAlpha(g, ratio * 0.72, () => {
                    g.drawLine(p1.x, p1.y, p2.x, p2.y, col, 3 + ratio * 11);
                });
            }
        }

        // Soft glowing halo behind Buddy so our hero always pops vividly!
        VfxDraw.drawGlowCircle(g, bx, by - 4, 34, this._model.levelWon ? '#FDE047' : '#FFFFFF', 0.44);

        const isAirborne = this._model.simulating || this._model.levelWon;
        const key = isAirborne
            ? `buddy_jump_${Math.floor(this._time * 10) % 6}`
            : `buddy_idle_${Math.floor(this._time * 5.5) % 4}`;
        const flipX = b.vx < -25;
        const tilt = this._model.levelWon
            ? Math.sin(this._time * 14) * 0.28
            : isAirborne
              ? Math.max(-0.45, Math.min(0.45, b.vy * 0.0011))
              : Math.sin(this._time * 3.5) * 0.06;
        // Larger, super expressive character scale (fixes tiny Buddy in baseline!)
        const drawSize = ORBIT_BALL_RADIUS * 3.85 * this._bounceSquash;

        const drew = VfxDraw.drawSpriteFit(g, this._atlas, key, bx, by - 6, drawSize, drawSize, tilt, 1, flipX);
        if (!drew) {
            g.drawCircle(bx, by, ORBIT_BALL_RADIUS, '#78B7FF', CEL_INK, 3);
        }
    }

    private _drawHud(g: Laya.Graphics): void {
        const sp = this._model.spec;

        // ===== 1. Top-Left Sculpted Celestial Liquid Ink Vial (with Golden 40% PAR Crown Notch!) =====
        const inkRatio = this._model.getRemainingInk() / Math.max(1, sp.inkBudget);
        const brushColor = INK_COLORS[this._model.inkKind];
        const lowInkPulse = inkRatio < 0.18 ? 0.5 + Math.sin(this._time * 12) * 0.5 : 0;
        UiKit.drawCelestialPanel(g, 18, 14, 214, 50, 25, {
            topFill: '#FFFDF9',
            botFill: '#EFE8FF',
            border: CEL_INK,
            innerHairline: CEL_GOLD,
            borderW: 2.2,
            shadowY: 4,
        });
        UiIcons.drawDrop(g, 43, 39, 11.5, brushColor, CEL_INK);
        UiKit.drawLiquidGauge(g, 62, 31, 110, 16, inkRatio, this._inkTrail, brushColor, {
            trailCol: '#FDE047',
            bgCol: '#E2D9F8',
            borderCol: CEL_INK,
            parRatio: ORBIT_PAR_INK_RATIO,
            pulseAlpha: lowInkPulse,
            time: this._time,
        });
        VfxDraw.drawText(
            g,
            `${Math.round(inkRatio * 100)}%`,
            200,
            30,
            'bold 14px PingFang SC',
            inkRatio >= ORBIT_PAR_INK_RATIO ? CEL_INK : '#E11D48',
            'transparent',
            0
        );

        // ===== 2. Top-Center Celestial Constellation Level Arch + 3 Popping Stars =====
        UiKit.drawCelestialPanel(g, W * 0.5 - 134, 12, 268, 54, 27, {
            topFill: '#FFFDF9',
            botFill: '#EFE8FF',
            border: CEL_INK,
            innerHairline: CEL_GOLD,
            borderW: 2.3,
            shadowY: 5,
        });
        // Sculpted Mode-Aware Level Crest (Campaign Indigo / Endless Tier-Scaled / Daily Gold)
        const crestFill =
            this._model.playMode === 'endless'
                ? this._activeDiff?.color ?? '#7C3AED'
                : this._model.playMode === 'daily'
                  ? '#D97706'
                  : '#6366F1';
        const crestLabel =
            this._model.playMode === 'endless'
                ? `∞${String(this._model.endlessStage).padStart(2, '0')}`
                : this._model.playMode === 'daily'
                  ? 'DAY'
                  : String(sp.id).padStart(2, '0');
        g.drawPath(W * 0.5 - 122, 21, roundRectPath(66, 36, 18), { fillStyle: crestFill }, { strokeStyle: CEL_INK, lineWidth: 2.0 });
        VfxDraw.withAlpha(g, 0.35, () => g.drawLine(W * 0.5 - 108, 24, W * 0.5 - 70, 24, '#FFFFFF', 1.6));
        VfxDraw.drawText(
            g,
            crestLabel,
            W * 0.5 - 89,
            29,
            this._model.playMode === 'campaign' ? 'bold 19px PingFang SC' : 'bold 17px PingFang SC',
            '#FFFFFF',
            CEL_INK,
            1.6
        );

        // 3 Recessed Celestial Star Sockets
        const collected = this._model.getCollectedStarCount();
        for (let i = 0; i < 3; i++) {
            const sx = W * 0.5 - 18 + i * 46;
            const sy = 39;
            const pop = 1 + Math.sin(this._starPopAnim[i] * Math.PI) * 0.45;
            g.drawCircle(sx, sy, 16, '#E9E2FA', '#C4B5FD', 1.2);
            if (this._starPopAnim[i] > 0.05) {
                VfxDraw.drawGlowCircle(g, sx, sy, 28 * pop, '#FDE047', 0.52);
            }
            UiIcons.drawStar(g, sx, sy, 14.5 * pop, i < collected, CEL_INK, '#FDE047');
        }

        // Sleek 5-Tier Celestial Difficulty Ribbon directly under Arch in Endless / Daily modes!
        if (this._activeDiff) {
            const df = this._activeDiff;
            const rw = df.isMasterTrial ? 196 : 168;
            const rx = W * 0.5 - rw * 0.5;
            const ry = 71;
            UiKit.drawCelestialPanel(g, rx, ry, rw, 26, 13, {
                topFill: df.isMasterTrial ? '#FFFBEB' : '#FFFDF9',
                botFill: df.isMasterTrial ? '#FEF3C7' : '#F3EDFF',
                border: CEL_INK,
                innerHairline: df.color,
                borderW: 1.7,
                shadowY: 2,
                fillAlpha: 0.92,
            });
            // 5 miniature difficulty tier diamonds
            for (let k = 0; k < 5; k++) {
                const dx = rx + 20 + k * 13;
                const dy = ry + 13;
                const lit = k < df.tier;
                g.drawPoly(dx, dy, [0, -4.5, 4.5, 0, 0, 4.5, -4.5, 0], lit ? df.color : '#E2D9F8', CEL_INK, 1.0);
            }
            if (df.isMasterTrial) {
                UiIcons.drawCrown(g, rx + 92, ry + 13, 6.2, '#F59E0B', CEL_INK);
                VfxDraw.drawText(g, df.label, rx + 144, ry + 6.5, 'bold 12px PingFang SC', '#B45309', 'transparent', 0);
            } else {
                VfxDraw.drawText(g, `T${df.tier} ${df.label}`, rx + 124, ry + 6.5, 'bold 12px PingFang SC', CEL_INK, 'transparent', 0);
            }
        }

        // Subtle Mechanic Debut Badge on key campaign mechanic levels (before player draws)
        if (this._model.playMode === 'campaign' && !this._model.simulating && this._model.strokes.length === 0) {
            if (sp.id === 3 || sp.id === 4 || sp.id === 6 || sp.id === 7 || sp.id === 8) {
                const bob = Math.sin(this._time * 4) * 3;
                UiKit.drawCelestialPanel(g, W * 0.5 - 46, 74 + bob, 92, 32, 16, {
                    topFill: '#FFFDF9',
                    botFill: '#F3EDFF',
                    border: CEL_INK,
                    innerHairline: CEL_GOLD,
                    borderW: 1.8,
                    shadowY: 3,
                });
                if (sp.id === 3) {
                    UiIcons.drawBoostBrush(g, W * 0.5 - 14, 90 + bob, 10, INK_COLORS.boost);
                    UiKit.drawTacticalKeycap(g, W * 0.5 + 20, 90 + bob, '3', INK_COLORS.boost);
                } else if (sp.id === 4) {
                    UiIcons.drawBounceBrush(g, W * 0.5 - 14, 90 + bob, 10, INK_COLORS.bounce);
                    UiKit.drawTacticalKeycap(g, W * 0.5 + 20, 90 + bob, '2', INK_COLORS.bounce);
                } else if (sp.id === 6) {
                    UiIcons.drawWind(g, W * 0.5, 90 + bob, 11, '#0284C7');
                } else if (sp.id === 7) {
                    UiIcons.drawDiamondSwitch(g, W * 0.5, 90 + bob, 11, false);
                } else {
                    UiIcons.drawPortalIcon(g, W * 0.5, 90 + bob, 11, '#A855F7');
                }
            }
        }

        // ===== 3. Top-Right Star Atlas Total + Celestial Grid & Sound Buttons =====
        UiKit.drawCelestialPanel(g, W - 236, 21, 92, 38, 19, {
            topFill: '#FFFBEB',
            botFill: '#FEF3C7',
            border: CEL_INK,
            innerHairline: '#F59E0B',
            borderW: 2.0,
            shadowY: 3,
        });
        UiIcons.drawStar(g, W - 210, 40, 10.5, true, CEL_INK, '#FACC15');
        VfxDraw.drawText(g, `${this._model.getTotalBestStars()}`, W - 174, 30, 'bold 17px PingFang SC', CEL_INK, 'transparent', 0);

        const gridBtn = UiKit.drawCircleButton(g, {
            cx: GRID_BTN_X,
            cy: GRID_BTN_Y,
            r: 22,
            fill: '#FFFDF9',
            lipColor: '#C4B5FD',
            border: CEL_INK,
            borderW: 2.4,
            activeGlow: '#FDE047',
            spring: this._ui.getSpring('grid_btn'),
        });
        UiIcons.drawGrid(g, gridBtn.cx, gridBtn.cy, 11.5 * gridBtn.scale, CEL_INK);

        const sndBtn = UiKit.drawCircleButton(g, {
            cx: SOUND_BTN_X,
            cy: SOUND_BTN_Y,
            r: 22,
            fill: '#FFFDF9',
            lipColor: '#C4B5FD',
            border: CEL_INK,
            borderW: 2.4,
            activeGlow: '#38BDF8',
            spring: this._ui.getSpring('sound_btn'),
        });
        UiIcons.drawSound(g, sndBtn.cx, sndBtn.cy, 11.5 * sndBtn.scale, this._sfx.muted, CEL_INK);

        // ===== 4. Bottom Floating Sculptor's Celestial Palette =====
        const dockPad = 14;
        const dockW = 6 * DOCK_BTN_W + 5 * DOCK_GAP + dockPad * 2;
        UiKit.drawCelestialPanel(g, DOCK_X0 - dockPad, DOCK_Y - 10, dockW, DOCK_BTN_H + 22, 28, {
            topFill: '#FFFDF9',
            botFill: '#EDE9FE',
            border: CEL_INK,
            innerHairline: CEL_GOLD,
            borderW: 2.0,
            shadowY: 5,
            fillAlpha: 0.84,
        });

        const isDraw = this._model.tool === 'draw';
        const hasStrokes = this._model.strokes.length > 0;
        const tools = [
            {
                id: 'tool_0',
                key: '1',
                tip: '星轨桥',
                topFill: isDraw && this._model.inkKind === 'normal' ? '#E0E7FF' : '#FFFDF9',
                botFill: isDraw && this._model.inkKind === 'normal' ? '#C7D2FE' : '#F3F0FF',
                lip: isDraw && this._model.inkKind === 'normal' ? '#6366F1' : '#C4B5FD',
                accent: INK_COLORS.normal,
                active: isDraw && this._model.inkKind === 'normal',
                disabled: false,
            },
            {
                id: 'tool_1',
                key: '2',
                tip: '弹力冻',
                topFill: isDraw && this._model.inkKind === 'bounce' ? '#FCE7F3' : '#FFFDF9',
                botFill: isDraw && this._model.inkKind === 'bounce' ? '#FBCFE8' : '#F3F0FF',
                lip: isDraw && this._model.inkKind === 'bounce' ? '#EC4899' : '#C4B5FD',
                accent: INK_COLORS.bounce,
                active: isDraw && this._model.inkKind === 'bounce',
                disabled: false,
            },
            {
                id: 'tool_2',
                key: '3',
                tip: '加速道',
                topFill: isDraw && this._model.inkKind === 'boost' ? '#CCFBF1' : '#FFFDF9',
                botFill: isDraw && this._model.inkKind === 'boost' ? '#99F6E4' : '#F3F0FF',
                lip: isDraw && this._model.inkKind === 'boost' ? '#14B8A6' : '#C4B5FD',
                accent: INK_COLORS.boost,
                active: isDraw && this._model.inkKind === 'boost',
                disabled: false,
            },
            {
                id: 'tool_3',
                key: 'E',
                tip: '橡皮擦',
                topFill: this._model.tool === 'erase' ? '#FFE4E6' : '#FFFDF9',
                botFill: this._model.tool === 'erase' ? '#FECDD3' : '#F3F0FF',
                lip: this._model.tool === 'erase' ? '#FB7185' : '#C4B5FD',
                accent: '#FB7185',
                active: this._model.tool === 'erase',
                disabled: false,
            },
            {
                id: 'tool_4',
                key: 'Z',
                tip: '撤销',
                topFill: '#F0F9FF',
                botFill: '#E0F2FE',
                lip: '#7DD3FC',
                accent: '#38BDF8',
                active: false,
                disabled: !hasStrokes,
            },
            {
                id: 'tool_5',
                key: 'R',
                tip: '清空',
                topFill: '#FFFBEB',
                botFill: '#FEF3C7',
                lip: '#FCD34D',
                accent: '#F59E0B',
                active: false,
                disabled: !hasStrokes && this._model.ghostTrail.length === 0,
            },
        ];

        for (let i = 0; i < tools.length; i++) {
            const t = tools[i];
            const bx = DOCK_X0 + i * (DOCK_BTN_W + DOCK_GAP);
            const btn = UiKit.drawCelestialButton(g, {
                x: bx,
                y: DOCK_Y,
                w: DOCK_BTN_W,
                h: DOCK_BTN_H,
                r: 20,
                topFill: t.topFill,
                botFill: t.botFill,
                lipColor: t.lip,
                border: CEL_INK,
                borderW: t.active ? 2.8 : 2.0,
                activeGlow: t.accent,
                accentCol: t.accent,
                active: t.active,
                disabled: t.disabled,
                spring: this._ui.getSpring(t.id),
            });

            const ir = 18.5 * btn.scale;
            if (i === 0) UiIcons.drawBridgeBrush(g, btn.cx, btn.cy + 1, ir, INK_COLORS.normal);
            else if (i === 1) UiIcons.drawBounceBrush(g, btn.cx, btn.cy + 1, ir, INK_COLORS.bounce);
            else if (i === 2) UiIcons.drawBoostBrush(g, btn.cx, btn.cy + 1, ir, INK_COLORS.boost);
            else if (i === 3) UiIcons.drawEraser(g, btn.cx, btn.cy + 1, ir);
            else if (i === 4) UiIcons.drawUndo(g, btn.cx, btn.cy + 1, ir * 0.9, '#0369A1');
            else UiIcons.drawReset(g, btn.cx, btn.cy + 1, ir * 0.9, '#B45309');

            UiKit.drawKeycapBadge(g, btn.cx - (DOCK_BTN_W * 0.5 - 13) * btn.scale, btn.cy - (DOCK_BTN_H * 0.5 - 12) * btn.scale, t.key, false);

            if (this._ui.hoverId === t.id && !this._levelMenuOpen && !this._isShowingResult()) {
                UiKit.drawTooltip(g, btn.cx, DOCK_Y - 14, t.tip, false);
            }
        }

        if (!this._levelMenuOpen && !this._isShowingResult()) {
            if (this._ui.hoverId === 'grid_btn') UiKit.drawTooltip(g, GRID_BTN_X, GRID_BTN_Y + 58, '星图选关', false);
            if (this._ui.hoverId === 'sound_btn') UiKit.drawTooltip(g, SOUND_BTN_X, SOUND_BTN_Y + 58, this._sfx.muted ? '开音' : '静音', false);
            if (this._ui.hoverId === 'hint_btn') {
                UiKit.drawTooltip(g, HINT_BTN_X, HINT_BTN_Y - 38, this._model.hintRevealed ? '隐藏提示 [H]' : '路线提示 [H]', false);
            }
        }

        // ===== 4b. Solver-Verified Blueprint Hint Pod (Visible on Endless & Daily puzzles!) =====
        if (this._model.solutionHint !== null) {
            const lit = this._model.hintRevealed;
            const hintBtn = UiKit.drawCircleButton(g, {
                cx: HINT_BTN_X,
                cy: HINT_BTN_Y,
                r: 23,
                fill: lit ? '#FEF08A' : '#FFFDF9',
                lipColor: lit ? '#D97706' : '#C4B5FD',
                border: CEL_INK,
                borderW: lit ? 2.8 : 2.3,
                activeGlow: '#FACC15',
                breathe: lit ? 0.5 + Math.sin(this._time * 5) * 0.5 : 0,
                spring: this._ui.getSpring('hint_btn'),
            });
            UiIcons.drawBulb(g, hintBtn.cx, hintBtn.cy + 1, 12.5 * hintBtn.scale, lit);
            UiKit.drawKeycapBadge(g, hintBtn.cx - 17, hintBtn.cy - 17, 'H', false);
        }

        // ===== 5. Sculpted Jewel Pastel-Rose Circular Play / Stop Launch Medallion =====
        const winReady = !this._model.simulating && this._previewData.willWin;
        VfxDraw.withAlpha(g, winReady ? 0.55 : 0.3, () => {
            g.drawCircle(PLAY_BTN_X, PLAY_BTN_Y, 54 + Math.sin(this._time * 4) * 3, undefined, winReady ? '#4ADE80' : '#FFFFFF', 2.4);
        });
        const playBtn = UiKit.drawCircleButton(g, {
            cx: PLAY_BTN_X,
            cy: PLAY_BTN_Y,
            r: 45,
            fill: this._model.simulating ? '#FDA4AF' : winReady ? '#86EFAC' : '#F9A8D4',
            lipColor: this._model.simulating ? '#E11D48' : winReady ? '#16A34A' : '#DB2777',
            border: CEL_INK,
            borderW: 3.2,
            activeGlow: winReady ? '#4ADE80' : '#F472B6',
            breathe: !this._model.simulating ? 0.5 + Math.sin(this._time * 3.8) * 0.5 : 0,
            spring: this._ui.getSpring('play_btn'),
        });
        if (this._model.simulating) {
            UiIcons.drawStop(g, playBtn.cx, playBtn.cy, 19 * playBtn.scale, CEL_INK);
        } else {
            UiIcons.drawPlay(g, playBtn.cx + 3, playBtn.cy, 21 * playBtn.scale, CEL_INK, CEL_INK);
        }
    }

    private _drawLevelMenu(g: Laya.Graphics): void {
        const s = easeOutBack(this._menuAnim);
        VfxDraw.withAlpha(g, 0.56 * Math.min(1, this._menuAnim * 2), () => g.drawRect(0, 0, W, H, '#1B1642'));

        g.save();
        g.translate(W * 0.5 * (1 - s), H * 0.5 * (1 - s));
        g.scale(s, s);

        // Celestial Star-Chart Atlas Panel (4-layer architectural glass + 4-corner star rivets!)
        UiKit.drawCelestialPanel(g, W * 0.5 - 455, 118, 910, 434, 30, {
            topFill: '#FFFDF9',
            botFill: '#EFE8FF',
            border: CEL_INK,
            innerHairline: CEL_GOLD,
            borderW: 3.0,
            shadowY: 9,
            rivets: true,
            rivetCol: CEL_GOLD,
        });

        // Ceremonial Header: Left Endless Mode CTA | Center Star Progress | Right Daily Global-Seed CTA
        const endlessActive = this._model.playMode === 'endless';
        const endBtn = UiKit.drawCelestialButton(g, {
            x: W * 0.5 - 428,
            y: 136,
            w: 232,
            h: 46,
            r: 23,
            topFill: endlessActive ? '#DDD6FE' : '#F5F3FF',
            botFill: endlessActive ? '#C4B5FD' : '#EDE9FE',
            lipColor: '#8B5CF6',
            border: CEL_INK,
            borderW: endlessActive ? 2.8 : 2.2,
            activeGlow: '#8B5CF6',
            accentCol: '#7C3AED',
            active: endlessActive,
            spring: this._ui.getSpring('menu_endless'),
        });
        VfxDraw.drawText(
            g,
            this._model.bestEndlessStage > 0 ? `∞ 无限星途 · ${this._model.bestEndlessStage}` : '∞ 无限星途',
            endBtn.cx,
            endBtn.cy - 10,
            'bold 17px PingFang SC',
            '#4C1D95',
            'transparent',
            0
        );

        UiKit.drawCelestialPanel(g, W * 0.5 - 104, 136, 208, 46, 23, {
            topFill: '#FFFBEB',
            botFill: '#FEF3C7',
            border: CEL_INK,
            innerHairline: '#F59E0B',
            borderW: 2.2,
            shadowY: 3,
        });
        UiIcons.drawStar(g, W * 0.5 - 56, 159, 14, true, CEL_INK, '#FACC15');
        VfxDraw.drawText(
            g,
            `${this._model.getTotalBestStars()} / ${ORBIT_LEVELS.length * 3}`,
            W * 0.5 + 14,
            147,
            'bold 22px PingFang SC',
            CEL_INK,
            'transparent',
            0
        );

        const todayInfo = getTodayDailySeed();
        const dailyDone = this._model.isDailyCompleted(todayInfo.dateKey);
        const dailyActive = this._model.playMode === 'daily';
        const dailyBtn = UiKit.drawCelestialButton(g, {
            x: W * 0.5 + 156,
            y: 136,
            w: 224,
            h: 46,
            r: 23,
            topFill: dailyDone ? '#ECFDF5' : dailyActive ? '#FEF08A' : '#FFFBEB',
            botFill: dailyDone ? '#A7F3D0' : dailyActive ? '#FDE047' : '#FDE68A',
            lipColor: dailyDone ? '#10B981' : '#F59E0B',
            border: CEL_INK,
            borderW: dailyActive ? 2.8 : 2.2,
            activeGlow: dailyDone ? '#34D399' : '#F59E0B',
            accentCol: dailyDone ? '#059669' : '#D97706',
            active: dailyActive,
            spring: this._ui.getSpring('menu_daily'),
        });
        VfxDraw.drawText(
            g,
            dailyDone ? '✦ 每日神图 ✓' : '✦ 每日神图',
            dailyBtn.cx,
            dailyBtn.cy - 10,
            'bold 17px PingFang SC',
            dailyDone ? '#065F46' : '#92400E',
            'transparent',
            0
        );
        UiKit.drawHeaderDivider(g, W * 0.5, 200, 340, CEL_GOLD);

        // Close X Circle Button
        const closeBtn = UiKit.drawCircleButton(g, {
            cx: W * 0.5 + 422,
            cy: 156,
            r: 22,
            fill: '#FFE4E6',
            lipColor: '#FB7185',
            border: CEL_INK,
            borderW: 2.4,
            spring: this._ui.getSpring('menu_close'),
        });
        UiIcons.drawClose(g, closeBtn.cx, closeBtn.cy, 10.5 * closeBtn.scale, CEL_INK);

        // 5x2 Celestial Star-Chart Level Cards (with Mechanic Signature Icons + PAR Ink Crown!)
        for (let i = 0; i < ORBIT_LEVELS.length; i++) {
            const col = i % 5;
            const row = Math.floor(i / 5);
            const bx = W * 0.5 - 418 + col * 170;
            const by = 226 + row * 144;
            const active = this._model.playMode === 'campaign' && i === this._model.levelIndex;
            const cleared = this._model.bestStars[i] > 0;
            const parWon = this._model.bestParMastery[i];
            const card = UiKit.drawCelestialButton(g, {
                x: bx,
                y: by,
                w: 156,
                h: 122,
                r: 22,
                topFill: active ? '#FEF9C3' : cleared ? '#ECFDF5' : '#F5F3FF',
                botFill: active ? '#FDE047' : cleared ? '#D1FAE5' : '#E0E7FF',
                lipColor: active ? '#CA8A04' : cleared ? '#34D399' : '#A5B4FC',
                border: CEL_INK,
                borderW: active ? 3.0 : 2.2,
                activeGlow: active ? '#FDE047' : '#818CF8',
                accentCol: active ? '#F59E0B' : undefined,
                active,
                spring: this._ui.getSpring(`lv_${i}`),
            });

            VfxDraw.drawText(g, String(i + 1).padStart(2, '0'), card.cx, card.cy - 34, 'bold 32px PingFang SC', CEL_INK, 'transparent', 0);

            // Top-Left PAR Ink Mastery Diamond when mastered!
            if (parWon) {
                UiIcons.drawCrown(g, bx + 24, by + 22, 8.5, '#F59E0B', CEL_INK);
            }

            // Top-Right Mechanic Signature Icon
            const lv = ORBIT_LEVELS[i];
            if (lv.gates && lv.gates.length > 0) {
                UiIcons.drawDiamondSwitch(g, bx + 132, by + 22, 9.5, false);
            } else if (lv.portals && lv.portals.length > 0) {
                UiIcons.drawPortalIcon(g, bx + 132, by + 22, 9.5, '#A855F7');
            } else if (lv.winds && lv.winds.length > 0) {
                UiIcons.drawWind(g, bx + 132, by + 22, 9.5, '#0284C7');
            } else if (i === 2) {
                UiIcons.drawBoostBrush(g, bx + 132, by + 22, 8.5, INK_COLORS.boost);
            } else if (i === 3) {
                UiIcons.drawBounceBrush(g, bx + 132, by + 22, 8.5, INK_COLORS.bounce);
            } else if (i === 9) {
                UiIcons.drawCrown(g, bx + 132, by + 22, 9.5, '#FACC15', CEL_INK);
            }

            for (let k = 0; k < 3; k++) {
                UiIcons.drawStar(g, card.cx + (k - 1) * 32, card.cy + 30, 12, k < this._model.bestStars[i], CEL_INK, '#FACC15');
            }
        }

        g.restore();
    }

    private _drawResultCard(g: Laya.Graphics): void {
        const win = this._model.levelWon;
        const s = easeOutBack(Math.min(1, this._resultAnim * 1.4));
        VfxDraw.withAlpha(g, 0.52 * Math.min(1, this._resultAnim * 2), () => g.drawRect(0, 0, W, H, '#1B1642'));

        g.save();
        g.translate(W * 0.5 * (1 - s), H * 0.5 * (1 - s));
        g.scale(s, s);

        UiKit.drawCelestialPanel(g, W * 0.5 - 234, 168, 468, 378, 32, {
            topFill: '#FFFDF9',
            botFill: win ? '#F0FDF4' : '#FFF1F2',
            border: CEL_INK,
            innerHairline: win ? CEL_GOLD : '#FB7185',
            borderW: 3.2,
            shadowY: 9,
            rivets: true,
            rivetCol: win ? CEL_GOLD : '#FB7185',
        });

        if (win) {
            // Sequential Animated 3-Star Fanfare!
            const earned = Math.max(1, this._model.getCollectedStarCount());
            const thresholds = [0.22, 0.52, 0.82];
            for (let i = 0; i < 3; i++) {
                const sx = W * 0.5 + (i - 1) * 80;
                const sy = 246 - (i === 1 ? 18 : 0);
                const isEarned = i < earned;
                const tStar = Math.max(0, Math.min(1, (this._resultAnim - thresholds[i]) * 4));
                const sc = isEarned ? (tStar > 0 ? easeOutBack(tStar) : 0.35) : 0.9;
                if (isEarned && tStar > 0.1) {
                    VfxDraw.drawGlowCircle(g, sx, sy, 44 * sc, '#FEF08A', 0.48);
                }
                UiIcons.drawStar(g, sx, sy, 31 * sc, isEarned && tStar > 0, CEL_INK, '#FDE047');
            }

            UiKit.drawHeaderDivider(g, W * 0.5, 308, 165, CEL_GOLD);

            // Compact Level Clear + Remaining Ink + PAR Mastery Crown Pill!
            const inkPct = Math.round((this._model.getRemainingInk() / Math.max(1, this._model.spec.inkBudget)) * 100);
            const parWon = this._model.isParInkEarned();
            UiKit.drawCelestialPanel(g, W * 0.5 - 140, 330, 280, 56, 28, {
                topFill: '#FFFFFF',
                botFill: parWon ? '#FEF9C3' : '#ECFDF5',
                border: CEL_INK,
                innerHairline: parWon ? '#F59E0B' : '#34D399',
                borderW: 2.0,
                shadowY: 3,
            });
            const stageLabel =
                this._model.playMode === 'endless'
                    ? `∞ ${String(this._model.endlessStage).padStart(2, '0')}`
                    : this._model.playMode === 'daily'
                      ? '每日'
                      : `LV ${String(this._model.spec.id).padStart(2, '0')}`;
            VfxDraw.drawText(
                g,
                stageLabel,
                W * 0.5 - 82,
                347,
                'bold 21px PingFang SC',
                this._model.playMode === 'endless' ? '#7C3AED' : '#059669',
                'transparent',
                0
            );
            UiIcons.drawDrop(g, W * 0.5 - 4, 358, 10.5, INK_COLORS[this._model.inkKind], CEL_INK);
            VfxDraw.drawText(g, `${inkPct}%`, W * 0.5 + 42, 347, 'bold 20px PingFang SC', CEL_INK, 'transparent', 0);
            if (parWon) {
                UiIcons.drawCrown(g, W * 0.5 + 104, 358, 11.5, '#F59E0B', CEL_INK);
            }
        } else {
            const failLabel =
                this._model.playMode === 'endless'
                    ? `∞ ${String(this._model.endlessStage).padStart(2, '0')}`
                    : this._model.playMode === 'daily'
                      ? '每日神图'
                      : `LV ${String(this._model.spec.id).padStart(2, '0')}`;
            VfxDraw.drawGlowCircle(g, W * 0.5, 268, 66, '#FDA4AF', 0.35);
            g.drawCircle(W * 0.5, 268, 54, '#FFF1F2', CEL_INK, 3.0);
            VfxDraw.drawSpriteFit(g, this._atlas, 'buddy_jump_0', W * 0.5, 268, 92, 92, 0.36);
            UiKit.drawHeaderDivider(g, W * 0.5, 334, 150, '#FB7185');
            VfxDraw.drawText(g, failLabel, W * 0.5, 352, 'bold 23px PingFang SC', '#E11D48', 'transparent', 0);
        }

        // Strict CTA Hierarchy: 1 Dominant Primary Button + Calm Secondary Medallions!
        const primaryBtn = UiKit.drawCelestialButton(g, {
            x: W * 0.5 - 154,
            y: 434,
            w: 174,
            h: 70,
            r: 24,
            topFill: win ? '#86EFAC' : '#FEF08A',
            botFill: win ? '#4ADE80' : '#FACC15',
            lipColor: win ? '#16A34A' : '#CA8A04',
            border: CEL_INK,
            borderW: 3.0,
            activeGlow: win ? '#4ADE80' : '#FACC15',
            active: true,
            spring: this._ui.getSpring('res_primary'),
        });
        if (win) {
            UiIcons.drawPlay(g, primaryBtn.cx + 4, primaryBtn.cy, 20 * primaryBtn.scale, CEL_INK, CEL_INK);
        } else {
            UiIcons.drawReset(g, primaryBtn.cx, primaryBtn.cy, 20 * primaryBtn.scale, CEL_INK);
        }

        const secBtn = UiKit.drawCircleButton(g, {
            cx: W * 0.5 + 66,
            cy: 469,
            r: 33,
            fill: '#FFFDF9',
            lipColor: '#C4B5FD',
            border: CEL_INK,
            borderW: 2.6,
            activeGlow: '#F59E0B',
            spring: this._ui.getSpring('res_secondary'),
        });
        if (win) UiIcons.drawReset(g, secBtn.cx, secBtn.cy, 15 * secBtn.scale, CEL_INK);
        else UiIcons.drawTrash(g, secBtn.cx, secBtn.cy, 15 * secBtn.scale, CEL_INK);

        const gridResBtn = UiKit.drawCircleButton(g, {
            cx: W * 0.5 + 144,
            cy: 469,
            r: 33,
            fill: '#FFFDF9',
            lipColor: '#C4B5FD',
            border: CEL_INK,
            borderW: 2.6,
            activeGlow: '#38BDF8',
            spring: this._ui.getSpring('res_grid'),
        });
        UiIcons.drawGrid(g, gridResBtn.cx, gridResBtn.cy, 15 * gridResBtn.scale, CEL_INK);

        g.restore();

        const nextTip =
            this._model.playMode === 'endless'
                ? '下一张无限图'
                : this._model.playMode === 'campaign' && this._model.levelIndex >= ORBIT_LEVELS.length - 1
                  ? '进入无限星途'
                  : '下一关';
        if (this._ui.hoverId === 'res_primary') UiKit.drawTooltip(g, W * 0.5 - 67, 422, win ? nextTip : '保留重来', false);
        if (this._ui.hoverId === 'res_secondary') UiKit.drawTooltip(g, W * 0.5 + 66, 422, win ? '重玩' : '清空重画', false);
        if (this._ui.hoverId === 'res_grid') UiKit.drawTooltip(g, W * 0.5 + 144, 422, '星图选关', false);
    }
}
